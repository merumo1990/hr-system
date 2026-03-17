'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface WorkflowRequest {
  id: number
  type: string
  status: string
  created_at: string
  request_data: Record<string, string>
}

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  '申請中': { bg: '#fef3c7', color: '#d97706' },
  '承認済み': { bg: '#d1fae5', color: '#065f46' },
  '差し戻し': { bg: '#fee2e2', color: '#b91c1c' },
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
  const [employeeId, setEmployeeId] = useState<number | null>(null)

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
      setEmployeeId(empData.id)

      const { data, error } = await supabase
        .from('workflow_requests')
        .select('id, type, status, created_at, request_data')
        .eq('employee_id', empData.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      setRequests(data || [])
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
      {/* ヘッダー */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: '1.5rem 3rem',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 900, margin: 0 }}>HR System - 従業員ポータル</h1>
          <button
            onClick={() => router.push('/employee/dashboard')}
            style={{ padding: '0.8rem 1.8rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '2px solid white', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 'bold', cursor: 'pointer' }}
          >
            ← ダッシュボードに戻る
          </button>
        </div>
      </div>

      <div style={{ padding: '3rem', maxWidth: '900px', margin: '0 auto' }}>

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
              const statusStyle = STATUS_COLORS[req.status] || { bg: '#f3f4f6', color: '#374151' }
              return (
                <div key={req.id} style={{ background: 'white', borderRadius: '1.5rem', padding: '2rem 2.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '2rem' }}>
                  <div style={{ fontSize: '3rem' }}>{TYPE_ICONS[req.type] || '📄'}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '1.7rem', fontWeight: 700, color: '#333', marginBottom: '0.4rem' }}>{req.type}</div>
                    <div style={{ fontSize: '1.3rem', color: '#888' }}>申請日: {formatDate(req.created_at)}</div>
                    {req.request_data?.changed_date && (
                      <div style={{ fontSize: '1.3rem', color: '#888' }}>変更日: {req.request_data.changed_date}</div>
                    )}
                  </div>
                  <div style={{ padding: '0.6rem 1.5rem', background: statusStyle.bg, color: statusStyle.color, borderRadius: '2rem', fontSize: '1.4rem', fontWeight: 700 }}>
                    {req.status}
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
