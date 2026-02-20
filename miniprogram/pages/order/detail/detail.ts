import { get, put, post } from '../../../utils/request'
import { apiPath } from '../../../config'
import { Order, OrderStatusMap, ApiResponse } from '../../../types/index'

interface PayParams {
  appId: string
  timeStamp: string
  nonceStr: string
  package: string
  signType: string
  paySign: string
}

// 格式化时间为北京时间
function formatTime(dateStr: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  const second = String(date.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`
}

Page({
  data: {
    order: null as Order | null,
    statusMap: OrderStatusMap,
    paying: false,
    shareCode: ''
  },

  orderId: 0,

  onLoad(options: { id?: string }) {
    if (options.id) {
      this.orderId = parseInt(options.id)
      this.loadOrder()
    }
  },

  async loadOrder() {
    try {
      const res = await get<Order>(`${apiPath.orderList}/${this.orderId}`)
      if (res.code === 200) {
        const order = res.data
        // 格式化时间
        if (order.createdAt) {
          order.createdAt = formatTime(order.createdAt)
        }
        this.setData({ order: order })
      } else {
        wx.showToast({ title: '订单不存在', icon: 'none' })
        setTimeout(() => wx.navigateBack(), 1500)
      }
    } catch (e) {
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  onCopyOrderNo() {
    if (this.data.order) {
      wx.setClipboardData({
        data: this.data.order.orderNo,
        success: () => wx.showToast({ title: '已复制', icon: 'success' })
      })
    }
  },

  async onCancelOrder() {
    const res = await wx.showModal({
      title: '提示',
      content: '确定要取消该订单吗？'
    })
    if (!res.confirm) return

    try {
      const result = await put(`${apiPath.orderList}/${this.orderId}/cancel`, {})
      if (result.code === 200) {
        wx.showToast({ title: '订单已取消', icon: 'success' })
        this.loadOrder()
      } else {
        wx.showToast({ title: result.message || '取消失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '取消失败', icon: 'none' })
    }
  },

  async onConfirmReceive() {
    const res = await wx.showModal({
      title: '提示',
      content: '确定已收到商品吗？'
    })
    if (!res.confirm) return

    try {
      const result = await put(`${apiPath.orderList}/${this.orderId}/complete`, {})
      if (result.code === 200) {
        wx.showToast({ title: '确认收货成功', icon: 'success' })
        this.loadOrder()
      } else {
        wx.showToast({ title: result.message || '操作失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  },

  // 去支付
  async onPay() {
    if (this.data.paying || !this.data.order) return

    this.setData({ paying: true })
    wx.showLoading({ title: '获取支付参数...' })

    try {
      const payRes = await post<ApiResponse<PayParams>>(apiPath.paymentCreate, { orderId: this.orderId })

      wx.hideLoading()

      if (payRes.code !== 200 || !payRes.data) {
        wx.showToast({ title: payRes.message || '获取支付参数失败', icon: 'none' })
        return
      }

      const payParams = payRes.data
      wx.requestPayment({
        timeStamp: payParams.timeStamp,
        nonceStr: payParams.nonceStr,
        package: payParams.package,
        signType: payParams.signType as 'MD5' | 'HMAC-SHA256',
        paySign: payParams.paySign,
        success: () => {
          wx.showToast({ title: '支付成功', icon: 'success' })
          this.loadOrder()
        },
        fail: (err) => {
          console.error('支付失败:', err)
          if (!err.errMsg.includes('cancel')) {
            wx.showToast({ title: '支付失败', icon: 'none' })
          }
        }
      })
    } catch (error) {
      wx.hideLoading()
      wx.showToast({ title: '支付失败', icon: 'none' })
    } finally {
      this.setData({ paying: false })
    }
  },

  // 创建分享记录
  async onShareTap() {
    const order = this.data.order
    if (!order || !order.items || order.items.length === 0) return
    
    // 使用订单中第一个商品进行分享
    const productId = order.items[0].productId
    try {
      const res = await post<{ code: number; data: { shareCode: string } }>(
        apiPath.eggsShare,
        { productId }
      )
      if (res.code === 200 && res.data) {
        this.setData({ shareCode: res.data.shareCode })
      }
    } catch (e) {
      console.error('创建分享记录失败:', e)
    }
  },

  // 分享
  onShareAppMessage() {
    const order = this.data.order
    if (!order || !order.items || order.items.length === 0) {
      return { title: '轻养鲜贸易', path: '/pages/index/index' }
    }
    
    const item = order.items[0]
    const app = getApp<IAppOption>()
    const nickname = app.globalData.userInfo?.nickname || '好友'
    
    if (this.data.shareCode) {
      return {
        title: `${nickname}推荐：${item.productName}`,
        path: `/pages/share-landing/share-landing?code=${this.data.shareCode}`,
        imageUrl: item.productImage || ''
      }
    }
    
    return {
      title: item.productName,
      path: `/pages/product-detail/product-detail?id=${item.productId}`,
      imageUrl: item.productImage || ''
    }
  }
})
