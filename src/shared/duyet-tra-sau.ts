// Luật thuần của lệnh «Duyệt trả sau» cho từng đơn (ADR-0273). Không I/O; dùng chung máy chủ và giao diện. Tiền `INTEGER` VNĐ.
// Lệnh chuyển MỘT đơn Thanh toán ngay đã xác nhận, đã giữ đủ vé, thành đơn Trả sau trong hai mức trần do Toàn quyền đặt (bảng chính sách có ngày hiệu lực). Lệnh KHÔNG xét hạn
// mức còn lại của bên đặt (ADR-0273 Đ1 mục 6): hai mức trần độc lập với hạn mức.
import { EMAIL_TRONG_CHU, chuaMaHoacSdt } from "./text-guards.ts";
import { CAU_LY_DO_CO_SO } from "./thung-rac.ts";
import { CAU_CHO_HAU_KIEM, CAU_CO_DON_QUA_HAN, dongTien, kiemSoGio } from "./tra-sau.ts";

/** Trần kỹ thuật của mỗi mức trần (cùng số với `bil_credit_setting`, migration 0143): 10 tỷ đồng. */
export const TRAN_KY_THUAT = 10_000_000_000;

/** Dòng chính sách đang áp dụng (ADR-0273 Đ2 mục 1). `hieuLucTu`: mốc ISO UTC. */
export interface ChinhSachDuyet { readonly bat: boolean; readonly tranDon: number; readonly tranDoiTac: number; readonly gioTra: number; readonly gioAnHan: number; readonly hieuLucTu: string }

/** Mã từ chối của cổng duyệt (billing). Mã về trạng thái đơn (nháp, huỷ, đã là Trả sau, thiếu vé…) do route của `orders` trả — xem `MA_DON_KHONG_DUYET`. */
export type MaKhongDuyet = "ben_dat_cua_nguoi_duyet" | "duyet_tra_sau_tat" | "ben_dat_khong_phai_doi_tac" | "cho_hau_kiem" | "co_don_qua_han" | "don_da_thu_du" | "vuot_tran_don" | "vuot_tran_doi_tac";

/** Mã từ chối của nhánh sửa tăng ở đơn theo duyệt — tập con của `MaKhongDuyet`, cũng là mã của cổng Trả sau (`MaKhongTraSau`). */
export type MaKhongTangTheoDuyet = Extract<MaKhongDuyet, "duyet_tra_sau_tat" | "cho_hau_kiem" | "co_don_qua_han" | "vuot_tran_don" | "vuot_tran_doi_tac">;
/** ADR-0198, ADR-0273 Đ1 mục 12: tài khoản Đối tác không thấy số trần — câu vượt trần gửi cho đối tác không có số. */
export const CAU_VUOT_TRAN_DOI_TAC = "Số tiền tăng thêm vượt mức được trả sau của đơn này. Liên hệ Tour Đảo.";

/** ADR-0273 Đ1 mục 1 («không ai tự cho mình nợ»): người duyệt có hồ sơ là bên đặt của đơn, hoặc đang gắn với tổ chức là bên đặt (người quản lý, thành viên) — khuôn «không tự cấp hạn mức cho hồ sơ của chính mình» của ADR-0172. Route trả 403. */
export const CAU_BEN_DAT_CUA_NGUOI_DUYET = "Bạn không duyệt trả sau được cho đơn mà bên đặt là chính bạn hoặc tổ chức của bạn. Nhờ người khác duyệt.";
export const CAU_DUYET_TAT = "Chưa bật duyệt trả sau cho từng đơn. Nhờ Quản trị hệ thống đặt mức trần ở màn Cấp độ đại lý.";
export const CAU_BEN_DAT_KHONG_PHAI_DOI_TAC = "Chỉ duyệt trả sau được cho đơn có bên đặt là đối tác. Khách lẻ không dùng được trả sau theo duyệt.";
export const CAU_DON_DA_THU_DU = "Đơn này đã thu đủ tiền nên không cần duyệt trả sau.";
const cauVuotTranDon = (so: number, tran: number, tang: boolean): string =>
  tang ? `Sau khi tăng, công nợ của đơn là ${dongTien(so)}, vượt mức trần duyệt trả sau cho mỗi đơn là ${dongTien(tran)}.` : `Công nợ của đơn ${dongTien(so)} vượt mức trần duyệt trả sau cho mỗi đơn là ${dongTien(tran)}.`;
const cauVuotTranDoiTac = (tong: number, tran: number, dangNo: number, tang: boolean): string =>
  `${tang ? "Sau khi tăng" : "Duyệt đơn này"} thì bên đặt nợ theo duyệt ${dongTien(tong)}, vượt mức trần cho mỗi đối tác là ${dongTien(tran)} (đang nợ theo duyệt ${dongTien(dangNo)}).`;

