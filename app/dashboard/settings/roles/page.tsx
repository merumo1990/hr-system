'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'
import { useAdminContext } from '@/app/dashboard/layout'

interface Role {
  id: number
  name: string
  description: string
  is_admin_role: boolean
  created_at: string
  _employee_count?: number
}

const ROLE_COLORS = [
  'linear-gradient(135deg, #f97316 0%, #dc2626 100%)', // 赤オレンジ（全権管理者）
  'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)', // ブルー（管理者）
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', // パープル（従業員）
  'linear-gradient(135deg, #10b981 0%, #059669 100%)', // グリーン
  'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', // アンバー
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)', // ピンク
]

function getRoleColor(role: Role): string {
  // 固定ロールは名前で色を決定
  if (role.name === '全権管理者') return ROLE_COLORS[0]
  if (role.name === '管理者') return ROLE_COLORS[1]
  if (role.name === '従業員') return ROLE_COLORS[2]
  // それ以外はIDをインデックスに使って循環
  return ROLE_COLORS[role.id % ROLE_COLORS.length]
}

export default function RolesPage() {
  const router = useRouter()
  const { getPermission, roleName, isAdminRole } = useAdminContext()
  const myPerm = getPermission('settings_roles')
  const readOnly = myPerm === 'view'
  // 全権管理者ロールは全権管理者本人のみ編集可能
  const isSuperAdmin = roleName === '全権管理者'

  // hidden かつ管理者ロールでもない場合のみリダイレクト
  // 管理者ロールは常にこのページにアクセス可能（全権管理者以外のロールを編集するため）
  useEffect(() => {
    if (myPerm === 'hidden' && !isAdminRole) router.push('/dashboard/settings')
  }, [myPerm, isAdminRole])

  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showDuplicateModal, setShowDuplicateModal] = useState(false)
  const [duplicateSource, setDuplicateSource] = useState<Role | null>(null)
  const [newRoleName, setNewRoleName] = useState('')
  const [newRoleDesc, setNewRoleDesc] = useState('')
  const [newRoleIsAdmin, setNewRoleIsAdmin] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null)

  useEffect(() => { loadRoles() }, [])

  const loadRoles = async () => {
    setLoading(true)
    const { data: rolesData } = await supabase.from('roles').select('*').order('is_admin_role', { ascending: false }).order('created_at')
    if (!rolesData) { setLoading(false); return }

    // 各ロールの従業員数を取得
    const { data: empData } = await supabase.from('employees').select('role_id')
    const countMap: Record<number, number> = {}
    empData?.forEach(e => { if (e.role_id) countMap[e.role_id] = (countMap[e.role_id] || 0) + 1 })

    setRoles(rolesData.map(r => ({ ...r, _employee_count: countMap[r.id] || 0 })))
    setLoading(false)
  }

  const handleCreate = async () => {
    if (!newRoleName.trim()) return
    setSaving(true)
    try {
      const { data, error } = await supabase.from('roles').insert({
        name: newRoleName.trim(),
        description: newRoleDesc.trim(),
        is_admin_role: newRoleIsAdmin,
      }).select().single()
      if (error) throw error
      setShowCreateModal(false)
      setNewRoleName('')
      setNewRoleDesc('')
      setNewRoleIsAdmin(false)
      router.push(`/dashboard/settings/roles/${data.id}`)
    } catch (e: any) {
      alert('作成に失敗しました: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDuplicate = async () => {
    if (!duplicateSource || !newRoleName.trim()) return
    setSaving(true)
    try {
      // 新ロール作成
      const { data: newRole, error: roleErr } = await supabase.from('roles').insert({
        name: newRoleName.trim(),
        description: newRoleDesc.trim() || `${duplicateSource.name}のコピー`,
        is_admin_role: duplicateSource.is_admin_role,
      }).select().single()
      if (roleErr) throw roleErr

      // 権限をコピー
      const { data: perms } = await supabase.from('role_field_permissions').select('field_id, permission').eq('role_id', duplicateSource.id)
      if (perms && perms.length > 0) {
        await supabase.from('role_field_permissions').insert(
          perms.map(p => ({ role_id: newRole.id, field_id: p.field_id, permission: p.permission }))
        )
      }

      setShowDuplicateModal(false)
      setDuplicateSource(null)
      setNewRoleName('')
      setNewRoleDesc('')
      router.push(`/dashboard/settings/roles/${newRole.id}`)
    } catch (e: any) {
      alert('複製に失敗しました: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (roleId: number) => {
    try {
      const { error } = await supabase.from('roles').delete().eq('id', roleId)
      if (error) throw error
      setDeleteConfirm(null)
      loadRoles()
    } catch (e: any) {
      alert('削除に失敗しました: ' + e.message)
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
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.3rem' }}>設定 / ロール管理</div>
            <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333', margin: 0 }}>ロール一覧</h1>
            <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginTop: '0.4rem' }}>ロールごとにフィールドの閲覧・編集権限を管理します</div>
          </div>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {readOnly && (
              <span style={{ fontSize: '1.3rem', color: '#1d4ed8', fontWeight: 600, background: '#dbeafe', padding: '0.6rem 1.2rem', borderRadius: '0.8rem' }}>👁️ 閲覧のみ（編集権限がありません）</span>
            )}
            <Link href="/dashboard/settings/roles/assign"
              style={{ padding: '1.2rem 2.5rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.5rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.6rem', boxShadow: '0 4px 12px rgba(16,185,129,0.3)' }}>
              👥 ロール割り当て管理
            </Link>
            {!readOnly && isSuperAdmin && (
              <button onClick={() => setShowCreateModal(true)}
                style={{ padding: '1.2rem 2.5rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 12px rgba(102,126,234,0.3)' }}>
                ＋ 新規ロール作成
              </button>
            )}
            <Link href="/dashboard/settings"
              style={{ padding: '1.2rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
              ← 戻る
            </Link>
          </div>
        </div>

        {/* ロールカード一覧 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '2rem' }}>
          {roles.map(role => (
            <div key={role.id} style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              {/* カードヘッダー */}
              <div style={{ background: getRoleColor(role), padding: '1.8rem 2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: '2rem', fontWeight: 900, color: 'white', marginBottom: '0.4rem' }}>{role.name}</div>
                    {role.description && (
                      <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.8)' }}>{role.description}</div>
                    )}
                  </div>
                  <span style={{ padding: '0.4rem 1rem', background: 'rgba(255,255,255,0.2)', color: 'white', borderRadius: '2rem', fontSize: '1.2rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {role.is_admin_role ? '🔑 管理者ロール' : '👤 従業員ロール'}
                  </span>
                </div>
              </div>

              {/* カードボディ */}
              <div style={{ padding: '1.8rem 2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1.8rem' }}>
                  <span style={{ fontSize: '1.4rem', color: '#6b7280' }}>👥 割り当て済み従業員:</span>
                  <span style={{ fontSize: '1.6rem', fontWeight: 700, color: '#374151' }}>{role._employee_count}名</span>
                </div>

                <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
                  {/* 全権管理者のみ権限設定・複製・削除が可能。管理者はすべて編集不可 */}
                  {isSuperAdmin && role.name !== '全権管理者' ? (
                    <>
                      <button onClick={() => router.push(`/dashboard/settings/roles/${role.id}`)}
                        style={{ flex: 1, padding: '0.9rem 1.2rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 700, cursor: 'pointer', minWidth: '100px' }}>
                        {readOnly ? '👁️ 権限を見る' : '✏️ 権限設定'}
                      </button>
                      {!readOnly && (
                        <button onClick={() => { setDuplicateSource(role); setNewRoleName(role.name + ' のコピー'); setNewRoleDesc(role.description || ''); setShowDuplicateModal(true) }}
                          style={{ padding: '0.9rem 1.2rem', background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 700, cursor: 'pointer' }}>
                          📋 複製
                        </button>
                      )}
                      {!readOnly && (deleteConfirm === role.id ? (
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button onClick={() => handleDelete(role.id)}
                            style={{ padding: '0.9rem 1rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 700, cursor: 'pointer' }}>
                            確認削除
                          </button>
                          <button onClick={() => setDeleteConfirm(null)}
                            style={{ padding: '0.9rem 1rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.3rem', cursor: 'pointer' }}>
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button onClick={() => setDeleteConfirm(role.id)}
                          style={{ padding: '0.9rem 1.2rem', background: '#fee2e2', color: '#b91c1c', border: 'none', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 700, cursor: 'pointer' }}>
                          🗑️
                        </button>
                      ))}
                    </>
                  ) : (
                    <div style={{ flex: 1, padding: '0.9rem 1.2rem', background: '#f3f4f6', color: '#9ca3af', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 700, textAlign: 'center', minWidth: '100px' }}>
                      🔒 編集不可
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {roles.length === 0 && (
          <div style={{ background: 'white', borderRadius: '2rem', padding: '5rem', textAlign: 'center', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '4rem', marginBottom: '1.5rem' }}>🎭</div>
            <div style={{ fontSize: '1.8rem', color: '#666', marginBottom: '2rem' }}>ロールがありません</div>
            <button onClick={() => setShowCreateModal(true)}
              style={{ padding: '1.2rem 3rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>
              最初のロールを作成する
            </button>
          </div>
        )}
      </div>

      {/* 新規作成モーダル */}
      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', width: '500px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <h2 style={{ fontSize: '2.2rem', fontWeight: 900, color: '#333', marginBottom: '2rem' }}>新規ロール作成</h2>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#374151', marginBottom: '0.6rem' }}>ロール名 *</label>
              <input value={newRoleName} onChange={e => setNewRoleName(e.target.value)} placeholder="例: HR管理者"
                style={{ width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#374151', marginBottom: '0.6rem' }}>説明</label>
              <input value={newRoleDesc} onChange={e => setNewRoleDesc(e.target.value)} placeholder="このロールの説明"
                style={{ width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div style={{ marginBottom: '2rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={newRoleIsAdmin} onChange={e => setNewRoleIsAdmin(e.target.checked)}
                  style={{ width: '20px', height: '20px', cursor: 'pointer' }} />
                <span style={{ fontSize: '1.4rem', color: '#374151' }}>管理者ロール（管理画面にアクセス可能）</span>
              </label>
            </div>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button onClick={() => { setShowCreateModal(false); setNewRoleName(''); setNewRoleDesc(''); setNewRoleIsAdmin(false) }}
                style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>
                キャンセル
              </button>
              <button onClick={handleCreate} disabled={saving || !newRoleName.trim()}
                style={{ padding: '1rem 2.5rem', background: !newRoleName.trim() ? '#9ca3af' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 700, cursor: !newRoleName.trim() ? 'not-allowed' : 'pointer' }}>
                {saving ? '作成中...' : '✅ 作成して権限設定へ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 複製モーダル */}
      {showDuplicateModal && duplicateSource && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', width: '500px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <h2 style={{ fontSize: '2.2rem', fontWeight: 900, color: '#333', marginBottom: '0.5rem' }}>ロールを複製</h2>
            <p style={{ fontSize: '1.4rem', color: '#6b7280', marginBottom: '2rem' }}>「{duplicateSource.name}」の権限設定をコピーします</p>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#374151', marginBottom: '0.6rem' }}>新しいロール名 *</label>
              <input value={newRoleName} onChange={e => setNewRoleName(e.target.value)}
                style={{ width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem', border: '2px solid #667eea', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div style={{ marginBottom: '2rem' }}>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#374151', marginBottom: '0.6rem' }}>説明</label>
              <input value={newRoleDesc} onChange={e => setNewRoleDesc(e.target.value)}
                style={{ width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button onClick={() => { setShowDuplicateModal(false); setDuplicateSource(null); setNewRoleName(''); setNewRoleDesc('') }}
                style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>
                キャンセル
              </button>
              <button onClick={handleDuplicate} disabled={saving || !newRoleName.trim()}
                style={{ padding: '1rem 2.5rem', background: !newRoleName.trim() ? '#9ca3af' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 700, cursor: !newRoleName.trim() ? 'not-allowed' : 'pointer' }}>
                {saving ? '複製中...' : '📋 複製して権限設定へ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
