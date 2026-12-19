// «Khách đặt cọc trước» (ADR-0159) — phần của billing: dựng câu khoản thu cho lô xác nhận của `orders` (ADR-0024 đ4: gốc lắp ráp tiêm, `orders` không đọc, không ghi `bil_*`).
// Nhánh tài khoản Đối tác: người thu và người ghi là NGƯỜI LẬP dù ai bấm (nhánh văn phòng: người thu là bên đặt, người ghi là người lập — ADR-0275): ghi theo người bấm thì vai BOOKER thành lời khai chờ Kế toán, có dấu chờ và chặn «Đã giao» (`laLoiKhaiBenKia`).
// Vai BOOKER / STAFF theo bản chụp của CHÍNH lô: `benDatHuong` trên đơn chưa chụp trả null, nên không đọc phần thương mại đang lưu.
import type { CauCocXacNhan, ChanKhaiLai, VaoCauCoc } from "../../shared/dat-coc-kieu";
import { CAU_CHUA_GAN_HO_SO, CAU_CHUA_GAN_HO_SO_VAN_PHONG, NHAN_DAT_COC, NHAN_TRA_TRUOC } from "../../shared/dat-coc-truoc";
import { LOAI_DONG_NGOAI_GIU_HO, benDatHuong, hieuLuc, soChuaVeCongTy, soKhaiChuaNop, tienBenDatCam, type DoiChieuRow, type LineRow } from "./rules";
import { GHI_CHU_KHOAN_LOI_KHAI, cocLapLaiConGiu, hoSoNhanVien } from "./coc-repo";
import { linesOfOrder, nguoiLapGiuDoiTac, orderOwners, ownerCompanyId, receiptOnConfirmStatement, receiptsOfOrder, receiptsOfOrders, reconOfOrder } from "./repository";
import { cauLanThu, tienNhieuDon, toDoiChieuRow, toLineRow, toReceiptRow } from "./service";
import { noVaCocTheoDon, traSauCuaDon } from "./tra-sau";
import { dongCuaCacDon, doiChieuCuaCacDon, donTraSauTheoCacId } from "./tra-sau-repo";
import { phanKhaiCuaDon, type KhoanDon } from "./khoan-khai";
import { kiemNguoiThuKenh } from "./kenh-thu";
import { congNoNhieuDon, type PhieuCongNo } from "./cong-no-dai-ly";
import { benDatCuaDon, benDatNhieuDon, quyenMoCua } from "./khoan-nop-repo";
import { coPhieuNopTien } from "../../shared/cong-no-dai-ly";
import { isPermissionCode } from "../../shared/permissions";

const dong = (n: number): string => `${n.toLocaleString("vi-VN")} ₫`;

/** ADR-0159 Đ2 mục 1: người xét không sửa được ô khai và cột đang khoá, nên câu nói việc họ làm được. Không kèm mã, số tiền của đơn huỷ: đó là đơn khác của đối tác (ADR-0136 Đ6). */
const CAU_KHAI_LAI_NGUOI_XET = "Người lập đơn còn tiền đặt cọc của một đơn đã huỷ chưa xử lý nên chưa ghi được số đặt cọc của đơn này. Bạn có thể bấm Hết vé, hoặc nhờ người lập Rút lại đơn để bỏ số đặt cọc; Kế toán xử lý tiền của đơn đã huỷ thì người lập khai lại được.";

/**
 * Tự quyết (ADR-0159 Hệ quả «chưa kiểm»): huỷ để lập lại đơn mà cọc cũ còn giữ thì khai lại ở đơn mới bị TÍNH HAI LẦN thật — cọc cũ đã là dòng giữ hộ trên đơn huỷ, và lệnh chuyển cọc
 * (`ghiChuyen`) sinh khoản thu + dòng giữ hộ riêng trên đơn nhận. Nên chặn: người lập còn đơn huỷ nhóm «lập lại / trùng đơn» hoặc «chưa kết luận» còn giữ tiền thì không khai > 0, phải nhờ
 * Kế toán chuyển tiền đó. Không so khách vì khách có thể bị ẩn; đơn huỷ vì khách đổi ý không chặn (không phải cùng số tiền được khai lại).
 */
