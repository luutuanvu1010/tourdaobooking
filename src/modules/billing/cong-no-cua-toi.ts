// Mục «Công nợ với Tour Đảo» ở trang «Của tôi» của đối tác — phần điều phối (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md). CHỈ ĐỌC, không công thức tiền: số của
// từng đơn là đầu ra theo đơn của thẻ «Đối tác nợ» (`donNoDoiTac`, cùng hàm «Công nợ đại lý» với Phiếu công nợ và cột «Còn thu»). KHÔNG tự kiểm quyền — route hỏi trước.
import type { CongNoCuaToiResponse } from "../../shared/contracts";
import { benDatTrongPhamVi, nhomCongNoCuaToi, type NguoiXemCongNo, type TuCachXem } from "./cong-no-cua-toi-luat";
import { donNoDoiTac } from "./doi-tac-no";
import { partyLabels } from "./repository";

/**
 * Thân của `GET /api/cong-no/cua-toi`. `nguoi` = tài khoản và hồ sơ của PHIÊN; `tuCach` do gốc lắp ráp tính MỘT lần cho lời gọi — billing không đọc bảng của parties. Chỉ tính đơn của
 * các bên đặt trong phạm vi; đơn nào thuộc mục do luật thuần quyết (`donTrongMuc`). `bayGio` (ISO UTC): mốc so hạn trả.
 */
export async function congNoCuaToi(db: D1Database, nguoi: NguoiXemCongNo, tuCach: TuCachXem, bayGio: string = new Date().toISOString()): Promise<CongNoCuaToiResponse> {
  const phamVi = benDatTrongPhamVi(nguoi, tuCach);
  const [don, ten] = await Promise.all([phamVi.size > 0 ? donNoDoiTac(db, phamVi) : [], partyLabels(db, [...new Set([...tuCach.quanLy, ...tuCach.dangGan])])]);
  return nhomCongNoCuaToi(don, { nguoi, tuCach, ten: (partyId) => ten.get(partyId)?.label ?? "—", bayGio });
}
