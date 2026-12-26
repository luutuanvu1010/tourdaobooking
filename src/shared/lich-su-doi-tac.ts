// LỊCH SỬ ĐƠN CHO ĐỐI TÁC — DANH SÁCH CHO PHÉP (kiểm toán trước sử dụng 13/10/2026, lỗi D-1; chủ chốt cách vá).
// Người giữ quyền Đối tác (`holdsPartner` — kể cả tài khoản lai, "có quyền Đối tác là áp") chỉ thấy các hành động ở `LICH_SU_DOI_TAC_CHO_PHEP`, mỗi hành động kèm CÁCH
// giữ chữ `detail`; mọi hành động còn lại ẩn. Đổi chiều so với cách cũ (lọc kiểu CHẶN: mỗi loại dòng nhật ký thêm sau tự lộ cho Đối tác).
// Tên và mã người làm BỎ ở MỌI dòng trả cho Đối tác (ADR-0131 Quyết định 2, thay chỗ "giữ nguyên tên" của D-1): `staffId: null`, `staffName: ""` (hàm `anNguoiLam`),
// kể cả dòng hệ thống và nhãn "Văn phòng" của dòng đặt gấp (ADR-0107 mục 8).
// Ngoại lệ DUY NHẤT ngoài danh sách: dòng nhập phần mềm kế toán (`order_accounting_entry_*`) vẫn hiện cho tài khoản LAI có ô `accounting.entry.view` (ADR-0060 điều 3 (ii):
// luật theo ô, không theo danh tính "Đối tác"; Đối tác thuần không có ô nên không thấy).
// HÀNG RÀO MÁY: mọi hành động của `AUDIT_ACTIONS` phải nằm ở MỘT trong hai danh sách (`CHO_PHEP` hoặc `AN`) — thiếu thì `npm run typecheck` đỏ (kiểu `ChuaPhanLoai`
// bên dưới) và bài `src/lich-su-don-doi-tac.test.ts` đỏ. Bài đó còn khoá danh sách cho phép bằng một bản chủ duyệt đặt trong bài: đổi danh sách = đổi bài cùng lúc.
// Thuần, không I/O; chỉ MÁY CHỦ dùng (giao diện không import) nên không vào gói trang. Dùng ở `GET /api/orders/:id` (src/modules/orders/index.ts).
import type { AuditAction } from "./audit-actions.ts";
import type { AuditEntryDto } from "./contracts.ts";
import { NHOM_HUY_NHAN } from "./ly-do-huy.ts";
import { laDongNhapKeToan } from "./nhap-ke-toan.ts";
import { DAU_LY_DO } from "./tin-doi-don.ts";

/**
 * Cách giữ chữ `detail` của MỘT hành động được cho phép:
 * - `giu`: khuôn chữ cố định hoặc dữ liệu của chính đơn (giờ, chặng, số khách đổi) — không câu tự do của nhân viên;
 * - `bo`: bỏ hẳn (chữ có thể chứa lệch giá, ghi chú, lý do tự do);
 * - `chi-nhom-huy`: dòng huỷ — chỉ giữ NHÃN NHÓM lý do huỷ (công khai sẵn ở khối cọc), bỏ câu lý do (ghi chú "Khác" là chữ tự do);
 * - `cat-ly-do`: cắt đoạn " · lý do: …" (khuôn `ghepLyDo` của sửa số khách — lý do tự gõ luôn ở cuối).
 */
export type CachGiuChiTiet = "giu" | "bo" | "chi-nhom-huy" | "cat-ly-do";

