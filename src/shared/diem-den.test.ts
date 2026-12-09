// Luật hiện / ẩn ô «Điểm đến» (ADR-0253 Đ1.6): MỘT hàm thuần dùng chung máy chủ và giao diện.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diemDenChonDuoc, hienBoLocDiemDen } from "./diem-den.ts";
import type { DiemDenDto } from "./contracts.ts";

const KH: DiemDenDto = { ma: "DD_AAAAAAAA", ten: "Khánh Hoà", dangBat: true, macDinh: true };
const PQ: DiemDenDto = { ma: "DD_BBBBBBBB", ten: "Phú Quốc", dangBat: true, macDinh: false };
const PQ_TAT: DiemDenDto = { ...PQ, dangBat: false };
const DN: DiemDenDto = { ma: "DD_CCCCCCCC", ten: "Đà Nẵng", dangBat: true, macDinh: false };

test("hienBoLocDiemDen: một điểm đến ⇒ ẩn; hai điểm đến mà một đang tắt ⇒ VẪN hiện (bộ lọc, nhãn của đơn cũ)", () => {
  assert.equal(hienBoLocDiemDen([]), false);
  assert.equal(hienBoLocDiemDen([KH]), false);
  assert.equal(hienBoLocDiemDen([KH, PQ_TAT]), true);
  assert.equal(hienBoLocDiemDen([KH, PQ]), true);
});

test("diemDenChonDuoc: hai điểm đến mà một tắt ⇒ không hiện ô chọn, chỉ chọn được điểm đến đang bật; mặc định tìm bằng cờ", () => {
  assert.deepEqual(diemDenChonDuoc([KH, PQ_TAT]), { hien: false, chon: [KH], macDinh: KH.ma });
});

test("diemDenChonDuoc: hai điểm đến đang bật ⇒ hiện; `chon` chỉ gồm điểm đến đang bật, giữ thứ tự", () => {
  const r = diemDenChonDuoc([PQ, KH, { ...DN, dangBat: false }]);
  assert.equal(r.hien, true);
  assert.deepEqual(r.chon.map((d) => d.ma), [PQ.ma, KH.ma]);
  assert.equal(r.macDinh, KH.ma);
});

test("diemDenChonDuoc: một điểm đến ⇒ không hiện; danh sách rỗng ⇒ không hiện, mặc định rỗng", () => {
  assert.deepEqual(diemDenChonDuoc([KH]), { hien: false, chon: [KH], macDinh: KH.ma });
  assert.deepEqual(diemDenChonDuoc([]), { hien: false, chon: [], macDinh: "" });
});

// ---- Task 5: luật thuần của các màn (ba bộ dữ liệu: một điểm đến; hai mà một tắt; hai đang bật) ------------------------------------------------------
import { CAU_BO_DICH_VU_TRUOC, diemDenLoc, diemDenTaoChuyen, doiDiemDenForm, oDiemDenForm, thamSoDiemDen } from "./diem-den.ts";

const MOT = [KH];
const HAI_MOT_TAT = [KH, PQ_TAT];
const HAI_BAT = [KH, PQ];

test("diemDenLoc: bộ lọc dùng chung — ẩn (một điểm đến) ⇒ luôn \"\" dù đã nhớ; hiện ⇒ giá trị đã nhớ nếu có trong danh sách (kể cả điểm đến đang tắt), lạ / rỗng ⇒ \"\"", () => {
  assert.equal(diemDenLoc(MOT, KH.ma), "");
  assert.equal(diemDenLoc(MOT, null), "");
  assert.equal(diemDenLoc(HAI_MOT_TAT, PQ.ma), PQ.ma);
  assert.equal(diemDenLoc(HAI_BAT, PQ.ma), PQ.ma);
  assert.equal(diemDenLoc(HAI_BAT, "DD_ZZZZZZZZ"), "");
  assert.equal(diemDenLoc(HAI_BAT, ""), "");
  assert.equal(diemDenLoc(HAI_BAT, null), "");
  assert.equal(diemDenLoc([], PQ.ma), "", "chưa tải được danh sách ⇒ không lọc");
});

test("oDiemDenForm — đơn MỚI: một điểm đến hoặc hai mà một tắt ⇒ ẩn, giá trị = mặc định, bỏ qua lựa chọn đã nhớ; hai đang bật ⇒ hiện, giá trị đầu = lựa chọn đã nhớ", () => {
  assert.deepEqual(oDiemDenForm(MOT, { nho: null, cuaDon: null }), { hien: false, chon: [KH], giaTri: KH.ma, macDinh: KH.ma });
  assert.deepEqual(oDiemDenForm(HAI_MOT_TAT, { nho: PQ.ma, cuaDon: null }), { hien: false, chon: [KH], giaTri: KH.ma, macDinh: KH.ma });
  assert.deepEqual(oDiemDenForm(HAI_BAT, { nho: PQ.ma, cuaDon: null }), { hien: true, chon: [KH, PQ], giaTri: PQ.ma, macDinh: KH.ma });
  assert.equal(oDiemDenForm(HAI_BAT, { nho: null, cuaDon: null }).giaTri, KH.ma, "chưa nhớ ⇒ mặc định");
  assert.equal(oDiemDenForm(HAI_BAT, { nho: "", cuaDon: null }).giaTri, KH.ma, "nhớ «Mọi điểm đến» của bộ lọc ⇒ mặc định");
  assert.equal(oDiemDenForm([KH, PQ, { ...DN, dangBat: false }], { nho: DN.ma, cuaDon: null }).giaTri, KH.ma, "nhớ điểm đến đã tắt ⇒ mặc định");
});

