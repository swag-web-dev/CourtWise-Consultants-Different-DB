const db = require('./db')

module.exports = async function initDb() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS content (
      id          SERIAL PRIMARY KEY,
      content_key VARCHAR(255) UNIQUE NOT NULL,
      value       TEXT,
      updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id            SERIAL PRIMARY KEY,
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
      id         SERIAL PRIMARY KEY,
      username   VARCHAR(100) NOT NULL,
      code       VARCHAR(10)  NOT NULL,
      expires_at TIMESTAMP    NOT NULL,
      created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS contact_submissions (
      id         SERIAL PRIMARY KEY,
      name       VARCHAR(255) NOT NULL,
      email      VARCHAR(255),
      phone      VARCHAR(50)  NOT NULL,
      service    VARCHAR(255),
      message    TEXT         NOT NULL,
      is_read    SMALLINT     NOT NULL DEFAULT 0,
      created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS cms_tags (
      id          SERIAL PRIMARY KEY,
      name        VARCHAR(100) NOT NULL,
      color       VARCHAR(7)   NOT NULL DEFAULT '#C78A35',
      hidden      SMALLINT     NOT NULL DEFAULT 0,
      deleted     SMALLINT     NOT NULL DEFAULT 0,
      created_by  VARCHAR(100) NOT NULL DEFAULT '',
      is_personal SMALLINT     NOT NULL DEFAULT 0,
      created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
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
      id           SERIAL PRIMARY KEY,
      username     VARCHAR(100) NOT NULL,
      device_token VARCHAR(128) NOT NULL,
      created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (username, device_token)
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS login_history (
      id         SERIAL PRIMARY KEY,
      username   VARCHAR(100) NOT NULL,
      ip         VARCHAR(64)  NOT NULL,
      country    VARCHAR(100) NOT NULL DEFAULT '',
      city       VARCHAR(100) NOT NULL DEFAULT '',
      created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  // Migrate: add missing columns to admin_users for older schema versions
  await db.query(`ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS username    VARCHAR(100) NOT NULL DEFAULT ''`)
  await db.query(`ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS role        VARCHAR(50)  NOT NULL DEFAULT 'admin'`)
  await db.query(`ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS permissions VARCHAR(255) NOT NULL DEFAULT ''`)
  await db.query(`UPDATE admin_users SET username = email WHERE username = ''`)

  // Ensure CourtWise account is super admin with the correct email
  await db.query(`
    UPDATE admin_users
    SET role = 'super', email = 'noreply@courtwiseconsultants.co.uk'
    WHERE username = 'CourtWise'
  `)
  // Demote any other super admins so only CourtWise holds that role
  await db.query(`
    UPDATE admin_users SET role = 'admin' WHERE role = 'super' AND username != 'CourtWise'
  `)
  await db.query(`
    DO $$ BEGIN
      ALTER TABLE admin_users ADD CONSTRAINT uq_admin_username UNIQUE (username);
    EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL;
    END $$
  `)

  // Migrate: rename email → username in otp_codes if old schema
  await db.query(`
    DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='otp_codes' AND column_name='email') THEN
        ALTER TABLE otp_codes RENAME COLUMN email TO username;
      END IF;
    END $$
  `)

  // Migrate: rename email → username in trusted_devices if old schema
  await db.query(`
    DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='trusted_devices' AND column_name='email') THEN
        ALTER TABLE trusted_devices RENAME COLUMN email TO username;
      END IF;
    END $$
  `)

  console.log('Database ready')
}
