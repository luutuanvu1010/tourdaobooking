// «CHÍNH SÁCH GIÁ» (ADR-0266) qua ứng dụng THẬT trên SQLite — route xem / đặt / duyệt / kết thúc của `catalog`: quyền (bài kiểm 3), kiểm lúc đặt (Đ1 mục 5), bảng chỉ thêm
// (bài kiểm 4, phần qua route), nhật ký không chép bảng giá. Phần giá trên đơn: src/modules/orders/chinh-sach-gia-don-route.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, ADM, INTERN, PARTNER, SUP, inDays, setup } from "../../../tests/audit/xac-nhan-khung.mjs";
import { seedStaff } from "../../../tests/audit/harness.mjs";

type W = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const QL = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"; // Quản lý bán hàng
const HR = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"; // Nhân sự
const URL_C = "/api/catalog/chinh-sach-gia";
const NHOM = "HTA";
const AT = "2026-01-01T00:00:00.000Z";

function the(): W {
  const w = setup();
  seedStaff(w.sqlite, { id: QL, phone: "0900000010", name: "Quản lý", perms: ["SALES", "SALES_MANAGER"] });
  seedStaff(w.sqlite, { id: HR, phone: "0900000011", name: "Nhân sự", perms: ["HR"] });
  // ZA1 (người lớn 500.000) và ZB1 (người lớn 300.000) vào nhóm HTA; cả hai chỉ bán vé người lớn.
  let n = 0;
  for (const c of ["ZA1", "ZB1"]) w.sqlite.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)").run(`g-${++n}`, c, NHOM, AT, AT, AT);
  return w;
}
const than = (x: Record<string, unknown> = {}) => ({ nhom: NHOM, tuNgay: inDays(5), denNgay: inDays(40), dong: [{ ma: "ZA1", gia: { adult: 550000 } }], ...x });
const dat = (w: W, body: Record<string, unknown>, as: string) => w.call("POST", URL_C, { as, body });
async function datOk(w: W, body: Record<string, unknown>, as = QL): Promise<string> {
  const r = await dat(w, body, as);
  assert.equal(r.status, 201, r.text);
  return r.json.chinhSach.id as string;
}
const duyet = (w: W, id: string, as: string) => w.call("POST", `${URL_C}/${id}/duyet`, { as, body: {} });
const ketThuc = (w: W, id: string, as: string) => w.call("POST", `${URL_C}/${id}/ket-thuc`, { as, body: {} });
const nk = (w: W, action: string) => w.q("SELECT detail, target_type FROM audit_log WHERE action = ?", action) as { detail: string; target_type: string }[];

test("bài kiểm 3: Bán hàng, Thực tập, Đối tác, Nhân sự ⇒ 403 ở cả bốn route; Quản lý bán hàng, Quản trị, Kế toán, Toàn quyền đặt được", async () => {
  const w = the();
  for (const as of [A, INTERN, PARTNER, HR]) {
    assert.equal((await dat(w, than(), as)).status, 403, as);
    assert.equal((await w.call("GET", `${URL_C}?nhom=${NHOM}`, { as })).status, 403, as);
  }
  for (const as of [QL, ADM, ACC, SUP]) await datOk(w, than(), as);
  const id = await datOk(w, than(), QL);
  for (const as of [A, INTERN, PARTNER, HR]) {
    assert.equal((await duyet(w, id, as)).status, 403, as);
    assert.equal((await ketThuc(w, id, as)).status, 403, as);
  }
});

test("bài kiểm 3 (câu 3a): người đặt tự duyệt ⇒ 403, Toàn quyền tự duyệt cũng không; Kế toán đặt, Quản lý bán hàng duyệt ⇒ đạt; duyệt lần hai ⇒ 409", async () => {
  const w = the();
  const id = await datOk(w, than(), ACC);
  const tu = await duyet(w, id, ACC);
  assert.equal(tu.status, 403, tu.text);
  assert.equal(tu.json.error.code, "price_policy_self_approve");
  const idS = await datOk(w, than(), SUP);
  assert.equal((await duyet(w, idS, SUP)).status, 403);
  const ok = await duyet(w, id, QL);
  assert.equal(ok.status, 200, ok.text);
  assert.equal(ok.json.chinhSach.daDuyet, true);
  assert.equal((await duyet(w, id, ADM)).status, 409);
  const ds = (await w.call("GET", `${URL_C}?nhom=${NHOM}`, { as: ACC })).json;
  const cs = ds.chinhSach.find((c: { id: string }) => c.id === id);
  assert.equal(cs.cuaToi, true);
  assert.deepEqual(cs.dong.map((d: { ma: string; gia: { adult: number } }) => [d.ma, d.gia.adult]), [["ZA1", 550000]]);
  assert.deepEqual(ds.dichVu.map((d: { ma: string; gia: { adult: number } }) => [d.ma, d.gia.adult]).sort(), [["ZA1", 500000], ["ZB1", 300000]], "form làm sẵn mọi dịch vụ đang thuộc nhóm với giá hiện tại");
  assert.throws(() => w.sqlite.exec(`UPDATE ctl_price_policy SET approved_at = '${AT}', approved_by = created_by WHERE id = '${idS}'`), /CHECK/);
});

