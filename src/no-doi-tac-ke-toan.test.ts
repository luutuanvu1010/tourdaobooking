// ADR-0226 (Việc 6, chủ duyệt 21/11 «còn lại áp dụng như khuyến nghị»): Kế toán thuần mở Đơn hàng / Trang chủ — đơn đối tác chỉ hiện «Đối tác nợ Tour Đảo» và «Tour Đảo đã thu hộ tiền mặt»,
// máy chủ KHÔNG gửi số bán lẻ (Tổng, phải thu, đã thu bán lẻ) của đơn đó; đơn khách lẻ như cũ. Từ ADR-0279 Đ3 (21/12/2026): người khác cũng nhận số nợ ở cột «Còn thu» (cuối tệp), Tổng giữ như cũ.
// Ví dụ tiền của kế hoạch: thành tiền 5.000.000 đ (ZA1 500.000 × 10 người lớn), hoa hồng 800.000 đ (80.000 / khách), không phí đón, Tour Đảo đã nhận thật 1.000.000 đ ⇒ 3.200.000 đ.
// Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../tests/audit/harness.mjs";
import { A, ACC, ADM, H, INTERN, LAI, PARTNER, SUP, datCo, inDays, lap, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { duongSoDonDaiLy, keToanThuan, nhanNoDoiTac } from "./shared/no-doi-tac-ke-toan.ts";
import { thuHoTienMat } from "./modules/billing/rules.ts";

const DT = "88888888-8888-4888-8888-888888888802";
const BEN = `pty-${DT}`;
type W = ReturnType<typeof setup>;

test("luật thuần: Kế toán thuần = có Kế toán, không có Bán hàng / Quản lý bán hàng / Quản trị / Toàn quyền / Đối tác (tài khoản lai Kế toán + Đối tác của dữ liệu cũ đi đường cũ)", () => {
  const la = (p: string[]) => keToanThuan({ permissions: p as never });
  assert.equal(la(["ACCOUNTING"]), true);
  assert.equal(la(["ACCOUNTING", "HR"]), true);
  for (const kem of ["SALES", "SALES_MANAGER", "ADMIN", "SUPER_ADMIN", "PARTNER", "DRIVER_PARTNER"]) assert.equal(la(["ACCOUNTING", kem]), false, kem);
  assert.equal(la(["ADMIN"]), false);
  assert.equal(la(["SUPER_ADMIN"]), false);
  assert.equal(la([]), false);
});

test("luật thuần: nhãn nợ — dương «Đối tác nợ Tour Đảo», âm «Tour Đảo cần trả lại đối tác» (số dương), 0 vẫn là «Đối tác nợ Tour Đảo»", () => {
  assert.deepEqual(nhanNoDoiTac(3_200_000), { nhan: "Đối tác nợ Tour Đảo", soTien: 3_200_000 });
  assert.deepEqual(nhanNoDoiTac(-300_000), { nhan: "Tour Đảo cần trả lại đối tác", soTien: 300_000 });
  assert.deepEqual(nhanNoDoiTac(0), { nhan: "Đối tác nợ Tour Đảo", soTien: 0 });
});

test("luật thuần: thu hộ tiền mặt = khoản thu khách TIỀN MẶT còn hiệu lực, người thu phía Tour Đảo (Công ty / nhân viên), không đang chờ đối chiếu; không tính chuyển khoản, khoản bên đặt thu, khoản bị đảo", () => {
  const r = (id: string, x: Partial<Parameters<typeof thuHoTienMat>[0]["receipts"][number]>) =>
    ({ id, kind: "CUSTOMER_PAYMENT" as const, amount: 100, collectorRole: "COMPANY" as const, collectorPartyId: null, reversesId: null, method: "CASH", ...x });
  const so = thuHoTienMat({
    receipts: [
      r("a", { amount: 1_000_000 }),
      r("b", { amount: 200_000, collectorRole: "STAFF", collectorPartyId: "pty-hdv" }),
      r("c", { amount: 50_000, method: "TRANSFER" }),
      r("d", { amount: 70_000, collectorRole: "BOOKER", collectorPartyId: BEN }),
      r("e", { amount: 30_000 }),
      r("e-dao", { amount: 30_000, kind: "CUSTOMER_REFUND", reversesId: "e" }),
      r("f", { amount: 40_000 }),
    ],
    bookerPartyId: BEN,
    phiaDoiTac: () => false, // bản vá L1 (24/12/2026): tham số bắt buộc mới — ca này không có người phía đối tác nào ngoài bên đặt
    choXacNhan: new Set(["f"]),
    daThu: 5_000_000,
  });
  assert.equal(so, 1_200_000);
  // Kẹp trên bằng «Đã thu» của phiếu: khoản khai / cọc còn ở tay người thu đã bị trừ khỏi Đã thu thì thu hộ cũng không vượt.
  assert.equal(thuHoTienMat({ receipts: [r("a", { amount: 1_000_000 })], bookerPartyId: BEN, phiaDoiTac: () => false, choXacNhan: new Set(), daThu: 600_000 }), 600_000);
});

test("luật thuần (bản vá L1): tiền mặt do người PHÍA ĐỐI TÁC thu dưới vai nhân viên không phải «Tour Đảo đã thu hộ tiền mặt»; hướng dẫn viên Tour Đảo thu thì vẫn tính", () => {
  const r = (id: string, thu: string, amount: number) => ({ id, kind: "CUSTOMER_PAYMENT" as const, amount, collectorRole: "STAFF" as const, collectorPartyId: thu, reversesId: null, method: "CASH" });
  const receipts = [r("a", "pty-nguoi-quan-ly", 1_050_000), r("b", "pty-hdv", 200_000)];
  assert.equal(thuHoTienMat({ receipts, bookerPartyId: BEN, phiaDoiTac: (p) => p === "pty-nguoi-quan-ly", choXacNhan: new Set(), daThu: 5_000_000 }), 200_000);
  assert.equal(thuHoTienMat({ receipts, bookerPartyId: BEN, phiaDoiTac: () => false, choXacNhan: new Set(), daThu: 5_000_000 }), 1_250_000, "không ai phía đối tác = hành vi trước bản vá");
});

function dung(): W {
  const w = setup();
  seedStaff(w.sqlite, { id: DT, phone: "0900000022", name: "Đối Tác Thử", perms: ["PARTNER"] });
  return w;
}
async function chuanBi(w: W): Promise<void> {
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 50_000_000, gioTra: 168, gioAnHan: 12, lyDo: "thử" } })).status, 201);
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 80_000, tuNgay: "2026-01-01" } });
  assert.equal(m.status, 201, m.text);
}
const muoiKhach = { pax: { adult: 10, child: 0, senior: 0, infant: 0 } };
async function donDoiTac(w: W, guiDon = true): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Của Đối Tác", customerPhone: "0912345679", services: [svc("ZA1", inDays(1), [], muoiKhach)], paymentTerm: "CREDIT", discount: 300_000 } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  if (guiDon) assert.equal((await w.call("POST", `/api/orders/${id}/gui-don`, { as: DT, body: {} })).status, 200);
  return id;
}
const congTyThu = (w: W, id: string, soTien: number) => w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
const balances = (w: W, as: string, ids: string[]) => w.call("POST", "/api/ledger/balances", { as, body: { orderIds: ids } });

