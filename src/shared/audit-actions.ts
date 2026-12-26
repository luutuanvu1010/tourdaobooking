// NGUỒN DUY NHẤT của các hành động nhật ký (audit_log.action) và loại đối tượng (audit_log.target_type).
// Server (kiểm đầu vào, ghi nhật ký) và giao diện (nhãn, bộ lọc) cùng import file này. Từ migration 0007 SQL không còn
// CHECK liệt kê → thêm hành động mới = thêm một dòng ở đây, không cần migration. Logic thuần; chỉ import hai nhãn của ADR-0283, 0287.

import { NHAN_NHAT_KY_DAT_MOC, NHAN_NHAT_KY_XAC_NHAN_TIEN_MAT } from "./so-luong-a-chu.ts";
export const AUDIT_GROUPS = {
  order: "Đơn hàng",
  staff: "Tài khoản",
  catalog: "Dịch vụ",
  party: "Hồ sơ",
  location: "Địa điểm",
  feedback: "Góp ý",
  notice: "Thông báo",
  vehicle: "Xe", // ADR-0040 D1 (giả định G12): trang Nhật ký không có nhãn đối tượng cho xe — `detail` mở đầu bằng biển số
  ledger: "Sổ tiền", // sổ tiền lượt 1 (ADR-0026): nộp/trả, xác nhận công ty đã nhận, hoàn khách, điều chỉnh, đảo — `detail` KHÔNG số tiền chi tiết, không SĐT
  ve: "Vé điện tử", // ADR-0153 (đề xuất): kho vé — `detail` CHỈ số lượng và nhãn nhóm khách, KHÔNG BAO GIỜ mã vé / nội dung QR / khoá kho
  trip: "Điều phối xe", // ADR-0049 (kế hoạch mục 1.1): chính sách điều phối, lý do; từ A13 thêm hành động chuyến `trip_*` (order_id luôn NULL — I17)
  system: "Hệ thống",
} as const;

export type AuditGroup = keyof typeof AUDIT_GROUPS;

