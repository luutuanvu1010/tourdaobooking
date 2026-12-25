// ADR-0284 Đ3, Đ4 (lát L3): hai số của khách trên đơn theo luật sổ mới — K «khách đã trả đối tác», X «nhờ Tour Đảo thu hộ». Đáp án lấy ở ví dụ 2, 3, 5 của ADR.
// Qua ứng dụng thật (SQLite tạm). Biên nhận, màn hướng dẫn viên, số cần thu là việc của lát L4. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, DT, HDV, KT, NCC, ORG, QL, SALES, SUP, TV, datMocSo, dauSo, demGhi, dichVuDau, donA, donB, donC, dung, dvCoPhi, dvMau, ghiThay, loi, ngayVN, phieu, phuTrach, suaSoKhach, than, thu, veMo } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { seedStaff } from "../tests/audit/harness.mjs";
import { tienKhachUpdate } from "./modules/orders/chang-hanh-khach-repo.ts";
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";

type W = Awaited<ReturnType<typeof dung>>;
const mo = async (tuyChon: object = { checkin: true }) => { const w = await dung(tuyChon); await datMocSo(w); return w; };
const haiSo = (w: W, id: string) => { const r = w.q("SELECT declared_deposit AS k, collect_on_behalf_amount AS x FROM orders WHERE id = ?", id)[0]; return [r.k, r.x]; };
const dto = async (w: W, id: string, as = SUP) => (await w.call("GET", `/api/orders/${id}`, { as })).json.order;
const moc = (w: W, id: string) => String(w.q("SELECT updated_at AS u FROM orders WHERE id = ?", id)[0].u);
const sua = (w: W, id: string, as: string, so: { k?: number; x?: number }, expectedUpdatedAt = moc(w, id)) =>
  w.call("PUT", `/api/orders/${id}/tien-khach`, { as, body: { expectedUpdatedAt, ...(so.k === undefined ? {} : { declaredDeposit: so.k }), ...(so.x === undefined ? {} : { nhoThuHo: so.x }) } });
const nhatKy = (w: W, id: string) => w.q("SELECT staff_id AS ai, detail FROM audit_log WHERE order_id = ? AND action = 'customer_paid_changed' ORDER BY rowid", id).map((r: any) => ({ ...r }));
/** Từ chối thì không đổi số nào, không ghi nhật ký, không đẩy mốc. */
const tuChoi = async (w: W, id: string, lam: () => Promise<any>, ma: string, cau?: string) => {
  const truoc = [haiSo(w, id), nhatKy(w, id).length, moc(w, id)];
  const r = loi(await lam());
  assert.deepEqual([r.status, r.ma, ...(cau ? [r.cau] : [])], [409, ma, ...(cau ? [cau] : [])]);
  assert.deepEqual([haiSo(w, id), nhatKy(w, id).length, moc(w, id)], truoc);
};
/** Đặt thẳng cột mà lát này chưa có lệnh làm được (bước chốt là L5), GIỮ mọi trigger cho các bước sau. */
const datThang = (w: W, cau: string, ...ts: unknown[]) => {
  const tr = w.q("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'");
  for (const t of tr) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare(cau).run(...(ts as string[]));
  for (const t of tr) w.sqlite.exec(String(t.sql));
};
/** Đơn mẫu của ví dụ 3: «Trả lúc check-in», 1.050.000 ₫, K 500.000, X 550.000. */
const mauViDu3 = async (w: W) => donB(w, { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 550_000 });

test("lập, xác nhận: hai số ở lại trên đơn, trả ra sống sau xác nhận; không khoản thu, không dòng sổ", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  assert.deepEqual([dauSo(w, id), haiSo(w, id), demGhi(w, id)], [1, [500_000, 550_000], { thu: 0, so: 0, nop: 0 }]);
  const o = await dto(w, id);
  assert.deepEqual([o.status, o.declaredDeposit, o.nhoThuHo], ["confirmed", 500_000, 550_000]);
  assert.equal((await phieu(w, id))!.conLai, 997_500, "nợ của đối tác không đọc hai số");
});

test("ví dụ 2: người lập nâng K 500.000 → 1.050.000 ở đơn đã xác nhận; lịch sử ghi trước → sau; nợ của đối tác và vé không đổi", async () => {
  const w = await mo();
  const id = await donA(w, { declaredDeposit: 500_000 });
  const r = await sua(w, id, DT, { k: 1_050_000 });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([r.json.order.declaredDeposit, haiSo(w, id)], [1_050_000, [1_050_000, 0]]);
  assert.deepEqual(nhatKy(w, id), [{ ai: DT, detail: "Đối tác đã thu của khách: 500.000 ₫ → 1.050.000 ₫" }]);
  const ls = (await w.call("GET", `/api/orders/${id}`, { as: KT })).json.history.map((h: any) => h.detail);
  assert.ok(ls.includes("Đối tác đã thu của khách: 500.000 ₫ → 1.050.000 ₫"), "văn phòng thấy dòng này trong lịch sử đơn");
  assert.deepEqual([(await phieu(w, id))!.conLai, await veMo(w, id), demGhi(w, id)], [997_500, false, { thu: 0, so: 0, nop: 0 }]);
  await tuChoi(w, id, () => sua(w, id, DT, { k: 1_050_001 }), "khach_da_tra_vuot", CHU_SO_MOI.khachDaTraVuot("1.050.000 ₫"));
});

