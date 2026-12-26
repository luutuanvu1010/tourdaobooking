// LỊCH SỬ ĐƠN CHO NGƯỜI NỘI BỘ — LỚP THUẦN, DANH SÁCH CHO PHÉP (ADR-0131 Quyết định 1–2; mẫu: `lich-su-doi-tac.ts`, lỗi D-1).
// Người nội bộ KHÔNG giữ quyền đọc đủ nhật ký (chỉ Toàn quyền đọc đủ, ở trang Nhật ký) chỉ thấy các hành động ở `LICH_SU_NOI_BO_CHO_PHEP`, mỗi hành động kèm CÁCH giữ chữ
// `detail` (dùng lại bốn cách của D-1: `giu`, `bo`, `chi-nhom-huy`, `cat-ly-do`); mọi hành động còn lại ẩn. MỌI dòng trả ra đều không tên, không mã người làm
// (`anNguoiLam`: `staffId: null`, `staffName: ""`), kể cả dòng hệ thống và nhãn "Văn phòng" của dòng đặt gấp (ADR-0107 mục 8).
// Ngoại lệ DUY NHẤT ngoài danh sách: dòng nhập phần mềm kế toán (`order_accounting_entry_*`) hiện khi người xem có ô `accounting.entry.view` của đơn (ADR-0060), đúng như
// lớp Đối tác — vì thế hai mã này nằm ở `LICH_SU_NOI_BO_AN`, không ở `CHO_PHEP`.
// Ngoại lệ thứ hai, chủ duyệt 2026-11-02: dòng «Vẫn ghi» khi có thể trùng (`ledger_duplicate_overridden`, ADR-0092 Đ6) hiện với người giữ `ledger.write`, để Kế toán đọc lại lý do; không mở dòng ẩn nào khác.
// Danh sách này chứa mọi thứ lớp Đối tác thấy (bài kiểm khoá) cộng nhóm "tiền của đơn trong sổ" (không gác thêm ô — ADR-0131 đ2b); khoá bằng bản chủ duyệt đặt trong
// `lich-su-noi-bo.test.ts`: đổi danh sách = đổi bài cùng lúc.
// HÀNG RÀO MÁY: mọi hành động của `AUDIT_ACTIONS` phải nằm ở MỘT trong hai danh sách — thiếu thì `npm run typecheck` đỏ (`_phanLoaiNoiBoDay`) và bài kiểm đỏ.
// Thuần, không I/O; chỉ MÁY CHỦ dùng. Gọi SAU `lichSuTheoVai`.
import type { AuditAction } from "./audit-actions.ts";
import type { AuditEntryDto } from "./contracts.ts";
import { anNguoiLam, giuChiTiet, type CachGiuChiTiet } from "./lich-su-doi-tac.ts";
import { nhanSoKhai } from "./dat-coc-truoc.ts";
import { laDongNhapKeToan } from "./nhap-ke-toan.ts";
import { NHAN_KHACH_DA_TRA_DOI_TAC, NHAN_NHO_THU_HO } from "./tien-khach.ts";

