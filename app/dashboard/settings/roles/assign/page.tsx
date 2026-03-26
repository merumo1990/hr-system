'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'
import { useAdminContext } from '@/app/dashboard/layout'

interface Role {
  id: number
  name: string
  is_admin_role: boolean
}

interface Employee {
  id: number
  name: string
  department: string | null
  employee_id: string | null
  role_id: number | null
}

type SortKey = 'name' | 'department' | 'role'

export default function RoleAssignPage() {
  const router = useRouter()
  const { getPermission, roleName, isAdminRole } = useAdminContext()
  const myPerm = getPermission('settings_roles')
  const readOnly = myPerm === 'view'
  const isSuperAdmin = roleName === '全権管理者'

  // 管理者ロールは settings_roles が hidden でもアクセス可能
  useEffect(() => {
    if (myPerm === 'hidden' && !isAdminRole) router.push('/dashboard/settings')
  }, [myPerm, isAdminRole])

  const [roles, setRoles] = useState<Role[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [pendingChanges, setPendingChanges] = useState<Record<number, number | null>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [filterRole, setFilterRole] = useState<string>('all')
  const [sortKey, setSortKey] = useState<SortKey>('name')

  useEffect(() => {
    Promise.all([
      supabase.from('roles').select('id, name, is_admin_role').order('is_admin_role', { ascending: false }).order('name'),
      supabase.from('employees').select('id, name, department, employee_id, role_id').order('name'),
    ]).then(([rolesRes, empRes]) => {
      setRoles(rolesRes.data || [])
      setEmployees(empRes.data || [])
      setLoading(false)
    })
  }, [])

  const getRoleForEmployee = (emp: Employee): number | null => {
    return emp.id in pendingChanges ? pendingChanges[emp.id] : emp.role_id
  }

  const isSuperAdminRole = (roleId: number | null) => {
    if (roleId === null) return false
    return roles.find(r => r.id === roleId)?.name === '全権管理者'
  }

  const handleRoleChange = (empId: number, newRoleId: number | null) => {
    const emp = employees.find(e => e.id === empId)
    if (!emp) return
    // 全権管理者以外は全権管理者ロールの付与・剥奪を禁止
    if (!isSuperAdmin) {
      if (isSuperAdminRole(emp.role_id) || isSuperAdminRole(newRoleId)) return
    }
    if (newRoleId === emp.role_id) {
      setPendingChanges(prev => {
        const next = { ...prev }
        delete next[empId]
        return next
      })
    } else {
      setPendingChanges(prev => ({ ...prev, [empId]: newRoleId }))
    }
  }

  const dirtyCount = Object.keys(pendingChanges).length

  const handleSaveAll = async () => {
    if (dirtyCount === 0) return
    setSaving(true)
    try {
      const entries = Object.entries(pendingChanges)
      for (const [empId, roleId] of entries) {
        const { error } = await supabase.from('employees')
          .update({ role_id: roleId })
          .eq('id', parseInt(empId))
        if (error) throw error
      }
      // ローカル状態を反映
      setEmployees(prev => prev.map(e => {
        if (e.id in pendingChanges) return { ...e, role_id: pendingChanges[e.id] }
        return e
      }))
      setPendingChanges({})
    } catch (e: any) {
      alert('保存に失敗しました: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDiscardAll = () => {
    setPendingChanges({})
  }

  const filteredEmployees = useMemo(() => {
    let list = employees.filter(emp => {
      const q = search.toLowerCase()
      const matchSearch = !q || emp.name.toLowerCase().includes(q) || (emp.department || '').toLowerCase().includes(q) || (emp.employee_id || '').includes(q)
      if (!matchSearch) return false
      if (filterRole === 'all') return true
      if (filterRole === 'none') return getRoleForEmployee(emp) === null
      return getRoleForEmployee(emp) === parseInt(filterRole)
    })
    list = [...list].sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name, 'ja')
      if (sortKey === 'department') return (a.department || '').localeCompare(b.department || '', 'ja')
      if (sortKey === 'role') {
        const ra = getRoleForEmployee(a) ?? -1
        const rb = getRoleForEmployee(b) ?? -1
        return ra - rb
      }
      return 0
    })
    return list
  }, [employees, search, filterRole, sortKey, pendingChanges])

  const getRoleLabel = (roleId: number | null): { label: string; color: string; bg: string } => {
    if (roleId === null) return { label: '未設定', color: '#9ca3af', bg: '#f3f4f6' }
    const role = roles.find(r => r.id === roleId)
    if (!role) return { label: '不明', color: '#9ca3af', bg: '#f3f4f6' }
    if (role.name === '全権管理者') return { label: role.name, color: '#b91c1c', bg: '#fee2e2' }
    if (role.name === '管理者') return { label: role.name, color: '#1d4ed8', bg: '#dbeafe' }
    if (role.is_admin_role) return { label: role.name, color: '#b45309', bg: '#fef3c7' }
    return { label: role.name, color: '#065f46', bg: '#d1fae5' }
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
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.3rem' }}>設定 / ロール管理 / ロール割り当て</div>
              <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333', margin: 0 }}>ロール割り当て管理</h1>
              <div style={{ fontSize: '1.3rem', color: '#9ca3af', marginTop: '0.4rem' }}>
                従業員{employees.length}名 ／ ロール設定済み{employees.filter(e => getRoleForEmployee(e) !== null).length}名
              </div>
            </div>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {dirtyCount > 0 && (
                <>
                  <span style={{ fontSize: '1.3rem', color: '#f59e0b', fontWeight: 600 }}>● {dirtyCount}件 未保存の変更</span>
                  <button onClick={handleDiscardAll}
                    style={{ padding: '1rem 1.8rem', background: '#e5e7eb', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>
                    ✕ 取り消し
                  </button>
                  <button onClick={handleSaveAll} disabled={saving}
                    style={{ padding: '1rem 2.5rem', background: saving ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer', boxShadow: '0 4px 12px rgba(16,185,129,0.3)' }}>
                    {saving ? '保存中...' : '✅ 一括保存'}
                  </button>
                </>
              )}
              <Link href="/dashboard/settings/roles"
                style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                ← 戻る
              </Link>
            </div>
          </div>
        </div>

        {/* フィルター・検索バー */}
        <div style={{ background: 'white', padding: '1.5rem 2rem', borderRadius: '1.5rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', gap: '1.2rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="🔍 名前・部署・社員番号で検索"
            style={{ flex: 1, minWidth: '200px', padding: '0.8rem 1.2rem', fontSize: '1.4rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', color: '#333' }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '1.3rem', color: '#6b7280', whiteSpace: 'nowrap' }}>ロールで絞り込み:</span>
            <select value={filterRole} onChange={e => setFilterRole(e.target.value)}
              style={{ padding: '0.8rem 1rem', fontSize: '1.4rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', color: '#333', background: 'white' }}>
              <option value="all">すべて</option>
              <option value="none">未設定のみ</option>
              {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '1.3rem', color: '#6b7280', whiteSpace: 'nowrap' }}>並び順:</span>
            <select value={sortKey} onChange={e => setSortKey(e.target.value as SortKey)}
              style={{ padding: '0.8rem 1rem', fontSize: '1.4rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', color: '#333', background: 'white' }}>
              <option value="name">名前順</option>
              <option value="department">部署順</option>
              <option value="role">ロール順</option>
            </select>
          </div>
          <div style={{ fontSize: '1.3rem', color: '#9ca3af', whiteSpace: 'nowrap' }}>{filteredEmployees.length}名表示</div>
        </div>

        {/* 従業員テーブル */}
        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                <th style={{ padding: '1.3rem 2rem', textAlign: 'left', fontSize: '1.4rem', color: 'white', fontWeight: 700 }}>従業員名</th>
                <th style={{ padding: '1.3rem 1.5rem', textAlign: 'left', fontSize: '1.4rem', color: 'white', fontWeight: 700 }}>部署</th>
                <th style={{ padding: '1.3rem 1.5rem', textAlign: 'left', fontSize: '1.4rem', color: 'white', fontWeight: 700 }}>社員番号</th>
                <th style={{ padding: '1.3rem 2rem', textAlign: 'left', fontSize: '1.4rem', color: 'white', fontWeight: 700, width: '280px' }}>ロール割り当て</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((emp, idx) => {
                const currentRoleId = getRoleForEmployee(emp)
                const isDirty = emp.id in pendingChanges
                const badge = getRoleLabel(currentRoleId)
                return (
                  <tr key={emp.id} style={{ borderBottom: '1px solid #f3f4f6', background: isDirty ? '#fffbeb' : (idx % 2 === 0 ? 'white' : '#fafafa') }}>
                    <td style={{ padding: '1.3rem 2rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ width: '3.6rem', height: '3.6rem', borderRadius: '50%', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '1.4rem', fontWeight: 700, flexShrink: 0 }}>
                          {emp.name.charAt(0)}
                        </div>
                        <span style={{ fontSize: '1.5rem', fontWeight: 600, color: '#1f2937' }}>{emp.name}</span>
                        {isDirty && <span style={{ fontSize: '1.1rem', color: '#f59e0b', fontWeight: 700 }}>●変更中</span>}
                      </div>
                    </td>
                    <td style={{ padding: '1.3rem 1.5rem', fontSize: '1.4rem', color: '#6b7280' }}>{emp.department || '-'}</td>
                    <td style={{ padding: '1.3rem 1.5rem', fontSize: '1.3rem', color: '#9ca3af', fontFamily: 'monospace' }}>{emp.employee_id || '-'}</td>
                    <td style={{ padding: '1rem 2rem' }}>
                      {/* 全権管理者行は全権管理者本人のみ操作可能 */}
                      {!isSuperAdmin && isSuperAdminRole(currentRoleId) ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div style={{ flex: 1, padding: '0.7rem 1rem', fontSize: '1.4rem', background: '#f3f4f6', color: '#9ca3af', borderRadius: '0.8rem', border: '2px solid #e5e7eb' }}>
                            🔒 変更不可（全権管理者）
                          </div>
                          <span style={{ padding: '0.4rem 0.8rem', background: badge.bg, color: badge.color, borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            {badge.label}
                          </span>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <select
                            value={currentRoleId ?? ''}
                            onChange={e => !readOnly && handleRoleChange(emp.id, e.target.value === '' ? null : parseInt(e.target.value))}
                            disabled={readOnly}
                            style={{ flex: 1, padding: '0.7rem 1rem', fontSize: '1.4rem', border: `2px solid ${isDirty ? '#f59e0b' : '#e5e7eb'}`, borderRadius: '0.8rem', outline: 'none', color: '#333', background: isDirty ? '#fffbeb' : 'white', cursor: 'pointer' }}
                          >
                            <option value="">未設定</option>
                            {/* 全権管理者以外は全権管理者ロールを選択肢から除外 */}
                            {roles.filter(r => r.is_admin_role && (isSuperAdmin || r.name !== '全権管理者')).length > 0 && (
                              <optgroup label="管理者ロール">
                                {roles.filter(r => r.is_admin_role && (isSuperAdmin || r.name !== '全権管理者')).map(r => (
                                  <option key={r.id} value={r.id}>{r.name}</option>
                                ))}
                              </optgroup>
                            )}
                            {roles.filter(r => !r.is_admin_role).length > 0 && (
                              <optgroup label="従業員ロール">
                                {roles.filter(r => !r.is_admin_role).map(r => (
                                  <option key={r.id} value={r.id}>{r.name}</option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                          <span style={{ padding: '0.4rem 0.8rem', background: badge.bg, color: badge.color, borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            {badge.label}
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
              {filteredEmployees.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: '4rem', textAlign: 'center', color: '#9ca3af', fontSize: '1.5rem' }}>
                    該当する従業員が見つかりません
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 下部保存バー */}
        {dirtyCount > 0 && (
          <div style={{ position: 'sticky', bottom: '2rem', marginTop: '2rem', background: 'white', borderRadius: '1.5rem', padding: '1.5rem 2.5rem', boxShadow: '0 8px 30px rgba(0,0,0,0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '2px solid #fbbf24' }}>
            <span style={{ fontSize: '1.5rem', color: '#92400e', fontWeight: 700 }}>⚠️ {dirtyCount}名分の変更が未保存です</span>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={handleDiscardAll}
                style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>
                ✕ 取り消し
              </button>
              <button onClick={handleSaveAll} disabled={saving}
                style={{ padding: '1rem 3rem', background: saving ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer' }}>
                {saving ? '保存中...' : '✅ 一括保存'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
