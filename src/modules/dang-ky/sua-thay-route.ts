// VĂN PHÒNG SỬA THAY BẢN KHAI (ADR-0264 Đ1; migration 0234 — trigger siết dk_submission_sua_thay). Route `POST /api/dang-ky/phieu/:id/sua-thay` (cổng office; ô registration.verify + party.view
// hỏi ở dang-ky/index.ts — chỉ người xác minh, vì sửa là thấy giấy tờ: ADR-0219). Chỉ phiếu CHỜ XÁC MINH. Thân = thân «gửi phiếu» của người đăng ký (cùng tệp ánh xạ, cùng hàm kiểm — không
// đường tắt cho văn phòng) + `phienBan` (bản đang xem) + `lyDo` (bắt buộc). Không sửa: ảnh, tệp, vai trò, email đăng ký, mã vào tổ chức; không thêm / bỏ phần tổ chức.
// Ghi: thêm MỘT bản khai mới (bản cũ giữ nguyên), chứng cứ đồng ý chép từ bản trước; dòng lịch sử SUA_THAY đứng tên nhân viên; nhật ký `registration_edited_by_office`: mã phiếu, số bản,
// TÊN Ô đã đổi, lý do — không giá trị, không số, tên, liên hệ. Kết luận từng mục bấm trên bản cũ không tính cho bản mới (kết luận gắn số bản).
import { kiemPhanToChuc, type PhanToChucMoi } from "../../shared/to-chuc.ts";
import { docOBatBuoc, NHAN_O_BAT_BUOC, NHOM_TO_CHUC, oBatBuoc, truongBatBuocThieu, truongDung } from "../../shared/dang-ky-truong.ts";
import { nhanMucChoNguoiDangKy } from "../../shared/dang-ky-hien-thi.ts";
import { error, json, readJson } from "../../shared/http.ts";
import type { Ctx } from "../../shared/router.ts";
import { kiemLyDoXoa } from "../../shared/thung-rac.ts";
import { vnToday } from "../../shared/vn-date.ts";
import { auditStatement } from "../audit";
import { danhMucGiayToChoDangKy, danhMucGiayToToChucChoDangKy } from "../parties";
import { kiemBanKhai } from "./phieu-route.ts";
import {
  banKhaiToChucDayDu, banKhaiXet, chinhSachHienHanh, phieuXet, soDayDuCuaBanKhai, suaThayChenStatement, suaThayChenToChucStatement, suaThaySuKienStatement, suaThayTienStatement,
  type BanKhaiMoi, type BanKhaiRow, type BanKhaiToChucRow,
} from "./repository.ts";
import { laMaPhieu } from "./xac-minh.ts";

// CHỜ CHỦ CHỌN (bảng tham chiếu; ADR-0264 «Chữ trên màn»).
export const CAU_SUA_THAY = {
  khongThay: "Không tìm thấy phiếu đăng ký.",
  khongChoXacMinh: "Chỉ sửa thay được phiếu đang chờ xác minh.",
  vuaDoi: "Phiếu vừa được sửa hoặc xử lý ở máy khác. Mở lại phiếu để xem bản mới.",
  khongDoi: "Chưa đổi ô nào so với bản khai đang xem.",
  khongThemToChuc: "Phiếu này không có phần tổ chức nên không thêm được.",
  canToChuc: "Phiếu này có phần tổ chức: hãy gửi đủ phần tổ chức.",
} as const;

const laVat = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const trong = (x: unknown): boolean => x === undefined || x === null || (typeof x === "string" && x.trim() === "");

/**
 * «Ô SỐ ĐỂ TRỐNG = GIỮ SỐ CŨ» (giả định của người thi công, ghi ở lần lưu — ADR-0264 Đ1 mục 3: máy không điền sẵn số đã che, sửa số thì gõ lại đủ số). Giao diện không bao giờ nhận số đầy đủ,
 * nên người xác minh không gõ lại số thì máy chủ điền số của bản trước vào thân TRƯỚC khi kiểm — không mất giấy tờ vì một ô trống. Giấy phép thêm của tổ chức không có ô ở màn sửa thay:
 * thân không có trường nào của nhóm đó ⇒ chép nguyên nhóm từ bản trước. Số chỉ đi trong máy chủ, không trả ra ngoài, không vào nhật ký.
 */
