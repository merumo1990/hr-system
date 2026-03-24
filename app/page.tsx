'use client'

import VideoBackground from './components/VideoBackground'

export default function Home() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      overflow: 'hidden',
      background: '#0f0c29',
    }}>
      {/* 動画背景 */}
      <VideoBackground overlayOpacity={0.5} />

      {/* メインコンテンツ */}
      <div style={{
        position: 'relative',
        zIndex: 10,
        textAlign: 'center',
        padding: '2rem',
        maxWidth: '1400px',
      }}>
        <h1 style={{
          fontSize: '12rem',
          fontWeight: 900,
          color: 'white',
          marginBottom: '1.5rem',
          lineHeight: 1,
          letterSpacing: '0.18em',
          textShadow: '0 10px 40px rgba(0, 0, 0, 0.6)',
        }}>
          IGNIS
        </h1>

        <p style={{
          fontSize: '3rem',
          color: 'rgba(220, 210, 255, 0.75)',
          fontWeight: 600,
          marginBottom: '5rem',
          letterSpacing: '0.5em',
          textShadow: '0 5px 20px rgba(0, 0, 0, 0.5)',
        }}>
          HR SYSTEM
        </p>

        <a href="/login" style={{
          display: 'inline-block',
          padding: '3rem 8rem',
          background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.9) 0%, rgba(118, 75, 162, 0.9) 100%)',
          color: 'white',
          fontSize: '4rem',
          fontWeight: 900,
          borderRadius: '100px',
          textDecoration: 'none',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255,255,255,0.15)',
          transition: 'all 0.3s ease',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.05) translateY(-8px)';
          e.currentTarget.style.boxShadow = '0 30px 80px rgba(102, 126, 234, 0.5), 0 0 0 1px rgba(255,255,255,0.25)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1) translateY(0)';
          e.currentTarget.style.boxShadow = '0 20px 60px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255,255,255,0.15)';
        }}>
          ログイン →
        </a>
      </div>
    </div>
  )
}
