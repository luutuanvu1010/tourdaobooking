// Phần nghiệp vụ «Công nợ đại lý» (ADR-0182 Đ1 mục 9): MỘT chỗ giữ công thức, mọi màn (hạn mức, Trả sau của tôi, danh sách nợ, nhắc hạn, cổng huỷ, phiếu công nợ) gọi tới đây.
//   Tổng công nợ = Σ giá đại lý từng dòng (orders `giaDaiLyNhieuDon` — bản chụp lúc xác nhận, dòng thiếu mức tính giá bán lẻ, không kẹp âm) + Σ phí đưa đón (Đợt C, SV-PD-25).
//   Đã thu      = tiền Tour Đảo thật sự đã nhận: tổng khoản thu còn hiệu lực − khoản đang đối chiếu − phần bên đặt / người thu khác còn giữ (cùng hàm mở vé `soChuaVeCongTy`),
//                 trong đó «còn giữ» tính trên dòng sổ TIỀN (bỏ ba loại dòng thương mại): hoa hồng đã trừ trong Tổng công nợ, tính thêm ở đây là trừ hai lần sau «Đối tác đã trả đủ».
//                 ADR-0280 (chủ duyệt 22/12/2026) thêm hai loại: (d) tiền khách trả tại quầy nhà cung cấp đã được Kế toán xác nhận (Đ2 mục 1 — `tienQuayDaXacNhan`) và
//                 (e) phần khoản nộp của bên đặt vượt số tiền khách họ đang giữ, sau khi trừ phần nộp cho phí (Đ3 mục 2 — `nopVuotGiu`, khuôn `phiDaNop`).
//                 Bản vá L1 (24/12/2026): «nhân viên Tour Đảo cầm hộ» (loại (c) của ADR-0182 Đ1 mục 6) KHÔNG gồm người phía đối tác — người lập đơn thay mặt tổ chức,
//                 người của tổ chức bên đặt vào ngày ghi khoản thu (`phiaDoiTacNhieuDon`): tiền họ cầm chỉ vào Đã thu khi đã nộp về Công ty, dù khoản thu mang vai nhân viên.
//   Công nợ còn lại = Tổng công nợ − Đã thu (âm = Tour Đảo nợ đại lý, Đ1 mục 7). Có lần «Công ty trả» cho bên đặt thì + «Tour Đảo đã trả lại đối tác» (đơn cách cũ: ADR-0290).
//   Đơn theo LUẬT SỔ MỚI đã qua bước chốt (ADR-0283 Đ7): cả ba số đọc từ sổ (`soSauChot`), thêm «Tour Đảo đã trả lại đối tác»; bước chốt được dựng để số không nhảy ở lúc chuyển công thức.
// Đơn KHÔNG phải đơn đại lý giữ cách tính cũ (phải thu − đã về, ADR-0168 Đ2 mục 2). Số tiền chỉ tính ở máy chủ. KHÔNG tự kiểm quyền — route hỏi `can(` trước.
import { noMotDon } from "../../shared/tra-sau";
import { giaDaiLyNhieuDon, nguoiLapThayMat, type DongGiaDaiLy, type DongPhiGiaDaiLy } from "../orders";
import { tcLienKetCuaToChuc } from "../parties";
import { vnToday } from "../../shared/vn-date";
import { KHONG_AI_PHIA_DOI_TAC, LOAI_DONG_NGOAI_GIU_HO, coLienKetHieuLuc, hieuLuc, khoanChoXacNhan, mocGhiGoc, nopVuotGiu, congTyTraDonCu, phiaDoiTacDangGiu, phiDaNop, phiTrenSo, soChuaVeCongTy, soDuCap, soKhaiChuaNop, soSauChot, dongCuaPhieu, theoCongNoDaiLy, thuHoTienMat, tienQuayDaXacNhan, tinhConLai, soCongThucKhongThay, type ChotLuatMoi, type DoiChieuRow, type LineRow, type PhiaDoiTac } from "./rules";
import { kenhThuNhieuDon } from "./kenh-thu-repo";
import { donLuatMoiTrong } from "./so-luong-a-repo";
import { phanKhaiCuaDon } from "./khoan-khai";
import { khoanCuaDonNguon, nguoiCamCuaKhoan, ownerCompanyId, receiptsOfOrders, type KhoanChuoiDbRow } from "./repository";
import { tienNhieuDon, toReceiptRow } from "./service";
import { dongCuaCacDon, doiChieuCuaCacDon, donTraSauTheoId } from "./tra-sau-repo";

/** Đơn cần tính: `booker_party_id` là «người lập» của hàm mở vé (ADR-0171); `status` để áp luật đơn huỷ. */
export interface DonCongNo { id: string; booker_party_id: string | null; status: string }

