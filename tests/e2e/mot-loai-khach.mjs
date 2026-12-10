// ADR-0250 (kế hoạch bản 3, Task 9 bước 1): sáu điều «Xong khi» của lát A (bản thiết kế 2026-12-07-mot-loai-khach-doi-tac-design.md) qua HTTP thật, đúng các giá trị
// của bản thiết kế («Chị Lan, 0905 000 111»; «John, +61 412 345 678»), cộng ca «đơn khách lẻ kiểu cũ» mở ra y như cũ sau khi hồ sơ của nó thành đối tác.
// Dùng salesA / kế toán (không đổi tài khoản dùng chung). Hai số cố định của bản thiết kế: kịch bản chạy trên D1 tạm (run.mjs dựng mới) — chạy lẻ lại trên máy chủ
// có sẵn thì ca 2, 6 thấy hồ sơ của lần trước (không phải lỗi Nền tảng).
import assert from "node:assert/strict";
import { ACCOUNTS, call, donKhachLeCu, ensureFakeCatalog, orderInput, randomPhone, session, sql, sqlRows } from "./lib.mjs";
import { orderConfirm } from "../../src/modules/orders/chang-hanh-khach-repo.ts";

await ensureFakeCatalog();
const SALES = await session(ACCOUNTS.salesA);
const KT = await session(ACCOUNTS.accountant);
const vaiMo = async (id) => (await sqlRows(`SELECT role_type_code AS c FROM pty_party_role WHERE party_id = '${id}' AND valid_to_date IS NULL ORDER BY c`)).map((r) => r.c);
const hoSoMangSo = async (so) => (await sqlRows(`SELECT DISTINCT p.id FROM pty_party p JOIN pty_contact_point c ON c.party_id = p.id
  WHERE p.party_kind = 'PERSON' AND c.contact_kind_code = 'PHONE' AND c.valid_to_date IS NULL AND c.value_normalized = '${so}'`)).map((r) => r.id);

// 1) Không chọn đối tác, bấm lưu ⇒ không lưu, «Chọn đối tác cho đơn.»
const ten1 = `Không Đối Tác ${Date.now()}`;
let r = await call(SALES, "POST", "/api/orders", orderInput({ customerName: ten1, newBooker: undefined }));
assert.deepEqual([r.status, r.body.error?.message], [400, "Chọn đối tác cho đơn."], JSON.stringify(r.body));
assert.equal(Number((await sqlRows(`SELECT count(*) AS n FROM orders WHERE customer_name = '${ten1}'`))[0].n), 0);
console.log("✓ 1. lưu không đối tác ⇒ 400 «Chọn đối tác cho đơn.»");

// 2) «Chị Lan, 0905 000 111» (số chưa có hồ sơ) ⇒ hồ sơ mang «Khách lẻ»; đơn ghi bên đặt (đối tác) Chị Lan; hoa hồng dự kiến theo cấp gán cho «Khách lẻ»
assert.deepEqual(await hoSoMangSo("0905000111"), [], "tiền đề: số chưa có hồ sơ");
r = await call(SALES, "POST", "/api/orders", orderInput({ customerName: "Chị Lan", customerPhone: "0905 000 111", newBooker: { fullName: "Chị Lan", phone: "0905 000 111" } }));
assert.equal(r.status, 201, JSON.stringify(r.body));
const lan = r.body.order;
assert.ok(lan.bookerPartyId);
assert.deepEqual(await vaiMo(lan.bookerPartyId), ["LD_MUA_MOI"], "Danh bạ: hồ sơ Chị Lan mang loại dành cho người mua mới");
const hsLan = (await call(SALES, "GET", `/api/parties/${lan.bookerPartyId}`)).body.party;
assert.deepEqual([hsLan.displayName, hsLan.primaryPhone], ["Chị Lan", "0905000111"]);
const ctLan = (await call(SALES, "GET", `/api/orders/${lan.id}`)).body.order;
assert.deepEqual([ctLan.bookerName, ctLan.bookerLaDoiTac], ["Chị Lan", true], "trang đơn: «Bên đặt (đối tác): Chị Lan»");
const tmLan = await call(SALES, "GET", `/api/orders/${lan.id}/thuong-mai`);
assert.equal(tmLan.status, 200, JSON.stringify(tmLan.body));
assert.deepEqual([tmLan.body.vanPhong.duKien, tmLan.body.vanPhong.nguoiHuong?.ten], [true, "Chị Lan"]);
assert.ok(tmLan.body.vanPhong.dong.every((d) => d.muc !== null && d.hoaHong !== null), "hoa hồng dự kiến có mức");
const mucCap = (await sqlRows(`SELECT r.id FROM prc_role_tier g JOIN prc_commission_rule r ON r.target_tier_code = g.tier_code AND r.scope = 'ALL' AND r.valid_to_date IS NULL
  WHERE g.role_type_code = 'LD_MUA_MOI' AND g.valid_to_date IS NULL`)).map((x) => x.id);
