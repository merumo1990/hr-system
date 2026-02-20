'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface FormCategory {
  id: number
  category_name: string
  category_label: string
  order_index: number
  is_active: boolean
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

export default function EditFieldPage() {
  const router = useRouter()
  const { id } = useParams()
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [optionsText, setOptionsText] = useState('')
  const [formData, setFormData] = useState<any>({})

  useEffect(() => {
    Promise.all([
      supabase.from('form_categories').select('*').eq('is_active', true).order('order_index'),
      supabase.from('form_fields').select('*').eq('id', id).single(),
    ]).then(([catRes, fieldRes]) => {
      setCategories(catRes.data || [])
      if (fieldRes.data) {
        setFormData(fieldRes.data)
        setOptionsText(Array.isArray(fieldRes.data.options) ? fieldRes.data.options.join('\n') : '')
      }
      setLoading(false)
    })
  }, [id])

  const set = (key: string, value: any) => setFormData((p: any) => ({ ...p, [key]: value }))

  const handleSubmit = async () => {
    if (!formData.field_label) { alert('表示ラベルを入力してください'); return }
    if (!formData.category_id) { alert('カテゴリを選択してください'); return }
    if (formData.field_type === 'select' && !optionsText.trim()) { alert('選択肢を入力してください'); return }

    setSaving(true)
    try {
      const processedOptions = formData.field_type === 'select'
        ? optionsText.split('\n').filter((o: string) => o.trim()) : null

      const { error } = await supabase.from('form_fields').update({
        field_label: formData.field_label,
        field_type: formData.field_type,
        category_id: formData.category_id,
        helper_text: formData.helper_text,
        employee_editable: formData.employee_editable,
        required: formData.required,
        is_active: formData.is_active,
        options: processedOptions,
      }).eq('id', id)

      if (error) throw error
      alert('フィールドを更新しました')
      router.push('/dashboard/settings/form-fields')
    } catch (e: any) {
      alert('更新に失敗しました: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', maxWidth: '800px' }}>
        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.3rem' }}>設定 / フォームフィールド管理</div>
            <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333' }}>フィールドを編集</h1>
            <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginTop: '0.3rem', fontFamily: 'monospace' }}>{formData.field_name}</div>
          </div>
          <Link href="/dashboard/settings/form-fields" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 一覧に戻る</Link>
        </div>

        {/* フォーム */}
        <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: '2rem' }}>

          <FieldLabel label="カテゴリ" required>
            <select value={formData.category_id || ''} onChange={e => set('category_id', parseInt(e.target.value))} style={inputStyle}>
              <option value="">選択してください</option>
              {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.category_label}</option>)}
            </select>
          </FieldLabel>

          <FieldLabel label="表示ラベル" required>
            <input type="text" value={formData.field_label || ''} onChange={e => set('field_label', e.target.value)} placeholder="例: 郵便番号" style={inputStyle} />
          </FieldLabel>

          <FieldLabel label="フィールドタイプ" required>
            <select value={formData.field_type || 'text'} onChange={e => set('field_type', e.target.value)} style={inputStyle}>
              {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </FieldLabel>

          {formData.field_type === 'select' && (
            <FieldLabel label="選択肢（1行に1つ）" required>
              <textarea value={optionsText} onChange={e => setOptionsText(e.target.value)} placeholder={'選択肢1\n選択肢2\n選択肢3'} rows={6} style={{ ...inputStyle, fontFamily: 'inherit', resize: 'vertical' }} />
            </FieldLabel>
          )}

          <FieldLabel label="補足説明（従業員向けヒント）">
            <input type="text" value={formData.helper_text || ''} onChange={e => set('helper_text', e.target.value)} placeholder="例: 住民票に記載の住所を入力してください" style={inputStyle} />
            <div style={{ fontSize: '1.2rem', color: '#6b7280', marginTop: '0.4rem' }}>招待フォームで入力欄の上に「💡 ○○」として表示されます</div>
          </FieldLabel>

          {/* 従業員入力設定 */}
          <div style={{ background: '#f0fdf4', border: '2px solid #6ee7b7', borderRadius: '1.2rem', padding: '2rem' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: '#065f46', marginBottom: '1.2rem' }}>👤 従業員入力設定</div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={formData.employee_editable || false} onChange={e => set('employee_editable', e.target.checked)} style={{ width: '20px', height: '20px', accentColor: '#10b981', cursor: 'pointer' }} />
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#065f46' }}>招待フォームにこの項目を表示する</div>
                <div style={{ fontSize: '1.3rem', color: '#6b7280', marginTop: '0.2rem' }}>ONにすると従業員が招待リンクから入力できます</div>
              </div>
            </label>
          </div>

          {/* 必須・有効設定 */}
          <div style={{ display: 'flex', gap: '2rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer', flex: 1, padding: '1.5rem', background: '#f9fafb', borderRadius: '1rem', border: '2px solid #e5e7eb' }}>
              <input type="checkbox" checked={formData.required || false} onChange={e => set('required', e.target.checked)} style={{ width: '20px', height: '20px', cursor: 'pointer' }} />
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>必須項目にする</div>
                <div style={{ fontSize: '1.2rem', color: '#6b7280' }}>入力を必須にします</div>
              </div>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer', flex: 1, padding: '1.5rem', background: '#f9fafb', borderRadius: '1rem', border: '2px solid #e5e7eb' }}>
              <input type="checkbox" checked={formData.is_active !== false} onChange={e => set('is_active', e.target.checked)} style={{ width: '20px', height: '20px', cursor: 'pointer' }} />
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>このフィールドを有効にする</div>
                <div style={{ fontSize: '1.2rem', color: '#6b7280' }}>OFFにすると非表示になります</div>
              </div>
            </label>
          </div>

          {/* ボタン */}
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button onClick={handleSubmit} disabled={saving} style={{ flex: 1, padding: '1.5rem', background: saving ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.8rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer' }}>
              {saving ? '保存中...' : '✅ 変更を保存'}
            </button>
            <Link href="/dashboard/settings/form-fields" style={{ flex: 1, padding: '1.5rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', fontSize: '1.8rem', fontWeight: 'bold', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              キャンセル
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function FieldLabel({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 600, color: '#333', marginBottom: '0.6rem' }}>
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
        {[
          { href: '/dashboard', icon: '🏠', label: 'ダッシュボード' },
          { href: '/dashboard/employees', icon: '👥', label: '従業員管理' },
          { href: '/dashboard/invitations', icon: '✉️', label: '招待管理' },
          { href: '/dashboard/documents', icon: '📄', label: '書類管理' },
          { href: '/dashboard/workflow', icon: '✅', label: 'ワークフロー' },
          { href: '/dashboard/mynumber', icon: '🔒', label: 'マイナンバー' },
          { href: '/dashboard/settings/form-fields', icon: '⚙️', label: 'フォーム設定', active: true },
        ].map(item => (
          <Link key={item.href} href={item.href} style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem', marginBottom: '1rem', borderRadius: '1.5rem', textDecoration: 'none', color: 'white', fontSize: '1.6rem', fontWeight: 600, background: (item as any).active ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)' }}>
            <span style={{ fontSize: '2rem' }}>{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  )
}

const inputStyle: React.CSSProperties = { width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }