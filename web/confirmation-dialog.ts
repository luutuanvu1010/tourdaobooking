// Hộp thoại "Xác nhận đơn để gửi khách" (v1.0, đặc tả "Việc 2"): dựng ảnh PNG xác nhận từ đơn đang xem rồi cho xem trước, tải về ("Tải ảnh về máy") hoặc chia sẻ ("Chia sẻ" — chỉ khi
// `navigator.canShare({ files })`, vd iPhone → Zalo). Cùng khuôn với bảng trượt "Sửa thông tin chuyến" (trip-sheet.ts, dùng chung CSS `.sheet*`): role=dialog + aria-modal, phần nền `inert`,
// Esc / ✕ / chạm nền để đóng, trả focus về nút mở. Đóng được mọi lúc (kể cả lúc đang dựng ảnh): kết quả đến muộn bị bỏ và `blob:` URL luôn được thu hồi.
// Dựng ảnh: tên người phụ trách (hướng dẫn viên xem đơn mình phụ trách: chính họ, từ phiên — không gọi route bị chặn; người khác: GET /api/dispatch/handlers,
// tối đa 3 giây) + hồ sơ công ty (GET /api/company, nhớ lại sau lần đầu) → buildConfirmation → renderConfirmationPng. Người phụ trách có BA trạng thái,
// không hai (quyết định chủ dự án 2026-09-28, xem loadHandlerName): có tên → in tên; CHẮC CHẮN chưa có (máy chủ trả lời rõ) → mô hình tự in câu chờ nhận,
// KHÔNG BAO GIỜ dùng tên người lập; KHÔNG BIẾT (404/5xx/mất mạng/hết giờ/dữ liệu hỏng) → KHÔNG tạo ảnh, dừng lại ở thông báo "Chưa tải được người phụ
// trách" + Thử lại — không được đoán. Riêng 403 (Đối tác/Thực tập không được biết) → `HANDLER_HIDDEN`, vẫn tạo ảnh, chỉ bỏ phần người phụ trách. Lỗi ở bất
// kỳ bước nào khác → thông báo tiếng Việt + nút "Thử lại", không bao giờ kẹt ở "Đang tạo ảnh…" (hạn chót 30 giây).
import { laTaiKhoanDoiTac } from "../src/shared/cong-no-dai-ly";
import type { ReceiptDto } from "../src/shared/contracts";
import { nguoiPhuTrachTuPhien } from "../src/shared/handler-view";
import { buildConfirmation, HANDLER_HIDDEN, type HandlerInput } from "../src/shared/order-confirmation";
import { api, ApiError, type Api, type Order, type Staff } from "./api";
import { ConfirmationImageError, renderConfirmationPng, type ImageErrorCode } from "./confirmation-image";
import { h, replaceChildren } from "./dom";
import { icon } from "./icons";

export interface ConfirmationDialogOptions {
  order: Order;
  /** Người đang xem (phiên đăng nhập): hướng dẫn viên chỉ xem đơn mình phụ trách → tên người phụ trách lấy từ phiên, không gọi GET /api/dispatch/handlers. */
  viewer: Staff;
  /** Nút đã mở hộp thoại (nơi trả focus khi đóng). Là hàm vì trang đơn dựng lại các nút mỗi lần tải lại đơn. */
  opener: () => HTMLElement | null;
}

const HANDLER_TIMEOUT_MS = 3_000;
const TOTAL_TIMEOUT_MS = 30_000;

// ---- dữ liệu phụ ----------------------------------------------------------------------------------------------------------------------------------------------------
/**
 * BIÊN NHẬN do máy chủ dựng theo danh sách trắng (`GET /api/orders/:id/receipt`, module receipt — sổ tiền lượt 1, ADR-0024 đ1 / ADR-0026 đ11): hồ sơ công ty,
 * đơn, đã trả trước / còn lại (billing). Trình duyệt KHÔNG dựng biên nhận từ cả đơn nữa. Không nhớ đệm: tiền đổi theo khoản thu.
 */
const loadReceipt = (orderId: string): Promise<ReceiptDto> => api<Api.ReceiptResponse>(`/api/orders/${encodeURIComponent(orderId)}/receipt`).then((r) => r.receipt);

