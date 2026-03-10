'use client'

import { useState } from 'react'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'

export default function BackupSettingsPage() {
  const [autoBackup, setAutoBackup] = useState(true)
  const [backupFrequency, setBackupFrequency] = useState('daily')
  const [backupTime, setBackupTime] = useState('02:00')
  const [retention, setRetention] = useState('30')
  const [running, setRunning] = useState(false)
  const [lastBackup, setLastBackup] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const handleManualBackup = () => {
    setRunning(true)
    setTimeout(() => {
      setRunning(false)
      setLastBackup(new Date().toLocaleString('ja-JP'))
    }, 2000)
  }

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  const BACKUPS = [
    { date: '2026/03/10 02:00', size: '4.2 MB', status: '成功' },
    { date: '2026/03/09 02:00', size: '4.1 MB', status: '成功' },
    { date: '2026/03/08 02:00', size: '4.0 MB', status: '成功' },
    { date: '2026/03/07 02:00', size: '3.9 MB', status: '成功' },
  ]

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
        <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link href="/dashboard/settings" style={{ color: '#6b7280', textDecoration: 'none' }}>設定</Link>
          <span>›</span>
          <span style={{ color: '#374151', fontWeight: 600 }}>バックアップ設定</span>
        </div>

        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#1f2937' }}>💾 バックアップ設定</h1>
          <Link href="/dashboard/settings" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 設定に戻る</Link>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* 手動バックアップ */}
          <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>手動バックアップ</div>
            </div>
            <div style={{ padding: '3rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#1f2937' }}>今すぐバックアップを実行</div>
                {lastBackup && <div style={{ fontSize: '1.3rem', color: '#10b981', marginTop: '0.5rem' }}>最終バックアップ: {lastBackup}</div>}
              </div>
              <button onClick={handleManualBackup} disabled={running} style={{ padding: '1.2rem 3rem', background: running ? '#9ca3af' : '#1f2937', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.5rem', fontWeight: 700, cursor: running ? 'not-allowed' : 'pointer' }}>
                {running ? '⏳ 実行中...' : '▶ 今すぐ実行'}
              </button>
            </div>
          </div>

          {/* 自動バックアップ設定 */}
          <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #764ba2 0%, #667eea 100%)', padding: '2rem 3rem' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>自動バックアップ設定</div>
            </div>
            <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937' }}>自動バックアップ</div>
                  <div style={{ fontSize: '1.3rem', color: '#6b7280' }}>スケジュールに従い自動でバックアップを実行します</div>
                </div>
                <div onClick={() => setAutoBackup(!autoBackup)} style={{ width: '5.2rem', height: '2.8rem', borderRadius: '9999px', background: autoBackup ? '#1f2937' : '#d1d5db', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
                  <div style={{ position: 'absolute', top: '0.3rem', left: autoBackup ? '2.7rem' : '0.3rem', width: '2.2rem', height: '2.2rem', background: 'white', borderRadius: '50%', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.2)' }} />
                </div>
              </div>
              {autoBackup && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 700, color: '#374151', marginBottom: '0.8rem' }}>頻度</label>
                    <select value={backupFrequency} onChange={e => setBackupFrequency(e.target.value)} style={inputStyle}>
                      <option value="hourly">毎時</option>
                      <option value="daily">毎日</option>
                      <option value="weekly">毎週</option>
                      <option value="monthly">毎月</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 700, color: '#374151', marginBottom: '0.8rem' }}>実行時刻</label>
                    <input type="time" value={backupTime} onChange={e => setBackupTime(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 700, color: '#374151', marginBottom: '0.8rem' }}>保持期間（日）</label>
                    <select value={retention} onChange={e => setRetention(e.target.value)} style={inputStyle}>
                      <option value="7">7日間</option>
                      <option value="14">14日間</option>
                      <option value="30">30日間</option>
                      <option value="90">90日間</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* バックアップ履歴 */}
          <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ padding: '2rem 3rem', borderBottom: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#1f2937' }}>バックアップ履歴</div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f9fafb' }}>
                  <th style={thStyle}>実行日時</th>
                  <th style={thStyle}>サイズ</th>
                  <th style={thStyle}>ステータス</th>
                </tr>
              </thead>
              <tbody>
                {BACKUPS.map((b, i) => (
                  <tr key={i} style={{ borderTop: '1px solid #f3f4f6' }}>
                    <td style={tdStyle}>{b.date}</td>
                    <td style={tdStyle}>{b.size}</td>
                    <td style={tdStyle}><span style={{ padding: '0.3rem 1rem', background: '#d1fae5', color: '#065f46', borderRadius: '9999px', fontSize: '1.2rem', fontWeight: 700 }}>{b.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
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

const inputStyle: React.CSSProperties = { width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box', color: '#1f2937' }
const thStyle: React.CSSProperties = { padding: '1.2rem 2rem', fontSize: '1.3rem', fontWeight: 700, color: '#6b7280', textAlign: 'left' }
const tdStyle: React.CSSProperties = { padding: '1.5rem 2rem', fontSize: '1.4rem', color: '#1f2937' }
