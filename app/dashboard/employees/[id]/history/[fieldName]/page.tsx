'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'

interface ChangeLog {
  id: string
  field_name: string
  field_label?: string
  before_value?: string
  after_value?: string
  changed_by_name?: string
  changed_at: string
}

export default function FieldHistoryPage({ params }: { params: Promise<{ id: string; fieldName: string }> }) {
  const { id, fieldName } = use(params)
  const decodedFieldName = decodeURIComponent(fieldName)
  const [logs, setLogs] = useState<ChangeLog[]>([])
  const [employeeName, setEmployeeName] = useState('')
  const [fieldLabel, setFieldLabel] = useState(decodedFieldName)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [empRes, fieldRes, logRes] = await Promise.all([
          supabase.from('employees').select('last_name, first_name, name').eq('id', id).single(),
          supabase.from('form_fields').select('field_label').eq('field_name', decodedFieldName).maybeSingle(),
          supabase.from('employee_change_logs').select('*').eq('employee_id', id).eq('field_name', decodedFieldName).order('changed_at', { ascending: false }),
        ])
        if (empRes.data) {
          const e = empRes.data
          setEmployeeName(e.last_name && e.first_name ? `${e.last_name} ${e.first_name}` : e.name || '')
        }
        if (fieldRes.data?.field_label) setFieldLabel(fieldRes.data.field_label)
        // ログのfield_labelからも取得
        if (logRes.data && logRes.data.length > 0 && logRes.data[0].field_label) {
          setFieldLabel(logRes.data[0].field_label)
        }
        setLogs(logRes.data || [])
      } catch (e) { console.error(e) }
      finally { setLoading(false) }
    }
    fetchData()
  }, [id, decodedFieldName])

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
        {/* パンくず */}
        <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link href="/dashboard/employees" style={{ color: '#6b7280', textDecoration: 'none' }}>従業員一覧</Link>
          <span>›</span>
          <Link href={`/dashboard/employees/${id}`} style={{ color: '#6b7280', textDecoration: 'none' }}>{employeeName || '従業員詳細'}</Link>
          <span>›</span>
          <span style={{ color: '#374151', fontWeight: 600 }}>{fieldLabel} の変更履歴</span>
        </div>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.3rem' }}>{employeeName}</div>
            <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#1f2937' }}>📋 {fieldLabel} の変更履歴</h1>
          </div>
          <Link href={`/dashboard/employees/${id}`} style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 詳細に戻る</Link>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '5rem', color: '#666', fontSize: '1.6rem' }}>読み込み中...</div>
        ) : logs.length === 0 ? (
          <div style={{ background: 'white', padding: '5rem', borderRadius: '2rem', textAlign: 'center', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>📋</div>
            <div style={{ fontSize: '1.6rem', color: '#666' }}>この項目の変更履歴はありません</div>
          </div>
        ) : (
          <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '2.5rem' }}>{logs.length}件の変更履歴</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {logs.map((log, idx) => (
                <div key={log.id} style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}>
                  {/* タイムライン線 */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                    <div style={{ width: '1.4rem', height: '1.4rem', borderRadius: '50%', background: idx === 0 ? '#dc2626' : '#d1d5db', border: `3px solid ${idx === 0 ? '#fecaca' : '#e5e7eb'}` }} />
                    {idx < logs.length - 1 && <div style={{ width: '2px', height: '5rem', background: '#e5e7eb', marginTop: '0.4rem' }} />}
                  </div>
                  {/* カード */}
                  <div style={{ flex: 1, padding: '2rem', background: idx === 0 ? '#fef9f9' : '#f9fafb', borderRadius: '1.2rem', border: `1px solid ${idx === 0 ? '#fecaca' : '#e5e7eb'}`, marginBottom: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                        <span style={{ fontSize: '1.4rem', fontWeight: 700, color: '#374151' }}>{log.changed_by_name || '不明'}</span>
                        {idx === 0 && <span style={{ padding: '0.2rem 0.8rem', background: '#dc2626', color: 'white', borderRadius: '2rem', fontSize: '1.1rem', fontWeight: 700 }}>最新</span>}
                      </div>
                      <span style={{ fontSize: '1.2rem', color: '#9ca3af' }}>{formatDate(log.changed_at)}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
                      <div style={{ padding: '0.8rem 1.5rem', background: '#fee2e2', color: '#991b1b', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600 }}>
                        {log.before_value || '（空）'}
                      </div>
                      <span style={{ fontSize: '1.6rem', color: '#6b7280' }}>→</span>
                      <div style={{ padding: '0.8rem 1.5rem', background: '#d1fae5', color: '#065f46', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600 }}>
                        {log.after_value || '（空）'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
