'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'

type Doc = {
  id: number
  title: string
  content: string | null
  status: string
  employee_name: string | null
}

export default function ConsentPage() {
  const params = useParams()
  const id = params.id as string

  const [doc, setDoc] = useState<Doc | null>(null)
  const [loading, setLoading] = useState(true)
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/consent?id=${id}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) setError(data.error)
        else {
          setDoc(data)
          if (data.status === '合意済み' || data.status === '承認済み') setAgreed(true)
        }
      })
      .catch(() => setError('書類の読み込みに失敗しました'))
      .finally(() => setLoading(false))
  }, [id])

  async function handleAgree() {
    if (!confirm('この書類の内容に同意しますか？')) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error)
      setAgreed(true)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '合意処理に失敗しました')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f7fa' }}>
        <div style={{ fontSize: '1.8rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }

  if (error || !doc) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f7fa' }}>
        <div style={{ background: 'white', borderRadius: '2rem', padding: '4rem', textAlign: 'center', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
          <div style={{ fontSize: '4rem', marginBottom: '1.5rem' }}>⚠️</div>
          <div style={{ fontSize: '1.8rem', color: '#ef4444', fontWeight: 700 }}>
            {error || '書類が見つかりません'}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa' }}>

      {/* ヘッダー */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: '2rem 3rem',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        gap: '1.5rem',
      }}>
        <div style={{ fontSize: '3rem' }}>✍️</div>
        <div>
          <div style={{ fontSize: '1.2rem', opacity: 0.85, marginBottom: '0.3rem' }}>IGNIS HR — 書類への合意依頼</div>
          <h1 style={{ fontSize: '2rem', fontWeight: 900, margin: 0 }}>{doc.title}</h1>
          {doc.employee_name && (
            <div style={{ fontSize: '1.3rem', opacity: 0.9, marginTop: '0.3rem' }}>対象：{doc.employee_name} さん</div>
          )}
        </div>
      </div>

      {/* 書類内容 */}
      {doc.content && (
        <div style={{ background: '#e5e7eb', padding: '2rem' }}>
          <div style={{ background: 'white', width: '100%', minHeight: '297mm', padding: '20mm', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', fontSize: '1.4rem', lineHeight: 1.8, color: '#333', boxSizing: 'border-box' }}>
            <style>{`
              .consent-doc table { width: 100%; min-width: 0 !important; border-collapse: collapse; table-layout: fixed; margin: 1.5rem 0; }
              .consent-doc th, .consent-doc td { border: 1px solid #555; padding: 0.6rem 0.8rem; min-width: 0 !important; }
              .consent-doc th { background: #f3f4f6; font-weight: 700; }
              .consent-doc p { margin: 0.6rem 0; }
              .consent-doc h1 { font-size: 2.2rem; font-weight: 800; margin: 1.5rem 0 1rem; }
              .consent-doc h2 { font-size: 1.8rem; font-weight: 700; margin: 1.2rem 0 0.8rem; }
              .consent-doc h3 { font-size: 1.6rem; font-weight: 600; margin: 1rem 0 0.6rem; }
              .consent-doc ul, .consent-doc ol { padding-left: 2rem; margin: 0.6rem 0; }
              .consent-doc strong { font-weight: 700; }
              .consent-doc em { font-style: italic; }
              .consent-doc u { text-decoration: underline; }
              .consent-doc s { text-decoration: line-through; }
              .consent-doc [style*="text-align: center"] { text-align: center; }
              .consent-doc [style*="text-align: right"] { text-align: right; }
            `}</style>
            <div className="consent-doc" dangerouslySetInnerHTML={{ __html: doc.content }} />
          </div>
        </div>
      )}

      {/* 合意ボタン */}
      <div style={{
        background: 'white',
        padding: '3rem',
        textAlign: 'center',
        borderTop: '1px solid #e5e7eb',
      }}>
        {agreed ? (
          <div>
            <div style={{ fontSize: '5rem', marginBottom: '1.5rem' }}>✅</div>
            <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#10b981', marginBottom: '1rem' }}>
              合意済みです
            </div>
            <div style={{ fontSize: '1.5rem', color: '#666' }}>
              この書類への合意が完了しました。ありがとうございます。
            </div>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: '1.6rem', color: '#555', marginBottom: '2rem', lineHeight: 1.8 }}>
              上記の書類内容をご確認の上、同意される場合は以下のボタンを押してください。
            </div>
            {error && (
              <div style={{ background: '#fee2e2', color: '#991b1b', padding: '1.2rem', borderRadius: '1rem', marginBottom: '1.5rem', fontSize: '1.4rem' }}>
                ⚠️ {error}
              </div>
            )}
            <button
              onClick={handleAgree}
              disabled={submitting}
              style={{
                padding: '1.6rem 5rem',
                background: submitting ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '1.5rem',
                fontSize: '2rem',
                fontWeight: 900,
                cursor: submitting ? 'not-allowed' : 'pointer',
                boxShadow: submitting ? 'none' : '0 6px 20px rgba(16,185,129,0.5)',
                transition: 'all 0.2s',
              }}
            >
              {submitting ? '処理中...' : '✍️ この書類に同意する'}
            </button>
            <div style={{ fontSize: '1.3rem', color: '#999', marginTop: '1.5rem' }}>
              同意後は取り消しできません
            </div>
          </div>
        )}
      </div>

      <div style={{ textAlign: 'center', fontSize: '1.3rem', color: '#aaa', padding: '1.5rem', background: '#f9fafb', borderTop: '1px solid #e5e7eb' }}>
        IGNIS HR — このページはIGNIS HRシステムから自動生成されています
      </div>
    </div>
  )
}