export async function chanKhaiCocLai(db: D1Database, nguoiLapId: string): Promise<ChanKhaiLai> {
  const cu = await cocLapLaiConGiu(db, nguoiLapId);
  if (!cu) return null;
  return {
    status: 409,
    code: "declared_deposit_reissue_held",
    message: `Đơn đã huỷ ${cu.order_code ?? ""} còn giữ ${dong(cu.con_giu)} tiền khách trả trước. Đừng khai lại ở đây: để trống ô này và nhờ Kế toán chuyển số tiền đó sang đơn mới sau khi đơn được xác nhận.`,
  };
}

/** Kết quả của phép tính tiền cho cổng vé (`tienDonVe`). */
export type TienDonVe = { daThu: number; phaiThu: number; choNop: number; choXacNhan: number; traSau: { hanTra: string | null; hetAnHan: string | null; no: number } | null };
/** Cột của một khoản thu mà phép tính cần — bản đọc từng đơn (`receiptsOfOrder`) và bản đọc nhiều đơn (`receiptsOfOrders`) đều có đủ. */
type KhoanThuVe = KhoanDon & Parameters<typeof toReceiptRow>[0];
/**
 * Các phép ĐỌC của phép tính tiền cho cổng vé, tách khỏi phần QUYẾT ĐỊNH (`tinhTienDonVe`) để có hai nguồn đọc mà chỉ MỘT cách tính (ADR-0277 Đ2 điểm 5, Hiến chương 5.4):
 * `docTungDon` đọc thẳng cơ sở dữ liệu cho một đơn (đúng các câu `tienDonVe` vẫn chạy); `docNhieuDon` nạp sẵn cho nhiều đơn bằng các câu đọc theo lô rồi trả từ bộ nhớ.
 */
interface DocTienVe {
  tien(orderId: string): Promise<{ daThu: number; phaiThu: number } | undefined>;
  traSau(orderId: string): Promise<TienDonVe["traSau"]>;
  chuDon(orderId: string): Promise<string | undefined>;
  laDoiTac(staffId: string): Promise<boolean>;
  khoanThu(orderId: string): Promise<KhoanThuVe[]>;
  congTyId(): Promise<string | null>;
  dong(orderId: string): Promise<LineRow[]>;
  doiChieu(orderId: string): Promise<DoiChieuRow[]>;
  hoSo(staffId: string): Promise<string | null>;
  /** Bên đặt của đơn (view công bố của orders); `null` = không đọc được dòng đơn. */
  benDat(orderId: string): Promise<{ booker_party_id: string | null } | null>;
  quyenMo(staffId: string): Promise<string[]>;
  /** Phiếu «Công nợ đại lý» của đơn với bên đặt `bookerPartyId` (`congNoNhieuDon`, trạng thái «đã xác nhận» như hai chỗ gọi vẫn truyền); `null` = đơn không có phiếu. */
  phieu(orderId: string, bookerPartyId: string | null): Promise<PhieuCongNo | null>;
}
const docTungDon = (db: D1Database): DocTienVe => ({
  tien: async (id) => (await tienNhieuDon(db, [id])).get(id),
  traSau: (id) => traSauCuaDon(db, id),
  chuDon: async (id) => (await orderOwners(db, [id])).get(id),
  laDoiTac: (staffId) => nguoiLapGiuDoiTac(db, staffId),
  khoanThu: (id) => receiptsOfOrder(db, id),
  congTyId: () => ownerCompanyId(db),
  dong: async (id) => (await linesOfOrder(db, id)).map(toLineRow),
  doiChieu: async (id) => (await reconOfOrder(db, id)).map(toDoiChieuRow),
  hoSo: (staffId) => hoSoNhanVien(db, staffId),
  benDat: (id) => benDatCuaDon(db, id),
  quyenMo: (staffId) => quyenMoCua(db, staffId),
  phieu: async (id, bookerPartyId) => (await congNoNhieuDon(db, [{ id, booker_party_id: bookerPartyId, status: "confirmed" }])).get(id)?.phieu ?? null,
});

