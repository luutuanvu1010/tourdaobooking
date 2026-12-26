// Danh sách kiểm bất biến dữ liệu của scripts/audit-invariants.mjs — TỆP THUẦN (chỉ dữ liệu, không I/O, không process.exit) để
// `src/audit-invariants.test.ts` chạy CHÍNH các câu SQL này trên schema đầy đủ bằng node:sqlite (cùng một nguồn với script chạy trên D1, không chép tay).
//
// Mỗi kiểm = một câu SQL trả SỐ dòng vi phạm (0 = đạt), hoặc (mode 'rows') mỗi dòng kết quả là một vi phạm (PRAGMA).
//   level 'fail'               vi phạm → đỏ (thoát mã 1);
//   level 'warn-unless-strict' cảnh báo, ĐỎ khi chạy --strict (khoảng giữa hai lần phát hành N1; dùng --strict sau lần phát hành 2);
//   level 'warn'               cảnh báo VĨNH VIỄN, không bao giờ đỏ kể cả --strict (tình trạng nghiệp vụ hợp lệ, cần người rà soát).
//   note                       (tuỳ chọn) chữ giải thích khi vi phạm ở mức cảnh báo; thiếu thì dùng chữ mặc định của mức đó.
//   dem                        (tuỳ chọn, sổ đại lý đợt 2) hàm `(dòng kết quả) => số vi phạm` cho kiểm cần SỐ TÍNH LẠI (hoa hồng, giá vốn, trần giảm giá): câu SQL chỉ đọc
//                              dữ liệu thô, phép tính đi qua chính hàm thuần của máy chủ (scripts/audit-thuong-mai.mjs — viết công thức trong SQL là đường tính thứ hai,
//                              Hiến chương 5.4). Script và bài kiểm đếm bằng CÙNG một hàm `demViPham` dưới đây.

import { demRBil2, demRBilPd1, dsLa1, dsLa4w, dsRBil2w, dsRORDDC1 } from "./audit-thuong-mai.mjs";
import { cotTienTheoBang } from "./cot-tien.mjs";
import { KHAI } from "./xoa-han/khai.mjs";

const OPEN_ADMIN = `SELECT s.id FROM staff s JOIN stf_permission p ON p.staff_id = s.id AND p.permission_type_code = 'ADMIN' AND p.valid_to_at IS NULL WHERE s.active = 1`;
// `boHuy` (ADR-0148, migration 0126): bảng có dấu huỷ `voided_at` — dòng đã huỷ không giữ chỗ (cùng nghĩa trigger chồng ngày của bảng đó). Bảng khác không truyền.
const overlap = (table, keyCols, from, boHuy = false) =>
  `SELECT count(*) FROM ${table} a JOIN ${table} b ON a.id < b.id AND ${keyCols.map((c) => `IFNULL(a.${c}, '') = IFNULL(b.${c}, '')`).join(" AND ")}
   AND NOT (COALESCE(a.valid_to_date, '9999-12-31') < b.${from} OR a.${from} > COALESCE(b.valid_to_date, '9999-12-31'))${boHuy ? " AND a.voided_at IS NULL AND b.voided_at IS NULL" : ""}`;
/** Dòng mức / gắn chưa huỷ (ADR-0148, migration 0126): R-PRC-2/5 chỉ xét dòng còn có thể áp — dòng huỷ không bao giờ áp, và không có ngày kết thúc sẽ báo giả mãi. */
const CHUA_HUY = (x) => `${x}.voided_at IS NULL`;

/**
 * Điều kiện "hồ sơ của dòng phân công `a` có tài khoản còn quyền để làm người phụ trách đang hiệu lực" (dùng chung cho R-DSP-2a/2b) — đúng tập quyền
 * `dispatch/rules.ts:checkAssignee` chấp nhận: `SALES`/`ADMIN`/`SUPER_ADMIN` (cấp đầy đủ, `order.modify`) hoặc `FIELD` (cấp hẹp, `order.money.edit` phạm vi
 * `assigned` — ADR-0014 điều 6, Phase B) VÀ tài khoản đó KHÔNG đang có quyền `PARTNER` còn hiệu lực (ADR-0030 S20-5: tài khoản LAI — còn Đối tác kèm quyền
 * khác — không đủ điều kiện, khớp `checkAssignee` gọi `holdsPartner`). `extra` thu hẹp thêm (vd ` AND s.active = 1`). Alias `a` là dòng `dsp_assignment`
 * của câu ngoài.
 */
const handlerAccountEligible = (extra = "") =>
  `EXISTS (SELECT 1 FROM staff s JOIN stf_permission p ON p.staff_id = s.id AND p.permission_type_code IN ('SALES', 'ADMIN', 'FIELD', 'SUPER_ADMIN') AND p.valid_to_at IS NULL WHERE s.party_id = a.party_id${extra}
     AND NOT EXISTS (SELECT 1 FROM stf_permission pp WHERE pp.staff_id = s.id AND pp.permission_type_code = 'PARTNER' AND pp.valid_to_at IS NULL))`;

/**
 * "Giấy tờ xe `d` đang hiện hành" — NGUYÊN VĂN hằng `HIEN_HANH` của `src/modules/van-chuyen/repository.ts` (màn giấy tờ xe, danh sách "sắp hết hạn" đọc
 * bằng chính đoạn này). Hằng đó KHÔNG export (export phải sửa repository.ts — ngoài phạm vi việc siết K-01), nên chép chữ — `src/audit-invariants.test.ts` đọc repository.ts và đỏ khi hai bản
 * lệch nhau (một luật "hiện hành", không hai). Alias bắt buộc: `d` (dòng đang xét), `n` (dòng gia hạn) — câu dùng đoạn này không đặt alias `n` khác.
 */
const HIEN_HANH_GIAY_TO_XE = "(d.voided_at IS NULL AND NOT EXISTS (SELECT 1 FROM vc_vehicle_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL))";

/**
 * Số khách HIỆU LỰC của dịch vụ alias `s` (ADR-0047 L-A1): phần tử của CHÍNH dịch vụ trong `after_json` của dòng điều chỉnh gần nhất (có chắn JSON hỏng),
 * không thì số đã lưu. MỘT đoạn cho R-ORD-9 và R-VC-3, R-VC-7 (ADR-0049 kế hoạch mục 4 điểm 11 — không chép lần hai). Alias nội bộ: a, b, je.
 * `loai` = các loại khách được cộng; MẶC ĐỊNH cả bốn loại (câu chữ của các kiểm cũ giữ nguyên từng byte); R-ORD-16w (ADR-0114 D3) chỉ cộng `adult` + `senior` (người đi kèm trẻ em).
 */
const TAT_CA_LOAI_KHACH = ["adult", "child", "senior", "infant"];
const soKhachHieuLuc = (s, loai = TAT_CA_LOAI_KHACH) => `COALESCE(
            (SELECT ${loai.map((f) => `json_extract(je.value, '$.pax.${f}')`).join(" + ")}
               FROM order_money_adjustment a, json_each(CASE WHEN json_valid(a.after_json) AND json_type(a.after_json) = 'array' THEN a.after_json ELSE '[]' END) je
               WHERE a.order_id = ${s}.order_id AND a.seq = (SELECT MAX(seq) FROM order_money_adjustment b WHERE b.order_id = ${s}.order_id) AND json_extract(je.value, '$.serviceId') = ${s}.id
               LIMIT 1),
            ${loai.map((f) => `${s}.pax_${f}`).join(" + ")})`;
/**
 * Số người HIỆU LỰC của CHẶNG alias `l` thuộc dịch vụ alias `s` — CÙNG NGHĨA `soNguoiChang` (src/shared/so-nguoi-chang.ts; ADR-0054 D10.3): chặng VỀ có `pax_override`
 * → min(số riêng, số khách hiệu lực của dịch vụ); còn lại = số khách hiệu lực. MỘT đoạn cho R-VC-3 (L-D1) và R-VC-7 — không viết bộ đọc `after_json` thứ hai.
 */
const soNguoiChangSql = (l, s) => `(CASE WHEN ${l}.direction = 'RETURN' AND ${l}.pax_override IS NOT NULL THEN min(${l}.pax_override, ${soKhachHieuLuc(s)}) ELSE ${soKhachHieuLuc(s)} END)`;
/** Mốc "bây giờ" dạng ISO UTC đúng khuôn `toISOString()` (so chuỗi với valid_from_at / created_at). */
const BAY_GIO_ISO = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
/** Mili-giây "bây giờ" (so với *_ms của vc_trip). */
const BAY_GIO_MS = "(CAST(strftime('%s', 'now') AS INTEGER) * 1000)";
/**
 * Tài xế đang lái `dr` (dòng vc_trip_driver) KHÔNG đạt LC-12 cho chuyến `t` / xe `v` — cùng nghĩa `kiemLai` (src/shared/dieu-phoi-kiem.ts): không có GPLX HIỆN
 * HÀNH còn hạn tới hết ngày VN của giờ kết thúc dự kiến mà hạng (dòng số khách đang hiệu lực) chở đủ số chỗ của xe (NULL = không giới hạn).
 */
const TAI_XE_KHONG_DAT = `NOT EXISTS (
    SELECT 1 FROM pty_person_document g
     WHERE g.party_id = dr.driver_party_id AND g.document_type_code = 'GPLX' AND g.voided_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM pty_person_document gn WHERE gn.previous_id = g.id AND gn.voided_at IS NULL)
       AND (g.expiry_date IS NULL OR g.expiry_date >= date(t.planned_end_ms / 1000, 'unixepoch', '+7 hours'))
       AND EXISTS (SELECT 1 FROM vc_license_capacity c WHERE c.license_class_code = g.license_class_code
             AND c.valid_from_at = (SELECT max(c2.valid_from_at) FROM vc_license_capacity c2 WHERE c2.license_class_code = g.license_class_code AND c2.valid_from_at <= ${BAY_GIO_ISO})
             AND (c.max_passengers IS NULL OR c.max_passengers >= v.passenger_capacity)))`;
/**
 * Hành động nhật ký của LỆNH CHUYẾN — mỗi dòng có ĐÚNG một `vc_trip_event` cùng id (dấu lệnh). KHÔNG gồm `trip_appt_*` (ADR-0051 — mốc giờ hẹn, không phải
 * sự kiện chuyến), `trip_reason_*`, `dispatch_policy_changed`… (danh mục / chính sách — không có chuyến).
 */
const HANH_DONG_CO_SU_KIEN = [
  "trip_created", "trip_edited", "trip_cancelled", "trip_allocated", "trip_allocation_removed", "trip_allocation_moved", "trip_passengers_synced", "trip_stops_synced", "trip_departed",
  "trip_stop_arrived", "trip_passenger_boarded", "trip_passenger_no_show", "trip_passenger_cancelled_at_stop", "trip_passenger_dropped", "trip_stops_reordered",
  "trip_ended", "trip_ended_interrupted",
  // ADR-0097 (gói A1, V3-B): sự kiện điều chỉnh có lý do của văn phòng.
  "trip_allocation_corrected", "trip_departure_revoked",
  // ADR-0104 Đ2.9 (NT-12): khúc của máy đồng bộ chuyến theo đơn — nhật ký + sự kiện ALLOCATION_ORDER_SYNCED cùng dấu lệnh của khúc.
  "trip_order_synced",
];

// ---- Sổ đại lý đợt 1 (đặc tả 2026-10-08 §9) — đoạn dùng chung của R-PRC-*, R-ORD-T*, R-KY-* ----
/** "Hôm nay" giờ Việt Nam, dạng YYYY-MM-DD — cùng chữ với R-PTY-6 và migration (`date('now')` trần là UTC, lệch 7 giờ quanh nửa đêm). */
const HOM_NAY_VN = "date('now', '+7 hours')";
/** Dòng của bảng mức / điều khoản alias `x` CHƯA HẾT HẠN (còn mở, hoặc ngày kết thúc từ hôm nay trở đi). Dòng đã đóng là lịch sử chỉ-thêm, không sửa được ⇒ không báo mãi. */
const CHUA_HET_HAN = (x) => `(${x}.valid_to_date IS NULL OR ${x}.valid_to_date >= ${HOM_NAY_VN})`;
/**
 * Hết ân hạn của R-ORD-T1 = mốc (`ord_audit_cutoff` dòng 'R-ORD-T1' = lúc áp migration 0090) + 60 phút, dạng số ngày Julian. MỘT hằng cho cả lỗi (R-ORD-T1: từ mốc này
 * trở đi) lẫn cảnh báo (R-ORD-T1w: trước mốc này) để hai câu không lệch nhau chỗ chia vùng. `julianday` ở CẢ HAI vế so giờ: chuỗi ISO có `Z` của máy chủ không so thô
 * với `datetime()` được; modifier `'+60 minutes'` cộng bằng số nguyên mili-giây nên đúng ngưỡng không sai một nhịp dấu phẩy động. Thiếu dòng mốc ⇒ NULL (R-ORD-T1 tự báo lỗi).
 */
const HET_AN_HA_T1 = "julianday((SELECT cutoff_at FROM ord_audit_cutoff WHERE code = 'R-ORD-T1'), '+60 minutes')";
/** Lúc xác nhận của đơn alias `o` dạng ngày Julian; đơn không có mốc xác nhận (chèn thẳng bằng SQL) lấy lúc tạo — như R-ORD-15. */
const LUC_XAC_NHAN = (o) => `julianday(COALESCE(${o}.confirmed_at, ${o}.created_at))`;
/** Số bản chụp HIỆN HÀNH của dòng dịch vụ alias `s`: bản chưa bị bản nào khác trỏ `supersedes_id` tới. Alias nội bộ: t, n. */
const SO_BAN_CHUP_HIEN_HANH = (s) =>
  `(SELECT count(*) FROM ord_service_terms t WHERE t.order_service_id = ${s}.id AND NOT EXISTS (SELECT 1 FROM ord_service_terms n WHERE n.supersedes_id = t.id))`;
/** Bản chụp HIỆN HÀNH (chưa bị bản nào trỏ `supersedes_id` tới) — vị từ trên alias `t` của ord_service_terms. Alias nội bộ: n. */
const CHUP_HIEN_HANH = (t) => `NOT EXISTS (SELECT 1 FROM ord_service_terms n WHERE n.supersedes_id = ${t}.id)`;
/**
 * Dòng cấu hình con của R-CH-XOA-1 (ADR-0238 Phần 3, ruling 7): MỖI trigger chặn chèn (`da_xoa:`) của migration 0199 trên bảng có cột thời điểm tạo, đúng thứ tự trong tệp —
 * [bảng con (alias c), view Thùng rác (alias t), điều kiện nối, cột phân loại]. Điều kiện chép từ WHEN của trigger, NEW. ⇒ c.; bài src/audit-invariants.test.ts dựng lại danh sách từ
 * chính 0199 và so từng chữ (thêm trigger mà quên đây ⇒ đỏ). Thiếu: `catalog_override` (không cột thời điểm tạo — R-CTL-XOA-1 canh).
 */
// ADR-0267 bản một (migration 0237): năm bảng dấu «đã xoá» và các bảng con CÓ trigger chặn chèn — [bảng con, view dấu, điều kiện nối]. Dùng ở R-VH-XOA-5, R-VH-XOA-7.
const BANG_DAU_BAN_MOT = [["vc_trip_trash", "trip_id"], ["loc_destination_trash", "destination_code"], ["loc_zone_trash", "zone_code"], ["ctl_group_trash", "group_code"], ["ctl_attribute_trash", "attribute_code"]];
const CON_BAN_MOT = [
  ["vc_trip_cost_line", "v_vc_trip_trash", "t.trip_id = c.trip_id"],
  ["vc_trip_event", "v_vc_trip_trash", "t.trip_id IN (c.trip_id, c.related_trip_id)"],
  ["vc_trip_allocation", "v_vc_trip_trash", "t.trip_id = c.trip_id"],
  ["vc_trip_driver", "v_vc_trip_trash", "t.trip_id = c.trip_id"],
  ["vc_trip_stop", "v_vc_trip_trash", "t.trip_id = c.trip_id"],
  ["vc_transfer_request", "v_vc_trip_trash", "t.trip_id IN (c.from_trip_id, c.to_trip_id)"],
  ["vc_trip_departure_waiver", "v_vc_trip_trash", "t.trip_id = c.trip_id"],
  ["loc_location", "v_loc_destination_trash", "t.destination_code = c.destination_code"],
  ["ctl_group", "v_loc_destination_trash", "t.destination_code = c.destination_code"],
  ["ctl_sales_pause", "v_ctl_group_trash", "t.group_code = c.group_code"],
  ["ctl_seasonal_price", "v_ctl_group_trash", "t.group_code = c.group_code"],
  ["ctl_price_policy", "v_ctl_group_trash", "t.group_code = c.group_code"],
  ["ctl_group_ticket_source", "v_ctl_group_trash", "t.group_code = c.group_code"],
  ["prc_commission_rule", "v_ctl_group_trash", "t.group_code = c.group_code"],
  ["prc_supply_term", "v_ctl_group_trash", "t.group_code = c.group_code"],
  ["prc_sales_block", "v_ctl_group_trash", "t.group_code = c.group_code"],
  ["ctl_attribute_value", "v_ctl_attribute_trash", "t.attribute_code = c.attribute_code"],
];
const CON_CAU_HINH_0199 = [
  ["ctl_service_group", "v_ctl_service_trash", "t.catalog_code = c.service_code", null],
  ["ctl_service_transfer_rule", "v_ctl_service_trash", "t.catalog_code = c.service_code", null],
  ["ctl_attribute_assignment", "v_ctl_service_trash", "t.catalog_code = c.service_code", null],
  ["ctl_sales_pause", "v_ctl_service_trash", "t.catalog_code = c.catalog_code", null],
  ["ctl_seasonal_price", "v_ctl_service_trash", "t.catalog_code = c.catalog_code", null],
  ["ctl_service_ticket_flag", "v_ctl_service_trash", "t.catalog_code = c.code", "c.scope = 'SERVICE'"],
  ["ctl_service_ticket_source", "v_ctl_service_trash", "t.catalog_code = c.code", null],
  ["ctl_service_detail", "v_ctl_service_trash", "t.catalog_code = c.code", null],
  ["ctl_service_support_phone", "v_ctl_service_trash", "t.catalog_code = c.code", null],
  ["prc_commission_rule", "v_ctl_service_trash", "t.catalog_code = c.catalog_code", null],
  ["prc_supply_term", "v_ctl_service_trash", "t.catalog_code = c.catalog_code", null],
  ["prc_sales_block", "v_ctl_service_trash", "t.catalog_code = c.catalog_code", null],
  ["prc_transfer_fee_program_scope", "v_ctl_service_trash", "t.catalog_code = c.catalog_code", null],
  ["prc_transfer_fee_condition", "v_ctl_service_trash", "t.catalog_code = c.value", "c.key_code = 'SERVICE'"],
  ["ord_service_confirm_flag", "v_ctl_service_trash", "t.catalog_code = c.code", "c.scope = 'SERVICE'"],
  ["ord_checkin_service_rule", "v_ctl_service_trash", "t.catalog_code = c.target_code", "c.target_kind = 'SERVICE'"],
  ["vdt_batch", "v_ctl_service_trash", "t.catalog_code = c.catalog_code", null],
  ["pty_party_role", "v_pty_role_type_trash", "t.role_type_code = c.role_type_code", null],
  ["prc_beneficiary_role", "v_pty_role_type_trash", "t.role_type_code = c.role_type_code", null],
  ["dsp_assignment", "v_pty_role_type_trash", "t.role_type_code = c.role_type_code", null],
  ["dk_registration", "v_pty_role_type_trash", "t.role_type_code IN (c.role_code, c.org_role_code)", null],
  ["dk_role_slot", "v_pty_role_type_trash", "t.role_type_code = c.role_code", null],
  ["dk_policy", "v_pty_role_type_trash", "instr(',' || c.open_role_codes || ',', ',' || t.role_type_code || ',') > 0", null],
  ["prc_transfer_fee_condition", "v_prc_rate_tier_trash", "t.tier_code = c.value", "c.key_code = 'TIER'"],
  ["prc_commission_rule", "v_prc_commission_rule_trash", "t.rule_id = c.replaces_id", null],
  ["prc_commission_rule_pax", "v_prc_commission_rule_trash", "t.rule_id = c.rule_id", null],
];
/** Mốc của một kiểm định kỳ sổ tiền (`bil_audit_cutoff`, khuôn 0080). Các mốc của 0112 cùng một lúc áp: R-BIL-2, R-BIL-5, R-BIL-12, R-BIL-16. */
const MOC_BIL = (code) => `(SELECT cutoff_at FROM bil_audit_cutoff WHERE code = '${code}')`;
/** Phiếu `p` còn hiệu lực (không bị phiếu nào đảo). Alias nội bộ: xp. */
const PHIEU_HIEU_LUC = (p) => `NOT EXISTS (SELECT 1 FROM bil_posting xp WHERE xp.reverses_posting_id = ${p}.id)`;
/** Một dòng bản chụp alias `t` thành JSON đúng tên cột của `TermRowDb` (thêm `supersedes_id` để hàm đếm đi ngược chuỗi). Không phép tính tiền. */
const CHUP_JSON = (t) => `json_object('id', ${t}.id, 'order_service_id', ${t}.order_service_id, 'beneficiary_party_id', ${t}.beneficiary_party_id,
               'commission_status', ${t}.commission_status, 'missing_reason', ${t}.missing_reason, 'commission_kind', ${t}.commission_kind,
               'commission_rate_bp', ${t}.commission_rate_bp, 'commission_per_pax', ${t}.commission_per_pax, 'commission_rule_id', ${t}.commission_rule_id,
               'supply_status', ${t}.supply_status, 'seller_party_id', ${t}.seller_party_id, 'supplier_party_id', ${t}.supplier_party_id, 'cost_rate_bp', ${t}.cost_rate_bp,
               'supply_term_id', ${t}.supply_term_id, 'source', ${t}.source, 'captured_date', ${t}.captured_date, 'supersedes_id', ${t}.supersedes_id,
               'pax_adult', (SELECT px.adult_amount FROM ord_service_terms_pax px WHERE px.terms_id = ${t}.id), 'pax_child', (SELECT px.child_amount FROM ord_service_terms_pax px WHERE px.terms_id = ${t}.id),
               'pax_senior', (SELECT px.senior_amount FROM ord_service_terms_pax px WHERE px.terms_id = ${t}.id))`; // ba số theo loại của ADR-0133 (null = bản chụp không có) — `banChupTuDb` đọc cùng tên cột
/**
 * Cột DỮ LIỆU THÔ của một dòng dịch vụ alias `s` cho hàm đếm ở scripts/audit-thuong-mai.mjs (`tienDichVu`, `banChupCua`): khoá, tên, đơn vị, số khách đã lưu, dòng tiền
 * đã lưu (JSON), `after_json` của dòng điều chỉnh số khách GẦN NHẤT của đơn (cùng chọn như `getLatestAdjustment`), bản chụp hiện hành (JSON đúng tên cột của
 * `TermRowDb`). Không phép tính tiền nào ở đây. Alias nội bộ: i, a, t, n.
 */
const COT_DICH_VU = (s) => `${s}.id AS dv, ${s}.name AS ten, ${s}.unit AS unit, ${s}.catalog_code AS catalog_code,
       json_object('adult', ${s}.pax_adult, 'child', ${s}.pax_child, 'senior', ${s}.pax_senior, 'infant', ${s}.pax_infant) AS pax,
       (SELECT json_group_array(json_object('paxCode', i.pax_code, 'catalogPrice', i.catalog_price, 'unitPrice', i.unit_price, 'lineTotal', i.line_total, 'quantity', i.quantity, 'seasonalIncrease', i.seasonal_increase))
          FROM order_item i WHERE i.service_id = ${s}.id) AS items,
       (SELECT a.after_json FROM order_money_adjustment a WHERE a.order_id = ${s}.order_id ORDER BY a.seq DESC LIMIT 1) AS after_json,
       (SELECT ${CHUP_JSON("t")} FROM ord_service_terms t WHERE t.order_service_id = ${s}.id AND ${CHUP_HIEN_HANH("t")}) AS chup`;
/** ADR-0283 (đơn theo luật sổ MỚI): cột mã đơn `cot` là đơn mang dấu 1. Ở đơn đó sổ không ghi tiền khách trả đối tác nên các luật «đã thu bán lẻ = phải thu» không áp. */
const LA_DON_LUAT_MOI = (cot) => `EXISTS (SELECT 1 FROM orders lm WHERE lm.id = ${cot} AND lm.agent_ledger_basis IS 1)`;

/**
 * Dữ liệu cho R-BIL-2 / R-BIL-2w: một dòng mỗi (phiếu «Đã giao» còn hiệu lực, dòng dịch vụ của đơn). `vung` = điều kiện so mốc R-BIL-2 trên `p.created_at` (cùng mốc chia
 * hai nửa). `chu` = mọi hồ sơ từng là công ty chủ (như R-BIL-S9); `dong_phieu` = dòng HOA_HONG / GIA_VON GỐC của phiếu; `dong_don` = MỌI dòng HOA_HONG / GIA_VON của đơn
 * (mọi phiếu, cả dòng đảo — nửa trước mốc cộng cả phiếu điều chỉnh, M1 = A). `luat_moi` = 1 ở đơn theo luật sổ mới (ADR-0283 Đ5: phiếu không có dòng hoa hồng, chỉ so giá vốn). Alias nội bộ: p, o, s, l, r, lm.
 */
const DU_LIEU_R_BIL_2 = (vung) => `SELECT p.id AS phieu, o.order_code AS ma_don, CASE WHEN p.created_at >= ${MOC_BIL("R-BIL-2")} THEN 1 ELSE 0 END AS sau_moc,
       ${LA_DON_LUAT_MOI("p.order_id")} AS luat_moi,
       (SELECT json_group_array(r.party_id) FROM pty_party_role r WHERE r.role_type_code = 'OWNER_COMPANY') AS chu,
       (SELECT json_group_array(json_object('kind', l.kind_code, 'dv', l.order_service_id, 'no', l.debtor_party_id, 'co', l.creditor_party_id, 'so', l.amount))
          FROM bil_debt_line l WHERE l.posting_id = p.id AND l.reverses_line_id IS NULL AND l.kind_code IN ('HOA_HONG', 'GIA_VON')) AS dong_phieu,
       (SELECT json_group_array(json_object('kind', l.kind_code, 'no', l.debtor_party_id, 'co', l.creditor_party_id, 'so', l.amount))
          FROM bil_debt_line l WHERE l.order_id = p.order_id AND l.kind_code IN ('HOA_HONG', 'GIA_VON')) AS dong_don,
       ${COT_DICH_VU("s")}
     FROM bil_posting p JOIN orders o ON o.id = p.order_id JOIN order_service s ON s.order_id = p.order_id
     WHERE p.kind_code = 'DELIVERED' AND ${PHIEU_HIEU_LUC("p")} AND p.created_at ${vung} ${MOC_BIL("R-BIL-2")}
     ORDER BY p.id, s.sort_order, s.id`;
/**
 * Dữ liệu cho R-ORD-DC1 / R-ORD-DC1w: một dòng mỗi dòng dịch vụ của đơn ĐÃ XÁC NHẬN (chưa huỷ), có bản chụp hiện hành mang người hưởng — không lọc «có giảm giá» trong SQL (phải thu / giảm giá chỉ so bằng hàm thuần, bài
 * `src/phai-thu-mot-ham.test.ts` H1; giảm giá đã lưu 0 thì cách đọc lúc Xác nhận không vượt nên hàm đếm tự bỏ qua). `vung` so lúc xác
 * nhận (`LUC_XAC_NHAN`) với mốc `ord_audit_cutoff` 'R-ORD-DC1' (0112). `chuoi` = MỌI bản chụp của dòng dịch vụ (hàm đếm lấy bản TỰ ĐỘNG gần nhất của chuỗi —
 * Ruling R-P25, I-1 người kiểm Task 10+11). Alias nội bộ: o, s, t, n, c.
 */
const DU_LIEU_R_ORD_DC1 = (vung) => `SELECT o.id AS don, o.order_code AS ma_don, o.discount AS giam_gia, ${COT_DICH_VU("s")},
       (SELECT json_group_array(${CHUP_JSON("c")}) FROM ord_service_terms c WHERE c.order_service_id = s.id) AS chuoi
     FROM orders o JOIN order_service s ON s.order_id = o.id
     WHERE o.status = 'confirmed'
       AND EXISTS (SELECT 1 FROM ord_service_terms t WHERE t.order_id = o.id AND t.beneficiary_party_id IS NOT NULL AND ${CHUP_HIEN_HANH("t")})
       AND ${LUC_XAC_NHAN("o")} ${vung} julianday((SELECT cutoff_at FROM ord_audit_cutoff WHERE code = 'R-ORD-DC1'))
     ORDER BY o.id, s.sort_order, s.id`;
/** Số dòng của bảng tiền `bang` thuộc tháng ĐÃ KHOÁ mà ghi (created_at) SAU lúc khoá tháng đó (closed_at). So giờ bằng `julianday` hai vế. Alias nội bộ: x, k. */
const GHI_SAU_KHOA = (bang) =>
  `(SELECT count(*) FROM ${bang} x JOIN ky_period_close k ON k.period = substr(x.occurred_date, 1, 7) WHERE julianday(x.created_at) > julianday(k.closed_at))`;

/**
 * Cột hạng N3 (Hiến chương 5.20) → kiểm nào dò cột đó trong audit_log.detail. `src/audit-invariants.test.ts` đòi tập khoá BẰNG tập cột BẢNG hạng N3 của
 * docs/data-dictionary.json (khoá hangDuLieu) — thêm cột N3 mà quên ở đây ⇒ đỏ. `chuanHoa: true` = so detail đã bỏ khoảng trắng . - / và viết HOA (cột đã chuẩn
 * hoá như number_key). N4 (bí mật xác thực) KHÔNG dò ở đây: phải so từng giá trị băm với mọi dòng nhật ký — quá nặng cho bước kiểm của `npm run trien-khai`;
 * N4 dò ở bài chạy cả ứng dụng (tests/audit/nhat-ky-hang.mjs).
 */
export const COT_N3_NHAT_KY = {
  "abg_photo.content_hash": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0232: băm Ảnh bàn giao — nhật ký chỉ mang mã ảnh
  "abg_photo.thumb_key": { kiem: "R-PD-1", chuanHoa: false }, // khoá kho R2 Ảnh bàn giao — không bao giờ vào nhật ký
  "abg_photo.view_key": { kiem: "R-PD-1", chuanHoa: false },
  "abg_photo.hidden_reason": { kiem: "R-PD-1", chuanHoa: false }, // lý do ẩn nằm ở dòng ảnh — nhật ký chỉ mang mã ảnh
  "abg_photo.purge_note": { kiem: "R-PD-1", chuanHoa: false }, // lý do xoá (chữ) nằm ở dòng ảnh — nhật ký chỉ mang mã lý do
  "fbk_attachment.content_hash": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0144: băm tệp kèm vé hỗ trợ — nhật ký chỉ mang mã tệp
  "abg_purge_file.storage_key": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0288: khoá tệp chờ gỡ của đơn đã xoá hẳn — không vào nhật ký
  "bil_purge_file.storage_key": { kiem: "R-PD-1", chuanHoa: false },
  "aud_purge_file.storage_key": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0291: khoá tệp chờ gỡ của bản ghi đã xoá hẳn
  "bil_receipt_proof.content_hash": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0196: băm ảnh biên lai — nhật ký chỉ mang mã ảnh
  "bil_receipt_proof.storage_key": { kiem: "R-PD-1", chuanHoa: false }, // khoá kho R2 biên lai — không bao giờ vào nhật ký
  "bil_remittance_proof.content_hash": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0182 phần B: băm ảnh biên lai khoản nộp — nhật ký chỉ mang mã ảnh
  "bil_remittance_proof.storage_key": { kiem: "R-PD-1", chuanHoa: false }, // khoá kho R2 biên lai khoản nộp — không bao giờ vào nhật ký
  "fbk_attachment.storage_key": { kiem: "R-PD-1", chuanHoa: false }, // khoá kho R2 vé hỗ trợ — không bao giờ vào nhật ký
  "pty_attachment.content_hash": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0123 (lát H-2 Gói 2): băm ảnh giấy tờ — nhật ký chỉ mang mã tệp
  "pty_attachment.storage_key": { kiem: "R-PD-1", chuanHoa: false }, // khoá kho R2 — không bao giờ vào nhật ký
  "pty_registration_attachment.content_hash": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0208 Đ1 (migration 0171): băm tệp chờ của phiếu đăng ký — nhật ký chỉ mang mã phiếu
  "pty_registration_attachment.storage_key": { kiem: "R-PD-1", chuanHoa: false },
  "pty_organization.tax_code": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0212 Đ7 (R8)
  "pty_organization_document.document_number": { kiem: "R-PD-1", chuanHoa: false },
  "pty_organization_document.number_key": { kiem: "R-PD-1", chuanHoa: true },
  "pty_organization_document.issued_place": { kiem: "R-PD-1", chuanHoa: false },
  "pty_person_document.document_number": { kiem: "R-PTY-4" }, // R-PTY-4 dò qua number_key (cùng số, đã chuẩn hoá)
  "pty_person_document.number_key": { kiem: "R-PTY-4" },
  "pty_person_document.issued_place": { kiem: "R-PD-1", chuanHoa: false },
  "pty_self_submission.document_number": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0124 (lát H-3): số giấy tờ TỰ KHAI — nhật ký chỉ mang mã phiếu
  "pty_self_submission.number_key": { kiem: "R-PD-1", chuanHoa: true },
  "pty_self_submission.issued_place": { kiem: "R-PD-1", chuanHoa: false },
  "dk_submission.document_number": { kiem: "R-PD-1", chuanHoa: false }, // ADR-0206 Đ3 (migration 0170): số giấy tờ ở bản khai đăng ký — nhật ký chỉ mang mã phiếu
  "dk_submission.number_key": { kiem: "R-PD-1", chuanHoa: true },
  "dk_submission.issued_place": { kiem: "R-PD-1", chuanHoa: false },
  // ADR-0212 Đ7 (migration 0174): phần tổ chức của bản khai đăng ký — nhật ký chỉ mang mã phiếu. Khoá mã số thuế giữ dấu '-' của hậu tố nên so nguyên văn (chuanHoa false).
  "dk_submission_org.tax_code": { kiem: "R-PD-1", chuanHoa: false },
  "dk_submission_org.tax_key": { kiem: "R-PD-1", chuanHoa: false },
  "dk_submission_org.gpkd_number": { kiem: "R-PD-1", chuanHoa: false },
  "dk_submission_org.gpkd_key": { kiem: "R-PD-1", chuanHoa: true },
  "dk_submission_org.gpkd_issued_place": { kiem: "R-PD-1", chuanHoa: false },
  "dk_submission_org.extra_number": { kiem: "R-PD-1", chuanHoa: false },
  "dk_submission_org.extra_key": { kiem: "R-PD-1", chuanHoa: true },
  "dk_submission_org.extra_issued_place": { kiem: "R-PD-1", chuanHoa: false },
};
const DETAIL_CHUAN = "upper(replace(replace(replace(replace(a.detail, ' ', ''), '.', ''), '-', ''), '/', ''))";
const DO_COT_N3 = Object.entries(COT_N3_NHAT_KY)
  .filter(([, v]) => v.kiem === "R-PD-1")
  .map(([cot, v]) => {
    const [bang, ten] = cot.split(".");
    return `EXISTS (SELECT 1 FROM ${bang} x WHERE x.${ten} IS NOT NULL AND length(x.${ten}) >= 8 AND instr(${v.chuanHoa ? DETAIL_CHUAN : "a.detail"}, x.${ten}) > 0)`;
  });

// ---- Lát L7 của ADR-0283 / 0284 / 0287: mảnh SQL dùng chung của các kiểm LA-* (khối «Sổ chỉ ghi luồng A» trong CHECKS). ----
const LA_CONG_TY = (cot) => `${cot} IN (SELECT party_id FROM v_pty_owner_company)`;
/** Khoản thu `r` còn hiệu lực (không phải dòng đảo, chưa bị đảo). */
const THU_HIEU_LUC = (r) => `${r}.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt xr WHERE xr.reverses_id = ${r}.id)`;
/** Khoản thu `r` đang mang dấu chờ Kế toán (DECLARED chưa có CONFIRMED). */
const THU_DANG_CHO = (r) => `EXISTS (SELECT 1 FROM bil_receipt_recon dc WHERE dc.receipt_id = ${r}.id AND dc.kind_code = 'DECLARED'
         AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon xc WHERE xc.receipt_id = ${r}.id AND xc.kind_code = 'CONFIRMED'))`;
/** Số ròng khách đã trả của đơn `don` (thu cộng, trả lại khách trừ); `them` = điều kiện thêm trên khoản `r`. */
const THU_RONG = (don, them = "") => `COALESCE((SELECT SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) FROM bil_payment_receipt r
         WHERE r.order_id = ${don} AND ${THU_HIEU_LUC("r")}${them}), 0)`;
/** Dòng sổ gốc của phiếu `p` thuộc loại `loai`, thành JSON [bên nợ, bên có, số]. */
const DONG_PHIEU = (loai) => `(SELECT json_group_array(json_array(l.debtor_party_id, l.creditor_party_id, l.amount)) FROM bil_debt_line l
          WHERE l.posting_id = p.id AND l.reverses_line_id IS NULL AND l.kind_code = '${loai}')`;
/** Số ngày một khoản tiền mặt nhân viên báo thu được nằm chờ Kế toán trước khi LA-5w nhắc. ADR-0287 không đặt hạn: người thi công chọn 3, chỉ là ngưỡng của câu nhắc, không chặn gì. */
const NGAY_CHO_TIEN_MAT = 3;

/** @type {{ code: string, what: string, sql: string, level: 'fail' | 'warn-unless-strict' | 'warn', mode?: 'rows', note?: string, dem?: (rows: object[]) => number }[]} */
/**
 * R-BIL-13 / R-BIL-13w — số của từng cặp (bên, đơn) với công ty chủ, dương = bên đó nợ công ty. Ba cột số, tách theo ADR-0280 Đ3 mục 5 (migration 0241):
 *  - `so_thuong`: giữ hộ, quyết toán, phân định và phí đưa đón chiều bên đặt → Công ty (đúng tập của R-BIL-13 trước ADR-0280), KHÔNG tính dòng nộp mang dấu
 *    `agent_debt_basis` và dòng đảo của nó;
 *  - `so_dau`: riêng các dòng nộp mang dấu và dòng đảo của chúng (dòng nộp là số âm);
 *    (ADR-0283: ở đơn theo luật sổ mới cộng thêm dòng nghĩa vụ theo giá đại lý — món nợ gốc mà bên đặt nộp trực tiếp ở Sổ công nợ sau bước chốt);
 *  - `luat_moi`: đơn theo luật sổ mới — vế (2) dưới không áp;
 *  - `so_thuong_mai`: dòng hoa hồng / giảm giá bên đặt chịu của CHÍNH phiếu «Đã giao» (không tính phiếu điều chỉnh sau bước — công ty nợ thêm hoa hồng là âm hợp lệ);
 *  - `da_buoc`: đơn đã có phiếu «Đã giao»; `luc`: dòng mới nhất của cặp (so với mốc 0080).
 */
const SO_DU_GIU_HO_THEO_CAP = `SELECT x.ben, x.order_id, SUM(x.thuong) AS so_thuong, SUM(x.dau) AS so_dau, SUM(x.tm) AS so_thuong_mai, MAX(x.luc) AS luc,
       EXISTS (SELECT 1 FROM bil_posting g WHERE g.order_id = x.order_id AND g.kind_code = 'DELIVERED') AS da_buoc, ${LA_DON_LUAT_MOI("x.order_id")} AS luat_moi FROM (
       SELECT CASE WHEN l.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company) THEN l.debtor_party_id ELSE l.creditor_party_id END AS ben, l.order_id, l.created_at AS luc,
              CASE WHEN l.agent_debt_basis = 1 OR l.reverses_line_id IN (SELECT d.id FROM bil_debt_line d WHERE d.agent_debt_basis = 1) THEN 0
                   WHEN l.kind_code IN ('HOA_HONG', 'GIAM_GIA_BEN_DAT') THEN 0
                   WHEN l.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company) THEN l.amount ELSE -l.amount END AS thuong,
              CASE WHEN l.agent_debt_basis = 1 OR l.reverses_line_id IN (SELECT d.id FROM bil_debt_line d WHERE d.agent_debt_basis = 1)
                   THEN (CASE WHEN l.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company) THEN l.amount ELSE -l.amount END) ELSE 0 END AS dau,
              CASE WHEN l.kind_code IN ('HOA_HONG', 'GIAM_GIA_BEN_DAT')
                   THEN (CASE WHEN l.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company) THEN l.amount ELSE -l.amount END) ELSE 0 END AS tm
       FROM bil_debt_line l WHERE l.order_id IS NOT NULL
         AND (l.kind_code IN ('HELD', 'SETTLEMENT', 'ATTRIBUTION', 'MUA_GIA_DAI_LY') OR l.kind_code = 'PHI_DUA_DON' AND l.debtor_party_id NOT IN (SELECT party_id FROM v_pty_owner_company)
              OR l.kind_code IN ('HOA_HONG', 'GIAM_GIA_BEN_DAT') AND l.posting_id IN (SELECT g.id FROM bil_posting g WHERE g.kind_code = 'DELIVERED'))
         AND (l.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company) OR l.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company))) x
     GROUP BY x.ben, x.order_id`;
/**
 * Hai vế, một cặp vi phạm khi một vế đúng:
 *  (1) luật cũ (ADR-0092 Đ2, Đ2b), trên dòng KHÔNG mang dấu: số dư do giữ hộ và nộp âm;
 *  (2) ADR-0280 Đ3 mục 5, cặp CÓ dòng nộp mang dấu còn hiệu lực ở đơn ĐÃ qua bước chốt: cộng cả dòng mang dấu và dòng thương mại của phiếu «Đã giao» mà âm ⇒ tổng nộp vượt số nợ
 *      (sau bước, giữ hộ + giảm giá bên đặt chịu − hoa hồng + phí = đúng số bên đặt phải nộp). Trước bước chốt sổ chưa có dòng thương mại nên vế này CHƯA xét được: trần của dòng
 *      mang dấu khi đó chỉ canh ở mã (ADR-0280 Đ3 mục 3 — lệch có chủ ý), vượt thì lộ ra ở đây ngay khi đơn qua bước. KHÔNG áp đơn theo luật sổ mới (ADR-0283): bớt khách sau khi
 *      đối tác đã chuyển đủ, hoặc khách và đối tác cùng trả, thì số âm là «Công ty nợ» hợp lệ, trả lại bằng lệnh «Công ty trả».
 */
const VI_PHAM_GIU_HO = `so_thuong < 0 OR (so_dau <> 0 AND da_buoc = 1 AND NOT luat_moi AND so_thuong + so_dau + so_thuong_mai < 0)`;

export const CHECKS = [
  { code: "R-N1-1", what: "mọi tài khoản có party_id", sql: "SELECT count(*) FROM staff WHERE party_id IS NULL", level: "warn-unless-strict" },
  { code: "R-N1-1", what: "một hồ sơ tối đa một tài khoản", sql: "SELECT count(*) FROM (SELECT party_id FROM staff WHERE party_id IS NOT NULL GROUP BY party_id HAVING count(*) > 1)", level: "fail" },
  {
    code: "R-ADR13-1",
    what: "tài khoản đang hoạt động ⇒ hồ sơ của nó đang hoạt động (ADR-0013 điều 5; chiều ngược lại là 'tạm khoá', hợp lệ)",
    sql: "SELECT count(*) FROM staff s JOIN pty_party p ON p.id = s.party_id WHERE s.active = 1 AND p.active = 0",
    level: "fail",
  },
  {
    code: "R-N1-2",
    what: "cá nhân ⇔ có pty_person (không có pty_organization); tổ chức ngược lại",
    sql: `SELECT count(*) FROM pty_party p WHERE
       (p.party_kind = 'PERSON' AND (NOT EXISTS (SELECT 1 FROM pty_person x WHERE x.party_id = p.id) OR EXISTS (SELECT 1 FROM pty_organization o WHERE o.party_id = p.id)))
    OR (p.party_kind = 'ORGANIZATION' AND (NOT EXISTS (SELECT 1 FROM pty_organization o WHERE o.party_id = p.id) OR EXISTS (SELECT 1 FROM pty_person x WHERE x.party_id = p.id)))`,
    level: "fail",
  },
  {
    code: "R-N1-3",
    what: "display_name của cá nhân = họ + tên đệm + tên",
    sql: `SELECT count(*) FROM pty_party p JOIN pty_person e ON e.party_id = p.id
     WHERE p.display_name <> trim(COALESCE(e.family_name || ' ', '') || COALESCE(e.middle_name || ' ', '') || e.given_name)`,
    level: "fail",
  },
  { code: "R-N1-4", what: "vai trò hồ sơ không chồng lấn (cùng hồ sơ, vai trò, nơi)", sql: overlap("pty_party_role", ["party_id", "role_type_code", "location_id"], "valid_from_date"), level: "fail" },
  { code: "R-N1-4", what: "quan hệ hồ sơ không chồng lấn", sql: overlap("pty_party_relationship", ["from_party_id", "to_party_id", "relationship_type_code"], "valid_from_date"), level: "fail" },
  { code: "R-N1-5", what: "còn ít nhất một quản trị viên đang hoạt động", sql: `SELECT CASE WHEN count(*) >= 1 THEN 0 ELSE 1 END FROM (${OPEN_ADMIN})`, level: "fail" },
  { code: "R-N1-10", what: "khoá ngoại toàn vẹn (PRAGMA foreign_key_check)", sql: "PRAGMA foreign_key_check", level: "fail", mode: "rows" },
  {
    code: "R-N1-13",
    what: "SĐT đăng nhập không được sao chép thành liên hệ do hệ thống tạo",
    sql: `SELECT count(*) FROM pty_contact_point c JOIN staff s ON s.party_id = c.party_id
     WHERE c.contact_kind_code = 'PHONE' AND c.value_normalized = s.phone AND c.created_by IS NULL`,
    level: "fail",
  },
  {
    code: "thông tin",
    what: "nhân sự đã có hồ sơ nhưng không có vai STAFF (cũ) hay vai nội bộ/bên ngoài nào đang mở (ADR-0018)",
    sql: `SELECT count(*) FROM staff s WHERE s.party_id IS NOT NULL AND s.purged_at IS NULL AND NOT EXISTS (
      SELECT 1 FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code
      WHERE r.party_id = s.party_id AND (r.role_type_code = 'STAFF' OR (r.valid_to_date IS NULL AND t.role_group IN ('INTERNAL', 'EXTERNAL'))))`,
    level: "warn-unless-strict",
  },
  {
    code: "thông tin",
    what: "tài khoản đang hoạt động không có quyền nào (đăng nhập được nhưng không làm được gì)",
    sql: `SELECT count(*) FROM staff s WHERE s.active = 1 AND NOT EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL)`,
    level: "warn-unless-strict",
  },
  {
    // Sổ tiền lượt 1 (ADR-0026 điều 9, kế hoạch Task 3): việc của Kế toán SAU phát hành — cọc cũ đã chép thành lần thu người thu CHƯA RÕ; đơn còn dòng
    // đó không bấm "Đã giao" được tới khi Kế toán đảo và ghi lại đúng người thu. Tình trạng nghiệp vụ hợp lệ ⇒ mức warn (không bao giờ đỏ).
    code: "thông tin",
    what: "đơn còn lần thu người thu chưa rõ (cọc cũ chuyển sang sổ — Kế toán đảo rồi ghi lại đúng người thu)",
    sql: "SELECT count(*) FROM v_bil_order_paid WHERE unknown_count > 0",
    level: "warn",
    note: "việc của Kế toán sau khi phát hành sổ tiền lượt 1 (ADR-0026 điều 9)",
  },

  // ---- Luật cứng ADR-0018 — trigger LC-1/LC-3 chặn ở CSDL (migration 0024); các kiểm này là LƯỚI THỨ HAI (P21) cho dữ liệu sửa tay bằng SQL. ----
  // ADR-0048 B2.1 (NỚI — chờ chủ xác nhận ở tệp đề xuất luật mục 1c): quyền bên ngoài = {PARTNER, DRIVER_PARTNER} = EXTERNAL_PERMISSIONS của
  // src/shared/permissions.ts, cùng tập với trigger LC-1 tạo lại ở migration *_tai_xe_doi_tac.
  {
    code: "R-LC-1",
    what: "tài khoản có vai bên ngoài đang mở chỉ giữ quyền bên ngoài (Đối tác hoặc Tài xế đối tác)",
    sql: `SELECT count(*) FROM staff s JOIN stf_permission p ON p.staff_id = s.id AND p.valid_to_at IS NULL AND p.permission_type_code NOT IN ('PARTNER', 'DRIVER_PARTNER')
     WHERE EXISTS (SELECT 1 FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code
                   WHERE r.party_id = s.party_id AND r.valid_to_date IS NULL AND t.role_group = 'EXTERNAL')`,
    level: "fail",
  },
  // LC-1b (ADR-0048 B2.2, B2.3 — Q4 = (a)): tài khoản giữ Tài xế đối tác không giữ quyền nào khác. Trigger lc1b_stf_permission_driver_partner_alone chỉ canh
  // INSERT (mã không bao giờ mở lại dòng quyền) — kiểm này là lưới thứ hai cho SQL gõ tay / mở lại dòng bằng UPDATE. Đếm TÀI KHOẢN lai.
  {
    code: "R-LC-1b",
    what: "tài khoản giữ quyền Tài xế đối tác không giữ thêm quyền nào khác (không tài khoản lai)",
    sql: `SELECT count(*) FROM staff s
     WHERE EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL AND p.permission_type_code = 'DRIVER_PARTNER')
       AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL AND p.permission_type_code <> 'DRIVER_PARTNER')`,
    level: "fail",
  },
  // LC-1c (ADR-0185 Đ2 (a) mục 3, Đ3 mục 3 — chủ duyệt 2026-11-08; phát hiện T-01): tài khoản Đối tác mà hồ sơ không mang vai trò đối tác thì máy chủ không ép được
  // bên đặt ⇒ hoa hồng «không người hưởng» im lặng. CÙNG điều kiện với trigger lc1c_stf_permission_partner_needs_role (migration 0149 — chỉ canh INSERT) và câu
  // đọc của chủ (scripts/cau-doc-doi-tac-thieu-vai-tro.mjs); đọc qua view công bố của parties như trigger. Bài đối chiếu ba nơi theo hành vi ở
  // src/audit-invariants.test.ts (H4). Lưới cho dữ liệu cũ, vai trò bị đóng về sau, SQL gõ tay. Đếm TÀI KHOẢN. Ca lọt có ghi (kế hoạch K5): hồ sơ chỉ mang vai
  // Tài xế đối tác. Chỉ phát hành SAU khi chủ soát xong tài khoản kiểu cũ trên bản thật (Đ3 mục 1) — còn tài khoản đó thì kiểm này đỏ ở bước kiểm sau triển khai.
  {
    code: "R-LC-1c",
    what: "tài khoản đang hoạt động giữ quyền Đối tác có hồ sơ mang vai trò đối tác (vai nhóm bên ngoài hoặc vai trò do Kế toán thêm), hoặc có liên kết đang mở tới tổ chức mang vai đó",
    // ADR-0213 Đ9: vế thứ ba — liên kết «Người quản lý của» / «Thành viên của» đang mở (v_pty_org_link) tới tổ chức mang vai nhóm bên ngoài hoặc loại đối tác.
    // Cùng vế với trigger lc1c tạo lại (migration *_dang_ky_quan_ly_to_chuc) và câu đọc của chủ (VE_LIEN_KET_TO_CHUC). Liên kết đóng về sau thì kiểm này bắt.
    sql: `SELECT count(DISTINCT s.id) FROM staff s JOIN stf_permission p ON p.staff_id = s.id AND p.permission_type_code = 'PARTNER' AND p.valid_to_at IS NULL
     WHERE s.active = 1
       AND NOT EXISTS (SELECT 1 FROM v_pty_open_role_group g WHERE g.party_id = s.party_id AND g.role_group = 'EXTERNAL')
       AND NOT EXISTS (SELECT 1 FROM v_pty_party_partner_label l WHERE l.party_id = s.party_id)
       AND NOT EXISTS (SELECT 1 FROM v_pty_org_link k JOIN v_pty_open_role r ON r.party_id = k.org_party_id JOIN v_pty_role_type t ON t.code = r.role_type_code
                       WHERE k.person_party_id = s.party_id AND (t.role_group = 'EXTERNAL' OR (t.role_group = 'OTHER' AND t.is_partner_label = 1)))`,
    level: "fail",
  },
  // ---- Liên kết người quản lý / thành viên của tổ chức (ADR-0213 Đ2, migration *_dang_ky_quan_ly_to_chuc). Trigger chỉ canh lúc ghi; bốn kiểm dưới là lưới cho
  // SQL gõ tay, trigger bị gỡ, và trạng thái đổi SAU khi gắn. «Đang mở» = valid_to_date IS NULL.
  {
    // R-TC-1 (Đ2.4, CẢNH BÁO — Task 9 vòng sửa 1, ruling điều phối 16/11): tổ chức có thành viên đang mở mà KHÔNG có người quản lý đang mở. Đ6 cho văn phòng mời thành viên
    // «để giúp tổ chức chưa có người quản lý», nên đây là việc cần làm (giao người quản lý), không phải lỗi dữ liệu. «Từ hai người quản lý» là R-TC-1b (fail). Liệt kê mã tổ chức.
    code: "R-TC-1",
    what: "tổ chức có thành viên đang mở mà chưa có người quản lý (văn phòng cần giao người quản lý)",
    sql: `SELECT DISTINCT m.to_party_id FROM pty_party_relationship m
     WHERE m.relationship_type_code = 'MEMBER_OF' AND m.valid_to_date IS NULL
       AND NOT EXISTS (SELECT 1 FROM pty_party_relationship g WHERE g.to_party_id = m.to_party_id AND g.relationship_type_code = 'MANAGER_OF' AND g.valid_to_date IS NULL)`,
    mode: "rows",
    level: "warn",
    note: "ADR-0213 Đ2.4, Đ6: thành viên vẫn soạn được nhưng không ai gửi lên Tour Đảo — văn phòng giao người quản lý ở màn tổ chức",
  },
  {
    // R-TC-1b (Đ2.2): một tổ chức có TỪ HAI người quản lý đang mở — chỉ có thể khi chỉ mục pty_relationship_one_manager_uq bị gỡ hoặc SQL gõ tay. Liệt kê mã tổ chức.
    code: "R-TC-1b",
    what: "tổ chức có từ hai người quản lý đang mở",
    sql: `SELECT g.to_party_id FROM pty_party_relationship g
     WHERE g.relationship_type_code = 'MANAGER_OF' AND g.valid_to_date IS NULL
     GROUP BY g.to_party_id HAVING count(*) > 1`,
    mode: "rows",
    level: "fail",
    note: "ADR-0213 Đ2.2: mỗi tổ chức đúng một người quản lý — lệch là chỉ mục duy nhất bị gỡ hoặc SQL chạy tay; đóng dòng thừa theo nhật ký liên kết của tổ chức",
  },
  {
    // R-TC-2 (Đ2.4): mọi replaced_by_id nằm trên dòng MANAGER_OF đã đóng và trỏ một dòng MANAGER_OF có thật, cùng tổ chức, mở đúng ngày dòng cũ đóng. Liệt kê dòng cũ.
    code: "R-TC-2",
    what: "dòng có replaced_by_id không trỏ đúng người quản lý thay thế (dòng MANAGER_OF có thật, cùng tổ chức, mở cùng ngày dòng cũ đóng)",
    sql: `SELECT r.id FROM pty_party_relationship r
     WHERE r.replaced_by_id IS NOT NULL
       AND (r.relationship_type_code <> 'MANAGER_OF' OR r.valid_to_date IS NULL
         OR NOT EXISTS (SELECT 1 FROM pty_party_relationship n WHERE n.id = r.replaced_by_id AND n.id <> r.id AND n.relationship_type_code = 'MANAGER_OF'
                          AND n.to_party_id = r.to_party_id AND n.valid_from_date = r.valid_to_date))`,
    mode: "rows",
    level: "fail",
    note: "ADR-0213 Đ2.4: replaced_by_id là tham chiếu logic (không khoá ngoại) — lô «chuyển» chèn dòng mới đúng mã đã ghi; lệch là SQL chạy tay",
  },
  {
    // R-TC-3 (Đ2.6): liên kết đang mở chỉ trỏ tới người có tài khoản Đối tác thuần (hoặc chưa có tài khoản). Tài khoản giữ quyền nội bộ hoặc Tài xế đối tác (LC-1b)
    // thì vi phạm. Trigger của parties không đọc được staff (Hiến chương 5.3): máy chủ kiểm lúc gắn, trigger lc1d chặn lúc cấp quyền; kiểm này bắt phần còn lại.
    code: "R-TC-3",
    what: "liên kết người quản lý / thành viên đang mở trỏ tới tài khoản giữ quyền nội bộ hoặc quyền Tài xế đối tác",
    sql: `SELECT l.id FROM pty_party_relationship l JOIN staff s ON s.party_id = l.from_party_id
     WHERE l.relationship_type_code IN ('MANAGER_OF', 'MEMBER_OF') AND l.valid_to_date IS NULL
       AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL AND p.permission_type_code <> 'PARTNER')`,
    mode: "rows",
    level: "fail",
    note: "ADR-0213 Đ2.6: văn phòng gỡ liên kết (màn tổ chức) hoặc gỡ quyền thừa của tài khoản — đối chiếu nhật ký liên kết của tổ chức",
  },
  {
    // R-TC-4 (Đ2.8, CẢNH BÁO): tổ chức có liên kết đang mở mà không có người quản lý CÓ HIỆU LỰC = MANAGER_OF đang mở VÀ tài khoản đang bật VÀ còn quyền Đối tác
    // VÀ hồ sơ chưa gộp VÀ tổ chức còn vai nhóm bên ngoài hoặc loại đối tác. Không phải lỗi dữ liệu: danh sách cho văn phòng giao người khác (Đ6). Liệt kê tổ chức.
    code: "R-TC-4",
    what: "tổ chức có liên kết mà không có người quản lý có hiệu lực (văn phòng cần giao người quản lý)",
    sql: `SELECT DISTINCT l.to_party_id FROM pty_party_relationship l
     WHERE l.relationship_type_code IN ('MANAGER_OF', 'MEMBER_OF') AND l.valid_to_date IS NULL
       AND NOT (EXISTS (SELECT 1 FROM pty_party_relationship g JOIN pty_party pp ON pp.id = g.from_party_id JOIN staff s ON s.party_id = g.from_party_id
                        WHERE g.to_party_id = l.to_party_id AND g.relationship_type_code = 'MANAGER_OF' AND g.valid_to_date IS NULL
                          AND pp.merged_into_id IS NULL AND s.active = 1
                          AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL AND p.permission_type_code = 'PARTNER'))
            AND EXISTS (SELECT 1 FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code
                        WHERE r.party_id = l.to_party_id AND r.valid_to_date IS NULL AND (t.role_group = 'EXTERNAL' OR (t.role_group = 'OTHER' AND t.is_partner_label = 1))))`,
    mode: "rows",
    level: "warn",
    note: "ADR-0213 Đ2.8, Đ8.7: thành viên vẫn soạn được nhưng không ai gửi lên Tour Đảo — văn phòng giao người quản lý (Đ6). Tài khoản sinh từ phiếu chưa kích hoạt (đang tắt) cũng hiện ở đây cho tới khi kích hoạt",
  },
  {
    // R-ORD-TV1 (ADR-0213 Đ8, CẢNH BÁO — nghiệm thu đợt 2, 17/11/2026): dòng «chờ người quản lý» (ord_member_submit) còn MO mà đơn KHÔNG còn là nháp (đã xác nhận, đã huỷ, đã giao…).
    // Các lệnh gửi lên / huỷ đóng dòng trong CÙNG lô với việc đổi trạng thái đơn (DA_GUI_LEN, DON_HUY), nên trạng thái này chỉ do SQL gõ tay hoặc một lô thua đua. Mức «warn», không «fail»:
    // dòng thừa không làm sai tiền hay quyền (tin «đang chờ bạn xác nhận» khép theo trạng thái hiện tại của đơn, bài thanh-vien-route «Tin … khép theo trạng thái hiện tại»), và tiền lệ
    // của các kiểm dọn việc (R-TC-1, R-TC-4) là cảnh báo; nâng lên «fail» nếu sau một thời gian chạy production vẫn luôn 0. Liệt kê mã đơn.
    code: "R-ORD-TV1",
    what: "dòng chờ người quản lý còn mở mà đơn không còn là nháp",
    sql: `SELECT m.order_id FROM ord_member_submit m JOIN orders o ON o.id = m.order_id
     WHERE m.status = 'MO' AND o.status <> 'draft'`,
    mode: "rows",
    level: "warn",
    note: "ADR-0213 Đ8: đóng dòng bằng SQL (DA_GUI_LEN hoặc DON_HUY, kèm closed_at, closed_by) sau khi xem nhật ký của đơn; dòng thừa không đổi tiền hay quyền",
  },
  {
    code: "R-LC-3",
    what: "một hồ sơ không giữ cùng lúc vai nội bộ và vai bên ngoài đang mở",
    sql: `SELECT count(*) FROM (SELECT r.party_id FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code
       WHERE r.valid_to_date IS NULL AND t.role_group IN ('INTERNAL', 'EXTERNAL') GROUP BY r.party_id HAVING count(DISTINCT t.role_group) > 1)`,
    level: "fail",
  },

  // ---- Hồ sơ công ty chủ (ADR-0024 điều 6; 6.5 (ii) theo chủ 2026-09-28 "cho Super Admin đổi"). Bốn trigger của migration *_ho_so_cong_ty_chu giữ
  // "đúng một, không lúc nào trống" (đổi = chèn dòng mới, dòng cũ tự đóng; không đóng được dòng cuối; không mở lại; ngày bắt đầu = ngày tạo theo giờ VN). Kiểm này là LƯỚI THỨ HAI cho SQL
  // chạy tay: bắt "mất dòng" (xoá / đổi mã vai) và "trigger đổi bị gỡ" (hai dòng mở). KHÔNG bắt "chuyển dòng sang hồ sơ khác" (vẫn đúng một) —
  // câu hỏi Q1 của kế hoạch T2b, chủ giữ (a). D1 chưa áp migration đó → báo vi phạm (0 dòng), đúng: chưa có hồ sơ công ty chủ; `npm run trien-khai`
  // chạy kiểm này SAU khi áp migration. Lượt "Hoàn tất đơn" gọi cùng bất biến này là R-BIL-7: dùng lại R-PTY-1, không thêm kiểm trùng.
  {
    code: "R-PTY-1",
    what: "đúng một hồ sơ đang mở vai công ty chủ (OWNER_COMPANY)",
    sql: "SELECT CASE WHEN count(*) = 1 THEN 0 ELSE 1 END FROM pty_party_role WHERE role_type_code = 'OWNER_COMPANY' AND valid_to_date IS NULL",
    level: "fail",
  },
  // ---- Gộp hồ sơ cá nhân (ADR-0068 Đ3, G15). Trigger pty_party_merge_* (migration *_gop_ho_so) là đường chặn thứ nhất; đây là lưới cho SQL chạy tay (P21) và
  // cho khe giữa lúc kiểm và lúc ghi (R-PTY-MERGE-4, -5). "Ngày gộp" = ngày giờ VN của merged_at.
  {
    code: "R-PTY-MERGE-1",
    what: "không chuỗi gộp: hồ sơ đích của một lần gộp không tự gộp tiếp; hai đầu đều là hồ sơ cá nhân",
    sql: `SELECT count(*) FROM pty_party a JOIN pty_party b ON b.id = a.merged_into_id
     WHERE b.merged_into_id IS NOT NULL OR a.party_kind <> 'PERSON' OR b.party_kind <> 'PERSON'`,
    level: "fail",
  },
  {
    code: "R-PTY-MERGE-2",
    what: "hồ sơ đã gộp: ngưng dùng, có mốc gộp, không còn liên hệ / công việc / quan hệ mở sau ngày gộp",
    sql: `SELECT count(*) FROM pty_party a WHERE a.merged_into_id IS NOT NULL AND (a.active <> 0 OR a.merged_at IS NULL
       OR EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.party_id = a.id AND (c.valid_to_date IS NULL OR c.valid_to_date > date(a.merged_at, '+7 hours')))
       OR EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = a.id AND (r.valid_to_date IS NULL OR r.valid_to_date > date(a.merged_at, '+7 hours')))
       OR EXISTS (SELECT 1 FROM pty_party_relationship x WHERE (x.from_party_id = a.id OR x.to_party_id = a.id)
                    AND (x.valid_to_date IS NULL OR x.valid_to_date > date(a.merged_at, '+7 hours'))))`,
    level: "fail",
  },
  {
    code: "R-PTY-MERGE-3",
    what: "hồ sơ đã gộp không gắn tài khoản",
    sql: "SELECT count(*) FROM staff s JOIN pty_party a ON a.id = s.party_id WHERE a.merged_into_id IS NOT NULL",
    level: "fail",
  },
  // R-PTY-MERGE-4 chép luật đếm của VIEC_XE_CUA_NGUOI (src/modules/van-chuyen/chuyen-repo.ts): sửa một nơi thì sửa nơi kia (F19).
  // Hồ sơ ĐÍCH có thể ngưng dùng SAU khi gộp — các kiểm này không canh việc đó (ADR chỉ ràng buộc lúc gộp).
  {
    code: "R-PTY-MERGE-4",
    what: "hồ sơ đã gộp không còn là người phụ trách đơn chưa xong, tài xế / người đi kèm / nhà xe của chuyến chưa chốt, chủ xe chưa ngừng",
    sql: `SELECT count(*) FROM pty_party a WHERE a.merged_into_id IS NOT NULL AND (
       EXISTS (SELECT 1 FROM dsp_assignment d JOIN orders o ON o.id = d.order_id WHERE d.party_id = a.id AND d.task_kind_code = 'HANDLE' AND d.valid_to_at IS NULL
                 AND o.status <> 'cancelled' AND o.delivered_at IS NULL)
       OR EXISTS (SELECT 1 FROM vc_trip_driver v JOIN vc_trip t ON t.id = v.trip_id WHERE v.driver_party_id = a.id AND v.valid_to_at IS NULL AND t.status IN ('PLANNED', 'RUNNING'))
       OR EXISTS (SELECT 1 FROM vc_trip_allocation x JOIN vc_trip t ON t.id = x.trip_id WHERE x.kind = 'CREW' AND x.crew_party_id = a.id AND x.valid_to_at IS NULL
                    AND t.status IN ('PLANNED', 'RUNNING'))
       OR EXISTS (SELECT 1 FROM vc_trip t WHERE t.carrier_party_id = a.id AND t.status IN ('PLANNED', 'RUNNING'))
       OR EXISTS (SELECT 1 FROM vc_vehicle v WHERE v.owner_party_id = a.id AND v.status <> 'retired'))`,
    level: "fail",
  },
  {
    code: "R-PTY-MERGE-5",
    what: "đơn chưa giao, chưa huỷ không còn người đặt là hồ sơ đã gộp",
    sql: `SELECT count(*) FROM orders o JOIN pty_party a ON a.id = o.booker_party_id
     WHERE a.merged_into_id IS NOT NULL AND o.status IN ('draft', 'confirmed') AND o.delivered_at IS NULL`,
    level: "fail",
  },

  // ---- Sổ tiền lượt 1 (ADR-0026 điều 7 — R-BIL-*; ADR-0025 NT 8 — hai bất biến mốc; NT-S9; kế hoạch Task 9, NT-A1). Trigger của migration 0044/0045 là
  // đường chặn thứ nhất; các kiểm này là LƯỚI THỨ HAI cho SQL chạy tay (P21). Chỉ đếm, không in số tiền / tên. "Còn hiệu lực" = không phải dòng đảo và
  // chưa bị đảo. R-BIL-2, R-BIL-5 (lượt 2) và R-BIL-7 (= R-PTY-1) ở danh sách GHI_CHU cuối tệp — không kiểm trùng, không in "đạt".
  {
    // R-BIL-1 (I1) — ADR-0088 đ1, đ7 (chủ chọn "Luôn luôn" 2/10): đơn đã Đã giao, MỌI LÚC: tổng lần thu còn hiệu lực = phải thu hiện hành = `due_snapshot`
    // của phiếu Đã giao − giảm trừ đã phân định (ADR-0116, view v_bil_phai_thu_hien_hanh — MỘT nguồn với trigger và máy chủ). Mốc (bil_audit_cutoff 'R-BIL-1', 0083): phiếu Đã giao hoặc một lần thu của đơn
    // ghi TỪ mốc ⇒ LỖI; dữ liệu cũ hơn mốc ⇒ cảnh báo kèm danh sách (R-BIL-1w) để Kế toán sửa bằng "Thay lần thu" (trước đây chỉ so "tại mốc" — bỏ, đ7).
    code: "R-BIL-1",
    what: "đơn Đã giao: tổng lần thu còn hiệu lực bằng phải thu phiếu Đã giao đã chụp, mọi lúc (ghi từ mốc 0083)",
    sql: `SELECT count(*) FROM bil_posting p
     WHERE p.kind_code = 'DELIVERED' AND NOT EXISTS (SELECT 1 FROM bil_posting x WHERE x.reverses_posting_id = p.id) AND NOT ${LA_DON_LUAT_MOI("p.order_id")}
       AND COALESCE((SELECT SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) FROM bil_payment_receipt r
                     WHERE r.order_id = p.order_id AND r.reverses_id IS NULL
                       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)), 0) IS NOT (SELECT v.phai_thu FROM v_bil_phai_thu_hien_hanh v WHERE v.order_id = p.order_id)
       AND (p.created_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-1')
         OR EXISTS (SELECT 1 FROM bil_payment_receipt a WHERE a.order_id = p.order_id AND a.created_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-1')))`,
    level: "fail",
  },
  {
    code: "R-BIL-1w",
    what: "đơn Đã giao lệch tiền (đã thu khác phải thu lúc giao) — dữ liệu TRƯỚC mốc 0083 (Kế toán sửa bằng “Thay lần thu”)",
    sql: `SELECT p.order_id, p.due_snapshot, COALESCE((SELECT SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) FROM bil_payment_receipt r
                     WHERE r.order_id = p.order_id AND r.reverses_id IS NULL
                       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)), 0) AS da_thu
     FROM bil_posting p
     WHERE p.kind_code = 'DELIVERED' AND NOT EXISTS (SELECT 1 FROM bil_posting x WHERE x.reverses_posting_id = p.id) AND NOT ${LA_DON_LUAT_MOI("p.order_id")}
       AND COALESCE((SELECT SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) FROM bil_payment_receipt r
                     WHERE r.order_id = p.order_id AND r.reverses_id IS NULL
                       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)), 0) IS NOT (SELECT v.phai_thu FROM v_bil_phai_thu_hien_hanh v WHERE v.order_id = p.order_id)
       AND p.created_at < (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-1')
       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt a WHERE a.order_id = p.order_id AND a.created_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-1'))`,
    mode: "rows",
    level: "warn",
  },
  {
    // R-BIL-3 (I3) phần lần thu: dòng đảo cùng đơn, cùng loại, cùng số với gốc; gốc không phải dòng đảo (mỗi gốc tối đa một lần — UNIQUE reverses_id).
    code: "R-BIL-3a",
    what: "lần thu đảo khớp lần thu gốc (cùng đơn, cùng loại, cùng số; gốc không phải dòng đảo)",
    sql: `SELECT count(*) FROM bil_payment_receipt x JOIN bil_payment_receipt g ON g.id = x.reverses_id
     WHERE NOT (g.reverses_id IS NULL AND g.order_id = x.order_id AND g.kind_code = x.kind_code AND g.amount = x.amount)`,
    level: "fail",
  },
  {
    // R-BIL-3 (I3) phần dòng nợ: cùng số, ĐỔI CHỖ hai bên, cùng loại, cùng nguồn (đơn / chuyến); gốc không phải dòng đảo.
    code: "R-BIL-3b",
    what: "dòng nợ đảo khớp dòng gốc (cùng số, đổi chỗ hai bên, cùng loại, cùng nguồn)",
    sql: `SELECT count(*) FROM bil_debt_line x JOIN bil_debt_line g ON g.id = x.reverses_line_id
     WHERE NOT (g.reverses_line_id IS NULL AND g.amount = x.amount AND g.debtor_party_id = x.creditor_party_id AND g.creditor_party_id = x.debtor_party_id
                AND g.kind_code = x.kind_code AND g.order_id IS x.order_id AND g.trip_id IS x.trip_id)`,
    level: "fail",
  },
  {
    // R-BIL-4 (I4): đơn Đã giao có ĐÚNG MỘT phiếu Đã giao còn hiệu lực; đơn chưa Đã giao không có phiếu nào. Đếm ĐƠN lệch.
    code: "R-BIL-4a",
    what: "đơn Đã giao có đúng một phiếu Đã giao; đơn chưa Đã giao không có phiếu Đã giao",
    sql: `SELECT count(*) FROM orders o
     WHERE (CASE WHEN o.delivered_at IS NULL THEN 0 ELSE 1 END) <> (SELECT count(*) FROM bil_posting p
       WHERE p.order_id = o.id AND p.kind_code = 'DELIVERED' AND NOT EXISTS (SELECT 1 FROM bil_posting x WHERE x.reverses_posting_id = p.id))`,
    level: "fail",
  },
  {
    // R-BIL-4 vế Hoàn thành (ruling điều phối 29/9 ở kế hoạch): đơn có completed_at ⇔ đúng một phiếu COMPLETED.
    code: "R-BIL-4b",
    what: "đơn Hoàn thành có đúng một phiếu Hoàn thành; đơn chưa Hoàn thành không có phiếu Hoàn thành",
    sql: `SELECT count(*) FROM orders o
     WHERE (CASE WHEN o.completed_at IS NULL THEN 0 ELSE 1 END) <> (SELECT count(*) FROM bil_posting p
       WHERE p.order_id = o.id AND p.kind_code = 'COMPLETED' AND NOT EXISTS (SELECT 1 FROM bil_posting x WHERE x.reverses_posting_id = p.id))`,
    level: "fail",
  },
  {
    // R-BIL-6: không đơn Đã giao nào còn lần thu người thu "chưa rõ" (cọc cũ chưa được Kế toán đảo + ghi lại).
    code: "R-BIL-6",
    what: "đơn Đã giao không còn lần thu người thu chưa rõ",
    sql: "SELECT count(*) FROM orders o JOIN v_bil_order_paid v ON v.order_id = o.id WHERE o.delivered_at IS NOT NULL AND v.unknown_count > 0",
    level: "fail",
  },
  {
    // NT-S9: lượt 1 mọi lần thu "thu cho" công ty chủ. So với MỌI hồ sơ từng giữ vai công ty chủ (đổi công ty chủ — ADR-0024 6.5 — không làm lần thu cũ
    // thành vi phạm). Giới hạn: không bắt "thu cho công ty chủ CŨ sau ngày đổi" — lượt 1 route không nhận giá trị này (máy chủ luôn dùng công ty chủ hiện hành).
    // ĐỔI NGHĨA ở sổ đại lý đợt 2 (Task 10, đảo bài có chủ đích; ADR-0078 điều 9): từ 0112, "thu cho" được là NGƯỜI BÁN của phần tiền (nhà cung cấp) — luật đó là R-BIL-12
    // (dưới). R-BIL-S9 chỉ còn canh lần thu ghi TRƯỚC mốc 0112 (mốc R-BIL-12): khi đó route chưa nhận giá trị nào khác công ty chủ. Không đếm một lần thu ở cả hai mã.
    code: "R-BIL-S9",
    what: "mọi khoản thu ghi trước lúc áp 0112 'thu cho' công ty chủ (lượt 1)",
    sql: `SELECT count(*) FROM bil_payment_receipt r
     WHERE r.created_at < ${MOC_BIL("R-BIL-12")}
       AND r.collected_for_party_id NOT IN (SELECT party_id FROM pty_party_role WHERE role_type_code = 'OWNER_COMPANY')`,
    level: "fail",
  },
  {
    // ADR-0078 "Bất biến" R-BIL-12 (đặc tả P9; sổ đại lý đợt 2): lần thu GỐC ghi TỪ mốc 0112 — (a) "thu cho" ∈ {mọi hồ sơ từng là công ty chủ, người bán của một dòng
    // dịch vụ của đơn theo bản chụp hiện hành}; (b) người thu vai "nhà cung cấp" (SUPPLIER) là nhà cung cấp của một dòng của đơn VÀ thu cho chính mình (ADR-0078 điều 9;
    // Ruling R-32 của sổ thi công). Dòng đảo chép nguyên dòng gốc (R-BIL-3a canh) nên không đếm lại. Lưới cho SQL chạy tay — máy chủ (`ghiLanThu`, R-33) là đường chặn.
    code: "R-BIL-12",
    what: "khoản thu ghi từ lúc áp 0112: 'thu cho' là công ty chủ hoặc người bán của đơn; người thu tiền là nhà cung cấp thì là nhà cung cấp của đơn, thu cho chính mình",
    sql: `SELECT count(*) FROM bil_payment_receipt r
     WHERE r.reverses_id IS NULL AND r.created_at >= ${MOC_BIL("R-BIL-12")}
       AND ((r.collected_for_party_id NOT IN (SELECT party_id FROM pty_party_role WHERE role_type_code = 'OWNER_COMPANY')
             AND r.collected_for_party_id NOT IN (SELECT t.seller_party_id FROM ord_service_terms t
                                                  WHERE t.order_id = r.order_id AND t.seller_party_id IS NOT NULL AND ${CHUP_HIEN_HANH("t")}))
         OR (r.collector_role_code = 'SUPPLIER'
             AND (r.collected_for_party_id IS NOT r.collector_party_id
                  OR r.collector_party_id NOT IN (SELECT t.supplier_party_id FROM ord_service_terms t
                                                  WHERE t.order_id = r.order_id AND t.supplier_party_id IS NOT NULL AND ${CHUP_HIEN_HANH("t")}))))`,
    level: "fail",
  },
  {
    // ADR-0025 NT 8 (bất biến mốc 1): Hoàn thành ⇒ đã Đã giao.
    code: "R-BIL-M1",
    what: "đơn Hoàn thành thì đã Đã giao",
    sql: "SELECT count(*) FROM orders WHERE completed_at IS NOT NULL AND delivered_at IS NULL",
    level: "fail",
  },
  {
    // ADR-0025 NT 8 (bất biến mốc 2): Đã giao ⇒ trạng thái 'confirmed' (đơn đã khoá không huỷ / không về nháp được).
    code: "R-BIL-M2",
    what: "đơn Đã giao vẫn ở trạng thái đã xác nhận",
    sql: "SELECT count(*) FROM orders WHERE delivered_at IS NOT NULL AND status <> 'confirmed'",
    level: "fail",
  },

  // ---- Sổ đại lý đợt 2 (ADR-0079 «Bất biến», điều 6, 7a, 9; ADR-0078 R-BIL-5, R-BIL-12; đặc tả 2026-10-18-so-dai-ly-dot-2 P9; ghi chú điều phối Task 10; Ruling R-P22…R-P25
  // của sổ thi công). Mốc = lúc áp 0112 (bil_audit_cutoff 'R-BIL-2' / 'R-BIL-5' / 'R-BIL-12' / 'R-BIL-16', ord_audit_cutoff 'R-ORD-DC1'): ghi TỪ mốc lệch ⇒ LỖI; cũ hơn mốc ⇒
  // cảnh báo kèm danh sách (hậu tố w) — để `audit-invariants --db remote` ngay sau triển khai không thoát 1 vì dữ liệu lượt 1 (ADR-0079 điều 7a). LƯỚI THỨ HAI sau mã + trigger 0112.
  {
    // R-BIL-2 (I2) vế từng dòng (chủ duyệt 19/10, I-2 người kiểm Task 3+4): mỗi dòng HOA_HONG / GIA_VON GỐC của phiếu «Đã giao» ghi từ mốc = đúng dòng lô «Đã giao» sinh
    // khi tính lại từ bản chụp hiện hành (đóng băng sau «Đã giao») + tiền dòng hiện hành, qua CHÍNH hàm của máy chủ (scripts/audit-thuong-mai.mjs `demRBil2`). Phiếu điều chỉnh
    // không cộng vào (D-3 của ADR-0080 là sửa có duyệt — R-BIL-14/15 canh). Vế cân đối «phần Tour Đảo giữ = Σ giá lẻ trước giảm − giảm giá Tour Đảo chịu − giá vốn − hoa hồng»
    // không có câu riêng: nó suy ra từ R-BIL-1 (đã thu = phải thu), vế từng dòng này và R-BIL-16 (giảm giá bên đặt = trước giảm − phải thu) — Ruling R-P22. Dòng dịch vụ
    // chưa có bản chụp mang người bán ⇒ việc của R-BIL-5 (không đếm hai lần). Đếm PHIẾU lệch (gồm phiếu không tính lại được: thiếu mức, vượt giá bán).
    code: "R-BIL-2",
    what: "phiếu Đã giao ghi từ mốc 0112: dòng hoa hồng / giá vốn đúng số tính lại từ bản chụp (từng dòng dịch vụ)",
    sql: DU_LIEU_R_BIL_2(">="),
    dem: demRBil2,
    level: "fail",
  },
  {
    // R-BIL-2 nửa trước mốc (ADR-0079 điều 7a, M1 = A): đơn «Đã giao» ở lượt 1 có dịch vụ làm đại lý mà số giá vốn / hoa hồng RÒNG của đơn (cộng phiếu điều chỉnh) chưa
    // bằng số tính lại ⇒ Kế toán bổ sung bằng yêu cầu điều chỉnh có duyệt (đặc tả P6 a). Liệt kê mã đơn.
    code: "R-BIL-2w",
    what: "đơn Đã giao trước lúc áp 0112 thiếu / lệch giá vốn hoặc hoa hồng so với bản chụp (Kế toán bổ sung bằng điều chỉnh có duyệt)",
    sql: DU_LIEU_R_BIL_2("<"),
    dem: (rows) => dsRBil2w(rows).length,
    level: "warn",
  },
  {
    // R-BIL-5 (I5 — ADR-0078 «Bất biến», nghĩa ĐÃ ĐĂNG KÝ): mỗi dòng dịch vụ của đơn đã «Đã giao» có bản chụp hiện hành với người bán. Thiếu giá vốn là việc của R-BIL-2.
    // Phiếu «Đã giao» ghi từ mốc ⇒ lỗi (lớp 1 + trigger `bil_posting_delivered_terms` lẽ ra đã chặn); trước mốc ⇒ R-BIL-5w. Đếm ĐƠN.
    code: "R-BIL-5",
    what: "đơn Đã giao (phiếu ghi từ mốc 0112): mọi dòng dịch vụ có bản chụp hiện hành với người bán",
    sql: `SELECT count(DISTINCT p.order_id) FROM bil_posting p JOIN order_service s ON s.order_id = p.order_id
     WHERE p.kind_code = 'DELIVERED' AND ${PHIEU_HIEU_LUC("p")} AND p.created_at >= ${MOC_BIL("R-BIL-5")}
       AND NOT EXISTS (SELECT 1 FROM ord_service_terms t WHERE t.order_service_id = s.id AND t.supply_status = 'SET' AND ${CHUP_HIEN_HANH("t")})`,
    level: "fail",
  },
  {
    code: "R-BIL-5w",
    what: "đơn Đã giao TRƯỚC mốc 0112 có dòng dịch vụ chưa có bản chụp người bán (đơn giao ở lượt 1 — chỉ ghi nhận)",
    sql: `SELECT o.order_code, count(*) AS so_dong FROM bil_posting p JOIN orders o ON o.id = p.order_id JOIN order_service s ON s.order_id = p.order_id
     WHERE p.kind_code = 'DELIVERED' AND ${PHIEU_HIEU_LUC("p")} AND p.created_at < ${MOC_BIL("R-BIL-5")}
       AND NOT EXISTS (SELECT 1 FROM ord_service_terms t WHERE t.order_service_id = s.id AND t.supply_status = 'SET' AND ${CHUP_HIEN_HANH("t")})
     GROUP BY o.id`,
    mode: "rows",
    level: "warn",
  },
  {
    // R-BIL-16 (số dòng giảm giá bên đặt — ADR-0079 gọi R-BIL-14, mã đó đã dùng cho ADR-0115; đặc tả P9): phiếu «Đã giao» có `gross_snapshot` (ghi từ mốc): đơn có người hưởng
    // (bản chụp hiện hành mang `beneficiary_party_id` — R-71) và trước giảm − phải thu > 0 ⇒ ĐÚNG MỘT dòng GIAM_GIA_BEN_DAT gốc, đúng số đó; còn lại ⇒ KHÔNG dòng nào. Trước
    // giảm < phải thu (dữ liệu lệch — Ruling R-27; M-4 của người kiểm Task 3+4) cũng là lỗi. Vế `sai_ben` (Ruling R-110, I-2 người kiểm Task 10+11): mỗi dòng
    // GIAM_GIA_BEN_DAT gốc có bên nợ = người hưởng của bản chụp hiện hành và bên có = công ty chủ. Phiếu thiếu `gross_snapshot` sau mốc: R-BIL-17.
    code: "R-BIL-16",
    what: "phiếu Đã giao (từ lúc áp 0112): đơn có người hưởng giảm giá > 0 có đúng một dòng giảm giá bên đặt đúng số, người hưởng nợ công ty chủ; đơn khác không có dòng; trước giảm không nhỏ hơn phải thu",
    sql: `SELECT count(*) FROM (SELECT p.gross_snapshot - p.due_snapshot AS giam,
              EXISTS (SELECT 1 FROM ord_service_terms t WHERE t.order_id = p.order_id AND t.beneficiary_party_id IS NOT NULL AND ${CHUP_HIEN_HANH("t")}) AS co_huong,
              (SELECT count(*) FROM bil_debt_line l WHERE l.posting_id = p.id AND l.kind_code = 'GIAM_GIA_BEN_DAT' AND l.reverses_line_id IS NULL) AS so_dong,
              (SELECT COALESCE(SUM(l.amount), 0) FROM bil_debt_line l WHERE l.posting_id = p.id AND l.kind_code = 'GIAM_GIA_BEN_DAT' AND l.reverses_line_id IS NULL) AS tong,
              (SELECT count(*) FROM bil_debt_line l WHERE l.posting_id = p.id AND l.kind_code = 'GIAM_GIA_BEN_DAT' AND l.reverses_line_id IS NULL
                 AND (NOT EXISTS (SELECT 1 FROM ord_service_terms t WHERE t.order_id = p.order_id AND t.beneficiary_party_id = l.debtor_party_id AND ${CHUP_HIEN_HANH("t")})
                      OR NOT EXISTS (SELECT 1 FROM pty_party_role r WHERE r.role_type_code = 'OWNER_COMPANY' AND r.party_id = l.creditor_party_id))) AS sai_ben
       FROM bil_posting p
       WHERE p.kind_code = 'DELIVERED' AND ${PHIEU_HIEU_LUC("p")} AND p.gross_snapshot IS NOT NULL AND p.created_at >= ${MOC_BIL("R-BIL-16")} AND NOT ${LA_DON_LUAT_MOI("p.order_id")}) x
     WHERE x.giam < 0
        OR (x.co_huong AND x.giam > 0 AND (x.so_dong <> 1 OR x.tong <> x.giam))
        OR x.sai_ben > 0
        OR (NOT (x.co_huong AND x.giam > 0) AND x.so_dong > 0)`,
    level: "fail",
  },
  {
    // Ruling R-P8 (điều phối, giữa Task 2): KHÔNG có lớp CSDL đòi phiếu «Đã giao» MỚI mang `gross_snapshot` (sau `wrangler rollback`, Worker cũ ghi phiếu không cột này) ⇒
    // kiểm định kỳ: phiếu «Đã giao» ghi TỪ mốc 0112 mà `gross_snapshot` NULL ⇒ lỗi (lưới (ii)–(iv) của 0112 bỏ qua phiếu đó). Trước mốc ⇒ không báo (phiếu lượt 1). Mã trống R-BIL-17.
    code: "R-BIL-17",
    what: "phiếu Đã giao ghi từ mốc 0112 có thành tiền trước giảm đã chụp",
    sql: `SELECT count(*) FROM bil_posting p WHERE p.kind_code = 'DELIVERED' AND p.gross_snapshot IS NULL AND p.created_at >= ${MOC_BIL("R-BIL-2")}`,
    level: "fail",
  },
  {
    // Người kiểm Task 2 (ghi chú điều phối Task 10, điểm 2): dòng loại thương mại (HOA_HONG / GIAM_GIA_BEN_DAT / GIA_VON) GỐC chỉ nằm trên phiếu «Đã giao» hoặc phiếu điều chỉnh
    // — trigger 0112 chỉ canh phiếu «Đã giao» (đúng phạm vi ADR), R-BIL-2 chỉ đọc hai loại phiếu đó nên dòng nằm chỗ khác sẽ lọt. Dòng đảo ở phiếu nào cũng được (R-BIL-3b canh).
    // Mọi lúc (không mốc: loại dòng chỉ có từ 0112). Mã trống R-BIL-18.
    code: "R-BIL-18",
    what: "dòng hoa hồng / giảm giá bên đặt / giá vốn, nghĩa vụ theo giá đại lý / thu hộ gốc chỉ nằm trên phiếu Đã giao hoặc phiếu điều chỉnh",
    sql: `SELECT count(*) FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id
     WHERE l.kind_code IN ('HOA_HONG', 'GIAM_GIA_BEN_DAT', 'GIA_VON', 'MUA_GIA_DAI_LY', 'THU_HO') AND l.reverses_line_id IS NULL AND p.kind_code NOT IN ('DELIVERED', 'ADJUSTMENT')`,
    level: "fail",
  },
  {
    // Người kiểm Task 5, I-1 (ghi chú điều phối Task 10, điểm 6): dòng giữ hộ GỐC còn sống (chưa bị đảo) mà lần thu mang `receipt_id` của nó đã bị đảo — lưới cho chỗ đua
    // «Bên kia đã nhận» × «đảo lần thu» (vá ở lô bằng lính gác R-42) và mọi đường ghi khác. Lần đảo ghi TỪ mốc 0112 ⇒ lỗi; cũ hơn ⇒ R-BIL-19w (dữ liệu trước vá). Mã trống R-BIL-19.
    code: "R-BIL-19",
    what: "khoản thu đã huỷ (huỷ ghi từ lúc áp 0112) không còn dòng tiền chưa nộp về công ty của nó mà chưa huỷ",
    sql: `SELECT count(*) FROM bil_debt_line l JOIN bil_payment_receipt x ON x.reverses_id = l.receipt_id
     WHERE l.kind_code = 'HELD' AND l.reverses_line_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_debt_line d WHERE d.reverses_line_id = l.id)
       AND x.created_at >= ${MOC_BIL("R-BIL-2")}`,
    level: "fail",
  },
  {
    // BL-SDL2-DAO-DONG-TM (c), Ruling R-147: dòng HOA_HONG / GIAM_GIA_BEN_DAT / GIA_VON chỉ đổi qua yêu cầu điều chỉnh có duyệt — đường duy nhất sinh dòng ĐẢO của chúng là
    // «Huỷ dòng sổ» (`dao_dong`, nay bị máy chủ chặn 409 `commercial_line_needs_approval`). R-BIL-2 / R-BIL-16 chỉ đọc dòng GỐC nên một dòng đảo làm lệch số ròng mà không đỏ;
    // câu này đếm thẳng dòng đảo đó (rẻ hơn so số ròng từng phiếu với bản chụp, và chặt hơn: mọi dòng đảo loại này đều sai). Mọi lúc (loại dòng chỉ có từ 0112, chưa lên
    // production lúc vá). Mã trống R-BIL-20.
    code: "R-BIL-20",
    what: "không có dòng huỷ riêng của dòng hoa hồng / giảm giá bên đặt / giá vốn, nghĩa vụ theo giá đại lý / thu hộ (chỉ đổi qua yêu cầu điều chỉnh có duyệt)",
    sql: `SELECT count(*) FROM bil_debt_line l WHERE l.kind_code IN ('HOA_HONG', 'GIAM_GIA_BEN_DAT', 'GIA_VON', 'MUA_GIA_DAI_LY', 'THU_HO') AND l.reverses_line_id IS NOT NULL`,
    level: "fail",
  },
  {
    code: "R-BIL-19w",
    what: "khoản thu đã huỷ TRƯỚC lúc áp 0112 còn dòng tiền chưa nộp về công ty chưa huỷ (Kế toán huỷ dòng đó)",
    sql: `SELECT l.order_id, l.id FROM bil_debt_line l JOIN bil_payment_receipt x ON x.reverses_id = l.receipt_id
     WHERE l.kind_code = 'HELD' AND l.reverses_line_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_debt_line d WHERE d.reverses_line_id = l.id)
       AND x.created_at < ${MOC_BIL("R-BIL-2")}`,
    mode: "rows",
    level: "warn",
  },
  {
    // R-ORD-DC1 (ADR-0079 điều 9, C11 = A: cảnh báo trước mốc, LỖI sau mốc; đặc tả P7, P9): đơn có người hưởng, xác nhận từ mốc 0112, giảm giá > tổng hoa hồng — CÙNG hai số
    // với trần của Task 7 (`tongHoaHongDon(…, "tinh0")`, `discountWithinCap`, «có người hưởng» = `coNguoiHuongDon`; Ruling R-73). Vi phạm khi vượt ở CẢ cách đọc lúc Xác nhận
    // (giảm giá đã lưu / tiền dòng đã lưu) LẪN cách đọc hiện hành (giảm giá hiệu lực / tiền dòng sau điều chỉnh số khách) — bớt khách sau Xác nhận (không chặn — P7) chỉ vượt
    // cách đọc thứ hai; thêm khách rồi đổi bên đặt chỉ vượt cách đọc thứ nhất (Ruling R-P23). Đếm ĐƠN.
    code: "R-ORD-DC1",
    what: "đơn có người hưởng xác nhận từ mốc 0112: giảm giá không vượt tổng hoa hồng",
    sql: DU_LIEU_R_ORD_DC1(">="),
    dem: (rows) => dsRORDDC1(rows).length,
    level: "fail",
  },
  {
    code: "R-ORD-DC1w",
    what: "đơn có người hưởng xác nhận TRƯỚC mốc 0112 có giảm giá vượt tổng hoa hồng (rà tay theo mã đơn)",
    sql: DU_LIEU_R_ORD_DC1("<"),
    dem: (rows) => dsRORDDC1(rows).length,
    level: "warn",
  },

  // ---- Đơn huỷ và cọc (ADR-0089; migration 0078 lý do huỷ, 0079 cọc đơn huỷ — năm lỗi tiền Đợt 1). LƯỚI THỨ HAI sau trigger (bắt trigger bị gỡ nhầm / SQL gõ
  // tay đi vòng). "Còn lại = 0 của đơn huỷ" (R-BIL-C0 của kế hoạch) KHÔNG có câu SQL: "còn lại" không được lưu ở đâu — chỉ hàm `conLai` tính (H-C8, bài route).
  {
    // H-C6: đơn huỷ phải có dòng lý do; dòng lý do chỉ thuộc đơn đã huỷ (lô huỷ thua khoá lạc quan không để dòng mồ côi).
    code: "R-ORD-H1",
    what: "đơn huỷ có dòng lý do huỷ, và dòng lý do chỉ thuộc đơn đã huỷ",
    sql: `SELECT (SELECT count(*) FROM orders o WHERE o.status = 'cancelled' AND o.purged_at IS NULL AND NOT EXISTS (SELECT 1 FROM ord_cancel_reason r WHERE r.order_id = o.id))
              + (SELECT count(DISTINCT r.order_id) FROM ord_cancel_reason r JOIN orders o ON o.id = r.order_id WHERE o.status <> 'cancelled')`,
    level: "fail",
  },
  {
    // H-C1 (đ15, mọi lúc): chi + chuyển ≤ duyệt ≤ tiền còn giữ lúc huỷ — đếm đơn lệch (view công bố v_bil_coc_don, cùng định nghĩa soTienCoc).
    code: "R-BIL-C1",
    what: "đơn huỷ: đã chi + đã chuyển ≤ đã duyệt ≤ tiền còn giữ lúc huỷ",
    sql: `SELECT count(*) FROM v_bil_coc_don v JOIN v_ord_cancel_state c ON c.order_id = v.order_id
     WHERE v.da_chi + v.da_chuyen > v.da_duyet OR v.da_duyet > v.con_giu_luc_huy`,
    level: "fail",
  },
  {
    // H-C7: đơn huỷ SAU bản này (dòng lý do legacy = 0) chỉ hoàn qua khoản duyệt — lần trả lại khách còn hiệu lực không gắn khoản duyệt, ghi SAU lúc huỷ.
    code: "R-BIL-C2",
    what: "đơn huỷ (sau bản cọc) không có lần trả lại khách tự do ghi sau lúc huỷ",
    sql: `SELECT count(*) FROM bil_payment_receipt r JOIN ord_cancel_reason c ON c.order_id = r.order_id AND c.reclassifies_id IS NULL AND c.legacy = 0
     WHERE r.kind_code = 'CUSTOMER_REFUND' AND r.approval_id IS NULL AND r.reverses_id IS NULL AND r.created_at > c.created_at
       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)`,
    level: "fail",
  },
  {
    // H-C2 (đ4c, X-4): người chi / chuyển ≠ người duyệt khoản; người xác nhận / từ chối ≠ người ghi dòng hoàn ngoài.
    code: "R-BIL-C3",
    what: "tách người: người chi / chuyển khác người duyệt; người xác nhận dòng hoàn ngoài khác người ghi",
    sql: `SELECT (SELECT count(*) FROM bil_payment_receipt r JOIN bil_deposit_approval a ON a.id = r.approval_id WHERE r.created_by IS a.created_by)
              + (SELECT count(*) FROM bil_outside_refund d JOIN bil_outside_refund g ON g.id = d.target_id WHERE d.created_by IS g.created_by)`,
    level: "fail",
  },
  {
    // H-C5 (đ16, lời chủ (b)): mỗi đơn tối đa MỘT dòng "đã hoàn ngoài hệ thống" đang hiệu lực (chưa bị từ chối); chỉ đơn huỷ cũ.
    code: "R-BIL-C4",
    what: "mỗi đơn tối đa một dòng đã hoàn ngoài hệ thống đang hiệu lực, chỉ đơn huỷ cũ",
    sql: `SELECT (SELECT count(*) FROM (SELECT g.order_id FROM bil_outside_refund g WHERE g.kind_code = 'RECORD'
                AND NOT EXISTS (SELECT 1 FROM bil_outside_refund x WHERE x.target_id = g.id AND x.kind_code = 'REJECT') GROUP BY g.order_id HAVING count(*) > 1))
              + (SELECT count(*) FROM bil_outside_refund g WHERE g.kind_code = 'RECORD'
                AND NOT EXISTS (SELECT 1 FROM ord_cancel_reason c WHERE c.order_id = g.order_id AND c.reclassifies_id IS NULL AND c.legacy = 1))`,
    level: "fail",
  },
  {
    // đ6: lệnh chuyển đủ hai nửa — mỗi lần chi gắn khoản TRANSFER còn hiệu lực có đúng một nửa thu ở đơn nhận, cùng số, cùng người giữ.
    code: "R-BIL-C5",
    what: "chuyển tiền sang đơn mới đủ hai nửa (đơn nhận, cùng số, cùng người giữ) — nửa chi còn hiệu lực ⇔ nửa thu khớp còn hiệu lực",
    // Hai chiều (kiểm độc lập vòng 2 CAO-2): (1) nửa chi còn hiệu lực mà không có nửa thu khớp còn hiệu lực (lô bị cắt, hoặc nửa thu bị đảo riêng);
    // (2) nửa chi đã bị đảo mà nửa thu vẫn còn hiệu lực (tiền tính hai lần). Nửa chi lẻ đã đảo (sửa dữ liệu lệch) = đạt.
    sql: `SELECT count(*) FROM bil_payment_receipt o JOIN bil_deposit_approval a ON a.id = o.approval_id AND a.kind_code = 'TRANSFER'
     WHERE o.kind_code = 'CUSTOMER_REFUND' AND o.reverses_id IS NULL
       AND (CASE WHEN EXISTS (SELECT 1 FROM bil_payment_receipt d WHERE d.reverses_id = o.id) THEN 0 ELSE 1 END)
        <> (CASE WHEN EXISTS (SELECT 1 FROM bil_payment_receipt i WHERE i.transfer_of_id = o.id AND i.order_id = a.target_order_id AND i.amount = o.amount
                         AND i.collector_party_id IS o.collector_party_id AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt di WHERE di.reverses_id = i.id)) THEN 1 ELSE 0 END)`,
    level: "fail",
  },
  {
    // F-03 (GD-B-02; Hiến chương 5.1, 5.4): đơn hết nháp (xác nhận, đã giao, hoàn tất, huỷ — kể cả đơn CHÈN THẲNG khác nháp bằng SQL tay, 0081 không chặn) có tạm tính đã lưu = Σ thành tiền các dòng. Lưới thứ
    // hai của trigger 0081 (`orders_confirm_subtotal_matches` + khoá dòng tiền / cột tiền khi đơn hết nháp). Mốc: MƯỢN mốc R-BIL-13 của 0080 (cùng một lần
    // phát hành với 0081 — module orders không ghi bảng của billing): đơn xác nhận (không có mốc xác nhận: lúc tạo) TỪ mốc lệch = LỖI; trước mốc = cảnh báo (R-ORD-15w, kèm danh sách).
    // ADR-0251 Q1.2 (bản 4 Task 7): đơn dấu 1 (phí đưa đón do bên đặt trả) ⇒ tạm tính = Σ dòng DỊCH VỤ; dấu 0 / trống ⇒ Σ MỌI dòng — cùng vế với trigger 0224 mục 6.
    code: "R-ORD-15",
    what: "đơn đã xác nhận có tạm tính khác tổng thành tiền các dòng (dấu phí bên đặt trả: chỉ dòng dịch vụ; xác nhận từ mốc 0080/0081)",
    sql: `SELECT count(*) FROM orders o WHERE o.status <> 'draft'
       AND o.subtotal <> (SELECT COALESCE(SUM(i.line_total), 0) FROM order_item i WHERE i.order_id = o.id AND (o.transfer_fee_on_booker IS NOT 1 OR i.line_kind = 'SERVICE'))
       AND COALESCE(o.confirmed_at, o.created_at) >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-13')`,
    level: "fail",
  },
  {
    code: "R-ORD-15w",
    what: "đơn đã xác nhận có tạm tính khác tổng thành tiền các dòng — xác nhận TRƯỚC mốc 0080/0081 (rà tay theo mã đơn)",
    sql: `SELECT o.order_code, o.subtotal, (SELECT COALESCE(SUM(i.line_total), 0) FROM order_item i WHERE i.order_id = o.id AND (o.transfer_fee_on_booker IS NOT 1 OR i.line_kind = 'SERVICE')) AS tong_dong
       FROM orders o WHERE o.status <> 'draft'
       AND o.subtotal <> (SELECT COALESCE(SUM(i.line_total), 0) FROM order_item i WHERE i.order_id = o.id AND (o.transfer_fee_on_booker IS NOT 1 OR i.line_kind = 'SERVICE'))
       AND COALESCE(o.confirmed_at, o.created_at) < (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-13')`,
    mode: "rows",
    level: "warn",
  },
  {
    // Phí đưa đón trên đơn (Đợt C, ADR-0147 / ADR-0203; migration 0169): mỗi dòng phí (`line_kind = 'TRANSFER_FEE'`) trỏ chặng CÙNG ĐƠN, mã mức còn tồn tại (cột `fee_rule_id` không có khoá ngoại — xem 0169), thành tiền = số lượng × đơn giá, và mức phí
    // «theo chuyến» luôn có số lượng 1. Lưới thứ hai của trigger 0007 (thành tiền) và 0169 (cột phí); chặng cùng đơn là luật chỉ máy chủ giữ nên kiểm ở đây. Chỉ đọc; R-ORD-15 giữ nguyên.
    code: "R-ORD-PD-1",
    what: "dòng phí đưa đón trỏ chặng của đơn khác (hoặc chặng không còn), dòng cũ trỏ mức phí không còn, dòng nguồn mới (0179) sai công thức giá gốc / thiếu mã chương trình / thiếu lý do đổi hoặc đơn giá đổi tay ngoài 0–5.000.000, thành tiền khác số lượng × đơn giá, hoặc mức theo chuyến có số lượng khác 1",
    sql: `SELECT count(*) FROM order_item i
       WHERE i.line_kind = 'TRANSFER_FEE'
         AND (NOT EXISTS (SELECT 1 FROM ord_transfer_leg l WHERE l.id = i.transfer_leg_id AND l.order_id = i.order_id)
           OR (i.fee_calc_source IS NULL AND i.fee_source IS NOT 'CHON' AND NOT EXISTS (SELECT 1 FROM prc_transfer_fee_rule r WHERE r.id = i.fee_rule_id))
           OR (i.fee_calc_source = 'GIA_GOC' AND (i.fee_base_price IS NULL OR (i.fee_kind IS 'PER_TRIP' AND i.unit_price <> i.fee_base_price) OR (i.fee_kind IS NOT 'PER_TRIP' AND i.unit_price <> max(0, i.fee_base_price - COALESCE(i.fee_tier_discount, 0)))))
           OR (i.fee_calc_source = 'CHUONG_TRINH' AND (i.fee_program_id IS NULL OR i.unit_price <> 0))
           OR (i.fee_calc_source = 'DOI_TAY' AND (i.fee_override_reason IS NULL OR trim(i.fee_override_reason) = '' OR i.fee_override_by IS NULL OR i.unit_price < 0 OR i.unit_price > 5000000))
           OR i.line_total <> i.quantity * i.unit_price
           OR (i.fee_kind = 'PER_TRIP' AND i.quantity <> 1))`,
    level: "fail",
  },
  {
    // ADR-0251 Q1.1 (bản 4 Task 7; phán quyết B4-R5): đơn xác nhận TỪ mốc 0224 (ord_audit_cutoff 'R-ORD-PD-4') phải mang dấu phí 0 hoặc 1 — câu xác nhận của mã luôn ghi dấu.
    // Vế «dấu 1 ⟹ bên đặt được hưởng LÚC xác nhận» KHÔNG kiểm được (vai có thể kết thúc sau xác nhận; không có bản chụp vai) — dựa vào câu xác nhận + trigger gác dấu 0224.
    code: "R-ORD-PD-4",
    what: "đơn xác nhận từ mốc 0224 không mang dấu «phí đưa đón do bên đặt trả»",
    sql: `SELECT count(*) FROM orders WHERE transfer_fee_on_booker IS NULL AND confirmed_at >= (SELECT cutoff_at FROM ord_audit_cutoff WHERE code = 'R-ORD-PD-4')`,
    level: "fail",
  },
  {
    // ADR-0251 Q1.3 (bản 4 Task 7): đơn NHÁP — tạm tính = Σ dòng dịch vụ khi bên đặt HIỆN là đối tác được hưởng, Σ mọi dòng khi không. ADR-0251 sửa đổi 9/12: vai «Khách lẻ»
    // (LD_MUA_MOI) không tính — người mua chỉ mang loại đó trả phí trong tổng (cùng vế VE_BEN_DAT_HUONG; vế loại Công ty chủ bỏ ở đây vì lệnh ghép sát trần — mức cảnh báo). Cảnh báo kèm mã đơn: nháp bị migration 0224
    // bỏ qua vì lời khai / cọc cũ lớn hơn tổng mới (phán quyết B4-R3) hiện ở đây cho tới lần lưu kế tiếp — danh sách trả lời câu Q-B4-3.
    code: "R-ORD-PD-5",
    what: "đơn nháp có tạm tính lệch luật nháp của phí đưa đón (lưu lại nháp sẽ tính lại)",
    sql: `SELECT o.order_code, o.subtotal FROM orders o WHERE o.status = 'draft' AND o.subtotal <> (SELECT COALESCE(SUM(i.line_total), 0) FROM order_item i WHERE i.order_id = o.id
       AND (i.line_kind = 'SERVICE' OR NOT EXISTS (SELECT 1 FROM v_pty_open_role JOIN v_prc_beneficiary_role USING (role_type_code) WHERE party_id = o.booker_party_id AND role_type_code <> 'LD_MUA_MOI')))`,
    mode: "rows",
    level: "warn",
  },
  {
    // ADR-0092 Đ1, đ8 (TNV-G4, KT06): đã thu RÒNG của mỗi đơn ≥ 0 (lần thu còn hiệu lực: thu cộng, trả lại khách trừ — cùng công thức trigger 0045 / 0082).
    // Mốc (bil_audit_cutoff 'R-BIL-8', 0082): đơn có lần thu ghi TỪ mốc mà âm = LỖI; chỉ có lần thu cũ hơn mốc = cảnh báo (R-BIL-8w, kèm danh sách).
    code: "R-BIL-8",
    what: "đã thu ròng của đơn không âm (đơn có lần thu ghi từ mốc 0082)",
    sql: `SELECT count(*) FROM (SELECT r.order_id, SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) AS rong
       FROM bil_payment_receipt r WHERE r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
       GROUP BY r.order_id) t WHERE t.rong < 0
       AND EXISTS (SELECT 1 FROM bil_payment_receipt a WHERE a.order_id = t.order_id AND a.created_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-8'))`,
    level: "fail",
  },
  {
    code: "R-BIL-8w",
    what: "đã thu ròng của đơn âm — chỉ có lần thu TRƯỚC mốc 0082 (Kế toán sửa bằng lệnh đảo lần hoàn)",
    sql: `SELECT t.order_id, t.rong FROM (SELECT r.order_id, SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END) AS rong
       FROM bil_payment_receipt r WHERE r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
       GROUP BY r.order_id) t WHERE t.rong < 0
       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt a WHERE a.order_id = t.order_id AND a.created_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-8'))`,
    mode: "rows",
    level: "warn",
  },
  {
    // ADR-0092 Đ2, Đ2b, đ8 (TNV-VP01, KT04 của TNV-G4): số dư cặp (bên, công ty chủ) trên đơn KHÔNG âm do dòng giữ hộ / quyết toán (nộp quá số giữ, nộp cho
    // người không giữ, nộp rồi lại "Công ty đã nhận" cùng một khoản). Âm hợp lệ do công ty nợ (dòng REFUND — người ứng tiền hoàn khách) KHÔNG tính (chỉ cộng
    // HELD + SETTLEMENT). Mốc (bil_audit_cutoff, 0080): cặp có dòng ghi TỪ mốc = LỖI; cặp chỉ có dòng cũ hơn mốc = cảnh báo (R-BIL-13w, kèm danh sách).
    // ADR-0251 Q3 (bản 4 Task 7): cộng dòng PHI_DUA_DON (bên đặt nợ Công ty phí đưa đón) — khoản nộp gồm cả phí (SV-PD-42: giữ 1.000.000, nộp 1.050.000) là hợp lệ.
    // B4-R32: chỉ dòng phí chiều bên đặt → Công ty (nợ gốc); dòng bù Công ty → bên đặt khi phí giảm / huỷ sau khi đã nộp đủ là Công ty nợ lại, âm hợp lệ.
    // ADR-0280 Đ3 mục 5 (chủ duyệt 22/12/2026; migration 0241): dòng nộp mang dấu `agent_debt_basis` (khoản nộp của bên đặt lấy trần là Công nợ còn lại) được XÉT RIÊNG —
    // xem `SO_DU_GIU_HO_THEO_CAP` / `VI_PHAM_GIU_HO` ở đầu tệp. Luật cũ cho mọi dòng không mang dấu giữ nguyên.
    code: "R-BIL-13",
    what: "số dư người giữ tiền trên đơn không âm do nộp / tất toán giữ hộ hai lần (ghi từ mốc 0080); dòng nộp theo công nợ đại lý (ADR-0280) không vượt số nợ",
    sql: `SELECT count(*) FROM (${SO_DU_GIU_HO_THEO_CAP}) WHERE (${VI_PHAM_GIU_HO}) AND luc >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-13')`,
    level: "fail",
  },
  {
    // ADR-0251 Q2.4 (bản 4 Task 7): ở đơn dấu 1, tổng ròng dòng PHI_DUA_DON của bên đặt hiện tại = phí đưa đón HIỆN HÀNH (đơn huỷ: 0), mọi bên khác = 0. Phí hiện hành tính lại
    // qua CHÍNH hàm của máy chủ (`phiHieuLuc` + dòng điều chỉnh số khách gần nhất — scripts/audit-thuong-mai.mjs `demRBilPd1`), không viết công thức phí bằng SQL.
    code: "R-BIL-PD-1",
    what: "đơn phí bên đặt trả: dòng «Phí đưa đón» trên sổ khớp phí hiện hành của đơn (đơn huỷ: 0)",
    sql: `SELECT o.id AS don, o.status AS tt, o.booker_party_id AS ben,
       (SELECT a.after_json FROM order_money_adjustment a WHERE a.order_id = o.id ORDER BY a.seq DESC LIMIT 1) AS sau,
       (SELECT json_group_array(json_array(l.order_service_id, i.fee_kind, i.fee_return_pax, i.quantity, i.unit_price, i.line_total)) FROM order_item i
         JOIN ord_transfer_leg l ON l.id = i.transfer_leg_id WHERE i.order_id = o.id AND i.line_kind = 'TRANSFER_FEE') AS phi,
       (SELECT json_group_array(json_array(d.debtor_party_id, d.creditor_party_id, d.amount)) FROM bil_debt_line d WHERE d.order_id = o.id AND d.kind_code = 'PHI_DUA_DON') AS so,
       (SELECT json_group_array(party_id) FROM v_pty_owner_company) AS ct
       FROM orders o WHERE o.transfer_fee_on_booker = 1`,
    dem: demRBilPd1,
    level: "fail",
  },
  {
    // ADR-0116 (đ9, migration 0135): lưới thứ hai sau trigger. Số ròng dòng nợ ATTRIBUTION của mỗi khoản đã ghi = số còn hiệu lực của khoản (bên chịu là công ty thì không dòng); tính theo đơn.
    code: "R-BIL-PD1",
    what: "phân định trách nhiệm: tổng dòng nợ theo đơn khớp số còn hiệu lực của các khoản do người khác công ty chịu",
    sql: `SELECT count(*) FROM (SELECT g.order_id,
        COALESCE(SUM(g.amount - COALESCE((SELECT SUM(d.amount) FROM bil_attribution d WHERE d.root_id = g.id AND d.step_code = 'REVERSAL'), 0)), 0) AS con,
        COALESCE(SUM(CASE WHEN COALESCE((SELECT e.liable_party_id FROM bil_attribution e WHERE e.root_id = g.id AND e.step_code = 'REASSIGNED' ORDER BY e.rowid DESC LIMIT 1), g.liable_party_id) IN (SELECT party_id FROM v_pty_owner_company) THEN 0
          ELSE g.amount - COALESCE((SELECT SUM(d.amount) FROM bil_attribution d WHERE d.root_id = g.id AND d.step_code = 'REVERSAL'), 0) END), 0) AS phai_co,
        COALESCE((SELECT SUM(CASE WHEN l.debtor_party_id IN (SELECT party_id FROM v_pty_owner_company) THEN -l.amount ELSE l.amount END) FROM bil_debt_line l WHERE l.order_id = g.order_id AND l.kind_code = 'ATTRIBUTION'), 0) AS ghi
      FROM bil_attribution g WHERE g.step_code = 'POSTED' GROUP BY g.order_id) WHERE phai_co <> ghi`,
    level: "fail",
  },
  {
    code: "R-BIL-PD2",
    what: "phân định trách nhiệm: người ghi sổ khác người phân định",
    sql: `SELECT count(*) FROM bil_attribution p JOIN bil_attribution r ON r.id = p.target_id WHERE p.step_code IN ('POSTED', 'REASSIGNED') AND r.step_code = 'RULING' AND p.created_by = r.created_by`,
    level: "fail",
  },
  {
    code: "R-BIL-PD3",
    what: "lần trả khách sau Đã giao có đúng số của khoản có tiền ra; khoản có tiền ra có đúng một lần trả khách",
    sql: `SELECT count(*) FROM bil_attribution p WHERE p.step_code = 'POSTED' AND p.money_out = 1
      AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt r WHERE r.attribution_id = p.id AND r.kind_code = 'CUSTOMER_REFUND' AND r.amount = p.amount)`,
    level: "fail",
  },
  {
    code: "R-BIL-13w",
    what: "số dư người giữ tiền âm do nộp / tất toán giữ hộ hai lần — dữ liệu TRƯỚC mốc 0080 (Kế toán sửa bằng lệnh đảo lần nộp)",
    sql: `SELECT order_id, ben, CASE WHEN so_thuong < 0 THEN so_thuong ELSE so_thuong + so_dau + so_thuong_mai END AS so FROM (${SO_DU_GIU_HO_THEO_CAP})
     WHERE (${VI_PHAM_GIU_HO}) AND luc < (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-13')`,
    mode: "rows",
    level: "warn",
  },
  {
    // ADR-0115 điều 1, 2 (migration 0094; đóng HC-4.2 phần công nợ): MỌI phiếu ADJUSTMENT ghi TỪ mốc R-BIL-14 đều có yêu cầu ĐÃ DUYỆT — dòng APPROVE trỏ đúng dòng
    // REQUEST của phiếu, cùng đơn, do người KHÁC người tạo yêu cầu duyệt, và chính người duyệt ghi phiếu. Lưới thứ hai sau các trigger 0094 (bắt trường hợp trigger bị gỡ
    // nhầm hay SQL gõ tay đi vòng). Phiếu cũ hơn mốc (không có yêu cầu) đi vào R-BIL-14w (cảnh báo), không tính lỗi.
    code: "R-BIL-14",
    what: "phiếu điều chỉnh công nợ ghi từ mốc 0094 đều có yêu cầu đã được người khác duyệt",
    sql: `SELECT count(*) FROM bil_posting p
     WHERE p.kind_code = 'ADJUSTMENT' AND p.created_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-14')
       AND NOT EXISTS (SELECT 1 FROM bil_adjustment_request a JOIN bil_adjustment_request r ON r.id = a.target_id AND r.kind_code = 'REQUEST'
         WHERE a.kind_code = 'APPROVE' AND r.id = p.request_id AND r.order_id = p.order_id AND a.created_by <> r.created_by AND a.created_by = p.created_by)`,
    level: "fail",
  },
  {
    code: "R-BIL-14w",
    what: "phiếu điều chỉnh công nợ TRƯỚC mốc 0094 (không qua duyệt) — chỉ ghi nhận, không sửa",
    sql: `SELECT p.id, p.order_id, p.created_at FROM bil_posting p
     WHERE p.kind_code = 'ADJUSTMENT' AND p.request_id IS NULL AND p.created_at < (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-14')`,
    mode: "rows",
    level: "warn",
  },
  {
    // ADR-0115 điều 4 (trần cộng dồn): tổng điều chỉnh TĂNG nợ còn hiệu lực của một đơn không vượt trần chụp lúc duyệt (cap_snapshot lớn nhất của các lần duyệt tăng nợ
    // của đơn — Hiến chương 5.6: bản chụp để đối chiếu, không phải nguồn tính thứ hai). Số tiền lấy từ DÒNG NỢ thật; dòng đã bị đảo không tính.
    code: "R-BIL-15",
    what: "tổng điều chỉnh tăng nợ còn hiệu lực của đơn không vượt trần chụp lúc duyệt",
    sql: `SELECT count(*) FROM (SELECT p.order_id, SUM(l.amount) AS tong, MAX(a.cap_snapshot) AS tran
       FROM bil_adjustment_request a JOIN bil_posting p ON p.request_id = a.target_id JOIN bil_debt_line l ON l.posting_id = p.id
       WHERE a.kind_code = 'APPROVE' AND a.direction = 'INCREASE' AND l.reverses_line_id IS NULL
         AND NOT EXISTS (SELECT 1 FROM bil_debt_line r WHERE r.reverses_line_id = l.id)
       GROUP BY p.order_id HAVING SUM(l.amount) > MAX(a.cap_snapshot))`,
    level: "fail",
  },
  {
    // ADR-0092 Đ6 + ADR-0108 đ4 (T2; migration 0088): mỗi mã giao dịch — các dòng nối CÒN HIỆU LỰC (vị từ hieuLuc) cùng MỘT số thực chuyển, không hai lần thu
    // cùng đơn, tổng lần thu ≤ số thực chuyển. Lưới thứ hai sau trigger 0088 (b)(c)(d).
    code: "R-BIL-D6a",
    what: "mỗi mã giao dịch ngân hàng: cùng số thực chuyển, không trùng đơn, tổng lần thu không vượt số thực chuyển",
    sql: `SELECT count(*) FROM (SELECT t.txn_code FROM bil_receipt_bank_txn t JOIN bil_payment_receipt r ON r.id = t.receipt_id
       WHERE r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
       GROUP BY t.txn_code
       HAVING count(DISTINCT t.transferred_amount) > 1 OR count(*) > count(DISTINCT r.order_id) OR SUM(r.amount) > MAX(t.transferred_amount))`,
    level: "fail",
  },
  {
    // C1 đường 2 (Kế toán / Toàn quyền tự ghi — CHỈ máy chủ đòi mã, không có phiếu để gắn trigger): lần thu CK – Công ty thu còn hiệu lực ghi TỪ mốc 'R-BIL-D6'
    // đã là "công ty nhận" (không có dòng giữ hộ và không còn đang đối chiếu, hoặc dòng giữ hộ đã được "Công ty đã nhận") mà KHÔNG có mã. Bỏ nửa thu của lệnh chuyển cọc (transfer_of_id).
    // Đã lần mọi câu chèn bil_payment_receipt (lập kế hoạch 2026-10-08): lần thu CUSTOMER_PAYMENT gốc chỉ sinh ở ghiLanThu, daGiao, Thay lần thu (đều đòi mã)
    // và nửa thu chuyển cọc (có transfer_of_id); chi hoàn cọc / hoàn khách là CUSTOMER_REFUND. Thêm đường ghi lần thu mới ⇒ xét lại luật này.
    // ADR-0120 (migration 0099): khoản MỚI đang đối chiếu (dấu DECLARED chưa có CONFIRMED, không dòng giữ hộ) chưa là "công ty nhận" ⇒ chưa đòi mã; xác nhận xong (CONFIRMED) thì đòi.
    code: "R-BIL-D6b",
    what: "lần thu chuyển khoản – Công ty thu ghi từ mốc 0088 đã được công ty nhận đều có mã giao dịch ngân hàng",
    sql: `SELECT count(*) FROM bil_payment_receipt r
     WHERE r.kind_code = 'CUSTOMER_PAYMENT' AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
       AND r.transfer_of_id IS NULL AND r.collector_role_code = 'COMPANY' AND r.method_code = 'BANK_TRANSFER'
       AND r.created_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-D6')
       AND NOT EXISTS (SELECT 1 FROM bil_receipt_bank_txn t WHERE t.receipt_id = r.id)
       AND ((NOT EXISTS (SELECT 1 FROM bil_debt_line l WHERE l.receipt_id = r.id AND l.kind_code = 'HELD' AND l.reverses_line_id IS NULL)
             AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon dc WHERE dc.receipt_id = r.id AND dc.kind_code = 'DECLARED'
                             AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon xc WHERE xc.receipt_id = r.id AND xc.kind_code = 'CONFIRMED')))
         OR EXISTS (SELECT 1 FROM bil_debt_line d JOIN bil_posting p ON p.id = d.posting_id WHERE d.receipt_id = r.id AND p.kind_code = 'COMPANY_RECEIVED'))`,
    level: "fail",
  },
  {
    // Kiểm toán 14/11 (T2; migration 0166): khoản nộp đại lý ĐÃ XÁC NHẬN thì phiếu SETTLEMENT của nó còn một dòng hiệu lực (chưa bị đảo) đúng số tiền khoản nộp — sổ đảo
    // mà khoản vẫn «đã xác nhận» là lệch. Chỉ tính khoản xác nhận TỪ mốc 'R-BIL-NP' (trước mốc, lệnh «huỷ dòng sổ» chưa bị chặn nên không đòi). Lưới thứ hai sau trigger
    // `bil_debt_line_remittance_no_reversal` và câu chặn ở `ghiDieuChinh`.
    code: "R-BIL-NP1",
    what: "khoản nộp đại lý đã xác nhận có dòng quyết toán còn hiệu lực đúng số tiền",
    sql: `SELECT count(*) FROM bil_agent_remittance a
     WHERE a.status_code = 'CONFIRMED' AND a.decided_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-NP')
       AND NOT EXISTS (SELECT 1 FROM bil_debt_line l WHERE l.posting_id = a.posting_id AND l.kind_code = 'SETTLEMENT' AND l.reverses_line_id IS NULL AND l.amount = a.amount
                         AND NOT EXISTS (SELECT 1 FROM bil_debt_line x WHERE x.reverses_line_id = l.id))`,
    level: "fail",
  },
  {
    // Kiểm toán 14/11 (T1; migration 0166): khoản nộp xác nhận TỪ mốc 'R-BIL-NP' đều có dòng mã giao dịch ngân hàng (lưới thứ hai sau trigger `bank_txn_required`; mốc dùng
    // ngày xác nhận vì khoản ghi trước mốc nhưng xác nhận sau mốc cũng bị trigger đòi mã).
    code: "R-BIL-NP2",
    what: "khoản nộp đại lý xác nhận từ mốc 0166 đều có mã giao dịch ngân hàng",
    sql: `SELECT count(*) FROM bil_agent_remittance a
     WHERE a.status_code = 'CONFIRMED' AND a.decided_at >= (SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-NP')
       AND NOT EXISTS (SELECT 1 FROM bil_remittance_bank_txn t WHERE t.remittance_id = a.id)`,
    level: "fail",
  },
  {
    // H-C3 (đ5): khoản duyệt của đơn KHÁCH HUỶ không ghi sau hạn hoàn cọc (ngày khởi hành muộn nhất / ngày huỷ + 60).
    code: "R-BIL-C6",
    what: "khoản duyệt hoàn cọc của đơn khách huỷ nằm trong hạn",
    sql: `SELECT count(*) FROM bil_deposit_approval a JOIN v_ord_cancel_state c ON c.order_id = a.order_id
     WHERE a.voids_id IS NULL AND c.group_code = 'KHACH_HUY' AND a.approved_date > c.refund_deadline`,
    level: "fail",
  },

  // ---- Khách đặt cọc trước (ADR-0159, migration 0136). Lưới thứ hai sau lính gác của lô xác nhận và trigger của cột. Dấu nhận ra khoản: ghi chú cố định `GHI_CHU_KHOAN_LOI_KHAI`. ----
  {
    code: "R-BIL-DC1",
    what: "đơn nháp có khoản thu sinh từ lời khai đặt cọc (ADR-0159 Đ1 mục 2; ADR-0135 Đ7)",
    sql: `SELECT count(*) FROM bil_payment_receipt r JOIN orders o ON o.id = r.order_id WHERE o.status = 'draft' AND r.kind_code = 'CUSTOMER_PAYMENT' AND r.note = 'Khách đặt cọc trước' AND r.reverses_id IS NULL`,
    level: "fail",
  },
  {
    code: "R-BIL-DC2",
    // ADR-0274: số khai của người lập văn phòng («Khách thanh toán trước») sinh khoản thu THƯỜNG — Kế toán sửa được như mọi khoản thu, nên bằng chứng «đã sinh lúc xác nhận» là
    // dòng nhật ký `payment_recorded` của lô (nhật ký chỉ-thêm), không phải ghi chú của khoản đang sống.
    // ADR-0283 Đ2: đơn theo luật sổ mới giữ số khai trên đơn, KHÔNG sinh khoản thu ⇒ ngoài phạm vi.
    what: "đơn đã xác nhận có số khai (đặt cọc cho đối tác / thanh toán trước) mà không có khoản thu đúng số hoặc dấu vết đã sinh khoản thu (ADR-0159 Đ1 mục 3; ADR-0274 Đ3)",
    sql: `SELECT count(*) FROM orders o WHERE o.status = 'confirmed' AND o.declared_deposit > 0 AND o.agent_ledger_basis IS NOT 1
      AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt r WHERE r.order_id = o.id AND r.kind_code = 'CUSTOMER_PAYMENT' AND r.note = 'Khách đặt cọc trước' AND r.reverses_id IS NULL AND r.amount = o.declared_deposit)
      AND NOT EXISTS (SELECT 1 FROM audit_log a WHERE a.order_id = o.id AND a.action = 'payment_recorded' AND a.detail LIKE 'Khách thanh toán trước %')`,
    level: "fail",
  },
  {
    code: "R-BIL-DC3",
    what: "khoản thu sinh từ lời khai đặt cọc mà mang dấu chờ đối chiếu — sẽ chặn «Đã giao» (ADR-0159 Đ1 mục 3)",
    sql: `SELECT count(*) FROM bil_receipt_recon d JOIN bil_payment_receipt r ON r.id = d.receipt_id WHERE d.kind_code = 'DECLARED' AND r.kind_code = 'CUSTOMER_PAYMENT' AND r.note = 'Khách đặt cọc trước' AND r.reverses_id IS NULL`,
    level: "fail",
  },
  {
    code: "R-BIL-DC4",
    what: "đơn nháp có lời khai đặt cọc lớn hơn tổng (ADR-0159 Đ1 mục 4)",
    sql: `SELECT count(*) FROM orders o WHERE o.status = 'draft' AND o.declared_deposit > o.total`,
    level: "fail",
  },

  // ---- Sổ chỉ ghi luồng A (ADR-0283, ADR-0284, ADR-0287; lát L7). Chỉ xét đơn mang dấu luật sổ mới; đơn dấu 0 và trống không có mặt ở đây. Mã LA-* của kế hoạch mang đầu
  // R-BIL- để soát tiền hằng ngày (`NHOM_SOAT_TIEN_VE`) chạy cùng. Lưới thứ hai sau trigger 0242 và lưới của phiếu chốt. ----
  {
    // LA-1. Số tính lại đi qua CHÍNH hàm «Đối tác trả Công ty» của Phiếu (`doiTacTraTheoBanChup`), phí đưa đón bằng 0 vì phí đã có dòng riêng. Không cộng phiếu điều chỉnh (sửa có người duyệt).
    code: "R-BIL-LA1",
    what: "LA-1: phiếu chốt của đơn luật sổ mới có đúng một dòng «đối tác phải trả theo giá đại lý», bên đặt nợ Công ty, bằng tổng giá đại lý tính lại (ADR-0283 Đ5)",
    sql: `SELECT p.id AS phieu, o.order_code AS ma_don, o.booker_party_id AS ben, (SELECT json_group_array(party_id) FROM v_pty_owner_company) AS chu,
       ${DONG_PHIEU("MUA_GIA_DAI_LY")} AS nghia_vu, ${COT_DICH_VU("s")}
     FROM bil_posting p JOIN orders o ON o.id = p.order_id JOIN order_service s ON s.order_id = p.order_id
     WHERE p.kind_code = 'DELIVERED' AND ${PHIEU_HIEU_LUC("p")} AND o.agent_ledger_basis IS 1 ORDER BY p.id, s.sort_order, s.id`,
    dem: (rows) => dsLa1(rows).length,
    level: "fail",
  },
  {
    // LA-2. Vế (a)(b) là lớp (7) của ADR-0283 Đ2 (trigger `bil_receipt_basis_partner`, `bil_debt_line_basis_partner`); vế (c): hai loại dòng mới chỉ có ở đơn luật mới, chỉ ở phiếu chốt
    // hoặc phiếu điều chỉnh. Đếm dòng gốc, kể cả dòng đã bị đảo: đã từng ghi là đã lọt.
    code: "R-BIL-LA2",
    what: "LA-2: đơn luật sổ mới không có khoản thu, dòng giữ hộ của bên đặt, dòng hoa hồng, dòng giảm giá bên đặt chịu; hai loại dòng mới không nằm ở đơn luật cũ (ADR-0283 Đ2)",
    sql: `SELECT (SELECT count(*) FROM bil_payment_receipt r JOIN orders o ON o.id = r.order_id
         WHERE o.agent_ledger_basis IS 1 AND r.kind_code = 'CUSTOMER_PAYMENT' AND r.reverses_id IS NULL AND (r.collector_role_code = 'BOOKER' OR r.collector_party_id = o.booker_party_id))
       + (SELECT count(*) FROM bil_debt_line l JOIN orders o ON o.id = l.order_id WHERE o.agent_ledger_basis IS 1 AND l.reverses_line_id IS NULL
         AND (l.kind_code IN ('HOA_HONG', 'GIAM_GIA_BEN_DAT') OR l.kind_code = 'HELD' AND o.booker_party_id IN (l.debtor_party_id, l.creditor_party_id)))
       + (SELECT count(*) FROM bil_debt_line l WHERE l.kind_code IN ('MUA_GIA_DAI_LY', 'THU_HO') AND l.reverses_line_id IS NULL
         AND (NOT ${LA_DON_LUAT_MOI("l.order_id")} OR NOT EXISTS (SELECT 1 FROM bil_posting p WHERE p.id = l.posting_id AND p.kind_code IN ('DELIVERED', 'ADJUSTMENT')))) AS n`,
    level: "fail",
  },
  {
    // LA-3. Sau bước chốt không lệnh nào đổi khoản thu (ADR-0283 Đ9), nên so được mọi lúc. Dòng thu hộ không ghi khi tổng bằng 0.
    code: "R-BIL-LA3",
    what: "LA-3: dòng «Tour Đảo đã thu hộ» của phiếu chốt bằng tổng khoản thu ròng của đơn luật sổ mới, Công ty nợ bên đặt, không cộng phiếu điều chỉnh (ADR-0283 Đ5)",
    sql: `SELECT count(*) FROM (SELECT ${THU_RONG("p.order_id")} AS rong,
         (SELECT count(*) FROM bil_debt_line l WHERE l.posting_id = p.id AND l.kind_code = 'THU_HO' AND l.reverses_line_id IS NULL) AS so_dong,
         (SELECT COALESCE(SUM(l.amount), 0) FROM bil_debt_line l WHERE l.posting_id = p.id AND l.kind_code = 'THU_HO' AND l.reverses_line_id IS NULL) AS tong,
         (SELECT count(*) FROM bil_debt_line l WHERE l.posting_id = p.id AND l.kind_code = 'THU_HO' AND l.reverses_line_id IS NULL
            AND (l.creditor_party_id IS NOT o.booker_party_id OR NOT ${LA_CONG_TY("l.debtor_party_id")})) AS sai_ben
       FROM bil_posting p JOIN orders o ON o.id = p.order_id
       WHERE p.kind_code = 'DELIVERED' AND ${PHIEU_HIEU_LUC("p")} AND o.agent_ledger_basis IS 1) x
     WHERE x.tong <> x.rong OR x.so_dong <> (x.rong > 0) OR x.sai_ben > 0`,
    level: "fail",
  },
  {
    // LA-4w. Hợp lệ (bớt khách sau khi đã nộp đủ; Kế toán xác nhận cả khoản chuyển khoản lẫn tiền mặt thu hộ): chỉ để Kế toán biết còn tiền phải trả lại đối tác. Trước bước chốt nợ tính bằng
    // cùng hàm của Phiếu; sau bước chốt đọc số dư sổ (ADR-0283 Đ7). Đơn huỷ không xét: phần đã nộp là «Công ty nợ», Sổ công nợ đã nêu.
    code: "R-BIL-LA4w",
    what: "LA-4w: đơn luật sổ mới có tiền đối tác đã nộp vượt số nợ — Tour Đảo đang nợ lại đối tác (ADR-0283 Đ10)",
    sql: `SELECT o.id AS don, o.order_code AS ma_don, EXISTS (SELECT 1 FROM bil_posting p WHERE p.order_id = o.id AND p.kind_code = 'DELIVERED' AND ${PHIEU_HIEU_LUC("p")}) AS da_chot,
       ${THU_RONG("o.id", ` AND NOT ${THU_DANG_CHO("r")}`)} AS thu,
       (SELECT json_group_array(json_array(l.kind_code, CASE WHEN l.debtor_party_id = o.booker_party_id THEN l.amount ELSE -l.amount END )) FROM bil_debt_line l
          WHERE l.order_id = o.id AND (l.debtor_party_id = o.booker_party_id AND ${LA_CONG_TY("l.creditor_party_id")} OR l.creditor_party_id = o.booker_party_id AND ${LA_CONG_TY("l.debtor_party_id")})) AS so,
       (SELECT json_group_array(json_array(g.order_service_id, i.fee_kind, i.fee_return_pax, i.quantity, i.unit_price, i.line_total)) FROM order_item i
          JOIN ord_transfer_leg g ON g.id = i.transfer_leg_id WHERE i.order_id = o.id AND i.line_kind = 'TRANSFER_FEE') AS phi, ${COT_DICH_VU("s")}
     FROM orders o JOIN order_service s ON s.order_id = o.id WHERE o.agent_ledger_basis IS 1 AND o.status = 'confirmed'
       AND EXISTS (SELECT 1 FROM bil_debt_line n WHERE n.order_id = o.id AND n.kind_code = 'SETTLEMENT') ORDER BY o.id, s.sort_order, s.id`,
    dem: (rows) => dsLa4w(rows).length,
    level: "warn",
    note: "cảnh báo, không làm hỏng kiểm: Kế toán xem Sổ công nợ; sau bước chốt trả bằng nút «Công ty trả», trước đó chờ tới bước chốt",
  },
  {
    // LA-5w. Tiền mặt nhân viên đã báo thu mà Kế toán chưa trả lời: nợ của đối tác chưa giảm, bước chốt bị giữ (ADR-0287 mục 2, 7).
    code: "R-BIL-LA5w",
    what: `LA-5w: tiền mặt nhân viên đã báo thu ở đơn luật sổ mới chờ Kế toán xác nhận quá ${NGAY_CHO_TIEN_MAT} ngày (ADR-0287)`,
    sql: `SELECT count(*) FROM bil_payment_receipt r JOIN orders o ON o.id = r.order_id
     WHERE o.agent_ledger_basis IS 1 AND r.kind_code = 'CUSTOMER_PAYMENT' AND r.collector_role_code = 'STAFF' AND ${THU_HIEU_LUC("r")} AND ${THU_DANG_CHO("r")}
       AND r.created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${NGAY_CHO_TIEN_MAT} days')`,
    level: "warn",
    note: "cảnh báo, không làm hỏng kiểm: Kế toán xác nhận hoặc huỷ khoản kèm lý do ở trang đơn",
  },
  {
    // LA-6 (nợ của lát L2). Trigger chỉ biết khoản nào ĐƯỢC mang dấu chờ, không biết khoản nào PHẢI mang: vế đó chỉ máy chủ canh (`laTienMatNhanVienCho`). Người ghi là Kế toán hay không
    // xét theo quyền LÚC GHI (ô `ledger.write`: Kế toán, Quản trị hệ thống). Nửa thu của lệnh chuyển cọc không phải tiền mới thu.
    code: "R-BIL-LA6",
    what: "LA-6: tiền mặt nhân viên thu ở đơn luật sổ mới, người ghi không phải Kế toán, đều mang dấu chờ Kế toán xác nhận (ADR-0287 mục 1)",
    sql: `SELECT count(*) FROM bil_payment_receipt r JOIN orders o ON o.id = r.order_id
     WHERE o.agent_ledger_basis IS 1 AND r.kind_code = 'CUSTOMER_PAYMENT' AND r.reverses_id IS NULL AND r.transfer_of_id IS NULL AND r.collector_role_code = 'STAFF' AND r.method_code = 'CASH'
       AND r.created_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon d WHERE d.receipt_id = r.id AND d.kind_code = 'DECLARED')
       AND NOT EXISTS (SELECT 1 FROM stf_permission q WHERE q.staff_id = r.created_by AND q.permission_type_code IN ('ACCOUNTING', 'SUPER_ADMIN')
         AND q.valid_from_at <= r.created_at AND (q.valid_to_at IS NULL OR q.valid_to_at > r.created_at))`,
    level: "fail",
  },
  // LA-7, LA-8, LA-9: lưới sau ba trigger của lát L6 (0242 mục L6-1, L6-2, L6-3). Trigger chỉ thấy lúc ghi; ba câu này thấy dòng lọt vào khi trigger bị gỡ, hoặc SQL gõ tay đi vòng.
  {
    // «Phía đối tác» đúng câu của trigger: bên đặt hiện tại, hoặc bên có dòng nộp mang dấu ở đơn (đối tác cũ). Xét TẠI LÚC GHI dòng: trước giờ chốt và trước giờ ghi lý do huỷ.
    code: "R-BIL-LA7",
    what: "LA-7: đơn luật sổ mới chưa chốt, chưa huỷ không trả lại tiền nộp trước cho đối tác bằng phiếu quyết toán (ADR-0283 Đ10)",
    sql: `SELECT count(*) FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id JOIN orders o ON o.id = l.order_id
     WHERE o.agent_ledger_basis IS 1 AND l.kind_code = 'SETTLEMENT' AND l.reverses_line_id IS NULL AND p.kind_code = 'SETTLEMENT' AND ${LA_CONG_TY("l.creditor_party_id")}
       AND (l.debtor_party_id = o.booker_party_id OR EXISTS (SELECT 1 FROM bil_debt_line n WHERE n.order_id = l.order_id AND n.agent_debt_basis = 1 AND n.creditor_party_id = l.debtor_party_id))
       AND (o.delivered_at IS NULL OR o.delivered_at > l.created_at) AND NOT EXISTS (SELECT 1 FROM ord_cancel_reason c WHERE c.order_id = l.order_id AND c.created_at <= l.created_at)`,
    level: "fail",
  },
  {
    // Lô chốt của đơn luật sổ mới không ghi khoản thu nào, nên khoản cùng giờ với giờ chốt cũng là lọt.
    code: "R-BIL-LA8",
    what: "LA-8: đơn luật sổ mới đã chốt không có khoản thu, khoản trả khách, dòng huỷ khoản thu nào ghi từ lúc chốt trở đi (ADR-0283 Đ9)",
    sql: `SELECT count(*) FROM bil_payment_receipt r JOIN orders o ON o.id = r.order_id WHERE o.agent_ledger_basis IS 1 AND o.delivered_at IS NOT NULL AND r.created_at >= o.delivered_at`,
    level: "fail",
  },
  {
    code: "R-BIL-LA9",
    what: "LA-9: đơn luật sổ mới không có đề nghị hay quyết định «Hoàn tiền, bồi thường» (ADR-0283 Đ9)",
    sql: `SELECT count(*) FROM bil_attribution a JOIN orders o ON o.id = a.order_id WHERE o.agent_ledger_basis IS 1`,
    level: "fail",
  },
  {
    code: "R-ORD-LA1",
    what: "đơn mang dấu luật sổ mới thì mang dấu «phí đưa đón do bên đặt trả» (hai dấu ghi cùng câu xác nhận — ADR-0283 Đ1)",
    sql: `SELECT count(*) FROM orders WHERE agent_ledger_basis IS 1 AND transfer_fee_on_booker IS NOT 1`,
    level: "fail",
  },
  {
    // Vai của bên đặt có thể đổi sau xác nhận; dấu phí là bản chụp của đúng vị từ «đối tác trả phí» lúc xác nhận (cùng câu, cùng vị từ, không đổi về sau) nên đọc thay vai. Mốc: dòng đang là
    // hiện hành lúc xác nhận. Hai lần đọc cách nhau 1 phút phải cùng nói «đã bắt đầu»: máy chủ đọc mốc trước khi ghi giờ xác nhận, đơn trúng đúng lúc đặt hay dừng mốc thì không kết luận.
    code: "R-ORD-LA2",
    what: "đơn của đối tác trả phí xác nhận từ ngày bắt đầu luật sổ mới đều mang dấu luật sổ mới (ADR-0283 Đ1)",
    sql: `SELECT count(*) FROM orders o WHERE o.transfer_fee_on_booker = 1 AND o.agent_ledger_basis IS NOT 1 AND o.confirmed_at IS NOT NULL
       AND ${["-0 seconds", "-60 seconds"].map((lui) => `date(o.confirmed_at, '+7 hours') >= (SELECT m.start_date FROM bil_ledger_basis_start m
         WHERE m.valid_from_at <= strftime('%Y-%m-%dT%H:%M:%fZ', o.confirmed_at, '${lui}') ORDER BY m.valid_from_at DESC LIMIT 1)`).join(" AND ")}`,
    level: "fail",
  },

  // ---- Giấy tờ của người + xe (ADR-0040, Vận chuyển lượt 1a). Migration *_giay_to_cua_nguoi / *_van_chuyen_xe trở lên: D1 chưa áp thì các câu dưới lỗi
  // "no such table" → script thoát mã 2 (không phải dữ liệu sạch) — `npm run trien-khai` chạy kiểm SAU khi áp migration. Là LƯỚI THỨ HAI sau trigger/chỉ mục
  // của migration (bắt trường hợp trigger/chỉ mục bị gỡ nhầm hay SQL gõ tay đi vòng).
  {
    code: "R-PTY-2",
    what: "một số CCCD thuộc đúng một người (dòng chưa huỷ)",
    sql: `SELECT count(*) FROM (SELECT number_key FROM pty_person_document WHERE document_type_code = 'CCCD' AND voided_at IS NULL AND number_key IS NOT NULL
          GROUP BY number_key HAVING count(DISTINCT party_id) > 1)`,
    level: "fail",
  },
  {
    code: "R-PTY-3",
    what: "dòng gia hạn giấy tờ của người cùng người, cùng loại với dòng trước; mỗi dòng tối đa một dòng gia hạn chưa huỷ",
    sql: `SELECT (SELECT count(*) FROM pty_person_document n JOIN pty_person_document p ON p.id = n.previous_id
                  WHERE p.party_id <> n.party_id OR p.document_type_code <> n.document_type_code)
          + (SELECT count(*) FROM (SELECT previous_id FROM pty_person_document WHERE previous_id IS NOT NULL AND voided_at IS NULL GROUP BY previous_id HAVING count(*) > 1))`,
    level: "fail",
  },
  // R-PTY-4: nhật ký KHÔNG chứa số giấy tờ của người (ADR-0040 D2). So `detail` đã bỏ khoảng trắng . - / và viết HOA với mọi number_key dài ≥ 8 (số ngắn
  // hơn dễ trùng ngẫu nhiên với chữ khác). Mức warn-unless-strict: e2e chạy --strict nên ĐỎ; production (npm run trien-khai, không --strict) chỉ cảnh báo —
  // nhật ký chỉ-thêm, một dòng lỡ ghi không xoá được, "fail" sẽ đỏ vĩnh viễn và chặn mọi lần triển khai sau.
  {
    code: "R-PTY-4",
    what: "nhật ký không chứa số giấy tờ của người (CCCD, bằng lái…)",
    sql: `SELECT count(*) FROM audit_log a WHERE a.detail IS NOT NULL AND EXISTS (
            SELECT 1 FROM pty_person_document d WHERE d.number_key IS NOT NULL AND length(d.number_key) >= 8
              AND instr(upper(replace(replace(replace(replace(a.detail, ' ', ''), '.', ''), '-', ''), '/', '')), d.number_key) > 0)`,
    level: "warn-unless-strict",
    note: "nhật ký chỉ-thêm — không gỡ được; báo chủ dự án ngay, đây là dữ liệu cá nhân (số giấy tờ lọt vào nhật ký — tìm route ghi sai)",
  },
  // R-PD-1 (Hiến chương 5.20, lát H-0 Gói 2): nhật ký không chứa giá trị cột hạng N3 nào khác ngoài số giấy tờ người (đã có R-PTY-4). Danh sách cột: COT_N3_NHAT_KY.
  // Mức warn-unless-strict như R-PTY-4: nhật ký chỉ-thêm — một dòng lỡ ghi không xoá được, "fail" sẽ chặn vĩnh viễn mọi lần triển khai sau.
  {
    code: "R-PD-1",
    what: "nhật ký không chứa giá trị cột hạng N3 (nơi cấp giấy tờ, giấy phép tổ chức…)",
    sql: `SELECT count(*) FROM audit_log a WHERE a.detail IS NOT NULL AND (${DO_COT_N3.join(" OR ")})`,
    level: "warn-unless-strict",
    note: "nhật ký chỉ-thêm — không gỡ được; báo chủ dự án ngay, đây là dữ liệu cá nhân hạng N3 lọt vào nhật ký (tìm route ghi sai)",
  },
  // R-PTY-5 (ADR-0048 B1.2): quan hệ "Tài xế của" đang mở đi từ hồ sơ NGƯỜI — lưới thứ hai của trigger pty_relationship_drives_for_person (chỉ canh INSERT).
  // KHÔNG kiểm "đầu tới đang là nhà xe": nhà xe thôi hợp tác (đóng vai) thì quan hệ còn mở vẫn hợp lệ (ADR-0048 D1 — quan hệ không tự đóng).
  {
    code: "R-PTY-5",
    what: "quan hệ 'Tài xế của' đang mở đi từ hồ sơ cá nhân (người lái), không từ hồ sơ tổ chức",
    sql: `SELECT count(*) FROM pty_party_relationship r JOIN pty_party p ON p.id = r.from_party_id
     WHERE r.relationship_type_code = 'DRIVES_FOR' AND r.valid_to_date IS NULL AND p.party_kind <> 'PERSON'`,
    level: "fail",
  },
  // R-PTY-6 (đặc tả 2026-09-29 Transportation Kernel, K-05 / lỗ LH-06): API "Kết thúc" vai / quan hệ nhận ngày BẤT KỲ, còn mọi nơi đọc "đang mở" chỉ xét
  // `valid_to_date IS NULL` — ghi ngày tương lai là đóng NGAY (màn hiện ngày tương lai). Giao diện luôn gửi hôm nay; chỉ gọi API tay mới gặp. Hôm nay theo
  // giờ Việt Nam = `date('now', '+7 hours')` (như migration; `date('now')` là UTC). Mức warn: chỉ PHÁT HIỆN, không chặn — đổi luật nhận ngày là việc của parties.
  {
    code: "R-PTY-6",
    what: "vai hồ sơ / quan hệ hồ sơ có ngày kết thúc sau hôm nay (giờ Việt Nam)",
    sql: `SELECT (SELECT count(*) FROM pty_party_role WHERE valid_to_date > date('now', '+7 hours'))
          + (SELECT count(*) FROM pty_party_relationship WHERE valid_to_date > date('now', '+7 hours'))`,
    level: "warn",
    note: "cảnh báo, không chặn phát hành: vai / quan hệ này đã bị coi là KẾT THÚC từ lúc bấm, dù màn hiện ngày trong tương lai — Quản trị xem lại dòng đó (ai gọi API với ngày tương lai)",
  },
  // ---- Hồ sơ mở rộng (ADR-0122, migration *_ho_so_mo_rong — lát H-1 Gói 2). D1 chưa áp migration thì các câu dưới lỗi "no such table" → thoát mã 2;
  // `npm run trien-khai` chạy kiểm SAU khi áp. Lưới thứ hai sau trigger (bắt trigger bị gỡ nhầm hay SQL gõ tay đi vòng).
  {
    code: "R-PTY-7",
    what: "một số giấy chứng nhận đăng ký kinh doanh thuộc đúng một tổ chức (dòng chưa huỷ)",
    sql: `SELECT count(*) FROM (SELECT number_key FROM pty_organization_document WHERE document_type_code = 'GPKD' AND voided_at IS NULL AND number_key IS NOT NULL
          GROUP BY number_key HAVING count(DISTINCT party_id) > 1)`,
    level: "fail",
  },
  {
    code: "R-PTY-8",
    what: "dòng gia hạn giấy tờ tổ chức cùng tổ chức, cùng loại với dòng trước; mỗi dòng tối đa một dòng gia hạn chưa huỷ",
    sql: `SELECT (SELECT count(*) FROM pty_organization_document n JOIN pty_organization_document p ON p.id = n.previous_id
                  WHERE p.party_id <> n.party_id OR p.document_type_code <> n.document_type_code)
          + (SELECT count(*) FROM (SELECT previous_id FROM pty_organization_document WHERE previous_id IS NOT NULL AND voided_at IS NULL GROUP BY previous_id HAVING count(*) > 1))`,
    level: "fail",
  },
  {
    code: "R-PTY-9",
    what: "mỗi dòng xác minh trỏ đúng dòng giấy tờ / liên hệ của đúng hồ sơ",
    sql: `SELECT count(*) FROM pty_verification v WHERE
            (v.target_kind = 'PERSON_DOCUMENT' AND NOT EXISTS (SELECT 1 FROM pty_person_document d WHERE d.id = v.target_id AND d.party_id = v.party_id))
         OR (v.target_kind = 'ORG_DOCUMENT' AND NOT EXISTS (SELECT 1 FROM pty_organization_document d WHERE d.id = v.target_id AND d.party_id = v.party_id))
         OR (v.target_kind = 'CONTACT' AND NOT EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.id = v.target_id AND c.party_id = v.party_id))`,
    level: "fail",
  },
  {
    code: "R-PTY-10",
    what: "liên hệ địa chỉ (ADDRESS) chỉ ở hồ sơ cá nhân",
    sql: "SELECT count(*) FROM pty_contact_point c WHERE c.contact_kind_code = 'ADDRESS' AND NOT EXISTS (SELECT 1 FROM pty_person p WHERE p.party_id = c.party_id)",
    level: "fail",
  },
  // R-PTY-11 (ADR-0123 đ4): lô tải lên chèn dòng tệp + dòng nối cùng lúc — tệp không có dòng nối là dấu hiệu lô hỏng hoặc ghi tay.
  {
    code: "R-PTY-11",
    what: "mỗi tệp hồ sơ có ít nhất một dòng nối tới dòng giấy tờ",
    sql: "SELECT count(*) FROM pty_attachment a WHERE NOT EXISTS (SELECT 1 FROM pty_attachment_link l WHERE l.attachment_id = a.id)",
    level: "fail",
  },
  // R-PTY-12 (ADR-0123 đ6; Hiến chương 5.16): việc bên ngoài chưa xong — tệp đã quyết xoá mà kho chưa xoá, hoặc tải dở dang quá 1 giờ. Mức warn: THẤY được ở
  // mỗi lần audit-invariants (kể cả bước của npm run trien-khai), chạy lại bằng POST /api/parties/tep-cho-xoa/chay-lai; không chặn phát hành.
  {
    code: "R-PTY-12",
    what: "tệp hồ sơ chờ xoá khỏi kho R2, hoặc tải lên dở dang quá 1 giờ (chạy lại ở POST /api/parties/tep-cho-xoa/chay-lai)",
    sql: `SELECT count(*) FROM pty_attachment WHERE (purged_at IS NOT NULL AND r2_deleted_at IS NULL)
            OR (purged_at IS NULL AND stored_at IS NULL AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour'))`,
    level: "warn",
  },
  // R-FBK-1 (ADR-0144 đ5; Hiến chương 5.16): như R-PTY-12 cho tệp kèm tin vé hỗ trợ (kho HO_TRO) — đã quyết xoá mà kho chưa xoá, hoặc tải dở dang quá 1 giờ. Mức warn:
  // thấy được ở mỗi lần audit-invariants, chạy lại bằng POST /api/feedback/tep-cho-xoa/chay-lai; không chặn phát hành.
  {
    code: "R-FBK-1",
    what: "tệp kèm vé hỗ trợ chờ xoá khỏi kho R2, hoặc tải lên dở dang quá 1 giờ (chạy lại ở POST /api/feedback/tep-cho-xoa/chay-lai)",
    sql: `SELECT count(*) FROM fbk_attachment WHERE (purged_at IS NOT NULL AND r2_deleted_at IS NULL)
            OR (purged_at IS NULL AND stored_at IS NULL AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour'))`,
    level: "warn",
  },
  // R-BIL-BL1 (ADR-0196 Đ2, Đ7; Hiến chương 5.16): như R-FBK-1 cho ảnh biên lai chuyển khoản (kho BIEN_LAI) — đã quyết xoá mà kho chưa xoá, hoặc tải dở dang quá 1 giờ
  // (khoản thu vẫn ghi, Kế toán thấy «ảnh chưa tải xong»). Mức warn: thấy được ở mỗi lần audit-invariants, chạy lại bằng POST /api/ledger/bien-lai-cho-xoa/chay-lai.
  {
    code: "R-BIL-BL1",
    what: "ảnh biên lai chuyển khoản / khoản nộp chờ xoá khỏi kho R2, hoặc tải lên dở dang quá 1 giờ (chạy lại ở POST /api/ledger/bien-lai-cho-xoa/chay-lai)",
    // ADR-0182 phần B: kho BIEN_LAI có HAI bảng ảnh — đếm cả ảnh khoản nộp (bil_remittance_proof), cùng điều kiện.
    sql: `SELECT (SELECT count(*) FROM bil_receipt_proof WHERE (purged_at IS NOT NULL AND r2_deleted_at IS NULL)
            OR (purged_at IS NULL AND stored_at IS NULL AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour')))
          + (SELECT count(*) FROM bil_remittance_proof WHERE (purged_at IS NOT NULL AND r2_deleted_at IS NULL)
            OR (purged_at IS NULL AND stored_at IS NULL AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour')))`,
    level: "warn",
  },
  // R-ABG-1 (ADR-0232 Đ5, Đ7; Hiến chương 5.16): như R-BIL-BL1 cho Ảnh bàn giao (kho ANH_BAN_GIAO) — đã quyết gỡ mà kho chưa xoá, hoặc tải dở dang quá 1 giờ.
  // Mức warn: chạy lại ở POST /api/anh-ban-giao/cho-xoa/chay-lai.
  {
    code: "R-ABG-1",
    what: "ảnh bàn giao chờ xoá khỏi kho R2, hoặc tải lên dở dang quá 1 giờ (chạy lại ở POST /api/anh-ban-giao/cho-xoa/chay-lai)",
    sql: `SELECT count(*) FROM abg_photo WHERE (purged_at IS NOT NULL AND r2_deleted_at IS NULL)
            OR (purged_at IS NULL AND stored_at IS NULL AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour'))`,
    level: "warn",
  },
  // R-ABG-2 (ADR-0232 Đ7, Hiến chương 5.25): ảnh QUÁ hạn giữ mà chưa gỡ — máy không tự xoá; Toàn quyền xoá từng ảnh (lý do HET_HAN). Mức warn: nhắc, không chặn.
  {
    code: "R-ABG-2",
    what: "ảnh bàn giao đã quá hạn giữ ghi trong chính sách riêng tư mà chưa xoá (Toàn quyền xoá ở hàng chờ GET /api/anh-ban-giao/cho-xoa)",
    sql: "SELECT count(*) FROM abg_photo WHERE purged_at IS NULL AND retain_until <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
    level: "warn",
  },
  // R-ABG-3 (ADR-0232 Đ7, biến thể 7B): yêu cầu xoá nguồn PHIEU mà phiếu đã THỰC HIỆN nhưng còn ảnh đánh dấu chưa gỡ (lô của parties thiếu câu gỡ ảnh). fail.
  {
    code: "R-ABG-3",
    what: "phiếu xoá dữ liệu đã thực hiện mà ảnh bàn giao đã đánh dấu vào phiếu vẫn chưa gỡ",
    sql: `SELECT count(*) FROM abg_photo p JOIN abg_erasure_request r ON r.id = p.erasure_request_id
          WHERE p.purged_at IS NULL AND r.source = 'PHIEU' AND EXISTS (SELECT 1 FROM pty_erasure_request e WHERE e.id = r.phieu_id AND e.status = 'DA_THUC_HIEN')`,
    level: "fail",
  },
  // R-PTY-13 (ADR-0124 đ3, Hiến chương 5.21; lát H-3 Gói 2): phiếu tự khai ĐANG CHỜ mà quyết định đồng ý mới nhất của chủ phiếu với ĐÚNG phiên bản ghi trên phiếu không còn là
  // DONG_Y. Rút đồng ý phải rút phiếu cùng lô (route POST /api/parties/cua-toi/dong-y — ruling Q2). fail: người xác minh (lát H-4) không được xử lý phiếu như vậy.
  {
    code: "R-PTY-13",
    what: "phiếu tự khai đang chờ của người đã rút (hoặc chưa từng) đồng ý chính sách ghi trên phiếu",
    sql: "SELECT count(*) FROM pty_self_submission s WHERE s.status = 'CHO_XAC_MINH' AND COALESCE((SELECT c.decision FROM pty_consent c WHERE c.party_id = s.party_id AND c.policy_id = s.policy_id ORDER BY c.created_at DESC, c.rowid DESC LIMIT 1), '') <> 'DONG_Y'",
    level: "fail",
  },
  // R-PTY-14 (ADR-0125, ruling R3 kế hoạch H-4): phiếu ĐÃ CHẤP NHẬN phải có ĐÚNG dòng xác minh cùng mã, DA_XAC_MINH, cùng người, cùng lúc.
  {
    code: "R-PTY-14",
    what: "phiếu tự khai đã chấp nhận mà không có dòng xác minh khớp (cùng mã, đã xác minh, cùng người, cùng lúc)",
    sql: `SELECT COUNT(*) AS n FROM pty_self_submission s
      WHERE s.status = 'DA_CHAP_NHAN' AND NOT EXISTS (SELECT 1 FROM pty_verification v
        WHERE v.id = s.id AND v.outcome = 'DA_XAC_MINH' AND v.created_by = s.decided_by AND v.created_at = s.decided_at)`,
    level: "fail",
  },
  // R-PTY-15 (ADR-0125 đ5 vế a): phiếu chấp nhận / từ chối bởi CHÍNH người khai.
  {
    code: "R-PTY-15",
    what: "phiếu tự khai được chấp nhận hoặc từ chối bởi chính người khai",
    sql: "SELECT COUNT(*) AS n FROM pty_self_submission WHERE status IN ('DA_CHAP_NHAN', 'TU_CHOI') AND decided_by = created_by",
    level: "fail",
  },
  // R-PTY-16 (ADR-0125 đ5 vế b, c): dòng xác minh KHÔNG mang cờ mà người xác minh từng tạo / chạm (vĩnh viễn) / chạm trong 30 ngày trước lúc gửi — lính gác bị lách.
  // Chỉ tính sự kiện CÓ TRƯỚC lúc xác minh: đặt lại PIN SAU khi đã xác minh không biến dòng cũ thành "lách".
  {
    code: "R-PTY-16",
    what: "dòng xác minh không mang cờ \"đã chạm tài khoản\" dù người xác minh từng tạo / chạm tài khoản người khai (lính gác bị lách)",
    sql: `SELECT COUNT(*) AS n FROM pty_verification v JOIN pty_self_submission s ON s.id = v.id
      WHERE v.outcome = 'DA_XAC_MINH' AND v.verifier_touched_account = 0 AND EXISTS (SELECT 1 FROM v_aud_cham_tai_khoan c
        WHERE c.account_id = s.created_by AND c.actor_id = v.created_by
          AND c.at <= v.created_at
          AND (c.loai IN ('TAO', 'VINH_VIEN') OR (c.loai = 'CUA_SO_30' AND c.at >= strftime('%Y-%m-%dT%H:%M:%fZ', s.created_at, '-30 days'))))`,
    level: "fail",
  },
  // R-PTY-17 (ADR-0126 đ3, Hiến chương 5.24): dòng đã ẩn danh còn số / nơi cấp thật — lớp hai cho trigger *_erase_shape (lát H-5).
  {
    code: "R-PTY-17",
    what: "dòng giấy tờ hoặc phiếu tự khai đã ẩn danh mà số không phải dấu ẩn danh hoặc còn nơi cấp",
    sql: `SELECT (SELECT COUNT(*) FROM pty_person_document WHERE erased_at IS NOT NULL AND (issued_place IS NOT NULL
             OR (document_number IS NOT NULL AND document_number <> 'XOA' || upper(replace(id, '-', '')))
             OR (number_key IS NOT NULL AND number_key <> 'XOA' || upper(replace(id, '-', '')))))
         + (SELECT COUNT(*) FROM pty_self_submission WHERE erased_at IS NOT NULL AND (issued_place IS NOT NULL
             OR (document_number IS NOT NULL AND document_number <> 'XOA' || upper(replace(id, '-', '')))
             OR (number_key IS NOT NULL AND number_key <> 'XOA' || upper(replace(id, '-', '')))
             OR (birth_date IS NOT NULL AND birth_date <> '1900-01-01') OR (address_value IS NOT NULL AND address_value <> 'Đã xoá')))`,
    level: "fail",
  },
  // R-PTY-18 (ADR-0126 đ3): phiếu ĐÃ THỰC HIỆN mà hồ sơ (và hồ sơ đã gộp vào nó) còn dữ liệu tạo TRƯỚC lúc thực hiện chưa ẩn danh.
  {
    code: "R-PTY-18",
    what: "phiếu yêu cầu xoá đã thực hiện mà còn giấy tờ, phiếu tự khai, liên hệ, ngày sinh hoặc ảnh chưa ẩn danh / chưa quyết xoá",
    sql: `SELECT COUNT(*) FROM pty_erasure_request r WHERE r.status = 'DA_THUC_HIEN' AND (
            EXISTS (SELECT 1 FROM pty_person_document d WHERE d.party_id IN (SELECT id FROM pty_party WHERE id = r.party_id OR merged_into_id = r.party_id)
                      AND d.created_at <= r.decided_at AND d.erased_at IS NULL AND d.purged_at IS NULL)
         OR EXISTS (SELECT 1 FROM pty_self_submission s WHERE s.party_id = r.party_id AND s.created_at <= r.decided_at AND s.erased_at IS NULL)
         OR EXISTS (SELECT 1 FROM pty_contact_point c WHERE c.party_id IN (SELECT id FROM pty_party WHERE id = r.party_id OR merged_into_id = r.party_id)
                      AND c.created_at <= r.decided_at AND (c.value <> 'Đã xoá' OR c.value_normalized <> 'XOA' OR c.valid_to_date IS NULL))
         OR EXISTS (SELECT 1 FROM pty_person p WHERE p.party_id IN (SELECT id FROM pty_party WHERE id = r.party_id OR merged_into_id = r.party_id) AND p.birth_date IS NOT NULL AND p.updated_at <= r.decided_at)
         OR EXISTS (SELECT 1 FROM pty_attachment a WHERE a.party_id IN (SELECT id FROM pty_party WHERE id = r.party_id OR merged_into_id = r.party_id)
                      AND a.created_at <= r.decided_at AND a.purged_at IS NULL))`,
    level: "fail",
  },
  // R-PTY-19 (ADR-0126 đ7; Hiến chương 5.16): bản ngoài D1 của phiếu đã thực hiện chưa chép sau 1 giờ — chạy lại ở POST /api/parties/phieu-xoa/chay-lai.
  {
    code: "R-PTY-19",
    what: "phiếu yêu cầu xoá đã thực hiện quá 1 giờ mà chưa chép bản ngoài D1 (chạy lại ở POST /api/parties/phieu-xoa/chay-lai)",
    sql: "SELECT COUNT(*) FROM pty_erasure_request WHERE status = 'DA_THUC_HIEN' AND offsite_at IS NULL AND decided_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour')",
    level: "warn",
  },
  // R-PTY-20 (ADR-0126 đ8): phiên của tài khoản gắn hồ sơ có phiếu ĐÃ THỰC HIỆN, cấp TRƯỚC lúc thực hiện, còn IP hoặc User-Agent.
  {
    code: "R-PTY-20",
    what: "phiên đăng nhập cấp trước khi thực hiện phiếu xoá mà còn IP hoặc User-Agent",
    sql: `SELECT COUNT(*) FROM aut_session x JOIN staff st ON st.id = x.staff_id JOIN pty_erasure_request r ON r.party_id = st.party_id
          WHERE r.status = 'DA_THUC_HIEN' AND x.created_at <= r.decided_at AND (x.ip IS NOT NULL OR x.user_agent IS NOT NULL)`,
    level: "fail",
  },
  // R-PTY-DK1 (ADR-0208 Đ5): một khoá kho không bao giờ vừa nằm ở dòng tệp chờ CHƯA chuyển, vừa ở pty_attachment (lô duyệt chèn dòng hồ sơ và đánh dấu «đã chuyển» cùng lô).
  {
    code: "R-PTY-DK1",
    what: "khoá kho của tệp chờ phiếu đăng ký chưa chuyển trùng với khoá của một tệp hồ sơ",
    sql: "SELECT count(*) FROM pty_registration_attachment w JOIN pty_attachment p ON p.storage_key = w.storage_key WHERE w.transferred_at IS NULL",
    level: "fail",
  },
  {
    code: "R-VC-1",
    what: "biển số không trùng giữa các xe chưa ngừng",
    sql: "SELECT count(*) FROM (SELECT plate_key FROM vc_vehicle WHERE status <> 'retired' GROUP BY plate_key HAVING count(*) > 1)",
    level: "fail",
  },
  {
    code: "R-VC-2",
    what: "dòng gia hạn giấy tờ xe cùng xe, cùng loại với dòng trước; mỗi dòng tối đa một dòng gia hạn chưa huỷ",
    sql: `SELECT (SELECT count(*) FROM vc_vehicle_document n JOIN vc_vehicle_document p ON p.id = n.previous_id
                  WHERE p.vehicle_id <> n.vehicle_id OR p.document_type_code <> n.document_type_code)
          + (SELECT count(*) FROM (SELECT previous_id FROM vc_vehicle_document WHERE previous_id IS NOT NULL AND voided_at IS NULL GROUP BY previous_id HAVING count(*) > 1))`,
    level: "fail",
  },
  // R-VC-11 (đặc tả 2026-09-29 Transportation Kernel, K-01 / lỗ LH-04; R-VC-3…10 đã giữ cho ADR-0049): bấm "Thêm Kiểm định" thay vì "Gia hạn" từng sinh HAI
  // chuỗi song song. Route "Thêm giấy tờ" (409 `document_type_exists`) và trigger `vc_vehicle_document_one_current` (ADR-0056 VK3-B, migration 0068) chặn dòng
  // song song MỚI; câu này đếm dòng CŨ có trước trigger. Đếm CẶP (xe chưa ngừng, loại) có ≥ 2 dòng hiện hành. Chỉ đếm số (không biển số, không số giấy tờ).
  // Mức warn: Quản trị huỷ dòng nhập nhầm, không chặn phát hành.
  {
    code: "R-VC-11",
    what: "xe chưa ngừng có từ 2 dòng giấy tờ HIỆN HÀNH cùng loại trở lên (hai chuỗi giấy tờ song song)",
    sql: `SELECT count(*) FROM (SELECT d.vehicle_id, d.document_type_code FROM vc_vehicle_document d JOIN vc_vehicle v ON v.id = d.vehicle_id
          WHERE v.status <> 'retired' AND ${HIEN_HANH_GIAY_TO_XE}
          GROUP BY d.vehicle_id, d.document_type_code HAVING count(*) > 1)`,
    level: "warn",
    note: "cảnh báo, không chặn phát hành: có xe mang hai dòng giấy tờ cùng loại cùng đang dùng (bấm 'Thêm' thay vì 'Gia hạn') — Quản trị mở giấy tờ của xe, huỷ dòng nhập nhầm",
  },
  // ---- ĐIỀU PHỐI XE lượt 1 (ADR-0049 D1–D3 — Task A17, TC-40; ADR-0050 + [SOI] K-02 — TC-54; mã R-VC-3…10, R-VC-12…16 do điều phối cấp). Lưới THỨ HAI sau
  // trigger / luật máy chủ; chỉ đếm (không biển số, không tên, không số giấy tờ). Mức theo kế hoạch: fail = dữ liệu hỏng; warn = tình trạng cần người xem.
  {
    code: "R-VC-3",
    what: "chặng có số suất khách MỞ nhiều hơn số người của chặng (L-D1; chặng về có số người riêng — ADR-0054 D10.3)",
    sql: `SELECT count(*) FROM ord_transfer_leg l JOIN order_service s ON s.id = l.order_service_id
          WHERE (SELECT count(*) FROM vc_trip_allocation a WHERE a.leg_id = l.id AND a.kind = 'PASSENGER' AND a.valid_to_at IS NULL) > ${soNguoiChangSql("l", "s")}`,
    level: "warn",
    note: "cảnh báo: số khách của dịch vụ vừa GIẢM sau khi xếp (HDV sửa số khách) — văn phòng rút bớt suất khỏi xe",
  },
  {
    code: "R-VC-4",
    what: "bản chốt danh sách lúc xuất bến ít dòng hơn suất khách có tên + người đi kèm đang mở lúc đó (L-B1)",
    sql: `SELECT count(*) FROM vc_trip_departure_check c WHERE c.ket_qua = 'DAT'
          AND (SELECT count(*) FROM vc_trip_manifest m WHERE m.check_id = c.id)
            < (SELECT count(*) FROM vc_trip_allocation a WHERE a.trip_id = c.trip_id AND a.valid_from_at <= c.checked_at AND (a.valid_to_at IS NULL OR a.valid_to_at > c.checked_at)
                 AND (a.kind = 'CREW' OR a.passenger_key IS NOT NULL))`,
    level: "fail",
  },
  {
    code: "R-VC-5a",
    what: "chuyến ĐANG CHẠY có tài xế không đủ điều kiện lái (GPLX thiếu / hết hạn trước giờ kết thúc / hạng không chở đủ số chỗ) (L-B2)",
    sql: `SELECT count(*) FROM vc_trip t JOIN vc_trip_driver dr ON dr.trip_id = t.id AND dr.valid_to_at IS NULL JOIN vc_vehicle v ON v.id = t.vehicle_id
          WHERE t.status = 'RUNNING' AND ${TAI_XE_KHONG_DAT}`,
    level: "fail",
  },
  {
    code: "R-VC-5b",
    what: "chuyến CHƯA CHẠY xuất bến trong 48 giờ tới có tài xế không đủ điều kiện lái (L-B2)",
    sql: `SELECT count(*) FROM vc_trip t JOIN vc_trip_driver dr ON dr.trip_id = t.id AND dr.valid_to_at IS NULL JOIN vc_vehicle v ON v.id = t.vehicle_id
          WHERE t.status = 'PLANNED' AND t.planned_start_ms BETWEEN ${BAY_GIO_MS} AND ${BAY_GIO_MS} + 48 * 3600000 AND ${TAI_XE_KHONG_DAT}`,
    level: "warn",
    note: "cảnh báo: cổng xuất bến sẽ giữ chuyến — Quản trị cập nhật giấy tờ tài xế hoặc đổi tài xế",
  },
  {
    code: "R-VC-6",
    what: "sự kiện chuyến không có dòng nhật ký cùng id, hoặc nhật ký lệnh chuyến không có sự kiện cùng id",
    sql: `SELECT (SELECT count(*) FROM vc_trip_event e WHERE NOT EXISTS (SELECT 1 FROM audit_log a WHERE a.id = e.id))
          + (SELECT count(*) FROM audit_log a WHERE a.action IN (${HANH_DONG_CO_SU_KIEN.map((x) => `'${x}'`).join(", ")})
               AND NOT EXISTS (SELECT 1 FROM vc_trip_event e WHERE e.id = a.id))`,
    level: "fail",
  },
  {
    code: "R-VC-7",
    what: "chặng của đơn đã xác nhận, giờ đón đã vào mốc tối thiểu mà chưa xếp đủ khách lên xe",
    sql: `SELECT count(*) FROM ord_transfer_leg l JOIN orders o ON o.id = l.order_id JOIN order_service s ON s.id = l.order_service_id
          WHERE o.status = 'confirmed' AND l.closed_at IS NULL AND l.pickup_date IS NOT NULL AND l.pickup_time IS NOT NULL
            AND (l.pickup_date || ' ' || l.pickup_time) >= strftime('%Y-%m-%d %H:%M', 'now', '+7 hours')
            AND (l.pickup_date || ' ' || l.pickup_time) < strftime('%Y-%m-%d %H:%M', 'now', '+7 hours',
                  '+' || COALESCE((SELECT p.min_lead_minutes FROM vc_dispatch_policy p WHERE p.valid_from_at <= ${BAY_GIO_ISO} ORDER BY p.valid_from_at DESC LIMIT 1), 0) || ' minutes')
            AND (SELECT count(*) FROM vc_trip_allocation a JOIN vc_trip t ON t.id = a.trip_id
                  WHERE a.leg_id = l.id AND a.kind = 'PASSENGER' AND a.valid_to_at IS NULL AND t.status <> 'CANCELLED') < ${soNguoiChangSql("l", "s")}`,
    level: "warn",
    note: "cảnh báo: khách sắp tới giờ đón mà chưa có xe — văn phòng xếp ngay (trong mốc cần Quản trị phá lệ, trừ chặng đặt gấp)",
  },
  // R-VC-8, nhánh tài xế: bỏ qua tài xế CÔNG TY (đang mở vai DRIVER_INTERNAL) lái xe nhà xe thuê — ca chéo được phép (ADR-0129 Q4), không phải «tài xế đã thôi».
  {
    code: "R-VC-8",
    what: "chuyến chưa kết thúc dùng xe của nhà xe đã thôi hợp tác, hoặc tài xế không còn là tài xế của nhà xe đó (B1.5)",
    sql: `SELECT (SELECT count(*) FROM vc_trip t WHERE t.status IN ('PLANNED', 'RUNNING')
                    AND EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = t.carrier_party_id AND r.role_type_code = 'CARRIER')
                    AND NOT EXISTS (SELECT 1 FROM v_pty_carrier c WHERE c.party_id = t.carrier_party_id))
          + (SELECT count(*) FROM vc_trip t JOIN vc_trip_driver dr ON dr.trip_id = t.id AND dr.valid_to_at IS NULL
              WHERE t.status IN ('PLANNED', 'RUNNING')
                AND EXISTS (SELECT 1 FROM pty_party_role r WHERE r.party_id = t.carrier_party_id AND r.role_type_code = 'CARRIER')
                AND NOT EXISTS (SELECT 1 FROM v_pty_carrier_driver cd WHERE cd.carrier_party_id = t.carrier_party_id AND cd.driver_party_id = dr.driver_party_id)
                AND NOT EXISTS (SELECT 1 FROM pty_party_role rr WHERE rr.party_id = dr.driver_party_id AND rr.role_type_code = 'DRIVER_INTERNAL' AND rr.valid_to_date IS NULL))`,
    level: "warn",
    note: "cảnh báo: nhà xe / tài xế đã thôi sau khi xếp chuyến — văn phòng đổi xe hoặc tài xế",
  },
  {
    code: "R-VC-9",
    what: "chuyến chưa kết thúc chở quá số chỗ của xe, hoặc hai điểm dừng còn dùng trùng thứ tự",
    sql: `SELECT (SELECT count(*) FROM vc_trip t JOIN vc_vehicle v ON v.id = t.vehicle_id WHERE t.status IN ('PLANNED', 'RUNNING')
                    AND (SELECT count(*) FROM vc_trip_allocation a WHERE a.trip_id = t.id AND a.valid_to_at IS NULL AND a.status IN ('WAITING', 'BOARDED')) > v.passenger_capacity)
          + (SELECT count(*) FROM (SELECT s.trip_id, s.seq FROM vc_trip_stop s JOIN vc_trip t ON t.id = s.trip_id
                    WHERE t.status IN ('PLANNED', 'RUNNING') AND s.status NOT IN ('SKIPPED', 'MOVED') GROUP BY s.trip_id, s.seq HAVING count(*) > 1))`,
    level: "fail",
  },
  {
    code: "R-VC-10",
    what: "bản chốt trỏ dòng hành khách không thuộc đơn của chặng / không phải người của suất",
    sql: `SELECT count(*) FROM vc_trip_manifest m JOIN vc_trip_allocation a ON a.id = m.allocation_id
          WHERE m.passenger_row_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM ord_passenger p JOIN ord_transfer_leg l ON l.id = a.leg_id WHERE p.id = m.passenger_row_id AND p.order_id = l.order_id AND p.person_key = a.passenger_key)`,
    level: "fail",
  },
  {
    code: "R-VC-12",
    what: "cột giờ nghiệp vụ (xuất bến, kết thúc, đã tới, xong điểm) khác giờ xảy ra của sự kiện tương ứng",
    sql: `SELECT (SELECT count(*) FROM vc_trip t WHERE t.departed_at IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM vc_trip_event e WHERE e.trip_id = t.id AND e.kind = 'DEPARTED' AND e.occurred_at = t.departed_at AND e.occurred_ms = t.departed_ms))
          + (SELECT count(*) FROM vc_trip t WHERE t.ended_at IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM vc_trip_event e WHERE e.trip_id = t.id AND e.kind IN ('ENDED', 'ENDED_INTERRUPTED') AND e.occurred_at = t.ended_at AND e.occurred_ms = t.ended_ms))
          + (SELECT count(*) FROM vc_trip_stop s WHERE s.arrived_at IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM vc_trip_event e WHERE e.trip_id = s.trip_id AND e.kind = 'STOP_ARRIVED' AND e.stop_id = s.id AND e.occurred_at = s.arrived_at))
          + (SELECT count(*) FROM vc_trip_stop s WHERE s.done_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vc_trip_event e WHERE e.trip_id = s.trip_id AND e.occurred_at = s.done_at))`,
    level: "warn",
    note: "cảnh báo: giờ trên chuyến / điểm lệch giờ của sự kiện — dữ liệu sửa tay, xem nhật ký chuyến",
  },
  {
    code: "R-VC-13",
    what: "kết thúc khai lùi quá 15 phút mà chuyến kế cùng xe / tài xế đã xuất bến trong khoảng nghỉ tính theo GIỜ GHI NHẬN",
    sql: `SELECT count(*) FROM vc_trip_event k JOIN vc_trip t ON t.id = k.trip_id
            JOIN vc_trip n ON n.id <> t.id AND n.departed_ms IS NOT NULL AND (n.vehicle_id = t.vehicle_id OR EXISTS (
                  SELECT 1 FROM vc_trip_driver a JOIN vc_trip_driver b ON b.driver_party_id = a.driver_party_id
                   WHERE a.trip_id = t.id AND b.trip_id = n.id AND a.valid_to_at IS NULL AND b.valid_to_at IS NULL))
            JOIN vc_trip_event d ON d.trip_id = n.id AND d.kind = 'DEPARTED'
          WHERE k.kind IN ('ENDED', 'ENDED_INTERRUPTED') AND k.occurred_source = 'VAN_PHONG_KHAI'
            AND (julianday(k.created_at) - julianday(k.occurred_at)) * 1440 > 15
            AND d.occurred_ms >= k.occurred_ms
            AND (julianday(d.created_at) - julianday(k.created_at)) * 1440 < n.rest_minutes_snapshot`,
    level: "warn",
    note: "cảnh báo: khoảng nghỉ chỉ đủ nhờ giờ kết thúc khai lùi — Quản trị xem lại giờ khai (ADR-0050 G-A3)",
  },
  {
    code: "R-VC-14",
    what: "xe chưa ngừng thiếu dòng hiện hành của một loại giấy tờ đang là điều kiện xuất bến",
    sql: `SELECT count(*) FROM vc_vehicle v JOIN vc_departure_rule r ON r.subject = 'VEHICLE' AND r.valid_from_at <= ${BAY_GIO_ISO}
            AND (r.valid_to_at IS NULL OR r.valid_to_at > ${BAY_GIO_ISO}) AND v.passenger_capacity >= r.min_capacity
          WHERE v.status <> 'retired' AND NOT EXISTS (
            SELECT 1 FROM vc_vehicle_document d WHERE d.vehicle_id = v.id AND d.document_type_code = r.vehicle_document_type_code AND ${HIEN_HANH_GIAY_TO_XE})`,
    level: "warn",
    note: "cảnh báo: xe này bị giữ ở cổng xuất bến, trừ khi Quản trị / Toàn quyền cho chạy dù thiếu giấy tờ — Quản trị thêm giấy tờ còn thiếu",
  },
  {
    code: "R-VC-15",
    what: "sự kiện của suất xảy ra sớm hơn lúc mở suất, hoặc 'đã tới' xảy ra sớm hơn lần đổi thứ tự điểm ghi trước nó",
    sql: `SELECT (SELECT count(*) FROM vc_trip_event e JOIN vc_trip_allocation a ON a.id = e.allocation_id
                    WHERE e.kind IN ('PASSENGER_BOARDED', 'PASSENGER_NO_SHOW', 'PASSENGER_CANCELLED_AT_STOP', 'PASSENGER_DROPPED') AND e.occurred_at < a.valid_from_at)
          + (SELECT count(*) FROM vc_trip_event e WHERE e.kind = 'STOP_ARRIVED' AND EXISTS (
                    SELECT 1 FROM vc_trip_event r WHERE r.trip_id = e.trip_id AND r.kind = 'STOPS_REORDERED' AND r.created_at < e.created_at AND e.occurred_at < r.created_at))`,
    level: "warn",
    note: "cảnh báo: giờ khai của văn phòng đi ngược thứ tự ghi nhận — xem nhật ký chuyến",
  },
  // Nới N3 (ADR-0052 :72, D5c — gói A5, ADR-0111): suất chuyển theo đề nghị cứu hộ ONBOARD lên ở NƠI GẶP (điểm danh mục của đề nghị) không phải "nơi hẹn đã
  // đổi" — bỏ qua vế điểm lên của suất đó; vế điểm xuống và mọi suất khác giữ nguyên.
  {
    code: "R-VC-16",
    what: "suất khách mở của chuyến chưa kết thúc có điểm DANH MỤC khác nơi đón / trả hiện hành của chặng (không phủ chữ tự do)",
    sql: `SELECT count(*) FROM vc_trip_allocation a JOIN vc_trip t ON t.id = a.trip_id JOIN ord_transfer_leg l ON l.id = a.leg_id
            LEFT JOIN vc_trip_stop b ON b.id = a.board_stop_id LEFT JOIN vc_trip_stop x ON x.id = a.alight_stop_id
          WHERE a.kind = 'PASSENGER' AND a.valid_to_at IS NULL AND t.status IN ('PLANNED', 'RUNNING')
            AND ((b.place_key GLOB 'L:*' AND b.place_key IS NOT ('L:' || l.pickup_location_id)
                  AND NOT EXISTS (SELECT 1 FROM vc_transfer_request r WHERE r.id = a.transfer_id AND r.scope = 'ONBOARD' AND r.meet_location_id IS b.location_id))
              OR (x.place_key GLOB 'L:*' AND x.place_key IS NOT ('L:' || l.dropoff_location_id)))`,
    level: "warn",
    note: "cảnh báo: nơi hẹn đã đổi sau khi xếp — văn phòng bấm \"Cập nhật điểm theo đơn\" (chuyến chưa chạy) hoặc báo tài xế (chuyến đang chạy)",
  },
  // ADR-0051 GB1 (mốc "giờ hẹn đã biết" — migration 0043; mã R-VC-17, R-VC-18 do điều phối cấp): lưới THỨ HAI sau trigger vc_trip_allocation_needs_appt và
  // vc_leg_appt_ack_chain — mức fail (dữ liệu hỏng, không phải việc vận hành — G-GB-4). R-VC-17 còn là lưới cho KHUNG THỬ: bộ gieo chèn thẳng suất khách mà quên
  // mốc XEP (tests/audit/gieo-vc.mjs `gieoMocXep`) làm đỏ đuôi `audit-invariants --strict` của e2e.
  {
    code: "R-VC-17",
    what: "suất khách đang mở mà chặng không có dòng mốc giờ hẹn nào",
    sql: `SELECT count(*) FROM vc_trip_allocation a
          WHERE a.kind = 'PASSENGER' AND a.valid_to_at IS NULL AND NOT EXISTS (SELECT 1 FROM vc_leg_appt_ack m WHERE m.leg_id = a.leg_id)`,
    level: "fail",
  },
  {
    code: "R-VC-18",
    what: "chuỗi mốc giờ hẹn của chặng hỏng: không bắt đầu từ seq 1 / đứt đoạn, seq 1 không phải XEP, giờ 'trước' lệch giờ của dòng trước",
    sql: `SELECT (SELECT count(*) FROM vc_leg_appt_ack m WHERE m.seq > 1 AND NOT EXISTS (
                    SELECT 1 FROM vc_leg_appt_ack p WHERE p.leg_id = m.leg_id AND p.seq = m.seq - 1 AND p.appt_date IS m.prev_appt_date AND p.appt_time IS m.prev_appt_time))
          + (SELECT count(*) FROM vc_leg_appt_ack WHERE seq = 1 AND kind <> 'XEP')
          + (SELECT count(*) FROM (SELECT leg_id FROM vc_leg_appt_ack GROUP BY leg_id HAVING min(seq) <> 1))`,
    level: "fail",
  },
  // N-19 (R-P19 — chủ "Trả lời lần 13": suất trỏ chặng / người bằng tham chiếu LOGIC, không khoá ngoại; "danh sách khách của xe trỏ tới người không còn" do máy
  // chủ VÀ kiểm định kỳ bắt). R-VC-10 phủ bản chốt; câu này phủ BA tham chiếu còn lại: hai của SUẤT + `vc_leg_appt_ack.leg_id` (ADR-0051 — vế thứ ba, điều
  // phối giao 30/9, cùng mã). GA-58: MỌI suất (mở lẫn đã đóng); "người còn" = CÓ dòng `ord_passenger` cùng `person_key`, thuộc đơn của chặng — dòng đã huỷ
  // (`voided_at`) / đã thay vẫn tính là còn (khách huỷ sau khi xếp là tình trạng nghiệp vụ: lý do giữ KHACH_DA_DOI + lệnh "Cập nhật khách theo đơn" — chủ lần 16, R-P29); mốc giờ hẹn: MỖI DÒNG trỏ chặng không còn
  // đếm một lần. Chỉ đếm.
  {
    code: "R-VC-19",
    what: "tham chiếu logic từ vận chuyển sang chặng / khách của đơn bị treo: suất trỏ chặng không còn hoặc người (passenger_key) không có dòng ord_passenger nào thuộc đơn của chặng; dòng mốc giờ hẹn trỏ chặng không còn",
    sql: `SELECT (SELECT count(*) FROM vc_trip_allocation a
                  WHERE (a.leg_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ord_transfer_leg l WHERE l.id = a.leg_id))
                     OR (a.passenger_key IS NOT NULL AND NOT EXISTS (
                           SELECT 1 FROM ord_passenger p JOIN ord_transfer_leg l ON l.id = a.leg_id WHERE p.person_key = a.passenger_key AND p.order_id = l.order_id)))
          + (SELECT count(*) FROM vc_leg_appt_ack m WHERE NOT EXISTS (SELECT 1 FROM ord_transfer_leg l WHERE l.id = m.leg_id))`,
    level: "fail",
  },
  // R-VC-20 (NT-D4 — ADR nháp nơi trả mặc định docs/superpowers/specs/2026-10-01-de-xuat-adr-noi-tra-mac-dinh.md, đã duyệt 1/10; 0058): mẫu đưa đón HIỆN HÀNH
  // (valid_from_at lớn nhất đã tới) của một dịch vụ trỏ điểm danh mục đã NGƯNG — form nhận `noiTraMacDinh: null` (ô trống), Quản trị cài lại. Tình trạng nghiệp
  // vụ hợp lệ ⇒ warn. Chỉ đếm số dịch vụ.
  {
    code: "R-VC-20",
    what: "dịch vụ có mẫu đưa đón hiện hành trỏ nơi trả mặc định đã ngưng dùng (Quản trị cài lại ở màn Danh mục)",
    sql: `SELECT count(*) FROM vc_leg_template t JOIN loc_location l ON l.id = t.default_dropoff_location_id
          WHERE l.active = 0 AND t.valid_from_at = (SELECT max(m.valid_from_at) FROM vc_leg_template m WHERE m.code = t.code AND m.valid_from_at <= ${BAY_GIO_ISO})`,
    level: "warn",
    note: "cảnh báo (không chặn phát hành): form lập đơn để trống nơi trả cho các dịch vụ này — Quản trị chọn lại nơi trả mặc định",
  },
  // R-VC-RATE-1 (ADR-0057 T1 B4, mức warn): dòng giá thuê xe ĐANG hoặc SẮP hiệu lực (ngày kết thúc chưa qua — giờ VN) của hồ sơ không còn vai Nhà xe — Kế toán /
  // Quản trị kết thúc dòng giá (màn bảng giá vẫn liệt kê nhà xe đã thôi còn giá mở để Kết thúc được). Trigger vc_rental_rate_carrier chỉ chặn lúc THÊM.
  {
    code: "R-VC-RATE-1",
    what: "dòng giá thuê xe còn hiệu lực của hồ sơ đã thôi vai nhà xe",
    sql: `SELECT count(*) FROM vc_rental_rate r WHERE COALESCE(r.valid_to_date, '9999-12-31') >= date('now', '+7 hours')
          AND r.carrier_party_id NOT IN (SELECT party_id FROM v_pty_carrier)`,
    level: "warn",
    note: "cảnh báo, không chặn phát hành: nhà xe đã thôi hợp tác mà còn giá — Kế toán / Quản trị bấm Kết thúc dòng giá",
  },
  // ADR-0057 T2 C8 — lưới thứ hai của chi phí chuyến xe thuê (kế hoạch Đợt 4 Task 11). NGOẠI LỆ CÓ TÊN của hàng rào "một nguồn tính" (src/tien-xe-mot-nguon.test.ts
  // chỉ quét src/**, web/**): các câu dưới dùng sum( để ĐỐI CHIẾU trên CSDL, không phải nguồn tính hiển thị. "Nguồn giá còn hiệu lực" = SNAPSHOT / AGREED chưa đảo.
  {
    code: "R-VC-COST-1",
    what: "chuyến xe thuê chưa huỷ có nhiều hơn một nguồn giá còn hiệu lực",
    sql: `SELECT count(*) FROM vc_trip t WHERE t.rented = 1 AND t.status <> 'CANCELLED' AND (SELECT count(*) FROM vc_trip_cost_line l WHERE l.trip_id = t.id
          AND l.kind IN ('SNAPSHOT','AGREED') AND NOT EXISTS (SELECT 1 FROM vc_trip_cost_line r WHERE r.reverses_id = l.id)) > 1`,
    level: "fail",
  },
  {
    code: "R-VC-COST-1b",
    what: "chuyến xe thuê chưa xuất bến đang thiếu giá (thông tin cho Kế toán)",
    sql: `SELECT count(*) FROM vc_trip t WHERE t.rented = 1 AND t.status = 'PLANNED' AND NOT EXISTS (SELECT 1 FROM vc_trip_cost_line l WHERE l.trip_id = t.id
          AND l.kind IN ('SNAPSHOT','AGREED') AND NOT EXISTS (SELECT 1 FROM vc_trip_cost_line r WHERE r.reverses_id = l.id))`,
    level: "warn",
    note: "thông tin: các chuyến này đang bị giữ 'chưa có giá' — Kế toán / Quản trị nhập giá",
  },
  {
    code: "R-VC-COST-2",
    what: "dòng đảo không đối dấu đúng dòng gốc cùng chuyến",
    sql: `SELECT count(*) FROM vc_trip_cost_line r LEFT JOIN vc_trip_cost_line g ON g.id = r.reverses_id
          WHERE r.kind = 'REVERSAL' AND (g.id IS NULL OR g.trip_id <> r.trip_id OR g.amount <> -r.amount OR g.kind = 'REVERSAL')`,
    level: "fail",
  },
  // TC-10 của kế hoạch (người kiểm soi): "nguồn giá chưa đảo HOẶC tổng ≠ 0" — chuyến đổi từ xe nhà xe sang xe công ty giữ các dòng ĐÃ ĐẢO (tổng 0), chữ ADR
  // "không có dòng" sẽ báo nhầm.
  {
    code: "R-VC-COST-3",
    // ADR-0095 Q5 (vòng sửa 2, 4.7; siết vòng sửa 3): tổng ≠ 0 được phép CHỈ gồm "Phí huỷ muộn" cho NHÀ XE CŨ — ADJUSTMENT CPX_HUY_MUON mang nhà xe khác chủ
    // xe hiện tại VÀ đã từng có dòng nguồn giá (SNAPSHOT / AGREED) trên CHÍNH chuyến đó — cùng các dòng đảo của chính chúng; mọi dòng khác phải cộng về 0.
    what: "chuyến không phải xe thuê còn nguồn giá chưa đảo hoặc tổng chi phí khác 0 (ngoài phí huỷ muộn cho nhà xe cũ)",
    sql: `SELECT count(*) FROM vc_trip t WHERE t.rented = 0 AND t.status <> 'CANCELLED' AND (
            EXISTS (SELECT 1 FROM vc_trip_cost_line l WHERE l.trip_id = t.id AND l.kind IN ('SNAPSHOT','AGREED') AND NOT EXISTS (SELECT 1 FROM vc_trip_cost_line r WHERE r.reverses_id = l.id))
            OR (SELECT COALESCE(sum(l.amount), 0) FROM vc_trip_cost_line l WHERE l.trip_id = t.id)
            <> (SELECT COALESCE(sum(l.amount), 0) FROM vc_trip_cost_line l LEFT JOIN vc_trip_cost_line g ON g.id = l.reverses_id
                WHERE l.trip_id = t.id AND l.carrier_party_id <> t.carrier_party_id
                  AND EXISTS (SELECT 1 FROM vc_trip_cost_line s WHERE s.trip_id = t.id AND s.kind IN ('SNAPSHOT','AGREED') AND s.carrier_party_id = l.carrier_party_id)
                  AND ((l.kind = 'ADJUSTMENT' AND l.reason_code = 'CPX_HUY_MUON') OR (l.kind = 'REVERSAL' AND g.kind = 'ADJUSTMENT' AND g.reason_code = 'CPX_HUY_MUON'))))`,
    level: "fail",
  },
  {
    code: "R-VC-COST-4",
    // Vòng sửa 1 (người kiểm V-1, điều phối chốt phương án a): vế phải = MỌI dòng ghi SAU lúc huỷ, không lọc lý do (phí huỷ muộn rồi "Nhập sai" là luồng hợp lệ).
    // "Sau lúc huỷ" = mốc giờ ≥ sự kiện huỷ VÀ không thuộc chính lô huỷ (dấu lệnh khác id sự kiện huỷ — dòng đảo của lô huỷ cùng mốc giờ). Tức: mọi dòng trước
    // và trong lô huỷ phải cộng về 0 ("chuyến huỷ chỉ còn tiền phát sinh sau huỷ"). MỐC HUỶ = created_at của sự kiện CANCELLED mới nhất — CÙNG mốc máy chủ dùng
    // cho ngày huỷ mặc định của điều chỉnh (tien-xe-repo `vc_trip_cancelled_at`; vòng sửa 3).
    what: "chuyến đã huỷ có tiền chi phí còn treo từ trước lúc huỷ (tổng khác tổng các dòng ghi sau lúc huỷ)",
    sql: `SELECT count(*) FROM vc_trip t WHERE t.status = 'CANCELLED'
          AND (SELECT COALESCE(sum(l.amount), 0) FROM vc_trip_cost_line l WHERE l.trip_id = t.id)
           <> (SELECT COALESCE(sum(l.amount), 0) FROM vc_trip_cost_line l
               JOIN (SELECT e.id, e.created_at FROM vc_trip_event e WHERE e.trip_id = t.id AND e.kind = 'CANCELLED' ORDER BY e.created_at DESC LIMIT 1) h
               WHERE l.trip_id = t.id AND l.created_at >= h.created_at AND l.cmd_id <> h.id)`,
    level: "fail",
  },
  {
    code: "R-VC-COST-5",
    what: "chuyến xe thuê đã xuất bến mà không có nguồn giá còn hiệu lực",
    sql: `SELECT count(*) FROM vc_trip t WHERE t.rented = 1 AND t.status IN ('RUNNING','ENDED','ENDED_INTERRUPTED') AND NOT EXISTS (SELECT 1 FROM vc_trip_cost_line l
          WHERE l.trip_id = t.id AND l.kind IN ('SNAPSHOT','AGREED') AND NOT EXISTS (SELECT 1 FROM vc_trip_cost_line r WHERE r.reverses_id = l.id))`,
    level: "fail",
  },
  {
    code: "R-VC-COST-6",
    what: "chuyến chưa huỷ không đánh dấu xe thuê mà chủ xe không phải công ty chủ hiện tại (kẽ C2a — nợ N-T1)",
    sql: `SELECT count(*) FROM vc_trip t WHERE t.rented = 0 AND t.status <> 'CANCELLED' AND t.carrier_party_id NOT IN (SELECT party_id FROM v_pty_owner_company)`,
    level: "warn",
    note: "cảnh báo (chấp nhận ồn): có thể là xe của nhà xe đã thôi hợp tác bị xếp như xe công ty, hoặc xe của công ty chủ cũ — Quản trị xem",
  },

  // ADR-0095 Q5b (chủ chọn E1, 2/10): phí huỷ của nhà xe cũ VẪN bị lô lệnh chuyến đảo theo luật chung (đổi xe / dời ngày / đổi tuyến / huỷ — `dongBiDaoKhi`);
  // Kế toán ghi lại nếu vẫn phải trả. Kiểm này để KHÔNG MẤT NỢ ÂM THẦM: dòng "Phí huỷ muộn" mang nhà xe khác chủ xe hiện tại, bị đảo TỰ ĐỘNG (dòng đảo do lô
  // lệnh: dấu lệnh ≠ id dòng — cùng nghĩa cờ `tuDong` của màn chi phí), mà SAU lúc đảo chưa có dòng "Phí huỷ muộn" mới cho cùng nhà xe trên chuyến đó.
  {
    code: "R-VC-COST-8",
    what: "phí huỷ muộn của nhà xe cũ bị đảo tự động khi đổi / huỷ chuyến mà chưa ghi lại (ADR-0095 Q5b)",
    sql: `SELECT count(*) FROM vc_trip_cost_line l JOIN vc_trip t ON t.id = l.trip_id
          JOIN vc_trip_cost_line r ON r.reverses_id = l.id AND r.kind = 'REVERSAL' AND r.cmd_id <> r.id
          WHERE l.kind = 'ADJUSTMENT' AND l.reason_code = 'CPX_HUY_MUON' AND l.carrier_party_id <> t.carrier_party_id
            AND NOT EXISTS (SELECT 1 FROM vc_trip_cost_line m WHERE m.trip_id = l.trip_id AND m.kind = 'ADJUSTMENT' AND m.reason_code = 'CPX_HUY_MUON'
                            AND m.carrier_party_id = l.carrier_party_id AND m.id <> l.id AND m.created_at >= r.created_at)`,
    level: "warn",
    note: "cảnh báo (không chặn phát hành): Kế toán xem chuyến — nếu vẫn phải trả nhà xe cũ thì ghi lại Phí huỷ muộn",
  },
  // R-VC-21 (ADR-0055 VK2-A, hệ quả 10 — lưới thứ hai của hai trigger khung bận, 0071): chuyến PLANNED/RUNNING chồng khung bận CÒN HIỆU LỰC của xe (nửa mở, so
  // với giờ kết thúc dự kiến). Chuyến đã kết thúc là lịch sử — không báo. Gặp: chuyến đang chạy quá giờ dự kiến lấn vào khung ghi sau (K8 của kế hoạch Đợt 3),
  // hoặc trigger bị gỡ nhầm. Chỉ đếm.
  {
    code: "R-VC-21",
    what: "chuyến chưa kết thúc chồng lịch xe bận còn hiệu lực",
    sql: `SELECT count(*) FROM vc_trip t JOIN vc_unavailability u ON u.subject = 'VEHICLE' AND u.vehicle_id = t.vehicle_id AND u.withdrawn_at IS NULL
          WHERE t.status IN ('PLANNED', 'RUNNING') AND t.planned_start_ms < u.end_ms AND u.start_ms < t.planned_end_ms`,
    level: "warn",
    note: "cảnh báo: văn phòng dời hoặc đổi xe chuyến, hoặc Quản trị rút lịch xe bận",
  },
  // ---- Xe đang chạy (ADR-0052 D5 — Vận chuyển Đợt 5, 0076): lưới thứ hai của trigger báo huỷ một lần, LC-15 ba đường, câu chốt D5.3a. Chỉ đếm, không tên. ----
  // R-VC-22 (D5.2): cờ báo huỷ của văn phòng phải đi cùng sự kiện ALLOCATION_OFFICE_CANCELLED của ĐÚNG suất, ghi CÙNG lúc; và lúc đặt cờ suất còn chờ —
  // không có sự kiện kết quả suất (đã đón / vắng / khách huỷ / đã trả) ghi TRƯỚC lúc đặt cờ. "Đã đón" SAU báo huỷ (báo nhầm) là hợp lệ.
  {
    code: "R-VC-22",
    what: "suất mang cờ văn phòng báo huỷ không có sự kiện báo huỷ đúng suất, hoặc đặt khi khách đã có kết quả",
    sql: `SELECT count(*) FROM vc_trip_allocation a
          WHERE a.office_cancel_at IS NOT NULL
            AND (NOT EXISTS (SELECT 1 FROM vc_trip_event e WHERE e.allocation_id = a.id AND e.kind = 'ALLOCATION_OFFICE_CANCELLED' AND e.created_at = a.office_cancel_at)
                 OR EXISTS (SELECT 1 FROM vc_trip_event e WHERE e.allocation_id = a.id
                              AND e.kind IN ('PASSENGER_BOARDED', 'PASSENGER_NO_SHOW', 'PASSENGER_CANCELLED_AT_STOP', 'PASSENGER_DROPPED') AND e.created_at < a.office_cancel_at))`,
    level: "fail",
  },
  // R-VC-23 (D5.1): điểm mang cờ "văn phòng thêm khi xe đang chạy" phải thuộc chuyến ĐÃ xuất bến và được tạo SAU giờ xuất bến (giờ xảy ra ≤ giờ ghi nhận).
  {
    code: "R-VC-23",
    what: "điểm mang cờ thêm khi xe đang chạy trên chuyến chưa xuất bến, hoặc tạo trước giờ xuất bến",
    sql: `SELECT count(*) FROM vc_trip_stop s JOIN vc_trip t ON t.id = s.trip_id
          WHERE s.added_while_running = 1 AND (t.departed_at IS NULL OR s.created_at < t.departed_at)`,
    level: "fail",
  },
  // R-VC-24 (D5.3a — lưới thứ hai của câu chốt vc_trip_stop_changed_balance): suất đóng STOP_CHANGED SAU giờ xuất bến phải có suất mở lại cùng chuyến, cùng
  // chặng, cùng khoá người (kể cả cùng "chưa tên"), mở bằng CHÍNH dấu lệnh đã đóng nó. Thiếu = khách bị gỡ khỏi xe đang chạy. Đóng trước xuất bến không xét.
  {
    code: "R-VC-24",
    what: "suất đổi điểm khi xe đang chạy bị đóng mà không mở lại cùng người, cùng chặng, cùng lệnh",
    sql: `SELECT count(*) FROM vc_trip_allocation a JOIN vc_trip t ON t.id = a.trip_id
          WHERE a.close_reason = 'STOP_CHANGED' AND a.valid_to_at IS NOT NULL AND t.departed_at IS NOT NULL AND a.valid_to_at >= t.departed_at
            AND NOT EXISTS (SELECT 1 FROM vc_trip_allocation b
                            WHERE b.trip_id = a.trip_id AND b.leg_id IS a.leg_id AND b.passenger_key IS a.passenger_key AND b.id <> a.id
                              AND a.closed_cmd_id IS NOT NULL AND b.opened_cmd_id = a.closed_cmd_id)`,
    level: "fail",
  },
  // R-VC-25 (Đợt 7, ADR-0056 VK3-A — mã do điều phối cấp; lưới thứ hai của luật cấu hình `kiemCamKet`, luật này không có trigger): chuyến ĐÃ xuất bến (RUNNING / ENDED /
  // ENDED_INTERRUPTED) trái cam kết của khách mà KHÔNG có dấu phá lệ cam kết. Khách mở lúc xuất bến = suất PASSENGER (suất CREW không tính) chưa đóng hoặc đóng SAU giờ xuất bến.
  // (a) chặng xe riêng (exclusive_vehicle = 1) mà trên chuyến còn suất khách của đơn KHÁC; (b) min_vehicle_seats lớn hơn số chỗ trong bản chụp xuất bến (lần kiểm ĐẠT
  // gần nhất, vc_trip_departure_check.passenger_capacity). Chuyến chưa chạy không xét (cổng xuất bến giữ). Mức warn: phá lệ hợp lệ có thể bị sửa tay sau này.
  {
    code: "R-VC-25",
    what: "chuyến đang chạy / đã chạy trái cam kết xe riêng hoặc số chỗ tối thiểu của khách mà không có phá lệ cam kết",
    sql: `SELECT count(*) FROM vc_trip t
          WHERE t.status IN ('RUNNING', 'ENDED', 'ENDED_INTERRUPTED') AND t.departed_at IS NOT NULL AND t.commitment_override_reason_code IS NULL
            AND (EXISTS (SELECT 1 FROM vc_trip_allocation a JOIN ord_transfer_leg l ON l.id = a.leg_id
                         WHERE a.trip_id = t.id AND a.kind = 'PASSENGER' AND (a.valid_to_at IS NULL OR a.valid_to_at > t.departed_at) AND l.exclusive_vehicle = 1
                           AND EXISTS (SELECT 1 FROM vc_trip_allocation b JOIN ord_transfer_leg m ON m.id = b.leg_id
                                       WHERE b.trip_id = t.id AND b.kind = 'PASSENGER' AND (b.valid_to_at IS NULL OR b.valid_to_at > t.departed_at) AND m.order_id <> l.order_id))
              OR EXISTS (SELECT 1 FROM vc_trip_allocation a JOIN ord_transfer_leg l ON l.id = a.leg_id
                         WHERE a.trip_id = t.id AND a.kind = 'PASSENGER' AND (a.valid_to_at IS NULL OR a.valid_to_at > t.departed_at) AND l.min_vehicle_seats IS NOT NULL
                           AND l.min_vehicle_seats > (SELECT k.passenger_capacity FROM vc_trip_departure_check k WHERE k.trip_id = t.id AND k.ket_qua = 'DAT' ORDER BY k.checked_at DESC LIMIT 1)))`,
    level: "warn",
    note: "cảnh báo: chuyến đã xuất bến trái cam kết xe riêng / số chỗ của khách mà không có phá lệ — rà lại chuyến và lý do",
  },
  // ---- Tài xế đối tác: Từ chối chuyến, Báo bận, hạn theo cặp (ADR-0053 D8, D9 — kế hoạch A4 T11, migration 0092). Lưới thứ hai của trigger; chỉ đếm, không tên. ----
  // R-VC-26 (B8.2 — trigger tc82_self): dòng lái đóng REFUSED phải do CHÍNH tài xế của dòng đóng (người đóng theo hồ sơ). Văn phòng / Toàn quyền không từ chối thay.
  {
    code: "R-VC-26",
    what: "dòng lái đóng 'tài xế từ chối' mà người đóng không phải chính tài xế",
    sql: `SELECT count(*) FROM vc_trip_driver d WHERE d.close_reason = 'REFUSED' AND d.closed_by_party_id IS NOT d.driver_party_id`,
    level: "fail",
  },
  // R-VC-27 (B8.3 — trigger tc83_deadline): Từ chối chỉ khi chuyến còn chưa chạy. Dòng REFUSED ghi lúc / sau giờ xuất bến thật = lọt trigger. (Không so với
  // hạn: hạn chỉ GIẢM khi dời chuyến sớm hơn, một lần từ chối hợp lệ có thể nằm sau hạn mới — báo nhầm.)
  {
    code: "R-VC-27",
    what: "tài xế từ chối chuyến lúc hoặc sau giờ xuất bến thật",
    sql: `SELECT count(*) FROM vc_trip_driver d JOIN vc_trip t ON t.id = d.trip_id
          WHERE d.close_reason = 'REFUSED' AND t.departed_at IS NOT NULL AND d.valid_to_at >= t.departed_at`,
    level: "fail",
  },
  // R-VC-28 (B9.2, B9.3 — trigger vc_unavailability_overlaps_driver_trip, vc_trip_driver_unavailable_*): khung bận DRIVER còn hiệu lực chồng (nửa mở, giờ dự
  // kiến) chuyến chưa kết thúc mà người đó đang lái. Mức warn như R-VC-21: chuyến đang chạy quá giờ dự kiến có thể lấn vào khung ghi sau.
  {
    code: "R-VC-28",
    what: "chuyến chưa kết thúc đang xếp cho tài xế chồng khung báo bận còn hiệu lực của chính người đó",
    sql: `SELECT count(*) FROM vc_trip t JOIN vc_trip_driver d ON d.trip_id = t.id AND d.valid_to_at IS NULL
          JOIN vc_unavailability u ON u.subject = 'DRIVER' AND u.driver_party_id = d.driver_party_id AND u.withdrawn_at IS NULL
          WHERE t.status IN ('PLANNED', 'RUNNING') AND t.planned_start_ms < u.end_ms AND u.start_ms < t.planned_end_ms`,
    level: "warn",
    note: "cảnh báo: văn phòng đổi tài xế / dời chuyến, hoặc tài xế rút khung bận",
  },
  // R-VC-29 (D8.1 — trigger vc_trip_driver_refuse_deadline_ins + gieo của 0092): mọi dòng lái ĐANG MỞ có dòng hạn Từ chối của đúng cặp (tài xế, chuyến). Thiếu
  // = tài xế đối tác không bao giờ thấy khách / mã đơn (khung đóng mặc định — G-A4-2) và không Từ chối được.
  {
    code: "R-VC-29",
    what: "dòng lái đang mở thiếu hạn từ chối của cặp tài xế – chuyến",
    sql: `SELECT count(*) FROM vc_trip_driver d WHERE d.valid_to_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM vc_refuse_deadline r WHERE r.trip_id = d.trip_id AND r.driver_party_id = d.driver_party_id)`,
    level: "fail",
  },
  // R-VC-30 (D8, cảnh báo vận hành): chuyến chưa chạy xuất bến trong 48 giờ tới mà chưa có tài xế (vd. tài xế vừa Từ chối, văn phòng chưa xếp người khác).
  // Giờ hiện tại của CSDL — chỉ để cảnh báo, không chặn.
  {
    code: "R-VC-30",
    what: "chuyến chưa chạy xuất bến trong 48 giờ tới mà chưa có tài xế",
    sql: `SELECT count(*) FROM vc_trip t
          WHERE t.status = 'PLANNED'
            AND t.planned_start_ms >= CAST(strftime('%s', 'now') AS INTEGER) * 1000
            AND t.planned_start_ms < CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 48 * 3600000
            AND NOT EXISTS (SELECT 1 FROM vc_trip_driver d WHERE d.trip_id = t.id AND d.valid_to_at IS NULL)`,
    level: "warn",
    note: "cảnh báo: xếp tài xế cho chuyến sắp chạy (kể cả chuyến tài xế vừa từ chối)",
  },
  // R-VC-THU-TU (ADR-0096 Đ1.5, gói A1 — 0084): chuyến ĐANG CHẠY có suất mở CHỜ LÊN mà điểm xuống đứng trước / bằng số điểm lên. Lưới thứ hai của đường đổi thứ
  // tự khi đang chạy — đường này KHÔNG có trigger theo dòng (Đ1.6: lô đổi nhiều điểm đi qua trạng thái trung gian), lớp máy chủ là `chanDaoMoi`. Chuyến kế hoạch
  // vi phạm là "đang bị giữ" hợp lệ (cổng xuất bến LC-19 chặn) — không đếm. Chỉ đếm, không tên.
  {
    code: "R-VC-THU-TU",
    what: "chuyến đang chạy có khách chờ lên mà điểm trả đứng trước điểm đón (ADR-0096 Đ1)",
    sql: `SELECT count(*) FROM vc_trip_allocation a JOIN vc_trip t ON t.id = a.trip_id AND t.status = 'RUNNING'
          JOIN vc_trip_stop b ON b.id = a.board_stop_id JOIN vc_trip_stop d ON d.id = a.alight_stop_id
          WHERE a.valid_to_at IS NULL AND a.status = 'WAITING' AND d.seq <= b.seq`,
    level: "fail",
  },

  // R-VC-SUA-1 (ADR-0097 "Hệ quả", gói A1 — 0085): lưới thứ hai sau trigger LC-15 / câu chốt vc_trip_correction_balance / vc_trip_revoke_no_progress. Đếm (a) suất
  // đóng bởi lô CORRECTION (đóng REMOVED, dấu lệnh = sự kiện CORRECTION trỏ chính nó) mà không có ĐÚNG một suất thay thế trỏ về nó cùng chặng, người, điểm lên,
  // điểm xuống, mở cùng dấu lệnh — hoặc suất có tên mà suất thay thế thiếu dòng bản chốt thêm sau xuất bến; (b) suất mang corrects_allocation_id mà không do
  // lô CORRECTION mở; (c) DEPARTURE_REVOKED không đứng sau một DEPARTED, hoặc đứng sau một sự kiện tiến độ của lần chạy đó (thứ tự chèn — rowid). Chỉ đếm.
  // Gói A5 (0093 (6), ADR-0111 Đ5): "tiến độ" theo ĐÚNG trigger vc_trip_revoke_no_progress mới — đề nghị chưa thành ở chuyến (TRANSFER_* trừ CONFIRMED) không
  // tính; TRANSFER_CONFIRMED có related_trip_id = chuyến (xe đã giao khách) thì tính.
  {
    code: "R-VC-SUA-1",
    what: "điều chỉnh kết quả khách thiếu / thừa suất thay thế hoặc bản chốt; thu hồi xuất bến sau khi đã có tiến độ (ADR-0097)",
    sql: `SELECT (SELECT count(*) FROM vc_trip_allocation c JOIN vc_trip_event e ON e.id = c.closed_cmd_id AND e.kind = 'CORRECTION' AND e.allocation_id = c.id
                  WHERE (SELECT count(*) FROM vc_trip_allocation n WHERE n.corrects_allocation_id = c.id AND n.trip_id = c.trip_id AND n.opened_cmd_id = e.id
                           AND n.leg_id IS c.leg_id AND n.passenger_key IS c.passenger_key AND n.board_stop_id IS c.board_stop_id AND n.alight_stop_id IS c.alight_stop_id) <> 1
                     OR (c.passenger_key IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vc_trip_allocation n JOIN vc_trip_manifest m ON m.allocation_id = n.id AND m.added_after_departure = 1
                                                                     WHERE n.corrects_allocation_id = c.id)))
          + (SELECT count(*) FROM vc_trip_allocation n WHERE n.corrects_allocation_id IS NOT NULL AND NOT EXISTS (
                  SELECT 1 FROM vc_trip_event e JOIN vc_trip_allocation c ON c.id = e.allocation_id
                   WHERE e.id = n.opened_cmd_id AND e.kind = 'CORRECTION' AND e.allocation_id = n.corrects_allocation_id AND c.closed_cmd_id = e.id AND c.close_reason = 'REMOVED'))
          + (SELECT count(*) FROM vc_trip_event r WHERE r.kind = 'DEPARTURE_REVOKED' AND (
                  NOT EXISTS (SELECT 1 FROM vc_trip_event d WHERE d.trip_id = r.trip_id AND d.kind = 'DEPARTED' AND d.rowid < r.rowid)
                  OR EXISTS (SELECT 1 FROM vc_trip_event x WHERE x.rowid < r.rowid
                               AND ((x.trip_id = r.trip_id AND x.kind NOT IN ('DEPARTED', 'DEPARTURE_REVOKED', 'TRANSFER_SENT', 'TRANSFER_WITHDRAWN', 'TRANSFER_DECLINED',
                                                                              'TRANSFER_EXPIRED', 'TRANSFER_ESCALATED', 'TRANSFER_REJECTED'))
                                 OR (x.related_trip_id = r.trip_id AND x.kind = 'TRANSFER_CONFIRMED'))
                               AND x.rowid > (SELECT max(d.rowid) FROM vc_trip_event d WHERE d.trip_id = r.trip_id AND d.kind = 'DEPARTED' AND d.rowid < r.rowid))))`,
    level: "fail",
  },

  // ---- CHUYỂN KHÁCH GIỮA HAI XE (ADR-0111, ADR-0052 D4 / D5c — gói A5, migration 0093; mã R-VC-31…35: ĐỔI từ R-VC-26…30 khi nhập nền A4, vì A4 đã dùng R-VC-26…30). Lưới THỨ HAI sau trigger của 0093;
  // cân đóng = mở (R-VC-31) KHÔNG có trigger theo dòng — đây là lưới duy nhất ("phát hiện, không chặn"). Chỉ đếm, không tên.
  // R-VC-31 (Đ3 a): đề nghị CONFIRMED — số suất đóng TRANSFERRED trỏ về nó ≠ số suất mở mang transfer_id của nó (đếm mọi dòng: suất mở vì chuyển có thể đã đóng
  // sau đó vì lý do khác; suất mở lại bởi lệnh khác không mang transfer_id).
  {
    code: "R-VC-31",
    what: "đề nghị chuyển khách đã xác nhận mà số suất đóng ở xe nhờ khác số suất mở ở xe nhận",
    sql: `SELECT count(*) FROM vc_transfer_request r WHERE r.status = 'CONFIRMED'
            AND (SELECT count(*) FROM vc_trip_allocation a WHERE a.closed_transfer_id = r.id) <> (SELECT count(*) FROM vc_trip_allocation a WHERE a.transfer_id = r.id)`,
    level: "fail",
  },
  // R-VC-32 (Đ3 a): suất đóng TRANSFERRED thiếu đề nghị, hoặc suất đóng / mở trỏ đề nghị chưa CONFIRMED (CHECK của bảng giữ "TRANSFERRED ⇔ closed_transfer_id";
  // vế đầu là lưới khi bảng dựng lại mất CHECK).
  {
    code: "R-VC-32",
    what: "suất chuyển khách (đóng TRANSFERRED / mở theo đề nghị) thiếu đề nghị hoặc trỏ đề nghị chưa xác nhận",
    sql: `SELECT count(*) FROM vc_trip_allocation a
          WHERE (a.close_reason = 'TRANSFERRED' AND a.closed_transfer_id IS NULL)
             OR (a.closed_transfer_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vc_transfer_request r WHERE r.id = a.closed_transfer_id AND r.status = 'CONFIRMED'))
             OR (a.transfer_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vc_transfer_request r WHERE r.id = a.transfer_id AND r.status = 'CONFIRMED'))`,
    level: "fail",
  },
  // R-VC-33 (Đ1, D4): đề nghị CONFIRMED (máy hay người) mà dòng kiểm của LẦN QUYẾT (decided_cmd_id) có điều kiện tầng LOI không đạt — tầng LOI không phá lệ được.
  {
    code: "R-VC-33",
    what: "đề nghị chuyển khách đã xác nhận dù điều kiện bắt buộc (tầng lỗi) không đạt ở lần quyết",
    sql: `SELECT count(*) FROM vc_transfer_request r WHERE r.status = 'CONFIRMED' AND EXISTS (
            SELECT 1 FROM vc_transfer_check c WHERE c.transfer_id = r.id AND c.cmd_id = r.decided_cmd_id AND c.rule_tier = 'LOI' AND c.ket_qua = 'KHONG_DAT')`,
    level: "fail",
  },
  // R-VC-34 (Đ1): tầng ghi ở dòng kiểm khác tầng của danh mục (tầng danh mục không đổi được — trigger ck_rule_identity), hoặc mã ngoài danh mục.
  {
    code: "R-VC-34",
    what: "dòng kiểm chuyển khách ghi tầng lệch danh mục điều kiện",
    sql: `SELECT count(*) FROM vc_transfer_check c WHERE c.rule_tier IS NOT (SELECT d.tier FROM vc_transfer_rule d WHERE d.code = c.rule_code)`,
    level: "fail",
  },
  // R-VC-35 (MQ-09, ADR-0052 :61 / :79): đề nghị Chờ / Leo thang mà nguồn hoặc đích đã đổi — lô của lệnh làm đổi phải tự huỷ (VOID) cùng lô. Điểm nguồn (STOP) hết
  // PENDING; xe nhờ hết RUNNING; xe nhận hết PLANNED / RUNNING. (Tập khách đổi mà điểm vẫn PENDING không xét: máy chủ chặn 409 lúc quyết — ck_khach_doi.)
  {
    code: "R-VC-35",
    what: "đề nghị chuyển khách còn chờ / leo thang dù điểm nguồn đã qua hoặc xe nhờ / xe nhận đã kết thúc, huỷ",
    sql: `SELECT count(*) FROM vc_transfer_request r JOIN vc_trip f ON f.id = r.from_trip_id JOIN vc_trip t ON t.id = r.to_trip_id
          WHERE r.status IN ('PENDING', 'ESCALATED')
            AND (f.status <> 'RUNNING' OR t.status NOT IN ('PLANNED', 'RUNNING')
              OR (r.scope = 'STOP' AND (SELECT s.status FROM vc_trip_stop s WHERE s.id = r.from_stop_id) IS NOT 'PENDING'))`,
    level: "fail",
  },

  // R-VC-36 (ADR-0184; kế hoạch gọi là R-VC-17 nhưng R-VC-17 đã là kiểm mốc giờ hẹn ADR-0051 nên lấy số trống kế tiếp): lưới thứ hai cho trigger 0147.
  // (a) bản chụp ĐẠT có dòng con DIEU_KIEN mà không trỏ dòng cho phép khớp chuyến + xe (của bản chụp) + loại giấy, hoặc điều kiện không phải điều kiện của XE;
  // (b) dòng cho phép Kiểm định / Bảo hiểm, hoặc dòng không có lý do, mà người ghi không có trong v_stf_toan_quyen (hôm nay: quyền hiện tại — ai đã mất Toàn quyền
  // sau đó cũng bị báo; chỉ đọc, mức warn). Câu mới ở bảng của 0147: trên D1 chưa áp 0147 thì "no such table" → script thoát mã 2.
  {
    code: "R-VC-36",
    what: "xuất bến thiếu giấy tờ không có dòng cho phép khớp, hoặc dòng cho phép Kiểm định / Bảo hiểm / không lý do do người không phải Toàn quyền ghi",
    sql: `SELECT (SELECT count(*) FROM vc_trip_departure_check_item i JOIN vc_trip_departure_check c ON c.id = i.check_id
                  WHERE i.item_kind = 'DIEU_KIEN' AND c.ket_qua = 'DAT' AND NOT EXISTS (
                    SELECT 1 FROM vc_trip_departure_waiver w JOIN vc_departure_rule r ON r.id = i.rule_id
                     WHERE w.id = i.waiver_id AND w.trip_id = c.trip_id AND w.vehicle_id = c.vehicle_id
                       AND w.document_type_code = i.document_type_code AND r.subject = 'VEHICLE'
                       AND r.vehicle_document_type_code = i.document_type_code))
          + (SELECT count(*) FROM vc_trip_departure_waiver w
                  WHERE (w.document_type_code IN ('INSPECTION', 'TPL_INSURANCE') OR w.reason_code IS NULL)
                    AND NOT EXISTS (SELECT 1 FROM v_stf_toan_quyen q WHERE q.staff_id = w.created_by))`,
    level: "warn",
    note: "cảnh báo: có chuyến xuất bến thiếu giấy tờ mà dòng cho phép không khớp, hoặc dòng cho phép vượt quyền Quản trị — xem nhật ký chuyến (ADR-0184)",
  },

  // ---- Người phụ trách đơn (ADR-0006 điều 3, ADR-0009). Migration 0014 trở lên: trên D1 chưa có 0014 các câu dưới lỗi "no such table" → script thoát mã 2. ----
  // R-DSP-1: chỉ mục duy nhất một phần đã chặn ở CSDL; kiểm này bắt trường hợp chỉ mục bị gỡ/sửa nhầm.
  {
    code: "R-DSP-1",
    what: "mỗi đơn tối đa một người phụ trách (HANDLE) đang mở",
    sql: "SELECT count(*) FROM (SELECT order_id FROM dsp_assignment WHERE task_kind_code = 'HANDLE' AND valid_to_at IS NULL GROUP BY order_id HAVING count(*) > 1)",
    level: "fail",
  },
  // R-DSP-2a: HANDLE đang mở mà hồ sơ KHÔNG có tài khoản, hoặc không tài khoản nào còn quyền đủ điều kiện làm người phụ trách đang hiệu lực (kể cả đã ngưng
  // hay chưa — xem handlerAccountEligible). Người đó không sửa/huỷ được đơn (ADR-0009 điều 5, ADR-0014 điều 6/11) và không ai nhìn thấy đơn "mồ côi" trên
  // màn hình của mình: phải giao lại. Đỏ khi --strict (mức của e2e và của lần phát hành 2).
  {
    code: "R-DSP-2a",
    what: "người phụ trách đang mở là hồ sơ có tài khoản còn quyền Bán hàng/Quản trị/Hướng dẫn viên",
    sql: `SELECT count(*) FROM dsp_assignment a WHERE a.task_kind_code = 'HANDLE' AND a.valid_to_at IS NULL AND NOT ${handlerAccountEligible()}`,
    level: "warn-unless-strict",
    note: "cảnh báo: người phụ trách không còn tài khoản/quyền đủ điều kiện — cần giao lại đơn; đỏ khi --strict",
  },
  // R-DSP-2b: (rời R-DSP-2a: có tài khoản CÒN quyền nhưng mọi tài khoản như vậy đã ngưng) — lịch sử hợp lệ lâu dài (người nghỉ việc vẫn đứng tên đơn cũ), chỉ cần rà soát.
  {
    code: "R-DSP-2b",
    what: "người phụ trách đang mở có tài khoản đã ngưng hoạt động",
    sql: `SELECT count(*) FROM dsp_assignment a WHERE a.task_kind_code = 'HANDLE' AND a.valid_to_at IS NULL
       AND ${handlerAccountEligible()} AND NOT ${handlerAccountEligible(" AND s.active = 1")}`,
    level: "warn",
    note: "cảnh báo, không làm hỏng kiểm: người phụ trách đã ngưng — nên giao lại các đơn còn mở",
  },
  // R-DSP-3: các dòng HANDLE của CÙNG một đơn không chồng lấn theo khoảng NỬA MỞ [valid_from_at, valid_to_at) (valid_to_at NULL = mở, tới vô cực). Đổi người = đóng dòng cũ và mở dòng
  // mới CÙNG một thời điểm: hai khoảng chỉ chạm đầu mút, KHÔNG chồng. Đây là LƯỚI THAY THẾ cho trigger chống chồng lấn của ADR-0003 điều 7 — LỆCH ADR-0003 điều 7 CÓ CHỦ Ý: migration 0014
  // không có trigger đó vì vị từ đóng mẫu của ADR coi hai đầu mút trùng là chồng lấn nên chặn luôn chính đường đổi người (xem ghi chú trong migrations/0014_dispatch.sql).
  // Nếu sau này muốn chặn ở CSDL thì dùng vị từ nửa mở tương ứng câu SQL này. Đếm số CẶP dòng chồng lấn (dấu thời gian ISO UTC cùng định dạng nên so chuỗi là đúng).
  {
    code: "R-DSP-3",
    what: "các dòng người phụ trách (HANDLE) của một đơn không chồng lấn theo khoảng nửa mở [từ, đến)",
    sql: `SELECT count(*) FROM dsp_assignment a JOIN dsp_assignment b ON a.id < b.id AND a.order_id = b.order_id
     WHERE a.task_kind_code = 'HANDLE' AND b.task_kind_code = 'HANDLE'
       AND a.valid_from_at < COALESCE(b.valid_to_at, '9999-12-31T23:59:59.999Z') AND b.valid_from_at < COALESCE(a.valid_to_at, '9999-12-31T23:59:59.999Z')`,
    level: "fail",
  },
  // R-DSP-4 (LC-8 mới, ADR-0030 điều 1 + Hệ quả): đơn TỪNG có người phụ trách (có dòng HANDLE) mà nay KHÔNG có dòng mở thì lần đóng CUỐI phải là Từ chối của chính
  // người phụ trách — nhật ký `order_handler_refused` cùng mốc với `updated_at` của dòng đóng cuối (= mốc lệnh `at`). KHÔNG so với `valid_to_at`: câu đóng ghi
  // `max(at, valid_from_at)` nên khi đồng hồ hai máy chủ lệch, valid_to_at có thể lớn hơn mốc nhật ký. Đường hợp lệ khác để mất người phụ trách hôm nay: không có
  // (đổi người luôn mở dòng mới cùng lô). Mức cảnh báo trước: dữ liệu cũ (vd `dropHandler` của e2e trước kia) có thể còn đơn như vậy.
  {
    code: "R-DSP-4",
    what: "đơn từng có người phụ trách mà nay không có ai phải do chính người phụ trách Từ chối (LC-8 mới, ADR-0030 điều 1)",
    sql: `SELECT count(*) FROM (
      SELECT a.order_id, max(a.updated_at) AS dong_cuoi FROM dsp_assignment a
      WHERE a.task_kind_code = 'HANDLE'
      GROUP BY a.order_id
      HAVING sum(a.valid_to_at IS NULL) = 0
    ) d
    WHERE NOT EXISTS (SELECT 1 FROM audit_log l WHERE l.order_id = d.order_id AND l.action = 'order_handler_refused' AND l.created_at = d.dong_cuoi)`,
    level: "warn-unless-strict",
    note: "cảnh báo — nâng lên vi phạm chỉ sau khi chủ dự án chạy truy vấn chỉ đọc trên hệ thống thật (ADR-0030 Hệ quả)",
  },
  // ---- Sổ sự kiện phân công (ADR-0032; kế hoạch 2026-10-23 mục 7). MỐC PHÁT HÀNH = created_at của dòng gieo `gieo-han-muc` (migration chèn lúc áp — mốc nằm sẵn
  // trong CSDL, không phụ thuộc số migration). Thiếu dòng gieo → R-DSP-7 đỏ (hai kiểm dưới so với NULL sẽ lặng lẽ ra 0).
  // R-DSP-5 (ADR-0032 «Hệ quả»): REFUSE chỉ có khi TRƯỚC đó (seq nhỏ hơn) có CLAIM/ASSIGN cùng người, cùng đơn — miễn trừ đơn mà người đó phụ trách từ TRƯỚC
  // mốc phát hành (dòng mở trước mốc không có sự kiện vì bộ đếm bắt đầu từ 0). Sau mốc, mọi đường mở đều ghi sự kiện cùng lô ⇒ vi phạm thật.
  {
    code: "R-DSP-5",
    what: "lần Từ chối (REFUSE) nào cũng có lần nhận / được giao (CLAIM/ASSIGN) trước đó cùng người, cùng đơn (ADR-0032)",
    sql: `SELECT count(*) FROM dsp_release_event r
    WHERE r.kind_code = 'REFUSE'
      AND NOT EXISTS (SELECT 1 FROM dsp_release_event c WHERE c.party_id = r.party_id AND c.order_id = r.order_id
                      AND c.kind_code IN ('CLAIM', 'ASSIGN') AND c.seq < r.seq)
      AND NOT EXISTS (SELECT 1 FROM dsp_assignment a WHERE a.order_id = r.order_id AND a.party_id = r.party_id AND a.task_kind_code = 'HANDLE'
                      AND a.valid_from_at < (SELECT created_at FROM dsp_refuse_policy WHERE id = 'gieo-han-muc')
                      AND a.valid_from_at <= r.occurred_at)`,
    level: "fail",
  },
  // R-DSP-6 (lưới lúc chạy của bài khoá src/han-muc-duong-handle.test.ts): dòng HANDLE mở TỪ mốc phát hành phải có CLAIM/ASSIGN cùng người, cùng đơn, cùng mốc
  // (occurred_at = valid_from_at — đẳng thức do câu sự kiện dùng CHÍNH mốc `at` của lô).
  {
    code: "R-DSP-6",
    what: "mọi dòng người phụ trách mở sau ngày phát hành hạn mức có sự kiện nhận / được giao cùng mốc (ADR-0032)",
    sql: `SELECT count(*) FROM dsp_assignment a
    WHERE a.task_kind_code = 'HANDLE' AND a.order_id IS NOT NULL
      AND a.valid_from_at >= (SELECT created_at FROM dsp_refuse_policy WHERE id = 'gieo-han-muc')
      AND NOT EXISTS (SELECT 1 FROM dsp_release_event e WHERE e.party_id = a.party_id AND e.order_id = a.order_id
                      AND e.kind_code IN ('CLAIM', 'ASSIGN') AND e.occurred_at = a.valid_from_at)`,
    level: "warn-unless-strict",
    note: "khe giữa lúc áp migration và lúc wrangler deploy bản mới: mã cũ có thể mở dòng phụ trách không ghi sự kiện — rà tay các dòng báo ra trong khe đó; ngoài khe là lỗi mã",
  },
  // R-DSP-7: dòng gieo của cài đặt hạn mức còn (mốc phát hành của R-DSP-5/6; trigger cấm xoá là lớp một).
  {
    code: "R-DSP-7",
    what: "dòng gieo cài đặt hạn mức Từ chối (gieo-han-muc) còn nguyên",
    sql: "SELECT CASE WHEN EXISTS (SELECT 1 FROM dsp_refuse_policy WHERE id = 'gieo-han-muc') THEN 0 ELSE 1 END",
    level: "fail",
  },
  // ---- Bán hàng phụ trách đơn (ADR-0142, migration 0138). Tên trong mã `dsp_sales_*`: ô RIÊNG, không phải ô `HANDLE` (Hướng dẫn viên) của R-DSP-1…7.
  // R-DSP-8 / R-DSP-9: lưới cuối của hai chỉ mục duy nhất một phần (`dsp_sales_owner_open_uq`, `dsp_sales_invite_open_uq`) — khuôn R-DSP-1.
  {
    code: "R-DSP-8",
    what: "mỗi đơn có tối đa một dòng Bán hàng phụ trách đang mở",
    sql: "SELECT count(*) FROM (SELECT order_id FROM dsp_sales_owner WHERE valid_to_at IS NULL GROUP BY order_id HAVING count(*) > 1)",
    level: "fail",
  },
  {
    code: "R-DSP-9",
    what: "mỗi đơn có tối đa một lời mời Bán hàng đang mở",
    sql: "SELECT count(*) FROM (SELECT order_id FROM dsp_sales_invite WHERE closed_at IS NULL GROUP BY order_id HAVING count(*) > 1)",
    level: "fail",
  },
  // R-DSP-10 (cảnh báo): huỷ đơn khép lời mời cùng lô (outcome HUY_DON); lời mời mở trên đơn đã huỷ là dấu một đường huỷ quên khép.
  {
    code: "R-DSP-10",
    what: "không có lời mời Bán hàng còn mở trên đơn đã huỷ",
    sql: "SELECT count(*) FROM dsp_sales_invite i JOIN orders o ON o.id = i.order_id WHERE i.closed_at IS NULL AND o.status = 'cancelled'",
    level: "warn",
    note: "cảnh báo: một đường huỷ đơn không khép lời mời — khép tay bằng outcome HUY_DON và tìm đường huỷ đó",
  },
  // R-DSP-11 (cảnh báo): khuôn `handlerAccountEligible`, nhưng đúng tập quyền Bán hàng phụ trách (`dispatch.sales.claim`): SALES / ADMIN / SUPER_ADMIN, không giữ PARTNER.
  // Tài khoản đã ngưng vẫn tính còn quyền (lịch sử: người nghỉ việc vẫn đứng tên đơn cũ), như R-DSP-2b.
  {
    code: "R-DSP-11",
    what: "người giữ ô Bán hàng phụ trách đang mở là hồ sơ có tài khoản còn quyền Bán hàng / Quản trị / Toàn quyền và không giữ quyền Đối tác",
    sql: `SELECT count(*) FROM dsp_sales_owner o WHERE o.valid_to_at IS NULL AND NOT EXISTS (
      SELECT 1 FROM staff s JOIN stf_permission p ON p.staff_id = s.id AND p.permission_type_code IN ('SALES', 'ADMIN', 'SUPER_ADMIN') AND p.valid_to_at IS NULL
      WHERE s.party_id = o.party_id
        AND NOT EXISTS (SELECT 1 FROM stf_permission pp WHERE pp.staff_id = s.id AND pp.permission_type_code = 'PARTNER' AND pp.valid_to_at IS NULL))`,
    level: "warn",
    note: "cảnh báo: người phụ trách (Bán hàng) mất quyền hoặc thành tài khoản lai — nhờ Quản trị / Toàn quyền đổi người phụ trách",
  },
  // R-DSP-12: dòng gieo của chính sách là MỐC PHÁT HÀNH (đơn xác nhận trước mốc là «đơn cũ», không tự nhận được); trigger cấm xoá là lớp một. Khuôn R-DSP-7.
  {
    code: "R-DSP-12",
    what: "dòng gieo chính sách Bán hàng phụ trách (gieo-ban-hang) còn nguyên",
    sql: "SELECT CASE WHEN EXISTS (SELECT 1 FROM dsp_sales_policy WHERE id = 'gieo-ban-hang') THEN 0 ELSE 1 END",
    level: "fail",
  },
  // R-ORD-4: seq của order_money_adjustment liên tục từ 1, không trùng, không nhảy cóc theo từng đơn — lưới thứ hai cho khoá lạc quan ở
  // insertMoneyAdjustment (P21: mọi kiểm soát trọng yếu có ≥ 2 lớp). Chỉ mục duy nhất idx_order_money_adjustment_seq là lưới thứ nhất (chặn ngay
  // lúc ghi); kiểm này phát hiện nếu có lỗ trong logic ghi (vd một đường code khác lỡ chèn thẳng, bỏ qua insertMoneyAdjustment).
  {
    code: "R-ORD-4",
    what: "seq của order_money_adjustment liên tục từ 1 theo từng đơn",
    sql: `SELECT count(*) FROM (
      SELECT order_id, seq, ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY seq) AS rn
      FROM order_money_adjustment
    ) WHERE seq <> rn`,
    level: "fail",
  },
  // R-ORD-5 (Đợt E — bài học: HDV sửa số khách hậu xác nhận, /orders và Trang chủ hiện đúng TIỀN nhưng vẫn hiện số khách CŨ). Lớp ứng dụng đã
  // ép "liệt kê ĐÚNG tập dịch vụ từ danh mục của đơn, không thiếu không thừa" lúc GHI (`parseMoneyEditInput`, orders/money-adjustment.ts) —
  // đây là LƯỚI THỨ HAI cho chính bất biến đó, cùng tinh thần R-ORD-4 (P21: mọi kiểm soát trọng yếu có ≥ 2 lớp). Ý nghĩa: nếu `after_json` của
  // dòng điều chỉnh GẦN NHẤT của một đơn thiếu (hoặc thừa/sai) một dịch vụ từ danh mục của CHÍNH đơn đó, thì tóm tắt số khách ở `/orders`/Trang
  // chủ (`applyAdjustedPax`, orders/repository.ts) sẽ ÂM THẦM giữ số GỐC đã đóng băng cho đúng dịch vụ bị thiếu đó — chính loại lỗi vừa sửa,
  // nhưng do DỮ LIỆU hỏng thay vì do mã đọc sai. Không so trực tiếp order_service.pax_* với after_json: hai bên CỐ Ý khác nhau sau khi có điều
  // chỉnh (order_service đứng yên — trigger order_service_frozen_update, 0008 —, after_json mang số mới) nên so bằng SỐ SẼ SAI LUÔN.
  // PHẠM VI THẬT của kiểm này (Lỗi 5, kiểm độc lập Đợt E vòng 2 — chú thích cũ nói quá phạm vi, sửa theo CLAUDE.md §2 "tài liệu mô tả thua mã"):
  // CHỈ đếm SỐ LƯỢNG phần tử (kể cả trùng — Đợt E task 7 SIẾT thêm: số lượng PHẦN TỬ và số lượng serviceId PHÂN BIỆT phải bằng nhau, bắt được ca
  // "trùng một mã dịch vụ, lấp chỗ một dịch vụ khác đang thiếu" mà bản đếm-số-lượng-suông trước đây bỏ lọt) và đối chiếu `serviceId` — KHÔNG nhìn
  // vào BÊN TRONG từng `pax` (không kiểm đủ 4 trường adult/child/senior/infant, không kiểm đó có phải số nguyên ≥ 0 hay không). Một `after_json`
  // "hỏng dạng mềm" đúng tập serviceId nhưng MỘT `pax` thiếu/sai trường (chính kiểu hỏng gây ra Lỗi 1 ở tầng ứng dụng — lưới cho kiểu hỏng ĐÓ là
  // `money-adjustment.ts:parseAdjustmentAfter`, KHÔNG PHẢI kiểm này) LỌT HOÀN TOÀN qua kiểm R-ORD-5 — đây là nợ đã ghi ở báo cáo
  // `.superpowers/sdd/dot-e/task-6-report.md` (mục "Lỗi 5"), không phải lỗ hổng ngoài dự kiến.
  // AN TOÀN VỚI `after_json` HỎNG NẶNG (Lỗi 3, kiểm độc lập Đợt E vòng 2): `json_each`/`json_extract` NÉM LỖI THẬT (không phải trả 0 dòng) khi gặp
  // chuỗi không phải JSON hợp lệ — vì `audit-invariants.mjs` gộp các kiểm vào vài lượt `wrangler d1 execute` (xem chú thích đầu tệp đó), một dòng
  // hỏng như vậy làm CẢ LƯỢT lỗi → CẢ ĐỢT rà soát thoát mã 2 ("không chạy được"), khoảng 30 quy tắc còn lại KHÔNG được kiểm — một cơ chế an toàn tự
  // làm mình im lặng, đứng trong CỔNG PHÁT HÀNH. `CASE WHEN ... THEN ... ELSE ...` (không phải `OR`/`AND`) vì CASE là NGỮ NGHĨA CHUẨN SQL đảm bảo chỉ
  // nhánh khớp được tính — không như `OR`, không có gì đảm bảo phía phải luôn được bỏ qua khi phía trái đã đúng. `json_valid()` AN TOÀN với MỌI
  // đầu vào (kể cả cú pháp hỏng) — không bao giờ ném lỗi, đây chính là hàm SQLite dựng sẵn cho việc này. `after_json` là `TEXT NOT NULL` (migration
  // 0021) nên không cần chặn SQL NULL. Đã đo bằng `node:sqlite` thật: `json_each('not json')` ném lỗi "malformed JSON"; CASE-guard cho ra đúng kết
  // quả cũ với mọi ca hợp lệ (mảng đúng/rỗng) và trả 1 vi phạm (không ném lỗi) với JSON hỏng cú pháp hoặc JSON hợp lệ nhưng không phải mảng.
  {
    code: "R-ORD-5",
    what: "after_json của điều chỉnh gần nhất liệt kê ĐÚNG tập dịch vụ từ danh mục của đơn (không thiếu, không thừa, không trùng) — CHỈ đếm số lượng + đối chiếu serviceId, KHÔNG kiểm bên trong pax",
    sql: `SELECT count(*) FROM order_money_adjustment a
      WHERE a.seq = (SELECT MAX(seq) FROM order_money_adjustment b WHERE b.order_id = a.order_id)
        AND CASE
          WHEN NOT json_valid(a.after_json) THEN 1
          WHEN json_type(a.after_json) <> 'array' THEN 1
          ELSE (
            (SELECT count(*) FROM json_each(a.after_json)) <> (SELECT count(DISTINCT json_extract(je2.value, '$.serviceId')) FROM json_each(a.after_json) je2)
            OR (SELECT count(DISTINCT json_extract(je2.value, '$.serviceId')) FROM json_each(a.after_json) je2) <> (SELECT count(*) FROM order_service os WHERE os.order_id = a.order_id AND os.catalog_code IS NOT NULL)
            OR EXISTS (
              SELECT 1 FROM json_each(a.after_json) je
              WHERE NOT EXISTS (
                SELECT 1 FROM order_service os WHERE os.id = json_extract(je.value, '$.serviceId') AND os.order_id = a.order_id AND os.catalog_code IS NOT NULL
              )
            )
          )
        END`,
    level: "fail",
  },
  // R-ORD-6a/6b (Đợt E task 9 — kiểm độc lập chỉ ra "còn cửa cho lần thứ NĂM": R-ORD-5 chỉ so serviceId trong after_json với order_service, KHÔNG
  // so SỐ TIỀN đã lưu với số tính lại; Task 7 làm mọi nơi ĐỌC (chi tiết đơn, /api/orders, Trang chủ) ngừng tin cột subtotal_before/subtotal_after,
  // nên một đột biến làm nơi GHI (editMoneyAsHandler) hồi quy về đúng lỗi cũ — bỏ sót dịch vụ nhập tay khi cộng — không còn cổng dữ liệu nào bắt được,
  // dù MỌI bề mặt đọc vẫn hiện đúng số (chúng tự tính lại, không đọc cột này). Đây là LƯỚI THỨ HAI cho nơi ghi, cùng tinh thần R-ORD-4/5.
  // CHỦ Ý KHÔNG tái triển khai effectiveSubtotal (money-adjustment.ts: giá theo pax_code, ceil() cho dịch vụ tính-theo-nhóm perNPax…) bằng SQL —
  // làm vậy tạo ra MỘT BẢN SAO THỨ HAI của chính hàm đó, đúng là "hai nơi tính cùng một dữ liệu theo hai luật khác nhau" mà cả Đợt E này tồn tại để
  // xoá bỏ (khi hai bản trôi nhau — dễ nhất ở dịch vụ tính-theo-nhóm và phép chia nguyên — kiểm tự báo oan hoặc tự im lặng, tuỳ bên nào đúng).
  // Thay vào đó, hai kiểm dưới đây CHỈ so hai con số ĐÃ LƯU với nhau (không tính lại giá gì cả, không đụng after_json/order_item/catalog_price):
  //  - 6a: dòng ĐẦU TIÊN (seq=1) của một đơn — trước khi có điều chỉnh nào, subtotal_before phải bằng CHÍNH orders.subtotal đã lưu (đã kiểm bằng
  //    mã thật, orders/repository.ts: orders.subtotal chỉ được ghi ở createOrder/updateDraftOrder — CẢ HAI chỉ chạy khi đơn còn 'draft'; không route
  //    nào khác đụng cột này sau khi xác nhận, và editMoneyAsHandler chỉ chạy khi đã 'confirmed' — nên cột này ĐỨNG YÊN từ lúc xác nhận, đúng bằng
  //    Σ line_total của MỌI dịch vụ, kể cả nhập tay, tại thời điểm subtotal_before=1 lẽ ra phải tính — không cần biết CÁCH tính, chỉ cần khớp).
  //  - 6b: dòng SAU (seq=n>1) — subtotal_before của nó phải bằng subtotal_after của dòng NGAY TRƯỚC (seq=n-1): chuỗi tiền của một đơn phải LIÊN TỤC,
  //    "trước" của lần sửa này chính là "sau" của lần sửa trước, không có gì xen giữa (đúng cách editMoneyAsHandler đọc getLatestAdjustment làm gốc).
  // GIỚI HẠN ĐÃ BIẾT (ghi rõ, không giấu): đây là "chốt liên tục" (continuity), không phải "chốt đúng số" — một lỗi khiến CẢ HAI cột (before VÀ
  // after) SAI GIỐNG HỆT NHAU theo CÙNG một lượng ở CÙNG một lần ghi (vd lỗi chỉ ở phần "after"-side pricing mà "before" vẫn đúng) chỉ lộ ra ở LẦN
  // SỬA KẾ TIẾP của đơn đó (qua 6b), không lộ ngay ở lần ghi đầu tiên — khác với đúng CA LỖI ĐÃ ĐO của Task 7 (bỏ sót dịch vụ nhập tay), ca đó SAI
  // CẢ before LẪN after theo CÙNG một lượng thiếu (200.000) NHƯNG so với orders.subtotal (6a) hoặc dòng trước (6b) thì lộ ngay — đã đo bằng mã thật.
  // MỨC "warn" (KHÔNG "fail") — CÓ CHỦ Ý, không phải quên siết: bảng order_money_adjustment CHỈ-THÊM (không sửa được dữ liệu cũ), và tính năng
  // sửa tiền hậu xác nhận (migration 0021, route handler-money-edit) ĐÃ ÁP/CHẠY trên production TỪ TRƯỚC bản vá Task 7 này (đối chiếu chỉ đọc:
  // `git log` cho thấy 0021 đã lên production trước 2026-09-23, còn bản vá Task 7 — mã sửa nơi ghi — CHƯA gộp vào `main` tính tới lúc viết kiểm
  // này) — nghĩa là RẤT CÓ THỂ đã tồn tại dòng lịch sử thật trên production mang ĐÚNG lỗi cũ (đơn trộn danh mục + nhập tay, đã bị FIELD sửa tiền
  // trước khi bản vá này triển khai) mà KHÔNG BAO GIỜ sửa lại được (bảng chỉ-thêm). Đặt "fail" ngay bây giờ có nguy cơ BÁO OAN thật (chặn lần phát
  // hành kế tiếp vì dữ liệu LỊCH SỬ không ai sửa được, không phải vì mã đang lỗi) — không tự kiểm được vì AI không được đọc D1 remote (CLAUDE.md
  // §8). Đề nghị: sau khi triển khai (kèm bản vá nơi ghi của Task 7), chủ dự án tự chạy `node scripts/audit-invariants.mjs --db remote` — sạch
  // (0 vi phạm) thì có thể nâng lên "fail" ở một lần sửa sau; còn vi phạm thì đó CHÍNH LÀ nợ dữ liệu lịch sử cần biết tên đơn để rà soát tay.
  {
    code: "R-ORD-6a",
    what: "dòng điều chỉnh ĐẦU TIÊN (seq=1) của một đơn: subtotal_before phải khớp orders.subtotal đã lưu (trước khi có điều chỉnh nào, tiền chưa đổi gì)",
    sql: `SELECT count(*) FROM order_money_adjustment a JOIN orders o ON o.id = a.order_id WHERE a.seq = 1 AND a.subtotal_before <> o.subtotal`,
    level: "warn",
    note: "cảnh báo (KHÔNG chặn phát hành — xem chú thích trong scripts/audit-checks.mjs): lệch có thể là dữ liệu LỊCH SỬ từ trước bản vá Task 7 (bảng chỉ-thêm, không sửa lại được), cần rà soát tay theo order_id; nếu KHÔNG đúng lý do đó (đơn mới, sau khi bản vá đã triển khai) thì là lỗi thật ở nơi ghi",
  },
  {
    code: "R-ORD-6b",
    what: "chuỗi tiền của một đơn liên tục: subtotal_before của dòng SAU phải khớp subtotal_after của dòng NGAY TRƯỚC (không có gì xen giữa)",
    sql: `SELECT count(*) FROM order_money_adjustment a JOIN order_money_adjustment prev ON prev.order_id = a.order_id AND prev.seq = a.seq - 1 WHERE a.subtotal_before <> prev.subtotal_after`,
    level: "warn",
    note: "cảnh báo (KHÔNG chặn phát hành — cùng lý do R-ORD-6a): lệch có thể là dữ liệu LỊCH SỬ từ trước bản vá Task 7, cần rà soát tay theo order_id",
  },
  {
    // R-ORD-NT1 (ADR-0061 điều 8, A-9): LỚP BÙ cho lệch 5.1 thu hẹp — luật "tài khoản có quyền Đối tác không nhập tay" chỉ ở mã (không trigger được: lưu nháp
    // xoá–chèn lại order_service, dòng dịch vụ không có dấu người/lúc tạo riêng). Đơn có dịch vụ nhập tay (catalog_code NULL) mà người lập đang giữ quyền
    // PARTNER còn hiệu lực, đơn tạo SAU mốc phát hành ADR-0061 = created_at của dòng đầu bảng ord_manual_service_policy (dòng gieo 0052 — không viết cứng
    // ngày). Mức "warn": dòng nhập tay do NỘI BỘ thêm vào nháp của Đối tác (ADR-0061 "Hệ quả") cũng hiện ở đây — người rà soát xem theo mã đơn. Gỡ khi
    // dòng dịch vụ có dấu vết riêng (ADR mới thêm trigger).
    code: "R-ORD-NT1",
    what: "đơn có dịch vụ nhập tay do tài khoản đang giữ quyền Đối tác lập, tạo sau mốc phát hành ADR-0061",
    sql: `SELECT count(*) FROM orders o
     WHERE o.created_at > (SELECT MIN(created_at) FROM ord_manual_service_policy)
       AND EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id AND s.catalog_code IS NULL)
       AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = o.staff_id AND p.permission_type_code = 'PARTNER' AND p.valid_to_at IS NULL)`,
    level: "warn",
    note: "cảnh báo (máy chủ đã chặn — duocNhapTay, Đối tác trước): rà soát tay theo mã đơn; có thể là dòng nhập tay nội bộ thêm vào nháp của Đối tác (hợp lệ)",
  },
  // ---- ADR-0047 (chặng đưa đón `ord_transfer_leg`, hành khách `ord_passenger`) — kế hoạch Task A15 -------------------------------------------------
  // R-ORD-7 (Ruling R3 — GHI KÉP, chỉ phát hành 1; GỠ ở phát hành 2, cùng commit ngừng ghi kép): hai cột cũ `order_service.pickup_time/pickup_place` =
  // DẪN XUẤT của chặng chiều đi đầu còn mở (ngày, rồi giờ có trước giờ trống, rồi giờ, rồi id — cùng thứ tự `chieuDiDau`); nơi = tên điểm hoặc chữ. So cột
  // cũ đã cắt khoảng trắng (câu chép 0034 cắt); cột cũ TRỐNG khớp chặng mang chữ tạm "(chưa ghi nơi đón)" (dịch vụ cũ có giờ không nơi — Q1 (a)).
  // Mức warn-unless-strict (kế hoạch Review Focus 12): vài giây giữa lúc 0034 áp và Worker mới chạy, Worker 1.36 ghi cột cũ mà không ghi chặng — chữa
  // bằng mở và lưu lại đơn (ghi kép đồng bộ lại). Đổi tên một điểm danh mục cũng làm lệch (cột cũ giữ tên cũ) — cùng cách chữa.
  {
    code: "R-ORD-7",
    what: "hai cột cũ pickup_time/pickup_place của dịch vụ = dẫn xuất của chặng chiều đi đầu còn mở (ghi kép phát hành 1 — ADR-0047 R3)",
    sql: `SELECT count(*) FROM (
      SELECT s.pickup_time AS old_time, NULLIF(trim(s.pickup_place), '') AS old_place,
        (SELECT l.pickup_time FROM ord_transfer_leg l WHERE l.order_service_id = s.id AND l.direction = 'OUT' AND l.closed_at IS NULL
           ORDER BY (l.pickup_date IS NULL), l.pickup_date, (l.pickup_time IS NULL), l.pickup_time, l.id LIMIT 1) AS leg_time,
        (SELECT COALESCE(loc.name, l.pickup_place) FROM ord_transfer_leg l LEFT JOIN loc_location loc ON loc.id = l.pickup_location_id
           WHERE l.order_service_id = s.id AND l.direction = 'OUT' AND l.closed_at IS NULL
           ORDER BY (l.pickup_date IS NULL), l.pickup_date, (l.pickup_time IS NULL), l.pickup_time, l.id LIMIT 1) AS leg_place
      FROM order_service s
    ) WHERE old_time IS NOT leg_time OR (old_place IS NOT leg_place AND NOT (old_place IS NULL AND leg_place = '(chưa ghi nơi đón)'))`,
    level: "warn-unless-strict",
    note: "cảnh báo (đỏ khi --strict): cột cũ lệch chặng — mở và lưu lại đơn đó để ghi kép đồng bộ lại (thường do Worker cũ chạy trong vài giây quanh lúc áp 0034, hoặc điểm danh mục vừa đổi tên)",
  },
  // R-ORD-8 (ADR-0047 A1): chặng mở của đơn đã xác nhận, ngày đón từ hôm nay (giờ VN) trở đi, CHƯA CHỐT nơi trả — việc văn phòng cần bổ sung (câu chép 0034
  // để trống nơi trả khi dịch vụ cũ không có nơi check-in). Tình trạng nghiệp vụ hợp lệ → chỉ cảnh báo.
  {
    code: "R-ORD-8",
    what: "chặng mở của đơn đã xác nhận, ngày đón từ hôm nay trở đi, chưa chốt nơi trả (văn phòng bổ sung)",
    sql: `SELECT count(*) FROM ord_transfer_leg l JOIN orders o ON o.id = l.order_id
      WHERE o.status = 'confirmed' AND l.closed_at IS NULL AND l.pickup_date >= date('now', '+7 hours') AND l.dropoff_location_id IS NULL AND l.dropoff_place IS NULL`,
    level: "warn",
    note: "cảnh báo (tình trạng nghiệp vụ, không chặn phát hành): văn phòng bổ sung nơi trả cho các chặng này",
  },
  // R-ORD-9 (ADR-0047 L-A1 — lệch có chủ ý 5.1, LỚP BÙ): danh sách hành khách có nhiều người có tên hơn số khách HIỆU LỰC của dịch vụ đông nhất (R9). Số
  // khách hiệu lực = phần tử của CHÍNH dịch vụ trong `after_json` của dòng điều chỉnh gần nhất (đọc như R-ORD-5, có chắn JSON hỏng), không thì số đã lưu.
  // Chỉ là cờ cho văn phòng (N7: không tự tăng số khách) → cảnh báo.
  {
    code: "R-ORD-9",
    what: "đơn có số người có tên (dòng hiện hành) nhiều hơn số khách hiệu lực của dịch vụ đông nhất (cờ cho văn phòng — ADR-0047 L-A1)",
    sql: `SELECT count(*) FROM orders o
      WHERE (SELECT count(DISTINCT p.person_key) FROM ord_passenger p WHERE p.order_id = o.id AND p.voided_at IS NULL
               AND NOT EXISTS (SELECT 1 FROM ord_passenger n WHERE n.previous_id = p.id AND n.voided_at IS NULL))
        > COALESCE((SELECT max(${soKhachHieuLuc("s")}) FROM order_service s WHERE s.order_id = o.id), 0)`,
    level: "warn",
    note: "cảnh báo (cờ cho văn phòng, không chặn phát hành): danh sách có tên nhiều hơn số khách — sửa số khách hoặc huỷ dòng nhập nhầm",
  },
  // R-ORD-10 (ADR-0047 A2, siết Hiến chương 5.12): nhật ký `order_passenger_changed` chỉ ghi SỐ LƯỢNG, ĐÚNG khuôn "thêm N, sửa N, huỷ N khách" — bỏ hết chữ
  // số và dấu cách rồi phải còn đúng "thêm,sửa,huỷkhách" (script gộp mọi khoảng trắng của câu SQL nên chuỗi so không được có hai dấu cách liền) (không lọt tên, năm sinh… vào `detail`). Vi phạm là lỗi thật của nơi ghi.
  {
    code: "R-ORD-10",
    what: "nhật ký order_passenger_changed ĐÚNG khuôn 'thêm N, sửa N, huỷ N khách' (không tên, không năm sinh)",
    sql: `SELECT count(*) FROM audit_log WHERE action = 'order_passenger_changed' AND (detail IS NULL OR detail NOT GLOB 'thêm [0-9]*, sửa [0-9]*, huỷ [0-9]* khách'
      OR replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(detail, ' ', ''), '0', ''), '1', ''), '2', ''), '3', ''), '4', ''), '5', ''), '6', ''), '7', ''), '8', ''), '9', '') <> 'thêm,sửa,huỷkhách')`,
    level: "fail",
  },
  // R-ORD-11 (ADR-0047 A2): chuỗi hành khách đúng — dòng thay thế cùng đơn, cùng person_key với dòng trước; dòng đầu chuỗi có person_key = id. Trigger 0035
  // đã chặn — đây là lưới thứ hai. Vế DRIVER ĐỔI NGHĨA (Đợt 5 A-1b — ADR-0052 D5b, chủ duyệt 5/10, đề xuất luật A-1b mục 3): trước "không có dòng nguồn DRIVER";
  // nay dòng nguồn DRIVER phải là ĐẦU chuỗi và có sự kiện PASSENGER_NAMED trên một suất mang đúng khoá người đó (ADR-0052:221) — mồ côi = vi phạm.
  // Siết L5 (5/10): suất đó phải thuộc chặng của CÙNG đơn với dòng hành khách.
  {
    code: "R-ORD-11",
    what: "chuỗi hành khách đúng (dòng thay thế cùng đơn + person_key; dòng đầu person_key = id); dòng nguồn DRIVER là đầu chuỗi và có sự kiện tài xế bổ sung tên",
    sql: `SELECT
      (SELECT count(*) FROM ord_passenger p JOIN ord_passenger prev ON prev.id = p.previous_id WHERE prev.order_id <> p.order_id OR prev.person_key <> p.person_key)
      + (SELECT count(*) FROM ord_passenger WHERE previous_id IS NULL AND person_key <> id)
      + (SELECT count(*) FROM ord_passenger p WHERE p.source = 'DRIVER' AND (p.previous_id IS NOT NULL OR NOT EXISTS (
          SELECT 1 FROM vc_trip_event e JOIN vc_trip_allocation a ON a.id = e.allocation_id AND a.trip_id = e.trip_id
           JOIN ord_transfer_leg l ON l.id = a.leg_id AND l.order_id = p.order_id
           WHERE e.kind = 'PASSENGER_NAMED' AND a.passenger_key = p.person_key)))`,
    level: "fail",
  },
  // R-ORD-12 (ADR-0047 A1, câu hỏi Q1 (a) — ĐÓNG 2026-09-29: chủ chạy truy vấn chỉ đọc, 2 dịch vụ giờ-không-nơi đều thuộc đơn đã huỷ (`docs/superpowers/plans/2026-09-29-adr-0047-thi-cong-nhat-ky.md:37`)): chặng mở của đơn chưa huỷ còn chữ tạm "(chưa ghi nơi đón)" (dịch vụ cũ có
  // giờ đón mà không có điểm đón, hoặc thân cũ gửi giờ mà trống điểm) — văn phòng bổ sung nơi đón. Cảnh báo.
  // ADR-0221 (2026-11-21): chỉ đếm đơn ĐÃ XÁC NHẬN. ADR-0258 (2026-12-11) bỏ cổng 409 `pickup_place_required`: đơn đối tác thiếu nơi đón nay xác nhận được, nên con số khác 0 ở đây
  // là DANH SÁCH NHẮC hợp lệ — lượt chờ vai nội bộ điền nơi đón bằng «Sửa đưa đón» (Điều phối xe chưa xếp các lượt này lên xe, lý do giữ CHUA_CO_NOI_DON). Giữ mức cảnh báo.
  {
    code: "R-ORD-12",
    what: "chặng mở của đơn đã xác nhận còn nơi đón tạm '(chưa ghi nơi đón)' (văn phòng bổ sung)",
    sql: `SELECT count(*) FROM ord_transfer_leg l JOIN orders o ON o.id = l.order_id WHERE o.status = 'confirmed' AND l.closed_at IS NULL AND l.pickup_place = '(chưa ghi nơi đón)'`,
    level: "warn",
    note: "cảnh báo (không chặn phát hành): văn phòng bổ sung nơi đón cho các chặng này",
  },
  // R-ORD-13 / R-ORD-14 (ADR-0054 D10.3; kế hoạch ô mới Task 5.2): số người RIÊNG của chặng về `pax_override`.
  //   13: lưới THỨ HAI sau CHECK của 0057 (chỉ chặng `RETURN` mang số) — mức fail (dữ liệu hỏng).
  //   14: L-R1 — số người về VƯỢT số khách hiệu lực của dịch vụ (số khách giảm SAU khi văn phòng ghi; máy không tự sửa cột, `soNguoiChang` kẹp lúc đọc) — tình
  //       trạng nghiệp vụ hợp lệ, văn phòng xem lại ⇒ warn. Dùng CHUNG đoạn số khách hiệu lực `soKhachHieuLuc`.
  {
    code: "R-ORD-13",
    what: "chặng có số người riêng (pax_override) mà không phải chiều về",
    sql: `SELECT count(*) FROM ord_transfer_leg WHERE pax_override IS NOT NULL AND direction <> 'RETURN'`,
    level: "fail",
  },
  {
    code: "R-ORD-14",
    what: "chặng về còn mở của đơn chưa huỷ có số người riêng nhiều hơn số khách hiệu lực của dịch vụ (L-R1)",
    sql: `SELECT count(*) FROM ord_transfer_leg l JOIN order_service s ON s.id = l.order_service_id JOIN orders o ON o.id = l.order_id
          WHERE l.closed_at IS NULL AND o.status <> 'cancelled' AND l.pax_override IS NOT NULL AND l.pax_override > ${soKhachHieuLuc("s")}`,
    level: "warn",
    note: "cảnh báo (không chặn phát hành): số khách của dịch vụ đã giảm dưới số người chiều về — văn phòng sửa lại số người chiều về (xe đang dùng số khách dịch vụ)",
  },
  // R-ORD-16w (ADR-0114 D3, điều khoản 3; bài canh `src/audit-invariants.test.ts`): đơn ĐÃ XÁC NHẬN (kể cả đã giao / hoàn thành — trạng thái vẫn `confirmed`) mà tổng người đi kèm
  // (người lớn + người cao tuổi, cộng MỌI dịch vụ kể cả nhập tay) bằng 0 — chỉ còn trẻ em / em bé. Máy chủ nay chặn ở lập đơn, lưu nháp, xác nhận và sửa số khách, nhưng đơn lập TRƯỚC luật vẫn
  // có thể như vậy, và đơn cũ không bị chặn thêm (chỉ chặn khi sửa từ ≥ 1 xuống 0). Số người là số HIỆU LỰC (sau dòng điều chỉnh gần nhất, `soKhachHieuLuc` — đếm số đã lưu thì sót đúng ca
  // sửa xuống 0 người lớn từ trước ADR). Mức "warn" (thoát 0; ADR-0114: thoát 1 sẽ dừng `trien-khai`): dữ liệu cũ KHÔNG sửa được hàng loạt, chỉ để văn phòng thấy và rà soát tay. Chỉ có
  // vế cảnh báo, không có vế lỗi đi kèm (khác `R-BIL-8w` / `R-ORD-15w`, hậu tố `w` ở đó là nửa trước-mốc của một kiểm lỗi). Chỉ đếm SỐ ĐƠN, không in tên khách.
  {
    code: "R-ORD-16w",
    what: "đơn đã xác nhận có tổng người đi kèm (người lớn + người cao tuổi, mọi dịch vụ, số khách hiệu lực) bằng 0 — chỉ còn trẻ em / em bé (ADR-0114 D3)",
    sql: `SELECT count(*) FROM orders o
      WHERE o.status = 'confirmed'
        AND (SELECT COALESCE(SUM(${soKhachHieuLuc("s", ["adult", "senior"])}), 0) FROM order_service s WHERE s.order_id = o.id) = 0`,
    level: "warn",
    note: "cảnh báo (KHÔNG chặn phát hành — ADR-0114 D3 điều khoản 3): đơn cũ lập trước luật người lớn; rà soát tay theo mã đơn, máy chủ chỉ chặn việc sửa số khách đưa người đi kèm từ 1 trở lên xuống 0",
  },
  // R-ORD-17w (ADR-0154 Đ1.7, kế hoạch lượt 2 Task 1.4, câu đã áp số 4; bài canh `src/audit-invariants.test.ts`): lớp BÙ cho lệch có chủ ý «đơn của tài khoản đã thôi quyền Đối tác xác nhận được qua `/status`
  // dù lượt đưa đón đầu chưa có giờ» (Đối tác không còn tự nhập giờ; văn phòng chốt giờ ở bảng Còn vé). Chữ ADR «đơn đã xác nhận mà chặng đầu có Đón không giờ» sẽ báo cả đơn văn phòng hợp lệ (tiêu chí j:
  // Bán hàng xác nhận được đơn Đón không giờ), nên khoanh: đơn tạo TỪ mốc phát hành (`MIN(created_at)` của bảng chính sách `ord_partner_customer_policy`, dòng gieo ở 0133) mà người lập TỪNG giữ
  // quyền Đối tác — KHÔNG lọc dòng đã đóng, vì chính ca đáng báo là người đã thôi quyền. Lượt đầu của một dịch vụ = CÙNG thứ tự `changDauCuaDichVu` (src/shared/chang-dua-don.ts; ruling R7, kiểm độc lập
  // Đợt 1 N-3): chiều đi trước chiều về (bất kể ngày) → ngày (trống sau) → giờ có trước giờ trống → giờ → id; bài đối chiếu hai phía trên bộ ca xếp chặng. Chỉ chặng còn mở; dịch vụ Không đón
  // (không chặng) không đếm. Đếm SỐ ĐƠN.
  // Mức "warn" (thoát 0; thoát 1 sẽ dừng `trien-khai`): tình trạng chấp nhận có kiểm, văn phòng rà tay theo mã đơn.
  // ADR-0193 mục 6: chỉ đếm đơn xác nhận khi công tắc «Bắt buộc giờ đón cho đơn đối tác» BẬT — dòng `ord_pickup_time_policy` hiệu lực tại `o.confirmed_at`; không có dòng (xác nhận trước ngày gieo
  // của 0157) ⇒ coi là Bật, như `docBatBuocGioDon`. Biết trước: yêu cầu gửi lúc Tắt (cờ = 0) mà Còn vé bấm sau khi Bật lại vẫn bị đếm (đọc theo giờ xác nhận, đúng chữ ADR) — cảnh báo thừa, chấp nhận.
  // Bảng 0157: D1 chưa áp 0157 thì «no such table» ⇒ script thoát mã 2; `npm run trien-khai` chạy kiểm SAU khi áp migration.
  // ADR-0228 Đ3 (việc 8): KHÔNG đếm đơn xác nhận lúc công tắc «Đơn đối tác không cần giờ đón» BẬT (dòng `ord_partner_pickup_time_optional_policy` hiệu lực tại `o.confirmed_at`; không có dòng ⇒ Tắt) —
  // đơn đó cố ý xác nhận khi chưa giờ (văn phòng chốt giờ sau). Bảng 0183: cùng lưu ý «no such table» như 0157.
  {
    code: "R-ORD-17w",
    what: "đơn đã xác nhận (tạo từ mốc phát hành ADR-0154) của người lập từng giữ quyền Đối tác mà lượt đưa đón đầu của một dịch vụ chưa có giờ đón (ADR-0154 Đ1.7)",
    sql: `SELECT count(*) FROM orders o
      WHERE o.status = 'confirmed'
        AND o.created_at >= (SELECT MIN(created_at) FROM ord_partner_customer_policy)
        AND COALESCE((SELECT pt.required FROM ord_pickup_time_policy pt WHERE pt.valid_from_at <= o.confirmed_at ORDER BY pt.valid_from_at DESC LIMIT 1), 1) = 1
        AND COALESCE((SELECT kc.khong_can FROM ord_partner_pickup_time_optional_policy kc WHERE kc.valid_from_at <= o.confirmed_at ORDER BY kc.valid_from_at DESC LIMIT 1), 0) = 0
        AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = o.staff_id AND p.permission_type_code = 'PARTNER')
        AND EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id
          AND EXISTS (SELECT 1 FROM ord_transfer_leg l1 WHERE l1.order_service_id = s.id AND l1.closed_at IS NULL)
          AND (SELECT l2.pickup_time FROM ord_transfer_leg l2 WHERE l2.order_service_id = s.id AND l2.closed_at IS NULL
                 ORDER BY (l2.direction <> 'OUT'), (l2.pickup_date IS NULL), l2.pickup_date, (l2.pickup_time IS NULL), l2.pickup_time, l2.id LIMIT 1) IS NULL)`,
    level: "warn",
    note: "cảnh báo (KHÔNG chặn phát hành — ADR-0154 Đ1.7): đơn của tài khoản từng là Đối tác xác nhận qua /status khi lượt đón đầu chưa có giờ; văn phòng rà tay theo mã đơn và ghi giờ ở bảng Đưa đón",
  },
  // R-ORD-18w (ADR-0253 Đ2.8, phần ba bản 1 Task 3): đơn CHƯA hoàn tất, CHƯA huỷ, không ở Thùng rác có dòng dịch vụ DANH MỤC mà điểm đến HIỆN TẠI của dịch vụ (view công bố
  // v_ctl_service_destination — nguồn duy nhất) khác điểm đến CHỤP trên đơn. Máy chủ chặn lúc lập / lưu / tính thử; lệch chỉ sinh ra hợp lệ khi người quản chuyển một nhóm sang điểm đến
  // khác lúc nhóm còn đơn mở — văn phòng cần biết, không chặn phát hành ⇒ mức "warn" VĨNH VIỄN (thoát 0 kể cả --strict). Dòng nhập tay (catalog_code NULL) không đếm. Đếm SỐ ĐƠN.
  {
    code: "R-ORD-18w",
    what: "đơn chưa hoàn tất, chưa huỷ có dịch vụ danh mục mà điểm đến hiện tại của dịch vụ khác điểm đến của đơn (ADR-0253 Đ2.8)",
    sql: `SELECT count(*) FROM orders o
      WHERE o.status <> 'cancelled' AND o.completed_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM v_ord_order_trash x WHERE x.order_id = o.id)
        AND EXISTS (SELECT 1 FROM order_service s JOIN v_ctl_service_destination d ON d.catalog_code = s.catalog_code
          WHERE s.order_id = o.id AND d.destination_code <> o.destination_code)`,
    level: "warn",
    note: "cảnh báo (KHÔNG chặn phát hành — ADR-0253 Đ2.8): nhóm dịch vụ đã chuyển sang điểm đến khác khi đơn còn mở; văn phòng rà theo mã đơn (đơn đã xác nhận giữ điểm đến cũ, đơn nháp phải đổi dịch vụ hoặc lập đơn riêng)",
  },
  // R-AUT-1 (ADR-0016 điều 6/8): một tài khoản bị ngưng (`active = 0`) không được còn Face ID nào CÒN HIỆU LỰC (`valid_to_at IS NULL`) — đăng nhập
  // Face ID còn bị `getActiveStaff` chặn ở tầng ứng dụng, kiểm này là LƯỚI DỮ LIỆU cho bất biến đó, không phải đường chặn đăng nhập.
  // `PATCH /api/staff/:id` với `active: false` (ngưng tài khoản) gỡ mọi passkey trong CÙNG lô ghi với câu ngưng ("8b", chủ chọn A-4 phương án 1),
  // `POST /api/staff/:id/reset-pin` và `POST /api/staff/:id/passkeys/remove-all` cũng gỡ hết — không đường API nào tự gây vi phạm. Đỏ trên D1 thật
  // là LỖI THẬT (vd. ngưng bằng SQL tay), không được nới. Xem runbook `0023` của `docs/HANDOFF-N1.md`.
  {
    code: "R-AUT-1",
    what: "không có Face ID còn hiệu lực của tài khoản đã ngưng",
    sql: "SELECT count(*) AS n FROM aut_passkey p JOIN staff s ON s.id = p.staff_id WHERE p.valid_to_at IS NULL AND s.active = 0",
    level: "fail",
  },
  // R-AUT-SESSION-1 (ADR-0075 điều 1–3): tài khoản chịu luật một máy không có HAI phiên sống (chưa kết thúc, còn hạn, single = 1). Chỉ mục duy nhất có điều kiện
  // `aut_session_one_live` (0065) đã chặn mọi cặp `ended_at IS NULL AND single = 1` bất kể hạn ⇒ kiểm này chỉ đỏ khi chỉ mục bị mất/sửa (SQL tay, migration
  // sai) — là LƯỚI, không phải đường chặn. Đếm số TÀI KHOẢN vi phạm.
  {
    code: "R-AUT-SESSION-1",
    what: "không tài khoản một máy nào có hơn một phiên đăng nhập sống",
    sql: `SELECT count(*) FROM (SELECT staff_id FROM aut_session WHERE ended_at IS NULL AND single = 1 AND expires_at > ${BAY_GIO_ISO}
          GROUP BY staff_id HAVING count(*) > 1)`,
    level: "fail",
  },
  // R-AUT-SESSION-2 (ADR-0075 điều 4 — lý do "tài khoản ngưng"): tài khoản đã ngưng không còn dòng phiên chưa kết thúc (kể cả dòng đã quá hạn — lô ngưng kết thúc MỌI dòng chưa kết thúc,
  // câu `session_end_all_if_suspended` không lọc hạn). Đọc cờ hoạt động qua view công bố `v_stf_staff_label` của staff. Đăng nhập của tài khoản ngưng còn bị
  // `currentStaff` chặn ở tầng ứng dụng — kiểm này là lưới dữ liệu (vd ngưng bằng SQL tay).
  {
    code: "R-AUT-SESSION-2",
    what: "không có phiên đăng nhập chưa kết thúc của tài khoản đã ngưng",
    sql: "SELECT count(*) FROM aut_session x JOIN v_stf_staff_label s ON s.id = x.staff_id WHERE x.ended_at IS NULL AND s.active = 0",
    level: "fail",
  },
  // R-AUT-SESSION-3 (ADR-0085 điều 8): tài khoản theo CHÍNH SÁCH HIỆN HÀNH là một máy mà có > 1 phiên sống còn hạn. Khe đã biết: lần đăng nhập đọc chính sách cũ
  // "Nhiều máy" ngay trước lô siết → phiên mới single = 0; tự lành ở lần đăng nhập sau. Mức WARN (không đỏ ở --strict của e2e / cổng triển khai) — để thấy, không để chặn.
  // Mẩu điều kiện "được nhiều máy" CHÉP NGUYÊN VĂN `nhieuMayDieuKien` của src/modules/auth/repository.ts (bài đối chiếu ở src/audit-invariants.test.ts).
  {
    code: "R-AUT-SESSION-3",
    what: "tài khoản theo chính sách hiện hành là một máy mà có hơn một phiên sống",
    sql: `SELECT count(*) FROM (SELECT x.staff_id FROM aut_session x WHERE x.ended_at IS NULL AND x.expires_at > ${BAY_GIO_ISO}
          AND NOT (EXISTS (SELECT 1 FROM v_stf_nhieu_may_co_dinh f WHERE f.staff_id = x.staff_id)
               OR EXISTS (SELECT 1 FROM v_stf_quyen_mo q WHERE q.staff_id = x.staff_id AND q.permission_code IN
                          (SELECT p.permission_code FROM aut_session_policy p WHERE p.valid_to_at IS NULL AND p.multi = 1)))
          GROUP BY x.staff_id HAVING count(*) > 1)`,
    level: "warn",
  },
  // R-AUT-MFA-1 (ADR-0074 điều 1; kế hoạch Phần B Task 8): tài khoản NỘI BỘ đang hoạt động phải có yếu tố hai lớp sống, HOẶC hạn ân hạn 14 ngày
  // (`staff.mfa_grace_until`), HOẶC cửa sổ bật lại 24 giờ sau khi Quản trị tắt lớp hai (`staff.mfa_enroll_until`) khác NULL. Hạn ĐÃ QUA vẫn tính là có (cổng
  // đăng nhập chặn 403 — đúng luật). Thiếu cả ba = tài khoản rơi khỏi mọi đường của cổng: lưới cho mọi lô đặt hạn (tạo tài khoản, kích hoạt lại, lên nội
  // bộ — chỉ đặt khi NULL). "Nội bộ" = có ít nhất một quyền còn hiệu lực KHÔNG thuộc EXTERNAL_PERMISSIONS (src/shared/permissions.ts; khớp `isInternal` của
  // auth — tài khoản không còn quyền nào là KHÔNG nội bộ); danh sách NOT IN dưới đây được bài src/audit-invariants.test.ts đối chiếu với hằng đó.
  {
    code: "R-AUT-MFA-1",
    what: "mọi tài khoản nội bộ đang hoạt động có bảo mật hai lớp, hoặc hạn ân hạn / cửa sổ bật lại",
    sql: `SELECT count(*) FROM staff s WHERE s.active = 1 AND s.mfa_grace_until IS NULL AND s.mfa_enroll_until IS NULL
          AND EXISTS (SELECT 1 FROM v_stf_quyen_mo q WHERE q.staff_id = s.id AND q.permission_code NOT IN ('PARTNER', 'DRIVER_PARTNER'))
          AND NOT EXISTS (SELECT 1 FROM aut_mfa_factor f WHERE f.staff_id = s.id AND f.valid_to_at IS NULL)`,
    level: "fail",
  },
  // R-AUT-MFA-2 (ADR-0074; migration 0101): không quá một yếu tố SỐNG mỗi loại mỗi người. Chỉ mục duy nhất có điều kiện `aut_mfa_factor_one_live` đã chặn ⇒
  // chỉ đỏ khi chỉ mục bị mất/sửa (lưới, như R-AUT-SESSION-1). Đếm số cặp (người, loại).
  {
    code: "R-AUT-MFA-2",
    what: "không ai có hai yếu tố hai lớp cùng loại còn hiệu lực",
    sql: `SELECT count(*) FROM (SELECT staff_id, kind FROM aut_mfa_factor WHERE valid_to_at IS NULL GROUP BY staff_id, kind HAVING count(*) > 1)`,
    level: "fail",
  },
  // R-AUT-MFA-3 (ADR-0074; Task 8): tài khoản đã ngưng không còn máy được tin CHƯA thu hồi (kể cả đã quá hạn — lô ngưng thu hồi mọi dòng chưa thu hồi,
  // câu `trusted_revoke_all_if_suspended` không lọc hạn). Đăng nhập của tài khoản ngưng còn bị chặn ở tầng ứng dụng — kiểm này là lưới (vd ngưng bằng SQL tay).
  {
    code: "R-AUT-MFA-3",
    what: "không có máy được tin còn hiệu lực của tài khoản đã ngưng",
    sql: "SELECT count(*) FROM aut_trusted_device d JOIN v_stf_staff_label s ON s.id = d.staff_id WHERE d.revoked_at IS NULL AND s.active = 0",
    level: "fail",
  },
  // R-AUT-MFA-4 (ADR-0074 điều 7; kế hoạch Phần C Task 4; ADR-0238 Đ2 thêm Quyền xoá): tài khoản giữ Quản trị / Toàn quyền / Kế toán / Quyền xoá (quyền còn hiệu lực) không có yếu tố EMAIL sống. Đường API
  // giữ: bật email → 409; lô đổi quyền / vai kết thúc yếu tố email cùng lô (haiLopSauDoiQuyen). KHÔNG lọc `active`: tài khoản ngưng mà còn dòng lệch thì kích hoạt
  // lại sẽ mang nó về — lưới chặt hơn. Danh sách IN được bài src/audit-invariants.test.ts đối chiếu với `allowedFactors` (mfa-rules). Đếm theo tài khoản.
  {
    code: "R-AUT-MFA-4",
    what: "không tài khoản Quản trị / Toàn quyền / Kế toán / Quyền xoá nào có yếu tố email còn hiệu lực",
    sql: `SELECT count(DISTINCT f.staff_id) FROM aut_mfa_factor f WHERE f.kind = 'EMAIL' AND f.valid_to_at IS NULL
          AND EXISTS (SELECT 1 FROM v_stf_quyen_mo q WHERE q.staff_id = f.staff_id AND q.permission_code IN ('ADMIN', 'SUPER_ADMIN', 'ACCOUNTING', 'DATA_TRASH'))`,
    level: "fail",
  },
  // R-STF-XOA-1 (ADR-0238 Đ2 «luật kéo theo», tiêu chí 3): tài khoản giữ «Quyền xoá» (dòng quyền mở) phải giữ ít nhất một trong Quản trị / Kế toán / Quản lý bán hàng / Nhân sự (ADR-0264 Đ3)
  // (dòng mở). Máy chủ chặn lúc gán (quyenXoaThieuGocProblem — mọi đường ghi quyền); KHÔNG có trigger (lớp CSDL dựa vào kỷ luật), kiểm này là lưới cho dữ liệu sửa tay.
  // Danh sách gốc = GOC_CUA_QUYEN_XOA của src/shared/roles.ts (bài src/audit-invariants.test.ts đối chiếu). KHÔNG lọc `active` (như R-AUT-MFA-4). Đếm theo tài khoản.
  {
    code: "R-STF-XOA-1",
    what: "tài khoản giữ Quyền xoá có ít nhất một trong Quản trị / Kế toán / Quản lý bán hàng / Nhân sự",
    sql: `SELECT count(DISTINCT x.staff_id) FROM v_stf_quyen_mo x WHERE x.permission_code = 'DATA_TRASH'
          AND NOT EXISTS (SELECT 1 FROM v_stf_quyen_mo q WHERE q.staff_id = x.staff_id AND q.permission_code IN ('ADMIN', 'ACCOUNTING', 'SALES_MANAGER', 'HR'))`,
    level: "fail",
  },
  // R-STF-GOC-1 (ADR-0270): tài khoản gốc phải đang hoạt động, đang giữ Quản trị hệ thống (dòng quyền mở) và không ở dữ liệu đã xoá. Trigger goc_* của migration 0238 giữ điều này ở
  // mọi lần ghi sau khi có dòng gốc; kiểm này bắt dữ liệu sửa lúc trigger chưa có hoặc bị gỡ. Chỉ xét gốc HIỆN TẠI (view: dòng mốc lớn nhất của bảng chỉ-thêm); gốc cũ không xét. Bảng rỗng (máy thử) ⇒ 0.
  {
    code: "R-STF-GOC-1",
    what: "tài khoản gốc đang hoạt động, đang giữ Quản trị hệ thống và không ở dữ liệu đã xoá",
    sql: `SELECT count(*) FROM v_stf_tai_khoan_goc g
          WHERE NOT EXISTS (SELECT 1 FROM staff s WHERE s.id = g.staff_id AND s.active = 1)
             OR NOT EXISTS (SELECT 1 FROM v_stf_quyen_mo q WHERE q.staff_id = g.staff_id AND q.permission_code = 'SUPER_ADMIN')
             OR EXISTS (SELECT 1 FROM v_stf_staff_trash t WHERE t.staff_id = g.staff_id)`,
    level: "fail",
  },
  // R-STF-XOA-2 (ADR-0240 L6, lưới sau cùng của L1): tài khoản có vai tài khoản NỘI BỘ đang mở (kể cả đang ngưng) giữ «Quyền xoá» (dòng quyền mở) khi và chỉ khi kết quả L1:
  // (có dòng «Cộng thêm» «Quyền xoá») HOẶC (không giữ Toàn quyền, không có dòng «Bớt đi» «Quyền xoá», và giữ một quyền gốc mà công tắc đang BẬT — dòng chính sách hiệu lực = valid_from_at lớn nhất,
  // không dòng = tắt). Lệch hai chiều đều tính: có mã mà không đáng có (công tắc tắt hay bị bớt), hay đáng có mà thiếu. Máy chủ giữ đúng ở lô đổi vai, tạo tài khoản và đổi công tắc (câu chốt
  // cả lô thất bại); kiểm này bắt dữ liệu sửa tay và chỗ sót. Hai danh sách chép vào SQL: vai nội bộ = ROLE_CODES có group INTERNAL, quyền gốc = GOC_CUA_QUYEN_XOA — bài src/audit-invariants.test.ts đối chiếu.
  // Đếm theo tài khoản. Tài khoản kiểu cũ (chưa vai) và vai bên ngoài không nằm ở đây. Tài khoản ở Thùng rác không xét (Phần 2 Task 3 Bước 0; khôi phục tính lại theo L1).
  {
    code: "R-STF-XOA-2",
    what: "«Quyền xoá» đang mở của tài khoản có vai nội bộ khớp kết quả cách tính theo công tắc vai trò (cộng thêm, bớt đi, Toàn quyền, quyền gốc đang bật)",
    sql: `SELECT count(*) FROM staff s
          WHERE s.party_id IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM v_stf_staff_trash tr WHERE tr.staff_id = s.id)
            AND EXISTS (SELECT 1 FROM v_pty_account_open_role r WHERE r.party_id = s.party_id AND r.role_type_code IN ('DIRECTOR', 'OPERATIONS_MANAGER', 'GUIDE_INTERNAL', 'SALES_STAFF', 'INTERN', 'ACCOUNTANT', 'IT', 'DRIVER_INTERNAL', 'HR_STAFF', 'SALES_MANAGER'))
            AND EXISTS (SELECT 1 FROM v_stf_quyen_mo x WHERE x.staff_id = s.id AND x.permission_code = 'DATA_TRASH')
              <> (EXISTS (SELECT 1 FROM stf_permission_adjustment a WHERE a.staff_id = s.id AND a.permission_type_code = 'DATA_TRASH' AND a.direction = 'ADD' AND a.valid_to_at IS NULL)
                  OR (NOT EXISTS (SELECT 1 FROM v_stf_quyen_mo t WHERE t.staff_id = s.id AND t.permission_code = 'SUPER_ADMIN')
                      AND NOT EXISTS (SELECT 1 FROM stf_permission_adjustment b WHERE b.staff_id = s.id AND b.permission_type_code = 'DATA_TRASH' AND b.direction = 'REMOVE' AND b.valid_to_at IS NULL)
                      AND EXISTS (SELECT 1 FROM v_stf_quyen_mo q WHERE q.staff_id = s.id AND q.permission_code IN ('ADMIN', 'ACCOUNTING', 'SALES_MANAGER', 'HR')
                                  AND COALESCE((SELECT p.enabled FROM stf_role_grant_policy p WHERE p.root_permission_code = q.permission_code AND p.granted_permission_code = 'DATA_TRASH' ORDER BY p.valid_from_at DESC LIMIT 1), 0) = 1)))`,
    level: "fail",
  },
  // R-ORD-XOA-1..3 (ADR-0238 Đ1; phần giữ nguyên của ADR-0164 Đ2, Đ4 — chủ chọn C3 ngày 2026-12-01: hiểu HẸP, dòng phụ trách / yêu cầu đang chờ giữ nguyên để khôi phục y nguyên).
  // Đơn ở Thùng rác = có dòng mở ở v_ord_order_trash (alias `x`). Lệnh Xoá chặn ở máy chủ (đọc trước + câu gác trong cùng lô); trigger 0196 chặn xếp khách / cấp vé SAU khi xoá;
  // chỉ mục ord_order_trash_open_uq chặn dòng mở thứ hai. Ba kiểm này là lưới cho dữ liệu sửa tay. Điều kiện của XOA-1 / XOA-2 chép ĐÚNG hằng DK_KHACH_TREN_CHUYEN_CHUA_XONG
  // (van-chuyen/chuyen-repo.ts) và DK_GIU_CUA_DON (ve-dien-tu/repository.ts), `?1` thay bằng `x.order_id` — bài src/audit-invariants.test.ts đọc mã nguồn và so. Đếm theo đơn.
  {
    code: "R-ORD-XOA-1",
    what: "đơn ở Thùng rác không còn khách trên chuyến chưa chạy xong",
    sql: `SELECT count(DISTINCT x.order_id) FROM v_ord_order_trash x WHERE EXISTS (SELECT 1 FROM v_ord_leg_key k
   JOIN vc_trip_allocation a ON a.leg_id = k.id AND a.kind = 'PASSENGER' AND a.valid_to_at IS NULL
   JOIN vc_trip t ON t.id = a.trip_id AND t.status IN ('PLANNED', 'RUNNING')
   WHERE k.order_id = x.order_id)`,
    level: "fail",
  },
  {
    code: "R-ORD-XOA-2",
    what: "đơn ở Thùng rác không còn vé đã cấp chưa đóng (kể cả vé khách đã dùng mà chưa thu hồi)",
    sql: `SELECT count(DISTINCT x.order_id) FROM v_ord_order_trash x WHERE EXISTS (SELECT 1 FROM vdt_allocation WHERE order_id = x.order_id AND released_at IS NULL)`,
    level: "fail",
  },
  {
    code: "R-ORD-XOA-3",
    what: "mỗi đơn có tối đa một dòng Thùng rác đang mở",
    sql: `SELECT count(*) FROM (SELECT x.order_id FROM v_ord_order_trash x GROUP BY x.order_id HAVING count(*) > 1)`,
    level: "fail",
  },
  // R-ORD-XH-1, 2 (ADR-0288 Đ4, Đ6): «Xoá hẳn» đơn. Vé xoá chỉ sống trong lô; dấu xoá hẳn, sổ xoá và dòng «đã xoá» đang mở luôn đi cùng nhau.
  {
    code: "R-ORD-XH-1",
    what: "không còn vé xoá hẳn nào ngoài lô (vé còn lại là các lớp chặn xoá đang mở cho đơn đó)",
    sql: `SELECT count(*) FROM ord_purge_ticket`,
    level: "fail",
  },
  {
    code: "R-ORD-XH-2",
    what: "đơn đã xoá hẳn có đúng một dòng sổ xoá, vẫn nằm ngoài mọi đường đọc, và không còn dịch vụ, tên khách hay tiền; dòng sổ xoá chỉ thuộc đơn đã xoá hẳn",
    sql: `SELECT (SELECT count(*) FROM orders o WHERE o.purged_at IS NOT NULL AND (o.customer_name <> '' OR o.total <> 0 OR o.booker_party_id IS NOT NULL
                OR NOT EXISTS (SELECT 1 FROM ord_purge_log l WHERE l.order_id = o.id) OR NOT EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = o.id)
                OR EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id)))
              + (SELECT count(*) FROM ord_purge_log l JOIN orders o ON o.id = l.order_id WHERE o.purged_at IS NULL)`,
    level: "fail",
  },
  // R-XH-1, 2 (ADR-0291): «Xoá hẳn» từng loại — cùng ý với R-ORD-XH-1, 2. Danh sách loại lấy từ scripts/xoa-han/khai.mjs nên loại mới tự có mặt.
  {
    code: "R-XH-1",
    what: "không còn vé xoá hẳn từng loại nào ngoài lô",
    sql: `SELECT count(*) FROM aud_purge_ticket`,
    level: "fail",
  },
  {
    code: "R-XH-2",
    what: "bản ghi đã xoá hẳn (mọi loại trừ đơn) có đúng một dòng sổ xoá, vẫn ở dữ liệu đã xoá, và không còn dòng nào thuộc riêng nó; dòng sổ xoá chỉ thuộc bản ghi đã xoá hẳn",
    // Gom ngoặc theo loại: D1 giới hạn độ sâu biểu thức 100, một chuỗi cộng hơn 100 vế là bị từ chối.
    sql: `SELECT ${Object.entries(KHAI).map(([loai, k]) => `(SELECT count(*) FROM ${k.goc} g WHERE g.purged_at IS NOT NULL AND (NOT EXISTS (SELECT 1 FROM aud_purge_log l WHERE l.kind = '${loai}' AND l.code = g.${k.khoa})
        OR NOT EXISTS (SELECT 1 FROM ${k.dau} t WHERE t.${k.cotDau} = g.${k.khoa} AND t.restored_at IS NULL)))
      + (SELECT count(*) FROM aud_purge_log l JOIN ${k.goc} g ON g.${k.khoa} = l.code WHERE l.kind = '${loai}' AND g.purged_at IS NULL)`).join("\n      + ")}
      + ${Object.entries(KHAI).filter(([, k]) => k.rieng.length > 0).map(([loai, k]) => `(${k.rieng.map((r) => `(SELECT count(*) FROM ${r[1]} WHERE ${r[2].replaceAll("{x}", `IN (SELECT code FROM aud_purge_log WHERE kind = '${loai}')`)})`).join(" + ")})`).join("\n      + ")}`,
    level: "fail",
  },
  // R-PTY-XOA-1..3, R-STF-DAXOA-1..3 (ADR-0238 Phần 2, Task 7 Bước 2; ADR-0164 Đ2, Đ4; kế hoạch 2026-12-03 «Quyết định»): hồ sơ, tài khoản ở Thùng rác. Lệnh Xoá chặn ở máy chủ (đọc trước + câu gác
  // trong cùng lô); trigger 0198 (`xoa_hs_*`, `xoa_tk_*`) chặn chèn / sửa dòng trỏ bản ghi đã xoá; chỉ mục một phần chặn dòng mở thứ hai. Sáu kiểm này là LƯỚI cho dữ liệu sửa tay.
  // «Hồ sơ ở Thùng rác» = view công bố v_pty_party_trash (dòng mở + hồ sơ phụ đã gộp thẳng vào hồ sơ đó — tập hồ sơ của lệnh Xoá). Điều kiện của XOA-2 / XOA-3 chép ĐÚNG câu đếm điều kiện Xoá
  // (DEM_DON_GAN_HO_SO của orders — bộ cột COT_BEN_DON, ruling 12, KHÔNG sales_invitee_party_id; DEM_DIEU_KHOAN_CUA_TAP / DEM_MUC_RIENG_CUA_TAP / DEM_CAP_RIENG_CUA_TAP của pricing;
  // DEM_HAN_MUC_MO_CUA_TAP của billing), tập `?1` thay bằng view, hôm nay `?2` thay bằng ngày Việt Nam; DAXOA-2 chép DEM_TOAN_QUYEN_CON_LAI của staff bỏ vế «khác ?1» —
  // bài src/audit-invariants.test.ts nạp chính các hằng đó và so từng chữ.
  {
    code: "R-PTY-XOA-1",
    what: "mỗi hồ sơ có tối đa một dòng Thùng rác đang mở",
    sql: `SELECT count(*) FROM (SELECT t.party_id FROM pty_party_trash t WHERE t.restored_at IS NULL GROUP BY t.party_id HAVING count(*) > 1)`,
    level: "fail",
  },
  {
    code: "R-PTY-XOA-2",
    what: "không đơn chưa xoá nào đứng tên hồ sơ đã xoá (người đặt, bên thay mặt, bên của phần đối tác)",
    sql: `SELECT (SELECT count(*) FROM orders o WHERE o.id IN (
     SELECT x.id FROM orders x WHERE x.booker_party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr) OR x.acting_party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr)
     UNION SELECT t.order_id FROM ord_service_terms t WHERE t.beneficiary_party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr) OR t.seller_party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr) OR t.supplier_party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr))
   AND NOT EXISTS (SELECT 1 FROM ord_order_trash t_xoa WHERE t_xoa.order_id = o.id AND t_xoa.restored_at IS NULL))`,
    level: "fail",
  },
  {
    code: "R-PTY-XOA-3",
    what: "hồ sơ đã xoá không còn điều khoản nhà cung cấp, mức hoa hồng riêng, cấp riêng, hạn mức trả sau còn hiệu lực hoặc sắp áp",
    sql: `SELECT (SELECT count(*) FROM prc_supply_term t WHERE (t.seller_party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr) OR t.supplier_party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr))
     AND (t.valid_to_date IS NULL OR t.valid_to_date >= ${HOM_NAY_VN}))
      + (SELECT count(*) FROM prc_commission_rule r WHERE r.target_party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr) AND r.voided_at IS NULL
     AND (r.valid_to_date IS NULL OR r.valid_to_date >= ${HOM_NAY_VN}))
      + (SELECT count(*) FROM prc_party_tier g WHERE g.party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr) AND g.voided_at IS NULL
     AND (g.valid_to_date IS NULL OR g.valid_to_date >= ${HOM_NAY_VN}))
      + (SELECT count(*) FROM bil_credit_limit c WHERE c.party_id IN (SELECT tr.party_id FROM v_pty_party_trash tr) AND (c.valid_to_date IS NULL OR c.valid_to_date >= ${HOM_NAY_VN}))`,
    level: "fail",
  },
  // R-PTY-XOA-4 (ruling 38, 39 — T2-A; lưới sau cùng của cổng ghi «dòng tiền mới trỏ bên đã xoá»): không dòng tiền nào TẠO SAU lúc bên mà nó trỏ tới vào Thùng rác, khi dòng Thùng rác đó
  // còn mở (view công bố v_pty_party_trash — gồm hồ sơ phụ đã gộp; tài khoản đã xoá thì hồ sơ của nó có dòng nguồn TAI_KHOAN). Dòng tiền: dòng nợ sổ (bil_debt_line — mọi quyết toán,
  // hoàn, điều chỉnh đã duyệt, phân định đã ghi, khoản nộp đã xác nhận đều đổ về đây), khoản thu (người thu tiền, «thu cho»), yêu cầu điều chỉnh (bên nợ, bên được nợ), dòng chi phí chuyến
  // (nhà xe). Không đọc bil_attribution (0135), bil_agent_remittance (0159): tiền của chúng nằm ở bil_debt_line, và hai bảng chưa có ở lượt kiểm TRƯỚC 0097 của bài dựng lại bảng mức
  // (src/migrations-dung-lai-muc.test.ts) — giữ kiểm chạy được ở mọi lượt, không thêm mã bỏ qua. Mốc so bằng `julianday(...)` hai vế (máy chủ ghi ISO UTC có `T`; dòng gõ tay bằng `datetime('now')` có dấu cách — so chữ bỏ sót dòng cùng ngày).
  // Đua «cổng đọc → Xoá → lô ghi» chỉ cho dòng có created_at TRƯỚC deleted_at nên kiểm này không đỏ oan; dòng SAU lúc xoá chỉ do SQL gõ tay hoặc lệnh thiếu cổng.
  {
    code: "R-PTY-XOA-4",
    what: "không dòng tiền nào (dòng nợ sổ, khoản thu, yêu cầu điều chỉnh, dòng chi phí chuyến) tạo sau lúc hồ sơ mà nó trỏ tới vào Thùng rác",
    sql: `SELECT (SELECT count(*) FROM bil_debt_line l JOIN v_pty_party_trash t ON t.party_id IN (l.debtor_party_id, l.creditor_party_id) WHERE julianday(l.created_at) > julianday(t.deleted_at))
      + (SELECT count(*) FROM bil_payment_receipt r JOIN v_pty_party_trash t ON t.party_id IN (r.collector_party_id, r.collected_for_party_id) WHERE julianday(r.created_at) > julianday(t.deleted_at))
      + (SELECT count(*) FROM bil_adjustment_request q JOIN v_pty_party_trash t ON t.party_id IN (q.debtor_party_id, q.creditor_party_id) WHERE julianday(q.created_at) > julianday(t.deleted_at))
      + (SELECT count(*) FROM vc_trip_cost_line c JOIN v_pty_party_trash t ON t.party_id = c.carrier_party_id WHERE julianday(c.created_at) > julianday(t.deleted_at))`,
    level: "fail",
    note: "ruling 38, 39 (T2-A): dòng tiền mới trỏ bên đã xoá — trình chủ dự án; không tự sửa dữ liệu (Toàn quyền khôi phục bên đó rồi Kế toán xử lý dòng)",
  },
  // DAXOA-1: phiên chưa kết thúc tính cả phiên đã quá hạn (lô Xoá kết thúc MỌI phiên — như R-AUT-SESSION-2). Đếm theo tài khoản.
  {
    code: "R-STF-DAXOA-1",
    what: "tài khoản ở Thùng rác đã ngưng, không còn phiên đăng nhập chưa kết thúc, không còn Face ID",
    sql: `SELECT count(*) FROM staff s WHERE s.id IN (SELECT x.staff_id FROM v_stf_staff_trash x)
          AND (s.active <> 0
               OR EXISTS (SELECT 1 FROM aut_session a WHERE a.staff_id = s.id AND a.ended_at IS NULL)
               OR EXISTS (SELECT 1 FROM aut_passkey k WHERE k.staff_id = s.id AND k.valid_to_at IS NULL))`,
    level: "fail",
  },
  // DAXOA-2: chỉ xét khi hệ thống ĐÃ TỪNG có Toàn quyền (có dòng SUPER_ADMIN, mở hay đã đóng, của bất kỳ tài khoản nào) — dữ liệu thử chưa từng có Toàn quyền không đỏ oan. Đợt sửa cuối
  // Task 7b mục 19 (soát Task 7a, nhỏ 1): trước đây đòi «còn dòng mở», nên đóng tay MỌI dòng Toàn quyền làm kiểm im lặng đúng lúc hệ thống không còn Toàn quyền nào.
  // Giới hạn (đã vá 2026-12-05, ruling 42): trước đây lệnh «Ngưng», đổi quyền kiểu cũ và đổi vai không chặn mất Toàn quyền cuối, nên kiểm này đỏ cả khi Toàn quyền cuối bị NGƯNG. Nay ba đường đó
  // mang câu bảo vệ «còn Toàn quyền hoạt động khác» (OTHER_SUPER_ADMIN, cùng biểu thức với câu đếm của lệnh Xoá); kiểm này đỏ ⇒ dữ liệu bị sửa ngoài cổng hoặc có đường ghi mới chưa gác.
  {
    code: "R-STF-DAXOA-2",
    what: "còn ít nhất một Toàn quyền đang hoạt động, không ở Thùng rác",
    sql: `SELECT CASE WHEN EXISTS (SELECT 1 FROM stf_permission q WHERE q.permission_type_code = 'SUPER_ADMIN')
            AND (SELECT count(*) FROM staff s WHERE s.active = 1 AND s.id NOT IN (SELECT x.staff_id FROM v_stf_staff_trash x)
     AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL)) = 0
          THEN 1 ELSE 0 END`,
    level: "fail",
  },
  // DAXOA-3: lệnh Xoá / Khôi phục tài khoản ghi HAI dòng Thùng rác trong một lô (stf_staff_trash + pty_party_trash nguồn TAI_KHOAN của hồ sơ gắn tài khoản). Hai chiều: tài khoản ở Thùng rác
  // có hồ sơ mà hồ sơ không có dòng mở nguồn TAI_KHOAN; dòng mở nguồn TAI_KHOAN mà không tài khoản nào của hồ sơ đó ở Thùng rác. Tài khoản không hồ sơ không xét. Đếm theo dòng lệch.
  {
    code: "R-STF-DAXOA-3",
    what: "tài khoản ở Thùng rác khi và chỉ khi hồ sơ của nó có dòng Thùng rác mở do lệnh xoá tài khoản đặt",
    sql: `SELECT (SELECT count(*) FROM staff s WHERE s.party_id IS NOT NULL AND s.id IN (SELECT x.staff_id FROM v_stf_staff_trash x)
            AND NOT EXISTS (SELECT 1 FROM pty_party_trash p WHERE p.party_id = s.party_id AND p.restored_at IS NULL AND p.nguon = 'TAI_KHOAN'))
          + (SELECT count(*) FROM pty_party_trash p WHERE p.restored_at IS NULL AND p.nguon = 'TAI_KHOAN'
            AND NOT EXISTS (SELECT 1 FROM staff s WHERE s.party_id = p.party_id AND s.id IN (SELECT x.staff_id FROM v_stf_staff_trash x)))`,
    level: "fail",
  },
  // R-CTL-XOA-1, R-PRC-XOA-1, R-BIL-XOA-1, R-CH-XOA-1 (ADR-0238 Phần 3, Task 5 Bước 3; ADR-0164 Đ4, Đ5; ruling 7, 11 của sổ điều phối Phần 3): dịch vụ, vai trò (loại đối tác), cấp độ
  // đại lý, mức hoa hồng ở Thùng rác = dòng mở ở bốn view công bố của 0199 (v_ctl_service_trash, v_pty_role_type_trash, v_prc_rate_tier_trash, v_prc_commission_rule_trash — chỉ đọc view,
  // không đọc bảng Thùng rác). Lệnh Xoá chặn ở máy chủ (điều kiện + câu gác trong lô); trigger `xoa_*_trash_chua_tat` chặn dòng Thùng rác của bản ghi chưa tắt; trigger khoá (`da_xoa:`)
  // chặn bật lại / sửa bản ghi gốc và chặn chèn dòng con. Bốn kiểm là LƯỚI cho dữ liệu sửa tay (trigger bị gỡ, SQL gõ tay) và cho nửa chỉ có ở máy chủ: dòng được hưởng của vai trò
  // (`parties` không có cạnh tới `pricing` — ruling 11) và dấu Trả sau theo dịch vụ (`billing` không có cạnh tới `catalog` — không trigger ở bil_*). Điều kiện chép ĐÚNG lớp chặn: vế
  // trạng thái = điều kiện WHEN của bốn trigger `xoa_*_trash_chua_tat` (NEW. ⇒ x.), vế dòng được hưởng = câu gác GAC_LOAI_CON_HUONG (pricing), R-BIL-XOA-1 = câu đếm
  // DEM_DAU_TRA_SAU_THEO_DICH_VU (billing) — bài src/audit-invariants.test.ts đọc migration / mã nguồn và so từng chữ. Ngày Việt Nam: date('now', '+7 hours') như trigger (HOM_NAY_VN).
  {
    code: "R-CTL-XOA-1",
    what: "dịch vụ đã xoá (dòng Thùng rác đang mở) vẫn ngừng bán — có dòng ghi đè «ngừng bán»",
    sql: `SELECT count(*) FROM v_ctl_service_trash x WHERE NOT EXISTS (SELECT 1 FROM catalog_override o WHERE o.code = x.catalog_code AND o.hidden = 1)`,
    level: "fail",
    note: "ADR-0238 Phần 3: dịch vụ đã xoá mà mở bán lại (SQL tay) — khôi phục xong là bán ngay; trình chủ dự án, không tự sửa dữ liệu",
  },
  {
    code: "R-PRC-XOA-1",
    what: "cấp độ đại lý, vai trò, mức hoa hồng đã xoá vẫn tắt: cấp đã khoá; vai trò do người dùng thêm, đã tắt và không còn được hưởng; mức đã huỷ hoặc đã ngừng (ngày cuối trước hôm nay)",
    sql: `SELECT (SELECT count(*) FROM v_prc_rate_tier_trash x WHERE NOT EXISTS (SELECT 1 FROM prc_rate_tier t WHERE t.code = x.tier_code AND t.active = 0))
      + (SELECT count(*) FROM v_pty_role_type_trash x WHERE NOT EXISTS (SELECT 1 FROM pty_role_type t WHERE t.code = x.role_type_code AND t.active = 0 AND t.is_partner_label = 1)
         OR EXISTS (SELECT 1 FROM prc_beneficiary_role b WHERE b.role_type_code = x.role_type_code AND b.active <> 0))
      + (SELECT count(*) FROM v_prc_commission_rule_trash x WHERE NOT EXISTS (SELECT 1 FROM prc_commission_rule r WHERE r.id = x.rule_id
         AND (r.voided_at IS NOT NULL OR (r.valid_to_date IS NOT NULL AND r.valid_to_date < ${HOM_NAY_VN}))))`,
    level: "fail",
    note: "ADR-0238 Phần 3 (ruling 11): bản ghi đã xoá bị bật lại / bỏ dấu huỷ (SQL tay) — khôi phục xong là áp ngay; trình chủ dự án, không tự sửa dữ liệu",
  },
  {
    code: "R-BIL-XOA-1",
    what: "không dấu «Trả sau theo dịch vụ» nào còn hiệu lực hoặc sắp hiệu lực trỏ dịch vụ đã xoá",
    sql: `SELECT (SELECT count(*) FROM bil_service_credit_rule r WHERE r.target_kind = 'SERVICE' AND r.target_code IN (SELECT t.catalog_code FROM v_ctl_service_trash t)
     AND (r.valid_to IS NULL OR r.valid_to > ${BAY_GIO_ISO}))`,
    level: "fail",
    note: "ADR-0238 Phần 3: billing không có trigger đọc Thùng rác dịch vụ — dấu chỉ có thể lọt qua lệnh thiếu cổng hoặc SQL tay; trình chủ dự án, không tự sửa dữ liệu (gỡ dấu ở màn «Trả sau theo dịch vụ» sau khi chủ quyết)",
  },
  // R-CH-XOA-1 (ruling 7 — khuôn R-PTY-XOA-4): không dòng cấu hình con nào TẠO SAU lúc bản ghi gốc mà nó trỏ tới vào Thùng rác (dòng Thùng rác còn mở). Danh sách bảng con = MỌI trigger chặn
  // chèn (`da_xoa:`) của migration 0199 trên bảng có cột thời điểm tạo, cùng điều kiện nối và cột phân loại (`scope`, `key_code`, `target_kind`; `dk_policy` so chuỗi mã bằng instr như
  // trigger) — bài src/audit-invariants.test.ts dựng lại danh sách từ chính 0199 và so từng chữ. `catalog_override` không có cột thời điểm tạo: trạng thái «ngừng bán» của nó do R-CTL-XOA-1 canh.
  // Bảng «phủ sẵn» bởi trigger «đang bật» có từ trước (gắn cấp, cấp riêng, mức theo vai / cấp, «Cấp cho đối tác tự đăng ký», giảm phí, luật bán theo vai — đầu 0199 mục (2)) không ở đây:
  // chúng đòi cấp / vai đang bật, R-PRC-XOA-1 canh điều đó. Mốc so chuỗi ISO UTC (created_at, deleted_at đều do máy chủ `toISOString()`); dòng tạo trước lúc xoá là lịch sử hợp lệ.
  {
    code: "R-CH-XOA-1",
    what: "không dòng cấu hình con nào (bảng có trigger chặn chèn của migration 0199) tạo sau lúc dịch vụ, vai trò, cấp hay mức mà nó trỏ tới vào Thùng rác",
    sql: `SELECT ${CON_CAU_HINH_0199.map(([bang, view, noi, phanLoai]) => `(SELECT count(*) FROM ${bang} c JOIN ${view} t ON ${noi} WHERE ${phanLoai ? `${phanLoai} AND ` : ""}julianday(c.created_at) > julianday(t.deleted_at))`).join("\n      + ")}`,
    level: "fail",
    note: "ruling 7 (ADR-0238 Phần 3): dòng cấu hình mới trỏ bản ghi đã xoá — lệnh thiếu cổng hoặc SQL gõ tay; trình chủ dự án, không tự sửa dữ liệu (Toàn quyền khôi phục bản ghi rồi xử lý dòng)",
  },
  // R-VH-XOA-1…4 (ADR-0247, migration 0203; khuôn R-CTL-XOA-1, R-CH-XOA-1): xe, giấy tờ xe, giấy tờ của hồ sơ (người, tổ chức), địa điểm ở «Dữ liệu đã xoá» = dòng mở ở năm bảng dấu
  // (đọc view công bố v_*_trash; riêng R-VH-XOA-1 đọc bảng dấu vì view đã lọc dòng mở). Lớp chặn: chỉ mục duy nhất một phần `*_open_uq`, trigger «đã nghỉ mới vào được» `*_trash_chua_tat`,
  // trigger khoá bản ghi gốc, cổng ghi 410 của máy chủ. Bốn kiểm là LƯỚI cho dữ liệu sửa tay và cho hai chỗ ADR-0247 Đ7 nói «chỉ có lớp máy chủ và bài soát dữ liệu»: bảng vc_* trỏ địa
  // điểm và chặng đưa đón của đơn. Vế trạng thái của R-VH-XOA-2 chép ĐÚNG điều kiện WHEN của năm trigger `*_trash_chua_tat` (NEW. ⇒ x.) — bài src/audit-invariants.test.ts so từng chữ.
  {
    code: "R-VH-XOA-1",
    what: "mỗi xe, dòng giấy tờ, địa điểm có tối đa một dòng «đã xoá» đang mở",
    sql: `SELECT ${[["vc_vehicle_trash", "vehicle_id"], ["vc_vehicle_document_trash", "vehicle_document_id"], ["pty_person_document_trash", "person_document_id"], ["pty_organization_document_trash", "organization_document_id"], ["loc_location_trash", "location_id"]]
      .map(([bang, cot]) => `(SELECT count(*) FROM (SELECT t.${cot} FROM ${bang} t WHERE t.restored_at IS NULL GROUP BY t.${cot} HAVING count(*) > 1))`).join("\n      + ")}`,
    level: "fail",
    note: "ADR-0247: chỉ mục *_open_uq bị gỡ hoặc SQL gõ tay — khôi phục một lần sẽ để lại dòng mở thứ hai; trình chủ dự án, không tự sửa dữ liệu",
  },
  {
    code: "R-VH-XOA-2",
    what: "bản ghi ở «Dữ liệu đã xoá» vẫn ở trạng thái nghỉ: xe đã ngừng dùng, địa điểm đã ngưng dùng, dòng giấy tờ (xe, người, tổ chức) đã huỷ",
    sql: `SELECT (SELECT count(*) FROM v_vc_vehicle_trash x WHERE NOT EXISTS (SELECT 1 FROM vc_vehicle v WHERE v.id = x.vehicle_id AND v.status = 'retired'))
      + (SELECT count(*) FROM v_vc_vehicle_document_trash x WHERE NOT EXISTS (SELECT 1 FROM vc_vehicle_document d WHERE d.id = x.vehicle_document_id AND d.voided_at IS NOT NULL))
      + (SELECT count(*) FROM v_pty_person_document_trash x WHERE NOT EXISTS (SELECT 1 FROM pty_person_document d WHERE d.id = x.person_document_id AND d.voided_at IS NOT NULL))
      + (SELECT count(*) FROM v_pty_organization_document_trash x WHERE NOT EXISTS (SELECT 1 FROM pty_organization_document d WHERE d.id = x.organization_document_id AND d.voided_at IS NOT NULL))
      + (SELECT count(*) FROM v_loc_location_trash x WHERE NOT EXISTS (SELECT 1 FROM loc_location l WHERE l.id = x.location_id AND l.active = 0))`,
    level: "fail",
    note: "ADR-0247 Đ3: bản ghi đã xoá bị bật lại / bỏ dấu huỷ (SQL tay, trigger bị gỡ) — khôi phục xong sẽ dùng ngay, giấy tờ có thể thành hiện hành mà không ai thấy; trình chủ dự án, không tự sửa dữ liệu",
  },
  // R-VH-XOA-3: mẫu chặng, điểm dừng của chuyến, đề nghị chuyển khách (ba bảng vc_* trỏ địa điểm, KHÔNG có trigger — ADR-0247 Đ7) TẠO SAU lúc địa điểm vào «Dữ liệu đã xoá». Không
  // còn đường hợp lệ nào: lệnh Xoá địa điểm chỉ chạy khi không còn chặng mở của đơn chưa xong (KỂ CẢ đơn đang ở «Dữ liệu đã xoá» — người điều phối 08/12, tiền lệ dịch vụ), điểm dừng của
  // chuyến chưa kết thúc, mẫu chặng hiện hành / hẹn áp, đề nghị đang chờ; mọi route ghi ba bảng này nhận mã địa điểm đều có cổng 410 «dia_diem» ⇒ fail. Mốc so bằng julianday như R-CH-XOA-1.
  {
    code: "R-VH-XOA-3",
    what: "không mẫu chặng, điểm dừng của chuyến hay đề nghị chuyển khách nào tạo sau lúc địa điểm nó trỏ tới bị xoá",
    sql: `SELECT (SELECT count(*) FROM vc_leg_template c JOIN v_loc_location_trash t ON t.location_id = c.default_dropoff_location_id WHERE julianday(c.created_at) > julianday(t.deleted_at))
      + (SELECT count(*) FROM vc_trip_stop c JOIN v_loc_location_trash t ON t.location_id = c.location_id WHERE julianday(c.created_at) > julianday(t.deleted_at))
      + (SELECT count(*) FROM vc_transfer_request c JOIN v_loc_location_trash t ON t.location_id = c.meet_location_id WHERE julianday(c.created_at) > julianday(t.deleted_at))`,
    level: "fail",
    note: "ADR-0247 Đ7 (bảng vc_* trỏ địa điểm không có trigger): lệnh thiếu cổng 410 hoặc SQL gõ tay; trình chủ dự án, không tự sửa dữ liệu (Quản trị hệ thống khôi phục địa điểm rồi đổi điểm ở màn xử lý)",
  },
  // R-VH-XOA-4 (CẢNH BÁO): chặng đưa đón CÒN MỞ của đơn TẠO SAU lúc địa điểm vào «Dữ liệu đã xoá». Không fail vì dữ liệu không phân biệt chắc dòng «chọn mới» với dòng chép lại: đơn cũ giữ
  // điểm từ trước khi xoá vẫn sửa được phần khác (ADR-0247 Bổ sung 1) và chặng của đơn nháp được lưu lại bằng xoá rồi chèn (ADR-0047) nên mang giờ tạo mới. «Chọn mới» địa điểm đã xoá bị
  // luật «điểm đã ngưng dùng» chặn ở máy chủ (400) — dòng ở đây cần người rà.
  {
    code: "R-VH-XOA-4",
    what: "chặng đưa đón còn mở của đơn tạo sau lúc địa điểm đón hoặc trả của nó bị xoá (cần người rà: đơn cũ lưu lại hay chọn mới)",
    sql: `SELECT count(*) FROM ord_transfer_leg c JOIN v_loc_location_trash t ON t.location_id IN (c.pickup_location_id, c.dropoff_location_id)
      WHERE c.closed_at IS NULL AND julianday(c.created_at) > julianday(t.deleted_at)`,
    level: "warn",
    note: "cảnh báo (không chặn phát hành): ADR-0247 Đ7, Bổ sung 1 — mở đơn, đổi sang địa điểm đang dùng nếu dòng là chọn mới; trình chủ dự án, không tự sửa dữ liệu",
  },
  // R-VH-XOA-5…8 (ADR-0267 bản một, migration 0237; khuôn R-VH-XOA-1…4): chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ ở «Dữ liệu đã xoá» = dòng mở ở năm bảng
  // dấu. Lớp chặn: chỉ mục duy nhất một phần `*_open_uq`, trigger «đã nghỉ mới vào được» `*_trash_chua_tat`, trigger khoá bản ghi gốc và chặn chèn dòng con, cổng ghi 410 của máy chủ.
  // Bốn kiểm là LƯỚI cho dữ liệu sửa tay và cho chỗ ADR-0267 Đ6 nói «dựa vào máy chủ»: đơn và chuyến mới mang điểm đến đã xoá (R-VH-XOA-8, cảnh báo). Vế trạng thái của R-VH-XOA-6 chép
  // ĐÚNG điều kiện WHEN của năm trigger `*_trash_chua_tat` (NEW. ⇒ x.) — bài src/audit-invariants.test.ts so từng chữ.
  {
    code: "R-VH-XOA-5",
    what: "mỗi chuyến xe, điểm đến, khu vực, nhóm dịch vụ, đặc điểm dịch vụ có tối đa một dòng «đã xoá» đang mở",
    sql: `SELECT ${BANG_DAU_BAN_MOT.map(([bang, cot]) => `(SELECT count(*) FROM (SELECT t.${cot} FROM ${bang} t WHERE t.restored_at IS NULL GROUP BY t.${cot} HAVING count(*) > 1))`).join("\n      + ")}`,
    level: "fail",
    note: "ADR-0267: chỉ mục *_open_uq bị gỡ hoặc SQL gõ tay — khôi phục một lần sẽ để lại dòng mở thứ hai; trình chủ dự án, không tự sửa dữ liệu",
  },
  {
    code: "R-VH-XOA-6",
    what: "bản ghi ở «Dữ liệu đã xoá» vẫn ở trạng thái nghỉ: chuyến xe đã huỷ hoặc đã kết thúc; điểm đến, nhóm dịch vụ, đặc điểm dịch vụ đã tắt; khu vực đã ngưng",
    sql: `SELECT (SELECT count(*) FROM v_vc_trip_trash x WHERE NOT EXISTS (SELECT 1 FROM vc_trip c WHERE c.id = x.trip_id AND c.status IN ('CANCELLED', 'ENDED', 'ENDED_INTERRUPTED')))
      + (SELECT count(*) FROM v_loc_destination_trash x WHERE NOT EXISTS (SELECT 1 FROM loc_destination d WHERE d.code = x.destination_code AND d.active = 0))
      + (SELECT count(*) FROM v_loc_zone_trash x WHERE NOT EXISTS (SELECT 1 FROM loc_zone z WHERE z.code = x.zone_code AND z.active = 0))
      + (SELECT count(*) FROM v_ctl_group_trash x WHERE NOT EXISTS (SELECT 1 FROM ctl_group g WHERE g.code = x.group_code AND g.active = 0))
      + (SELECT count(*) FROM v_ctl_attribute_trash x WHERE NOT EXISTS (SELECT 1 FROM ctl_attribute a WHERE a.code = x.attribute_code AND a.active = 0))`,
    level: "fail",
    note: "ADR-0267 Đ3: bản ghi đã xoá bị bật lại / chuyến đã xoá về trạng thái chưa kết thúc (SQL tay, trigger bị gỡ) — khôi phục xong sẽ dùng ngay; trình chủ dự án, không tự sửa dữ liệu",
  },
  // R-VH-XOA-7: dòng con (bảng CÓ trigger chặn chèn của migration 0237) TẠO SAU lúc bản ghi nó trỏ tới vào «Dữ liệu đã xoá». Không còn đường hợp lệ nào ⇒ fail. Mốc so bằng julianday
  // như R-CH-XOA-1. Gán sang bằng câu SỬA (địa điểm, nhóm đổi sang điểm đến đã xoá) không mang giờ tạo mới nên không thấy ở đây — trigger `xoa_dden_sua_*` là lớp chặn.
  {
    code: "R-VH-XOA-7",
    what: "không dòng con nào (chi phí, sự kiện, suất, tài xế, điểm dừng, đề nghị chuyển khách của chuyến; địa điểm, nhóm của điểm đến; giá, ngừng bán, nguồn vé, mức hoa hồng, điều khoản, luật bán của nhóm; giá trị của đặc điểm) tạo sau lúc bản ghi nó trỏ tới bị xoá",
    sql: `SELECT ${CON_BAN_MOT.map(([bang, view, noi]) => `(SELECT count(*) FROM ${bang} c JOIN ${view} t ON ${noi} WHERE julianday(c.created_at) > julianday(t.deleted_at))`).join("\n      + ")}`,
    level: "fail",
    note: "ADR-0267 Đ6: dòng mới trỏ bản ghi đã xoá — lệnh thiếu cổng 410, trigger bị gỡ hoặc SQL gõ tay; trình chủ dự án, không tự sửa dữ liệu (Quản trị hệ thống khôi phục bản ghi rồi xử lý dòng)",
  },
  // R-VH-XOA-8 (CẢNH BÁO): đơn và chuyến xe TẠO SAU lúc điểm đến của nó vào «Dữ liệu đã xoá». Bảng `orders` và `vc_trip` KHÔNG có trigger đọc dấu của điểm đến (trigger vc_* không được
  // đọc view của locations — kế hoạch 2026-12-11 mục D-3, D-4): lệnh lập đơn, tạo chuyến từ chối điểm đến không còn bật là lớp chặn duy nhất. Điểm đến đã xoá luôn đã tắt nên dòng ở đây
  // là lệnh thiếu cổng hoặc SQL gõ tay — cần người rà. Trừ dòng rỗng của đơn đã xoá hẳn (ADR-0288): lô xoá gán lại điểm đến và ngày tạo cho nó, không phải đơn mới.
  {
    code: "R-VH-XOA-8",
    what: "đơn hoặc chuyến xe tạo sau lúc điểm đến của nó bị xoá (chỗ chỉ có lớp máy chủ — cần người rà)",
    sql: `SELECT (SELECT count(*) FROM orders c JOIN v_loc_destination_trash t ON t.destination_code = c.destination_code WHERE c.purged_at IS NULL AND julianday(c.created_at) > julianday(t.deleted_at))
      + (SELECT count(*) FROM vc_trip c JOIN v_loc_destination_trash t ON t.destination_code = c.destination_code WHERE julianday(c.created_at) > julianday(t.deleted_at))`,
    level: "warn",
    note: "cảnh báo (không chặn phát hành): ADR-0267 Đ6 — đơn, chuyến mới mang điểm đến đã xoá; Quản trị hệ thống khôi phục điểm đến hoặc đổi điểm đến của đơn nháp; trình chủ dự án, không tự sửa dữ liệu",
  },
  // R-CTL-1 (ADR-0058, NT-A11; ADR-0242 Đ1.3): dịch vụ ĐANG BÁN (không bị catalog_override.hidden = 1, không ở Thùng rác) mà CHƯA PHÂN LOẠI — không có dòng gán hiện hành
  // (seq lớn nhất của service_code), hoặc dòng hiện hành có group_code NULL, hoặc trỏ tới nhóm đang TẮT (form đơn hiện nó là "Chưa phân loại"). Từ ADR-0242 «đang bán» chỉ do công tắc
  // Ngừng bán quyết (in_sheet luôn 1 sau migration 0201 — không còn dùng). Dịch vụ mới thêm trên Nền tảng ở lại "Chưa phân loại" cho tới khi Quản trị gán — tình trạng nghiệp vụ hợp lệ,
  // cần người rà soát ⇒ mức warn (in số, không bao giờ đỏ). Chỉ đếm số.
  {
    code: "R-CTL-1",
    what: "dịch vụ đang bán mà chưa phân loại nhóm (Quản trị gán nhóm ở màn Dịch vụ và Giá)",
    sql: `SELECT count(*) FROM catalog_item i
      WHERE NOT EXISTS (SELECT 1 FROM catalog_override o WHERE o.code = i.code AND o.hidden = 1)
        AND i.code NOT IN (SELECT t.catalog_code FROM v_ctl_service_trash t)
        AND NOT EXISTS (
          SELECT 1 FROM ctl_service_group sg JOIN ctl_group g ON g.code = sg.group_code AND g.active = 1
          WHERE sg.service_code = i.code
            AND sg.seq = (SELECT max(m.seq) FROM ctl_service_group m WHERE m.service_code = i.code))`,
    level: "warn",
    note: "cảnh báo (không chặn phát hành): Quản trị gán nhóm cho các dịch vụ này ở màn Danh mục",
  },
  // R-CTL-2 (ADR-0152 Đ1; kế hoạch 2026-10-30 R-8, mã MỚI — R-CTL-1 ở trên là cảnh báo cũ, không đổi): dòng gắn đặc điểm ĐANG MỞ trỏ đặc điểm / giá trị đang tắt, hoặc giá trị
  // không thuộc đặc điểm ghi trên dòng. Lưới THỨ HAI sau trigger chèn (`ctl_attribute_assignment_value_of_attribute`, `_active`) và trigger tắt (`*_off_in_use`): chỉ SQL gõ tay
  // / trigger bị gỡ mới sinh được. KHÔNG xét «nhóm đang tắt»: tắt nhóm rỗng còn dòng gắn theo nhóm là đường hợp lệ của route nhóm (view bỏ qua nhóm tắt) — sổ thi công T1.
  {
    code: "R-CTL-2",
    what: "dòng gắn đặc điểm dịch vụ đang mở trỏ đặc điểm hoặc giá trị đang tắt, hoặc giá trị không thuộc đặc điểm ghi trên dòng",
    sql: `SELECT count(*) FROM ctl_attribute_assignment s
      WHERE s.valid_to_at IS NULL
        AND (NOT EXISTS (SELECT 1 FROM ctl_attribute a WHERE a.code = s.attribute_code AND a.active = 1)
          OR NOT EXISTS (SELECT 1 FROM ctl_attribute_value v WHERE v.code = s.value_code AND v.attribute_code = s.attribute_code AND v.active = 1))`,
    level: "fail",
    note: "ADR-0152 Đ1: dòng lậu chỉ do SQL chạy tay — trình chủ dự án, không tự sửa dữ liệu (đóng dòng gắn hoặc bật lại đặc điểm / giá trị trên màn Đặc điểm dịch vụ)",
  },
  // R-CTL-3 (ADR-0152 Đ1; chủ chọn 30/10 — câu chờ gom 2 ⇒ (b)): dòng gắn đặc điểm THEO NHÓM đang mở mà nhóm đang TẮT. Đường hợp lệ (route nhóm chỉ chặn tắt nhóm còn
  // dịch vụ; view `v_ctl_service_attribute` bỏ qua nhóm tắt, trigger chặn gắn MỚI vào nhóm tắt) ⇒ dòng vô hại nhưng thừa — mức warn (in số, không bao giờ đỏ). Tách khỏi
  // R-CTL-2 (fail) để không đỏ giả trên dữ liệu hợp lệ.
  {
    code: "R-CTL-3",
    what: "dòng gắn đặc điểm theo nhóm còn mở trong khi nhóm đã tắt (dòng thừa, không ảnh hưởng luật bán)",
    sql: `SELECT count(*) FROM ctl_attribute_assignment s
      WHERE s.valid_to_at IS NULL AND s.group_code IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM ctl_group g WHERE g.code = s.group_code AND g.active = 1)`,
    level: "warn",
    note: "cảnh báo (không chặn phát hành): bật lại nhóm rồi bỏ giá trị theo nhóm ở màn Đặc điểm dịch vụ, hoặc để nguyên (view đã bỏ qua nhóm tắt)",
  },

  // ---- Sổ đại lý đợt 1 (đặc tả 2026-10-08 §9; migration 0090). Trigger / CHECK của 0090 là đường chặn thứ nhất; các kiểm này là LƯỚI THỨ HAI cho SQL chạy tay và cho
  // chuyện đổi SAU khi ghi (tắt vai, đổi nhóm dịch vụ, đổi công ty chủ) — thứ trigger lúc chèn không nhìn thấy. Bảng mức / điều khoản / bản chụp chỉ-thêm: dòng sai không sửa
  // được, chỉ ĐÓNG (mức, điều khoản) — nên R-PRC-2/3/4 chỉ xét dòng CHƯA HẾT HẠN (đóng rồi là hết báo; đặc tả §13: đổi công ty chủ thì đóng dòng ALL cũ, mở dòng mới). ----
  {
    // R-PRC-1: trigger `prc_commission_rule_overlap` chặn lúc chèn; kiểm này bắt dòng lọt qua (trigger bị gỡ / SQL tay). Cùng khoá với trigger: (hồ sơ, vai, mức TA, phạm vi, mã dịch vụ,
    // nhóm) — ADR-0117 lần 2 (0097) thêm đích mức vào khoá: hai mức khác nhau cùng có dòng «mọi dịch vụ» là hợp lệ. Cộng thêm bảng gắn loại ↔ mức (0096, trigger
    // `prc_role_tier_overlap`): một loại tối đa MỘT mức tại một ngày.
    code: "R-PRC-1",
    what: "không có hai dòng mức hoa hồng cùng đối tượng (hồ sơ, vai hoặc mức TA), cùng phạm vi và mã mà khoảng hiệu lực chồng nhau; không loại nào mang hai mức TA cùng một ngày; không hồ sơ nào mang hai mức TA gắn riêng cùng một ngày",
    sql: `SELECT (${overlap("prc_commission_rule", ["target_party_id", "target_role_code", "target_tier_code", "scope", "catalog_code", "group_code"], "valid_from_date", true)})
       + (${overlap("prc_role_tier", ["role_type_code"], "valid_from_date", true)})
       + (${overlap("prc_party_tier", ["party_id"], "valid_from_date", true)})`,
    level: "fail",
    note: "đặc tả sổ đại lý đợt 1 §9: một đối tượng (hồ sơ, vai hoặc mức TA), một phạm vi, một mã chỉ có MỘT mức tại mỗi ngày; một loại chỉ mang MỘT mức TA tại mỗi ngày (ADR-0117 lần 2); một hồ sơ chỉ mang MỘT mức TA gắn riêng tại mỗi ngày (ADR-0138) — Kế toán đóng một trong hai dòng",
  },
  {
    // R-PRC-2: "tắt một vai = active 0, dòng mức cũ vẫn giữ; R-PRC-2 báo" (0090) — việc của Kế toán là đóng dòng mức theo vai đó (hết hạn ⇒ hết báo).
    // ADR-0117 lần 2 (0097): dòng đích MỨC TA chỉ báo khi mức KHÔNG TỒN TẠI (trigger `prc_commission_rule_target_tier` bị gỡ / SQL tay). Mức đã TẮT (active 0) không báo:
    // tắt mức chỉ chặn gắn mới và thêm dòng mới, dòng đang áp vẫn áp (kế hoạch «Thiết kế chốt», N-23; ruling điều phối Task 2 vòng sửa 1) — muốn ngừng áp thì đóng dòng / gắn.
    code: "R-PRC-2",
    what: "dòng mức hoa hồng còn hiệu lực theo vai mà vai đó không còn trong danh sách vai được hưởng đang bật, hoặc theo mức TA không tồn tại",
    sql: `SELECT (SELECT count(*) FROM prc_commission_rule r WHERE r.target_role_code IS NOT NULL AND ${CHUA_HET_HAN("r")} AND ${CHUA_HUY("r")}
       AND r.target_role_code NOT IN (SELECT role_type_code FROM v_prc_beneficiary_role))
     + (SELECT count(*) FROM prc_commission_rule r WHERE r.target_tier_code IS NOT NULL AND ${CHUA_HET_HAN("r")} AND ${CHUA_HUY("r")}
       AND r.target_tier_code NOT IN (SELECT code FROM prc_rate_tier))`,
    level: "fail",
    note: "đặc tả sổ đại lý đợt 1 §9: vai bị tắt mà dòng mức còn hiệu lực — Kế toán đóng dòng mức đó (hoặc bật lại vai); dòng trỏ mức TA không tồn tại (ADR-0117 lần 2) — đóng dòng đó. Mức TA đã tắt không báo (dòng đang áp vẫn áp)",
  },
  {
    // R-PRC-3: ba nhánh, mỗi dòng đếm MỘT lần. (1) có a% mà người bán là công ty chủ; (2) người bán ≠ công ty chủ mà không mang vai Nhà cung cấp (đang mở);
    // (3) người bán ≠ công ty chủ mà không có a%. Trigger 0090 (supplier_iff, seller_role) chặn lúc chèn; kiểm này còn bắt chuyện đổi SAU: nhà cung cấp thôi vai,
    // hoặc đổi công ty chủ làm dòng ALL gieo sẵn lệch (đặc tả §13, N17 — đóng dòng cũ, mở dòng cho công ty mới).
    code: "R-PRC-3",
    what: "điều khoản người bán còn hiệu lực sai luật: có tỷ lệ mua lại mà người bán là công ty chủ; hoặc người bán khác công ty chủ mà không mang vai Nhà cung cấp; hoặc người bán khác công ty chủ mà không có tỷ lệ mua lại",
    sql: `SELECT count(*) FROM prc_supply_term t WHERE ${CHUA_HET_HAN("t")}
       AND ((t.cost_rate_bp IS NOT NULL AND EXISTS (SELECT 1 FROM v_pty_owner_company c WHERE c.party_id = t.seller_party_id))
         OR (NOT EXISTS (SELECT 1 FROM v_pty_owner_company c WHERE c.party_id = t.seller_party_id)
             AND (t.cost_rate_bp IS NULL
               OR NOT EXISTS (SELECT 1 FROM v_pty_open_role r WHERE r.party_id = t.seller_party_id AND r.role_type_code = 'SUPPLIER'))))`,
    level: "fail",
    note: "đặc tả sổ đại lý đợt 1 §9, §13: Kế toán đóng điều khoản sai rồi mở dòng đúng (đổi công ty chủ thì đóng dòng 'mọi dịch vụ' cũ, mở dòng cho công ty mới)",
  },
  {
    // R-PRC-4 (luật X3, điều A2): không ghi tỷ lệ mua lại cho nhóm Thuê xe hay mã ĐANG thuộc nhóm đó (nhóm hiện hành = dòng seq lớn nhất).
    // ADR-0253 Đ2.7: nhóm Thuê xe nhận ra bằng DẤU «nhóm thuê xe» (view v_ctl_vehicle_rental_group, v_ctl_vehicle_rental_service), không so mã nhóm.
    // Trigger `prc_supply_term_x3` chỉ chạy lúc chèn điều khoản; mã đổi sang nhóm thuê xe (hoặc nhóm được gắn dấu) SAU khi ghi thì chỉ kiểm này thấy.
    code: "R-PRC-4",
    what: "điều khoản còn hiệu lực có tỷ lệ mua lại cho nhóm thuê xe hoặc cho dịch vụ đang thuộc nhóm thuê xe",
    sql: `SELECT count(*) FROM prc_supply_term t WHERE t.cost_rate_bp IS NOT NULL AND ${CHUA_HET_HAN("t")}
       AND (EXISTS (SELECT 1 FROM v_ctl_vehicle_rental_group v WHERE v.group_code = t.group_code)
         OR EXISTS (SELECT 1 FROM v_ctl_vehicle_rental_service s WHERE s.catalog_code = t.catalog_code))`,
    level: "fail",
    note: "đặc tả sổ đại lý đợt 1 §9 (luật X3): dịch vụ Thuê xe không ghi nhà cung cấp mua lại — Kế toán đóng điều khoản đó",
  },
  {
    // R-PRC-5: dòng mức theo HỒ SƠ còn hiệu lực HÔM NAY mà hồ sơ không còn vai được hưởng nào (cùng nghĩa trigger `prc_commission_rule_target_party`: vai đang mở VÀ đang bật).
    // Tình trạng nghiệp vụ hợp lệ (công ty lữ hành thôi hợp tác) cần người rà soát — mức warn VĨNH VIỄN, không bao giờ đỏ kể cả --strict.
    code: "R-PRC-5",
    what: "dòng mức hoa hồng (hoặc mức TA gắn riêng — ADR-0138) còn hiệu lực hôm nay theo hồ sơ mà hồ sơ đó không còn mở vai được hưởng hoa hồng nào",
    sql: `SELECT (SELECT count(*) FROM prc_commission_rule r WHERE r.target_party_id IS NOT NULL AND r.valid_from_date <= ${HOM_NAY_VN} AND ${CHUA_HET_HAN("r")} AND ${CHUA_HUY("r")}
       AND NOT EXISTS (SELECT 1 FROM v_pty_open_role o JOIN v_prc_beneficiary_role b ON b.role_type_code = o.role_type_code WHERE o.party_id = r.target_party_id))
      + (SELECT count(*) FROM prc_party_tier g WHERE g.valid_from_date <= ${HOM_NAY_VN} AND ${CHUA_HET_HAN("g")} AND ${CHUA_HUY("g")}
       AND NOT EXISTS (SELECT 1 FROM v_pty_open_role o JOIN v_prc_beneficiary_role b ON b.role_type_code = o.role_type_code WHERE o.party_id = g.party_id))`,
    level: "warn",
    note: "cảnh báo, không chặn phát hành (đặc tả sổ đại lý đợt 1 §9): hồ sơ này thôi vai được hưởng mà mức còn hiệu lực — Kế toán xem lại và đóng dòng mức / mức riêng nếu không còn hưởng",
  },
  {
    // R-PRC-6 (ADR-0117 lần 1, migration 0095): lưới THỨ HAI cho các trigger `pty_party_role_partner_label_conflict_*`, `adr0117_permission_partner_label_internal`, `prc_beneficiary_role_kind`.
    // Hai nhánh, đếm cộng: (i) hồ sơ ĐANG mang loại đối tác mà còn vai nội bộ đang mở (nhóm INTERNAL, hoặc vai cũ STAFF/SALES — tạm, như trigger) hoặc có tài khoản giữ quyền ngoài {PARTNER, DRIVER_PARTNER};
    // ADR-0155 Đ1.6: «mang loại đối tác» ở (i) gồm CẢ năm vai TRAVEL_AGENCY / GUIDE_FREELANCE / HOTEL_RECEPTION / TAXI_DRIVER / COLLABORATOR (cờ is_partner_label của chúng là 0, trigger CSDL không canh);
    // tập mã này được ghim bằng bài trong src/audit-invariants.test.ts với vaiMoChoHoSoKhongTaiKhoan của src/shared/roles.ts.
    // (ii) dòng danh sách được hưởng thuộc vai nhóm INTERNAL, hoặc nhóm OTHER mà không phải loại đối tác. Không lọc `active`: dòng tắt có thể bật lại bằng UPDATE mà trigger chỉ canh INSERT.
    code: "R-PRC-6",
    what: "hồ sơ mang loại đối tác (được hưởng hoa hồng) mà còn vai nội bộ đang mở hoặc có tài khoản giữ quyền nội bộ; hoặc danh sách vai được hưởng hoa hồng chứa vai nội bộ / vai nhóm OTHER không phải loại đối tác",
    sql: `SELECT (SELECT count(*) FROM (SELECT party_id FROM v_pty_party_partner_label
         UNION SELECT party_id FROM v_pty_open_role WHERE role_type_code IN ('TRAVEL_AGENCY', 'GUIDE_FREELANCE', 'HOTEL_RECEPTION', 'TAXI_DRIVER', 'COLLABORATOR')) l
         WHERE EXISTS (SELECT 1 FROM v_pty_open_role o WHERE o.party_id = l.party_id AND (o.role_group = 'INTERNAL' OR o.role_type_code IN ('STAFF', 'SALES')))
            OR EXISTS (SELECT 1 FROM staff s JOIN stf_permission p ON p.staff_id = s.id AND p.valid_to_at IS NULL AND p.permission_type_code NOT IN ('PARTNER', 'DRIVER_PARTNER')
                       WHERE s.party_id = l.party_id))
      + (SELECT count(*) FROM prc_beneficiary_role b JOIN v_pty_role_type t ON t.code = b.role_type_code
         WHERE t.role_group = 'INTERNAL' OR (t.role_group = 'OTHER' AND t.is_partner_label = 0))`,
    level: "fail",
    note: "ADR-0117 lần 1: gỡ vai nội bộ / quyền nội bộ khỏi hồ sơ mang loại đối tác, và xử lý dòng sai trong danh sách vai được hưởng hoa hồng (dòng lậu chỉ do SQL gõ tay; chủ duyệt cách dọn)",
  },
  {
    // R-PRC-7 (ADR-0148 Đ1, kế hoạch 2026-10-29 tiêu chí 3): mọi bản chụp AUTO (kể cả bản đã bị bản mới thay) trỏ một dòng mức CHƯA HUỶ có khoảng ngày CHỨA ngày chụp. Trigger
    // `ord_service_terms_rule_valid` chỉ kiểm lúc chèn bản chụp; «Đổi» / «Ngừng» trước bản 2.44 đóng được dòng mức qua ngày đã chụp (lỗ có sẵn từ 2.40), và «Sửa» hỏi «đã chụp chưa»
    // rồi mới huỷ bằng hai lệnh (pricing không đọc được orders trong cùng lô) — một bản chụp lọt vào giữa hai lệnh đó chỉ kiểm này bắt (kế hoạch Q7: «dựa vào bất biến»).
    code: "R-PRC-7",
    what: "bản chụp hoa hồng tự động trỏ dòng mức đã huỷ hoặc có khoảng ngày không chứa ngày chụp",
    sql: `SELECT count(*) FROM ord_service_terms t WHERE t.source = 'AUTO' AND t.commission_rule_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM prc_commission_rule r WHERE r.id = t.commission_rule_id AND ${CHUA_HUY("r")}
         AND r.valid_from_date <= t.captured_date AND (r.valid_to_date IS NULL OR r.valid_to_date >= t.captured_date))`,
    level: "fail",
    note: "ADR-0148 Đ1: dòng mức bị đóng / huỷ qua ngày một đơn đã chụp — trình chủ dự án, không tự sửa dữ liệu",
  },
  {
    // R-PRC-8 (ADR-0146 Đ1; kế hoạch 2026-10-30 R-8, T3): «luật còn hiệu lực chỉ trỏ loại đang bật». Trigger `prc_sales_block_role_ok` chặn lúc THÊM; tắt loại còn luật thì
    // route `/loai-doi-tac/:code/tat` trả 409 — trigger không biết «hôm nay» (dự án cấm date('now') trong mã), nên khe đua giữa kiểm và ghi chỉ kiểm này bắt. Vị từ
    // CHUA_HET_HAN giống R-PRC-2 (đếm cả luật SẮP áp dụng: tắt loại làm nó mất tác dụng lúc tới ngày); route 409 phải dùng CÙNG vị từ (sổ thi công T3).
    code: "R-PRC-8",
    what: "luật bán (không bán cho loại đối tác) chưa hết hạn trỏ loại đối tác không còn bật trong danh sách được hưởng",
    // Khoảng rỗng (`valid_to_date < valid_from_date` — «Kết thúc ngay» luật sắp áp dụng) coi như đã kết thúc (R-1, ruling điều phối 30/10) — cùng vế với route tắt loại.
    sql: `SELECT count(*) FROM prc_sales_block b WHERE ${CHUA_HET_HAN("b")} AND (b.valid_to_date IS NULL OR b.valid_to_date >= b.valid_from_date)
       AND b.role_type_code NOT IN (SELECT role_type_code FROM v_prc_beneficiary_role)`,
    level: "fail",
    note: "ADR-0146 Đ1: loại bị tắt khi còn luật bán — Đối tác loại đó để trống bên đặt là luật mất tác dụng; kết thúc luật hoặc bật lại loại (trình chủ dự án, không tự sửa dữ liệu)",
  },
  // ---- ADR-0250 (mọi đơn mới có một đối tác đứng tên; kế hoạch bản 3 Task 8). Ba mã mới, đã grep trước khi đặt: chưa dùng. ----
  {
    // R-ORD-BD1 (Đ4): đơn xác nhận TỪ mốc 'R-ORD-BD1' (0225 gieo lúc áp) mà dấu «đơn đối tác» khác 1 hoặc không có bên đặt. Trigger gác dấu và vế «bên đặt là đối tác» của câu
    // xác nhận (ORDER_CONFIRM) là đường chặn thứ nhất; kiểm này bắt đơn lọt qua (Worker hoàn tác về bản cũ, SQL tay). Đơn trước mốc là đơn «khách lẻ» kiểu cũ — hợp lệ.
    // Thiếu mốc thì tính một lỗi (khuôn R-ORD-T1: viết bằng `NOT EXISTS`, không `CASE … END)`).
    code: "R-ORD-BD1",
    what: "đơn xác nhận từ mốc phát hành ADR-0250 mà dấu «đơn đối tác» khác 1 hoặc không có bên đặt (mốc thiếu cũng tính lỗi)",
    // Không cần «confirmed_at IS NOT NULL»: julianday(NULL) so sánh ra NULL, không đếm (viết gọn — lệnh ghép sát trần, xem R-ORD-BD2).
    sql: `SELECT (SELECT count(*) FROM orders WHERE julianday(confirmed_at)>=julianday((SELECT cutoff_at FROM ord_audit_cutoff WHERE code='R-ORD-BD1'))
        AND (booker_party_id IS NULL OR booker_partner_snapshot IS NOT 1))
      + (SELECT NOT EXISTS (SELECT 1 FROM ord_audit_cutoff WHERE code='R-ORD-BD1'))`,
    level: "fail",
    note: "ADR-0250 Đ3, Đ4: đơn mới phải có đối tác — trình chủ dự án, không tự sửa dữ liệu; Worker không được hoàn tác về bản trước ADR-0250 sau khi đã áp migration 0225",
  },
  {
    // R-ORD-BD2 (ADR-0251 mục «Điều bạn cần biết», gộp bản 3 sau bản 4): hai dấu cùng chụp một sự thật lúc xác nhận — dấu «phí đưa đón do bên đặt trả» = 1 thì dấu «đơn đối tác»
    // phải = 1. Cả hai dấu ghi ở cùng câu xác nhận bằng MỘT vị từ (`VE_BEN_DAT_HUONG` = `benDatLaDoiTacSql`); «Đổi khách» chụp lại dấu đối tác nhưng chỉ nhận bên đặt là đối tác.
    // Lọt qua chỉ khi SQL tay, Worker hoàn tác, hoặc đơn xác nhận ở bản 3.87 mà vai bên đặt bị gỡ trước lúc áp 0225 (câu điền dấu đối tác đọc vai lúc áp).
    code: "R-ORD-BD2",
    what: "đơn có phí đưa đón, mang dấu «phí đưa đón do bên đặt trả» = 1 mà dấu «đơn đối tác» khác 1",
    // Chỉ đơn CÓ dòng phí > 0 (phán quyết B3-R23): B4-R10 cho đơn dấu 1 KHÔNG có phí đổi sang bên đặt không phải đối tác ở bản 3.87 — đơn đó không có tiền nào lệch.
    // Viết gọn có chủ đích: lệnh ghép mọi câu kiểm sát trần một đối số của Linux (bài «cách trần 131.072 byte»; nợ: chia CHECKS thành nhiều lượt gọi).
    sql: "SELECT count(*) FROM orders WHERE transfer_fee_on_booker=1 AND booker_partner_snapshot IS NOT 1 AND id IN (SELECT order_id FROM order_item WHERE line_kind='TRANSFER_FEE' AND line_total>0)",
    level: "fail",
    note: "ADR-0251 + ADR-0250 Đ4: phí đưa đón tính cho đối tác mà đơn không còn là đơn đối tác — trình chủ dự án, không tự sửa dữ liệu",
  },
  {
    // R-PTY-SDT1 (Đ6, thay mã R-PTY-7 của ADR-0098 Đ6 đã bị luật khác dùng): hai hồ sơ CÁ NHÂN đang dùng, chưa gộp, không ở Thùng rác, cùng số CHÍNH đang mở. Lô lưu đơn tra
    // trùng theo số trước khi tạo (ADR-0098 Đ1, Đ5) nhưng Danh bạ chưa chặn tạo trùng (Đ7 chưa làm) — cảnh báo để văn phòng gộp. Đếm theo SỐ.
    code: "R-PTY-SDT1",
    what: "số điện thoại chính đang mở thuộc từ hai hồ sơ cá nhân đang dùng (chưa gộp, không ở Thùng rác) trở lên",
    sql: `SELECT count(*) FROM (SELECT c.value_normalized FROM pty_contact_point c JOIN pty_party p ON p.id = c.party_id
        WHERE c.contact_kind_code = 'PHONE' AND c.is_primary = 1 AND c.valid_to_date IS NULL AND c.value_normalized IS NOT NULL
          AND p.party_kind = 'PERSON' AND p.active = 1 AND p.merged_into_id IS NULL AND p.id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)
        GROUP BY c.value_normalized HAVING count(DISTINCT p.id) > 1)`,
    level: "warn",
    note: "cảnh báo, không chặn phát hành (ADR-0098 Đ6, ADR-0250 Đ6): văn phòng xem lại và gộp hồ sơ trùng ở Danh bạ — lưu đơn với số này sẽ hỏi chọn một hồ sơ",
  },
  {
    // R-PRC-MM1 (Đ1): loại «Khách lẻ» (LD_MUA_MOI) phải có cấp gán hôm nay VÀ cấp đó có mức phạm vi «mọi dịch vụ» đang hiệu lực (0 % cũng là một mức). Thiếu thì đơn của người mua
    // mới kẹt ở bước «Đối tác đã trả đủ». CÙNG điều kiện với cờ `nhacNguoiMuaMoi` của `GET /api/pricing/muc-ta` (hai cách viết, một bài cho cả hai: loai-nguoi-mua-moi.test.ts + bài này).
    code: "R-PRC-MM1",
    what: "loại «Khách lẻ» (người mua mới) chưa được gán cấp hôm nay, hoặc cấp của nó không có mức hoa hồng phạm vi «mọi dịch vụ» đang hiệu lực",
    sql: `SELECT NOT EXISTS (SELECT 1 FROM prc_role_tier g JOIN prc_commission_rule r ON r.target_tier_code = g.tier_code AND r.scope = 'ALL' AND ${CHUA_HUY("r")}
        AND r.valid_from_date <= ${HOM_NAY_VN} AND ${CHUA_HET_HAN("r")}
      WHERE g.role_type_code = 'LD_MUA_MOI' AND ${CHUA_HUY("g")} AND g.valid_from_date <= ${HOM_NAY_VN} AND ${CHUA_HET_HAN("g")})`,
    level: "warn",
    note: "cảnh báo (ADR-0250 Đ1, mục Triển khai): Kế toán gán loại «Khách lẻ» vào một cấp ở màn Cấp độ đại lý và đặt mức «mọi dịch vụ» cho cấp đó, rồi mới tắt bảo trì",
  },
  {
    // R-ORD-T1 (đặc tả §9 sau kiểm độc lập N4): MỖI dòng dịch vụ của đơn đã xác nhận, xác nhận TỪ (mốc + 60 phút) trở đi, phải có ĐÚNG MỘT bản chụp hiện hành. Mốc = lúc áp migration
    // (bảng `ord_audit_cutoff`), KHÔNG suy từ bản chụp đầu — cách cũ tự tắt khi mã chụp không bao giờ chạy. 60 phút che quãng migration → deploy của runbook và lúc bản mới chưa lan tới
    // mọi nơi. Thiếu dòng mốc thì chính kiểm này báo 1 lỗi (không im lặng xanh; viết bằng `NOT EXISTS`, KHÔNG dùng `CASE … END)` — bộ tách câu của wrangler không đóng khối ở `END)` và nuốt mọi dấu `;` phía sau, xem bài «tách câu của wrangler»). Đếm theo DÒNG DỊCH VỤ. Hoàn tác Worker về bản cũ ⇒ đơn xác nhận lúc đó làm kiểm này đỏ tới đợt 2 (đúng tín hiệu).
    code: "R-ORD-T1",
    what: "dòng dịch vụ của đơn đã xác nhận sau ân hạn 60 phút kể từ mốc áp migration 0090 mà không có đúng một bản chụp thương mại hiện hành (mốc thiếu cũng tính lỗi)",
    sql: `SELECT (SELECT count(*) FROM order_service s JOIN orders o ON o.id = s.order_id
        WHERE o.status = 'confirmed' AND ${LUC_XAC_NHAN("o")} >= ${HET_AN_HA_T1} AND ${SO_BAN_CHUP_HIEN_HANH("s")} <> 1)
      + (SELECT NOT EXISTS (SELECT 1 FROM ord_audit_cutoff WHERE code = 'R-ORD-T1'))`,
    level: "fail",
    note: "đặc tả sổ đại lý đợt 1 §9, §13: đơn xác nhận bằng bản cũ sau ân hạn thiếu bản chụp — chờ chụp bù ở đợt 2; Worker không được hoàn tác về bản cũ sau khi đã áp migration",
  },
  {
    // R-ORD-T1w: phần còn lại của R-ORD-T1 — đơn đã xác nhận, CHƯA "Đã giao", xác nhận TRƯỚC (mốc + 60 phút) (đơn cũ, hoặc rơi vào quãng migration → deploy), có dòng dịch vụ chưa có bản chụp
    // nào: đợt 2 chụp bù. Mỗi dòng kết quả = một đơn (mã đơn). Cùng hằng ân hạn với R-ORD-T1.
    code: "R-ORD-T1w",
    what: "đơn đã xác nhận, chưa Đã giao, xác nhận trước hết ân hạn mốc 0090, còn dòng dịch vụ chưa có bản chụp thương mại (đơn cũ — đợt 2 chụp bù); liệt kê mã đơn",
    sql: `SELECT o.order_code FROM orders o
       WHERE o.status = 'confirmed' AND o.delivered_at IS NULL AND ${LUC_XAC_NHAN("o")} < ${HET_AN_HA_T1}
         AND EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id AND ${SO_BAN_CHUP_HIEN_HANH("s")} = 0)`,
    mode: "rows",
    level: "warn",
    note: "cảnh báo, không chặn phát hành (đặc tả sổ đại lý đợt 1 §9): đơn xác nhận trước khi có bảng mức — chờ chụp bù ở đợt 2",
  },
  {
    // R-ORD-T2: bản chụp là chỉ-thêm (trigger chặn sửa/xoá) và CHECK của 0090 đòi lý do ≥ 10 ký tự cho bản MANUAL, đúng một trong (tỷ lệ, đ/khách) cho hoa hồng SET. Kiểm này là lưới
    // cho dòng lọt qua CHECK (bảng dựng lại bằng SQL tay, migration sai). Xét MỌI bản (kể cả bản đã bị thay) — một bản sai là sai mãi.
    code: "R-ORD-T2",
    what: "bản chụp thương mại do tay ghi (MANUAL) mà lý do rỗng, hoặc hoa hồng đã có mức (SET) mà không có đúng một trong tỷ lệ và số đồng mỗi khách",
    sql: `SELECT count(*) FROM ord_service_terms t
       WHERE (t.source = 'MANUAL' AND (t.reason IS NULL OR length(trim(t.reason)) = 0))
          OR (t.commission_status = 'SET' AND (t.commission_rate_bp IS NULL) = (t.commission_per_pax IS NULL))`,
    level: "fail",
    note: "đặc tả sổ đại lý đợt 1 §9: bản chụp tay thiếu lý do, hoặc mức hoa hồng không rõ tỷ lệ hay đồng mỗi khách",
  },
  {
    // R-KY-1 (ADR-0080 điều 3): bốn bảng tiền có ngày phát sinh không nhận dòng ghi SAU lúc khoá tháng của ngày phát sinh. Trigger `*_period_closed` chặn lúc chèn; kiểm này bắt dòng lọt qua.
    // Chỉ so `created_at` > `closed_at` của ĐÚNG tháng của dòng; ghi trước khi khoá (hợp lệ) hay ghi đúng lúc khoá không tính.
    code: "R-KY-1",
    what: "không có lần thu, phiếu sổ, khoản hoàn ngoài hay chi phí xe nào thuộc tháng đã khoá sổ mà ghi SAU lúc khoá",
    sql: `SELECT ${["bil_payment_receipt", "bil_posting", "bil_outside_refund", "vc_trip_cost_line"].map(GHI_SAU_KHOA).join(" + ")}`,
    level: "fail",
    note: "đặc tả sổ đại lý đợt 1 §9, §8: tiền ghi vào tháng đã khoá — tháng đã khoá không mở lại, sửa bằng điều chỉnh ở tháng đang mở",
  },
  {
    // R-KY-2 (ADR-0080 điều 2): các tháng đã khoá liền nhau. Tháng `p` không phải tháng nhỏ nhất thì tháng liền trước `p` phải có trong bảng (trigger `ky_period_close_adjacent` chặn lúc chèn).
    // Trừ tháng bằng `strftime(..., '-1 month')` trên ngày mùng 1 — không trừ chuỗi (qua năm 2026-01 → 2025-12).
    code: "R-KY-2",
    what: "các tháng đã khoá sổ liền nhau, không có tháng hở ở giữa",
    sql: `SELECT count(*) FROM ky_period_close p WHERE p.period > (SELECT min(period) FROM ky_period_close)
       AND NOT EXISTS (SELECT 1 FROM ky_period_close q WHERE q.period = strftime('%Y-%m', p.period || '-01', '-1 month'))`,
    level: "fail",
    note: "đặc tả sổ đại lý đợt 1 §9: tháng đã khoá không liền nhau — chỉ có thể do SQL chạy tay; khôi phục theo runbook",
  },
  // ---- Kho vé điện tử (ADR-0153; kế hoạch Task 10) ----
  {
    code: "R-VDT-1",
    what: "mọi vé đang ALLOCATED có đúng một phân bổ đang mở",
    sql: `SELECT count(*) FROM vdt_ticket t WHERE t.status = 'ALLOCATED' AND (SELECT count(*) FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.released_at IS NULL) <> 1`,
    level: "fail",
    note: "vé ALLOCATED thiếu phân bổ mở (giữ chỗ hỏng giữa chừng) hoặc có hai phân bổ mở (chỉ mục duy nhất một phần bị gỡ) — chỉ có thể do SQL chạy tay hoặc chỉ mục bị sửa",
  },
  {
    code: "R-VDT-2",
    what: "mọi phân bổ đang mở trỏ tới vé đang ALLOCATED",
    sql: `SELECT count(*) FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE a.released_at IS NULL AND t.status <> 'ALLOCATED'`,
    level: "fail",
    note: "phân bổ mở nhưng vé đã AVAILABLE / VOID: vé có thể bị cấp cho chỗ khác trong khi chỗ cũ còn giữ — trả vé hỏng giữa chừng hoặc SQL chạy tay",
  },
  {
    code: "R-VDT-3",
    what: "vé đã lộ (revealed_at) không bao giờ ở trạng thái AVAILABLE",
    sql: `SELECT count(*) FROM vdt_ticket t WHERE t.status = 'AVAILABLE' AND EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.revealed_at IS NOT NULL)`,
    level: "fail",
    note: "vé đã đưa cho khách mà quay về kho thì có thể cấp lại cho người khác (vé có giá trị như tiền) — bất biến Đ1 mục 6 của ADR-0153",
  },
  {
    code: "R-VDT-4",
    what: "không có hai vé trùng số S/N (12 số cuối của chuỗi QR 36 chữ số), kể cả vé VOID không mang dấu rút vì vé đó có thể đã tới tay khách",
    sql: `SELECT count(*) FROM (SELECT substr(ticket_code, -12) FROM vdt_ticket WHERE withdrawn_at IS NULL AND length(ticket_code) = 36 AND ticket_code NOT GLOB '*[^0-9]*' GROUP BY 1 HAVING count(*) > 1)`,
    level: "fail",
    note: "chỉ mục duy nhất theo toàn chuỗi QR không bắt được ca nhà cung cấp phát lại chuỗi khác cho cùng S/N (ADR-0156 Đ1 mục 6): vé có thể đã bán trùng, kiểm tay từng vé — báo số nhóm, không in mã",
  },
  // R-VDT-6 (chủ quyết 2/11/2026): vé đã mở ảnh khi lô bị huỷ có thể đã tới tay khách nên không được có bản đang bán. Câu ghi và hai trigger ở `0132` đã giữ theo mã, băm và S/N; đây là lần kiểm lại trên dữ liệu thật.
  {
    code: "R-VDT-6",
    what: "không có vé đang bán trùng mã, tệp hoặc số S/N với vé đã mở ảnh khi lô bị huỷ",
    sql: `SELECT count(*) FROM vdt_ticket a JOIN vdt_ticket b ON b.id <> a.id AND b.withdrawn_at IS NULL WHERE a.opened_at IS NOT NULL AND (a.ticket_code = b.ticket_code OR a.content_hash = b.content_hash OR (length(a.ticket_code) = 36 AND length(b.ticket_code) = 36 AND a.ticket_code NOT GLOB '*[^0-9]*' AND b.ticket_code NOT GLOB '*[^0-9]*' AND substr(a.ticket_code, -12) = substr(b.ticket_code, -12)))`,
    level: "fail",
    note: "vé có thể đã bán trùng: rút vé đang bán khỏi kho hoặc kiểm tay từng vé, báo chủ",
  },
  // R-VDT-5 (ADR-0156 Đ2 mục 3; Hiến chương 5.16): như R-FBK-1 cho ảnh vé. Ảnh của lô đã huỷ lưu 3 ngày (`NGAY_LUU_ANH_LO_HUY`, chủ quyết 2/11) rồi việc định kỳ 15 phút xoá; 4 ngày mà còn nghĩa là kho đang hỏng. Mức warn: không chặn phát hành.
  {
    code: "R-VDT-5",
    what: "ảnh vé quá hạn lưu mà kho R2 chưa xoá (việc định kỳ tự chạy lại)",
    sql: `SELECT count(*) FROM vdt_ticket WHERE purged_at IS NOT NULL AND r2_deleted_at IS NULL AND purged_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days')`,
    level: "warn",
  },
  // R-VDT-7, R-VDT-8 (ADR-0175 Đ3 mục 1; migration 0155): lượt quét tính đã dùng chỉ có nghĩa trên vé Tour Đảo đã giao cho khách, và vé đã dùng không bao giờ về kho.
  {
    code: "R-VDT-7",
    what: "lượt quét DA_TINH chưa bỏ chỉ nằm trên vé lô TOUR_DAO đã lộ (có phân bổ revealed_at)",
    sql: `SELECT count(*) FROM vdt_scan s JOIN vdt_ticket t ON t.id = s.ticket_id JOIN vdt_batch b ON b.id = t.batch_id
       WHERE s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL
         AND (b.source <> 'TOUR_DAO' OR NOT EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.revealed_at IS NOT NULL))`,
    level: "fail",
    note: "vé đã tính dùng mà không phải vé Tour Đảo hoặc chưa từng giao cho khách: lượt quét ghi sai chỗ — chỉ có thể do SQL chạy tay hoặc luật quét bị sửa; không in mã vé",
  },
  {
    code: "R-VDT-8",
    what: "vé có lượt DA_TINH chưa bỏ không ở trạng thái AVAILABLE",
    sql: `SELECT count(*) FROM vdt_ticket t WHERE t.status = 'AVAILABLE' AND EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL)`,
    level: "fail",
    note: "vé đã dùng mà về kho thì có thể cấp lại cho khách khác — chỉ có thể do SQL chạy tay",
  },
  // R-VDT-9 (ADR-0175 §2.7): sổ vé Tour Đảo — mỗi vé của lô đã vào kho hoặc đã huỷ thuộc ĐÚNG MỘT trong năm ô (trong kho · đã cấp chưa mở · đã mở chưa dùng · đã dùng · đã huỷ), tức «đã tạo» = tổng năm ô.
  // Năm ô đếm riêng từng câu, «đã tạo» đếm riêng, nên vé rơi khỏi mọi ô (ALLOCATED không còn phân bổ mở, hoặc có hai phân bổ mở) làm hai vế lệch. Lô «đang soạn» (PENDING) chưa tính.
  {
    code: "R-VDT-9",
    what: "sổ vé Tour Đảo lệch: số vé đã tạo khác tổng năm ô (trong kho, đã cấp chưa mở, đã mở chưa dùng, đã dùng, đã huỷ)",
    sql: `WITH v AS (
        SELECT t.status AS status,
               (SELECT count(*) FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.released_at IS NULL) AS mo,
               (SELECT count(*) FROM vdt_allocation a WHERE a.ticket_id = t.id AND a.released_at IS NULL AND a.revealed_at IS NOT NULL) AS lo,
               EXISTS (SELECT 1 FROM vdt_scan s WHERE s.ticket_id = t.id AND s.ket_qua = 'DA_TINH' AND s.voided_at IS NULL) AS dung
        FROM vdt_ticket t JOIN vdt_batch b ON b.id = t.batch_id WHERE b.source = 'TOUR_DAO' AND b.status <> 'PENDING')
      SELECT abs((SELECT count(*) FROM v)
        - ((SELECT count(*) FROM v WHERE status = 'AVAILABLE')
         + (SELECT count(*) FROM v WHERE status = 'ALLOCATED' AND mo = 1 AND lo = 0)
         + (SELECT count(*) FROM v WHERE status = 'ALLOCATED' AND mo = 1 AND lo = 1 AND dung = 0)
         + (SELECT count(*) FROM v WHERE status = 'ALLOCATED' AND mo = 1 AND lo = 1 AND dung = 1)
         + (SELECT count(*) FROM v WHERE status = 'VOID')))`,
    level: "fail",
    note: "vé Tour Đảo không thuộc ô nào của sổ (thường là ALLOCATED thiếu hoặc thừa phân bổ mở — xem R-VDT-1) nên số đã tạo không khớp; chỉ có thể do SQL chạy tay hoặc giữ chỗ hỏng giữa chừng; không in mã vé",
  },
  // R-VDT-10 (báo cáo docs/superpowers/specs/2026-12-06-xoa-nhieu-don-no-3b-ket-qua.md): lô huỷ đơn / rút xác nhận nuốt lỗi soạn câu trả vé (`traVeKhiHuy` ở src/index.ts) thì đơn
  // đã chết còn giữ vé, vé không về kho cho đơn khác. Từ bản 3.72 đường cấp vé thay không giữ THÊM vé cho đơn đó; vé đã kẹt thì chỉ kiểm dữ liệu mới thấy. Mức warn: không chặn phát hành.
  {
    code: "R-VDT-10",
    what: "đơn đã huỷ hoặc đơn nháp còn giữ vé (phân bổ mở)",
    sql: `SELECT count(DISTINCT a.order_id) FROM vdt_allocation a JOIN orders o ON o.id = a.order_id WHERE a.released_at IS NULL AND o.status IN ('cancelled', 'draft')`,
    level: "warn",
    note: "vé giữ thừa không về kho cho đơn khác: báo người phụ trách kỹ thuật kiểm từng đơn (thường do lô huỷ / rút xác nhận nuốt lỗi soạn câu trả vé); báo số đơn, không in mã vé",
  },
  // R-CRD-1, R-CRD-2 (ADR-0168 Đ2 mục 1, 7; migration 0141): hình thức thanh toán và hạn trả đi cùng nhau. R-CRD-3 («hồ sơ nợ vượt hạn mức hiện hành», chỉ cảnh báo) KHÔNG làm bằng SQL:
  // số nợ tính bằng JS từ phải thu hiện hành (đặc tả «Điểm dễ sai») — màn «Hạn mức trả sau» hiện đang nợ và còn được dùng cho Kế toán xem; chờ chủ quyết cách làm (báo cáo Task 2).
  {
    code: "R-CRD-1",
    what: "đơn Trả sau đã xác nhận mà thiếu hạn trả",
    // ADR-0278 Đ2 mục 10.d: đơn «Trả sau theo duyệt» duyệt lúc còn chờ vé (dòng duyệt mang cờ) để trống hạn tới khi giữ đủ vé — không phải thiếu hạn. Cột của 0240.
    sql: `SELECT count(*) FROM orders WHERE payment_term = 'CREDIT' AND status = 'confirmed' AND credit_due_date IS NULL
      AND NOT (credit_due_at IS NULL AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = orders.id AND a.awaiting_tickets = 1))`,
    level: "fail",
  },
  {
    code: "R-CRD-2",
    what: "đơn Trả trước mà có hạn trả",
    sql: `SELECT count(*) FROM orders WHERE payment_term = 'PREPAID' AND credit_due_date IS NOT NULL`,
    level: "fail",
  },
  // R-CRD-4 (ADR-0172 Đ3 mục 2; migration 0143): đơn Trả sau đã xác nhận có ĐỦ hai mốc giờ, hết ân hạn không trước hạn trả; đơn Trả trước không có mốc giờ.
  {
    code: "R-CRD-4",
    what: "hai mốc giờ của đơn Trả sau sai cặp (thiếu mốc, hết ân hạn trước hạn trả, hoặc đơn Trả trước có mốc)",
    // ADR-0278 Đ2 mục 10.d: đơn duyệt lúc chờ vé được để trống CẢ HAI mốc (một mốc có, một mốc trống vẫn là sai cặp).
    sql: `SELECT count(*) FROM orders WHERE (payment_term = 'CREDIT' AND status = 'confirmed' AND (credit_due_at IS NULL OR credit_grace_until IS NULL OR credit_grace_until < credit_due_at)
        AND NOT (credit_due_at IS NULL AND credit_grace_until IS NULL AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = orders.id AND a.awaiting_tickets = 1)))
      OR (payment_term = 'PREPAID' AND (credit_due_at IS NOT NULL OR credit_grace_until IS NOT NULL))`,
    level: "fail",
  },
  // R-CRD-5 (ADR-0181 Đ2 (c)): lưới cuối cho «thôi làm đối tác thì hết hạn mức». Dòng hạn mức còn mở (valid_to_date IS NULL) trên hồ sơ KHÔNG còn vai được hưởng — CÙNG định nghĩa
  // trigger `bil_credit_limit_party_ok` (0141) và lớp đọc `HAN_MUC_TAI`: vai đang mở nhóm EXTERNAL, hoặc OTHER có nhãn đối tác. Đường gỡ vai ở Danh bạ / Tài khoản tự đóng; còn lọt
  // là đường gộp hồ sơ hoặc SQL chạy tay. Lớp đọc đã coi như «không có hạn mức» nên chỉ cảnh báo. Trả mã hồ sơ, không in số tiền.
  {
    code: "R-CRD-5",
    what: "hạn mức Trả sau còn mở trên hồ sơ không còn vai đối tác được hưởng",
    sql: `SELECT DISTINCT l.party_id FROM bil_credit_limit l
     WHERE l.valid_to_date IS NULL
       AND NOT EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_pty_role_type t ON t.code = r.role_type_code
                       WHERE r.party_id = l.party_id AND (t.role_group = 'EXTERNAL' OR (t.role_group = 'OTHER' AND t.is_partner_label = 1)))`,
    mode: "rows",
    level: "warn",
    note: "máy đã không cho dùng hạn mức này; đóng dòng hạn mức bằng route POST /api/tra-sau/han-muc/<hồ sơ>/ngung (giao diện không hiện hồ sơ hết vai trò) — chờ chủ quyết cách làm trên màn",
  },
  // R-CRD-6 (ADR-0230 Đ1 mục 3; migration 0187 phần A): loại Trả sau chụp CÙNG câu chụp hạn trả của lô xác nhận; đơn cũ đã qua nháp được điền 'LIMIT' lúc áp. Đơn Trả sau đã
  // qua nháp (không huỷ) mà còn NULL = lô xác nhận bỏ sót loại (màn nợ không biết tách «theo hạn mức» / «theo dịch vụ»). Cột của 0187: chạy SAU khi áp migration (thiếu ⇒ thoát 2).
  {
    code: "R-CRD-6",
    what: "đơn Trả sau đã xác nhận mà thiếu loại Trả sau (theo hạn mức / theo dịch vụ) và cũng không có dòng duyệt trả sau",
    // ADR-0273 Đ1 mục 6: đơn «Trả sau theo duyệt» KHÔNG có giá trị cột loại (cột để trống) — nhận ra bằng dòng duyệt, nên không tính là thiếu loại. Bảng của 0239: chạy SAU khi áp migration (thiếu ⇒ thoát 2).
    sql: `SELECT count(*) FROM orders WHERE payment_term = 'CREDIT' AND status NOT IN ('draft', 'cancelled') AND credit_basis IS NULL
      AND NOT EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = orders.id)`,
    level: "fail",
  },
  // R-CRD-8 (ADR-0273 Đ1 mục 4, 6, 10; migration 0239): dòng duyệt trả sau và đơn đi cùng nhau. Lô duyệt chèn dòng duyệt rồi đổi đơn sang Trả sau trong MỘT lô; trigger canh lúc chèn
  // và chiều đổi hình thức. Lưới này bắt dòng duyệt «mồ côi» (chèn tay, lô hỏng giữa chừng): đơn có dòng duyệt mà còn Thanh toán ngay, còn nháp, thiếu mốc hạn, hoặc mang loại
  // Trả sau khác (theo hạn mức / theo dịch vụ).
  {
    code: "R-CRD-8",
    what: "dòng duyệt trả sau của đơn không phải đơn Trả sau theo duyệt (đơn còn Thanh toán ngay, còn nháp, thiếu hạn trả, hoặc mang loại Trả sau khác)",
    // ADR-0278 Đ2 mục 10.d: dòng duyệt mang cờ chờ vé được để trống hạn (cả hai mốc), kể cả khi đơn đã huỷ trước lúc có vé.
    sql: `SELECT count(*) FROM ord_credit_approval a JOIN orders o ON o.id = a.order_id
      WHERE o.payment_term <> 'CREDIT' OR o.status = 'draft' OR o.credit_basis IS NOT NULL
        OR ((o.credit_due_at IS NULL OR o.credit_grace_until IS NULL) AND NOT (a.awaiting_tickets = 1 AND o.credit_due_at IS NULL AND o.credit_grace_until IS NULL))`,
    level: "fail",
  },
  // R-CRD-9 (ADR-0278 Đ2 mục 4, 6, 10.d; migration 0240): đơn duyệt lúc chờ vé, còn trống hạn, mà MỌI dịch vụ của đơn đã QUA ngày đi (trước hôm nay giờ VN — chắc chắn qua cả ngày đi của dịch vụ còn thiếu, không báo oan đơn có dịch vụ cũ đã đủ vé) ⇒ lượt Cron
  // «tính hạn trả khi đủ vé» (mỗi 15 phút, chụp hạn từ 00:00 ngày đi khi vẫn thiếu vé) đã không chạy hoặc hỏng. Lề một ngày để lượt quét chạy kịp. Không in tiền, không SĐT.
  {
    code: "R-CRD-9",
    what: "đơn trả sau duyệt lúc chờ vé đã qua ngày đi mà vẫn chưa có hạn trả (lượt tính hạn trả khi đủ vé không chạy)",
    sql: `SELECT count(*) FROM orders o JOIN ord_credit_approval a ON a.order_id = o.id
      WHERE a.awaiting_tickets = 1 AND o.payment_term = 'CREDIT' AND o.status = 'confirmed' AND o.delivered_at IS NULL AND o.credit_due_at IS NULL
        AND o.id NOT IN (SELECT order_id FROM v_ord_order_trash)
        AND EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id)
        AND NOT EXISTS (SELECT 1 FROM order_service s WHERE s.order_id = o.id AND (s.depart_date IS NULL OR s.depart_date >= ${HOM_NAY_VN}))`,
    level: "fail",
  },
  // R-CRD-7 (ADR-0230 Đ2; migration 0187 phần B): «Trả lúc check-in» chỉ đi với Thanh toán ngay. Trigger chặn lúc chèn dòng bật và ở câu xác nhận; nháp đổi hình thức sau khi chọn
  // (không qua máy chủ) là chỗ trigger không canh — lưới này bắt. Dòng hiệu lực = `valid_from_at` lớn nhất (view công bố `v_ord_tra_luc_checkin`).
  {
    code: "R-CRD-7",
    what: "đơn mang hình thức «Trả lúc check-in» mà không phải Thanh toán ngay",
    sql: `SELECT count(*) FROM orders o JOIN v_ord_tra_luc_checkin c ON c.order_id = o.id WHERE o.payment_term <> 'PREPAID'`,
    level: "fail",
  },
  // R-KT-1 (ADR-0178 Đ1 mục 3; migration 0144): «khoản thu giùm = 0». Đơn mang dấu Tắt (company_collects_snapshot = 0) chỉ có khoản khách trả còn hiệu lực do hồ sơ người lập thu.
  // CÙNG định nghĩa với trigger `bil_receipt_partner_channel` (CUSTOMER_PAYMENT, không phải dòng đảo; so NULL-safe với hồ sơ của người lập qua `v_stf_staff_label`); «còn hiệu lực» =
  // chưa có dòng đảo trỏ tới (khoản thay bằng «Thay lần thu» cũng đảo khoản cũ). Chỉ đọc. Trả mã đơn, không in số tiền hay người thu.
  {
    code: "R-KT-1",
    what: "đơn mang dấu Tắt (Khách của đối tác trả cho Công ty) có khoản khách trả còn hiệu lực với người thu khác hồ sơ người lập đơn",
    sql: `SELECT DISTINCT r.order_id FROM bil_payment_receipt r JOIN v_ord_kenh_thu k ON k.id = r.order_id
     WHERE k.company_collects_snapshot = 0 AND r.kind_code = 'CUSTOMER_PAYMENT' AND r.reverses_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
       AND (r.collector_party_id IS NULL OR r.collector_party_id IS NOT (SELECT s.party_id FROM v_stf_staff_label s WHERE s.id = k.staff_id))`,
    mode: "rows",
    level: "fail",
    note: "tiền khách của đối tác đã vào tay Công ty hoặc người khác dù công tắc đang Tắt (đường ghi tiền lọt cổng, hoặc SQL chạy tay): đối chiếu từng đơn nêu mã, đảo khoản và nhờ Kế toán ghi lại đúng người thu",
  },

  // ---- Phí đưa đón (ADR-0147 Đ2, ADR-0203 ĐB1; migration 0165). Trigger / CHECK là đường chặn thứ nhất; hai kiểm này là lưới thứ hai cho SQL chạy tay. ----
  {
    // R-PRC-PD-1: chữ ký điều kiện = các dòng con sắp theo key_code, nối «KEY=value» bằng «|» (cùng công thức chuKyDieuKien ở phi-don-rules.ts); lệch thì trigger chồng ngày canh sai khoá.
    code: "R-PRC-PD-1",
    what: "dòng mức phí đưa đón có chữ ký điều kiện (condition_sig) khác chữ ký tính lại từ các dòng điều kiện con",
    sql: `SELECT count(*) FROM prc_transfer_fee_rule r
      WHERE r.condition_sig IS NOT COALESCE((SELECT group_concat(key_code || '=' || value, '|') FROM (SELECT key_code, value FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id ORDER BY key_code)), '')`,
    level: "fail",
    note: "ADR-0203 ĐB1: chữ ký lệch dòng con (SQL chạy tay hoặc mã ghi sai) làm chặn trùng ngày không còn đúng — đóng dòng mức đó, thêm lại dòng đúng",
  },
  {
    // R-PRC-PD-2: dòng mức đúng luật khuôn: đúng một ZONE; PER_TRIP ⇔ có EXCLUSIVE; không vừa SERVICE vừa SERVICE_GROUP.
    code: "R-PRC-PD-2",
    what: "dòng mức phí đưa đón sai khuôn: không đúng một điều kiện khu vực, hoặc kiểu theo chuyến không đi cùng điều kiện xe riêng, hoặc vừa nêu dịch vụ vừa nêu nhóm dịch vụ",
    sql: `SELECT count(*) FROM prc_transfer_fee_rule r
      WHERE (SELECT count(*) FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id AND c.key_code = 'ZONE') <> 1
         OR (r.kind = 'PER_TRIP') <> EXISTS (SELECT 1 FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id AND c.key_code = 'EXCLUSIVE')
         OR (EXISTS (SELECT 1 FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id AND c.key_code = 'SERVICE')
             AND EXISTS (SELECT 1 FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id AND c.key_code = 'SERVICE_GROUP'))`,
    level: "fail",
    note: "ADR-0203 ĐB1: mỗi dòng mức có đúng một khu vực; theo chuyến ⇔ xe riêng; không vừa dịch vụ vừa nhóm — đóng dòng mức sai, thêm lại dòng đúng",
  },
  // R-PRC-PD-3 (khu vực đón thiếu mức chung) đã BỎ 2026-12-03: từ ADR-0218 phí trên đơn tính từ giá gốc Sheet, bảng mức theo khu vực không ảnh hưởng đơn. Dịch vụ thiếu giá gốc: màn Phí đưa đón liệt kê, cổng `transfer_fee_missing` giữ đơn. Không dùng lại mã này.

  // ---- Đăng ký đối tác (ADR-0206 … ADR-0208; migration 0170, 0171; đợt 1 Task 13). Trigger và câu tự canh của lô là đường chặn thứ nhất; năm kiểm này là lưới thứ hai cho
  // SQL chạy tay và đường ghi lọt cổng. Chỉ đọc; trả mã phiếu / khoá đếm, không in tên, email, số giấy tờ, khoá kho.
  {
    // R-DK-1 (ADR-0207 Đ5): phiếu ĐÃ DUYỆT ⇔ có tài khoản. Lô duyệt ghi status = 'DA_DUYET' và staff_id trong CÙNG một câu (cauDuyetPhieu); phiếu chưa duyệt / kết thúc không
    // duyệt không bao giờ mang tài khoản. Thêm: tài khoản trỏ tới phải có thật.
    code: "R-DK-1",
    what: "phiếu đăng ký «Đã duyệt» thiếu tài khoản (hoặc tài khoản không có thật), hay phiếu chưa duyệt lại mang tài khoản",
    sql: `SELECT r.id FROM dk_registration r
     WHERE (r.status = 'DA_DUYET' AND (r.staff_id IS NULL OR NOT EXISTS (SELECT 1 FROM staff s WHERE s.id = r.staff_id)))
        OR (r.status <> 'DA_DUYET' AND r.staff_id IS NOT NULL)`,
    mode: "rows",
    level: "fail",
    note: "ADR-0207 Đ5: lô duyệt hỏng giữa chừng hoặc SQL chạy tay — đối chiếu dk_event của phiếu nêu mã với nhật ký staff_created rồi sửa bằng lệnh có tên, không sửa tay cột trạng thái",
  },
  {
    // R-DK-2 (ADR-0208 Đ5, Đ7): phiếu đã kết thúc (ĐÃ DUYỆT, TỪ CHỐI, ĐÃ RÚT, HẾT HẠN) không còn tệp chờ «sống» (chưa quyết gỡ, chưa chuyển sang hồ sơ). Mọi lô kết thúc gỡ hết
    // trong CÙNG lô (cauChuyenTepCho + câu gỡ phần còn lại lúc duyệt; cauGoTepChoNeuTruocDoi lúc từ chối / rút / hết hạn).
    code: "R-DK-2",
    what: "phiếu đăng ký đã kết thúc còn tệp chờ chưa quyết gỡ và chưa chuyển sang hồ sơ",
    sql: `SELECT DISTINCT r.id FROM dk_registration r JOIN pty_registration_attachment a ON a.registration_id = r.id
     WHERE r.status IN ('DA_DUYET', 'TU_CHOI', 'DA_RUT', 'HET_HAN') AND a.purged_at IS NULL AND a.transferred_at IS NULL`,
    mode: "rows",
    level: "fail",
    note: "ADR-0208 Đ7: ảnh giấy tờ của phiếu đã kết thúc phải nhận quyết gỡ (tác nhân DON_PHIEU_DANG_KY rồi xoá khỏi kho HO_SO) — đối chiếu lịch sử phiếu nêu mã, tìm đường kết thúc lọt câu gỡ",
  },
  {
    // R-DK-3 (ADR-0208 Đ5): mỗi khoá kho HO_SO có ĐÚNG MỘT chủ. Khoá của tệp chờ chưa chuyển không được có dòng pty_attachment (hai nơi cùng giữ một tệp ⇒ gỡ ở nơi này xoá mất tệp
    // của nơi kia); tệp chờ đã chuyển phải có đúng một dòng pty_attachment cùng mã và cùng khoá (chuyển mà mất dòng hồ sơ ⇒ tệp mồ côi trong kho).
    code: "R-DK-3",
    what: "khoá kho của tệp chờ đăng ký đang ở hai nơi (tệp chờ chưa chuyển mà hồ sơ đã có), hoặc tệp đã chuyển không có đúng một dòng tệp của hồ sơ",
    sql: `SELECT a.id FROM pty_registration_attachment a
     WHERE (a.transferred_at IS NULL AND EXISTS (SELECT 1 FROM pty_attachment p WHERE p.storage_key = a.storage_key))
        OR (a.transferred_at IS NOT NULL AND (SELECT count(*) FROM pty_attachment p WHERE p.storage_key = a.storage_key AND p.id = a.id) <> 1)`,
    mode: "rows",
    level: "fail",
    note: "ADR-0208 Đ5: lô duyệt chèn dòng tệp của hồ sơ và đánh dấu đã chuyển trong CÙNG lô — lệch là lô hỏng giữa chừng hoặc SQL chạy tay; KHÔNG xoá kho trước khi đối chiếu",
  },
  {
    // R-DK-4 (ADR-0207 Đ4, Đ5; ADR-0185): tài khoản sinh từ phiếu là tài khoản ĐỐI TÁC của đúng hồ sơ phiếu. (a) staff.party_id = party_id của phiếu — luôn xét: không route nào đổi
    // staff.party_id, và gộp hồ sơ giữ hồ sơ có tài khoản làm hồ sơ chính (ADR-0068 điều 4). (b) CHỈ khi chưa kích hoạt (trạng thái đóng băng từ lúc duyệt): có ít nhất một quyền
    // bên ngoài còn mở (PARTNER / DRIVER_PARTNER — EXTERNAL_PERMISSIONS), không quyền nội bộ nào còn mở, và hồ sơ đang mang vai đối tác (nhóm bên ngoài hoặc nhãn đối tác)
    // hoặc — ADR-0213 Đ9, cùng vế với LC-1c tạo lại — có liên kết đang mở tới tổ chức mang vai đó (người chỉ làm việc cho tổ chức).
    // Sau kích hoạt, vòng đời tài khoản (thôi làm đối tác, đổi vai) thuộc các kiểm R-LC-* — không đếm trùng ở đây.
    code: "R-DK-4",
    what: "tài khoản sinh từ phiếu đăng ký không gắn đúng hồ sơ của phiếu, hoặc (chưa kích hoạt) không phải tài khoản đối tác thuần trên hồ sơ mang vai đối tác",
    sql: `SELECT r.id FROM dk_registration r JOIN staff s ON s.id = r.staff_id
     WHERE r.status = 'DA_DUYET'
       AND (s.party_id IS NOT r.party_id
         OR (r.activated_at IS NULL
             AND (NOT EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL AND p.permission_type_code IN ('PARTNER', 'DRIVER_PARTNER'))
               OR EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.valid_to_at IS NULL AND p.permission_type_code NOT IN ('PARTNER', 'DRIVER_PARTNER'))
               OR (NOT EXISTS (SELECT 1 FROM v_pty_open_role_group g WHERE g.party_id = s.party_id AND g.role_group = 'EXTERNAL')
                   AND NOT EXISTS (SELECT 1 FROM v_pty_party_partner_label l WHERE l.party_id = s.party_id)
                   AND NOT EXISTS (SELECT 1 FROM v_pty_org_link k JOIN v_pty_open_role r ON r.party_id = k.org_party_id JOIN v_pty_role_type t ON t.code = r.role_type_code
                                   WHERE k.person_party_id = s.party_id AND (t.role_group = 'EXTERNAL' OR (t.role_group = 'OTHER' AND t.is_partner_label = 1)))))))`,
    mode: "rows",
    level: "fail",
    note: "ADR-0207 Đ4: lô duyệt mở vai đối tác và quyền đối tác cho đúng hồ sơ trong CÙNG lô — lệch là lô hỏng hoặc SQL chạy tay; đối chiếu nhật ký staff_created của phiếu nêu mã",
  },
  {
    // R-DK-5 (ADR-0207 Đ5 ô 10, Đ7; ADR-0208 Đ6 — Task 9 M7 «phiếu đã duyệt không có mốc ẩn danh của phiếu»): phiếu ĐÃ DUYỆT không bao giờ mang `dk_registration.erased_at` (mốc này
    // CHỈ của phiếu kết thúc không duyệt — câu `registration_mark_erased`). Với phiếu đã duyệt, «đã ẩn danh» đọc ở dòng con: mọi bản khai có `erased_at` (lô duyệt ẩn danh trong CÙNG lô),
    // và khi đã kích hoạt thì mọi danh tính có `erased_at` (lô kích hoạt ẩn danh trong CÙNG lô). Phiếu đã duyệt chưa kích hoạt quá hạn + ân hạn do tác nhân ẩn danh theo giờ — không xét ở đây.
    code: "R-DK-5",
    what: "phiếu «Đã duyệt» mang mốc ẩn danh của phiếu, còn bản khai (kể cả phần tổ chức — ADR-0212 Đ7) chưa ẩn danh, hoặc đã kích hoạt mà danh tính chưa ẩn danh",
    sql: `SELECT r.id FROM dk_registration r
     WHERE r.status = 'DA_DUYET'
       AND (r.erased_at IS NOT NULL
         OR EXISTS (SELECT 1 FROM dk_submission s WHERE s.registration_id = r.id AND s.erased_at IS NULL)
         OR EXISTS (SELECT 1 FROM dk_submission_org o WHERE o.registration_id = r.id AND o.erased_at IS NULL)
         OR (r.activated_at IS NOT NULL AND EXISTS (SELECT 1 FROM dk_identity i WHERE i.registration_id = r.id AND i.erased_at IS NULL)))`,
    mode: "rows",
    level: "fail",
    note: "ADR-0208 Đ6: dữ liệu cá nhân của bản khai phải ẩn danh ngay lúc duyệt, email danh tính ngay lúc kích hoạt — đối chiếu lô duyệt / kích hoạt của phiếu nêu mã",
  },
  {
    // R-DK-8 (ADR-0208 Đ6, ADR-0212 Đ7; đợt 2 Task 7): phiếu kết thúc KHÔNG duyệt đã nhận mốc «đã ẩn danh» (câu `registration_mark_erased` của tác nhân) thì mọi bản khai VÀ mọi phần tổ chức
    // của nó đã ẩn danh — cùng lô của tác nhân (`submission_erase_on_approve`, `submission_org_erase` chuỗi trong câu vào mốc đó).
    code: "R-DK-8",
    what: "phiếu kết thúc không duyệt đã có mốc ẩn danh mà còn bản khai hoặc phần tổ chức chưa ẩn danh",
    sql: `SELECT r.id FROM dk_registration r
     WHERE r.status IN ('TU_CHOI', 'DA_RUT', 'HET_HAN') AND r.erased_at IS NOT NULL
       AND (EXISTS (SELECT 1 FROM dk_submission s WHERE s.registration_id = r.id AND s.erased_at IS NULL)
         OR EXISTS (SELECT 1 FROM dk_submission_org o WHERE o.registration_id = r.id AND o.erased_at IS NULL))`,
    mode: "rows",
    level: "fail",
    note: "ADR-0212 Đ7: phần tổ chức ẩn danh cùng lúc, cùng hạn với phần cá nhân — đối chiếu lượt tác nhân DON_PHIEU_DANG_KY của phiếu nêu mã",
  },
  {
    // R-DK-6 (ADR-0212 Đ1 mục 5 b): MỘT nguồn bật / tắt của loại đối tác. Chỉ xét dòng MANG CỜ loại đối tác (`is_partner_label = 1`; vai có mã như Tài xế đối tác không có dòng được hưởng nên
    // không xét): `pty_role_type.active` và `prc_beneficiary_role.active` cùng mã phải trùng (ADR-0117 Đ1 đặt cả hai trong một lô). Thiếu dòng được hưởng cũng là lệch.
    code: "R-DK-6",
    what: "loại đối tác mang cờ mà cờ bật / tắt ở pty_role_type lệch với danh sách được hưởng hoa hồng (prc_beneficiary_role)",
    sql: `SELECT t.code FROM pty_role_type t LEFT JOIN prc_beneficiary_role b ON b.role_type_code = t.code
     WHERE t.is_partner_label = 1 AND t.purged_at IS NULL AND (b.role_type_code IS NULL OR b.active <> t.active)`, // trừ vai đã xoá hẳn (ADR-0291)
    mode: "rows",
    level: "fail",
    note: "ADR-0212 Đ1: danh sách vai đăng ký đọc pty_role_type, hoa hồng đọc prc_beneficiary_role — lệch nghĩa là loại hiện ở nơi này mà tắt ở nơi kia; đối chiếu lô thêm / tắt loại ở trang Hoa hồng",
  },
  {
    // R-DK-7 (ADR-0212 Đ1 mục 5 c): dòng chính sách đăng ký HIỆN HÀNH (mốc mới nhất không ở tương lai) không được mở một mã vai không còn trong `pty_role_type`. Tách `open_role_codes` (cách nhau dấu phẩy) bằng CTE đệ quy.
    code: "R-DK-7",
    what: "chính sách đăng ký hiện hành mở một mã vai không có trong pty_role_type",
    sql: `WITH RECURSIVE cur(csv) AS (
         SELECT open_role_codes || ',' FROM dk_policy
          WHERE valid_from_at = (SELECT max(valid_from_at) FROM dk_policy WHERE valid_from_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))),
       tach(ma, con) AS (
         SELECT trim(substr(csv, 1, instr(csv, ',') - 1)), substr(csv, instr(csv, ',') + 1) FROM cur
         UNION ALL
         SELECT trim(substr(con, 1, instr(con, ',') - 1)), substr(con, instr(con, ',') + 1) FROM tach WHERE con <> '')
       SELECT ma FROM tach WHERE ma <> '' AND ma NOT IN (SELECT code FROM pty_role_type)`,
    mode: "rows",
    level: "fail",
    note: "ADR-0212 Đ1: lệnh đổi chính sách chỉ nhận mã có trong danh sách vai; mã lạ là SQL chạy tay hoặc loại bị xoá cứng khỏi pty_role_type",
  },
  {
    // R-DK-9 (ADR-0257 Đ5.5; Task 4 của kế hoạch 2026-12-10): không đơn nào THÀNH trả sau hoặc mang «Trả lúc check-in» (dòng hiệu lực bật của ord_checkin_payment) vào lúc bên đặt đang chờ
    // hậu kiểm. Mốc đơn thành như vậy = max(lúc xác nhận, lần đổi bên đặt cuối ghi ở nhật ký `booker_changed`) — KHÔNG so lúc lập. Vi phạm khi bên đặt hiện hành còn dấu tới nay (dòng SET
    // chưa có CLEAR: mọi đơn như vậy đứng tên nó đều sai, kể cả dời sang bằng gộp hồ sơ), hoặc mốc rơi vào [SET, CLEAR). Giới hạn: gộp hồ sơ không ghi nhật ký theo đơn — đơn dời sang
    // bằng gộp VÀO lúc đang chờ rồi sau đó «Đạt» thì không thấy (cổng gộp chặn hồ sơ còn dấu chưa kết luận, và «Đạt» là kết luận cuối nên ca này chỉ có khi lách cổng).
    code: "R-DK-9",
    what: "đơn thành trả sau hoặc mang «Trả lúc check-in» vào lúc bên đặt đang chờ hậu kiểm",
    sql: `WITH moc AS (
         SELECT o.id, o.booker_party_id AS ben,
                max(o.confirmed_at, COALESCE((SELECT max(a.created_at) FROM audit_log a WHERE a.order_id = o.id AND a.action = 'booker_changed'), o.confirmed_at)) AS m
         FROM orders o
         WHERE o.confirmed_at IS NOT NULL AND o.booker_party_id IS NOT NULL
           AND (o.payment_term = 'CREDIT' OR (SELECT k.enabled FROM ord_checkin_payment k WHERE k.order_id = o.id ORDER BY k.valid_from_at DESC LIMIT 1) IS 1))
     SELECT moc.id FROM moc
       JOIN pty_post_review_mark s ON s.kind = 'SET' AND s.party_id = moc.ben
       LEFT JOIN pty_post_review_mark c ON c.kind = 'CLEAR' AND c.clears_id = s.id
      WHERE c.id IS NULL OR (moc.m >= s.created_at AND moc.m < c.created_at)`,
    mode: "rows",
    level: "fail",
    note: "ADR-0257 Đ5.2–Đ5.4: cổng máy chủ (quyetTraSau, checkinTheoBenDat) và trigger orders_cho_hau_kiem_* chặn — vi phạm là SQL chạy tay hoặc trigger bị gỡ; đối chiếu nhật ký confirmed / booker_changed của đơn nêu mã",
  },
  {
    // R-DK-XOA-1 (ADR-0264 Đ2 mục 7; migration 0234): mỗi phiếu đăng ký tối đa MỘT dòng xoá đang mở. Chỉ mục duy nhất một phần dk_registration_trash_open_uq chặn lúc ghi; kiểm này là lưới
    // cho chỉ mục bị gỡ hay dữ liệu khôi phục từ bản sao.
    code: "R-DK-XOA-1",
    what: "phiếu đăng ký có hơn một dòng «đã xoá» đang mở",
    sql: `SELECT t.registration_id FROM dk_registration_trash t WHERE t.restored_at IS NULL GROUP BY t.registration_id HAVING count(*) > 1`,
    mode: "rows",
    level: "fail",
    note: "ADR-0264 Đ2 mục 7: chỉ mục một phần bị gỡ hoặc SQL chạy tay — giữ dòng mở sớm nhất, đóng các dòng còn lại bằng lệnh Khôi phục có lý do; không sửa tay cột.",
  },
  {
    // R-DK-XOA-2 (ADR-0264 Đ2 mục 4, 6): phiếu ĐÃ DUYỆT chưa đặt PIN đang ở Thùng rác thì tài khoản nó sinh ra cũng ở Thùng rác (lô ghép xoá cả hai; lệnh Khôi phục tài khoản riêng từ chối
    // tài khoản của phiếu đã xoá — `khoi_phuc_qua_phieu`). Chỉ mã phiếu.
    code: "R-DK-XOA-2",
    what: "phiếu đăng ký đã xoá có tài khoản chưa kích hoạt mà tài khoản không ở Thùng rác",
    sql: `SELECT r.id FROM dk_registration r
     WHERE r.id IN (SELECT x.registration_id FROM v_dk_registration_trash x)
       AND r.status = 'DA_DUYET' AND r.activated_at IS NULL AND r.staff_id IS NOT NULL
       AND r.staff_id NOT IN (SELECT y.staff_id FROM v_stf_staff_trash y)`,
    mode: "rows",
    level: "fail",
    note: "ADR-0264 Đ2: SQL chạy tay hoặc lô ghép hỏng — xoá tài khoản bằng lệnh Xoá tài khoản (cùng lý do) hoặc Khôi phục phiếu; không sửa tay bảng.",
  },
  // R-TIEN-1 (Hiến chương 5.1; migration 0202): mọi cột TIỀN ĐỒNG chỉ chứa số nguyên, hoặc rỗng ở cột cho rỗng. Từ 0202 cơ sở dữ liệu tự chặn lúc ghi; các câu này soi dữ liệu
  // CÓ TỪ TRƯỚC và mọi đường đi vòng (gỡ trigger, khôi phục từ bản sao). Mỗi bảng MỘT câu để dòng báo đỏ nêu luôn tên bảng và cột. Danh sách cột lấy từ scripts/cot-tien.mjs,
  // một nguồn với bài src/tien-la-so-nguyen.test.ts (ca đỏ và ca xanh của TỪNG bảng nằm ở bài đó). Không ghép bằng UNION: D1 giới hạn số vế của SELECT ghép.
  ...cotTienTheoBang().map(({ bang, cot }) => ({
    code: "R-TIEN-1",
    what: `tiền là số nguyên đồng: ${bang} (${cot.join(", ")})`,
    sql: `SELECT count(*) FROM ${bang} WHERE ${cot.map((c) => `typeof(${c}) NOT IN ('integer', 'null')`).join(" OR ")}`,
    level: "fail",
  })),
];

/**
 * Bất biến CÓ TÊN nhưng KHÔNG phải câu kiểm (in ra để người đọc biết, KHÔNG in "đạt"): R-BIL-7 (đúng một hồ sơ công ty chủ) chính là R-PTY-1 ở trên — không kiểm
 * trùng. (R-BIL-2, R-BIL-5 từng ở đây với chữ «chưa áp dụng»; sổ đại lý đợt 2 Task 10 bật chúng thành câu kiểm thật — đảo bài có chủ đích.)
 * @type {{ code: string, text: string }[]}
 */
export const GHI_CHU = [
  { code: "R-BIL-7", text: "đúng một hồ sơ công ty chủ — dùng lại R-PTY-1 (không kiểm trùng)" },
];

/**
 * Số vi phạm của MỘT kiểm từ dòng kết quả câu SQL của nó — MỘT hàm cho scripts/audit-invariants.mjs (trên D1) và bài kiểm (trên node:sqlite), để hai nơi không đếm khác
 * nhau: có `dem` ⇒ hàm đó; mode 'rows' ⇒ số dòng; còn lại ⇒ giá trị cột đầu của dòng đầu (câu `count(*)`).
 * @param {{ mode?: 'rows', dem?: (rows: object[]) => number }} check
 * @param {object[]} rows
 */
export function demViPham(check, rows) {
  if (typeof check.dem === "function") return check.dem(rows);
  if (check.mode === "rows") return rows.length;
  return Number(Object.values(rows[0] ?? { n: 0 })[0]);
}
