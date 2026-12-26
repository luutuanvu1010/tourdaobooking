// ROUTE THÙNG RÁC CỦA HỒ SƠ (ADR-0238 Phần 2, Task 3; ADR-0238 Đ1, Đ3, Đ6; ADR-0164 Đ2, Đ4): «Xoá», «Khôi phục» hồ sơ KHÔNG gắn tài khoản (khách, đại lý, đối tác) và trang
// «Thùng rác» của hồ sơ. Khuôn: src/modules/orders/thung-rac-route.ts (Phần 1). Tệp riêng — có tên ở `TEP_ROUTE_PHU.parties` của tests/audit/gom-route.mjs; mảng route trải ngay
// TRƯỚC `GET /api/parties/:id` của `partiesModule` («thung-rac» không bị bắt làm `:id`) và SAU `POST /api/parties/anh-can-xoa/xoa` (không bị `:id/xoa` nuốt) — router lấy route ĐẦU TIÊN khớp.
// SQL ở `thung-rac-repo.ts` (nghiêm). Điều kiện chặn của module khác (đơn, số dư, chuyến, thoả thuận…) tới qua `ctx.vuongXoaHoSo` / `ctx.cauGacXoaHoSo` do gốc lắp ráp ghép; «hồ sơ gắn tài khoản»
// qua `ctx.partyAccount`; tên người xoá qua `ctx.nhanNhanVien` — parties không import staff, không đọc bảng của module khác.
// Hồ sơ GẮN tài khoản chỉ xoá / khôi phục qua lệnh của tài khoản (một lô, hai dòng Thùng rác — kế hoạch «Quyết định»): ở đây 409 dẫn sang màn tài khoản.
// Nhật ký `party_trashed` / `party_restored`: mã hồ sơ (đích) + lý do (đã chặn SĐT, email, mã vé) — không tên, SĐT, email, số giấy tờ (HC 5.12, 5.20). Không tin nào gửi cho ai (ADR-0238 Đ6).
import { auditStatement } from "../audit";
import type { ThungRacHoSoResponse } from "../../shared/contracts";
import { OWNER_COMPANY_ROLE } from "../../shared/cong-ty-chu";
import { CAU_KHOI_PHUC_QUA_TAI_KHOAN } from "../../shared/du-lieu-da-xoa-hien-thi";
import { error, json, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaHoSo } from "../../shared/quyen-xoa";
import { route } from "../../shared/router";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import {
  CAU_CHUA_KIEM_XOA, CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, laHoSoVuaGanTaiKhoan, laLoiDaXoa, loaiVuongXoa, lyDoCotThungRac, lyDoCua, thanVuongXoa, vuongSauGac, xetMoThangDaXoa,
} from "../../shared/thung-rac-ho-so";
import { PARTY_ID_RE } from "./rules";
import { findParty, isOwnerCompanyParty } from "./repository";
import { cauChenThungRacHoSo, cauKhoiPhucThungRacHoSo, danhSachThungRacHoSo, hoSoTrongThungRac, laVaDongMoThungRacHoSo, nguonDongMoHoSo } from "./thung-rac-repo";

const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy hồ sơ.");
const CHUA_KIEM_DUOC = () => error(503, "unavailable", CAU_CHUA_KIEM_XOA);
// CHỜ CHỦ CHỌN (Task 7 khai bảng tham chiếu): trang «Dữ liệu đã xoá» không đọc được tên người xoá (hàm nhãn nhân viên thiếu tiêm / lỗi).
const CHUA_DOC_DUOC_NGUOI_XOA = () => error(503, "unavailable", "Chưa đọc được danh sách dữ liệu đã xoá. Thử lại sau ít phút.");
// CHỜ CHỦ CHỌN (Task 7 khai bảng tham chiếu): hai câu của lệnh Khôi phục hồ sơ.
const KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", "Hồ sơ này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.");
const KHOI_PHUC_QUA_TAI_KHOAN = () => error(409, "khoi_phuc_qua_tai_khoan", CAU_KHOI_PHUC_QUA_TAI_KHOAN); // một bản với dải trên màn hồ sơ (Task 7b mục 16)
/**
 * ĐƯỜNG ĐỌC mở thẳng một hồ sơ (ADR-0238 Phần 2, Task 5 Bước 1, 3; khuôn `xetDonDaXoa` của Phần 1; kế hoạch «410 hay 404», ruling 8a): gọi SAU mọi cổng xem của route. Hồ sơ (cả tập — hồ sơ phụ
 * của hồ sơ đã xoá) ở Thùng rác ⇒ người không giữ ô `data.restore` nhận 410 câu chung, không nội dung; Toàn quyền mở thẳng được (`daXoa: true`).
 */
export const xetHoSoDaXoa = (db: D1Database, staff: Parameters<typeof can>[0], partyId: string): Promise<{ chan: Response } | { daXoa: boolean }> =>
  xetMoThangDaXoa(staff, () => hoSoTrongThungRac(db, partyId));

