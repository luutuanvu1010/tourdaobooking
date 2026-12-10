-- Migration 0228 — ADR-0257 (accepted 2026-12-10): đăng ký xong dùng ngay, Tour Đảo hậu kiểm sau — Task 1 của kế hoạch 2026-12-10 (phần dữ liệu, MỘT tệp).
-- Số: bản chính tới 0224; nhánh chưa gộp diem-den-ban-2 tới 0227, mot-loai-khach-ban-3 có 0225 (liệt kê migrations/ mọi nhánh cục bộ và nhánh xa ngày 10/12) ⇒ 0228.
-- Xây trên lỗ đang hở HC-5.19 (chủ cho phép, khoá xay_tren_cho_phep_adr_0257 ở docs/quyen-hoan.json): chỉ thêm cột có mặc định, hai bảng chỉ-thêm, một view, bốn trigger mới,
-- và dựng lại MỘT trigger (câu chốt) với các vế siết thêm và đúng một chỗ nới có tên. Không xoá dòng, không đổi số tiền nào; công tắc gieo TẮT nên lên bản không đổi hành vi.
-- KHÔNG đụng trigger cũ nào của `orders` (phán quyết điều phối 6: nhánh mot-loai-khach-ban-3 dựng lại orders_delivered_lock, orders_trash_frozen_update, orders_trash_frozen_booker);
-- không thêm cột vào `orders`. Không `CASE … END)` trong thân trigger (bẫy D1, ghi ở 0187).
-- HOÀN TÁC: D1 không có bước "down". Mã cũ không đọc cột, bảng mới; dấu chờ hậu kiểm chỉ có khi tác nhân mở tài khoản (công tắc bật). Lùi bản: tắt công tắc, «Đạt» hoặc «Ngưng»
-- hết danh sách trước (ADR-0257 mục Hoàn tác) — trigger đơn mới vẫn chặn trả sau cho bên còn dấu.

-- ===== (1) dang-ky — công tắc «Mở tài khoản ngay» (Đ7) =====
-- dk_policy chỉ-thêm (trigger dk_policy_no_update): ALTER không chạy trigger, mọi dòng đang có nhận 0 = TẮT. Mọi câu chèn dòng chính sách sau này phải chép cột này (câu
-- policy_switch_insert của src/modules/dang-ky/repository.ts chép nguyên từ cùng lần lưu — bài «chép ĐỦ mọi cột» của chinh-sach-route.test.ts đòi; quên thì công tắc về TẮT).
ALTER TABLE dk_policy ADD COLUMN auto_open INTEGER NOT NULL DEFAULT 0 CHECK (auto_open IN (0, 1));

-- ===== (2) staff — email đăng nhập (Đ6.1) =====
-- Chữ thường đã chuẩn hoá, chép từ danh tính email đã chứng minh của phiếu (dk_identity.subject); chỉ lô mở của tác nhân ghi (kiểm ở máy chủ). Khác email liên hệ của Danh bạ và
-- email lớp hai (ADR-0001, ADR-0074). Duy nhất khi có giá trị — chỉ mục một phần chỉ lọc «có giá trị», KHÔNG lọc trạng thái: tài khoản ngưng, ở Thùng rác vẫn giữ email.
-- Hạng N2. Không trigger tên staff_* / stf_* (bài src/migrations-n1.test.ts: trước migration siết B5 không có trigger siết của staff).
ALTER TABLE staff ADD COLUMN login_email TEXT CHECK (login_email IS NULL OR (login_email = lower(login_email) AND login_email = trim(login_email)
  AND length(login_email) BETWEEN 3 AND 200 AND instr(login_email, '@') > 1));
CREATE UNIQUE INDEX staff_login_email_uq ON staff(login_email) WHERE login_email IS NOT NULL;

