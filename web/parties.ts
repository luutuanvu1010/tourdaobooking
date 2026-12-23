// Trang Danh bạ (/parties; mỗi mục là một "hồ sơ"): tìm/lọc, tạo (cảnh báo trùng SĐT — ADR-0001 mục 8), xem/sửa, liên hệ, "Công việc tại đâu" (vai trò theo nơi) và
// "Người liên hệ, tài xế" (quan hệ: người liên hệ; "Tài xế của" — người → nhà xe đối tác, ADR-0048 D1).
// Vai trò và quan hệ chỉ quản trị viên sửa (ADR-0007); hồ sơ khách/đại lý: mọi nhân sự văn phòng; hồ sơ có tài khoản: chỉ quản trị viên cấp trên (ADR-0013, máy chủ tính `editable`);
// hồ sơ công ty chủ: chỉ người giữ ô company.legal.write (ADR-0024 6.4 — máy chủ tính `editable`). Lựa chọn "Công ty chủ" (= đổi công ty chủ, chủ dự án 2026-09-28)
// chỉ hiện với người giữ ô đó, trên hồ sơ tổ chức, kèm câu xác nhận. Giao diện chỉ ẩn/hiện, máy chủ luôn kiểm lại.
import { loiXoaCoChiDan } from "./chi-dan-xoa";
import { capTheoChu, type CapNut } from "../src/shared/cap-nut";
import { OWNER_COMPANY_ROLE } from "../src/shared/cong-ty-chu";
import { chipHan, lichSuCua, ngayVN, tenGiayTo, xepTheoHan } from "../src/shared/giay-to-hien-thi";
import { NHAN_LY_DO_KHOP, chuanHoaTen } from "../src/shared/ho-so-trung";
import { cauXemTruocSua, chiaLanGan, coQuyenSua, nhanSapAp, nutSua } from "../src/shared/hoa-hong-hien-thi";
import { nhanLoaiLienHe } from "../src/shared/lien-he";
import { can, holdsPartner } from "../src/shared/permissions";
import { vaiMoChoHoSoKhongTaiKhoan } from "../src/shared/roles";
import { docLyDoSua } from "../src/shared/so-dai-ly-nhap";
import { laLienKetToChuc } from "../src/shared/to-chuc";
import { GIOI_TINH, GIOI_TINH_NHAN } from "../src/shared/xung-ho";
import { ApiError, api, type Api, type Staff } from "./api";
import { byId, h, replaceChildren, type Child } from "./dom";
import { hoiXacNhan } from "./bang-truot";
import { chipEl, loiCua, moFormGiayTo, moXacNhanXemSo, taoBoCheSo, type GiayToDong } from "./giay-to-ui";
import { khoiLichSuGan } from "./hoa-hong-lich-su";
import { icon } from "./icons";
import { khoi, luoi, thanhNut, truong } from "./khung";
import { dungKhoiPhieuXoa } from "./phieu-xoa";
import { dungKhoiToChucVanPhong } from "./to-chuc-van-phong";
import { dauXacMinh } from "./dau-xac-minh";
import { CAU_KHOI_PHUC_QUA_TAI_KHOAN, HAU_QUA_KHOI_PHUC_HO_SO, cachKhoiPhucHoSo, cachXoaHoSo } from "../src/shared/du-lieu-da-xoa-hien-thi";
import { TRANG } from "../src/shared/muc-giao-dien";
import { CAU_HOI_XOA } from "../src/shared/thung-rac";
import { hopCoLyDo } from "./hop-ly-do";
import { hopXoaCauHinh } from "./xoa-cau-hinh";
import { quyenXoaGiayToNguoi } from "../src/shared/quyen-xoa";
import { hienBaoNgan } from "./toast";
import { initShell, showError } from "./shell";
import { CHINH_SACH_DAY_DU, anPhanTu, taiChinhSach, type ChinhSachUi } from "./chinh-sach-giao-dien";

const errorEl = byId("error");
const listEl = byId("list");
const listCardsEl = byId("list-cards");
const detailEl = byId("detail");
const createEl = byId("create");
const mergeEl = byId("merge");
const dupsEl = byId("dups");
const PAGE = 30;

let me: Staff;
let admin = false;
let meta: Api.PartyMetaResponse = { roleTypes: [], relationshipTypes: [] };
let locations: Api.LocationDto[] = [];
let offset = 0;
let openId: string | null = null;

/** Bộ che số của mục "Giấy tờ" (ADR-0040 D2, bản vẽ 04): một dòng hiện đủ một lúc, tự che sau token --t-reveal / "Che lại" / rời trang / đóng hồ sơ. */
const boCheSo = taoBoCheSo(detailEl);
let metaGiayTo: Promise<Api.PersonDocumentMetaResponse> | null = null;
const moLichSuGiayTo = new Set<string>();

const STALE_NOTICE = "Hồ sơ vừa được người khác thay đổi nên bản đang xem đã cũ. Đã nạp bản mới — hãy kiểm tra rồi Lưu lại nếu vẫn cần.";
/** Câu xác nhận trước khi đổi công ty chủ (ADR-0024 6.2: trang đăng nhập và biên nhận đọc hồ sơ công ty chủ). Không nói "Toàn quyền" (vai ẩn). */
const XAC_NHAN_DOI_CONG_TY_CHU =
  "Đặt hồ sơ này làm công ty chủ? Trang đăng nhập và biên nhận sẽ dùng thông tin của hồ sơ này từ hôm nay (tên, mã số thuế, địa chỉ, liên hệ ghi chú “Hotline”, email). Công ty chủ hiện tại sẽ thôi giữ công việc này. Sau khi đổi, kiểm lại mục “Tài khoản nhận tiền” của hồ sơ mới — chưa cài thì mã QR thanh toán báo lỗi.";
