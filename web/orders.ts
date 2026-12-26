import { can, holdsPartner, seesAllOrders, seesOnlyAssignedOrders } from "../src/shared/permissions";
import { KHOANG_NHANH, LOC_TRONG, NGUOI_LAP_TOI_CU, NHAN_DON_TOI_LAP, NHAN_NGUOI_LAP_DA_CHON, boDieuKien, chipLocDon, chotLocDon, docLocDaNho, docLocDon, dsNguoiLapChon, khoangNhanh, kiemLocNhapKeToan, soDieuKienLoc, thamSoLocDon, type LocDonMan } from "../src/shared/loc-don";
import { STATUS_LABEL } from "../src/shared/order-status-label";
import { vnToday } from "../src/shared/vn-date";
import { moBangTruot } from "./bang-truot";
import { dongBanHangDanhSach } from "../src/shared/ban-hang-dong";
import { NO_HANDLER_TEXT, handlerText, hoiDuocNguoiPhuTrach, nguoiPhuTrachTuPhien } from "../src/shared/handler-view";
import { ApiError, api, type OrderSummary, type Api, type Staff } from "./api";
import { byId, h, replaceChildren } from "./dom";
import { moChonNhieuDon, type DonChon } from "./xoa-nhieu";
import { soDongCanTai, taoBoLamMoi } from "./lam-moi-logic";
import { dienTien, orderCard } from "./order-card";
import { datKhuonBang } from "./khung";
import { BANG_DON } from "../src/shared/bang-don";
import { goiSom } from "./goi-som";
import { initShell, showError } from "./shell";

const PAGE = 30;
// Khối bảng của khuôn Danh sách (khung gốc, ADR-0222): khuôn cột khai ở src/shared/bang-don.ts. Hàng tiêu đề cột viết sẵn trong public/orders.html
// (cùng tên vùng với ô của thẻ đơn ở web/order-card.ts; bài src/khung-web.test.ts so hai bên).
datKhuonBang(byId("don-khoi"), BANG_DON.vua, BANG_DON.rong);
const qInput = byId<HTMLInputElement>("q");
const locMo = byId<HTMLButtonElement>("loc-mo");
const locDem = byId("loc-dem");
const locChip = byId("loc-chip");
const listEl = byId("list");
const moreBtn = byId<HTMLButtonElement>("more");
const emptyEl = byId("empty");
const errorEl = byId("error");
const loadingEl = byId("loading");

let offset = 0;
let donDangHien: DonChon[] = []; // đúng các đơn đang vẽ trong danh sách — nguồn của «Chọn nhiều đơn»
let loadSeq = 0; // bỏ kết quả của lần tải cũ khi người dùng gõ tiếp
let moreLoading = false; // đang chạy "Tải thêm": làm mới theo tin đợi xong lượt này (nếu không, `loadSeq` của nó sẽ vứt kết quả của lượt "Tải thêm")
let refreshWaiting = false;
let lastLoadIsMore = false; // lần tải bắt đầu gần nhất là "Tải thêm" (nó là thứ có thể đã thay thế một lần làm mới đang bay)
const MAX_PAGE = 100; // `GET /api/orders` nhận limit tối đa 100

// ---- Bộ lọc nhiều điều kiện (góp ý T4 — chủ duyệt ảnh phác a, 30/9) -------------------------------------------------------------------------
// Nhớ bộ lọc lần trước TRÊN MÁY này (bộ nhớ trình duyệt; bị chặn / hỏng → không lọc). Luật đọc/kiểm/chip ở src/shared/loc-don.ts (cùng luật máy chủ).
const KHOA_NHO = "td.locDon.v1";
function docNho(): string | null {
  try {
    return localStorage.getItem(KHOA_NHO);
  } catch {
    return null;
  }
}
function ghiNho(l: LocDonMan): void {
  try {
    if (soDieuKienLoc(l) === 0) localStorage.removeItem(KHOA_NHO);
    else localStorage.setItem(KHOA_NHO, JSON.stringify(l));
  } catch {
    /* bộ nhớ bị chặn: chỉ không nhớ, vẫn lọc được */
  }
}
// ADR-0253: điểm đến KHÔNG lấy từ bộ lọc nhớ riêng ở trên — tệp phụ web/don-diem-den.ts (ngoài gói trang, vì trần dung lượng) dựng ô «Điểm đến» khi có từ hai điểm đến,
// đọc bộ nhớ CHUNG của mọi màn (web/diem-den-nho.ts), kiểm bằng danh sách, rồi báo trang bằng sự kiện `dd-loc` (chi tiết = mã, "" = mọi điểm đến).
let loc: LocDonMan = { ...docLocDaNho(docNho()), diemDen: null };
/** Đã nhận `dd-loc` ⇒ có từ hai điểm đến: dòng đơn mang nhãn điểm đến. */
let hienDD = false;
addEventListener("dd-loc", (e) => {
  hienDD = true;
  loc = { ...loc, diemDen: (e as CustomEvent<string>).detail || null };
  void load(true);
});
/** Mã tài khoản đang xem — cần cho "Đơn tôi lập" (và dấu "Đơn tôi lập" của bộ lọc nhớ từ bản cũ); có sau initShell(). */
let toiId = "";

