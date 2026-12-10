// Thẻ «Cần bổ sung» của hậu kiểm trên trang chủ của đối tác (ADR-0257 Đ4.2; Task 6). Trang chủ của đối tác là /orders (src/shared/start-page.ts — `homeRedirect`).
// Tệp PHỤ, nạp riêng bằng thẻ <script> của public/orders.html, ĐỨNG NGOÀI gói trang Đơn hàng (khuôn web/don-diem-den.ts) vì gói đó đúng bằng trần dung lượng (src/goi-trang-nhe.test.ts).
// KHÔNG dùng web/api.ts hay web/dai.ts: gói riêng có bản sao riêng của bộ dải đầu trang — vẽ dải từ đây sẽ xoá dải bảo trì / mất mạng của gói chính. Gọi thẳng
// `GET /api/dang-ky/hau-kiem/cua-toi`; lỗi, không ô, hết phiên, mất mạng ⇒ không dựng gì (trang chính tự xử lý đăng nhập). Bản nhớ khung (ADR-0035) nói người xem mọi đơn (văn phòng) ⇒
// không hỏi: văn phòng không có tài khoản do máy mở. Máy chủ chỉ trả câu lý do viết cho người đăng ký — không tên, không số.
import { CHU_THE_HAU_KIEM } from "../src/shared/dang-ky-giao-dien";
import { h } from "./dom.ts";
import { docKhungNho, KHOA_KHUNG } from "./khung-nho.ts";

const vanPhong = (() => {
  try {
    return docKhungNho(localStorage.getItem(KHOA_KHUNG))?.seesAll === true;
  } catch {
    return false;
  }
})();
if (!vanPhong) {
  try {
    const r = await fetch("/api/dang-ky/hau-kiem/cua-toi", { credentials: "same-origin" });
    const d = r.ok ? ((await r.json()) as { canBoSung: { lyDo: string[] } | null }).canBoSung : null;
    if (d) {
      document.querySelector("main")?.prepend(
        h("section", { class: "the", id: "the-hau-kiem", role: "status", "aria-labelledby": "the-hau-kiem-tieu-de" },
          h("h2", { id: "the-hau-kiem-tieu-de" }, CHU_THE_HAU_KIEM.tieuDe),
          h("p", null, CHU_THE_HAU_KIEM.moTa),
          d.lyDo.length ? h("ul", null, ...d.lyDo.map((c) => h("li", null, c))) : null,
          h("a", { class: "nut", "data-cap": "phu", href: "/account#ho-so-cua-toi" }, CHU_THE_HAU_KIEM.nut)),
      );
    }
  } catch {
    /* mất mạng: không thẻ; danh sách đơn vẫn chạy */
  }
}
