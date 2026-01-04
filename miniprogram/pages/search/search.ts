// search.ts
import { get } from '../../utils/request'
import { apiPath, config } from '../../config'
import { Product, PaginatedResponse } from '../../types/index'

interface PageData {
  keyword: string
  searchHistory: string[]
  hotKeywords: string[]
  products: Product[]
  loading: boolean
  searched: boolean
  page: number
  hasMore: boolean
  loadingMore: boolean
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    keyword: '',
    searchHistory: [],
    hotKeywords: ['土鸡蛋', '新鲜蔬菜', '猪肉', '大米', '食用油'],
    products: [],
    loading: false,
    searched: false,
    page: 1,
    hasMore: true,
    loadingMore: false
  },

  onLoad() {
    this.loadSearchHistory()
  },

  // 加载搜索历史
  loadSearchHistory() {
    const history = wx.getStorageSync('searchHistory') || []
    this.setData({ searchHistory: history })
  },

  // 保存搜索历史
  saveSearchHistory(keyword: string) {
    let history = wx.getStorageSync('searchHistory') || []
    // 去重并放到最前面
    history = history.filter((item: string) => item !== keyword)
    history.unshift(keyword)
    // 最多保存10条
    history = history.slice(0, 10)
    wx.setStorageSync('searchHistory', history)
    this.setData({ searchHistory: history })
  },

  // 输入关键词
  onInput(e: any) {
    this.setData({
      keyword: e.detail.value
    })
  },

  // 清空输入
  onClearInput() {
    this.setData({
      keyword: '',
      products: [],
      searched: false
    })
  },

  // 搜索
  async onSearch() {
    const keyword = this.data.keyword.trim()
    if (!keyword) {
      wx.showToast({
        title: '请输入搜索关键词',
        icon: 'none'
      })
      return
    }

    this.saveSearchHistory(keyword)
    this.doSearch(true)
  },

  // 执行搜索
  async doSearch(reset: boolean = false) {
    if (reset) {
      this.setData({
        products: [],
        page: 1,
        hasMore: true,
        loading: true,
        searched: true
      })
    }

    if (this.data.loadingMore || (!reset && !this.data.hasMore)) return

    this.setData({ loadingMore: !reset })

    try {
      const res = await get<PaginatedResponse<Product[]>>(
        `${apiPath.searchProducts}?keyword=${encodeURIComponent(this.data.keyword)}&page=${this.data.page}&limit=10`
      )
      
      const newProducts = (res.data || []).map(product => ({
        ...product,
        // 确保图片URL存在，iOS上空字符串可能导致问题
        image: product.image || config.defaultImage
      }))
      const { pagination } = res

      this.setData({
        products: reset ? newProducts : [...this.data.products, ...newProducts],
        page: this.data.page + 1,
        hasMore: pagination ? this.data.page < pagination.totalPages : newProducts.length >= 10,
        loading: false,
        loadingMore: false
      })
    } catch (error) {
      console.error('搜索失败:', error)
      this.setData({
        loading: false,
        loadingMore: false
      })
    }
  },

  // 点击历史关键词
  onHistoryTap(e: any) {
    const { keyword } = e.currentTarget.dataset
    this.setData({ keyword })
    this.onSearch()
  },

  // 点击热门关键词
  onHotTap(e: any) {
    const { keyword } = e.currentTarget.dataset
    this.setData({ keyword })
    this.onSearch()
  },

  // 清空历史
  onClearHistory() {
    wx.showModal({
      title: '提示',
      content: '确定清空搜索历史吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('searchHistory')
          this.setData({ searchHistory: [] })
        }
      }
    })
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

  // 上拉加载
  onReachBottom() {
    if (this.data.searched && this.data.hasMore && !this.data.loadingMore) {
      this.doSearch()
    }
  }
})
