// Luật THUẦN của biên nhận (module receipt — ADR-0024 đ1, ADR-0026 đ11; kế hoạch Task 8): dựng `ReceiptDto` theo DANH SÁCH TRẮNG — chép TỪNG trường được
// phép, KHÔNG BAO GIỜ trải đối tượng nguồn (`...order`), nên thêm một trường bí mật vào đơn/sổ sau này không thể tự lọt ra biên nhận. Không I/O.
import { canThuKhach, phaiThuKhach, soVuotTong, tienMatDaThuHo, type KhoanPhiaTourDao } from "../../shared/can-thu-khach.ts";
import type { CompanyDto, MauBienNhan, OrderDetailDto, PhieuCongNoDto, PhieuNopDto, QrThanhToanDto, ReceiptDto, ReceiptPhanDto } from "../../shared/contracts.ts";
import { CAU_CO_KHOAN_CHO, TIEN_TO_NOI_DUNG_DAI_LY } from "../../shared/cong-no-dai-ly.ts";
import { chiaPhanNguoiBan, nguoiBanCuaDong } from "../../shared/chia-phan-nguoi-ban.ts";
import type { BanChup } from "../../shared/hoa-hong-dong.ts";
import { noiDungChuyenKhoan } from "../../shared/noi-dung-chuyen-khoan.ts";
import { trangThaiHienThi } from "../../shared/order-status-label.ts";
import { payloadVietQr } from "../../shared/vietqr.ts";
import { gopPhiDonVaoDichVu } from "./gop-phi-don.ts";

/**
 * Người bán của từng dịch vụ, do route đọc (`phanThuongMaiCuaDon` của orders, SAU `can(`) — chỉ ba trường cần để chia phần. `chup` mang cả mức hoa hồng, a% giá vốn,
 * người hưởng; `ten` mang cả tên người hưởng: hàm dưới CHỈ đọc `cungUng.sellerPartyId` và tên NGƯỜI BÁN, không chép gì khác (bài số lạ ở bien-nhan.test.ts).
 * null = không đọc được (đơn huỷ / vừa biến mất) ⇒ mọi dịch vụ vào phần Tour Đảo.
 */
export interface NguoiBanChoBienNhan {
  chup: readonly BanChup[];
  ten: ReadonlyMap<string, string>;
  congTyChuId: string | null;
}
/** Tiền của biên nhận (billing — một hàm `conLai`). `theoThuCho` = đã trả ròng theo «thu cho ai» của khoản thu (id hồ sơ → số); vắng ⇒ mọi khoản thu cho Tour Đảo. */
export interface TienBienNhan {
  daTra: number;
  conLai: number;
  /** ADR-0116: số giảm sau khi giao (phải thu lúc giao − phải thu hiện hành của billing). Vắng ⇒ 0. */
  giamTru?: number;
  huy?: ReceiptDto["huy"];
  theoThuCho?: ReadonlyMap<string, number>;
}

