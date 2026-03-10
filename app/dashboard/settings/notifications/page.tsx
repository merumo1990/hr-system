'use client'

import { useState } from 'react'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'

interface NotifSetting {
  key: string
  label: string
  desc: string
  email: boolean
  browser: boolean
}

export default function NotificationsSettingsPage() {
  const [settings, setSettings] = useState<NotifSetting[]>([
    { key: 'invite_accepted', label: '招待承認', desc: '従業員が招待を受け入れたとき', email: true, browser: true },
    { key: 'workflow_submitted', label: 'ワークフロー申請', desc: '新しいワークフロー申請が届いたとき', email: true, browser: true },
    { key: 'workflow_approved', label: 'ワークフロー承認', desc: '申請が承認・否認されたとき', email: false, browser: true },
    { key: 'employee_updated', label: '従業員情報更新', desc: '従業員情報が変更されたとき', email: false, browser: false },
    { key: 'backup_completed', label: 'バックアップ完了', desc: '自動バックアップが完了したとき', email: true, browser: false },
  ])
  const [saved, setSaved] = useState(false)

  const toggle = (key: string, type: 'email' | 'browser') => {
    setSettings(prev => prev.map(s => s.key === key ? { ...s, [type]: !s[type] } : s))
  }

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
          <span style={{ color: '#374151', fontWeight: 600 }}>通知設定</span>
        </div>

        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#1f2937' }}>🔔 通知設定</h1>
          <Link href="/dashboard/settings" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 設定に戻る</Link>
        </div>

        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          <div style={{ background: 'linear-gradient(135deg, #1f2937 0%, #374151 100%)', padding: '2rem 3rem', display: 'grid', gridTemplateColumns: '1fr 8rem 8rem' }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>通知タイプ</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 600, color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>メール</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 600, color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>ブラウザ</div>
          </div>

          <div style={{ padding: '1rem 0' }}>
            {settings.map((s, i) => (
              <div key={s.key} style={{ display: 'grid', gridTemplateColumns: '1fr 8rem 8rem', alignItems: 'center', padding: '2rem 3rem', borderBottom: i < settings.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937' }}>{s.label}</div>
                  <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginTop: '0.2rem' }}>{s.desc}</div>
                </div>
                {(['email', 'browser'] as const).map(type => (
                  <div key={type} style={{ display: 'flex', justifyContent: 'center' }}>
                    <div
                      onClick={() => toggle(s.key, type)}
                      style={{ width: '5.2rem', height: '2.8rem', borderRadius: '9999px', background: s[type] ? '#1f2937' : '#d1d5db', cursor: 'pointer', position: 'relative', transition: 'background 0.2s' }}
                    >
                      <div style={{ position: 'absolute', top: '0.3rem', left: s[type] ? '2.7rem' : '0.3rem', width: '2.2rem', height: '2.2rem', background: 'white', borderRadius: '50%', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.2)' }} />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button onClick={handleSave} style={{ padding: '1.2rem 3rem', background: '#1f2937', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>変更を保存</button>
          {saved && <div style={{ color: '#10b981', fontSize: '1.4rem', fontWeight: 600 }}>✅ 保存しました</div>}
        </div>
      </div>
    </div>
  )
}
