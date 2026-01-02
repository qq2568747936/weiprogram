import { get, post } from '../../../utils/request'
import { apiPath } from '../../../config'
import { Address, CartItem, ApiResponse } from '../../../types/index'

interface GoodsItem {
  id: number
  productId: number
  name: string
  image: string
  price: number
  unit: string
  quantity: number
}

interface PageData {
  cartIds: number[]
  goodsList: GoodsItem[]
  selectedAddress: Address | null
  remark: string
  goodsAmount: string
  shippingFee: number
  totalAmount: string
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    cartIds: [],
    goodsList: [],
    selectedAddress: null,
    remark: '',
    goodsAmount: '0.00',
    shippingFee: 15,
    totalAmount: '0.00'
  },

  onLoad(options) {
    if (options.cartIds) {
      const cartIds = options.cartIds.split(',').map(Number)
      this.setData({ cartIds })
      this.loadGoods(cartIds)
    }
  },

  onShow() {
    // 每次显示时检查是否有选中的地址，没有则加载默认地址
    if (!this.data.selectedAddress) {
      this.loadDefaultAddress()
    }
  },

  // 计算运费
  calcShippingFee(goodsAmount: number): number {
    if (goodsAmount >= 200) return 0
    if (goodsAmount >= 100) return 10
    return 15
  },

  // 加载商品信息
  async loadGoods(cartIds: number[]) {
    try {
      const res = await get<ApiResponse<CartItem[]>>(apiPath.cartList)
      const allItems = res.data || []
      const goodsList = allItems
        .filter(item => cartIds.includes(item.id))
        .map(item => ({
          id: item.id,
          productId: item.productId,
          name: item.name,
          image: item.image,
          price: item.price,
          unit: item.unit,
          quantity: item.quantity
        }))
      
      const goodsAmount = goodsList.reduce((sum, item) => {
        return sum + item.price * item.quantity
      }, 0)
      
      const shippingFee = this.calcShippingFee(goodsAmount)
      const totalAmount = goodsAmount + shippingFee

      this.setData({
        goodsList,
        goodsAmount: goodsAmount.toFixed(2),
        shippingFee,
        totalAmount: totalAmount.toFixed(2)
      })
    } catch (error) {
      console.error('加载商品失败:', error)
    }
  },

  // 加载默认地址
  async loadDefaultAddress() {
    try {
      const res = await get<ApiResponse<Address>>(apiPath.addressDefault)
      if (res.data) {
        this.setData({ selectedAddress: res.data })
      }
    } catch (error) {
      console.error('加载地址失败:', error)
    }
  },

  // 选择地址
  onChooseAddress() {
    wx.navigateTo({ url: '/pages/address/list/list?select=1' })
  },

  // 备注输入
  onRemarkInput(e: any) {
    this.setData({ remark: e.detail.value })
  },

  // 提交订单
  async onSubmit() {
    const { selectedAddress, cartIds, remark, goodsList } = this.data

    if (!selectedAddress) {
      wx.showToast({ title: '请选择收货地址', icon: 'none' })
      return
    }

    if (goodsList.length === 0) {
      wx.showToast({ title: '请选择商品', icon: 'none' })
      return
    }

    wx.showLoading({ title: '提交中...' })

    try {
      const res = await post<ApiResponse<{ orderId: number; orderNo: string; totalAmount: string }>>(
        apiPath.orderCreate,
        {
          addressId: selectedAddress.id,
          cartIds,
          remark
        }
      )

      wx.hideLoading()

      if (res.code === 200 && res.data) {
        wx.showModal({
          title: '下单成功',
          content: `订单号：${res.data.orderNo}\n\n收货人：${selectedAddress.name}\n电话：${selectedAddress.phone}\n地址：${selectedAddress.province}${selectedAddress.city}${selectedAddress.district}${selectedAddress.detail}\n\n我们会尽快为您配送！`,
          showCancel: false,
          confirmText: '查看订单',
          success: () => {
            wx.redirectTo({
              url: `/pages/order/detail/detail?id=${res.data.orderId}`
            })
          }
        })
      }
    } catch (error) {
      wx.hideLoading()
      wx.showToast({ title: '下单失败', icon: 'none' })
    }
  }
})
