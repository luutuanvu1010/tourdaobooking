// Luật thuần của danh sách Điểm đến (ADR-0253 Đ1): kiểm thân thêm / sửa, chữ nhật ký trước → sau. Không I/O; import bằng đuôi .ts.
import type { Result } from "./rules.ts";

export const TEN_DIEM_DEN_TOI_DA = 60;
export const DONG_THUONG_HIEU_TOI_DA = 80;
export const KHAU_HIEU_TOI_DA = 160;

export interface DiemDenTao { ten: string; thuTu: number; dongThuongHieu: string; khauHieu: string }
export interface DiemDenSua extends DiemDenTao { dangBat: boolean; expectedUpdatedAt: string }
/** Trạng thái của một điểm đến để viết nhật ký trước → sau. */
export type DiemDenTrangThai = DiemDenTao & { dangBat: boolean };

const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

function chu(v: unknown, nhan: string, toiDa: number): Result<string> {
  if (v === undefined || v === null) return { ok: true, value: "" };
  if (typeof v !== "string") return fail(`${nhan} phải là chữ.`);
  const s = v.trim().replace(/\s+/g, " ");
  if (s.length > toiDa) return fail(`${nhan} tối đa ${toiDa} ký tự.`);
  return { ok: true, value: s };
}

function chung(b: Record<string, unknown>): Result<DiemDenTao> {
  if (typeof b.ten !== "string") return fail("Tên điểm đến là bắt buộc.");
  const ten = b.ten.trim().replace(/\s+/g, " ");
  if (ten.length < 1) return fail("Tên điểm đến là bắt buộc.");
  if (ten.length > TEN_DIEM_DEN_TOI_DA) return fail(`Tên điểm đến tối đa ${TEN_DIEM_DEN_TOI_DA} ký tự.`);
  const thuTu = b.thuTu === undefined ? 0 : b.thuTu;
  if (typeof thuTu !== "number" || !Number.isInteger(thuTu) || thuTu < 0 || thuTu > 9999) return fail("Thứ tự phải là số nguyên từ 0 đến 9999.");
  const dong = chu(b.dongThuongHieu, "Dòng thương hiệu", DONG_THUONG_HIEU_TOI_DA);
  if (!dong.ok) return dong;
  const kh = chu(b.khauHieu, "Khẩu hiệu", KHAU_HIEU_TOI_DA);
  if (!kh.ok) return kh;
  return { ok: true, value: { ten, thuTu, dongThuongHieu: dong.value, khauHieu: kh.value } };
}

const laThan = (body: unknown): body is Record<string, unknown> => typeof body === "object" && body !== null && !Array.isArray(body);

export function kiemThanDiemDenTao(body: unknown): Result<DiemDenTao> {
  if (!laThan(body)) return fail("Dữ liệu không hợp lệ.");
  return chung(body);
}

export function kiemThanDiemDenSua(body: unknown): Result<DiemDenSua> {
  if (!laThan(body)) return fail("Dữ liệu không hợp lệ.");
  if (typeof body.expectedUpdatedAt !== "string" || !body.expectedUpdatedAt) return fail("Thiếu mốc sửa gần nhất của điểm đến — hãy tải lại trang.");
  if (typeof body.dangBat !== "boolean") return fail("Trạng thái bật / tắt không hợp lệ.");
  const c = chung(body);
  return c.ok ? { ok: true, value: { ...c.value, dangBat: body.dangBat, expectedUpdatedAt: body.expectedUpdatedAt } } : c;
}

/** Chữ nhật ký `destination_updated`: từng trường đổi «trước → sau», nối bằng «; ». Không đổi gì ⇒ "". */
export function moTaSuaDiemDen(truoc: DiemDenTrangThai, sau: DiemDenTrangThai): string {
  const doi: string[] = [];
  if (truoc.ten !== sau.ten) doi.push(`tên ${truoc.ten} → ${sau.ten}`);
  if (truoc.thuTu !== sau.thuTu) doi.push(`thứ tự ${truoc.thuTu} → ${sau.thuTu}`);
  if (truoc.dangBat !== sau.dangBat) doi.push(sau.dangBat ? "đang tắt → đang bật" : "đang bật → đang tắt");
  if (truoc.dongThuongHieu !== sau.dongThuongHieu) doi.push(`dòng thương hiệu «${truoc.dongThuongHieu}» → «${sau.dongThuongHieu}»`);
  if (truoc.khauHieu !== sau.khauHieu) doi.push(`khẩu hiệu «${truoc.khauHieu}» → «${sau.khauHieu}»`);
  return doi.join("; ");
}
