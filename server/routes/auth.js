const router      = require('express').Router()
const bcrypt      = require('bcryptjs')
const crypto      = require('crypto')
const http        = require('http')
const jwt         = require('jsonwebtoken')
const nodemailer  = require('nodemailer')
const db          = require('../db')
const requireAuth = require('../middleware/auth')

// Auto-create tables
db.query(`
  CREATE TABLE IF NOT EXISTS trusted_devices (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    username     VARCHAR(100) NOT NULL,
    device_token VARCHAR(128) NOT NULL,
    created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_device (username, device_token)
  )
`).catch(err => console.error('trusted_devices init:', err))

db.query(`
  CREATE TABLE IF NOT EXISTS login_history (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    username   VARCHAR(100) NOT NULL,
    ip         VARCHAR(64)  NOT NULL,
    country    VARCHAR(100) NOT NULL DEFAULT '',
    city       VARCHAR(100) NOT NULL DEFAULT '',
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`).catch(err => console.error('login_history init:', err))

function requireSuper(req, res, next) {
  if (req.admin?.role !== 'super') return res.status(403).json({ error: 'Forbidden' })
  next()
}

function requireAccountsAccess(req, res, next) {
  const isSuper = req.admin?.role === 'super'
  const hasAccountsPerm = (req.admin?.permissions || '').split(',').includes('accounts')
  if (!isSuper && !hasAccountsPerm) return res.status(403).json({ error: 'Forbidden' })
  next()
}

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

function generateDeviceToken() {
  return crypto.randomBytes(64).toString('hex')
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (forwarded) return forwarded.split(',')[0].trim()
  return req.socket?.remoteAddress || req.ip || 'unknown'
}

function httpGet(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 4000 }, (res) => {
      let data = ''
      res.on('data', chunk => { data += chunk })
      res.on('end', () => resolve(data.trim()))
    })
    req.on('error', () => resolve(''))
    req.on('timeout', () => { req.destroy(); resolve('') })
  })
}

function isPrivateIp(ip) {
  return !ip || ip === '::1' || ip === '127.0.0.1' || ip === 'unknown'
    || ip.startsWith('192.168.') || ip.startsWith('10.')
    || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
}

async function lookupGeo(ip) {
  let clean = (ip || '').startsWith('::ffff:') ? ip.slice(7) : (ip || '')

  // For local/private IPs, use the machine's actual public IP
  if (isPrivateIp(clean)) {
    clean = await httpGet('http://api.ipify.org')
    if (!clean) return { country: '', city: '' }
  }

  try {
    const raw = await httpGet(`http://ip-api.com/json/${clean}?fields=status,country,city`)
    const p = JSON.parse(raw)
    return p.status === 'success' ? { country: p.country || '', city: p.city || '' } : { country: '', city: '' }
  } catch { return { country: '', city: '' } }
}

async function recordLogin(username, ip) {
  try {
    const geo = await lookupGeo(ip)
    await db.query(
      'INSERT INTO login_history (username, ip, country, city) VALUES (?, ?, ?, ?)',
      [username, ip, geo.country, geo.city]
    )
  } catch (err) { console.error('recordLogin:', err.message) }
}

