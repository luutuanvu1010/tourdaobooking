// ADR-0243 Đ1, Đ3 — tính thử hoa hồng trước khi gửi đơn (route chỉ đọc `POST /api/orders/tinh-thu`, orders/index.ts). Không công thức thứ hai: bản chụp dự kiến đi qua `docBangChoChup` +
// `chupDon` như lệnh Xác nhận và đơn nháp; tiền dòng qua `tienChoHoaHong`; DTO qua `dungThuongMai`; phí đưa đón qua `tinhPhiNhap` (route gọi). Không ghi dòng nào.
import { chupDon, docBangChoChup } from "../pricing";
import type { ThuongMaiDoiTacDongTong, TinhThuHoaHongResponse } from "../../shared/contracts.ts";
import { soTraCongTy } from "../../shared/phi-ben-dat.ts";
import type { PhiNhap } from "./phi-don-don.ts";
import type { ValidOrder } from "./rules.ts";
import { doiTacTraTheoBanChup, type PhanThuongMai } from "./thuong-mai.ts";
import { tienChoHoaHong } from "./xac-nhan-chung.ts";
import { phanTourDao } from "../../shared/tien-khach.ts";
import { vnToday } from "../../shared/vn-date.ts";
import type { SoDoTraSau } from "./tra-sau-cong.ts";

/** Bản chụp DỰ KIẾN của các dịch vụ chưa lưu theo bảng mức ngày `ngay` (khoá tạm `dv-<thứ tự>`); không ghi. MỘT chỗ cho trần giảm giá lúc lập đơn và cho route tính thử. */
export async function chupThuTheoThan(db: D1Database, services: ValidOrder["services"], bookerPartyId: string | null, ngay: string, /** ADR-0250 B3-R13 */ vaiSeCo: string | null = null): Promise<Pick<PhanThuongMai, "chup" | "dichVu">> {
  const bang = await docBangChoChup(db, { bookerPartyId, catalogCodes: services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : [])), ngay, vaiSeCo });
  // Dịch vụ chưa lưu không có id: khoá tạm theo thứ tự (chỉ để ghép bản chụp dự kiến với tiền của dòng, không ghi).
  const khoa = (i: number) => `dv-${i}`;
  const chup = chupDon({
    nguoiHuong: bang.nguoiHuong, ngay, muc: bang.muc, gan: bang.gan, ganRieng: bang.ganRieng, dieuKhoan: bang.dieuKhoan,
    dong: services.map((s, i) => ({ serviceId: khoa(i), catalogCode: s.catalogCode, groupCode: s.catalogCode ? (bang.nhom.get(s.catalogCode) ?? null) : null })),
  });
  return { chup, dichVu: services.map((s, i) => ({ id: khoa(i), name: s.name, ...tienChoHoaHong(s) })) };
}

/**
 * Quyết định A Đ4 (đề xuất 2026-12-24, chủ duyệt 25/12/2026) — «số tiền của đơn này» ở cổng hạn mức LÚC LƯU (lập đơn, lưu nháp; cả nhánh Trả sau lẫn phép thử «Trả sau dùng được»
 * của ADR-0224). Bên đặt SẼ lưu là «đối tác trả phí» (`benDatTraPhi` — cùng cờ `benDatHuong` mà route vừa dùng để tách phí khỏi tổng của khách) ⇒ «Đối tác trả Công ty» theo BẢN
 * CHỤP DỰ KIẾN của hôm nay (`chupThuTheoThan` — cùng đường với tính thử và lệnh Xác nhận) cộng ĐỦ phí đưa đón `phi`; dòng thiếu mức tính giá bán lẻ. Bên đặt khác (chỉ mang
 * «Khách lẻ», hoặc không có): số đo là tổng đơn `tongDon` như trước (phí đã nằm trong tổng) — Đ8 «Giữ». Chỉ đọc; chỉ gọi khi cổng phải hỏi hạn mức.
 */
export async function soDoTraSauKhiLuu(
  db: D1Database,
  v: { services: ValidOrder["services"]; bookerPartyId: string | null; vaiSeCo: string | null; benDatTraPhi: boolean; tongDon: number; phi: number; ngay: string },
): Promise<SoDoTraSau> {
  if (!v.benDatTraPhi || v.bookerPartyId === null) return { soTien: v.tongDon, doiTacTra: false };
  const { chup, dichVu } = await chupThuTheoThan(db, v.services, v.bookerPartyId, v.ngay, v.vaiSeCo);
  return { soTien: doiTacTraTheoBanChup(chup, dichVu, v.phi), doiTacTra: true };
}

/**
 * Phản hồi tính thử (ADR-0243 Đ3) — chưa biết thì không bao giờ 0: lượt đón thiếu giá gốc ⇒ `phiChuaTinhDuoc`, phí và «Bạn trả Công ty» null; phí chưa áp / không đưa đón ⇒ không dòng phí
 * (`phiDon` null); còn dịch vụ thiếu mức ⇒ «Bạn trả Công ty» null. `doiTac` chép từng trường (danh sách trắng — không tỷ lệ, không giá vốn).
 */
export function dungTinhThu(v: { doiTac: ThuongMaiDoiTacDongTong; phi: Pick<PhiNhap, "apDung" | "tong" | "thieu"> }): TinhThuHoaHongResponse {
  const phiChuaTinhDuoc = v.phi.apDung && v.phi.thieu.length > 0;
  const phiDon = !v.phi.apDung || phiChuaTinhDuoc ? null : v.phi.tong;
  const d = v.doiTac;
  return {
    doiTac: {
      duKien: d.duKien, choCongTyCaiMuc: d.choCongTyCaiMuc,
      dong: d.dong.map((x) => ({ serviceId: x.serviceId, ten: x.ten, thanhTien: x.thanhTien, hoaHong: x.hoaHong, giaDaiLy: x.giaDaiLy })),
      tong: { thanhTien: d.tong.thanhTien, hoaHong: d.tong.hoaHong, giaDaiLy: d.tong.giaDaiLy },
    },
    phiDon,
    phiChuaTinhDuoc,
    traCongTy: soTraCongTy(d.tong.giaDaiLy, phiChuaTinhDuoc ? null : (phiDon ?? 0)),
  };
}

/** Phần Tour Đảo của một đơn CHƯA lưu (người bán theo bản chụp DỰ KIẾN hôm nay, như tính thử hoa hồng). Phí đưa đón không tính: nháp theo luật mới thì bên đặt trả phí, không phải khách. */
export async function phanTourDaoCuaThan(db: D1Database, v: { services: ValidOrder["services"]; bookerPartyId: string | null; vaiSeCo?: string | null; giamGia: number }): Promise<number> {
  const { chup, dichVu } = await chupThuTheoThan(db, v.services, v.bookerPartyId, vnToday(new Date()), v.vaiSeCo ?? null);
  return phanTourDao({ dong: dichVu, chup, giamGiaHieuLuc: v.giamGia, phiKhachTra: 0 });
}
