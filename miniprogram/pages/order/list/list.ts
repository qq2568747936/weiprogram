import { get, put } from '../../../utils/request'
import { apiPath } from '../../../config'
import { Order, OrderStatusMap } from '../../../types/index'

// 格式化时间
function formatTime(dateStr: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}-${day} ${hour}:${minute}`
}

Page({
  data: {
    orderList: [] as Order[],
    currentStatus: '',
    statusMap: OrderStatusMap,
    loading: false
  },

  onLoad(options: { status?: string }) {
    if (options.status) {
      this.setData({ currentStatus: options.status })
    }
  },

  onShow() {
    this.loadOrders()
  },

  onPullDownRefresh() {
    this.loadOrders().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  async loadOrders() {
    this.setData({ loading: true })
    try {
      let url = apiPath.orderList
      if (this.data.currentStatus !== '') {
        url += `?status=${this.data.currentStatus}`
      }
      const res = await get<Order[]>(url)
      if (res.code === 200) {
        // 格式化时间
        const orders = (res.data || []).map(order => {
          return {
            ...order,
            createdAtFormatted: formatTime(order.createdAt)
          }
        })
        this.setData({ orderList: orders })
      }
    } catch (e) {
      console.error('加载订单失败', e)
    } finally {
      this.setData({ loading: false })
    }
  },

  onTabChange(e: WechatMiniprogram.TouchEvent) {
    const status = e.currentTarget.dataset.status as string
    this.setData({ currentStatus: status })
    this.loadOrders()
  },

  onOrderTap(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/order/detail/detail?id=${id}` })
  },

  async onCancelOrder(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id
    const res = await wx.showModal({
      title: '提示',
      content: '确定要取消该订单吗？'
    })
    if (!res.confirm) return

    try {
      const result = await put(`${apiPath.orderList}/${id}/cancel`, {})
      if (result.code === 200) {
        wx.showToast({ title: '订单已取消', icon: 'success' })
        this.loadOrders()
      } else {
        wx.showToast({ title: result.message || '取消失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '取消失败', icon: 'none' })
    }
  },

  async onConfirmReceive(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id
    const res = await wx.showModal({
      title: '提示',
      content: '确定已收到商品吗？'
    })
    if (!res.confirm) return

    try {
      const result = await put(`${apiPath.orderList}/${id}/complete`, {})
      if (result.code === 200) {
        wx.showToast({ title: '确认收货成功', icon: 'success' })
        this.loadOrders()
      } else {
        wx.showToast({ title: result.message || '操作失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  }
})
