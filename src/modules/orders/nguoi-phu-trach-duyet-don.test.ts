// ADR-0277 Đ1 (chủ duyệt 19/12/2026) — vé thông thường KHÔNG cần người phụ trách duyệt: thu hồi Đ1, Đ2 của ADR-0276 (bản 3.109), giữ Đ3 (thẻ Trang chủ nhận đơn ngay).
// Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs). Khung `setup()`: hai dịch vụ mẫu ZA1, ZB1 không có dòng cờ nào ⇒ «không cần kiểm vé» (cách đọc cờ của ADR-0136 Đ1).
// Ngày đi cách ≥ 3 ngày, không dựng lượt dưới hạn chốt. Luật thuần: src/shared/xac-nhan-don.test.ts, src/shared/dich-vu-kiem-ve.test.ts, src/shared/ban-hang-phu-trach.test.ts.
// (Tên tệp giữ từ ADR-0276 để các sổ đo giờ không phải đổi; nội dung nay là bài của ADR-0277 Đ1.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAU_BAO_GUI_DON } from "../../shared/gui-don-cau-bao.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, ADM, B, INTERN, PARTNER, SUP, datCo, inDays, lap, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";

const pty = (id: string) => `pty-${id}`;
const goi = (w: any, id: string, as: string, duong: string, body: unknown = {}) => w.call("POST", `/api/orders/${id}/${duong}`, { as, body });
const xacNhanThang = (w: any, id: string, as: string) => goi(w, id, as, "status", { status: "confirmed" });
const trangThai = (w: any, id: string) => w.q("SELECT status FROM orders WHERE id = ?", id)[0].status as string;
const chuO = (w: any, id: string) => w.q("SELECT party_id p FROM dsp_sales_owner WHERE order_id = ? AND valid_to_at IS NULL", id).map((r: any) => r.p) as string[];
const yeuCauMo = (w: any, id: string) => w.q("SELECT id FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", id).map((r: any) => r.id) as string[];
const loiMoi = (w: any, id: string) => w.q("SELECT invitee_party_id p, outcome o FROM dsp_sales_invite WHERE order_id = ? ORDER BY recorded_at, rowid", id).map((r: any) => [r.p, r.o]);
const quyet = (w: any, id: string, as: string, ketQua: string) =>
  goi(w, id, as, "quyet-dinh", { ketQua, yeuCauId: yeuCauMo(w, id)[0], updatedAt: w.q("SELECT updated_at u FROM orders WHERE id = ?", id)[0].u });
const choXacNhan = async (w: any, as: string) => ((await w.call("GET", "/api/orders/cho-xac-nhan", { as })).json.don as any[]).map((d) => d.orderId);
const theChuaCo = async (w: any, as: string) => ((await w.call("GET", "/api/orders/chua-co-ban-hang", { as })).json.don as any[]).map((d) => d.orderId);
const caiDat = (w: any, as: string, body: unknown) => w.call("POST", "/api/cai-dat/xac-nhan-don", { as, body });
const nhapTay = () => ({ kind: "manual", pickupChoice: "KHONG_DON", name: "Xe đưa đón riêng", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, departDate: inDays(3), items: [{ description: "Xe 7 chỗ", quantity: 1, unitPrice: 200000 }] });

test("Đ1 điểm 2, tiêu chí 1: Đối tác «Gửi đơn» dịch vụ KHÔNG có dòng cờ → đơn được xác nhận ngay (nhánh B), không mở yêu cầu; đơn có NGAY ở thẻ «Đơn chưa có người phụ trách» (ADR-0276 Đ3 giữ)", async () => {
  const w = setup();
  assert.equal(w.q("SELECT count(*) n FROM ord_service_confirm_flag")[0].n, 0, "khung không khai dòng cờ nào: đúng «vé thông thường»");
  const o = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  const r = await goi(w, o.id, PARTNER, "gui-don");
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.nhanh, "B");
  assert.equal(r.json.thongBao, CAU_BAO_GUI_DON.B);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(yeuCauMo(w, o.id), []);
  assert.equal(w.q("SELECT count(*) n FROM ord_confirm_request WHERE order_id = ?", o.id)[0].n, 0, "không qua bước chờ");
  assert.deepEqual(chuO(w, o.id), [], "Đối tác gửi: ô người phụ trách trống");
  for (const as of [A, B, ADM, SUP]) {
    assert.ok(!(await choXacNhan(w, as)).includes(o.id), `${as}: đơn không nằm ở danh sách chờ xác nhận`);
    assert.ok((await theChuaCo(w, as)).includes(o.id), `${as}: đơn ở thẻ chưa có người phụ trách NGAY, không chờ 15 phút`);
  }
});

