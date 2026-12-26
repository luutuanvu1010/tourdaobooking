// ADR-0243 Đ3 (bản 1, Task 3): luật hiển thị khối «Bạn trả Công ty (dự kiến)» (tên cũ «Hoa hồng của bạn (dự kiến)») trên màn Tạo đơn của Đối tác. Sáu ca đầu chép nguyên văn đề bài Task 3;
// các ca sau: phí 0 đồng là số thật (không phải «chưa biết»), thiếu mức đứng trước phí chưa tính được, và luật R6 của điều phối (`khoiCoDongPhi`).
// ADR-0295 E1 (chủ dự án 26/12/2026: «ở giao diện của vai đối tác, không hiện phần hoa hồng»): khối không còn dòng «Thành tiền» và «Hoa hồng»; chỉ «Bạn trả Công ty»,
// và khi đơn có phí đưa đón (hoặc phí chưa tính được) thì «Tổng giá đại lý» và «Phí đưa đón» đứng trước. Mọi ca dưới khẳng định ĐỦ danh sách dòng, đúng thứ tự, đúng giá trị.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { TinhThuHoaHongResponse } from "./contracts.ts";
import { CAU_CHUA_TINH_DUOC, CAU_DU_KIEN_TINH_THU, NHAN_TRA_CONG_TY, TIEU_DE_TINH_THU, boChonMoiNhat, khoiCoDongPhi, khoiTinhThu, khongGoiTinhThu, type KhoiTinhThu } from "./tinh-thu-hien-thi.ts";

const res = (them: Partial<TinhThuHoaHongResponse>): TinhThuHoaHongResponse => ({ doiTac: { duKien: true, choCongTyCaiMuc: false, dong: [], tong: { thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 } }, phiDon: null, phiChuaTinhDuoc: false, traCongTy: 900_000, ...them });
// ADR-0295 E1 (chủ dự án 26/12/2026): `nhan` vừa trả danh sách dòng vừa chặn mọi dòng (nhãn, giá trị), câu ghi chú mang chữ «hoa hồng» và dòng «Thành tiền» (giá bán).
const khongHoaHong = (k: KhoiTinhThu): void => {
  if (k.kieu !== "co") return;
  for (const chu of [...k.dong.flatMap((d) => [d.nhan, d.giaTri]), k.ghiChu]) assert.doesNotMatch(chu, /hoa hồng|thành tiền/i, `khối tính thử của Đối tác không được có chữ này: «${chu}»`);
};
const nhan = (k: KhoiTinhThu) => { khongHoaHong(k); return k.kieu === "co" ? k.dong.map((d) => `${d.nhan}=${d.giaTri}`) : k.kieu; };
const THIEU_MUC = { duKien: true, choCongTyCaiMuc: true, dong: [], tong: { thanhTien: 1_000_000, hoaHong: null, giaDaiLy: null } };
test("khoiTinhThu: tên khối là «Bạn trả Công ty (dự kiến)», không chữ «hoa hồng» (ADR-0295 E1, chủ dự án 26/12/2026)", () => { assert.equal(TIEU_DE_TINH_THU, "Bạn trả Công ty (dự kiến)"); assert.equal(TIEU_DE_TINH_THU, `${NHAN_TRA_CONG_TY} (dự kiến)`, "tên khối phải đi cùng nhãn dòng «Bạn trả Công ty»"); });
test("khoiTinhThu: không phí ⇒ một dòng «Bạn trả Công ty» (ADR-0295 E1, chủ dự án 26/12/2026)", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({}) }, String)), ["Bạn trả Công ty=900000"]));
test("khoiTinhThu: có phí ⇒ ba dòng: «Tổng giá đại lý», «Phí đưa đón», «Bạn trả Công ty» (ADR-0295 E1, chủ dự án 26/12/2026)", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({ phiDon: 50_000, traCongTy: 950_000 }) }, String)), ["Tổng giá đại lý=900000", "Phí đưa đón=50000", "Bạn trả Công ty=950000"]));
test("khoiTinhThu: phí chưa tính được ⇒ câu, không số 0", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({ phiChuaTinhDuoc: true, traCongTy: null }) }, String)), ["Tổng giá đại lý=900000", "Phí đưa đón=Chưa tính được, sẽ tính khi gửi.", "Bạn trả Công ty=Chưa tính được, sẽ tính khi gửi."])); // ADR-0295 E1 (chủ dự án 26/12/2026): khẳng định đủ ba dòng, không còn cắt hai dòng đầu
// ADR-0295 E1 (chủ dự án 26/12/2026): không còn dòng «Hoa hồng» nên câu «Chờ Công ty cài mức» nằm ở dòng duy nhất «Bạn trả Công ty»; không lộ giá bán 1.000.000.
test("khoiTinhThu: thiếu mức, không phí ⇒ một dòng «Bạn trả Công ty» nói «Chờ Công ty cài mức»", () => { const k = khoiTinhThu({ ok: true, res: res({ doiTac: THIEU_MUC, traCongTy: null }) }, String); assert.deepEqual(nhan(k), ["Bạn trả Công ty=Chờ Công ty cài mức"]); });
test("khoiTinhThu: thiếu mức, có phí ⇒ «Chờ Công ty cài mức» ở cả hai dòng «Tổng giá đại lý» và «Bạn trả Công ty»; phí vẫn là số", () => { const k = khoiTinhThu({ ok: true, res: res({ doiTac: THIEU_MUC, phiDon: 50_000, traCongTy: null }) }, String); assert.deepEqual(nhan(k), ["Tổng giá đại lý=Chờ Công ty cài mức", "Phí đưa đón=50000", "Bạn trả Công ty=Chờ Công ty cài mức"]); });
test("khoiTinhThu: 404 ⇒ ẩn; 409, 400, mất mạng ⇒ câu chưa tính được", () => { assert.equal(khoiTinhThu({ ok: false, status: 404 }, String).kieu, "an"); for (const s of [400, 409, 500, null]) assert.deepEqual(khoiTinhThu({ ok: false, status: s }, String), { kieu: "loi", cau: "Chưa tính được, sẽ tính khi gửi." }); });
test("boChonMoiNhat: phản hồi của lần gọi cũ về muộn bị bỏ", () => { const b = boChonMoiNhat(); const a = b.batDau(); const c = b.batDau(); assert.equal(b.conMoi(a), false); assert.equal(b.conMoi(c), true); });