/** Hiện lỗi của trang VÀ đưa vào tầm nhìn: người dùng thường đang cuộn xuống tận mục «Công việc tại đâu»; `center` để thanh trên dính không che. */
function hienLoi(message: string): void {
  showError(errorEl, message);
  errorEl.scrollIntoView({ block: "center" });
}
const fail = (err: unknown) => hienLoi(err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

/**
 * Chạy một thao tác. Thao tác GHI truyền `btn`: nút bị khoá từ lúc bấm đến khi xong cả phần nạp lại (bấm đúp không tạo trùng), mở lại ở `finally`.
 * `onStale` (chỉ cho PUT có khoá lạc quan): gặp 409 `stale` thì nạp lại dữ liệu rồi hiện thông báo. Thông báo phải đặt SAU khi nạp xong vì act() xoá lỗi ở đầu mỗi lần gọi.
 */
async function act<T>(fn: () => Promise<T>, btn?: HTMLButtonElement | null, onStale?: () => Promise<void>): Promise<T | undefined> {
  if (btn?.disabled) return undefined;
  showError(errorEl, null);
  if (btn) btn.disabled = true;
  try {
    return await fn();
  } catch (err) {
    if (onStale && err instanceof ApiError && err.code === "stale") {
      await onStale();
      if (errorEl.hidden) hienLoi(STALE_NOTICE); // nạp lại thất bại thì giữ lỗi của lần nạp
    } else fail(err);
    return undefined;
  } finally {
    if (btn) btn.disabled = false;
  }
}

const KIND_LABEL = { PERSON: "Cá nhân", ORGANIZATION: "Tổ chức" } as const;
/** Nút của bộ thành phần chung (`.nut[data-cap]`, ADR-0234); `onclick` nhận chính nút để truyền cho act() khoá lúc gửi.
 *  Cấp nút mặc định theo bảng động từ → cấp nút (src/shared/cap-nut.ts); động từ ngoài bảng thì lối chữ, trừ khi truyền cấp.
 *  Trần «một nút nền đặc trong vùng nội dung» (ADR-0234 Đ5b): hồ sơ đang xem chỉ «Lưu thông tin» (và khung Hồ sơ mới chỉ «Tạo hồ sơ») là nút đặc; nút «Thêm…», «Lưu»
 *  của các mục con truyền cấp «phu» — lệch bảng động từ có chủ ý, chờ chủ quyết có đưa biểu mẫu thêm vào bảng trượt như khuôn Thiết lập hay không. */
const button = (label: string, onclick: (b: HTMLButtonElement) => void, cap: CapNut = capTheoChu(label) ?? "loi"): HTMLButtonElement => {
  const b = h("button", { type: "button", class: "nut", "data-cap": cap }, label);
  b.addEventListener("click", () => onclick(b));
  return b;
};
/** ADR-0194 đợt 1: cột phụ «Công việc hôm nay» Toàn quyền có thể ẩn — chỉ hiển thị; lỗi tải = mặc định đầy đủ. Tải TRƯỚC lần vẽ đầu. */
let chinhSach: ChinhSachUi = CHINH_SACH_DAY_DU;
const anCot = (truong: string): boolean => chinhSach.an("quan-ly-doi-tac", truong);
/** Trường của khung (nhãn trên ô, nối bằng for). Ô chưa có id thì được cấp một id riêng của trang. `cot`: số cột trên lưới 12 (null = kín hàng). */
let soO = 0;
const field = (label: string, o: HTMLElement, cot: 3 | 4 | 6 | 8 | null = 4): HTMLElement => {
  if (!o.id) o.id = `ds-o-${++soO}`;
  return truong(label, o, { cot: cot ?? undefined });
};
const input = (value = "", extra: Record<string, unknown> = {}) => h("input", { type: "text", class: "o", value, ...extra });
/** Ô chọn; mặc định chọn MỤC ĐẦU (gán value = "" khi không có mục rỗng sẽ không chọn gì và select.value trả ""). */
const select = (options: { value: string; label: string }[], selected = options[0]?.value ?? "") => {
  const s = h("select", { class: "o" }, ...options.map((o) => h("option", { value: o.value }, o.label)));
  s.value = selected;
  return s;
};
/** ADR-0084 Đ1: ô "Giới tính" của hồ sơ người — trống (chưa ghi) / Nam / Nữ. Gửi "" khi trống (máy chủ hiểu là xoá). */
const oGioiTinh = (hienTai: string | null = null) =>
  select([{ value: "", label: "(để trống)" }, ...GIOI_TINH.map((g) => ({ value: g, label: GIOI_TINH_NHAN[g] }))], hienTai ?? "");
const period = (from: string, to: string | null) => (to ? `${from} → ${to}` : `từ ${from}`);
const checkbox = (checked: boolean) => h("input", { type: "checkbox", class: "o-tick", checked });
/** Thẻ nhỏ cạnh tên (Ngưng, chính, có tài khoản…). */
const the = (chu: string, loai: "muted" | "unit" | "warn" = "muted") => h("span", { class: `chip chip-${loai}` }, chu);
/** Thuộc tính của dòng đã ngưng / hết hiệu lực (khung làm mờ dòng mang data-ngung). */
const ngung = (tat: boolean) => ({ "data-ngung": tat ? "" : undefined });
/** Một dòng của danh sách dòng: chữ chính, chữ phụ, rồi nút ở cuối dòng. */
const dong = (thuoc: Record<string, unknown>, chinh: Child[], phu: string, ...cuoi: Child[]): HTMLElement =>
  h("div", { ...thuoc, class: "dong" }, h("span", { class: "dong-chu" }, h("strong", null, ...chinh), phu ? h("span", { class: "muted" }, phu) : null), ...cuoi);
/** Dựng vỏ khối (web/khung.ts) VÀO một phần tử có sẵn của trang (giữ id và tham chiếu). */
function doKhoi(el: HTMLElement, o: Parameters<typeof khoi>[0], ...than: Child[]): void {
  replaceChildren(el, ...Array.from(khoi(o, ...than).childNodes));
}
const roleLabel = (code: string) => meta.roleTypes.find((t) => t.code === code)?.name ?? code;
/** Vai quyết định quyền đăng nhập (nội bộ/bên ngoài, ADR-0018): chỉ gán/gỡ ở màn Quản lý tài khoản. */
const isAccountRole = (code: string): boolean => {
  const g = meta.roleTypes.find((t) => t.code === code)?.group;
  return g === "INTERNAL" || g === "EXTERNAL";
};

// ---- Danh sách + tìm kiếm -----------------------------------------------------------------------------------------
function queryString(extra: Record<string, string>): string {
  const p = new URLSearchParams({ limit: String(PAGE), ...extra });
  for (const [k, id] of [["q", "q"], ["kind", "kind"], ["role", "role"], ["location", "location"]] as const) {
    const v = byId<HTMLInputElement | HTMLSelectElement>(id).value.trim();
    if (v) p.set(k, v);
  }
  if (byId<HTMLInputElement>("inactive").checked) p.set("includeInactive", "1");
  return p.toString();
}

/** Dòng của danh sách (khối hẹp hơn 800): liên kết tới hồ sơ, bấm thì mở hồ sơ ngay trên trang như dòng bảng. */
function card(p: Api.PartyListItemDto): HTMLElement {
  const el = h(
    "a",
    { class: "dong", href: `/parties?id=${encodeURIComponent(p.id)}`, ...ngung(!p.active) },
    h(
      "span",
      { class: "dong-chu" },
      h("strong", null, p.displayName, dauXacMinh(p.dauXacMinh), !p.active && the("Ngưng")),
      h("span", { class: "muted" }, p.primaryPhone ?? "—", ...(anCot("roleCodes") ? [] : [" · ", p.roleCodes.map(roleLabel).join(", ") || "—"])),
      h("span", { class: "muted" }, KIND_LABEL[p.kind]),
    ),
    icon("next", 20),
  );
  el.addEventListener("click", (e) => { e.preventDefault(); void openDetail(p.id); });
  return el;
}

async function search(reset = true): Promise<void> {
  if (reset) offset = 0;
  const r = await act(() => api<Api.PartyListResponse>(`/api/parties?${queryString({ offset: String(offset) })}`));
  if (!r) return;
  const rows = r.parties.map((p) => {
    const tr = h("tr", { ...ngung(!p.active), style: "cursor:pointer" }, h("td", null, p.displayName, dauXacMinh(p.dauXacMinh), !p.active && the("Ngưng")), h("td", null, KIND_LABEL[p.kind]), h("td", null, p.primaryPhone ?? ""), h("td", { hidden: anCot("roleCodes") }, p.roleCodes.map(roleLabel).join(", ")));
    tr.addEventListener("click", () => void openDetail(p.id));
    return tr;
  });
  if (reset) {
    replaceChildren(listEl, ...rows);
    replaceChildren(listCardsEl, ...r.parties.map(card));
  } else {
    listEl.append(...rows);
    listCardsEl.append(...r.parties.map(card));
  }
  byId("empty").hidden = listEl.children.length > 0;
  byId("more").hidden = !r.hasMore;
  offset += r.parties.length;
}

// ---- Tạo hồ sơ (cảnh báo trùng SĐT) ------------------------------------------------------------------------------------
function openCreate(): void {
  const kind = select([{ value: "PERSON", label: "Cá nhân" }, { value: "ORGANIZATION", label: "Tổ chức (đại lý, công ty)" }]);
  const fullName = input("", { maxLength: 200 });
  const gender = oGioiTinh();
  gender.id = "tao-gioi-tinh";
  const displayName = input("", { maxLength: 200 });
  const legalName = input("", { maxLength: 300 });
  const taxCode = input("", { maxLength: 14 });
  const address = input("", { maxLength: 300 });
  const invoiceEmail = input("", { maxLength: 200, type: "email" });
  const phone = input("", { type: "tel", maxLength: 30 });
  const email = input("", { type: "email", maxLength: 200 });
  const dupBox = h("div", { class: "alert warn", hidden: true });
  const personFields = luoi(null, field("Họ và tên", fullName), field("Giới tính", gender));
  const orgFields = luoi(null, field("Tên gọi", displayName), field("Tên pháp lý", legalName), field("Mã số thuế", taxCode), field("Địa chỉ", address), field("Email nhận hoá đơn", invoiceEmail));
  const sync = () => {
    personFields.hidden = kind.value !== "PERSON";
    orgFields.hidden = kind.value !== "ORGANIZATION";
  };
  kind.addEventListener("change", sync);

  let timer: number | undefined;
  phone.addEventListener("input", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(async () => {
      dupBox.hidden = true;
      if (phone.value.replace(/\D/g, "").length < 10) return;
      const r = await act(() => api<Api.PartyLookupResponse>(`/api/parties/lookup?phone=${encodeURIComponent(phone.value)}`));
      if (!r || r.matches.length === 0) return;
      replaceChildren(
        dupBox,
        h("strong", null, `Đã có ${r.matches.length} hồ sơ dùng số này — kiểm tra trước khi tạo mới:`),
        ...r.matches.map((m) => h("div", null, `${m.displayName} (${KIND_LABEL[m.kind]}) `, button("Mở hồ sơ này", () => void openDetail(m.id)))),
        h("div", { class: "muted" }, "Cùng một số có thể thuộc nhiều hồ sơ (vd người nhà, công ty). Nếu đúng người thì dùng hồ sơ có sẵn."),
      );
      dupBox.hidden = false;
    }, 400);
  });

  const save = h("button", { type: "button", class: "nut", "data-cap": "chinh" }, "Tạo hồ sơ");
  save.addEventListener("click", async () => {
    const contacts: Record<string, unknown>[] = [];
    if (phone.value.trim()) contacts.push({ kind: "PHONE", value: phone.value });
    if (email.value.trim()) contacts.push({ kind: "EMAIL", value: email.value });
    const body =
      kind.value === "PERSON"
        ? { kind: "PERSON", fullName: fullName.value, gender: gender.value, contacts }
        : { kind: "ORGANIZATION", displayName: displayName.value, legalName: legalName.value, taxCode: taxCode.value, address: address.value, invoiceEmail: invoiceEmail.value, contacts };
    await act(async () => {
      const r = await api<Api.PartyResponse>("/api/parties", { method: "POST", body });
      createEl.hidden = true;
      await search();
      await openDetail(r.party.id);
    }, save);
  });
  doKhoi(
    createEl,
    { tieuDe: "Hồ sơ mới", idTieuDe: "create-title" },
    luoi(null, field("Loại", kind)),
    personFields,
    orgFields,
    luoi(null, field("Số điện thoại (không bắt buộc)", phone), field("Email (không bắt buộc)", email)),
    dupBox,
    thanhNut(null, save, button("Đóng", () => (createEl.hidden = true))),
  );
  sync();
  createEl.hidden = false;
  createEl.scrollIntoView({ block: "nearest" });
}

/** Ngày (giờ VN) của một mốc ISO UTC, dạng dd/mm/yyyy. */
const ngayCuaMoc = (iso: string) => ngayVN(new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(0, 10));
const lienKetHoSo = (id: string, ten: string) => {
  const a = h("a", { href: `/parties?id=${encodeURIComponent(id)}` }, ten);
  a.addEventListener("click", (e) => { e.preventDefault(); void openDetail(id); });
  return a;
};

// ---- Chi tiết ----------------------------------------------------------------------------------------------------------
async function reload(): Promise<void> {
  if (openId) await openDetail(openId);
  await search();
}

