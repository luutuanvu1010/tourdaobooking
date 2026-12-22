import { ApiError, api, safeNext, type Api } from "./api";
import { byId, h, replaceChildren } from "./dom";
import { registerServiceWorker } from "./pwa";
import { KHOA_CAO_DAI, KHOA_DAI_BAO_MAT_DA_DONG, KHOA_KHOI } from "../src/shared/dai-chu";
import { KHOA_NHAC_HAI_LOP, showError } from "./shell";
import { APP_RELEASE_DATE, APP_VERSION } from "./phien-ban";
import { chanTrangCongTy } from "../src/shared/cong-ty-chu";
import { MAINTENANCE_CODE, phoneVnText, type MaintenanceContent } from "../src/shared/maintenance";
import { SESSION_ENDED_KEY, cauTuDauNho } from "../src/shared/session-ended";
import { contentFrom, dungTheBaoTri, endsAtFrom, toDongHo } from "./maintenance-screen";
import { icon } from "./icons";
import { xoaKhungNho } from "./khung-nho";
import { KHOA_GAN_PHIEN_THONG_BAO } from "./push-ui";
import { datCoTuMo } from "./tro-ly-co";
import { enableFlow, getAssertion, passkeyErrorMessage, passkeySupported, platformAuthenticatorAvailable } from "./passkey";
import { datKieuO, khoiBatTotp, khoiMaDuPhong, loiGuiThu, loiHaiLop, oMaSau } from "./hai-lop-ui";
import { docDungThu, khungChonVai } from "./dung-thu-vai";
import { SDT_DUNG_THU } from "../src/shared/ban-dung-thu";
import { KHOA_DIEN_SAN_DANG_NHAP, KHOA_DIEN_SAN_QUEN_PIN, dinhDanhCoVeDu, locODinhDanh } from "../src/shared/dinh-danh-dang-nhap";

registerServiceWorker();
// ADR-0035: màn đăng nhập = có thể là người KHÁC sắp dùng máy này → bỏ bản nhớ khung của phiên trước (không để thoáng hiện chữ cái tên/menu của họ).
xoaKhungNho();

