// Phần GIỚI THIỆU của trang công khai /dang-ky (đặc tả docs/superpowers/specs/2026-12-09-trang-gioi-thieu-doi-tac.md; kế hoạch cùng tên ở plans/): thanh đầu trang, dải mở đầu có ảnh,
// các dải quyền lợi, nền tảng, «Dành cho ai», ba bước, hỏi đáp, dải mời và chân trang. Chỉ hiện ở bước nhập email khi đang nhận đăng ký; mọi bước sau (mã, phiếu, đặt PIN) và trang
// đóng đăng ký tắt nó (`tatGioiThieu`). Thẻ đăng ký (ô email, «Gửi mã») KHÔNG ở đây: do web/dang-ky.ts dựng trong <main>, nằm ngay trong dải mở đầu.
// Ngoại lệ có tên ở sổ `SO_NGOAI_LE` (src/shared/khung-goc.ts, «Đăng ký làm đối tác»): ba vùng chứa là «vùng tự do»; các dải vẫn dùng khối, lưới và thang đo của khung.
// Dựng DOM MỘT lần bằng h() (không innerHTML). Chữ lấy từ src/shared/trang-gioi-thieu-noi-dung (một nguồn); chữ nút viết thẳng ở đây để máy quét nút (bảng tham chiếu) đọc được.
// Hình vẽ khai tại tệp này (không thêm vào SHAPES của web/icons.ts để gói Đơn hàng khỏi nặng): lưới 24, nét 1.8, đầu tròn, không tô.
import type { CompanyDto } from "../src/shared/contracts.ts";
import type { DongOTep } from "../src/shared/dang-ky-o-tep.ts";
import { GIOI_THIEU as G, cauGiayTo, lienHeTuHotline, theDanhChoAi, type LienHe } from "../src/shared/trang-gioi-thieu-noi-dung.ts";
import { ghepGioiThieu, type NoiDungGioiThieu } from "../src/shared/noi-dung-gioi-thieu.ts";
import { byId, h, replaceChildren, type Child } from "./dom.ts";
import { veHinh, type Shape } from "./icons.ts";
import { khoi, luoi } from "./khung.ts";

