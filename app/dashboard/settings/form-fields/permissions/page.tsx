'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'

interface FormField {
  id: number
  field_name: string
  field_label: string
  field_type: string
  category_id: number
  employee_permission: string
  is_active: boolean
  order_index: number
}

interface FormCategory {
  id: number
  category_label: string
  order_index: number
}

type Permission = 'hidden' | 'view' | 'edit'

const PERM_OPTIONS: { value: Permission; label: string; icon: string; bg: string; border: string; color: string }[] = [
  { value: 'hidden', label: '閲覧不可', icon: '🔒', bg: '#fee2e2', border: '#ef4444', color: '#b91c1c' },
  { value: 'view',   label: '閲覧のみ', icon: '👁️', bg: '#dbeafe', border: '#3b82f6', color: '#1d4ed8' },
  { value: 'edit',   label: '編集可能', icon: '✏️', bg: '#d1fae5', border: '#10b981', color: '#065f46' },
]

const PERM_INACTIVE: React.CSSProperties = { background: '#f3f4f6', border: '2px solid #e5e7eb', color: '#9ca3af' }

export default function PermissionsPage() {
  const router = useRouter()
  const [fields, setFields] = useState<FormField[]>([])
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [permissions, setPermissions] = useState<Record<number, Permission>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('form_fields').select('id, field_name, field_label, field_type, category_id, employee_permission, is_active, order_index').order('order_index'),
      supabase.from('form_categories').select('id, category_label, order_index').order('order_index'),
    ]).then(([fieldRes, catRes]) => {
      const f = fieldRes.data || []
      setFields(f)
      setCategories(catRes.data || [])
      const perms: Record<number, Permission> = {}
      f.forEach(field => {
        perms[field.id] = (field.employee_permission || 'hidden') as Permission
      })
      setPermissions(perms)
      setLoading(false)
    })
  }, [])

  const setFieldPerm = (fieldId: number, perm: Permission) => {
    setPermissions(p => ({ ...p, [fieldId]: perm }))
    setDirty(true)
  }

  // カテゴリ内の全フィールドを一括設定
  const setBulkCategory = (catId: number, perm: Permission) => {
    const catFieldIds = fields.filter(f => f.category_id === catId).map(f => f.id)
    setPermissions(p => {
      const next = { ...p }
      catFieldIds.forEach(id => { next[id] = perm })
      return next
    })
    setDirty(true)
  }

  // 全フィールド一括設定
  const setBulkAll = (perm: Permission) => {
    const next: Record<number, Permission> = {}
    fields.forEach(f => { next[f.id] = perm })
    setPermissions(next)
    setDirty(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      // バッチ更新
      const updates = fields.map(field => ({
        id: field.id,
        employee_permission: permissions[field.id] || 'hidden',
        employee_editable: permissions[field.id] === 'edit',
      }))
      for (const u of updates) {
        const { error } = await supabase.from('form_fields').update({
          employee_permission: u.employee_permission,
          employee_editable: u.employee_editable,
        }).eq('id', u.id)
        if (error) throw error
      }
      setDirty(false)
      alert('権限設定を保存しました')
    } catch (e: any) {
      alert('保存に失敗しました: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
    </div>
  )

  const fieldsByCategory = categories
    .map(cat => ({ cat, catFields: fields.filter(f => f.category_id === cat.id) }))
    .filter(({ catFields }) => catFields.length > 0)

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.3rem' }}>設定 / フォームフィールド管理</div>
            <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333', margin: 0 }}>閲覧権限 一括設定</h1>
            <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginTop: '0.4rem' }}>従業員ポータルで各項目をどのように表示するかを設定します</div>
          </div>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {dirty && (
              <span style={{ fontSize: '1.3rem', color: '#f59e0b', fontWeight: 600 }}>● 未保存の変更あり</span>
            )}
            <button onClick={handleSave} disabled={saving || !dirty}
              style={{ padding: '1.2rem 2.5rem', background: saving || !dirty ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: saving || !dirty ? 'not-allowed' : 'pointer', boxShadow: !dirty ? 'none' : '0 4px 12px rgba(16,185,129,0.3)' }}>
              {saving ? '保存中...' : '✅ 保存する'}
            </button>
            <Link href="/dashboard/settings/form-fields"
              style={{ padding: '1.2rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
              ← 戻る
            </Link>
          </div>
        </div>

        {/* 凡例 + 全体一括設定 */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#374151', whiteSpace: 'nowrap' }}>全フィールド一括設定:</div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            {PERM_OPTIONS.map(opt => (
              <button key={opt.value} onClick={() => setBulkAll(opt.value)}
                style={{ padding: '0.8rem 1.8rem', background: opt.bg, border: `2px solid ${opt.border}`, color: opt.color, borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {opt.icon} {opt.label}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '2rem', fontSize: '1.3rem', color: '#6b7280' }}>
            {PERM_OPTIONS.map(opt => (
              <span key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ padding: '0.2rem 0.8rem', background: opt.bg, color: opt.color, borderRadius: '0.4rem', fontWeight: 700, fontSize: '1.2rem' }}>{opt.icon} {opt.label}</span>
              </span>
            ))}
          </div>
        </div>

        {/* カテゴリ別フィールドテーブル */}
        {fieldsByCategory.map(({ cat, catFields }) => (
          <div key={cat.id} style={{ background: 'white', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            {/* カテゴリヘッダー */}
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '1.8rem', fontWeight: 700, color: 'white' }}>{cat.category_label}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.7)' }}>カテゴリ一括:</span>
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  {PERM_OPTIONS.map(opt => (
                    <button key={opt.value} onClick={() => setBulkCategory(cat.id, opt.value)}
                      style={{ padding: '0.5rem 1.2rem', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.4)', color: 'white', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer' }}>
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* フィールドテーブル */}
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{ padding: '1.2rem 2rem', textAlign: 'left', fontSize: '1.3rem', color: '#6b7280', fontWeight: 600, width: '40%' }}>項目名</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#b91c1c', fontWeight: 600 }}>🔒 閲覧不可</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#1d4ed8', fontWeight: 600 }}>👁️ 閲覧のみ</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#065f46', fontWeight: 600 }}>✏️ 編集可能</th>
                </tr>
              </thead>
              <tbody>
                {catFields.map((field, idx) => {
                  const current = permissions[field.id] || 'hidden'
                  return (
                    <tr key={field.id} style={{ borderBottom: idx < catFields.length - 1 ? '1px solid #f3f4f6' : 'none', background: idx % 2 === 0 ? 'white' : '#fafafa' }}>
                      <td style={{ padding: '1.4rem 2rem' }}>
                        <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#1f2937' }}>{field.field_label}</div>
                        <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.2rem', fontFamily: 'monospace' }}>{field.field_name}</div>
                      </td>
                      {(['hidden', 'view', 'edit'] as Permission[]).map(perm => {
                        const opt = PERM_OPTIONS.find(o => o.value === perm)!
                        const active = current === perm
                        return (
                          <td key={perm} style={{ padding: '1rem', textAlign: 'center' }}>
                            <button onClick={() => setFieldPerm(field.id, perm)}
                              style={{
                                width: '100%',
                                padding: '0.8rem 0.5rem',
                                background: active ? opt.bg : '#f9fafb',
                                border: `2px solid ${active ? opt.border : '#e5e7eb'}`,
                                color: active ? opt.color : '#9ca3af',
                                borderRadius: '0.8rem',
                                fontSize: '1.3rem',
                                fontWeight: active ? 700 : 400,
                                cursor: 'pointer',
                                transition: 'all 0.15s',
                              }}>
                              {active ? opt.icon : '○'}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ))}

        {fieldsByCategory.length === 0 && (
          <div style={{ background: 'white', borderRadius: '2rem', padding: '5rem', textAlign: 'center', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '4rem', marginBottom: '1.5rem' }}>📝</div>
            <div style={{ fontSize: '1.8rem', color: '#666', marginBottom: '2rem' }}>フィールドがありません</div>
            <Link href="/dashboard/settings/form-fields/new" style={{ padding: '1.2rem 2.5rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.5rem', fontWeight: 'bold' }}>
              フィールドを追加する
            </Link>
          </div>
        )}

        {/* 下部保存ボタン */}
        {fieldsByCategory.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
            {dirty && <span style={{ fontSize: '1.3rem', color: '#f59e0b', fontWeight: 600, alignSelf: 'center' }}>● 未保存の変更あり</span>}
            <button onClick={handleSave} disabled={saving || !dirty}
              style={{ padding: '1.2rem 3rem', background: saving || !dirty ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: saving || !dirty ? 'not-allowed' : 'pointer' }}>
              {saving ? '保存中...' : '✅ 保存する'}
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
