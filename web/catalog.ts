import { can, dungManHepDichVu, holdsPartner, isOffice, type PermissionHolder } from "../src/shared/permissions";
import { ApiError, api, type CatalogAdminItem, type PaxCode, type Api } from "./api";
import { byId, h, replaceChildren } from "./dom";
import { khopChuTim } from "../src/shared/loc-dich-vu-kho";
import { trangThaiHeThong } from "./trang-thai-he-thong";
import { nhoKhoi } from "./giu-khoi";
import { grouped, parseMoney, vnd } from "./format";
import { PAX_LABEL, PAX_ORDER } from "../src/shared/order-lines";
import { unitLabel } from "../src/shared/service-form";
import { parseUnit } from "../src/shared/order-lines";
import { GHI_CHU_TOI_DA, kiemDichVu } from "../src/shared/sua-dich-vu";
import { CHUA_PHAN_LOAI_TEN, dongLichSuNhom } from "../src/shared/lich-su-nhom";
import { CHE_DO_DUA_DON, type CheDoDuaDon } from "../src/shared/chang-mac-dinh";
import { QUY_TAC_DUA_DON, type QuyTacDuaDon } from "../src/shared/dua-don-dich-vu";
import { dongLichSuMauChang, nhanCheDoCua } from "../src/shared/lich-su-mau-chang";
import { canhBaoDoiNhom } from "../src/shared/dac-diem-hien-thi";
import { dongPhuDichVu, tomTatNhom, trangThaiDichVu, type TrangThaiDichVu } from "../src/shared/catalog-dong";
import { cauHoiNgungBan, caNhomCanKiem, kiemVeCua, nhanNguonKiemVe } from "../src/shared/dich-vu-kiem-ve";
import { hoiXacNhan, moBangTruot } from "./bang-truot";
import { MO_TA_TOI_DA, TEN_TOI_DA } from "../src/shared/chi-tiet-dich-vu";
import { ANH_TOI_DA_BYTE, CANH_DAI_ANH_DICH_VU, CAU_ANH_QUA_CO, CAU_ANH_SAI_LOAI } from "../src/shared/anh-dich-vu";
import { nhanLoaiTep } from "../src/shared/tep-dinh-kem";
import { maBase64 } from "../src/shared/tep-hien-thi";
import { thuNhoAnh } from "./thu-nho-anh";
import { taoCoVe, type CoVe } from "./catalog-co-ve";
import { taoTraSauDichVu, type TraSauDichVu } from "./catalog-tra-sau-dich-vu";
import { taoTraLucCheckinDv, type TraLucCheckinDv } from "./catalog-tra-luc-checkin";
import { taoNgungBanNgay, type NgungBanNgay } from "./ngung-ban-ngay";
import { taoGiaMuaVu, type GiaMuaVu, type QuyenGiaMuaVu } from "./gia-mua-vu";
import { quyenChinhSachGia, taoChinhSachGia, type ChinhSachGiaNut } from "./chinh-sach-gia";
import { taoKiemVe, veManHep } from "./catalog-kiem-ve";
import { nutViecDong } from "./viec-dong";
import { icon } from "./icons";
import { initShell, showError } from "./shell";
import { coNutXoaDichVu } from "../src/shared/du-lieu-da-xoa-hien-thi";
import { hopXoaCauHinh } from "./xoa-cau-hinh";
import { quyenXoaNhomDichVu } from "../src/shared/quyen-xoa";
import { hopXoaNhieuDichVu } from "./xoa-nhieu-dich-vu";
import { CHINH_SACH_DAY_DU, taiChinhSach, type ChinhSachUi } from "./chinh-sach-giao-dien";
import type { DiemDenDto } from "../src/shared/contracts";
import { diemDenLoc, hienBoLocDiemDen } from "../src/shared/diem-den";
import { docDiemDen } from "./diem-den-nho";
import { layDiemDen } from "./diem-den-tai";
import { boLocDiemDen, chonDiemDen, tenDiemDen } from "./o-diem-den";

const errorEl = byId("error");
const noticeEl = byId("notice");
const listCardsEl = byId("list-cards");
const qEl = byId<HTMLInputElement>("q");
const filterEl = byId<HTMLSelectElement>("filter");
/** ADR-0242 Đ2.1: «+ Thêm dịch vụ» ở đầu khối danh sách (màn đủ chỉ mở cho người giữ `admin.manage`; máy chủ kiểm lại). */
const themBtn = byId<HTMLButtonElement>("them-dv");
const nhomEl = byId("nhom-dv");
/** Khối dịch vụ và dải công tắc của nhóm đang chọn ở đầu khối (lô 2 DV-5). */
const dvKhoiEl = byId("dv-khoi");
const daiNhomEl = byId("dai-nhom");
/** ADR-0194 đợt 1: cột phụ (Nhóm, Đơn vị — nay là dòng phụ dưới tên dịch vụ) Toàn quyền có thể ẩn — chỉ hiển thị, dữ liệu vẫn theo quyền xem; lỗi tải = mặc định đầy đủ. Tải TRƯỚC lần vẽ đầu. */
let chinhSach: ChinhSachUi = CHINH_SACH_DAY_DU;
const anCot = (truong: string): boolean => chinhSach.an("danh-sach-dich-vu", truong);
const chonBarEl = byId("chon-bar");

const kiemVe = taoKiemVe(errorEl, () => {
  renderTuKiem();
  renderNhom();
  render();
});
/** Công tắc «Có vé» (ADR-0174 Đ4): `coVe` gán sau khi có `staff`, vẽ chỉ sau lúc đó. */
let coVe: CoVe;
/** Dấu «Trả sau theo dịch vụ» (ADR-0230 Đ1): gán sau khi có `staff` như `coVe`. */
let traSauDv: TraSauDichVu;
let traLucCheckinDv: TraLucCheckinDv; // ADR-0237
/** «Ngừng bán theo ngày» (ADR-0220 Đ5): gán sau khi có `staff` như `coVe`. */
let ngungNgay: NgungBanNgay;
/** «Giá mùa vụ» (ADR-0229 Đ9): gán sau khi có `staff` như `ngungNgay`. */
let giaMuaVu: GiaMuaVu;
/** «Chính sách giá» (ADR-0266): nút ở dòng nhóm; gán sau khi có `staff`. */
let chinhSachGiaNut: ChinhSachGiaNut;
/** Ô quyền giá mùa vụ — hỏi bảng quyền (Hiến chương 5.28); dùng cho cả màn hẹp. */
const quyenGiaMuaVu = (who: PermissionHolder): QuyenGiaMuaVu => {
  const vanPhong = isOffice(who) && !holdsPartner(who);
  return { dat: vanPhong && can(who, "catalog.seasonal.write"), duyet: vanPhong && can(who, "catalog.seasonal.approve"), tran: vanPhong && can(who, "catalog.seasonal.cap") };
};
/** Công tắc «Cần kiểm vé» của một dòng dịch vụ (ADR-0169 Đ4): vé đặt riêng hay đang theo nhóm thì câu phụ nói rõ. */
const oKiemVe = (it: CatalogAdminItem): HTMLElement => {
  const kv = kiemVeCua(it.code, it.groupCode, kiemVe.dongCo());
  return kiemVe.oKiemVe(it.code, tenCua(it), kv.can, nhanNguonKiemVe({ rieng: kv.rieng, coNhom: it.groupCode !== null }));
};
function renderTuKiem(): void {
  if (can(staff, "settings.ops")) replaceChildren(byId("kv-tu-kiem"), kiemVe.khoiTuKiem());
}

/**
 * Ngừng bán hỏi lại (B-5, chủ duyệt 9/11) — cùng hộp và CÙNG route với màn hẹp (`PUT /api/catalog/:code/ngung-ban`, ADR-0169 Đ5); Mở bán lại không hỏi.
 * ADR-0242 Đ2.3: `PATCH /api/catalog/:code` (lớp ghi đè cũ) nay trả 410 — không gọi nữa.
 */
async function doiBan(it: CatalogAdminItem, nut: HTMLButtonElement): Promise<void> {
  if (!it.hidden && !(await hoiXacNhan({ ...cauHoiNgungBan(tenCua(it)), opener: nut }))) return;
  const r = await act(() => api<Api.CatalogNgungBanResponse>(`/api/catalog/${encodeURIComponent(it.code)}/ngung-ban`, { method: "PUT", body: { ngungBan: !it.hidden } satisfies Api.CatalogNgungBanInput }));
  if (!r) return;
  items = items.map((x) => (x.code === r.code ? { ...x, hidden: r.ngungBan } : x));
  render();
}

let items: CatalogAdminItem[] = [];

// ---- Nhóm dịch vụ (ADR-0058 Đ4, Đ8 — Task A7) ----
type Nhom = Api.CatalogAdminGroupDto;
// ADR-0253 Đ1.6, Đ2.1, Đ2.7 (Task 5): danh sách điểm đến (tải ở `load`) và điểm đến đang lọc ("" = mọi). Có từ hai điểm đến (`hienBoLocDiemDen`) ⇒ bộ lọc ở đầu khối nhóm,
// ô «Điểm đến» trong form nhóm, tên điểm đến trên dòng nhóm, dòng nhắc «Chưa phân loại». Một điểm đến ⇒ không gì trong số đó.
let dsDD: DiemDenDto[] = [];
let locDD = "";
/** Mọi nhóm (cả nhóm tắt), xếp `sortOrder` rồi tên — nguồn: `GET /api/catalog/groups`. */
let nhoms: Nhom[] = [];
/** Số dịch vụ không có nhóm hiện hành — máy chủ đếm CẢ dịch vụ ẩn / đã rời Sheet (nợ N-2: nhãn phải nói rõ để không lệch chip ở form đơn). */
let chuaPhanLoai = 0;
let nhomLoi = "";
/** Mã dịch vụ đang chọn để chuyển nhóm; `dangHien` = danh sách sau lọc của lần `render()` gần nhất (cho "Chọn tất cả đang hiện"). */
const chon = new Set<string>();
let dangHien: CatalogAdminItem[] = [];
/** Mã dịch vụ đang mở phần mở rộng (lô 2 DV-8) — giữ qua mỗi lần vẽ lại, vì gạt một công tắc của dòng là vẽ lại cả danh sách. */
const moRong = new Set<string>();
let demMoRong = 0;
/** Ô "Chuyển sang nhóm": "" = chưa chọn, `CHUA` = Chưa phân loại, còn lại mã nhóm. */
const CHUA = "-";
let nhomDich = "";
let chonLoi = "";
/** Tên người cho lịch sử nhóm và lịch sử mẫu đưa đón: `GET /api/staff` tải MỘT lần khi mở màn (lỗi → Map rỗng → "Người dùng cũ"). */
let tenNguoi: Promise<Map<string, string>> = Promise.resolve(new Map());
const LO_TOI_DA = 50; // = LO_GAN_TOI_DA của máy chủ (ADR-0058 Đ4); cũng là trần xoá nhiều dịch vụ (= TOI_DA_XOA_NHIEU)
/** Nút «Xoá N dịch vụ» (đặc tả 2026-12-07-xoa-nhieu-dich-vu): gán sau khi có `staff`. */
let duocXoaNhieu = false;

