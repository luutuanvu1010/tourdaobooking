// HẬU KIỂM tài khoản do máy mở (ADR-0257 Đ4; kế hoạch 2026-12-10 Task 6). Ba kết luận — «Đạt», «Cần bổ sung», «Ngưng tài khoản» — route cổng `office`; cổng ô (`registration.verify` VÀ
// `party.view`: Quản lý bán hàng, Toàn quyền — ADR-0219) và cổng hồ sơ / tài khoản đã xoá nằm ở THÂN route trong index.ts. `:id` là MÃ PHIẾU (DK_…) đã sinh tài khoản.
// Mỗi kết luận là MỘT lô, câu ĐẦU chèn dòng dk_post_review (trigger dk_post_review_guard chốt: phiếu phải do máy mở, chưa có «Đạt» / «Ngưng»); máy chủ kiểm TRƯỚC (409 có mã riêng) và
// trigger là lưới (lỗi dịch thành 409 `hau_kiem_da_doi`, không 500). Một dòng nhật ký do người kết luận đứng tên — không SĐT, không email.
//   «Đạt»: bắt buộc «Đã gọi số điện thoại» (thiếu ⇒ 409); cùng lô gỡ dấu chờ hậu kiểm của hồ sơ (câu công bố của parties) ⇒ cổng tiền mở (ADR-0257 Đ5).
//   «Cần bổ sung»: chọn mục từ danh sách đóng lý do (ADR-0207 Đ3 — `MA_LY_DO_PHIEU`), làm được nhiều lần, dấu giữ nguyên; xếp thư HK_THU_CHO trong lô, gửi thư CHỈ lời báo tới email ĐĂNG NHẬP
//     sau lô (waitUntil), ghi HK_THU_GUI / HK_THU_LOI. Đối tác thấy thẻ trỏ «Hồ sơ của tôi» (`GET /api/dang-ky/hau-kiem/cua-toi`).
//   «Ngưng tài khoản»: chỉ khi còn chờ hậu kiểm; cùng lô dùng câu ngưng sẵn có của staff + auth (khuôn patchStaffStatements của accounts: ngưng → gỡ Face ID → lưới credentials_changed_at →
//     nhật ký passkey_removed → kết thúc mọi phiên → thu hồi máy được tin). Dấu chờ hậu kiểm GIỮ (cổng tiền chặn mãi). Ngoài phạm vi đó ngưng là việc của `account.edit`.
import { LY_DO_PHIEU, laMaLyDoPhieu, cauLyDoChoNguoiDangKy, type MaLyDoPhieu } from "../../shared/dang-ky-hien-thi.ts";
import { error, json, readJson } from "../../shared/http.ts";
import { isExternalPermission } from "../../shared/permissions.ts";
import type { Ctx } from "../../shared/router.ts";
import { auditStatement } from "../audit";
import { endAllSessionsIfSuspendedStatement, revokeAllPasskeysIfSuspendedStatement, trustedRevokeAllIfSuspendedStatement } from "../auth";
import { cauGoDauChoHauKiem } from "../parties";
import { emailDangNhapCuaTaiKhoan, getStaffAccount, touchCredentialsStatement, updateStaffStatement } from "../staff";
import { guiThuHauKiem } from "./mail.ts";
import { MA_MAY_MO_TAI_KHOAN } from "./mo-ngay.ts";
import { LENH_THU_HAU_KIEM, hauKiemCuaToi, ketLuanHauKiemStatement, phieuHauKiem, thuHauKiemStatement, type KetLuanHauKiem, type PhieuHauKiemRow } from "./repository.ts";
import { laMaPhieu } from "./xac-minh.ts";

