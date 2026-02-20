-- 为订单表添加支付相关字段
-- 执行前请备份数据库

-- 添加支付状态字段（0-未支付，1-已支付）
ALTER TABLE orders ADD COLUMN pay_status TINYINT DEFAULT 0 COMMENT '支付状态：0-未支付，1-已支付' AFTER status;

-- 添加支付时间
ALTER TABLE orders ADD COLUMN pay_time DATETIME DEFAULT NULL COMMENT '支付时间' AFTER pay_status;

-- 添加微信支付交易号
ALTER TABLE orders ADD COLUMN transaction_id VARCHAR(64) DEFAULT NULL COMMENT '微信支付交易号' AFTER pay_time;

-- 添加预支付ID
ALTER TABLE orders ADD COLUMN prepay_id VARCHAR(64) DEFAULT NULL COMMENT '微信预支付ID' AFTER transaction_id;

-- 添加索引
ALTER TABLE orders ADD INDEX idx_pay_status (pay_status);
ALTER TABLE orders ADD INDEX idx_transaction_id (transaction_id);

-- 将现有已确认/配送中/已完成的订单标记为已支付（可选，根据实际业务决定）
-- UPDATE orders SET pay_status = 1 WHERE status IN (1, 2, 3);