export const AUDIT_ACTIONS = {
  created: { label: "Tạo đơn", group: "order" },
  // ADR-0153 Đ1 (đề xuất): giữ chỗ / trả vé điện tử cho đơn. `detail` khuôn "Giữ chỗ vé · <nhóm khách>: cần N" / "Trả vé · <lý do>" — không mã vé.
  ve_giu_cho: { label: "Giữ chỗ vé điện tử cho đơn", group: "ve" },
  ve_tra_ve: { label: "Trả vé điện tử về kho", group: "ve" },
  ve_xem_anh: { label: "Xem ảnh vé điện tử của đơn", group: "ve" }, // detail: số thứ tự vé trong đơn (KHÔNG mã vé)
  ve_tao_duong_dan: { label: "Tạo đường dẫn vé cho khách", group: "ve" }, // detail: số vé + hạn (KHÔNG token)
  ve_thu_hoi_duong_dan: { label: "Thu hồi đường dẫn vé của khách", group: "ve" },
  ve_giao: { label: "Giao vé điện tử cho khách", group: "ve" }, // detail: kênh + số vé (KHÔNG mã vé)
  ve_nhap_lo: { label: "Nhập lô vé điện tử", group: "ve" }, // detail: nhãn nhóm khách + số vé (KHÔNG mã vé)
  ve_xac_nhan_lo: { label: "Đưa lô vé điện tử vào kho", group: "ve" },
  ve_sua_ma_tour: { label: "Sửa dịch vụ của lô vé điện tử", group: "ve" },
  ve_mo_anh_lo_huy: { label: "Mở ảnh vé của lô đã huỷ", group: "ve" }, // chủ quyết 2/11/2026; detail không chứa mã; target_id = mã dòng vé
  ve_bo_lo: { label: "Huỷ lô vé điện tử", group: "ve" }, // ADR-0156 Đ2 mục 3; detail: nhãn nhóm khách (KHÔNG mã vé); lô đã cấp (ADR-0217 Đ3 mục 5): thêm số vé huỷ và lý do
  ve_huy_ve: { label: "Huỷ vé điện tử", group: "ve" }, // ADR-0217 Đ3; detail: số sê-ri (không bí mật) + lý do; KHÔNG mã vé
  ve_doi_tran_lo: { label: "Đổi số vé tối đa mỗi lô", group: "ve" }, // ADR-0156 Đ3; detail: số cũ → số mới
  // ADR-0175 Đ1.5a: giữ vé xong mà dịch vụ còn thiếu (lúc xác nhận đơn, cấp bằng tay, cấp bù khi lô vào kho). target = ('ve', nguồn vé 'TOUR_DAO' | 'HANG_NGOAI') — hộp thư chọn người nhận
  // theo khoá này (v_aud_ledger_event); detail = «Thiếu vé · <mã dịch vụ> · <nguồn> · thiếu N» (KHÔNG mã vé, KHÔNG tên khách).
  ve_thieu: { label: "Báo thiếu vé", group: "ve" },
  // ADR-0175 Đ3: quét vé Tour Đảo. `ve_quet`: detail = kết quả + SỐ CUỐI (4 ký tự), KHÔNG mã vé; `ve_bo_luot_quet`: detail = lý do bỏ lượt (đã chặn mã vé ở máy chủ). Tên chờ chủ chọn (ADR-0175 mục tên).
  ve_quet: { label: "Quét vé Tour Đảo", group: "ve" },
  ve_bo_luot_quet: { label: "Bỏ lượt quét vé", group: "ve" },
  ve_xoa_anh_het_han: { label: "Xoá ảnh vé hết hạn lưu", group: "ve" }, // ADR-0186 Đ4 (tên chủ chọn 8/11); tác nhân DON_ANH_VE ghi, một dòng mỗi lượt có xoá; detail: CHỈ số ảnh (KHÔNG mã vé, KHÔNG khoá kho)
  updated: { label: "Sửa đơn", group: "order" },
  trip_updated: { label: "Sửa thông tin chuyến", group: "order" },
  // ADR-0047 A1: chặng đưa đón sau xác nhận — `detail` "Chiều đi · <tên dịch vụ>: giờ đón 06:30 → 07:00; nơi đón A → B" (chữ tự do che dãy số — moTaChang).
  order_leg_added: { label: "Thêm lượt đưa đón", group: "order" },
  order_leg_updated: { label: "Sửa lượt đưa đón", group: "order" },
  order_leg_closed: { label: "Bỏ lượt đưa đón", group: "order" },
  order_leg_short_notice: { label: "Đặt gấp lượt đưa đón", group: "order" }, // ADR-0049 D2 — detail: mã đơn + chiều + nhãn lý do (KHÔNG ghi chú)
  // ADR-0047 A2: `detail` ĐÚNG khuôn "thêm N, sửa N, huỷ N khách" — KHÔNG tên, KHÔNG năm sinh (Hiến chương 5.12; kiểm định kỳ R-ORD-10).
  order_passenger_changed: { label: "Sửa danh sách hành khách", group: "order" },
  confirmed: { label: "Xác nhận đơn", group: "order" },
  // ADR-0136 Đ3: gửi / rút lại yêu cầu xác nhận — `detail` là khuôn cố định ("Gửi xác nhận · cần: dịch vụ cần xác nhận / đặt gấp"), không dữ liệu khách.
  order_confirm_requested: { label: "Gửi kiểm vé", group: "order" },
  order_confirm_withdrawn: { label: "Rút lại yêu cầu xác nhận", group: "order" },
  // ADR-0142: Bán hàng phụ trách. `detail` KHÔNG tên, mã người hay SĐT (chỉ chữ cố định); người mời / người nhận nằm ở cột người làm của dòng nhật ký.
  sales_invited: { label: "Mời người phụ trách", group: "order" },
  sales_owner_claimed: { label: "Nhận phụ trách", group: "order" },
  sales_owner_changed: { label: "Đổi người phụ trách", group: "order" },
  sales_invite_refused: { label: "Từ chối phụ trách đơn", group: "order" },
  cancelled: { label: "Huỷ đơn", group: "order" },
  order_cancelled_by_field: { label: "Huỷ đơn (hướng dẫn viên đang phụ trách)", group: "order" },
  // ADR-0238 Đ1, Đ6: đưa đơn vào Thùng rác / lấy ra. `detail` = «<mã đơn> · <lý do>» (lý do đã chặn số điện thoại, mã vé — kiemLyDoTuyChon / kiemLyDoXoa); KHÔNG tên, SĐT, email khách (HC 5.12, 5.20).
  order_trashed: { label: "Xoá đơn", group: "order" },
  order_purged: { label: "Xoá hẳn đơn", group: "order" }, // ADR-0288: detail = mã đơn · lý do, không tên khách, không số tiền
  order_restored: { label: "Khôi phục đơn", group: "order" },
  data_purged: { label: "Xoá hẳn dữ liệu", group: "system" }, // ADR-0291: detail = tên loại, mã, lý do; không tên người, không số tiền
  order_cancel_reason_classified: { label: "Phân loại lý do huỷ", group: "order" },
  // ADR-0062 Đ1-a: `doiSoKhach: true` = hành động ghi dòng `order_money_adjustment` (một cửa insertMoneyAdjustment) — tự vào tập nguồn tin "đơn đổi sau xác
  // nhận". `detail` dòng mới: "số khách: <phần đổi> · lý do: <lý do>" (khuôn có hàm đọc canh — src/shared/tin-doi-don.ts).
  order_money_adjusted_by_field: { label: "Sửa số khách (hướng dẫn viên đang phụ trách)", group: "order", doiSoKhach: true },
  // ADR-0062 Đ1 cách (a): KHAI TRƯỚC cho đường văn phòng sửa số khách (ADR-0063 D1 — chưa duyệt, chưa route nào ghi). Bị bác thì nằm chết, vô hại.
  order_money_adjusted: { label: "Sửa số khách (văn phòng)", group: "order", doiSoKhach: true },
  // Sổ đại lý đợt 1 (ADR-0077 điều 8): chụp mức hoa hồng + người bán của từng dòng lúc Xác nhận — `detail` chỉ đếm dòng (không tỷ lệ, không tiền, không tên đối tác).
  order_terms_captured: { label: "Chụp mức hoa hồng lúc xác nhận", group: "order" },
  order_terms_recaptured: { label: "Chụp lại mức khi đổi bên đặt", group: "order" },
  order_terms_manual: { label: "Sửa hoa hồng, nhà cung cấp", group: "order" }, // Task 5: Kế toán / Quản trị / Toàn quyền ghi mức hoặc người bán cho một dịch vụ; detail "<dịch vụ>: mức trước → sau" (không tiền khách, không a%, không lý do); lịch sử đơn lọc bỏ khi người xem giữ quyền Đối tác
  // Sổ đại lý đợt 2, Task 6 (ADR-0079 điều 7 b2, C4 = A): Kế toán bấm «Chụp bù» cho đơn xác nhận trước khi có bảng mức — `detail` chỉ ngày chụp + đếm dòng (khuôn `moTaChup`:
  // không tỷ lệ, không tiền, không tên đối tác). Tiền tố `ord_terms_` thuộc nhóm hành động thương mại (`laHanhDongThuongMai`); ẩn khỏi lịch sử đơn của Đối tác.
  ord_terms_backfilled: { label: "Lấy hoa hồng theo bảng mức", group: "order" },
  // Sổ tiền lượt 1 (ADR-0025, ADR-0026) — `detail` không SĐT, không số tiền chi tiết (kế hoạch §3.4).
  order_delivered: { label: "Đối tác đã trả đủ", group: "order" },
  order_completed: { label: "Hoàn thành", group: "order", ghiTien: true },
  payment_recorded: { label: "Nhập khoản thu", group: "order" },
  // ADR-0196 — ảnh biên lai chuyển khoản (nhật ký chỉ mã ảnh, không khoá kho, không nội dung).
  payment_proof_added: { label: "Gửi ảnh biên lai chuyển khoản", group: "order" },
  payment_proof_viewed: { label: "Mở ảnh biên lai chuyển khoản", group: "order" },
  payment_proof_purged: { label: "Gỡ hoặc quyết xoá ảnh biên lai chuyển khoản", group: "order" },
  payment_proof_purge_retried: { label: "Chạy lại xoá ảnh biên lai khỏi kho", group: "system" },
  // ADR-0232 — Ảnh bàn giao. Chi tiết chỉ mang mã ảnh (8 ký tự đầu), không ghi chú, không lý do ẩn, không khoá kho.
  handover_photo_added: { label: "Gửi ảnh bàn giao", group: "order" },
  handover_photo_list_viewed: { label: "Xem các ảnh bàn giao của đơn", group: "order" },
  handover_photo_viewed: { label: "Mở ảnh bàn giao", group: "order" },
  handover_photo_hidden: { label: "Ẩn ảnh bàn giao", group: "order" },
  handover_photo_erasure_marked: { label: "Đánh dấu ảnh bàn giao vào yêu cầu xoá", group: "order" },
  handover_photo_purged: { label: "Xoá ảnh bàn giao", group: "order" },
  handover_photo_purge_retried: { label: "Chạy lại xoá ảnh bàn giao khỏi kho", group: "system" },
  // ADR-0182 phần B: khoản nộp của đại lý theo từng đơn.
  agent_remittance_recorded: { label: "Đại lý gửi khoản nộp kèm biên lai", group: "order" },
  agent_remittance_recorded_for: { label: "Ghi đối tác đã chuyển tiền", group: "order" }, // ADR-0246 Đ3: văn phòng ghi thay — nhãn = chữ nút NUT_GHI_THAY
  agent_remittance_confirmed: { label: "Kế toán xác nhận khoản nộp của đại lý", group: "order" },
  agent_remittance_rejected: { label: "Kế toán từ chối khoản nộp của đại lý", group: "order" },
  agent_remittance_proof_viewed: { label: "Mở ảnh biên lai khoản nộp", group: "order" },
  agent_remittance_proof_purged: { label: "Gỡ hoặc quyết xoá ảnh biên lai khoản nộp", group: "order" },
  // ADR-0060: dấu "đã nhập phần mềm kế toán" (bảng chỉ-thêm bil_accounting_entry) — detail = moTaDauNhap (số hoá đơn nguyên văn; lý do đã chặn dãy số dài).
  // Lịch sử đơn BỎ hai hành động này với người không qua ô accounting.entry.view; không vào hộp thông báo (v_aud_order_event là danh sách cho phép).
  order_accounting_entry_marked: { label: "Đánh dấu đã nhập phần mềm kế toán", group: "order", ghiTien: true },
  order_accounting_entry_unmarked: { label: "Bỏ đánh dấu đã nhập phần mềm kế toán", group: "order", ghiTien: true },
  ledger_company_received: { label: "Xác nhận công ty đã nhận", group: "ledger", ghiTien: true },
  // Sổ đại lý đợt 2 (ADR-0132 điều 2): Kế toán xác nhận khoản khách trả cho bên đặt / tại quầy nhà cung cấp — không detail (không tên bên kia, không số).
  ledger_counterparty_confirmed: { label: "Xác nhận bên kia đã nhận", group: "ledger", ghiTien: true },
  // ADR-0287 mục 5: Kế toán xác nhận tiền mặt nhân viên đã thu ở đơn theo luật sổ mới — không detail (không tên, không số). Nhãn tạm.
  ledger_staff_cash_confirmed: { label: NHAN_NHAT_KY_XAC_NHAN_TIEN_MAT, group: "ledger", ghiTien: true },
  ledger_settlement: { label: "Ghi nộp / trả tiền", group: "ledger", ghiTien: true },
  ledger_refund: { label: "Ghi hoàn khách", group: "ledger", ghiTien: true },
  ledger_adjustment: { label: "Ghi điều chỉnh sổ", group: "ledger" },
  // ADR-0115 đợt 1 (migration 0094): điều chỉnh công nợ cần người thứ hai duyệt. `ledger_adjustment` (trên) vẫn là dòng ghi SỐ DƯ TRƯỚC / SAU lúc DUYỆT. Các dòng dưới là
  // nguồn tin báo (ADR-0034; view v_aud_ledger_event — chỉ khoá, KHÔNG detail): `target` là khoá NGƯỜI NHẬN (yêu cầu mới / rút = ('ledger', mã yêu cầu), người nhận tính lúc
  // đọc theo ô `ledger.adjust.approve`; duyệt / từ chối = ('staff', người tạo); "đổi số dư của bạn" = ('staff', nhân viên bị đổi)). `detail` chỉ lý do đã che dãy số dài.
  ledger_adjustment_requested: { label: "Gửi yêu cầu điều chỉnh sổ", group: "ledger" },
  ledger_adjustment_approved: { label: "Duyệt yêu cầu điều chỉnh sổ", group: "ledger" },
  ledger_adjustment_rejected: { label: "Từ chối yêu cầu điều chỉnh sổ", group: "ledger" },
  ledger_adjustment_withdrawn: { label: "Rút yêu cầu điều chỉnh sổ", group: "ledger" },
  ledger_adjustment_affected: { label: "Điều chỉnh đổi số dư của một người có tài khoản", group: "ledger" },
  ledger_receipt_replaced: { label: "Sửa khoản thu đã ghi", group: "ledger", ghiTien: true },
  ledger_receipt_collector_changed: { label: "Báo người thu tiền: khoản thu đã được sửa", group: "ledger" }, // ADR-0088 đ2: nguồn tin, khoá = tài khoản nhận
  ledger_duplicate_overridden: { label: "Vẫn ghi dù có cảnh báo trùng", group: "ledger" }, // ADR-0092 đ6, đ6a: detail = lý do của người bỏ qua
  attribution_requested: { label: "Đề nghị hoàn, bồi thường", group: "ledger" }, // ADR-0116
  attribution_ruled: { label: "Quyết định ai chịu", group: "ledger" },
  attribution_posted: { label: "Ghi tiền theo quyết định", group: "ledger", ghiTien: true },
  attribution_reassigned: { label: "Chuyển nợ sang bên chịu mới", group: "ledger" },
  attribution_reversed: { label: "Huỷ hoặc giảm khoản phải chịu", group: "ledger", ghiTien: true },
  attribution_responded: { label: "Bên chịu phản hồi", group: "ledger" },
  ledger_reversal: { label: "Huỷ một dòng sổ tiền", group: "ledger", ghiTien: true },
  // ADR-0092 Đ6 (migration 0088): gắn mã giao dịch ngân hàng vào khoản thu — target = khoản thu (`ledger`, id khoản thu); `detail` = "gắn mã giao dịch ngân hàng"
  // (chữ cố định); KHÔNG chép mã giao dịch, không số tài khoản.
  ledger_bank_txn_linked: { label: "Gắn mã giao dịch ngân hàng", group: "ledger" },
  // ADR-0089 (cọc đơn huỷ — migration 0079): duyệt / huỷ duyệt / chi / chuyển / đã hoàn ngoài hệ thống. Không số tiền trong detail (chỉ lý do).
  deposit_refund_approved: { label: "Duyệt hoàn thu trước", group: "ledger" },
  deposit_transfer_approved: { label: "Duyệt chuyển tiền sang đơn mới", group: "ledger" },
  deposit_approval_voided: { label: "Huỷ duyệt hoàn thu trước", group: "ledger" },
  deposit_refund_paid: { label: "Ghi chi hoàn thu trước", group: "ledger", ghiTien: true },
  deposit_transferred_out: { label: "Chuyển tiền sang đơn mới", group: "ledger", ghiTien: true },
  deposit_transferred_in: { label: "Nhận tiền chuyển từ đơn huỷ", group: "ledger", ghiTien: true },
  deposit_outside_recorded: { label: "Ghi đã hoàn ngoài hệ thống", group: "ledger" },
  deposit_outside_confirmed: { label: "Xác nhận đã hoàn ngoài hệ thống", group: "ledger" },
  deposit_outside_rejected: { label: "Từ chối dòng đã hoàn ngoài hệ thống", group: "ledger" },
  // Sổ đại lý đợt 1 (ADR-0077, ADR-0078 B1; module pricing): thêm / đóng dòng mức hoa hồng và điều khoản người bán — `order_id` NULL; `detail` = mô tả lời thường
  // ("<đối tượng> · <phạm vi> · <mức>"), KHÔNG SĐT, không tiền khách.
  prc_commission_rule_added: { label: "Thêm mức hoa hồng", group: "ledger" },
  prc_commission_rule_closed: { label: "Ngừng mức hoa hồng", group: "ledger" },
  // ADR-0238 Phần 3 (Task 3): Xoá / Khôi phục mức hoa hồng — targetType "ledger", targetId = mã dòng mức, detail = lý do. Khác «huỷ» (`prc_commission_rule_voided` — thay dòng nhập sai).
  prc_commission_rule_trashed: { label: "Xoá mức hoa hồng", group: "ledger" },
  prc_commission_rule_restored: { label: "Khôi phục mức hoa hồng", group: "ledger" },
  prc_supply_term_added: { label: "Thêm điều khoản nhà cung cấp", group: "ledger" },
  prc_supply_term_closed: { label: "Ngừng điều khoản nhà cung cấp", group: "ledger" },
  // ADR-0117 lần 1: Kế toán / Quản trị / Toàn quyền thêm, tắt, bật LOẠI ĐỐI TÁC — `detail` = tên loại (đã cấm số điện thoại / email trong tên), không mã thô.
  prc_partner_type_added: { label: "Thêm vai người dùng", group: "ledger" },
  prc_partner_type_off: { label: "Tắt vai người dùng", group: "ledger" },
  prc_partner_type_on: { label: "Bật lại vai người dùng", group: "ledger" },
  // Mã định danh 5.26 (đặc tả 2026-10-31 §3): đổi tên — `detail` = «cũ» → «mới»; sửa ghi chú — `detail` = tên loại, KHÔNG chép nội dung ghi chú (chữ tự do, dễ lọt thông tin cá nhân).
  // Mọi dòng `prc_partner_type_*` từ bản này ghi `target_type = 'ledger'`, `target_id` = mã loại.
  prc_partner_type_renamed: { label: "Đổi tên vai người dùng", group: "ledger" },
  prc_partner_type_note: { label: "Sửa ghi chú vai người dùng", group: "ledger" },
  // ADR-0146 Đ5: Bán hàng / Quản trị / Toàn quyền thêm và kết thúc LUẬT BÁN theo loại đối tác — `detail` = tên + mã loại, phạm vi (mã dịch vụ / mã nhóm / mã đặc điểm = mã giá trị),
  // ngày (ADR-0146 Đ5 «nhật ký ghi mã loại, mã nhóm hoặc dịch vụ, ngày»); không thông tin cá nhân.
  prc_sales_block_added: { label: "Thêm luật bán", group: "ledger" },
  prc_sales_block_ended: { label: "Kết thúc luật bán", group: "ledger" },
  // ADR-0117 lần 2: mức TA dùng chung — `detail` = tên mức / «tên loại → tên mức · từ … đến …» (tên đã cấm số điện thoại / email), không mã thô. Dòng của mức đi qua
  // `prc_commission_rule_added` / `_closed` (đối tượng «mức TA <tên>»).
  // ADR-0238 Phần 3 (Task 3): Xoá / Khôi phục vai trò (loại đối tác) — targetType "ledger", targetId = mã vai trò, detail = lý do (đã chặn SĐT, email, mã vé; «Không nêu lý do» khi trống).
  prc_partner_type_trashed: { label: "Xoá vai người dùng", group: "ledger" },
  prc_partner_type_restored: { label: "Khôi phục vai người dùng", group: "ledger" },
  prc_rate_tier_added: { label: "Thêm cấp độ đại lý", group: "ledger" },
  // ADR-0238 Phần 3 (Task 3): Xoá / Khôi phục cấp độ đại lý — targetType "ledger", targetId = mã cấp, detail = lý do (như vai trò).
  prc_rate_tier_trashed: { label: "Xoá cấp độ đại lý", group: "ledger" },
  prc_rate_tier_restored: { label: "Khôi phục cấp độ đại lý", group: "ledger" },
  prc_rate_tier_off: { label: "Khoá cấp độ đại lý", group: "ledger" },
  prc_rate_tier_on: { label: "Mở lại cấp độ đại lý", group: "ledger" },
  // Mã định danh 5.26: mọi dòng `prc_rate_tier_*` từ bản này ghi `target_type = 'ledger'`, `target_id` = mã cấp (`MT_…`).
  prc_rate_tier_renamed: { label: "Đổi tên cấp độ đại lý", group: "ledger" },
  prc_rate_tier_note: { label: "Sửa ghi chú cấp độ đại lý", group: "ledger" },
  prc_role_tier_set: { label: "Áp dụng cấp độ đại lý cho vai trò", group: "ledger" },
  prc_role_tier_closed: { label: "Ngừng áp dụng cấp độ đại lý cho vai trò", group: "ledger" },
  prc_party_tier_set: { label: "Chọn cấp riêng cho đối tác", group: "ledger" },
  prc_party_tier_closed: { label: "Ngừng áp dụng cấp riêng của đối tác", group: "ledger" },
  // ADR-0209 Đ4: đặt «Cấp cho đối tác tự đăng ký» của một loại (POST /api/pricing/cap-mac-dinh) — `target_type = 'ledger'`, `target_id` = mã loại; `detail` = «tên loại (mã) · cấp cũ → cấp mới»
  // (tên cấp hoặc «Theo cấp của vai trò»; không dữ liệu cá nhân). Lô duyệt phiếu ghi cấp đã áp qua `prc_party_tier_set` (người làm = người duyệt).
  prc_signup_tier_set: { label: "Đặt cấp cho đối tác tự đăng ký", group: "ledger" },
  // ADR-0148 Đ1: nút «Sửa» huỷ dòng chưa đơn nào chụp và thay hẳn bằng dòng mới (đi cùng `_added` / `_set` của dòng mới). `detail` = «sửa · dòng <cũ> → <mới> · huỷ dòng cũ» —
  // KHÔNG chép lý do sửa (lý do ở cột `change_reason` của dòng mới). Sửa dòng ĐÃ có đơn chụp đóng dòng cũ ⇒ đi qua `_closed`.
  prc_commission_rule_voided: { label: "Huỷ mức hoa hồng nhập sai (đã thay bằng dòng sửa)", group: "ledger" },
  prc_role_tier_voided: { label: "Huỷ lần áp dụng cấp độ đại lý cho vai trò (đã thay bằng dòng sửa)", group: "ledger" },
  prc_party_tier_voided: { label: "Huỷ cấp riêng của đối tác (đã thay bằng dòng sửa)", group: "ledger" },
  // ADR-0161 Đ3: Toàn quyền đổi GIỚI HẠN NHẬP mức hoa hồng (trần phần trăm, bước số tiền; POST /api/pricing/gioi-han-nhap) — `target_type = 'ledger'`, không gắn đơn;
  // `detail` = «trần 50% → 60% · bước 1.000đ → 1.000đ» (hai con số, không dữ liệu cá nhân). Đổi giới hạn không đổi dòng mức đã có hay đơn đã chụp.
  prc_entry_limit_changed: { label: "Đổi giới hạn nhập hoa hồng", group: "ledger" },
  // ADR-0147 Đ2, ADR-0203 ĐB1: bảng phí đưa đón (route /api/pricing/phi-don*) — `target_type = 'ledger'`. `detail` chỉ mã và số: «theo khách · 30.000đ · ZONE=BAC · từ 01/12/2026»,
  // «<chữ ký điều kiện> · kết thúc 31/12/2026», «áp dụng từ 01/12/2026» / «tắt phí đưa đón». Không tên, SĐT, email, MST.
  prc_transfer_fee_added: { label: "Thêm mức phí đưa đón", group: "ledger" },
  prc_transfer_fee_ended: { label: "Kết thúc mức phí đưa đón", group: "ledger" },
  prc_transfer_fee_start_set: { label: "Đặt ngày bắt đầu áp phí đưa đón", group: "ledger" },
  // ADR-0218 Đ1.4: Kế toán / Quản trị / Toàn quyền đặt hoặc kết thúc MỨC GIẢM phí đưa đón theo cấp (route /api/pricing/giam-phi-don*) — `target_type = 'ledger'`.
  // `detail` = «<tên cấp>: chưa đặt → 20.000đ từ 01/12/2026» / «<tên cấp> · kết thúc 30/11/2026». Chỉ tên cấp và số tiền; không tên người, SĐT, email, MST.
  prc_transfer_fee_discount_set: { label: "Đặt mức giảm phí đưa đón", group: "ledger" },
  prc_transfer_fee_discount_ended: { label: "Kết thúc mức giảm phí đưa đón", group: "ledger" },
  // ADR-0218 Đ2: Quản trị / Toàn quyền tạo và kết thúc CHƯƠNG TRÌNH MIỄN PHÍ đưa đón (route /api/pricing/chuong-trinh-phi-don*) — `target_type = 'ledger'`. `detail` = «<tên chương trình> · ngày đi từ … đến … ·
  // <phạm vi: tất cả dịch vụ / N dịch vụ / N đối tác> · gồm hoặc không gồm xe riêng» / «<tên> · kết thúc dd/mm/yyyy». Tên chương trình do người đặt, không tên khách, SĐT, email, MST.
  prc_transfer_fee_program_created: { label: "Tạo chương trình miễn phí đưa đón", group: "ledger" },
  prc_transfer_fee_program_ended: { label: "Kết thúc chương trình miễn phí đưa đón", group: "ledger" },
  // ADR-0168 Đ1: Toàn quyền đặt / ngừng hạn mức Trả sau của một đối tác (route /api/tra-sau/han-muc*) — `target_type = 'ledger'`, `target_id` = mã hồ sơ, không gắn đơn.
  // `detail` = «hạn mức 50.000.000 ₫ · 7 ngày» / «ngừng hạn mức» (số tiền và số ngày, KHÔNG tên, SĐT, email, MST, lý do tự do).
  credit_limit_set: { label: "Đặt hạn mức trả sau", group: "ledger" },
  credit_limit_stopped: { label: "Ngừng hạn mức trả sau", group: "ledger" },
  // ADR-0178 Đ1 mục 1: Toàn quyền đổi công tắc «Khách của đối tác trả cho Công ty» (POST /api/kenh-thu-doi-tac) — `target_type = 'ledger'`, `target_id` = 'kenh-thu-doi-tac'; `detail` = «Bật» / «Tắt».
  // ADR-0283 Đ1: Quản trị hệ thống đặt / dừng mốc bắt đầu luật sổ mới (POST /api/moc-so-luong-a) — `target_type = 'ledger'`, `detail` chỉ ngày. Nhãn TẠM, chờ chủ chọn chữ.
  ledger_basis_start_set: { label: NHAN_NHAT_KY_DAT_MOC, group: "ledger" },
  partner_channel_set: { label: "Đổi «Khách của đối tác trả cho Công ty»", group: "ledger" },
  // ADR-0178 Đ2 mục 1, ADR-0230 Đ1 mục 1: Toàn quyền đặt / đổi / gỡ dấu «Trả sau theo dịch vụ» (POST /api/tra-sau/dich-vu, …/go) — `target_type = 'ledger'`,
  // `target_id` = «<GROUP|SERVICE>:<mã>»; `detail` chỉ loại đích, mã, số giờ: «SERVICE T3D: trả 24 giờ, ân hạn 6 giờ» / «GROUP NTD». Không tên, SĐT, email, MST.
  service_credit_rule_set: { label: "Đặt Trả sau theo dịch vụ", group: "ledger" },
  service_credit_rule_removed: { label: "Gỡ Trả sau theo dịch vụ", group: "ledger" },
  // ADR-0237 Đ2: Quản trị, Quản lý bán hàng, Toàn quyền đặt / đổi / gỡ dấu «Trả lúc check-in» theo nhóm / dịch vụ (POST /api/tra-luc-checkin/dich-vu, …/go) — `target_type = 'ledger'`,
  // `target_id` = «<GROUP|SERVICE>:<mã>»; `detail` chỉ loại đích, mã, trước → sau: «SERVICE LAN: cho → không cho» / «GROUP DAO: chưa có dấu → cho» / «GROUP DAO: cho → gỡ dấu». Không tên, SĐT, email, MST.
  checkin_service_rule_set: { label: "Đặt Trả lúc check-in theo dịch vụ", group: "ledger" },
  checkin_service_rule_removed: { label: "Gỡ Trả lúc check-in theo dịch vụ", group: "ledger" },
  credit_ceiling_set: { label: "Đặt mức tối đa Quản trị được cấp", group: "ledger" },
  credit_tier_default_set: { label: "Đặt số gợi ý trả sau theo cấp", group: "ledger" },
  credit_due_extended: { label: "Ân hạn đơn trả sau", group: "order" },
  // ADR-0273 Đ1 mục 4 (iv): lệnh «Duyệt trả sau» của MỘT đơn — `order_id` = đơn; `detail` = công nợ lúc duyệt, hai mức trần và số giờ đã áp, hạn trả, cờ tự duyệt, lý do
  // (không SĐT, không email). Đ2 mục 5: đặt chính sách duyệt — `order_id` NULL; `detail` trước → sau.
  credit_order_approved: { label: "Duyệt trả sau", group: "order" },
  credit_approval_policy_set: { label: "Đổi cài đặt duyệt trả sau", group: "ledger" },
  // ADR-0278 Đ2 mục 3, 4: hạn trả của đơn duyệt lúc chờ vé được chụp khi đơn giữ đủ vé (hoặc tới ngày đi) — `order_id` = đơn; người làm = người của lần giữ vé, hoặc tác nhân
  // TINH_HAN_KHI_DU_VE (lượt Cron); `detail` = hai mốc và hai số giờ đã chụp lúc duyệt (không SĐT, không email). Nhãn theo chữ chủ chọn 19/12 (câu 2 — a).
  credit_due_set_on_tickets: { label: "Hạn trả: tính khi đủ vé", group: "order" },
  credit_due_soon_reminded: { label: "Nhắc đơn trả sau sắp tới hạn", group: "ledger" },
  credit_overdue_reminded: { label: "Nhắc đơn trả sau quá hạn", group: "ledger" },
  // Khoá sổ tháng (ADR-0080 D1; module ky-so — route ở billing): `order_id` NULL; `detail` = "Khoá sổ tháng MM/YYYY" (không tiền, không SĐT).
  ledger_period_closed: { label: "Khoá sổ tháng", group: "ledger" },
  // ADR-0187 Đ3 mức (a): Kế toán khác / Toàn quyền bấm «Đã soát» một dòng tiền có dấu «tự ghi đơn mình lập». target = ('ledger', id dòng nhật ký được soát); detail = nhãn hành động gốc.
  ledger_self_write_reviewed: { label: "Đã soát dòng tiền tự ghi đơn mình lập", group: "ledger" },
  order_handler_changed: { label: "Đổi Hướng dẫn viên", group: "order" },
  order_claimed: { label: "Hướng dẫn viên tự nhận đơn", group: "order" },
  // ADR-0030 điều 1 (nút Từ chối): người phụ trách tự trả đơn. `detail` = CHỈ nhãn lý do (danh sách đóng `ly-do-tu-choi.ts`) — không tên (Q2 (a), chủ 2026-10-23).
  order_handler_refused: { label: "Trả đơn (Từ chối)", group: "order" },
  // ADR-0032 (hạn mức Từ chối): `detail` CHỈ là số (chuỗi / tuần / mức / chế độ) — không tên, không SĐT. Ẩn ở cả hai lớp lịch sử rút gọn (G3 kế hoạch
  // 2026-10-23): Toàn quyền đọc ở trang Nhật ký. `refuse_limit_hit` gắn đơn đang Từ chối; hai hành động sau không gắn đơn.
  refuse_limit_hit: { label: "Chạm hạn mức Từ chối", group: "order" },
  booker_changed: { label: "Đổi khách", group: "order" },
  // ADR-0284 Đ4 mục 6: sửa «khách đã trả đối tác», «nhờ thu hộ» của đơn theo luật sổ mới. Nhãn = tên nút chủ chốt (Đ11); `detail` trước → sau.
  customer_paid_changed: { label: "Sửa tiền khách đã trả", group: "order" },
  exported_png: { label: "Xuất PNG", group: "order" },
  exported_pdf: { label: "Xuất PDF", group: "order" },
  staff_created: { label: "Tạo tài khoản", group: "staff" },
  staff_updated: { label: "Sửa hồ sơ nhân viên", group: "staff" },
  staff_suspended: { label: "Ngưng tài khoản", group: "staff" },
  staff_reactivated: { label: "Kích hoạt lại tài khoản", group: "staff" },
  staff_role_changed: { label: "Đổi vai trò", group: "staff" },
  refuse_counter_reset: { label: "Đặt lại số lần Từ chối", group: "staff" }, // ADR-0032 điều 7: đích = hồ sơ (một người) hoặc không đích (tất cả); không tên trong detail
  pin_reset: { label: "Đặt lại PIN", group: "staff" },
  pin_changed: { label: "Đổi PIN", group: "staff" },
  login_email_set: { label: "Đặt email đăng nhập", group: "staff" }, // ADR-0259 Đ5: chính chủ thêm / đổi email đăng nhập; chi tiết chỉ «thêm» hoặc «đổi», KHÔNG địa chỉ. Mã và nhãn chờ chủ chọn.
  passkey_added: { label: "Bật đăng nhập Face ID", group: "staff" },
  passkey_removed: { label: "Gỡ đăng nhập Face ID", group: "staff" },
  pin_set_by_passkey: { label: "Đặt PIN mới bằng Face ID", group: "staff" },
  pin_reset_by_email: { label: "Đặt lại mã PIN qua email", group: "staff" }, // ADR-0263 Đ4: chính chủ, qua mã gửi tới email đăng nhập; không chi tiết (không email, không mã). Nhãn chờ chủ chọn.
  login_unlocked: { label: "Mở khoá đăng nhập", group: "staff" },
  staff_synced: { label: "Đồng bộ nhân viên từ Sheet", group: "staff" },
  permission_changed: { label: "Đổi quyền tài khoản", group: "staff" },
  account_roles_changed: { label: "Đổi vai trò và quyền tài khoản", group: "staff" },
  // ADR-0238 Phần 2 (Task 3): Xoá / Khôi phục tài khoản (một lô kèm hồ sơ gắn tài khoản) và hồ sơ không tài khoản — `detail` chỉ lý do (đã chặn SĐT, email, mã vé); đích = mã bản ghi.
  // Nhãn CHỜ CHỦ CHỌN (khuôn «Xoá đơn» / «Khôi phục đơn»; Task 7 khai bảng tham chiếu). Xoá tài khoản KHÔNG ghi `staff_suspended` (tin «ngưng tài khoản giữ tiền» — ADR-0238 Đ6).
  staff_trashed: { label: "Xoá tài khoản", group: "staff" },
  staff_restored: { label: "Khôi phục tài khoản", group: "staff" },
  party_trashed: { label: "Xoá hồ sơ", group: "party" },
  party_restored: { label: "Khôi phục hồ sơ", group: "party" },
  party_created: { label: "Tạo hồ sơ", group: "party" },
  party_updated: { label: "Sửa hồ sơ", group: "party" },
  party_contact_changed: { label: "Đổi thông tin liên hệ", group: "party" },
  party_role_added: { label: "Thêm vai trò hồ sơ", group: "party" },
  // ADR-0250 Đ2: lô lưu đơn mở loại «Khách lẻ» cho hồ sơ có sẵn (chi tiết: mã loại; không tên, không số).
  party_partner_type_added_on_order: { label: "Thêm đối tác khi lập đơn", group: "party" },
  party_role_ended: { label: "Kết thúc vai trò hồ sơ", group: "party" },
  party_relationship_changed: { label: "Đổi quan hệ hồ sơ", group: "party" },
  // ADR-0068: gộp hồ sơ — HAI dòng (hồ sơ phụ + hồ sơ chính), `detail` chỉ tên hai hồ sơ + số dòng chuyển theo loại (KHÔNG SĐT, email, số giấy tờ).
  party_merged: { label: "Gộp hồ sơ", group: "party" },
  // ADR-0040 D2: giấy tờ của người — `detail` KHÔNG BAO GIỜ chứa số giấy tờ, nơi cấp (chiTietNhatKy của src/modules/parties/giay-to.ts).
  party_document_added: { label: "Thêm giấy tờ của người", group: "party" },
  party_document_renewed: { label: "Gia hạn giấy tờ của người", group: "party" },
  party_document_corrected: { label: "Sửa chỗ nhập sai giấy tờ của người", group: "party" },
  party_document_number_viewed: { label: "Xem đủ số giấy tờ", group: "party" },
  // ADR-0123 (kho tệp hồ sơ, lát H-2 Gói 2): `detail` CHỈ MÃ — "<tên loại giấy tờ> · tệp <mã tệp>" / "tệp <mã> · <mã lý do>"; KHÔNG tên tệp gốc, khoá kho, băm.
  party_attachment_added: { label: "Thêm ảnh giấy tờ", group: "party" },
  party_attachment_viewed: { label: "Mở ảnh giấy tờ", group: "party" },
  party_attachment_purged: { label: "Quyết xoá ảnh giấy tờ khỏi kho", group: "party" },
  party_attachment_purge_retried: { label: "Chạy lại xoá ảnh khỏi kho", group: "system" },
  // ADR-0124, ADR-0126 đ1 (lát H-3 Gói 2): `detail` CHỈ MÃ / NHÃN — "phiên bản <n>", "phiếu <mã> · <nhãn loại>[ · <tên loại giấy tờ>]"; KHÔNG ngày sinh, địa chỉ, số, nơi cấp,
  // chữ chính sách (Hiến chương 5.20).
  privacy_policy_published: { label: "Đăng chính sách riêng tư", group: "system" },
  privacy_consent_given: { label: "Đồng ý chính sách riêng tư", group: "party" },
  privacy_consent_withdrawn: { label: "Rút đồng ý chính sách riêng tư", group: "party" },
  self_submission_created: { label: "Gửi phiếu tự khai hồ sơ", group: "party" },
  self_submission_withdrawn: { label: "Rút phiếu tự khai hồ sơ", group: "party" },
  self_submission_accepted: { label: "Chấp nhận phiếu tự khai hồ sơ", group: "party" },
  self_submission_rejected: { label: "Từ chối phiếu tự khai hồ sơ", group: "party" },
  party_erasure_requested: { label: "Gửi yêu cầu xoá dữ liệu", group: "party" },
  party_erasure_withdrawn: { label: "Rút yêu cầu xoá dữ liệu", group: "party" },
  party_erased: { label: "Thực hiện yêu cầu xoá dữ liệu", group: "party" },
  party_erasure_rejected: { label: "Từ chối yêu cầu xoá dữ liệu", group: "party" },
  party_erasure_retried: { label: "Chạy lại việc xoá dữ liệu", group: "system" },
  sessions_anonymized: { label: "Ẩn danh IP và thông tin máy đã đăng xuất", group: "system" }, // ADR-0126 đ8: chỉ số phiên + mốc kết thúc, KHÔNG IP / User-Agent
  self_submission_number_viewed: { label: "Xem đủ số giấy tờ của phiếu tự khai", group: "party" },
  // ADR-0207 Đ6 (đợt 1 Task 6): xác minh phiếu đăng ký đối tác. target_type 'party' (KHÔNG 'staff' — không chạm tài khoản, view v_aud_cham_tai_khoan), target_id = mã phiếu (DK_…), không phải mã hồ sơ.
  // `detail` CHỈ mã mục / mã lý do / tên loại giấy tờ — KHÔNG SĐT, email, số giấy tờ, ngày sinh, địa chỉ, khoá kho.
  registration_item_concluded: { label: "Kết luận một mục của phiếu đăng ký", group: "party" },
  registration_verified: { label: "Xác minh đạt phiếu đăng ký", group: "party" },
  registration_supplement_requested: { label: "Yêu cầu bổ sung phiếu đăng ký", group: "party" },
  registration_rejected: { label: "Từ chối phiếu đăng ký", group: "party" },
  // ADR-0264 Đ2: Xoá / Khôi phục phiếu đăng ký (Thùng rác) — `detail` chỉ mã phiếu + lý do (đã chặn SĐT, email, mã vé); không tên, liên hệ. Nhãn CHỜ CHỦ CHỌN (khuôn «Xoá hồ sơ»).
  // ADR-0264 Đ1: người xác minh sửa thay bản khai (thêm bản mới) — `detail` mã phiếu, số bản, TÊN Ô đã đổi, lý do; không giá trị, số, tên, liên hệ. Nhãn CHỜ CHỦ CHỌN.
  registration_edited_by_office: { label: "Văn phòng sửa thay phiếu đăng ký", group: "party" },
  registration_trashed: { label: "Xoá phiếu đăng ký", group: "party" },
  registration_restored: { label: "Khôi phục phiếu đăng ký", group: "party" },
  registration_number_viewed: { label: "Xem đủ số giấy tờ của phiếu đăng ký", group: "party" },
  registration_file_viewed: { label: "Mở ảnh của phiếu đăng ký", group: "party" },
  registration_approval_rejected: { label: "Từ chối duyệt phiếu đăng ký", group: "party" },
  registration_invite_resent: { label: "Gửi lại lời mời đặt PIN", group: "party" },
  // ADR-0207 Đ5 (rà soát cuối I-3): Nhân sự trả phiếu chờ duyệt về bước xác minh; detail CHỈ mã phiếu. ADR-0206 Đ13 (I-1): gửi lại thư báo chưa gửi được; detail CHỈ mã phiếu + mã loại thư.
  registration_returned_to_verification: { label: "Trả phiếu đăng ký về xác minh", group: "party" },
  registration_notice_resent: { label: "Gửi lại thư báo phiếu đăng ký", group: "party" },
  // ADR-0257 Đ4 (Task 6): hậu kiểm tài khoản do máy mở — người kết luận đứng tên; target như các dòng phiếu (target_type 'party', target_id = mã phiếu); detail CHỈ mã phiếu + kết luận + mã lý do —
  // KHÔNG SĐT, KHÔNG email. «Ngưng tài khoản» kèm câu ngưng sẵn có của staff trong cùng lô (Face ID gỡ ⇒ thêm dòng passkey_removed như lô ngưng của Quản lý tài khoản).
  registration_post_review_passed: { label: "Hậu kiểm tài khoản: Đạt", group: "party" },
  registration_post_review_supplement: { label: "Hậu kiểm tài khoản: Cần bổ sung", group: "party" },
  registration_post_review_suspended: { label: "Hậu kiểm tài khoản: Ngưng tài khoản", group: "party" },
  // ADR-0213 Đ6 (mốc B1, Task 10): quản trị tổ chức. target = hồ sơ TỔ CHỨC; acting_party_id = tổ chức (PF18). detail: mã hồ sơ người + mã lý do (văn phòng làm) — KHÔNG số điện thoại, KHÔNG email.
  org_manager_assigned: { label: "Giao người quản lý tổ chức", group: "party" },
  org_manager_transferred: { label: "Chuyển quyền quản lý", group: "party" },
  org_manager_removed: { label: "Gỡ người quản lý tổ chức", group: "party" },
  org_transfer_requested: { label: "Gửi yêu cầu chuyển quyền quản lý", group: "party" },
  org_member_removed: { label: "Gỡ thành viên tổ chức", group: "party" },
  org_member_left: { label: "Thành viên tự rời tổ chức", group: "party" },
  org_notice_resent: { label: "Gửi lại thư báo người quản lý cũ", group: "party" },
  // ADR-0213 Đ7 (mốc B2, Task 15): lời mời vào tổ chức. target = hồ sơ TỔ CHỨC; acting_party_id = tổ chức. detail: mã định danh lời mời (MV_…), mã hồ sơ người nhận — KHÔNG số điện thoại, KHÔNG mã.
  org_invite_created: { label: "Tạo lời mời vào tổ chức", group: "party" },
  org_invite_cancelled: { label: "Huỷ lời mời vào tổ chức", group: "party" },
  org_invite_accepted: { label: "Nhận lời mời vào tổ chức", group: "party" },
  // ADR-0213 Đ8 (mốc B2, Task 16): chế độ thành viên (đích hồ sơ tổ chức) và nháp của thành viên qua người quản lý (đích danh người nhận tin — target_type 'staff').
  org_member_mode_set: { label: "Đổi chế độ thành viên của tổ chức", group: "party" },
  order_member_submitted: { label: "Gửi người quản lý xác nhận", group: "order" },
  order_member_returned: { label: "Người quản lý trả lại đơn", group: "order" },
  order_member_forwarded: { label: "Người quản lý gửi đơn lên Tour Đảo", group: "order" },
  order_member_withdrawn: { label: "Rút lại yêu cầu gửi người quản lý", group: "order" }, // không phải tin (người quản lý thôi thấy nháp)
  // ADR-0207 Đ7 (đợt 1 Task 9): người được duyệt tự đặt PIN — do CHÍNH tài khoản mới đứng tên (không dùng staff_reactivated, để không ghi «chạm tài khoản» thay một người quản trị). target = phiếu.
  registration_activated: { label: "Tự đặt mã PIN, kích hoạt tài khoản", group: "party" },
  // ADR-0208 Đ8 (đợt 1 Task 9): tác nhân DON_PHIEU_DANG_KY ghi MỘT dòng mỗi lượt có việc; detail CHỈ các số đếm (KHÔNG mã phiếu, KHÔNG khoá kho, KHÔNG email).
  registration_cleanup_run: { label: "Dọn phiếu đăng ký", group: "party" },
  // ADR-0206 Đ9 (đợt 1 Task 12 vòng sửa 1): Toàn quyền bật / tắt «Nhận đăng ký mới» và chọn loại mở; detail CHỈ «Bật / Tắt» và mã loại (không dữ liệu cá nhân).
  registration_policy_set: { label: "Đổi công tắc nhận đăng ký mới", group: "system" },
  // ADR-0262: Quản trị hệ thống lưu «Nội dung trang giới thiệu»; detail CHỈ tên các ô đã đổi (không chép chữ người gõ — 5.12, 5.20).
  registration_intro_set: { label: "Sửa nội dung trang giới thiệu", group: "system" },
  party_document_catalog_changed: { label: "Sửa danh mục giấy tờ của người", group: "party" },
  // ADR-0108 đ2: cài / đổi tài khoản nhận tiền của công ty chủ — target = hồ sơ công ty; `detail` = "cài|đổi tài khoản nhận tiền" (chữ cố định); KHÔNG chép số tài khoản (5.12).
  party_bank_account_changed: { label: "Đổi tài khoản nhận tiền", group: "party" },
  vehicle_created: { label: "Thêm xe", group: "vehicle" },
  vehicle_updated: { label: "Sửa xe", group: "vehicle" },
  // Giấy tờ xe — `detail` mở đầu bằng biển số, KHÔNG số giấy tờ (một luật chung với giấy tờ của người — giả định G4).
  vehicle_document_added: { label: "Thêm giấy tờ xe", group: "vehicle" },
  vehicle_document_renewed: { label: "Gia hạn giấy tờ xe", group: "vehicle" },
  vehicle_document_corrected: { label: "Sửa chỗ nhập sai giấy tờ xe", group: "vehicle" },
  vehicle_document_type_changed: { label: "Sửa danh mục loại giấy tờ xe", group: "vehicle" },
  expiry_policy_changed: { label: "Đổi mốc nhắc giấy tờ sắp hết hạn", group: "vehicle" },
  // ADR-0055 VK2-A A6 (Đợt 3): khung bận của xe — `detail` = biển số + khung giờ VN + nhãn lý do; không dữ liệu cá nhân.
  vehicle_unavailability_added: { label: "Ghi lịch xe bận", group: "vehicle" },
  vehicle_unavailability_withdrawn: { label: "Rút lịch xe bận", group: "vehicle" },
  // ADR-0053 D9 (kế hoạch A4 T8, G-A4-20): tài xế báo bận / rút khung của CHÍNH mình — detail chỉ khoảng giờ (không lý do, không tên).
  driver_unavailability_added: { label: "Tài xế báo bận", group: "trip" },
  driver_unavailability_withdrawn: { label: "Tài xế rút khung bận", group: "trip" },
  // ADR-0049 D2 (lát 1.1): chính sách điều phối, điều kiện xuất bến, hạng bằng (Toàn quyền), danh mục lý do (Quản trị). `detail` chỉ mã, con số, nhãn
  // danh mục; không order_id, không target (khuôn expiry_policy_changed).
  dispatch_policy_changed: { label: "Đổi chính sách điều phối", group: "trip" },
  departure_rule_added: { label: "Thêm điều kiện cho xe chạy", group: "trip" },
  departure_rule_closed: { label: "Ngừng điều kiện cho xe chạy", group: "trip" },
  license_capacity_changed: { label: "Đổi số khách theo hạng bằng", group: "trip" },
  trip_reason_added: { label: "Thêm lý do điều phối", group: "trip" },
  trip_reason_updated: { label: "Sửa lý do điều phối", group: "trip" },
  // ADR-0054 D10.1 (+ ADR nháp nơi trả mặc định, đã duyệt 1/10): mẫu đưa đón theo dịch vụ — `detail` = mã dịch vụ, chế độ cũ → mới, giờ gợi ý, nơi trả mặc định
  // (TÊN điểm danh mục). Không order_id, không dữ liệu cá nhân.
  transfer_template_set: { label: "Đổi mẫu đưa đón của dịch vụ", group: "trip" },
  trip_passengers_synced: { label: "Sửa danh sách khách theo đơn", group: "trip" }, // R-P29 (chủ lần 16) — route `cap-nhat-khach`; detail chỉ mã chuyến, mã đơn, nhãn nguyên nhân, SỐ ghế (ADR-0104 Đ2.11)
  trip_stops_synced: { label: "Sửa điểm đón, trả theo đơn", group: "trip" }, // ADR-0050 VK1-B — route `cap-nhat-diem` (A13); detail chỉ mã đơn + tên nơi danh mục / "nơi tự do"
  // ADR-0104 Đ2.9: máy cập nhật chuyến theo đơn — một dòng mỗi KHÚC chuyến của lô đồng bộ (cùng lô với lệnh đơn); staff_id = người vừa sửa đơn; detail chỉ mã
  // chuyến, mã đơn, nhãn nguyên nhân cố định, số ghế trả / thêm (LC-18). KHÔNG phải một trong ba hành động tin có điều kiện (HANH_DONG_TIN_KHACH).
  trip_order_synced: { label: "Máy cập nhật chuyến theo đơn", group: "trip" },
  // ADR-0049 D1 (Task A13): lệnh KẾ HOẠCH của chuyến xe. orderId NULL, targetType "trip" (I17). "Sửa chuyến xe" mang tên `trip_edited` — `trip_updated`
  // đã là hành động của orders ("Sửa thông tin chuyến" của ĐƠN, nhóm order) nên không dùng lại (GA-37).
  trip_created: { label: "Tạo chuyến xe", group: "trip" },
  trip_edited: { label: "Sửa chuyến xe", group: "trip" },
  trip_cancelled: { label: "Huỷ chuyến xe", group: "trip" },
  trip_allocated: { label: "Xếp khách lên xe", group: "trip" },
  trip_allocation_removed: { label: "Rút khách khỏi xe", group: "trip" },
  trip_allocation_moved: { label: "Dời khách sang chuyến khác", group: "trip" },
  // ADR-0049 D1, D3 (Task A15): lệnh TIẾN ĐỘ — tài xế bấm hoặc văn phòng bấm thay (detail ghi "văn phòng bấm thay"; khai giờ: "xảy ra lúc HH:MM").
  trip_departed: { label: "Cho xe chạy", group: "trip" },
  trip_stop_arrived: { label: "Xe đã tới điểm", group: "trip" },
  trip_passenger_boarded: { label: "Đã đón khách", group: "trip" },
  trip_passenger_no_show: { label: "Khách vắng", group: "trip" },
  trip_passenger_cancelled_at_stop: { label: "Khách đã huỷ tại điểm", group: "trip" },
  trip_passenger_dropped: { label: "Đã trả khách", group: "trip" },
  trip_stops_reordered: { label: "Đổi thứ tự điểm khi đang chạy", group: "trip" },
  trip_ended: { label: "Kết thúc chuyến", group: "trip" },
  trip_ended_interrupted: { label: "Dừng chuyến giữa chừng", group: "trip" },
  // ADR-0052 D5 (Đợt 5): xe đang chạy — detail chỉ mã chuyến, mã đơn, SỐ người, nhãn lý do / tên nơi danh mục (không tên khách, không SĐT).
  trip_stop_added_running: { label: "Thêm điểm khi xe đang chạy", group: "trip" },
  trip_allocation_office_cancelled: { label: "Văn phòng báo huỷ khách", group: "trip" },
  // ADR-0052 D5b (Đợt 5 A-1b — chủ duyệt 5/10): tài xế bổ sung tên khách chưa có tên — detail mã chuyến, mã đơn, số người (không tên, năm sinh).
  trip_passenger_named: { label: "Tài xế bổ sung tên khách", group: "trip" },
  // ADR-0097 Đ2, Đ3 (gói A1, V3-B): văn phòng sửa sai bằng sự kiện điều chỉnh có lý do — detail: mã chuyến, mã đơn, "một suất A → B · nhãn lý do" / nhãn lý do
  // thu hồi (không tên khách, không SĐT — Đ2.6).
  trip_allocation_corrected: { label: "Văn phòng điều chỉnh kết quả khách", group: "trip" },
  trip_departure_revoked: { label: "Văn phòng thu hồi lệnh cho xe chạy", group: "trip" },
  // ADR-0184: cho xe chạy dù thiếu giấy tờ — detail: mã chuyến, biển số, tên + mã loại giấy, hạn, nhãn lý do, «có ghi chú» (KHÔNG ghi chú tự do, KHÔNG số giấy tờ — P5).
  trip_departure_waived: { label: "Cho chạy dù thiếu giấy tờ", group: "trip" },
  // ADR-0111 (gói A5): đề nghị chuyển khách giữa hai xe — target = chuyến ĐÍCH; detail chỉ mã hai chuyến, phạm vi, SỐ khách, nhãn lý do, mã điều kiện không
  // đạt (không tên khách, năm sinh, SĐT, chữ nơi gặp, khoá nơi — LC-18).
  trip_transfer_sent: { label: "Gửi đề nghị chuyển khách", group: "trip" },
  trip_transfer_withdrawn: { label: "Rút đề nghị chuyển khách", group: "trip" },
  trip_transfer_declined: { label: "Xe nhận không nhận khách", group: "trip" },
  trip_transfer_expired: { label: "Đề nghị chuyển khách hết giờ chờ", group: "trip" },
  trip_transfer_escalated: { label: "Đề nghị chuyển khách chờ văn phòng duyệt", group: "trip" },
  trip_transfer_confirmed: { label: "Chuyển khách sang xe khác", group: "trip" },
  trip_transfer_rejected: { label: "Văn phòng không duyệt đề nghị chuyển khách", group: "trip" },
  // ADR-0053 D8.4 (kế hoạch A4 T7, G-A4-20): tài xế từ chối chuyến mình đang lái trước hạn — detail: mã chuyến + mã lý do (không tên, không chữ tự do).
  trip_driver_refused: { label: "Tài xế từ chối chuyến", group: "trip" },
  // ADR-0051 GB1: mốc giờ hẹn của chặng — orderId NULL (I17); detail danh sách trắng (mã đơn, chiều, "giờ hẹn đón A → B", mã chuyến).
  trip_appt_called: { label: "Đã gọi báo khách giờ hẹn mới", group: "trip" },
  trip_appt_call_undone: { label: "Bỏ đánh dấu đã gọi báo", group: "trip" },
  // ADR-0057 T1 (kế hoạch Đợt 4 Task 4): bảng giá thuê xe — detail: tên nhà xe, tên tuyến / nhãn cỡ, số tiền, ngày hiệu lực (C10); không SĐT.
  // ADR-0057 T2 C10 (Task 10): Kế toán / Quản trị ghi chi phí chuyến xe thuê — detail: mã chuyến, tên nhà xe, tổng trước → sau, nhãn lý do; KHÔNG ghi chú (chữ tự do).
  trip_cost_adjusted: { label: "Điều chỉnh chi phí xe thuê", group: "trip" },
  trip_cost_reversed: { label: "Huỷ dòng chi phí xe thuê", group: "trip" },
  trip_cost_snapshot: { label: "Lấy lại giá bảng cho chuyến xe thuê", group: "trip" },
  trip_cost_agreed: { label: "Nhập giá thoả thuận chuyến xe thuê", group: "trip" },
  rental_rate_added: { label: "Thêm giá thuê xe", group: "trip" },
  rental_rate_closed: { label: "Kết thúc giá thuê xe", group: "trip" },
  route_saved: { label: "Lưu tuyến (bảng giá xe)", group: "trip" },
  vehicle_size_saved: { label: "Lưu cỡ xe (bảng giá xe)", group: "trip" },
  location_created: { label: "Thêm địa điểm", group: "location" },
  location_updated: { label: "Sửa địa điểm", group: "location" },
  location_zone_created: { label: "Thêm khu vực đón", group: "location" }, // ADR-0147 Đ1; detail «<mã> — <tên>»
  location_zone_updated: { label: "Sửa khu vực đón", group: "location" }, // detail «<mã> — <tên>», thêm « — ngưng» / « — bật lại» khi đổi trạng thái
  destination_created: { label: "Thêm điểm đến", group: "location" }, // ADR-0253 Đ1.4; detail «<tên>», target_id = mã điểm đến
  destination_updated: { label: "Sửa điểm đến", group: "location" }, // ADR-0253 Đ1.4; detail «<tên>: <trường> trước → sau; …»
  maintenance_changed: { label: "Đổi chế độ bảo trì", group: "system" },
  refuse_policy_changed: { label: "Đổi hạn mức Từ chối", group: "system" }, // ADR-0032 điều 7: «Chế độ: … → …; liên tiếp … → …; mỗi tuần … → …»
  // ADR-0061 điều 6: Toàn quyền bật / tắt "Dịch vụ nhập tay" (POST /api/cai-dat/nhap-tay) — không gắn đơn (orderId NULL); detail "Bật" / "Tắt".
  manual_service_policy_changed: { label: "Đổi công tắc dịch vụ nhập tay", group: "system" },
  pickup_slot_policy_changed: { label: "Đổi khung giờ đón", group: "system" },
  // ADR-0136 Đ1, Đ5: cờ «cần xác nhận» theo dịch vụ / nhóm, công tắc «nội bộ tự xác nhận» — `detail` ghi mã dịch vụ / nhóm (không dữ liệu khách).
  confirm_flag_changed: { label: "Đổi cờ cần xác nhận", group: "system" },
  confirm_policy_changed: { label: "Đổi công tắc tự xác nhận", group: "system" },
  // ADR-0142 Đ5: ba con số giờ hành chính của Bán hàng phụ trách (POST /api/cai-dat/ban-hang-phu-trach) — không gắn đơn; detail chỉ số.
  sales_policy_changed: { label: "Đổi cài đặt người phụ trách", group: "system" },
  // ADR-0154 Đ2.1: Toàn quyền bật / tắt «Ẩn thông tin khách khi đối tác đặt vé» (POST /api/cai-dat/an-thong-tin-khach) — không gắn đơn; detail «Bật …» / «Tắt …», không dữ liệu khách.
  partner_customer_policy_changed: { label: "Đổi công tắc ẩn thông tin khách", group: "system" },
  // ADR-0193 mục 1: Toàn quyền bật / tắt «Bắt buộc giờ đón cho đơn đối tác» (POST /api/cai-dat/bat-buoc-gio-don) — không gắn đơn; detail «Bật …» / «Tắt …», không dữ liệu khách.
  pickup_time_policy_changed: { label: "Đổi công tắc bắt buộc giờ đón", group: "system" },
  // ADR-0218 Đ3.4: Toàn quyền đổi «Hiện riêng phí đưa đón trên biên nhận khách lẻ» (POST /api/cai-dat/phi-don-bien-nhan) — không gắn đơn; detail «Bật …» / «Tắt …», không dữ liệu khách.
  receipt_fee_display_changed: { label: "Đổi công tắc hiện riêng phí đưa đón trên biên nhận", group: "system" },
  // ADR-0221 Đ1: Toàn quyền bật / tắt «Đối tác không nhập nơi đón» (POST /api/cai-dat/noi-don-doi-tac) — không gắn đơn; detail «Bật …» / «Tắt …», không dữ liệu khách.
  pickup_place_policy_changed: { label: "Đổi công tắc đối tác không nhập nơi đón", group: "system" },
  // ADR-0227 Đ1: Toàn quyền bật / tắt «Chặn đơn chưa có giờ đón khi sát ngày đón» (POST /api/cai-dat/chan-chua-gio-sat-ngay) — không gắn đơn; detail «Bật …» / «Tắt …».
  pickup_deadline_policy_changed: { label: "Đổi công tắc chặn đơn chưa có giờ đón", group: "system" },
  // ADR-0236 Đ2: Toàn quyền bật / tắt «Ô khách đặt cọc cho đối tác» (POST /api/cai-dat/o-dat-coc-doi-tac) — không gắn đơn; detail «Bật …» / «Tắt …».
  partner_deposit_field_policy_changed: { label: "Đổi công tắc ô khách đặt cọc cho đối tác", group: "system" },
  // ADR-0228 Đ1, Đ3: Toàn quyền bật / tắt «Đối tác không nhập danh sách hành khách» (POST /api/cai-dat/hanh-khach-doi-tac) và «Đơn đối tác không cần giờ đón» (POST /api/cai-dat/khong-can-gio-don)
  // — không gắn đơn; detail «Bật …» / «Tắt …», không dữ liệu khách.
  partner_passenger_policy_changed: { label: "Đổi công tắc đối tác không nhập danh sách hành khách", group: "system" },
  pickup_time_optional_policy_changed: { label: "Đổi công tắc đơn đối tác không cần giờ đón", group: "system" },
  // ADR-0228 Đ2: Toàn quyền bật / tắt «Đơn đối tác không cần đủ tên khách» (POST /api/cai-dat/mien-du-ten-doi-tac) — không gắn đơn, không dữ liệu khách.
  partner_manifest_exempt_policy_changed: { label: "Đổi công tắc đơn đối tác không cần đủ tên khách", group: "system" },
  // ADR-0069 điều 5 + Hiến chương 5.12: ai đổi cài đặt trợ lý Hỗ trợ lúc nào — detail chỉ nêu PHẦN đã đổi, KHÔNG nội dung lời dặn / ngữ cảnh.
  tro_ly_settings_changed: { label: "Đổi cài đặt trợ lý Hỗ trợ", group: "system" },
  // ADR-0087 điều 6: Toàn quyền đổi giao diện công ty — detail = các ô đổi (nhãn: cũ → mới), không dữ liệu cá nhân. KHÔNG im lặng (ADR-0038).
  giao_dien_changed: { label: "Đổi giao diện", group: "system" },
  // ADR-0194 đợt 1: Toàn quyền đổi chính sách hiện / ẩn / bắt buộc của một màn (POST /api/cai-dat/giao-dien, …/khoi-phuc) — không gắn đơn; detail chỉ mã màn, mã trường, quyền, chế độ (không giá trị cá nhân).
  ui_policy_changed: { label: "Đổi cài đặt hiển thị trường", group: "system" },
  // ADR-0047 §6 (Đợt 8): máy còn gửi thân đơn / thông tin chuyến KIỂU CŨ — dòng ĐẾM cho cổng cắt; order_id NULL, detail = nhãn màn hình, không nội dung thân.
  client_outdated_body: { label: "Máy dùng Nền tảng bản cũ", group: "system" },
  catalog_synced: { label: "Đồng bộ dịch vụ từ Sheet", group: "catalog" },
  catalog_overridden: { label: "Ghi đè giá dịch vụ", group: "catalog" },
  catalog_override_cleared: { label: "Bỏ ghi đè giá dịch vụ", group: "catalog" },
  catalog_hidden: { label: "Ngừng bán dịch vụ", group: "catalog" },
  catalog_unhidden: { label: "Mở bán lại dịch vụ", group: "catalog" },
  // ADR-0242 Đ2.5: Thêm / Sửa dịch vụ trên Nền tảng — targetId = mã dịch vụ, detail = các trường trước → sau (tiền qua money(); ghi chú, mô tả chỉ nói đã đổi). Nhãn CHỜ CHỦ CHỌN (ADR-0167).
  catalog_item_created: { label: "Thêm dịch vụ", group: "catalog" },
  catalog_item_updated: { label: "Sửa dịch vụ", group: "catalog" },
  catalog_source_migrated: { label: "Chuyển danh mục sang Nền tảng", group: "catalog" }, // ADR-0242 Đ1.3: dành cho dòng nhật ký của lần chuyển — HIỆN migration 0201 KHÔNG ghi (bài acting-role (e), ADR-0180 Đ2; chờ chủ quyết, xem nhật ký thi công). Nhãn CHỜ CHỦ CHỌN (ADR-0167).
  // ADR-0238 Phần 3 (Task 2): Xoá / Khôi phục dịch vụ — targetType "catalog", targetId = mã dịch vụ, detail = lý do (đã chặn SĐT, email, mã vé; «Không nêu lý do» khi trống). Không tên khách.
  service_trashed: { label: "Xoá dịch vụ", group: "catalog" },
  service_restored: { label: "Khôi phục dịch vụ", group: "catalog" },
  // ADR-0247 (gói NỀN, 2026-12-08): Xoá / Khôi phục xe, giấy tờ xe, giấy tờ của hồ sơ (người, tổ chức), địa điểm — `detail` chỉ lý do (đã chặn SĐT, email, mã vé), KHÔNG số giấy tờ, KHÔNG
  // nơi cấp; đích = mã bản ghi (giấy tờ của hồ sơ: targetType "party", targetId = mã HỒ SƠ như các dòng `party_document_*` — mã dòng giấy tờ không vào nhật ký). Nhãn CHỜ CHỦ CHỌN
  // (khuôn «Xoá dịch vụ» / «Khôi phục dịch vụ»; gói GHÉP khai bảng tham chiếu).
  vehicle_trashed: { label: "Xoá xe", group: "vehicle" },
  vehicle_restored: { label: "Khôi phục xe", group: "vehicle" },
  vehicle_document_trashed: { label: "Xoá giấy tờ xe", group: "vehicle" },
  vehicle_document_restored: { label: "Khôi phục giấy tờ xe", group: "vehicle" },
  party_document_trashed: { label: "Xoá giấy tờ của người", group: "party" },
  party_document_restored: { label: "Khôi phục giấy tờ của người", group: "party" },
  party_org_document_trashed: { label: "Xoá giấy tờ của tổ chức", group: "party" },
  party_org_document_restored: { label: "Khôi phục giấy tờ của tổ chức", group: "party" },
  location_trashed: { label: "Xoá địa điểm", group: "location" },
  location_restored: { label: "Khôi phục địa điểm", group: "location" },
  // ADR-0267 bản một (2026-12-12): Xoá / Khôi phục chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ — `detail` là lý do (chuyến xe: «<mã chuyến> · <ngày chạy> —
  // <lý do>»; bốn loại còn lại: «<tên> — <lý do>»). Chuyến: targetType "trip", `order_id` NULL như mọi dòng `trip_*`. Nhãn chờ chủ chọn (khuôn «Xoá địa điểm» / «Khôi phục địa điểm»).
  trip_trashed: { label: "Xoá chuyến xe", group: "trip" },
  trip_restored: { label: "Khôi phục chuyến xe", group: "trip" },
  destination_trashed: { label: "Xoá điểm đến", group: "location" },
  destination_restored: { label: "Khôi phục điểm đến", group: "location" },
  location_zone_trashed: { label: "Xoá khu vực đón", group: "location" },
  location_zone_restored: { label: "Khôi phục khu vực đón", group: "location" },
  catalog_group_trashed: { label: "Xoá nhóm dịch vụ", group: "catalog" },
  catalog_group_restored: { label: "Khôi phục nhóm dịch vụ", group: "catalog" },
  ctl_attribute_trashed: { label: "Xoá đặc điểm dịch vụ", group: "catalog" },
  ctl_attribute_restored: { label: "Khôi phục đặc điểm dịch vụ", group: "catalog" },
  // ADR-0058 Đ3: nhóm dịch vụ — targetType "catalog". Nhóm: targetId NULL (mã nhóm máy sinh không lên trang Nhật ký), detail = tên / trước → sau.
  // Gán: targetId = mã dịch vụ, detail "Tour đảo → Thể thao biển" (tên; "Chưa phân loại" khi không nhóm), mỗi dịch vụ một dòng cùng lô.
  catalog_group_created: { label: "Thêm nhóm dịch vụ", group: "catalog" },
  catalog_group_updated: { label: "Sửa nhóm dịch vụ", group: "catalog" },
  catalog_group_assigned: { label: "Đổi nhóm của dịch vụ", group: "catalog" },
  ticket_flag_changed: { label: "Đổi ô Có vé", group: "catalog" }, // ADR-0174
  catalog_pause_added: { label: "Đặt Ngừng bán theo ngày", group: "catalog" }, // ADR-0220: detail = mã dịch vụ / tên nhóm + khoảng ngày
  catalog_pause_ended: { label: "Kết thúc Ngừng bán theo ngày", group: "catalog" },
  catalog_seasonal_added: { label: "Đặt giá mùa vụ", group: "catalog" }, // ADR-0229 Đ8: detail = mã dịch vụ / tên nhóm + khoảng ngày + mức tăng
  catalog_seasonal_approved: { label: "Duyệt giá mùa vụ", group: "catalog" },
  catalog_seasonal_ended: { label: "Kết thúc giá mùa vụ", group: "catalog" },
  catalog_seasonal_cap_set: { label: "Đặt mức tăng tối đa của giá mùa vụ", group: "catalog" }, // ADR-0229 Đ8: detail = số %
  catalog_price_policy_added: { label: "Đặt chính sách giá", group: "catalog" }, // ADR-0266 Đ1 mục 5: detail = tên nhóm + khoảng ngày + số dòng — không chép bảng giá
  catalog_price_policy_approved: { label: "Duyệt chính sách giá", group: "catalog" },
  catalog_price_policy_ended: { label: "Kết thúc chính sách giá", group: "catalog" },
  ticket_support_phone_changed: { label: "Đổi ô Hotline trên vé", group: "catalog" }, // ADR-0231: targetId = mã dịch vụ, detail «Dịch vụ <mã>: đặt hotline riêng | dùng hotline công ty» — KHÔNG chứa số
  ticket_source_changed: { label: "Đổi ô Vé do ai phát", group: "catalog" }, // ADR-0175 Đ1.2: targetId = mã dịch vụ, detail «Dịch vụ <mã>: Vé hãng ngoài | Vé Tour Đảo»
  ticket_source_group_changed: { label: "Đổi Vé do ai phát của nhóm", group: "catalog" }, // ADR-0230 Đ3: targetId = mã nhóm, detail «Nhóm <mã>: Vé hãng ngoài | Vé Tour Đảo»
  service_detail_changed: { label: "Sửa chi tiết dịch vụ", group: "catalog" }, // ADR-0201 Đ1: targetId = mã dịch vụ, detail chỉ nói trường nào đổi (không chép tên, mô tả)
  catalog_groups_seeded: { label: "Gieo nhóm dịch vụ", group: "catalog" }, // do migration 0055 ghi một lần (detail "gieo 14 nhóm, N dịch vụ")
  // ADR-0149 Đ1: ô «Được đón không» của một dịch vụ — targetId = mã dịch vụ, detail "Theo nhóm → Không đón" (nhãn; không dữ liệu cá nhân).
  catalog_service_transfer_set: { label: "Đổi đưa đón của dịch vụ", group: "catalog" },
  // ADR-0152 Đ1 (Hệ quả), Đ4 mục 3: đặc điểm dịch vụ — `detail` = tên đặc điểm / giá trị, cũ → mới, mã dịch vụ hoặc tên nhóm; không thông tin cá nhân. Tạo đặc điểm kèm giá trị
  // ghi HAI dòng (đặc điểm; danh sách giá trị — tiêu chí 1). Sửa tên / thứ tự / tắt / bật lại đi chung «…_updated» (khuôn catalog_group_updated: «đang dùng → đã tắt»).
  ctl_attribute_created: { label: "Thêm đặc điểm dịch vụ", group: "catalog" },
  ctl_attribute_updated: { label: "Sửa đặc điểm dịch vụ", group: "catalog" },
  ctl_attribute_value_created: { label: "Thêm giá trị đặc điểm", group: "catalog" },
  ctl_attribute_value_updated: { label: "Sửa giá trị đặc điểm", group: "catalog" },
  ctl_service_attribute_set: { label: "Đổi đặc điểm của dịch vụ", group: "catalog" },
  ctl_group_attribute_set: { label: "Đổi đặc điểm chung của nhóm", group: "catalog" },
  feedback_created: { label: "Gửi yêu cầu góp ý", group: "feedback" },
  feedback_replied: { label: "Trả lời yêu cầu góp ý", group: "feedback" },
  feedback_status_changed: { label: "Đổi trạng thái yêu cầu góp ý", group: "feedback" },
  feedback_assigned: { label: "Đổi người xử lý yêu cầu góp ý", group: "feedback" },
  // ADR-0119 điều 8: thành viên nhóm tự nhận việc; targetId = id phiếu, detail CHỈ mã phiếu (YC-…).
  feedback_claimed: { label: "Nhận việc yêu cầu hỗ trợ", group: "feedback" },
  // ADR-0119 điều 8: chuyển phiếu sang nhóm khác; targetId = id phiếu, detail CHỈ mã phiếu (YC-…) — không tên nhóm, không lý do (lý do là ghi chú nội bộ).
  feedback_team_changed: { label: "Chuyển nhóm yêu cầu hỗ trợ", group: "feedback" },
  // ADR-0127 (đợt 2a): đổi mức ưu tiên; targetId = id phiếu, detail CHỈ mã phiếu + mức cũ → mới (vd "YC-0007: NORMAL → URGENT") — không tiêu đề, không mã đơn.
  feedback_priority_changed: { label: "Đổi mức ưu tiên yêu cầu hỗ trợ", group: "feedback" },
  // ADR-0144: tệp kèm tin vé hỗ trợ — targetId = id phiếu; detail CHỈ mã phiếu (khi đã có) + mã tệp (+ mã lý do khi quyết xoá) — không tên tệp, không khoá kho,
  // không băm (N3), không nội dung. Mở tệp: một dòng mỗi lần, ghi TRƯỚC khi đọc kho (Hiến chương 5.22). Chạy lại: targetType "system", detail chỉ số đếm.
  feedback_attachment_added: { label: "Đính kèm tệp vào yêu cầu hỗ trợ", group: "feedback" },
  feedback_attachment_viewed: { label: "Mở tệp kèm yêu cầu hỗ trợ", group: "feedback" },
  feedback_attachment_purged: { label: "Gỡ hoặc quyết xoá tệp kèm yêu cầu hỗ trợ", group: "feedback" },
  feedback_attachment_purge_retried: { label: "Chạy lại xoá tệp vé hỗ trợ khỏi kho", group: "system" },
  // ADR-0119 (Vé hỗ trợ đợt 1): targetId = id nhóm; detail CHỈ mã nhóm (+ vai với thành viên) — KHÔNG tên/mô tả nhóm, KHÔNG tên người, SĐT.
  feedback_team_created: { label: "Tạo nhóm hỗ trợ", group: "feedback" },
  feedback_team_updated: { label: "Sửa nhóm hỗ trợ", group: "feedback" },
  feedback_team_member_changed: { label: "Đổi thành viên nhóm hỗ trợ", group: "feedback" },
  notice_sent: { label: "Gửi thông báo", group: "notice" },
  notice_revoked: { label: "Thu hồi thông báo", group: "notice" },
  notice_acknowledged: { label: "Xác nhận đã hiểu thông báo", group: "notice" },
  session_policy_changed: { label: "Đổi chính sách đăng nhập", group: "staff" }, // ADR-0085 điều 9: quyền đổi + giá trị mới + số máy/số người — KHÔNG tên, SĐT, IP
  role_grant_policy_changed: { label: "Đổi Quyền xoá theo vai trò", group: "staff" }, // ADR-0240 L2: vai trò, bật/tắt, số người thêm/bớt/đăng xuất — KHÔNG tên, SĐT; không gắn một tài khoản (chính sách chung)
  root_account_changed: { label: "Chuyển tài khoản gốc", group: "staff" }, // ADR-0270 Đ3: đối tượng = tài khoản gốc MỚI; người làm = tài khoản gốc cũ. Không chi tiết.
  session_revoked: { label: "Đăng xuất một máy đang đăng nhập", group: "staff" }, // ADR-0075 điều 8: ai gỡ, tài khoản bị gỡ (target), mã phiên (detail) — KHÔNG IP/User-Agent
  // ADR-0074 điều 5 (tự phục vụ): detail CHỈ loại yếu tố ("TOTP") — KHÔNG khoá, mã, mã dự phòng, email.
  mfa_enabled: { label: "Bật bảo mật hai lớp", group: "staff" },
  mfa_removed: { label: "Gỡ bảo mật hai lớp", group: "staff" },
  mfa_recovery_regenerated: { label: "Tạo bộ mã dự phòng mới", group: "staff" },
  // ADR-0074 điều 5 (kế hoạch Task 6): Quản trị/Toàn quyền tắt lớp hai của người khác — chỉ người làm (staff_id) + người bị tắt (target); KHÔNG email, mã, chi tiết.
  // KHÔNG thuộc SILENT_AUDIT_ACTIONS (vòng sửa 1: chưa có ADR duyệt cho nó im lặng) — hiện như mọi thao tác thường.
  // ADR-0180 Đ1: Toàn quyền bật / thoát chế độ "xem như vai khác". `detail` CHỈ là mã quyền của vai (ví dụ "SALES") — không SĐT, email, tên.
  acting_role_set: { label: "Bắt đầu xem như vai trò khác", group: "staff" },
  acting_role_cleared: { label: "Thoát chế độ xem như vai trò khác", group: "staff" },
  // ADR-0187 Đ2.3: người dùng đổi nút thanh dưới điện thoại của chính mình. `detail` = nhãn các trang đã chọn hoặc «Về mặc định» — không dữ liệu cá nhân. Tên AI chọn theo lời chủ 9/11 «không cần hỏi, làm theo phương án tốt nhất» — chờ chủ xem lại.
  bottom_tabs_changed: { label: "Đổi nút thanh dưới", group: "staff" },
  mfa_reset: { label: "Tắt bảo mật hai lớp của tài khoản", group: "staff" },
  // ADR-0121 đ4, đ7 + ADR-0125 đ5: TÊN đặt trước ở lát H-4 (chưa route nào ghi). Lát ADR-0121 PHẢI ghi đúng hai tên này, target_type 'staff', target_id = tài khoản,
  // staff_id = người làm, CÙNG LÔ với thay đổi — nếu không, vế "vĩnh viễn" của luật tách nhiệm vụ xác minh hở (view v_aud_cham_tai_khoan). KHÔNG chi tiết.
  mfa_grace_reopened: { label: "Mở lại đăng nhập 24 giờ khi chưa bật bảo mật hai lớp", group: "staff" },
  mfa_exception_set: { label: "Đặt ngoại lệ tạm bảo mật hai lớp", group: "staff" },
} as const satisfies Record<string, { label: string; group: AuditGroup; doiSoKhach?: true; ghiTien?: true }>;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