async function openDetail(id: string): Promise<void> {
  const r = await act(() => api<Api.PartyResponse>(`/api/parties/${id}`));
  if (!r) return;
  boCheSo.che(); // hồ sơ trước đang hiện đủ số → che trước khi dựng lại
  if (openId !== id) {
    moLichSuGiayTo.clear();
    mergeEl.hidden = true; // hộp gộp của hồ sơ trước
  }
  openId = id;
  const p = r.party;
  const daGop = p.mergedInto !== null;
  // ADR-0238 Đ1, Đ6 (Phần 2 — đợt sửa cuối Task 7b mục 16): Toàn quyền mở thẳng hồ sơ ĐÃ XOÁ (máy chủ gửi `daXoa: true`; người khác nhận 410) ⇒ dải «Hồ sơ này đã bị xoá.» + «Khôi phục»,
  // ẩn mọi việc sửa và nút «Xoá» (máy chủ vẫn từ chối 410 / 409) — khuôn trang đơn đã xoá của Phần 1 (`daiThungRac` ở web/order.ts).
  const daXoa = r.daXoa === true;
  const quanTri = admin && !daGop && !daXoa; // hồ sơ đã gộp / đã xoá: ẩn mọi nút sửa (máy chủ vẫn trả 409 party_merged / 410)
  const suaDuoc = p.editable && !daXoa;

  // -- thông tin + sửa
  const person = p.kind === "PERSON";
  const fullName = input(p.displayName, { maxLength: 200 });
  const gender = oGioiTinh(p.gender);
  gender.id = "sua-gioi-tinh";
  const displayName = input(p.displayName, { maxLength: 200 });
  const legalName = input(p.legalName ?? "", { maxLength: 300 });
  const taxCode = input(p.taxCode ?? "", { maxLength: 14 });
  const address = input(p.address ?? "", { maxLength: 300 });
  const invoiceEmail = input(p.invoiceEmail ?? "", { maxLength: 200, type: "email" });
  const active = checkbox(p.active);
  // ADR-0190: chỉ Quản trị, Toàn quyền ngừng dùng / dùng lại hồ sơ — máy chủ tính `activeEditable` (đã gồm hồ sơ gắn tài khoản); máy chủ vẫn kiểm lại.
  active.disabled = p.accountLinked || !p.activeEditable || daXoa;
  if (!suaDuoc) {
    fullName.disabled = true;
    gender.disabled = true;
    displayName.disabled = true;
    legalName.disabled = true;
    taxCode.disabled = true;
    address.disabled = true;
    invoiceEmail.disabled = true;
  }
  const saveInfo = button(
    "Lưu thông tin",
    async (b) => {
      const body = person
        ? { fullName: fullName.value, gender: gender.value, active: active.checked, expectedUpdatedAt: p.updatedAt }
        : { displayName: displayName.value, legalName: legalName.value, taxCode: taxCode.value, address: address.value, invoiceEmail: invoiceEmail.value, active: active.checked, expectedUpdatedAt: p.updatedAt };
      // 409 stale: `p.updatedAt` đã cũ → reload() nạp lại chi tiết (updatedAt mới) và danh sách, rồi hiện thông báo.
      await act(async () => {
        await api<Api.PartyResponse>(`/api/parties/${id}`, { method: "PUT", body });
        await reload();
      }, b, reload);
    },
  );
  const info: Child[] = [
    luoi(
      null,
      ...(person ? [field("Họ và tên (tên = từ cuối)", fullName), field("Giới tính", gender)] : [field("Tên gọi", displayName), field("Tên pháp lý", legalName), field("Mã số thuế", taxCode), field("Địa chỉ", address), field("Email nhận hoá đơn", invoiceEmail)]),
      h("label", { class: "check" }, active, "Đang dùng"),
    ),
    p.accountLinked ? h("p", { class: "muted" }, "Người này có tài khoản: muốn thôi dùng thì bấm Ngưng ở màn Quản lý tài khoản.") : null,
    suaDuoc ? thanhNut(null, saveInfo) : null,
  ];

  // -- liên hệ
  const contactRows = p.contacts.map((c) =>
    dong(ngung(!!c.validTo), [c.value, c.isPrimary && !c.validTo && the("chính", "unit")], [nhanLoaiLienHe(c.kind), c.label, period(c.validFrom, c.validTo)].filter(Boolean).join(" · "), suaDuoc && !c.validTo && button("Ngừng dùng", (b) => void act(async () => { await api(`/api/parties/${id}/contacts/${c.id}/end`, { method: "POST", body: {} }); await reload(); }, b))),
  );
  const cKind = select([{ value: "PHONE", label: "Điện thoại" }, { value: "EMAIL", label: "Email" }]);
  const cValue = input("", { maxLength: 200 });
  const cLabel = input("", { maxLength: 50, placeholder: "Zalo, hotline…" });
  const cPrimary = checkbox(false);
  const addContact = button("Thêm liên hệ", (b) => {
    const body = { kind: cKind.value, value: cValue.value, label: cLabel.value || null, isPrimary: cPrimary.checked };
    void act(async () => { await api(`/api/parties/${id}/contacts`, { method: "POST", body }); await reload(); }, b);
  }, "phu");

  // -- vai trò theo nơi
  const roleRows = p.roles.map((r2) =>
    dong(ngung(!!r2.validTo), [r2.roleName], `${r2.locationName ?? "(mọi nơi)"} · ${period(r2.validFrom, r2.validTo)}`, quanTri && !r2.validTo && (isAccountRole(r2.roleTypeCode) && !(!p.accountLinked && vaiMoChoHoSoKhongTaiKhoan(r2.roleTypeCode)) ? h("span", { class: "muted" }, "Đổi ở màn Quản lý tài khoản") : button("Kết thúc", (b) => void act(async () => { await api(`/api/parties/${id}/roles/${r2.id}/end`, { method: "POST", body: {} }); await reload(); }, b)))),
  );
  // Vai "Công ty chủ" gieo "ngưng gán thường" (active = false) nên không có trong danh sách chung; chỉ người giữ ô company.legal.write thấy nó, trên hồ sơ tổ
  // chức chưa phải công ty chủ — gán = ĐỔI công ty chủ (chủ dự án 2026-09-28).
  const doiCongTyChu = can(me, "company.legal.write") && p.kind === "ORGANIZATION" && !p.roles.some((x) => x.roleTypeCode === OWNER_COMPANY_ROLE && x.validTo === null);
  // ADR-0155 Đ1.1: hồ sơ CHƯA có tài khoản gắn thêm được năm vai đối tác (không sinh đăng nhập); hồ sơ có tài khoản vẫn đổi vai ở màn Quản lý tài khoản.
  const namVai = p.accountLinked || !p.active ? [] : meta.roleTypes.filter((t) => t.active && vaiMoChoHoSoKhongTaiKhoan(t.code));
  // Không chọn sẵn vai nào (nhất là vai có hưởng tiền): phải chọn chủ động, tránh bấm «Thêm công việc» nhầm.
  const rType = select([
    { value: "", label: "— Chọn công việc —" },
    ...namVai.map((t) => ({ value: t.code, label: t.name })),
    ...meta.roleTypes.filter((t) => t.active && t.group === "OTHER").map((t) => ({ value: t.code, label: t.partnerLabel ? `${t.name} (đối tác)` : t.name })), // ADR-0117: loại đối tác mới (cờ máy chủ) có hậu tố để phân biệt với vai công việc
    ...(doiCongTyChu ? [{ value: OWNER_COMPANY_ROLE, label: roleLabel(OWNER_COMPANY_ROLE) }] : []),
  ]);
  const rLoc = select([{ value: "", label: "(mọi nơi)" }, ...locations.filter((l) => l.active).map((l) => ({ value: l.id, label: l.name }))]);
  const rFrom = input("", { type: "date" });
  // Năm vai đối tác không gắn nơi làm (máy chủ trả 400 nếu có nơi) — ẩn ô «Nơi làm» khi chọn một trong năm vai.
  const oNoiLam = field("Nơi làm", rLoc);
  const capNhatONoi = (): void => { oNoiLam.hidden = !p.accountLinked && vaiMoChoHoSoKhongTaiKhoan(rType.value); if (oNoiLam.hidden) rLoc.value = ""; };
  rType.addEventListener("change", capNhatONoi);
  capNhatONoi();
  const addRole = button("Thêm công việc", async (b) => {
    if (!rType.value) { hienLoi("Chọn công việc trước khi thêm."); return; }
    if (rType.value === OWNER_COMPANY_ROLE && !(await hoiXacNhan({ tieuDe: "Thêm công việc", hauQua: XAC_NHAN_DOI_CONG_TY_CHU, nhanNguyHiem: "Thêm công việc", opener: b }))) return;
    const body = { roleTypeCode: rType.value, locationId: rLoc.value || null, validFrom: rFrom.value || undefined };
    void act(async () => { await api(`/api/parties/${id}/roles`, { method: "POST", body }); await reload(); }, b);
  }, "phu");

  // -- quan hệ
  const relRows = p.relationships.map((x) =>
    dong(ngung(!!x.validTo), [`${x.fromPartyName} — ${x.typeName} — ${x.toPartyName}`], period(x.validFrom, x.validTo), quanTri && !x.validTo && !laLienKetToChuc(x.typeCode) && button("Kết thúc", (b) => void act(async () => { await api(`/api/parties/${id}/relationships/${x.id}/end`, { method: "POST", body: {} }); await reload(); }, b))),
  );
  const relQ = input("", { placeholder: "Gõ tên hồ sơ cần liên kết…" });
  const relPick = h("select", { class: "o" });
  // Loại + chiều của quan hệ. "Tài xế của" (DRIVES_FOR, ADR-0048 D1): từ hồ sơ NGƯỜI (tài xế) tới hồ sơ đang là nhà xe đối tác — máy chủ kiểm hai đầu và trả
  // câu tiếng Việt (409) khi sai; giao diện chỉ gửi đúng chiều (Task B2, khuôn ô chọn sẵn có).
  const LOAI_QUAN_HE = [
    { value: "from", label: "Hồ sơ này LÀ người liên hệ của…", code: "CONTACT_OF", laDauTu: true, nut: "Thêm người liên hệ" },
    { value: "to", label: "Hồ sơ này CÓ người liên hệ là…", code: "CONTACT_OF", laDauTu: false, nut: "Thêm người liên hệ" },
    { value: "tx-from", label: "Hồ sơ này LÀ tài xế của nhà xe…", code: "DRIVES_FOR", laDauTu: true, nut: "Thêm quan hệ tài xế" },
    { value: "tx-to", label: "Hồ sơ này là nhà xe CÓ tài xế…", code: "DRIVES_FOR", laDauTu: false, nut: "Thêm tài xế" },
  ] as const;
  const relDir = select(LOAI_QUAN_HE.map((x) => ({ value: x.value, label: x.label })));
  const loaiQuanHe = () => LOAI_QUAN_HE.find((x) => x.value === relDir.value) ?? LOAI_QUAN_HE[0];
  let relTimer: number | undefined;
  relQ.addEventListener("input", () => {
    window.clearTimeout(relTimer);
    relTimer = window.setTimeout(async () => {
      if (relQ.value.trim().length < 2) return replaceChildren(relPick);
      const found = await act(() => api<Api.PartyListResponse>(`/api/parties?limit=10&q=${encodeURIComponent(relQ.value.trim())}`));
      replaceChildren(relPick, ...(found?.parties.filter((x) => x.id !== id).map((x) => h("option", { value: x.id }, `${x.displayName} (${KIND_LABEL[x.kind]})`)) ?? []));
    }, 300);
  });
  const addRel = button(loaiQuanHe().nut, (b) => {
    if (!relPick.value) return hienLoi("Chọn hồ sơ cần liên kết.");
    const l = loaiQuanHe();
    const body = l.laDauTu ? { fromPartyId: id, toPartyId: relPick.value, relationshipTypeCode: l.code } : { fromPartyId: relPick.value, toPartyId: id, relationshipTypeCode: l.code };
    void act(async () => { await api(`/api/parties/${id}/relationships`, { method: "POST", body }); await reload(); }, b);
  }, "phu");
  relDir.addEventListener("change", () => { addRel.textContent = loaiQuanHe().nut; });

  // Mục "Giấy tờ" (ADR-0040 D2; bản vẽ 04): chỉ hồ sơ CÁ NHÂN, chỉ người giữ ô party.document.write (Quản trị, Toàn quyền) — party.view KHÔNG mở giấy tờ.
  const giayTo = can(me, "party.document.write") && p.kind === "PERSON" ? h("section", { id: "giay-to", class: "khoi vc-gt-section", "data-kieu": "bang", "aria-labelledby": "giay-to-title" }) : null;
  if (giayTo) void veGiayTo(giayTo, daXoa ? { ...p, editable: false } : p, daXoa); // hồ sơ đã xoá: chỉ xem (thêm / sửa / xem đủ số đều 410 với mọi ghế — ruling 20)
  // Mục "Tài khoản nhận tiền" (ADR-0108 đ2): chỉ hồ sơ ĐANG là công ty chủ, chỉ người giữ ô company.legal.write. Số tài khoản không viết thẳng ở mã (kho tri thức
  // Trợ lý chỉ gom chữ viết thẳng) — luôn đọc từ máy chủ.
  const laChu = p.roles.some((x) => x.roleTypeCode === OWNER_COMPANY_ROLE && x.validTo === null);
  const taiKhoan = can(me, "company.legal.write") && laChu ? h("section", { id: "tai-khoan-nhan-tien", class: "khoi", "aria-labelledby": "tknt-title" }) : null;
  if (taiKhoan) void veTaiKhoanNhanTien(taiKhoan, p);
  // Mục «Hoa hồng hiện hành» (góp ý YC-0020): người giữ ô partner.commission.view đọc; ô partner.commission.write gắn / kết thúc mức riêng (ADR-0138). Hồ sơ không mang loại được hưởng thì mục tự ẩn; máy chủ từ chối (tài khoản lai…) cũng ẩn.
  // Khối «Người quản lý tổ chức» (ADR-0213 Đ6): hồ sơ TỔ CHỨC, ba vai văn phòng giữ ô partner.org.manager.write, không Đối tác — cùng cổng máy chủ.
  // Hồ sơ đã xoá: hai khối quản lý (người quản lý tổ chức, hoa hồng) ẩn như hồ sơ đã gộp — mọi lệnh của chúng trên hồ sơ đã xoá đều bị máy chủ từ chối.
  const khoiToChuc = p.kind === "ORGANIZATION" && !p.mergedInto && !daXoa && can(me, "partner.org.manager.write") && !holdsPartner(me) ? h("section", { id: "to-chuc-van-phong", class: "khoi", "aria-label": "Người quản lý tổ chức" }) : null;
  if (khoiToChuc) dungKhoiToChucVanPhong(khoiToChuc, id, can(me, "admin.manage.superadmin")); // B2 Task 17: Toàn quyền đặt chế độ thành viên (cùng cổng PUT …/che-do)
  const hoaHong = can(me, "partner.commission.view") && !p.mergedInto && !daXoa ? h("section", { id: "hoa-hong-hien-hanh", class: "khoi", "aria-labelledby": "hhhh-title", hidden: true }) : null;
  if (hoaHong) void veHoaHongHienHanh(hoaHong, p);

  // -- gộp hồ sơ (ADR-0068; đặc tả §5)
  const khoiGop: Child[] = [];
  if (daXoa) khoiGop.push(daiHoSoDaXoa(p, daGop));
  if (p.mergedInto) {
    khoiGop.push(h("div", { class: "alert warn", role: "status" }, "Đã gộp vào ", lienKetHoSo(p.mergedInto.id, p.mergedInto.displayName),
      ` ngày ${ngayCuaMoc(p.mergedInto.mergedAt)}. Hồ sơ này chỉ còn để xem lịch sử.`));
  }
  const nutGop = quanTri && p.kind === "PERSON" && p.active && !p.accountLinked
    ? button("Gộp vào hồ sơ khác…", () => moHopGop({ id: p.id, displayName: p.displayName }, null), "nguy-hiem")
    : null;
  // «Xoá» (ADR-0238 Phần 2): cạnh «Gộp vào hồ sơ khác…», cá nhân lẫn tổ chức; hồ sơ gắn tài khoản chỉ xoá qua tài khoản ⇒ lối sang Quản lý tài khoản.
  const nutXoa = daXoa ? null : nutXoaHoSo(p, cachXoaHoSo(me, { ganTaiKhoan: p.accountLinked, congTyChu: laChu, daGop }));
  const mucDaGop = p.mergedFrom.length > 0
    ? khoi({ tieuDe: "Hồ sơ đã gộp vào đây", capTieuDe: "h3" }, h("ul", null, ...p.mergedFrom.map((x) => h("li", null, lienKetHoSo(x.id, x.displayName), ` — gộp ngày ${ngayCuaMoc(x.mergedAt)}`))))
    : null;

  // Hồ sơ đang xem = nhiều khối (khuôn khung gốc: mỗi nhóm dữ liệu một khối, mỗi khối tối đa một nút nền đặc), xếp ngay trên danh sách.
  replaceChildren(
    detailEl,
    khoi(
      { tieuDe: h("span", null, p.displayName, " ", h("span", { class: "muted" }, KIND_LABEL[p.kind]), dauXacMinh(p.dauXacMinh)), idTieuDe: "detail-title", thuoc: { id: "detail-thong-tin" } },
      ...khoiGop,
      ...info,
    ),
    khoi(
      { tieuDe: "Liên hệ", capTieuDe: "h3" },
      h("div", { class: "ds-dong" }, ...contactRows),
      suaDuoc ? luoi(null, field("Loại", cKind, 3), field("Giá trị", cValue, 3), field("Ghi chú", cLabel, 3), h("label", { class: "check", "data-cot": 3 }, cPrimary, "Liên hệ chính")) : null,
      suaDuoc ? thanhNut(null, addContact) : null,
    ),
    khoi(
      { tieuDe: "Công việc tại đâu", capTieuDe: "h3" },
      h("div", { class: "ds-dong" }, ...roleRows),
      ...(quanTri
        ? [luoi(null, field("Công việc", rType), oNoiLam, field("Từ ngày (mặc định hôm nay)", rFrom)), thanhNut(null, addRole)]
        : [daGop ? null : h("p", { class: "muted" }, "Chỉ quản trị viên thêm hoặc kết thúc công việc.")]),
    ),
    // Hồ sơ đã xoá chỉ xem: khối không có dòng nào và không có ô thêm thì ẩn hẳn (không để tiêu đề trơ).
    daXoa && relRows.length === 0
      ? null
      : khoi(
          { tieuDe: "Người liên hệ, tài xế", capTieuDe: "h3" }, // G3 (ADR-0048): mục này nay gồm cả quan hệ "Tài xế của"
          h("div", { class: "ds-dong" }, ...relRows),
          ...(quanTri ? [luoi(null, field("Loại", relDir), field("Tìm hồ sơ", relQ), field("Chọn", relPick)), thanhNut(null, addRel)] : []),
        ),
    khoiToChuc,
    mucDaGop,
    giayTo,
    taiKhoan,
    hoaHong,
    thanhNut(null, nutGop, nutXoa, button("Đóng", dongChiTiet)),
  );
  detailEl.hidden = false;
  byId("detail-thong-tin").scrollIntoView({ block: "nearest" }); // #detail là vùng vẽ (display: contents), không có hộp để cuộn tới
}

