-- Run this against your existing database to add the role column
-- mysql -u root -p courtwise_cms < migrate_add_role.sql

USE courtwise_cms;

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS role ENUM('super','admin') NOT NULL DEFAULT 'admin';

-- Mark the original admin account as super admin
UPDATE admin_users
SET role = 'super'
WHERE email = 'admin@courtwiseconsultants.co.uk';
