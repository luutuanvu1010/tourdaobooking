// Lệnh CHỈ ĐỌC `scripts/bang-don-dang-mo-adr-0283.mjs` (ADR-0283 «Chuyển tiếp», đề xuất B mục 9; chuẩn bị lát L9): nhóm đơn đang mở và nháp «Trả lúc check-in» phải xem lại số nhờ thu hộ.
// Chạy `tinhBang` với chính hàm máy chủ trên SQLite tạm qua bộ nối chỉ đọc: trên cơ sở dữ liệu đủ migration, và trên cơ sở dữ liệu dựng từ các migration TRƯỚC 0242 rồi chép cùng dữ liệu sang.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, HDV, ORG, SALES, SUP, datMocSo, donA, donB, dung, dvMau, ghiThay, ngayVN, phuTrach, than, thu, xacNhanNop } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { dbChiDoc, laCauDoc } from "../scripts/bang-don-doi-so-adr-0280.mjs";
import { CAU_DA_CO_DAU, inBang, napHam, tinhBang } from "../scripts/bang-don-dang-mo-adr-0283.mjs";

type W = Awaited<ReturnType<typeof dung>>;
const NGAY = ngayVN(5);
const ma = (w: W, id: string) => String(w.q("SELECT order_code AS ma FROM orders WHERE id = ?", id)[0].ma);
const noi = (db: { prepare: (sql: string) => { all: () => unknown[] } }, cau: string[] = []) => dbChiDoc((sql: string) => { cau.push(sql); return db.prepare(sql).all().map((r) => ({ ...(r as object) })); });

