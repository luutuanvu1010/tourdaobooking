// ROUTE «XOÁ» / «KHÔI PHỤC» GIẤY TỜ CỦA HỒ SƠ (người VÀ tổ chức — chung đường dẫn, loại quyết theo kiểu hồ sơ) và khối «Giấy tờ của hồ sơ» của trang «Dữ liệu đã xoá»
// (ADR-0247 Đ1–Đ4, Đ6; khuôn src/modules/catalog/thung-rac-route.ts — xoá MỘT bước). Tệp riêng — có tên ở `TEP_ROUTE_PHU.parties` của tests/audit/gom-route.mjs; `partiesModule` trải
// mảng này ngay TRƯỚC `GET /api/parties/:id/documents`.
// GÓI NỀN (2026-12-08) dựng đường dẫn, cổng vào và thứ tự cổng quyền (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»); GÓI 2 (Hồ sơ)
// dựng thân nghiệp vụ. Thứ tự mã CỐ ĐỊNH — theo các cửa ghi giấy tờ hôm nay (403 ô → 404 hồ sơ → 403 cấp bậc → 410 hồ sơ đã xoá → 404 dòng):
//   Xoá:       403 thiếu ô `data.trash` (trước mọi câu đọc) → 404 hồ sơ → 403 ngoài phạm vi (`quyenXoaGiayToNguoi` / `quyenXoaGiayToToChuc`: ô `party.document.write` + cấp bậc tài khoản)
//              → 410 hồ sơ đã xoá (`ctx.chanGhiHoSoDaXoa` — giấy tờ của hồ sơ đã xoá không xoá riêng) → 404 dòng giấy tờ → 400 lý do (để trống thì qua) → 409 đã xoá
//              → 409 `giay_to_da_an_danh` (Đ4) → 409 `giay_to_da_gia_han` → MỘT lô: câu huỷ dòng nếu đang hiện hành → chèn dấu → nhật ký.
//   Khôi phục: 403 thiếu ô `data.restore` → 404 hồ sơ → 410 hồ sơ đã xoá → 404 dòng → 400 lý do (bắt buộc) → 409 không ở dữ liệu đã xoá → lô: câu khôi phục + nhật ký gác `changes() > 0`.
// SQL ở `giay-to-thung-rac-repo.ts` (nghiêm). Giấy tờ không có điều kiện «còn vướng» nào (ADR-0247 Đ4) — gốc lắp ráp trả danh sách rỗng cho hai loại `giay_to_nguoi`, `giay_to_to_chuc`.
// Nhật ký `party_document_trashed` / `_restored`, `party_org_document_trashed` / `_restored`: đích là mã HỒ SƠ, chi tiết = tên loại giấy tờ + lý do — KHÔNG số giấy tờ, KHÔNG nơi cấp
// (HC 5.12, 5.20). Ca không lộ số: src/giay-to-khong-lo-so.test.ts; ca nghiệp vụ: src/modules/parties/giay-to-thung-rac.test.ts. Lệnh Xoá / Khôi phục KHÔNG gọi cổng
// `ctx.chanGhiCauHinhDaXoa` (đúng tám lệnh ở `LENH_XOA_VAN_HANH` của tests/audit/thung-rac-cau-hinh-ghi-ds.mjs): dòng đã xoá ⇒ 409 `da_xoa` như mọi lệnh Xoá, không 410.
import { auditStatement } from "../audit";
import type { ThungRacGiayToHoSoResponse } from "../../shared/contracts";
import { error, json, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaGiayToNguoi, quyenXoaGiayToToChuc } from "../../shared/quyen-xoa";
import { route, type Route } from "../../shared/router";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import {
  CAU_GIAY_TO_CHUA_HUY, CAU_GIAY_TO_DA_AN_DANH, CAU_GIAY_TO_DA_GIA_HAN, CAU_GIAY_TO_KHONG_O_THUNG_RAC, laLoiChuaTat, laLoiGiayToDaAnDanh, MA_CHUA_TAT, MA_GIAY_TO_DA_AN_DANH,
  MA_GIAY_TO_DA_GIA_HAN,
} from "../../shared/thung-rac-cau-hinh";
import { CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, laLoiDaXoa, lyDoCotThungRac, lyDoCua } from "../../shared/thung-rac-ho-so";
import {
  cauChenThungRacGiayTo, cauHuyGiayToToChucKhiXoa, cauKhoiPhucThungRacGiayTo, danhSachThungRacGiayToHoSo, giayToHoSoTheoMa, giayToNguoiTrongThungRac, giayToToChucTrongThungRac,
  laVaDongMoThungRacGiayToNguoi, laVaDongMoThungRacGiayToToChuc, type LoaiGiayToHoSo,
} from "./giay-to-thung-rac-repo";
import { findParty, voidPersonDocStatement } from "./repository";
import { PARTY_ID_RE } from "./rules";

