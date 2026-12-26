// Danh sách cột TIỀN ĐỒNG của cơ sở dữ liệu — MỘT nguồn (Hiến chương 5.1 «luật luôn đúng nằm ở cả máy chủ lẫn cơ sở dữ liệu», 5.4 «mỗi sự thật một nơi»;
// đặc tả docs/superpowers/specs/2026-12-08-ep-tien-la-so-nguyen-o-co-so-du-lieu.md). TỆP THUẦN: chỉ dữ liệu, không I/O.
// Hai nơi đọc: câu kiểm dữ liệu R-TIEN-1 (scripts/audit-checks.mjs) và bài src/tien-la-so-nguyen.test.ts (bài đó đỏ khi lược đồ có cột tên giống tiền mà chưa xếp vào
// một trong ba danh sách dưới đây — nên thêm cột tiền thì bài sẽ chỉ tới tệp này).
//
// THÊM CỘT TIỀN MỚI:
//   - cột mới (bảng mới, hoặc `ALTER TABLE … ADD COLUMN`): khai ngay `CHECK (cột IS NULL OR typeof(cột) = 'integer')` trong migration, rồi thêm vào COT_TIEN_CHECK;
//   - cột của bảng đã có mà chưa có rào: migration MỚI tạo trigger theo khuôn migrations/0202_tien_la_so_nguyen.sql (nhớ `DROP TRIGGER` rồi `CREATE TRIGGER` lại cái
//     `…_money_integer_update` để danh sách `UPDATE OF` có cột mới), rồi thêm vào COT_TIEN_TRIGGER.
// Cột số có tên giống tiền nhưng KHÔNG phải tiền đồng (tỷ lệ, số khách, cờ, đô la) thì ghi vào KHONG_PHAI_TIEN kèm lý do.

/**
 * Cột tiền của bảng có từ trước: rào bằng trigger `<bảng>_money_integer_insert` và `<bảng>_money_integer_update` (migration 0202).
 * Trigger chèn xét mọi cột tiền của dòng mới. Trigger sửa chỉ xét cột có giá trị ĐỔI (`NEW.cột IS NOT OLD.cột`): dòng mang giá trị hỏng có từ trước migration vẫn sửa
 * được các cột khác và sửa được chính cột đó về số nguyên, nhưng không ghi thêm được giá trị hỏng mới.
 */
export const COT_TIEN_TRIGGER = {
  // Sổ công nợ (module billing)
  bil_adjustment_request: ["amount", "cap_snapshot"],
  bil_agent_remittance: ["amount"],
  bil_attribution: ["amount"],
  bil_credit_limit: ["limit_amount"],
  bil_credit_setting: ["admin_limit_ceiling"],
  bil_credit_tier_default: ["limit_amount"],
  bil_debt_line: ["amount"],
  bil_deposit_approval: ["amount"],
  bil_outside_refund: ["amount"],
  bil_payment_receipt: ["amount"],
  bil_posting: ["due_snapshot", "gross_snapshot"],
  bil_receipt_bank_txn: ["transferred_amount"],
  bil_remittance_bank_txn: ["transferred_amount"],
  // Danh mục và giá đưa đón (module catalog)
  catalog_item: ["price_adult", "price_child", "price_senior", "price_infant"],
  ctl_service_transfer_price: ["per_pax_price", "private_price"],
  // Đơn (module orders)
  ord_service_terms: ["commission_per_pax"],
  ord_service_terms_pax: ["adult_amount", "child_amount", "senior_amount"],
  order_item: ["unit_price", "line_total", "catalog_price", "fee_base_price", "fee_tier_discount"],
  order_money_adjustment: ["subtotal_before", "subtotal_after"],
  orders: ["subtotal", "discount", "total", "deposit_amount", "remaining_amount", "declared_deposit"],
  // Mức hoa hồng, phí đưa đón, bước số tiền khi nhập (module pricing)
  prc_commission_rule: ["per_pax_amount"],
  prc_commission_rule_pax: ["adult_amount", "child_amount", "senior_amount"],
  prc_entry_limit_policy: ["amount_step"],
  prc_transfer_fee_rule: ["amount"],
  prc_transfer_fee_tier_discount: ["amount"],
  // Giá thuê xe và chi phí chuyến (module van-chuyen). Hai cột `amount` đã có `CHECK (amount = round(amount))` từ lúc tạo bảng, nhưng điều kiện đó còn nhận số thực
  // vượt cỡ số nguyên 64 bit (vd 1e30, vì 1e30 = round(1e30)) trong khi R-TIEN-1 coi giá trị ấy là vi phạm — nên cũng rào bằng trigger để lúc ghi và lúc soi cùng một luật.
  vc_rental_rate: ["amount"],
  vc_trip_cost_line: ["amount", "unit_amount_snapshot"],
};

