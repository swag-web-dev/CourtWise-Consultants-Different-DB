require('dotenv').config()
const nodemailer = require('nodemailer')

const gmailUser = process.env.GMAIL_USER
const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '')
const to = process.argv[2] || gmailUser

console.log('Sending test email...')
console.log('  FROM:', gmailUser)
console.log('  TO:  ', to)

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: { user: gmailUser, pass: gmailPass },
})

transporter.sendMail({
  from: `"CourtWise Admin" <${gmailUser}>`,
  to,
  subject: 'CourtWise — test email',
  text: 'If you received this, email delivery is working correctly.',
}).then(info => {
  console.log('Sent! Message ID:', info.messageId)
  process.exit(0)
}).catch(e => {
  console.error('FAILED:', e.message)
  process.exit(1)
})
