// index.ts
import { get } from '../../utils/request'
import { apiPath, config } from '../../config'
import { Category, Product, Banner, ApiResponse } from '../../types/index'

interface PageData {
  loading: boolean
  banners: Banner[]
  categories: Category[]
  recommendProducts: Product[]
  hotProducts: Product[]
  currentBanner: number
  scrollTop: number
  showBackTop: boolean
  isLoggedIn: boolean
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    loading: true,
    banners: [],
    categories: [],
    recommendProducts: [],
    hotProducts: [],
    currentBanner: 0,
    scrollTop: 0,
    showBackTop: false,
    isLoggedIn: false
  },

  onLoad() {
    this.loadData()
    // 监听登录状态变化
    const app = getApp<IAppOption>()
    app.onLoginStateChange((isLogin: boolean) => {
      this.setData({ isLoggedIn: isLogin })
    })
  },

  onShow() {
    // 每次显示时同步登录状态
    const app = getApp<IAppOption>()
    this.setData({ isLoggedIn: app.globalData.isLogin })
  },

  // 加载数据
  async loadData() {
    this.setData({ loading: true })
    
    try {
      // 并行加载所有数据
      const [bannersRes, categoriesRes, recommendRes, hotRes] = await Promise.all([
        get<ApiResponse<Banner[]>>(apiPath.getBanners),
        get<ApiResponse<Category[]>>(apiPath.getCategories),
        get<ApiResponse<Product[]>>(apiPath.getRecommendProducts + '?limit=6'),
        get<ApiResponse<Product[]>>(apiPath.getHotProducts + '?limit=6')
      ])

      this.setData({
        banners: bannersRes.data || [],
        categories: categoriesRes.data || [],
        recommendProducts: recommendRes.data || [],
        hotProducts: hotRes.data || [],
        loading: false
      })
    } catch (error) {
      console.error('加载数据失败:', error)
      this.setData({ loading: false })
      wx.showToast({
        title: '加载失败，请下拉刷新',
        icon: 'none'
      })
    }
  },

  // 轮播图切换
  onBannerChange(e: any) {
    this.setData({
      currentBanner: e.detail.current
    })
  },

  // 轮播图点击
  onBannerTap(e: any) {
    const banner = e.currentTarget.dataset.banner as Banner
    if (!banner) return

    switch (banner.linkType) {
      case 'product':
        if (banner.linkId) {
          wx.navigateTo({
            url: `/pages/product-detail/product-detail?id=${banner.linkId}`
          })
        }
        break
      case 'category':
        if (banner.linkId) {
          const category = this.data.categories.find(c => c.id === banner.linkId)
          const categoryName = category ? category.name : ''
          wx.navigateTo({
            url: `/pages/product-list/product-list?categoryId=${banner.linkId}&categoryName=${categoryName}`
          })
        }
        break
      case 'page':
        if (banner.link) {
          wx.navigateTo({ url: banner.link })
        }
        break
      case 'url':
        // 小程序不支持直接打开外链
        break
    }
  },

  // 点击搜索框
  onSearchTap() {
    wx.navigateTo({
      url: '/pages/search/search'
    })
  },

  // 点击分类
  onCategoryTap(e: any) {
    const { id, name } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/product-list/product-list?categoryId=${id}&categoryName=${name}`
    })
  },

  // 查看更多分类
  onMoreCategory() {
    wx.switchTab({
      url: '/pages/category/category'
    })
  },

  // 点击商品
  onProductTap(e: any) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/product-detail/product-detail?id=${id}`
    })
  },

  // 查看更多推荐
  onMoreRecommend() {
    wx.navigateTo({
      url: '/pages/product-list/product-list?type=recommend&title=精选推荐'
    })
  },

  // 查看更多热销
  onMoreHot() {
    wx.navigateTo({
      url: '/pages/product-list/product-list?type=hot&title=热销商品'
    })
  },

  // 图片加载失败
  onImageError(e: any) {
    const { type, index } = e.currentTarget.dataset
    if (type === 'product') {
      const key = `recommendProducts[${index}].image`
      this.setData({
        [key]: config.defaultImage
      })
    }
  },

  // 页面滚动
  onPageScroll(e: any) {
    const showBackTop = e.scrollTop > 500
    if (showBackTop !== this.data.showBackTop) {
      this.setData({ showBackTop })
    }
  },

  // 返回顶部
  onBackTop() {
    wx.pageScrollTo({
      scrollTop: 0,
      duration: 300
    })
  },

  // 下拉刷新
  async onPullDownRefresh() {
    await this.loadData()
    wx.stopPullDownRefresh()
  },

  // 分享
  onShareAppMessage() {
    return {
      title: '轻养鲜贸易 - 新鲜农副产品',
      path: '/pages/index/index'
    }
  }
})
