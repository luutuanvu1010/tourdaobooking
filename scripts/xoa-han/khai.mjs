// KHAI «XOÁ HẲN» TỪNG LOẠI (ADR-0291) — NGUỒN DUY NHẤT. `scripts/xoa-han/sinh.mjs` dựng từ đây: tệp SQL của từng module (`src/modules/<m>/xoa-han-loai-repo.ts`) và điều kiện nhường vé của
// trigger trong migration `*_xoa_han_moi_loai.sql`. Bài `src/xoa-han-loai-khai.test.ts` lấy MỌI cột trỏ tới một loại từ lược đồ thật: cột chưa phân loại ở đây thì `npm test` đỏ.
//
// Mỗi loại:  goc/khoa = bảng gốc và cột mã (dòng ở lại, ghi rỗng);  dau/cotDau = bảng dấu «đã xoá» và cột mã của nó;  rong = câu SET ghi rỗng (?1 = giờ, ?2 = người bấm);
//   rieng = [module, bảng, điều kiện, tuỳ chọn] dòng THUỘC RIÊNG bản ghi, thứ tự xoá con trước cha;  chan = [module, khoá câu, điều kiện đếm] còn dòng thì TỪ CHỐI;
//   boTro = [module, bảng, cột, điều kiện] dòng của bản ghi KHÁC trỏ tới dòng sắp mất: chỉ bỏ con trỏ;  giu = cột chủ ý để lại, kèm lý do.
// `{x}` trong điều kiện = `= ?1` (đếm) hoặc `IN (<mã đang có vé>)` (xoá, trigger).

const MAC_DINH = "(SELECT d.code FROM loc_destination d WHERE d.is_default = 1)";
const MAC_DINH_V = "(SELECT d.code FROM v_loc_destination d WHERE d.is_default = 1)";
const CONG_TY = "(SELECT min(o.party_id) FROM v_pty_owner_company o)";
const DAU_VET = "created_at = ?1, created_by = NULL, updated_at = ?1, updated_by = ?2";
const muc = (dk) => `rule_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND ${dk})`;
/** Mức hoa hồng đi theo một bản ghi khác (dịch vụ, nhóm, cấp, vai trò, đối tác): bảng con, dấu «đã xoá», rồi chính mức. */
const MUC_THEO = (dk) => [
  ["pricing", "prc_commission_rule_pax", muc(dk)],
  ["pricing", "prc_commission_rule_trash", muc(dk)],
  ["pricing", "prc_commission_rule", `purged_at IS NULL AND ${dk}`],
];
const boTroMuc = (dk) => ["pricing", "prc_commission_rule", "replaces_id", `replaces_id IN (SELECT id FROM prc_commission_rule WHERE purged_at IS NULL AND ${dk})`];
const phi = (khoa) => `rule_id IN (SELECT id FROM prc_transfer_fee_rule WHERE valid_to_date IS NULL) AND key_code = '${khoa}' AND value {x}`;
const XOA_SO = (cot) => `CASE WHEN ${cot} IS NULL THEN NULL ELSE 'XOA' || upper(replace(id, '-', '')) END`;

/** Tài khoản của người bị xoá hẳn: đếm theo hồ sơ; xoá qua view `v_stf_purge_account` (tài khoản của hồ sơ đang có vé) để module không cần cạnh tới audit. */
const CUA_NGUOI = "staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id {x})";
const TK = (mod, bang) => [mod, bang, CUA_NGUOI, { xoaDk: "staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a)" }];

