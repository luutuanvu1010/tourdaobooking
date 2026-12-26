// Luật THUẦN của mục «Công nợ với Tour Đảo» ở trang «Của tôi» của đối tác (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md, chủ duyệt 24/12/2026). Không I/O.
// KHÔNG có công thức tiền nào: vào là đầu ra THEO ĐƠN của thẻ «Đối tác nợ» (`donNoDoiTac`), cộng bằng CHÍNH hàm gom của thẻ (`gomDoiTacNo`). Việc của tệp: (1) đơn nào thuộc mục của
// người xem, (2) chia nhóm, (3) rút về danh sách trắng của `CongNoCuaToiResponse`.
// KHÔNG AI THẤY SỐ MỚI: đơn thuộc mục ⇔ người xem là đối tác thuần VÀ `xemDuocPhieuCongNo` trả «được» — cùng vị từ với route Phiếu công nợ, dạng tập.
// Import kèm đuôi .ts (bài luật cạnh tệp nạp thẳng bằng Node).
import { apCongTacAnKhach } from "../../shared/an-thong-tin-khach.ts";
import { xemDuocPhieuCongNo } from "../../shared/cong-no-dai-ly.ts";
import type { CongNoCuaToiDonDto, CongNoCuaToiNhomDto, CongNoCuaToiResponse, DoiTacNoDonDto } from "../../shared/contracts.ts";
import type { PermissionHolder } from "../../shared/permissions.ts";
import { trangThaiHan } from "../../shared/tra-sau.ts";
import { gomDoiTacNo, type DonDoiTacNo } from "./doi-tac-no-luat.ts";

/** Người xem: tài khoản và hồ sơ của PHIÊN (không bao giờ từ trình duyệt). */
export type NguoiXemCongNo = Pick<PermissionHolder, "id" | "permissions"> & { partyId: string | null };
/**
 * Tư cách tổ chức của người xem, tính MỘT lần cho cả lời gọi (ADR-0271 Đ2: rời tổ chức là hết). `quanLy` = các tổ chức người xem đang là người quản lý CÓ HIỆU LỰC
 * (`ctx.toChucToiQuanLy`); `dangGan` = mọi tổ chức người xem đang gắn, cả quản lý lẫn thành viên (`ctx.tuCachCuaToi`, các dòng `laToChuc`).
 */
export interface TuCachXem { quanLy: readonly string[]; dangGan: readonly string[] }

/**
 * Đơn này có thuộc mục của người xem không. Dạng TẬP của `xemPhieuToChuc` (orders), khuôn `POST /api/ledger/balances`: người quản lý có hiệu lực ⇒ mọi đơn đứng tên tổ chức; người đang
 * gắn ⇒ đơn chính mình lập; bên đặt là chính mình ⇒ `xemDuocPhieuCongNo` tự nhận. Vế «đối tác thuần» đứng trước: tài khoản vừa là nhân viên vừa giữ quyền Đối tác không có mục này
 * dù mở được Phiếu (đặc tả mục 3 gạch «Quyền») — route cũng chặn bằng cùng luật, ở đây đóng thêm một lớp.
 */
export function donTrongMuc(nguoi: NguoiXemCongNo, tuCach: TuCachXem, d: Pick<DonDoiTacNo, "partyId" | "nguoiLapId">): boolean {
  const laNguoiToChuc = tuCach.quanLy.includes(d.partyId) || (d.nguoiLapId === nguoi.id && tuCach.dangGan.includes(d.partyId));
  return apCongTacAnKhach(nguoi) && xemDuocPhieuCongNo(nguoi, d.partyId, laNguoiToChuc);
}

/** Các bên đặt MÀ đơn của họ có thể thuộc mục (hồ sơ của phiên + tổ chức đang gắn): nơi đọc không tính đơn của đối tác khác. Chỉ thu hẹp việc đọc; đơn nào thuộc mục do `donTrongMuc` quyết. */
export function benDatTrongPhamVi(nguoi: NguoiXemCongNo, tuCach: TuCachXem): Set<string> {
  if (!apCongTacAnKhach(nguoi)) return new Set();
  return new Set([...(nguoi.partyId === null ? [] : [nguoi.partyId]), ...tuCach.quanLy, ...tuCach.dangGan]);
}