const TOUR_DAO = "";
/** Phần của đơn mà hàm chia phần cần: đơn đầy đủ của biên nhận, hoặc dòng gọn dựng từ bản đọc nhiều đơn (tien-khach.ts). */
export interface DonChiaPhan {
  status: OrderDetailDto["status"]; giamGiaHieuLuc: number; phiDuaDon: { dong: readonly { lineTotal: number }[] } | null;
  services: readonly { id: string; name: string; items: readonly { lineTotal: number }[] }[];
}
/** Tên «Phí đưa đón» ghi thêm vào phần Tour Đảo của biên nhận (tên màn hình trong bảng tham chiếu). Dòng phí của phiếu công nợ mang tên từng chặng, không dùng hằng này. */
export const TEN_DONG_PHI_DON = "Phí đưa đón";
/**
 * Chia biên nhận theo người bán (ADR-0078 điều 10; đặc tả P5; sổ đại lý đợt 2 Task 8). Luật (Ruling R-80…R-83 sổ thi công):
 *  - Nhóm: người bán của dòng = `cungUng.sellerPartyId` của bản chụp; người bán là công ty chủ, thiếu người bán (MISSING — dòng nhập tay chưa ghi tay), dòng không có
 *    bản chụp (đơn xác nhận trước khi có bảng mức) ⇒ phần Tour Đảo (tới nay mọi dịch vụ đều do Tour Đảo đứng tên bán — ADR-0078 điều 3). Phần Tour Đảo đứng đầu,
 *    rồi nhà cung cấp theo thứ tự dịch vụ trên đơn.
 *  - Giảm giá hiệu lực của đơn trừ vào phần Tour Đảo trước, phần còn lại trừ lần lượt vào các phần sau (R-81) ⇒ Σ `tong` = tổng cộng của đơn.
 *  - Phí đưa đón (Đợt C): vào phần Tour Đảo, giảm giá không trừ vào phí (chủ 15/11, SV-PD-29).
 *  - Đã trả: khoản thu «thu cho» một nhà cung cấp của phần đó tính vào phần đó; mọi khoản khác (không chọn, thu cho công ty, thu cho hồ sơ không còn là người bán
 *    trên đơn, trả lại khách) tính vào phần Tour Đảo. Phần nào nhận quá số phải trả thì phần dư chuyển sang các phần còn thiếu theo thứ tự; dư nữa (khách trả dư)
 *    ghi vào phần đầu (R-82) ⇒ Σ `daTra` = đã trả, Σ `conLai` = còn lại của đơn.
 *  - Giảm sau khi giao (ADR-0116): cùng thứ tự với giảm giá (Tour Đảo trước, phần dư trừ lần lượt) ⇒ Σ `tong` = tổng cộng − giảm trừ; không bao giờ báo khách còn nợ phần đã giảm.
 *  - Đơn huỷ ⇒ không phần nào (biên nhận huỷ đọc `huy`).
 * Không I/O. Không chép mức, tỷ lệ, người hưởng.
 */
export function chiaPhanBienNhan(order: DonChiaPhan, tenCongTy: string, ban: NguoiBanChoBienNhan | null, tien: Pick<TienBienNhan, "daTra" | "theoThuCho" | "giamTru">, tenDongPhanTourDao: readonly string[] | null = null): ReceiptPhanDto[] {
  if (order.status === "cancelled") return [];
  // Nhóm theo người bán + giảm giá trừ vào phần Tour Đảo trước (R-81): MỘT hàm `chiaPhanNguoiBan` — billing dùng cùng hàm cho trần phần của quầy (Ruling R-154).
  const chupCua = new Map((ban?.chup ?? []).map((c) => [c.serviceId, c]));
  // Phí đưa đón (Đợt C, Task 5; SV-PD-26, SV-PD-29): vào phần Tour Đảo, không bị giảm giá; phần Tour Đảo ghi thêm tên «Phí đưa đón» khi đơn có dòng phí.
  const phiDong = order.phiDuaDon?.dong ?? [];
  const phi = phiDong.reduce((t, d) => t + d.lineTotal, 0);
  const ds = chiaPhanNguoiBan(order.services, (s) => nguoiBanCuaDong(chupCua.get(s.id)), (s) => s.items.reduce((t, it) => t + it.lineTotal, 0), order.giamGiaHieuLuc, phi)
    .map((p) => ({
      k: p.nguoiBan ?? TOUR_DAO, dichVu: [...p.dong.map((s) => s.name), ...(p.nguoiBan === null && phiDong.length > 0 ? (tenDongPhanTourDao ?? [TEN_DONG_PHI_DON]) : [])], // ADR-0218 Đ3: khách lẻ gộp ⇒ không chữ «Phí đưa đón», chỉ các dòng «<tên> — đưa đón» của nhà cung cấp khác
      giam: p.giamGia, tong: p.tong, da: 0, sauGiao: 0,
    }));
  if (ds.length === 0) return [];
  let conGiam = tien.giamTru ?? 0;
  for (const p of ds) {
    p.sauGiao = Math.min(conGiam, p.tong);
    p.tong -= p.sauGiao;
    conGiam -= p.sauGiao;
  }
  // Đã trả theo «thu cho ai» (R-82).
  const theo = tien.theoThuCho ?? new Map<string, number>();
  let tienNcc = 0;
  for (const p of ds) {
    if (p.k === TOUR_DAO) continue;
    p.da = Math.max(0, theo.get(p.k) ?? 0);
    tienNcc += p.da;
  }
  const tourDao = ds.find((p) => p.k === TOUR_DAO);
  let du = tien.daTra - tienNcc; // phần của Tour Đảo (gồm khoản thu cho hồ sơ không còn bán gì, trả lại khách); không có phần Tour Đảo ⇒ chuyển hết sang phần khác
  if (tourDao) {
    tourDao.da = du;
    du = 0;
  }
  for (const p of ds) {
    if (p.da > p.tong) {
      du += p.da - p.tong;
      p.da = p.tong;
    } else if (p.da < 0) {
      du += p.da;
      p.da = 0;
    }
  }
  for (const p of ds) {
    if (du <= 0) break;
    const them = Math.min(du, p.tong - p.da);
    p.da += them;
    du -= them;
  }
  if (du > 0) ds[0]!.da += du; // khách trả dư
  for (const p of ds) {
    if (du >= 0) break;
    const bot = Math.min(-du, p.da);
    p.da -= bot;
    du += bot;
  }
  return ds.map((p) => ({
    nguoiBan: p.k === TOUR_DAO ? tenCongTy : (ban?.ten.get(p.k) ?? "Nhà cung cấp"),
    vaiTourDao: p.k === TOUR_DAO ? "nguoi_ban" : "doi_tac_dat_ve",
    dichVu: p.dichVu,
    tong: p.tong,
    giamGia: p.giam,
    ...(p.sauGiao > 0 ? { giamTru: p.sauGiao } : {}),
    daTra: p.da,
    conLai: Math.max(0, p.tong - p.da),
    traTaiQuay: p.k !== TOUR_DAO,
  }));
}