/** Đường dẫn `GET /api/orders` theo bộ lọc/ô tìm đang hiện. */
function listUrl(base: number, limit: number): string {
  const params = new URLSearchParams({ limit: String(limit), offset: String(base) });
  if (qInput.value.trim()) params.set("q", qInput.value.trim());
  for (const [k, v] of thamSoLocDon(loc, toiId)) params.append(k, v);
  return `/api/orders?${params}`;
}

// Ô tìm kiếm trên thanh công việc (`web/shell.ts`) đưa người dùng về đây kèm `?q=…` (đặc tả Đợt D §47: dùng lại
// tham số `q` mà `GET /api/orders` đã hỗ trợ). ĐỔ VÀO Ô TÌM CỦA TRANG trước lần tải đầu, vì ba lý do: `load()` chỉ
// đọc `qInput.value` nên đây là chỗ duy nhất nối được; người dùng THẤY mình đang lọc theo gì; và sửa/xoá được ngay
// trên ô đó. Trước sửa này, gõ rồi Enter chỉ tải lại trang và hiện TOÀN BỘ danh sách (ô tìm là nút chết).
const qFromUrl = new URLSearchParams(location.search).get("q")?.trim();
if (qFromUrl) qInput.value = qFromUrl;
// Gọi sớm (web/goi-som.ts): lần tải đầu gửi NGAY, song song với /api/auth/me của initShell(). Chỉ lần `load()` ĐẦU TIÊN được dùng, và chỉ
// khi đường dẫn trùng; lần đầu đã bắt đầu thì bỏ hẳn — không để một lần tải sau (bộ lọc đổi rồi quay về mặc định) nhận nhầm bản chụp lúc mở trang
// (người kiểm độc lập 2026-09-27, phát hiện Important).
const urlDau = listUrl(0, PAGE);
// Bộ lọc "Đơn tôi lập" nhớ từ bản cũ cần mã người xem (chưa có lúc này) → bỏ gọi sớm, tải sau initShell().
let layDau: (() => Promise<Api.OrderListResponse>) | null = loc.nguoiLap === NGUOI_LAP_TOI_CU ? null : goiSom(() => api<Api.OrderListResponse>(urlDau));

/** Một thẻ đơn + chỗ ghi người phụ trách (điền sau khi `GET /api/dispatch/handlers` về). */
interface Row {
  id: string;
  el: HTMLElement;
  slot: HTMLElement;
  /** Dòng «Phụ trách: <tên>» (ADR-0142), điền sau khi `GET /api/dispatch/ban-hang` về. */
  bh: HTMLElement;
  tien: { tienSlot: HTMLElement; daTraSlot: HTMLElement; an0?: boolean };
}

function row(o: OrderSummary, index: number): Row {
  // Đợt E Phần A (bố cục sửa lại 2026-09-24): thẻ rút gọn 2 dòng + nút xổ xuống, dựng bằng thành phần dùng chung
  // web/order-card.ts (chỉ áp cho /orders ở đợt này — xem đặc tả 2026-09-23-dot-e-the-don-gon-va-bieu-tuong.md,
  // mục "Vòng sửa 2026-09-24"). `handlerSlot` thay cho `slot` cũ: vẫn cùng class `order-row-handler`/`is-pending`,
  // chỉ đổi CHỖ ĐỨNG (nay trong phần xổ xuống thay vì luôn hiện).
  // Các trường trùng tên của đơn đưa thẳng vào thẻ (kể cả `chiCanThu`: màn của hướng dẫn viên ở đơn theo luật sổ mới chỉ hiện số cần thu, web/don-can-thu.ts điền).
  const { el, handlerSlot, tien } = orderCard({ ...o, href: `/order?id=${o.id}`, ...o.trip, index, anTong: holdsPartner(staff) }); // ADR-0295 Đ-E5: tài khoản Đối tác không có dòng «Tổng» (giá bán) ở mọi đơn, kể cả nháp, chờ, huỷ // mã đơn là UUID: không có ký tự cần mã hoá
  // Tên điểm đến là ô con riêng (thẻ <i>, cho gói trang nhẹ): trong bảng thẳng cột nó xuống dòng dưới ngày giờ; dấu « · » do phần khung vẽ (lỗi đè chữ 11/12/2026).
  if (hienDD) el.querySelector(".order-row-when")?.append(h("i", null, o.diemDen.ten));
  const bh = h("div", { class: "order-row-handler is-pending" });
  handlerSlot.before(bh);
  // ADR-0271 Đ2: nút «Quét QR thanh toán» ngay trên hàng (máy chủ chỉ gửi cờ cho tài khoản Đối tác); khuôn nút ở orders.html vì gói trang này có trần dung lượng.
  if (o.xemPhieu) {
    const a = byId("mau-phieu").firstChild!.cloneNode(true) as HTMLAnchorElement;
    a.href += o.id;
    el.append(a);
  }
  return { id: o.id, el, slot: handlerSlot, bh, tien };
}