test("Đ1 điểm 1: dịch vụ nhập tay không cần kiểm vé — nhân viên xác nhận thẳng được, kể cả khi công tắc tự kiểm vé Tắt", async () => {
  const w = setup();
  assert.equal((await w.call("POST", "/api/cai-dat/nhap-tay", { as: SUP, body: { batNhapTay: true } })).status, 200); // ADR-0061: nhập tay mặc định tắt
  assert.equal((await caiDat(w, SUP, { tuXacNhanNoiBo: false })).status, 200);
  const o = await lap(w, A, [nhapTay()]);
  const r = await xacNhanThang(w, o.id, A);
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(yeuCauMo(w, o.id), []);
});

test("Đ1 điểm 5, tiêu chí 4: dịch vụ được gạt bật «Cần kiểm vé» → Đối tác gửi thì đơn chờ, nhân viên phải «Gửi kiểm vé»; «Còn vé» → đã xác nhận, người bấm là người phụ trách; «Hết vé» → đã huỷ, lý do Hết chỗ", async () => {
  const w = setup();
  datCo(w, "SERVICE", "ZA1", true);
  const o = await lap(w, PARTNER, [svc("ZA1", inDays(3))]);
  const r = await goi(w, o.id, PARTNER, "gui-don");
  assert.deepEqual([r.status, r.json.nhanh, r.json.thongBao], [201, "A", CAU_BAO_GUI_DON.A], r.text);
  assert.equal(trangThai(w, o.id), "draft");
  assert.ok((await choXacNhan(w, B)).includes(o.id));
  assert.equal((await quyet(w, o.id, B, "CON_VE")).status, 200);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(chuO(w, o.id), [pty(B)], "ADR-0142 Đ4: ai bấm «Còn vé» người đó phụ trách");
  // Đơn trộn một vé thông thường + một vé gạt bật ⇒ cả đơn phải chờ.
  const tron = await lap(w, PARTNER, [svc("ZB1", inDays(3)), svc("ZA1", inDays(3))]);
  assert.deepEqual([(await goi(w, tron.id, PARTNER, "gui-don")).status], [201]);
  const h = await quyet(w, tron.id, B, "HET_VE");
  assert.equal(h.status, 200, h.text);
  assert.equal(trangThai(w, tron.id), "cancelled");
  assert.deepEqual(w.q("SELECT reason_code c FROM ord_cancel_reason WHERE order_id = ?", tron.id).map((x: any) => x.c), ["HET_CHO"]);
  // Nhân viên văn phòng với vé gạt bật: «Xác nhận đơn» bị từ chối, phải «Gửi kiểm vé».
  const nv = await lap(w, A, [svc("ZA1", inDays(3))]);
  const x = await xacNhanThang(w, nv.id, A);
  assert.deepEqual([x.status, x.json.error?.code], [409, "confirm_request_required"], x.text);
  assert.equal((await goi(w, nv.id, A, "gui-xac-nhan")).status, 201);
});

test("Đ1 điểm 3, tiêu chí 8: Thực tập tự xác nhận được đơn mình lập với dịch vụ không cần kiểm vé (như trước 3.109)", async () => {
  const w = setup();
  const o = await lap(w, INTERN, [svc("ZB1", inDays(3))]);
  assert.equal((await w.call("GET", `/api/orders/${o.id}`, { as: INTERN })).json.xacNhan.canXacNhan, false, "khối xác nhận: không phải gửi chờ");
  const r = await xacNhanThang(w, o.id, INTERN);
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(yeuCauMo(w, o.id), []);
  assert.deepEqual(chuO(w, o.id), []);
});