const HINH: Record<string, readonly Shape[]> = {
  tich: [["path", { d: "M5 12.5l4.5 4.5L19 7" }]],
  phanTram: [["path", { d: "M18 6 6 18M10 7.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M19 16.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0" }]],
  taiNghe: [["path", { d: "M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z" }]],
  nhomNguoi: [["path", { d: "M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M2.5 20a6.5 6.5 0 0 1 13 0M20 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M17 14a4.5 4.5 0 0 1 4.5 5" }]],
  khien: [["path", { d: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5" }]],
  ve: [["path", { d: "M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM14 6v2M14 11v2M14 16v2" }]],
  tiaChop: [["path", { d: "M13 2 4 14h7l-1 8 9-12h-7z" }]],
  vi: [["path", { d: "M19 7V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6M16.5 13.5h.01" }]],
  nhip: [["path", { d: "M3 12h4l3-7 4 14 3-7h4" }]],
  xe: [["path", { d: "M4 16V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9M3 16h18v2H3zM4 11h16M7.5 20.5h.01M16.5 20.5h.01" }]],
  muiTenTang: [["path", { d: "M3 7l6 6 4-4 8 8M15 17h6v-6" }]],
  co: [["path", { d: "M5 21V4M5 4h12l-2.5 4L17 12H5" }]],
  themNguoi: [["path", { d: "M13.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M3.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" }]],
  chuong: [["path", { d: "M3 18h18M5 18a7 7 0 0 1 14 0M12 11V8M10 8h4" }]],
  taxi: [["path", { d: "M5 15l1.5-4.5A2 2 0 0 1 8.4 9h7.2a2 2 0 0 1 1.9 1.5L19 15M3 15h18v3H3zM10 9V6h4v3M7 20.5h.01M17 20.5h.01" }]],
  toChuc: [["path", { d: "M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M3 21h18M8 8h3M8 12h3M8 16h3" }]],
  dienThoai: [["path", { d: "M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" }]],
  tinNhan: [["path", { d: "M4.5 5.5h15v10.5H9.5l-5 4z" }]],
};
const hinh = (ten: string, co = 24): SVGSVGElement => veHinh(HINH[ten] ?? HINH.themNguoi!, co);
/** Ô vuông chứa một hình (thẻ nổi bật đổi sang nền cát). */
const oHinh = (ten: string, noiBat = false): HTMLElement => h("span", { class: "gt-o-hinh", "data-noi-bat": noiBat }, hinh(ten));

export interface NguonGioiThieu {
  /** Mười bốn ô «Nội dung trang giới thiệu» (ADR-0262) từ `/api/dang-ky/cau-hinh`: tiêu đề, mô tả, điểm nổi, mức chiết khấu, bốn ô số. Phần còn lại của trang ở GIOI_THIEU. */
  noiDung: NoiDungGioiThieu;
  /** Loại đang mở ở cài đặt đăng ký (`/api/dang-ky/cau-hinh`): thẻ «Dành cho ai» đúng các loại này. */
  loaiMo: readonly { ma: string; ten: string; phan: string }[];
  phanToChucMo: boolean;
  /** Ô Quản trị hệ thống đặt «Bắt buộc», dòng ô tệp theo vai và công tắc «Tệp khác»: cho câu hỏi đáp về giấy tờ. */
  oBatBuoc: readonly string[];
  oTep: readonly DongOTep[];
  tepKhacMo: boolean;
}
export interface TuyGioiThieu {
  /** Hồ sơ công ty chủ (`GET /api/company`); `null` khi không đọc được. Gọi tối đa một lần cho mỗi lần dựng, không chặn việc vẽ. */
  congTy: () => Promise<CompanyDto | null>;
}

/** Cuộn tới thẻ đăng ký rồi đặt con trỏ vào ô email (tôn trọng «giảm chuyển động»). */
function toiTheDangKy(e: Event): void {
  e.preventDefault();
  const o = document.getElementById("dk-email");
  if (!o) return;
  const giam = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  (o.closest(".khoi") ?? o).scrollIntoView({ behavior: giam ? "auto" : "smooth", block: "center" });
  o.focus({ preventScroll: true });
}

const nhan = (chu: string): HTMLElement => h("p", { class: "gt-nhan" }, chu);
const daiDau = (n: string, tieuDe: string, moTa?: string): HTMLElement =>
  h("div", { class: "gt-dai-dau" }, nhan(n), h("h2", { class: "gt-h2" }, tieuDe), moTa ? h("p", { class: "gt-dan" }, moTa) : null);
const dai = (loai: string, nen: "phu" | "dam" | null, ...con: Child[]): HTMLElement =>
  h("section", { class: `gt-dai ${loai}`, "data-nen": nen ?? undefined }, h("div", { class: "gt-ruot" }, ...con));
const theCoBan = (o: HTMLElement, ten: string, moTa: string, them: Record<string, unknown> = {}): HTMLElement =>
  khoi({ thuoc: { ...them, class: "gt-the" } }, o, h("h3", { class: "gt-h3" }, ten), h("p", { class: "khoi-mo-ta" }, moTa));

type Dung = {
  anhNen: HTMLImageElement; hotlineDau: HTMLAnchorElement; hangLienHe: HTMLElement; moTaMoi: HTMLElement; canGap: HTMLElement; chanCty: HTMLElement; daDien: boolean;
};
let dung: Dung | null = null;

function dungTrang(nguon: NguonGioiThieu): Dung {
  // ---- Thanh đầu trang ----
  const hotlineDau = h("a", { class: "gt-hotline", hidden: true, href: "#" }) as HTMLAnchorElement;
  replaceChildren(byId("gt-dau"), h("div", { class: "gt-ruot gt-dau-trong" },
    h("img", { class: "gt-logo", src: G.anh.logo, alt: "Tour Đảo", width: 167, height: 30 }),
    h("div", { class: "gt-dau-phai" }, hotlineDau, h("a", { class: "gt-dau-loi", href: "/login" }, "Đăng nhập"))));

  // ---- Lời mời cạnh thẻ đăng ký ----
  const anhNen = h("img", { class: "gt-anh-nen", alt: "", src: G.anh.dauTrangNho, srcset: `${G.anh.dauTrangNho} 800w, ${G.anh.dauTrangLon} 1500w`, sizes: "100vw", fetchpriority: "high", width: 1500, height: 1000 }) as HTMLImageElement;
  const nd = ghepGioiThieu(nguon.noiDung); // ADR-0262: mức chiết khấu ghép vào tiêu đề, ô số thứ ba và thẻ chiết khấu từ MỘT ô
  const [td0, td1, td2] = nd.tieuDe;
  replaceChildren(byId("gt-loi-moi"),
    nhan(G.moDau.nhan),
    h("h1", { class: "gt-tieu-de" }, td0, h("em", null, td1), td2),
    h("p", { class: "gt-dan" }, nd.moTa),
    nd.diem.length ? h("ul", { class: "gt-tich" }, ...nd.diem.map((d) => h("li", null, hinh("tich", 20), d))) : null);

  // ---- Thân trang ----
  const conSo = dai("gt-so", null,
    khoi({ thuoc: { class: "gt-bang-so" } },
      h("div", { class: "gt-so-luoi" }, ...nd.conSo.map((c) => h("div", { class: "gt-so-o" }, h("strong", { class: "gt-so-so" }, c.so), h("span", { class: "gt-so-chu" }, c.chu)))),
      h("p", { class: "gt-doi-tac-lon" }, h("span", { class: "gt-doi-tac-dan" }, G.doiTacLon.dan), ...G.doiTacLon.ten.map((t) => h("span", { class: "gt-ten-hang" }, t)))));

  const quyenLoi = dai("gt-quyen-loi", null, daiDau(G.quyenLoi.nhan, G.quyenLoi.tieuDe, G.quyenLoi.moTa),
    luoi({ "data-can": "deu" }, ...G.quyenLoi.the.map((t) => theCoBan(oHinh(t.hinh, t.noiBat), t.ten, "moTa" in t ? t.moTa : nd.moTaTheChietKhau, { "data-cot": "3", "data-noi-bat": t.noiBat }))));

  const nenTang = dai("gt-nen-tang", "phu", daiDau(G.nenTang.nhan, G.nenTang.tieuDe, G.nenTang.moTa),
    h("div", { class: "gt-nen-tang-luoi" },
      luoi({ class: "gt-muc-luoi" }, ...G.nenTang.muc.map((m) => h("div", { class: "gt-muc", "data-cot": "6" }, oHinh(m.hinh), h("div", null, h("h3", { class: "gt-h3" }, m.ten), h("p", { class: "khoi-mo-ta" }, m.moTa))))),
      h("div", { class: "gt-ghep" },
        h("img", { class: "gt-ghep-lon", src: G.anh.thuyCung, alt: "", width: 1000, height: 667, loading: "lazy" }),
        h("img", { class: "gt-ghep-nho", src: G.anh.xe, alt: "", width: 480, height: 320, loading: "lazy" }),
        h("div", { class: "gt-the-noi" }, oHinh("tich"), h("div", null, h("strong", null, G.nenTang.theNoi.ten), h("span", null, G.nenTang.theNoi.moTa))))));

  const ai = theDanhChoAi(nguon.loaiMo, nguon.phanToChucMo);
  const theToChuc = ai.toChuc.length
    ? khoi({ thuoc: { class: "gt-the gt-to-chuc" } }, h("div", { class: "gt-hang-to-chuc" }, oHinh("toChuc"),
      h("div", null, h("h3", { class: "gt-h3" }, G.danhChoAi.toChuc.tieuDe), h("p", { class: "khoi-mo-ta" }, G.danhChoAi.toChuc.moTa), h("p", { class: "khoi-mo-ta gt-danh-cho" }, `${G.danhChoAi.toChuc.danhCho} ${ai.toChuc.join(" · ")}`)),
      h("a", { class: "nut", "data-cap": "phu", href: "#dk-email", onclick: toiTheDangKy }, "Đăng ký cho công ty")))
    : null;
  const danhChoAi = ai.the.length || theToChuc
    ? dai("gt-danh-cho-ai", null, daiDau(G.danhChoAi.nhan, G.danhChoAi.tieuDe, G.danhChoAi.moTa),
      luoi({ "data-can": "deu" }, ...ai.the.map((t) => theCoBan(oHinh(t.hinh), t.ten, t.moTa, { "data-cot": "3" })), theToChuc))
    : null;

  const cacBuoc = dai("gt-cac-buoc", "phu", daiDau(G.cacBuoc.nhan, G.cacBuoc.tieuDe),
    h("ol", { class: "gt-buoc" }, ...G.cacBuoc.buoc.map((b) => h("li", null, h("div", null, h("h3", { class: "gt-h3" }, b.ten), h("p", { class: "khoi-mo-ta" }, b.moTa))))));

  const canGap = h("span", { hidden: true });
  const hoi = (cau: string, ...dap: Child[]): HTMLElement => h("details", null, h("summary", null, cau), h("p", { class: "khoi-mo-ta" }, ...dap));
  const hoiDap = dai("gt-hoi-dap", null, daiDau(G.hoiDap.nhan, G.hoiDap.tieuDe),
    h("div", { class: "gt-hoi" },
      Object.assign(hoi(G.hoiDap.phi.hoi, G.hoiDap.phi.dap), { open: true }),
      hoi(G.hoiDap.giayTo.hoi, cauGiayTo({ oBatBuoc: nguon.oBatBuoc, oTep: nguon.oTep, tepKhacMo: nguon.tepKhacMo, coToChuc: nguon.phanToChucMo })),
      hoi(G.hoiDap.hoaHong.hoi, G.hoiDap.hoaHong.dap),
      hoi(G.hoiDap.duyet.hoi, G.hoiDap.duyet.dap, canGap)));

  const moTaMoi = h("p", { class: "gt-dan" }, G.loiMoi.moTa);
  const hangLienHe = h("div", { class: "gt-hang-lien-he" }, h("a", { class: "nut", "data-co": "lon", href: "#dk-email", onclick: toiTheDangKy }, "Đăng ký ngay"));
  const loiMoi = dai("gt-moi-cuoi", "dam", nhan(G.loiMoi.nhan), h("h2", { class: "gt-h2" }, G.loiMoi.tieuDe), moTaMoi, hangLienHe);

  const chanCty = h("p", { class: "gt-chan-cty", hidden: true });
  const chan = h("footer", { class: "gt-chan" }, h("div", { class: "gt-ruot gt-chan-trong" }, chanCty, h("p", null, h("a", { href: G.chan.webUrl, rel: "noopener" }, G.chan.web))));

  replaceChildren(byId("gt-than"), conSo, quyenLoi, nenTang, danhChoAi, cacBuoc, hoiDap, loiMoi, chan);
  return { anhNen, hotlineDau, hangLienHe, moTaMoi, canGap, chanCty, daDien: false };
}

/** Điền thông tin công ty vào các chỗ cần: hotline thanh đầu, hai nút của dải mời, câu «Cần gấp, gọi …», chân trang. Thiếu số hợp lệ thì chỗ về số vẫn ẩn; chân trang giữ các phần có chữ. */
function dienCongTy(d: Dung, c: CompanyDto | null): void {
  if (d.daDien || !c) return;
  d.daDien = true;
  const lh: LienHe | null = lienHeTuHotline(c.hotline);
  const phan: Child[] = [];
  const them = (n: Child): void => { if (phan.length) phan.push(" · "); phan.push(n); };
  if (c.name.trim()) them(h("strong", null, c.name.trim()));
  if (c.taxCode.trim()) them(`${G.chan.nhanMst}: ${c.taxCode.trim()}`);
  if (c.address.trim()) them(c.address.trim());
  const hotlineChu = (c.hotline ?? "").trim();
  if (hotlineChu) them(`${G.chan.nhanHotline}: ${hotlineChu}`); // chữ nguyên văn của hồ sơ, kể cả khi không dựng được liên kết gọi
  if (phan.length) { replaceChildren(d.chanCty, ...phan); d.chanCty.hidden = false; }
  if (!lh) return;
  d.hotlineDau.href = lh.tel;
  replaceChildren(d.hotlineDau, hinh("dienThoai", 20), lh.hien);
  d.hotlineDau.hidden = false;
  const so = lh.hien;
  d.hangLienHe.append(h("a", { class: "nut", "data-co": "lon", "data-nen": "toi", href: lh.tel }, hinh("dienThoai", 20), "Gọi ", so));
  if (lh.zalo) d.hangLienHe.append(h("a", { class: "nut", "data-co": "lon", "data-nen": "toi", href: lh.zalo, target: "_blank", rel: "noopener" }, hinh("tinNhan", 20), "Nhắn Zalo"));
  d.moTaMoi.textContent = `${G.loiMoi.moTa} ${G.loiMoi.moTaCoLienHe}`;
  replaceChildren(d.canGap, ` ${G.hoiDap.duyet.canGap} `, h("a", { href: lh.tel }, so), ".");
  d.canGap.hidden = false;
}

const VUNG = ["gt-dau", "gt-loi-moi", "gt-than"];

/** Bật chế độ giới thiệu: dựng DOM lần đầu, hiện ba vùng chứa và ảnh nền, đặt `data-gioi-thieu` ở body. */
export function batGioiThieu(nguon: NguonGioiThieu, tuy: TuyGioiThieu): void {
  dung ??= dungTrang(nguon);
  const d = dung;
  document.querySelector(".gt-mo-dau")?.prepend(d.anhNen);
  document.body.toggleAttribute("data-gioi-thieu", true);
  for (const id of VUNG) byId(id).hidden = false;
  if (!d.daDien) void tuy.congTy().then((c) => dienCongTy(d, c), () => undefined);
}

/** Tắt chế độ giới thiệu (mọi bước sau email, trang đóng đăng ký): ẩn ba vùng chứa, gỡ ảnh nền; từ bật sang tắt thì cuộn về đầu trang. */
export function tatGioiThieu(): void {
  const dangBat = document.body.hasAttribute("data-gioi-thieu");
  document.body.toggleAttribute("data-gioi-thieu", false);
  for (const id of VUNG) byId(id).hidden = true;
  dung?.anhNen.remove();
  if (dangBat) window.scrollTo(0, 0);
}
