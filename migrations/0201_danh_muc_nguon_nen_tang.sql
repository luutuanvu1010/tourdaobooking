-- Migration 0201 — Nền tảng là nguồn duy nhất của danh mục dịch vụ (ADR-0242 Đ1.3, Đ2.3; chủ duyệt 2026-12-07). Một lần, chỉ dữ liệu: không DROP, không ALTER, cột giữ nguyên
-- (catalog_override.prices_json / base_json gỡ ở lần phát hành sau — expand–contract).
--   0. MỘT dòng nhật ký `catalog_source_migrated` cho cả lần chuyển, ghi TRƯỚC khi đổi (để chép được giá Sheet cũ): mã «Không còn trong Sheet», giá Sheet cũ → giá mới của từng mã
--      có giá ghi đè (định dạng như money() của catalog/rules.ts), mã có tên hiển thị thành tên chính. staff_id NULL = hệ thống (khuôn 0055).
--   1. Dịch vụ `in_sheet = 0` thành «Đã ngừng bán»: upsert catalog_override.hidden = 1 (dòng mới: giá rỗng '{}'), rồi (bước 4) in_sheet = 1. Từ đây in_sheet luôn 1 và «đang bán hay
--      không» chỉ do công tắc Ngừng bán quyết.
--   2. Giá ghi đè thành giá chính: catalog_item.price_* = giá ghi đè (json_extract, đúng luật applyOverride: khoá có mặt ⇒ áp), rồi prices_json = base_json = '{}'.
--   3. Tên hiển thị thành tên chính: catalog_item.name = display_name; chèn dòng ctl_service_detail MỚI (bảng chỉ-thêm) display_name NULL, giữ mô tả, ảnh; sheet_name_at = tên mới;
--      valid_from_at sau dòng hiện hành (view chọn dòng mới nhất).
-- DỊCH VỤ Ở THÙNG RÁC (trigger 0199: xoa_dv_catalog_override, xoa_dv_sua_catalog_override chặn mọi ghi catalog_override; xoa_dv_ctl_service_detail chặn chèn chi tiết):
--   - bước 1 bỏ qua (đã ngừng bán sẵn — trigger xoa_dv_trash_chua_tat đòi hidden = 1 lúc xoá); bước 4 vẫn đặt in_sheet = 1 (catalog_item không trigger).
--   - bước 2 vẫn chép giá ghi đè vào catalog_item.price_* (giá hiệu lực không đổi) nhưng KHÔNG đặt lại prices_json / base_json (bị chặn) — dòng ghi đè cũ còn đó, cùng giá với giá chính.
--     Route «Sửa dịch vụ» (PUT /api/catalog/:code) dọn phần giá này trong cùng lô khi dịch vụ được khôi phục rồi sửa — giá ghi đè cũ không đè giá mới.
--   - bước 3 vẫn đặt catalog_item.name (tên hiệu lực không đổi) nhưng KHÔNG chèn dòng chi tiết (bị chặn) — route «Sửa dịch vụ» gỡ tên hiển thị cũ khi dịch vụ được sửa.
-- Bất biến (bài src/migrations-danh-muc-nguon-nen-tang.test.ts): tên, giá hiệu lực và «đang bán» của MỌI mã y nguyên trước / sau.
-- Hoàn tác: không quay về bản Worker cũ (Cron cũ chép Sheet đè lên — ADR-0242 Đ1.5); dữ liệu cũ đọc được ở dòng nhật ký và dòng chi tiết cũ (chỉ-thêm).

