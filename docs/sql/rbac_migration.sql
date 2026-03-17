-- ============================================================
-- RBAC (Role-Based Access Control) マイグレーション
-- ============================================================

-- ロール定義テーブル
CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  is_admin_role BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ロール×フィールドの権限マトリクス
CREATE TABLE IF NOT EXISTS role_field_permissions (
  id SERIAL PRIMARY KEY,
  role_id INTEGER REFERENCES roles(id) ON DELETE CASCADE,
  field_id INTEGER REFERENCES form_fields(id) ON DELETE CASCADE,
  permission TEXT NOT NULL DEFAULT 'hidden' CHECK (permission IN ('hidden', 'view', 'edit')),
  UNIQUE(role_id, field_id)
);

-- employeesテーブルにrole_idカラム追加
ALTER TABLE employees ADD COLUMN IF NOT EXISTS role_id INTEGER REFERENCES roles(id);

-- デフォルトロールの初期データ
INSERT INTO roles (name, description, is_admin_role) VALUES
  ('スーパー管理者', '全機能・全データにアクセス可能', true),
  ('一般社員', '基本的な自分の情報のみ閲覧・編集', false)
ON CONFLICT DO NOTHING;

-- RLS設定
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins_all_roles" ON roles
  FOR ALL USING (auth_is_admin());

CREATE POLICY "authenticated_read_roles" ON roles
  FOR SELECT USING (auth.uid() IS NOT NULL);

ALTER TABLE role_field_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins_all_role_field_permissions" ON role_field_permissions
  FOR ALL USING (auth_is_admin());

CREATE POLICY "authenticated_read_role_field_permissions" ON role_field_permissions
  FOR SELECT USING (auth.uid() IS NOT NULL);
