// Mục «Trả sau của tôi» ở trang Tôi (ADR-0173 Đ3 mục 3, sửa bởi ADR-0198 Đ1.5): đối tác xem số giờ trả, giờ ân hạn và số đang nợ trả sau của CHÍNH hồ sơ mình —
// KHÔNG thấy con số hạn mức hay hạn mức khả dụng (chỉ ẩn trên màn hình; API vẫn trả, ADR-0198 Đ1 mục 6). Chữ dựng ở `dongTraSauCuaToi` (thuần, có bài kiểm Đ1 mục 7).
// Gọi: GET /api/tra-sau/cua-toi (máy chủ lấy hồ sơ từ phiên, ô credit.own.view phạm vi own). Chỉ hiện khi đang bật Trả sau hoặc còn nợ; lỗi ⇒ mục giữ ẩn (không chặn trang).
// KHÔNG liệt kê đơn: danh sách duy nhất là mục «Công nợ với Tour Đảo» (web/cong-no-cua-toi.ts — đặc tả 2026-12-24-doi-tac-xem-tong-phai-tra, chủ chọn câu 1 — a). Không innerHTML; dựng bằng h().
import { api, type Api, type Staff } from "./api";
import { h, replaceChildren } from "./dom";
import { dongTraSauCuaToi } from "../src/shared/han-muc-tra-sau-hien-thi";
import { can } from "../src/shared/permissions";
import { laDoiTacTraSau } from "../src/shared/tra-sau";

export async function initTraSauCuaToi(staff: Staff, el: HTMLElement): Promise<void> {
  if (!can(staff, "credit.own.view", { ownerId: staff.id })) return;
  let r: Api.TraSauCuaToiResponse;
  try {
    r = await api<Api.TraSauCuaToiResponse>("/api/tra-sau/cua-toi");
  } catch {
    return;
  }
  if (!r.coHanMuc && r.dangNo + r.dangNoDichVu <= 0) return;
  const dong = dongTraSauCuaToi(r, laDoiTacTraSau(staff));
  replaceChildren(
    el,
    h("header", { class: "khoi-dau" }, h("h2", { id: "ts-cua-toi-heading" }, "Trả sau của tôi")),
    dong.dong1 !== null && h("p", null, dong.dong1),
    h("p", null, dong.dong2),
  );
  el.hidden = false;
}
