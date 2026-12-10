// BÀI KIỂU (ADR-0257 Đ5.2, Đ5.3 — Task 4 của kế hoạch 2026-12-10): `npm run typecheck` biên dịch tệp này (tsconfig loại `*.test.ts`, không loại tệp này), không ai import nó lúc chạy.
// Mỗi lời gọi dưới THIẾU `choHauKiem` nên PHẢI là lỗi kiểu, và dòng `@ts-expect-error` ngay trên «nuốt» lỗi đó. Ai nới tham số thành tuỳ chọn (`choHauKiem?`) hoặc cho mặc định ⇒
// lời gọi hết lỗi ⇒ chỉ thị thành thừa ⇒ tsc báo «Unused '@ts-expect-error' directive» ⇒ typecheck đỏ. Đã quan sát đỏ một lần (sổ thi công, Task 4).
import { checkinTheoBenDat, traLucCheckinDuocChon, traLucCheckinHopLe } from "./tra-luc-checkin.ts";
import { trangThaiTuConDuocDung } from "./han-muc-tra-sau-hien-thi.ts";
import { quyetTraSau } from "./tra-sau.ts";

export const BAI_KIEU_CHO_HAU_KIEM: readonly (() => unknown)[] = [
  // @ts-expect-error ADR-0257 Đ5.2: quyetTraSau đòi choHauKiem — thiếu là lỗi kiểu
  () => quyetTraSau({ laDoiTacHuong: false, dichVu: null, hanMuc: null, noHanMuc: 0, soTienDon: 0, coDonQuaHan: false }),
  // @ts-expect-error ADR-0257 Đ5.3: «Trả lúc check-in» theo bên đặt đòi choHauKiem
  () => checkinTheoBenDat({ chon: true }),
  // @ts-expect-error ADR-0257 Đ5.3: cổng lập / lưu nháp đòi choHauKiem
  () => traLucCheckinHopLe({ chon: true, hinhThuc: "PREPAID", congTyThuLucLap: null }),
  // @ts-expect-error ADR-0257 Đ5.3: form đòi choHauKiem (cùng dữ kiện máy chủ)
  () => traLucCheckinDuocChon({ laDoiTac: false, congTyThu: null, chonDuoc: ["PREPAID"] }),
  // @ts-expect-error ADR-0257 Đ5.2: trạng thái Trả sau của form đòi choHauKiem
  () => trangThaiTuConDuocDung({ coHanMuc: true, coDonQuaHan: false }, false),
];