test("Đ1 điểm 4, tiêu chí 5: nhân viên bấm «Xác nhận đơn» không mời ai → đơn đã xác nhận, ô người phụ trách TRỐNG, đơn vào thẻ; công tắc tự kiểm vé Tắt không đổi điều này", async () => {
  const w = setup();
  for (const as of [A, ADM, SUP]) {
    const o = await lap(w, as, [svc("ZB1", inDays(3))]);
    const r = await xacNhanThang(w, o.id, as);
    assert.equal(r.status, 200, `${as}: ${r.text}`);
    assert.equal(trangThai(w, o.id), "confirmed");
    assert.deepEqual(chuO(w, o.id), [], `${as}: bấm xác nhận không làm người bấm thành người phụ trách`);
    assert.deepEqual(loiMoi(w, o.id), []);
    assert.ok((await theChuaCo(w, B)).includes(o.id), `${as}: đơn không ai phụ trách vào thẻ ngay`);
  }
  // Cửa «Gửi đơn» của Quản trị hệ thống với đơn mình lập: nhánh B, ô cũng trống.
  const s = await lap(w, SUP, [svc("ZB1", inDays(3))]);
  const rs = await goi(w, s.id, SUP, "gui-don");
  assert.deepEqual([rs.status, rs.json.nhanh], [200, "B"], rs.text);
  assert.deepEqual(chuO(w, s.id), []);
  // Công tắc «Nhân viên tự kiểm vé đơn mình lập» Tắt: vé thông thường vẫn xác nhận thẳng (công tắc chỉ nói về đơn ĐANG CHỜ kiểm vé — ADR-0136 Đ5).
  assert.equal((await caiDat(w, SUP, { tuXacNhanNoiBo: false })).status, 200);
  const t = await lap(w, A, [svc("ZB1", inDays(3))]);
  assert.equal((await xacNhanThang(w, t.id, A)).status, 200);
  assert.deepEqual(chuO(w, t.id), []);
});

test("Đ1 điểm 4: người phụ trách chỉ có theo ADR-0142 — Bán hàng tự mời mình thì thành người phụ trách ngay; mời người khác thì lời mời mở, chờ người đó nhận", async () => {
  const w = setup();
  const tu = await lap(w, A, [svc("ZB1", inDays(3))], { banHangMoiStaffId: A });
  assert.equal((await xacNhanThang(w, tu.id, A)).status, 200);
  assert.deepEqual(chuO(w, tu.id), [pty(A)]);
  const moi = await lap(w, A, [svc("ZB1", inDays(3))], { banHangMoiStaffId: B });
  assert.equal((await xacNhanThang(w, moi.id, A)).status, 200);
  assert.deepEqual(chuO(w, moi.id), [], "đã mời đồng nghiệp: chưa ai phụ trách tới khi người đó nhận");
  assert.deepEqual(loiMoi(w, moi.id), [[pty(B), null]]);
  assert.ok((await theChuaCo(w, B)).includes(moi.id), "ADR-0276 Đ3: đơn đang có người được mời cũng vào thẻ ngay");
  assert.equal((await goi(w, moi.id, B, "ban-hang/nhan")).status, 200);
  assert.deepEqual(chuO(w, moi.id), [pty(B)]);
});

