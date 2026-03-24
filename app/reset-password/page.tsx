'use client'

import { useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import VideoBackground from '@/app/components/VideoBackground'

export default function ResetPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/update-password`,
      })
      if (error) throw error
      setMessage('パスワードリセット用のリンクをメールで送信しました。メールをご確認ください。')
    } catch (error: any) {
      setError('パスワードリセットに失敗しました。メールアドレスを確認してください。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center',
      position: 'relative', overflow: 'hidden', background: '#0f0c29',
    }}>
      <VideoBackground overlayOpacity={0.45} />

      <div style={{
        position: 'relative', zIndex: 10, width: '92%', maxWidth: '620px',
        background: 'rgba(10, 8, 30, 0.55)',
        backdropFilter: 'blur(32px)', WebkitBackdropFilter: 'blur(32px)',
        borderRadius: '2.8rem',
        border: '1px solid rgba(255,255,255,0.13)',
        boxShadow: '0 40px 100px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.1)',
        overflow: 'hidden',
      }}>
        {/* ヘッダー */}
        <div style={{ padding: '4.5rem 5rem 3rem', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
          <div style={{ fontSize: '3rem', fontWeight: 900, letterSpacing: '0.22em', color: 'white', textShadow: '0 0 30px rgba(249,115,22,0.4)' }}>IGNIS</div>
          <div style={{ fontSize: '1.15rem', letterSpacing: '0.4em', color: 'rgba(255,255,255,0.45)', fontWeight: 600, marginTop: '0.3rem' }}>HR SYSTEM</div>
          <p style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white', marginTop: '2rem', letterSpacing: '0.05em' }}>パスワードリセット</p>
          <p style={{ fontSize: '1.35rem', color: 'rgba(255,255,255,0.4)', marginTop: '0.6rem' }}>登録されているメールアドレスを入力してください</p>
        </div>

        {/* フォーム */}
        <div style={{ padding: '3.5rem 5rem 4.5rem' }}>
          <form onSubmit={handleResetPassword}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <div>
                <label style={labelStyle}>メールアドレス</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com" style={inputStyle} required disabled={loading} />
              </div>

              {message && (
                <div style={{ background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.4)', color: '#6ee7b7', padding: '1.3rem 1.6rem', borderRadius: '1.1rem', fontSize: '1.4rem', textAlign: 'center' }}>
                  ✅ {message}
                </div>
              )}
              {error && (
                <div style={{ background: 'rgba(239,68,68,0.13)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', padding: '1.3rem 1.6rem', borderRadius: '1.1rem', fontSize: '1.4rem', textAlign: 'center' }}>
                  ⚠️ {error}
                </div>
              )}

              <button type="submit" disabled={loading} style={{
                width: '100%', padding: '1.9rem',
                background: loading ? 'rgba(156,163,175,0.3)' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '1.4rem',
                fontSize: '1.8rem', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: loading ? 'none' : '0 10px 35px rgba(102,126,234,0.45)',
                letterSpacing: '0.05em',
              }}>
                {loading ? '送信中...' : 'リセットリンクを送信'}
              </button>

              <div style={{ textAlign: 'center', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <Link href="/login" style={{ fontSize: '1.4rem', color: 'rgba(180,160,255,0.75)', textDecoration: 'none', fontWeight: 500 }}>
                  ← ログインページに戻る
                </Link>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '1.4rem', fontWeight: 600,
  color: 'rgba(255,255,255,0.65)', marginBottom: '0.8rem', letterSpacing: '0.05em',
}
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '1.5rem 1.7rem', fontSize: '1.6rem',
  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '1.1rem', outline: 'none', color: 'white',
  transition: 'border-color 0.3s', boxSizing: 'border-box',
}
