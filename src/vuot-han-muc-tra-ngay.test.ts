// ADR-0285 Đ2 (chủ dự án duyệt 25/12/2026): sửa số khách làm nợ vượt hạn mức trả sau ⇒ CHƯA ghi, kèm hai số để văn phòng đề xuất đối tác trả ngay phần vượt hoặc trả hết.
// Đường đi trọn 18a–18c chạy ở sổ vàng (SV-HM-18). Ở đây: ai nhận số, ca có khoản chờ (18d), ca không đề xuất được, và luật thuần của màn. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, HDV, SALES, capHanMuc, dichVuDau, donA, donB, dung, dvBaLoai, ghiThay, loi, manHanMuc, phieu, phuTrach, suaSoKhach } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { CAU_CHO_XAC_NHAN_ROI_SUA, cauDeXuatTraNgay, deXuatTraNgay, docVuotHanMuc } from "./shared/vuot-han-muc.ts";
import { lyDoKhongTraSau } from "./shared/tra-sau.ts";

const MOI = { adult: 1, child: 2, senior: 1 }; // bớt 1 người lớn, thêm 1 trẻ em ⇒ Phải thu +100.000 ₫
async function dungDon(lap: typeof donB = donB) {
  const w = await dung({ moiKhach: 200_000, theoLoai: { treEm: 0, nguoiCaoTuoi: 300_000 } });
  assert.equal((await capHanMuc(w, BEN, 1_700_000)).status, 201);
  const id = await lap(w, { paymentTerm: "CREDIT" }, [dvBaLoai({ adult: 2, child: 1, senior: 1 })]);
  assert.equal((await capHanMuc(w, BEN, 1_050_000)).status, 201);
  return { w, id, sv: dichVuDau(w, id) };
}
const nop = async (w: any, id: string, as: string) => (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as })).json?.phieu?.nop;

test("18a: từ chối 409, kèm phần tăng 100.000 ₫ và phần vượt 50.000 ₫; không ghi gì; câu và hai lựa chọn đúng chữ đã duyệt", async () => {
  const { w, id, sv } = await dungDon();
  const r = await suaSoKhach(w, id, sv, MOI, SALES);
  assert.deepEqual([loi(r).status, loi(r).ma, r.json.error.vuotHanMuc], [409, "vuot_han_muc", { phanTang: 100_000, vuot: 50_000 }]);
  assert.deepEqual(await phieu(w, id), { tong: 1_000_000, daThu: 0, conLai: 1_000_000 });
  assert.deepEqual(deXuatTraNgay(docVuotHanMuc(r.json.error)!, await nop(w, id, SALES)), {
    cau: "Phải thu tăng 100.000 ₫, vượt hạn mức 50.000 ₫. Đối tác trả ngay thì sửa được.",
    nut: [{ chu: "Trả phần vượt 50.000 ₫", soTien: 50_000 }, { chu: "Trả hết 1.000.000 ₫", soTien: 1_000_000 }],
  });
});

test("18d: đã ghi khoản nộp mà Kế toán chưa xác nhận ⇒ sửa lại vẫn bị từ chối, không nút, câu nói đang có khoản chờ", async () => {
  const { w, id, sv } = await dungDon();
  assert.equal((await ghiThay(w, id, 50_000)).status, 201);
  const r = await suaSoKhach(w, id, sv, MOI, SALES);
  assert.equal(loi(r).ma, "vuot_han_muc", "khoản chờ chưa làm hạn mức trống lại");
  assert.deepEqual(deXuatTraNgay(docVuotHanMuc(r.json.error)!, await nop(w, id, SALES)), { cau: CAU_CHO_XAC_NHAN_ROI_SUA, nut: [] });
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_050_000, dangNo: 1_000_000, conDuocDung: 50_000 });
});

test("đơn do chính đối tác lập, và Quản trị (không có ô ghi thay): không đề xuất nút nào, màn giữ câu từ chối của máy chủ", async () => {
  const cuaDoiTac = await dungDon(donA as typeof donB);
  const r = await suaSoKhach(cuaDoiTac.w, cuaDoiTac.id, cuaDoiTac.sv, MOI, ADM);
  assert.equal(loi(r).ma, "vuot_han_muc");
  assert.equal(deXuatTraNgay(docVuotHanMuc(r.json.error)!, await nop(cuaDoiTac.w, cuaDoiTac.id, ADM)), null);
  const vanPhong = await dungDon();
  assert.equal(deXuatTraNgay({ phanTang: 100_000, vuot: 50_000 }, await nop(vanPhong.w, vanPhong.id, ADM)), null);
});

test("hướng dẫn viên sửa số khách vượt hạn mức: vẫn bị từ chối, không ghi gì", async () => {
  const { w, id, sv } = await dungDon();
  phuTrach(w, id);
  const r = await w.call("POST", `/api/orders/${id}/handler-money-edit`, { as: HDV, body: { reason: "Khách đổi", services: [{ id: sv, pax: { ...MOI, infant: 0 } }] } });
  assert.equal(loi(r).ma, "vuot_han_muc", r.text);
  assert.deepEqual(await phieu(w, id), { tong: 1_000_000, daThu: 0, conLai: 1_000_000 });
});

test("luật thuần: đơn không đủ số phải thu cho phần vượt ⇒ null; bằng đúng phần vượt ⇒ một nút; thân lỗi lạ ⇒ null", () => {
  const v = { phanTang: 100_000, vuot: 50_000 };
  const n = (tran: number, them = {}) => ({ nopCho: 0, tran, ghiDuoc: false, ghiThay: true, ...them });
  assert.equal(deXuatTraNgay(v, n(49_999)), null);
  assert.deepEqual(deXuatTraNgay(v, n(50_000))?.nut, [{ chu: "Trả phần vượt 50.000 ₫", soTien: 50_000 }]);
  assert.equal(deXuatTraNgay(v, n(1_000_000, { ghiThay: false })), null);
  assert.equal(deXuatTraNgay(v, null), null);
  assert.equal(cauDeXuatTraNgay(v).includes("100.000 ₫"), true);
  for (const la of [undefined, null, {}, { vuotHanMuc: { phanTang: 1 } }, { vuotHanMuc: { phanTang: 1.5, vuot: 1 } }, { vuotHanMuc: { phanTang: 1, vuot: 0 } }]) assert.equal(docVuotHanMuc(la), null);
});

test("số vượt chỉ kèm ở lần sửa tăng: lưu đơn mới, đổi bên đặt không mang số này", () => {
  const goc = { hanMuc: { hanMuc: 100, gioTra: 1, gioAnHan: 0, tuNgay: "2026-01-01", denNgay: null }, noHienTai: 60, soTienDon: 50, coDonQuaHan: false };
  assert.equal(lyDoKhongTraSau({ ...goc, loai: "sua_tang" })?.vuot, 10);
  assert.equal("vuot" in lyDoKhongTraSau(goc)!, false);
  assert.equal(lyDoKhongTraSau({ ...goc, noHienTai: 500, loai: "sua_tang" })?.vuot, 50, "nợ đã vượt hạn mức từ trước: phần vượt là cả phần tăng");
});