/** "Còn thu" / "Đã trả" của các thẻ vừa dựng: MỘT lời gọi billing cho cả trang (sổ tiền lượt 1 — ADR-0026 đ9). Lỗi → chỗ tiền giữ ẩn, danh sách vẫn dùng được. */
async function fillTien(rows: readonly Row[]): Promise<void> {
  if (rows.length === 0) return;
  let ra: Api.LedgerBalancesResponse;
  try {
    ra = await api<Api.LedgerBalancesResponse>("/api/ledger/balances", { method: "POST", body: { orderIds: rows.map((r) => r.id), banLe: seesOnlyAssignedOrders(await nhanVien) } }); // ADR-0295 Đ-C1: người chỉ xem đơn được giao không thấy số đối tác nợ ở thẻ, cột «Còn thu» — chỉ số khách còn phải trả
  } catch {
    return;
  }
  // ADR-0226: đơn đối tác của Kế toán thuần có số nợ (`noDoiTac`) thay cho số bán lẻ.
  for (const r of rows) {
    const n = ra.noDoiTac?.[r.id];
    const phieu = r.el.querySelector<HTMLElement>("[data-no]"); // chỉ hàng của tài khoản Đối tác có nút này
    // Chính đối tác đọc số họ còn nợ ⇒ cùng nhãn với trang đơn (ADR-0280 Đ1 mục 6, ADR-0289); chiều ngược giữ nhãn của máy chủ. Vai khác: in nguyên nhãn máy chủ.
    if (n && phieu && n.no >= 0) n.nhan = phieu.dataset.no!;
    dienTien(r.tien, ra.balances[r.id], n);
    // Chủ dự án 26/12/2026: đơn đối tác không còn nợ thì phiếu không có mã QR ⇒ nút trên hàng mang tên «Xem phiếu công nợ» (như ở trang đơn).
    if (n && n.no <= 0) phieu?.replaceChildren("Xem phiếu công nợ");
  }
}

/**
 * Người phụ trách của các thẻ vừa dựng: MỘT lời gọi cho cả trang (`GET /api/dispatch/handlers?orderIds=…`, ≤ 30 mã ở đây, máy chủ nhận ≤ 100). Ba trạng thái, không hai:
 * chưa biết (chỗ trống rồi ẩn) · `null` = chưa có người (chip) · có tên. Lời gọi lỗi hoặc thiếu khoá cho một đơn → ẩn dòng đó, danh sách đơn không bị ảnh hưởng.
 * Thẻ đã bị thay (người dùng gõ tìm kiếm mới trong lúc chờ) thì `slot.isConnected` là false → bỏ qua.
 * Hướng dẫn viên (chỉ thấy đơn mình phụ trách — ADR-0030 S23-4): mọi thẻ là đơn của chính họ → tên từ phiên (`nguoiPhuTrachTuPhien`), KHÔNG gọi route
 * trên (403 với họ, không mở cho họ — ruling Task 1.6; vòng sửa 1 sau kiểm độc lập lượt 1, phát hiện I-2: trước đây dòng này bị ẩn lặng lẽ).
 */