const KHONG_THAY_HO_SO = () => error(404, "not_found", "Không tìm thấy hồ sơ.");
/** Cùng mã và cùng câu với `DA_GOP` của ./index.ts (tệp đó nhập tệp này nên không nhập ngược lại được). */
const DA_GOP = () => error(409, "party_merged", "Hồ sơ này đã gộp vào hồ sơ khác — mở hồ sơ chính để sửa.");
const KHONG_THAY_GIAY_TO = () => error(404, "not_found", "Không tìm thấy giấy tờ này ở hồ sơ.");
const DA_GIA_HAN = () => error(409, MA_GIAY_TO_DA_GIA_HAN, CAU_GIAY_TO_DA_GIA_HAN);
const DA_AN_DANH = () => error(409, MA_GIAY_TO_DA_AN_DANH, CAU_GIAY_TO_DA_AN_DANH);
const CHUA_HUY = () => error(409, MA_CHUA_TAT, CAU_GIAY_TO_CHUA_HUY);
const KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", CAU_GIAY_TO_KHONG_O_THUNG_RAC);
// Cùng câu với khối Hồ sơ (thung-rac-route.ts) và khối Dịch vụ.
const CHUA_DOC_DUOC_NGUOI_XOA = () => error(503, "unavailable", "Chưa đọc được danh sách dữ liệu đã xoá. Thử lại sau ít phút.");
/** Mã dòng giấy tờ: chữ, số, gạch nối (mã dòng gieo từ phiếu đăng ký / lô cũ không chắc là UUID chữ thường) — câu SQL nhận tham số, khuôn này chỉ chặn chuỗi lạ. */
const MA_DONG_RE = /^[0-9A-Za-z-]{1,64}$/;
const loaiCua = (kind: string): LoaiGiayToHoSo => (kind === "PERSON" ? "nguoi" : "to_chuc");
const daTrongThungRac = (db: D1Database, loai: LoaiGiayToHoSo, id: string) => (loai === "nguoi" ? giayToNguoiTrongThungRac(db, id) : giayToToChucTrongThungRac(db, id));
const ACTION = { nguoi: { xoa: "party_document_trashed", khoiPhuc: "party_document_restored" }, to_chuc: { xoa: "party_org_document_trashed", khoiPhuc: "party_org_document_restored" } } as const;

