// Phần nghiệp vụ «Công nợ đại lý» (ADR-0182 Đ1 mục 9): MỘT chỗ giữ công thức, mọi màn (hạn mức, Trả sau của tôi, danh sách nợ, nhắc hạn, cổng huỷ, phiếu công nợ) gọi tới đây.
//   Tổng công nợ = Σ giá đại lý từng dòng (orders `giaDaiLyNhieuDon` — bản chụp lúc xác nhận, dòng thiếu mức tính giá bán lẻ, không kẹp âm) + Σ phí đưa đón (Đợt C, SV-PD-25).
//   Đã thu      = tiền Tour Đảo thật sự đã nhận: tổng khoản thu còn hiệu lực − khoản đang đối chiếu − phần bên đặt / người thu khác còn giữ (cùng hàm mở vé `soChuaVeCongTy`),
//                 trong đó «còn giữ» tính trên dòng sổ TIỀN (bỏ ba loại dòng thương mại): hoa hồng đã trừ trong Tổng công nợ, tính thêm ở đây là trừ hai lần sau «Đối tác đã trả đủ».
//                 ADR-0280 (chủ duyệt 22/12/2026) thêm hai loại: (d) tiền khách trả tại quầy nhà cung cấp đã được Kế toán xác nhận (Đ2 mục 1 — `tienQuayDaXacNhan`) và
//                 (e) phần khoản nộp của bên đặt vượt số tiền khách họ đang giữ, sau khi trừ phần nộp cho phí (Đ3 mục 2 — `nopVuotGiu`, khuôn `phiDaNop`).
//   Công nợ còn lại = Tổng công nợ − Đã thu (âm = Tour Đảo nợ đại lý, Đ1 mục 7).
// Đơn KHÔNG phải đơn đại lý giữ cách tính cũ (phải thu − đã về, ADR-0168 Đ2 mục 2). Số tiền chỉ tính ở máy chủ. KHÔNG tự kiểm quyền — route hỏi `can(` trước.
import { noMotDon } from "../../shared/tra-sau";
import { giaDaiLyNhieuDon, type DongGiaDaiLy, type DongPhiGiaDaiLy } from "../orders";
import { LOAI_DONG_NGOAI_GIU_HO, hieuLuc, khoanChoXacNhan, nopVuotGiu, phiDaNop, phiTrenSo, soChuaVeCongTy, soDuCap, soKhaiChuaNop, theoCongNoDaiLy, thuHoTienMat, tienQuayDaXacNhan, tinhConLai, type DoiChieuRow, type LineRow } from "./rules";
import { kenhThuNhieuDon } from "./kenh-thu-repo";
import { phanKhaiCuaDon } from "./khoan-khai";
import { ownerCompanyId, receiptsOfOrders } from "./repository";
import { tienNhieuDon, toReceiptRow } from "./service";
import { dongCuaCacDon, doiChieuCuaCacDon, donTraSauTheoId } from "./tra-sau-repo";

/** Đơn cần tính: `booker_party_id` là «người lập» của hàm mở vé (ADR-0171); `status` để áp luật đơn huỷ. */
export interface DonCongNo { id: string; booker_party_id: string | null; status: string }

/**
 * Phiếu công nợ của MỘT đơn đại lý (ADR-0182 Đ2 mục 2). `congTyCho` (phần B, Đ2 mục 4): tổng khoản «Công ty thu» còn hiệu lực đang chờ Kế toán đối chiếu / xác nhận — đã KHÔNG nằm
 * trong Đã thu; trần khoản nộp và số QR trừ thêm nó (`tranNop`, src/shared/cong-no-dai-ly.ts), Kế toán xác nhận khoản nộp khi nó còn > 0 thì bị chặn (Đ2 mục 13).
 */
export interface PhieuCongNo { dong: DongGiaDaiLy[]; /** Dòng phí đưa đón hiện hành, mỗi chặng một dòng — đã nằm trong `tong` (Đợt C, SV-PD-25; ADR-0203 ĐB3). */ phiDong: DongPhiGiaDaiLy[]; tong: number; daThu: number; conLai: number; congTyCho: number }

