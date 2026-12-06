// Dấu «Trả lúc check-in» theo nhóm / dịch vụ (ADR-0237; migration 0194) — khuôn `billing/tra-sau-dich-vu-route.ts`, đổi vai được sửa theo lệnh chủ 30/11.
//   GET  /api/tra-luc-checkin/dich-vu           → dấu đang mở (ô `checkin.service_rule.view`: Kế toán, Quản trị, Quản lý bán hàng, Toàn quyền)
//   GET  /api/tra-luc-checkin/dich-vu/cho-form  → dấu đang mở, gọn (mọi người lập đơn: form Tạo đơn chạy CÙNG hàm thuần với máy chủ, không cần đã chọn bên đặt)
//   POST /api/tra-luc-checkin/dich-vu           { targetKind, targetCode, allowed } → đặt / đổi (ô `checkin.service_rule.write`: Quản trị, Quản lý bán hàng, Toàn quyền)
//   POST /api/tra-luc-checkin/dich-vu/go        { targetKind, targetCode } → gỡ (404 khi không còn dấu, 409 `stale`)
// Tài khoản giữ quyền Đối tác không vào route xem / ghi (khuôn Trả sau). Danh mục (nhóm, dịch vụ) tới qua `ctx.danhMucTraSauDichVu` do gốc lắp ráp tiêm — orders KHÔNG import catalog.
// Cổng đơn: `checkinDichVuChoPhep` — lập đơn, lưu nháp, `kiemCongXacNhan`, Gửi xác nhận; trigger `orders_checkin_service_allowed` là lưới cuối ở câu xác nhận.
import type { DanhMucTraSauDichVu, DauCheckinDichVuResponse } from "../../shared/contracts";
import { error, json, readJson } from "../../shared/http";
import { can, holdsPartner } from "../../shared/permissions";
import { route } from "../../shared/router";
import { CAU_CHECKIN_DICH_VU_KHONG_CHO, checkinTheoDichVuDuoc, type DauCheckin } from "../../shared/tra-luc-checkin";
import { auditStatement } from "../audit";
import { maDichVuDaXoa } from "../catalog";
import { dauCheckinDangMo, dauCheckinMoCua, dongDauCheckinStatement, nhomHienHanhChoCheckin, themDauCheckinStatement, type DauCheckinRow } from "./chang-hanh-khach-repo";

type Loai = "GROUP" | "SERVICE";
const isLoai = (v: unknown): v is Loai => v === "GROUP" || v === "SERVICE";
const MA_RE = /^[^\s]{1,100}$/;

const sangLuat = (r: DauCheckinRow): DauCheckin => ({ targetKind: r.target_kind, targetCode: r.target_code, allowed: r.allowed === 1 });

/**
 * Cổng của mọi cửa ghi đơn (ADR-0237 Đ3): đơn mang «Trả lúc check-in» mà có dòng không được cho ⇒ 409 `tra_luc_checkin_dich_vu_khong_cho`; `null` = qua.
 * Chỉ gọi khi đơn CHỌN «Trả lúc check-in» (đơn khác không tốn câu đọc). `ma`: mã danh mục các dòng (null = nhập tay). Nhóm đọc từ view công bố `v_ctl_service_group`
 * (cùng view trigger đọc) — đúng nhóm HIỆN HÀNH như trigger, không theo danh mục ẩn / hiện.
 */
export async function checkinDichVuChoPhep(db: D1Database, ma: readonly (string | null)[]): Promise<Response | null> {
  const [dau, nhom] = await Promise.all([dauCheckinDangMo(db), nhomHienHanhChoCheckin(db)]);
  const dong = ma.map((m) => ({ ma: m, nhom: m === null ? null : (nhom.get(m) ?? null) }));
  return checkinTheoDichVuDuoc(dong, dau.map(sangLuat)) ? null : error(409, "tra_luc_checkin_dich_vu_khong_cho", CAU_CHECKIN_DICH_VU_KHONG_CHO);
}

const KHONG_XEM = () => error(403, "forbidden", "Chỉ Kế toán, Quản trị, Quản lý bán hàng hoặc Quản trị hệ thống mới xem được «Trả lúc check-in» theo dịch vụ.");
const KHONG_SUA = () => error(403, "forbidden", "Chỉ Quản trị, Quản lý bán hàng hoặc Quản trị hệ thống mới bật, tắt được «Trả lúc check-in» theo dịch vụ.");
const CHUA_DOC_DUOC = () => error(503, "unavailable", "Chưa đọc được danh mục dịch vụ. Thử lại sau ít phút.");
const STALE = () => error(409, "stale", "«Trả lúc check-in» của mục này vừa được người khác đổi. Tải lại rồi làm lại.");
const laVaDongMo = (e: unknown): boolean => /UNIQUE constraint failed: ord_checkin_service_rule\./.test(e instanceof Error ? e.message : String(e));

/**
 * Dấu mở cho MÀN HIỂN THỊ (danh sách, ô lập đơn): bỏ dấu của dịch vụ ở Thùng rác (ADR-0238 Phần 3, ruling 16 — chỉ còn ở dữ liệu đua: điều kiện Xoá đòi không còn dấu mở). Cổng ghi đơn
 * `checkinDichVuChoPhep` đọc ĐỦ (`dauCheckinDangMo`) — luật cho / không cho của đơn không đổi vì một lần xoá (ruling 4).
 */
