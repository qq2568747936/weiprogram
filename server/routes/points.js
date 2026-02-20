const express = require('express')
const router = express.Router()
const db = require('../config/database')
const { toCamelCase } = require('../utils/helpers')
const { userAuth } = require('./user')

// 积分规则常量
const POINTS_PER_YUAN = 100        // 每消费1元获得100积分
const POINTS_TO_YUAN = 0.00025     // 1积分 = 0.00025元（即100积分 = 0.025元，4000积分 = 1元）

// 获取用户积分信息
router.get('/info', userAuth, async (req, res) => {
  try {
    const [users] = await db.query(
      'SELECT points FROM users WHERE id = ?',
      [req.user.userId]
    )
    
    if (users.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' })
    }
    
    const points = users[0].points || 0
    const canDeductAmount = (points * POINTS_TO_YUAN).toFixed(2)
    
    res.json({
      code: 200,
      data: {
        points,
        canDeductAmount: parseFloat(canDeductAmount),
        pointsPerYuan: POINTS_PER_YUAN,
        pointsToYuan: POINTS_TO_YUAN,
        rule: `每消费1元获得${POINTS_PER_YUAN}积分，100积分可抵扣0.025元`
      }
    })
  } catch (error) {
    console.error('获取积分信息失败:', error)
    res.status(500).json({ code: 500, message: '获取积分信息失败' })
  }
})

// 获取积分明细
router.get('/log', userAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20))
    const offset = (page - 1) * limit
    const { type } = req.query
    
    let sql = 'SELECT * FROM points_log WHERE user_id = ?'
    const params = [req.user.userId]
    
    if (type) {
      sql += ' AND type = ?'
      params.push(parseInt(type))
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?'
    params.push(limit, offset)
    
    const [rows] = await db.query(sql, params)
    
    // 获取总数
    let countSql = 'SELECT COUNT(*) as total FROM points_log WHERE user_id = ?'
    const countParams = [req.user.userId]
    if (type) {
      countSql += ' AND type = ?'
      countParams.push(parseInt(type))
    }
    const [countResult] = await db.query(countSql, countParams)
    
    // 类型映射
    const typeMap = {
      1: '订单奖励',
      2: '积分抵扣',
      3: '系统调整',
      4: '退款返还'
    }
    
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
    console.error('获取积分明细失败:', error)
    res.status(500).json({ code: 500, message: '获取积分明细失败' })
  }
})

// 计算积分可抵扣金额（用于订单确认页面）
router.post('/calculate', userAuth, async (req, res) => {
  try {
    const { usePoints, orderAmount } = req.body
    
    if (!usePoints || usePoints <= 0) {
      return res.json({
        code: 200,
        data: {
          usePoints: 0,
          deductAmount: 0
        }
      })
    }
    
    // 获取用户当前积分
    const [users] = await db.query(
      'SELECT points FROM users WHERE id = ?',
      [req.user.userId]
    )
    
    if (users.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' })
    }
    
    const userPoints = users[0].points || 0
    
    // 实际可使用的积分（不能超过用户拥有的积分）
    let actualUsePoints = Math.min(usePoints, userPoints)
    
    // 计算抵扣金额
    let deductAmount = actualUsePoints * POINTS_TO_YUAN
    
    // 抵扣金额不能超过订单金额
    if (orderAmount && deductAmount > orderAmount) {
      deductAmount = orderAmount
      actualUsePoints = Math.ceil(deductAmount / POINTS_TO_YUAN)
    }
    
    res.json({
      code: 200,
      data: {
        usePoints: actualUsePoints,
        deductAmount: parseFloat(deductAmount.toFixed(2)),
        remainPoints: userPoints - actualUsePoints
      }
    })
  } catch (error) {
    console.error('计算积分抵扣失败:', error)
    res.status(500).json({ code: 500, message: '计算失败' })
  }
})