assert.equal(mucCap.length, 1, "tiền đề: loại «Khách lẻ» có đúng một cấp, một mức mọi dịch vụ");
const xLan = await call(SALES, "POST", `/api/orders/${lan.id}/status`, { status: "confirmed" });
assert.equal(xLan.status, 200, JSON.stringify(xLan.body));
assert.deepEqual((await sqlRows(`SELECT commission_status AS s, commission_rule_id AS m FROM ord_service_terms WHERE order_id = '${lan.id}'`)).map((t) => [t.s, t.m]), [["SET", mucCap[0]]],
  "bản chụp lúc xác nhận lấy đúng mức của cấp gán cho «Khách lẻ»");
console.log("✓ 2. Chị Lan, 0905 000 111 ⇒ hồ sơ «Khách lẻ», bên đặt (đối tác), hoa hồng theo cấp của loại");

// 3) Số đã có đúng một hồ sơ chỉ mang vai «Khách hàng» ⇒ dùng lại, thêm «Khách lẻ», không hồ sơ thứ hai; đơn khách lẻ cũ của hồ sơ này mở ra y như cũ
const soCu = randomPhone();
const hsCu = await call(SALES, "POST", "/api/parties", { kind: "PERSON", fullName: "Anh Ba Khách Cũ", contacts: [{ kind: "PHONE", value: soCu }] });
assert.equal(hsCu.status, 201, JSON.stringify(hsCu.body));
const kh = hsCu.body.party.id;
const nay = new Date().toISOString();
if (!(await vaiMo(kh)).includes("CUSTOMER")) {
  await sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${crypto.randomUUID()}', '${kh}', 'CUSTOMER', '2020-01-01', '${nay}', '${nay}')`);
}
assert.deepEqual(await vaiMo(kh), ["CUSTOMER"], "tiền đề: hồ sơ chỉ mang vai «Khách hàng»");
// Đơn khách lẻ đã xác nhận TRƯỚC bản 3 của chính hồ sơ này (dấu 0): dựng bằng SQL — lập qua route nay đã gắn «Khách lẻ» cho hồ sơ
const cu = await donKhachLeCu(SALES, KT, { customerName: "Anh Ba Khách Cũ", customerPhone: soCu });
await sql(`UPDATE orders SET booker_party_id = '${kh}' WHERE id = '${cu}'`);
const nhinDonCu = async () => {
  const bn = await call(SALES, "GET", `/api/orders/${cu}/receipt`);
  const cn = await call(KT, "GET", `/api/orders/${cu}/cong-no-dai-ly`);
  const ct = await call(SALES, "GET", `/api/orders/${cu}`);
  const ve = await call(SALES, "GET", `/api/ve/don/${cu}`);
  return { bn: [bn.status, bn.body.receipt?.mau], cn: [cn.status, cn.body.error?.code], doiTac: ct.body.order?.bookerLaDoiTac, ve: [ve.status, ve.body.veTourDaoMoSom] };
};
const truoc = await nhinDonCu();
assert.deepEqual(truoc.bn, [200, "noi_bo"], JSON.stringify(truoc));
assert.deepEqual(truoc.cn, [409, "khong_phai_don_dai_ly"], JSON.stringify(truoc));
assert.equal(truoc.doiTac, false);
r = await call(SALES, "POST", "/api/orders", orderInput({ customerName: "Anh Ba", customerPhone: soCu, newBooker: { fullName: "Anh Ba", phone: soCu } }));
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.deepEqual([r.body.order.bookerPartyId, r.body.bookerReused], [kh, true], "dùng lại hồ sơ cũ");
assert.deepEqual(await vaiMo(kh), ["CUSTOMER", "LD_MUA_MOI"], "hồ sơ có thêm «Khách lẻ»");
assert.deepEqual(await hoSoMangSo(soCu), [kh], "không sinh hồ sơ thứ hai");
const sau = await nhinDonCu();
assert.deepEqual(sau, truoc, "đơn khách lẻ cũ mở ra y như cũ: mẫu biên nhận nội bộ, không phiếu công nợ, không thành đơn đối tác, vé như cũ");
console.log("✓ 3. số trùng hồ sơ «Khách hàng» ⇒ dùng lại + «Khách lẻ»; đơn khách lẻ cũ của hồ sơ này y như cũ");

