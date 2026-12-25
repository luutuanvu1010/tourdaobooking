// ADR-0182 Đ1 mục 1–3: giá đại lý của NHIỀU đơn đã xác nhận trong MỘT lượt đọc — phần «Tổng công nợ» mà `billing` (phần nghiệp vụ «Công nợ đại lý») cần. Số tiền / số khách mỗi dòng là số
// HIỆN HÀNH (dòng điều chỉnh số khách áp bằng CÙNG `effectiveService` của chi tiết đơn); mức là mức ĐÃ CHỤP; mỗi dòng đi qua `tinhDongDoiTac` (MỘT công thức với khối «Phần đối tác» và
// phiếu «Đã giao»). Bài `src/cong-no-dai-ly.test.ts` khoá: kết quả trùng `phanThuongMaiCuaDon` từng đơn + Σ phí đưa đón hiện hành, kể cả đơn đã sửa số khách.
// Phí đưa đón (Đợt C, Task 5; ADR-0203 ĐB3, chủ chọn 14/11 «có, cộng vào số đại lý nợ»; sổ vàng SV-PD-25): `tong` = Σ giá đại lý dịch vụ + Σ dòng phí hiện hành (`phiHieuLuc` — cùng
// hàm của chi tiết đơn). Phí không vào hoa hồng (`dong` chỉ là dòng dịch vụ); số phí tách riêng ở `phiDon`.
// HÀM CÔNG BỐ, KHÔNG tự kiểm quyền — trả số tiền, không tên / SĐT khách.
import { tinhDongDoiTac, type BanChup } from "../../shared/hoa-hong-dong.ts";
import { thanhTienDong, type PaxCode } from "../../shared/order-lines.ts";
import { effectiveService, phiHieuLuc, type SubtotalServiceInput } from "./money-adjustment.ts";
import { getLatestAdjustments } from "./repository";
import { banChupTuDb, chuaCoBanChup, giaDaiLyTinhNo, tongDoiTacTra } from "./thuong-mai.ts";
import { coDaiLyNhieuDon, docGiaDaiLyNhieu } from "./thuong-mai-repo.ts";
import { quyenMoCuaNguoiLap } from "./xac-nhan-repo";
import { tienChoHoaHong } from "./xac-nhan-chung";
import { apCongTacAnKhach } from "../../shared/an-thong-tin-khach";
import type { PermissionHolder } from "../../shared/permissions";

/** Một dòng dịch vụ của phiếu công nợ. `hoaHong` null = thiếu mức (Đ1 mục 3: dòng tính theo giá bán lẻ, `giaDaiLy` = thành tiền). */
export interface DongGiaDaiLy { serviceId: string; name: string; thanhTien: number; hoaHong: number | null; giaDaiLy: number }
/** `laDonDaiLy`: bên đặt là đối tác HOẶC người lập là Đối tác thuần (như `mauBienNhan` trước ADR-0251 sửa đổi 9/12 — nay biên nhận của bên đặt chỉ mang «Khách lẻ» in mẫu nội bộ, còn phiếu công nợ vẫn coi là đơn đại lý). `tong` = Σ `giaDaiLy` + `phiDon`, có thể âm (Đ1 mục 2: không kẹp). `phiDon` = Σ dòng phí
 * đưa đón hiện hành (đã tính lại theo số khách mới nếu có sửa số khách); 0 = đơn không phí. */
export interface GiaDaiLyDon {
  laDonDaiLy: boolean; dong: DongGiaDaiLy[]; phiDon: number; /** Mỗi dòng phí HIỆN HÀNH một phần tử (ADR-0203 ĐB3: phiếu in mỗi chặng một dòng); Σ `tien` = `phiDon`. `donGia` 0 ⇒ «Miễn phí». */ phiDong: DongPhiGiaDaiLy[]; tong: number;
  /**
   * ADR-0280 Đ1 mục 7: bản chụp hoa hồng HIỆN HÀNH của các dòng dịch vụ của đơn (cùng các dòng đã dùng để tính `dong`), rỗng = đơn chưa chụp. `billing` đưa vào CHÍNH luật
   * `benDatHuong` / `theoCongNoDaiLy` của mình để biết đơn có đi luật công nợ không khi tính NHIỀU đơn một lượt (ô tổng Trang chủ) — không viết luật thứ hai ở đây.
   */
  banChup: BanChup[];
}
/** Một dòng phí đưa đón của phiếu công nợ: tên dòng đã lưu (như biên nhận), thành tiền hiện hành (đã tính lại khi sửa số khách), đơn giá đã chụp. */
export interface DongPhiGiaDaiLy { ten: string; tien: number; donGia: number }

