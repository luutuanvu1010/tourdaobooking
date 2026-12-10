// Chỗ mở, đóng đăng ký của Toàn quyền (ADR-0206 Đ9 «Toàn quyền có thêm chỗ mở, đóng đăng ký»; đợt 1 Task 12 vòng sửa 1, I-3). Cổng `accounts`; ô `registration.policy.write`
// (chỉ Toàn quyền) hỏi ở THÂN route trong index.ts. Lệnh đổi = MỘT lô: chèn một dòng dk_policy mới (chép dòng hiện hành, chỉ đổi công tắc và loại mở — mọi con số giữ nguyên) → nhật ký
// `changes() > 0`. Không bao giờ sửa dòng cũ (bảng chỉ thêm, trigger 0170). Nhật ký không chứa dữ liệu cá nhân.
import { error, json, readJson } from "../../shared/http.ts";
import type { Ctx } from "../../shared/router.ts";
import { auditStatement } from "../audit";
import { loaiCoThe, type LoaiCoThe } from "./vai.ts";
import { chinhSachHienHanh, chinhSachRiengTuHienHanh, datOTepMoiVaiStatement, doiChinhSachStatement, dongOTepHieuLuc, type ChinhSachDangKyRow } from "./repository.ts";
import { NHAN_O_BAT_BUOC, O_CHON_BAT_BUOC, TEP_CHON_BAT_BUOC, docOBatBuoc } from "../../shared/dang-ky-truong.ts";
import { nhanOTep, phanCuaO, type DongOTep } from "../../shared/dang-ky-o-tep.ts";
import { banNoiDung, type BanNoiDungDto } from "./noi-dung-route.ts";

export const CAM_CHINH_SACH = () => error(403, "forbidden", "Chỉ Quản trị hệ thống đổi được chính sách đăng ký.");
const DA_DOI = () => error(409, "stale", "Chính sách đăng ký vừa được người khác đổi. Hãy tải lại rồi làm lại.");
const CHUA_RIENG_TU = () => error(409, "no_privacy_policy", "Chưa có chính sách riêng tư đang hiệu lực nên chưa mở được đăng ký. Hãy đăng chính sách riêng tư trước.");

const dsLoai = (s: string): string[] => s.split(",").map((x) => x.trim()).filter(Boolean);

/** Dòng «mọi vai» đang hiệu lực của một ô ảnh Quản trị hệ thống chọn (ADR-0255 Đ3). */
const dongMoiVai = (dong: readonly DongOTep[], o: string): DongOTep | undefined => dong.find((d) => d.vai === "" && d.o === o && d.phan === phanCuaO(o));

function dto(cs: ChinhSachDangKyRow | null, coRiengTu: boolean, coThe: readonly LoaiCoThe[], oTep: readonly DongOTep[], noiDung: BanNoiDungDto | null) {
  return {
    id: cs?.id ?? null,
    nhanDangKy: cs?.registration_open === 1,
    loaiMo: cs ? dsLoai(cs.open_role_codes) : [],
    loaiCoThe: coThe.map((v) => ({ ma: v.ma, ten: v.ten, laLoaiDoiTac: v.laLoaiDoiTac, lyDoChuaMo: v.lyDoChuaMo })),
    coChinhSachRiengTu: coRiengTu,
    tuLuc: cs?.valid_from_at ?? null,
    /** ADR-0255: ô Quản trị hệ thống đã đặt «Bắt buộc» (mã thuộc O_CHON_BAT_BUOC) và ô ảnh đang bắt buộc (dòng «mọi vai»). */
    oBatBuoc: docOBatBuoc(cs?.form_required_fields),
    tepBatBuoc: TEP_CHON_BAT_BUOC.filter((o) => dongMoiVai(oTep, o)?.cach === "BAT_BUOC"),
    /** ADR-0257 Đ7: công tắc «Mở tài khoản ngay» (gieo tắt). */
    moTaiKhoanNgay: cs?.auto_open === 1,
    /** ADR-0262: bản «Nội dung trang giới thiệu» đang hiệu lực (mã bản cho khoá «có người vừa sửa»); lưu qua POST /api/dang-ky/noi-dung-gioi-thieu. */
    noiDungGioiThieu: noiDung,
  };
}