test("Kế toán thuần: đơn đối tác ⇒ «Đối tác nợ Tour Đảo» 3.200.000 đ + thu hộ 1.000.000 đ, KHÔNG có số bán lẻ trong phản hồi; Toàn quyền vẫn thấy như cũ", async () => {
  const w = dung();
  await chuanBi(w);
  const id = await donDoiTac(w);
  assert.equal((await congTyThu(w, id, 1_000_000)).status, 201);

  const kt = await balances(w, ACC, [id]);
  assert.equal(kt.status, 200, kt.text);
  assert.equal(kt.json.balances[id], undefined, "không gửi phải thu / đã thu bán lẻ của đơn đối tác cho Kế toán thuần");
  assert.deepEqual(kt.json.noDoiTac[id], { tinh: "co", no: 3_200_000, thuHoTienMat: 1_000_000, nhan: "Đối tác nợ Tour Đảo", nhanThuHo: "Tour Đảo đã thu hộ tiền mặt" });
  assert.ok(!kt.text.includes("5000000") && !kt.text.includes("4700000") && !kt.text.includes("phaiThu"), kt.text);

  const ds = await w.call("GET", "/api/orders", { as: ACC });
  assert.equal(ds.status, 200, ds.text);
  const dong = (ds.json.orders as { id: string; total?: number }[]).find((o) => o.id === id)!;
  assert.ok(dong, "đơn vẫn có trong danh sách");
  assert.equal(dong.total, undefined, "danh sách không gửi Tổng bán lẻ của đơn đối tác cho Kế toán thuần");
  assert.ok(!ds.text.includes("4700000") && !ds.text.includes("5000000"), "không lộ số bán lẻ ở chỗ khác của danh sách");

  const tc = await w.call("GET", "/api/orders/dashboard", { as: ACC });
  assert.equal(tc.status, 200, tc.text);
  const homNay = [...tc.json.today, ...tc.json.tomorrow, ...tc.json.dayAfter] as { id: string; total?: number }[];
  assert.equal(homNay.find((o) => o.id === id)?.total, undefined, "Trang chủ cũng không gửi Tổng bán lẻ");
  assert.ok(homNay.some((o) => o.id === id), "đơn đi ngày mai có ở Trang chủ");

  // ĐỔI CÓ CHỦ ĐÍCH 21/12/2026 (ADR-0279 Đ3 mục 1–3, mục 6): Quản trị, Quản trị hệ thống nay cũng nhận SỐ NỢ ở `balances` (không còn số bán lẻ của đơn đại lý, trừ khi «Việc của tôi»
  // xin); cột «Tổng» của danh sách KHÔNG đổi — họ vẫn nhận Tổng bán lẻ.
  for (const nguoi of [SUP, ADM]) {
    const b = await balances(w, nguoi, [id]);
    assert.equal(b.json.balances[id], undefined);
    assert.deepEqual(b.json.noDoiTac[id], kt.json.noDoiTac[id], "cùng số, cùng nhãn với Kế toán (ADR-0226 Đ4, Đ5)");
    const d = (await w.call("GET", "/api/orders", { as: nguoi })).json.orders.find((o: { id: string }) => o.id === id);
    assert.equal(d.total, 4_700_000, "Tổng bán lẻ (5.000.000 − giảm 300.000) giữ như cũ");
  }
});

