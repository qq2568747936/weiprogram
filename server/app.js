const express = require('express')
const cors = require('cors')
const path = require('path')
require('dotenv').config()

const { login, checkAuth } = require('./middleware/auth')
const { apiLimiter } = require('./middleware/rateLimit')

const app = express()
const router = express.Router()
const PORT = process.env.PORT || 3000

// 信任代理（用于获取真实IP，配合 Nginx 使用）
app.set('trust proxy', 1)

// CORS 配置
const corsOptions = {
  origin: function (origin, callback) {
    // 允许无 origin 的请求（如小程序、curl 等）
    if (!origin) return callback(null, true)
    // 允许所有来源（生产环境可以限制特定域名）
    callback(null, true)
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}
app.use(cors(corsOptions))

// 请求体大小限制
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// 请求日志（开发环境）
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path}`)
    next()
  })
}

// 静态文件服务（图片上传目录）
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '30d', // 缓存30天
  etag: true
}))
app.use('/miniapp-uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '30d',
  etag: true
}))

// 后台管理静态文件
app.use('/miniapp-admin', express.static(path.join(__dirname, 'admin'), {
  index: 'index.html'
}))

// API 速率限制
app.use('/miniapp-api', apiLimiter)

// 认证路由
router.post('/auth/login', login)
router.get('/auth/check', checkAuth)

// 路由：统一挂载在 /miniapp-api 前缀下，避免与现有 /api 冲突
router.use('/categories', require('./routes/categories'))
router.use('/products', require('./routes/products'))
router.use('/banners', require('./routes/banners'))
router.use('/shop', require('./routes/shop'))

// 用户相关路由
const { router: userRouter } = require('./routes/user')
const { router: pointsRouter } = require('./routes/points')
const { router: eggsRouter } = require('./routes/eggs')
router.use('/user', userRouter)
router.use('/points', pointsRouter)
router.use('/eggs', eggsRouter)
router.use('/address', require('./routes/address'))
router.use('/cart', require('./routes/cart'))
router.use('/orders', require('./routes/orders'))
router.use('/payment', require('./routes/payment'))
router.use('/upload', require('./routes/upload'))

app.use('/miniapp-api', router)

// 根路径
app.get('/', (req, res) => {
  res.json({ 
    message: '轻养鲜贸易小程序API',
    version: '2.0.0',
    status: 'running'
  })
})

// 错误处理中间件
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] Error:`, err.stack)
  
  // 不在生产环境暴露错误详情
  const errorMessage = process.env.NODE_ENV === 'production' 
    ? '服务器内部错误' 
    : err.message
  
  res.status(err.status || 500).json({
    code: err.status || 500,
    message: errorMessage
  })
})

// 404处理
app.use((req, res) => {
  res.status(404).json({
    code: 404,
    message: '接口不存在',
    path: req.path
  })
})

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('收到 SIGTERM 信号，准备关闭服务器...')
  process.exit(0)
})

process.on('SIGINT', () => {
  console.log('收到 SIGINT 信号，准备关闭服务器...')
  process.exit(0)
})

// 未捕获的异常处理
process.on('uncaughtException', (err) => {
  console.error('未捕获的异常:', err)
  process.exit(1)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的 Promise 拒绝:', reason)
})

// 启动服务器
app.listen(PORT, () => {
  console.log(`[${new Date().toISOString()}] 服务器运行在 http://localhost:${PORT}`)
  console.log(`API 基础路径: /miniapp-api`)
  console.log(`后台管理: /miniapp-admin`)
})

module.exports = app