/**
 * Thân lệnh đổi: `{ nhanDangKy: boolean, loaiMo: string[], dangHieuLuc: string }` — ba khoá bắt buộc; ba khoá tuỳ chọn `oBatBuoc`, `tepBatBuoc` (ADR-0255) và `moTaiKhoanNgay`
 * (boolean, ADR-0257 Đ7) — vắng thì chép dòng cũ. Mỗi loại mở phải nằm trong danh sách vai đăng ký được lúc này (`parties`, ADR-0212 Đ1)
 * VÀ «mở được» theo bảng Đ2 (loại chưa đủ điều kiện ⇒ câu nói thiếu gì); mở thì ít nhất một loại.
 */
export function kiemThanChinhSach(raw: Record<string, unknown> | null, coThe: readonly LoaiCoThe[]):
  { ok: true; mo: boolean; loai: string[]; dangHieuLuc: string; oBatBuoc: string[] | null; tepBatBuoc: string[] | null; moNgay: boolean | null } | { ok: false; message: string } {
  if (!raw || Object.keys(raw).some((k) => !["nhanDangKy", "loaiMo", "dangHieuLuc", "oBatBuoc", "tepBatBuoc", "moTaiKhoanNgay"].includes(k))) return { ok: false, message: "Yêu cầu không hợp lệ." };
  if (raw.moTaiKhoanNgay !== undefined && typeof raw.moTaiKhoanNgay !== "boolean") return { ok: false, message: "Yêu cầu không hợp lệ." };
  // ADR-0255: hai khoá tuỳ chọn (trang cũ không gửi ⇒ giữ nguyên); có gửi thì mọi mã phải là ô chọn được.
  const dsMa = (v: unknown, cho: readonly string[]): string[] | null | false =>
    v === undefined ? null : Array.isArray(v) && v.every((x) => typeof x === "string" && cho.includes(x)) ? cho.filter((x) => (v as unknown[]).includes(x)) : false;
  let oBatBuoc = dsMa(raw.oBatBuoc, O_CHON_BAT_BUOC);
  const tepBatBuoc = dsMa(raw.tepBatBuoc, TEP_CHON_BAT_BUOC);
  if (oBatBuoc === false || tepBatBuoc === false) return { ok: false, message: "Danh sách ô bắt buộc có ô không chọn được." };
  // ADR-0256: ảnh giấy chứng nhận bắt buộc thì số giấy chứng nhận cũng bắt buộc (ảnh chỉ nối được vào dòng có số).
  if (oBatBuoc && tepBatBuoc?.includes("GPKD") && !oBatBuoc.includes("toChuc.soGpkd")) { const ds = oBatBuoc; oBatBuoc = O_CHON_BAT_BUOC.filter((k) => k === "toChuc.soGpkd" || ds.includes(k)); }
  if (typeof raw.nhanDangKy !== "boolean" || !Array.isArray(raw.loaiMo) || typeof raw.dangHieuLuc !== "string" || !raw.dangHieuLuc) return { ok: false, message: "Yêu cầu không hợp lệ." };
  const gui = raw.loaiMo as unknown[];
  for (const x of gui) {
    const v = typeof x === "string" ? coThe.find((c) => c.ma === x) : undefined;
    if (!v) return { ok: false, message: "Chỉ mở được cho các vai người dùng đang có trong danh sách đăng ký được." };
    if (v.lyDoChuaMo) return { ok: false, message: v.lyDoChuaMo };
  }
  const loai = coThe.map((c) => c.ma).filter((x) => gui.includes(x)); // thứ tự chuẩn của danh sách, bỏ trùng
  if (raw.nhanDangKy && loai.length === 0) return { ok: false, message: "Chọn ít nhất một vai người dùng trước khi mở đăng ký." };
  return { ok: true, mo: raw.nhanDangKy, loai, dangHieuLuc: raw.dangHieuLuc, oBatBuoc, tepBatBuoc, moNgay: raw.moTaiKhoanNgay === undefined ? null : raw.moTaiKhoanNgay };
}

// ---- GET /api/dang-ky/chinh-sach ----
export async function xemChinhSach({ env }: Ctx<"accounts">): Promise<Response> {
  const at = new Date().toISOString();
  const [cs, rt, coThe, oTep, nd] = await Promise.all([chinhSachHienHanh(env.DB, at), chinhSachRiengTuHienHanh(env.DB), loaiCoThe(env.DB), dongOTepHieuLuc(env.DB, at), banNoiDung(env.DB, at)]);
  return json(dto(cs, rt !== null, coThe, oTep, nd));
}