/** Số của một đơn sau lượt tính. `no` = số nợ dùng cho hạn mức / cổng huỷ / nhắc hạn: ≥ 0, đơn huỷ 0 (ADR-0168 Đ3 — một đơn âm không bù đơn khác). */
export interface KetQuaCongNo {
  no: number; cocConGiu: number; phieu: PhieuCongNo | null; /** ADR-0226: «Tour Đảo đã thu hộ tiền mặt» (`thuHoTienMat`) — chỉ đơn đại lý, đơn khác 0. */ thuHoTienMat: number;
  /**
   * ADR-0280 Đ1 mục 1, 7 — CHỈ có khi nơi gọi xin (`kemLuatCongNo`): đơn có đi luật công nợ không, bằng CHÍNH vị từ `theoCongNoDaiLy` của bước chốt (bản chụp đọc theo lô từ
   * `giaDaiLyNhieuDon`, kênh thu đọc theo lô). null = không (đơn không phải đơn đại lý, hoặc thuộc hai nhóm của ADR-0280 Đ1 mục 9).
   */
  luatCongNo?: { congNo: number; benDat: string } | null;
  /**
   * ADR-0280 tiêu chí 14 — CHỈ có khi nơi gọi xin (`kemThanhPhan`), chỉ đơn đại lý: hai số hạng mới của «Đã thu» (loại (d) tiền quầy đã xác nhận, loại (e) phần nộp vượt tiền
   * đang giữ). Công nợ còn lại theo công thức bản 3.115 = `phieu.conLai + quay + nopVuot`. Chỉ lệnh đọc `scripts/bang-don-doi-so-adr-0280.mjs` dùng; không ra màn nào.
   */
  thanhPhanMoi?: { quay: number; nopVuot: number };
}

/** Luật thuần ở rules.ts (ADR-0251 Q3.1: thêm phần bên đặt đã nộp cho dòng phí; ADR-0280: thêm loại (d), (e)) — xuất lại cho nơi gọi cũ. */
export { phiDaNop, tinhConLai };

/**
 * Công nợ của NHIỀU đơn trong CÙNG một lượt (số câu không phụ thuộc số đơn, trừ đường khoản khai chuyển từ đơn huỷ — `phanKhaiCuaDon`). Cọc còn ở tay người thu (ADR-0197 Đ4) tính chung lượt,
 * trên MỌI dòng sổ như cũ (`soKhaiChuaNop`, đúng hàm của cổng khai lại `dat-coc.ts`).
 */
