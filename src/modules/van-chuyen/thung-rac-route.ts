// ROUTE «XOÁ» / «KHÔI PHỤC» XE VÀ GIẤY TỜ XE, khối «Xe», «Giấy tờ xe» của trang «Dữ liệu đã xoá» (ADR-0247 Đ1–Đ5; khuôn src/modules/catalog/thung-rac-route.ts — xoá MỘT bước).
// Tệp riêng — có tên ở `TEP_ROUTE_PHU["van-chuyen"]` của tests/audit/gom-route.mjs; `vanChuyenModule` trải mảng này ĐẦU danh sách route.
// KHUNG của GÓI NỀN (2026-12-08): đường dẫn, cổng vào và thứ tự cổng quyền đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»); phần
// thân nghiệp vụ trả 503 `chua_dung`. GÓI 1 (Vận chuyển) điền tiếp từ các dòng «GÓI 1 ĐIỀN», theo đúng thứ tự mã CỐ ĐỊNH của khuôn:
//   Xoá:       403 thiếu ô `data.trash` (trước mọi câu đọc) → 404 → 403 ngoài phạm vi (`quyenXoaXe` / `quyenXoaGiayToXe`) → 400 lý do (để trống thì qua) → 409 đã xoá
//              → [giấy tờ: 410 xe đã xoá; 409 `giay_to_da_gia_han`] → 503 không kiểm được → 409 còn vướng → MỘT lô: câu gác → câu «về nghỉ» (+ nhật ký gác `changes() > 0`) → chèn dấu → nhật ký.
//   Khôi phục: 403 thiếu ô `data.restore` → 404 → 400 lý do (bắt buộc) → 409 không ở dữ liệu đã xoá → lô: câu khôi phục + nhật ký gác `changes() > 0`. Không tự dùng lại xe.
// SQL ở `thung-rac-repo.ts` (nghiêm). Điều kiện «còn vướng» tới qua `ctx.vuongXoaCauHinh("xe", …)` / `ctx.cauGacXoaCauHinh("xe", …)` do gốc lắp ráp ghép; tên người xoá qua
// `ctx.nhanNhanVien`. Nhật ký `vehicle_trashed` / `vehicle_restored`, `vehicle_document_trashed` / `vehicle_document_restored`: đích là mã xe, chi tiết chỉ lý do. Không tin nào gửi cho ai.
import { UUID_RE, error, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaGiayToXe, quyenXoaXe } from "../../shared/quyen-xoa";
import { route, type Route } from "../../shared/router";
import { kiemLyDoTuyChon } from "../../shared/thung-rac";
import { CAU_CHUA_DUNG_XOA, MA_CHUA_DUNG_XOA } from "../../shared/thung-rac-cau-hinh";
import { CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, lyDoCua } from "../../shared/thung-rac-ho-so";
import { findVehicle, findVehicleDocument } from "./repository";
import { giayToXeTrongThungRac, xeTrongThungRac } from "./thung-rac-repo";

const KHONG_THAY_XE = () => error(404, "not_found", "Không tìm thấy xe.");
const KHONG_THAY_GIAY_TO = () => error(404, "not_found", "Không tìm thấy giấy tờ xe.");
/** Thân nghiệp vụ chưa dựng — gói 1 thay bằng thân thật rồi bỏ hằng này. */
const CHUA_DUNG = () => error(503, MA_CHUA_DUNG_XOA, CAU_CHUA_DUNG_XOA);