async function sendOtpEmail(code, toEmail) {
  console.log(`\n[2FA] OTP code for ${toEmail || 'admin'}: ${code}\n`)

  if (!process.env.SMTP_USER) return

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.titan.email',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: parseInt(process.env.SMTP_PORT || '587') === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })

  const html = `
      <div style="font-family: Georgia, serif; max-width: 420px; margin: 0 auto; padding: 2rem; background: #fff; border: 1px solid #e5e0d8; border-radius: 8px;">
        <div style="font-weight: 700; font-size: 1.3rem; margin-bottom: 1.5rem;">
          <span style="color: #063E2D;">Court</span><span style="color: #C78A35;">Wise</span>
        </div>
        <h2 style="color: #1a1a1a; font-size: 1rem; margin: 0 0 0.75rem;">Admin Login — New Device Detected</h2>
        <p style="color: #555; font-size: 0.9rem; line-height: 1.6; margin: 0 0 1.5rem;">
          A sign-in attempt was made from an unrecognised IP address. Use the code below to verify and trust this device.
        </p>
        <div style="background: #f5f2ee; border: 1px solid #e0dbd3; border-radius: 6px; padding: 1.25rem; text-align: center; margin-bottom: 1.5rem;">
          <div style="font-size: 2.4rem; font-weight: 700; letter-spacing: 0.35em; color: #063E2D; font-family: monospace;">${code}</div>
        </div>
        <p style="color: #888; font-size: 0.82rem; margin: 0 0 0.5rem;">Expires in <strong>10 minutes</strong>. Single use only.</p>
        <p style="color: #bbb; font-size: 0.78rem; margin: 0;">If you did not attempt to log in, change your password immediately.</p>
      </div>
    `

  await transporter.sendMail({
    from: `"CourtWise" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject: 'CourtWise Admin — your verification code',
    html,
  })
  console.log(`[2FA] Email sent to ${toEmail}`)
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password, deviceToken } = req.body
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' })

  try {
    const [rows] = await db.query('SELECT * FROM admin_users WHERE username = ?', [username])
    const user = rows[0]
    if (!user) return res.status(401).json({ error: 'Invalid credentials' })

    const match = await bcrypt.compare(password, user.password_hash)
    if (!match) return res.status(401).json({ error: 'Invalid credentials' })

    const clientIp = getClientIp(req)

    // Trusted device check (device token stored in browser)
    if (deviceToken) {
      const [trusted] = await db.query(
        'SELECT id FROM trusted_devices WHERE username = ? AND device_token = ?',
        [user.username, String(deviceToken)]
      )
      if (trusted.length > 0) {
        const token = jwt.sign(
          { id: user.id, username: user.username, email: user.email, name: user.name, role: user.role, permissions: user.permissions },
          process.env.JWT_SECRET,
          { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
        )
        recordLogin(user.username, clientIp)
        return res.json({ token, name: user.name, username: user.username, email: user.email, role: user.role, permissions: user.permissions })
      }
    }

    // Unknown/new device — require 2FA
    const code = generateOtp()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
    await db.query('DELETE FROM otp_codes WHERE username = ?', [user.username])
    await db.query('INSERT INTO otp_codes (username, code, expires_at) VALUES (?, ?, ?)', [user.username, code, expiresAt])

    try {
      await sendOtpEmail(code, user.email || process.env.GMAIL_USER)
    } catch (mailErr) {
      console.error('2FA email error:', mailErr.message)
      return res.status(500).json({ error: `Could not send verification email: ${mailErr.message}` })
    }

    const dest = user.email || process.env.GMAIL_USER || 'your configured email'
    return res.json({ step: 'otp', message: `Verification code sent to ${dest}` })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res) => {
  const { username, otp } = req.body
  if (!username || !otp) return res.status(400).json({ error: 'Username and code required' })

  try {
    const [rows] = await db.query(
      'SELECT * FROM otp_codes WHERE username = ? AND code = ? AND expires_at > NOW()',
      [username, String(otp).trim()]
    )
    if (!rows[0]) return res.status(401).json({ error: 'Invalid or expired code' })

    await db.query('DELETE FROM otp_codes WHERE id = ?', [rows[0].id])

    const [users] = await db.query('SELECT * FROM admin_users WHERE username = ?', [username])
    const user = users[0]
    if (!user) return res.status(401).json({ error: 'Account not found' })

    // Trust this device for future logins
    const clientIp = getClientIp(req)
    const newDeviceToken = generateDeviceToken()
    await db.query(
      'INSERT INTO trusted_devices (username, device_token) VALUES (?, ?)',
      [username, newDeviceToken]
    )
    recordLogin(user.username, clientIp)

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email, name: user.name, role: user.role, permissions: user.permissions },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    )
    res.json({ token, name: user.name, username: user.username, email: user.email, role: user.role, permissions: user.permissions, deviceToken: newDeviceToken })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// POST /api/auth/resend-otp
router.post('/resend-otp', async (req, res) => {
  const { username } = req.body
  if (!username) return res.status(400).json({ error: 'Username required' })

  try {
    const [users] = await db.query('SELECT * FROM admin_users WHERE username = ?', [username])
    if (!users[0]) return res.status(404).json({ error: 'Account not found' })

    const [recent] = await db.query(
      'SELECT created_at FROM otp_codes WHERE username = ? AND created_at > DATE_SUB(NOW(), INTERVAL 60 SECOND)',
      [username]
    )
    if (recent.length > 0) return res.status(429).json({ error: 'Please wait before requesting a new code' })

    const user = users[0]
    const code = generateOtp()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
    await db.query('DELETE FROM otp_codes WHERE username = ?', [username])
    await db.query('INSERT INTO otp_codes (username, code, expires_at) VALUES (?, ?, ?)', [username, code, expiresAt])

    try {
      await sendOtpEmail(code, user.email || process.env.GMAIL_USER)
    } catch (mailErr) {
      return res.status(500).json({ error: `Could not send email: ${mailErr.message}` })
    }
    res.json({ message: 'New code sent' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// POST /api/auth/verify
router.post('/verify', requireAuth, (req, res) => {
  res.json({ valid: true, admin: req.admin })
})

// POST /api/auth/verify-password
router.post('/verify-password', requireAuth, async (req, res) => {
  const { password } = req.body
  if (!password) return res.status(400).json({ error: 'Password required' })
  try {
    const [rows] = await db.query('SELECT password_hash FROM admin_users WHERE id = ?', [req.admin.id])
    if (!rows[0]) return res.status(401).json({ error: 'Account not found' })
    const match = await bcrypt.compare(password, rows[0].password_hash)
    if (!match) return res.status(401).json({ error: 'Incorrect password' })
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// GET /api/auth/users
router.get('/users', requireAuth, requireAccountsAccess, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, username, email, name, role, permissions, created_at FROM admin_users ORDER BY created_at ASC')
    res.json(rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// POST /api/auth/users
router.post('/users', requireAuth, requireAccountsAccess, async (req, res) => {
  const { username, email, password, name } = req.body
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' })
  if (!email) return res.status(400).json({ error: 'Email required — used to send 2FA codes' })
  try {
    const [existing] = await db.query('SELECT id FROM admin_users WHERE username = ?', [username.trim()])
    if (existing.length > 0) return res.status(409).json({ error: 'An account with that username already exists' })
    const hash = await bcrypt.hash(password, 10)
    const [result] = await db.query(
      'INSERT INTO admin_users (username, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?)',
      [username.trim(), email.trim(), hash, (name || '').trim(), 'admin']
    )
    res.json({ id: result.insertId, username: username.trim(), email: email.trim(), name: (name || '').trim(), role: 'admin', created_at: new Date().toISOString() })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// POST /api/auth/send-change-password-otp
router.post('/send-change-password-otp', requireAuth, requireAccountsAccess, async (req, res) => {
  try {
    const adminUsername = req.admin.username || req.admin.email
    const [users] = await db.query('SELECT email FROM admin_users WHERE id = ?', [req.admin.id])
    const contactEmail = users[0]?.email || process.env.GMAIL_USER

    const code = generateOtp()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
    await db.query('DELETE FROM otp_codes WHERE username = ?', [adminUsername])
    await db.query('INSERT INTO otp_codes (username, code, expires_at) VALUES (?, ?, ?)', [adminUsername, code, expiresAt])
    try {
      await sendOtpEmail(code, contactEmail)
    } catch (mailErr) {
      return res.status(500).json({ error: `Could not send verification email: ${mailErr.message}` })
    }
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// PATCH /api/auth/users/:id/password  (requires OTP)
router.patch('/users/:id/password', requireAuth, requireAccountsAccess, async (req, res) => {
  const id = parseInt(req.params.id)
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' })
  const { password, otp } = req.body
  if (!password) return res.status(400).json({ error: 'Password required' })
  if (!otp) return res.status(400).json({ error: 'Verification code required' })
  try {
    const adminUsername = req.admin.username || req.admin.email
    const [otpRows] = await db.query(
      'SELECT id FROM otp_codes WHERE username = ? AND code = ? AND expires_at > NOW()',
      [adminUsername, String(otp).trim()]
    )
    if (!otpRows[0]) return res.status(401).json({ error: 'Invalid or expired verification code' })
    await db.query('DELETE FROM otp_codes WHERE id = ?', [otpRows[0].id])

    const [rows] = await db.query('SELECT id FROM admin_users WHERE id = ?', [id])
    if (!rows[0]) return res.status(404).json({ error: 'Account not found' })
    const hash = await bcrypt.hash(password, 10)
    await db.query('UPDATE admin_users SET password_hash = ? WHERE id = ?', [hash, id])
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// DELETE /api/auth/users/:id
router.delete('/users/:id', requireAuth, requireAccountsAccess, async (req, res) => {
  const id = parseInt(req.params.id)
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' })
  if (id === req.admin.id) return res.status(400).json({ error: 'Cannot delete your own account' })
  try {
    const [rows] = await db.query('SELECT role FROM admin_users WHERE id = ?', [id])
    if (!rows[0]) return res.status(404).json({ error: 'Account not found' })
    if (rows[0].role === 'super') return res.status(400).json({ error: 'Cannot delete the super admin account' })
    await db.query('DELETE FROM admin_users WHERE id = ?', [id])
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// PATCH /api/auth/users/:id/permissions
router.patch('/users/:id/permissions', requireAuth, requireAccountsAccess, async (req, res) => {
  const id = parseInt(req.params.id)
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' })
  const { permissions } = req.body
  if (!Array.isArray(permissions)) return res.status(400).json({ error: 'permissions must be an array' })
  const isSuper = req.admin?.role === 'super'
  const allowed = isSuper ? ['forms', 'page_editor', 'accounts'] : ['forms', 'page_editor']
  const filtered = permissions.filter(p => allowed.includes(p))
  try {
    const [rows] = await db.query('SELECT role FROM admin_users WHERE id = ?', [id])
    if (!rows[0]) return res.status(404).json({ error: 'Account not found' })
    if (rows[0].role === 'super') return res.status(400).json({ error: 'Cannot change super admin permissions' })
    if (req.admin?.role !== 'super' && req.admin?.id === id) {
      return res.status(403).json({ error: 'Cannot modify your own permissions' })
    }
    await db.query('UPDATE admin_users SET permissions = ? WHERE id = ?', [filtered.join(','), id])
    res.json({ ok: true, permissions: filtered.join(',') })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// POST /api/auth/send-profile-otp — send OTP to current email before changing it
router.post('/send-profile-otp', requireAuth, requireSuper, async (req, res) => {
  try {
    const [users] = await db.query('SELECT email FROM admin_users WHERE id = ?', [req.admin.id])
    const currentEmail = users[0]?.email || process.env.GMAIL_USER
    const code = generateOtp()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
    await db.query('DELETE FROM otp_codes WHERE username = ?', [req.admin.username])
    await db.query('INSERT INTO otp_codes (username, code, expires_at) VALUES (?, ?, ?)', [req.admin.username, code, expiresAt])
    try {
      await sendOtpEmail(code, currentEmail)
    } catch (mailErr) {
      return res.status(500).json({ error: `Could not send verification email: ${mailErr.message}` })
    }
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// PATCH /api/auth/profile — update own name/email/username
router.patch('/profile', requireAuth, requireSuper, async (req, res) => {
  const { name, email, username, otp } = req.body
  if (!name?.trim() || !email?.trim() || !username?.trim())
    return res.status(400).json({ error: 'Name, email and username are required' })
  try {
    const [currentUser] = await db.query('SELECT email FROM admin_users WHERE id = ?', [req.admin.id])
    const emailChanging = currentUser[0]?.email !== email.trim()

    if (emailChanging) {
      if (!otp) return res.status(400).json({ error: 'Verification code required to change email' })
      const [otpRows] = await db.query(
        'SELECT id FROM otp_codes WHERE username = ? AND code = ? AND expires_at > NOW()',
        [req.admin.username, String(otp).trim()]
      )
      if (!otpRows[0]) return res.status(401).json({ error: 'Invalid or expired verification code' })
      await db.query('DELETE FROM otp_codes WHERE id = ?', [otpRows[0].id])
    }

    const [existing] = await db.query(
      'SELECT id FROM admin_users WHERE username = ? AND id != ?',
      [username.trim(), req.admin.id]
    )
    if (existing.length > 0) return res.status(409).json({ error: 'Username already taken' })
    await db.query(
      'UPDATE admin_users SET name = ?, email = ?, username = ? WHERE id = ?',
      [name.trim(), email.trim(), username.trim(), req.admin.id]
    )
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// PATCH /api/auth/users/:id/profile — super admin only, update non-super account name/email/username
router.patch('/users/:id/profile', requireAuth, requireSuper, async (req, res) => {
  const id = parseInt(req.params.id)
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' })
  const { name, email, username } = req.body
  if (!name?.trim() || !email?.trim() || !username?.trim())
    return res.status(400).json({ error: 'Name, email and username are required' })
  try {
    const [rows] = await db.query('SELECT id, role FROM admin_users WHERE id = ?', [id])
    if (!rows[0]) return res.status(404).json({ error: 'Account not found' })
    if (rows[0].role === 'super') return res.status(403).json({ error: 'Cannot edit a super admin account' })
    const [existing] = await db.query('SELECT id FROM admin_users WHERE username = ? AND id != ?', [username.trim(), id])
    if (existing.length > 0) return res.status(409).json({ error: 'Username already taken' })
    const [emailConflict] = await db.query('SELECT id FROM admin_users WHERE email = ? AND id != ?', [email.trim(), id])
    if (emailConflict.length > 0) return res.status(409).json({ error: 'Email already in use' })
    await db.query('UPDATE admin_users SET name = ?, email = ?, username = ? WHERE id = ?', [name.trim(), email.trim(), username.trim(), id])
    res.json({ ok: true, name: name.trim(), email: email.trim(), username: username.trim() })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

// GET /api/auth/login-history — super admin only
router.get('/login-history', requireAuth, requireSuper, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT username, ip, country, city, created_at FROM login_history ORDER BY created_at DESC LIMIT 300'
    )
    res.json(rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
})

module.exports = router
