// Luật quét vé Tour Đảo (ADR-0175 Đ3; đặc tả 2026-11-05-ve-tour-dao-design.md §2.5): một ca cho mỗi dòng bảng thứ tự kiểm.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAU_QUET, CAU_QUET_DOI_TAC_CHUA_TRA_DU, CAU_QUET_DOI_TAC_CHECKIN, CAU_QUET_DOI_TAC_DON_THUONG, canXacNhanQuet, cauChuaThuDu, ketQuaQuet, type VeQuet } from "./ket-qua-quet.ts";

const HOM_NAY = "2026-11-10";
const ve = (o: Partial<VeQuet> = {}): VeQuet => ({
  nguon: "TOUR_DAO", trangThaiVe: "ALLOCATED", trangThaiDon: "confirmed", daMo: true, tuNgay: "2026-11-01", denNgay: "2026-11-30", daDung: null,
  ngayDi: HOM_NAY, moTheoTien: true, soLuotDaTinh: 0, soKhachHieuLuc: 2, ...o,
});
const ngu = (o: { quyenTinh?: boolean; lechNgay?: boolean; chuaThu?: boolean; vuotKhach?: boolean } = {}) => ({
  homNay: HOM_NAY, quyenTinh: o.quyenTinh ?? true, xacNhan: { lechNgay: o.lechNgay ?? false, chuaThu: o.chuaThu ?? false, vuotKhach: o.vuotKhach ?? false },
});

test("mã lạ (null) và vé hãng ngoài trả CÙNG một kết quả, không ghi", () => {
  const a = ketQuaQuet(null, ngu());
  const b = ketQuaQuet(ve({ nguon: "HANG_NGOAI" }), ngu());
  assert.deepEqual(a, b);
  assert.deepEqual(a, { mau: "DO", ma: "KHONG_PHAI_VE_TD", ghi: null });
  assert.equal(CAU_QUET.KHONG_PHAI_VE_TD, "Không phải vé Tour Đảo");
});

test("vé VOID hoặc đơn huỷ → đỏ «Vé đã huỷ», ghi TU_CHOI", () => {
  for (const v of [ve({ trangThaiVe: "VOID" }), ve({ trangThaiDon: "cancelled" })]) assert.deepEqual(ketQuaQuet(v, ngu()), { mau: "DO", ma: "VE_DA_HUY", ghi: "TU_CHOI" });
});

test("chưa cấp cho đơn hoặc chưa lộ → đỏ CHUA_GIAO, TU_CHOI", () => {
  assert.equal(ketQuaQuet(ve({ trangThaiVe: "AVAILABLE", trangThaiDon: null, daMo: false }), ngu()).ma, "CHUA_GIAO");
  const r = ketQuaQuet(ve({ daMo: false }), ngu());
  assert.deepEqual(r, { mau: "DO", ma: "CHUA_GIAO", ghi: "TU_CHOI" });
});

test("ngoài khoảng hiệu lực: hết hạn / chưa tới ngày", () => {
  assert.deepEqual(ketQuaQuet(ve({ denNgay: "2026-11-09" }), ngu()), { mau: "DO", ma: "HET_HAN", ghi: "TU_CHOI" });
  assert.deepEqual(ketQuaQuet(ve({ tuNgay: "2026-11-11" }), ngu()), { mau: "DO", ma: "CHUA_TOI_NGAY", ghi: "TU_CHOI" });
  assert.equal(ketQuaQuet(ve({ tuNgay: HOM_NAY, denNgay: HOM_NAY }), ngu()).ma, "HOP_LE", "biên hai đầu còn hạn");
});

test("đã có lượt DA_TINH chưa bỏ → đỏ DA_DUNG, TU_CHOI (cả khi người quét chỉ xem)", () => {
  const v = ve({ daDung: { luc: "2026-11-10T01:00:00.000Z", nguoi: "An" } });
  assert.deepEqual(ketQuaQuet(v, ngu()), { mau: "DO", ma: "DA_DUNG", ghi: "TU_CHOI" });
  assert.equal(ketQuaQuet(v, ngu({ quyenTinh: false })).ma, "DA_DUNG");
});

test("lệch ngày đi → vàng, chưa ghi; xác nhận rồi → xanh, DA_TINH", () => {
  const v = ve({ ngayDi: "2026-11-12" });
  assert.deepEqual(ketQuaQuet(v, ngu()), { mau: "VANG", ma: "LECH_NGAY", ghi: null });
  assert.deepEqual(ketQuaQuet(v, ngu({ lechNgay: true })), { mau: "XANH", ma: "HOP_LE", ghi: "DA_TINH" });
  assert.equal(ketQuaQuet(ve({ ngayDi: null }), ngu()).ma, "HOP_LE", "chưa có ngày đi thì không lệch");
});

