// ROUTE THÙNG RÁC CỦA TÀI KHOẢN (ADR-0238 Phần 2, Task 3; ADR-0238 Đ1, Đ3, Đ6; ADR-0164 Đ2, Đ5): «Xoá», «Khôi phục» tài khoản CÙNG hồ sơ gắn với nó (một lệnh, một lô, hai dòng
// Thùng rác — kế hoạch «Quyết định») và trang «Thùng rác» khối Tài khoản. Khuôn: src/modules/orders/thung-rac-route.ts (Phần 1). Tệp riêng — có tên ở `TEP_ROUTE_PHU.accounts` của
// tests/audit/gom-route.mjs; mảng route trải ĐẦU mảng của `accountsModule` (trước mọi route `/api/staff/:id…`).
// accounts KHÔNG có SQL riêng và KHÔNG có cạnh tới parties / thongbao: câu của staff, auth, audit lấy qua index của chúng; dòng Thùng rác của hồ sơ và câu tắt tin đẩy tới qua `ctx` do gốc lắp ráp
// tiêm (`cauHoSoTaiKhoanVaoThungRac`, `cauHoSoTaiKhoanRaThungRac`, `cauTatThongBaoTaiKhoan`). Hai hàm riêng của accounts/index.ts (`haiLopSauDoiQuyen`, `loiChotQuyenXoa`) truyền vào qua tham số
// (tệp này không import index.ts của chính module — tránh vòng nạp).
// «Tự ngưng» dùng lại ĐÚNG các câu của lô ngưng tài khoản (`PATCH /api/staff/:id`): UPDATE_STAFF (active = 0), gỡ Face ID + lưới credentials_changed_at, kết thúc mọi phiên, thu hồi máy được
// tin — KHÔNG ghi `staff_suspended` (hành động đó sinh tin «ngưng tài khoản giữ tiền» nêu tên — trái ADR-0238 Đ6 «không gửi tin cho ai»). Tắt tin đẩy CÙNG lô.
// Khôi phục KHÔNG bật lại tài khoản (ADR-0164 Đ5; Trọng tâm soát 5) và tính lại «Quyền xoá» theo chính sách HIỆN HÀNH (ADR-0240 L1; ruling 9).
// Nhật ký `staff_trashed` / `staff_restored`: mã tài khoản (đích) + lý do — không tên, SĐT, email (HC 5.12, 5.20).
import { auditStatement } from "../audit";
import { endAllSessionsIfSuspendedStatement, revokeAllPasskeysIfSuspendedStatement, trustedRevokeAllIfSuspendedStatement } from "../auth";
import {
  cauChenThungRacTaiKhoan, cauGacDangOThungRacTaiKhoan, cauKhoiPhucThungRacTaiKhoan, danhSachThungRacTaiKhoan, docChinhSachQuyenXoa, getStaffAccount, laKhongOThungRacTaiKhoan,
  laVaDongMoThungRacTaiKhoan, quyenXoaSauKhoiPhuc, taiKhoanTrongThungRac, touchCredentialsStatement, updateStaffStatement, goEmailDangNhapStatements, type StaffAccount,
} from "../staff";
import type { ThungRacTaiKhoanResponse } from "../../shared/contracts";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { can, type PermissionCode } from "../../shared/permissions";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaTaiKhoan } from "../../shared/quyen-xoa";
import { route } from "../../shared/router";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import {
  CAU_CHUA_KIEM_XOA, CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, laLoiDaXoa, loaiVuongXoa, lyDoCotThungRac, lyDoCua, thanVuongXoa, vuongSauGac,
} from "../../shared/thung-rac-ho-so";

const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy nhân viên.");
const CHUA_KIEM_DUOC = () => error(503, "unavailable", CAU_CHUA_KIEM_XOA);
// CHỜ CHỦ CHỌN (Task 7 khai bảng tham chiếu).
const KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", "Tài khoản này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.");

/** Hai hàm riêng của accounts/index.ts mà lô Khôi phục dùng lại (truyền vào để tệp này không nạp index.ts). */
export interface PhuThuocThungRacTaiKhoan {
  /** Lớp hai sau khi quyền đổi (ADR-0074 điều 7; ADR-0238 Đ2 — có thêm «Quyền xoá» thì kết thúc yếu tố email cùng lô, như lô đổi vai / đổi công tắc). */
  haiLopSauDoiQuyen: (db: D1Database, t: Pick<StaffAccount, "id" | "permissions">, next: readonly PermissionCode[], at: string, adminId: string) => Promise<{ statements: D1PreparedStatement[]; ketThucPhien: boolean }>;
  /** Dịch lỗi câu chốt chính sách «Quyền xoá» đầu lô (ADR-0240 L6) ⇒ 409; lỗi khác ⇒ null. */
  loiChotQuyenXoa: (e: unknown) => Response | null;
}

