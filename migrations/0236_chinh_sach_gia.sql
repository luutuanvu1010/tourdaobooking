-- Migration 0236 — CHÍNH SÁCH GIÁ THEO NGÀY ĐI CHO NHÓM DỊCH VỤ (ADR-0266 Đ1, Đ3; chủ duyệt 2026-12-11). Chỉ THÊM hai bảng của `catalog` (tiền tố `ctl_`) + trigger + chỉ mục,
-- và MỘT cột NULL được ở `order_item` (module `orders`) + trigger khoá.
-- `ctl_price_policy`: một dòng = một chính sách của MỘT nhóm (`group_code`) cho các chuyến có ngày đi trong [from_date, to_date] (ngày dân sự Việt Nam, gồm hai đầu). Hiệu lực khi
-- ĐÃ DUYỆT bởi người KHÁC người đặt và CHƯA KẾT THÚC. Cùng khuôn `ctl_seasonal_price` (0188): cấm xoá; chỉ đặt mốc duyệt MỘT lần (chưa kết thúc) và mốc kết thúc MỘT lần.
-- KHÔNG chặn chồng ngày (Đ1 mục 4): luật chọn ở `src/shared/chinh-sach-gia.ts` (Đ2).
-- `ctl_price_policy_line`: một dòng = giá của MỘT dịch vụ trong chính sách; bốn ô giá (đồng nguyên ≥ 0 hoặc trống), ít nhất một ô có giá. Cấm MỌI câu sửa, cấm xoá; chỉ chèn khi
-- chính sách chưa duyệt, chưa kết thúc (lô D1 chèn cha trước con). Chính sách không duyệt được khi chưa có dòng nào.
-- `order_item.price_policy_id`: chính sách đã áp cho dòng đơn (NULL = không chính sách). Không khoá ngoại (bảng của module khác). Khoá khi đơn không còn nháp (như 0189).
-- HC-5.19: chủ cho phép xây trên lỗ đang hở 11/12 — dòng `xay_tren_cho_phep_adr_0266` ở docs/quyen-hoan.json.
-- HOÀN TÁC: D1 không có bước "down". Bảng rỗng không đổi giá nào; cột NULL không đổi hành vi mã cũ. Muốn gỡ thì một migration SAU bỏ trigger / bảng.

