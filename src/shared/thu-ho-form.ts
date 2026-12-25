/**
 * Ô «Nhờ Tour Đảo thu hộ lúc check-in» của form lập đơn (ADR-0284 Đ4 mục 1; lời chủ 25/12/2026) — luật THUẦN: khi nào máy điền sẵn, khi nào giữ số của người lập, gửi gì lên. Trình duyệt
 * không tính tiền: số điền sẵn do máy chủ trả (`POST /api/orders/tinh-thu-ho`). `web/thu-ho-form.ts` chỉ vẽ theo trạng thái ở đây.
 */
export interface ThuHo {
  /** Đơn theo cách ghi sổ mới? null = chưa biết. */
  soLuongA: boolean | null;
  /** Đang chọn «Trả lúc check-in». */
  dangChon: boolean;
  /** Người lập đã quyết số này (sửa tay, hoặc số đã lưu), KỂ CẢ 0 ⇒ máy không điền đè. */
  daQuyet: boolean;
  so: number;
  /** Vừa bỏ «Trả lúc check-in» khi đang có số ⇒ báo một dòng là số đã về 0. */
  baoVeKhong: boolean;
  /** Người dùng đã thật sự THẤY con số đang ở ô (ô từng nằm trong tầm nhìn với đúng số này, hoặc tự gõ, hoặc đã xem lúc lưu trước). Máy điền số khác ⇒ phải thấy lại. */
  daThay: boolean;
}
export const moThuHo = (): ThuHo => ({ soLuongA: null, dangChon: false, daQuyet: false, so: 0, baoVeKhong: false, daThay: false });
export const oHien = (s: ThuHo): boolean => s.soLuongA === true && s.dangChon;
/** Ô đang hiện mà chưa ai thấy số: bấm Lưu thì đưa tới ô, chưa gửi (điều phối chốt 25/12/2026 — «đã xem» phải là thấy thật, không phải ô nằm ngoài màn). */
export const chuaThay = (s: ThuHo): boolean => oHien(s) && !s.daThay;
/** `web/thu-ho-form.ts` gọi khi ô đã nằm trong tầm nhìn đủ lâu. */
export const thayO = (s: ThuHo): ThuHo => (chuaThay(s) ? { ...s, daThay: true } : s);

/** Nạp nháp hoặc bản đang gõ dở. `daQuyet`: số đó là lời của người lập, kể cả khi bằng 0; không phải thì lần hỏi sau điền sẵn. */
export const napSo = (s: ThuHo, i: { so: number; laLuatMoi: boolean | null; daQuyet: boolean }): ThuHo =>
  ({ ...s, soLuongA: i.laLuatMoi ?? s.soLuongA, so: i.so, daQuyet: i.daQuyet || i.so > 0, baoVeKhong: false, daThay: i.daQuyet });
export const suaTay = (s: ThuHo, so: number): ThuHo => ({ ...s, so, daQuyet: true, daThay: true });
/** Hình thức thanh toán đang chọn; gọi lại khi không đổi thì không đổi gì. Bỏ chọn ⇒ số về 0 và quên lời đã quyết, nên chọn lại thì điền sẵn lại. */
export function doiHinhThuc(s: ThuHo, chon: boolean): ThuHo {
  if (s.dangChon && !chon) return { ...s, dangChon: false, daQuyet: false, so: 0, baoVeKhong: oHien(s) && s.so > 0, daThay: false };
  return !s.dangChon && chon ? { ...s, dangChon: true, baoVeKhong: false } : s;
}
/** Trả lời của máy chủ. */
export function nhanTinh(s: ThuHo, kq: { soLuongA: boolean; dienSan: number }): ThuHo {
  const moi = { ...s, soLuongA: kq.soLuongA };
  return oHien(moi) && !moi.daQuyet ? { ...moi, so: kq.dienSan, daThay: s.daThay && kq.dienSan === s.so } : moi;
}
/**
 * Phần thân gửi lên, kèm dấu «người lập đã thấy ô này»: 0 khi ô không hiện; chưa biết cách ghi sổ mà đang chọn «Trả lúc check-in», hoặc ô hiện mà chưa ai thấy số ⇒ không gửi khoá nào
 * (máy chủ giữ số đang lưu; số lớn hơn 0 gửi lên là máy chủ coi như đã xem).
 */
export const guiThuHo = (s: ThuHo): { nhoThuHo?: number; daXemThuHo?: true } => ((s.dangChon && s.soLuongA === null) || chuaThay(s) ? {} : oHien(s) ? { nhoThuHo: s.so, daXemThuHo: true } : { nhoThuHo: 0 });

/**
 * Lịch hỏi máy chủ: hẹn trễ, chỉ nhận trả lời của lần hỏi mới nhất. `chot()` chờ cả lần đang hẹn lẫn lần ĐANG BAY, kể cả lần hỏi nảy ra trong lúc chờ: sau nó thì số trên form là số theo
 * dịch vụ hiện tại. Lần hỏi hỏng (mất mạng, form còn dở) thì giữ điều đã biết.
 */
export function taoLichHoi<T>(o: { tre: number; hoi: () => Promise<T | null>; nhan: (kq: T) => void }) {
  let dongHo: ReturnType<typeof setTimeout> | null = null;
  let dangHen = false;
  let dangBay: Promise<void> | null = null;
  let lan = 0;
  function chay(): Promise<void> {
    if (dongHo) clearTimeout(dongHo);
    dangHen = false;
    const so = ++lan;
    const bay: Promise<void> = o.hoi().then((kq) => { if (so === lan && kq !== null) o.nhan(kq); }, () => undefined).finally(() => { if (dangBay === bay) dangBay = null; });
    dangBay = bay;
    return bay;
  }
  return {
    hen(): void { if (dongHo) clearTimeout(dongHo); dangHen = true; dongHo = setTimeout(() => void chay(), o.tre); },
    huy(): void { if (dongHo) clearTimeout(dongHo); dangHen = false; },
    async chot(): Promise<void> { while (dangHen || dangBay) await (dangHen ? chay() : dangBay); },
  };
}
