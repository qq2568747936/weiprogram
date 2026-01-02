# 轻养鲜贸易小程序 - 部署指南

## 服务器信息

- **服务器**: 阿里云 ECS
- **IP地址**: 47.100.60.93
- **域名**: https://www.qingyangxianmaoyi.com
- **项目目录**: /www/wwwroot/qyxgyl
- **API端口**: 5001
- **七牛云CDN**: http://cdn.qingyangxianmaoyi.com
- **七牛云空间**: xzeggs

## 数据库信息

- **数据库名**: qyxgyl_miniapp
- **用户名**: qyxgyl_user
- **密码**: TwSLx2KetYz3GTxz

## Nginx 配置路径

小程序相关的 Nginx 配置已添加到主站配置中：

```nginx
# 小程序 API 反向代理
location /miniapp-api/ {
    proxy_pass http://127.0.0.1:5001;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

# 小程序图片上传目录
location /miniapp-uploads/ {
    alias /www/wwwroot/qyxgyl/server/uploads/;
    expires 30d;
    add_header Cache-Control "public, immutable";
}

# 小程序后台管理
location /miniapp-admin {
    alias /www/wwwroot/qyxgyl/server/admin/;
    try_files $uri $uri/ /miniapp-admin/index.html;
    index index.html;
}
```

## 部署步骤

### 1. 首次部署

```bash
# SSH 登录服务器
ssh root@47.100.60.93

# 进入项目目录
cd /www/wwwroot/qyxgyl/server

# 安装依赖
npm install --production

# 初始化数据库
mysql -u qyxgyl_user -pTwSLx2KetYz3GTxz qyxgyl_miniapp < database/init.sql

# 创建上传目录
mkdir -p uploads/{icons,products,banners}
chmod -R 755 uploads

# 启动服务
pm2 start app.js --name qyxgyl-miniapp
pm2 save
```

### 2. 更新部署

```bash
# SSH 登录服务器
ssh root@47.100.60.93

# 进入项目目录
cd /www/wwwroot/qyxgyl

# 拉取最新代码（如果使用 Git）
git pull origin main

# 或者手动上传文件后，重启服务
cd server
npm install --production
pm2 restart qyxgyl-miniapp
```

### 3. 查看日志

```bash
# 查看实时日志
pm2 logs qyxgyl-miniapp

# 查看错误日志
pm2 logs qyxgyl-miniapp --err
```

### 4. 服务管理

```bash
# 查看服务状态
pm2 status

# 重启服务
pm2 restart qyxgyl-miniapp

# 停止服务
pm2 stop qyxgyl-miniapp

# 删除服务
pm2 delete qyxgyl-miniapp
```

## 小程序配置

### API 地址

小程序 `miniprogram/config.ts` 中配置的地址：

```typescript
apiUrl: 'https://www.qingyangxianmaoyi.com/miniapp-api',
imageUrl: 'http://cdn.qingyangxianmaoyi.com'  // 七牛云CDN
```

### 微信开发者工具设置

1. 打开微信开发者工具
2. 导入项目，选择 `miniprogram` 目录
3. 在「详情」-「本地设置」中勾选：
   - 不校验合法域名
   - 不校验 web-view 域名
   - 不校验 TLS 版本
4. 编译运行

### 发布前检查

1. 在微信公众平台配置服务器域名：
   - **request 合法域名**: `https://www.qingyangxianmaoyi.com`
   - **downloadFile 合法域名**: `http://cdn.qingyangxianmaoyi.com`（七牛云CDN）

2. 配置七牛云：
   - 在 `server/.env` 中填写七牛云密钥
   - 上传图片到七牛云空间 xzeggs
   - 测试图片可以正常访问

3. 确保所有图片资源已上传到七牛云

4. 测试所有功能正常

## 后台管理

- **访问地址**: https://www.qingyangxianmaoyi.com/miniapp-admin
- **默认账号**: admin
- **默认密码**: qyxgyl123456

> ⚠️ 请在首次登录后修改密码（修改 server/.env 中的 ADMIN_PASSWORD）

## 七牛云配置

### 1. 配置密钥

编辑 `server/.env` 文件，填写七牛云密钥：

