'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

const documentTypes = ['労働条件通知書', '給与辞令', '雇用契約書', '身元保証書', '秘密保持契約書', '退職届']

type Employee = {
  id: number
  last_name: string
  first_name: string
}

export default function NewDocumentPage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [saving, setSaving] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [form, setForm] = useState({
    title: '',
    type: documentTypes[0],
    employee_id: '',
    employee_name: '',
    status: '下書き',
    notes: '',
    created_by: '',
  })

  useEffect(() => {
    supabase
      .from('employees')
      .select('id, last_name, first_name')
      .order('id')
      .then(({ data }) => setEmployees(data || []))
  }, [])

  function handleEmployeeChange(empId: string) {
    const emp = employees.find(e => e.id === parseInt(empId))
    setForm(f => ({
      ...f,
      employee_id: empId,
      employee_name: emp ? `${emp.last_name}${emp.first_name}` : '',
    }))
  }

  function handleFileChange(f: File | null) {
    setFile(f)
  }

  async function handleSubmit() {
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

        {/* フォーム */}
        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 3rem' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>書類情報を入力</div>
          </div>
          <div style={{ padding: '3rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>

              {/* 書類名 */}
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

              {/* 書類タイプ */}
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

              {/* ステータス */}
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

              {/* 対象従業員 */}
              <div>
                <label style={labelStyle}>対象従業員</label>
                <select
                  value={form.employee_id}
                  onChange={(e) => handleEmployeeChange(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">従業員を選択（任意）</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.last_name}{emp.first_name}</option>
                  ))}
                </select>
              </div>

              {/* 作成者 */}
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

              {/* ファイル添付 */}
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
                    if (dropped) handleFileChange(dropped)
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                    onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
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

              {/* メモ */}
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

            {/* ボタン */}
            <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end', marginTop: '3rem' }}>
              <button
                onClick={() => router.push('/dashboard/documents')}
                style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                キャンセル
              </button>
              <button
                onClick={handleSubmit}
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
      </div>
    </div>
  )
}
