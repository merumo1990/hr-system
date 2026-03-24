'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import BackgroundCanvas from '@/app/components/BackgroundCanvas'

export default function LoginPage() {
  const router = useRouter()
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

const handleLogin = async (e: React.FormEvent) => {
  e.preventDefault()
  setLoading(true)
  setError('')

  try {
    // Supabase Authでログイン
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: formData.email,
      password: formData.password,
    })

    if (authError) throw authError

    // 従業員データを取得
    const { data: employeeData, error: employeeError } = await supabase
      .from('employees')
      .select('*')
      .eq('auth_user_id', authData.user.id)
      .single()

    if (employeeError) throw employeeError

    // 管理者かどうかで振り分け
    if (employeeData.is_admin) {
      router.push('/dashboard')  // 管理者用
    } else {
      router.push('/employee/dashboard')  // 従業員用
    }
  } catch (error: any) {
    console.error('ログインエラー:', error)
    setError('メールアドレスまたはパスワードが正しくありません')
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
      position: 'relative',
      overflow: 'hidden',
      background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 40%, #24243e 70%, #1a1a3e 100%)',
    }}>
      {/* Canvas背景アニメーション */}
      <BackgroundCanvas opacity={0.5} />

      {/* 色オーバーレイ */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.2) 0%, rgba(118, 75, 162, 0.25) 100%)',
        zIndex: 2,
      }}></div>

      {/* 光るアクセント */}
      <div style={{
        position: 'absolute',
        top: '-150px',
        right: '-150px',
        width: '600px',
        height: '600px',
        background: 'radial-gradient(circle, rgba(102, 126, 234, 0.15) 0%, transparent 70%)',
        zIndex: 2,
      }}></div>
      <div style={{
        position: 'absolute',
        bottom: '-150px',
        left: '-150px',
        width: '600px',
        height: '600px',
        background: 'radial-gradient(circle, rgba(118, 75, 162, 0.15) 0%, transparent 70%)',
        zIndex: 2,
      }}></div>
      <div style={{
        position: 'relative',
        zIndex: 10,
        background: 'rgba(255, 255, 255, 0.97)',
        padding: '4rem',
        borderRadius: '2rem',
        boxShadow: '0 20px 80px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255,255,255,0.1)',
        maxWidth: '450px',
        width: '90%',
        backdropFilter: 'blur(20px)',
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
            HR System
          </h1>
          <p style={{ fontSize: '1.6rem', color: '#666' }}>従業員ログイン</p>
        </div>

        <form onSubmit={handleLogin}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <FormField label="メールアドレス">
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="your@email.com"
                style={inputStyle}
                required
                disabled={loading}
              />
            </FormField>

            <FormField label="パスワード">
              <input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="パスワードを入力"
                style={inputStyle}
                required
                disabled={loading}
              />
            </FormField>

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
                transition: 'all 0.3s',
              }}
            >
              {loading ? 'ログイン中...' : '🔐 ログイン'}
            </button>
          </div>
           <div style={{ textAlign: 'center' }}>
              <Link href="/reset-password" style={{
                fontSize: '1.4rem',
                color: '#667eea',
                textDecoration: 'none',
                fontWeight: 600,
              }}>
                パスワードを忘れた方はこちら
              </Link>
            </div>
        </form>

        <div style={{
          marginTop: '3rem',
          paddingTop: '2rem',
          borderTop: '1px solid #e5e7eb',
          textAlign: 'center',
        }}>
          <p style={{ fontSize: '1.4rem', color: '#666' }}>
            アカウントをお持ちでない方は、管理者から招待メールをご確認ください。
          </p>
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
  transition: 'border-color 0.3s',
}