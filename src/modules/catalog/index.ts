// Module catalog — danh mục dịch vụ & giá, đồng bộ từ Google Sheet về D1 (spec §2.4-6). Route: /api/catalog*.
// Sheet là nguồn chính; Admin có thể ghi đè giá/ẩn dịch vụ (ghi đè không bị lần đồng bộ sau đè mất). App KHÔNG BAO GIỜ ghi ngược vào Sheet.
import { cauTrongDoDichVuDaXoa } from "../../shared/thung-rac-cau-hinh";
import { auditStatement } from "../audit";
import { error, json, readJson } from "../../shared/http";
import { TAT_CA_DIEM_DEN } from "../../shared/diem-den";
import { can, holdsPartner, isOffice } from "../../shared/permissions";
import { route, type AppModule } from "../../shared/router";
import type {
  CatalogNgungBanResponse,
  CatalogAdminGroupDto, CatalogAdminItemDto, CatalogAdminResponse, CatalogConflictCountResponse, CatalogGroupAssignResponse, CatalogGroupHistoryResponse, CatalogGroupResponse,
  CatalogGroupsResponse, CatalogItemResponse, CatalogPublicResponse, CatalogServiceDto, DanhMucTraSauDichVu,
} from "../../shared/contracts";
import { CATALOG_CODE_RE as CODE_RE, parseUnit, type EffectiveService } from "../../shared/order-lines";
import { getSyncState, loadAll, loadOne, saveOverride, type StoredItem } from "./repository";
import { applyOverride, patchOverride, toEffective } from "./rules";
import {
  danhSachNhom, danhSachNhomKeCaDaXoa, demDichVuGacTatNhom, demDichVuHienThiCuaNhom, diemDenTheoDichVu, doiQuyTacDuaDonStatements, ganNhomStatements, lichSuNhom, maDangKhongDon, maNhomMoi, nhanDiemDen, nhomHienHanhTheoMa, nhomTheoMa, quyTacDuaDonCua, quyTacDuaDonTheoMa,
  suaNhom, tenNhomCuaCacMa, themNhom, type NhomRow,
} from "./nhom-repo";
import { choPhepDuaDon, kiemLoGan, kiemTenNhom, moTaDoiNhom, nhomChoForm } from "./nhom-rules";
import { tenCuaGiaTri } from "./dac-diem-repo";
import { dacDiemRoutes } from "./dac-diem-route";
import { coVeCua } from "../../shared/co-ve";
import { coVeHienHanh } from "./co-ve-repo";
import { coVeRoutes } from "./co-ve-route";
import { nguonVeCua, type NguonVe } from "../../shared/nguon-ve";
import { nguonVeHienHanh } from "./nguon-ve-repo";
import { giaGocPhiDonHienTai, giaGocPhiDonTheoMa, type GiaGocPhiDon } from "./phi-don-goc-repo";
import { nguonVeRoutes } from "./nguon-ve-route";
import { soHoTroRoutes } from "./so-ho-tro-route";
import { ngungBanNgayRoutes, trungDauTien } from "./ngung-ban-ngay-route";
import { giaMuaVuRoutes } from "./gia-mua-vu-route";
import { chinhSachGiaRoutes } from "./chinh-sach-gia-route";
import { quyTacChuaKetThuc, quyTacTheoIds, thanhQuyTac } from "./gia-mua-vu-repo";
import type { QuyTacMuaVu } from "../../shared/gia-mua-vu";
import { vnToday } from "../../shared/vn-date";
import { cauNgungBanNgay, khoangTheoDichVu } from "./ngung-ban-ngay-rules";
import { chiTietRoutes } from "./chi-tiet-route";
import { chiTietHienHanh, type ChiTietDong } from "./chi-tiet-repo";
import { tenHieuLuc } from "../../shared/chi-tiet-dich-vu";
import { duongAnhDichVu } from "../../shared/anh-dich-vu";
import { anhRoutes } from "./anh-route";
import { isQuyTacDuaDon, moTaDoiQuyTac, type QuyTacDuaDon } from "../../shared/dua-don-dich-vu";
import { thungRacDichVuRoutes } from "./thung-rac-route";
import { suaDichVuRoutes } from "./sua-dich-vu-route";
import { dichVuTrongThungRac as dichVuTrongThungRacNoi, maDichVuDaXoa as maDichVuDaXoaNoi } from "./thung-rac-repo";
import { xetMoThangDaXoa } from "../../shared/thung-rac-ho-so";
import { cauGacGiaMuaVuTheoDichVu, demGiaMuaVuTheoDichVu } from "./gia-mua-vu-repo";
import { cauGacChinhSachGiaTheoDichVu, chinhSachChuaKetThuc, chinhSachTheoIds, demChinhSachGiaTheoDichVu, dongGiaCuaCac, thanhChinhSach } from "./chinh-sach-gia-repo";
import { doanGia, type ChinhSachGia } from "../../shared/chinh-sach-gia";
import { cauGacNgungBanNgayTheoDichVu, demNgungBanNgayTheoDichVu, khoangConChan, thanhKhoang } from "./ngung-ban-ngay-repo";
/**
 * Câu 409 của luật tắt nhóm còn dịch vụ (ADR-0058) — ADR-0238 Phần 3, ruling 15: số gác đếm cả dịch vụ đã xoá (giữ chặn), câu nói thêm phần đã xoá và cách gỡ (`cauTrongDoDichVuDaXoa`, chữ
 * «chờ chọn»). Phần đầu giữ nguyên chữ cũ.
 */
const cauNhomConDichVu = (n: { tong: number; daXoa: number }): string =>
  `Nhóm còn ${n.tong} dịch vụ, chuyển chúng sang nhóm khác trước.${n.daXoa > 0 ? ` ${cauTrongDoDichVuDaXoa(n.daXoa)}` : ""}`;

/** ADR-0238 Phần 3 (Task 2; ruling 1): dịch vụ đang ở Thùng rác — cổng ghi `ctx.chanGhiCauHinhDaXoa("dich_vu", …)` do gốc lắp ráp tiêm. KHÔNG tự kiểm quyền. */
export { dichVuTrongThungRac, maDichVuDaXoa } from "./thung-rac-repo";
// ADR-0267 bản một: dấu «đã xoá» của nhóm dịch vụ, đặc điểm dịch vụ và phần «còn vướng» của catalog (nhóm; đặc điểm; nhóm mang điểm đến) cho gốc lắp ráp.
export { cauGacDiemDenCatalog, demVuongDiemDenCatalog, maNhomDaXoa, nhomTrongThungRac } from "./nhom-repo";
export { cauGacDacDiemCatalog, dacDiemTrongThungRac, demVuongDacDiemCatalog, maDacDiemDaXoa } from "./dac-diem-repo";
import { cauGacNhomTheoNhom as cauGacNhomTheoNhomNoi, demVuongNhomTheoNhom as demVuongNhomTheoNhomNoi } from "./nhom-repo";
import { cauGacNhomDacDiem as cauGacNhomDacDiemNoi, demVuongNhomDacDiem as demVuongNhomDacDiemNoi } from "./dac-diem-repo";
/** Điều kiện chặn XOÁ NHÓM DỊCH VỤ — phần của catalog: còn dịch vụ (kể cả đã xoá), còn dòng gán đặc điểm theo nhóm, còn chính sách giá / giá mùa vụ / ngừng bán theo ngày chưa hết hạn. */
export async function demVuongNhomCatalog(db: D1Database, ma: string, homNay: string): Promise<Partial<Record<import("../../shared/thung-rac-ho-so").MaVuongXoa, number>>> {
  const [nhom, dacDiem] = await Promise.all([demVuongNhomTheoNhomNoi(db, ma, homNay), demVuongNhomDacDiemNoi(db, ma)]);
  return { ...nhom, ...dacDiem };
}
export const cauGacNhomCatalog = (db: D1Database, ma: string, homNay: string): D1PreparedStatement[] => [...cauGacNhomTheoNhomNoi(db, ma, homNay), ...cauGacNhomDacDiemNoi(db, ma)];
/**
 * ADR-0238 Phần 3 (Task 2; ruling 14): phần của catalog trong điều kiện chặn Xoá dịch vụ — giá mùa vụ đang áp / sắp áp và CHỜ DUYỆT, ngừng bán theo ngày chưa qua. Câu gác cùng hằng với câu
 * đếm. CHỈ gốc lắp ráp gọi. `homNay` = ngày Việt Nam.
 */