test("khoiTinhThu: có số thì kèm câu «Dự kiến…»; lỗi 401 (phiên hết hạn) cũng là câu chưa tính được", () => {
  const k = khoiTinhThu({ ok: true, res: res({}) }, String);
  assert.equal(k.kieu === "co" ? k.ghiChu : null, CAU_DU_KIEN_TINH_THU);
  assert.deepEqual(khoiTinhThu({ ok: false, status: 401 }, String), { kieu: "loi", cau: CAU_CHUA_TINH_DUOC });
});

test("khoiTinhThu: phí đang áp mà ra 0 đồng (chương trình miễn phí) là số thật ⇒ hiện 0, không phải câu «chưa tính được»", () => {
  assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({ phiDon: 0 }) }, String)), ["Tổng giá đại lý=900000", "Phí đưa đón=0", "Bạn trả Công ty=900000"]); // ADR-0295 E1 (chủ dự án 26/12/2026)
});

test("khoiTinhThu: vừa thiếu mức vừa phí chưa tính được ⇒ «Bạn trả Công ty» nói thiếu mức (đứng trước), dòng phí nói chưa tính được", () => {
  const k = khoiTinhThu({ ok: true, res: res({ doiTac: THIEU_MUC, phiChuaTinhDuoc: true, traCongTy: null }) }, String);
  // ADR-0295 E1 (chủ dự án 26/12/2026): «Tổng giá đại lý» thay hai dòng «Thành tiền», «Hoa hồng»; thiếu mức thì nó cũng nói «Chờ Công ty cài mức».
  assert.deepEqual(nhan(k), ["Tổng giá đại lý=Chờ Công ty cài mức", "Phí đưa đón=Chưa tính được, sẽ tính khi gửi.", "Bạn trả Công ty=Chờ Công ty cài mức"]);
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

// ---- Vòng sửa 1, R13 của sổ điều phối; n2 của lượt soát Task 3 ----
// Máy chủ kiểm thân TRƯỚC rồi mới tới các lối 404 «không được xem»: form đang điền dở của thành viên (hay của tài khoản thiếu vai trò) nhận 400 / 409, tức câu «Chưa tính được…»,
// trái ADR-0243 Đ2 (c) «khối ẩn lặng lẽ». Màn biết trước các điều này nên không gọi. Hàm nhận dữ liệu THÔ của màn (n2): số dịch vụ, chế độ ô «Tư cách», tư cách đang chọn,
// tài khoản, bên đặt máy chủ ép (`benDatCuaToi` của /api/auth/me); tự quyết «thành viên» và «thiếu vai trò» bằng đúng hai hàm màn dùng cho nút «Gửi đơn» và dải báo.
const DT = { id: "s1", permissions: ["PARTNER"] as const };
const CA_NHAN = { partyId: "pty-s1", ten: "Đại Lý Một" };
const TC_CA_NHAN = { partyId: "pty-s1", ten: "Cá nhân", laToChuc: false, loai: "CA_NHAN" as const };
const TC_QUAN_LY = { partyId: "org-1", ten: "Khách sạn Sunrise", laToChuc: true, loai: "MANAGER" as const };
const TC_THANH_VIEN = { partyId: "org-1", ten: "Khách sạn Sunrise", laToChuc: true, loai: "MEMBER" as const };
const goiDuoc = { soDichVu: 1, cheDoTC: "khong" as const, tuCachChon: null, staff: DT, benDatCuaToi: CA_NHAN };
test("khongGoiTinhThu: Đối tác cá nhân có dịch vụ ⇒ gọi; chưa có dịch vụ ⇒ không gọi", () => {
  assert.equal(khongGoiTinhThu(goiDuoc), false);
  assert.equal(khongGoiTinhThu({ ...goiDuoc, soDichVu: 0 }), true, "chưa có dịch vụ");
});
test("khongGoiTinhThu: màn đang đòi chọn tư cách mà chưa chọn ⇒ không gọi; đã chọn tư cách cá nhân ⇒ gọi", () => {
  assert.equal(khongGoiTinhThu({ ...goiDuoc, cheDoTC: "chon", tuCachChon: null }), true);
  assert.equal(khongGoiTinhThu({ ...goiDuoc, cheDoTC: "chon", tuCachChon: TC_CA_NHAN }), false);
});
test("khongGoiTinhThu: tư cách đang chọn là thành viên tổ chức ⇒ không gọi (khối ẩn, không câu «chưa tính được»)", () => {
  assert.equal(khongGoiTinhThu({ ...goiDuoc, cheDoTC: "chon", tuCachChon: TC_THANH_VIEN }), true);
  assert.equal(khongGoiTinhThu({ ...goiDuoc, cheDoTC: "chi-doc", tuCachChon: TC_THANH_VIEN, benDatCuaToi: null }), true, "chỉ làm thành viên một tổ chức");
});
test("khongGoiTinhThu: tài khoản Đối tác thiếu vai trò, không tư cách nào ⇒ không gọi (khối ẩn, không câu «chưa tính được»)", () => {
  assert.equal(khongGoiTinhThu({ ...goiDuoc, benDatCuaToi: null }), true);
  assert.equal(khongGoiTinhThu({ ...goiDuoc, benDatCuaToi: undefined }), true, "/me chưa trả trường");
  assert.equal(khongGoiTinhThu({ ...goiDuoc, staff: { id: "s2", permissions: ["SALES", "PARTNER"] as const }, benDatCuaToi: null }), true, "tài khoản lai kiểu cũ");
});
test("khongGoiTinhThu: tài khoản CHỈ quản lý tổ chức, không có vai riêng (chi-doc, tư cách MANAGER, bên đặt null) ⇒ GỌI — khối hiện", () => {
  assert.equal(khongGoiTinhThu({ ...goiDuoc, cheDoTC: "chi-doc", tuCachChon: TC_QUAN_LY, benDatCuaToi: null }), false);
  assert.equal(khongGoiTinhThu({ ...goiDuoc, cheDoTC: "chon", tuCachChon: TC_QUAN_LY }), false, "có vai riêng, đang chọn tư cách quản lý");
});

test("khoiTinhThu: dòng có giá trị là CÂU (chưa tính được, chờ cài mức) mang laCau — màn vẽ hàng thường để câu xuống dòng; dòng số tiền thì không", () => {
  // ADR-0295 E1 (chủ dự án 26/12/2026): danh sách dòng mới (không «Thành tiền», không «Hoa hồng»); vẫn khẳng định laCau của TỪNG dòng ở mọi ca.
  const cau = (k: KhoiTinhThu) => { khongHoaHong(k); return k.kieu === "co" ? k.dong.map((d) => `${d.nhan}:${d.laCau}`) : k.kieu; };
  assert.deepEqual(cau(khoiTinhThu({ ok: true, res: res({}) }, String)), ["Bạn trả Công ty:false"]);
  assert.deepEqual(cau(khoiTinhThu({ ok: true, res: res({ phiDon: 0 }) }, String)), ["Tổng giá đại lý:false", "Phí đưa đón:false", "Bạn trả Công ty:false"]);
  assert.deepEqual(cau(khoiTinhThu({ ok: true, res: res({ phiChuaTinhDuoc: true, traCongTy: null }) }, String)), ["Tổng giá đại lý:false", "Phí đưa đón:true", "Bạn trả Công ty:true"]);
  assert.deepEqual(cau(khoiTinhThu({ ok: true, res: res({ doiTac: THIEU_MUC, traCongTy: null }) }, String)), ["Bạn trả Công ty:true"]);
  assert.deepEqual(cau(khoiTinhThu({ ok: true, res: res({ doiTac: THIEU_MUC, phiDon: 50_000, traCongTy: null }) }, String)), ["Tổng giá đại lý:true", "Phí đưa đón:false", "Bạn trả Công ty:true"]);
  assert.deepEqual(cau(khoiTinhThu({ ok: true, res: res({ doiTac: THIEU_MUC, phiChuaTinhDuoc: true, traCongTy: null }) }, String)), ["Tổng giá đại lý:true", "Phí đưa đón:true", "Bạn trả Công ty:true"]);
});