const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy phiếu.");
const KHONG_AP_DUNG = () => error(409, "hau_kiem_khong_ap_dung", "Tài khoản của phiếu này không do máy mở nên không có hậu kiểm.");
const DA_KET_LUAN = () => error(409, "hau_kiem_da_ket_luan", "Tài khoản này đã có kết luận hậu kiểm cuối («Đạt» hoặc «Ngưng tài khoản»).");
/** Lưới cơ sở dữ liệu (trigger dk_post_review_guard) chặn sau khi máy chủ đã cho qua: có người kết luận cùng lúc. Mã KHÁC mã của máy chủ để bài kiểm thấy lớp nào chặn. */
const DA_DOI = () => error(409, "hau_kiem_da_doi", "Tài khoản vừa được người khác kết luận hậu kiểm. Hãy tải lại danh sách.");
const CHUA_GOI = () => error(409, "hau_kiem_chua_goi", "Hãy gọi số điện thoại của đối tác rồi đánh dấu «Đã gọi số điện thoại» trước khi chọn «Đạt».");
const NOI_BO = () => error(409, "hau_kiem_tai_khoan_noi_bo", "Tài khoản này đã được giao quyền nội bộ. Hãy ngưng ở Quản lý tài khoản.");
const SAI_THAN = (m = "Yêu cầu không hợp lệ.") => error(400, "invalid_input", m);
export const CAM_HAU_KIEM_CUA_TOI = () => error(403, "forbidden", "Tài khoản này không có mục Hồ sơ của tôi."); // cùng câu với route «Hồ sơ của tôi» (parties)

/** Lỗi trigger của bảng kết luận ⇒ 409 (lưới), không 500. */
const laLoiChotHauKiem = (e: unknown): boolean => /dk_post_review_(closed|not_agent)/.test(e instanceof Error ? e.message : String(e));

/** Thân chỉ nhận đúng các khoá cho phép (khuôn `khongThua` của xac-minh.ts). */
function chiCo(body: Record<string, unknown> | null, cho: readonly string[]): boolean {
  return body !== null && Object.keys(body).every((k) => cho.includes(k));
}

/**
 * Đọc phiếu và kiểm phạm vi hậu kiểm (máy chủ, TRƯỚC lưới trigger): mã sai dạng / không có ⇒ 404; không do máy mở ⇒ 409; đã «Đạt» / «Ngưng» ⇒ 409. Trả dòng phiếu (có hồ sơ, tài khoản).
 * Route gọi cổng hồ sơ / tài khoản đã xoá bằng `party_id`, `staff_id` của dòng này.
 */
export async function docPhieuHauKiem(db: D1Database, params: Record<string, string>): Promise<PhieuHauKiemRow | Response> {
  const id = laMaPhieu(params.id) ? params.id! : null;
  const p = id ? await phieuHauKiem(db, id, MA_MAY_MO_TAI_KHOAN) : null;
  if (!p) return KHONG_THAY();
  if (p.may_mo !== 1 || p.party_id === null || p.staff_id === null) return KHONG_AP_DUNG();
  if (p.da_ket_luan === 1) return DA_KET_LUAN();
  return p;
}

const nhatKy = (db: D1Database, v: { staffId: string; maPhieu: string; ketLuan: KetLuanHauKiem; lyDo?: readonly string[]; at: string }) =>
  auditStatement(db, {
    staffId: v.staffId,
    action: v.ketLuan === "DAT" ? "registration_post_review_passed" : v.ketLuan === "NGUNG" ? "registration_post_review_suspended" : "registration_post_review_supplement",
    at: v.at, targetType: "party", targetId: v.maPhieu,
    detail: `phiếu ${v.maPhieu} · hậu kiểm · ${v.ketLuan === "DAT" ? "Đạt (đã gọi số điện thoại)" : v.ketLuan === "NGUNG" ? "Ngưng tài khoản" : `Cần bổ sung · ${(v.lyDo ?? []).join(", ")}`}`,
  }, "changes() > 0");

async function chayLo(db: D1Database, cau: D1PreparedStatement[]): Promise<D1Result[] | Response> {
  try {
    return await db.batch(cau);
  } catch (e) {
    if (laLoiChotHauKiem(e)) return DA_DOI();
    throw e;
  }
}

