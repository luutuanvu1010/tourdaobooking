// Số cần thu của khách trên danh sách Đơn hàng của hướng dẫn viên (ADR-0284 Đ6 mục 2; điều phối chốt 25/12/2026). Tệp PHỤ, nạp riêng bằng thẻ <script> của public/orders.html, ĐỨNG NGOÀI
// gói trang Đơn hàng (khuôn web/don-diem-den.ts) vì gói đó sát trần dung lượng (src/goi-trang-nhe.test.ts). Thẻ đơn mang `data-can-thu` khi máy chủ gửi cờ `chiCanThu`; ở đây chỉ hỏi
// `POST /api/orders/can-thu` (chỉ đọc) rồi điền MỘT dòng, cùng chữ với «Việc của tôi» (`dongCanThu`). Lỗi, hết phiên, mất mạng, đơn huỷ ⇒ chỗ tiền giữ ẩn như «Còn thu» của đơn khác, không đoán.
import type { CanThuNhieuDonResponse } from "../src/shared/contracts.ts";
import { dongCanThu } from "../src/shared/can-thu-khach.ts";
import { h, replaceChildren } from "./dom.ts";
import { vnd } from "./format.ts";

async function dien(goc: HTMLElement): Promise<void> {
  const o = [...goc.querySelectorAll<HTMLElement>("[data-can-thu]:not([data-da-hoi])")];
  if (o.length === 0) return;
  for (const x of o) x.dataset.daHoi = "";
  for (let i = 0; i < o.length; i += 100) {
    const lo = o.slice(i, i + 100);
    try {
      const r = await fetch("/api/orders/can-thu", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderIds: lo.map((x) => x.dataset.canThu) }) });
      if (!r.ok) continue;
      const { canThu } = (await r.json()) as CanThuNhieuDonResponse;
      for (const x of lo) {
        const c = canThu[x.dataset.canThu!];
        const dong = c && dongCanThu(c, vnd)[0];
        if (!dong) continue;
        // Chỉ con số in đậm (không ngắt dòng); chữ quanh nó xuống dòng được khi cột tiền hẹp ở máy tính.
        const [truoc, sau] = dong.chu.split(vnd(c.canThu));
        replaceChildren(x, ...(dong.loai === "can_thu" && sau !== undefined ? [h("span", null, truoc), h("b", { class: "money-due" }, vnd(c.canThu)), h("span", null, sau)] : [dong.chu]));
        x.hidden = false;
      }
    } catch {
      /* mất mạng: giữ ẩn */
    }
  }
}
const ds = document.getElementById("list");
if (ds) {
  new MutationObserver(() => void dien(ds)).observe(ds, { childList: true });
  void dien(ds);
}