/** Sentinel riêng cho "hết giờ" — không được lẫn với `null` (nghĩa là máy chủ đã trả lời rõ "chưa có người phụ trách"). */
const HANDLER_TIMED_OUT = Symbol("handler-timed-out");

/**
 * Tên người phụ trách đang mở của đơn (`GET /api/dispatch/handlers?orderIds=<id>` → `{ handlers: { [id]: { name } | null } }`), tối đa 3 giây. BA trạng
 * thái, không hai (quyết định chủ dự án 2026-09-28 — "một sự thật duy nhất", đừng gộp lại như hồi trước): chuỗi tên hợp lệ → dùng tên; `null` = máy chủ
 * trả lời RÕ RÀNG "chưa có người phụ trách"; `undefined` = KHÔNG BIẾT (404, 5xx, mất mạng, hết giờ, thiếu khoá `handlers`/khoá `orderId`, hoặc `name`
 * không phải chuỗi/rỗng) — không được đoán, `make()` phải dừng lại chứ không tạo ảnh. Riêng 403 → `HANDLER_HIDDEN` (người xem không được biết). Kiểm cấu trúc chặt vì đây là dữ liệu từ ngoài trang.
 */
export async function loadHandlerName(orderId: string): Promise<HandlerInput | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const res = await Promise.race([
      api<Api.HandlersResponse>(`/api/dispatch/handlers?orderIds=${encodeURIComponent(orderId)}`),
      new Promise<typeof HANDLER_TIMED_OUT>((resolve) => {
        timer = setTimeout(() => resolve(HANDLER_TIMED_OUT), HANDLER_TIMEOUT_MS);
      }),
    ]);
    if (res === HANDLER_TIMED_OUT) return undefined;
    if (typeof res?.handlers !== "object" || res.handlers === null || !(orderId in res.handlers)) return undefined;
    const found = res.handlers[orderId];
    if (found === null) return null;
    return found && typeof found.name === "string" && found.name.trim() !== "" ? found.name : undefined;
  } catch (e) {
    // 403 = người xem KHÔNG được biết người phụ trách (Đối tác/Thực tập, ADR-0019) — sự thật rõ ràng, không phải lỗi: ảnh bỏ phần người phụ trách.
    return e instanceof ApiError && e.status === 403 ? HANDLER_HIDDEN : undefined;
  } finally {
    clearTimeout(timer);
  }
}

type Stage = ImageErrorCode | "company" | "handler" | "timeout" | "other";
class StageError extends Error {
  constructor(readonly stage: Stage) {
    super(stage);
  }
}

const MESSAGES: Record<Stage, string> = {
  company: "Chưa tải được biên nhận (thông tin công ty và số tiền) để in lên ảnh. Kiểm tra kết nối mạng rồi bấm “Thử lại”.",
  handler: "Chưa tải được Hướng dẫn viên, vui lòng thử lại.",
  font: "Chưa tải được phông chữ để vẽ ảnh. Kiểm tra kết nối mạng rồi bấm “Thử lại”.",
  canvas: "Trình duyệt chưa vẽ được ảnh xác nhận. Bấm “Thử lại”; nếu vẫn lỗi, hãy đóng rồi mở lại đơn này.",
  encode: "Trình duyệt chưa vẽ được ảnh xác nhận (không tạo được tệp PNG). Bấm “Thử lại”.",
  theme: "Chưa đọc được màu và phông của giao diện. Hãy đóng và mở lại ứng dụng rồi thử lại.",
  timeout: "Tạo ảnh quá lâu. Kiểm tra kết nối mạng rồi bấm “Thử lại”.",
  other: "Chưa tạo được ảnh xác nhận. Bấm “Thử lại”.",
};

const stageOf = (e: unknown): Stage => (e instanceof StageError ? e.stage : e instanceof ConfirmationImageError ? e.code : "other");

interface Made {
  blob: Blob;
  fileName: string;
  orderCode: string;
}

