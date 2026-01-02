# 代码审核清单

## 一、七牛云配置已完成 ✅

### 1. 服务器端配置
- ✅ `server/.env` - 已添加七牛云配置
- ✅ `server/.env.example` - 已添加七牛云配置示例

```env
QINIU_ACCESS_KEY=your_access_key_here
QINIU_SECRET_KEY=your_secret_key_here
QINIU_BUCKET=xzeggs
QINIU_DOMAIN=http://cdn.qingyangxianmaoyi.com
```

### 2. 小程序端配置
- ✅ `miniprogram/config.ts` - 已更新图片域名为七牛云CDN

```typescript
imageUrl: 'http://cdn.qingyangxianmaoyi.com'
```

## 二、需要审核和更新的内容

### 1. 【重要】微信小程序域名配置
需要在微信公众平台添加七牛云域名：

1. 登录 https://mp.weixin.qq.com/
2. 开发管理 → 开发设置 → 服务器域名
3. 在以下位置添加域名：
   - **request合法域名**: `https://www.qingyangxianmaoyi.com`
   - **downloadFile合法域名**: `http://cdn.qingyangxianmaoyi.com`

⚠️ **注意**: 
- 七牛云域名建议使用 HTTPS，需要在七牛云控制台配置 SSL 证书
- 如果使用 HTTP，需要在小程序后台勾选"不校验合法域名"（仅开发环境）
- 每月只能修改5次，请确认后再保存

### 2. 【建议】将七牛云域名升级为 HTTPS
当前配置使用的是 HTTP 协议，建议升级为 HTTPS：

**原因**：
- 微信小程序要求所有网络请求必须使用 HTTPS
- HTTP 域名在正式环境无法使用
- 提高安全性

**操作步骤**：
1. 在七牛云控制台绑定自定义域名
2. 配置 SSL 证书（可使用免费证书）
3. 更新配置文件中的域名为 `https://cdn.qingyangxianmaoyi.com`

### 3. 【必须】上传图片到七牛云
需要准备并上传以下图片：

#### 分类图标（建议尺寸：200x200px，PNG格式）
```
miniapp/icons/egg.png       - 鸡蛋图标
miniapp/icons/vegetable.png - 蔬菜图标
miniapp/icons/meat.png      - 肉类图标
miniapp/icons/grain.png     - 米面粮油图标
```

#### 商品图片（建议尺寸：800x800px，JPG格式）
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

#### 轮播图（建议尺寸：750x360px，JPG格式）
```
miniapp/banners/banner1.jpg  - 首页轮播1
miniapp/banners/banner2.jpg  - 首页轮播2
miniapp/banners/banner3.jpg  - 首页轮播3
```

**上传方式**：
- 方式1：七牛云控制台网页上传
- 方式2：使用 qshell 工具批量上传

### 4. 【必须】填写七牛云密钥
需要在 `server/.env` 文件中填写真实的七牛云密钥：

```env
QINIU_ACCESS_KEY=your_access_key_here  # 替换为真实的 AccessKey
QINIU_SECRET_KEY=your_secret_key_here  # 替换为真实的 SecretKey
```

**获取方式**：
1. 登录七牛云控制台
2. 个人中心 → 密钥管理
3. 复制 AccessKey 和 SecretKey

### 5. 【建议】添加图片上传功能
当前后台管理需要手动输入图片URL，建议添加图片上传功能：

**需要安装的依赖**：
```bash
cd server
npm install qiniu --save
```

**需要创建的文件**：
- `server/utils/qiniu.js` - 七牛云上传工具
- `server/routes/upload.js` - 图片上传接口

**功能说明**：
- 支持从后台管理直接上传图片到七牛云
- 自动返回图片的完整URL
- 无需手动拼接图片地址

### 6. 【必须】数据库初始化
确保数据库已正确初始化：

```bash
cd server
mysql -u qyxgyl_user -p qyxgyl_miniapp < database/init.sql
```

### 7. 【建议】添加默认图片
在七牛云上传默认图片，用于图片加载失败时显示：

```
miniapp/default/product.png  - 默认商品图片
miniapp/default/avatar.png   - 默认头像
```

然后更新 `miniprogram/config.ts`：
```typescript
defaultImage: 'http://cdn.qingyangxianmaoyi.com/miniapp/default/product.png',
defaultAvatar: 'http://cdn.qingyangxianmaoyi.com/miniapp/default/avatar.png',
```

### 8. 【必须】测试图片访问
上传图片后，测试图片是否可以正常访问：

```bash
# 测试图片URL
curl -I http://cdn.qingyangxianmaoyi.com/miniapp/icons/egg.png
```

如果返回 200 状态码，说明配置正确。

### 9. 【建议】添加图片处理参数
七牛云支持实时图片处理，可以优化加载速度：