/** Hành động người nội bộ ĐƯỢC thấy (chủ dự án duyệt — TRANG-GHEP.md mục 4). Mọi hành động khác: ẩn. */
export const LICH_SU_NOI_BO_CHO_PHEP = {
  // Đơn đổi gì
  created: "giu",
  updated: "giu",
  trip_updated: "giu",
  order_leg_added: "giu",
  order_leg_updated: "giu",
  order_leg_closed: "giu",
  order_leg_short_notice: "giu", // đã rút gọn trước bởi `lichSuTheoVai` cho người không có ô xem đủ (R-P21)
  order_passenger_changed: "giu",
  confirmed: "giu",
  order_confirm_requested: "giu", // ADR-0136: khuôn cố định
  order_confirm_withdrawn: "giu",
  sales_invited: "giu", sales_owner_claimed: "giu", sales_owner_changed: "giu", sales_invite_refused: "giu", // ADR-0142: chữ cố định, không tên / mã người
  cancelled: "giu",
  order_cancelled_by_field: "giu",
  order_cancel_reason_classified: "giu",
  order_money_adjusted: "giu",
  order_money_adjusted_by_field: "giu",
  payment_recorded: "giu",
  order_delivered: "giu",
  order_completed: "giu",
  order_handler_changed: "giu", // "từ <phụ trách cũ> sang <mới>" — dữ liệu của đơn, dòng không nói ai bấm
  order_claimed: "bo", // khuôn "… sang <tên>" luôn là CHÍNH người bấm: giữ dòng, bỏ chữ
  order_handler_refused: "giu", // chữ CHỈ là nhãn lý do (danh sách đóng) — không tên; Q2 (a) chủ 2026-10-23
  booker_changed: "giu",
  customer_paid_changed: "giu", // ADR-0284 Đ4 mục 6, ví dụ 2; lời chủ 25/12/2026 «đối tác thấy, hướng dẫn viên không thấy» (văn phòng, người lập thấy): người chỉ xem đơn được giao bị `cheTienKhach` bỏ dòng này
  // Tiền của đơn trong sổ (không gác thêm ô — ADR-0131 đ2b)
  order_terms_captured: "giu",
  order_terms_recaptured: "giu",
  order_terms_manual: "giu",
  ledger_company_received: "giu",
  ledger_refund: "giu",
  ledger_adjustment_withdrawn: "giu",
  ledger_bank_txn_linked: "giu",
  deposit_refund_paid: "giu",
  deposit_transferred_out: "giu",
  deposit_transferred_in: "giu",
  ledger_adjustment: "giu",
  ledger_adjustment_requested: "giu",
  ledger_adjustment_approved: "giu",
  ledger_adjustment_rejected: "giu",
  ledger_adjustment_affected: "giu",
  ledger_receipt_replaced: "giu",
  ledger_reversal: "giu",
  deposit_refund_approved: "giu",
  deposit_transfer_approved: "giu",
  deposit_approval_voided: "giu",
  deposit_outside_recorded: "giu",
  deposit_outside_confirmed: "giu",
  deposit_outside_rejected: "giu",
} as const satisfies Partial<Record<AuditAction, CachGiuChiTiet>>;

/**
 * Hành động người nội bộ KHÔNG được thấy — liệt kê tường minh để thêm hành động mới buộc phải có quyết định. Gồm: dấu nhập phần mềm kế toán (hiện qua ngoại lệ ô, xem đầu
 * tệp), xuất PNG / PDF (không còn chỗ ghi trong mã), và mọi hành động không gắn đơn (tài khoản, hồ sơ, xe, điều phối, danh mục, địa điểm, góp ý, thông báo, hệ thống,
 * `ledger_settlement`, `ledger_period_closed`, `prc_*`).
 */