export const KHAI = {
  dich_vu: {
    module: "catalog", goc: "catalog_item", khoa: "code", dau: "ctl_service_trash", cotDau: "catalog_code",
    rong: "name = '', unit = '', price_adult = 0, price_child = NULL, price_senior = NULL, price_infant = NULL, note_child = NULL, note_senior = NULL, note_infant = NULL, sheet_row = NULL, first_seen_at = ?1, updated_at = ?1",
    // Dòng ghi đè «ngừng bán» ở lại với giá ghi đè bỏ rỗng: lớp chặn bán thứ hai sau dấu «đã xoá» (bất biến R-CTL-XOA-1).
    rongKem: [["catalog_override", "code", "hidden = 1, prices_json = NULL, base_json = NULL"]],
    giu: { "catalog_override.code": "ghi rỗng cùng dòng gốc, giữ cờ ngừng bán" },
    rieng: [
      ["billing", "bil_service_credit_rule", "target_kind = 'SERVICE' AND target_code {x}"],
      ["orders", "ord_checkin_service_rule", "target_kind = 'SERVICE' AND target_code {x}"],
      ...MUC_THEO("catalog_code {x}"),
      ["pricing", "prc_supply_term", "catalog_code {x}"],
      ["pricing", "prc_sales_block", "catalog_code {x}"],
      ["catalog", "ctl_price_policy_line", "catalog_code {x}"],
      ["catalog", "ctl_seasonal_price", "catalog_code {x}"],
      ["catalog", "ctl_sales_pause", "catalog_code {x}"],
      ["catalog", "ctl_service_transfer_price", "catalog_code {x}"],
      ["catalog", "ctl_service_transfer_rule", "service_code {x}"],
      ["catalog", "ctl_attribute_assignment", "service_code {x}"],
      ["catalog", "ctl_service_group", "service_code {x}"],
      ["catalog", "ctl_service_ticket_flag", "scope = 'SERVICE' AND code {x}"],
      ["catalog", "ctl_service_ticket_source", "code {x}"],
      ["catalog", "ctl_service_detail", "code {x}"], // tệp ảnh ở lại kho: ADR-0201 Đ3 mục 2 cấm catalog xoá đối tượng kho
      ["catalog", "ctl_service_support_phone", "code {x}"],
    ],
    boTro: [boTroMuc("catalog_code {x}")],
    chan: [
      ["orders", "order_service", "don", "catalog_code {x}", "order_id"],
      ["orders", "order_item", "don", "catalog_code {x}", "order_id"],
      ["ve-dien-tu", "vdt_batch", "lo_ve", "catalog_code {x}"],
      ["pricing", "prc_transfer_fee_program_scope", "chuong_trinh_phi", "catalog_code {x}"],
      ["pricing", "prc_transfer_fee_condition", "phi_dua_don", phi("SERVICE")],
    ],
  },
  nhom_dich_vu: {
    module: "catalog", goc: "ctl_group", khoa: "code", dau: "ctl_group_trash", cotDau: "group_code",
    rong: `name = '—', sort_order = 0, active = 0, transfer_enabled = 0, is_vehicle_rental = 0, destination_code = ${MAC_DINH_V}, ${DAU_VET}`,
    rieng: [
      ["billing", "bil_service_credit_rule", "target_kind = 'GROUP' AND target_code {x}"],
      ["orders", "ord_checkin_service_rule", "target_kind = 'GROUP' AND target_code {x}"],
      ...MUC_THEO("group_code {x}"),
      ["pricing", "prc_supply_term", "group_code {x}"],
      ["pricing", "prc_sales_block", "group_code {x}"],
      ["catalog", "ctl_price_policy_line", "policy_id IN (SELECT id FROM ctl_price_policy WHERE group_code {x})"],
      ["catalog", "ctl_price_policy", "group_code {x}"],
      ["catalog", "ctl_seasonal_price", "group_code {x}"],
      ["catalog", "ctl_sales_pause", "group_code {x}"],
      ["catalog", "ctl_attribute_assignment", "group_code {x}"],
      ["catalog", "ctl_group_ticket_source", "group_code {x}"],
      ["catalog", "ctl_service_ticket_flag", "scope = 'GROUP' AND code {x}"],
    ],
    boTro: [boTroMuc("group_code {x}")],
    // Mọi đơn dùng giá, mức, điều khoản của nhóm đều có dịch vụ đang hoặc từng thuộc nhóm ⇒ dòng `ctl_service_group` chặn trước.
    chan: [
      ["catalog", "ctl_service_group", "dich_vu_thuoc_nhom", "group_code {x}", "service_code"],
      ["pricing", "prc_transfer_fee_condition", "phi_dua_don", phi("SERVICE_GROUP")],
    ],
    giu: { "ord_cancel_reason.group_code": "nhóm LÝ DO HUỶ, không phải nhóm dịch vụ" },
  },
  dac_diem: {
    module: "catalog", goc: "ctl_attribute", khoa: "code", dau: "ctl_attribute_trash", cotDau: "attribute_code",
    rong: `name = '—', sort_order = 0, active = 0, ${DAU_VET}`,
    rieng: [
      ["pricing", "prc_sales_block", "attribute_code {x}"],
      ["catalog", "ctl_attribute_value", "attribute_code {x}"],
    ],
    chan: [["catalog", "ctl_attribute_assignment", "mang_dac_diem", "attribute_code {x}"]], // lịch sử đặc điểm của dịch vụ, nhóm còn sống
  },
  muc: {
    module: "pricing", goc: "prc_commission_rule", khoa: "id", dau: "prc_commission_rule_trash", cotDau: "rule_id",
    // CHECK đòi đúng một đối tượng: công ty chủ làm giá trị giữ chỗ (không mang thông tin; dòng luôn ở «đã xoá» nên không đường tính nào đọc).
    rong: `target_party_id = ${CONG_TY}, target_role_code = NULL, target_tier_code = NULL, scope = 'ALL', catalog_code = NULL, group_code = NULL, kind = 'RATE', rate_bp = 0, per_pax_amount = NULL, valid_from_date = '1970-01-01', valid_to_date = '1970-01-01', note = NULL, voided_at = ?1, voided_by = NULL, replaces_id = NULL, change_reason = NULL, ${DAU_VET}`,
    rieng: [["pricing", "prc_commission_rule_pax", "rule_id {x}"]],
    boTro: [["pricing", "prc_commission_rule", "replaces_id", "replaces_id {x}"]],
    chan: [["orders", "ord_service_terms", "don", "commission_rule_id {x}", "order_id"]],
    giu: { "order_item.fee_rule_id": "mức PHÍ ĐƯA ĐÓN, không phải mức hoa hồng", "order_item.seasonal_rule_id": "giá mùa vụ, không phải mức hoa hồng" },
  },
  cap: {
    module: "pricing", goc: "prc_rate_tier", khoa: "code", dau: "prc_rate_tier_trash", cotDau: "tier_code",
    rong: `name = '—', name_key = 'xoa-han-' || lower(code), active = 0, note = NULL, ${DAU_VET}`,
    rieng: [
      ["billing", "bil_credit_tier_default", "tier_code {x}"],
      ...MUC_THEO("target_tier_code {x}"),
      ["pricing", "prc_transfer_fee_tier_discount", "tier_code {x}"],
    ],
    boTro: [
      boTroMuc("target_tier_code {x}"),
    ],
    chan: [
      // Lịch sử gán cấp là lịch sử của vai và của đối tác còn sống, kể cả dòng đã đóng ⇒ từ chối, không xoá theo.
      ["pricing", "prc_role_tier", "gan_cap", "tier_code {x}"],
      ["pricing", "prc_party_tier", "gan_cap", "tier_code {x}"],
      ["pricing", "prc_signup_tier_policy", "gan_cap", "tier_code {x}"],
      ["orders", "order_item", "don", "fee_tier_code {x}", "order_id"],
      ["orders", "ord_service_terms", "don", "commission_rule_id IN (SELECT r.id FROM v_prc_commission_rule r WHERE r.target_tier_code {x})", "order_id"],
      ["pricing", "prc_transfer_fee_condition", "phi_dua_don", phi("TIER")],
    ],
  },
  loai_doi_tac: {
    module: "parties", goc: "pty_role_type", khoa: "code", dau: "pty_role_type_trash", cotDau: "role_type_code",
    rong: `name = '—', sort_order = 0, active = 0, note = NULL, ${DAU_VET}`,
    rieng: [
      ...MUC_THEO("target_role_code {x}"),
      ["pricing", "prc_role_tier", "role_type_code {x}"],
      ["pricing", "prc_sales_block", "role_type_code {x}"],
      ["pricing", "prc_signup_tier_policy", "role_type_code {x}"],
      ["pricing", "prc_beneficiary_role", "role_type_code {x}"],
      ["dang-ky", "dk_role_slot", "role_code {x}"],
    ],
    boTro: [boTroMuc("target_role_code {x}")],
    chan: [
      ["parties", "pty_party_role", "ho_so_mang_vai", "role_type_code {x}", "party_id"],
      ["dispatch", "dsp_assignment", "phan_cong", "role_type_code {x}"],
      ["dang-ky", "dk_registration", "phieu_dang_ky", "purged_at IS NULL AND (role_code {x} OR org_role_code {x})"],
      ["dang-ky", "dk_policy", "chinh_sach_dang_ky", "id = (SELECT p.id FROM dk_policy p ORDER BY p.valid_from_at DESC, p.rowid DESC LIMIT 1) AND instr(',' || open_role_codes || ',', ',' || ?1 || ',') > 0"],
      ["orders", "ord_service_terms", "don", "commission_rule_id IN (SELECT r.id FROM v_prc_commission_rule r WHERE r.target_role_code {x})", "order_id"],
    ],
  },
  ho_so: {
    module: "parties", goc: "pty_party", khoa: "id", dau: "pty_party_trash", cotDau: "party_id",
    rong: `display_name = CASE party_kind WHEN 'PERSON' THEN 'Người dùng đã xoá' ELSE '—' END, active = 0, merged_into_id = NULL, merged_at = NULL, ${DAU_VET}`,
    // Hai bảng một–một với hồ sơ: ghi rỗng, không xoá (giấy tờ đã xoá hẳn trước đó còn trỏ tới chúng; bất biến R-N1-2 đòi có dòng).
    rongKem: [
      ["pty_person", "party_id", "family_name = NULL, middle_name = NULL, given_name = 'Người dùng đã xoá', gender = NULL, birth_date = NULL"],
      ["pty_organization", "party_id", "legal_name = NULL, tax_code = NULL, address = NULL, invoice_email = NULL"],
    ],
    // Tài khoản của người đó (đã ngưng, đã ở «Dữ liệu đã xoá»): ghi rỗng cùng lô, giữ mã để nhật ký còn chỗ trỏ; không mở lại được.
    rongNgoai: [["staff", "staff", "party_id", "purged_at = ?1, phone = 'xoa-han-' || id, pin_hash = '', active = 0, last_login_at = NULL, mfa_grace_until = NULL, mfa_enroll_until = NULL, login_email = NULL"]],
    rieng: [
      TK("auth", "aut_passkey"), TK("auth", "aut_mfa_recovery_code"), TK("auth", "aut_mfa_factor"), TK("auth", "aut_mfa_email_code"), TK("auth", "aut_login_email_code"), TK("auth", "aut_pin_reset_code"),
      TK("auth", "aut_trusted_device"), TK("auth", "aut_session"),
      TK("thongbao", "ntf_ack"), TK("thongbao", "ntf_read_mark"), TK("thongbao", "ntf_push_sub"),
      TK("tro-ly", "tl_luot_hoi"), TK("tro-ly", "tl_hoi_dap"),
      TK("feedback", "fbk_team_member"), TK("feedback", "fbk_ticket_read"),
      TK("staff", "stf_thanh_duoi"), TK("staff", "stf_permission_adjustment"), TK("staff", "stf_permission"),
      ["billing", "bil_credit_reminder", "party_id {x}"],
      ["billing", "bil_credit_guard", "party_id {x}"],
      ["billing", "bil_credit_limit", "party_id {x}"],
      ["van-chuyen", "vc_unavailability", "driver_party_id {x}"],
      ["van-chuyen", "vc_rental_rate", "carrier_party_id {x}"],
      ...MUC_THEO("target_party_id {x}"),
      ["pricing", "prc_party_tier", "party_id {x}"],
      ["pricing", "prc_supply_term", "(seller_party_id {x} OR supplier_party_id {x})"],
      ["parties", "pty_org_invite", "org_party_id {x}"],
      ["parties", "pty_org_member_mode", "org_party_id {x}"],
      ["parties", "pty_org_transfer_request", "(org_party_id {x} OR proposed_person_party_id {x})"],
      ["parties", "pty_post_review_mark", "party_id {x}"],
      ["parties", "pty_self_submission", "party_id {x}"],
      ["parties", "pty_consent", "party_id {x}"],
      ["parties", "pty_verification", "party_id {x}"],
      ["parties", "pty_attachment_link", "attachment_id IN (SELECT id FROM pty_attachment WHERE party_id {x})"],
      ["parties", "pty_attachment", "party_id {x}", { tep: ["ho_so", "storage_key"] }],
      ["parties", "pty_person_document_trash", "person_document_id IN (SELECT id FROM pty_person_document WHERE purged_at IS NULL AND party_id {x})"],
      ["parties", "pty_person_document", "purged_at IS NULL AND party_id {x}"],
      ["parties", "pty_organization_document_trash", "organization_document_id IN (SELECT id FROM pty_organization_document WHERE purged_at IS NULL AND party_id {x})"],
      ["parties", "pty_organization_document", "purged_at IS NULL AND party_id {x}"],
      ["parties", "pty_bank_account", "party_id {x}"],
      ["parties", "pty_party_relationship", "(from_party_id {x} OR to_party_id {x})"],
      ["parties", "pty_party_role", "party_id {x}"],
      ["parties", "pty_contact_point", "party_id {x}"],
    ],
    boTro: [boTroMuc("target_party_id {x}")],
    // Chỉ dùng khi phần hồ sơ người có tài khoản ĐÓNG (Hiến chương 4.5, 5.5; docs/superpowers/specs/2026-12-26-de-xuat-sua-luat-xoa-han-nguoi.md): hằng số XOA_HAN_NGUOI_CO_TAI_KHOAN ở src/shared/xoa-han-loai.ts.
    chanDong: [["staff", "staff", "tai_khoan", "party_id {x}"]],
    chan: [
      // Bốn giới hạn của Hiến chương 4.5 mới (a), (b); «chính mình» xét ở route vì cần biết người bấm.
      ["staff", "staff", "tai_khoan_chua_ngung", "party_id {x} AND (active = 1 OR id NOT IN (SELECT t.staff_id FROM v_stf_staff_trash t))"],
      // «Mọi vai của người đó đã đóng» (4.5 (a)): vai hồ sơ của người có tài khoản, vai nội bộ của người chưa có tài khoản, và quyền tài khoản. Không tự đóng trong lô.
      ["staff", "staff", "vai_mo", "party_id {x} AND EXISTS (SELECT 1 FROM v_pty_open_role o WHERE o.party_id = staff.party_id)"],
      ["parties", "pty_party_role", "vai_mo", "valid_to_date IS NULL AND party_id {x} AND role_type_code IN (SELECT t.code FROM pty_role_type t WHERE t.role_group = 'INTERNAL')"],
      ["staff", "stf_permission", "quyen_mo", "valid_to_at IS NULL AND staff_id IN (SELECT id FROM staff WHERE party_id {x})"],
      ["staff", "staff", "tai_khoan_goc", "party_id {x} AND id IN (SELECT g.staff_id FROM v_stf_tai_khoan_goc g)"],
      ["staff", "staff", "toan_quyen_cuoi", "party_id {x} AND NOT EXISTS (SELECT 1 FROM stf_permission p JOIN staff k ON k.id = p.staff_id WHERE p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL AND k.active = 1 AND k.id <> staff.id)"],
      ["auth", "aut_session", "phien_mo", `ended_at IS NULL AND ${CUA_NGUOI}`],
      ["parties", "pty_party_role", "cong_ty_chu", "role_type_code = 'OWNER_COMPANY' AND party_id {x}"],
      ["orders", "orders", "don", `purged_at IS NULL AND ${CUA_NGUOI}`],
      ["orders", "ord_member_submit", "don", CUA_NGUOI.replace("staff_id IN", "member_staff_id IN")],
      ["dang-ky", "dk_registration", "phieu_dang_ky", `purged_at IS NULL AND ${CUA_NGUOI}`],
      ["parties", "pty_party", "ho_so_gop", "merged_into_id {x}"],
      ["parties", "pty_party_relationship", "quan_he_mo", "valid_to_date IS NULL AND (from_party_id {x} OR to_party_id {x})"],
      ["parties", "pty_erasure_request", "phieu_xoa_du_lieu", "status = 'CHO_XU_LY' AND party_id {x}"],
      ["orders", "orders", "don", "purged_at IS NULL AND (booker_party_id {x} OR acting_party_id {x} OR sales_invitee_party_id {x})"],
      ["orders", "ord_member_submit", "don", "org_party_id {x}"],
      ["orders", "ord_service_terms", "don", "(beneficiary_party_id {x} OR seller_party_id {x} OR supplier_party_id {x})", "order_id"],
      ["dispatch", "dsp_assignment", "phan_cong", "party_id {x}"],
      ["dispatch", "dsp_sales_owner", "phan_cong", "party_id {x}"],
      ["dispatch", "dsp_sales_invite", "phan_cong", "invitee_party_id {x}"],
      ["dispatch", "dsp_release_event", "phan_cong", "party_id {x}"],
      ["van-chuyen", "vc_vehicle", "xe", "purged_at IS NULL AND owner_party_id {x}"],
      ["van-chuyen", "vc_trip", "chuyen", "purged_at IS NULL AND carrier_party_id {x}"],
      ["van-chuyen", "vc_trip_driver", "chuyen", "(driver_party_id {x} OR closed_by_party_id {x})", "trip_id"],
      ["van-chuyen", "vc_trip_allocation", "chuyen", "crew_party_id {x}", "trip_id"],
      ["van-chuyen", "vc_trip_manifest", "chuyen", "crew_party_id {x}", "trip_id"],
      ["van-chuyen", "vc_trip_departure_check", "chuyen", "(owner_party_id {x} OR driver_party_id {x})", "trip_id"],
      ["van-chuyen", "vc_trip_cost_line", "chuyen", "carrier_party_id {x}", "trip_id"],
      ["van-chuyen", "vc_refuse_deadline", "chuyen", "driver_party_id {x}", "trip_id"],
      ["van-chuyen", "vc_transfer_request", "chuyen", "(proposed_by_party_id {x} OR decided_by_party_id {x})"],
      ["billing", "bil_payment_receipt", "so_tien", "(collector_party_id {x} OR collected_for_party_id {x})"],
      ["billing", "bil_debt_line", "so_tien", "(debtor_party_id {x} OR creditor_party_id {x})"],
      ["billing", "bil_adjustment_request", "so_tien", "(debtor_party_id {x} OR creditor_party_id {x})"],
      ["billing", "bil_attribution", "so_tien", "liable_party_id {x}"],
      ["billing", "bil_agent_remittance", "so_tien", "agent_party_id {x}"],
      ["pricing", "prc_transfer_fee_program_scope", "chuong_trinh_phi", "party_id {x}"],
      ["dang-ky", "dk_registration", "phieu_dang_ky", "purged_at IS NULL AND (party_id {x} OR match_party_id {x} OR org_match_party_id {x} OR referrer_party_id {x})"],
    ],
    giu: {
      "audit_log.acting_party_id": "nhật ký không bao giờ sửa",
      "pty_party.party_kind": "loại hồ sơ, không phải con trỏ",
      "pty_erasure_request.party_id": "phiếu yêu cầu xoá đã quyết là bằng chứng tuân thủ (Hiến chương 5.24); phiếu đang chờ thì chặn",
      "staff.party_id": "tài khoản ghi rỗng cùng lô, giữ con trỏ tới dòng rỗng để nhật ký hiện nhãn chung",
      "audit_log.staff_id": "nhật ký không bao giờ sửa", "lg_lan_gui.staff_id": "vé chống gửi trùng của máy, tự hết hạn", "stf_staff_trash.staff_id": "dấu «đã xoá» vẫn mở",
      "vc_transfer_request.proposed_by_staff_id": "cùng người với proposed_by_party_id (bắt buộc), cột đó đã chặn",
      "stf_tai_khoan_goc.staff_id": "vết các lần chuyển tài khoản gốc", "pty_org_transfer_request.requested_by_staff_id": "vết ai bấm", "pty_org_invite.used_by_staff_id": "vết ai dùng lời mời",
      "pty_person.party_id": "ghi rỗng cùng dòng gốc", "pty_organization.party_id": "ghi rỗng cùng dòng gốc",
    },
  },
  giay_to_nguoi: {
    module: "parties", goc: "pty_person_document", khoa: "id", dau: "pty_person_document_trash", cotDau: "person_document_id",
    rong: `document_number = ${XOA_SO("document_number")}, number_key = ${XOA_SO("number_key")}, issued_date = NULL, issued_place = NULL, expiry_date = NULL, previous_id = NULL, ${DAU_VET}`,
    rieng: [
      ["parties", "pty_verification", "target_kind = 'PERSON_DOCUMENT' AND target_id {x}"],
      ["parties", "pty_attachment_link", "target_kind = 'PERSON_DOCUMENT' AND target_id {x}"],
      ["parties", "pty_attachment", "id IN (SELECT k.attachment_id FROM pty_attachment_link k WHERE k.target_kind = 'PERSON_DOCUMENT' AND k.target_id {x}) AND NOT EXISTS (SELECT 1 FROM pty_attachment_link k WHERE k.attachment_id = pty_attachment.id AND NOT (k.target_kind = 'PERSON_DOCUMENT' AND k.target_id {x}))",
        { tep: ["ho_so", "storage_key"], xoaDk: "party_id IN (SELECT party_id FROM pty_person_document WHERE id {x}) AND storage_key IN (SELECT f.storage_key FROM v_aud_purge_file f WHERE f.bucket = 'ho_so') AND NOT EXISTS (SELECT 1 FROM pty_attachment_link k WHERE k.attachment_id = pty_attachment.id)" }],
    ],
    chan: [
      ["van-chuyen", "vc_trip_departure_check_item", "chuyen", "person_document_id {x}"],
      ["parties", "pty_person_document", "giay_to_gia_han", "previous_id {x}"],
    ],
  },
  giay_to_to_chuc: {
    module: "parties", goc: "pty_organization_document", khoa: "id", dau: "pty_organization_document_trash", cotDau: "organization_document_id",
    rong: `document_number = ${XOA_SO("document_number")}, number_key = ${XOA_SO("number_key")}, issued_date = NULL, issued_place = NULL, expiry_date = NULL, previous_id = NULL, ${DAU_VET}`,
    rieng: [
      ["parties", "pty_verification", "target_kind = 'ORG_DOCUMENT' AND target_id {x}"],
      ["parties", "pty_attachment_link", "target_kind = 'ORG_DOCUMENT' AND target_id {x}"],
      ["parties", "pty_attachment", "id IN (SELECT k.attachment_id FROM pty_attachment_link k WHERE k.target_kind = 'ORG_DOCUMENT' AND k.target_id {x}) AND NOT EXISTS (SELECT 1 FROM pty_attachment_link k WHERE k.attachment_id = pty_attachment.id AND NOT (k.target_kind = 'ORG_DOCUMENT' AND k.target_id {x}))",
        { tep: ["ho_so", "storage_key"], xoaDk: "party_id IN (SELECT party_id FROM pty_organization_document WHERE id {x}) AND storage_key IN (SELECT f.storage_key FROM v_aud_purge_file f WHERE f.bucket = 'ho_so') AND NOT EXISTS (SELECT 1 FROM pty_attachment_link k WHERE k.attachment_id = pty_attachment.id)" }],
    ],
    chan: [["parties", "pty_organization_document", "giay_to_gia_han", "previous_id {x}"]],
  },
  phieu_dang_ky: {
    module: "dang-ky", goc: "dk_registration", khoa: "id", dau: "dk_registration_trash", cotDau: "registration_id",
    rong: `status = 'HET_HAN', role_code = 'DA_XOA', current_version = 0, reason_code = NULL, match_kind = NULL, match_party_id = NULL, referrer_party_id = NULL, verified_by = NULL, verified_version = NULL, verified_at = NULL, party_id = NULL, staff_id = NULL, submitted_at = NULL, decided_at = NULL, activated_at = NULL, expires_at = NULL, activation_deadline_at = NULL, org_role_code = NULL, org_match_kind = NULL, org_match_party_id = NULL, invite_id = NULL, ${DAU_VET}`,
    rieng: [
      ["parties", "pty_registration_attachment", "registration_id {x}", { tep: ["ho_so", "storage_key", "transferred_at IS NULL"] }],
      ["dang-ky", "dk_item_result", "registration_id {x}"],
      ["dang-ky", "dk_decision", "registration_id {x}"],
      ["dang-ky", "dk_event", "registration_id {x}"],
      ["dang-ky", "dk_post_review", "registration_id {x}"],
      ["dang-ky", "dk_submission_org", "registration_id {x}"],
      ["dang-ky", "dk_submission", "registration_id {x}"],
      ["dang-ky", "dk_identity", "registration_id {x}"],
    ],
    boTro: [["dang-ky", "dk_registration_trash", "identity_id", "identity_id IS NOT NULL AND registration_id {x}"]],
    chan: [["parties", "pty_org_invite", "loi_moi", "held_registration_id {x}"]],
    giu: { "dk_policy.phieu_required_items": "cấu hình, không phải con trỏ", "abg_erasure_request.phieu_id": "mã phiếu YÊU CẦU XOÁ dữ liệu, không phải phiếu đăng ký" },
  },
  xe: {
    module: "van-chuyen", goc: "vc_vehicle", khoa: "id", dau: "vc_vehicle_trash", cotDau: "vehicle_id",
    rong: `plate_number = 'XH' || upper(substr(replace(id, '-', ''), 1, 16)), plate_key = 'XH' || upper(substr(replace(id, '-', ''), 1, 16)), chassis_number = NULL, chassis_key = NULL, name = '—', model_year = NULL, passenger_capacity = 1, owner_party_id = ${CONG_TY}, status = 'retired', valid_from_date = '1970-01-01', valid_to_date = '1970-01-01', ${DAU_VET}`,
    rieng: [
      ["van-chuyen", "vc_vehicle_document_trash", "vehicle_document_id IN (SELECT id FROM vc_vehicle_document WHERE purged_at IS NULL AND vehicle_id {x})"],
      ["van-chuyen", "vc_vehicle_document", "purged_at IS NULL AND vehicle_id {x}"],
      ["van-chuyen", "vc_unavailability", "vehicle_id {x}"],
    ],
    chan: [
      ["van-chuyen", "vc_trip", "chuyen", "purged_at IS NULL AND vehicle_id {x}"],
      ["van-chuyen", "vc_trip_departure_check", "chuyen", "vehicle_id {x}", "trip_id"],
      ["van-chuyen", "vc_trip_departure_waiver", "chuyen", "vehicle_id {x}", "trip_id"],
    ],
    giu: { "vc_trip_cost_line.vehicle_size_code_snapshot": "cỡ xe, không phải con trỏ tới xe" },
  },
  giay_to_xe: {
    module: "van-chuyen", goc: "vc_vehicle_document", khoa: "id", dau: "vc_vehicle_document_trash", cotDau: "vehicle_document_id",
    rong: `document_number = NULL, issued_date = NULL, expiry_date = NULL, previous_id = NULL, ${DAU_VET}`,
    rieng: [],
    chan: [
      ["van-chuyen", "vc_trip_departure_check_item", "chuyen", "vehicle_document_id {x}"],
      ["van-chuyen", "vc_vehicle_document", "giay_to_gia_han", "previous_id {x}"],
    ],
  },
  dia_diem: {
    module: "locations", goc: "loc_location", khoa: "id", dau: "loc_location_trash", cotDau: "location_id",
    rong: `name = '—', address = NULL, sort_order = 0, active = 0, quick_pick_order = NULL, zone_code = NULL, destination_code = ${MAC_DINH}, ${DAU_VET}`,
    rieng: [],
    chan: [
      ["orders", "ord_transfer_leg", "don", "(pickup_location_id {x} OR dropoff_location_id {x})", "order_id"],
      ["van-chuyen", "vc_trip_stop", "chuyen", "location_id {x}", "trip_id"],
      ["van-chuyen", "vc_transfer_request", "chuyen", "meet_location_id {x}"],
      ["van-chuyen", "vc_leg_template", "mau_dua_don", "default_dropoff_location_id {x}"],
      ["dispatch", "dsp_assignment", "phan_cong", "location_id {x}"],
      ["parties", "pty_party_role", "ho_so_mang_vai", "location_id {x}", "party_id"],
    ],
  },
  khu_vuc: {
    module: "locations", goc: "loc_zone", khoa: "code", dau: "loc_zone_trash", cotDau: "zone_code",
    rong: `name = '—', sort_order = 0, active = 0, ${DAU_VET}`,
    rieng: [],
    chan: [
      ["locations", "loc_location", "dia_diem", "zone_code {x}"],
      ["orders", "order_item", "don", "fee_zone_code {x}", "order_id"],
      ["pricing", "prc_transfer_fee_condition", "phi_dua_don", phi("ZONE")],
    ],
  },
  diem_den: {
    module: "locations", goc: "loc_destination", khoa: "code", dau: "loc_destination_trash", cotDau: "destination_code",
    rong: `name = '—', sort_order = 0, active = 0, brand_line = '', tagline = '', ${DAU_VET}`,
    rieng: [
      ["orders", "ord_pickup_slot_policy", "destination_code {x}"],
      ["pricing", "prc_transfer_fee_start", "destination_code {x}"],
    ],
    chan: [
      ["orders", "orders", "don", "purged_at IS NULL AND destination_code {x}"], // dòng rỗng của đơn đã xoá hẳn mang mã đứng đầu danh sách (0243): không tính
      ["locations", "loc_location", "dia_diem", "purged_at IS NULL AND destination_code {x}"],
      ["van-chuyen", "vc_trip", "chuyen", "purged_at IS NULL AND destination_code {x}"],
      ["catalog", "ctl_group", "nhom_dich_vu", "purged_at IS NULL AND destination_code {x}"],
    ],
  },
  chuyen_xe: {
    module: "van-chuyen", goc: "vc_trip", khoa: "id", dau: "vc_trip_trash", cotDau: "trip_id",
    // Xe và ngày chạy là khoá của chuyến (mã chuyến chỉ duy nhất trong một ngày; cột xe bắt buộc): ở lại như con trỏ, không coi là «còn dùng» xe.
    rong: `carrier_party_id = ${CONG_TY}, planned_start_ms = CAST(strftime('%s', service_date) AS INTEGER) * 1000 - 25200000, planned_end_ms = CAST(strftime('%s', service_date) AS INTEGER) * 1000 - 25140000, earliest_start_ms = CAST(strftime('%s', service_date) AS INTEGER) * 1000 - 25200000, rest_minutes_snapshot = 0, rest_override_reason_code = NULL, status = 'CANCELLED', departed_at = NULL, departed_ms = NULL, ended_at = NULL, ended_ms = NULL, cancel_reason_code = 'HUY_KHAC', end_reason_code = NULL, rented = 0, route_code = NULL, commitment_override_reason_code = NULL, commitment_override_key = NULL, destination_code = ${MAC_DINH_V}, ${DAU_VET}`,
    tien: ["van-chuyen", "vc_trip_cost_line", "trip_id {x}"],
    rieng: [
      ["van-chuyen", "vc_trip_departure_check_item", "check_id IN (SELECT id FROM vc_trip_departure_check WHERE trip_id {x})"],
      ["van-chuyen", "vc_trip_departure_waiver", "trip_id {x}"],
      ["van-chuyen", "vc_trip_manifest", "trip_id {x}"],
      ["van-chuyen", "vc_trip_departure_check", "trip_id {x}"],
      ["van-chuyen", "vc_trip_event", "trip_id {x}"],
      ["van-chuyen", "vc_trip_cost_line", "trip_id {x}"],
      ["van-chuyen", "vc_refuse_deadline", "trip_id {x}"],
      ["van-chuyen", "vc_trip_allocation", "trip_id {x}"],
      ["van-chuyen", "vc_trip_stop", "trip_id {x}"],
      ["van-chuyen", "vc_trip_driver", "trip_id {x}"],
    ],
    chan: [
      ["billing", "bil_debt_line", "so_tien", "trip_id {x}"],
      ["van-chuyen", "vc_trip_allocation", "khach_cua_don", "trip_id {x} AND leg_id IN (SELECT id FROM v_ord_leg_key)", "leg_id"],
      ["van-chuyen", "vc_trip_event", "chuyen_lien_quan", "related_trip_id {x}", "trip_id"],
      ["van-chuyen", "vc_transfer_request", "chuyen_lien_quan", "(from_trip_id {x} OR to_trip_id {x})"],
    ],
    giu: { "prc_transfer_fee_program.trip_from": "ngày đi, không phải con trỏ tới chuyến", "prc_transfer_fee_program.trip_to": "ngày đi, không phải con trỏ tới chuyến" },
  },
};
/** Thứ tự module trong một lô: bên trỏ tới trước, bên được trỏ sau; module chủ của loại luôn cuối cùng (sinh.mjs xếp). */
export const THU_TU_MODULE = ["billing", "orders", "dispatch", "van-chuyen", "ve-dien-tu", "dang-ky", "pricing", "catalog", "parties", "locations", "staff"];
/** Module chỉ có dữ liệu của tài khoản (loại `ho_so`). */
THU_TU_MODULE.splice(THU_TU_MODULE.indexOf("staff"), 0, "auth", "thongbao", "tro-ly", "feedback");
