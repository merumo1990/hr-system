'use client'

import { useState, useEffect } from 'react'

export default function MyNumberSubmitPage({ params }: { params: Promise<{ token: string }> }) {
  const [status, setStatus] = useState<'loading' | 'valid' | 'invalid' | 'expired' | 'used' | 'success'>('loading')
  const [token, setToken] = useState('')
  const [employeeName, setEmployeeName] = useState('')
  const [isFamily, setIsFamily] = useState(false)
  const [familyId, setFamilyId] = useState<string | null>(null)
  const [familyName, setFamilyName] = useState('')
  const [relationship, setRelationship] = useState('')

  const [myNumber, setMyNumber] = useState('')
  const [identityDoc, setIdentityDoc] = useState<File | null>(null)
  const [numberDoc, setNumberDoc] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    params.then(p => {
      setToken(p.token)
      checkToken(p.token)
    })
  }, [])

  const checkToken = async (tokenValue: string) => {
    try {
      const res = await fetch('/api/verify-mynumber-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tokenValue }),
      })
      const data = await res.json()
      if (data.status === 'valid') {
        setEmployeeName(data.name)
        setIsFamily(data.is_family ?? false)
        setFamilyId(data.family_id ?? null)
        setFamilyName(data.family_name ?? '')
        setRelationship(data.relationship ?? '')
        setStatus('valid')
      } else {
        setStatus(data.status)
      }
    } catch {
      setStatus('invalid')
    }
  }

  const handleSubmit = async () => {
    setError('')

    if (!myNumber || myNumber.length !== 12) {
      setError('マイナンバーは12桁で入力してください')
      return
    }
    // 扶養家族：番号確認書類のみ必須、身元確認書類は任意
    // 本人：両方必須
    if (!isFamily && !identityDoc) {
      setError('身元確認書類をアップロードしてください')
      return
    }
    if (!numberDoc) {
      setError('番号確認書類をアップロードしてください')
      return
    }

    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('token', token)
      formData.append('my_number', myNumber)
      if (identityDoc) formData.append('identity_doc', identityDoc)
      if (numberDoc) formData.append('number_doc', numberDoc)
      if (isFamily && familyId) formData.append('family_id', familyId)

      const res = await fetch('/api/submit-mynumber', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok) { setError(data.error || '提出に失敗しました'); return }
      setStatus('success')
    } catch {
      setError('提出に失敗しました。もう一度お試しください。')
    } finally {
      setSubmitting(false)
    }
  }

  if (status === 'loading') return (
    <div style={centerStyle}>
      <div style={{ fontSize: '2rem', color: '#999' }}>確認中...</div>
    </div>
  )

  if (status === 'invalid') return (
    <div style={centerStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: '4rem', textAlign: 'center', marginBottom: '1rem' }}>❌</div>
        <h2 style={{ textAlign: 'center', color: '#ef4444' }}>無効なURLです</h2>
        <p style={{ textAlign: 'center', color: '#666' }}>このリンクは無効です。人事部にお問い合わせください。</p>
      </div>
    </div>
  )

  if (status === 'expired') return (
    <div style={centerStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: '4rem', textAlign: 'center', marginBottom: '1rem' }}>⏰</div>
        <h2 style={{ textAlign: 'center', color: '#f59e0b' }}>有効期限切れ</h2>
        <p style={{ textAlign: 'center', color: '#666' }}>このリンクの有効期限が切れています。人事部に再送をご依頼ください。</p>
      </div>
    </div>
  )

  if (status === 'used') return (
    <div style={centerStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: '4rem', textAlign: 'center', marginBottom: '1rem' }}>✅</div>
        <h2 style={{ textAlign: 'center', color: '#10b981' }}>提出済みです</h2>
        <p style={{ textAlign: 'center', color: '#666' }}>すでにマイナンバーの提出が完了しています。</p>
      </div>
    </div>
  )

  if (status === 'success') return (
    <div style={centerStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: '4rem', textAlign: 'center', marginBottom: '1rem' }}>✅</div>
        <h2 style={{ textAlign: 'center', color: '#10b981', fontSize: '2.4rem', fontWeight: 900 }}>提出が完了しました</h2>
        <p style={{ textAlign: 'center', color: '#666', fontSize: '1.5rem', marginTop: '1rem' }}>
          マイナンバーの提出ありがとうございました。<br />
          内容を確認次第、担当者よりご連絡いたします。
        </p>
        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <a
            href="/employee/dashboard"
            style={{
              display: 'inline-block',
              padding: '1.2rem 3rem',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              borderRadius: '1.2rem',
              fontSize: '1.5rem',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            🏠 ポータルへ戻る
          </a>
        </div>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa', padding: '3rem 1rem' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto' }}>

        {/* ヘッダー */}
        <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: '2rem 2rem 0 0', padding: '3rem', color: 'white', textAlign: 'center' }}>
          <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🔒</div>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, margin: 0 }}>マイナンバー提出フォーム</h1>
          <p style={{ fontSize: '1.4rem', marginTop: '0.5rem', opacity: 0.9 }}>{employeeName} 様</p>
          {isFamily && (
            <div style={{ marginTop: '1rem', background: 'rgba(255,255,255,0.2)', borderRadius: '1rem', padding: '0.8rem 1.5rem', display: 'inline-block' }}>
              <p style={{ fontSize: '1.4rem', margin: 0 }}>
                扶養家族（{relationship}）：{familyName} 様のマイナンバー提出
              </p>
            </div>
          )}
        </div>

        <div style={{ background: 'white', borderRadius: '0 0 2rem 2rem', padding: '3rem', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>

          {/* 注意書き */}
          <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '1rem', padding: '1.5rem', marginBottom: '2.5rem' }}>
            <p style={{ fontSize: '1.4rem', color: '#991b1b', fontWeight: 600, margin: 0 }}>⚠️ 特定個人情報 - 取扱注意</p>
            <ul style={{ fontSize: '1.3rem', color: '#7f1d1d', marginTop: '0.5rem', paddingLeft: '2rem', marginBottom: 0 }}>
              <li>このフォームはSSL暗号化通信で保護されています</li>
              <li>入力した情報は人事担当者のみ閲覧可能です</li>
              {!isFamily && <li>このURLは一度のみ使用可能です</li>}
            </ul>
          </div>

          {/* マイナンバー入力 */}
          <div style={{ marginBottom: '2.5rem' }}>
            <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 700, marginBottom: '1rem', color: '#333' }}>
              マイナンバー（12桁） <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="text" maxLength={12} value={myNumber}
              onChange={e => setMyNumber(e.target.value.replace(/\D/g, ''))}
              placeholder="123456789012"
              style={{ width: '100%', padding: '1.5rem', fontSize: '2rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', fontFamily: 'monospace', boxSizing: 'border-box', letterSpacing: '0.2em' }}
            />
            <p style={{ fontSize: '1.3rem', color: myNumber.length === 12 ? '#10b981' : '#999', marginTop: '0.5rem' }}>
              {myNumber.length}/12桁 {myNumber.length === 12 && '✅'}
            </p>
          </div>

          {/* 身元確認書類（本人のみ必須・扶養家族は任意） */}
          <div style={{ marginBottom: '2.5rem' }}>
            <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem', color: '#333' }}>
              📄 身元確認書類{' '}
              {isFamily
                ? <span style={{ fontSize: '1.2rem', color: '#6b7280', fontWeight: 400 }}>（任意）</span>
                : <span style={{ color: '#ef4444' }}>*</span>
              }
            </label>
            <p style={{ fontSize: '1.3rem', color: '#666', marginBottom: '1rem' }}>
              運転免許証・パスポート・健康保険証など
              {isFamily && <span style={{ color: '#6b7280' }}>　※扶養家族は省略可能です</span>}
            </p>
            {identityDoc ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', background: '#eff6ff', borderRadius: '0.8rem' }}>
                <span style={{ fontSize: '1.3rem', color: '#1d4ed8', flex: 1 }}>✅ {identityDoc.name}</span>
                <button onClick={() => setIdentityDoc(null)}
                  style={{ padding: '0.5rem 1rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>✕ 取消</button>
              </div>
            ) : (
              <label style={{ display: 'block', padding: '2rem', border: '2px dashed #d1d5db', borderRadius: '1rem', textAlign: 'center', cursor: 'pointer', fontSize: '1.4rem', color: '#6b7280' }}>
                📁 ファイルを選択（PDF・画像）
                <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }}
                  onChange={e => setIdentityDoc(e.target.files?.[0] || null)} />
              </label>
            )}
          </div>

          {/* 番号確認書類（全員必須） */}
          <div style={{ marginBottom: '2.5rem' }}>
            <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem', color: '#333' }}>
              🔢 番号確認書類 <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <p style={{ fontSize: '1.3rem', color: '#666', marginBottom: '1rem' }}>マイナンバーカード・通知カードなど</p>
            {numberDoc ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', background: '#eff6ff', borderRadius: '0.8rem' }}>
                <span style={{ fontSize: '1.3rem', color: '#1d4ed8', flex: 1 }}>✅ {numberDoc.name}</span>
                <button onClick={() => setNumberDoc(null)}
                  style={{ padding: '0.5rem 1rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>✕ 取消</button>
              </div>
            ) : (
              <label style={{ display: 'block', padding: '2rem', border: '2px dashed #d1d5db', borderRadius: '1rem', textAlign: 'center', cursor: 'pointer', fontSize: '1.4rem', color: '#6b7280' }}>
                📁 ファイルを選択（PDF・画像）
                <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }}
                  onChange={e => setNumberDoc(e.target.files?.[0] || null)} />
              </label>
            )}
          </div>

          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '0.8rem', padding: '1rem 1.5rem', marginBottom: '1.5rem', color: '#991b1b', fontSize: '1.4rem' }}>
              ⚠️ {error}
            </div>
          )}

          <button onClick={handleSubmit} disabled={submitting}
            style={{ width: '100%', padding: '1.8rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1.2rem', fontSize: '1.8rem', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer', opacity: submitting ? 0.6 : 1 }}>
            {submitting ? '送信中...' : '🔒 マイナンバーを提出する'}
          </button>
        </div>
      </div>
    </div>
  )
}

const centerStyle: React.CSSProperties = {
  minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f7fa'
}
const cardStyle: React.CSSProperties = {
  background: 'white', borderRadius: '2rem', padding: '4rem', maxWidth: '500px', width: '90%', boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
}