export async function demVuongDichVuCatalog(
  db: D1Database, ma: string, homNay: string,
): Promise<{ dv_gia_mua_vu: number; dv_gia_mua_vu_cho_duyet: number; dv_chinh_sach_gia: number; dv_ngung_ban_ngay: number }> {
  const [muaVu, chinhSach, ngung] = await Promise.all([demGiaMuaVuTheoDichVu(db, ma, homNay), demChinhSachGiaTheoDichVu(db, ma, homNay), demNgungBanNgayTheoDichVu(db, ma, homNay)]);
  return { ...muaVu, ...chinhSach, ...ngung };
}
export const cauGacDichVuCatalog = (db: D1Database, ma: string, homNay: string): D1PreparedStatement[] =>
  [...cauGacGiaMuaVuTheoDichVu(db, ma, homNay), ...cauGacChinhSachGiaTheoDichVu(db, ma, homNay), cauGacNgungBanNgayTheoDichVu(db, ma, homNay)];

/** ADR-0242 Đ1.2: câu 410 của route đồng bộ đã ngừng. */
export const CAU_DONG_BO_DA_NGUNG = "Danh mục không còn đồng bộ từ Google Sheet. Thêm, sửa dịch vụ ngay trên màn Dịch vụ và Giá.";

export type { EffectiveService };

/**
 * API công khai của module (module khác CHỈ import từ file này): dịch vụ theo mã (bỏ `codes` = tất cả), giá đã áp ghi đè,
 * kèm cờ `visible`. Đơn hàng dùng để biết giá hiệu lực và dịch vụ nào đang bán được — không tự tính lại.
 */
export async function getEffectiveServices(db: D1Database, codes?: readonly string[]): Promise<Map<string, EffectiveService>> {
  const want = codes ? new Set(codes) : null;
  const [all, chiTiet] = await Promise.all([loadAll(db), chiTietHienHanh(db)]);
  // ADR-0201 Đ1: tên hiển thị thắng tên Sheet — đơn mới chụp tên này; đơn đã lập giữ tên đã chụp.
  return new Map(all.filter((s) => !want || want.has(s.code)).map((s) => [s.code, { ...toEffective(s), name: tenHieuLuc(s.name, chiTiet.get(s.code)) }]));
}

/**
 * ADR-0238 Phần 3 (Task 2): danh mục «CÒN SỐNG» — như `getEffectiveServices` nhưng BỎ dịch vụ đang ở Thùng rác. Cho mọi chỗ CHỌN MỚI, kiểm «có trong danh mục» trước khi ghi cấu hình,
 * và danh sách. Đường tính tiền / hiện bản chụp của đơn đã có KHÔNG dùng hàm này (ruling 4; dịch vụ đã xoá luôn đã ngừng bán nên `visible` vốn false). KHÔNG tự kiểm quyền.
 */
export async function danhMucConSong(db: D1Database, codes?: readonly string[]): Promise<Map<string, EffectiveService>> {
  const [all, daXoa] = await Promise.all([getEffectiveServices(db, codes), maDichVuDaXoaNoi(db)]);
  // Không dùng lời gọi xoá (.delete) ở đây: hàng rào src/kho-tep-anh-dich-vu.test.ts (ADR-0201 Đ3 mục 2) cấm mọi lời gọi xoá trong catalog, kể cả khi chỉ lọc một Map tạm.
  const xoa = new Set(daXoa);
  return new Map([...all].filter(([ma]) => !xoa.has(ma)));
}
/** ADR-0238 Phần 3 (Task 2): TÊN cho lịch sử (kho vé, luật bán đã hết hạn, chương trình phí…) — GIỮ tên của dịch vụ đã xoá (tên hiển thị thắng tên Sheet). Mã không có: không có khoá. */
export async function tenDichVuLichSu(db: D1Database, codes: readonly string[]): Promise<Map<string, string>> {
  return new Map([...(await getEffectiveServices(db, codes))].map(([ma, s]) => [ma, s.name]));
}

/**
 * ADR-0118 Đ2 / Ruling R-C: tên NHÓM HIỆN HÀNH của các mã dịch vụ, cho `orders` viết câu báo «nhóm này không có đưa đón». Hàm công bố hẹp (chỉ tên, chỉ mã được hỏi); CỔNG chặn/không
 * chặn của `orders` đọc view `v_ctl_service_transfer`, không dựa vào hàm này. Chưa phân loại / chưa gán: không có khoá.
 */
/** ADR-0174 Đ2: mã nào trong `codes` đang Có vé. Một nguồn cho `orders` (giữ vé, báo thiếu) và `ve-dien-tu` (báo lúc xác nhận lô). KHÔNG tự kiểm quyền. */
/** Giá gốc phí đưa đón hiện hành của các dịch vụ (ADR-0218 Đ1.3); mã không có dòng thì vắng khỏi bản đồ. `null` trong giá = ô trống = chưa có giá. */
export async function giaGocPhiDon(db: D1Database, codes: readonly string[]): Promise<Map<string, { moiKhach: number | null; xeRieng: number | null }>> {
  return giaGocPhiDonTheoMa(db, codes);
}
export { dichVuDuaDonChuaCoGiaGoc } from "./phi-don-goc-repo";

export async function coVeTheoMa(db: D1Database, codes: readonly string[]): Promise<Map<string, boolean>> {
  if (codes.length === 0) return new Map();
  const [co, nhomCua] = await Promise.all([coVeHienHanh(db), nhomHienHanhTheoMa(db)]);
  return new Map(codes.map((ma) => [ma, coVeCua(ma, nhomCua.get(ma) ?? null, co).coVe]));
}

/**
 * ADR-0175 Đ1.2, ADR-0230 Đ3: ô «Vé do ai phát» ĐÃ GỘP của các mã trong `codes` — dòng riêng của dịch vụ, không thì dòng của nhóm hiện tại (kể cả nhóm đang tắt, như `coVeTheoMa`),
 * không thì `HANG_NGOAI`. Mỗi mã được hỏi đều có khoá. Một nguồn cho `orders` và `ve-dien-tu`; nơi dùng KHÔNG tự xét lại luật. KHÔNG tự kiểm quyền.
 */
export async function nguonVeTheoMa(db: D1Database, codes: readonly string[]): Promise<Map<string, NguonVe>> {
  if (codes.length === 0) return new Map();
  const [hien, nhomCua] = await Promise.all([nguonVeHienHanh(db), nhomHienHanhTheoMa(db)]);
  return new Map(codes.map((ma) => [ma, nguonVeCua(ma, nhomCua.get(ma) ?? null, hien).nguonVe]));
}

/**
 * ADR-0178 Đ2, ADR-0230 Đ1: danh mục cho dấu «Trả sau theo dịch vụ» của `billing` (gốc lắp ráp tiêm — billing không import catalog). Mọi dịch vụ trong danh mục (kể cả đang ẩn):
 * tên hiển thị, nhóm hiện tại (kể cả nhóm tắt), «Có vé» và «Vé do ai phát» ĐÃ GỘP bằng cùng luật thuần với `coVeTheoMa` / `nguonVeTheoMa`; mọi nhóm: tên + cờ bật. KHÔNG tự kiểm quyền.
 */