/**
 * Tên người phụ trách + công ty → mô hình → PNG. Mỗi lỗi mang tên bước hỏng để hiện đúng thông báo.
 * Hướng dẫn viên (chỉ xem đơn mình phụ trách, ADR-0030 S23-4): người phụ trách = chính họ, tên từ phiên (`nguoiPhuTrachTuPhien`) — GET /api/dispatch/handlers
 * 403 với họ và trước vòng sửa 1 (phát hiện I-2) làm ảnh gửi khách MẤT dòng "Nhân viên phụ trách" dù chính họ đang phụ trách.
 */
async function make(order: Order, viewer: Staff): Promise<Made> {
  const tuPhien = nguoiPhuTrachTuPhien(viewer);
  const handler = tuPhien ? Promise.resolve(tuPhien.name) : loadHandlerName(order.id); // chạy song song với công ty và việc nạp phông; không bao giờ lỗi (ba trạng thái, xem loadHandlerName)
  let receipt: ReceiptDto;
  try {
    receipt = await loadReceipt(order.id);
  } catch {
    throw new StageError("company");
  }
  const handlerName = await handler;
  if (handlerName === undefined) throw new StageError("handler"); // KHÔNG BIẾT: dừng lại, không tạo ảnh, không đoán (chủ dự án 2026-09-28)
  const model = buildConfirmation(receipt, handlerName);
  const blob = await renderConfirmationPng(model);
  return { blob, fileName: model.fileName, orderCode: model.orderCode };
}

function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new StageError("timeout")), ms);
    p.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e: unknown) => { clearTimeout(timer); reject(e); },
    );
  });
}

/** Chia sẻ được không? (cần một tệp thật để hỏi; trình duyệt không có `canShare`/`File` → false). */
function shareFile(made: Made): File | null {
  try {
    if (typeof navigator.canShare !== "function" || typeof navigator.share !== "function") return null;
    const file = new File([made.blob], made.fileName, { type: "image/png" });
    return navigator.canShare({ files: [file] }) ? file : null;
  } catch {
    return null;
  }
}

