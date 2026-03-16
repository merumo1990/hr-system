'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'
import { highlightUnreplacedVariables, downloadDocumentAsPdf } from '@/app/lib/documentUtils'

type Document = {
  id: number
  title: string
  type: string
  employee_id: number | null
  employee_name: string | null
  status: string
  file_path: string | null
  file_size: string | null
  content: string | null
  template_id: number | null
  created_date: string
  updated_date: string
  created_at: string
  notes: string | null
  created_by: string | null
  approved_by: string | null
  rejected_reason: string | null
  requested_at: string | null
  agreed_at: string | null
}

function getStatusColor(status: string) {
  switch (status) {
    case '合意済み':
    case '承認済み': return { bg: '#d1fae5', text: '#065f46' }
    case '合意待ち':
    case '承認待ち': return { bg: '#fef3c7', text: '#92400e' }
    case '下書き': return { bg: '#f3f4f6', text: '#374151' }
    case '差し戻し': return { bg: '#fee2e2', text: '#991b1b' }
    default: return { bg: '#f3f4f6', text: '#374151' }
  }
}

export default function DocumentDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [doc, setDoc] = useState<Document | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)

  useEffect(() => {
    fetchDocument()
  }, [id])

  async function fetchDocument() {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('id', id)
      .single()

    if (error || !data) {
      router.push('/dashboard/documents')
      return
    }
    setDoc(data)

    // 署名付きダウンロードURL取得（1時間有効）
    if (data.file_path) {
      const { data: urlData } = await supabase.storage
        .from('documents')
        .createSignedUrl(data.file_path, 3600)
      if (urlData) setDownloadUrl(urlData.signedUrl)
    }
    setLoading(false)
  }

  async function updateStatus(newStatus: string, extra?: Record<string, string>) {
    setActionLoading(true)
    const today = new Date().toISOString().split('T')[0]
    const { error } = await supabase
      .from('documents')
      .update({ status: newStatus, updated_date: today, ...extra })
      .eq('id', id)

    if (!error) await fetchDocument()
    setActionLoading(false)
  }

  async function handleSendConsentRequest() {
    if (!doc?.employee_id) {
      setSendError('対象従業員が設定されていません')
      return
    }
    setActionLoading(true)
    setSendError(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/send-document-consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: doc.id,
          documentTitle: doc.title,
          employeeId: doc.employee_id,
          employeeName: doc.employee_name,
          authToken: session?.access_token,
        }),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || '送信に失敗しました')
      await fetchDocument()
    } catch (e: unknown) {
      setSendError(e instanceof Error ? e.message : '送信に失敗しました')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleDelete() {
    if (!confirm(`「${doc?.title}」を削除しますか？この操作は取り消せません。`)) return
    setActionLoading(true)

    if (doc?.file_path) {
      await supabase.storage.from('documents').remove([doc.file_path])
    }
    const { error } = await supabase.from('documents').delete().eq('id', id)
    if (!error) router.push('/dashboard/documents')
    else {
      alert('削除に失敗しました')
      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', color: '#666' }}>
          読み込み中...
        </div>
      </div>
    )
  }

  if (!doc) return null

  const statusColor = getStatusColor(doc.status)

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{
          background: 'white',
          padding: '2rem 3rem',
          borderRadius: '2rem',
          marginBottom: '3rem',
          boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.5rem' }}>
              <Link href="/dashboard/documents" style={{ color: '#667eea', textDecoration: 'none' }}>書類管理</Link>
              {' › '}書類詳細
            </div>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, color: '#333' }}>{doc.title}</h1>
          </div>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            {doc.template_id && (
              <button
                onClick={() => router.push(`/dashboard/documents/templates/${doc.template_id}/edit`)}
                style={{ padding: '1rem 2rem', background: '#e0e7ff', color: '#3730a3', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                ✏️ テンプレート編集
              </button>
            )}
            <button
              onClick={() => router.push('/dashboard/documents')}
              style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              ← 戻る
            </button>
            <button
              onClick={handleDelete}
              disabled={actionLoading}
              style={{ padding: '1rem 2rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              🗑 削除
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem', alignItems: 'start' }}>

          {/* 左カラム */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* テンプレート生成コンテンツのA4プレビュー */}
            {doc.content && (
              <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>書類内容</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.8)' }}>A4プレビュー</span>
                    <button
                      onClick={() => {
                        const isAgreed = doc.status === '合意済み' || doc.status === '承認済み'
                        doc.content && downloadDocumentAsPdf(doc.content, doc.title, isAgreed, doc.requested_at ?? null, doc.agreed_at ?? null)
                      }}
                      style={{ padding: '0.6rem 1.4rem', background: 'rgba(255,255,255,0.15)', color: 'white', border: '1px solid rgba(255,255,255,0.6)', borderRadius: '0.8rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      📥 PDFダウンロード
                    </button>
                  </div>
                </div>
                <div style={{ background: '#e5e7eb', padding: '2rem' }}>
                  <div style={{ background: 'white', width: '100%', minHeight: '297mm', padding: '20mm', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', fontSize: '1.4rem', lineHeight: 1.8, color: '#333', boxSizing: 'border-box' }}>
                    <style>{`
                      .doc-detail h1 { font-size: 2.2rem; font-weight: 800; margin: 1.5rem 0 1rem; }
                      .doc-detail h2 { font-size: 1.8rem; font-weight: 700; margin: 1.2rem 0 0.8rem; }
                      .doc-detail h3 { font-size: 1.6rem; font-weight: 600; margin: 1rem 0 0.6rem; }
                      .doc-detail p { margin: 0.6rem 0; }
                      .doc-detail table { width: 100%; min-width: 0 !important; border-collapse: collapse; margin: 1.5rem 0; table-layout: fixed; }
                      .doc-detail th, .doc-detail td { border: 1px solid #555; padding: 0.6rem 0.8rem; min-width: 0 !important; }
                      .doc-detail th { background: #f3f4f6; font-weight: 700; }
                      .doc-detail ul, .doc-detail ol { padding-left: 2rem; margin: 0.6rem 0; }
                      .doc-detail strong { font-weight: 700; }
                      .doc-detail em { font-style: italic; }
                      .doc-detail u { text-decoration: underline; }
                      .doc-detail s { text-decoration: line-through; }
                      .doc-detail [style*="text-align: center"] { text-align: center; }
                      .doc-detail [style*="text-align: right"] { text-align: right; }
                    `}</style>
                    <div className="doc-detail" dangerouslySetInnerHTML={{ __html: highlightUnreplacedVariables(doc.content) }} />
                  </div>
                </div>
              </div>
            )}

            {/* 書類情報 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>書類情報</div>
              </div>
              <div style={{ padding: '2.5rem' }}>
                {[
                  { label: '書類タイプ', value: doc.type },
                  { label: '対象従業員', value: doc.employee_name || '—' },
                  { label: '作成日', value: doc.created_date },
                  { label: '更新日', value: doc.updated_date },
                  { label: '作成者', value: doc.created_by || '—' },
                  { label: '承認者', value: doc.approved_by || '—' },
                  { label: 'ファイルサイズ', value: doc.file_size || '—' },
                ].map(({ label, value }) => (
                  <div key={label} style={{ display: 'flex', gap: '2rem', padding: '1.2rem 0', borderBottom: '1px solid #f3f4f6' }}>
                    <div style={{ minWidth: '130px', fontSize: '1.4rem', fontWeight: 600, color: '#888' }}>{label}</div>
                    <div style={{ fontSize: '1.6rem', color: '#333' }}>{value}</div>
                  </div>
                ))}

                {doc.notes && (
                  <div style={{ marginTop: '2rem' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 600, color: '#888', marginBottom: '0.8rem' }}>メモ・備考</div>
                    <div style={{ fontSize: '1.5rem', color: '#333', background: '#f9fafb', padding: '1.5rem', borderRadius: '1rem', lineHeight: 1.7 }}>
                      {doc.notes}
                    </div>
                  </div>
                )}

                {doc.rejected_reason && (
                  <div style={{ marginTop: '2rem', background: '#fee2e2', padding: '1.5rem', borderRadius: '1rem', borderLeft: '4px solid #ef4444' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#991b1b', marginBottom: '0.5rem' }}>差し戻し理由</div>
                    <div style={{ fontSize: '1.5rem', color: '#991b1b' }}>{doc.rejected_reason}</div>
                  </div>
                )}
              </div>
            </div>

            {/* ファイル */}
            {doc.file_path && (
              <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>添付ファイル</div>
                </div>
                <div style={{ padding: '2.5rem', display: 'flex', alignItems: 'center', gap: '2rem' }}>
                  <div style={{ fontSize: '4rem' }}>📎</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '1.6rem', fontWeight: 600, color: '#333', marginBottom: '0.3rem' }}>
                      {doc.file_path.split('/').pop()}
                    </div>
                    {doc.file_size && <div style={{ fontSize: '1.3rem', color: '#999' }}>{doc.file_size}</div>}
                  </div>
                  {downloadUrl ? (
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: '1rem 2rem',
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        color: 'white',
                        borderRadius: '1rem',
                        fontSize: '1.4rem',
                        fontWeight: 'bold',
                        textDecoration: 'none',
                      }}
                    >
                      ↓ ダウンロード
                    </a>
                  ) : (
                    <div style={{ fontSize: '1.3rem', color: '#999' }}>URLを生成中...</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 右カラム */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* ステータス・ワークフロー */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>ステータス</div>
              </div>
              <div style={{ padding: '2.5rem' }}>
                {/* 現在のステータス */}
                <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                  <span style={{
                    display: 'inline-block',
                    padding: '1rem 2.5rem',
                    background: statusColor.bg,
                    color: statusColor.text,
                    borderRadius: '1rem',
                    fontSize: '2rem',
                    fontWeight: 900,
                  }}>
                    {doc.status}
                  </span>
                </div>

                {/* ワークフロー操作 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                  {doc.status === '下書き' && (
                    <>
                      <div style={{ fontSize: '1.3rem', color: '#666', background: '#f9fafb', padding: '1rem', borderRadius: '0.8rem', lineHeight: 1.7 }}>
                        従業員に送付する方法を選択してください
                      </div>
                      {sendError && (
                        <div style={{ fontSize: '1.3rem', color: '#991b1b', background: '#fee2e2', padding: '1rem', borderRadius: '0.8rem' }}>
                          ⚠️ {sendError}
                        </div>
                      )}
                      <button
                        onClick={handleSendConsentRequest}
                        disabled={actionLoading}
                        style={{ width: '100%', padding: '1.2rem', background: '#f59e0b', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: actionLoading ? 'not-allowed' : 'pointer', boxShadow: '0 4px 12px rgba(245,158,11,0.4)' }}
                      >
                        {actionLoading ? '送信中...' : '✍️ 合意依頼として送付'}
                      </button>
                      <button
                        onClick={() => updateStatus('合意済み', { agreed_at: new Date().toISOString() })}
                        disabled={actionLoading}
                        style={{ width: '100%', padding: '1.2rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: actionLoading ? 'not-allowed' : 'pointer', boxShadow: '0 4px 12px rgba(16,185,129,0.4)' }}
                      >
                        📧 通知として送付
                      </button>
                    </>
                  )}

                  {(doc.status === '合意待ち' || doc.status === '承認待ち') && (
                    <>
                      <div style={{ fontSize: '1.4rem', color: '#92400e', background: '#fef3c7', padding: '1.2rem', borderRadius: '0.8rem', lineHeight: 1.7 }}>
                        📨 従業員への合意依頼を送付済みです。従業員の合意をお待ちください。
                      </div>
                      <button
                        onClick={() => updateStatus('下書き')}
                        disabled={actionLoading}
                        style={{ width: '100%', padding: '1.2rem', background: '#6b7280', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: actionLoading ? 'not-allowed' : 'pointer' }}
                      >
                        ↩ 送付取り消し（下書きに戻す）
                      </button>
                    </>
                  )}

                  {(doc.status === '合意済み' || doc.status === '承認済み') && (
                    <div style={{ fontSize: '1.4rem', color: '#065f46', background: '#d1fae5', padding: '1.2rem', borderRadius: '0.8rem', lineHeight: 1.7 }}>
                      ✅ 従業員が合意済みです。
                    </div>
                  )}
                </div>

                {/* ステータス遷移図 */}
                <div style={{ marginTop: '2.5rem', padding: '1.5rem', background: '#f9fafb', borderRadius: '1rem' }}>
                  <div style={{ fontSize: '1.2rem', color: '#999', fontWeight: 600, marginBottom: '1rem' }}>フロー</div>
                  {[
                    { label: '下書き', active: doc.status === '下書き' },
                    { label: '合意依頼中', active: doc.status === '合意待ち' || doc.status === '承認待ち' },
                    { label: '合意済み', active: doc.status === '合意済み' || doc.status === '承認済み' },
                  ].map((step, i) => (
                    <div key={step.label} style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: i < 2 ? '0.5rem' : 0 }}>
                      <div style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        background: step.active ? '#667eea' : '#e5e7eb',
                        flexShrink: 0,
                      }} />
                      <div style={{ fontSize: '1.3rem', color: step.active ? '#667eea' : '#999', fontWeight: step.active ? 700 : 400 }}>
                        {step.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 従業員リンク */}
            {doc.employee_id && (
              <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', padding: '2rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 600, color: '#888', marginBottom: '1rem' }}>対象従業員</div>
                <Link
                  href={`/dashboard/employees/${doc.employee_id}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                    padding: '1.2rem',
                    background: '#f3f4f6',
                    borderRadius: '1rem',
                    textDecoration: 'none',
                    color: '#333',
                    fontSize: '1.5rem',
                    fontWeight: 600,
                    transition: 'background 0.2s',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#e0e7ff'}
                  onMouseLeave={(e) => e.currentTarget.style.background = '#f3f4f6'}
                >
                  <span style={{ fontSize: '2.5rem' }}>👤</span>
                  {doc.employee_name}
                  <span style={{ marginLeft: 'auto', color: '#667eea' }}>→</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  )
}