// ---- Cloudflare Turnstile ----
// Trang KHÔNG nhúng script của Cloudflare trong HTML: chỉ tải (`api.js?render=explicit`) khi máy chủ báo có khoá site (`GET /api/auth/config`), để lúc Turnstile tắt trang không chạm tới bên thứ ba nào.
// Phần dùng của `window.turnstile` (Cloudflare tự gắn sau khi `api.js` tải xong).
interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileOptions): string | undefined;
  reset(widgetId?: string): void;
}
interface TurnstileOptions {
  sitekey: string;
  /** App chỉ có giao diện sáng (không có chế độ tối) nên widget luôn sáng — "auto" cho ra widget tối trên thẻ trắng khi điện thoại bật chế độ tối. */
  theme: "light";
  language: string;
  size: "flexible" | "compact";
  callback(token: string): void;
  "expired-callback"(): void;
  "error-callback"(code: string): boolean | void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TURNSTILE_LOAD_TIMEOUT_MS = 15_000;
/** Chờ cấu hình tối đa từng ấy rồi cho đăng nhập như không có widget: API cấu hình chậm không được giữ khoá nút Đăng nhập. Cấu hình về muộn hơn thì widget vẫn được dựng (và khoá nút) lúc đó. */
const CONFIG_WAIT_MS = 3_000;
/** Bề rộng tối thiểu của widget cỡ "flexible" (theo Cloudflare); hẹp hơn thì dùng cỡ "compact" để không tràn ngang. */
const FLEXIBLE_MIN_WIDTH = 300;
/**
 * Hỏi lại cấu hình khi lần hỏi lúc mở trang LỖI (mạng chập chờn): cách nhau từng ấy mili giây, có hạn, chạy NỀN (không giữ nút Đăng nhập). Không có việc này thì `siteKey` kẹt ở null và — khi máy chủ đã bật
 * Turnstile — mọi lần đăng nhập đều 403 mãi; PWA trên iPhone lại không có nút tải lại của trình duyệt.
 */
const OPEN_RETRY_DELAYS_MS = [1_500, 4_000] as const;
/** Sau một lần đăng nhập bị máy chủ từ chối vì thiếu/không xác minh được token mà trang chưa có khoá site: hỏi lại ngay rồi giãn cách, có hạn. */
const AFTER_REJECT_RETRY_DELAYS_MS = [0, 2_000, 4_000] as const;
/** Mã lỗi máy chủ trả khi đòi Turnstile mà trang không gửi token hợp lệ (src/modules/auth/turnstile.ts). */
const TURNSTILE_REJECT_CODES: ReadonlySet<string> = new Set(["turnstile_failed", "turnstile_unavailable"]);

const form = byId<HTMLFormElement>("login-form");
const errorEl = byId("error");
const submit = byId<HTMLButtonElement>("submit");
// Id KHÔNG được là "turnstile": phần tử có id trở thành thuộc tính `window.<id>`, che mất `window.turnstile` của Cloudflare (và làm `if (window.turnstile)` đúng khi script chưa tải).
const widgetBox = byId("turnstile-widget");
const retryBtn = byId<HTMLButtonElement>("turnstile-retry");
// Tuỳ chọn có chủ ý: service worker làm mới HTML và JS riêng rẽ, HTML cũ trong cache đi với login.js mới không được làm chết trang đăng nhập (byId ném lỗi khi thiếu).
const maintenanceEl = document.getElementById("maint-login");
// Nút mở ô đăng nhập khi đang bảo trì (tuỳ chọn: HTML cũ trong cache có thể chưa có). Mở rồi thì giữ mở tới khi hết bảo trì, kể cả khi 503 dựng lại thẻ.
const moDangNhap = document.getElementById("mo-dang-nhap");
moDangNhap?.addEventListener("click", () => {
  document.body.classList.add("login-mo-form");
  moDangNhap.setAttribute("aria-expanded", "true");
  byId<HTMLInputElement>("phone").focus();
});
// Đăng nhập bằng Face ID (ADR-0016): tuỳ chọn cùng lý do trên — HTML cũ trong cache có thể chưa có các phần tử này.
const passkeyBtn = document.getElementById("passkey-login") as HTMLButtonElement | null;
const hintEl = document.getElementById("passkey-hint");
// Bản "Đăng nhập v2": dòng "Quên PIN?", nút Hiện/Ẩn PIN, ô email ở chân trang — đều tuỳ chọn cùng lý do trên. `passkey-block` chỉ có ở HTML v2 đời đầu (nút Face ID đứng riêng trên form): còn trong cache thì vẫn phải ẩn khi hiện lời mời.
const passkeyBlock = document.getElementById("passkey-block");
const forgotEl = document.getElementById("forgot");
const pinToggle = document.getElementById("pin-toggle") as HTMLButtonElement | null;
// Bản thiết kế "Đăng nhập.dc.html" (chủ dự án yêu cầu tuân thủ 100%, 2026-09-24): bộ đếm PIN "n/6" và nhãn nút lúc đang gửi — tuỳ chọn cùng lý do trên.
const pinCount = document.getElementById("pin-count");
const submitLabel = document.getElementById("submit-label");
const phoneInput = byId<HTMLInputElement>("phone");
const pinInput = byId<HTMLInputElement>("pin");

// Biểu tượng (aria-hidden trong icon()): khuôn mặt là nội dung DUY NHẤT của nút Face ID đặt cạnh nút Đăng nhập (tên nút ở aria-label trong HTML).
passkeyBtn?.prepend(icon("face", 26));

// ---- Ô gõ theo bản thiết kế: ô «Số điện thoại hoặc email» (ADR-0257 Đ6.3) — chỉ chữ số và dấu cách thì như ô số cũ (tối đa 13 ký tự), có chữ cái hay «@» thì là email
// (không lọc mất chữ, tối đa 200); PIN chỉ chữ số (tối đa 6); bộ đếm "n/6"; nút Đăng nhập chỉ bấm được khi đủ (số ≥ 10 chữ số hoặc email đúng dạng, PIN đủ 6 số); sửa ô thì
// ẩn lỗi đăng nhập cũ. Máy chủ vẫn kiểm lại (docDinhDanh, isValidPin). Luật lọc, luật «đủ» ở src/shared/dinh-danh-dang-nhap.ts (dùng chung với máy chủ).
const inputsValid = (): boolean => dinhDanhCoVeDu(phoneInput.value) && /^\d{6}$/.test(pinInput.value);
function onFieldsChanged(): void {
  if (pinCount) pinCount.textContent = `${pinInput.value.length}/6`;
  syncSubmit();
}
for (const [el, loc] of [[phoneInput, locODinhDanh], [pinInput, (v: string) => v.replace(/\D/g, "").slice(0, 6)]] as const) {
  // `change` cũng nghe: trình điền mật khẩu (iOS/Chrome) có thể đặt giá trị mà không phát `input`.
  for (const type of ["input", "change"]) {
    el.addEventListener(type, () => {
      const sach = loc(el.value);
      if (sach !== el.value) el.value = sach;
      if (!widgetProblem && !busy) showError(errorEl, null);
      onFieldsChanged();
    });
  }
}

// ---- Nút Hiện/Ẩn mã PIN (chỉ đổi kiểu ô gõ; không đụng giá trị) ----
pinToggle?.addEventListener("click", () => {
  const pin = byId<HTMLInputElement>("pin");
  const show = pin.type === "password";
  pin.type = show ? "text" : "password";
  pinToggle.textContent = show ? "Ẩn" : "Hiện";
  pinToggle.setAttribute("aria-pressed", String(show));
  pinToggle.setAttribute("aria-label", show ? "Ẩn mã PIN" : "Hiện mã PIN");
});

// ADR-0075 điều 6b: mở trang đăng nhập = phiên sắp đổi → xoá cờ để trang đầu tiên sau đăng nhập gắn lại đăng ký thông báo của máy này với phiên mới
// (một chỗ duy nhất, không phải mỗi nhánh thành công — PIN, Face ID, bật Face ID…). sessionStorage bị chặn → bỏ qua.
try {
  sessionStorage.removeItem(KHOA_GAN_PHIEN_THONG_BAO);
  sessionStorage.removeItem(KHOA_NHAC_HAI_LOP); // dải nhắc bật bảo mật hai lớp (web/shell.ts) hỏi lại máy chủ cho phiên mới
  sessionStorage.removeItem(KHOA_DAI_BAO_MAT_DA_DONG); // tài khoản khác đăng nhập cùng thẻ thì thấy lại dải bảo mật
  sessionStorage.removeItem(KHOA_CAO_DAI); // bước 1 khung chung (N10): người sau không thừa hưởng chỗ giữ dải của người trước
  for (const k of Object.keys(sessionStorage)) if (k.startsWith(KHOA_KHOI)) sessionStorage.removeItem(k); // … và chỗ giữ khối theo quyền
} catch {
  // bỏ qua
}

// ---- Lời báo "vì sao vừa bị đăng xuất" (ADR-0075) ----
// web/api.ts lưu lý do vào sessionStorage trước khi đưa về đây (chỉ khi máy chủ nhận ra phiên cũ). Đọc MỘT lần rồi xoá để tải lại trang không báo lại. Mọi lỗi (sessionStorage bị chặn) bị nuốt.
(function hienLyDoDangXuat(): void {
  try {
    const raw = sessionStorage.getItem(SESSION_ENDED_KEY);
    if (raw === null) return;
    sessionStorage.removeItem(SESSION_ENDED_KEY);
    const msg = cauTuDauNho(raw);
    const box = document.getElementById("session-ended-banner");
    const text = document.getElementById("session-ended-text");
    if (!msg || !box || !text) return;
    text.textContent = msg;
    box.hidden = false;
  } catch {
    // bỏ qua
  }
})();

// ---- Thẻ chế độ bảo trì (bản mẫu 2a, chủ dự án 14/11/2026) ----
// Chỉ HIỂN THỊ (máy chủ mới là nơi chặn): người chưa đăng nhập thấy ĐÚNG thẻ của lớp phủ thật (dungTheBaoTri, nội dung chủ đã lưu — ADR-0202), ô đăng nhập ở ngay dưới
// vì Toàn quyền vẫn phải đăng nhập được. Bỏ những phần chỉ hợp với người đang đăng nhập dở (nút Đăng xuất, câu «phần chưa lưu sẽ mất»).
// fetchConfig chạy NHIỀU LẦN và lỗi 503 cũng gọi vào đây: mỗi lần dọn bộ đếm cũ rồi dựng lại, không bao giờ có hai thẻ.
let stopMaintenance: (() => void) | null = null;
function setMaintenance(on: boolean, endsAt: string | null, nd: MaintenanceContent): void {
  stopMaintenance?.();
  stopMaintenance = null;
  document.body.classList.toggle("login-bao-tri", on);
  if (moDangNhap) moDangNhap.hidden = !on;
  if (!on) document.body.classList.remove("login-mo-form");
  const support = document.getElementById("support");
  if (!maintenanceEl) return;
  const lanDau = maintenanceEl.hidden; // thẻ vừa mới hiện (không phải lần dựng lại của fetchConfig khi người dùng có thể đang gõ)
  maintenanceEl.hidden = !on;
  if (!on) {
    replaceChildren(maintenanceEl);
    if (support) support.hidden = false;
    return;
  }
  const t = dungTheBaoTri(nd, endsAt);
  t.logoutBtn.hidden = true;
  if (t.note.parentElement) t.note.parentElement.hidden = true;
  t.retry.addEventListener("click", () => location.reload());
  // Thẻ đã có nút «Gọi …» thì giấu dòng «Hỗ trợ kỹ thuật» (cả khi đã mở ô đăng nhập): số hỗ trợ chỉ hiện MỘT lần (chủ dự án 14/11/2026).
  if (support) support.hidden = !!t.contact?.querySelector('a[href^="tel:"]');
  const endsMs = endsAt ? Date.parse(endsAt) : NaN;
  let tick: ReturnType<typeof setInterval> | null = null;
  const paint = (): void => {
    const left = endsMs - Date.now();
    if (left > 0) return toDongHo(t, left);
    setMaintenance(false, null, nd); // đồng hồ về 0 = máy chủ đã tự tắt chế độ bảo trì (stateFromRow) → trang đăng nhập thường, khỏi tải lại
  };
  if (Number.isFinite(endsMs)) {
    tick = setInterval(paint, 1000);
    stopMaintenance = () => {
      if (tick !== null) clearInterval(tick);
    };
  }
  replaceChildren(maintenanceEl, t.cot);
  if (Number.isFinite(endsMs)) paint();
  if (lanDau && document.activeElement?.id === "phone") (document.activeElement as HTMLElement).blur(); // ô SĐT có autofocus: đừng mở bàn phím iPhone che thẻ
}
/** Dùng CHUNG cho lỗi bảo trì của cả nút Đăng nhập (PIN) và nút Face ID: dựng thẻ từ thân 503, không hiện lỗi chung ở #error. */
function showMaintenanceBanner(err: ApiError): void {
  showError(errorEl, null);
  setMaintenance(true, endsAtFrom(err.details), contentFrom(err.details));
  apDungHoTro(contentFrom(err.details).sdt); // số hỗ trợ mới nhất đi kèm thân 503
  maintenanceEl?.scrollIntoView({ block: "start" });
}

// Đã có phiên hợp lệ thì vào thẳng, khỏi đăng nhập lại.
const next = safeNext(new URLSearchParams(location.search).get("next"));
api("/api/auth/me").then(
  () => location.replace(next),
  () => undefined,
);

// ---- Nút Đăng nhập: khoá khi chưa biết cấu hình, khi đang gửi, và (khi widget bật) tới khi widget có token ----
let ready = false; // đã biết máy chủ có bật Turnstile hay không (hoặc đã quá hạn chờ)
let busy = false; // đang gửi yêu cầu đăng nhập
let siteKey: string | null = null; // khác null ⇔ máy chủ bật Turnstile
let widgetId: string | null = null;
let token: string | null = null; // token của widget; dùng MỘT lần (mỗi lần đăng nhập thất bại phải reset để lấy token mới)
let widgetProblem = false; // #error đang hiện lỗi CỦA WIDGET (không phải lỗi đăng nhập của máy chủ)

// ---- Đăng nhập bằng Face ID (ADR-0016) ----
let passkeyEnabled = false; // true ⇔ máy chủ báo passkey = true (đọc trong fetchConfig, chỉ bật một lần — B-15)
let prefetched: { opts: Api.PasskeyRequestOptionsResponse["publicKey"]; at: number } | null = null;
const PREFETCH_TTL_MS = 4 * 60_000; // thách thức có hạn ở máy chủ; lấy lại nếu để quá lâu không chạm nút

/** Lấy sẵn thách thức Face ID để chạm nút là gọi navigator.credentials.get NGAY (đặc tả §2.7), không phải chờ một lượt fetch trước. */
async function prefetchPasskey(): Promise<void> {
  try {
    const r = await api<Api.PasskeyRequestOptionsResponse>("/api/auth/passkey/options", { method: "POST", body: {} });
    prefetched = { opts: r.publicKey, at: Date.now() };
  } catch {
    prefetched = null;
  }
}

passkeyBtn?.addEventListener("click", async () => {
  showError(errorEl, null);
  if (hintEl) hintEl.hidden = true;
  const p = prefetched;
  if (!p || Date.now() - p.at > PREFETCH_TTL_MS) {
    await prefetchPasskey();
    if (hintEl) {
      hintEl.textContent = "Bấm lại nút Face ID.";
      hintEl.hidden = false;
    }
    return;
  }
  prefetched = null;
  try {
    const credential = await getAssertion(p.opts); // KHÔNG có await nào trước dòng này trong lần chạm
    const me = await api<Api.MeResponse>("/api/auth/passkey/login", { method: "POST", body: { credential } });
    datCoTuMo(); // ADR-0066 điều 9: khung Hỗ trợ tự mở MỘT lần ở trang đầu tiên sau đăng nhập
    if (await shouldInvite(me.staff.id)) return showInvite(me.staff.id);
    location.replace(next);
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.code === MAINTENANCE_CODE) showMaintenanceBanner(err);
      else showError(errorEl, err.message);
    } else {
      const msg = passkeyErrorMessage(err);
      if (msg) showError(errorEl, msg);
    }
    void prefetchPasskey();
  }
});

