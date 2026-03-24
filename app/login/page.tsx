'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import VideoBackground from '@/app/components/VideoBackground'

export default function LoginPage() {
  const router = useRouter()
  const [formData, setFormData] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      })
      if (authError) throw authError

      const { data: employeeData, error: employeeError } = await supabase
        .from('employees')
        .select('*')
        .eq('auth_user_id', authData.user.id)
        .single()
      if (employeeError) throw employeeError

      if (employeeData.is_admin) {
        router.push('/dashboard')
      } else {
        router.push('/employee/dashboard')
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
      background: '#0f0c29',
    }}>
      <VideoBackground overlayOpacity={0.45} />

      {/* ログインカード */}
      <div style={{
        position: 'relative',
        zIndex: 10,
        width: '90%',
        maxWidth: '620px',
        background: 'rgba(15, 12, 41, 0.6)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        borderRadius: '2.4rem',
        border: '1px solid rgba(255, 255, 255, 0.15)',
        boxShadow: '0 30px 80px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.1)',
        overflow: 'hidden',
      }}>
        {/* ヘッダー部分 */}
        <div style={{
          padding: '4rem 5rem 3rem',
          textAlign: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}>
          {/* IGNISロゴ */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1.4rem', marginBottom: '1.2rem' }}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '1.4rem',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <svg width="36" height="36" viewBox="0 0 40 44" fill="none">
                <defs>
                  <linearGradient id="loginFlame" x1="20" y1="44" x2="20" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#dc2626"/>
                    <stop offset="50%" stopColor="#f97316"/>
                    <stop offset="100%" stopColor="#fbbf24"/>
                  </linearGradient>
                </defs>
                <path d="M20 2 C20 2 30 12 30 22 C30 28 26 32 22 33 C24 29 23 25 20 22 C17 25 16 29 18 33 C14 32 10 28 10 22 C10 12 20 2 20 2Z" fill="url(#loginFlame)"/>
                <path d="M20 26 C20 26 24 30 24 34 C24 38 22 41 20 42 C18 41 16 38 16 34 C16 30 20 26 20 26Z" fill="white" opacity="0.9"/>
              </svg>
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: '2.4rem', fontWeight: 900, letterSpacing: '0.18em', color: 'white', lineHeight: 1 }}>IGNIS</div>
              <div style={{ fontSize: '1.1rem', letterSpacing: '0.45em', color: 'rgba(255,255,255,0.5)', fontWeight: 600, marginTop: '0.3rem' }}>HR SYSTEM</div>
            </div>
          </div>
          <p style={{ fontSize: '1.5rem', color: 'rgba(255,255,255,0.45)', letterSpacing: '0.1em', marginTop: '0.8rem' }}>
            ログイン
          </p>
        </div>

        {/* フォーム部分 */}
        <div style={{ padding: '3.5rem 5rem 4rem' }}>
          <form onSubmit={handleLogin}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2.2rem' }}>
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
                  background: 'rgba(239,68,68,0.15)',
                  border: '1px solid rgba(239,68,68,0.4)',
                  color: '#fca5a5',
                  padding: '1.2rem 1.5rem',
                  borderRadius: '1rem',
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
                  padding: '1.8rem',
                  background: loading ? 'rgba(156,163,175,0.3)' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '1.2rem',
                  fontSize: '1.8rem',
                  fontWeight: 'bold',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  boxShadow: loading ? 'none' : '0 8px 30px rgba(102, 126, 234, 0.4)',
                  transition: 'all 0.3s',
                  letterSpacing: '0.05em',
                }}
              >
                {loading ? 'ログイン中...' : 'ログイン'}
              </button>

              <div style={{ textAlign: 'center' }}>
                <Link href="/reset-password" style={{
                  fontSize: '1.4rem',
                  color: 'rgba(180,160,255,0.8)',
                  textDecoration: 'none',
                  fontWeight: 500,
                }}>
                  パスワードを忘れた方はこちら
                </Link>
              </div>
            </div>
          </form>

          <div style={{
            marginTop: '3rem',
            paddingTop: '2.5rem',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            textAlign: 'center',
          }}>
            <p style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.35)' }}>
              アカウントをお持ちでない方は、管理者から招待メールをご確認ください。
            </p>
          </div>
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
        fontSize: '1.4rem',
        fontWeight: 600,
        color: 'rgba(255,255,255,0.7)',
        marginBottom: '0.8rem',
        letterSpacing: '0.05em',
      }}>
        {label}
      </label>
      {children}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '1.4rem 1.6rem',
  fontSize: '1.6rem',
  background: 'rgba(255,255,255,0.07)',
  border: '1px solid rgba(255,255,255,0.15)',
  borderRadius: '1rem',
  outline: 'none',
  color: 'white',
  transition: 'border-color 0.3s, background 0.3s',
}
