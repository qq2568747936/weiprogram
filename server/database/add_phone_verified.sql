-- 手机号验证功能数据库迁移脚本
-- 执行方式：在宝塔面板的 phpMyAdmin 中执行，或使用命令行
-- mysql -u 用户名 -p 数据库名 < add_phone_verified.sql

-- 为用户表添加手机号验证状态字段
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS phone_verified TINYINT DEFAULT 0 COMMENT '手机号是否已验证：0-未验证 1-已验证' AFTER phone;

-- 添加最后登录时间字段
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP NULL COMMENT '最后登录时间' AFTER updated_at;

-- 更新已有手机号的用户为已验证状态
UPDATE users SET phone_verified = 1 WHERE phone IS NOT NULL AND phone != '';

-- 查看更新后的表结构
DESCRIBE users;

SELECT '手机号验证字段添加完成！' AS '状态';
