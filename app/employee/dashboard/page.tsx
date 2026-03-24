'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface Employee {
  id: number
  name: string
  employee_id: string
  email: string
  birth_date: string
  phone: string
  address: string
  department: string
  position: string
  employment_type: string
  location: string
  hire_date: string
  is_admin: boolean
  role_id?: number
}

interface FormField {
  id: number
  field_name: string
  field_label: string
  field_type: string
  category_id: number
  options?: string[]
  helper_text?: string
  employee_permission: string // 'view' | 'edit'
}

interface FormCategory {
  id: number
  category_label: string
  order_index: number
}

// employeesテーブルに直接保存されているフィールド名と、そのキーのマッピング
const FIXED_FIELD_MAP: Record<string, string> = {
  last_name: 'last_name',
  first_name: 'first_name',
  name: 'name',
  email: 'email',
  department: 'department',
  department_code: 'department_code',
  position: 'position',
  employment_type: 'employment_type',
  location: 'location',
  status: 'status',
  join_date: 'hire_date',  // DBカラム名の差異を吸収
  age: 'age',
  gender: 'gender',
  phone: 'phone',
  address: 'address',
  birth_date: 'birth_date',
  employee_id: 'employee_id',
  last_name_kana: 'last_name_kana',
  first_name_kana: 'first_name_kana',
  business_last_name: 'business_last_name',
  business_first_name: 'business_first_name',
  business_last_name_kana: 'business_last_name_kana',
  business_first_name_kana: 'business_first_name_kana',
}

