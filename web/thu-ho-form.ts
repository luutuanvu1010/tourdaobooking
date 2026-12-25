// Ô «Nhờ Tour Đảo thu hộ lúc check-in» của form lập đơn (ADR-0284 Đ4 mục 1; lời chủ 25/12/2026; lát L4b). Tệp này chỉ HỎI máy chủ (`POST /api/orders/tinh-thu-ho`, chỉ đọc) và điền số máy chủ
// trả; trình duyệt không tính tiền. Bỏ «Trả lúc check-in» ⇒ số về 0 và báo một dòng; chọn lại ⇒ điền sẵn lại. Người lập sửa tay thì giữ số đã sửa cho tới khi bỏ lựa chọn. Chưa tới ngày bắt đầu
// cách ghi sổ mới, hoặc bên đặt không phải đối tác: ô không hiện, form như trước.
import type { TinhThuHoResponse } from "../src/shared/contracts";
import { CHU_TAM } from "../src/shared/so-luong-a-chu-tam";
import { NHAN_NHO_THU_HO } from "../src/shared/tien-khach";
import { boChonMoiNhat } from "../src/shared/tinh-thu-hien-thi";
import { api } from "./api";
import { byId } from "./dom";
import { parseMoney } from "./format";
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
}

export function taoKhoiThuHo(v: TuyThuHo) {
  const vao = byId<HTMLInputElement>("nhoThuHo");
  const khung = byId("thu-ho-o");
  const bao = byId("thu-ho-bao");
  byId("thu-ho-nhan").textContent = `${NHAN_NHO_THU_HO} (₫)`;
  byId("thu-ho-goi-y").textContent = CHU_TAM.goiYThuHo;
  const boChon = boChonMoiNhat();
  let hen: ReturnType<typeof setTimeout> | undefined;
  let choHoi = false;
  /** null = chưa biết. */
  let soLuongA: boolean | null = null;
  let suaTay = false;
  let dangChon = false;

  const hien = (): boolean => soLuongA === true && dangChon;
  const ve = (): void => { khung.hidden = !hien(); };
  const datBao = (cau: string | null): void => { bao.textContent = cau ?? ""; bao.hidden = cau === null; };

  async function hoi(): Promise<void> {
    clearTimeout(hen);
    choHoi = false;
    const lan = boChon.batDau();
    const than = v.layThan();
    if (than === null) return;
    let kq: TinhThuHoResponse;
    try {
      kq = await api<TinhThuHoResponse>("/api/orders/tinh-thu-ho", { method: "POST", body: than });
    } catch {
      return; // form còn dở (400) hoặc mất mạng: giữ điều đã biết, lần đổi sau hỏi lại
    }
    if (!boChon.conMoi(lan)) return;
    const doi = kq.soLuongA !== soLuongA;
    soLuongA = kq.soLuongA;
    if (hien() && !suaTay) setMoneyValue(vao, kq.dienSan);
    ve();
    if (doi) v.sauKhiBiet();
  }

  vao.addEventListener("input", () => { suaTay = true; regroupMoney(vao); });

  return {
    /** Gọi sau mỗi thay đổi của form (dịch vụ, giảm giá, số khách đã trả, đối tác, hình thức). */
    capNhat(): void {
      const chon = v.checkin();
      if (dangChon && !chon) {
        if (soLuongA === true && parseMoney(vao.value) > 0) datBao(CHU_TAM.thuHoVeKhong);
        vao.value = "";
        suaTay = false;
      }
      if (!dangChon && chon) datBao(null);
      dangChon = chon;
      ve();
      if (!chon && !v.luonHoi) { clearTimeout(hen); choHoi = false; return; }
      clearTimeout(hen);
      choHoi = true;
      hen = setTimeout(() => void hoi(), TRE_MS);
    },
    /** Nạp nháp hoặc bản đang gõ dở: số đã lưu là số người lập đã quyết, máy không điền đè. */
    nap(so: number, laLuatMoi: boolean | null): void {
      if (laLuatMoi !== null) soLuongA = laLuatMoi;
      setMoneyValue(vao, so, true);
      suaTay = so > 0;
    },
    laLuatMoi: (): boolean => soLuongA === true,
    /** Trước khi gửi: còn lần hỏi đang hẹn thì hỏi nốt, để không gửi số tính theo dịch vụ cũ. */
    async chot(): Promise<void> { if (choHoi) await hoi(); },
    /** Phần thân gửi lên: 0 khi ô không hiện; chưa biết cách ghi sổ mà đang chọn «Trả lúc check-in» ⇒ không gửi khoá (máy chủ giữ số đang lưu). */
    than(): { nhoThuHo?: number } {
      if (dangChon && soLuongA === null) return {};
      return { nhoThuHo: hien() ? parseMoney(vao.value) : 0 };
    },
  };
}