async function fillHandlers(rows: readonly Row[]): Promise<void> {
  if (rows.length === 0) return;
  const nv = await nhanVien;
  const tuPhien = nguoiPhuTrachTuPhien(nv);
  let handlers: Record<string, Api.HandlerDto | null> | null = null;
  if (tuPhien) handlers = Object.fromEntries(rows.map((r) => [r.id, tuPhien]));
  // Đối tác, Thực tập (lỗi báo 30/9, L2 — `hoiDuocNguoiPhuTrach`): route 403 chắc chắn → không gọi; dòng "HDV: …" ẩn như khi chưa biết.
  else if (!hoiDuocNguoiPhuTrach(nv)) handlers = null;
  else {
    try {
      handlers = (await api<Api.HandlersResponse>(`/api/dispatch/handlers?orderIds=${rows.map((r) => r.id).join(",")}`)).handlers;
    } catch {
      handlers = null; // danh sách vẫn dùng được; chỉ thiếu dòng người phụ trách
    }
  }
  for (const { id, slot } of rows) {
    if (!slot.isConnected) continue;
    slot.classList.remove("is-pending");
    const found = handlers?.[id];
    if (found === null) replaceChildren(slot, h("span", { class: "chip chip-warn" }, NO_HANDLER_TEXT));
    else if (found && typeof found.name === "string" && found.name.trim() !== "") replaceChildren(slot, handlerText(found.name));
    else slot.hidden = true; // chưa biết (lỗi, hoặc phản hồi thiếu/sai dạng)
  }
}

/** Dòng người phụ trách (Bán hàng) của các thẻ vừa dựng: MỘT lời gọi cho cả trang, không chờ; lỗi → ẩn dòng. Gọn cố ý: gói trang Đơn hàng có trần dung lượng. */
async function fillBanHang(rows: readonly Row[]): Promise<void> {
  if (rows.length === 0) return;
  let ra: Api.BanHangCuaDonResponse | undefined;
  try {
    ra = await api<Api.BanHangCuaDonResponse>(`/api/dispatch/ban-hang?orderIds=${rows.map((r) => r.id).join(",")}`);
  } catch {
    /* ẩn dòng */
  }
  for (const { id, bh } of rows) {
    bh.classList.remove("is-pending");
    const d = ra?.[id];
    if (d) bh.textContent = dongBanHangDanhSach(d);
    else bh.hidden = true;
  }
}

/**
 * `refresh` = làm mới theo tin của Bảng tin (Task 9): giữ bộ lọc/ô tìm (đọc lại từ `qInput`/`statusSel`), KHÔNG hiện khung "đang tải", lỗi mạng thì
 * giữ danh sách cũ và không hiện lỗi, giữ vị trí cuộn, và xin `limit` = số dòng đang xem (sau "Tải thêm", tối đa 100) để không mất dòng đang xem.
 */
async function load(reset: boolean, refresh = false): Promise<void> {
  const seq = ++loadSeq;
  // KHÔNG đụng `offset` của module cho tới khi phản hồi được áp: lần tải lỗi/bị bỏ mà đã đặt lại `offset = 0` thì danh sách cũ vẫn trên màn hình
  // còn "Tải thêm" xin lại từ 0 → trùng dòng. Yêu cầu dùng `base` cục bộ; `offset` chỉ gán lúc render.
  const base = reset ? 0 : offset;
  lastLoadIsMore = !reset;
  if (reset) refreshWaiting = false; // tải mới hoàn toàn (lọc/tìm/làm mới) đã đọc dữ liệu mới nhất: không còn làm mới nào bị bỏ chờ
  const limit = refresh ? soDongCanTai(listEl.children.length, PAGE, MAX_PAGE) : PAGE;
  if (!refresh) showError(errorEl, null);
  if (reset && !refresh) loadingEl.hidden = false;
  const url = listUrl(base, limit);
  const som = layDau;
  layDau = null;
  try {
    const { orders, hasMore } = await (som && url === urlDau ? som() : api<Api.OrderListResponse>(url));
    if (seq !== loadSeq) {
      // Làm mới bị "Tải thêm" (bấm trong lúc chờ) thay thế: xếp lại để chạy lại, không để mất tin — sau khi "Tải thêm" xong (nếu còn chạy), hoặc ngay (nếu đã xong).
      if (refresh && lastLoadIsMore) {
        if (moreLoading) refreshWaiting = true;
        else void lamMoi.yeuCau();
      }
      return;
    }
    loadingEl.hidden = true;
    const rows = orders.map((o, i) => row(o, base + i + 1)); // số thứ tự nối tiếp khi "Tải thêm"; tìm/lọc mới đánh lại từ 1
    const scrollY = window.scrollY; // đọc LÚC dựng (không lúc bắt đầu tải): người dùng có thể đã cuộn trong lúc chờ
    const moi = orders.map((o) => ({ id: o.id, maDon: o.orderCode, moTa: `${o.customerName} · ${STATUS_LABEL[o.status]}`, ten: o.customerName }));
    donDangHien = reset ? moi : [...donDangHien.filter((d) => !moi.some((m) => m.id === d.id)), ...moi]; // «Tải thêm» lệch trang không nhân đôi đơn
    if (reset) replaceChildren(listEl, ...rows.map((r) => r.el));
    else listEl.append(...rows.map((r) => r.el));
    if (refresh) window.scrollTo(0, scrollY);
    offset = base + orders.length;
    moreBtn.hidden = !hasMore;
    emptyEl.hidden = offset > 0;
    void fillHandlers(rows); // không chờ: danh sách hiện ngay, người phụ trách điền vào khi về
    void fillBanHang(rows);
    void fillTien(rows); // như trên: tiền của billing điền vào khi về
  } catch (err) {
    // Làm mới lặng lẽ giữ danh sách cũ — trừ khi khung "đang tải" của lần tải ĐẦU (bị làm mới này thay thế) còn hiện: lúc đó phải báo lỗi, không để trang kẹt.
    if (seq === loadSeq && (!refresh || !loadingEl.hidden)) {
      loadingEl.hidden = true;
      showError(errorEl, err instanceof ApiError ? err.message : "Không tải được danh sách.");
    }
  }
}

