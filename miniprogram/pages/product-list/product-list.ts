// product-list.ts
import { get } from '../../utils/request'
import { apiPath, config } from '../../config'
import { Product, PaginatedResponse } from '../../types/index'

interface PageData {
  loading: boolean
  type: string
  categoryId: number
  categoryName: string
  title: string
  products: Product[]
  page: number
  hasMore: boolean
  loadingMore: boolean
  sortType: string
  sortOptions: { label: string; value: string }[]
  isLoggedIn: boolean
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    loading: true,
    type: '',
    categoryId: 0,
    categoryName: '',
    title: '商品列表',
    products: [],
    page: 1,
    hasMore: true,
    loadingMore: false,
    sortType: 'default',
    sortOptions: [
      { label: '综合', value: 'default' },
      { label: '销量', value: 'sales' },
      { label: '价格↑', value: 'price_asc' },
      { label: '价格↓', value: 'price_desc' }
    ],
    isLoggedIn: false
  },

  onLoad(options: any) {
    const { categoryId, categoryName, type, title } = options
    
    this.setData({
      categoryId: categoryId ? parseInt(categoryId) : 0,
      categoryName: categoryName || '',
      type: type || '',
      title: title || categoryName || '商品列表'
    })

    wx.setNavigationBarTitle({
      title: this.data.title
    })

    // 监听登录状态变化
    const app = getApp<IAppOption>()
    app.onLoginStateChange((isLogin: boolean) => {
      this.setData({ isLoggedIn: isLogin })
    })

    this.loadProducts(true)
  },

  onShow() {
    const app = getApp<IAppOption>()
    this.setData({ isLoggedIn: app.globalData.isLogin })
  },

  // 加载商品列表
  async loadProducts(reset: boolean = false) {
    if (reset) {
      this.setData({
        products: [],
        page: 1,
        hasMore: true,
        loading: true
      })
    }

    if (this.data.loadingMore || (!reset && !this.data.hasMore)) return

    this.setData({ loadingMore: !reset })

    try {
      let url = ''
      const { type, categoryId, page, sortType } = this.data

      if (type === 'recommend') {
        url = `${apiPath.getRecommendProducts}?limit=20`
      } else if (type === 'hot') {
        url = `${apiPath.getHotProducts}?limit=20`
      } else if (type === 'new') {
        url = `${apiPath.getNewProducts}?limit=20`
      } else if (categoryId) {
        url = `${apiPath.getProductsByCategory}${categoryId}?page=${page}&limit=10`
      } else {
        url = `${apiPath.getProducts}?page=${page}&limit=10`
      }

      const res = await get<PaginatedResponse<Product[]>>(url)
      
      const newProducts = (res.data || []).map(product => ({
        ...product,
        // 确保图片URL存在
        image: product.image || config.defaultImage
      }))
      const { pagination } = res

      // 排序处理
      let sortedProducts = [...(reset ? [] : this.data.products), ...newProducts]
      if (sortType === 'sales') {
        sortedProducts.sort((a, b) => (b.sales || 0) - (a.sales || 0))
      } else if (sortType === 'price_asc') {
        sortedProducts.sort((a, b) => a.price - b.price)
      } else if (sortType === 'price_desc') {
        sortedProducts.sort((a, b) => b.price - a.price)
      }

      this.setData({
        products: sortedProducts,
        page: page + 1,
        hasMore: pagination ? page < pagination.totalPages : newProducts.length >= 10,
        loading: false,
        loadingMore: false
      })
    } catch (error) {
      console.error('加载商品失败:', error)
      this.setData({
        loading: false,
        loadingMore: false
      })
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  // 切换排序
  onSortChange(e: any) {
    const { value } = e.currentTarget.dataset
    if (value === this.data.sortType) return

    this.setData({ sortType: value })
    this.loadProducts(true)
  },

  // 点击商品
  onProductTap(e: any) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/product-detail/product-detail?id=${id}`
    })
  },

  // 图片加载失败
  onImageError(e: any) {
    const { index } = e.currentTarget.dataset
    const key = `products[${index}].image`
    this.setData({
      [key]: config.defaultImage
    })
  },

  // 下拉刷新
  async onPullDownRefresh() {
    await this.loadProducts(true)
    wx.stopPullDownRefresh()
  },

  // 上拉加载
  onReachBottom() {
    if (this.data.hasMore && !this.data.loadingMore) {
      this.loadProducts()
    }
  },

  // 分享
  onShareAppMessage() {
    return {
      title: this.data.title,
      path: `/pages/product-list/product-list?categoryId=${this.data.categoryId}&categoryName=${this.data.categoryName}`
    }
  }
})
