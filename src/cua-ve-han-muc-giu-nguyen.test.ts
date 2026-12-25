// Quyết định A (đề xuất 2026-12-24, chủ duyệt 25/12/2026) Đ8 «Giữ» — BÀI SO TRƯỚC VÀ SAU: đơn «Khách lẻ», đơn không có Phiếu công nợ và đơn Trả sau KHÔNG đổi một kết quả nào.
// Mọi đáp án dưới đây là số ĐỌC ĐƯỢC ở mã TRƯỚC quyết định A (lần lưu df59eb4, chạy 25/12/2026 trên bản xuất nguyên trạng của lần lưu đó); bài này chạy xanh ở cả mã trước lẫn mã
// sau. Ai mở rộng cửa «đối tác hết nợ thì mở» hay cách đo hạn mức mới sang các đơn này thì bài đỏ. Các ca được chọn để PHÂN BIỆT hai luật: ở mỗi ca có ít nhất một bước mà
// «Phiếu còn ≤ 0» và cửa cũ cho hai đáp án khác nhau. Chạy qua ứng dụng thật trên SQLite tạm. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, DT, GIA_DAI_LY, GIA_LE, KT, SALES, benKiaDaNhan, capHanMuc, dichVuDau, donA, donB, dung, dvBaLoai, khoiVe, loi, manHanMuc, nopThang, phieu, suaSoKhach, than, thu, tienVe } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { truocMocBd1 } from "../tests/audit/harness.mjs";
import { datQuaHan } from "../tests/audit/tra-sau-moc.mjs";

type W = Awaited<ReturnType<typeof dung>>;
const ok = (r: { status: number; text: string }, ma: number, ten: string) => assert.equal(r.status, ma, `${ten}: ${r.text}`);
const CAU_CHUA_THU_DU = "Đơn chưa thu đủ tiền nên chưa xem hoặc gửi được vé.";
const CAU_CHO_DOI_TAC_NOP = "Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.";

/** Câu 403 khi văn phòng (hoặc `as`) tạo đường dẫn vé lúc vé đang khoá; vé mở thì null. */
async function cauKhoa(w: W, id: string, as: string = ADM): Promise<string | null> {
  const r = await w.call("POST", "/api/ve/duong-dan", { as, body: { orderId: id } });
  return r.status === 403 ? (r.json.error.message as string) : null;
}
/**
 * Một bước: năm số cũ của `tienDonVe` (`daThu`, `phaiThu`, `choNop`, `choXacNhan`, `no` của Trả sau), bốn cờ của khối vé (`thuDu`, `choDoiTacNop`, `nguoiLapCamTien`, `traSauQuaHan`)
 * và câu khoá — đúng đáp án đọc được trước quyết định A. `phieuCon`: Công nợ còn lại của Phiếu ở bước đó (null = đơn không có Phiếu), để thấy cửa KHÔNG theo số này.
 */
