import { config } from '../config'

interface RequestOptions {
  url: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  data?: any
  header?: any
  showLoading?: boolean
  loadingText?: string
  showError?: boolean
  needAuth?: boolean
}

interface RequestResult<T> {
  data: T
  statusCode: number
  header: any
}

/**
 * 获取 token
 */
function getToken(): string {
  return wx.getStorageSync('token') || ''
}

/**
 * 封装微信请求
 */
export function request<T>(options: RequestOptions): Promise<T> {
  const {
    url,
    method = 'GET',
    data = {},
    header = {},
    showLoading = false,
    loadingText = '加载中...',
    showError = true,
    needAuth = false
  } = options

  // 检查是否需要登录
  if (needAuth) {
    const token = getToken()
    if (!token) {
      return Promise.reject(new Error('请先登录'))
    }
  }

  if (showLoading) {
    wx.showLoading({ title: loadingText, mask: true })
  }

  // 添加 token 到请求头
  const token = getToken()
  const requestHeader: any = {
    'content-type': 'application/json',
    ...header
  }
  if (token) {
    requestHeader['Authorization'] = `Bearer ${token}`
  }

  return new Promise((resolve, reject) => {
    wx.request({
      url: config.apiUrl + url,
      method,
      data,
      header: requestHeader,
      timeout: config.timeout,
      success: (res: RequestResult<any>) => {
        if (showLoading) {
          wx.hideLoading()
        }

        if (res.statusCode === 200) {
          resolve(res.data as T)
        } else if (res.statusCode === 401) {
          // 清除登录状态
          wx.removeStorageSync('token')
          const app = getApp()
          if (app && app.clearLoginState) {
            app.clearLoginState()
          }
          if (showError) {
            wx.showToast({
              title: '请先登录',
              icon: 'none'
            })
          }
          reject(new Error('未授权'))
        } else if (res.statusCode === 404) {
          if (showError) {
            wx.showToast({
              title: '资源不存在',
              icon: 'none'
            })
          }
          reject(new Error('资源不存在'))
        } else {
          const errorMsg = (res.data && res.data.message) || '请求失败'
          if (showError) {
            wx.showToast({
              title: errorMsg,
              icon: 'none'
            })
          }
          reject(new Error(errorMsg))
        }
      },
      fail: (err) => {
        if (showLoading) {
          wx.hideLoading()
        }
        
        if (showError) {
          wx.showToast({
            title: '网络连接失败',
            icon: 'none'
          })
        }
        reject(err)
      }
    })
  })
}

/**
 * GET请求
 */
export function get<T>(url: string, data?: any, options?: Partial<RequestOptions>): Promise<T> {
  return request<T>({ url, method: 'GET', data, ...options })
}

/**
 * POST请求
 */
export function post<T>(url: string, data?: any, options?: Partial<RequestOptions>): Promise<T> {
  return request<T>({ url, method: 'POST', data, ...options })
}

/**
 * PUT请求
 */
export function put<T>(url: string, data?: any, options?: Partial<RequestOptions>): Promise<T> {
  return request<T>({ url, method: 'PUT', data, ...options })
}

/**
 * DELETE请求
 */
export function del<T>(url: string, data?: any, options?: Partial<RequestOptions>): Promise<T> {
  return request<T>({ url, method: 'DELETE', data, ...options })
}

/**
 * 图片加载失败处理
 */
export function handleImageError(e: any, defaultImage?: string) {
  const target = e.currentTarget
  target.src = defaultImage || config.defaultImage
}

/**
 * 格式化价格
 */
export function formatPrice(price: number | string): string {
  const num = typeof price === 'string' ? parseFloat(price) : price
  return num.toFixed(2)
}

/**
 * 防抖函数
 */
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number = 300
): (...args: Parameters<T>) => void {
  let timer: number | null = null
  return function (this: any, ...args: Parameters<T>) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      fn.apply(this, args)
    }, delay) as unknown as number
  }
}

/**
 * 节流函数
 */
export function throttle<T extends (...args: any[]) => any>(
  fn: T,
  delay: number = 300
): (...args: Parameters<T>) => void {
  let lastTime = 0
  return function (this: any, ...args: Parameters<T>) {
    const now = Date.now()
    if (now - lastTime >= delay) {
      lastTime = now
      fn.apply(this, args)
    }
  }
}
