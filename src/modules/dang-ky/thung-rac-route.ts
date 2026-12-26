// THÙNG RÁC CỦA PHIẾU ĐĂNG KÝ (ADR-0264 Đ2; migration 0234). Ba lệnh: xoá phiếu ở hàng chờ của người gọi, khôi phục (chỉ Quản trị hệ thống), danh sách cho trang Thùng rác.
// Khuôn: src/modules/accounts/thung-rac-route.ts (ADR-0238 Phần 2). Phiếu đã sinh tài khoản (ĐÃ DUYỆT chưa đặt PIN) ⇒ lô GHÉP: ĐÚNG lô Xoá / Khôi phục tài khoản của accounts (gốc lắp ráp dựng,
// tiêm qua ctx — dang-ky không import accounts) + câu của dang-ky, MỘT db.batch (HC 5.3: không module nào ghi bảng của module khác).
// Cổng `staff` như hàng chờ (người xác minh đi cổng office, người duyệt đi cổng accounts — ADR-0219 Đ3); ô quyền hỏi trong thân.
// Nhật ký `registration_trashed` / `registration_restored`: mã phiếu + lý do — không tên, số điện thoại, email (HC 5.12, 5.20). Lịch sử phiếu (dk_event): lệnh XOA / KHOI_PHUC, không lý do chữ.
import type { PhieuTrongThungRacDto, ThungRacPhieuResponse } from "../../shared/contracts.ts";
import { khoiPhucCanDanhTinhMoi, PHIEU_CHUA_KET_THUC, xoaPhieuDuocTheoTrangThai, type NangLucXoaPhieu } from "../../shared/dang-ky-xoa.ts";
import { error, json, readJson } from "../../shared/http.ts";
import { can } from "../../shared/permissions.ts";
import { CAU_TU_CHOI_XOA } from "../../shared/quyen-xoa.ts";
import type { Ctx } from "../../shared/router.ts";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac.ts";
import { CHI_TOAN_QUYEN, DA_XOA, lyDoCotThungRac, lyDoCua } from "../../shared/thung-rac-ho-so.ts";
import { auditStatement } from "../audit";
import { cauBoGiuChoLoiMoi, tenLoaiVai } from "../parties";
import {
  cauChenDanhTinhKhoiPhuc, cauChenThungRacPhieu, cauDongDanhTinh, cauDongThungRacPhieu, cauGacConXoaPhieu, cauGacTrangThaiPhieu, danhSachThungRacPhieu, danhTinhDeKhoiPhuc,
  hoSoCuaPhieuDaXoa, laKhongConXoa, laTrungDanhTinh, laTrungXoaPhieu, phieuTrenHangCho, phieuTrongThungRac, suKienNhanVienStatement,
} from "./repository.ts";
import { laMaPhieu } from "./xac-minh.ts";

// CHỜ CHỦ CHỌN (bảng tham chiếu, ADR-0264 «Chữ trên màn»).
export const CAU_XOA_PHIEU = {
  khongThay: "Không tìm thấy phiếu đăng ký trên hàng chờ của bạn.",
  chiToanQuyenTuChoi: "Phiếu đã từ chối chỉ Quản trị hệ thống xoá được.",
  vuaDoi: "Phiếu vừa được xử lý ở máy khác. Tải lại để xem.",
  khongOThungRac: "Phiếu này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.",
  hoSoDaXoa: "Hồ sơ mà phiếu này trỏ tới đã bị xoá. Khôi phục hồ sơ đó trước.",
  emailDaCoPhieuMoi: "Email của phiếu này đã đăng ký một phiếu mới đang mở. Không khôi phục được phiếu cũ.",
} as const;

const nangLucCua = (staff: Ctx<"staff">["staff"]): NangLucXoaPhieu => ({
  xacMinh: can(staff, "registration.verify") && can(staff, "party.view"),
  duyet: can(staff, "registration.approve"),
  toanQuyen: can(staff, "data.restore"), // ô chỉ Quản trị hệ thống giữ (cùng cách hỏi với giao diện)
});