/** Làm mới theo tin: MỘT lần tải mỗi lúc (bộ gộp), và không chen vào lượt "Tải thêm" đang chạy. */
const lamMoi = taoBoLamMoi(async () => {
  if (moreLoading) {
    refreshWaiting = true;
    return;
  }
  await load(true, true);
});

async function loadMore(): Promise<void> {
  moreLoading = true;
  try {
    await load(false);
  } finally {
    moreLoading = false;
    if (refreshWaiting) {
      refreshWaiting = false;
      void lamMoi.yeuCau();
    }
  }
}

let timer: number | undefined;
qInput.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => void load(true), 300);
});
locMo.addEventListener("click", () => moBoLoc());
moreBtn.addEventListener("click", () => void loadMore());
// Bảng tin (ADR-0022, TD-3): đơn đổi ở nơi khác / vừa nối lại → tải lại danh sách. Đăng ký MỘT lần ở đây (đầu trang), không trong hàm dựng lại.
window.addEventListener("don-thay-doi", () => void lamMoi.yeuCau());
window.addEventListener("can-tai-lai", () => void lamMoi.yeuCau());

/** Danh mục cho ô "Dịch vụ": người xem mọi đơn đọc `/api/catalog` (văn phòng); người lập đơn còn lại `/api/catalog/for-order`; Hướng dẫn viên
 *  (không đọc danh mục giá — ADR-0019 điều 3) → null: ẩn ô dịch vụ, KHÔNG gọi route sẽ 403. Tải một lần, khi cần. */
let danhMuc: Promise<{ code: string; name: string }[] | null> | null = null;
const tenDv = new Map<string, string>();
function layDanhMuc(who: Staff): Promise<{ code: string; name: string }[] | null> {
  danhMuc ??= (async () => {
    const url = seesAllOrders(who) ? "/api/catalog" : can(who, "order.create") ? "/api/catalog/for-order?diemDen=tat-ca" : null; // ADR-0253: tên dịch vụ của MỌI điểm đến (chỉ cho chip)
    if (!url) return null;
    try {
      const ds = (await api<Api.CatalogPublicResponse>(url)).items.map((x) => ({ code: x.code, name: x.name }));
      for (const x of ds) tenDv.set(x.code, x.name);
      return ds;
    } catch {
      return null;
    }
  })();
  return danhMuc;
}

/** ADR-0067: những người đã lập đơn (ô "Người lập" — chỉ người xem mọi đơn). Tải MỘT lần: khi mở bảng lọc, hoặc lúc mở trang nếu bộ lọc đã nhớ chọn
 *  một người khác (tên cho chip). Lỗi → null (ô vẫn còn "Mọi người" / "Đơn tôi lập"); lần mở bảng sau thử lại. */
let dsNguoiLap: Promise<Api.NguoiLapDto[] | null> | null = null;
const tenNguoi = new Map<string, string>();
function layNguoiLap(): Promise<Api.NguoiLapDto[] | null> {
  dsNguoiLap ??= (async () => {
    try {
      const ds = (await api<Api.NguoiLapResponse>("/api/orders/nguoi-lap")).nguoiLap;
      for (const x of ds) tenNguoi.set(x.id, x.ten);
      return ds;
    } catch {
      dsNguoiLap = null;
      return null;
    }
  })();
  return dsNguoiLap;
}
const NGUOI_TOI_DA = 50; // số dòng người lập hiện một lúc — hơn thì gõ tên để tìm (tài khoản Đối tác có thể nhiều)

function apDungLoc(moi: LocDonMan): void {
  loc = { ...moi, diemDen: loc.diemDen }; // ADR-0253: điểm đến lọc bằng ô riêng cạnh nút «Lọc» — «Xoá lọc» không bỏ
  ghiNho(loc);
  veChip();
  void load(true);
}

