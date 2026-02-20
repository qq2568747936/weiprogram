// 分类类型
export interface Category {
  id: number
  name: string
  icon: string
  description?: string
  sort: number
  status: number
}

// 商品类型
export interface Product {
  id: number
  categoryId: number
  categoryName?: string
  name: string
  image: string
  images?: string[]
  price: number
  originalPrice?: number
  unit: string
  stock: number
  sales: number
  description?: string
  detail?: string
  origin?: string
  spec?: string
  tags?: string
  sort: number
  status: number
  isRecommend: number
  isHot: number
  isNew: number
  createdAt?: string
}

// 轮播图类型
export interface Banner {
  id: number
  image: string
  title?: string
  link?: string
  linkType: 'none' | 'product' | 'category' | 'page' | 'url'
  linkId?: number
  sort: number
  status: number
}

// 商家信息类型
export interface ShopInfo {
  id: number
  name: string
  logo?: string
  phone?: string
  wechat?: string
  address?: string
  description?: string
  businessHours?: string
  notice?: string
}

// API响应类型
export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

// 分页信息
export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

// 带分页的API响应
export interface PaginatedResponse<T> extends ApiResponse<T> {
  pagination: Pagination
}

// 首页数据
export interface HomeData {
  banners: Banner[]
  categories: Category[]
  recommendProducts: Product[]
  hotProducts: Product[]
  newProducts: Product[]
}

// 用户信息
export interface UserInfo {
  id: number
  nickname: string
  avatar: string
  phone: string
  phoneVerified: number  // 0-未验证 1-已验证
  points: number  // 用户积分
}

// 积分信息
export interface PointsInfo {
  points: number
  canDeductAmount: number
  pointsPerYuan: number
  pointsToYuan: number
  rule: string
}

// 积分明细
export interface PointsLog {
  id: number
  userId: number
  points: number
  type: number  // 1-订单奖励 2-积分抵扣 3-系统调整 4-退款返还
  typeName: string
  orderId?: number
  orderNo?: string
  balance: number
  remark: string
  createdAt: string
}

// 收货地址
export interface Address {
  id: number
  userId: number
  name: string
  phone: string
  province: string
  city: string
  district: string
  detail: string
  isDefault: number
}

// 购物车项
export interface CartItem {
  id: number
  userId: number
  productId: number
  quantity: number
  selected: number
  // 商品信息
  name: string
  image: string
  price: number
  unit: string
  stock: number
  status: number
}

// 订单商品
export interface OrderItem {
  id: number
  orderId: number
  productId: number
  productName: string
  productImage: string
  price: number
  quantity: number
  unit: string
}

// 订单
export interface Order {
  id: number
  orderNo: string
  userId: number
  goodsAmount: number
  shippingFee: number
  totalAmount: number
  status: number // 0-待确认 1-已确认 2-配送中 3-已完成 4-已取消
  payStatus: number // 0-未支付 1-已支付
  payTime?: string
  transactionId?: string
  remark: string
  pointsUsed: number  // 使用的积分
  pointsDiscount: number  // 积分抵扣金额
  pointsEarned: number  // 获得的积分
  receiverName: string
  receiverPhone: string
  receiverAddress: string
  items: OrderItem[]
  createdAt: string
  confirmedAt?: string
  deliveredAt?: string
  completedAt?: string
}

// 订单状态映射
export const OrderStatusMap: Record<number, string> = {
  0: '待确认',
  1: '已确认',
  2: '配送中',
  3: '已完成',
  4: '已取消'
}
