-- ============================================================
-- RLS (Row Level Security) 設定
-- HR System 全テーブル対象
-- ============================================================
-- 実行前に注意:
--   SupabaseのSQL Editorで全文を一度に実行してください。
--   サービスロールキー(service_role key)を使うAPI routeはRLSを
--   バイパスするため引き続き正常動作します。
-- ============================================================

-- ============================================================
-- ヘルパー関数
-- SECURITY DEFINER: employees テーブルのRLSをバイパスして実行
-- ============================================================

CREATE OR REPLACE FUNCTION auth_is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM employees
    WHERE auth_user_id = auth.uid()
    AND is_admin = true
  )
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION auth_employee_id()
RETURNS INTEGER AS $$
  SELECT id FROM employees
  WHERE auth_user_id = auth.uid()
  LIMIT 1
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- ============================================================
-- employees
-- ============================================================
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

-- 管理者: 全操作可
CREATE POLICY "admins_all_employees" ON employees
  FOR ALL USING (auth_is_admin());

-- 従業員: 自分のレコードのみ閲覧
CREATE POLICY "employees_read_own_employee" ON employees
  FOR SELECT USING (auth_user_id = auth.uid());

-- ============================================================
-- employee_invitations
-- ============================================================
ALTER TABLE employee_invitations ENABLE ROW LEVEL SECURITY;

-- 管理者のみ
CREATE POLICY "admins_all_invitations" ON employee_invitations
  FOR ALL USING (auth_is_admin());

-- ============================================================
-- form_fields
-- ============================================================
ALTER TABLE form_fields ENABLE ROW LEVEL SECURITY;

-- 管理者: 全操作
CREATE POLICY "admins_all_form_fields" ON form_fields
  FOR ALL USING (auth_is_admin());

-- 認証済みユーザー: 閲覧のみ（従業員ポータル表示に必要）
CREATE POLICY "authenticated_read_form_fields" ON form_fields
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- ============================================================
-- form_categories
-- ============================================================
ALTER TABLE form_categories ENABLE ROW LEVEL SECURITY;

-- 管理者: 全操作
CREATE POLICY "admins_all_form_categories" ON form_categories
  FOR ALL USING (auth_is_admin());

-- 認証済みユーザー: 閲覧のみ
CREATE POLICY "authenticated_read_form_categories" ON form_categories
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- ============================================================
-- employee_custom_data
-- ============================================================
ALTER TABLE employee_custom_data ENABLE ROW LEVEL SECURITY;

-- 管理者: 全操作
CREATE POLICY "admins_all_custom_data" ON employee_custom_data
  FOR ALL USING (auth_is_admin());

-- 従業員: 自分のデータのみ読み書き
CREATE POLICY "employees_own_custom_data" ON employee_custom_data
  FOR ALL USING (employee_id = auth_employee_id());

-- ============================================================
-- employee_change_logs
-- ============================================================
ALTER TABLE employee_change_logs ENABLE ROW LEVEL SECURITY;

-- 管理者のみ
CREATE POLICY "admins_all_change_logs" ON employee_change_logs
  FOR ALL USING (auth_is_admin());

-- ============================================================
-- workflow_requests
-- ============================================================
ALTER TABLE workflow_requests ENABLE ROW LEVEL SECURITY;

-- 管理者: 全操作
CREATE POLICY "admins_all_workflow_requests" ON workflow_requests
  FOR ALL USING (auth_is_admin());

-- 従業員: 自分の申請のみ閲覧・新規作成
CREATE POLICY "employees_select_own_workflow" ON workflow_requests
  FOR SELECT USING (employee_id = auth_employee_id());

CREATE POLICY "employees_insert_own_workflow" ON workflow_requests
  FOR INSERT WITH CHECK (employee_id = auth_employee_id());

-- ============================================================
-- documents
-- ============================================================
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

-- 管理者: 全操作
CREATE POLICY "admins_all_documents" ON documents
  FOR ALL USING (auth_is_admin());

-- 従業員: 自分宛の書類を閲覧・署名（UPDATE）
CREATE POLICY "employees_read_own_documents" ON documents
  FOR SELECT USING (employee_id = auth_employee_id());

CREATE POLICY "employees_update_own_documents" ON documents
  FOR UPDATE USING (employee_id = auth_employee_id());

-- ============================================================
-- document_templates
-- ============================================================
ALTER TABLE document_templates ENABLE ROW LEVEL SECURITY;

-- 管理者のみ
CREATE POLICY "admins_all_document_templates" ON document_templates
  FOR ALL USING (auth_is_admin());

-- ============================================================
-- document_sets
-- ============================================================
ALTER TABLE document_sets ENABLE ROW LEVEL SECURITY;

-- 管理者のみ
CREATE POLICY "admins_all_document_sets" ON document_sets
  FOR ALL USING (auth_is_admin());

-- ============================================================
-- document_set_templates
-- ============================================================
ALTER TABLE document_set_templates ENABLE ROW LEVEL SECURITY;

-- 管理者のみ
CREATE POLICY "admins_all_document_set_templates" ON document_set_templates
  FOR ALL USING (auth_is_admin());

-- ============================================================
-- offices
-- ============================================================
ALTER TABLE offices ENABLE ROW LEVEL SECURITY;

-- 管理者: 全操作
CREATE POLICY "admins_all_offices" ON offices
  FOR ALL USING (auth_is_admin());

-- 認証済みユーザー: 閲覧のみ
CREATE POLICY "authenticated_read_offices" ON offices
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- ============================================================
-- company_info
-- ============================================================
ALTER TABLE company_info ENABLE ROW LEVEL SECURITY;

-- 管理者: 全操作
CREATE POLICY "admins_all_company_info" ON company_info
  FOR ALL USING (auth_is_admin());

-- 認証済みユーザー: 閲覧のみ
CREATE POLICY "authenticated_read_company_info" ON company_info
  FOR SELECT USING (auth.uid() IS NOT NULL);
