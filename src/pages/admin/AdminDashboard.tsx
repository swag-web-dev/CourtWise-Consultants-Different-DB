import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { SERVICES } from '../../data/services'
import logoSq from '../../assets/logo.jpg'

type Tag = { id: number; name: string; color: string; hidden: number; deleted?: number; created_by: string; is_personal: number }
type Submission = {
  id: number; name: string; email: string | null; phone: string
  service: string | null; message: string; is_read: number
  created_at: string; tags: Tag[]
}
type AdminAccount = { id: number; username: string; email: string; name: string; role: string; permissions: string; created_at: string }
type LoginEntry  = { username: string; ip: string; country: string; city: string; created_at: string }
type ActiveMode = 'forms' | 'page' | 'accounts' | 'footer' | 'login-activity' | 'settings' | null

const HOME_SECTIONS = [
  { id: 'home-top',      label: 'Home',     url: '/'          },
  { id: 'home-services', label: 'Services', url: '/#services' },
  { id: 'home-about',    label: 'About Us', url: '/#about'    },
  { id: 'home-fees',     label: 'Fees',     url: '/#fees'     },
  { id: 'home-why-us',   label: 'Why Us',   url: '/#why-us'   },
  { id: 'home-contact',  label: 'Contact',  url: '/#contact'  },
]
const SERVICE_PAGES = SERVICES.map(svc => ({
  id: `service-${svc.slug}`,
  label: svc.title.length > 32 ? svc.title.slice(0, 30) + '…' : svc.title,
  url: `/services/${svc.slug}`,
}))
const TAG_COLORS = ['#C78A35','#063E2D','#B84A28','#2563eb','#7c3aed','#db2777','#0891b2','#65a30d']

function buildIframeUrl(url: string) {
  const origin = window.location.origin
  const hi = url.indexOf('#')
  return hi !== -1
    ? `${origin}${url.slice(0, hi)}?admin=true${url.slice(hi)}`
    : `${origin}${url}?admin=true`
}
function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

/* ── Icons ── */
const EditIcon    = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
const HomeIcon    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
const FileIcon    = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
const InboxIcon   = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>
const ExternalIcon= () => <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
const LogoutIcon  = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
    style={{ transition: 'transform 0.2s', transform: open ? 'rotate(0deg)' : 'rotate(-90deg)', flexShrink: 0, display: 'block' }}>
    <polyline points="6 9 12 15 18 9"/>
  </svg>
)
const UsersIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>