// ---- POST /api/dang-ky/hau-kiem/:id/dat ----
export async function hauKiemDat({ request, env, staff }: Ctx<"office">, p: PhieuHauKiemRow): Promise<Response> {
  const body = await readJson(request);
  if (!chiCo(body, ["daGoi"]) || (body!.daGoi !== undefined && typeof body!.daGoi !== "boolean")) return SAI_THAN();
  if (body!.daGoi !== true) return CHUA_GOI(); // ADR-0257 Đ4.2: «Đạt» bắt buộc «Đã gọi số điện thoại» (CHECK của bảng là lưới thứ hai)
  const at = new Date().toISOString();
  const kq = await chayLo(env.DB, [
    ketLuanHauKiemStatement(env.DB, { registrationId: p.id, ketLuan: "DAT", daGoi: true, lyDo: null, by: staff.id, at }),
    nhatKy(env.DB, { staffId: staff.id, maPhieu: p.id, ketLuan: "DAT", at }),
    // Gỡ dấu chờ hậu kiểm (0 dòng khi hồ sơ không còn dấu mở — vd đã gộp đi): câu công bố của parties, người làm = người kết luận.
    cauGoDauChoHauKiem(env.DB, { partyId: p.party_id!, at, by: staff.id }),
  ]);
  if (kq instanceof Response) return kq;
  return json({ ketLuan: "DAT" });
}

/** Thân «Cần bổ sung»: `{ lyDo: string[] }` — 1…9 mã KHÁC NHAU trong danh sách đóng (ADR-0207 Đ3). Trả mã đã xếp theo thứ tự danh sách. */
export function kiemLyDoHauKiem(body: Record<string, unknown> | null): { ok: true; lyDo: MaLyDoPhieu[] } | { ok: false; message: string } {
  const sai = { ok: false, message: "Hãy chọn ít nhất một mục cần bổ sung trong danh sách." } as const;
  if (!chiCo(body, ["lyDo"]) || !Array.isArray(body!.lyDo) || body!.lyDo.length === 0) return sai;
  const ds = body!.lyDo as unknown[];
  if (!ds.every(laMaLyDoPhieu) || new Set(ds).size !== ds.length) return sai;
  return { ok: true, lyDo: (Object.keys(LY_DO_PHIEU) as MaLyDoPhieu[]).filter((m) => ds.includes(m)) };
}

// ---- POST /api/dang-ky/hau-kiem/:id/bo-sung ----
export async function hauKiemBoSung({ request, env, staff, exec }: Ctx<"office">, p: PhieuHauKiemRow): Promise<Response> {
  const k = kiemLyDoHauKiem(await readJson(request));
  if (!k.ok) return SAI_THAN(k.message);
  const at = new Date().toISOString();
  const kq = await chayLo(env.DB, [
    ketLuanHauKiemStatement(env.DB, { registrationId: p.id, ketLuan: "CAN_BO_SUNG", daGoi: false, lyDo: k.lyDo, by: staff.id, at }),
    nhatKy(env.DB, { staffId: staff.id, maPhieu: p.id, ketLuan: "CAN_BO_SUNG", lyDo: k.lyDo, at }),
    thuHauKiemStatement(env.DB, { registrationId: p.id, staffId: staff.id, lenh: LENH_THU_HAU_KIEM.CHO, at }),
  ]);
  if (kq instanceof Response) return kq;
  guiThuSauHauKiem(env, exec, { registrationId: p.id, staffId: p.staff_id!, nguoiLam: staff.id });
  return json({ ketLuan: "CAN_BO_SUNG", lyDo: k.lyDo.map((ma) => ({ ma, nhan: LY_DO_PHIEU[ma].nhan })), thu: "CHO" });
}

