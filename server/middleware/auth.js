const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET || 'qyxgyl-miniapp-secret-key-2024'
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'qyxgyl123456'

// 登录失败计数器（简单的暴力破解防护）
const loginAttempts = new Map()
const MAX_ATTEMPTS = 5
const LOCK_TIME = 15 * 60 * 1000 // 15分钟

// 验证管理员身份
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      code: 401,
      message: '未登录，请先登录'
    })
  }
  
  const token = authHeader.substring(7) // 移除 'Bearer ' 前缀
  
  if (!token) {
    return res.status(401).json({
      code: 401,
      message: '未登录，请先登录'
    })
  }
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET)
    req.admin = decoded
    next()
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        code: 401,
        message: '登录已过期，请重新登录'
      })
    }
    return res.status(401).json({
      code: 401,
      message: '无效的登录凭证'
    })
  }
}

// 管理员登录
function login(req, res) {
  const { username, password } = req.body
  const clientIP = req.ip || req.connection.remoteAddress || 'unknown'
  
  // 检查是否被锁定
  const attemptInfo = loginAttempts.get(clientIP)
  if (attemptInfo && attemptInfo.count >= MAX_ATTEMPTS) {
    const timePassed = Date.now() - attemptInfo.lastAttempt
    if (timePassed < LOCK_TIME) {
      const remainingMinutes = Math.ceil((LOCK_TIME - timePassed) / 60000)
      return res.status(429).json({
        code: 429,
        message: `登录尝试次数过多，请${remainingMinutes}分钟后再试`
      })
    } else {
      // 锁定时间已过，重置计数
      loginAttempts.delete(clientIP)
    }
  }
  
  // 验证输入
  if (!username || !password) {
    return res.status(400).json({
      code: 400,
      message: '用户名和密码不能为空'
    })
  }
  
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    // 登录成功，清除失败计数
    loginAttempts.delete(clientIP)
    
    const token = jwt.sign(
      { username, role: 'admin' },
      JWT_SECRET,
      { expiresIn: '7d' }
    )
    
    res.json({
      code: 200,
      message: '登录成功',
      data: { token }
    })
  } else {
    // 记录失败尝试
    const current = loginAttempts.get(clientIP) || { count: 0, lastAttempt: 0 }
    loginAttempts.set(clientIP, {
      count: current.count + 1,
      lastAttempt: Date.now()
    })
    
    const remainingAttempts = MAX_ATTEMPTS - (current.count + 1)
    
    res.status(401).json({
      code: 401,
      message: remainingAttempts > 0 
        ? `用户名或密码错误，还剩${remainingAttempts}次尝试机会`
        : '用户名或密码错误'
    })
  }
}

// 验证登录状态
function checkAuth(req, res) {
  const token = req.headers.authorization?.replace('Bearer ', '')
  
  if (!token) {
    return res.json({ code: 200, data: { isLogin: false } })
  }
  
  try {
    jwt.verify(token, JWT_SECRET)
    res.json({ code: 200, data: { isLogin: true } })
  } catch (error) {
    res.json({ code: 200, data: { isLogin: false } })
  }
}

module.exports = {
  authMiddleware,
  login,
  checkAuth,
  JWT_SECRET
}