export default function EmployeeDashboard() {
  const router = useRouter()
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)
  const [fields, setFields] = useState<FormField[]>([])
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [customData, setCustomData] = useState<Record<string, string>>({})
  const [editValues, setEditValues] = useState<Record<string, string>>({})
  const [editingCategory, setEditingCategory] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => { checkAuth() }, [])

  const checkAuth = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) { router.push('/login'); return }

      const { data: empData, error: empError } = await supabase
        .from('employees').select('*, roles(is_admin_role)').eq('auth_user_id', user.id).single()
      if (empError) throw empError

      // ロールベースの管理者判定: is_admin_role=true ロールを持つか、または legacy is_admin
      const roleIsAdmin = (empData as any).roles?.is_admin_role === true
      const empWithAdmin = { ...empData, is_admin: roleIsAdmin || empData.is_admin }
      setEmployee(empWithAdmin)

      // 全フィールドとカテゴリを取得
      const [fieldRes, catRes, customRes] = await Promise.all([
        supabase.from('form_fields')
          .select('id, field_name, field_label, field_type, category_id, options, helper_text, employee_permission')
          .eq('is_active', true)
          .order('order_index'),
        supabase.from('form_categories')
          .select('id, category_label, order_index')
          .eq('is_active', true)
          .order('order_index'),
        supabase.from('employee_custom_data')
          .select('field_name, field_value')
          .eq('employee_id', empData.id),
      ])

      let resolvedFields = fieldRes.data || []

      // ロールが設定されている場合はロールの権限を優先
      if (empData.role_id) {
        const { data: rolePerms } = await supabase
          .from('role_field_permissions')
          .select('field_id, permission')
          .eq('role_id', empData.role_id)

        if (rolePerms && rolePerms.length > 0) {
          const rolePermMap: Record<number, string> = {}
          rolePerms.forEach(p => { rolePermMap[p.field_id] = p.permission })
          // ロール権限で上書き。ロールに未設定のフィールドはform_fieldsのグローバル設定にフォールバック
          resolvedFields = resolvedFields.map(f => ({
            ...f,
            employee_permission: f.id in rolePermMap ? rolePermMap[f.id] : f.employee_permission,
          }))
        }
      }

      // hidden以外のフィールドのみ表示
      const visibleFields = resolvedFields.filter(f => f.employee_permission !== 'hidden')

      const custom: Record<string, string> = {}
      customRes.data?.forEach(r => { custom[r.field_name] = r.field_value })

      setFields(visibleFields)
      setCategories(catRes.data || [])
      setCustomData(custom)
      setEditValues(custom)
      setLoading(false)
    } catch (error) {
      console.error('認証エラー:', error)
      router.push('/login')
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const handleSaveCategory = async (categoryId: number) => {
    if (!employee) return
    setSaving(true)
    try {
      const catFields = fields.filter(f => f.category_id === categoryId && f.employee_permission === 'edit')
      for (const field of catFields) {
        const value = editValues[field.field_name] ?? ''
        await supabase.from('employee_custom_data').upsert({
          employee_id: employee.id,
          field_name: field.field_name,
          field_value: value,
        }, { onConflict: 'employee_id,field_name' })
      }
      // Update local state
      const updated = { ...customData }
      catFields.forEach(f => { updated[f.field_name] = editValues[f.field_name] ?? '' })
      setCustomData(updated)
      setEditingCategory(null)
    } catch (e) {
      console.error(e)
      alert('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  const handleCancelEdit = (categoryId: number) => {
    // Restore original values for this category's fields
    const catFields = fields.filter(f => f.category_id === categoryId)
    const restored = { ...editValues }
    catFields.forEach(f => { restored[f.field_name] = customData[f.field_name] ?? '' })
    setEditValues(restored)
    setEditingCategory(null)
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }

  if (!employee) return null

  // カテゴリ別にフィールドをグループ化
  const fieldsByCategory = categories
    .map(cat => ({ cat, fields: fields.filter(f => f.category_id === cat.id) }))
    .filter(({ fields }) => fields.length > 0)

  const isEditing = (catId: number) => editingCategory === catId
  // 編集可能かつ固定フィールドでないフィールドが存在するカテゴリのみ編集ボタンを表示
  const hasCatEditable = (catId: number) => fields.some(
    f => f.category_id === catId && f.employee_permission === 'edit' && !FIXED_FIELD_MAP[f.field_name]
  )

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa' }}>
      {/* ヘッダー */}
      <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '1.2rem 3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {/* IGNISロゴ */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <svg width="32" height="32" viewBox="0 0 40 44" fill="none">
              <defs>
                <linearGradient id="dash-flame" x1="20" y1="44" x2="20" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#ffffff" />
                </linearGradient>
              </defs>
              <path d="M20 2 C20 2 30 12 30 22 C30 28 26 32 22 33 C24 29 23 25 20 22 C17 25 16 29 18 33 C14 32 10 28 10 22 C10 12 20 2 20 2Z" fill="url(#dash-flame)" />
            </svg>
            <div>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing: '0.15em', lineHeight: 1 }}>IGNIS</div>
              <div style={{ fontSize: '1rem', letterSpacing: '0.2em', opacity: 0.8, lineHeight: 1, marginTop: '0.2rem' }}>HR SYSTEM</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            {employee.is_admin && (
              <button onClick={() => router.push('/dashboard')}
                style={{ padding: '1rem 2rem', background: 'rgba(255,255,255,0.15)', color: 'white', border: '2px solid rgba(255,255,255,0.5)', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
                🔧 管理者画面へ
              </button>
            )}
            <button onClick={handleLogout}
              style={{ padding: '1rem 2rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '2px solid white', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
              🚪 ログアウト
            </button>
          </div>
        </div>
      </div>

      <div style={{ padding: '3rem' }}>
        {/* ウェルカム */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <h2 style={{ fontSize: '2.4rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>
            ようこそ、{employee.name} さん
          </h2>
          <p style={{ fontSize: '1.6rem', color: '#666', margin: 0 }}>従業員番号: {employee.employee_id}</p>
        </div>

        {/* クイックアクション */}
        <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '3rem' }}>
          <h3 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '2px solid #e5e7eb' }}>
            🚀 クイックアクション
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '2rem' }}>
            <ActionCard icon="📝" title="各種申請" description="住所変更・扶養・氏名変更など" color="#667eea" onClick={() => router.push('/employee/workflow')} />
            <ActionCard icon="📄" title="書類管理" description="契約書・書類の確認と署名" color="#3b82f6" onClick={() => router.push('/employee/documents')} />
          </div>
        </div>

        {/* 従業員情報（権限付き） */}
        {fieldsByCategory.length > 0 ? (
          fieldsByCategory.map(({ cat, fields: catFields }) => (
            <div key={cat.id} style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '2px solid #e5e7eb' }}>
                <h3 style={{ fontSize: '2rem', fontWeight: 'bold', margin: 0 }}>{cat.category_label}</h3>
                {hasCatEditable(cat.id) && !isEditing(cat.id) && (
                  <button onClick={() => setEditingCategory(cat.id)}
                    style={{ padding: '0.8rem 2rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
                    ✏️ 編集
                  </button>
                )}
                {isEditing(cat.id) && (
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <button onClick={() => handleCancelEdit(cat.id)} style={{ padding: '0.8rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
                      キャンセル
                    </button>
                    <button onClick={() => handleSaveCategory(cat.id)} disabled={saving}
                      style={{ padding: '0.8rem 2rem', background: saving ? '#9ca3af' : '#10b981', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer' }}>
                      {saving ? '保存中...' : '✅ 保存'}
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                {catFields.map(field => {
                  // 固定フィールドはemployeesテーブルから、それ以外はcustomDataから値を取得
                  const empKey = FIXED_FIELD_MAP[field.field_name]
                  const storedValue = empKey
                    ? String((employee as any)[empKey] ?? '')
                    : (customData[field.field_name] ?? '')
                  const value = isEditing(cat.id) ? (editValues[field.field_name] ?? storedValue) : storedValue
                  // 固定フィールドは従業員ポータルからの直接編集不可（申請経由で変更）
                  const canEdit = field.employee_permission === 'edit' && isEditing(cat.id) && !empKey

                  return (
                    <div key={field.id}>
                      <div style={{ fontSize: '1.3rem', fontWeight: 600, color: '#666', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {field.field_label}
                        {(field.employee_permission === 'view' || (field.employee_permission === 'edit' && empKey)) && (
                          <span style={{ fontSize: '1.1rem', color: '#9ca3af', fontWeight: 400 }}>（閲覧のみ）</span>
                        )}
                      </div>

                      {canEdit ? (
                        field.field_type === 'textarea' ? (
                          <textarea
                            value={editValues[field.field_name] ?? ''}
                            onChange={e => setEditValues(p => ({ ...p, [field.field_name]: e.target.value }))}
                            rows={3}
                            style={{ width: '100%', padding: '0.8rem 1.2rem', fontSize: '1.5rem', border: '2px solid #667eea', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }}
                          />
                        ) : field.field_type === 'select' && Array.isArray(field.options) ? (
                          <select
                            value={editValues[field.field_name] ?? ''}
                            onChange={e => setEditValues(p => ({ ...p, [field.field_name]: e.target.value }))}
                            style={{ width: '100%', padding: '0.8rem 1.2rem', fontSize: '1.5rem', border: '2px solid #667eea', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }}
                          >
                            <option value="">選択してください</option>
                            {field.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                        ) : field.field_type === 'date' ? (
                          <input type="date"
                            value={editValues[field.field_name] ?? ''}
                            onChange={e => setEditValues(p => ({ ...p, [field.field_name]: e.target.value }))}
                            style={{ width: '100%', padding: '0.8rem 1.2rem', fontSize: '1.5rem', border: '2px solid #667eea', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }}
                          />
                        ) : (
                          <input type={field.field_type === 'number' ? 'number' : field.field_type === 'email' ? 'email' : 'text'}
                            value={editValues[field.field_name] ?? ''}
                            onChange={e => setEditValues(p => ({ ...p, [field.field_name]: e.target.value }))}
                            style={{ width: '100%', padding: '0.8rem 1.2rem', fontSize: '1.5rem', border: '2px solid #667eea', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }}
                          />
                        )
                      ) : (
                        <div style={{ fontSize: '1.6rem', color: value ? '#333' : '#9ca3af', fontWeight: 500 }}>
                          {value || '未設定'}
                        </div>
                      )}

                      {canEdit && field.helper_text && (
                        <div style={{ fontSize: '1.2rem', color: '#6b7280', marginTop: '0.4rem' }}>💡 {field.helper_text}</div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        ) : (
          <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', textAlign: 'center', color: '#9ca3af', fontSize: '1.6rem' }}>
            閲覧できる情報はまだありません。管理者に閲覧権限の設定を依頼してください。
          </div>
        )}
      </div>
    </div>
  )
}

function ActionCard({ icon, title, description, color, onClick }: {
  icon: string; title: string; description: string; color: string; onClick?: () => void
}) {
  return (
    <div onClick={onClick} style={{ background: `${color}10`, border: `2px solid ${color}30`, padding: '2rem', borderRadius: '1.5rem', cursor: onClick ? 'pointer' : 'default', transition: 'all 0.3s' }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>{icon}</div>
      <h4 style={{ fontSize: '1.8rem', fontWeight: 'bold', marginBottom: '0.5rem', color }}>{title}</h4>
      <p style={{ fontSize: '1.4rem', color: '#666' }}>{description}</p>
    </div>
  )
}
