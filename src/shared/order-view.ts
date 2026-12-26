// Trang đơn (A2, đặc tả 5.3): DTO → mô hình hiển thị (mỗi dịch vụ một khối chỉ-đọc) và bộ nút theo trạng thái/quyền. Thuần, không DOM.
import type { CatalogStatus, OrderServiceDto, OrderStatus } from "./contracts.ts";
import { PAX_LABEL, PAX_ORDER, priceDeviation, type PaxCounts } from "./order-lines.ts";
import { can, seesOnlyAssignedOrders, type PermissionHolder } from "./permissions.ts";
import { paxSummary, unitLabel } from "./service-form.ts";
import { tripRows, type TripRow } from "./trip-form.ts";

export interface LineView {
  id: string;
  description: string;
  detail: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  catalogPrice: number | null;
  /** `priceDeviation`: dương = cao hơn giá danh mục; null = khớp hoặc dòng nhập tay (không bao giờ có nhãn). */
  deviation: number | null;
}

export interface CatalogTag {
  tone: "warning" | "muted";
  text: string;
}

export interface ServiceView {
  id: string;
  name: string;
  /** Mã danh mục; null = nhập tay. */
  code: string | null;
  unit: string;
  pax: string;
  trip: TripRow[];
  lines: LineView[];
  subtotal: number;
  tag: CatalogTag | null;
}

/** So với danh mục hiện tại (máy chủ chỉ điền cho đơn NHÁP): ok/null → không nhãn. */
export function catalogTag(status: CatalogStatus | null): CatalogTag | null {
  if (status === "price_changed") return { tone: "warning", text: "Giá danh mục đã đổi" };
  if (status === "unavailable") return { tone: "muted", text: "Dịch vụ đã ẩn khỏi danh mục" };
  return null;
}

/** `orderDate` (bản 1.39) = ngày của đơn đã hiện ở dải đầu trang — dịch vụ cùng ngày không lặp dòng "Khởi hành" (`tripRows`). */
export function serviceView(s: OrderServiceDto, orderDate: string | null = null): ServiceView {
  return {
    id: s.id,
    name: s.name,
    code: s.catalogCode,
    unit: unitLabel(s.unit),
    pax: paxSummary(s.pax, s.unit),
    trip: tripRows(s, orderDate),
    lines: s.items.map((it) => ({
      id: it.id,
      description: it.description,
      detail: it.detail,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      lineTotal: it.lineTotal,
      catalogPrice: it.catalogPrice,
      deviation: priceDeviation(it),
    })),
    subtotal: s.items.reduce((sum, it) => sum + it.lineTotal, 0),
    tag: catalogTag(s.catalogStatus),
  };
}

/** Số khách viết đủ chữ cho đầu trang đơn (bản 1.39): "8 người lớn, 1 trẻ em"; bỏ loại 0 khách; không khách → "". Danh sách đơn vẫn viết tắt. */
export function paxFullText(pax: PaxCounts): string {
  return PAX_ORDER.filter((c) => pax[c] > 0).map((c) => `${pax[c]} ${PAX_LABEL[c].toLowerCase()}`).join(", ");
}

/** Số khách của CẢ đơn ở dòng đầu trang Chi tiết đơn (kế hoạch 2026-12-05 lô 2, CT-1): cộng mọi dịch vụ rồi viết đủ chữ (`paxFullText`). Đơn nháp mới tạo chưa có dịch vụ → "". */
export function soKhachDon(services: readonly { readonly pax: PaxCounts }[]): string {
  const tong: PaxCounts = { adult: 0, child: 0, senior: 0, infant: 0 };
  for (const s of services) for (const c of PAX_ORDER) tong[c] += s.pax[c];
  return paxFullText(tong);
}

/**
 * Cờ bước xác nhận của đơn NHÁP — lấy từ khối `xacNhan` của máy chủ (`canXacNhan`, `dangCho` = có yêu cầu mở, `quyetDinhDuoc`); `giuDoiTacLap` = người xem là người lập VÀ giữ quyền
 * Đối tác (`holdsPartner`), suy ở giao diện (không phải quyết định bảo mật: máy chủ vẫn trả 409 `partner_submit_required`).
 */
export interface ChoXacNhan { canXacNhan: boolean; dangCho: boolean; quyetDinhDuoc: boolean; giuDoiTacLap: boolean }

