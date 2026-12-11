// Ô «Điểm đến» của trang Đơn hàng (ADR-0253 Đ1.6, Task 5). Tệp PHỤ, nạp riêng bằng thẻ <script> của public/orders.html, ĐỨNG NGOÀI gói trang Đơn hàng (khuôn web/giu-cho-dai.ts)
// vì gói đó sát trần dung lượng (src/goi-trang-nhe.test.ts). Không dùng web/api.ts (tránh chạy hai lần phần dùng chung của nó): gọi thẳng `GET /api/diem-den`; lỗi / hết phiên ⇒
// không dựng gì (trang chính tự xử lý đăng nhập). Có từ hai điểm đến (`hienBoLocDiemDen`) ⇒ dựng ô cạnh nút «Lọc» và báo trang bằng sự kiện `dd-loc` (chi tiết = mã đang
// lọc, "" = mọi điểm đến): một lần lúc mở (giá trị nhớ trên máy, kiểm bằng danh sách — `diemDenLoc`), rồi mỗi lần đổi. Một điểm đến ⇒ không gì cả: trang y như trước.
import type { DiemDenListResponse } from "../src/shared/contracts.ts";
import { diemDenLoc } from "../src/shared/diem-den.ts";
import { docDiemDen } from "./diem-den-nho.ts";
import { boLocDiemDen } from "./o-diem-den.ts";

const bao = (ma: string): boolean => dispatchEvent(new CustomEvent("dd-loc", { detail: ma }));
try {
  const r = await fetch("/api/diem-den", { credentials: "same-origin" });
  const ds = r.ok ? ((await r.json()) as DiemDenListResponse).diemDen : [];
  const giaTri = diemDenLoc(ds, docDiemDen());
  const o = boLocDiemDen({ id: "loc-diem-den", ds, giaTri, onDoi: bao });
  if (o) {
    document.getElementById("loc-mo")?.before(o);
    bao(giaTri);
  }
} catch {
  /* mất mạng: không ô điểm đến, danh sách đơn vẫn chạy như khi có một điểm đến */
}
