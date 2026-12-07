// ROUTE «THÊM / SỬA DỊCH VỤ» (ADR-0242 Đ2): Nền tảng là nguồn duy nhất của danh mục — `POST /api/catalog` (thêm), `PUT /api/catalog/:code` (sửa). Tệp riêng — có tên ở
// `TEP_ROUTE_PHU.catalog` của tests/audit/gom-route.mjs; `catalogModule` trải mảng này SAU route tĩnh `PUT /api/catalog/group-assignments` (`:code` khớp cả chữ có gạch ngang).
// Quyền: cổng `admin` + `can(staff, "admin.manage")` DÒNG ĐẦU thân, tài khoản giữ quyền Đối tác ⇒ 403. Sửa: `chanGhiCauHinhDaXoa` trước mọi đọc thân (dịch vụ ở Thùng rác ⇒ 410).
// Ghi MỘT `db.batch`: dòng dịch vụ (sửa: khoá lạc quan trong câu) → nhật ký (`changes() > 0`) → dòng giá gốc phí đưa đón mới CHỈ khi đổi (bảng chỉ-thêm) → dòng chi tiết mới CHỈ khi mô tả đổi
// hoặc còn tên hiển thị cũ (gỡ để tên chính có hiệu lực — ADR-0242 Đ2.3) → dọn phần giá ghi đè còn sót (Đ2.3; dịch vụ ở Thùng rác lúc migration 0201). Hai câu chỉ-thêm tự gác theo `catalog_item.updated_at` = lúc ghi của CHÍNH lô (lô thua không để lại dòng).
import { auditStatement } from "../audit";
import type { CatalogAdminItemDto, CatalogItemResponse } from "../../shared/contracts";
import { error, json, readJson } from "../../shared/http";
import { sinhMa } from "../../shared/ma-dinh-danh";
import { CATALOG_CODE_RE } from "../../shared/order-lines";
import { can, holdsPartner } from "../../shared/permissions";
import { route, type Route } from "../../shared/router";
import { kiemDichVu, type DichVuNhap } from "../../shared/sua-dich-vu";
import { cauThemChiTietTheoDichVu, chiTietHienHanh, chiTietMoiNhat } from "./chi-tiet-repo";
import { cauGhiGiaGocPhiDonTheoDichVu, giaGocMoiNhat, giaGocPhiDonTheoMa } from "./phi-don-goc-repo";
import { loadOne, type StoredItem } from "./repository";
import { applyOverride, moTaDoiDichVu, moTaThemDichVu, type DichVuSoSanh } from "./rules";
import { cauDonGiaGhiDe, cauSuaDichVu, cauThemDichVu } from "./sua-dich-vu-repo";

const CAM = () => error(403, "forbidden", "Chỉ quản trị viên được thêm, sửa dịch vụ.");
const KHONG_CO = () => error(404, "not_found", "Không tìm thấy dịch vụ.");
const DA_DOI = () => error(409, "stale", "Dịch vụ vừa được người khác sửa. Tải lại rồi thử lại.");

/** Mốc ghi của lô: sau mọi mốc đã có (dòng dịch vụ, dòng chi tiết, dòng giá gốc mới nhất) để view hiện hành chọn đúng dòng mới và khoá lạc quan luôn đổi. */
function mocGhi(now: Date, ...moc: (string | null | undefined)[]): string {
  const sau = Math.max(now.getTime(), ...moc.map((m) => (m ? Date.parse(m) + 1 : Number.NEGATIVE_INFINITY)).filter((n) => Number.isFinite(n)));
  return new Date(sau).toISOString();
}

const soSanh = (dv: DichVuNhap): DichVuSoSanh => ({ ten: dv.ten, donVi: dv.donVi, gia: dv.gia, ghiChu: dv.ghiChu, phiDon: dv.phiDon, moTa: dv.moTa });

/**
 * `docItem`: dựng `CatalogAdminItemDto` (kèm nhóm, đưa đón, chi tiết) — `index.ts` truyền vào để phản hồi cùng hình `GET /api/catalog/admin`.
 */
