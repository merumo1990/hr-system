'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'
import { replaceTemplateVariables, highlightUnreplacedVariables, downloadDocumentAsPdf } from '@/app/lib/documentUtils'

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
  last_name?: string | null
  first_name?: string | null
  name?: string | null
  department: string | null
  position: string | null
}

type PreviewItem = {
  employeeId: number
  employeeName: string
  templateId: number
  templateName: string
  requiresAgreement: boolean
  content: string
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
  const [modalStep, setModalStep] = useState<'select' | 'preview' | 'done'>('select')
  const [allEmployees, setAllEmployees] = useState<Employee[]>([])
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<Set<number>>(new Set())
  const [generating, setGenerating] = useState(false)
  const [previewItems, setPreviewItems] = useState<PreviewItem[]>([])
  const [previewIndex, setPreviewIndex] = useState(0)
  const [sending, setSending] = useState(false)
  const [sendResult, setSendResult] = useState<{ success: number; errors: string[]; asDraft: boolean } | null>(null)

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
    if (!setRes.data) { router.push('/dashboard/documents/sets'); return }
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
    const { data: empRes } = await supabase.from('employees').select('*').order('id', { ascending: true })
    setAllEmployees(empRes || [])
    setSelectedEmployeeIds(new Set())
    setEmployeeSearch('')
    setPreviewItems([])
    setPreviewIndex(0)
    setSendResult(null)
    setModalStep('select')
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
      if (allSelected) visibleIds.forEach(id => next.delete(id))
      else visibleIds.forEach(id => next.add(id))
      return next
    })
  }

  async function handleGeneratePreview() {
    if (selectedEmployeeIds.size === 0) { alert('従業員を選択してください'); return }
    setGenerating(true)
    const items: PreviewItem[] = []
    for (const empId of Array.from(selectedEmployeeIds)) {
      const emp = allEmployees.find(e => e.id === empId)
      if (!emp) continue
      for (const st of setTemplates) {
        if (!st.template) continue
        const rawContent = st.template.content || ''
        const generated = rawContent
          ? await replaceTemplateVariables(rawContent, empId, supabase)
          : '<p>（コンテンツなし）</p>'
        items.push({
          employeeId: empId,
          employeeName: emp.last_name ? `${emp.last_name}${emp.first_name ?? ''}` : (emp.name ?? `ID:${empId}`),
          templateId: st.template.id,
          templateName: st.template.name,
          requiresAgreement: st.template.requires_agreement,
          content: generated,
        })
      }
    }
    setPreviewItems(items)
    setPreviewIndex(0)
    setGenerating(false)
    setModalStep('preview')
  }

  async function handleSend(asDraft = false) {
    if (!set) return
    setSending(true)
    const today = new Date().toISOString().split('T')[0]
    let successCount = 0
    const errors: string[] = []

    // 認証トークンを取得（メール送信APIに渡す）
    const { data: { session } } = await supabase.auth.getSession()
    const authToken = session?.access_token

    for (const item of previewItems) {
      const status = asDraft ? '下書き' : (item.requiresAgreement ? '合意待ち' : '合意済み')
      const { data: inserted, error } = await supabase.from('documents').insert({
        title: `${item.templateName}（${item.employeeName}）`,
        type: item.templateName,
        employee_id: item.employeeId,
        employee_name: item.employeeName,
        status,
        content: item.content,
        template_id: item.templateId,
        created_date: today,
        updated_date: today,
        notes: `書類セット「${set.name}」から${asDraft ? '下書き保存' : '送付'}`,
      }).select('id').single()

      if (error) {
        errors.push(`${item.employeeName} / ${item.templateName}: ${error.message}`)
        continue
      }

      successCount++

      // 合意必要・下書きでない場合 → 合意依頼メールを送信
      if (!asDraft && item.requiresAgreement && inserted?.id) {
        try {
          const res = await fetch('/api/send-document-consent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              documentId: inserted.id,
              documentTitle: `${item.templateName}（${item.employeeName}）`,
              employeeId: item.employeeId,
              employeeName: item.employeeName,
              authToken,
            }),
          })
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}))
            errors.push(`${item.employeeName} メール送信失敗: ${errData.error ?? res.status}`)
          }
        } catch {
          errors.push(`${item.employeeName} メール送信エラー`)
        }
      }
    }

    setSending(false)
    setSendResult({ success: successCount, errors, asDraft })
    setModalStep('done')
  }

  function empDisplayName(emp: Employee) {
    return emp.last_name ? `${emp.last_name}${emp.first_name ?? ''}` : (emp.name ?? '')
  }

  const filteredEmployees = allEmployees.filter(emp =>
    employeeSearch === '' ||
    empDisplayName(emp).includes(employeeSearch) ||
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
  const currentPreview = previewItems[previewIndex]

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.4rem' }}>
              <Link href="/dashboard/documents/sets" style={{ color: '#667eea', textDecoration: 'none' }}>書類セット一覧</Link>
              {' › '}{set.name}
            </div>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, color: '#333' }}>{set.name}</h1>
            {set.description && <p style={{ fontSize: '1.4rem', color: '#666', marginTop: '0.5rem' }}>{set.description}</p>}
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button onClick={() => router.push(`/dashboard/documents/sets/${id}/edit`)} style={{ padding: '1rem 2rem', background: '#e0e7ff', color: '#3730a3', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>✏️ 編集</button>
            <button onClick={handleDelete} style={{ padding: '1rem 2rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>🗑️ 削除</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '2rem', alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* テンプレート一覧 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>含まれるテンプレート</div>
                <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.85)', background: 'rgba(255,255,255,0.2)', padding: '0.4rem 1rem', borderRadius: '1rem' }}>{setTemplates.length}件</div>
              </div>
              {setTemplates.length === 0 ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: '#999', fontSize: '1.5rem' }}>テンプレートが登録されていません</div>
              ) : (
                <div style={{ padding: '2rem' }}>
                  {setTemplates.map((st, i) => (
                    <div key={st.id} style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem 2rem', marginBottom: '1rem', background: '#f9fafb', borderRadius: '1.2rem', border: '1px solid #e5e7eb' }}>
                      <div style={{ width: '3.5rem', height: '3.5rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '1.4rem', fontWeight: 900, flexShrink: 0 }}>{i + 1}</div>
                      <div style={{ flex: 1 }}>
                        <Link href={`/dashboard/documents/templates/${st.template?.id}`} style={{ fontSize: '1.5rem', fontWeight: 600, color: '#667eea', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'} onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}>{st.template?.name}</Link>
                        {st.template?.admin_name && <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.2rem' }}>{st.template.admin_name}</div>}
                        <div style={{ marginTop: '0.6rem', display: 'flex', gap: '0.6rem' }}>
                          <span style={{ padding: '0.3rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 600, background: st.template?.requires_agreement ? '#fef3c7' : '#f0fdf4', color: st.template?.requires_agreement ? '#92400e' : '#166534' }}>{st.template?.requires_agreement ? '✍️ 合意必要' : '📧 通知のみ'}</span>
                          <span style={{ padding: '0.3rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 600, background: st.template?.status === '使用中' ? '#d1fae5' : '#f3f4f6', color: st.template?.status === '使用中' ? '#065f46' : '#6b7280' }}>{st.template?.status}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 従業員に送付 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', padding: '2.5rem', textAlign: 'center' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📨</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#333', marginBottom: '0.8rem' }}>従業員に送付する</div>
              <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '2rem', lineHeight: 1.7 }}>
                従業員を選択 → 書類をプレビュー → 送付の流れで進みます。<br />
                <span style={{ color: '#f59e0b', fontWeight: 600 }}>✍️ 合意必要</span> は「合意待ち」、<span style={{ color: '#10b981', fontWeight: 600 }}>📧 通知のみ</span> は「合意済み」で作成されます。
              </div>
              <button onClick={openSendModal} disabled={setTemplates.length === 0} style={{ padding: '1.2rem 3rem', background: setTemplates.length === 0 ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: setTemplates.length === 0 ? 'not-allowed' : 'pointer', boxShadow: setTemplates.length === 0 ? 'none' : '0 4px 15px rgba(102,126,234,0.4)' }}>👥 従業員を選択して送付</button>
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
                      {agreementCount > 0 && <span style={{ padding: '0.4rem 1rem', background: '#fef3c7', color: '#92400e', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>合意 {agreementCount}件</span>}
                      {noticeCount > 0 && <span style={{ padding: '0.4rem 1rem', background: '#f0fdf4', color: '#166534', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>通知 {noticeCount}件</span>}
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

      {/* 送付モーダル */}
      {showSendModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: modalStep === 'preview' ? '0' : '2rem' }}>
          <div style={{ background: 'white', borderRadius: modalStep === 'preview' ? '0' : '2rem', width: '100%', maxWidth: modalStep === 'preview' ? '100%' : '680px', height: modalStep === 'preview' ? '100%' : 'auto', maxHeight: modalStep === 'preview' ? '100%' : '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', transition: 'all 0.3s' }}>

            {/* モーダルヘッダー */}
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 2.5rem', borderRadius: modalStep === 'preview' ? '0' : '2rem 2rem 0 0', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '0.5rem' }}>
                {/* ステップインジケーター */}
                {(['select', 'preview'] as const).map((step, i) => (
                  <div key={step} style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    {i > 0 && <div style={{ width: '3rem', height: '2px', background: 'rgba(255,255,255,0.4)' }} />}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div style={{ width: '2.4rem', height: '2.4rem', borderRadius: '50%', background: modalStep === step ? 'white' : (modalStep === 'done' || (step === 'select' && modalStep === 'preview') ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.3)'), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', fontWeight: 700, color: modalStep === step ? '#667eea' : 'white', flexShrink: 0 }}>{i + 1}</div>
                      <span style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.9)', fontWeight: modalStep === step ? 700 : 400 }}>{step === 'select' ? '従業員選択' : 'プレビュー確認'}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'white' }}>
                {modalStep === 'select' && `📨 書類セット「${set.name}」を送付`}
                {modalStep === 'preview' && `👁️ 送付書類のプレビュー（${previewIndex + 1} / ${previewItems.length}件）`}
                {modalStep === 'done' && '✅ 送付完了'}
              </div>
            </div>

            {/* STEP 1: 従業員選択 */}
            {modalStep === 'select' && (
              <>
                <div style={{ padding: '2rem 2.5rem 1rem', flexShrink: 0 }}>
                  <input type="text" value={employeeSearch} onChange={(e) => setEmployeeSearch(e.target.value)} placeholder="従業員名・部署で検索..." style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' as const }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                    <div style={{ fontSize: '1.3rem', color: '#666' }}>{filteredEmployees.length}名表示 / <strong>{selectedEmployeeIds.size}名選択中</strong></div>
                    <button onClick={() => toggleAll(filteredEmployees)} style={{ fontSize: '1.3rem', color: '#667eea', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
                      {filteredEmployees.length > 0 && filteredEmployees.every(e => selectedEmployeeIds.has(e.id)) ? '全選択解除' : '全て選択'}
                    </button>
                  </div>
                </div>
                <div style={{ flex: 1, overflowY: 'auto', padding: '0 2.5rem' }}>
                  {filteredEmployees.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem', color: '#999', fontSize: '1.4rem' }}>該当する従業員が見つかりません</div>
                  ) : (
                    filteredEmployees.map(emp => (
                      <label key={emp.id} style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.2rem 1.5rem', marginBottom: '0.8rem', background: selectedEmployeeIds.has(emp.id) ? '#f0f0ff' : '#f9fafb', borderRadius: '1rem', border: `2px solid ${selectedEmployeeIds.has(emp.id) ? '#667eea' : '#e5e7eb'}`, cursor: 'pointer', transition: 'all 0.15s' }}>
                        <input type="checkbox" checked={selectedEmployeeIds.has(emp.id)} onChange={() => toggleEmployee(emp.id)} style={{ width: '1.8rem', height: '1.8rem', cursor: 'pointer', accentColor: '#667eea' }} />
                        <div style={{ width: '3.5rem', height: '3.5rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '1.4rem', fontWeight: 700, flexShrink: 0 }}>{empDisplayName(emp)[0] ?? '?'}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>{empDisplayName(emp)}</div>
                          {(emp.department || emp.position) && <div style={{ fontSize: '1.2rem', color: '#666', marginTop: '0.2rem' }}>{[emp.department, emp.position].filter(Boolean).join(' / ')}</div>}
                        </div>
                      </label>
                    ))
                  )}
                </div>
                <div style={{ padding: '1.5rem 2.5rem 2rem', flexShrink: 0, borderTop: '1px solid #e5e7eb' }}>
                  {selectedEmployeeIds.size > 0 && (
                    <div style={{ background: '#f0f0ff', borderRadius: '1rem', padding: '1rem 1.5rem', marginBottom: '1rem', fontSize: '1.3rem', color: '#3730a3' }}>
                      💡 {selectedEmployeeIds.size}名 × {setTemplates.length}テンプレート = <strong>{selectedEmployeeIds.size * setTemplates.length}件</strong>の書類をプレビューします
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <button onClick={() => setShowSendModal(false)} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
                    <button onClick={handleGeneratePreview} disabled={generating || selectedEmployeeIds.size === 0} style={{ flex: 2, padding: '1.2rem', background: generating || selectedEmployeeIds.size === 0 ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: generating || selectedEmployeeIds.size === 0 ? 'not-allowed' : 'pointer', boxShadow: generating || selectedEmployeeIds.size === 0 ? 'none' : '0 4px 15px rgba(102,126,234,0.4)' }}>
                      {generating ? '⏳ 生成中...' : `👁️ プレビューを確認する（${selectedEmployeeIds.size * setTemplates.length}件）`}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* STEP 2: プレビュー */}
            {modalStep === 'preview' && currentPreview && (
              <>
                {/* プレビューヘッダー情報 */}
                <div style={{ padding: '1.5rem 2.5rem', borderBottom: '1px solid #e5e7eb', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', flex: 1, minWidth: 0 }}>
                    <div style={{ width: '3.5rem', height: '3.5rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '1.5rem', fontWeight: 700, flexShrink: 0 }}>{currentPreview.employeeName[0]}</div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#333', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentPreview.employeeName} — {currentPreview.templateName}</div>
                      <span style={{ padding: '0.3rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 600, background: currentPreview.requiresAgreement ? '#fef3c7' : '#f0fdf4', color: currentPreview.requiresAgreement ? '#92400e' : '#166534' }}>
                        {currentPreview.requiresAgreement ? '✍️ 合意必要 → 合意待ち' : '📧 通知のみ → 合意済み'}
                      </span>
                    </div>
                  </div>
                  {/* ページナビゲーション + アクションボタン */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexShrink: 0 }}>
                    <button onClick={() => window.open(`/dashboard/documents/templates/${currentPreview.templateId}/edit`, '_blank')} style={{ padding: '0.6rem 1.2rem', background: '#fef3c7', color: '#92400e', border: 'none', borderRadius: '0.8rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>✏️ テンプレート編集</button>
                    <button onClick={handleGeneratePreview} disabled={generating} style={{ padding: '0.6rem 1.2rem', background: '#f0fdf4', color: '#166534', border: 'none', borderRadius: '0.8rem', fontSize: '1.2rem', fontWeight: 600, cursor: generating ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap' }}>{generating ? '⏳' : '🔄 再生成'}</button>
                    <button onClick={() => downloadDocumentAsPdf(currentPreview.content, `${currentPreview.employeeName}_${currentPreview.templateName}`)} style={{ padding: '0.6rem 1.2rem', background: '#1e3a5f', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>📥 PDFダウンロード</button>
                    <button onClick={() => setPreviewIndex(i => Math.max(0, i - 1))} disabled={previewIndex === 0} style={{ width: '3.5rem', height: '3.5rem', background: previewIndex === 0 ? '#f3f4f6' : '#e0e7ff', color: previewIndex === 0 ? '#ccc' : '#3730a3', border: 'none', borderRadius: '0.8rem', fontSize: '1.8rem', cursor: previewIndex === 0 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
                    <div style={{ fontSize: '1.4rem', color: '#666', minWidth: '6rem', textAlign: 'center' }}>{previewIndex + 1} / {previewItems.length}</div>
                    <button onClick={() => setPreviewIndex(i => Math.min(previewItems.length - 1, i + 1))} disabled={previewIndex === previewItems.length - 1} style={{ width: '3.5rem', height: '3.5rem', background: previewIndex === previewItems.length - 1 ? '#f3f4f6' : '#e0e7ff', color: previewIndex === previewItems.length - 1 ? '#ccc' : '#3730a3', border: 'none', borderRadius: '0.8rem', fontSize: '1.8rem', cursor: previewIndex === previewItems.length - 1 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>
                  </div>
                </div>

                {/* プレビュー（エディターと同じ全幅表示） */}
                <div style={{ flex: 1, overflowY: 'auto', background: '#e5e7eb', padding: '2rem' }}>
                  <div style={{ background: 'white', width: '100%', minHeight: '297mm', padding: '20mm', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', fontSize: '1.4rem', lineHeight: 1.8, color: '#333', boxSizing: 'border-box' }}>
                    <style>{`
                      .doc-preview h1 { font-size: 2.2rem; font-weight: 800; margin: 1.5rem 0 1rem; }
                      .doc-preview h2 { font-size: 1.8rem; font-weight: 700; margin: 1.2rem 0 0.8rem; }
                      .doc-preview h3 { font-size: 1.6rem; font-weight: 600; margin: 1rem 0 0.6rem; }
                      .doc-preview p { margin: 0.6rem 0; }
                      .doc-preview table { width: 100%; min-width: 0 !important; border-collapse: collapse; margin: 1.5rem 0; table-layout: fixed; }
                      .doc-preview th, .doc-preview td { border: 1px solid #555; padding: 0.6rem 0.8rem; min-width: 0 !important; }
                      .doc-preview th { background: #f3f4f6; font-weight: 700; }
                      .doc-preview ul, .doc-preview ol { padding-left: 2rem; margin: 0.6rem 0; }
                      .doc-preview strong { font-weight: 700; }
                      .doc-preview em { font-style: italic; }
                      .doc-preview u { text-decoration: underline; }
                      .doc-preview s { text-decoration: line-through; }
                      .doc-preview [style*="text-align: center"] { text-align: center; }
                      .doc-preview [style*="text-align: right"] { text-align: right; }
                    `}</style>
                    <div
                      className="doc-preview"
                      dangerouslySetInnerHTML={{ __html: highlightUnreplacedVariables(currentPreview.content) }}
                    />
                  </div>
                </div>

                {/* フッター */}
                <div style={{ padding: '1.5rem 2.5rem 2rem', flexShrink: 0, borderTop: '1px solid #e5e7eb' }}>
                  <div style={{ fontSize: '1.3rem', color: '#666', marginBottom: '1rem', textAlign: 'center' }}>
                    内容を確認して「下書き保存」または「送付する」をクリックしてください
                  </div>
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <button onClick={() => setModalStep('select')} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>← 戻って修正</button>
                    <button onClick={() => handleSend(true)} disabled={sending} style={{ flex: 1, padding: '1.2rem', background: sending ? '#ccc' : '#f3f4f6', color: sending ? '#fff' : '#374151', border: '2px solid #d1d5db', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: sending ? 'not-allowed' : 'pointer' }}>
                      {sending ? '⏳' : `📋 下書き保存`}
                    </button>
                    <button onClick={() => handleSend(false)} disabled={sending} style={{ flex: 2, padding: '1.2rem', background: sending ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: sending ? 'not-allowed' : 'pointer', boxShadow: sending ? 'none' : '0 4px 15px rgba(102,126,234,0.4)' }}>
                      {sending ? '⏳ 処理中...' : `📨 ${previewItems.length}件を一括送付する`}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* STEP 3: 完了 */}
            {modalStep === 'done' && sendResult && (
              <div style={{ padding: '3rem', flex: 1, overflowY: 'auto' }}>
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                  <div style={{ fontSize: '5rem', marginBottom: '1rem' }}>{sendResult.errors.length === 0 ? (sendResult.asDraft ? '📋' : '✅') : '⚠️'}</div>
                  <div style={{ fontSize: '2rem', fontWeight: 700, color: '#333', marginBottom: '0.5rem' }}>{sendResult.asDraft ? '下書き保存完了' : '送付完了'}</div>
                  <div style={{ fontSize: '1.5rem', color: '#666' }}>{sendResult.success}件の書類を{sendResult.asDraft ? '下書きとして保存' : '正常に送付'}しました</div>
                  {sendResult.asDraft && <div style={{ fontSize: '1.3rem', color: '#667eea', marginTop: '0.5rem' }}>書類一覧から送付することができます</div>}
                </div>
                {sendResult.errors.length > 0 && (
                  <div style={{ background: '#fee2e2', borderRadius: '1rem', padding: '1.5rem', marginBottom: '2rem' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 600, color: '#991b1b', marginBottom: '0.8rem' }}>エラーが発生した書類:</div>
                    {sendResult.errors.map((e, i) => <div key={i} style={{ fontSize: '1.3rem', color: '#991b1b', marginBottom: '0.4rem' }}>・{e}</div>)}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                  <button onClick={() => { setShowSendModal(false); setSendResult(null) }} style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>閉じる</button>
                  <button onClick={() => router.push('/dashboard/documents')} style={{ padding: '1.2rem 3rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>書類一覧を見る →</button>
                </div>
              </div>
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
