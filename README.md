# 轻养鲜贸易小程序

一个展示鸡蛋类、蔬菜类、肉类、米面粮油类产品的微信小程序。

## 🌟 功能特点

### 小程序端
- 📱 精美的首页设计（轮播图 + 分类导航 + 热销/推荐商品）
- 🏷️ 左右分栏分类浏览
- 🔍 商品搜索功能
- 📝 商品详情展示（支持图片预览）
- 🔄 下拉刷新 + 上拉加载更多
- 📞 一键拨打电话联系商家
- 📤 分享商品给好友
- 🏪 商家信息展示

### 后端API
- ✅ RESTful API设计
- 🔐 JWT身份验证
- 📊 商品分类管理（支持上下架）
- 🛍️ 商品管理（推荐/热销/新品标签）
- 🖼️ 轮播图管理（支持跳转配置）
- 🏪 店铺信息管理
- 💾 MySQL数据库

### 后台管理
- 🎨 现代化UI设计
- 🔐 登录认证
- 📦 分类/商品/轮播图CRUD
- ⚙️ 店铺信息设置

## 🖥️ 服务器信息

- **服务器**: 阿里云 47.100.60.93
- **域名**: https://www.qingyangxianmaoyi.com
- **小程序目录**: /www/wwwroot/qyxgyl
- **数据库**: qyxgyl_miniapp
- **API地址**: https://www.qingyangxianmaoyi.com/miniapp-api
- **后台管理**: https://www.qingyangxianmaoyi.com/miniapp-admin
- **七牛云CDN**: http://cdn.qingyangxianmaoyi.com
- **七牛云空间**: xzeggs

## 📁 项目结构

```
qyxgyl/
├── miniprogram/                    # 小程序前端
│   ├── pages/                     # 页面
│   │   ├── index/                # 首页
│   │   ├── category/             # 分类页
│   │   ├── product-list/         # 商品列表
│   │   ├── product-detail/       # 商品详情
│   │   ├── search/               # 搜索页
│   │   └── about/                # 关于页
│   ├── images/                    # 图片资源
│   ├── utils/                     # 工具函数
│   ├── types/                     # TypeScript类型
│   └── config.ts                  # 配置文件
│
├── server/                        # 后端服务
│   ├── routes/                   # API路由
│   ├── middleware/               # 中间件（JWT认证）
│   ├── config/                   # 配置
│   ├── database/                 # 数据库脚本
│   ├── admin/                    # 后台管理前端
│   └── app.js                    # 主程序
│
└── README.md
```

## 🚀 部署步骤

### 1. 上传代码到服务器

```bash
# 将项目上传到 /www/wwwroot/qyxgyl
```

### 2. 配置环境变量

```bash
cd /www/wwwroot/qyxgyl/server
cp .env.example .env
# .env 已配置好数据库信息
```

### 3. 初始化数据库

```bash
mysql -u qyxgyl_user -p qyxgyl_miniapp < database/init.sql
# 密码: TwSLx2KetYz3GTxz
```

### 4. 安装依赖并启动

```bash
cd /www/wwwroot/qyxgyl/server
npm install
pm2 start app.js --name qyxgyl-miniapp
pm2 save
```

### 5. Nginx配置（已配置）

```nginx
# 小程序 API
location /miniapp-api/ {
    proxy_pass http://127.0.0.1:5001;
    ...
}

# 后台管理
location /miniapp-admin {
    alias /www/wwwroot/qyxgyl/server/admin/;
    ...
}

# 图片上传目录（需要添加）
location /miniapp-uploads/ {
    alias /www/wwwroot/qyxgyl/server/uploads/;
}
```

### 6. 创建上传目录

```bash
mkdir -p /www/wwwroot/qyxgyl/server/uploads/{icons,products,banners}
chmod -R 755 /www/wwwroot/qyxgyl/server/uploads
```

## 📊 API接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /miniapp-api/categories | 获取分类列表 |
| GET | /miniapp-api/products | 获取商品列表 |
| GET | /miniapp-api/products/:id | 获取商品详情 |
| GET | /miniapp-api/products/category/:id | 按分类获取商品 |
| GET | /miniapp-api/products/recommend/list | 获取推荐商品 |
| GET | /miniapp-api/products/hot/list | 获取热销商品 |
| GET | /miniapp-api/banners | 获取轮播图 |
| GET | /miniapp-api/shop | 获取店铺信息 |
| POST | /miniapp-api/auth/login | 管理员登录 |

## 🔐 后台管理

- **地址**: https://www.qingyangxianmaoyi.com/miniapp-admin
- **默认账号**: admin
- **默认密码**: qyxgyl123456

⚠️ 请在 `.env` 文件中修改默认密码！

## 🎨 图标资源

需要添加以下图标文件到 `miniprogram/images/` 目录：

### TabBar 图标 (81x81px)
- tabbar/home.png, home-active.png
- tabbar/category.png, category-active.png
- tabbar/about.png, about-active.png

### 功能图标 (48x48px)
- icons/search.png, arrow-right.png, back-top.png
- icons/phone.png, wechat.png, location.png
- icons/time.png, notice.png, home.png
- icons/service.png, share.png, close.png, delete.png

推荐从 [阿里巴巴矢量图标库](https://www.iconfont.cn/) 下载

## 📝 微信公众平台配置

在微信公众平台 → 开发设置 → 服务器域名中添加：
- **request合法域名**: `https://www.qingyangxianmaoyi.com`
- **downloadFile合法域名**: `http://cdn.qingyangxianmaoyi.com`（七牛云CDN）

⚠️ **重要提示**：
- 建议将七牛云域名升级为 HTTPS（需要配置 SSL 证书）
- 如使用 HTTP，开发环境需勾选"不校验合法域名"
- 正式环境必须使用 HTTPS

## ☁️ 七牛云配置

### 1. 配置信息
- **空间名称**: xzeggs
- **CDN域名**: http://cdn.qingyangxianmaoyi.com
- **访问控制**: 公开空间

### 2. 配置密钥
编辑 `server/.env` 文件，填写七牛云密钥：
```env
QINIU_ACCESS_KEY=your_access_key_here
QINIU_SECRET_KEY=your_secret_key_here
QINIU_BUCKET=xzeggs
QINIU_DOMAIN=http://cdn.qingyangxianmaoyi.com
```

### 3. 上传图片
需要上传以下图片到七牛云：

**分类图标** (200x200px, PNG):
- miniapp/icons/egg.png
- miniapp/icons/vegetable.png
- miniapp/icons/meat.png
- miniapp/icons/grain.png

**商品图片** (800x800px, JPG):
- miniapp/products/xxx.jpg

**轮播图** (750x360px, JPG):
- miniapp/banners/banner1.jpg
- miniapp/banners/banner2.jpg
- miniapp/banners/banner3.jpg

详细说明请查看 [七牛云使用指南](QINIU_GUIDE.md)

## 📄 许可

ISC License
