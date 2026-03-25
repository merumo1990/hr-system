'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'
import { useAdminContext } from '@/app/dashboard/layout'
import { ADMIN_FEATURES, getAdminPermission } from '@/app/lib/adminFeatures'

interface Role {
  id: number
  name: string
  description: string
  is_admin_role: boolean
  admin_permissions: Record<string, string> | null
}

interface FormField {
  id: number
  field_name: string
  field_label: string
  field_type: string
  category_id: number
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

export default function RolePermissionsPage() {
  const router = useRouter()
  const params = useParams()
  const roleId = Number(params.id)
  const { getPermission: myGetPerm, roleName: myRoleName, isAdminRole } = useAdminContext()

  // 現在のログインユーザーがロール設定を編集できるか
  const myRolePerm = myGetPerm('settings_roles')
  const readOnly = myRolePerm === 'view'
  const isSuperAdmin = myRoleName === '全権管理者'

  const [role, setRole] = useState<Role | null>(null)
  const [fields, setFields] = useState<FormField[]>([])
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [permissions, setPermissions] = useState<Record<number, Permission>>({})
  const [adminPerms, setAdminPerms] = useState<Record<string, Permission>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [roleName, setRoleName] = useState('')
  const [roleDesc, setRoleDesc] = useState('')
  const [assignedCount, setAssignedCount] = useState(0)

  // hidden かつ管理者ロールでもない場合のみリダイレクト
  // 管理者ロールは管理者・従業員ロールの権限設定ページにアクセス可能
  useEffect(() => {
    if (myRolePerm === 'hidden' && !isAdminRole) router.push('/dashboard/settings')
  }, [myRolePerm, isAdminRole])

  useEffect(() => {
    Promise.all([
      supabase.from('roles').select('*').eq('id', roleId).single(),
      supabase.from('form_fields').select('id, field_name, field_label, field_type, category_id, order_index').order('order_index'),
      supabase.from('form_categories').select('id, category_label, order_index').order('order_index'),
      supabase.from('role_field_permissions').select('field_id, permission').eq('role_id', roleId),
      supabase.from('employees').select('id, name, department, employee_id, role_id').order('name'),
    ]).then(([roleRes, fieldRes, catRes, permRes, empRes]) => {
      if (!roleRes.data) { router.push('/dashboard/settings/roles'); return }
      // 管理者は全権管理者ロールの設定ページにアクセス不可
      if (roleRes.data.name === '全権管理者' && !isSuperAdmin) {
        router.push('/dashboard/settings/roles')
        return
      }
      setRole(roleRes.data)
      setRoleName(roleRes.data.name)
      setRoleDesc(roleRes.data.description || '')
      setFields(fieldRes.data || [])
      setCategories(catRes.data || [])

      // 管理画面権限を初期化（admin_permissionsがnullの場合はis_admin_roleで判断、設定済みの場合は未設定キーはhidden）
      const rawAdminPerms = roleRes.data.admin_permissions  // nullのままにする
      const initialAdminPerms: Record<string, Permission> = {}
      ADMIN_FEATURES.forEach(f => {
        initialAdminPerms[f.key] = getAdminPermission(rawAdminPerms, f.key, roleRes.data.is_admin_role) as Permission
      })
      setAdminPerms(initialAdminPerms)

      // 既存権限をマップ化、未設定はhidden
      const perms: Record<number, Permission> = {}
      const f = fieldRes.data || []
      f.forEach(field => { perms[field.id] = 'hidden' })
      permRes.data?.forEach(p => { perms[p.field_id] = p.permission as Permission })
      setPermissions(perms)

      // 割り当て済み従業員数
      const emps = (empRes.data || []) as any[]
      setAssignedCount(emps.filter(e => e.role_id === roleId).length)

      setLoading(false)
    })
  }, [roleId])

  const setFieldPerm = (fieldId: number, perm: Permission) => {
    setPermissions(p => ({ ...p, [fieldId]: perm }))
    setDirty(true)
  }

  const setAdminPerm = (key: string, perm: Permission) => {
    setAdminPerms(p => ({ ...p, [key]: perm }))
    setDirty(true)
  }

  const setBulkCategory = (catId: number, perm: Permission) => {
    const ids = fields.filter(f => f.category_id === catId).map(f => f.id)
    setPermissions(p => { const n = { ...p }; ids.forEach(id => { n[id] = perm }); return n })
    setDirty(true)
  }

  const setBulkAll = (perm: Permission) => {
    const n: Record<number, Permission> = {}
    fields.forEach(f => { n[f.id] = perm })
    setPermissions(n)
    setDirty(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      // ロール名・説明を更新
      if (editingName) {
        const { error } = await supabase.from('roles').update({ name: roleName, description: roleDesc }).eq('id', roleId)
        if (error) throw error
        setRole(r => r ? { ...r, name: roleName, description: roleDesc } : r)
        setEditingName(false)
      }

      // 管理画面権限を保存
      const { error: adminErr } = await supabase.from('roles')
        .update({ admin_permissions: adminPerms })
        .eq('id', roleId)
      if (adminErr) throw adminErr

      // 従業員ポータルフィールド権限を一括upsert
      const upserts = fields.map(f => ({ role_id: roleId, field_id: f.id, permission: permissions[f.id] || 'hidden' }))
      const { error } = await supabase.from('role_field_permissions').upsert(upserts, { onConflict: 'role_id,field_id' })
      if (error) throw error
      setDirty(false)
      alert('保存しました')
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

  if (!role) return null

  const fieldsByCategory = categories
    .map(cat => ({ cat, catFields: fields.filter(f => f.category_id === cat.id) }))
    .filter(({ catFields }) => catFields.length > 0)

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.5rem' }}>設定 / ロール管理 / 権限設定</div>
              {editingName ? (
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <input value={roleName} onChange={e => setRoleName(e.target.value)}
                    style={{ fontSize: '2.4rem', fontWeight: 900, border: '2px solid #667eea', borderRadius: '0.6rem', padding: '0.3rem 0.8rem', outline: 'none', color: '#333' }} />
                  <button onClick={() => { setEditingName(false); setRoleName(role.name); setRoleDesc(role.description || '') }}
                    style={{ padding: '0.5rem 1rem', background: '#e5e7eb', border: 'none', borderRadius: '0.6rem', cursor: 'pointer', fontSize: '1.3rem' }}>✕</button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                  <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333', margin: 0 }}>{role.name}</h1>
                  <span style={{ padding: '0.3rem 1rem', background: role.is_admin_role ? '#fee2e2' : '#dbeafe', color: role.is_admin_role ? '#b91c1c' : '#1d4ed8', borderRadius: '2rem', fontSize: '1.2rem', fontWeight: 700 }}>
                    {role.is_admin_role ? '🔑 管理者ロール' : '👤 従業員ロール'}
                  </span>
                  <button onClick={() => setEditingName(true)}
                    style={{ padding: '0.4rem 0.9rem', background: '#f3f4f6', border: 'none', borderRadius: '0.6rem', cursor: 'pointer', fontSize: '1.2rem', color: '#6b7280' }}>✏️ 名前変更</button>
                </div>
              )}
              {editingName ? (
                <input value={roleDesc} onChange={e => setRoleDesc(e.target.value)} placeholder="説明"
                  style={{ width: '400px', fontSize: '1.4rem', border: '2px solid #e5e7eb', borderRadius: '0.6rem', padding: '0.3rem 0.8rem', outline: 'none', color: '#6b7280' }} />
              ) : (
                <div style={{ fontSize: '1.3rem', color: '#9ca3af' }}>{role.description || '説明なし'}</div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              {readOnly && (
                <span style={{ fontSize: '1.3rem', color: '#1d4ed8', fontWeight: 600, background: '#dbeafe', padding: '0.5rem 1rem', borderRadius: '0.6rem' }}>👁️ 閲覧のみ</span>
              )}
              {!readOnly && (dirty || editingName) && (
                <span style={{ fontSize: '1.3rem', color: '#f59e0b', fontWeight: 600 }}>● 未保存の変更あり</span>
              )}
              {!readOnly && (
                <button onClick={handleSave} disabled={saving || (!dirty && !editingName)}
                  style={{ padding: '1.2rem 2.5rem', background: saving || (!dirty && !editingName) ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: saving || (!dirty && !editingName) ? 'not-allowed' : 'pointer', boxShadow: !dirty && !editingName ? 'none' : '0 4px 12px rgba(16,185,129,0.3)' }}>
                  {saving ? '保存中...' : '✅ 保存する'}
                </button>
              )}
              <Link href="/dashboard/settings/roles"
                style={{ padding: '1.2rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                ← 戻る
              </Link>
            </div>
          </div>
        </div>

        {/* 従業員割り当てへのリンク */}
        <div style={{ background: 'white', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', padding: '2rem 2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#374151', marginBottom: '0.4rem' }}>👥 従業員へのロール割り当て</div>
            <div style={{ fontSize: '1.3rem', color: '#9ca3af' }}>現在このロールには <strong style={{ color: '#374151' }}>{assignedCount}名</strong> が割り当てられています</div>
          </div>
          <Link href="/dashboard/settings/roles/assign"
            style={{ padding: '1rem 2.5rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.6rem', boxShadow: '0 4px 12px rgba(16,185,129,0.25)' }}>
            👥 ロール割り当て管理ページへ →
          </Link>
        </div>

        {/* 管理画面の機能権限 */}
        {role.is_admin_role && (
          <div style={{ background: 'white', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #f97316 0%, #dc2626 100%)', padding: '1.5rem 2.5rem' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'white' }}>🔑 管理者画面の機能権限</div>
              <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.85)', marginTop: '0.3rem' }}>
                このロールが管理者画面のどの機能を利用できるかを設定します
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{ padding: '1.2rem 2rem', textAlign: 'left', fontSize: '1.3rem', color: '#6b7280', fontWeight: 600, width: '40%' }}>機能</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#b91c1c', fontWeight: 600 }}>🔒 閲覧不可</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#1d4ed8', fontWeight: 600 }}>👁️ 閲覧のみ</th>
                  <th style={{ padding: '1.2rem 1rem', textAlign: 'center', fontSize: '1.3rem', color: '#065f46', fontWeight: 600 }}>✏️ 編集可</th>
                </tr>
              </thead>
              <tbody>
                {ADMIN_FEATURES.map((feature, idx) => {
                  const current = adminPerms[feature.key] ?? 'hidden'
                  return (
                    <tr key={feature.key} style={{ borderBottom: idx < ADMIN_FEATURES.length - 1 ? '1px solid #f3f4f6' : 'none', background: idx % 2 === 0 ? 'white' : '#fafafa' }}>
                      <td style={{ padding: '1.4rem 2rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                          <span style={{ fontSize: '1.8rem' }}>{feature.icon}</span>
                          <div>
                            <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#1f2937' }}>{feature.label}</div>
                            <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.1rem' }}>{feature.description}</div>
                          </div>
                        </div>
                      </td>
                      {(['hidden', 'view', 'edit'] as Permission[]).map(perm => {
                        const opt = PERM_OPTIONS.find(o => o.value === perm)!
                        const active = current === perm
                        return (
                          <td key={perm} style={{ padding: '1rem', textAlign: 'center' }}>
                            <button
                              onClick={() => !readOnly && setAdminPerm(feature.key, perm)}
                              disabled={readOnly}
                              style={{ width: '100%', padding: '0.8rem 0.5rem', background: active ? opt.bg : '#f9fafb', border: `2px solid ${active ? opt.border : '#e5e7eb'}`, color: active ? opt.color : '#9ca3af', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: active ? 700 : 400, cursor: readOnly ? 'default' : 'pointer', transition: 'all 0.15s' }}>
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
        )}

        {/* 全体一括設定 */}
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
                            <button onClick={() => !readOnly && setFieldPerm(field.id, perm)} disabled={readOnly}
                              style={{ width: '100%', padding: '0.8rem 0.5rem', background: active ? opt.bg : '#f9fafb', border: `2px solid ${active ? opt.border : '#e5e7eb'}`, color: active ? opt.color : '#9ca3af', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: active ? 700 : 400, cursor: readOnly ? 'default' : 'pointer', transition: 'all 0.15s' }}>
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

        {/* 下部保存ボタン */}
        {fieldsByCategory.length > 0 && !readOnly && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
            {(dirty || editingName) && <span style={{ fontSize: '1.3rem', color: '#f59e0b', fontWeight: 600, alignSelf: 'center' }}>● 未保存の変更あり</span>}
            <button onClick={handleSave} disabled={saving || (!dirty && !editingName)}
              style={{ padding: '1.2rem 3rem', background: saving || (!dirty && !editingName) ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: saving || (!dirty && !editingName) ? 'not-allowed' : 'pointer' }}>
              {saving ? '保存中...' : '✅ 保存する'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
