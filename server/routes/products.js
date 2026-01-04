const express = require('express')
const router = express.Router()
const db = require('../config/database')
const { authMiddleware } = require('../middleware/auth')
const { toCamelCase, escapeLikePattern, getPagination, normalizeProductImages } = require('../utils/helpers')

// 获取所有商品（支持分页、筛选和搜索）
router.get('/', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20))
    const offset = (page - 1) * limit
    const { categoryId, keyword, status } = req.query
    
    let sql = `
      SELECT p.*, c.name as category_name 
      FROM products p 
      LEFT JOIN categories c ON p.category_id = c.id 
      WHERE 1=1
    `
    const params = []
    
    if (categoryId) {
      sql += ' AND p.category_id = ?'
      params.push(parseInt(categoryId))
    }
    
    if (keyword) {
      const escapedKeyword = escapeLikePattern(keyword)
      sql += ' AND (p.name LIKE ? OR p.description LIKE ?) ESCAPE \'\\\''
      params.push(`%${escapedKeyword}%`, `%${escapedKeyword}%`)
    }
    
    // status 参数处理：空字符串表示查询所有，有值则按状态筛选，无参数默认只查上架的
    if (status === '') {
      // 空字符串：查询所有状态（后台管理用）
    } else if (status !== undefined) {
      sql += ' AND p.status = ?'
      params.push(parseInt(status))
    } else {
      // 默认只返回上架商品（小程序端）
      sql += ' AND p.status = 1'
    }
    
    sql += ' ORDER BY p.sort ASC, p.created_at DESC LIMIT ? OFFSET ?'
    params.push(limit, offset)
    
    const [rows] = await db.query(sql, params)
    
    // 获取总数
    let countSql = 'SELECT COUNT(*) as total FROM products p WHERE 1=1'
    const countParams = []
    if (categoryId) {
      countSql += ' AND p.category_id = ?'
      countParams.push(parseInt(categoryId))
    }
    if (keyword) {
      const escapedKeyword = escapeLikePattern(keyword)
      countSql += ' AND (p.name LIKE ? OR p.description LIKE ?) ESCAPE \'\\\''
      countParams.push(`%${escapedKeyword}%`, `%${escapedKeyword}%`)
    }
    // status 参数处理：空字符串表示查询所有
    if (status === '') {
      // 空字符串：查询所有状态
    } else if (status !== undefined) {
      countSql += ' AND p.status = ?'
      countParams.push(parseInt(status))
    } else {
      countSql += ' AND p.status = 1'
    }
    const [countResult] = await db.query(countSql, countParams)
    
    res.json({
      code: 200,
      message: 'success',
      data: normalizeProductImages(toCamelCase(rows)),
      pagination: {
        page,
        limit,
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / limit)
      }
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取商品列表失败'
    })
  }
})

// 根据分类ID获取商品
router.get('/category/:categoryId', async (req, res) => {
  try {
    const categoryId = parseInt(req.params.categoryId)
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20))
    const offset = (page - 1) * limit
    
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.id 
       WHERE p.category_id = ? AND p.status = 1
       ORDER BY p.sort ASC, p.created_at DESC
       LIMIT ? OFFSET ?`,
      [categoryId, limit, offset]
    )
    
    const [countResult] = await db.query(
      'SELECT COUNT(*) as total FROM products WHERE category_id = ? AND status = 1',
      [categoryId]
    )
    
    res.json({
      code: 200,
      message: 'success',
      data: normalizeProductImages(toCamelCase(rows)),
      pagination: {
        page,
        limit,
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / limit)
      }
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取商品失败'
    })
  }
})

// 根据ID获取商品详情
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.id 
       WHERE p.id = ?`,
      [id]
    )
    
    if (rows.length === 0) {
      return res.status(404).json({
        code: 404,
        message: '商品不存在'
      })
    }
    
    // 处理图片 - image 是主图，images 是细节图（分开存储）
    const product = rows[0]
    if (product.images) {
      try {
        product.images = JSON.parse(product.images)
      } catch (e) {
        product.images = []
      }
    } else {
      product.images = []
    }
    
    res.json({
      code: 200,
      message: 'success',
      data: normalizeProductImages(toCamelCase(product))
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取商品详情失败'
    })
  }
})

