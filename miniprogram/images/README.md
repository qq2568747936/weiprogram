# 图片资源目录

## 目录结构

```
images/
├── tabbar/          # TabBar 图标
├── icons/           # 通用图标
├── default-product.png   # 商品默认图片
├── default-shop.png      # 店铺默认图片
├── default-avatar.png    # 用户默认头像
├── empty-product.png     # 商品空状态图片
├── empty-search.png      # 搜索空状态图片
└── README.md
```

## 需要添加的图片

### 默认图片（建议尺寸）
| 文件名 | 说明 | 建议尺寸 |
|--------|------|----------|
| default-product.png | 商品加载失败时显示 | 400x400 |
| default-shop.png | 店铺logo加载失败时显示 | 200x200 |
| default-avatar.png | 用户头像加载失败时显示 | 200x200 |

### 空状态图片（建议尺寸）
| 文件名 | 说明 | 建议尺寸 |
|--------|------|----------|
| empty-product.png | 商品列表为空时显示 | 400x400 |
| empty-search.png | 搜索无结果时显示 | 400x400 |

## 图片优化建议

1. 使用 TinyPNG 等工具压缩图片
2. 商品图片建议使用 CDN 加速
3. 图片格式优先使用 WebP（需要兼容性处理）

## 临时方案

如果暂时没有这些图片，代码中已做容错处理，不会影响小程序运行。
建议尽快添加这些图片以提升用户体验。