CREATE TABLE ctl_price_policy (
  id           TEXT PRIMARY KEY,
  group_code   TEXT NOT NULL REFERENCES ctl_group (code),
  from_date    TEXT NOT NULL CHECK (from_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  to_date      TEXT NOT NULL CHECK (to_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  note         TEXT CHECK (note IS NULL OR length(note) <= 200),
  created_at   TEXT NOT NULL,
  created_by   TEXT,
  updated_at   TEXT NOT NULL,
  updated_by   TEXT,
  approved_at  TEXT,
  approved_by  TEXT,
  ended_at     TEXT,
  ended_by     TEXT,
  CHECK (to_date >= from_date),
  CHECK ((approved_at IS NULL) = (approved_by IS NULL)),
  CHECK (approved_by IS NULL OR (created_by IS NOT NULL AND approved_by <> created_by)),
  CHECK ((ended_at IS NULL) = (ended_by IS NULL))
);
CREATE INDEX ctl_price_policy_group_ix ON ctl_price_policy (group_code);
CREATE INDEX ctl_price_policy_open_ix ON ctl_price_policy (ended_at, to_date);

CREATE TRIGGER ctl_price_policy_no_delete BEFORE DELETE ON ctl_price_policy
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: không xoá chính sách giá — bấm Kết thúc'); END;

CREATE TRIGGER ctl_price_policy_one_way BEFORE UPDATE ON ctl_price_policy
WHEN NEW.id IS NOT OLD.id OR NEW.group_code IS NOT OLD.group_code OR NEW.from_date IS NOT OLD.from_date OR NEW.to_date IS NOT OLD.to_date
  OR NEW.note IS NOT OLD.note OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
  OR (OLD.approved_at IS NOT NULL AND (NEW.approved_at IS NOT OLD.approved_at OR NEW.approved_by IS NOT OLD.approved_by))
  OR (OLD.ended_at IS NOT NULL AND (NEW.ended_at IS NOT OLD.ended_at OR NEW.ended_by IS NOT OLD.ended_by))
  OR (OLD.approved_at IS NULL AND NEW.approved_at IS NOT NULL AND OLD.ended_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: chính sách giá chỉ được duyệt một lần (khi chưa kết thúc) và kết thúc một lần'); END;

-- Chính sách mới luôn sinh ở trạng thái chờ duyệt: duyệt / kết thúc chỉ qua câu sửa (nơi `ctl_price_policy_approve_needs_line` đòi có dòng giá).
CREATE TRIGGER ctl_price_policy_insert_open BEFORE INSERT ON ctl_price_policy
WHEN NEW.approved_at IS NOT NULL OR NEW.approved_by IS NOT NULL OR NEW.ended_at IS NOT NULL OR NEW.ended_by IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: chính sách giá mới phải ở trạng thái chờ duyệt'); END;

CREATE TABLE ctl_price_policy_line (
  id            TEXT PRIMARY KEY,
  policy_id     TEXT NOT NULL REFERENCES ctl_price_policy (id),
  catalog_code  TEXT NOT NULL,
  price_adult   INTEGER CHECK (price_adult IS NULL OR (typeof(price_adult) = 'integer' AND price_adult >= 0)),
  price_child   INTEGER CHECK (price_child IS NULL OR (typeof(price_child) = 'integer' AND price_child >= 0)),
  price_senior  INTEGER CHECK (price_senior IS NULL OR (typeof(price_senior) = 'integer' AND price_senior >= 0)),
  price_infant  INTEGER CHECK (price_infant IS NULL OR (typeof(price_infant) = 'integer' AND price_infant >= 0)),
  created_at    TEXT NOT NULL,
  created_by    TEXT,
  updated_at    TEXT NOT NULL,
  updated_by    TEXT,
  UNIQUE (policy_id, catalog_code),
  CHECK (price_adult IS NOT NULL OR price_child IS NOT NULL OR price_senior IS NOT NULL OR price_infant IS NOT NULL)
);
CREATE INDEX ctl_price_policy_line_service_ix ON ctl_price_policy_line (catalog_code);

CREATE TRIGGER ctl_price_policy_line_no_delete BEFORE DELETE ON ctl_price_policy_line
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: không xoá dòng giá của chính sách — kết thúc chính sách rồi đặt lại'); END;

CREATE TRIGGER ctl_price_policy_line_no_update BEFORE UPDATE ON ctl_price_policy_line
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: không sửa dòng giá của chính sách — kết thúc chính sách rồi đặt lại'); END;

CREATE TRIGGER ctl_price_policy_line_open_only BEFORE INSERT ON ctl_price_policy_line
WHEN EXISTS (SELECT 1 FROM ctl_price_policy p WHERE p.id = NEW.policy_id AND (p.approved_at IS NOT NULL OR p.ended_at IS NOT NULL))
BEGIN SELECT RAISE(ABORT, 'ctl_append_only: chính sách giá đã duyệt hoặc đã kết thúc — không thêm dòng giá'); END;

CREATE TRIGGER ctl_price_policy_approve_needs_line BEFORE UPDATE OF approved_at ON ctl_price_policy
WHEN OLD.approved_at IS NULL AND NEW.approved_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ctl_price_policy_line l WHERE l.policy_id = NEW.id)
BEGIN SELECT RAISE(ABORT, 'ctl_price_policy_empty: chính sách giá chưa có dòng giá nào — không duyệt được'); END;

-- ADR-0238 Phần 3 (khuôn 0199): dịch vụ ở Thùng rác không nhận dòng cấu hình mới.
CREATE TRIGGER xoa_dv_ctl_price_policy_line BEFORE INSERT ON ctl_price_policy_line
WHEN EXISTS (SELECT 1 FROM v_ctl_service_trash t WHERE t.catalog_code = NEW.catalog_code)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

ALTER TABLE order_item ADD COLUMN price_policy_id TEXT;

CREATE TRIGGER order_item_price_policy_frozen BEFORE UPDATE OF price_policy_id ON order_item
WHEN (SELECT status FROM orders WHERE id = OLD.order_id) <> 'draft' AND NEW.price_policy_id IS NOT OLD.price_policy_id
BEGIN SELECT RAISE(ABORT, 'order_money_frozen: đơn đã xác nhận / đã huỷ — bản chụp chính sách giá không đổi được'); END;
