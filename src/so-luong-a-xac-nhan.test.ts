// ADR-0283 Đ1 (lát L1): câu xác nhận ghi dấu luật sổ theo bên đặt và mốc, ở cả ba cửa xác nhận; cờ `soLuongA` của đơn; đổi bên đặt sau xác nhận. Qua ứng dụng thật (SQLite tạm).
// Đơn dấu 1 ở lát này còn nửa vời (sổ chưa đổi cách ghi — L2, L5): bài chỉ kiểm dấu, cờ, và luật đổi bên đặt. Tên, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, DT, KT, ORG, QL, SALES, SUP, donA, donB, donC, dung, dvCoPhi, dvMau, loi, ngayVN, than } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { dauSoLucXacNhan } from "./shared/so-luong-a.ts";

type W = Awaited<ReturnType<typeof dung>>;
const datMoc = async (w: W, ngay: string | null) => {
  const { tuLuc } = (await w.call("GET", "/api/moc-so-luong-a", { as: SUP })).json;
  const r = await w.call("POST", "/api/moc-so-luong-a", { as: SUP, body: { ngay, tuLucDaDoc: tuLuc } });
  assert.equal(r.status, 200, r.text);
};
const dau = (w: W, id: string) => { const r = w.q("SELECT agent_ledger_basis AS so, transfer_fee_on_booker AS phi FROM orders WHERE id = ?", id)[0]; return [r.so, r.phi]; };
const co = async (w: W, id: string, as = SUP) => (await w.call("GET", `/api/orders/${id}`, { as })).json.order.soLuongA;
const lapNhap = async (w: W, them: Record<string, unknown> = { bookerPartyId: BEN }, dv = [dvMau()]) => {
  const r = await w.call("POST", "/api/orders", { as: SALES, body: than(them, dv) });
  assert.equal(r.status, 201, r.text);
  return r.json.order as { id: string; soLuongA: boolean | null };
};
const xacNhan = (w: W, id: string) => w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } });
const xacNhanDuoc = async (w: W, id: string) => { const r = await xacNhan(w, id); assert.equal(r.status, 200, r.text); return r.json.order; };
const KHACH_LE = { newBooker: { fullName: "Người Mua", phone: "0988777666" } };
const doiKhach = async (w: W, id: string, them: Record<string, unknown>) => {
  const o = (await w.call("GET", `/api/orders/${id}`, { as: ADM })).json.order;
  return w.call("PUT", `/api/orders/${id}/booker`, { as: ADM, body: { customerName: o.customerName, customerPhone: o.customerPhone, expectedUpdatedAt: o.updatedAt, ...them } });
};

test("chưa có mốc: 0 đơn, 0 nháp theo luật mới, ở cả ba nhóm người lập", async () => {
  const w = await dung();
  const nhap = await lapNhap(w);
  assert.equal(nhap.soLuongA, false);
  const ids = [await donA(w), await donB(w), await donC(w)];
  for (const id of ids) { assert.deepEqual(dau(w, id), [0, 1]); assert.equal(await co(w, id), false); }
  assert.equal(await co(w, nhap.id, SALES), false);
  assert.equal(Number(w.q("SELECT count(*) AS n FROM orders WHERE agent_ledger_basis = 1")[0].n), 0);
});

test("mốc = hôm nay: đơn đối tác (tự lập, văn phòng lập, tổ chức) ra dấu 1; đơn «Khách lẻ» ra 0; mọi đơn dấu 1 mang dấu phí 1; nháp hiện đúng cờ trước khi xác nhận", async () => {
  const w = await dung();
  const truocMoc = await donB(w);
  await datMoc(w, ngayVN(0));
  for (const id of [await donA(w), await donB(w), await donC(w)]) { assert.deepEqual(dau(w, id), [1, 1]); assert.equal(await co(w, id), true); }
  const doiTac = await lapNhap(w);
  assert.equal(doiTac.soLuongA, true);
  assert.equal((await xacNhanDuoc(w, doiTac.id)).soLuongA, true);
  const le = await lapNhap(w, KHACH_LE);
  assert.equal(le.soLuongA, false);
  assert.equal((await xacNhanDuoc(w, le.id)).soLuongA, false);
  assert.deepEqual(dau(w, le.id), [0, 0]);
  assert.deepEqual(dau(w, truocMoc), [0, 1], "đơn xác nhận trước mốc giữ luật cũ");
  assert.equal(await co(w, truocMoc), false);
  assert.equal(Number(w.q("SELECT count(*) AS n FROM orders WHERE agent_ledger_basis = 1 AND transfer_fee_on_booker IS NOT 1")[0].n), 0);
});

