// Ô «Nhờ Tour Đảo thu hộ lúc check-in» của form lập đơn (ADR-0284 Đ4 mục 1; lời chủ 25/12/2026): quyết định giữ, điền, xoá số là hàm thuần; phần hỏi máy chủ không gửi số tính theo dịch vụ cũ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chuaThay, doiHinhThuc, guiThuHo, moThuHo, napSo, nhanTinh, oHien, suaTay, taoLichHoi, thayO, type ThuHo } from "./thu-ho-form.ts";

const MOI = { soLuongA: true, dienSan: 550_000 };
/** Nháp nạp lại, đang chọn «Trả lúc check-in», máy chủ vừa trả số điền sẵn. */
const moLai = (so: number): ThuHo => nhanTinh(doiHinhThuc(napSo(moThuHo(), { so, laLuatMoi: true, daQuyet: true }), true), MOI);

test("form mới: chọn «Trả lúc check-in» thì điền sẵn; đổi dịch vụ thì điền theo số mới; sửa tay (kể cả về 0) thì giữ", () => {
  let s = nhanTinh(doiHinhThuc(moThuHo(), true), MOI);
  assert.deepEqual([oHien(s), s.so, chuaThay(s), guiThuHo(s)], [true, 550_000, true, {}], "máy vừa điền, chưa ai thấy");
  assert.deepEqual(guiThuHo(thayO(s)), { nhoThuHo: 550_000, daXemThuHo: true });
  s = nhanTinh(s, { soLuongA: true, dienSan: 1_050_000 });
  assert.equal(s.so, 1_050_000);
  for (const so of [400_000, 0]) assert.deepEqual(guiThuHo(nhanTinh(suaTay(s, so), MOI)), { nhoThuHo: so, daXemThuHo: true });
});

test("mở lại nháp: số đã lưu được giữ, KỂ CẢ 0; chỉ bỏ chọn rồi chọn lại mới điền sẵn lại", () => {
  for (const so of [400_000, 0]) assert.equal(moLai(so).so, so, `đã lưu ${so}`);
  const lai = nhanTinh(doiHinhThuc(doiHinhThuc(moLai(0), false), true), MOI);
  assert.equal(lai.so, 550_000);
});

test("nháp nạp lúc lựa chọn chưa hỏi xong (chưa chọn, rồi mới chọn): số đã lưu không bị xoá, không báo", () => {
  let s = napSo(moThuHo(), { so: 0, laLuatMoi: true, daQuyet: true });
  s = doiHinhThuc(s, false);
  s = nhanTinh(doiHinhThuc(s, true), MOI);
  assert.deepEqual([s.so, s.baoVeKhong], [0, false]);
});

test("nháp chưa ai xem số (soạn trước ngày bắt đầu, hoặc lưu lúc không chọn «Trả lúc check-in») rồi mở lại: điền sẵn, và lần lưu sau gửi dấu đã xem", () => {
  const s = nhanTinh(doiHinhThuc(napSo(moThuHo(), { so: 0, laLuatMoi: true, daQuyet: false }), true), MOI);
  assert.deepEqual([s.so, chuaThay(s), guiThuHo(s)], [550_000, true, {}], "chưa thấy ô thì không gửi số, không gửi dấu");
  assert.deepEqual(guiThuHo(thayO(s)), { nhoThuHo: 550_000, daXemThuHo: true });
});

