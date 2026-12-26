// MÁY SINH từ scripts/xoa-han/khai.mjs (ADR-0291): đừng sửa tay, sửa khai.mjs rồi chạy `node scripts/xoa-han/sinh.mjs` (bài src/xoa-han-loai-khai.test.ts so lại).
// Phần của ve-dien-tu trong lệnh «Xoá hẳn» từng loại ở «Dữ liệu đã xoá». Câu xoá, câu ghi rỗng KHÔNG nhận mã: chỉ chạm dòng của bản ghi đang có vé (`v_aud_purge_ticket`).
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanLoaiXoaHan } from "../../shared/xoa-han-loai-sql.ts";

const XOA_HAN_LOAI_DICH_VU_CHAN = defineSql("ve-dien-tu", "xoa_han_loai_dich_vu_chan", "SELECT (SELECT count(*) FROM vdt_batch WHERE catalog_code = ?1) AS lo_ve");
const XOA_HAN_LOAI_DICH_VU_GAC_CHAN = defineSql("ve-dien-tu", "xoa_han_loai_dich_vu_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM vdt_batch WHERE catalog_code = ?1)");

export const xoaHanLoai: PhanLoaiXoaHan = {
  dich_vu: { chan: XOA_HAN_LOAI_DICH_VU_CHAN, gacChan: XOA_HAN_LOAI_DICH_VU_GAC_CHAN },
};
