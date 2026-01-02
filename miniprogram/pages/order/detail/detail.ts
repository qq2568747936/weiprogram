import { get, put } from '../../../utils/request'
import { apiPath } from '../../../config'
import { Order, OrderStatusMap } from '../../../types/index'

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
    statusMap: OrderStatusMap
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
  }
})
