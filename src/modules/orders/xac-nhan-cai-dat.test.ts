// ADR-0136 Đ1, Đ5 — Task 3.3 (lát 4): cài đặt cờ «cần xác nhận» theo dịch vụ / nhóm và công tắc «nội bộ tự xác nhận». Chỉ Toàn quyền (ô settings.ops) ghi; mỗi lần đổi là MỘT dòng mới
// chỉ-thêm kèm nhật ký không gắn đơn; gửi lại đúng trạng thái đang hiệu lực = 200 không ghi gì. Chạy CẢ ứng dụng trên SQLite thật.
// ADR-0276 Đ1 (18/12/2026): dịch vụ / nhóm CHƯA có dòng cờ nào đang là «cần» ⇒ trạng thái đang hiệu lực của chúng là «cần»: gửi `true` không ghi, gửi `false` (gạt tắt) GHI dòng
// «không cần» — đường miễn. Mọi bài ở đây dựng khung KHÔNG khai sẵn dòng miễn (`kiemVeMacDinh`) để bảng cờ bắt đầu rỗng như bản chạy thật chưa ai gạt.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, ADM, H, INTERN, PARTNER, SUP, inDays, lap, leg, setup as setupKhung, svc } from "../../../tests/audit/xac-nhan-khung.mjs";

const setup = () => setupKhung({ kiemVeMacDinh: true });
const xacNhanThang = (w: any, id: string, as: string) => w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } });

const URL = "/api/cai-dat/xac-nhan-don";
const dat = (w: any, as: string, body: unknown) => w.call("POST", URL, { as, body });
const dongCo = (w: any) => w.q("SELECT count(*) AS n FROM ord_service_confirm_flag")[0].n as number;
const nhatKy = (w: any, action: string) => w.q("SELECT detail FROM audit_log WHERE action = ?", action) as { detail: string }[];

test("GET: Toàn quyền đọc được; mặc định chưa có dòng cờ nào (mọi dịch vụ theo mặc định «cần» — ADR-0276 Đ1) và công tắc tự xác nhận BẬT (migration gieo 1)", async () => {
  const w = setup();
  const r = await w.call("GET", URL, { as: SUP });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { dongCo: [], tuXacNhanNoiBo: true });
});

test("POST dịch vụ (ADR-0276 Đ1): gạt TẮT một dịch vụ đang theo mặc định → GHI dòng «không cần», GET thấy, nhật ký có, đơn dịch vụ ấy xác nhận ngay; gạt BẬT lại → dòng «cần» ghi rõ, đơn phải gửi kiểm vé", async () => {
  const w = setup();
  const ngay = inDays(3);
  const r = await dat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: false });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json.dongCo, [{ pham: "SERVICE", ma: "ZA1", canXacNhan: false }], "gạt tắt dịch vụ đang theo mặc định phải ghi được dòng «không cần»");
  assert.equal(nhatKy(w, "confirm_flag_changed").length, 1);
  assert.equal(nhatKy(w, "confirm_flag_changed")[0]!.detail, "Dịch vụ ZA1: không cần xác nhận");
  assert.equal(w.q("SELECT target_id FROM audit_log WHERE action = 'confirm_flag_changed'")[0].target_id ?? null, null, "không gắn đơn");
  // Đường miễn có hiệu lực thật: Đối tác gửi đơn dịch vụ ấy là xác nhận ngay (nhánh B); dịch vụ kia (không dòng) vẫn phải chờ.
  const mien = await lap(w, PARTNER, [svc("ZA1", ngay, [leg(ngay, "07:00")])]);
  const g = await w.call("POST", `/api/orders/${mien.id}/gui-don`, { as: PARTNER, body: {} });
  assert.deepEqual([g.status, g.json.nhanh], [200, "B"], g.text);
  const cho = await lap(w, PARTNER, [svc("ZB1", ngay)]);
  assert.equal((await w.call("POST", `/api/orders/${cho.id}/gui-don`, { as: PARTNER, body: {} })).json.nhanh, "A");
  const r2 = await dat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: true });
  assert.equal(r2.status, 200, r2.text);
  assert.deepEqual(r2.json.dongCo, [{ pham: "SERVICE", ma: "ZA1", canXacNhan: true }]);
  assert.equal(dongCo(w), 2, "chỉ-thêm: dòng cũ còn nguyên");
  const o = await lap(w, A, [svc("ZA1", ngay, [leg(ngay, "07:00")])]);
  assert.equal((await xacNhanThang(w, o.id, A)).json.error.code, "confirm_request_required", "dòng «cần» ghi rõ: cả người được tự quyết cũng phải gửi kiểm vé");
});

