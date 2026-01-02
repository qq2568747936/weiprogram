/**
 * 简单的内存速率限制中间件
 * 生产环境建议使用 Redis 实现
 */

const requestCounts = new Map()

// 定期清理过期记录（每分钟）
setInterval(() => {
  const now = Date.now()
  for (const [key, data] of requestCounts.entries()) {
    if (now - data.startTime > data.windowMs) {
      requestCounts.delete(key)
    }
  }
}, 60000)

/**
 * 创建速率限制中间件
 * @param {object} options 配置选项
 * @param {number} options.windowMs 时间窗口（毫秒），默认 1 分钟
 * @param {number} options.max 时间窗口内最大请求数，默认 100
 * @param {string} options.message 超限时的错误消息
 * @param {function} options.keyGenerator 生成限制键的函数
 * @returns {function} Express 中间件
 */
function createRateLimiter(options = {}) {
  const {
    windowMs = 60 * 1000,
    max = 100,
    message = '请求过于频繁，请稍后再试',
    keyGenerator = (req) => req.ip || req.connection.remoteAddress || 'unknown'
  } = options

  return (req, res, next) => {
    const key = keyGenerator(req)
    const now = Date.now()
    
    let record = requestCounts.get(key)
    
    if (!record || now - record.startTime > windowMs) {
      // 新窗口
      record = { count: 1, startTime: now, windowMs }
      requestCounts.set(key, record)
      return next()
    }
    
    record.count++
    
    if (record.count > max) {
      const retryAfter = Math.ceil((record.startTime + windowMs - now) / 1000)
      res.set('Retry-After', retryAfter)
      return res.status(429).json({
        code: 429,
        message,
        retryAfter
      })
    }
    
    next()
  }
}

// 预设的限制器
const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 100,
  message: '请求过于频繁，请稍后再试'
})

const strictLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: '操作过于频繁，请稍后再试'
})

const searchLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: '搜索请求过于频繁，请稍后再试'
})

module.exports = {
  createRateLimiter,
  apiLimiter,
  strictLimiter,
  searchLimiter
}