// ---- Đưa đón theo dịch vụ (bản vẽ M7 docs/design/2026-10-01-dua-don-hanh-khach/; ADR-0054 D10.1, ADR-0076) ----
/** Mẫu HIỆN HÀNH theo mã (`GET /api/van-chuyen/mau-chang`); mã vắng = Không đưa đón. `null` = chưa tải được → không vẽ chip (không đoán). */
let mauChang: Api.MauChangFormResponse["mauChang"] | null = null;
/** Nút "Đưa đón" chỉ cho người giữ `admin.manage` (Quản trị, Toàn quyền) — máy chủ kiểm lại ở `/api/van-chuyen/mau-chang/:code`. */
let duocSuaDuaDon = false;

const tenNhomCua = (it: CatalogAdminItem): string => (it.groupCode === null ? CHUA_PHAN_LOAI_TEN : (nhoms.find((g) => g.code === it.groupCode)?.name ?? CHUA_PHAN_LOAI_TEN));
const nhomDangDung = (): Nhom[] => nhoms.filter((g) => g.active);
const loiChu = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

const fail = (err: unknown) => showError(errorEl, err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");
async function act<T>(fn: () => Promise<T>): Promise<T | undefined> {
  showError(errorEl, null);
  try {
    return await fn();
  } catch (err) {
    fail(err);
    return undefined;
  }
}

/** Mọi trạng thái có huy hiệu của một dịch vụ, theo thứ tự ưu tiên (lô 2 DV-7; luật ở src/shared/catalog-dong.ts): phần tử đầu là huy hiệu chính của dòng. */
const trangThaiCua = (it: CatalogAdminItem): TrangThaiDichVu[] =>
  trangThaiDichVu({ hidden: it.hidden, supported: it.supported, ngungTheoNgay: ngungNgay.nhanDichVu(it.code, it.groupCode).length > 0 });

/**
 * Huy hiệu của một trạng thái dịch vụ. «Ngừng bán theo ngày» là huy hiệu của web/ngung-ban-ngay.ts (mang khoảng ngày), truyền vào qua `ngung`.
 * ADR-0242: bỏ «Không còn trong Sheet», «Sheet đã đổi giá», «Đang ghi đè giá» (Nền tảng là nguồn duy nhất).
 */
function huyHieuTrangThai(tt: TrangThaiDichVu, it: CatalogAdminItem, ngung: HTMLElement | undefined): HTMLElement | null {
  switch (tt) {
    case "da-ngung":
      return h("span", { class: "huy-hieu", "data-tong": "xam" }, icon("ban", 14), "Đã ngừng bán");
    case "don-vi":
      return h("span", { class: "huy-hieu", "data-tong": "cat", title: "Chỉ nhập tay được" }, icon("alertCircle", 14), `Đơn vị ${it.unit} chưa hỗ trợ`);
    case "ngung-ngay":
      return ngung ?? null;
    case "dang-ban":
      return h("span", { class: "huy-hieu", "data-tong": "la" }, icon("check", 14), "Đang bán");
  }
}

/**
 * Hàng việc của một dòng dịch vụ, cuối phần mở rộng: «Sửa» (ADR-0242 Đ2.2, thay «Sửa chi tiết» và «Ghi đè giá») là nút thật; các việc còn lại (Đưa đón, Ngừng bán /
 * Mở bán lại, Ngừng bán theo ngày, Trả sau theo dịch vụ, Trả lúc check-in, Giá mùa vụ, «Xoá» — ADR-0242 Đ3.1: không còn đòi ngừng bán trước, theo CHÍNH hàm quyền
 * của máy chủ) nằm trong bảng «⋯» như đợt D2.
 */
function viecDong(it: CatalogAdminItem): HTMLElement {
  const btn = (label: string, onclick: () => void, cap: "phu" | "loi" | "nguy-hiem" = "phu"): HTMLButtonElement => {
    const b = h("button", { type: "button", class: "nut", "data-cap": cap }, label) as HTMLButtonElement;
    b.addEventListener("click", onclick);
    return b;
  };
  let mo: HTMLButtonElement | null = null;
  const sua = btn("Sửa", () => moFormDichVu(it, sua));
  sua.dataset.action = "sua-dich-vu";
  mo = nutViecDong(tenCua(it), [
    duocSuaDuaDon && nutDuaDon(btn("Đưa đón", () => moDuaDon(it, mo)), it.code),
    btn(it.hidden ? "Mở bán lại" : "Ngừng bán", () => mo && void doiBan(it, mo), it.hidden ? "phu" : "nguy-hiem"),
    ngungNgay.nut("SERVICE", it.code, tenCua(it), "nut"),
    traSauDv.nut("SERVICE", it.code, tenCua(it), "nut"), traLucCheckinDv.nut("SERVICE", it.code, tenCua(it), "nut"),
    giaMuaVu.nut("SERVICE", it.code, tenCua(it), "nut"),
  ]);
  // ADR-0242 Đ3.1: «Xoá» hiện THẲNG trên dòng, cạnh «Sửa» (không giấu trong «⋯»); máy ngừng bán trong cùng lô Xoá.
  let xoa: HTMLButtonElement | null = null;
  if (coNutXoaDichVu(staff)) {
    xoa = btn("Xoá", () => xoa && hopXoaCauHinh({
      tieuDe: `Xoá dịch vụ ${tenCua(it)}?`, duong: `/api/catalog/${encodeURIComponent(it.code)}/xoa`, baoXong: `Đã xoá dịch vụ ${tenCua(it)}.`, opener: xoa, nguoi: staff, sauKhiXoa: load, // dịch vụ đã xoá rời danh sách
    }), "nguy-hiem");
    xoa.dataset.action = "xoa-dich-vu";
  }
  return h("div", { class: "hh-viec" }, sua, xoa, mo);
}

/** Hàng huy hiệu (hay hàng ô vé) xếp ngang, xuống dòng khi chật; không có gì thì không có hàng. */
const dongNhan = (ds: (HTMLElement | null | false)[]): HTMLElement | null => {
  const co = ds.filter((x): x is HTMLElement => !!x);
  return co.length ? h("div", { class: "kv-ngang" }, ...co) : null;
};

/**
 * Dòng dịch vụ (lô 2 DV-6, DV-7 — MỘT kiểu dòng ở mọi bề rộng, thay bảng tám cột và thẻ điện thoại): ô chọn, rồi nút mở chiếm phần chữ — tên (+ «Tên trên Sheet»),
 * dòng phụ «mã · đơn vị · giá có nhãn đủ · nhóm», MỘT huy hiệu chính, mũi tên. Bấm nút mở phần mở rộng tại chỗ (DV-8). Ô chọn và nút mở là anh em (không lồng phần tử bấm).
 * Đang xem một nhóm (ô lọc «nhom:…») thì dòng phụ không lặp tên nhóm.
 */
function card(it: CatalogAdminItem, f: string): HTMLElement {
  const tt = trangThaiCua(it);
  const id = `dv-mo-rong-${++demMoRong}`;
  const mo = moRong.has(it.code);
  const phu = dongPhuDichVu({ ma: it.code, donVi: anCot("unit") ? null : unitLabel(it.unit), nhom: anCot("groupCode") || f.startsWith("nhom:") ? null : tenNhomCua(it), supported: it.supported, prices: it.prices }, vnd);
  const chinh = huyHieuTrangThai(tt[0] ?? "dang-ban", it, ngungNgay.nhanDichVu(it.code, it.groupCode)[0]);
  const nut = h(
    "button",
    { type: "button", class: "dv-mo", "aria-expanded": String(mo), "aria-controls": id },
    h("span", { class: "dong-chu" }, h("strong", null, tenCua(it)), h("span", { class: "o-phu" }, phu)),
    h("span", { class: "dv-hh" }, chinh),
    icon("next", 20),
  ) as HTMLButtonElement;
  const rong = h("div", { id, class: "dv-mo-rong", "data-code-phu": it.code, hidden: !mo }, ...phanMoRong(it, tt));
  nut.addEventListener("click", () => {
    const moi = !moRong.has(it.code);
    if (moi) moRong.add(it.code);
    else moRong.delete(it.code);
    nut.setAttribute("aria-expanded", String(moi));
    rong.hidden = !moi;
  });
  return h("div", { class: "dong", "data-ngung": it.hidden ? "" : undefined, "data-code": it.code }, oChon(it), nut, rong);
}

/**
 * Phần mở rộng tại chỗ của dòng dịch vụ (lô 2 DV-8): MỌI huy hiệu (cả huy hiệu chính — không huy hiệu nào mất khi trạng thái chồng nhau), ô vé (Cần kiểm vé, Có vé, Vé
 * do ai phát, Hotline trên vé — để tại chỗ, không đưa vào bảng trượt: hộp hỏi lại không mở chồng bảng), rồi «Sửa» và «⋯».
 */
function phanMoRong(it: CatalogAdminItem, tt: readonly TrangThaiDichVu[]): (HTMLElement | null)[] {
  return [
    dongNhan([
      ...tt.filter((x) => x !== "ngung-ngay").map((x) => huyHieuTrangThai(x, it, undefined)),
      ...ngungNgay.nhanDichVu(it.code, it.groupCode),
      ...giaMuaVu.nhanDichVu(it.code, it.groupCode),
      chipDuaDon(it), chipQuyTac(it),
      ...traSauDv.nhanDichVu(it.code, it.groupCode), ...traLucCheckinDv.nhanDichVu(it.code, it.groupCode),
    ]),
    dongNhan([oKiemVe(it), coVe.oDichVu(it.code, tenCua(it))]),
    viecDong(it),
  ];
}

function render(): void {
  const q = qEl.value;
  const f = filterEl.value;
  const shown = items.filter((it) => {
    if (!khopChuTim([it.code, it.name], q)) return false; // bỏ dấu: gõ «hai san» vẫn ra «hải sản»
    if (f === "kiem-ve") return kiemVeCua(it.code, it.groupCode, kiemVe.dongCo()).can;
    if (f === "hidden") return it.hidden;
    if (f.startsWith("nhom:")) return (it.groupCode ?? "") === f.slice("nhom:".length); // "nhom:" = Chưa phân loại
    return !locDD || it.diemDen === locDD; // ADR-0253: lọc theo điểm đến (dịch vụ chưa phân loại tính về điểm đến mặc định — máy chủ đã tính sẵn)
  });
  dangHien = shown;
  renderDauKhoiDv(f);
  replaceChildren(listCardsEl, ...shown.map((it) => card(it, f)), shown.length === 0 && h("p", { class: "empty" }, "Không có dịch vụ nào khớp."));
  renderChon();
  // Dòng nhóm đang chọn đi theo ô lọc (DV-5): đổi ô lọc ở bất cứ đâu — chọn «Tất cả» là bỏ chọn nhóm — thì dấu «đang chọn» đổi theo.
  for (const b of nhomEl.querySelectorAll<HTMLElement>("button[data-loc]")) {
    if (b.dataset.loc === f) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  }
}

/** Ô chọn một dịch vụ, đầu dòng, anh em với nút mở dòng (không lồng). Vùng bấm là cả nhãn ≥ 44px. */
function oChon(it: CatalogAdminItem): HTMLElement {
  const cb = h("input", { type: "checkbox", class: "chon-dv", "data-code": it.code, checked: chon.has(it.code), "aria-label": `Chọn ${it.code}` });
  cb.addEventListener("change", () => {
    if (cb.checked) chon.add(it.code);
    else chon.delete(it.code);
    chonLoi = "";
    renderChon();
  });
  return h("label", { class: "chon-o" }, cb);
}

/** Thanh chọn nhiều: "Chọn tất cả đang hiện", "Đã chọn N dịch vụ", ô nhóm đích, "Chuyển N dịch vụ" (≤ 50 một lần — quá thì nút báo, không gửi). */
function renderChon(): void {
  const n = chon.size;
  const tatCa = dangHien.length > 0 && dangHien.every((it) => chon.has(it.code));
  const het = h("input", { id: "chon-het", type: "checkbox", checked: tatCa, disabled: dangHien.length === 0 });
  het.addEventListener("change", () => {
    if (tatCa) for (const it of dangHien) chon.delete(it.code);
    else for (const it of dangHien) chon.add(it.code);
    chonLoi = "";
    render();
  });
  const nhanHet = h("label", { class: "chon-o chon-het" }, het, `Chọn tất cả đang hiện (${dangHien.length})`);
  const dem = h("span", { id: "chon-dem", class: "chon-dem", role: "status" }, n > 0 ? `Đã chọn ${n} dịch vụ` : "");
  if (n === 0) {
    replaceChildren(chonBarEl, nhanHet, dem);
    return;
  }
  const dich = h(
    "select",
    { id: "chuyen-nhom", class: "o" },
    h("option", { value: "" }, "Chọn nhóm…"),
    ...nhomDangDung().map((g) => h("option", { value: g.code }, g.name)),
    h("option", { value: CHUA }, CHUA_PHAN_LOAI_TEN),
  );
  dich.value = [...dich.options].some((o) => o.value === nhomDich) ? nhomDich : "";
  const loiEl = h("div", { class: "alert chon-loi", role: "alert", hidden: !chonLoi }, chonLoi);
  dich.addEventListener("change", () => {
    nhomDich = dich.value;
    chonLoi = "";
    showError(loiEl, null);
  });
  const quaTran = n > LO_TOI_DA;
  // Phụ, không phải nút nền đặc (trần một nút nền đặc mỗi màn, ADR-0234; từ lô 2 cả «Đồng bộ ngay từ Google Sheet» cũng là nút phụ như bản vẽ — trang không còn nút đặc).
  const nut = h("button", { id: "chuyen-nut", type: "button", class: "nut", "data-cap": "phu", disabled: quaTran }, quaTran ? `Tối đa ${LO_TOI_DA} dịch vụ một lần` : `Chuyển ${n} dịch vụ`);
  nut.addEventListener("click", () => void chuyenNhom(nut));
  // Xoá nhiều dịch vụ (đặc tả 2026-12-07-xoa-nhieu-dich-vu): chỉ người giữ ô `data.trash.bulk` (Quản trị hệ thống); máy chủ kiểm lại ở từng dịch vụ.
  const xoaNhieu = duocXoaNhieu && h("button", { id: "xoa-nhieu-dv", type: "button", class: "nut", "data-cap": "phu", "data-tong": "nguy-hiem", "data-action": "xoa-nhieu-dich-vu", disabled: quaTran }, `Xoá ${n} dịch vụ`);
  if (xoaNhieu) {
    xoaNhieu.addEventListener("click", () => {
      const ds = items.filter((it) => chon.has(it.code)).map((it) => ({ code: it.code, ten: tenCua(it) }));
      hopXoaNhieuDichVu(ds, xoaNhieu, () => {
        chon.clear();
        void load();
      });
    });
  }
  const bo = h("button", { id: "bo-chon", type: "button", class: "nut", "data-cap": "loi" }, "Bỏ chọn");
  bo.addEventListener("click", () => {
    chon.clear();
    chonLoi = "";
    render();
  });
  replaceChildren(
    chonBarEl,
    nhanHet,
    dem,
    h("label", { class: "chon-dich" }, "Chuyển sang nhóm", dich),
    h("div", { class: "chon-nut" }, nut, xoaNhieu, bo),
    quaTran && h("p", { class: "muted chon-ghi" }, `Mỗi lần chuyển${duocXoaNhieu ? " hoặc xoá" : ""} tối đa ${LO_TOI_DA} dịch vụ — bỏ chọn bớt ${n - LO_TOI_DA} dịch vụ.`),
    loiEl,
  );
}

/**
 * ADR-0146 Đ3 «màn gán nhóm phải cảnh báo», ADR-0152 Đ4 (c) (kế hoạch T13): trước khi chuyển nhóm, tải luật bán + đặc điểm, dựng câu bằng hàm thuần `canhBaoDoiNhom`
 * (loại đối tác thôi / bắt đầu bị chặn, giá trị thừa hưởng đổi). Có câu ⇒ hỏi lại (`hoiXacNhan`, gọi từ trang); không tải được ⇒ câu «chưa kiểm được», vẫn hỏi.
 * Giao diện chỉ hỏi, máy chủ không ép. Tải mỗi lần bấm (không giữ bản cũ) để câu đúng với luật hiện hành.
 */
async function dongYDoiNhom(codes: readonly string[], nhomMoi: string | null, opener: HTMLElement, tieuDe: string): Promise<boolean> {
  const [luat, dm] = await Promise.all([
    api<Api.LuatBanListResponse>("/api/pricing/luat-ban").then((r) => r.luat, () => null),
    api<Api.CatalogDacDiemResponse>("/api/catalog/dac-diem").catch(() => null),
  ]);
  const cau = canhBaoDoiNhom({ luat, dm, codes, nhomMoi });
  if (cau === null) return true;
  return hoiXacNhan({ tieuDe, hauQua: cau, nhanNguyHiem: "Vẫn chuyển", nhanGiu: "Không chuyển", opener });
}

async function chuyenNhom(nut: HTMLButtonElement): Promise<void> {
  if (chon.size === 0 || chon.size > LO_TOI_DA) return; // quá trần: không gửi (máy chủ cũng chặn 400)
  if (nhomDich === "") {
    chonLoi = "Chọn nhóm đích trước.";
    renderChon();
    return;
  }
  const groupCode = nhomDich === CHUA ? null : nhomDich;
  const ten = groupCode === null ? CHUA_PHAN_LOAI_TEN : (nhoms.find((g) => g.code === groupCode)?.name ?? "");
  nut.disabled = true;
  noticeEl.hidden = true;
  if (!(await dongYDoiNhom([...chon], groupCode, nut, `Chuyển ${chon.size} dịch vụ sang ${ten}?`))) {
    nut.disabled = false;
    return;
  }
  try {
    const r = await api<Api.CatalogGroupAssignResponse>("/api/catalog/group-assignments", { method: "PUT", body: { codes: [...chon], groupCode } });
    chon.clear();
    chonLoi = "";
    noticeEl.textContent = `Đã chuyển ${r.doi} dịch vụ ${groupCode === null ? "về" : "sang nhóm"} ${ten}.${r.boQua > 0 ? ` ${r.boQua} dịch vụ đã ở sẵn nhóm này.` : ""}`;
    noticeEl.hidden = false;
    await load();
  } catch (err) {
    chonLoi = loiChu(err);
    renderChon();
  }
}

// ---- Khối "Nhóm dịch vụ" ----
function nutNhom(label: string, act: string, onclick: () => void, opts: { disabled?: boolean; aria?: string; cap?: "phu" | "loi" } = {}): HTMLButtonElement {
  const b = h("button", { type: "button", class: "nut", "data-cap": opts.cap, "data-act": act, disabled: opts.disabled ?? false, "aria-label": opts.aria }, label);
  b.addEventListener("click", () => {
    b.disabled = true; // chống bấm hai lần khi đang gửi; khối được dựng lại sau mỗi lần
    onclick();
  });
  return b;
}

/** «Xoá» một nhóm (ADR-0267 bản một) — chỉ dựng khi người xem có «Quyền xoá» và sửa được nhóm. Nhóm rời màn sau khi xoá (máy chủ lọc). */
function nutXoaNhom(g: Nhom, opener: () => HTMLElement | null): HTMLButtonElement {
  const b = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-act": "xoa-nhom" }, "Xoá") as HTMLButtonElement;
  b.addEventListener("click", () => hopXoaCauHinh({
    tieuDe: `Xoá nhóm ${g.name}?`, duong: `/api/catalog/groups/${encodeURIComponent(g.code)}/xoa`, baoXong: `Đã xoá nhóm ${g.name}.`, opener: opener() ?? b, nguoi: staff, sauKhiXoa: load,
  }));
  return b;
}

/**
 * Bảng trượt một ô tên nhóm (khung gốc, đợt D2 — thay ô đổi tên / thêm nhóm nằm ngay trong khối, để nút «Lưu» nền đặc không đứng cạnh nút chính của trang).
 * `gui` trả câu lỗi của máy chủ (400/409) hay `null` khi xong; lỗi thì bảng giữ nguyên chữ đã gõ và hiện câu lỗi.
 */
/** Giá trị form nhóm: tên; điểm đến (chỉ khi ô hiện — có từ hai điểm đến); dấu «Nhóm thuê xe» (ADR-0253 Đ2.7). */
interface GiaTriNhom { ten: string; diemDen: string | null; thueXe: boolean }
function moOTenNhom(o: { tieuDe: string; nhan: string; giaTri: string; diemDen: string; thueXe: boolean; nhanLuu: "Lưu" | "Lưu nhóm"; act: string; opener: HTMLElement; gui: (v: GiaTriNhom) => Promise<string | null> }): void {
  const oTen = h("input", { type: "text", class: "o", id: "nhom-ten-moi", maxLength: 40, autocomplete: "off" }) as HTMLInputElement;
  oTen.value = o.giaTri;
  // ADR-0253 Đ2.1: ô «Điểm đến» chỉ khi có từ hai điểm đến (kể cả đang tắt — nhóm được gán cho điểm đến chưa bật để chuẩn bị); Đ2.7: ô đánh dấu «Nhóm thuê xe».
  const oDD = hienBoLocDiemDen(dsDD) ? chonDiemDen({ id: "nhom-diem-den", ds: dsDD, giaTri: o.diemDen, onDoi: () => undefined }) : null;
  const oThueXe = h("input", { type: "checkbox", class: "o-tick", id: "nhom-thue-xe", checked: o.thueXe }) as HTMLInputElement;
  const loi = h("div", { id: "nhom-loi-bang", class: "alert", role: "alert", hidden: true });
  const luu = o.nhanLuu === "Lưu"
    ? (h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-act": o.act }, "Lưu") as HTMLButtonElement)
    : (h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-act": o.act }, "Lưu nhóm") as HTMLButtonElement);
  const huy = h("button", { type: "button", class: "nut", "data-cap": "loi", "data-act": o.act === "luu-moi" ? "huy-moi" : "huy-ten" }, "Huỷ") as HTMLButtonElement;
  const bang = moBangTruot({ title: o.tieuDe, opener: o.opener, body: [h("div", { class: "nhom-form" }, h("label", { for: "nhom-ten-moi" }, o.nhan), oTen,
    oDD ? h("label", { for: "nhom-diem-den" }, "Điểm đến") : null, oDD,
    h("label", { class: "check" }, oThueXe, "Nhóm thuê xe"), loi)], foot: [huy, luu] });
  if (!bang) return;
  const gui = async (): Promise<void> => {
    luu.disabled = true;
    bang.setBusy(true);
    showError(loi, null);
    const cau = await o.gui({ ten: oTen.value.trim(), diemDen: oDD ? oDD.value : null, thueXe: oThueXe.checked });
    bang.setBusy(false);
    luu.disabled = false;
    if (cau === null) bang.close(false);
    else showError(loi, cau);
  };
  huy.addEventListener("click", () => bang.close());
  luu.addEventListener("click", () => void gui());
  oTen.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void gui();
    }
  });
  queueMicrotask(() => oTen.focus());
}

