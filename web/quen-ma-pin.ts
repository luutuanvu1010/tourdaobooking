// Trang CÔNG KHAI «Quên mã PIN» (ADR-0263 Đ2, Đ5; đặc tả 2026-12-10 ví dụ 1, 5): người chưa đăng nhập tự đặt mã PIN mới bằng mã gửi tới email đăng nhập.
//   bước 1: email + xác minh người thật (Turnstile) → «Gửi mã» → POST /api/auth/quen-pin/gui-ma (máy chủ trả CÙNG một câu cho mọi email);
//   bước 2: mã 6 số + mã PIN mới hai lần → «Đặt mã PIN mới» → POST /api/auth/quen-pin/dat-pin;
//   bước 3: «Đã đặt mã PIN mới. Hãy đăng nhập.» — máy chủ KHÔNG cấp phiên: người dùng đăng nhập lại ở màn Đăng nhập (email điền sẵn qua sessionStorage).
// Email điền sẵn từ màn Đăng nhập / trang đăng ký qua sessionStorage (KHOA_DIEN_SAN_QUEN_PIN — đọc MỘT lần rồi xoá), không qua địa chỉ trang.
// Không khung chung (không thanh trên, thanh bên) — như màn Đăng nhập, trang đăng ký. Khuôn Biểu mẫu của khung gốc (ADR-0222). Chữ CHỜ CHỦ CHỌN (docs/BANG-THAM-CHIEU.md).
import { KHOA_DIEN_SAN_DANG_NHAP, KHOA_DIEN_SAN_QUEN_PIN } from "../src/shared/dinh-danh-dang-nhap";
import { ApiError, api } from "./api";
import { byId, h, replaceChildren } from "./dom";
import { khoi, thanhNut, truong } from "./khung";

const CAU_MANG = "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";
const CAU_DA_GUI = "Nếu email này dùng để đăng nhập một tài khoản, mã đã được gửi.";
const CAU_XONG = "Đã đặt mã PIN mới. Hãy đăng nhập.";
const CAU_CHUA_CO_EMAIL = "Chưa có email đăng nhập? Hãy liên hệ Tour Đảo để được đặt lại mã PIN.";
const CAU_CHI_EMAIL = "Trang này chỉ nhận email đăng nhập, chưa nhận số điện thoại. Nếu bạn chỉ nhớ số điện thoại, hãy liên hệ Tour Đảo để được đặt lại mã PIN.";
const CAU_FACE_ID = "Đã bật Face ID trên máy này? Bạn có thể đăng nhập bằng Face ID rồi chọn «Đặt PIN mới bằng Face ID» ở trang Tôi.";

const loiEl = byId("qp-loi");
const baoEl = byId("qp-bao");
const goc = byId("qp-goc");
const hienLoi = (m: string | null) => { loiEl.hidden = m === null; loiEl.textContent = m ?? ""; };
const hienBao = (m: string | null) => { baoEl.hidden = m === null; baoEl.textContent = m ?? ""; };
const cauCua = (e: unknown) => (e instanceof ApiError ? e.message : CAU_MANG);

let siteKey: string | null = null;
let emailDaNhap = "";
try {
  emailDaNhap = sessionStorage.getItem(KHOA_DIEN_SAN_QUEN_PIN) ?? "";
  sessionStorage.removeItem(KHOA_DIEN_SAN_QUEN_PIN);
} catch { /* sessionStorage bị chặn: không điền sẵn */ }

// ---- Turnstile (khuôn web/dang-ky.ts; bẫy ở web/CLAUDE.md: id khung không là «turnstile», không gọi ready(), theme sáng, hỏi lại cấu hình sau 403/503) ----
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
async function hoiCauHinh(): Promise<void> {
  try {
    siteKey = (await api<{ turnstileSiteKey: string | null }>("/api/auth/config")).turnstileSiteKey ?? null;
  } catch {
    siteKey = null;
  }
}
function khungTurnstile(): { el: HTMLElement; token: () => string | null; datLai: () => void } {
  const el = h("div", { class: "dk-ts", id: "qp-xac-minh-nguoi" });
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

const oGo = (id: string, type: string, extra: Record<string, unknown> = {}) => h("input", { id, type, class: "o", ...extra }) as HTMLInputElement;
const B = (cap: "chinh" | "phu" | "loi", attrs: Record<string, unknown> = {}) => ({ type: "button", class: "nut", "data-cap": cap, ...attrs });
const nut = (el: HTMLButtonElement, onclick: () => void): HTMLButtonElement => { el.addEventListener("click", onclick); return el; };
async function bamNutQp(n: HTMLButtonElement, viec: () => Promise<void>): Promise<void> {
  if (n.disabled) return;
  n.disabled = true;
  hienLoi(null);
  try {
    await viec();
  } catch (e) {
    // Sau 403/503 của Turnstile: hỏi lại cấu hình (bẫy siteKey kẹt null); có khoá mà trước đó chưa có ⇒ dựng lại bước 1 để widget hiện.
    if (e instanceof ApiError && (e.code === "turnstile_failed" || e.code === "turnstile_unavailable")) {
      const truoc = siteKey;
      await hoiCauHinh();
      if (siteKey !== null && truoc === null) buocEmail();
    }
    hienLoi(cauCua(e));
  } finally {
    n.disabled = false;
  }
}
/** Enter trong ô của bước = bấm nút chính của bước. */
const enterBam = (n: HTMLButtonElement, ...o: HTMLInputElement[]) => o.forEach((x) => x.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); n.click(); } }));

