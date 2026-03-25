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
  { key: 'e_gov',          label: '電子申請',         icon: '📮', href: '/dashboard/e-gov',       description: 'e-Gov電子申請用CSVの作成（社会保険・雇用保険）' },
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
 * - admin_permissions が null（未設定）→ is_admin_role=trueなら 'edit'（全権管理者等）
 * - admin_permissions が object（明示設定済み）→ キーが存在すればその値、なければ 'hidden'
 */
export function getAdminPermission(
  adminPermissions: Record<string, string> | null | undefined,
  featureKey: string,
  isAdminRole: boolean,
): AdminPermission {
  // admin_permissionsが明示設定されている場合
  if (adminPermissions != null) {
    if (featureKey in adminPermissions) {
      return adminPermissions[featureKey] as AdminPermission
    }
    // 設定オブジェクトはあるがこのキーは未設定 → 管理者ロールなら'edit'（新機能追加時の後方互換）、それ以外は'hidden'
    return isAdminRole ? 'edit' : 'hidden'
  }
  // admin_permissionsが未設定(null)の場合 → is_admin_roleで判断（後方互換・全権管理者用）
  return isAdminRole ? 'edit' : 'hidden'
}