export const thungRacHoSoRoutes = () => [
  // Trang «Thùng rác» — khối Hồ sơ (Đ6): chỉ Toàn quyền (ô `data.restore`). Đứng TRƯỚC `GET /api/parties/:id`. Hồ sơ của tài khoản đã xoá nằm ở `GET /api/staff/thung-rac`.
  route("GET", "/api/parties/thung-rac", "office", async ({ env, staff, nhanNhanVien }) => {
    if (!can(staff, "data.restore") && !can(staff, "data.purge")) return CHI_TOAN_QUYEN(); // ADR-0291 Đ1: Quản trị xem để «Xoá hẳn»
    const rows = await danhSachThungRacHoSo(env.DB);
    const nhan = await nhanNhanVien([...new Set(rows.map((r) => r.deleted_by))]);
    // ADR-0238 Phần 2 (Task 5 Bước 3; soát Task 3, nhỏ 5): hàm ctx thiếu tiêm / lỗi ⇒ không đoán — 503, không để cột «người xoá» rỗng lặng lẽ.
    if (nhan === null) return CHUA_DOC_DUOC_NGUOI_XOA();
    const hoSo = rows.map((r) => ({ id: r.id, tenHienThi: r.display_name, loai: r.party_kind, nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason }));
    return json({ hoSo } satisfies ThungRacHoSoResponse);
  }),

  // XOÁ hồ sơ không gắn tài khoản. Thứ tự mã CỐ ĐỊNH (khuôn POST /api/orders/:id/xoa): 403 thiếu mã (trước mọi câu đọc) → 404 (mã sai / không có hồ sơ — TRƯỚC mọi câu hỏi điều kiện:
  // vuongXoaHoSo với mã không có thật trả «không vướng») → 403 phạm vi / 409 trạng thái của chính hồ sơ (quyenXoaHoSo: công ty chủ, gắn tài khoản, đã gộp) → 400 lý do (để trống thì qua)
  // → 409 đã ở Thùng rác → 503 không kiểm được → 409 còn vướng → lô ghi (câu gác → chèn dòng Thùng rác → nhật ký).
  route("POST", "/api/parties/:id/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id!;
    const hoSo = PARTY_ID_RE.test(id) ? await findParty(env.DB, id) : null;
    if (!hoSo) return KHONG_THAY();
    const [acc, chu] = await Promise.all([ctx.partyAccount(id), isOwnerCompanyParty(env.DB, id, OWNER_COMPANY_ROLE)]);
    const quyen = quyenXoaHoSo(staff, { ganTaiKhoan: acc.linked, congTyChu: chu, daGop: hoSo.merged_into_id !== null });
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "ho_so"));
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw)); // chủ 3/12: Xoá không bắt buộc lý do
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await hoSoTrongThungRac(env.DB, id)) return DA_XOA();
    const vuong = await ctx.vuongXoaHoSo(id);
    if (vuong === null) return CHUA_KIEM_DUOC();
    if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
    // Câu gác CHƯA CHẠY cùng định nghĩa với câu đọc trên, ĐẦU lô: lệnh khác chen giữa lúc đọc và lúc ghi (đơn mới, quan hệ mới, số dư…) ⇒ cả lô lui. Thêm câu gác của staff «hồ sơ vẫn
    // chưa có tài khoản» (vế `ganTaiKhoan` của quyenXoaHoSo): tài khoản tạo chen giữa ⇒ 409 ho_so_gan_tai_khoan, không để hồ sơ của tài khoản còn sống ở Thùng rác dạng «HO_SO».
    const [cauGac, chuaCoTaiKhoan] = [await ctx.cauGacXoaHoSo(id), ctx.cauGacHoSoChuaCoTaiKhoan(id)];
    if (cauGac === null || chuaCoTaiKhoan === null) return CHUA_KIEM_DUOC();
    const at = new Date().toISOString();
    try {
      await env.DB.batch([
        chuaCoTaiKhoan,
        ...cauGac,
        cauChenThungRacHoSo(env.DB, { partyId: id, nguon: "HO_SO", at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, { staffId: staff.id, action: "party_trashed", at, targetType: "party", targetId: id, detail: lyDoXoaDeLuu(lyDoCua(raw)) }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacHoSo(e) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc: chỉ mục «một dòng mở mỗi hồ sơ»
      if (laHoSoVuaGanTaiKhoan(e)) return error(409, "ho_so_gan_tai_khoan", cauTuChoiXoa("ho_so_gan_tai_khoan", "ho_so"));
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaHoSo(id)) ?? [], ma)), 409); // đọc lại để nói đúng điều và số
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC (Đ6): chỉ Toàn quyền (ô `data.restore`), bắt buộc lý do. Hồ sơ trở lại y nguyên — lô chỉ đóng dòng Thùng rác (tiêu chí 7: không sửa dòng nào của hồ sơ). Dòng do lệnh Xoá
  // TÀI KHOẢN đặt (`nguon = 'TAI_KHOAN'`) ⇒ 409, khôi phục qua tài khoản.
  route("POST", "/api/parties/:id/khoi-phuc", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id!;
    if (!PARTY_ID_RE.test(id)) return KHONG_THAY();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (!(await findParty(env.DB, id))) return KHONG_THAY();
    const nguon = await nguonDongMoHoSo(env.DB, id);
    if (nguon === null) return KHONG_O_THUNG_RAC();
    if (nguon === "TAI_KHOAN") return KHOI_PHUC_QUA_TAI_KHOAN();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacHoSo(env.DB, { partyId: id, nguon: "HO_SO", at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: "party_restored", at, targetType: "party", targetId: id, detail: lyDo }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return KHONG_O_THUNG_RAC(); // người khác vừa khôi phục
    return json({ ok: true });
  }),
];