test("ví dụ 3: Tour Đảo đã thu 550.000 (còn chờ Kế toán) mà nâng K lên 1.050.000 ⇒ từ chối, tối đa 500.000", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 550_000, "toi")).status, 201);
  await tuChoi(w, id, () => sua(w, id, SALES, { k: 1_050_000 }), "khach_da_tra_vuot", CHU_SO_MOI.khachDaTraVuot("500.000 ₫"));
});

test("ví dụ 3, bớt khách sau khi đã thu 300.000: hạ X 550.000 → 300.000 lưu được, K 500.000 giữ nguyên dù vượt; nâng ô nào cũng bị chặn", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 300_000, "toi")).status, 201);
  const b = await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 });
  assert.equal(b.status, 200, b.text);
  assert.equal((await dto(w, id)).total, 525_000);
  const r = await sua(w, id, SALES, { x: 300_000 });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(haiSo(w, id), [500_000, 300_000]);
  assert.deepEqual(nhatKy(w, id).map((x: any) => x.detail), ["Nhờ Tour Đảo thu hộ lúc check-in: 550.000 ₫ → 300.000 ₫"]);
  await tuChoi(w, id, () => sua(w, id, SALES, { x: 300_001 }), "thu_ho_vuot", CHU_SO_MOI.thuHoVuot("25.000 ₫"));
  await tuChoi(w, id, () => sua(w, id, SALES, { k: 500_001 }), "khach_da_tra_vuot", CHU_SO_MOI.khachDaTraVuot("225.000 ₫"));
  assert.equal((await sua(w, id, SALES, { k: 400_000 })).status, 200, "hạ K dù vẫn còn vượt");
});

test("ví dụ 5: đơn 2.000.000 ₫ có phần quầy nhà cung cấp 1.000.000 ⇒ X tối đa 500.000 khi K 500.000; gõ 1.500.000 bị từ chối ở cả lúc lưu và lúc sửa", async () => {
  const w = await mo();
  assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZQ1", allowed: true } })).status, 200);
  w.sqlite.exec("UPDATE catalog_item SET price_adult = 500000 WHERE code IN ('ZC1', 'ZQ1')");
  const dv = (ma: string) => ({ ...dvMau(ma), catalogPriceSeen: { adult: 500_000 } });
  const lap = (nhoThuHo: number) => w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo }, [dv("ZC1"), dv("ZQ1")]) });
  assert.deepEqual(loi(await lap(1_500_000)), { status: 409, ma: "thu_ho_vuot", cau: CHU_SO_MOI.thuHoVuot("500.000 ₫") });
  const id = await donB(w, { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 500_000 }, [dv("ZC1"), dv("ZQ1")]);
  assert.deepEqual([(await dto(w, id)).total, haiSo(w, id)], [2_000_000, [500_000, 500_000]]);
  await tuChoi(w, id, () => sua(w, id, SALES, { x: 1_500_000 }), "thu_ho_vuot", CHU_SO_MOI.thuHoVuot("500.000 ₫"));
  assert.equal((await sua(w, id, SALES, { k: 200_000, x: 800_000 })).status, 200, "đổi cả hai ô: trần theo K mới");
});

test("ai sửa được: người lập (Đối tác, Thực tập, Bán hàng), Bán hàng đang phụ trách, Quản trị, Quản trị hệ thống", async () => {
  const w = await mo();
  const TT = "99999999-9999-4999-8999-999999999911";
  const S2 = "99999999-9999-4999-8999-999999999912";
  seedStaff(w.sqlite, { id: TT, phone: "0900000071", name: "Thực Tập", perms: ["INTERN"] });
  seedStaff(w.sqlite, { id: S2, phone: "0900000072", name: "Bán Khác", perms: ["SALES"] });
  const a = await donA(w);
  assert.equal((await sua(w, a, DT, { k: 1_000 })).status, 200, "Đối tác, đơn mình lập");
  const t = (await w.call("POST", "/api/orders", { as: TT, body: than({ bookerPartyId: BEN }) }));
  assert.equal(t.status, 201, t.text);
  const xn = await w.call("POST", `/api/orders/${t.json.order.id}/status`, { as: TT, body: { status: "confirmed" } });
  assert.equal(xn.status, 200, xn.text);
  assert.equal((await sua(w, t.json.order.id, TT, { k: 1_000 })).status, 200, "Thực tập, đơn mình lập");
  const b = await donB(w);
  for (const [i, ai] of [SALES, ADM, SUP].entries()) assert.equal((await sua(w, b, ai, { k: 2_000 + i })).status, 200, ai);
  assert.equal((await sua(w, b, S2, { k: 3_000 })).status, 403, "Bán hàng khác, chưa phụ trách");
  w.sqlite.prepare("INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, updated_at) VALUES ('pc', ?, 'HANDLE', ?, 'PENDING', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z')").run(b, `pty-${S2}`);
  assert.equal((await sua(w, b, S2, { k: 3_000 })).status, 200, "Bán hàng đang phụ trách");
});