// ---- Lời mời bật Face ID sau khi đăng nhập bằng PIN thành công ----
const INVITE_OFF = (id: string) => `td_passkey_invite_off:${id}`;
async function shouldInvite(staffId: string): Promise<boolean> {
  if (!passkeyEnabled || !(await platformAuthenticatorAvailable())) return false;
  try {
    if (localStorage.getItem(INVITE_OFF(staffId))) return false;
  } catch {
    // không có bộ nhớ (chế độ riêng tư…): vẫn mời, không chặn vì thiếu tiện ích này
  }
  try {
    return (await api<Api.PasskeyListResponse>("/api/account/passkeys")).passkeys.length === 0;
  } catch {
    return false;
  }
}
function showInvite(staffId: string): void {
  const later = h("button", { class: "nut", "data-cap": "phu", type: "button" }, "Để sau");
  later.addEventListener("click", () => {
    try {
      localStorage.setItem(INVITE_OFF(staffId), "1");
    } catch {
      // bỏ qua: chỉ là tiện ích nhớ lựa chọn, không chặn tiếp tục
    }
    location.replace(next);
  });
  const flow = enableFlow({ onDone: () => location.replace(next), extra: [later] });
  const box = document.getElementById("passkey-invite");
  if (!box) return location.replace(next); // HTML cũ trong cache chưa có khối này (Tuỳ chọn có chủ ý, xem khai báo passkeyBtn ở trên)
  form.hidden = true;
  if (passkeyBlock) passkeyBlock.hidden = true; // (HTML v2 đời đầu trong cache: nút Face ID nằm NGOÀI form, không được đứng trên lời mời)
  if (forgotEl) forgotEl.hidden = true;
  replaceChildren(box, h("h2", null, "Bật đăng nhập bằng Face ID?"), h("p", null, "Lần sau chỉ cần nhìn vào máy là vào được Nền tảng, không phải gõ PIN."), flow);
  box.hidden = false;
}