/**
 * ADR-0153 Đ3 sửa bởi ADR-0159 Đ2 mục 2 và ADR-0170 Đ2 — {số tính «thu đủ», phải thu} của MỘT đơn do GỐC LẮP RÁP tiêm vào `ctx.tienDonVe` (kho vé so ở MỘT hàm thuần `thuDu`; ve-dien-tu không đọc bảng bil_).
 * `daThu` Ở ĐÂY đã trừ số khai chưa nộp, chỉ dùng cho vé; «đã thu» hiển thị ở nơi khác vẫn đọc `tienNhieuDon`. KHÔNG tự kiểm quyền — route của ve-dien-tu hỏi `can(` trước.
 * Đơn do người HIỆN giữ quyền Đối tác lập (ADR-0170): chỉ tính tiền ĐÃ VỀ công ty — trừ thêm khoản người lập còn giữ và khoản đang chờ Kế toán xác nhận (`soChuaVeCongTy`), áp cho mọi người xem.
 * Đơn của nhân viên văn phòng: ADR-0272 Đ2 — trừ thêm tiền BÊN ĐẶT đang cầm (`tienBenDatCam`); tiền nhân viên cầm, khoản «Công ty thu», quầy nhà cung cấp thu vẫn tính như cũ. `null` khi không đọc được (kể cả quyền / hồ sơ người lập): không mở vé. `choNop` / `choXacNhan` để giao diện nói đúng câu.
 */
export const tienDonVe = (db: D1Database, orderId: string): Promise<TienDonVe | null> => tinhTienDonVe(db, docTungDon(db), orderId);

/**
 * ADR-0277 Đ2 điểm 5 — `tienDonVe` cho NHIỀU đơn một lượt (danh sách Đơn hàng đặt tên trạng thái). CHỈ ĐỌC, không luật mới: phần quyết định là chính `tinhTienDonVe`;
 * ở đây chỉ gom việc đọc thành lô (tiền, người lập, khoản thu, dòng sổ, dấu đối chiếu, đơn Trả sau và nợ — số câu không phụ thuộc số đơn; đọc theo người lập thì nhớ lại theo
 * từng người; phiếu theo giá đại lý chỉ tính khi có đơn cần, và tính MỘT lượt cho cả tập bằng `congNoNhieuDon`). Nhánh hiếm «khoản chuyển từ đơn huỷ» vẫn đọc theo từng khoản
 * như bản gốc (`phanKhaiCuaDon`). Bài so từng đơn với hàng loạt: tien-ve-nhieu-don.test.ts.
 * KHÔNG tự kiểm quyền — nơi gọi đã lọc tập đơn người xem được xem tiền.
 */
export async function tienVeNhieuDon(db: D1Database, orderIds: readonly string[]): Promise<Map<string, TienDonVe | null>> {
  const out = new Map<string, TienDonVe | null>();
  if (orderIds.length === 0) return out;
  const doc = await docNhieuDon(db, orderIds);
  for (const id of orderIds) out.set(id, await tinhTienDonVe(db, doc, id));
  return out;
}