test("năm nhóm phải nhờ người lập hoặc văn phòng ⇒ 403: bên đặt của đơn văn phòng lập, người quản lý và thành viên khác của tổ chức, Bán hàng phụ trách, Kế toán, hướng dẫn viên", async () => {
  const w = await mo();
  const cam = async (id: string, ai: string, ten: string) => {
    const truoc = haiSo(w, id);
    const r = await sua(w, id, ai, { k: 1_000 });
    assert.deepEqual(loi(r), { status: 403, ma: "forbidden", cau: CHU_SO_MOI.suaTienKhachKhongQuyen }, `${ten}: ${r.text}`);
    assert.deepEqual([haiSo(w, id), nhatKy(w, id)], [truoc, []], ten);
  };
  const b = await donB(w);
  phuTrach(w, b);
  await cam(b, DT, "bên đặt của đơn văn phòng lập hộ");
  await cam(b, KT, "Kế toán");
  await cam(b, HDV, "hướng dẫn viên đang phụ trách");
  const c = await donC(w, TV);
  await cam(c, QL, "người quản lý tổ chức, đơn thành viên lập");
  const c2 = await donC(w, QL);
  await cam(c2, TV, "thành viên khác của tổ chức");
  const S2 = "99999999-9999-4999-8999-999999999913";
  seedStaff(w.sqlite, { id: S2, phone: "0900000073", name: "Bán Phụ Trách", perms: ["SALES"] });
  w.sqlite.prepare("INSERT INTO dsp_sales_owner (id, order_id, party_id, valid_from_at, created_at, updated_at) VALUES ('bh', ?, ?, '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z')").run(b, `pty-${S2}`);
  assert.equal((await w.call("GET", `/api/orders/${b}`, { as: S2 })).status, 200);
  await cam(b, S2, "«Bán hàng phụ trách» (không lập, không phải người phụ trách đơn)");
});