/** ADR-0062 Đ1-a: hành động mang cờ `doiSoKhach` — kiểu DẪN từ AUDIT_ACTIONS (tham số hành động của insertMoneyAdjustment chỉ nhận kiểu này). */
export type HanhDongDoiSoKhach = { [K in AuditAction]: (typeof AUDIT_ACTIONS)[K] extends { doiSoKhach: true } ? K : never }[AuditAction];
// `@__PURE__`: hằng tính lúc nạp tệp — không chú thích thì esbuild phải giữ cả bảng AUDIT_ACTIONS trong gói của MỌI trang có nhập tệp này (vd qua web/format.ts),
// làm gói trang Đơn hàng vượt trần (bài src/goi-trang-nhe.test.ts). Có chú thích: trang không dùng hằng thì bỏ được cả lời gọi lẫn bảng.
export const HANH_DONG_DOI_SO_KHACH: readonly HanhDongDoiSoKhach[] = /* @__PURE__ */ (() => (Object.keys(AUDIT_ACTIONS) as AuditAction[]).filter(
  (a): a is HanhDongDoiSoKhach => (AUDIT_ACTIONS[a] as { doiSoKhach?: true }).doiSoKhach === true,
))();

/**
 * ADR-0187 Đ3 mức (a): hành động mang cờ `ghiTien` — dòng nhật ký do các route của nhóm `O_GHI_TIEN` (ledger.write, payment.refund, order.complete,
 * accounting.entry.mark) ghi. `insertStatement` của audit tự gắn dấu «tự ghi đơn mình lập» khi hành động thuộc tập này VÀ người làm là người lập đơn.
 * KHÔNG gồm `payment_recorded` (dùng chung với luồng Bán hàng khai khoản thu đơn mình — không thuộc O_GHI_TIEN). Bài: src/shared/tach-nhiem-vu.test.ts.
 */
