'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface FormCategory {
  id: number
  category_name: string
  category_label: string
  description?: string
  order_index: number
  is_active: boolean
}

interface FormField {
  id: number
  field_name: string
  field_label: string
  field_type: string
  category_id?: number
  field_group?: string
  options?: any
  required: boolean
  order_index: number
  is_active: boolean
  employee_editable: boolean
  helper_text?: string
}

const FIELD_TYPES = [
  { value: 'text', label: 'テキスト入力' },
  { value: 'email', label: 'メールアドレス' },
  { value: 'number', label: '数値' },
  { value: 'tel', label: '電話番号' },
  { value: 'date', label: '日付' },
  { value: 'textarea', label: '長文テキスト' },
  { value: 'select', label: 'プルダウン選択' },
  { value: 'file', label: 'ファイル添付' },
  { value: 'postal_code', label: '郵便番号（自動補完）' },
  { value: 'bank_code', label: '銀行コード（自動補完）' },
  { value: 'branch_code', label: '支店コード（自動補完）' },
  { value: 'department_hierarchical', label: '階層型部署選択' },
]

export default function FormFieldsPage() {
  const router = useRouter()
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [fields, setFields] = useState<FormField[]>([])
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false)
  const [categoryFormData, setCategoryFormData] = useState<Partial<FormCategory>>({})

  useEffect(() => { fetchCategories(); fetchFields() }, [])

  const fetchCategories = async () => {
    const { data } = await supabase.from('form_categories').select('*').order('order_index')
    setCategories(data || [])
    if (data && data.length > 0 && !selectedCategory) setSelectedCategory(data[0].id)
  }

  const fetchFields = async () => {
    setLoading(true)
    const { data } = await supabase.from('form_fields').select('*').order('order_index')
    setFields(data || [])
    setLoading(false)
  }

  const handleDeleteField = async (field: FormField) => {
    if (!confirm(`「${field.field_label}」を削除してもよろしいですか？`)) return
    const { error } = await supabase.from('form_fields').delete().eq('id', field.id)
    if (error) { alert('削除に失敗しました'); return }
    fetchFields()
  }

  const toggleFieldActive = async (field: FormField) => {
    await supabase.from('form_fields').update({ is_active: !field.is_active }).eq('id', field.id)
    fetchFields()
  }

  const moveField = async (field: FormField, direction: 'up' | 'down') => {
    const list = filteredFields
    const idx = list.findIndex(f => f.id === field.id)
    if ((direction === 'up' && idx === 0) || (direction === 'down' && idx === list.length - 1)) return
    const target = list[direction === 'up' ? idx - 1 : idx + 1]
    await supabase.from('form_fields').update({ order_index: target.order_index }).eq('id', field.id)
    await supabase.from('form_fields').update({ order_index: field.order_index }).eq('id', target.id)
    fetchFields()
  }

  const handleSubmitAddCategory = async () => {
    const maxOrder = categories.length > 0 ? Math.max(...categories.map(c => c.order_index)) : 0
    const { error } = await supabase.from('form_categories').insert([{ ...categoryFormData, order_index: maxOrder + 1, is_active: true }])
    if (error) { alert('カテゴリの追加に失敗しました'); return }
    alert('カテゴリを追加しました')
    setShowAddCategoryModal(false)
    fetchCategories()
  }

  const filteredFields = selectedCategory ? fields.filter(f => f.category_id === selectedCategory) : fields

  if (loading) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem' }}>
        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.5rem' }}>設定</div>
            <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>フォームフィールド管理</h1>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button onClick={() => { setCategoryFormData({ category_name: '', category_label: '', description: '' }); setShowAddCategoryModal(true) }} style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>➕ カテゴリ追加</button>
            <button onClick={() => router.push(`/dashboard/settings/form-fields/new?category=${selectedCategory || ''}`)} style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>➕ フィールド追加</button>
            <Link href="/dashboard/settings" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>← 戻る</Link>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '2rem' }}>
          {/* カテゴリ一覧 */}
          <div style={{ width: '280px', background: 'white', borderRadius: '2rem', padding: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', height: 'fit-content' }}>
            <h3 style={{ fontSize: '1.8rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>カテゴリ</h3>
            {categories.map(cat => (
              <button key={cat.id} onClick={() => setSelectedCategory(cat.id)} style={{ width: '100%', padding: '1.2rem', marginBottom: '0.8rem', background: selectedCategory === cat.id ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#f9fafb', color: selectedCategory === cat.id ? 'white' : '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer', textAlign: 'left' }}>
                {cat.category_label}
                <div style={{ fontSize: '1.2rem', opacity: 0.8, marginTop: '0.3rem', fontWeight: 'normal' }}>{fields.filter(f => f.category_id === cat.id).length}件</div>
              </button>
            ))}
          </div>

          {/* フィールド一覧 */}
          <div style={{ flex: 1 }}>
            {filteredFields.length === 0 ? (
              <div style={{ background: 'white', borderRadius: '2rem', padding: '4rem', textAlign: 'center', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
                <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>📝</div>
                <div style={{ fontSize: '1.8rem', color: '#666', marginBottom: '1rem' }}>フィールドがまだ登録されていません</div>
                <button onClick={() => router.push(`/dashboard/settings/form-fields/new?category=${selectedCategory || ''}`)} style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>最初のフィールドを追加</button>
              </div>
            ) : (
              <div style={{ background: 'white', borderRadius: '2rem', padding: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {filteredFields.map((field, idx) => (
                    <div key={field.id} style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '1rem', border: '1px solid #e5e7eb' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '1rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginTop: '0.5rem' }}>
                          <button onClick={() => moveField(field, 'up')} disabled={idx === 0} style={{ padding: '0.3rem 0.6rem', background: idx === 0 ? '#e5e7eb' : '#667eea', color: 'white', border: 'none', borderRadius: '0.4rem', cursor: idx === 0 ? 'not-allowed' : 'pointer', fontSize: '1rem' }}>▲</button>
                          <button onClick={() => moveField(field, 'down')} disabled={idx === filteredFields.length - 1} style={{ padding: '0.3rem 0.6rem', background: idx === filteredFields.length - 1 ? '#e5e7eb' : '#667eea', color: 'white', border: 'none', borderRadius: '0.4rem', cursor: idx === filteredFields.length - 1 ? 'not-allowed' : 'pointer', fontSize: '1rem' }}>▼</button>
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '1.7rem', fontWeight: 'bold', color: '#333', marginBottom: '0.4rem' }}>
                            {field.field_label}
                            {field.required && <span style={{ marginLeft: '0.5rem', color: '#ef4444', fontSize: '1.3rem' }}>*必須</span>}
                          </div>
                          {field.helper_text && <div style={{ fontSize: '1.3rem', color: '#6b7280', marginBottom: '0.4rem' }}>💡 {field.helper_text}</div>}
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ padding: '0.3rem 0.8rem', background: '#e0e7ff', color: '#4338ca', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 'bold' }}>{FIELD_TYPES.find(t => t.value === field.field_type)?.label}</span>
                            <span style={{ padding: '0.3rem 0.8rem', background: field.employee_editable ? '#d1fae5' : '#f3f4f6', color: field.employee_editable ? '#065f46' : '#9ca3af', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 'bold' }}>{field.employee_editable ? '👤 従業員入力あり' : '🔒 管理者のみ'}</span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexDirection: 'column' }}>
                          <button onClick={() => toggleFieldActive(field)} style={{ padding: '0.5rem 1rem', background: field.is_active ? '#d1fae5' : '#f3f4f6', color: field.is_active ? '#065f46' : '#666', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 'bold', cursor: 'pointer' }}>{field.is_active ? '有効' : '無効'}</button>
                          <button onClick={() => router.push(`/dashboard/settings/form-fields/${field.id}/edit`)} style={{ padding: '0.5rem 1rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 'bold' }}>編集</button>
                          <button onClick={() => handleDeleteField(field)} style={{ padding: '0.5rem 1rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 'bold' }}>削除</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* カテゴリ追加モーダル（これだけモーダルのまま） */}
      {showAddCategoryModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', maxWidth: '500px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold' }}>新しいカテゴリを追加</h2>
              <button onClick={() => setShowAddCategoryModal(false)} style={{ background: 'none', border: 'none', fontSize: '2.4rem', cursor: 'pointer', color: '#666' }}>×</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <FieldLabel label="カテゴリ名（英数字）" required>
                <input type="text" value={categoryFormData.category_name || ''} onChange={e => setCategoryFormData(p => ({ ...p, category_name: e.target.value }))} placeholder="例: family_info" style={inputStyle} />
              </FieldLabel>
              <FieldLabel label="表示名" required>
                <input type="text" value={categoryFormData.category_label || ''} onChange={e => setCategoryFormData(p => ({ ...p, category_label: e.target.value }))} placeholder="例: 家族情報" style={inputStyle} />
              </FieldLabel>
              <FieldLabel label="説明">
                <textarea value={categoryFormData.description || ''} onChange={e => setCategoryFormData(p => ({ ...p, description: e.target.value }))} placeholder="このカテゴリの説明" rows={3} style={{ ...inputStyle, fontFamily: 'inherit' }} />
              </FieldLabel>
            </div>
            <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
              <button onClick={handleSubmitAddCategory} style={{ flex: 1, padding: '1.2rem', background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>追加</button>
              <button onClick={() => setShowAddCategoryModal(false)} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function FieldLabel({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#333', marginBottom: '0.5rem' }}>
        {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
      </label>
      {children}
    </div>
  )
}

function Sidebar() {
  return (
    <div style={{ width: '320px', background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '2rem 1rem', flexShrink: 0 }}>
      <div style={{ marginBottom: '3rem', paddingBottom: '2rem', borderBottom: '2px solid rgba(255,255,255,0.2)' }}>
        <h2 style={{ fontSize: '2rem', fontWeight: 900, textAlign: 'center' }}>HR System</h2>
      </div>
      <nav>
        <MenuItem href="/dashboard" icon="🏠" label="ダッシュボード" />
        <MenuItem href="/dashboard/employees" icon="👥" label="従業員管理" />
        <MenuItem href="/dashboard/invitations" icon="✉️" label="招待管理" />
        <MenuItem href="/dashboard/documents" icon="📄" label="書類管理" />
        <MenuItem href="/dashboard/workflow" icon="✅" label="ワークフロー" />
        <MenuItem href="/dashboard/mynumber" icon="🔒" label="マイナンバー" />
        <MenuItem href="/dashboard/settings/form-fields" icon="⚙️" label="フォーム設定" active />
      </nav>
    </div>
  )
}

function MenuItem({ href, icon, label, active }: { href: string; icon: string; label: string; active?: boolean }) {
  return (
    <Link href={href} style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem', marginBottom: '1rem', borderRadius: '1.5rem', textDecoration: 'none', color: 'white', fontSize: '1.6rem', fontWeight: 600, background: active ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)' }}>
      <span style={{ fontSize: '2rem' }}>{icon}</span>
      <span>{label}</span>
    </Link>
  )
}

const inputStyle: React.CSSProperties = { width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none' }