/**
 * Phiếu công nợ của MỘT đơn đại lý (ADR-0182 Đ2 mục 2). `congTyCho` (phần B, Đ2 mục 4): tổng khoản «Công ty thu» còn hiệu lực đang chờ Kế toán đối chiếu / xác nhận — đã KHÔNG nằm
 * trong Đã thu; trần khoản nộp và số QR trừ thêm nó (`tranNop`, src/shared/cong-no-dai-ly.ts), Kế toán xác nhận khoản nộp khi nó còn > 0 thì bị chặn (Đ2 mục 13).
 */
export interface PhieuCongNo { dong: DongGiaDaiLy[]; /** Dòng phí đưa đón hiện hành, mỗi chặng một dòng — đã nằm trong `tong` (Đợt C, SV-PD-25; ADR-0203 ĐB3). */ phiDong: DongPhiGiaDaiLy[]; tong: number; daThu: number; conLai: number; congTyCho: number;
  /** ADR-0287: tiền mặt nhân viên Tour Đảo đã thu, chờ Kế toán xác nhận — KHÔNG nằm trong Đã thu; trần khoản nộp trừ nó, cửa mở vé cộng nó. Luôn 0 ở đơn luật cũ. */ nhanVienCho: number;
  /** Tour Đảo đã trả lại đối tác — chỉ có khi khác 0: đơn theo luật sổ mới đã qua bước chốt (ADR-0283 Đ7), đơn cách cũ mà Tour Đảo đã trả lại (ADR-0290); khi đó Công nợ còn lại = Tổng − Đã thu + số này. */ daTraLai?: number }

/** Số của một đơn sau lượt tính. `no` = số nợ dùng cho hạn mức / cổng huỷ / nhắc hạn: ≥ 0, đơn huỷ 0 (ADR-0168 Đ3 — một đơn âm không bù đơn khác). */
export interface KetQuaCongNo {
  no: number; cocConGiu: number; phieu: PhieuCongNo | null; /** ADR-0226: «Tour Đảo đã thu hộ tiền mặt» (`thuHoTienMat`) — chỉ đơn đại lý, đơn khác 0. */ thuHoTienMat: number;
  /**
   * Bản vá L1 (25/12/2026) — chỉ đơn đại lý, đơn khác 0: phần tiền khách mà người PHÍA ĐỐI TÁC của đơn (không phải bên đặt) đang cầm chưa nộp về Công ty. Đã KHÔNG nằm trong Đã thu;
   * trần khoản nộp của bên đặt trừ thêm nó (`tranNop`) và Kế toán xác nhận khoản nộp cũng kiểm lại, để phần đó chỉ về Công ty bằng đường «người cầm nộp tiền đang giữ» — không
   * thu hai lần. Tính TRỰC TIẾP từ số họ còn giữ của đơn (`phiaDoiTacDangGiu`, rules.ts): gồm cả khoản khai đặt cọc và khoản «Công ty thu» tiền mặt họ khai đã rời diện chờ;
   * khoản còn chờ Kế toán xác nhận không vào đây (trần đã trừ riêng ở `congTyCho`).
   */
  phiaDoiTacGiu: number;
  /**
   * ADR-0280 Đ1 mục 1, 7 — CHỈ có khi nơi gọi xin (`kemLuatCongNo`): đơn có đi luật công nợ không, bằng CHÍNH vị từ `theoCongNoDaiLy` của bước chốt (bản chụp đọc theo lô từ
   * `giaDaiLyNhieuDon`, kênh thu đọc theo lô). null = không (đơn không phải đơn đại lý, hoặc thuộc hai nhóm của ADR-0280 Đ1 mục 9).
   */
  luatCongNo?: { congNo: number; benDat: string } | null;
  /** ADR-0283 Đ5, Đ6 — chỉ đơn theo luật sổ mới CHƯA qua bước chốt: ba số của bước chốt, tính cùng lượt với Công nợ còn lại (không công thức thứ hai). */
  chot?: ChotLuatMoi;
  /**
   * ADR-0280 tiêu chí 14 — CHỈ có khi nơi gọi xin (`kemThanhPhan`), chỉ đơn đại lý: hai số hạng mới của «Đã thu» (loại (d) tiền quầy đã xác nhận, loại (e) phần nộp vượt tiền
   * đang giữ). Công nợ còn lại theo công thức bản 3.115 = `phieu.conLai + quay + nopVuot`. Chỉ lệnh đọc `scripts/bang-don-doi-so-adr-0280.mjs` dùng; không ra màn nào.
   */
  thanhPhanMoi?: { quay: number; nopVuot: number };
  /**
   * Bản vá L1 — CHỈ có khi nơi gọi xin (`kemPhiaDoiTac`): `tien` = tổng khoản khách trả còn hiệu lực vai nhân viên (STAFF) mà người thu thuộc phía đối tác (`phiaDoiTacNhieuDon`)
   * và không phải bên đặt; `conLaiTruoc` = số theo công thức TRƯỚC bản vá (coi những người đó là nhân viên Tour Đảo) — đơn đại lý: Công nợ còn lại của Phiếu; đơn KHÔNG phải đơn
   * đại lý (không có Phiếu, nợ tính theo phải thu bán lẻ — `noMotDon`): số `no` cũ. Chỉ lệnh đọc `scripts/bang-don-dinh-l1.mjs` dùng.
   */
  phiaDoiTac?: { tien: number; conLaiTruoc: number };
  /**
   * ADR-0290 — CHỈ có khi nơi gọi xin (`kemCongTyTra`) và đơn cách cũ mà Tour Đảo đã trả lại bên đặt: `conLaiTruoc` = Công nợ còn lại theo công thức TRƯỚC ADR-0290 (bản 3.120).
   * Chỉ lệnh đọc `scripts/bang-don-cong-ty-tra.mjs` dùng; không ra màn nào.
   */
  congTyTra?: { daTraLai: number; conLaiTruoc: number; /** Số dư sổ của bên đặt ở đơn (bỏ khoản phân định), để lệnh đọc đối chiếu. */ soSach: number; /** Sổ của bên đặt có giá vốn (họ cũng là nhà cung cấp): Phiếu khác sổ là có lý do. */ coGiaVon: boolean };
}

