const express = require('express')
const router = express.Router()
const db = require('../config/database')
const { userAuth } = require('./user')
const { toCamelCase } = require('../utils/helpers')
const { grantPointsForOrder, usePointsForOrder, refundPointsForOrder, POINTS_TO_YUAN } = require('./points')

// 企业微信机器人通知
async function sendWechatNotify(orderInfo) {
  const webhookUrl = process.env.WECHAT_WEBHOOK_URL
  if (!webhookUrl) {
    console.log('未配置企业微信机器人，跳过通知')
    return
  }

  try {
    const { orderNo, goodsAmount, shippingFee, totalAmount, receiverName, receiverPhone, receiverAddress, items, remark } = orderInfo
    
    // 商品列表
    const goodsList = items.map(item => `  - ${item.name} x${item.quantity} ¥${item.price}`).join('\n')
    
    // 运费显示
    const shippingText = parseFloat(shippingFee) > 0 ? `¥${shippingFee}` : '免运费'
    
    const content = `🛒 **新订单通知**
    
> 订单号：${orderNo}
> 商品金额：¥${goodsAmount}
> 运费：${shippingText}
> 合计：¥${totalAmount}

**收货信息**
> 姓名：${receiverName}
> 电话：${receiverPhone}
> 地址：${receiverAddress}

**商品清单**
${goodsList}

${remark ? `**备注**：${remark}` : ''}

请及时处理！`

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msgtype: 'markdown',
        markdown: { content }
      })
    })
    
    const result = await response.json()
    if (result.errcode !== 0) {
      console.error('发送企业微信通知失败:', result)
    } else {
      console.log('订单通知已发送到企业微信')
    }
  } catch (error) {
    console.error('发送企业微信通知异常:', error)
  }
}

// 生成订单号
function generateOrderNo() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const random = Math.random().toString(36).substring(2, 8).toUpperCase()
  return `QY${year}${month}${day}${random}`
}

// 获取订单列表
router.get('/', userAuth, async (req, res) => {
  try {
    const { status } = req.query
    let sql = 'SELECT * FROM orders WHERE user_id = ?'
    const params = [req.user.userId]
    
    if (status !== undefined && status !== '') {
      sql += ' AND status = ?'
      params.push(parseInt(status))
    }
    
    sql += ' ORDER BY created_at DESC'
    
    const [orders] = await db.query(sql, params)
    
    // 获取每个订单的商品
    for (let order of orders) {
      const [items] = await db.query(
        'SELECT * FROM order_items WHERE order_id = ?',
        [order.id]
      )
      order.items = items
    }
    
    res.json({ code: 200, data: toCamelCase(orders) })
  } catch (error) {
    console.error(error)
    res.status(500).json({ code: 500, message: '获取订单失败' })
  }
})

// 获取订单详情
router.get('/:id', userAuth, async (req, res) => {
  try {
    const { id } = req.params
    
    const [orders] = await db.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [id, req.user.userId]
    )
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' })
    }
    
    const order = orders[0]
    const [items] = await db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id])
    order.items = items
    
    res.json({ code: 200, data: toCamelCase(order) })
  } catch (error) {
    res.status(500).json({ code: 500, message: '获取订单详情失败' })
  }
})

