'use client'

import { useState } from 'react'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'

export default function EmailSettingsPage() {
  const [fromName, setFromName] = useState('IGNIS HR System')
  const [fromEmail, setFromEmail] = useState('noreply@ignis-hr.co.jp')
  const [inviteSubject, setInviteSubject] = useState('【IGNIS HR】従業員情報の入力のお願い')
  const [inviteBody, setInviteBody] = useState('下記リンクより従業員情報を入力してください。\n\n{invite_url}\n\nご不明な点はご連絡ください。')
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* 送信元設定 */}
          <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>送信元設定</div>
            </div>
            <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <Field label="送信者名">
                <input value={fromName} onChange={e => setFromName(e.target.value)} style={inputStyle} />
              </Field>
              <Field label="送信元メールアドレス">
                <input type="email" value={fromEmail} onChange={e => setFromEmail(e.target.value)} style={inputStyle} />
              </Field>
            </div>
          </div>

          {/* 招待メール設定 */}
          <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #764ba2 0%, #667eea 100%)', padding: '2rem 3rem' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>招待メールテンプレート</div>
              <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.6)', marginTop: '0.3rem' }}>{'{invite_url}'} は招待URLに自動置換されます</div>
            </div>
            <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <Field label="件名">
                <input value={inviteSubject} onChange={e => setInviteSubject(e.target.value)} style={inputStyle} />
              </Field>
              <Field label="本文">
                <textarea value={inviteBody} onChange={e => setInviteBody(e.target.value)} rows={8} style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.7 }} />
              </Field>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button onClick={handleSave} style={{ padding: '1.2rem 3rem', background: '#667eea', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>変更を保存</button>
            {saved && <div style={{ color: '#10b981', fontSize: '1.4rem', fontWeight: 600 }}>✅ 保存しました</div>}
          </div>
        </div>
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

const inputStyle: React.CSSProperties = { width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box', color: '#1f2937' }
