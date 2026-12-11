import { AUDIT_ACTIONS, AUDIT_GROUPS, type AuditAction, type AuditGroup } from "../src/shared/audit-actions";
import { can } from "../src/shared/permissions";
import { ApiError, api, type AuditRecord, type Api } from "./api";
import { append, byId, h, replaceChildren } from "./dom";
import { actionLabel, dateTime } from "./format";
import { homeRedirect } from "../src/shared/start-page";
import { initShell, showError } from "./shell";
import { trangThaiToanTrang } from "./trang-thai-he-thong";

const PAGE = 50;
const qInput = byId<HTMLInputElement>("q");
const actionSel = byId<HTMLSelectElement>("action");
const nguoiInput = byId<HTMLInputElement>("nk-nguoi");
const tuInput = byId<HTMLInputElement>("nk-tu");
const denInput = byId<HTMLInputElement>("nk-den");
const listEl = byId("list");
const listCardsEl = byId("list-cards");
const moreBtn = byId<HTMLButtonElement>("more");
const emptyEl = byId("empty");
const errorEl = byId("error");

let offset = 0;
let loadSeq = 0;

// Bộ lọc hành động sinh từ nguồn duy nhất, nhóm theo loại đối tượng.
const actions = Object.entries(AUDIT_ACTIONS) as [AuditAction, { label: string; group: AuditGroup }][];
append(
  actionSel,
  (Object.entries(AUDIT_GROUPS) as [AuditGroup, string][]).map(([group, label]) =>
    h("optgroup", { label }, ...actions.filter(([, a]) => a.group === group).map(([code, a]) => h("option", { value: code }, a.label))),
  ),
);

function row(e: AuditRecord): HTMLElement {
  return h(
    "tr",
    null,
    h("td", { "data-gon": "" }, dateTime(e.at)),
    h("td", null, e.staffName),
    h("td", null, actionLabel(e.action)),
    h("td", null, e.orderId ? h("a", { href: `/order?id=${encodeURIComponent(e.orderId)}` }, e.targetLabel) : e.targetLabel),
    h("td", null, e.detail ? h("span", { class: "o-phu" }, e.detail) : null),
  );
}

/** "2026-09-21T08:05:00.000Z" → "21/09/2026" (giờ Việt Nam) — dùng làm khoá nhóm theo ngày. */
function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Một dòng của danh sách dòng (khối hẹp hơn 800): tên hành động là chữ đậm duy nhất của dòng, giờ và người thao tác ở dòng phụ, đối tượng và chi tiết ở dưới. */
function auditCard(e: AuditRecord): HTMLElement {
  const time = new Date(e.at).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" });
  return h(
    "div",
    { class: "dong" },
    h(
      "span",
      { class: "dong-chu" },
      h("strong", null, actionLabel(e.action)),
      h("span", { class: "o-phu" }, `${time} · ${e.staffName}`),
      h("span", null, e.orderId ? h("a", { href: `/order?id=${encodeURIComponent(e.orderId)}` }, e.targetLabel) : e.targetLabel),
      e.detail ? h("span", { class: "o-phu" }, e.detail) : null,
    ),
  );
}

/** Dựng danh sách dòng nhóm theo ngày: một dòng tên ngày rồi các dòng của ngày đó, giữ nguyên thứ tự `entries` (đã sắp mới→cũ từ máy chủ). */
function cardGroups(entries: readonly AuditRecord[]): HTMLElement[] {
  const out: HTMLElement[] = [];
  let lastDay = "";
  for (const e of entries) {
    const day = dayLabel(e.at);
    if (day !== lastDay) {
      out.push(h("div", { class: "dong", "data-ngay": "" }, h("span", { class: "o-phu" }, day)));
      lastDay = day;
    }
    out.push(auditCard(e));
  }
  return out;
}

function boDanhSach(): void {
  replaceChildren(listEl);
  replaceChildren(listCardsEl);
  offset = 0;
  moreBtn.hidden = true;
  emptyEl.hidden = true;
}

async function load(reset: boolean): Promise<void> {
  const seq = ++loadSeq;
  if (reset) offset = 0;
  showError(errorEl, null);
  // Khoảng ngày ngược: nói rõ cách sửa ngay ở trình duyệt và bỏ danh sách cũ (nó không phải kết quả của bộ lọc đang chọn). Máy chủ vẫn tự kiểm lại (400).
  if (tuInput.value && denInput.value && tuInput.value > denInput.value) {
    boDanhSach();
    showError(errorEl, "«Từ ngày» đang sau «Đến ngày». Chọn lại để «Từ ngày» không sau «Đến ngày».");
    return;
  }
  const params = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
  if (qInput.value.trim()) params.set("q", qInput.value.trim());
  if (actionSel.value) params.set("action", actionSel.value);
  if (nguoiInput.value.trim()) params.set("nguoi", nguoiInput.value.trim());
  if (tuInput.value) params.set("tu", tuInput.value);
  if (denInput.value) params.set("den", denInput.value);
  try {
    const { entries, hasMore } = await api<Api.AuditListResponse>(`/api/audit?${params}`);
    if (seq !== loadSeq) return;
    const rows = entries.map(row);
    if (reset) {
      replaceChildren(listEl, ...rows);
      replaceChildren(listCardsEl, ...cardGroups(entries));
    } else {
      listEl.append(...rows);
      // Tải thêm: cardGroups(entries) chỉ nhóm TRANG MỚI, không tính lại toàn bộ danh sách đang có — nếu bản ghi đầu trang mới
      // cùng ngày với bản ghi cuối trang cũ sẽ hiện hai dòng tên ngày liền kề trùng nhau. Lỗi biết trước, chấp nhận cho Đợt A.
      listCardsEl.append(...cardGroups(entries));
    }
    offset += entries.length;
    moreBtn.hidden = !hasMore;
    emptyEl.hidden = offset > 0;
  } catch (err) {
    if (seq !== loadSeq) return;
    if (reset) boDanhSach(); // lọc lại mà lỗi: danh sách cũ không còn đúng với bộ lọc, nút «Tải thêm» cũ sẽ gọi lại đúng lỗi đó
    showError(errorEl, err instanceof ApiError ? err.message : "Không tải được nhật ký.");
  }
}

let timer: number | undefined;
for (const o of [qInput, nguoiInput])
  o.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => void load(true), 300);
  });
for (const o of [tuInput, denInput]) o.addEventListener("change", () => void load(true));
actionSel.addEventListener("change", () => void load(true));
moreBtn.addEventListener("click", () => void load(false));

const staff = await initShell();
// ADR-0038 điều 6 (chỉ Toàn quyền); đặc tả đợt 0 tiêu chí 10.5: không có quyền ⇒ trạng thái 403 có vỏ thay thân trang (bộ lọc không còn).
if (!can(staff, "audit.view")) trangThaiToanTrang("403", { trangDau: homeRedirect(staff) ?? "/" });
else await load(true);