test("oDiemDenForm — SỬA nháp: giá trị là điểm đến của đơn, không phải lựa chọn đã nhớ; điểm đến của nháp đã tắt vẫn có trong ô (không đổi ngầm)", () => {
  assert.deepEqual(oDiemDenForm(HAI_BAT, { nho: KH.ma, cuaDon: PQ.ma }), { hien: true, chon: [KH, PQ], giaTri: PQ.ma, macDinh: KH.ma });
  const tat = oDiemDenForm(HAI_MOT_TAT, { nho: KH.ma, cuaDon: PQ.ma });
  assert.equal(tat.hien, false);
  assert.equal(tat.giaTri, PQ.ma);
  const ba = oDiemDenForm([KH, PQ_TAT, DN], { nho: DN.ma, cuaDon: PQ.ma });
  assert.equal(ba.hien, true);
  assert.deepEqual(ba.chon.map((d) => d.ma), [KH.ma, PQ.ma, DN.ma], "nháp PQ đã tắt: PQ vẫn trong ô, đúng thứ tự danh sách");
  assert.equal(ba.giaTri, PQ.ma);
  assert.equal(oDiemDenForm([], { nho: null, cuaDon: PQ.ma }).giaTri, PQ.ma, "chưa tải được danh sách: vẫn mang điểm đến của đơn");
});

test("thamSoDiemDen: điểm đến mặc định hoặc rỗng ⇒ \"\" (lời gọi y như trước khi có điểm đến); khác ⇒ «?diemDen=<mã>»", () => {
  assert.equal(thamSoDiemDen(KH.ma, KH.ma), "");
  assert.equal(thamSoDiemDen("", ""), "");
  assert.equal(thamSoDiemDen(PQ.ma, KH.ma), `?diemDen=${PQ.ma}`);
  assert.equal(thamSoDiemDen(PQ.ma, ""), `?diemDen=${PQ.ma}`, "chưa biết mặc định mà đơn mang PQ ⇒ vẫn hỏi PQ");
});

test("doiDiemDenForm: đã có dịch vụ ⇒ không đổi, giữ giá trị cũ, câu «Bỏ các dịch vụ đã chọn rồi mới đổi điểm đến.»; trống ⇒ đổi, nạp lại; chọn lại đúng giá trị ⇒ không làm gì", () => {
  assert.equal(CAU_BO_DICH_VU_TRUOC, "Bỏ các dịch vụ đã chọn rồi mới đổi điểm đến.");
  assert.deepEqual(doiDiemDenForm({ hienTai: KH.ma, moi: PQ.ma, soDichVu: 2 }), { giaTri: KH.ma, napLai: false, bao: CAU_BO_DICH_VU_TRUOC });
  assert.deepEqual(doiDiemDenForm({ hienTai: KH.ma, moi: PQ.ma, soDichVu: 0 }), { giaTri: PQ.ma, napLai: true, bao: null });
  assert.deepEqual(doiDiemDenForm({ hienTai: KH.ma, moi: KH.ma, soDichVu: 3 }), { giaTri: KH.ma, napLai: false, bao: null });
});

test("diemDenTaoChuyen: một điểm đến ⇒ không gửi khoá (máy chủ dùng mặc định); ≥ 2 mà đang lọc một điểm đến ⇒ gửi đúng mã đó (kể cả đang tắt — R2); đang lọc «Mọi điểm đến» ⇒ bắt chọn trước", () => {
  assert.deepEqual(diemDenTaoChuyen(MOT, ""), { gui: null, phaiChon: false });
  assert.deepEqual(diemDenTaoChuyen(MOT, KH.ma), { gui: null, phaiChon: false });
  assert.deepEqual(diemDenTaoChuyen(HAI_MOT_TAT, PQ.ma), { gui: PQ.ma, phaiChon: false });
  assert.deepEqual(diemDenTaoChuyen(HAI_BAT, KH.ma), { gui: KH.ma, phaiChon: false });
  assert.deepEqual(diemDenTaoChuyen(HAI_BAT, ""), { gui: null, phaiChon: true });
  assert.deepEqual(diemDenTaoChuyen(HAI_MOT_TAT, ""), { gui: null, phaiChon: true });
});
