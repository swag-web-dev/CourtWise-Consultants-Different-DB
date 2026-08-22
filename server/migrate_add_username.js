require('dotenv').config()
const db = require('./db')

async function columnExists(table, col) {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS n FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, col]
  )
  return rows[0].n > 0
}

async function run() {
  // 1. Add username column to admin_users
  if (!(await columnExists('admin_users', 'username'))) {
    await db.query(`ALTER TABLE admin_users ADD COLUMN username VARCHAR(255) NOT NULL DEFAULT ''`)
    console.log('Added username column to admin_users')
  }

  // 2. Copy email → username for rows where username is still blank
  await db.query(`UPDATE admin_users SET username = email WHERE username = ''`)
  console.log('Populated username from email values')

  // 3. Unique index on username
  const [idx] = await db.query(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin_users' AND INDEX_NAME = 'uq_username'`
  )
  if (idx.length === 0) {
    try { await db.query(`ALTER TABLE admin_users ADD UNIQUE KEY uq_username (username)`) }
    catch (e) { if (!e.message.includes('Duplicate key name')) throw e }
    console.log('Added unique index on username')
  }

  // 4. Set super admin contact email (their old email value was their username, not a real email)
  const gmailUser = process.env.GMAIL_USER
  if (gmailUser) {
    const [r] = await db.query(
      `SELECT email FROM admin_users WHERE username = 'CourtWise'`
    )
    if (r.length > 0 && (r[0].email === 'CourtWise' || r[0].email === '')) {
      await db.query(`UPDATE admin_users SET email = ? WHERE username = 'CourtWise'`, [gmailUser])
      console.log('Set super admin contact email:', gmailUser)
    }
  }

  // 5. Rename email → username in trusted_ips
  if (await columnExists('trusted_ips', 'email')) {
    await db.query(`ALTER TABLE trusted_ips RENAME COLUMN email TO username`)
    console.log('Renamed email → username in trusted_ips')
  }

  // 6. Rename email → username in otp_codes
  if (await columnExists('otp_codes', 'email')) {
    await db.query(`ALTER TABLE otp_codes RENAME COLUMN email TO username`)
    console.log('Renamed email → username in otp_codes')
  }

  console.log('\nMigration complete!')
  process.exit(0)
}

run().catch(e => { console.error('Migration error:', e.message); process.exit(1) })