test("mốc ngày mai: đơn xác nhận hôm nay vẫn luật cũ; dừng mốc: đơn sau đó về luật cũ, đơn đã mang dấu 1 giữ nguyên", async () => {
  const w = await dung();
  await datMoc(w, ngayVN(1));
  assert.deepEqual(dau(w, await donB(w)), [0, 1]);
  await datMoc(w, ngayVN(0));
  const moi = await donB(w);
  await datMoc(w, null);
  assert.deepEqual(dau(w, await donB(w)), [0, 1]);
  assert.deepEqual(dau(w, moi), [1, 1]);
  assert.equal(await co(w, moi), true);
});

test("cửa «Còn vé» (đơn gửi đi xác nhận): dấu theo mốc LÚC xác nhận, không theo lúc gửi", async () => {
  const w = await dung();
  const luc = new Date(Date.now() - 1000).toISOString();
  w.sqlite.prepare("INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) VALUES ('co', 'SERVICE', 'ZC1', 1, ?, ?, ?)").run(luc, luc, luc);
  const r = await w.call("POST", "/api/orders", { as: DT, body: than() });
  const id = r.json.order.id as string;
  const gui = await w.call("POST", `/api/orders/${id}/gui-don`, { as: DT, body: {} });
  assert.equal(gui.json.nhanh, "A", gui.text);
  await datMoc(w, ngayVN(0));
  const yc = w.q("SELECT id FROM ord_confirm_request WHERE order_id = ?", id)[0].id;
  const moc = w.q("SELECT updated_at AS u FROM orders WHERE id = ?", id)[0].u;
  const q = await w.call("POST", `/api/orders/${id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: yc, updatedAt: moc } });
  assert.equal(q.status, 200, q.text);
  assert.deepEqual(dau(w, id), [1, 1]);
});

test("đổi bên đặt đơn dấu 1: sang «Khách lẻ» ⇒ 409, không đổi gì, dù đơn không có phí; sang đối tác khác được, dấu giữ 1", async () => {
  const w = await dung();
  await datMoc(w, ngayVN(0));
  const id = await donB(w);
  const truoc = { ...w.q("SELECT * FROM orders WHERE id = ?", id)[0] };
  const r = await doiKhach(w, id, KHACH_LE);
  assert.deepEqual([loi(r).status, loi(r).ma], [409, "don_can_doi_tac"], r.text); // đúng câu của cổng, không phải «vừa được người khác sửa» của lớp SQL
  assert.deepEqual({ ...w.q("SELECT * FROM orders WHERE id = ?", id)[0] }, truoc);
  const s = await doiKhach(w, id, { bookerPartyId: ORG });
  assert.equal(s.status, 200, s.text);
  assert.deepEqual([dau(w, id), s.json.order.bookerPartyId, s.json.order.soLuongA], [[1, 1], ORG, true]);
});

test("đổi bên đặt đơn dấu 1 có phí đưa đón sang «Khách lẻ» ⇒ 409 (câu cũ của phí); đổi tên khách mà giữ bên đặt thì được", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  await datMoc(w, ngayVN(0));
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  assert.equal(loi(await doiKhach(w, id, KHACH_LE)).ma, "phi_don_can_doi_tac");
  const r = await doiKhach(w, id, { bookerPartyId: BEN, customerName: "Khách Đổi Tên" });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.order.customerName, "Khách Đổi Tên");
});

test("lớp SQL của câu đổi bên đặt: vai của bên mới bị đóng GIỮA lúc kiểm và lúc ghi ⇒ không đổi gì", async () => {
  const w = await dung();
  await datMoc(w, ngayVN(0));
  const id = await donB(w);
  // Bên mới mang «Khách lẻ» kèm loại đối tác; đóng loại đối tác ngay trước lô: hồ sơ vẫn gắn được (còn «Khách lẻ») nhưng thôi là «đối tác trả phí» — chỉ vế gác của câu đổi thấy.
  const AT = "2026-10-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-org-le', ?, 'LD_MUA_MOI', '2026-01-01', ?, ?)").run(ORG, AT, AT);
  let daChen = false;
  w.chenTruocLo((stmts: any[]) => stmts.some((s) => /UPDATE orders SET customer_name/.test(s.sql)), async () => {
    daChen = true;
    w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-06-01', updated_at = ? WHERE id = 'r-org-a'").run(AT);
  });
  const r = await doiKhach(w, id, { bookerPartyId: ORG });
  assert.ok(daChen, "chống bài rỗng");
  assert.equal(r.status, 409, r.text);
  assert.equal(w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", id)[0].b, BEN);
});

test("đơn dấu 1 mà bên đặt đã thôi vai đối tác: giữ nguyên bên đặt thì vẫn sửa được tên, số điện thoại khách; đổi sang bên khác cũng thôi vai thì không", async () => {
  const w = await dung();
  await datMoc(w, ngayVN(0));
  const id = await donB(w);
  const AT = "2026-10-01T00:00:00.000Z";
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-06-01', updated_at = ? WHERE party_id = ? AND valid_to_date IS NULL").run(AT, BEN);
  const r = await doiKhach(w, id, { bookerPartyId: BEN, customerName: "Khách Đổi Tên", customerPhone: "0977666555" });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([r.json.order.customerName, r.json.order.bookerPartyId, ...dau(w, id)], ["Khách Đổi Tên", BEN, 1, 1]);
  assert.deepEqual({ ...w.q("SELECT partner_cash_only AS mat, booker_partner_snapshot AS dt FROM orders WHERE id = ?", id)[0] }, { mat: 1, dt: 1 }, "chỉ sửa tên khách: đơn vẫn là đơn đối tác, vẫn chỉ nhận tiền mặt");
});

test("lưu nháp (PUT) trả cờ theo mốc và bên đặt đang lưu: đối tác = true, đổi sang «Khách lẻ» = false, chưa có mốc = false", async () => {
  const w = await dung();
  const luu = async (id: string, them: Record<string, unknown>) => {
    const o = (await w.call("GET", `/api/orders/${id}`, { as: SALES })).json.order;
    const r = await w.call("PUT", `/api/orders/${id}`, { as: SALES, body: { ...than(them), expectedUpdatedAt: o.updatedAt } });
    assert.equal(r.status, 200, r.text);
    return r.json.order.soLuongA;
  };
  const nhap = await lapNhap(w);
  assert.equal(await luu(nhap.id, { bookerPartyId: BEN }), false);
  await datMoc(w, ngayVN(0));
  assert.equal(await luu(nhap.id, { bookerPartyId: BEN }), true);
  assert.equal(await luu(nhap.id, KHACH_LE), false);
});

test("gộp hồ sơ bên đặt của đơn dấu 1: đơn theo hồ sơ còn lại, giữ dấu 1", async () => {
  const w = await dung();
  await datMoc(w, ngayVN(0));
  const lap = async () => {
    const r = await w.call("POST", "/api/parties", { as: ADM, body: { kind: "PERSON", fullName: "Trần Gộp", contacts: [{ kind: "PHONE", value: "0966555444" }] } });
    assert.equal(r.status, 201, r.text);
    return r.json.party.id as string;
  };
  const A = await lap();
  const AT = "2026-10-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-gop', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(A, AT, AT);
  const id = await donB(w, {}, [dvMau()], A);
  assert.deepEqual(dau(w, id), [1, 1]);
  // Luật gộp đòi hồ sơ phụ thôi vai đối tác trước (merge_source_account_role).
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-06-01', updated_at = ? WHERE id = 'r-gop'").run(AT);
  const r = await w.call("POST", `/api/parties/${A}/merge`, { as: ADM, body: { intoPartyId: BEN, xacNhan: "Trần Gộp" } });
  assert.equal(r.status, 200, r.text);
  assert.equal(w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", id)[0].b, BEN);
  assert.deepEqual([dau(w, id), await co(w, id)], [[1, 1], true]);
});

for (const [ten, batDau, chen, dauDuKien] of [
  ["dự kiến dấu 1, vai đóng chen giữa", null, "UPDATE pty_party_role SET valid_to_date = '2026-06-01', updated_at = '2026-10-01T00:00:00.000Z' WHERE id = 'r-org-a'", 1],
  ["dự kiến dấu 0, vai mở chen giữa", "UPDATE pty_party_role SET valid_to_date = '2026-06-01', updated_at = '2026-10-01T00:00:00.000Z' WHERE id = 'r-org-a'", "UPDATE pty_party_role SET valid_to_date = NULL, updated_at = '2026-10-02T00:00:00.000Z' WHERE id = 'r-org-a'", 0],
] as const) {
  test(`ADR-0283 Đ2 — vai của bên đặt đổi GIỮA lúc kiểm và lúc ghi (${ten}): đơn không xác nhận, không khoản thu, không dòng sổ, số khai còn nguyên`, async () => {
    const w = await dung();
    await datMoc(w, ngayVN(0));
    const AT = "2026-10-01T00:00:00.000Z";
    // Hồ sơ luôn mang «Khách lẻ» nên vẫn là bên đặt hợp lệ; chỉ việc là «đối tác trả phí» hay không đổi theo loại kia.
    w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-org-le', ?, 'LD_MUA_MOI', '2026-01-01', ?, ?)").run(ORG, AT, AT);
    if (batDau) w.sqlite.exec(batDau);
    const nhap = await lapNhap(w, { bookerPartyId: ORG, declaredDeposit: 500_000 });
    assert.equal(nhap.soLuongA, dauDuKien === 1);
    let daChen = false;
    w.chenTruocLo((stmts: any[]) => stmts.some((s) => /UPDATE orders SET status = 'confirmed'/.test(s.sql)), async () => { daChen = true; w.sqlite.exec(chen); });
    const r = await xacNhan(w, nhap.id);
    assert.ok(daChen, "chống bài rỗng");
    assert.equal(r.status, 409, r.text);
    assert.deepEqual({ ...w.q("SELECT status, declared_deposit AS k, agent_ledger_basis AS d FROM orders WHERE id = ?", nhap.id)[0] }, { status: "draft", k: 500_000, d: null });
    for (const b of ["bil_payment_receipt", "bil_debt_line", "ord_service_terms"]) assert.equal(Number(w.q(`SELECT count(*) AS n FROM ${b} WHERE order_id = ?`, nhap.id)[0].n), 0, b);
  });
}

test("ADR-0283 Đ2 — cùng ca đua ở cửa «Còn vé» kèm đổi ngày đi: CẢ lô lui, ngày đi cũ còn nguyên, yêu cầu còn chờ", async () => {
  const w = await dung();
  await datMoc(w, ngayVN(0));
  const AT = "2026-10-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-org-le', ?, 'LD_MUA_MOI', '2026-01-01', ?, ?)").run(ORG, AT, AT);
  const luc = new Date(Date.now() - 1000).toISOString();
  w.sqlite.prepare("INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) VALUES ('co', 'SERVICE', 'ZC1', 1, ?, ?, ?)").run(luc, luc, luc);
  const nhap = await lapNhap(w, { bookerPartyId: ORG, declaredDeposit: 500_000 });
  const gui = await w.call("POST", `/api/orders/${nhap.id}/gui-xac-nhan`, { as: SALES, body: {} });
  assert.ok(gui.status < 300, gui.text);
  const ngay = () => w.q("SELECT depart_date AS d FROM order_service WHERE order_id = ?", nhap.id)[0].d;
  const cu = ngay();
  let daChen = false;
  w.chenTruocLo((stmts: any[]) => stmts.some((s) => /UPDATE orders SET status = 'confirmed'/.test(s.sql)), async () => { daChen = true; w.sqlite.exec("UPDATE pty_party_role SET valid_to_date = '2026-06-01', updated_at = '2026-10-01T00:00:00.000Z' WHERE id = 'r-org-a'"); });
  const yc = w.q("SELECT id FROM ord_confirm_request WHERE order_id = ?", nhap.id)[0].id;
  const q = await w.call("POST", `/api/orders/${nhap.id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: yc, updatedAt: w.q("SELECT updated_at AS u FROM orders WHERE id = ?", nhap.id)[0].u, ngayDi: ngayVN(10) } });
  assert.ok(daChen, "chống bài rỗng");
  assert.equal(q.status, 409, q.text);
  assert.deepEqual([w.q("SELECT status FROM orders WHERE id = ?", nhap.id)[0].status, ngay(), w.q("SELECT decided_at AS d FROM ord_confirm_request WHERE id = ?", yc)[0].d], ["draft", cu, null]);
});