/**
 * XOÁ phiếu (Đ2). Thứ tự mã: 403 thiếu «Quyền xoá» (trước mọi câu đọc) → 404 phiếu không ở hàng chờ của người gọi (như không thấy) → 403 Từ chối mà không phải Quản trị hệ thống → 400 lý do (để
 * trống thì qua) → [phiếu có tài khoản: luật của lệnh Xoá tài khoản — 403 thiếu account.edit / cấp bậc, 409 còn vướng, 503] → lô.
 * LÔ: [câu của lô Xoá tài khoản] → gác trạng thái phiếu → dấu xoá → lịch sử XOA → (chưa kết thúc) hạ danh tính đang mở — nhả email, ngoại lệ có tên của ruling 18 — và trả lời mời đang giữ chỗ
 * → `registration_trashed`. Số điện thoại không đụng. Tệp chờ giữ nguyên (máy dọn theo hạn — Đ2 mục 8).
 */
export async function xoaPhieu(ctx: Ctx<"staff">): Promise<Response> {
  const { env, request, params, staff } = ctx;
  if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
  const id = params.id;
  const n = nangLucCua(staff);
  const p = laMaPhieu(id) ? await phieuTrenHangCho(env.DB, id, n) : null;
  if (!p) return error(404, "not_found", CAU_XOA_PHIEU.khongThay);
  if (!xoaPhieuDuocTheoTrangThai(p.status, n)) return p.status === "TU_CHOI" ? error(403, "forbidden", CAU_XOA_PHIEU.chiToanQuyenTuChoi) : error(404, "not_found", CAU_XOA_PHIEU.khongThay);
  const raw = await readJson(request);
  const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw));
  if (loiLyDo) return error(400, "ly_do", loiLyDo);
  const at = new Date().toISOString();
  const lyDo = lyDoCotThungRac(lyDoCua(raw));
  const lyDoNhatKy = lyDoXoaDeLuu(lyDoCua(raw));
  // Đ2 mục 4: phiếu ĐÃ DUYỆT chưa đặt PIN ⇒ đúng lô Xoá tài khoản (tài khoản ngưng, phiên kết thúc, hồ sơ đi theo, email đăng nhập gỡ).
  const taiKhoan = p.status === "DA_DUYET" && p.staff_id ? await ctx.loXoaTaiKhoanChoPhieu(staff, p.staff_id, { at, lyDo, lyDoNhatKy: `phiếu ${p.id} · ${lyDoNhatKy}` }) : null;
  if (taiKhoan && "loi" in taiKhoan) return taiKhoan.loi;
  const chuaKetThuc = PHIEU_CHUA_KET_THUC.includes(p.status);
  const danhTinh = chuaKetThuc ? p.danh_tinh_mo : null;
  try {
    await env.DB.batch([
      ...(taiKhoan ? taiKhoan.statements : []),
      cauGacTrangThaiPhieu(env.DB, p.id, p.status),
      cauChenThungRacPhieu(env.DB, { registrationId: p.id, identityId: danhTinh, at, by: staff.id, lyDo }),
      suKienNhanVienStatement(env.DB, { registrationId: p.id, staffId: staff.id, command: "XOA", lyDo: null, at }),
      ...(danhTinh ? [cauDongDanhTinh(env.DB, { identityId: danhTinh, at, by: staff.id })] : []),
      ...(chuaKetThuc && p.invite_id ? [cauBoGiuChoLoiMoi(env.DB, { id: p.invite_id, registrationId: p.id, at, by: staff.id })] : []),
      auditStatement(env.DB, { staffId: staff.id, action: "registration_trashed", at, targetType: "party", targetId: p.id, detail: `phiếu ${p.id} · ${lyDoNhatKy}` }),
    ]);
  } catch (e) {
    if (laTrungXoaPhieu(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc
    if (laKhongConXoa(e)) return error(409, "registration_changed", CAU_XOA_PHIEU.vuaDoi);
    const r = taiKhoan ? await taiKhoan.dichLoi(e) : null;
    if (r) return r;
    throw e;
  }
  if (taiKhoan && p.staff_id) ctx.dongBangTin({ staffId: p.staff_id, tatThongBao: true });
  return json({ ok: true });
}

/**
 * KHÔI PHỤC phiếu (Đ2 mục 6): chỉ Quản trị hệ thống (ô `data.restore`), lý do bắt buộc. Phiếu về đúng trạng thái đang có (xoá không đổi trạng thái). Thứ tự: 403 → 400 lý do → 404 / 409 không ở Thùng rác
 * → 409 hồ sơ phiếu trỏ tới đã xoá → [phiếu có tài khoản ở Thùng rác: lô Khôi phục tài khoản — tài khoản vẫn ngưng] → lô.
 * LÔ: gác «còn ở Thùng rác» → đóng dấu xoá → lịch sử KHOI_PHUC → (phiếu vẫn chưa kết thúc, email chưa ẩn danh) chèn danh tính MỚI cùng email — email đã có phiếu mới đang mở ⇒ 409 →
 * [câu khôi phục tài khoản] → `registration_restored`. Lời mời vào tổ chức đã trả lại lúc xoá KHÔNG giữ lại.
 */
export async function khoiPhucPhieu(ctx: Ctx<"staff">): Promise<Response> {
  const { env, request, params, staff } = ctx;
  if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
  const id = params.id;
  const raw = await readJson(request);
  const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
  if (loiLyDo) return error(400, "ly_do", loiLyDo);
  const lyDo = String(lyDoCua(raw)).trim();
  const p = laMaPhieu(id) ? await phieuTrongThungRac(env.DB, id) : null;
  if (!p) return error(409, "khong_o_thung_rac", CAU_XOA_PHIEU.khongOThungRac);
  if (await hoSoCuaPhieuDaXoa(env.DB, p.id)) return error(409, "ho_so_da_xoa", CAU_XOA_PHIEU.hoSoDaXoa);
  const at = new Date().toISOString();
  // Phiếu ĐÃ DUYỆT chưa đặt PIN đã xoá cùng tài khoản (bất biến R-DK-XOA-2) ⇒ khôi phục tài khoản cùng lô.
  const taiKhoan = p.staff_id && p.status === "DA_DUYET" && p.activated_at === null
    ? await ctx.loKhoiPhucTaiKhoanChoPhieu(staff.id, p.staff_id, { at, lyDo: `phiếu ${p.id} · ${lyDo}` })
    : null;
  if (taiKhoan && "loi" in taiKhoan) return taiKhoan.loi;
  const cu = p.identity_id ? await danhTinhDeKhoiPhuc(env.DB, p.identity_id) : null;
  const moDanhTinh = cu && khoiPhucCanDanhTinhMoi(p.status, { erased: cu.da_an_danh === 1 }) ? cu : null;
  try {
    await env.DB.batch([
      cauGacConXoaPhieu(env.DB, p.id),
      cauDongThungRacPhieu(env.DB, { registrationId: p.id, at, by: staff.id, lyDo }),
      suKienNhanVienStatement(env.DB, { registrationId: p.id, staffId: staff.id, command: "KHOI_PHUC", lyDo: null, at }),
      ...(moDanhTinh ? [cauChenDanhTinhKhoiPhuc(env.DB, { registrationId: p.id, provider: moDanhTinh.provider, subject: moDanhTinh.subject, contactEmail: moDanhTinh.contact_email, at, by: staff.id })] : []),
      ...(taiKhoan ? taiKhoan.statements : []),
      auditStatement(env.DB, { staffId: staff.id, action: "registration_restored", at, targetType: "party", targetId: p.id, detail: `phiếu ${p.id} · ${lyDo}` }),
    ]);
  } catch (e) {
    if (laKhongConXoa(e)) return error(409, "khong_o_thung_rac", CAU_XOA_PHIEU.khongOThungRac);
    if (laTrungDanhTinh(e)) return error(409, "email_da_co_phieu_moi", CAU_XOA_PHIEU.emailDaCoPhieuMoi);
    const r = taiKhoan ? await taiKhoan.dichLoi(e) : null;
    if (r) return r;
    throw e;
  }
  return json({ ok: true });
}

/** Mục «Phiếu đăng ký» của trang Thùng rác: Quản trị hệ thống, và Quản trị để «Xoá hẳn» (ô `data.purge`, ADR-0291 Đ1); «Khôi phục» vẫn chỉ `data.restore`. Không tên, không liên hệ. */
export async function dsThungRacPhieu({ env, staff }: Ctx<"staff">): Promise<Response> {
  if (!can(staff, "data.restore") && !can(staff, "data.purge")) return CHI_TOAN_QUYEN();
  const [ds, ten] = await Promise.all([danhSachThungRacPhieu(env.DB), tenLoaiVai(env.DB)]);
  const phieu: PhieuTrongThungRacDto[] = ds.map((r) => ({
    id: r.id, trangThai: r.status, tenLoai: ten.get(r.role_code) ?? (r.org_role_code ? ten.get(r.org_role_code) ?? "" : ""), guiLuc: r.submitted_at, coTaiKhoan: r.staff_id !== null,
    nguoiXoa: r.nguoi_xoa ?? "", xoaLuc: r.deleted_at, lyDo: r.reason,
  }));
  return json({ phieu } satisfies ThungRacPhieuResponse);
}