function dongChiTiet(): void {
  boCheSo.che();
  detailEl.hidden = true;
  mergeEl.hidden = true;
  openId = null;
}

/**
 * Nút «Xoá» hồ sơ (ADR-0238 Phần 2, Đ1, Đ3, Đ6) theo kết quả `cachXoaHoSo` (CHÍNH hàm quyền `quyenXoaHoSo` của máy chủ): `"xoa"` ⇒ nút mở hộp theo lời chủ 3/12 (chỉ câu CAU_HOI_XOA, lý do không
 * bắt buộc); `"sang-tai-khoan"` ⇒ lối sang Quản lý tài khoản (hồ sơ gắn tài khoản chỉ xoá cùng tài khoản — máy chủ trả 409 dẫn sang); `null` ⇒ không gì. Điều kiện dữ liệu (đơn chưa xoá,
 * số dư, thoả thuận còn hiệu lực…) chỉ máy chủ biết ⇒ hộp hiện nguyên câu 409 / 410 / 503. Xoá xong: hồ sơ rời mọi danh sách — đóng chi tiết, tìm lại.
 */
function nutXoaHoSo(p: Api.PartyDto, cach: "xoa" | "sang-tai-khoan" | null): HTMLElement | null {
  if (cach === null) return null;
  // Mở thẳng đúng tài khoản gắn hồ sơ này (`/staff?hoSo=` — đợt sửa cuối Task 7b mục 21); tài khoản người xem không quản được ⇒ trang mở danh sách như trước.
  const sangTaiKhoan = `/staff?hoSo=${encodeURIComponent(p.id)}`; // đặt ngoài h(…) để sơ đồ trang máy sinh vẫn đọc được nhãn nút (scripts/sinh-so-do-trang.mjs)
  if (cach === "sang-tai-khoan") return h("a", { class: "nut", "data-cap": "phu", href: sangTaiKhoan, "data-action": "xoa-qua-tai-khoan" }, "Mở tài khoản để xoá");
  const nut = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa-ho-so" }, "Xoá");
  nut.addEventListener("click", () =>
    hopCoLyDo({
      tieuDe: `Xoá hồ sơ ${p.displayName}?`,
      hauQua: [CAU_HOI_XOA],
      nhanLyDo: "Lý do xoá (không bắt buộc, không ghi số điện thoại)",
      batBuocLyDo: false,
      nhanNguyHiem: "Xoá",
      opener: nut,
      gui: async (lyDo) => {
        try {
          await api(`/api/parties/${encodeURIComponent(p.id)}/xoa`, { method: "POST", body: { lyDo } });
        } catch (err) {
          return loiXoaCoChiDan(err, me); // còn vướng ⇒ từng điều một dòng, nút «Mở …» (đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong)
        }
        hienBaoNgan(`Đã xoá hồ sơ ${p.displayName}.`, { tong: "la" });
        dongChiTiet();
        void search();
        return null;
      },
    }),
  );
  return nut;
}

/**
 * Dải «Hồ sơ này đã bị xoá.» (ADR-0238 Đ1, Đ6 — Phần 2, đợt sửa cuối Task 7b mục 16): đúng thành phần và chữ của dải trên đơn đã xoá (`daiThungRac` ở web/order.ts — `.dai[data-tong="cat"]`,
 * biểu tượng thùng rác, nút «Khôi phục» mở hộp có lý do BẮT BUỘC). Hồ sơ gắn tài khoản chỉ khôi phục qua tài khoản ⇒ câu dẫn + lối sang trang «Dữ liệu đã xoá»; hồ sơ phụ đã gộp ⇒ chỉ câu (dải
 * «Đã gộp vào …» bên dưới có lối sang hồ sơ chính). Cách chọn: `cachKhoiPhucHoSo` (thuần, có bài). Máy chủ luôn hỏi lại.
 */
function daiHoSoDaXoa(p: Api.PartyDto, daGop: boolean): HTMLElement {
  const cach = cachKhoiPhucHoSo(me, { ganTaiKhoan: p.accountLinked, daGop });
  let them: Child = null;
  if (cach === "qua-tai-khoan") {
    them = h("span", { class: "dai-cau" }, CAU_KHOI_PHUC_QUA_TAI_KHOAN, " ", h("a", { href: `${TRANG.thungRac.duong}?loai=tai_khoan` }, "Dữ liệu đã xoá"));
  } else if (cach === "khoi-phuc") {
    const nut = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "khoi-phuc" }, "Khôi phục");
    nut.addEventListener("click", () =>
      hopCoLyDo({
        tieuDe: `Khôi phục hồ sơ ${p.displayName}?`,
        hauQua: [HAU_QUA_KHOI_PHUC_HO_SO],
        nhanLyDo: "Lý do khôi phục (bắt buộc, không ghi số điện thoại)",
        nhanNguyHiem: "Khôi phục",
        nguyHiem: false,
        opener: nut,
        gui: async (lyDo) => {
          try {
            await api(`/api/parties/${encodeURIComponent(p.id)}/khoi-phuc`, { method: "POST", body: { lyDo } });
          } catch (err) {
            return loiCua(err);
          }
          hienBaoNgan(`Đã khôi phục hồ sơ ${p.displayName}.`, { tong: "la" });
          void reload();
          return null;
        },
      }),
    );
    them = nut;
  }
  return h("div", { class: "dai", "data-tong": "cat", role: "status", "data-khoi": "thung-rac" }, icon("trash", 18), h("span", { class: "dai-cau" }, "Hồ sơ này đã bị xoá."), them);
}

