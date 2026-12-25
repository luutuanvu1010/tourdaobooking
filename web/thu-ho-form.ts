// Ô «Nhờ Tour Đảo thu hộ lúc check-in» của form lập đơn (ADR-0284 Đ4 mục 1; lời chủ 25/12/2026; lát L4b). Tệp này chỉ HỎI máy chủ (`POST /api/orders/tinh-thu-ho`, chỉ đọc) và VẼ; khi nào
// điền sẵn, giữ, đưa về 0 là luật thuần ở `src/shared/thu-ho-form.ts`. Chưa tới ngày bắt đầu cách ghi sổ mới, hoặc bên đặt không phải đối tác: ô không hiện, form như trước.
import type { TinhThuHoResponse } from "../src/shared/contracts";
import { CHU_TAM } from "../src/shared/so-luong-a-chu-tam";
import { doiHinhThuc, guiThuHo, moThuHo, napSo, nhanTinh, oHien, suaTay, taoLichHoi, type ThuHo } from "../src/shared/thu-ho-form";
import { NHAN_NHO_THU_HO } from "../src/shared/tien-khach";
import { api } from "./api";
import { byId } from "./dom";
import { regroupMoney, setMoneyValue } from "./money-input";

const TRE_MS = 500;

export interface TuyThuHo {
  /** Thân như lệnh lập đơn (không cần khách); null = chưa đủ để hỏi (chưa có dịch vụ). */
  layThan: () => Record<string, unknown> | null;
  checkin: () => boolean;
  /** Luôn cần biết đơn theo cách ghi sổ nào, kể cả khi không chọn «Trả lúc check-in» (câu dưới ô khách đặt cọc của tài khoản Đối tác). */
  luonHoi: boolean;
  /** Vừa biết hoặc vừa đổi cách ghi sổ của đơn: nơi gọi ẩn / hiện ô khách đã trả đối tác. */
  sauKhiBiet: () => void;
  /** Đưa ô hoặc câu báo vừa hiện vào phần nhìn thấy của trang (không nằm dưới thanh dính cuối trang). */
  lo: (el: HTMLElement) => void;
}

export function taoKhoiThuHo(v: TuyThuHo) {
  const vao = byId<HTMLInputElement>("nhoThuHo");
  const khung = byId("thu-ho-o");
  const bao = byId("thu-ho-bao");
  byId("thu-ho-nhan").textContent = `${NHAN_NHO_THU_HO} (₫)`;
  byId("thu-ho-goi-y").textContent = CHU_TAM.goiYThuHo;
  bao.textContent = CHU_TAM.thuHoVeKhong;
  let s: ThuHo = moThuHo();
  /** Người dùng vừa đổi hình thức: thứ hiện ra kế tiếp phải lọt vào mắt, kể cả khi còn chờ máy chủ. */
  let choLo = false;

  const dat = (moi: ThuHo): void => {
    if (moi.so !== s.so || moi.dangChon !== s.dangChon || moi.daQuyet !== s.daQuyet) setMoneyValue(vao, moi.so, !moi.daQuyet);
    s = moi;
    khung.hidden = !oHien(s);
    bao.hidden = !s.baoVeKhong;
    const hienRa = oHien(s) ? khung : s.baoVeKhong ? bao : null;
    if (choLo && hienRa) v.lo(hienRa);
    if (hienRa || !s.dangChon) choLo = false;
  };
  const lich = taoLichHoi<TinhThuHoResponse>({
    tre: TRE_MS,
    hoi: async () => {
      const than = v.layThan();
      return than === null ? null : api<TinhThuHoResponse>("/api/orders/tinh-thu-ho", { method: "POST", body: than });
    },
    nhan: (kq) => {
      const doi = kq.soLuongA !== s.soLuongA;
      dat(nhanTinh(s, kq));
      if (doi) v.sauKhiBiet();
    },
  });

  vao.addEventListener("input", () => { s = suaTay(s, regroupMoney(vao)); });

  return {
    /** Gọi sau mỗi thay đổi của form (dịch vụ, giảm giá, số khách đã trả, đối tác, hình thức). */
    capNhat(): void {
      const chon = v.checkin();
      dat(doiHinhThuc(s, chon));
      if (chon || v.luonHoi) lich.hen(); else lich.huy();
    },
    /** Người dùng vừa bấm đổi hình thức (gọi TRƯỚC `capNhat`). */
    vuaBam(): void { choLo = true; },
    /** Nạp nháp hoặc bản đang gõ dở. `daQuyet`: số đã lưu là lời của người lập, kể cả 0 — máy không điền đè. */
    nap(so: number, laLuatMoi: boolean | null, daQuyet: boolean): void {
      dat(napSo(s, { so, laLuatMoi, daQuyet }));
      setMoneyValue(vao, s.so, !s.daQuyet);
    },
    laLuatMoi: (): boolean => s.soLuongA === true,
    /** Trước khi gửi: chờ cả lần hỏi đang hẹn lẫn lần đang bay, để không gửi số tính theo dịch vụ cũ. */
    chot: (): Promise<void> => lich.chot(),
    than: (): { nhoThuHo?: number; daXemThuHo?: true } => guiThuHo(s),
  };
}