-- ===== (3) parties — dấu «chờ hậu kiểm» của hồ sơ (Đ5.1) =====
-- Bảng CHỈ-THÊM, module chủ parties. Một dòng SET khi tác nhân mở tài khoản (mỗi hồ sơ tối đa một), một dòng CLEAR trỏ đúng dòng SET đó khi hậu kiểm «Đạt» (mỗi dòng SET
-- tối đa một). «Ngưng tài khoản» không gỡ dấu (cổng tiền vẫn chặn). Đối tác cũ, hồ sơ văn phòng tạo, hồ sơ sinh từ lệnh duyệt của người: không bao giờ có dòng.
-- Người làm (created_by) là chữ, không khoá ngoại (ADR-0003): mã tác nhân hoặc id tài khoản.
CREATE TABLE pty_post_review_mark (
  id          TEXT PRIMARY KEY,
  party_id    TEXT NOT NULL REFERENCES pty_party(id),
  kind        TEXT NOT NULL CHECK (kind IN ('SET', 'CLEAR')),
  clears_id   TEXT REFERENCES pty_post_review_mark(id),        -- CLEAR: dòng SET được gỡ; SET: NULL
  created_at  TEXT NOT NULL,
  created_by  TEXT,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT,
  CHECK ((kind = 'CLEAR') = (clears_id IS NOT NULL))
);
CREATE UNIQUE INDEX pty_post_review_mark_set_uq ON pty_post_review_mark(party_id) WHERE kind = 'SET';
CREATE UNIQUE INDEX pty_post_review_mark_clear_uq ON pty_post_review_mark(clears_id) WHERE kind = 'CLEAR';
CREATE TRIGGER pty_post_review_mark_clear_target BEFORE INSERT ON pty_post_review_mark
WHEN NEW.kind = 'CLEAR' AND NOT EXISTS (SELECT 1 FROM pty_post_review_mark s WHERE s.id = NEW.clears_id AND s.kind = 'SET' AND s.party_id = NEW.party_id)
BEGIN SELECT RAISE(ABORT, 'pty_post_review_clear_target: gỡ dấu chờ hậu kiểm phải trỏ đúng dấu đã đặt của chính hồ sơ'); END;
CREATE TRIGGER pty_post_review_mark_no_update BEFORE UPDATE ON pty_post_review_mark
BEGIN SELECT RAISE(ABORT, 'pty_post_review_append_only: dấu chờ hậu kiểm chỉ thêm dòng, không sửa'); END;
CREATE TRIGGER pty_post_review_mark_no_delete BEFORE DELETE ON pty_post_review_mark
BEGIN SELECT RAISE(ABORT, 'pty_post_review_append_only: dấu chờ hậu kiểm không xoá'); END;
-- Thùng rác (ADR-0164 Đ4, khuôn 0198): không đặt / gỡ dấu trên hồ sơ đã xoá.
CREATE TRIGGER xoa_hs_pty_post_review_mark BEFORE INSERT ON pty_post_review_mark
WHEN EXISTS (SELECT 1 FROM v_pty_party_trash t WHERE t.party_id = NEW.party_id)
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
-- View công bố (đọc xuyên module: billing, orders — kể cả trigger của orders, ADR-0024 điều 5): hồ sơ đang chờ hậu kiểm = có dòng SET chưa có dòng CLEAR. Chỉ khoá + mốc đặt.
CREATE VIEW v_pty_post_review_pending AS
  SELECT s.party_id AS party_id, s.created_at AS since FROM pty_post_review_mark s
  WHERE s.kind = 'SET' AND NOT EXISTS (SELECT 1 FROM pty_post_review_mark c WHERE c.kind = 'CLEAR' AND c.clears_id = s.id);

