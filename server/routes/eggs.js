const express = require('express')
const router = express.Router()
const db = require('../config/database')
const { toCamelCase } = require('../utils/helpers')
const { userAuth } = require('./user')
const crypto = require('crypto')

// 常量
const EGGS_FOR_DELIVERY = 30  // 发货所需鸡蛋数量

// 生成分享码
function generateShareCode() {
  return crypto.randomBytes(16).toString('hex')
}

// 获取用户鸡蛋信息
router.get('/info', userAuth, async (req, res) => {
  try {
    const [users] = await db.query(
      'SELECT eggs FROM users WHERE id = ?',
      [req.user.userId]
    )
    
    if (users.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' })
    }
    
    const eggs = users[0].eggs || 0
    const canDelivery = eggs >= EGGS_FOR_DELIVERY
    
    res.json({
      code: 200,
      data: {
        eggs,
        eggsForDelivery: EGGS_FOR_DELIVERY,
        canDelivery,
        progress: Math.min(100, Math.round(eggs / EGGS_FOR_DELIVERY * 100))
      }
    })
  } catch (error) {
    console.error('获取鸡蛋信息失败:', error)
    res.status(500).json({ code: 500, message: '获取鸡蛋信息失败' })
  }
})

// 创建分享记录（用户点击分享时调用）
router.post('/share', userAuth, async (req, res) => {
  try {
    const { productId } = req.body
    
    if (!productId) {
      return res.status(400).json({ code: 400, message: '缺少商品ID' })
    }
    
    // 检查用户是否购买过该商品
    const [orders] = await db.query(
      `SELECT o.id FROM orders o 
       JOIN order_items oi ON o.id = oi.order_id 
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status IN (1,2,3)
       LIMIT 1`,
      [req.user.userId, productId]
    )
    
    const hasPurchased = orders.length > 0
    
    // 生成分享码
    const shareCode = generateShareCode()
    
    // 记录分享（不管是否购买过都记录，但只有购买过的才能获得奖励）
    await db.query(
      `INSERT INTO share_records (sharer_id, product_id, share_code) VALUES (?, ?, ?)`,
      [req.user.userId, productId, shareCode]
    )
    
    res.json({
      code: 200,
      data: {
        shareCode,
        hasPurchased,
        message: hasPurchased ? '分享成功，好友点击后可获得鸡蛋奖励' : '分享成功（购买后分享可获得鸡蛋奖励）'
      }
    })
  } catch (error) {
    console.error('创建分享记录失败:', error)
    res.status(500).json({ code: 500, message: '分享失败' })
  }
})