export async function danhMucChoTraSauDichVu(db: D1Database, tuyChon: { boDaXoa?: boolean } = {}): Promise<DanhMucTraSauDichVu> {
  // ADR-0238 Phần 3 (Task 2; Trọng tâm 3): `boDaXoa` cho danh sách và chọn MỚI (màn Trả sau / Trả lúc check-in theo dịch vụ, «còn được dùng»); cổng `kiemTraSau` của đơn ĐÃ CÓ gọi bản đủ —
  // đơn Trả sau theo dịch vụ đã xác nhận xét lại theo danh mục đủ, dịch vụ bị xoá sau đó không làm đơn mất điều kiện.
  const [dv, co, nguon, nhomCua, nhoms] = await Promise.all([tuyChon.boDaXoa ? danhMucConSong(db) : getEffectiveServices(db), coVeHienHanh(db), nguonVeHienHanh(db), nhomHienHanhTheoMa(db), tuyChon.boDaXoa ? danhSachNhom(db) : danhSachNhomKeCaDaXoa(db)]);
  return {
    dichVu: new Map([...dv.values()].map((s) => {
      const nhom = nhomCua.get(s.code) ?? null;
      return [s.code, { ten: s.name, nhom, coVe: coVeCua(s.code, nhom, co).coVe, nguonVe: nguonVeCua(s.code, nhom, nguon).nguonVe }];
    })),
    nhom: new Map(nhoms.map((g) => [g.code, { ten: g.name, dangBat: g.active === 1 }])),
  };
}

/**
 * ADR-0229 Đ2, Đ6 + ADR-0266 Đ2: dữ liệu để `orders` tính giá bằng hàm thuần `src/shared/chinh-sach-gia.ts` (chính sách rồi mùa vụ) — quy tắc mùa vụ và CHÍNH SÁCH GIÁ
 * CHƯA KẾT THÚC có ngày cuối từ `tuNgay` (gồm chờ duyệt; hàm tính tự bỏ) cộng các quy tắc theo mã `ids` và chính sách theo mã `chinhSachIds` (bản chụp của đơn, kể cả đã kết
 * thúc), và nhóm HIỆN HÀNH của từng mã dịch vụ. KHÔNG tự kiểm quyền. `tuNgay` null ⇒ không đọc quy tắc / chính sách mở (không dòng nào có ngày đi).
 */
export async function giaMuaVuChoDon(
  db: D1Database,
  v: { tuNgay: string | null; ids?: readonly string[]; chinhSachIds?: readonly string[] },
): Promise<{ quyTac: QuyTacMuaVu[]; nhomCua: Map<string, string | null>; chinhSach: ChinhSachGia[] }> {
  const [mo, theoId, csMo, csTheoId] = await Promise.all([
    v.tuNgay ? quyTacChuaKetThuc(db, v.tuNgay) : Promise.resolve([]), quyTacTheoIds(db, v.ids ?? []),
    v.tuNgay ? chinhSachChuaKetThuc(db, v.tuNgay) : Promise.resolve([]), chinhSachTheoIds(db, v.chinhSachIds ?? []),
  ]);
  const gop = new Map([...mo, ...theoId].map((r) => [r.id, thanhQuyTac(r)] as const));
  const quyTac = [...gop.values()];
  const csGop = [...new Map([...csMo, ...csTheoId].map((r) => [r.id, r] as const)).values()];
  const chinhSach = thanhChinhSach(csGop, await dongGiaCuaCac(db, csGop.map((r) => r.id)));
  const nhomCua = quyTac.some((q) => q.phamVi === "GROUP") ? await nhomHienHanhTheoMa(db) : new Map<string, string | null>();
  return { quyTac, nhomCua, chinhSach };
}

/**
 * ADR-0220 Đ2, Đ3: cổng «Ngừng bán theo ngày» cho mọi cửa ghi đơn của `orders` (gọi qua `congNgungBanNgay` ở orders/cong-ban.ts). Trả câu báo của dòng dịch vụ trúng đầu tiên,
 * hoặc `null`. Áp cho mọi bên đặt, mọi người thao tác — không có tham số nào để vượt. KHÔNG tự kiểm quyền.
 */
export async function kiemNgungBanTheoNgay(db: D1Database, dong: readonly { catalogCode: string | null; ngay: string | null; name: string }[]): Promise<string | null> {
  const t = await trungDauTien(db, dong);
  return t ? cauNgungBanNgay(t) : null;
}

export async function tenNhomHienHanh(db: D1Database, codes: readonly string[]): Promise<Map<string, string>> {
  return tenNhomCuaCacMa(db, codes);
}

/**
 * ADR-0152 Đ2 (kế hoạch R-3): tên đặc điểm và tên giá trị của các MÃ GIÁ TRỊ, cho câu 409 `sales_blocked` «(<đặc điểm>: <giá trị>)». Hàm công bố hẹp — câu DUY NHẤT ngoài
 * `catalog` dùng được tên đặc điểm (view công bố chỉ có khoá, hàng rào (l2)); không dùng để rẽ nhánh (l3). Mã không có: không có khoá.
 */
export async function tenDacDiemTheoMa(db: D1Database, valueCodes: readonly string[]): Promise<Map<string, { dacDiem: string; giaTri: string }>> {
  return tenCuaGiaTri(db, valueCodes);
}

/** Kế hoạch 2026-10-30 T6 (màn Luật bán): tên của MỌI nhóm (kể cả nhóm tắt) theo mã — chỉ để hiện tên nhóm trên danh sách luật bán. Hàm công bố hẹp (chỉ mã + tên). */
export async function tenCacNhom(db: D1Database): Promise<Map<string, string>> {
  return new Map((await danhSachNhomKeCaDaXoa(db)).map((g) => [g.code, g.name])); // ADR-0267 Đ4: luật / mức cũ giữ tên nhóm đã xoá
}

/**
 * ADR-0149 Đ1 / Ruling R-0149-B: mã nào trong danh sách bị chặn đưa đón vì Ô RIÊNG của dịch vụ («Không đón»), không vì nhóm — cho `orders` viết câu báo đúng lý do.
 * Hàm công bố hẹp (chỉ mã được hỏi); cổng chặn vẫn là view `v_ctl_service_transfer`.
 */
export async function maDatKhongDon(db: D1Database, codes: readonly string[]): Promise<Set<string>> {
  return maDangKhongDon(db, codes);
}

/** Dịch vụ như nhân viên bán hàng thấy: giá hiệu lực (đã áp ghi đè), không lộ thông tin ghi đè hay Sheet. `transferEnabled` điền sau khi biết nhóm (ADR-0118). */
function publicItem(e: EffectiveService, groupCode: string | null): Omit<CatalogServiceDto, "transferEnabled"> {
  return { code: e.code, name: e.name, unit: e.unit, prices: e.prices, notes: e.notes, supported: parseUnit(e.unit).kind !== "unknown", groupCode };
}

/** `groupCode`: nhóm hiện hành THẬT (ADR-0058 Đ5, kể cả nhóm đang tắt) — trộn ở đây từ nhom-repo, không sửa câu SELECT cũ của repository.ts. */
/** `diemDen`: điểm đến của dịch vụ từ view `v_ctl_service_destination` (ADR-0253 Đ2.3) — "" chỉ ở phép đếm lệch giá (không trả DTO). */
function adminItem(s: StoredItem, groupCode: string | null, transferRule: QuyTacDuaDon, ct?: ChiTietDong, phiDon?: GiaGocPhiDon, diemDen = ""): CatalogAdminItemDto {
  const eff = applyOverride(s.prices, s.override);
  return {
    code: s.code,
    name: s.name,
    unit: s.unit,
    supported: parseUnit(s.unit).kind !== "unknown",
    inSheet: s.inSheet,
    notes: s.notes,
    sheetPrices: s.prices,
    prices: eff.prices,
    hidden: eff.hidden,
    overridden: eff.overridden,
    conflicts: eff.conflicts,
    overrideUpdatedAt: s.overrideUpdatedAt,
    updatedAt: s.updatedAt,
    groupCode,
    transferRule,
    tenHienThi: ct?.tenHienThi ?? null,
    moTa: ct?.moTa ?? null,
    anh: ct?.khoaAnh ? duongAnhDichVu(s.code, ct.khoaAnh) : null,
    phiDon: phiDon ?? { moiKhach: null, xeRieng: null },
    diemDen,
  };
}