async function buoc(w: W, id: string, ten: string, d: { tien: [number, number, number, number]; no?: number; co: [boolean, boolean, boolean, boolean]; cau: string | null; phieuCon: number | null }) {
  const t = await tienVe(w, id);
  assert.deepEqual([t.daThu, t.phaiThu, t.choNop, t.choXacNhan], d.tien, `${ten}: bốn số bán lẻ của cửa vé`);
  assert.equal(t.traSau?.no ?? null, d.no ?? null, `${ten}: nợ của đơn Trả sau`);
  const v = await khoiVe(w, id);
  assert.deepEqual([v.thuDu, v.choDoiTacNop, v.nguoiLapCamTien, v.traSauQuaHan], d.co, `${ten}: bốn cờ của khối vé`);
  assert.equal(await cauKhoa(w, id), d.cau, `${ten}: câu khoá`);
  assert.equal((await phieu(w, id))?.conLai ?? null, d.phieuCon, `${ten}: Công nợ còn lại của Phiếu`);
}
/** Đơn «Khách lẻ»: Bán hàng lập, KHÔNG chọn bên đặt ⇒ máy mở hồ sơ người mua chỉ mang loại «Khách lẻ» (ADR-0250). Thanh toán ngay, đã xác nhận. */
async function donKhachLe(w: W, them: Record<string, unknown> = {}): Promise<{ id: string; ben: string }> {
  const r = await w.call("POST", "/api/orders", { as: SALES, body: than(them) });
  ok(r, 201, "lập đơn Khách lẻ");
  const id = r.json.order.id as string;
  ok(await w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } }), 200, "xác nhận");
  const ben = String(w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", id)[0].b);
  assert.deepEqual(w.q("SELECT role_type_code AS r FROM pty_party_role WHERE party_id = ? AND valid_to_date IS NULL", ben).map((x: { r: string }) => x.r), ["LD_MUA_MOI"], "chống bài rỗng: bên đặt chỉ mang «Khách lẻ»");
  return { id, ben };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// CỬA VÉ
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("giữ nguyên — đơn «Khách lẻ» (có Phiếu, bên đặt chỉ mang «Khách lẻ»): cửa vé vẫn theo sổ bán lẻ, không mang Phiếu trong số tiêm", async () => {
  const w = await dung();
  const a = await donKhachLe(w);
  assert.equal((await tienVe(w, a.id)).congNoDoiTac, undefined, "đơn ngoài Đ1 không mang Phiếu trong số tiêm cho kho vé");
  await buoc(w, a.id, "vừa xác nhận", { tien: [0, GIA_LE, 0, 0], co: [false, false, false, false], cau: CAU_CHUA_THU_DU, phieuCon: GIA_LE });
  ok(await thu(w, a.id, SALES, GIA_LE, "ben_dat"), 201, "bên đặt nhận");
  await buoc(w, a.id, "«bên đặt nhận» đủ", { tien: [0, GIA_LE, GIA_LE, 0], co: [false, true, false, false], cau: CAU_CHO_DOI_TAC_NOP, phieuCon: GIA_LE });
  ok(await benKiaDaNhan(w, a.id), 200, "Bên kia đã nhận");
  await buoc(w, a.id, "Kế toán xác nhận bên đặt đã nhận", { tien: [0, GIA_LE, GIA_LE, 0], co: [false, true, false, false], cau: CAU_CHO_DOI_TAC_NOP, phieuCon: GIA_LE });
  ok(await nopThang(w, a.id, GIA_LE, a.ben), 201, "bên đặt nộp đủ");
  await buoc(w, a.id, "bên đặt nộp đủ", { tien: [GIA_LE, GIA_LE, 0, 0], co: [true, false, false, false], cau: null, phieuCon: 0 });

  const b = await donKhachLe(w);
  ok(await thu(w, b.id, SALES, 997_500, "toi"), 201, "Bán hàng thu 997.500");
  await buoc(w, b.id, "«Tôi thu» 997.500 (thiếu 52.500)", { tien: [997_500, GIA_LE, 0, 0], co: [false, false, false, false], cau: CAU_CHUA_THU_DU, phieuCon: 52_500 });
  ok(await thu(w, b.id, SALES, 52_500, "toi"), 201, "thu nốt");
  await buoc(w, b.id, "«Tôi thu» đủ", { tien: [GIA_LE, GIA_LE, 0, 0], co: [true, false, false, false], cau: null, phieuCon: 0 });

  // Ca phân biệt: «Công ty thu» chuyển khoản đang chờ Kế toán — Phiếu còn nguyên 1.050.000 ₫ mà vé MỞ (ADR-0272 Đ2 mục 2: khoản «Công ty thu» chờ Kế toán vẫn tính ở đơn này).
  const c = await donKhachLe(w);
  ok(await thu(w, c.id, SALES, GIA_LE, "cong_ty", "BANK_TRANSFER"), 201, "Công ty thu chuyển khoản");
  await buoc(w, c.id, "«Công ty thu» chuyển khoản chờ Kế toán", { tien: [GIA_LE, GIA_LE, 0, 0], co: [true, false, false, false], cau: null, phieuCon: GIA_LE });
});

test("giữ nguyên — đơn KHÔNG có Phiếu (đơn khách lẻ kiểu cũ; và đơn mang dấu «không phải đơn đối tác» dù bên đặt nay là đối tác): cửa vé vẫn đòi đủ giá bán lẻ", async () => {
  const w = await dung();
  for (const [ten, sua] of [
    ["kiểu cũ, không bên đặt", `UPDATE orders SET booker_partner_snapshot = 0, partner_cash_only = 0, booker_party_id = NULL, confirmed_at = ${truocMocBd1("confirmed_at")} WHERE id = ?`],
    ["dấu chụp 0, bên đặt là đối tác", "UPDATE orders SET booker_partner_snapshot = 0 WHERE id = ?"],
  ] as const) {
    const id = await donB(w);
    w.sqlite.prepare(sua).run(id);
    assert.equal(await phieu(w, id), null, `${ten}: chống bài rỗng — đơn không có Phiếu`);
    assert.equal((await tienVe(w, id)).congNoDoiTac, undefined, `${ten}: không mang Phiếu trong số tiêm`);
    await buoc(w, id, `${ten}: vừa xác nhận`, { tien: [0, GIA_LE, 0, 0], co: [false, false, false, false], cau: CAU_CHUA_THU_DU, phieuCon: null });
    // Ca phân biệt: «Tôi thu» đúng 997.500 ₫ (đủ giá đại lý nếu đơn có Phiếu) ⇒ ở đơn này vé VẪN khoá.
    ok(await thu(w, id, SALES, GIA_DAI_LY, "toi"), 201, "Bán hàng thu 997.500");
    await buoc(w, id, `${ten}: «Tôi thu» 997.500`, { tien: [GIA_DAI_LY, GIA_LE, 0, 0], co: [false, false, false, false], cau: CAU_CHUA_THU_DU, phieuCon: null });
    ok(await thu(w, id, SALES, 52_500, "toi"), 201, "thu nốt");
    await buoc(w, id, `${ten}: «Tôi thu» đủ`, { tien: [GIA_LE, GIA_LE, 0, 0], co: [true, false, false, false], cau: null, phieuCon: null });
  }
});

test("giữ nguyên — đơn Trả sau của đối tác: mở trước khi trả; hết ân hạn còn nợ thì khoá với câu của Trả sau; trả đủ thì mở — bốn số bán lẻ của cửa vé không đổi", async () => {
  const w = await dung();
  ok(await capHanMuc(w, BEN, 5_000_000), 201, "cấp hạn mức");
  const id = await donA(w, { paymentTerm: "CREDIT" });
  await buoc(w, id, "vừa xác nhận, chưa trả đồng nào", { tien: [0, GIA_LE, 0, 0], no: GIA_DAI_LY, co: [true, false, false, false], cau: null, phieuCon: GIA_DAI_LY });
  datQuaHan(w.sqlite, id);
  await buoc(w, id, "hết ân hạn còn nợ", { tien: [0, GIA_LE, 0, 0], no: GIA_DAI_LY, co: [false, false, false, true], cau: "Đơn trả sau đã quá hạn còn nợ nên vé chưa mở chưa xem hoặc gửi được. Hãy thu đủ tiền, hoặc nhờ Kế toán xử lý.", phieuCon: GIA_DAI_LY });
  assert.equal(await cauKhoa(w, id, DT), "Đơn trả sau đã quá hạn nên chưa mở được thêm vé. Bạn thanh toán phần còn nợ cho công ty để mở lại.");
  ok(await thu(w, id, KT, GIA_DAI_LY, "cong_ty"), 201, "Kế toán ghi Công ty thu đủ giá đại lý");
  await buoc(w, id, "đối tác trả đủ", { tien: [GIA_DAI_LY, GIA_LE, 0, 0], no: 0, co: [true, false, false, false], cau: null, phieuCon: 0 });
});
