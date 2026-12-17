// Luật thuần của lệnh «Duyệt trả sau» (ADR-0273): hai mức trần, thứ tự từ chối, hạn trả theo hạn mức hay theo chính sách, kiểm chính sách và lý do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kiemChinhSachDuyet, kiemLyDoDuyet, quyetDuyetTraSau, quyetTangTheoDuyet, type ChinhSachDuyet } from "./duyet-tra-sau.ts";

const CS: ChinhSachDuyet = { bat: true, tranDon: 5_000_000, tranDoiTac: 10_000_000, gioTra: 72, gioAnHan: 24, hieuLucTu: "2026-12-17T00:00:00.000Z" };
const NEN = { benDatCuaNguoiDuyet: false, chinhSach: CS, laDoiTacKhongLe: true, choHauKiem: false, coDonQuaHan: false, noCuaDon: 900_000, noTheoDuyet: 0, hanMuc: null };

test("duyệt: đạt thì trả số nợ, hai trần đã áp và số giờ của chính sách", () => {
  assert.deepEqual(quyetDuyetTraSau(NEN), { ok: true, no: 900_000, tranDon: 5_000_000, tranDoiTac: 10_000_000, gioTra: 72, gioAnHan: 24 });
});

test("duyệt: bên đặt có hạn mức đang hiệu lực thì hạn trả theo hạn mức, không theo chính sách (ADR-0273 Đ2 mục 4)", () => {
  const kq = quyetDuyetTraSau({ ...NEN, hanMuc: { gioTra: 48, gioAnHan: 12 } });
  assert.ok(kq.ok);
  assert.deepEqual([kq.gioTra, kq.gioAnHan], [48, 12]);
});

test("duyệt: chưa có chính sách hoặc đang tắt thì không ai duyệt được", () => {
  for (const chinhSach of [null, { ...CS, bat: false }]) {
    const kq = quyetDuyetTraSau({ ...NEN, chinhSach });
    assert.equal(kq.ok, false);
    assert.equal(!kq.ok && kq.ma, "duyet_tra_sau_tat");
  }
});

test("duyệt: trần mỗi đơn — đúng bằng trần thì qua, hơn một đồng thì không", () => {
  assert.equal(quyetDuyetTraSau({ ...NEN, noCuaDon: 5_000_000 }).ok, true);
  const kq = quyetDuyetTraSau({ ...NEN, noCuaDon: 5_000_001 });
  assert.equal(!kq.ok && kq.ma, "vuot_tran_don");
  assert.match(!kq.ok ? kq.cau : "", /5\.000\.001 ₫.*5\.000\.000 ₫/);
});

test("duyệt: trần mỗi đối tác tính cả đơn đang duyệt; nợ được trả bớt thì chỗ trống trở lại", () => {
  const kq = quyetDuyetTraSau({ ...NEN, noTheoDuyet: 9_500_000 });
  assert.equal(!kq.ok && kq.ma, "vuot_tran_doi_tac");
  assert.equal(quyetDuyetTraSau({ ...NEN, noTheoDuyet: 9_100_000 }).ok, true); // 9.100.000 + 900.000 = đúng trần
  assert.equal(quyetDuyetTraSau({ ...NEN, noTheoDuyet: 9_100_001 }).ok, false);
});

test("duyệt: mỗi ca từ chối một mã riêng, theo thứ tự công tắc → loại bên đặt → hậu kiểm → quá hạn → đã thu đủ → trần", () => {
  const ma = (them: Partial<typeof NEN>) => { const kq = quyetDuyetTraSau({ ...NEN, ...them }); return kq.ok ? "ok" : kq.ma; };
  assert.equal(ma({ laDoiTacKhongLe: false }), "ben_dat_khong_phai_doi_tac");
  assert.equal(ma({ choHauKiem: true }), "cho_hau_kiem");
  assert.equal(ma({ coDonQuaHan: true }), "co_don_qua_han");
  assert.equal(ma({ noCuaDon: 0 }), "don_da_thu_du");
  assert.equal(ma({ noCuaDon: -5 }), "don_da_thu_du");
  // Thứ tự: nhiều điều cùng sai thì báo điều đứng trước.
  assert.equal(ma({ chinhSach: null, laDoiTacKhongLe: false, choHauKiem: true }), "duyet_tra_sau_tat");
  assert.equal(ma({ laDoiTacKhongLe: false, choHauKiem: true, coDonQuaHan: true }), "ben_dat_khong_phai_doi_tac");
  assert.equal(ma({ choHauKiem: true, coDonQuaHan: true, noCuaDon: 0 }), "cho_hau_kiem");
  assert.equal(ma({ coDonQuaHan: true, noCuaDon: 99_000_000 }), "co_don_qua_han");
  // Thiếu cờ hậu kiểm (lời gọi không kiểu) ⇒ coi như đang chờ — phía an toàn về tiền.
  assert.equal(ma({ choHauKiem: undefined as unknown as boolean }), "cho_hau_kiem");
  // Không ai tự cho mình nợ: bên đặt là chính người duyệt (hoặc tổ chức của họ) đứng TRƯỚC mọi điều khác, kể cả công tắc; thiếu cờ ⇒ coi như đúng.
  assert.equal(ma({ benDatCuaNguoiDuyet: true }), "ben_dat_cua_nguoi_duyet");
  assert.equal(ma({ benDatCuaNguoiDuyet: true, chinhSach: null }), "ben_dat_cua_nguoi_duyet");
  assert.equal(ma({ benDatCuaNguoiDuyet: undefined as unknown as boolean }), "ben_dat_cua_nguoi_duyet");
});