async function docNhieuDon(db: D1Database, ids: readonly string[]): Promise<DocTienVe> {
  const [tien, chu, khoanThu, dong, doiChieu, donTraSau] = await Promise.all([
    tienNhieuDon(db, ids), orderOwners(db, ids), receiptsOfOrders(db, ids), dongCuaCacDon(db, ids), doiChieuCuaCacDon(db, ids), donTraSauTheoCacId(db, ids),
  ]);
  // Nợ của đơn Trả sau: đúng hàm của `traSauCuaDon` (`noVaCocTheoDon`), tính chung một lượt cho các đơn Trả sau trong tập.
  const no = await noVaCocTheoDon(db, donTraSau);
  const traSau = new Map(donTraSau.map((d) => [d.id, { hanTra: d.credit_due_at, hetAnHan: d.credit_grace_until, no: no.get(d.id)?.no ?? 0 }]));
  const nhom = <T extends { order_id: string }>(rows: readonly T[]): Map<string, T[]> => {
    const m = new Map<string, T[]>();
    for (const r of rows) { const a = m.get(r.order_id); if (a) a.push(r); else m.set(r.order_id, [r]); }
    return m;
  };
  const khoanTheoDon = nhom(khoanThu), dongTheoDon = nhom(dong), doiChieuTheoDon = nhom(doiChieu);
  const nho = <T>(doc1: (k: string) => Promise<T>): ((k: string) => Promise<T>) => {
    const m = new Map<string, Promise<T>>();
    return (k) => { let v = m.get(k); if (!v) { v = doc1(k); m.set(k, v); } return v; };
  };
  let congTy: Promise<string | null> | null = null;
  // Bên đặt và phiếu «Công nợ đại lý»: chỉ đọc khi có đơn đi tới nhánh cần, và đọc MỘT lượt cho cả tập (cùng `congNoNhieuDon` mà bản từng đơn gọi cho một đơn).
  let benDatTap: Promise<Map<string, string | null>> | null = null;
  const docBenDat = () => (benDatTap ??= benDatNhieuDon(db, ids));
  let phieuTap: Promise<Map<string, PhieuCongNo | null>> | null = null;
  const docPhieu = () => (phieuTap ??= (async () => {
    const ben = await docBenDat();
    const kq = await congNoNhieuDon(db, ids.filter((id) => ben.has(id)).map((id) => ({ id, booker_party_id: ben.get(id) ?? null, status: "confirmed" })));
    return new Map([...kq].map(([id, x]) => [id, x.phieu]));
  })());
  return {
    tien: async (id) => tien.get(id),
    traSau: async (id) => traSau.get(id) ?? null,
    chuDon: async (id) => chu.get(id),
    laDoiTac: nho((staffId) => nguoiLapGiuDoiTac(db, staffId)),
    khoanThu: async (id) => khoanTheoDon.get(id) ?? [],
    congTyId: () => (congTy ??= ownerCompanyId(db)),
    dong: async (id) => (dongTheoDon.get(id) ?? []).map((l): LineRow => ({
      id: l.id, debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount, kind: l.kind_code as LineRow["kind"], orderId: l.order_id, receiptId: l.receipt_id, reversesLineId: l.reverses_line_id,
    })),
    doiChieu: async (id) => (doiChieuTheoDon.get(id) ?? []).map((x): DoiChieuRow => ({ receiptId: x.receipt_id, kind: x.kind_code, occurredDate: x.occurred_date })),
    hoSo: nho((staffId) => hoSoNhanVien(db, staffId)),
    benDat: async (id) => { const m = await docBenDat(); return m.has(id) ? { booker_party_id: m.get(id) ?? null } : null; },
    quyenMo: nho((staffId) => quyenMoCua(db, staffId)),
    phieu: async (id) => (await docPhieu()).get(id) ?? null,
  };
}

