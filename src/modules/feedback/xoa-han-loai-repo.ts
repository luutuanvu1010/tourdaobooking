// MÁY SINH từ scripts/xoa-han/khai.mjs (ADR-0291): đừng sửa tay, sửa khai.mjs rồi chạy `node scripts/xoa-han/sinh.mjs` (bài src/xoa-han-loai-khai.test.ts so lại).
// Phần của feedback trong lệnh «Xoá hẳn» từng loại ở «Dữ liệu đã xoá». Câu xoá, câu ghi rỗng KHÔNG nhận mã: chỉ chạm dòng của bản ghi đang có vé (`v_aud_purge_ticket`).
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanLoaiXoaHan } from "../../shared/xoa-han-loai-sql.ts";

const XOA_HAN_LOAI_HO_SO_DEM = defineSql("feedback", "xoa_han_loai_ho_so_dem", "SELECT (SELECT count(*) FROM fbk_team_member WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) AS fbk_team_member, (SELECT count(*) FROM fbk_ticket_read WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) AS fbk_ticket_read");
const XOA_HAN_LOAI_HO_SO_GAC = defineSql("feedback", "xoa_han_loai_ho_so_gac", "SELECT json_extract('{}', 'xoa_han_so_dong_doi') WHERE (SELECT count(*) FROM fbk_team_member WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) + (SELECT count(*) FROM fbk_ticket_read WHERE staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id = ?1)) <> ?2");
const XOA_HAN_LOAI_HO_SO__FBK_TEAM_MEMBER = defineSql("feedback", "xoa_han_loai_ho_so__fbk_team_member", "DELETE FROM fbk_team_member WHERE staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a)");
const XOA_HAN_LOAI_HO_SO__FBK_TICKET_READ = defineSql("feedback", "xoa_han_loai_ho_so__fbk_ticket_read", "DELETE FROM fbk_ticket_read WHERE staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a)");

export const xoaHanLoai: PhanLoaiXoaHan = {
  ho_so: { dem: XOA_HAN_LOAI_HO_SO_DEM, gac: XOA_HAN_LOAI_HO_SO_GAC, xoa: [XOA_HAN_LOAI_HO_SO__FBK_TEAM_MEMBER, XOA_HAN_LOAI_HO_SO__FBK_TICKET_READ] },
};
