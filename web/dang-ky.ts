// Trang CÔNG KHAI «Đăng ký làm đối tác» (ADR-0206 Đ5, Đ6, Đ9, Đ14; ADR-0207 Đ3, Đ7; ADR-0208 Đ2, Đ3, Đ9; đợt 1 Task 12). Người chưa có tài khoản:
//   email → mã 6 số (Turnstile ở bước xin mã) → phiếu (vai, thông tin, hai ảnh căn cước, đồng ý chính sách riêng tư) → gửi; trang trạng thái; phiếu đã duyệt ⇒ xin mã MỚI rồi tự đặt PIN.
// Không khung chung. Mọi lời gọi đi qua `api()` (web/api.ts) bọc trong `goiDk()` (đổi lỗi sang `Loi`); 401 của người đăng ký mang mã riêng nên không bị đưa về /login.
// Cổng là cookie đăng ký (HttpOnly, máy chủ tự kiểm); trang không giữ dữ liệu khai ở đâu ngoài các ô đang mở (không localStorage). Ảnh thu nhỏ trên máy trước khi gửi (bỏ toạ độ chụp);
// HEIC trình duyệt không mở được và PDF gửi nguyên (ADR-0208 Đ9). Trang KHÔNG xem lại được ảnh đã gửi (Đ3) — chỉ «Đã gửi» / «Chưa tải xong» theo ô. Chỉ dựng DOM bằng h().
// Khuôn Biểu mẫu của khung gốc (ADR-0222, đợt E): mỗi phần của bước là một `khoi()`, ô bằng `truong()`; nút chính của bước đi vào thanh nút cuối biểu mẫu qua `datNutTrang()`.
// Phần giới thiệu (web/dang-ky-gioi-thieu.ts, đặc tả 2026-12-09): chỉ ở bước email khi đang nhận đăng ký — thẻ email thành thẻ đăng ký của dải mở đầu, «Gửi mã» nằm trong thẻ;
// mọi bước sau và trang đóng đăng ký gọi `tatGioiThieu()`. Trang gọi thêm `GET /api/company` (công khai) một lần, không chặn việc vẽ.
import type { CompanyDto, PhieuDangKyDto, TaiKhoanDaMoDto } from "../src/shared/contracts";
import { nhanLoaiTep } from "../src/shared/tep-dinh-kem";
import { maBase64 } from "../src/shared/tep-hien-thi";
import { CAU_O_BAT_BUOC, KHOA_DIEN_THOAI_DANG_NHAP, KHOA_VAI, KHU_TO_CHUC, NHOM_TO_CHUC, dungThanGui, giaTriTruoc, giaTriTruocToChuc, goiYTruoc, goiYTruocToChuc, oBatBuoc, oCuaKhu, type KhuO, type ODung } from "../src/shared/dang-ky-truong";
import { CAU_DONG_DANG_KY, CHU_DANG_KY, LOI_VAO_DANG_KY, O_TEP_CUA_KHU, TIEU_DE_KHU_TO_CHUC, anhToChucConLai } from "../src/shared/dang-ky-giao-dien";
import { CAU_TEP_WORD, O_TEP, giongTepWord, nhanOTep, oTheoVai, phanCuaO, type DongOTep } from "../src/shared/dang-ky-o-tep";
import { ApiError, api } from "./api";
import { GIOI_THIEU } from "../src/shared/trang-gioi-thieu-noi-dung";
import type { NoiDungGioiThieu } from "../src/shared/noi-dung-gioi-thieu";
import { byId, h, replaceChildren } from "./dom";
import { batGioiThieu, tatGioiThieu } from "./dang-ky-gioi-thieu";
import { khoi, luoi, thanhNut, truong } from "./khung";
import { ACCEPT_ANH_PDF, thuNhoAnh } from "./thu-nho-anh";
import { KHOA_DIEN_SAN_DANG_NHAP, KHOA_DIEN_SAN_QUEN_PIN } from "../src/shared/dinh-danh-dang-nhap";
import { CAU_CHO_HAU_KIEM_DOI_TAC } from "../src/shared/tra-sau";

type CauHinh = {
  nhanDangKy: boolean; loaiMo: { ma: string; ten: string; phan: string }[]; mucBatBuoc: { ma: string; nhan: string }[]; chinhSachRiengTu: number | null;
  /** Phần tổ chức mở được (chính sách riêng tư đang hiệu lực có dấu thu thông tin tổ chức); loại giấy phép thêm chọn được. */
  phanToChucMo: boolean; giayPhepThem: { ma: string; ten: string; coHan: boolean }[];
  /** Ô tệp theo vai (ADR-0233): dòng hiệu lực của bảng; ô hiện ra chọn bằng `oTheoVai` (cùng hàm với máy chủ). «Tệp khác» chỉ khi `tepKhacMo`. */
  oTep: DongOTep[]; tepKhacMo: boolean;
  /** Ô Quản trị hệ thống đặt «Bắt buộc» (ADR-0255); dấu «*» và luật máy chủ cùng đọc qua `oBatBuoc`. */
  oBatBuoc?: string[];
  /** Công tắc «Mở tài khoản ngay» (ADR-0257 Đ7): bật ⇒ phiếu cá nhân gửi lần đầu có ô mã PIN. Máy chủ cũ ⇒ vắng. */
  moTaiKhoanNgay?: boolean;
  /** «Nội dung trang giới thiệu» (ADR-0262): mười bốn ô Quản trị hệ thống sửa. null (đọc lỗi) hoặc vắng (máy chủ cũ) ⇒ không hiện phần giới thiệu, bước email như thường. */
  noiDungGioiThieu?: NoiDungGioiThieu | null;
};
class Loi extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
const CAU_MANG = "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";

/** Mọi lời gọi qua `api()` (web/api.ts — vé chống ghi trùng; route công khai bỏ qua vé, máy chủ tự chống bấm hai lần). 401 của người đăng ký mang mã `registration_session_required`
 *  (không phải `unauthenticated`) nên api() KHÔNG đưa về /login của nhân viên; lỗi đổi sang `Loi` để trang xử lý. Thân là chuỗi JSON nên trình duyệt luôn gửi Content-Length (411). */
async function goiDk<T>(duong: string, method = "GET", than?: unknown, henGioMs?: number): Promise<T> {
  try {
    return await api<T>(duong, { method, body: than, henGioMs });
  } catch (e) {
    if (e instanceof ApiError) throw new Loi(e.status, e.code, e.message);
    throw new Loi(0, "mang", CAU_MANG);
  }
}

const loiEl = byId("dk-loi");
const baoEl = byId("dk-bao");
const goc = byId("dk-goc");
/** Hồ sơ công ty chủ cho phần giới thiệu (hotline, chân trang). Gọi một lần, lúc phần giới thiệu bật; lỗi (404, mạng) ⇒ null và các chỗ đó ẩn. */
let congTyDk: Promise<CompanyDto | null> | null = null;
const layCongTy = (): Promise<CompanyDto | null> => (congTyDk ??= goiDk<{ company: CompanyDto }>("/api/company").then(
  (r) => { const c = r?.company ?? null; if (!c) congTyDk = null; return c; }, // không có hồ sơ thì không nhớ kết quả rỗng
  () => { congTyDk = null; return null; }, // lỗi đọc: lần bật phần giới thiệu sau gọi lại
));
const CAU_CHON_VAI = "Hãy chọn vai người dùng xin đăng ký, hoặc nhập mã vào tổ chức.";
const hienLoi = (m: string | null) => { loiEl.hidden = m === null; loiEl.textContent = m ?? ""; };
const hienBao = (m: string | null) => { baoEl.hidden = m === null; baoEl.textContent = m ?? ""; };
const cauCua = (e: unknown) => (e instanceof Loi ? e.message : CAU_MANG);

let cauHinh: CauHinh = { nhanDangKy: false, loaiMo: [], mucBatBuoc: [], chinhSachRiengTu: null, phanToChucMo: false, giayPhepThem: [], oTep: [], tepKhacMo: false };
let siteKey: string | null = null;
let emailDaNhap = "";