function moDoiTen(g: Nhom, opener: HTMLElement): void {
  let dang = g;
  moOTenNhom({
    tieuDe: `Đổi tên nhóm ${g.name}`, nhan: `Tên mới cho nhóm ${g.name}`, giaTri: g.name, diemDen: g.diemDen, thueXe: g.laNhomThueXe, nhanLuu: "Lưu", act: "luu-ten", opener,
    gui: async (v) => {
      // Chỉ gửi khoá đã đổi (máy chủ: vắng = giữ) — đổi điểm đến, dấu thuê xe có nhật ký trước → sau ở máy chủ.
      const xong = await patchNhom(dang, {
        ...(v.ten !== dang.name ? { name: v.ten } : {}),
        ...(v.diemDen && v.diemDen !== dang.diemDen ? { diemDen: v.diemDen } : {}),
        ...(v.thueXe !== dang.laNhomThueXe ? { laNhomThueXe: v.thueXe } : {}),
      });
      const cau = xong ? null : nhomLoi;
      nhomLoi = "";
      await load();
      dang = nhoms.find((x) => x.code === dang.code) ?? dang; // 409: lần lưu sau mang mốc sửa mới
      return cau;
    },
  });
}

/**
 * Nút chọn một nhóm (lô 2 DV-5 — «trang nhóm» mà không thêm trang): bấm dòng nhóm thì ô lọc chuyển sang lựa chọn «Nhóm: ‹tên›» sẵn có (`loc` = giá trị ô lọc), khối
 * dịch vụ hiện tên nhóm và dải công tắc của nhóm, trang cuộn tới khối. Ô lọc là nơi giữ lựa chọn: chọn «Tất cả» (hay lọc khác) ở ô lọc là bỏ chọn nhóm. Mặc định khi mở
 * trang: không chọn nhóm (ô tìm vẫn tìm cả danh mục). Nút chiếm phần chữ của dòng; «⋯» của nhóm đứng cạnh, không lồng trong nút.
 */