export function giuSoCu(
  body: Record<string, unknown>, so: { document_number: string; document_type_code: string | null } | null, tc: BanKhaiToChucRow | null, nhomToChuc: string, hangCu: string | null = null,
): Record<string, unknown> {
  const ra: Record<string, unknown> = { ...body };
  const g = laVat(body.giayTo) ? { ...body.giayTo } : null;
  // Đổi LOẠI giấy tờ thì số cũ không còn đúng: không giữ (người kiểm phần A, Thấp) — thân thiếu số sẽ vấp luật kiểm như người đăng ký.
  const cungLoai = !g || trong(g.typeCode) || g.typeCode === so?.document_type_code;
  if (so && cungLoai && (g === null || trong(g.number))) {
    ra.giayTo = { ...(g ?? {}), typeCode: (g?.typeCode as string | undefined) || so.document_type_code, number: so.document_number };
  }
  // Hạng giấy phép lái xe không có ô ở màn sửa thay: thân không gửi thì giữ hạng của bản trước (không mất lặng lẽ).
  if (hangCu && laVat(ra.giayTo) && trong((ra.giayTo as Record<string, unknown>).classCode) && cungLoai) ra.giayTo = { ...(ra.giayTo as Record<string, unknown>), classCode: hangCu };
  if (tc && laVat(body[nhomToChuc])) {
    const t: Record<string, unknown> = { ...(body[nhomToChuc] as Record<string, unknown>) };
    if (trong(t.maSoThue) && tc.tax_code) t.maSoThue = tc.tax_code;
    if (trong(t.soGpkd) && tc.gpkd_number) t.soGpkd = tc.gpkd_number;
    const coGiayPhep = ["loaiGiayPhep", "soGiayPhep", "ngayCapGiayPhep", "noiCapGiayPhep", "hetHanGiayPhep"].some((k) => !trong(t[k]));
    if (!coGiayPhep && tc.extra_type_code) {
      Object.assign(t, { loaiGiayPhep: tc.extra_type_code, soGiayPhep: tc.extra_number ?? undefined, ngayCapGiayPhep: tc.extra_issued_date ?? undefined, noiCapGiayPhep: tc.extra_issued_place ?? undefined, hetHanGiayPhep: tc.extra_expiry_date ?? undefined });
    }
    ra[nhomToChuc] = t;
  }
  return ra;
}
const nhan = (k: string): string => NHAN_O_BAT_BUOC[k] ?? (k === "nguoiGioiThieu" ? "Người giới thiệu" : k);

