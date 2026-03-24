'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { prepareHtmlForPrint } from '@/app/lib/documentUtils'
import { supabase } from '@/lib/supabase'

const SUPABASE_URL = 'https://hkqdymdvkfxhchvkslyo.supabase.co'

type Doc = {
  id: number
  title: string
  content: string | null
  file_path: string | null
  status: string
  employee_name: string | null
  agreed_at: string | null
  requested_at: string | null
}

function fmtStampDateTime(iso: string | null | undefined) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

// 管理画面と同一デザインの印鑑スタンプ（二重丸・まっすぐ・依頼日時・署名日時）
function ConsentStamp({ agreedAt, requestedAt }: { agreedAt?: string | null, requestedAt?: string | null }) {
  const RED = 'rgba(185, 28, 28, 0.85)'
  const reqStr = fmtStampDateTime(requestedAt)
  const agrStr = fmtStampDateTime(agreedAt)
  return (
    <div style={{
      position: 'absolute',
      top: 0,
      right: 0,
      width: '160px',
      height: '160px',
      border: `4px solid ${RED}`,
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'none',
      zIndex: 10,
      fontFamily: '"Hiragino Kaku Gothic Pro", "Meiryo", "Yu Gothic", sans-serif',
    }}>
      <div style={{
        width: '142px',
        height: '142px',
        border: `3px solid ${RED}`,
        borderRadius: '50%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}>
        <div style={{ width: '80%', borderBottom: `1.5px solid ${RED}`, paddingBottom: '5px', marginBottom: '5px', textAlign: 'center', color: RED }}>
          <div style={{ fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.06em', marginBottom: '2px' }}>依頼日時</div>
          <div style={{ fontSize: '0.5rem', letterSpacing: '0.02em', minHeight: '0.7rem' }}>{reqStr || '\u00a0'}</div>
        </div>
        <div style={{ fontSize: '1.4rem', fontWeight: 900, color: RED, letterSpacing: '0.08em', lineHeight: 1 }}>合意済み</div>
        <div style={{ width: '80%', borderTop: `1.5px solid ${RED}`, paddingTop: '5px', marginTop: '5px', textAlign: 'center', color: RED }}>
          <div style={{ fontSize: '0.5rem', letterSpacing: '0.02em', minHeight: '0.7rem', marginBottom: '2px' }}>{agrStr || '\u00a0'}</div>
          <div style={{ fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.06em' }}>署名日時</div>
        </div>
      </div>
    </div>
  )
}

const PDF_STYLES = `
  * { box-sizing: border-box; }
  body { margin: 0; padding: 0; position: relative; font-family: 'Hiragino Kaku Gothic Pro', 'Meiryo', 'Yu Gothic', sans-serif; font-size: 9pt; line-height: 1.6; color: #333; }
  h1 { font-size: 14pt; font-weight: 800; margin: 1.2em 0 0.8em; }
  h2 { font-size: 12pt; font-weight: 700; margin: 1em 0 0.6em; }
  h3 { font-size: 10pt; font-weight: 600; margin: 0.8em 0 0.5em; }
  p { margin: 0.5em 0; }
  table { width: 100%; border-collapse: collapse; margin: 1em 0; table-layout: fixed; }
  th, td { border: 1px solid #555; padding: 2pt 4pt; word-break: break-word; }
  th { background: #f3f4f6; font-weight: 700; }
  ul, ol { padding-left: 1.5em; margin: 0.5em 0; }
  strong { font-weight: 700; } em { font-style: italic; } u { text-decoration: underline; }
  [style*="text-align: center"] { text-align: center !important; }
  [style*="text-align: right"] { text-align: right !important; }
`

function buildStampHtml(agreedAt: string | null, requestedAt: string | null = null) {
  const RED = 'rgba(185, 28, 28, 0.85)'
  const reqStr = fmtStampDateTime(requestedAt)
  const agrStr = fmtStampDateTime(agreedAt)
  return `
<div style="position:absolute;top:0;right:0;width:160px;height:160px;border:4px solid ${RED};border-radius:50%;display:flex;align-items:center;justify-content:center;z-index:9999;pointer-events:none;font-family:'Hiragino Kaku Gothic Pro','Meiryo','Yu Gothic',sans-serif;">
  <div style="width:142px;height:142px;border:3px solid ${RED};border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;">
    <div style="width:80%;border-bottom:1.5px solid ${RED};padding-bottom:5px;margin-bottom:5px;text-align:center;color:${RED};">
      <div style="font-size:5.5pt;font-weight:700;letter-spacing:0.06em;margin-bottom:2px;">依頼日時</div>
      ${reqStr ? `<div style="font-size:5pt;letter-spacing:0.02em;">${reqStr}</div>` : '<div style="font-size:5pt;color:transparent;">-</div>'}
    </div>
    <div style="font-size:19pt;font-weight:900;color:${RED};letter-spacing:0.08em;line-height:1;">合意済み</div>
    <div style="width:80%;border-top:1.5px solid ${RED};padding-top:5px;margin-top:5px;text-align:center;color:${RED};">
      ${agrStr ? `<div style="font-size:5pt;letter-spacing:0.02em;margin-bottom:2px;">${agrStr}</div>` : '<div style="font-size:5pt;color:transparent;">-</div>'}
      <div style="font-size:5.5pt;font-weight:700;letter-spacing:0.06em;">署名日時</div>
    </div>
  </div>
</div>`
}

export default function ConsentPage() {
  const params = useParams()
  const id = params.id as string

  const [doc, setDoc] = useState<Doc | null>(null)
  const [loading, setLoading] = useState(true)
  const [agreed, setAgreed] = useState(false)
  const [agreedAt, setAgreedAt] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [homeUrl, setHomeUrl] = useState('/employee/dashboard')

  useEffect(() => {
    // 認証状態を確認して戻り先URLを決定
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const { data: emp } = await supabase
          .from('employees')
          .select('is_admin')
          .eq('auth_user_id', session.user.id)
          .single()
        if (emp?.is_admin) setHomeUrl('/dashboard')
      }
    })
  }, [])

  useEffect(() => {
    fetch(`/api/consent?id=${id}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) setError(data.error)
        else {
          setDoc(data)
          if (data.status === '合意済み' || data.status === '承認済み') {
            setAgreed(true)
            setAgreedAt(data.agreed_at || null)
          }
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
      setAgreedAt(result.agreedAt)
      setAgreed(true)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '合意処理に失敗しました')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDownloadPdf() {
    if (!doc) return
    setDownloading(true)
    try {
      // アップロードPDFの場合: Storageから直接ダウンロード
      if (doc.file_path) {
        const url = `${SUPABASE_URL}/storage/v1/object/public/documents/${doc.file_path}`
        const a = document.createElement('a')
        a.href = url
        a.download = `${doc.title}.pdf`
        a.target = '_blank'
        a.click()
        return
      }
      // HTMLテンプレートの場合: Puppeteerで生成
      if (!doc.content) return
      const currentAgreedAt = agreedAt || doc.agreed_at || null
      const currentRequestedAt = doc.requested_at || null
      const stampHtml = buildStampHtml(currentAgreedAt, currentRequestedAt)
      const processedContent = prepareHtmlForPrint(doc.content)
      const fullHtml = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><style>${PDF_STYLES}</style></head><body>${processedContent}${stampHtml}</body></html>`
      const res = await fetch('/api/pdf/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ htmlContent: fullHtml, filename: doc.title }),
      })
      if (!res.ok) throw new Error('PDF生成失敗')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${doc.title}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      alert('PDFのダウンロードに失敗しました')
    } finally {
      setDownloading(false)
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

  const stampAgreedAt = agreedAt || doc.agreed_at

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa' }}>

      {/* ヘッダー */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: '2rem 3rem',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ fontSize: '3rem' }}>✍️</div>
          <div>
            <div style={{ fontSize: '1.2rem', opacity: 0.85, marginBottom: '0.3rem' }}>IGNIS HR — 書類への合意依頼</div>
            <h1 style={{ fontSize: '2rem', fontWeight: 900, margin: 0 }}>{doc.title}</h1>
            {doc.employee_name && (
              <div style={{ fontSize: '1.3rem', opacity: 0.9, marginTop: '0.3rem' }}>対象：{doc.employee_name} さん</div>
            )}
          </div>
        </div>
        {agreed && (
          <button
            onClick={handleDownloadPdf}
            disabled={downloading}
            style={{
              padding: '1rem 2rem',
              background: downloading ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.15)',
              color: 'white',
              border: '1px solid rgba(255,255,255,0.6)',
              borderRadius: '1rem',
              fontSize: '1.4rem',
              fontWeight: 700,
              cursor: downloading ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {downloading ? '生成中...' : '📥 PDFダウンロード'}
          </button>
        )}
      </div>

      {/* 書類内容: アップロードPDF */}
      {doc.file_path && (
        <div style={{ background: '#e5e7eb', padding: '2rem' }}>
          <div style={{ position: 'relative', borderRadius: '0.5rem', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }}>
            <iframe
              src={`${SUPABASE_URL}/storage/v1/object/public/documents/${doc.file_path}`}
              style={{
                width: '100%',
                height: '80vh',
                border: 'none',
                display: 'block',
              }}
              title={doc.title}
            />
            {/* スタンプはiframe上に重ねる。PDFビューワーのツールバー（約40px）を避けて配置 */}
            {agreed && (
              <div style={{
                position: 'absolute',
                top: '3.5rem',
                right: '1rem',
                zIndex: 10,
                pointerEvents: 'none',
              }}>
                <ConsentStamp agreedAt={stampAgreedAt} requestedAt={doc.requested_at} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 書類内容: HTMLテンプレート */}
      {doc.content && !doc.file_path && (
        <div style={{ background: '#e5e7eb', padding: '2rem' }}>
          <div style={{
            background: 'white',
            width: '100%',
            minHeight: '297mm',
            padding: '20mm',
            boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
            fontSize: '1.4rem',
            lineHeight: 1.8,
            color: '#333',
            boxSizing: 'border-box',
            position: 'relative',
          }}>
            {/* 合意スタンプ */}
            {agreed && (
              <ConsentStamp agreedAt={stampAgreedAt} requestedAt={doc.requested_at} />
            )}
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
            <div style={{ fontSize: '1.5rem', color: '#666', marginBottom: '2rem' }}>
              この書類への合意が完了しました。ありがとうございます。
            </div>
            <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={handleDownloadPdf}
                disabled={downloading}
                style={{
                  padding: '1.2rem 3rem',
                  background: downloading ? '#9ca3af' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '1.2rem',
                  fontSize: '1.6rem',
                  fontWeight: 700,
                  cursor: downloading ? 'not-allowed' : 'pointer',
                  boxShadow: downloading ? 'none' : '0 4px 15px rgba(102,126,234,0.4)',
                }}
              >
                {downloading ? '生成中...' : '📥 合意済み書類をダウンロード'}
              </button>
              <a
                href={homeUrl}
                style={{
                  padding: '1.2rem 3rem',
                  background: 'white',
                  color: '#667eea',
                  border: '2px solid #667eea',
                  borderRadius: '1.2rem',
                  fontSize: '1.6rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                🏠 メインページへ戻る
              </a>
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