/** Chip "đang lọc" + "Xoá lọc" ở đầu danh sách; số điều kiện trên nút "Lọc". */
function veChip(): void {
  const chip = chipLocDon(loc, tenDv, { toiId, ten: tenNguoi }, vnToday(new Date()));
  locDem.textContent = String(chip.length);
  locDem.hidden = chip.length === 0;
  locMo.setAttribute("aria-label", chip.length ? `Lọc đơn — đang lọc ${chip.length} điều kiện` : "Lọc đơn");
  locChip.hidden = chip.length === 0;
  replaceChildren(
    locChip,
    ...chip.map((c) =>
      h("span", { class: "loc-chip-muc", "data-khoa": c.khoa }, c.nhan,
        h("button", { type: "button", class: "loc-chip-bo", "aria-label": `Bỏ lọc ${c.nhan}`, onclick: () => apDungLoc(boDieuKien(loc, c.khoa)) }, "×"))),
    chip.length ? h("button", { type: "button", class: "nut", "data-cap": "loi", onclick: () => apDungLoc(LOC_TRONG) }, "Xoá lọc") : null,
  );
}

/** Nút bật/tắt (aria-pressed) dùng chung cho chọn nhanh ngày và trạng thái. */
function nutBat(nhan: string, bat: boolean, onBam: (b: HTMLButtonElement) => void, data: Record<string, string> = {}): HTMLButtonElement {
  const b = h("button", { type: "button", class: "loc-nut", "aria-pressed": String(bat), ...data }, nhan) as HTMLButtonElement;
  b.addEventListener("click", () => onBam(b));
  return b;
}

