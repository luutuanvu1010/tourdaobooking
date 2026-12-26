// MÁY SINH từ scripts/xoa-han/khai.mjs (ADR-0291): đừng sửa tay, sửa khai.mjs rồi chạy `node scripts/xoa-han/sinh.mjs` (bài src/xoa-han-loai-khai.test.ts so lại).
// Phần của staff trong lệnh «Xoá hẳn» từng loại ở «Dữ liệu đã xoá». Câu xoá, câu ghi rỗng KHÔNG nhận mã: chỉ chạm dòng của bản ghi đang có vé (`v_aud_purge_ticket`).
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanLoaiXoaHan } from "../../shared/xoa-han-loai-sql.ts";

const XOA_HAN_LOAI_HO_SO_CHAN = defineSql("staff", "xoa_han_loai_ho_so_chan", "SELECT (SELECT count(*) FROM staff WHERE party_id = ?1) AS tai_khoan");
const XOA_HAN_LOAI_HO_SO_GAC_CHAN = defineSql("staff", "xoa_han_loai_ho_so_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM staff WHERE party_id = ?1)");

export const xoaHanLoai: PhanLoaiXoaHan = {
  ho_so: { chan: XOA_HAN_LOAI_HO_SO_CHAN, gacChan: XOA_HAN_LOAI_HO_SO_GAC_CHAN },
};
