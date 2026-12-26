// Tin «có phiếu đăng ký đối tác mới»: gửi phiếu qua route thật ⇒ chuông và màn hình khoá của Quản lý bán hàng, Quản trị hệ thống; không ai khác, kể cả Bán hàng (ADR-0292 Đ2). Mọi giá trị là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff, SECRET } from "../../../tests/audit/harness.mjs";
import { DK_COOKIE, taoPhienDangKy } from "../dang-ky/phien.ts";

const PHIEU = "DK_ABCDEFGH";
const GHE: Record<string, string[]> = {
  QLBH: ["SALES_MANAGER", "SALES"], TOAN_QUYEN: ["SUPER_ADMIN"], BAN_HANG: ["SALES"],
  QUAN_TRI: ["ADMIN"], NHAN_SU: ["HR"], KE_TOAN: ["ACCOUNTING"], DOI_TAC: ["PARTNER"],
};
const NHAN = ["QLBH", "TOAN_QUYEN"];
const ID = Object.fromEntries(Object.keys(GHE).map((k, i) => [k, `1111111${i}-1111-4111-8111-111111111111`]));

function setup() {
  const w = world();
  Object.entries(GHE).forEach(([k, perms], i) => seedStaff(w.sqlite, { id: ID[k], phone: `090000000${i}`, name: `Ghế ${k}`, perms }));
  const at = new Date(Date.now() - 3_600_000).toISOString();
  w.sqlite.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('cs-1', 1, 'thử', 'thử', ?, ?, 'x', ?, 'x')").run(at, at, at);
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', '', ?, ?)").run(PHIEU, at, at);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES ('ident-1', ?, 'EMAIL', 'thu@example.com', 'thu@example.com', ?, ?)").run(PHIEU, at, at);
  return w;
}
/** Khoá Web Push giả + một máy cho mỗi ghế; trả danh sách máy được gõ (theo ghế) trong lúc chạy `viec`. */
async function cacMayDuocGo(w: any, viec: () => Promise<void>): Promise<string[]> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  w.env.VAPID_PUBLIC_KEY = btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  w.env.VAPID_PRIVATE_KEY = JSON.stringify(await crypto.subtle.exportKey("jwk", pair.privateKey));
  const at = new Date().toISOString();
  for (const g of Object.keys(GHE)) {
    w.sqlite.prepare("INSERT INTO ntf_push_sub (id, staff_id, endpoint, thiet_bi, created_at, updated_at) VALUES (?, ?, ?, 'iPhone', ?, ?)").run(`m-${g}`, ID[g], `https://fcm.googleapis.com/fcm/send/${g}`, at, at);
  }
  const fetchGoc = globalThis.fetch;
  const goi: string[] = [];
  globalThis.fetch = (async (u: unknown) => (goi.push(String(u)), new Response(null, { status: 201 }))) as typeof fetch;
  try { await viec(); } finally { globalThis.fetch = fetchGoc; }
  return goi.map((u) => u.split("/").pop()!).sort();
}
async function guiPhieu(w: any): Promise<void> {
  const now = Date.now();
  const headers = { cookie: `${DK_COOKIE}=${await taoPhienDangKy(SECRET, PHIEU, "ident-1", now, now)}` };
  const nhap = await w.call("PUT", "/api/dang-ky/phieu", { body: { loai: "GUIDE_FREELANCE" }, headers });
  assert.equal(nhap.status, 200, nhap.text);
  const r = await w.call("POST", "/api/dang-ky/phieu/gui", {
    headers,
    body: {
      chinhSachPhienBan: 1, hoTen: "Nguyễn Văn Thử", ngaySinh: "1990-05-06", diaChi: "12 Đường Thử", dienThoai: "0912 345 678",
      giayTo: { typeCode: "CCCD", number: "079 111 222 333", issuedDate: "2021-03-04", issuedPlace: "Cục thử", expiryDate: "2036-05-06" },
    },
  });
  assert.equal(r.status, 200, r.text);
  await w.choNen();
}
const tinCua = async (w: any, ghe: string): Promise<any[]> =>
  (await w.call("GET", "/api/thong-bao?ngan=cua-toi", { as: ID[ghe] })).json.tin.filter((t: any) => t.loai === "phieu_dang_ky");