function nutChonNhom(loc: string, chu: HTMLElement): HTMLButtonElement {
  const b = h("button", { type: "button", class: "dv-mo", "data-loc": loc, "aria-current": filterEl.value === loc ? "true" : undefined }, chu, icon("next", 20)) as HTMLButtonElement;
  b.addEventListener("click", () => {
    filterEl.value = loc;
    render();
    dvKhoiEl.scrollIntoView({ block: "start" });
    // Tiêu điểm theo tới tên khối (máy đọc màn hình đọc tên nhóm vừa chọn; phím Tab đi tiếp vào dải công tắc, ô tìm) — không ở lại dòng nhóm đã cuộn khuất phía trên.
    dvKhoiEl.querySelector<HTMLElement>("#dv-tieu-de")?.focus({ preventScroll: true });
  });
  return b;
}

/**
 * Dòng nhóm (lô 2 DV-3, theo bản vẽ): tên (+ «Đã tắt» và huy hiệu ngừng bán theo ngày / trả sau / trả lúc check-in / giá mùa vụ — chỉ khi có), chữ phụ tóm công tắc,
 * mũi tên, «⋯». Công tắc của nhóm không còn trên dòng: chúng ở dải đầu khối dịch vụ khi chọn nhóm (`renderDauKhoiDv`), nơi hộp hỏi lại vẫn mở được.
 */
function dongNhom(g: Nhom, i: number): HTMLElement {
  const truoc = nhoms[i - 1];
  const sau = nhoms[i + 1];
  let mo: HTMLButtonElement | null = null;
  const doiTen = nutNhom("Đổi tên", "doi-ten", () => {
    nhomLoi = "";
    doiTen.disabled = false;
    moDoiTen(g, mo ?? doiTen); // nút «Đổi tên» đã rời trang cùng bảng «⋯»: bảng đổi tên lấy «⋯» của dòng làm nút mở
  }, { aria: `Đổi tên nhóm ${g.name}`, cap: "phu" });
  // DV-4: «⋯» gom tám việc (bảy với Quản trị — không có «Trả sau theo dịch vụ»); «Đổi tên» dời từ dòng vào; «Trả lúc check-in» (ADR-0237) bản vẽ thiếu nhưng phải giữ.
  mo = nutViecDong(g.name, [
    doiTen,
    ngungNgay.nut("GROUP", g.code, g.name, "nut"),
    traSauDv.nut("GROUP", g.code, g.name, "nut"), traLucCheckinDv.nut("GROUP", g.code, g.name, "nut"),
    giaMuaVu.nut("GROUP", g.code, g.name, "nut"),
    chinhSachGiaNut.nut(g.code, g.name, "nut"),
    nutNhom("Lên", "len", () => truoc && void doiCho(g, truoc), { disabled: !truoc, aria: `Đưa nhóm ${g.name} lên` }),
    nutNhom("Xuống", "xuong", () => sau && void doiCho(g, sau), { disabled: !sau, aria: `Đưa nhóm ${g.name} xuống` }),
    g.active
      ? nutNhom("Tắt", "tat", () => void doiNhom(g, { active: false }), { aria: `Tắt nhóm ${g.name}` })
      : nutNhom("Bật", "bat", () => void doiNhom(g, { active: true }), { aria: `Bật nhóm ${g.name}` }),
    quyenXoaNhomDichVu(staff).duoc && nutXoaNhom(g, () => mo), // ADR-0267 bản một: máy chủ tự tắt nhóm trong lô Xoá; còn vướng ⇒ hộp hiện nguyên câu 409
  ]);
  const nhan = [
    !g.active && h("span", { class: "huy-hieu", "data-tong": "xam" }, icon("ban", 14), "Đã tắt"),
    ...ngungNgay.nhanNhom(g.code),
    ...traSauDv.nhanNhom(g.code), ...traLucCheckinDv.nhanNhom(g.code),
    ...giaMuaVu.nhanNhom(g.code),
  ].filter((x): x is HTMLElement => !!x);
  const tom0 = tomTatNhom({ soDichVu: g.soDichVu, duaDon: g.transferEnabled, canKiem: caNhomCanKiem(g.code, kiemVe.dongCo()), ve: coVe.tomTatNhom(g.code) });
  const tom = hienBoLocDiemDen(dsDD) ? `${tenDiemDen(dsDD, g.diemDen)} · ${tom0}` : tom0; // ADR-0253: tên điểm đến của nhóm khi có từ hai
  return h(
    "div",
    { class: "dong nhom-dong", "data-nhom": g.code, "data-ngung": g.active ? undefined : "" },
    // Hàng huy hiệu là `span` vì nằm trong nút chọn nhóm (nút chỉ chứa phần tử dòng chữ).
    nutChonNhom(`nhom:${g.code}`, h("span", { class: "dong-chu" }, h("strong", { class: "nhom-ten" }, g.name), h("span", { class: "o-phu" }, tom), nhan.length > 0 && h("span", { class: "kv-ngang" }, ...nhan))),
    mo,
  );
}

/** Công tắc «Cần kiểm vé» của cả nhóm (ADR-0169 Đ4) kèm chữ «Bật» / «Tắt» — ở dải công tắc của nhóm đang chọn. */
function congTacKiemVeNhom(g: Nhom): HTMLElement {
  const bat = caNhomCanKiem(g.code, kiemVe.dongCo());
  return h("div", { class: "nhom-dua-don" }, h("span", { class: "nhom-so" }, "Cần kiểm vé"), kiemVe.congTacNhom(g.code, g.name, bat), h("span", { class: "nhom-so", "aria-hidden": "true" }, bat ? "Bật" : "Tắt"));
}

/**
 * Đầu khối dịch vụ theo nhóm đang chọn (lô 2 DV-5; ô lọc «nhom:‹mã›»): tên khối «Dịch vụ trong nhóm «‹tên›»» (chữ chờ chủ chọn — bản vẽ) và dải công tắc của nhóm, dùng
 * nguyên các công tắc cũ của dòng nhóm (Có đưa đón, Cần kiểm vé, Có vé, Vé do ai phát). Dải nằm trên trang (không trong bảng trượt) nên các hộp hỏi lại của công tắc vẫn mở
 * được và công tắc tự vẽ lại sau khi lưu. «Chưa phân loại» không có công tắc nhóm. Không chọn nhóm thì khối không có tên, không có dải.
 */
function renderDauKhoiDv(f: string): void {
  const ma = f.startsWith("nhom:") ? f.slice("nhom:".length) : null;
  const g = ma ? (nhoms.find((x) => x.code === ma) ?? null) : null;
  const ten = ma === null ? null : ma === "" ? CHUA_PHAN_LOAI_TEN : (g?.name ?? null);
  dvKhoiEl.querySelector(":scope > .khoi-dau")?.remove();
  if (ten === null) dvKhoiEl.removeAttribute("aria-labelledby");
  else {
    dvKhoiEl.prepend(h("header", { class: "khoi-dau" }, h("h2", { id: "dv-tieu-de", tabindex: "-1" }, `Dịch vụ trong nhóm «${ten}»`)));
    dvKhoiEl.setAttribute("aria-labelledby", "dv-tieu-de");
  }
  replaceChildren(daiNhomEl, ...(g ? [congTacDuaDon(g), congTacKiemVeNhom(g), coVe.oNhom(g.code, g.name), coVe.oNguonVeNhom(g.code, g.name)] : []));
  daiNhomEl.hidden = g === null;
}