/** Rút một dòng của thẻ về danh sách trắng (dựng từng trường: Tổng công nợ, Đã thu, cờ thiếu mức hoa hồng… của thẻ không ra mục). `kemGiu`: xem `CongNoCuaToiDonDto.nguoiDoiTacGiu`. `goc`: đơn đầu vào, để đọc mốc hết ân hạn (thẻ không gửi mốc này). */
const dongDon = (d: DoiTacNoDonDto, kemGiu: boolean, goc: DonDoiTacNo | undefined, bayGio: string): CongNoCuaToiDonDto => ({
  orderId: d.orderId, maDon: d.maDon, ngayDi: d.ngayDi, traSau: d.traSau, hanTra: d.hanTra, quaHan: d.quaHan, conLai: d.conLai, choXacNhan: d.choXacNhan,
  ...(kemGiu && d.nguoiDoiTacGiu ? { nguoiDoiTacGiu: d.nguoiDoiTacGiu } : {}),
  ...(goc?.traSau && trangThaiHan({ hanTra: goc.hanTra, hetAnHan: goc.hetAnHan, bayGio, no: d.conLai }) === "an_han" ? { anHan: { hetLuc: goc.hetAnHan } } : {}),
});

/**
 * Chia các đơn thuộc mục thành nhóm, MỖI NHÓM MỘT TỔNG RIÊNG (không cộng chung): nhóm của chính mình; từng tổ chức mình quản lý (mọi đơn đứng tên tổ chức); từng tổ chức mình là thành
 * viên (chỉ đơn mình lập, `chiDonToiLap`). Mỗi tổ chức đang gắn có một nhóm kể cả khi trống; nhóm của chính mình chỉ trả khi hồ sơ của phiên có ít nhất một đơn, hoặc khi không có nhóm
 * tổ chức nào (kế hoạch «Sửa sau lượt kiểm» mục 5). Số và thứ tự đơn của một nhóm = hàng của bên đặt đó do `gomDoiTacNo` trả trên các đơn thuộc mục.
 * Tiền khách mà người của tổ chức đang giữ: chỉ người quản lý nhận con số; thành viên thì không (đó có thể là tiền người khác giữ).
 */
export function nhomCongNoCuaToi(dons: readonly DonDoiTacNo[], v: { nguoi: NguoiXemCongNo; tuCach: TuCachXem; ten: (partyId: string) => string; bayGio: string }): CongNoCuaToiResponse {
  if (!apCongTacAnKhach(v.nguoi)) return { nhom: [] };
  const trongMuc = dons.filter((d) => donTrongMuc(v.nguoi, v.tuCach, d));
  const theoMa = new Map(trongMuc.map((d) => [d.orderId, d]));
  const nhom = (benDat: string | null, loai: CongNoCuaToiNhomDto["loai"], chiDonToiLap: boolean): CongNoCuaToiNhomDto => {
    const kq = gomDoiTacNo({ don: trongMuc.filter((d) => d.partyId === benDat), ten: v.ten, bayGio: v.bayGio });
    const hang = kq.doiTac[0] ?? kq.khachLe.hang[0]; // mọi đơn cùng một bên đặt ⇒ nhiều nhất MỘT hàng (ở nhóm đối tác hoặc nhóm «Khách lẻ» của thẻ)
    return {
      loai, tenToChuc: loai === "TO_CHUC" && benDat !== null ? v.ten(benDat) : null, chiDonToiLap,
      phaiTra: hang?.no ?? 0, quaHan: hang?.quaHan ?? 0, choXacNhan: hang?.choXacNhan ?? 0, canTraLai: hang?.canTraLai ?? 0, don: (hang?.don ?? []).map((d) => dongDon(d, !chiDonToiLap, theoMa.get(d.orderId), v.bayGio)),
    };
  };
  const minh = v.nguoi.partyId;
  const quanLy = [...new Set(v.tuCach.quanLy)].filter((p) => p !== minh);
  const thanhVien = [...new Set(v.tuCach.dangGan)].filter((p) => p !== minh && !quanLy.includes(p));
  const theoTen = (a: CongNoCuaToiNhomDto, b: CongNoCuaToiNhomDto): number => (a.tenToChuc ?? "").localeCompare(b.tenToChuc ?? "", "vi");
  const toChuc = [...quanLy.map((p) => nhom(p, "TO_CHUC", false)).sort(theoTen), ...thanhVien.map((p) => nhom(p, "TO_CHUC", true)).sort(theoTen)];
  const cuaToi = nhom(minh, "CUA_TOI", false);
  return { nhom: cuaToi.don.length > 0 || toChuc.length === 0 ? [cuaToi, ...toChuc] : toChuc };
}
