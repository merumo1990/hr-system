'use client'

export default function Home() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      overflow: 'hidden',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)',
    }}>
      {/* 背景の光る円1 */}
      <div style={{
        position: 'absolute',
        top: '-100px',
        left: '-100px',
        width: '600px',
        height: '600px',
        background: 'rgba(255, 255, 255, 0.15)',
        borderRadius: '50%',
        filter: 'blur(80px)',
      }}></div>
      
      {/* 背景の光る円2 */}
      <div style={{
        position: 'absolute',
        bottom: '-150px',
        right: '-150px',
        width: '700px',
        height: '700px',
        background: 'rgba(255, 255, 100, 0.2)',
        borderRadius: '50%',
        filter: 'blur(100px)',
      }}></div>

      {/* 背景の光る円3 */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '500px',
        height: '500px',
        background: 'rgba(255, 182, 193, 0.2)',
        borderRadius: '50%',
        filter: 'blur(90px)',
      }}></div>

      {/* 背景ドットパターン */}
      <div style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: 'radial-gradient(circle, rgba(255, 255, 255, 0.1) 2px, transparent 2px)',
        backgroundSize: '50px 50px',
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
          textShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
        }}>
          HR Management<br />System
        </h1>
        
        <p style={{
          fontSize: '5rem',
          color: 'white',
          fontWeight: 'bold',
          marginBottom: '4rem',
          textShadow: '0 5px 20px rgba(0, 0, 0, 0.2)',
        }}>
          従業員管理システム
        </p>
        
        <a href="/login" style={{
          display: 'inline-block',
          padding: '3rem 8rem',
          backgroundColor: 'white',
          color: '#667eea',
          fontSize: '4rem',
          fontWeight: 900,
          borderRadius: '100px',
          textDecoration: 'none',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
          transition: 'all 0.3s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.1) translateY(-10px)';
          e.currentTarget.style.boxShadow = '0 30px 80px rgba(255, 255, 255, 0.4)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1) translateY(0)';
          e.currentTarget.style.boxShadow = '0 20px 60px rgba(0, 0, 0, 0.3)';
        }}>
          ログイン →
        </a>
      </div>
    </div>
  )
}