function syncSubmit(): void {
  submit.disabled = busy || !ready || (siteKey !== null && token === null) || !inputsValid();
  // Đang gửi: vòng quay + "Đang đăng nhập…" (bản thiết kế); CSS hiện vòng quay theo class.
  submit.classList.toggle("is-loading", busy);
  if (submitLabel) submitLabel.textContent = busy ? "Đang đăng nhập…" : "Đăng nhập";
}
// ADR-0257 Đ7: vừa mở tài khoản ở trang đăng ký ⇒ điền sẵn email người đó vừa dùng (đọc MỘT lần rồi xoá; sessionStorage bị chặn ⇒ bỏ qua). Ô đã có chữ thì giữ.
try {
  const dienSan = sessionStorage.getItem(KHOA_DIEN_SAN_DANG_NHAP);
  sessionStorage.removeItem(KHOA_DIEN_SAN_DANG_NHAP);
  if (dienSan && !phoneInput.value) phoneInput.value = locODinhDanh(dienSan);
} catch { /* sessionStorage bị chặn */ }
onFieldsChanged(); // giá trị trình duyệt điền sẵn trước khi JS chạy
// ADR-0263 Đ5: lối «Quên mã PIN?» — ô định danh đang có email ⇒ trang Quên mã PIN điền sẵn (sessionStorage; số điện thoại không chép vì cửa này chỉ nhận email).
document.getElementById("lien-ket-quen-pin")?.addEventListener("click", () => {
  try { if (phoneInput.value.includes("@")) sessionStorage.setItem(KHOA_DIEN_SAN_QUEN_PIN, phoneInput.value.trim()); } catch { /* sessionStorage bị chặn */ }
});

function showWidgetProblem(message: string): void {
  widgetProblem = true;
  showError(errorEl, message);
  retryBtn.hidden = false;
  syncSubmit();
}
function clearWidgetProblem(): void {
  if (!widgetProblem) return;
  widgetProblem = false;
  showError(errorEl, null);
  retryBtn.hidden = true;
}

let loading: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = h("script", { src: TURNSTILE_SRC });
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = null; // lần "Thử lại" sau tải lại từ đầu
      reject(new Error("turnstile_load_failed"));
    };
    const timer = setTimeout(fail, TURNSTILE_LOAD_TIMEOUT_MS);
    script.addEventListener("load", () => {
      clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    });
    script.addEventListener("error", fail);
    document.head.append(script);
  });
  return loading;
}