-- 0. Nhật ký (trước mọi thay đổi).
INSERT INTO audit_log (id, order_id, staff_id, action, target_type, target_id, detail, created_at)
VALUES (
  'chuyen-danh-muc-0201', NULL, NULL, 'catalog_source_migrated', 'catalog', NULL,
  'Nền tảng là nguồn duy nhất của danh mục (ADR-0242). Không còn trong Sheet nay là «Đã ngừng bán»: '
  || COALESCE((SELECT group_concat(code, ', ') FROM (SELECT code FROM catalog_item WHERE in_sheet = 0 ORDER BY code)), 'không có')
  || '. Giá ghi đè thành giá chính (giá Sheet cũ → giá mới): '
  || COALESCE((
    SELECT group_concat(dong, '; ') FROM (
      SELECT i.code || ': ' || (
        SELECT group_concat(phan, ', ') FROM (
          SELECT 1 AS k, 'giá người lớn ' || replace(printf('%,d', i.price_adult), ',', '.') || ' ₫ → '
                 || replace(printf('%,d', json_extract(o.prices_json, '$.adult')), ',', '.') || ' ₫' AS phan
          WHERE (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.adult') END) = 'integer'
          UNION ALL
          SELECT 2, 'giá trẻ em ' || CASE WHEN i.price_child IS NULL THEN '(không có)' ELSE replace(printf('%,d', i.price_child), ',', '.') || ' ₫' END || ' → '
                 || CASE WHEN json_extract(o.prices_json, '$.child') IS NULL THEN '(không có)' ELSE replace(printf('%,d', json_extract(o.prices_json, '$.child')), ',', '.') || ' ₫' END
          WHERE (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.child') END) IS NOT NULL
          UNION ALL
          SELECT 3, 'giá người cao tuổi ' || CASE WHEN i.price_senior IS NULL THEN '(không có)' ELSE replace(printf('%,d', i.price_senior), ',', '.') || ' ₫' END || ' → '
                 || CASE WHEN json_extract(o.prices_json, '$.senior') IS NULL THEN '(không có)' ELSE replace(printf('%,d', json_extract(o.prices_json, '$.senior')), ',', '.') || ' ₫' END
          WHERE (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.senior') END) IS NOT NULL
          UNION ALL
          SELECT 4, 'giá em bé ' || CASE WHEN i.price_infant IS NULL THEN '(không có)' ELSE replace(printf('%,d', i.price_infant), ',', '.') || ' ₫' END || ' → '
                 || CASE WHEN json_extract(o.prices_json, '$.infant') IS NULL THEN '(không có)' ELSE replace(printf('%,d', json_extract(o.prices_json, '$.infant')), ',', '.') || ' ₫' END
          WHERE (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.infant') END) IS NOT NULL
          ORDER BY k
        )
      ) AS dong
      FROM catalog_item i JOIN catalog_override o ON o.code = i.code
      WHERE (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.adult') END) = 'integer'
         OR (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.child') END) IS NOT NULL
         OR (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.senior') END) IS NOT NULL
         OR (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.infant') END) IS NOT NULL
      ORDER BY i.code
    )
  ), 'không có')
  || '. Đổi tên: tên hiển thị thành tên chính: '
  || COALESCE((SELECT group_concat(code, ', ') FROM (SELECT code FROM v_ctl_service_detail WHERE display_name IS NOT NULL ORDER BY code)), 'không có')
  || '.',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
);

-- 1. «Không còn trong Sheet» ⇒ «Đã ngừng bán» (bỏ qua dịch vụ ở Thùng rác: đã ngừng bán, và trigger 0199 chặn ghi).
INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_by, updated_at)
SELECT i.code, 1, '{}', '{}', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM catalog_item i
WHERE i.in_sheet = 0 AND i.code NOT IN (SELECT t.catalog_code FROM v_ctl_service_trash t)
ON CONFLICT(code) DO UPDATE SET hidden = 1, updated_by = NULL, updated_at = excluded.updated_at WHERE catalog_override.hidden = 0;

-- 2a. Giá ghi đè thành giá chính (mọi dịch vụ, kể cả ở Thùng rác — catalog_item không trigger).
UPDATE catalog_item SET
  price_adult = CASE WHEN (SELECT CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.adult') END FROM catalog_override o WHERE o.code = catalog_item.code) = 'integer'
                     THEN (SELECT json_extract(o.prices_json, '$.adult') FROM catalog_override o WHERE o.code = catalog_item.code) ELSE price_adult END,
  price_child = CASE WHEN (SELECT CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.child') END FROM catalog_override o WHERE o.code = catalog_item.code) IS NOT NULL
                     THEN (SELECT json_extract(o.prices_json, '$.child') FROM catalog_override o WHERE o.code = catalog_item.code) ELSE price_child END,
  price_senior = CASE WHEN (SELECT CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.senior') END FROM catalog_override o WHERE o.code = catalog_item.code) IS NOT NULL
                      THEN (SELECT json_extract(o.prices_json, '$.senior') FROM catalog_override o WHERE o.code = catalog_item.code) ELSE price_senior END,
  price_infant = CASE WHEN (SELECT CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.infant') END FROM catalog_override o WHERE o.code = catalog_item.code) IS NOT NULL
                      THEN (SELECT json_extract(o.prices_json, '$.infant') FROM catalog_override o WHERE o.code = catalog_item.code) ELSE price_infant END,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE code IN (
  SELECT o.code FROM catalog_override o
  WHERE (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.adult') END) = 'integer'
     OR (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.child') END) IS NOT NULL
     OR (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.senior') END) IS NOT NULL
     OR (CASE WHEN json_valid(o.prices_json) THEN json_type(o.prices_json, '$.infant') END) IS NOT NULL
);

-- 2b. Phần giá của catalog_override rỗng (bỏ qua dịch vụ ở Thùng rác — trigger 0199 chặn; xem đầu tệp). Dòng đã rỗng không bị chạm.
UPDATE catalog_override SET prices_json = '{}', base_json = '{}', updated_by = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE (prices_json IS NULL OR prices_json <> '{}' OR base_json IS NULL OR base_json <> '{}')
  AND code NOT IN (SELECT t.catalog_code FROM v_ctl_service_trash t);

-- 3a. Tên hiển thị thành tên chính (mọi dịch vụ, kể cả ở Thùng rác).
UPDATE catalog_item SET
  name = (SELECT d.display_name FROM v_ctl_service_detail d WHERE d.code = catalog_item.code),
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE code IN (SELECT d.code FROM v_ctl_service_detail d WHERE d.display_name IS NOT NULL);

-- 3b. Dòng chi tiết MỚI không tên hiển thị (bỏ qua dịch vụ ở Thùng rác — trigger 0199 chặn).
INSERT INTO ctl_service_detail (id, code, display_name, description, image_key, sheet_name_at, valid_from_at, created_at, created_by, updated_at, updated_by)
SELECT 'chuyen-0201-' || d.code, d.code, NULL, d.description, d.image_key, d.display_name,
       CASE WHEN d.valid_from_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now') THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            ELSE strftime('%Y-%m-%dT%H:%M:%fZ', d.valid_from_at, '+0.001 seconds') END,
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL
FROM v_ctl_service_detail d
WHERE d.display_name IS NOT NULL AND d.code NOT IN (SELECT t.catalog_code FROM v_ctl_service_trash t);

-- 4. in_sheet luôn 1 (sau bước 1, vì bước 1 chọn theo in_sheet = 0).
UPDATE catalog_item SET in_sheet = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE in_sheet = 0;
