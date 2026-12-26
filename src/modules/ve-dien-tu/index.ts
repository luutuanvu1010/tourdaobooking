// Module ve-dien-tu — KHO VÉ ĐIỆN TỬ (ADR-0153, accepted 2026-10-31). Sở hữu `vdt_*`. Route: /api/ve*.
// Phụ thuộc: audit (nhật ký — chỉ số lượng và nhãn nhóm, KHÔNG BAO GIỜ mã vé), catalog (kiểm mã tour qua hàm công bố). Cạnh tới staff / thongbao / orders (chỉ đọc view)
// thêm khi dùng (ADR-0153 Đ1 mục 2). Chiều orders → ve-dien-tu KHÔNG có cạnh: gốc lắp ráp (src/index.ts) tiêm hàm cấp / trả vé vào ctx.
// Module khác CHỈ import từ file này.
import { auditStatement, nguoiLam } from "../audit";
import { clearAttempts, reserveAttempts } from "../auth";
import { coVeTheoMa, danhMucConSong, nguonVeTheoMa, tenDichVuLichSu } from "../catalog";
import { UUID_RE, error, json, kemLocation, readJson } from "../../shared/http";
import { MATRIX, can, holdsPartner, isOffice, passesAdminGate, seesOnlyAssignedOrders, tacNhan } from "../../shared/permissions";
import { route, type AppModule, type Ctx } from "../../shared/router";
import { NGUON_VE, type NguonVe } from "../../shared/nguon-ve.ts";
import { LOAI_NOI_DUNG, bamSha256, dauPhanHoiTepChung, giaiBase64, nhanLoaiTep, taoKhoaNgauNhien, type LoaiTep } from "../../shared/tep-dinh-kem";
import { ngayNgan, vnToday } from "../../shared/vn-date";
import { moVeDuoc } from "../../shared/tra-sau";
import { cauKhoaVe } from "../../shared/ve-cau-khoa.ts";
import { veMoDuocTheoVe } from "../../shared/mo-ve-theo-ve.ts";
import { CAU_HOP_LE, CAU_QUET, canXacNhanQuet, cauChuaThuDu, ketQuaQuet, type VeQuet } from "../../shared/ket-qua-quet.ts";
import { canVe, choDoiTacNop, cuaTheoCongNo, thuDu, vangDoDoiTacNo, NHAN_TINH_TRANG_VE, quyetHuyVe, tinhTrangVe } from "./rules.ts";
import type { CongNoDoiTac } from "../../shared/cong-no-dai-ly.ts";
import { chuanHoaSoSeri } from "../../shared/so-seri-ve.ts";
import { chuaMaHoacSdt } from "../../shared/text-guards.ts"; // ADR-0238 (Task 3): hàm thuần dùng chung với lý do Xoá / Khôi phục — nguyên văn, không đổi hành vi
import { docThamSoLo, khopDieuKien } from "../../shared/loc-dich-vu-kho.ts";
import { sinhMa } from "../../shared/ma-dinh-danh.ts";
import { DANG_TOKEN, bamToken, hanDuongDan, soSanhHangThoiGian, taoToken, trangDaXoaKhach, trangVeKhach } from "./duong-dan-khach.ts";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA } from "../../shared/thung-rac.ts";
import { NHAN_NHOM, NHAN_NHOM_LO, soanCapVe, soanTraVe, veDangGiu, type GhiNhatKy, type NhatKyVe } from "./cap-ve.ts";
import { NGAY_LUU_ANH_LO_HUY, TOI_DA_BYTE_ANH, TOI_DA_DON_XET_CAP_BU, TOI_DA_VE_MOI_DOT, TRAN_LO_MAC_DINH, TRAN_LO_LON_NHAT, tranLoHopLe } from "../../shared/ve-nhap-lo";
import { datVeVaoKho, donHangChoXoa, type VeChuanBi } from "./kho-tep.ts";
import { che4SoCuoi, kiemLo, kiemVeMoi } from "./nhap-lo.ts";
import { bamDaCo, cauBoLo, cauChenLink, cauDemMoLink, cauDoiTranLo, cauRutVeCuaLo, cauThuHoiLink, docCaiDatVe, docHanCuoiCuaDon, docLinkCuaDon, docLinkTheoBam, docLinkTheoId, docVeCuaLink, dsKhoaLoTatCa, dsLoBoDuoc, dsLoTatCa, dsLoTheoId, type LoBoDuoc, dsLoDaHuy, bamDaMo, cauMoAnhVe, docVeLoHuy, maVeDaMo, type LinkKhach, cauChenGiao, cauChenLo, cauChenVe, cauDanhDauLo, conTrongCuaLo, demGiuCuaDon, docChuDon, docTrangThaiDon, docPhanBoDeXem, docPhanBoMoCuaDon, docPhanBoMoKemLo, phanBoConGiu, cauKichHoatLo, cauSuaMaTour, demVeCuaLo, docLo, maVeDaCo, thongKeKho, cauBoLuotQuet, cauChenLuotQuet, coLuotQuet, demLuotDaTinh, docLuotDaTinh, docLuotQuet, docVeQuet } from "./repository.ts";

export { demVeTheoTrangThai } from "./repository.ts";
import { donCuaPhanBo, donDaXoa, donXacNhanConSong } from "./repository.ts";
import { DAU_LOI_HUY_VE, cauBoLoDaCap, cauChanHuyVe, cauChenSoSeri, cauHuyVe, cauRutVeHangNgoaiSauHuy, cauRutVeHangNgoaiSauHuyLo, tongVeTrongLo, cauHuyVeCuaLo, cauThuHoiPhanBoCuaLo, cauThuHoiPhanBoCuaVe, dieuKienLenhHuyLoThang, docVeDeHuy, docVeQuetTheoSeri, donBiTraSuatCuaLo, loTungCap, luotDaDungCuaDon, soSeriConDungDuoc, veCuaDon, veTheoSoSeri, veTrongLo, xemTruocHuyLo, type VeTrongLoRow } from "./repository.ts";
import { daDungTheoDichVuLo, luotDaTinhTheoNgay, nguoiQuetTheoNgay, soVeTourDao, veDaMoCuaDon as docVeDaMoCuaDon, veHangNgoaiDaMoCuaDon as docVeHangNgoaiDaMoCuaDon, soVeDaDungTheoDichVu as docSoVeDaDung, cauChanVeDaDung, cauChanDuoiSoDaDung } from "./repository.ts";
export { cauChanVeDaDung, cauChanDuoiSoDaDung };
/** ADR-0170 Đ3: «đơn có vé đã mở không» (MỌI loại vé) cho gốc lắp ráp tiêm. Không đọc được ⇒ `null` (bên gọi CHẶN, không đoán «chưa mở»). */
export const veDaMoCuaDon = async (db: D1Database, orderId: string): Promise<boolean | null> => {
  try { return await docVeDaMoCuaDon(db, orderId); } catch (e) { console.error("ve_da_mo_loi", orderId, e instanceof Error ? e.name : "loi"); return null; }
};
/** ADR-0175 Đ2.6: «đơn có vé HÃNG NGOÀI đã mở không» — cho cổng huỷ đơn Trả sau còn nợ (văn phòng). Không đọc được ⇒ `null` (cổng chặn 503). */
export const veHangNgoaiDaMoCuaDon = async (db: D1Database, orderId: string): Promise<boolean | null> => {
  try { return await docVeHangNgoaiDaMoCuaDon(db, orderId); } catch (e) { console.error("ve_hang_ngoai_da_mo_loi", orderId, e instanceof Error ? e.name : "loi"); return null; }
};

/**
 * ADR-0238 (ADR-0164 Đ2 «không còn vé đã cấp chưa đóng»): số phân bổ vé ĐANG GIỮ của đơn (`vdt_allocation.released_at IS NULL` — mọi loại vé, đã mở hay chưa) cho gốc lắp ráp tiêm
 * `ctx.donConVeMo` của lệnh Xoá đơn. Luật kiểm dữ liệu R-ORD-XOA-2 (Task 8) phải dùng ĐÚNG định nghĩa này. Lỗi đọc thì NÉM — router đổi thành `null` (lệnh Xoá chặn 503).
 */
export const veDaCapChuaDongCuaDon = (db: D1Database, orderId: string): Promise<number> => demGiuCuaDon(db, orderId);
/** ADR-0238 (vòng sửa 1, I-1): câu gác CHƯA CHẠY cùng định nghĩa, gốc lắp ráp tiêm `ctx.cauChanVeMo` — route Xoá của orders đặt nó TRƯỚC câu chèn dòng Thùng rác trong CÙNG lô. */
export { cauChanXoaVeDaCap } from "./repository.ts";
// ADR-0238 Phần 3 (Task 2): lô vé còn vé chưa dùng chặn Xoá dịch vụ + câu gác cùng hằng — CHỈ gốc lắp ráp gọi.
export { cauGacLoVeTheoDichVu, demLoVeTheoDichVu } from "./repository.ts";

/** ADR-0175 Đ3 mục 3: số khách đã dùng vé theo dòng dịch vụ của đơn (lượt quét DA_TINH chưa bỏ) — chặn sửa số khách xuống dưới số này. Không đọc được ⇒ `null` (bên gọi chặn, không đoán «chưa dùng»). */
export const soVeDaDungTheoDichVu = async (db: D1Database, orderId: string): Promise<Map<string, number> | null> => {
  try { return await docSoVeDaDung(db, orderId); } catch (e) { console.error("ve_da_dung_loi", orderId, e instanceof Error ? e.name : "loi"); return null; }
};

/** Nối nhật ký thật (module audit) vào các hàm soạn câu của cap-ve.ts. Gốc lắp ráp dùng khi tiêm (Task 5). */
export const nhatKyThat = (db: D1Database): GhiNhatKy => (e: NhatKyVe, onlyIf: string) => auditStatement(db, e, onlyIf);
export { NHAN_NHOM, soanCapVe, soanTraVe, veDangGiu };
export { canBangVeTheoSoKhach, capVeChoDon, conThieuVe, dichVuThieuVe, soanTraVeKhiHuy } from "./noi-orders.ts";

const MAX_BYTE_ANH = TOI_DA_BYTE_ANH;
/** Cỡ thân một đợt thêm vé: 10 ảnh × 3 MB base64 + dư. */
const TOI_DA_THAN_DOT = Math.ceil((TOI_DA_VE_MOI_DOT * MAX_BYTE_ANH) / 3) * 4 + 64 * 1024;
const LOAI_ANH: readonly LoaiTep[] = ["jpg", "png"];
/** Danh sách lô bỏ được: đủ cho vài ngày nhập; lô cũ hơn không cần gỡ ở màn này. */
const TOI_DA_DS_LO = 50;
const TOI_DA_DON_MOI_LAN = 50;
/** Trần lô đang áp (ADR-0156 Đ3). Thiếu dòng cấu hình ⇒ mặc định, không bỏ giới hạn. */
const docTranLo = async (db: D1Database): Promise<number> => (await docCaiDatVe(db))?.batch_limit ?? TRAN_LO_MAC_DINH;

/** Ngày `?ngay=` của màn đối chiếu: không có ⇒ hôm nay giờ Việt Nam; có thì phải là ngày thật dạng YYYY-MM-DD, sai ⇒ null. */
const ngayHoi = (request: Request): string | null => {
  const n = new URL(request.url).searchParams.get("ngay");
  if (n === null) return vnToday(new Date());
  const t = /^\d{4}-\d{2}-\d{2}$/.test(n) ? Date.parse(`${n}T00:00:00Z`) : NaN;
  return Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== n ? null : n;
};

/** Giờ Việt Nam «HH:mm ngày dd/MM» của một mốc ISO UTC (câu «Đã dùng lúc …»). */
const gioVn = (iso: string): string => {
  const [ngay, gio] = new Date(Date.parse(iso) + 7 * 3600e3).toISOString().split("T") as [string, string];
  return `${gio.slice(0, 5)} ngày ${ngayNgan(ngay, ngay)}`;
};
const NHAN_GHI_QUET = { DA_TINH: "tính đã dùng", CHI_XEM: "chỉ xem", TU_CHOI: "từ chối" } as const;
/** Người quét tự bỏ lượt trong khoảng này kể từ lúc quét (ADR-0175 Đ3 mục 7); Quản trị, Toàn quyền bất kỳ lúc nào. */
const PHUT_TU_BO_LUOT = 5;
const dauNghin = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const KHONG_QUYEN = () => error(403, "forbidden", "Bạn không có quyền quản lý kho vé điện tử.");
type NguoiHoi = Parameters<typeof can>[0];
/**
 * ADR-0175 Đ1.4: MỘT cửa quyết quyền trên lô theo nguồn của lô. Lô hãng ngoài: `ve.kho.manage`. Lô Tour Đảo: `ve.phat-hanh`; riêng xem số lượng
 * (`chiXem` — GET /api/ve/kho, GET /api/ve/lo) thêm `ve.kho.manage`. Lô đã huỷ và ảnh của nó KHÔNG phải xem số lượng (chiXem = false).
 */
const coQuyenLo = (staff: NguoiHoi, nguon: NguonVe, chiXem = false): boolean =>
  nguon === "HANG_NGOAI" ? can(staff, "ve.kho.manage") : can(staff, "ve.phat-hanh") || (chiXem && can(staff, "ve.kho.manage"));
