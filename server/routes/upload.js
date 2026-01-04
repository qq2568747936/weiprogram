const express = require('express')
const router = express.Router()
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const { authMiddleware } = require('../middleware/auth')

const DOMAIN = process.env.DOMAIN || 'https://www.qingyangxianmaoyi.com'

// 确保上传目录存在
const uploadDir = path.join(__dirname, '../uploads/products')
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

// 配置 multer 存储
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir)
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg'
    const filename = `product_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`
    cb(null, filename)
  }
})

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('只支持 jpg/png/gif/webp 格式的图片'))
    }
  }
})

// 单图上传
router.post('/image', authMiddleware, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ code: 400, message: '请选择图片文件' })
    }

    const imageUrl = `${DOMAIN}/miniapp-uploads/products/${req.file.filename}`

    res.json({
      code: 200,
      message: '上传成功',
      data: { url: imageUrl }
    })
  } catch (error) {
    console.error('上传图片失败:', error)
    res.status(500).json({ code: 500, message: error.message || '上传失败' })
  }
})

// 多图上传（最多10张）
router.post('/images', authMiddleware, upload.array('images', 10), (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ code: 400, message: '请选择图片文件' })
    }

    const urls = req.files.map(file => `${DOMAIN}/miniapp-uploads/products/${file.filename}`)

    res.json({
      code: 200,
      message: '上传成功',
      data: { urls }
    })
  } catch (error) {
    console.error('上传图片失败:', error)
    res.status(500).json({ code: 500, message: error.message || '上传失败' })
  }
})

// 错误处理中间件
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ code: 400, message: '图片大小不能超过5MB' })
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ code: 400, message: '最多只能上传10张图片' })
    }
  }
  res.status(500).json({ code: 500, message: error.message || '上传失败' })
})

module.exports = router
