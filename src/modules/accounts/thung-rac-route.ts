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
  CAU_TAI_KHOAN_GOC, cauChenThungRacTaiKhoan, cauGacDangOThungRacTaiKhoan, cauKhoiPhucThungRacTaiKhoan, danhSachThungRacTaiKhoan, docChinhSachQuyenXoa, docTaiKhoanGoc, getStaffAccount, laKhongOThungRacTaiKhoan,
  laVaDongMoThungRacTaiKhoan, quyenXoaSauKhoiPhuc, taiKhoanTrongThungRac, touchCredentialsStatement, updateStaffStatement, goEmailDangNhapStatements, type StaffAccount,
} from "../staff";
import type { ThungRacTaiKhoanResponse } from "../../shared/contracts";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { can, type PermissionCode } from "../../shared/permissions";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaTaiKhoan } from "../../shared/quyen-xoa";
import { route, type Ctx } from "../../shared/router";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import {
  CAU_CHUA_KIEM_XOA, CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, laLoiDaXoa, loaiVuongXoa, lyDoCotThungRac, lyDoCua, thanVuongXoa, vuongSauGac, type VuongXoa,
} from "../../shared/thung-rac-ho-so";

const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy nhân viên.");
const CHUA_KIEM_DUOC = () => error(503, "unavailable", CAU_CHUA_KIEM_XOA);
// CHỜ CHỦ CHỌN (Task 7 khai bảng tham chiếu).
// CHỜ CHỦ CHỌN (ADR-0264 — khai bảng tham chiếu cùng lần lưu).
export const CAU_KHOI_PHUC_QUA_PHIEU = "Tài khoản này thuộc một phiếu đăng ký đã xoá. Khôi phục phiếu đó ở mục «Phiếu đăng ký» của trang «Dữ liệu đã xoá».";
/** Bốn hàm của gốc lắp ráp đã tiêm vào ctx (route tài khoản và route phiếu dùng chung). */
export const nguonXoaTuCtx = (ctx: Pick<Ctx<"office">, "vuongXoaTaiKhoan" | "cauGacXoaTaiKhoan" | "cauHoSoTaiKhoanVaoThungRac" | "cauTatThongBaoTaiKhoan">): NguonXoaTaiKhoan => ({
  vuong: (id) => ctx.vuongXoaTaiKhoan(id),
  cauGac: (id, partyId) => ctx.cauGacXoaTaiKhoan(id, partyId),
  cauHoSo: (partyId, v) => ctx.cauHoSoTaiKhoanVaoThungRac(partyId, v),
  cauTatThongBao: (id, at, by) => ctx.cauTatThongBaoTaiKhoan(id, at, by),
});
const KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", "Tài khoản này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.");

/** Hai hàm riêng của accounts/index.ts mà lô Khôi phục dùng lại (truyền vào để tệp này không nạp index.ts). */
export interface PhuThuocThungRacTaiKhoan {
  /** Lớp hai sau khi quyền đổi (ADR-0074 điều 7; ADR-0238 Đ2 — có thêm «Quyền xoá» thì kết thúc yếu tố email cùng lô, như lô đổi vai / đổi công tắc). */
  haiLopSauDoiQuyen: (db: D1Database, t: Pick<StaffAccount, "id" | "permissions">, next: readonly PermissionCode[], at: string, adminId: string) => Promise<{ statements: D1PreparedStatement[]; ketThucPhien: boolean }>;
  /** Dịch lỗi câu chốt chính sách «Quyền xoá» đầu lô (ADR-0240 L6) ⇒ 409; lỗi khác ⇒ null. */
  loiChotQuyenXoa: (e: unknown) => Response | null;
}

/** Hàm của gốc lắp ráp mà lô Xoá tài khoản cần (cùng các hàm tiêm vào `ctx`): điều kiện chặn, câu gác, dòng Thùng rác hồ sơ, câu tắt tin đẩy. */
export interface NguonXoaTaiKhoan {
  vuong: (id: string) => Promise<VuongXoa[] | null>;
  cauGac: (id: string, partyId: string | null) => Promise<D1PreparedStatement[] | null>;
  cauHoSo: (partyId: string, v: { at: string; by: string; lyDo: string | null }) => D1PreparedStatement | null;
  cauTatThongBao: (id: string, at: string, by: string) => D1PreparedStatement | null;
}
export type LoXoaTaiKhoan =
  | { loi: Response }
  | { statements: D1PreparedStatement[]; dichLoi: (e: unknown) => Promise<Response | null> };
