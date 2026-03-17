'use client'

import { useRouter } from 'next/navigation'

interface EmployeeHeaderProps {
  backHref?: string
  backLabel?: string
}

export default function EmployeeHeader({ backHref = '/employee/dashboard', backLabel = '← ダッシュボードに戻る' }: EmployeeHeaderProps) {
  const router = useRouter()

  return (
    <div style={{
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      color: 'white',
      padding: '1.2rem 3rem',
      boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      {/* ロゴ */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <svg width="32" height="32" viewBox="0 0 40 44" fill="none">
          <defs>
            <linearGradient id="emp-flame" x1="20" y1="44" x2="20" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>
          <path d="M20 2 C20 2 30 12 30 22 C30 28 26 32 22 33 C24 29 23 25 20 22 C17 25 16 29 18 33 C14 32 10 28 10 22 C10 12 20 2 20 2Z" fill="url(#emp-flame)" />
        </svg>
        <div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing: '0.15em', lineHeight: 1 }}>IGNIS</div>
          <div style={{ fontSize: '1rem', letterSpacing: '0.2em', opacity: 0.8, lineHeight: 1, marginTop: '0.2rem' }}>HR SYSTEM</div>
        </div>
      </div>

      {/* 戻るボタン */}
      <button
        onClick={() => router.push(backHref)}
        style={{ padding: '0.8rem 1.8rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '2px solid rgba(255,255,255,0.6)', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 'bold', cursor: 'pointer' }}
      >
        {backLabel}
      </button>
    </div>
  )
}