/** Các nguồn người gọi được thấy ở một danh sách; rỗng ⇒ route trả 403. */
const nguonDuocXem = (staff: NguoiHoi, chiXem: boolean): NguonVe[] => NGUON_VE.filter((n) => coQuyenLo(staff, n, chiXem));
/** ADR-0217 Đ3 (chủ chốt 18/11): huỷ KHÔNG QUAY LẠI ĐƯỢC với vé / lô hãng ngoài đã từng cấp cho đơn cần thêm ô `ve.huy-hang-ngoai` (Quản lý bán hàng, Quản trị — gồm Điều hành chung — và Toàn quyền). Vé và lô Tour Đảo giữ `ve.phat-hanh`. */
const KHONG_QUYEN_HUY_HANG_NGOAI = () => error(403, "forbidden", "Chỉ Quản lý bán hàng, Quản trị hoặc Quản trị hệ thống được huỷ vé hoặc lô vé hãng ngoài đã cấp cho đơn.");
const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy lô vé.");
const BAD_JSON = () => error(400, "invalid_input", "Nội dung gửi lên không hợp lệ.");
/** Số sê-ri mới (ADR-0217 Đ1, Hiến chương 5.26): máy chủ cấp, `crypto.getRandomValues`. Không bí mật. `dung` tránh trùng trong cùng một lần cấp. */
const taoSoSeri = (dung: ReadonlySet<string> = new Set()): string => {
  for (;;) {
    const so = sinhMa("VE", crypto.getRandomValues(new Uint8Array(8)));
    if (!dung.has(so)) return so;
  }
};
/** Chia trang (chủ chốt 18/11): 50 dòng mỗi trang; `?trang=` từ 1, sai ⇒ null. */
const DONG_MOI_TRANG = 50;
const trangHoi = (url: URL): number | null => {
  const t = url.searchParams.get("trang");
  if (t === null) return 1;
  return /^[0-9]{1,6}$/.test(t) && Number(t) >= 1 ? Number(t) : null;
};
const TRANG_SAI = () => error(400, "invalid_input", "Số trang không đúng.");
/** Bốn chữ cuối số sê-ri để xác nhận huỷ vé đã gửi khách: so sau khi đổi chữ hoa, bỏ khoảng trắng. */
const khopBonCuoi = (raw: unknown, soSeri: string): boolean => typeof raw === "string" && raw.replace(/\s+/g, "").toUpperCase() === soSeri.slice(-4);
const SO_SERI_KHONG_DUNG = () => error(400, "invalid_input", "Nhập đúng số sê-ri của vé: VE_ và 8 chữ cái.");
const VE_SO_SERI_KHONG_THAY = () => error(404, "not_found", "Không tìm thấy vé có số sê-ri này.");
/** Lý do huỷ 5–300 ký tự, không chứa số điện thoại hay mã vé (cùng khuôn lý do bỏ lượt quét). null = hợp lệ; còn lại là câu lỗi. */
const kiemLyDoHuy = (raw: unknown): { lyDo: string } | { loi: Response } => {
  const lyDo = typeof raw === "string" ? raw.trim() : "";
  if (lyDo.length < 5 || lyDo.length > 300) return { loi: error(400, "invalid_input", "Hãy ghi lý do huỷ (từ 5 đến 300 ký tự).") };
  if (chuaMaHoacSdt(lyDo)) return { loi: error(400, "invalid_input", "Lý do không được chứa số điện thoại hoặc mã vé.") };
  return { lyDo };
};
const CAU_TU_CHOI_HUY_VE = { ve_da_huy: "Vé này đã huỷ trước đó.", ve_da_dung: "Vé này đã dùng. Hãy bỏ lượt quét trước rồi mới huỷ vé.", ve_hang_ngoai_da_mo: "Vé hãng ngoài đã mở hoặc đã gửi cho khách thì không huỷ được." } as const;
/** Mã phân bổ do D1 sinh (`lower(hex(randomblob(16)))`), không phải UUID. */
const MA_PHAN_BO = /^[0-9a-f]{32}$/;
/** `vdt_ticket.content_kind` lưu kiểu MIME (khi nhập lô); đổi ngược về loại tệp cho `dauPhanHoiTepChung`. Không nhận ra ⇒ PNG (ảnh, không bao giờ loại chạy được). */
const loaiTuMime = (mime: string): LoaiTep => (LOAI_ANH.find((l) => LOAI_NOI_DUNG[l] === mime) ?? "png");
// ---- Đường dẫn khách: đầu phản hồi, 404 duy nhất, giới hạn tốc độ -----------------------------------------------------------------------------------------------
const DAU_KHACH = { "cache-control": "no-store", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin", "referrer-policy": "no-referrer", "x-robots-tag": "noindex, nofollow" } as const;
/** MỘT thân, MỘT bộ đầu cho mọi lý do không thấy (sai token, hết hạn, thu hồi, vé ngoài khoảng) — không phân biệt được từ ngoài. */
const khongThayDuongDan = (): Response => new Response("Không tìm thấy.", { status: 404, headers: { ...DAU_KHACH, "content-type": "text/plain; charset=utf-8" } });
/** CSP của trang khách (không script, chỉ ảnh cùng nguồn) — một nơi cho trang vé và trang 410. */
const CSP_KHACH = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
/**
 * ADR-0238 Đ1, ADR-0164 Đ2 (Trọng tâm soát 3): đường dẫn ĐÚNG của đơn đang ở Thùng rác ⇒ 410 + trang một câu «Dữ liệu này đã bị xoá» (không tên khách, dịch vụ, mã đơn). Đứng SAU
 * kiểm token (sai / hết hạn / thu hồi vẫn CÙNG 404 — không dò được) và TRƯỚC mọi câu ghi (đếm lượt mở, dấu lộ) và mọi lần đọc kho.
 */
const daXoaDuongDan = (): Response => new Response(trangDaXoaKhach(), { status: HTTP_DA_XOA, headers: { ...DAU_KHACH, "content-type": "text/html; charset=utf-8", "content-security-policy": CSP_KHACH } });
/** Giới hạn tốc độ chống dò token: mỗi lần gọi đặt chỗ theo địa chỉ và theo tổng; thành công thì TRẢ chỗ (chỉ lần sai tính). Vượt ⇒ 429 (không phân biệt token đúng / sai). */
const HAN_MUC_IP = 20;
const HAN_MUC_TONG = 400;
async function mocDuongDanKhach(env: Env, request: Request, token: string): Promise<{ loi: Response; link?: undefined; tra?: undefined } | { loi?: undefined; link: LinkKhach; tra: () => Promise<void> }> {
  const ip = (request.headers.get("cf-connecting-ip") ?? "khong-ro").slice(0, 64);
  const chan = await reserveAttempts(env.DB, [{ key: `vekhach:ip:${ip}`, max: HAN_MUC_IP }, { key: "vekhach:tong", max: HAN_MUC_TONG }]);
  if (!chan.allowed) return { loi: new Response("Thử lại sau ít phút.", { status: 429, headers: { ...DAU_KHACH, "content-type": "text/plain; charset=utf-8", "retry-after": String(chan.retryAfterSeconds) } }) };
  if (!DANG_TOKEN.test(token)) return { loi: khongThayDuongDan() };
  const bam = await bamToken(token);
  const link = await docLinkTheoBam(env.DB, bam);
  const hopLe = link !== null && soSanhHangThoiGian(link.token_hash, bam) && link.revoked_at === null && link.expires_at >= new Date().toISOString();
  if (!hopLe) return { loi: khongThayDuongDan() };
  return { link, tra: () => clearAttempts(env.DB, null, chan.ids) };
}
const DON_KHONG_THAY = () => error(404, "not_found", "Không tìm thấy đơn.");
const VE_KHONG_THAY = () => error(404, "not_found", "Không tìm thấy vé.");
const KHONG_QUYEN_GUI = () => error(403, "forbidden", "Bạn không có quyền xem hoặc gửi vé của đơn này.");
/** ADR-0170 Đ2 mục 5, Q-07: câu chọn ở MỘT hàm thuần `cauKhoaVe` (`src/shared/ve-cau-khoa.ts`), dùng chung với `web/ve-don.ts`. Mã lỗi giữ `chua_thu_du`. */
const CHUA_THU_DU = (t: Parameters<typeof choDoiTacNop>[0], nguoiXemLaDoiTac: boolean, nguoiLapCamTien: boolean) =>
  error(403, "chua_thu_du", cauKhoaVe({ traSauQuaHan: false, nguoiXemLaDoiTac, choDoiTacNop: choDoiTacNop(t), nguoiLapCamTien }));
/**
 * ADR-0170 Đ1: sáu route vé qua cổng `orders` nên Hướng dẫn viên, Thực tập vào được cổng; tài khoản KHÔNG có ô `ve.cap.send` nào khác `none` nhận 403 NGAY, trước khi tra đơn
 * (cùng một mã dù mã đơn có tồn tại hay không — như cổng `office` trước đây). `GET /api/ve/don` còn cho văn phòng (Kế toán xem số lượng, không có ô gửi).
 */
const coOGuiVe = (staff: { permissions: readonly string[] }): boolean => staff.permissions.some((p) => (MATRIX["ve.cap.send"] as Record<string, string>)[p] !== undefined && (MATRIX["ve.cap.send"] as Record<string, string>)[p] !== "none");
const chanNeuKhongCoO = (staff: Parameters<typeof isOffice>[0], choVanPhong = false): Response | null => (coOGuiVe(staff) || (choVanPhong && isOffice(staff)) ? null : KHONG_QUYEN_GUI());
type TienVe = { daThu: number; phaiThu: number; choNop?: number; choXacNhan?: number; traSau?: { hanTra: string | null; hetAnHan: string | null; no: number } | null; /** Quyết định A: Phiếu công nợ của đơn thuộc Đ1. */ congNoDoiTac?: CongNoDoiTac | null } | null;
/** Dữ kiện của MỘT đơn cho cổng mở vé: tiền (billing), trạng thái đơn (view của orders), diện đối tác (hàm tiêm; không đọc được ⇒ coi là diện đối tác — ADR-0175 Đ2.2). */
type DonVe = { tien: TienVe; trangThai: string | null; dienDoiTac: boolean };
const docDonVe = async (db: D1Database, ctx: Pick<Ctx, "tienDonVe" | "dienDoiTacCuaDon">, orderId: string): Promise<DonVe> => {
  const [tien, trangThai, dien] = await Promise.all([ctx.tienDonVe(orderId), docTrangThaiDon(db, orderId), ctx.dienDoiTacCuaDon(orderId)]);
  return { tien, trangThai, dienDoiTac: dien === null || dien.doiTacLap || dien.benDatDoiTac };
};
/** Cổng tiền hiện hành (ADR-0168 Đ3 mục 1, ADR-0172 Đ3 mục 3): đơn Trả trước phải thu đủ; đơn Trả sau mở trước, trừ khi HẾT ÂN HẠN còn nợ mà vé CHƯA mở (`veDaMo`). */
const moTheoTien = (d: DonVe, veDaMo: boolean): boolean => moVeDuoc({ thuDu: thuDu(d.tien), traSau: d.tien?.traSau ?? null, veDaMo, bayGio: new Date().toISOString() });
/**
 * MỘT cửa quyết MỘT vé có mở được không (ADR-0175 Đ2.1): theo nguồn của lô — vé hãng ngoài đúng cổng tiền như trước, vé Tour Đảo mở từ lúc xác nhận trừ diện đối tác
 * (`veMoDuocTheoVe`). Mọi route vé, KỂ CẢ hai route công khai của đường dẫn khách (ADR-0171 Đ2), chỉ hỏi hàm này hoặc `locVeMoDuoc`.
 */
const veMoDuoc = (d: DonVe, v: { nguon: NguonVe; daMo: boolean }): boolean => veMoDuocTheoVe(v, { trangThai: d.trangThai, dienDoiTac: d.dienDoiTac, moTheoTien: moTheoTien(d, v.daMo) });
/**
 * Lọc vé mở được của một danh sách (ADR-0175 Đ2.5 — đơn có cả hai loại vé chưa thu đủ thì KHÔNG đóng dấu lộ lên vé hãng ngoài). Vé hãng ngoài giữ ĐÚNG luật cũ của danh sách:
 * cả nhóm cùng qua hoặc cùng không, `veDaMo` = mọi vé hãng ngoài của danh sách đã mở. Vé Tour Đảo xét từng vé.
 */
const locVeMoDuoc = <T extends { nguon: NguonVe; lo: boolean }>(d: DonVe, ds: readonly T[]): T[] => {
  const hangNgoai = ds.filter((p) => p.nguon === "HANG_NGOAI");
  const hangNgoaiQua = hangNgoai.length > 0 && veMoDuoc(d, { nguon: "HANG_NGOAI", daMo: hangNgoai.every((p) => p.lo) });
  return ds.filter((p) => (p.nguon === "HANG_NGOAI" ? hangNgoaiQua : veMoDuoc(d, { nguon: p.nguon, daMo: p.lo })));
};
/**
 * Q-07 (Task 3.2 Đợt 3): người xem giữ quyền Đối tác, CHÍNH họ lập đơn, còn số chờ nộp (`choNop > 0`) và đơn chưa huỷ. Tính ở máy chủ, giao diện chỉ nhận cờ.
 * Đơn huỷ dùng trạng thái của view `orders` đã đọc trong `docDonVe` (không thêm `daHuy` vào `tienDonVe` của billing: cùng một dữ kiện, khỏi đọc hai nơi).
 * Quyết định A Đ5 (câu 2, phương án a — dùng lại câu «Vé mở sau khi Công ty ghi nhận bạn đã nộp tiền.»): đơn có cửa theo công nợ (`cuaTheoCongNo`) thì cờ là «người lập giữ quyền
 * Đối tác, đơn chưa huỷ, đối tác CHƯA hết nợ» (`choDoiTacNop` của các đơn đó = đang khoá) — không đọc `choNop` (số của sổ bán lẻ; đơn mà sổ không ghi tiền khách vẫn phải ra
 * đúng câu). Người giữ quyền Đối tác xem đơn không do mình lập (không phải «bạn» của câu) giữ câu trung tính «Công ty chưa xác nhận đã nhận đủ tiền…» như trước.
 * Không gọi hàm `thuDu` ở đây: cửa mở vé chỉ có MỘT nơi so (`moTheoTien` — hàng rào tĩnh ở xem-giao-ve.test.ts).
 */
const nguoiLapCamTien = (staff: Parameters<typeof holdsPartner>[0] & { id: string }, chu: string, d: DonVe): boolean =>
  holdsPartner(staff) && chu === staff.id && d.trangThai !== "cancelled" && (cuaTheoCongNo(d.tien) ? choDoiTacNop(d.tien) : (d.tien?.choNop ?? 0) > 0);
/** Câu khoá: đơn Trả sau quá hạn có câu riêng (mã `tra_sau_qua_han`); đơn Trả trước theo `cauKhoaVe` (mã `chua_thu_du`). */
const CHUA_MO_VE = (d: DonVe, staff: Parameters<typeof nguoiLapCamTien>[0], chu: string) =>
  d.tien?.traSau
    ? error(403, "tra_sau_qua_han", cauKhoaVe({ traSauQuaHan: true, nguoiXemLaDoiTac: holdsPartner(staff), choDoiTacNop: false, nguoiLapCamTien: false }))
    : CHUA_THU_DU(d.tien, holdsPartner(staff), nguoiLapCamTien(staff, chu, d));
const mocLoHuy = (): string => new Date(Date.now() - NGAY_LUU_ANH_LO_HUY * 864e5).toISOString();
/**
 * ADR-0238 Đ1 (Task 6): ảnh vé KHÔNG còn phân bổ đang giữ. Phân bổ của đơn đang ở Thùng rác (lệnh Xoá đòi mọi vé đã trả — ADR-0164 Đ2) ⇒ 410 cho người từng xem được (cùng cổng
 * chủ đơn → `ve.cap.send` như đường thường: ai bị chặn ở cổng đó vẫn nhận ĐÚNG mã cũ, không dò được); Toàn quyền và mọi trường hợp khác ⇒ 404 như cũ (vé đã trả, không còn ảnh).
 */
async function anhVeDonDaXoa(db: D1Database, staff: Parameters<typeof can>[0], allocationId: string, isAssigned: (orderId: string) => Promise<boolean>): Promise<Response> {
  const orderId = await donCuaPhanBo(db, allocationId);
  if (orderId === null || !(await donDaXoa(db, orderId))) return VE_KHONG_THAY();
  const [chu, assigned] = await Promise.all([docChuDon(db, orderId), isAssigned(orderId)]);
  if (chu === null) return VE_KHONG_THAY();
  if (!can(staff, "ve.cap.send", { ownerId: chu, assigned })) return KHONG_QUYEN_GUI();
  return can(staff, "data.restore") ? VE_KHONG_THAY() : error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA);
}
const VE_DA_NHAP_LAI = () => error(409, "ve_da_nhap_lai", "Vé này đã được nhập lại vào kho nên không mở được ảnh cũ.");
const KHO_CHUA_BAT = () => error(503, "storage_unavailable", "Kho vé điện tử chưa được bật. Vui lòng báo người phụ trách hệ thống.");

/** Tác nhân tự động của việc dọn ảnh vé (ADR-0186 Đ1): chỉ Cron dùng; giữ đúng ô `ve.kho.purge`, không có nút hay route nào cho người. */
const DON_ANH_VE = tacNhan("DON_ANH_VE");

/**
 * Cron ở gốc lắp ráp: xoá ảnh ở hàng «chờ xoá» đã quá hạn lưu, dưới tác nhân DON_ANH_VE (ADR-0186). Tắt kho thì không làm gì. Lượt có xoá ghi MỘT dòng nhật ký
 * «Xoá ảnh vé hết hạn lưu» mang mã tác nhân — chỉ số ảnh, không mã vé, không khoá kho (ADR-0186 Đ4). KHÔNG BAO GIỜ NÉM, để lỗi ở đây không kéo theo việc định kỳ khác.
 */
export async function donHangChoXoaVe(env: Pick<Env, "DB"> & { VE_DIEN_TU?: R2Bucket }): Promise<void> {
  if (!env.VE_DIEN_TU) return;
  const daXoa = await donHangChoXoa(env.DB, env.VE_DIEN_TU, DON_ANH_VE, TOI_DA_DON_MOI_LAN, () => new Date().toISOString()); // lỗi ở đây NÉM: gốc lắp ráp bắt và báo thư (Đợt 2 sau kiểm toán)
  if (daXoa === 0) return;
  try {
    await auditStatement(env.DB, { ...nguoiLam(DON_ANH_VE), action: "ve_xoa_anh_het_han", at: new Date().toISOString(), targetType: "system", targetId: "ve-dien-tu", detail: `${daXoa} ảnh` }).run();
  } catch (e) {
    console.error(JSON.stringify({ level: "error", event: "ve_dien_tu_nhat_ky_xoa_anh_loi", loi: e instanceof Error ? e.name : "unknown" }));
  }
}