test("POST gửi đúng trạng thái đang hiệu lực = 200, KHÔNG ghi dòng, KHÔNG nhật ký — kể cả khi trạng thái đó đến từ mặc định «cần»", async () => {
  const w = setup();
  // chưa có dòng nào mà gửi true: mặc định đã là cần (ADR-0276 Đ1) ⇒ không ghi
  for (const ma of ["ZA1", "ZB1"]) assert.equal((await dat(w, SUP, { pham: "SERVICE", ma, canXacNhan: true })).status, 200);
  assert.equal(dongCo(w), 0);
  assert.equal(nhatKy(w, "confirm_flag_changed").length, 0);
  assert.equal((await dat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: false })).status, 200);
  const n = dongCo(w);
  assert.equal(n, 1);
  const r = await dat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: false });
  assert.equal(r.status, 200);
  assert.equal(dongCo(w), n);
  assert.equal(nhatKy(w, "confirm_flag_changed").length, 1);
});

test("POST nhóm (ADR-0276 Đ1): nhóm chưa có dòng đang là «cần» — gửi true không ghi, gạt TẮT ghi dòng nhóm «không cần» và vé của nhóm xác nhận ngay; nhóm lạ → 400", async () => {
  const w = setup();
  const t = new Date(Date.now() - 5000).toISOString();
  w.sqlite.exec(`INSERT OR IGNORE INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES ('TTB', 'Tour tham quan', 1, 1, '${t}', '${t}')`);
  w.sqlite.exec(`INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('g1', 'ZA1', 'TTB', 1, '${t}', '${t}', NULL, '${t}', NULL)`);
  const san = await dat(w, SUP, { pham: "GROUP", ma: "TTB", canXacNhan: true });
  assert.equal(san.status, 200, san.text);
  assert.deepEqual(san.json.dongCo, [], "nhóm chưa có dòng đã là cần: không ghi");
  const r = await dat(w, SUP, { pham: "GROUP", ma: "TTB", canXacNhan: false });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json.dongCo, [{ pham: "GROUP", ma: "TTB", canXacNhan: false }]);
  assert.equal(nhatKy(w, "confirm_flag_changed")[0]!.detail, "Nhóm TTB: không cần xác nhận");
  const ngay = inDays(3);
  const o = await lap(w, PARTNER, [svc("ZA1", ngay)]);
  const g = await w.call("POST", `/api/orders/${o.id}/gui-don`, { as: PARTNER, body: {} });
  assert.deepEqual([g.status, g.json.nhanh], [200, "B"], "vé của nhóm được miễn: Đối tác gửi là xác nhận ngay");
  const bat = await dat(w, SUP, { pham: "GROUP", ma: "TTB", canXacNhan: true });
  assert.deepEqual(bat.json.dongCo, [{ pham: "GROUP", ma: "TTB", canXacNhan: true }], "bật lại: dòng nhóm «cần» ghi rõ");
  assert.equal((await dat(w, SUP, { pham: "GROUP", ma: "KHONGCO", canXacNhan: true })).status, 400);
  assert.equal((await dat(w, SUP, { pham: "GROUP", ma: "KHONGCO", canXacNhan: false })).status, 400);
});

test("POST dịch vụ false khi nhóm đang cần ghi rõ (Đ1): ghi dòng riêng «không cần», dòng riêng thắng dòng nhóm; gửi lại không ghi thêm; dịch vụ theo nhóm gửi đúng giá trị của nhóm thì không ghi", async () => {
  const w = setup();
  const t = new Date(Date.now() - 5000).toISOString();
  w.sqlite.exec(`INSERT OR IGNORE INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES ('TTB', 'Tour tham quan', 1, 1, '${t}', '${t}')`);
  w.sqlite.exec(`INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('g1', 'ZA1', 'TTB', 1, '${t}', '${t}', NULL, '${t}', NULL)`);
  w.sqlite.exec(`INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('g2', 'ZB1', 'TTB', 1, '${t}', '${t}', NULL, '${t}', NULL)`);
  // dòng nhóm «cần» GHI RÕ (chèn thẳng — qua route thì phải tắt rồi bật vì nhóm chưa có dòng đã là cần)
  w.sqlite.prepare("INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) VALUES ('nhom-can', 'GROUP', 'TTB', 1, ?, ?, ?)").run(t, t, t);
  const r = await dat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: false });
  assert.equal(r.status, 200, r.text);
  assert.ok(r.json.dongCo.some((d: any) => d.pham === "SERVICE" && d.ma === "ZA1" && d.canXacNhan === false), "phải có dòng riêng không cần");
  const n = dongCo(w);
  assert.equal((await dat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: false })).status, 200);
  assert.equal(dongCo(w), n, "gửi lại đúng trạng thái: không ghi thêm");
  const ngay = inDays(3);
  const o = await lap(w, A, [svc("ZA1", ngay, [leg(ngay, "07:00")])]);
  assert.equal((await xacNhanThang(w, o.id, A)).status, 200, "dòng riêng «không cần» thắng dòng nhóm «cần»");
  const theoNhom = await lap(w, A, [svc("ZB1", ngay)]);
  assert.equal((await xacNhanThang(w, theoNhom.id, A)).json.error?.code, "confirm_request_required", "vé không đặt riêng theo dòng nhóm «cần» ghi rõ");
  // Không dòng riêng, nhóm cần, gửi true: đang hiệu lực rồi, không ghi. Nhóm không cần, không dòng riêng, gửi false: cũng không ghi.
  assert.equal((await dat(w, SUP, { pham: "SERVICE", ma: "ZB1", canXacNhan: true })).status, 200);
  assert.equal(dongCo(w), n, "theo nhóm đã cần: không ghi");
  assert.equal((await dat(w, SUP, { pham: "GROUP", ma: "TTB", canXacNhan: false })).status, 200);
  const m = dongCo(w);
  assert.equal(m, n + 1);
  assert.equal((await dat(w, SUP, { pham: "SERVICE", ma: "ZB1", canXacNhan: false })).status, 200);
  assert.equal(dongCo(w), m, "theo nhóm không cần: không ghi");
  // Nhóm «không cần», dịch vụ theo nhóm gạt BẬT riêng: ghi dòng riêng «cần».
  assert.equal((await dat(w, SUP, { pham: "SERVICE", ma: "ZB1", canXacNhan: true })).status, 200);
  assert.equal(dongCo(w), m + 1);
});

