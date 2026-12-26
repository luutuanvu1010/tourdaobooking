// Chữ của mục «Công nợ với Tour Đảo» (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md mục 2, 3). Số do máy chủ tính; bài chỉ khoá chữ, thứ tự và chiều tiền.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { CongNoCuaToiDonDto } from "./contracts.ts";
import { cauDonNo } from "./han-muc-tra-sau-hien-thi.ts";
import { CAU_KHONG_CON_NO, CHU_CHI_DON_BAN_LAP, TEN_MUC_CONG_NO, dongDon, dongTongNhom, duongMoPhieu, mucTrong, nhanMoPhieu } from "./cong-no-cua-toi-hien-thi.ts";

const tien = (n: number): string => `${n.toLocaleString("vi-VN")} ₫`;
const HOM_NAY = "2026-12-26";
const don = (them: Partial<CongNoCuaToiDonDto> = {}): CongNoCuaToiDonDto => ({ orderId: "o1", maDon: "TD-1", ngayDi: "2026-12-28", traSau: false, hanTra: null, quaHan: false, conLai: 997_500, choXacNhan: 0, ...them });
const tong = (them = {}) => dongTongNhom({ phaiTra: 1_447_500, quaHan: 0, choXacNhan: 0, canTraLai: 0, ...them }, tien);

test("chữ chủ đã duyệt", () => {
  assert.deepEqual([TEN_MUC_CONG_NO, CAU_KHONG_CON_NO, CHU_CHI_DON_BAN_LAP], ["Công nợ với Tour Đảo", "Bạn không còn khoản nào phải trả Tour Đảo.", "chỉ gồm đơn bạn lập"]);
});

test("dòng tổng (ví dụ 1–4): dòng phụ chỉ hiện khi khác 0; phần cần trả lại đứng riêng, không trừ; hết nợ mà còn phần cần trả lại thì phần đó là dòng chính", () => {
  assert.deepEqual(tong(), { chinh: { nhan: "Bạn còn phải trả Tour Đảo", so: "1.447.500 ₫" }, phu: [] });
  assert.deepEqual(tong({ quaHan: 450_000, choXacNhan: 997_500 }).phu.map((x) => x.cau), ["trong đó quá hạn 450.000 ₫", "trong đó 997.500 ₫ chờ Kế toán xác nhận"]);
  assert.deepEqual(tong({ phaiTra: 300_000, canTraLai: 50_000 }), { chinh: { nhan: "Bạn còn phải trả Tour Đảo", so: "300.000 ₫" }, phu: [{ khoa: "can-tra-lai", cau: "Tour Đảo cần trả lại bạn 50.000 ₫" }] });
  assert.deepEqual(tong({ phaiTra: 0, canTraLai: 50_000 }), { chinh: { nhan: "Tour Đảo cần trả lại bạn", so: "50.000 ₫" }, phu: [] });
  assert.deepEqual(tong({ phaiTra: 0 }), { chinh: null, phu: [] }, "nhóm trống đứng cạnh nhóm khác còn đơn: màn ghi câu «không còn khoản nào», không có số 0 to");
});

test("một đơn: ngày đi, hạn trả của đơn Trả sau (giờ Việt Nam), khoản chờ, chiều ngược; đơn Trả sau chưa có hạn dùng câu của ADR-0278", () => {
  assert.deepEqual(dongDon(don(), HOM_NAY, tien), { so: "997.500 ₫", phu: ["Đi 28/12"] });
  assert.deepEqual(dongDon(don({ traSau: true, hanTra: "2026-12-30T03:00:00.000Z", conLai: 450_000 }), HOM_NAY, tien), { so: "450.000 ₫", phu: ["Đi 28/12 · hạn trả 10:00 30/12/2026"] });
  assert.deepEqual(dongDon(don({ ngayDi: "2027-01-02", traSau: true }), HOM_NAY, tien).phu, ["Đi 02/01/2027 · Hạn trả: tính khi đủ vé"]);
  // Cùng chữ với danh sách cũ (`cauDonNo`): đơn đang ân hạn và đơn «chờ vé».
  const anHan = { hanTra: "2026-12-25T03:00:00.000Z", hetAnHan: "2026-12-26T15:00:00.000Z" };
  assert.deepEqual(dongDon(don({ traSau: true, hanTra: anHan.hanTra, anHan: { hetLuc: anHan.hetAnHan } }), HOM_NAY, tien).phu, ["Đi 28/12 · hạn trả 10:00 25/12/2026", "Quá hạn, đang trong ân hạn tới 22:00 26/12/2026"]);
  assert.ok(cauDonNo({ ...anHan, no: 1, trangThai: "an_han" }).endsWith(" · Quá hạn, đang trong ân hạn tới 22:00 26/12/2026"));
  assert.ok(cauDonNo({ hanTra: null, hetAnHan: null, no: 1, trangThai: "trong_han" }).endsWith(" · Hạn trả: tính khi đủ vé"));
  assert.deepEqual(dongDon(don({ choXacNhan: 997_500 }), HOM_NAY, tien).phu, ["Đi 28/12", "Đang chờ Kế toán xác nhận 997.500 ₫"]);
  assert.deepEqual(dongDon(don({ conLai: -50_000, traSau: true, hanTra: "2026-12-30T03:00:00.000Z" }), HOM_NAY, tien), { so: "50.000 ₫", phu: ["Tour Đảo cần trả lại bạn", "Đi 28/12"] }, "không dấu âm, không hạn trả");
  assert.deepEqual(dongDon(don({ nguoiDoiTacGiu: 500_000 }), HOM_NAY, tien).phu[1], "Người của đối tác đang giữ 500.000 ₫ tiền khách, chưa nộp về Công ty");
  assert.deepEqual(dongDon(don({ ngayDi: null }), HOM_NAY, tien).phu, []);
});

test("lối mở Phiếu: đúng hai tên của ADR-0289 và lối đang có của trang đơn; mục trống khi mọi nhóm đều không có đơn", () => {
  assert.deepEqual([nhanMoPhieu(1), nhanMoPhieu(-1), nhanMoPhieu(0)], ["Quét QR thanh toán", "Xem phiếu công nợ", "Xem phiếu công nợ"]);
  assert.equal(duongMoPhieu("a b"), "/order?phieu=1&id=a%20b");
  assert.deepEqual([mucTrong([]), mucTrong([{ don: [] }, { don: [] }]), mucTrong([{ don: [] }, { don: [don()] }])], [true, true, false]);
});

test("không chữ hạn mức nào lọt vào mục (ADR-0198 Đ1)", () => {
  const moi = JSON.stringify([tong({ quaHan: 1, choXacNhan: 1, canTraLai: 1 }), dongDon(don({ traSau: true, choXacNhan: 1, nguoiDoiTacGiu: 1 }), HOM_NAY, tien), CAU_KHONG_CON_NO]);
  assert.doesNotMatch(moi, /hạn mức/i);
});
