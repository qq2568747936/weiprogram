-- 鸡蛋分享奖励系统数据库迁移脚本
-- 规则：分享商品给不同好友/群，好友点击后奖励1个鸡蛋，集满30个可发货

USE qyxgyl_miniapp;

-- 为用户表添加鸡蛋数量字段
ALTER TABLE users 
ADD COLUMN eggs INT DEFAULT 0 COMMENT '鸡蛋奖励数量' AFTER points;

-- 分享记录表
CREATE TABLE IF NOT EXISTS share_records (
  id INT PRIMARY KEY AUTO_INCREMENT,
  sharer_id INT NOT NULL COMMENT '分享者用户ID',
  product_id INT NOT NULL COMMENT '分享的商品ID',
  share_code VARCHAR(32) NOT NULL COMMENT '分享码（唯一标识本次分享）',
  click_user_id INT DEFAULT NULL COMMENT '点击者用户ID（微信用户）',
  click_openid VARCHAR(64) DEFAULT NULL COMMENT '点击者openid（未登录时记录）',
  click_from VARCHAR(32) DEFAULT NULL COMMENT '来源：friend-好友 group-群',
  group_id VARCHAR(64) DEFAULT NULL COMMENT '群ID（如果是群分享）',
  is_valid TINYINT DEFAULT 0 COMMENT '是否有效（去重后）：0-无效 1-有效',
  egg_granted TINYINT DEFAULT 0 COMMENT '是否已发放鸡蛋：0-未发放 1-已发放',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '分享时间',
  clicked_at TIMESTAMP NULL COMMENT '点击时间',
  INDEX idx_sharer_id (sharer_id),
  UNIQUE KEY uk_share_code (share_code),
  INDEX idx_product_id (product_id),
  INDEX idx_click_openid (click_openid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='分享记录表';

-- 防止同一用户对同一商品重复帮助（仅对有效点击去重）
-- 注意：使用单独的唯一索引表来处理NULL值问题
CREATE TABLE IF NOT EXISTS share_click_unique (
  id INT PRIMARY KEY AUTO_INCREMENT,
  sharer_id INT NOT NULL,
  click_openid VARCHAR(64) NOT NULL,
  product_id INT NOT NULL,
  share_record_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_share_click (sharer_id, click_openid, product_id),
  INDEX idx_share_record_id (share_record_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='分享点击去重表';

-- 鸡蛋奖励明细表
CREATE TABLE IF NOT EXISTS egg_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL COMMENT '用户ID',
  eggs INT NOT NULL COMMENT '鸡蛋变动数量（正数增加，负数减少）',
  type TINYINT NOT NULL COMMENT '类型：1-分享奖励 2-发货扣除 3-系统调整',
  share_record_id INT DEFAULT NULL COMMENT '关联分享记录ID',
  delivery_id INT DEFAULT NULL COMMENT '关联发货申请ID',
  balance INT NOT NULL COMMENT '变动后余额',
  remark VARCHAR(255) DEFAULT '' COMMENT '备注',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  INDEX idx_user_id (user_id),
  INDEX idx_type (type),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='鸡蛋奖励明细表';

-- 鸡蛋发货申请表
CREATE TABLE IF NOT EXISTS egg_deliveries (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL COMMENT '用户ID',
  eggs_used INT NOT NULL DEFAULT 30 COMMENT '使用的鸡蛋数量',
  receiver_name VARCHAR(50) NOT NULL COMMENT '收货人姓名',
  receiver_phone VARCHAR(20) NOT NULL COMMENT '收货人电话',
  receiver_address VARCHAR(255) NOT NULL COMMENT '收货地址',
  status TINYINT DEFAULT 0 COMMENT '状态：0-待发货 1-已发货 2-已完成 3-已取消',
  tracking_no VARCHAR(64) DEFAULT NULL COMMENT '快递单号',
  remark VARCHAR(255) DEFAULT '' COMMENT '备注',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '申请时间',
  shipped_at TIMESTAMP NULL COMMENT '发货时间',
  completed_at TIMESTAMP NULL COMMENT '完成时间',
  INDEX idx_user_id (user_id),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='鸡蛋发货申请表';

-- 查看表结构
DESCRIBE share_records;
DESCRIBE share_click_unique;
DESCRIBE egg_logs;
DESCRIBE egg_deliveries;

SELECT '鸡蛋分享奖励系统表结构创建完成！' AS '状态';