/** Chữ trong khung giữ chỗ lúc chờ nạp script (tới 15 giây): không có nó, khung trống và nút Đăng nhập khoá mà không ai biết vì sao. Một đoạn `<p>` (không phải `<div>`: widget của Cloudflare là `<div>` con của khung). */
function showWidgetWaiting(): void {
  replaceChildren(widgetBox, h("p", { class: "login-turnstile-wait", role: "status" }, "Đang tải xác minh…"));
}
const clearWidgetWaiting = (): void => widgetBox.querySelector(".login-turnstile-wait")?.remove();

async function mountWidget(): Promise<void> {
  if (siteKey === null) return;
  const key = siteKey;
  widgetBox.hidden = false; // giữ chỗ ngay (chiều cao cố định) để widget dựng xong không đẩy nút Đăng nhập xuống
  if (widgetId === null) showWidgetWaiting(); // (lần "Thử lại" khi widget đã có thì chỉ reset, không có gì để chờ)
  try {
    const turnstile = await loadTurnstile(); // `render` được gọi SAU sự kiện load của script, nên không dùng `turnstile.ready()` (nó ném lỗi khi script tải với async/defer)
    if (widgetId !== null) {
      turnstile.reset(widgetId);
      return;
    }
    clearWidgetWaiting(); // trước `render`: widget dựng vào khung này
    const id = turnstile.render(widgetBox, {
      sitekey: key,
      theme: "light",
      language: "vi-vn", // chữ trong widget bằng tiếng Việt, không theo ngôn ngữ trình duyệt
      size: widgetBox.clientWidth >= FLEXIBLE_MIN_WIDTH ? "flexible" : "compact",
      callback: (t) => {
        token = t;
        clearWidgetProblem();
        syncSubmit();
      },
      "expired-callback": () => {
        token = null; // hết hạn (300 giây không dùng): widget tự lấy token mới rồi gọi lại `callback`
        syncSubmit();
      },
      "error-callback": (code) => {
        token = null;
        // Trả `true` = "đã xử lý" thì Cloudflare KHÔNG ghi lỗi ra console → mã lỗi (vd 110200 khoá sai tên miền) mất, khó chẩn đoán lần deploy khoá thật đầu tiên. Tự ghi lại (chỉ mã, không có bí mật).
        console.warn("Turnstile báo lỗi, mã:", typeof code === "string" ? code.slice(0, 32) : "không rõ");
        showWidgetProblem("Bước xác minh người thật gặp sự cố. Bấm “Thử lại”; nếu vẫn lỗi, hãy tải lại trang.");
        return true; // đã xử lý
      },
    });
    if (!id) throw new Error("turnstile_render_failed");
    widgetId = id;
  } catch (err) {
    console.warn("Không dựng được widget Turnstile:", err); // nguyên nhân thật (script bị chặn, render ném lỗi…) không bị nuốt mất
    clearWidgetWaiting();
    if (widgetId === null) widgetBox.hidden = true; // chưa có widget nào: trả lại khoảng giữ chỗ (bấm "Thử lại" sẽ hiện lại)
    showWidgetProblem("Chưa tải được bước xác minh người thật. Kiểm tra kết nối mạng rồi bấm “Thử lại”.");
  }
}

/** Token đã dùng hoặc hết tác dụng: bỏ và xin widget một token mới. */
function resetWidget(): void {
  token = null;
  if (widgetId !== null) window.turnstile?.reset(widgetId);
}

retryBtn.addEventListener("click", () => {
  clearWidgetProblem();
  token = null;
  void mountWidget();
});

// ---- Cấu hình (GET /api/auth/config) ----
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * ADR-0024 6.2: tên + MST ở chân trang lấy từ cấu hình (hồ sơ công ty chủ); thiếu/sai → GIỮ chữ tĩnh của public/login.html (dự phòng khi chưa tải xong, lỗi
 * mạng, bản máy chủ cũ). Không ném lỗi: `login.html` cũ trong bộ nhớ đệm có thể chưa có #company-name/#company-tax (không dùng byId — nó ném lỗi khi thiếu).
 */
function apDungChanTrang(config: unknown): void {
  const c = chanTrangCongTy(config);
  const ten = document.getElementById("company-name");
  const mst = document.getElementById("company-tax");
  if (!c || !ten || !mst) return;
  ten.textContent = c.ten;
  mst.textContent = c.mst;
}

/** Dòng «Hỗ trợ kỹ thuật» (ADR-0202): thay số tĩnh trong login.html bằng SĐT hỗ trợ Toàn quyền đã lưu. Không ném lỗi (login.html cũ có thể thiếu #support a). */
function apDungHoTro(sdt: unknown): void {
  const a = document.querySelector<HTMLAnchorElement>("#support a");
  if (!a || typeof sdt !== "string" || !/^0\d{9}$/.test(sdt)) return;
  a.href = `tel:${sdt}`;
  a.textContent = phoneVnText(sdt);
}

/** Hỏi cấu hình một lần: true = đã có câu trả lời của máy chủ (có khoá hoặc `null`); false = lỗi (mất mạng, 5xx…). */
async function fetchConfig(): Promise<boolean> {
  try {
    const config = await api<Api.AuthConfigResponse>("/api/auth/config");
    siteKey = config.turnstileSiteKey;
    setMaintenance(config.maintenance?.on === true, config.maintenance?.endsAt ?? null, contentFrom(config.maintenance));
    // B-15: fetchConfig chạy NHIỀU LẦN (start, recoverConfig) — chỉ bật nút/prefetch một lần duy nhất bằng cờ passkeyEnabled.
    if (config.passkey === true && !passkeyEnabled) {
      passkeyEnabled = true;
      if (passkeyBtn && passkeySupported()) {
        passkeyBtn.hidden = false;
        void prefetchPasskey();
      }
    }
    apDungHoTro(config.supportPhone);
    apDungChanTrang(config); // CUỐI khối: chân trang không bao giờ được làm hỏng cấu hình đăng nhập (Ruling T4 của nhật ký thi công T2b)
    return true;
  } catch {
    return false; // `siteKey` giữ nguyên (null nếu chưa từng biết)
  }
}

