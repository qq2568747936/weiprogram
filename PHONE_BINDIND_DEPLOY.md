# 微信手机号快速验证功能 - 部署指南

## 📋 功能说明

本次更新实现了微信小程序手机号快速验证功能，用户可以通过微信授权一键绑定手机号，无需短信验证码。

### 新增功能
- ✅ 微信手机号一键绑定（新版API + 旧版API兼容）
- ✅ 手机号脱敏显示（138****8888）
- ✅ 手机号管理（更换/解绑）
- ✅ 防止同一手机号绑定多个账号

---

## 🚀 部署步骤

### 第一步：更新数据库

登录宝塔面板，进入 **phpMyAdmin** 或使用 **SSH终端** 执行以下SQL：

```sql
-- 为用户表添加手机号验证状态字段
ALTER TABLE users 
ADD COLUMN phone_verified TINYINT DEFAULT 0 COMMENT '手机号是否已验证：0-未验证 1-已验证' AFTER phone;

-- 添加最后登录时间字段（可选）
ALTER TABLE users 
ADD COLUMN last_login_at TIMESTAMP NULL COMMENT '最后登录时间' AFTER updated_at;

-- 更新已有手机号的用户为已验证状态
UPDATE users SET phone_verified = 1 WHERE phone IS NOT NULL AND phone != '';
```

或者直接执行迁移脚本：
```bash
cd /www/wwwroot/你的项目目录/server
mysql -u 数据库用户名 -p 数据库名 < database/add_phone_verified.sql
```

### 第二步：更新后端代码

1. **上传更新的文件到服务器**

需要更新的后端文件：
- `server/routes/user.js` - 新增手机号绑定接口

2. **重启 Node.js 服务**

在宝塔面板中：
- 进入 **网站** → **Node项目**
- 找到你的小程序后端项目
- 点击 **重启**

或者使用 SSH：
```bash
# 如果使用 PM2
pm2 restart 你的应用名称

# 或者重启所有
pm2 restart all
```

### 第三步：更新小程序前端

需要更新的前端文件：
- `miniprogram/pages/my/my.wxml` - 页面结构
- `miniprogram/pages/my/my.ts` - 逻辑代码
- `miniprogram/pages/my/my.scss` - 样式
- `miniprogram/types/index.ts` - 类型定义
- `miniprogram/config.ts` - API路径配置

使用微信开发者工具：
1. 打开项目
2. 编译预览测试
3. 上传代码
4. 提交审核发布

---

## ⚙️ 配置要求

### 微信小程序后台配置

1. 登录 [微信公众平台](https://mp.weixin.qq.com/)
2. 进入 **开发** → **开发管理** → **开发设置**
3. 确保已配置：
   - **AppID** 和 **AppSecret**
   - 服务器域名白名单（request合法域名）

### 服务器环境变量

确保 `server/.env` 文件中配置了：

```env
# 微信小程序配置（必须）
WX_APPID=你的小程序AppID
WX_SECRET=你的小程序AppSecret
```

> ⚠️ **重要**：手机号获取功能需要小程序已完成**企业认证**，个人小程序无法使用此功能。

---

## 🔧 API 接口说明

### 1. 通过 code 绑定手机号（推荐）

**请求**
```
POST /miniapp-api/user/bindPhoneByCode
Authorization: Bearer <token>
Content-Type: application/json

{
  "code": "微信返回的手机号授权码"
}
```

**响应**
```json
{
  "code": 200,
  "message": "绑定成功",
  "data": {
    "phone": "13812345678"
  }
}
```

### 2. 通过加密数据绑定手机号（兼容旧版）

**请求**
```
POST /miniapp-api/user/bindPhone
Authorization: Bearer <token>
Content-Type: application/json

{
  "encryptedData": "加密数据",
  "iv": "初始向量"
}
```

### 3. 解绑手机号

**请求**
```
POST /miniapp-api/user/unbindPhone
Authorization: Bearer <token>
```

**响应**
```json
{
  "code": 200,
  "message": "解绑成功"
}
```

---

## 🛡️ 安全说明

1. **session_key 存储**：当前使用内存存储，2小时过期自动清理。生产环境大规模使用建议改用 Redis。

2. **手机号唯一性**：同一手机号只能绑定一个账号，防止恶意注册。

3. **接口鉴权**：所有手机号相关接口都需要登录后才能调用。

---

## 🐛 常见问题

### Q1: 绑定时提示"登录状态已过期"
**原因**：session_key 已过期（超过2小时）
**解决**：让用户重新登录后再绑定

### Q2: 绑定时提示"获取手机号失败"
**可能原因**：
1. AppID 或 AppSecret 配置错误
2. 小程序未完成企业认证
3. 用户拒绝了授权

### Q3: 开发环境如何测试？
开发环境（未配置 WX_APPID/WX_SECRET）会自动生成模拟手机号，方便测试流程。

---

## 📝 更新日志

### v1.0.0 (2026-02-09)
- 新增微信手机号快速验证功能
- 支持新版API（code方式）和旧版API（加密数据方式）
- 新增手机号管理功能（更换/解绑）
- 用户表新增 phone_verified 字段
