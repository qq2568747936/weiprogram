import { get, put, del } from '../../../utils/request'
import { apiPath } from '../../../config'
import { Address, ApiResponse } from '../../../types/index'

interface PageData {
  addressList: Address[]
  selectMode: boolean
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    addressList: [],
    selectMode: false
  },

  onLoad(options) {
    // 如果是从订单确认页来的，开启选择模式
    if (options.select === '1') {
      this.setData({ selectMode: true })
    }
  },

  onShow() {
    this.loadAddressList()
  },

  async loadAddressList() {
    try {
      const res = await get<ApiResponse<Address[]>>(apiPath.addressList)
      this.setData({ addressList: res.data || [] })
    } catch (error) {
      console.error('加载地址失败:', error)
    }
  },

  // 选择地址（选择模式下）
  onSelectAddress(e: any) {
    if (!this.data.selectMode) return
    
    const { item } = e.currentTarget.dataset
    const pages = getCurrentPages()
    const prevPage = pages[pages.length - 2]
    
    if (prevPage) {
      prevPage.setData({ selectedAddress: item })
    }
    
    wx.navigateBack()
  },

  // 新增地址
  onAdd() {
    wx.navigateTo({ url: '/pages/address/edit/edit' })
  },

  // 编辑地址
  onEdit(e: any) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/address/edit/edit?id=${id}` })
  },

  // 设为默认
  async onSetDefault(e: any) {
    const { id } = e.currentTarget.dataset
    try {
      await put<ApiResponse<null>>(`${apiPath.addressList}/${id}/default`, {})
      wx.showToast({ title: '设置成功', icon: 'success' })
      this.loadAddressList()
    } catch (error) {
      wx.showToast({ title: '设置失败', icon: 'none' })
    }
  },

  // 删除地址
  onDelete(e: any) {
    const { id } = e.currentTarget.dataset
    wx.showModal({
      title: '提示',
      content: '确定删除该地址吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await del<ApiResponse<null>>(`${apiPath.addressList}/${id}`)
            wx.showToast({ title: '删除成功', icon: 'success' })
            this.loadAddressList()
          } catch (error) {
            wx.showToast({ title: '删除失败', icon: 'none' })
          }
        }
      }
    })
  }
})
