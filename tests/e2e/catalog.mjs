import assert from "node:assert/strict";
import { ACCOUNTS, BASE as B, call, login, randomPhone, session, sqlRows, vnDate } from "./lib.mjs";
// ADR-0242 (chủ duyệt 7/12): Nền tảng là nguồn DUY NHẤT của danh mục dịch vụ — không còn đọc Google Sheet. Kịch bản này (viết lại theo kế hoạch 2026-12-07 T6) không cần mạng:
//   thêm / sửa / xoá trên API thật; route ghi đè giá cũ và «Đồng bộ ngay» trả 410; Cron không chạm danh mục; quyền; danh mục cho form lập đơn (Đối tác, Thực tập); nhóm dịch vụ.
// Mã dịch vụ do máy cấp (DV_ + 8 chữ hoa) nên không đụng mã giả của kịch bản khác (ZE*, ZT*, ZH*…).
const ADMIN = await session(ACCOUNTS.admin), SALES = await session(ACCOUNTS.salesA);
const TOAN_QUYEN = await session(ACCOUNTS.superAdmin);
const ACCOUNTANT = await session(ACCOUNTS.accountant);
const vnd = (n) => n.toLocaleString("vi-VN");
const phai = (r, status, nhan) => { assert.equal(r.status, status, `${nhan}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
const than = (ghiDe = {}) => ({
  ten: "Lặn biển Hòn Mun (e2e)",
  donVi: "perPax",
  gia: { adult: 900000, child: 600000, senior: null, infant: null },
  ghiChu: { child: "Từ 6 đến 11 tuổi", senior: null, infant: null },
  phiDon: { moiKhach: 50000, xeRieng: null },
  moTa: "Lặn ngắm san hô cùng hướng dẫn viên.",
  ...ghiDe,
});

assert.equal((await call(null, "GET", "/api/catalog")).status, 401);
for (const [m, p, body] of [["GET", "/api/catalog/admin"], ["POST", "/api/catalog", than()], ["PUT", "/api/catalog/ZE1", { ...than(), expectedUpdatedAt: "x" }], ["POST", "/api/catalog/sync", {}], ["PATCH", "/api/catalog/ZE1", {}], ["DELETE", "/api/catalog/ZE1/override"]]) {
  assert.equal((await call(SALES, m, p, body ?? {})).status, 403, `${m} ${p} phải cấm với Bán hàng`);
}
console.log("✓ chưa đăng nhập 401; Bán hàng 403 ở mọi route quản trị danh mục (kể cả thêm / sửa)");

// --- (1) Thêm dịch vụ (ADR-0242 Đ2.1)
assert.equal((await call(ADMIN, "POST", "/api/catalog", than({ donVi: "perDay" }))).status, 400, "đơn vị lạ ⇒ 400");
assert.equal((await call(ADMIN, "POST", "/api/catalog", than({ gia: { adult: -5 } }))).status, 400, "giá âm ⇒ 400");
let r = await call(ADMIN, "POST", "/api/catalog", than());
const moi = phai(r, 201, "thêm dịch vụ").item;
const MA = moi.code;
assert.match(MA, /^DV_[A-Z]{8}$/);
assert.deepEqual([moi.name, moi.hidden, moi.inSheet], ["Lặn biển Hòn Mun (e2e)", false, true]);
let items = phai(await call(SALES, "GET", "/api/catalog"), 200, "danh mục văn phòng").items;
let dong = items.find((i) => i.code === MA);
assert.ok(dong, "dịch vụ mới có trong danh mục lập đơn");
assert.deepEqual(dong.prices, { adult: 900000, child: 600000, senior: null, infant: null });
assert.equal(dong.notes.child, "Từ 6 đến 11 tuổi");
assert.deepEqual(await sqlRows(`SELECT per_pax_price, private_price FROM v_ctl_service_transfer_price WHERE catalog_code = '${MA}'`), [{ per_pax_price: 50000, private_price: null }]);
const [nkThem] = await sqlRows(`SELECT staff_id, detail FROM audit_log WHERE action = 'catalog_item_created' AND target_id = '${MA}'`);
assert.ok(nkThem && nkThem.staff_id && /900\.000 ₫/.test(nkThem.detail), JSON.stringify(nkThem));
const raw = JSON.stringify(items);
assert.ok(!raw.includes("sheetPrices") && !raw.includes("override"), "danh mục lập đơn không lộ cột quản trị");
console.log(`✓ thêm ${MA}: 201, có trong danh mục lập đơn đúng giá, giá gốc phí đưa đón một dòng, nhật ký «Thêm dịch vụ»`);

// --- (2) Sửa dịch vụ + khoá lạc quan (ADR-0242 Đ2.2, Đ2.5)
r = await call(ADMIN, "PUT", `/api/catalog/${MA}`, { ...than({ ten: "Lặn biển Hòn Mun VIP (e2e)", gia: { adult: 950000, child: 600000 } }), expectedUpdatedAt: moi.updatedAt });
const sua = phai(r, 200, "sửa dịch vụ").item;
assert.equal(sua.code, MA, "không đổi mã");
assert.equal(sua.prices.adult, 950000);
dong = phai(await call(SALES, "GET", "/api/catalog/for-order"), 200, "danh mục lập đơn").items.find((i) => i.code === MA);
assert.deepEqual([dong.name, dong.prices.adult], ["Lặn biển Hòn Mun VIP (e2e)", 950000], "đơn mới thấy tên, giá mới");
const [nkSua] = await sqlRows(`SELECT detail FROM audit_log WHERE action = 'catalog_item_updated' AND target_id = '${MA}'`);
assert.match(nkSua.detail, new RegExp(`giá người lớn ${vnd(900000).replace(/\./g, "\\.")} ₫ → ${vnd(950000).replace(/\./g, "\\.")} ₫`));
r = await call(TOAN_QUYEN, "PUT", `/api/catalog/${MA}`, { ...than({ gia: { adult: 100 } }), expectedUpdatedAt: moi.updatedAt });
assert.equal(r.status, 409, JSON.stringify(r.body));
assert.deepEqual(r.body.error, { code: "stale", message: "Dịch vụ vừa được người khác sửa. Tải lại rồi thử lại." });
assert.equal(phai(await call(ADMIN, "GET", "/api/catalog/admin"), 200, "màn quản trị").items.find((i) => i.code === MA).prices.adult, 950000, "lần sửa thua khoá không ghi");
console.log("✓ sửa: giá, tên mới vào danh mục lập đơn; nhật ký trước → sau; lần sửa cùng mốc cũ ⇒ 409 stale, không ghi");

// --- (3) Đơn đã lập giữ giá đã chụp; đơn mới giá mới (ADR-0242 Đ2.4)
r = await call(SALES, "POST", "/api/orders", {
  customerName: "Khách Danh Mục Nền Tảng", customerPhone: "0901 111 333",
  services: [{ kind: "catalog", catalogCode: MA, pax: { adult: 1 }, catalogPriceSeen: { adult: 950000 }, departDate: vnDate(7) }],
});
const donCu = phai(r, 201, "lập đơn giá cũ").order;
const sua2 = phai(await call(ADMIN, "PUT", `/api/catalog/${MA}`, { ...than({ ten: "Lặn biển Hòn Mun VIP (e2e)", gia: { adult: 990000, child: 600000 } }), expectedUpdatedAt: sua.updatedAt }), 200, "sửa giá lần hai").item;
const lai = phai(await call(SALES, "GET", `/api/orders/${donCu.id}`), 200, "mở lại đơn cũ").order;
assert.equal(lai.services.flatMap((s) => s.items)[0].unitPrice, 950000, "đơn đã lập giữ giá đã chụp");
console.log("✓ đơn đã lập giữ giá cũ sau khi sửa giá");

// --- (4) Route cũ: ghi đè giá ⇒ 410 trang_cu; «Đồng bộ ngay» ⇒ 410 da_ngung (ADR-0242 Đ1.2, Đ2.3)
for (const [m, p, body] of [["PATCH", `/api/catalog/${MA}`, { prices: { adult: 1 } }], ["POST", `/api/catalog/${MA}/ack`, {}], ["DELETE", `/api/catalog/${MA}/override`, undefined]]) {
  r = await call(ADMIN, m, p, body);
  assert.equal(r.status, 410, `${m} ${p}: ${JSON.stringify(r.body)}`);
  assert.deepEqual(r.body.error, { code: "trang_cu", message: "Trang đã cũ, hãy tải lại." });
}
r = await call(ADMIN, "POST", "/api/catalog/sync", { force: true });
assert.equal(r.status, 410, JSON.stringify(r.body));
assert.equal(r.body.error.code, "da_ngung");
console.log("✓ ba route ghi đè giá cũ ⇒ 410 trang_cu; «Đồng bộ ngay» ⇒ 410 da_ngung");

// --- (5) Cron (giả lập) không chạm danh mục, không ghi nhật ký đồng bộ (ADR-0242 Đ1.2)
const chup = async () => JSON.stringify(await sqlRows("SELECT code, name, unit, price_adult, price_child, in_sheet, updated_at FROM catalog_item ORDER BY code"));
const [{ n: dongBoTruoc }] = await sqlRows("SELECT count(*) AS n FROM audit_log WHERE action = 'catalog_synced'");
const truocCron = await chup();
const cron = await fetch(B + "/__scheduled?cron=*/15+*+*+*+*");
assert.equal(cron.status, 200);
await new Promise((res) => setTimeout(res, 3000));
assert.equal(await chup(), truocCron, "Cron không đổi dòng danh mục nào");
assert.equal((await sqlRows("SELECT count(*) AS n FROM audit_log WHERE action = 'catalog_synced'"))[0].n, dongBoTruoc, "Cron không ghi nhật ký đồng bộ");
console.log("✓ Cron không chạm danh mục");

// --- (6) Đối tác và Thực tập đọc danh mục CHỈ-ĐỌC để lập đơn (ADR-0028 điều 2–4; ADR-0033): cùng nội dung như nhân viên; route quản trị vẫn cấm.
const newAccount = async (body) => {
  const res = await call(TOAN_QUYEN, "POST", "/api/staff", { taoHoSoMoi: true, fullName: `Xem danh mục ${randomPhone().slice(-4)}`, phone: randomPhone(), ...body });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return (await login(res.body.staff.phone, res.body.pin)).cookie;
};
const PARTNER = await newAccount({ roles: ["COLLABORATOR"] }), INTERN = await newAccount({ roles: ["INTERN"] }), FIELD_ONLY = await newAccount({ permissions: ["FIELD"] });
items = phai(await call(SALES, "GET", "/api/catalog"), 200, "danh mục văn phòng").items;
for (const [who, label] of [[PARTNER, "Đối tác"], [INTERN, "Thực tập"]]) {
  const res = await call(who, "GET", "/api/catalog/for-order");
  assert.equal(res.status, 200, `${label}: ${JSON.stringify(res.body)}`);
  assert.deepEqual(res.body.items.map((i) => i.code), items.map((i) => i.code), `${label} thấy đúng danh sách như nhân viên bán hàng`);
  assert.equal((await call(who, "GET", "/api/catalog")).status, 403, `${label}: GET /api/catalog (cổng office) phải 403`);
  for (const [m, pth, body] of [["GET", "/api/catalog/admin"], ["POST", "/api/catalog", than()], ["PUT", `/api/catalog/${MA}`, { ...than(), expectedUpdatedAt: sua2.updatedAt }], ["POST", "/api/catalog/sync", {}]]) {
    assert.equal((await call(who, m, pth, body ?? {})).status, 403, `${label}: ${m} ${pth} vẫn phải cấm`);
  }
}
assert.equal((await call(ACCOUNTANT, "GET", "/api/catalog/for-order")).status, 403, "Kế toán không lập đơn → 403");
assert.equal((await call(ACCOUNTANT, "GET", "/api/catalog")).status, 200, "Kế toán (văn phòng) vẫn đọc GET /api/catalog");
assert.equal((await call(FIELD_ONLY, "GET", "/api/catalog")).status, 403, "Hướng dẫn viên thuần không đọc danh mục");
const partnerDv = phai(await call(PARTNER, "GET", "/api/catalog/for-order"), 200, "Đối tác đọc").items.find((i) => i.code === MA);
r = await call(PARTNER, "POST", "/api/orders", {
  customerName: "Khách Đối Tác Danh Mục", customerPhone: "0901 111 222",
  services: [{ kind: "catalog", catalogCode: MA, pax: { adult: 2 }, catalogPriceSeen: { adult: partnerDv.prices.adult }, departDate: vnDate(7) }],
});
const partnerLine = phai(r, 201, "Đối tác lập đơn").order.services.flatMap((s) => s.items)[0];
assert.equal(partnerLine.unitPrice, 990000, "giá dòng = giá danh mục hiện hành");
console.log("✓ Đối tác + Thực tập đọc danh mục qua /api/catalog/for-order, route quản trị cấm; Đối tác lập đơn đúng giá");

// --- (7) Nhóm dịch vụ (ADR-0058): quyền năm route, gán dịch vụ mới vào nhóm, nhật ký mỗi dịch vụ một dòng
const ttb0 = phai(await call(ADMIN, "GET", "/api/catalog/groups"), 200, "danh sách nhóm").groups.find((g) => g.code === "TTB");
assert.ok(ttb0 && ttb0.name === "Thể thao biển", JSON.stringify(ttb0));
const ROUTE_NHOM = [
  ["GET", "/api/catalog/groups", undefined],
  ["POST", "/api/catalog/groups", { name: "" }],
  ["PATCH", "/api/catalog/groups/TTB", { expectedUpdatedAt: ttb0.updatedAt, active: false }],
  ["PUT", "/api/catalog/group-assignments", { codes: [MA], groupCode: "TTB" }],
  ["GET", `/api/catalog/${MA}/group-history`, undefined],
];
for (const [who, label] of [[SALES, "Bán hàng"], [ACCOUNTANT, "Kế toán"], [FIELD_ONLY, "Hướng dẫn viên"], [PARTNER, "Đối tác"], [INTERN, "Thực tập"]]) {
  for (const [m, p, body] of ROUTE_NHOM) assert.equal((await call(who, m, p, body)).status, 403, `${label}: ${m} ${p} phải 403`);
}
r = await call(ADMIN, "PUT", "/api/catalog/group-assignments", { codes: [MA], groupCode: "TTB" });
assert.deepEqual(phai(r, 200, "gán nhóm"), { doi: 1, boQua: 0 }, "PUT /api/catalog/group-assignments tới đúng route gán nhóm (không bị route Sửa dịch vụ nuốt)");
assert.deepEqual(await sqlRows(`SELECT detail FROM audit_log WHERE action = 'catalog_group_assigned' AND target_id = '${MA}'`), [{ detail: "Chưa phân loại → Thể thao biển" }]);
assert.equal(phai(await call(SALES, "GET", "/api/catalog/for-order"), 200, "form").items.find((i) => i.code === MA).groupCode, "TTB");
console.log("✓ nhóm: năm vai không quản trị 403; gán dịch vụ mới vào Thể thao biển, nhật ký một dòng, form lập đơn thấy nhóm");

// --- (8) Xoá một bước + khôi phục (ADR-0242 Đ3): dịch vụ ĐANG BÁN còn vướng (đơn chưa xong) ⇒ 409, vẫn đang bán; dịch vụ mới không vướng ⇒ xoá thẳng, ngừng bán trong cùng lô
r = await call(TOAN_QUYEN, "POST", `/api/catalog/${MA}/xoa`, {});
assert.equal(r.status, 409, `còn đơn chưa xong: ${JSON.stringify(r.body)}`);
assert.ok((r.body.vuong ?? []).some((v) => v.ma === "dv_don_chua_xong"), JSON.stringify(r.body));
assert.equal(phai(await call(ADMIN, "GET", "/api/catalog/admin"), 200, "màn quản trị").items.find((i) => i.code === MA).hidden, false, "còn vướng ⇒ vẫn đang bán");
const MA2 = phai(await call(ADMIN, "POST", "/api/catalog", than({ ten: "Dịch vụ xoá thử (e2e)", phiDon: null, moTa: null })), 201, "thêm dịch vụ thứ hai").item.code;
phai(await call(TOAN_QUYEN, "POST", `/api/catalog/${MA2}/xoa`, { lyDo: "Thêm nhầm" }), 200, "xoá dịch vụ đang bán, không vướng");
assert.ok(!phai(await call(ADMIN, "GET", "/api/catalog/admin"), 200, "màn quản trị").items.some((i) => i.code === MA2), "rời màn Dịch vụ và Giá");
assert.ok(!phai(await call(SALES, "GET", "/api/catalog"), 200, "danh mục").items.some((i) => i.code === MA2), "rời danh mục lập đơn");
assert.deepEqual(await sqlRows(`SELECT hidden FROM catalog_override WHERE code = '${MA2}'`), [{ hidden: 1 }], "lô Xoá ghi Ngừng bán");
r = await call(ADMIN, "PUT", `/api/catalog/${MA2}`, { ...than(), expectedUpdatedAt: "x" });
assert.equal(r.status, 410, `sửa dịch vụ ở Thùng rác: ${JSON.stringify(r.body)}`);
phai(await call(TOAN_QUYEN, "POST", `/api/catalog/${MA2}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" }), 200, "khôi phục");
assert.equal(phai(await call(ADMIN, "GET", "/api/catalog/admin"), 200, "màn quản trị").items.find((i) => i.code === MA2)?.hidden, true, "khôi phục ⇒ vẫn ngừng bán");
console.log(`✓ xoá: ${MA} còn đơn chưa xong ⇒ 409, vẫn đang bán; ${MA2} đang bán, không vướng ⇒ xoá thẳng, ngừng bán, rời màn; sửa khi ở Thùng rác ⇒ 410; khôi phục ⇒ vẫn ngừng bán`);

// --- (9) Ngừng bán theo ngày (ADR-0220, ADR-0293 Đ1): form lập đơn nhận khoảng của dịch vụ để ẩn khỏi ô chọn; danh mục chung không đổi
phai(await call(ADMIN, "POST", "/api/catalog/ngung-ban-ngay", { phamVi: "SERVICE", ma: MA, tuNgay: "2099-01-02", denNgay: "2099-01-05" }), 201, "đặt khoảng ngừng bán");
assert.deepEqual(phai(await call(SALES, "GET", "/api/catalog/for-order"), 200, "form").items.find((i) => i.code === MA).ngungBanNgay, [{ tu: "2099-01-02", den: "2099-01-05" }]);
assert.equal("ngungBanNgay" in phai(await call(SALES, "GET", "/api/catalog"), 200, "danh mục").items.find((i) => i.code === MA), false);
console.log("✓ ngừng bán theo ngày: for-order kèm khoảng ngày của dịch vụ, danh mục chung không kèm");

console.log("E2E CATALOG OK");