/** Số khách đã trả phía Tour Đảo do billing cấp (`tienKhachTraNhieuDon`) — chỉ các trường ghép cần. */
export interface TraPhiaTourDao { phaiThu: number; conLai: number; giamTru: number; daTra: { tong: number; cho: number }; theoThuCho: ReadonlyMap<string, number>; tienMat: ReadonlyMap<string, KhoanPhiaTourDao>; traTourDao: number; coKhoanQuay: boolean }
/**
 * ADR-0284 Đ5, Đ6 mục 1, Đ7 (lát L4a): ghép số của KHÁCH ở MỘT đơn theo luật sổ mới — `k`, `x` của orders, số đã trả của billing, phần chia theo người bán. `phan` = kết quả
 * `chiaPhanBienNhan` SAU khi đã tính K như một khoản không ghi «thu cho ai» (`daTra` = T + K). MỘT hàm cho biên nhận, trang đơn, «Việc của tôi» và chốt chặn bước chốt (lát L5).
 */
export function ghepTienKhach(i: { k: number; x: number; daHuy: boolean; tra: TraPhiaTourDao; phan: readonly ReceiptPhanDto[]; nhaCungCap: ReadonlySet<string> }) {
  // Tiền mặt ở phần Tour Đảo: bỏ khoản thu cho nhà cung cấp còn bán trên đơn (cùng luật chia phần); khoản thu cho hồ sơ không còn bán gì vẫn thuộc phần Tour Đảo.
  const { m, mCho } = tienMatDaThuHo([...i.tra.tienMat].flatMap(([thuCho, so]) => (i.nhaCungCap.has(thuCho) ? [] : [so])));
  const phanConLai = i.phan.find((p) => !p.traTaiQuay)?.conLai ?? 0;
  return {
    k: i.k, x: i.x, t: i.tra.daTra.tong, tCho: i.tra.daTra.cho, phaiThu: i.tra.phaiThu, daHuy: i.daHuy,
    conPhaiTra: i.daHuy ? 0 : phaiThuKhach({ conLai: i.tra.conLai, k: i.k }),
    vuot: i.daHuy ? 0 : soVuotTong({ phaiThu: i.tra.phaiThu, k: i.k, t: i.tra.daTra.tong }),
    /** Phần của `vuot` mà Tour Đảo phải hoàn khách: khách trả riêng phía Tour Đảo đã quá phải thu (đúng số «khách trả dư» của billing). */
    hoanDu: i.daHuy ? 0 : soVuotTong({ phaiThu: i.tra.phaiThu, k: 0, t: i.tra.daTra.tong }),
    coQuay: i.daHuy ? i.tra.coKhoanQuay : i.phan.some((p) => p.traTaiQuay),
    /** null = đơn huỷ: không thu của khách nữa. */
    canThu: i.daHuy ? null : canThuKhach({ phanConLai, x: i.x, m, mCho }),
  };
}
export type TienKhachCuaDon = ReturnType<typeof ghepTienKhach>;
/** Nhà cung cấp còn bán trên đơn, theo bản chụp (`nguoiBanCuaDong` — cùng luật chia phần). */
export const nhaCungCapTheoChup = (chup: readonly BanChup[]): Set<string> => new Set(chup.flatMap((c) => { const n = nguoiBanCuaDong(c); return n === null ? [] : [n]; }));