export const LICH_SU_NOI_BO_AN = [
  "order_accounting_entry_marked", "order_accounting_entry_unmarked", "exported_png", "exported_pdf", "ledger_settlement", "prc_commission_rule_added",
  "prc_commission_rule_closed", "prc_supply_term_added", "prc_supply_term_closed", "prc_partner_type_added", "prc_partner_type_off",
  "prc_partner_type_on", "prc_partner_type_renamed", "prc_partner_type_note", "prc_sales_block_added", "prc_sales_block_ended", "prc_rate_tier_added", "prc_rate_tier_off", "prc_rate_tier_on", "prc_rate_tier_renamed", "prc_rate_tier_note", "prc_role_tier_set", "prc_role_tier_closed", "prc_party_tier_set", "prc_party_tier_closed", "prc_signup_tier_set",
  "prc_commission_rule_voided", "prc_role_tier_voided", "prc_party_tier_voided", "prc_entry_limit_changed", "prc_transfer_fee_added", "prc_transfer_fee_ended", "prc_transfer_fee_start_set", "prc_transfer_fee_discount_set", "prc_transfer_fee_discount_ended", "prc_transfer_fee_program_created", "prc_transfer_fee_program_ended", "credit_limit_set", "credit_limit_stopped",
  // ADR-0172, ADR-0173: mức tối đa, số gợi ý, ân hạn đơn, tin nhắc — loại dòng MỚI nên mặc định ẩn cho tới khi chủ xếp loại; trang Nhật ký (Toàn quyền) vẫn đọc được.
  "ledger_basis_start_set", /* ADR-0283 Đ1: mốc bắt đầu luật sổ mới — cài đặt của Quản trị hệ thống, không gắn đơn */ "partner_channel_set", "service_credit_rule_set", "service_credit_rule_removed", /* ADR-0178 Đ2, ADR-0230 Đ1: dấu Trả sau theo dịch vụ — cài đặt của Toàn quyền, không gắn đơn */ "checkin_service_rule_set", "checkin_service_rule_removed", /* ADR-0237: dấu «Trả lúc check-in» theo dịch vụ — cài đặt, không gắn đơn */ "credit_order_approved", "credit_approval_policy_set", "credit_due_set_on_tickets", /* ADR-0278 Đ2: hạn chụp khi đủ vé — cùng loại với nới hạn, chưa có lời chủ cho hiện ở lịch sử đơn. ADR-0273: dòng duyệt mang lý do và tên người duyệt (trang đơn hiện riêng cho văn phòng), chính sách là cài đặt của Toàn quyền — chưa có lời chủ cho hiện ở lịch sử đơn */ "credit_ceiling_set", "credit_tier_default_set", "credit_due_extended", "credit_due_soon_reminded", "credit_overdue_reminded", "ledger_period_closed", "ledger_receipt_collector_changed", "ledger_duplicate_overridden", "attribution_requested", "attribution_ruled", "attribution_posted", "attribution_reassigned", "attribution_reversed", "attribution_responded", /* ADR-0116, ADR-0092 Đ6a: chi tiết có lý do, số tiền; chưa có trong bản chủ duyệt nên ẩn */ "staff_created", "staff_updated", "staff_suspended", "staff_reactivated", "staff_role_changed", "pin_reset", "pin_changed", "login_email_set",
  "passkey_added", "passkey_removed", "pin_set_by_passkey", "pin_reset_by_email", "login_unlocked", "staff_synced", "permission_changed", "account_roles_changed",
  "session_policy_changed", "role_grant_policy_changed", "session_revoked", "acting_role_set", "acting_role_cleared", "bottom_tabs_changed", "mfa_enabled", "mfa_removed", "mfa_recovery_regenerated", "mfa_reset", "mfa_grace_reopened",
  "mfa_exception_set", "party_created", "party_updated", "party_contact_changed", "party_role_added", "party_role_ended", "party_relationship_changed",
  "party_merged", "party_document_added", "party_document_renewed", "party_document_corrected", "party_document_number_viewed",
  "party_document_catalog_changed", "party_bank_account_changed", "party_attachment_added", "party_attachment_viewed", "party_attachment_purged",
  "party_attachment_purge_retried", "privacy_policy_published", "privacy_consent_given", "privacy_consent_withdrawn", "self_submission_created",
  "self_submission_withdrawn", "self_submission_accepted", "self_submission_rejected", "self_submission_number_viewed", "party_erasure_requested",
  "party_erasure_withdrawn", "party_erased", "party_erasure_rejected", "party_erasure_retried", "sessions_anonymized", "vehicle_created",
  "vehicle_updated", "vehicle_document_added", "vehicle_document_renewed", "vehicle_document_corrected", "vehicle_document_type_changed",
  "expiry_policy_changed", "vehicle_unavailability_added", "vehicle_unavailability_withdrawn", "driver_unavailability_added",
  "driver_unavailability_withdrawn", "dispatch_policy_changed", "departure_rule_added", "departure_rule_closed", "license_capacity_changed",
  "trip_reason_added", "trip_reason_updated", "transfer_template_set", "trip_passengers_synced", "trip_stops_synced", "trip_order_synced",
  "trip_created", "trip_edited", "trip_cancelled", "trip_allocated", "trip_allocation_removed", "trip_allocation_moved", "trip_departed",
  "trip_stop_arrived", "trip_passenger_boarded", "trip_passenger_no_show", "trip_passenger_cancelled_at_stop", "trip_passenger_dropped",
  "trip_stops_reordered", "trip_ended", "trip_ended_interrupted", "trip_stop_added_running", "trip_allocation_office_cancelled", "trip_passenger_named",
  "trip_allocation_corrected", "trip_departure_revoked", "trip_departure_waived", "trip_transfer_sent", "trip_transfer_withdrawn", "trip_transfer_declined",
  "trip_transfer_expired", "trip_transfer_escalated", "trip_transfer_confirmed", "trip_transfer_rejected", "trip_driver_refused", "trip_appt_called",
  "trip_appt_call_undone", "trip_cost_adjusted", "trip_cost_reversed", "trip_cost_snapshot", "trip_cost_agreed", "rental_rate_added",
  "rental_rate_closed", "route_saved", "vehicle_size_saved", "location_created", "location_updated", "location_zone_created", "location_zone_updated", "destination_created", "destination_updated", "maintenance_changed",
  "manual_service_policy_changed", "pickup_slot_policy_changed", "confirm_flag_changed", "confirm_policy_changed", "sales_policy_changed", "partner_customer_policy_changed", "pickup_time_policy_changed", "pickup_place_policy_changed", "partner_passenger_policy_changed", "pickup_time_optional_policy_changed", "partner_manifest_exempt_policy_changed", "pickup_deadline_policy_changed", "partner_deposit_field_policy_changed", "receipt_fee_display_changed", "tro_ly_settings_changed", "giao_dien_changed", "ui_policy_changed", "client_outdated_body", "catalog_synced", "catalog_overridden",
  "catalog_override_cleared", "catalog_hidden", "catalog_unhidden", "catalog_item_created", "catalog_item_updated", "catalog_source_migrated", "catalog_group_created", "catalog_group_updated", "catalog_group_assigned", "ticket_flag_changed", "ticket_source_changed", "ticket_source_group_changed", "ticket_support_phone_changed", "catalog_pause_added", "catalog_pause_ended", "catalog_seasonal_added", "catalog_seasonal_approved", "catalog_seasonal_ended", "catalog_seasonal_cap_set", "catalog_price_policy_added", "catalog_price_policy_approved", "catalog_price_policy_ended", "service_detail_changed",
  "catalog_groups_seeded", "catalog_service_transfer_set", "ctl_attribute_created", "ctl_attribute_updated", "ctl_attribute_value_created", "ctl_attribute_value_updated", "ctl_service_attribute_set", "ctl_group_attribute_set", "feedback_created", "feedback_replied", "feedback_status_changed", "feedback_assigned", "feedback_claimed",
  "feedback_team_changed", "feedback_priority_changed", "feedback_team_created", "feedback_team_updated", "feedback_team_member_changed", "notice_sent",
  "notice_revoked", "notice_acknowledged",
  "feedback_attachment_added", "feedback_attachment_viewed", "feedback_attachment_purged", "feedback_attachment_purge_retried", // ADR-0144: tệp kèm vé — không gắn đơn
  // Sổ đại lý đợt 2 (chụp bù — ADR-0079 điều 7 b2; «Bên kia đã nhận» — ADR-0132 điều 2): loại dòng MỚI nên mặc định ẩn cho tới khi chủ dự án xếp loại (ADR-0131
  // «Nói thẳng hệ quả»). Chuyển sang `LICH_SU_NOI_BO_CHO_PHEP` = đổi bản chủ duyệt trong `lich-su-noi-bo.test.ts` cùng lúc.
  "ord_terms_backfilled", "ledger_counterparty_confirmed",
  "ledger_staff_cash_confirmed", // ADR-0287: cùng loại việc với dòng trên, ẩn cho tới khi chủ xếp loại
  // ADR-0032 (hạn mức Từ chối — G3 kế hoạch 2026-10-23): chạm hạn mức không đổi đơn và luôn nói về chính người bấm («tên người bấm chỉ Toàn quyền thấy»);
  // đổi cài đặt / đặt lại không gắn đơn. Toàn quyền đọc ở trang Nhật ký.
  "refuse_limit_hit", "refuse_policy_changed", "refuse_counter_reset",
  // ADR-0153 (đề xuất): giữ chỗ / trả vé điện tử — loại dòng MỚI nên mặc định ẩn cho tới khi chủ xếp loại. Trang Nhật ký (Toàn quyền) vẫn đọc được.
  "ve_giu_cho", "ve_tra_ve", "ve_xem_anh", "ve_mo_anh_lo_huy", "ve_giao", "ve_tao_duong_dan", "ve_thu_hoi_duong_dan", "ve_nhap_lo", "ve_xac_nhan_lo", "ve_sua_ma_tour", "ve_bo_lo", "ve_doi_tran_lo", "ve_thieu", "ve_quet", "ve_bo_luot_quet", "ve_huy_ve", // ADR-0217: huỷ vé lẻ — loại dòng mới, ẩn cho tới khi chủ xếp loại
  "ve_xoa_anh_het_han", // ADR-0186 Đ4: tác nhân DON_ANH_VE ghi, không gắn đơn — ẩn; Toàn quyền đọc ở trang Nhật ký
  // ADR-0187 Đ3 mức (a): soát dòng tiền tự ghi đơn mình lập — loại dòng MỚI, mặc định ẩn khỏi lịch sử đơn cho tới khi chủ xếp loại; Sổ công nợ và trang Nhật ký (Toàn quyền) vẫn đọc được.
  "ledger_self_write_reviewed",
  // ADR-0196: ảnh biên lai chuyển khoản (gửi, mở, gỡ, chạy lại dọn kho) — loại dòng MỚI, mặc định ẩn khỏi lịch sử đơn cho tới khi chủ xếp loại; trang Nhật ký (Toàn quyền) vẫn đọc được.
  "payment_proof_added", "payment_proof_viewed", "payment_proof_purged", "payment_proof_purge_retried",
  // ADR-0232 Đ4: Ảnh bàn giao — Đối tác không thấy ảnh, không thấy cả số lượng; ẩn khỏi lịch sử đơn (trang Nhật ký của Toàn quyền vẫn đọc được).
  "handover_photo_added", "handover_photo_list_viewed", "handover_photo_viewed", "handover_photo_hidden", "handover_photo_erasure_marked", "handover_photo_purged", "handover_photo_purge_retried",
  // ADR-0182 phần B: khoản nộp của đại lý (ghi, xác nhận, từ chối) và ảnh biên lai của nó — loại dòng MỚI, mặc định ẩn khỏi lịch sử đơn cho tới khi chủ xếp loại; phiếu công nợ
  // hiện trạng thái và lý do từ chối; trang Nhật ký (Toàn quyền) vẫn đọc được.
  "agent_remittance_recorded", "agent_remittance_confirmed", "agent_remittance_rejected", "agent_remittance_proof_viewed", "agent_remittance_proof_purged",
  "agent_remittance_recorded_for", // ADR-0246 Đ3: văn phòng ghi thay khoản nộp — cùng nhóm, ẩn khỏi lịch sử đơn như khoản nộp của đại lý
  "registration_item_concluded", "registration_verified", "registration_supplement_requested", "registration_rejected", "registration_number_viewed", "registration_file_viewed", "registration_approval_rejected", "registration_invite_resent", "registration_returned_to_verification", "registration_notice_resent", "registration_activated", "registration_cleanup_run", "registration_policy_set", "registration_intro_set", // ADR-0207 Đ6, Đ7, ADR-0208 Đ8: xác minh phiếu đăng ký — không thuộc đơn nào
  "registration_post_review_passed", "registration_post_review_supplement", "registration_post_review_suspended", // ADR-0257 Đ4: hậu kiểm tài khoản do máy mở — không thuộc đơn nào
  "org_manager_assigned", "org_manager_transferred", "org_manager_removed", "org_transfer_requested", "org_member_removed", "org_member_left", "org_notice_resent", "org_invite_created", "org_invite_cancelled", "org_invite_accepted", // ADR-0213 Đ6, Đ7: quản trị tổ chức — không thuộc đơn nào
  // ADR-0213 Đ8 (Task 16): chế độ thành viên (không thuộc đơn) và ba bước nháp của thành viên qua người quản lý — loại dòng MỚI, mặc định ẩn khỏi lịch sử đơn cho tới khi chủ xếp loại;
  // người nhận thấy qua hộp thông báo (tin đích danh), trang Nhật ký (Toàn quyền) vẫn đọc được.
  "org_member_mode_set", "order_member_submitted", "order_member_returned", "order_member_forwarded", "order_member_withdrawn",
  // ADR-0238 Đ1, Đ6: Xoá / Khôi phục đơn — đơn đã xoá rời mọi màn của mọi vai (kể cả người xoá); «audit trail để biết ai xoá gì» chỉ Toàn quyền đọc ở trang Nhật ký. Ẩn khỏi lịch sử đơn.
  "order_trashed", "order_restored", "order_purged", "data_purged",
  // ADR-0238 Phần 2 (Task 3): Xoá / Khôi phục tài khoản, hồ sơ — không gắn đơn; chỉ Toàn quyền đọc ở trang Nhật ký. Ẩn khỏi lịch sử đơn.
  "staff_trashed", "staff_restored", "party_trashed", "party_restored",
  // ADR-0264 Đ2: Xoá / Khôi phục phiếu đăng ký — không gắn đơn; chỉ Quản trị hệ thống đọc ở trang Nhật ký. Ẩn khỏi lịch sử đơn.
  "registration_trashed", "registration_restored", "registration_edited_by_office", // ADR-0264 Đ1: sửa thay bản khai — không gắn đơn
  // ADR-0238 Phần 3 (Task 2): Xoá / Khôi phục dịch vụ — cấu hình, không gắn đơn; chỉ Toàn quyền đọc ở trang Nhật ký. Ẩn khỏi lịch sử đơn.
  "service_trashed", "service_restored",
  // ADR-0238 Phần 3 (Task 3): Xoá / Khôi phục vai trò, cấp độ đại lý, mức hoa hồng — cấu hình, không gắn đơn; chỉ Toàn quyền đọc ở trang Nhật ký. Ẩn khỏi lịch sử đơn.
  "prc_partner_type_trashed", "prc_partner_type_restored", "prc_rate_tier_trashed", "prc_rate_tier_restored", "prc_commission_rule_trashed", "prc_commission_rule_restored",
  // ADR-0247: Xoá / Khôi phục xe, giấy tờ xe, giấy tờ của hồ sơ (người, tổ chức), địa điểm — không gắn đơn; chỉ Quản trị hệ thống đọc ở trang Nhật ký. Ẩn khỏi lịch sử đơn.
  "vehicle_trashed", "vehicle_restored", "vehicle_document_trashed", "vehicle_document_restored", "party_document_trashed", "party_document_restored",
  "party_org_document_trashed", "party_org_document_restored", "location_trashed", "location_restored",
  // ADR-0267 bản một: Xoá / Khôi phục chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ — không gắn đơn; chỉ Quản trị hệ thống đọc ở trang Nhật ký. Ẩn khỏi lịch sử đơn.
  "trip_trashed", "trip_restored", "destination_trashed", "destination_restored", "location_zone_trashed", "location_zone_restored",
  "catalog_group_trashed", "catalog_group_restored", "ctl_attribute_trashed", "ctl_attribute_restored",
  // ADR-0250 Đ2: mở loại «Khách lẻ» cho hồ sơ khi lập đơn — dòng của HỒ SƠ (không gắn đơn), không vào lịch sử đơn.
  "party_partner_type_added_on_order",
  // ADR-0270 Đ3: chuyển tài khoản gốc — việc của tài khoản, không gắn đơn; chỉ Quản trị hệ thống đọc ở trang Nhật ký. Ẩn khỏi lịch sử đơn.
  "root_account_changed",
] as const satisfies readonly AuditAction[];

