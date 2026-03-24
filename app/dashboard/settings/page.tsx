'use client'

import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'

const SETTINGS = [
  { href: '/dashboard/settings/company',     icon: '🏢', title: '会社情報',               description: '会社の基本情報や事業所を管理します',         color: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)' },
  { href: '/dashboard/settings/roles',       icon: '🎭', title: 'ロール管理',             description: 'ロールを作成・管理し、フィールド閲覧権限を設定します', color: 'linear-gradient(135deg, #f97316 0%, #dc2626 100%)' },
  { href: '/dashboard/settings/form-fields', icon: '📝', title: 'フォームフィールド設定', description: '従業員招待時の入力項目をカスタマイズします', color: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  { href: '/dashboard/settings/form-fields/permissions', icon: '📋', title: '招待フォーム設定', description: '招待フォームで入力してもらう項目と入力ヒントを設定します', color: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' },
  { href: '/dashboard/settings/system',      icon: '⚙️', title: 'システム設定',           description: 'システム全体の基本設定を管理します',       color: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' },
  { href: '/dashboard/settings/email',       icon: '✉️', title: 'メール設定',             description: '招待メールやお知らせメールの設定を行います', color: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' },
  { href: '/dashboard/settings/security',    icon: '🔒', title: 'セキュリティ設定',       description: 'アクセス権限やセキュリティポリシーを設定します', color: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' },
  { href: '/dashboard/settings/notifications', icon: '🔔', title: '通知設定',             description: 'システム通知の設定を管理します',             color: 'linear-gradient(135deg, #30cfd0 0%, #330867 100%)' },
  { href: '/dashboard/settings/backup',      icon: '💾', title: 'バックアップ設定',       description: 'データのバックアップを設定・実行します',     color: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)' },
]

export default function SettingsPage() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#1f2937' }}>⚙️ 設定</h1>
          <Link href="/dashboard" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>← 戻る</Link>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '2rem' }}>
          {SETTINGS.map(s => (
            <Link key={s.href} href={s.href} style={{ textDecoration: 'none' }}>
              <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', boxShadow: '0 4px 15px rgba(0,0,0,0.06)', cursor: 'pointer', height: '100%', display: 'flex', flexDirection: 'column', border: '1px solid #e5e7eb', transition: 'transform 0.15s, box-shadow 0.15s' }}>
                <div style={{ width: '7rem', height: '7rem', background: s.color, borderRadius: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '3rem', marginBottom: '2rem' }}>{s.icon}</div>
                <h3 style={{ fontSize: '1.9rem', fontWeight: 'bold', color: '#1f2937', marginBottom: '1rem' }}>{s.title}</h3>
                <p style={{ fontSize: '1.5rem', color: '#6b7280', lineHeight: 1.6, flex: 1 }}>{s.description}</p>
                <div style={{ marginTop: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#667eea', fontSize: '1.5rem', fontWeight: 'bold' }}>設定を開く →</div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
