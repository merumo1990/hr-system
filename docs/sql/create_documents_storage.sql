-- ============================================================
-- Storage bucket: documents（書類ファイル保存用）
-- ============================================================
-- Supabase SQL Editor で実行してください
-- ============================================================

-- 1. バケット作成（既に存在する場合はスキップ）
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

-- 2. 認証済みユーザー（管理者）がアップロード可能
CREATE POLICY "authenticated_insert_documents_storage"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'documents'
  AND auth.uid() IS NOT NULL
);

-- 3. 認証済みユーザーが閲覧可能
CREATE POLICY "authenticated_select_documents_storage"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'documents'
  AND auth.uid() IS NOT NULL
);

-- 4. 認証済みユーザーが削除可能（任意）
CREATE POLICY "authenticated_delete_documents_storage"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'documents'
  AND auth.uid() IS NOT NULL
);
