import { get, post, put } from '../../../utils/request'
import { apiPath } from '../../../config'
import { Address, ApiResponse } from '../../../types/index'

// 南京市各区
const NANJING_DISTRICTS = [
  '玄武区', '秦淮区', '建邺区', '鼓楼区', '浦口区',
  '栖霞区', '雨花台区', '江宁区', '六合区', '溧水区', '高淳区'
]

interface FormData {
  name: string
  phone: string
  province: string
  city: string
  district: string
  detail: string
  isDefault: boolean
}

interface PageData {
  addressId: number | null
  form: FormData
  districts: string[]
  districtIndex: number
}

Page<PageData, WechatMiniprogram.Page.CustomOption>({
  data: {
    addressId: null,
    form: {
      name: '',
      phone: '',
      province: '江苏省',
      city: '南京市',
      district: '',
      detail: '',
      isDefault: false
    },
    districts: NANJING_DISTRICTS,
    districtIndex: -1
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ addressId: parseInt(options.id) })
      wx.setNavigationBarTitle({ title: '编辑地址' })
      this.loadAddress(parseInt(options.id))
    } else {
      wx.setNavigationBarTitle({ title: '新增地址' })
    }
  },

  async loadAddress(id: number) {
    try {
      const res = await get<ApiResponse<Address[]>>(apiPath.addressList)
      const address = (res.data || []).find(a => a.id === id)
      if (address) {
        const districtIndex = NANJING_DISTRICTS.indexOf(address.district)
        this.setData({
          form: {
            name: address.name,
            phone: address.phone,
            province: address.province || '江苏省',
            city: address.city || '南京市',
            district: address.district,
            detail: address.detail,
            isDefault: address.isDefault === 1
          },
          districtIndex: districtIndex >= 0 ? districtIndex : -1
        })
      }
    } catch (error) {
      console.error('加载地址失败:', error)
    }
  },

  onInput(e: any) {
    const { field } = e.currentTarget.dataset
    this.setData({
      [`form.${field}`]: e.detail.value
    })
  },

  onSwitchChange(e: any) {
    this.setData({
      'form.isDefault': e.detail.value
    })
  },

  // 选择区
  onDistrictChange(e: any) {
    const index = parseInt(e.detail.value)
    this.setData({
      districtIndex: index,
      'form.district': NANJING_DISTRICTS[index]
    })
  },

  // 定位当前地址
  onGetLocation() {
    wx.showLoading({ title: '定位中...' })
    wx.chooseLocation({
      success: (res) => {
        wx.hideLoading()
        if (res.address) {
          // 解析地址，提取区和详细地址
          let district = ''
          let detail = res.name || ''
          
          // 尝试从地址中提取区
          for (const d of NANJING_DISTRICTS) {
            if (res.address.indexOf(d) > -1) {
              district = d
              break
            }
          }
          
          // 如果地址包含南京市，提取详细部分
          const addressParts = res.address.split('南京市')
          if (addressParts.length > 1) {
            let detailPart = addressParts[1]
            // 去掉区名
            for (const d of NANJING_DISTRICTS) {
              detailPart = detailPart.replace(d, '')
            }
            if (detailPart && res.name) {
              detail = detailPart + res.name
            } else if (res.name) {
              detail = res.name
            }
          }
          
          const districtIndex = district ? NANJING_DISTRICTS.indexOf(district) : -1
          
          this.setData({
            'form.district': district,
            'form.detail': detail,
            districtIndex: districtIndex
          })
          
          if (!district) {
            wx.showToast({ title: '请手动选择区', icon: 'none' })
          }
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '定位失败，请手动输入', icon: 'none' })
      }
    })
  },

  async onSave() {
    const { form, addressId } = this.data

    // 验证
    if (!form.name.trim()) {
      wx.showToast({ title: '请输入收货人姓名', icon: 'none' })
      return
    }
    if (!form.phone.trim() || !/^1\d{10}$/.test(form.phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    if (!form.district) {
      wx.showToast({ title: '请选择所在区', icon: 'none' })
      return
    }
    if (!form.detail.trim()) {
      wx.showToast({ title: '请输入详细地址', icon: 'none' })
      return
    }

    try {
      const data = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        province: '江苏省',
        city: '南京市',
        district: form.district,
        detail: form.detail.trim(),
        isDefault: form.isDefault
      }

      if (addressId) {
        await put<ApiResponse<null>>(`${apiPath.addressList}/${addressId}`, data)
      } else {
        await post<ApiResponse<{ id: number }>>(apiPath.addressList, data)
      }

      wx.showToast({ title: '保存成功', icon: 'success' })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    } catch (error) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    }
  }
})