// ---- Turnstile (khuôn web/login.ts; bẫy ở web/CLAUDE.md: id khung không là «turnstile», không gọi ready(), theme sáng, hỏi lại cấu hình sau 403/503) ----
interface TurnstileApi { render(el: HTMLElement, o: Record<string, unknown>): string | undefined; reset(id?: string): void }
const tsWin = window as unknown as { turnstile?: TurnstileApi };
let tsTai: Promise<TurnstileApi> | null = null;
function taiTurnstile(): Promise<TurnstileApi> {
  if (tsWin.turnstile) return Promise.resolve(tsWin.turnstile);
  tsTai ??= new Promise<TurnstileApi>((ok, hong) => {
    const s = h("script", { src: "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" });
    const thua = () => { tsTai = null; s.remove(); hong(new Error("turnstile")); };
    const hen = setTimeout(thua, 15_000);
    s.addEventListener("load", () => { clearTimeout(hen); if (tsWin.turnstile) ok(tsWin.turnstile); else thua(); });
    s.addEventListener("error", () => { clearTimeout(hen); thua(); });
    document.head.append(s);
  });
  return tsTai;
}
async function hoiCauHinhDangNhap(): Promise<void> {
  try {
    siteKey = (await goiDk<{ turnstileSiteKey: string | null }>("/api/auth/config")).turnstileSiteKey ?? null;
  } catch {
    siteKey = null;
  }
}
/** Bẫy web/CLAUDE.md: `siteKey` từng kẹt null khi lần hỏi lúc mở trang lỗi. Sau 403/503 Turnstile: hỏi lại; có khoá mà trước đó chưa có ⇒ dựng lại bước đang mở để widget hiện. */
let buocLai: (() => void) | null = null;
async function hoiLaiTurnstile(loi: string): Promise<void> {
  const truoc = siteKey;
  await hoiCauHinhDangNhap();
  if (siteKey !== null && truoc === null && buocLai) { buocLai(); hienLoi(loi); }
}
/** Khung xác minh người thật + hàm lấy token hiện có (null khi máy chủ không bật Turnstile hoặc chưa xong). */
function khungTurnstile(): { el: HTMLElement; token: () => string | null; datLai: () => void } {
  const el = h("div", { class: "dk-ts", id: "dk-xac-minh-nguoi" });
  let token: string | null = null;
  let id: string | null = null;
  void (async () => {
    if (siteKey === null) return;
    replaceChildren(el, h("p", { class: "muted", role: "status" }, "Đang tải xác minh…"));
    try {
      const ts = await taiTurnstile();
      replaceChildren(el);
      id = ts.render(el, {
        sitekey: siteKey, theme: "light", language: "vi-vn", size: el.clientWidth >= 300 ? "flexible" : "compact",
        callback: (t: string) => { token = t; }, "expired-callback": () => { token = null; }, "error-callback": () => { token = null; return true; },
      }) ?? null;
    } catch {
      replaceChildren(el, h("p", { class: "o-loi" }, "Chưa tải được bước xác minh người thật. Kiểm tra kết nối mạng rồi tải lại trang."));
    }
  })();
  return { el, token: () => token, datLai: () => { token = null; if (id !== null) tsWin.turnstile?.reset(id); } };
}

// ---- Ô nhập dùng chung ----
// Dấu «*» (chủ dự án 9/12): chỉ ô máy chủ đòi lúc gửi mới có; ô khác để như cũ. Dấu là phần tử riêng ẩn với máy đọc màn hình (ô mang `aria-required`).
/** Gắn hoặc gỡ dấu «*» ở cuối nhãn `nhan`, và `aria-required` trên ô `oEl`. */
function datSao(nhan: Element, oEl: Element, co: boolean): void {
  nhan.querySelector(":scope > .dau-sao")?.remove();
  if (co) nhan.append(h("span", { class: "dau-sao", "aria-hidden": "true" }, " *"));
  if (co) oEl.setAttribute("aria-required", "true");
  else oEl.removeAttribute("aria-required");
}
/** Câu chú thích đặt đầu bước có ô bắt buộc. */
const chuThichSao = () => h("p", { class: "khoi-mo-ta dk-chu-thich-sao" }, CAU_O_BAT_BUOC);
/** Ô Quản trị hệ thống đã đặt «Bắt buộc» (cùng danh sách lệnh gửi phiếu kiểm — ADR-0255). */
const dsChon = (): string[] => cauHinh.oBatBuoc ?? [];
function o(nhan: string, input: HTMLInputElement | HTMLSelectElement, goiY?: string, batBuoc = false): HTMLElement {
  const wrap = truong(nhan, input, goiY ? { goiY } : {});
  if (batBuoc && wrap.firstElementChild) datSao(wrap.firstElementChild, input, true);
  return wrap;
}
const oGo = (id: string, type: string, extra: Record<string, unknown> = {}) => h("input", { id, type, class: "o", ...extra }) as HTMLInputElement;
/** Gắn việc bấm cho một nút đã dựng (chữ nút viết thẳng ở chỗ dựng để bảng tham chiếu đối chiếu được). */
const nut = (el: HTMLButtonElement, onclick: () => void): HTMLButtonElement => { el.addEventListener("click", onclick); return el; };
const B = (cap: "chinh" | "phu" | "loi", attrs: Record<string, unknown> = {}) => ({ type: "button", class: "nut", "data-cap": cap, ...attrs });
async function bamNutDk(n: HTMLButtonElement, viec: () => Promise<void>): Promise<void> {
  if (n.disabled) return;
  n.disabled = true;
  hienLoi(null);
  try {
    await viec();
  } catch (e) {
    if (e instanceof Loi && e.status === 401 && e.code === "registration_session_required") { buocEmail(e.message); return; }
    if (e instanceof Loi && (e.code === "turnstile_failed" || e.code === "turnstile_unavailable")) void hoiLaiTurnstile(cauCua(e));
    hienLoi(cauCua(e));
  } finally {
    n.disabled = false;
  }
}

// ---- Thanh nút cuối biểu mẫu (khuôn Biểu mẫu): tệp kiểu quyết thanh nào hiện (#thanh-nut từ 560, #thanh-day hẹp hơn); các nút của bước đi theo thanh đang hiện ----
const thanhNutEl = byId("thanh-nut");
const thanhDayEl = byId("thanh-day");
let nutTrang: HTMLElement[] = [];
function datChoNutTrang(): void {
  const dau = nutTrang[0];
  if (!dau) return;
  const hep = thanhDayEl.getClientRects().length > 0;
  thanhDayEl.classList.toggle("dang-an", !hep);
  const dich = hep ? thanhDayEl : thanhNutEl;
  if (dau.parentElement === dich) return;
  const tieuDiem = nutTrang.find((n) => n === document.activeElement);
  dau.classList.toggle("day-phai", !hep); // cụm nút dồn sang phải: nút chính ở mép phải, nút lối (Quay lại) cạnh trái nó
  dich.append(...nutTrang);
  tieuDiem?.focus();
}
/** Đặt nút của bước đang mở vào thanh nút của trang (nút chính sau cùng). Không truyền nút ⇒ ẩn cả hai thanh (thanh dính đáy rỗng là một dải trắng). */
function datNutTrang(...ds: HTMLElement[]): void {
  nutTrang = ds;
  replaceChildren(thanhNutEl);
  replaceChildren(thanhDayEl);
  thanhNutEl.hidden = ds.length === 0;
  thanhDayEl.hidden = ds.length === 0;
  datChoNutTrang();
}
if (typeof ResizeObserver !== "undefined") new ResizeObserver(datChoNutTrang).observe(thanhDayEl);

// ---- Bước 1: email ----
function buocEmail(loiTruoc: string | null = null): void {
  buocLai = () => buocEmail();
  hienLoi(loiTruoc);
  hienBao(null);
  const dong = !cauHinh.nhanDangKy || cauHinh.loaiMo.length === 0;
  const email = oGo("dk-email", "email", { autocomplete: "email", inputmode: "email", value: emailDaNhap, required: true });
  const ts = khungTurnstile();
  const noiDung = cauHinh.noiDungGioiThieu ?? null;
  const gioiThieu = !dong && noiDung !== null; // đang nhận đăng ký và đọc được nội dung: thẻ email là thẻ đăng ký của dải mở đầu, «Gửi mã» nằm trong thẻ
  const gui = nut(h("button", B("chinh", { id: "dk-gui-ma", "data-co": "lon", "data-tong": gioiThieu ? "san-ho" : undefined }), "Gửi mã") as HTMLButtonElement, () => void bamNutDk(gui, async () => {
    const e = email.value.trim();
    if (!e) { hienLoi("Hãy nhập email."); return; }
    if (siteKey !== null && !ts.token()) { hienLoi("Hãy chờ bước xác minh người thật xong rồi bấm lại."); return; }
    try {
      await goiDk("/api/dang-ky/ma", "POST", { email: e, turnstileToken: ts.token() ?? undefined });
    } finally {
      ts.datLai(); // token đã bị máy chủ đốt (đạt hay không)
    }
    emailDaNhap = e;
    // Mục 6: chữ điền sẵn của lượt trước (người khác dùng chung máy) không được theo sang màn Đăng nhập / Quên mã PIN của lượt này.
    try { sessionStorage.removeItem(KHOA_DIEN_SAN_DANG_NHAP); sessionStorage.removeItem(KHOA_DIEN_SAN_QUEN_PIN); } catch { /* sessionStorage bị chặn */ }
    buocMa();
  }));
  if (gioiThieu && noiDung) {
    email.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); gui.click(); } });
    replaceChildren(goc,
      khoi({ tieuDe: LOI_VAO_DANG_KY, idTieuDe: "dk-ten-email", moTa: CHU_DANG_KY.giaiThichEmail },
        chuThichSao(), o("Email", email, undefined, true), ts.el, thanhNut(null, gui),
        h("p", { class: "khoi-mo-ta gt-da-co" }, GIOI_THIEU.moDau.daCoTaiKhoan, " ", h("a", { href: "/login" }, "Đăng nhập"))));
    datNutTrang(); // nút nằm trong thẻ: ẩn hai thanh nút của trang
    batGioiThieu({ noiDung, loaiMo: cauHinh.loaiMo, phanToChucMo: cauHinh.phanToChucMo, oBatBuoc: dsChon(), oTep: cauHinh.oTep, tepKhacMo: cauHinh.tepKhacMo }, { congTy: layCongTy });
    return;
  }
  tatGioiThieu();
  replaceChildren(goc,
    dong ? h("div", { class: "alert warn", id: "dk-dong", role: "status" }, h("p", null, CAU_DONG_DANG_KY), h("p", null, CHU_DANG_KY.dongVaoLai)) : null,
    khoi({ tieuDe: dong ? CHU_DANG_KY.tieuDeVaoLai : CHU_DANG_KY.tieuDeEmail, idTieuDe: "dk-ten-email", moTa: CHU_DANG_KY.giaiThichEmail },
      chuThichSao(), o("Email", email, undefined, true), ts.el));
  datNutTrang(gui);
}