// ---- Gộp hồ sơ (ADR-0068; đặc tả §5): chọn hồ sơ chính → xem trước ba cột → gõ lại tên hồ sơ phụ → Gộp. Lý do chặn hiện trên bảng, nút Gộp tắt. -------------
// Xem trước KHÔNG có số giấy tờ (máy chủ không gửi). Gộp thất bại (vừa đổi dữ liệu, thua cuộc đua, lý do chặn mới) → xem trước lại để nút về đúng trạng thái.
function moHopGop(nguon: { id: string; displayName: string }, dichSan: { id: string; displayName: string } | null): void {
  let dich = dichSan;
  const tim = input("", { placeholder: "Tên hoặc số điện thoại…", "aria-label": "Tìm hồ sơ chính" });
  const chon = h("select", { class: "o", "aria-label": "Hồ sơ chính" });
  const bang = h("div", { "aria-live": "polite" });
  const xacNhan = input("", { placeholder: nguon.displayName, "aria-label": "Gõ lại tên hồ sơ phụ để xác nhận", autocomplete: "off" });
  const nutGop = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", disabled: true }, "Gộp hồ sơ");
  let chan = true;
  let lanXem = 0; // chỉ nhận kết quả xem trước MỚI NHẤT (đổi hồ sơ chính nhanh)
  const capNhatNut = () => { nutGop.disabled = chan || !dich || chuanHoaTen(xacNhan.value) !== chuanHoaTen(nguon.displayName); };
  const cot = (tieuDe: string, ds: Api.MergeItemDto[]) =>
    h("div", { "data-cot": 4 }, h("h4", null, `${tieuDe} (${ds.length})`), ds.length
      ? h("ul", null, ...ds.map((x) => h("li", null, x.nhan, x.ghiChu ? h("span", { class: "muted" }, ` — ${x.ghiChu}`) : null)))
      : h("p", { class: "muted" }, "Không có."));
  const xemTruoc = async () => {
    if (!dich) return;
    const lan = ++lanXem;
    chan = true;
    capNhatNut();
    const r = await act(() => api<Api.MergePreviewResponse>(`/api/parties/${nguon.id}/merge/preview`, { method: "POST", body: { intoPartyId: dich!.id } }));
    if (lan !== lanXem || !r) return;
    chan = r.chan.length > 0;
    replaceChildren(
      bang,
      h("p", null, "Hồ sơ chính: ", h("strong", null, r.target.displayName)), // luôn nêu tên hồ sơ sẽ gộp vào, ngay trên bảng
      ...r.chan.map((c) => h("div", { class: "alert", role: "alert" }, c.message)),
      luoi(null, cot("Chuyển sang hồ sơ chính", r.chuyen), cot("Giữ ở hồ sơ này", r.giu), cot("Bỏ vì đã có", r.bo)),
      h("p", { class: "muted" }, `Đơn đổi người đặt sang hồ sơ chính: ${r.donDoi}. Đơn giữ ở hồ sơ này (đã tới bước Đối tác đã trả đủ hoặc đã huỷ): ${r.donGiu}. Dòng công nợ giữ ở hồ sơ này: ${r.dongNoGiu}.`),
    );
    capNhatNut();
  };
  let hen: number | undefined;
  let lanTim = 0;
  /** Bỏ hồ sơ chính đang chọn + bản xem trước của nó (ô tìm đổi → danh sách chọn sẽ dựng lại, không bắn `change`): không bao giờ gộp vào hồ sơ không còn trên màn. */
  const boChon = () => {
    dich = null;
    lanXem++;
    chan = true;
    replaceChildren(bang);
    capNhatNut();
  };
  tim.addEventListener("input", () => {
    replaceChildren(chon); // ô chọn không còn hiện hồ sơ cũ trong lúc chờ tìm
    boChon();
    window.clearTimeout(hen);
    hen = window.setTimeout(async () => {
      const q = tim.value.trim();
      const lan = ++lanTim;
      if (q.length < 2) {
        replaceChildren(chon);
        return boChon();
      }
      const found = await act(() => api<Api.PartyListResponse>(`/api/parties?limit=10&kind=PERSON&q=${encodeURIComponent(q)}`));
      if (lan !== lanTim) return;
      const ds = found?.parties.filter((x) => x.id !== nguon.id && x.active) ?? [];
      replaceChildren(chon, h("option", { value: "" }, ds.length ? "— chọn —" : "Không thấy hồ sơ nào"), ...ds.map((x) => h("option", { value: x.id }, x.displayName)));
      boChon(); // ô chọn vừa dựng lại về "— chọn —"
    }, 300);
  });
  chon.addEventListener("change", () => {
    const o = chon.selectedOptions[0];
    dich = chon.value && o ? { id: chon.value, displayName: o.textContent ?? "" } : null;
    lanXem++; // bỏ kết quả xem trước của hồ sơ chính cũ
    chan = true;
    replaceChildren(bang);
    capNhatNut();
    void xemTruoc();
  });
  xacNhan.addEventListener("input", capNhatNut);
  nutGop.addEventListener("click", () => {
    if (!dich) return;
    const dichId = dich.id;
    void (async () => {
      const r = await act(async () => {
        const kq = await api<Api.PartyResponse>(`/api/parties/${nguon.id}/merge`, { method: "POST", body: { intoPartyId: dichId, xacNhan: xacNhan.value } });
        mergeEl.hidden = true;
        await search();
        if (!dupsEl.hidden) await moNghiTrung(); // màn nghi trùng đang mở: nạp lại (cặp vừa gộp biến mất)
        await openDetail(kq.party.id);
        return kq;
      }, nutGop);
      if (r) return;
      // act() mở lại nút ở finally: tính lại nút theo bản xem trước mới; giữ câu lỗi của lần gộp (xem trước gọi act() nên xoá lỗi ở đầu).
      const loi = errorEl.hidden ? null : errorEl.textContent;
      await xemTruoc();
      if (loi && errorEl.hidden) hienLoi(loi);
    })();
  });
  doKhoi(
    mergeEl,
    { tieuDe: `Gộp “${nguon.displayName}” vào hồ sơ khác`, idTieuDe: "merge-title", moTa: "Hồ sơ này sẽ ẩn khỏi Danh bạ; liên hệ, công việc, quan hệ, giấy tờ còn hiệu lực và đơn chưa tới bước Đối tác đã trả đủ chuyển sang hồ sơ chính. Không tách lại được." },
    dichSan ? null : luoi(null, field("Tìm hồ sơ chính", tim, 6), field("Hồ sơ chính", chon, 6)), // điền sẵn: tên hồ sơ chính hiện ở đầu bảng xem trước
    bang,
    field(`Gõ lại tên “${nguon.displayName}” để xác nhận`, xacNhan, null),
    thanhNut(null, nutGop, button("Huỷ", () => { mergeEl.hidden = true; })),
  );
  mergeEl.hidden = false;
  mergeEl.scrollIntoView({ block: "nearest" });
  if (dichSan) void xemTruoc();
}

// ---- Hồ sơ nghi trùng (ADR-0068 Đ8; T1–T3): chỉ người giữ admin.manage thấy nút; mỗi cặp có "Gộp…" (bên có tài khoản điền sẵn làm hồ sơ chính — T2; cả hai có
// tài khoản thì không gộp được). Danh sách (không bảng) để đọc được cả ở điện thoại — `.table-wrap` ẩn dưới 900px.
async function moNghiTrung(): Promise<void> {
  const r = await act(() => api<Api.PartyDuplicatesResponse>("/api/parties/duplicates"));
  if (!r) return;
  const ten = (x: Api.PartyListItemDto, coTaiKhoan: boolean) => h("span", null, lienKetHoSo(x.id, x.displayName), coTaiKhoan ? the("có tài khoản") : null);
  const dongCap = (x: Api.PartyDuplicatePairDto) => {
    const [phu, chinh] = x.aCoTaiKhoan ? [x.b, x.a] : [x.a, x.b];
    const caHai = x.aCoTaiKhoan && x.bCoTaiKhoan;
    return h("div", { class: "dong" },
      h("span", { class: "dong-chu" },
        h("span", null, ten(x.a, x.aCoTaiKhoan), " — ", ten(x.b, x.bCoTaiKhoan)),
        h("span", { class: "muted" }, x.lyDo.map((l) => NHAN_LY_DO_KHOP[l]).join("; ")),
        caHai ? h("span", { class: "muted" }, "Cả hai đều có tài khoản — không gộp được.") : null),
      caHai ? null : button("Gộp…", () => moHopGop({ id: phu.id, displayName: phu.displayName }, { id: chinh.id, displayName: chinh.displayName }), "phu"));
  };
  doKhoi(
    dupsEl,
    { tieuDe: `Hồ sơ nghi trùng (${r.pairs.length}${r.conNua ? "+" : ""})`, idTieuDe: "dups-title", viec: [button("Đóng", () => { dupsEl.hidden = true; })] },
    r.pairs.length === 0
      ? h("p", { class: "rong" }, "Không thấy hồ sơ nghi trùng.")
      : h("div", { class: "ds-dong" }, ...r.pairs.map(dongCap)),
  );
  dupsEl.hidden = false;
  dupsEl.scrollIntoView({ block: "nearest" });
}