export const thungRacVanChuyenRoutes = (): Route[] => [
  // Trang «Dữ liệu đã xoá» — khối «Xe» và «Giấy tờ xe» (MỘT lời gọi): chỉ người giữ ô `data.restore`. Trả `ThungRacVanChuyenResponse`.
  route("GET", "/api/van-chuyen/thung-rac", "office", async ({ staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    // GÓI 1 ĐIỀN: danhSachThungRacXe + danhSachThungRacGiayToXe → ctx.nhanNhanVien (null ⇒ 503) → json.
    return CHUA_DUNG();
  }),

  // XOÁ một xe.
  route("POST", "/api/van-chuyen/xe/:id/xoa", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const xe = UUID_RE.test(id) ? await findVehicle(env.DB, id) : null;
    if (!xe) return KHONG_THAY_XE();
    const quyen = quyenXoaXe(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "xe"));
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(await readJson(request)));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await xeTrongThungRac(env.DB, xe.id)) return DA_XOA();
    // GÓI 1 ĐIỀN: ctx.vuongXoaCauHinh("xe", id) (null ⇒ 503; có ⇒ 409 thanVuongXoa) → ctx.cauGacXoaCauHinh("xe", id) → lô [câu gác, cauNgungDungKhiXoaXe, nhật ký vehicle_updated
    // (changes() > 0), cauChenThungRacXe, nhật ký vehicle_trashed] → dịch lỗi (laVaDongMoThungRacXe / laLoiDaXoa ⇒ 409 đã xoá; laLoiChuaTat ⇒ 409; loaiVuongXoa ⇒ 409 còn vướng).
    return CHUA_DUNG();
  }),

  // KHÔI PHỤC một xe: xe trở lại VẪN NGỪNG DÙNG; giấy tờ và khung bận của xe về nguyên (Đ5).
  route("POST", "/api/van-chuyen/xe/:id/khoi-phuc", "office", async ({ env, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    if (!UUID_RE.test(id) || !(await findVehicle(env.DB, id))) return KHONG_THAY_XE();
    // GÓI 1 ĐIỀN: 400 lý do (kiemLyDoXoa) → 409 không ở dữ liệu đã xoá (CAU_XE_KHONG_O_THUNG_RAC) → lô [cauKhoiPhucThungRacXe, nhật ký vehicle_restored gác changes() > 0].
    return CHUA_DUNG();
  }),

  // XOÁ một dòng giấy tờ xe. Dòng hiện hành: lô tự huỷ dòng trước (voidVehicleDocStatement); dòng đã có dòng gia hạn chưa huỷ: 409 `giay_to_da_gia_han` (xoá dòng gia hạn trước).
  route("POST", "/api/van-chuyen/xe/:id/giay-to/:did/xoa", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const did = params.did ?? "";
    const xe = UUID_RE.test(id) ? await findVehicle(env.DB, id) : null;
    if (!xe) return KHONG_THAY_XE();
    const giayTo = UUID_RE.test(did) ? await findVehicleDocument(env.DB, did, id) : null;
    if (!giayTo) return KHONG_THAY_GIAY_TO();
    const quyen = quyenXoaGiayToXe(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "xe"));
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(await readJson(request)));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await giayToXeTrongThungRac(env.DB, did)) return DA_XOA();
    // GÓI 1 ĐIỀN: 410 khi XE đã xoá (ctx.chanGhiCauHinhDaXoa("xe", id) — giấy tờ ẩn theo xe) → 409 giay_to_da_gia_han (dòng chưa huỷ mà không hiện hành) → lô [câu huỷ dòng nếu đang
    // hiện hành, cauChenThungRacGiayToXe, nhật ký vehicle_document_trashed] → dịch lỗi (laVaDongMoThungRacGiayToXe / laLoiDaXoa; laLoiChuaTat).
    return CHUA_DUNG();
  }),

  // KHÔI PHỤC một dòng giấy tờ xe: dòng trở về như một dòng đã huỷ trong lịch sử, không thành hiện hành.
  route("POST", "/api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc", "office", async ({ env, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    const did = params.did ?? "";
    if (!UUID_RE.test(id) || !UUID_RE.test(did) || !(await findVehicleDocument(env.DB, did, id))) return KHONG_THAY_GIAY_TO();
    // GÓI 1 ĐIỀN: 400 lý do (kiemLyDoXoa) → 409 không ở dữ liệu đã xoá (CAU_GIAY_TO_KHONG_O_THUNG_RAC) → lô [cauKhoiPhucThungRacGiayToXe, nhật ký vehicle_document_restored gác changes() > 0].
    return CHUA_DUNG();
  }),
];
