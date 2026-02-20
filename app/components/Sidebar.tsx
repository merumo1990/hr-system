'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const MENU_ITEMS = [
  { href: '/dashboard',                          icon: '🏠', label: 'ダッシュボード' },
  { href: '/dashboard/employees',                icon: '👥', label: '従業員管理' },
  { href: '/dashboard/invitations',             icon: '✉️', label: '招待管理' },
  { href: '/dashboard/documents',               icon: '📄', label: '書類管理' },
  { href: '/dashboard/workflow',                icon: '✅', label: 'ワークフロー' },
  { href: '/dashboard/mynumber',                icon: '🔒', label: 'マイナンバー' },
  { href: '/dashboard/settings',                icon: '⚙️', label: '設定' },
]

export default function Sidebar() {
  const pathname = usePathname()

  return (
    <div style={{
      width: '320px',
      flexShrink: 0,
      background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)',
      color: 'white',
      padding: '2rem 1rem',
    }}>
      <div style={{
        marginBottom: '3rem',
        paddingBottom: '2rem',
        borderBottom: '2px solid rgba(255,255,255,0.2)',
      }}>
        <h2 style={{ fontSize: '2rem', fontWeight: 900, textAlign: 'center' }}>HR System</h2>
      </div>
      <nav>
        {MENU_ITEMS.map(item => {
          // settingsはサブページも含めてアクティブにする
          const active = item.href === '/dashboard'
            ? pathname === '/dashboard'
            : pathname.startsWith(item.href)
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
                background: active ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)',
                borderLeft: active ? '4px solid white' : '4px solid transparent',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => {
                if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.18)'
              }}
              onMouseLeave={e => {
                if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.1)'
              }}
            >
              <span style={{ fontSize: '2rem' }}>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}