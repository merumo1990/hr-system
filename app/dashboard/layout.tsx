'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { AdminPermission, getAdminPermission } from '@/app/lib/adminFeatures'

export interface AdminContextType {
  adminPermissions: Record<string, string> | null
  roleName: string
  isAdminRole: boolean
  getPermission: (key: string) => AdminPermission
}

export const AdminContext = createContext<AdminContextType>({
  adminPermissions: {},
  roleName: '',
  isAdminRole: false,
  getPermission: () => 'edit',
})

export function useAdminContext() {
  return useContext(AdminContext)
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [ctx, setCtx] = useState<AdminContextType | null>(null)

  useEffect(() => {
    async function checkAuth() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data: emp } = await supabase
        .from('employees')
        .select('is_admin, role_id, roles(name, is_admin_role, admin_permissions)')
        .eq('auth_user_id', user.id)
        .single()

      if (!emp) { router.push('/login'); return }

      const role = (emp as any).roles as {
        name: string
        is_admin_role: boolean
        admin_permissions: Record<string, string> | null
      } | null

      // 管理者画面アクセス判定:
      //   1. role.is_admin_role = true → OK
      //   2. role未設定 & is_admin = true → 後方互換として許可（全権限付与）
      const hasAdminRole = role?.is_admin_role === true
      const legacyAdmin = !role && (emp as any).is_admin === true

      if (!hasAdminRole && !legacyAdmin) {
        router.push('/employee/dashboard')
        return
      }

      // admin_permissionsはnullのままgetAdminPermissionに渡す（nullと{}で挙動が変わる）
      const adminPermissions = role?.admin_permissions ?? null
      const isAdminRole = hasAdminRole

      const getPermission = (key: string): AdminPermission =>
        getAdminPermission(adminPermissions, key, isAdminRole || legacyAdmin)

      setCtx({
        adminPermissions,
        roleName: role?.name ?? '',
        isAdminRole,
        getPermission,
      })
    }
    checkAuth()
  }, [])

  if (!ctx) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: '#f5f7fa' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⏳</div>
          <div style={{ fontSize: '1.6rem', color: '#666' }}>認証確認中...</div>
        </div>
      </div>
    )
  }

  return (
    <AdminContext.Provider value={ctx}>
      {children}
    </AdminContext.Provider>
  )
}
