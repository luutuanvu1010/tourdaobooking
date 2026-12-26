// ROUTE THÙNG RÁC CỦA BẢNG HOA HỒNG (ADR-0238 Phần 3, Task 3; ADR-0238 Đ1, Đ3, Đ6; ADR-0164 Đ2, Đ4, Đ5): «Xoá», «Khôi phục» một vai trò (loại đối tác), một cấp độ đại lý, một mức hoa
// hồng, và khối của chúng ở trang «Thùng rác». Khuôn: src/modules/catalog/thung-rac-route.ts (Task 2). Tệp riêng — có tên ở `TEP_ROUTE_PHU.pricing` của tests/audit/gom-route.mjs.
// Dấu đã xoá của VAI TRÒ ở parties (module chủ bảng pty_role_type): parties xuất câu CHƯA CHẠY, lô chạy ở đây (khuôn `doiTrangThaiLoai`). Điều kiện «không còn gì đang áp theo» của
// module khác (hồ sơ mang vai — parties; phiếu, danh sách mở đăng ký — dang-ky) tới qua `ctx.vuongXoaCauHinh` / `ctx.cauGacXoaCauHinh` do gốc lắp ráp ghép; tên người xoá qua `ctx.nhanNhanVien`.
// Quyền: `quyenXoaCauHinhHoaHong` (data.trash → partner.commission.write → không giữ quyền Đối tác). Khôi phục, trang Thùng rác: chỉ ô `data.restore` (Toàn quyền).
// Thứ tự lô Xoá CỐ ĐỊNH (ruling 12): mọi câu gác (chỉ SELECT) → câu chèn dòng Thùng rác → nhật ký. Bài canh: src/thung-rac-hoa-hong.test.ts (ghi lại câu của lô, đổi thứ tự ⇒ đỏ).
// Nhật ký `prc_partner_type_trashed` / `_restored`: mã (đích) + lý do (đã chặn SĐT, email, mã vé) — không tên khách, không số điện thoại (HC 5.12, 5.20). Không tin nào gửi cho ai (Đ6).
import { auditStatement } from "../audit";
import { danhSachThungRacLoaiDoiTac, cauChenThungRacLoaiDoiTac, cauKhoiPhucThungRacLoaiDoiTac, laVaDongMoThungRacLoaiDoiTac, loaiDoiTacTrongThungRac, loaiVaiChiTiet, tenLoaiVai } from "../parties";
import type { ThungRacHoaHongResponse } from "../../shared/contracts";
import { error, json, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { vnToday } from "../../shared/vn-date";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaCauHinhHoaHong } from "../../shared/quyen-xoa";
import { route, type Route } from "../../shared/router";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import {
  CAU_CAP_CHUA_KHOA, CAU_CAP_KHONG_O_THUNG_RAC, CAU_MUC_CON_AP, CAU_MUC_KHONG_O_THUNG_RAC, CAU_LOAI_CHUA_TAT, CAU_LOAI_CO_SAN, CAU_LOAI_KHONG_O_THUNG_RAC, capDaKhoa, laLoiChuaTat, laLoiLoaiConHuong, loaiDaTat, MA_CHUA_TAT, MA_LOAI_CO_SAN,
} from "../../shared/thung-rac-cau-hinh";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles";
import {
  CAU_CHUA_KIEM_XOA, CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, laLoiDaXoa, loaiVuongXoa, lyDoCotThungRac, lyDoCua, thanVuongXoa, vuongSauGac,
} from "../../shared/thung-rac-ho-so";
import { beneficiaryRolesAll, rateTierByCode, ruleById } from "./repository";
import { MA_RE, MUC_TA_RE, PARTY_RE, moTaMuc, mucDaNgungHoacHuy } from "./rules";
import {
  capTrongThungRac, cauChenThungRacCap, cauChenThungRacMuc, cauGacLoaiConHuong, cauKhoiPhucThungRacCap, cauKhoiPhucThungRacMuc, danhSachThungRacCap, danhSachThungRacMuc, laVaDongMoThungRacCap,
  laVaDongMoThungRacMuc, mucTrongThungRac, type MucTrongThungRacRow,
} from "./thung-rac-repo";