export type KetQuaDuyet =
  | { ok: true; no: number; tranDon: number; tranDoiTac: number; gioTra: number; gioAnHan: number }
  | { ok: false; ma: MaKhongDuyet; cau: string };

/**
 * Trả lời của cổng duyệt của billing cho `orders` (qua hàm tiêm `ctx.kiemDuyetTraSau`): đạt ⇒ kèm phiên bản công nợ của bên đặt ĐÃ ĐỌC TRƯỚC khi tính nợ — lô duyệt gác đúng
 * số này (hai lệnh làm tăng nợ cùng lúc chỉ một lệnh qua, ADR-0168 Đ2 mục 4).
 */
export type KetQuaKiemDuyet = (Extract<KetQuaDuyet, { ok: true }> & { version: number }) | Extract<KetQuaDuyet, { ok: false }>;

/**
 * Cổng duyệt (ADR-0273 Đ1 mục 2c, 2d, 2e, 2g; Đ2 mục 2–4) — billing gọi SAU khi đọc số. Thứ tự từ chối: bên đặt là của chính người duyệt → công tắc → loại bên đặt → chờ hậu kiểm → có đơn quá hạn → đã thu đủ →
 * trần mỗi đơn → trần mỗi đối tác. `laDoiTacKhongLe`: bên đặt đang mở ít nhất một loại đối tác thoả điều kiện cấp hạn mức mà KHÔNG phải «Khách lẻ». `noCuaDon`: «Công nợ còn lại»
 * của đơn đang duyệt. `noTheoDuyet`: tổng «Công nợ còn lại» của các đơn theo duyệt KHÁC của bên đặt. `hanMuc`: số giờ của hạn mức đang hiệu lực (null = không có) — có thì hạn trả
 * theo hạn mức, không thì theo chính sách.
 */
export function quyetDuyetTraSau(i: {
  /** Bên đặt là hồ sơ của chính người duyệt, hoặc tổ chức người duyệt đang gắn. BẮT BUỘC; thiếu (lời gọi không kiểu) ⇒ coi như đúng — phía an toàn về tiền. */
  benDatCuaNguoiDuyet: boolean;
  chinhSach: ChinhSachDuyet | null; laDoiTacKhongLe: boolean; choHauKiem: boolean; coDonQuaHan: boolean; noCuaDon: number; noTheoDuyet: number; hanMuc: { gioTra: number; gioAnHan: number } | null;
}): KetQuaDuyet {
  if (i.benDatCuaNguoiDuyet !== false) return { ok: false, ma: "ben_dat_cua_nguoi_duyet", cau: CAU_BEN_DAT_CUA_NGUOI_DUYET };
  if (!i.chinhSach || !i.chinhSach.bat) return { ok: false, ma: "duyet_tra_sau_tat", cau: CAU_DUYET_TAT };
  if (i.laDoiTacKhongLe !== true) return { ok: false, ma: "ben_dat_khong_phai_doi_tac", cau: CAU_BEN_DAT_KHONG_PHAI_DOI_TAC };
  // `!== false`: lời gọi không kiểu thiếu cờ ⇒ coi như đang chờ — phía an toàn về tiền (khuôn `quyetTraSau`).
  if (i.choHauKiem !== false) return { ok: false, ma: "cho_hau_kiem", cau: CAU_CHO_HAU_KIEM };
  if (i.coDonQuaHan) return { ok: false, ma: "co_don_qua_han", cau: CAU_CO_DON_QUA_HAN };
  if (!(i.noCuaDon > 0)) return { ok: false, ma: "don_da_thu_du", cau: CAU_DON_DA_THU_DU };
  const { tranDon, tranDoiTac } = i.chinhSach;
  if (i.noCuaDon > tranDon) return { ok: false, ma: "vuot_tran_don", cau: cauVuotTranDon(i.noCuaDon, tranDon, false) };
  const tong = i.noTheoDuyet + i.noCuaDon;
  if (tong > tranDoiTac) return { ok: false, ma: "vuot_tran_doi_tac", cau: cauVuotTranDoiTac(tong, tranDoiTac, i.noTheoDuyet, false) };
  const gio = i.hanMuc ?? i.chinhSach;
  return { ok: true, no: i.noCuaDon, tranDon, tranDoiTac, gioTra: gio.gioTra, gioAnHan: gio.gioAnHan };
}

