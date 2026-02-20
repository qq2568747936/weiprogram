# 七牛云 CDN HTTPS 解决方案

## 问题
七牛云 CDN 无法配置 HTTPS 证书，导致 iOS 小程序无法加载图片（iOS 默认不允许 HTTP 图片）。

## 解决方案
通过 Nginx 反向代理七牛云图片，提供 HTTPS 访问。

### 原理
```
小程序请求 HTTPS 图片
    ↓
https://www.qingyangxianmaoyi.com/cdn/xxx.jpg (你的服务器 HTTPS)
    ↓
Nginx 反向代理
    ↓
http://cdn.qingyangxianmaoyi.com/xxx.jpg (七牛云 HTTP)
    ↓
返回图片给小程序 (通过 HTTPS)
```

### 优势
1. ✅ 小程序获得 HTTPS 图片
2. ✅ 利用 Nginx 缓存，减少七牛云请求
3. ✅ 统一域名管理
4. ✅ 可以添加访问控制和防盗链

## 部署步骤

### 步骤 1：更新 Nginx 配置

```bash
# SSH 登录服务器
ssh root@你的服务器IP

# 备份原配置
cp /www/server/panel/vhost/nginx/qingyangxianmaoyi.com.conf /www/server/panel/vhost/nginx/qingyangxianmaoyi.com.conf.backup

# 编辑配置文件
nano /www/server/panel/vhost/nginx/qingyangxianmaoyi.com.conf
```

在 `location /miniapp-admin` 之前添加：

```nginx
# 七牛云 CDN 图片代理（提供 HTTPS 访问）
location /cdn/ {
    # 代理到七牛云 HTTP 域名
    proxy_pass http://cdn.qingyangxianmaoyi.com/;
    
    # 缓存配置
    expires 30d;
    add_header Cache-Control "public, immutable";
    
    # 代理头设置
    proxy_set_header Host cdn.qingyangxianmaoyi.com;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    
    # 隐藏七牛云的响应头
    proxy_hide_header X-Reqid;
    proxy_hide_header X-Log;
    
    # 超时设置
    proxy_connect_timeout 30s;
    proxy_read_timeout 30s;
}
```

保存后测试配置：

```bash
# 测试 Nginx 配置
nginx -t

# 如果显示 "syntax is ok" 和 "test is successful"，则重载配置
nginx -s reload
```

### 步骤 2：测试代理是否工作

```bash
# 测试一个已知的七牛云图片
# 原 URL: http://cdn.qingyangxianmaoyi.com/miniapp/products/49jin.jpg
# 新 URL: https://www.qingyangxianmaoyi.com/cdn/miniapp/products/49jin.jpg

curl -I https://www.qingyangxianmaoyi.com/cdn/miniapp/products/49jin.jpg
```

应该看到 `HTTP/2 200` 或 `HTTP/1.1 200` 响应。

### 步骤 3：更新数据库中的图片 URL

```bash
# 连接数据库
mysql -u qyxgyl_user -p qyxgyl_miniapp
# 输入密码：TwSLx2KetYz3GTxz
```

执行 SQL（可以复制 `update-image-urls.sql` 的内容）：

```sql
-- 更新商品主图
UPDATE products 
SET image = REPLACE(image, 'http://cdn.qingyangxianmaoyi.com/', 'https://www.qingyangxianmaoyi.com/cdn/')
WHERE image LIKE 'http://cdn.qingyangxianmaoyi.com/%';

-- 更新商品细节图
UPDATE products 
SET images = REPLACE(images, 'http://cdn.qingyangxianmaoyi.com/', 'https://www.qingyangxianmaoyi.com/cdn/')
WHERE images LIKE '%http://cdn.qingyangxianmaoyi.com/%';

-- 更新轮播图
UPDATE banners 
SET image = REPLACE(image, 'http://cdn.qingyangxianmaoyi.com/', 'https://www.qingyangxianmaoyi.com/cdn/')
WHERE image LIKE 'http://cdn.qingyangxianmaoyi.com/%';

-- 更新分类图标
UPDATE categories 
SET icon = REPLACE(icon, 'http://cdn.qingyangxianmaoyi.com/', 'https://www.qingyangxianmaoyi.com/cdn/')
WHERE icon LIKE 'http://cdn.qingyangxianmaoyi.com/%';

-- 验证
SELECT id, name, image FROM products LIMIT 3;
EXIT;
```

### 步骤 4：更新上传配置

修改 `server/.env`：