/** Tên ô đã đổi giữa bản khai trước và bản mới (so giá trị đã chuẩn hoá / khoá so sánh — không đọc số đầy đủ). Thứ tự cố định. */
export function oDaDoi(cu: BanKhaiRow, moi: BanKhaiMoi, tcCu: BanKhaiToChucRow | null, tcMoi: PhanToChucMoi | null): string[] {
  const doi: string[] = [];
  const khac = (a: unknown, b: unknown) => (a ?? null) !== (b ?? null);
  // Họ tên so theo CẢ CHUỖI ghép: cách tách họ / tên đệm / tên của bản cũ có thể khác hàm tách hôm nay mà người đọc vẫn thấy cùng một tên.
  const hoTen = (...x: (string | null)[]) => x.filter((s) => s && s.trim()).join(" ").normalize("NFC").replace(/\s+/g, " ").trim();
  if (hoTen(cu.family_name, cu.middle_name, cu.given_name) !== hoTen(moi.family, moi.middle, moi.given)) doi.push(nhan("hoTen"));
  if (khac(cu.gender, moi.gender)) doi.push(nhan("gioiTinh"));
  if (khac(cu.birth_date, moi.birthDate)) doi.push(nhan("ngaySinh"));
  if (khac(cu.address_value, moi.address)) doi.push(nhan("diaChi"));
  if (khac(cu.phone_key, moi.phoneKey)) doi.push(nhan("dienThoai"));
  if (khac(cu.document_type_code, moi.documentType) || khac(cu.number_key, moi.numberKey)) doi.push(nhan("giayTo.number"));
  if (khac(cu.issued_date, moi.issuedDate)) doi.push(nhan("giayTo.issuedDate"));
  if (khac(cu.issued_place, moi.issuedPlace)) doi.push(nhan("giayTo.issuedPlace"));
  if (khac(cu.expiry_date, moi.expiryDate)) doi.push(nhan("giayTo.expiryDate"));
  if (khac(cu.license_class_code, moi.licenseClass)) doi.push("Hạng giấy phép lái xe");
  if (khac(cu.referrer_text, moi.referrer)) doi.push(nhan("nguoiGioiThieu"));
  if (tcCu && tcMoi) {
    const cap: [unknown, unknown, string][] = [
      [tcCu.display_name, tcMoi.displayName, "toChuc.tenToChuc"], [tcCu.legal_name, tcMoi.legalName, "toChuc.tenPhapLy"], [tcCu.tax_key, tcMoi.taxKey, "toChuc.maSoThue"],
      [tcCu.address, tcMoi.address, "toChuc.diaChi"], [tcCu.invoice_email, tcMoi.invoiceEmail, "toChuc.emailHoaDon"], [tcCu.phone_key, tcMoi.phoneKey, "toChuc.dienThoai"],
      [tcCu.gpkd_key, tcMoi.gpkdKey, "toChuc.soGpkd"], [tcCu.gpkd_issued_date, tcMoi.gpkdIssuedDate, "toChuc.ngayCapGpkd"], [tcCu.gpkd_issued_place, tcMoi.gpkdIssuedPlace, "toChuc.noiCapGpkd"],
      [tcCu.extra_type_code, tcMoi.extraTypeCode, "toChuc.loaiGiayPhep"], [tcCu.extra_key, tcMoi.extraKey, "toChuc.soGiayPhep"], [tcCu.extra_issued_date, tcMoi.extraIssuedDate, "toChuc.ngayCapGiayPhep"],
      [tcCu.extra_issued_place, tcMoi.extraIssuedPlace, "toChuc.noiCapGiayPhep"], [tcCu.extra_expiry_date, tcMoi.extraExpiryDate, "toChuc.hetHanGiayPhep"],
    ];
    for (const [a, b, k] of cap) if (khac(a, b)) doi.push(nhan(k));
  }
  return doi;
}

/**
 * Thứ tự mã CỐ ĐỊNH (sau ô quyền ở index.ts): 404 phiếu lạ → 409 không Chờ xác minh / sai số bản → 400 lý do → 400 thân lạ / sai luật kiểm ô (cùng hàm của người đăng ký) → 400 thiếu ô bắt buộc
 * → 400 không đổi ô nào → lô. Thua cuộc đua (phiếu vừa đổi) ⇒ 409 `registration_version_changed` (cùng mã các lệnh xác minh dùng — giao diện mở lại phiếu).
 */