let recovering: Promise<void> | null = null;
/**
 * Hỏi lại cấu hình theo `delays` (mili giây chờ trước mỗi lần) tới khi máy chủ trả lời; có khoá thì khoá nút tới khi có token và dựng widget. Chạy NỀN, tối đa `delays.length` lần, và chỉ một vòng
 * cùng lúc (đang chạy thì các lời gọi khác bỏ qua): cấu hình hỏng liên tục không tạo ra vòng lặp vô hạn hay bão yêu cầu. Không đụng tới nút Đăng nhập trong lúc chờ.
 */
function recoverConfig(delays: readonly number[]): Promise<void> {
  recovering ??= (async () => {
    for (const wait of delays) {
      if (wait > 0) await sleep(wait);
      if (!(await fetchConfig())) continue;
      ready = true;
      syncSubmit(); // có khoá site → nút khoá tới khi widget có token
      if (siteKey !== null) await mountWidget();
      return;
    }
  })().finally(() => {
    recovering = null;
  });
  return recovering;
}

async function start(): Promise<void> {
  const failsafe = setTimeout(() => {
    ready = true;
    syncSubmit();
  }, CONFIG_WAIT_MS);
  const answered = await fetchConfig(); // lỗi: coi như không có widget để nút không bị giữ (nếu máy chủ vẫn đòi token thì lỗi của máy chủ hiện ra khi đăng nhập) — rồi hỏi lại ở nền
  clearTimeout(failsafe);
  ready = true;
  syncSubmit();
  if (siteKey !== null) await mountWidget();
  else if (!answered) void recoverConfig(OPEN_RETRY_DELAYS_MS);
}
void start();

// ---- Dòng phiên bản theo bản thiết kế: "Phiên bản V1.5 · ngày 24/9/2026" — số và ngày lấy từ nhật ký thay đổi (không viết tay). ----
// Chân trang giữ hình thức bản thiết kế: tên · MST đọc từ GET /api/auth/config (apDungChanTrang — hồ sơ công ty chủ, ADR-0024 6.2), địa chỉ là chữ tĩnh;
// trang vẫn KHÔNG gọi GET /api/company (không thêm yêu cầu mạng).
function releaseText(version: string, isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return `Phiên bản V${version} · ngày ${d}/${m}/${y}`;
}
byId("release").textContent = releaseText(APP_VERSION, APP_RELEASE_DATE);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (submit.disabled) return; // Enter trong ô gõ: không gửi khi đang chờ token hoặc đang gửi
  clearWidgetProblem();
  showError(errorEl, null);
  busy = true;
  syncSubmit();
  try {
    const r = await api<Api.MeResponse | Api.LoginMfaStepResponse>("/api/auth/login", {
      method: "POST",
      body: { phone: phoneInput.value.trim(), pin: pinInput.value, turnstileToken: token ?? undefined },
    });
    // ADR-0074 điều 2–3: PIN đúng nhưng máy chủ CHƯA cấp phiên — bước hai (nhập mã) hoặc bật lại trong cửa sổ 24 giờ. Token Turnstile đã bị đốt ở bước PIN.
    if ("next" in r) return void buocHaiLop(r);
    const me = r;
    // BẢN DÙNG THỬ (ADR-0223 Đ3.1): tài khoản dùng thử chọn vai trước khi vào. Không mời bật Face ID (tài khoản dùng chung).
    if (me.staff.phone === SDT_DUNG_THU) {
      const tt = await docDungThu();
      if (tt) {
        anFormPin();
        khungHaiLop = khungChonVai(tt, () => location.replace(next), (cau) => showError(errorEl, cau));
        form.after(khungHaiLop);
        return;
      }
    }
    datCoTuMo(); // ADR-0066 điều 9: khung Hỗ trợ tự mở MỘT lần ở trang đầu tiên sau đăng nhập
    if (await shouldInvite(me.staff.id)) return showInvite(me.staff.id);
    location.replace(next);
  } catch (err) {
    // Đang bảo trì và SĐT này không được phép: cập nhật banner (không hiện lỗi chung). Mã này KHÁC `turnstile_unavailable` (cũng 503) nên không đi vào nhánh hỏi lại cấu hình bên dưới.
    if (err instanceof ApiError && err.code === MAINTENANCE_CODE) showMaintenanceBanner(err);
    else showError(errorEl, err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");
    busy = false;
    // Sai SĐT/PIN (401): xoá PIN để gõ lại (bản thiết kế). Lỗi khác (bảo trì, xác minh, mạng) giữ nguyên để bấm lại.
    if (err instanceof ApiError && err.status === 401) {
      pinInput.value = "";
      onFieldsChanged();
    }
    resetWidget(); // MỌI lần thất bại (kể cả sai PIN): máy chủ đã kiểm và đốt token ở bước Turnstile trước khi kiểm PIN, token cũ không dùng lại được
    syncSubmit();
    // Máy chủ đòi xác minh mà trang chưa có khoá site (lần hỏi cấu hình lúc mở trang lỗi): lấy lại cấu hình rồi dựng widget, thay vì để người dùng bị 403 mãi.
    if (err instanceof ApiError && siteKey === null && TURNSTILE_REJECT_CODES.has(err.code)) void recoverConfig(AFTER_REJECT_RETRY_DELAYS_MS);
  }
});