/** Một dịch vụ cho phản hồi của route quản trị một dịch vụ (PATCH/ack/bỏ ghi đè): kèm nhóm hiện hành để khớp `GET /api/catalog/admin`. */
async function adminItemKemNhom(db: D1Database, s: StoredItem): Promise<CatalogAdminItemDto> {
  const [nhom, quyTac, chiTiet, phiDon, diemDen] = await Promise.all([nhomHienHanhTheoMa(db), quyTacDuaDonCua(db, s.code), chiTietHienHanh(db), giaGocPhiDonTheoMa(db, [s.code]), diemDenTheoDichVu(db)]);
  return adminItem(s, nhom.get(s.code) ?? null, quyTac, chiTiet.get(s.code), phiDon.get(s.code), diemDen.get(s.code) ?? "");
}

// ---- Nhóm dịch vụ (ADR-0058) ------------------------------------------------------------------------------------------------------------
function nhomDto(g: NhomRow, soDichVu: number): CatalogAdminGroupDto {
  return {
    code: g.code, name: g.name, sortOrder: g.sort_order, active: g.active === 1, transferEnabled: g.transfer_enabled === 1, soDichVu, updatedAt: g.updated_at,
    diemDen: g.destination_code, laNhomThueXe: g.is_vehicle_rental === 1,
  };
}
const MA_DIEM_DEN_RE = /^DD_[A-Z]{8}$/;
const DIEM_DEN_LA = () => error(400, "invalid_input", "Điểm đến không có trong danh sách điểm đến.");
const LOI_DAU_THUE_XE = "Dấu «Nhóm thuê xe» phải là bật hoặc tắt.";
const THU_TU_TOI_DA = 9999;
const laThuTu = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= THU_TU_TOI_DA;
const LOI_THU_TU = `Thứ tự phải là số nguyên từ 0 đến ${THU_TU_TOI_DA}.`;
const TRUNG_TEN = (ten: string) => error(409, "group_name_taken", `Tên "${ten}" trùng — đã có nhóm đang dùng tên này ở cùng điểm đến.`);
const KHONG_CO_NHOM = () => error(404, "not_found", "Không tìm thấy nhóm dịch vụ.");
const NHOM_VUA_DOI = () => error(409, "stale", "Nhóm vừa được người khác sửa. Tải lại rồi thử lại.");

/** Tải dịch vụ theo `:code`; mã sai dạng hoặc không có → null (route trả 404). */
async function loadByParam(db: D1Database, code: string | undefined): Promise<StoredItem | null> {
  return code && CODE_RE.test(code) ? loadOne(db, code) : null;
}
const NOT_FOUND = () => error(404, "not_found", "Không tìm thấy dịch vụ.");
/** ADR-0242 Đ2.3: route ghi đè giá đã gỡ — bản PWA còn đệm có thể còn gọi. */
const TRANG_CU = () => error(410, "trang_cu", "Trang đã cũ, hãy tải lại.");
const FORBIDDEN_PRICES = () => error(403, "forbidden", "Tài khoản này không được xem bảng giá.");

/**
 * Danh mục cho form lập đơn — MỘT nguồn cho cả `GET /api/catalog` (văn phòng) và `GET /api/catalog/for-order` (người lập đơn, ADR-0033):
 * giá bán lẻ hiệu lực (đã áp ghi đè), ghi chú cho khách, chỉ dịch vụ đang hiện; không giá gốc Sheet/thông tin ghi đè/cột nội bộ.
 * ADR-0242 Đ1.2: không còn tự kéo Sheet; trường `sync` giữ hình dạng (không phá hợp đồng), không còn ý nghĩa. Người gọi vẫn kiểm quyền TRƯỚC.
 * `showSyncError`: chữ lỗi đồng bộ Sheet là chuyện vận hành nội bộ — chỉ trả cho người qua cổng office; người khác nhận `null`.
 * `biChan` (ADR-0146 Đ4; T9): hàm tiêm `ctx.dichVuBiChanChoToi` — mã dịch vụ luật bán chặn cho bên đặt máy chủ ép của người gọi; bỏ TRƯỚC `nhomChoForm` để chip nhóm không còn dịch vụ
 * cũng biến mất. Văn phòng (`GET /api/catalog`) không truyền ⇒ không lọc.
 */
async function catalogForOrderForm(
  env: Env,
  { showSyncError, biChan, muaVu, diemDen, kemNgungBanNgay }: {
    showSyncError: boolean;
    /** ADR-0253 Đ2.5: chỉ dịch vụ (và nhóm) của điểm đến này — nguồn `v_ctl_service_destination`. Vắng = mọi điểm đến (`GET /api/catalog`, `for-order?diemDen=tat-ca`). */
    diemDen?: string;
    biChan?: (codes: readonly string[]) => Promise<ReadonlySet<string>>;
    /** ADR-0229 Đ7: kèm giá mùa vụ theo đoạn ngày (form lập đơn); `xemMucTang` = gửi % và số tiền tăng (chỉ văn phòng — Đ9). Vắng = giá gốc (`GET /api/catalog`). */
    muaVu?: { xemMucTang: boolean };
    /** ADR-0220: kèm khoảng «Ngừng bán theo ngày» còn hiệu lực của từng dịch vụ (`ngungBanNgay`) để form lập đơn ẩn dịch vụ trúng ngày đi. Chỉ `for-order`. */
    kemNgungBanNgay?: boolean;
  },
): Promise<CatalogPublicResponse> {
  // ADR-0242 Đ1.2: Nền tảng là nguồn duy nhất — không còn lối «đồng bộ lần đầu» (`bootstrapIfNeverSynced`); D1 trống thì danh mục trống, người có quyền thêm tay.
  const [tatCa, state, nhomTheoDichVu, nhoms, quyTac, chiTiet, daXoa] = await Promise.all([loadAll(env.DB), getSyncState(env.DB), nhomHienHanhTheoMa(env.DB), danhSachNhom(env.DB), quyTacDuaDonTheoMa(env.DB), chiTietHienHanh(env.DB), maDichVuDaXoaNoi(env.DB)]);
  const ddDichVu = diemDen === undefined ? null : await diemDenTheoDichVu(env.DB);
  const items = tatCa.filter((s) => !daXoa.has(s.code) && (ddDichVu === null || ddDichVu.get(s.code) === diemDen)); // ADR-0238 Phần 3: dịch vụ ở Thùng rác rời danh mục lập đơn (vốn đã ngừng bán — lớp hai); ADR-0253: lọc điểm đến
  // ADR-0201 Đ1: tên hiển thị thắng tên Sheet ở danh mục lập đơn (văn phòng và Đối tác).
  const dangHien = items.map((s) => ({ ...toEffective(s), name: tenHieuLuc(s.name, chiTiet.get(s.code)) })).filter((e) => e.visible);
  const bo = biChan ? await biChan(dangHien.map((e) => e.code)) : new Set<string>();
  const visible = dangHien.filter((e) => !bo.has(e.code)).map((e) => publicItem(e, nhomTheoDichVu.get(e.code) ?? null));
  // ADR-0058 Đ5: dịch vụ của nhóm đang tắt → groupCode null; `groups` chỉ nhóm đang dùng có ≥ 1 dịch vụ đang hiện, xếp sort_order.
  const form = nhomChoForm(
    nhoms.filter((g) => diemDen === undefined || g.destination_code === diemDen).map((g) => ({ code: g.code, name: g.name, sortOrder: g.sort_order, active: g.active === 1 })),
    visible,
  );
  // ADR-0118 Đ1: cờ «Có đưa đón» theo nhóm hiện hành đã qua `nhomChoForm` (nhóm tắt dùng → groupCode null → luôn cho). Cùng luật với view `v_ctl_service_transfer` mà máy chủ `orders` dùng.
  // ADR-0149 Đ1: ô riêng của dịch vụ (Luôn đón / Không đón) thắng cờ nhóm — cùng hàm `choPhepDuaDon`, bài so khớp src/migrations-dua-don-dich-vu.test.ts.
  const nhomDuaDon = nhoms.map((g) => ({ code: g.code, active: g.active === 1, transferEnabled: g.transfer_enabled === 1 }));
  const choForm: CatalogServiceDto[] = form.items.map((i) => ({ ...i, transferEnabled: choPhepDuaDon(i.groupCode, nhomDuaDon, quyTac.get(i.code) ?? "GROUP") }));
  if (kemNgungBanNgay) {
    // Khoảng đã qua không chặn được ngày nào người ta lập đơn nữa (cùng cách đọc `khoangConChan` của cổng ghi) — nhóm xét theo nhóm HIỆN HÀNH thô như cổng.
    const theoDv = khoangTheoDichVu((await khoangConChan(env.DB, vnToday(new Date()))).map(thanhKhoang), choForm.map((it) => ({ code: it.code, nhom: nhomTheoDichVu.get(it.code) ?? null })));
    for (const it of choForm) { const k = theoDv.get(it.code); if (k) it.ngungBanNgay = k; }
  }
  if (muaVu) {
    // ADR-0229 Đ7 + ADR-0266 Đ2 mục 4: dựng khi có mùa vụ HOẶC chính sách — đoạn ngày cắt theo cả hai, giá mỗi đoạn tính bằng CHÍNH hàm của máy chủ (`doanGia` → `giaTheoNgayDi`),
    // nhóm HIỆN HÀNH thô (`nhomTheoDichVu`, như `giaMuaVuChoDon`). `mucTang` chỉ khi đoạn có quy tắc mùa vụ (văn phòng — Đ9).
    const homNay = vnToday(new Date());
    const [quyTacMv, csRows] = await Promise.all([quyTacChuaKetThuc(env.DB, homNay).then((r) => r.map(thanhQuyTac)), chinhSachChuaKetThuc(env.DB, homNay)]);
    const chinhSach = thanhChinhSach(csRows, await dongGiaCuaCac(env.DB, csRows.map((r) => r.id)));
    if (quyTacMv.length > 0 || chinhSach.length > 0) {
      for (const it of choForm) {
        const doan = doanGia({ giaHienTai: it.prices, maDichVu: it.code, maNhom: nhomTheoDichVu.get(it.code) ?? null, chinhSach, quyTac: quyTacMv, tuNgay: homNay });
        if (doan.length === 0) continue;
        it.giaTheoNgay = doan.map((d) => ({
          tu: d.tu, den: d.den, prices: d.prices,
          ...(muaVu.xemMucTang && d.quyTac ? { mucTang: { phanTram: d.quyTac.phanTram, soTien: d.quyTac.soTien } } : {}),
        }));
      }
    }
  }
  return { items: choForm, sync: { lastSuccessAt: state.lastSuccessAt, error: showSyncError ? state.lastError : null }, groups: form.groups };
}