/** Phần QUYẾT ĐỊNH của `tienDonVe` — MỘT bản cho cả đọc từng đơn lẫn đọc nhiều đơn. Thứ tự đọc và mọi nhánh giữ nguyên như trước khi tách nguồn đọc. */
async function tinhTienDonVe(db: D1Database, doc: DocTienVe, orderId: string): Promise<TienDonVe | null> {
  const t = await doc.tien(orderId);
  if (!t) return null;
  // ADR-0168 Đ3 mục 1: đơn Trả sau mở vé không cần thu đủ — hạn trả và nợ đi kèm để route vé hỏi MỘT hàm `moVeDuoc`. `null` = đơn Trả trước.
  const traSau = await doc.traSau(orderId);
  const chu = await doc.chuDon(orderId);
  if (chu === undefined) return null; // không đọc được chủ đơn ⇒ không biết ai lập ⇒ chưa mở
  const laDoiTac = await doc.laDoiTac(chu);
  const receipts = await doc.khoanThu(orderId);
  const khoan = await phanKhaiCuaDon(db, receipts, new Set([orderId]));
  // ADR-0272 Đ2: đơn nhân viên lập có khoản «bên đặt nhận» còn hiệu lực ⇒ phải xét tiền bên đặt đang cầm. Đơn không có khoản như vậy đi đúng đường cũ, không tốn thêm câu đọc.
  const coThuBenDat = !laDoiTac && hieuLuc(receipts.map(toReceiptRow)).some((r) => r.kind === "CUSTOMER_PAYMENT" && r.collectorRole === "BOOKER");
  if (!laDoiTac && khoan.length === 0 && !coThuBenDat) return { daThu: t.daThu, phaiThu: t.phaiThu, choNop: 0, choXacNhan: 0, traSau };
  const [congTyId, lines] = await Promise.all([doc.congTyId(), doc.dong(orderId)]);
  if (!congTyId) return null;
  const choNopKhai = khoan.length === 0 ? 0 : soKhaiChuaNop(khoan, lines, congTyId);
  if (!laDoiTac) {
    if (!coThuBenDat) return { daThu: t.daThu - choNopKhai, phaiThu: t.phaiThu, choNop: choNopKhai, choXacNhan: 0, traSau };
    // ADR-0272 Đ2 mục 1–3: trừ thêm tiền bên đặt đang cầm (chờ xác nhận: cả khoản; đã xác nhận: phần chưa nộp). «Tôi thu», «Công ty thu», quầy nhà cung cấp thu: KHÔNG trừ.
    const benDatCam = tienBenDatCam({
      receipts: receipts.map(toReceiptRow), lines, doiChieu: await doc.doiChieu(orderId), congTyId, boKhoan: new Set(khoan.map((k) => k.receiptId)),
      nguoiLapPartyId: await doc.hoSo(chu), // tiền chính người lập (nhân viên) cầm không trừ, dù khoản ghi vai bên đặt
    });
    const cu = { daThu: t.daThu - choNopKhai - benDatCam, phaiThu: t.phaiThu, choNop: choNopKhai + benDatCam, choXacNhan: 0, traSau };
    // Chủ dự án đồng ý 17/12/2026 («Đồng ý hai luật mở vé ở đơn nhân viên lập.» — sổ điều phối 2026-12-17-duyet-tra-sau-thi-cong-nhat-ky.md, điều 5):
    // ADR-0182 Đ2 mục 12 (ADR-0272 ghi «Giữ»): đơn đại lý mở vé khi khách đã trả đủ theo sổ VÀ «Công nợ còn lại» theo giá đại lý ≤ 0 — bên đặt đã nộp đủ phần mình nợ công ty,
    // phần còn ở tay họ là hoa hồng. Cùng MỘT công thức «Công nợ đại lý», không công thức thứ hai. Không đọc được gì ⇒ giữ khoá (chặt hơn).
    if (benDatCam <= 0 || traSau || cu.daThu >= t.phaiThu || t.daThu < t.phaiThu) return cu;
    const ben = await doc.benDat(orderId);
    const phieu = ben ? await doc.phieu(orderId, ben.booker_party_id) : null;
    return phieu !== null && phieu.conLai <= 0 ? { daThu: t.daThu, phaiThu: t.phaiThu, choNop: 0, choXacNhan: 0, traSau } : cu;
  }
  // Người lập giữ quyền Đối tác. Không đọc được hồ sơ của họ ⇒ không biết khoản nào là của họ ⇒ chưa mở (null).
  const partyId = await doc.hoSo(chu);
  if (!partyId) return null;
  const recon = await doc.doiChieu(orderId);
  // ADR-0251 Q3.2: số người lập còn giữ chỉ tính dòng tiền khách — bỏ ba loại thương mại và dòng phí đưa đón (cùng tập với «Công nợ đại lý», `LOAI_DONG_NGOAI_GIU_HO`).
  const v = soChuaVeCongTy({ receipts: receipts.map(toReceiptRow), lines: lines.filter((l) => !LOAI_DONG_NGOAI_GIU_HO.has(l.kind)), doiChieu: recon, nguoiLapPartyId: partyId, congTyId, khaiThem: khoan });
  // Khoản khai đặt cọc đã gộp vào cùng lượt tính (không trừ hai lần, không bỏ sót khoản do người khác cầm): `nguoiLapGiu` là tổng chưa nộp của mọi khoản đang giữ.
  const choNop = v.nguoiLapGiu;
  const cu = { daThu: t.daThu - choNop - v.choXacNhan, phaiThu: t.phaiThu, choNop, choXacNhan: v.choXacNhan, traSau };
  // ADR-0182 Đ2 mục 12 (sửa ADR-0170 Đ2 mục 1 — chỗ NỚI duy nhất của phần B): đơn Thanh toán ngay CÓ PHIẾU (vị từ `coPhieuNopTien` với NGƯỜI LẬP) mở vé khi CẢ HAI đúng:
  // (i) khách đã trả đủ theo sổ (tổng khoản thu đang hiệu lực ≥ phải thu bán lẻ) và (ii) Công nợ còn lại theo Đ1 ≤ 0 (chỉ tiền Tour Đảo đã nhận VÀ đã xác nhận — từ «Công nợ đại lý»,
  // không công thức thứ hai). Đơn văn phòng, đơn Trả sau, đơn Đối tác không có phiếu: giữ nguyên nhánh trên. Cổng cũ qua được thì vẫn qua (đại lý nộp đủ giá lẻ như hôm nay).
  if (traSau || cu.daThu >= t.phaiThu || t.daThu < t.phaiThu) return cu;
  if (await moVeTheoGiaDaiLy(doc, orderId, chu, partyId)) return { daThu: t.daThu, phaiThu: t.phaiThu, choNop: 0, choXacNhan: 0, traSau };
  return cu;
}

