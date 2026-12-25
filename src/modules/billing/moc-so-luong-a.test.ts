// ADR-0283 Đ1: lệnh đặt và đọc mốc bắt đầu luật sổ mới, qua ROUTE THẬT trên khung thử (cả ứng dụng + SQLite). Chỉ Quản trị hệ thống; ngày không lùi; dừng = thêm dòng trống ngày;
// khoá chống ghi đè; nhật ký cùng lô. Tên, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, DT, HDV, KT, SALES, SUP, dung, ngayVN } from "../../../tests/audit/cua-ve-han-muc-khung.mjs";
import { ngayDayDu } from "../../shared/vn-date.ts";

type W = Awaited<ReturnType<typeof dung>>;
const DUONG = "/api/moc-so-luong-a";
const dat = (w: W, body: unknown, as = SUP) => w.call("POST", DUONG, { as, body });
const doc = async (w: W) => (await w.call("GET", DUONG, { as: SUP })).json;
const dong = (w: W) => w.q("SELECT start_date, created_by FROM bil_ledger_basis_start ORDER BY valid_from_at").map((r: any) => ({ ...r }));
const nhatKy = (w: W) => w.q("SELECT detail, order_id FROM audit_log WHERE action = 'ledger_basis_start_set' ORDER BY rowid").map((r: any) => ({ ...r }));

test("chưa ai đặt ⇒ không mốc; Quản trị hệ thống đặt từ hôm nay, đặt ngày sau, rồi dừng: ba dòng chỉ-thêm, ba nhật ký, dòng mới nhất là hiện hành", async () => {
  const w = await dung();
  assert.deepEqual(await doc(w), { ngay: null, tuLuc: null });
  const a = await dat(w, { ngay: ngayVN(0), tuLucDaDoc: null });
  assert.equal(a.status, 200, a.text);
  assert.equal(a.json.ngay, ngayVN(0));
  assert.deepEqual(await doc(w), a.json);
  const b = await dat(w, { ngay: ngayVN(30), tuLucDaDoc: a.json.tuLuc });
  assert.equal(b.status, 200, b.text);
  const c = await dat(w, { ngay: null, tuLucDaDoc: b.json.tuLuc });
  assert.equal(c.status, 200, c.text);
  assert.deepEqual((await doc(w)).ngay, null);
  assert.deepEqual(dong(w), [{ start_date: ngayVN(0), created_by: SUP }, { start_date: ngayVN(30), created_by: SUP }, { start_date: null, created_by: SUP }]);
  assert.deepEqual(nhatKy(w).map((n: any) => n.order_id), [null, null, null]);
  assert.ok(nhatKy(w)[0].detail.includes(ngayDayDu(ngayVN(0))) && nhatKy(w)[1].detail.includes(ngayDayDu(ngayVN(30))));
});

test("không phải Quản trị hệ thống (Quản trị, Kế toán, Bán hàng, Hướng dẫn viên, Đối tác) ⇒ 403 cả đọc lẫn đặt; không dòng, không nhật ký", async () => {
  const w = await dung();
  for (const as of [ADM, KT, SALES, HDV, DT]) {
    assert.equal((await w.call("GET", DUONG, { as })).status, 403, as);
    assert.equal((await dat(w, { ngay: ngayVN(0), tuLucDaDoc: null }, as)).status, 403, as);
  }
  assert.deepEqual([dong(w), nhatKy(w)], [[], []]);
});

test("ngày lùi 1 ngày ⇒ 400; thiếu khoá, ngày không có thật, sai kiểu ⇒ 400 (thiếu `ngay` không bị hiểu là dừng); không ghi gì", async () => {
  const w = await dung();
  for (const body of [{ ngay: ngayVN(-1), tuLucDaDoc: null }, { ngay: "2027-02-30", tuLucDaDoc: null }, { ngay: "01/01/2027", tuLucDaDoc: null }, { ngay: "", tuLucDaDoc: null }, { ngay: 20270101, tuLucDaDoc: null }, { tuLucDaDoc: null }, { ngay: ngayVN(1) }, {}, null]) {
    assert.equal((await dat(w, body)).status, 400, JSON.stringify(body));
  }
  assert.deepEqual([dong(w), nhatKy(w)], [[], []]);
});

test("khoá chống ghi đè: gửi mốc đã cũ ⇒ 409 stale; người khác chen GIỮA lúc đọc và lúc ghi ⇒ 409, không dòng thừa, không nhật ký thừa", async () => {
  const w = await dung();
  const a = (await dat(w, { ngay: ngayVN(5), tuLucDaDoc: null })).json;
  const cu = await dat(w, { ngay: null, tuLucDaDoc: null });
  assert.deepEqual([cu.status, cu.json.error.code], [409, "stale"]);
  w.chenTruocLo((stmts: any[]) => stmts.some((s) => /INSERT INTO bil_ledger_basis_start/.test(s.sql)), async () => {
    const luc = new Date(Date.parse(a.tuLuc) + 60_000).toISOString();
    w.sqlite.prepare("INSERT INTO bil_ledger_basis_start (id, start_date, valid_from_at, created_at, updated_at) VALUES ('chen', NULL, ?, ?, ?)").run(luc, luc, luc);
  });
  const r = await dat(w, { ngay: ngayVN(6), tuLucDaDoc: a.tuLuc });
  assert.deepEqual([r.status, r.json.error.code], [409, "stale"]);
  assert.deepEqual([dong(w).length, nhatKy(w).length], [2, 1]);
  assert.equal((await doc(w)).ngay, null, "dòng chen vào là hiện hành");
});

test("đồng hồ máy chủ lùi hoặc hai lần đặt liền nhau: dòng mới vẫn đứng sau dòng cũ", async () => {
  const w = await dung();
  const sau = new Date(Date.now() + 3600e3).toISOString();
  w.sqlite.prepare("INSERT INTO bil_ledger_basis_start (id, start_date, valid_from_at, created_at, updated_at) VALUES ('x', NULL, ?, ?, ?)").run(sau, new Date().toISOString(), sau);
  const r = await dat(w, { ngay: ngayVN(0), tuLucDaDoc: sau });
  assert.equal(r.status, 200, r.text);
  assert.ok(r.json.tuLuc > sau);
  assert.equal((await doc(w)).ngay, ngayVN(0));
});