/**
 * Sửa tăng tiền ở đơn theo duyệt (ADR-0273 Đ1 mục 7): phần tăng phải còn trong hai mức trần HIỆN HÀNH; công tắc tắt thì không tăng được; không xét hạn mức. `noCuaDon`: nợ hiện tại
 * của chính đơn; `noTheoDuyet`: tổng nợ theo duyệt của bên đặt GỒM cả đơn này. Kế hoạch 17/12 (AI tự áp, chỉ siết): bên đặt chờ hậu kiểm hoặc có đơn quá hạn thì cũng không tăng,
 * như hai loại Trả sau đang có.
 */
export function quyetTangTheoDuyet(i: { chinhSach: ChinhSachDuyet | null; choHauKiem: boolean; coDonQuaHan: boolean; noCuaDon: number; noTheoDuyet: number; phanTang: number }):
  { ok: true } | { ok: false; ma: MaKhongTangTheoDuyet; cau: string } {
  if (!i.chinhSach || !i.chinhSach.bat) return { ok: false, ma: "duyet_tra_sau_tat", cau: "Duyệt trả sau cho từng đơn đang tắt nên chưa tăng được tiền của đơn trả sau theo duyệt." };
  if (i.choHauKiem !== false) return { ok: false, ma: "cho_hau_kiem", cau: CAU_CHO_HAU_KIEM };
  if (i.coDonQuaHan) return { ok: false, ma: "co_don_qua_han", cau: CAU_CO_DON_QUA_HAN };
  const { tranDon, tranDoiTac } = i.chinhSach;
  const don = Math.max(0, i.noCuaDon) + i.phanTang;
  if (don > tranDon) return { ok: false, ma: "vuot_tran_don", cau: cauVuotTranDon(don, tranDon, true) };
  const tong = Math.max(0, i.noTheoDuyet) + i.phanTang;
  if (tong > tranDoiTac) return { ok: false, ma: "vuot_tran_doi_tac", cau: cauVuotTranDoiTac(tong, tranDoiTac, Math.max(0, i.noTheoDuyet), true) };
  return { ok: true };
}

const laTien = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x > 0 && x <= TRAN_KY_THUAT;
/** Thân của lệnh đặt chính sách (ADR-0273 Đ2 mục 6) — cùng ràng buộc với lớp cơ sở dữ liệu (migration 0239). */
export function kiemChinhSachDuyet(b: unknown): { ok: true; v: { bat: boolean; tranDon: number; tranDoiTac: number; gioTra: number; gioAnHan: number } } | { ok: false; cau: string } {
  const o = (b !== null && typeof b === "object" ? b : {}) as Record<string, unknown>;
  if (typeof o.bat !== "boolean") return { ok: false, cau: "Chọn bật hoặc tắt duyệt trả sau cho từng đơn." };
  if (!laTien(o.tranDon) || !laTien(o.tranDoiTac)) return { ok: false, cau: `Hai mức trần phải là số tiền nguyên lớn hơn 0, không quá ${dongTien(TRAN_KY_THUAT)}.` };
  if (o.tranDon > o.tranDoiTac) return { ok: false, cau: "Mức trần mỗi đơn không được lớn hơn mức trần mỗi đối tác." };
  if (!kiemSoGio(o.gioTra, 1)) return { ok: false, cau: "Thời hạn trả phải từ 1 đến 8760 giờ." };
  if (!kiemSoGio(o.gioAnHan, 0)) return { ok: false, cau: "Ân hạn phải từ 0 đến 8760 giờ." };
  return { ok: true, v: { bat: o.bat, tranDon: o.tranDon, tranDoiTac: o.tranDoiTac, gioTra: o.gioTra as number, gioAnHan: o.gioAnHan as number } };
}

const CO_EMAIL = new RegExp(EMAIL_TRONG_CHU.source); // không cờ `g`: không giữ `lastIndex` giữa hai lần gọi
/**
 * Lý do của người duyệt (ADR-0273 Đ1 mục 3): bắt buộc, tối đa 500 chữ. Lý do được chép vào nhật ký chỉ-thêm và dòng duyệt (mục 4 (iv): «không số điện thoại, không email»), nên
 * chặn số điện thoại, email, mã vé, dãy số dài bằng CÙNG hàm thuần với lý do Xoá của Thùng rác (`chuaMaHoacSdt`, src/shared/text-guards.ts) — người kiểm độc lập 17/12.
 */
export function kiemLyDoDuyet(lyDo: unknown): { ok: true; lyDo: string } | { ok: false; cau: string } {
  if (typeof lyDo !== "string" || lyDo.trim().length === 0 || lyDo.trim().length > 500) return { ok: false, cau: "Ghi lý do (tối đa 500 chữ) trước khi duyệt trả sau." };
  const chu = lyDo.trim();
  if (chuaMaHoacSdt(chu) || CO_EMAIL.test(chu)) return { ok: false, cau: CAU_LY_DO_CO_SO };
  return { ok: true, lyDo: chu };
}