/**
 * Công tắc «Có đưa đón» của nhóm (ADR-0118 Đ1, Đ5): TẮT thì dịch vụ của nhóm không còn khối Đưa đón ở form Tạo đơn và máy chủ không nhận chặng mới
 * (chặng cũ vẫn xem và đóng được). Bấm = PATCH `transferEnabled`; chữ «Bật» / «Tắt» đi kèm để không chỉ dựa vào màu.
 */
function congTacDuaDon(g: Nhom): HTMLElement {
  const nut = h(
    "button",
    { type: "button", role: "switch", class: "dp-switch", "aria-checked": String(g.transferEnabled), "aria-label": `Có đưa đón — nhóm ${g.name}`, "data-action": "dua-don" },
    h("span", { class: "dp-switch-knob", "aria-hidden": "true" }),
  );
  nut.addEventListener("click", () => void doiNhom(g, { transferEnabled: !g.transferEnabled }));
  return h("div", { class: "nhom-dua-don" }, h("span", { class: "nhom-so" }, "Có đưa đón"), nut, h("span", { class: "nhom-so", "aria-hidden": "true" }, g.transferEnabled ? "Bật" : "Tắt"));
}

function renderNhom(): void {
  // DV-10: «+ Thêm nhóm» là nút lối chữ như bản vẽ, vẫn ở đầu khối bên phải; giữ dấu «+» (bảng động từ → cấp nút xét từ đầu chữ).
  const them = h("button", { id: "nhom-them", type: "button", class: "nut", "data-cap": "loi" }, "+ Thêm nhóm") as HTMLButtonElement;
  them.addEventListener("click", () => {
    nhomLoi = "";
    moOTenNhom({ tieuDe: "Thêm nhóm", nhan: "Tên nhóm mới (tối đa 40 ký tự)", giaTri: "", diemDen: locDD || (dsDD.find((d) => d.macDinh)?.ma ?? ""), thueXe: false, nhanLuu: "Lưu nhóm", act: "luu-moi", opener: them, gui: themNhom });
  });
  const hai = hienBoLocDiemDen(dsDD);
  const locEl = boLocDiemDen({ id: "nhom-loc-diem-den", ds: dsDD, giaTri: locDD, lop: "khoi-loc", onDoi: (m) => {
    locDD = m;
    renderNhom();
    render();
  } });
  const nhomHien = locDD ? nhoms.filter((g) => g.diemDen === locDD) : nhoms;
  replaceChildren(
    nhomEl,
    h("header", { class: "khoi-dau" }, h("h2", { id: "nhom-dv-tieu-de" }, "Nhóm dịch vụ")),
    h("div", { class: "khoi-viec", "data-cho": "dau" }, them),
    locEl, // bộ lọc đứng riêng (.khoi-loc): hẹp ⇒ hàng dưới tiêu đề, rộng ⇒ cùng hàng tiêu đề (public/app.css)
    h("p", { class: "khoi-mo-ta" }, "Nhóm giúp người lập đơn lọc nhanh dịch vụ. Muốn xoá nhóm: chuyển hết dịch vụ sang nhóm khác trước."),
    // ADR-0253 bản thiết kế mục 4.5: có từ hai điểm đến thì nhắc số dịch vụ chưa xếp nhóm (đang tính về điểm đến mặc định).
    hai && chuaPhanLoai > 0
      ? h("p", { class: "khoi-mo-ta", "data-nhac": "chua-phan-loai" }, `${chuaPhanLoai} dịch vụ «${CHUA_PHAN_LOAI_TEN}» đang tính vào điểm đến ${dsDD.find((d) => d.macDinh)?.ten ?? ""}. Xếp nhóm để dịch vụ đi đúng điểm đến.`)
      : null,
    h("div", { id: "nhom-loi", class: "alert", role: "alert", hidden: !nhomLoi }, nhomLoi),
    h(
      "div",
      { class: "ds-dong" },
      ...nhomHien.map((g) => dongNhom(g, nhoms.indexOf(g))),
      // Dòng cuối: dịch vụ chưa có nhóm — bấm để xem chúng (lọc «Chưa phân loại»). Số máy chủ đếm cả dịch vụ ẩn / đã rời Sheet (nợ N-2) nên chữ nói rõ.
      h("div", { id: "nhom-chua", class: "dong" }, nutChonNhom("nhom:", h("span", { class: "dong-chu" }, h("strong", null, CHUA_PHAN_LOAI_TEN), h("span", { class: "o-phu" }, `${chuaPhanLoai} dịch vụ (kể cả dịch vụ đã ngừng bán)`)))),
    ),
  );
}

/**
 * Ô lọc: sau các lựa chọn sẵn có thêm nhóm "Nhóm dịch vụ" — "Nhóm: <tên>" của MỌI nhóm (nhóm đã tắt kèm «(đã tắt)», để chọn được dòng nhóm đã tắt — lô 2 DV-5)
 * + "Chưa phân loại". Nhóm đã chọn không còn → "Tất cả".
 */
function renderLoc(): void {
  const cu = filterEl.value;
  for (const og of filterEl.querySelectorAll("optgroup")) og.remove();
  filterEl.append(
    h(
      "optgroup",
      { label: "Nhóm dịch vụ" },
      ...nhoms.map((g) => h("option", { value: `nhom:${g.code}` }, g.active ? `Nhóm: ${g.name}` : `Nhóm: ${g.name} (đã tắt)`)),
      h("option", { value: "nhom:" }, CHUA_PHAN_LOAI_TEN),
    ),
  );
  filterEl.value = [...filterEl.options].some((o) => o.value === cu) ? cu : "";
}

/** Thêm nhóm: trả câu lỗi của máy chủ, hay `null` khi xong. Thành công hay không đều tải lại danh mục. */
async function themNhom(v: GiaTriNhom): Promise<string | null> {
  let cau: string | null = null;
  try {
    await api<Api.CatalogGroupResponse>("/api/catalog/groups", { method: "POST", body: { name: v.ten, ...(v.diemDen ? { diemDen: v.diemDen } : {}), ...(v.thueXe ? { laNhomThueXe: true } : {}) } });
    nhomLoi = "";
  } catch (err) {
    cau = loiChu(err);
  }
  await load();
  return cau;
}

/** PATCH một nhóm kèm mốc sửa gần nhất (khoá lạc quan). 409 / 400 → hiện đúng câu tiếng Việt của máy chủ. */
async function patchNhom(g: Nhom, body: { name?: string; sortOrder?: number; active?: boolean; transferEnabled?: boolean; diemDen?: string; laNhomThueXe?: boolean }): Promise<boolean> {
  try {
    await api<Api.CatalogGroupResponse>(`/api/catalog/groups/${encodeURIComponent(g.code)}`, { method: "PATCH", body: { expectedUpdatedAt: g.updatedAt, ...body } });
    return true;
  } catch (err) {
    nhomLoi = loiChu(err);
    return false;
  }
}

async function doiNhom(g: Nhom, body: { name?: string; active?: boolean; transferEnabled?: boolean }, khiXong?: () => void): Promise<void> {
  if (await patchNhom(g, body)) {
    nhomLoi = "";
    khiXong?.();
  }
  await load();
}

/** Lên / Xuống: đổi `sortOrder` của hai nhóm kề nhau (hai PATCH, mỗi cái mang mốc của chính nhóm đó); lỗi giữa chừng → vẫn tải lại để thấy trạng thái thật. */
async function doiCho(a: Nhom, b: Nhom): Promise<void> {
  // Hai nhóm trùng thứ tự (hiếm): đặt `a` lệch một bậc về phía `b` thay vì đổi chỗ vô hiệu.
  const lenTren = nhoms.indexOf(b) < nhoms.indexOf(a);
  const thuA = a.sortOrder === b.sortOrder ? Math.max(0, b.sortOrder + (lenTren ? -1 : 1)) : b.sortOrder;
  if (await patchNhom(a, { sortOrder: thuA })) {
    if (a.sortOrder === b.sortOrder || (await patchNhom(b, { sortOrder: a.sortOrder }))) nhomLoi = "";
  }
  await load();
}

// ---- Thêm / Sửa dịch vụ (ADR-0242 Đ2): Nền tảng là nguồn duy nhất — tên, giá, đơn vị sửa ngay ở đây. Máy chủ kiểm lại quyền admin.manage. ----
const tenCua = (it: CatalogAdminItem): string => it.tenHienThi ?? it.name;

/** Chuẩn bị ảnh đại diện trên máy: thu nhỏ (cạnh dài ≤ CANH_DAI_ANH_DICH_VU, JPG, bỏ thông tin ẩn); không thu nhỏ được thì gửi nguyên tệp JPG/PNG. Máy chủ kiểm lại. */
async function chuanBiAnh(f: File): Promise<{ noiDung: string } | { loi: string }> {
  const loai = nhanLoaiTep(new Uint8Array(await f.slice(0, 16).arrayBuffer()));
  const nho = await thuNhoAnh(f, CANH_DAI_ANH_DICH_VU);
  const bytes = nho ?? (loai === "jpg" || loai === "png" ? new Uint8Array(await f.arrayBuffer()) : null);
  if (!bytes) return { loi: CAU_ANH_SAI_LOAI };
  if (bytes.length > ANH_TOI_DA_BYTE) return { loi: CAU_ANH_QUA_CO };
  return { noiDung: maBase64(bytes) };
}

/** Khối «Ảnh đại diện» của bảng «Sửa dịch vụ» (ADR-0201 Đ3): xem ảnh hiện có, chọn ảnh mới là tải lên ngay, gỡ ảnh. */
function khoiAnh(it: CatalogAdminItem, loi: HTMLElement): HTMLElement {
  const xem = h("img", { class: "ct-anh", alt: `Ảnh đại diện của ${tenCua(it)}`, hidden: !it.anh, ...(it.anh ? { src: it.anh } : {}) }) as HTMLImageElement;
  const trong = h("p", { class: "muted", hidden: !!it.anh }, "Chưa có ảnh đại diện.");
  const chon = h("input", { type: "file", accept: "image/jpeg,image/png,image/heic,image/heif,.heic,.heif", id: "ct-anh-tep" }) as HTMLInputElement;
  const go = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "ct-go-anh", hidden: !it.anh }, "Gỡ ảnh") as HTMLButtonElement;
  const gui = async (noiDung: string | null) => {
    loi.hidden = true;
    chon.disabled = go.disabled = true;
    try {
      const r = await api<Api.CatalogChiTietResponse>(`/api/catalog/${encodeURIComponent(it.code)}/anh`, { method: "PUT", body: { noiDung } });
      items = items.map((x) => (x.code === it.code ? { ...x, anh: r.anh } : x));
      it = { ...it, anh: r.anh };
      if (r.anh) xem.src = r.anh;
      xem.hidden = go.hidden = !r.anh;
      trong.hidden = !!r.anh;
    } catch (err) {
      loi.textContent = loiChu(err);
      loi.hidden = false;
    } finally {
      chon.disabled = go.disabled = false;
      chon.value = "";
    }
  };
  chon.addEventListener("change", async () => {
    const f = chon.files?.[0];
    if (!f) return;
    const p = await chuanBiAnh(f);
    if ("loi" in p) {
      loi.textContent = p.loi;
      loi.hidden = false;
      chon.value = "";
      return;
    }
    await gui(p.noiDung);
  });
  go.addEventListener("click", () => void gui(null));
  return h("div", { "data-khoi": "ct-anh" }, h("p", null, "Ảnh đại diện"), xem, trong, h("label", null, "Chọn ảnh mới (JPG, PNG; máy tự thu nhỏ)", chon), go);
}

