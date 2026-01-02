#!/bin/bash

# 轻养鲜贸易小程序 - 服务器部署脚本
# 使用方法: ./deploy.sh

echo "=========================================="
echo "轻养鲜贸易小程序 - 部署脚本"
echo "=========================================="

# 进入服务器目录
cd /www/wwwroot/qyxgyl/server

# 安装依赖
echo ">>> 安装依赖..."
npm install --production

# 创建上传目录
echo ">>> 检查上传目录..."
mkdir -p uploads/{icons,products,banners}
chmod -R 755 uploads

# 重启服务
echo ">>> 重启服务..."
pm2 restart qyxgyl-miniapp || pm2 start app.js --name qyxgyl-miniapp

# 保存 PM2 配置
pm2 save

# 显示状态
echo ">>> 服务状态:"
pm2 status qyxgyl-miniapp

echo "=========================================="
echo "部署完成！"
echo "API地址: https://www.qingyangxianmaoyi.com/miniapp-api"
echo "后台地址: https://www.qingyangxianmaoyi.com/miniapp-admin"
echo "=========================================="