test("Kế toán thuần: Tour Đảo nhận quá giá đại lý ⇒ số nợ giữ dấu âm (−300.000) — giao diện hiện «Tour Đảo cần trả lại đối tác»", async () => {
  const w = dung();
  await chuanBi(w);
  const id = await donDoiTac(w);
  assert.equal((await congTyThu(w, id, 4_500_000)).status, 201);
  const kt = await balances(w, ACC, [id]);
  assert.deepEqual(kt.json.noDoiTac[id], { tinh: "co", no: -300_000, thuHoTienMat: 4_500_000, nhan: "Tour Đảo cần trả lại đối tác", nhanThuHo: "Tour Đảo đã thu hộ tiền mặt" });
});

test("Kế toán thuần: đơn đối tác CHƯA xác nhận (đang chờ văn phòng) ⇒ không Tổng, không số bán lẻ, máy chủ không tính nợ; đơn khách lẻ như cũ", async () => {
  const w = dung();
  await chuanBi(w);
  datCo(w, "SERVICE", "ZA1", true);
  const r = await w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Của Đối Tác", customerPhone: "0912345679", services: [svc("ZA1", inDays(1), [], muoiKhach)], paymentTerm: "CREDIT" } });
  assert.equal(r.status, 201, r.text);
  const cho = r.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${cho}/gui-don`, { as: DT, body: {} })).status, 201, "đơn chờ văn phòng xác nhận");
  const le = await lap(w, A, [svc("ZB1", inDays(2))]);
  await w.xacNhanKhachLeCu(le.id, ACC); // ADR-0250 (bản 3): đơn khách lẻ = «đơn kiểu cũ» (đơn mới của người mua mới là đơn đối tác)
  const ds = (await w.call("GET", "/api/orders", { as: ACC })).json.orders as { id: string; total?: number; status: string }[];
  // Đơn nháp đang chờ của người khác không nằm trong danh sách của Kế toán (ADR-0135 Đ1) — nếu sau này có, nó vẫn không được mang Tổng bán lẻ.
  assert.equal(ds.find((o) => o.id === cho)?.total, undefined, "không gửi Tổng bán lẻ của đơn đối tác chưa xác nhận");
  assert.equal(ds.find((o) => o.id === le.id)?.total, 600_000, "đơn khách lẻ như cũ");
  const kt = await balances(w, ACC, [cho, le.id]);
  assert.equal(kt.status, 200, kt.text);
  assert.equal(kt.json.balances[cho], undefined, "không số bán lẻ");
  assert.equal(kt.json.noDoiTac?.[cho], undefined, "chưa xác nhận ⇒ chưa có giá đại lý chụp ⇒ không tính nợ");
  assert.equal(kt.json.balances[le.id].phaiThu, 600_000, "đơn khách lẻ như cũ");
  assert.equal(kt.json.noDoiTac?.[le.id], undefined);
});

// ĐỔI CÓ CHỦ ĐÍCH 22/12/2026 (ADR-0280 Đ1 mục 7, đóng mục BL-DL-O-CON-THIEU-TIEN): bài cũ khẳng định Kế toán thuần BỎ đơn của đối tác khỏi ô «Còn thiếu tiền» (chỉ đơn khách lẻ,
// 600.000) và Toàn quyền cộng số bán lẻ của nó (4.700.000 ⇒ tổng 5.300.000). Nay đơn đi luật công nợ góp theo SỐ NỢ của đối tác với Tour Đảo, cho cả nhóm, cùng một cách:
// 10 khách × 500.000 − hoa hồng 80.000 × 10 = giá đại lý 4.200.000 (giảm giá 300.000 là đối tác nhường hoa hồng, không đổi nợ). Kế toán thuần vẫn không nhận số bán lẻ nào của đơn đó.
test("ô «Còn thiếu tiền» của Trang chủ (ADR-0280 Đ1 mục 7): đơn của đối tác góp theo số nợ 4.200.000 cho cả Kế toán thuần lẫn Toàn quyền; đơn khách lẻ kiểu cũ vẫn góp số bán lẻ 600.000", async () => {
  const w = dung();
  await chuanBi(w);
  await donDoiTac(w); // phải thu bán lẻ 4.700.000; giá đại lý 4.200.000
  const le = await lap(w, A, [svc("ZB1", inDays(2))]);
  await w.xacNhanKhachLeCu(le.id, ACC); // ADR-0250 (bản 3): đơn khách lẻ = «đơn kiểu cũ» (đơn mới của người mua mới là đơn đối tác)
  const kt = await w.call("GET", "/api/ledger/unpaid-summary", { as: ACC });
  assert.equal(kt.status, 200, kt.text);
  assert.deepEqual({ count: kt.json.count, total: kt.json.total }, { count: 2, total: 4_800_000 }, "Kế toán thuần: số nợ của đơn đối tác + số bán lẻ của đơn khách lẻ");
  const chu = (await w.call("GET", "/api/ledger/unpaid-summary", { as: SUP })).json;
  assert.deepEqual({ count: chu.count, total: chu.total }, { count: 2, total: 4_800_000 }, "Toàn quyền: cùng một cách, cùng một số (không còn 5.300.000 theo giá bán lẻ)");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// ADR-0279 Đ3 (chủ duyệt 21/12/2026 «Duyệt, mọi vai»): cột «Còn thu» của đơn đại lý ở Đơn hàng, Trang chủ hiện Công nợ còn lại cho mọi vai xem được tiền và hoa hồng của đơn,
// và cho Đối tác ở đơn mở được phiếu; «Việc của tôi» xin riêng số bán lẻ. Đơn của tiêu chí 2: 2.000.000, hoa hồng 300.000, đại lý giữ hộ rồi nộp 1.000.000 ⇒ nợ 700.000.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("luật thuần (Đ3 mục 2): đường chọn số của đơn đại lý — Kế toán thuần; nhân viên (không giữ quyền Đối tác); Đối tác thuần; tài khoản lai mã nội bộ + Đối tác đi đường cũ", () => {
  const d = (p: string[]) => duongSoDonDaiLy({ permissions: p as never });
  assert.equal(d(["ACCOUNTING"]), "ke-toan-thuan");
  for (const p of [["SALES"], ["SALES", "SALES_MANAGER"], ["ADMIN"], ["SUPER_ADMIN"], ["FIELD"], ["INTERN"], ["ACCOUNTING", "SALES"]]) assert.equal(d(p), "nhan-vien", p.join("+"));
  assert.equal(d(["PARTNER"]), "doi-tac");
  for (const p of [["SALES", "PARTNER"], ["ACCOUNTING", "PARTNER"], ["FIELD", "PARTNER"]]) assert.equal(d(p), "cu", p.join("+"));
});

const BON_KHACH = { pax: { adult: 4, child: 0, senior: 0, infant: 0 } };
async function donNo700(w: W): Promise<string> {
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 75_000, tuNgay: "2026-01-01" } });
  assert.equal(m.status, 201, m.text);
  const r = await w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Của Đối Tác", customerPhone: "0912345679", services: [svc("ZA1", inDays(1), [], BON_KHACH)], paymentTerm: "PREPAID" } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${id}/gui-don`, { as: DT, body: {} })).status, 200);
  assert.equal((await w.call("POST", `/api/orders/${id}/payments`, { as: DT, body: { soTien: 1_000_000, hinhThuc: "CASH", nguoiThu: "toi" } })).status, 201);
  assert.equal((await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 1_000_000 }] } })).status, 201);
  return id;
}
const banLe = (w: W, as: string, ids: string[]) => w.call("POST", "/api/ledger/balances", { as, body: { orderIds: ids, banLe: true } });
const NO_700 = { tinh: "co", no: 700_000, thuHoTienMat: 0, nhan: "Đối tác nợ Tour Đảo", nhanThuHo: "Tour Đảo đã thu hộ tiền mặt" };