/**
 * «HỒ SƠ PHÍA ĐỐI TÁC» của từng đơn, ngoài chính bên đặt — MỘT nguồn cho mọi nơi gọi `soChuaVeCongTy` (hàm này và cửa mở vé `tienDonVe`). Bản vá L1 (24–25/12/2026): tiền những
 * hồ sơ này cầm, dù khoản mang vai nhân viên (STAFF), KHÔNG được tin như tiền nhân viên Tour Đảo cầm hộ (ADR-0182 Đ1 mục 6; ADR-0170 Đ2 mục 2). Hai vế, đều đọc dữ liệu bền:
 *  (a) đơn lập THAY MẶT một tổ chức (ADR-0213 Đ3 — cột tư cách của đơn, ghi lúc lập): hồ sơ của người lập đơn, ở MỌI khoản thu của đơn (hàm công bố `nguoiLapThayMat` của orders);
 *  (b) bên đặt là tổ chức: hồ sơ có liên kết «Người quản lý của» / «Thành viên của» tới tổ chức đó CÒN HIỆU LỰC vào NGÀY GHI của khoản thu GỐC — ngày dân sự giờ Việt Nam của cột
 *      `created_at` (mốc máy chủ ghi, không phải ngày phát sinh người ghi chọn được, không phải `created_by`); liên kết đọc cả dòng đã đóng (`tcLienKetCuaToChuc` của parties).
 *      Xét theo ngày ghi nên: người rời tổ chức SAU khi thu vẫn là phía đối tác ở khoản đó (tiền không «tự về»); người từng gắn nhưng đã rời TRƯỚC khi thu, hay được gắn SAU khi thu,
 *      không bị bắt (không hồi tố). «Khoản GỐC» (`mocGhiGoc`, rules.ts): Kế toán «Sửa khoản thu đã ghi» và lệnh «chuyển tiền sang đơn mới» sinh khoản MỚI cho cùng món tiền — lần
 *      ngược chuỗi (dấu nối của lô sửa; `transfer_of_id` về đơn huỷ, đọc thêm khoản của đơn nguồn và người cầm của chúng) và lấy mốc ghi sớm nhất, để sửa / chuyển về sau không đổi câu trả lời.
 * Không đọc quyền hiện tại của tài khoản: gỡ quyền Đối tác không đổi số. Bên đặt là cá nhân ⇒ chỉ còn vế (a) (đối tác cá nhân tự ghi đã mang vai bên đặt, luật cũ lo).
 * `khoanThu` = khoản thu của các đơn (nơi gọi đã đọc sẵn); khoản không có trong đó chỉ được xét vế (a). Mọi đơn trong `dons` đều có khoá.
 */
