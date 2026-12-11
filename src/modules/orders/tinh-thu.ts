// ADR-0243 Đ1, Đ3 — tính thử hoa hồng trước khi gửi đơn (route chỉ đọc `POST /api/orders/tinh-thu`, orders/index.ts). Không công thức thứ hai: bản chụp dự kiến đi qua `docBangChoChup` +
// `chupDon` như lệnh Xác nhận và đơn nháp; tiền dòng qua `tienChoHoaHong`; DTO qua `dungThuongMai`; phí đưa đón qua `tinhPhiNhap` (route gọi). Không ghi dòng nào.
import { chupDon, docBangChoChup } from "../pricing";
import type { ThuongMaiDoiTacDongTong, TinhThuHoaHongResponse } from "../../shared/contracts.ts";
import { soTraCongTy } from "../../shared/phi-ben-dat.ts";
import type { PhiNhap } from "./phi-don-don.ts";
import type { ValidOrder } from "./rules.ts";
import type { PhanThuongMai } from "./thuong-mai.ts";
import { tienChoHoaHong } from "./xac-nhan-chung.ts";

/** Bản chụp DỰ KIẾN của các dịch vụ chưa lưu theo bảng mức ngày `ngay` (khoá tạm `dv-<thứ tự>`); không ghi. MỘT chỗ cho trần giảm giá lúc lập đơn và cho route tính thử. */
export async function chupThuTheoThan(db: D1Database, services: ValidOrder["services"], bookerPartyId: string, ngay: string, /** ADR-0250 B3-R13 */ vaiSeCo: string | null = null): Promise<Pick<PhanThuongMai, "chup" | "dichVu">> {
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