/** Bảng trượt "Lọc đơn" (điện thoại: từ đáy; máy tính: hộp giữa màn — khuôn chung `moBangTruot`). Chọn nhiều điều kiện rồi "Áp dụng". */
function moBoLoc(): void {
  const who = staffDaCo;
  if (!who) return;
  let nhap: LocDonMan = { ...loc, dichVu: [...loc.dichVu], trangThai: [...loc.trangThai] };
  const homNay = vnToday(new Date());
  const loi = h("div", { class: "truong-loi", role: "alert", hidden: true });

  // Ngày đi: bốn nút chọn nhanh + hai ô ngày.
  const tu = h("input", { type: "date", id: "loc-tu", value: nhap.tu ?? "" }) as HTMLInputElement;
  const den = h("input", { type: "date", id: "loc-den", value: nhap.den ?? "" }) as HTMLInputElement;
  const danhDauNhanh = (): void => {
    for (const [i, k] of KHOANG_NHANH.entries()) {
      const r = khoangNhanh(k.khoa, homNay);
      nhanh[i]!.setAttribute("aria-pressed", String(tu.value === r.tu && den.value === r.den));
    }
  };
  const nhanh = KHOANG_NHANH.map((k) =>
    nutBat(k.nhan, false, () => {
      const r = khoangNhanh(k.khoa, homNay);
      tu.value = r.tu;
      den.value = r.den;
      danhDauNhanh();
    }, { "data-nhanh": k.khoa }));
  tu.addEventListener("change", danhDauNhanh);
  den.addEventListener("change", danhDauNhanh);
  danhDauNhanh();

  // Trạng thái: ba nút bật/tắt.
  const trangThai = (["draft", "confirmed", "cancelled"] as const).map((t) =>
    nutBat(STATUS_LABEL[t], nhap.trangThai.includes(t), (b) => {
      nhap.trangThai = nhap.trangThai.includes(t) ? nhap.trangThai.filter((x) => x !== t) : [...nhap.trangThai, t];
      b.setAttribute("aria-pressed", String(nhap.trangThai.includes(t)));
    }, { "data-trang-thai": t }));

  // Góp ý YC-0013 (24/10): ô «Dịch vụ» gỡ khỏi bảng lọc theo lời người dùng («bỏ lọc dịch vụ», chủ chốt kế hoạch). Bộ lọc dịch vụ đã nhớ từ bản trước vẫn
  // áp và hiện chip có nút × để bỏ; máy chủ vẫn nhận tham số `dichVu` (giữ cho bản web cũ trong bộ nhớ đệm).

  // «Người phụ trách» (YC-0013): chỉ người xem mọi đơn — cùng nghĩa ô «Chưa phụ trách» của Trang chủ (máy chủ 403 với người khác).
  const phuTrach = seesAllOrders(who)
    ? h("label", { class: "check", "data-nhom": "phuTrach" },
        h("input", { type: "checkbox", class: "o-tick", checked: nhap.phuTrach === "chua", onchange: (e: Event) => {
          nhap.phuTrach = (e.target as HTMLInputElement).checked ? "chua" : null;
        } }),
        "Chỉ đơn chưa có Hướng dẫn viên")
    : null;

  // ADR-0060: "Nhập phần mềm kế toán" — chỉ người có ô xem dấu không ngữ cảnh (máy chủ 403 với người khác); bắt buộc kèm khoảng ngày (≤ 92 ngày).
  const nhapKt = can(who, "accounting.entry.view")
    ? h("select", { id: "loc-nhap-kt", onchange: (e: Event) => {
        const v = (e.target as HTMLSelectElement).value;
        nhap.nhapKeToan = v === "da" || v === "chua" ? v : null;
      } },
        h("option", { value: "", selected: nhap.nhapKeToan === null }, "Tất cả"),
        h("option", { value: "chua", selected: nhap.nhapKeToan === "chua" }, "Chưa nhập"),
        h("option", { value: "da", selected: nhap.nhapKeToan === "da" }, "Đã nhập"))
    : null;

  // Người lập (ADR-0067, chủ duyệt 30/9): chỉ người xem mọi đơn. "Mọi người" / "Đơn tôi lập" (lối tắt = chính mình) ở đầu, rồi ô gõ tìm + danh sách
  // những người đã lập đơn (bỏ chính mình; kể cả người đã nghỉ và Đối tác — không nhãn). Người đang chọn luôn hiện để bỏ chọn được.
  let nguoiNhom: HTMLElement | null = null;
  if (seesAllOrders(who)) {
    const ngTim = h("input", { type: "search", id: "loc-nguoi-tim", placeholder: "Tìm người lập…", autocomplete: "off", "aria-label": "Tìm người lập" }) as HTMLInputElement;
    const ngDau = h("div", { class: "loc-nguoi-dau" });
    const ngDs = h("div", { class: "loc-dv-ds", "data-ds": "nguoiLap" }, h("p", { class: "muted" }, "Đang tải danh sách người lập…"));
    let dsNg: Api.NguoiLapDto[] | null | undefined; // undefined = đang tải; null = lỗi
    const chon = (id: string | null, nhan: string): HTMLElement => {
      const o = h("input", { type: "radio", name: "loc-nguoi", checked: nhap.nguoiLap === id, "data-nguoi": id ?? "" }) as HTMLInputElement;
      o.addEventListener("change", () => {
        if (o.checked) nhap.nguoiLap = id;
      });
      return h("label", { class: "loc-dv" }, o, h("span", null, nhan));
    };
    const veNg = (): void => {
      replaceChildren(ngDau, chon(null, "Mọi người"), chon(toiId, NHAN_DON_TOI_LAP));
      if (dsNg === undefined) return;
      if (dsNg === null) {
        replaceChildren(ngDs, h("p", { class: "muted" }, "Chưa tải được danh sách người lập."));
        return;
      }
      const khop = dsNguoiLapChon(dsNg, toiId, ngTim.value, vnToday(new Date()));
      const daChon = nhap.nguoiLap !== null && nhap.nguoiLap !== toiId && !khop.slice(0, NGUOI_TOI_DA).some((x) => x.id === nhap.nguoiLap)
        ? [chon(nhap.nguoiLap, tenNguoi.get(nhap.nguoiLap) ?? NHAN_NGUOI_LAP_DA_CHON)]
        : [];
      const dong = khop.slice(0, NGUOI_TOI_DA).map((x) => chon(x.id, x.nhan));
      replaceChildren(
        ngDs,
        ...daChon,
        ...dong,
        ...(dong.length === 0 ? [h("p", { class: "muted" }, "Không có người lập khớp.")] : []),
        ...(khop.length > NGUOI_TOI_DA ? [h("p", { class: "muted" }, `Còn ${khop.length - NGUOI_TOI_DA} người — gõ tên để tìm.`)] : []),
      );
    };
    ngTim.addEventListener("input", veNg);
    veNg();
    void layNguoiLap().then((r) => {
      dsNg = r;
      veNg();
    });
    nguoiNhom = h("fieldset", { class: "loc-nhom", "data-nhom": "nguoiLap" }, h("legend", null, "Người lập"), ngDau, ngTim, ngDs);
  }

  const huy = h("button", { type: "button", class: "nut" }, "Huỷ");
  const apDung = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "ap-dung-loc" }, "Áp dụng");
  const xoa = h("button", { type: "button", class: "nut", "data-cap": "loi", "data-action": "xoa-loc" }, "Xoá lọc");
  const bang = moBangTruot({
    title: "Lọc đơn",
    body: [
      h("fieldset", { class: "loc-nhom", "data-nhom": "ngay" }, h("legend", null, "Ngày đi"), h("div", { class: "loc-nut-hang" }, ...nhanh),
        h("div", { class: "loc-ngay" }, h("label", null, "Từ ngày", tu), h("label", null, "Đến ngày", den))),
      h("fieldset", { class: "loc-nhom", "data-nhom": "trangThai" }, h("legend", null, "Trạng thái"), h("div", { class: "loc-nut-hang" }, ...trangThai)),
      nguoiNhom,
      phuTrach ? h("fieldset", { class: "loc-nhom" }, h("legend", null, "Người phụ trách"), phuTrach) : null,
      nhapKt ? h("label", { class: "loc-nhom" }, "Nhập phần mềm kế toán (cần Từ ngày – Đến ngày)", nhapKt) : null,
      loi,
    ],
    foot: [xoa, huy, apDung],
    footClass: "loc-foot",
    opener: locMo,
  });
  if (!bang) return;
  huy.addEventListener("click", () => bang.close());
  xoa.addEventListener("click", () => {
    bang.close();
    apDungLoc(LOC_TRONG);
  });
  apDung.addEventListener("click", () => {
    nhap = { ...nhap, tu: tu.value || null, den: den.value || null };
    const kiem = docLocDon(new URLSearchParams(thamSoLocDon(nhap, toiId || "x")));
    const kiemKt = kiemLocNhapKeToan(nhap);
    if (!kiem.ok || kiemKt !== null) {
      replaceChildren(loi, !kiem.ok ? kiem.message : kiemKt!);
      loi.hidden = false;
      return;
    }
    bang.close();
    apDungLoc(nhap);
  });
}