// 创建订单
router.post('/', userAuth, async (req, res) => {
  const connection = await db.getConnection()
  
  try {
    await connection.beginTransaction()
    
    const { addressId, remark, cartIds, usePoints } = req.body
    
    // 获取收货地址
    const [addresses] = await connection.query(
      'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
      [addressId, req.user.userId]
    )
    
    if (addresses.length === 0) {
      await connection.rollback()
      return res.status(400).json({ code: 400, message: '请选择收货地址' })
    }
    
    const address = addresses[0]
    const fullAddress = `${address.province}${address.city}${address.district}${address.detail}`
    
    // 获取购物车中选中的商品
    let cartSql = `
      SELECT c.*, p.name, p.image, p.price, p.unit, p.stock, p.status
      FROM cart c
      LEFT JOIN products p ON c.product_id = p.id
      WHERE c.user_id = ? AND c.selected = 1
    `
    const cartParams = [req.user.userId]
    
    // 如果指定了购物车ID，只处理这些商品
    if (cartIds && cartIds.length > 0) {
      cartSql = `
        SELECT c.*, p.name, p.image, p.price, p.unit, p.stock, p.status
        FROM cart c
        LEFT JOIN products p ON c.product_id = p.id
        WHERE c.user_id = ? AND c.id IN (?)
      `
      cartParams.push(cartIds)
    }
    
    const [cartItems] = await connection.query(cartSql, cartParams)
    
    if (cartItems.length === 0) {
      await connection.rollback()
      return res.status(400).json({ code: 400, message: '请选择要购买的商品' })
    }
    
    // 检查商品状态和库存
    for (const item of cartItems) {
      if (!item.name || item.status !== 1) {
        await connection.rollback()
        return res.status(400).json({ code: 400, message: `商品"${item.name || '未知'}"已下架` })
      }
      if (item.quantity > item.stock) {
        await connection.rollback()
        return res.status(400).json({ code: 400, message: `商品"${item.name}"库存不足` })
      }
    }
    
    // 计算商品金额
    const goodsAmount = cartItems.reduce((sum, item) => {
      return sum + parseFloat(item.price) * item.quantity
    }, 0)
    
    // 计算运费：满200免运费，满100运费10元，不满100运费15元
    let shippingFee = 15
    if (goodsAmount >= 200) {
      shippingFee = 0
    } else if (goodsAmount >= 100) {
      shippingFee = 10
    }
    
    // 处理积分抵扣
    let pointsUsed = 0
    let pointsDiscount = 0
    
    if (usePoints && usePoints > 0) {
      // 获取用户当前积分
      const [users] = await connection.query('SELECT points FROM users WHERE id = ?', [req.user.userId])
      if (users.length > 0) {
        const userPoints = users[0].points || 0
        // 实际可使用的积分
        pointsUsed = Math.min(usePoints, userPoints)
        // 计算抵扣金额
        pointsDiscount = parseFloat((pointsUsed * POINTS_TO_YUAN).toFixed(2))
        // 抵扣金额不能超过商品金额+运费
        const maxDiscount = goodsAmount + shippingFee
        if (pointsDiscount > maxDiscount) {
          pointsDiscount = maxDiscount
          pointsUsed = Math.ceil(pointsDiscount / POINTS_TO_YUAN)
        }
      }
    }
    
    // 总金额 = 商品金额 + 运费 - 积分抵扣
    const totalAmount = goodsAmount + shippingFee - pointsDiscount
    
    // 创建订单
    const orderNo = generateOrderNo()
    const [orderResult] = await connection.query(
      `INSERT INTO orders (order_no, user_id, goods_amount, shipping_fee, total_amount, remark, points_used, points_discount, receiver_name, receiver_phone, receiver_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderNo, req.user.userId, goodsAmount, shippingFee, totalAmount, remark || '', pointsUsed, pointsDiscount, address.name, address.phone, fullAddress]
    )
    
    const orderId = orderResult.insertId
    
    // 创建订单商品
    for (const item of cartItems) {
      await connection.query(
        `INSERT INTO order_items (order_id, product_id, product_name, product_image, price, quantity, unit)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [orderId, item.product_id, item.name, item.image, item.price, item.quantity, item.unit]
      )
      
      // 扣减库存，增加销量
      await connection.query(
        'UPDATE products SET stock = stock - ?, sales = sales + ? WHERE id = ?',
        [item.quantity, item.quantity, item.product_id]
      )
    }
    
    // 删除购物车中已下单的商品
    if (cartIds && cartIds.length > 0) {
      await connection.query('DELETE FROM cart WHERE id IN (?) AND user_id = ?', [cartIds, req.user.userId])
    } else {
      await connection.query('DELETE FROM cart WHERE user_id = ? AND selected = 1', [req.user.userId])
    }
    
    await connection.commit()
    
    // 扣除用户积分（在事务提交后执行）
    if (pointsUsed > 0) {
      await usePointsForOrder(req.user.userId, orderId, orderNo, pointsUsed)
    }
    
    // 发送企业微信通知（异步，不阻塞响应）
    sendWechatNotify({
      orderNo,
      goodsAmount: goodsAmount.toFixed(2),
      shippingFee: shippingFee.toFixed(2),
      pointsDiscount: pointsDiscount.toFixed(2),
      totalAmount: totalAmount.toFixed(2),
      receiverName: address.name,
      receiverPhone: address.phone,
      receiverAddress: fullAddress,
      items: cartItems.map(item => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price
      })),
      remark: remark || ''
    }).catch(err => console.error('通知发送失败:', err))
    
    res.json({
      code: 200,
      message: '下单成功',
      data: {
        orderId,
        orderNo,
        totalAmount: totalAmount.toFixed(2),
        pointsUsed,
        pointsDiscount: pointsDiscount.toFixed(2)
      }
    })
  } catch (error) {
    await connection.rollback()
    console.error('创建订单失败:', error)
    res.status(500).json({ code: 500, message: '下单失败' })
  } finally {
    connection.release()
  }
})