/** Một lô không quá `TRAN_LO_LON_NHAT` vé nên không quá ngần ấy đơn bị trả suất khi huỷ lô: xét hết, không để đơn nào bị trả suất mà không được cấp thay hay ghi nhật ký. */
const TOI_DON_THAY_MOI_LENH = TRAN_LO_LON_NHAT;
/** ADR-0217 Đ3 mục 4: sau khi trả suất, chạy lại đường cấp vé sẵn có cho từng đơn (cùng dịch vụ, cùng loại khách, lô đúng nguồn). Nuốt lỗi như mọi đường cấp (thiếu vé suy ra lúc đọc). Trần `TOI_DON_THAY_MOI_LENH` = trần lô lớn nhất: một lô không có quá ngần ấy suất nên không đơn nào bị bỏ sót. */
async function capVeThayChoDon(db: D1Database, capVe: Ctx["capVeSauXacNhan"], donIds: readonly string[]): Promise<{ daXet: number; conNua: boolean; donSong: ReadonlySet<string> }> {
  const xet = donIds.slice(0, TOI_DON_THAY_MOI_LENH);
  // ADR-0153 (kho vé chỉ đọc dòng dịch vụ ĐÃ XÁC NHẬN): chỉ cấp thay cho đơn đang xác nhận, không ở Thùng rác. Đơn đã huỷ / rút xác nhận mà còn vé giữ thừa (lô huỷ nuốt lỗi soạn câu
  // trả vé — `traVeKhiHuy` ở src/index.ts) chỉ bị trả suất, không giữ thêm vé (báo cáo xoá nhiều đơn 2026-12-06 mục 4). Không đọc được trạng thái ⇒ không cấp thay, báo `conNua`
  // để màn hình nhắc cấp tay (đường cấp tay `/api/ve/cap` tự đòi đơn đã xác nhận).
  let donSong: ReadonlySet<string>;
  try { donSong = await donXacNhanConSong(db, xet); } catch (e) { console.error("ve_cap_thay_loi", "trang_thai_don", e instanceof Error ? e.name : "loi"); return { daXet: 0, conNua: donIds.length > 0, donSong: new Set() }; }
  let loi = 0;
  for (const orderId of xet) { if (!donSong.has(orderId)) continue; try { await capVe(orderId); } catch (e) { loi++; console.error("ve_cap_thay_loi", orderId, e instanceof Error ? e.name : "loi"); } }
  // Đơn mà lời gọi cấp ném lỗi KHÔNG được coi là đã xét: báo `conNua` để giao diện bảo cấp tay (đừng để lỗi nuốt im lặng như lỗi trần 30 cũ). Đơn không còn sống: đã xét, cố ý bỏ qua.
  return { daXet: xet.length - loi, conNua: donIds.length > xet.length || loi > 0, donSong };
}
/** Một dòng vé cho màn kho: số sê-ri, hạn, tình trạng. KHÔNG mã vé, KHÔNG khoá kho. Mã đơn chỉ khi người xem có `order.view` trên đơn đó (`maDon` do gốc lắp ráp tính theo quyền). */
const dongVeTrongLo = (r: VeTrongLoRow, maDon: Map<string, string>, tenNguoi: Map<string, string>) => {
  const tt = tinhTrangVe({ nguon: r.nguon, trangThai: r.ve_status, coPhanBoMo: r.co_phan_bo === 1, daLo: r.da_lo === 1, daDung: r.da_dung === 1 });
  const ma = r.order_id && r.order_service_id ? maDon.get(`${r.order_id}|${r.order_service_id}`) : undefined;
  return { soSeri: r.so_seri, tuNgay: r.valid_from, denNgay: r.valid_to, tinhTrang: tt, nhan: NHAN_TINH_TRANG_VE[tt], ...(ma ? { maDon: ma } : {}),
    // Vé đã huỷ (ADR-0217): giờ huỷ, người huỷ, lý do, và còn nhập lại được không. KHÔNG mã vé.
    // Vé hãng ngoài còn sống chưa từng giữ cho đơn: huỷ nhầm thì nhập lại được (giao diện nói trong hộp xác nhận).
    ...(!r.voided_at && r.nguon === "HANG_NGOAI" ? { nhapLaiNeuHuy: r.tung_giu === 0 } : {}),
    ...(r.voided_at ? { huyLuc: r.voided_at, huyBoi: (r.voided_by ? tenNguoi.get(r.voided_by) : null) ?? null, lyDoHuy: r.void_reason, nhapLai: r.withdrawn_at === null ? "KHONG_NHAP_LAI_DUOC" : r.da_nhap_lai === 1 ? "DA_NHAP_LAI" : "NHAP_LAI_DUOC" } : {}) };
};
async function tenNguoiHuy(nhan: Ctx["nhanNhanVien"], ds: readonly VeTrongLoRow[]): Promise<Map<string, string>> {
  const ids = [...new Set(ds.flatMap((r) => (r.voided_by ? [r.voided_by] : [])))];
  return ids.length === 0 ? new Map() : ((await nhan(ids)) ?? new Map());
}
async function maDonChoNguoiXem(donChoQuet: Ctx["donChoQuet"], staffId: string, ds: readonly VeTrongLoRow[]): Promise<Map<string, string>> {
  const cap = new Map<string, [string, string]>();
  for (const r of ds) if (r.order_id && r.order_service_id) cap.set(`${r.order_id}|${r.order_service_id}`, [r.order_id, r.order_service_id]);
  const kq = new Map<string, string>();
  await Promise.all([...cap.entries()].map(async ([k, [o, sv]]) => { const d = await donChoQuet(o, sv, staffId); if (d?.maDon) kq.set(k, d.maDon); }));
  return kq;
}

