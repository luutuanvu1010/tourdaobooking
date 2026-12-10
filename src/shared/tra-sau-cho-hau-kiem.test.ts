// ADR-0257 Đ5.2, Đ5.3, Đ5.7 (Task 4 của kế hoạch 2026-12-10): luật thuần của cổng tiền theo dấu «chờ hậu kiểm» của BÊN ĐẶT. Không I/O.
// `quyetTraSau` nhận `choHauKiem` BẮT BUỘC (bài kiểu: src/shared/tra-sau-kieu-bat-buoc.ts — `npm run typecheck`) và từ chối `cho_hau_kiem` TRƯỚC mọi nhánh;
// «Trả lúc check-in» (đường riêng, ADR-0237) cùng dữ kiện. Lời gọi JS không kiểu mà thiếu cờ ⇒ coi như chờ (phía an toàn về tiền).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAU_CHO_HAU_KIEM, CAU_CHO_HAU_KIEM_DOI_TAC, cauChoHauKiem, cauKhongTraSauChoNguoiGui, laLoiChoHauKiem, quyetTraSau, type HanMucHieuLuc,
} from "./tra-sau.ts";
import { checkinTheoBenDat, traLucCheckinDuocChon, traLucCheckinHopLe } from "./tra-luc-checkin.ts";
import { cauChonTraSau, hinhThucDuocNhan, trangThaiTuConDuocDung, trangThaiTuKetQua } from "./han-muc-tra-sau-hien-thi.ts";

const H10: HanMucHieuLuc = { hanMuc: 10_000_000, gioTra: 168, gioAnHan: 12, tuNgay: "2026-11-01", denNgay: null };
const DV = { gioTra: 24, gioAnHan: 6 };
const TU_CHOI = { ok: false, ma: "cho_hau_kiem", cau: CAU_CHO_HAU_KIEM };

test("Đ5.7: hai câu — đối tác nhận câu nguyên văn ADR; văn phòng nhận câu nói bên đặt (không «của bạn»)", () => {
  assert.equal(CAU_CHO_HAU_KIEM_DOI_TAC, "Trả sau mở sau khi Tour Đảo kiểm tài khoản của bạn.");
  assert.equal(CAU_CHO_HAU_KIEM, "Bên đặt đang chờ Tour Đảo hậu kiểm tài khoản nên chưa dùng được trả sau hay «Trả lúc check-in».");
  assert.equal(cauChoHauKiem(true), CAU_CHO_HAU_KIEM_DOI_TAC);
  assert.equal(cauChoHauKiem(false), CAU_CHO_HAU_KIEM);
  assert.equal(cauKhongTraSauChoNguoiGui({ ma: "cho_hau_kiem", cau: CAU_CHO_HAU_KIEM }, true), CAU_CHO_HAU_KIEM_DOI_TAC);
  assert.equal(cauKhongTraSauChoNguoiGui({ ma: "cho_hau_kiem", cau: CAU_CHO_HAU_KIEM }, false), CAU_CHO_HAU_KIEM);
});

test("Đ5.2: choHauKiem = true ⇒ cho_hau_kiem ở MỌI nhánh — theo dịch vụ, theo hạn mức (kể cả đã có hạn mức còn dư), ép loại SERVICE / LIMIT, sửa tăng, đổi bên, có đơn quá hạn", () => {
  const nen = { laDoiTacHuong: true, dichVu: DV, hanMuc: H10, noHanMuc: 0, soTienDon: 1, coDonQuaHan: false, choHauKiem: true } as const;
  const ca: [string, Parameters<typeof quyetTraSau>[0]][] = [
    ["đủ theo dịch vụ", nen],
    ["theo hạn mức còn dư (không dịch vụ)", { ...nen, dichVu: null }],
    ["bên không phải đối tác được hưởng, có hạn mức", { ...nen, laDoiTacHuong: false }],
    ["không hạn mức, không dịch vụ", { ...nen, dichVu: null, hanMuc: null }],
    ["ép SERVICE còn đủ", { ...nen, coSo: "SERVICE" }],
    ["ép SERVICE hết đủ", { ...nen, dichVu: null, coSo: "SERVICE" }],
    ["ép LIMIT", { ...nen, coSo: "LIMIT" }],
    ["sửa tăng", { ...nen, loai: "sua_tang", coSo: "LIMIT" }],
    ["đổi bên đặt", { ...nen, dichVu: null, soTienDon: 0, loai: "doi_ben" }],
    ["có đơn quá hạn (đứng trước cả quá hạn)", { ...nen, coDonQuaHan: true }],
    ["vượt hạn mức", { ...nen, dichVu: null, soTienDon: 50_000_000 }],
  ];
  for (const [ten, vao] of ca) assert.deepEqual(quyetTraSau(vao), TU_CHOI, ten);
});