/** Mục 5 (rà soát 14/12/2026): một ô chọn hiện / ẩn cả hai ô mã PIN. */
function oHienPin(id: string, ...oPin: HTMLInputElement[]): HTMLElement {
  const hien = h("input", { type: "checkbox", id, class: "o-tick" }) as HTMLInputElement;
  hien.addEventListener("change", () => { for (const x of oPin) x.type = hien.checked ? "text" : "password"; });
  return h("label", { class: "check" }, hien, h("span", null, "Hiện mã PIN"));
}

const CAU_PIN_CHUA_DUNG = "Mã PIN bạn vừa nhập chưa được dùng. Khi phiếu được duyệt, Tour Đảo gửi thư để bạn tự đặt mã PIN.";

// ---- Bước 2: mã ----
function buocMa(): void {
  tatGioiThieu();
  hienBao(CHU_DANG_KY.daGuiMa);
  const ma = oGo("dk-ma", "text", { inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6, pattern: "[0-9]{6}" });
  const xn = nut(h("button", B("chinh", { id: "dk-xac-nhan-ma", "data-co": "lon" }), "Xác nhận") as HTMLButtonElement, () => void bamNutDk(xn, async () => {
    try {
      await goiDk<{ trangThai: string }>("/api/dang-ky/xac-nhan", "POST", { email: emailDaNhap, ma: ma.value.trim() });
    } catch (e) {
      // ADR-0263 Đ3: email đã là email đăng nhập (c) hoặc của tài khoản ngưng (d) — máy chủ không mở phiếu, mã đã tiêu.
      if (e instanceof Loi && (e.code === "email_has_account" || e.code === "email_account_suspended")) { veEmailDaCo(e.code === "email_has_account", e.message); return; }
      throw e;
    }
    hienBao(null);
    await taiPhieu();
  }));
  // Rà soát 14/12/2026 (mục 3): lối «Gửi lại mã» ngay dưới ô mã (về bước email, email giữ nguyên — xin mã mới phải qua xác minh người thật lần nữa).
  const guiLai = nut(h("button", B("phu", { id: "dk-gui-lai-ma" }), "Gửi lại mã") as HTMLButtonElement, () => buocEmail());
  replaceChildren(goc, khoi({ tieuDe: CHU_DANG_KY.tieuDeMa, idTieuDe: "dk-ten-ma", moTa: `Mã đã gửi tới ${emailDaNhap}.` }, chuThichSao(), o("Mã 6 số", ma, undefined, true),
    h("p", { class: "khoi-mo-ta" }, "Chưa nhận được mã sau vài phút?"), h("div", null, guiLai)));
  datNutTrang(nut(h("button", B("loi"), "Quay lại") as HTMLButtonElement, () => buocEmail()), xn);
}

// ---- ADR-0263 Đ3: email đã gắn một tài khoản ----
/** (c) «Email này đã có tài khoản Tour Đảo.» + «Đăng nhập», «Quên mã PIN?» (email điền sẵn qua sessionStorage, không qua địa chỉ trang; mã đăng ký không dùng để đặt PIN —
 *  trang Quên mã PIN xin mã mới). (d) «… đang ngưng …»: không lối nào ngoài quay lại. */
function veEmailDaCo(hoatDong: boolean, cau: string): void {
  buocLai = null;
  hienLoi(null);
  hienBao(null);
  try { if (emailDaNhap) { sessionStorage.setItem(KHOA_DIEN_SAN_DANG_NHAP, emailDaNhap); sessionStorage.setItem(KHOA_DIEN_SAN_QUEN_PIN, emailDaNhap); } } catch { /* sessionStorage bị chặn: không điền sẵn */ }
  replaceChildren(goc, khoi({ tieuDe: hoatDong ? "Email đã có tài khoản" : "Tài khoản đang ngưng", idTieuDe: "dk-ten-email-da-co", thuoc: { id: "dk-email-da-co" } },
    h("p", { id: "dk-cau-email-da-co" }, cau),
    hoatDong ? h("p", { class: "khoi-mo-ta" }, "Muốn đăng ký thêm công ty của bạn, hãy liên hệ Tour Đảo.") : null));
  datNutTrang(...(hoatDong
    ? [h("a", { class: "nut", "data-cap": "phu", href: "/quen-ma-pin", id: "dk-sang-quen-pin" }, "Quên mã PIN?"),
      h("a", { class: "nut", "data-cap": "chinh", "data-co": "lon", href: "/login", id: "dk-sang-dang-nhap-da-co" }, "Đăng nhập")]
    : [nut(h("button", B("loi", { id: "dk-ve-email" }), "Quay lại") as HTMLButtonElement, () => buocEmail())]));
  window.scrollTo(0, 0);
}

