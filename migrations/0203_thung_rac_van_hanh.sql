-- Migration 0203 — Dấu «đã xoá» của năm loại bản ghi VẬN HÀNH ở cơ sở dữ liệu (ADR-0247 Đ1, Đ3, Đ4, Đ5, Đ7; khuôn 0199 của ADR-0238 Phần 3): xe (vc_vehicle), giấy tờ xe
-- (vc_vehicle_document), giấy tờ của hồ sơ là người (pty_person_document), giấy tờ của hồ sơ là tổ chức (pty_organization_document), địa điểm (loc_location).
-- Kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục C «Gói NỀN». Số 0203: 0202 do nhánh claude/project-audit-ai-standards-e6d98d giữ.
-- Xây trên lỗ đang hở HC-5.19 — ADR-0247 (proposed) xin phép chủ dự án; tệp này CHƯA được áp ở đâu trước khi ADR được duyệt.
-- CHỈ THÊM: năm bảng ở module chủ của bản ghi gốc — vc_vehicle_trash, vc_vehicle_document_trash (van-chuyen), pty_person_document_trash, pty_organization_document_trash
-- (parties), loc_location_trash (locations); năm chỉ mục duy nhất một phần; năm view v_*_trash; trigger. Không DROP, không ALTER, không thêm cột vào bảng nào, không sửa dòng
-- nào; v_loc_location_label giữ nguyên (lịch sử vẫn có tên — Đ5). Không nới hàng rào nào (ALLOWED_EDGES, VIEW_CHO_TRIGGER_VC, LEGACY_TABLES).
-- «Đã xoá» ⇔ có MỘT dòng MỞ (restored_at NULL) ở bảng dấu của loại đó. Bản ghi gốc chỉ đổi ở bước «về trạng thái nghỉ» do CHÍNH lô Xoá của máy chủ ghi TRƯỚC câu chèn dấu
-- (xoá một bước — ADR-0247 Đ3, khuôn ADR-0242 Đ3.2); khôi phục chỉ đóng dòng dấu, không tự bật lại gì.
-- Lời báo: «da_xoa: » (router dịch ra 410); «thung_rac: » của chính bảng dấu (lỗi lập trình, không giả «đã xoá»); «chua_tat: » của trigger «đã nghỉ mới vào được» (route dịch
-- 409); «da_an_danh: » riêng cho giấy tờ của người đã ẩn danh hoá (Đ4 — route dịch 409).
--
-- TÊN TRIGGER. Bảng vc_*: tiền tố vc_ và thân CHỈ đọc bảng vc_ (bài «thân MỌI trigger vc_* chỉ đọc bảng vc_ và view đã liệt kê» của src/architecture.test.ts quét theo tên
-- vc_%; tiền lệ 0196, lời đầu 0198) — đọc THẲNG vc_vehicle_trash / vc_vehicle_document_trash với restored_at IS NULL, không đọc view v_vc_*. Module khác: xoa_gtn_ (giấy tờ
-- người), xoa_gtt_ (giấy tờ tổ chức), xoa_dd_ (địa điểm) theo khuôn 0199, thân đọc view dấu. Không tên staff_ / stf_. Không CASE trong thân trigger (bẫy bộ đọc của D1).
--
-- (1) DÒNG DẤU: không xoá; chỉ một lần khôi phục (đặt ba cột khôi phục từ NULL, kèm giờ sửa / người sửa); mọi cột khác không đổi — mười trigger.
-- (2) «ĐÃ NGHỈ MỚI VÀO ĐƯỢC» (HC 5.1 — luật ở cả CSDL lẫn máy chủ; xoá một bước nên lô Xoá tự đưa về trạng thái nghỉ rồi mới chèn, trigger là lớp hai):
--     xe ⇒ status = 'retired' («Ngừng dùng»; trigger vc_vehicle_trip_retire của 0042 đã chặn ngừng dùng xe còn chuyến PLANNED / RUNNING);
--     địa điểm ⇒ active = 0 («Ngưng dùng»);
--     giấy tờ (xe, người, tổ chức) ⇒ dòng ĐÃ HUỶ (voided_at có giá trị). «Không còn hiện hành» của kế hoạch gồm hai hình: đã huỷ, hoặc chưa huỷ mà đã có dòng gia hạn.
--       Tệp này CHỈ nhận hình thứ nhất, vì ba lẽ: (a) ADR-0247 Đ3 viết «giấy tờ trở về như một dòng đã huỷ trong lịch sử»; (b) dòng chưa huỷ nằm trong dữ liệu đã xoá sẽ
--       thành HIỆN HÀNH trở lại khi dòng gia hạn của nó bị huỷ (định nghĩa hiện hành không sửa) — một giấy tờ hiện hành mà không ai thấy, chặn cả việc nhập giấy mới cùng loại
--       của xe (vc_vehicle_document_one_current, R-VC-11); (c) lô gộp hồ sơ huỷ MỌI dòng chưa huỷ của hồ sơ phụ (gop_huy_giay_to, mới → cũ) — dòng chưa huỷ ở dữ liệu đã xoá
--       hoặc làm đổ lô gộp, hoặc bị sửa trong lúc đã xoá. Dòng hiện hành: lô Xoá tự huỷ trước (voidVehicleDocStatement / voidPersonDocStatement). Dòng đã có dòng gia hạn:
--       xoá dòng gia hạn trước (route trả 409 — gói module viết câu). Xoá theo thứ tự mới → cũ thì dòng nào cũng xoá được.
--     giấy tờ của người đã ẩn danh hoá (erased_at) không vào được (Đ4) — trigger riêng, lời báo «da_an_danh: ».
--     giấy tờ của xe / hồ sơ ĐANG ở dữ liệu đã xoá không nhận dấu riêng (Đ5: giấy tờ ẩn theo xe, khôi phục xe thì về nguyên; hồ sơ đã xoá: khuôn 0198) — «da_xoa: ».
-- (3) KHOÁ BẢN GHI GỐC khi đang ở dữ liệu đã xoá (ADR-0164 Đ4 «mọi lệnh sửa»): xe — mọi câu sửa; địa điểm — mọi câu sửa; giấy tờ xe — mọi câu sửa dòng đã xoá VÀ mọi câu
--     sửa giấy tờ của xe đã xoá; giấy tờ người, tổ chức — mọi câu sửa dòng đã xoá. Câu «về trạng thái nghỉ» của lô Xoá đứng TRƯỚC câu chèn dấu nên không vướng.
--     MIỄN CÓ TÊN, đúng một: lô thực hiện phiếu xoá dữ liệu cá nhân (an_danh_giay_to của parties — chạy trên MỌI giấy tờ của tập hồ sơ, kể cả dòng đã huỷ) được ẩn danh dòng
--       giấy tờ của người đang ở dữ liệu đã xoá: chuyển erased_at từ NULL sang có giá trị VÀ có phiếu xoá DA_THUC_HIEN cùng mốc, cùng người của hồ sơ đó (hoặc hồ sơ chính nó
--       đã gộp vào) — cùng điều kiện với miễn (a) của xoa_hs_sua_pty_person_document (0198); hình của phép ẩn danh do pty_person_document_erase_shape (0108) giữ. Không miễn
--       thì một giấy tờ đã xoá làm đổ cả lô ẩn danh của người đó (nghĩa vụ theo Hiến chương 5.24).
--     LÔ GỘP HỒ SƠ KHÔNG cần miễn: gop_huy_giay_to chỉ chạm dòng chưa huỷ (điều kiện voided_at IS NULL trong câu), mà dòng ở dữ liệu đã xoá luôn đã huỷ (mục (2)); gop_chep_giay_to
--       chèn dòng mới không dòng trước. Bài src/migrations-thung-rac-van-hanh.test.ts chạy ĐÚNG hai lô đó trên hồ sơ có giấy tờ đã xoá.
-- (4) CHẶN GẮN DÒNG CON MỚI vào bản ghi đã xoá (BEFORE INSERT; cột đổi được bằng câu sửa thì thêm BEFORE UPDATE):
--     xe — vc_trip (chèn; đổi vehicle_id SANG xe đã xoá), vc_unavailability (chèn), vc_vehicle_document (chèn);
--     giấy tờ — dòng gia hạn nối dòng đã xoá: vc_vehicle_document.previous_id, pty_person_document.previous_id, pty_organization_document.previous_id (lưới: trigger
--       *_renew_ins có sẵn đã đòi dòng trước chưa huỷ, mà dòng đã xoá luôn đã huỷ);
--     địa điểm — pty_party_role.location_id (chèn; sửa: mở lại / kéo dài / chuyển dòng vai sang địa điểm đã xoá — rút ngắn đi qua, khuôn xoa_ld_sua_pty_party_role của 0199),
--       dsp_assignment.location_id (chèn).
--     KHÔNG trigger (ADR-0247 Đ7 — «dựa vào máy chủ», cổng ghi 410 và bài soát dữ liệu là lớp chặn): bảng vc_* trỏ địa điểm (vc_trip_stop.location_id,
--       vc_leg_template.default_dropoff_location_id, vc_transfer_request.meet_location_id — trigger ở đó phải đọc v_loc_location_trash, tức nới VIEW_CHO_TRIGGER_VC) và
--       ord_transfer_leg.pickup_location_id / dropoff_location_id (đơn nháp lưu lại bằng xoá rồi chèn — ADR-0047).
--
-- KHẢO SÁT CÂU GHI (đọc mã ngày 2026-12-08) — câu → chặn / miễn / không với tới:
--   vc_vehicle: update_vehicle (PUT /api/van-chuyen/xe/:id — sửa, ngừng dùng, dùng lại) → CHẶN khi xe đã xoá. Không câu sửa nào khác; không lô nhiều xe, không Cron.
--   vc_vehicle_document: correct_vehicle_document, void_vehicle_document (sửa sai, huỷ dòng) → CHẶN khi dòng hoặc xe đã xoá; insert (thêm, gia hạn) → CHẶN khi xe đã xoá.
--   vc_trip: chèn (tạo chuyến, đồng bộ chuyến cho đơn — theo MỘT xe do người chọn; xe đã xoá luôn đã ngừng dùng nên không còn trong ô chọn), đổi xe → CHẶN.
--   vc_unavailability: chèn khung bận của xe → CHẶN; rút khung (UPDATE) → đi qua (điều kiện Xoá: không còn khung chưa rút ở tương lai; cổng máy chủ 410 là lớp chặn).
--   pty_person_document: update_person_document, void_person_document (sửa sai) → CHẶN khi dòng đã xoá (trigger *_voided có sẵn cũng chặn — dòng đã huỷ);
--     gop_huy_giay_to → không với tới (chỉ dòng chưa huỷ); an_danh_giay_to → MIỄN CÓ TÊN (mục (3)); insert / gop_chep_giay_to → đi qua (không nối dòng đã xoá).
--   pty_organization_document: câu chèn của lô duyệt phiếu đăng ký (dk giấy tờ tổ chức — tự nối dòng hiện hành chưa huỷ) → không với tới dòng đã xoá; câu huỷ dòng của CHÍNH lô Xoá
--     (gói Hồ sơ, parties/giay-to-thung-rac-repo.ts — chỉ dòng chưa huỷ, đứng TRƯỚC câu chèn dấu) → không với tới dòng đã xoá (dòng đã xoá luôn đã huỷ). Sửa chú thích 2026-12-08 (gói GHÉP).
--   loc_location: update_location (PUT /api/locations/:id) → CHẶN khi địa điểm đã xoá. Không câu sửa nào khác.
--   pty_party_role: insert_role, gop_mo_vai, vai mở từ phiếu đăng ký → CHẶN khi gắn địa điểm đã xoá; reopen_role → CHẶN; end_role, gop_dong_vai (rút ngắn) → đi qua.
--     Hệ quả cho điều kiện Xoá địa điểm (gói Hồ sơ): phải đếm mọi dòng vai CHƯA KẾT THÚC gắn địa điểm (valid_to_date IS NULL hoặc còn ở tương lai), không chỉ dòng mở —
--     không thì lô gộp chép một vai còn hạn sang hồ sơ chính sẽ vấp trigger này (bài học đầu 0199).
--   dsp_assignment: ba câu chèn của dispatch → CHẶN khi gắn địa điểm đã xoá; các câu đóng dòng → đi qua.

