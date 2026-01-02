const mysql = require('mysql2')

// 创建数据库连接池
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'qyxgyl',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // 连接超时时间
  connectTimeout: 10000,
  // 空闲连接超时时间（毫秒）
  idleTimeout: 60000,
  // 启用 keep-alive
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  // 设置时区为北京时间
  timezone: '+08:00'
})

// 使用Promise包装
const promisePool = pool.promise()

// 测试数据库连接
pool.getConnection((err, connection) => {
  if (err) {
    console.error('数据库连接失败:', err.message)
    console.error('请检查数据库配置和服务是否正常运行')
    return
  }
  console.log('数据库连接成功')
  connection.release()
})

// 处理连接池错误
pool.on('error', (err) => {
  console.error('数据库连接池错误:', err.message)
  if (err.code === 'PROTOCOL_CONNECTION_LOST') {
    console.error('数据库连接丢失，连接池将自动重连')
  }
})

module.exports = promisePool
