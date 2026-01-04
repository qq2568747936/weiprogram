// app.ts
import { get, post } from './utils/request'
import { apiPath } from './config'
import { UserInfo, ApiResponse } from './types/index'

// 登录状态变化回调
type LoginCallback = (isLogin: boolean) => void

App({
  globalData: {
    isLogin: false,
    userInfo: null as UserInfo | null,
    token: '',
    loginChecked: false // 标记登录状态是否已检查完成
  },

  // 登录状态变化回调列表
  _loginCallbacks: [] as LoginCallback[],

  onLaunch() {
    // 先从本地存储恢复登录状态（快速显示）
    const token = wx.getStorageSync('token')
    if (token) {
      this.globalData.token = token
      this.globalData.isLogin = true // 先假设已登录，后续验证
    }
    // 异步验证登录状态
    this.checkLoginStatus()
    // 检查更新
    this.checkUpdate()
  },

  // 注册登录状态变化回调
  onLoginStateChange(callback: LoginCallback) {
    if (this.globalData.loginChecked) {
      // 已经检查完成，直接调用
      callback(this.globalData.isLogin)
    } else {
      this._loginCallbacks.push(callback)
    }
  },

  // 通知所有回调
  _notifyLoginCallbacks() {
    this._loginCallbacks.forEach(cb => cb(this.globalData.isLogin))
    this._loginCallbacks = []
  },

  // 检查登录状态
  async checkLoginStatus() {
    const token = wx.getStorageSync('token')
    if (!token) {
      this.globalData.isLogin = false
      this.globalData.userInfo = null
      this.globalData.loginChecked = true
      this._notifyLoginCallbacks()
      return
    }

    this.globalData.token = token

    try {
      const res = await get<ApiResponse<{ isLogin: boolean; userInfo: UserInfo }>>(
        apiPath.userCheck
      )
      if (res.data && res.data.isLogin) {
        this.globalData.isLogin = true
        this.globalData.userInfo = res.data.userInfo
      } else {
        this.clearLoginState()
      }
    } catch (error) {
      console.error('检查登录状态失败:', error)
      // 网络错误时保持本地状态，不清除
    }
    this.globalData.loginChecked = true
    this._notifyLoginCallbacks()
  },

  // 微信登录
  async wxLogin(): Promise<boolean> {
    return new Promise((resolve) => {
      wx.login({
        success: async (loginRes) => {
          if (loginRes.code) {
            try {
              const res = await post<ApiResponse<{ token: string; userInfo: UserInfo }>>(
                apiPath.userLogin,
                { code: loginRes.code }
              )
              if (res.code === 200 && res.data) {
                this.globalData.token = res.data.token
                this.globalData.isLogin = true
                this.globalData.userInfo = res.data.userInfo
                wx.setStorageSync('token', res.data.token)
                resolve(true)
              } else {
                resolve(false)
              }
            } catch (error) {
              console.error('登录失败:', error)
              resolve(false)
            }
          } else {
            console.error('wx.login 失败:', loginRes.errMsg)
            resolve(false)
          }
        },
        fail: (err) => {
          console.error('wx.login 调用失败:', err)
          resolve(false)
        }
      })
    })
  },

  // 清除登录状态
  clearLoginState() {
    this.globalData.isLogin = false
    this.globalData.userInfo = null
    this.globalData.token = ''
    wx.removeStorageSync('token')
  },

  // 退出登录
  logout() {
    this.clearLoginState()
    wx.showToast({ title: '已退出登录', icon: 'none' })
  },

  // 检查是否登录，未登录则跳转登录
  checkLogin(): boolean {
    if (!this.globalData.isLogin) {
      wx.showModal({
        title: '提示',
        content: '请先登录后再操作',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) {
            wx.switchTab({ url: '/pages/my/my' })
          }
        }
      })
      return false
    }
    return true
  },

  // 检查小程序更新
  checkUpdate() {
    if (!wx.canIUse('getUpdateManager')) return

    const updateManager = wx.getUpdateManager()

    updateManager.onCheckForUpdate((res) => {
      if (res.hasUpdate) {
        console.log('发现新版本')
      }
    })

    updateManager.onUpdateReady(() => {
      wx.showModal({
        title: '更新提示',
        content: '新版本已经准备好，是否重启应用？',
        success: (res) => {
          if (res.confirm) {
            updateManager.applyUpdate()
          }
        }
      })
    })

    updateManager.onUpdateFailed(() => {
      wx.showToast({
        title: '更新失败，请删除小程序重新打开',
        icon: 'none',
        duration: 3000
      })
    })
  }
})