// 记录分享点击（好友点击分享链接时调用，需要登录）
router.post('/click', userAuth, async (req, res) => {
  try {
    const { shareCode, from, groupId } = req.body
    const clickUserId = req.user.userId
    
    if (!shareCode) {
      return res.status(400).json({ code: 400, message: '缺少分享码' })
    }
    
    // 查找分享记录
    const [shares] = await db.query(
      'SELECT * FROM share_records WHERE share_code = ?',
      [shareCode]
    )
    
    if (shares.length === 0) {
      return res.json({ code: 200, data: { valid: false, message: '分享记录不存在' } })
    }
    
    const share = shares[0]
    
    // 使用服务端验证的用户ID，防止伪造
    const openid = `user_${clickUserId}`
    
    // 不能自己点自己的分享
    if (clickUserId === share.sharer_id) {
      return res.json({ code: 200, data: { valid: false, message: '不能点击自己的分享' } })
    }
    
    // 检查该分享记录是否已被点击过
    if (share.click_openid && share.is_valid === 1) {
      return res.json({ code: 200, data: { valid: false, message: '该分享已被使用' } })
    }
    
    // 检查该用户是否已经帮助过该分享者的该商品（全局去重）
    const [existing] = await db.query(
      `SELECT id FROM share_click_unique 
       WHERE sharer_id = ? AND click_openid = ? AND product_id = ?`,
      [share.sharer_id, openid, share.product_id]
    )
    
    if (existing.length > 0) {
      return res.json({ code: 200, data: { valid: false, message: '已经帮助过了' } })
    }
    
    // 检查分享者是否购买过该商品
    const [orders] = await db.query(
      `SELECT o.id FROM orders o 
       JOIN order_items oi ON o.id = oi.order_id 
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status IN (1,2,3)
       LIMIT 1`,
      [share.sharer_id, share.product_id]
    )
    
    if (orders.length === 0) {
      // 分享者未购买，记录点击但不发放奖励
      await db.query(
        `UPDATE share_records SET click_openid = ?, click_from = ?, group_id = ?, 
         clicked_at = NOW(), is_valid = 0 WHERE id = ? AND click_openid IS NULL`,
        [openid, from || 'friend', groupId, share.id]
      )
      return res.json({ code: 200, data: { valid: false, message: '感谢点击' } })
    }
    
    // 有效点击，发放鸡蛋奖励（使用事务和行锁确保准确）
    const connection = await db.getConnection()
    try {
      await connection.beginTransaction()
      
      // 再次检查并锁定分享记录，防止并发
      const [lockedShare] = await connection.query(
        'SELECT * FROM share_records WHERE id = ? AND click_openid IS NULL FOR UPDATE',
        [share.id]
      )
      
      if (lockedShare.length === 0) {
        // 已被其他请求处理
        await connection.rollback()
        return res.json({ code: 200, data: { valid: false, message: '该分享已被使用' } })
      }
      
      // 再次检查全局去重（在事务内，使用去重表）
      const [existingInTx] = await connection.query(
        `SELECT id FROM share_click_unique 
         WHERE sharer_id = ? AND click_openid = ? AND product_id = ?`,
        [share.sharer_id, openid, share.product_id]
      )
      
      if (existingInTx.length > 0) {
        await connection.rollback()
        return res.json({ code: 200, data: { valid: false, message: '已经帮助过了' } })
      }
      
      // 插入去重记录（利用唯一索引防止并发重复）
      try {
        await connection.query(
          `INSERT INTO share_click_unique (sharer_id, click_openid, product_id, share_record_id) 
           VALUES (?, ?, ?, ?)`,
          [share.sharer_id, openid, share.product_id, share.id]
        )
      } catch (dupErr) {
        // 唯一索引冲突，说明已经帮助过
        await connection.rollback()
        return res.json({ code: 200, data: { valid: false, message: '已经帮助过了' } })
      }
      
      // 更新分享记录
      await connection.query(
        `UPDATE share_records SET click_openid = ?, click_from = ?, group_id = ?, 
         clicked_at = NOW(), is_valid = 1, egg_granted = 1 WHERE id = ?`,
        [openid, from || 'friend', groupId, share.id]
      )
      
      // 锁定用户记录并获取当前鸡蛋数
      const [sharer] = await connection.query(
        'SELECT eggs FROM users WHERE id = ? FOR UPDATE',
        [share.sharer_id]
      )
      const currentEggs = sharer[0].eggs || 0
      const newEggs = currentEggs + 1
      
      // 更新分享者鸡蛋数
      await connection.query(
        'UPDATE users SET eggs = ? WHERE id = ?',
        [newEggs, share.sharer_id]
      )
      
      // 记录鸡蛋明细
      await connection.query(
        `INSERT INTO egg_logs (user_id, eggs, type, share_record_id, balance, remark) 
         VALUES (?, 1, 1, ?, ?, '好友点击分享奖励')`,
        [share.sharer_id, share.id, newEggs]
      )
      
      await connection.commit()
      
      res.json({
        code: 200,
        data: {
          valid: true,
          message: '感谢您的支持！'
        }
      })
    } catch (err) {
      await connection.rollback()
      throw err
    } finally {
      connection.release()
    }
  } catch (error) {
    console.error('记录分享点击失败:', error)
    res.status(500).json({ code: 500, message: '操作失败' })
  }
})

// 获取分享信息（用于分享落地页展示）
router.get('/share-info', async (req, res) => {
  try {
    const { shareCode } = req.query
    
    if (!shareCode) {
      return res.status(400).json({ code: 400, message: '缺少分享码' })
    }
    
    const [shares] = await db.query(
      `SELECT sr.*, u.nickname, u.avatar, p.name as product_name, p.image as product_image, 
       p.price, p.unit, p.description
       FROM share_records sr
       JOIN users u ON sr.sharer_id = u.id
       JOIN products p ON sr.product_id = p.id
       WHERE sr.share_code = ?`,
      [shareCode]
    )
    
    if (shares.length === 0) {
      return res.status(404).json({ code: 404, message: '分享不存在' })
    }
    
    const share = shares[0]
    
    res.json({
      code: 200,
      data: {
        sharer: {
          nickname: share.nickname,
          avatar: share.avatar
        },
        product: {
          id: share.product_id,
          name: share.product_name,
          image: share.product_image,
          price: share.price,
          unit: share.unit,
          description: share.description
        }
      }
    })
  } catch (error) {
    console.error('获取分享信息失败:', error)
    res.status(500).json({ code: 500, message: '获取分享信息失败' })
  }
})