test("«đã xem» là đã THẤY đúng số đang ở ô: máy điền số khác thì phải thấy lại; số không đổi, số tự gõ, số đã xem lúc lưu trước thì không", () => {
  const thay = thayO(nhanTinh(doiHinhThuc(moThuHo(), true), MOI));
  assert.equal(chuaThay(nhanTinh(thay, MOI)), false, "hỏi lại ra cùng số");
  const doi = nhanTinh(thay, { soLuongA: true, dienSan: 1_050_000 });
  assert.deepEqual([doi.so, chuaThay(doi), guiThuHo(doi)], [1_050_000, true, {}]);
  assert.equal(chuaThay(suaTay(doi, 0)), false);
  assert.equal(chuaThay(moLai(0)), false, "nháp đã xem");
  assert.equal(chuaThay(nhanTinh(doiHinhThuc(doiHinhThuc(thay, false), true), MOI)), true, "bỏ chọn rồi chọn lại là số điền mới");
  assert.equal(chuaThay(nhanTinh(doiHinhThuc(napSo(moThuHo(), { so: 400_000, laLuatMoi: true, daQuyet: false }), true), MOI)), true, "bản đang gõ dở, số chưa ai thấy");
  assert.equal(thayO(moThuHo()).daThay, false, "ô không hiện thì không có gì để thấy");
});

test("bỏ chọn: số về 0, gửi 0, báo một dòng khi số đang lớn hơn 0; số đang 0 thì không báo; chọn lại thì câu báo mất", () => {
  const bo = doiHinhThuc(moLai(400_000), false);
  assert.deepEqual([oHien(bo), bo.so, bo.baoVeKhong, guiThuHo(bo)], [false, 0, true, { nhoThuHo: 0 }]);
  assert.equal(doiHinhThuc(moLai(0), false).baoVeKhong, false);
  assert.equal(doiHinhThuc(bo, true).baoVeKhong, false);
  assert.equal(doiHinhThuc(bo, false).baoVeKhong, true, "gọi lại khi không đổi gì: câu báo còn");
});

test("đơn không theo cách ghi sổ mới: không ô, gửi 0; chưa biết mà đang chọn check-in: không gửi khoá", () => {
  const cu = nhanTinh(doiHinhThuc(moThuHo(), true), { soLuongA: false, dienSan: 0 });
  assert.deepEqual([oHien(cu), guiThuHo(cu)], [false, { nhoThuHo: 0 }]);
  assert.deepEqual(guiThuHo(doiHinhThuc(moThuHo(), true)), {});
});

test("lịch hỏi: bấm Lưu lúc lần hỏi ĐANG BAY thì chờ nó xong rồi mới gửi", async () => {
  let so = 550_000; // số theo dịch vụ cũ
  let tra!: (v: number) => void;
  const l = taoLichHoi({ tre: 0, hoi: () => new Promise<number>((r) => { tra = r; }), nhan: (v) => { so = v; } });
  l.hen();
  await new Promise((r) => setTimeout(r, 5)); // hẹn đã chạy: lần hỏi đang bay
  let xong = false;
  const cho = l.chot().then(() => { xong = true; });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(xong, false, "chưa có trả lời thì chưa được gửi");
  tra(1_050_000);
  await cho;
  assert.equal(so, 1_050_000);
});

test("lịch hỏi: còn hẹn chưa chạy thì hỏi ngay; trả lời cũ về muộn bị bỏ; lần hỏi hỏng không làm kẹt; không có gì chờ thì xong ngay", async () => {
  const nhan: number[] = [];
  const goi: ((v: number | null) => void)[] = [];
  const l = taoLichHoi<number>({ tre: 10_000, hoi: () => new Promise((r) => { goi.push(r); }), nhan: (v) => { nhan.push(v); } });
  await l.chot();
  l.hen();
  const c1 = l.chot();
  l.hen();
  const c2 = l.chot();
  assert.equal(goi.length, 2);
  goi[1]!(2);
  goi[0]!(1);
  await Promise.all([c1, c2]);
  assert.deepEqual(nhan, [2]);
  const hong = taoLichHoi<number>({ tre: 10_000, hoi: () => Promise.reject(new Error("mất mạng")), nhan: () => assert.fail() });
  hong.hen();
  await hong.chot();
  l.hen(); l.huy(); await l.chot();
  assert.equal(goi.length, 2, "đã huỷ hẹn thì không hỏi");
});