// ---- POST /api/dang-ky/chinh-sach ----
export async function doiChinhSach(
  { request, env, staff }: Ctx<"accounts">,
  /** ADR-0238 Phần 3 (Task 3, ruling 1): cổng vai trò đã xoá do THÂN route truyền vào (`ctx.chanGhiCauHinhDaXoa("loai_doi_tac", …)`) — 410 TRƯỚC kiểm danh sách và lô. */
  chanLoaiXoa: (...ma: (string | null | undefined)[]) => Promise<Response | null>,
): Promise<Response> {
  const raw = await readJson(request);
  const loaiGui = raw && typeof raw === "object" && Array.isArray((raw as Record<string, unknown>).loaiMo) ? ((raw as Record<string, unknown>).loaiMo as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const xoa = await chanLoaiXoa(...loaiGui);
  if (xoa) return xoa;
  const k = kiemThanChinhSach(raw, await loaiCoThe(env.DB));
  if (!k.ok) return error(400, "invalid_input", k.message);
  const at = new Date().toISOString();
  const [cs, rt, oTep] = await Promise.all([chinhSachHienHanh(env.DB, at), chinhSachRiengTuHienHanh(env.DB), dongOTepHieuLuc(env.DB, at)]);
  if (!cs || cs.id !== k.dangHieuLuc) return DA_DOI();
  if (k.mo && !rt) return CHUA_RIENG_TU();
  const id = crypto.randomUUID();
  // ADR-0255: ô ảnh chỉ chèn dòng mới khi đổi cách (bắt buộc ↔ không); chèn SAU nhật ký vì điều kiện `changes() > 0` của nhật ký đọc câu liền trước (dòng chính sách).
  const tepDoi = k.tepBatBuoc === null ? [] : TEP_CHON_BAT_BUOC.flatMap((o) => {
    const cu = dongMoiVai(oTep, o);
    const batBuoc = k.tepBatBuoc!.includes(o);
    return cu && (cu.cach === "BAT_BUOC") === batBuoc ? [] : [{ o, batBuoc, thuTu: cu?.thuTu ?? 0 }];
  });
  const oDs = k.oBatBuoc ?? docOBatBuoc(cs.form_required_fields);
  const tepDs = k.tepBatBuoc ?? TEP_CHON_BAT_BUOC.filter((o) => dongMoiVai(oTep, o)?.cach === "BAT_BUOC");
  const moNgay = k.moNgay ?? cs.auto_open === 1;
  const chiTiet = `Nhận đăng ký mới: ${k.mo ? "Bật" : "Tắt"} · loại mở: ${k.loai.join(", ") || "không"} · ô bắt buộc chọn: ${[...oDs.map((x) => NHAN_O_BAT_BUOC[x] ?? x), ...tepDs.map(nhanOTep)].join(", ") || "không"} · Mở tài khoản ngay: ${moNgay ? "Bật" : "Tắt"}`;
  let kq: D1Result[];
  try {
    kq = await env.DB.batch([
      doiChinhSachStatement(env.DB, { id, mo: k.mo, loaiMo: k.loai.join(","), dangHieuLuc: k.dangHieuLuc, at, by: staff.id, oBatBuoc: k.oBatBuoc === null ? null : k.oBatBuoc.join(","), moNgay: k.moNgay }),
      auditStatement(env.DB, { staffId: staff.id, action: "registration_policy_set", at, targetType: "system", targetId: "dang-ky", detail: chiTiet }, "changes() > 0"),
      ...tepDoi.map((t) => datOTepMoiVaiStatement(env.DB, { phan: phanCuaO(t.o)!, o: t.o, batBuoc: t.batBuoc, thuTu: t.thuTu, at, by: staff.id, chinhSachId: id })),
    ]);
  } catch (e) {
    if (/UNIQUE constraint failed: dk_policy/.test(e instanceof Error ? e.message : "")) return DA_DOI();
    throw e;
  }
  if ((kq[0]?.meta.changes ?? 0) === 0) {
    if (k.mo && !(await chinhSachRiengTuHienHanh(env.DB))) return CHUA_RIENG_TU();
    return DA_DOI();
  }
  const sau = new Date().toISOString();
  const [moi, rt2, coThe2, oTep2, nd2] = await Promise.all([chinhSachHienHanh(env.DB, sau), chinhSachRiengTuHienHanh(env.DB), loaiCoThe(env.DB), dongOTepHieuLuc(env.DB, sau), banNoiDung(env.DB, sau)]);
  return json(dto(moi, rt2 !== null, coThe2, oTep2, nd2));
}
