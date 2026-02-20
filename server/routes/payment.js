const express = require('express')
const router = express.Router()
const crypto = require('crypto')
const db = require('../config/database')
const { userAuth } = require('./user')

// 微信支付配置（从环境变量读取）
const WECHAT_PAY_CONFIG = {
  appId: process.env.WECHAT_APPID,
  mchId: process.env.WECHAT_MCH_ID,
  mchKey: process.env.WECHAT_MCH_KEY,
  notifyUrl: process.env.WECHAT_PAY_NOTIFY_URL || 'https://www.qingyangxianmaoyi.com/miniapp-api/payment/notify'
}

// 生成随机字符串
function generateNonceStr(length = 32) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

// 生成签名（MD5）
function generateSign(params, key) {
  const sortedKeys = Object.keys(params).sort()
  const stringA = sortedKeys
    .filter(k => params[k] !== '' && params[k] !== undefined && params[k] !== null)
    .map(k => `${k}=${params[k]}`)
    .join('&')
  const stringSignTemp = `${stringA}&key=${key}`
  return crypto.createHash('md5').update(stringSignTemp, 'utf8').digest('hex').toUpperCase()
}

// 对象转XML
function objectToXml(obj) {
  let xml = '<xml>'
  for (const key in obj) {
    if (obj[key] !== undefined && obj[key] !== null) {
      xml += `<${key}><![CDATA[${obj[key]}]]></${key}>`
    }
  }
  xml += '</xml>'
  return xml
}

// XML转对象
function xmlToObject(xml) {
  const result = {}
  const regex = /<(\w+)><!\[CDATA\[(.*?)\]\]><\/\1>|<(\w+)>(.*?)<\/\3>/g
  let match
  while ((match = regex.exec(xml)) !== null) {
    const key = match[1] || match[3]
    const value = match[2] || match[4]
    result[key] = value
  }
  return result
}

// 统一下单
async function unifiedOrder(orderInfo) {
  const { openid, orderNo, totalAmount, body } = orderInfo
  
  const params = {
    appid: WECHAT_PAY_CONFIG.appId,
    mch_id: WECHAT_PAY_CONFIG.mchId,
    nonce_str: generateNonceStr(),
    body: body || '商品购买',
    out_trade_no: orderNo,
    total_fee: Math.round(totalAmount * 100), // 转为分
    spbill_create_ip: '127.0.0.1',
    notify_url: WECHAT_PAY_CONFIG.notifyUrl,
    trade_type: 'JSAPI',
    openid: openid
  }
  
  params.sign = generateSign(params, WECHAT_PAY_CONFIG.mchKey)
  
  const xml = objectToXml(params)
  
  // 调用微信统一下单接口
  const response = await fetch('https://api.mch.weixin.qq.com/pay/unifiedorder', {
    method: 'POST',
    headers: { 'Content-Type': 'application/xml' },
    body: xml
  })
  
  const responseText = await response.text()
  const result = xmlToObject(responseText)
  
  if (result.return_code !== 'SUCCESS') {
    throw new Error(result.return_msg || '微信支付请求失败')
  }
  
  if (result.result_code !== 'SUCCESS') {
    throw new Error(result.err_code_des || '微信支付下单失败')
  }
  
  return result.prepay_id
}

// 生成小程序支付参数
function generatePayParams(prepayId) {
  const params = {
    appId: WECHAT_PAY_CONFIG.appId,
    timeStamp: String(Math.floor(Date.now() / 1000)),
    nonceStr: generateNonceStr(),
    package: `prepay_id=${prepayId}`,
    signType: 'MD5'
  }
  
  params.paySign = generateSign({
    appId: params.appId,
    timeStamp: params.timeStamp,
    nonceStr: params.nonceStr,
    package: params.package,
    signType: params.signType
  }, WECHAT_PAY_CONFIG.mchKey)
  
  return params
}

// 创建支付订单
router.post('/create', userAuth, async (req, res) => {
  try {
    const { orderId } = req.body
    
    if (!orderId) {
      return res.status(400).json({ code: 400, message: '缺少订单ID' })
    }
    
    // 检查支付配置
    if (!WECHAT_PAY_CONFIG.appId || !WECHAT_PAY_CONFIG.mchId || !WECHAT_PAY_CONFIG.mchKey) {
      return res.status(500).json({ code: 500, message: '支付功能未配置' })
    }
    
    // 获取订单信息
    const [orders] = await db.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [orderId, req.user.userId]
    )
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' })
    }
    
    const order = orders[0]
    
    // 检查订单状态（只有待支付的订单才能支付）
    if (order.status !== 0) {
      return res.status(400).json({ code: 400, message: '订单状态不正确，无法支付' })
    }
    
    // 检查是否已支付
    if (order.pay_status === 1) {
      return res.status(400).json({ code: 400, message: '订单已支付' })
    }
    
    // 获取用户openid
    const [users] = await db.query('SELECT openid FROM users WHERE id = ?', [req.user.userId])
    if (users.length === 0 || !users[0].openid) {
      return res.status(400).json({ code: 400, message: '用户信息异常' })
    }
    
    const openid = users[0].openid
    
    // 获取订单商品信息用于描述
    const [items] = await db.query(
      'SELECT product_name FROM order_items WHERE order_id = ? LIMIT 1',
      [orderId]
    )
    const body = items.length > 0 ? items[0].product_name : '商品购买'
    
    // 调用统一下单
    const prepayId = await unifiedOrder({
      openid,
      orderNo: order.order_no,
      totalAmount: parseFloat(order.total_amount),
      body: body.substring(0, 127) // 微信限制128字符
    })
    
    // 生成小程序支付参数
    const payParams = generatePayParams(prepayId)
    
    // 记录prepay_id
    await db.query(
      'UPDATE orders SET prepay_id = ? WHERE id = ?',
      [prepayId, orderId]
    )
    
    res.json({
      code: 200,
      message: '支付参数获取成功',
      data: payParams
    })
  } catch (error) {
    console.error('创建支付订单失败:', error)
    res.status(500).json({ code: 500, message: error.message || '创建支付失败' })
  }
})