// 获取鸡蛋明细
router.get('/log', userAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20))
    const offset = (page - 1) * limit
    
    const [rows] = await db.query(
      `SELECT * FROM egg_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [req.user.userId, limit, offset]
    )
    
    const [countResult] = await db.query(
      'SELECT COUNT(*) as total FROM egg_logs WHERE user_id = ?',
      [req.user.userId]
    )
    
    const typeMap = { 1: '分享奖励', 2: '发货扣除', 3: '系统调整' }
    
    const data = rows.map(row => ({
      ...toCamelCase(row),
      typeName: typeMap[row.type] || '未知'
    }))
    
    res.json({
      code: 200,
      data,
      pagination: {
        page,
        limit,
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / limit)
      }
    })
  } catch (error) {
    console.error('获取鸡蛋明细失败:', error)
    res.status(500).json({ code: 500, message: '获取鸡蛋明细失败' })
  }
})

// 申请发货
router.post('/delivery', userAuth, async (req, res) => {
  try {
    const { receiverName, receiverPhone, receiverAddress } = req.body
    
    if (!receiverName || !receiverPhone || !receiverAddress) {
      return res.status(400).json({ code: 400, message: '请填写完整的收货信息' })
    }
    
    // 检查用户鸡蛋数量
    const [users] = await db.query('SELECT eggs FROM users WHERE id = ?', [req.user.userId])
    if (users.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' })
    }
    
    const currentEggs = users[0].eggs || 0
    if (currentEggs < EGGS_FOR_DELIVERY) {
      return res.status(400).json({ 
        code: 400, 
        message: `鸡蛋数量不足，需要${EGGS_FOR_DELIVERY}个，当前${currentEggs}个` 
      })
    }
    
    const connection = await db.getConnection()
    try {
      await connection.beginTransaction()
      
      // 创建发货申请
      const [result] = await connection.query(
        `INSERT INTO egg_deliveries (user_id, eggs_used, receiver_name, receiver_phone, receiver_address) 
         VALUES (?, ?, ?, ?, ?)`,
        [req.user.userId, EGGS_FOR_DELIVERY, receiverName, receiverPhone, receiverAddress]
      )
      
      const deliveryId = result.insertId
      const newEggs = currentEggs - EGGS_FOR_DELIVERY
      
      // 扣除鸡蛋
      await connection.query('UPDATE users SET eggs = ? WHERE id = ?', [newEggs, req.user.userId])
      
      // 记录鸡蛋明细
      await connection.query(
        `INSERT INTO egg_logs (user_id, eggs, type, delivery_id, balance, remark) 
         VALUES (?, ?, 2, ?, ?, '申请发货扣除')`,
        [req.user.userId, -EGGS_FOR_DELIVERY, deliveryId, newEggs]
      )
      
      await connection.commit()
      
      res.json({
        code: 200,
        message: '申请成功，我们会尽快为您发货',
        data: { deliveryId, remainEggs: newEggs }
      })
    } catch (err) {
      await connection.rollback()
      throw err
    } finally {
      connection.release()
    }
  } catch (error) {
    console.error('申请发货失败:', error)
    res.status(500).json({ code: 500, message: '申请失败' })
  }
})

// 获取发货记录
router.get('/deliveries', userAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT * FROM egg_deliveries WHERE user_id = ? ORDER BY created_at DESC`,
      [req.user.userId]
    )
    
    const statusMap = { 0: '待发货', 1: '已发货', 2: '已完成', 3: '已取消' }
    
    const data = rows.map(row => ({
      ...toCamelCase(row),
      statusName: statusMap[row.status] || '未知'
    }))
    
    res.json({ code: 200, data })
  } catch (error) {
    console.error('获取发货记录失败:', error)
    res.status(500).json({ code: 500, message: '获取发货记录失败' })
  }
})

module.exports = { router, EGGS_FOR_DELIVERY }