/** Mẫu in biên nhận (HD-02-DT): đơn của đối tác khi bên đặt là đối tác HOẶC người lập là Đối tác thuần; còn lại mẫu nội bộ. Luật thuần; các cờ do route đọc.
 * ADR-0251 sửa đổi 2026-12-09: bên đặt «Khách lẻ» trả phí trong tổng (`benDatKhachLe`) in mẫu nội bộ như trước bản 3 (công tắc «Hiện riêng phí» có tác dụng) — trừ khi người lập
 * là Đối tác thuần (đơn của chính đối tác). */
export function mauBienNhan(i: { bookerLaDoiTac: boolean; nguoiLapDoiTacThuan: boolean; benDatKhachLe?: boolean }): MauBienNhan {
  return (i.bookerLaDoiTac && !i.benDatKhachLe) || i.nguoiLapDoiTacThuan ? "doi_tac" : "noi_bo";
}

/**
 * ADR-0251 Q1.2: đơn phí bên đặt trả (`phiBenDatTra`) — phí đưa đón KHÔNG lên giấy gửi khách (biên nhận, ảnh xác nhận): không khối phí, không gộp vào giá, không tên «Phí đưa đón»
 * ở phần Tour Đảo. MỘT chỗ quyết «dòng phí khách thấy», mọi bước dựng biên nhận đọc bản này (không đọc `order.phiDuaDon` riêng). Dấu đã chụp lúc xác nhận, nên đơn dấu 1 mà
 * bên đặt sau này thôi được hưởng (mẫu nội bộ) cũng không gộp phí. Chỉ dùng TRONG luật này — không ra khỏi tệp.
 * ADR-0254 Đ3: `order.chuAnh` = hai câu của điểm đến của đơn do `orders` đọc sẵn (`donChoBienNhan`) — receipt không đọc locations, không thêm cạnh.
 */
const donChoKhach = <T extends OrderDetailDto>(order: T): T => (order.phiBenDatTra ? { ...order, phiDuaDon: null } : order);