/** B2 (Đ2 mục 12): đơn CÓ PHIẾU theo người lập và Công nợ còn lại ≤ 0. Không đọc được gì ⇒ false (giữ cổng cũ — chặt hơn). */
async function moVeTheoGiaDaiLy(doc: DocTienVe, orderId: string, nguoiLap: string, partyNguoiLap: string): Promise<boolean> {
  const [ben, quyen] = await Promise.all([doc.benDat(orderId), doc.quyenMo(nguoiLap)]);
  if (!ben) return false;
  if (!coPhieuNopTien({ nguoi: { id: nguoiLap, permissions: quyen.filter(isPermissionCode) }, partyId: partyNguoiLap, bookerPartyId: ben.booker_party_id, laDonDaiLy: true })) return false;
  const phieu = await doc.phieu(orderId, ben.booker_party_id);
  return phieu !== null && phieu.conLai <= 0;
}

/**
 * Dựng câu khoản thu cho lô xác nhận; câu dựng ra CHƯA chạy, nằm sau câu xác nhận trong cùng một lô. Tháng đã khoá: trigger huỷ cả lô, `orders` dịch thành 409.
 * ADR-0274 sửa bởi ADR-0275: người lập HIỆN không giữ quyền Đối tác ⇒ số khai là «Khách thanh toán trước» — một khoản thu tiền mặt (ghi chú `NHAN_TRA_TRUOC`, KHÔNG mang dấu
 * `GHI_CHU_KHOAN_LOI_KHAI`) mà người GIỮ TIỀN là bên đặt được hưởng của đơn (vai BOOKER), `created_by` là người lập; dòng giữ hộ sinh ngay trên bên đặt, KHÔNG chờ Kế toán «Bên kia đã nhận» (ADR-0275 Đ2).
 * Chỉ khi đơn không có bên đặt được hưởng mới ghi người lập thu (vai STAFF, ADR-0274 gốc). Người lập giữ quyền Đối tác ⇒ nhánh ADR-0159 nguyên vẹn.
 */
