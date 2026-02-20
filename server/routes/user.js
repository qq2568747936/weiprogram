const express = require('express')
const router = express.Router()
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const db = require('../config/database')
const { toCamelCase } = require('../utils/helpers')

const JWT_SECRET = process.env.JWT_SECRET || 'qyxgyl-miniapp-secret-key-2024'
const WX_APPID = process.env.WX_APPID || ''
const WX_SECRET = process.env.WX_SECRET || ''
const DOMAIN = process.env.DOMAIN || 'https://www.qingyangxianmaoyi.com'

// 存储用户的 session_key（用于解密手机号）
// 生产环境建议使用 Redis 存储
const sessionKeyStore = new Map()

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
      
      // 存储 session_key 用于后续解密手机号
      if (wxRes.session_key) {
        sessionKeyStore.set(openid, {
          sessionKey: wxRes.session_key,
          timestamp: Date.now()
        })
        // 清理过期的 session_key（超过2小时）
        cleanExpiredSessionKeys()
      }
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
    
    // 更新最后登录时间
    await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id])
    
    res.json({
      code: 200,
      message: '登录成功',
      data: {
        token,
        userInfo: toCamelCase({
          id: user.id,
          nickname: user.nickname || '',
          avatar: user.avatar || '',
          phone: user.phone || '',
          phone_verified: user.phone_verified || 0,
          points: user.points || 0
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
          phone: user.phone || '',
          phone_verified: user.phone_verified || 0,
          points: user.points || 0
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

// ==================== 手机号绑定相关接口 ====================

// 清理过期的 session_key
function cleanExpiredSessionKeys() {
  const now = Date.now()
  const expireTime = 2 * 60 * 60 * 1000 // 2小时
  for (const [key, value] of sessionKeyStore.entries()) {
    if (now - value.timestamp > expireTime) {
      sessionKeyStore.delete(key)
    }
  }
}

// 微信数据解密函数
function decryptWxData(sessionKey, encryptedData, iv) {
  try {
    const sessionKeyBuffer = Buffer.from(sessionKey, 'base64')
    const encryptedDataBuffer = Buffer.from(encryptedData, 'base64')
    const ivBuffer = Buffer.from(iv, 'base64')
    
    const decipher = crypto.createDecipheriv('aes-128-cbc', sessionKeyBuffer, ivBuffer)
    decipher.setAutoPadding(true)
    
    let decoded = decipher.update(encryptedDataBuffer, 'binary', 'utf8')
    decoded += decipher.final('utf8')
    
    return JSON.parse(decoded)
  } catch (error) {
    console.error('解密失败:', error)
    return null
  }
}

// 方式1：通过 code 获取手机号（推荐，微信新版API）
router.post('/bindPhoneByCode', userAuth, async (req, res) => {
  try {
    const { code } = req.body
    
    if (!code) {
      return res.status(400).json({ code: 400, message: '缺少手机号授权码' })
    }
    
    if (!WX_APPID || !WX_SECRET) {
      // 开发环境模拟
      const mockPhone = '138' + Math.random().toString().slice(2, 10)
      await db.query(
        'UPDATE users SET phone = ?, phone_verified = 1 WHERE id = ?',
        [mockPhone, req.user.userId]
      )
      return res.json({
        code: 200,
        message: '绑定成功（开发模式）',
        data: { phone: mockPhone }
      })
    }
    
    // 调用微信接口获取手机号
    const https = require('https')
    const accessTokenUrl = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${WX_APPID}&secret=${WX_SECRET}`
    
    // 先获取 access_token
    const tokenRes = await new Promise((resolve, reject) => {
      https.get(accessTokenUrl, (response) => {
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
    
    if (tokenRes.errcode) {
      console.error('获取 access_token 失败:', tokenRes)
      return res.status(400).json({ code: 400, message: '获取手机号失败' })
    }
    
    const accessToken = tokenRes.access_token
    
    // 使用 access_token 和 code 获取手机号
    const phoneUrl = `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${accessToken}`
    
    const phoneRes = await new Promise((resolve, reject) => {
      const postData = JSON.stringify({ code })
      const urlObj = new URL(phoneUrl)
      
      const options = {
        hostname: urlObj.hostname,
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData)
        }
      }
      
      const request = https.request(options, (response) => {
        let data = ''
        response.on('data', chunk => data += chunk)
        response.on('end', () => {
          try {
            resolve(JSON.parse(data))
          } catch (e) {
            reject(e)
          }
        })
      })
      
      request.on('error', reject)
      request.write(postData)
      request.end()
    })
    
    if (phoneRes.errcode !== 0) {
      console.error('获取手机号失败:', phoneRes)
      return res.status(400).json({ 
        code: 400, 
        message: phoneRes.errmsg || '获取手机号失败，请重试' 
      })
    }
    
    const phoneNumber = phoneRes.phone_info.phoneNumber
    
    // 检查手机号是否已被其他用户绑定
    const [existingUsers] = await db.query(
      'SELECT id FROM users WHERE phone = ? AND id != ?',
      [phoneNumber, req.user.userId]
    )
    
    if (existingUsers.length > 0) {
      return res.status(400).json({ 
        code: 400, 
        message: '该手机号已被其他账号绑定' 
      })
    }
    
    // 更新用户手机号
    await db.query(
      'UPDATE users SET phone = ?, phone_verified = 1 WHERE id = ?',
      [phoneNumber, req.user.userId]
    )
    
    res.json({
      code: 200,
      message: '绑定成功',
      data: { phone: phoneNumber }
    })
    
  } catch (error) {
    console.error('绑定手机号失败:', error)
    res.status(500).json({ code: 500, message: '绑定失败，请重试' })
  }
})

// 方式2：通过加密数据解密获取手机号（旧版API，兼容）
router.post('/bindPhone', userAuth, async (req, res) => {
  try {
    const { encryptedData, iv } = req.body
    
    if (!encryptedData || !iv) {
      return res.status(400).json({ code: 400, message: '缺少加密数据' })
    }
    
    // 获取用户的 session_key
    const [users] = await db.query('SELECT openid FROM users WHERE id = ?', [req.user.userId])
    if (users.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' })
    }
    
    const openid = users[0].openid
    const sessionData = sessionKeyStore.get(openid)
    
    if (!sessionData) {
      return res.status(400).json({ 
        code: 400, 
        message: '登录状态已过期，请重新登录后再绑定手机号' 
      })
    }
    
    // 解密手机号数据
    const decrypted = decryptWxData(sessionData.sessionKey, encryptedData, iv)
    
    if (!decrypted || !decrypted.phoneNumber) {
      return res.status(400).json({ code: 400, message: '解密失败，请重新授权' })
    }
    
    const phoneNumber = decrypted.phoneNumber
    
    // 检查手机号是否已被其他用户绑定
    const [existingUsers] = await db.query(
      'SELECT id FROM users WHERE phone = ? AND id != ?',
      [phoneNumber, req.user.userId]
    )
    
    if (existingUsers.length > 0) {
      return res.status(400).json({ 
        code: 400, 
        message: '该手机号已被其他账号绑定' 
      })
    }
    
    // 更新用户手机号
    await db.query(
      'UPDATE users SET phone = ?, phone_verified = 1 WHERE id = ?',
      [phoneNumber, req.user.userId]
    )
    
    res.json({
      code: 200,
      message: '绑定成功',
      data: { phone: phoneNumber }
    })
    
  } catch (error) {
    console.error('绑定手机号失败:', error)
    res.status(500).json({ code: 500, message: '绑定失败，请重试' })
  }
})

// 解绑手机号
router.post('/unbindPhone', userAuth, async (req, res) => {
  try {
    await db.query(
      'UPDATE users SET phone = "", phone_verified = 0 WHERE id = ?',
      [req.user.userId]
    )
    
    res.json({
      code: 200,
      message: '解绑成功'
    })
  } catch (error) {
    console.error('解绑手机号失败:', error)
    res.status(500).json({ code: 500, message: '解绑失败' })
  }
})

module.exports = { router, userAuth }
