// Luật THUẦN của «Chọn nhanh» nơi đưa đón và «nhóm tắt đưa đón» ở form Tạo đơn (ADR-0118 Đ4, Đ5). Không I/O; import kèm đuôi .ts.
// Test: chon-nhanh.test.ts. Chỉ để HIỂN THỊ / điền ô: cổng thật nằm ở máy chủ (409 `transfer_disabled`).
// - `diemChonNhanh`: điểm ĐANG DÙNG có số chọn nhanh, xếp theo số rồi theo tên (số trùng được phép).
// - `oChonNhanhCuaChang`: nút chọn nhanh điền ô nào — chiều đi → «Nơi trả», chiều về → «Nơi đón» (đầu kia của chặng thường là khách sạn / địa chỉ khách).
// - `apChonNhanh`: điền điểm vào ô đó bằng đúng `suaChang` (giữ luật chiều về đi theo chiều đi); không đụng ô kia.
// - `boChangKhiTatDuaDon`: nhóm tắt đưa đón → bỏ MỌI chặng của dịch vụ (kèm số chặng bỏ để báo người lập).
// - `chonDonTheoNhom`: nhóm tắt đưa đón → lựa chọn đón của dịch vụ là «Không đón» (Ruling R-M: khối Đưa đón bị ẩn nên không có nút Đón / Không đón để bấm).
import { suaChang, type ChangNhap } from "./chang-form.ts";
import type { LuaChonDon } from "./khung-gio-don.ts";

export interface DiemCoChonNhanh {
  id: string;
  name: string;
  active: boolean;
  quickPickOrder: number | null;
  /** ADR-0253 Đ2.6: mã điểm đến của địa điểm (chỉ để xếp trước; không ẩn địa điểm khác). */
  diemDen?: string;
}
export interface DiemNhanh {
  id: string;
  ten: string;
  thuTu: number;
}

const soTen = (a: string, b: string): number => a.localeCompare(b, "vi");

/** `uuTien` (ADR-0253 Đ2.6): mã điểm đến của đơn — điểm cùng điểm đến lên trước, điểm khác VẪN có; vắng / rỗng ⇒ thứ tự cũ. */
export function diemChonNhanh(ds: readonly DiemCoChonNhanh[], uuTien = ""): DiemNhanh[] {
  const xep = ds
    .filter((d) => d.active && d.quickPickOrder !== null)
    .map((d) => ({ id: d.id, ten: d.name, thuTu: d.quickPickOrder as number, diemDen: d.diemDen }))
    .sort((a, b) => a.thuTu - b.thuTu || soTen(a.ten, b.ten) || (a.id < b.id ? -1 : 1));
  return uuTienDiemDen(xep, uuTien).map(({ id, ten, thuTu }) => ({ id, ten, thuTu }));
}

/** Xếp phần tử cùng điểm đến `ma` lên trước, giữ thứ tự trong mỗi phần, không bỏ phần tử nào (gợi ý nơi đón, nơi trả — ADR-0253 Đ2.6). `ma` rỗng ⇒ bản sao y nguyên. */
export function uuTienDiemDen<T extends { diemDen?: string }>(ds: readonly T[], ma: string): T[] {
  return ma ? [...ds.filter((d) => d.diemDen === ma), ...ds.filter((d) => d.diemDen !== ma)] : [...ds];
}

/** Ô «Chọn nhanh» của màn Địa điểm: trống → `null` (bỏ chọn nhanh); số nguyên 1–99 → số; còn lại → câu lỗi tiếng Việt. Cùng khoảng với máy chủ (`validateLocationUpdate`) và CSDL (CHECK). */
export function docChonNhanh(chu: string): { ok: true; value: number | null } | { ok: false; message: string } {
  const t = chu.trim();
  if (t === "") return { ok: true, value: null };
  const n = /^\d{1,3}$/.test(t) ? Number(t) : NaN;
  if (Number.isInteger(n) && n >= 1 && n <= 99) return { ok: true, value: n };
  return { ok: false, message: "Thứ tự chọn nhanh phải là số nguyên từ 1 đến 99, hoặc để trống nếu không chọn nhanh." };
}

/** Ô mà nút chọn nhanh của chặng điền vào. */
export function oChonNhanhCuaChang(l: Pick<ChangNhap, "direction">): "tra" | "don" {
  return l.direction === "OUT" ? "tra" : "don";
}

/** Điền điểm chọn nhanh vào ô tương ứng của chặng thứ `i` (trả mảng MỚI). Chặng không tồn tại → bản sao nguyên. */
export function apChonNhanh(legs: readonly ChangNhap[], i: number, diemId: string): ChangNhap[] {
  const l = legs[i];
  if (!l) return legs.map((x) => ({ ...x }));
  return suaChang(legs, i, oChonNhanhCuaChang(l) === "tra" ? { tra: diemId } : { don: diemId });
}

/** Dịch vụ thuộc nhóm tắt đưa đón (`choPhep = false`) thì không có chặng nào; còn lại giữ nguyên. */
export function boChangKhiTatDuaDon(legs: readonly ChangNhap[], choPhep: boolean): { legs: ChangNhap[]; soBo: number } {
  if (choPhep || legs.length === 0) return { legs: [...legs], soBo: 0 };
  return { legs: [], soBo: legs.length };
}

/** Câu báo ngắn khi form tự bỏ chặng của dịch vụ nhóm tắt đưa đón. */
export function cauBoChangNhomTat(tenDichVu: string, soBo: number): string {
  return `${tenDichVu} thuộc nhóm không có đưa đón — đã bỏ ${soBo} lượt đưa đón khỏi dịch vụ này.`;
}

/**
 * Ruling R-M (28/10, ghép ADR-0118 với ADR-0134): dịch vụ thuộc nhóm tắt đưa đón (`choPhep = false`) có khối Đưa đón bị ẩn — không có nút Đón / Không đón để
 * bấm, mà mọi cửa xác nhận đòi lựa chọn (409 `pickup_choice_required`) ⇒ form ghi «Không đón». Ngoại lệ hẹp của ADR-0134 Đ7 («không mặc định Không đón»): chỉ
 * khi nhóm tắt. Nhóm bật → giữ đúng lựa chọn đang có (kể cả chưa chọn). Chỉ là giá trị form gửi lên; máy chủ vẫn kiểm như cũ.
 */
export function chonDonTheoNhom(choPhep: boolean, dangCo: LuaChonDon | null): LuaChonDon | null {
  return choPhep ? dangCo : "KHONG_DON";
}
