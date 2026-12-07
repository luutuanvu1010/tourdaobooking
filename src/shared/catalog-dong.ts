// Luật thuần của dòng ở màn Dịch vụ & giá (kế hoạch 2026-12-05 lô 2 — DV-3, DV-6, DV-7, DV-8; bản khảo sát dichVuGia.md): huy hiệu chính của dòng dịch vụ, dòng phụ
// «mã · đơn vị · giá có nhãn đủ · nhóm», chữ tóm tắt của dòng nhóm. ADR-0242: Nền tảng là nguồn duy nhất — không còn «Không còn trong Sheet», «Sheet đã đổi giá», «Đang ghi đè giá». Chỉ web/catalog.ts nhập tệp này (giữ ngoài gói trang Đơn hàng);
// giao diện chỉ vẽ. Định dạng tiền nhận từ nơi gọi (`vnd` của web/format.ts) — tệp thuần không giữ bản định dạng thứ hai.
import { PAX_LABEL, PAX_ORDER, type PaxCode } from "./order-lines.ts";

type Gia = Readonly<Record<PaxCode, number | null>>;

/** Trạng thái của một dịch vụ có huy hiệu: đã ngừng bán, đơn vị chưa hỗ trợ, ngừng bán theo ngày, đang bán. */
export type TrangThaiDichVu = "da-ngung" | "don-vi" | "ngung-ngay" | "dang-ban";

/**
 * DV-7: mọi trạng thái đang đúng của dịch vụ, xếp theo thứ tự ưu tiên — phần tử đầu là huy hiệu chính của dòng, phần còn lại hiện ở phần mở rộng (không trạng thái
 * nào bị mất khi nhiều trạng thái chồng nhau). «Đang bán» chỉ khi không có trạng thái nào khác.
 */
export function trangThaiDichVu(o: { hidden: boolean; supported: boolean; ngungTheoNgay: boolean }): TrangThaiDichVu[] {
  const ds: TrangThaiDichVu[] = [];
  if (o.hidden) ds.push("da-ngung");
  if (!o.supported) ds.push("don-vi");
  if (o.ngungTheoNgay) ds.push("ngung-ngay");
  return ds.length > 0 ? ds : ["dang-ban"];
}

/**
 * DV-6: dòng phụ của dòng dịch vụ — «MÃ · đơn vị · Người lớn 450.000 ₫ · Trẻ em 320.000 ₫ · Nhóm: X». Giá chỉ hiện khi đơn vị được hỗ trợ (như dòng giá cũ), đủ bốn loại
 * khách theo thứ tự khi có giá; không có giá nào thì «—». `donVi` / `nhom` là `null` khi phần đó ẩn (Toàn quyền ẩn cột — ADR-0194; đang xem một nhóm thì không lặp tên nhóm).
 */
/** Một mẩu «nhãn số ₫» không bao giờ xuống dòng giữa chừng: mọi dấu cách trong mẩu là dấu cách không ngắt (U+00A0) — dòng chỉ xuống ở « · » giữa các mẩu
 *  (người chấm giao diện 05/12: ở 390 «₫» rớt xuống đầu dòng sau, tách khỏi số). */
const mauGia = (nhan: string, gia: string): string => `${nhan} ${gia}`.replace(/ /g, " ");

export function dongPhuDichVu(o: { ma: string; donVi: string | null; nhom: string | null; supported: boolean; prices: Gia }, vnd: (n: number) => string): string {
  const gia = PAX_ORDER.flatMap((c) => {
    const p = o.prices[c];
    return o.supported && p !== null ? [mauGia(PAX_LABEL[c], vnd(p))] : [];
  });
  return [o.ma, o.donVi, ...(gia.length > 0 ? gia : ["—"]), o.nhom === null ? null : `Nhóm: ${o.nhom}`].filter((x): x is string => x !== null).join(" · ");
}

/**
 * DV-3: chữ phụ của dòng nhóm, tóm các công tắc của nhóm thành chữ: «N dịch vụ · Có đưa đón | Không đưa đón · Cần kiểm vé · Có vé · ‹nguồn vé›». «Cần kiểm vé», «Có vé»
 * chỉ hiện khi bật; `ve` là `null` khi người xem không đọc được ô vé (không có quyền) — khi đó bỏ cả phần vé.
 */
export function tomTatNhom(o: { soDichVu: number; duaDon: boolean; canKiem: boolean; ve: { coVe: boolean; nguon: string } | null }): string {
  return [`${o.soDichVu} dịch vụ`, o.duaDon ? "Có đưa đón" : "Không đưa đón", o.canKiem ? "Cần kiểm vé" : null, o.ve?.coVe ? "Có vé" : null, o.ve?.nguon ?? null]
    .filter((x): x is string => x !== null)
    .join(" · ");
}