/** Cơ sở dữ liệu dựng từ các migration trước 0242, mang cùng dữ liệu (chép các cột có ở cả hai bên; gỡ trigger, tắt khoá ngoại chỉ ở bản chép). */
function banTruoc0242(w: W): DatabaseSync {
  const thuMuc = new URL("../migrations/", import.meta.url);
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(thuMuc).filter((x) => x.endsWith(".sql") && x < "0242").sort()) db.exec(readFileSync(new URL(f, thuMuc), "utf8"));
  db.exec("PRAGMA foreign_keys = OFF");
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'").all()) db.exec(`DROP TRIGGER "${t.name}"`);
  const cot = (d: { prepare: (s: string) => { all: (...a: string[]) => unknown[] } }, t: string) => d.prepare("SELECT name FROM pragma_table_info(?)").all(t).map((r) => String((r as { name: string }).name));
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]) {
    const ds = cot(w.sqlite, name).filter((c) => cot(db, name).includes(c));
    if (ds.length === 0) continue;
    db.exec(`DELETE FROM "${name}"`);
    const chen = db.prepare(`INSERT INTO "${name}" (${ds.map((c) => `"${c}"`).join(", ")}) VALUES (${ds.map(() => "?").join(", ")})`);
    for (const r of w.sqlite.prepare(`SELECT ${ds.map((c) => `"${c}"`).join(", ")} FROM "${name}"`).all() as Record<string, any>[]) chen.run(...ds.map((c) => r[c]));
  }
  return db;
}
/** Sáu đơn đang mở, một đơn đã xoá, ba nháp: mỗi nhóm của bảng có ít nhất một đơn và một đơn không thuộc nhóm. */
async function gieo() {
  const w = await dung({ checkin: true });
  const coc = await donA(w, { declaredDeposit: 500_000 });
  const trong = await donB(w);
  const nopCho = await donB(w);
  assert.equal((await ghiThay(w, nopCho, 100_000)).status, 201);
  const thuHo = await donB(w);
  phuTrach(w, thuHo);
  assert.equal((await thu(w, thuHo, HDV, 300_000, "toi")).status, 201);
  const daNop = await donB(w, {}, [dvMau()], ORG);
  const n = await ghiThay(w, daNop, 997_500);
  assert.equal(n.status, 201, n.text);
  assert.equal((await xacNhanNop(w, daNop)).status, 200);
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(ngayVN(9), daNop);
  // Nhóm (a) của ADR-0280 Đ1 mục 9: bản chụp hoa hồng ghi cho bên khác bên đặt.
  const banChup = await donB(w);
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'ord_service_terms'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("UPDATE ord_service_terms SET beneficiary_party_id = ? WHERE order_id = ?").run(ORG, banChup);
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(NGAY, banChup); // đúng ngày mốc: tính là «từ ngày đó trở đi»
  // Khoản mang vai nhân viên mà người thu chính là bên đặt (đối tác tự lập đơn rồi ghi «Tôi thu») vẫn là tiền phía đối tác.
  w.sqlite.exec("DROP TRIGGER bil_payment_receipt_no_update");
  w.sqlite.prepare("UPDATE bil_payment_receipt SET collector_role_code = 'STAFF' WHERE order_id = ?").run(coc);
  const xoa = await donB(w);
  assert.equal((await w.call("POST", `/api/orders/${xoa}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn, xoá thử" } })).status, 200);
  const nhap = async (them: object, ben: string | null = BEN) => (await w.call("POST", "/api/orders", { as: SALES, body: than({ ...(ben ? { bookerPartyId: ben } : { newBooker: { fullName: "Người Mua Mới", phone: "0988777123" } }), ...them }) })).json.order.id as string;
  const checkin = await nhap({ traLucCheckin: true });
  await nhap({});
  w.gieoCapNguoiMuaMoi();
  await nhap({ traLucCheckin: true }, null);
  return { w, coc, trong, nopCho, thuHo, daNop, banChup, checkin };
}
const nhom = (b: any, loc: (d: any) => boolean) => b.dong.filter(loc).map((d: any) => d.ma).sort();

test("đủ nhóm của đề xuất B mục 9, cùng kết quả trên cơ sở dữ liệu trước và sau 0242; mọi câu là câu đọc; không tên, không số điện thoại", async () => {
  const g = await gieo();
  const { w } = g;
  const ham = await napHam();
  const sauCau: string[] = [];
  const sau = await tinhBang(noi(w.sqlite, sauCau), ham, NGAY);
  const cu = banTruoc0242(w);
  assert.equal(cu.prepare("SELECT count(*) AS n FROM pragma_table_info('orders') WHERE name = 'agent_ledger_basis'").get()!.n, 0, "bản chép chưa có 0242");
  const truocCau: string[] = [];
  const truoc = await tinhBang(noi(cu, truocCau), ham, NGAY);
  assert.deepEqual([truoc.coDau, sau.coDau], [false, true]);
  assert.deepEqual({ ...truoc, coDau: null }, { ...sau, coDau: null });
  const m = (...ids: string[]) => ids.map((id) => ma(w, id)).sort();
  assert.deepEqual(nhom(truoc, () => true), m(g.coc, g.trong, g.nopCho, g.thuHo, g.daNop, g.banChup), "đơn đã xoá, nháp không tính");
  assert.deepEqual(nhom(truoc, (d) => !d.truoc), m(g.daNop, g.banChup));
  assert.deepEqual(nhom(truoc, (d) => d.phiaDoiTac), m(g.coc, g.daNop), "khoản khách đặt cọc cho đối tác; khoản khai kèm lệnh nộp đủ");
  assert.deepEqual(nhom(truoc, (d) => d.nopCho), m(g.nopCho));
  assert.deepEqual(nhom(truoc, (d) => d.thuTourDao), m(g.thuHo));
  assert.deepEqual(nhom(truoc, (d) => d.chuaCoDongDoiTac), m(g.trong, g.nopCho, g.thuHo, g.banChup));
  assert.deepEqual(nhom(truoc, (d) => d.muc9 === "ban-chup"), m(g.banChup));
  assert.deepEqual(truoc.nhap.map((n: any) => n.ma), m(g.checkin), "chỉ nháp check-in của đối tác, không tính người mua chỉ mang loại «Khách lẻ»");
  for (const cau of [truocCau, sauCau]) { assert.ok(cau.length > 5); for (const c of cau) assert.ok(laCauDoc(c), c.slice(0, 80)); }
  assert.ok(truocCau.every((c) => c === CAU_DA_CO_DAU || !/agent_ledger_basis|collect_on_behalf|v_ord_so_luong_a|bil_ledger_basis_start/.test(c)), "không chạm thứ của 0242");
  const chu = inBang(truoc);
  assert.match(chu, /: 6 đơn, trong đó 6 đơn của đối tác/);
  assert.doesNotMatch(chu, /Khách Thử|Đối Tác Hưởng|Sunrise|Người Mua|\b0\d{9}\b/);
});

test("sau 0242: đơn đã theo luật mới không nằm trong bảng; nháp đã có người xem số nhờ thu hộ thì thôi nhắc; nháp đang chờ văn phòng được ghi rõ", async () => {
  const w = await dung({ checkin: true });
  const cu = await donB(w);
  await datMocSo(w);
  await donB(w);
  const lap = async (them: object) => (await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, traLucCheckin: true, ...them }) })).json.order.id as string;
  await lap({ nhoThuHo: 0, daXemThuHo: true });
  await lap({ nhoThuHo: 550_000 });
  const chua = await lap({});
  const at = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO ord_confirm_request (id, order_id, submitted_at, submitted_by, deadline_at, created_at, updated_at) VALUES ('yc-1', ?, ?, ?, '2099-01-01T00:00:00.000Z', ?, ?)").run(chua, at, SALES, at, at);
  const b = await tinhBang(noi(w.sqlite), await napHam(), NGAY);
  assert.deepEqual([nhom(b, () => true), b.nhap], [[ma(w, cu)], [{ ma: ma(w, chua), ngayDi: ngayVN(3), choDuyet: true }]]);
  assert.match(inBang(b), /đang chờ văn phòng xác nhận/);
});

test("bộ nối từ chối câu ghi và lô ghi; vị từ «đối tác trả phí» là của máy chủ", async () => {
  const db = noi((await dung()).sqlite);
  await assert.rejects(() => db.prepare("UPDATE orders SET total = 0").all(), /chỉ đọc từ chối/);
  await assert.rejects(() => db.prepare("SELECT 1; DELETE FROM orders").all(), /chỉ đọc từ chối/);
  await assert.rejects(() => db.batch(), /không chạy lô ghi/);
  assert.match(readFileSync(new URL("../scripts/bang-don-dang-mo-adr-0283.mjs", import.meta.url), "utf8"), /export \{ VE_BEN_DAT_HUONG \} from "\.\/modules\/orders\/chang-hanh-khach-repo"/);
});
