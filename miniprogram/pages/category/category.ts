// category.ts
import { get } from '../../utils/request'
import { apiPath, config } from '../../config'
import { Category, Product, ApiResponse, PaginatedResponse } from '../../types/index'

interface PageData {
  loading: boolean
  categories: Category[]
  products: Product[]
  activeCategory: number
  activeCategoryName: string
  page: number
  hasMore: boolean
  loadingMore: boolean
  isLoggedIn: boolean
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    loading: true,
    categories: [],
    products: [],
    activeCategory: 0,
    activeCategoryName: '',
    page: 1,
    hasMore: true,
    loadingMore: false,
    isLoggedIn: false
  },

  onLoad() {
    this.loadCategories()
    // 监听登录状态变化
    const app = getApp<IAppOption>()
    app.onLoginStateChange((isLogin: boolean) => {
      this.setData({ isLoggedIn: isLogin })
    })
  },

  onShow() {
    const app = getApp<IAppOption>()
    this.setData({ isLoggedIn: app.globalData.isLogin })
  },

  // 加载分类
  async loadCategories() {
    this.setData({ loading: true })
    
    try {
      const res = await get<ApiResponse<Category[]>>(apiPath.getCategories)
      const categories = res.data || []
      
      this.setData({ categories })

      // 默认选中第一个分类
      if (categories.length > 0) {
        this.setData({
          activeCategory: categories[0].id,
          activeCategoryName: categories[0].name
        })
        this.loadProducts(categories[0].id, true)
      } else {
        this.setData({ loading: false })
      }
    } catch (error) {
      console.error('加载分类失败:', error)
      this.setData({ loading: false })
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  // 加载商品
  async loadProducts(categoryId: number, reset: boolean = false) {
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
      const res = await get<PaginatedResponse<Product[]>>(
        `${apiPath.getProductsByCategory}${categoryId}?page=${this.data.page}&limit=10`
      )
      
      const newProducts = res.data || []
      const { pagination } = res

      this.setData({
        products: reset ? newProducts : [...this.data.products, ...newProducts],
        page: this.data.page + 1,
        hasMore: pagination ? this.data.page < pagination.totalPages : newProducts.length >= 10,
        loading: false,
        loadingMore: false
      })
    } catch (error) {
      console.error('加载商品失败:', error)
      this.setData({
        loading: false,
        loadingMore: false
      })
    }
  },

  // 切换分类
  onCategoryChange(e: any) {
    const { id, name } = e.currentTarget.dataset
    if (id === this.data.activeCategory) return

    this.setData({
      activeCategory: id,
      activeCategoryName: name
    })
    this.loadProducts(id, true)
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

  // 滚动到底部
  onScrollToLower() {
    if (this.data.hasMore && !this.data.loadingMore) {
      this.loadProducts(this.data.activeCategory)
    }
  },

  // 跳转搜索
  onSearchTap() {
    wx.navigateTo({
      url: '/pages/search/search'
    })
  }
})
