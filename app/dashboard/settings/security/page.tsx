'use client'

import { useState } from 'react'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'

export default function SecuritySettingsPage() {
  const [sessionTimeout, setSessionTimeout] = useState('60')
  const [twoFactor, setTwoFactor] = useState(false)
  const [passwordMinLength, setPasswordMinLength] = useState('8')
  const [loginAttempts, setLoginAttempts] = useState('5')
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
          <span style={{ color: '#374151', fontWeight: 600 }}>セキュリティ設定</span>
        </div>

        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#1f2937' }}>🔒 セキュリティ設定</h1>
          <Link href="/dashboard/settings" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 設定に戻る</Link>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #1f2937 0%, #374151 100%)', padding: '2rem 3rem' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>セッション・認証</div>
            </div>
            <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
              <Field label="セッションタイムアウト（分）">
                <select value={sessionTimeout} onChange={e => setSessionTimeout(e.target.value)} style={inputStyle}>
                  <option value="30">30分</option>
                  <option value="60">60分</option>
                  <option value="120">2時間</option>
                  <option value="480">8時間</option>
                  <option value="0">制限なし</option>
                </select>
              </Field>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2rem', background: '#f9fafb', borderRadius: '1.2rem', border: '1px solid #e5e7eb' }}>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937' }}>二要素認証（2FA）</div>
                  <div style={{ fontSize: '1.3rem', color: '#6b7280', marginTop: '0.3rem' }}>管理者ログイン時に追加認証を要求します</div>
                </div>
                <div
                  onClick={() => setTwoFactor(!twoFactor)}
                  style={{ width: '5.6rem', height: '3rem', borderRadius: '9999px', background: twoFactor ? '#1f2937' : '#d1d5db', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}
                >
                  <div style={{ position: 'absolute', top: '0.3rem', left: twoFactor ? '2.9rem' : '0.3rem', width: '2.4rem', height: '2.4rem', background: 'white', borderRadius: '50%', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.2)' }} />
                </div>
              </div>
            </div>
          </div>

          <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #374151 0%, #4b5563 100%)', padding: '2rem 3rem' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>パスワードポリシー</div>
            </div>
            <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <Field label="最小文字数">
                <select value={passwordMinLength} onChange={e => setPasswordMinLength(e.target.value)} style={inputStyle}>
                  <option value="6">6文字</option>
                  <option value="8">8文字</option>
                  <option value="10">10文字</option>
                  <option value="12">12文字</option>
                </select>
              </Field>
              <Field label="ログイン失敗ロック回数">
                <select value={loginAttempts} onChange={e => setLoginAttempts(e.target.value)} style={inputStyle}>
                  <option value="3">3回</option>
                  <option value="5">5回</option>
                  <option value="10">10回</option>
                  <option value="0">制限なし</option>
                </select>
              </Field>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button onClick={handleSave} style={{ padding: '1.2rem 3rem', background: '#1f2937', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>変更を保存</button>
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