/** Hành động mới trong `AUDIT_ACTIONS` chưa có ở danh sách nội bộ nào ⇒ kiểu này khác `never` và dòng ngay dưới không biên dịch (`npm run typecheck` đỏ). */
type ChuaPhanLoaiNoiBo = Exclude<AuditAction, keyof typeof LICH_SU_NOI_BO_CHO_PHEP | (typeof LICH_SU_NOI_BO_AN)[number]>;
export const _phanLoaiNoiBoDay: [ChuaPhanLoaiNoiBo] extends [never] ? true : never = true;

/** Hành động đã có chỗ ở một trong hai danh sách nội bộ (bài kiểm dùng; kiểu `ChuaPhanLoaiNoiBo` lo phía biên dịch). */
export const daPhanLoaiChoNoiBo = (action: string): boolean =>
  Object.hasOwn(LICH_SU_NOI_BO_CHO_PHEP, action) || (LICH_SU_NOI_BO_AN as readonly string[]).includes(action);

/**
 * Lịch sử đơn cho người nội bộ không đọc đủ nhật ký: chỉ hành động trong danh sách cho phép, `detail` theo cách của từng hành động, MỌI dòng bỏ tên / mã người làm.
 * `xemNhapKeToan` = người xem qua ô `accounting.entry.view` của đơn này (ADR-0060): thêm các dòng nhập phần mềm kế toán, nguyên chữ. Dựng dòng MỚI, không sửa mảng vào.
 * `xemBoQuaTrung` = người xem giữ `ledger.write` (route hỏi): thêm ĐÚNG dòng «Vẫn ghi» kèm lý do. Gọi SAU `lichSuTheoVai` (rút gọn dấu đặt gấp — R-P21).
 */
