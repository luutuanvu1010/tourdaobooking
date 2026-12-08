// Hộp «Xoá» của bốn loại cấu hình (ADR-0238 Phần 3, Task 5a Bước 1) — MỘT hàm cho dịch vụ (web/catalog.ts, màn hẹp web/catalog-kiem-ve.ts), vai trò (web/hoa-hong-loai.ts), cấp độ đại lý và
// dòng mức hoa hồng (web/hoa-hong-cap.ts, dùng cả ở web/hoa-hong-loai.ts, web/hoa-hong-doi-tac.ts). Hộp theo lời chủ 3/12: chỉ câu CAU_HOI_XOA, lý do không bắt buộc (khuôn nút «Xoá» hồ sơ /
// tài khoản của Phần 2). Nơi gọi chỉ dựng nút khi bản ghi đã tắt VÀ CHÍNH hàm quyền của máy chủ cho phép (src/shared/du-lieu-da-xoa-hien-thi.ts, `viecDongMuc`); điều kiện «không còn gì
// đang áp theo» chỉ máy chủ biết ⇒ hộp hiện nguyên câu 409 «còn vướng» (mỗi điều một dòng) / 410 / 503 máy chủ trả, giữ nguyên hộp. Không innerHTML.
import { CAU_HOI_XOA } from "../src/shared/thung-rac";
import type { PermissionHolder } from "../src/shared/permissions";
import { api } from "./api";
import { loiXoaCoChiDan } from "./chi-dan-xoa";
import { hopCoLyDo } from "./hop-ly-do";
import { hienBaoNgan } from "./toast";

export function hopXoaCauHinh(o: { tieuDe: string; duong: string; baoXong: string; opener: HTMLElement | null; sauKhiXoa: () => unknown; /** người bấm — nút «Mở …» chỉ hiện khi người này mở được màn đích */ nguoi: PermissionHolder }): void {
  hopCoLyDo({
    tieuDe: o.tieuDe,
    hauQua: [CAU_HOI_XOA],
    nhanLyDo: "Lý do xoá (không bắt buộc, không ghi số điện thoại)",
    batBuocLyDo: false,
    nhanNguyHiem: "Xoá",
    opener: o.opener,
    gui: async (lyDo) => {
      try {
        await api(o.duong, { method: "POST", body: { lyDo } });
      } catch (err) {
        return loiXoaCoChiDan(err, o.nguoi);
      }
      hienBaoNgan(o.baoXong, { tong: "la" });
      void o.sauKhiXoa(); // bản ghi rời màn: nơi gọi nạp lại
      return null;
    },
  });
}
