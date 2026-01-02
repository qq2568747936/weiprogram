/**
 * 公共工具函数
 */

/**
 * 字段转换：下划线转驼峰
 * @param {any} obj - 要转换的对象或数组
 * @returns {any} 转换后的对象或数组
 */
function toCamelCase(obj) {
  if (Array.isArray(obj)) {
    return obj.map(item => toCamelCase(item))
  }
  // 保留 Date 对象，不进行转换
  if (obj instanceof Date) {
    return obj
  }
  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).reduce((result, key) => {
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
      result[camelKey] = toCamelCase(obj[key])
      return result
    }, {})
  }
  return obj
}

/**
 * 字段转换：驼峰转下划线
 * @param {any} obj - 要转换的对象或数组
 * @returns {any} 转换后的对象或数组
 */
function toSnakeCase(obj) {
  if (Array.isArray(obj)) {
    return obj.map(item => toSnakeCase(item))
  }
  if (obj instanceof Date) {
    return obj
  }
  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).reduce((result, key) => {
      const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`)
      result[snakeKey] = toSnakeCase(obj[key])
      return result
    }, {})
  }
  return obj
}

/**
 * 转义 SQL LIKE 查询中的特殊字符
 * @param {string} str - 要转义的字符串
 * @returns {string} 转义后的字符串
 */
function escapeLikePattern(str) {
  if (!str) return ''
  return str.replace(/[%_\\]/g, '\\$&')
}

/**
 * 安全的整数解析
 * @param {any} value - 要解析的值
 * @param {number} defaultValue - 默认值
 * @returns {number} 解析后的整数
 */
function safeParseInt(value, defaultValue = 0) {
  const parsed = parseInt(value, 10)
  return isNaN(parsed) ? defaultValue : parsed
}

/**
 * 分页参数处理
 * @param {object} query - 请求查询参数
 * @param {number} maxLimit - 最大限制数
 * @returns {object} { page, limit, offset }
 */
function getPagination(query, maxLimit = 100) {
  const page = Math.max(1, safeParseInt(query.page, 1))
  const limit = Math.min(maxLimit, Math.max(1, safeParseInt(query.limit, 20)))
  const offset = (page - 1) * limit
  return { page, limit, offset }
}

module.exports = {
  toCamelCase,
  toSnakeCase,
  escapeLikePattern,
  safeParseInt,
  getPagination
}