test("tiêu chí 10: Bán hàng, Quản trị, Quản trị hệ thống xem đơn ở tiêu chí 2 nhận số nợ 700.000 ₫ và KHÔNG nhận số bán lẻ của đơn đó; «Việc của tôi» (dấu xin số bán lẻ) vẫn nhận 1.000.000 ₫", async () => {
  const w = dung();
  const id = await donNo700(w);
  for (const nguoi of [A, ADM, SUP]) {
    const b = await balances(w, nguoi, [id]);
    assert.equal(b.status, 200, b.text);
    assert.equal(b.json.balances[id], undefined, `${nguoi}: không số bán lẻ của đơn đại lý`);
    assert.deepEqual(b.json.noDoiTac[id], NO_700, nguoi);
    assert.ok(!b.text.includes("phaiThu") && !b.text.includes("2000000") && !b.text.includes("1000000"), b.text);
    const v = await banLe(w, nguoi, [id]);
    assert.deepEqual([v.json.balances[id].phaiThu, v.json.balances[id].daThu, v.json.balances[id].conLai], [2_000_000, 1_000_000, 1_000_000], `${nguoi}: «Việc của tôi» giữ số khách còn phải trả`);
    assert.equal(v.json.noDoiTac, undefined, "xin số bán lẻ thì không kèm số nợ");
  }
});