/**
 * DỰNG lô Xoá tài khoản (chưa chạy) — MỘT nơi cho route `POST /api/staff/:id/xoa` và lô ghép «xoá phiếu đã có tài khoản» của gốc lắp ráp (ADR-0264 Đ2 mục 4: «đúng lô Xoá tài khoản
 * hiện có»). Thứ tự mã sau ô `data.trash` (người gọi tự hỏi trước mọi câu đọc): 404 → 403 phạm vi / 409 chính mình → 409 đã ở Thùng rác → 503 không kiểm được → 409 còn vướng.
 * `lyDo` đã kiểm ở người gọi (Xoá không bắt buộc lý do). `dichLoi` dịch lỗi của lô (hai lệnh Xoá cùng lúc, câu gác vướng); lỗi lạ ⇒ null (người gọi ném).
 */
export async function dungLoXoaTaiKhoan(
  db: D1Database, nguon: NguonXoaTaiKhoan, actor: Parameters<typeof quyenXoaTaiKhoan>[0], id: string, v: { at: string; lyDo: string | null; lyDoNhatKy: string },
): Promise<LoXoaTaiKhoan> {
  const t = UUID_RE.test(id) ? await getStaffAccount(db, id) : null;
  if (!t) return { loi: KHONG_THAY() };
  const quyen = quyenXoaTaiKhoan(actor, { id: t.id, permissions: t.permissions });
  if (!quyen.duoc) return { loi: error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "tai_khoan")) };
  if (await taiKhoanTrongThungRac(db, id)) return { loi: DA_XOA() };
  if ((await docTaiKhoanGoc(db)) === id) return { loi: error(409, "tai_khoan_goc", CAU_TAI_KHOAN_GOC) }; // ADR-0270: tài khoản gốc không xoá được (trigger goc_khong_vao_thung_rac là lưới cuối)
  const vuong = await nguon.vuong(id);
  if (vuong === null) return { loi: CHUA_KIEM_DUOC() };
  if (vuong.length > 0) return { loi: json(thanVuongXoa(vuong), 409) };
  const cauGac = await nguon.cauGac(id, t.partyId); // CÙNG mã hồ sơ với dòng Thùng rác hồ sơ bên dưới (đợt sửa cuối Task 7b mục 10)
  if (cauGac === null) return { loi: CHUA_KIEM_DUOC() };
  const { at, lyDo } = v;
  const hoSo = t.partyId === null ? null : nguon.cauHoSo(t.partyId, { at, by: actor.id, lyDo });
  const tatThongBao = nguon.cauTatThongBao(id, at, actor.id);
  if ((t.partyId !== null && hoSo === null) || tatThongBao === null) return { loi: CHUA_KIEM_DUOC() }; // thiếu một câu ⇒ không chạy lô
  return {
    statements: [
      ...cauGac,
      cauChenThungRacTaiKhoan(db, { staffId: id, at, by: actor.id, lyDo }),
      ...(hoSo ? [hoSo] : []),
      updateStaffStatement(db, id, { active: false }, false),
      ...goEmailDangNhapStatements(db, id), // ADR-0259 Đ6 (câu 1 = a): gỡ email đăng nhập về rỗng trong lô; Khôi phục không trả lại (người dùng thêm lại)
      revokeAllPasskeysIfSuspendedStatement(db, id, at, actor.id),
      touchCredentialsStatement(db, id, Date.parse(at), true),
      endAllSessionsIfSuspendedStatement(db, id, at, actor.id),
      trustedRevokeAllIfSuspendedStatement(db, id, at, actor.id),
      tatThongBao,
      auditStatement(db, { staffId: actor.id, action: "staff_trashed", at, targetType: "staff", targetId: id, detail: v.lyDoNhatKy }),
    ],
    dichLoi: async (e) => {
      if (laVaDongMoThungRacTaiKhoan(e) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc
      // ADR-0270: tài khoản vừa thành tài khoản gốc giữa lúc đọc và lúc ghi (chuyển gốc chen giữa) ⇒ trigger goc_khong_vao_thung_rac ném; 409 như lần kiểm trước lô, không 500.
      if (e instanceof Error && /goc: khong_/.test(e.message)) return error(409, "tai_khoan_goc", CAU_TAI_KHOAN_GOC);
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await nguon.vuong(id)) ?? [], ma)), 409); // đọc lại để nói đúng điều và số
      return null;
    },
  };
}