/** Hành động Đối tác ĐƯỢC thấy (giao diện chi tiết đơn của Đối tác hiện đúng các dòng này). Mọi hành động khác: ẩn. Chủ dự án duyệt danh sách này. */
export const LICH_SU_DOI_TAC_CHO_PHEP = {
  created: "bo", // chữ cũ: lệch giá danh mục, ghi chú đổi bên đặt
  updated: "bo",
  trip_updated: "giu", // "<dịch vụ>: giờ đi 08:00 → 09:00, đổi điểm đón" — dữ liệu của chính đơn; chữ địa điểm / ghi chú chỉ ghi "đổi"
  order_leg_added: "giu", // chặng đưa đón: giờ / nơi của chính đơn (chữ tự do đã che dãy số — moTaChang)
  order_leg_updated: "giu",
  order_leg_closed: "giu",
  order_leg_short_notice: "giu", // đã rút gọn trước đó theo R-P21 ("Điều chỉnh khẩn cấp (văn phòng)", người làm = "Văn phòng" — ADR-0107)
  order_passenger_changed: "giu", // "thêm N, sửa N, huỷ N khách" — không tên, không năm sinh
  confirmed: "bo", // chữ cũ: lệch giá danh mục
  cancelled: "chi-nhom-huy",
  order_cancelled_by_field: "bo", // chữ cũ: nhãn lý do của hướng dẫn viên (ca "Khác" là chữ tự do)
  order_money_adjusted: "cat-ly-do",
  order_money_adjusted_by_field: "cat-ly-do",
  payment_recorded: "giu", // "trả trước" / "lúc Đã giao"
  order_delivered: "bo",
  order_completed: "bo",
  customer_paid_changed: "giu", // chủ 25/12/2026: «đối tác thấy, hướng dẫn viên không thấy» — hai con số trước → sau do chính phía đối tác nhờ ghi, khuôn cố định
} as const satisfies Partial<Record<AuditAction, CachGiuChiTiet>>;

/**
 * Hành động Đối tác KHÔNG được thấy — liệt kê tường minh để thêm hành động mới buộc phải có quyết định (kiểu `ChuaPhanLoai` + bài kiểm). Gồm: dòng sổ tiền / cọc /
 * đối soát (nội dung kế toán nội bộ, tên Kế toán, lý do duyệt), mức hoa hồng (đã ẩn từ sổ đại lý đợt 1), dấu nhập phần mềm kế toán (ADR-0060), phân loại lý do huỷ (chữ
 * tự do), phụ trách / nhận đơn, đổi khách, xuất PNG / PDF, và mọi hành động không gắn đơn (tài khoản, hồ sơ, xe, điều phối, danh mục, góp ý, thông báo, hệ thống).
 */
