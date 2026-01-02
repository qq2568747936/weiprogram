const express = require('express')
const router = express.Router()
const db = require('../config/database')
const { authMiddleware } = require('../middleware/auth')

// 字段转换：下划线转驼峰
function toCamelCase(obj) {
  if (Array.isArray(obj)) {
    return obj.map(item => toCamelCase(item))
  }
  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).reduce((result, key) => {
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
      result[camelKey] = toCamelCase(obj[key])
      return result
    }, {})
  }
  return obj
}

// 获取商家信息
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM shop_info LIMIT 1')
    
    res.json({
      code: 200,
      message: 'success',
      data: rows.length > 0 ? toCamelCase(rows[0]) : null
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取商家信息失败',
      error: error.message
    })
  }
})

// 更新商家信息（管理员功能）
router.put('/', authMiddleware, async (req, res) => {
  try {
    const { name, logo, phone, wechat, address, description, businessHours, notice } = req.body
    
    // 检查是否存在记录
    const [existing] = await db.query('SELECT id FROM shop_info LIMIT 1')
    
    if (existing.length > 0) {
      await db.query(
        `UPDATE shop_info SET 
         name = ?, logo = ?, phone = ?, wechat = ?, 
         address = ?, description = ?, business_hours = ?, notice = ?
         WHERE id = ?`,
        [name, logo || '', phone || '', wechat || '', 
         address || '', description || '', businessHours || '', notice || '', existing[0].id]
      )
    } else {
      await db.query(
        `INSERT INTO shop_info (name, logo, phone, wechat, address, description, business_hours, notice)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, logo || '', phone || '', wechat || '', 
         address || '', description || '', businessHours || '', notice || '']
      )
    }
    
    res.json({
      code: 200,
      message: '更新成功'
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '更新商家信息失败',
      error: error.message
    })
  }
})

module.exports = router