/** Phần thuần (test được không cần D1): ghép dòng đã đọc thành giá đại lý từng đơn. Đơn nháp / huỷ / id lạ: không có trong Map. */
export function ghepGiaDaiLy(v: {
  doc: Awaited<ReturnType<typeof docGiaDaiLyNhieu>>;
  dieuChinh: ReadonlyMap<string, { after: readonly { serviceId: string; pax: { adult?: number; child?: number; senior?: number; infant?: number } }[] }>;
  doiTacThuan: ReadonlySet<string>;
}): Map<string, GiaDaiLyDon> {
  const chupTheoDv = new Map<string, BanChup>(v.doc.chup.map((r) => [r.order_service_id, banChupTuDb(r)]));
  const dongTheoDv = new Map<string, Awaited<ReturnType<typeof docGiaDaiLyNhieu>>["dong"]>();
  for (const d of v.doc.dong) if (d.service_id) dongTheoDv.set(d.service_id, [...(dongTheoDv.get(d.service_id) ?? []), d]);
  const out = new Map<string, GiaDaiLyDon>();
  for (const o of v.doc.don) {
    if (o.status !== "confirmed") continue;
    const sau = new Map((v.dieuChinh.get(o.id)?.after ?? []).map((a) => [a.serviceId, a.pax]));
    const dong: DongGiaDaiLy[] = v.doc.dichVu.filter((s) => s.order_id === o.id).map((s) => {
      const items = (dongTheoDv.get(s.id) ?? []).map((i) => ({ paxCode: i.pax_code as PaxCode | null, catalogPrice: i.catalog_price, unitPrice: i.unit_price, lineTotal: i.line_total, quantity: i.quantity, seasonalIncrease: i.seasonal_increase }));
      // ADR-0229 Đ10: số tăng mùa vụ mỗi đơn vị theo loại khách — dòng tính lại theo số khách mới (sửa số khách) giữ đúng số tăng của bản chụp.
      const tangTheoLoai = new Map(items.flatMap((i) => (i.paxCode ? [[i.paxCode, i.seasonalIncrease] as const] : [])));
      const goc = { adult: s.pax_adult, child: s.pax_child, senior: s.pax_senior, infant: s.pax_infant };
      const vao: SubtotalServiceInput = { id: s.id, catalogCode: s.catalog_code, name: s.name, unit: s.unit, items };
      const eff = effectiveService(vao, sau.get(s.id) as Parameters<typeof effectiveService>[1]);
      const hienHanh = eff.recomputed
        ? { unit: s.unit, pax: eff.recomputed.pax, items: eff.recomputed.lines.map((l) => ({ quantity: l.quantity, lineTotal: thanhTienDong(l), seasonalIncrease: tangTheoLoai.get(l.pax) ?? null })) }
        : { unit: s.unit, pax: goc, items };
      const tien = tienChoHoaHong(hienHanh);
      const t = tinhDongDoiTac(chupTheoDv.get(s.id) ?? chuaCoBanChup(s.id), tien);
      return { serviceId: s.id, name: s.name, thanhTien: t.thanhTien, hoaHong: t.hoaHong, giaDaiLy: giaDaiLyTinhNo(t) };
    });
    const phi = phiHieuLuc(
      v.doc.phi.filter((p) => p.order_id === o.id).map((p) => ({ serviceId: p.order_service_id, kind: p.fee_kind, returnPax: p.fee_return_pax, quantity: p.quantity, unitPrice: p.unit_price, lineTotal: p.line_total, ten: p.description })),
      v.dieuChinh.get(o.id)?.after.map((a) => ({ serviceId: a.serviceId, pax: { adult: a.pax.adult ?? 0, child: a.pax.child ?? 0, senior: a.pax.senior ?? 0, infant: a.pax.infant ?? 0 } })) ?? [],
    );
    const phiDon = phi.tong;
    const phiDong = phi.dong.map((d) => ({ ten: d.ten, tien: d.lineTotal, donGia: d.unitPrice }));
    const banChup = v.doc.chup.filter((r) => r.order_id === o.id).map(banChupTuDb);
    // Quyết định A Đ4: `tong` qua CÙNG hai hàm thuần với số đo của cổng hạn mức trả sau (thuong-mai.ts: `doiTacTraTheoBanChup`) — số đem so với hạn mức lúc lưu / xác nhận đúng bằng số này sau xác nhận.
    out.set(o.id, { laDonDaiLy: o.la === 1 || v.doiTacThuan.has(o.staff_id), dong, phiDon, phiDong, tong: tongDoiTacTra(dong.map((d) => d.giaDaiLy), phiDon), banChup });
  }
  return out;
}

/** Giá đại lý của các đơn ĐÃ XÁC NHẬN trong `orderIds` — số câu truy vấn không phụ thuộc số đơn (trừ một câu quyền cho mỗi NGƯỜI LẬP khác nhau). Rỗng → không truy vấn. */
export async function giaDaiLyNhieuDon(db: D1Database, orderIds: readonly string[]): Promise<Map<string, GiaDaiLyDon>> {
  if (orderIds.length === 0) return new Map();
  const [doc, dieuChinh] = await Promise.all([docGiaDaiLyNhieu(db, orderIds), getLatestAdjustments(db, orderIds)]);
  const nguoiLap = [...new Set(doc.don.filter((o) => o.la !== 1).map((o) => o.staff_id))];
  const thuan = await Promise.all(nguoiLap.map(async (id) => [id, await nguoiLapDoiTacThuan(db, id)] as const));
  return ghepGiaDaiLy({ doc, dieuChinh, doiTacThuan: new Set(thuan.filter(([, la]) => la).map(([id]) => id)) });
}

