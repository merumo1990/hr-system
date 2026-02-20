'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function UpdatePasswordPage() {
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
      // token_hashを使ってセッションを確立
      supabase.auth.verifyOtp({ token_hash, type: 'recovery' }).then(({ error }) => {
        if (error) {
          setError('リンクが無効または期限切れです。もう一度リセットリンクを送ってください。')
        } else {
          setReady(true)
        }
      })
    } else {
      // すでにセッションがある場合
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          setReady(true)
        } else {
          setError('リンクが無効です。もう一度パスワードリセットを行ってください。')
        }
      })
    }
  }, [searchParams])

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (password.length < 8) {
      setError('パスワードは8文字以上で設定してください')
      setLoading(false)
      return
    }

    if (password !== passwordConfirm) {
      setError('パスワードが一致しません')
      setLoading(false)
      return
    }

    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      alert('パスワードが更新されました！ログインページに移動します。')
      router.push('/login')
    } catch (error: any) {
      console.error('パスワード更新エラー:', error)
      if (error.message?.includes('different from the old password')) {
        setError('新しいパスワードは以前と異なるものを設定してください。')
      } else {
        setError('パスワードの更新に失敗しました。もう一度リセットリンクを送ってください。')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    }}>
      <div style={{
        background: 'white', padding: '4rem', borderRadius: '2rem',
        boxShadow: '0 20px 60px rgba(0,0,0,0.3)',         maxWidth: '600px', width: '90%',
      }}>
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h1 style={{
            fontSize: '3.2rem', fontWeight: 900,
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: '1rem',
          }}>新しいパスワード</h1>
          <p style={{ fontSize: '1.6rem', color: '#666' }}>新しいパスワードを入力してください</p>
        </div>

        {!ready && !error && (
          <div style={{ textAlign: 'center', fontSize: '1.5rem', color: '#666', marginBottom: '2rem' }}>
            認証情報を確認中...
          </div>
        )}

        <form onSubmit={handleUpdatePassword}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 600, color: '#333', marginBottom: '0.8rem' }}>
                新しいパスワード
              </label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="8文字以上" required disabled={loading || !ready}
                style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 600, color: '#333', marginBottom: '0.8rem' }}>
                パスワード（確認）
              </label>
              <input type="password" value={passwordConfirm} onChange={e => setPasswordConfirm(e.target.value)}
                placeholder="もう一度入力してください" required disabled={loading || !ready}
                style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>

            {error && (
              <div style={{ background: '#fee2e2', border: '2px solid #ef4444', color: '#991b1b', padding: '1.2rem', borderRadius: '0.8rem', fontSize: '1.4rem', textAlign: 'center' }}>
                ⚠️ {error}
              </div>
            )}

            <button type="submit" disabled={loading || !ready} style={{
              width: '100%', padding: '1.5rem',
              background: (loading || !ready) ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: 'white', border: 'none', borderRadius: '1.2rem',
              fontSize: '1.8rem', fontWeight: 'bold', cursor: (loading || !ready) ? 'not-allowed' : 'pointer',
            }}>
              {loading ? '更新中...' : '✅ パスワードを更新'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}