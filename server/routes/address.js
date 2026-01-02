const express = require('express')
const router = express.Router()
const db = require('../config/database')
const { userAuth } = require('./user')
const { toCamelCase } = require('../utils/helpers')

// 获取地址列表
router.get('/', userAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC',
      [req.user.userId]
    )
    res.json({ code: 200, data: toCamelCase(rows) })
  } catch (error) {
    res.status(500).json({ code: 500, message: '获取地址失败' })
  }
})

// 获取默认地址
router.get('/default', userAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC LIMIT 1',
      [req.user.userId]
    )
    res.json({ code: 200, data: rows.length > 0 ? toCamelCase(rows[0]) : null })
  } catch (error) {
    res.status(500).json({ code: 500, message: '获取地址失败' })
  }
})

// 添加地址
router.post('/', userAuth, async (req, res) => {
  try {
    const { name, phone, province, city, district, detail, isDefault } = req.body
    
    if (!name || !phone || !detail) {
      return res.status(400).json({ code: 400, message: '请填写完整的收货信息' })
    }
    
    // 如果设为默认，先取消其他默认地址
    if (isDefault) {
      await db.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.userId])
    }
    
    const [result] = await db.query(
      `INSERT INTO addresses (user_id, name, phone, province, city, district, detail, is_default) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.userId, name, phone, province || '', city || '', district || '', detail, isDefault ? 1 : 0]
    )
    
    res.json({ code: 200, message: '添加成功', data: { id: result.insertId } })
  } catch (error) {
    res.status(500).json({ code: 500, message: '添加地址失败' })
  }
})

// 更新地址
router.put('/:id', userAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { name, phone, province, city, district, detail, isDefault } = req.body
    
    // 验证地址属于当前用户
    const [existing] = await db.query(
      'SELECT id FROM addresses WHERE id = ? AND user_id = ?',
      [id, req.user.userId]
    )
    if (existing.length === 0) {
      return res.status(404).json({ code: 404, message: '地址不存在' })
    }
    
    if (isDefault) {
      await db.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.userId])
    }
    
    await db.query(
      `UPDATE addresses SET name = ?, phone = ?, province = ?, city = ?, district = ?, detail = ?, is_default = ? WHERE id = ?`,
      [name, phone, province || '', city || '', district || '', detail, isDefault ? 1 : 0, id]
    )
    
    res.json({ code: 200, message: '更新成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '更新地址失败' })
  }
})

// 删除地址
router.delete('/:id', userAuth, async (req, res) => {
  try {
    const { id } = req.params
    await db.query('DELETE FROM addresses WHERE id = ? AND user_id = ?', [id, req.user.userId])
    res.json({ code: 200, message: '删除成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '删除地址失败' })
  }
})

// 设为默认地址
router.put('/:id/default', userAuth, async (req, res) => {
  try {
    const { id } = req.params
    await db.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.userId])
    await db.query('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [id, req.user.userId])
    res.json({ code: 200, message: '设置成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '设置失败' })
  }
})

module.exports = router
