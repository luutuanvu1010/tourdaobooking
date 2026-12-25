// ADR-0285 Đ2 (chủ dự án duyệt 25/12/2026): sửa số khách làm nợ vượt hạn mức trả sau ⇒ CHƯA ghi, kèm hai số để văn phòng đề xuất đối tác trả ngay phần vượt hoặc trả hết.
// Đường đi trọn 18a–18c chạy ở sổ vàng (SV-HM-18). Ở đây: ai nhận số, ca có khoản chờ (18d), ca không đề xuất được, và luật thuần của màn. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, HDV, SALES, SUP, capHanMuc, dichVuDau, donA, donB, dung, dvBaLoai, ghiThay, loi, manHanMuc, phieu, phuTrach, suaSoKhach, thu } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { CAU_CHO_XAC_NHAN_ROI_SUA, cauDeXuatTraNgay, deXuatTraNgay, docVuotHanMuc } from "./shared/vuot-han-muc.ts";
import { lyDoKhongTraSau } from "./shared/tra-sau.ts";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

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
  assert.equal(lyDoKhongTraSau({ ...goc, noHienTai: 500, loai: "sua_tang" })?.vuot, 450, "nợ đã vượt hạn mức từ trước (hạn mức bị hạ): trả phần vượt là phải đủ để sửa được");
});

test("hạn mức hạ xuống DƯỚI số đang nợ: phần vượt gồm cả chỗ nợ đã quá; đúng số đó về thì lần sửa lại vừa khít, thiếu 1 ₫ thì không", async () => {
  const { w, id, sv } = await dungDon();
  assert.equal((await capHanMuc(w, BEN, 700_000)).status, 201); // đang nợ 1.000.000 ₫
  const r = await suaSoKhach(w, id, sv, MOI, SALES);
  assert.deepEqual(r.json.error.vuotHanMuc, { phanTang: 100_000, vuot: 400_000 });
  const hanMuc = { hanMuc: 700_000, gioTra: 1, gioAnHan: 0, tuNgay: "2026-01-01", denNgay: null };
  const sauKhiTra = (tien: number) => lyDoKhongTraSau({ hanMuc, noHienTai: 1_000_000 - tien, soTienDon: 100_000, coDonQuaHan: false, loai: "sua_tang" });
  assert.equal(sauKhiTra(400_000), null);
  assert.equal(sauKhiTra(399_999)?.vuot, 1);
});

test("cổng sửa tăng: người gửi là đối tác thì thân lỗi KHÔNG mang số hạn mức nào; văn phòng thì có (ADR-0198, ADR-0285 Đ2)", async () => {
  // Mã module import không đuôi `.ts` nên nạp qua esbuild (khuôn `cancel-lock.test.ts`).
  const goiMa = await build({ entryPoints: [fileURLToPath(new URL("./modules/orders/tra-sau-cong.ts", import.meta.url))], bundle: true, format: "esm", platform: "neutral", write: false, logLevel: "silent" });
  const { congSuaTangTraSau } = await import(`data:text/javascript;base64,${Buffer.from(goiMa.outputFiles[0]!.contents).toString("base64")}`) as typeof import("./modules/orders/tra-sau-cong.ts");
  const goi = async (nguoiGuiLaDoiTac: boolean) => {
    const h = {
      nguoiGuiLaDoiTac, traSauCuaDon: async () => ({ benDat: "b", version: 1 }), cauGacPhienBanTraSau: () => { throw new Error("không được tới lô ghi"); },
      kiemTraSau: async () => ({ ok: false, ma: "vuot_han_muc", cau: "Số tiền tăng thêm 100 ₫ vượt hạn mức khả dụng của bên đặt là 50 ₫.", vuot: 50 }),
    } as any;
    const kq = await congSuaTangTraSau(h, { id: "d", paymentTerm: "CREDIT", status: "confirmed", bookerPartyId: "b", soDo: 1_000, creditBasis: "LIMIT", theoDuyet: false, maDichVu: [] }, 1_100);
    assert.ok("loi" in kq); assert.equal(kq.loi.status, 409);
    return ((await kq.loi.json()) as any).error;
  };
  assert.deepEqual((await goi(false)).vuotHanMuc, { phanTang: 100, vuot: 50 });
  const doiTac = await goi(true);
  assert.equal("vuotHanMuc" in doiTac, false);
  assert.doesNotMatch(doiTac.message, /\d/, "câu cho đối tác không có số nào");
});

test("QR của phiếu theo đúng số vừa chọn (chủ 25/12/2026: «trả phần vượt hay trả hết thì cũng đều hiện mã QR cho khớp số tiền»); số quá mức, số lạ ⇒ 400; người không ghi thay được gửi số thì không ăn", async () => {
  const { w, id } = await dungDon();
  const xem = async (q: string, as: string) => w.call("GET", `/api/orders/${id}/cong-no-dai-ly${q}`, { as });
  const phanVuot = (await xem("?soTien=50000", SALES)).json.phieu;
  assert.equal(phanVuot.qr.soTien, 50_000);
  assert.match(phanVuot.qr.payload, /540550000/, "số trong mã QR cũng là 50.000 (trường 54 của VietQR)");
  assert.equal(phanVuot.conLai, 1_000_000, "số của phiếu không đổi");
  assert.equal((await xem("?soTien=1000000", SALES)).json.phieu.qr.soTien, 1_000_000);
  assert.equal((await xem("", SALES)).json.phieu.qr.soTien, 1_000_000, "lối thường: như cũ");
  for (const la of ["1000001", "0", "-5", "1e3", "5.5", "abc"]) assert.equal((await xem(`?soTien=${la}`, SALES)).status, 400, la);
  assert.equal((await xem("?soTien=50000", ADM)).json.phieu.qr.soTien, 1_000_000, "không có ô ghi thay ⇒ số trên đường dẫn không ăn");
});

test("trần của QR là số còn được nộp, không phải Công nợ còn lại: đang có tiền «Công ty thu» chờ thì không xin được QR đòi cả phần đó (thu hai lần)", async () => {
  const { w, id } = await dungDon();
  const r = await thu(w, id, SALES, 300_000, "cong_ty");
  assert.ok(r.status < 300, r.text);
  const xem = async (q = "") => w.call("GET", `/api/orders/${id}/cong-no-dai-ly${q}`, { as: SALES });
  const p = (await xem()).json.phieu;
  assert.deepEqual([p.conLai, p.nop.tran, p.nop.ghiThay], [1_000_000, 700_000, true]);
  assert.equal((await xem("?soTien=700000")).json.phieu.qr.soTien, 700_000);
  assert.equal((await xem("?soTien=700001")).status, 400);
});