test("hạn sửa: X tới bước «Đối tác đã trả đủ», K tới «Hoàn thành»; đơn huỷ khoá cả hai", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  datThang(w, "UPDATE orders SET delivered_at = '2026-12-25T10:00:00.000Z' WHERE id = ?", id);
  await tuChoi(w, id, () => sua(w, id, SALES, { x: 0 }), "order_delivered", CHU_SO_MOI.thuHoDaChot);
  const r = await sua(w, id, SALES, { k: 600_000 });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(haiSo(w, id), [600_000, 550_000]);
  datThang(w, "UPDATE orders SET completed_at = '2026-12-25T11:00:00.000Z' WHERE id = ?", id);
  await tuChoi(w, id, () => sua(w, id, SALES, { k: 1 }), "order_completed", CHU_SO_MOI.suaTienKhachXong);
  const h = await mauViDu3(w);
  assert.equal((await w.call("POST", `/api/orders/${h}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  const truoc = haiSo(w, h);
  assert.equal((await sua(w, h, SALES, { k: 1 })).status, 409);
  assert.deepEqual([haiSo(w, h), (await dto(w, h)).declaredDeposit], [truoc, 500_000], "đơn huỷ giữ số, vẫn trả ra (Đ8 mục 2)");
});

test("đơn dấu 0, đơn trống dấu, nháp: lệnh bị từ chối; đơn dấu 0 vẫn trả số khai bằng 0 sau xác nhận", async () => {
  const w = await dung({ checkin: true });
  const cu = await donB(w, { declaredDeposit: 100_000 });
  const trong = await donB(w);
  datThang(w, "UPDATE orders SET agent_ledger_basis = NULL WHERE id = ?", trong);
  await datMocSo(w);
  for (const id of [cu, trong]) await tuChoi(w, id, () => sua(w, id, SALES, { k: 1 }), "tien_khach_don_cu", CHU_SO_MOI.suaTienKhachKhongAp);
  assert.deepEqual([(await dto(w, cu)).declaredDeposit, haiSo(w, cu)[0]], [0, 100_000]);
  const n = (await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN }) })).json.order.id;
  await tuChoi(w, n, () => sua(w, n, SALES, { k: 1 }), "invalid_state", CHU_SO_MOI.suaTienKhachNhap);
});

test("khoá lạc quan: mốc cũ ⇒ 409; hai người lưu cùng lúc thì một người thua; người khác bớt khách chen giữa lúc đọc và lúc ghi ⇒ thua, không vượt trần", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  const cu = moc(w, id);
  assert.equal((await sua(w, id, SALES, { k: 400_000 }, cu)).status, 200);
  await tuChoi(w, id, () => sua(w, id, SALES, { k: 300_000 }, cu), "stale");
  await tuChoi(w, id, () => sua(w, id, SALES, { k: 9_000_000 }, cu), "stale"); // mốc cũ được nói trước mọi câu về số tiền
  await tuChoi(w, id, () => sua(w, id, SALES, { k: 400_000 }, cu), "stale");
  let chen = false;
  const laLo = (stmts: any[]) => stmts.some((s) => /collect_on_behalf_amount = \?5/.test(s.sql));
  w.chenTruocLo((stmts: any[]) => !chen && laLo(stmts), async () => { chen = true; assert.equal((await sua(w, id, ADM, { k: 450_000 })).status, 200); });
  assert.equal(loi(await sua(w, id, SALES, { k: 1 })).ma, "stale");
  assert.ok(chen, "chống bài rỗng");
  assert.deepEqual([haiSo(w, id), nhatKy(w, id).length], [[450_000, 550_000], 2]);
  let bot = false;
  const dv = dichVuDau(w, id);
  w.chenTruocLo((stmts: any[]) => !bot && laLo(stmts), async () => { bot = true; assert.equal((await suaSoKhach(w, id, dv, { adult: 1 })).status, 200); });
  assert.equal(loi(await sua(w, id, SALES, { k: 1_050_000 })).ma, "stale", "phải thu đã giảm còn 525.000");
  assert.ok(bot, "chống bài rỗng");
  assert.deepEqual([haiSo(w, id), nhatKy(w, id).length], [[450_000, 550_000], 2]);
});

test("lớp SQL đo riêng (gỡ mọi trigger của orders): câu ghi không đổi đơn luật cũ, đơn trống dấu, nháp, đã huỷ, đã hoàn thành; đơn luật mới đã chốt vẫn đổi được", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  const ghi = async () => (await tienKhachUpdate(w.env.DB, { orderId: id, at: "2026-12-26T00:00:00.000Z", expectedUpdatedAt: moc(w, id), k: 1, x: 2, seq: 0 }).run()).meta.changes;
  for (const [dat, tra] of [["agent_ledger_basis = 0", "agent_ledger_basis = 1"], ["agent_ledger_basis = NULL", "agent_ledger_basis = 1"], ["status = 'draft'", "status = 'confirmed'"], ["status = 'cancelled'", "status = 'confirmed'"], ["completed_at = 'x'", "completed_at = NULL"]]) {
    w.sqlite.exec(`UPDATE orders SET ${dat}`);
    assert.equal(await ghi(), 0, dat);
    w.sqlite.exec(`UPDATE orders SET ${tra}`);
  }
  assert.deepEqual(haiSo(w, id), [500_000, 550_000]);
  w.sqlite.exec("UPDATE orders SET delivered_at = 'x'");
  assert.equal(await ghi(), 1);
});

test("đơn vừa chốt giữa lúc đọc và lúc ghi: sửa X ⇒ 409, không 500, không đổi gì", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  let chen = false;
  w.chenTruocLo((stmts: any[]) => !chen && stmts.some((s) => /collect_on_behalf_amount = \?5/.test(s.sql)), async () => { chen = true; datThang(w, "UPDATE orders SET delivered_at = '2026-12-25T10:00:00.000Z' WHERE id = ?", id); });
  assert.equal(loi(await sua(w, id, SALES, { x: 0 })).ma, "stale");
  assert.ok(chen);
  assert.deepEqual([haiSo(w, id), nhatKy(w, id)], [[500_000, 550_000], []]);
});

test("thân sai: thiếu cả hai số, số lẻ, số âm, chữ ⇒ 400; gửi đúng số đang lưu ⇒ 200, không ghi gì", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  for (const so of [{}, { k: 1.5 }, { k: -1 }, { x: -1 }, { x: "550000" as never }]) assert.equal((await sua(w, id, SALES, so)).status, 400, JSON.stringify(so));
  const m = moc(w, id);
  assert.equal((await sua(w, id, SALES, { k: 500_000, x: 550_000 })).status, 200);
  assert.deepEqual([moc(w, id), nhatKy(w, id)], [m, []]);
});

test("công tắc «Ô khách đặt cọc cho đối tác» Tắt: Đối tác không nâng được K ở lệnh sửa, hạ thì luôn được; văn phòng vẫn sửa được", async () => {
  const w = await mo();
  const id = await donA(w, { declaredDeposit: 500_000 });
  const c = (await w.call("GET", "/api/cai-dat/o-dat-coc-doi-tac", { as: SUP })).json;
  const tat = await w.call("POST", "/api/cai-dat/o-dat-coc-doi-tac", { as: SUP, body: { hien: false, tuLucDaDoc: c.tuLuc ?? null } });
  assert.equal(tat.status, 200, tat.text);
  await tuChoi(w, id, () => sua(w, id, DT, { k: 500_001 }), "o_dat_coc_dang_tat");
  assert.equal((await sua(w, id, SUP, { k: 600_000 })).status, 200, "văn phòng");
  for (const k of [400_000, 0]) assert.equal((await sua(w, id, DT, { k })).status, 200, `hạ về ${k}`);
  await tuChoi(w, id, () => sua(w, id, DT, { k: 1 }), "o_dat_coc_dang_tat");
  assert.deepEqual(haiSo(w, id), [0, 0]);
});

test("lúc lưu: X > 0 mà đơn không phải «Trả lúc check-in» ⇒ 409, máy chủ không tự đổi số; nháp đổi khỏi check-in phải gửi X = 0", async () => {
  const w = await mo();
  const lap = (them: object) => w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, ...them }) });
  assert.deepEqual(loi(await lap({ nhoThuHo: 1 })), { status: 409, ma: "thu_ho_ngoai_check_in", cau: CHU_SO_MOI.thuHoChiCheckin });
  assert.equal(w.q("SELECT count(*) AS n FROM orders")[0].n, 0, "không lưu gì");
  const o = (await lap({ traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 550_000 })).json.order;
  const luu = (them: object) => w.call("PUT", `/api/orders/${o.id}`, { as: SALES, body: { ...than({ bookerPartyId: BEN, ...them }), expectedUpdatedAt: moc(w, o.id) } });
  assert.equal(loi(await luu({ traLucCheckin: false })).ma, "thu_ho_ngoai_check_in", "vắng khoá: số đang lưu còn > 0");
  assert.deepEqual([haiSo(w, o.id), (await dto(w, o.id, SALES)).traLucCheckin], [[500_000, 550_000], true], "nháp không đổi gì");
  assert.equal(loi(await luu({ nhoThuHo: 550_001 })).ma, "thu_ho_vuot");
  assert.equal(loi(await luu({ declaredDeposit: 600_000 })).ma, "thu_ho_vuot", "nâng K làm X đang lưu vượt trần");
  assert.equal((await luu({})).status, 200, "máy còn bản giao diện cũ: giữ hai số");
  assert.deepEqual(haiSo(w, o.id), [500_000, 550_000]);
  assert.equal((await luu({ traLucCheckin: false, nhoThuHo: 0 })).status, 200);
  assert.deepEqual(haiSo(w, o.id), [500_000, 0]);
  const ct = w.q("SELECT detail FROM audit_log WHERE order_id = ? AND action IN ('created', 'updated') ORDER BY rowid", o.id).map((r: any) => String(r.detail));
  assert.ok(ct[0].includes("Nhờ Tour Đảo thu hộ lúc check-in: 0 ₫ → 550.000 ₫") && ct.at(-1)!.includes("Nhờ Tour Đảo thu hộ lúc check-in: 550.000 ₫ → 0 ₫"), JSON.stringify(ct));
  for (const x of [-1, 1.5, "1"]) assert.equal((await lap({ traLucCheckin: true, nhoThuHo: x })).status, 400);
});

test("nháp theo luật cũ (chưa có mốc; bên đặt chỉ mang «Khách lẻ») ⇒ X > 0 bị từ chối; X = 0 thì như trước; không đọc được mốc ⇒ 503", async () => {
  const w = await dung({ checkin: true });
  const lap = (them: object) => w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, traLucCheckin: true, ...them }) });
  assert.deepEqual(loi(await lap({ nhoThuHo: 1 })), { status: 409, ma: "thu_ho_khong_ap", cau: CHU_SO_MOI.thuHoKhongAp });
  assert.equal((await lap({ nhoThuHo: 0 })).status, 201);
  await datMocSo(w);
  assert.equal(loi(await lap({ nhoThuHo: 1, bookerPartyId: undefined, newBooker: { fullName: "Người Mua", phone: "0988777666" } })).ma, "thu_ho_khong_ap");
  w.sqlite.exec("DROP TABLE bil_ledger_basis_start");
  assert.equal((await lap({ nhoThuHo: 1 })).status, 503);
});

test("kênh thu Tắt: X phải bằng 0, cả lúc lưu và lệnh sửa (ADR-0178 Đ1)", async () => {
  const w = await mo();
  const id = await donB(w, { traLucCheckin: true });
  datThang(w, "UPDATE orders SET company_collects_snapshot = 0 WHERE id = ?", id);
  await tuChoi(w, id, () => sua(w, id, SALES, { x: 1 }), "thu_ho_kenh_tat", CHU_SO_MOI.thuHoKenhTat);
  const n = (await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN }) })).json.order;
  datThang(w, "UPDATE orders SET company_collects_snapshot = 0 WHERE id = ?", n.id);
  assert.equal(loi(await w.call("PUT", `/api/orders/${n.id}`, { as: SALES, body: { ...than({ bookerPartyId: BEN, nhoThuHo: 1 }), expectedUpdatedAt: moc(w, n.id) } })).ma, "thu_ho_kenh_tat");
});

test("lúc xác nhận kiểm lại ở cả ba cửa và cửa «Gửi xác nhận»: mốc vừa dừng ⇒ đơn sẽ theo luật cũ mà X > 0 ⇒ 409; X vượt trần ⇒ 409; đơn ở lại nháp", async () => {
  const w = await mo();
  const lap = async (as: string, them: object = {}) => {
    const r = await w.call("POST", "/api/orders", { as, body: than({ ...(as === DT ? {} : { bookerPartyId: BEN }), traLucCheckin: true, nhoThuHo: 550_000, declaredDeposit: 500_000, ...them }) });
    assert.equal(r.status, 201, r.text);
    return r.json.order.id as string;
  };
  const cua: Record<string, (id: string) => Promise<any>> = {
    status: (id) => w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } }),
    "gui-don": (id) => w.call("POST", `/api/orders/${id}/gui-don`, { as: DT, body: {} }),
    "gui-xac-nhan": (id) => w.call("POST", `/api/orders/${id}/gui-xac-nhan`, { as: SALES, body: {} }),
    "quyet-dinh": (id) => w.call("POST", `/api/orders/${id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: w.q("SELECT id FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", id)[0].id, updatedAt: moc(w, id) } }),
  };
  const canKiem = () => { const luc = new Date(Date.now() - 1000).toISOString(); w.sqlite.prepare("INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) VALUES ('co', 'SERVICE', 'ZC1', 1, ?, ?, ?)").run(luc, luc, luc); };
  const a = await lap(SALES), b = await lap(DT), va = await lap(SALES), vb = await lap(DT);
  for (const id of [va, vb]) w.sqlite.prepare("UPDATE orders SET collect_on_behalf_amount = 550001 WHERE id = ?").run(id);
  assert.equal(loi(await cua.status!(va)).ma, "thu_ho_vuot");
  assert.equal(loi(await cua["gui-don"]!(vb)).ma, "thu_ho_vuot");
  await datMocSo(w, null);
  assert.equal(loi(await cua.status!(a)).ma, "thu_ho_khong_ap");
  assert.equal(loi(await cua["gui-don"]!(b)).ma, "thu_ho_khong_ap");
  await datMocSo(w);
  canKiem();
  const c = await lap(SALES), d = await lap(SALES, { declaredDeposit: 0 }), g = await lap(SALES);
  w.sqlite.prepare("UPDATE orders SET collect_on_behalf_amount = 550001 WHERE id = ?").run(g);
  assert.equal(loi(await cua["gui-xac-nhan"]!(g)).ma, "thu_ho_vuot");
  for (const id of [c, d]) assert.equal((await cua["gui-xac-nhan"]!(id)).status, 201, "K = 0 mà X > 0 vẫn hỏi đúng dấu dự kiến");
  await datMocSo(w, null);
  assert.deepEqual(loi(await cua["quyet-dinh"]!(c)), { status: 409, ma: "thu_ho_khong_ap", cau: CHU_SO_MOI.thuHoNguoiXetKhongAp }, "người duyệt không sửa được số: nói phải trả đơn");
  for (const id of [a, b, c, d, va, vb, g]) assert.equal(w.q("SELECT status AS s FROM orders WHERE id = ?", id)[0].s, "draft");
  await datMocSo(w);
  const x = await cua["quyet-dinh"]!(c);
  assert.equal(x.status, 200, x.text);
  assert.deepEqual([dauSo(w, c), haiSo(w, c)], [1, [500_000, 550_000]]);
  datThang(w, "UPDATE orders SET collect_on_behalf_amount = 1050001 WHERE id = ?", d);
  assert.deepEqual(loi(await cua["quyet-dinh"]!(d)), { status: 409, ma: "thu_ho_vuot", cau: CHU_SO_MOI.thuHoNguoiXetVuot });
  assert.deepEqual(loi(await sua(w, d, SALES, { k: 1 })), { status: 409, ma: "confirm_pending_locked", cau: "Đơn đang chờ xác nhận, hãy Rút lại trước khi sửa." }, "người lập, đơn đang chờ xác nhận");
});