/** Mã và câu về TRẠNG THÁI ĐƠN — route của `orders` trả (ADR-0273 Đ1 mục 2a, 2b, 2c, 2f; bài kiểm 7, 8): mỗi ca một mã riêng. */
export const MA_DON_KHONG_DUYET = {
  don_con_nhap: "Đơn còn nháp nên chưa duyệt trả sau được. Xác nhận đơn trước.",
  don_da_huy: "Đơn đã huỷ nên không duyệt trả sau được.",
  don_da_giao: "Đơn đã ở bước «Đối tác đã trả đủ» nên không duyệt trả sau được.",
  don_da_tra_sau: "Đơn này đã là đơn trả sau.",
  don_tra_luc_checkin: "Đơn «Trả lúc check-in» không duyệt trả sau được.",
  don_khong_phai_don_doi_tac: CAU_BEN_DAT_KHONG_PHAI_DOI_TAC,
  don_thieu_ve: "Đơn còn thiếu vé nên chưa duyệt trả sau được. Chờ vé vào kho và máy giữ đủ vé cho đơn.",
  // ADR-0278 Đ1 mục 2: chỉ dùng tên đã có trong bảng từ («Cần kiểm vé», «Còn vé, xác nhận đơn»).
  don_chua_con_ve: "Đơn còn thiếu vé ở dịch vụ «Cần kiểm vé» nhưng chưa được bấm «Còn vé, xác nhận đơn» cho dịch vụ đó, nên chưa duyệt trả sau được.",
} as const;
export type MaDonKhongDuyet = keyof typeof MA_DON_KHONG_DUYET;

/**
 * Trả lời của hàm tiêm «đơn đã giữ đủ vé chưa» (ADR-0273 Đ1 mục 11 (ii); ADR-0278 Đ2 mục 9 (i)): BA trạng thái — không đọc được thì lệnh duyệt trả 503, không coi là đủ.
 * «Thiếu» kèm MÃ DANH MỤC các dịch vụ «Có vé» đang thiếu (để `orders` so với cờ «Cần kiểm vé» của chính mình).
 */
export type DonDuVe = "du" | "khong_doc_duoc" | { readonly thieu: readonly string[] };

/**
 * ADR-0278 Đ1: đơn còn thiếu vé thì được duyệt «lúc chờ vé» khi MỌI dịch vụ đang thiếu đều cần kiểm vé ở cả lúc bấm duyệt (`canLucDuyet`) lẫn lúc bấm «Còn vé, xác nhận đơn»
 * của lần xác nhận hiện tại (`canLucConVe`; null = đơn không có «Còn vé» đó). Thứ tự từ chối: dịch vụ không cần kiểm vé lúc duyệt ⇒ `don_thieu_ve` (như ADR-0273);
 * còn lại ⇒ `don_chua_con_ve`.
 */
export function xetThieuVe(i: { maThieu: readonly string[]; canLucDuyet: ReadonlySet<string>; canLucConVe: ReadonlySet<string> | null }): "du" | "cho_ve" | "don_thieu_ve" | "don_chua_con_ve" {
  if (i.maThieu.length === 0) return "du";
  if (i.maThieu.some((m) => !i.canLucDuyet.has(m))) return "don_thieu_ve";
  if (i.canLucConVe === null || i.maThieu.some((m) => !i.canLucConVe!.has(m))) return "don_chua_con_ve";
  return "cho_ve";
}

/** 00:00 giờ Việt Nam (UTC+7, không đổi giờ mùa hè) của một ngày dân sự `YYYY-MM-DD`, dạng ISO UTC của `toISOString()`. */
const dauNgayVn = (ngay: string): string => new Date(Date.parse(`${ngay}T00:00:00.000+07:00`)).toISOString();
/** ADR-0278 Đ2 mục 6 (câu 1 — a): mốc gốc khi tới ngày đi mà vẫn thiếu vé = mốc muộn hơn của 00:00 ngày đi và lúc duyệt (hạn không bao giờ sớm hơn lúc duyệt + số giờ trả). */
export const mocGocHanChoVe = (i: { ngayDi: string; lucDuyet: string }): string => {
  const dau = dauNgayVn(i.ngayDi);
  return dau > i.lucDuyet ? dau : i.lucDuyet;
};
/** Đã tới mốc muộn nhất chưa: bây giờ không trước 00:00 giờ Việt Nam của ngày đi. */
export const daToiNgayDi = (i: { ngayDi: string; bayGio: string }): boolean => i.bayGio >= dauNgayVn(i.ngayDi);
