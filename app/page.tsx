'use client'

import BackgroundCanvas from './components/BackgroundCanvas'

export default function Home() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      overflow: 'hidden',
      background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 40%, #24243e 70%, #1a1a3e 100%)',
    }}>
      {/* Canvas背景アニメーション */}
      <BackgroundCanvas opacity={0.6} />

      {/* 薄いオーバーレイ（視認性確保） */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.25) 0%, rgba(118, 75, 162, 0.3) 50%, rgba(240, 147, 251, 0.15) 100%)',
        zIndex: 2,
      }}></div>

      {/* 光るアクセント円（奥行き感） */}
      <div style={{
        position: 'absolute',
        top: '-200px',
        left: '-200px',
        width: '700px',
        height: '700px',
        background: 'radial-gradient(circle, rgba(102, 126, 234, 0.2) 0%, transparent 70%)',
        zIndex: 2,
      }}></div>
      <div style={{
        position: 'absolute',
        bottom: '-200px',
        right: '-200px',
        width: '800px',
        height: '800px',
        background: 'radial-gradient(circle, rgba(118, 75, 162, 0.2) 0%, transparent 70%)',
        zIndex: 2,
      }}></div>

      {/* メインコンテンツ */}
      <div style={{
        position: 'relative',
        zIndex: 10,
        textAlign: 'center',
        padding: '2rem',
        maxWidth: '1400px',
      }}>
        <h1 style={{
          fontSize: '10rem',
          fontWeight: 900,
          color: 'white',
          marginBottom: '2rem',
          lineHeight: 1.1,
          textShadow: '0 10px 40px rgba(102, 126, 234, 0.5)',
        }}>
          HR Management<br />System
        </h1>

        <p style={{
          fontSize: '5rem',
          color: 'rgba(220, 210, 255, 0.9)',
          fontWeight: 'bold',
          marginBottom: '5rem',
          textShadow: '0 5px 20px rgba(0, 0, 0, 0.3)',
        }}>
          従業員管理システム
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
          boxShadow: '0 20px 60px rgba(102, 126, 234, 0.4), 0 0 0 1px rgba(255,255,255,0.1)',
          transition: 'all 0.3s ease',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.05) translateY(-8px)';
          e.currentTarget.style.boxShadow = '0 30px 80px rgba(102, 126, 234, 0.6), 0 0 0 1px rgba(255,255,255,0.2)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1) translateY(0)';
          e.currentTarget.style.boxShadow = '0 20px 60px rgba(102, 126, 234, 0.4), 0 0 0 1px rgba(255,255,255,0.1)';
        }}>
          ログイン →
        </a>
      </div>
    </div>
  )
}
