# iOS 图片加载问题修复

## 问题描述
iOS 端小程序无法加载图片，而 Android 端正常。

## 根本原因
1. iOS 对空字符串的图片 URL 处理更严格，会尝试加载导致失败
2. 测试数据中的相对路径（如 `/assets/images/mango.jpg`）在 iOS 上无法正确处理

## 修复方案

### 1. 后端修改 (`server/utils/helpers.js`)

**修改前：**
```javascript
function normalizeImageUrl(imagePath) {
  if (!imagePath) return ''
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath
  }
  return '' // 相对路径返回空字符串
}
```

**修改后：**
```javascript
function normalizeImageUrl(imagePath) {
  if (!imagePath) return null
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://') || imagePath.startsWith('data:')) {
    return imagePath
  }
  return null // 相对路径返回 null，让前端过滤
}

function normalizeProductImages(data) {
  // ...
  if (result.images && Array.isArray(result.images)) {
    // 过滤掉无效的图片 URL
    result.images = result.images
      .map(img => normalizeImageUrl(img))
      .filter(img => img !== null && img !== '')
  }
  // ...
}
```

### 2. 前端修改

#### 创建占位图 (`miniprogram/images/placeholder.svg`)
创建了一个 SVG 占位图，在图片加载失败或 URL 为空时显示。

#### 修改所有图片标签
**修改前：**
```html
<image src="{{item.image}}" />
<image src="{{item.image || ''}}" />
```

**修改后：**
```html
<image src="{{item.image || '/images/placeholder.svg'}}" />
```

**涉及文件：**
- `miniprogram/pages/index/index.wxml` - 首页轮播图、分类图标、商品图片
- `miniprogram/pages/category/category.wxml` - 分类页商品图片
- `miniprogram/pages/product-list/product-list.wxml` - 商品列表图片
- `miniprogram/pages/product-detail/product-detail.wxml` - 商品详情主图和细节图
- `miniprogram/pages/search/search.wxml` - 搜索结果图片

## 测试步骤

### 1. 上传服务端代码
```bash
# 在服务器上
cd /www/wwwroot/qyxgyl/server
# 上传 server/utils/helpers.js
pm2 restart all
```

### 2. 编译小程序
1. 在微信开发者工具中打开项目
2. 点击"编译"按钮
3. 在模拟器中测试

### 3. 真机测试
1. 点击"预览"生成二维码
2. 用 iOS 设备扫码测试
3. 用 Android 设备扫码测试

## 预期结果

### iOS 设备
- ✅ 有效图片 URL（https://...）正常显示
- ✅ 无效图片 URL 显示占位图
- ✅ 空图片 URL 显示占位图
- ✅ 不再出现图片加载失败错误

### Android 设备
- ✅ 保持原有功能正常
- ✅ 图片加载正常

## 注意事项

1. **数据库清理**：建议清理测试数据中的相对路径图片
   ```sql
   -- 查看有问题的数据
   SELECT id, name, image FROM products WHERE image NOT LIKE 'http%' AND image != '';
   SELECT id, name, images FROM products WHERE images LIKE '%/assets/%';
   
   -- 清理或更新为正确的 URL
   UPDATE products SET image = '' WHERE image NOT LIKE 'http%' AND image != '';
   ```

2. **上传新商品**：确保使用完整的 URL
   - 通过管理后台上传：自动生成完整 URL
   - 手动添加：必须使用 `https://` 开头的完整 URL

3. **占位图优化**：可以替换 `placeholder.svg` 为更美观的图片

## 相关文件

### 修改的文件
- `server/utils/helpers.js` - 图片 URL 处理逻辑
- `miniprogram/pages/index/index.wxml` - 首页
- `miniprogram/pages/category/category.wxml` - 分类页
- `miniprogram/pages/product-list/product-list.wxml` - 商品列表
- `miniprogram/pages/product-detail/product-detail.wxml` - 商品详情
- `miniprogram/pages/search/search.wxml` - 搜索页

### 新增的文件
- `miniprogram/images/placeholder.svg` - 占位图

## 技术说明

### 为什么 iOS 更严格？
iOS WebView 对资源加载的安全策略更严格：
1. 空字符串会被当作相对路径处理
2. 相对路径在小程序环境中无法正确解析
3. 加载失败会触发错误，影响用户体验

### 为什么使用 SVG？
1. 体积小（< 1KB）
2. 矢量图，任意缩放不失真
3. 可以直接嵌入代码，无需网络请求
4. 兼容性好

### 为什么过滤而不是替换？
对于 `images` 数组（商品细节图），过滤掉无效 URL 比替换为占位图更合理：
- 避免显示多个占位图
- 保持界面简洁
- 只显示有效的细节图