test("POST mã dịch vụ lạ / thân sai → 400 và không ghi gì", async () => {
  const w = setup();
  for (const body of [
    { pham: "SERVICE", ma: "KHONGCO", canXacNhan: true }, { pham: "SERVICE", ma: "", canXacNhan: true }, { pham: "SERVICE", ma: "ZA1", canXacNhan: "co" },
    { pham: "KHAC", ma: "ZA1", canXacNhan: true }, { tuXacNhanNoiBo: "co" }, {}, null,
  ]) assert.equal((await dat(w, SUP, body)).status, 400, JSON.stringify(body));
  assert.equal(dongCo(w), 0);
});

test("công tắc tự xác nhận: tắt → GET false + nhật ký; gửi lại đúng trạng thái không ghi; bật lại có dòng mới", async () => {
  const w = setup();
  const r = await dat(w, SUP, { tuXacNhanNoiBo: false });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.tuXacNhanNoiBo, false);
  assert.equal((await w.call("GET", URL, { as: SUP })).json.tuXacNhanNoiBo, false);
  assert.equal(nhatKy(w, "confirm_policy_changed").length, 1);
  assert.equal((await dat(w, SUP, { tuXacNhanNoiBo: false })).status, 200);
  assert.equal(w.q("SELECT count(*) AS n FROM ord_confirm_policy")[0].n, 2, "dòng gieo + một dòng tắt");
  assert.equal((await dat(w, SUP, { tuXacNhanNoiBo: true })).json.tuXacNhanNoiBo, true);
  assert.equal(w.q("SELECT count(*) AS n FROM ord_confirm_policy")[0].n, 3);
});

test("cổng quyền (ADR-0169 thay một phần ADR-0136 Đ1): Bán hàng, Kế toán, HDV, Thực tập, Đối tác → 403 cả GET lẫn POST, không ghi gì; Quản trị, Quản lý bán hàng ở quan-ly-ban-hang.test.ts", async () => {
  const w = setup();
  for (const ai of [A, ACC, H, INTERN, PARTNER]) {
    assert.equal((await w.call("GET", URL, { as: ai })).status, 403, `GET ${ai}`);
    assert.equal((await dat(w, ai, { pham: "SERVICE", ma: "ZA1", canXacNhan: true })).status, 403, `POST ${ai}`);
    assert.equal((await dat(w, ai, { tuXacNhanNoiBo: false })).status, 403, `POST công tắc ${ai}`);
  }
  assert.equal(dongCo(w), 0);
  assert.equal(w.q("SELECT count(*) AS n FROM ord_confirm_policy")[0].n, 1);
});

test("hai lần đổi liền nhau cùng mốc: dòng sau đi sau dòng trước (không va UNIQUE), cả hai có hiệu lực theo thứ tự", async () => {
  const w = setup();
  const t = new Date(Date.now() + 60_000).toISOString();
  // dòng cờ mới nhất đã ở TƯƠNG LAI: dòng kế phải đi sau nó đúng 1 ms, không lùi
  w.sqlite.prepare("INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) VALUES (?, 'SERVICE', 'ZB1', 0, ?, ?, ?)").run("f-tl", t, t, t);
  assert.equal((await dat(w, SUP, { pham: "SERVICE", ma: "ZA1", canXacNhan: false })).status, 200); // ADR-0276: ZA1 chưa có dòng đang là cần ⇒ gạt tắt mới ghi
  const moi = w.q("SELECT valid_from_at AS v FROM ord_service_confirm_flag WHERE code = 'ZA1'")[0].v as string;
  assert.equal(Date.parse(moi), Date.parse(t) + 1);
});