```env
QINIU_ACCESS_KEY=your_access_key_here
QINIU_SECRET_KEY=your_secret_key_here
QINIU_BUCKET=xzeggs
QINIU_DOMAIN=http://cdn.qingyangxianmaoyi.com
```

**获取密钥**：
1. 登录七牛云控制台
2. 个人中心 → 密钥管理
3. 复制 AccessKey 和 SecretKey

### 2. 上传图片到七牛云

需要上传以下图片到七牛云空间 `xzeggs`：

#### 分类图标 (200x200px, PNG)
- miniapp/icons/egg.png
- miniapp/icons/vegetable.png
- miniapp/icons/meat.png
- miniapp/icons/grain.png

#### 商品图片 (800x800px, JPG)
- miniapp/products/xxx.jpg

#### 轮播图 (750x360px, JPG)
- miniapp/banners/banner1.jpg
- miniapp/banners/banner2.jpg
- miniapp/banners/banner3.jpg

#### 默认图片
- miniapp/default/product.png
- miniapp/default/avatar.png

### 3. 上传方式

**方式1：七牛云控制台**
1. 登录七牛云控制台
2. 对象存储 → 空间管理 → xzeggs
3. 内容管理 → 上传文件
4. 创建对应的文件夹并上传图片

**方式2：使用 qshell 工具**
```bash
# 安装 qshell
# 下载地址: https://developer.qiniu.com/kodo/tools/1302/qshell

# 配置账号
qshell account <AccessKey> <SecretKey> qiniu

# 上传单个文件
qshell fput xzeggs miniapp/icons/egg.png /path/to/egg.png

# 批量上传
qshell qupload upload.json
```

### 4. 获取图片外链

**方式1：控制台获取**
- 空间管理 → 内容管理 → 点击图片 → 复制外链

**方式2：手动拼接**
- 格式：`http://cdn.qingyangxianmaoyi.com/miniapp/icons/egg.png`

### 5. 测试图片访问

```bash
# 测试图片是否可以访问
curl -I http://cdn.qingyangxianmaoyi.com/miniapp/icons/egg.png
```

如果返回 200 状态码，说明配置正确。

详细说明请查看 [七牛云使用指南](QINIU_GUIDE.md)

## 图片资源

### 小程序本地图片

以下图片需要放在 `miniprogram/images/` 目录：

1. **TabBar 图标** (81x81 px)
   - tabbar/home.png / home-active.png
   - tabbar/category.png / category-active.png
   - tabbar/about.png / about-active.png

2. **功能图标** (48x48 px)
   - icons/search.png
   - icons/arrow-right.png
   - icons/back-top.png
   - icons/phone.png
   - icons/wechat.png
   - icons/location.png
   - icons/time.png
   - icons/notice.png

### 七牛云图片

以下图片需要上传到七牛云：

1. **分类图标** (200x200px, PNG)
   - 上传到 miniapp/icons/

2. **商品图片** (800x800px, JPG)
   - 上传到 miniapp/products/

3. **轮播图** (750x360px, JPG)
   - 上传到 miniapp/banners/

4. **默认图片**
   - 上传到 miniapp/default/

## 常见问题

### Q: 小程序无法连接服务器？
1. 检查服务是否运行: `pm2 status`
2. 检查端口是否监听: `netstat -tlnp | grep 5001`
3. 检查 Nginx 配置是否正确
4. 检查防火墙是否开放端口

### Q: 图片无法显示？

1. 检查七牛云域名是否正确
2. 检查图片是否已上传到七牛云
3. 检查图片URL是否正确
4. 检查七牛云空间是否设置为公开
5. 检查微信小程序是否已配置域名白名单
6. 测试图片URL是否可以在浏览器中访问

### Q: 七牛云图片无法访问？

1. 检查七牛云空间是否设置为"公开空间"
2. 检查域名是否正确绑定
3. 检查图片路径是否正确
4. 如使用 HTTP，开发环境需勾选"不校验合法域名"
5. 建议升级为 HTTPS（需要配置 SSL 证书）

### Q: 后台管理无法登录？

1. 检查 API 服务是否运行
2. 检查 .env 中的账号密码配置
3. 清除浏览器缓存重试

## 联系方式

如有问题，请联系开发者。