export type HanhDongGhiTien = { [K in AuditAction]: (typeof AUDIT_ACTIONS)[K] extends { ghiTien: true } ? K : never }[AuditAction];
export const HANH_DONG_GHI_TIEN: readonly HanhDongGhiTien[] = /* @__PURE__ */ (() => (Object.keys(AUDIT_ACTIONS) as AuditAction[]).filter(
  (a): a is HanhDongGhiTien => (AUDIT_ACTIONS[a] as { ghiTien?: true }).ghiTien === true,
))();

/** Loại đối tượng của một dòng nhật ký — trùng với nhóm hành động. */
export type AuditTargetType = AuditGroup;

/**
 * ADR-0038: thao tác "im lặng" — dòng nhật ký VẪN ghi, nhưng khi người làm đang giữ Toàn quyền thì chỉ Toàn quyền xem được ở trang Nhật ký
 * (GET /api/audit). Thêm/bớt hành động ở đây là đổi quyền xem → cần chủ dự án duyệt (ADR mới hoặc sửa ADR-0038).
 */
export const SILENT_AUDIT_ACTIONS = [
  "account_roles_changed",
  "permission_changed",
  "root_account_changed", // ADR-0270 Đ3: cùng loại với đổi quyền của Toàn quyền (vai ẩn, ADR-0042)
  "staff_role_changed",
  "maintenance_changed",
  "pin_reset",
  "passkey_removed",
  "session_policy_changed", // ADR-0085 điều 9
  "session_revoked", // ADR-0075 điều 8: cùng loại với pin_reset, passkey_removed
] as const satisfies readonly AuditAction[];

