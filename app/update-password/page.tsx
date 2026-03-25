'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import VideoBackground from '@/app/components/VideoBackground'

function UpdatePasswordPageInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const token_hash = searchParams.get('token_hash')
    const type = searchParams.get('type')
    if (token_hash && type === 'recovery') {
      supabase.auth.verifyOtp({ token_hash, type: 'recovery' }).then(({ error }) => {
        if (error) setError('リンクが無効または期限切れです。もう一度リセットリンクを送ってください。')
        else setReady(true)
      })
    } else {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) setReady(true)
        else setError('リンクが無効です。もう一度パスワードリセットを行ってください。')
      })
    }
  }, [searchParams])

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    if (password.length < 8) { setError('パスワードは8文字以上で設定してください'); setLoading(false); return }
    if (password !== passwordConfirm) { setError('パスワードが一致しません'); setLoading(false); return }
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      alert('パスワードが更新されました！ログインページに移動します。')
      router.push('/login')
    } catch (error: any) {
      if (error.message?.includes('different from the old password'))
        setError('新しいパスワードは以前と異なるものを設定してください。')
      else
        setError('パスワードの更新に失敗しました。もう一度リセットリンクを送ってください。')
    } finally { setLoading(false) }
  }

  return (
    <div style={{
      display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center',
      position: 'relative', overflow: 'hidden', background: '#0f0c29',
    }}>
      <VideoBackground overlayOpacity={0.45} />

      <div style={{
        position: 'relative', zIndex: 10, width: '92%', maxWidth: '780px',
        background: 'rgba(10, 8, 30, 0.55)',
        backdropFilter: 'blur(32px)', WebkitBackdropFilter: 'blur(32px)',
        borderRadius: '2.8rem',
        border: '1px solid rgba(255,255,255,0.13)',
        boxShadow: '0 40px 100px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.1)',
        overflow: 'hidden',
      }}>
        {/* ヘッダー */}
        <div style={{ padding: '5rem 6rem 3.5rem', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
          <div style={{ fontSize: '3rem', fontWeight: 900, letterSpacing: '0.22em', color: 'white', textShadow: '0 0 30px rgba(249,115,22,0.4)' }}>IGNIS</div>
          <div style={{ fontSize: '1.15rem', letterSpacing: '0.4em', color: 'rgba(255,255,255,0.45)', fontWeight: 600, marginTop: '0.3rem' }}>HR SYSTEM</div>
          <p style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white', marginTop: '2rem', letterSpacing: '0.05em' }}>新しいパスワードの設定</p>
          <p style={{ fontSize: '1.35rem', color: 'rgba(255,255,255,0.4)', marginTop: '0.6rem' }}>新しいパスワードを入力してください</p>
        </div>

        {/* フォーム */}
        <div style={{ padding: '4rem 6rem 5rem' }}>
          {!ready && !error && (
            <div style={{ textAlign: 'center', fontSize: '1.5rem', color: 'rgba(255,255,255,0.5)', marginBottom: '2rem' }}>
              ⏳ 認証情報を確認中...
            </div>
          )}
          <form onSubmit={handleUpdatePassword}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <div>
                <label style={labelStyle}>新しいパスワード</label>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="8文字以上" required disabled={loading || !ready} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>パスワード（確認）</label>
                <input type="password" value={passwordConfirm} onChange={e => setPasswordConfirm(e.target.value)}
                  placeholder="もう一度入力してください" required disabled={loading || !ready} style={inputStyle} />
              </div>

              {error && (
                <div style={{ background: 'rgba(239,68,68,0.13)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', padding: '1.3rem 1.6rem', borderRadius: '1.1rem', fontSize: '1.4rem', textAlign: 'center' }}>
                  ⚠️ {error}
                </div>
              )}

              <button type="submit" disabled={loading || !ready} style={{
                width: '100%', padding: '1.9rem',
                background: (loading || !ready) ? 'rgba(156,163,175,0.3)' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '1.4rem',
                fontSize: '1.8rem', fontWeight: 'bold', cursor: (loading || !ready) ? 'not-allowed' : 'pointer',
                boxShadow: (loading || !ready) ? 'none' : '0 10px 35px rgba(102,126,234,0.45)',
                letterSpacing: '0.05em',
              }}>
                {loading ? '更新中...' : 'パスワードを更新'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function UpdatePasswordPage() {
  return (
    <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>読み込み中...</div>}>
      <UpdatePasswordPageInner />
    </Suspense>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '1.45rem', fontWeight: 600,
  color: 'rgba(255,255,255,0.65)', marginBottom: '0.8rem', letterSpacing: '0.05em',
}
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '1.6rem 1.8rem', fontSize: '1.7rem',
  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '1.1rem', outline: 'none', color: 'white',
  transition: 'border-color 0.3s', boxSizing: 'border-box',
}
