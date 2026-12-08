// ROUTE «XOÁ» / «KHÔI PHỤC» GIẤY TỜ CỦA HỒ SƠ (người VÀ tổ chức — chung đường dẫn, loại quyết theo kiểu hồ sơ) và khối «Giấy tờ của hồ sơ» của trang «Dữ liệu đã xoá»
// (ADR-0247 Đ1–Đ4, Đ6; khuôn src/modules/catalog/thung-rac-route.ts — xoá MỘT bước). Tệp riêng — có tên ở `TEP_ROUTE_PHU.parties` của tests/audit/gom-route.mjs; `partiesModule` trải
// mảng này ngay TRƯỚC `GET /api/parties/:id/documents`.
// KHUNG của GÓI NỀN (2026-12-08): đường dẫn, cổng vào và thứ tự cổng quyền đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»); phần
// thân nghiệp vụ trả 503 `chua_dung`. GÓI 2 (Hồ sơ) điền tiếp từ các dòng «GÓI 2 ĐIỀN». Thứ tự mã CỐ ĐỊNH — theo các cửa ghi giấy tờ hôm nay (403 ô → 404 hồ sơ → 403 cấp bậc → 410
// hồ sơ đã xoá → 404 dòng):
//   Xoá:       403 thiếu ô `data.trash` (trước mọi câu đọc) → 404 hồ sơ → 403 ngoài phạm vi (`quyenXoaGiayToNguoi` / `quyenXoaGiayToToChuc`: ô `party.document.write` + cấp bậc tài khoản)
//              → 410 hồ sơ đã xoá (`ctx.chanGhiHoSoDaXoa` — giấy tờ của hồ sơ đã xoá không xoá riêng) → 404 dòng giấy tờ → 400 lý do (để trống thì qua) → 409 đã xoá
//              → 409 `giay_to_da_an_danh` (Đ4) → 409 `giay_to_da_gia_han` → MỘT lô: câu huỷ dòng nếu đang hiện hành → chèn dấu → nhật ký.
//   Khôi phục: 403 thiếu ô `data.restore` → 404 hồ sơ → 410 hồ sơ đã xoá → 404 dòng → 400 lý do (bắt buộc) → 409 không ở dữ liệu đã xoá → lô: câu khôi phục + nhật ký gác `changes() > 0`.
// SQL ở `giay-to-thung-rac-repo.ts` (nghiêm). Giấy tờ không có điều kiện «còn vướng» nào (ADR-0247 Đ4) — gốc lắp ráp trả danh sách rỗng cho hai loại `giay_to_nguoi`, `giay_to_to_chuc`.
// Nhật ký `party_document_trashed` / `_restored`, `party_org_document_trashed` / `_restored`: đích là mã HỒ SƠ, chi tiết = tên loại giấy tờ + lý do — KHÔNG số giấy tờ, KHÔNG nơi cấp
// (HC 5.12, 5.20). Route giấy tờ mới phải có ca ở src/giay-to-khong-lo-so.test.ts: gói NỀN đã thêm ca cho KHUNG (ghim 503); dựng thân thật thì các ca đó đỏ — gói 2 thay bằng ca thật.
import { error } from "../../shared/http";
import { can } from "../../shared/permissions";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaGiayToNguoi, quyenXoaGiayToToChuc } from "../../shared/quyen-xoa";
import { route, type Route } from "../../shared/router";
import { CAU_CHUA_DUNG_XOA, MA_CHUA_DUNG_XOA } from "../../shared/thung-rac-cau-hinh";
import { CHI_TOAN_QUYEN, HTTP_TU_CHOI_XOA_BAN_GHI } from "../../shared/thung-rac-ho-so";
import { findParty } from "./repository";
import { PARTY_ID_RE } from "./rules";

const KHONG_THAY_HO_SO = () => error(404, "not_found", "Không tìm thấy hồ sơ.");
/** Thân nghiệp vụ chưa dựng — gói 2 thay bằng thân thật rồi bỏ hằng này. */
const CHUA_DUNG = () => error(503, MA_CHUA_DUNG_XOA, CAU_CHUA_DUNG_XOA);

export const giayToThungRacRoutes = (): Route[] => [
  // Trang «Dữ liệu đã xoá» — khối «Giấy tờ của hồ sơ» (người và tổ chức chung): chỉ người giữ ô `data.restore`. Trả `ThungRacGiayToHoSoResponse` — không số giấy tờ, không nơi cấp.
  route("GET", "/api/parties/documents/thung-rac", "office", async ({ staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    // GÓI 2 ĐIỀN: danhSachThungRacGiayToHoSo → ctx.nhanNhanVien (null ⇒ 503) → json.
    return CHUA_DUNG();
  }),

  // XOÁ một dòng giấy tờ của hồ sơ.
  route("POST", "/api/parties/:id/documents/:did/xoa", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const hoSo = PARTY_ID_RE.test(id) ? await findParty(env.DB, id) : null;
    if (!hoSo) return KHONG_THAY_HO_SO();
    const acc = await ctx.partyAccount(id);
    const quyen = hoSo.party_kind === "PERSON" ? quyenXoaGiayToNguoi(staff, acc) : quyenXoaGiayToToChuc(staff, acc);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "giay_to_ho_so"));
    const hoSoDaXoa = await ctx.chanGhiHoSoDaXoa(id); // sau cổng xem (ô + cấp bậc), trước dòng giấy tờ và trạng thái — như các cửa ghi giấy tờ hôm nay
    if (hoSoDaXoa) return hoSoDaXoa;
    // GÓI 2 ĐIỀN: 404 dòng giấy tờ (mã `params.did` thuộc đúng hồ sơ này; bảng theo kiểu hồ sơ) → 400 lý do → 409 đã xoá (giayToNguoiTrongThungRac / giayToToChucTrongThungRac)
    // → 409 giay_to_da_an_danh → 409 giay_to_da_gia_han → lô [câu huỷ dòng nếu đang hiện hành, cauChenThungRacGiayTo, nhật ký] → dịch lỗi (laVaDongMo…; laLoiDaXoa; laLoiChuaTat;
    // laLoiGiayToDaAnDanh).
    return CHUA_DUNG();
  }),

  // KHÔI PHỤC một dòng giấy tờ của hồ sơ: dòng trở về như một dòng đã huỷ trong lịch sử, không thành hiện hành; ảnh đính kèm còn đủ (Đ6).
  route("POST", "/api/parties/:id/documents/:did/khoi-phuc", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    if (!PARTY_ID_RE.test(id) || !(await findParty(env.DB, id))) return KHONG_THAY_HO_SO();
    const hoSoDaXoa = await ctx.chanGhiHoSoDaXoa(id); // hồ sơ đã xoá: khôi phục hồ sơ trước
    if (hoSoDaXoa) return hoSoDaXoa;
    // GÓI 2 ĐIỀN: 404 dòng giấy tờ → 400 lý do (kiemLyDoXoa) → 409 không ở dữ liệu đã xoá (CAU_GIAY_TO_KHONG_O_THUNG_RAC) → lô [cauKhoiPhucThungRacGiayTo, nhật ký gác changes() > 0].
    return CHUA_DUNG();
  }),
];
