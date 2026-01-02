# 七牛云图片存储使用指南

## 一、注册和创建存储空间

### 1. 注册七牛云账号
访问：https://portal.qiniu.com/signup

### 2. 实名认证
控制台 → 个人中心 → 实名认证（必须完成才能使用）

### 3. 创建存储空间
- 进入：对象存储 → 空间管理 → 新建空间
- **空间名称**: `qyxgyl`（或其他名称）
- **存储区域**: 华东-浙江（选择离你最近的）
- **访问控制**: 公开空间
- **点击确定创建**

## 二、获取配置信息

### 1. 获取密钥
- 个人中心 → 密钥管理
- 复制 **AccessKey** 和 **SecretKey**
- 粘贴到服务器的 `.env` 文件中

### 2. 获取域名
- 空间管理 → 点击你的空间 → 域名管理
- 使用 **测试域名**（有效期30天）或绑定自定义域名
- 复制域名到 `.env` 文件的 `QINIU_DOMAIN`

示例：
```env
QINIU_ACCESS_KEY=your_access_key_here
QINIU_SECRET_KEY=your_secret_key_here
QINIU_BUCKET=qyxgyl
QINIU_DOMAIN=https://your-cdn-domain.bkt.clouddn.com
```

## 三、上传图片

### 方法1：网页上传（推荐新手）

1. 登录七牛云控制台
2. 对象存储 → 空间管理 → 点击你的空间
3. 内容管理 → 上传文件
4. 创建文件夹：
   - `miniapp/icons/` - 分类图标
   - `miniapp/products/` - 商品图片
   - `miniapp/banners/` - 轮播图
5. 上传图片到对应文件夹
6. 上传后点击图片 → 复制外链地址

### 方法2：使用七牛云工具（推荐批量上传）

下载 qshell 工具：https://developer.qiniu.com/kodo/tools/1302/qshell

```bash
# Windows下载后
qshell account <AccessKey> <SecretKey> <账号名称>

# 上传文件
qshell fput qyxgyl miniapp/icons/egg.png /path/to/egg.png

# 批量上传
qshell qupload upload.json
```

## 四、图片规范建议

### 1. 分类图标 (icons/)
- **尺寸**: 200x200 像素
- **格式**: PNG（支持透明）
- **大小**: < 50KB
- **命名**: egg.png, vegetable.png, meat.png, grain.png

### 2. 商品图片 (products/)
- **尺寸**: 800x800 像素
- **格式**: JPG
- **大小**: < 200KB
- **命名**: 使用有意义的名称，如 egg1.jpg, tomato.jpg

### 3. 轮播图 (banners/)
- **尺寸**: 750x360 像素（16:7.68比例）
- **格式**: JPG
- **大小**: < 300KB
- **命名**: banner1.jpg, banner2.jpg

## 五、获取图片外链

### 方法1：控制台获取
1. 空间管理 → 内容管理
2. 找到图片，点击复制外链
3. 使用该链接填入后台管理系统

### 方法2：手动拼接
格式：`域名 + / + 文件路径`

示例：
```
域名: https://xxx.bkt.clouddn.com
文件: miniapp/icons/egg.png
外链: https://xxx.bkt.clouddn.com/miniapp/icons/egg.png
```

## 六、在后台管理中使用

### 1. 修改小程序配置
编辑 `miniprogram/config.ts`：
```typescript
export const config = {
  apiUrl: 'https://qingyangxianmaoyi.com/miniapp-api',
  imageUrl: 'https://你的七牛云域名.bkt.clouddn.com', // 改成你的域名
  timeout: 10000
}
```

### 2. 添加分类时
- 图标URL：`https://你的域名/miniapp/icons/egg.png`

### 3. 添加商品时
- 商品图片URL：`https://你的域名/miniapp/products/egg1.jpg`

### 4. 添加轮播图时
- 轮播图URL：`https://你的域名/miniapp/banners/banner1.jpg`

## 七、图片示例清单

为了快速开始，建议准备以下图片：

### 分类图标（4张）
```
miniapp/icons/egg.png       - 鸡蛋图标
miniapp/icons/vegetable.png - 蔬菜图标
miniapp/icons/meat.png      - 肉类图标
miniapp/icons/grain.png     - 米面粮油图标
```

### 商品图片（每个分类准备3-5张）
```
miniapp/products/egg1.jpg        - 土鸡蛋
miniapp/products/egg2.jpg        - 新鲜鸡蛋
miniapp/products/tomato.jpg      - 西红柿
miniapp/products/cabbage.jpg     - 白菜
miniapp/products/pork.jpg        - 猪肉
miniapp/products/chicken.jpg     - 鸡肉
miniapp/products/rice.jpg        - 大米
miniapp/products/oil.jpg         - 食用油
```

### 轮播图（3-5张）
```
miniapp/banners/banner1.jpg  - 首页轮播1
miniapp/banners/banner2.jpg  - 首页轮播2
miniapp/banners/banner3.jpg  - 首页轮播3
```

## 八、测试外链

上传后测试图片是否可访问：

```bash
# 方法1：浏览器直接访问
https://你的域名/miniapp/icons/egg.png

# 方法2：使用curl
curl -I https://你的域名/miniapp/icons/egg.png
```

如果返回 200 状态码，说明图片可以正常访问。

## 九、微信小程序域名配置

在微信公众平台添加七牛云域名：

1. 登录 https://mp.weixin.qq.com/
2. 开发管理 → 开发设置 → 服务器域名
3. 在 **downloadFile合法域名** 中添加：
   - `你的七牛云域名.bkt.clouddn.com`

**注意**：每月只能修改5次，请确认后再保存。

## 十、常见问题

### 1. 图片403错误
- 检查空间是否设置为"公开"
- 确认域名是否正确

### 2. 测试域名过期
- 绑定自定义域名（需要备案）
- 或重新创建空间获得新的测试域名

### 3. 图片过大导致加载慢
- 使用图片压缩工具（如 tinypng.com）
- 或使用七牛云的图片处理功能

### 4. 小程序无法显示图片
- 确认已在微信公众平台添加域名
- 检查图片URL是否正确
- 查看控制台是否有错误信息

## 十一、图片处理（高级）

七牛云支持实时图片处理，在URL后添加参数：

```
# 原图
https://你的域名/miniapp/products/egg1.jpg

# 缩略图（宽度400px）
https://你的域名/miniapp/products/egg1.jpg?imageView2/2/w/400

# 质量压缩（质量75%）
https://你的域名/miniapp/products/egg1.jpg?imageMogr2/quality/75
```

更多功能：https://developer.qiniu.com/dora/1279/basic-processing-images-imageview2

## 十二、费用说明

- **存储费用**: 10GB内免费
- **流量费用**: 10GB内免费
- **请求费用**: 100万次内免费

一般小程序使用完全在免费额度内，无需担心费用。

## 联系支持

- 七牛云文档：https://developer.qiniu.com/
- 工单支持：控制台 → 工单