// 创建商品（管理员功能）
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { 
      categoryId, name, image, images, price, originalPrice, unit, 
      stock, sales, description, detail, origin, spec, tags,
      sort, status, isRecommend, isHot, isNew
    } = req.body
    
    const imagesJson = images ? JSON.stringify(images) : null
    
    const [result] = await db.query(
      `INSERT INTO products 
       (category_id, name, image, images, price, original_price, unit, stock, sales,
        description, detail, origin, spec, tags, sort, status, is_recommend, is_hot, is_new) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [categoryId, name, image, imagesJson, price, originalPrice || null, unit || '件', 
       stock || 0, sales || 0, description || '', detail || '', origin || '', spec || '', 
       tags || '', sort || 0, status !== undefined ? status : 1,
       isRecommend || 0, isHot || 0, isNew || 0]
    )
    
    res.json({
      code: 200,
      message: '创建成功',
      data: { id: result.insertId }
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '创建商品失败'
    })
  }
})

// 更新商品（管理员功能）
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const { 
      categoryId, name, image, images, price, originalPrice, unit, 
      stock, sales, description, detail, origin, spec, tags,
      sort, status, isRecommend, isHot, isNew
    } = req.body
    
    const imagesJson = images ? JSON.stringify(images) : null
    
    await db.query(
      `UPDATE products SET 
       category_id = ?, name = ?, image = ?, images = ?, 
       price = ?, original_price = ?, unit = ?, stock = ?, sales = ?,
       description = ?, detail = ?, origin = ?, spec = ?, tags = ?,
       sort = ?, status = ?, is_recommend = ?, is_hot = ?, is_new = ?
       WHERE id = ?`,
      [categoryId, name, image, imagesJson, price, originalPrice || null, unit, 
       stock, sales || 0, description, detail || '', origin, spec, tags || '',
       sort || 0, status, isRecommend || 0, isHot || 0, isNew || 0, id]
    )
    
    res.json({
      code: 200,
      message: '更新成功'
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '更新商品失败'
    })
  }
})

// 删除商品（管理员功能）
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    
    await db.query('DELETE FROM products WHERE id = ?', [id])
    
    res.json({
      code: 200,
      message: '删除成功'
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '删除商品失败'
    })
  }
})

// 获取推荐商品
router.get('/recommend/list', async (req, res) => {
  try {
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit) || 10))
    
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.id 
       WHERE p.status = 1 AND p.is_recommend = 1
       ORDER BY p.sort ASC, p.created_at DESC
       LIMIT ?`,
      [limit]
    )
    
    res.json({
      code: 200,
      message: 'success',
      data: normalizeProductImages(toCamelCase(rows))
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取推荐商品失败'
    })
  }
})

// 获取热销商品
router.get('/hot/list', async (req, res) => {
  try {
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit) || 10))
    
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.id 
       WHERE p.status = 1 AND p.is_hot = 1
       ORDER BY p.sales DESC, p.created_at DESC
       LIMIT ?`,
      [limit]
    )
    
    res.json({
      code: 200,
      message: 'success',
      data: normalizeProductImages(toCamelCase(rows))
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取热销商品失败'
    })
  }
})

// 获取新品
router.get('/new/list', async (req, res) => {
  try {
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit) || 10))
    
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.id 
       WHERE p.status = 1 AND p.is_new = 1
       ORDER BY p.created_at DESC
       LIMIT ?`,
      [limit]
    )
    
    res.json({
      code: 200,
      message: 'success',
      data: normalizeProductImages(toCamelCase(rows))
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取新品失败'
    })
  }
})

module.exports = router
