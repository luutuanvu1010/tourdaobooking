// ROUTE «XOÁ» / «KHÔI PHỤC» ĐỊA ĐIỂM và khối «Địa điểm» của trang «Dữ liệu đã xoá» (ADR-0247 Đ1–Đ5, Đ7; khuôn src/modules/catalog/thung-rac-route.ts — xoá MỘT bước).
// Tệp riêng — có tên ở `TEP_ROUTE_PHU.locations` của tests/audit/gom-route.mjs; `locationsModule` trải mảng này ĐẦU danh sách route (`thung-rac` không bị bắt làm `:id`).
// KHUNG của GÓI NỀN (2026-12-08): đường dẫn, cổng vào và thứ tự cổng quyền đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»); phần
// thân nghiệp vụ trả 503 `chua_dung`. GÓI 3 (Địa điểm) điền tiếp từ các dòng «GÓI 3 ĐIỀN», theo đúng thứ tự mã CỐ ĐỊNH của khuôn:
//   Xoá:       403 thiếu ô `data.trash` (trước mọi câu đọc) → 404 → 403 ngoài phạm vi (`quyenXoaDiaDiem`) → 400 lý do (để trống thì qua) → 409 đã xoá → 503 không kiểm được
//              → 409 còn vướng → MỘT lô: câu gác → «Ngưng dùng» (+ nhật ký location_updated gác `changes() > 0`) → chèn dấu → nhật ký location_trashed.
//   Khôi phục: 403 thiếu ô `data.restore` → 404 → 400 lý do (bắt buộc) → 409 không ở dữ liệu đã xoá → lô: câu khôi phục + nhật ký gác `changes() > 0`. Địa điểm trở lại VẪN NGƯNG DÙNG.
// Cổng vào «office» (ADR-0247 trang ghép mục 3: route xoá đứng sau cổng văn phòng và hỏi hàm quyền xoá trong thân) — khác các cửa sửa địa điểm (cổng «admin»).
// SQL ở `thung-rac-repo.ts` (nghiêm). Điều kiện «còn vướng» của bốn module chủ dữ liệu (orders, van-chuyen, parties, dispatch) tới qua `ctx.vuongXoaCauHinh("dia_diem", …)` /
// `ctx.cauGacXoaCauHinh("dia_diem", …)` do gốc lắp ráp ghép; tên người xoá qua `ctx.nhanNhanVien`. Không tin nào gửi cho ai.
import { UUID_RE, error, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaDiaDiem } from "../../shared/quyen-xoa";
import { route, type Route } from "../../shared/router";
import { kiemLyDoTuyChon } from "../../shared/thung-rac";
import { CAU_CHUA_DUNG_XOA, MA_CHUA_DUNG_XOA } from "../../shared/thung-rac-cau-hinh";
import { CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, lyDoCua } from "../../shared/thung-rac-ho-so";
import { findLocation } from "./repository";
import { diaDiemTrongThungRac } from "./thung-rac-repo";

const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy địa điểm.");
/** Thân nghiệp vụ chưa dựng — gói 3 thay bằng thân thật rồi bỏ hằng này. */
const CHUA_DUNG = () => error(503, MA_CHUA_DUNG_XOA, CAU_CHUA_DUNG_XOA);

export const thungRacDiaDiemRoutes = (): Route[] => [
  // Trang «Dữ liệu đã xoá» — khối «Địa điểm»: chỉ người giữ ô `data.restore`. Trả `ThungRacDiaDiemResponse`.
  route("GET", "/api/locations/thung-rac", "office", async ({ staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    // GÓI 3 ĐIỀN: danhSachThungRacDiaDiem → ctx.nhanNhanVien (null ⇒ 503) → json.
    return CHUA_DUNG();
  }),

  // XOÁ một địa điểm.
  route("POST", "/api/locations/:id/xoa", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const diaDiem = UUID_RE.test(id) ? await findLocation(env.DB, id) : null;
    if (!diaDiem) return KHONG_THAY();
    const quyen = quyenXoaDiaDiem(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "dia_diem"));
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(await readJson(request)));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await diaDiemTrongThungRac(env.DB, diaDiem.id)) return DA_XOA();
    // GÓI 3 ĐIỀN: ctx.vuongXoaCauHinh("dia_diem", id) (null ⇒ 503; có ⇒ 409 thanVuongXoa) → ctx.cauGacXoaCauHinh("dia_diem", id) → lô [câu gác, cauNgungDungKhiXoaDiaDiem, nhật ký
    // location_updated (changes() > 0), cauChenThungRacDiaDiem, nhật ký location_trashed] → dịch lỗi (laVaDongMoThungRacDiaDiem / laLoiDaXoa ⇒ 409 đã xoá; laLoiChuaTat; loaiVuongXoa).
    return CHUA_DUNG();
  }),

  // KHÔI PHỤC một địa điểm.
  route("POST", "/api/locations/:id/khoi-phuc", "office", async ({ env, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    if (!UUID_RE.test(id) || !(await findLocation(env.DB, id))) return KHONG_THAY();
    // GÓI 3 ĐIỀN: 400 lý do (kiemLyDoXoa) → 409 không ở dữ liệu đã xoá (CAU_DIA_DIEM_KHONG_O_THUNG_RAC) → lô [cauKhoiPhucThungRacDiaDiem, nhật ký location_restored gác changes() > 0].
    return CHUA_DUNG();
  }),
];