export async function cauDatCocKhiXacNhan(db: D1Database, i: VaoCauCoc): Promise<CauCocXacNhan> {
  const [congTyId, partyId, laDoiTac] = await Promise.all([ownerCompanyId(db), hoSoNhanVien(db, i.nguoiLapId), nguoiLapGiuDoiTac(db, i.nguoiLapId)]);
  if (!congTyId) return { ok: false, status: 503, code: "owner_company_missing", message: "Chưa có hồ sơ công ty chủ — báo người phụ trách hệ thống." };
  if (!partyId) return { ok: false, status: 409, code: laDoiTac ? "partner_no_party" : "staff_no_party", message: laDoiTac ? CAU_CHUA_GAN_HO_SO : CAU_CHUA_GAN_HO_SO_VAN_PHONG };
  // ADR-0178 Đ1 mục 2: người thu luôn là người lập (cùng nguồn hồ sơ) nên hợp lệ; vẫn gọi cùng cổng TRƯỚC lô — sai thì 409, đơn không xác nhận, không bỏ âm thầm khoản cọc.
  const benDat = benDatHuong({ duKien: false, chuaChup: false, chup: i.chup, dichVu: [], congTyChuId: null, giamGiaHieuLuc: 0 });
  // ADR-0275 Đ1: người lập là văn phòng mà đơn có BÊN ĐẶT ĐƯỢC HƯỞNG ⇒ tiền khách trả trước nằm ở tay bên đặt, không ở tay nhân viên: người thu là bên đặt (vai BOOKER),
  // khoản mang tên người lập ở `created_by`. ADR-0275 Đ2 (chủ dự án 17/12/2026: «không cần xác nhận Bên kia đã nhận, vì số báo Khách thanh toán trước chỉ ảnh hưởng đến biên lai gửi
  // cho khách lẻ, không ảnh hưởng đến công nợ của đối tác … với công ty»): khoản KHÔNG là lời khai chờ Kế toán — dòng giữ hộ sinh ngay trên BÊN ĐẶT (đúng trạng thái sau «Bên kia đã
  // nhận»), nên hồ sơ «người ghi» đưa vào luật sinh dòng là chính bên đặt (`hoSoGhi`). Không dòng nào trên nhân viên, không trừ «Công nợ còn lại» của đối tác, không mở vé (ADR-0272 Đ2).
  // Đơn không có bên đặt được hưởng (khách lẻ, nội bộ): giữ ADR-0274 — người lập thu tiền mặt.
  const benDatGiu = !laDoiTac && benDat !== null;
  const vai = benDatGiu || (laDoiTac && partyId === benDat) ? "BOOKER" : "STAFF";
  const nguoiThu = benDatGiu ? benDat : partyId;
  const hoSoGhi = nguoiThu; // nhánh Đối tác và nhánh không bên đặt: chính người lập (như cũ); nhánh văn phòng có bên đặt: bên đặt (ADR-0275 Đ2)
  const kenh = await kiemNguoiThuKenh(db, i.orderId, { collectorPartyId: nguoiThu, collectorRole: vai, hinhThuc: "CASH" }); // số khai luôn tiền mặt (ADR-0159 Đ1 mục 3; ADR-0274 Đ2)
  if (kenh) {
    const b = (await kenh.json()) as { error: { code: string; message: string } };
    return { ok: false, status: 409, code: b.error.code, message: b.error.message };
  }
  const chan = await chanKhaiCocLai(db, i.nguoiLapId);
  if (chan) return { ok: false, ...chan, ...(i.nguoiBamId === i.nguoiLapId ? {} : { message: CAU_KHAI_LAI_NGUOI_XET }) };
  return {
    ok: true,
    cau: ({ at, auditId }) =>
      cauLanThu(
        db,
        {
          orderId: i.orderId,
          stage: "PREPAID",
          congTyId,
          at,
          ai: { staffId: i.nguoiLapId, partyId: hoSoGhi, laKeToan: false, laDoiTac, ghiTien: false },
          lt: { soTien: i.soTien, hinhThuc: "CASH", collectorRole: vai, collectorPartyId: nguoiThu, collectedForPartyId: null, ngayPhatSinh: i.homNay, ghiChu: laDoiTac ? GHI_CHU_KHOAN_LOI_KHAI : NHAN_TRA_TRUOC },
          nhatKy: { staffId: i.nguoiBamId, detail: `${laDoiTac ? NHAN_DAT_COC : NHAN_TRA_TRUOC} ${dong(i.soTien)} · ${i.orderCode}` },
        },
        (r) => receiptOnConfirmStatement(db, r, auditId),
      ),
  };
}