export async function phiaDoiTacNhieuDon(db: D1Database, dons: readonly Pick<DonCongNo, "id" | "booker_party_id">[], khoanThu: readonly KhoanChuoiDbRow[]): Promise<Map<string, PhiaDoiTac>> {
  const out = new Map<string, PhiaDoiTac>();
  if (dons.length === 0) return out;
  const benDat = [...new Set(dons.flatMap((d) => (d.booker_party_id ? [d.booker_party_id] : [])))];
  const [lapThayMat, lienKet] = await Promise.all([nguoiLapThayMat(db, dons.map((d) => d.id)), tcLienKetCuaToChuc(db, benDat)]);
  // Ngày ghi GỐC của từng khoản — chỉ tính khi có đơn cần vế (b); đọc thêm khoản của đơn nguồn khi có lệnh chuyển, lặp TỚI HẾT chuỗi (lượt soát 3: không ngưỡng số mắt — dừng sớm là
  // lấy mốc của ngày chuyển, tức LỎNG). Vòng tự dừng: mỗi lượt chỉ đọc «nửa chi» CHƯA có trong tập đã đọc, không đọc thêm được gì thì hết.
  let ngayGhi: Map<string, string> | null = null;
  const docNgayGhi = async (): Promise<Map<string, string>> => {
    const chuoi = new Map<string, KhoanChuoiDbRow>(khoanThu.map((r) => [r.id, r]));
    let canDoc = [...new Set(khoanThu.flatMap((r) => (r.transfer_of_id !== null && !chuoi.has(r.transfer_of_id) ? [r.transfer_of_id] : [])))];
    while (canDoc.length > 0) {
      const them = (await khoanCuaDonNguon(db, canDoc)).filter((r) => !chuoi.has(r.id));
      for (const r of them) chuoi.set(r.id, r);
      canDoc = [...new Set(them.flatMap((r) => (r.transfer_of_id !== null && !chuoi.has(r.transfer_of_id) ? [r.transfer_of_id] : [])))];
    }
    // Khoản gốc của lệnh chuyển tìm theo NGƯỜI CẦM (lượt soát 3): đọc bên nợ dòng giữ hộ của các khoản khách trả ở những đơn NGUỒN (đơn chứa «nửa chi») — không có lệnh chuyển thì không đọc.
    const donNguon = new Set([...chuoi.values()].flatMap((r) => { const chi = r.transfer_of_id !== null ? chuoi.get(r.transfer_of_id) : undefined; return chi ? [chi.order_id] : []; }));
    const nguoiCam = await nguoiCamCuaKhoan(db, [...chuoi.values()].filter((r) => donNguon.has(r.order_id) && r.kind_code === "CUSTOMER_PAYMENT" && r.reverses_id === null).map((r) => r.id));
    const goc = mocGhiGoc([...chuoi.values()].map((r) => ({
      id: r.id, orderId: r.order_id, kind: r.kind_code, collectorPartyId: r.collector_party_id, reversesId: r.reverses_id, replacementId: r.replacement_id ?? null, transferOfId: r.transfer_of_id, createdAt: r.created_at,
      nguoiCamPartyId: nguoiCam.get(r.id) ?? null,
    })));
    return new Map(khoanThu.map((r) => [r.id, vnToday(new Date(goc.get(r.id) ?? r.created_at))]));
  };
  for (const d of dons) {
    const lap = lapThayMat.get(d.id) ?? null;
    const cuaToChuc = (d.booker_party_id ? lienKet.get(d.booker_party_id) : undefined) ?? [];
    if (lap === null && cuaToChuc.length === 0) { out.set(d.id, KHONG_AI_PHIA_DOI_TAC); continue; }
    if (cuaToChuc.length > 0 && ngayGhi === null) ngayGhi = await docNgayGhi();
    const ngayCuaKhoan = ngayGhi;
    out.set(d.id, (partyId, receiptId) => {
      if (partyId === lap) return true;
      const ngay = ngayCuaKhoan?.get(receiptId);
      return ngay !== undefined && coLienKetHieuLuc(cuaToChuc, partyId, ngay);
    });
  }
  return out;
}

/** Luật thuần ở rules.ts (ADR-0251 Q3.1: thêm phần bên đặt đã nộp cho dòng phí; ADR-0280: thêm loại (d), (e)) — xuất lại cho nơi gọi cũ. */
export { phiDaNop, tinhConLai };

/**
 * Công nợ của NHIỀU đơn trong CÙNG một lượt (số câu không phụ thuộc số đơn, trừ đường khoản khai chuyển từ đơn huỷ — `phanKhaiCuaDon`). Cọc còn ở tay người thu (ADR-0197 Đ4) tính chung lượt,
 * trên MỌI dòng sổ như cũ (`soKhaiChuaNop`, đúng hàm của cổng khai lại `dat-coc.ts`).
 */