test("không đọc được mốc ⇒ lệnh xác nhận 503, đơn ở lại nháp; vẫn xem được đơn, cờ của nháp = null (chưa xét), không phải false", async () => {
  const w = await dung();
  const nhap = await lapNhap(w);
  w.sqlite.exec("ALTER TABLE bil_ledger_basis_start RENAME TO tam_mat");
  const r = await xacNhan(w, nhap.id);
  assert.deepEqual([r.status, r.json.error.code], [503, "moc_so_chua_doc_duoc"]);
  assert.equal(w.q("SELECT status FROM orders WHERE id = ?", nhap.id)[0].status, "draft");
  assert.equal(await co(w, nhap.id, SALES), null);
});

test("một luật hai phía: vế SQL của câu xác nhận trùng `dauSoLucXacNhan` ở mọi tổ hợp bên đặt × mốc", async () => {
  for (const [ten, them, traPhi] of [["đối tác", { bookerPartyId: BEN }, true], ["Khách lẻ", KHACH_LE, false]] as const) {
    for (const moc of [null, 0, 1]) {
      const w = await dung();
      if (moc !== null) await datMoc(w, ngayVN(moc));
      const d = await lapNhap(w, them);
      await xacNhanDuoc(w, d.id);
      assert.equal(dau(w, d.id)[0], dauSoLucXacNhan({ benDatTraPhi: traPhi, moc: moc === null ? null : ngayVN(moc), homNay: ngayVN(0) }), `${ten}, mốc ${moc}`);
    }
  }
});

test("tĩnh: mọi lời gọi soanXacNhan của route truyền `mocSo.moc` lấy từ mocSoLuongAChoLenh trong CHÍNH handler đó, đọc đúng một lần", () => {
  let so = 0;
  for (const f of ["index.ts", "xac-nhan-route.ts"]) {
    const src = readFileSync(new URL(`./modules/orders/${f}`, import.meta.url), "utf8");
    for (const m of src.matchAll(/(?<!function )soanXacNhan\(/g)) {
      if (/^\s*import /.test(src.slice(src.lastIndexOf("\n", m.index) + 1))) continue;
      so++;
      const dauRoute = src.lastIndexOf("route(\"", m.index);
      const than = src.slice(dauRoute, src.indexOf("\n", m.index));
      assert.match(src.slice(m.index, src.indexOf("\n", m.index)), /phiSo\.cau, mocSo\.moc, dauSo, \{/, f);
      assert.equal(than.split("await mocSoLuongAChoLenh(mocSoLuongA)").length - 1, 1, `${f}: ${than.slice(0, 60)}`);
    }
  }
  assert.equal(so, 3, "ba cửa xác nhận — thêm cửa mới thì truyền mốc rồi sửa số này");
});