// ---- Bước 1: email ----
function buocEmail(): void {
  hienBao(null);
  const email = oGo("qp-email", "email", { autocomplete: "username", inputmode: "email", autocapitalize: "none", spellcheck: "false", value: emailDaNhap, required: true });
  const ts = khungTurnstile();
  const gui = nut(h("button", B("chinh", { id: "qp-gui-ma", "data-co": "lon" }), "Gửi mã") as HTMLButtonElement, () => void bamNutQp(gui, async () => {
    const e = email.value.trim();
    if (!e) { hienLoi("Hãy nhập email đăng nhập."); return; }
    // Rà soát 14/12/2026 (mục 2): người chỉ nhớ số điện thoại gõ số vào ô này — nói rõ đường đi thay vì «Email chưa đúng dạng». Không gọi máy chủ (không tốn lượt xác minh).
    if (!e.includes("@") && /^[\d\s.+()-]{8,}$/.test(e)) { hienLoi(CAU_CHI_EMAIL); return; }
    if (siteKey !== null && !ts.token()) { hienLoi("Hãy chờ bước xác minh người thật xong rồi bấm lại."); return; }
    try {
      await api("/api/auth/quen-pin/gui-ma", { method: "POST", body: { email: e, turnstileToken: ts.token() ?? undefined } });
    } finally {
      ts.datLai(); // token đã bị máy chủ đốt (đạt hay không)
    }
    emailDaNhap = e;
    buocDatPin();
  }));
  enterBam(gui, email);
  replaceChildren(goc,
    khoi({ tieuDe: "Quên mã PIN", idTieuDe: "qp-ten-email", moTa: "Nhập email đăng nhập của bạn. Nền tảng gửi mã 6 số tới email đó để bạn đặt mã PIN mới." },
      truong("Email đăng nhập", email), ts.el, thanhNut(null, gui)),
    khoi({ thuoc: { id: "qp-goi-y" } }, h("p", { class: "khoi-mo-ta" }, CAU_CHUA_CO_EMAIL), h("p", { class: "khoi-mo-ta" }, CAU_FACE_ID)));
}

// ---- Bước 2: mã + mã PIN mới ----
function buocDatPin(): void {
  hienBao(CAU_DA_GUI);
  const pin = (id: string, ac: string) => oGo(id, "password", { inputmode: "numeric", autocomplete: ac, maxlength: 6, pattern: "[0-9]{6}" });
  const ma = oGo("qp-ma", "text", { inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6, pattern: "[0-9]{6}" });
  const pinMoi = pin("qp-pin-moi", "new-password");
  const pinNhapLai = pin("qp-pin-nhap-lai", "new-password");
  const dat = nut(h("button", B("chinh", { id: "qp-dat-pin", "data-co": "lon" }), "Đặt mã PIN mới") as HTMLButtonElement, () => void bamNutQp(dat, async () => {
    if (!/^\d{6}$/.test(ma.value.trim())) { hienLoi("Hãy nhập mã 6 số trong thư."); return; }
    if (!/^\d{6}$/.test(pinMoi.value)) { hienLoi("Mã PIN mới phải gồm đúng 6 chữ số."); return; }
    if (pinMoi.value !== pinNhapLai.value) { hienLoi("Hai lần nhập mã PIN mới chưa khớp."); return; }
    await api("/api/auth/quen-pin/dat-pin", { method: "POST", body: { email: emailDaNhap, ma: ma.value.trim(), pinMoi: pinMoi.value, pinNhapLai: pinNhapLai.value } });
    buocXong();
  }));
  enterBam(dat, ma, pinMoi, pinNhapLai);
  // Mục 5: một ô chọn hiện / ẩn cả hai ô mã PIN (gõ nhầm trên điện thoại khó thấy).
  const hien = h("input", { type: "checkbox", id: "qp-hien-pin", class: "o-tick" }) as HTMLInputElement;
  hien.addEventListener("change", () => { for (const x of [pinMoi, pinNhapLai]) x.type = hien.checked ? "text" : "password"; });
  const quayLai = nut(h("button", B("loi", { id: "qp-quay-lai" }), "Gửi lại mã") as HTMLButtonElement, () => { hienLoi(null); buocEmail(); });
  replaceChildren(goc,
    khoi({ tieuDe: "Đặt mã PIN mới", idTieuDe: "qp-ten-dat-pin", moTa: `Mã gửi tới ${emailDaNhap} dùng được trong 10 phút.` },
      truong("Mã 6 số trong thư", ma), truong("Mã PIN mới (6 số)", pinMoi), truong("Nhập lại mã PIN mới", pinNhapLai), h("label", { class: "check" }, hien, h("span", null, "Hiện mã PIN")), thanhNut(null, quayLai, dat)));
  ma.focus();
}

// ---- Bước 3: xong ----
function buocXong(): void {
  hienBao(null);
  try { sessionStorage.setItem(KHOA_DIEN_SAN_DANG_NHAP, emailDaNhap); } catch { /* sessionStorage bị chặn: không điền sẵn */ }
  const dn = h("a", { class: "nut", "data-cap": "chinh", "data-co": "lon", href: "/login", id: "qp-dang-nhap" }, "Đăng nhập");
  replaceChildren(goc, khoi({ tieuDe: CAU_XONG, idTieuDe: "qp-ten-xong", thuoc: { role: "status" } }, thanhNut(null, dn)));
  dn.focus();
}

void (async () => {
  await hoiCauHinh();
  buocEmail();
})();
