const express = require('express')
const router = express.Router()
const db = require('../config/database')
const { userAuth } = require('./user')
const { toCamelCase } = require('../utils/helpers')

// 获取购物车列表
router.get('/', userAuth, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT c.*, p.name, p.image, p.price, p.unit, p.stock, p.status
      FROM cart c
      LEFT JOIN products p ON c.product_id = p.id
      WHERE c.user_id = ?
      ORDER BY c.created_at DESC
    `, [req.user.userId])
    
    // 过滤掉已下架或已删除的商品
    const validItems = rows.filter(item => item.name && item.status === 1)
    
    res.json({ code: 200, data: toCamelCase(validItems) })
  } catch (error) {
    res.status(500).json({ code: 500, message: '获取购物车失败' })
  }
})

// 获取购物车数量
router.get('/count', userAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT SUM(quantity) as count FROM cart WHERE user_id = ?',
      [req.user.userId]
    )
    res.json({ code: 200, data: { count: rows[0].count || 0 } })
  } catch (error) {
    res.status(500).json({ code: 500, message: '获取购物车数量失败' })
  }
})

// 添加到购物车
router.post('/', userAuth, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body
    
    if (!productId) {
      return res.status(400).json({ code: 400, message: '商品ID不能为空' })
    }
    
    // 检查商品是否存在且上架
    const [products] = await db.query(
      'SELECT id, stock, status FROM products WHERE id = ?',
      [productId]
    )
    if (products.length === 0 || products[0].status !== 1) {
      return res.status(400).json({ code: 400, message: '商品不存在或已下架' })
    }
    
    // 检查是否已在购物车
    const [existing] = await db.query(
      'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?',
      [req.user.userId, productId]
    )
    
    if (existing.length > 0) {
      // 更新数量
      const newQuantity = existing[0].quantity + quantity
      await db.query('UPDATE cart SET quantity = ? WHERE id = ?', [newQuantity, existing[0].id])
    } else {
      // 新增
      await db.query(
        'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
        [req.user.userId, productId, quantity]
      )
    }
    
    // 返回购物车总数
    const [countResult] = await db.query(
      'SELECT SUM(quantity) as count FROM cart WHERE user_id = ?',
      [req.user.userId]
    )
    
    res.json({ 
      code: 200, 
      message: '添加成功',
      data: { count: countResult[0].count || 0 }
    })
  } catch (error) {
    res.status(500).json({ code: 500, message: '添加失败' })
  }
})

// 更新购物车商品数量
router.put('/:id', userAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { quantity } = req.body
    
    if (quantity < 1) {
      return res.status(400).json({ code: 400, message: '数量不能小于1' })
    }
    
    await db.query(
      'UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?',
      [quantity, id, req.user.userId]
    )
    
    res.json({ code: 200, message: '更新成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '更新失败' })
  }
})

// 删除购物车商品
router.delete('/:id', userAuth, async (req, res) => {
  try {
    const { id } = req.params
    await db.query('DELETE FROM cart WHERE id = ? AND user_id = ?', [id, req.user.userId])
    res.json({ code: 200, message: '删除成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '删除失败' })
  }
})

// 清空购物车
router.delete('/', userAuth, async (req, res) => {
  try {
    await db.query('DELETE FROM cart WHERE user_id = ?', [req.user.userId])
    res.json({ code: 200, message: '清空成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '清空失败' })
  }
})

// 更新选中状态
router.put('/:id/selected', userAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { selected } = req.body
    await db.query(
      'UPDATE cart SET selected = ? WHERE id = ? AND user_id = ?',
      [selected ? 1 : 0, id, req.user.userId]
    )
    res.json({ code: 200, message: '更新成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '更新失败' })
  }
})

// 全选/取消全选
router.put('/select-all', userAuth, async (req, res) => {
  try {
    const { selected } = req.body
    await db.query(
      'UPDATE cart SET selected = ? WHERE user_id = ?',
      [selected ? 1 : 0, req.user.userId]
    )
    res.json({ code: 200, message: '更新成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '更新失败' })
  }
})

module.exports = router
