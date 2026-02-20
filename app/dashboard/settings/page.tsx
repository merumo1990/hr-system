'use client'

import Link from 'next/link'

export default function SettingsPage() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />

      <div style={{ flex: 1, padding: '3rem' }}>
        {/* ヘッダー */}
        <div style={{
          background: 'white',
          padding: '2rem 3rem',
          borderRadius: '2rem',
          marginBottom: '3rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>設定</h1>
          <Link href="/dashboard" style={{
            padding: '1rem 2rem',
            background: '#e5e7eb',
            color: '#333',
            borderRadius: '1rem',
            textDecoration: 'none',
            fontSize: '1.4rem',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
          }}>← 戻る</Link>
        </div>

        {/* 設定メニュー */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: '2rem',
        }}>
          <SettingCard
            href="/dashboard/settings/form-fields"
            icon="📝"
            title="フォームフィールド設定"
            description="従業員招待時の入力項目をカスタマイズします"
            color="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
          />

          <SettingCard
            href="/dashboard/settings/system"
            icon="⚙️"
            title="システム設定"
            description="システム全体の基本設定を管理します"
            color="linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
            comingSoon
          />

          <SettingCard
            href="/dashboard/settings/email"
            icon="✉️"
            title="メール設定"
            description="招待メールやお知らせメールの設定を行います"
            color="linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            comingSoon
          />

          <SettingCard
            href="/dashboard/settings/security"
            icon="🔒"
            title="セキュリティ設定"
            description="アクセス権限やセキュリティポリシーを設定します"
            color="linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            comingSoon
          />

          <SettingCard
            href="/dashboard/settings/notifications"
            icon="🔔"
            title="通知設定"
            description="システム通知の設定を管理します"
            color="linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            comingSoon
          />

          <SettingCard
            href="/dashboard/settings/backup"
            icon="💾"
            title="バックアップ設定"
            description="データのバックアップを設定・実行します"
            color="linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)"
            comingSoon
          />
        </div>
      </div>
    </div>
  )
}

function SettingCard({ 
  href, 
  icon, 
  title, 
  description, 
  color,
  comingSoon 
}: { 
  href: string
  icon: string
  title: string
  description: string
  color: string
  comingSoon?: boolean
}) {
  const content = (
    <div style={{
      background: 'white',
      borderRadius: '2rem',
      padding: '3rem',
      boxShadow: '0 4px 15px rgba(0, 0, 0, 0.08)',
      transition: 'all 0.3s ease',
      cursor: comingSoon ? 'not-allowed' : 'pointer',
      opacity: comingSoon ? 0.6 : 1,
      position: 'relative',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
    }}>
      {comingSoon && (
        <div style={{
          position: 'absolute',
          top: '1rem',
          right: '1rem',
          background: '#f59e0b',
          color: 'white',
          padding: '0.4rem 0.8rem',
          borderRadius: '0.5rem',
          fontSize: '1.2rem',
          fontWeight: 'bold',
        }}>
          Coming Soon
        </div>
      )}

      <div style={{
        width: '80px',
        height: '80px',
        background: color,
        borderRadius: '1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '3.5rem',
        marginBottom: '2rem',
        boxShadow: '0 4px 15px rgba(0, 0, 0, 0.15)',
      }}>
        {icon}
      </div>

      <h3 style={{
        fontSize: '2rem',
        fontWeight: 'bold',
        color: '#333',
        marginBottom: '1rem',
      }}>
        {title}
      </h3>

      <p style={{
        fontSize: '1.5rem',
        color: '#666',
        lineHeight: 1.6,
        flex: 1,
      }}>
        {description}
      </p>

      {!comingSoon && (
        <div style={{
          marginTop: '2rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          color: '#667eea',
          fontSize: '1.5rem',
          fontWeight: 'bold',
        }}>
          設定を開く →
        </div>
      )}
    </div>
  )

  if (comingSoon) {
    return <div>{content}</div>
  }

  return (
    <Link href={href} style={{ textDecoration: 'none' }}>
      {content}
    </Link>
  )
}

function Sidebar() {
  return (
    <div style={{
      width: '320px',
      background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)',
      color: 'white',
      padding: '2rem 1rem',
    }}>
      <div style={{
        marginBottom: '3rem',
        paddingBottom: '2rem',
        borderBottom: '2px solid rgba(255, 255, 255, 0.2)',
      }}>
        <h2 style={{ fontSize: '2rem', fontWeight: 900, textAlign: 'center' }}>HR System</h2>
      </div>
      <nav>
        <MenuItem href="/dashboard" icon="🏠" label="ダッシュボード" />
        <MenuItem href="/dashboard/employees" icon="👥" label="従業員管理" />
        <MenuItem href="/dashboard/invitations" icon="✉️" label="招待管理" />
        <MenuItem href="/dashboard/documents" icon="📄" label="書類管理" />
        <MenuItem href="/dashboard/workflow" icon="✅" label="ワークフロー" />
        <MenuItem href="/dashboard/mynumber" icon="🔒" label="マイナンバー" />
        <MenuItem href="/dashboard/settings" icon="⚙️" label="設定" active />
      </nav>
    </div>
  )
}

function MenuItem({ href, icon, label, active }: { href: string; icon: string; label: string; active?: boolean }) {
  return (
    <Link href={href} style={{
      display: 'flex',
      alignItems: 'center',
      gap: '1.5rem',
      padding: '1.5rem',
      marginBottom: '1rem',
      borderRadius: '1.5rem',
      textDecoration: 'none',
      color: 'white',
      fontSize: '1.6rem',
      fontWeight: 600,
      background: active ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.1)',
    }}>
      <span style={{ fontSize: '2rem' }}>{icon}</span>
      <span>{label}</span>
    </Link>
  )
}