export const LICH_SU_DOI_TAC_AN = [
  // Nhóm đơn
  "order_cancel_reason_classified", "order_terms_captured", "order_terms_recaptured", "order_terms_manual", "ord_terms_backfilled", "order_accounting_entry_marked", "order_accounting_entry_unmarked",
  "order_handler_changed", "order_claimed", "order_handler_refused", "booker_changed", "exported_png", "exported_pdf",
  // Sổ tiền, cọc đơn huỷ, đối soát
  "ledger_company_received", "ledger_counterparty_confirmed", "ledger_staff_cash_confirmed", "ledger_settlement", "ledger_refund", "ledger_adjustment", "ledger_adjustment_requested", "ledger_adjustment_approved", "ledger_adjustment_rejected", "ledger_adjustment_withdrawn", "ledger_adjustment_affected",
  "ledger_receipt_replaced", "ledger_receipt_collector_changed", "ledger_duplicate_overridden", "attribution_requested", "attribution_ruled", "attribution_posted", "attribution_reassigned", "attribution_reversed", "attribution_responded", "ledger_reversal", "ledger_bank_txn_linked",
  "deposit_refund_approved", "deposit_transfer_approved", "deposit_approval_voided", "deposit_refund_paid", "deposit_transferred_out", "deposit_transferred_in",
  "deposit_outside_recorded", "deposit_outside_confirmed", "deposit_outside_rejected", "prc_commission_rule_added", "prc_commission_rule_closed", "prc_supply_term_added",
  "prc_supply_term_closed", "prc_partner_type_added", "prc_partner_type_off", "prc_partner_type_on", "prc_partner_type_renamed", "prc_partner_type_note", "prc_sales_block_added", "prc_sales_block_ended", "prc_rate_tier_added", "prc_rate_tier_off", "prc_rate_tier_on", "prc_rate_tier_renamed", "prc_rate_tier_note",
  "prc_role_tier_set", "prc_role_tier_closed", "prc_party_tier_set", "prc_party_tier_closed", "prc_signup_tier_set", "prc_commission_rule_voided", "prc_role_tier_voided", "prc_party_tier_voided", "prc_entry_limit_changed", "prc_transfer_fee_added", "prc_transfer_fee_ended", "prc_transfer_fee_start_set", "prc_transfer_fee_discount_set", "prc_transfer_fee_discount_ended", "prc_transfer_fee_program_created", "prc_transfer_fee_program_ended", "ledger_period_closed",
  // Không gắn đơn: tài khoản, hồ sơ
  "staff_created", "staff_updated", "staff_suspended", "staff_reactivated", "staff_role_changed", "pin_reset", "pin_changed", "login_email_set", "passkey_added", "passkey_removed",
  "pin_set_by_passkey", "pin_reset_by_email", "login_unlocked", "staff_synced", "permission_changed", "account_roles_changed", "session_policy_changed", "role_grant_policy_changed", "session_revoked",
  "acting_role_set", "acting_role_cleared", "bottom_tabs_changed", "mfa_enabled", "mfa_removed", "mfa_recovery_regenerated", "mfa_reset", "mfa_grace_reopened", "mfa_exception_set",
  "party_created", "party_updated", "party_contact_changed", "party_role_added", "party_role_ended", "party_relationship_changed", "party_merged", "party_document_added",
  "party_document_renewed", "party_document_corrected", "party_document_number_viewed", "party_document_catalog_changed", "party_bank_account_changed",
  "party_attachment_added", "party_attachment_viewed", "party_attachment_purged", "party_attachment_purge_retried", // ADR-0123: ảnh giấy tờ — không gắn đơn
  "privacy_policy_published", "privacy_consent_given", "privacy_consent_withdrawn", "self_submission_created", "self_submission_withdrawn", // ADR-0124: tự khai — không gắn đơn
  "self_submission_accepted", "self_submission_rejected", "self_submission_number_viewed", // ADR-0125: xác minh phiếu — chi tiết chỉ mã phiếu + tên loại, không số
  "party_erasure_requested", "party_erasure_withdrawn", // ADR-0126 đ2: yêu cầu xoá dữ liệu — chi tiết chỉ mã phiếu (+ số phiếu tự khai bị rút), không gắn đơn
  "party_erased", "party_erasure_rejected", "party_erasure_retried", // ADR-0126 đ2, đ3: thực hiện / từ chối / chạy lại — chi tiết chỉ mã phiếu + số đếm hoặc mã lý do, không gắn đơn
  "sessions_anonymized", // ADR-0126 đ8: ẩn danh IP / thông tin máy của phiên cũ — chỉ số đếm + mốc, không gắn đơn
  // Xe, điều phối
  "vehicle_created", "vehicle_updated", "vehicle_document_added", "vehicle_document_renewed", "vehicle_document_corrected", "vehicle_document_type_changed",
  "expiry_policy_changed", "vehicle_unavailability_added", "vehicle_unavailability_withdrawn",
  "driver_unavailability_added", "driver_unavailability_withdrawn", "dispatch_policy_changed", "departure_rule_added", "departure_rule_closed", "license_capacity_changed",
  "trip_reason_added", "trip_reason_updated", "transfer_template_set", "trip_passengers_synced", "trip_stops_synced", "trip_order_synced", "trip_created", "trip_edited",
  "trip_cancelled", "trip_allocated", "trip_allocation_removed", "trip_allocation_moved", "trip_departed", "trip_stop_arrived", "trip_passenger_boarded",
  "trip_passenger_no_show", "trip_passenger_cancelled_at_stop", "trip_passenger_dropped", "trip_stops_reordered", "trip_ended", "trip_ended_interrupted",
  "trip_stop_added_running", "trip_allocation_office_cancelled", "trip_passenger_named", "trip_allocation_corrected", "trip_departure_revoked", "trip_departure_waived", "trip_transfer_sent",
  "trip_transfer_withdrawn", "trip_transfer_declined", "trip_transfer_expired", "trip_transfer_escalated", "trip_transfer_confirmed", "trip_transfer_rejected",
  "trip_driver_refused", "trip_appt_called", "trip_appt_call_undone", "trip_cost_adjusted", "trip_cost_reversed", "trip_cost_snapshot", "trip_cost_agreed",
  "rental_rate_added", "rental_rate_closed", "route_saved", "vehicle_size_saved",
  // Địa điểm, danh mục, hệ thống, góp ý, thông báo
  "location_created", "location_updated", "location_zone_created", "location_zone_updated", "destination_created", "destination_updated", "maintenance_changed", "manual_service_policy_changed", "pickup_slot_policy_changed", "confirm_flag_changed", "confirm_policy_changed", "sales_policy_changed", "sales_invited", "sales_owner_claimed", "sales_owner_changed", "sales_invite_refused", "partner_customer_policy_changed", "pickup_time_policy_changed", "pickup_place_policy_changed", "partner_passenger_policy_changed", "pickup_time_optional_policy_changed", "partner_manifest_exempt_policy_changed", "pickup_deadline_policy_changed", "partner_deposit_field_policy_changed", "receipt_fee_display_changed", "ui_policy_changed", "order_confirm_requested", "order_confirm_withdrawn", "tro_ly_settings_changed", "giao_dien_changed", "client_outdated_body",
  "catalog_synced", "catalog_overridden", "catalog_override_cleared", "catalog_hidden", "catalog_unhidden", "catalog_item_created", "catalog_item_updated", "catalog_source_migrated", "catalog_group_created", "catalog_group_updated",
  "catalog_group_assigned", "ticket_flag_changed", "ticket_source_changed", "ticket_source_group_changed", "ticket_support_phone_changed", "catalog_pause_added", "catalog_pause_ended", "catalog_seasonal_added", "catalog_seasonal_approved", "catalog_seasonal_ended", "catalog_seasonal_cap_set", "catalog_price_policy_added", "catalog_price_policy_approved", "catalog_price_policy_ended", "service_detail_changed", "catalog_groups_seeded", "catalog_service_transfer_set", "ctl_attribute_created", "ctl_attribute_updated", "ctl_attribute_value_created", "ctl_attribute_value_updated", "ctl_service_attribute_set", "ctl_group_attribute_set", "feedback_created", "feedback_replied", "feedback_status_changed", "feedback_assigned",
  "feedback_claimed", "feedback_team_changed", "feedback_priority_changed", "feedback_team_created", "feedback_team_updated", "feedback_team_member_changed", "notice_sent", "notice_revoked",
  "feedback_attachment_added", "feedback_attachment_viewed", "feedback_attachment_purged", "feedback_attachment_purge_retried", // ADR-0144: tệp kèm vé — không gắn đơn
  "notice_acknowledged",
  // ADR-0032 (hạn mức Từ chối — G3 kế hoạch 2026-10-23): ẩn như lớp nội bộ.
  "refuse_limit_hit", "refuse_policy_changed", "refuse_counter_reset",
  // ADR-0153 (đề xuất): giữ chỗ / trả vé điện tử — loại dòng MỚI nên mặc định ẩn cho tới khi chủ xếp loại. Trang Nhật ký (Toàn quyền) vẫn đọc được.
  "ve_giu_cho", "ve_tra_ve", "ve_xem_anh", "ve_mo_anh_lo_huy", "ve_giao", "ve_tao_duong_dan", "ve_thu_hoi_duong_dan", "ve_nhap_lo", "ve_xac_nhan_lo", "ve_sua_ma_tour", "ve_bo_lo", "ve_doi_tran_lo", "ve_thieu", "ve_quet", "ve_bo_luot_quet", "ve_huy_ve", // ADR-0217: huỷ vé lẻ — loại dòng mới, ẩn cho tới khi chủ xếp loại
  "ve_xoa_anh_het_han", // ADR-0186 Đ4: tác nhân DON_ANH_VE ghi, không gắn đơn — ẩn; Toàn quyền đọc ở trang Nhật ký
  // ADR-0168: hạn mức Trả sau — việc nội bộ của Toàn quyền, ẩn khỏi lịch sử Đối tác.
  "credit_limit_set", "credit_limit_stopped",
  // ADR-0172, ADR-0173: mức tối đa, số gợi ý, ân hạn đơn, tin nhắc — loại dòng MỚI nên mặc định ẩn cho tới khi chủ xếp loại; trang Nhật ký (Toàn quyền) vẫn đọc được.
  "ledger_basis_start_set", /* ADR-0283 Đ1: mốc bắt đầu luật sổ mới — cài đặt của Quản trị hệ thống, không gắn đơn */ "partner_channel_set", "service_credit_rule_set", "service_credit_rule_removed", /* ADR-0178 Đ2, ADR-0230 Đ1: dấu Trả sau theo dịch vụ — cài đặt của Toàn quyền, không gắn đơn */ "checkin_service_rule_set", "checkin_service_rule_removed", /* ADR-0237: dấu «Trả lúc check-in» theo dịch vụ — cài đặt, không gắn đơn */ "credit_order_approved", "credit_approval_policy_set", "credit_due_set_on_tickets", /* ADR-0278 Đ2: hạn chụp khi đủ vé — cùng loại với nới hạn, chưa có lời chủ cho hiện ở lịch sử đơn. ADR-0273: dòng duyệt mang lý do và tên người duyệt (trang đơn hiện riêng cho văn phòng), chính sách là cài đặt của Toàn quyền — chưa có lời chủ cho hiện ở lịch sử đơn */ "credit_ceiling_set", "credit_tier_default_set", "credit_due_extended", "credit_due_soon_reminded", "credit_overdue_reminded",
  // ADR-0187 Đ3 mức (a): soát dòng tiền tự ghi đơn mình lập — việc nội bộ của Kế toán, ẩn khỏi lịch sử Đối tác.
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

/** Hành động mới trong `AUDIT_ACTIONS` chưa có ở danh sách nào ⇒ kiểu này khác `never` và dòng ngay dưới không biên dịch (`npm run typecheck` đỏ). */
type ChuaPhanLoai = Exclude<AuditAction, keyof typeof LICH_SU_DOI_TAC_CHO_PHEP | (typeof LICH_SU_DOI_TAC_AN)[number]>;
export const _phanLoaiDay: [ChuaPhanLoai] extends [never] ? true : never = true;

/** Hành động đã có chỗ ở một trong hai danh sách (bài kiểm dùng; kiểu `ChuaPhanLoai` lo phía biên dịch). */
export const daPhanLoaiChoDoiTac = (action: string): boolean =>
  Object.hasOwn(LICH_SU_DOI_TAC_CHO_PHEP, action) || (LICH_SU_DOI_TAC_AN as readonly string[]).includes(action);

/** `detail` của dòng huỷ → chỉ nhãn nhóm lý do huỷ. Khuôn ghi: "<nhãn lý do | ghi chú tự do> (<nhãn nhóm>)" — lấy đúng nhãn nhóm đứng cuối, không nhận ra thì null. */
function nhomHuyCuaChiTiet(detail: string): string | null {
  for (const nhan of Object.values(NHOM_HUY_NHAN)) if (detail.endsWith(` (${nhan})`)) return nhan;
  return null;
}

export function giuChiTiet(cach: CachGiuChiTiet, detail: string | null): string | null {
  if (detail === null) return null;
  switch (cach) {
    case "giu": return detail;
    case "bo": return null;
    case "chi-nhom-huy": return nhomHuyCuaChiTiet(detail);
    case "cat-ly-do": {
      const i = detail.indexOf(DAU_LY_DO);
      // KIỂU ĐÓNG: không thấy dấu tách lý do (dòng ghi trước 8/10/2026, commit 62f97d74: toàn câu là lý do tự gõ của hướng dẫn viên) ⇒ bỏ cả chi tiết, không trả nguyên văn.
      return i < 0 ? null : detail.slice(0, i);
    }
  }
}

/** Bỏ người làm khỏi một dòng (ADR-0131 Quyết định 2): nhãn trung tính là chuỗi rỗng, mã là null. Dựng dòng MỚI, không sửa đầu vào. */
export function anNguoiLam(e: AuditEntryDto): AuditEntryDto {
  return { ...e, staffId: null, staffName: "" };
}

/**
 * Lịch sử đơn cho người giữ quyền Đối tác: chỉ hành động trong danh sách cho phép, `detail` theo cách của từng hành động; mọi dòng bỏ tên / id người làm (`anNguoiLam`).
 * `xemNhapKeToan` = người xem qua ô `accounting.entry.view` của đơn này (tài khoản lai — ADR-0060): thêm các dòng nhập phần mềm kế toán, nguyên chữ (vẫn bỏ người làm).
 * Dựng dòng MỚI, không sửa mảng vào. Gọi SAU `lichSuTheoVai(…, false)` (rút gọn dấu đặt gấp — R-P21, kể cả tài khoản lai có ô xem đủ).
 */
export function lichSuChoDoiTac(history: readonly AuditEntryDto[], xemNhapKeToan: boolean): AuditEntryDto[] {
  return history.flatMap((e) => {
    if (xemNhapKeToan && laDongNhapKeToan(e.action)) return [anNguoiLam(e)];
    if (!Object.hasOwn(LICH_SU_DOI_TAC_CHO_PHEP, e.action)) return [];
    const cach = LICH_SU_DOI_TAC_CHO_PHEP[e.action as keyof typeof LICH_SU_DOI_TAC_CHO_PHEP];
    return [anNguoiLam({ ...e, detail: giuChiTiet(cach, e.detail) })];
  });
}