test("chưa thu đủ → vàng; Trả sau trong hạn (moTheoTien true) không vàng", () => {
  assert.deepEqual(ketQuaQuet(ve({ moTheoTien: false }), ngu()), { mau: "VANG", ma: "CHUA_THU_DU", ghi: null });
  assert.equal(ketQuaQuet(ve({ moTheoTien: false }), ngu({ chuaThu: true })).ghi, "DA_TINH");
  assert.equal(ketQuaQuet(ve({ moTheoTien: true }), ngu()).ma, "HOP_LE");
});

test("số lượt đã tính đạt số khách hiệu lực → vàng VUOT_KHACH", () => {
  const v = ve({ soLuotDaTinh: 2, soKhachHieuLuc: 2 });
  assert.deepEqual(ketQuaQuet(v, ngu()), { mau: "VANG", ma: "VUOT_KHACH", ghi: null });
  assert.equal(ketQuaQuet(ve({ soLuotDaTinh: 1, soKhachHieuLuc: 2 }), ngu()).ma, "HOP_LE");
  assert.equal(ketQuaQuet(v, ngu({ vuotKhach: true })).ghi, "DA_TINH");
});

test("nhiều cảnh báo vàng: hỏi lần lượt theo thứ tự lệch ngày, chưa thu, vượt khách; phải xác nhận đủ", () => {
  const v = ve({ ngayDi: "2026-11-12", moTheoTien: false, soLuotDaTinh: 2 });
  assert.equal(ketQuaQuet(v, ngu()).ma, "LECH_NGAY");
  assert.equal(ketQuaQuet(v, ngu({ lechNgay: true })).ma, "CHUA_THU_DU");
  assert.equal(ketQuaQuet(v, ngu({ lechNgay: true, chuaThu: true })).ma, "VUOT_KHACH");
  assert.equal(ketQuaQuet(v, ngu({ lechNgay: true, chuaThu: true, vuotKhach: true })).ghi, "DA_TINH");
  assert.deepEqual(canXacNhanQuet(v, HOM_NAY), { lechNgay: true, chuaThu: true, vuotKhach: true });
});

test("vé hợp lệ: người có quyền tính → DA_TINH; tài xế (quyenTinh false) → CHI_XEM", () => {
  assert.deepEqual(ketQuaQuet(ve(), ngu()), { mau: "XANH", ma: "HOP_LE", ghi: "DA_TINH" });
  assert.deepEqual(ketQuaQuet(ve(), ngu({ quyenTinh: false })), { mau: "XANH", ma: "HOP_LE", ghi: "CHI_XEM" });
  assert.equal(ketQuaQuet(ve({ moTheoTien: false }), ngu({ quyenTinh: false, chuaThu: true })).ghi, "CHI_XEM");
  assert.equal(ketQuaQuet(ve({ moTheoTien: false }), ngu({ quyenTinh: false })).ghi, null, "vàng chưa xác nhận không ghi");
});

test("mọi mã đều có câu chữ tiếng Việt có dấu", () => {
  for (const [ma, cau] of Object.entries(CAU_QUET)) assert.ok(cau.length > 3, ma);
  assert.equal(Object.keys(CAU_QUET).length, 11);
});

test("ADR-0217 Đ2: gõ số sê-ri luôn thêm cảnh báo vàng NHAP_TAY, đứng sau mọi điều đỏ và sau ba cảnh báo vàng cũ; xác nhận rồi mới ghi", () => {
  const nhap = (xn: object = {}) => ({ homNay: HOM_NAY, quyenTinh: true, xacNhan: { lechNgay: false, chuaThu: false, vuotKhach: false, ...xn } });
  assert.deepEqual(ketQuaQuet(ve({ nhapTay: true }), nhap()), { mau: "VANG", ma: "NHAP_TAY", ghi: null }, "mọi kiểm khác xanh vẫn vàng");
  assert.deepEqual(ketQuaQuet(ve({ nhapTay: true }), nhap({ nhapTay: true })), { mau: "XANH", ma: "HOP_LE", ghi: "DA_TINH" });
  assert.equal(ketQuaQuet(ve({ nhapTay: true, ngayDi: "2026-11-12" }), nhap()).ma, "LECH_NGAY", "cảnh báo cũ hỏi trước");
  assert.equal(ketQuaQuet(ve({ nhapTay: true, ngayDi: "2026-11-12" }), nhap({ lechNgay: true })).ma, "NHAP_TAY");
  // điều đỏ đứng trước: không có vàng để xác nhận
  assert.equal(ketQuaQuet(ve({ nhapTay: true, trangThaiVe: "VOID" }), nhap()).ma, "VE_DA_HUY");
  assert.equal(ketQuaQuet(ve({ nhapTay: true, daDung: { luc: "2026-11-10T01:00:00.000Z", nguoi: "An" } }), nhap()).ma, "DA_DUNG");
  assert.deepEqual(ketQuaQuet(null, nhap()), { mau: "DO", ma: "KHONG_PHAI_VE_TD", ghi: null });
  // Tài xế công ty vẫn chỉ xem: xác nhận rồi cũng chỉ CHI_XEM
  assert.equal(ketQuaQuet(ve({ nhapTay: true }), { ...nhap({ nhapTay: true }), quyenTinh: false }).ghi, "CHI_XEM");
  // quét QR (không nhapTay) không đổi
  assert.equal(ketQuaQuet(ve(), nhap()).ma, "HOP_LE");
  assert.match(CAU_QUET.NHAP_TAY, /nhập tay/i);
});

