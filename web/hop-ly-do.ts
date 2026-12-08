// Hộp xác nhận một chiều CÓ ô lý do (ADR-0238 Đ1, Đ6 — «Xoá», «Khôi phục»; kế hoạch 2026-12-01 Task 7). Dựng trên `moBangTruot` (web/bang-truot.ts): điện thoại trượt từ đáy,
// máy tính hộp giữa màn; Esc / chạm nền đóng (trừ khi đang gửi), trả tiêu điểm về nút mở. Lý do kiểm bằng CHÍNH hàm thuần của máy chủ (`kiemLyDoXoa`, hoặc `kiemLyDoTuyChon` khi không bắt buộc, src/shared/thung-rac.ts —
// 3–300 ký tự, không số điện thoại, email, mã vé); máy chủ kiểm lại. `gui` chạy ngay trong hộp: trả câu lỗi ⇒ hộp giữ nguyên, hiện câu đó (sửa lý do hoặc «Thôi»); trả null ⇒ hộp đóng.
// KHÁC `hopHuyCoLyDo` của Kho vé (web/ve-kho-huy.ts — chữ ký, ô gõ xác nhận và ngưỡng lý do khác): không dùng chung, đổi hộp đó là đổi hành vi Kho vé. Không innerHTML.
import { LY_DO_MAX, kiemLyDoTuyChon, kiemLyDoXoa } from "../src/shared/thung-rac";
import { moBangTruot } from "./bang-truot";
import { h } from "./dom";
import { icon } from "./icons";
import { truong } from "./khung";
import { dungChiDan, type KetQuaGui } from "./chi-dan-xoa";

/** id của ô lý do sinh từ nhãn (bỏ dấu, chữ thường, gạch nối) — hai hộp khác nhãn không chung id. */
const idO = (nhan: string): string =>
  `ly-do-${nhan.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;

export function hopCoLyDo(o: {
  tieuDe: string;
  hauQua: string[];
  nhanNguyHiem: string;
  nhanLyDo: string;
  /** false ⇒ để trống lý do vẫn chốt được («Xoá» — chủ 3/12). Mặc định bắt buộc. */
  batBuocLyDo?: boolean;
  /** false ⇒ nút chốt là nút chính (vd «Khôi phục» — không phải việc nguy hiểm). Mặc định nút nguy hiểm. */
  nguyHiem?: boolean;
  opener?: HTMLElement | null;
  /** Trả câu lỗi (hộp giữ, hiện câu), khối chỉ dẫn `{ cau, dong }` (lệnh Xoá bị vướng — web/chi-dan-xoa.ts), hoặc null (hộp đóng). */
  gui: (lyDo: string) => Promise<KetQuaGui>;
}): void {
  const batBuoc = o.batBuocLyDo !== false;
  const giu = h("button", { type: "button", class: "nut", "data-co": "lon" }, "Thôi");
  const chot = h("button", { type: "button", class: "nut", "data-co": "lon", ...(o.nguyHiem === false ? { "data-cap": "chinh" } : { "data-tong": "nguy-hiem" }) }, o.nhanNguyHiem);
  const oLyDo = h("input", { type: "text", class: "o", id: idO(o.nhanLyDo), maxLength: LY_DO_MAX, autocomplete: "off", required: batBuoc });
  // Câu lỗi có thể nhiều dòng (409 «còn vướng» của Xoá hồ sơ / tài khoản nối các điều bằng xuống dòng — thanVuongXoa): lớp `hop-ly-do-loi` giữ xuống dòng (public/app.css).
  const loi = h("p", { class: "alert hop-ly-do-loi", role: "alert", hidden: true });
  // Khối chỉ dẫn khi Xoá bị vướng (đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong): mỗi điều một dòng, cảnh báo an toàn, nút «Mở <tên màn>».
  const chiDan = h("div", { class: "hop-chi-dan", hidden: true });
  // Biểu tượng cảnh báo chỉ cho hộp nguy hiểm: hộp «Khôi phục» (nguyHiem: false) là việc lành, không mang hình cảnh báo đỏ.
  const bieuTuongCanhBao = o.nguyHiem === false ? [] : [h("div", { class: "sheet-canh-bao" }, icon("alertCircle", 24))];
  const bang = moBangTruot({
    title: o.tieuDe,
    body: [...bieuTuongCanhBao, ...o.hauQua.map((c) => h("p", null, c)), truong(o.nhanLyDo, oLyDo), loi, chiDan],
    foot: [giu, chot],
    footClass: "sheet-foot-xac-nhan",
    opener: o.opener,
    vaiTro: "alertdialog",
    khongNutDong: true,
  });
  if (!bang) return; // đang mở bảng khác (bấm đúp)
  const bao = (cau: string): void => {
    loi.textContent = cau;
    loi.hidden = false;
    chiDan.hidden = true;
  };
  const khoa = (b: boolean): void => {
    bang.setBusy(b);
    chot.disabled = b;
    giu.disabled = b;
    oLyDo.disabled = b;
  };
  giu.addEventListener("click", () => bang.close());
  oLyDo.addEventListener("input", () => {
    loi.hidden = true;
    chiDan.hidden = true;
  });
  chot.addEventListener("click", async () => {
    const sai = batBuoc ? kiemLyDoXoa(oLyDo.value) : kiemLyDoTuyChon(oLyDo.value);
    if (sai) {
      bao(sai);
      oLyDo.focus();
      return;
    }
    khoa(true);
    let cau: KetQuaGui;
    try {
      cau = await o.gui(oLyDo.value.trim());
    } catch {
      cau = "Không kết nối được máy chủ.";
    }
    khoa(false);
    if (cau === null) bang.close(false); // nơi gọi dựng lại trang / chuyển trang: không trả tiêu điểm về nút cũ
    else if (typeof cau === "string") bao(cau);
    else {
      bao(cau.cau);
      chiDan.replaceChildren(dungChiDan(cau.dong));
      chiDan.hidden = false;
    }
  });
  (batBuoc ? oLyDo : giu).focus(); // lý do không bắt buộc: không bật bàn phím điện thoại, tiêu điểm ở nút an toàn
}
