-- 更新图片 URL 脚本
-- 将七牛云 HTTP URL 改为通过自己服务器的 HTTPS 代理

-- 1. 查看当前有多少图片需要更新
SELECT '=== 商品主图 ===' AS info;
SELECT COUNT(*) AS count FROM products WHERE image LIKE 'http://cdn.qingyangxianmaoyi.com%';

SELECT '=== 商品细节图 ===' AS info;
SELECT COUNT(*) AS count FROM products WHERE images LIKE '%http://cdn.qingyangxianmaoyi.com%';

SELECT '=== 轮播图 ===' AS info;
SELECT COUNT(*) AS count FROM banners WHERE image LIKE 'http://cdn.qingyangxianmaoyi.com%';

SELECT '=== 分类图标 ===' AS info;
SELECT COUNT(*) AS count FROM categories WHERE icon LIKE 'http://cdn.qingyangxianmaoyi.com%';

-- 2. 备份当前数据（可选但推荐）
-- CREATE TABLE products_backup AS SELECT * FROM products;
-- CREATE TABLE banners_backup AS SELECT * FROM banners;
-- CREATE TABLE categories_backup AS SELECT * FROM categories;

-- 3. 更新商品主图
-- 从: http://cdn.qingyangxianmaoyi.com/xxx
-- 到: https://www.qingyangxianmaoyi.com/cdn/xxx
UPDATE products 
SET image = REPLACE(image, 'http://cdn.qingyangxianmaoyi.com/', 'https://www.qingyangxianmaoyi.com/cdn/')
WHERE image LIKE 'http://cdn.qingyangxianmaoyi.com/%';

-- 4. 更新商品细节图（JSON 数组中的 URL）
UPDATE products 
SET images = REPLACE(images, 'http://cdn.qingyangxianmaoyi.com/', 'https://www.qingyangxianmaoyi.com/cdn/')
WHERE images LIKE '%http://cdn.qingyangxianmaoyi.com/%';

-- 5. 更新轮播图
UPDATE banners 
SET image = REPLACE(image, 'http://cdn.qingyangxianmaoyi.com/', 'https://www.qingyangxianmaoyi.com/cdn/')
WHERE image LIKE 'http://cdn.qingyangxianmaoyi.com/%';

-- 6. 更新分类图标
UPDATE categories 
SET icon = REPLACE(icon, 'http://cdn.qingyangxianmaoyi.com/', 'https://www.qingyangxianmaoyi.com/cdn/')
WHERE icon LIKE 'http://cdn.qingyangxianmaoyi.com/%';

-- 7. 验证更新结果
SELECT '=== 更新后的商品主图示例 ===' AS info;
SELECT id, name, image FROM products WHERE image LIKE 'https://www.qingyangxianmaoyi.com/cdn/%' LIMIT 3;

SELECT '=== 更新后的商品细节图示例 ===' AS info;
SELECT id, name, images FROM products WHERE images LIKE '%https://www.qingyangxianmaoyi.com/cdn/%' LIMIT 3;

SELECT '=== 检查是否还有 HTTP 图片 ===' AS info;
SELECT COUNT(*) AS remaining_http_images FROM products WHERE image LIKE 'http://%';

-- 8. 如果需要回滚（慎用）
-- UPDATE products SET image = REPLACE(image, 'https://www.qingyangxianmaoyi.com/cdn/', 'http://cdn.qingyangxianmaoyi.com/');
-- UPDATE products SET images = REPLACE(images, 'https://www.qingyangxianmaoyi.com/cdn/', 'http://cdn.qingyangxianmaoyi.com/');
-- UPDATE banners SET image = REPLACE(image, 'https://www.qingyangxianmaoyi.com/cdn/', 'http://cdn.qingyangxianmaoyi.com/');
-- UPDATE categories SET icon = REPLACE(icon, 'https://www.qingyangxianmaoyi.com/cdn/', 'http://cdn.qingyangxianmaoyi.com/');
