// Mục «Nút thanh dưới» ở trang Tôi (ADR-0187 Đ2.3; đặc tả docs/superpowers/specs/2026-11-09-ghim-nut-thanh-duoi-design.md). Chỉ ở điện thoại (CSS ẩn ở ≥ 900, nơi
// không có thanh dưới). Ai thấy: ô me.favorites.write của bảng quyền và không đang «xem như vai trò khác»; danh sách chọn = `luaChonGhim` (CÙNG `ghimDuoc` với máy chủ).
// Máy chủ kiểm lại khi ghi (PUT /api/account/thanh-duoi). Lưu xong tải lại trang để khung vẽ thanh dưới mới. Tách khỏi web/shell.ts để gói mọi trang không nặng thêm.
import { ApiError, api, type Api } from "./api";
import { moBangTruot } from "./bang-truot";
import { h, replaceChildren } from "./dom";
import { can, type PermissionHolder } from "../src/shared/permissions";
import { GHIM_TOI_DA, ghimHieuLuc, luaChonGhim, thanhTab } from "../src/shared/muc-giao-dien";

const LOI_MANG = "Không kết nối được. Kiểm tra mạng rồi thử lại.";

export function ganNutThanhDuoi(el: HTMLElement, staff: PermissionHolder & { readonly actingRole?: string; readonly thanhDuoi?: readonly string[] }): void {
  if (staff.actingRole || !can(staff, "me.favorites.write", { ownerId: staff.id })) return;
  const daChon = ghimHieuLuc(staff);
  // Chưa chọn gì: đánh dấu sẵn các nút máy đang xếp (trừ «Tôi») để người dùng chỉ việc đổi.
  const dangCo = new Set<string>(daChon ?? thanhTab({ staff }).map((t) => t.trang).filter((k) => k !== "toi"));
  const loi = h("p", { class: "alert", role: "alert", hidden: true });
  const o = luaChonGhim(staff).map((m) => {
    const hop = h("input", { type: "checkbox", class: "o-tick", value: m.trang, checked: dangCo.has(m.trang) });
    return { hop, dong: h("label", { class: "check" }, hop, m.nhan) };
  });
  const capNhat = (): void => {
    const du = o.filter((x) => x.hop.checked).length >= GHIM_TOI_DA;
    for (const x of o) x.hop.disabled = du && !x.hop.checked;
  };
  for (const x of o) x.hop.addEventListener("change", capNhat);
  capNhat();
  const gui = async (nut: HTMLButtonElement, trang: string[]): Promise<void> => {
    loi.hidden = true;
    nut.disabled = true;
    try {
      const body: Api.ThanhDuoiRequest = { trang };
      await api<Api.ThanhDuoiResponse>("/api/account/thanh-duoi", { method: "PUT", body });
      location.reload();
    } catch (err) {
      loi.textContent = err instanceof ApiError ? err.message : LOI_MANG;
      loi.hidden = false;
      nut.disabled = false;
    }
  };
  const luu = h("button", { class: "nut", "data-cap": "chinh", type: "button", id: "thanh-duoi-luu" }, "Lưu");
  luu.addEventListener("click", () => void gui(luu, o.filter((x) => x.hop.checked).map((x) => x.hop.value)));
  const veMacDinh = daChon ? h("button", { class: "nut", "data-cap": "phu", type: "button", id: "thanh-duoi-mac-dinh" }, "Để Nền tảng tự xếp") : null;
  veMacDinh?.addEventListener("click", () => void gui(veMacDinh, []));
  // Khung gốc đợt E (trần một nút nền đặc mỗi màn): trên trang chỉ còn danh sách CHỈ ĐỌC các nút đang ghim + «Sửa»; ô chọn, «Lưu», «Để Nền tảng tự xếp» (giữ nguyên id,
  // trình xử lý và lời gọi PUT /api/account/thanh-duoi) mở trong bảng trượt. Lưu xong vẫn tải lại trang như cũ.
  const nhanCua = new Map(luaChonGhim(staff).map((m) => [m.trang as string, m.nhan]));
  const dangGhim = [...dangCo].map((k) => nhanCua.get(k)).filter((x): x is string => !!x);
  const chon = h("div", { id: "thanh-duoi-chon", class: "thanh-duoi-chon" }, h("p", { class: "muted" }, `Chọn tối đa ${GHIM_TOI_DA} trang. Nút Tôi luôn có.`), ...o.map((x) => x.dong), loi);
  const sua = h("button", { class: "nut", "data-cap": "phu", type: "button", id: "thanh-duoi-sua" }, "Sửa");
  sua.addEventListener("click", () => {
    moBangTruot({ title: "Nút thanh dưới", body: [chon], foot: [luu, veMacDinh], opener: sua });
  });
  replaceChildren(
    el,
    h("header", { class: "khoi-dau" }, h("h2", { id: "thanh-duoi-heading" }, "Nút thanh dưới")),
    h("div", { class: "khoi-viec", "data-cho": "dau" }, sua),
    h("p", { id: "thanh-duoi-dang-ghim" }, dangGhim.length ? `${daChon ? "Đang ghim" : "Đang dùng mặc định"}: ${dangGhim.join(", ")}, Tôi.` : "Chỉ có nút Tôi."),
    h("p", { class: "khoi-mo-ta" }, `Chọn tối đa ${GHIM_TOI_DA} trang. Nút Tôi luôn có.`),
  );
  // Chỉ điện thoại (máy tính từ 900 không có thanh dưới). Luật CSS cũ `@media (min-width: 900px) { #thanh-duoi { display: none; } }` thua luật `display` của khối
  // khung gốc, nên ẩn / hiện bằng thuộc tính `hidden` theo cùng mốc 900.
  const mayTinh = matchMedia("(min-width: 900px)");
  const theoKho = (): void => { el.hidden = mayTinh.matches; };
  theoKho();
  mayTinh.addEventListener("change", theoKho);
}