test("tiêu chí 10: Kế toán thuần gửi dấu xin số bán lẻ cũng KHÔNG được số bán lẻ của đơn đại lý (ADR-0226 Đ3 giữ nguyên)", async () => {
  const w = dung();
  const id = await donNo700(w);
  for (const goi of [balances, banLe]) {
    const b = await goi(w, ACC, [id]);
    assert.equal(b.json.balances[id], undefined);
    assert.deepEqual(b.json.noDoiTac[id], NO_700);
    assert.ok(!b.text.includes("phaiThu"), b.text);
  }
});

test("tiêu chí 10: Hướng dẫn viên chỉ nhận số nợ ở đơn ĐANG phụ trách; Thực tập chỉ ở đơn của mình — đơn khác không nhận gì (phạm vi `money.view` + `order.terms.view` của từng đơn)", async () => {
  const w = dung();
  const id = await donNo700(w);
  const truoc = await balances(w, H, [id]);
  assert.deepEqual([truoc.json.balances, truoc.json.noDoiTac ?? {}], [{}, {}], "chưa phụ trách: không số nào");
  assert.equal((await w.call("PUT", `/api/orders/${id}/handler`, { as: ADM, body: { staffId: H } })).status, 200);
  const sau = await balances(w, H, [id]);
  assert.equal(sau.json.balances[id], undefined);
  assert.deepEqual(sau.json.noDoiTac[id], NO_700);
  assert.equal((await banLe(w, H, [id])).json.balances[id].conLai, 1_000_000, "«Việc của tôi» của hướng dẫn viên: số khách còn phải trả");
  const tt = await balances(w, INTERN, [id]);
  assert.deepEqual([tt.json.balances, tt.json.noDoiTac ?? {}], [{}, {}], "Thực tập: đơn của người khác không nhận gì");
});