export async function suaThay(ctx: Ctx<"office">): Promise<Response> {
  const { env, request, params, staff } = ctx;
  const id = params.id;
  const p = laMaPhieu(id) ? await phieuXet(env.DB, id) : null;
  if (!p) return error(404, "not_found", CAU_SUA_THAY.khongThay);
  if (p.status !== "CHO_XAC_MINH") return error(409, "registration_not_waiting", CAU_SUA_THAY.khongChoXacMinh);
  const raw = await readJson(request);
  if (!laVat(raw)) return error(400, "invalid_input", "Thân lệnh không hợp lệ.");
  if (raw.phienBan !== p.current_version) return error(409, "registration_version_changed", CAU_SUA_THAY.vuaDoi);
  const loiLyDo = kiemLyDoXoa(raw.lyDo);
  if (loiLyDo) return error(400, "ly_do", loiLyDo);
  const lyDo = String(raw.lyDo).trim();
  const { phienBan: _pb, lyDo: _ld, ...than } = raw;
  void _pb; void _ld;
  // Văn phòng không đồng ý chính sách thay người đăng ký, không đổi mã vào tổ chức (thân không được mang hai trường đó).
  if (!truongDung(than) || "chinhSachPhienBan" in than || "maVaoToChuc" in than) return error(400, "invalid_input", "Thân lệnh có trường không sửa thay được.");
  const [cu, tcCu, chinhSach, soCu] = await Promise.all([
    banKhaiXet(env.DB, p.id, p.current_version), banKhaiToChucDayDu(env.DB, p.id, p.current_version), chinhSachHienHanh(env.DB, new Date().toISOString()), soDayDuCuaBanKhai(env.DB, p.id, p.current_version),
  ]);
  if (!cu || !chinhSach) return error(409, "registration_version_changed", CAU_SUA_THAY.vuaDoi);
  const body = giuSoCu(than, soCu, tcCu, NHOM_TO_CHUC, cu.license_class_code);
  const coToChuc = tcCu !== null;
  const coThanToChuc = body[NHOM_TO_CHUC] !== undefined && body[NHOM_TO_CHUC] !== null;
  if (coThanToChuc && !coToChuc) return error(400, "invalid_input", CAU_SUA_THAY.khongThemToChuc);
  if (coToChuc && !laVat(body[NHOM_TO_CHUC])) return error(400, "invalid_input", CAU_SUA_THAY.canToChuc);
  const homNay = vnToday(new Date());
  const k = kiemBanKhai(body, await danhMucGiayToChoDangKy(env.DB, homNay), homNay);
  if (!k.ok) return error(400, "invalid_input", k.message);
  let toChuc: PhanToChucMoi | null = null;
  if (coToChuc) {
    // «Được tổ chức cho phép đăng ký thay» là lời của người đăng ký: lô chép mốc của bản trước, văn phòng không tích thay (đặt true chỉ để qua hàm kiểm chung).
    const t = kiemPhanToChuc({ ...(body[NHOM_TO_CHUC] as Record<string, unknown>), duocUyQuyen: true }, await danhMucGiayToToChucChoDangKy(env.DB), homNay);
    if (!t.ok) return error(400, "invalid_input", t.message);
    toChuc = t.value;
  }
  const dsChon = docOBatBuoc(chinhSach.form_required_fields);
  const thieu = truongBatBuocThieu(coToChuc ? { ...body, [NHOM_TO_CHUC]: { ...(body[NHOM_TO_CHUC] as Record<string, unknown>), duocUyQuyen: true } } : body, dsChon, coToChuc);
  if (oBatBuoc("giayTo.number", dsChon, coToChuc) && thieu.length === 0 && !k.muc.cccdConHan) thieu.push(nhanMucChoNguoiDangKy("CCCD"));
  if (thieu.length > 0) return error(400, "items_missing", `Chưa đủ thông tin: ${thieu.join(", ")}.`);
  const doi = oDaDoi(cu, k.b, tcCu, toChuc);
  if (doi.length === 0) return error(400, "khong_doi", CAU_SUA_THAY.khongDoi);

  const at = new Date().toISOString();
  const submissionId = crypto.randomUUID();
  const iTien = toChuc ? 3 : 2;
  let kq: D1Result[];
  try {
    kq = await env.DB.batch([
      suaThaySuKienStatement(env.DB, { registrationId: p.id, phienBan: p.current_version, staffId: staff.id, at }),
      suaThayChenStatement(env.DB, { id: submissionId, registrationId: p.id, phienBan: p.current_version, at, staffId: staff.id, b: k.b }),
      ...(toChuc ? [suaThayChenToChucStatement(env.DB, { id: crypto.randomUUID(), submissionId, at, staffId: staff.id, t: toChuc })] : []),
      suaThayTienStatement(env.DB, { registrationId: p.id, submissionId, at, staffId: staff.id }),
      auditStatement(env.DB, {
        staffId: staff.id, action: "registration_edited_by_office", at, targetType: "party", targetId: p.id,
        detail: `phiếu ${p.id} · bản ${p.current_version + 1} · đổi: ${doi.join(", ")} · lý do: ${lyDo}`,
      }, "changes() > 0"),
    ]);
  } catch (e) {
    if (/dk_registration_da_xoa/.test(e instanceof Error ? e.message : String(e))) return error(404, "not_found", CAU_SUA_THAY.khongThay); // vừa vào Thùng rác
    throw e;
  }
  if ((kq[iTien]?.meta.changes ?? 0) === 0) return error(409, "registration_version_changed", CAU_SUA_THAY.vuaDoi);
  return json({ ok: true, phienBan: p.current_version + 1, oDaDoi: doi });
}
