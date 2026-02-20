import { get, post } from '../../../utils/request'
import { apiPath } from '../../../config'
import { Address, CartItem, ApiResponse, PointsInfo } from '../../../types/index'

interface GoodsItem {
  id: number
  productId: number
  name: string
  image: string
  price: number
  unit: string
  quantity: number
}

interface PayParams {
  appId: string
  timeStamp: string
  nonceStr: string
  package: string
  signType: string
  paySign: string
}

interface PageData {
  cartIds: number[]
  goodsList: GoodsItem[]
  selectedAddress: Address | null
  remark: string
  goodsAmount: string
  shippingFee: number
  totalAmount: string
  // 积分相关
  pointsInfo: PointsInfo | null
  usePoints: boolean
  pointsToUse: number
  pointsDiscount: string
  // 支付相关
  paying: boolean
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    cartIds: [],
    goodsList: [],
    selectedAddress: null,
    remark: '',
    goodsAmount: '0.00',
    shippingFee: 15,
    totalAmount: '0.00',
    // 积分相关
    pointsInfo: null,
    usePoints: false,
    pointsToUse: 0,
    pointsDiscount: '0.00',
    // 支付相关
    paying: false
  },

  onLoad(options) {
    if (options.cartIds) {
      const cartIds = options.cartIds.split(',').map(Number)
      this.setData({ cartIds })
      this.loadGoods(cartIds)
    }
    this.loadPointsInfo()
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

  // 加载积分信息
  async loadPointsInfo() {
    try {
      const res = await get<ApiResponse<PointsInfo>>(apiPath.pointsInfo)
      if (res.code === 200 && res.data) {
        this.setData({ pointsInfo: res.data })
      }
    } catch (error) {
      console.error('加载积分信息失败:', error)
    }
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

  // 切换使用积分
  onTogglePoints() {
    const { usePoints, pointsInfo, goodsAmount, shippingFee } = this.data
    
    if (!pointsInfo || pointsInfo.points <= 0) {
      wx.showToast({ title: '暂无可用积分', icon: 'none' })
      return
    }
    
    const newUsePoints = !usePoints
    
    if (newUsePoints) {
      // 计算可抵扣的积分和金额
      const orderAmount = parseFloat(goodsAmount) + shippingFee
      const maxDeduct = pointsInfo.canDeductAmount
      const actualDeduct = Math.min(maxDeduct, orderAmount)
      const pointsToUse = Math.ceil(actualDeduct / pointsInfo.pointsToYuan)
      const actualPointsToUse = Math.min(pointsToUse, pointsInfo.points)
      const pointsDiscount = (actualPointsToUse * pointsInfo.pointsToYuan).toFixed(2)
      const totalAmount = (orderAmount - parseFloat(pointsDiscount)).toFixed(2)
      
      this.setData({
        usePoints: true,
        pointsToUse: actualPointsToUse,
        pointsDiscount,
        totalAmount
      })
    } else {
      // 取消使用积分
      const orderAmount = parseFloat(goodsAmount) + shippingFee
      this.setData({
        usePoints: false,
        pointsToUse: 0,
        pointsDiscount: '0.00',
        totalAmount: orderAmount.toFixed(2)
      })
    }
  },

  // 提交订单
  async onSubmit() {
    const { selectedAddress, cartIds, remark, goodsList, usePoints, pointsToUse, paying } = this.data

    if (paying) return

    if (!selectedAddress) {
      wx.showToast({ title: '请选择收货地址', icon: 'none' })
      return
    }

    if (goodsList.length === 0) {
      wx.showToast({ title: '请选择商品', icon: 'none' })
      return
    }

    this.setData({ paying: true })
    wx.showLoading({ title: '提交中...' })

    try {
      // 1. 创建订单
      const res = await post<ApiResponse<{ orderId: number; orderNo: string; totalAmount: string; pointsUsed: number; pointsDiscount: string }>>(
        apiPath.orderCreate,
        {
          addressId: selectedAddress.id,
          cartIds,
          remark,
          usePoints: usePoints ? pointsToUse : 0
        }
      )

      if (res.code !== 200 || !res.data) {
        throw new Error('创建订单失败')
      }

      const { orderId } = res.data

      // 2. 获取支付参数
      const payRes = await post<ApiResponse<PayParams>>(apiPath.paymentCreate, { orderId })

      wx.hideLoading()

      if (payRes.code !== 200 || !payRes.data) {
        // 支付参数获取失败，跳转到订单详情让用户重新支付
        wx.showModal({
          title: '提示',
          content: '订单已创建，请前往订单详情完成支付',
          showCancel: false,
          success: () => {
            wx.redirectTo({ url: `/pages/order/detail/detail?id=${orderId}` })
          }
        })
        return
      }

      // 3. 调起微信支付
      const payParams = payRes.data
      wx.requestPayment({
        timeStamp: payParams.timeStamp,
        nonceStr: payParams.nonceStr,
        package: payParams.package,
        signType: payParams.signType as 'MD5' | 'HMAC-SHA256',
        paySign: payParams.paySign,
        success: () => {
          wx.showToast({ title: '支付成功', icon: 'success' })
          setTimeout(() => {
            wx.redirectTo({ url: `/pages/order/detail/detail?id=${orderId}` })
          }, 1500)
        },
        fail: (err) => {
          console.error('支付失败:', err)
          if (err.errMsg.includes('cancel')) {
            wx.showModal({
              title: '支付取消',
              content: '订单已创建，您可以稍后在订单详情中完成支付',
              showCancel: false,
              success: () => {
                wx.redirectTo({ url: `/pages/order/detail/detail?id=${orderId}` })
              }
            })
          } else {
            wx.showModal({
              title: '支付失败',
              content: '请前往订单详情重新支付',
              showCancel: false,
              success: () => {
                wx.redirectTo({ url: `/pages/order/detail/detail?id=${orderId}` })
              }
            })
          }
        }
      })
    } catch (error) {
      wx.hideLoading()
      wx.showToast({ title: '下单失败', icon: 'none' })
    } finally {
      this.setData({ paying: false })
    }
  }
})