export function dungBienNhan(donGoc: OrderDetailDto & { chuAnh: { thuongHieu: string; khauHieu: string } }, company: CompanyDto, tien: TienBienNhan, ban: NguoiBanChoBienNhan | null, nguoiLapDoiTacThuan: boolean, hienRiengPhiDon = false, /** Đơn theo luật sổ mới (`soLuongA`): số của billing để ghép K, R. null = giấy như trước. */ luatMoi: TraPhiaTourDao | null = null): ReceiptDto {
  const order = donChoKhach(donGoc);
  const mau = mauBienNhan({ bookerLaDoiTac: order.bookerLaDoiTac, nguoiLapDoiTacThuan, benDatKhachLe: order.benDatKhachLe });
  // ADR-0218 Đ3: khách lẻ (mẫu nội bộ) gộp phí đưa đón vào giá dịch vụ khi công tắc «Hiện riêng» tắt; tiền của đơn không đổi (`subtotal`, `total`, đã trả, còn lại đọc đúng số cũ).
  const gop = gopPhiDonVaoDichVu(order, mau, hienRiengPhiDon, ban);
  // ADR-0284 Đ5 mục 4: K vào hàm chia phần như một khoản không ghi «thu cho ai», nên các dòng «Phần 1, Phần 2» cộng khớp «Phải thu».
  const phan = chiaPhanBienNhan(order, company.name, ban, luatMoi ? { ...tien, daTra: tien.daTra + order.declaredDeposit } : tien, gop.tenDongPhanTourDao);
  const tk = luatMoi ? ghepTienKhach({ k: order.declaredDeposit, x: order.nhoThuHo ?? 0, daHuy: order.status === "cancelled", tra: luatMoi, phan, nhaCungCap: nhaCungCapTheoChup(ban?.chup ?? []) }) : null;
  return {
    mau,
    company: { name: company.name, taxCode: company.taxCode, address: company.address, hotline: company.hotline, email: company.email },
    orderCode: order.orderCode,
    // Chữ KHÁCH đọc (biên nhận, ảnh gửi khách): đơn nháp luôn «Chờ xác nhận», KHÔNG đi theo nhãn nội bộ «Chưa xác nhận» (ADR-0166 câu 5) — khách không cần biết
    // đơn đã qua bước kiểm vé hay chưa. Cờ `true` cố định; bài `bien-nhan.test.ts` khoá.
    status: trangThaiHienThi({ status: order.status, deliveredAt: order.deliveredAt, completedAt: order.completedAt, dangCho: true }),
    createdAt: order.createdAt,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    customerNote: order.customerNote,
    thuongHieu: order.chuAnh.thuongHieu,
    khauHieu: order.chuAnh.khauHieu,
    services: order.services.map((s) => ({
      name: s.name,
      unit: s.unit,
      pax: { adult: s.pax.adult, child: s.pax.child, senior: s.pax.senior, infant: s.pax.infant },
      departDate: s.departDate,
      departTime: s.departTime,
      pickupTime: s.pickupTime,
      pickupPlace: s.pickupPlace,
      checkinDate: s.checkinDate,
      checkinTime: s.checkinTime,
      checkinPlace: s.checkinPlace,
      // Chỉ CỜ, không chép giá danh mục (ADR-0026 đ11): dòng nhập tay (không có giá danh mục) cũng tính là khác giá công bố.
      giaKhacCongBo: s.items.some((it) => it.catalogPrice === null || it.unitPrice !== it.catalogPrice),
      items: gop.items.get(s.id) ?? s.items.map((it) => ({ description: it.description, detail: it.detail, quantity: it.quantity, unitPrice: it.unitPrice, lineTotal: it.lineTotal })),
    })),
    // Đợt C, Task 5: dòng phí đưa đón của đơn (đơn nháp: «dự kiến», cùng số với tạm tính) — chép TỪNG trường, không mã mức / cấp / vùng.
    phiDuaDon: gop.phiDuaDon,
    phiDuKien: !gop.gop && (order.phiDuaDon?.duKien ?? false) && (order.phiDuaDon?.dong.length ?? 0) > 0,
    ...(gop.dongDuaDonTourDao.length > 0 ? { dongDuaDonTourDao: gop.dongDuaDonTourDao } : {}),
    subtotal: order.subtotal,
    // ADR-0109 QĐ4: dòng "Giảm giá" gửi khách = giảm giá HIỆU LỰC (min(giảm giá, tạm tính hiện hành), máy chủ tính bằng `effectiveMoney`) để Tạm tính − Giảm giá =
    // Tổng cộng; bằng giảm giá đã lưu trừ khi bớt khách làm tạm tính nhỏ hơn. Không suy ngược `subtotal − total` (chỗ tính thứ hai — Hiến chương 5.4).
    discount: order.giamGiaHieuLuc,
    total: order.total,
    ...(tien.giamTru ? { giamTru: tien.giamTru } : {}),
    daTra: tien.daTra,
    conLai: tk ? tk.conPhaiTra : tien.conLai,
    ...(tk ? { tienKhach: { daTraNoiBan: tk.k, canThuCheckin: tk.canThu?.canThu ?? 0, coQuay: tk.coQuay, coTraTourDao: (luatMoi?.traTourDao ?? 0) > 0 } } : {}),
    // ADR-0089 đ9a — chép TỪNG trường (danh sách trắng), không trải đối tượng nguồn.
    huy: tien.huy
      ? { nhom: tien.huy.nhom, daTra: tien.huy.daTra, dangDoiChieu: tien.huy.dangDoiChieu, hoanTruocHuy: tien.huy.hoanTruocHuy, daDuyet: tien.huy.daDuyet, daChi: tien.huy.daChi, daChuyen: tien.huy.daChuyen, daDuyetChuyen: tien.huy.daDuyetChuyen, han: tien.huy.han }
      : null,
    phan,
  };
}