/**
 * «Thêm dịch vụ» / «Sửa dịch vụ» (ADR-0242 Đ2): MỘT bảng trượt — tên, đơn vị tính (ô chọn), bốn giá, ba ghi chú, giá gốc phí đưa đón, mô tả; «Sửa» có thêm ảnh đại diện
 * (khối ảnh sẵn có, `PUT /api/catalog/:code/anh`), tóm tắt giá mùa vụ và nhóm. Luật đầu vào là CHÍNH `kiemDichVu` của máy chủ (src/shared/sua-dich-vu.ts): trang kiểm trước
 * để báo sớm, máy chủ kiểm lại; lỗi của máy chủ (400, 409 «vừa được người khác sửa», 410 dịch vụ đã xoá) hiện đúng câu của máy chủ. Sửa gửi `expectedUpdatedAt`
 * (khoá lạc quan). `loiDau`: câu lỗi hiện sẵn khi mở lại sau lần đổi nhóm không thành.
 */
function moFormDichVu(it: CatalogAdminItem | null, opener: HTMLElement, loiDau?: string): void {
  const ten = h("input", { type: "text", class: "o", autocomplete: "off", maxlength: String(TEN_TOI_DA), id: "dv-ten" }) as HTMLInputElement;
  ten.value = it ? tenCua(it) : "";
  const donVi = oDonVi(it?.unit ?? null);
  const gia = new Map<PaxCode, HTMLInputElement>(PAX_ORDER.map((c) => [c, oTien(`dv-gia-${c}`, it ? it.prices[c] : null)]));
  const ghiChu = new Map(LOAI_GHI_CHU.map((c) => {
    const o = h("input", { type: "text", class: "o", autocomplete: "off", maxlength: String(GHI_CHU_TOI_DA), id: `dv-ghi-chu-${c}` }) as HTMLInputElement;
    o.value = it?.notes[c] ?? "";
    return [c, o] as const;
  }));
  const moiKhach = oTien("dv-phi-moi-khach", it?.phiDon.moiKhach ?? null);
  const xeRieng = oTien("dv-phi-xe-rieng", it?.phiDon.xeRieng ?? null);
  const moTa = h("textarea", { rows: 4, class: "o", "data-loai": "nhieu-dong", maxlength: String(MO_TA_TOI_DA), id: "dv-mo-ta" }) as HTMLTextAreaElement;
  moTa.value = it?.moTa ?? "";
  const loi = h("div", { class: "alert", role: "alert", hidden: !loiDau }, loiDau ?? "");
  const luu = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "dv-luu" }, "Lưu") as HTMLButtonElement;
  const nhomKhoi = h("div", { class: "nhom-sua" });
  const luoi = (...o: HTMLElement[]): HTMLElement => h("div", { class: "grid three" }, ...o);
  const bang = moBangTruot({
    title: it ? `Sửa dịch vụ: ${tenCua(it)}` : "Thêm dịch vụ",
    opener,
    body: [
      loi,
      h("p", { class: "muted" }, it ? `Mã: ${it.code} (không sửa được — đơn, vé, hoa hồng đều theo mã).` : "Mã dịch vụ do Nền tảng cấp khi lưu."),
      h("label", null, "Tên dịch vụ", ten),
      h("label", null, "Đơn vị tính", donVi),
      h("h3", null, "Giá bán (₫)"),
      h("p", { class: "muted" }, "Giá người lớn bắt buộc; để trống giá loại khách nào là không bán cho loại khách đó. Đơn đã lập giữ giá lúc lập."),
      luoi(...PAX_ORDER.map((c) => h("label", null, PAX_LABEL[c], gia.get(c)!))),
      h("h3", null, "Ghi chú cho khách"),
      luoi(...LOAI_GHI_CHU.map((c) => h("label", null, PAX_LABEL[c], ghiChu.get(c)!))),
      h("h3", null, "Giá gốc phí đưa đón (₫)"),
      h("p", { class: "muted" }, "Để trống = chưa có giá."),
      luoi(h("label", null, "Mỗi khách (đi chung)", moiKhach), h("label", null, "Xe riêng (cả chuyến)", xeRieng)),
      h("label", null, "Mô tả", moTa),
      it && khoiAnh(it, loi),
      it && giaMuaVu.tomTat(it.code, it.groupCode), // ADR-0229 Đ9: giá trên là giá gốc, chưa cộng mùa vụ
      it && nhomKhoi,
    ],
    foot: [luu],
  });
  if (!bang) return;
  luu.addEventListener("click", async () => {
    const k = kiemDichVu({
      ten: ten.value, donVi: donVi.value,
      gia: Object.fromEntries(PAX_ORDER.map((c) => [c, docTien(gia.get(c)!)])),
      ghiChu: Object.fromEntries(LOAI_GHI_CHU.map((c) => [c, ghiChu.get(c)!.value])),
      phiDon: { moiKhach: docTien(moiKhach), xeRieng: docTien(xeRieng) },
      moTa: moTa.value,
    });
    if (!k.ok) return showError(loi, k.cau);
    showError(loi, null);
    luu.disabled = true;
    bang.setBusy(true);
    try {
      const r = it
        ? await api<Api.CatalogItemResponse>(`/api/catalog/${encodeURIComponent(it.code)}`, { method: "PUT", body: { ...k.giaTri, expectedUpdatedAt: it.updatedAt } })
        : await api<Api.CatalogItemResponse>("/api/catalog", { method: "POST", body: k.giaTri });
      bang.setBusy(false);
      bang.close();
      noticeEl.textContent = it ? `Đã lưu dịch vụ ${tenCua(r.item)}.` : `Đã thêm dịch vụ ${tenCua(r.item)} (${r.item.code}).`;
      noticeEl.hidden = false;
      if (it) {
        items = items.map((x) => (x.code === r.item.code ? r.item : x));
        render();
      } else await load(); // dịch vụ mới: số «Chưa phân loại» của khối nhóm cũng đổi
    } catch (err) {
      bang.setBusy(false);
      luu.disabled = false;
      showError(loi, loiChu(err));
    }
  });
  if (it) renderNhomSua(nhomKhoi, it, bang, opener);
  queueMicrotask(() => ten.focus());
}

/** Đơn vị tính chọn được (đơn vị `parseUnit` tính được): theo người, theo nhóm 2–20 khách/lượt. Đơn vị đang có mà ngoài danh sách vẫn giữ làm một lựa chọn để không tự đổi. */
const DON_VI = ["perPax", ...Array.from({ length: 19 }, (_, i) => `per${i + 2}Pax`)];
function oDonVi(dangCo: string | null): HTMLSelectElement {
  const ds = dangCo !== null && !DON_VI.includes(dangCo) ? [...DON_VI, dangCo] : DON_VI;
  const o = h("select", { class: "o", id: "dv-don-vi" }, ...ds.map((u) => h("option", { value: u }, parseUnit(u).kind === "unknown" ? `${unitLabel(u)} (chưa tính được)` : unitLabel(u)))) as HTMLSelectElement;
  o.value = dangCo ?? "perPax";
  return o;
}
/** Ba loại khách có ghi chú (người lớn không có ghi chú riêng). */
const LOAI_GHI_CHU = ["child", "senior", "infant"] as const;
/** Ô tiền: số nguyên đồng, hiện có dấu nhóm nghìn khi gõ; để trống = `null`. */
function oTien(id: string, giaTri: number | null): HTMLInputElement {
  const el = h("input", { type: "text", class: "o", inputMode: "numeric", autocomplete: "off", id }) as HTMLInputElement;
  el.value = giaTri === null ? "" : grouped(giaTri);
  el.addEventListener("input", () => (el.value = el.value.trim() === "" ? "" : grouped(parseMoney(el.value))));
  return el;
}
const docTien = (el: HTMLInputElement): number | null => (el.value.trim() === "" ? null : parseMoney(el.value));

/** Lượt mở hộp sửa gần nhất — phản hồi lịch sử của lượt cũ (mở nhanh dịch vụ khác) bị bỏ. */
let luotSua = 0;

/** Phần "Nhóm dịch vụ" của hộp sửa: ô chọn nhóm (nhóm đang dùng + "Chưa phân loại") + "Đổi nhóm", rồi lịch sử nhóm (mới nhất trước). */
function renderNhomSua(khoi: HTMLElement, it: CatalogAdminItem, bang: NonNullable<ReturnType<typeof moBangTruot>>, opener: HTMLElement): void {
  const luot = ++luotSua;
  const chonNhom = h(
    "select",
    { id: "sua-nhom", class: "o" },
    ...nhoms.filter((g) => g.active || g.code === it.groupCode).map((g) => h("option", { value: g.code }, g.active ? g.name : `${g.name} (đã tắt)`)),
    h("option", { value: "" }, CHUA_PHAN_LOAI_TEN),
  );
  chonNhom.value = it.groupCode ?? "";
  const luu = h("button", { id: "sua-nhom-luu", type: "button", class: "nut", "data-cap": "phu" }, "Đổi nhóm");
  const loi = h("div", { class: "alert", role: "alert", hidden: true });
  const ds = h("ul", { id: "nhom-lich-su", class: "history" });
  const trangThai = h("p", { class: "muted" }, "Đang tải lịch sử nhóm…");
  luu.addEventListener("click", async () => {
    const moi = chonNhom.value === "" ? null : chonNhom.value;
    if (moi === it.groupCode) return;
    luu.disabled = true;
    showError(loi, null);
    // Hộp hỏi lại không mở khi còn một bảng trượt đang mở: đóng bảng «Sửa dịch vụ», hỏi, gửi, rồi mở lại bảng với dữ liệu mới (chữ đang gõ dở chưa lưu sẽ mất).
    bang.close(false);
    if (!(await dongYDoiNhom([it.code], moi, opener, "Đổi nhóm dịch vụ này?"))) {
      moFormDichVu(it, opener);
      return;
    }
    try {
      await api<Api.CatalogGroupAssignResponse>("/api/catalog/group-assignments", { method: "PUT", body: { codes: [it.code], groupCode: moi } });
    } catch (err) {
      moFormDichVu(it, opener, loiChu(err));
      return;
    }
    await load();
    const sau = items.find((x) => x.code === it.code);
    if (sau && luot === luotSua) moFormDichVu(sau, opener);
  });
  replaceChildren(
    khoi,
    h("h3", null, "Nhóm dịch vụ"),
    h("div", { class: "nhom-sua-hang" }, h("label", null, "Nhóm của dịch vụ này", chonNhom), luu),
    loi,
    h("h3", null, "Lịch sử nhóm"),
    trangThai,
    ds,
  );
  void (async () => {
    try {
      const [r, ten] = await Promise.all([api<Api.CatalogGroupHistoryResponse>(`/api/catalog/${encodeURIComponent(it.code)}/group-history`), tenNguoi]);
      if (luot !== luotSua) return;
      const dong = dongLichSuNhom(r.items, ten);
      trangThai.textContent = dong.length === 0 ? "Chưa có lần đổi nhóm nào." : "";
      trangThai.hidden = dong.length > 0;
      replaceChildren(ds, ...dong.map((x) => h("li", null, x)));
    } catch (err) {
      if (luot === luotSua) trangThai.textContent = `Chưa tải được lịch sử nhóm: ${loiChu(err)}`;
    }
  })();
}

