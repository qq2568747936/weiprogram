# 快速开始指南

## 概述

本项目是一个微信小程序，用于展示和管理鸡蛋、蔬菜、肉类、米面粮油等商品。系统包含：
- 微信小程序前端
- Node.js后端API
- Web后台管理系统
- MySQL数据库
- 七牛云图片存储

**重要**：项目使用 `/miniapp-api` 路径，不会与域名现有的 `/api` 冲突。

## 部署流程（5步完成）

### 第1步：准备七牛云（10分钟）

1. 注册七牛云账号：https://portal.qiniu.com/signup
2. 创建存储空间（公开访问）
3. 上传测试图片到以下目录：
   - `miniapp/icons/` - 分类图标
   - `miniapp/products/` - 商品图片
   - `miniapp/banners/` - 轮播图
4. 获取配置信息：
   - AccessKey 和 SecretKey
   - 存储空间名称
   - CDN域名

**详细说明**：查看 `QINIU_GUIDE.md`

### 第2步：部署后端（15分钟）

```bash
# 1. 上传server文件夹到服务器
# 例如：/www/wwwroot/qyxgyl-api

# 2. SSH登录服务器
ssh root@你的服务器IP

# 3. 进入目录
cd /www/wwwroot/qyxgyl-api

# 4. 配置环境变量
cp .env.example .env
nano .env

# 编辑以下配置：
# PORT=5001
# DB_HOST=localhost
# DB_USER=root
# DB_PASSWORD=你的数据库密码
# DB_NAME=qyxgyl
# QINIU_ACCESS_KEY=你的AccessKey
# QINIU_SECRET_KEY=你的SecretKey
# QINIU_BUCKET=你的空间名称
# QINIU_DOMAIN=https://你的七牛云域名

# 5. 初始化数据库
mysql -u root -p
> source /www/wwwroot/qyxgyl-api/database/init.sql
> exit

# 6. 运行部署脚本
chmod +x deploy.sh
./deploy.sh

# 7. 检查服务状态
pm2 status
```

### 第3步：配置Nginx（5分钟）

在宝塔面板：

1. 网站 → qingyangxianmaoyi.com → 配置文件
2. 在现有的 `location /api` 后面添加：

```nginx
# 小程序API代理
location /miniapp-api {
    rewrite ^/miniapp-api(.*)$ $1 break;
    proxy_pass http://127.0.0.1:5001;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_connect_timeout 300;
    proxy_send_timeout 300;
    proxy_read_timeout 300;
}

# 小程序后台管理
location /miniapp-admin {
    alias /www/wwwroot/qyxgyl-api/admin;
    try_files $uri $uri/ /miniapp-admin/index.html;
    index index.html;
}
```

3. 保存并重启Nginx

### 第4步：配置小程序（5分钟）

1. **修改配置文件**
   
   编辑 `miniprogram/config.ts`：
   ```typescript
   export const config = {
     apiUrl: 'https://qingyangxianmaoyi.com/miniapp-api',
     imageUrl: 'https://你的七牛云域名', // 改成实际域名
     timeout: 10000
   }
   ```

2. **微信公众平台配置**
   
   登录 https://mp.weixin.qq.com/
   
   开发管理 → 开发设置 → 服务器域名：
   - request合法域名：`qingyangxianmaoyi.com`
   - downloadFile合法域名：
     - `qingyangxianmaoyi.com`
     - `你的七牛云域名`

3. **上传代码**
   - 使用微信开发者工具打开项目
   - 点击"上传"

### 第5步：添加数据（10分钟）

访问后台管理：https://qingyangxianmaoyi.com/miniapp-admin

1. **添加分类**（4个）
   - 鸡蛋类
   - 蔬菜类
   - 肉类
   - 米面粮油

2. **添加商品**（每个分类3-5个商品）
   - 填写商品名称、价格、单位等
   - 图片URL使用七牛云外链

3. **添加轮播图**（3张）
   - 使用750x360尺寸的图片

## 验证部署

### 1. 测试后端API

```bash
# 测试分类接口
curl https://qingyangxianmaoyi.com/miniapp-api/categories

# 应该返回JSON数据
```

### 2. 测试后台管理
访问：https://qingyangxianmaoyi.com/miniapp-admin

### 3. 测试小程序
在微信开发者工具中预览

## 目录说明

```
qyxgyl/
├── miniprogram/              # 小程序前端
│   ├── pages/               # 页面文件
│   │   ├── index/          # 首页
│   │   ├── category/       # 分类页
│   │   ├── product-list/   # 商品列表
│   │   └── product-detail/ # 商品详情
│   ├── utils/              # 工具函数
│   ├── types/              # TypeScript类型
│   └── config.ts           # ⚠️ 需要修改配置
│
├── server/                  # 后端服务
│   ├── routes/             # API路由
│   ├── config/             # 配置文件
│   ├── database/           # 数据库脚本
│   ├── admin/              # 后台管理前端
│   ├── .env.example        # ⚠️ 复制为.env并配置
│   └── deploy.sh           # 部署脚本
│
├── README.md               # 项目说明
├── DEPLOYMENT.md           # 详细部署文档
├── QINIU_GUIDE.md          # 七牛云使用指南
└── QUICKSTART.md           # 本文件
```

## 常用命令

```bash
# 查看后端服务状态
pm2 status

# 查看日志
pm2 logs qyxgyl-miniapp

# 重启服务
pm2 restart qyxgyl-miniapp

# 停止服务
pm2 stop qyxgyl-miniapp

# 测试API
curl https://qingyangxianmaoyi.com/miniapp-api/categories
curl https://qingyangxianmaoyi.com/miniapp-api/products
curl https://qingyangxianmaoyi.com/miniapp-api/banners
```

## 核心URL

| 功能 | URL | 说明 |
|------|-----|------|
| 后台管理 | https://qingyangxianmaoyi.com/miniapp-admin | Web管理界面 |
| 小程序API | https://qingyangxianmaoyi.com/miniapp-api | 后端接口 |
| 现有网站 | https://qingyangxianmaoyi.com | 不受影响 |
| 现有API | https://qingyangxianmaoyi.com/api | 不受影响 |

## 端口占用

| 服务 | 端口 | 说明 |
|------|------|------|
| 现有网站API | 5000 | egg-system |
| 小程序API | 5001 | 本项目 |
| MySQL | 3306 | 数据库 |
| Nginx | 80/443 | Web服务器 |

## 故障排查

### API返回404
```bash
# 检查Nginx配置
nginx -t
nginx -s reload

# 检查后端服务
pm2 status
pm2 logs qyxgyl-miniapp
```

### 数据库连接失败
```bash
# 检查.env配置
cat /www/wwwroot/qyxgyl-api/.env

# 测试数据库连接
mysql -u root -p
> use qyxgyl;
> show tables;
```

### 图片无法显示
1. 检查七牛云图片是否公开访问
2. 确认图片URL正确
3. 检查微信公众平台域名配置

## 下一步

✅ 完成部署后：
1. 在后台添加真实的商品数据
2. 上传高质量的商品图片
3. 在微信开发者工具测试小程序
4. 提交审核发布

📚 详细文档：
- **DEPLOYMENT.md** - 完整部署步骤
- **QINIU_GUIDE.md** - 七牛云使用指南
- **README.md** - 项目说明

## 技术支持

遇到问题时，请检查：
1. PM2日志：`pm2 logs qyxgyl-miniapp`
2. Nginx日志：`/www/wwwlogs/qingyangxianmaoyi.com.error.log`
3. 浏览器控制台
4. 微信开发者工具控制台