test("Đ5.2: choHauKiem = false ⇒ y như trước (không đổi đáp án của nhánh nào)", () => {
  const nen = { laDoiTacHuong: true, dichVu: DV, hanMuc: H10, noHanMuc: 0, soTienDon: 1, coDonQuaHan: false, choHauKiem: false } as const;
  assert.deepEqual(quyetTraSau(nen), { ok: true, coSo: "SERVICE", gioTra: 24, gioAnHan: 6, hanMuc: H10 });
  assert.deepEqual(quyetTraSau({ ...nen, dichVu: null }), { ok: true, coSo: "LIMIT", gioTra: 168, gioAnHan: 12, hanMuc: H10 });
  const qh = quyetTraSau({ ...nen, coDonQuaHan: true });
  assert.equal(!qh.ok && qh.ma, "co_don_qua_han");
  const kh = quyetTraSau({ ...nen, dichVu: null, hanMuc: null });
  assert.equal(!kh.ok && kh.ma, "khong_co_han_muc");
});

test("Đ5.2 phía an toàn: lời gọi JS không kiểu THIẾU cờ (undefined) hay cờ không phải boolean ⇒ từ chối như đang chờ", () => {
  const vao = { laDoiTacHuong: true, dichVu: DV, hanMuc: H10, noHanMuc: 0, soTienDon: 1, coDonQuaHan: false } as unknown as Parameters<typeof quyetTraSau>[0];
  assert.deepEqual(quyetTraSau(vao), TU_CHOI, "thiếu");
  assert.deepEqual(quyetTraSau({ ...vao, choHauKiem: 0 as unknown as boolean }), TU_CHOI, "0 không phải false");
});

test("ADR-0224 với bên chờ hậu kiểm: kết quả cổng cho_hau_kiem ⇒ «không có» ⇒ đối tác chỉ được «Thanh toán ngay» (không bị ép Trả sau)", () => {
  assert.equal(trangThaiTuKetQua({ ok: false, ma: "cho_hau_kiem", cau: CAU_CHO_HAU_KIEM }), "khong_co");
  assert.deepEqual(hinhThucDuocNhan({ laDoiTac: true, traSau: "khong_co" }).chonDuoc, ["PREPAID"]);
});

test("Form (con-duoc-dung): choHauKiem ⇒ trạng thái «không có» dù đủ Trả sau theo dịch vụ hay có hạn mức; khối Trả sau ẩn, câu theo người xem", () => {
  assert.equal(trangThaiTuConDuocDung({ coHanMuc: true, coDonQuaHan: false, traSauDichVu: { gioTra: 24 }, choHauKiem: true }, false), "khong_co");
  assert.equal(trangThaiTuConDuocDung({ coHanMuc: true, coDonQuaHan: false, traSauDichVu: null, choHauKiem: true }, false), "khong_co");
  assert.equal(trangThaiTuConDuocDung({ coHanMuc: true, coDonQuaHan: false, traSauDichVu: null, choHauKiem: false }, false), "dung_duoc", "không chờ ⇒ như cũ");
  assert.deepEqual(cauChonTraSau({ coHanMuc: true, conDuocDung: 5, coDonQuaHan: false, traSauDichVu: { gioTra: 24 }, laDoiTac: true, choHauKiem: true }), { hien: false, khoa: null, cau: CAU_CHO_HAU_KIEM_DOI_TAC });
  assert.deepEqual(cauChonTraSau({ coHanMuc: true, conDuocDung: 5, coDonQuaHan: false, laDoiTac: false, choHauKiem: true }), { hien: false, khoa: null, cau: CAU_CHO_HAU_KIEM });
  assert.equal(cauChonTraSau({ coHanMuc: true, conDuocDung: 5, coDonQuaHan: false, laDoiTac: false, choHauKiem: false }).hien, true);
});

