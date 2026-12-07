// ADR-0243 Đ3 (bản 1, Task 3): luật hiển thị khối «Hoa hồng của bạn (dự kiến)» trên màn Tạo đơn của Đối tác. Sáu ca đầu chép nguyên văn đề bài Task 3;
// các ca sau: phí 0 đồng là số thật (không phải «chưa biết»), thiếu mức đứng trước phí chưa tính được, và luật R6 của điều phối (`khoiCoDongPhi`).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { TinhThuHoaHongResponse } from "./contracts.ts";
import { CAU_CHUA_TINH_DUOC, CAU_DU_KIEN_TINH_THU, boChonMoiNhat, khoiCoDongPhi, khoiTinhThu, type KhoiTinhThu } from "./tinh-thu-hien-thi.ts";

const res = (them: Partial<TinhThuHoaHongResponse>): TinhThuHoaHongResponse => ({ doiTac: { duKien: true, choCongTyCaiMuc: false, dong: [], tong: { thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 } }, phiDon: null, phiChuaTinhDuoc: false, traCongTy: 900_000, ...them });
const nhan = (k: KhoiTinhThu) => (k.kieu === "co" ? k.dong.map((d) => `${d.nhan}=${d.giaTri}`) : k.kieu);
test("khoiTinhThu: không phí ⇒ ba dòng", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({}) }, String)), ["Thành tiền=1000000", "Hoa hồng=100000", "Bạn trả Công ty=900000"]));
test("khoiTinhThu: có phí ⇒ bốn dòng", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({ phiDon: 50_000, traCongTy: 950_000 }) }, String)), ["Thành tiền=1000000", "Hoa hồng=100000", "Phí đưa đón=50000", "Bạn trả Công ty=950000"]));
test("khoiTinhThu: phí chưa tính được ⇒ câu, không số 0", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({ phiChuaTinhDuoc: true, traCongTy: null }) }, String)).slice(2), ["Phí đưa đón=Chưa tính được, sẽ tính khi gửi.", "Bạn trả Công ty=Chưa tính được, sẽ tính khi gửi."]));
test("khoiTinhThu: thiếu mức ⇒ «Chờ Công ty cài mức» ở cả hai dòng", () => { const k = khoiTinhThu({ ok: true, res: res({ doiTac: { duKien: true, choCongTyCaiMuc: true, dong: [], tong: { thanhTien: 1_000_000, hoaHong: null, giaDaiLy: null } }, traCongTy: null }) }, String); assert.deepEqual(nhan(k), ["Thành tiền=1000000", "Hoa hồng=Chờ Công ty cài mức", "Bạn trả Công ty=Chờ Công ty cài mức"]); });
test("khoiTinhThu: 404 ⇒ ẩn; 409, 400, mất mạng ⇒ câu chưa tính được", () => { assert.equal(khoiTinhThu({ ok: false, status: 404 }, String).kieu, "an"); for (const s of [400, 409, 500, null]) assert.deepEqual(khoiTinhThu({ ok: false, status: s }, String), { kieu: "loi", cau: "Chưa tính được, sẽ tính khi gửi." }); });
test("boChonMoiNhat: phản hồi của lần gọi cũ về muộn bị bỏ", () => { const b = boChonMoiNhat(); const a = b.batDau(); const c = b.batDau(); assert.equal(b.conMoi(a), false); assert.equal(b.conMoi(c), true); });

test("khoiTinhThu: có số thì kèm câu «Dự kiến…»; phiên hết hạn (401, trang được giữ) cũng là câu chưa tính được", () => {
  const k = khoiTinhThu({ ok: true, res: res({}) }, String);
  assert.equal(k.kieu === "co" ? k.ghiChu : null, CAU_DU_KIEN_TINH_THU);
  assert.deepEqual(khoiTinhThu({ ok: false, status: 401 }, String), { kieu: "loi", cau: CAU_CHUA_TINH_DUOC });
});

test("khoiTinhThu: phí đang áp mà ra 0 đồng (chương trình miễn phí) là số thật ⇒ hiện 0, không phải câu «chưa tính được»", () => {
  assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({ phiDon: 0 }) }, String)), ["Thành tiền=1000000", "Hoa hồng=100000", "Phí đưa đón=0", "Bạn trả Công ty=900000"]);
});

test("khoiTinhThu: vừa thiếu mức vừa phí chưa tính được ⇒ «Bạn trả Công ty» nói thiếu mức (đứng trước), dòng phí nói chưa tính được", () => {
  const k = khoiTinhThu({ ok: true, res: res({ doiTac: { duKien: true, choCongTyCaiMuc: true, dong: [], tong: { thanhTien: 1_000_000, hoaHong: null, giaDaiLy: null } }, phiChuaTinhDuoc: true, traCongTy: null }) }, String);
  assert.deepEqual(nhan(k), ["Thành tiền=1000000", "Hoa hồng=Chờ Công ty cài mức", "Phí đưa đón=Chưa tính được, sẽ tính khi gửi.", "Bạn trả Công ty=Chờ Công ty cài mức"]);
});

test("boChonMoiNhat: lần gọi mới nhất vẫn «mới» tới khi có lần gọi sau nó", () => {
  const b = boChonMoiNhat();
  const a = b.batDau();
  assert.equal(b.conMoi(a), true);
  assert.equal(b.conMoi(a), true, "hỏi lại không làm cũ đi");
  b.batDau();
  assert.equal(b.conMoi(a), false);
});

test("khoiCoDongPhi (R6 của điều phối): chỉ đúng khi khối đang có dòng «Phí đưa đón» — số tiền hoặc câu chưa tính được", () => {
  assert.equal(khoiCoDongPhi(khoiTinhThu({ ok: true, res: res({ phiDon: 50_000, traCongTy: 950_000 }) }, String)), true);
  assert.equal(khoiCoDongPhi(khoiTinhThu({ ok: true, res: res({ phiChuaTinhDuoc: true, traCongTy: null }) }, String)), true);
  assert.equal(khoiCoDongPhi(khoiTinhThu({ ok: true, res: res({ phiDon: 0 }) }, String)), true);
  assert.equal(khoiCoDongPhi(khoiTinhThu({ ok: true, res: res({}) }, String)), false, "đơn không có dòng phí hôm nay");
  assert.equal(khoiCoDongPhi({ kieu: "an" }), false, "khối ẩn");
  assert.equal(khoiCoDongPhi({ kieu: "loi", cau: CAU_CHUA_TINH_DUOC }), false, "khối báo lỗi");
});