// ---- Bước hai sau PIN (ADR-0074 điều 2–3, 5; đặc tả §4.1, §4.5; kế hoạch Phần B Task 7) ----
// Khung dựng bằng JS ngay sau form PIN (không thêm vào login.html: HTML cũ trong bộ nhớ đệm của service worker vẫn chạy được với login.js mới). Cookie chờ
// `td_mfa_pending` (5 phút) do máy chủ đặt, trang không đọc được (HttpOnly). Lỗi hiện ở #error chung của trang.
let khungHaiLop: HTMLElement | null = null;
/** Phần tử form PIN bị ẩn khi sang bước hai, kèm trạng thái ẩn lúc trước để trả lại đúng như cũ. */
let daAn: [HTMLElement, boolean][] = [];

function anFormPin(): void {
  daAn = [form, passkeyBlock, forgotEl].filter((el): el is HTMLElement => el !== null).map((el) => [el, el.hidden === true]);
  for (const [el] of daAn) el.hidden = true;
}

/** Về form PIN: PIN gõ lại (lần trước đã dùng), token Turnstile đã bị đốt ở bước PIN → xin token mới. `loi` = câu của máy chủ cần hiện (vd quá 5 phút). */
function veFormPin(loi: string | null): void {
  khungHaiLop?.remove();
  khungHaiLop = null;
  for (const [el, hidden] of daAn) el.hidden = hidden;
  daAn = [];
  busy = false;
  pinInput.value = "";
  onFieldsChanged();
  resetWidget();
  syncSubmit();
  showError(errorEl, loi);
  pinInput.focus();
}

/** Sau khi có phiên: cùng đuôi với đăng nhập PIN (lời mời Face ID, rồi tới trang định vào). */
async function sauDangNhap(staffId: string): Promise<void> {
  if (await shouldInvite(staffId)) {
    khungHaiLop?.remove();
    khungHaiLop = null;
    return showInvite(staffId);
  }
  location.replace(next);
}

/** Lỗi chung của hai khung bước hai: bảo trì → banner; cookie chờ hết hạn / yếu tố vừa đổi / cửa sổ đã đóng → về form PIN kèm câu máy chủ. true = đã xử lý. */
function loiPhaiVeFormPin(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.code === MAINTENANCE_CODE) {
    veFormPin(null);
    showMaintenanceBanner(err);
    return true;
  }
  if (err.code === "mfa_expired" || err.code === "mfa_changed" || err.code === "mfa_setup_required") {
    veFormPin(err.message);
    return true;
  }
  return false;
}

function buocHaiLop(r: Api.LoginMfaStepResponse): void {
  showError(errorEl, null);
  anFormPin();
  khungHaiLop = r.next === "mfa" ? khungNhapMa(r) : khungBatLai();
  form.after(khungHaiLop);
  khungHaiLop.querySelector<HTMLInputElement>("input")?.focus();
}

/**
 * "Nhập mã xác thực": mã 6 số của ứng dụng xác thực, mã gửi qua email (Phần C — chỉ khi máy chủ liệt kê EMAIL; nút "Gửi mã qua email (t***@gmail.com)"), hoặc mã
 * dự phòng; "Tin máy này 30 ngày" mặc định bật. Cách mặc định theo danh sách máy chủ trả: có ứng dụng xác thực → mã ứng dụng; chỉ có email → mã email.
 */