test("chuông: phiếu mới gửi ⇒ đúng hai vai trò nhận một tin chưa đọc, mở được trang phiếu; câu không tên, không số điện thoại", async () => {
  const w = setup();
  for (const g of NHAN) assert.deepEqual(await tinCua(w, g), [], `${g}: phiếu đang điền chưa có tin`);
  await guiPhieu(w);
  for (const g of Object.keys(GHE)) {
    const ds = await tinCua(w, g);
    assert.equal(ds.length, NHAN.includes(g) ? 1 : 0, g);
    if (!ds.length) continue;
    assert.equal(ds[0].cau, `Có phiếu đăng ký đối tác mới: ${PHIEU} (Hướng dẫn viên độc lập)`);
    assert.equal(ds[0].chuaDoc, true);
    assert.equal(ds[0].lienKet, "/phieu-dang-ky", g);
    const moi = (await w.call("GET", "/api/thong-bao/moi-nhat", { as: ID[g] })).json.tin;
    assert.equal(moi.cau, ds[0].cau, "màn hình khoá đọc cùng câu");
  }
});

test("phiếu gửi lại sau bổ sung không thêm tin; phiếu đã rút không còn tin", async () => {
  const w = setup();
  await guiPhieu(w);
  const at = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO dk_event (id, registration_id, actor_kind, actor_ref, command, at, created_at, updated_at) VALUES ('lai', ?, 'REGISTRANT', 'ident-1', 'GUI_LAI', ?, ?, ?)").run(PHIEU, at, at, at);
  assert.equal((await tinCua(w, "QLBH")).length, 1);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'DA_RUT' WHERE id = ?").run(PHIEU);
  assert.equal((await tinCua(w, "QLBH")).length, 0);
});

test("màn hình khoá (gõ cửa qua gốc lắp ráp, fetch giả): đúng hai vai trò được gõ, mỗi máy một lần", async () => {
  const w = setup();
  assert.deepEqual(await cacMayDuocGo(w, () => guiPhieu(w)), [...NHAN].sort());
});

// ADR-0292 Đ3, vế «vai trò đã vào Thùng rác thì tin không nêu tên vai»: canh bằng bài quét thung-rac-quet-cau-hinh-* (gieo phiếu đã quyết mang vai đã xoá; hai route thông báo không có ngoại lệ).
test("ADR-0292 Đ3: đọc phiếu lỗi thì hộp thông báo vẫn mở được, chỉ thiếu tin phiếu", async () => {
  const w = setup();
  await guiPhieu(w);
  const goc = w.env.DB.prepare.bind(w.env.DB);
  w.env.DB.prepare = (sql: string) => { if (sql.includes("e.command = 'GUI'")) throw new Error("lỗi thử"); return goc(sql); };
  const r = await w.call("GET", "/api/thong-bao?ngan=cua-toi", { as: ID.QLBH });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.tin.some((t: any) => t.loai === "phieu_dang_ky"), false);
  assert.equal((await w.call("GET", "/api/thong-bao/tom-tat", { as: ID.QLBH })).status, 200);
});

test("màn hình khoá: gửi lại sau «Cần bổ sung» (route thật) không gõ cửa lần nữa", async () => {
  const w = setup();
  await guiPhieu(w);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CAN_BO_SUNG' WHERE id = ?").run(PHIEU);
  assert.deepEqual(await cacMayDuocGo(w, () => guiPhieu(w)), []);
  assert.equal(w.q("SELECT current_version AS v FROM dk_registration WHERE id = ?", PHIEU)[0].v, 2, "lần gửi lại đã thắng");
});

test("gõ cửa lỗi không làm hỏng lệnh gửi phiếu của người đăng ký", async () => {
  const w = setup();
  const goc = w.env.DB.prepare.bind(w.env.DB);
  w.env.DB.prepare = (sql: string) => { if (sql.includes("e.command = 'GUI'")) throw new Error("lỗi thử"); return goc(sql); };
  assert.deepEqual(await cacMayDuocGo(w, () => guiPhieu(w)), []); // guiPhieu đòi 200; việc gõ cửa chạy nền sau khi lô đã ghi
});

test("phiếu vào «Dữ liệu đã xoá» thì tin mất", async () => {
  const w = setup();
  await guiPhieu(w);
  const at = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO dk_registration_trash (id, registration_id, identity_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('xoa-1', ?, 'ident-1', ?, ?, 'thử', ?, ?, ?, ?)").run(PHIEU, at, ID.TOAN_QUYEN, at, ID.TOAN_QUYEN, at, ID.TOAN_QUYEN);
  assert.equal((await tinCua(w, "QLBH")).length, 0);
});
