const db = require('./db')

module.exports = async function initDb() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS content (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      content_key VARCHAR(255) UNIQUE NOT NULL,
      value       TEXT,
      updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id            INT AUTO_INCREMENT PRIMARY KEY,
      username      VARCHAR(100) UNIQUE NOT NULL,
      email         VARCHAR(255),
      password_hash VARCHAR(255) NOT NULL,
      name          VARCHAR(255),
      role          VARCHAR(50)  NOT NULL DEFAULT 'admin',
      permissions   VARCHAR(255) NOT NULL DEFAULT '',
      created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS otp_codes (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      username   VARCHAR(100) NOT NULL,
      code       VARCHAR(10)  NOT NULL,
      expires_at TIMESTAMP    NOT NULL,
      created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS contact_submissions (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      name       VARCHAR(255) NOT NULL,
      email      VARCHAR(255),
      phone      VARCHAR(50)  NOT NULL,
      service    VARCHAR(255),
      message    TEXT         NOT NULL,
      is_read    TINYINT      NOT NULL DEFAULT 0,
      created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS cms_tags (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      name       VARCHAR(100) NOT NULL,
      color      VARCHAR(7)   NOT NULL DEFAULT '#C78A35',
      hidden     TINYINT      NOT NULL DEFAULT 0,
      deleted    TINYINT      NOT NULL DEFAULT 0,
      created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS submission_tags (
      submission_id INT NOT NULL,
      tag_id        INT NOT NULL,
      PRIMARY KEY (submission_id, tag_id),
      FOREIGN KEY (submission_id) REFERENCES contact_submissions(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id)        REFERENCES cms_tags(id)            ON DELETE CASCADE
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS trusted_devices (
      id           INT AUTO_INCREMENT PRIMARY KEY,
      username     VARCHAR(100) NOT NULL,
      device_token VARCHAR(128) NOT NULL,
      created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_device (username, device_token)
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS login_history (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      username   VARCHAR(100) NOT NULL,
      ip         VARCHAR(64)  NOT NULL,
      country    VARCHAR(100) NOT NULL DEFAULT '',
      city       VARCHAR(100) NOT NULL DEFAULT '',
      created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  console.log('Database ready')
}