// ---- hộp thoại --------------------------------------------------------------------------------------------------------------------------------------------------------
export function openConfirmationDialog(o: ConfirmationDialogOptions): void {
  if (document.querySelector(".confirm-root")) return; // bấm đúp không mở hai hộp thoại
  const order = o.order;
  let closed = false;
  let attempt = 0;
  let blobUrl: string | null = null;
  let sharing = false;

  const closeBtn = h("button", { type: "button", class: "nut sheet-close", "data-cap": "loi", "aria-label": "Đóng" }, icon("close", 20));
  const scrim = h("div", { class: "sheet-scrim" });
  const stage = h("div", { class: "confirm-stage" });
  const noteSlot = h("div", { class: "confirm-note-slot" });
  const downloadEl = h("a", { class: "nut confirm-download", "data-cap": "chinh", "data-rong": "day", hidden: true }, "Tải ảnh về máy");
  const shareSlot = h("div", { class: "confirm-share-slot" });
  // Tài khoản Đối tác: thêm nút «Đóng» dưới cùng (nút phụ — nút nền đặc vẫn là «Tải ảnh về máy»), làm đúng như ✕ / Esc.
  const dongDuoi = laTaiKhoanDoiTac(o.viewer) ? h("button", { type: "button", class: "nut confirm-close", "data-cap": "phu", "data-rong": "day" }, "Đóng") : null;
  dongDuoi?.addEventListener("click", () => close());
  const dialog = h(
    "div",
    { class: "sheet sheet-wide", role: "dialog", "aria-modal": "true", "aria-labelledby": "confirm-sheet-title", tabindex: -1 },
    h("div", { class: "sheet-head" }, h("h2", { id: "confirm-sheet-title", class: "sheet-title" }, "Ảnh gửi khách"), closeBtn),
    // Vùng cuộn được (ảnh cao hơn khung nhìn) mà không có phần tử nhận focus nào bên trong → phải tự nhận focus để cuộn được bằng bàn phím (axe: scrollable-region-focusable).
    h("div", { class: "sheet-body", tabindex: 0, role: "region", "aria-label": "Xem trước ảnh xác nhận" }, h("p", { class: "confirm-hint" }, "Ảnh xác nhận gửi cho khách: tải về máy hoặc chia sẻ qua Zalo."), stage),
    h("div", { class: "sheet-foot confirm-foot" }, noteSlot, downloadEl, shareSlot, dongDuoi),
  );
  const root = h("div", { class: "sheet-root confirm-root" }, scrim, dialog);

  const background = [...document.body.children]; // mọi thứ đang có trên trang → inert khi hộp thoại mở
  const revoke = (): void => {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") close();
  };
  function close(): void {
    if (closed) return;
    closed = true;
    attempt++; // kết quả dựng ảnh đến muộn bị bỏ
    document.removeEventListener("keydown", onKey);
    for (const el of background) el.removeAttribute("inert");
    document.body.classList.remove("sheet-open");
    revoke();
    root.remove();
    o.opener()?.focus();
  }

  const clearNote = (): void => replaceChildren(noteSlot);
  const showNote = (text: string): void => replaceChildren(noteSlot, h("p", { class: "confirm-note", role: "alert" }, icon("alert", 16), text));

  function showBusy(): void {
    revoke();
    downloadEl.hidden = true;
    downloadEl.removeAttribute("href");
    replaceChildren(shareSlot);
    clearNote();
    replaceChildren(stage, h("div", { class: "confirm-status", role: "status" }, "Đang tạo ảnh xác nhận…"));
  }

  function showError(e: unknown): void {
    const retry = h("button", { type: "button", class: "nut confirm-retry", "data-cap": "phu" }, "Thử lại");
    retry.addEventListener("click", () => void run());
    replaceChildren(
      stage,
      h("div", { class: "banner banner-danger confirm-error", role: "alert" }, h("div", { class: "banner-title" }, "Chưa tạo được ảnh xác nhận"), h("p", { class: "confirm-error-text" }, MESSAGES[stageOf(e)]), h("div", { class: "banner-actions" }, retry)),
    );
    if (dialog.contains(document.activeElement) || document.activeElement === document.body) retry.focus();
  }

  function showImage(made: Made): void {
    blobUrl = URL.createObjectURL(made.blob);
    const img = h("img", { class: "confirm-img", src: blobUrl, alt: `Ảnh xác nhận đơn ${made.orderCode}` });
    replaceChildren(stage, h("div", { class: "confirm-frame" }, img));
    downloadEl.href = blobUrl;
    downloadEl.download = made.fileName;
    downloadEl.hidden = false;
    const file = shareFile(made);
    if (file) {
      const shareBtn = h("button", { type: "button", class: "nut confirm-share", "data-cap": "phu", "data-rong": "day" }, "Chia sẻ");
      shareBtn.addEventListener("click", () => {
        if (sharing) return; // iOS ném lỗi nếu mở bảng chia sẻ khi bảng trước chưa xong
        clearNote();
        sharing = true;
        Promise.resolve()
          .then(() => navigator.share({ files: [file], title: `Xác nhận đơn ${made.orderCode}` }))
          .catch((err: unknown) => {
            if (err instanceof DOMException && err.name === "AbortError") return; // người dùng tự huỷ: im lặng
            showNote("Chưa mở được bảng chia sẻ. Hãy dùng nút “Tải ảnh về máy”.");
          })
          .finally(() => {
            sharing = false;
          });
      });
      replaceChildren(shareSlot, shareBtn);
    }
  }

  async function run(): Promise<void> {
    const mine = ++attempt;
    showBusy();
    try {
      const made = await withDeadline(make(order, o.viewer), TOTAL_TIMEOUT_MS);
      if (closed || mine !== attempt) return;
      showImage(made);
    } catch (e) {
      if (closed || mine !== attempt) return;
      showError(e);
    }
  }

  closeBtn.addEventListener("click", close);
  scrim.addEventListener("click", close);
  document.addEventListener("keydown", onKey);

  document.body.append(root);
  for (const el of background) el.setAttribute("inert", "");
  document.body.classList.add("sheet-open");
  dialog.focus();
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("open"))); // hai khung hình: trạng thái đầu được vẽ trước khi chuyển động chạy
  void run();
}
