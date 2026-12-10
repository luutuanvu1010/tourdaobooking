// «Nội dung trang giới thiệu» (ADR-0262) qua route thật (tests/audit/harness.mjs, SQLite thật): chỉ Quản trị hệ thống lưu; báo lỗi theo ô; không đổi gì thì không thêm bản;
// khoá «có người vừa sửa»; nhật ký chỉ tên ô; trang công khai đọc nội dung riêng, đọc lỗi thì vẫn chạy. Mọi số là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";
import "./repository.ts";
import { NOI_DUNG_GOC } from "../../shared/noi-dung-gioi-thieu.ts";

const SUP = "77777777-7777-4777-8777-777777777777";
const ADM = "33333333-3333-4333-8333-333333333333";
const HR = "99999999-9999-4999-8999-999999999999";
const SALES = "11111111-1111-4111-8111-111111111111";

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: HR, phone: "0900000013", name: "Nhân Sự", perms: ["HR"] });
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An", perms: ["SALES"] });
  return w;
}
const xem = (w: any, as = SUP) => w.call("GET", "/api/dang-ky/chinh-sach", { as });
const luu = (w: any, body: unknown, as = SUP) => w.call("POST", "/api/dang-ky/noi-dung-gioi-thieu", { as, body });
const soBan = (w: any): number => Number(w.q("SELECT count(*) AS n FROM dk_intro_content")[0].n);
const nhatKy = (w: any) => w.q("SELECT * FROM audit_log WHERE action = 'registration_intro_set'");

test("(1) khối «Phiếu đăng ký đối tác» nhận bản đang chạy kèm mã bản; người khác không xem, không lưu được", async () => {
  const w = setup();
  const r = await xem(w);
  assert.equal(r.status, 200, r.text);
  const nd = r.json.noiDungGioiThieu;
  assert.equal(nd.id, "gieo-0232");
  assert.deepEqual(nd.noiDung, NOI_DUNG_GOC);
  for (const as of [ADM, HR, SALES]) {
    assert.equal((await luu(w, { noiDung: { ...NOI_DUNG_GOC, chietKhau: 12 }, dangHieuLuc: nd.id }, as)).status, 403, as);
  }
  assert.equal(soBan(w), 1);
});

test("(2) đổi mức chiết khấu: thêm một bản, bản cũ còn nguyên, trang công khai đọc bản mới; nhật ký chỉ tên ô", async () => {
  const w = setup();
  const id = (await xem(w)).json.noiDungGioiThieu.id;
  const r = await luu(w, { noiDung: { ...NOI_DUNG_GOC, chietKhau: 12, so2: "200+ tỷ" }, dangHieuLuc: id });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.noiDungGioiThieu.noiDung.chietKhau, 12);
  assert.notEqual(r.json.noiDungGioiThieu.id, id);
  assert.equal(soBan(w), 2);
  assert.equal(w.q("SELECT discount_max_percent FROM dk_intro_content WHERE id = 'gieo-0232'")[0].discount_max_percent, 10, "bản cũ giữ nguyên");
  const ch = await w.call("GET", "/api/dang-ky/cau-hinh");
  assert.equal(ch.json.noiDungGioiThieu.chietKhau, 12);
  const nk = nhatKy(w);
  assert.equal(nk.length, 1);
  assert.equal(nk[0].staff_id, SUP);
  assert.match(nk[0].detail, /Mức chiết khấu tối đa/);
  assert.match(nk[0].detail, /Ô số 2, con số/);
  assert.doesNotMatch(nk[0].detail, /200\+|12/, "nhật ký không chép chữ người gõ");
});

test("(3) ô sai: 400 kèm lỗi theo ô, không thêm bản, không ghi nhật ký", async () => {
  const w = setup();
  const id = (await xem(w)).json.noiDungGioiThieu.id;
  const r = await luu(w, { noiDung: { ...NOI_DUNG_GOC, so4: "Hơn 1.000 đối tác", moTa: "Gọi 0912 345 678" }, dangHieuLuc: id });
  assert.equal(r.status, 400, r.text);
  assert.deepEqual(Object.keys(r.json.error.loi).sort(), ["moTa", "so4"]);
  assert.match(r.json.error.loi.moTa, /Danh bạ/);
  assert.equal(soBan(w), 1);
  assert.equal(nhatKy(w).length, 0);
  assert.equal((await luu(w, { noiDung: NOI_DUNG_GOC }, SUP)).status, 400, "thiếu dangHieuLuc");
  assert.equal((await luu(w, { noiDung: NOI_DUNG_GOC, dangHieuLuc: id, la: 1 }, SUP)).status, 400, "khoá lạ");
});

test("(4) không đổi gì thì không thêm bản, không ghi nhật ký", async () => {
  const w = setup();
  const id = (await xem(w)).json.noiDungGioiThieu.id;
  const r = await luu(w, { noiDung: { ...NOI_DUNG_GOC, moTa: `  ${NOI_DUNG_GOC.moTa} ` }, dangHieuLuc: id });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.noiDungGioiThieu.id, id);
  assert.equal(soBan(w), 1);
  assert.equal(nhatKy(w).length, 0);
});

test("(5) hai người cùng mở: người lưu sau nhận 409 «có người vừa sửa», bản thứ hai không ghi", async () => {
  const w = setup();
  const id = (await xem(w)).json.noiDungGioiThieu.id;
  assert.equal((await luu(w, { noiDung: { ...NOI_DUNG_GOC, chietKhau: 12 }, dangHieuLuc: id })).status, 200);
  const r = await luu(w, { noiDung: { ...NOI_DUNG_GOC, chietKhau: 15 }, dangHieuLuc: id });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "stale");
  assert.match(r.json.error.message, /vừa sửa/);
  assert.equal(soBan(w), 2);
  assert.equal(nhatKy(w).length, 1);
});

test("(6) lưu nội dung không chặn công tắc và ngược lại (hai khoá riêng)", async () => {
  const w = setup();
  const cs = (await xem(w)).json;
  assert.equal((await luu(w, { noiDung: { ...NOI_DUNG_GOC, chietKhau: 12 }, dangHieuLuc: cs.noiDungGioiThieu.id })).status, 200);
  const r = await w.call("POST", "/api/dang-ky/chinh-sach", { as: SUP, body: { nhanDangKy: false, loaiMo: [], dangHieuLuc: cs.id } });
  assert.equal(r.status, 200, r.text);
});

test("(7) đọc nội dung lỗi: trang công khai vẫn trả cài đặt đăng ký, nội dung = null", async () => {
  const w = setup();
  w.sqlite.exec("DROP TABLE dk_intro_content");
  const goc = console.error;
  console.error = () => {};
  try {
    const ch = await w.call("GET", "/api/dang-ky/cau-hinh");
    assert.equal(ch.status, 200, ch.text);
    assert.equal(ch.json.noiDungGioiThieu, null);
    assert.equal(typeof ch.json.nhanDangKy, "boolean");
  } finally { console.error = goc; }
});
