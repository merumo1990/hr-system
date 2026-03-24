'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import EmployeeHeader from '@/app/components/EmployeeHeader'

interface Document {
  id: number
  title: string
  type: string
  status: string
  created_at: string
  updated_date: string
  notes: string | null
  file_path: string | null
  employee_id: number | null
}

const STATUS_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  '合意待ち':  { bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
  '合意済み':  { bg: '#d1fae5', color: '#065f46', border: '#34d399' },
  '承認待ち':  { bg: '#dbeafe', color: '#1e40af', border: '#93c5fd' },
  '承認済み':  { bg: '#d1fae5', color: '#065f46', border: '#34d399' },
  '差し戻し':  { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
  '下書き':    { bg: '#f3f4f6', color: '#6b7280', border: '#d1d5db' },
}

export default function EmployeeDocumentsPage() {
  const router = useRouter()
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [employeeId, setEmployeeId] = useState<number | null>(null)

  useEffect(() => {
    initAndFetch()
  }, [])

  async function initAndFetch() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    // 自分の従業員IDを取得（auth_user_id優先、fallbackでemail）
    let emp: { id: number } | null = null
    const { data: empByAuth } = await supabase
      .from('employees')
      .select('id')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    emp = empByAuth
    if (!emp) {
      const { data: empByEmail } = await supabase
        .from('employees')
        .select('id')
        .eq('email', user.email)
        .maybeSingle()
      emp = empByEmail
    }

    if (!emp) { setLoading(false); return }
    setEmployeeId(emp.id)
    await fetchDocuments(emp.id)
  }

  async function fetchDocuments(empId: number) {
    setLoading(true)
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('employee_id', empId)
      .order('created_at', { ascending: false })

    if (!error) setDocuments(data || [])
    setLoading(false)
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '-'
    return new Date(dateStr).toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' })
  }

  const handleView = (doc: Document) => {
    if (doc.file_path) {
      window.open(doc.file_path, '_blank')
    } else {
      alert('書類ファイルがまだ生成されていません')
    }
  }

  const handleConsent = (doc: Document) => {
    router.push(`/consent/${doc.id}`)
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa' }}>
      <EmployeeHeader />

      <div style={{ padding: '3rem', maxWidth: '960px', margin: '0 auto' }}>
        {/* タイトル */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#1f2937', margin: 0 }}>📄 書類管理</h1>
          <p style={{ fontSize: '1.5rem', color: '#6b7280', marginTop: '0.5rem', marginBottom: 0 }}>
            あなたに送付された契約書・書類の確認と署名ができます
          </p>
        </div>

        {/* 書類一覧 */}
        {documents.length === 0 ? (
          <div style={{ background: 'white', borderRadius: '2rem', padding: '5rem', textAlign: 'center', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '5rem', marginBottom: '1.5rem' }}>📭</div>
            <div style={{ fontSize: '2rem', color: '#6b7280', fontWeight: 'bold', marginBottom: '0.8rem' }}>書類はまだありません</div>
            <div style={{ fontSize: '1.5rem', color: '#9ca3af' }}>管理者から書類が送付されるとここに表示されます</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {documents.map(doc => {
              const s = STATUS_STYLE[doc.status] || STATUS_STYLE['下書き']
              return (
                <div key={doc.id} style={{ background: 'white', borderRadius: '1.5rem', padding: '2.5rem 3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '2rem' }}>
                  {/* 書類アイコン */}
                  <div style={{ width: '5.5rem', height: '5.5rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem', flexShrink: 0 }}>
                    📄
                  </div>

                  {/* 書類情報 */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', marginBottom: '0.6rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1.8rem', fontWeight: 700, color: '#1f2937' }}>{doc.title}</span>
                      <span style={{ fontSize: '1.3rem', padding: '0.3rem 1rem', background: s.bg, color: s.color, border: `1.5px solid ${s.border}`, borderRadius: '0.6rem', fontWeight: 700 }}>
                        {doc.status}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '2rem', fontSize: '1.3rem', color: '#6b7280', flexWrap: 'wrap' }}>
                      <span>📁 {doc.type}</span>
                      <span>📅 送付日: {formatDate(doc.created_at)}</span>
                      {doc.notes && <span>📝 {doc.notes}</span>}
                    </div>
                  </div>

                  {/* アクションボタン */}
                  <div style={{ display: 'flex', gap: '1rem', flexShrink: 0 }}>
                    {doc.file_path && (
                      <button
                        onClick={() => handleView(doc)}
                        style={{ padding: '1rem 2rem', background: '#f3f4f6', color: '#374151', border: '2px solid #e5e7eb', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
                      >
                        👁️ 閲覧
                      </button>
                    )}
                    {doc.status === '合意待ち' && (
                      <button
                        onClick={() => handleConsent(doc)}
                        style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 12px rgba(16,185,129,0.3)' }}
                      >
                        ✍️ 署名・合意
                      </button>
                    )}
                    {doc.status === '合意済み' && (
                      <span style={{ padding: '1rem 2rem', background: '#d1fae5', color: '#065f46', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold' }}>
                        ✅ 合意済み
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