// 取消订单
router.put('/:id/cancel', userAuth, async (req, res) => {
  const connection = await db.getConnection()
  
  try {
    await connection.beginTransaction()
    
    const { id } = req.params
    
    // 检查订单状态
    const [orders] = await connection.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [id, req.user.userId]
    )
    
    if (orders.length === 0) {
      await connection.rollback()
      return res.status(404).json({ code: 404, message: '订单不存在' })
    }
    
    const order = orders[0]
    if (order.status !== 0) {
      await connection.rollback()
      return res.status(400).json({ code: 400, message: '该订单无法取消' })
    }
    
    // 恢复库存
    const [items] = await connection.query('SELECT * FROM order_items WHERE order_id = ?', [id])
    for (const item of items) {
      await connection.query(
        'UPDATE products SET stock = stock + ?, sales = sales - ? WHERE id = ?',
        [item.quantity, item.quantity, item.product_id]
      )
    }
    
    // 更新订单状态
    await connection.query('UPDATE orders SET status = 4 WHERE id = ?', [id])
    
    await connection.commit()
    
    // 返还积分（如果使用了积分）
    if (order.points_used > 0) {
      await refundPointsForOrder(req.user.userId, order.id, order.order_no, order.points_used)
    }
    
    res.json({ code: 200, message: '订单已取消' })
  } catch (error) {
    await connection.rollback()
    res.status(500).json({ code: 500, message: '取消订单失败' })
  } finally {
    connection.release()
  }
})

// 确认收货
router.put('/:id/complete', userAuth, async (req, res) => {
  try {
    const { id } = req.params
    
    const [orders] = await db.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [id, req.user.userId]
    )
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' })
    }
    
    const order = orders[0]
    
    if (order.status !== 2) {
      return res.status(400).json({ code: 400, message: '订单状态不正确' })
    }
    
    await db.query(
      'UPDATE orders SET status = 3, completed_at = NOW() WHERE id = ?',
      [id]
    )
    
    // 发放积分（根据实际支付金额，即 total_amount）
    const earnedPoints = await grantPointsForOrder(
      req.user.userId, 
      order.id, 
      order.order_no, 
      parseFloat(order.total_amount)
    )
    
    res.json({ 
      code: 200, 
      message: '确认收货成功',
      data: {
        earnedPoints,
        message: earnedPoints > 0 ? `恭喜获得${earnedPoints}积分！` : ''
      }
    })
  } catch (error) {
    res.status(500).json({ code: 500, message: '确认收货失败' })
  }
})

// ========== 管理员接口 ==========
const { authMiddleware } = require('../middleware/auth')

// 获取所有订单（管理员）
router.get('/admin/list', authMiddleware, async (req, res) => {
  try {
    const { status } = req.query
    let sql = 'SELECT * FROM orders'
    const params = []
    
    if (status !== undefined && status !== '') {
      sql += ' WHERE status = ?'
      params.push(parseInt(status))
    }
    
    sql += ' ORDER BY created_at DESC'
    
    const [orders] = await db.query(sql, params)
    
    // 获取每个订单的商品
    for (let order of orders) {
      const [items] = await db.query(
        'SELECT * FROM order_items WHERE order_id = ?',
        [order.id]
      )
      order.items = items
    }
    
    res.json({ code: 200, data: toCamelCase(orders) })
  } catch (error) {
    console.error(error)
    res.status(500).json({ code: 500, message: '获取订单失败' })
  }
})

// 更新订单状态（管理员）
router.put('/admin/:id/status', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params
    const { status } = req.body
    
    // 验证状态值
    if (![0, 1, 2, 3, 4].includes(status)) {
      return res.status(400).json({ code: 400, message: '无效的订单状态' })
    }
    
    const [orders] = await db.query('SELECT * FROM orders WHERE id = ?', [id])
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' })
    }
    
    const order = orders[0]
    
    // 根据状态更新对应的时间字段
    let updateSql = 'UPDATE orders SET status = ?'
    const params = [status]
    
    if (status === 1) {
      updateSql += ', confirmed_at = NOW()'
    } else if (status === 2) {
      updateSql += ', delivered_at = NOW()'
    } else if (status === 3) {
      updateSql += ', completed_at = NOW()'
    }
    
    updateSql += ' WHERE id = ?'
    params.push(id)
    
    await db.query(updateSql, params)
    
    // 订单完成时发放积分
    if (status === 3 && order.status !== 3) {
      await grantPointsForOrder(
        order.user_id, 
        order.id, 
        order.order_no, 
        parseFloat(order.total_amount)
      )
    }
    
    // 订单取消时返还积分
    if (status === 4 && order.status !== 4 && order.points_used > 0) {
      await refundPointsForOrder(order.user_id, order.id, order.order_no, order.points_used)
    }
    
    const statusText = ['待确认', '已确认', '配送中', '已完成', '已取消'][status]
    res.json({ code: 200, message: `订单状态已更新为：${statusText}` })
  } catch (error) {
    console.error(error)
    res.status(500).json({ code: 500, message: '更新订单状态失败' })
  }
})

module.exports = router
