'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import EmployeeHeader from '@/app/components/EmployeeHeader'

interface WorkflowRequest {
  id: number
  type: string
  status: string
  created_at: string
  request_data: Record<string, string>
  rejection_reason: string | null
}

const STATUS_COLORS: Record<string, { bg: string; color: string; border: string }> = {
  '申請中':   { bg: '#fef3c7', color: '#d97706', border: '#f59e0b' },
  '承認済み':  { bg: '#d1fae5', color: '#065f46', border: '#10b981' },
  '差し戻し':  { bg: '#fee2e2', color: '#b91c1c', border: '#ef4444' },
  '再申請済み': { bg: '#ede9fe', color: '#5b21b6', border: '#7c3aed' },
  '再申請中':  { bg: '#fef3c7', color: '#b45309', border: '#d97706' },
  '取り下げ':  { bg: '#f3f4f6', color: '#6b7280', border: '#d1d5db' },
}

const TYPE_ICONS: Record<string, string> = {
  '住所変更': '🏠',
  '扶養追加': '👨‍👩‍👧',
  '扶養削除': '👤',
  '氏名変更': '✍️',
  '通勤経路変更': '🚃',
}

export default function EmployeeWorkflowPage() {
  const router = useRouter()
  const [requests, setRequests] = useState<WorkflowRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [withdrawing, setWithdrawing] = useState<number | null>(null)

  const handleWithdraw = async (req: WorkflowRequest) => {
    if (!confirm(`「${req.type}」の申請を取り下げますか？\nこの操作は取り消せません。`)) return
    setWithdrawing(req.id)
    try {
      const { error } = await supabase
        .from('workflow_requests')
        .update({ status: '取り下げ' })
        .eq('id', req.id)
      if (error) throw error
      setRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: '取り下げ' } : r))
    } catch {
      alert('取り下げに失敗しました')
    } finally {
      setWithdrawing(null)
    }
  }

  useEffect(() => {
    checkAuthAndLoad()
  }, [])

  const checkAuthAndLoad = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) { router.push('/login'); return }

      const { data: empData, error: empError } = await supabase
        .from('employees')
        .select('id')
        .eq('auth_user_id', user.id)
        .single()

      if (empError || !empData) { router.push('/login'); return }

      const { data, error } = await supabase
        .from('workflow_requests')
        .select('id, type, status, created_at, request_data, rejection_reason')
        .eq('employee_id', empData.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      // 再申請済みは元の差し戻し申請が削除されているので不要だが、念のため除外
      setRequests((data || []).filter(r => r.status !== '再申請済み'))
      setLoading(false)
    } catch {
      router.push('/login')
    }
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa' }}>
      <EmployeeHeader />

      <div style={{ padding: '3rem' }}>

        {/* タイトル + 新規申請ボタン */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#333', margin: 0 }}>申請一覧</h2>
          <button
            onClick={() => router.push('/employee/workflow/new')}
            style={{ padding: '1.2rem 2.5rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 15px rgba(102,126,234,0.4)' }}
          >
            ＋ 新規申請
          </button>
        </div>

        {/* 申請リスト */}
        {requests.length === 0 ? (
          <div style={{ background: 'white', borderRadius: '2rem', padding: '5rem', textAlign: 'center', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '4rem', marginBottom: '1.5rem' }}>📋</div>
            <div style={{ fontSize: '1.8rem', color: '#666', marginBottom: '2rem' }}>まだ申請がありません</div>
            <button
              onClick={() => router.push('/employee/workflow/new')}
              style={{ padding: '1.2rem 3rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              最初の申請をする
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {requests.map(req => {
              const statusStyle = STATUS_COLORS[req.status] || { bg: '#f3f4f6', color: '#374151', border: '#e5e7eb' }
              const isRejected = req.status === '差し戻し'
              const isPending = req.status === '申請中'
              const isExpanded = expandedId === req.id

              return (
                <div
                  key={req.id}
                  style={{
                    background: 'white',
                    borderRadius: '1.5rem',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
                    border: isRejected ? `2px solid #fca5a5` : '2px solid transparent',
                    overflow: 'hidden',
                  }}
                >
                  {/* メイン行 */}
                  <div
                    style={{ padding: '2rem 2.5rem', display: 'flex', alignItems: 'center', gap: '2rem', cursor: isRejected ? 'pointer' : 'default' }}
                    onClick={() => isRejected && setExpandedId(isExpanded ? null : req.id)}
                  >
                    <div style={{ fontSize: '3rem' }}>{TYPE_ICONS[req.type] || '📄'}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '1.7rem', fontWeight: 700, color: '#333', marginBottom: '0.4rem' }}>{req.type}</div>
                      <div style={{ fontSize: '1.3rem', color: '#888' }}>申請日: {formatDate(req.created_at)}</div>
                      {req.request_data?.changed_date && (
                        <div style={{ fontSize: '1.3rem', color: '#888' }}>変更日: {req.request_data.changed_date}</div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }} onClick={e => e.stopPropagation()}>
                      <div style={{
                        padding: '0.6rem 1.5rem',
                        background: statusStyle.bg,
                        color: statusStyle.color,
                        border: `1px solid ${statusStyle.border}`,
                        borderRadius: '2rem',
                        fontSize: '1.4rem',
                        fontWeight: 700,
                      }}>
                        {req.status}
                      </div>
                      {isPending && (
                        <button
                          onClick={() => handleWithdraw(req)}
                          disabled={withdrawing === req.id}
                          style={{
                            padding: '0.6rem 1.4rem',
                            background: 'white',
                            color: '#6b7280',
                            border: '1px solid #d1d5db',
                            borderRadius: '2rem',
                            fontSize: '1.3rem',
                            fontWeight: 600,
                            cursor: withdrawing === req.id ? 'not-allowed' : 'pointer',
                            opacity: withdrawing === req.id ? 0.6 : 1,
                          }}
                        >
                          {withdrawing === req.id ? '処理中...' : '取り下げ'}
                        </button>
                      )}
                      {isRejected && (
                        <div style={{ fontSize: '1.3rem', color: '#9ca3af' }}>
                          {isExpanded ? '▲ 閉じる' : '▼ 詳細'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 差し戻し詳細パネル */}
                  {isRejected && isExpanded && (
                    <div style={{ borderTop: '1px solid #fee2e2', background: '#fff5f5', padding: '2rem 2.5rem' }}>
                      {/* 差し戻し理由 */}
                      {req.rejection_reason && (
                        <div style={{ marginBottom: '2rem' }}>
                          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#dc2626', marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            🔄 差し戻し理由
                          </div>
                          <div style={{
                            background: 'white',
                            border: '1px solid #fca5a5',
                            borderRadius: '1rem',
                            padding: '1.5rem 2rem',
                            fontSize: '1.5rem',
                            color: '#333',
                            lineHeight: 1.7,
                          }}>
                            {req.rejection_reason}
                          </div>
                        </div>
                      )}

                      {/* 再申請ボタン */}
                      <button
                        onClick={() => router.push(`/employee/workflow/new?resubmit=${req.id}`)}
                        style={{
                          width: '100%',
                          padding: '1.2rem',
                          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '1rem',
                          fontSize: '1.5rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: '0 4px 15px rgba(102,126,234,0.4)',
                        }}
                      >
                        ✏️ 内容を修正して再申請する
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