test("Đ5.3 «Trả lúc check-in» theo bên đặt: chọn + chờ hậu kiểm ⇒ cho_hau_kiem (kể cả đơn văn phòng lập: congTyThuLucLap null), đứng TRƯỚC các luật cũ; không chọn ⇒ qua", () => {
  assert.deepEqual(checkinTheoBenDat({ chon: true, choHauKiem: true }), TU_CHOI);
  assert.deepEqual(checkinTheoBenDat({ chon: true, choHauKiem: false }), { ok: true });
  assert.deepEqual(checkinTheoBenDat({ chon: false, choHauKiem: true }), { ok: true });
  assert.deepEqual(traLucCheckinHopLe({ chon: true, hinhThuc: "PREPAID", congTyThuLucLap: null, choHauKiem: true }), TU_CHOI, "văn phòng lập thay");
  assert.deepEqual(traLucCheckinHopLe({ chon: true, hinhThuc: "PREPAID", congTyThuLucLap: 1, choHauKiem: true }), TU_CHOI, "đối tác, công tắc Bật");
  assert.deepEqual(traLucCheckinHopLe({ chon: true, hinhThuc: "CREDIT", congTyThuLucLap: 0, choHauKiem: true }), TU_CHOI, "đứng trước luật chỉ Thanh toán ngay / công tắc");
  assert.deepEqual(traLucCheckinHopLe({ chon: false, hinhThuc: "PREPAID", congTyThuLucLap: null, choHauKiem: true }), { ok: true });
  assert.deepEqual(traLucCheckinHopLe({ chon: true, hinhThuc: "PREPAID", congTyThuLucLap: null, choHauKiem: false }), { ok: true });
  const thieu = { chon: true, hinhThuc: "PREPAID", congTyThuLucLap: null } as unknown as Parameters<typeof traLucCheckinHopLe>[0];
  assert.deepEqual(traLucCheckinHopLe(thieu), TU_CHOI, "lời gọi JS thiếu cờ ⇒ chặn");
});

test("Form «Trả lúc check-in»: bên đặt chờ hậu kiểm ⇒ không hiện, cả văn phòng lẫn đối tác", () => {
  assert.equal(traLucCheckinDuocChon({ laDoiTac: false, congTyThu: null, chonDuoc: ["PREPAID", "CREDIT"], choHauKiem: true }), false);
  assert.equal(traLucCheckinDuocChon({ laDoiTac: true, congTyThu: true, chonDuoc: ["PREPAID"], choHauKiem: true }), false);
  assert.equal(traLucCheckinDuocChon({ laDoiTac: false, congTyThu: null, chonDuoc: ["PREPAID", "CREDIT"], choHauKiem: false }), true, "không chờ ⇒ như cũ");
});

test("lỗi trigger đơn `cho_hau_kiem:` (D1 thêm tiền tố) được nhận ra; lỗi khác không", () => {
  assert.equal(laLoiChoHauKiem(new Error("D1_ERROR: cho_hau_kiem: bên đặt đang chờ Tour Đảo hậu kiểm — chưa được trả sau hay «Trả lúc check-in»: SQLITE_CONSTRAINT")), true);
  assert.equal(laLoiChoHauKiem(new Error("credit_version_stale: x")), false);
  assert.equal(laLoiChoHauKiem("cho_hau_kiem_x: y"), false);
});
