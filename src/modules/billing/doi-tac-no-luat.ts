// Luật THUẦN của thẻ «Đối tác nợ» (màn Sổ công nợ — đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md mục 2, 3; kế hoạch V2): gom từng đơn theo bên đặt.
// KHÔNG tính tiền của đơn: ba số (Tổng công nợ, Đã thu, Công nợ còn lại) do hàm «Công nợ đại lý» (cong-no-dai-ly.ts) tính, tệp này chỉ CỘNG theo bên đặt và xếp thứ tự.
// «Quá hạn» dùng CHÍNH hàm `quaHan` của màn Hạn mức trả sau (src/shared/tra-sau.ts — hết ân hạn còn nợ), không viết luật thứ hai. Không I/O; import kèm đuôi .ts (bài kiểm
// cạnh tệp nạp thẳng bằng Node).
import type { DoiTacNoDonDto, DoiTacNoHangDto, DoiTacNoResponse, DoiTacNoTongDto } from "../../shared/contracts.ts";
import { quaHan } from "../../shared/tra-sau.ts";
import { vnToday } from "../../shared/vn-date.ts";

/**
 * Một đơn «được tính» đã kèm số của Phiếu. `phieu` null = đơn không có Phiếu công nợ (không phải đơn đại lý, hoặc chưa tính được tiền) ⇒ bỏ, không đoán số.
 * `daTraLai` = Tour Đảo đã trả lại đối tác (đơn theo cách ghi sổ mới sau bước chốt, ADR-0283 Đ7; đơn cách cũ đã có «Công ty trả», ADR-0290; đơn khác 0): Công nợ còn lại = Tổng − Đã thu + số này.
 * `choKeToan` = khoản nộp của đối tác, khoản «Công ty thu» chờ đối chiếu và tiền mặt nhân viên đã thu hộ (ADR-0287), đang chờ Kế toán xác nhận.
 * `nguoiDoiTacGiu` = tiền khách mà người của đối tác (không phải chính bên đặt) đang giữ, chưa nộp về Công ty (`KetQuaCongNo.phiaDoiTacGiu`, bản vá L1): đơn vẫn nợ đủ. `hanTra` / `hetAnHan`: mốc ISO UTC của đơn Trả sau (trống khi chưa có hạn).
 */
export interface DonDoiTacNo {
  orderId: string; maDon: string; partyId: string; ngayDi: string | null;
  /** Mã tài khoản người lập đơn — CHỈ dùng nội bộ (phần «đối tác tự xem» lọc «đơn mình lập»); hàm gom không bao giờ đưa ra đầu ra cho màn. */
  nguoiLapId: string;
  /** Bên đặt đang mang loại «Khách lẻ» và không mang loại đối tác nào khác (máy chủ đọc từ vai đang mở — xem câu `doi_tac_no_orders`). */
  chiKhachLe: boolean;
  traSau: boolean; hanTra: string | null; hetAnHan: string | null;
  phieu: { tong: number; daThu: number; daTraLai: number; conLai: number; thieuMuc: boolean } | null;
  choKeToan: number; nguoiDoiTacGiu: number;
}

/**
 * «Ngày đi gần nhất» của một đối tác (kế hoạch, mục «Sửa sau lượt kiểm» điểm 1): ngày đi SỚM NHẤT trong các đơn CÒN NỢ CHƯA ĐI (`ngayDi` ≥ `homNay`, ngày Việt Nam); mọi đơn còn
 * nợ đều đã đi thì lấy ngày đi MUỘN NHẤT. Đơn mà Tour Đảo cần trả lại và đơn không có ngày đi không được tính; không còn đơn nào như vậy ⇒ null.
 */
export function ngayDiGanNhat(dons: readonly { ngayDi: string | null; conLai: number }[], homNay: string): string | null {
  const ngay = dons.filter((d) => d.conLai > 0 && d.ngayDi !== null).map((d) => d.ngayDi!);
  if (ngay.length === 0) return null;
  const chuaDi = ngay.filter((x) => x >= homNay);
  return chuaDi.length > 0 ? chuaDi.reduce((a, b) => (a < b ? a : b)) : ngay.reduce((a, b) => (a > b ? a : b));
}

/** Ngày trống đứng sau mọi ngày có thật. */
const soNgay = (a: string | null, b: string | null): number => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1);

function hangCua(partyId: string, ten: string, don: DoiTacNoDonDto[], homNay: string): DoiTacNoHangDto {
  const duong = don.filter((d) => d.conLai > 0);
  const cong = (ds: readonly DoiTacNoDonDto[], lay: (d: DoiTacNoDonDto) => number): number => ds.reduce((t, d) => t + lay(d), 0);
  // Trong một hàng: đơn quá hạn trước, rồi ngày đi sớm trước, rồi số còn lại lớn trước; mã đơn để thứ tự không đổi giữa hai lần tải.
  const xep = [...don].sort((a, b) => Number(b.quaHan) - Number(a.quaHan) || soNgay(a.ngayDi, b.ngayDi) || b.conLai - a.conLai || a.maDon.localeCompare(b.maDon));
  return {
    partyId, ten, soDon: don.length,
    no: cong(duong, (d) => d.conLai),
    canTraLai: cong(don.filter((d) => d.conLai < 0), (d) => -d.conLai), // đứng riêng, không trừ vào nợ của đơn khác (đặc tả ví dụ 4)
    traSau: cong(duong.filter((d) => d.traSau), (d) => d.conLai),
    thanhToanNgay: cong(duong.filter((d) => !d.traSau), (d) => d.conLai),
    quaHan: cong(duong.filter((d) => d.quaHan), (d) => d.conLai),
    choXacNhan: cong(don, (d) => d.choXacNhan),
    nguoiDoiTacGiu: cong(don, (d) => d.nguoiDoiTacGiu ?? 0),
    ngayDiGanNhat: ngayDiGanNhat(don, homNay),
    don: xep,
  };
}

