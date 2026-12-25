// Khối «Ô khách đặt cọc cho đối tác» trong nhóm «Cài đặt lập đơn» ở trang Tôi — công tắc của Toàn quyền (ADR-0236 Đ2; khuôn `web/chan-chua-gio-cai-dat.ts`, cùng nhóm).
// Chỉ hiện khi máy chủ trả `doiDuoc` (ô settings.ops); máy chủ kiểm lại khi ghi (POST /api/cai-dat/o-dat-coc-doi-tac). Không innerHTML.
import { ApiError, api, type Api } from "./api";
import { cauODatCoc } from "../src/shared/dat-coc-truoc";
import { h, replaceChildren } from "./dom";
import { theoNgayBatDau } from "./moc-so-cai-dat";

const URL = "/api/cai-dat/o-dat-coc-doi-tac";
const LOI_MANG = "Không kết nối được. Kiểm tra mạng rồi thử lại.";

export async function ganCaiDatODatCoc(el: HTMLElement): Promise<void> {
  let s: Api.ODatCocDoiTacResponse;
  try {
    s = await api<Api.ODatCocDoiTacResponse>(URL);
  } catch {
    return; // lỗi mạng / không có quyền: khối ẩn, phần còn lại của trang không ảnh hưởng
  }
  if (!s.doiDuoc) return;
  let daDat = false;
  /** Viết lại câu mô tả khi biết đã đặt ngày bắt đầu cách ghi sổ mới hay chưa. */
  let vietMoTa = (): void => undefined;
  const ve = (s: Api.ODatCocDoiTacResponse): void => {
    const loi = h("p", { class: "alert", role: "alert", hidden: true });
    const nut = h("button", { class: "nut", "data-cap": "phu", type: "button", id: "o-dat-coc-doi" }, s.hien ? "Tắt ô khách đặt cọc cho đối tác" : "Bật ô khách đặt cọc cho đối tác");
    nut.addEventListener("click", async () => {
      loi.hidden = true;
      nut.disabled = true;
      try {
        const body: Api.ODatCocDoiTacRequest = { hien: !s.hien };
        ve(await api<Api.ODatCocDoiTacResponse>(URL, { method: "POST", body }));
      } catch (err) {
        loi.textContent = err instanceof ApiError ? err.message : LOI_MANG;
        loi.hidden = false;
        nut.disabled = false;
      }
    });
    const mo = h("p", { class: "muted", id: "o-dat-coc-mo-ta" });
    vietMoTa = () => { mo.textContent = cauODatCoc(s.hien, daDat); };
    vietMoTa();
    replaceChildren(
      el,
      h("h3", { id: "o-dat-coc-heading" }, "Ô khách đặt cọc cho đối tác"),
      h("p", { id: "o-dat-coc-trang-thai" }, s.hien ? "Đang bật." : "Đang tắt."),
      mo,
      loi,
      h("div", { class: "thanh-nut" }, nut),
    );
  };
  ve(s);
  theoNgayBatDau((da) => { daDat = da; vietMoTa(); });
  el.hidden = false;
}