-- ===== (4) dang-ky — kết luận hậu kiểm (Đ4.3) =====
-- Bảng CHỈ-THÊM mới (không dùng dk_decision: CHECK loại và chỉ mục duy nhất theo loại). Ba kết luận: DAT («Đạt» — bắt buộc đã gọi số điện thoại), CAN_BO_SUNG («Cần bổ sung» — mã
-- các mục còn thiếu cách dấu phẩy, danh sách đóng kiểm ở máy chủ; làm được nhiều lần), NGUNG («Ngưng tài khoản»). Người kết luận là id tài khoản (chữ, không khoá ngoại).
CREATE TABLE dk_post_review (
  id               TEXT PRIMARY KEY,
  registration_id  TEXT NOT NULL REFERENCES dk_registration(id),
  outcome          TEXT NOT NULL CHECK (outcome IN ('DAT', 'CAN_BO_SUNG', 'NGUNG')),
  call_confirmed     INTEGER NOT NULL DEFAULT 0 CHECK (call_confirmed IN (0, 1)),
  reason_codes     TEXT CHECK (reason_codes IS NULL OR (reason_codes = upper(reason_codes) AND length(reason_codes) BETWEEN 2 AND 400 AND reason_codes NOT GLOB '*[^A-Z0-9_,]*')),
  decided_by       TEXT NOT NULL,
  decided_at       TEXT NOT NULL,
  created_at       TEXT NOT NULL,
  created_by       TEXT,
  updated_at       TEXT NOT NULL,
  updated_by       TEXT,
  CHECK (outcome <> 'DAT' OR call_confirmed = 1),
  CHECK ((outcome = 'CAN_BO_SUNG') = (reason_codes IS NOT NULL))
);
CREATE INDEX dk_post_review_registration_ix ON dk_post_review(registration_id, decided_at);
-- Câu chốt của lô kết luận (câu ĐẦU của lô — trigger làm hỏng cả lô): phiếu phải có quyết định DUYỆT do tác nhân ghi; đã có «Đạt» hay «Ngưng tài khoản» thì không kết luận nữa.
CREATE TRIGGER dk_post_review_guard BEFORE INSERT ON dk_post_review
BEGIN
  SELECT RAISE(ABORT, 'dk_post_review_not_agent: phiếu này không do máy mở tài khoản nên không có hậu kiểm')
    WHERE NOT EXISTS (SELECT 1 FROM dk_decision d WHERE d.registration_id = NEW.registration_id AND d.kind = 'DUYET' AND d.decided_by = 'TU_MO_TAI_KHOAN');
  SELECT RAISE(ABORT, 'dk_post_review_closed: phiếu đã có kết luận hậu kiểm cuối')
    WHERE EXISTS (SELECT 1 FROM dk_post_review r WHERE r.registration_id = NEW.registration_id AND r.outcome IN ('DAT', 'NGUNG'));
END;
CREATE TRIGGER dk_post_review_no_update BEFORE UPDATE ON dk_post_review
BEGIN SELECT RAISE(ABORT, 'dk_append_only: kết luận hậu kiểm chỉ thêm dòng mới'); END;
CREATE TRIGGER dk_post_review_no_delete BEFORE DELETE ON dk_post_review
BEGIN SELECT RAISE(ABORT, 'dk_append_only: kết luận hậu kiểm không xoá'); END;