export async function congNoNhieuDon(db: D1Database, dons: readonly DonCongNo[], tuy: { kemLuatCongNo?: boolean; kemThanhPhan?: boolean; kemPhiaDoiTac?: boolean; kemCongTyTra?: boolean } = {}): Promise<Map<string, KetQuaCongNo>> {
  const out = new Map<string, KetQuaCongNo>();
  if (dons.length === 0) return out;
  const ids = dons.map((d) => d.id);
  const [tien, receipts, lines, recon, congTyId, gia, kenh, luatMoi] = await Promise.all([
    tienNhieuDon(db, ids), receiptsOfOrders(db, ids), dongCuaCacDon(db, ids), doiChieuCuaCacDon(db, ids), ownerCompanyId(db), giaDaiLyNhieuDon(db, ids),
    tuy.kemLuatCongNo ? kenhThuNhieuDon(db, ids) : Promise.resolve(null),
    donLuatMoiTrong(db, ids), // ADR-0283: trước bước chốt dấu luật sổ chỉ chọn luật, KHÔNG đổi công thức số nợ (Đ4, Đ12); sau bước chốt số nợ của đơn đó đọc từ sổ (Đ7)
  ]);
  const phiaDoiTac = await phiaDoiTacNhieuDon(db, dons, receipts); // sau khi có khoản thu: vế liên kết tổ chức xét theo ngày ghi từng khoản
  const nhom = <T extends { order_id: string }>(rows: readonly T[]): Map<string, T[]> => {
    const m = new Map<string, T[]>();
    for (const r of rows) m.set(r.order_id, [...(m.get(r.order_id) ?? []), r]);
    return m;
  };
  const rcTheoDon = nhom(receipts);
  const lnTheoDon = nhom(lines);
  const dcTheoDon = nhom(recon);
  for (const d of dons) {
    const t = tien.get(d.id);
    if (!t) continue;
    const rs = (rcTheoDon.get(d.id) ?? []).map(toReceiptRow);
    const dongDon = lnTheoDon.get(d.id) ?? [];
    const ls: LineRow[] = dongDon.map((l) => ({
      id: l.id, debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount, kind: l.kind_code as LineRow["kind"], orderId: l.order_id, receiptId: l.receipt_id, reversesLineId: l.reverses_line_id,
    }));
    const dc: DoiChieuRow[] = (dcTheoDon.get(d.id) ?? []).map((x) => ({ receiptId: x.receipt_id, kind: x.kind_code, occurredDate: x.occurred_date }));
    // ADR-0171 / ADR-0168 Đ2 mục 2: ĐÚNG hàm mở vé `soChuaVeCongTy` (một bản, không viết hai) với người lập = BÊN ĐẶT; khoản khai đặt cọc và phần chuyển từ đơn huỷ gộp vào cùng lượt.
    const khai = await phanKhaiCuaDon(db, rcTheoDon.get(d.id) ?? [], new Set([d.id]));
    const cocConGiu = congTyId ? soKhaiChuaNop(khai, ls, congTyId) : khai.reduce((s, k) => s + k.soTien, 0); // không đọc được công ty chủ ⇒ coi cả phần khai là còn giữ (chặt hơn)
    // Bản vá L1: tiền người PHÍA ĐỐI TÁC cầm (người lập thay mặt tổ chức, người của tổ chức bên đặt vào ngày ghi khoản thu) không được miễn như tiền nhân viên Tour Đảo — `phiaDoiTacNhieuDon`.
    const phia = phiaDoiTac.get(d.id) ?? KHONG_AI_PHIA_DOI_TAC;
    const vao = (dong: readonly LineRow[], ct: string, phiaDon: PhiaDoiTac = phia) => ({ receipts: rs, lines: dong, doiChieu: dc, nguoiLapPartyId: d.booker_party_id ?? "", phiaDoiTac: phiaDon, congTyId: ct, khaiThem: khai });
    const ve = (dong: readonly LineRow[], phiaDon: PhiaDoiTac = phia) => congTyId
      ? soChuaVeCongTy(vao(dong, congTyId, phiaDon))
      : { nguoiLapGiu: t.daThu, choXacNhan: 0 }; // không đọc được công ty ⇒ coi như chưa về (không mở)
    const daHuy = d.status === "cancelled";
    /** Lệnh đọc của bản vá L1: tổng khoản vai nhân viên do người phía đối tác (không phải bên đặt) thu, còn hiệu lực. */
    const tienPhia = (): number => hieuLuc(rs).filter((r) => r.kind === "CUSTOMER_PAYMENT" && r.collectorRole === "STAFF" && r.collectorPartyId !== null && r.collectorPartyId !== d.booker_party_id && phia(r.collectorPartyId, r.id)).reduce((s2, r) => s2 + r.amount, 0);
    const g = gia.get(d.id);
    if (g?.laDonDaiLy) {
      // ADR-0251 Q3.2: «còn giữ» chỉ tính dòng tiền khách — bỏ ba loại thương mại và dòng phí đưa đón.
      // ADR-0290: đơn theo cách cũ mà Tour Đảo đã trả lại bên đặt (lệnh «Công ty trả» hoặc điều chỉnh Quyết toán) — null ở mọi đơn khác, khi đó `lsPhieu` chính là `ls` và không số nào đổi.
      const loaiPhieu = new Map(dongDon.map((l) => [l.id, l.posting_kind]));
      const traCu = !luatMoi.has(d.id) && d.booker_party_id !== null && congTyId !== null ? congTyTraDonCu(ls, (id) => loaiPhieu.get(id) ?? "", d.booker_party_id, congTyId) : null;
      const lsPhieu = traCu?.dong ?? ls;
      const dongTien = lsPhieu.filter((l) => !LOAI_DONG_NGOAI_GIU_HO.has(l.kind));
      const v = ve(dongTien);
      // Đ1 mục 4 (khe phần A, sửa ở phần B): hoa hồng sửa SAU «Đối tác đã trả đủ» chỉ đi bằng dòng HOA_HONG của phiếu khác phiếu «Đã giao» (điều chỉnh có duyệt — ADR-0115; đảo) —
      // bản chụp không đổi nên Tổng công nợ cộng phần chênh trên sổ giữa bên đặt và công ty (dương = bên đặt nợ thêm, tức hoa hồng giảm).
      const suaHoaHong = d.booker_party_id && congTyId
        ? soDuCap(dongDon.filter((l) => l.kind_code === "HOA_HONG" && l.posting_kind !== "DELIVERED").map((l) => ({ debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount })), d.booker_party_id, congTyId)
        : 0;
      const tong = g.tong + suaHoaHong;
      // ADR-0251 Q3.1: phần bên đặt đã nộp cho dòng phí (giữ hộ gốc = HELD ròng TRƯỚC khoản nộp; đã nộp = SETTLEMENT chiều nộp ròng). Đơn luật cũ không có dòng phí ⇒ 0.
      const benDat = d.booker_party_id;
      const nopTu = (dong: readonly LineRow[]) => benDat && congTyId
        ? {
          giuHo: soDuCap(dong.filter((l) => l.kind === "HELD"), benDat, congTyId),
          daNop: -soDuCap(dong.filter((l) => l.kind === "SETTLEMENT"), benDat, congTyId),
          phiTrenSo: phiTrenSo(ls, benDat, congTyId),
        }
        : null;
      const nopCuaBenDat = nopTu(lsPhieu);
      const phiNop = nopCuaBenDat ? phiDaNop(nopCuaBenDat) : 0;
      // ADR-0280 Đ2 mục 1, Đ3 mục 2: (d) tiền quầy đã được Kế toán xác nhận — cộng lại đúng phần «còn giữ» đến từ quầy (cùng tập dòng tiền với `v`); (e) phần bên đặt nộp vượt tiền
      // đang giữ, cùng ba số với `phiNop` nên không đồng nào tính hai lần. Không đọc được công ty ⇒ cả hai bằng 0 (chặt hơn).
      const thanhPhanMoi = { quay: congTyId ? tienQuayDaXacNhan(vao(dongTien, congTyId)) : 0, nopVuot: nopCuaBenDat ? nopVuotGiu(nopCuaBenDat) : 0 };
      const laLuatMoi = luatMoi.has(d.id) && benDat !== null && congTyId !== null;
      // ADR-0290: đơn cách cũ đã có lần trả lại — cộng phần số dư sổ mà công thức không thấy (`soCongThucKhongThay`) và điều chỉnh giảm giá bên đặt chịu sau bước chốt; «Đã thu» hiện trước khi trừ tiền trả, tiền trả đứng dòng riêng như đơn luật sổ mới.
      const kemTra = (x: { daThu: number; conLai: number }): { daThu: number; conLai: number } => {
        if (!traCu || !congTyId) return x;
        const giamGia = soDuCap(ls.filter((l) => l.kind === "GIAM_GIA_BEN_DAT" && loaiPhieu.get(l.id) === "ADJUSTMENT"), d.booker_party_id ?? "", congTyId);
        const conLai = x.conLai + soCongThucKhongThay(vao(dongTien, congTyId), phiNop + thanhPhanMoi.nopVuot) + giamGia;
        return { daThu: tong + traCu.daTraLai - conLai, conLai };
      };
      const truocChot = kemTra(tinhConLai({ tong, daThuRong: t.daThu, dangDoiChieu: v.choXacNhan, conGiu: v.nguoiLapGiu, phiDaNop: phiNop, quayDaXacNhan: thanhPhanMoi.quay, nopVuot: thanhPhanMoi.nopVuot, soLuongA: luatMoi.has(d.id) }));
      // ADR-0283 Đ7: đơn theo luật sổ mới đã qua bước chốt ⇒ cả ba số đọc từ sổ. Mọi đơn khác giữ công thức ở trên.
      const sauChot = laLuatMoi && t.daGiao ? soSauChot(dongDon.map((l) => ({ id: l.id, kind: l.kind_code as LineRow["kind"], debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount, reversesLineId: l.reverses_line_id, postingKind: l.posting_kind })), benDat, congTyId) : null;
      const so = sauChot ? { daThu: sauChot.daThu, conLai: sauChot.conLai } : truocChot;
      let chot: ChotLuatMoi | undefined;
      if (laLuatMoi && !t.daGiao) {
        // Đ5: nghĩa vụ = Tổng công nợ bỏ phí; thu hộ = Đã thu bỏ phần đối tác đã nộp (`phiNop` + `nopVuot`: bên đặt không giữ tiền khách nên mọi đồng nộp nằm ở hai số này).
        const nghiaVu = tong - g.phiDon;
        const thuHo = so.daThu - phiNop - thanhPhanMoi.nopVuot;
        chot = { nghiaVu, thuHo, chuaTinh: t.daThu - thuHo, soLech: so.conLai - (soDuCap(dongCuaPhieu(ls), benDat, congTyId) + nghiaVu - thuHo) };
      }
      // Bản vá L1 (trần khoản nộp): phần người phía đối tác (không phải bên đặt) đang cầm chưa nộp, tính TRỰC TIẾP trên cùng tập dòng tiền với `v`. Lượt soát 2 (25/12/2026): KHÔNG lấy
      // hiệu hai lượt tính — hiệu bằng 0 với khoản hàm vốn đã tính ở cả hai lượt (cọc do họ khai, «Công ty thu» tiền mặt họ khai). Đơn không có ai phía đối tác ⇒ 0.
      const phiaDoiTacGiu = congTyId && phia !== KHONG_AI_PHIA_DOI_TAC ? phiaDoiTacDangGiu(vao(dongTien, congTyId)) : 0;
      const cho = khoanChoXacNhan(rs, ls, dc);
      const choCua = (vai: "COMPANY" | "STAFF"): number => hieuLuc(rs).filter((r) => r.kind === "CUSTOMER_PAYMENT" && r.collectorRole === vai && cho.has(r.id)).reduce((s2, r) => s2 + r.amount, 0);
      const congTyCho = choCua("COMPANY");
      const nhanVienCho = choCua("STAFF"); // ADR-0287
      const thuHo = thuHoTienMat({ receipts: (rcTheoDon.get(d.id) ?? []).map((r) => ({ ...toReceiptRow(r), method: r.method_code })), bookerPartyId: d.booker_party_id, phiaDoiTac: phia, choXacNhan: cho, daThu: so.daThu });
      // ADR-0280 Đ1 mục 7: cùng vị từ với bước chốt; bản chụp của đơn đã xác nhận không còn là «tính thử» (`duKien` false), rỗng = chưa chụp. Vị từ chỉ đọc ba trường đầu của
      // bản chụp (`benDatHuong`); ba trường sau để trống như `cauDatCocKhiXacNhan` (dat-coc.ts) đang làm.
      const luatCongNo = kenh
        ? theoCongNoDaiLy({
          phieu: { conLai: so.conLai, bookerPartyId: d.booker_party_id },
          phan: { duKien: false, chuaChup: g.banChup.length === 0, chup: g.banChup, dichVu: [], congTyChuId: null, giamGiaHieuLuc: 0 }, kenh: kenh.get(d.id), soLuongA: luatMoi.has(d.id),
        })
        : undefined;
      // Lệnh đọc của bản vá L1: số theo công thức TRƯỚC bản vá = cùng lượt tính khi KHÔNG ai là phía đối tác (không viết công thức thứ hai).
      let truocVa: KetQuaCongNo["phiaDoiTac"];
      if (tuy.kemPhiaDoiTac) {
        const vTruoc = phia === KHONG_AI_PHIA_DOI_TAC ? v : ve(dongTien, KHONG_AI_PHIA_DOI_TAC);
        const soTruoc = kemTra(tinhConLai({ tong, daThuRong: t.daThu, dangDoiChieu: vTruoc.choXacNhan, conGiu: vTruoc.nguoiLapGiu, phiDaNop: phiNop, quayDaXacNhan: congTyId ? tienQuayDaXacNhan(vao(dongTien, congTyId, KHONG_AI_PHIA_DOI_TAC)) : 0, nopVuot: thanhPhanMoi.nopVuot, soLuongA: luatMoi.has(d.id) }));
        truocVa = { tien: tienPhia(), conLaiTruoc: soTruoc.conLai };
      }
      let congTyTra: KetQuaCongNo["congTyTra"];
      if (tuy.kemCongTyTra && traCu && congTyId) {
        const [dongCu, nopCu] = [ls.filter((l) => !LOAI_DONG_NGOAI_GIU_HO.has(l.kind)), nopTu(ls)!];
        const veCu = ve(dongCu);
        const soCua = (loc: (l: LineRow) => boolean): number => soDuCap(ls.filter(loc), d.booker_party_id ?? "", congTyId);
        congTyTra = { soSach: soCua((l) => l.kind !== "ATTRIBUTION"), coGiaVon: ls.some((l) => l.kind === "GIA_VON" && l.debtorPartyId === congTyId && l.creditorPartyId === d.booker_party_id), daTraLai: traCu.daTraLai, conLaiTruoc: tinhConLai({ tong, daThuRong: t.daThu, dangDoiChieu: veCu.choXacNhan, conGiu: veCu.nguoiLapGiu, phiDaNop: phiDaNop(nopCu), quayDaXacNhan: tienQuayDaXacNhan(vao(dongCu, congTyId)), nopVuot: nopVuotGiu(nopCu) }).conLai };
      }
      out.set(d.id, { no: daHuy ? 0 : Math.max(0, so.conLai), cocConGiu, phieu: { dong: g.dong, phiDong: g.phiDong, tong: sauChot?.tong ?? tong, ...so, congTyCho, nhanVienCho, ...((sauChot ?? traCu)?.daTraLai ? { daTraLai: (sauChot ?? traCu)!.daTraLai } : {}) }, ...(chot ? { chot } : {}), thuHoTienMat: thuHo, phiaDoiTacGiu, ...(kenh ? { luatCongNo } : {}), ...(tuy.kemThanhPhan ? { thanhPhanMoi } : {}), ...(truocVa ? { phiaDoiTac: truocVa } : {}), ...(congTyTra ? { congTyTra } : {}) });
      continue;
    }
    // Đơn không phải đơn đại lý: «còn giữ» cũng bỏ dòng phí (đơn dấu 1 mà bên đặt đã thôi được hưởng — nợ phí không phải tiền khách bên đặt cầm).
    const dongKhongPhi = ls.filter((l) => l.kind !== "PHI_DUA_DON");
    const v = ve(dongKhongPhi);
    const noCua = (x: { choXacNhan: number; nguoiLapGiu: number }) => noMotDon({ daHuy, phaiThu: t.phaiThu, daThuRong: t.daThu, dangDoiChieu: x.choXacNhan, benDatDangGiu: x.nguoiLapGiu });
    // Nhánh này cũng nhận vị từ phía đối tác (cùng `ve`), nên số nợ của đơn không có Phiếu cũng có thể đổi vì bản vá L1 — lệnh đọc liệt kê cả các đơn đó.
    const truocVa: KetQuaCongNo["phiaDoiTac"] = tuy.kemPhiaDoiTac ? { tien: tienPhia(), conLaiTruoc: noCua(phia === KHONG_AI_PHIA_DOI_TAC ? v : ve(dongKhongPhi, KHONG_AI_PHIA_DOI_TAC)) } : undefined;
    out.set(d.id, { no: noCua(v), cocConGiu, phieu: null, thuHoTienMat: 0, phiaDoiTacGiu: 0, ...(kenh ? { luatCongNo: null } : {}), ...(truocVa ? { phiaDoiTac: truocVa } : {}) });
  }
  return out;
}

/** Phiếu của MỘT đơn: `null` khi đơn không phải đơn đại lý hoặc chưa tính được tiền. `hanTra` chỉ đơn Trả sau (ADR-0172 Đ3 mục 2). `phiaDoiTacGiu`: xem `KetQuaCongNo` (trần khoản nộp). */
export async function phieuCongNoCuaDon(db: D1Database, d: DonCongNo): Promise<{ phieu: PhieuCongNo; hanTra: string | null; phiaDoiTacGiu: number; /** ADR-0286: đơn đi luật công nợ (`theoCongNoDaiLy`). */ theoCongNo: boolean; chot?: ChotLuatMoi } | null> {
  const [kq, ts] = await Promise.all([congNoNhieuDon(db, [d], { kemLuatCongNo: true }), donTraSauTheoId(db, d.id)]);
  const x = kq.get(d.id);
  return x?.phieu ? { phieu: x.phieu, hanTra: ts?.credit_due_at ?? null, phiaDoiTacGiu: x.phiaDoiTacGiu, theoCongNo: !!x.luatCongNo, ...(x.chot ? { chot: x.chot } : {}) } : null;
}
