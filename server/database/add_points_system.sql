-- 积分系统数据库迁移脚本
-- 执行方式：在宝塔面板的 phpMyAdmin 中执行，或使用命令行
-- mysql -u 用户名 -p 数据库名 < add_points_system.sql

-- 积分规则：
-- 1. 每消费1元获得100积分
-- 2. 100积分可抵扣0.025元（即4000积分=1元）

USE qyxgyl_miniapp;

-- 为用户表添加积分字段
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS points INT DEFAULT 0 COMMENT '用户积分' AFTER phone_verified;

-- 如果上面的语句报错（MySQL 5.7不支持IF NOT EXISTS），使用下面这条：
-- ALTER TABLE users ADD COLUMN points INT DEFAULT 0 COMMENT '用户积分' AFTER phone_verified;

-- 积分明细表
CREATE TABLE IF NOT EXISTS points_log (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL COMMENT '用户ID',
  points INT NOT NULL COMMENT '积分变动数量（正数增加，负数减少）',
  type TINYINT NOT NULL COMMENT '类型：1-订单奖励 2-积分抵扣 3-系统调整 4-退款返还',
  order_id INT DEFAULT NULL COMMENT '关联订单ID',
  order_no VARCHAR(32) DEFAULT NULL COMMENT '关联订单号',
  balance INT NOT NULL COMMENT '变动后余额',
  remark VARCHAR(255) DEFAULT '' COMMENT '备注',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_order_id (order_id),
  INDEX idx_type (type),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='积分明细表';

-- 为订单表添加积分相关字段
ALTER TABLE orders 
ADD COLUMN points_used INT DEFAULT 0 COMMENT '使用的积分数量' AFTER remark,
ADD COLUMN points_discount DECIMAL(10,2) DEFAULT 0 COMMENT '积分抵扣金额' AFTER points_used,
ADD COLUMN points_earned INT DEFAULT 0 COMMENT '订单获得的积分' AFTER points_discount;

-- 如果上面的语句报错，分开执行：
-- ALTER TABLE orders ADD COLUMN points_used INT DEFAULT 0 COMMENT '使用的积分数量' AFTER remark;
-- ALTER TABLE orders ADD COLUMN points_discount DECIMAL(10,2) DEFAULT 0 COMMENT '积分抵扣金额' AFTER points_used;
-- ALTER TABLE orders ADD COLUMN points_earned INT DEFAULT 0 COMMENT '订单获得的积分' AFTER points_discount;

-- 查看更新后的表结构
DESCRIBE users;
DESCRIBE orders;
DESCRIBE points_log;

SELECT '积分系统表结构创建完成！' AS '状态';