// 内部方法：订单完成时发放积分
async function grantPointsForOrder(userId, orderId, orderNo, orderAmount) {
  try {
    // 计算应获得的积分（向下取整）
    const earnedPoints = Math.floor(orderAmount * POINTS_PER_YUAN)
    
    if (earnedPoints <= 0) return 0
    
    // 获取用户当前积分
    const [users] = await db.query('SELECT points FROM users WHERE id = ?', [userId])
    if (users.length === 0) return 0
    
    const currentPoints = users[0].points || 0
    const newBalance = currentPoints + earnedPoints
    
    // 更新用户积分
    await db.query('UPDATE users SET points = ? WHERE id = ?', [newBalance, userId])
    
    // 记录积分明细
    await db.query(
      `INSERT INTO points_log (user_id, points, type, order_id, order_no, balance, remark) 
       VALUES (?, ?, 1, ?, ?, ?, ?)`,
      [userId, earnedPoints, orderId, orderNo, newBalance, `订单完成奖励，消费${orderAmount}元`]
    )
    
    // 更新订单的获得积分字段
    await db.query('UPDATE orders SET points_earned = ? WHERE id = ?', [earnedPoints, orderId])
    
    return earnedPoints
  } catch (error) {
    console.error('发放积分失败:', error)
    return 0
  }
}

// 内部方法：使用积分抵扣
async function usePointsForOrder(userId, orderId, orderNo, usePoints) {
  try {
    if (!usePoints || usePoints <= 0) return { usePoints: 0, deductAmount: 0 }
    
    // 获取用户当前积分
    const [users] = await db.query('SELECT points FROM users WHERE id = ?', [userId])
    if (users.length === 0) return { usePoints: 0, deductAmount: 0 }
    
    const currentPoints = users[0].points || 0
    
    // 实际使用的积分不能超过用户拥有的
    const actualUsePoints = Math.min(usePoints, currentPoints)
    if (actualUsePoints <= 0) return { usePoints: 0, deductAmount: 0 }
    
    const deductAmount = parseFloat((actualUsePoints * POINTS_TO_YUAN).toFixed(2))
    const newBalance = currentPoints - actualUsePoints
    
    // 更新用户积分
    await db.query('UPDATE users SET points = ? WHERE id = ?', [newBalance, userId])
    
    // 记录积分明细
    await db.query(
      `INSERT INTO points_log (user_id, points, type, order_id, order_no, balance, remark) 
       VALUES (?, ?, 2, ?, ?, ?, ?)`,
      [userId, -actualUsePoints, orderId, orderNo, newBalance, `订单抵扣${deductAmount}元`]
    )
    
    return { usePoints: actualUsePoints, deductAmount }
  } catch (error) {
    console.error('使用积分失败:', error)
    return { usePoints: 0, deductAmount: 0 }
  }
}

// 内部方法：订单取消时返还积分
async function refundPointsForOrder(userId, orderId, orderNo, usedPoints) {
  try {
    if (!usedPoints || usedPoints <= 0) return 0
    
    // 获取用户当前积分
    const [users] = await db.query('SELECT points FROM users WHERE id = ?', [userId])
    if (users.length === 0) return 0
    
    const currentPoints = users[0].points || 0
    const newBalance = currentPoints + usedPoints
    
    // 更新用户积分
    await db.query('UPDATE users SET points = ? WHERE id = ?', [newBalance, userId])
    
    // 记录积分明细
    await db.query(
      `INSERT INTO points_log (user_id, points, type, order_id, order_no, balance, remark) 
       VALUES (?, ?, 4, ?, ?, ?, ?)`,
      [userId, usedPoints, orderId, orderNo, newBalance, '订单取消，积分返还']
    )
    
    return usedPoints
  } catch (error) {
    console.error('返还积分失败:', error)
    return 0
  }
}

module.exports = {
  router,
  grantPointsForOrder,
  usePointsForOrder,
  refundPointsForOrder,
  POINTS_PER_YUAN,
  POINTS_TO_YUAN
}