/** Gửi thư «Cần bổ sung» SAU lô, trong `exec.waitUntil` (trả lời không chờ thư); ghi HK_THU_GUI / HK_THU_LOI. KHÔNG BAO GIỜ ném; log không địa chỉ. */
function guiThuSauHauKiem(env: Env, exec: ExecutionContext, v: { registrationId: string; staffId: string; nguoiLam: string }): void {
  exec.waitUntil((async () => {
    const den = await emailDangNhapCuaTaiKhoan(env.DB, v.staffId);
    const ok = den ? await guiThuHauKiem(env, den) : false; // không email đăng nhập (không xảy ra với tài khoản do máy mở) ⇒ ghi «chưa gửi được»
    await thuHauKiemStatement(env.DB, { registrationId: v.registrationId, staffId: v.nguoiLam, lenh: ok ? LENH_THU_HAU_KIEM.GUI : LENH_THU_HAU_KIEM.LOI, at: new Date().toISOString() }).run();
  })().catch((e) => console.error(JSON.stringify({ level: "error", event: "dk_thu_loi", loi: e instanceof Error ? e.name : "unknown" }))));
}

// ---- POST /api/dang-ky/hau-kiem/:id/ngung ----
export async function hauKiemNgung({ request, env, staff, dongBangTin }: Ctx<"office">, p: PhieuHauKiemRow): Promise<Response> {
  const body = await readJson(request);
  if (body !== null && !chiCo(body, [])) return SAI_THAN();
  const t = await getStaffAccount(env.DB, p.staff_id!);
  if (!t) return KHONG_AP_DUNG();
  // Câu ngưng của staff mang vị từ «còn Quản trị / Toàn quyền khác» khi tài khoản đích giữ quyền đó; câu chốt thua thì phần còn lại của lô không ngưng gì mà dòng kết luận vẫn ghi. Tài khoản do
  // máy mở chỉ giữ quyền bên ngoài; ai đã giao thêm quyền nội bộ thì ngưng ở Quản lý tài khoản (đủ luật «còn người quản trị»).
  if (t.permissions.some((q) => !isExternalPermission(q))) return NOI_BO();
  const at = new Date().toISOString();
  const kq = await chayLo(env.DB, [
    ketLuanHauKiemStatement(env.DB, { registrationId: p.id, ketLuan: "NGUNG", daGoi: false, lyDo: null, by: staff.id, at }),
    nhatKy(env.DB, { staffId: staff.id, maPhieu: p.id, ketLuan: "NGUNG", at }),
    // Câu ngưng sẵn có (khuôn patchStaffStatements — accounts): tài khoản tắt; gỡ mọi Face ID → lưới credentials_changed_at (chỉ khi gỡ được) → nhật ký passkey_removed; kết thúc mọi
    // phiên; thu hồi máy được tin — mọi câu sau câu tắt mang điều kiện «đang ngưng».
    updateStaffStatement(env.DB, t.id, { active: false }, false, false),
    revokeAllPasskeysIfSuspendedStatement(env.DB, t.id, at, staff.id),
    touchCredentialsStatement(env.DB, t.id, Date.parse(at), true),
    auditStatement(env.DB, { staffId: staff.id, action: "passkey_removed", at, targetType: "staff", targetId: t.id, detail: "gỡ khi ngưng tài khoản (hậu kiểm)" }, "changes() > 0"),
    endAllSessionsIfSuspendedStatement(env.DB, t.id, at, staff.id),
    trustedRevokeAllIfSuspendedStatement(env.DB, t.id, at, staff.id),
  ]);
  if (kq instanceof Response) return kq;
  dongBangTin({ staffId: t.id, tatThongBao: true }); // ADR-0075: đóng Bảng tin + tắt thông báo của tài khoản vừa ngưng
  return json({ ketLuan: "NGUNG" });
}

// ---- GET /api/dang-ky/hau-kiem/cua-toi ---- (thẻ trên trang chủ của CHÍNH đối tác; cổng ô `party.self.view` ở thân route — chỉ đọc kết luận về tài khoản của người gọi)
export async function xemHauKiemCuaToi({ env, staff }: Ctx<"staff">): Promise<Response> {
  const r = await hauKiemCuaToi(env.DB, staff.id);
  if (!r || r.outcome !== "CAN_BO_SUNG") return json({ canBoSung: null });
  const lyDo = (r.reason_codes ?? "").split(",").map((m) => cauLyDoChoNguoiDangKy(m)).filter((c): c is string => c !== null);
  return json({ canBoSung: { lyDo } });
}