**示例**：
```typescript
// 原图
http://cdn.qingyangxianmaoyi.com/miniapp/products/egg1.jpg

// 缩略图（宽度400px）
http://cdn.qingyangxianmaoyi.com/miniapp/products/egg1.jpg?imageView2/2/w/400

// 质量压缩（质量75%）
http://cdn.qingyangxianmaoyi.com/miniapp/products/egg1.jpg?imageMogr2/quality/75
```

可以在小程序中根据不同场景使用不同尺寸的图片。

### 10. 【必须】更新后台管理的图片URL说明
在后台管理页面添加图片URL填写说明：

**建议在表单中添加提示**：
```html
<div class="form-help">
  图片URL格式：http://cdn.qingyangxianmaoyi.com/miniapp/xxx/xxx.jpg
  <br>
  请先在七牛云上传图片，然后复制外链地址
</div>
```

## 三、代码质量检查

### 1. 安全性
- ✅ JWT 认证已实现
- ✅ 密码不应明文存储（建议使用 bcrypt 加密）
- ⚠️ 七牛云密钥不应提交到代码仓库（已在 .env 中配置）

### 2. 错误处理
- ✅ API 请求有统一的错误处理
- ✅ 图片加载失败有降级处理
- ✅ 数据库查询有 try-catch 包裹

### 3. 性能优化
- ✅ 使用 Promise.all 并行加载数据
- ✅ 分页查询避免一次性加载大量数据
- ⚠️ 建议添加图片懒加载
- ⚠️ 建议添加数据缓存机制

### 4. 用户体验
- ✅ 加载状态提示
- ✅ 错误提示友好
- ✅ 支持下拉刷新
- ⚠️ 建议添加骨架屏

## 四、部署前检查清单

### 服务器端
- [ ] 数据库已初始化
- [ ] .env 文件已配置正确的数据库信息
- [ ] .env 文件已配置正确的七牛云密钥
- [ ] 服务器已安装 Node.js 和 MySQL
- [ ] 已运行 `npm install` 安装依赖
- [ ] 已配置 Nginx 反向代理
- [ ] 已配置 SSL 证书（HTTPS）
- [ ] 已配置进程守护（PM2）

### 小程序端
- [ ] 已在微信公众平台配置服务器域名
- [ ] 已在微信公众平台配置七牛云域名
- [ ] 已上传图片到七牛云
- [ ] 已测试图片可以正常访问
- [ ] 已更新 config.ts 中的 API 地址
- [ ] 已更新 config.ts 中的图片域名
- [ ] 已在后台管理添加分类和商品数据
- [ ] 已测试所有页面功能正常

### 七牛云
- [ ] 已创建存储空间（xzeggs）
- [ ] 已设置空间为公开访问
- [ ] 已绑定自定义域名
- [ ] 已配置 SSL 证书（如使用 HTTPS）
- [ ] 已上传所有必需的图片
- [ ] 已测试图片外链可访问

## 五、后续优化建议

1. **添加图片上传功能**
   - 后台管理支持直接上传图片
   - 自动上传到七牛云并返回URL

2. **添加图片管理功能**
   - 查看已上传的图片列表
   - 删除不需要的图片
   - 图片分类管理

3. **性能优化**
   - 添加 Redis 缓存
   - 图片懒加载
   - 数据预加载

4. **功能增强**
   - 用户登录和订单管理
   - 购物车功能
   - 在线支付
   - 订单通知

5. **监控和日志**
   - 添加错误日志记录
   - 添加访问统计
   - 添加性能监控

## 六、常见问题

### Q1: 图片无法显示？
**检查项**：
1. 七牛云域名是否正确
2. 图片是否已上传到七牛云
3. 图片URL是否正确
4. 七牛云空间是否设置为公开
5. 微信小程序是否已配置域名白名单

### Q2: HTTP 域名无法使用？
**解决方案**：
1. 开发环境：在小程序开发工具中勾选"不校验合法域名"
2. 正式环境：必须使用 HTTPS，需要配置 SSL 证书

### Q3: 图片上传到哪里？
**答案**：
- 方式1：七牛云控制台 → 对象存储 → 空间管理 → 内容管理 → 上传文件
- 方式2：使用 qshell 工具命令行上传
- 方式3：开发图片上传接口，从后台管理上传

### Q4: 如何获取图片外链？
**答案**：
- 方式1：七牛云控制台 → 内容管理 → 点击图片 → 复制外链
- 方式2：手动拼接：域名 + / + 文件路径
  - 例如：`http://cdn.qingyangxianmaoyi.com/miniapp/icons/egg.png`

## 七、联系方式

如有问题，请参考以下文档：
- 七牛云文档：https://developer.qiniu.com/
- 微信小程序文档：https://developers.weixin.qq.com/miniprogram/dev/
- 项目快速开始：QUICKSTART.md
- 部署指南：DEPLOYMENT.md
- 七牛云使用指南：QINIU_GUIDE.md