export interface OrderActions {
  /** Nút "Sửa" (mở form) — đơn nháp. */
  edit: boolean;
  /** Nút "Xác nhận đơn" — đơn nháp. */
  confirm: boolean;
  /** Nút "Gửi xác nhận" — nháp thuộc diện cần xác nhận, người lập không giữ quyền Đối tác (ADR-0136 Đ3). */
  send: boolean;
  /** Nút "Rút lại" — nháp đang chờ xác nhận, người lập. */
  withdraw: boolean;
  /** Bảng "Xác nhận đơn" (Còn vé / Hết vé / Huỷ) — nháp đang chờ, người quyết định được (máy chủ quyết, đã tính công tắc tự xác nhận). */
  decide: boolean;
  /** Nút "Gửi đơn" — nháp của người lập giữ quyền Đối tác (Đ13). */
  submit: boolean;
  /** Nút "Sửa thông tin chuyến" (bảng trượt) — đơn đã xác nhận. */
  editTrip: boolean;
  /** Nút "Huỷ đơn" — đơn nháp hoặc đã xác nhận. */
  cancel: boolean;
  /** Dòng "Chỉ <người lập> (người lập đơn), Hướng dẫn viên của đơn hoặc quản trị viên mới được sửa, xác nhận hoặc huỷ đơn này." (ADR-0009; chữ do web/order.ts dựng, quyền do máy chủ quyết qua `canModify`) */
  noPermission: boolean;
  /** Đơn đã xác nhận: dòng nhắc "dịch vụ và đơn giá đã khoá" (`cauKhoaXacNhan`) và biểu tượng khoá. */
  locked: boolean;
}

/**
 * Câu giải thích ở trang đơn khi người đang xem KHÔNG sửa/xác nhận/huỷ được (`orderActions(...).noPermission`). Hướng dẫn viên chỉ xem đơn mình ĐANG phụ
 * trách (`seesOnlyAssignedOrders`) — họ LÀ người phụ trách nhưng ô `order.modify` của FIELD là `none` (chỉ người phụ trách thuộc bán hàng mới sửa được
 * như người lập, ADR-0009) — nên câu chung "… người phụ trách đơn … mới được sửa" mâu thuẫn với chính họ (vòng sửa 1 sau kiểm độc lập lượt 1 ADR-0030,
 * phát hiện I-2). Câu cho họ chỉ nói điều TRANG NÀY không làm và nhờ ai; đơn đã xác nhận thì chỉ tới mục "Việc của tôi" (nơi có nút của HDV, `myJobActions`)
 * mà không hứa nút cụ thể (đã qua ngày đi thì không còn nút huỷ). Người khác giữ câu cũ.
 */
export function khongQuyenSuaText(input: { ownerName: string; status: OrderStatus; viewer: Pick<PermissionHolder, "permissions">; suaSoKhach?: boolean }): string {
  const { ownerName, status, viewer } = input;
  if (seesOnlyAssignedOrders(viewer)) {
    return status === "confirmed"
      ? `Hướng dẫn viên không sửa, xác nhận hoặc huỷ đơn ở trang này. Việc hướng dẫn viên làm được với đơn đã xác nhận nằm ở mục “Việc của tôi” (trang Tôi); việc khác, nhờ ${ownerName} (người lập đơn) hoặc văn phòng.`
      : `Hướng dẫn viên không sửa, xác nhận hoặc huỷ đơn ở trang này — cần đổi gì, nhờ ${ownerName} (người lập đơn) hoặc văn phòng.`;
  }
  const goc = `Chỉ ${ownerName} (người lập đơn), Hướng dẫn viên của đơn hoặc quản trị viên mới được sửa, xác nhận hoặc huỷ đơn này.`;
  // ADR-0063 D1 (phiếu kiểm A2 V-1): Kế toán / Quản trị có nút "Sửa số khách dịch vụ" — nói rõ để câu "chỉ … mới được sửa" không mâu thuẫn. Từ lô 2 (05/12, CT-2)
  // nút nằm trong «⋯» cuối thanh việc nên câu chỉ đường tới đó.
  return input.suaSoKhach ? `${goc} Số khách thì bạn sửa được: bấm ⋯ rồi chọn “Sửa số khách dịch vụ”.` : goc;
}

