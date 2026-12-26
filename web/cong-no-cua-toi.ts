// Mục «Công nợ với Tour Đảo» ở trang Tôi (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md, chủ duyệt 24/12/2026): đối tác xem tổng mình còn phải trả Tour Đảo và từng
// đơn; bấm đơn mở thẳng Phiếu công nợ. Gọi GET /api/cong-no/cua-toi (hồ sơ do máy chủ lấy từ phiên). Trang không cộng trừ tiền; chữ ở src/shared/cong-no-cua-toi-hien-thi.ts.
// Chỉ «đối tác thuần» (`coMucCongNo`, cùng vị từ với máy chủ). Lỗi tải thì BÁO LỖI kèm «Thử lại», không ẩn mục: ẩn sẽ bị hiểu là hết nợ. Không innerHTML; dựng bằng h().
import { api, type Api, type Staff } from "./api";
import { h, replaceChildren } from "./dom";
import { vnd } from "./format";
import { icon } from "./icons";
import { dsDong } from "./khung";
import { trangThaiHeThong } from "./trang-thai-he-thong";
import { coMucCongNo } from "../src/shared/cong-no-dai-ly";
import { CAU_KHONG_CON_NO, CHU_CHI_DON_BAN_LAP, TEN_MUC_CONG_NO, dongDon, dongTongNhom, duongMoPhieu, mucTrong, nhanMoPhieu } from "../src/shared/cong-no-cua-toi-hien-thi";
import { DON_MOI_LAN, O_TONG_NO } from "../src/shared/so-cong-no-hien-thi";
import { vnToday } from "../src/shared/vn-date";

function veDon(d: Api.CongNoCuaToiDonDto, homNay: string): HTMLElement {
  const x = dongDon(d, homNay, vnd);
  return h("a", { class: "dong", "data-hang-so": "", "data-don-no": d.orderId, href: duongMoPhieu(d.orderId) },
    h("strong", null, d.maDon),
    h("span", { "data-so": "" }, h("strong", null, x.so)),
    h("span", { class: "dong-chu" },
      d.quaHan && h("span", null, h("span", { class: "huy-hieu", "data-tong": "do" }, icon("alertCircle", 14), O_TONG_NO.quaHan)),
      ...x.phu.map((cau) => h("span", { class: "o-phu" }, cau)),
      h("span", { class: "cn-mo" }, `${nhanMoPhieu(d.conLai)} `, icon("next", 14))));
}

function veNhom(g: Api.CongNoCuaToiNhomDto): HTMLElement {
  const homNay = vnToday(new Date());
  const t = dongTongNhom(g, vnd);
  let soHien = DON_MOI_LAN;
  const khoDon = h("div", { class: "muc-con" });
  const veDs = (): void => {
    const con = g.don.length - soHien;
    const them = con > 0 && h("button", { type: "button", class: "nut", "data-cap": "phu" }, `Xem thêm ${Math.min(DON_MOI_LAN, con)} đơn`);
    if (them) them.addEventListener("click", () => {
      const daHien = soHien;
      soHien += DON_MOI_LAN;
      veDs();
      khoDon.querySelectorAll<HTMLElement>("[data-don-no]")[daHien]?.focus(); // đơn đầu tiên vừa hiện thêm
    });
    replaceChildren(khoDon, dsDong(null, ...g.don.slice(0, soHien).map((d) => veDon(d, homNay))), them);
  };
  if (g.don.length > 0) veDs();
  return h("div", { class: "muc-con cn-nhom", "data-nhom": g.loai },
    h("div", { class: "muc-con" }, // phần tổng và phần đơn là hai phần con: khung tự kẻ đường giữa hai phần
      g.tenToChuc !== null && h("h3", null, g.tenToChuc, g.chiDonToiLap && h("span", { class: "o-phu" }, CHU_CHI_DON_BAN_LAP)),
      t.chinh ? h("p", { class: "cn-tong" }, `${t.chinh.nhan} `, h("strong", null, t.chinh.so)) : h("p", { class: "muted" }, CAU_KHONG_CON_NO),
      ...t.phu.map((x) => h("p", { class: "cn-phu", "data-khoi": x.khoa }, x.cau))),
    g.don.length > 0 && khoDon);
}

export async function initCongNoCuaToi(staff: Staff, el: HTMLElement): Promise<void> {
  if (!coMucCongNo(staff)) return;
  const tieuDe = h("h2", { id: "cong-no-heading", tabindex: "-1" }, TEN_MUC_CONG_NO);
  const than = h("div", { "data-khoi": "than" });
  replaceChildren(el, h("header", { class: "khoi-dau" }, tieuDe), than);
  el.hidden = false;
  async function tai(thuLai: boolean): Promise<void> {
    replaceChildren(than, trangThaiHeThong("dang-tai", { khuon: "thiet-lap" }));
    if (thuLai) tieuDe.focus(); // nút «Thử lại» vừa bấm đã biến mất: giữ tiêu điểm trong mục
    try {
      const { nhom } = await api<Api.CongNoCuaToiResponse>("/api/cong-no/cua-toi");
      replaceChildren(than, ...(mucTrong(nhom) ? [h("p", { class: "muted" }, CAU_KHONG_CON_NO)] : nhom.map(veNhom)));
    } catch (loi) {
      replaceChildren(than, trangThaiHeThong("loi-may-chu", { loi, thuLai: () => void tai(true) }));
    }
  }
  // Lùi từ trang đơn về (bộ đệm lùi/tiến phục hồi trang nguyên trạng): số có thể đã đổi vì vừa bấm «Đã chuyển tiền» ở Phiếu ⇒ đọc lại.
  window.addEventListener("pageshow", (e) => { if (e.persisted) void tai(false); });
  await tai(false);
}
