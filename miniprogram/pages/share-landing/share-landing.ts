import { get, post } from '../../utils/request'
import { apiPath } from '../../config'

interface ShareInfo {
  sharer: {
    nickname: string
    avatar: string
  }
  product: {
    id: number
    name: string
    image: string
    price: number
    unit: string
    description: string
  }
}

Page({
  data: {
    loading: true,
    shareCode: '',
    isLoggedIn: false,
    hasRecorded: false, // 是否已记录点击
    sharer: {
      nickname: '',
      avatar: ''
    },
    product: {
      id: 0,
      name: '',
      image: '',
      price: 0,
      unit: '',
      description: ''
    }
  },

  onLoad(options: any) {
    const { code } = options
    if (code) {
      this.setData({ shareCode: code })
      this.checkLogin()
      this.loadShareInfo(code)
    } else {
      wx.showToast({ title: '分享链接无效', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 1500)
    }
  },

  onShow() {
    // 每次显示时检查登录状态，用户可能从登录页返回
    this.checkLogin()
  },

  checkLogin() {
    const app = getApp<IAppOption>()
    const isLoggedIn = !!(app.globalData.userInfo && app.globalData.userInfo.id)
    this.setData({ isLoggedIn })
    
    // 如果已登录且未记录过，记录点击
    if (isLoggedIn && this.data.shareCode && !this.data.hasRecorded) {
      this.recordClick(this.data.shareCode)
    }
  },

  async loadShareInfo(shareCode: string) {
    try {
      const res = await get<{ code: number; data: ShareInfo }>(
        `${apiPath.eggsShareInfo}?shareCode=${shareCode}`
      )
      if (res.code === 200 && res.data) {
        this.setData({
          sharer: res.data.sharer,
          product: res.data.product,
          loading: false
        })
      } else {
        wx.showToast({ title: '分享信息不存在', icon: 'none' })
        setTimeout(() => wx.navigateBack(), 1500)
      }
    } catch (e) {
      console.error('加载分享信息失败:', e)
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  async recordClick(shareCode: string) {
    try {
      const app = getApp<IAppOption>()
      
      if (!app.globalData.userInfo || !app.globalData.userInfo.id) {
        return
      }

      // 不再传递openid，由后端从登录态获取用户ID
      const res = await post<{ code: number; data: { valid: boolean; message: string } }>(apiPath.eggsClick, {
        shareCode,
        from: 'friend'
      })
      
      // 标记已记录，防止重复调用
      this.setData({ hasRecorded: true })
      
      // 如果成功帮助好友获得鸡蛋，显示提示
      if (res.code === 200 && res.data && res.data.valid) {
        wx.showToast({ title: '已帮好友获得鸡蛋', icon: 'success' })
      }
    } catch (e) {
      console.error('记录点击失败:', e)
    }
  },

  onViewProduct() {
    // 未登录时引导登录
    if (!this.data.isLoggedIn) {
      wx.showModal({
        title: '提示',
        content: '登录后查看商品详情，同时帮助好友获得鸡蛋奖励',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) {
            this.onGoLogin()
          }
        }
      })
      return
    }
    
    const productId = this.data.product.id
    if (productId) {
      wx.navigateTo({
        url: `/pages/product-detail/product-detail?id=${productId}`
      })
    }
  },

  onGoLogin() {
    wx.switchTab({
      url: '/pages/my/my'
    })
  },

  onShareAppMessage() {
    return {
      title: `${this.data.sharer.nickname}推荐：${this.data.product.name}`,
      path: `/pages/share-landing/share-landing?code=${this.data.shareCode}`,
      imageUrl: this.data.product.image
    }
  }
})