export const veDienTuModule: AppModule = {
  name: "ve-dien-tu",
  routes: [
    // Thống kê kho (tiêu chí D5): theo dịch vụ + nhóm khách; chỉ ĐẾM, không mã vé, không khoá kho.
    route("GET", "/api/ve/kho", "office", async ({ env, staff }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN(); // cửa thô; từng nguồn lọc tiếp bằng nguonDuocXem
      const nguon = nguonDuocXem(staff, true);
      if (nguon.length === 0) return KHONG_QUYEN();
      const hom = new Date();
      const homNay = vnToday(hom);
      const hanSap = vnToday(new Date(hom.getTime() + 7 * 24 * 3600 * 1000));
      const dong = await thongKeKho(env.DB, homNay, hanSap, nguon);
      const ten = await tenDichVuLichSu(env.DB, [...new Set(dong.map((d) => d.catalog_code))]); // sổ vé: tên cho lịch sử, kể cả dịch vụ đã xoá (ruling 22)
      return json({
        tranLo: await docTranLo(env.DB),
        kho: dong.map((d) => ({
          catalogCode: d.catalog_code,
          tenDichVu: ten.get(d.catalog_code) ?? null,
          nhomKhach: d.pax_group,
          nguon: d.source,
          conTrong: d.con_trong ?? 0,
          sapHetHan: d.sap_het_han ?? 0,
          daGiu: d.da_giu ?? 0,
          daGiao: d.da_giao ?? 0,
        })),
      });
    }),

    // Trần lô (ADR-0156 Đ3): chỉ Toàn quyền đọc và đổi ở đây; trang nhập lô đọc trần qua GET /api/ve/kho (ô ve.kho.manage).
    route("GET", "/api/ve/cai-dat", "admin", async ({ env, staff }) => {
      if (!can(staff, "settings.ops")) return error(403, "forbidden", "Chỉ người phụ trách hệ thống được xem cài đặt vé điện tử.");
      const r = await docCaiDatVe(env.DB);
      return json({ tranLo: r?.batch_limit ?? TRAN_LO_MAC_DINH, version: r?.version ?? 0 });
    }),

    route("PUT", "/api/ve/cai-dat", "admin", async ({ request, env, staff }) => {
      if (!can(staff, "settings.ops")) return error(403, "forbidden", "Chỉ người phụ trách hệ thống được đổi cài đặt vé điện tử.");
      const body = await readJson(request);
      const version = body?.version;
      if (!body || !Number.isInteger(version)) return error(400, "invalid_input", "Thiếu phiên bản cài đặt đang xem — tải lại trang.");
      if (!tranLoHopLe(body.tranLo)) return error(400, "invalid_input", "Số vé tối đa mỗi lô phải là số nguyên từ 1 đến 200.");
      const cu = await docCaiDatVe(env.DB);
      if (!cu || cu.version !== version) return error(409, "stale", "Cài đặt vừa được người khác đổi — tải lại để xem bản mới.");
      const at = new Date().toISOString();
      const [doi] = await env.DB.batch([
        cauDoiTranLo(env.DB, { tranLo: body.tranLo, version: version as number, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_doi_tran_lo", at, targetType: "system", targetId: "ve-dien-tu", detail: `Số vé tối đa mỗi lô: ${cu.batch_limit} → ${body.tranLo}` }, "changes() > 0"),
      ]);
      if (!doi || doi.meta.changes === 0) return error(409, "stale", "Cài đặt vừa được người khác đổi — tải lại để xem bản mới.");
      return json({ tranLo: body.tranLo, version: (version as number) + 1 });
    }),

    // Các lô còn huỷ được (ADR-0156 Đ2 mục 3): đang dở hoặc đã vào kho nhưng chưa vé nào từng được giữ chỗ. Chỉ nhãn và số đếm, không mã vé, không khoá kho.
    // `?tatCa=1` (ADR-0217 Phần B): thêm cả lô ĐÃ cấp, mỗi lô kèm `daCap`; mặc định giữ nguyên.
    // Bộ lọc của màn Kho vé (kế hoạch 16 việc 21/11, Việc 4), chỉ đi cùng `tatCa=1`: `ma=` (chỉ các mã) hoặc `boMa=` (trừ các mã — nhóm «Chưa phân loại») và `tim=` (không phân biệt dấu:
    // tên dịch vụ, mã, tên in trên vé). Lọc TRƯỚC khi chia trang bằng luật chung `khopDieuKien`; nguồn vé được xem giữ nguyên `nguonDuocXem` — bộ lọc chỉ thu hẹp.
    route("GET", "/api/ve/lo", "office", async ({ env, staff, url }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN(); // cửa thô; từng nguồn lọc tiếp bằng nguonDuocXem
      const nguon = nguonDuocXem(staff, true);
      if (nguon.length === 0) return KHONG_QUYEN();
      const tatCa = url.searchParams.get("tatCa") === "1";
      const trang = tatCa ? trangHoi(url) : 1;
      if (trang === null) return TRANG_SAI();
      const loc = tatCa ? docThamSoLo(url.searchParams) : null;
      if (loc === "sai") return error(400, "invalid_input", "Bộ lọc không đúng: mã dịch vụ sai dạng hoặc chữ tìm quá dài. Tải lại trang rồi lọc lại.");
      let lay: (LoBoDuoc & { da_cap?: number })[];
      let tenLoc: Map<string, string> | null = null;
      let conSauLoc: boolean | null = null; // nhánh lọc: «còn trang sau» tính trên danh sách đã lọc, không phụ thuộc lô vừa huỷ giữa hai câu
      if (loc) {
        const khoa = await dsKhoaLoTatCa(env.DB, nguon);
        tenLoc = await tenDichVuLichSu(env.DB, [...new Set(khoa.map((k) => k.catalog_code))]);
        const ten = tenLoc;
        const khop = khoa.filter((k) => khopDieuKien({ ma: k.catalog_code, chu: [ten.get(k.catalog_code), k.printed_name] }, loc));
        conSauLoc = khop.length > trang * DONG_MOI_TRANG;
        lay = await dsLoTheoId(env.DB, khop.slice((trang - 1) * DONG_MOI_TRANG, trang * DONG_MOI_TRANG).map((k) => k.id), nguon);
      } else {
        lay = tatCa ? await dsLoTatCa(env.DB, DONG_MOI_TRANG + 1, nguon, (trang - 1) * DONG_MOI_TRANG) : await dsLoBoDuoc(env.DB, TOI_DA_DS_LO, nguon);
      }
      const coTrangSau = tatCa && (conSauLoc ?? lay.length > DONG_MOI_TRANG);
      const ds = tatCa ? lay.slice(0, DONG_MOI_TRANG) : lay;
      const ten = tenLoc ?? (await tenDichVuLichSu(env.DB, [...new Set(ds.map((d) => d.catalog_code))]));
      return json({
        lo: ds.map((d) => ({ loId: d.id, catalogCode: d.catalog_code, tenDichVu: ten.get(d.catalog_code) ?? null, nhomKhach: d.pax_group, tenSanPham: d.printed_name, nguon: d.source, trangThai: d.status, soVe: d.so_ve, taoLuc: d.created_at, ...(tatCa ? { daCap: d.da_cap === 1 } : {}) })),
        ...(tatCa ? { trang, coTrangSau } : {}),
      });
    }),

    // Lô đã huỷ gần đây (chủ quyết 2/11/2026): để tra cứu; chỉ 4 số cuối mã, không khoá kho. Ảnh mở bằng hai route dưới: mở lần đầu thì khoá hẳn vé, vì ảnh mang QR dùng được như vé thật.
    route("GET", "/api/ve/lo-da-huy", "office", async ({ env, staff, nhanNhanVien }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN(); // cửa thô; từng nguồn lọc tiếp bằng nguonDuocXem
      const nguon = nguonDuocXem(staff, false);
      if (nguon.length === 0) return KHONG_QUYEN();
      const dong = await dsLoDaHuy(env.DB, mocLoHuy(), TOI_DA_DS_LO, nguon);
      const ten = await tenDichVuLichSu(env.DB, [...new Set(dong.map((d) => d.catalog_code))]);
      const nguoi = await nhanNhanVien([...new Set(dong.flatMap((d) => (d.huy_boi ? [d.huy_boi] : [])))]);
      const lo = new Map<string, { loId: string; catalogCode: string; tenDichVu: string | null; nhomKhach: string; tenSanPham: string; huyLuc: string; huyBoi: string | null; ve: { veId: string; duoiMa: string; tuNgay: string; denNgay: string; trangThaiAnh: "CHUA_MO" | "DA_MO" | "DA_NHAP_LAI" | "HET_ANH" }[] }>();
      for (const d of dong) {
        let l = lo.get(d.id);
        if (!l) lo.set(d.id, (l = { loId: d.id, catalogCode: d.catalog_code, tenDichVu: ten.get(d.catalog_code) ?? null, nhomKhach: d.pax_group, tenSanPham: d.printed_name, huyLuc: d.huy_luc, huyBoi: (d.huy_boi && nguoi?.get(d.huy_boi)) || null, ve: [] }));
        l.ve.push({ veId: d.ve_id, duoiMa: d.duoi_ma, tuNgay: d.valid_from, denNgay: d.valid_to, trangThaiAnh: d.r2_deleted_at ? "HET_ANH" : d.opened_at ? "DA_MO" : d.da_nhap_lai ? "DA_NHAP_LAI" : "CHUA_MO" });
      }
      return json({ hanLuuNgay: NGAY_LUU_ANH_LO_HUY, lo: [...lo.values()] });
    }),

    // Mở ảnh vé của lô đã huỷ (chủ quyết 2/11/2026): khoá hẳn vé rồi mới xem được, để không có chuyện gửi ảnh cho khách A rồi nhập lại bán cho khách B. Hỏi kho TRƯỚC khi khoá: kho hỏng hay mất ảnh thì không làm mất vé.
    route("POST", "/api/ve/lo-da-huy/:veId/mo", "office", async ({ env, staff, params }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const kho = env.VE_DIEN_TU;
      if (!kho) return KHO_CHUA_BAT();
      const veId = params.veId ?? "";
      if (!UUID_RE.test(veId)) return VE_KHONG_THAY();
      const moc = mocLoHuy();
      const ve = await docVeLoHuy(env.DB, veId, moc);
      if (!ve) return VE_KHONG_THAY();
      if (!coQuyenLo(staff, ve.source)) return KHONG_QUYEN();
      if (ve.opened_at) return json({ veId, trangThaiAnh: "DA_MO" });
      if (ve.da_nhap_lai) return VE_DA_NHAP_LAI();
      let coAnh: boolean;
      try { coAnh = (await kho.head(ve.storage_key)) !== null; } catch (e) {
        console.error(JSON.stringify({ level: "error", event: "ve_dien_tu_hoi_kho_loi", veId, loi: e instanceof Error ? e.message : "khong_ro" }));
        return error(503, "storage_unavailable", "Kho vé đang lỗi, vé chưa bị khoá. Vui lòng thử lại sau.");
      }
      if (!coAnh) {
        console.error(JSON.stringify({ level: "error", event: "ve_dien_tu_thieu_doi_tuong", veId }));
        return VE_KHONG_THAY();
      }
      const at = new Date().toISOString();
      const kq = await env.DB.batch([
        cauMoAnhVe(env.DB, veId, at, staff.id, moc),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_mo_anh_lo_huy", at, targetType: "ve", targetId: veId, detail: "Mở ảnh vé của lô đã huỷ; vé bị khoá, không nhập lại được" }, "changes() > 0"),
      ]);
      if ((kq[0]?.meta?.changes ?? 0) > 0) return json({ veId, trangThaiAnh: "DA_MO" });
      // Thua đua: hoặc người khác vừa mở cùng vé, hoặc vé vừa được nhập lại.
      const lai = await docVeLoHuy(env.DB, veId, moc);
      if (!lai) return VE_KHONG_THAY();
      return lai.opened_at ? json({ veId, trangThaiAnh: "DA_MO" }) : VE_DA_NHAP_LAI();
    }),

    // Xem ảnh vé đã mở. Cùng thứ tự với route ảnh của đơn: chặn trang khác → quyền → vé đã mở → NHẬT KÝ → mới đọc kho.
    route("GET", "/api/ve/lo-da-huy/:veId/anh", "office", async ({ request, env, staff, params }) => {
      const sfs = request.headers.get("sec-fetch-site");
      if (sfs !== null && sfs !== "same-origin" && sfs !== "none") return error(403, "forbidden", "Không mở ảnh vé từ trang khác.");
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const kho = env.VE_DIEN_TU;
      if (!kho) return KHO_CHUA_BAT();
      const veId = params.veId ?? "";
      if (!UUID_RE.test(veId)) return VE_KHONG_THAY();
      const ve = await docVeLoHuy(env.DB, veId, mocLoHuy());
      if (!ve) return VE_KHONG_THAY();
      if (!coQuyenLo(staff, ve.source)) return KHONG_QUYEN();
      if (!ve.opened_at) return error(409, "ve_chua_mo", "Vé này chưa được mở ảnh.");
      await env.DB.batch([auditStatement(env.DB, { staffId: staff.id, action: "ve_mo_anh_lo_huy", at: new Date().toISOString(), targetType: "ve", targetId: veId, detail: "Xem ảnh vé của lô đã huỷ" })]);
      let obj: R2ObjectBody | null;
      try { obj = await kho.get(ve.storage_key); } catch (e) {
        console.error(JSON.stringify({ level: "error", event: "ve_dien_tu_hoi_kho_loi", veId, loi: e instanceof Error ? e.message : "khong_ro" }));
        return error(503, "storage_unavailable", "Kho vé đang lỗi. Vui lòng thử lại sau.");
      }
      if (!obj) {
        console.error(JSON.stringify({ level: "error", event: "ve_dien_tu_thieu_doi_tuong", veId }));
        return VE_KHONG_THAY();
      }
      return new Response(obj.body, { status: 200, headers: dauPhanHoiTepChung({ id: ve.id, loai: loaiTuMime(ve.content_kind), tenDau: "ve" }) });
    }),

    // Tạo lô (PENDING): một dịch vụ + một nhóm khách + tên sản phẩm in trên vé, chọn một lần cho cả lô. Vượt trần ⇒ 400 và KHÔNG tạo lô dở.
    route("POST", "/api/ve/lo", "office", async ({ request, env, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const raw = await readJson(request);
      if (!raw) return BAD_JSON();
      const v = kiemLo(raw);
      if (!v.ok) return error(400, "invalid_input", v.message);
      if (!coQuyenLo(staff, v.value.nguon)) return KHONG_QUYEN();
      // ADR-0217 Đ1: ảnh vé Tour Đảo vẽ ở trình duyệt nên số sê-ri phải có TRƯỚC khi vẽ — lô Tour Đảo bắt buộc báo số ảnh dự kiến để máy chủ cấp sẵn đúng số đó.
      if (v.value.nguon === "TOUR_DAO" && raw.soVeDuKien === undefined) return error(400, "invalid_input", "Lô vé Tour Đảo cần số ảnh dự kiến để cấp số sê-ri.");
      if (raw.soVeDuKien !== undefined) {
        if (!Number.isInteger(raw.soVeDuKien) || (raw.soVeDuKien as number) < 1) return error(400, "invalid_input", "Số ảnh dự kiến không hợp lệ.");
        const tran = await docTranLo(env.DB);
        if ((raw.soVeDuKien as number) > tran) return error(400, "batch_limit", `Một lô tối đa ${tran} vé.`);
      }
      const dvXoa = await chanGhiCauHinhDaXoa("dich_vu", v.value.catalogCode); // ADR-0238 Phần 3 (ruling 1): dịch vụ ở Thùng rác ⇒ 410 TRƯỚC lô (trigger 0199 là lớp hai)
      if (dvXoa) return dvXoa;
      const dv = await danhMucConSong(env.DB, [v.value.catalogCode]);
      if (!dv.has(v.value.catalogCode)) return error(400, "invalid_input", "Dịch vụ không có trong danh mục.");
      const id = crypto.randomUUID();
      const at = new Date().toISOString();
      const soSeri: string[] = [];
      if (v.value.nguon === "TOUR_DAO") { const da = new Set<string>(); for (let i = 0; i < (raw.soVeDuKien as number); i++) { const so = taoSoSeri(da); da.add(so); soSeri.push(so); } }
      await env.DB.batch([
        cauChenLo(env.DB, { id, catalogCode: v.value.catalogCode, nhom: v.value.nhomKhach, tenSanPham: v.value.tenSanPham, at, by: staff.id, nguon: v.value.nguon, soHoTro: v.value.soHoTro }),
        ...soSeri.map((so) => cauChenSoSeri(env.DB, { soSeri: so, batchId: id, at, by: staff.id })),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_nhap_lo", at, targetType: "ve", targetId: v.value.catalogCode, detail: `Mở lô vé · ${NHAN_NHOM_LO[v.value.nhomKhach]}` }),
      ]);
      return kemLocation(json({ loId: id, soSeri }, 201), `/ve-kho?lo=${id}`);
    }),

    // Thêm một đợt vé vào lô PENDING. D1 TRƯỚC (dòng vé + nhật ký), kho SAU; lỗi kho không làm hỏng yêu cầu (vé chưa lưu thì không bao giờ được giữ chỗ).
    route("POST", "/api/ve/lo/:id/ve", "office", async ({ request, env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const loId = params.id ?? "";
      if (!UUID_RE.test(loId)) return KHONG_THAY();
      if (Number(request.headers.get("content-length") ?? "0") > TOI_DA_THAN_DOT) return error(413, "file_too_large", `Mỗi đợt tối đa ${TOI_DA_VE_MOI_DOT} ảnh, mỗi ảnh tối đa 3 MB.`);
      const kho = env.VE_DIEN_TU;
      if (!kho) return KHO_CHUA_BAT();
      const raw = await readJson(request);
      if (!raw || !Array.isArray(raw.ve)) return BAD_JSON();
      if (raw.ve.length < 1 || raw.ve.length > TOI_DA_VE_MOI_DOT) return error(400, "invalid_input", `Mỗi đợt thêm từ 1 đến ${TOI_DA_VE_MOI_DOT} vé.`);
      const lo = await docLo(env.DB, loId);
      if (!lo) return KHONG_THAY();
      if (!coQuyenLo(staff, lo.source)) return KHONG_QUYEN();
      // ADR-0238 Phần 3 (Task 4; việc hoãn soát Task 2, nhỏ 1; ruling 4 — mã lấy GIÁN TIẾP từ lô): lô của dịch vụ ở Thùng rác ⇒ 410 TRƯỚC kiểm trạng thái và lô ghi. vdt_ticket không có
      // trigger 0199 — cổng này là lớp duy nhất.
      const dvXoa = await chanGhiCauHinhDaXoa("dich_vu", lo.catalog_code);
      if (dvXoa) return dvXoa;
      if (lo.status !== "PENDING") return error(409, "batch_closed", "Lô này đã đưa vào kho hoặc đã vô hiệu, không thêm vé được nữa.");
      const tran = await docTranLo(env.DB);
      if ((await demVeCuaLo(env.DB, loId)).tong + raw.ve.length > tran) return error(400, "batch_limit", `Một lô tối đa ${tran} vé.`);
      // Kiểm TỪNG vé trước khi chạm D1; một vé sai không kéo cả đợt.
      const hop: { thuTu: number; raw: Record<string, unknown>; soSeri: string | null; ma: string; tuNgay: string; denNgay: string; gio: string | null; bytes: Uint8Array; loai: LoaiTep; bam: string }[] = [];
      const loi: { thuTu: number; lyDo: string }[] = [];
      const trongDot = new Set<string>();
      const bamTrongDot = new Set<string>();
      const soTrongDot = new Set<string>();
      for (const [i, x] of raw.ve.entries()) {
        const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        const k = kiemVeMoi(r, lo.source);
        if (!k.ok) { loi.push({ thuTu: i, lyDo: k.message }); continue; }
        const bytes = giaiBase64(r.noiDung);
        if (!bytes) { loi.push({ thuTu: i, lyDo: "Ảnh không đọc được." }); continue; }
        if (bytes.length > MAX_BYTE_ANH) { loi.push({ thuTu: i, lyDo: "Ảnh quá 3 MB." }); continue; }
        const loai = nhanLoaiTep(bytes);
        if (!loai || !LOAI_ANH.includes(loai)) { loi.push({ thuTu: i, lyDo: "Chỉ nhận ảnh JPG hoặc PNG." }); continue; }
        if (trongDot.has(k.value.maVe)) { loi.push({ thuTu: i, lyDo: "Trùng mã vé với một ảnh khác trong đợt này." }); continue; }
        const bam = await bamSha256(bytes);
        if (bamTrongDot.has(bam)) { loi.push({ thuTu: i, lyDo: "Trùng với một ảnh khác trong đợt này." }); continue; }
        // ADR-0217 Đ1: vé Tour Đảo phải mang số sê-ri đã cấp cho CHÍNH lô này lúc mở lô (ảnh đã vẽ số đó); vé hãng ngoài thì máy chủ cấp số lúc chèn.
        let soSeri: string | null = null;
        if (lo.source === "TOUR_DAO") {
          soSeri = chuanHoaSoSeri(r.soSeri);
          if (soSeri === null) { loi.push({ thuTu: i, lyDo: "Thiếu số sê-ri đã cấp cho lô này." }); continue; }
          if (soTrongDot.has(soSeri)) { loi.push({ thuTu: i, lyDo: "Trùng số sê-ri với một vé khác trong đợt này." }); continue; }
          soTrongDot.add(soSeri);
        }
        trongDot.add(k.value.maVe);
        bamTrongDot.add(bam);
        hop.push({ thuTu: i, raw: r, soSeri, ma: k.value.maVe, tuNgay: k.value.tuNgay, denNgay: k.value.denNgay, gio: k.value.gio, bytes, loai, bam });
      }
      // Dấu vân tệp do máy chủ tự tính nên không phụ thuộc chuỗi QR trình duyệt gửi (ADR-0156 Đ1 mục 5, Đ2 mục 1).
      // Số sê-ri của lô Tour Đảo phải thuộc sổ của đúng lô và chưa vé nào mang.
      const soDungDuoc = lo.source === "TOUR_DAO" ? await soSeriConDungDuoc(env.DB, loId, hop.flatMap((h) => (h.soSeri ? [h.soSeri] : []))) : null;
      const hopHopLe = soDungDuoc === null ? hop : hop.filter((h) => { if (h.soSeri !== null && soDungDuoc.has(h.soSeri)) return true; loi.push({ thuTu: h.thuTu, lyDo: "Số sê-ri này không thuộc lô hoặc đã có vé dùng." }); return false; });
      const daCo = await maVeDaCo(env.DB, hopHopLe.map((h) => h.ma));
      const bamCo = await bamDaCo(env.DB, hopHopLe.map((h) => h.bam));
      const [maMo, bamMo] = await Promise.all([maVeDaMo(env.DB, hopHopLe.map((h) => h.ma)), bamDaMo(env.DB, hopHopLe.map((h) => h.bam))]);
      const moi = hopHopLe.filter((h) => {
        if (maMo.has(h.ma) || bamMo.has(h.bam)) { loi.push({ thuTu: h.thuTu, lyDo: "Vé này đã được mở ảnh khi lô bị huỷ nên không nhập lại được." }); return false; }
        if (daCo.has(h.ma)) { loi.push({ thuTu: h.thuTu, lyDo: "Mã vé đã có trong kho, đã loại." }); return false; }
        if (bamCo.has(h.bam)) { loi.push({ thuTu: h.thuTu, lyDo: "Ảnh này đã có trong kho, đã loại." }); return false; }
        return true;
      });
      const at = new Date().toISOString();
      const chuanBi: VeChuanBi[] = [];
      const cauSeri: D1PreparedStatement[] = [];
      const cau: D1PreparedStatement[] = [];
      const daCap = new Set<string>();
      for (const h of moi) {
        const id = crypto.randomUUID();
        // Vé hãng ngoài: máy chủ cấp số; câu ghi sổ đứng TRƯỚC câu chèn vé trong cùng lô (trigger đòi số có sẵn trong sổ, đúng lô). Vé Tour Đảo: số đã ở sổ từ lúc mở lô.
        if (h.soSeri === null) { h.soSeri = taoSoSeri(daCap); daCap.add(h.soSeri); cauSeri.push(cauChenSoSeri(env.DB, { soSeri: h.soSeri, batchId: loId, at, by: staff.id })); }
        chuanBi.push({ id, bytes: h.bytes, loai: h.loai });
        cau.push(cauChenVe(env.DB, { id, batchId: loId, soSeri: h.soSeri, maVe: h.ma, tuNgay: h.tuNgay, denNgay: h.denNgay, gio: h.gio, khoa: taoKhoaNgauNhien("vdt"), loaiNoiDung: LOAI_NOI_DUNG[h.loai], coBytes: h.bytes.length, bam: h.bam, at, by: staff.id }));
      }
      let ketQua: D1Result[] = [];
      if (cau.length > 0) {
        cau.push(auditStatement(env.DB, { staffId: staff.id, action: "ve_nhap_lo", at, targetType: "ve", targetId: lo.catalog_code, detail: `Thêm vé vào lô · ${NHAN_NHOM_LO[lo.pax_group as keyof typeof NHAN_NHOM_LO]} · ${cau.length} vé` }, "changes() > 0"));
        ketQua = (await env.DB.batch([...cauSeri, ...cau])).slice(cauSeri.length);
      }
      // Câu chèn có điều kiện không ghi dòng nào: người khác vừa nhập đúng vé này. Báo rõ để khỏi bị bảo «nhập lại», vì nhập lại cũng bị loại.
      const daChen = (_: unknown, i: number): boolean => (ketQua[i]?.meta?.changes ?? 0) > 0;
      moi.forEach((h, i) => { if (!daChen(h, i)) loi.push({ thuTu: h.thuTu, lyDo: "Vé này vừa được nhập ở nơi khác, đã loại." }); });
      const veVao = chuanBi.filter(daChen);
      const chuaLuu = await datVeVaoKho(env.DB, kho, { batchId: loId, ve: veVao, luc: () => new Date().toISOString() });
      const dem = await demVeCuaLo(env.DB, loId);
      return json({
        loId,
        themDuoc: veVao.length - chuaLuu > 0 ? veVao.length - chuaLuu : 0,
        chuaLuuVaoKho: chuaLuu,
        loai: loi.sort((a, b) => a.thuTu - b.thuTu),
        veTrongLo: dem.daLuu,
        veDaNhap: moi.filter(daChen).map((h) => ({ maVeCuoi: che4SoCuoi(h.ma), soSeri: h.soSeri, tuNgay: h.tuNgay, denNgay: h.denNgay })),
      });
    }),

    // Đưa lô vào kho (PENDING → ACTIVE): chỉ khi lô có ít nhất một vé đã lưu kho.
    route("POST", "/api/ve/lo/:id/xac-nhan", "office", async ({ env, params, staff, donChoCapBu, capVeSauXacNhan }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const loId = params.id ?? "";
      if (!UUID_RE.test(loId)) return KHONG_THAY();
      const lo = await docLo(env.DB, loId);
      if (!lo) return KHONG_THAY();
      if (!coQuyenLo(staff, lo.source)) return KHONG_QUYEN();
      const at = new Date().toISOString();
      const kq = await env.DB.batch([
        cauKichHoatLo(env.DB, loId, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_xac_nhan_lo", at, targetType: "ve", targetId: lo.catalog_code, detail: `Đưa lô vé vào kho · ${NHAN_NHOM_LO[lo.pax_group as keyof typeof NHAN_NHOM_LO]}` }, "changes() > 0"),
      ]);
      if ((kq[0]?.meta?.changes ?? 0) === 0) return error(409, "batch_not_ready", "Lô chưa có vé nào lưu được vào kho, hoặc đã được đưa vào kho trước đó.");
      // Lô đã vào kho và đã thắng: MỌI việc sau đây nằm trong một try — lỗi KHÔNG được thành 500 (bấm lại sẽ nhận 409 «đã đưa vào kho»): nuốt, ghi mã đơn, trả giá trị tới lúc đó.
      let veTrongLo = 0, dichVuKhongVe = false, canhBaoNguon = false, capBu = 0, conDonChuaXet = false;
      let dangCap: string | null = null;
      try {
        veTrongLo = (await demVeCuaLo(env.DB, loId)).daLuu;
        // ADR-0174 Đ6, ADR-0175 Đ1.5a: không chặn nhập lô; dịch vụ đang «Không vé» hoặc ô «Vé do ai phát» khác nguồn của lô thì báo người nhập (`canhBaoNguon`): lô chưa được
        // cấp cho ai tới khi Quản trị đổi ô — và KHÔNG cấp bù (vé của lô này không giữ được cho dịch vụ đó).
        const [coVe, nguon] = await Promise.all([coVeTheoMa(env.DB, [lo.catalog_code]), nguonVeTheoMa(env.DB, [lo.catalog_code])]);
        dichVuKhongVe = coVe.get(lo.catalog_code) !== true;
        canhBaoNguon = dichVuKhongVe || (nguon.get(lo.catalog_code) ?? "HANG_NGOAI") !== lo.source;
        // Cấp bù NGAY trong lệnh (không qua Cron): tối đa TOI_DA_DON_XET_CAP_BU đơn đã xác nhận, ngày đi gần trước; đơn không còn thiếu ở mã này được bỏ qua ngay trong
        // `capVeSauXacNhan(id, mã)` (lọc dần), đơn thiếu đi đúng đường cấp sau xác nhận. Dừng khi lô hết vé. Còn ứng viên chưa xét mà lô còn vé ⇒ `conDonChuaXet`.
        if (!canhBaoNguon) {
          const ung = await donChoCapBu(lo.catalog_code, TOI_DA_DON_XET_CAP_BU);
          let hetVe = false;
          for (const orderId of ung.ids) {
            if ((await conTrongCuaLo(env.DB, loId)) === 0) { hetVe = true; break; }
            dangCap = orderId;
            const truoc = await demGiuCuaDon(env.DB, orderId);
            await capVeSauXacNhan(orderId, lo.catalog_code);
            if ((await demGiuCuaDon(env.DB, orderId)) > truoc) capBu++;
          }
          dangCap = null;
          conDonChuaXet = ung.conNua && !hetVe && (await conTrongCuaLo(env.DB, loId)) > 0;
        }
      } catch (e) {
        conDonChuaXet = true;
        console.error(JSON.stringify({ level: "error", event: "ve_cap_bu_loi", loId, orderId: dangCap, loi: e instanceof Error ? e.name : "khong_ro" }));
      }
      return json({ loId, trangThai: "ACTIVE", veTrongLo, dichVuKhongVe, canhBaoNguon, capBu, conDonChuaXet });
    }),

    // Huỷ lô (nút «Huỷ lô»; ADR-0156 Đ2 mục 3): lô chưa có vé nào TỪNG được giữ chỗ. Một lô D1 nguyên khối. Vé mang dấu rút nên nhập lại được. Ảnh KHÔNG xoá ngay: lưu `NGAY_LUU_ANH_LO_HUY` ngày rồi việc định kỳ xoá (chủ quyết 2/11).
    // ADR-0217 Đ3 mục 5: lô đã từng cấp cho đơn thì nút này huỷ PHẦN CÒN LẠI (bắt buộc lý do): huỷ mọi vé huỷ được theo bảng Đ3 mục 2, vé đã dùng và vé hãng ngoài đã mở giữ nguyên, lô sang VOID
    // nên không cấp thêm vé từ lô này; rồi cấp vé thay cho các đơn bị trả suất. Lô chưa từng cấp đi đường cũ phía dưới, không đổi.
    route("POST", "/api/ve/lo/:id/bo", "office", async ({ env, request, params, staff, capVeSauXacNhan }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const loId = params.id ?? "";
      if (!UUID_RE.test(loId)) return KHONG_THAY();
      const lo = await docLo(env.DB, loId);
      if (!lo) return KHONG_THAY();
      if (!coQuyenLo(staff, lo.source)) return KHONG_QUYEN();
      const at = new Date().toISOString();
      const lenh = crypto.randomUUID();
      if (await loTungCap(env.DB, loId)) {
        if (lo.source === "HANG_NGOAI" && !can(staff, "ve.huy-hang-ngoai")) return KHONG_QUYEN_HUY_HANG_NGOAI();
        if (lo.status === "VOID") return error(409, "batch_in_use", "Lô này đã huỷ trước đó.");
        const raw = await readJson(request);
        const ly = kiemLyDoHuy(raw?.lyDo);
        if ("loi" in ly) return ly.loi;
        const [xem, donIds] = await Promise.all([xemTruocHuyLo(env.DB, loId), donBiTraSuatCuaLo(env.DB, loId, TOI_DON_THAY_MOI_LENH + 1)]);
        // Chặn bấm nhầm (chủ chốt 18/11): có vé khách đang cầm sẽ bị huỷ thì phải gõ đúng con số máy chủ đếm. Lệch ⇒ 409 (trang tải lại bản xem trước).
        if (xem.da_gui > 0) {
          const so = raw?.xacNhanSoVeDaGui;
          if (typeof so !== "number" || !Number.isInteger(so)) return error(400, "invalid_input", `Gõ lại số vé đã gửi khách sẽ bị huỷ (${xem.da_gui}) để xác nhận huỷ lô.`);
          if (so !== xem.da_gui) return error(409, "so_ve_da_gui_doi", "Số vé đã gửi khách vừa thay đổi. Hãy tải lại bản xem trước rồi xác nhận lại.");
        }
        const thang = dieuKienLenhHuyLoThang(loId, lenh);
        const kq = await env.DB.batch([
          cauBoLoDaCap(env.DB, loId, at, staff.id, lenh),
          auditStatement(env.DB, { staffId: staff.id, action: "ve_bo_lo", at, targetType: "ve", targetId: lo.catalog_code, detail: `Huỷ lô vé đã cấp · ${NHAN_NHOM_LO[lo.pax_group as keyof typeof NHAN_NHOM_LO]} · huỷ ${xem.huy_duoc} vé · giữ nguyên ${xem.giu_da_dung + xem.giu_hang_ngoai_da_mo} vé · lý do: ${ly.lyDo}` }, "changes() > 0"),
          cauThuHoiPhanBoCuaLo(env.DB, loId, at, staff.id, lenh),
          ...donIds.slice(0, TOI_DON_THAY_MOI_LENH).map((orderId) => auditStatement(env.DB, { staffId: staff.id, action: "ve_tra_ve", at, orderId, targetType: "ve", targetId: orderId, detail: "Trả vé · lô vé bị huỷ · lý do THU_HOI" }, thang)),
          cauHuyVeCuaLo(env.DB, loId, at, staff.id, lenh, ly.lyDo),
          cauRutVeHangNgoaiSauHuyLo(env.DB, loId, at, lenh),
        ]);
        if ((kq[0]?.meta?.changes ?? 0) === 0) return error(409, "batch_in_use", "Lô này đã huỷ trước đó.");
        const thay = await capVeThayChoDon(env.DB, capVeSauXacNhan, donIds);
        return json({ loId, trangThai: "VOID", veDaHuy: kq[kq.length - 2]?.meta?.changes ?? 0, veGiuNguyen: { daDung: xem.giu_da_dung, hangNgoaiDaMo: xem.giu_hang_ngoai_da_mo }, donXetCapThay: thay.daXet, conDonChuaCapThay: thay.conNua, canGuiLai: xem.da_gui });
      }
      const kq = await env.DB.batch([
        cauBoLo(env.DB, loId, at, staff.id, lenh),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_bo_lo", at, targetType: "ve", targetId: lo.catalog_code, detail: `Huỷ lô vé · ${NHAN_NHOM_LO[lo.pax_group as keyof typeof NHAN_NHOM_LO]}` }, "changes() > 0"),
        cauRutVeCuaLo(env.DB, loId, at, staff.id, lenh),
      ]);
      if ((kq[0]?.meta?.changes ?? 0) === 0) return error(409, "batch_in_use", "Lô này đã có vé từng được giữ chỗ cho đơn hoặc đã huỷ trước đó, không huỷ được.");
      return json({ loId, trangThai: "VOID", veDaRut: kq[2]?.meta?.changes ?? 0 });
    }),

    // BẢN XEM TRƯỚC khi huỷ lô (ADR-0217 Đ3 mục 5): máy chủ đếm, màn hình chỉ hiện. Chỉ số đếm, không mã vé, không số sê-ri. Lô chưa từng cấp: `daCap = false` (đường huỷ cũ, không cần lý do).
    route("GET", "/api/ve/lo/:id/xem-truoc-huy", "office", async ({ env, params, staff }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const loId = params.id ?? "";
      if (!UUID_RE.test(loId)) return KHONG_THAY();
      const lo = await docLo(env.DB, loId);
      if (!lo) return KHONG_THAY();
      if (!coQuyenLo(staff, lo.source)) return KHONG_QUYEN();
      if (lo.status === "VOID") return error(409, "batch_in_use", "Lô này đã huỷ trước đó.");
      const [xem, daCap] = await Promise.all([xemTruocHuyLo(env.DB, loId), loTungCap(env.DB, loId)]);
      if (daCap && lo.source === "HANG_NGOAI" && !can(staff, "ve.huy-hang-ngoai")) return KHONG_QUYEN_HUY_HANG_NGOAI();
      return json({ loId, daCap, tongVe: xem.tong, huyDuoc: xem.huy_duoc, giuNguyenDaDung: xem.giu_da_dung, giuNguyenHangNgoaiDaMo: xem.giu_hang_ngoai_da_mo, donCapThay: xem.don_cap_thay, daGuiPhaiGuiLai: xem.da_gui });
    }),

    // DANH SÁCH VÉ CỦA LÔ (ADR-0217 A6): số sê-ri, hạn, tình trạng; mã đơn chỉ khi người xem có `order.view` trên đơn. Không mã vé, không khoá kho. Quyền: người thao tác được lô (`coQuyenLo` không chiXem) — hẹp hơn GET /api/ve/lo.
    route("GET", "/api/ve/lo/:id/ve-trong-lo", "office", async ({ env, params, staff, url, donChoQuet, nhanNhanVien }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const loId = params.id ?? "";
      if (!UUID_RE.test(loId)) return KHONG_THAY();
      const lo = await docLo(env.DB, loId);
      if (!lo) return KHONG_THAY();
      if (!coQuyenLo(staff, lo.source)) return KHONG_QUYEN(); // KHÔNG chiXem: số sê-ri cả lô đủ để gõ «Đã dùng» — chỉ người thao tác được lô (kiểm độc lập M1)
      const trang = trangHoi(url);
      if (trang === null) return TRANG_SAI();
      const [lay, tongVe] = await Promise.all([veTrongLo(env.DB, loId, DONG_MOI_TRANG + 1, (trang - 1) * DONG_MOI_TRANG), tongVeTrongLo(env.DB, loId)]);
      const ds = lay.slice(0, DONG_MOI_TRANG);
      const [maDon, tenNguoi] = await Promise.all([maDonChoNguoiXem(donChoQuet, staff.id, ds), tenNguoiHuy(nhanNhanVien, ds)]);
      const ten = await tenDichVuLichSu(env.DB, [lo.catalog_code]);
      return json({ loId, tenDichVu: ten.get(lo.catalog_code) ?? null, tenSanPham: lo.printed_name, nhomKhach: lo.pax_group, nguon: lo.source, trangThaiLo: lo.status, trang, coTrangSau: lay.length > DONG_MOI_TRANG, tongVe, ve: ds.map((r) => dongVeTrongLo(r, maDon, tenNguoi)) });
    }),

    // TÌM VÉ THEO SỐ SÊ-RI (ADR-0217 A6): số sê-ri không bí mật nên đi trên URL. Quyền như danh sách vé của lô, theo nguồn của lô chứa vé.
    route("GET", "/api/ve/tim", "office", async ({ env, url, staff, donChoQuet, nhanNhanVien }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const soSeri = chuanHoaSoSeri(url.searchParams.get("soSeri"));
      if (soSeri === null) return SO_SERI_KHONG_DUNG();
      const r = await veTheoSoSeri(env.DB, soSeri);
      if (!r) return VE_SO_SERI_KHONG_THAY();
      if (!coQuyenLo(staff, r.nguon)) return KHONG_QUYEN(); // như danh sách vé của lô: không chiXem
      const [maDon, tenNguoi] = await Promise.all([maDonChoNguoiXem(donChoQuet, staff.id, [r]), tenNguoiHuy(nhanNhanVien, [r])]);
      const ten = await tenDichVuLichSu(env.DB, [r.catalog_code]);
      return json({ ve: { ...dongVeTrongLo(r, maDon, tenNguoi), loId: r.batch_id, tenDichVu: ten.get(r.catalog_code) ?? null, tenSanPham: r.printed_name, nhomKhach: r.nhom_lo, nguon: r.nguon, trangThaiLo: r.lo_status } });
    }),

    // HUỶ VÉ LẺ (ADR-0217 Đ3): theo số sê-ri. Bảng kết quả ở `quyetHuyVe`. Một lô D1: chặn (vé vừa huỷ / vừa dùng / hãng ngoài vừa mở thì lô lui) → trả suất THU_HOI nếu có → huỷ vé → nhật ký.
    // Sau lô, chạy đường cấp vé sẵn có cho đơn bị trả suất. `lenhId` (UUID) là mã lệnh do máy khách sinh để chống ghi trùng: lớp ADR-0094 ở router dùng tiêu đề lệnh, nên ở đây chỉ kiểm dạng.
    // GIỚI HẠN ĐÃ BIẾT: chưa báo người phụ trách đơn bằng hộp thư khi huỷ vé đã mở (cần đường mới tới người phụ trách; xem nhật ký thi công của kế hoạch). Phản hồi trả `canGuiLai` để màn hình nhắc.
    route("POST", "/api/ve/huy-ve", "office", async ({ env, request, staff, capVeSauXacNhan }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const raw = await readJson(request);
      if (!raw) return BAD_JSON();
      if (raw.lenhId !== undefined && (typeof raw.lenhId !== "string" || !UUID_RE.test(raw.lenhId))) return BAD_JSON();
      const soSeri = chuanHoaSoSeri(raw.soSeri);
      if (soSeri === null) return SO_SERI_KHONG_DUNG();
      const ly = kiemLyDoHuy(raw.lyDo);
      if ("loi" in ly) return ly.loi;
      const ve = await docVeDeHuy(env.DB, soSeri);
      if (!ve) return VE_SO_SERI_KHONG_THAY();
      if (!coQuyenLo(staff, ve.nguon)) return KHONG_QUYEN();
      if (ve.nguon === "HANG_NGOAI" && !can(staff, "ve.huy-hang-ngoai")) return KHONG_QUYEN_HUY_HANG_NGOAI();
      const tuChoi = (ma: keyof typeof CAU_TU_CHOI_HUY_VE) => error(409, ma, CAU_TU_CHOI_HUY_VE[ma]);
      const quyet = quyetHuyVe({ nguon: ve.nguon, trangThai: ve.ve_status, coPhanBoMo: ve.alloc_id !== null, daLo: ve.revealed_at !== null, daDung: ve.da_dung === 1 });
      if (quyet.loai === "TU_CHOI") return tuChoi(quyet.ma);
      // Chặn bấm nhầm (chủ chốt 18/11): vé khách đang cầm thì phải gõ lại bốn chữ cuối số sê-ri. Thiếu hoặc sai ⇒ 400, chưa ghi gì.
      if (quyet.daLo && !khopBonCuoi(raw.xacNhanBonCuoi, soSeri)) return error(400, "invalid_input", "Gõ đúng bốn chữ cuối của số sê-ri để xác nhận huỷ vé đã gửi khách.");
      const at = new Date().toISOString();
      const truoc = ve.order_id ? await demGiuCuaDon(env.DB, ve.order_id) : 0;
      const cau: D1PreparedStatement[] = [cauChanHuyVe(env.DB, ve.ticket_id), cauThuHoiPhanBoCuaVe(env.DB, ve.ticket_id, at, staff.id)];
      if (quyet.traSuat && ve.order_id) cau.push(auditStatement(env.DB, { staffId: staff.id, action: "ve_tra_ve", at, orderId: ve.order_id, targetType: "ve", targetId: ve.order_service_id ?? ve.order_id, detail: `Trả vé · vé huỷ ${soSeri} · lý do THU_HOI` }, "changes() > 0"));
      cau.push(cauHuyVe(env.DB, ve.ticket_id, at, staff.id, ly.lyDo));
      cau.push(auditStatement(env.DB, { staffId: staff.id, action: "ve_huy_ve", at, ...(ve.order_id ? { orderId: ve.order_id } : {}), targetType: "ve", targetId: soSeri, detail: `Huỷ vé ${soSeri} · lý do: ${ly.lyDo}` }, "changes() > 0"));
      cau.push(cauRutVeHangNgoaiSauHuy(env.DB, ve.ticket_id, at));
      try {
        await env.DB.batch(cau);
      } catch (e) {
        if (!(e instanceof Error) || !e.message.includes(DAU_LOI_HUY_VE)) throw e;
        // Có người vừa đổi vé giữa lúc đọc và lúc ghi: đọc lại để nói đúng lý do, không đoán.
        const lai = await docVeDeHuy(env.DB, soSeri);
        const q = lai ? quyetHuyVe({ nguon: lai.nguon, trangThai: lai.ve_status, coPhanBoMo: lai.alloc_id !== null, daLo: lai.revealed_at !== null, daDung: lai.da_dung === 1 }) : null;
        return q && q.loai === "TU_CHOI" ? tuChoi(q.ma) : error(409, "ve_vua_doi", "Vé vừa đổi trạng thái, hãy tải lại rồi thử huỷ lại.");
      }
      const sau = await docVeDeHuy(env.DB, soSeri);
      if (!sau || sau.ve_status !== "VOID" || sau.voided_by !== staff.id || sau.voided_at !== at) return tuChoi("ve_da_huy"); // thua cạnh tranh: người khác huỷ trước
      let veThay: "DA_CAP" | "THIEU" | null = null;
      if (quyet.traSuat && ve.order_id) {
        const thay = await capVeThayChoDon(env.DB, capVeSauXacNhan, [ve.order_id]);
        // Đơn không còn xác nhận (đã huỷ, rút xác nhận, ở Thùng rác): không cấp thay nên không có nhãn `veThay`.
        if (thay.donSong.has(ve.order_id)) {
          try { veThay = (await demGiuCuaDon(env.DB, ve.order_id)) >= truoc ? "DA_CAP" : "THIEU"; } catch (e) { console.error("ve_cap_thay_loi", ve.order_id, e instanceof Error ? e.name : "loi"); } // vé đã huỷ xong: lỗi đọc chỉ làm mất nhãn, không làm hỏng lệnh
        }
      }
      return json({ soSeri, trangThai: "DA_HUY", traSuat: quyet.traSuat, veThay, canGuiLai: quyet.daLo });
    }),

    // Sửa dịch vụ (mã tour) của lô — chỉ khi CHƯA vé nào của lô được giữ chỗ (trigger vdt_batch_code_locked canh ở cơ sở dữ liệu).
    route("POST", "/api/ve/lo/:id/sua-ma-tour", "office", async ({ request, env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const loId = params.id ?? "";
      if (!UUID_RE.test(loId)) return KHONG_THAY();
      const raw = await readJson(request);
      const ma = typeof raw?.catalogCode === "string" ? raw.catalogCode.trim() : "";
      if (!raw || ma.length < 1 || ma.length > 40) return BAD_JSON();
      const lo = await docLo(env.DB, loId);
      if (!lo) return KHONG_THAY();
      if (!coQuyenLo(staff, lo.source)) return KHONG_QUYEN();
      const dvXoa = await chanGhiCauHinhDaXoa("dich_vu", ma); // ADR-0238 Phần 3 (ruling 1): đổi mã tour SANG dịch vụ đã xoá ⇒ 410
      if (dvXoa) return dvXoa;
      if (!(await danhMucConSong(env.DB, [ma])).has(ma)) return error(400, "invalid_input", "Dịch vụ không có trong danh mục.");
      const at = new Date().toISOString();
      try {
        await env.DB.batch([
          cauSuaMaTour(env.DB, loId, ma, at, staff.id),
          auditStatement(env.DB, { staffId: staff.id, action: "ve_sua_ma_tour", at, targetType: "ve", targetId: ma, detail: `Sửa dịch vụ của lô vé · ${NHAN_NHOM_LO[lo.pax_group as keyof typeof NHAN_NHOM_LO]}` }, "changes() > 0"),
        ]);
      } catch (e) {
        if (e instanceof Error && /vdt_one_way/.test(e.message)) return error(409, "batch_in_use", "Lô này đã có vé được giữ chỗ cho đơn nên không đổi dịch vụ được. Hãy vô hiệu lô và nhập lại.");
        throw e;
      }
      return json({ loId, catalogCode: ma });
    }),

    // DANH SÁCH VÉ CỦA ĐƠN (ADR-0153 Đ3): CHỈ số lượng theo nhóm khách (cần / đang giữ / thiếu) và cờ «đã thu đủ» — không ảnh, không mã. Theo ô `order.view` nên Kế toán cũng thấy.
    // Thứ tự: mã đơn → chủ đơn (view công bố của orders; không có ⇒ 404) → `can` (không đủ quyền ⇒ cùng 404, không lộ đơn có tồn tại) → dịch vụ + số khách hiệu lực → đếm vé giữ.
    route("GET", "/api/ve/don/:orderId", "orders", async ({ env, staff, params, isAssigned, dichVuChoVe, tienDonVe, dienDoiTacCuaDon }) => {
      { const chan = chanNeuKhongCoO(staff, true); if (chan) return chan; }
      const orderId = params.orderId!;
      if (!UUID_RE.test(orderId)) return DON_KHONG_THAY();
      const [chu, assigned] = await Promise.all([docChuDon(env.DB, orderId), isAssigned(orderId)]);
      if (chu === null || !can(staff, "order.view", { ownerId: chu, assigned })) return DON_KHONG_THAY();
      // ADR-0170 Đ1 mục 4: cổng `orders` cho cả FIELD, INTERN đi qua và `order.view` của họ ≠ none — chỉ văn phòng hoặc người có ô gửi vé trên đơn này được xem tiếp.
      if (!isOffice(staff) && !can(staff, "ve.cap.send", { ownerId: chu, assigned })) return KHONG_QUYEN_GUI();
      // ADR-0238 Đ1: đơn ở Thùng rác ⇒ 410 SAU mọi cổng xem (người không xem được giữ mã cũ); Toàn quyền (data.restore) mở thẳng được.
      if (!can(staff, "data.restore") && (await donDaXoa(env.DB, orderId))) return error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA);
      const [dv, trangThai] = await Promise.all([dichVuChoVe(orderId), docTrangThaiDon(env.DB, orderId)]);
      const homNay = vnToday(new Date());
      const dichVu = [];
      const daDungTheoDv = (await soVeDaDungTheoDichVu(env.DB, orderId)) ?? new Map<string, number>(); // ADR-0175 §2.7: «Đã dùng x/y» — chỉ con số, không người quét, không mã vé; lỗi đọc ⇒ rỗng, không làm hỏng cả khối vé
      for (const d of dv) {
        const can_ = canVe(d.pax);
        const giu = await veDangGiu(env.DB, d.serviceId);
        // ADR-0174 Đ3, Đ7: chỉ dịch vụ Có vé, ngày đi chưa qua mới báo thiếu. Còn lại chỉ hiện vé đang giữ (nếu có).
        // Kế hoạch vé Tour Đảo Task 5: đơn đã huỷ không báo thiếu (vé đã trả về kho khi huỷ, không còn cần giữ).
        const baoThieu = d.coVe && d.ngayDi >= homNay && trangThai !== "cancelled";
        const nhom = (["ADULT", "CHILD", "SENIOR"] as const).filter((n) => (baoThieu && can_[n] > 0) || giu[n] > 0).map((n) => ({ nhom: n, nhan: NHAN_NHOM[n], can: can_[n], giu: giu[n], thieu: baoThieu ? Math.max(0, can_[n] - giu[n]) : 0 }));
        const dung = daDungTheoDv.get(d.serviceId) ?? 0;
        dichVu.push({ serviceId: d.serviceId, catalogCode: d.catalogCode, nhom, ...(d.nguonVe === "TOUR_DAO" || dung > 0 ? { daDung: dung, soKhach: can_.ADULT + can_.CHILD + can_.SENIOR } : {}) });
      }
      const duongDan = (await docLinkCuaDon(env.DB, orderId)).map((l) => ({ id: l.id, hetHan: l.expires_at, daThuHoi: l.revoked_at !== null, luotMo: l.opened_count })); // KHÔNG token (chỉ lưu băm)
      const d = await docDonVe(env.DB, { tienDonVe, dienDoiTacCuaDon }, orderId);
      const tien = d.tien;
      const du = moTheoTien(d, false); // cổng tiền mở MỌI vé hãng ngoài (đơn Trả sau quá hạn còn nợ ⇒ false, chỉ vé đã mở xem được)
      // Mã phân bổ (KHÔNG phải mã vé) để giao diện gọi route ảnh — chỉ khi người xem có ô gửi vé VÀ vé đó mở được (theo từng vé, ADR-0175 Đ2.5); route ảnh vẫn kiểm lại cả hai.
      const coQuyenGui = can(staff, "ve.cap.send", { ownerId: chu, assigned });
      const moDuoc = (await docPhanBoMoKemLo(env.DB, orderId, null)).filter((p) => veMoDuoc(d, { nguon: p.nguon, daMo: p.lo }));
      const veXem = coQuyenGui ? moDuoc.map((p, i) => ({ id: p.id, stt: i + 1 })) : [];
      // ADR-0175 Đ2.2: có vé Tour Đảo mở được trước khi cổng tiền đạt ⇒ giao diện hiện nút mở / gửi dù chưa thu đủ.
      const veTourDaoMoSom = coQuyenGui && !du && moDuoc.some((p) => p.nguon === "TOUR_DAO"); // vòng sửa 1 (Minor): không có ô gửi vé thì không có vé để mở sớm
      return json({ dichVu, thuDu: du, choDoiTacNop: choDoiTacNop(tien), nguoiXemLaDoiTac: holdsPartner(staff), nguoiLapCamTien: nguoiLapCamTien(staff, chu, d), traSauQuaHan: !!tien?.traSau && !du, duongDan, veXem, veTourDaoMoSom });
    }),

    // TỪNG VÉ CỦA ĐƠN (đặc tả 2026-12-08-xem-tung-ve-cua-don): chỉ ĐỌC. Cùng người thấy Kho vé (ve.kho.manage / ve.phat-hanh), và người đó phải xem được đơn. Mỗi vé đơn đang giữ:
    // số sê-ri, tình trạng (cùng `dongVeTrongLo` của Kho vé), lượt «đã dùng» chưa bỏ (giờ, người quét, mã lượt để gọi `POST /api/ve/quet/:id/bo` — máy chủ kiểm lại ở đó).
    // `luotLe`: lượt đã dùng của đơn trên vé đơn không còn giữ (vẫn chặn Huỷ đơn). Không mã vé, không tên khách.
    route("GET", "/api/ve/don/:orderId/tung-ve", "office", async ({ env, staff, params, isAssigned, nhanNhanVien }) => {
      if (!can(staff, "ve.kho.manage") && !can(staff, "ve.phat-hanh")) return KHONG_QUYEN();
      const orderId = params.orderId!;
      if (!UUID_RE.test(orderId)) return DON_KHONG_THAY();
      const [chu, assigned] = await Promise.all([docChuDon(env.DB, orderId), isAssigned(orderId)]);
      if (chu === null || !can(staff, "order.view", { ownerId: chu, assigned })) return DON_KHONG_THAY();
      if (!can(staff, "data.restore") && (await donDaXoa(env.DB, orderId))) return error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA);
      const [ve, luot, trangThaiDon] = await Promise.all([veCuaDon(env.DB, orderId), luotDaDungCuaDon(env.DB, orderId), docTrangThaiDon(env.DB, orderId)]);
      const ids = [...new Set([...ve.flatMap((r) => (r.voided_by ? [r.voided_by] : [])), ...luot.flatMap((l) => (l.scanned_by ? [l.scanned_by] : []))])];
      const ten = ids.length === 0 ? new Map<string, string>() : ((await nhanNhanVien(ids)) ?? new Map<string, string>());
      const tenDv = await tenDichVuLichSu(env.DB, [...new Set(ve.map((r) => r.catalog_code))]);
      const luotRa = (l: (typeof luot)[number]) => ({ id: l.id, luc: l.scanned_at, nguoi: (l.scanned_by ? ten.get(l.scanned_by) : null) || "Không rõ tên" });
      const daGan = new Set<string>(); // mã lượt đã gắn vào dòng vé; lượt còn lại (vé đơn không còn giữ, hoặc lượt thứ hai của cùng vé) vào `luotLe` — không lượt chặn huỷ nào bị sót
      return json({
        trangThaiDon,
        boLuotDuoc: passesAdminGate(staff) && (can(staff, "ve.quet.tinh") || can(staff, "ve.quet.xem")),
        huyDuoc: Object.fromEntries(NGUON_VE.map((n) => [n, n === "HANG_NGOAI" ? can(staff, "ve.kho.manage") && can(staff, "ve.huy-hang-ngoai") : can(staff, "ve.phat-hanh")])),
        ve: ve.map((r) => {
          const l = luot.find((x) => x.so_seri === r.so_seri);
          if (l) daGan.add(l.id);
          return { ...dongVeTrongLo(r, new Map(), ten), nguon: r.nguon, tenDichVu: tenDv.get(r.catalog_code) ?? r.printed_name, nhomKhach: NHAN_NHOM_LO[r.nhom_lo as keyof typeof NHAN_NHOM_LO] ?? r.nhom_lo, ...(l ? { luot: luotRa(l) } : {}) };
        }),
        luotLe: luot.filter((l) => !daGan.has(l.id)).map((l) => ({ soSeri: l.so_seri, ...luotRa(l) })),
      });
    }),

    // ẢNH VÉ (ADR-0153 Đ3): chỉ khi đơn THU ĐỦ. Thứ tự cố định (bài khoá thứ tự ở xem-giao-ve.test.ts): sec-fetch-site → kho → mã → phân bổ → chủ đơn → `can(ve.cap.send)` → thu đủ
    // → NHẬT KÝ + đóng dấu «đã lộ» (một lô) → mới đọc kho. Mọi cách hỏng trước nhật ký ⇒ không đọc kho. Đóng dấu `revealed_at` ngay lần đầu để vé đã lộ không bao giờ về kho (Đ1 mục 6).
    route("GET", "/api/ve/anh/:allocationId", "orders", async ({ request, env, staff, params, isAssigned, tienDonVe, dienDoiTacCuaDon }) => {
      { const chan = chanNeuKhongCoO(staff); if (chan) return chan; }
      const sfs = request.headers.get("sec-fetch-site");
      if (sfs !== null && sfs !== "same-origin" && sfs !== "none") return error(403, "forbidden", "Không mở ảnh vé từ trang khác.");
      const kho = env.VE_DIEN_TU;
      if (!kho) return KHO_CHUA_BAT();
      const id = params.allocationId!;
      if (!MA_PHAN_BO.test(id)) return VE_KHONG_THAY();
      const pb = await docPhanBoDeXem(env.DB, id);
      if (!pb) return await anhVeDonDaXoa(env.DB, staff, id, isAssigned);
      const [chu, assigned] = await Promise.all([docChuDon(env.DB, pb.order_id), isAssigned(pb.order_id)]);
      if (chu === null) return VE_KHONG_THAY();
      if (!can(staff, "ve.cap.send", { ownerId: chu, assigned })) return KHONG_QUYEN_GUI();
      const don = await docDonVe(env.DB, { tienDonVe, dienDoiTacCuaDon }, pb.order_id);
      if (!veMoDuoc(don, { nguon: pb.nguon, daMo: pb.revealed_at !== null })) return CHUA_MO_VE(don, staff, chu);
      const at = new Date().toISOString();
      await env.DB.batch([
        auditStatement(env.DB, { staffId: staff.id, action: "ve_xem_anh", at, orderId: pb.order_id, targetType: "ve", targetId: pb.order_service_id, detail: `Xem ảnh vé số ${pb.slot_no}` }),
        cauDanhDauLo(env.DB, pb.id, at, staff.id),
      ]);
      // Lệnh huỷ có thể chen vào giữa lúc đọc phân bổ và lúc đóng dấu: đã trả về kho thì dấu không ghi được và vé sẽ cấp cho khách khác — KHÔNG đọc kho, 404.
      if (!(await phanBoConGiu(env.DB, pb.id))) return VE_KHONG_THAY();
      const obj = await kho.get(pb.storage_key);
      if (!obj) {
        console.error(JSON.stringify({ level: "error", event: "ve_dien_tu_thieu_doi_tuong", allocId: pb.id }));
        return VE_KHONG_THAY();
      }
      return new Response(obj.body, { status: 200, headers: dauPhanHoiTepChung({ id: pb.id, loai: loaiTuMime(pb.content_kind), tenDau: "ve" }) });
    }),

    // GIAO VÉ (kênh Zalo; ADR-0153 Đ3): ghi MỖI vé một lần giao + đóng dấu «đã lộ» + một dòng nhật ký (số lượng). `requestId` do giao diện sinh mỗi lần bấm: bấm đúp cùng mã thì
    // `INSERT OR IGNORE` bỏ qua và nhật ký (gác `changes() > 0`) không ghi lần hai. Phản hồi chỉ có SỐ vé, không mã. Việc gửi tin Zalo là của nhân viên (ảnh lấy từ route ảnh).
    route("POST", "/api/ve/giao", "orders", async ({ chanGhiDonDaXoa, env, request, staff, isAssigned, tienDonVe, dienDoiTacCuaDon }) => {
      { const chan = chanNeuKhongCoO(staff); if (chan) return chan; }
      const raw = await readJson(request);
      const orderId = typeof raw?.orderId === "string" ? raw.orderId : "";
      const requestId = typeof raw?.requestId === "string" ? raw.requestId : "";
      const serviceId = typeof raw?.serviceId === "string" ? raw.serviceId : null;
      if (!UUID_RE.test(orderId) || !UUID_RE.test(requestId) || (serviceId !== null && !UUID_RE.test(serviceId))) return BAD_JSON();
      const [chu, assigned] = await Promise.all([docChuDon(env.DB, orderId), isAssigned(orderId)]);
      if (chu === null) return DON_KHONG_THAY();
      if (!can(staff, "ve.cap.send", { ownerId: chu, assigned })) return KHONG_QUYEN_GUI();
      { const xoa = await chanGhiDonDaXoa(orderId); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      const don = await docDonVe(env.DB, { tienDonVe, dienDoiTacCuaDon }, orderId);
      const dsLo = await docPhanBoMoKemLo(env.DB, orderId, serviceId);
      // Chưa giữ vé nào: giữ đúng thứ tự cũ (cổng tiền trước). Có vé: CHỈ vé mở được mới giao và đóng dấu (ADR-0175 Đ2.5); không vé nào qua ⇒ câu khoá như cũ.
      if (dsLo.length === 0) return moTheoTien(don, false) ? json({ daGiao: 0 }) : CHUA_MO_VE(don, staff, chu);
      const ds = locVeMoDuoc(don, dsLo).map((p) => p.id);
      if (ds.length === 0) return CHUA_MO_VE(don, staff, chu);
      const at = new Date().toISOString();
      const cau: D1PreparedStatement[] = [];
      ds.forEach((a, i) => {
        cau.push(cauChenGiao(env.DB, { id: `${requestId}:${a}`, allocId: a, by: staff.id, at, kenh: "ZALO" }));
        if (i === 0) cau.push(auditStatement(env.DB, { staffId: staff.id, action: "ve_giao", at, orderId, targetType: "ve", targetId: serviceId ?? orderId, detail: `Giao ${ds.length} vé qua Zalo` }, "changes() > 0"));
        cau.push(cauDanhDauLo(env.DB, a, at, staff.id));
      });
      await env.DB.batch(cau);
      return json({ daGiao: ds.length });
    }),

    // CẤP BÙ BẰNG TAY (ADR-0153 Đ1 mục 3, đường «nhân viên bấm Cấp vé»): đơn bị thiếu vé (kho cạn lúc xác nhận, hoặc tiến trình chết giữa chừng) được giữ lại theo số khách hiệu lực.
    // Cùng hàm cấp sau xác nhận (chạy lại bao nhiêu lần cũng không giữ thừa; lỗi nuốt). Cần ô `ve.cap.send` trên đơn; chỉ đơn đã xác nhận (view trạng thái của orders).
    route("POST", "/api/ve/cap", "orders", async ({ chanGhiDonDaXoa, env, request, staff, isAssigned, capVeSauXacNhan }) => {
      { const chan = chanNeuKhongCoO(staff); if (chan) return chan; }
      const raw = await readJson(request);
      const orderId = typeof raw?.orderId === "string" ? raw.orderId : "";
      if (!UUID_RE.test(orderId)) return BAD_JSON();
      const [chu, assigned] = await Promise.all([docChuDon(env.DB, orderId), isAssigned(orderId)]);
      if (chu === null) return DON_KHONG_THAY();
      if (!can(staff, "ve.cap.send", { ownerId: chu, assigned })) return KHONG_QUYEN_GUI();
      { const xoa = await chanGhiDonDaXoa(orderId); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if ((await docTrangThaiDon(env.DB, orderId)) !== "confirmed") return error(409, "order_not_confirmed", "Chỉ cấp vé cho đơn đã xác nhận.");
      await capVeSauXacNhan(orderId);
      return json({ ok: true });
    }),

    // TẠO ĐƯỜNG DẪN CHO KHÁCH (ADR-0153 Đ2): chỉ khi đơn thu đủ và đã có vé. Token trả ĐÚNG MỘT LẦN, D1 chỉ lưu băm. Hạn = ngày dùng cuối của vé + 7 ngày. Đường dẫn là lộ vé ra ngoài
    // vĩnh viễn nên đóng dấu «đã lộ» cho mọi vé của đơn ngay lúc tạo (vé đã lộ không bao giờ về kho). Một lô: đường dẫn → nhật ký (chỉ số vé + hạn) → dấu lộ từng vé.
    route("POST", "/api/ve/duong-dan", "orders", async ({ chanGhiDonDaXoa, env, request, staff, isAssigned, tienDonVe, dienDoiTacCuaDon }) => {
      { const chan = chanNeuKhongCoO(staff); if (chan) return chan; }
      const raw = await readJson(request);
      const orderId = typeof raw?.orderId === "string" ? raw.orderId : "";
      if (!UUID_RE.test(orderId)) return BAD_JSON();
      const [chu, assigned] = await Promise.all([docChuDon(env.DB, orderId), isAssigned(orderId)]);
      if (chu === null) return DON_KHONG_THAY();
      if (!can(staff, "ve.cap.send", { ownerId: chu, assigned })) return KHONG_QUYEN_GUI();
      { const xoa = await chanGhiDonDaXoa(orderId); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      const don = await docDonVe(env.DB, { tienDonVe, dienDoiTacCuaDon }, orderId);
      const [den, dsLo] = await Promise.all([docHanCuoiCuaDon(env.DB, orderId), docPhanBoMoKemLo(env.DB, orderId, null)]);
      // Chưa giữ vé nào: giữ đúng thứ tự cũ (cổng tiền → 409). Có vé: CHỈ vé mở được mới đóng dấu lộ (ADR-0175 Đ2.5); vé hãng ngoài chưa qua cổng tiền hiện lên trang khách sau,
      // khi cổng đạt (trang khách xét lại từng vé). Hạn đường dẫn vẫn tính trên MỌI vé đang giữ.
      if (dsLo.length === 0 && !moTheoTien(don, false)) return CHUA_MO_VE(don, staff, chu);
      const ds = locVeMoDuoc(don, dsLo).map((p) => p.id);
      if (dsLo.length > 0 && ds.length === 0) return CHUA_MO_VE(don, staff, chu);
      if (den === null || ds.length === 0) return error(409, "chua_co_ve", "Đơn chưa được giữ vé nào nên chưa tạo được đường dẫn cho khách.");
      const token = taoToken();
      const hetHan = hanDuongDan(den);
      const at = new Date().toISOString();
      const id = crypto.randomUUID();
      await env.DB.batch([
        cauChenLink(env.DB, { id, orderId, bam: await bamToken(token), hetHan, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_tao_duong_dan", at, orderId, targetType: "ve", targetId: orderId, detail: `Tạo đường dẫn vé cho khách · ${ds.length} vé · hạn ${hetHan.slice(0, 10)}` }),
        ...ds.map((a) => cauDanhDauLo(env.DB, a, at, staff.id)),
      ]);
      return json({ id, duongDan: `/ve/${token}`, hetHan });
    }),

    route("POST", "/api/ve/duong-dan/:id/thu-hoi", "orders", async ({ chanGhiDonDaXoa, env, staff, params, isAssigned }) => {
      { const chan = chanNeuKhongCoO(staff); if (chan) return chan; }
      const id = params.id!;
      if (!UUID_RE.test(id)) return VE_KHONG_THAY();
      const link = await docLinkTheoId(env.DB, id);
      if (!link) return VE_KHONG_THAY();
      const [chu, assigned] = await Promise.all([docChuDon(env.DB, link.order_id), isAssigned(link.order_id)]);
      if (chu === null) return VE_KHONG_THAY();
      if (!can(staff, "ve.cap.send", { ownerId: chu, assigned })) return KHONG_QUYEN_GUI();
      { const xoa = await chanGhiDonDaXoa(link.order_id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      const at = new Date().toISOString();
      await env.DB.batch([
        cauThuHoiLink(env.DB, id, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_thu_hoi_duong_dan", at, orderId: link.order_id, targetType: "ve", targetId: link.order_id, detail: "Thu hồi đường dẫn vé của khách" }, "changes() > 0"),
      ]);
      return json({ ok: true });
    }),

    // QUÉT VÉ TOUR ĐẢO (ADR-0175 Đ3; đặc tả §2.5). Cổng `staff` (Hướng dẫn viên, Tài xế vào được); quyền ở ô `ve.quet.tinh` / `ve.quet.xem`. Mã vé chỉ ở THÂN, không URL; không bao giờ vào nhật ký,
    // phản hồi hay câu lỗi (chỉ 4 ký tự cuối). Mã lạ và vé hãng ngoài trả CÙNG một câu, KHÔNG ghi lượt (không để dò mã). Không tên khách, SĐT, giá; mã đơn chỉ khi người quét có `order.view` trên đơn.
    // Một lô D1: câu chèn có gác → nhật ký gác `changes() > 0`. Thua cạnh tranh: đọc lại lượt thắng, trả «Đã dùng».
    // MÀN ĐỐI CHIẾU (ADR-0175 §2.7; ô `ve.doi-chieu.view`: Kế toán, Quản trị, Toàn quyền, Quản lý bán hàng). Theo NGÀY ĐI: mỗi dịch vụ có vé Tour Đảo, số khách theo đơn ĐÃ XÁC NHẬN (không em bé, không đơn huỷ)
    // so với số khách đã quét «đã dùng». Chỉ báo, không tự sửa. Kèm sổ vé Tour Đảo (năm ô, toàn kho). Không tên khách, SĐT, giá, mã đơn, mã vé. Không đọc được đơn ⇒ 503 (không đoán «không có khách»).
    route("GET", "/api/ve/doi-chieu", "office", async ({ env, request, staff, dichVuChoDoiChieu }) => {
      if (!can(staff, "ve.doi-chieu.view")) return error(403, "forbidden", "Bạn không có quyền xem đối chiếu vé.");
      const ngay = ngayHoi(request);
      if (ngay === null) return error(400, "invalid_input", "Ngày không hợp lệ (cần dạng năm-tháng-ngày).");
      const dv = await dichVuChoDoiChieu(ngay);
      if (dv === null) return error(503, "khong_doc_duoc_don", "Chưa đọc được đơn của ngày này, hãy thử lại.");
      const ids = dv.map((d) => d.serviceId);
      const codes = [...new Set(dv.map((d) => d.catalogCode))];
      // Lọc theo NGUỒN VÉ của danh mục (như `/api/ve/don`), không theo «đang giữ vé»: dịch vụ Tour Đảo đã xác nhận mà thiếu hết vé vẫn phải hiện (đó chính là chênh lệch cần thấy). Tên theo danh mục, nhất quán theo mã.
      const [daDung, nguon, ten, soVe] = await Promise.all([daDungTheoDichVuLo(env.DB, ids), nguonVeTheoMa(env.DB, codes), tenDichVuLichSu(env.DB, codes), soVeTourDao(env.DB)]);
      const gom = new Map<string, { dichVu: string; soKhachTheoDon: number; daDung: number }>();
      for (const d of dv) {
        const dung = daDung.get(d.serviceId) ?? 0;
        if (nguon.get(d.catalogCode) !== "TOUR_DAO" && dung === 0) continue;
        const g = gom.get(d.catalogCode) ?? { dichVu: ten.get(d.catalogCode) ?? d.tenDichVu, soKhachTheoDon: 0, daDung: 0 };
        g.soKhachTheoDon += d.soKhach; g.daDung += dung; gom.set(d.catalogCode, g);
      }
      const dong = [...gom.values()].map((g) => ({ ...g, chenhLech: g.soKhachTheoDon - g.daDung })).sort((a, b) => a.dichVu.localeCompare(b.dichVu, "vi"));
      return json({ ngay, dong, soVe: { daTao: soVe.da_tao, trongKho: soVe.trong_kho, daCapChuaMo: soVe.da_cap_chua_mo, daMoChuaDung: soVe.da_mo_chua_dung, daDung: soVe.da_dung, daHuy: soVe.da_huy } });
    }),

    // THEO DÕI NGƯỜI QUÉT (ADR-0175 Đ3 mục 6, 7): số lượt của từng người trong một ngày — tính, chỉ xem, từ chối, đã bỏ. Cùng ô quyền với màn đối chiếu. Không mã vé, không khách.
    route("GET", "/api/ve/nguoi-quet", "office", async ({ env, request, staff, nhanNhanVien }) => {
      if (!can(staff, "ve.doi-chieu.view")) return error(403, "forbidden", "Bạn không có quyền xem người quét vé.");
      const ngay = ngayHoi(request);
      if (ngay === null) return error(400, "invalid_input", "Ngày không hợp lệ (cần dạng năm-tháng-ngày).");
      const rows = await nguoiQuetTheoNgay(env.DB, ngay);
      const ten = (await nhanNhanVien(rows.flatMap((r) => (r.nguoi ? [r.nguoi] : [])))) ?? new Map<string, string>();
      return json({ ngay, coTheBoLuot: passesAdminGate(staff), dong: rows.map((r) => ({ nguoi: (r.nguoi ? ten.get(r.nguoi) : null) || "Không rõ tên", daTinh: r.da_tinh, chiXem: r.chi_xem, tuChoi: r.tu_choi, daBo: r.da_bo })) });
    }),

    // DANH SÁCH LƯỢT ĐÃ DÙNG ĐỂ BỎ (ADR-0175 Đ3 mục 7): Quản trị, Toàn quyền bỏ lượt quét bất kỳ lúc nào, nên màn theo dõi người quét liệt kê lượt «đã dùng» chưa bỏ của ngày. Người khác 403.
    // Chỉ id lượt, giờ, tên người quét, tên dịch vụ in trên vé, 4 ký tự cuối: không mã vé, không khách, SĐT, giá. Bỏ lượt đi qua `POST /api/ve/quet/:id/bo` (lý do bắt buộc, nhật ký).
    route("GET", "/api/ve/luot-quet", "office", async ({ env, request, staff, nhanNhanVien }) => {
      if (!can(staff, "ve.doi-chieu.view") || !passesAdminGate(staff)) return error(403, "forbidden", "Chỉ Quản trị, Quản trị hệ thống xem danh sách lượt quét để bỏ.");
      const ngay = ngayHoi(request);
      if (ngay === null) return error(400, "invalid_input", "Ngày không hợp lệ (cần dạng năm-tháng-ngày).");
      const rows = await luotDaTinhTheoNgay(env.DB, ngay);
      const ten = (await nhanNhanVien(rows.flatMap((r) => (r.scanned_by ? [r.scanned_by] : [])))) ?? new Map<string, string>();
      return json({ ngay, dong: rows.map((r) => ({ id: r.id, luc: r.scanned_at, nguoi: (r.scanned_by ? ten.get(r.scanned_by) : null) || "Không rõ tên", dichVu: r.dich_vu, soCuoi: r.so_cuoi })) });
    }),

    // Đường gọi chính của trang Quét vé: báo người gọi quét được không và có tính «đã dùng» không. Cùng ô quyền với route quét; không chạm dữ liệu vé.
    route("GET", "/api/ve/quet/quyen", "staff", async ({ staff }) => {
      const tinh = can(staff, "ve.quet.tinh");
      if (!tinh && !can(staff, "ve.quet.xem")) return error(403, "forbidden", "Bạn không có quyền quét vé.");
      return json({ tinh });
    }),

    route("POST", "/api/ve/quet", "staff", async ({ env, request, staff, donChoQuet, tienDonVe, dienDoiTacCuaDon, nhanNhanVien, soCanThuKhach }) => {
      const quyenTinh = can(staff, "ve.quet.tinh");
      if (!quyenTinh && !can(staff, "ve.quet.xem")) return error(403, "forbidden", "Bạn không có quyền quét vé.");
      const raw = await readJson(request);
      if (raw === null) return BAD_JSON();
      const ma = typeof raw.ma === "string" ? raw.ma.trim() : "";
      const xn = typeof raw.xacNhan === "object" && raw.xacNhan !== null ? (raw.xacNhan as Record<string, unknown>) : {};
      const xacNhan = { lechNgay: xn.lechNgay === true, chuaThu: xn.chuaThu === true, vuotKhach: xn.vuotKhach === true, nhapTay: xn.nhapTay === true };
      const at = new Date().toISOString();
      const homNay = vnToday(new Date(at));
      // ADR-0217 Đ2: chuỗi đúng dạng số sê-ri (VE_ + 8 chữ cái, sau khi bỏ khoảng trắng và đổi chữ hoa) thì tra theo số sê-ri và coi là GÕ TAY; ngược lại tra theo mã QR như cũ.
      const soSeriGo = chuanHoaSoSeri(raw.ma);
      const nhapTay = soSeriGo !== null;
      let row = nhapTay ? await docVeQuetTheoSeri(env.DB, soSeriGo) : ma.length > 0 && ma.length <= 100 ? await docVeQuet(env.DB, ma) : null;
      const rong = { dichVu: "", nhomKhach: "", ngayDi: null, soCuoi: "" };
      if (row === null || row.nguon === "HANG_NGOAI") {
        const kq = ketQuaQuet(null, { homNay, quyenTinh, xacNhan });
        return json({ mau: kq.mau, ma: kq.ma, ghi: null, cau: CAU_QUET[kq.ma], ...rong });
      }
      // ADR-0238 Đ1 (Task 6): phân bổ mới nhất của vé thuộc đơn đang ở Thùng rác (trước `donChoQuet` — không đọc gì của đơn):
      //  - phân bổ còn giữ, hoặc vé đã huỷ (vé từng gửi khách của đơn đó) ⇒ 410, KHÔNG mã đơn, KHÔNG ghi lượt quét;
      //  - phân bổ đã trả và vé đã về kho (vòng sửa 1, m1) ⇒ quét như vé trong kho chưa cấp: bỏ mọi khoá của đơn cũ (lượt quét «chưa giao» không gắn đơn, không mã đơn).
      if (row.order_id !== null && (await donDaXoa(env.DB, row.order_id))) {
        if (row.released_at === null || row.ve_status === "VOID") return error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA);
        row = { ...row, allocation_id: null, order_id: null, order_service_id: null, nhom: null, revealed_at: null, released_at: null };
      }
      let dich: Awaited<ReturnType<typeof donChoQuet>> = null;
      let don: DonVe | null = null;
      if (row.order_id !== null && row.order_service_id !== null) {
        dich = await donChoQuet(row.order_id, row.order_service_id, staff.id);
        if (dich === null) return error(503, "khong_doc_duoc_don", "Chưa đọc được đơn của vé này, hãy quét lại.");
        don = await docDonVe(env.DB, { tienDonVe, dienDoiTacCuaDon }, row.order_id);
      }
      const tenNguoiQuet = async (id: string | null): Promise<string> => (id === null ? "" : ((await nhanNhanVien([id]))?.get(id) ?? ""));
      const [daDung, soLuotDaTinh] = await Promise.all([docLuotDaTinh(env.DB, row.ticket_id), row.order_service_id !== null ? demLuotDaTinh(env.DB, row.order_service_id) : Promise.resolve(0)]);
      const ve: VeQuet = {
        nguon: row.nguon, trangThaiVe: row.ve_status, trangThaiDon: dich?.trangThai ?? null, daMo: row.revealed_at !== null, tuNgay: row.valid_from, denNgay: row.valid_to,
        daDung: daDung ? { luc: daDung.scanned_at, nguoi: await tenNguoiQuet(daDung.scanned_by) } : null, ngayDi: dich?.ngayDi ?? null,
        moTheoTien: don ? moTheoTien(don, false) : true, soLuotDaTinh, soKhachHieuLuc: dich?.soKhachHieuLuc ?? 0, nhapTay,
      };
      const kq = ketQuaQuet(ve, { homNay, quyenTinh, xacNhan });
      const nhomKhach = NHAN_NHOM_LO[(row.nhom ?? row.nhom_lo) as keyof typeof NHAN_NHOM_LO] ?? "";
      const chung = { dichVu: row.printed_name, nhomKhach, ngayDi: dich?.ngayDi ?? null, soCuoi: row.cuoi, soSeri: row.so_seri, ...(dich?.maDon ? { maDon: dich.maDon } : {}) };
      const phanHoi = (mau: typeof kq.mau, maKq: typeof kq.ma, ghi: typeof kq.ghi, cau: string, lanQuetId?: string) => json({ mau, ma: maKq, ghi, cau, ...chung, ...(lanQuetId ? { lanQuetId } : {}) });
      const cauDaDung = (d: { luc: string; nguoi: string }) => `${CAU_QUET.DA_DUNG} lúc ${gioVn(d.luc)}${d.nguoi ? ` bởi ${d.nguoi}` : ""}`;
      if (kq.ghi === null) {
        let cau = CAU_QUET[kq.ma];
        // Quyết định A Đ9: đơn của đối tác còn nợ Tour Đảo ⇒ một câu chung, không kèm số; đơn khác giữ câu cũ (người xem được tiền thấy số còn thiếu theo sổ bán lẻ). Chọn câu ở MỘT hàm thuần.
        if (kq.ma === "CHUA_THU_DU") cau = cauChuaThuDu({ doiTacConNo: vangDoDoiTacNo(don?.tien ?? null), conThieu: dich?.xemTien && don?.tien && !(don.tien.congNoDoiTac?.luatSoMoi && seesOnlyAssignedOrders(staff)) /* ADR-0295 C2 */ ? dauNghin(Math.max(0, don.tien.phaiThu - don.tien.daThu)) : null, luatSoMoi: don?.tien?.congNoDoiTac?.luatSoMoi && row.order_id !== null ? { canThu: await soCanThuKhach(row.order_id) } : null });
        return phanHoi(kq.mau, kq.ma, null, cau);
      }
      const id = crypto.randomUUID();
      const can_ = canXacNhanQuet(ve, homNay);
      await env.DB.batch([
        cauChenLuotQuet(env.DB, {
          id, ticketId: row.ticket_id, allocationId: row.allocation_id, orderId: row.order_id, serviceId: row.order_service_id, ketQua: kq.ghi, lyDo: kq.ma,
          xacNhan: kq.ghi === "TU_CHOI" ? { lechNgay: null, chuaThu: null, vuotKhach: null } : can_, at, by: staff.id, nhapTay,
        }),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_quet", at, orderId: row.order_id ?? undefined, targetType: "ve", targetId: row.order_service_id ?? row.ticket_id, detail: `Quét vé · ${NHAN_GHI_QUET[kq.ghi]} · ${row.so_seri ? `số sê-ri ${row.so_seri}` : `số cuối ${row.cuoi}`}${nhapTay ? " · nhập tay" : ""}` }, "changes() > 0"),
      ]);
      // Lượt của mình KHÔNG vào sổ (thua cạnh tranh, hoặc gác chèn từ chối vì vé vừa đổi trạng thái): không bao giờ trả `lanQuetId` của dòng không có.
      if (!(await coLuotQuet(env.DB, id))) {
        const thang = kq.ghi === "DA_TINH" ? await docLuotDaTinh(env.DB, row.ticket_id) : null;
        if (thang === null) return error(409, "ve_vua_doi", "Vé vừa đổi trạng thái, hãy quét lại.");
        return phanHoi("DO", "DA_DUNG", null, cauDaDung({ luc: thang.scanned_at, nguoi: await tenNguoiQuet(thang.scanned_by) }));
      }
      return phanHoi(kq.mau, kq.ma, kq.ghi, kq.ghi === "TU_CHOI" ? (kq.ma === "DA_DUNG" && ve.daDung ? cauDaDung(ve.daDung) : CAU_QUET[kq.ma]) : CAU_HOP_LE[kq.ghi], id);
    }),

    // BỎ LƯỢT QUÉT (ADR-0175 Đ3 mục 7): người quét trong 5 phút kể từ lúc quét, hoặc Quản trị, Toàn quyền bất kỳ lúc nào; bắt buộc lý do (≥ 5 ký tự, không chứa mã vé); nhật ký `ve_bo_luot_quet`.
    route("POST", "/api/ve/quet/:id/bo", "staff", async ({ env, request, staff, params }) => {
      if (!can(staff, "ve.quet.tinh") && !can(staff, "ve.quet.xem")) return error(403, "forbidden", "Bạn không có quyền quét vé.");
      const id = params.id!;
      if (!UUID_RE.test(id)) return error(404, "not_found", "Không tìm thấy lượt quét.");
      const raw = await readJson(request);
      if (raw === null) return BAD_JSON();
      const lyDo = typeof raw.lyDo === "string" ? raw.lyDo.trim() : "";
      if (lyDo.length < 5 || lyDo.length > 300) return error(400, "invalid_input", "Hãy ghi lý do bỏ lượt quét (từ 5 đến 300 ký tự).");
      if (chuaMaHoacSdt(lyDo)) return error(400, "invalid_input", "Lý do không được chứa số điện thoại hoặc mã vé.");
      const luot = await docLuotQuet(env.DB, id);
      if (luot === null) return error(404, "not_found", "Không tìm thấy lượt quét.");
      if (luot.voided_at !== null) return error(409, "da_bo", "Lượt quét này đã được bỏ.");
      const at = new Date().toISOString();
      const trongHan = luot.scanned_by === staff.id && Date.parse(at) - Date.parse(luot.scanned_at) <= PHUT_TU_BO_LUOT * 60_000;
      if (!trongHan && !passesAdminGate(staff)) return error(403, "forbidden", `Chỉ người quét bỏ được lượt quét trong ${PHUT_TU_BO_LUOT} phút. Sau đó hãy nhờ Quản trị.`);
      await env.DB.batch([
        cauBoLuotQuet(env.DB, id, at, staff.id, lyDo),
        auditStatement(env.DB, { staffId: staff.id, action: "ve_bo_luot_quet", at, orderId: luot.order_id ?? undefined, targetType: "ve", targetId: id, detail: `Bỏ lượt quét · lý do: ${lyDo}` }, "changes() > 0"),
      ]);
      // Hai người cùng bỏ một lượt: bên thua (câu cập nhật không đổi dòng nào, nhật ký không ghi) nhận 409, không báo «đã bỏ» thay người khác.
      const sau = await docLuotQuet(env.DB, id);
      if (sau?.voided_at !== at || sau.voided_by !== staff.id) return error(409, "da_bo", "Lượt quét này đã được bỏ.");
      return json({ ok: true });
    }),

    // HAI ROUTE CÔNG KHAI CHỈ ĐỌC (ADR-0153 Đ2). Cùng một khuôn: giới hạn tốc độ (đặt chỗ TRƯỚC khi tra; thành công thì trả chỗ nên chỉ lần SAI mới tính) → tra theo BĂM token
    // → so băm hằng thời gian → hạn / thu hồi. Sai, hết hạn, thu hồi, vé ngoài khoảng: CÙNG một 404 (cùng thân, cùng đầu). Trang không script, không tên khách / mã đơn / giá / mã vé.
    // ADR-0171 Đ2: vé ĐÃ có dấu lộ thì khách vẫn xem như cũ (không tắt đường dẫn đã gửi); vé CHƯA có dấu chỉ hiện và chỉ trả ảnh khi cổng tiền của đơn đạt (`veMoDuoc` trên `tienDonVe`: Trả trước phải thu đủ, Trả sau trong hạn mở trước). Không đọc được tiền ⇒ chưa đạt. SỐ THỨ TỰ vé (`slot`) tính trên DANH SÁCH ĐỦ vé đang giữ rồi mới lọc: lọc không được làm dồn số, vé hiện thêm không làm đổi số vé cũ.
    route("GET", "/ve/:token", "public", async ({ env, request, params, tienDonVe, dienDoiTacCuaDon }) => {
      const kq = await mocDuongDanKhach(env, request, params.token!);
      if (kq.loi) return kq.loi;
      if (await donDaXoa(env.DB, kq.link.order_id)) {
        await kq.tra(); // token ĐÚNG: trả chỗ của bộ đếm chống dò như lần mở thành công
        return daXoaDuongDan();
      }
      const ve = await docVeCuaLink(env.DB, kq.link.order_id);
      if (ve.length === 0) return khongThayDuongDan();
      // Vé đã có dấu lộ luôn hiện (như cũ); vé chưa có dấu xét TỪNG VÉ theo nguồn (ADR-0175 Đ2.5) — chỉ đọc dữ kiện đơn khi có vé chưa lộ.
      const don = ve.some((v) => v.revealed_at === null) ? await docDonVe(env.DB, { tienDonVe, dienDoiTacCuaDon }, kq.link.order_id) : null;
      const hien = ve.map((v, i) => ({ v, slot: i + 1 })).filter((x) => x.v.revealed_at !== null || (don !== null && veMoDuoc(don, { nguon: x.v.nguon, daMo: false })));
      const at = new Date().toISOString();
      await env.DB.batch([cauDemMoLink(env.DB, kq.link.id, at), ...hien.map((x) => cauDanhDauLo(env.DB, x.v.id, at, null))]);
      await kq.tra();
      const html = trangVeKhach(params.token!, hien.map((x) => ({ slot: x.slot, nhom: x.v.pax_group as "ADULT" | "CHILD" | "SENIOR", tuNgay: x.v.valid_from, denNgay: x.v.valid_to })), ve.length - hien.length);
      return new Response(html, { status: 200, headers: { ...DAU_KHACH, "content-type": "text/html; charset=utf-8", "content-security-policy": CSP_KHACH } });
    }),

    route("GET", "/api/ve-khach/:token/anh/:slot", "public", async ({ env, request, params, tienDonVe, dienDoiTacCuaDon }) => {
      const kho = env.VE_DIEN_TU;
      if (!kho) return khongThayDuongDan();
      const kq = await mocDuongDanKhach(env, request, params.token!);
      if (kq.loi) return kq.loi;
      if (await donDaXoa(env.DB, kq.link.order_id)) {
        await kq.tra();
        return daXoaDuongDan(); // ADR-0238 Đ1: TRƯỚC dấu lộ và kho
      }
      const slot = /^[1-9][0-9]{0,2}$/.test(params.slot!) ? Number(params.slot) : 0;
      const ve = await docVeCuaLink(env.DB, kq.link.order_id);
      const v = slot >= 1 ? ve[slot - 1] : undefined;
      if (!v) return khongThayDuongDan();
      if (v.revealed_at === null && !veMoDuoc(await docDonVe(env.DB, { tienDonVe, dienDoiTacCuaDon }, kq.link.order_id), { nguon: v.nguon, daMo: false })) return khongThayDuongDan(); // ADR-0171 Đ2: vé chưa mở + cổng tiền chưa đạt ⇒ 404 TRƯỚC nhật ký, dấu lộ và kho
      const at = new Date().toISOString();
      await env.DB.batch([cauDanhDauLo(env.DB, v.id, at, null)]);
      const obj = await kho.get(v.storage_key);
      if (!obj) return khongThayDuongDan();
      await kq.tra();
      return new Response(obj.body, { status: 200, headers: { ...dauPhanHoiTepChung({ id: v.id, loai: loaiTuMime(v.content_kind), tenDau: "ve" }) } });
    }),
  ],
};
// ADR-0288: phần «Xoá hẳn» đơn của module — CHỈ gốc lắp ráp gọi (`lapRapXoaHan` ở src/index.ts).
export { xoaHanVe } from "./xoa-han-repo";
// ADR-0291: phần của ve-dien-tu trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiVeDienTu } from "./xoa-han-loai-repo.ts";