test("Đ1 mục 5: kiểm lúc đặt — ngày cuối quá khứ, khoảng ngược, mã không thuộc nhóm, giá lẻ / âm, dòng không ô giá, ô của loại khách không bán, trùng mã, không dòng ⇒ 400", async () => {
  const w = the();
  for (const [x, cau] of [
    [{ tuNgay: inDays(-5), denNgay: inDays(-1) }, /đã qua/],
    [{ tuNgay: inDays(9), denNgay: inDays(5) }, /không được trước/],
    [{ nhom: "KHONG" }, /Nhóm dịch vụ không có/],
    [{ dong: [] }, /ít nhất một dịch vụ/],
    [{ dong: [{ ma: "KHONG_CO", gia: { adult: 1 } }] }, /không thuộc nhóm/],
    [{ dong: [{ ma: "ZA1", gia: { adult: 1.5 } }] }, /số đồng nguyên/],
    [{ dong: [{ ma: "ZA1", gia: { adult: -1 } }] }, /số đồng nguyên/],
    [{ dong: [{ ma: "ZA1", gia: {} }] }, /ít nhất một ô giá/],
    [{ dong: [{ ma: "ZA1", gia: { child: 200000 } }] }, /không bán vé trẻ em/],
    [{ dong: [{ ma: "ZA1", gia: { adult: 1 } }, { ma: "ZA1", gia: { adult: 2 } }] }, /hai lần/],
    [{ ghiChu: "x".repeat(201) }, /200 ký tự/],
  ] as const) {
    const r = await dat(w, than(x), QL);
    assert.equal(r.status, 400, `${JSON.stringify(x)}: ${r.text}`);
    assert.match(r.json.error.message, cau);
  }
  assert.equal((w.q("SELECT count(*) AS n FROM ctl_price_policy")[0] as { n: number }).n, 0, "không lô ghi nào lọt");
  // Hai chính sách chồng ngày cùng nhóm: ĐƯỢC (Đ1 mục 4).
  await datOk(w, than());
  await datOk(w, than({ tuNgay: inDays(20), denNgay: inDays(60), dong: [{ ma: "ZA1", gia: { adult: 600000 } }, { ma: "ZB1", gia: { adult: 350000 } }] }));
});

test("kết thúc: cả chính sách chờ duyệt; kết thúc lần hai ⇒ 409; đã kết thúc không duyệt được; nhật ký nêu nhóm, khoảng, số dòng — không chép giá", async () => {
  const w = the();
  const id = await datOk(w, than({ dong: [{ ma: "ZA1", gia: { adult: 550000 } }, { ma: "ZB1", gia: { adult: 320000 } }] }));
  assert.equal((await ketThuc(w, id, ACC)).status, 200);
  assert.equal((await ketThuc(w, id, ADM)).status, 409);
  assert.equal((await duyet(w, id, ACC)).status, 409);
  assert.equal(nk(w, "catalog_price_policy_ended").length, 1);
  const d = nk(w, "catalog_price_policy_added")[0]!;
  assert.equal(d.target_type, "catalog");
  assert.match(d.detail, /Nhóm /);
  assert.match(d.detail, /2 dịch vụ/);
  assert.doesNotMatch(d.detail, /550\.000|320\.000/, "không chép bảng giá vào nhật ký");
  assert.throws(() => w.sqlite.exec(`DELETE FROM ctl_price_policy WHERE id = '${id}'`), /ctl_append_only/);
  assert.equal((await w.call("GET", `${URL_C}?nhom=${NHOM}`, { as: QL })).json.chinhSach.length, 0, "đã kết thúc không còn trong danh sách");
  const id2 = await datOk(w, than());
  assert.equal((await duyet(w, id2, ACC)).status, 200);
  assert.equal(nk(w, "catalog_price_policy_approved").length, 1);
});

test("Đ3 mục 1: Kế toán vào được màn hẹp Dịch vụ & giá (ô chính sách giá cùng hàng ô mùa vụ); Bán hàng thường, Đối tác vẫn không", async () => {
  const { dungManHepDichVu } = await import("../../shared/permissions.ts");
  const nguoi = (permissions: string[]) => ({ id: "x", permissions }) as never;
  assert.equal(dungManHepDichVu(nguoi(["ACCOUNTING"])), true);
  assert.equal(dungManHepDichVu(nguoi(["SALES"])), false);
  assert.equal(dungManHepDichVu(nguoi(["PARTNER"])), false);
});

test("ADR-0238 Phần 3: dịch vụ ở Thùng rác — dòng giá của nó không hiện ở danh sách, không có trong form làm sẵn; đặt chính sách có dòng của nó ⇒ không ghi; duyệt chính sách chứa nó ⇒ 410", async () => {
  const w = the();
  const id = await datOk(w, than({ dong: [{ ma: "ZA1", gia: { adult: 550000 } }, { ma: "ZB1", gia: { adult: 320000 } }] }));
  w.sqlite.prepare("INSERT INTO catalog_override (code, hidden, updated_at) VALUES ('ZB1', 1, ?)").run(AT); // xoá đòi ngừng bán trước (trigger 0199)
  w.sqlite.prepare("INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES ('tr-zb1', 'ZB1', ?, 's', ?, 's', ?, 's')").run(AT, AT, AT);
  const ds = (await w.call("GET", `${URL_C}?nhom=${NHOM}`, { as: QL })).json;
  assert.deepEqual(ds.chinhSach[0].dong.map((d: { ma: string }) => d.ma), ["ZA1"]);
  assert.deepEqual(ds.dichVu.map((d: { ma: string }) => d.ma), ["ZA1"]);
  assert.doesNotMatch(JSON.stringify(ds), /ZB1|Tour thường/);
  const r = await dat(w, than({ dong: [{ ma: "ZB1", gia: { adult: 1 } }] }), QL);
  assert.equal(r.status, 400, r.text);
  assert.equal((await duyet(w, id, ACC)).status, 410);
});