test("số điền sẵn của ô X: đối tác và văn phòng cùng ra 550.000 khi K 500.000; không check-in, luật cũ, «Khách lẻ», kênh Tắt ⇒ 0; không ghi dòng nào", async () => {
  const w = await mo();
  const goi = async (as: string, them: object, dv = [dvMau()]) => { const r = await w.call("POST", "/api/orders/tinh-thu-ho", { as, body: { services: dv, traLucCheckin: true, declaredDeposit: 500_000, ...them } }); assert.equal(r.status, 200, r.text); return r.json; };
  const n = w.q("SELECT (SELECT count(*) FROM audit_log) + (SELECT count(*) FROM orders) AS n")[0].n;
  assert.deepEqual(await goi(DT, {}), { soLuongA: true, dienSan: 550_000 });
  assert.deepEqual(await goi(SALES, { bookerPartyId: BEN }), { soLuongA: true, dienSan: 550_000 });
  assert.deepEqual(await goi(SALES, { bookerPartyId: BEN, discount: 50_000 }), { soLuongA: true, dienSan: 500_000 });
  assert.deepEqual(await goi(SALES, { bookerPartyId: BEN, declaredDeposit: 2_000_000 }), { soLuongA: true, dienSan: 0 });
  assert.deepEqual(await goi(SALES, { bookerPartyId: BEN }, [dvMau("ZC1"), dvMau("ZQ1")]), { soLuongA: true, dienSan: 550_000 }, "phần quầy nhà cung cấp không vào");
  assert.deepEqual(await goi(DT, { traLucCheckin: false }), { soLuongA: true, dienSan: 0 });
  assert.deepEqual(await goi(SALES, {}), { soLuongA: false, dienSan: 0 });
  assert.equal(w.q("SELECT (SELECT count(*) FROM audit_log) + (SELECT count(*) FROM orders) AS n")[0].n, n);
  assert.equal((await w.call("POST", "/api/orders/tinh-thu-ho", { as: KT, body: { services: [dvMau()] } })).status, 403, "Kế toán không lập đơn");
  await datMocSo(w, ngayVN(1));
  assert.deepEqual(await goi(DT, {}), { soLuongA: false, dienSan: 0 }, "mốc chưa tới");
});