test("sửa tăng ở đơn theo duyệt: phần tăng phải còn trong hai trần hiện hành; công tắc tắt thì không tăng được", () => {
  const nen = { chinhSach: CS, choHauKiem: false, coDonQuaHan: false, noCuaDon: 900_000, noTheoDuyet: 900_000, phanTang: 500_000 };
  assert.deepEqual(quyetTangTheoDuyet(nen), { ok: true });
  assert.equal(quyetTangTheoDuyet({ ...nen, phanTang: 4_100_000 }).ok, true); // 900.000 + 4.100.000 = đúng trần mỗi đơn
  const don = quyetTangTheoDuyet({ ...nen, phanTang: 4_100_001 });
  assert.equal(!don.ok && don.ma, "vuot_tran_don");
  const ben = quyetTangTheoDuyet({ ...nen, noTheoDuyet: 9_800_000 });
  assert.equal(!ben.ok && ben.ma, "vuot_tran_doi_tac");
  const tat = quyetTangTheoDuyet({ ...nen, chinhSach: { ...CS, bat: false } });
  assert.equal(!tat.ok && tat.ma, "duyet_tra_sau_tat");
  assert.equal((() => { const k = quyetTangTheoDuyet({ ...nen, coDonQuaHan: true }); return !k.ok && k.ma; })(), "co_don_qua_han");
  assert.equal((() => { const k = quyetTangTheoDuyet({ ...nen, choHauKiem: true }); return !k.ok && k.ma; })(), "cho_hau_kiem");
});

test("chính sách: số hợp lệ thì nhận; trần mỗi đơn lớn hơn trần mỗi đối tác, số không nguyên, quá 10 tỷ, giờ ngoài khoảng thì từ chối", () => {
  const hop = { bat: true, tranDon: 5_000_000, tranDoiTac: 10_000_000, gioTra: 72, gioAnHan: 24 };
  assert.deepEqual(kiemChinhSachDuyet(hop), { ok: true, v: hop });
  assert.equal(kiemChinhSachDuyet({ ...hop, tranDon: 10_000_000 }).ok, true);
  for (const sai of [
    { ...hop, tranDon: 10_000_001 }, { ...hop, tranDon: 0 }, { ...hop, tranDon: 1.5 }, { ...hop, tranDon: "5000000" }, { ...hop, tranDoiTac: 10_000_000_001 },
    { ...hop, gioTra: 0 }, { ...hop, gioTra: 8761 }, { ...hop, gioAnHan: -1 }, { ...hop, bat: "co" }, null, "x", {},
  ]) assert.equal(kiemChinhSachDuyet(sai).ok, false, JSON.stringify(sai));
  const kq = kiemChinhSachDuyet({ ...hop, tranDon: 10_000_001 });
  assert.match(!kq.ok ? kq.cau : "", /không được lớn hơn/);
});

test("lý do duyệt: bắt buộc, cắt khoảng trắng, tối đa 500 chữ", () => {
  assert.deepEqual(kiemLyDoDuyet("  đối tác quen  "), { ok: true, lyDo: "đối tác quen" });
  for (const sai of [undefined, null, "", "   ", 5, "x".repeat(501)]) assert.equal(kiemLyDoDuyet(sai).ok, false);
  // Lý do được chép vào nhật ký chỉ-thêm: không số điện thoại (kể cả viết tách), không email, không mã vé.
  for (const sai of ["khách gọi 0905123456 xin nợ", "gọi 0905 123 456", "gọi 0905.123.456", "gửi biên lai về ke.toan@daily.vn"]) {
    const kq = kiemLyDoDuyet(sai);
    assert.equal(kq.ok, false, sai);
    assert.match(!kq.ok ? kq.cau : "", /không được chứa số điện thoại, email/);
  }
  // Số tiền và ngày viết bình thường thì vẫn nhận.
  assert.equal(kiemLyDoDuyet("hẹn chuyển 2.700.000 đ trước thứ Hai").ok, true);
});