async function dauMoChoMan(db: D1Database): Promise<DauCheckinRow[]> {
  const [dau, daXoa] = await Promise.all([dauCheckinDangMo(db), maDichVuDaXoa(db)]);
  return dau.filter((r) => !(r.target_kind === "SERVICE" && daXoa.has(r.target_code)));
}
async function docDanhSach(db: D1Database): Promise<DauCheckinDichVuResponse> {
  return { dau: (await dauMoChoMan(db)).map((r) => ({ ...sangLuat(r), tuLuc: r.valid_from })) };
}
/** Đích có trong danh mục: dịch vụ có mã (kể cả đang ẩn); nhóm có mã và đang bật — khuôn Trả sau. */
const dichHopLe = (loai: Loai, ma: string, dm: DanhMucTraSauDichVu): boolean => (loai === "SERVICE" ? dm.dichVu.has(ma) : dm.nhom.get(ma)?.dangBat === true);
const docThan = async (request: Request): Promise<{ loai: Loai; ma: string; b: Record<string, unknown> } | null> => {
  const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
  return isLoai(b.targetKind) && typeof b.targetCode === "string" && MA_RE.test(b.targetCode) ? { loai: b.targetKind, ma: b.targetCode, b } : null;
};

export const checkinDichVuRoutes = () => [
  route("GET", "/api/tra-luc-checkin/dich-vu", "office", async ({ env, staff }) => {
    if (!can(staff, "checkin.service_rule.view") || holdsPartner(staff)) return KHONG_XEM();
    return json(await docDanhSach(env.DB));
  }),
  // Form Tạo đơn (văn phòng và Đối tác): chỉ loại đích, mã, cho / không — không người đặt, không mốc giờ. Cùng dữ liệu cổng máy chủ dùng.
  route("GET", "/api/tra-luc-checkin/dich-vu/cho-form", "orders", async ({ env, staff }) => {
    if (!can(staff, "order.create") && !can(staff, "checkin.service_rule.view")) return error(403, "forbidden", "Tài khoản này không xem được cài đặt này.");
    return json({ dau: (await dauMoChoMan(env.DB)).map(sangLuat) } satisfies DauCheckinDichVuResponse);
  }),
  route("POST", "/api/tra-luc-checkin/dich-vu", "office", async ({ env, request, staff, danhMucTraSauDichVu, chanGhiCauHinhDaXoa }) => {
    if (!can(staff, "checkin.service_rule.write") || holdsPartner(staff)) return KHONG_SUA();
    const t = await docThan(request);
    if (!t || typeof t.b.allowed !== "boolean") return error(400, "invalid_input", "Chọn nhóm hoặc dịch vụ, và chọn cho hay không cho «Trả lúc check-in».");
    const allowed = t.b.allowed;
    const dvXoa = await chanGhiCauHinhDaXoa("dich_vu", t.loai === "SERVICE" ? t.ma : null); // ADR-0238 Phần 3 (ruling 1): dịch vụ ở Thùng rác ⇒ 410 TRƯỚC lô
    if (dvXoa) return dvXoa;
    const dm = await danhMucTraSauDichVu();
    if (!dm) return CHUA_DOC_DUOC();
    if (!dichHopLe(t.loai, t.ma, dm)) return error(400, "invalid_input", t.loai === "SERVICE" ? "Không có dịch vụ này trong danh mục." : "Không có nhóm này, hoặc nhóm đang tắt.");
    const cu = await dauCheckinMoCua(env.DB, t.loai, t.ma);
    if (!cu || (cu.allowed === 1) !== allowed) {
      const at = new Date().toISOString();
      const v = { kind: t.loai, code: t.ma, allowed, at, by: staff.id };
      const nk = auditStatement(env.DB, { staffId: staff.id, action: "checkin_service_rule_set", at, targetType: "ledger", targetId: `${t.loai}:${t.ma}`, detail: `${t.loai} ${t.ma}: ${cu ? (cu.allowed === 1 ? "cho" : "không cho") : "chưa có dấu"} → ${allowed ? "cho" : "không cho"}` }, "changes() > 0");
      // Đổi: đóng theo id → chèn chỉ khi câu đóng đổi 1 dòng → nhật ký chỉ khi đã chèn. Đặt lần đầu: chèn thẳng (hai tab cùng đặt lần đầu va chỉ mục một dòng mở).
      const lo = cu ? [dongDauCheckinStatement(env.DB, cu.id, at, staff.id), themDauCheckinStatement(env.DB, v, true), nk] : [themDauCheckinStatement(env.DB, v, false), nk];
      try {
        const kq = await env.DB.batch(lo);
        if (cu && (kq[0]?.meta?.changes ?? 0) === 0) return STALE();
      } catch (e) {
        if (laVaDongMo(e)) return STALE();
        throw e;
      }
    }
    return json(await docDanhSach(env.DB));
  }),
  route("POST", "/api/tra-luc-checkin/dich-vu/go", "office", async ({ env, request, staff }) => {
    if (!can(staff, "checkin.service_rule.write") || holdsPartner(staff)) return KHONG_SUA();
    const t = await docThan(request);
    if (!t) return error(400, "invalid_input", "Chọn nhóm hoặc dịch vụ để gỡ «Trả lúc check-in».");
    const cu = await dauCheckinMoCua(env.DB, t.loai, t.ma);
    if (!cu) return error(404, "not_found", "Mục này không có dấu «Trả lúc check-in» để gỡ.");
    const at = new Date().toISOString();
    const [dong] = await env.DB.batch([
      dongDauCheckinStatement(env.DB, cu.id, at, staff.id),
      auditStatement(env.DB, { staffId: staff.id, action: "checkin_service_rule_removed", at, targetType: "ledger", targetId: `${t.loai}:${t.ma}`, detail: `${t.loai} ${t.ma}: ${cu.allowed === 1 ? "cho" : "không cho"} → gỡ dấu` }, "changes() > 0"),
    ]);
    if ((dong?.meta?.changes ?? 0) === 0) return STALE();
    return json(await docDanhSach(env.DB));
  }),
];