/**
 * DỰNG lô Khôi phục tài khoản (chưa chạy) — MỘT nơi cho route `POST /api/staff/:id/khoi-phuc` và lô ghép «khôi phục phiếu đã có tài khoản» (ADR-0264 Đ2 mục 6). Người gọi đã hỏi ô
 * `data.restore` và kiểm lý do. 404 → 409 không còn ở Thùng rác → lô.
 */
export async function dungLoKhoiPhucTaiKhoan(
  db: D1Database, dep: PhuThuocThungRacTaiKhoan, cauHoSoRa: (partyId: string, v: { at: string; by: string; lyDo: string }) => D1PreparedStatement | null,
  actorId: string, id: string, v: { at: string; lyDo: string },
): Promise<{ loi: Response } | { statements: D1PreparedStatement[]; dichLoi: (e: unknown) => Promise<Response | null> }> {
  const t = UUID_RE.test(id) ? await getStaffAccount(db, id) : null;
  if (!t) return { loi: KHONG_THAY() };
  if (!(await taiKhoanTrongThungRac(db, id))) return { loi: KHONG_O_THUNG_RAC() };
  const { at, lyDo } = v;
  const { chinhSach } = await docChinhSachQuyenXoa(db); // ADR-0240 L1: chính sách đọc MỘT lần; câu chốt đầu lô so lại đúng bản này
  const quyen = await quyenXoaSauKhoiPhuc(db, t, chinhSach, actorId, at);
  const haiLop = quyen.doi ? await dep.haiLopSauDoiQuyen(db, t, quyen.next, at, actorId) : { statements: [], ketThucPhien: false };
  const hoSo = t.partyId === null ? null : cauHoSoRa(t.partyId, { at, by: actorId, lyDo });
  if (t.partyId !== null && hoSo === null) return { loi: CHUA_KIEM_DUOC() };
  return {
    statements: [
      quyen.chot,
      cauGacDangOThungRacTaiKhoan(db, id),
      cauKhoiPhucThungRacTaiKhoan(db, { staffId: id, at, by: actorId, lyDo }),
      ...(hoSo ? [hoSo] : []),
      ...quyen.statements,
      ...haiLop.statements,
      auditStatement(db, { staffId: actorId, action: "staff_restored", at, targetType: "staff", targetId: id, detail: lyDo }),
    ],
    dichLoi: async (e) => (laKhongOThungRacTaiKhoan(e) ? KHONG_O_THUNG_RAC() : dep.loiChotQuyenXoa(e)),
  };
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
    // Luật quyền trước lý do (thứ tự mã cũ giữ nguyên); dungLoXoaTaiKhoan hỏi lại cùng hàm cho lô ghép của phiếu đăng ký.
    const quyen = quyenXoaTaiKhoan(staff, { id: t.id, permissions: t.permissions });
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "tai_khoan"));
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw)); // chủ 3/12: Xoá không bắt buộc lý do
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const at = new Date().toISOString();
    const lo = await dungLoXoaTaiKhoan(env.DB, nguonXoaTuCtx(ctx), staff, id, { at, lyDo: lyDoCotThungRac(lyDoCua(raw)), lyDoNhatKy: lyDoXoaDeLuu(lyDoCua(raw)) });
    if ("loi" in lo) return lo.loi;
    try {
      await env.DB.batch(lo.statements);
    } catch (e) {
      const r = await lo.dichLoi(e);
      if (r) return r;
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
    // ADR-0264 Đ2 mục 6 (bất biến R-DK-XOA-2): tài khoản do một phiếu đang ở Thùng rác sinh ra chỉ khôi phục qua phiếu (cùng phiếu, một lô). Gốc lắp ráp tiêm (accounts không đọc bảng dk_).
    if (UUID_RE.test(id) && (await ctx.taiKhoanCuaPhieuDaXoa(id))) return error(409, "khoi_phuc_qua_phieu", CAU_KHOI_PHUC_QUA_PHIEU);
    const lo = await dungLoKhoiPhucTaiKhoan(env.DB, dep, (partyId, v) => ctx.cauHoSoTaiKhoanRaThungRac(partyId, v), staff.id, id, { at: new Date().toISOString(), lyDo });
    if ("loi" in lo) return lo.loi;
    try {
      await env.DB.batch(lo.statements);
    } catch (e) {
      const r = await lo.dichLoi(e);
      if (r) return r;
      throw e;
    }
    return json({ ok: true });
  }),
];
