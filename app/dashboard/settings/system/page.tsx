'use client'

import { useState } from 'react'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'

export default function SystemSettingsPage() {
  const [companyName, setCompanyName] = useState('株式会社IGNIS')
  const [timezone, setTimezone] = useState('Asia/Tokyo')
  const [language, setLanguage] = useState('ja')
  const [fiscalMonth, setFiscalMonth] = useState('4')
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
        {/* パンくず */}
        <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link href="/dashboard/settings" style={{ color: '#6b7280', textDecoration: 'none' }}>設定</Link>
          <span>›</span>
          <span style={{ color: '#374151', fontWeight: 600 }}>システム設定</span>
        </div>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#1f2937' }}>⚙️ システム設定</h1>
          <Link href="/dashboard/settings" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 設定に戻る</Link>
        </div>

        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>基本設定</div>
            <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.6)', marginTop: '0.3rem' }}>システム全体に適用される基本的な設定項目です</div>
          </div>

          <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
            <Field label="会社名" required>
              <input value={companyName} onChange={e => setCompanyName(e.target.value)} style={inputStyle} />
            </Field>
            <Field label="タイムゾーン">
              <select value={timezone} onChange={e => setTimezone(e.target.value)} style={inputStyle}>
                <option value="Asia/Tokyo">Asia/Tokyo (UTC+9)</option>
                <option value="Asia/Seoul">Asia/Seoul (UTC+9)</option>
                <option value="UTC">UTC</option>
              </select>
            </Field>
            <Field label="表示言語">
              <select value={language} onChange={e => setLanguage(e.target.value)} style={inputStyle}>
                <option value="ja">日本語</option>
                <option value="en">English</option>
              </select>
            </Field>
            <Field label="会計年度開始月">
              <select value={fiscalMonth} onChange={e => setFiscalMonth(e.target.value)} style={inputStyle}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                  <option key={m} value={String(m)}>{m}月</option>
                ))}
              </select>
            </Field>

            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: '2.5rem', display: 'flex', gap: '1rem' }}>
              <button onClick={handleSave} style={{ padding: '1.2rem 3rem', background: '#667eea', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>
                変更を保存
              </button>
              {saved && <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#10b981', fontSize: '1.4rem', fontWeight: 600 }}>✅ 保存しました</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 700, color: '#374151', marginBottom: '0.8rem' }}>
        {label} {required && <span style={{ color: '#dc2626' }}>*</span>}
      </label>
      {children}
    </div>
  )
}

const inputStyle: React.CSSProperties = { width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box', color: '#1f2937' }
