// MÁY SINH từ scripts/xoa-han/khai.mjs (ADR-0291): đừng sửa tay, sửa khai.mjs rồi chạy `node scripts/xoa-han/sinh.mjs` (bài src/xoa-han-loai-khai.test.ts so lại).
// Phần của locations trong lệnh «Xoá hẳn» từng loại ở «Dữ liệu đã xoá». Câu xoá, câu ghi rỗng KHÔNG nhận mã: chỉ chạm dòng của bản ghi đang có vé (`v_aud_purge_ticket`).
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanLoaiXoaHan } from "../../shared/xoa-han-loai-sql.ts";

const XOA_HAN_LOAI_DIA_DIEM_DOC = defineSql("locations", "xoa_han_loai_dia_diem_doc", "SELECT g.id AS ma FROM loc_location g JOIN loc_location_trash t ON t.location_id = g.id AND t.restored_at IS NULL WHERE g.id = ?1 AND g.purged_at IS NULL");
const XOA_HAN_LOAI_DIA_DIEM_RONG = defineSql("locations", "xoa_han_loai_dia_diem_rong", "UPDATE loc_location SET purged_at = ?1, name = '—', address = NULL, sort_order = 0, active = 0, quick_pick_order = NULL, zone_code = NULL, destination_code = (SELECT d.code FROM loc_destination d WHERE d.is_default = 1), created_at = ?1, created_by = NULL, updated_at = ?1, updated_by = ?2 WHERE id IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'dia_diem')");
const XOA_HAN_LOAI_DIA_DIEM_GAC_XONG = defineSql("locations", "xoa_han_loai_dia_diem_gac_xong", "SELECT json_extract('{}', 'xoa_han_chua_ghi_rong') WHERE NOT EXISTS (SELECT 1 FROM loc_location WHERE id = ?1 AND purged_at = ?2)");
const XOA_HAN_LOAI_KHU_VUC_CHAN = defineSql("locations", "xoa_han_loai_khu_vuc_chan", "SELECT (SELECT count(*) FROM loc_location WHERE zone_code = ?1) AS dia_diem");
const XOA_HAN_LOAI_KHU_VUC_GAC_CHAN = defineSql("locations", "xoa_han_loai_khu_vuc_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM loc_location WHERE zone_code = ?1)");
const XOA_HAN_LOAI_KHU_VUC_DOC = defineSql("locations", "xoa_han_loai_khu_vuc_doc", "SELECT g.code AS ma FROM loc_zone g JOIN loc_zone_trash t ON t.zone_code = g.code AND t.restored_at IS NULL WHERE g.code = ?1 AND g.purged_at IS NULL");
const XOA_HAN_LOAI_KHU_VUC_RONG = defineSql("locations", "xoa_han_loai_khu_vuc_rong", "UPDATE loc_zone SET purged_at = ?1, name = '—', sort_order = 0, active = 0, created_at = ?1, created_by = NULL, updated_at = ?1, updated_by = ?2 WHERE code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'khu_vuc')");
const XOA_HAN_LOAI_KHU_VUC_GAC_XONG = defineSql("locations", "xoa_han_loai_khu_vuc_gac_xong", "SELECT json_extract('{}', 'xoa_han_chua_ghi_rong') WHERE NOT EXISTS (SELECT 1 FROM loc_zone WHERE code = ?1 AND purged_at = ?2)");
const XOA_HAN_LOAI_DIEM_DEN_CHAN = defineSql("locations", "xoa_han_loai_diem_den_chan", "SELECT (SELECT count(*) FROM loc_location WHERE purged_at IS NULL AND destination_code = ?1) AS dia_diem");
const XOA_HAN_LOAI_DIEM_DEN_GAC_CHAN = defineSql("locations", "xoa_han_loai_diem_den_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM loc_location WHERE purged_at IS NULL AND destination_code = ?1)");
const XOA_HAN_LOAI_DIEM_DEN_DOC = defineSql("locations", "xoa_han_loai_diem_den_doc", "SELECT g.code AS ma FROM loc_destination g JOIN loc_destination_trash t ON t.destination_code = g.code AND t.restored_at IS NULL WHERE g.code = ?1 AND g.purged_at IS NULL");
const XOA_HAN_LOAI_DIEM_DEN_RONG = defineSql("locations", "xoa_han_loai_diem_den_rong", "UPDATE loc_destination SET purged_at = ?1, name = '—', sort_order = 0, active = 0, brand_line = '', tagline = '', created_at = ?1, created_by = NULL, updated_at = ?1, updated_by = ?2 WHERE code IN (SELECT code FROM v_aud_purge_ticket WHERE kind = 'diem_den')");
const XOA_HAN_LOAI_DIEM_DEN_GAC_XONG = defineSql("locations", "xoa_han_loai_diem_den_gac_xong", "SELECT json_extract('{}', 'xoa_han_chua_ghi_rong') WHERE NOT EXISTS (SELECT 1 FROM loc_destination WHERE code = ?1 AND purged_at = ?2)");

export const xoaHanLoai: PhanLoaiXoaHan = {
  dia_diem: { doc: XOA_HAN_LOAI_DIA_DIEM_DOC, rong: [XOA_HAN_LOAI_DIA_DIEM_RONG], gacXong: XOA_HAN_LOAI_DIA_DIEM_GAC_XONG },
  khu_vuc: { chan: XOA_HAN_LOAI_KHU_VUC_CHAN, gacChan: XOA_HAN_LOAI_KHU_VUC_GAC_CHAN, doc: XOA_HAN_LOAI_KHU_VUC_DOC, rong: [XOA_HAN_LOAI_KHU_VUC_RONG], gacXong: XOA_HAN_LOAI_KHU_VUC_GAC_XONG },
  diem_den: { chan: XOA_HAN_LOAI_DIEM_DEN_CHAN, gacChan: XOA_HAN_LOAI_DIEM_DEN_GAC_CHAN, doc: XOA_HAN_LOAI_DIEM_DEN_DOC, rong: [XOA_HAN_LOAI_DIEM_DEN_RONG], gacXong: XOA_HAN_LOAI_DIEM_DEN_GAC_XONG },
};