// Nút "+ Đơn mới" mặc định ẩn trong HTML tĩnh, chỉ hiện cho người được lập đơn (bản đồ quyền ADR-0007 — không chép ma trận ở đây):
// tài khoản chỉ-ACCOUNTING bấm vào sẽ bị máy chủ từ chối 403 sau khi đã điền cả form.
// Tra cứu chịu được phần tử VẮNG (như setBarTitle ở shell.ts): nếu một bản HTML cũ còn nằm trong cache mà JS đã mới thì thiếu nút
// vẫn phải để trang đơn hàng chạy bình thường — mặc định ẩn nên không có nút cũng là phía an toàn.
// `nhanVien` gọi `initShell()` TRƯỚC lần `await` đầu tiên của trang, nên mọi hàm gọi lại (ô tìm, bộ lọc, Bảng tin — chỉ chạy được sau khi trang nhường luồng)
// đọc được nó; `fillHandlers` chờ nó để biết người đang xem có phải hướng dẫn viên không.
let staffDaCo: Staff | null = null;
const nhanVien = initShell();
const staff = await nhanVien;
staffDaCo = staff;
const newOrderBtn = document.getElementById("new-order");
if (newOrderBtn) newOrderBtn.hidden = !can(staff, "order.create");
toiId = staff.id;
// Xoá nhiều đơn (đặc tả 2026-12-05): nút chỉ dựng cho người giữ ô `data.trash.bulk`; máy chủ kiểm lại ở từng đơn.
if (can(staff, "data.trash.bulk")) {
  const nut = h("button", { type: "button", class: "nut", "data-cap": "loi", "data-action": "chon-nhieu" }, "Chọn nhiều đơn");
  nut.addEventListener("click", () => moChonNhieuDon(donDangHien, nut, () => void load(true)));
  locMo.after(nut);
}
// ADR-0067: dấu "Đơn tôi lập" nhớ từ bản cũ → mã chính mình (ghi lại dạng mới); bộ lọc nhớ của tài khoản khác trên cùng máy: ô người lập chỉ cho người xem mọi đơn.
{
  const chot = chotLocDon(loc, staff.id, seesAllOrders(staff));
  if (loc.nguoiLap === NGUOI_LAP_TOI_CU && chot.nguoiLap === staff.id) ghiNho(chot);
  loc = chot;
}
if (loc.nguoiLap !== null && loc.nguoiLap !== staff.id) void layNguoiLap().then(() => veChip()); // tên người lập cho chip của bộ lọc đã nhớ
if (loc.nhapKeToan && !can(staff, "accounting.entry.view")) loc = { ...loc, nhapKeToan: null }; // ADR-0060: bộ lọc nhớ của tài khoản khác — máy chủ sẽ 403
veChip();
if (loc.dichVu.length) void layDanhMuc(staff).then(() => veChip()); // tên dịch vụ cho chip của bộ lọc đã nhớ


await load(true);