export default function AdminDashboard() {
  const navigate  = useNavigate()
  const token     = localStorage.getItem('cw_admin_token') || ''
  const adminName     = localStorage.getItem('cw_admin_name')     || 'Admin'
  const adminUsername = localStorage.getItem('cw_admin_username') || ''
  const adminRole        = localStorage.getItem('cw_admin_role')        || ''
  const adminPermsRaw    = localStorage.getItem('cw_admin_permissions') || ''
  const adminPerms       = adminRole === 'super' ? ['forms', 'page_editor', 'accounts'] : adminPermsRaw.split(',').filter(Boolean)
  const canForms         = adminPerms.includes('forms')
  const canPageEditor    = adminPerms.includes('page_editor')
  const canAccounts      = adminPerms.includes('accounts')
  const isSuperAdmin     = adminRole === 'super'
  const isTagAdmin       = isSuperAdmin || ['forms', 'page_editor', 'accounts'].every(p => adminPerms.includes(p))
  const initials  = adminName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()

  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('cw_dark_mode') === '1')
  function toggleDark() { setDarkMode(d => { const n = !d; localStorage.setItem('cw_dark_mode', n ? '1' : '0'); return n }) }
  const [drawerOpen, setDrawerOpen] = useState(false)

  const [activeMode,     setActiveMode]     = useState<ActiveMode>(null)
  const [formsOpen,      setFormsOpen]      = useState(false)
  const [pageEditorOpen, setPageEditorOpen] = useState(false)
  const [homeExpanded,   setHomeExpanded]   = useState(false)
  const [activeUrl,      setActiveUrl]      = useState<string | null>(null)
  const [activeLabel,    setActiveLabel]    = useState('')
  const [submissions,    setSubmissions]    = useState<Submission[]>([])
  const [tags,           setTags]           = useState<Tag[]>([])
  const [formsLoading,   setFormsLoading]   = useState(false)
  const [selectedSub,    setSelectedSub]    = useState<Submission | null>(null)
  const [openMenuId,     setOpenMenuId]     = useState<number | null>(null)
  const [showTagManager, setShowTagManager] = useState(false)
  const [managerPanel,   setManagerPanel]   = useState<'none' | 'create' | 'edit'>('none')
  const [editingTagId,   setEditingTagId]   = useState<number | null>(null)
  const [editName,       setEditName]       = useState('')
  const [editColor,      setEditColor]      = useState(TAG_COLORS[0])
  const [editHidden,      setEditHidden]      = useState(false)
  const [editIsPersonal,  setEditIsPersonal]  = useState(false)
  const [confirmDeleteTagId, setConfirmDeleteTagId] = useState<number | null>(null)
  const [filterTagId,    setFilterTagId]    = useState<number | 'unread' | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // Account management state
  const [accounts,           setAccounts]           = useState<AdminAccount[]>([])
  const [accountsLoading,    setAccountsLoading]    = useState(false)
  const [showCreateAccount,  setShowCreateAccount]  = useState(false)
  const [newAccName,         setNewAccName]         = useState('')
  const [newAccUsername,     setNewAccUsername]     = useState('')
  const [newAccEmail,        setNewAccEmail]        = useState('')
  const [newAccPass,         setNewAccPass]         = useState('')
  const [accFormError,       setAccFormError]       = useState('')
  const [accFormLoading,     setAccFormLoading]     = useState(false)
  const [confirmDeleteAccId, setConfirmDeleteAccId] = useState<number | null>(null)
  const [infoModalAcc,      setInfoModalAcc]      = useState<AdminAccount | null>(null)
  const [infoChangingPass,  setInfoChangingPass]  = useState(false)
  const [_infoOtpSending,   setInfoOtpSending]   = useState(false)
  const [infoOtpSent,      setInfoOtpSent]      = useState(false)
  const [infoOtpInput,     setInfoOtpInput]     = useState('')
  const [infoNewPass,      setInfoNewPass]      = useState('')
  const [infoPassLoading,  setInfoPassLoading]  = useState(false)
  const [infoPassError,    setInfoPassError]    = useState('')
  const [infoPassSuccess,  setInfoPassSuccess]  = useState(false)
  const [_permsSaving,      setPermsSaving]      = useState(false)
  const [infoEditName,     setInfoEditName]     = useState('')
  const [infoEditEmail,    setInfoEditEmail]    = useState('')
  const [infoEditUsername, setInfoEditUsername] = useState('')
  const [infoEditSaving,   setInfoEditSaving]   = useState(false)
  const [infoEditError,    setInfoEditError]    = useState('')
  const [infoEditSaved,    setInfoEditSaved]    = useState(false)

  // Footer editor state
  const [footerFields, setFooterFields] = useState<Record<string,string>>({})
  const [footerSaving, setFooterSaving] = useState(false)
  const [footerSaved,  setFooterSaved]  = useState(false)

  // Login activity state
  const [loginHistory,        setLoginHistory]        = useState<LoginEntry[]>([])
  const [loginHistoryLoading, setLoginHistoryLoading] = useState(false)

  // Settings state (super admin profile)
  const [settingsName,           setSettingsName]           = useState('')
  const [settingsEmail,          setSettingsEmail]          = useState('')
  const [settingsUsername,       setSettingsUsername]       = useState('')
  const [settingsSaving,         setSettingsSaving]         = useState(false)
  const [settingsError,          setSettingsError]          = useState('')
  const [settingsSaved,          setSettingsSaved]          = useState(false)
  const [settingsProfileOtpNeeded,  setSettingsProfileOtpNeeded]  = useState(false)
  const [settingsProfileOtpInput,   setSettingsProfileOtpInput]   = useState('')
  const [settingsChangingPass,   setSettingsChangingPass]   = useState(false)
  const [settingsOtpSent,        setSettingsOtpSent]        = useState(false)
  const [settingsOtpInput,       setSettingsOtpInput]       = useState('')
  const [settingsNewPass,        setSettingsNewPass]        = useState('')
  const [settingsPassLoading,    setSettingsPassLoading]    = useState(false)
  const [settingsPassError,      setSettingsPassError]      = useState('')
  const [settingsPassSuccess,    setSettingsPassSuccess]    = useState(false)

  useEffect(() => {
    if (!token) { navigate('/admin'); return }
    fetch('/api/auth/verify', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
      .then(r => { if (!r.ok) { localStorage.clear(); navigate('/admin') } })
  }, [token, navigate])

  // Close submission menu on outside click
  useEffect(() => {
    if (openMenuId === null) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenuId(null)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [openMenuId])

  function loadForms() {
    setFormsLoading(true)
    Promise.all([
      fetch('/api/submissions', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
      fetch('/api/tags',        { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
    ]).then(([subs, tagList]) => {
      if (Array.isArray(subs))    setSubmissions(subs)
      if (Array.isArray(tagList)) setTags(tagList)
    }).finally(() => setFormsLoading(false))
  }

  function openForms() {
    const opening = !formsOpen
    setFormsOpen(opening)
    if (opening) { setActiveMode('forms'); setActiveUrl(null); setSelectedSub(null); setFilterTagId(null); loadForms() }
    else { setFilterTagId(null) }
  }

  function selectHome() { setActiveUrl('/'); setActiveLabel('Home'); setActiveMode('page'); setSelectedSub(null) }
  function selectSection(url: string, label: string) { setActiveUrl(url); setActiveLabel(`Home — ${label}`); setActiveMode('page'); setSelectedSub(null) }
  function selectService(url: string, label: string) { setActiveUrl(url); setActiveLabel(label); setActiveMode('page'); setSelectedSub(null) }

  function openAccounts() {
    setActiveMode('accounts')
    setActiveUrl(null)
    setSelectedSub(null)
    loadAccounts()
  }

  function openLoginActivity() {
    setActiveMode('login-activity')
    setActiveUrl(null)
    setSelectedSub(null)
    setLoginHistoryLoading(true)
    fetch('/api/auth/login-history', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then((data: LoginEntry[]) => { setLoginHistory(data); setLoginHistoryLoading(false) })
      .catch(() => setLoginHistoryLoading(false))
  }

  function openSettings() {
    setActiveMode('settings')
    setActiveUrl(null)
    setSelectedSub(null)
    setSettingsName(adminName)
    setSettingsEmail(localStorage.getItem('cw_admin_email') || '')
    setSettingsUsername(adminUsername)
    setSettingsError('')
    setSettingsSaved(false)
    setSettingsProfileOtpNeeded(false)
    setSettingsProfileOtpInput('')
    setSettingsChangingPass(false)
    setSettingsOtpSent(false)
    setSettingsOtpInput('')
    setSettingsNewPass('')
    setSettingsPassError('')
    setSettingsPassSuccess(false)
  }

  async function saveSettingsProfile() {
    if (!settingsName.trim()) return setSettingsError('Name is required')
    if (!settingsEmail.trim()) return setSettingsError('Email is required')
    if (!settingsUsername.trim()) return setSettingsError('Username is required')
    setSettingsError('')

    const currentEmail = localStorage.getItem('cw_admin_email') || ''
    const emailChanging = settingsEmail.trim() !== currentEmail

    // If email is changing and OTP not yet requested, send it first
    if (emailChanging && !settingsProfileOtpNeeded) {
      setSettingsSaving(true)
      try {
        const res  = await fetch('/api/auth/send-profile-otp', {
          method: 'POST', headers: { Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        if (!res.ok) { setSettingsError(data.error || 'Failed to send code'); return }
        setSettingsProfileOtpNeeded(true)
      } catch { setSettingsError('Server error') }
      finally { setSettingsSaving(false) }
      return
    }

    // Save — include OTP if email is changing
    setSettingsSaving(true); setSettingsSaved(false)
    try {
      const body: Record<string, string> = { name: settingsName.trim(), email: settingsEmail.trim(), username: settingsUsername.trim() }
      if (emailChanging) body.otp = settingsProfileOtpInput
      const res  = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) { setSettingsError(data.error || 'Failed to save'); return }
      localStorage.setItem('cw_admin_name',     settingsName.trim())
      localStorage.setItem('cw_admin_email',    settingsEmail.trim())
      localStorage.setItem('cw_admin_username', settingsUsername.trim())
      setSettingsSaved(true)
      setSettingsProfileOtpNeeded(false)
      setSettingsProfileOtpInput('')
      setTimeout(() => setSettingsSaved(false), 3000)
    } catch { setSettingsError('Server error') }
    finally { setSettingsSaving(false) }
  }

  async function sendSettingsOtp() {
    try {
      const res = await fetch('/api/auth/send-change-password-otp', {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) { setSettingsPassError(data.error || 'Failed to send code'); setSettingsChangingPass(false); return }
      setSettingsOtpSent(true)
    } catch { setSettingsPassError('Server error'); setSettingsChangingPass(false) }
  }

  async function changeSettingsPassword() {
    if (!settingsOtpInput || !settingsNewPass) return setSettingsPassError('All fields required')
    setSettingsPassLoading(true); setSettingsPassError('')
    try {
      const adminId = JSON.parse(atob((token.split('.')[1] || ''))).id
      const res = await fetch(`/api/auth/users/${adminId}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ password: settingsNewPass, otp: settingsOtpInput }),
      })
      const data = await res.json()
      if (!res.ok) { setSettingsPassError(data.error || 'Failed'); return }
      setSettingsPassSuccess(true)
      setSettingsChangingPass(false); setSettingsOtpSent(false)
      setSettingsOtpInput(''); setSettingsNewPass(''); setSettingsPassError('')
    } catch { setSettingsPassError('Server error') }
    finally { setSettingsPassLoading(false) }
  }

  function openFooter() {
    setActiveMode('footer')
    setActiveUrl(null)
    setSelectedSub(null)
    fetch('/api/content').then(r => r.json()).then((data: Record<string,string>) => {
      setFooterFields({
        'footer.cta.quote':         data['footer.cta.quote']         || '',
        'footer.cta.subtext':       data['footer.cta.subtext']       || '',
        'footer.cta.phone':         data['footer.cta.phone']         || '',
        'footer.brand.description': data['footer.brand.description'] || '',
        'footer.contact1.name':     data['footer.contact1.name']     || '',
        'footer.contact1.phone':    data['footer.contact1.phone']    || '',
        'footer.contact2.name':     data['footer.contact2.name']     || '',
        'footer.contact2.phone':    data['footer.contact2.phone']    || '',
        'footer.contact.email':     data['footer.contact.email']     || '',
        'footer.contact.location':  data['footer.contact.location']  || '',
        'footer.social.facebook':   data['footer.social.facebook']   || '',
        'footer.social.instagram':  data['footer.social.instagram']  || '',
        'footer.legal.disclaimer':  data['footer.legal.disclaimer']  || '',
      })
    }).catch(() => {})
  }

  async function saveFooter() {
    setFooterSaving(true)
    const entries = Object.entries(footerFields).map(([key, value]) => ({ key, value }))
    await fetch('/api/content/bulk', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(entries),
    })
    setFooterSaving(false)
    setFooterSaved(true)
    setTimeout(() => setFooterSaved(false), 3000)
  }

  async function openSubmission(sub: Submission) {
    setSelectedSub(sub)
    if (!sub.is_read) {
      await fetch(`/api/submissions/${sub.id}/read`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } })
      setSubmissions(prev => prev.map(s => s.id === sub.id ? { ...s, is_read: 1 } : s))
    }
  }

  async function deleteSubmission(id: number) {
    await fetch(`/api/submissions/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    setSubmissions(prev => prev.filter(s => s.id !== id))
    if (selectedSub?.id === id) setSelectedSub(null)
    setOpenMenuId(null)
  }

  async function markUnread(id: number) {
    await fetch(`/api/submissions/${id}/unread`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } })
    setSubmissions(prev => prev.map(s => s.id === id ? { ...s, is_read: 0 } : s))
    setOpenMenuId(null)
  }

  async function toggleTag(sub: Submission, tag: Tag) {
    const hasTag = sub.tags.some(t => t.id === tag.id)
    const method = hasTag ? 'DELETE' : 'POST'
    await fetch(`/api/tags/${tag.id}/assign/${sub.id}`, { method, headers: { Authorization: `Bearer ${token}` } })
    setSubmissions(prev => prev.map(s => {
      if (s.id !== sub.id) return s
      return { ...s, tags: hasTag ? s.tags.filter(t => t.id !== tag.id) : [...s.tags, tag] }
    }))
    if (selectedSub?.id === sub.id) {
      setSelectedSub(prev => prev ? { ...prev, tags: hasTag ? prev.tags.filter(t => t.id !== tag.id) : [...prev.tags, tag] } : null)
    }
  }

  async function createTag() {
    if (!editName.trim()) return
    const res = await fetch('/api/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: editName.trim(), color: editColor, is_personal: editIsPersonal ? 1 : 0, hidden: editHidden ? 1 : 0 }),
    })
    const tag = await res.json()
    if (tag.id) {
      setTags(prev => [...prev, { ...tag, hidden: 0, created_by: tag.created_by || adminUsername, is_personal: tag.is_personal ?? 0 }])
      setEditName(''); setEditColor(TAG_COLORS[0]); setEditIsPersonal(false); setManagerPanel('none')
    }
  }

  async function saveTagEdit() {
    if (!editName.trim() || editingTagId === null) return
    const hidden = editHidden ? 1 : 0
    await fetch(`/api/tags/${editingTagId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: editName.trim(), color: editColor, hidden, is_personal: editIsPersonal ? 1 : 0 }),
    })
    setTags(prev => prev.map(t => t.id === editingTagId ? { ...t, name: editName.trim(), color: editColor, hidden, is_personal: editIsPersonal ? 1 : 0 } : t))
    setSubmissions(prev => prev.map(s => ({
      ...s,
      tags: s.tags.map(t => t.id === editingTagId ? { ...t, name: editName.trim(), color: editColor, hidden } : t),
    })))
    if (selectedSub) setSelectedSub(prev => prev ? { ...prev, tags: prev.tags.map(t => t.id === editingTagId ? { ...t, name: editName.trim(), color: editColor, hidden } : t) } : null)
    if (hidden && filterTagId === editingTagId) setFilterTagId(null)
  }

  async function deleteTag(id: number) {
    await fetch(`/api/tags/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    setTags(prev => prev.filter(t => t.id !== id))
    // Mark as deleted in submissions so the tag stays visible but is flagged
    setSubmissions(prev => prev.map(s => ({ ...s, tags: s.tags.map(t => t.id === id ? { ...t, deleted: 1 } : t) })))
    if (selectedSub) setSelectedSub(prev => prev ? { ...prev, tags: prev.tags.map(t => t.id === id ? { ...t, deleted: 1 } : t) } : null)
    setManagerPanel('none'); setEditingTagId(null); setConfirmDeleteTagId(null)
    if (filterTagId === id) setFilterTagId(null)
  }

  function loadAccounts() {
    setAccountsLoading(true)
    fetch('/api/auth/users', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setAccounts(data) })
      .finally(() => setAccountsLoading(false))
  }

  async function createAccount() {
    if (!newAccUsername.trim() || !newAccEmail.trim() || !newAccPass.trim()) { setAccFormError('Username, email and password are required'); return }
    setAccFormLoading(true); setAccFormError('')
    try {
      const res = await fetch('/api/auth/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ username: newAccUsername.trim(), email: newAccEmail.trim(), password: newAccPass, name: newAccName.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { setAccFormError(data.error || 'Failed to create account'); return }
      setAccounts(prev => [...prev, data])
      setNewAccName(''); setNewAccUsername(''); setNewAccEmail(''); setNewAccPass(''); setShowCreateAccount(false)
    } finally {
      setAccFormLoading(false)
    }
  }

  async function deleteAccount(id: number) {
    await fetch(`/api/auth/users/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    setAccounts(prev => prev.filter(a => a.id !== id))
    setConfirmDeleteAccId(null)
  }

  async function sendChangePassOtp() {
    setInfoOtpSending(true); setInfoPassError('')
    try {
      const res = await fetch('/api/auth/send-change-password-otp', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) { setInfoPassError(data.error || 'Failed to send code'); setInfoChangingPass(false); return }
      setInfoOtpSent(true)
    } finally {
      setInfoOtpSending(false)
    }
  }

  async function changePassword(id: number) {
    if (!infoOtpInput.trim()) { setInfoPassError('Enter the verification code'); return }
    if (!infoNewPass.trim()) { setInfoPassError('New password cannot be empty'); return }
    setInfoPassLoading(true); setInfoPassError('')
    try {
      const res = await fetch(`/api/auth/users/${id}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ password: infoNewPass, otp: infoOtpInput }),
      })
      const data = await res.json()
      if (!res.ok) { setInfoPassError(data.error || 'Failed to change password'); return }
      setInfoPassSuccess(true); setInfoNewPass(''); setInfoOtpInput(''); setInfoChangingPass(false); setInfoOtpSent(false)
      setTimeout(() => setInfoPassSuccess(false), 3000)
    } finally {
      setInfoPassLoading(false)
    }
  }

  async function saveAccountProfile(id: number) {
    if (!infoEditName.trim()) { setInfoEditError('Name cannot be empty'); return }
    if (!infoEditEmail.trim()) { setInfoEditError('Email cannot be empty'); return }
    if (!infoEditUsername.trim()) { setInfoEditError('Username cannot be empty'); return }
    setInfoEditSaving(true); setInfoEditError('')
    try {
      const res = await fetch(`/api/auth/users/${id}/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: infoEditName, email: infoEditEmail, username: infoEditUsername }),
      })
      const data = await res.json()
      if (!res.ok) { setInfoEditError(data.error || 'Failed to save'); return }
      const updated = { ...infoModalAcc!, name: data.name, email: data.email, username: data.username }
      setInfoModalAcc(updated)
      setAccounts(prev => prev.map(a => a.id === id ? updated : a))
      setInfoEditSaved(true)
      setTimeout(() => setInfoEditSaved(false), 3000)
    } finally {
      setInfoEditSaving(false)
    }
  }

  const iframeSrc         = activeUrl ? buildIframeUrl(activeUrl) : null
  const iframeKey         = activeUrl ? activeUrl.split('#')[0] : 'none'
  const homeIsActive      = activeUrl?.split('#')[0] === '/'
  const unreadCount       = submissions.filter(s => !s.is_read).length
  const visibleSubs       = filterTagId === null     ? submissions
                          : filterTagId === 'unread' ? submissions.filter(s => !s.is_read)
                          : submissions.filter(s => s.tags.some(t => t.id === filterTagId))
  const activeFilterTag   = typeof filterTagId === 'number' ? tags.find(t => t.id === filterTagId) : null

  /* ─── Sidebar button styles ─── */
  const sideBtn = (active: boolean): React.CSSProperties => ({
    width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0.88rem 1rem', border: 'none',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
    cursor: 'pointer', background: active ? 'rgba(199,138,53,0.08)' : 'transparent',
    color: '#C78A35', fontSize: '0.67rem', fontWeight: 700,
    letterSpacing: '0.15em', textTransform: 'uppercase' as const, transition: 'background 0.15s',
  })

  if (!isSuperAdmin && !canForms && !canPageEditor && !canAccounts) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f4f1ec' }}>
        <div style={{ background: '#fff', borderRadius: 8, boxShadow: '0 4px 32px rgba(0,0,0,0.10)', padding: '2.5rem 2.25rem', width: '100%', maxWidth: 400, textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem', justifyContent: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', flexShrink: 0, background: '#f2e8d8', overflow: 'hidden', border: '2px solid rgba(199,138,53,0.4)' }}>
              <img src={logoSq} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '1.1rem' }}>
                <span style={{ color: '#063E2D' }}>Court</span>
                <span style={{ color: '#C78A35' }}>Wise</span>
              </div>
              <div style={{ fontSize: '0.65rem', letterSpacing: '0.18em', color: '#888', textTransform: 'uppercase' }}>Admin Panel</div>
            </div>
          </div>
          <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#fef2f0', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A9340B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '1.2rem', color: '#1a1a1a', margin: '0 0 0.5rem', fontWeight: 700 }}>No Permissions</h1>
          <p style={{ fontSize: '0.88rem', color: '#888', margin: '0 0 1.75rem', lineHeight: 1.6 }}>Your account has not been granted access to any part of the admin panel. Please contact a super admin.</p>
          <button onClick={() => {
              localStorage.removeItem('cw_admin_token')
              localStorage.removeItem('cw_admin_name')
              localStorage.removeItem('cw_admin_username')
              localStorage.removeItem('cw_admin_email')
              localStorage.removeItem('cw_admin_role')
              localStorage.removeItem('cw_admin_permissions')
              sessionStorage.removeItem('cw_admin_session')
              navigate('/')
            }}
            style={{ width: '100%', padding: '0.85rem', background: '#063E2D', color: '#fff', border: 'none', borderRadius: 5, fontSize: '0.875rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', cursor: 'pointer' }}
            onMouseEnter={e => e.currentTarget.style.background = '#0a5538'}
            onMouseLeave={e => e.currentTarget.style.background = '#063E2D'}>
            Back to Main Site
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="adm-layout" style={{ height: '100svh', display: 'flex', flexDirection: 'column', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', overflow: 'hidden' }}>

      {/* ── Header ── */}
      <header className="adm-header-safe" style={{ height: 62, minHeight: 62, background: '#0a2d1e', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 1.5rem', zIndex: 100, borderBottom: '1px solid rgba(255,255,255,0.07)', boxShadow: '0 2px 16px rgba(0,0,0,0.3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          {/* Hamburger — hidden on desktop via CSS */}
          <button className="adm-hamburger" onClick={() => setDrawerOpen(o => !o)} aria-label="Toggle menu">
            {drawerOpen
              ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            }
          </button>
          <div style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0, background: '#f2e8d8', overflow: 'hidden', border: '2px solid rgba(199,138,53,0.5)' }}>
            <img src={logoSq} alt="CourtWise" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </div>
          <div>
            <div className="adm-brand-name" style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '1.12rem', lineHeight: 1.1 }}>
              <span style={{ color: '#fff' }}>Court</span><span style={{ color: '#C78A35' }}>Wise</span>
            </div>
            <div className="adm-brand-sub" style={{ fontSize: '0.57rem', color: 'rgba(255,255,255,0.32)', letterSpacing: '0.2em', textTransform: 'uppercase', marginTop: 2 }}>Admin Panel</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.3rem 0.7rem 0.3rem 0.35rem', background: 'rgba(255,255,255,0.06)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.09)' }}>
            <div style={{ width: 27, height: 27, borderRadius: '50%', background: 'linear-gradient(135deg, #C78A35 0%, #9a6420 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.62rem', fontWeight: 700, color: '#fff', flexShrink: 0 }}>{initials}</div>
            <span className="adm-name-text" style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.62)', fontWeight: 500, whiteSpace: 'nowrap' }}>{adminName}</span>
          </div>
          <button onClick={toggleDark} title={darkMode ? 'Light mode' : 'Dark mode'}
            style={{ width: 44, height: 44, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.14)', background: darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.05)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'background 0.15s' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
            onMouseLeave={e => e.currentTarget.style.background = darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.05)'}>
            {darkMode
              ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
              : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            }
          </button>

          <button onClick={() => navigate('/')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', fontSize: '0.72rem', color: 'rgba(255,255,255,0.58)', border: '1px solid rgba(255,255,255,0.11)', padding: '0.36rem 0.78rem', borderRadius: 6, background: 'rgba(255,255,255,0.04)', whiteSpace: 'nowrap', minHeight: 44, boxSizing: 'border-box', cursor: 'pointer' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.09)'; e.currentTarget.style.color = '#fff' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = 'rgba(255,255,255,0.58)' }}>
            <ExternalIcon /> <span className="adm-btn-text">View site</span>
          </button>
          <button className="adm-signout-btn" onClick={() => {
            localStorage.removeItem('cw_admin_token')
            localStorage.removeItem('cw_admin_name')
            localStorage.removeItem('cw_admin_username')
            localStorage.removeItem('cw_admin_email')
            localStorage.removeItem('cw_admin_role')
            navigate('/admin')
          }}
            style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.11)', color: 'rgba(255,255,255,0.52)', padding: '0.36rem 0.78rem', borderRadius: 6, cursor: 'pointer', fontSize: '0.72rem', whiteSpace: 'nowrap', minHeight: 44, boxSizing: 'border-box' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(184,74,40,0.18)'; e.currentTarget.style.color = '#f09080' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = 'rgba(255,255,255,0.52)' }}>
            <LogoutIcon /> <span className="adm-btn-text">Sign out</span>
          </button>
        </div>
      </header>

      {/* ── Body ── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>

        {/* Mobile drawer backdrop */}
        {drawerOpen && <div className="adm-drawer-overlay" onClick={() => setDrawerOpen(false)} />}

        {/* ── Sidebar ── */}
        <aside className={`adm-sidebar${drawerOpen ? ' adm-open' : ''}`}
          style={{ width: 242, flexShrink: 0, background: '#0d2318', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRight: '1px solid rgba(255,255,255,0.05)' }}
          onClick={e => { if (window.innerWidth < 1024 && (e.target as Element).closest('button,a')) setDrawerOpen(false) }}>
          <div style={{ flex: 1, overflowY: 'auto', paddingBottom: '1rem' }}>

            {/* Accounts (super admin or accounts permission) */}
            {canAccounts && (
              <button onClick={openAccounts} style={sideBtn(activeMode === 'accounts')}
                onMouseEnter={e => { if (activeMode !== 'accounts') e.currentTarget.style.background = 'rgba(255,255,255,0.03)' }}
                onMouseLeave={e => { if (activeMode !== 'accounts') e.currentTarget.style.background = 'transparent' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <UsersIcon /> Accounts
                </span>
              </button>
            )}

            {/* Forms toggle */}
            {canForms && <button onClick={openForms} style={sideBtn(activeMode === 'forms')}
              onMouseEnter={e => { if (activeMode !== 'forms') e.currentTarget.style.background = 'rgba(255,255,255,0.03)' }}
              onMouseLeave={e => { if (activeMode !== 'forms') e.currentTarget.style.background = 'transparent' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <InboxIcon /> Forms
                {unreadCount > 0 && <span style={{ background: '#B84A28', color: '#fff', fontSize: '0.58rem', fontWeight: 700, padding: '1px 6px', borderRadius: 10, lineHeight: 1.6 }}>{unreadCount}</span>}
              </span>
              <span style={{ color: 'rgba(199,138,53,0.45)', display: 'flex' }}><ChevronIcon open={formsOpen} /></span>
            </button>}

            {/* Tags in sidebar when forms open — super admin sees all; others see non-hidden only */}
            {formsOpen && (() => {
              const sidebarTags = isSuperAdmin ? tags : tags.filter(t => !t.hidden)
              if (sidebarTags.length === 0) return null
              return (
                <div style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.35rem' }}>
                  <button
                    onClick={() => { setFilterTagId(null); setActiveMode('forms'); setActiveUrl(null); setSelectedSub(null) }}
                    style={{ width: '100%', textAlign: 'left', padding: '0.45rem 1rem 0.45rem 2.4rem', border: 'none', borderLeft: filterTagId === null && activeMode === 'forms' ? '2px solid #C78A35' : '2px solid transparent', cursor: 'pointer', background: filterTagId === null && activeMode === 'forms' ? 'rgba(199,138,53,0.08)' : 'transparent', color: filterTagId === null && activeMode === 'forms' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.38)', fontSize: '0.78rem', fontWeight: filterTagId === null && activeMode === 'forms' ? 600 : 400, display: 'flex', alignItems: 'center', gap: '0.5rem', transition: 'background 0.15s' }}
                    onMouseEnter={e => { if (filterTagId !== null || activeMode !== 'forms') { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = 'rgba(255,255,255,0.65)' } }}
                    onMouseLeave={e => { if (filterTagId !== null || activeMode !== 'forms') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.38)' } }}>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', flexShrink: 0, background: filterTagId === null && activeMode === 'forms' ? '#C78A35' : 'rgba(255,255,255,0.25)' }} />
                    All
                    <span style={{ marginLeft: 'auto', fontSize: '0.6rem', color: 'rgba(255,255,255,0.28)', fontWeight: 600 }}>{submissions.length}</span>
                  </button>
                  <button
                    onClick={() => { setFilterTagId('unread'); setActiveMode('forms'); setActiveUrl(null); setSelectedSub(null) }}
                    style={{ width: '100%', textAlign: 'left', padding: '0.45rem 1rem 0.45rem 2.4rem', border: 'none', borderLeft: filterTagId === 'unread' ? '2px solid #C78A35' : '2px solid transparent', cursor: 'pointer', background: filterTagId === 'unread' ? 'rgba(199,138,53,0.08)' : 'transparent', color: filterTagId === 'unread' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.38)', fontSize: '0.78rem', fontWeight: filterTagId === 'unread' ? 600 : 400, display: 'flex', alignItems: 'center', gap: '0.5rem', transition: 'background 0.15s' }}
                    onMouseEnter={e => { if (filterTagId !== 'unread') { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = 'rgba(255,255,255,0.65)' } }}
                    onMouseLeave={e => { if (filterTagId !== 'unread') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.38)' } }}>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', flexShrink: 0, background: filterTagId === 'unread' ? '#C78A35' : 'rgba(255,255,255,0.25)' }} />
                    Unread
                    {unreadCount > 0 && <span style={{ marginLeft: 'auto', fontSize: '0.6rem', color: filterTagId === 'unread' ? 'rgba(255,255,255,0.5)' : '#B84A28', fontWeight: 700 }}>{unreadCount}</span>}
                  </button>
                  {sidebarTags.map(tag => {
                    const isActive = filterTagId === tag.id
                    const count = submissions.filter(s => s.tags.some(t => t.id === tag.id)).length
                    return (
                      <button key={tag.id}
                        onClick={() => { setFilterTagId(tag.id); setActiveMode('forms'); setActiveUrl(null); setSelectedSub(null) }}
                        style={{ width: '100%', textAlign: 'left', padding: '0.45rem 1rem 0.45rem 2.4rem', border: 'none', borderLeft: isActive ? '2px solid #C78A35' : '2px solid transparent', cursor: 'pointer', background: isActive ? 'rgba(199,138,53,0.08)' : 'transparent', color: isActive ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.38)', fontSize: '0.78rem', fontWeight: isActive ? 600 : 400, display: 'flex', alignItems: 'center', gap: '0.5rem', transition: 'background 0.15s' }}
                        onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = 'rgba(255,255,255,0.65)' } }}
                        onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.38)' } }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: tag.color }} />
                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tag.name}</span>
                        {count > 0 && <span style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.28)', fontWeight: 600, flexShrink: 0 }}>{count}</span>}
                      </button>
                    )
                  })}
                </div>
              )
            })()}

            {/* Page Editor toggle */}
            {canPageEditor && (<>
              <button onClick={() => setPageEditorOpen(o => !o)}
                style={{ ...sideBtn(false), borderTop: formsOpen ? '1px solid rgba(255,255,255,0.06)' : 'none' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}><EditIcon />Page Editor</span>
                <span style={{ color: 'rgba(199,138,53,0.45)', display: 'flex' }}><ChevronIcon open={pageEditorOpen} /></span>
              </button>

              {pageEditorOpen && (
                <div style={{ paddingTop: '0.3rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', borderLeft: homeIsActive ? '2.5px solid #C78A35' : '2.5px solid transparent', background: homeIsActive ? 'rgba(199,138,53,0.1)' : 'transparent', transition: 'background 0.15s' }}
                    onMouseEnter={e => { if (!homeIsActive) e.currentTarget.style.background = 'rgba(255,255,255,0.05)' }}
                    onMouseLeave={e => { if (!homeIsActive) e.currentTarget.style.background = homeIsActive ? 'rgba(199,138,53,0.1)' : 'transparent' }}>
                    <button onClick={selectHome}
                      style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.65rem 0 0.65rem 1rem', border: 'none', cursor: 'pointer', background: 'transparent', color: homeIsActive ? '#fff' : 'rgba(255,255,255,0.58)', fontSize: '0.84rem', fontWeight: homeIsActive ? 600 : 400, textAlign: 'left' }}>
                      <span style={{ color: homeIsActive ? '#C78A35' : 'rgba(255,255,255,0.35)', display: 'flex' }}><HomeIcon /></span> Home
                    </button>
                    <button onClick={() => setHomeExpanded(o => !o)}
                      style={{ padding: '0.65rem 1rem', border: 'none', cursor: 'pointer', background: 'transparent', color: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center' }}>
                      <ChevronIcon open={homeExpanded} />
                    </button>
                  </div>

                  {homeExpanded && HOME_SECTIONS.map(s => {
                    const ia = activeUrl === s.url
                    return (
                      <button key={s.id} onClick={() => selectSection(s.url, s.label)}
                        style={{ width: '100%', textAlign: 'left', padding: '0.48rem 1rem 0.48rem 2.7rem', border: 'none', borderLeft: ia ? '2px solid #C78A35' : '2px solid transparent', cursor: 'pointer', background: ia ? 'rgba(199,138,53,0.08)' : 'transparent', color: ia ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.38)', fontSize: '0.79rem', fontWeight: ia ? 600 : 400, display: 'flex', alignItems: 'center', gap: '0.55rem', transition: 'background 0.15s' }}
                        onMouseEnter={e => { if (!ia) { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = 'rgba(255,255,255,0.65)' } }}
                        onMouseLeave={e => { if (!ia) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.38)' } }}>
                        <span style={{ width: 5, height: 5, borderRadius: '50%', flexShrink: 0, background: ia ? '#C78A35' : 'rgba(255,255,255,0.25)' }} />
                        {s.label}
                      </button>
                    )
                  })}

                  {homeExpanded && (
                    <button onClick={openFooter}
                      style={{ width: '100%', textAlign: 'left', padding: '0.48rem 1rem 0.48rem 2.7rem', border: 'none', borderLeft: activeMode === 'footer' ? '2px solid #C78A35' : '2px solid transparent', cursor: 'pointer', background: activeMode === 'footer' ? 'rgba(199,138,53,0.08)' : 'transparent', color: activeMode === 'footer' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.38)', fontSize: '0.79rem', fontWeight: activeMode === 'footer' ? 600 : 400, display: 'flex', alignItems: 'center', gap: '0.55rem', transition: 'background 0.15s' }}
                      onMouseEnter={e => { if (activeMode !== 'footer') { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = 'rgba(255,255,255,0.65)' } }}
                      onMouseLeave={e => { if (activeMode !== 'footer') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.38)' } }}>
                      <span style={{ width: 5, height: 5, borderRadius: '50%', flexShrink: 0, background: activeMode === 'footer' ? '#C78A35' : 'rgba(255,255,255,0.25)' }} />
                      Footer
                    </button>
                  )}

                  <div style={{ padding: '1rem 1rem 0.45rem', fontSize: '0.59rem', fontWeight: 700, letterSpacing: '0.17em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.2)', borderTop: '1px solid rgba(255,255,255,0.06)', marginTop: '0.4rem' }}>Service Pages</div>

                  {SERVICE_PAGES.map(page => {
                    const ia = activeUrl === page.url
                    return (
                      <button key={page.id} onClick={() => selectService(page.url, page.label)}
                        style={{ width: '100%', textAlign: 'left', padding: '0.57rem 1rem', border: 'none', borderLeft: ia ? '2.5px solid #C78A35' : '2.5px solid transparent', cursor: 'pointer', background: ia ? 'rgba(199,138,53,0.1)' : 'transparent', color: ia ? '#fff' : 'rgba(255,255,255,0.52)', fontSize: '0.8rem', fontWeight: ia ? 600 : 400, display: 'flex', alignItems: 'center', gap: '0.6rem', transition: 'background 0.15s' }}
                        onMouseEnter={e => { if (!ia) { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = 'rgba(255,255,255,0.78)' } }}
                        onMouseLeave={e => { if (!ia) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.52)' } }}>
                        <span style={{ color: ia ? '#C78A35' : 'rgba(255,255,255,0.28)', display: 'flex', flexShrink: 0 }}><FileIcon /></span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{page.label}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </>)}
          </div>

          {/* Bottom pinned — super admin only */}
          {isSuperAdmin && (
            <div className="adm-sidebar-safe" style={{ borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', gap: 0 }}>
              <button onClick={openLoginActivity} style={sideBtn(activeMode === 'login-activity')}
                onMouseEnter={e => { if (activeMode !== 'login-activity') e.currentTarget.style.background = 'rgba(255,255,255,0.03)' }}
                onMouseLeave={e => { if (activeMode !== 'login-activity') e.currentTarget.style.background = 'transparent' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  Login Activity
                </span>
              </button>
              <button onClick={openSettings} style={sideBtn(activeMode === 'settings')}
                onMouseEnter={e => { if (activeMode !== 'settings') e.currentTarget.style.background = 'rgba(255,255,255,0.03)' }}
                onMouseLeave={e => { if (activeMode !== 'settings') e.currentTarget.style.background = 'transparent' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                  Settings
                </span>
              </button>
            </div>
          )}
        </aside>

        {/* ── Main panel ── */}
        <div className={darkMode ? 'adm-dark' : ''} style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

          {/* FORMS list */}
          {activeMode === 'forms' && !selectedSub && (
            <div className="adm-bg" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#f5f2ee' }}>
              {/* Toolbar */}
              <div style={{ background: '#0a2d1e', padding: '0.85rem 1.5rem', flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(255,255,255,0.55)', letterSpacing: '0.12em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <InboxIcon />
                  {activeFilterTag
                    ? <><span style={{ width: 8, height: 8, borderRadius: '50%', background: activeFilterTag.color, flexShrink: 0, display: 'inline-block' }} />{activeFilterTag.name}</>
                    : filterTagId === 'unread'
                    ? <><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#C78A35', flexShrink: 0, display: 'inline-block' }} />Unread</>
                    : 'Form Submissions'}
                  {filterTagId === null && unreadCount > 0 && <span style={{ background: '#B84A28', color: '#fff', fontSize: '0.62rem', padding: '2px 8px', borderRadius: 10, fontWeight: 700 }}>{unreadCount} new</span>}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <button onClick={() => { setShowTagManager(true); setManagerPanel('none'); setEditingTagId(null) }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 600, color: '#0d2318', background: '#C78A35', border: 'none', borderRadius: 5, cursor: 'pointer', padding: '0.35rem 0.85rem', transition: 'background 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#d99a45'}
                    onMouseLeave={e => e.currentTarget.style.background = '#C78A35'}>
                    Manage Tags
                  </button>
                  <button onClick={loadForms}
                    style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 5, cursor: 'pointer', padding: '0.35rem 0.75rem', transition: 'background 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}>
                    ↻ Refresh
                  </button>
                </div>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>
                {formsLoading ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                    <span style={{ color: '#aaa', fontSize: '0.85rem' }}>Loading…</span>
                  </div>
                ) : visibleSubs.length === 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '0.75rem' }}>
                    <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#eae5de', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><InboxIcon /></div>
                    <p style={{ fontSize: '1rem', fontWeight: 600, color: '#555', margin: 0 }}>{activeFilterTag ? `No forms tagged "${activeFilterTag.name}"` : filterTagId === 'unread' ? 'No unread forms' : 'No forms yet'}</p>
                    <p style={{ fontSize: '0.82rem', color: '#999', margin: 0 }}>{activeFilterTag ? 'Assign this tag from the ⋮ menu on a form.' : filterTagId === 'unread' ? 'All submissions have been read.' : 'Submissions from the contact form will appear here.'}</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxWidth: 780, margin: '0 auto' }}>
                    {visibleSubs.map(sub => (
                      <div key={sub.id} style={{ position: 'relative' }}>
                        {/* Card */}
                        <div
                          onClick={() => openSubmission(sub)}
                          className={`adm-card${sub.is_read ? ' adm-card-read' : ''}`} style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', background: '#fff', border: `1px solid ${sub.is_read ? '#e5e0d8' : '#c9a84c'}`, borderLeft: `4px solid ${sub.is_read ? '#ddd8d0' : '#C78A35'}`, borderRadius: 8, padding: '1.1rem 3rem 1.1rem 1.25rem', cursor: 'pointer', transition: 'box-shadow 0.15s' }}
                          onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.boxShadow = '0 2px 12px rgba(0,0,0,0.08)'}
                          onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.boxShadow = 'none'}>
                          <div style={{ width: 40, height: 40, borderRadius: '50%', background: sub.is_read ? '#e8e4de' : 'linear-gradient(135deg, #C78A35, #9a6420)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 700, color: sub.is_read ? '#999' : '#fff', flexShrink: 0 }}>
                            {sub.name.charAt(0).toUpperCase()}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                              <span className="adm-t1" style={{ fontSize: '0.9rem', fontWeight: sub.is_read ? 500 : 700, color: '#1a1a1a' }}>{sub.name}</span>
                              <span style={{ fontSize: '0.68rem', color: '#aaa', whiteSpace: 'nowrap', marginLeft: '1rem' }}>{formatDate(sub.created_at)}</span>
                            </div>
                            {sub.service && (
                              <span className="adm-svc" style={{ display: 'inline-block', fontSize: '0.67rem', fontWeight: 600, color: '#063E2D', background: 'rgba(6,62,45,0.07)', padding: '2px 8px', borderRadius: 10, marginBottom: '0.3rem' }}>{sub.service}</span>
                            )}
                            {/* Tags */}
                            {sub.tags.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.3rem' }}>
                                {sub.tags.map(t => (
                                  <span key={t.id} style={{ fontSize: '0.62rem', fontWeight: 600, color: '#fff', background: t.color, padding: '2px 7px', borderRadius: 10 }}>{t.name}</span>
                                ))}
                              </div>
                            )}
                            <p className="adm-t2" style={{ fontSize: '0.82rem', color: '#666', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub.message}</p>
                          </div>
                          {!sub.is_read && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#C78A35', flexShrink: 0, marginTop: 6 }} />}
                        </div>

                        {/* 3-dot menu button */}
                        <button
                          onClick={e => { e.stopPropagation(); setOpenMenuId(openMenuId === sub.id ? null : sub.id) }}
                          className="adm-menu-btn" style={{ position: 'absolute', top: '0.75rem', right: '0.75rem', width: 28, height: 28, borderRadius: 6, border: '1px solid #e0dbd3', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', color: '#888', lineHeight: 1, transition: 'background 0.15s' }}
                          onMouseEnter={e => e.currentTarget.style.background = '#f5f2ee'}
                          onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                          ⋮
                        </button>

                        {/* Dropdown menu */}
                        {openMenuId === sub.id && (
                          <div ref={menuRef} className="adm-dropdown" style={{ position: 'absolute', top: '2.8rem', right: '0.75rem', background: '#fff', border: '1px solid #e0dbd3', borderRadius: 8, boxShadow: '0 4px 20px rgba(0,0,0,0.13)', zIndex: 200, minWidth: 180, overflow: 'hidden' }}>
                            <button onClick={() => markUnread(sub.id)}
                              style={{ width: '100%', textAlign: 'left', padding: '0.6rem 0.9rem', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.82rem', color: '#333', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                              onMouseEnter={e => e.currentTarget.style.background = '#f5f2ee'}
                              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                              <span style={{ fontSize: '0.85rem' }}>○</span> Mark as unread
                            </button>
                            <button onClick={() => deleteSubmission(sub.id)}
                              style={{ width: '100%', textAlign: 'left', padding: '0.6rem 0.9rem', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.82rem', color: '#B84A28', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                              onMouseEnter={e => e.currentTarget.style.background = '#fef2f0'}
                              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                              <span style={{ fontSize: '0.85rem' }}>✕</span> Delete
                            </button>
                            {tags.length > 0 && (
                              <>
                                <div style={{ borderTop: '1px solid #f0ece5', padding: '0.4rem 0.9rem 0.2rem', fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa' }}>Add tags</div>
                                {tags.map(tag => {
                                  const active = sub.tags.some(t => t.id === tag.id && !t.deleted)
                                  return (
                                    <button key={tag.id} onClick={() => toggleTag(sub, tag)}
                                      style={{ width: '100%', textAlign: 'left', padding: '0.5rem 0.9rem', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.82rem', color: '#333', display: 'flex', alignItems: 'center', gap: '0.55rem' }}
                                      onMouseEnter={e => e.currentTarget.style.background = '#f5f2ee'}
                                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: tag.color, flexShrink: 0 }} />
                                      {tag.name}
                                      {active && <span className="adm-green-txt" style={{ marginLeft: 'auto', color: '#063E2D', fontSize: '0.75rem' }}>✓</span>}
                                    </button>
                                  )
                                })}
                              </>
                            )}
                            {sub.tags.filter(t => t.deleted).length > 0 && (
                              <>
                                <div style={{ borderTop: '1px solid #f0ece5', padding: '0.4rem 0.9rem 0.2rem', fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa' }}>Assigned (deleted)</div>
                                {sub.tags.filter(t => t.deleted).map(tag => (
                                  <button key={tag.id} onClick={() => toggleTag(sub, tag)}
                                    style={{ width: '100%', textAlign: 'left', padding: '0.5rem 0.9rem', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '0.82rem', color: '#aaa', display: 'flex', alignItems: 'center', gap: '0.55rem' }}
                                    onMouseEnter={e => e.currentTarget.style.background = '#fef2f0'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: tag.color, flexShrink: 0, opacity: 0.5 }} />
                                    <span style={{ flex: 1, textDecoration: 'line-through' }}>{tag.name}</span>
                                    <span style={{ color: '#B84A28', fontSize: '0.7rem', fontWeight: 600 }}>Remove</span>
                                  </button>
                                ))}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SUBMISSION DETAIL */}
          {activeMode === 'forms' && selectedSub && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ background: '#0a2d1e', padding: '0.75rem 1.5rem', flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <button onClick={() => setSelectedSub(null)} style={{ background: 'none', border: 'none', color: 'rgba(199,138,53,0.8)', cursor: 'pointer', fontSize: '0.72rem', padding: 0, marginBottom: '0.2rem', display: 'block' }}>← Back to forms</button>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#fff' }}>{selectedSub.name}</div>
                  <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.35)', marginTop: 2 }}>{formatDate(selectedSub.created_at)}</div>
                </div>
                <button onClick={() => deleteSubmission(selectedSub.id)}
                  style={{ fontSize: '0.72rem', color: 'rgba(255,100,80,0.7)', background: 'rgba(184,74,40,0.12)', border: '1px solid rgba(184,74,40,0.25)', padding: '0.3rem 0.75rem', borderRadius: 5, cursor: 'pointer' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(184,74,40,0.25)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(184,74,40,0.12)'}>Delete</button>
              </div>
              <div className="adm-bg" style={{ flex: 1, overflowY: 'auto', background: '#f5f2ee', padding: '2rem' }}>
                <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                    {[
                      { label: 'Phone', value: selectedSub.phone, href: `tel:${selectedSub.phone.replace(/\s/g,'')}` },
                      { label: 'Email', value: selectedSub.email || '—', href: selectedSub.email ? `mailto:${selectedSub.email}` : undefined },
                      { label: 'Service', value: selectedSub.service || 'Not specified', href: undefined },
                    ].map(item => (
                      <div key={item.label} className="adm-card" style={{ background: '#fff', border: '1px solid #e0dbd3', borderRadius: 8, padding: '1rem 1.25rem' }}>
                        <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#999', marginBottom: '0.35rem' }}>{item.label}</div>
                        {item.href ? <a href={item.href} className="adm-green-txt" style={{ fontSize: '0.9rem', fontWeight: 600, color: '#063E2D', textDecoration: 'none' }}>{item.value}</a>
                          : <span style={{ fontSize: '0.88rem', color: '#444' }}>{item.value}</span>}
                      </div>
                    ))}
                  </div>
                  {selectedSub.tags.length > 0 && (
                    <div className="adm-card" style={{ background: '#fff', border: '1px solid #e0dbd3', borderRadius: 8, padding: '1rem 1.25rem' }}>
                      <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#999', marginBottom: '0.6rem' }}>Tags</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                        {selectedSub.tags.map(t => (
                          <span key={t.id} style={{ fontSize: '0.75rem', fontWeight: 600, color: '#fff', background: t.color, padding: '3px 10px', borderRadius: 12 }}>{t.name}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="adm-card" style={{ background: '#fff', border: '1px solid #e0dbd3', borderRadius: 8, padding: '1.5rem 1.25rem' }}>
                    <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#999', marginBottom: '0.85rem' }}>Message</div>
                    <p style={{ fontSize: '0.92rem', color: '#333', lineHeight: 1.8, whiteSpace: 'pre-wrap', margin: 0 }}>{selectedSub.message}</p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <a href={`tel:${selectedSub.phone.replace(/\s/g,'')}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.65rem 1.25rem', background: '#063E2D', color: '#fff', borderRadius: 6, fontSize: '0.8rem', fontWeight: 600, textDecoration: 'none' }}>
                      📞 Call {selectedSub.name.split(' ')[0]}
                    </a>
                    {selectedSub.email && (
                      <a href={`mailto:${selectedSub.email}`} className="adm-green-txt" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.65rem 1.25rem', background: '#fff', color: '#063E2D', border: '1px solid #c0bdb8', borderRadius: 6, fontSize: '0.8rem', fontWeight: 600, textDecoration: 'none' }}>
                        ✉ Email {selectedSub.name.split(' ')[0]}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* FOOTER editor */}
          {activeMode === 'footer' && (
            <div className="adm-bg" style={{ flex: 1, overflowY: 'auto', background: '#f5f2ee', padding: '2rem' }}>
              <div style={{ maxWidth: 680, margin: '0 auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                  <h2 className="adm-t1" style={{ fontFamily: 'Georgia, serif', fontSize: '1.15rem', color: '#1a1a1a', margin: 0 }}>Footer Editor</h2>
                  <button onClick={saveFooter} disabled={footerSaving}
                    style={{ background: footerSaved ? '#063E2D' : '#C78A35', color: '#fff', border: 'none', borderRadius: 6, padding: '0.5rem 1.2rem', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}>
                    {footerSaved ? '✓ Saved' : footerSaving ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>

                {([
                  { section: 'Call to Action Bar', fields: [
                    { key: 'footer.cta.quote',   label: 'Quote',   type: 'text' },
                    { key: 'footer.cta.subtext',  label: 'Subtext', type: 'text' },
                    { key: 'footer.cta.phone',    label: 'Phone Number', type: 'text' },
                  ]},
                  { section: 'Brand Description', fields: [
                    { key: 'footer.brand.description', label: 'Description', type: 'textarea' },
                  ]},
                  { section: 'Contact Details', fields: [
                    { key: 'footer.contact1.name',    label: 'Contact 1 Name',  type: 'text' },
                    { key: 'footer.contact1.phone',   label: 'Contact 1 Phone', type: 'text' },
                    { key: 'footer.contact2.name',    label: 'Contact 2 Name',  type: 'text' },
                    { key: 'footer.contact2.phone',   label: 'Contact 2 Phone', type: 'text' },
                    { key: 'footer.contact.email',    label: 'Email',           type: 'text' },
                    { key: 'footer.contact.location', label: 'Location',        type: 'text' },
                  ]},
                  { section: 'Social Links', fields: [
                    { key: 'footer.social.facebook',  label: 'Facebook URL',  type: 'text' },
                    { key: 'footer.social.instagram', label: 'Instagram URL', type: 'text' },
                  ]},
                  { section: 'Legal / Disclaimer', fields: [
                    { key: 'footer.legal.disclaimer', label: 'Disclaimer text', type: 'textarea' },
                  ]},
                ] as { section: string; fields: { key: string; label: string; type: string }[] }[]).map(group => (
                  <div key={group.section} className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 10, padding: '1.25rem 1.5rem', marginBottom: '1.25rem', border: '1px solid #e8e4de' }}>
                    <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#C78A35', marginBottom: '1rem' }}>{group.section}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      {group.fields.map(f => (
                        <div key={f.key}>
                          <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#555', display: 'block', marginBottom: '0.3rem' }}>{f.label}</label>
                          {f.type === 'textarea' ? (
                            <textarea rows={3} value={footerFields[f.key] || ''} onChange={e => setFooterFields(prev => ({ ...prev, [f.key]: e.target.value }))}
                              style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #ddd', borderRadius: 5, fontSize: '0.85rem', fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box', color: '#222' }} />
                          ) : (
                            <input type="text" value={footerFields[f.key] || ''} onChange={e => setFooterFields(prev => ({ ...prev, [f.key]: e.target.value }))}
                              style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #ddd', borderRadius: 5, fontSize: '0.85rem', boxSizing: 'border-box', color: '#222' }} />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PAGE view */}
          {activeMode === 'page' && iframeSrc && (
            <>
              <div style={{ background: '#0a2d1e', color: 'rgba(255,255,255,0.55)', padding: '0.42rem 1.25rem', fontSize: '0.7rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span style={{ color: '#C78A35' }}>✎</span>
                  Click any outlined text to edit · Press{' '}
                  <kbd style={{ background: 'rgba(255,255,255,0.1)', padding: '1px 5px', borderRadius: 3, fontSize: '0.63rem', fontFamily: 'monospace', border: '1px solid rgba(255,255,255,0.1)' }}>Enter</kbd>
                  {' '}or click away to save
                </span>
                <span style={{ color: 'rgba(255,255,255,0.28)', fontSize: '0.65rem', fontWeight: 500 }}>{activeLabel}</span>
              </div>
              <iframe key={iframeKey} src={iframeSrc} style={{ flex: 1, width: '100%', border: 'none', display: 'block' }} title={`Preview: ${activeLabel}`} />
            </>
          )}

          {/* LOGIN ACTIVITY panel */}
          {activeMode === 'login-activity' && (
            <div className="adm-bg" style={{ flex: 1, overflowY: 'auto', background: '#f5f2ee', padding: '2rem' }}>
              <div style={{ maxWidth: 780, margin: '0 auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                  <h2 className="adm-t1" style={{ fontFamily: 'Georgia, serif', fontSize: '1.15rem', color: '#1a1a1a', margin: 0 }}>Login Activity</h2>
                  <button onClick={openLoginActivity} style={{ background: 'none', border: '1px solid #d0ccc6', borderRadius: 6, padding: '0.4rem 0.9rem', fontSize: '0.78rem', color: '#555', cursor: 'pointer' }}>
                    Refresh
                  </button>
                </div>

                {loginHistoryLoading ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: '#888', fontSize: '0.88rem', padding: '2rem 0' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#888" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                    Loading…
                  </div>
                ) : loginHistory.length === 0 ? (
                  <div style={{ color: '#aaa', fontSize: '0.88rem', padding: '2rem 0' }}>No login records yet.</div>
                ) : (
                  <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 10, border: '1px solid #e8e4de', overflow: 'hidden' }}>
                    {loginHistory.map((entry, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.85rem 1.25rem', borderBottom: i < loginHistory.length - 1 ? '1px solid #f0ece6' : 'none' }}>
                        <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#f0ece6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#888" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="adm-t1" style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1a1a1a' }}>{entry.username}</div>
                          <div style={{ fontSize: '0.78rem', color: '#888', marginTop: 2 }}>
                            {[entry.city, entry.country].filter(Boolean).join(', ') || entry.ip}
                          </div>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#aaa', flexShrink: 0, textAlign: 'right' }}>
                          {new Date(entry.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SETTINGS panel — super admin */}
          {activeMode === 'settings' && (
            <div className="adm-bg" style={{ flex: 1, overflowY: 'auto', background: '#f5f2ee', padding: '2rem' }}>
              <div style={{ maxWidth: 560, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <h2 className="adm-t1" style={{ fontFamily: 'Georgia, serif', fontSize: '1.15rem', color: '#1a1a1a', margin: 0 }}>Settings</h2>

                {/* Profile card */}
                <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 10, border: '1px solid #e8e4de', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#C78A35' }}>Profile</div>

                  {[
                    { label: 'Display Name', value: settingsName, set: setSettingsName, type: 'text', placeholder: 'Your name' },
                    { label: 'Email', value: settingsEmail, set: setSettingsEmail, type: 'email', placeholder: 'admin@example.com' },
                    { label: 'Username', value: settingsUsername, set: setSettingsUsername, type: 'text', placeholder: 'username' },
                  ].map(f => (
                    <label key={f.label} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa' }}>{f.label}</span>
                      <input
                        type={f.type}
                        value={f.value}
                        onChange={e => f.set(e.target.value)}
                        placeholder={f.placeholder}
                        style={{ padding: '0.65rem 0.9rem', border: '1px solid #e8e4de', borderRadius: 7, fontSize: '0.88rem', color: '#333', background: '#fafaf9', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                        onFocus={e => e.target.style.borderColor = '#063E2D'}
                        onBlur={e => e.target.style.borderColor = '#e8e4de'}
                      />
                    </label>
                  ))}

                  {settingsProfileOtpNeeded && (
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#C78A35' }}>Verification Code</span>
                      <p style={{ fontSize: '0.78rem', color: '#777', margin: 0, lineHeight: 1.5 }}>A code was sent to your current email to confirm the address change.</p>
                      <input
                        autoFocus
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={settingsProfileOtpInput}
                        onChange={e => setSettingsProfileOtpInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="6-digit code"
                        style={{ padding: '0.65rem 0.9rem', border: '1.5px solid #C78A35', borderRadius: 7, fontSize: '1rem', fontFamily: 'monospace', letterSpacing: '0.2em', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                        onFocus={e => e.target.style.borderColor = '#063E2D'}
                        onBlur={e => e.target.style.borderColor = '#C78A35'}
                      />
                    </label>
                  )}

                  {settingsError && <p style={{ fontSize: '0.8rem', color: '#A9340B', background: '#fef2f0', padding: '0.45rem 0.75rem', borderRadius: 5, margin: 0 }}>{settingsError}</p>}
                  {settingsSaved && <p className="adm-green-txt" style={{ fontSize: '0.82rem', color: '#063E2D', background: 'rgba(6,62,45,0.07)', padding: '0.45rem 0.75rem', borderRadius: 5, margin: 0 }}>Profile saved.</p>}

                  <div style={{ display: 'flex', gap: '0.6rem' }}>
                    {settingsProfileOtpNeeded && (
                      <button onClick={() => { setSettingsProfileOtpNeeded(false); setSettingsProfileOtpInput(''); setSettingsError('') }}
                        style={{ flex: 1, padding: '0.7rem', background: '#f5f2ee', border: '1px solid #e0dbd3', borderRadius: 7, cursor: 'pointer', fontSize: '0.86rem', color: '#555' }}>
                        Cancel
                      </button>
                    )}
                    <button onClick={saveSettingsProfile} disabled={settingsSaving || (settingsProfileOtpNeeded && settingsProfileOtpInput.length < 6)}
                      style={{ flex: 1, padding: '0.7rem', background: (settingsSaving || (settingsProfileOtpNeeded && settingsProfileOtpInput.length < 6)) ? '#aaa' : '#063E2D', border: 'none', borderRadius: 7, cursor: (settingsSaving || (settingsProfileOtpNeeded && settingsProfileOtpInput.length < 6)) ? 'not-allowed' : 'pointer', fontSize: '0.86rem', fontWeight: 600, color: '#fff' }}
                      onMouseEnter={e => { if (!settingsSaving && !(settingsProfileOtpNeeded && settingsProfileOtpInput.length < 6)) e.currentTarget.style.background = '#0a5538' }}
                      onMouseLeave={e => { if (!settingsSaving && !(settingsProfileOtpNeeded && settingsProfileOtpInput.length < 6)) e.currentTarget.style.background = '#063E2D' }}>
                      {settingsSaving ? 'Sending…' : settingsProfileOtpNeeded ? 'Confirm & Save' : 'Save Profile'}
                    </button>
                  </div>
                </div>

                {/* Change password card */}
                <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 10, border: '1px solid #e8e4de', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#C78A35' }}>Change Password</div>

                  {settingsPassSuccess && <p className="adm-green-txt" style={{ fontSize: '0.82rem', color: '#063E2D', background: 'rgba(6,62,45,0.07)', padding: '0.55rem 0.85rem', borderRadius: 6, margin: 0 }}>Password changed successfully.</p>}

                  {!settingsChangingPass ? (
                    <button onClick={() => { setSettingsChangingPass(true); setSettingsPassError(''); sendSettingsOtp() }}
                      style={{ padding: '0.85rem', background: 'linear-gradient(135deg, #C78A35, #b07525)', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: '0.88rem', color: '#fff', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.55rem' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'linear-gradient(135deg, #b07525, #9a6420)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'linear-gradient(135deg, #C78A35, #b07525)'}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                      Change Password
                    </button>
                  ) : !settingsOtpSent ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.7rem 0.9rem', background: '#f5f2ee', borderRadius: 8, border: '1px solid #e0dbd3' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#063E2D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, animation: 'spin 1s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                      <span style={{ fontSize: '0.84rem', color: '#444' }}>Sending verification code…</span>
                      {settingsPassError && <p style={{ fontSize: '0.8rem', color: '#A9340B', margin: 0 }}>{settingsPassError}</p>}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      <p style={{ fontSize: '0.8rem', color: '#555', margin: 0, lineHeight: 1.5 }}>Enter the verification code sent to your admin email, then set a new password.</p>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa' }}>Verification Code</span>
                        <input autoFocus type="text" inputMode="numeric" maxLength={6} value={settingsOtpInput}
                          onChange={e => setSettingsOtpInput(e.target.value.replace(/\D/g, ''))}
                          placeholder="6-digit code"
                          style={{ padding: '0.6rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '1rem', fontFamily: 'monospace', letterSpacing: '0.2em', outline: 'none', boxSizing: 'border-box', width: '100%' }}
                          onFocus={e => e.target.style.borderColor = '#063E2D'}
                          onBlur={e => e.target.style.borderColor = '#d0ccc6'} />
                      </label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa' }}>New Password</span>
                        <input type="password" value={settingsNewPass}
                          onChange={e => setSettingsNewPass(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') changeSettingsPassword() }}
                          placeholder="Enter new password"
                          style={{ padding: '0.6rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', width: '100%' }}
                          onFocus={e => e.target.style.borderColor = '#063E2D'}
                          onBlur={e => e.target.style.borderColor = '#d0ccc6'} />
                      </label>
                      {settingsPassError && <p style={{ fontSize: '0.8rem', color: '#A9340B', background: '#fef2f0', padding: '0.45rem 0.75rem', borderRadius: 5, margin: 0 }}>{settingsPassError}</p>}
                      <div style={{ display: 'flex', gap: '0.6rem' }}>
                        <button onClick={() => { setSettingsChangingPass(false); setSettingsOtpSent(false); setSettingsOtpInput(''); setSettingsNewPass(''); setSettingsPassError('') }}
                          style={{ flex: 1, padding: '0.6rem', background: '#f5f2ee', border: '1px solid #e0dbd3', borderRadius: 6, cursor: 'pointer', fontSize: '0.84rem', color: '#555' }}>
                          Cancel
                        </button>
                        <button onClick={changeSettingsPassword} disabled={settingsPassLoading}
                          style={{ flex: 1, padding: '0.6rem', background: settingsPassLoading ? '#aaa' : '#063E2D', border: 'none', borderRadius: 6, cursor: settingsPassLoading ? 'not-allowed' : 'pointer', fontSize: '0.84rem', fontWeight: 600, color: '#fff' }}
                          onMouseEnter={e => { if (!settingsPassLoading) e.currentTarget.style.background = '#0a5538' }}
                          onMouseLeave={e => { if (!settingsPassLoading) e.currentTarget.style.background = '#063E2D' }}>
                          {settingsPassLoading ? 'Saving…' : 'Save Password'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ACCOUNTS panel */}
          {activeMode === 'accounts' && (
            <div className="adm-bg" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#f5f2ee' }}>
              {/* Toolbar */}
              <div style={{ background: '#0a2d1e', padding: '0.85rem 1.5rem', flexShrink: 0, borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(255,255,255,0.55)', letterSpacing: '0.12em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <UsersIcon /> Admin Accounts
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <button onClick={() => { setShowCreateAccount(true); setNewAccName(''); setNewAccEmail(''); setNewAccPass(''); setAccFormError('') }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 600, color: '#0d2318', background: '#C78A35', border: 'none', borderRadius: 5, cursor: 'pointer', padding: '0.35rem 0.85rem', transition: 'background 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#d99a45'}
                    onMouseLeave={e => e.currentTarget.style.background = '#C78A35'}>
                    + Add Account
                  </button>
                  <button onClick={loadAccounts}
                    style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 5, cursor: 'pointer', padding: '0.35rem 0.75rem', transition: 'background 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}>
                    ↻ Refresh
                  </button>
                </div>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>
                {accountsLoading ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                    <span style={{ color: '#aaa', fontSize: '0.85rem' }}>Loading…</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxWidth: 680, margin: '0 auto' }}>
                    {accounts.map(acc => {
                      const isSuper = acc.role === 'super'
                      const isSelf  = acc.username === adminUsername
                      const accPerms = (acc.permissions || '').split(',').filter(Boolean)
                      const accIsFullAdmin = ['forms', 'page_editor', 'accounts'].every(p => accPerms.includes(p))
                      const accBadge = isSuper ? 'Super Admin' : accIsFullAdmin ? 'Admin' : 'Member'
                      return (
                        <div key={acc.id} className={`adm-card${isSuper ? '' : ' adm-card-read'}`} style={{ background: '#fff', border: `1px solid ${isSuper ? '#c9a84c' : '#e5e0d8'}`, borderLeft: `4px solid ${isSuper ? '#C78A35' : '#d0ccc6'}`, borderRadius: 8, padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
                            <div style={{ width: 40, height: 40, borderRadius: '50%', background: isSuper ? 'linear-gradient(135deg, #C78A35, #9a6420)' : '#e8e4de', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 700, color: isSuper ? '#fff' : '#999', flexShrink: 0 }}>
                              {(acc.name || acc.username).charAt(0).toUpperCase()}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <span className="adm-t1" style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1a1a1a' }}>{acc.name || '(no name)'}</span>
                                <span style={{ fontSize: '0.62rem', fontWeight: 700, color: isSuper ? '#C78A35' : '#666', background: isSuper ? 'rgba(199,138,53,0.1)' : '#f0ece5', padding: '2px 8px', borderRadius: 10, flexShrink: 0 }}>
                                  {accBadge}
                                </span>
                                {isSelf && <span style={{ fontSize: '0.62rem', color: '#aaa', fontStyle: 'italic', flexShrink: 0 }}>you</span>}
                              </div>
                              <div style={{ fontSize: '0.78rem', color: '#888', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{acc.username}</div>
                              <div style={{ fontSize: '0.67rem', color: '#bbb', marginTop: 2 }}>Added {formatDate(acc.created_at)}</div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                            <button
                              onClick={() => { setInfoModalAcc(acc); setInfoChangingPass(false); setInfoOtpSending(false); setInfoOtpSent(false); setInfoOtpInput(''); setInfoNewPass(''); setInfoPassError(''); setInfoPassSuccess(false); setInfoEditName(acc.name || ''); setInfoEditEmail(acc.email || ''); setInfoEditUsername(acc.username || ''); setInfoEditError(''); setInfoEditSaved(false) }}
                              title="Account info"
                              style={{ width: 26, height: 26, borderRadius: '50%', background: 'rgba(37,99,235,0.1)', border: '1.5px solid rgba(37,99,235,0.4)', color: '#2563eb', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 700, fontStyle: 'italic', fontFamily: 'Georgia, serif', flexShrink: 0, transition: 'background 0.15s' }}
                              onMouseEnter={e => e.currentTarget.style.background = 'rgba(37,99,235,0.2)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'rgba(37,99,235,0.1)'}>
                              i
                            </button>
                            {!isSuper && (
                              <button onClick={() => setConfirmDeleteAccId(acc.id)}
                                style={{ fontSize: '0.72rem', color: '#B84A28', background: 'rgba(184,74,40,0.07)', border: '1px solid rgba(184,74,40,0.2)', padding: '0.32rem 0.75rem', borderRadius: 5, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(184,74,40,0.16)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'rgba(184,74,40,0.07)'}>
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}

                    {accounts.length === 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem', gap: '0.75rem' }}>
                        <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#eae5de', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><UsersIcon /></div>
                        <p style={{ fontSize: '1rem', fontWeight: 600, color: '#555', margin: 0 }}>No accounts found</p>
                        <p style={{ fontSize: '0.82rem', color: '#999', margin: 0 }}>Click "+ Add Account" to create a new admin login.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Empty state */}
          {activeMode === null && (
            <div className="adm-bg" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0ece5' }}>
              <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 12, border: '1px solid #ddd8d0', boxShadow: '0 4px 24px rgba(0,0,0,0.08)', padding: '2.75rem 2.25rem', maxWidth: 360, width: '90%', textAlign: 'center' }}>
                <div style={{ width: 60, height: 60, borderRadius: '50%', background: 'linear-gradient(135deg, #0d2318, #063E2D)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.4rem', boxShadow: '0 4px 16px rgba(6,62,45,0.2)' }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="rgba(199,138,53,0.9)" strokeWidth="1.8"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </div>
                <p className="adm-t1" style={{ fontSize: '1rem', fontWeight: 600, color: '#1a1a1a', marginBottom: '0.5rem' }}>Select a section</p>
                <p style={{ fontSize: '0.83rem', color: '#888', lineHeight: 1.7 }}>
                  Open <strong className="adm-green-txt" style={{ color: '#063E2D' }}>Forms</strong> to read enquiries, or <strong className="adm-green-txt" style={{ color: '#063E2D' }}>Page Editor</strong> to edit site content.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Tag Manager Modal ── */}
      {showTagManager && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={e => { if (e.target === e.currentTarget) setShowTagManager(false) }}>
          <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 12, width: 680, maxHeight: '85vh', boxShadow: '0 8px 48px rgba(0,0,0,0.22)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem', borderBottom: '1px solid #f0ece5', flexShrink: 0 }}>
              <h3 className="adm-green-txt" style={{ fontFamily: 'Georgia, serif', fontSize: '1.05rem', color: '#063E2D', margin: 0 }}>Tag Management</h3>
              <button onClick={() => setShowTagManager(false)} style={{ background: 'none', border: 'none', fontSize: '1.1rem', cursor: 'pointer', color: '#999', padding: '0.1rem 0.3rem', lineHeight: 1 }}>✕</button>
            </div>

            {/* Body */}
            <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0 }}>

              {/* Left: tag list */}
              <div style={{ width: 210, flexShrink: 0, borderRight: '1px solid #f0ece5', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '0.65rem' }}>
                  <button
                    onClick={() => { setManagerPanel('create'); setEditingTagId(null); setEditName(''); setEditColor(TAG_COLORS[0]); setEditHidden(false); setEditIsPersonal(false) }}

                    style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', padding: '0.5rem 0.85rem', background: managerPanel === 'create' ? '#063E2D' : '#f5f2ee', color: managerPanel === 'create' ? '#fff' : '#444', border: '1px solid', borderColor: managerPanel === 'create' ? '#063E2D' : '#e0dbd3', borderRadius: 6, cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, transition: 'background 0.15s' }}>
                    <span style={{ fontSize: '1rem', lineHeight: 1 }}>+</span> New Tag
                  </button>
                </div>
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  {tags.length === 0 ? (
                    <p style={{ fontSize: '0.78rem', color: '#bbb', textAlign: 'center', padding: '1rem 0.75rem' }}>No tags yet. Create one!</p>
                  ) : tags.map(tag => {
                    const isSelected = editingTagId === tag.id && managerPanel === 'edit'
                    return (
                      <button key={tag.id}
                        onClick={() => { setManagerPanel('edit'); setEditingTagId(tag.id); setEditName(tag.name); setEditColor(tag.color); setEditHidden(!!tag.hidden); setEditIsPersonal(!!tag.is_personal) }}
                        style={{ width: '100%', textAlign: 'left', padding: '0.6rem 0.85rem', border: 'none', borderLeft: isSelected ? '3px solid #C78A35' : '3px solid transparent', background: isSelected ? 'rgba(6,62,45,0.06)' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.55rem', transition: 'background 0.12s' }}
                        onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = '#faf8f5' }}
                        onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent' }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: tag.color, flexShrink: 0 }} />
                        <span style={{ fontSize: '0.84rem', color: '#333', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{tag.name}</span>
                        {!!tag.is_personal && <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#bbb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>}
                        {!!tag.hidden && <span style={{ fontSize: '0.6rem', color: '#bbb', fontWeight: 600, flexShrink: 0 }}>hidden</span>}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Right: edit / create panel */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>

                {managerPanel === 'none' && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '0.5rem' }}>
                    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#d0ccc6" strokeWidth="1.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
                    <p style={{ fontSize: '0.88rem', color: '#aaa', margin: 0 }}>Select a tag to edit</p>
                    <p style={{ fontSize: '0.75rem', color: '#ccc', margin: 0 }}>or click New Tag to create one</p>
                  </div>
                )}

                {(managerPanel === 'create' || managerPanel === 'edit') && (() => {
                  const editingTag      = tags.find(t => t.id === editingTagId)
                  const canEditThisTag  = managerPanel === 'create' || isSuperAdmin || editingTag?.created_by === adminUsername
                  const canToggleHidden = isSuperAdmin || editingTag?.created_by === adminUsername
                  const canTogglePersonal = isTagAdmin && (isSuperAdmin || editingTag?.created_by === adminUsername)
                  return (
                  <>
                    {!canEditThisTag && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 0.75rem', background: '#faf8f5', border: '1px solid #e8e4de', borderRadius: 6, marginBottom: '1rem' }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                        <span style={{ fontSize: '0.78rem', color: '#999' }}>This tag was created by an admin — view only</span>
                      </div>
                    )}

                    <div style={{ marginBottom: '1.3rem' }}>
                      <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555', marginBottom: '0.4rem' }}>Tag Name</label>
                      <input
                        autoFocus
                        value={editName}
                        onChange={e => canEditThisTag && setEditName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' && canEditThisTag) managerPanel === 'create' ? createTag() : saveTagEdit() }}
                        placeholder="e.g. Urgent, Replied, Follow-up…"
                        readOnly={!canEditThisTag}
                        style={{ width: '100%', padding: '0.65rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '0.9rem', boxSizing: 'border-box', outline: 'none', background: canEditThisTag ? '#fff' : '#fafaf9', color: canEditThisTag ? '#1a1a1a' : '#888' }}
                        onFocus={e => { if (canEditThisTag) e.target.style.borderColor = '#063E2D' }}
                        onBlur={e => e.target.style.borderColor = '#d0ccc6'}
                      />
                    </div>

                    <div style={{ marginBottom: '1.3rem' }}>
                      <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555', marginBottom: '0.5rem' }}>Colour</label>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {TAG_COLORS.map(c => (
                          <button key={c} onClick={() => canEditThisTag && setEditColor(c)}
                            style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: editColor === c ? '3px solid #1a1a1a' : '3px solid transparent', cursor: canEditThisTag ? 'pointer' : 'default', boxSizing: 'border-box', transition: 'border 0.15s', opacity: canEditThisTag ? 1 : 0.6 }} />
                        ))}
                      </div>
                      <div style={{ marginTop: '0.65rem' }}>
                        <span style={{ display: 'inline-block', fontSize: '0.75rem', fontWeight: 600, color: '#fff', background: editColor, padding: '3px 10px', borderRadius: 12 }}>{editName || 'Preview'}</span>
                      </div>
                    </div>

                    {(managerPanel === 'create' || canToggleHidden) && (
                      <div style={{ marginBottom: '1.4rem' }}>
                        <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555', marginBottom: '0.55rem' }}>Show in Sidebar</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <button onClick={() => setEditHidden(h => !h)}
                            style={{ width: 42, height: 24, borderRadius: 12, background: editHidden ? '#ddd' : '#063E2D', border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
                            <span style={{ position: 'absolute', top: 3, left: editHidden ? 3 : 21, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
                          </button>
                          <span style={{ fontSize: '0.82rem', color: '#555' }}>{editHidden ? 'Hidden from sidebar dropdown' : 'Visible in sidebar dropdown'}</span>
                        </div>
                      </div>
                    )}

                    {managerPanel === 'edit' && canTogglePersonal && (
                      <div style={{ marginBottom: '1.4rem' }}>
                        <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555', marginBottom: '0.55rem' }}>Personal Tag</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <button onClick={() => setEditIsPersonal(p => !p)}
                            style={{ width: 42, height: 24, borderRadius: 12, background: editIsPersonal ? '#063E2D' : '#ddd', border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
                            <span style={{ position: 'absolute', top: 3, left: editIsPersonal ? 21 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
                          </button>
                          <span style={{ fontSize: '0.82rem', color: '#555' }}>{editIsPersonal ? 'Only visible to you' : 'Visible to all accounts'}</span>
                        </div>
                      </div>
                    )}

                    {managerPanel === 'create' && isTagAdmin && (
                      <div style={{ marginBottom: '1.4rem' }}>
                        <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555', marginBottom: '0.55rem' }}>Personal Tag</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <button onClick={() => setEditIsPersonal(p => !p)}
                            style={{ width: 42, height: 24, borderRadius: 12, background: editIsPersonal ? '#063E2D' : '#ddd', border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
                            <span style={{ position: 'absolute', top: 3, left: editIsPersonal ? 21 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
                          </button>
                          <span style={{ fontSize: '0.82rem', color: '#555' }}>{editIsPersonal ? 'Only visible to you' : 'Visible to all accounts'}</span>
                        </div>
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {managerPanel === 'create' ? (
                        <button onClick={createTag} disabled={!editName.trim()}
                          style={{ padding: '0.72rem', background: editName.trim() ? '#063E2D' : '#d0ccc6', border: 'none', borderRadius: 6, cursor: editName.trim() ? 'pointer' : 'not-allowed', fontSize: '0.88rem', fontWeight: 600, color: '#fff', transition: 'background 0.15s' }}
                          onMouseEnter={e => { if (editName.trim()) e.currentTarget.style.background = '#0a5538' }}
                          onMouseLeave={e => { if (editName.trim()) e.currentTarget.style.background = '#063E2D' }}>
                          Create Tag
                        </button>
                      ) : canEditThisTag ? (
                        <>
                          <button onClick={saveTagEdit} disabled={!editName.trim()}
                            style={{ padding: '0.72rem', background: editName.trim() ? '#063E2D' : '#d0ccc6', border: 'none', borderRadius: 6, cursor: editName.trim() ? 'pointer' : 'not-allowed', fontSize: '0.88rem', fontWeight: 600, color: '#fff', transition: 'background 0.15s' }}
                            onMouseEnter={e => { if (editName.trim()) e.currentTarget.style.background = '#0a5538' }}
                            onMouseLeave={e => { if (editName.trim()) e.currentTarget.style.background = '#063E2D' }}>
                            Save Changes
                          </button>
                          {isTagAdmin && <button onClick={() => editingTagId !== null && setConfirmDeleteTagId(editingTagId)}
                            style={{ padding: '0.72rem', background: '#fff', border: '1px solid #f0c0b0', borderRadius: 6, cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600, color: '#B84A28', transition: 'background 0.15s' }}
                            onMouseEnter={e => e.currentTarget.style.background = '#fef2f0'}
                            onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                            Delete Tag
                          </button>}
                        </>
                      ) : null}
                    </div>
                  </>
                  )
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Tag Confirmation ── */}
      {confirmDeleteTagId !== null && (() => {
        const tag = tags.find(t => t.id === confirmDeleteTagId)
        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={e => { if (e.target === e.currentTarget) setConfirmDeleteTagId(null) }}>
            <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 12, padding: '2rem', width: 360, boxShadow: '0 8px 48px rgba(0,0,0,0.25)', textAlign: 'center' }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#fef2f0', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.1rem' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#B84A28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              </div>
              <h4 className="adm-t1" style={{ fontFamily: 'Georgia, serif', fontSize: '1rem', color: '#1a1a1a', margin: '0 0 0.5rem' }}>Delete "{tag?.name}"?</h4>
              <p style={{ fontSize: '0.82rem', color: '#888', lineHeight: 1.6, margin: '0 0 1.5rem' }}>
                This tag will be permanently removed and unassigned from all forms. This cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button onClick={() => setConfirmDeleteTagId(null)}
                  style={{ flex: 1, padding: '0.7rem', background: '#f5f2ee', border: '1px solid #e0dbd3', borderRadius: 6, cursor: 'pointer', fontSize: '0.85rem', color: '#555', fontWeight: 500 }}>
                  Cancel
                </button>
                <button onClick={() => deleteTag(confirmDeleteTagId)}
                  style={{ flex: 1, padding: '0.7rem', background: '#B84A28', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#9a3620'}
                  onMouseLeave={e => e.currentTarget.style.background = '#B84A28'}>
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Create Account Modal ── */}
      {showCreateAccount && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={e => { if (e.target === e.currentTarget) setShowCreateAccount(false) }}>
          <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 12, width: 440, boxShadow: '0 8px 48px rgba(0,0,0,0.22)', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem', borderBottom: '1px solid #f0ece5' }}>
              <h3 className="adm-green-txt" style={{ fontFamily: 'Georgia, serif', fontSize: '1.05rem', color: '#063E2D', margin: 0 }}>Create Admin Account</h3>
              <button onClick={() => setShowCreateAccount(false)} style={{ background: 'none', border: 'none', fontSize: '1.1rem', cursor: 'pointer', color: '#999', padding: '0.1rem 0.3rem', lineHeight: 1 }}>✕</button>
            </div>

            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555' }}>Name</span>
                <input
                  autoFocus
                  value={newAccName}
                  onChange={e => setNewAccName(e.target.value)}
                  placeholder="e.g. Jane Smith"
                  style={{ padding: '0.62rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', width: '100%' }}
                  onFocus={e => e.target.style.borderColor = '#063E2D'}
                  onBlur={e => e.target.style.borderColor = '#d0ccc6'}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555' }}>Username <span style={{ color: '#B84A28' }}>*</span></span>
                <input
                  value={newAccUsername}
                  onChange={e => setNewAccUsername(e.target.value)}
                  placeholder="e.g. janesmith"
                  style={{ padding: '0.62rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', width: '100%' }}
                  onFocus={e => e.target.style.borderColor = '#063E2D'}
                  onBlur={e => e.target.style.borderColor = '#d0ccc6'}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555' }}>Email <span style={{ color: '#B84A28' }}>*</span><span style={{ fontSize: '0.62rem', fontWeight: 400, letterSpacing: 0, textTransform: 'none', color: '#aaa', marginLeft: '0.4rem' }}>2FA codes sent here</span></span>
                <input
                  type="email"
                  value={newAccEmail}
                  onChange={e => setNewAccEmail(e.target.value)}
                  placeholder="jane@example.com"
                  style={{ padding: '0.62rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', width: '100%' }}
                  onFocus={e => e.target.style.borderColor = '#063E2D'}
                  onBlur={e => e.target.style.borderColor = '#d0ccc6'}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555' }}>Password <span style={{ color: '#B84A28' }}>*</span></span>
                <input
                  type="password"
                  value={newAccPass}
                  onChange={e => setNewAccPass(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') createAccount() }}
                  placeholder="Choose a strong password"
                  style={{ padding: '0.62rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', width: '100%' }}
                  onFocus={e => e.target.style.borderColor = '#063E2D'}
                  onBlur={e => e.target.style.borderColor = '#d0ccc6'}
                />
              </label>

              {accFormError && (
                <p style={{ fontSize: '0.82rem', color: '#A9340B', background: '#fef2f0', padding: '0.55rem 0.85rem', borderRadius: 5, margin: 0 }}>{accFormError}</p>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem' }}>
                <button onClick={() => setShowCreateAccount(false)}
                  style={{ flex: 1, padding: '0.72rem', background: '#f5f2ee', border: '1px solid #e0dbd3', borderRadius: 6, cursor: 'pointer', fontSize: '0.88rem', color: '#555', fontWeight: 500 }}>
                  Cancel
                </button>
                <button onClick={createAccount} disabled={accFormLoading}
                  style={{ flex: 1, padding: '0.72rem', background: accFormLoading ? '#aaa' : '#063E2D', border: 'none', borderRadius: 6, cursor: accFormLoading ? 'not-allowed' : 'pointer', fontSize: '0.88rem', fontWeight: 600, color: '#fff', transition: 'background 0.15s' }}
                  onMouseEnter={e => { if (!accFormLoading) e.currentTarget.style.background = '#0a5538' }}
                  onMouseLeave={e => { if (!accFormLoading) e.currentTarget.style.background = '#063E2D' }}>
                  {accFormLoading ? 'Creating…' : 'Create Account'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Account Info Modal ── */}
      {infoModalAcc && (() => {
        const allPerms = ['forms', 'page_editor', 'accounts']
        const modalPerms = (infoModalAcc.permissions || '').split(',').filter(Boolean)
        const isFullAdmin = allPerms.every(p => modalPerms.includes(p))
        const roleBadge = infoModalAcc.role === 'super' ? 'Super Admin' : isFullAdmin ? 'Admin' : 'Member'
        const roleBadgeGold = infoModalAcc.role === 'super'
        const mLabel: React.CSSProperties = { fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#aaa', marginBottom: '0.3rem' }
        const mField: React.CSSProperties = { padding: '0.65rem 0.9rem', border: '1px solid #e8e4de', borderRadius: 7, fontSize: '0.88rem', color: '#333', background: '#fafaf9' }
        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
            onClick={e => { if (e.target === e.currentTarget) { setInfoModalAcc(null); setInfoChangingPass(false) } }}>
            <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 440, boxShadow: '0 8px 48px rgba(0,0,0,0.22)', maxHeight: '90vh', overflowY: 'auto' }}>

              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.4rem 1.5rem 1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                  <div style={{ width: 50, height: 50, borderRadius: '50%', background: infoModalAcc.role === 'super' ? 'linear-gradient(135deg, #C78A35, #9a6420)' : '#e8e4de', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.15rem', fontWeight: 700, color: infoModalAcc.role === 'super' ? '#fff' : '#999', flexShrink: 0 }}>
                    {(infoModalAcc.name || infoModalAcc.username).charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontFamily: 'Georgia, serif', fontSize: '1.05rem', fontWeight: 700, color: '#1a1a1a', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {infoModalAcc.name || infoModalAcc.username}
                      </span>
                      <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: roleBadgeGold ? '#9a6420' : '#555', background: roleBadgeGold ? 'rgba(199,138,53,0.12)' : '#f0ece5', border: `1px solid ${roleBadgeGold ? 'rgba(199,138,53,0.35)' : '#e0dbd3'}`, padding: '3px 10px', borderRadius: 12 }}>
                        {roleBadge}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#aaa', marginTop: 2 }}>Account Details</div>
                  </div>
                </div>
                <button onClick={() => { setInfoModalAcc(null); setInfoChangingPass(false); setInfoOtpSent(false); setInfoOtpInput(''); setInfoNewPass(''); setInfoPassError('') }}
                  style={{ width: 32, height: 32, borderRadius: '50%', background: '#f5f2ee', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#777', fontSize: '0.9rem', flexShrink: 0 }}>✕</button>
              </div>

              <div style={{ height: 1, background: '#f0ece5', margin: '0 1.5rem' }} />

              {/* Body */}
              <div style={{ padding: '1.2rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

                {/* Name */}
                <div>
                  <div style={mLabel}>Name</div>
                  {isSuperAdmin && infoModalAcc.role !== 'super' ? (
                    <input value={infoEditName} onChange={e => setInfoEditName(e.target.value)}
                      style={{ ...mField, width: '100%', outline: 'none', boxSizing: 'border-box' }}
                      onFocus={e => e.target.style.borderColor = '#063E2D'}
                      onBlur={e => e.target.style.borderColor = '#e8e4de'} />
                  ) : (
                    <div style={mField}>{infoModalAcc.name || '—'}</div>
                  )}
                </div>

                {/* Username */}
                <div>
                  <div style={mLabel}>Username</div>
                  {isSuperAdmin && infoModalAcc.role !== 'super' ? (
                    <input value={infoEditUsername} onChange={e => setInfoEditUsername(e.target.value)}
                      style={{ ...mField, width: '100%', outline: 'none', boxSizing: 'border-box' }}
                      onFocus={e => e.target.style.borderColor = '#063E2D'}
                      onBlur={e => e.target.style.borderColor = '#e8e4de'} />
                  ) : (
                    <div style={{ ...mField, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>{infoModalAcc.username}</span>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ccc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>
                    </div>
                  )}
                </div>

                {/* Email */}
                <div>
                  <div style={mLabel}>Email</div>
                  {isSuperAdmin && infoModalAcc.role !== 'super' ? (
                    <input type="email" value={infoEditEmail} onChange={e => setInfoEditEmail(e.target.value)}
                      style={{ ...mField, width: '100%', outline: 'none', boxSizing: 'border-box' }}
                      onFocus={e => e.target.style.borderColor = '#063E2D'}
                      onBlur={e => e.target.style.borderColor = '#e8e4de'} />
                  ) : (
                    <div style={{ ...mField, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>{infoModalAcc.email || '—'}</span>
                      <span style={{ color: '#ccc', fontSize: '1rem', fontFamily: 'monospace' }}>@</span>
                    </div>
                  )}
                </div>

                {/* Password */}
                <div>
                  <div style={mLabel}>Password</div>
                  <div style={mField}>
                    <span style={{ fontFamily: 'monospace', letterSpacing: '0.14em', color: '#555', fontSize: '1.05rem' }}>••••••••••••</span>
                  </div>
                </div>

                {/* Date Added */}
                <div>
                  <div style={mLabel}>Date Added</div>
                  <div style={{ ...mField, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    <span>Joined: {formatDate(infoModalAcc.created_at)}</span>
                  </div>
                </div>

                {/* Permissions */}
                {(adminRole === 'super' || canAccounts) && infoModalAcc.role !== 'super' && (() => {
                  const perms = (infoModalAcc.permissions || '').split(',').filter(Boolean)
                  const isSelf = infoModalAcc.username === adminUsername
                  const canEdit = adminRole === 'super' || !isSelf
                  const canGrantAccounts = adminRole === 'super'
                  const applyPermChange = async (next: string[]) => {
                    if (!canEdit) return
                    setPermsSaving(true)
                    const res = await fetch(`/api/auth/users/${infoModalAcc.id}/permissions`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                      body: JSON.stringify({ permissions: next }),
                    })
                    const data = await res.json()
                    if (res.ok) {
                      const updated = { ...infoModalAcc, permissions: data.permissions }
                      setInfoModalAcc(updated)
                      setAccounts(prev => prev.map(a => a.id === infoModalAcc.id ? updated : a))
                    }
                    setPermsSaving(false)
                  }
                  const toggle = (perm: string) => {
                    const next = perms.includes(perm) ? perms.filter(p => p !== perm) : [...perms, perm]
                    applyPermChange(next)
                  }
                  const isAdmin = allPerms.every(p => perms.includes(p))
                  const setAll = (on: boolean) => applyPermChange(on ? allPerms : [])
                  const chip = (on: boolean, clickable: boolean, gold = false): React.CSSProperties => ({
                    padding: '0.32rem 0.75rem', borderRadius: 20, whiteSpace: 'nowrap', fontSize: '0.75rem', fontWeight: 600,
                    border: `1.5px solid ${on ? (gold ? '#A9340B' : '#063E2D') : '#e0dbd3'}`,
                    background: on ? (gold ? 'rgba(169,52,11,0.13)' : '#063E2D') : (darkMode ? 'rgba(255,255,255,0.05)' : '#f9f8f7'),
                    color: on ? (gold ? '#A9340B' : '#fff') : '#aaa',
                    cursor: clickable ? 'pointer' : 'default',
                    opacity: clickable ? 1 : 0.65,
                    display: 'flex', alignItems: 'center', gap: '0.3rem',
                  })
                  return (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                        <div style={mLabel}>Permissions</div>
                        <div style={{ fontSize: '0.68rem', color: '#aaa', fontWeight: 500 }}>Active Permissions</div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'nowrap' }}>
                        <button onClick={() => canGrantAccounts && setAll(!isAdmin)} style={chip(isAdmin, canGrantAccounts, true)}>
                          {isAdmin && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
                          Admin
                        </button>
                        {(['accounts', 'forms', 'page_editor'] as const).map(perm => {
                          const on = perms.includes(perm)
                          const clickable = perm === 'accounts' ? canGrantAccounts : canEdit
                          const label = perm === 'page_editor' ? 'Page Editor' : perm.charAt(0).toUpperCase() + perm.slice(1)
                          return (
                            <button key={perm} onClick={() => clickable && toggle(perm)} style={chip(on, clickable)}>
                              {on && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
                              {label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })()}

                {/* Change password — super admin only */}
                {isSuperAdmin && infoPassSuccess && (
                  <p className="adm-green-txt" style={{ fontSize: '0.82rem', color: '#063E2D', background: 'rgba(6,62,45,0.07)', padding: '0.55rem 0.85rem', borderRadius: 6, margin: 0 }}>Password changed successfully.</p>
                )}

                {isSuperAdmin && (
                  !infoChangingPass ? (
                  <button onClick={() => { setInfoChangingPass(true); setInfoPassError(''); sendChangePassOtp() }}
                    style={{ padding: '0.85rem', background: 'linear-gradient(135deg, #C78A35, #b07525)', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: '0.88rem', color: '#fff', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.55rem', marginTop: '0.1rem' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'linear-gradient(135deg, #b07525, #9a6420)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'linear-gradient(135deg, #C78A35, #b07525)'}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    Change Password
                  </button>
                ) : !infoOtpSent ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.7rem 0.9rem', background: '#f5f2ee', borderRadius: 8, border: '1px solid #e0dbd3' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#063E2D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, animation: 'spin 1s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                    <span style={{ fontSize: '0.84rem', color: '#444' }}>Sending verification code to admin email…</span>
                    {infoPassError && <p style={{ fontSize: '0.8rem', color: '#A9340B', margin: 0 }}>{infoPassError}</p>}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <p style={{ fontSize: '0.8rem', color: '#555', margin: 0, lineHeight: 1.5 }}>A verification code was sent to the admin email. Enter it below along with the new password.</p>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa' }}>Verification Code</span>
                      <input
                        autoFocus
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={infoOtpInput}
                        onChange={e => setInfoOtpInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="6-digit code"
                        style={{ padding: '0.6rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '1rem', fontFamily: 'monospace', letterSpacing: '0.2em', outline: 'none', boxSizing: 'border-box', width: '100%' }}
                        onFocus={e => e.target.style.borderColor = '#063E2D'}
                        onBlur={e => e.target.style.borderColor = '#d0ccc6'}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa' }}>New Password</span>
                      <input
                        type="password"
                        value={infoNewPass}
                        onChange={e => setInfoNewPass(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') changePassword(infoModalAcc.id) }}
                        placeholder="Enter new password"
                        style={{ padding: '0.6rem 0.85rem', border: '1.5px solid #d0ccc6', borderRadius: 6, fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', width: '100%' }}
                        onFocus={e => e.target.style.borderColor = '#063E2D'}
                        onBlur={e => e.target.style.borderColor = '#d0ccc6'}
                      />
                    </label>
                    {infoPassError && <p style={{ fontSize: '0.8rem', color: '#A9340B', background: '#fef2f0', padding: '0.45rem 0.75rem', borderRadius: 5, margin: 0 }}>{infoPassError}</p>}
                    <div style={{ display: 'flex', gap: '0.6rem' }}>
                      <button onClick={() => { setInfoChangingPass(false); setInfoOtpSent(false); setInfoOtpInput(''); setInfoNewPass(''); setInfoPassError('') }}
                        style={{ flex: 1, padding: '0.6rem', background: '#f5f2ee', border: '1px solid #e0dbd3', borderRadius: 6, cursor: 'pointer', fontSize: '0.84rem', color: '#555' }}>
                        Cancel
                      </button>
                      <button onClick={() => changePassword(infoModalAcc.id)} disabled={infoPassLoading}
                        style={{ flex: 1, padding: '0.6rem', background: infoPassLoading ? '#aaa' : '#063E2D', border: 'none', borderRadius: 6, cursor: infoPassLoading ? 'not-allowed' : 'pointer', fontSize: '0.84rem', fontWeight: 600, color: '#fff' }}
                        onMouseEnter={e => { if (!infoPassLoading) e.currentTarget.style.background = '#0a5538' }}
                        onMouseLeave={e => { if (!infoPassLoading) e.currentTarget.style.background = '#063E2D' }}>
                        {infoPassLoading ? 'Saving…' : 'Save Password'}
                      </button>
                    </div>
                  </div>
                )
                )}

                {/* Save profile — super admin editing non-super account */}
                {isSuperAdmin && infoModalAcc.role !== 'super' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {infoEditError && <p style={{ fontSize: '0.8rem', color: '#A9340B', background: '#fef2f0', padding: '0.45rem 0.75rem', borderRadius: 5, margin: 0 }}>{infoEditError}</p>}
                    {infoEditSaved && <p className="adm-green-txt" style={{ fontSize: '0.82rem', color: '#063E2D', background: 'rgba(6,62,45,0.07)', padding: '0.45rem 0.75rem', borderRadius: 5, margin: 0 }}>Profile saved.</p>}
                    <button onClick={() => saveAccountProfile(infoModalAcc.id)} disabled={infoEditSaving}
                      style={{ padding: '0.72rem', background: infoEditSaving ? '#aaa' : '#063E2D', border: 'none', borderRadius: 8, cursor: infoEditSaving ? 'not-allowed' : 'pointer', fontSize: '0.88rem', fontWeight: 600, color: '#fff', transition: 'background 0.15s' }}
                      onMouseEnter={e => { if (!infoEditSaving) e.currentTarget.style.background = '#0a5538' }}
                      onMouseLeave={e => { if (!infoEditSaving) e.currentTarget.style.background = '#063E2D' }}>
                      {infoEditSaving ? 'Saving…' : 'Save Profile'}
                    </button>
                  </div>
                )}

              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Remove Account Confirmation ── */}
      {confirmDeleteAccId !== null && (() => {
        const acc = accounts.find(a => a.id === confirmDeleteAccId)
        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={e => { if (e.target === e.currentTarget) setConfirmDeleteAccId(null) }}>
            <div className="adm-card adm-card-read" style={{ background: '#fff', borderRadius: 12, padding: '2rem', width: 360, boxShadow: '0 8px 48px rgba(0,0,0,0.25)', textAlign: 'center' }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#fef2f0', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.1rem' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#B84A28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              </div>
              <h4 className="adm-t1" style={{ fontFamily: 'Georgia, serif', fontSize: '1rem', color: '#1a1a1a', margin: '0 0 0.5rem' }}>Remove "{acc?.name || acc?.email}"?</h4>
              <p style={{ fontSize: '0.82rem', color: '#888', lineHeight: 1.6, margin: '0 0 1.5rem' }}>
                This account will be permanently deleted and will no longer be able to log in. This cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button onClick={() => setConfirmDeleteAccId(null)}
                  style={{ flex: 1, padding: '0.7rem', background: '#f5f2ee', border: '1px solid #e0dbd3', borderRadius: 6, cursor: 'pointer', fontSize: '0.85rem', color: '#555', fontWeight: 500 }}>
                  Cancel
                </button>
                <button onClick={() => deleteAccount(confirmDeleteAccId)}
                  style={{ flex: 1, padding: '0.7rem', background: '#B84A28', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#9a3620'}
                  onMouseLeave={e => e.currentTarget.style.background = '#B84A28'}>
                  Yes, Remove
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
