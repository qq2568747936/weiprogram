const express = require('express')
const router = express.Router()
const jwt = require('jsonwebtoken')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const db = require('../config/database')
const { toCamelCase } = require('../utils/helpers')

const JWT_SECRET = process.env.JWT_SECRET || 'qyxgyl-miniapp-secret-key-2024'
const WX_APPID = process.env.WX_APPID || ''
const WX_SECRET = process.env.WX_SECRET || ''
const DOMAIN = process.env.DOMAIN || 'https://www.qingyangxianmaoyi.com'

// 确保上传目录存在
const avatarDir = path.join(__dirname, '../uploads/avatars')
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true })
}

// 配置 multer 存储
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, avatarDir)
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png'
    const filename = `avatar_${req.user.userId}_${Date.now()}${ext}`
    cb(null, filename)
  }
})

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('只支持 jpg/png/gif/webp 格式'))
    }
  }
})

// 用户认证中间件
async function userAuth(req, res, next) {
  const authHeader = req.headers.authorization
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ code: 401, message: '请先登录' })
  }
  
  const token = authHeader.substring(7)
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET)
    req.user = decoded
    next()
  } catch (error) {
    return res.status(401).json({ code: 401, message: '登录已过期，请重新登录' })
  }
}

// 微信登录
router.post('/login', async (req, res) => {
  try {
    const { code } = req.body
    
    if (!code) {
      return res.status(400).json({ code: 400, message: '缺少登录凭证' })
    }
    
    // 调用微信接口获取 openid
    let openid = ''
    
    if (WX_APPID && WX_SECRET) {
      // 生产环境：调用微信接口
      const https = require('https')
      const wxUrl = `https://api.weixin.qq.com/sns/jscode2session?appid=${WX_APPID}&secret=${WX_SECRET}&js_code=${code}&grant_type=authorization_code`
      
      const wxRes = await new Promise((resolve, reject) => {
        https.get(wxUrl, (response) => {
          let data = ''
          response.on('data', chunk => data += chunk)
          response.on('end', () => {
            try {
              resolve(JSON.parse(data))
            } catch (e) {
              reject(e)
            }
          })
        }).on('error', reject)
      })
      
      if (wxRes.errcode) {
        console.error('微信登录失败:', wxRes)
        return res.status(400).json({ code: 400, message: '微信登录失败' })
      }
      
      openid = wxRes.openid
    } else {
      // 开发环境：使用 code 作为模拟 openid
      openid = 'dev_' + code
    }
    
    // 查找或创建用户
    let [users] = await db.query('SELECT * FROM users WHERE openid = ?', [openid])
    let user
    
    if (users.length === 0) {
      // 新用户，创建记录
      const [result] = await db.query(
        'INSERT INTO users (openid) VALUES (?)',
        [openid]
      )
      user = { id: result.insertId, openid, nickname: '', avatar: '' }
    } else {
      user = users[0]
    }
    
    // 生成 token
    const token = jwt.sign(
      { userId: user.id, openid: user.openid },
      JWT_SECRET,
      { expiresIn: '30d' }
    )
    
    res.json({
      code: 200,
      message: '登录成功',
      data: {
        token,
        userInfo: toCamelCase({
          id: user.id,
          nickname: user.nickname || '',
          avatar: user.avatar || '',
          phone: user.phone || ''
        })
      }
    })
  } catch (error) {
    console.error('登录失败:', error)
    res.status(500).json({ code: 500, message: '登录失败', error: error.message })
  }
})

// 检查登录状态
router.get('/check', userAuth, async (req, res) => {
  try {
    const [users] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.userId])
    
    if (users.length === 0) {
      return res.status(401).json({ code: 401, message: '用户不存在' })
    }
    
    const user = users[0]
    res.json({
      code: 200,
      data: {
        isLogin: true,
        userInfo: toCamelCase({
          id: user.id,
          nickname: user.nickname || '',
          avatar: user.avatar || '',
          phone: user.phone || ''
        })
      }
    })
  } catch (error) {
    res.status(500).json({ code: 500, message: '检查登录状态失败' })
  }
})

// 更新用户信息
router.put('/profile', userAuth, async (req, res) => {
  try {
    const { nickname, avatar, phone } = req.body
    
    await db.query(
      'UPDATE users SET nickname = ?, avatar = ?, phone = ? WHERE id = ?',
      [nickname || '', avatar || '', phone || '', req.user.userId]
    )
    
    res.json({ code: 200, message: '更新成功' })
  } catch (error) {
    res.status(500).json({ code: 500, message: '更新失败' })
  }
})

// 获取用户信息
router.get('/profile', userAuth, async (req, res) => {
  try {
    const [users] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.userId])
    
    if (users.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' })
    }
    
    res.json({
      code: 200,
      data: toCamelCase(users[0])
    })
  } catch (error) {
    res.status(500).json({ code: 500, message: '获取用户信息失败' })
  }
})

// 上传头像
router.post('/avatar', userAuth, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ code: 400, message: '请选择头像文件' })
    }

    // 生成头像URL
    const avatarUrl = `${DOMAIN}/miniapp-uploads/avatars/${req.file.filename}`

    // 更新数据库
    await db.query('UPDATE users SET avatar = ? WHERE id = ?', [avatarUrl, req.user.userId])

    res.json({
      code: 200,
      message: '上传成功',
      data: { url: avatarUrl }
    })
  } catch (error) {
    console.error('上传头像失败:', error)
    res.status(500).json({ code: 500, message: error.message || '上传失败' })
  }
})

module.exports = { router, userAuth }
