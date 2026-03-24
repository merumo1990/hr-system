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
        width: '92%',
        maxWidth: '780px',
        background: 'rgba(10, 8, 30, 0.55)',
        backdropFilter: 'blur(32px)',
        WebkitBackdropFilter: 'blur(32px)',
        borderRadius: '2.8rem',
        border: '1px solid rgba(255, 255, 255, 0.13)',
        boxShadow: '0 40px 100px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.1)',
        overflow: 'hidden',
      }}>

        {/* ヘッダー部分 */}
        <div style={{
          padding: '5rem 6rem 3.5rem',
          textAlign: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
        }}>
          {/* IGNISブランド（テキストのみ・中央） */}
          <div style={{ textAlign: 'center', marginBottom: '1.6rem' }}>
            <div style={{
              fontSize: '3.6rem',
              fontWeight: 900,
              letterSpacing: '0.28em',
              color: 'white',
              lineHeight: 1,
              textShadow: '0 0 30px rgba(249,115,22,0.5)',
            }}>IGNIS</div>
            <div style={{
              fontSize: '1.25rem',
              letterSpacing: '0.45em',
              color: 'rgba(255,255,255,0.5)',
              fontWeight: 600,
              marginTop: '0.6rem',
            }}>HR SYSTEM</div>
          </div>

          <p style={{
            fontSize: '1.5rem',
            color: 'rgba(255,255,255,0.38)',
            letterSpacing: '0.25em',
            marginTop: '0.5rem',
            fontWeight: 500,
          }}>
            — ログイン —
          </p>
        </div>

        {/* フォーム部分 */}
        <div style={{ padding: '4rem 6rem 5rem' }}>
          <form onSubmit={handleLogin}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2.4rem' }}>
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
                  background: 'rgba(239,68,68,0.13)',
                  border: '1px solid rgba(239,68,68,0.4)',
                  color: '#fca5a5',
                  padding: '1.4rem 1.8rem',
                  borderRadius: '1.2rem',
                  fontSize: '1.45rem',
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
                  padding: '2rem',
                  background: loading
                    ? 'rgba(156,163,175,0.3)'
                    : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '1.4rem',
                  fontSize: '1.9rem',
                  fontWeight: 'bold',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  boxShadow: loading ? 'none' : '0 10px 35px rgba(102,126,234,0.45)',
                  transition: 'all 0.3s',
                  letterSpacing: '0.1em',
                  marginTop: '0.8rem',
                }}
              >
                {loading ? 'ログイン中...' : 'ログイン'}
              </button>

              <div style={{ textAlign: 'center' }}>
                <Link href="/reset-password" style={{
                  fontSize: '1.4rem',
                  color: 'rgba(180,160,255,0.75)',
                  textDecoration: 'none',
                  fontWeight: 500,
                }}>
                  パスワードを忘れた方はこちら
                </Link>
              </div>
            </div>
          </form>

          <div style={{
            marginTop: '3.5rem',
            paddingTop: '2.5rem',
            borderTop: '1px solid rgba(255,255,255,0.07)',
            textAlign: 'center',
          }}>
            <p style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.3)' }}>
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
        fontSize: '1.45rem',
        fontWeight: 600,
        color: 'rgba(255,255,255,0.65)',
        marginBottom: '0.9rem',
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
  padding: '1.6rem 1.8rem',
  fontSize: '1.7rem',
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '1.1rem',
  outline: 'none',
  color: 'white',
  transition: 'border-color 0.3s, background 0.3s',
  boxSizing: 'border-box',
}
