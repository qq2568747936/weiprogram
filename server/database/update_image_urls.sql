-- 更新图片URL：从服务器本地路径改为七牛云CDN
-- 执行方式：mysql -u qyxgyl_user -p qyxgyl_miniapp < update_image_urls.sql

USE qyxgyl_miniapp;

-- 查看当前数据（执行前先检查）
SELECT 'Categories:' AS '---';
SELECT id, name, icon FROM categories;

SELECT 'Products:' AS '---';
SELECT id, name, image FROM products LIMIT 5;

SELECT 'Banners:' AS '---';
SELECT id, title, image FROM banners;

-- 更新分类图标URL
UPDATE categories 
SET icon = REPLACE(icon, 'https://www.qingyangxianmaoyi.com/miniapp-uploads/', 'http://cdn.qingyangxianmaoyi.com/miniapp/')
WHERE icon LIKE '%qingyangxianmaoyi.com/miniapp-uploads/%';

-- 更新商品主图URL
UPDATE products 
SET image = REPLACE(image, 'https://www.qingyangxianmaoyi.com/miniapp-uploads/', 'http://cdn.qingyangxianmaoyi.com/miniapp/')
WHERE image LIKE '%qingyangxianmaoyi.com/miniapp-uploads/%';

-- 更新商品图片数组URL（如果有）
UPDATE products 
SET images = REPLACE(images, 'https://www.qingyangxianmaoyi.com/miniapp-uploads/', 'http://cdn.qingyangxianmaoyi.com/miniapp/')
WHERE images LIKE '%qingyangxianmaoyi.com/miniapp-uploads/%';

-- 更新轮播图URL
UPDATE banners 
SET image = REPLACE(image, 'https://www.qingyangxianmaoyi.com/miniapp-uploads/', 'http://cdn.qingyangxianmaoyi.com/miniapp/')
WHERE image LIKE '%qingyangxianmaoyi.com/miniapp-uploads/%';

-- 更新店铺Logo URL
UPDATE shop_info 
SET logo = REPLACE(logo, 'https://www.qingyangxianmaoyi.com/miniapp-uploads/', 'http://cdn.qingyangxianmaoyi.com/miniapp/')
WHERE logo LIKE '%qingyangxianmaoyi.com/miniapp-uploads/%';

-- 验证更新结果
SELECT '=== 更新后的数据 ===' AS '---';

SELECT 'Categories:' AS '---';
SELECT id, name, icon FROM categories;

SELECT 'Products:' AS '---';
SELECT id, name, image FROM products LIMIT 5;

SELECT 'Banners:' AS '---';
SELECT id, title, image FROM banners;

SELECT '更新完成！' AS '状态';