export function lichSuNoiBo(history: readonly AuditEntryDto[], xemNhapKeToan: boolean, xemBoQuaTrung = false): AuditEntryDto[] {
  return history.flatMap((e) => {
    if (xemNhapKeToan && laDongNhapKeToan(e.action)) return [anNguoiLam(e)];
    if (xemBoQuaTrung && e.action === "ledger_duplicate_overridden") return [anNguoiLam(e)];
    if (!Object.hasOwn(LICH_SU_NOI_BO_CHO_PHEP, e.action)) return [];
    const cach = LICH_SU_NOI_BO_CHO_PHEP[e.action as keyof typeof LICH_SU_NOI_BO_CHO_PHEP];
    return [anNguoiLam({ ...e, detail: giuChiTiet(cach, e.detail) })];
  });
}

/** Các mẩu chữ mang số khách đã trả đối tác hoặc số nhờ thu hộ trong dòng lúc lập, lúc lưu nháp (`moTaLoiKhai`, `ghiChuKhai`, `moTaSuaTienKhach`). */
const MAU_TIEN_KHACH = [...[true, false].map((d) => nhanSoKhai(d).replace(/^K/, "k")).flatMap((n) => [`khai ${n} `, `đổi khai ${n} `]), `${NHAN_KHACH_DA_TRA_DOI_TAC}: `, `${NHAN_NHO_THU_HO}: `];
/**
 * Lời chủ 25/12/2026 «đối tác thấy, hướng dẫn viên không thấy»: ở đơn theo luật sổ mới, người chỉ xem đơn được giao (kể cả người đang phụ trách) không nhận dòng «Sửa tiền khách đã trả»,
 * và các dòng khác bỏ mẩu chữ mang hai số đó. Đơn luật cũ KHÔNG đi qua hàm này. Máy chủ gọi sau `lichSuNoiBo`.
 */
export const cheTienKhach = (history: readonly AuditEntryDto[]): AuditEntryDto[] =>
  history.filter((e) => e.action !== "customer_paid_changed").map((e) => {
    if (!e.detail) return e;
    const con = e.detail.split(" | ").map((p) => p.split("; ").filter((m) => !MAU_TIEN_KHACH.some((x) => m.startsWith(x))).join("; ")).filter((p) => p !== "").join(" | ");
    return con === e.detail ? e : { ...e, detail: con || null };
  });