export const giayToThungRacRoutes = (): Route[] => [
  // Trang «Dữ liệu đã xoá» — khối «Giấy tờ của hồ sơ» (người và tổ chức chung): chỉ người giữ ô `data.restore`. Không số giấy tờ, không nơi cấp; tên người xoá qua `ctx.nhanNhanVien`.
  route("GET", "/api/parties/documents/thung-rac", "office", async ({ env, staff, nhanNhanVien }) => {
    if (!can(staff, "data.restore") && !can(staff, "data.purge")) return CHI_TOAN_QUYEN(); // ADR-0291 Đ1: Quản trị xem để «Xoá hẳn»
    const rows = await danhSachThungRacGiayToHoSo(env.DB);
    const nhan = await nhanNhanVien([...new Set(rows.map((r) => r.deleted_by))]);
    if (nhan === null) return CHUA_DOC_DUOC_NGUOI_XOA();
    const giayTo = rows.map((r) => ({
      id: r.id, hoSoId: r.party_id, tenHoSo: r.display_name, loaiHoSo: r.party_kind, tenLoai: r.type_name, hetHan: r.expiry_date, nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason,
    }));
    return json({ giayTo } satisfies ThungRacGiayToHoSoResponse);
  }),

  // XOÁ một dòng giấy tờ của hồ sơ — MỘT bước (ADR-0247 Đ3): dòng hiện hành thì lô tự huỷ dòng trước câu chèn dấu.
  route("POST", "/api/parties/:id/documents/:did/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const hoSo = PARTY_ID_RE.test(id) ? await findParty(env.DB, id) : null;
    if (!hoSo) return KHONG_THAY_HO_SO();
    const acc = await ctx.partyAccount(id);
    const quyen = hoSo.party_kind === "PERSON" ? quyenXoaGiayToNguoi(staff, acc) : quyenXoaGiayToToChuc(staff, acc);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "giay_to_ho_so"));
    if (hoSo.merged_into_id !== null) return DA_GOP(); // ADR-0068 G16: hồ sơ đã gộp chỉ đọc, như mọi cửa ghi giấy tờ khác
    const hoSoDaXoa = await ctx.chanGhiHoSoDaXoa(id); // sau cổng xem (ô + cấp bậc), trước dòng giấy tờ và trạng thái — như các cửa ghi giấy tờ hôm nay
    if (hoSoDaXoa) return hoSoDaXoa;
    const loai = loaiCua(hoSo.party_kind);
    const did = params.did ?? "";
    const dong = MA_DONG_RE.test(did) ? await giayToHoSoTheoMa(env.DB, loai, did, id) : null;
    if (!dong) return KHONG_THAY_GIAY_TO();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw)); // chủ 3/12: Xoá không bắt buộc lý do
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await daTrongThungRac(env.DB, loai, did)) return DA_XOA();
    if (dong.da_an_danh === 1) return DA_AN_DANH(); // Đ4: dòng đã ẩn danh thuộc luồng xoá dữ liệu cá nhân
    if (dong.da_huy !== 1 && dong.da_gia_han === 1) return DA_GIA_HAN(); // Đ4: dòng cũ đã được gia hạn — xoá dòng mới hơn trước
    const at = new Date().toISOString();
    const huy = dong.da_huy === 1 ? [] : [
      loai === "nguoi"
        ? voidPersonDocStatement(env.DB, did, id, dong.updated_at, staff.id, at)
        : cauHuyGiayToToChucKhiXoa(env.DB, { id: did, partyId: id, expectedUpdatedAt: dong.updated_at, at, by: staff.id }),
    ];
    try {
      await env.DB.batch([
        ...huy, // dòng đổi giữa lúc đọc và lúc ghi (khoá lạc quan trượt) ⇒ dòng vẫn chưa huỷ ⇒ câu chèn dưới vấp `chua_tat:` ⇒ cả lô lui
        cauChenThungRacGiayTo(env.DB, loai, { id: did, at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, { staffId: staff.id, action: ACTION[loai].xoa, at, targetType: "party", targetId: id, detail: `${dong.type_name} · ${lyDoXoaDeLuu(lyDoCua(raw))}` }),
      ]);
    } catch (e) {
      if ((loai === "nguoi" ? laVaDongMoThungRacGiayToNguoi(e) : laVaDongMoThungRacGiayToToChuc(e)) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc
      if (laLoiGiayToDaAnDanh(e)) return DA_AN_DANH();
      if (/(person|organization)_document_superseded/.test(e instanceof Error ? e.message : "")) return DA_GIA_HAN(); // ai đó gia hạn giữa lúc đọc và lúc ghi
      if (laLoiChuaTat(e)) return CHUA_HUY();
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC một dòng giấy tờ của hồ sơ: dòng trở về như một dòng đã huỷ trong lịch sử, không thành hiện hành; ảnh đính kèm còn đủ (Đ6).
  route("POST", "/api/parties/:id/documents/:did/khoi-phuc", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    const hoSo = PARTY_ID_RE.test(id) ? await findParty(env.DB, id) : null;
    if (!hoSo) return KHONG_THAY_HO_SO();
    if (hoSo.merged_into_id !== null) return DA_GOP(); // ADR-0068 G16: hồ sơ đã gộp chỉ đọc
    const hoSoDaXoa = await ctx.chanGhiHoSoDaXoa(id); // hồ sơ đã xoá: khôi phục hồ sơ trước
    if (hoSoDaXoa) return hoSoDaXoa;
    const loai = loaiCua(hoSo.party_kind);
    const did = params.did ?? "";
    const dong = MA_DONG_RE.test(did) ? await giayToHoSoTheoMa(env.DB, loai, did, id) : null;
    if (!dong) return KHONG_THAY_GIAY_TO();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (!(await daTrongThungRac(env.DB, loai, did))) return KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacGiayTo(env.DB, loai, { id: did, at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: ACTION[loai].khoiPhuc, at, targetType: "party", targetId: id, detail: `${dong.type_name} · ${lyDo}` }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return KHONG_O_THUNG_RAC(); // người khác vừa khôi phục
    return json({ ok: true });
  }),
];
