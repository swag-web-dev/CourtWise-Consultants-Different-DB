import React, { useState, useRef, useEffect } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import logoImg from '../../assets/logo_transparent.png'

type Step = 'credentials' | 'otp'

export default function AdminLogin() {
  const [step,       setStep]       = useState<Step>('credentials')
  const [username,   setUsername]   = useState('')
  const [password,   setPassword]   = useState('')
  const [otp,        setOtp]        = useState('')
  const [otpHint,    setOtpHint]    = useState('')
  const [error,      setError]      = useState('')
  const [loading,    setLoading]    = useState(false)
  const [resendMsg,  setResendMsg]  = useState('')
  const [resendCool, setResendCool] = useState(false)
  const otpRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (step === 'otp') otpRef.current?.focus()
  }, [step])

  async function handleCredentials(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res  = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, deviceToken: localStorage.getItem(`cw_device_token_${username}`) || '' }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Login failed'); return }

      if (data.step === 'otp') {
        setOtpHint(data.message || 'A verification code has been sent to your email.')
        setStep('otp')
      } else {
        storeAndRedirect(data)
      }
    } catch {
      setError('Could not connect to server')
    } finally {
      setLoading(false)
    }
  }

  async function handleOtp(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res  = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, otp: otp.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Invalid code'); return }
      storeAndRedirect(data)
    } catch {
      setError('Could not connect to server')
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    if (resendCool) return
    setResendMsg(''); setError('')
    setResendCool(true)
    setTimeout(() => setResendCool(false), 60000)
    try {
      const res  = await fetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Could not resend code'); setResendCool(false); return }
      setResendMsg('New code sent — check your email.')
    } catch {
      setError('Could not connect to server')
      setResendCool(false)
    }
  }

  function storeAndRedirect(data: Record<string, string>) {
    localStorage.setItem('cw_admin_token',    data.token)
    localStorage.setItem('cw_admin_name',     data.name)
    localStorage.setItem('cw_admin_username', data.username)
    localStorage.setItem('cw_admin_email',    data.email || '')
    localStorage.setItem('cw_admin_role',        data.role || '')
    localStorage.setItem('cw_admin_permissions', data.permissions || '')
    if (data.deviceToken && data.username) localStorage.setItem(`cw_device_token_${data.username}`, data.deviceToken)
    navigate('/admin/dashboard')
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f4f1ec' }}>
      <div style={{ background: '#fff', borderRadius: 8, boxShadow: '0 4px 32px rgba(0,0,0,0.10)', padding: '2.5rem 2.25rem', width: '100%', maxWidth: 400 }}>

        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', flexShrink: 0, background: '#f2e8d8', overflow: 'hidden', border: '2px solid rgba(199,138,53,0.4)' }}>
            <img src={logoImg} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </div>
          <div>
            <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '1.1rem' }}>
              <span style={{ color: '#063E2D' }}>Court</span>
              <span style={{ color: '#C78A35' }}>Wise</span>
            </div>
            <div style={{ fontSize: '0.65rem', letterSpacing: '0.18em', color: '#888', textTransform: 'uppercase' }}>Admin Panel</div>
          </div>
        </div>

        {/* ── STEP 1: Email + Password ── */}
        {step === 'credentials' && (
          <>
            <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '1.35rem', color: '#063E2D', marginBottom: '1.5rem', fontWeight: 700 }}>Sign in</h1>
            <form onSubmit={handleCredentials} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <span style={labelStyle}>USERNAME</span>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)} required autoComplete="username" style={inputStyle} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <span style={labelStyle}>PASSWORD</span>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" style={inputStyle} />
              </label>
              {error && <p style={errorStyle}>{error}</p>}
              <button type="submit" disabled={loading} style={submitBtnStyle(loading)}>
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </>
        )}

        {/* ── STEP 2: OTP Verification ── */}
        {step === 'otp' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1.25rem' }}>
              <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'rgba(6,62,45,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#063E2D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              </div>
              <div>
                <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '1.15rem', color: '#063E2D', margin: 0, fontWeight: 700 }}>Check your email</h1>
                <p style={{ fontSize: '0.78rem', color: '#888', margin: 0, marginTop: 2 }}>{otpHint}</p>
              </div>
            </div>

            <form onSubmit={handleOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <span style={labelStyle}>VERIFICATION CODE</span>
                <input
                  ref={otpRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit code"
                  required
                  style={{ ...inputStyle, fontSize: '1.35rem', letterSpacing: '0.3em', textAlign: 'center', fontFamily: 'monospace' }}
                />
              </label>

              {error && <p style={errorStyle}>{error}</p>}
              {resendMsg && <p style={{ fontSize: '0.82rem', color: '#063E2D', background: 'rgba(6,62,45,0.06)', padding: '0.55rem 0.85rem', borderRadius: 4, margin: 0 }}>{resendMsg}</p>}

              <button type="submit" disabled={loading || otp.length < 6} style={submitBtnStyle(loading || otp.length < 6)}>
                {loading ? 'Verifying…' : 'Verify'}
              </button>
            </form>

            <div style={{ marginTop: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <button onClick={() => { setStep('credentials'); setOtp(''); setError(''); setResendMsg('') }}
                style={{ background: 'none', border: 'none', color: '#888', fontSize: '0.78rem', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>
                ← Back
              </button>
              <button onClick={handleResend} disabled={resendCool}
                style={{ background: 'none', border: 'none', color: resendCool ? '#ccc' : '#063E2D', fontSize: '0.78rem', cursor: resendCool ? 'default' : 'pointer', padding: 0, textDecoration: resendCool ? 'none' : 'underline' }}>
                {resendCool ? 'Code sent (wait 60s)' : 'Resend code'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

const labelStyle: React.CSSProperties = {
  fontSize: '0.75rem', fontWeight: 600, color: '#444', letterSpacing: '0.05em',
}
const inputStyle: React.CSSProperties = {
  padding: '0.65rem 0.85rem', border: '1px solid #d0ccc6', borderRadius: 5,
  fontSize: '0.9rem', outline: 'none', width: '100%', boxSizing: 'border-box', color: '#1a1a1a',
}
const errorStyle: React.CSSProperties = {
  fontSize: '0.82rem', color: '#A9340B', background: '#fef2f0',
  padding: '0.6rem 0.85rem', borderRadius: 4, margin: 0,
}
const submitBtnStyle = (disabled: boolean): React.CSSProperties => ({
  marginTop: '0.5rem', padding: '0.85rem',
  background: disabled ? '#888' : '#063E2D',
  color: '#fff', border: 'none', borderRadius: 5,
  fontSize: '0.875rem', fontWeight: 700, letterSpacing: '0.06em',
  cursor: disabled ? 'not-allowed' : 'pointer', textTransform: 'uppercase',
})