// QR thanh toán (ADR-0108 đ3; đặc tả QR §7). Số tiền trên đường dẫn: chỉ số nguyên dương viết thường (không dấu, không mũ, không số 0 đầu, không khoảng trắng).
const SO_TIEN_QR_RE = /^[1-9]\d{0,12}$/;
export type KiemSoTienQr = { ok: true; soTien: number } | { ok: false; status: 400 | 409; ma: string; cau: string };

/** Thứ tự: đơn đã giao (kể cả đơn lệch cũ còn lại > 0) → hết tiền cần thu → số gõ. Thiếu số ⇒ bằng còn lại. */
export function kiemSoTienQr(i: { daGiao: boolean; conLai: number; soTienRaw: string | null }): KiemSoTienQr {
  if (i.daGiao) return { ok: false, status: 409, ma: "order_delivered", cau: "Đơn đã tới bước Đối tác đã trả đủ — không thu thêm." };
  if (i.conLai <= 0) return { ok: false, status: 409, ma: "nothing_due", cau: "Đơn không còn tiền cần thu." };
  if (i.soTienRaw === null || i.soTienRaw === "") return { ok: true, soTien: i.conLai };
  if (!SO_TIEN_QR_RE.test(i.soTienRaw)) return { ok: false, status: 400, ma: "invalid_input", cau: "Số tiền phải là số nguyên dương (đồng)." };
  const n = Number(i.soTienRaw);
  if (n > i.conLai) return { ok: false, status: 400, ma: "invalid_input", cau: "Số tiền không được lớn hơn số còn lại của đơn." };
  return { ok: true, soTien: n };
}

/** Dựng DTO QR theo DANH SÁCH TRẮNG — chép từng trường. Tài khoản sai dạng (dữ liệu hỏng) ⇒ lỗi, route trả 409. */
export function dungQrThanhToan(i: {
  maDon: string;
  soTien: number;
  conLai: number;
  tk: { congTy: string; nganHang: string; bin: string; soTaiKhoan: string; chuTaiKhoan: string };
  /** ADR-0182 Đ2 mục 2: tiền tố riêng của QR phiếu công nợ (tiền đại lý nộp, «DL»). QR của khách KHÔNG truyền — nội dung giữ y như cũ. */
  tienTo?: string;
}): { ok: true; dto: QrThanhToanDto } | { ok: false; cau: string } {
  const noiDung = (i.tienTo ?? "") + noiDungChuyenKhoan(i.maDon);
  const p = payloadVietQr({ bin: i.tk.bin, soTaiKhoan: i.tk.soTaiKhoan, soTien: i.soTien, noiDung });
  if (!p.ok) return { ok: false, cau: p.loi };
  return {
    ok: true,
    dto: { payload: p.payload, soTien: i.soTien, conLai: i.conLai, maDon: i.maDon, noiDung, congTy: i.tk.congTy, nganHang: i.tk.nganHang, soTaiKhoan: i.tk.soTaiKhoan, chuTaiKhoan: i.tk.chuTaiKhoan },
  };
}

