-- 従業員閲覧権限カラム追加
-- form_fields テーブルに employee_permission カラムを追加する
-- 値: 'hidden'（閲覧不可）, 'view'（閲覧のみ）, 'edit'（編集可能）

ALTER TABLE form_fields
  ADD COLUMN IF NOT EXISTS employee_permission TEXT NOT NULL DEFAULT 'hidden'
    CHECK (employee_permission IN ('hidden', 'view', 'edit'));

-- 既存データを移行: employee_editable=true なら 'edit'、false なら 'hidden'
UPDATE form_fields
  SET employee_permission = CASE
    WHEN employee_editable = true THEN 'edit'
    ELSE 'hidden'
  END;
