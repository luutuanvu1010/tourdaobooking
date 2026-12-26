// MÁY SINH từ scripts/xoa-han/khai.mjs (ADR-0291): đừng sửa tay, sửa khai.mjs rồi chạy `node scripts/xoa-han/sinh.mjs` (bài src/xoa-han-loai-khai.test.ts so lại).
// Phần của thongbao trong lệnh «Xoá hẳn» từng loại ở «Dữ liệu đã xoá». Câu xoá, câu ghi rỗng KHÔNG nhận mã: chỉ chạm dòng của bản ghi đang có vé (`v_aud_purge_ticket`).
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanLoaiXoaHan } from "../../shared/xoa-han-loai-sql.ts";

const XOA_HAN_LOAI_HO_SO_DEM = defineSql("thongbao", "xoa_han_loai_ho_so_dem", "SELECT (SELECT count(*) FROM ntf_ack WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) AS ntf_ack, (SELECT count(*) FROM ntf_read_mark WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) AS ntf_read_mark, (SELECT count(*) FROM ntf_push_sub WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) AS ntf_push_sub");
const XOA_HAN_LOAI_HO_SO_GAC = defineSql("thongbao", "xoa_han_loai_ho_so_gac", "SELECT json_extract('{}', 'xoa_han_so_dong_doi') WHERE (SELECT count(*) FROM ntf_ack WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) + (SELECT count(*) FROM ntf_read_mark WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) + (SELECT count(*) FROM ntf_push_sub WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) <> ?2");
const XOA_HAN_LOAI_HO_SO__NTF_ACK = defineSql("thongbao", "xoa_han_loai_ho_so__ntf_ack", "DELETE FROM ntf_ack WHERE staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a)");
const XOA_HAN_LOAI_HO_SO__NTF_READ_MARK = defineSql("thongbao", "xoa_han_loai_ho_so__ntf_read_mark", "DELETE FROM ntf_read_mark WHERE staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a)");
const XOA_HAN_LOAI_HO_SO__NTF_PUSH_SUB = defineSql("thongbao", "xoa_han_loai_ho_so__ntf_push_sub", "DELETE FROM ntf_push_sub WHERE staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a)");

export const xoaHanLoai: PhanLoaiXoaHan = {
  ho_so: { dem: XOA_HAN_LOAI_HO_SO_DEM, gac: XOA_HAN_LOAI_HO_SO_GAC, xoa: [XOA_HAN_LOAI_HO_SO__NTF_ACK, XOA_HAN_LOAI_HO_SO__NTF_READ_MARK, XOA_HAN_LOAI_HO_SO__NTF_PUSH_SUB] },
};
