import { useCallback, useEffect, useState } from 'react'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  })
  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.message || data.error || `Request failed (${response.status})`)
    error.status = response.status
    throw error
  }
  return data
}

function getUser(data) {
  return data?.user || data?.currentUser || data
}

function AuthForm({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const registering = mode === 'register'
      const data = await api(`/api/auth/${registering ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(registering ? { name: name.trim(), email: email.trim(), password } : { email: email.trim(), password }),
      })
      onAuthenticated(getUser(data))
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <a className="brand" href="#top" aria-label="SecureVault home"><span className="brand-mark">S</span>SecureVault</a>
      <section className="auth-card">
        <h1>{mode === 'login' ? 'Welcome back.' : 'Create your account.'}</h1>
        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError('') }} type="button">Sign in</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError('') }} type="button">Create account</button>
        </div>
        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'register' && <label>Your name<input autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Alex Morgan" required /></label>}
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
          <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in to SecureVault' : 'Create account'} <span aria-hidden="true">→</span></button>
        </form>
        <p className="secure-note"><span aria-hidden="true">⌑</span> Your notes are shared with your signed-in team.</p>
      </section>
    </main>
  )
}

function formatDate(value) {
  if (!value) return 'Just now'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently updated'
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date)
}

export default function WorkspaceDashboard() {
  const previewMode = new URLSearchParams(window.location.search).get('preview') === '1'
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [notes, setNotes] = useState([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (previewMode) {
      setUser({ name: 'Alex Morgan', email: 'alex@example.com' })
      setNotes([
        { id: 'preview-1', title: 'Friday demo plan', body: 'Polish the shared notes board, check the login flow, and decide who will present each feature.', authorName: 'Alex Morgan', updatedAt: new Date().toISOString() },
        { id: 'preview-2', title: 'Ideas for the next sprint', body: 'Add note labels, invite teammates by email, and make recent updates easier to spot.', authorName: 'Jordan Lee', updatedAt: new Date(Date.now() - 86400000).toISOString() },
        { id: 'preview-3', title: 'Meeting agenda', body: '1. Review the API integration\n2. Walk through the main user flows\n3. Collect feedback', authorName: 'Sam Chen', updatedAt: new Date(Date.now() - 172800000).toISOString() },
      ])
      setAuthChecked(true)
      return
    }
    let alive = true
    api('/api/auth/me').then(data => { if (alive) setUser(getUser(data)) }).catch(() => { }).finally(() => { if (alive) setAuthChecked(true) })
    return () => { alive = false }
  }, [previewMode])

  const loadNotes = useCallback(async (quiet = false) => {
    if (previewMode) return
    if (!quiet) setLoading(true)
    setError('')
    try {
      const data = await api('/api/notes')
      setNotes(Array.isArray(data) ? data : data.notes || [])
    } catch (err) {
      if (err.status === 401) setUser(null)
      else setError(err.message || 'Could not load the shared notes.')
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [previewMode])

  useEffect(() => { if (user) loadNotes() }, [user, loadNotes])

  function resetForm() {
    setTitle(''); setBody(''); setEditingId(null); setError('')
  }

  async function handleSave(event) {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) { setError('Please enter a title for your note.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      const editing = editingId !== null
      if (previewMode) {
        const previewNote = { id: editing ? editingId : `preview-${Date.now()}`, title: cleanTitle, body: body.trim(), authorName: 'Alex Morgan', updatedAt: new Date().toISOString() }
        setNotes(current => editing ? current.map(note => note.id === editingId ? previewNote : note) : [previewNote, ...current])
        resetForm()
        setNotice(editing ? 'Preview note updated.' : 'Preview note added. This change is only on this page.')
        setSaving(false)
        return
      }
      await api(editing ? `/api/notes/${encodeURIComponent(editingId)}` : '/api/notes', {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify({ title: cleanTitle, body: body.trim() }),
      })
      resetForm()
      setNotice(editing ? 'Note updated.' : 'Note added to the board.')
      await loadNotes(true)
    } catch (err) {
      if (err.status === 401) setUser(null)
      else setError(err.status === 404 ? 'This note no longer exists. Refresh the board and try again.' : err.message || 'Could not save your note.')
    } finally { setSaving(false) }
  }

  async function handleDelete(note) {
    if (!window.confirm(`Delete “${note.title}”? This removes it for everyone.`)) return
    setError(''); setNotice('')
    if (previewMode) {
      setNotes(current => current.filter(item => item.id !== note.id))
      if (editingId === note.id) resetForm()
      setNotice('Preview note deleted. This change is only on this page.')
      return
    }
    try {
      await api(`/api/notes/${encodeURIComponent(note.id)}`, { method: 'DELETE' })
      if (editingId === note.id) resetForm()
      setNotice('Note deleted from the shared board.')
      await loadNotes(true)
    } catch (err) {
      if (err.status === 401) setUser(null)
      else setError(err.status === 404 ? 'This note was already deleted. Refreshing the board.' : err.message || 'Could not delete this note.')
      if (err.status === 404) await loadNotes(true)
    }
  }

  async function handleLogout() {
    try { await api('/api/auth/logout', { method: 'POST' }) } catch { /* Clear local session even if the server session has expired. */ }
    setUser(null); setNotes([]); resetForm()
  }

  if (!authChecked) return <main className="boot-screen"><span className="brand-mark">S</span><p>Opening your workspace…</p></main>
  if (!user) return <AuthForm onAuthenticated={setUser} />

  const visibleNotes = notes.filter(note => `${note.title} ${note.body}`.toLowerCase().includes(search.toLowerCase()))
  const displayName = user.name || user.displayName || user.email?.split('@')[0] || 'Teammate'

  return (
    <div className="app-shell">
      <main className="main-area" id="top">
        <header className="topbar"><a className="brand" href="#top"><span className="brand-mark">S</span>SecureVault</a><div className="topbar-right"><span className={previewMode ? 'live-indicator preview-indicator' : 'live-indicator'}><i /> {previewMode ? 'Local preview' : 'Shared board'}</span><button className="signout-button" onClick={handleLogout} type="button"><span aria-hidden="true">↗</span> Sign out</button></div></header>
        <div className="content-wrap">
          <section className="page-heading"><div><h1>Shared notes<span className="heading-period">.</span></h1></div><button className="refresh-button" onClick={() => loadNotes()} disabled={loading}><span className={loading ? 'refresh-glyph spinning' : 'refresh-glyph'}>↻</span> Refresh board</button></section>
          <section className="workspace-grid">
            <div className="notes-column"><div className="notes-toolbar"><div><h2>All notes <span className="count-pill">{notes.length}</span></h2></div><label className="search-box"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes…" aria-label="Search notes" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label></div>
              {error && <div className="alert-banner" role="alert"><span>!</span>{error}</div>}{notice && <div className="notice-banner" role="status"><span>✓</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
              {loading ? <div className="empty-state"><span className="loader" /><h3>Loading your notes</h3><p>Getting the latest from your team…</p></div> : visibleNotes.length ? <div className="notes-grid">{visibleNotes.map((note, index) => <article className={`note-card note-tone-${index % 4}`} key={note.id}><div className="note-card-top"><span className="note-mark">✳</span><div className="note-actions"><button type="button" className="icon-button" onClick={() => { setEditingId(note.id); setTitle(note.title); setBody(note.body || ''); setError(''); setNotice(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }} aria-label={`Edit ${note.title}`} title="Edit note">↗</button><button type="button" className="icon-button delete-button" onClick={() => handleDelete(note)} aria-label={`Delete ${note.title}`} title="Delete note">×</button></div></div><h3>{note.title}</h3><p className="note-body">{note.body || <span className="muted">No additional details.</span>}</p><div className="note-meta"><span className="note-author"><i>{(note.authorName || note.userName || 'T').slice(0, 1).toUpperCase()}</i>{note.authorName || note.userName || 'Team note'}</span><time>{formatDate(note.updatedAt || note.createdAt)}</time></div></article>)}</div> : <div className="empty-state"><span className="empty-icon">✳</span><h3>{search ? 'No notes found' : 'A fresh page.'}</h3><p>{search ? 'Try another search term.' : 'Add the first note and get the conversation started.'}</p>{search && <button className="text-button" onClick={() => setSearch('')}>Clear search</button>}</div>}
            </div>
            <aside className="composer-card"><div className="composer-heading"><span className="composer-icon">{editingId !== null ? '↗' : '+'}</span><div><h2>{editingId !== null ? 'Edit note' : 'Add a note'}</h2><p>{editingId !== null ? 'Make an update for everyone.' : 'Share an idea with your team.'}</p></div></div><form className="note-form" onSubmit={handleSave}><label htmlFor="note-title">Title <span>REQUIRED</span></label><input id="note-title" value={title} onChange={e => setTitle(e.target.value)} placeholder="Give your note a name" maxLength={120} required /><label htmlFor="note-body">Your note</label><textarea id="note-body" value={body} onChange={e => setBody(e.target.value)} placeholder="Write something worth sharing…" rows={7} maxLength={5000} /><div className="character-count">{body.length} / 5000</div>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button save-button" type="submit" disabled={saving}>{saving ? 'Saving…' : editingId !== null ? 'Save changes' : 'Add to shared notes'} <span>→</span></button>{editingId !== null && <button className="cancel-button" type="button" onClick={resetForm}>Cancel editing</button>}</form><div className="composer-footnote"><span>⌑</span> Shared with everyone in this workspace</div></aside>
          </section>
          <footer className="page-footer"><span>SecureVault All Rights Reserved.</span><span>Changes appear after you refresh the board.</span></footer>
        </div>
      </main>
    </div>
  )
}
