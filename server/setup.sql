-- PostgreSQL setup — run once against your database
-- psql $DATABASE_URL -f setup.sql

-- ── Content key/value store ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS content (
  id          SERIAL PRIMARY KEY,
  content_key VARCHAR(255) UNIQUE NOT NULL,
  value       TEXT,
  updated_at  TIMESTAMP DEFAULT NOW()
);

-- ── Admin users ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS admin_users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name          VARCHAR(255),
  role          ENUM('super','admin') NOT NULL DEFAULT 'admin',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ── Default admin account  (password: Admin1234!)  ───────────────────────────
-- IMPORTANT: Change this password immediately after first login.
INSERT IGNORE INTO admin_users (email, password_hash, name, role) VALUES (
  'admin@courtwiseconsultants.co.uk',
  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.',
  'Admin',
  'super'
);
-- The hash above is bcrypt of "Admin1234!" — replace it with your own.
-- To generate a new hash: node -e "const b=require('bcryptjs');b.hash('YourPassword',10).then(console.log)"

-- ── 2FA OTP codes (super admin only) ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_codes (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(255) NOT NULL,
  code       CHAR(6) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_email (email)
);