// ---- Khung "Đưa đón" của một dịch vụ (bản vẽ M7). Mọi bề rộng: bảng trượt dùng chung (web/bang-truot.ts); máy tính (≥900px) lịch sử dạng bảng, hẹp hơn dạng danh sách. Mỗi lần lưu = MỘT BẢN ĐẦY ĐỦ (thân luôn mang đủ `mode`, `returnTimeHint`, `noiTraMacDinhId` — không dựa vào luật "khoá vắng =
// chép" của máy chủ dành cho màn cũ). Cột "Người đổi": `createdBy` (id tài khoản) ghép tên qua `GET /api/staff` như lịch sử nhóm (`tenNguoi`).
const rong = (): boolean => window.matchMedia("(min-width: 900px)").matches;
const THU_TU_CHE_DO: CheDoDuaDon[] = ["NONE", "ONE_WAY", "ROUND_TRIP"];

/** Huy hiệu chế độ ở dòng dịch vụ: Hai chiều, Một chiều (nền xanh nhạt) / Không đưa đón (xám). Chưa tải được mẫu → không huy hiệu. */
function chipDuaDon(it: CatalogAdminItem): HTMLElement | null {
  if (mauChang === null) return null;
  const mode = mauChang[it.code]?.mode;
  const chip = h("span", { class: "huy-hieu dd-chip", "data-tong": mode && mode !== "NONE" ? "bien" : "xam", "data-dua-don-chip": it.code }, icon("truck", 14), h("span", null, nhanCheDoCua(mode)));
  return chip;
}
/** ADR-0149 Đ1: chip ô «Được đón không» khi dịch vụ KHÔNG theo nhóm — «Không đón» (xám) / «Luôn đón» (xanh nhạt). Theo nhóm → không chip. */
function chipQuyTac(it: CatalogAdminItem): HTMLElement | null {
  if (it.transferRule === "GROUP") return null;
  return h("span", { class: "huy-hieu", "data-tong": it.transferRule === "NEVER" ? "xam" : "la", "data-quy-tac-chip": it.code }, icon(it.transferRule === "NEVER" ? "ban" : "check", 14), it.transferRule === "NEVER" ? "Không đón" : "Luôn đón");
}
function nutDuaDon(b: HTMLButtonElement, code: string): HTMLButtonElement {
  b.dataset.duaDon = code;
  return b;
}

/** Điểm danh mục ĐANG DÙNG cho ô "Nơi trả gợi ý" ("Tên · loại" như bản vẽ) — tải một lần khi mở khung đầu tiên. */
let diemTra: Promise<Api.LocationDto[]> | null = null;
const taiDiemTra = (): Promise<Api.LocationDto[]> =>
  (diemTra ??= api<Api.LocationListResponse>("/api/locations")
    .then((r) => r.locations.filter((l) => l.active).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "vi"))));

/** "1630" / "930" → "16:30" / "09:30" (bàn phím số của iPhone không có dấu hai chấm); chữ khác giữ nguyên để máy chủ báo lỗi bằng câu của nó. */
function chuanGio(raw: string): string {
  const v = raw.trim();
  const m = /^(\d{1,2})(\d{2})$/.exec(v);
  return m ? `${m[1]!.padStart(2, "0")}:${m[2]}` : v;
}

let luotDuaDon = 0;

function moDuaDon(it: CatalogAdminItem, opener: HTMLElement | null): void {
  const luot = ++luotDuaDon;
  const mayTinh = rong();
  let mode: CheDoDuaDon = mauChang?.[it.code]?.mode ?? "NONE";
  const loi = h("div", { class: "alert", role: "alert", hidden: true });
  const xong = h("p", { class: "dd-xong", role: "status" });
  // Ba lựa chọn — radio thật (bàn phím, trình đọc màn hình), cả thẻ là vùng bấm.
  const radio = new Map<CheDoDuaDon, HTMLInputElement>();
  const theCheDo = THU_TU_CHE_DO.map((m) => {
    const o = h("input", { type: "radio", name: `dd-che-do-${luot}`, value: m, "data-che-do": m });
    radio.set(m, o);
    o.addEventListener("change", () => {
      if (!o.checked) return;
      mode = m;
      ve();
    });
    return h("label", { class: "dd-che-do" }, o, h("span", { class: "dd-che-do-cham", "aria-hidden": "true" }), h("span", null, CHE_DO_DUA_DON[m]));
  });
  const idNhom = `dd-nhom-${luot}`;
  const oGio = h("input", { id: `dd-gio-${luot}`, type: "text", inputMode: "numeric", autocomplete: "off", placeholder: "Để trống nếu không có", "aria-describedby": `dd-gio-${luot}-goi-y` });
  const oNoiTra = h("select", { id: `dd-tra-${luot}`, "aria-describedby": `dd-tra-${luot}-goi-y` }, h("option", { value: "" }, "Không gợi ý"));
  const ghiNgung = h("p", { class: "muted dd-ghi", hidden: true });
  const truongGio = h("div", { class: "dd-o" }, h("label", { for: oGio.id }, "Giờ về gợi ý"), oGio, h("div", { id: `dd-gio-${luot}-goi-y`, class: "dd-goi-y" }, "Chỉ dùng khi Hai chiều"));
  const truongTra = h("div", { class: "dd-o" }, h("label", { for: oNoiTra.id }, "Nơi trả gợi ý"), oNoiTra, h("div", { id: `dd-tra-${luot}-goi-y`, class: "dd-goi-y" }, "Để trống nếu không gợi ý"), ghiNgung);
  const apDung = h("p", { class: "dd-ghi muted" }, "Áp dụng cho đơn lập từ bây giờ; đơn đã có không đổi.");
  const lichSuEl = h("div", { class: "dd-lich-su" }, h("p", { class: "muted" }, "Đang tải…"));
  const luu = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "dd-luu", disabled: true }, "Lưu thành bản mới");
  if (!mayTinh) luu.classList.add("dd-luu-day");
  function ve(): void {
    for (const [m, o] of radio) {
      o.checked = m === mode;
      o.closest("label")!.classList.toggle("dd-chon", m === mode);
    }
    truongGio.hidden = mode !== "ROUND_TRIP";
    truongTra.hidden = mode === "NONE";
  }
  let ten: ReadonlyMap<string, string> = new Map(); // tên người cho cột "Người đổi" — nạp cùng lúc với lịch sử
  function veLichSu(r: Api.MauChangLichSuResponse): void {
    const dong = dongLichSuMauChang(r.lichSu, ten);
    if (dong.length === 0) {
      replaceChildren(lichSuEl, h("h3", null, "Lịch sử"), h("p", { class: "muted" }, "Chưa có lần đổi nào."));
      return;
    }
    replaceChildren(
      lichSuEl,
      h("h3", null, "Lịch sử"),
      mayTinh
        ? h("table", { class: "dd-bang-ls" }, h("thead", null, h("tr", null, h("th", null, "Lúc"), h("th", null, "Người đổi"), h("th", null, "Cũ → mới"))),
          h("tbody", null, ...dong.map((d) => h("tr", null, h("td", { class: "dd-luc" }, d.luc), h("td", { class: "dd-ai" }, d.ai), h("td", null, d.doi)))))
        : h("ul", { class: "dd-ds-ls" }, ...dong.map((d) => h("li", null, h("span", { class: "dd-luc" }, `${d.luc} · ${d.ai}`), h("span", { class: "dd-doi" }, d.doi)))),
    );
  }
  const noiDung: HTMLElement[] = [
    khoiQuyTac(it, luot),
    h("div", { class: "dd-nhom" }, h("span", { id: idNhom, class: "dd-nhan" }, "Khi lập đơn có dịch vụ này (chọn một)"), h("div", { class: "dd-che-do-ds", role: "radiogroup", "aria-labelledby": idNhom }, ...theCheDo)),
    h("div", { class: "dd-o-luoi" }, truongGio, truongTra),
  ];
  ve();
  luu.addEventListener("click", () => void guiLuu());
  // Khung gốc (đợt D2): mọi bề rộng mở bảng trượt — khung #edit trên trang ở máy tính làm nút «Lưu thành bản mới» thành nút nền đặc thứ hai của trang.
  const moRa = moBangTruot({ title: mayTinh ? `Đưa đón: ${it.code} — ${it.name}` : `Đưa đón: ${it.name}`, body: [loi, ...noiDung, apDung, xong, lichSuEl], foot: [luu], opener });
  if (!moRa) return;
  const bang = moRa;
  bang.dialog.classList.add("dd-sheet");
  const conMo = () => luot === luotDuaDon && bang.dialog.isConnected;
  async function guiLuu(): Promise<void> {
    showError(loi, null);
    xong.textContent = "";
    const gio = chuanGio(oGio.value);
    const body = {
      mode,
      returnTimeHint: mode === "ROUND_TRIP" && gio !== "" ? gio : null,
      noiTraMacDinhId: mode === "NONE" || oNoiTra.value === "" ? null : oNoiTra.value,
    };
    luu.disabled = true;
    bang.setBusy(true);
    try {
      const r = await api<Api.MauChangLichSuResponse>(`/api/van-chuyen/mau-chang/${encodeURIComponent(it.code)}`, { method: "POST", body });
      capNhatMau(it.code, r);
      if (!conMo()) return;
      dien(r);
      xong.textContent = "Đã lưu bản mới.";
    } catch (err) {
      if (conMo()) showError(loi, loiChu(err));
    } finally {
      bang.setBusy(false);
      luu.disabled = false;
    }
  }
  function dien(r: Api.MauChangLichSuResponse): void {
    const hien = r.hienHanh;
    mode = hien?.mode ?? "NONE";
    oGio.value = hien?.returnTimeHint ?? "";
    const id = hien?.noiTraMacDinh?.dangDung ? hien.noiTraMacDinh.id : "";
    oNoiTra.value = [...oNoiTra.options].some((o) => o.value === id) ? id : "";
    const ngung = hien?.noiTraMacDinh && !hien.noiTraMacDinh.dangDung ? hien.noiTraMacDinh.ten : null;
    ghiNgung.hidden = ngung === null;
    ghiNgung.textContent = ngung === null ? "" : `Nơi trả gợi ý đang là “${ngung}” — điểm này đã ngưng dùng. Chọn điểm khác hoặc để trống.`;
    ve();
    veLichSu(r);
  }
  void (async () => {
    try {
      const [r, ds, tenDs] = await Promise.all([api<Api.MauChangLichSuResponse>(`/api/van-chuyen/mau-chang/${encodeURIComponent(it.code)}`), taiDiemTra(), tenNguoi]);
      if (!conMo()) return;
      ten = tenDs;
      oNoiTra.append(...ds.map((l) => h("option", { value: l.id }, `${l.name} · ${l.locationTypeName.toLocaleLowerCase("vi")}`)));
      dien(r);
      luu.disabled = false;
    } catch (err) {
      diemTra = null;
      if (conMo()) {
        replaceChildren(lichSuEl);
        showError(loi, `Chưa tải được mẫu đưa đón: ${loiChu(err)}`);
      }
    }
  })();
}

