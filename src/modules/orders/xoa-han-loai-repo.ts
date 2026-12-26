// MÁY SINH từ scripts/xoa-han/khai.mjs (ADR-0291): đừng sửa tay, sửa khai.mjs rồi chạy `node scripts/xoa-han/sinh.mjs` (bài src/xoa-han-loai-khai.test.ts so lại).
// Phần của orders trong lệnh «Xoá hẳn» từng loại ở «Dữ liệu đã xoá». Câu xoá, câu ghi rỗng KHÔNG nhận mã: chỉ chạm dòng của bản ghi đang có vé (`v_aud_purge_ticket`).
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanLoaiXoaHan } from "../../shared/xoa-han-loai-sql.ts";

const XOA_HAN_LOAI_DICH_VU_DEM = defineSql("orders", "xoa_han_loai_dich_vu_dem", "SELECT (SELECT count(*) FROM ord_checkin_service_rule WHERE target_kind = 'SERVICE' AND target_code = ?1) AS ord_checkin_service_rule");
const XOA_HAN_LOAI_DICH_VU_GAC = defineSql("orders", "xoa_han_loai_dich_vu_gac", "SELECT json_extract('{}', 'xoa_han_so_dong_doi') WHERE (SELECT count(*) FROM ord_checkin_service_rule WHERE target_kind = 'SERVICE' AND target_code = ?1) <> ?2");
const XOA_HAN_LOAI_DICH_VU__ORD_CHECKIN_SERVICE_RULE = defineSql("orders", "xoa_han_loai_dich_vu__ord_checkin_service_rule", "DELETE FROM ord_checkin_service_rule WHERE target_kind = 'SERVICE' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dich_vu')");
const XOA_HAN_LOAI_DICH_VU_CHAN = defineSql("orders", "xoa_han_loai_dich_vu_chan", "SELECT max((SELECT count(DISTINCT order_id) FROM order_service WHERE catalog_code = ?1), (SELECT count(DISTINCT order_id) FROM order_item WHERE catalog_code = ?1)) AS don");
const XOA_HAN_LOAI_DICH_VU_GAC_CHAN = defineSql("orders", "xoa_han_loai_dich_vu_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM order_service WHERE catalog_code = ?1) OR EXISTS (SELECT 1 FROM order_item WHERE catalog_code = ?1)");
const XOA_HAN_LOAI_NHOM_DICH_VU_DEM = defineSql("orders", "xoa_han_loai_nhom_dich_vu_dem", "SELECT (SELECT count(*) FROM ord_checkin_service_rule WHERE target_kind = 'GROUP' AND target_code = ?1) AS ord_checkin_service_rule");
const XOA_HAN_LOAI_NHOM_DICH_VU_GAC = defineSql("orders", "xoa_han_loai_nhom_dich_vu_gac", "SELECT json_extract('{}', 'xoa_han_so_dong_doi') WHERE (SELECT count(*) FROM ord_checkin_service_rule WHERE target_kind = 'GROUP' AND target_code = ?1) <> ?2");
const XOA_HAN_LOAI_NHOM_DICH_VU__ORD_CHECKIN_SERVICE_RULE = defineSql("orders", "xoa_han_loai_nhom_dich_vu__ord_checkin_service_rule", "DELETE FROM ord_checkin_service_rule WHERE target_kind = 'GROUP' AND target_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'nhom_dich_vu')");
const XOA_HAN_LOAI_MUC_CHAN = defineSql("orders", "xoa_han_loai_muc_chan", "SELECT (SELECT count(DISTINCT order_id) FROM ord_service_terms WHERE commission_rule_id = ?1) AS don");
const XOA_HAN_LOAI_MUC_GAC_CHAN = defineSql("orders", "xoa_han_loai_muc_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM ord_service_terms WHERE commission_rule_id = ?1)");
const XOA_HAN_LOAI_CAP_CHAN = defineSql("orders", "xoa_han_loai_cap_chan", "SELECT max((SELECT count(DISTINCT order_id) FROM order_item WHERE fee_tier_code = ?1), (SELECT count(DISTINCT order_id) FROM ord_service_terms WHERE commission_rule_id IN (SELECT r.id FROM v_prc_commission_rule r WHERE r.target_tier_code = ?1))) AS don");
const XOA_HAN_LOAI_CAP_GAC_CHAN = defineSql("orders", "xoa_han_loai_cap_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM order_item WHERE fee_tier_code = ?1) OR EXISTS (SELECT 1 FROM ord_service_terms WHERE commission_rule_id IN (SELECT r.id FROM v_prc_commission_rule r WHERE r.target_tier_code = ?1))");
const XOA_HAN_LOAI_LOAI_DOI_TAC_CHAN = defineSql("orders", "xoa_han_loai_loai_doi_tac_chan", "SELECT (SELECT count(DISTINCT order_id) FROM ord_service_terms WHERE commission_rule_id IN (SELECT r.id FROM v_prc_commission_rule r WHERE r.target_role_code = ?1)) AS don");
const XOA_HAN_LOAI_LOAI_DOI_TAC_GAC_CHAN = defineSql("orders", "xoa_han_loai_loai_doi_tac_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM ord_service_terms WHERE commission_rule_id IN (SELECT r.id FROM v_prc_commission_rule r WHERE r.target_role_code = ?1))");
const XOA_HAN_LOAI_HO_SO_CHAN = defineSql("orders", "xoa_han_loai_ho_so_chan", "SELECT max((SELECT count(*) FROM orders WHERE purged_at IS NULL AND (booker_party_id = ?1 OR acting_party_id = ?1 OR sales_invitee_party_id = ?1)), (SELECT count(*) FROM ord_member_submit WHERE org_party_id = ?1), (SELECT count(DISTINCT order_id) FROM ord_service_terms WHERE (beneficiary_party_id = ?1 OR seller_party_id = ?1 OR supplier_party_id = ?1))) AS don");
const XOA_HAN_LOAI_HO_SO_GAC_CHAN = defineSql("orders", "xoa_han_loai_ho_so_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM orders WHERE purged_at IS NULL AND (booker_party_id = ?1 OR acting_party_id = ?1 OR sales_invitee_party_id = ?1)) OR EXISTS (SELECT 1 FROM ord_member_submit WHERE org_party_id = ?1) OR EXISTS (SELECT 1 FROM ord_service_terms WHERE (beneficiary_party_id = ?1 OR seller_party_id = ?1 OR supplier_party_id = ?1))");
const XOA_HAN_LOAI_DIA_DIEM_CHAN = defineSql("orders", "xoa_han_loai_dia_diem_chan", "SELECT (SELECT count(DISTINCT order_id) FROM ord_transfer_leg WHERE (pickup_location_id = ?1 OR dropoff_location_id = ?1)) AS don");
const XOA_HAN_LOAI_DIA_DIEM_GAC_CHAN = defineSql("orders", "xoa_han_loai_dia_diem_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM ord_transfer_leg WHERE (pickup_location_id = ?1 OR dropoff_location_id = ?1))");
const XOA_HAN_LOAI_KHU_VUC_CHAN = defineSql("orders", "xoa_han_loai_khu_vuc_chan", "SELECT (SELECT count(DISTINCT order_id) FROM order_item WHERE fee_zone_code = ?1) AS don");
const XOA_HAN_LOAI_KHU_VUC_GAC_CHAN = defineSql("orders", "xoa_han_loai_khu_vuc_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM order_item WHERE fee_zone_code = ?1)");
const XOA_HAN_LOAI_DIEM_DEN_DEM = defineSql("orders", "xoa_han_loai_diem_den_dem", "SELECT (SELECT count(*) FROM ord_pickup_slot_policy WHERE destination_code = ?1) AS ord_pickup_slot_policy");
const XOA_HAN_LOAI_DIEM_DEN_GAC = defineSql("orders", "xoa_han_loai_diem_den_gac", "SELECT json_extract('{}', 'xoa_han_so_dong_doi') WHERE (SELECT count(*) FROM ord_pickup_slot_policy WHERE destination_code = ?1) <> ?2");
const XOA_HAN_LOAI_DIEM_DEN__ORD_PICKUP_SLOT_POLICY = defineSql("orders", "xoa_han_loai_diem_den__ord_pickup_slot_policy", "DELETE FROM ord_pickup_slot_policy WHERE destination_code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'diem_den')");
const XOA_HAN_LOAI_DIEM_DEN_CHAN = defineSql("orders", "xoa_han_loai_diem_den_chan", "SELECT (SELECT count(*) FROM orders WHERE purged_at IS NULL AND destination_code = ?1) AS don");
const XOA_HAN_LOAI_DIEM_DEN_GAC_CHAN = defineSql("orders", "xoa_han_loai_diem_den_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM orders WHERE purged_at IS NULL AND destination_code = ?1)");

