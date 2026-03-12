'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'
import { replaceTemplateVariables, highlightUnreplacedVariables, downloadDocumentAsPdf } from '@/app/lib/documentUtils'

const documentTypes = ['労働条件通知書', '給与辞令', '雇用契約書', '身元保証書', '秘密保持契約書', '退職届']

type Employee = {
  id: number
  last_name?: string | null
  first_name?: string | null
  name?: string | null
  department: string | null
  position: string | null
}

function empName(emp: Employee): string {
  return emp.last_name ? `${emp.last_name}${emp.first_name ?? ''}` : (emp.name ?? `ID:${emp.id}`)
}

type Template = {
  id: number
  name: string
  admin_name: string | null
  requires_agreement: boolean
  content: string | null
}

export default function NewDocumentPage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [templates, setTemplates] = useState<Template[]>([])
  const [saving, setSaving] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<'upload' | 'template'>('upload')

  // プレビュー関連
  const [showPreview, setShowPreview] = useState(false)
  const [previewContent, setPreviewContent] = useState('')
  const [generating, setGenerating] = useState(false)
  const [pendingSendStatus, setPendingSendStatus] = useState<string | null>(null)

  // ファイルアップロードフォーム
  const [form, setForm] = useState({
    title: '',
    type: documentTypes[0],
    employee_id: '',
    employee_name: '',
    status: '下書き',
    notes: '',
    created_by: '',
  })

  // テンプレートから生成フォーム
  const [templateForm, setTemplateForm] = useState({
    template_id: '',
    employee_id: '',
    employee_name: '',
    notes: '',
    created_by: '',
  })
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null)

  useEffect(() => {
    // auth.onAuthStateChange で session 確立後に取得（タイミング問題を回避）
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!session) return
      subscription.unsubscribe()
      const [empRes, tmplRes] = await Promise.all([
        supabase.from('employees').select('*').order('id', { ascending: true }),
        supabase.from('document_templates').select('id, name, admin_name, requires_agreement, content').neq('status', 'アーカイブ').order('name'),
      ])
      setEmployees(empRes.data || [])
      setTemplates(tmplRes.data || [])
    })
    // すでにセッションがある場合はそのまま取得
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) return
      subscription.unsubscribe()
      const [empRes, tmplRes] = await Promise.all([
        supabase.from('employees').select('*').order('id', { ascending: true }),
        supabase.from('document_templates').select('id, name, admin_name, requires_agreement, content').neq('status', 'アーカイブ').order('name'),
      ])
      setEmployees(empRes.data || [])
      setTemplates(tmplRes.data || [])
    })
    return () => { subscription.unsubscribe() }
  }, [])

  function handleEmployeeChange(empId: string) {
    const emp = employees.find(e => e.id === parseInt(empId))
    setForm(f => ({
      ...f,
      employee_id: empId,
      employee_name: emp ? empName(emp) : '',
    }))
  }

  function handleTemplateEmployeeChange(empId: string) {
    const emp = employees.find(e => e.id === parseInt(empId))
    setTemplateForm(f => ({
      ...f,
      employee_id: empId,
      employee_name: emp ? empName(emp) : '',
    }))
  }

  function handleTemplateSelect(tmplId: string) {
    const tmpl = templates.find(t => t.id === parseInt(tmplId)) || null
    setSelectedTemplate(tmpl)
    setTemplateForm(f => ({ ...f, template_id: tmplId }))
  }

  async function handleUploadSubmit() {
    if (!form.title || !form.type) {
      alert('書類名と書類タイプは必須です')
      return
    }
    setSaving(true)

    let file_path: string | null = null
    let file_size: string | null = null

    if (file) {
      const ext = file.name.split('.').pop()
      const fileName = `${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('documents')
        .upload(fileName, file)

      if (uploadError) {
        alert('ファイルアップロードに失敗しました: ' + uploadError.message)
        setSaving(false)
        return
      }
      file_path = uploadData.path
      file_size = file.size > 1024 * 1024
        ? `${(file.size / 1024 / 1024).toFixed(1)}MB`
        : `${Math.round(file.size / 1024)}KB`
    }

    const today = new Date().toISOString().split('T')[0]
    const { error } = await supabase.from('documents').insert({
      title: form.title,
      type: form.type,
      employee_id: form.employee_id ? parseInt(form.employee_id) : null,
      employee_name: form.employee_name || null,
      status: form.status,
      notes: form.notes || null,
      created_by: form.created_by || null,
      file_path,
      file_size,
      created_date: today,
      updated_date: today,
    })

    if (error) {
      alert('保存に失敗しました: ' + error.message)
      setSaving(false)
      return
    }
    router.push('/dashboard/documents')
  }

  async function handleOpenPreview(sendStatus: string) {
    if (!templateForm.template_id) { alert('テンプレートを選択してください'); return }
    if (!templateForm.employee_id) { alert('従業員を選択してください'); return }
    setGenerating(true)
    setPendingSendStatus(sendStatus)
    const empId = parseInt(templateForm.employee_id)
    const tmpl = selectedTemplate
    if (!tmpl) { setGenerating(false); return }
    try {
      const rawContent = tmpl.content || '<p>（コンテンツなし）</p>'
      const generated = await replaceTemplateVariables(rawContent, empId, supabase)
      setPreviewContent(generated)
      setShowPreview(true)
    } catch {
      alert('プレビューの生成に失敗しました')
    }
    setGenerating(false)
  }

  async function handleTemplateSend() {
    if (!pendingSendStatus || !selectedTemplate || !templateForm.employee_id) return
    setSaving(true)
    const empId = parseInt(templateForm.employee_id)
    const today = new Date().toISOString().split('T')[0]
    const { error } = await supabase.from('documents').insert({
      title: `${selectedTemplate.name}（${templateForm.employee_name}）`,
      type: selectedTemplate.name,
      employee_id: empId,
      employee_name: templateForm.employee_name || null,
      status: pendingSendStatus,
      content: previewContent,
      template_id: selectedTemplate.id,
      notes: templateForm.notes || null,
      created_by: templateForm.created_by || null,
      created_date: today,
      updated_date: today,
    })
    if (error) {
      alert('保存に失敗しました: ' + error.message)
      setSaving(false)
      return
    }
    router.push('/dashboard/documents')
  }

  const inputStyle = {
    width: '100%',
    padding: '1.2rem 1.5rem',
    fontSize: '1.6rem',
    border: '2px solid #e5e7eb',
    borderRadius: '1rem',
    outline: 'none',
    boxSizing: 'border-box' as const,
  }

  const labelStyle = {
    display: 'block',
    fontSize: '1.4rem',
    fontWeight: 600,
    color: '#666',
    marginBottom: '0.8rem',
  }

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
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>新規書類作成</h1>
          <button
            onClick={() => router.push('/dashboard/documents')}
            style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
          >
            ← 戻る
          </button>
        </div>

        {/* モード切替タブ */}
        <div style={{
          background: 'white',
          borderRadius: '2rem',
          boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
          marginBottom: '2rem',
          padding: '0.8rem',
          display: 'flex',
          gap: '0.5rem',
        }}>
          {([
            { key: 'upload', label: '📁 ファイルアップロード', desc: 'PDFやWordファイルを添付して保存' },
            { key: 'template', label: '📝 テンプレートから送付', desc: 'テンプレートを使って合意依頼・通知を送付' },
          ] as const).map(tab => (
            <button
              key={tab.key}
              onClick={() => setMode(tab.key)}
              style={{
                flex: 1,
                padding: '1.5rem 2rem',
                background: mode === tab.key
                  ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                  : 'transparent',
                color: mode === tab.key ? 'white' : '#666',
                border: 'none',
                borderRadius: '1.5rem',
                fontSize: '1.5rem',
                fontWeight: mode === tab.key ? 700 : 500,
                cursor: 'pointer',
                textAlign: 'center' as const,
                transition: 'all 0.2s',
              }}
            >
              <div>{tab.label}</div>
              <div style={{ fontSize: '1.2rem', opacity: 0.8, marginTop: '0.2rem' }}>{tab.desc}</div>
            </button>
          ))}
        </div>

        {/* ファイルアップロードモード */}
        {mode === 'upload' && (
          <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>書類情報を入力</div>
            </div>
            <div style={{ padding: '3rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle}>書類名 <span style={{ color: '#ef4444' }}>*</span></label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="例: 労働条件通知書_山田太郎"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>書類タイプ <span style={{ color: '#ef4444' }}>*</span></label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm(f => ({ ...f, type: e.target.value }))}
                    style={inputStyle}
                  >
                    {documentTypes.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>ステータス</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm(f => ({ ...f, status: e.target.value }))}
                    style={inputStyle}
                  >
                    {['下書き', '承認待ち', '承認済み'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>対象従業員</label>
                  <select
                    value={form.employee_id}
                    onChange={(e) => handleEmployeeChange(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">従業員を選択（任意）</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>{empName(emp)}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>作成者</label>
                  <input
                    type="text"
                    value={form.created_by}
                    onChange={(e) => setForm(f => ({ ...f, created_by: e.target.value }))}
                    placeholder="作成者名"
                    style={inputStyle}
                  />
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle}>ファイル添付</label>
                  <div
                    style={{
                      border: `2px dashed ${dragOver ? '#667eea' : '#e5e7eb'}`,
                      borderRadius: '1rem',
                      padding: '3rem',
                      textAlign: 'center',
                      background: dragOver ? '#f0f0ff' : '#fafafa',
                      transition: 'all 0.2s',
                      cursor: 'pointer',
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragOver(false)
                      const dropped = e.dataTransfer.files[0]
                      if (dropped) setFile(dropped)
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      style={{ display: 'none' }}
                    />
                    {file ? (
                      <div>
                        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📎</div>
                        <div style={{ fontSize: '1.6rem', color: '#333', fontWeight: 600, marginBottom: '0.5rem' }}>{file.name}</div>
                        <div style={{ fontSize: '1.3rem', color: '#999' }}>
                          {file.size > 1024 * 1024
                            ? `${(file.size / 1024 / 1024).toFixed(1)}MB`
                            : `${Math.round(file.size / 1024)}KB`}
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); setFile(null) }}
                          style={{ marginTop: '1rem', padding: '0.5rem 1.5rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}
                        >
                          削除
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>📁</div>
                        <div style={{ fontSize: '1.6rem', color: '#667eea', fontWeight: 600, marginBottom: '0.5rem' }}>
                          クリックまたはドラッグ＆ドロップでファイルを選択
                        </div>
                        <div style={{ fontSize: '1.3rem', color: '#999' }}>PDF, Word, 画像ファイル対応（最大50MB）</div>
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle}>メモ・備考</label>
                  <textarea
                    value={form.notes}
                    onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
                    placeholder="備考を入力..."
                    rows={4}
                    style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end', marginTop: '3rem' }}>
                <button
                  onClick={() => router.push('/dashboard/documents')}
                  style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  キャンセル
                </button>
                <button
                  onClick={handleUploadSubmit}
                  disabled={saving}
                  style={{
                    padding: '1.2rem 3rem',
                    background: saving ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '1rem',
                    fontSize: '1.6rem',
                    fontWeight: 'bold',
                    cursor: saving ? 'not-allowed' : 'pointer',
                    boxShadow: saving ? 'none' : '0 4px 15px rgba(102,126,234,0.4)',
                  }}
                >
                  {saving ? '保存中...' : '💾 保存する'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* テンプレートから送付モード */}
        {mode === 'template' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* テンプレート・従業員選択 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>送付設定</div>
              </div>
              <div style={{ padding: '3rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>

                  {/* テンプレート選択 */}
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={labelStyle}>テンプレート <span style={{ color: '#ef4444' }}>*</span></label>
                    <select
                      value={templateForm.template_id}
                      onChange={(e) => handleTemplateSelect(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">テンプレートを選択...</option>
                      {templates.map(t => (
                        <option key={t.id} value={t.id}>
                          {t.name}{t.admin_name ? `（${t.admin_name}）` : ''}
                        </option>
                      ))}
                    </select>
                    {selectedTemplate && (
                      <div style={{ marginTop: '1rem', padding: '1rem 1.5rem', background: '#f9fafb', borderRadius: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <span style={{
                          padding: '0.4rem 1rem',
                          borderRadius: '0.6rem',
                          fontSize: '1.3rem',
                          fontWeight: 600,
                          background: selectedTemplate.requires_agreement ? '#fef3c7' : '#f0fdf4',
                          color: selectedTemplate.requires_agreement ? '#92400e' : '#166534',
                        }}>
                          {selectedTemplate.requires_agreement ? '✍️ 合意必要 → 承認待ちで作成' : '📧 通知のみ → 承認済みで作成'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 従業員選択 */}
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={labelStyle}>対象従業員 <span style={{ color: '#ef4444' }}>*</span></label>
                    <select
                      value={templateForm.employee_id}
                      onChange={(e) => handleTemplateEmployeeChange(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">従業員を選択...</option>
                      {employees.map(emp => (
                        <option key={emp.id} value={emp.id}>
                          {empName(emp)}
                          {emp.department ? ` （${emp.department}）` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={labelStyle}>作成者</label>
                    <input
                      type="text"
                      value={templateForm.created_by}
                      onChange={(e) => setTemplateForm(f => ({ ...f, created_by: e.target.value }))}
                      placeholder="作成者名"
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>メモ・備考</label>
                    <input
                      type="text"
                      value={templateForm.notes}
                      onChange={(e) => setTemplateForm(f => ({ ...f, notes: e.target.value }))}
                      placeholder="備考（任意）"
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 変数の説明 */}
            {selectedTemplate && templateForm.employee_id && (
              <div style={{
                background: '#f0f9ff',
                border: '1px solid #bae6fd',
                borderRadius: '1.5rem',
                padding: '2rem 2.5rem',
              }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0369a1', marginBottom: '0.8rem' }}>
                  ℹ️ テンプレート変数について
                </div>
                <div style={{ fontSize: '1.4rem', color: '#0c4a6e', lineHeight: 1.7 }}>
                  テンプレート内の <code style={{ background: '#dbeafe', padding: '0.2rem 0.6rem', borderRadius: '0.4rem' }}>{'{{変数名}}'}</code> は、
                  選択した従業員・会社情報で自動的に置き換えられます。<br />
                  例: <code style={{ background: '#dbeafe', padding: '0.2rem 0.6rem', borderRadius: '0.4rem' }}>{'{{last_name}}'}</code> →{' '}
                  <strong>{employees.find(e => e.id === parseInt(templateForm.employee_id))?.last_name || '（姓）'}</strong>
                </div>
              </div>
            )}

            {/* ボタン */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', padding: '2.5rem' }}>
              <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  onClick={() => router.push('/dashboard/documents')}
                  style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  キャンセル
                </button>
                <button
                  onClick={() => handleOpenPreview('下書き')}
                  disabled={generating || !templateForm.template_id || !templateForm.employee_id}
                  style={{
                    padding: '1.2rem 2.5rem',
                    background: generating || !templateForm.template_id || !templateForm.employee_id ? '#ccc' : '#e0e7ff',
                    color: generating || !templateForm.template_id || !templateForm.employee_id ? '#fff' : '#3730a3',
                    border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold',
                    cursor: generating || !templateForm.template_id || !templateForm.employee_id ? 'not-allowed' : 'pointer',
                  }}
                >
                  📋 下書きでプレビュー
                </button>
                <button
                  onClick={() => handleOpenPreview(selectedTemplate?.requires_agreement ? '承認待ち' : '承認済み')}
                  disabled={generating || !templateForm.template_id || !templateForm.employee_id}
                  style={{
                    padding: '1.2rem 3rem',
                    background: generating || !templateForm.template_id || !templateForm.employee_id ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold',
                    cursor: generating || !templateForm.template_id || !templateForm.employee_id ? 'not-allowed' : 'pointer',
                    boxShadow: generating || !templateForm.template_id || !templateForm.employee_id ? 'none' : '0 4px 15px rgba(102,126,234,0.4)',
                  }}
                >
                  {generating ? '⏳ 生成中...' : '👁️ プレビューを確認する'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* プレビューモーダル */}
      {showPreview && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>

            {/* プレビューヘッダー */}
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: 'white', marginBottom: '0.3rem' }}>👁️ 送付前プレビュー</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.4rem', color: 'rgba(255,255,255,0.9)' }}>
                      {selectedTemplate?.name}（{templateForm.employee_name}）
                    </span>
                    <span style={{ padding: '0.3rem 0.8rem', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 600, background: 'rgba(255,255,255,0.25)', color: 'white' }}>
                      {pendingSendStatus === '下書き' ? '📋 下書き' : selectedTemplate?.requires_agreement ? '✍️ 承認待ち' : '📧 承認済み'}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.8rem', flexShrink: 0 }}>
                  <button onClick={() => window.open(`/dashboard/documents/templates/${selectedTemplate?.id}/edit`, '_blank')} style={{ padding: '0.8rem 1.5rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>✏️ テンプレート編集</button>
                  <button onClick={() => pendingSendStatus && handleOpenPreview(pendingSendStatus)} disabled={generating} style={{ padding: '0.8rem 1.5rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 600, cursor: generating ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap' }}>{generating ? '⏳ 再生成中...' : '🔄 情報を更新'}</button>
                  <button onClick={() => downloadDocumentAsPdf(previewContent, `${selectedTemplate?.name || '書類'}_${templateForm.employee_name}`)} style={{ padding: '0.8rem 1.5rem', background: 'rgba(255,255,255,0.15)', color: 'white', border: '1px solid rgba(255,255,255,0.6)', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>📥 PDFダウンロード</button>
                </div>
              </div>
            </div>

            {/* プレビュー（エディターと同じ全幅表示） */}
            <div style={{ flex: 1, overflowY: 'auto', background: '#e5e7eb', padding: '2rem' }}>
              <div style={{ background: 'white', width: '100%', minHeight: '297mm', padding: '20mm', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', fontSize: '1.4rem', lineHeight: 1.8, color: '#333', boxSizing: 'border-box' }}>
                <style>{`
                  .doc-preview-single h1 { font-size: 2.2rem; font-weight: 800; margin: 1.5rem 0 1rem; }
                  .doc-preview-single h2 { font-size: 1.8rem; font-weight: 700; margin: 1.2rem 0 0.8rem; }
                  .doc-preview-single h3 { font-size: 1.6rem; font-weight: 600; margin: 1rem 0 0.6rem; }
                  .doc-preview-single p { margin: 0.6rem 0; }
                  .doc-preview-single table { width: 100%; min-width: 0 !important; border-collapse: collapse; margin: 1.5rem 0; table-layout: fixed; }
                  .doc-preview-single th, .doc-preview-single td { border: 1px solid #555; padding: 0.6rem 0.8rem; min-width: 0 !important; }
                  .doc-preview-single th { background: #f3f4f6; font-weight: 700; }
                  .doc-preview-single ul, .doc-preview-single ol { padding-left: 2rem; margin: 0.6rem 0; }
                  .doc-preview-single strong { font-weight: 700; }
                  .doc-preview-single em { font-style: italic; }
                  .doc-preview-single u { text-decoration: underline; }
                  .doc-preview-single s { text-decoration: line-through; }
                  .doc-preview-single [style*="text-align: center"] { text-align: center; }
                  .doc-preview-single [style*="text-align: right"] { text-align: right; }
                `}</style>
                <div className="doc-preview-single" dangerouslySetInnerHTML={{ __html: highlightUnreplacedVariables(previewContent) }} />
              </div>
            </div>

            {/* フッター */}
            <div style={{ padding: '1.5rem 2.5rem 2rem', flexShrink: 0, borderTop: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: '1.3rem', color: '#666', marginBottom: '1rem', textAlign: 'center' }}>
                内容を確認して「この内容で保存/送付」をクリックしてください
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={() => setShowPreview(false)} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>← 戻って修正</button>
                <button
                  onClick={handleTemplateSend}
                  disabled={saving}
                  style={{ flex: 2, padding: '1.2rem', background: saving ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer', boxShadow: saving ? 'none' : '0 4px 15px rgba(102,126,234,0.4)' }}
                >
                  {saving ? '⏳ 保存中...' : pendingSendStatus === '下書き' ? '📋 下書きとして保存' : selectedTemplate?.requires_agreement ? '✍️ この内容で合意依頼を送付' : '📧 この内容で通知として送付'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