const CHUA_KIEM_DUOC = () => error(503, "unavailable", CAU_CHUA_KIEM_XOA);
// Cùng câu với khối Hồ sơ, Dịch vụ — CHỜ CHỦ CHỌN ở Task 5 cùng các câu của trang.
const CHUA_DOC_DUOC_NGUOI_XOA = () => error(503, "unavailable", "Chưa đọc được danh sách dữ liệu đã xoá. Thử lại sau ít phút.");
const LOAI_KHONG_CO = () => error(404, "not_found", "Không tìm thấy vai trò này.");
const LOAI_CHUA_TAT = () => error(409, MA_CHUA_TAT, CAU_LOAI_CHUA_TAT);
const LOAI_KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", CAU_LOAI_KHONG_O_THUNG_RAC);
const CAP_KHONG_CO = () => error(404, "not_found", "Không tìm thấy cấp độ đại lý này.");
const CAP_CHUA_KHOA = () => error(409, MA_CHUA_TAT, CAU_CAP_CHUA_KHOA);
const CAP_KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", CAU_CAP_KHONG_O_THUNG_RAC);
/** Cấp theo mã (kể cả cấp đã xoá — dòng giữ nguyên); mã sai dạng / không có ⇒ null (404, khuôn `timMuc`). */
const capTheoMa = (db: D1Database, code: string) => (MUC_TA_RE.test(code) ? rateTierByCode(db, code) : Promise.resolve(null));
const MUC_KHONG_CO = () => error(404, "not_found", "Không tìm thấy dòng mức.");
const MUC_CON_AP = () => error(409, MA_CHUA_TAT, CAU_MUC_CON_AP);
const MUC_KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", CAU_MUC_KHONG_O_THUNG_RAC);
/** Dòng mức theo mã (kể cả mức đã xoá / đã huỷ — dòng giữ nguyên; `ruleById` không lọc — đường tính tiền và đơn cũ, ruling 4). */
const mucTheoMa = (db: D1Database, id: string) => (PARTY_RE.test(id) ? ruleById(db, id) : Promise.resolve(null));
/** Đối tượng «cấp <tên>» của câu mô tả mức: tên cấp đã bắt đầu bằng chữ «Cấp» (vd «Cấp Vàng») thì không thêm chữ «cấp» (đợt sửa cuối Phần 3 — lo ngại 3 của Task 5a: «cấp Cấp Vàng»). */
const doiTuongCap = (ten: string): string => (/^cấp(\s|$)/iu.test(ten.normalize("NFC").trim()) ? ten : `cấp ${ten}`);
/** Câu mô tả một mức ở trang «Thùng rác» (khuôn nhật ký `moTaMuc`): đối tượng = tên vai trò / «cấp <tên>» / «một đối tác» (không đọc tên hồ sơ — quyết định 19 Task 3). */
const moTaMucThungRac = (r: MucTrongThungRacRow, tenVai: ReadonlyMap<string, string>): string => moTaMuc({
  doiTuong: r.target_role_code !== null ? tenVai.get(r.target_role_code) ?? r.target_role_code : r.target_tier_code !== null ? doiTuongCap(r.tier_name ?? r.target_tier_code) : "một đối tác",
  scope: r.scope, catalogCode: r.catalog_code, groupCode: r.group_code, kind: r.kind, rateBp: r.rate_bp, perPaxAmount: r.per_pax_amount,
});

/**
 * Một vai trò của DANH SÁCH ĐƯỢC HƯỞNG (năm vai có sẵn + loại do Kế toán thêm — cùng tập của màn «Vai người dùng»), kể cả vai trò đã xoá (danh sách không lọc ở đây). Hai cờ riêng:
 * `dangBat` (pty_role_type.active của parties), `huongBat` (prc_beneficiary_role.active). Mã sai dạng / không thuộc danh sách ⇒ null (404, khuôn `doiTrangThaiLoai`).
 */