test("số điền sẵn: tài khoản Đối tác luôn tính theo tư cách của chính mình, bên đặt gửi trong thân không thắng", async () => {
  const w = await mo();
  const PT = "99999999-9999-4999-8999-999999999914";
  seedStaff(w.sqlite, { id: PT, phone: "0900000074", name: "Đối Tác Chưa Vai", perms: ["PARTNER"] });
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-02-01', valid_from_date = '2026-01-01' WHERE party_id = ?").run(`pty-${PT}`);
  const goi = async (as: string, them: object) => { const r = await w.call("POST", "/api/orders/tinh-thu-ho", { as, body: { services: [dvMau()], traLucCheckin: true, ...them } }); assert.equal(r.status, 200, r.text); return r.json; };
  assert.deepEqual(await goi(SALES, { bookerPartyId: `pty-${HDV}` }), { soLuongA: false, dienSan: 0 }, "chống bài rỗng: hồ sơ này không phải đối tác trả phí");
  assert.deepEqual(await goi(DT, { bookerPartyId: `pty-${HDV}` }), { soLuongA: true, dienSan: 1_050_000 });
  assert.deepEqual(await goi(PT, { bookerPartyId: BEN }), { soLuongA: false, dienSan: 0 }, "mượn tên đối tác khác không ra luật mới");
});