/**
 * ADR-0182 Đ2 mục 2: DTO phiếu công nợ theo DANH SÁCH TRẮNG từ số của «Công nợ đại lý» (billing). Không có hoa hồng hay tỷ lệ; QR chỉ khi Công nợ còn lại > 0 — số trên QR là đúng
 * Công nợ còn lại, nội dung có tiền tố «DL». `tk` null = công ty chưa cài tài khoản (phiếu vẫn hiện số).
 */
export function dungPhieuCongNo(i: {
  maDon: string;
  /** `phiDong` (Đợt C, SV-PD-25; ADR-0203 ĐB3): dòng phí đưa đón đã nằm trong `tong` — MỖI CHẶNG MỘT DÒNG, tên y như biên nhận («Phí đưa đón — chiều đi/về, <khu vực>»), để các
   *  dòng cộng khớp tổng. Dòng mức 0 đồng (`donGia` 0) vẫn in, cờ `mienPhi` (giao diện ghi «Miễn phí»). Vắng / rỗng ⇒ không dòng phí. */
  phieu: { dong: readonly { name: string; hoaHong: number | null; giaDaiLy: number }[]; phiDong?: readonly { ten: string; tien: number; donGia: number }[]; tong: number; daThu: number; conLai: number; /** ADR-0283 Đ7 — chỉ đơn theo luật sổ mới đã qua bước chốt. */ daTraLai?: number };
  hanTra: string | null;
  tk: { congTy: string; nganHang: string; bin: string; soTaiKhoan: string; chuTaiKhoan: string } | null;
  /** ADR-0182 phần B: phần khoản nộp. Số trên QR = `nop.tran` (Đ2 mục 7 — cùng con số với trần Đ2 mục 4); vắng ⇒ như phần A (QR = Công nợ còn lại). */
  nop?: PhieuNopDto;
  /** ADR-0285 Đ2: số văn phòng chọn cho đối tác trả ngay (route đã kiểm 1…trần). Vắng ⇒ QR = trần. */
  soTienQr?: number;
}): { ok: true; dto: PhieuCongNoDto } | { ok: false } {
  const { tong, daThu, conLai } = i.phieu;
  const soQr = i.nop ? i.nop.tran : conLai;
  let qr: QrThanhToanDto | null = null;
  let ghiChuQr: string | null = null;
  if (soQr > 0) {
    if (!i.tk) ghiChuQr = "Công ty chưa cài tài khoản nhận tiền — báo người phụ trách hệ thống.";
    else {
      const q = dungQrThanhToan({ maDon: i.maDon, soTien: i.soTienQr ?? soQr, conLai: soQr, tk: i.tk, tienTo: TIEN_TO_NOI_DUNG_DAI_LY });
      if (!q.ok) return { ok: false };
      qr = q.dto;
    }
  } else if (conLai > 0 && i.nop && i.nop.nopCho + i.nop.congTyCho + (i.nop.nhanVienCho ?? 0) > 0) ghiChuQr = CAU_CO_KHOAN_CHO;
  return {
    ok: true,
    dto: {
      maDon: i.maDon,
      dong: [
        ...i.phieu.dong.map((d) => ({ ten: d.name, giaDaiLy: d.giaDaiLy, thieuMuc: d.hoaHong === null, mienPhi: false })),
        ...(i.phieu.phiDong ?? []).map((d) => ({ ten: d.ten, giaDaiLy: d.tien, thieuMuc: false, mienPhi: d.donGia === 0 })),
      ],
      tong, daThu, conLai, hanTra: i.hanTra, qr, ghiChuQr,
      ...(i.phieu.daTraLai ? { daTraLai: i.phieu.daTraLai } : {}),
      ...(i.nop ? { nop: i.nop } : {}),
    },
  };
}
