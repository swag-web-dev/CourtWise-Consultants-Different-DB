require('dotenv').config()
const db = require('./db')
db.query('SELECT id, username, email, name, role FROM admin_users').then(([rows]) => {
  console.table(rows)
  process.exit(0)
}).catch(e => { console.error(e.message); process.exit(1) })
