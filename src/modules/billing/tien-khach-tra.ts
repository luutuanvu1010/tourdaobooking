// Tiền KHÁCH đã trả phía Tour Đảo của nhiều đơn (ADR-0284 Đ5 mục 1, Đ6 mục 4; lát L4a) — phần billing cấp cho biên nhận, trang đơn, «Việc của tôi». Chỉ là số đã thu: KHÔNG biết số khách đã trả
// đối tác, số nhờ thu hộ (hai số đó do `receipt` ghép từ orders). Không câu SQL mới: cùng các hàm đọc và cùng định nghĩa khoản chờ với «Công nợ đại lý». KHÔNG tự kiểm quyền.
import type { KhoanPhiaTourDao } from "../../shared/can-thu-khach";
import { daTraTheoThuCho, daTraTourDao, hieuLuc, khoanChoXacNhan, tienMatTheoThuCho, type LineRow, type SoCho } from "./rules";
import { receiptsOfOrders } from "./repository";
import { tienNhieuDon, toDoiChieuRow, toReceiptRow } from "./service";
import { dongCuaCacDon, doiChieuCuaCacDon } from "./tra-sau-repo";

const dong = (l: Awaited<ReturnType<typeof dongCuaCacDon>>[number]): LineRow => ({
  id: l.id, debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount, kind: l.kind_code as LineRow["kind"], orderId: l.order_id, receiptId: l.receipt_id, reversesLineId: l.reverses_line_id,
});

export interface TienKhachTra {
  /** Phải thu hiện hành của khách (giá bán, đã trừ giảm trừ sau bước chốt) và «còn lại» — hai số của hàm `conLai`. */
  phaiThu: number; conLai: number; giamTru: number;
  /** Khách đã trả phía Tour Đảo, ròng: mọi khoản thu còn hiệu lực, gồm tiền tại quầy và khoản chờ Kế toán (đúng nguồn của biên nhận); `cho` = phần đang chờ Kế toán. */
  daTra: SoCho;
  theoThuCho: ReadonlyMap<string, number>;
  /** Tiền mặt phía Tour Đảo đang cầm, theo «thu cho ai» — nơi ghép bỏ phần của nhà cung cấp. */
  tienMat: ReadonlyMap<string, KhoanPhiaTourDao>;
  /** Khách đã trả cho chính Tour Đảo, ròng, không gồm tiền tại quầy. */
  traTourDao: number;
  /** Có khoản khách trả tại quầy nhà cung cấp còn hiệu lực. */
  coKhoanQuay: boolean;
}

export async function tienKhachTraNhieuDon(db: D1Database, orderIds: readonly string[]): Promise<Map<string, TienKhachTra>> {
  if (orderIds.length === 0) return new Map();
  const [tien, receipts, lines, recon] = await Promise.all([tienNhieuDon(db, orderIds), receiptsOfOrders(db, orderIds), dongCuaCacDon(db, orderIds), doiChieuCuaCacDon(db, orderIds)]);
  const cua = <T extends { order_id: string }>(ds: readonly T[]): Map<string, T[]> => {
    const m = new Map<string, T[]>();
    for (const r of ds) { const a = m.get(r.order_id); if (a) a.push(r); else m.set(r.order_id, [r]); }
    return m;
  };
  const [rcCua, lnCua, dcCua] = [cua(receipts), cua(lines), cua(recon)];
  return new Map([...tien].map(([id, t]) => {
    const rs = (rcCua.get(id) ?? []).map((r) => ({ ...toReceiptRow(r), method: r.method_code }));
    const cho = khoanChoXacNhan(rs, (lnCua.get(id) ?? []).map(dong), (dcCua.get(id) ?? []).map(toDoiChieuRow));
    const con = hieuLuc(rs);
    return [id, {
      phaiThu: t.phaiThu, conLai: t.conLai, giamTru: t.giamTru, daTra: { tong: t.daThu, cho: con.filter((r) => r.kind === "CUSTOMER_PAYMENT" && cho.has(r.id)).reduce((s, r) => s + r.amount, 0) },
      theoThuCho: daTraTheoThuCho(rs), tienMat: tienMatTheoThuCho(rs, cho), traTourDao: daTraTourDao(rs), coKhoanQuay: con.some((r) => r.collectorRole === "SUPPLIER"),
    }] as const;
  }));
}