/** Cột tiền đã có `CHECK (… typeof(cột) = 'integer' …)` ngay trong câu tạo bảng hoặc thêm cột — cách làm cho cột MỚI. */
export const COT_TIEN_CHECK = {
  ctl_seasonal_price: ["amount"],
  ctl_price_policy_line: ["price_adult", "price_child", "price_senior", "price_infant"], // ADR-0266 Đ1 mục 3, migration 0236
  order_item: ["base_price", "seasonal_increase"],
  bil_purged_bank_txn: ["transferred_amount", "purged_amount"], // ADR-0288, migration 0243
  bil_credit_approval_policy: ["order_ceiling", "party_ceiling"], // ADR-0273 Đ2 mục 6, migration 0239
  ord_credit_approval: ["debt_amount", "order_ceiling", "party_ceiling"], // ADR-0273 Đ1 mục 4, migration 0239 (bản chụp lúc duyệt)
  bil_posting: ["collected_snapshot"], // ADR-0283 Đ5: số thu hộ chụp trên phiếu chốt, migration 0242
  orders: ["collect_on_behalf_amount"], // ADR-0284 Đ3 mục 3 «nhờ Tour Đảo thu hộ», migration 0242
};

/** Cột số có tên giống tiền nhưng KHÔNG phải tiền đồng: `"<bảng>.<cột>": "<vì sao>"`. */
export const KHONG_PHAI_TIEN = {
  "bil_debt_line.agent_debt_basis": "dấu 0/1 «nộp theo công nợ đại lý» của dòng nộp (ADR-0280 Đ3 mục 3, migration 0241; cột có CHECK chỉ nhận 0 hoặc 1), không phải số tiền",
  "dk_intro_content.discount_max_percent": "phần trăm chiết khấu quảng cáo 1–100 trên trang /dang-ky (ADR-0262), không phải số tiền",
  "ord_confirm_request.transfer_fee_missing": "cờ 0/1 «thiếu phí đưa đón»",
  "ord_service_terms.commission_rate_bp": "tỷ lệ hoa hồng, phần vạn",
  "ord_service_terms.cost_rate_bp": "tỷ lệ giá vốn, phần vạn",
  "order_item.fee_return_pax": "số khách lượt về",
  "orders.company_collects_snapshot": "cờ 0/1 «công ty thu hộ»",
  "orders.partner_cash_only": "cờ 0/1 «đối tác chỉ trả tiền mặt»",
  "orders.booker_partner_snapshot": "cờ 0/1 «đơn đối tác» chụp lúc xác nhận (ADR-0250 Đ4, migration 0225)",
  "orders.transfer_fee_on_booker": "dấu 0/1 «phí đưa đón do bên đặt trả» (ADR-0251, migration 0224)",
  "prc_supply_term.cost_rate_bp": "tỷ lệ giá vốn, phần vạn",
  "tl_cai_dat.tran_thang_micro_usd": "trần chi phí trợ lý, phần triệu đô la",
  "tl_hoi_dap.chi_phi_micro_usd": "chi phí trợ lý, phần triệu đô la",
  "tl_luot_hoi.chi_phi_micro_usd": "chi phí trợ lý, phần triệu đô la",
  "vc_transfer_check.gia_tri": "số đo của một luật chuyển khách (số khách, số phút), không phải tiền",
  "vc_trip.rest_minutes_snapshot": "số phút nghỉ",
  "vc_trip_cost_line.passenger_capacity_snapshot": "số chỗ của xe",
  "vdt_setting.batch_limit": "số vé mỗi lô",
};

/**
 * Mọi cột tiền đồng, gộp hai cách rào, theo từng bảng (một bảng có thể có cột ở cả hai danh sách). Thứ tự bảng theo bảng chữ cái để câu kiểm dữ liệu ổn định.
 * @returns {{ bang: string, cot: string[] }[]}
 */
export function cotTienTheoBang() {
  /** @type {Map<string, string[]>} */
  const m = new Map();
  for (const nguon of [COT_TIEN_TRIGGER, COT_TIEN_CHECK]) for (const [bang, cot] of Object.entries(nguon)) m.set(bang, [...(m.get(bang) ?? []), ...cot]);
  return [...m.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([bang, cot]) => ({ bang, cot }));
}