test("Đ1 điểm 7, tiêu chí 9: dòng «không cần» đã ghi từ trước vẫn có hiệu lực (thắng dòng «cần» của nhóm); đơn đang chờ vẫn chờ tới khi có người quyết, hoặc người lập «Rút lại» rồi gửi lại", async () => {
  const w = setup();
  // Dòng «không cần» ghi rõ của ZB1 (như dòng Quản trị hệ thống gạt tắt trong lúc 3.109 chạy), rồi cả nhóm của ZB1 được gạt bật: dòng riêng thắng dòng nhóm.
  const at = "2026-12-18T08:00:00.000Z";
  w.sqlite.prepare("INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) VALUES ('khong-can-zb1', 'SERVICE', 'ZB1', 0, ?, ?, ?)").run(at, at, at);
  const nhom = (await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Nhóm thử ADR-0277" } })).json.group;
  assert.equal((await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZB1", "ZA1"], groupCode: nhom.code } })).status, 200);
  assert.equal((await caiDat(w, SUP, { pham: "GROUP", ma: nhom.code, canXacNhan: true })).status, 200);
  const mien = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  const rm = await goi(w, mien.id, PARTNER, "gui-don");
  assert.deepEqual([rm.status, rm.json.nhanh], [200, "B"], rm.text);
  // ZA1 đi theo nhóm (đang «cần») ⇒ đơn chờ. Nhóm được gạt tắt sau đó: đơn ĐANG CHỜ vẫn chờ.
  const cho = await lap(w, PARTNER, [svc("ZA1", inDays(3))]);
  assert.equal((await goi(w, cho.id, PARTNER, "gui-don")).status, 201);
  assert.equal((await caiDat(w, SUP, { pham: "GROUP", ma: nhom.code, canXacNhan: false })).status, 200);
  assert.equal(yeuCauMo(w, cho.id).length, 1, "đơn đang chờ không tự được xác nhận khi cờ đổi");
  assert.equal(trangThai(w, cho.id), "draft");
  assert.ok((await choXacNhan(w, B)).includes(cho.id));
  assert.equal((await goi(w, cho.id, PARTNER, "rut-xac-nhan")).status, 200);
  const lai = await goi(w, cho.id, PARTNER, "gui-don");
  assert.deepEqual([lai.status, lai.json.nhanh], [200, "B"], "rút lại rồi gửi lại: nay không cần kiểm vé nên được xác nhận ngay");
});

test("Đ1 điểm 8, tiêu chí 9: vé và nhóm chưa có dòng cờ là «không cần» — máy chủ không trả dòng nào; gửi «không cần» không ghi gì, gạt BẬT thì ghi ngay một dòng «cần»", async () => {
  const w = setup();
  const dau = await w.call("GET", "/api/cai-dat/xac-nhan-don", { as: SUP });
  assert.equal(dau.status, 200, dau.text);
  assert.deepEqual(dau.json.dongCo, [], "chưa ai gạt: không có dòng cờ — màn hiện công tắc Tắt, chữ «Mặc định: không cần kiểm» (src/shared/dich-vu-kiem-ve.test.ts)");
  const tat = await caiDat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: false });
  assert.equal(tat.status, 200, tat.text);
  assert.equal(w.q("SELECT count(*) n FROM ord_service_confirm_flag")[0].n, 0, "gửi «không cần» cho vé đang không cần: đúng trạng thái hiệu lực, không ghi dòng");
  const bat = await caiDat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: true });
  assert.equal(bat.status, 200, bat.text);
  assert.deepEqual(bat.json.dongCo.map((d: any) => [d.pham, d.ma, d.canXacNhan]), [["SERVICE", "ZA1", true]], "gạt bật một lần là có dòng «cần»");
});

test("tiêu chí 2 (ghi lại hành vi đang có, ADR-0045): Đối tác gửi đơn vé thông thường, đơn chưa có Hướng dẫn viên → Bán hàng có tin «Có đơn mới <mã>, chưa có Hướng dẫn viên» ở ngăn «Của tôi»; Kế toán không có", async () => {
  const w = setup();
  const o = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  assert.equal((await goi(w, o.id, PARTNER, "gui-don")).status, 200);
  const cuaDon = (res: any) => res.json.tin.filter((t: any) => t.maDon === o.orderCode);
  for (const as of [A, B]) {
    const hop = await w.call("GET", "/api/thong-bao?ngan=cua-toi", { as });
    assert.equal(hop.status, 200, hop.text);
    const tin = cuaDon(hop).filter((t: any) => t.loai === "cho_nhan");
    assert.equal(tin.length, 1, `${as}: ${JSON.stringify(cuaDon(hop))}`);
    assert.equal(tin[0].cau, `Có đơn mới ${o.orderCode}, chưa có Hướng dẫn viên`, as);
    assert.equal(tin[0].cuaToi, true, as);
    assert.ok(!cuaDon(hop).some((t: any) => t.loai === "cho_xac_nhan"), `${as}: không còn tin «đang chờ xác nhận» cho vé thông thường`);
  }
  const keToan = await w.call("GET", "/api/thong-bao?ngan=cua-toi", { as: ACC });
  assert.equal(keToan.status, 200, keToan.text);
  assert.deepEqual(cuaDon(keToan).filter((t: any) => t.loai === "cho_nhan"), [], "Kế toán không giữ ô nhận đơn nên không có tin này");
});
