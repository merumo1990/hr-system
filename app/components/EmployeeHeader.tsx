'use client'

import { useRouter } from 'next/navigation'
import Image from 'next/image'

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
      padding: '1rem 3rem',
      boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      {/* ロゴ */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
        <Image
          src="/ignis-logo.svg"
          alt="IGNIS"
          width={44}
          height={55}
          style={{ filter: 'drop-shadow(0 0 8px rgba(249,115,22,0.7))' }}
        />
        <div>
          <div style={{ fontSize: '1.9rem', fontWeight: 900, letterSpacing: '0.18em', lineHeight: 1 }}>IGNIS</div>
          <div style={{ fontSize: '0.95rem', letterSpacing: '0.25em', opacity: 0.75, lineHeight: 1, marginTop: '0.2rem' }}>HR SYSTEM</div>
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