// ---- Quyết định A Đ9 (đề xuất 2026-12-24 «Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo», câu 2 phương án b; chủ duyệt 25/12/2026) ----
test("Đ9: câu của cảnh báo vàng «chưa thu đủ» — đơn của đối tác còn nợ Tour Đảo dùng MỘT câu chung, không kèm số; đơn khác giữ nguyên câu cũ", () => {
  assert.equal(CAU_QUET_DOI_TAC_CHUA_TRA_DU, "Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng trước khi cho khách đi.");
  // Đơn của đối tác: dù người quét có quyền xem tiền (có số còn thiếu) cũng KHÔNG hiện số — số đó là nợ của đối tác, không phải số cần thu của khách.
  assert.equal(cauChuaThuDu({ doiTacConNo: true, conThieu: null }), CAU_QUET_DOI_TAC_CHUA_TRA_DU);
  assert.equal(cauChuaThuDu({ doiTacConNo: true, conThieu: "997.500" }), CAU_QUET_DOI_TAC_CHUA_TRA_DU);
  // Đơn «Khách lẻ», đơn không có Phiếu: hai câu hôm nay, nguyên chữ.
  assert.equal(cauChuaThuDu({ doiTacConNo: false, conThieu: null }), "Đơn chưa thu đủ, báo văn phòng trước khi thu khách");
  assert.equal(cauChuaThuDu({ doiTacConNo: false, conThieu: "1.554.000" }), "Đơn chưa thu đủ, còn thiếu 1.554.000 đ, báo văn phòng trước khi thu khách");
  assert.equal(CAU_QUET.CHUA_THU_DU, "Đơn chưa thu đủ, báo văn phòng trước khi thu khách", "câu cũ không bị sửa");
});

test("Đ9: mã kết quả và ô xác nhận không đổi — vàng `CHUA_THU_DU` khi cửa tiền chưa đạt, người quét xác nhận `chuaThu` thì xanh", () => {
  assert.deepEqual(ketQuaQuet(ve({ moTheoTien: false }), ngu()), { mau: "VANG", ma: "CHUA_THU_DU", ghi: null });
  assert.deepEqual(ketQuaQuet(ve({ moTheoTien: false }), ngu({ chuaThu: true })), { mau: "XANH", ma: "HOP_LE", ghi: "DA_TINH" });
});

test("ADR-0282 Đ9 (ii) phương án a, ADR-0284 Đ6: đơn theo luật sổ mới chỉ bảo thu rồi quét lại khi CÒN phải thu của khách; thu xong hoặc không nhờ thu thì không thu thêm; không kèm số", () => {
  const cau = (canThu: number | null, doiTacConNo = true) => cauChuaThuDu({ doiTacConNo, conThieu: null, luatSoMoi: { canThu } });
  assert.equal(cau(550_000), "Đối tác chưa trả đủ cho Tour Đảo. Xem số cần thu của khách ở Việc của tôi, thu xong thì quét lại.");
  assert.equal(cau(0), "Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng. Không thu thêm của khách.");
  assert.equal(cau(null), CAU_QUET_DOI_TAC_CHUA_TRA_DU, "không đọc được số cần thu: câu chung, không đoán");
  assert.deepEqual([CAU_QUET_DOI_TAC_DON_THUONG, CAU_QUET_DOI_TAC_CHECKIN].map((c) => /\d/.test(c)), [false, false]);
  assert.equal(cauChuaThuDu({ doiTacConNo: true, conThieu: null, luatSoMoi: null }), CAU_QUET_DOI_TAC_CHUA_TRA_DU, "đơn luật cũ");
  assert.equal(cau(550_000, false), CAU_QUET.CHUA_THU_DU);
});