/**
 * Sổ đại lý đợt 1, bước K-a (luật "ai thấy tiền của ai" — Hiến chương K4; đặc tả đợt 1: "có quyền Đối tác là áp"): hành động mà `detail` chở MỨC thương mại (tỷ lệ,
 * đ/khách, người bán). Trang Nhật ký (`GET /api/audit`) bỏ các dòng này khi người xem giữ quyền Đối tác — kể cả tài khoản lai Toàn quyền + Đối tác — như lịch sử đơn
 * lọc `order_terms_*` (`laDongThuongMai`). Theo tiền tố (`order_terms_`, `ord_terms_` — chụp bù của sổ đại lý đợt 2 —, `prc_`): hành động mới cùng tiền tố tự vào. Danh sách dựng ở máy chủ (`audit/repository.ts`) — tính ở đầu tệp dùng chung
 * này kéo cả bảng nhãn vào gói giao diện (bài `src/goi-trang-nhe.test.ts`). Bài canh: `src/so-la-thuong-mai-toan-nen-tang.test.ts`.
 */
export const laHanhDongThuongMai = (a: string): boolean => a.startsWith("order_terms_") || a.startsWith("ord_terms_") || a.startsWith("prc_");

export const isAuditAction = (v: unknown): v is AuditAction => typeof v === "string" && Object.hasOwn(AUDIT_ACTIONS, v);

export const auditLabel = (a: AuditAction): string => AUDIT_ACTIONS[a].label;