/** Câu khi mở biểu mẫu sửa của đơn đang ở Thùng rác (ADR-0238 Đ1 — chỉ Toàn quyền tới được: người khác nhận 410). Chữ chờ chủ chọn (bảng tham chiếu, «cho-chon»). */
export const CAU_SUA_DON_THUNG_RAC = "Đơn này đã bị xoá nên không sửa được. Mở trang đơn, bấm «Khôi phục» trước.";
/**
 * Biểu mẫu sửa đơn (`/order-form?id=`) có cho sửa không: `null` = sửa được; còn lại là câu cho khuôn «không sửa được». Đơn ở Thùng rác xét TRƯỚC — máy chủ vẫn gửi `canModify` thật
 * cho Toàn quyền nhưng CSDL từ chối mọi lệnh ghi vào đơn đã xoá (ADR-0238; Task 7 vòng sửa 1). `canModify` do máy chủ quyết (người lập, Hướng dẫn viên của đơn — ADR-0009 —
 * hoặc quản trị); câu chỉ giải thích khi bị từ chối.
 */
export function lyDoKhongSuaBieuMau(o: { canModify: boolean; status: OrderStatus; daXoa?: boolean }): string | null {
  if (o.daXoa === true) return CAU_SUA_DON_THUNG_RAC;
  if (!o.canModify) return "Chỉ người lập đơn, Hướng dẫn viên của đơn hoặc quản trị viên mới được sửa đơn này.";
  if (o.status !== "draft") return "Chỉ sửa được đơn chưa xác nhận.";
  return null;
}

/**
 * `canModify` là cờ của máy chủ (`can(order.modify, owner)`), không suy ra ở client (D4). `canEditTrip` = `suaChuyenDuoc(...)`: nút "Sửa thông tin chuyến"
 * và "Đổi khách" của đơn đã xác nhận (route PUT …/trip, PUT …/booker hỏi ô `order.trip.edit`, hẹp hơn `order.modify` — Đối tác, Thực tập: none).
 */
export function orderActions(status: OrderStatus, canModify: boolean, canEditTrip: boolean, cho?: ChoXacNhan): OrderActions {
  const none: OrderActions = { edit: false, confirm: false, send: false, withdraw: false, decide: false, submit: false, editTrip: false, cancel: false, noPermission: false, locked: status === "confirmed" };
  if (status === "draft" && cho?.dangCho) {
    // Đang chờ xác nhận (Đ3): người lập chỉ còn Rút lại; người quyết định được có nút quyết định. Người xét duyệt không phải người lập không "thiếu quyền sửa" — họ không đến đây để sửa.
    return { ...none, withdraw: canModify, decide: cho.quyetDinhDuoc };
  }
  // ADR-0142: Bán hàng phụ trách không có `order.modify` nhưng sửa được chuyến / hành khách (danh sách trắng): đơn đã xác nhận cho nút sửa chuyến, không có nút huỷ,
  // không nói «thiếu quyền» (họ có quyền ở đúng phần này).
  if (!canModify && status === "confirmed" && canEditTrip) return { ...none, editTrip: true, cancel: false, noPermission: false, locked: true };
  if (!canModify) return { ...none, noPermission: true };
  if (status === "draft") {
    // Người lập giữ quyền Đối tác (Đ13): nút duy nhất là «Gửi đơn». Cần xác nhận: «Gửi xác nhận» thay «Xác nhận đơn» (Đ3).
    if (cho?.giuDoiTacLap) return { ...none, edit: true, submit: true, cancel: true };
    const can = cho?.canXacNhan === true;
    return { ...none, edit: true, confirm: !can, send: can, cancel: true };
  }
  if (status === "confirmed") return { ...none, editTrip: canEditTrip, cancel: true };
  return none;
}

/**
 * Người xem có sửa được THÔNG TIN CHUYẾN / đổi khách của đơn này không (ô `order.trip.edit` — một nguồn `permissions.ts`, không chép luật). Lỗi báo 30/9 (L1):
 * trước đây giao diện chỉ dựa `canModify` nên Đối tác, Thực tập (order.modify = own, order.trip.edit = none) thấy hai nút rồi bị 403.
 * Giao diện không luôn biết "đang phụ trách" (lời gọi người phụ trách có thể lỗi; Đối tác/Thực tập không được hỏi) nên suy PHẠM VI từ cờ `canModify` của máy
 * chủ: không sửa được đơn → không sửa được chuyến; là người lập → phạm vi "own"; không phải người lập mà máy chủ vẫn cho sửa → chỉ có thể do đang phụ trách
 * hoặc ô "any" → hỏi với `assigned: true`. Bài `order-view.test.ts` thử mọi tổ hợp quyền để ghim rằng cách suy này bằng đúng điều máy chủ quyết.
 */
export function suaChuyenDuoc(viewer: PermissionHolder, ownerId: string, canModify: boolean, laBanHangPhuTrach: boolean): boolean {
  if (!canModify && !laBanHangPhuTrach) return false;
  return can(viewer, "order.trip.edit", { ownerId, assigned: ownerId !== viewer.id });
}