/**
 * Gom theo bên đặt. Đơn được hiện: có Phiếu và Công nợ còn lại KHÁC 0. Thứ tự mặc định của hàng: bên có đơn quá hạn trước; rồi ngày đi gần nhất (`ngayDiGanNhat` — sớm trước,
 * không có ngày đứng sau); rồi số nợ lớn; cuối cùng theo tên. Bên đặt mang cờ `chiKhachLe` (chỉ mang loại «Khách lẻ») nằm riêng, KHÔNG vào bốn ô tổng của đối tác (chủ chọn
 * câu 1 — a). «Hôm nay» (để biết đơn nào chưa đi) là NGÀY VIỆT NAM của `bayGio` — tính ngay ở đây bằng `vnToday`, không cắt chuỗi UTC (00:00–07:00 giờ Việt Nam còn là hôm qua theo UTC). Đầu ra dựng TỪNG TRƯỜNG: mã người lập và cờ nội bộ của đơn không bao giờ ra màn.
 */
export function gomDoiTacNo(v: { don: readonly DonDoiTacNo[]; ten: (partyId: string) => string; bayGio: string }): DoiTacNoResponse {
  const homNay = vnToday(new Date(v.bayGio));
  const theoBen = new Map<string, DoiTacNoDonDto[]>();
  const khachLe = new Set(v.don.filter((d) => d.chiKhachLe).map((d) => d.partyId));
  for (const d of v.don) {
    if (!d.phieu || d.phieu.conLai === 0) continue;
    const { tong, daThu, daTraLai, conLai, thieuMuc } = d.phieu;
    const dto: DoiTacNoDonDto = {
      orderId: d.orderId, maDon: d.maDon, ngayDi: d.ngayDi, tong, daThu, conLai, ...(daTraLai !== 0 ? { daTraLai } : {}),
      traSau: d.traSau, hanTra: d.traSau ? d.hanTra : null,
      // Đơn Thanh toán ngay không có «quá hạn» (đặc tả mục 4); đơn mà Tour Đảo cần trả lại có số nợ 0 nên `quaHan` tự trả false.
      quaHan: d.traSau && quaHan({ hanTra: d.hanTra, hetAnHan: d.hetAnHan, bayGio: v.bayGio, no: Math.max(0, conLai) }),
      // «trong đó … chờ Kế toán xác nhận» là một PHẦN của số còn lại ⇒ không vượt số còn lại; đơn Tour Đảo cần trả lại: 0.
      choXacNhan: Math.min(Math.max(0, d.choKeToan), Math.max(0, conLai)),
      ...(d.nguoiDoiTacGiu > 0 ? { nguoiDoiTacGiu: d.nguoiDoiTacGiu } : {}),
      thieuMuc,
    };
    theoBen.set(d.partyId, [...(theoBen.get(d.partyId) ?? []), dto]);
  }
  const hang = [...theoBen].map(([partyId, don]) => hangCua(partyId, v.ten(partyId), don, homNay))
    .sort((a, b) => Number(b.quaHan > 0) - Number(a.quaHan > 0) || soNgay(a.ngayDiGanNhat, b.ngayDiGanNhat) || b.no - a.no || a.ten.localeCompare(b.ten, "vi") || a.partyId.localeCompare(b.partyId));
  const doiTac = hang.filter((h) => !khachLe.has(h.partyId));
  const le = hang.filter((h) => khachLe.has(h.partyId));
  const cong = (ds: readonly DoiTacNoHangDto[], lay: (h: DoiTacNoHangDto) => number): number => ds.reduce((t, h) => t + lay(h), 0);
  /** Bốn ô tổng của một nhóm; `cho` = phần đang chờ Kế toán xác nhận nằm trong từng ô nợ (cộng từ phần chờ đã cắt của từng đơn nên không vượt ô). */
  const tongCua = (ds: readonly DoiTacNoHangDto[]): DoiTacNoTongDto => {
    const don = ds.flatMap((h) => h.don);
    const cho = (loc: (d: DoiTacNoDonDto) => boolean): number => don.filter(loc).reduce((t, d) => t + d.choXacNhan, 0);
    return {
      quaHan: cong(ds, (h) => h.quaHan),
      traSauTrongHan: cong(ds, (h) => h.traSau - h.quaHan),
      thanhToanNgay: cong(ds, (h) => h.thanhToanNgay),
      canTraLai: cong(ds, (h) => h.canTraLai),
      cho: { quaHan: cho((d) => d.quaHan), traSauTrongHan: cho((d) => d.traSau && !d.quaHan), thanhToanNgay: cho((d) => !d.traSau) },
    };
  };
  return { tong: tongCua(doiTac), doiTac, khachLe: { no: cong(le, (h) => h.no), tong: tongCua(le), hang: le } };
}
