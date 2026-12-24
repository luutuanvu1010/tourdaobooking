// Thẻ «Đối tác nợ» của màn Sổ công nợ — phần điều phối (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md; kế hoạch V3). CHỈ ĐỌC, không ghi dòng sổ nào.
// MỘT nguồn số: ba số của từng đơn là `phieu.tong`, `phieu.daThu`, `phieu.conLai` của hàm «Công nợ đại lý» (`congNoNhieuDon` — cùng hàm với Phiếu công nợ, cột «Còn thu», bước
// chốt, cửa mở vé); tệp này không có công thức tiền nào, chỉ ghép dữ liệu rồi giao luật thuần `gomDoiTacNo` cộng theo bên đặt. KHÔNG tự kiểm quyền — route hỏi `can(` trước.
import type { DoiTacNoResponse } from "../../shared/contracts";
import { benDatChiKhachLe, phaiThuNhieuDon } from "../orders";
import { congNoNhieuDon } from "./cong-no-dai-ly";
import { gomDoiTacNo, type DonDoiTacNo } from "./doi-tac-no-luat";
import { donTinhCongNo } from "./doi-tac-no-repo";
import { nopChoTatCa } from "./khoan-nop-repo";
import { partyLabels } from "./repository";

/**
 * Số câu truy vấn không phụ thuộc số đơn (trừ đường khoản khai của `congNoNhieuDon`). Lượt hai (ngày đi, tên, khách lẻ) chỉ đọc cho đơn SẼ HIỆN — có Phiếu và Công nợ còn lại
 * khác 0 — nên đơn đã trả đủ không làm lượt này nặng thêm. `bayGio` (ISO UTC) quyết «quá hạn»; truyền vào để bài kiểm cố định được mốc.
 */
export async function doiTacNo(db: D1Database, bayGio: string = new Date().toISOString()): Promise<DoiTacNoResponse> {
  const dons = await donTinhCongNo(db);
  const kq = await congNoNhieuDon(db, dons.map((d) => ({ id: d.id, booker_party_id: d.booker_party_id, status: "confirmed" })));
  const hien = dons.filter((d) => {
    const p = kq.get(d.id)?.phieu;
    return p != null && p.conLai !== 0;
  });
  const ids = hien.map((d) => d.id);
  const ben = [...new Set(hien.map((d) => d.booker_party_id))];
  const [ngay, nop, ten, khachLe] = await Promise.all([
    phaiThuNhieuDon(db, ids), // chỉ lấy ngày đi sớm nhất của đơn (hàm công bố của orders)
    ids.length > 0 ? nopChoTatCa(db) : Promise.resolve([]),
    partyLabels(db, ben),
    benDatChiKhachLe(db, ben),
  ]);
  const nopCho = new Map<string, number>();
  for (const n of nop) nopCho.set(n.order_id, (nopCho.get(n.order_id) ?? 0) + n.amount);
  const don: DonDoiTacNo[] = hien.map((d) => {
    const p = kq.get(d.id)!.phieu!;
    return {
      orderId: d.id, maDon: d.order_code, partyId: d.booker_party_id, ngayDi: ngay.get(d.id)?.ngayDiSomNhat ?? null,
      traSau: d.tra_sau === 1, hanTra: d.credit_due_at, hetAnHan: d.credit_grace_until,
      // `hoaHong` null = dòng thiếu mức, đã tính theo giá bán lẻ (ADR-0182 Đ1 mục 3) — cùng cờ `thieuMuc` của Phiếu.
      phieu: { tong: p.tong, daThu: p.daThu, conLai: p.conLai, thieuMuc: p.dong.some((x) => x.hoaHong === null) },
      nopCho: nopCho.get(d.id) ?? 0,
    };
  });
  return gomDoiTacNo({ don, ten: (partyId) => ten.get(partyId)?.label ?? "—", khachLe, bayGio });
}
