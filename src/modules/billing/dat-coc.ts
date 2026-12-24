// «Khách đặt cọc trước» (ADR-0159) — phần của billing: dựng câu khoản thu cho lô xác nhận của `orders` (ADR-0024 đ4: gốc lắp ráp tiêm, `orders` không đọc, không ghi `bil_*`).
// Nhánh tài khoản Đối tác: người thu và người ghi là NGƯỜI LẬP dù ai bấm (nhánh văn phòng: người thu là bên đặt, người ghi là người lập — ADR-0275): ghi theo người bấm thì vai BOOKER thành lời khai chờ Kế toán, có dấu chờ và chặn «Đã giao» (`laLoiKhaiBenKia`).
// Vai BOOKER / STAFF theo bản chụp của CHÍNH lô: `benDatHuong` trên đơn chưa chụp trả null, nên không đọc phần thương mại đang lưu.
import type { CauCocXacNhan, ChanKhaiLai, VaoCauCoc } from "../../shared/dat-coc-kieu";
import { CAU_CHUA_GAN_HO_SO, CAU_CHUA_GAN_HO_SO_VAN_PHONG, NHAN_DAT_COC, NHAN_TRA_TRUOC } from "../../shared/dat-coc-truoc";
import { KHONG_AI_PHIA_DOI_TAC, LOAI_DONG_NGOAI_GIU_HO, benDatHuong, hieuLuc, soChuaVeCongTy, soKhaiChuaNop, tienBenDatCam } from "./rules";
import { GHI_CHU_KHOAN_LOI_KHAI, cocLapLaiConGiu, hoSoNhanVien } from "./coc-repo";
import { linesOfOrder, nguoiLapGiuDoiTac, orderOwners, ownerCompanyId, receiptOnConfirmStatement, receiptsOfOrder, reconOfOrder } from "./repository";
import { cauLanThu, tienNhieuDon, toDoiChieuRow, toLineRow, toReceiptRow } from "./service";
import { traSauCuaDon } from "./tra-sau";
import { phanKhaiCuaDon } from "./khoan-khai";
import { kiemNguoiThuKenh } from "./kenh-thu";
import { congNoNhieuDon, phiaDoiTacNhieuDon } from "./cong-no-dai-ly";
import { benDatCuaDon, quyenMoCua } from "./khoan-nop-repo";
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

/**
 * ADR-0153 Đ3 sửa bởi ADR-0159 Đ2 mục 2 và ADR-0170 Đ2 — {số tính «thu đủ», phải thu} của MỘT đơn do GỐC LẮP RÁP tiêm vào `ctx.tienDonVe` (kho vé so ở MỘT hàm thuần `thuDu`; ve-dien-tu không đọc bảng bil_).
 * `daThu` Ở ĐÂY đã trừ số khai chưa nộp, chỉ dùng cho vé; «đã thu» hiển thị ở nơi khác vẫn đọc `tienNhieuDon`. KHÔNG tự kiểm quyền — route của ve-dien-tu hỏi `can(` trước.
 * Đơn do người HIỆN giữ quyền Đối tác lập (ADR-0170): chỉ tính tiền ĐÃ VỀ công ty — trừ thêm khoản người lập còn giữ và khoản đang chờ Kế toán xác nhận (`soChuaVeCongTy`), áp cho mọi người xem.
 * Đơn của nhân viên văn phòng: ADR-0272 Đ2 — trừ thêm tiền BÊN ĐẶT đang cầm (`tienBenDatCam`); tiền nhân viên cầm, khoản «Công ty thu», quầy nhà cung cấp thu vẫn tính như cũ. `null` khi không đọc được (kể cả quyền / hồ sơ người lập): không mở vé. `choNop` / `choXacNhan` để giao diện nói đúng câu.
 */