export const catalogModule: AppModule = {
  name: "catalog",
  routes: [
    // ---- Văn phòng: danh mục dịch vụ đang bán ------------------------------------------
    // Cổng "office" (ADR-0019 điều 1; ADR-0033 đưa về từ cổng "orders" của bản 1.15 — ADR-0028 điều 1 bị thay). Đối tác/Thực tập KHÔNG gọi route
    // này nữa: form lập đơn dùng `GET /api/catalog/for-order` bên dưới. ADR-0019 điều 2: danh mục trả GIÁ → hỏi `money.view` (mọi mã của OFFICE_GATE
    // đang `any` nên trung tính hôm nay; ngữ cảnh "của mình" giữ như bản trước cho khớp route người lập đơn).
    route("GET", "/api/catalog", "office", async ({ env, staff }) => {
      if (!can(staff, "money.view", { ownerId: staff.id })) return FORBIDDEN_PRICES();
      return json((await catalogForOrderForm(env, { showSyncError: true })) satisfies CatalogPublicResponse);
    }),

    // ---- Người lập đơn: danh mục để chọn nhanh trong form tạo/sửa đơn (ADR-0033, chủ dự án 2026-09-27) ----------
    // Cổng "orders" (văn phòng + Đối tác + Thực tập; sau Phần C thêm Hướng dẫn viên) chỉ lọc thô — CHỐT CHẶN THẬT là `order.create`, hỏi TRƯỚC mọi
    // truy vấn (kể cả bootstrapIfNeverSynced): Kế toán, Hướng dẫn viên (kể cả khi đã vào cổng orders và `money.view = any` theo ADR-0017) → 403,
    // đúng ADR-0019 điều 3 "hướng dẫn viên không đọc danh mục giá cho form lập đơn". Rồi mới hỏi `money.view` phạm vi "của mình" (người lập đơn
    // thấy giá của đơn mình lập; Đối tác/Thực tập `own` qua — bài khoá "order.create ⇒ money.view" ở src/shared/permissions.test.ts).
    // CHỈ ĐỌC, cùng nội dung văn phòng thấy (ADR-0028 điều 2 giữ); chữ lỗi đồng bộ Sheet chỉ cho người văn phòng.
    route("GET", "/api/catalog/for-order", "orders", async ({ env, url, staff, dichVuBiChanChoToi }) => {
      if (!can(staff, "order.create")) return error(403, "forbidden", "Tài khoản này không lập đơn nên không xem được danh mục dịch vụ.");
      if (!can(staff, "money.view", { ownerId: staff.id })) return FORBIDDEN_PRICES();
      // ADR-0253 Đ2.5: `diemDen` vắng ⇒ điểm đến mặc định; mã ⇒ chỉ dịch vụ và nhóm của điểm đến đó (kể cả điểm đến đang tắt — sửa nháp có sẵn); `tat-ca` ⇒ mọi điểm đến.
      // Mã kiểm bằng SQL của catalog (`nhanDiemDen` đọc view công bố v_loc_destination) — không import locations.
      const ddTho = url.searchParams.get("diemDen");
      const dsDd = await nhanDiemDen(env.DB);
      if (ddTho !== null && ddTho !== TAT_CA_DIEM_DEN && !dsDd.ten.has(ddTho)) return DIEM_DEN_LA();
      const diemDen = ddTho === TAT_CA_DIEM_DEN ? undefined : (ddTho ?? dsDd.macDinh ?? undefined);
      // ADR-0146 Đ4: Đối tác (kể cả lai) bị ép bên đặt không thấy dịch vụ luật bán chặn cho loại của mình.
      return json((await catalogForOrderForm(env, { showSyncError: isOffice(staff), biChan: dichVuBiChanChoToi, muaVu: { xemMucTang: isOffice(staff) && !holdsPartner(staff) }, diemDen, kemNgungBanNgay: true })) satisfies CatalogPublicResponse);
    }),

    // ---- Đặc điểm dịch vụ (ADR-0152; kế hoạch 2026-10-30 T7) — khai TRƯỚC mọi route `/api/catalog/:code…` ----------------------------
    ...coVeRoutes,
    ...nguonVeRoutes, // ADR-0175 Đ1.2: ô «Vé do ai phát»
    ...soHoTroRoutes, // ADR-0231: ô «Hotline trên vé»
    ...ngungBanNgayRoutes, // ADR-0220: «Ngừng bán theo ngày»
    ...giaMuaVuRoutes, // ADR-0229: «Giá mùa vụ»
    ...chinhSachGiaRoutes, // ADR-0266: «Chính sách giá»
    ...chiTietRoutes, // ADR-0201 Đ1: tên hiển thị + mô tả
    ...anhRoutes, // ADR-0201 Đ3: ảnh đại diện
    ...dacDiemRoutes,
    ...thungRacDichVuRoutes(), // ADR-0238 Phần 3: Xoá / Khôi phục / Thùng rác của dịch vụ — trước mọi route `/api/catalog/:code…` bên dưới

    // ---- Admin -----------------------------------------------------------------------------
    // Huy hiệu "Dịch vụ & giá" ở thanh bên: CHỈ số dịch vụ lệch giá Sheet (trước: tải nguyên `/api/catalog/admin` ở mọi trang của Quản trị). Cùng cổng và cùng ô quyền
    // `admin.manage`, cùng phép đếm (`conflicts.length > 0` của `adminItem`) — bài `dem-xung-dot.test.ts` ép. Khai TRƯỚC mọi route `/api/catalog/:code…`.
    route("GET", "/api/catalog/dem-xung-dot", "admin", async ({ env, staff }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const [tatCa, daXoa] = await Promise.all([loadAll(env.DB), maDichVuDaXoaNoi(env.DB)]);
      const items = tatCa.filter((s) => !daXoa.has(s.code)); // ADR-0238 Phần 3: dịch vụ đã xoá không tính vào huy hiệu
      return json({ conflictCount: items.filter((s) => adminItem(s, null, "GROUP").conflicts.length > 0).length } satisfies CatalogConflictCountResponse);
    }),

    route("GET", "/api/catalog/admin", "admin", async ({ env, staff }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const [tatCa, state, nhomTheoDichVu, nhoms, quyTac, chiTiet, daXoa, phiDon, diemDen] = await Promise.all([loadAll(env.DB), getSyncState(env.DB), nhomHienHanhTheoMa(env.DB), danhSachNhom(env.DB), quyTacDuaDonTheoMa(env.DB), chiTietHienHanh(env.DB), maDichVuDaXoaNoi(env.DB), giaGocPhiDonHienTai(env.DB), diemDenTheoDichVu(env.DB)]);
      // ADR-0238 Phần 3: dịch vụ ở Thùng rác rời màn Danh mục (Toàn quyền thấy ở «Thùng rác»), kể cả vấn đề đồng bộ đã lưu trước lúc xoá.
      const items = tatCa.filter((s) => !daXoa.has(s.code));
      return json({
        items: items.map((s) => adminItem(s, nhomTheoDichVu.get(s.code) ?? null, quyTac.get(s.code) ?? "GROUP", chiTiet.get(s.code), phiDon.get(s.code), diemDen.get(s.code) ?? "")),
        sync: { ...state, problems: state.problems.filter((p) => p.code === undefined || !daXoa.has(p.code)) },
        groups: nhoms.map((g) => nhomDto(g, g.service_count)),
      } satisfies CatalogAdminResponse);
    }),

    // ---- Nhóm dịch vụ (ADR-0058 Đ3, Đ4) — cổng admin + can(admin.manage) DÒNG ĐẦU thân, trước mọi đọc thân/truy vấn. Khai TRƯỚC route `/api/catalog/:code…`.
    // Máy chủ KIỂM TRƯỚC khi ghi (nhóm có không, đang bật không, mã dịch vụ có trong danh mục không) — không phân loại lỗi bằng chữ lỗi của CSDL
    // (trigger `ctl_group_inactive` nổ cả khi mã nhóm không tồn tại). Lỗi CSDL còn lại (đua `seq`, đua tên) → 409. Dữ liệu + nhật ký MỘT `db.batch`.
    route("GET", "/api/catalog/groups", "admin", async ({ env, staff }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const [nhoms, nhomTheoDichVu, tatCa, daXoa] = await Promise.all([danhSachNhom(env.DB), nhomHienHanhTheoMa(env.DB), loadAll(env.DB), maDichVuDaXoaNoi(env.DB)]);
      const items = tatCa.filter((s) => !daXoa.has(s.code)); // ADR-0238 Phần 3: «Chưa phân loại» không đếm dịch vụ đã xoá (số trên nhóm cũng vậy — nhom-repo)
      // "Chưa phân loại" cùng gốc với cột Nhóm của màn Danh mục: mọi dịch vụ của danh mục (kể cả ẩn / đã rời Sheet) không có nhóm hiện hành.
      const chuaPhanLoai = items.filter((s) => (nhomTheoDichVu.get(s.code) ?? null) === null).length;
      return json({ groups: nhoms.map((g) => nhomDto(g, g.service_count)), chuaPhanLoai } satisfies CatalogGroupsResponse);
    }),

    route("POST", "/api/catalog/groups", "admin", async ({ env, request, staff }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const body = await readJson(request);
      const ten = kiemTenNhom(body?.name);
      if (!ten.ok) return error(400, "invalid_input", ten.message);
      if (body?.sortOrder !== undefined && !laThuTu(body.sortOrder)) return error(400, "invalid_input", LOI_THU_TU);
      // ADR-0253 Đ2.1, Đ2.7: điểm đến (vắng ⇒ mặc định), dấu «nhóm thuê xe» (vắng ⇒ không). Mã lạ ⇒ 400; điểm đến đang tắt vẫn gán được (trang ghép mục 5).
      if (body?.diemDen !== undefined && (typeof body.diemDen !== "string" || !MA_DIEM_DEN_RE.test(body.diemDen))) return DIEM_DEN_LA();
      if (body?.laNhomThueXe !== undefined && typeof body.laNhomThueXe !== "boolean") return error(400, "invalid_input", LOI_DAU_THUE_XE);
      const [nhoms, dd] = await Promise.all([danhSachNhom(env.DB), nhanDiemDen(env.DB)]);
      const diemDen = typeof body?.diemDen === "string" ? body.diemDen : dd.macDinh;
      if (diemDen === null || !dd.ten.has(diemDen)) return DIEM_DEN_LA();
      const laNhomThueXe = body?.laNhomThueXe === true;
      // ADR-0253 Đ2.2: tên chỉ cấm trùng giữa các nhóm đang dùng CÙNG điểm đến.
      if (nhoms.some((g) => g.active === 1 && g.name === ten.value && g.destination_code === diemDen)) return TRUNG_TEN(ten.value);
      const sortOrder = laThuTu(body?.sortOrder) ? body.sortOrder : nhoms.reduce((m, g) => Math.max(m, g.sort_order), 0) + 1;
      const code = maNhomMoi();
      const now = new Date().toISOString();
      // Chữ nhật ký: tên (như cũ); nêu điểm đến khi có từ hai điểm đến, nêu dấu thuê xe khi bật.
      const them = [dd.ten.size >= 2 ? `điểm đến ${dd.ten.get(diemDen)}` : "", laNhomThueXe ? "nhóm thuê xe" : ""].filter((x) => x !== "");
      try {
        await env.DB.batch([
          themNhom(env.DB, { code, name: ten.value, sortOrder, diemDen, laNhomThueXe, staffId: staff.id, now }),
          auditStatement(env.DB, { staffId: staff.id, action: "catalog_group_created", at: now, targetType: "catalog", detail: them.length > 0 ? `${ten.value} (${them.join("; ")})` : ten.value }),
        ]);
      } catch {
        return error(409, "conflict", "Chưa thêm được nhóm — có thể vừa có người thêm nhóm cùng tên. Tải lại rồi thử lại.");
      }
      const moi = await nhomTheoMa(env.DB, code);
      if (!moi) return error(500, "internal", "Đã thêm nhóm nhưng chưa đọc lại được. Tải lại trang.");
      return json({ group: nhomDto(moi, 0) } satisfies CatalogGroupResponse, 201, { location: "/catalog" });
    }),

    route("PATCH", "/api/catalog/groups/:code", "admin", async ({ env, request, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const nhomXoa = await chanGhiCauHinhDaXoa("nhom_dich_vu", params.code ?? ""); // ADR-0267 bản một: nhóm đã xoá ⇒ 410 trước mọi đọc thân (trigger 0237 là lưới)
      if (nhomXoa) return nhomXoa;
      const body = await readJson(request);
      if (!body) return error(400, "invalid_input", "Dữ liệu không hợp lệ.");
      const expected = body.expectedUpdatedAt;
      if (typeof expected !== "string" || expected.length === 0) return error(400, "invalid_input", "Thiếu mốc sửa gần nhất của nhóm — tải lại rồi thử lại.");
      let name: string | undefined;
      if (body.name !== undefined) {
        const t = kiemTenNhom(body.name);
        if (!t.ok) return error(400, "invalid_input", t.message);
        name = t.value;
      }
      if (body.sortOrder !== undefined && !laThuTu(body.sortOrder)) return error(400, "invalid_input", LOI_THU_TU);
      if (body.active !== undefined && typeof body.active !== "boolean") return error(400, "invalid_input", "Trạng thái dùng / tắt không hợp lệ.");
      if (body.transferEnabled !== undefined && typeof body.transferEnabled !== "boolean") return error(400, "invalid_input", "Cờ «Có đưa đón» của nhóm phải là bật hoặc tắt.");
      if (body.diemDen !== undefined && (typeof body.diemDen !== "string" || !MA_DIEM_DEN_RE.test(body.diemDen))) return DIEM_DEN_LA();
      if (body.laNhomThueXe !== undefined && typeof body.laNhomThueXe !== "boolean") return error(400, "invalid_input", LOI_DAU_THUE_XE);
      if (name === undefined && body.sortOrder === undefined && body.active === undefined && body.transferEnabled === undefined && body.diemDen === undefined && body.laNhomThueXe === undefined) {
        return error(400, "invalid_input", "Không có gì để thay đổi.");
      }
      const dd = await nhanDiemDen(env.DB);
      if (typeof body.diemDen === "string" && !dd.ten.has(body.diemDen)) return DIEM_DEN_LA();
      const cu = params.code ? await nhomTheoMa(env.DB, params.code) : null;
      if (!cu) return KHONG_CO_NHOM();
      if (cu.updated_at !== expected) return NHOM_VUA_DOI();
      const dangBat = cu.active === 1;
      const coDuaDon = cu.transfer_enabled === 1;
      const moi = {
        name: name ?? cu.name, sortOrder: laThuTu(body.sortOrder) ? body.sortOrder : cu.sort_order, active: typeof body.active === "boolean" ? body.active : dangBat,
        transferEnabled: typeof body.transferEnabled === "boolean" ? body.transferEnabled : coDuaDon,
        diemDen: typeof body.diemDen === "string" ? body.diemDen : cu.destination_code,
        laNhomThueXe: typeof body.laNhomThueXe === "boolean" ? body.laNhomThueXe : cu.is_vehicle_rental === 1,
      };
      const doi: string[] = [];
      if (moi.name !== cu.name) doi.push(`tên ${cu.name} → ${moi.name}`);
      if (moi.sortOrder !== cu.sort_order) doi.push(`thứ tự ${cu.sort_order} → ${moi.sortOrder}`);
      if (moi.active !== dangBat) doi.push(moi.active ? "đã tắt → đang dùng" : "đang dùng → đã tắt");
      if (moi.transferEnabled !== coDuaDon) doi.push(moi.transferEnabled ? "đưa đón: tắt → bật" : "đưa đón: bật → tắt"); // ADR-0118 Đ1: dùng hành động nhật ký sẵn có
      // ADR-0253 Đ2.1, Đ2.7: đổi điểm đến, đổi dấu thuê xe — dùng hành động nhật ký sẵn có, trước → sau bằng TÊN điểm đến.
      if (moi.diemDen !== cu.destination_code) doi.push(`điểm đến ${dd.ten.get(cu.destination_code) ?? cu.destination_code} → ${dd.ten.get(moi.diemDen) ?? moi.diemDen}`);
      if (moi.laNhomThueXe !== (cu.is_vehicle_rental === 1)) doi.push(moi.laNhomThueXe ? "nhóm thuê xe: không → có" : "nhóm thuê xe: có → không");
      if (doi.length === 0) return json({ group: nhomDto(cu, await demDichVuHienThiCuaNhom(env.DB, cu.code)) } satisfies CatalogGroupResponse); // không đổi gì
      if (moi.active && (moi.name !== cu.name || !dangBat || moi.diemDen !== cu.destination_code)) {
        // Tên chỉ cấm trùng giữa các nhóm ĐANG DÙNG cùng điểm đến (chỉ mục duy nhất một phần WHERE active = 1 theo (điểm đến, tên) — ADR-0253 Đ2.2): đổi tên, BẬT LẠI nhóm tắt,
        // hoặc chuyển nhóm sang điểm đến khác đều phải kiểm.
        const trung = (await danhSachNhom(env.DB)).some((g) => g.code !== cu.code && g.active === 1 && g.name === moi.name && g.destination_code === moi.diemDen);
        if (trung && !dangBat) return error(409, "group_name_taken", `Không bật lại được: đã có nhóm đang dùng tên "${moi.name}". Đổi tên một trong hai nhóm trước.`);
        if (trung) return TRUNG_TEN(moi.name);
      }
      if (dangBat && !moi.active) {
        const n = await demDichVuGacTatNhom(env.DB, cu.code);
        if (n.tong > 0) return error(409, "group_not_empty", cauNhomConDichVu(n));
      }
      const now = new Date().toISOString();
      let changes = 0;
      try {
        const res = await env.DB.batch([
          suaNhom(env.DB, {
            code: cu.code, name: moi.name, sortOrder: moi.sortOrder, active: moi.active, transferEnabled: moi.transferEnabled, diemDen: moi.diemDen, laNhomThueXe: moi.laNhomThueXe,
            staffId: staff.id, now, updatedAtCu: expected,
          }),
          auditStatement(env.DB, { staffId: staff.id, action: "catalog_group_updated", at: now, targetType: "catalog", detail: `${cu.name}: ${doi.join("; ")}` }, "changes() > 0"),
        ]);
        changes = res[0]?.meta.changes ?? 0;
      } catch {
        return error(409, "conflict", "Chưa lưu được nhóm — có thể vừa có người đặt cùng tên cho nhóm khác. Tải lại rồi thử lại.");
      }
      if (changes === 0) {
        // Hai lý do không ghi: mốc lệch (người khác vừa sửa), hoặc — khi tắt — có lô gán chen vào nhóm sau lần đếm ở trên (câu UPDATE tự chặn, F1).
        const lai = await nhomTheoMa(env.DB, cu.code);
        if (lai && lai.updated_at === expected && dangBat && !moi.active) {
          return error(409, "group_not_empty", cauNhomConDichVu(await demDichVuGacTatNhom(env.DB, cu.code)));
        }
        return NHOM_VUA_DOI();
      }
      const sau = await nhomTheoMa(env.DB, cu.code);
      if (!sau) return KHONG_CO_NHOM();
      return json({ group: nhomDto(sau, await demDichVuHienThiCuaNhom(env.DB, cu.code)) } satisfies CatalogGroupResponse);
    }),

    route("PUT", "/api/catalog/group-assignments", "admin", async ({ env, request, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const lo = kiemLoGan(await readJson(request));
      if (!lo.ok) return error(400, "invalid_input", lo.message);
      const { codes, groupCode } = lo.value;
      // ADR-0238 Phần 3 (ruling 1, việc hoãn a của Task 1): một mã đã xoá trong lô ⇒ 410 TRƯỚC lô — không để trigger 0199 làm đổ cả lô rồi bị bắt thành 409 «có người vừa đổi nhóm».
      const daXoa = await chanGhiCauHinhDaXoa("dich_vu", ...codes);
      if (daXoa) return daXoa;
      const nhomXoa = await chanGhiCauHinhDaXoa("nhom_dich_vu", groupCode); // ADR-0267 bản một: nhóm đích đã xoá ⇒ 410 (không phải 409 «đang tắt»)
      if (nhomXoa) return nhomXoa;
      if (groupCode !== null) {
        const dich = await nhomTheoMa(env.DB, groupCode);
        if (!dich) return KHONG_CO_NHOM();
        if (dich.active !== 1) return error(409, "group_inactive", "Nhóm này đang tắt — bật lại nhóm trước khi chuyển dịch vụ vào.");
      }
      const [items, nhoms] = await Promise.all([loadAll(env.DB), danhSachNhomKeCaDaXoa(env.DB)]); // chỉ đổi mã ra tên cho nhật ký (nhóm cũ có thể đã xoá)
      const coTrongDanhMuc = new Set(items.map((s) => s.code));
      const thieu = codes.filter((c) => !coTrongDanhMuc.has(c));
      if (thieu.length) return error(404, "not_found", `Không tìm thấy dịch vụ: ${thieu.join(", ")}.`);
      const now = new Date().toISOString();
      const gan = await ganNhomStatements(env.DB, { codes, groupCode, staffId: staff.id, now });
      if (gan.statements.length === 0) return json({ doi: 0, boQua: gan.boQua.length } satisfies CatalogGroupAssignResponse);
      const tenNhom = new Map(nhoms.map((g) => [g.code, g.name]));
      const ten = (code: string | null) => (code === null ? null : (tenNhom.get(code) ?? null));
      // ADR-0058 Đ3: mỗi dịch vụ đổi một dòng nhật ký, cùng lô với dòng gán — detail chỉ TÊN nhóm cũ → mới (không SĐT, email, MST).
      const nhatKy = gan.doi.map((d) =>
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_group_assigned", at: now, targetType: "catalog", targetId: d.serviceCode, detail: moTaDoiNhom(ten(d.tuNhom), ten(d.denNhom)) }),
      );
      try {
        await env.DB.batch([...gan.statements, ...nhatKy]);
      } catch {
        return error(409, "conflict", "Có người vừa đổi nhóm của một trong các dịch vụ này — chưa lưu gì. Tải lại rồi thử lại.");
      }
      return json({ doi: gan.doi.length, boQua: gan.boQua.length } satisfies CatalogGroupAssignResponse);
    }),

    route("GET", "/api/catalog/:code/group-history", "admin", async ({ env, params, staff }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const item = await loadByParam(env.DB, params.code);
      if (!item) return NOT_FOUND();
      // ADR-0238 Phần 3 (ruling 2): dịch vụ ở Thùng rác ⇒ 410 cho Quản trị; Toàn quyền mở được.
      const mo = await xetMoThangDaXoa(staff, () => dichVuTrongThungRacNoi(env.DB, item.code));
      if ("chan" in mo) return mo.chan;
      // `createdBy` là id tài khoản (null = Hệ thống gieo); tên người do màn Quản trị ghép từ GET /api/staff — `catalog` không phụ thuộc `staff`.
      const rows = await lichSuNhom(env.DB, item.code);
      return json({ items: rows.map((r) => ({ luc: r.valid_from_at, createdBy: r.created_by, nhom: r.group_code === null ? null : r.group_name })) } satisfies CatalogGroupHistoryResponse);
    }),

    // ADR-0149 Đ1: ô «Được đón không» của MỘT dịch vụ (Theo nhóm / Luôn đón / Không đón). Khoá lạc quan theo lựa chọn đang thấy (`expectedTransferRule`); dữ liệu + nhật ký MỘT lô,
    // nhật ký chỉ ghi khi câu chốt đổi dòng (`changes() > 0`). Đơn đã có chặng không bị động tới (ADR-0118 Đ3(c) giữ nguyên).
    route("PUT", "/api/catalog/:code/transfer-rule", "admin", async ({ env, request, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const body = await readJson(request);
      if (!body || !isQuyTacDuaDon(body.transferRule)) return error(400, "invalid_input", "Chọn một trong ba: Theo nhóm, Luôn đón, Không đón.");
      if (!isQuyTacDuaDon(body.expectedTransferRule)) return error(400, "invalid_input", "Thiếu lựa chọn đưa đón đang có của dịch vụ — tải lại rồi thử lại.");
      const item = await loadByParam(env.DB, params.code);
      if (!item) return NOT_FOUND();
      const daXoa = await chanGhiCauHinhDaXoa("dich_vu", item.code); // ADR-0238 Phần 3 (ruling 1)
      if (daXoa) return daXoa;
      const cu = await quyTacDuaDonCua(env.DB, item.code);
      if (cu !== body.expectedTransferRule) return error(409, "stale", "Đưa đón của dịch vụ vừa được người khác đổi. Tải lại rồi thử lại.");
      const moi = body.transferRule;
      if (moi === cu) return json({ item: await adminItemKemNhom(env.DB, item) } satisfies CatalogItemResponse); // không đổi gì
      const now = new Date().toISOString();
      const doi = doiQuyTacDuaDonStatements(env.DB, { serviceCode: item.code, cu, moi, staffId: staff.id, now });
      let changes = 0;
      try {
        const res = await env.DB.batch([
          ...doi.statements,
          auditStatement(env.DB, { staffId: staff.id, action: "catalog_service_transfer_set", at: now, targetType: "catalog", targetId: item.code, detail: moTaDoiQuyTac(cu, moi) }, "changes() > 0"),
        ]);
        changes = res[doi.chot]?.meta.changes ?? 0;
      } catch {
        return error(409, "stale", "Đưa đón của dịch vụ vừa được người khác đổi. Tải lại rồi thử lại.");
      }
      if (changes === 0) return error(409, "stale", "Đưa đón của dịch vụ vừa được người khác đổi. Tải lại rồi thử lại.");
      return json({ item: await adminItemKemNhom(env.DB, item) } satisfies CatalogItemResponse);
    }),

    // ADR-0242 Đ1.2: danh mục không còn đồng bộ từ Google Sheet — nút «Đồng bộ ngay» (bản PWA còn đệm có thể còn gọi) nhận 410. Kiểm quyền vẫn trước (ADR-0186 Đ3).
    route("POST", "/api/catalog/sync", "office", async ({ staff }) => {
      if (!can(staff, "catalog.sync")) return error(403, "forbidden", "Tài khoản này không được bấm «Đồng bộ ngay từ Google Sheet».");
      return error(410, "da_ngung", CAU_DONG_BO_DA_NGUNG);
    }),

    // ADR-0242 Đ2: Thêm / Sửa dịch vụ (`POST /api/catalog`, `PUT /api/catalog/:code`) — SAU route tĩnh `PUT /api/catalog/group-assignments` (`:code` khớp cả «group-assignments»).
    ...suaDichVuRoutes(adminItemKemNhom),

    // ADR-0242 Đ2.3: lớp giá ghi đè gộp vào giá chính — «Ghi đè giá» / «Ẩn» (PATCH), «Giữ ghi đè» (ack), «Bỏ ghi đè giá» (override) trả 410 `trang_cu` cho bản PWA còn đệm.
    // Thứ tự: quyền → cổng dịch vụ đã xoá (giữ hàng rào ruling 1: mã ở Thùng rác vẫn 410 da_xoa) → 410 trang_cu. Không route nào ghi gì.
    route("PATCH", "/api/catalog/:code", "admin", async ({ params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const daXoa = await chanGhiCauHinhDaXoa("dich_vu", params.code ?? ""); // ADR-0238 Phần 3 (ruling 1)
      if (daXoa) return daXoa;
      return TRANG_CU();
    }),

    // ADR-0169 Đ5: Ngừng bán, Mở bán lại cho Quản lý bán hàng. Tuyến riêng để không phải mở PATCH trên (PATCH còn sửa giá, chỉ admin.manage).
    route("PUT", "/api/catalog/:code/ngung-ban", "office", async ({ env, request, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "catalog.hidden.write") || holdsPartner(staff)) return error(403, "forbidden", "Tài khoản này không ngừng bán được dịch vụ.");
      const item = await loadByParam(env.DB, params.code);
      if (!item) return NOT_FOUND();
      const daXoa = await chanGhiCauHinhDaXoa("dich_vu", item.code); // ADR-0238 Phần 3 (ruling 1): dịch vụ đã xoá không mở bán lại được — khôi phục trước
      if (daXoa) return daXoa;
      const ngungBan = ((await readJson(request)) as { ngungBan?: unknown } | null)?.ngungBan;
      if (typeof ngungBan !== "boolean") return error(400, "invalid_input", "Chọn ngừng bán hoặc mở bán lại.");
      if (applyOverride(item.prices, item.override).hidden !== ngungBan) {
        await saveOverride(env.DB, item.code, patchOverride(item.prices, item.override, { hidden: ngungBan }), staff.id, new Date().toISOString(), [{ action: ngungBan ? "catalog_hidden" : "catalog_unhidden" }]);
      }
      return json({ code: item.code, ngungBan } satisfies CatalogNgungBanResponse);
    }),

    route("POST", "/api/catalog/:code/ack", "admin", async ({ params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const daXoa = await chanGhiCauHinhDaXoa("dich_vu", params.code ?? ""); // ADR-0238 Phần 3 (ruling 1)
      if (daXoa) return daXoa;
      return TRANG_CU();
    }),

    route("DELETE", "/api/catalog/:code/override", "admin", async ({ params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const daXoa = await chanGhiCauHinhDaXoa("dich_vu", params.code ?? ""); // ADR-0238 Phần 3 (ruling 1)
      if (daXoa) return daXoa;
      return TRANG_CU();
    }),
  ],
};
// ADR-0291: phần của catalog trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiCatalog } from "./xoa-han-loai-repo";