test("tiêu chí 10: Đối tác chủ đơn nhận số nợ đơn mình (không số bán lẻ); Đối tác khác không nhận gì; tài khoản lai Bán hàng + Đối tác đi đường cũ (số bán lẻ, không số nợ)", async () => {
  const w = dung();
  const id = await donNo700(w);
  const chu = await balances(w, DT, [id]);
  assert.equal(chu.status, 200, chu.text);
  assert.equal(chu.json.balances[id], undefined);
  assert.deepEqual(chu.json.noDoiTac[id], NO_700);
  const khac = await balances(w, PARTNER, [id]);
  assert.deepEqual([khac.json.balances ?? {}, khac.json.noDoiTac ?? {}], [{}, {}], `Đối tác khác: ${khac.text}`);
  assert.ok(!khac.text.includes("700000"), khac.text);
  const lai = await balances(w, LAI, [id]);
  assert.equal(lai.json.balances[id].conLai, 1_000_000, "tài khoản lai: như cũ");
  assert.equal(lai.json.noDoiTac, undefined);
});

test("Đ3 mục 4: đơn đại lý chưa xác nhận hoặc đã huỷ ⇒ không số nợ, không số bán lẻ (cột để trống); đơn không phải đơn đại lý giữ số bán lẻ như cũ", async () => {
  const w = dung();
  const xn = await donNo700(w);
  datCo(w, "SERVICE", "ZA1", true);
  const nhap = await w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Của Đối Tác", customerPhone: "0912345679", services: [svc("ZA1", inDays(1), [], BON_KHACH)], paymentTerm: "PREPAID" } });
  assert.equal(nhap.status, 201, nhap.text);
  const cho = nhap.json.order.id as string; // đơn của Đối tác gửi lên, đang chờ văn phòng xác nhận
  assert.equal((await w.call("POST", `/api/orders/${cho}/gui-don`, { as: DT, body: {} })).status, 201);
  const le = await w.donKhachLeCu({ as: A, keToan: ACC, body: { customerName: "Khách Lẻ", customerPhone: "0912345671", services: [svc("ZB1", inDays(2))] } }) as string;
  const b = await balances(w, ADM, [xn, cho, le]);
  assert.deepEqual(Object.keys(b.json.noDoiTac), [xn]);
  assert.deepEqual(Object.keys(b.json.balances), [le], "đơn chờ xác nhận: không số nào; đơn khách lẻ kiểu cũ: số bán lẻ");
  assert.equal(b.json.balances[le].phaiThu, 600_000);
});
