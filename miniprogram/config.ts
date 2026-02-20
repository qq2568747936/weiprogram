// API配置
export const config = {
  // 小程序API地址
  apiUrl: 'https://www.qingyangxianmaoyi.com/miniapp-api',
  
  // 图片域名（使用七牛云CDN）
  imageUrl: 'https://cdn.qingyangxianmaoyi.com',
  
  // 默认图片（使用 base64 占位图）
  defaultImage: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMDAiIGhlaWdodD0iMjAwIj48cmVjdCBmaWxsPSIjZjVmNWY1IiB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIvPjx0ZXh0IGZpbGw9IiNjY2MiIGZvbnQtc2l6ZT0iMjAiIHg9IjUwJSIgeT0iNTAlIiBkb21pbmFudC1iYXNlbGluZT0ibWlkZGxlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj7lm77niYc8L3RleHQ+PC9zdmc+',
  defaultAvatar: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj48cmVjdCBmaWxsPSIjZTBlMGUwIiB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIvPjxjaXJjbGUgY3g9IjUwIiBjeT0iMzUiIHI9IjIwIiBmaWxsPSIjYmRiZGJkIi8+PGVsbGlwc2UgY3g9IjUwIiBjeT0iODUiIHJ4PSIzMCIgcnk9IjI1IiBmaWxsPSIjYmRiZGJkIi8+PC9zdmc+',
  
  // 超时时间
  timeout: 15000
}

// API路径
export const apiPath = {
  // 分类相关
  getCategories: '/categories',
  getCategoryById: '/categories/',
  
  // 商品相关
  getProducts: '/products',
  getProductById: '/products/',
  getProductsByCategory: '/products/category/',
  getRecommendProducts: '/products/recommend/list',
  getHotProducts: '/products/hot/list',
  getNewProducts: '/products/new/list',
  searchProducts: '/products',
  
  // 轮播图
  getBanners: '/banners',
  
  // 商家信息
  getShopInfo: '/shop',
  
  // 用户相关
  userLogin: '/user/login',
  userCheck: '/user/check',
  userProfile: '/user/profile',
  userBindPhoneByCode: '/user/bindPhoneByCode',
  userBindPhone: '/user/bindPhone',
  userUnbindPhone: '/user/unbindPhone',
  
  // 积分相关
  pointsInfo: '/points/info',
  pointsLog: '/points/log',
  pointsCalculate: '/points/calculate',
  
  // 鸡蛋分享奖励
  eggsInfo: '/eggs/info',
  eggsShare: '/eggs/share',
  eggsClick: '/eggs/click',
  eggsShareInfo: '/eggs/share-info',
  eggsLog: '/eggs/log',
  eggsDelivery: '/eggs/delivery',
  eggsDeliveries: '/eggs/deliveries',
  
  // 收货地址
  addressList: '/address',
  addressDefault: '/address/default',
  
  // 购物车
  cartList: '/cart',
  cartCount: '/cart/count',
  cartSelectAll: '/cart/select-all',
  
  // 订单
  orderList: '/orders',
  orderCreate: '/orders',
  
  // 支付
  paymentCreate: '/payment/create',
  paymentStatus: '/payment/status/',
  paymentClose: '/payment/close'
}

// 主题色
export const theme = {
  primaryColor: '#07c160',
  primaryColorLight: '#e8f8ef',
  dangerColor: '#ff4d4f',
  warningColor: '#faad14',
  textColor: '#333333',
  textColorSecondary: '#666666',
  textColorLight: '#999999',
  borderColor: '#eee',
  backgroundColor: '#f7f8fa'
}
