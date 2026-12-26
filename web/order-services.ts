// Khối dịch vụ của trang đơn (A2, đặc tả 5.3): mỗi dịch vụ một thẻ CHỈ ĐỌC — chip đơn vị/mã/trạng thái danh mục, số khách, thông tin chuyến,
// dòng tiền và tổng dịch vụ. Số liệu/nhãn đến từ mô hình thuần `serviceView` (src/shared/order-view.ts); ở đây chỉ dựng DOM (không innerHTML).
import type { Order } from "./api";
import { h } from "./dom";
import { cap, khoi } from "./khung";
import { vnd } from "./format";
import { icon } from "./icons";
import { serviceView, type LineView, type ServiceView } from "../src/shared/order-view";

const lockIcon = (): HTMLElement => h("span", { class: "lock" }, icon("lock", 16));

/** Một dòng "nhãn — giá trị"; `lock` đặt biểu tượng khoá trước giá trị (đơn đã xác nhận), `warn` tô kiểu cảnh báo (chưa có ngày). */
const kv = (label: string, value: string, o: { warn?: boolean; lock?: boolean } = {}): HTMLElement =>
  cap(label, [o.lock ? lockIcon() : null, value], { thuoc: o.warn ? { class: "kv-warn" } : undefined });

function lineRow(l: LineView): HTMLElement {
  // Nhãn chỉ khi CÓ giá danh mục để so (dịch vụ nhập tay: catalogPrice null → deviation null → không nhãn).
  const flag =
    l.deviation !== null && l.catalogPrice !== null
      ? h("div", { class: "line-flag" }, h("span", { class: "tag-price" }, "Khác giá danh mục"), h("span", { class: "price-old" }, "giá danh mục ", h("s", null, vnd(l.catalogPrice))))
      : null;
  return h(
    "div",
    { class: "line-view" },
    h("div", { class: "line-name" }, l.description, l.detail && h("div", { class: "muted" }, l.detail)),
    h("div", { class: "line-total" }, vnd(l.lineTotal)),
    h("div", { class: "line-calc muted" }, `${l.quantity} × ${vnd(l.unitPrice)}`),
    flag,
  );
}

function serviceBlock(v: ServiceView, locked: boolean, extra: HTMLElement | null, anGia: boolean, anDauThe: boolean): HTMLElement {
  const chips = [
    h("span", { class: "chip chip-unit" }, v.unit),
    v.code ? h("span", { class: "chip chip-code" }, v.code) : null,
    v.tag ? h("span", { class: v.tag.tone === "warning" ? "chip chip-warn" : "chip chip-muted" }, v.tag.text) : null,
  ];
  return h(
    "article",
    { class: "muc-con svc-view", "data-service-id": v.id }, // mục con của khối «Dịch vụ» (khung gốc): ngăn nhau bằng một nét kẻ, không còn thẻ lồng trong thẻ
    // Chỉ bỏ đầu thẻ khi tên dịch vụ CHẮC CHẮN còn ở dòng tiền bên dưới: dịch vụ danh mục (dòng tiền mang tên dịch vụ), có dòng tiền đang hiện (không `anGia`), và không có nhãn cảnh báo danh mục.
    anDauThe && !anGia && v.code && !v.tag && v.lines.length > 0 ? null : h("div", { class: "svc-head" }, h("div", { class: "svc-title" }, h("h3", { class: "svc-name" }, v.name), h("div", { class: "svc-chips" }, ...chips))),
    h("div", { class: "svc-facts" }, kv("Số khách", v.pax, { lock: locked }), ...v.trip.map((r) => kv(r.label, r.value, { warn: r.warn }))),
    extra,
    anGia ? null : h("div", { class: "svc-lines vung-phu" }, ...v.lines.map(lineRow)),
    anGia ? null : h("div", { class: "svc-sum" }, h("span", null, locked ? lockIcon() : null, "Tổng dịch vụ"), h("span", { class: "svc-total-amount" }, vnd(v.subtotal))),
  );
}

/**
 * `locked` = đơn đã xác nhận (số khách và tiền hiển thị kiểu chỉ-đọc kèm biểu tượng khoá). `extra` (ADR-0049 V12): khối riêng của một dịch vụ đặt ngay dưới
 * thông tin chuyến — nhãn đặt gấp / cảnh báo dưới mốc của các chặng (web/order.ts dựng); null = không có gì.
 */
// Bản 1.39: ngày của đơn = ngày của dịch vụ ĐẦU (cùng quy ước dòng đầu trang, `dauDon` ở web/order.ts) — dịch vụ cùng ngày không lặp dòng "Khởi hành".
/** `anGia` (ADR-0284 Đ6 mục 2): hướng dẫn viên ở đơn theo luật sổ mới không thấy giá bán — bỏ dòng tiền và tổng của từng dịch vụ; số khách, giờ, điểm đón giữ nguyên. */
/** `anDauThe` (nhập PR 5 của kho nhóm; chủ dự án bên kho nhóm 17/12/2026): vai bên ngoài không có dòng tên dịch vụ + nhãn đơn vị / mã nhắc lại ở đầu thẻ, vì tên đã có ở dòng tiền. Dịch vụ nhập tay hoặc khi dòng tiền bị ẩn thì vẫn giữ đầu thẻ để không mất tên. */
export function renderServices(order: Order, locked: boolean, extra: (serviceId: string) => HTMLElement | null = () => null, anGia = false, anDauThe = false): HTMLElement {
  return khoi({ tieuDe: "Dịch vụ", thuoc: { class: "services" } }, h("div", { class: "svc-list" }, ...order.services.map((s) => serviceBlock(serviceView(s, order.services[0]?.departDate ?? null), locked, extra(s.id), anGia, anDauThe))));
}
