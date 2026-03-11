'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'
import { replaceTemplateVariables } from '@/app/lib/documentUtils'

type SetTemplate = {
  id: number
  order_index: number
  template: {
    id: number
    name: string
    admin_name: string | null
    requires_agreement: boolean
    status: string
    content: string | null
  }
}

type DocumentSet = {
  id: number
  name: string
  description: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

type Employee = {
  id: number
  last_name: string
  first_name: string
  department: string | null
  position: string | null
}

export default function DocumentSetDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [set, setSet] = useState<DocumentSet | null>(null)
  const [setTemplates, setSetTemplates] = useState<SetTemplate[]>([])
  const [loading, setLoading] = useState(true)

  // 送付モーダル関連
  const [showSendModal, setShowSendModal] = useState(false)
  const [allEmployees, setAllEmployees] = useState<Employee[]>([])
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<Set<number>>(new Set())
  const [sending, setSending] = useState(false)
  const [sendResult, setSendResult] = useState<{ success: number; errors: string[] } | null>(null)

  useEffect(() => {
    fetchData()
  }, [id])

  async function fetchData() {
    setLoading(true)

    const [setRes, templatesRes] = await Promise.all([
      supabase.from('document_sets').select('*').eq('id', id).single(),
      supabase
        .from('document_set_templates')
        .select('id, order_index, template:template_id(id, name, admin_name, requires_agreement, status, content)')
        .eq('set_id', id)
        .order('order_index'),
    ])

    if (!setRes.data) {
      router.push('/dashboard/documents/sets')
      return
    }

    setSet(setRes.data)
    setSetTemplates((templatesRes.data || []) as unknown as SetTemplate[])
    setLoading(false)
  }

  async function handleDelete() {
    if (!set) return
    if (!confirm(`「${set.name}」を削除しますか？\nこの操作は元に戻せません。`)) return
    await supabase.from('document_set_templates').delete().eq('set_id', id)
    await supabase.from('document_sets').delete().eq('id', id)
    router.push('/dashboard/documents/sets')
  }

  async function openSendModal() {
    const { data } = await supabase
      .from('employees')
      .select('id, last_name, first_name, department, position')
      .order('last_name')
    setAllEmployees(data || [])
    setSelectedEmployeeIds(new Set())
    setEmployeeSearch('')
    setSendResult(null)
    setShowSendModal(true)
  }

  function toggleEmployee(empId: number) {
    setSelectedEmployeeIds(prev => {
      const next = new Set(prev)
      if (next.has(empId)) next.delete(empId)
      else next.add(empId)
      return next
    })
  }

  function toggleAll(visible: Employee[]) {
    const visibleIds = visible.map(e => e.id)
    const allSelected = visibleIds.every(id => selectedEmployeeIds.has(id))
    setSelectedEmployeeIds(prev => {
      const next = new Set(prev)
      if (allSelected) {
        visibleIds.forEach(id => next.delete(id))
      } else {
        visibleIds.forEach(id => next.add(id))
      }
      return next
    })
  }

  async function handleSend() {
    if (selectedEmployeeIds.size === 0) {
      alert('従業員を選択してください')
      return
    }
    if (!set) return

    setSending(true)
    const today = new Date().toISOString().split('T')[0]
    let successCount = 0
    const errors: string[] = []

    for (const empId of Array.from(selectedEmployeeIds)) {
      const emp = allEmployees.find(e => e.id === empId)
      if (!emp) continue

      for (const st of setTemplates) {
        if (!st.template) continue

        try {
          // 変数置換
          const rawContent = st.template.content || ''
          const generatedContent = rawContent
            ? await replaceTemplateVariables(rawContent, empId, supabase)
            : ''

          const status = st.template.requires_agreement ? '承認待ち' : '承認済み'

          const { error } = await supabase.from('documents').insert({
            title: `${st.template.name}（${emp.last_name}${emp.first_name}）`,
            type: st.template.name,
            employee_id: empId,
            employee_name: `${emp.last_name}${emp.first_name}`,
            status,
            content: generatedContent,
            template_id: st.template.id,
            created_date: today,
            updated_date: today,
            notes: `書類セット「${set.name}」から送付`,
          })

          if (error) {
            errors.push(`${emp.last_name}${emp.first_name} / ${st.template.name}: ${error.message}`)
          } else {
            successCount++
          }
        } catch (e: unknown) {
          errors.push(`${emp.last_name}${emp.first_name} / ${st.template.name}: エラー発生`)
        }
      }
    }

    setSending(false)
    setSendResult({ success: successCount, errors })
  }

  const filteredEmployees = allEmployees.filter(emp =>
    employeeSearch === '' ||
    `${emp.last_name}${emp.first_name}`.includes(employeeSearch) ||
    (emp.department || '').includes(employeeSearch)
  )

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }

  if (!set) return null

  const agreementCount = setTemplates.filter(st => st.template?.requires_agreement).length
  const noticeCount = setTemplates.filter(st => !st.template?.requires_agreement).length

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
            <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.4rem' }}>
              <Link href="/dashboard/documents/sets" style={{ color: '#667eea', textDecoration: 'none' }}>書類セット一覧</Link>
              {' › '}{set.name}
            </div>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, color: '#333' }}>{set.name}</h1>
            {set.description && (
              <p style={{ fontSize: '1.4rem', color: '#666', marginTop: '0.5rem' }}>{set.description}</p>
            )}
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={() => router.push(`/dashboard/documents/sets/${id}/edit`)}
              style={{ padding: '1rem 2rem', background: '#e0e7ff', color: '#3730a3', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              ✏️ 編集
            </button>
            <button
              onClick={handleDelete}
              style={{ padding: '1rem 2rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              🗑️ 削除
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '2rem', alignItems: 'start' }}>

          {/* 左：テンプレート一覧 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* テンプレート一覧 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>含まれるテンプレート</div>
                <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.85)', background: 'rgba(255,255,255,0.2)', padding: '0.4rem 1rem', borderRadius: '1rem' }}>
                  {setTemplates.length}件
                </div>
              </div>

              {setTemplates.length === 0 ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: '#999', fontSize: '1.5rem' }}>
                  テンプレートが登録されていません
                </div>
              ) : (
                <div style={{ padding: '2rem' }}>
                  {setTemplates.map((st, i) => (
                    <div
                      key={st.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1.5rem',
                        padding: '1.5rem 2rem',
                        marginBottom: '1rem',
                        background: '#f9fafb',
                        borderRadius: '1.2rem',
                        border: '1px solid #e5e7eb',
                      }}
                    >
                      <div style={{
                        width: '3.5rem',
                        height: '3.5rem',
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '1.4rem',
                        fontWeight: 900,
                        flexShrink: 0,
                      }}>
                        {i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <Link
                          href={`/dashboard/documents/templates/${st.template?.id}`}
                          style={{ fontSize: '1.5rem', fontWeight: 600, color: '#667eea', textDecoration: 'none' }}
                          onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                          onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                        >
                          {st.template?.name}
                        </Link>
                        {st.template?.admin_name && (
                          <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.2rem' }}>{st.template.admin_name}</div>
                        )}
                        <div style={{ marginTop: '0.6rem', display: 'flex', gap: '0.6rem' }}>
                          <span style={{
                            padding: '0.3rem 0.8rem',
                            borderRadius: '0.5rem',
                            fontSize: '1.2rem',
                            fontWeight: 600,
                            background: st.template?.requires_agreement ? '#fef3c7' : '#f0fdf4',
                            color: st.template?.requires_agreement ? '#92400e' : '#166534',
                          }}>
                            {st.template?.requires_agreement ? '✍️ 合意必要' : '📧 通知のみ'}
                          </span>
                          <span style={{
                            padding: '0.3rem 0.8rem',
                            borderRadius: '0.5rem',
                            fontSize: '1.2rem',
                            fontWeight: 600,
                            background: st.template?.status === '使用中' ? '#d1fae5' : '#f3f4f6',
                            color: st.template?.status === '使用中' ? '#065f46' : '#6b7280',
                          }}>
                            {st.template?.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 従業員に送付 */}
            <div style={{
              background: 'white',
              borderRadius: '2rem',
              boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
              padding: '2.5rem',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📨</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#333', marginBottom: '0.8rem' }}>
                従業員に送付する
              </div>
              <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '2rem', lineHeight: 1.7 }}>
                このセットに含まれる書類を選択した従業員に送付し、合意・確認を依頼できます。<br />
                <span style={{ color: '#f59e0b', fontWeight: 600 }}>✍️ 合意必要</span> の書類は「承認待ち」、
                <span style={{ color: '#10b981', fontWeight: 600 }}> 📧 通知のみ</span> は「承認済み」で作成されます。
              </div>
              <button
                onClick={openSendModal}
                disabled={setTemplates.length === 0}
                style={{
                  padding: '1.2rem 3rem',
                  background: setTemplates.length === 0 ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '1rem',
                  fontSize: '1.6rem',
                  fontWeight: 'bold',
                  cursor: setTemplates.length === 0 ? 'not-allowed' : 'pointer',
                  boxShadow: setTemplates.length === 0 ? 'none' : '0 4px 15px rgba(102,126,234,0.4)',
                }}
              >
                👥 従業員を選択して送付
              </button>
            </div>
          </div>

          {/* 右：セット情報 */}
          <div style={{ position: 'sticky', top: '2rem' }}>
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>セット情報</div>
              </div>
              <div style={{ padding: '2rem' }}>

                <InfoRow label="セット名" value={set.name} />
                {set.description && <InfoRow label="説明" value={set.description} />}
                <InfoRow label="テンプレート数" value={`${setTemplates.length}件`} />

                {setTemplates.length > 0 && (
                  <div style={{ marginBottom: '1.5rem' }}>
                    <div style={{ fontSize: '1.2rem', color: '#999', marginBottom: '0.5rem' }}>書類の内訳</div>
                    <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
                      {agreementCount > 0 && (
                        <span style={{ padding: '0.4rem 1rem', background: '#fef3c7', color: '#92400e', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>
                          合意 {agreementCount}件
                        </span>
                      )}
                      {noticeCount > 0 && (
                        <span style={{ padding: '0.4rem 1rem', background: '#f0fdf4', color: '#166534', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>
                          通知 {noticeCount}件
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <InfoRow label="作成者" value={set.created_by || '—'} />
                <InfoRow label="作成日" value={new Date(set.created_at).toLocaleDateString('ja-JP')} />
                <InfoRow label="更新日" value={new Date(set.updated_at).toLocaleDateString('ja-JP')} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 従業員選択モーダル */}
      {showSendModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '2rem',
        }}>
          <div style={{
            background: 'white', borderRadius: '2rem',
            width: '100%', maxWidth: '680px',
            maxHeight: '85vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          }}>
            {/* モーダルヘッダー */}
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 2.5rem', borderRadius: '2rem 2rem 0 0', flexShrink: 0 }}>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: 'white', marginBottom: '0.4rem' }}>📨 従業員を選択して送付</div>
              <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.85)' }}>
                書類セット「{set.name}」を送付する従業員を選択してください
              </div>
            </div>

            {sendResult ? (
              /* 送付結果 */
              <div style={{ padding: '3rem', flex: 1, overflowY: 'auto' }}>
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                  <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>
                    {sendResult.errors.length === 0 ? '✅' : '⚠️'}
                  </div>
                  <div style={{ fontSize: '2rem', fontWeight: 700, color: '#333', marginBottom: '0.5rem' }}>
                    送付完了
                  </div>
                  <div style={{ fontSize: '1.5rem', color: '#666' }}>
                    {sendResult.success}件の書類を正常に作成しました
                  </div>
                </div>
                {sendResult.errors.length > 0 && (
                  <div style={{ background: '#fee2e2', borderRadius: '1rem', padding: '1.5rem', marginBottom: '2rem' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 600, color: '#991b1b', marginBottom: '0.8rem' }}>
                      エラーが発生した書類:
                    </div>
                    {sendResult.errors.map((e, i) => (
                      <div key={i} style={{ fontSize: '1.3rem', color: '#991b1b', marginBottom: '0.4rem' }}>・{e}</div>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                  <button
                    onClick={() => { setShowSendModal(false); setSendResult(null) }}
                    style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    閉じる
                  </button>
                  <button
                    onClick={() => router.push('/dashboard/documents')}
                    style={{ padding: '1.2rem 3rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    書類一覧を見る →
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* 検索・一覧 */}
                <div style={{ padding: '2rem 2.5rem 1rem', flexShrink: 0 }}>
                  <input
                    type="text"
                    value={employeeSearch}
                    onChange={(e) => setEmployeeSearch(e.target.value)}
                    placeholder="従業員名・部署で検索..."
                    style={{
                      width: '100%',
                      padding: '1.2rem 1.5rem',
                      fontSize: '1.5rem',
                      border: '2px solid #e5e7eb',
                      borderRadius: '1rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                    <div style={{ fontSize: '1.3rem', color: '#666' }}>
                      {filteredEmployees.length}名表示 / {selectedEmployeeIds.size}名選択中
                    </div>
                    <button
                      onClick={() => toggleAll(filteredEmployees)}
                      style={{ fontSize: '1.3rem', color: '#667eea', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                    >
                      {filteredEmployees.every(e => selectedEmployeeIds.has(e.id)) ? '全選択解除' : '全て選択'}
                    </button>
                  </div>
                </div>

                {/* 従業員リスト */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '0 2.5rem' }}>
                  {filteredEmployees.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem', color: '#999', fontSize: '1.4rem' }}>
                      該当する従業員が見つかりません
                    </div>
                  ) : (
                    filteredEmployees.map(emp => (
                      <label
                        key={emp.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '1.5rem',
                          padding: '1.2rem 1.5rem',
                          marginBottom: '0.8rem',
                          background: selectedEmployeeIds.has(emp.id) ? '#f0f0ff' : '#f9fafb',
                          borderRadius: '1rem',
                          border: `2px solid ${selectedEmployeeIds.has(emp.id) ? '#667eea' : '#e5e7eb'}`,
                          cursor: 'pointer',
                          transition: 'all 0.15s',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedEmployeeIds.has(emp.id)}
                          onChange={() => toggleEmployee(emp.id)}
                          style={{ width: '1.8rem', height: '1.8rem', cursor: 'pointer', accentColor: '#667eea' }}
                        />
                        <div style={{
                          width: '3.5rem', height: '3.5rem',
                          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                          borderRadius: '50%',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: 'white', fontSize: '1.4rem', fontWeight: 700, flexShrink: 0,
                        }}>
                          {emp.last_name[0]}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>
                            {emp.last_name}{emp.first_name}
                          </div>
                          {(emp.department || emp.position) && (
                            <div style={{ fontSize: '1.2rem', color: '#666', marginTop: '0.2rem' }}>
                              {[emp.department, emp.position].filter(Boolean).join(' / ')}
                            </div>
                          )}
                        </div>
                      </label>
                    ))
                  )}
                </div>

                {/* フッター */}
                <div style={{ padding: '1.5rem 2.5rem 2rem', flexShrink: 0, borderTop: '1px solid #e5e7eb' }}>
                  {selectedEmployeeIds.size > 0 && (
                    <div style={{ background: '#f0f0ff', borderRadius: '1rem', padding: '1rem 1.5rem', marginBottom: '1rem', fontSize: '1.3rem', color: '#3730a3' }}>
                      💡 {selectedEmployeeIds.size}名 × {setTemplates.length}テンプレート = <strong>{selectedEmployeeIds.size * setTemplates.length}件</strong>の書類が作成されます
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <button
                      onClick={() => setShowSendModal(false)}
                      style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      キャンセル
                    </button>
                    <button
                      onClick={handleSend}
                      disabled={sending || selectedEmployeeIds.size === 0}
                      style={{
                        flex: 2,
                        padding: '1.2rem',
                        background: sending || selectedEmployeeIds.size === 0
                          ? '#ccc'
                          : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        color: 'white',
                        border: 'none',
                        borderRadius: '1rem',
                        fontSize: '1.5rem',
                        fontWeight: 'bold',
                        cursor: sending || selectedEmployeeIds.size === 0 ? 'not-allowed' : 'pointer',
                        boxShadow: sending || selectedEmployeeIds.size === 0 ? 'none' : '0 4px 15px rgba(102,126,234,0.4)',
                      }}
                    >
                      {sending ? '送付中...' : `📨 ${selectedEmployeeIds.size}名に送付する`}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <div style={{ fontSize: '1.2rem', color: '#999', marginBottom: '0.3rem' }}>{label}</div>
      <div style={{ fontSize: '1.4rem', color: '#333', fontWeight: 500 }}>{value}</div>
    </div>
  )
}