```bash
nano /www/wwwroot/qyxgyl/server/.env
```

将：
```
QINIU_DOMAIN=http://cdn.qingyangxianmaoyi.com
```

改为：
```
QINIU_DOMAIN=https://www.qingyangxianmaoyi.com/cdn
```

保存后重启后端：

```bash
cd /www/wwwroot/qyxgyl/server
pm2 restart all
```

### 步骤 5：测试 API 返回

```bash
curl https://www.qingyangxianmaoyi.com/miniapp-api/products?limit=1 | grep -o '"image":"[^"]*"'
```

应该看到 `"image":"https://www.qingyangxianmaoyi.com/cdn/..."`

### 步骤 6：小程序测试

1. **微信开发者工具**
   - 点击"编译"
   - 检查图片是否正常显示
   - 查看控制台是否有错误

2. **真机测试**
   - 点击"预览"
   - iPhone 扫码测试
   - Android 扫码测试

## 验证清单

- [ ] Nginx 配置已更新并重载
- [ ] 代理 URL 可以访问（curl 测试）
- [ ] 数据库图片 URL 已更新
- [ ] `.env` 中的 `QINIU_DOMAIN` 已更新
- [ ] 后端已重启
- [ ] API 返回 HTTPS 图片 URL
- [ ] 小程序图片正常显示（iOS + Android）

## 性能优化（可选）

### 1. 启用 Nginx 缓存

```nginx
# 在 http 块中添加缓存配置
http {
    # ... 其他配置
    
    # 定义缓存路径
    proxy_cache_path /var/cache/nginx/qiniu 
                     levels=1:2 
                     keys_zone=qiniu_cache:10m 
                     max_size=1g 
                     inactive=30d 
                     use_temp_path=off;
}

# 在 location /cdn/ 中使用缓存
location /cdn/ {
    proxy_pass http://cdn.qingyangxianmaoyi.com/;
    
    # 启用缓存
    proxy_cache qiniu_cache;
    proxy_cache_valid 200 30d;
    proxy_cache_valid 404 1m;
    proxy_cache_key "$scheme$proxy_host$request_uri";
    add_header X-Cache-Status $upstream_cache_status;
    
    # ... 其他配置
}
```

### 2. 添加防盗链（可选）

```nginx
location /cdn/ {
    # 只允许从你的域名访问
    valid_referers none blocked server_names
                   *.qingyangxianmaoyi.com
                   qingyangxianmaoyi.com;
    if ($invalid_referer) {
        return 403;
    }
    
    # ... 其他配置
}
```

## 故障排查

### 问题 1：代理 URL 返回 404
```bash
# 检查七牛云原 URL 是否可访问
curl -I http://cdn.qingyangxianmaoyi.com/miniapp/products/49jin.jpg

# 检查 Nginx 错误日志
tail -f /www/wwwlogs/qingyangxianmaoyi.com.error.log
```

### 问题 2：图片加载慢
- 启用 Nginx 缓存（见性能优化）
- 检查服务器带宽
- 考虑使用 CDN 加速你的服务器

### 问题 3：iOS 仍然无法加载
```bash
# 确认返回的是 HTTPS URL
curl https://www.qingyangxianmaoyi.com/miniapp-api/products?limit=1 | jq '.data[0].image'

# 确认图片可以通过 HTTPS 访问
curl -I https://www.qingyangxianmaoyi.com/cdn/miniapp/products/49jin.jpg
```

## 成本分析

### 优势
- ✅ 无需购买七牛云 HTTPS 服务
- ✅ 利用现有服务器资源
- ✅ 可以缓存，减少七牛云流量费用

### 劣势
- ⚠️ 增加服务器带宽消耗
- ⚠️ 首次访问需要从七牛云拉取（后续走缓存）

### 建议
- 如果流量大，考虑升级服务器带宽
- 或者购买七牛云的 HTTPS 服务（推荐）
- 或者迁移到支持免费 HTTPS 的 CDN（如阿里云 OSS + CDN）

## 未来改进

1. **迁移到支持 HTTPS 的 CDN**
   - 阿里云 OSS + CDN（免费 HTTPS）
   - 腾讯云 COS + CDN（免费 HTTPS）
   - 又拍云（免费 HTTPS）

2. **使用对象存储**
   - 直接存储在服务器（`/miniapp-uploads/`）
   - 定期备份到云存储

3. **图片优化**
   - 压缩图片大小
   - 使用 WebP 格式
   - 懒加载优化