test("đơn có giảm giá: trần của X trừ giảm giá, cả lúc lưu nháp và lúc xác nhận", async () => {
  const w = await mo();
  const lap = (nhoThuHo: number) => w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, traLucCheckin: true, discount: 50_000, declaredDeposit: 500_000, nhoThuHo }) });
  const qua = { status: 409, ma: "thu_ho_vuot", cau: CHU_SO_MOI.thuHoVuot("500.000 ₫") };
  assert.deepEqual(loi(await lap(500_001)), qua, "lập");
  const r = await lap(500_000);
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const luu = await w.call("PUT", `/api/orders/${id}`, { as: SALES, body: { ...than({ bookerPartyId: BEN, discount: 50_000, nhoThuHo: 500_001 }), expectedUpdatedAt: moc(w, id) } });
  assert.deepEqual(loi(luu), qua, "lưu nháp");
  const xn = () => w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } });
  w.sqlite.prepare("UPDATE orders SET collect_on_behalf_amount = 500001 WHERE id = ?").run(id);
  assert.deepEqual(loi(await xn()), qua, "xác nhận");
  w.sqlite.prepare("UPDATE orders SET collect_on_behalf_amount = 500000 WHERE id = ?").run(id);
  assert.equal((await xn()).status, 200);
});

test("lệnh sửa trên nháp của người khác ⇒ 404 như không có đơn, kể cả Quản trị hệ thống", async () => {
  const w = await mo();
  const n = (await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN }) })).json.order.id;
  for (const ai of [ADM, SUP, DT]) assert.equal((await sua(w, n, ai, { k: 1 })).status, 404, ai);
  assert.equal((await sua(w, n, SALES, { k: 1 })).status, 409, "người lập thì được nói đơn còn nháp");
});

test("đơn có phí đưa đón (bên đặt trả): phí không vào phần khách trả, X tối đa là tiền dịch vụ", async () => {
  const w = await mo({ checkin: true, phi: true });
  assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZD1", allowed: true } })).status, 200);
  const id = await donB(w, { traLucCheckin: true, nhoThuHo: 1_000_000 }, [dvCoPhi(25_000)]);
  await tuChoi(w, id, () => sua(w, id, SALES, { x: 1_000_001 }), "thu_ho_vuot", CHU_SO_MOI.thuHoVuot("1.000.000 ₫"));
});

test("tĩnh: billing không đọc hai số của khách (ADR-0284 Đ6 mục 6)", () => {
  const goc = new URL("./modules/billing/", import.meta.url);
  const tep = readdirSync(goc).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
  assert.ok(tep.length > 20, "chống bài rỗng");
  for (const f of tep) {
    const ma = readFileSync(new URL(f, goc), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
    assert.doesNotMatch(ma, /\bdeclared_deposit\b|\bcollect_on_behalf|\bdeclaredDeposit\b|\bnhoThuHo\b/, f);
  }
});

test("lịch sử đơn (lời chủ 25/12/2026 «đối tác thấy, hướng dẫn viên không thấy»): dòng «Sửa tiền khách đã trả» hiện với người lập, văn phòng, bên đặt; hướng dẫn viên phụ trách không nhận dòng đó và không nhận hai số ở dòng lúc lập, lưu nháp", async () => {
  const w = await mo();
  // Lập K 111.000, X 222.000; lưu nháp đổi 333.000, 444.000; xác nhận; sửa 555.000, 66.000. Mỗi số chỉ có ở một chỗ nên lộ ở đâu cũng nhận ra.
  const id = (await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, traLucCheckin: true, declaredDeposit: 111_000, nhoThuHo: 222_000 }) })).json.order.id as string;
  const luu = await w.call("PUT", `/api/orders/${id}`, { as: SALES, body: { ...than({ bookerPartyId: BEN, traLucCheckin: true, declaredDeposit: 333_000, nhoThuHo: 444_000 }), expectedUpdatedAt: moc(w, id) } });
  assert.equal(luu.status, 200, luu.text);
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } })).status, 200);
  phuTrach(w, id);
  assert.equal((await sua(w, id, SALES, { k: 555_000, x: 66_000 })).status, 200);
  const xem = async (as: string) => { const r = await w.call("GET", `/api/orders/${id}`, { as }); assert.equal(r.status, 200, r.text); return r.json; };
  const CHU = "Đối tác đã thu của khách: 333.000 ₫ → 555.000 ₫; Nhờ Tour Đảo thu hộ lúc check-in: 444.000 ₫ → 66.000 ₫";
  for (const as of [SALES, ADM, KT, SUP]) {
    const h = (await xem(as)).history;
    assert.ok(h.some((e: any) => e.action === "customer_paid_changed" && e.detail === CHU), as);
    for (const so of ["111.000", "222.000", "333.000", "444.000"]) assert.ok(JSON.stringify(h).includes(so), `${as} ${so}`);
  }
  const dt = (await xem(DT)).history.filter((e: any) => e.action === "customer_paid_changed");
  assert.deepEqual(dt.map((e: any) => [e.detail, e.staffId, e.staffName]), [[CHU, null, ""]], "bên đặt thấy hai số, không thấy ai bấm");
  const hdv = await xem(HDV);
  assert.ok(!hdv.history.some((e: any) => e.action === "customer_paid_changed"));
  assert.ok(hdv.history.some((e: any) => e.action === "created") && hdv.history.some((e: any) => e.action === "updated"), "các dòng khác vẫn hiện");
  const tho = JSON.stringify(hdv.history);
  for (const so of ["111.000", "222.000", "333.000", "444.000", "555.000", "66.000"]) assert.ok(!tho.includes(so), so);
  assert.doesNotMatch(tho, /thu hộ|khai khách|đổi khai|Đối tác đã thu|thanh toán trước/i);
  assert.deepEqual([hdv.order.declaredDeposit, hdv.order.nhoThuHo], [0, null], "chi tiết đơn cũng không đưa hai số thô cho hướng dẫn viên");
});