// ---- Phiếu ----
async function taiPhieu(): Promise<void> {
  const p = await goiDk<PhieuDangKyDto>("/api/dang-ky/phieu");
  vePhieu(p);
}
const ngayGio = (iso: string | null) => (iso ? new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** «Thoát phiếu này» trên máy này: máy chủ xoá cookie đăng ký, trang về bước email (để vào phiếu khác). Phiếu không đổi. */
function nutThoat(): HTMLElement {
  const t = nut(h("button", B("loi", { id: "dk-thoat" }), "Thoát phiếu này") as HTMLButtonElement, () => void bamNutDk(t, async () => {
    await goiDk("/api/dang-ky/phien/thoat", "POST", {});
    emailDaNhap = "";
    buocEmail();
    hienBao(CHU_DANG_KY.daThoat);
  }));
  return h("div", null, t);
}
function dauPhieu(p: PhieuDangKyDto): HTMLElement {
  return khoi({ thuoc: { class: "dk-tom-tat", id: "dk-trang-thai" } },
    h("p", null, h("span", { class: "muted" }, "Mã phiếu: "), h("strong", null, p.maPhieu)),
    h("p", null, h("span", { class: "muted" }, "Trạng thái: "), h("span", { class: "huy-hieu", "data-tong": p.trangThai === "DA_DUYET" ? "la" : p.trangThai === "TU_CHOI" || p.trangThai === "HET_HAN" ? "do" : p.trangThai === "CAN_BO_SUNG" ? "cat" : "bien", id: "dk-nhan-trang-thai" }, p.nhanTrangThai)),
    p.loai ? h("p", null, h("span", { class: "muted" }, "Vai người dùng xin đăng ký: "), p.loai.ten) : null,
    p.guiLuc ? h("p", null, h("span", { class: "muted" }, "Gửi lúc: "), ngayGio(p.guiLuc)) : null,
    p.lyDo ? h("p", { class: "dk-ly-do", id: "dk-ly-do" }, h("span", { class: "muted" }, "Lý do: "), p.lyDo.cau) : null,
    p.hanLuc && (p.trangThai === "DANG_DIEN" || p.trangThai === "CAN_BO_SUNG") ? h("p", { class: "muted" }, `Phiếu được giữ tới ${ngayGio(p.hanLuc)} nếu không có thao tác nào.`) : null,
    nutThoat());
}

function vePhieu(p: PhieuDangKyDto): void {
  tatGioiThieu();
  if (p.trangThai === "DANG_DIEN" || p.trangThai === "CAN_BO_SUNG") { veBieuMau(p); return; }
  if (p.trangThai === "DA_DUYET") { veDatPin(p); return; }
  const rut = p.trangThai === "CHO_XAC_MINH" || p.trangThai === "CHO_DUYET" ? nutRut() : null;
  replaceChildren(goc, dauPhieu(p),
    khoi({ tieuDe: "Ảnh và tệp đã gửi", idTieuDe: "dk-ten-tep-da-gui" }, ...dongTep(p)),
    p.trangThai === "CHO_XAC_MINH" || p.trangThai === "CHO_DUYET" ? h("p", { class: "doan-dan" }, CHU_DANG_KY.choXuLy) : null,
    rut);
  datNutTrang();
}
// Hai ô căn cước luôn có dòng (như trước ADR-0233); ô khác chỉ khi có tệp.
const dongTep = (p: PhieuDangKyDto) => [...new Set(["CCCD_MAT_TRUOC", "CCCD_MAT_SAU", ...p.tep.map((x) => x.o)])].map((ma) => {
  const t = p.tep.find((x) => x.o === ma);
  return h("p", { "data-o-tep": ma }, h("span", { class: "muted" }, `${nhanOTep(ma)}: `), t ? (t.trangThai === "DA_GUI" ? "Đã gửi" : "Chưa tải xong, hãy gửi lại") : "Chưa gửi");
});
function nutRut(): HTMLElement {
  const xacNhan = h("div", { class: "dk-hoi", hidden: true });
  const r = nut(h("button", B("phu", { id: "dk-rut" }), "Rút phiếu") as HTMLButtonElement, () => { xacNhan.hidden = false; });
  const co = nut(h("button", B("chinh", { "data-tong": "nguy-hiem", id: "dk-rut-chac" }), "Rút phiếu") as HTMLButtonElement, () => void bamNutDk(co, async () => { vePhieu(await goiDk<PhieuDangKyDto>("/api/dang-ky/phieu/rut", "POST", {})); hienBao(CHU_DANG_KY.daRut); }));
  replaceChildren(xacNhan, h("p", null, CHU_DANG_KY.hoiRut), thanhNut(null, co, nut(h("button", B("loi"), "Thôi") as HTMLButtonElement, () => { xacNhan.hidden = true; })));
  return khoi({ thuoc: { class: "dk-rut-khoi" } }, h("div", null, r), xacNhan); // nút xác nhận (nền đỏ) nằm trong khối, không thành nút chính của trang
}

type VaiMo = { ma: string; ten: string };
/** Tuỳ chọn một ô chọn vai: các vai đang mở, cộng vai đã lưu của phiếu (kể cả khi vai đó đã tắt sau đó). */
const tuyChonVai = (ds: readonly VaiMo[], hienTai: VaiMo | null): VaiMo[] => [...ds.filter((l) => l.ma !== hienTai?.ma), ...(hienTai ? [hienTai] : [])];
const giaTriO = (el: HTMLInputElement | HTMLSelectElement): string => (el instanceof HTMLInputElement && el.type === "checkbox" ? (el.checked ? "1" : "") : el.value);

function veBieuMau(p: PhieuDangKyDto): void {
  const bk = p.banKhaiTruoc;
  const khoaVai = p.phienBan > 0; // vai khoá sau lần gửi đầu (cả vai của tổ chức)
  const chonVai = h("select", { id: "dk-vai", class: "o", disabled: khoaVai },
    h("option", { value: "" }, "Chọn vai người dùng"),
    // Tên vai do máy chủ trả (ADR-0212 Đ1 mục 5): loại đang mở lấy từ cấu hình, loại của phiếu lấy từ phiếu (kể cả khi đã tắt sau đó). Vai «chỉ tổ chức» không đứng ở phần cá nhân (Đ2).
    ...tuyChonVai(cauHinh.loaiMo.filter((l) => l.phan !== "CHI_TO_CHUC"), p.loai).map((l) => h("option", { value: l.ma, selected: p.loai?.ma === l.ma }, l.ten))) as HTMLSelectElement;
  const chonVaiTc = h("select", { id: "dk-vai-to-chuc", class: "o", disabled: khoaVai },
    h("option", { value: "" }, CHU_DANG_KY.chonVaiToChuc),
    ...tuyChonVai(cauHinh.loaiMo.filter((l) => l.phan !== "CA_NHAN"), p.loaiToChuc).map((l) => h("option", { value: l.ma, selected: p.loaiToChuc?.ma === l.ma }, l.ten))) as HTMLSelectElement;
  // Công tắc phần tổ chức: ẩn hẳn khi chính sách chưa mở phần này; sau lần gửi đầu chỉ còn khi phiếu ĐÃ có phần tổ chức (khoá bật — máy chủ không cho bỏ).
  const coCongTac = cauHinh.phanToChucMo && (!khoaVai || p.loaiToChuc !== null);
  const oCongTac = h("input", { type: "checkbox", id: "dk-cong-tac-to-chuc", class: "o-tick", disabled: khoaVai, checked: p.loaiToChuc !== null || p.tep.some((t) => phanCuaO(t.o) === "TO_CHUC") }) as HTMLInputElement;
  const congTac = coCongTac ? oCongTac : null;
  const toChucBat = (): boolean => congTac !== null && congTac.checked;
  // Lưu nháp vai (ADR-0212 Đ4): vai cá nhân bắt buộc, TRỪ phiếu «chỉ tổ chức» (công tắc bật + vai của tổ chức đã chọn — Task 13); tắt công tắc ⇒ xoá vai tổ chức đã lưu. Chỉ gọi khi có đổi.
  const daLuu = { loai: p.loai?.ma ?? "", tc: p.loaiToChuc?.ma ?? "" };
  const luuVai = async (): Promise<void> => {
    const tc = toChucBat() ? chonVaiTc.value : "";
    if (khoaVai || (!chonVai.value && !tc && oBatBuoc(KHOA_VAI, dsChon(), false))) return; // vai không bắt buộc (ADR-0255) ⇒ bỏ chọn vai cũng lưu
    if (chonVai.value === daLuu.loai && tc === daLuu.tc) return;
    await goiDk<PhieuDangKyDto>("/api/dang-ky/phieu", "PUT", { loai: chonVai.value, loaiToChuc: tc || null });
    daLuu.loai = chonVai.value;
    daLuu.tc = tc;
  };
  const luuVaiBaoLoi = () => void (async () => { hienLoi(null); try { await luuVai(); } catch (e) { hienLoi(cauCua(e)); } })();
  chonVai.addEventListener("change", luuVaiBaoLoi);
  chonVaiTc.addEventListener("change", luuVaiBaoLoi);
  // Ô của biểu mẫu dựng từ tệp ánh xạ trường (ADR-0212 Đ9): không khai ô tay ở đây.
  const oVao = new Map<string, HTMLInputElement | HTMLSelectElement>();
  const phuThuoc: { wrap: HTMLElement; khi: "co-loai" | "co-han"; el: HTMLInputElement | HTMLSelectElement }[] = [];
  let oLoaiGiayPhep: HTMLSelectElement | null = null;
  const capNhatHien = () => {
    const ma = oLoaiGiayPhep?.value ?? "";
    const coHan = cauHinh.giayPhepThem.find((x) => x.ma === ma)?.coHan ?? false;
    for (const d of phuThuoc) {
      d.wrap.hidden = d.khi === "co-loai" ? ma === "" : !coHan;
      if (d.wrap.hidden) d.el.value = ""; // ô ẩn không mang giá trị cũ vào thân gửi
    }
  };
  const dungO = (m: ODung): HTMLElement => {
    const laToChuc = m.khoa.startsWith(`${NHOM_TO_CHUC}.`);
    const dau = laToChuc ? giaTriTruocToChuc(m.khoa, p.toChuc) : giaTriTruoc(m.khoa, bk);
    const goiY = laToChuc ? goiYTruocToChuc(m.khoa, p.toChuc) : goiYTruoc(m.khoa, bk);
    if (m.kieu === "tich") {
      const tick = h("input", { type: "checkbox", id: m.id, class: "o-tick" }) as HTMLInputElement;
      oVao.set(m.khoa, tick);
      const chu = h("span", null, m.nhan);
      datSao(chu, tick, oBatBuoc(m.khoa, dsChon()));
      return h("label", { class: "check dk-o" }, tick, chu);
    }
    const tuyChon = m.nguonTuyChon === "giayPhepThem" ? cauHinh.giayPhepThem.map((t) => ({ value: t.ma, label: t.ten })) : (m.tuyChon ?? []);
    const el = m.kieu === "chon"
      ? h("select", { id: m.id, class: "o" }, h("option", { value: "" }, "(để trống)"), ...tuyChon.map((t) => h("option", { value: t.value, selected: t.value === dau }, t.label))) as HTMLSelectElement
      : oGo(m.id, m.kieu, { ...m.thuocTinh, value: dau });
    oVao.set(m.khoa, el);
    const wrap = o(m.nhan, el, goiY, oBatBuoc(m.khoa, dsChon()));
    if (m.nguonTuyChon === "giayPhepThem") { oLoaiGiayPhep = el as HTMLSelectElement; el.addEventListener("change", capNhatHien); }
    if (m.hienKhi) phuThuoc.push({ wrap, khi: m.hienKhi, el });
    return wrap;
  };
  const khuO = (khu: KhuO): HTMLElement[] => oCuaKhu("CA_NHAN", khu).map(dungO);
  const dongY = h("input", { type: "checkbox", id: "dk-dong-y", class: "o-tick" }) as HTMLInputElement;
  const chuDongY = h("span", null, CHU_DANG_KY.dongY);
  datSao(chuDongY, dongY, true); // máy chủ không nhận phiếu khi chưa đồng ý chính sách riêng tư (consent_required)
  const chinhSach = h("div", { class: "dk-chinh-sach", hidden: true, id: "dk-chinh-sach-than" });
  const xemChinhSach = nut(h("button", B("loi", { id: "dk-doc-chinh-sach" }), "Đọc chính sách riêng tư") as HTMLButtonElement, () => void (async () => {
    chinhSach.hidden = !chinhSach.hidden;
    if (chinhSach.hidden || chinhSach.childElementCount) return;
    try {
      const cs = await goiDk<{ noiDung?: string; dangCapNhat?: boolean }>("/api/chinh-sach-rieng-tu");
      replaceChildren(chinhSach, ...(cs.noiDung ? cs.noiDung.split(/\n+/).map((d) => h("p", null, d)) : [h("p", { class: "muted" }, "Chính sách riêng tư đang cập nhật.")]));
    } catch (e) { replaceChildren(chinhSach, h("p", { class: "o-loi" }, cauCua(e))); }
  })());

  // Ô tệp theo vai (ADR-0233): dựng MỘT lần mọi ô máy biết, rồi `capNhatOTep` chọn ô hiện theo vai đang chọn (cùng hàm `oTheoVai` với máy chủ). Ô không thuộc vai mà còn tệp
  // vẫn hiện kèm «Bỏ ảnh này» — nếu không, máy chủ báo `file_slot_not_allowed` mà không có lối ra. Ô căn cước ở khu «Căn cước công dân»; ô «Tệp khác» ở khu riêng.
  const oCaNhan = new Map(Object.keys(O_TEP).filter((ma) => phanCuaO(ma) === "CA_NHAN").map((ma) => [ma, oTep(ma, nhanOTep(ma), p, O_TEP[ma]!.tepKhac, O_TEP[ma]!.tepKhac)] as const)); // ô «Tệp khác»: tên đã là tiêu đề khu ⇒ chỉ giữ cho máy đọc màn hình
  const tepKhoi = h("div", { class: "dk-tep" });
  const tepKhacKhoi = h("div", { class: "dk-tep" });
  const khuTepKhac = khoi({ tieuDe: nhanOTep("TEP_KHAC"), idTieuDe: "dk-ten-tep-khac", moTa: CHU_DANG_KY.giaiThichTepKhac, thuoc: { "data-khu": "tepKhac" } }, tepKhacKhoi);
  // Phần tổ chức (ADR-0212 Đ4): mọi khu dựng từ tệp ánh xạ; ô ảnh nằm ở khu của nó. «Tệp khác của tổ chức» ở khu riêng cuối phần (ADR-0233 Đ2).
  const anhToChuc = new Map<string, OTep>();
  const khuToChuc: HTMLElement[] = [];
  for (const khu of KHU_TO_CHUC) { const dsO = oCuaKhu("TO_CHUC", khu).map(dungO);
    const maAnh = O_TEP_CUA_KHU[khu];
    const anh = maAnh ? oTep(maAnh, nhanOTep(maAnh), p, true) : null;
    if (anh && maAnh) anhToChuc.set(maAnh, anh);
    khuToChuc.push(khoi({ tieuDe: TIEU_DE_KHU_TO_CHUC[khu], idTieuDe: `dk-ten-${khu}`, thuoc: { "data-khu": khu } }, ...dsO, maAnh === "GPKD" ? h("p", { class: "khoi-mo-ta" }, CHU_DANG_KY.giaiThichAnhToChuc) : null, anh?.el ?? null));
  }
  const anhKhacTC = oTep("TEP_KHAC_TO_CHUC", nhanOTep("TEP_KHAC_TO_CHUC"), p, true, true);
  anhToChuc.set("TEP_KHAC_TO_CHUC", anhKhacTC);
  const khuTepKhacTC = khoi({ tieuDe: nhanOTep("TEP_KHAC_TO_CHUC"), idTieuDe: "dk-ten-tep-khac-to-chuc", moTa: CHU_DANG_KY.giaiThichTepKhac, thuoc: { "data-khu": "tepKhacToChuc" } }, anhKhacTC.el);
  // Trước khu «Xác nhận» (uỷ quyền) để xác nhận vẫn là bước cuối của phần tổ chức (người chấm giao diện 22/11, S4).
  const viTriXacNhan = khuToChuc.findIndex((el) => el.dataset.khu === "uyQuyen");
  khuToChuc.splice(viTriXacNhan < 0 ? khuToChuc.length : viTriXacNhan, 0, khuTepKhacTC);
  const capNhatOTep = (): void => {
    const dk = { tepKhacMo: cauHinh.tepKhacMo };
    const dsCaNhan = oTheoVai(cauHinh.oTep, "CA_NHAN", chonVai.value, dk);
    const caNhan = dsCaNhan.map((x) => x.o);
    for (const [ma, t] of oCaNhan) t.datBatBuoc(dsCaNhan.some((x) => x.o === ma && x.batBuoc));
    const hien = [...caNhan, ...[...oCaNhan.keys()].filter((ma) => !caNhan.includes(ma) && oCaNhan.get(ma)!.coTep())];
    for (const [ma, t] of oCaNhan) t.datNgoai(!caNhan.includes(ma));
    replaceChildren(tepKhoi, ...hien.filter((ma) => !O_TEP[ma]!.tepKhac).map((ma) => oCaNhan.get(ma)!.el));
    replaceChildren(tepKhacKhoi, ...hien.filter((ma) => O_TEP[ma]!.tepKhac).map((ma) => oCaNhan.get(ma)!.el));
    khuTepKhac.hidden = tepKhacKhoi.childElementCount === 0;
    const dsToChuc = oTheoVai(cauHinh.oTep, "TO_CHUC", chonVaiTc.value, dk);
    const toChuc = dsToChuc.map((x) => x.o);
    for (const [ma, t] of anhToChuc) t.datBatBuoc(dsToChuc.some((x) => x.o === ma && x.batBuoc));
    for (const [ma, t] of anhToChuc) { t.datNgoai(!toChuc.includes(ma)); t.el.hidden = !toChuc.includes(ma) && !t.coTep(); }
    khuTepKhacTC.hidden = anhKhacTC.el.hidden;
  };
  chonVai.addEventListener("change", capNhatOTep);
  chonVaiTc.addEventListener("change", capNhatOTep);
  capNhatOTep();
  capNhatHien();
  // Câu «Hãy chọn vai… hoặc nhập mã» hết đúng khi ô mã có chữ: tắt ngay, không đợi bấm gửi lại.
  // Nghe ở khung gốc vì ô mã dựng SAU đoạn này (khuO("maVao") nằm ở replaceChildren bên dưới).
  goc.addEventListener("input", () => {
    if (loiEl.textContent === CAU_CHON_VAI && oCuaKhu("CA_NHAN", "maVao").some((m) => oVao.get(m.khoa)?.value.trim())) hienLoi(null);
  });
  // ---- ADR-0257 Đ7: ô mã PIN khi công tắc «Mở tài khoản ngay» bật, phiếu gửi lần đầu (Đ1.2 c), không phần tổ chức, không mã vào tổ chức (b), không người giới thiệu
  // (bổ sung sau duyệt) — các ca đó máy chủ không mở, nên trang không xin PIN. Máy chủ kiểm lại mọi điều kiện; ca không mở trả thân phiếu thường, PIN bị bỏ. ----
  const pinMo = oGo("dk-pin-mo", "password", { inputmode: "numeric", maxlength: 6, autocomplete: "new-password" });
  const pinMo2 = oGo("dk-pin-mo-2", "password", { inputmode: "numeric", maxlength: 6, autocomplete: "new-password" });
  const cauDangNhap = h("p", { class: "khoi-mo-ta", id: "dk-cau-dang-nhap" });
  const khungMaMoi = h("div", { class: "dk-hoi", id: "dk-ma-moi", hidden: true });
  // Câu lỗi của riêng khối mã đứng NGAY trong khối: câu lỗi chung `#dk-loi` nằm đầu trang, khuất khi trang cuộn tới khối (bấm thử 11/12/2026, khổ 390 và 1280).
  const loiPin = h("p", { class: "alert", role: "alert", id: "dk-loi-pin", hidden: true });
  const baoLoiPin = (cau: string | null): void => { loiPin.hidden = cau === null; loiPin.textContent = cau ?? ""; if (cau !== null) { hienLoi(null); khuPin.scrollIntoView({ block: "start" }); } };
  const khuPin = khoi({ tieuDe: "Mật khẩu đăng nhập (mã PIN 6 số)", idTieuDe: "dk-ten-pin", thuoc: { id: "dk-khu-pin", "data-khu": "pin" } },
    o("Mã PIN 6 số", pinMo, undefined, true), o("Nhập lại mã PIN", pinMo2, undefined, true), oHienPin("dk-hien-pin-mo", pinMo, pinMo2), loiPin, cauDangNhap, khungMaMoi);
  for (const el of [pinMo, pinMo2]) el.addEventListener("input", () => baoLoiPin(null));
  const coChuO = (khu: KhuO): boolean => oCuaKhu("CA_NHAN", khu).some((m) => { const el = oVao.get(m.khoa); return el ? giaTriO(el).trim() !== "" : false; });
  const capNhatPin = (): void => {
    khuPin.hidden = !(cauHinh.moTaiKhoanNgay === true && p.phienBan === 0) || toChucBat() || coChuO("maVao") || coChuO("gioiThieu");
    const sdt = oVao.get(KHOA_DIEN_THOAI_DANG_NHAP)?.value.trim() ?? "";
    cauDangNhap.textContent = `Bạn sẽ đăng nhập bằng số điện thoại ${sdt || "bạn khai ở trên"} hoặc email ${emailDaNhap || "bạn đã nhận mã"} cùng mã PIN này.`;
  };
  goc.addEventListener("input", capNhatPin);
  goc.addEventListener("change", capNhatPin);
  // Quá 30 phút từ lúc nhập mã email (401 `can_ma_moi`, ADR-0257 Đ1.3): xin mã email MỚI ngay trong khối PIN — chữ đã gõ trong trang giữ nguyên (không dựng lại bước nào).
  // Email khoá theo email đã nhận mã (email khác ⇒ cookie sang phiếu khác). Nhập đúng mã ⇒ máy chủ cấp cookie mới, mốc 30 phút tính lại; người dùng bấm gửi lại.
  let maMoiDung = false;
  const cauMaMoi = h("p", { role: "alert", id: "dk-cau-ma-moi" });
  const moKhungMaMoi = (cau?: string): void => {
    khungMaMoi.hidden = false;
    if (cau) cauMaMoi.textContent = cau; // câu của máy chủ (`can_ma_moi`) — nằm ngay trong khối, không ở dải đầu trang cách xa
    if (maMoiDung) return;
    maMoiDung = true;
    const emailMoi = oGo("dk-email-ma-moi", "email", { autocomplete: "email", inputmode: "email", value: emailDaNhap, readonly: emailDaNhap !== "" });
    const ts = khungTurnstile();
    const maMoi = oGo("dk-ma-moi-so", "text", { inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6, pattern: "[0-9]{6}" });
    const buocMaMoi = luoi({ class: "dk-buoc-con", hidden: true });
    const xin = nut(h("button", B("phu", { id: "dk-gui-ma-moi" }), "Gửi mã") as HTMLButtonElement, () => void bamNutDk(xin, async () => {
      const e = emailMoi.value.trim();
      if (!e) { hienLoi("Hãy nhập email."); return; }
      if (siteKey !== null && !ts.token()) { hienLoi("Hãy chờ bước xác minh người thật xong rồi bấm lại."); return; }
      try { await goiDk("/api/dang-ky/ma", "POST", { email: e, turnstileToken: ts.token() ?? undefined }); } finally { ts.datLai(); }
      emailDaNhap = e;
      hienBao(CHU_DANG_KY.daGuiMa);
      buocMaMoi.hidden = false;
    }));
    const xn = nut(h("button", B("phu", { id: "dk-xac-nhan-ma-moi" }), "Xác nhận") as HTMLButtonElement, () => void bamNutDk(xn, async () => {
      await goiDk<{ trangThai: string }>("/api/dang-ky/xac-nhan", "POST", { email: emailDaNhap, ma: maMoi.value.trim() });
      khungMaMoi.hidden = true;
      hienBao("Đã nhận mã mới. Hãy bấm gửi lại.");
      capNhatPin();
    }));
    replaceChildren(buocMaMoi, o("Mã 6 số", maMoi, undefined, true), h("div", null, xn));
    replaceChildren(khungMaMoi, cauMaMoi, o("Email", emailMoi, undefined, true), ts.el, h("div", null, xin), buocMaMoi);
  };
  // Bẫy: `buocLai` còn trỏ bước email ⇒ lỗi Turnstile ở khung xin mã mới sẽ dựng lại bước email, xoá chữ đã gõ. Trong biểu mẫu chỉ dựng lại khung xin mã mới.
  buocLai = () => { if (!maMoiDung) return; maMoiDung = false; replaceChildren(khungMaMoi); moKhungMaMoi(); };

  // Lớp bọc `gop` (khung): không tham gia bố cục, các khối bên trong xếp như khối của trang (cùng nhịp).
  const phanToChuc = h("div", { id: "dk-phan-to-chuc", class: "gop", hidden: !(congTac?.checked ?? false) },
    khoi({}, o(CHU_DANG_KY.nhanVaiToChuc, chonVaiTc, undefined, true)), ...khuToChuc);
  // Tắt công tắc khi còn ảnh tổ chức: hỏi một lần rồi gỡ ảnh (nếu không, máy chủ không cho gửi — `org_photo_without_org`).
  const hoiBo = h("div", { class: "dk-hoi", id: "dk-hoi-bo-to-chuc", hidden: true });
  // Vai cá nhân bắt buộc trừ khi phiếu có phần tổ chức (cùng hàm máy chủ) ⇒ dấu «*» đổi theo công tắc.
  const oVai = o("Vai người dùng xin đăng ký", chonVai, khoaVai ? "Phiếu đã gửi một lần nên không đổi vai được." : undefined);
  const capNhatSaoVai = () => { if (oVai.firstElementChild) datSao(oVai.firstElementChild, chonVai, oBatBuoc(KHOA_VAI, dsChon(), toChucBat())); };
  capNhatSaoVai();
  const tatToChuc = () => { phanToChuc.hidden = true; hoiBo.hidden = true; capNhatSaoVai(); capNhatPin(); luuVaiBaoLoi(); };
  const goAnhVaBo = nut(h("button", B("chinh", { "data-tong": "nguy-hiem", id: "dk-go-anh-bo-to-chuc" }), "Bỏ ảnh và phần tổ chức") as HTMLButtonElement, () => void bamNutDk(goAnhVaBo, async () => {
    for (const a of anhToChuc.values()) await a.go();
    if (congTac) congTac.checked = false;
    tatToChuc();
  }));
  replaceChildren(hoiBo, h("p", null, CHU_DANG_KY.hoiBoToChuc), thanhNut(null, goAnhVaBo,
    nut(h("button", B("loi"), CHU_DANG_KY.khoiPhucToChuc) as HTMLButtonElement, () => { hoiBo.hidden = true; })));
  congTac?.addEventListener("change", () => {
    hienLoi(null);
    if (congTac.checked) { phanToChuc.hidden = false; capNhatSaoVai(); luuVaiBaoLoi(); return; }
    if ([...anhToChuc.values()].some((a) => a.coTep())) { congTac.checked = true; hoiBo.hidden = false; return; }
    tatToChuc();
  });

  const gui = nut(p.phienBan > 0 ? h("button", B("chinh", { id: "dk-gui-phieu", "data-co": "lon" }), "Gửi lại") as HTMLButtonElement : h("button", B("chinh", { id: "dk-gui-phieu", "data-co": "lon" }), "Gửi phiếu") as HTMLButtonElement, () => void bamNutDk(gui, async () => {
    baoLoiPin(null); // trước mọi câu kiểm khác: câu lỗi của khối mã và câu lỗi chung không cùng hiện
    // ADR-0213 Đ7.5: mã vào tổ chức thay mục «vai» — có mã thì không đòi vai ở trình duyệt (máy chủ vẫn kiểm mã).
    if (!chonVai.value && oBatBuoc(KHOA_VAI, dsChon(), toChucBat()) && !oCuaKhu("CA_NHAN", "maVao").some((m) => oVao.get(m.khoa)?.value.trim())) { hienLoi(CAU_CHON_VAI); return; }
    if (toChucBat() && !chonVaiTc.value) { hienLoi(CHU_DANG_KY.hayChonVaiToChuc); return; }
    if (cauHinh.chinhSachRiengTu === null) { hienLoi("Chưa có chính sách riêng tư nên chưa gửi được thông tin. Hãy quay lại sau."); return; }
    if (!dongY.checked) { hienLoi("Bạn cần đọc và đồng ý chính sách riêng tư hiện hành trước khi gửi."); return; }
    // ADR-0257 Đ7: khối PIN đang hiện ⇒ gửi kèm PIN. Chủ dự án 11/12/2026 («ok theo khuyến nghị», câu 4-a): khối đang hiện thì BẮT BUỘC đặt mã — trước đây để trống là
    // phiếu thường (văn phòng xem) nên người đăng ký hay bỏ qua. Chỉ trình duyệt đòi: máy chủ vẫn nhận phiếu không PIN (các ca khối ẩn: tổ chức, mã vào, người giới thiệu).
    const guiPin = !khuPin.hidden;
    if (guiPin && pinMo.value === "" && pinMo2.value === "") { baoLoiPin("Hãy đặt mã PIN 6 số để đăng nhập."); return; }
    if (guiPin && pinMo.value !== pinMo2.value) { baoLoiPin("Hai lần nhập mã PIN chưa khớp."); return; }
    if (guiPin && !/^\d{6}$/.test(pinMo.value)) { baoLoiPin("Mã PIN phải gồm đúng 6 chữ số."); return; }
    await luuVai();
    const thanGui = dungThanGui(Object.fromEntries([...oVao].map(([k, el]) => [k, giaTriO(el)])), cauHinh.chinhSachRiengTu, toChucBat());
    let ketQua: PhieuDangKyDto | TaiKhoanDaMoDto;
    try {
      ketQua = await goiDk<PhieuDangKyDto | TaiKhoanDaMoDto>("/api/dang-ky/phieu/gui", "POST", guiPin ? { ...thanGui, pin: pinMo.value } : thanGui);
    } catch (e) {
      if (guiPin && e instanceof Loi && e.code === "can_ma_moi") { moKhungMaMoi(e.message); khuPin.scrollIntoView({ block: "start" }); return; }
      // Máy chủ chê mã PIN (sai dạng, quá dễ đoán — 400 của `validateFreshPin`): câu của máy chủ hiện NGAY trong khối mã, không ở `#dk-loi` đầu trang (người kiểm độc lập 11/12).
      if (guiPin && e instanceof Loi && e.status === 400 && e.message.includes("PIN")) { baoLoiPin(e.message); return; }
      // Lần gửi khác (bấm lại, thẻ khác) vừa mở tài khoản: phiếu đã đổi trạng thái — coi như đã mở, mời đăng nhập; không hiện lỗi lạ.
      if (guiPin && e instanceof Loi && e.status === 409 && (e.code === "registration_state_changed" || e.code === "registration_approved")) { await sauGuiDaDoi(); return; }
      throw e;
    }
    if ("taiKhoanDaMo" in ketQua) { veDaMo(ketQua); return; }
    // Mục 4: khối mã PIN đã hiện mà tài khoản chưa mở (phiếu sang đường văn phòng) ⇒ nói rõ mã PIN vừa nhập chưa được dùng. Chữ CHỜ CHỦ CHỌN.
    hienBao(guiPin ? `${CHU_DANG_KY.daGui} ${CAU_PIN_CHUA_DUNG}` : CHU_DANG_KY.daGui);
    vePhieu(ketQua);
    window.scrollTo(0, 0);
  }));

  replaceChildren(goc, dauPhieu(p),
    khoi({ tieuDe: CHU_DANG_KY.tieuDeThongTin, idTieuDe: "dk-ten-thong-tin", moTa: p.trangThai === "CAN_BO_SUNG" ? CHU_DANG_KY.nhapLaiSo : undefined },
      chuThichSao(), oVai, ...khuO("thongTin")),
    khuPin, // chủ dự án 11/12/2026 («người dùng đang không nhìn thấy nơi nhập mật khẩu»): khối đứng ngay sau họ tên, số điện thoại — trước đây ở cuối phiếu, sau «Người giới thiệu» (khổ 390: cách đầu trang hơn 2.000 px)
    khoi({ tieuDe: CHU_DANG_KY.tieuDeMaVao, idTieuDe: "dk-ten-ma-vao", moTa: CHU_DANG_KY.giaiThichMaVao, thuoc: { "data-khu": "maVao" } }, ...khuO("maVao")),
    khoi({ tieuDe: "Căn cước công dân", idTieuDe: "dk-ten-can-cuoc" },
      ...khuO("canCuoc"),
      h("p", { class: "khoi-mo-ta" }, CHU_DANG_KY.giaiThichAnh), tepKhoi),
    khuTepKhac,
    congTac
      ? khoi({}, h("label", { class: "check" }, oCongTac, h("span", null, CHU_DANG_KY.congTacToChuc)), h("p", { class: "khoi-mo-ta" }, CHU_DANG_KY.giaiThichToChuc), hoiBo)
      : (p.loaiToChuc !== null || anhToChucConLai(p.tep).length > 0
        // Công tắc ẩn (chính sách đã mất dấu tổ chức) mà phiếu còn ảnh tổ chức: vẫn cho bỏ ảnh, nếu không phiếu kẹt ở `org_photo_without_org`.
        ? khoi({ thuoc: { id: "dk-to-chuc-dong" } }, h("p", { class: "alert warn", role: "status" }, CHU_DANG_KY.toChucDangDong),
          ...anhToChucConLai(p.tep).map((ma) => oTep(ma, nhanOTep(ma), p, true).el))
        : null),
    phanToChuc,
    khoi({ tieuDe: "Người giới thiệu", idTieuDe: "dk-ten-gioi-thieu" }, ...khuO("gioiThieu")),
    khoi({}, h("label", { class: "check" }, dongY, chuDongY), h("div", null, xemChinhSach), chinhSach),
    p.phienBan > 0 || p.trangThai === "DANG_DIEN" ? nutRut() : null);
  capNhatPin(); // ô của biểu mẫu vừa dựng (oVao đủ) ⇒ ẩn / hiện khối PIN và điền câu đăng nhập
  datNutTrang(gui);
}

// ---- ADR-0257 Đ7: tài khoản đã mở ngay khi gửi phiếu ----
/** Màn «Tài khoản đã mở»: định danh đăng nhập ở dạng che (máy chủ trả); `null` ⇒ lần gửi khác đã mở (không có định danh che). Nút «Đăng nhập» sang màn Đăng nhập, ô định danh
 *  điền sẵn email người đó vừa dùng (qua sessionStorage, không qua địa chỉ trang). Phiên đăng ký đã kết thúc cùng phản hồi. */
function veDaMo(m: TaiKhoanDaMoDto | null): void {
  buocLai = null;
  hienLoi(null);
  hienBao(null);
  try { if (emailDaNhap) sessionStorage.setItem(KHOA_DIEN_SAN_DANG_NHAP, emailDaNhap); } catch { /* sessionStorage bị chặn: không điền sẵn */ }
  replaceChildren(goc, khoi({ tieuDe: "Tài khoản đã mở", idTieuDe: "dk-ten-da-mo", thuoc: { id: "dk-da-mo" } },
    m ? h("p", null, h("span", { class: "muted" }, "Mã phiếu: "), h("strong", null, m.maPhieu)) : null,
    h("p", { id: "dk-dang-nhap-bang" }, m
      ? `Bạn đăng nhập bằng số điện thoại ${m.dangNhap.soDienThoai} hoặc email ${m.dangNhap.email} cùng mã PIN vừa đặt.`
      : "Bạn đăng nhập bằng số điện thoại hoặc email đã khai cùng mã PIN vừa đặt."),
    h("p", { class: "khoi-mo-ta" }, CAU_CHO_HAU_KIEM_DOI_TAC)));
  datNutTrang(h("a", { class: "nut", "data-cap": "chinh", "data-co": "lon", href: "/login", id: "dk-sang-dang-nhap" }, "Đăng nhập"));
  window.scrollTo(0, 0);
}
/** 409 sau lần gửi kèm PIN: đọc lại phiếu. Cookie đã kết thúc (401) hoặc phiếu đã duyệt ⇒ tài khoản đã mở bởi lần gửi kia; khác ⇒ vẽ phiếu như thường. */
async function sauGuiDaDoi(): Promise<void> {
  let p: PhieuDangKyDto;
  try {
    p = await goiDk<PhieuDangKyDto>("/api/dang-ky/phieu");
  } catch (e) {
    if (e instanceof Loi && e.status === 401) { veDaMo(null); return; }
    throw e;
  }
  if (p.trangThai === "DA_DUYET") { veDaMo(null); return; }
  vePhieu(p);
}

type OTep = { el: HTMLElement; coTep: () => boolean; go: () => Promise<void>; datNgoai: (b: boolean) => void; datBatBuoc: (b: boolean) => void };
/** Một ô ảnh: chọn tệp → thu nhỏ (ảnh mở được) → gửi base64. Trạng thái do máy chủ trả theo ô. `goDuoc`: có nút «Bỏ ảnh này» (ô của phần tổ chức, «Tệp khác» — lối thoát).
 *  `datNgoai(true)`: ô không thuộc vai đang chọn (ADR-0233) — hiện nút «Bỏ ảnh này» kể cả ô căn cước, để gỡ được tệp đã tải. */
function oTep(ma: string, nhan: string, p: PhieuDangKyDto, goDuoc = false, anNhan = false): OTep {
  const t = p.tep.find((x) => x.o === ma);
  let co = t !== undefined;
  const trangThai = h("span", { class: "muted", "data-trang-thai-tep": ma }, t ? (t.trangThai === "DA_GUI" ? "Đã gửi" : "Chưa tải xong, hãy gửi lại") : "Chưa gửi");
  const chon = h("input", { type: "file", accept: ACCEPT_ANH_PDF, id: `dk-tep-${ma}`, class: "o" }) as HTMLInputElement;
  let ngoai = false;
  // Câu lỗi của ô nằm NGAY trong ô (người chấm giao diện 22/11, S10: dải lỗi đầu trang cách ô sai nhiều màn cuộn).
  const loiO = h("p", { class: "o-loi", role: "alert", id: `dk-loi-tep-${ma}`, hidden: true });
  const datLoiO = (m: string | null) => { loiO.hidden = m === null; loiO.textContent = m ?? ""; };
  const goNut = h("button", { ...B("loi", { id: `dk-go-tep-${ma}`, hidden: !(co && goDuoc) }) }, "Bỏ ảnh này") as HTMLButtonElement;
  const hienGo = () => { goNut.hidden = !(co && (goDuoc || ngoai)); };
  const go = async (): Promise<void> => {
    if (!co) return;
    await goiDk<{ tep: { o: string }[] }>("/api/dang-ky/phieu/tep", "POST", { o: ma, go: true }); // cùng route tải tệp, nhánh gỡ (không thêm route: gói Đơn hàng hết khoảng dư)
    co = false;
    trangThai.textContent = "Chưa gửi";
    hienGo();
  };
  nut(goNut, () => void bamNutDk(goNut, async () => { await go(); hienBao(CHU_DANG_KY.daGoAnh); }));
  chon.addEventListener("change", () => void (async () => {
    const f = chon.files?.[0];
    if (!f) return;
    hienLoi(null);
    datLoiO(null);
    trangThai.textContent = "Đang gửi…";
    try {
      const dau = new Uint8Array(await f.slice(0, 16).arrayBuffer());
      const loai = nhanLoaiTep(dau);
      if (!loai) throw new Loi(415, "loai", giongTepWord(dau) || /\.docx?$/i.test(f.name) ? CAU_TEP_WORD : "Chỉ nhận ảnh JPG, PNG, HEIC hoặc tệp PDF.");
      const nho = loai === "pdf" ? null : await thuNhoAnh(f);
      const bytes = nho ?? new Uint8Array(await f.arrayBuffer());
      const r = await goiDk<{ tep: { o: string; trangThai: "DA_GUI" | "CHUA_TAI_XONG" }[] }>("/api/dang-ky/phieu/tep", "POST", { o: ma, noiDung: maBase64(bytes) }, 120_000); // ảnh gửi nguyên (HEIC, PDF) tới 5 MB ⇒ thân ~6,7 MB: hạn chờ dài như tệp kèm hỗ trợ (ADR-0144 đ7)
      const moi = r.tep.find((x) => x.o === ma);
      co = moi !== undefined;
      hienGo();
      trangThai.textContent = moi?.trangThai === "DA_GUI" ? "Đã gửi" : "Chưa tải xong, hãy gửi lại";
    } catch (e) {
      trangThai.textContent = co ? "Đã gửi" : "Chưa gửi";
      if (e instanceof Loi && e.status === 401 && e.code === "registration_session_required") { buocEmail(e.message); return; }
      datLoiO(cauCua(e)); // 413 nói rõ trần MB theo chính sách; 415 sai loại (tệp Word có câu riêng); 409 phần tổ chức đóng
    } finally {
      chon.value = "";
    }
  })());
  const nhanEl = h("span", { class: anNhan ? "nhan visually-hidden" : "nhan" }, nhan);
  return { el: h("label", { class: "dk-o-tep" }, nhanEl, trangThai, chon, loiO, goNut), coTep: () => co, go, datNgoai: (b) => { ngoai = b; hienGo(); }, datBatBuoc: (b) => datSao(nhanEl, chon, b) };
}

// ---- Phiếu đã duyệt: xin mã MỚI rồi đặt PIN (ADR-0207 Đ7) ----
function veDatPin(p: PhieuDangKyDto): void {
  buocLai = () => veDatPin(p);
  const email = oGo("dk-email-pin", "email", { autocomplete: "email", value: emailDaNhap });
  const ts = khungTurnstile();
  const ma = oGo("dk-ma-pin", "text", { inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6 });
  const pin = oGo("dk-pin", "password", { inputmode: "numeric", maxlength: 6, autocomplete: "new-password" });
  const pin2 = oGo("dk-pin-2", "password", { inputmode: "numeric", maxlength: 6, autocomplete: "new-password" });
  const buoc2 = luoi({ class: "dk-buoc-con", hidden: true });
  const xinMa = nut(h("button", B("phu", { id: "dk-gui-ma-pin" }), "Gửi mã") as HTMLButtonElement, () => void bamNutDk(xinMa, async () => {
    const e = email.value.trim();
    if (!e) { hienLoi("Hãy nhập email."); return; }
    if (siteKey !== null && !ts.token()) { hienLoi("Hãy chờ bước xác minh người thật xong rồi bấm lại."); return; }
    try { await goiDk("/api/dang-ky/ma", "POST", { email: e, turnstileToken: ts.token() ?? undefined }); } finally { ts.datLai(); }
    emailDaNhap = e;
    hienBao(CHU_DANG_KY.daGuiMa);
    buoc2.hidden = false;
    datNutTrang(dat);
  }));
  const dat = nut(h("button", B("chinh", { id: "dk-dat-pin", "data-co": "lon" }), "Đặt PIN") as HTMLButtonElement, () => void bamNutDk(dat, async () => {
    if (pin.value !== pin2.value) { hienLoi("Hai lần nhập mã PIN chưa khớp."); return; }
    await goiDk("/api/dang-ky/phieu/dat-pin", "POST", { ma: ma.value.trim(), pin: pin.value });
    hienBao(null);
    // Mục 1 + 6: email vừa chứng minh nay là email đăng nhập ⇒ điền sẵn đúng email của người này ở màn Đăng nhập.
    try { if (emailDaNhap) sessionStorage.setItem(KHOA_DIEN_SAN_DANG_NHAP, emailDaNhap); } catch { /* sessionStorage bị chặn */ }
    replaceChildren(goc, khoi({ tieuDe: CHU_DANG_KY.daKichHoat, idTieuDe: "dk-ten-da-kich-hoat", thuoc: { id: "dk-da-kich-hoat" } }, h("p", null, CHU_DANG_KY.moiDangNhap)));
    datNutTrang(h("a", { class: "nut", "data-cap": "chinh", "data-co": "lon", href: "/login", id: "dk-sang-dang-nhap" }, "Đăng nhập"));
  }));
  replaceChildren(buoc2, o("Mã 6 số", ma, undefined, true), o("Mã PIN 6 số", pin, undefined, true), o("Nhập lại mã PIN", pin2, undefined, true), oHienPin("dk-hien-pin", pin, pin2));
  replaceChildren(goc, dauPhieu(p),
    khoi({ tieuDe: CHU_DANG_KY.tieuDeDatPin, idTieuDe: "dk-ten-dat-pin", moTa: CHU_DANG_KY.giaiThichDatPin },
      p.hanLuc ? h("p", { class: "khoi-mo-ta" }, `Hạn đặt mã PIN: ${ngayGio(p.hanLuc)}.`) : null,
      chuThichSao(), o("Email", email, undefined, true), ts.el, h("div", null, xinMa), buoc2));
  datNutTrang(); // «Đặt PIN» vào thanh nút khi đã gửi mã (bước con hiện ra)
}

// ---- Mở trang ----
void (async () => {
  try {
    [cauHinh] = await Promise.all([goiDk<CauHinh>("/api/dang-ky/cau-hinh"), hoiCauHinhDangNhap()]);
  } catch (e) {
    replaceChildren(goc);
    hienLoi(cauCua(e));
    return;
  }
  try {
    await taiPhieu(); // phiên đăng ký còn hạn (vừa tải lại trang): vào thẳng phiếu
  } catch (e) {
    if (e instanceof Loi && (e.status === 401 || e.status === 404)) buocEmail();
    else { buocEmail(); hienLoi(cauCua(e)); }
  }
})();
