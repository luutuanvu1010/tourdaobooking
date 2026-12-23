// ADR-0250 (kế hoạch bản 3 Task 5): MỘT nguồn dữ liệu «cấp cho người mua mới» của bộ thử — e2e (tests/e2e/lib.mjs, run.mjs) và khung thử (tests/audit/harness.mjs) cùng dùng.
// Mặc định mới của mọi đơn thử là «có bên đặt người mua mới» (loại «Khách lẻ», mã LD_MUA_MOI): đơn đó là đơn đối tác, cần một cấp có mức «mọi dịch vụ» (Đ1 — thiếu mức thì
// đơn kẹt ở bước «Đối tác đã trả đủ»). Gieo: một cấp, gán cho loại LD_MUA_MOI, mức 0 % phạm vi «mọi dịch vụ». Chạy lại nhiều lần không sinh dòng thứ hai (mỗi câu có NOT EXISTS).
// Chỉ dữ liệu thử; không nới luật nào. Ngày bắt đầu 2020-01-01 để bài giả lập đồng hồ về quá khứ vẫn thấy mức.
export const CAP_NGUOI_MUA_MOI_THU = "MUA_MOI_THU";
const AT = "2020-01-01T00:00:00.000Z";
export const CAU_GIEO_CAP_NGUOI_MUA_MOI = [
  `INSERT INTO prc_rate_tier (code, name, name_key, created_at, created_by, updated_at, updated_by)
     SELECT '${CAP_NGUOI_MUA_MOI_THU}', 'Cấp thử người mua mới', 'cap thu nguoi mua moi', '${AT}', NULL, '${AT}', NULL
     WHERE NOT EXISTS (SELECT 1 FROM prc_rate_tier WHERE code = '${CAP_NGUOI_MUA_MOI_THU}');`,
  `INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
     SELECT 'gieo-mua-moi-gan-cap', 'LD_MUA_MOI', '${CAP_NGUOI_MUA_MOI_THU}', '2020-01-01', NULL, '${AT}', NULL, '${AT}', NULL
     WHERE NOT EXISTS (SELECT 1 FROM prc_role_tier WHERE role_type_code = 'LD_MUA_MOI' AND valid_to_date IS NULL);`,
  `INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, target_tier_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount,
       valid_from_date, valid_to_date, note, created_at, created_by, updated_at, updated_by)
     SELECT 'gieo-mua-moi-muc', NULL, NULL, '${CAP_NGUOI_MUA_MOI_THU}', 'ALL', NULL, NULL, 'RATE', 0, NULL, '2020-01-01', NULL, NULL, '${AT}', NULL, '${AT}', NULL
     WHERE NOT EXISTS (SELECT 1 FROM prc_commission_rule WHERE target_tier_code = '${CAP_NGUOI_MUA_MOI_THU}' AND scope = 'ALL' AND valid_to_date IS NULL);`,
].join("\n");