export async function congNoNhieuDon(db: D1Database, dons: readonly DonCongNo[], tuy: { kemLuatCongNo?: boolean; kemThanhPhan?: boolean } = {}): Promise<Map<string, KetQuaCongNo>> {
  const out = new Map<string, KetQuaCongNo>();
  if (dons.length === 0) return out;
  const ids = dons.map((d) => d.id);
  const [tien, receipts, lines, recon, congTyId, gia, kenh] = await Promise.all([
    tienNhieuDon(db, ids), receiptsOfOrders(db, ids), dongCuaCacDon(db, ids), doiChieuCuaCacDon(db, ids), ownerCompanyId(db), giaDaiLyNhieuDon(db, ids),
    tuy.kemLuatCongNo ? kenhThuNhieuDon(db, ids) : Promise.resolve(null),
  ]);
  const nhom = <T extends { order_id: string }>(rows: readonly T[]): Map<string, T[]> => {
    const m = new Map<string, T[]>();
    for (const r of rows) m.set(r.order_id, [...(m.get(r.order_id) ?? []), r]);
    return m;
  };
  const rcTheoDon = nhom(receipts);
  const lnTheoDon = nhom(lines);
  const dcTheoDon = nhom(recon);
  for (const d of dons) {
    const t = tien.get(d.id);
    if (!t) continue;
    const rs = (rcTheoDon.get(d.id) ?? []).map(toReceiptRow);
    const dongDon = lnTheoDon.get(d.id) ?? [];
    const ls: LineRow[] = dongDon.map((l) => ({
      id: l.id, debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount, kind: l.kind_code as LineRow["kind"], orderId: l.order_id, receiptId: l.receipt_id, reversesLineId: l.reverses_line_id,
    }));
    const dc: DoiChieuRow[] = (dcTheoDon.get(d.id) ?? []).map((x) => ({ receiptId: x.receipt_id, kind: x.kind_code, occurredDate: x.occurred_date }));
    // ADR-0171 / ADR-0168 Đ2 mục 2: ĐÚNG hàm mở vé `soChuaVeCongTy` (một bản, không viết hai) với người lập = BÊN ĐẶT; khoản khai đặt cọc và phần chuyển từ đơn huỷ gộp vào cùng lượt.
    const khai = await phanKhaiCuaDon(db, rcTheoDon.get(d.id) ?? [], new Set([d.id]));
    const cocConGiu = congTyId ? soKhaiChuaNop(khai, ls, congTyId) : khai.reduce((s, k) => s + k.soTien, 0); // không đọc được công ty chủ ⇒ coi cả phần khai là còn giữ (chặt hơn)
    const vao = (dong: readonly LineRow[], ct: string) => ({ receipts: rs, lines: dong, doiChieu: dc, nguoiLapPartyId: d.booker_party_id ?? "", congTyId: ct, khaiThem: khai });
    const ve = (dong: readonly LineRow[]) => congTyId
      ? soChuaVeCongTy(vao(dong, congTyId))
      : { nguoiLapGiu: t.daThu, choXacNhan: 0 }; // không đọc được công ty ⇒ coi như chưa về (không mở)
    const daHuy = d.status === "cancelled";
    const g = gia.get(d.id);
    if (g?.laDonDaiLy) {
      // ADR-0251 Q3.2: «còn giữ» chỉ tính dòng tiền khách — bỏ ba loại thương mại và dòng phí đưa đón.
      const dongTien = ls.filter((l) => !LOAI_DONG_NGOAI_GIU_HO.has(l.kind));
      const v = ve(dongTien);
      // Đ1 mục 4 (khe phần A, sửa ở phần B): hoa hồng sửa SAU «Đối tác đã trả đủ» chỉ đi bằng dòng HOA_HONG của phiếu khác phiếu «Đã giao» (điều chỉnh có duyệt — ADR-0115; đảo) —
      // bản chụp không đổi nên Tổng công nợ cộng phần chênh trên sổ giữa bên đặt và công ty (dương = bên đặt nợ thêm, tức hoa hồng giảm).
      const suaHoaHong = d.booker_party_id && congTyId
        ? soDuCap(dongDon.filter((l) => l.kind_code === "HOA_HONG" && l.posting_kind !== "DELIVERED").map((l) => ({ debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount })), d.booker_party_id, congTyId)
        : 0;
      const tong = g.tong + suaHoaHong;
      // ADR-0251 Q3.1: phần bên đặt đã nộp cho dòng phí (giữ hộ gốc = HELD ròng TRƯỚC khoản nộp; đã nộp = SETTLEMENT chiều nộp ròng). Đơn luật cũ không có dòng phí ⇒ 0.
      const benDat = d.booker_party_id;
      const nopCuaBenDat = benDat && congTyId
        ? {
          giuHo: soDuCap(ls.filter((l) => l.kind === "HELD"), benDat, congTyId),
          daNop: -soDuCap(ls.filter((l) => l.kind === "SETTLEMENT"), benDat, congTyId),
          phiTrenSo: phiTrenSo(ls, benDat, congTyId),
        }
        : null;
      const phiNop = nopCuaBenDat ? phiDaNop(nopCuaBenDat) : 0;
      // ADR-0280 Đ2 mục 1, Đ3 mục 2: (d) tiền quầy đã được Kế toán xác nhận — cộng lại đúng phần «còn giữ» đến từ quầy (cùng tập dòng tiền với `v`); (e) phần bên đặt nộp vượt tiền
      // đang giữ, cùng ba số với `phiNop` nên không đồng nào tính hai lần. Không đọc được công ty ⇒ cả hai bằng 0 (chặt hơn).
      const thanhPhanMoi = { quay: congTyId ? tienQuayDaXacNhan(vao(dongTien, congTyId)) : 0, nopVuot: nopCuaBenDat ? nopVuotGiu(nopCuaBenDat) : 0 };
      const so = tinhConLai({ tong, daThuRong: t.daThu, dangDoiChieu: v.choXacNhan, conGiu: v.nguoiLapGiu, phiDaNop: phiNop, quayDaXacNhan: thanhPhanMoi.quay, nopVuot: thanhPhanMoi.nopVuot });
      const cho = khoanChoXacNhan(rs, ls, dc);
      const congTyCho = hieuLuc(rs).filter((r) => r.kind === "CUSTOMER_PAYMENT" && r.collectorRole === "COMPANY" && cho.has(r.id)).reduce((s2, r) => s2 + r.amount, 0);
      const thuHo = thuHoTienMat({ receipts: (rcTheoDon.get(d.id) ?? []).map((r) => ({ ...toReceiptRow(r), method: r.method_code })), bookerPartyId: d.booker_party_id, choXacNhan: cho, daThu: so.daThu });
      // ADR-0280 Đ1 mục 7: cùng vị từ với bước chốt; bản chụp của đơn đã xác nhận không còn là «tính thử» (`duKien` false), rỗng = chưa chụp. Vị từ chỉ đọc ba trường đầu của
      // bản chụp (`benDatHuong`); ba trường sau để trống như `cauDatCocKhiXacNhan` (dat-coc.ts) đang làm.
      const luatCongNo = kenh
        ? theoCongNoDaiLy({
          phieu: { conLai: so.conLai, bookerPartyId: d.booker_party_id },
          phan: { duKien: false, chuaChup: g.banChup.length === 0, chup: g.banChup, dichVu: [], congTyChuId: null, giamGiaHieuLuc: 0 }, kenh: kenh.get(d.id),
        })
        : undefined;
      out.set(d.id, { no: daHuy ? 0 : Math.max(0, so.conLai), cocConGiu, phieu: { dong: g.dong, phiDong: g.phiDong, tong, ...so, congTyCho }, thuHoTienMat: thuHo, ...(kenh ? { luatCongNo } : {}), ...(tuy.kemThanhPhan ? { thanhPhanMoi } : {}) });
      continue;
    }
    // Đơn không phải đơn đại lý: «còn giữ» cũng bỏ dòng phí (đơn dấu 1 mà bên đặt đã thôi được hưởng — nợ phí không phải tiền khách bên đặt cầm).
    const v = ve(ls.filter((l) => l.kind !== "PHI_DUA_DON"));
    out.set(d.id, { no: noMotDon({ daHuy, phaiThu: t.phaiThu, daThuRong: t.daThu, dangDoiChieu: v.choXacNhan, benDatDangGiu: v.nguoiLapGiu }), cocConGiu, phieu: null, thuHoTienMat: 0, ...(kenh ? { luatCongNo: null } : {}) });
  }
  return out;
}

/** Phiếu của MỘT đơn: `null` khi đơn không phải đơn đại lý hoặc chưa tính được tiền. `hanTra` chỉ đơn Trả sau (ADR-0172 Đ3 mục 2). */
export async function phieuCongNoCuaDon(db: D1Database, d: DonCongNo): Promise<{ phieu: PhieuCongNo; hanTra: string | null } | null> {
  const [kq, ts] = await Promise.all([congNoNhieuDon(db, [d]), donTraSauTheoId(db, d.id)]);
  const phieu = kq.get(d.id)?.phieu ?? null;
  return phieu ? { phieu, hanTra: ts?.credit_due_at ?? null } : null;
}
