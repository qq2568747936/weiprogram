-- 创建数据库（如果不存在）
-- 注意：数据库 qyxgyl_miniapp 已由宝塔面板创建，此处仅作备用
-- CREATE DATABASE IF NOT EXISTS qyxgyl_miniapp DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE qyxgyl_miniapp;

-- 分类表
CREATE TABLE IF NOT EXISTS categories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL COMMENT '分类名称',
  icon VARCHAR(255) NOT NULL COMMENT '分类图标',
  description VARCHAR(255) DEFAULT '' COMMENT '分类描述',
  sort INT DEFAULT 0 COMMENT '排序序号',
  status TINYINT DEFAULT 1 COMMENT '状态：0-禁用 1-启用',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品分类表';

-- 商品表
CREATE TABLE IF NOT EXISTS products (
  id INT PRIMARY KEY AUTO_INCREMENT,
  category_id INT NOT NULL COMMENT '分类ID',
  name VARCHAR(100) NOT NULL COMMENT '商品名称',
  image VARCHAR(255) NOT NULL COMMENT '商品主图',
  images TEXT COMMENT '商品图片数组（JSON格式）',
  price DECIMAL(10,2) NOT NULL COMMENT '商品价格',
  original_price DECIMAL(10,2) DEFAULT NULL COMMENT '原价（用于显示划线价）',
  unit VARCHAR(20) NOT NULL DEFAULT '件' COMMENT '单位',
  stock INT DEFAULT 0 COMMENT '库存',
  sales INT DEFAULT 0 COMMENT '销量',
  description TEXT COMMENT '商品描述',
  detail TEXT COMMENT '商品详情（富文本）',
  origin VARCHAR(100) DEFAULT '' COMMENT '产地',
  spec VARCHAR(100) DEFAULT '' COMMENT '规格',
  tags VARCHAR(255) DEFAULT '' COMMENT '标签（逗号分隔）',
  sort INT DEFAULT 0 COMMENT '排序序号',
  status TINYINT DEFAULT 1 COMMENT '状态：0-下架 1-上架',
  is_recommend TINYINT DEFAULT 0 COMMENT '是否推荐：0-否 1-是',
  is_hot TINYINT DEFAULT 0 COMMENT '是否热销：0-否 1-是',
  is_new TINYINT DEFAULT 0 COMMENT '是否新品：0-否 1-是',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品表';

-- 轮播图表
CREATE TABLE IF NOT EXISTS banners (
  id INT PRIMARY KEY AUTO_INCREMENT,
  image VARCHAR(255) NOT NULL COMMENT '轮播图图片',
  title VARCHAR(100) DEFAULT '' COMMENT '标题',
  link VARCHAR(255) DEFAULT '' COMMENT '跳转链接',
  link_type VARCHAR(20) DEFAULT 'none' COMMENT '链接类型：none-无跳转 product-商品 category-分类 page-页面 url-外链',
  link_id INT DEFAULT NULL COMMENT '关联ID（商品ID或分类ID）',
  sort INT DEFAULT 0 COMMENT '排序序号',
  status TINYINT DEFAULT 1 COMMENT '状态：0-禁用 1-启用',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='轮播图表';

-- 商家信息表
CREATE TABLE IF NOT EXISTS shop_info (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL COMMENT '店铺名称',
  logo VARCHAR(255) DEFAULT '' COMMENT '店铺Logo',
  phone VARCHAR(20) DEFAULT '' COMMENT '联系电话',
  wechat VARCHAR(50) DEFAULT '' COMMENT '微信号',
  address VARCHAR(255) DEFAULT '' COMMENT '地址',
  description TEXT COMMENT '店铺简介',
  business_hours VARCHAR(100) DEFAULT '' COMMENT '营业时间',
  notice TEXT COMMENT '店铺公告',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商家信息表';

-- 插入分类示例数据
-- 注意：图片URL需要替换为实际的七牛云地址
INSERT INTO categories (name, icon, description, sort, status) VALUES
('鸡蛋类', 'http://cdn.qingyangxianmaoyi.com/miniapp/icons/egg.png', '新鲜鸡蛋、土鸡蛋等', 1, 1),
('蔬菜类', 'http://cdn.qingyangxianmaoyi.com/miniapp/icons/vegetable.png', '新鲜蔬菜、有机蔬菜', 2, 1),
('肉类', 'http://cdn.qingyangxianmaoyi.com/miniapp/icons/meat.png', '新鲜猪肉、牛肉、鸡肉等', 3, 1),
('米面粮油', 'http://cdn.qingyangxianmaoyi.com/miniapp/icons/grain.png', '大米、面粉、食用油等', 4, 1);

-- 插入商品示例数据
-- 注意：图片URL需要替换为实际的七牛云地址
INSERT INTO products (category_id, name, image, price, original_price, unit, stock, sales, description, origin, spec, status, is_recommend, is_hot, is_new, sort) VALUES
(1, '农家土鸡蛋', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/egg1.jpg', 0.80, 1.00, '个', 1000, 520, '农家散养土鸡蛋，营养丰富，蛋黄金黄饱满', '青阳县', '60g/个', 1, 1, 1, 0, 1),
(1, '新鲜鸡蛋', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/egg2.jpg', 0.60, NULL, '个', 2000, 380, '新鲜鸡蛋，当天采集，品质保证', '青阳县', '55g/个', 1, 0, 0, 0, 2),
(1, '柴鸡蛋', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/egg3.jpg', 1.00, 1.20, '个', 500, 210, '柴鸡散养，蛋黄金黄，口感醇香', '青阳县', '65g/个', 1, 1, 0, 1, 3),
(2, '新鲜生菜', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/veg1.jpg', 3.50, NULL, '斤', 200, 150, '绿色生菜，爽脆可口，无农药残留', '青阳县', '500g', 1, 0, 0, 1, 1),
(2, '新鲜白菜', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/veg2.jpg', 2.00, NULL, '斤', 500, 280, '新鲜大白菜，叶嫩多汁', '青阳县', '500g', 1, 0, 0, 0, 2),
(2, '西红柿', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/veg3.jpg', 4.00, 4.50, '斤', 300, 320, '新鲜西红柿，酸甜可口，自然成熟', '青阳县', '500g', 1, 1, 1, 0, 3),
(2, '黄瓜', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/veg4.jpg', 3.00, NULL, '斤', 400, 190, '新鲜黄瓜，脆嫩多汁，清香爽口', '青阳县', '500g', 1, 0, 0, 0, 4),
(3, '新鲜猪肉', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/meat1.jpg', 18.00, 20.00, '斤', 100, 85, '新鲜猪肉，当天宰杀，肉质鲜嫩', '青阳县', '500g', 1, 1, 0, 0, 1),
(3, '土猪肉', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/meat2.jpg', 25.00, 28.00, '斤', 50, 42, '散养土猪肉，肉香浓郁，口感极佳', '青阳县', '500g', 1, 1, 1, 0, 2),
(3, '鸡肉', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/meat3.jpg', 15.00, NULL, '斤', 80, 65, '新鲜鸡肉，肉质紧实', '青阳县', '500g', 1, 0, 0, 0, 3),
(4, '东北大米', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/rice1.jpg', 4.50, 5.00, '斤', 1000, 420, '优质东北大米，颗粒饱满，香糯可口', '东北', '5kg', 1, 1, 1, 0, 1),
(4, '泰国香米', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/rice2.jpg', 6.00, NULL, '斤', 500, 180, '进口泰国香米，香味浓郁，口感细腻', '泰国', '5kg', 1, 0, 0, 1, 2),
(4, '面粉', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/flour1.jpg', 3.00, NULL, '斤', 800, 230, '优质面粉，筋道十足', '河南', '5kg', 1, 0, 0, 0, 3),
(4, '食用油', 'http://cdn.qingyangxianmaoyi.com/miniapp/products/oil1.jpg', 45.00, 52.00, '桶', 200, 156, '非转基因食用油，健康放心', '山东', '5L', 1, 1, 0, 0, 4);

-- 插入轮播图示例数据
-- 注意：图片URL需要替换为实际的七牛云地址
INSERT INTO banners (image, title, link_type, link_id, sort, status) VALUES
('http://cdn.qingyangxianmaoyi.com/miniapp/banners/banner1.jpg', '新鲜蔬菜每日直送', 'category', 2, 1, 1),
('http://cdn.qingyangxianmaoyi.com/miniapp/banners/banner2.jpg', '优质土鸡蛋热卖中', 'product', 1, 2, 1),
('http://cdn.qingyangxianmaoyi.com/miniapp/banners/banner3.jpg', '新鲜肉类品质保证', 'category', 3, 3, 1);

-- 插入商家信息
INSERT INTO shop_info (name, phone, wechat, address, description, business_hours, notice) VALUES
('轻养鲜贸易', '13800138000', 'qyxmy2024', '安徽省池州市青阳县', '轻养鲜贸易专注于为您提供新鲜、优质的农副产品。我们直接从农户采购，确保产品新鲜、价格实惠。', '08:00-20:00', '欢迎光临轻养鲜贸易！所有商品均为当日新鲜采购，品质保证。大宗采购请联系客服获取优惠价格。');

-- 数据库升级脚本（如果表已存在，添加新字段）
-- ALTER TABLE products ADD COLUMN original_price DECIMAL(10,2) DEFAULT NULL AFTER price;
-- ALTER TABLE products ADD COLUMN sales INT DEFAULT 0 AFTER stock;
-- ALTER TABLE products ADD COLUMN detail TEXT AFTER description;
-- ALTER TABLE products ADD COLUMN tags VARCHAR(255) DEFAULT '' AFTER spec;
-- ALTER TABLE products ADD COLUMN sort INT DEFAULT 0 AFTER tags;
-- ALTER TABLE products ADD COLUMN status TINYINT DEFAULT 1 AFTER sort;
-- ALTER TABLE products ADD COLUMN is_recommend TINYINT DEFAULT 0 AFTER status;
-- ALTER TABLE products ADD COLUMN is_hot TINYINT DEFAULT 0 AFTER is_recommend;
-- ALTER TABLE products ADD COLUMN is_new TINYINT DEFAULT 0 AFTER is_hot;
-- ALTER TABLE banners ADD COLUMN link_type VARCHAR(20) DEFAULT 'none' AFTER link;
-- ALTER TABLE banners ADD COLUMN link_id INT DEFAULT NULL AFTER link_type;
-- ALTER TABLE banners ADD COLUMN status TINYINT DEFAULT 1 AFTER sort;
-- ALTER TABLE categories ADD COLUMN status TINYINT DEFAULT 1 AFTER sort;