async function loaiCuaDanhSachHuong(db: D1Database, code: string): Promise<{ code: string; ten: string; coSan: boolean; dangBat: boolean; huongBat: boolean } | null> {
  if (!MA_RE.test(code)) return null;
  const [huong, loai] = await Promise.all([beneficiaryRolesAll(db), loaiVaiChiTiet(db)]);
  const h = huong.find((x) => x.role_type_code === code);
  const t = loai.find((x) => x.code === code);
  return h && t ? { code, ten: t.ten, coSan: !t.partnerLabel, dangBat: t.dangBat, huongBat: h.active === 1 } : null;
}

export const thungRacHoaHongRoutes = (): Route[] => [
  // Trang «Thùng rác» — khối của bảng hoa hồng (Đ6): chỉ Toàn quyền (ô `data.restore`). Tên, ai xoá, lúc nào, lý do (NULL ⇒ giao diện hiện «Không nêu lý do»).
  route("GET", "/api/pricing/thung-rac", "office", async ({ env, staff, nhanNhanVien }) => {
    if (!can(staff, "data.restore") && !can(staff, "data.purge")) return CHI_TOAN_QUYEN(); // ADR-0291 Đ1: Quản trị xem để «Xoá hẳn»
    const [loai, cap, muc, tenVai] = await Promise.all([danhSachThungRacLoaiDoiTac(env.DB), danhSachThungRacCap(env.DB), danhSachThungRacMuc(env.DB), tenLoaiVai(env.DB)]);
    const nhan = await nhanNhanVien([...new Set([...loai, ...cap, ...muc].map((r) => r.deleted_by))]);
    if (nhan === null) return CHUA_DOC_DUOC_NGUOI_XOA();
    const dong = (r: { deleted_by: string; deleted_at: string; reason: string | null }) => ({ nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason });
    return json({
      loaiDoiTac: loai.map((r) => ({ ma: r.code, ten: r.name, ...dong(r) })),
      cap: cap.map((r) => ({ ma: r.code, ten: r.name, ...dong(r) })),
      muc: muc.map((r) => ({ id: r.id, moTa: moTaMucThungRac(r, tenVai), tuNgay: r.valid_from_date, denNgay: r.valid_to_date, daHuy: r.voided_at !== null, ...dong(r) })),
    } satisfies ThungRacHoaHongResponse);
  }),

  // XOÁ một vai trò. Thứ tự mã CỐ ĐỊNH (khuôn POST /api/catalog/:code/xoa): 403 thiếu mã (trước mọi câu đọc) → 404 → 403 ngoài phạm vi → 409 vai trò có sẵn → 400 lý do (để trống thì qua)
  // → 409 đã ở Thùng rác → 409 chưa tắt (cả hai cờ) → 503 không kiểm được → 409 còn vướng → lô ghi (câu gác → câu gác «vẫn tắt» → chèn dòng Thùng rác → nhật ký; ruling 12).
  route("POST", "/api/pricing/loai-doi-tac/:code/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const loai = await loaiCuaDanhSachHuong(env.DB, params.code ?? "");
    if (!loai) return LOAI_KHONG_CO();
    const quyen = quyenXoaCauHinhHoaHong(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "hoa_hong"));
    // ADR-0250 Đ1: loại «Khách lẻ» (người mua mới) — như vai trò có sẵn, không vào Thùng rác được (tắt / xoá nó thì mọi đơn của người mua mới bị giữ).
    if (loai.coSan || loai.code === LOAI_NGUOI_MUA_MOI) return error(409, MA_LOAI_CO_SAN, CAU_LOAI_CO_SAN);
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw)); // chủ 3/12: Xoá không bắt buộc lý do
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await loaiDoiTacTrongThungRac(env.DB, loai.code)) return DA_XOA();
    if (!loaiDaTat(loai)) return LOAI_CHUA_TAT();
    const vuong = await ctx.vuongXoaCauHinh("loai_doi_tac", loai.code);
    if (vuong === null) return CHUA_KIEM_DUOC();
    if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
    // Câu gác CHƯA CHẠY cùng định nghĩa với câu đọc trên, ĐẦU lô — TRƯỚC câu chèn dòng Thùng rác (ruling 12): lệnh khác chen giữa lúc đọc và lúc ghi ⇒ cả lô lui.
    const cauGac = await ctx.cauGacXoaCauHinh("loai_doi_tac", loai.code);
    if (cauGac === null) return CHUA_KIEM_DUOC();
    const at = new Date().toISOString();
    try {
      await env.DB.batch([
        ...cauGac,
        cauGacLoaiConHuong(env.DB, loai.code),
        cauChenThungRacLoaiDoiTac(env.DB, { code: loai.code, at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_partner_type_trashed", at, targetType: "ledger", targetId: loai.code, detail: lyDoXoaDeLuu(lyDoCua(raw)) }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacLoaiDoiTac(e) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc: chỉ mục «một dòng mở mỗi vai trò»
      if (laLoiChuaTat(e) || laLoiLoaiConHuong(e)) return LOAI_CHUA_TAT(); // «Bật» chen giữa lúc kiểm và lúc ghi (trigger ruling 11 / câu gác «vẫn tắt»)
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaCauHinh("loai_doi_tac", loai.code)) ?? [], ma)), 409); // đọc lại để nói đúng điều và số
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC (Đ6): chỉ Toàn quyền (ô `data.restore`), bắt buộc lý do. Lô chỉ đóng dòng Thùng rác: vai trò trở lại VẪN TẮT (ADR-0164 Đ5) — mã không tự trở lại danh sách mở đăng ký
  // (điều kiện Xoá đã bắt gỡ khỏi `dk_policy.open_role_codes` — Trọng tâm 4).
  route("POST", "/api/pricing/loai-doi-tac/:code/khoi-phuc", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const code = params.code ?? "";
    if (!MA_RE.test(code)) return LOAI_KHONG_CO();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (!(await loaiCuaDanhSachHuong(env.DB, code))) return LOAI_KHONG_CO();
    if (!(await loaiDoiTacTrongThungRac(env.DB, code))) return LOAI_KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacLoaiDoiTac(env.DB, { code, at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: "prc_partner_type_restored", at, targetType: "ledger", targetId: code, detail: lyDo }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return LOAI_KHONG_O_THUNG_RAC(); // người khác vừa khôi phục
    return json({ ok: true });
  }),

  // XOÁ một cấp độ đại lý. Thứ tự mã CỐ ĐỊNH (khuôn vai trò): 403 thiếu mã → 404 → 403 ngoài phạm vi → 400 lý do → 409 đã ở Thùng rác → 409 chưa khoá → 503 → 409 còn vướng → lô ghi (câu gác
  // → chèn dòng Thùng rác → nhật ký; ruling 12). «Khoá cấp» không dừng gắn đang áp: mọi gắn còn hiệu lực / sắp áp là điều kiện «còn vướng».
  route("POST", "/api/pricing/muc-ta/:code/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const cap = await capTheoMa(env.DB, params.code ?? "");
    if (!cap) return CAP_KHONG_CO();
    const quyen = quyenXoaCauHinhHoaHong(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "hoa_hong"));
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await capTrongThungRac(env.DB, cap.code)) return DA_XOA();
    if (!capDaKhoa(cap)) return CAP_CHUA_KHOA();
    const vuong = await ctx.vuongXoaCauHinh("cap", cap.code);
    if (vuong === null) return CHUA_KIEM_DUOC();
    if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
    const cauGac = await ctx.cauGacXoaCauHinh("cap", cap.code);
    if (cauGac === null) return CHUA_KIEM_DUOC();
    const at = new Date().toISOString();
    try {
      await env.DB.batch([
        ...cauGac,
        cauChenThungRacCap(env.DB, { code: cap.code, at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_rate_tier_trashed", at, targetType: "ledger", targetId: cap.code, detail: lyDoXoaDeLuu(lyDoCua(raw)) }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacCap(e) || laLoiDaXoa(e)) return DA_XOA();
      if (laLoiChuaTat(e)) return CAP_CHUA_KHOA(); // «Mở lại cấp» chen giữa lúc kiểm và lúc ghi (trigger ruling 11)
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaCauHinh("cap", cap.code)) ?? [], ma)), 409);
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC cấp (Đ6): chỉ Toàn quyền, bắt buộc lý do; cấp trở lại VẪN KHOÁ (ADR-0164 Đ5).
  route("POST", "/api/pricing/muc-ta/:code/khoi-phuc", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const code = params.code ?? "";
    if (!MUC_TA_RE.test(code)) return CAP_KHONG_CO();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (!(await capTheoMa(env.DB, code))) return CAP_KHONG_CO();
    if (!(await capTrongThungRac(env.DB, code))) return CAP_KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacCap(env.DB, { code, at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: "prc_rate_tier_restored", at, targetType: "ledger", targetId: code, detail: lyDo }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return CAP_KHONG_O_THUNG_RAC();
    return json({ ok: true });
  }),

  // XOÁ một mức hoa hồng. Thứ tự mã CỐ ĐỊNH (khuôn vai trò): 403 thiếu mã → 404 → 403 ngoài phạm vi → 400 lý do → 409 đã ở Thùng rác → 409 còn hiệu lực / sắp áp → 503 → 409 còn vướng
  // (đơn chờ «Chụp bù» trong thời hạn của mức — ruling 6) → lô ghi (câu gác → chèn dòng Thùng rác → nhật ký; ruling 12 — không câu sửa nào trên prc_commission_rule: «Xoá» khác «huỷ»).
  route("POST", "/api/pricing/hoa-hong/:id/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const muc = await mucTheoMa(env.DB, params.id ?? "");
    if (!muc) return MUC_KHONG_CO();
    const quyen = quyenXoaCauHinhHoaHong(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "hoa_hong"));
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await mucTrongThungRac(env.DB, muc.id)) return DA_XOA();
    if (!mucDaNgungHoacHuy({ validFrom: muc.valid_from_date, validTo: muc.valid_to_date, daHuy: muc.voided_at !== null }, vnToday(new Date()))) return MUC_CON_AP();
    const vuong = await ctx.vuongXoaCauHinh("muc", muc.id);
    if (vuong === null) return CHUA_KIEM_DUOC();
    if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
    const cauGac = await ctx.cauGacXoaCauHinh("muc", muc.id);
    if (cauGac === null) return CHUA_KIEM_DUOC();
    const at = new Date().toISOString();
    try {
      await env.DB.batch([
        ...cauGac,
        cauChenThungRacMuc(env.DB, { id: muc.id, at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_commission_rule_trashed", at, targetType: "ledger", targetId: muc.id, detail: lyDoXoaDeLuu(lyDoCua(raw)) }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacMuc(e) || laLoiDaXoa(e)) return DA_XOA();
      if (laLoiChuaTat(e)) return MUC_CON_AP(); // ngày cuối vừa được kéo dài / qua nửa đêm giữa lúc kiểm và lúc ghi (trigger ruling 11)
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaCauHinh("muc", muc.id)) ?? [], ma)), 409);
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC mức (Đ6): chỉ Toàn quyền, bắt buộc lý do; dòng mức không đổi byte nào (vẫn đã ngừng / đã huỷ — không áp cho ngày mới).
  route("POST", "/api/pricing/hoa-hong/:id/khoi-phuc", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    if (!PARTY_RE.test(id)) return MUC_KHONG_CO();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (!(await mucTheoMa(env.DB, id))) return MUC_KHONG_CO();
    if (!(await mucTrongThungRac(env.DB, id))) return MUC_KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacMuc(env.DB, { id, at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: "prc_commission_rule_restored", at, targetType: "ledger", targetId: id, detail: lyDo }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return MUC_KHONG_O_THUNG_RAC();
    return json({ ok: true });
  }),
];
