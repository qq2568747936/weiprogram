// product-detail.ts
import { get, post } from '../../utils/request'
import { apiPath, config } from '../../config'
import { Product, ShopInfo, ApiResponse } from '../../types/index'

interface PageData {
  loading: boolean
  productId: number
  product: Product | null
  shopInfo: ShopInfo | null
  currentImage: number
  imageList: string[]
  isLoggedIn: boolean
  quantity: number
  shareCode: string
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    loading: true,
    productId: 0,
    product: null,
    shopInfo: null,
    currentImage: 0,
    imageList: [],
    isLoggedIn: false,
    quantity: 1,
    shareCode: ''
  },

  onLoad(options: any) {
    const { id } = options
    
    if (id) {
      this.setData({ productId: parseInt(id) })
      this.checkLogin()
      this.loadData()
    } else {
      wx.showToast({
        title: '商品不存在',
        icon: 'none'
      })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    }
  },

  // 加载数据
  async loadData() {
    this.setData({ loading: true })

    try {
      const [productRes, shopRes] = await Promise.all([
        get<ApiResponse<Product>>(apiPath.getProductById + this.data.productId),
        get<ApiResponse<ShopInfo>>(apiPath.getShopInfo)
      ])
      
      const product = productRes.data
      
      if (!product) {
        wx.showToast({
          title: '商品不存在',
          icon: 'none'
        })
        setTimeout(() => {
          wx.navigateBack()
        }, 1500)
        return
      }

      // 处理图片数组 - imageList 只放主图用于顶部轮播，images 是细节图在详情区展示
      const imageList = product.image ? [product.image] : []
      
      this.setData({
        product,
        shopInfo: shopRes.data,
        imageList,
        loading: false
      })

      // 设置导航栏标题
      wx.setNavigationBarTitle({
        title: product.name
      })
    } catch (error) {
      console.error('加载商品详情失败:', error)
      this.setData({ loading: false })
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  // 轮播图切换
  onSwiperChange(e: any) {
    this.setData({
      currentImage: e.detail.current
    })
  },

  // 预览图片
  onPreviewImage(e: any) {
    const { url } = e.currentTarget.dataset
    
    wx.previewImage({
      current: url,
      urls: this.data.imageList
    })
  },

  // 预览细节图
  onPreviewDetailImage(e: any) {
    const { index } = e.currentTarget.dataset
    const product = this.data.product
    if (!product || !product.images || product.images.length === 0) return
    
    // images 数组现在只包含细节图，直接使用 index
    wx.previewImage({
      current: product.images[index],
      urls: product.images
    })
  },

  // 返回首页
  onGoHome() {
    wx.switchTab({
      url: '/pages/index/index'
    })
  },

  // 拨打电话
  onCallPhone() {
    const shopInfo = this.data.shopInfo
    const phone = shopInfo && shopInfo.phone
    if (phone) {
      wx.makePhoneCall({
        phoneNumber: phone,
        fail: () => {
          wx.showToast({
            title: '拨打失败',
            icon: 'none'
          })
        }
      })
    } else {
      wx.showToast({
        title: '暂无联系电话',
        icon: 'none'
      })
    }
  },

  // 检查登录状态
  checkLogin() {
    const app = getApp<IAppOption>()
    this.setData({ isLoggedIn: app.globalData.isLogin })
    
    // 已登录用户预先创建分享码
    if (app.globalData.isLogin && this.data.productId && !this.data.shareCode) {
      this.createShareRecord()
    }
  },

  // 加入购物车
  async onAddCart() {
    if (!this.data.isLoggedIn) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      wx.switchTab({ url: '/pages/my/my' })
      return
    }
    const product = this.data.product
    if (!product) return
    if (product.stock < this.data.quantity) {
      wx.showToast({ title: '库存不足', icon: 'none' })
      return
    }
    try {
      const res = await post<ApiResponse<{ count: number }>>(apiPath.cartList, {
        productId: product.id,
        quantity: this.data.quantity
      })
      if (res.code === 200) {
        wx.showToast({ title: '已加入购物车', icon: 'success' })
      } else {
        wx.showToast({ title: res.message || '添加失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '添加失败', icon: 'none' })
    }
  },

  // 立即购买（加入购物车并跳转）
  async onBuyTap() {
    if (!this.data.isLoggedIn) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      wx.switchTab({ url: '/pages/my/my' })
      return
    }
    const product = this.data.product
    if (!product) return
    if (product.stock < this.data.quantity) {
      wx.showToast({ title: '库存不足', icon: 'none' })
      return
    }
    try {
      const res = await post<ApiResponse<{ count: number }>>(apiPath.cartList, {
        productId: product.id,
        quantity: this.data.quantity
      })
      if (res.code === 200) {
        wx.switchTab({ url: '/pages/cart/cart' })
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  },

  // 增加数量
  onQuantityPlus() {
    const product = this.data.product
    if (product && this.data.quantity < product.stock) {
      this.setData({ quantity: this.data.quantity + 1 })
    }
  },

  // 减少数量
  onQuantityMinus() {
    if (this.data.quantity > 1) {
      this.setData({ quantity: this.data.quantity - 1 })
    }
  },

  // 创建分享记录并获取分享码
  async createShareRecord() {
    if (!this.data.isLoggedIn) return ''
    
    try {
      const res = await post<{ code: number; data: { shareCode: string; hasPurchased: boolean; message: string } }>(
        apiPath.eggsShare,
        { productId: this.data.productId }
      )
      if (res.code === 200 && res.data) {
        this.setData({ shareCode: res.data.shareCode })
        return res.data.shareCode
      }
    } catch (e) {
      console.error('创建分享记录失败:', e)
    }
    return ''
  },

  // 分享 - 使用 Promise 方式支持异步获取分享参数
  onShareAppMessage(): WechatMiniprogram.Page.ICustomShareContent {
    const product = this.data.product
    
    // 已登录用户且有分享码，使用分享落地页
    if (this.data.isLoggedIn && this.data.shareCode) {
      return {
        title: `我已经吃过了，新鲜味道不错，推荐给你尝尝~`,
        path: `/pages/share-landing/share-landing?code=${this.data.shareCode}`,
        imageUrl: product?.image || ''
      }
    }
    
    // 未登录或无分享码，使用普通分享
    return {
      title: product?.name || '轻养鲜贸易',
      path: `/pages/product-detail/product-detail?id=${this.data.productId}`,
      imageUrl: product?.image || ''
    }
  },

  // 点击分享按钮时先创建分享记录
  async onShareTap() {
    if (!this.data.isLoggedIn) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    
    // 如果没有分享码，创建一个
    if (!this.data.shareCode) {
      await this.createShareRecord()
    }
  }
})
