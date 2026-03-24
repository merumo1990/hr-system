'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAdminContext } from '@/app/dashboard/layout'

const MENU_ITEMS = [
  { href: '/dashboard',             icon: '🏠', label: 'ダッシュボード', featureKey: 'dashboard' },
  { href: '/dashboard/employees',   icon: '👥', label: '従業員管理',     featureKey: 'employees' },
  { href: '/dashboard/invitations', icon: '📨', label: '招待管理',       featureKey: 'invitations' },
  { href: '/dashboard/documents',   icon: '📄', label: '書類管理',       featureKey: 'documents' },
  { href: '/dashboard/workflow',    icon: '📋', label: 'ワークフロー',   featureKey: 'workflow' },
  { href: '/dashboard/mynumber',    icon: '🔒', label: 'マイナンバー',   featureKey: 'mynumber' },
  { href: '/dashboard/settings',    icon: '⚙️', label: '設定',           featureKey: 'settings' },
]

export default function Sidebar() {
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const { getPermission } = useAdminContext()

  const visibleItems = MENU_ITEMS.filter(item => getPermission(item.featureKey) !== 'hidden')

  return (
    <div style={{
      width: '360px',
      minWidth: '360px',
      flexShrink: 0,
      background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)',
      color: 'white',
      padding: '2rem 1rem',
      overflowY: 'auto',
    }}>
      <div style={{ marginBottom: '3rem', paddingBottom: '2rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <Link href="/dashboard" style={{ textDecoration: 'none', color: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: '68px', height: '68px', borderRadius: '1.4rem', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="38" height="38" viewBox="0 0 40 44" fill="none">
              <defs>
                <linearGradient id="flame" x1="20" y1="44" x2="20" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#dc2626"/>
                  <stop offset="50%" stopColor="#f97316"/>
                  <stop offset="100%" stopColor="#fbbf24"/>
                </linearGradient>
              </defs>
              <path d="M20 2 C20 2 30 12 30 22 C30 28 26 32 22 33 C24 29 23 25 20 22 C17 25 16 29 18 33 C14 32 10 28 10 22 C10 12 20 2 20 2Z" fill="url(#flame)"/>
              <path d="M20 26 C20 26 24 30 24 34 C24 38 22 41 20 42 C18 41 16 38 16 34 C16 30 20 26 20 26Z" fill="white" opacity="0.85"/>
            </svg>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '0.2em', color: 'white' }}>IGNIS</div>
            <div style={{ fontSize: '1rem', letterSpacing: '0.5em', color: 'rgba(255,255,255,0.55)', fontWeight: 600 }}>HR SYSTEM</div>
          </div>
        </Link>
      </div>
      <nav>
        {visibleItems.map(item => {
          const active = item.href === '/dashboard'
            ? pathname === '/dashboard'
            : pathname === item.href || pathname.startsWith(item.href + '/')
          const perm = getPermission(item.featureKey)
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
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
                whiteSpace: 'nowrap',
                background: active ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.08)',
                borderLeft: active ? '4px solid white' : '4px solid transparent',
                opacity: perm === 'view' ? 0.75 : 1,
              }}
            >
              <span style={{ fontSize: '2rem', flexShrink: 0 }}>{item.icon}</span>
              <span style={{ flex: 1 }}>{item.label}</span>
              {perm === 'view' && (
                <span style={{ fontSize: '1.1rem', background: 'rgba(255,255,255,0.2)', padding: '0.2rem 0.6rem', borderRadius: '0.5rem', fontWeight: 400 }}>
                  閲覧
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* 従業員画面切替 */}
      <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <button
          onClick={() => router.push('/employee/dashboard')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1.5rem',
            width: '100%',
            padding: '1.5rem',
            borderRadius: '1.5rem',
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.2)',
            color: 'white',
            fontSize: '1.6rem',
            fontWeight: 600,
            cursor: 'pointer',
            textAlign: 'left',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ fontSize: '2rem', flexShrink: 0 }}>👤</span>
          <span>従業員画面を見る</span>
        </button>
      </div>
    </div>
  )
}
