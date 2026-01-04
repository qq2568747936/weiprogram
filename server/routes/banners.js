const express = require('express')
const router = express.Router()
const db = require('../config/database')
const { authMiddleware } = require('../middleware/auth')
const { toCamelCase, normalizeProductImages, normalizeImageUrl } = require('../utils/helpers')

// 处理轮播图图片
function normalizeBannerImages(data) {
  if (Array.isArray(data)) {
    return data.map(item => normalizeBannerImages(item))
  }
  if (data && typeof data === 'object') {
    const result = { ...data }
    if (result.image) {
      result.image = normalizeImageUrl(result.image)
    }
    return result
  }
  return data
}

// 获取所有轮播图
router.get('/', async (req, res) => {
  try {
    const { status } = req.query
    let sql = 'SELECT * FROM banners WHERE 1=1'
    const params = []
    
    // status 参数处理：空字符串表示查询所有，有值则按状态筛选，无参数默认只查启用的
    if (status === '') {
      // 空字符串：查询所有状态（后台管理用）
    } else if (status !== undefined) {
      sql += ' AND status = ?'
      params.push(parseInt(status))
    } else {
      // 默认只返回启用的轮播图（小程序端）
      sql += ' AND status = 1'
    }
    
    sql += ' ORDER BY sort ASC'
    
    const [rows] = await db.query(sql, params)
    
    res.json({
      code: 200,
      message: 'success',
      data: normalizeBannerImages(toCamelCase(rows))
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取轮播图失败'
    })
  }
})

// 根据ID获取轮播图
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const [rows] = await db.query(
      'SELECT * FROM banners WHERE id = ?',
      [id]
    )
    
    if (rows.length === 0) {
      return res.status(404).json({
        code: 404,
        message: '轮播图不存在'
      })
    }
    
    res.json({
      code: 200,
      message: 'success',
      data: normalizeBannerImages(toCamelCase(rows[0]))
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '获取轮播图失败'
    })
  }
})

// 创建轮播图（管理员功能）
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { image, title, link, linkType, linkId, sort, status } = req.body
    
    const [result] = await db.query(
      'INSERT INTO banners (image, title, link, link_type, link_id, sort, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [image, title || '', link || '', linkType || 'none', linkId || null, sort || 0, status !== undefined ? status : 1]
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
      message: '创建轮播图失败'
    })
  }
})

// 更新轮播图（管理员功能）
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    const { image, title, link, linkType, linkId, sort, status } = req.body
    
    await db.query(
      'UPDATE banners SET image = ?, title = ?, link = ?, link_type = ?, link_id = ?, sort = ?, status = ? WHERE id = ?',
      [image, title, link, linkType || 'none', linkId || null, sort, status, id]
    )
    
    res.json({
      code: 200,
      message: '更新成功'
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '更新轮播图失败'
    })
  }
})

// 删除轮播图（管理员功能）
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id)
    
    await db.query('DELETE FROM banners WHERE id = ?', [id])
    
    res.json({
      code: 200,
      message: '删除成功'
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      code: 500,
      message: '删除轮播图失败'
    })
  }
})

module.exports = router
