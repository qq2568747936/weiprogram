import { get, post, put, del } from '../../utils/request'
import { apiPath } from '../../config'
import { CartItem, ApiResponse } from '../../types/index'

interface PageData {
  isLogin: boolean
  cartList: CartItem[]
  isAllSelected: boolean
  totalPrice: string
  selectedCount: number
}

const app = getApp<IAppOption>()

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    isLogin: false,
    cartList: [],
    isAllSelected: false,
    totalPrice: '0.00',
    selectedCount: 0
  },

  onShow() {
    this.setData({ isLogin: app.globalData.isLogin })
    if (app.globalData.isLogin) {
      this.loadCart()
    }
  },

  // 加载购物车
  async loadCart() {
    try {
      const res = await get<ApiResponse<CartItem[]>>(apiPath.cartList)
      const cartList = res.data || []
      this.setData({ cartList })
      this.calculateTotal()
    } catch (error) {
      console.error('加载购物车失败:', error)
    }
  },

  // 计算总价
  calculateTotal() {
    const { cartList } = this.data
    let totalPrice = 0
    let selectedCount = 0
    let allSelected = cartList.length > 0

    cartList.forEach(item => {
      if (item.selected) {
        totalPrice += item.price * item.quantity
        selectedCount += item.quantity
      } else {
        allSelected = false
      }
    })

    this.setData({
      totalPrice: totalPrice.toFixed(2),
      selectedCount,
      isAllSelected: allSelected
    })
  },

  // 切换选中状态
  async onToggleSelect(e: any) {
    const { id, selected } = e.currentTarget.dataset
    try {
      await put<ApiResponse<null>>(`${apiPath.cartList}/${id}/selected`, {
        selected: !selected
      })
      
      const cartList = this.data.cartList.map(item => {
        if (item.id === id) {
          item.selected = selected ? 0 : 1
        }
        return item
      })
      this.setData({ cartList })
      this.calculateTotal()
    } catch (error) {
      console.error('更新选中状态失败:', error)
    }
  },

  // 全选/取消全选
  async onSelectAll() {
    const newSelected = !this.data.isAllSelected
    try {
      await put<ApiResponse<null>>(apiPath.cartSelectAll, { selected: newSelected })
      
      const cartList = this.data.cartList.map(item => {
        item.selected = newSelected ? 1 : 0
        return item
      })
      this.setData({ cartList })
      this.calculateTotal()
    } catch (error) {
      console.error('全选失败:', error)
    }
  },

  // 修改数量
  async onQuantityChange(e: any) {
    const { id, type } = e.currentTarget.dataset
    const item = this.data.cartList.find(i => i.id === id)
    if (!item) return

    let newQuantity = item.quantity
    if (type === 'plus') {
      newQuantity++
    } else if (type === 'minus' && newQuantity > 1) {
      newQuantity--
    } else {
      return
    }

    try {
      await put<ApiResponse<null>>(`${apiPath.cartList}/${id}`, { quantity: newQuantity })
      
      const cartList = this.data.cartList.map(i => {
        if (i.id === id) {
          i.quantity = newQuantity
        }
        return i
      })
      this.setData({ cartList })
      this.calculateTotal()
    } catch (error) {
      console.error('修改数量失败:', error)
    }
  },

  // 删除商品
  onDelete(e: any) {
    const { id } = e.currentTarget.dataset
    wx.showModal({
      title: '提示',
      content: '确定删除该商品吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await del<ApiResponse<null>>(`${apiPath.cartList}/${id}`)
            const cartList = this.data.cartList.filter(item => item.id !== id)
            this.setData({ cartList })
            this.calculateTotal()
            wx.showToast({ title: '已删除', icon: 'success' })
          } catch (error) {
            console.error('删除失败:', error)
          }
        }
      }
    })
  },

  // 去结算
  onCheckout() {
    if (this.data.selectedCount === 0) {
      wx.showToast({ title: '请选择商品', icon: 'none' })
      return
    }
    
    // 获取选中的购物车ID
    const selectedIds = this.data.cartList
      .filter(item => item.selected)
      .map(item => item.id)
    
    wx.navigateTo({
      url: `/pages/order/confirm/confirm?cartIds=${selectedIds.join(',')}`
    })
  },

  // 去逛逛
  onGoShopping() {
    wx.switchTab({ url: '/pages/index/index' })
  },

  // 登录
  async onLogin() {
    const success = await app.wxLogin()
    if (success) {
      this.setData({ isLogin: true })
      this.loadCart()
    } else {
      wx.showToast({ title: '登录失败', icon: 'none' })
    }
  },

  // 点击商品
  onProductTap(e: any) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/product-detail/product-detail?id=${id}`
    })
  }
})