// ---- Giấy tờ của người (ADR-0040 D2; bản vẽ docs/design/van-chuyen-1a/project/04 Giay to cua mot nguoi.dc.html) ---------------------------------------
// Số LUÔN che (máy chủ che — maskedNumber); "Xem đủ số" (ô party.document.reveal) = hộp xác nhận → POST …/reveal (một dòng nhật ký, không kèm số) → số hiện đủ
// trong ô số, đếm ngược, tự che. Ghi (Thêm / Gia hạn / Sửa sai) và xem đủ số chỉ khi `editable` — cùng điều kiện máy chủ hỏi ở route ghi (hồ sơ gắn tài khoản cấp
// trên → 403, Ruling R8). Điện thoại: danh sách + "Thêm giấy tờ" cuối mục; máy tính (≥900px): bảng, nút ở đầu mục.
async function veGiayTo(sec: HTMLElement, p: Api.PartyDto, daXoa = false): Promise<void> {
  boCheSo.che();
  const loi = h("div", { class: "vc-field-error vc-gt-error", role: "alert", hidden: true });
  const baoLoi = (err: unknown) => {
    replaceChildren(loi, icon("alert", 16, 2), loiCua(err));
    loi.hidden = false;
  };
  let docs: Api.PersonDocumentDto[];
  let moc: number;
  let meta: Api.PersonDocumentMetaResponse;
  try {
    metaGiayTo ??= api<Api.PersonDocumentMetaResponse>("/api/parties/documents/meta");
    let r: Api.PersonDocumentListResponse;
    [r, meta] = await Promise.all([api<Api.PersonDocumentListResponse>(`/api/parties/${p.id}/documents`), metaGiayTo]);
    docs = r.documents;
    moc = r.warnDays;
  } catch (err) {
    metaGiayTo = null;
    replaceChildren(sec, h("div", { class: "vc-gt-head" }, h("h3", { id: "giay-to-title" }, "Giấy tờ")), loi);
    return baoLoi(err);
  }
  const ghi = can(me, "party.document.write") && p.editable;
  const xemSo = can(me, "party.document.reveal") && p.editable;
  // ADR-0247: «Xoá» chỉ khi CHÍNH hàm quyền của máy chủ cho phép (ô «Quyền xoá» + ô ghi giấy tờ + cấp bậc tài khoản — `editable` là kết luận cấp bậc của máy chủ cho người đang xem).
  // Chỉ dòng HIỆN HÀNH có nút: dòng cũ «Đã thay» máy chủ từ chối (xoá dòng gia hạn trước). Giao diện không phải cổng.
  const xoaDuoc = ghi && !daXoa && quyenXoaGiayToNguoi(me, { linked: p.accountLinked, manageable: p.editable }).duoc;
  const url = `/api/parties/${encodeURIComponent(p.id)}/documents`;
  const dongCua = (d: Api.PersonDocumentDto): GiayToDong => ({
    typeCode: d.typeCode, typeName: d.typeName, className: d.className, classCode: d.classCode, soHien: d.maskedNumber, issuedDate: d.issuedDate, issuedPlace: d.issuedPlace, expiryDate: d.expiryDate, updatedAt: d.updatedAt,
  });
  const moBang = (kind: "add" | "renew" | "fix", opener: HTMLElement, d?: Api.PersonDocumentDto) =>
    moFormGiayTo({
      kind, cho: "nguoi", opener, types: meta.types, classes: meta.classes, doc: d ? dongCua(d) : undefined,
      gui: async (body) => {
        const duong = kind === "add" ? url : `${url}/${encodeURIComponent(d!.id)}/${kind === "renew" ? "renew" : "correct"}`;
        try {
          const r = await api<Api.PersonDocumentListResponse>(duong, { method: "POST", body });
          docs = r.documents;
          moc = r.warnDays;
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) void veGiayTo(sec, p, daXoa); // dòng đã cũ: nạp lại ngầm, bảng vẫn hiện câu của máy chủ
          throw err;
        }
        ve();
        byId("giay-to-title").focus();
      },
    });
  const nut = (chu: string, lop: string, bam: (b: HTMLButtonElement) => void, them: Record<string, unknown> = {}): HTMLButtonElement => {
    const b = h("button", { type: "button", class: lop, ...them }, chu);
    b.addEventListener("click", () => bam(b));
    return b;
  };
  const xemDu = (d: Api.PersonDocumentDto, opener: HTMLElement) =>
    moXacNhanXemSo({
      opener,
      tieuDe: tenGiayTo(d),
      soChe: d.maskedNumber ?? "",
      xem: async () => (await api<Api.PersonDocumentRevealResponse>(`${url}/${encodeURIComponent(d.id)}/reveal`, { method: "POST" })).number,
      khiCo: (so) => {
        boCheSo.hien(d.id, so);
        [...sec.querySelectorAll<HTMLElement>(`[data-hide-for="${CSS.escape(d.id)}"]`)].find((x) => x.getClientRects().length > 0)?.focus();
      },
    });
  const nutXoaGiayTo = (d: Api.PersonDocumentDto): HTMLButtonElement => {
    // Viền đỏ như «Xoá» hồ sơ và «Xoá» ở các màn khác (luật nút đỏ chung 1/12: nền đỏ đặc chỉ dành cho nút chốt trong hộp hỏi) — người chấm giao diện 8/12.
    const b = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa-giay-to" }, "Xoá");
    b.addEventListener("click", () =>
      hopXoaCauHinh({
        tieuDe: `Xoá giấy tờ ${tenGiayTo(d)} của ${p.displayName}?`, duong: `${url}/${encodeURIComponent(d.id)}/xoa`, baoXong: `Đã xoá giấy tờ ${tenGiayTo(d)}.`, opener: b, nguoi: me,
        sauKhiXoa: () => veGiayTo(sec, p, daXoa), // dòng rời danh sách: nạp lại
      }),
    );
    return b;
  };
  const coMat = (b: HTMLButtonElement, size: number): HTMLButtonElement => {
    b.prepend(icon("eye", size));
    return b;
  };
  const oSo = (d: Api.PersonDocumentDto): HTMLElement => h("span", { class: "vc-no-val", "data-no-for": d.id, "data-masked": d.maskedNumber ?? "" }, d.daXoa ? "Đã xoá" : (d.maskedNumber ?? "—")); // ADR-0126: dòng đã ẩn danh theo yêu cầu xoá hiện "Đã xoá", không hiện dấu giữ chỗ
  const nutLichSu = (d: Api.PersonDocumentDto, n: number, lop: string): HTMLButtonElement => {
    const b = nut(`Lịch sử (${n})`, lop, () => {
      if (moLichSuGiayTo.has(d.id)) moLichSuGiayTo.delete(d.id);
      else moLichSuGiayTo.add(d.id);
      const trongBang = !!b.closest(".vc-docs-table");
      ve();
      sec.querySelector<HTMLElement>(`${trongBang ? ".vc-docs-table" : ".vc-docs-list"} [data-hist-for="${CSS.escape(d.id)}"]`)?.focus();
    }, { "aria-expanded": String(moLichSuGiayTo.has(d.id)), "data-hist-for": d.id });
    b.append(icon("chevron-down", 16, 2));
    return b;
  };
  const dongCu = (o: Api.PersonDocumentDto): string => `${o.daXoa ? "Đã xoá · " : o.maskedNumber ? `${o.maskedNumber} · ` : ""}${o.issuedDate ? ngayVN(o.issuedDate) : "—"} → ${o.expiryDate ? ngayVN(o.expiryDate) : "không hạn"}`;

  const ve = (): void => {
    boCheSo.che();
    const hienHanh = xepTheoHan(docs.filter((d) => d.current && !d.voided));
    const themTren = ghi ? nut("Thêm giấy tờ", "vc-btn vc-btn-line vc-wide", (b) => moBang("add", b)) : null;
    themTren?.prepend(icon("plus", 16));
    const themDuoi = ghi ? nut("Thêm giấy tờ", "vc-btn vc-btn-soft", (b) => moBang("add", b)) : null;
    themDuoi?.prepend(icon("plus", 18));
    // Điện thoại (<900px)
    const khoi = hienHanh.map((d) => {
      const cu = lichSuCua(d, docs);
      const chip = chipHan(d.daysLeft, moc);
      const dong = [d.issuedDate ? `Cấp ${ngayVN(d.issuedDate)}` : null, d.issuedPlace, d.expiryDate ? `hết hạn ${ngayVN(d.expiryDate)}` : "không hạn"].filter(Boolean).join(" · ");
      const nutDong = [
        ghi && d.expiryDate ? nut("Gia hạn", "vc-btn vc-btn-line", (b) => moBang("renew", b, d)) : null,
        ghi ? nut("Sửa chỗ nhập sai", "vc-btn vc-btn-ghost", (b) => moBang("fix", b, d)) : null,
        xoaDuoc ? nutXoaGiayTo(d) : null,
        cu.length ? nutLichSu(d, cu.length, "vc-btn vc-btn-text vc-hist-toggle") : null,
      ].filter((x): x is HTMLButtonElement => x !== null);
      return h(
        "div",
        { class: "vc-doc" },
        h("div", { class: "vc-doc-top" }, h("span", { class: "vc-doc-title" }, tenGiayTo(d)), chipEl(chip)),
        d.maskedNumber
          ? h(
              "div",
              { class: "vc-no vc-no-row" },
              oSo(d),
              xemSo ? coMat(nut("Xem đủ số", "vc-btn vc-btn-text", (b) => xemDu(d, b), { "data-reveal-for": d.id }), 18) : null,
              xemSo ? nut("Che lại", "vc-btn vc-btn-text", () => boCheSo.che(), { "data-hide-for": d.id, hidden: true }) : null,
            )
          : null,
        d.maskedNumber && xemSo ? h("div", { class: "vc-countdown", "data-count-for": d.id, hidden: true }, "Tự che sau ", h("span", { class: "vc-count-n" }, ""), " giây · lần xem này đã ghi nhật ký") : null,
        h("div", { class: "vc-doc-line" }, dong),
        nutDong.length ? h("div", { class: "vc-doc-btns" }, ...nutDong) : null,
        moLichSuGiayTo.has(d.id) && cu.length
          ? h("div", { class: "vc-hist" }, ...cu.map((o) => h("div", { class: "vc-hist-row" }, h("span", null, dongCu(o)), h("span", { class: "vc-pill-old" }, "Đã thay"))))
          : null,
      );
    });
    // Máy tính (≥900px)
    const hang = hienHanh.map((d) => {
      const cu = lichSuCua(d, docs);
      const lenMo = xemSo && d.maskedNumber ? coMat(nut("Xem đủ số", "vc-reveal-link", (b) => xemDu(d, b), { "data-reveal-for": d.id }), 16) : null;
      return h(
        "div",
        { class: "vc-pt-item" },
        h(
          "div",
          { class: "vc-pt-grid vc-pt-row vc-dt-row" },
          h(
            "span",
            { class: "vc-dt-type" },
            h("span", { class: "vc-doc-title" }, tenGiayTo(d)),
            h("span", { class: "vc-doc-sub" }, [d.issuedDate ? ngayVN(d.issuedDate) : null, d.issuedPlace].filter(Boolean).join(" · ") || "—"),
            cu.length ? nutLichSu(d, cu.length, "vc-reveal-link vc-hist-toggle") : null,
          ),
          h(
            "span",
            { class: "vc-no vc-pt-no" },
            oSo(d),
            lenMo,
            lenMo
              ? h("span", { class: "vc-countdown vc-countdown-sm", "data-count-for": d.id, hidden: true }, h("span", null, "Tự che sau ", h("span", { class: "vc-count-n" }, ""), " giây"), nut("Che lại", "vc-reveal-link", () => boCheSo.che(), { "data-hide-for": d.id }))
              : null,
          ),
          h("span", { class: "vc-pt-exp" }, h("span", null, d.expiryDate ? ngayVN(d.expiryDate) : "Không hạn"), chipEl(chipHan(d.daysLeft, moc))),
          h(
            "span",
            { class: "vc-dt-actions" },
            ghi ? nut("Sửa chỗ nhập sai", "vc-btn vc-btn-ghost", (b) => moBang("fix", b, d)) : null,
            ghi && d.expiryDate ? nut("Gia hạn", "vc-btn vc-btn-line", (b) => moBang("renew", b, d)) : null,
            xoaDuoc ? nutXoaGiayTo(d) : null,
          ),
        ),
        ...(moLichSuGiayTo.has(d.id)
          ? cu.map((o) =>
              h(
                "div",
                { class: "vc-pt-grid vc-dt-hist" },
                h("span", null, `↳ Dòng cũ · cấp ${o.issuedDate ? ngayVN(o.issuedDate) : "—"}`),
                h("span", null, o.daXoa ? "Đã xoá" : (o.maskedNumber ?? "—")),
                h("span", null, o.expiryDate ? ngayVN(o.expiryDate) : "Không hạn"),
                h("span", null, h("span", { class: "vc-pill-old" }, "Đã thay")),
              ),
            )
          : []),
      );
    });
    const trong = (): HTMLElement => h("p", { class: "vc-empty-line" }, "Chưa có giấy tờ nào.");
    replaceChildren(
      sec,
      h("div", { class: "vc-gt-head" }, h("h3", { id: "giay-to-title", tabindex: -1 }, "Giấy tờ"), themTren),
      ghi ? null : h("p", { class: "vc-readonly-note" }, daXoa ? "Hồ sơ này đã bị xoá: chỉ xem." : p.mergedInto ? "Hồ sơ đã gộp: chỉ xem." : "Tài khoản cấp trên: chỉ xem — không thêm, gia hạn, sửa hay xem đủ số."),
      loi,
      h("div", { class: "vc-docs-list vc-narrow" }, ...(khoi.length ? khoi : [trong()])),
      h(
        "div",
        { class: "vc-docs-table vc-wide" },
        h("div", { class: "vc-pt-grid vc-pt-head vc-th", "aria-hidden": "true" }, h("span", null, "LOẠI · CẤP"), h("span", null, "SỐ"), h("span", null, "HẾT HẠN"), h("span", null, "")),
        ...(hang.length ? hang : [trong()]),
      ),
      themDuoi ? h("div", { class: "vc-gt-foot vc-narrow" }, themDuoi) : null,
    );
  };
  ve();
}