export const xoaHanLoai: PhanLoaiXoaHan = {
  dich_vu: { dem: XOA_HAN_LOAI_DICH_VU_DEM, gac: XOA_HAN_LOAI_DICH_VU_GAC, xoa: [XOA_HAN_LOAI_DICH_VU__ORD_CHECKIN_SERVICE_RULE], chan: XOA_HAN_LOAI_DICH_VU_CHAN, gacChan: XOA_HAN_LOAI_DICH_VU_GAC_CHAN },
  nhom_dich_vu: { dem: XOA_HAN_LOAI_NHOM_DICH_VU_DEM, gac: XOA_HAN_LOAI_NHOM_DICH_VU_GAC, xoa: [XOA_HAN_LOAI_NHOM_DICH_VU__ORD_CHECKIN_SERVICE_RULE] },
  muc: { chan: XOA_HAN_LOAI_MUC_CHAN, gacChan: XOA_HAN_LOAI_MUC_GAC_CHAN },
  cap: { chan: XOA_HAN_LOAI_CAP_CHAN, gacChan: XOA_HAN_LOAI_CAP_GAC_CHAN },
  loai_doi_tac: { chan: XOA_HAN_LOAI_LOAI_DOI_TAC_CHAN, gacChan: XOA_HAN_LOAI_LOAI_DOI_TAC_GAC_CHAN },
  ho_so: { chan: XOA_HAN_LOAI_HO_SO_CHAN, gacChan: XOA_HAN_LOAI_HO_SO_GAC_CHAN },
  dia_diem: { chan: XOA_HAN_LOAI_DIA_DIEM_CHAN, gacChan: XOA_HAN_LOAI_DIA_DIEM_GAC_CHAN },
  khu_vuc: { chan: XOA_HAN_LOAI_KHU_VUC_CHAN, gacChan: XOA_HAN_LOAI_KHU_VUC_GAC_CHAN },
  diem_den: { dem: XOA_HAN_LOAI_DIEM_DEN_DEM, gac: XOA_HAN_LOAI_DIEM_DEN_GAC, xoa: [XOA_HAN_LOAI_DIEM_DEN__ORD_PICKUP_SLOT_POLICY], chan: XOA_HAN_LOAI_DIEM_DEN_CHAN, gacChan: XOA_HAN_LOAI_DIEM_DEN_GAC_CHAN },
};