// 支付回调通知
router.post('/notify', express.raw({ type: '*/*' }), async (req, res) => {
  try {
    const xmlData = req.body.toString()
    console.log('收到支付回调:', xmlData)
    
    const data = xmlToObject(xmlData)
    
    // 验证签名
    const sign = data.sign
    delete data.sign
    const calculatedSign = generateSign(data, WECHAT_PAY_CONFIG.mchKey)
    
    if (sign !== calculatedSign) {
      console.error('支付回调签名验证失败')
      return res.send('<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[签名验证失败]]></return_msg></xml>')
    }
    
    if (data.return_code !== 'SUCCESS' || data.result_code !== 'SUCCESS') {
      console.error('支付失败:', data)
      return res.send('<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[支付失败]]></return_msg></xml>')
    }
    
    const orderNo = data.out_trade_no
    const transactionId = data.transaction_id
    const totalFee = parseInt(data.total_fee) / 100 // 转为元
    
    // 查询订单
    const [orders] = await db.query('SELECT * FROM orders WHERE order_no = ?', [orderNo])
    
    if (orders.length === 0) {
      console.error('订单不存在:', orderNo)
      return res.send('<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[订单不存在]]></return_msg></xml>')
    }
    
    const order = orders[0]
    
    // 检查是否已处理
    if (order.pay_status === 1) {
      console.log('订单已处理:', orderNo)
      return res.send('<xml><return_code><![CDATA[SUCCESS]]></return_code><return_msg><![CDATA[OK]]></return_msg></xml>')
    }
    
    // 验证金额
    if (Math.abs(parseFloat(order.total_amount) - totalFee) > 0.01) {
      console.error('支付金额不匹配:', order.total_amount, totalFee)
      return res.send('<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[金额不匹配]]></return_msg></xml>')
    }
    
    // 更新订单状态
    await db.query(
      `UPDATE orders SET 
        pay_status = 1, 
        pay_time = NOW(), 
        transaction_id = ?,
        status = 1
      WHERE order_no = ?`,
      [transactionId, orderNo]
    )
    
    console.log('订单支付成功:', orderNo)
    
    res.send('<xml><return_code><![CDATA[SUCCESS]]></return_code><return_msg><![CDATA[OK]]></return_msg></xml>')
  } catch (error) {
    console.error('处理支付回调异常:', error)
    res.send('<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[系统异常]]></return_msg></xml>')
  }
})

// 查询支付状态
router.get('/status/:orderId', userAuth, async (req, res) => {
  try {
    const { orderId } = req.params
    
    const [orders] = await db.query(
      'SELECT pay_status, status, transaction_id, pay_time FROM orders WHERE id = ? AND user_id = ?',
      [orderId, req.user.userId]
    )
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' })
    }
    
    const order = orders[0]
    
    res.json({
      code: 200,
      data: {
        payStatus: order.pay_status,
        status: order.status,
        transactionId: order.transaction_id,
        payTime: order.pay_time
      }
    })
  } catch (error) {
    console.error('查询支付状态失败:', error)
    res.status(500).json({ code: 500, message: '查询失败' })
  }
})

// 关闭订单（取消未支付订单）
router.post('/close', userAuth, async (req, res) => {
  try {
    const { orderId } = req.body
    
    const [orders] = await db.query(
      'SELECT * FROM orders WHERE id = ? AND user_id = ?',
      [orderId, req.user.userId]
    )
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' })
    }
    
    const order = orders[0]
    
    if (order.pay_status === 1) {
      return res.status(400).json({ code: 400, message: '订单已支付，无法关闭' })
    }
    
    if (order.status !== 0) {
      return res.status(400).json({ code: 400, message: '订单状态不正确' })
    }
    
    // 调用微信关闭订单接口
    if (WECHAT_PAY_CONFIG.appId && WECHAT_PAY_CONFIG.mchId && WECHAT_PAY_CONFIG.mchKey) {
      const params = {
        appid: WECHAT_PAY_CONFIG.appId,
        mch_id: WECHAT_PAY_CONFIG.mchId,
        out_trade_no: order.order_no,
        nonce_str: generateNonceStr()
      }
      params.sign = generateSign(params, WECHAT_PAY_CONFIG.mchKey)
      
      try {
        await fetch('https://api.mch.weixin.qq.com/pay/closeorder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/xml' },
          body: objectToXml(params)
        })
      } catch (e) {
        console.error('关闭微信订单失败:', e)
      }
    }
    
    // 更新订单状态为已取消
    await db.query('UPDATE orders SET status = 4 WHERE id = ?', [orderId])
    
    res.json({ code: 200, message: '订单已关闭' })
  } catch (error) {
    console.error('关闭订单失败:', error)
    res.status(500).json({ code: 500, message: '关闭订单失败' })
  }
})

module.exports = router
