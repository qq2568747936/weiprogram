import { get, post } from '../../utils/request'
import { apiPath } from '../../config'

interface EggsInfo {
  eggs: number
  eggsForDelivery: number
  canDelivery: boolean
  progress: number
}

interface EggLog {
  id: number
  eggs: number
  type: number
  typeName: string
  balance: number
  remark: string
  createdAt: string
}

interface Delivery {
  id: number
  eggsUsed: number
  receiverName: string
  receiverPhone: string
  receiverAddress: string
  status: number
  statusName: string
  trackingNo: string
  createdAt: string
}

Page({
  data: {
    eggsInfo: {
      eggs: 0,
      eggsForDelivery: 30,
      canDelivery: false,
      progress: 0
    } as EggsInfo,
    currentTab: 'log',
    eggLogs: [] as EggLog[],
    deliveries: [] as Delivery[],
    showDeliveryModal: false,
    deliveryForm: {
      receiverName: '',
      receiverPhone: '',
      receiverAddress: ''
    }
  },

  onLoad() {
    this.loadEggsInfo()
    this.loadEggLogs()
  },

  onShow() {
    this.loadEggsInfo()
  },

  onPullDownRefresh() {
    Promise.all([
      this.loadEggsInfo(),
      this.data.currentTab === 'log' ? this.loadEggLogs() : this.loadDeliveries()
    ]).finally(() => {
      wx.stopPullDownRefresh()
    })
  },

  async loadEggsInfo() {
    try {
      const res = await get<{ code: number; data: EggsInfo }>(apiPath.eggsInfo)
      if (res.code === 200) {
        this.setData({ eggsInfo: res.data })
      }
    } catch (e) {
      console.error('获取鸡蛋信息失败:', e)
    }
  },

  async loadEggLogs() {
    try {
      const res = await get<{ code: number; data: EggLog[] }>(apiPath.eggsLog)
      if (res.code === 200) {
        this.setData({ eggLogs: res.data })
      }
    } catch (e) {
      console.error('获取鸡蛋明细失败:', e)
    }
  },

  async loadDeliveries() {
    try {
      const res = await get<{ code: number; data: Delivery[] }>(apiPath.eggsDeliveries)
      if (res.code === 200) {
        this.setData({ deliveries: res.data })
      }
    } catch (e) {
      console.error('获取发货记录失败:', e)
    }
  },

  onTabChange(e: any) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ currentTab: tab })
    if (tab === 'delivery' && this.data.deliveries.length === 0) {
      this.loadDeliveries()
    }
  },

  onApplyDelivery() {
    if (!this.data.eggsInfo.canDelivery) {
      wx.showToast({
        title: `还需${this.data.eggsInfo.eggsForDelivery - this.data.eggsInfo.eggs}个鸡蛋`,
        icon: 'none'
      })
      return
    }
    
    // 尝试获取默认地址
    this.loadDefaultAddress()
    this.setData({ showDeliveryModal: true })
  },

  async loadDefaultAddress() {
    try {
      const res = await get<{ code: number; data: any }>(apiPath.addressDefault)
      if (res.code === 200 && res.data) {
        this.setData({
          'deliveryForm.receiverName': res.data.name,
          'deliveryForm.receiverPhone': res.data.phone,
          'deliveryForm.receiverAddress': `${res.data.province}${res.data.city}${res.data.district}${res.data.detail}`
        })
      }
    } catch (e) {
      console.error('获取默认地址失败:', e)
    }
  },

  onCloseModal() {
    this.setData({ showDeliveryModal: false })
  },

  onInputName(e: any) {
    this.setData({ 'deliveryForm.receiverName': e.detail.value })
  },

  onInputPhone(e: any) {
    this.setData({ 'deliveryForm.receiverPhone': e.detail.value })
  },

  onInputAddress(e: any) {
    this.setData({ 'deliveryForm.receiverAddress': e.detail.value })
  },

  async onSubmitDelivery() {
    const { receiverName, receiverPhone, receiverAddress } = this.data.deliveryForm
    
    if (!receiverName.trim()) {
      wx.showToast({ title: '请输入收货人姓名', icon: 'none' })
      return
    }
    if (!receiverPhone.trim() || !/^1\d{10}$/.test(receiverPhone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    if (!receiverAddress.trim()) {
      wx.showToast({ title: '请输入收货地址', icon: 'none' })
      return
    }

    try {
      wx.showLoading({ title: '提交中...' })
      const res = await post<{ code: number; message: string }>(apiPath.eggsDelivery, {
        receiverName,
        receiverPhone,
        receiverAddress
      })
      wx.hideLoading()
      
      if (res.code === 200) {
        wx.showToast({ title: '申请成功', icon: 'success' })
        this.setData({ showDeliveryModal: false })
        this.loadEggsInfo()
        this.loadEggLogs()
        this.loadDeliveries()
      } else {
        wx.showToast({ title: res.message || '申请失败', icon: 'none' })
      }
    } catch (e) {
      wx.hideLoading()
      wx.showToast({ title: '申请失败', icon: 'none' })
    }
  },

  onCopyTracking(e: any) {
    const no = e.currentTarget.dataset.no
    wx.setClipboardData({
      data: no,
      success: () => {
        wx.showToast({ title: '已复制快递单号', icon: 'success' })
      }
    })
  }
})
