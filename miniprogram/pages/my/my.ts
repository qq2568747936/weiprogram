import { get, put, post } from '../../utils/request'
import { apiPath } from '../../config'
import { UserInfo, Order, ApiResponse, PointsInfo } from '../../types/index'

interface OrderCounts {
  pending: number
  confirmed: number
  delivering: number
}

interface PageData {
  isLogin: boolean
  userInfo: UserInfo | null
  phoneDisplay: string
  pointsCanDeduct: string
  eggsCount: number
  orderCounts: OrderCounts
  showEditModal: boolean
  editNickname: string
}

const app = getApp<IAppOption>()

// 手机号脱敏显示
function maskPhone(phone: string): string {
  if (!phone || phone.length < 7) return phone
  return phone.substring(0, 3) + '****' + phone.substring(phone.length - 4)
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    isLogin: false,
    userInfo: null,
    phoneDisplay: '',
    pointsCanDeduct: '0.00',
    eggsCount: 0,
    orderCounts: {
      pending: 0,
      confirmed: 0,
      delivering: 0
    },
    showEditModal: false,
    editNickname: ''
  },

  onShow() {
    const userInfo = app.globalData.userInfo
    this.setData({
      isLogin: app.globalData.isLogin,
      userInfo: userInfo,
      phoneDisplay: userInfo?.phone ? maskPhone(userInfo.phone) : ''
    })
    
    if (app.globalData.isLogin) {
      this.loadOrderCounts()
      this.loadPointsInfo()
      this.loadEggsInfo()
    }
  },

  // 加载鸡蛋信息
  async loadEggsInfo() {
    try {
      const res = await get<ApiResponse<{ eggs: number }>>(apiPath.eggsInfo)
      if (res.code === 200 && res.data) {
        this.setData({ eggsCount: res.data.eggs })
      }
    } catch (error) {
      console.error('加载鸡蛋信息失败:', error)
    }
  },

  // 查看鸡蛋奖励
  onViewEggs() {
    if (!app.checkLogin()) return
    wx.navigateTo({ url: '/pages/eggs/eggs' })
  },

  // 加载积分信息
  async loadPointsInfo() {
    try {
      const res = await get<ApiResponse<PointsInfo>>(apiPath.pointsInfo)
      if (res.code === 200 && res.data) {
        // 更新用户积分
        const userInfo = { ...this.data.userInfo!, points: res.data.points }
        this.setData({ 
          userInfo,
          pointsCanDeduct: res.data.canDeductAmount.toFixed(2)
        })
        app.globalData.userInfo = userInfo
      }
    } catch (error) {
      console.error('加载积分信息失败:', error)
    }
  },

  // 查看积分明细
  onViewPoints() {
    if (!app.checkLogin()) return
    wx.navigateTo({ url: '/pages/points/points' })
  },

  // 加载订单数量
  async loadOrderCounts() {
    try {
      const res = await get<ApiResponse<Order[]>>(apiPath.orderList)
      const orders = res.data || []
      
      const counts = {
        pending: orders.filter(o => o.status === 0).length,
        confirmed: orders.filter(o => o.status === 1).length,
        delivering: orders.filter(o => o.status === 2).length
      }
      
      this.setData({ orderCounts: counts })
    } catch (error) {
      console.error('加载订单数量失败:', error)
    }
  },

  // 登录
  async onLogin() {
    wx.showLoading({ title: '登录中...' })
    const success = await app.wxLogin()
    wx.hideLoading()
    
    if (success) {
      const userInfo = app.globalData.userInfo
      this.setData({
        isLogin: true,
        userInfo: userInfo,
        phoneDisplay: userInfo?.phone ? maskPhone(userInfo.phone) : ''
      })
      this.loadOrderCounts()
      wx.showToast({ title: '登录成功', icon: 'success' })
    } else {
      wx.showToast({ title: '登录失败', icon: 'none' })
    }
  },

  // 获取手机号（微信授权）
  async onGetPhoneNumber(e: any) {
    // 用户拒绝授权
    if (e.detail.errMsg !== 'getPhoneNumber:ok') {
      console.log('用户拒绝授权手机号')
      return
    }

    const { code } = e.detail

    // 新版API：使用 code 获取手机号
    if (code) {
      wx.showLoading({ title: '绑定中...' })
      try {
        const res = await post<ApiResponse<{ phone: string }>>(
          '/user/bindPhoneByCode',
          { code }
        )
        wx.hideLoading()

        if (res.code === 200 && res.data) {
          const phone = res.data.phone
          const userInfo = { 
            ...this.data.userInfo!, 
            phone, 
            phoneVerified: 1 
          }
          this.setData({ 
            userInfo,
            phoneDisplay: maskPhone(phone)
          })
          app.globalData.userInfo = userInfo
          wx.showToast({ title: '绑定成功', icon: 'success' })
        } else {
          wx.showToast({ title: res.message || '绑定失败', icon: 'none' })
        }
      } catch (error: any) {
        wx.hideLoading()
        console.error('绑定手机号失败:', error)
        wx.showToast({ title: error.message || '绑定失败', icon: 'none' })
      }
      return
    }

    // 旧版API：使用加密数据（兼容）
    const { encryptedData, iv } = e.detail
    if (encryptedData && iv) {
      wx.showLoading({ title: '绑定中...' })
      try {
        const res = await post<ApiResponse<{ phone: string }>>(
          '/user/bindPhone',
          { encryptedData, iv }
        )
        wx.hideLoading()

        if (res.code === 200 && res.data) {
          const phone = res.data.phone
          const userInfo = { 
            ...this.data.userInfo!, 
            phone, 
            phoneVerified: 1 
          }
          this.setData({ 
            userInfo,
            phoneDisplay: maskPhone(phone)
          })
          app.globalData.userInfo = userInfo
          wx.showToast({ title: '绑定成功', icon: 'success' })
        } else {
          wx.showToast({ title: res.message || '绑定失败', icon: 'none' })
        }
      } catch (error: any) {
        wx.hideLoading()
        console.error('绑定手机号失败:', error)
        wx.showToast({ title: error.message || '绑定失败', icon: 'none' })
      }
    }
  },

  // 手机号管理
  onPhoneManage() {
    wx.showActionSheet({
      itemList: ['更换手机号', '解绑手机号'],
      success: (res) => {
        if (res.tapIndex === 0) {
          // 更换手机号 - 需要重新授权
          wx.showModal({
            title: '更换手机号',
            content: '请点击"绑定手机号"按钮重新授权新的手机号',
            showCancel: false
          })
        } else if (res.tapIndex === 1) {
          // 解绑手机号
          this.unbindPhone()
        }
      }
    })
  },

  // 解绑手机号
  async unbindPhone() {
    wx.showModal({
      title: '确认解绑',
      content: '解绑后将无法接收订单通知，确定要解绑吗？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '解绑中...' })
          try {
            const result = await post<ApiResponse<null>>('/user/unbindPhone', {})
            wx.hideLoading()

            if (result.code === 200) {
              const userInfo = { 
                ...this.data.userInfo!, 
                phone: '', 
                phoneVerified: 0 
              }
              this.setData({ 
                userInfo,
                phoneDisplay: ''
              })
              app.globalData.userInfo = userInfo
              wx.showToast({ title: '解绑成功', icon: 'success' })
            } else {
              wx.showToast({ title: result.message || '解绑失败', icon: 'none' })
            }
          } catch (error) {
            wx.hideLoading()
            wx.showToast({ title: '解绑失败', icon: 'none' })
          }
        }
      }
    })
  },

  // 编辑资料
  onEditProfile() {
    const userInfo = this.data.userInfo
    this.setData({
      showEditModal: true,
      editNickname: userInfo ? userInfo.nickname : ''
    })
  },

  // 选择头像（微信授权）
  async onChooseAvatar(e: any) {
    const tempFilePath = e.detail.avatarUrl
    if (!tempFilePath) return

    wx.showLoading({ title: '上传中...' })

    try {
      // 上传头像到服务器
      const { config } = require('../../config')
      const token = wx.getStorageSync('token')
      
      const uploadRes: any = await new Promise((resolve, reject) => {
        wx.uploadFile({
          url: `${config.apiUrl}/user/avatar`,
          filePath: tempFilePath,
          name: 'avatar',
          header: {
            'Authorization': `Bearer ${token}`
          },
          success: (res) => {
            try {
              const data = JSON.parse(res.data)
              resolve(data)
            } catch (err) {
              reject(err)
            }
          },
          fail: reject
        })
      })

      wx.hideLoading()

      if (uploadRes.code === 200 && uploadRes.data) {
        const avatarUrl = uploadRes.data.url
        const userInfo = { ...this.data.userInfo!, avatar: avatarUrl }
        this.setData({ userInfo })
        app.globalData.userInfo = userInfo
        wx.showToast({ title: '头像已更新', icon: 'success' })
      } else {
        wx.showToast({ title: uploadRes.message || '上传失败', icon: 'none' })
      }
    } catch (error) {
      wx.hideLoading()
      console.error('上传头像失败:', error)
      wx.showToast({ title: '上传失败', icon: 'none' })
    }
  },

  // 昵称输入框失焦（自动获取微信昵称）
  onNicknameBlur(e: any) {
    const nickname = e.detail.value
    if (nickname) {
      this.setData({ editNickname: nickname })
    }
  },

  // 关闭弹窗
  onCloseModal() {
    this.setData({ showEditModal: false })
  },

  // 输入昵称
  onNicknameInput(e: any) {
    this.setData({ editNickname: e.detail.value })
  },

  // 保存昵称
  async onSaveNickname() {
    const nickname = this.data.editNickname.trim()
    if (!nickname) {
      wx.showToast({ title: '请输入昵称', icon: 'none' })
      return
    }

    try {
      await put<ApiResponse<null>>(apiPath.userProfile, { nickname })
      
      const userInfo = { ...this.data.userInfo!, nickname }
      this.setData({ userInfo, showEditModal: false })
      app.globalData.userInfo = userInfo
      
      wx.showToast({ title: '保存成功', icon: 'success' })
    } catch (error) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    }
  },

  // 查看全部订单
  onViewAllOrders() {
    if (!app.checkLogin()) return
    wx.navigateTo({ url: '/pages/order/list/list' })
  },

  // 订单标签点击
  onOrderTab(e: any) {
    if (!app.checkLogin()) return
    const { status } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/order/list/list?status=${status}` })
  },

  // 菜单点击
  onMenuTap(e: any) {
    const { type } = e.currentTarget.dataset
    
    switch (type) {
      case 'address':
        if (!app.checkLogin()) return
        wx.navigateTo({ url: '/pages/address/list/list' })
        break
      case 'about':
        wx.navigateTo({ url: '/pages/about/about' })
        break
      case 'contact':
        this.onContact()
        break
    }
  },

  // 联系客服
  async onContact() {
    try {
      const res = await get<ApiResponse<any>>(apiPath.getShopInfo)
      const shop = res.data
      if (shop && shop.phone) {
        wx.makePhoneCall({ phoneNumber: shop.phone })
      } else {
        wx.showToast({ title: '暂无客服电话', icon: 'none' })
      }
    } catch (error) {
      wx.showToast({ title: '获取客服信息失败', icon: 'none' })
    }
  },

  // 退出登录
  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          app.logout()
          this.setData({
            isLogin: false,
            userInfo: null,
            orderCounts: { pending: 0, confirmed: 0, delivering: 0 }
          })
        }
      }
    })
  }
})
