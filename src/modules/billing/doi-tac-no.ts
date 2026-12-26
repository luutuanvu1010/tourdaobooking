// Thẻ «Đối tác nợ» của màn Sổ công nợ — phần điều phối (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md; kế hoạch V3). CHỈ ĐỌC, không ghi dòng sổ nào.
// MỘT nguồn số: ba số của từng đơn là `phieu.tong`, `phieu.daThu`, `phieu.conLai` của hàm «Công nợ đại lý» (`congNoNhieuDon` — cùng hàm với Phiếu công nợ, cột «Còn thu», bước
// chốt, cửa mở vé); tệp này không có công thức tiền nào, chỉ ghép dữ liệu rồi giao luật thuần `gomDoiTacNo` cộng theo bên đặt. KHÔNG tự kiểm quyền — route hỏi `can(` trước.
import type { DoiTacNoResponse } from "../../shared/contracts";
import { phaiThuNhieuDon } from "../orders";
import { congNoNhieuDon } from "./cong-no-dai-ly";
import { gomDoiTacNo, type DonDoiTacNo } from "./doi-tac-no-luat";
import { donTinhCongNo } from "./doi-tac-no-repo";
import { nopChoTheoDon } from "./khoan-nop-repo";
import { partyLabels } from "./repository";

/**
 * ĐẦU RA NỘI BỘ THEO TỪNG ĐƠN (kế hoạch, mục «Sửa sau lượt kiểm» điểm 1): mỗi đơn SẼ HIỆN — có Phiếu và Công nợ còn lại khác 0 — một dòng, kèm người lập (`nguoiLapId`) và cờ
 * «chỉ Khách lẻ». Phần «đối tác tự xem tổng mình còn phải trả» (phần 1b) lọc «đơn mình lập» từ chính đầu ra này. KHÔNG trả thẳng ra ngoài: route của Kế toán đi qua `gomDoiTacNo`,
 * hàm đó dựng đầu ra từng trường nên mã người lập không ra thân. KHÔNG tự kiểm quyền — nơi gọi hỏi `can(` trước.
 * Số câu truy vấn không phụ thuộc số đơn (trừ đường khoản khai của `congNoNhieuDon`). Lượt hai (ngày đi, khoản chờ) chỉ đọc cho đơn sẽ hiện nên đơn đã trả đủ không làm nặng thêm.
 * `chiBenDat`: chỉ tính đơn của các bên đặt này (mục của đối tác — khỏi tính đơn của mọi đối tác khác mỗi lần một người mở trang); vắng = mọi bên đặt (thẻ của Kế toán).
 */
export async function donNoDoiTac(db: D1Database, chiBenDat?: ReadonlySet<string>): Promise<DonDoiTacNo[]> {
  const dons = (await donTinhCongNo(db)).filter((d) => chiBenDat === undefined || chiBenDat.has(d.booker_party_id));
  const kq = await congNoNhieuDon(db, dons.map((d) => ({ id: d.id, booker_party_id: d.booker_party_id, status: "confirmed" })));
  const hien = dons.filter((d) => {
    const p = kq.get(d.id)?.phieu;
    return p != null && (d.da_hoan_thanh === 1 ? p.conLai > 0 : p.conLai !== 0); // đơn đã «Hoàn thành»: chỉ khi còn nợ (chủ 26/12/2026); chiều Tour Đảo cần trả lại chưa hỏi chủ nên giữ như trước
  });
  const ids = hien.map((d) => d.id);
  const [ngay, nopCho] = await Promise.all([
    phaiThuNhieuDon(db, ids), // chỉ lấy ngày đi sớm nhất của đơn (hàm công bố của orders)
    nopChoTheoDon(db, ids), // tổng khoản nộp chờ theo từng đơn, không trần dòng
  ]);
  return hien.map((d) => {
    const p = kq.get(d.id)!.phieu!;
    return {
      orderId: d.id, maDon: d.order_code, partyId: d.booker_party_id, nguoiLapId: d.staff_id, chiKhachLe: d.chi_khach_le === 1, ngayDi: ngay.get(d.id)?.ngayDiSomNhat ?? null,
      traSau: d.tra_sau === 1, hanTra: d.credit_due_at, hetAnHan: d.credit_grace_until,
      // `hoaHong` null = dòng thiếu mức, đã tính theo giá bán lẻ (ADR-0182 Đ1 mục 3) — cùng cờ `thieuMuc` của Phiếu.
      phieu: { tong: p.tong, daThu: p.daThu, daTraLai: p.daTraLai ?? 0, conLai: p.conLai, thieuMuc: p.dong.some((x) => x.hoaHong === null) },
      choKeToan: (nopCho.get(d.id) ?? 0) + p.congTyCho + p.nhanVienCho, // đúng ba khoản chờ mà `tranNop` trừ khỏi số còn nộp được: ba loại dòng khác nhau nên không khoản nào đếm hai lần
      nguoiDoiTacGiu: kq.get(d.id)!.phiaDoiTacGiu,
    };
  });
}

/** Thân trả của thẻ cho Kế toán. `bayGio` (ISO UTC) quyết «quá hạn» và «hôm nay» (ngày Việt Nam, luật gom tự suy) của «ngày đi gần nhất»; truyền vào để bài kiểm cố định được mốc. */
export async function doiTacNo(db: D1Database, bayGio: string = new Date().toISOString()): Promise<DoiTacNoResponse> {
  const don = await donNoDoiTac(db);
  const ten = await partyLabels(db, [...new Set(don.map((d) => d.partyId))]);
  return gomDoiTacNo({ don, ten: (partyId) => ten.get(partyId)?.label ?? "—", bayGio });
}
