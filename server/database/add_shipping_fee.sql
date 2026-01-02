-- 为订单表添加运费字段
-- 执行方式：mysql -u qyxgyl_user -p qyxgyl_miniapp < add_shipping_fee.sql

USE qyxgyl_miniapp;

-- 添加商品金额字段
ALTER TABLE orders ADD COLUMN goods_amount DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '商品金额' AFTER user_id;

-- 添加运费字段
ALTER TABLE orders ADD COLUMN shipping_fee DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '运费' AFTER goods_amount;

-- 更新现有订单的商品金额（将total_amount复制到goods_amount，因为之前没有运费）
UPDATE orders SET goods_amount = total_amount WHERE goods_amount = 0;

SELECT '运费字段添加完成！' AS '状态';