function khungNhapMa(r: Extract<Api.LoginMfaStepResponse, { next: "mfa" }>): HTMLElement {
  type Cach = "TOTP" | "EMAIL" | "RECOVERY";
  const coTotp = r.factors.includes("TOTP");
  const che = r.factors.includes("EMAIL") ? r.emailMask : null; // địa chỉ dạng che do máy chủ trả — không bao giờ là địa chỉ đầy đủ
  const goc: Cach = coTotp ? "TOTP" : che ? "EMAIL" : "RECOVERY";
  let cach: Cach = goc;
  let daGui = false;
  const o = oMaSau("mfa-code");
  const nhan = h("label", { for: "mfa-code" }, "Mã 6 số");
  const goiY = h("p", { class: "muted", id: "mfa-hint" });
  const tin = h("input", { type: "checkbox", id: "mfa-trust", class: "o-tick", checked: true });
  const goi = h("button", { type: "submit", class: "nut login-submit", "data-cap": "chinh", id: "mfa-submit" }, "Xác nhận");
  const nutEmail = che ? h("button", { type: "button", class: "nut", "data-cap": "phu", id: "mfa-email-send" }, `Gửi mã qua email (${che})`) : null;
  const veTotp = coTotp && che ? h("button", { type: "button", class: "nut", "data-cap": "loi", id: "mfa-use-totp" }, "Dùng mã từ ứng dụng xác thực") : null;
  const doiCach = h("button", { type: "button", class: "nut", "data-cap": "loi", id: "mfa-switch" });
  const quayLai = h("button", { type: "button", class: "nut", "data-cap": "loi", id: "mfa-back" }, "Quay lại");
  const ve = () => {
    datKieuO(o, cach === "RECOVERY");
    nhan.textContent = cach === "RECOVERY" ? "Mã dự phòng (dạng xxxx-xxxx)" : cach === "EMAIL" ? "Mã 6 số trong email" : "Mã 6 số";
    goiY.textContent =
      cach === "RECOVERY" ? "Nhập một mã trong bộ mã dự phòng đã cất lúc bật bảo mật hai lớp. Mỗi mã chỉ dùng được một lần."
      : cach === "EMAIL" ? (daGui ? `Đã gửi mã tới ${che}. Mở hộp thư (xem cả mục Thư rác), nhập mã 6 số. Mã dùng được trong 10 phút.` : `Bấm “Gửi mã qua email” để nhận mã 6 số tại ${che}.`)
      : "Mở ứng dụng xác thực (Google Authenticator…) trên điện thoại, nhập mã 6 số đang hiện cho Tour Đảo.";
    doiCach.textContent = cach === "RECOVERY" ? (goc === "EMAIL" ? "Dùng mã gửi qua email" : "Dùng mã từ ứng dụng xác thực") : "Dùng mã dự phòng";
    doiCach.hidden = goc === "RECOVERY";
    if (veTotp) veTotp.hidden = cach !== "EMAIL";
  };
  ve();
  doiCach.addEventListener("click", () => {
    cach = cach === "RECOVERY" ? goc : "RECOVERY";
    ve();
    showError(errorEl, null);
    o.focus();
  });
  veTotp?.addEventListener("click", () => {
    cach = "TOTP";
    ve();
    showError(errorEl, null);
    o.focus();
  });
  nutEmail?.addEventListener("click", async () => {
    showError(errorEl, null);
    nutEmail.disabled = true;
    try {
      await api<Api.MfaEmailSendResponse>("/api/auth/mfa/email", { method: "POST", body: {} });
      daGui = true;
      nutEmail.textContent = `Gửi lại mã qua email (${che})`;
      cach = "EMAIL";
      ve();
      o.focus();
    } catch (err) {
      if (loiPhaiVeFormPin(err)) return;
      showError(errorEl, loiGuiThu(err));
    } finally {
      nutEmail.disabled = false;
    }
  });
  quayLai.addEventListener("click", () => veFormPin(null));
  const f = h(
    "form",
    { class: "login-form login-mfa", id: "mfa-form", autocomplete: "off" },
    h("h2", { id: "mfa-heading" }, "Nhập mã xác thực"),
    goiY,
    nutEmail && h("div", { class: "login-mfa-links" }, nutEmail),
    h("div", { class: "login-field" }, nhan, o),
    h("label", { class: "check" }, tin, "Tin máy này 30 ngày (không hỏi mã nữa trên máy này)"),
    goi,
    h("div", { class: "login-mfa-links" }, veTotp, doiCach, quayLai),
  );
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = o.value.trim();
    if (cach !== "RECOVERY" && code.length !== 6) return showError(errorEl, cach === "EMAIL" ? "Nhập đủ 6 số trong email." : "Nhập đủ 6 số đang hiện trên ứng dụng xác thực.");
    if (cach === "RECOVERY" && !code) return showError(errorEl, "Nhập một mã dự phòng.");
    showError(errorEl, null);
    goi.disabled = true;
    try {
      const kq = await api<Api.MfaVerifyResponse>("/api/auth/mfa/verify", { method: "POST", body: { method: cach, code, trustDevice: tin.checked } });
      datCoTuMo(); // ADR-0066 điều 9 (như đăng nhập PIN)
      if (kq.recoveryLeft === undefined) return void (await sauDangNhap(kq.staff.id));
      // Vừa dùng một mã dự phòng: báo số mã còn lại trước khi vào (mã đã dùng không dùng lại được).
      const tiep = h("button", { type: "button", class: "nut login-submit", "data-cap": "chinh", id: "mfa-continue" }, "Tiếp tục");
      tiep.addEventListener("click", () => void sauDangNhap(kq.staff.id));
      replaceChildren(
        f,
        h("h2", null, "Đã đăng nhập bằng mã dự phòng"),
        h("p", { id: "mfa-recovery-left" }, `Còn ${kq.recoveryLeft} mã dự phòng chưa dùng.`),
        h("p", { class: "muted" }, kq.recoveryLeft <= 3 ? "Sắp hết mã: vào trang Tôi, mục Bảo mật đăng nhập, bấm “Tạo bộ mã dự phòng mới”. Mất điện thoại thì nhờ Quản trị tắt bảo mật hai lớp để bật lại trên máy mới." : "Mất điện thoại thì nhờ Quản trị tắt bảo mật hai lớp để bật lại trên máy mới."),
        tiep,
      );
      tiep.focus();
    } catch (err) {
      goi.disabled = false;
      if (loiPhaiVeFormPin(err)) return;
      o.value = "";
      showError(errorEl, loiHaiLop(err));
      o.focus();
    }
  });
  return h("section", { class: "login-mfa-card", id: "mfa-step", "aria-labelledby": "mfa-heading" }, f);
}

/** Cửa sổ 24 giờ sau khi Quản trị/Toàn quyền tắt bảo mật hai lớp: chỉ được bật lại, xong thì có phiên + 10 mã dự phòng (hiện một lần). */
function khungBatLai(): HTMLElement {
  const box = h("section", { class: "login-mfa-card", id: "mfa-step" });
  const batLai = khoiBatTotp({
    batDau: () => api<Api.MfaTotpStartResponse>("/api/auth/mfa/enroll/start", { method: "POST", body: {} }),
    xacNhan: async (setupToken, code) => (await api<Api.MfaEnrollConfirmResponse>("/api/auth/mfa/enroll/confirm", { method: "POST", body: { setupToken, code } })).recoveryCodes,
    onXong: (codes) => {
      datCoTuMo();
      replaceChildren(box, khoiMaDuPhong(codes ?? [], () => location.replace(next), "Tôi đã cất mã, vào Nền tảng"));
      box.scrollIntoView({ block: "start" });
    },
    onHuy: () => veFormPin(null),
    onLoi: loiPhaiVeFormPin,
  });
  replaceChildren(
    box,
    h("h2", null, "Bật lại bảo mật hai lớp"),
    h("p", { class: "muted" }, "Quản trị vừa tắt bảo mật hai lớp của tài khoản này (thường do đổi hoặc mất điện thoại). Bật lại trên điện thoại của bạn để vào Nền tảng. Làm xong trong 5 phút, quá thì đăng nhập lại; quá 24 giờ kể từ lúc tắt thì phải nhờ Quản trị lần nữa."),
    batLai,
  );
  return box;
}
