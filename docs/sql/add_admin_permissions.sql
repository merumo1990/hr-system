-- ============================================================
-- rolesテーブルに admin_permissions JSONB カラムを追加
-- 管理者画面の各機能に対する権限（edit/view/hidden）を管理する
-- ============================================================

ALTER TABLE roles ADD COLUMN IF NOT EXISTS admin_permissions JSONB DEFAULT '{}';

-- 全権管理者: 全機能が編集可
UPDATE roles SET admin_permissions = '{
  "dashboard": "edit",
  "employees": "edit",
  "invitations": "edit",
  "documents": "edit",
  "workflow": "edit",
  "mynumber": "edit",
  "settings": "edit",
  "settings_roles": "edit"
}'::jsonb WHERE name = '全権管理者';

-- 管理者: ロール設定以外は編集可
UPDATE roles SET admin_permissions = '{
  "dashboard": "edit",
  "employees": "edit",
  "invitations": "edit",
  "documents": "edit",
  "workflow": "edit",
  "mynumber": "edit",
  "settings": "edit",
  "settings_roles": "hidden"
}'::jsonb WHERE name = '管理者';

-- 従業員ロール: 管理画面には入れない（is_admin_role=falseのため）
-- admin_permissions は参照されないのでデフォルトのまま