-- ===== (5) dang-ky — câu chốt dk_decision_guard dựng lại (Đ2.2) =====
-- Thân CHÉP NGUYÊN bản mới nhất (0221 = 0174), thêm bảy vế tác nhân TRƯỚC vế «cùng người» và một chỗ nới có tên trong vế đó. Tác nhân = decided_by / verified_by là mã
-- 'TU_MO_TAI_KHOAN' (chữ, không khoá ngoại). Dòng chính sách hiệu lực đọc tại max(decided_at, giờ CSDL lúc chạy): tắt công tắc chặn cả lời gọi đang chạy (ADR mục Hoàn tác);
-- không có dòng hiệu lực ⇒ coi là tắt. «Phần tổ chức hoặc mã mời» = có dòng dk_submission_org của phiếu, hoặc invite_id / org_role_code / org_match_kind khác NULL (CÙNG định
-- nghĩa với kiểm ở máy chủ — sổ thi công, phán quyết 2). Mỗi vế một tiền tố thông báo riêng; điều (e), (f) của Đ1.2 (trùng số, email, liên hệ) kiểm ở máy chủ (trigger dang-ky
-- không đọc bảng parties, staff), chỉ mục duy nhất của số và email đăng nhập là lưới cuối.
DROP TRIGGER dk_decision_guard;
CREATE TRIGGER dk_decision_guard BEFORE INSERT ON dk_decision
BEGIN
  SELECT RAISE(ABORT, 'dk_decision_state: phiếu không còn ở bước chờ duyệt')
    WHERE NEW.kind = 'DUYET' AND (SELECT status FROM dk_registration WHERE id = NEW.registration_id) IS NOT 'CHO_DUYET';
  SELECT RAISE(ABORT, 'dk_decision_version: bản khai đã đổi sau khi mở màn duyệt')
    WHERE NEW.kind = 'DUYET' AND NEW.version IS NOT (SELECT current_version FROM dk_registration WHERE id = NEW.registration_id);
  SELECT RAISE(ABORT, 'dk_decision_no_match: chưa có kết luận Danh bạ cho phiếu')
    WHERE NEW.kind = 'DUYET' AND (SELECT match_kind FROM dk_registration WHERE id = NEW.registration_id) IS NULL;
  SELECT RAISE(ABORT, 'dk_decision_no_org_match: chưa có kết luận Danh bạ cho tổ chức của phiếu')
    WHERE NEW.kind = 'DUYET' AND (SELECT org_match_kind FROM dk_registration WHERE id = NEW.registration_id) IS NULL
      AND EXISTS (SELECT 1 FROM dk_submission_org o WHERE o.registration_id = NEW.registration_id AND o.version = NEW.version);
  SELECT RAISE(ABORT, 'dk_decision_not_verified: bản khai này chưa được xác minh đạt')
    WHERE NEW.kind = 'DUYET' AND (SELECT verified_by IS NULL OR verified_version IS NOT current_version FROM dk_registration WHERE id = NEW.registration_id);
  -- Vế tác nhân (ADR-0257 Đ2.2): người quyết là tác nhân.
  SELECT RAISE(ABORT, 'dk_decision_agent_flag: quyết định của máy không mang cờ Toàn quyền')
    WHERE NEW.kind = 'DUYET' AND NEW.decided_by IS 'TU_MO_TAI_KHOAN' AND NEW.super_admin_flag IS NOT 0;
  SELECT RAISE(ABORT, 'dk_decision_agent_switch: công tắc «Mở tài khoản ngay» đang tắt')
    WHERE NEW.kind = 'DUYET' AND NEW.decided_by IS 'TU_MO_TAI_KHOAN'
      AND (SELECT p.auto_open FROM dk_policy p WHERE p.valid_from_at <= max(NEW.decided_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ORDER BY p.valid_from_at DESC LIMIT 1) IS NOT 1;
  SELECT RAISE(ABORT, 'dk_decision_agent_org: phiếu có phần tổ chức hoặc mã mời — máy không mở')
    WHERE NEW.kind = 'DUYET' AND NEW.decided_by IS 'TU_MO_TAI_KHOAN'
      AND (EXISTS (SELECT 1 FROM dk_submission_org o WHERE o.registration_id = NEW.registration_id)
        OR EXISTS (SELECT 1 FROM dk_registration r WHERE r.id = NEW.registration_id
             AND (r.invite_id IS NOT NULL OR r.org_role_code IS NOT NULL OR r.org_match_kind IS NOT NULL)));
  SELECT RAISE(ABORT, 'dk_decision_agent_match: máy chỉ mở với kết luận Danh bạ «hồ sơ mới»')
    WHERE NEW.kind = 'DUYET' AND NEW.decided_by IS 'TU_MO_TAI_KHOAN' AND (SELECT match_kind FROM dk_registration WHERE id = NEW.registration_id) IS NOT 'NEW';
  SELECT RAISE(ABORT, 'dk_decision_agent_version: máy chỉ mở phiếu gửi lần đầu')
    WHERE NEW.kind = 'DUYET' AND NEW.decided_by IS 'TU_MO_TAI_KHOAN' AND NEW.version IS NOT 1;
  SELECT RAISE(ABORT, 'dk_decision_agent_verifier: máy chỉ quyết phiếu do chính máy xác minh')
    WHERE NEW.kind = 'DUYET' AND NEW.decided_by IS 'TU_MO_TAI_KHOAN'
      AND (SELECT verified_by FROM dk_registration WHERE id = NEW.registration_id) IS NOT 'TU_MO_TAI_KHOAN';
  -- Vế ngược: phiếu do tác nhân xác minh thì chỉ tác nhân quyết (kể cả Toàn quyền mang cờ cũng không).
  SELECT RAISE(ABORT, 'dk_decision_agent_only: phiếu do máy xác minh chỉ máy quyết')
    WHERE NEW.kind = 'DUYET' AND NEW.decided_by IS NOT 'TU_MO_TAI_KHOAN'
      AND (SELECT verified_by FROM dk_registration WHERE id = NEW.registration_id) IS 'TU_MO_TAI_KHOAN';
  -- «Cùng người» (0170): CHỖ NỚI CÓ TÊN DUY NHẤT — miễn khi người xác minh và người quyết CÙNG là mã tác nhân; mọi ca khác giữ nguyên.
  SELECT RAISE(ABORT, 'dk_decision_same_person: người duyệt phải khác người xác minh')
    WHERE NEW.kind = 'DUYET' AND NEW.super_admin_flag = 0 AND NEW.decided_by IS (SELECT verified_by FROM dk_registration WHERE id = NEW.registration_id)
      AND NOT (NEW.decided_by IS 'TU_MO_TAI_KHOAN' AND (SELECT verified_by FROM dk_registration WHERE id = NEW.registration_id) IS 'TU_MO_TAI_KHOAN');
  SELECT RAISE(ABORT, 'dk_activation_state: phiếu chưa được duyệt')
    WHERE NEW.kind = 'KICH_HOAT' AND (SELECT status FROM dk_registration WHERE id = NEW.registration_id) IS NOT 'DA_DUYET';
  SELECT RAISE(ABORT, 'dk_activation_done: tài khoản của phiếu đã kích hoạt')
    WHERE NEW.kind = 'KICH_HOAT' AND ((SELECT activated_at FROM dk_registration WHERE id = NEW.registration_id) IS NOT NULL
      OR EXISTS (SELECT 1 FROM dk_decision WHERE registration_id = NEW.registration_id AND kind = 'KICH_HOAT'));
  SELECT RAISE(ABORT, 'dk_activation_late: quá hạn đặt mã PIN, cần gửi lại lời mời')
    WHERE NEW.kind = 'KICH_HOAT' AND NOT COALESCE(NEW.decided_at <= (SELECT activation_deadline_at FROM dk_registration WHERE id = NEW.registration_id), 0);
END;

-- ===== (6) orders — lưới cuối của cổng tiền theo dấu chờ hậu kiểm (Đ5.4) =====
-- Trigger MỚI, tên mới (phán quyết điều phối 6). Đơn đã xác nhận (hoặc đang xác nhận) là trả sau (payment_term 'CREDIT') hoặc mang «Trả lúc check-in» (dòng hiệu lực bật của
-- ord_checkin_payment, cùng module) mà bên đặt nằm trong view công bố v_pty_post_review_pending của parties (cạnh orders → parties có sẵn) ⇒ chặn. Gắn CẢ cột trạng thái LẪN
-- cột bên đặt (các trigger «Trả lúc check-in» 0187, 0194 chỉ gắn trạng thái nên không bắt đổi bên đặt trên đơn đã xác nhận), thêm payment_term, credit_basis (cột quyết kiểu trả).
-- Nháp và đơn huỷ không xét (máy chủ chặn lúc lưu — Task 4). Không trigger trên ord_checkin_payment: ord_checkin_payment_draft_only (0187) cấm chèn khi đơn đã rời nháp.
CREATE TRIGGER orders_cho_hau_kiem_ins BEFORE INSERT ON orders
WHEN NEW.status = 'confirmed'
  AND (NEW.payment_term IS 'CREDIT'
    OR (SELECT c.enabled FROM ord_checkin_payment c WHERE c.order_id = NEW.id ORDER BY c.valid_from_at DESC LIMIT 1) IS 1)
  AND EXISTS (SELECT 1 FROM v_pty_post_review_pending h WHERE h.party_id = NEW.booker_party_id)
BEGIN SELECT RAISE(ABORT, 'cho_hau_kiem: bên đặt đang chờ Tour Đảo hậu kiểm — chưa được trả sau hay «Trả lúc check-in»'); END;
CREATE TRIGGER orders_cho_hau_kiem_upd BEFORE UPDATE OF status, booker_party_id, payment_term, credit_basis ON orders
WHEN NEW.status = 'confirmed'
  AND (NEW.payment_term IS 'CREDIT'
    OR (SELECT c.enabled FROM ord_checkin_payment c WHERE c.order_id = NEW.id ORDER BY c.valid_from_at DESC LIMIT 1) IS 1)
  AND EXISTS (SELECT 1 FROM v_pty_post_review_pending h WHERE h.party_id = NEW.booker_party_id)
BEGIN SELECT RAISE(ABORT, 'cho_hau_kiem: bên đặt đang chờ Tour Đảo hậu kiểm — chưa được trả sau hay «Trả lúc check-in»'); END;
