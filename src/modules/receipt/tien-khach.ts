// Số của KHÁCH ở nhiều đơn theo luật sổ mới (ADR-0284 Đ6 mục 4; lát L4a): receipt GHÉP — orders cấp K, X và dòng dịch vụ hiện hành, billing cấp số đã trả — rồi đưa vào MỘT hàm thuần
// `ghepTienKhach` (rules.ts). Module không bảng: chỉ gọi hàm công bố. Số câu đọc không phụ thuộc số đơn. KHÔNG tự kiểm quyền, KHÔNG lọc Thùng rác: nơi gọi làm.
import { tienKhachTraNhieuDon } from "../billing";
import { giaDaiLyNhieuDon, haiSoKhachNhieuDon, type HaiSoCuaDon } from "../orders";
import { chiaPhanBienNhan, ghepTienKhach, nhaCungCapTheoChup, type TienKhachCuaDon } from "./rules";

/** Chỉ đơn mang dấu luật sổ mới, đã rời nháp. `don` = các đơn đã đọc sẵn hai số (route nhiều đơn cần chúng để xét quyền trước). */
export async function tienKhachNhieuDon(db: D1Database, don: ReadonlyMap<string, HaiSoCuaDon>): Promise<Map<string, TienKhachCuaDon & { daChot: boolean; daXong: boolean }>> {
  if (don.size === 0) return new Map();
  const ids = [...don.keys()];
  const [tra, gia] = await Promise.all([tienKhachTraNhieuDon(db, ids), giaDaiLyNhieuDon(db, ids.filter((id) => !don.get(id)!.daHuy))]);
  const out = new Map<string, TienKhachCuaDon & { daChot: boolean; daXong: boolean }>();
  for (const [id, d] of don) {
    const t = tra.get(id);
    const g = gia.get(id);
    if (!t || (!g && !d.daHuy)) continue; // không đọc được ⇒ vắng khoá, không đoán số
    const chup = g?.banChup ?? [];
    // Phí đưa đón không vào phần khách trả: đơn dấu sổ mới luôn mang dấu «phí bên đặt trả» (trigger 0242). Giảm giá đã lưu: hàm chia tự kẹp theo tiền dịch vụ như giảm giá hiệu lực.
    const phan = d.daHuy ? [] : chiaPhanBienNhan(
      { status: "confirmed", giamGiaHieuLuc: d.giamGia, phiDuaDon: null, services: g!.dong.map((s) => ({ id: s.serviceId, name: s.name, items: [{ lineTotal: s.thanhTien }] })) },
      "", { chup, ten: new Map(), congTyChuId: null }, { daTra: t.daTra.tong + d.k, theoThuCho: t.theoThuCho, giamTru: t.giamTru },
    );
    out.set(id, { ...ghepTienKhach({ k: d.k, x: d.x, daHuy: d.daHuy, tra: t, phan, nhaCungCap: nhaCungCapTheoChup(chup) }), daChot: d.daChot, daXong: d.daXong });
  }
  return out;
}
export const tienKhachCuaDon = async (db: D1Database, orderId: string): Promise<{ laLuatMoi: false } | { laLuatMoi: true; so: (TienKhachCuaDon & { daChot: boolean; daXong: boolean }) | null }> => {
  const don = await haiSoKhachNhieuDon(db, [orderId]);
  return don.size === 0 ? { laLuatMoi: false } : { laLuatMoi: true, so: (await tienKhachNhieuDon(db, don)).get(orderId) ?? null };
};
/** Số còn cần thu của khách ở MỘT đơn (ADR-0284 Đ6 mục 1) cho màn quét vé — gốc lắp ráp tiêm. null = đơn luật cũ, đã huỷ, hoặc không đọc được. KHÔNG tự kiểm quyền. */
export const soCanThuKhach = async (db: D1Database, orderId: string): Promise<number | null> => {
  const r = await tienKhachCuaDon(db, orderId);
  return r.laLuatMoi ? (r.so?.canThu?.canThu ?? null) : null;
};
