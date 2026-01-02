// about.ts
import { get } from '../../utils/request'
import { apiPath } from '../../config'
import { ShopInfo, ApiResponse } from '../../types/index'

interface PageData {
  loading: boolean
  shopInfo: ShopInfo | null
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    loading: true,
    shopInfo: null
  },

  onLoad() {
    this.loadShopInfo()
  },

  // 加载商家信息
  async loadShopInfo() {
    try {
      const res = await get<ApiResponse<ShopInfo>>(apiPath.getShopInfo)
      this.setData({
        shopInfo: res.data,
        loading: false
      })
    } catch (error) {
      console.error('加载商家信息失败:', error)
      this.setData({ loading: false })
    }
  },

  // 拨打电话
  onCallPhone() {
    const shopInfo = this.data.shopInfo
    const phone = shopInfo && shopInfo.phone
    if (phone) {
      wx.makePhoneCall({
        phoneNumber: phone
      })
    } else {
      wx.showToast({
        title: '暂无联系电话',
        icon: 'none'
      })
    }
  },

  // 复制微信号
  onCopyWechat() {
    const shopInfo = this.data.shopInfo
    const wechat = shopInfo && shopInfo.wechat
    if (wechat) {
      wx.setClipboardData({
        data: wechat,
        success: () => {
          wx.showToast({
            title: '微信号已复制',
            icon: 'success'
          })
        }
      })
    }
  },

  // 打开地图
  onOpenMap() {
    const shopInfo = this.data.shopInfo
    const address = shopInfo && shopInfo.address
    if (address) {
      // 这里可以根据实际地址设置经纬度
      wx.openLocation({
        latitude: 30.6389,
        longitude: 117.8476,
        name: (shopInfo && shopInfo.name) || '轻养鲜贸易',
        address: address,
        scale: 15
      })
    }
  },

  // 分享
  onShareAppMessage() {
    const shopInfo = this.data.shopInfo
    return {
      title: (shopInfo && shopInfo.name) || '轻养鲜贸易',
      path: '/pages/about/about'
    }
  }
})
