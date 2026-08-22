const http  = require('http')
const https = require('https')
const url   = require('url')

const CLIENT_ID     = process.env.GOOGLE_CLIENT_ID
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET
const REDIRECT_URI  = 'http://localhost:3333/callback'
const SCOPE         = 'https://mail.google.com/'

const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
  client_id:     CLIENT_ID,
  redirect_uri:  REDIRECT_URI,
  response_type: 'code',
  scope:         SCOPE,
  access_type:   'offline',
  prompt:        'consent',
}).toString()

console.log('\n========================================')
console.log('Open this URL in your browser:')
console.log('\n' + authUrl + '\n')
console.log('Log in with westheathwalkies@gmail.com')
console.log('and click Allow when prompted.')
console.log('========================================\n')

const server = http.createServer((req, res) => {
  const code = url.parse(req.url, true).query.code
  if (!code) { res.end('No code found.'); return }

  const body = new URLSearchParams({
    code,
    client_id:     CLIENT_ID,
    client_secret: CLIENT_SECRET,
    redirect_uri:  REDIRECT_URI,
    grant_type:    'authorization_code',
  }).toString()

  const opts = {
    hostname: 'oauth2.googleapis.com',
    port: 443, path: '/token', method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) },
  }

  https.request(opts, r => {
    let data = ''
    r.on('data', c => data += c)
    r.on('end', () => {
      const tokens = JSON.parse(data)
      if (tokens.refresh_token) {
        console.log('✓ REFRESH TOKEN:\n')
        console.log(tokens.refresh_token)
        console.log('\nCopy that value — paste it back in the chat.')
        res.end('<h2 style="font-family:sans-serif">✓ Success! Check the terminal for your refresh token. You can close this tab.</h2>')
      } else {
        console.error('No refresh token received:', tokens)
        res.end('<h2>Error — check terminal</h2>')
      }
      server.close()
    })
  }).end(body)
})

server.listen(3333, () => console.log('Waiting for Google callback on http://localhost:3333 ...\n'))
