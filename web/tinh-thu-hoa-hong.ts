// ADR-0243 Đ3 (bản 1, Task 3): khối «Hoa hồng của bạn (dự kiến)» trên màn Tạo đơn của tài khoản Đối tác. Tệp này chỉ GỌI máy chủ (`POST /api/orders/tinh-thu`, route chỉ
// đọc), CHỜ trễ và VẼ số máy chủ trả; trình duyệt không tính tiền (Hiến chương 5.4). Luật hiển thị (chữ, thứ tự dòng, chưa biết thì không hiện 0): src/shared/tinh-thu-hien-thi.ts.
// Chỉ gói trang Tạo đơn nhập tệp này (gói trang Đơn hàng có trần dung lượng — src/goi-trang-nhe.test.ts).
import type { TinhThuHoaHongResponse } from "../src/shared/contracts";
import { TIEU_DE_TINH_THU, boChonMoiNhat, khoiTinhThu, type KetQuaGoiTinhThu, type KhoiTinhThu } from "../src/shared/tinh-thu-hien-thi";
import { ApiError, api } from "./api";
import { h, replaceChildren } from "./dom";
import { vnd } from "./format";
import { cap } from "./khung";

/** Trễ sau lần đổi cuối (dịch vụ, số khách, đưa đón…) rồi mới gọi máy chủ: gõ liền tay chỉ ra một lần gọi. */
const TRE_TINH_THU_MS = 500;

/**
 * `noiVe`: các khung vẽ khai sẵn ở public/order-form.html, mỗi khổ màn một khung (khung gốc ẩn khung của khổ kia). Khung mang `data-hang="kv"` (bảng chi tiết tiền, dưới 960px)
 * dựng hàng `.kv` như các hàng sẵn có ở đó; khung còn lại (Tóm tắt) dựng hàng `.cap` của khung gốc (kiểu số cho số tiền). Khung có `aria-live="polite"`; `aria-labelledby` của khung là id
 * của tiêu đề `h3` dựng ở đây. `layThan()` trả null ⇒ không gọi, khối ẩn. `sauKhiVe(k)` chạy sau mỗi lần vẽ (màn ẩn / hiện hàng phí cũ theo R6 của điều phối) — chữ ký thêm
 * trường này so với kế hoạch (R12 của điều phối); nó KHÔNG được gọi lại `capNhat()`, kẻo thành vòng gọi máy chủ không dứt.
 * Phiên hết hạn: `api()` đưa về đăng nhập như mọi lời gọi khác của màn (R12 của điều phối) — form đã có bản chụp ADR-0192.
 * `huy()` (m1 của lượt soát Task 3): bỏ hẹn giờ đang chờ — màn gọi lúc BẮT ĐẦU lưu, vì hẹn giờ đã đặt trước đó vẫn sẽ chạy dù `recompute()` không đặt hẹn mới khi đang lưu.
 */
export function taoKhoiTinhThu(v: { layThan: () => { services: unknown[]; tuCach?: unknown } | null; noiVe: readonly HTMLElement[]; sauKhiVe?: (k: KhoiTinhThu) => void }): { capNhat(): void; huy(): void } {
  const boChon = boChonMoiNhat();
  let hen: ReturnType<typeof setTimeout> | undefined;
  let daVe = "";
  const ve = (k: KhoiTinhThu): void => {
    // Nội dung y hệt lần vẽ trước thì không dựng lại: vùng aria-live khỏi đọc lại mỗi lần người dùng dừng gõ (ô giảm giá cũng gọi recompute()).
    const ky = JSON.stringify(k);
    if (ky !== daVe) {
      daVe = ky;
      for (const noi of v.noiVe) veVao(noi, k);
    }
    v.sauKhiVe?.(k);
  };
  async function tinh(): Promise<void> {
    const so = boChon.batDau(); // mọi lần gọi trước còn trên đường về đều bị bỏ, kể cả khi lần này không gọi (khối ẩn)
    const than = v.layThan();
    if (than === null) return ve({ kieu: "an" });
    let kq: KetQuaGoiTinhThu;
    try {
      kq = { ok: true, res: await api<TinhThuHoaHongResponse>("/api/orders/tinh-thu", { method: "POST", body: than }) };
    } catch (e) {
      kq = { ok: false, status: e instanceof ApiError ? e.status : null }; // không phải lỗi máy chủ (mất mạng, hết giờ) ⇒ null
    }
    if (boChon.conMoi(so)) ve(khoiTinhThu(kq, vnd));
  }
  return {
    capNhat() {
      clearTimeout(hen);
      hen = setTimeout(() => void tinh(), TRE_TINH_THU_MS);
    },
    huy() {
      clearTimeout(hen);
      hen = undefined;
    },
  };
}

/** Dựng lại cả khung (không để hàng cũ): tiêu đề, rồi các dòng số kèm câu «Dự kiến…», hoặc chỉ câu «Chưa tính được…». */
function veVao(noi: HTMLElement, k: KhoiTinhThu): void {
  noi.hidden = k.kieu === "an";
  if (k.kieu === "an") {
    replaceChildren(noi);
    return;
  }
  const kv = noi.dataset.hang === "kv";
  const cau = (chu: string): HTMLElement => h("p", { class: kv ? "muted summary-note" : "khoi-mo-ta" }, chu);
  // Tóm tắt: số tiền là hàng `.cap` kiểu số (canh phải, một dòng); giá trị là câu thì hàng `.cap` thường, câu được xuống dòng, nhãn không bị bóp (vòng sửa 1, R13).
  // Bảng chi tiết: hàng `.kv` sẵn cho giá trị xuống dòng (`overflow-wrap: anywhere`), nên một kiểu hàng cho cả hai.
  const hang = (d: { nhan: string; giaTri: string; laCau: boolean }): HTMLElement =>
    kv ? h("div", { class: "kv" }, h("span", { class: "muted" }, d.nhan), h("span", null, d.giaTri)) : cap(d.nhan, d.giaTri, d.laCau ? {} : { kieu: "so" });
  replaceChildren(noi, h("h3", { id: noi.getAttribute("aria-labelledby") }, TIEU_DE_TINH_THU), ...(k.kieu === "loi" ? [cau(k.cau)] : [...k.dong.map(hang), cau(k.ghiChu)]));
}