/** Một dòng báo trong mục "Tài khoản nhận tiền": lỗi (đỏ), đã lưu (xanh), lưu ý (cát) — kiểu có sẵn của `.alert`. */
interface TinTaiKhoan { kieu: "loi" | "ok" | "luu-y"; chu: string }
const LOP_TIN_TKNT = { loi: "alert danger", ok: "alert ok", "luu-y": "alert warn" } as const;
const TIN_TKNT_DA_CU = "Có người vừa đổi tài khoản nhận tiền nên bản bạn đang xem đã cũ. Các ô nhập đã được xoá trắng — hãy xem dòng tài khoản hiện tại ở trên, rồi nhập lại nếu vẫn cần đổi.";

/**
 * Mục "Tài khoản nhận tiền" của hồ sơ công ty chủ (ADR-0108 đ2; đặc tả QR §4.1): xem tài khoản đang dùng, cài / đổi (máy chủ đóng dòng cũ + mở dòng mới).
 * Mọi thông báo của mục hiện NGAY TRONG mục (không qua `#error` đầu trang: ở điện thoại nút Lưu nằm cuối hồ sơ nên banner đầu trang nằm ngoài màn hình) — vì vậy
 * mục tự gọi máy chủ, không đi qua `act()` của trang. `tin` có nghĩa là mục vừa vẽ lại SAU một lần lưu: hiện dòng báo và đưa tiêu điểm về tiêu đề (lần vẽ đầu thì không).
 * `daLuu` = phản hồi PUT (cùng dạng GET) để khỏi đọc lại.
 */
/**
 * Mục «Hoa hồng hiện hành» của hồ sơ (YC-0020): loại đối tác hồ sơ đang mang và mức TA mỗi loại gắn hôm nay. Có ba tình huống cần nói rõ vì nhân viên hay hỏi «sao đại lý
 * này lấy khác»: chưa gắn mức, hai loại gắn hai mức khác nhau (đơn bị giữ), dòng riêng đè lên mức (dòng riêng luôn thắng mức TA).
 * ADR-0138: người giữ `partner.commission.write` gắn / kết thúc MỨC TA RIÊNG ngay ở đây; mục nói rõ nguồn («gắn riêng» hay «theo loại»). ADR-0148: «Sửa» cấp riêng (hỏi
 * máy chủ đường huỷ–thay / «từ ngày» trước, lý do bắt buộc) cho người ghi bảng mức không mang quyền Đối tác. N5: chính sách riêng SẮP áp dụng hiện kèm «Sửa»; các lần đã
 * ngừng / đã huỷ ẩn sau nút «Xem lịch sử» (chỉ xem). Máy chủ kiểm lại quyền; mọi câu lỗi hiện trong mục. `tin` = dòng báo sau một lần lưu; `daCo` = phản hồi lệnh (cùng dạng GET) để khỏi đọc lại.
 */