/**
 * ADR-0149 Đ1 — ô «Được đón không» (Theo nhóm / Luôn đón / Không đón): thắng công tắc «Có đưa đón» của nhóm; KHÁC phần gợi ý bên dưới (mẫu chỉ gợi ý chặng — Ruling R-0149-A).
 * Chọn = lưu ngay (`PUT /api/catalog/:code/transfer-rule`, khoá lạc quan theo lựa chọn đang thấy); lỗi → chọn lại giá trị cũ + câu lỗi của máy chủ.
 */
function khoiQuyTac(it: CatalogAdminItem, luot: number): HTMLElement {
  let dang: QuyTacDuaDon = it.transferRule;
  const id = `dd-qt-${luot}`;
  const loi = h("div", { class: "alert", role: "alert", hidden: true });
  const ghi = h("p", { class: "dd-ghi muted", role: "status" });
  const radio = new Map<QuyTacDuaDon, HTMLInputElement>();
  const nhom = (): string => {
    const g = it.groupCode === null ? null : nhoms.find((x) => x.code === it.groupCode && x.active);
    return g ? `Nhóm “${g.name}” đang ${g.transferEnabled ? "có" : "không có"} đưa đón.` : "Chưa phân loại: luôn có đưa đón.";
  };
  const ve = (): void => {
    for (const [m, o] of radio) {
      o.checked = m === dang;
      o.closest("label")!.classList.toggle("dd-chon", m === dang);
    }
    ghi.textContent = dang === "GROUP" ? nhom() : dang === "NEVER" ? "Dịch vụ này không được ghi đưa đón, dù nhóm có bật. Phần gợi ý bên dưới không dùng." : "Dịch vụ này luôn được ghi đưa đón, dù nhóm có tắt.";
  };
  const the = (Object.keys(QUY_TAC_DUA_DON) as QuyTacDuaDon[]).map((m) => {
    const o = h("input", { type: "radio", name: id, value: m, "data-quy-tac": m });
    radio.set(m, o);
    o.addEventListener("change", () => {
      if (o.checked) void luu(m);
    });
    return h("label", { class: "dd-che-do" }, o, h("span", { class: "dd-che-do-cham", "aria-hidden": "true" }), h("span", null, QUY_TAC_DUA_DON[m]));
  });
  async function luu(moi: QuyTacDuaDon): Promise<void> {
    if (moi === dang) return;
    showError(loi, null);
    for (const o of radio.values()) o.disabled = true;
    try {
      const r = await api<Api.CatalogItemResponse>(`/api/catalog/${encodeURIComponent(it.code)}/transfer-rule`, { method: "PUT", body: { transferRule: moi, expectedTransferRule: dang } });
      items = items.map((x) => (x.code === r.item.code ? r.item : x));
      it = r.item;
      dang = r.item.transferRule;
      render();
    } catch (err) {
      showError(loi, loiChu(err));
    } finally {
      for (const o of radio.values()) o.disabled = false;
      ve();
    }
  }
  ve();
  return h("div", { class: "dd-nhom" }, h("span", { id: `${id}-nhan`, class: "dd-nhan" }, "Được đón không (thắng cài đặt của nhóm)"), loi, h("div", { class: "dd-che-do-ds", role: "radiogroup", "aria-labelledby": `${id}-nhan` }, ...the), ghi);
}

/** Sau khi lưu: chip của dòng / thẻ đổi theo bản hiện hành (không tải lại cả danh mục). */
function capNhatMau(code: string, r: Api.MauChangLichSuResponse): void {
  if (mauChang === null) return;
  const hien = r.hienHanh;
  if (hien === null || hien.mode === "NONE") delete mauChang[code];
  else mauChang[code] = { mode: hien.mode, returnTimeHint: hien.returnTimeHint, noiTraMacDinh: hien.noiTraMacDinh?.dangDung ? { id: hien.noiTraMacDinh.id, ten: hien.noiTraMacDinh.ten } : null };
  for (const chip of document.querySelectorAll<HTMLElement>("[data-dua-don-chip]")) {
    if (chip.dataset.duaDonChip !== code) continue;
    const mode = mauChang[code]?.mode;
    if (chip.lastElementChild) chip.lastElementChild.textContent = nhanCheDoCua(mode);
    chip.dataset.tong = mode && mode !== "NONE" ? "bien" : "xam";
  }
}

async function load(): Promise<void> {
  const r = await act(() => Promise.all([
    api<Api.CatalogAdminResponse>("/api/catalog/admin"),
    api<Api.CatalogGroupsResponse>("/api/catalog/groups"),
    // Chip chế độ đưa đón: lỗi riêng phần này không chặn danh mục — chỉ không vẽ chip.
    duocSuaDuaDon ? api<Api.MauChangFormResponse>("/api/van-chuyen/mau-chang").then((x) => x.mauChang).catch(() => null) : Promise.resolve(null),
    layDiemDen(),
  ]));
  if (!r) return;
  const [dm, nh, mc, dd] = r;
  if (dsDD !== dd) locDD = diemDenLoc(dd, docDiemDen()); // lần tải đầu: điểm đến đang lọc = lựa chọn nhớ trên máy, kiểm bằng danh sách
  dsDD = dd;
  mauChang = mc;
  items = dm.items;
  nhoms = [...nh.groups].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "vi"));
  chuaPhanLoai = nh.chuaPhanLoai;
  const coMa = new Set(items.map((x) => x.code));
  for (const c of chon) if (!coMa.has(c)) chon.delete(c);
  for (const c of moRong) if (!coMa.has(c)) moRong.delete(c);
  renderNhom();
  renderLoc();
  render();
}

themBtn.addEventListener("click", () => moFormDichVu(null, themBtn));
qEl.addEventListener("input", render);
filterEl.addEventListener("change", render);

const staff = await initShell();
duocXoaNhieu = can(staff, "data.trash.bulk");
if (!can(staff, "admin.manage")) {
  // ADR-0169 Đ4: Quản lý bán hàng dùng màn hẹp; còn lại máy chủ từ chối, trang báo lỗi.
  byId("man-du").hidden = true;
  replaceChildren(nhomEl); // khung chờ viết sẵn trong HTML (aria-busy) nằm trong #man-du: gỡ đi để trang không «mãi đang tải» với màn hẹp (đo khung đợt D2)
  if (dungManHepDichVu(staff)) {
    await veManHep(byId("man-hep"), errorEl, quyenGiaMuaVu(staff), {
      ngungBan: can(staff, "catalog.hidden.write"), kiemVe: can(staff, "catalog.confirm_flag.write"),
      checkinXem: can(staff, "checkin.service_rule.view") && !holdsPartner(staff), checkinSua: can(staff, "checkin.service_rule.write") && !holdsPartner(staff),
      xoa: () => coNutXoaDichVu(staff),
      nguoi: staff,
    });
  } else showError(errorEl, "Tài khoản này không vào được trang này.");
} else {
  // Vỏ khối của khung (.khoi) chỉ gắn cho người giữ ô: vỏ khung luôn hiện, kể cả khi rỗng, nên viết sẵn trong HTML thì người không giữ ô thấy một hộp trống
  // ở lần vẽ đầu rồi trang giật lên (N10). Chưa gắn thì `.kv-tu-kiem-the:empty` ẩn hộp; người giữ ô có chỗ giữ sẵn của tệp đầu trang (giu-cho-dai).
  if (can(staff, "settings.ops")) byId("kv-tu-kiem").classList.add("khoi");
  // Bước 1 khung chung (N10): khối tự kiểm vé và khối nhóm dịch vụ về sau dữ liệu — giữ chỗ trước để danh sách bên dưới không bị đẩy.
  if (can(staff, "settings.ops")) replaceChildren(byId("kv-tu-kiem"), trangThaiHeThong("dang-tai", { khuon: "thiet-lap" }));
  nhoKhoi("kv-tu-kiem", can(staff, "settings.ops")); // lần mở sau tệp đầu trang giữ chỗ khối này từ lần vẽ đầu
  replaceChildren(nhomEl, trangThaiHeThong("dang-tai", { khuon: "danh-sach", giuCho: true }));
  coVe = taoCoVe(errorEl, can(staff, "catalog.ticket_flag.write"), () => {
    renderNhom();
    render();
  });
  // Giao diện chỉ ẩn/hiện; máy chủ kiểm lại (route cũng chặn tài khoản giữ quyền Đối tác).
  traSauDv = taoTraSauDichVu(errorEl, can(staff, "credit.service_rule.view") && !holdsPartner(staff), can(staff, "credit.service_rule.write") && !holdsPartner(staff), () => {
    renderNhom();
    render();
  });
  // ADR-0237: dấu «Trả lúc check-in» theo nhóm / dịch vụ — xem: Kế toán, Quản trị, Quản lý bán hàng, Toàn quyền; bật / tắt: Quản trị, Quản lý bán hàng, Toàn quyền.
  traLucCheckinDv = taoTraLucCheckinDv(errorEl, can(staff, "checkin.service_rule.view") && !holdsPartner(staff), can(staff, "checkin.service_rule.write") && !holdsPartner(staff), () => {
    renderNhom();
    render();
  });
  ngungNgay = taoNgungBanNgay(can(staff, "catalog.hidden.write"), () => {
    renderNhom();
    render();
  });
  giaMuaVu = taoGiaMuaVu(quyenGiaMuaVu(staff), () => {
    renderNhom();
    render();
  });
  chinhSachGiaNut = taoChinhSachGia(quyenChinhSachGia(staff), () => undefined); // ADR-0266: bảng trượt tự tải lại khi mở; danh sách nhóm không có nhãn chính sách
  chinhSach = await taiChinhSach();
  await Promise.all([kiemVe.tai(), coVe.tai(), ngungNgay.tai(), traSauDv.tai(), traLucCheckinDv.tai(), giaMuaVu.tai()]).catch((err) => fail(err));
  renderTuKiem();
  duocSuaDuaDon = can(staff, "admin.manage");
  tenNguoi = api<Api.StaffListResponse>("/api/staff")
    .then((r) => new Map(r.staff.map((s) => [s.id, s.fullName])))
    .catch(() => new Map<string, string>());
  await load();
}