test("nháp «Trả lúc check-in» soạn TRƯỚC ngày bắt đầu: không cửa xác nhận nào cho qua tới khi người lập đã xem số nhờ thu hộ; xem rồi để 0 vẫn được; câu báo nói đúng người phải làm", async () => {
  const w = await dung({ checkin: true });
  const lap = async (as: string, them: object = {}) => {
    const r = await w.call("POST", "/api/orders", { as, body: than({ ...(as === DT ? {} : { bookerPartyId: BEN }), traLucCheckin: true, ...them }) });
    assert.equal(r.status, 201, r.text);
    return String(r.json.order.id);
  };
  const daGui = await lap(SALES, { nhoThuHo: 0 });
  assert.equal((await w.call("POST", "/api/cai-dat/xac-nhan-don", { as: SUP, body: { pham: "SERVICE", ma: "ZC1", canXacNhan: true } })).status, 200);
  const guiXN = (id: string) => w.call("POST", `/api/orders/${id}/gui-xac-nhan`, { as: SALES, body: {} });
  const gx = await guiXN(daGui); // gửi kiểm vé trước ngày bắt đầu, xét sau ngày đó
  assert.equal(gx.status, 201, gx.text);
  const [vp, dt, cho] = [await lap(SALES, { nhoThuHo: 0 }), await lap(DT, { nhoThuHo: 0 }), await lap(SALES, { nhoThuHo: 0 })]; // form lúc chưa có ô gửi 0, không gửi dấu đã xem
  const doc = async (id: string, as: string) => (await w.call("GET", `/api/orders/${id}`, { as })).json.order;
  assert.equal("daXemThuHo" in (await doc(vp, SALES)), false);
  await datMocSo(w);
  const xacNhan = (id: string) => w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } });
  await tuChoi(w, vp, () => guiXN(vp), "thu_ho_chua_xem", CHU_SO_MOI.thuHoChuaXem);
  const conVe = () => w.call("POST", `/api/orders/${daGui}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: w.q("SELECT id FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", daGui)[0].id, updatedAt: moc(w, daGui) } });
  const ten = String((await doc(daGui, ADM)).staffName);
  assert.ok(ten && CHU_SO_MOI.thuHoChuaXemNguoiXet(ten).includes(`trả đơn để người lập (${ten})`));
  await tuChoi(w, daGui, conVe, "thu_ho_chua_xem", CHU_SO_MOI.thuHoChuaXemNguoiXet(ten));
  assert.equal((await w.call("POST", "/api/cai-dat/xac-nhan-don", { as: SUP, body: { pham: "SERVICE", ma: "ZC1", canXacNhan: false } })).status, 200);
  await tuChoi(w, vp, () => xacNhan(vp), "thu_ho_chua_xem", CHU_SO_MOI.thuHoChuaXem);
  await tuChoi(w, dt, () => w.call("POST", `/api/orders/${dt}/gui-don`, { as: DT, body: {} }), "thu_ho_chua_xem", CHU_SO_MOI.thuHoChuaXem);
  assert.equal((await doc(vp, SALES)).status, "draft");
  const luu = (id: string, as: string, them: object) => w.call("PUT", `/api/orders/${id}`, { as, body: { ...than({ ...(as === DT ? {} : { bookerPartyId: BEN }), traLucCheckin: true, ...them }), expectedUpdatedAt: moc(w, id) } });
  // Lưu lại bằng bản giao diện không có ô (không gửi dấu): vẫn là chưa ai xem.
  assert.equal((await luu(vp, SALES, { nhoThuHo: 0 })).status, 200);
  await tuChoi(w, vp, () => xacNhan(vp), "thu_ho_chua_xem");
  // Xem rồi để 0: là lời của người lập.
  assert.equal((await luu(vp, SALES, { nhoThuHo: 0, daXemThuHo: true })).status, 200);
  assert.equal((await doc(vp, SALES)).daXemThuHo, true);
  // Bản cũ lưu tiếp mà không gửi số: giữ dấu đang lưu.
  assert.equal((await luu(vp, SALES, {})).status, 200);
  const r = await xacNhan(vp);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([dauSo(w, vp), haiSo(w, vp)], [1, [0, 0]]);
  // Số lớn hơn 0 thì đương nhiên đã có người quyết.
  assert.equal((await luu(dt, DT, { nhoThuHo: 1_050_000 })).status, 200);
  const g = await w.call("POST", `/api/orders/${dt}/gui-don`, { as: DT, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.deepEqual(haiSo(w, dt), [0, 1_050_000]);
  // Bỏ chọn rồi (qua bản cũ) chọn lại: dấu đã xem của lần trước không còn.
  assert.equal((await luu(cho, SALES, { nhoThuHo: 0, daXemThuHo: true })).status, 200);
  assert.equal((await luu(cho, SALES, { traLucCheckin: false, nhoThuHo: 0 })).status, 200);
  assert.equal((await luu(cho, SALES, {})).status, 200);
  await tuChoi(w, cho, () => xacNhan(cho), "thu_ho_chua_xem");
});

test("nháp chưa ai xem số nhờ thu hộ mà chưa tới ngày bắt đầu: xác nhận như trước", async () => {
  const w = await dung({ checkin: true });
  const id = await donB(w, { traLucCheckin: true });
  assert.deepEqual([w.q("SELECT status AS t, agent_ledger_basis AS d FROM orders WHERE id = ?", id)[0].t, haiSo(w, id)], ["confirmed", [0, 0]]);
});
