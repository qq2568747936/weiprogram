import { get } from '../../utils/request'
import { apiPath } from '../../config'
import { ApiResponse, PointsInfo, PointsLog } from '../../types/index'

interface PageData {
  pointsInfo: PointsInfo | null
  logList: PointsLog[]
  loading: boolean
  hasMore: boolean
  page: number
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    pointsInfo: null,
    logList: [],
    loading: false,
    hasMore: true,
    page: 1
  },

  onLoad() {
    this.loadPointsInfo()
    this.loadPointsLog()
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.setData({ page: 1, hasMore: true, logList: [] })
    Promise.all([
      this.loadPointsInfo(),
      this.loadPointsLog()
    ]).finally(() => {
      wx.stopPullDownRefresh()
    })
  },

  // 上拉加载更多
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadPointsLog()
    }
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

  // 加载积分明细
  async loadPointsLog() {
    if (this.data.loading || !this.data.hasMore) return

    this.setData({ loading: true })

    try {
      const res = await get<ApiResponse<PointsLog[]> & { pagination: any }>(
        `${apiPath.pointsLog}?page=${this.data.page}&limit=20`
      )

      if (res.code === 200) {
        const newList = res.data || []
        const logList = this.data.page === 1 ? newList : [...this.data.logList, ...newList]
        const hasMore = res.pagination ? this.data.page < res.pagination.totalPages : newList.length === 20

        this.setData({
          logList,
          hasMore,
          page: this.data.page + 1
        })
      }
    } catch (error) {
      console.error('加载积分明细失败:', error)
    } finally {
      this.setData({ loading: false })
    }
  },

  // 格式化日期
  formatDate(dateStr: string): string {
    const date = new Date(dateStr)
    const month = (date.getMonth() + 1).toString().padStart(2, '0')
    const day = date.getDate().toString().padStart(2, '0')
    const hours = date.getHours().toString().padStart(2, '0')
    const minutes = date.getMinutes().toString().padStart(2, '0')
    return `${month}-${day} ${hours}:${minutes}`
  }
})
