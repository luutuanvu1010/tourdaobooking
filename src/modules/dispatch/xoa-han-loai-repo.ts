// MÁY SINH từ scripts/xoa-han/khai.mjs (ADR-0291): đừng sửa tay, sửa khai.mjs rồi chạy `node scripts/xoa-han/sinh.mjs` (bài src/xoa-han-loai-khai.test.ts so lại).
// Phần của dispatch trong lệnh «Xoá hẳn» từng loại ở «Dữ liệu đã xoá». Câu xoá, câu ghi rỗng KHÔNG nhận mã: chỉ chạm dòng của bản ghi đang có vé (`v_aud_purge_ticket`).
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanLoaiXoaHan } from "../../shared/xoa-han-loai-sql.ts";

const XOA_HAN_LOAI_LOAI_DOI_TAC_CHAN = defineSql("dispatch", "xoa_han_loai_loai_doi_tac_chan", "SELECT (SELECT count(*) FROM dsp_assignment WHERE role_type_code = ?1) AS phan_cong");
const XOA_HAN_LOAI_LOAI_DOI_TAC_GAC_CHAN = defineSql("dispatch", "xoa_han_loai_loai_doi_tac_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM dsp_assignment WHERE role_type_code = ?1)");
const XOA_HAN_LOAI_HO_SO_CHAN = defineSql("dispatch", "xoa_han_loai_ho_so_chan", "SELECT max((SELECT count(*) FROM dsp_assignment WHERE party_id = ?1), (SELECT count(*) FROM dsp_sales_owner WHERE party_id = ?1), (SELECT count(*) FROM dsp_sales_invite WHERE invitee_party_id = ?1), (SELECT count(*) FROM dsp_release_event WHERE party_id = ?1)) AS phan_cong");
const XOA_HAN_LOAI_HO_SO_GAC_CHAN = defineSql("dispatch", "xoa_han_loai_ho_so_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM dsp_assignment WHERE party_id = ?1) OR EXISTS (SELECT 1 FROM dsp_sales_owner WHERE party_id = ?1) OR EXISTS (SELECT 1 FROM dsp_sales_invite WHERE invitee_party_id = ?1) OR EXISTS (SELECT 1 FROM dsp_release_event WHERE party_id = ?1)");
const XOA_HAN_LOAI_DIA_DIEM_CHAN = defineSql("dispatch", "xoa_han_loai_dia_diem_chan", "SELECT (SELECT count(*) FROM dsp_assignment WHERE location_id = ?1) AS phan_cong");
const XOA_HAN_LOAI_DIA_DIEM_GAC_CHAN = defineSql("dispatch", "xoa_han_loai_dia_diem_gac_chan", "SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM dsp_assignment WHERE location_id = ?1)");

export const xoaHanLoai: PhanLoaiXoaHan = {
  loai_doi_tac: { chan: XOA_HAN_LOAI_LOAI_DOI_TAC_CHAN, gacChan: XOA_HAN_LOAI_LOAI_DOI_TAC_GAC_CHAN },
  ho_so: { chan: XOA_HAN_LOAI_HO_SO_CHAN, gacChan: XOA_HAN_LOAI_HO_SO_GAC_CHAN },
  dia_diem: { chan: XOA_HAN_LOAI_DIA_DIEM_CHAN, gacChan: XOA_HAN_LOAI_DIA_DIEM_GAC_CHAN },
};
