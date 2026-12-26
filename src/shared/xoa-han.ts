// «XOÁ HẲN» ĐƠN (ADR-0288): luật thuần dùng chung máy chủ ↔ giao diện — giới hạn, thân lệnh, chữ, chia lượt. Không I/O. Import kèm đuôi .ts.
import { kiemLyDoXoa } from "./thung-rac.ts";

/** Trần đơn của MỘT lệnh: mỗi đơn là một lô khoảng 60 câu, D1 giới hạn số câu mỗi lần gọi Worker. Giao diện chia lượt theo trần này. */
export const TOI_DA_XOA_HAN = 5;
/** Trần đơn chọn một lần ở giao diện (chia thành nhiều lệnh). */
export const TOI_DA_CHON_XOA_HAN = 50;

export const CAU_XOA_HAN = {
  khong_co_quyen: "Chỉ Quản trị hệ thống hoặc Quản trị xoá hẳn được đơn.",
  chon_don: `Chọn từ 1 đến ${TOI_DA_XOA_HAN} đơn mỗi lệnh.`,
  pin: "Nhập mã PIN của bạn (6 số) để xác nhận.",
  pin_sai: "Mã PIN không đúng. Chưa xoá đơn nào.",
  chung_tu: "Có đơn đã có tiền: hãy xác nhận về chứng từ trước khi xoá hẳn.",
  khong_o_da_xoa: "Đơn không còn trong dữ liệu đã xoá (vừa được khôi phục hoặc đã xoá hẳn).",
  chua_kiem: "Chưa kiểm được dữ liệu của đơn. Đơn chưa bị xoá, thử lại sau ít phút.",
  vua_doi: "Dữ liệu của đơn vừa thay đổi. Đơn chưa bị xoá, tải lại rồi thử lại.",
} as const;
export const cauDinhTien = (maDon: readonly string[]): string => `Đơn này có tiền chuyển qua lại với đơn ${maDon.join(", ")}. Hãy chọn xoá hẳn cùng lúc; đơn kia chưa ở dữ liệu đã xoá thì phải «Xoá» trước.`;

export interface LenhXoaHan { ids: string[]; lyDo: string; pin: string; xacNhanChungTu: boolean }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Danh sách mã đơn hợp lệ (không trùng, trong trần) hoặc null. */
export function docIdsXoaHan(raw: unknown): string[] | null {
  const ids = (raw as { ids?: unknown } | null)?.ids;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > TOI_DA_XOA_HAN) return null;
  if (!ids.every((x): x is string => typeof x === "string" && UUID.test(x)) || new Set(ids).size !== ids.length) return null;
  return ids;
}
export function docLenhXoaHan(raw: unknown): { ok: true; lenh: LenhXoaHan } | { ok: false; ma: "invalid_input" | "ly_do"; cau: string } {
  const ids = docIdsXoaHan(raw);
  if (!ids) return { ok: false, ma: "invalid_input", cau: CAU_XOA_HAN.chon_don };
  const b = raw as { lyDo?: unknown; pin?: unknown; xacNhanChungTu?: unknown };
  const loi = kiemLyDoXoa(b.lyDo);
  if (loi) return { ok: false, ma: "ly_do", cau: loi };
  if (typeof b.pin !== "string" || !/^\d{6}$/.test(b.pin)) return { ok: false, ma: "invalid_input", cau: CAU_XOA_HAN.pin };
  return { ok: true, lenh: { ids, lyDo: String(b.lyDo).trim(), pin: b.pin, xacNhanChungTu: b.xacNhanChungTu === true } };
}

/** Gom các đơn dính tiền với nhau thành từng nhóm (mỗi nhóm một lô). Chỉ xét liên kết giữa các đơn có trong `ids`; giữ thứ tự chọn. */
export function gomNhomDinh(ids: readonly string[], dinh: ReadonlyMap<string, readonly string[]>): string[][] {
  const con = new Set(ids);
  const nhom: string[][] = [];
  for (const goc of ids) {
    if (!con.delete(goc)) continue;
    const n = [goc];
    for (let i = 0; i < n.length; i++)
      for (const x of ids) if (con.has(x) && ((dinh.get(n[i]!) ?? []).includes(x) || (dinh.get(x) ?? []).includes(n[i]!))) { con.delete(x); n.push(x); }
    nhom.push(n);
  }
  return nhom;
}
/** Chia lượt: không tách một nhóm dính tiền. Nhóm lớn hơn trần đứng riêng một lượt (máy chủ từ chối, người bấm thấy lý do). */
export function chiaLuotXoaHan(nhom: readonly (readonly string[])[]): string[][] {
  const luot: string[][] = [];
  for (const n of nhom) {
    const cuoi = luot.at(-1);
    if (cuoi && cuoi.length + n.length <= TOI_DA_XOA_HAN) cuoi.push(...n);
    else luot.push([...n]);
  }
  return luot;
}