export const thungRacTaiKhoanRoutes = (dep: PhuThuocThungRacTaiKhoan) => [
  // Trang «Thùng rác» — khối Tài khoản (Đ6): chỉ Toàn quyền (ô `data.restore`). Tên = tên hồ sơ (Toàn quyền xem đủ), không SĐT.
  route("GET", "/api/staff/thung-rac", "office", async ({ env, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const taiKhoan = (await danhSachThungRacTaiKhoan(env.DB)).map((r) => ({ id: r.id, tenHienThi: r.ten, hoSoId: r.ho_so_id, nguoiXoa: r.nguoi_xoa, xoaLuc: r.deleted_at, lyDo: r.reason }));
    return json({ taiKhoan } satisfies ThungRacTaiKhoanResponse);
  }),

  // XOÁ tài khoản (cùng hồ sơ của nó). Thứ tự mã CỐ ĐỊNH (khuôn POST /api/orders/:id/xoa): 403 thiếu mã (trước mọi câu đọc) → 404 → 403 phạm vi (quyenXoaTaiKhoan: account.edit, cấp bậc,
  // quyền tiền) / 409 chính mình → 400 lý do (để trống thì qua) → 409 đã ở Thùng rác → 503 không kiểm được → 409 còn vướng (gồm Toàn quyền / quản trị viên cuối) → lô ghi.
  // LÔ (một db.batch, kế hoạch «Lô xoá tài khoản»): câu gác (hồ sơ gắn kèm không đổi, Toàn quyền cuối, quản trị viên cuối, việc dở, mọi điều kiện của hồ sơ) → dòng Thùng rác tài khoản →
  // dòng Thùng rác hồ sơ (`TAI_KHOAN`) → ngưng (active = 0, không điều kiện: câu gác `quan_tri_cuoi` đã giữ R-N1-5; tài khoản ở Thùng rác không bao giờ còn active = 1) → gỡ Face ID → lưới
  // credentials_changed_at (NGAY sau câu gỡ) → kết thúc mọi phiên → thu hồi máy được tin → tắt mọi máy nhận tin đẩy → `staff_trashed`. Không có câu `changes() = 0` làm mốc: hai lệnh Xoá cùng lúc ⇒
  // lần sau vấp chỉ mục «một dòng mở» và CẢ LÔ lui.
  route("POST", "/api/staff/:id/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id!;
    const t = UUID_RE.test(id) ? await getStaffAccount(env.DB, id) : null;
    if (!t) return KHONG_THAY();
    const quyen = quyenXoaTaiKhoan(staff, { id: t.id, permissions: t.permissions });
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "tai_khoan"));
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw)); // chủ 3/12: Xoá không bắt buộc lý do
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await taiKhoanTrongThungRac(env.DB, id)) return DA_XOA();
    const vuong = await ctx.vuongXoaTaiKhoan(id);
    if (vuong === null) return CHUA_KIEM_DUOC();
    if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
    const cauGac = await ctx.cauGacXoaTaiKhoan(id, t.partyId); // CÙNG mã hồ sơ với dòng Thùng rác hồ sơ bên dưới (đợt sửa cuối Task 7b mục 10)
    if (cauGac === null) return CHUA_KIEM_DUOC();
    const at = new Date().toISOString();
    const lyDo = lyDoCotThungRac(lyDoCua(raw));
    const hoSo = t.partyId === null ? null : ctx.cauHoSoTaiKhoanVaoThungRac(t.partyId, { at, by: staff.id, lyDo });
    const tatThongBao = ctx.cauTatThongBaoTaiKhoan(id, at, staff.id);
    if ((t.partyId !== null && hoSo === null) || tatThongBao === null) return CHUA_KIEM_DUOC(); // thiếu một câu ⇒ không chạy lô
    try {
      await env.DB.batch([
        ...cauGac,
        cauChenThungRacTaiKhoan(env.DB, { staffId: id, at, by: staff.id, lyDo }),
        ...(hoSo ? [hoSo] : []),
        updateStaffStatement(env.DB, id, { active: false }, false),
        ...goEmailDangNhapStatements(env.DB, id), // ADR-0259 Đ6 (câu 1 = a): gỡ email đăng nhập về rỗng trong lô; Khôi phục không trả lại (người dùng thêm lại)
        revokeAllPasskeysIfSuspendedStatement(env.DB, id, at, staff.id),
        touchCredentialsStatement(env.DB, id, Date.parse(at), true),
        endAllSessionsIfSuspendedStatement(env.DB, id, at, staff.id),
        trustedRevokeAllIfSuspendedStatement(env.DB, id, at, staff.id),
        tatThongBao,
        auditStatement(env.DB, { staffId: staff.id, action: "staff_trashed", at, targetType: "staff", targetId: id, detail: lyDoXoaDeLuu(lyDoCua(raw)) }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacTaiKhoan(e) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaTaiKhoan(id)) ?? [], ma)), 409); // đọc lại để nói đúng điều và số
      throw e;
    }
    // BẢNG TIN (KN-2): đóng các kết nối đang mở của tài khoản vừa xoá (người đang mở màn hình). Xoá = thao tác bảo mật như ngưng (ADR-0046 điểm 3) ⇒ `tatThongBao: true`;
    // máy nhận tin đẩy đã tắt TRONG lô, lần tắt sau lô chỉ là lưới (không còn máy nào đang bật).
    ctx.dongBangTin({ staffId: id, tatThongBao: true });
    return json({ ok: true });
  }),

  // KHÔI PHỤC (Đ6): chỉ Toàn quyền (ô `data.restore`), bắt buộc lý do. Tài khoản VẪN NGƯNG (ADR-0164 Đ5) — mở lại bằng «Kích hoạt lại» có sẵn. Hồ sơ trở lại y nguyên.
  // LÔ: chốt «chính sách Quyền xoá vẫn là bản vừa đọc» (ADR-0240 L6) → câu gác «còn ở Thùng rác» → đóng dòng Thùng rác tài khoản → đóng dòng Thùng rác hồ sơ (`TAI_KHOAN`) — CẢ HAI TRƯỚC mọi câu
  // chèn quyền (trigger xoa_tk_stf_permission đọc Thùng rác lúc chèn; ruling 9) → «Quyền xoá» theo L1 với chính sách HIỆN HÀNH → lớp hai sau đổi quyền → `staff_restored`.
  route("POST", "/api/staff/:id/khoi-phuc", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id!;
    if (!UUID_RE.test(id)) return KHONG_THAY();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    const t = await getStaffAccount(env.DB, id);
    if (!t) return KHONG_THAY();
    if (!(await taiKhoanTrongThungRac(env.DB, id))) return KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const { chinhSach } = await docChinhSachQuyenXoa(env.DB); // ADR-0240 L1: chính sách đọc MỘT lần; câu chốt đầu lô so lại đúng bản này
    const quyen = await quyenXoaSauKhoiPhuc(env.DB, t, chinhSach, staff.id, at);
    const haiLop = quyen.doi ? await dep.haiLopSauDoiQuyen(env.DB, t, quyen.next, at, staff.id) : { statements: [], ketThucPhien: false };
    const hoSo = t.partyId === null ? null : ctx.cauHoSoTaiKhoanRaThungRac(t.partyId, { at, by: staff.id, lyDo });
    if (t.partyId !== null && hoSo === null) return CHUA_KIEM_DUOC();
    try {
      await env.DB.batch([
        quyen.chot,
        cauGacDangOThungRacTaiKhoan(env.DB, id),
        cauKhoiPhucThungRacTaiKhoan(env.DB, { staffId: id, at, by: staff.id, lyDo }),
        ...(hoSo ? [hoSo] : []),
        ...quyen.statements,
        ...haiLop.statements,
        auditStatement(env.DB, { staffId: staff.id, action: "staff_restored", at, targetType: "staff", targetId: id, detail: lyDo }),
      ]);
    } catch (e) {
      if (laKhongOThungRacTaiKhoan(e)) return KHONG_O_THUNG_RAC(); // người khác vừa khôi phục
      const chot = dep.loiChotQuyenXoa(e);
      if (chot) return chot;
      throw e;
    }
    return json({ ok: true });
  }),
];
