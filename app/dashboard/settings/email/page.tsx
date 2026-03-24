'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'

export default function EmailSettingsPage() {
  const [fromName, setFromName] = useState('IGNIS HR System')
  const [fromEmail, setFromEmail] = useState('noreply@ignis-hr.co.jp')
  const [inviteSubject, setInviteSubject] = useState('【IGNIS HR】従業員招待のご案内')
  const [inviteBody, setInviteBody] = useState('下記リンクより従業員情報を入力してください。\n\n{invite_url}\n\nご不明な点はご連絡ください。')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/email-settings')
      .then(r => r.json())
      .then(data => {
        if (data.from_name)      setFromName(data.from_name)
        if (data.from_email)     setFromEmail(data.from_email)
        if (data.invite_subject) setInviteSubject(data.invite_subject)
        if (data.invite_body)    setInviteBody(data.invite_body)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/email-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from_name: fromName, from_email: fromEmail, invite_subject: inviteSubject, invite_body: inviteBody }),
      })
      if (!res.ok) throw new Error()
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      setError('保存に失敗しました。Supabaseに email_settings テーブルが必要です。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
        <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link href="/dashboard/settings" style={{ color: '#6b7280', textDecoration: 'none' }}>設定</Link>
          <span>›</span>
          <span style={{ color: '#374151', fontWeight: 600 }}>メール設定</span>
        </div>

        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#1f2937' }}>✉️ メール設定</h1>
          <Link href="/dashboard/settings" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 設定に戻る</Link>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: '#9ca3af', fontSize: '1.6rem' }}>読み込み中...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {/* 送信元設定 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>送信元設定</div>
                <div style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.65)', marginTop: '0.3rem' }}>招待メールの差出人として表示されます</div>
              </div>
              <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <Field label="送信者名">
                  <input value={fromName} onChange={e => setFromName(e.target.value)} style={inputStyle} placeholder="IGNIS HR System" />
                </Field>
                <Field label="送信元メールアドレス（表示用）">
                  <input type="email" value={fromEmail} onChange={e => setFromEmail(e.target.value)} style={inputStyle} placeholder="noreply@ignis-hr.co.jp" />
                </Field>
              </div>
            </div>

            {/* 招待メール設定 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #764ba2 0%, #667eea 100%)', padding: '2rem 3rem' }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>招待メールテンプレート</div>
                <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.65)', marginTop: '0.3rem' }}>
                  <code style={{ background: 'rgba(255,255,255,0.2)', padding: '0.2rem 0.6rem', borderRadius: '0.4rem' }}>{'{invite_url}'}</code>
                  {' '}は招待URLに自動置換されます
                </div>
              </div>
              <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <Field label="件名">
                  <input value={inviteSubject} onChange={e => setInviteSubject(e.target.value)} style={inputStyle} />
                </Field>
                <Field label="本文">
                  <textarea value={inviteBody} onChange={e => setInviteBody(e.target.value)} rows={8}
                    style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.7 }} />
                </Field>

                {/* プレビュー */}
                <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '1rem', padding: '2rem' }}>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#6b7280', marginBottom: '1rem' }}>📧 送信イメージ（プレビュー）</div>
                  <div style={{ fontSize: '1.3rem', color: '#374151', marginBottom: '0.5rem' }}>
                    <span style={{ color: '#9ca3af' }}>差出人: </span>{fromName}
                  </div>
                  <div style={{ fontSize: '1.3rem', color: '#374151', marginBottom: '0.5rem' }}>
                    <span style={{ color: '#9ca3af' }}>件名: </span>{inviteSubject}
                  </div>
                  <div style={{ fontSize: '1.3rem', color: '#374151', whiteSpace: 'pre-wrap', marginTop: '1rem', borderTop: '1px solid #e5e7eb', paddingTop: '1rem' }}>
                    {inviteBody.replace('{invite_url}', 'https://your-domain.com/invite/xxxxxx')}
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', color: '#991b1b', padding: '1.5rem 2rem', borderRadius: '1rem', fontSize: '1.4rem' }}>
                ⚠️ {error}
              </div>
            )}

            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <button onClick={handleSave} disabled={saving} style={{ padding: '1.2rem 3rem', background: saving ? '#9ca3af' : '#667eea', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.5rem', fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer' }}>
                {saving ? '保存中...' : '変更を保存'}
              </button>
              {saved && <div style={{ color: '#10b981', fontSize: '1.4rem', fontWeight: 600 }}>✅ 保存しました</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 700, color: '#374151', marginBottom: '0.8rem' }}>{label}</label>
      {children}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.5rem',
  border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none',
  boxSizing: 'border-box', color: '#1f2937',
}