CREATE TABLE vc_vehicle_trash (
  id             TEXT PRIMARY KEY,
  vehicle_id     TEXT NOT NULL REFERENCES vc_vehicle(id),
  deleted_at     TEXT NOT NULL,
  deleted_by     TEXT NOT NULL,
  reason         TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at    TEXT,
  restored_by    TEXT,
  restore_reason TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at     TEXT NOT NULL,
  created_by     TEXT,
  updated_at     TEXT NOT NULL,
  updated_by     TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
-- Mỗi bản ghi tối đa MỘT dòng mở: hai người cùng xoá ⇒ người sau vấp chỉ mục.
CREATE UNIQUE INDEX vc_vehicle_trash_open_uq ON vc_vehicle_trash(vehicle_id) WHERE restored_at IS NULL;

CREATE TABLE vc_vehicle_document_trash (
  id                  TEXT PRIMARY KEY,
  vehicle_document_id TEXT NOT NULL REFERENCES vc_vehicle_document(id),
  deleted_at          TEXT NOT NULL,
  deleted_by          TEXT NOT NULL,
  reason              TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at         TEXT,
  restored_by         TEXT,
  restore_reason      TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at          TEXT NOT NULL,
  created_by          TEXT,
  updated_at          TEXT NOT NULL,
  updated_by          TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
CREATE UNIQUE INDEX vc_vehicle_document_trash_open_uq ON vc_vehicle_document_trash(vehicle_document_id) WHERE restored_at IS NULL;

-- Giấy tờ của người: KHÔNG có cột trỏ hồ sơ (hồ sơ suy từ dòng giấy tờ) — bài quét «cột trỏ hồ sơ» của 0198 không phải thêm dòng miễn.
CREATE TABLE pty_person_document_trash (
  id                 TEXT PRIMARY KEY,
  person_document_id TEXT NOT NULL REFERENCES pty_person_document(id),
  deleted_at         TEXT NOT NULL,
  deleted_by         TEXT NOT NULL,
  reason             TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at        TEXT,
  restored_by        TEXT,
  restore_reason     TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at         TEXT NOT NULL,
  created_by         TEXT,
  updated_at         TEXT NOT NULL,
  updated_by         TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
CREATE UNIQUE INDEX pty_person_document_trash_open_uq ON pty_person_document_trash(person_document_id) WHERE restored_at IS NULL;

CREATE TABLE pty_organization_document_trash (
  id                       TEXT PRIMARY KEY,
  organization_document_id TEXT NOT NULL REFERENCES pty_organization_document(id),
  deleted_at               TEXT NOT NULL,
  deleted_by               TEXT NOT NULL,
  reason                   TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at              TEXT,
  restored_by              TEXT,
  restore_reason           TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at               TEXT NOT NULL,
  created_by               TEXT,
  updated_at               TEXT NOT NULL,
  updated_by               TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
CREATE UNIQUE INDEX pty_organization_document_trash_open_uq ON pty_organization_document_trash(organization_document_id) WHERE restored_at IS NULL;

CREATE TABLE loc_location_trash (
  id             TEXT PRIMARY KEY,
  location_id    TEXT NOT NULL REFERENCES loc_location(id),
  deleted_at     TEXT NOT NULL,
  deleted_by     TEXT NOT NULL,
  reason         TEXT CHECK (reason IS NULL OR length(trim(reason)) > 0),
  restored_at    TEXT,
  restored_by    TEXT,
  restore_reason TEXT CHECK (restore_reason IS NULL OR length(trim(restore_reason)) > 0),
  created_at     TEXT NOT NULL,
  created_by     TEXT,
  updated_at     TEXT NOT NULL,
  updated_by     TEXT,
  CHECK ((restored_at IS NULL) = (restored_by IS NULL) AND (restored_at IS NULL) = (restore_reason IS NULL))
);
CREATE UNIQUE INDEX loc_location_trash_open_uq ON loc_location_trash(location_id) WHERE restored_at IS NULL;

-- View công bố: bản ghi đang ở dữ liệu đã xoá (chỉ khoá + mốc xoá; không người xoá, không lý do).
CREATE VIEW v_vc_vehicle_trash AS
  SELECT vehicle_id, deleted_at FROM vc_vehicle_trash WHERE restored_at IS NULL;
CREATE VIEW v_vc_vehicle_document_trash AS
  SELECT vehicle_document_id, deleted_at FROM vc_vehicle_document_trash WHERE restored_at IS NULL;
CREATE VIEW v_pty_person_document_trash AS
  SELECT person_document_id, deleted_at FROM pty_person_document_trash WHERE restored_at IS NULL;
CREATE VIEW v_pty_organization_document_trash AS
  SELECT organization_document_id, deleted_at FROM pty_organization_document_trash WHERE restored_at IS NULL;
CREATE VIEW v_loc_location_trash AS
  SELECT location_id, deleted_at FROM loc_location_trash WHERE restored_at IS NULL;

-- ==== XE (van-chuyen) =====================================================================================================================================
-- (1) Dòng dấu của xe.
CREATE TRIGGER vc_vehicle_trash_no_delete BEFORE DELETE ON vc_vehicle_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER vc_vehicle_trash_restore_once BEFORE UPDATE ON vc_vehicle_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.vehicle_id IS NOT OLD.vehicle_id OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

-- (2) Xe chỉ vào được khi đã «Ngừng dùng».
CREATE TRIGGER vc_vehicle_trash_chua_tat BEFORE INSERT ON vc_vehicle_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM vc_vehicle v WHERE v.id = NEW.vehicle_id AND v.status = 'retired')
BEGIN SELECT RAISE(ABORT, 'chua_tat: xe chưa ngừng dùng — phải Ngừng dùng trước khi xoá'); END;

-- (3) Khoá xe đã xoá: mọi câu sửa (dùng lại, đổi biển, đổi tên, đổi chủ…).
CREATE TRIGGER vc_vehicle_khong_sua_da_xoa BEFORE UPDATE ON vc_vehicle
WHEN EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id IN (OLD.id, NEW.id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (4) Không gắn dòng con mới vào xe đã xoá: chuyến (chèn, đổi sang), khung bận, giấy tờ.
CREATE TRIGGER vc_trip_khong_ghi_xe_da_xoa BEFORE INSERT ON vc_trip
WHEN EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id = NEW.vehicle_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_trip_khong_doi_sang_xe_da_xoa BEFORE UPDATE OF vehicle_id ON vc_trip
WHEN NEW.vehicle_id IS NOT OLD.vehicle_id AND EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id = NEW.vehicle_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_unavailability_khong_ghi_xe_da_xoa BEFORE INSERT ON vc_unavailability
WHEN EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id = NEW.vehicle_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER vc_vehicle_document_khong_ghi_xe_da_xoa BEFORE INSERT ON vc_vehicle_document
WHEN EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id = NEW.vehicle_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- ==== GIẤY TỜ XE (van-chuyen) =============================================================================================================================
CREATE TRIGGER vc_vehicle_document_trash_no_delete BEFORE DELETE ON vc_vehicle_document_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER vc_vehicle_document_trash_restore_once BEFORE UPDATE ON vc_vehicle_document_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.vehicle_document_id IS NOT OLD.vehicle_document_id OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

-- (2) Giấy tờ xe chỉ vào được khi dòng đã huỷ (dòng hiện hành: lô Xoá tự huỷ trước; dòng đã có dòng gia hạn: xoá dòng gia hạn trước).
CREATE TRIGGER vc_vehicle_document_trash_chua_tat BEFORE INSERT ON vc_vehicle_document_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM vc_vehicle_document d WHERE d.id = NEW.vehicle_document_id AND d.voided_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'chua_tat: giấy tờ xe chưa huỷ dòng — dòng hiện hành phải huỷ trước khi xoá'); END;

-- (2) Giấy tờ của xe đã xoá ẩn theo xe, không nhận dấu riêng (Đ5).
CREATE TRIGGER vc_vehicle_document_trash_xe_da_xoa BEFORE INSERT ON vc_vehicle_document_trash
WHEN EXISTS (SELECT 1 FROM vc_vehicle_document d JOIN vc_vehicle_trash t ON t.vehicle_id = d.vehicle_id AND t.restored_at IS NULL WHERE d.id = NEW.vehicle_document_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (3) Khoá giấy tờ xe đã xoá và giấy tờ của xe đã xoá: mọi câu sửa (sửa sai, huỷ dòng).
CREATE TRIGGER vc_vehicle_document_khong_sua_da_xoa BEFORE UPDATE ON vc_vehicle_document
WHEN EXISTS (SELECT 1 FROM vc_vehicle_document_trash t WHERE t.restored_at IS NULL AND t.vehicle_document_id IN (OLD.id, NEW.id))
  OR EXISTS (SELECT 1 FROM vc_vehicle_trash t WHERE t.restored_at IS NULL AND t.vehicle_id IN (OLD.vehicle_id, NEW.vehicle_id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (4) Dòng gia hạn không nối dòng giấy tờ xe đã xoá.
CREATE TRIGGER vc_vehicle_document_khong_noi_dong_da_xoa BEFORE INSERT ON vc_vehicle_document
WHEN EXISTS (SELECT 1 FROM vc_vehicle_document_trash t WHERE t.restored_at IS NULL AND t.vehicle_document_id = NEW.previous_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- ==== GIẤY TỜ CỦA NGƯỜI (parties) =========================================================================================================================
CREATE TRIGGER xoa_gtn_trash_no_delete BEFORE DELETE ON pty_person_document_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER xoa_gtn_trash_restore_once BEFORE UPDATE ON pty_person_document_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.person_document_id IS NOT OLD.person_document_id OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

-- (2) Giấy tờ của người chỉ vào được khi dòng đã huỷ.
CREATE TRIGGER xoa_gtn_trash_chua_tat BEFORE INSERT ON pty_person_document_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM pty_person_document d WHERE d.id = NEW.person_document_id AND d.voided_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'chua_tat: giấy tờ chưa huỷ dòng — dòng hiện hành phải huỷ trước khi xoá'); END;

-- (2) Dòng đã ẩn danh hoá theo yêu cầu xoá dữ liệu cá nhân không vào dữ liệu đã xoá (Đ4): nó đã rỗng và thuộc luồng khác.
CREATE TRIGGER xoa_gtn_trash_da_an_danh BEFORE INSERT ON pty_person_document_trash
WHEN EXISTS (SELECT 1 FROM pty_person_document d WHERE d.id = NEW.person_document_id AND d.erased_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'da_an_danh: giấy tờ đã ẩn danh hoá theo yêu cầu xoá dữ liệu cá nhân — không vào dữ liệu đã xoá'); END;

-- (2) Giấy tờ của hồ sơ đã xoá (cả tập — view v_pty_party_trash) không nhận dấu riêng.
CREATE TRIGGER xoa_gtn_trash_ho_so_da_xoa BEFORE INSERT ON pty_person_document_trash
WHEN EXISTS (SELECT 1 FROM pty_person_document d JOIN v_pty_party_trash t ON t.party_id = d.party_id WHERE d.id = NEW.person_document_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (3) Khoá giấy tờ của người đã xoá: mọi câu sửa, TRỪ phép ẩn danh của lô thực hiện phiếu xoá dữ liệu cá nhân (miễn có tên — lời đầu tệp).
CREATE TRIGGER xoa_gtn_sua_pty_person_document BEFORE UPDATE ON pty_person_document
WHEN EXISTS (SELECT 1 FROM v_pty_person_document_trash t WHERE t.person_document_id IN (OLD.id, NEW.id))
  AND NOT (NEW.id IS OLD.id AND NEW.party_id IS OLD.party_id AND OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL
    AND EXISTS (SELECT 1 FROM pty_erasure_request r
      WHERE r.status = 'DA_THUC_HIEN' AND r.decided_at = NEW.updated_at AND r.decided_by = NEW.updated_by
        AND (r.party_id = OLD.party_id OR r.party_id = (SELECT p.merged_into_id FROM pty_party p WHERE p.id = OLD.party_id))))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (4) Dòng gia hạn không nối dòng giấy tờ của người đã xoá.
CREATE TRIGGER xoa_gtn_pty_person_document BEFORE INSERT ON pty_person_document
WHEN EXISTS (SELECT 1 FROM v_pty_person_document_trash t WHERE t.person_document_id = NEW.previous_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- ==== GIẤY TỜ CỦA TỔ CHỨC (parties) =======================================================================================================================
CREATE TRIGGER xoa_gtt_trash_no_delete BEFORE DELETE ON pty_organization_document_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER xoa_gtt_trash_restore_once BEFORE UPDATE ON pty_organization_document_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.organization_document_id IS NOT OLD.organization_document_id OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

-- (2) Giấy tờ của tổ chức chỉ vào được khi dòng đã huỷ.
CREATE TRIGGER xoa_gtt_trash_chua_tat BEFORE INSERT ON pty_organization_document_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM pty_organization_document d WHERE d.id = NEW.organization_document_id AND d.voided_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'chua_tat: giấy tờ chưa huỷ dòng — dòng hiện hành phải huỷ trước khi xoá'); END;

-- (2) Giấy tờ của hồ sơ đã xoá không nhận dấu riêng.
CREATE TRIGGER xoa_gtt_trash_ho_so_da_xoa BEFORE INSERT ON pty_organization_document_trash
WHEN EXISTS (SELECT 1 FROM pty_organization_document d JOIN v_pty_party_trash t ON t.party_id = d.party_id WHERE d.id = NEW.organization_document_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (3) Khoá giấy tờ của tổ chức đã xoá: mọi câu sửa (bảng này không có phép ẩn danh — không miễn).
CREATE TRIGGER xoa_gtt_sua_pty_organization_document BEFORE UPDATE ON pty_organization_document
WHEN EXISTS (SELECT 1 FROM v_pty_organization_document_trash t WHERE t.organization_document_id IN (OLD.id, NEW.id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (4) Dòng gia hạn không nối dòng giấy tờ của tổ chức đã xoá.
CREATE TRIGGER xoa_gtt_pty_organization_document BEFORE INSERT ON pty_organization_document
WHEN EXISTS (SELECT 1 FROM v_pty_organization_document_trash t WHERE t.organization_document_id = NEW.previous_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- ==== ĐỊA ĐIỂM (locations; dòng con ở parties, dispatch — cạnh → locations đã khai) =========================================================================
CREATE TRIGGER xoa_dd_trash_no_delete BEFORE DELETE ON loc_location_trash
BEGIN SELECT RAISE(ABORT, 'thung_rac: không xoá được dòng dấu đã xoá, lịch sử xoá và khôi phục được giữ mãi'); END;

CREATE TRIGGER xoa_dd_trash_restore_once BEFORE UPDATE ON loc_location_trash
WHEN OLD.restored_at IS NOT NULL
  OR NEW.restored_at IS NULL OR NEW.restored_by IS NULL OR NEW.restore_reason IS NULL
  OR NEW.id IS NOT OLD.id OR NEW.location_id IS NOT OLD.location_id OR NEW.deleted_at IS NOT OLD.deleted_at OR NEW.deleted_by IS NOT OLD.deleted_by
  OR NEW.reason IS NOT OLD.reason OR NEW.created_at IS NOT OLD.created_at OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT, 'thung_rac: dòng dấu đã xoá chỉ khôi phục được một lần, các cột khác không đổi'); END;

-- (2) Địa điểm chỉ vào được khi đã «Ngưng dùng».
CREATE TRIGGER xoa_dd_trash_chua_tat BEFORE INSERT ON loc_location_trash
WHEN NEW.restored_at IS NULL AND NOT EXISTS (SELECT 1 FROM loc_location l WHERE l.id = NEW.location_id AND l.active = 0)
BEGIN SELECT RAISE(ABORT, 'chua_tat: địa điểm đang dùng — phải Ngưng dùng trước khi xoá'); END;

-- (3) Khoá địa điểm đã xoá: mọi câu sửa (dùng lại, đổi tên, đổi khu vực, đổi «Chọn nhanh»…).
CREATE TRIGGER xoa_dd_sua_loc_location BEFORE UPDATE ON loc_location
WHEN EXISTS (SELECT 1 FROM v_loc_location_trash t WHERE t.location_id IN (OLD.id, NEW.id))
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (4) Vai của hồ sơ gắn địa điểm đã xoá (parties): chèn; sửa — mở lại / kéo dài dòng vai gắn địa điểm đã xoá, hoặc chuyển dòng sang địa điểm đã xoá; rút ngắn đi qua.
CREATE TRIGGER xoa_dd_pty_party_role BEFORE INSERT ON pty_party_role
WHEN EXISTS (SELECT 1 FROM v_loc_location_trash t WHERE t.location_id = NEW.location_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

CREATE TRIGGER xoa_dd_sua_pty_party_role BEFORE UPDATE ON pty_party_role
WHEN EXISTS (SELECT 1 FROM v_loc_location_trash t WHERE t.location_id = NEW.location_id)
  AND (NEW.location_id IS NOT OLD.location_id
    OR (NEW.valid_to_date IS NULL AND OLD.valid_to_date IS NOT NULL)
    OR NEW.valid_to_date > OLD.valid_to_date)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;

-- (4) Phân công gắn địa điểm đã xoá (dispatch).
CREATE TRIGGER xoa_dd_dsp_assignment BEFORE INSERT ON dsp_assignment
WHEN EXISTS (SELECT 1 FROM v_loc_location_trash t WHERE t.location_id = NEW.location_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
