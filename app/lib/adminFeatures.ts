// 管理画面の機能リスト（ロール別権限設定用）

export type AdminPermission = 'edit' | 'view' | 'hidden'

export interface AdminFeature {
  key: string
  label: string
  icon: string
  href: string
  description: string
}

export const ADMIN_FEATURES: AdminFeature[] = [
  { key: 'dashboard',      label: 'ダッシュボード',  icon: '🏠', href: '/dashboard',             description: 'ホーム・概要サマリー' },
  { key: 'employees',      label: '従業員管理',       icon: '👥', href: '/dashboard/employees',   description: '従業員の閲覧・追加・編集・削除' },
  { key: 'invitations',    label: '招待管理',         icon: '📨', href: '/dashboard/invitations', description: '従業員招待リンクの発行・管理' },
  { key: 'documents',      label: '書類管理',         icon: '📄', href: '/dashboard/documents',   description: '書類のアップロード・テンプレート・合意依頼' },
  { key: 'workflow',       label: 'ワークフロー',     icon: '📋', href: '/dashboard/workflow',    description: '申請の承認・差し戻し' },
  { key: 'mynumber',       label: 'マイナンバー',     icon: '🔒', href: '/dashboard/mynumber',    description: 'マイナンバーの管理・収集' },
  { key: 'settings',       label: '設定',             icon: '⚙️', href: '/dashboard/settings',    description: 'システム設定・フォームフィールド管理' },
  { key: 'settings_roles', label: 'ロール管理',       icon: '🎭', href: '/dashboard/settings/roles', description: 'ロールの作成・権限設定・割り当て（全権管理者推奨）' },
]

export const PERM_OPTIONS: { value: AdminPermission; label: string; icon: string; bg: string; border: string; color: string }[] = [
  { value: 'hidden', label: '閲覧不可', icon: '🔒', bg: '#fee2e2', border: '#ef4444', color: '#b91c1c' },
  { value: 'view',   label: '閲覧のみ', icon: '👁️', bg: '#dbeafe', border: '#3b82f6', color: '#1d4ed8' },
  { value: 'edit',   label: '編集可',   icon: '✏️', bg: '#d1fae5', border: '#10b981', color: '#065f46' },
]

/**
 * ロールのadmin_permissionsからfeatureKeyの権限を取得
 * - JSONに存在すればその値
 * - 存在しない場合: is_admin_role=trueなら 'edit'、そうでなければ 'hidden'
 */
export function getAdminPermission(
  adminPermissions: Record<string, string>,
  featureKey: string,
  isAdminRole: boolean,
): AdminPermission {
  if (featureKey in adminPermissions) {
    return adminPermissions[featureKey] as AdminPermission
  }
  return isAdminRole ? 'edit' : 'hidden'
}