async function veHoaHongHienHanh(sec: HTMLElement, p: Api.PartyDto, tin?: string, daCo?: Api.HoaHongHoSoResponse): Promise<void> {
  let r: Api.HoaHongHoSoResponse;
  try {
    r = daCo ?? (await api<Api.HoaHongHoSoResponse>(`/api/pricing/ho-so/${encodeURIComponent(p.id)}/hoa-hong`));
  } catch {
    return; // không đọc được (không đủ quyền, mạng): ẩn mục, không làm hỏng trang hồ sơ
  }
  if (!r.laNguoiHuong) return;
  const rieng = r.mucRieng;
  const tieuDe = h("h3", { id: "hhhh-title", tabindex: -1 }, "Hoa hồng hiện hành");
  const dongVai = r.vai.map((v) =>
    h("div", { class: "dong" }, h("span", { class: "dong-chu" }, h("strong", null, v.loai.ten),
      h("span", null, v.muc ? h("span", null, v.muc.ten, " (theo vai trò)", v.muc.dangBat ? "" : h("span", { class: "muted" }, " (cấp đã khoá)")) : h("span", { class: "muted" }, "Chưa áp dụng cấp độ đại lý"),
        rieng ? h("span", { class: "muted" }, " — không áp cho đại lý này") : ""),
      v.tuNgay ? h("span", { class: "muted" }, `từ ${ngayVN(v.tuNgay)}`) : null)));
  const khoiRieng = rieng
    ? h("p", { "data-khoi": "muc-rieng" }, h("strong", null, `Cấp riêng: ${rieng.muc.ten}`), rieng.muc.dangBat ? "" : h("span", { class: "muted" }, " (cấp đã khoá)"),
        ` — từ ${ngayVN(rieng.tuNgay)}${rieng.denNgay ? ` đến ${ngayVN(rieng.denNgay)}` : ""}. Cấp theo vai trò không áp cho đại lý này.`)
    : null;
  const nhac: Child[] = [];
  if (r.xungDot) nhac.push(h("p", { class: "alert warn", role: "status" }, "Hồ sơ mang hai vai trò theo hai cấp độ đại lý khác nhau — với dịch vụ mà hai mức cho hai kết quả khác nhau, đơn có thể bị giữ cho tới khi gỡ bớt một vai trò, gắn cùng một mức, hoặc gắn một mức riêng cho đại lý này. Dùng «Tra nhanh» ở trang Hoa hồng đối tác để xem từng dịch vụ."));
  if (!rieng && r.vai.some((v) => v.muc === null)) nhac.push(h("p", { class: "muted" }, "Vai trò chưa gắn mức thì đơn chưa có hoa hồng cho tới khi áp dụng cấp độ đại lý hoặc có mức riêng."));
  if (r.dongRiengDoiTac > 0) nhac.push(h("p", { class: rieng ? "alert warn" : "muted", role: rieng ? "status" : null }, `Đại lý này có ${r.dongRiengDoiTac} mức riêng — mức riêng luôn thắng cấp độ đại lý, kể cả cấp riêng.`));
  if (r.dongRiengLoai > 0) nhac.push(h("p", { class: "muted" }, rieng ? `Vai trò của hồ sơ có ${r.dongRiengLoai} mức riêng — cấp riêng thắng các mức đó.` : `Vai trò của hồ sơ có ${r.dongRiengLoai} mức riêng — mức riêng thắng cấp độ đại lý của vai trò.`));
  const khuTin = h("div", null, tin ? h("p", { class: "alert ok", role: "status" }, tin) : null);
  const baoLoi = (chu: string) => replaceChildren(khuTin, h("p", { class: "alert danger", role: "alert" }, chu));
  const khuLenh = h("div", null);
  // Gửi một lệnh rồi vẽ lại cả mục bằng phản hồi; nút khoá từ lúc bấm đến khi xong (bấm đúp không gửi hai lần).
  const guiLenh = (b: HTMLButtonElement, url: string, body: unknown, xong: string) => {
    if (b.disabled) return;
    b.disabled = true;
    void (async () => {
      try {
        const moi = await api<Api.HoaHongHoSoResponse>(url, { method: "POST", body });
        await veHoaHongHienHanh(sec, p, xong, moi);
      } catch (err) {
        baoLoi(err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");
      } finally {
        b.disabled = false;
      }
    })();
  };
  const moGan = async () => {
    let mt: Api.MucTaListResponse;
    try {
      mt = await api<Api.MucTaListResponse>("/api/pricing/muc-ta");
    } catch (err) {
      return baoLoi(err instanceof ApiError ? err.message : "Không tải được danh sách cấp độ đại lý.");
    }
    const bat = mt.muc.filter((m) => m.dangBat);
    if (bat.length === 0) return baoLoi("Chưa có cấp độ đại lý nào đang mở — tạo cấp độ đại lý ở trang Hoa hồng đối tác trước.");
    const oMuc = select([{ value: "", label: "Chọn cấp độ đại lý" }, ...bat.map((m) => ({ value: m.code, label: m.ten }))], "");
    const oTu = input(r.homNay, { type: "date" }) as HTMLInputElement;
    const luu = button("Lưu", (b) => {
      if (!oMuc.value) return baoLoi("Chọn cấp độ đại lý.");
      guiLenh(b, `/api/pricing/ho-so/${encodeURIComponent(p.id)}/muc-rieng`, { muc: oMuc.value, tuNgay: oTu.value }, "Đã áp dụng cấp riêng cho đại lý này.");
    }, "phu");
    replaceChildren(khuLenh,
      luoi(null, field("Cấp riêng", oMuc), field("Áp dụng từ ngày", oTu)),
      r.dongRiengDoiTac > 0 ? h("p", { class: "alert warn", role: "status" }, `Lưu ý: đại lý này có ${r.dongRiengDoiTac} mức riêng — mức riêng vẫn thắng cấp riêng.`) : null,
      h("p", { class: "muted" }, "Từ ngày áp dụng, đơn của đại lý này tính theo cấp riêng, không theo cấp độ đại lý của vai trò nữa. Đơn đã xác nhận không đổi."),
      thanhNut(null, luu, button("Huỷ", () => replaceChildren(khuLenh))));
    oMuc.focus();
  };
  const moKetThuc = (mr: NonNullable<Api.HoaHongHoSoResponse["mucRieng"]>) => {
    const oDen = input(r.homNay < mr.tuNgay ? mr.tuNgay : r.homNay, { type: "date" }) as HTMLInputElement;
    const luu = button("Thôi theo cấp này", (b) =>
      guiLenh(b, `/api/pricing/muc-rieng/${encodeURIComponent(mr.id)}/ket-thuc`, { denNgay: oDen.value }, "Đã ngừng áp dụng cấp riêng — sau ngày cuối, đại lý về cấp độ đại lý theo vai trò."), "phu");
    replaceChildren(khuLenh,
      luoi(null, field("Áp dụng đến hết ngày", oDen)),
      thanhNut(null, luu, button("Huỷ", () => replaceChildren(khuLenh))));
    oDen.focus();
  };
  // ADR-0148 Đ1: «Sửa» cấp riêng — GET xem trước (đường do máy chủ quyết) rồi form điền sẵn; huỷ–thay giữ được ngày bắt đầu cũ, «từ ngày» chỉ từ ngày sớm nhất.
  const moSua = async (mr: Pick<Api.GanRiengLichSuDto, "id" | "muc" | "tuNgay" | "denNgay">) => {
    const url = `/api/pricing/muc-rieng/${encodeURIComponent(mr.id)}/sua`;
    let xt: Api.SuaXemTruocResponse;
    let mt: Api.MucTaListResponse;
    try {
      [xt, mt] = await Promise.all([api<Api.SuaXemTruocResponse>(url), api<Api.MucTaListResponse>("/api/pricing/muc-ta")]);
    } catch (err) {
      return baoLoi(err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");
    }
    const bat = mt.muc.filter((m) => m.dangBat);
    const oMuc = select([{ value: "", label: "Chọn cấp độ đại lý" }, ...bat.map((m) => ({ value: m.code, label: m.ten }))], bat.some((m) => m.code === mr.muc.code) ? mr.muc.code : "");
    oMuc.id = "hhhh-sua-muc";
    const oTu = input(xt.duong === "HUY_THAY" ? mr.tuNgay : xt.tuNgaySomNhat, { type: "date", id: "hhhh-sua-tu" }) as HTMLInputElement;
    if (xt.duong === "TU_NGAY") {
      oTu.min = xt.tuNgaySomNhat;
      if (xt.denNgayToiDa) oTu.max = xt.denNgayToiDa;
    }
    const oDen = input(mr.denNgay ?? "", { type: "date", id: "hhhh-sua-den" }) as HTMLInputElement;
    const oLyDo = input("", { id: "hhhh-sua-ly-do", maxLength: 300, autocomplete: "off", required: true }) as HTMLInputElement;
    const luu = button("Lưu sửa", (b) => {
      if (!oMuc.value) return baoLoi("Chọn cấp độ đại lý.");
      const ld = docLyDoSua(oLyDo.value);
      if (!ld.ok) return baoLoi(ld.message);
      guiLenh(b, url, { muc: oMuc.value, tuNgay: oTu.value, ...(oDen.value ? { denNgay: oDen.value } : {}), lyDo: ld.value }, "Đã sửa cấp riêng của đại lý này.");
    }, "phu");
    replaceChildren(khuLenh,
      h("p", { class: "hint", role: "status" }, h("strong", null, cauXemTruocSua(xt, "cấp riêng này"))),
      luoi(null, field("Cấp riêng", oMuc), field("Áp dụng từ ngày", oTu), field("Đến hết ngày (để trống = không thời hạn)", oDen), field("Lý do sửa (bắt buộc)", oLyDo, null)),
      thanhNut(null, luu, button("Huỷ", () => replaceChildren(khuLenh))));
    oMuc.focus();
  };
  const duocGhi = can(me, "partner.commission.write");
  const nutNgung = rieng && rieng.denNgay === null ? button("Thôi theo cấp này", () => moKetThuc(rieng), "phu") : null;
  const nutSuaRieng = rieng && coQuyenSua(me) && nutSua(rieng, r.homNay) ? button("Sửa", () => void moSua(rieng)) : null;
  const nut: HTMLElement[] = !duocGhi ? []
    : rieng ? [nutNgung, nutSuaRieng].filter((x): x is HTMLButtonElement => x !== null)
    : [button("Chọn cấp riêng cho đối tác", () => void moGan(), "phu")];
  // N5 (R3): lần gắn riêng đang áp vẫn đọc từ `mucRieng` (câu tra, nút như trên); `ganRieng` (lịch sử) chỉ cho lần sắp áp và nút «Xem lịch sử».
  const lan = chiaLanGan(r.ganRieng, r.homNay);
  const nutSuaSap = (g: Api.GanRiengLichSuDto): HTMLButtonElement => {
    const b = button("Sửa", () => void moSua(g));
    b.setAttribute("aria-label", `Sửa cấp riêng sắp áp dụng: ${g.muc.ten}`);
    return b;
  };
  const sapAp = lan.sapAp.length === 0 ? null : h("ul", { class: "hh-tl-gan", "data-khoi": "gan-rieng-sap" },
    ...lan.sapAp.map((g) => h("li", { "data-gan-id": g.id },
      h("span", null, h("strong", null, `Cấp riêng: ${g.muc.ten}`), " ", the(nhanSapAp(g), "warn"), g.muc.dangBat ? "" : h("span", { class: "muted" }, " (cấp đã khoá)")),
      coQuyenSua(me) && nutSua(g, r.homNay) ? nutSuaSap(g) : null)));
  replaceChildren(sec,
    tieuDe,
    khoiRieng,
    sapAp,
    h("div", { class: "ds-dong" }, ...dongVai),
    ...nhac,
    khuTin,
    nut.length > 0 ? thanhNut(null, ...nut) : null,
    khuLenh,
    khoiLichSuGan(lan.lichSu, r.homNay, (g) => `Cấp riêng: ${g.muc.ten}`, "hhhh-lich-su"),
    h("p", null, h("a", { href: "/hoa-hong" }, "Xem hoặc đổi mức ở trang Hoa hồng đối tác")));
  sec.hidden = false;
  if (tin) tieuDe.focus();
}

async function veTaiKhoanNhanTien(sec: HTMLElement, p: Api.PartyDto, tin?: TinTaiKhoan, daLuu?: Api.TaiKhoanNhanTienResponse): Promise<void> {
  const url = `/api/parties/${encodeURIComponent(p.id)}/tai-khoan-nhan-tien`;
  const tieuDe = h("h3", { id: "tknt-title", tabindex: -1 }, "Tài khoản nhận tiền");
  let r: Api.TaiKhoanNhanTienResponse;
  try {
    r = daLuu ?? (await api<Api.TaiKhoanNhanTienResponse>(url));
  } catch (err) {
    replaceChildren(sec, tieuDe, h("p", { class: "alert danger", role: "alert" }, err instanceof ApiError ? err.message : "Không tải được tài khoản nhận tiền."));
    if (tin) tieuDe.focus();
    return;
  }
  // Khung chứa dòng báo: dòng mới được dựng lại mỗi lần (role đúng loại: lỗi = alert, còn lại = status) rồi đọc lên cho máy đọc màn hình.
  const khuTin = h("div", null);
  const datTin = (t: TinTaiKhoan | null) =>
    replaceChildren(khuTin, t ? h("p", { class: LOP_TIN_TKNT[t.kieu], role: t.kieu === "loi" ? "alert" : "status" }, t.chu) : null);
  datTin(tin ?? null);
  const hienTai = r.hienTai
    ? h("p", { "data-khoi": "tknt-hien-tai" }, `${r.hienTai.nganHang} · ${r.hienTai.soTaiKhoan} · ${r.hienTai.chuTaiKhoan}`)
    : h("p", { class: "muted", "data-khoi": "tknt-hien-tai" }, "Chưa cài tài khoản — mã QR thanh toán chưa dùng được.");
  // Đổi tài khoản: chọn sẵn ngân hàng đang dùng. Cài lần đầu (hoặc ngân hàng đang dùng đã ngưng): bắt đầu bằng ô trống "Chọn ngân hàng" để không ai lưu nhầm ngân hàng đứng đầu danh sách.
  const coSan = !!r.hienTai && r.nganHang.some((b) => b.ma === r.hienTai!.maNganHang);
  const nh = select([...(coSan ? [] : [{ value: "", label: "Chọn ngân hàng" }]), ...r.nganHang.map((b) => ({ value: b.ma, label: b.ten }))], coSan ? r.hienTai!.maNganHang : "");
  const so = input("", { inputmode: "numeric", autocomplete: "off", maxlength: "23", id: "tknt-so" }) as HTMLInputElement;
  const ten = input("", { autocomplete: "off", maxlength: "100", id: "tknt-ten", placeholder: "Như ngân hàng in, vd CONG TY TNHH TOUR DAO" }) as HTMLInputElement;
  const luu = button(r.hienTai ? "Đổi tài khoản nhận tiền" : "Lưu tài khoản nhận tiền", async (b) => {
    if (b.disabled) return;
    datTin(null);
    if (!nh.value) return datTin({ kieu: "loi", chu: "Chọn ngân hàng nhận tiền." });
    if (!so.value.trim() || !ten.value.trim()) return datTin({ kieu: "loi", chu: "Nhập số tài khoản và tên chủ tài khoản." });
    if (r.hienTai && !(await hoiXacNhan({ tieuDe: "Đổi tài khoản nhận tiền", hauQua: "Đổi tài khoản nhận tiền? Từ lúc này mã QR mới sẽ chuyển tiền về tài khoản mới; tài khoản cũ được lưu lại trong lịch sử.", nhanNguyHiem: "Đổi tài khoản nhận tiền", opener: b }))) return;
    const body: Api.TaiKhoanNhanTienInput = { maNganHang: nh.value, soTaiKhoan: so.value.trim(), chuTaiKhoan: ten.value.trim(), truocDo: r.hienTai?.id ?? null };
    b.disabled = true; // khoá từ lúc bấm đến khi xong (bấm đúp không gửi hai lần); thành công / "đã cũ" thì cả mục được vẽ lại, nút mới thay nút này
    void (async () => {
      try {
        const moi = await api<Api.TaiKhoanNhanTienResponse>(url, { method: "PUT", body });
        await veTaiKhoanNhanTien(sec, p, { kieu: "ok", chu: "Đã lưu tài khoản nhận tiền." }, moi);
      } catch (err) {
        if (err instanceof ApiError && err.code === "stale") await veTaiKhoanNhanTien(sec, p, { kieu: "luu-y", chu: TIN_TKNT_DA_CU });
        else datTin({ kieu: "loi", chu: err instanceof ApiError ? err.message : "Không kết nối được máy chủ." });
      } finally {
        b.disabled = false;
      }
    })();
  }, "phu");
  replaceChildren(
    sec,
    tieuDe,
    hienTai,
    luoi(null, field("Ngân hàng", nh), field("Số tài khoản", so), field("Tên chủ tài khoản", ten)),
    khuTin,
    thanhNut(null, luu),
  );
  if (tin) tieuDe.focus();
}

byId<HTMLFormElement>("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  void search();
});
byId("new").addEventListener("click", openCreate);
byId("more").addEventListener("click", () => void search(false));

me = await initShell();
admin = can(me, "admin.manage"); // Quản trị hoặc Toàn quyền (như cổng quản trị của máy chủ) — tài khoản chỉ giữ Toàn quyền cũng thấy khối công việc (Ruling T7, T2b)
const dupBtn = byId<HTMLButtonElement>("dup-btn");
dupBtn.hidden = !admin;
dupBtn.addEventListener("click", () => void moNghiTrung());
const [m, l] = await Promise.all([act(() => api<Api.PartyMetaResponse>("/api/parties/meta")), act(() => api<Api.LocationListResponse>("/api/locations"))]);
if (m) meta = m;
if (l) locations = l.locations;
replaceChildren(byId("role"), h("option", { value: "" }, "Tất cả"), ...meta.roleTypes.map((t) => h("option", { value: t.code }, t.name)));
replaceChildren(byId("location"), h("option", { value: "" }, "Tất cả"), ...locations.filter((x) => x.active).map((x) => h("option", { value: x.id }, x.name)));
chinhSach = await taiChinhSach();
for (const th of document.querySelectorAll<HTMLElement>("th[data-cot]")) anPhanTu(anCot(th.dataset.cot ?? ""), th);
await search();
// ADR-0126: hàng chờ yêu cầu xoá + ảnh hết lý do giữ (mở lười). Bước 1 khung chung (N10): dựng SAU lần tìm đầu — khối nằm dưới danh sách, dựng trước thì danh sách về đẩy nó (nhảy bố cục).
if (can(me, "party.erasure.process")) dungKhoiPhieuXoa(byId("phieu-xoa"), me);
// Mở thẳng một hồ sơ theo ?id= (màn 06 "Giấy tờ sắp hết hạn" bấm dòng người → hồ sơ ở Danh bạ). Máy chủ kiểm quyền và id như mọi lần mở hồ sơ.
const moTheoId = new URLSearchParams(location.search).get("id");
if (moTheoId) await openDetail(moTheoId);