export const suaDichVuRoutes = (docItem: (db: D1Database, s: StoredItem) => Promise<CatalogAdminItemDto>): Route[] => [
  route("POST", "/api/catalog", "admin", async ({ env, request, staff }) => {
    if (!can(staff, "admin.manage") || holdsPartner(staff)) return CAM();
    const k = kiemDichVu(await readJson(request));
    if (!k.ok) return error(400, "invalid_input", k.cau);
    const dv = k.giaTri;
    const ma = sinhMa("DV", crypto.getRandomValues(new Uint8Array(8)));
    const at = mocGhi(new Date(), await chiTietMoiNhat(env.DB), await giaGocMoiNhat(env.DB));
    const coPhiDon = dv.phiDon.moiKhach !== null || dv.phiDon.xeRieng !== null;
    try {
      await env.DB.batch([
        cauThemDichVu(env.DB, { ma, dv, at }),
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_item_created", at, targetType: "catalog", targetId: ma, detail: moTaThemDichVu(soSanh(dv)) }),
        ...(coPhiDon ? [cauGhiGiaGocPhiDonTheoDichVu(env.DB, { catalogCode: ma, moiKhach: dv.phiDon.moiKhach, xeRieng: dv.phiDon.xeRieng, at, by: staff.id })] : []),
        ...(dv.moTa !== null
          ? [cauThemChiTietTheoDichVu(env.DB, { id: crypto.randomUUID(), ma, tenHienThi: null, moTa: dv.moTa, khoaAnh: null, tenSheet: dv.ten, at, by: staff.id })]
          : []),
      ]);
    } catch (e) {
      if (/UNIQUE|PRIMARY KEY/i.test(String((e as Error)?.message ?? e))) return error(409, "conflict", "Chưa thêm được dịch vụ. Hãy thử lại.");
      throw e;
    }
    const moi = await loadOne(env.DB, ma);
    if (!moi) return error(500, "internal", "Đã thêm dịch vụ nhưng chưa đọc lại được. Tải lại trang.");
    return json({ item: await docItem(env.DB, moi) } satisfies CatalogItemResponse, 201, { location: "/catalog" });
  }),

  route("PUT", "/api/catalog/:code", "admin", async ({ env, request, params, staff, chanGhiCauHinhDaXoa }) => {
    if (!can(staff, "admin.manage") || holdsPartner(staff)) return CAM();
    const item = params.code && CATALOG_CODE_RE.test(params.code) ? await loadOne(env.DB, params.code) : null;
    if (!item) return KHONG_CO();
    const daXoa = await chanGhiCauHinhDaXoa("dich_vu", item.code); // ADR-0242 Đ2.6, ADR-0238 Phần 3 (ruling 1)
    if (daXoa) return daXoa;
    const raw = await readJson(request);
    const expected = raw?.expectedUpdatedAt;
    if (typeof expected !== "string" || expected.length === 0) return error(400, "invalid_input", "Thiếu mốc sửa gần nhất của dịch vụ — tải lại rồi thử lại.");
    const k = kiemDichVu(raw);
    if (!k.ok) return error(400, "invalid_input", k.cau);
    if (item.updatedAt !== expected) return DA_DOI();
    const dv = k.giaTri;
    const [chiTiet, phiDon] = await Promise.all([chiTietHienHanh(env.DB), giaGocPhiDonTheoMa(env.DB, [item.code])]);
    const ct = chiTiet.get(item.code);
    const pdCu = phiDon.get(item.code) ?? null;
    // Giá «trước» = giá hiệu lực người sửa đang thấy (giá ghi đè còn sót thắng — applyOverride, như màn hình và danh mục lập đơn).
    const cu: DichVuSoSanh = { ten: item.name, donVi: item.unit, gia: applyOverride(item.prices, item.override).prices, ghiChu: item.notes, phiDon: pdCu, moTa: ct?.moTa ?? null };
    const doi = moTaDoiDichVu(cu, soSanh(dv));
    const goTenHienThi = (ct?.tenHienThi ?? null) !== null;
    // ADR-0242 Đ2.3: phần giá ghi đè còn sót (dịch vụ ở Thùng rác lúc migration 0201) được dọn cùng lô — không để nó đè giá vừa sửa.
    const donGhiDe = item.override !== null && (Object.keys(item.override.prices).length > 0 || Object.keys(item.override.base).length > 0);
    if (doi.length === 0 && !goTenHienThi && !donGhiDe) return json({ item: await docItem(env.DB, item) } satisfies CatalogItemResponse); // không đổi gì
    const doiPhiDon = (pdCu?.moiKhach ?? null) !== dv.phiDon.moiKhach || (pdCu?.xeRieng ?? null) !== dv.phiDon.xeRieng;
    const ghiChiTiet = (ct?.moTa ?? null) !== dv.moTa || goTenHienThi;
    const at = mocGhi(new Date(), item.updatedAt, await chiTietMoiNhat(env.DB), await giaGocMoiNhat(env.DB));
    const chiTietDoi = [...doi, ...(goTenHienThi ? ["gỡ tên hiển thị cũ"] : []), ...(donGhiDe ? ["bỏ giá ghi đè cũ"] : [])];
    let changes = 0;
    try {
      const res = await env.DB.batch([
        cauSuaDichVu(env.DB, { ma: item.code, dv, at, updatedAtCu: expected }),
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_item_updated", at, targetType: "catalog", targetId: item.code, detail: chiTietDoi.join("; ") }, "changes() > 0"),
        ...(doiPhiDon ? [cauGhiGiaGocPhiDonTheoDichVu(env.DB, { catalogCode: item.code, moiKhach: dv.phiDon.moiKhach, xeRieng: dv.phiDon.xeRieng, at, by: staff.id })] : []),
        ...(ghiChiTiet
          ? [cauThemChiTietTheoDichVu(env.DB, { id: crypto.randomUUID(), ma: item.code, tenHienThi: null, moTa: dv.moTa, khoaAnh: ct?.khoaAnh ?? null, tenSheet: dv.ten, at, by: staff.id })]
          : []),
        ...(donGhiDe ? [cauDonGiaGhiDe(env.DB, { ma: item.code, at, by: staff.id })] : []),
      ]);
      changes = res[0]?.meta.changes ?? 0;
    } catch (e) {
      if (/UNIQUE/i.test(String((e as Error)?.message ?? e))) return DA_DOI();
      throw e;
    }
    if (changes === 0) return DA_DOI();
    const sau = await loadOne(env.DB, item.code);
    if (!sau) return KHONG_CO();
    return json({ item: await docItem(env.DB, sau) } satisfies CatalogItemResponse);
  }),
];