export async function tienDonVe(db: D1Database, orderId: string): Promise<{ daThu: number; phaiThu: number; choNop: number; choXacNhan: number; traSau: { hanTra: string | null; hetAnHan: string | null; no: number } | null } | null> {
  const t = (await tienNhieuDon(db, [orderId])).get(orderId);
  if (!t) return null;
  // ADR-0168 Đ3 mục 1: đơn Trả sau mở vé không cần thu đủ — hạn trả và nợ đi kèm để route vé hỏi MỘT hàm `moVeDuoc`. `null` = đơn Trả trước.
  const traSau = await traSauCuaDon(db, orderId);
  const chu = (await orderOwners(db, [orderId])).get(orderId);
  if (chu === undefined) return null; // không đọc được chủ đơn ⇒ không biết ai lập ⇒ chưa mở
  const laDoiTac = await nguoiLapGiuDoiTac(db, chu);
  const receipts = await receiptsOfOrder(db, orderId);
  const khoan = await phanKhaiCuaDon(db, receipts, new Set([orderId]));
  // ADR-0272 Đ2: đơn nhân viên lập có khoản «bên đặt nhận» còn hiệu lực ⇒ phải xét tiền bên đặt đang cầm. Đơn không có khoản như vậy đi đúng đường cũ, không tốn thêm câu đọc.
  const coThuBenDat = !laDoiTac && hieuLuc(receipts.map(toReceiptRow)).some((r) => r.kind === "CUSTOMER_PAYMENT" && r.collectorRole === "BOOKER");
  if (!laDoiTac && khoan.length === 0 && !coThuBenDat) return { daThu: t.daThu, phaiThu: t.phaiThu, choNop: 0, choXacNhan: 0, traSau };
  const [congTyId, lines] = await Promise.all([ownerCompanyId(db), linesOfOrder(db, orderId)]);
  if (!congTyId) return null;
  const choNopKhai = khoan.length === 0 ? 0 : soKhaiChuaNop(khoan, lines.map(toLineRow), congTyId);
  if (!laDoiTac) {
    if (!coThuBenDat) return { daThu: t.daThu - choNopKhai, phaiThu: t.phaiThu, choNop: choNopKhai, choXacNhan: 0, traSau };
    // ADR-0272 Đ2 mục 1–3: trừ thêm tiền bên đặt đang cầm (chờ xác nhận: cả khoản; đã xác nhận: phần chưa nộp). «Tôi thu», «Công ty thu», quầy nhà cung cấp thu: KHÔNG trừ.
    const benDatCam = tienBenDatCam({
      receipts: receipts.map(toReceiptRow), lines: lines.map(toLineRow), doiChieu: (await reconOfOrder(db, orderId)).map(toDoiChieuRow), congTyId, boKhoan: new Set(khoan.map((k) => k.receiptId)),
      nguoiLapPartyId: await hoSoNhanVien(db, chu), // tiền chính người lập (nhân viên) cầm không trừ, dù khoản ghi vai bên đặt
    });
    const cu = { daThu: t.daThu - choNopKhai - benDatCam, phaiThu: t.phaiThu, choNop: choNopKhai + benDatCam, choXacNhan: 0, traSau };
    // Chủ dự án đồng ý 17/12/2026 («Đồng ý hai luật mở vé ở đơn nhân viên lập.» — sổ điều phối 2026-12-17-duyet-tra-sau-thi-cong-nhat-ky.md, điều 5):
    // ADR-0182 Đ2 mục 12 (ADR-0272 ghi «Giữ»): đơn đại lý mở vé khi khách đã trả đủ theo sổ VÀ «Công nợ còn lại» theo giá đại lý ≤ 0 — bên đặt đã nộp đủ phần mình nợ công ty,
    // phần còn ở tay họ là hoa hồng. Cùng MỘT công thức «Công nợ đại lý», không công thức thứ hai. Không đọc được gì ⇒ giữ khoá (chặt hơn).
    if (benDatCam <= 0 || traSau || cu.daThu >= t.phaiThu || t.daThu < t.phaiThu) return cu;
    const ben = await benDatCuaDon(db, orderId);
    const phieu = ben ? (await congNoNhieuDon(db, [{ id: orderId, booker_party_id: ben.booker_party_id, status: "confirmed" }])).get(orderId)?.phieu ?? null : null;
    return phieu !== null && phieu.conLai <= 0 ? { daThu: t.daThu, phaiThu: t.phaiThu, choNop: 0, choXacNhan: 0, traSau } : cu;
  }
  // Người lập giữ quyền Đối tác. Không đọc được hồ sơ của họ ⇒ không biết khoản nào là của họ ⇒ chưa mở (null).
  const partyId = await hoSoNhanVien(db, chu);
  if (!partyId) return null;
  const recon = await reconOfOrder(db, orderId);
  // Bản vá L1 (24/12/2026): CÙNG vị từ «hồ sơ phía đối tác» với «Công nợ đại lý» (`phiaDoiTacNhieuDon`, một nguồn) — tiền người của tổ chức bên đặt cầm (vd Kế toán ghi một
  // thành viên không phải người lập làm người thu) không mở vé như tiền nhân viên Tour Đảo cầm hộ. Không đọc được bên đặt ⇒ chỉ còn vế «người lập thay mặt».
  const phiaDoiTac = (await phiaDoiTacNhieuDon(db, [{ id: orderId, booker_party_id: (await benDatCuaDon(db, orderId))?.booker_party_id ?? null }], receipts)).get(orderId) ?? KHONG_AI_PHIA_DOI_TAC;
  // ADR-0251 Q3.2: số người lập còn giữ chỉ tính dòng tiền khách — bỏ ba loại thương mại và dòng phí đưa đón (cùng tập với «Công nợ đại lý», `LOAI_DONG_NGOAI_GIU_HO`).
  const v = soChuaVeCongTy({ receipts: receipts.map(toReceiptRow), lines: lines.map(toLineRow).filter((l) => !LOAI_DONG_NGOAI_GIU_HO.has(l.kind)), doiChieu: recon.map(toDoiChieuRow), nguoiLapPartyId: partyId, phiaDoiTac, congTyId, khaiThem: khoan });
  // Khoản khai đặt cọc đã gộp vào cùng lượt tính (không trừ hai lần, không bỏ sót khoản do người khác cầm): `nguoiLapGiu` là tổng chưa nộp của mọi khoản đang giữ.
  const choNop = v.nguoiLapGiu;
  const cu = { daThu: t.daThu - choNop - v.choXacNhan, phaiThu: t.phaiThu, choNop, choXacNhan: v.choXacNhan, traSau };
  // ADR-0182 Đ2 mục 12 (sửa ADR-0170 Đ2 mục 1 — chỗ NỚI duy nhất của phần B): đơn Thanh toán ngay CÓ PHIẾU (vị từ `coPhieuNopTien` với NGƯỜI LẬP) mở vé khi CẢ HAI đúng:
  // (i) khách đã trả đủ theo sổ (tổng khoản thu đang hiệu lực ≥ phải thu bán lẻ) và (ii) Công nợ còn lại theo Đ1 ≤ 0 (chỉ tiền Tour Đảo đã nhận VÀ đã xác nhận — từ «Công nợ đại lý»,
  // không công thức thứ hai). Đơn văn phòng, đơn Trả sau, đơn Đối tác không có phiếu: giữ nguyên nhánh trên. Cổng cũ qua được thì vẫn qua (đại lý nộp đủ giá lẻ như hôm nay).
  if (traSau || cu.daThu >= t.phaiThu || t.daThu < t.phaiThu) return cu;
  if (await moVeTheoGiaDaiLy(db, orderId, chu, partyId)) return { daThu: t.daThu, phaiThu: t.phaiThu, choNop: 0, choXacNhan: 0, traSau };
  return cu;
}

/** B2 (Đ2 mục 12): đơn CÓ PHIẾU theo người lập và Công nợ còn lại ≤ 0. Không đọc được gì ⇒ false (giữ cổng cũ — chặt hơn). */
async function moVeTheoGiaDaiLy(db: D1Database, orderId: string, nguoiLap: string, partyNguoiLap: string): Promise<boolean> {
  const [ben, quyen] = await Promise.all([benDatCuaDon(db, orderId), quyenMoCua(db, nguoiLap)]);
  if (!ben) return false;
  if (!coPhieuNopTien({ nguoi: { id: nguoiLap, permissions: quyen.filter(isPermissionCode) }, partyId: partyNguoiLap, bookerPartyId: ben.booker_party_id, laDonDaiLy: true })) return false;
  const phieu = (await congNoNhieuDon(db, [{ id: orderId, booker_party_id: ben.booker_party_id, status: "confirmed" }])).get(orderId)?.phieu ?? null;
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
