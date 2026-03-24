'use client'

import { useState, useEffect } from 'react'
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
  employee_editable: boolean
  helper_text?: string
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
  { value: 'hidden', label: '非表示',   icon: '🔒', bg: '#fee2e2', border: '#ef4444', color: '#b91c1c' },
  { value: 'view',   label: '閲覧のみ', icon: '👁️', bg: '#dbeafe', border: '#3b82f6', color: '#1d4ed8' },
  { value: 'edit',   label: '入力可能', icon: '✏️', bg: '#d1fae5', border: '#10b981', color: '#065f46' },
]

export default function PermissionsPage() {
  const [fields, setFields] = useState<FormField[]>([])
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [permissions, setPermissions] = useState<Record<number, Permission>>({})
  const [helperTexts, setHelperTexts] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('form_fields').select('id, field_name, field_label, field_type, category_id, employee_permission, employee_editable, helper_text, is_active, order_index').order('order_index'),
      supabase.from('form_categories').select('id, category_label, order_index').order('order_index'),
    ]).then(([fieldRes, catRes]) => {
      const f = fieldRes.data || []
      setFields(f)
      setCategories(catRes.data || [])
      const perms: Record<number, Permission> = {}
      const hints: Record<number, string> = {}
      f.forEach(field => {
        perms[field.id] = (field.employee_permission || 'hidden') as Permission
        hints[field.id] = field.helper_text || ''
      })
      setPermissions(perms)
      setHelperTexts(hints)
      setLoading(false)
    })
  }, [])

  const setFieldPerm = (fieldId: number, perm: Permission) => {
    setPermissions(p => ({ ...p, [fieldId]: perm }))
    setDirty(true)
  }

  const setHelperText = (fieldId: number, text: string) => {
    setHelperTexts(p => ({ ...p, [fieldId]: text }))
    setDirty(true)
  }

  const setBulkCategory = (catId: number, perm: Permission) => {
    const ids = fields.filter(f => f.category_id === catId).map(f => f.id)
    setPermissions(p => { const next = { ...p }; ids.forEach(id => { next[id] = perm }); return next })
    setDirty(true)
  }

  const setBulkAll = (perm: Permission) => {
    const next: Record<number, Permission> = {}
    fields.forEach(f => { next[f.id] = perm })
    setPermissions(next)
    setDirty(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      for (const field of fields) {
        const { error } = await supabase.from('form_fields').update({
          employee_permission: permissions[field.id] || 'hidden',
          employee_editable: permissions[field.id] === 'edit',
          helper_text: helperTexts[field.id] || null,
        }).eq('id', field.id)
        if (error) throw error
      }
      setDirty(false)
      alert('設定を保存しました')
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
            <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333', margin: 0 }}>📋 招待フォーム設定</h1>
            <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginTop: '0.4rem' }}>招待フォームで従業員に表示・入力してもらうフィールドと、入力ヒントを設定します</div>
          </div>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {dirty && <span style={{ fontSize: '1.3rem', color: '#f59e0b', fontWeight: 600 }}>● 未保存の変更あり</span>}
            <button onClick={handleSave} disabled={saving || !dirty}
              style={{ padding: '1.2rem 2.5rem', background: saving || !dirty ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: saving || !dirty ? 'not-allowed' : 'pointer', boxShadow: !dirty ? 'none' : '0 4px 12px rgba(16,185,129,0.3)' }}>
              {saving ? '保存中...' : '✅ 保存する'}
            </button>
            <Link href="/dashboard/settings/form-fields"
              style={{ padding: '1.2rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>
              ← 戻る
            </Link>
          </div>
        </div>

        {/* 凡例 */}
        <div style={{ background: 'white', padding: '1.8rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#374151', whiteSpace: 'nowrap' }}>全フィールド一括:</div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            {PERM_OPTIONS.map(opt => (
              <button key={opt.value} onClick={() => setBulkAll(opt.value)}
                style={{ padding: '0.8rem 1.8rem', background: opt.bg, border: `2px solid ${opt.border}`, color: opt.color, borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 700, cursor: 'pointer' }}>
                {opt.icon} {opt.label}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '1rem', padding: '1rem 1.5rem', fontSize: '1.3rem', color: '#166534' }}>
            💡 <strong>入力可能</strong> に設定したフィールドが招待フォームに表示されます。<strong>入力ヒント</strong>は招待フォームでガイドとして表示されます。
          </div>
        </div>

        {/* カテゴリ別テーブル */}
        {fieldsByCategory.map(({ cat, catFields }) => (
          <div key={cat.id} style={{ background: 'white', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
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
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{ padding: '1.2rem 2rem', textAlign: 'left', fontSize: '1.3rem', color: '#6b7280', fontWeight: 600, width: '22%' }}>項目名</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#b91c1c', fontWeight: 600, width: '10%' }}>🔒 非表示</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#1d4ed8', fontWeight: 600, width: '10%' }}>👁️ 閲覧のみ</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#065f46', fontWeight: 600, width: '10%' }}>✏️ 入力可能</th>
                  <th style={{ padding: '1.2rem 1.5rem', textAlign: 'left', fontSize: '1.3rem', color: '#6b7280', fontWeight: 600 }}>💡 入力ヒント（招待フォームに表示）</th>
                </tr>
              </thead>
              <tbody>
                {catFields.map((field, idx) => {
                  const current = permissions[field.id] || 'hidden'
                  const isEditable = current === 'edit'
                  return (
                    <tr key={field.id} style={{ borderBottom: idx < catFields.length - 1 ? '1px solid #f3f4f6' : 'none', background: idx % 2 === 0 ? 'white' : '#fafafa' }}>
                      <td style={{ padding: '1.2rem 2rem' }}>
                        <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#1f2937' }}>{field.field_label}</div>
                        <div style={{ fontSize: '1.1rem', color: '#9ca3af', marginTop: '0.2rem', fontFamily: 'monospace' }}>{field.field_name}</div>
                        <div style={{ marginTop: '0.3rem' }}>
                          <span style={{ fontSize: '1.1rem', padding: '0.2rem 0.6rem', borderRadius: '0.4rem', background: field.field_type === 'file' ? '#fef3c7' : field.field_type === 'select' ? '#ede9fe' : '#f3f4f6', color: field.field_type === 'file' ? '#92400e' : field.field_type === 'select' ? '#5b21b6' : '#6b7280', fontWeight: 600 }}>
                            {field.field_type}
                          </span>
                        </div>
                      </td>
                      {(['hidden', 'view', 'edit'] as Permission[]).map(perm => {
                        const opt = PERM_OPTIONS.find(o => o.value === perm)!
                        const active = current === perm
                        return (
                          <td key={perm} style={{ padding: '0.8rem', textAlign: 'center' }}>
                            <button onClick={() => setFieldPerm(field.id, perm)}
                              style={{ width: '100%', padding: '0.8rem 0.5rem', background: active ? opt.bg : '#f9fafb', border: `2px solid ${active ? opt.border : '#e5e7eb'}`, color: active ? opt.color : '#9ca3af', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: active ? 700 : 400, cursor: 'pointer', transition: 'all 0.15s' }}>
                              {active ? opt.icon : '○'}
                            </button>
                          </td>
                        )
                      })}
                      <td style={{ padding: '0.8rem 1.5rem' }}>
                        {isEditable ? (
                          <input
                            type="text"
                            value={helperTexts[field.id] || ''}
                            onChange={e => setHelperText(field.id, e.target.value)}
                            placeholder="例）健康保険証に記載の番号を入力してください"
                            style={{ width: '100%', padding: '0.8rem 1rem', fontSize: '1.3rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box', background: 'white', color: '#374151' }}
                          />
                        ) : (
                          <div style={{ fontSize: '1.3rem', color: '#d1d5db', fontStyle: 'italic' }}>入力可能に設定すると編集できます</div>
                        )}
                      </td>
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

        {fieldsByCategory.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem', paddingBottom: '3rem' }}>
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
