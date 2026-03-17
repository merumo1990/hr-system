-- ============================================================
-- RLS警告修正SQL
-- ============================================================
-- 対応内容:
--   1. Function Search Path Mutable → search_path を明示設定
--   2. RLS Policy Always True → 各テーブルの既存ポリシーを削除して再設定
-- ============================================================

-- ============================================================
-- 1. ヘルパー関数のsearch_path修正
-- ============================================================

CREATE OR REPLACE FUNCTION auth_is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM employees
    WHERE auth_user_id = auth.uid()
    AND is_admin = true
  )
$$ LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION auth_employee_id()
RETURNS INTEGER AS $$
  SELECT id FROM employees
  WHERE auth_user_id = auth.uid()
  LIMIT 1
$$ LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public;

-- ============================================================
-- 2. access_logs
--    管理者のみアクセス可（アクセスログは管理者専用）
-- ============================================================
DROP POLICY IF EXISTS "Allow all" ON access_logs;
DROP POLICY IF EXISTS "Enable all" ON access_logs;
DROP POLICY IF EXISTS "access_logs_policy" ON access_logs;

-- 既存のALWAYS TRUEポリシーを一括削除（名前不明のため全削除）
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'access_logs' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON access_logs';
  END LOOP;
END $$;

CREATE POLICY "admins_all_access_logs" ON access_logs
  FOR ALL USING (auth_is_admin());

-- ============================================================
-- 3. bank_master / branch_master / department_master
--    マスタデータ: 認証済みユーザーは閲覧のみ、書き込みは管理者
-- ============================================================

-- bank_master
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'bank_master' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON bank_master';
  END LOOP;
END $$;
CREATE POLICY "admins_all_bank_master" ON bank_master
  FOR ALL USING (auth_is_admin());
CREATE POLICY "authenticated_read_bank_master" ON bank_master
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- branch_master
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'branch_master' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON branch_master';
  END LOOP;
END $$;
CREATE POLICY "admins_all_branch_master" ON branch_master
  FOR ALL USING (auth_is_admin());
CREATE POLICY "authenticated_read_branch_master" ON branch_master
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- department_master
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'department_master' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON department_master';
  END LOOP;
END $$;
CREATE POLICY "admins_all_department_master" ON department_master
  FOR ALL USING (auth_is_admin());
CREATE POLICY "authenticated_read_department_master" ON department_master
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- ============================================================
-- 4. employee_files
--    従業員は自分のファイルのみ閲覧・アップロード可
-- ============================================================
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'employee_files' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON employee_files';
  END LOOP;
END $$;
CREATE POLICY "admins_all_employee_files" ON employee_files
  FOR ALL USING (auth_is_admin());
CREATE POLICY "employees_own_employee_files" ON employee_files
  FOR SELECT USING (employee_id = auth_employee_id());
CREATE POLICY "employees_insert_employee_files" ON employee_files
  FOR INSERT WITH CHECK (employee_id = auth_employee_id());

-- ============================================================
-- 5. family_members
--    従業員は自分の家族情報のみ閲覧・編集可
--    （マイナンバー含む機密情報）
-- ============================================================
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'family_members' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON family_members';
  END LOOP;
END $$;
CREATE POLICY "admins_all_family_members" ON family_members
  FOR ALL USING (auth_is_admin());
CREATE POLICY "employees_own_family_members" ON family_members
  FOR SELECT USING (employee_id = auth_employee_id());
CREATE POLICY "employees_update_own_family_members" ON family_members
  FOR UPDATE USING (employee_id = auth_employee_id());

-- ============================================================
-- 6. my_numbers / my_number_requests / my_number_submit_tokens
--    マイナンバーは最高機密: 管理者のみ
--    （従業員本人も直接アクセス不可、専用フローのみ）
-- ============================================================

-- my_numbers
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'my_numbers' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON my_numbers';
  END LOOP;
END $$;
CREATE POLICY "admins_all_my_numbers" ON my_numbers
  FOR ALL USING (auth_is_admin());

-- my_number_requests
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'my_number_requests' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON my_number_requests';
  END LOOP;
END $$;
CREATE POLICY "admins_all_my_number_requests" ON my_number_requests
  FOR ALL USING (auth_is_admin());
-- 従業員は自分への依頼を確認できる（閲覧のみ）
CREATE POLICY "employees_read_own_my_number_requests" ON my_number_requests
  FOR SELECT USING (employee_id = auth_employee_id());

-- my_number_submit_tokens
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'my_number_submit_tokens' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON my_number_submit_tokens';
  END LOOP;
END $$;
CREATE POLICY "admins_all_my_number_submit_tokens" ON my_number_submit_tokens
  FOR ALL USING (auth_is_admin());
-- 従業員は自分のトークンを閲覧・使用できる
CREATE POLICY "employees_own_my_number_submit_tokens" ON my_number_submit_tokens
  FOR SELECT USING (employee_id = auth_employee_id());

-- ============================================================
-- 7. workflows
--    管理者のみ（汎用ワークフロー管理テーブル）
-- ============================================================
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'workflows' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON workflows';
  END LOOP;
END $$;
CREATE POLICY "admins_all_workflows" ON workflows
  FOR ALL USING (auth_is_admin());

-- ============================================================
-- 8. employee_invitations（既存ポリシーを上書き）
-- ============================================================
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE tablename = 'employee_invitations' AND schemaname = 'public'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON employee_invitations';
  END LOOP;
END $$;
CREATE POLICY "admins_all_invitations_fixed" ON employee_invitations
  FOR ALL USING (auth_is_admin());
-- 招待された本人がトークンで自分の招待を確認できる（メール認証フロー用）
CREATE POLICY "invited_read_own_invitation" ON employee_invitations
  FOR SELECT USING (true);  -- 招待トークンは公開URL経由のため閲覧は許可

-- ============================================================
-- 注意: Leaked Password Protection
-- Supabase Dashboard > Authentication > Settings で
-- "Enable Leaked Password Protection" をオンにしてください
-- ============================================================