/**
 * ADR-0142: Bán hàng phụ trách chỉ sửa được khi đơn CHƯA Đã giao. Hôm nay `canModify` tự tắt khi đơn Đã giao (orders/index.ts) và máy chủ trả `DA_GIAO` ở
 * `PUT …/trip`; đường mới của Bán hàng phụ trách phải giữ đúng điều đó. `suaChuyenDuoc` / `suaKhachDuoc` nhận KẾT QUẢ của hàm này, không nhận cờ thô.
 */
export const banHangSuaDuoc = (order: { deliveredAt: string | null }, laBanHangPhuTrach: boolean): boolean => laBanHangPhuTrach && order.deliveredAt === null;

/**
 * ADR-0047 Phần B (bản vẽ M3, M5): người xem có nhập / sửa / huỷ được DANH SÁCH HÀNH KHÁCH của đơn này không (ô `order.passenger.write`). Cùng cách suy phạm vi
 * với `suaChuyenDuoc` (từ `canModify` của máy chủ); bài order-view.test.ts thử mọi tổ hợp quyền để ghim rằng bằng đúng điều máy chủ quyết.
 */
export function suaKhachDuoc(viewer: PermissionHolder, ownerId: string, canModify: boolean, laBanHangPhuTrach: boolean): boolean {
  if (!canModify && !laBanHangPhuTrach) return false;
  return can(viewer, "order.passenger.write", { ownerId, assigned: ownerId !== viewer.id });
}

/**
 * Câu khoá của đơn đã xác nhận theo những gì người xem còn sửa được (D5 — bản vẽ M3: câu cũ hứa "chỉ sửa được thông tin chuyến"). Sau ADR-0063 D1 số khách
 * KHÔNG còn khoá với người lập đơn / Kế toán / Quản trị / Toàn quyền (nút "Sửa số khách dịch vụ", `suaSoKhach`) và HDV phụ trách (Việc của tôi), nên câu gốc
 * chỉ nói dịch vụ và đơn giá (phiếu kiểm A2 V-1).
 */
export function cauKhoaXacNhan(suaChuyen: boolean, suaKhach: boolean, suaSoKhach = false): string {
  const goc = "Đơn đã xác nhận: dịch vụ và đơn giá đã khoá.";
  const con = [...(suaSoKhach ? ["số khách (bấm ⋯ rồi chọn “Sửa số khách dịch vụ”)"] : []), ...(suaChuyen ? ["thông tin chuyến", "đưa đón"] : []), ...(suaChuyen || suaKhach ? ["danh sách hành khách"] : [])];
  if (con.length === 0) return goc;
  const ds = con.length === 1 ? con[0]! : `${con.slice(0, -1).join(", ")} và ${con[con.length - 1]}`;
  return `${goc} Còn sửa được ${ds}.`;
}

/**
 * YC-0016 (24/10): đơn nháp lưu được khi chưa chọn ngày khởi hành, nhưng máy chủ chặn xác nhận (`repository.ts`, câu UPDATE xác nhận). Trang đơn khoá nút
 * "Xác nhận đơn" và hiện câu này để người lập biết vì sao, thay vì bấm rồi mới gặp lỗi. Chỉ giải thích — máy chủ vẫn là nơi chặn.
 */
export function cauChuaCoNgay(services: readonly Pick<OrderServiceDto, "departDate">[]): string | null {
  return services.some((s) => !s.departDate) ? "Chưa chọn ngày khởi hành — chưa xác nhận được. Bấm «Sửa» để chọn ngày." : null;
}

/**
 * ADR-0294 Đ1: đơn không có đưa đón ⇔ có dịch vụ, MỌI dịch vụ là dịch vụ danh mục đang tắt đưa đón (`tat`: mã tắt theo nhóm hoặc ô riêng «Không đón», ADR-0118 / ADR-0149) và không còn chặng nào.
 * Còn chặng (đơn cũ) hoặc dịch vụ nhập tay thì coi là có, để không giấu dữ liệu. Đơn NHÁP còn dịch vụ chưa chọn Đón / Không đón cũng coi là có: cổng xác nhận còn đòi chọn (ADR-0134 Đ2).
 */
export const khongCoDuaDon = (services: readonly { catalogCode: string | null; legs: readonly unknown[]; pickupChoice: string | null }[], tat: ReadonlySet<string>, nhap: boolean): boolean =>
  services.length > 0 && services.every((s) => s.legs.length === 0 && s.catalogCode !== null && tat.has(s.catalogCode) && !(nhap && s.pickupChoice === null));