/**
 * Quyết định A Đ4 (sửa tăng; đóng kẽ «sửa số khách làm nợ tăng mà tổng bán lẻ không tăng»): «Tổng công nợ» của MỘT đơn đã xác nhận TRƯỚC và SAU một lần sửa số khách CHƯA ghi —
 * `truoc` = số khách của dòng điều chỉnh gần nhất (null = chưa từng sửa), `sau` = số khách sẽ ghi. Cùng `ghepGiaDaiLy` của Phiếu công nợ trên CÙNG một lượt đọc (bản chụp đã lưu,
 * dòng phí theo khách tính lại), nên hiệu hai số đúng bằng phần nợ sẽ tăng. `null` = đơn không có Phiếu (không phải đơn đại lý, hoặc chưa xác nhận) ⇒ nơi gọi giữ cách đo cũ.
 * HÀM ĐỌC HẸP, không tự kiểm quyền: chỉ gọi từ đường soạn lần sửa số khách (route đã hỏi `can(`); chỉ trả hai số tiền.
 */
export async function tongCongNoTruocSau(db: D1Database, orderId: string, truoc: DieuChinhSoKhach | null, sau: DieuChinhSoKhach): Promise<{ truoc: number; sau: number } | null> {
  const doc = await docGiaDaiLyNhieu(db, [orderId]);
  const nguoiLap = doc.don.find((o) => o.id === orderId && o.la !== 1)?.staff_id;
  const doiTacThuan = new Set(nguoiLap !== undefined && (await nguoiLapDoiTacThuan(db, nguoiLap)) ? [nguoiLap] : []);
  const tinh = (after: DieuChinhSoKhach | null) => ghepGiaDaiLy({ doc, dieuChinh: new Map(after ? [[orderId, { after }]] : []), doiTacThuan }).get(orderId);
  const [a, b] = [tinh(truoc), tinh(sau)];
  return a?.laDonDaiLy && b ? { truoc: a.tong, sau: b.tong } : null;
}
/** Số khách sau một lần sửa, từng dịch vụ — cùng dạng `after` của dòng điều chỉnh mà `ghepGiaDaiLy` nhận. */
export type DieuChinhSoKhach = readonly { serviceId: string; pax: { adult?: number; child?: number; senior?: number; infant?: number } }[];

/**
 * ADR-0226 (Việc 6): tập đơn ĐẠI LÝ trong `orderIds`, MỌI trạng thái (nháp đang chờ, đã xác nhận, đã huỷ) — CÙNG luật `laDonDaiLy` của `ghepGiaDaiLy` (bên đặt là đối tác HOẶC người lập là
 * Đối tác thuần). Để route bỏ số bán lẻ của đơn đối tác khỏi phản hồi cho Kế toán thuần. HÀM CÔNG BỐ, không tự kiểm quyền; chỉ trả id.
 */
export async function donDaiLyTrongTap(db: D1Database, orderIds: readonly string[]): Promise<Set<string>> {
  const don = await coDaiLyNhieuDon(db, orderIds);
  const nguoiLap = [...new Set(don.filter((o) => o.la !== 1).map((o) => o.staff_id))];
  const thuan = new Set((await Promise.all(nguoiLap.map(async (id) => [id, await nguoiLapDoiTacThuan(db, id)] as const))).filter(([, la]) => la).map(([id]) => id));
  return new Set(don.filter((o) => o.la === 1 || thuan.has(o.staff_id)).map((o) => o.id));
}

/**
 * HD-02-DT: người lập đơn HIỆN LÀ Đối tác thuần (giữ quyền Đối tác và không giữ quyền nào ngoài nhóm bên ngoài) — cùng luật `apCongTacAnKhach` của công tắc ẩn khách. Chỉ để CHỌN MẪU IN biên
 * nhận và nhận «đơn đại lý» (mã quyền là điều kiện DỮ LIỆU, không phải điều kiện cho phép); đọc hiện trạng, không chụp lúc lập. Không tự kiểm quyền: chỉ gọi trong thân route SAU `can(`
 * (src/orders-cong-bo.test.ts) hoặc từ `giaDaiLyNhieuDon`.
 */
export async function nguoiLapDoiTacThuan(db: D1Database, staffId: string): Promise<boolean> {
  return apCongTacAnKhach({ permissions: (await quyenMoCuaNguoiLap(db, staffId)) as PermissionHolder["permissions"] });
}
