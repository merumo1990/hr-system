'use client'

import { useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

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
      console.error('パスワードリセットエラー:', error)
      setError('パスワードリセットに失敗しました。メールアドレスを確認してください。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      display: 'flex',
      minHeight: '100vh',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    }}>
      <div style={{
        background: 'white',
        padding: '4rem',
        borderRadius: '2rem',
        boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
        maxWidth: '450px',
        width: '90%',
      }}>
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h1 style={{
            fontSize: '3.2rem',
            fontWeight: 900,
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            marginBottom: '1rem',
          }}>
            パスワードリセット
          </h1>
          <p style={{ fontSize: '1.6rem', color: '#666' }}>
            登録されているメールアドレスを入力してください
          </p>
        </div>

        <form onSubmit={handleResetPassword}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <FormField label="メールアドレス">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                style={inputStyle}
                required
                disabled={loading}
              />
            </FormField>

            {message && (
              <div style={{
                background: '#d1fae5',
                border: '2px solid #10b981',
                color: '#065f46',
                padding: '1.2rem',
                borderRadius: '0.8rem',
                fontSize: '1.4rem',
                textAlign: 'center',
              }}>
                ✅ {message}
              </div>
            )}

            {error && (
              <div style={{
                background: '#fee2e2',
                border: '2px solid #ef4444',
                color: '#991b1b',
                padding: '1.2rem',
                borderRadius: '0.8rem',
                fontSize: '1.4rem',
                textAlign: 'center',
              }}>
                ⚠️ {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '1.5rem',
                background: loading ? '#9ca3af' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '1.2rem',
                fontSize: '1.8rem',
                fontWeight: 'bold',
                cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: loading ? 'none' : '0 4px 15px rgba(102, 126, 234, 0.4)',
              }}
            >
              {loading ? '送信中...' : '📧 リセットリンクを送信'}
            </button>
          </div>
        </form>

        <div style={{
          marginTop: '3rem',
          paddingTop: '2rem',
          borderTop: '1px solid #e5e7eb',
          textAlign: 'center',
        }}>
          <Link href="/login" style={{
            fontSize: '1.5rem',
            color: '#667eea',
            textDecoration: 'none',
            fontWeight: 600,
          }}>
            ← ログインページに戻る
          </Link>
        </div>
      </div>
    </div>
  )
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{
        display: 'block',
        fontSize: '1.5rem',
        fontWeight: 600,
        color: '#333',
        marginBottom: '0.8rem',
      }}>
        {label}
      </label>
      {children}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '1.2rem 1.5rem',
  fontSize: '1.6rem',
  border: '2px solid #e5e7eb',
  borderRadius: '1rem',
  outline: 'none',
}