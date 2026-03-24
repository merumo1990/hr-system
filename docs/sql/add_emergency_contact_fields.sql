-- ============================================================
-- 緊急連絡先フィールドをform_fieldsに追加
-- カテゴリID=4（緊急連絡先）に登録する
-- employee_custom_dataのキーと一致させる
-- ============================================================

INSERT INTO form_fields (
  field_name, field_label, field_type, category_id,
  is_active, required, employee_permission, employee_editable, order_index
) VALUES
  ('emergency_last_name',   '緊急連絡先 姓',       'text', 4, true, false, 'edit', true, 1),
  ('emergency_first_name',  '緊急連絡先 名',       'text', 4, true, false, 'edit', true, 2),
  ('emergency_relationship','続柄',                 'text', 4, true, false, 'edit', true, 3),
  ('emergency_phone',       '電話番号',             'tel',  4, true, false, 'edit', true, 4),
  ('emergency_postal_code', '郵便番号',             'text', 4, true, false, 'edit', true, 5),
  ('emergency_prefecture',  '都道府県',             'text', 4, true, false, 'edit', true, 6),
  ('emergency_city',        '市区町村',             'text', 4, true, false, 'edit', true, 7),
  ('emergency_street',      '番地',                 'text', 4, true, false, 'edit', true, 8),
  ('emergency_building',    '建物名・部屋番号',     'text', 4, true, false, 'edit', true, 9)
ON CONFLICT DO NOTHING;