// 4) Chọn hồ sơ của một nhân viên ⇒ bị từ chối, đúng câu
const nv = (await sqlRows(`SELECT party_id AS p FROM staff WHERE phone = '${ACCOUNTS.salesB.phone}'`))[0].p;
assert.ok(nv, "tiền đề: tài khoản salesB có hồ sơ");
r = await call(SALES, "POST", "/api/orders", orderInput({ bookerPartyId: nv }));
assert.deepEqual([r.status, r.body.error?.code, r.body.error?.message], [409, "ben_dat_noi_bo", "Hồ sơ này là nhân viên Tour Đảo nên không đứng tên đơn được. Chọn đối tác khác."]);
console.log("✓ 4. hồ sơ nhân viên ⇒ 409, đúng câu");

// 5) Nháp không bên đặt: gọi thẳng máy chủ xác nhận ⇒ 409; chạy thẳng câu xác nhận trong cơ sở dữ liệu ⇒ không dòng nào đổi
r = await call(SALES, "POST", "/api/orders", orderInput());
assert.equal(r.status, 201, JSON.stringify(r.body));
const nhap = r.body.order.id;
await sql(`UPDATE orders SET booker_party_id = NULL WHERE id = '${nhap}'`); // nháp cũ (trước bản 3) chưa có đối tác
const x5 = await call(SALES, "POST", `/api/orders/${nhap}/status`, { status: "confirmed" });
assert.deepEqual([x5.status, x5.body.error?.code], [409, "don_chua_co_doi_tac"], JSON.stringify(x5.body));
const u = (await sqlRows(`SELECT updated_at AS u FROM orders WHERE id = '${nhap}'`))[0].u;
const cau = orderConfirm({ prepare: (s) => ({ bind: (...a) => ({ s, a }) }) }, nhap, new Date().toISOString(), "2000-01-01", "2100-12-31", "2000-01-01 00:00", u);
const giaTri = (v) => (v === null ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const cauChu = cau.s.replace(/\?(\d+)/g, (_, i) => giaTri(cau.a[Number(i) - 1]));
const doi = await sqlRows(`${cauChu.trim().replace(/;$/, "")} RETURNING id`);
assert.deepEqual(doi, [], "câu xác nhận không đổi dòng nào");
assert.equal((await sqlRows(`SELECT status FROM orders WHERE id = '${nhap}'`))[0].status, "draft");
console.log("✓ 5. nháp không bên đặt: route 409, câu xác nhận trong cơ sở dữ liệu 0 dòng");

// 6) «John, +61 412 345 678» ⇒ lưu được, có hồ sơ; gõ lại đúng số đó ở đơn sau ⇒ dùng lại hồ sơ cũ
assert.deepEqual(await hoSoMangSo("+61412345678"), [], "tiền đề: số chưa có hồ sơ");
r = await call(SALES, "POST", "/api/orders", orderInput({ customerName: "John", newBooker: { fullName: "John", phone: "+61 412 345 678" } }));
assert.equal(r.status, 201, JSON.stringify(r.body));
const john = r.body.order.bookerPartyId;
assert.ok(john);
assert.equal((await call(SALES, "GET", `/api/parties/${john}`)).body.party.primaryPhone, "+61412345678");
r = await call(SALES, "POST", "/api/orders", orderInput({ customerName: "John", newBooker: { fullName: "John", phone: "+61 412 345 678" } }));
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.deepEqual([r.body.order.bookerPartyId, r.body.bookerReused], [john, true], "đơn sau dùng lại hồ sơ cũ");
assert.deepEqual(await hoSoMangSo("+61412345678"), [john]);
console.log("✓ 6. John, +61 412 345 678 ⇒ có hồ sơ; gõ lại cùng số ⇒ dùng lại");

// Nhật ký không lộ số (khuôn booker.mjs)
const nk = await sqlRows(`SELECT detail FROM audit_log WHERE target_id IN ('${lan.bookerPartyId}', '${kh}', '${john}')`);
assert.ok(nk.every((a) => !/0905000111|412345678|\+61/.test(String(a.detail ?? ""))), "nhật ký không chứa số điện thoại");
console.log("✓ nhật ký không lộ số điện thoại");
