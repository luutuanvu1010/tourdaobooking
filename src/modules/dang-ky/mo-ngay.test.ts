// «Mở tài khoản ngay» trong lời gọi gửi phiếu (ADR-0257 Đ1, Đ2, Đ3, Đ6.1, Đ7; kế hoạch 2026-12-10 Task 3) qua route thật `POST /api/dang-ky/phieu/gui` trên khung thử THẬT
// (tests/audit/harness.mjs, SQLite thật). Ca mở: một lời gọi ⇒ tác nhân TU_MO_TAI_KHOAN xác minh, duyệt, kích hoạt trong MỘT lô. Mọi ca không mở: cùng mã trạng thái, cùng thân với
// phiếu thường (so `deepEqual` với chính ca đó khi công tắc tắt, cùng mã phiếu — chỉ mốc thời gian được che), không tài khoản mới, PIN không nằm trong bảng `dk_*` nào. Mọi giá trị là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff, SECRET } from "../../../tests/audit/harness.mjs";
import { nhanTrangThaiPhieu } from "../../shared/dang-ky-hien-thi.ts";
import { laRouteBiMat, laRouteKhongVe } from "../../shared/lan-gui-bi-mat.ts";
import { DK_COOKIE, khoaBam, taoPhienDangKy } from "./phien.ts";

const PHIEU = "DK_ABCDEFGH";
const IDENT = "ident-1";
const EMAIL = "nguoi.dang.ky@example.com";
const PHIEU2 = "DK_BCDEFGHI";
const IDENT2 = "ident-2";
const EMAIL2 = "nguoi.thu.hai@example.com";
const DIEN_THOAI = "0912345678";
const VAI = "GUIDE_FREELANCE";
const PIN = "246813";
const MAY = "TU_MO_TAI_KHOAN";
const SUP = "77777777-7777-4777-8777-777777777777";
const PHUT = 60_000;

function moPhieu(w: any, id = PHIEU, ident = IDENT, email = EMAIL): void {
  const at = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', '', ?, ?)").run(id, at, at);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(ident, id, email, email, at, at);
}
/** Chèn dòng chính sách mới chép dòng hiện hành, đổi vài cột (bảng chỉ-thêm). */
function datChinhSach(w: any, doi: Record<string, unknown>): void {
  const cu = w.sqlite.prepare("SELECT * FROM dk_policy ORDER BY valid_from_at DESC LIMIT 1").get() as Record<string, unknown>;
  const moi = { ...cu, ...doi, id: `cs-${crypto.randomUUID()}`, valid_from_at: new Date(Date.parse(String(cu.valid_from_at)) + 1).toISOString() };
  w.sqlite.prepare(`INSERT INTO dk_policy (${Object.keys(moi).join(",")}) VALUES (${Object.keys(moi).map(() => "?").join(",")})`).run(...Object.values(moi));
}
const batCongTac = (w: any, bat: boolean) => datChinhSach(w, { auto_open: bat ? 1 : 0 });
function setup(o: { congTac?: boolean } = {}) {
  const w = world();
  moPhieu(w);
  const at = new Date(Date.now() - 3_600_000).toISOString();
  w.sqlite.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('cs-1', 1, 'mục đích', 'Toàn văn.', ?, ?, 'x', ?, 'x')").run(at, at, at);
  batCongTac(w, o.congTac !== false);
  return w;
}
async function cookie(o: { id?: string; ident?: string; batDauTruocPhut?: number } = {}): Promise<string> {
  const now = Date.now();
  return `${DK_COOKIE}=${await taoPhienDangKy(SECRET, o.id ?? PHIEU, o.ident ?? IDENT, now, now - (o.batDauTruocPhut ?? 0) * PHUT)}`;
}
async function goi(w: any, method: string, duong: string, body: unknown, ck?: string) {
  return w.call(method, duong, { body, headers: { cookie: ck ?? (await cookie()) } });
}
const luu = (w: any, loai: string, ck?: string) => goi(w, "PUT", "/api/dang-ky/phieu", { loai }, ck);
const gui = (w: any, body: unknown, ck?: string) => goi(w, "POST", "/api/dang-ky/phieu/gui", body, ck);
function banKhai(doi: Record<string, unknown> = {}): Record<string, unknown> {
  const b: Record<string, unknown> = {
    chinhSachPhienBan: 1, hoTen: "Nguyễn Văn Thử", ngaySinh: "1990-05-06", diaChi: "12 Đường Thử, Nha Trang", dienThoai: "0912 345 678",
    giayTo: { typeCode: "CCCD", number: "079 111 222 333", issuedDate: "2021-03-04", issuedPlace: "Cục thử", expiryDate: "2036-05-06" },
    ...doi,
  };
  for (const k of Object.keys(b)) if (b[k] === undefined) delete b[k];
  return b;
}
const phieu = (w: any, id = PHIEU): any => ({ ...w.q("SELECT * FROM dk_registration WHERE id = ?", id)[0] });
const soDong = (w: any, sql: string, ...a: unknown[]): number => Number(w.q(sql, ...a)[0].n);
/** Che mốc thời gian (mỗi thế giới gửi ở một mili giây khác) — mọi trường khác phải trùng từng giá trị. */
const cheMoc = (j: any): any => ({ ...j, guiLuc: j.guiLuc === null ? null : "<mốc>", hanLuc: j.hanLuc === null ? null : "<mốc>" });
/** PIN không nằm trong ô chữ nào của bảng `dk_*` (so đúng dãy sáu chữ số đứng riêng, không khớp nhầm giữa một mã ngẫu nhiên dài). */
function khongPinTrongDk(w: any): void {
  const bang = w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'dk\\_%' ESCAPE '\\'").map((x: any) => x.name as string);
  assert.ok(bang.length >= 8, `quét được các bảng dk_* (${bang.length})`);
  const mau = new RegExp(`(^|[^0-9])${PIN}([^0-9]|$)`);
  for (const b of bang) for (const dong of w.q(`SELECT * FROM ${b}`)) for (const [cot, gt] of Object.entries(dong)) {
    if (typeof gt === "string") assert.equal(mau.test(gt), false, `PIN nằm trong ${b}.${cot}`);
  }
}
function batLog(): { dong: string[]; tra: () => void } {
  const dong: string[] = [];
  const g = { log: console.log, warn: console.warn, error: console.error };
  for (const k of ["log", "warn", "error"] as const) console[k] = (...a: unknown[]) => { dong.push(a.map(String).join(" ")); };
  return { dong, tra: () => Object.assign(console, g) };
}

test("(1) ca mở: một lời gọi gửi phiếu ⇒ tài khoản bật, đăng nhập được bằng số với PIN vừa đặt; email đăng nhập ghi đúng; tác nhân đi qua CHỜ DUYỆT; nhật ký mang mã tác nhân; hồ sơ có dấu chờ hậu kiểm", async () => {
  const w = setup();
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  assert.equal((await luu(w, VAI)).status, 200);
  const nkTruoc = Number(w.q("SELECT coalesce(max(rowid), 0) n FROM audit_log")[0].n);
  const log = batLog();
  let r: any;
  try {
    r = await gui(w, banKhai({ pin: PIN }));
  } finally {
    log.tra();
  }
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, {
    taiKhoanDaMo: true, maPhieu: PHIEU, trangThai: "DA_DUYET", nhanTrangThai: nhanTrangThaiPhieu("DA_DUYET"),
    dangNhap: { soDienThoai: "091•••••78", email: "ng•••@example.com" },
  });
  assert.match(r.headers.get("set-cookie") ?? "", new RegExp(`^${DK_COOKIE}=;.*Max-Age=0`), "phiên đăng ký kết thúc như sau kích hoạt");
  for (const cam of [PIN, DIEN_THOAI, EMAIL]) assert.equal(r.text.includes(cam), false, `phản hồi lộ ${cam}`);
  // Tài khoản: bật, email đăng nhập = email đã chứng minh, đăng nhập bằng số + PIN qua route thật.
  const t = w.q("SELECT * FROM staff WHERE phone = ?", DIEN_THOAI)[0];
  assert.ok(t, "tài khoản sinh ra");
  assert.equal(t.active, 1);
  assert.equal(t.login_email, EMAIL);
  const dn = await w.call("POST", "/api/auth/login", { body: { phone: DIEN_THOAI, pin: PIN }, headers: { "cf-connecting-ip": "198.51.100.7" } });
  assert.equal(dn.status, 200, dn.text);
  // ADR-0257 bài kiểm 1 + Đ6.2 (nợ D2, Task 5): đăng nhập được bằng EMAIL đã chứng minh với PIN vừa đặt (một ô định danh; gõ hoa vẫn khớp).
  const dnEmail = await w.call("POST", "/api/auth/login", { body: { phone: EMAIL.toUpperCase(), pin: PIN }, headers: { "cf-connecting-ip": "198.51.100.8" } });
  assert.equal(dnEmail.status, 200, dnEmail.text);
  assert.equal(dnEmail.json.staff.id, t.id);
  // Phiếu: tác nhân xác minh (mục vai, hồ sơ mới), duyệt, kích hoạt; đi qua CHỜ DUYỆT (lịch sử DAT rồi DUYET).
  const p = phieu(w);
  assert.equal(p.status, "DA_DUYET");
  assert.ok(p.activated_at);
  assert.equal(p.verified_by, MAY);
  assert.equal(p.match_kind, "NEW");
  assert.equal(p.staff_id, t.id);
  assert.deepEqual(w.q("SELECT kind, decided_by, super_admin_flag FROM dk_decision WHERE registration_id = ? ORDER BY kind", PHIEU).map((x: any) => ({ ...x })),
    [{ kind: "DUYET", decided_by: MAY, super_admin_flag: 0 }, { kind: "KICH_HOAT", decided_by: MAY, super_admin_flag: 0 }]);
  assert.deepEqual(w.q("SELECT item_code, result, verified_by FROM dk_item_result WHERE registration_id = ?", PHIEU).map((x: any) => ({ ...x })), [{ item_code: "ROLE", result: "DAT", verified_by: MAY }]);
  assert.deepEqual(w.q("SELECT actor_kind, actor_ref, command FROM dk_event WHERE registration_id = ? ORDER BY rowid", PHIEU).map((x: any) => `${x.actor_kind}:${x.command}`),
    ["REGISTRANT:LUU_NHAP", "REGISTRANT:GUI", "AGENT:KET_LUAN", "AGENT:DAT", "AGENT:DUYET", "AGENT:KICH_HOAT"]);
  assert.equal(soDong(w, "SELECT count(*) n FROM dk_event WHERE actor_kind = 'AGENT' AND actor_ref <> ?", MAY), 0);
  // Nhật ký: mọi dòng của lô do tác nhân đứng tên (staff_id rỗng, agent_code mang mã — ADR-0186 Đ4); staff_created trỏ tài khoản mới.
  const nk = w.q("SELECT action, staff_id, agent_code, target_type, target_id FROM audit_log WHERE rowid > ? ORDER BY rowid", nkTruoc).map((x: any) => ({ ...x }));
  assert.ok(nk.length >= 4);
  for (const d of nk) assert.deepEqual([d.staff_id, d.agent_code], [null, MAY], d.action);
  assert.deepEqual(nk.filter((d: any) => d.action === "staff_created").map((d: any) => [d.target_type, d.target_id]), [["staff", t.id]]);
  for (const a of ["registration_item_concluded", "registration_verified", "registration_activated"]) assert.equal(nk.filter((d: any) => d.action === a).length, 1, a);
  // Hồ sơ mới mang dấu chờ hậu kiểm; KHÔNG dòng xác minh nào (tác nhân chỉ kết luận mục vai — ADR-0257 Đ2.3, ADR-0210 «Chưa xác minh»).
  assert.deepEqual(w.q("SELECT party_id FROM v_pty_post_review_pending").map((x: any) => x.party_id), [t.party_id]);
  assert.equal(soDong(w, "SELECT count(*) n FROM pty_post_review_mark WHERE party_id = ? AND kind = 'SET' AND created_by = ?", t.party_id, MAY), 1);
  assert.equal(soDong(w, "SELECT count(*) n FROM pty_verification WHERE party_id = ?", t.party_id), 0);
  // Danh tính ẩn danh như sau kích hoạt; bản khai ẩn danh như sau duyệt.
  assert.match(w.q("SELECT subject FROM dk_identity WHERE id = ?", IDENT)[0].subject, /^XOA/);
  // Tên tác nhân ở trang Nhật ký (Toàn quyền xem).
  const trang = await w.call("GET", "/api/audit?action=staff_created", { as: SUP });
  assert.equal(trang.status, 200, trang.text);
  assert.deepEqual(trang.json.entries.map((x: any) => x.staffName), ["Máy mở tài khoản"]);
  // PIN, số, email không nằm trong nhật ký, lịch sử, log; PIN không nằm trong bảng dk_* nào.
  const chu = [JSON.stringify(w.q("SELECT * FROM audit_log")), JSON.stringify(w.q("SELECT * FROM dk_event")), ...log.dong].join("\n");
  for (const bi of [PIN, DIEN_THOAI, EMAIL]) assert.equal(chu.includes(bi), false, `lộ ${bi}`);
  khongPinTrongDk(w);
});

/** Một ca KHÔNG mở: dựng hai thế giới cùng mã phiếu — (A) công tắc như ca, gửi KÈM PIN; (B) công tắc TẮT, gửi KHÔNG PIN (phiếu thường hôm nay) — rồi so mã trạng thái và thân. */
async function soVoiPhieuThuong(
  ten: string,
  ca: { congTac?: boolean; chuanBi?: (w: any) => Promise<void> | void; than?: (pin: boolean) => Record<string, unknown> },
): Promise<void> {
  const chay = async (A: boolean) => {
    const w = setup({ congTac: A ? ca.congTac !== false : false });
    if (ca.chuanBi) await ca.chuanBi(w);
    else assert.equal((await luu(w, VAI)).status, 200);
    const staffTruoc = soDong(w, "SELECT count(*) n FROM staff");
    const log = batLog();
    try {
      const r = await gui(w, ca.than ? ca.than(A) : banKhai(A ? { pin: PIN } : {}));
      return { w, r, staffTruoc, log: log.dong };
    } finally {
      log.tra();
    }
  };
  const a = await chay(true);
  const b = await chay(false);
  assert.equal(b.r.status, 200, `${ten} (phiếu thường): ${b.r.text}`);
  assert.equal(a.r.status, b.r.status, `${ten}: ${a.r.text}`);
  assert.deepEqual(cheMoc(a.r.json), cheMoc(b.r.json), ten);
  assert.equal(a.r.json.taiKhoanDaMo, undefined, ten);
  assert.equal(soDong(a.w, "SELECT count(*) n FROM staff"), a.staffTruoc, `${ten}: không tài khoản mới`);
  assert.equal(phieu(a.w).status, "CHO_XAC_MINH", ten);
  assert.equal(soDong(a.w, "SELECT count(*) n FROM dk_decision"), 0, ten);
  assert.equal(soDong(a.w, "SELECT count(*) n FROM pty_post_review_mark"), 0, ten);
  assert.equal(soDong(a.w, "SELECT count(*) n FROM audit_log"), soDong(b.w, "SELECT count(*) n FROM audit_log"), `${ten}: không dòng nhật ký nào thêm`);
  // «Đọc hết rồi mới quyết» (Đ1.2): ca không mở do máy chủ quyết từ lần đọc, KHÔNG nhờ lô hỏng ở lưới cơ sở dữ liệu.
  assert.equal(a.log.some((d: string) => d.includes("dk_mo_ngay")), false, `${ten}: không lô mở nào chạy rồi hỏng (${a.log.join(" | ")})`);
  khongPinTrongDk(a.w);
}
function hoSoCoLienHe(w: any, o: { id: string; kind: "PHONE" | "EMAIL"; giaTri: string; gopVao?: string; thungRac?: boolean; dong?: boolean }): void {
  const at = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Người Có Sẵn', 1, ?, ?)").run(o.id, at, at);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Người Có Sẵn', ?, ?)").run(o.id, at, at);
  w.sqlite.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, valid_to_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 0, '2026-01-01', ?, ?, ?)`).run(`lh-${o.id}`, o.id, o.kind, o.giaTri, o.giaTri.toLowerCase(), o.dong ? "2026-02-01" : null, at, at);
  // Gộp như lệnh gộp (trigger pty_party_merge_target): ngưng dùng cùng câu, kèm mốc.
  if (o.gopVao) w.sqlite.prepare("UPDATE pty_party SET merged_into_id = ?, merged_at = ?, active = 0 WHERE id = ?").run(o.gopVao, at, o.id);
  if (o.thungRac) {
    w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, updated_at) VALUES (?, ?, 'HO_SO', ?, 'x', ?, ?)").run(`tr-${o.id}`, o.id, at, at, at);
  }
}
const luuRoi = (f: (w: any) => void) => async (w: any) => {
  f(w);
  assert.equal((await luu(w, VAI)).status, 200);
};

test("(2) công tắc tắt: gửi kèm PIN ⇒ đúng thân phiếu thường, không tài khoản, PIN bị bỏ", async () => {
  await soVoiPhieuThuong("công tắc tắt", { congTac: false });
});
test("(3) số điện thoại là số đăng nhập của một tài khoản (kể cả tài khoản ngưng) ⇒ phiếu thường", async () => {
  await soVoiPhieuThuong("số là số đăng nhập", { chuanBi: luuRoi((w) => seedStaff(w.sqlite, { id: "11111111-1111-4111-8111-111111111111", phone: DIEN_THOAI, name: "Có Sẵn", perms: ["SALES"] })) });
  await soVoiPhieuThuong("số là số đăng nhập của tài khoản ngưng", {
    chuanBi: luuRoi((w) => {
      seedStaff(w.sqlite, { id: "11111111-1111-4111-8111-111111111112", phone: DIEN_THOAI, name: "Có Sẵn", perms: ["SALES"] });
      w.sqlite.prepare("UPDATE staff SET active = 0 WHERE phone = ?").run(DIEN_THOAI);
    }),
  });
});
test("(4) email đã chứng minh là email đăng nhập của một tài khoản ⇒ phiếu thường", async () => {
  await soVoiPhieuThuong("email là email đăng nhập", {
    chuanBi: luuRoi((w) => {
      seedStaff(w.sqlite, { id: "11111111-1111-4111-8111-111111111113", phone: "0900000099", name: "Có Sẵn", perms: ["SALES"] });
      w.sqlite.prepare("UPDATE staff SET login_email = ? WHERE phone = '0900000099'").run(EMAIL);
    }),
  });
});
test("(5) số trùng liên hệ của hồ sơ thường, hồ sơ đã gộp, hồ sơ ở Thùng rác, liên hệ đã đóng ⇒ phiếu thường", async () => {
  await soVoiPhieuThuong("số trùng hồ sơ thường", { chuanBi: luuRoi((w) => hoSoCoLienHe(w, { id: "pty-a", kind: "PHONE", giaTri: DIEN_THOAI })) });
  await soVoiPhieuThuong("số trùng hồ sơ đã gộp", {
    chuanBi: luuRoi((w) => {
      hoSoCoLienHe(w, { id: "pty-chinh", kind: "EMAIL", giaTri: "khac@example.com" });
      hoSoCoLienHe(w, { id: "pty-gop", kind: "PHONE", giaTri: DIEN_THOAI, gopVao: "pty-chinh" });
    }),
  });
  await soVoiPhieuThuong("số trùng hồ sơ ở Thùng rác", { chuanBi: luuRoi((w) => hoSoCoLienHe(w, { id: "pty-xoa", kind: "PHONE", giaTri: DIEN_THOAI, thungRac: true })) });
  await soVoiPhieuThuong("số trùng liên hệ đã đóng", { chuanBi: luuRoi((w) => hoSoCoLienHe(w, { id: "pty-cu", kind: "PHONE", giaTri: DIEN_THOAI, dong: true })) });
});
test("(6) email trùng liên hệ của một hồ sơ (kể cả chữ hoa khác) ⇒ phiếu thường", async () => {
  await soVoiPhieuThuong("email trùng liên hệ", { chuanBi: luuRoi((w) => hoSoCoLienHe(w, { id: "pty-e", kind: "EMAIL", giaTri: "Nguoi.Dang.Ky@Example.com" })) });
});

// ---- Phần tổ chức, mã mời (khuôn phieu-route.test.ts) ----
function chinhSachToChuc(w: any) {
  const at = new Date(Date.now() - 1_800_000).toISOString();
  w.sqlite.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by, covers_org_data) VALUES ('cs-2', 2, 'mục đích', 'Toàn văn.', ?, ?, 'x', ?, 'x', 1)").run(at, at, at);
}
const toChuc = () => ({
  tenToChuc: "Công ty Lữ hành Thử", tenPhapLy: "CÔNG TY TNHH LỮ HÀNH THỬ", maSoThue: "0312345678-001", diaChi: "5 Đường Tổ Chức, Nha Trang", emailHoaDon: "hoadon@example.com",
  soGpkd: "41A8 009988", ngayCapGpkd: "2020-01-02", noiCapGpkd: "Sở thử", duocUyQuyen: true,
});
async function chuanBiToChuc(w: any): Promise<void> {
  chinhSachToChuc(w);
  const at = new Date().toISOString();
  w.sqlite.exec(`INSERT INTO pty_role_type (code, name, sort_order, active, role_group, is_partner_label, created_at, created_by, updated_at, updated_by) VALUES ('LD_TEST', 'Loại thử', 150, 1, 'OTHER', 1, '${at}', 'x', '${at}', 'x')`);
  datChinhSach(w, { open_role_codes: `${String(w.q("SELECT open_role_codes FROM dk_policy ORDER BY valid_from_at DESC LIMIT 1")[0].open_role_codes)},LD_TEST` });
  const r = await goi(w, "PUT", "/api/dang-ky/phieu", { loai: VAI, loaiToChuc: "LD_TEST" });
  assert.equal(r.status, 200, r.text);
  const id = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO pty_registration_attachment (id, registration_id, slot, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'GPKD', ?, 'png', 11, ?, ?, ?, ?, ?)`).run(id, PHIEU, `pty/${crypto.randomUUID().replace(/-/g, "")}`, "e".repeat(64), at, IDENT, at, IDENT);
  w.sqlite.prepare("UPDATE pty_registration_attachment SET stored_at = ? WHERE id = ?").run(at, id);
}
test("(7) phiếu có phần tổ chức ⇒ phiếu thường", async () => {
  await soVoiPhieuThuong("phần tổ chức", { chuanBi: chuanBiToChuc, than: (pin) => banKhai({ chinhSachPhienBan: 2, toChuc: toChuc(), ...(pin ? { pin: PIN } : {}) }) });
});

const MA_VAO = "AB23CD45";
async function bamMa(secret: string, ma: string): Promise<string> {
  const enc = new TextEncoder();
  const hmac = async (k: Uint8Array, d: string) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), enc.encode(d)));
  return Array.from(await hmac(await hmac(enc.encode(secret), "td-ma-vao-to-chuc-v1"), ma), (b) => b.toString(16).padStart(2, "0")).join("");
}
test("(8) phiếu có mã mời vào tổ chức ⇒ phiếu thường", async () => {
  await soVoiPhieuThuong("mã mời", {
    chuanBi: async (w) => {
      const at = new Date().toISOString();
      w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('org-moi', 'ORGANIZATION', 'Tổ chức mời', 1, ?, ?)").run(at, at);
      w.sqlite.prepare("INSERT INTO pty_org_invite (id, org_party_id, phone_key, code_hash, status, expires_at, created_at, created_by, updated_at, updated_by) VALUES ('MV_PHIEUAAA', 'org-moi', ?, ?, 'MO', ?, ?, 'tk-moi', ?, 'tk-moi')")
        .run(DIEN_THOAI, await bamMa(SECRET, MA_VAO), new Date(Date.now() + 3 * 86_400_000).toISOString(), at, at);
      assert.equal((await luu(w, VAI)).status, 200);
    },
    than: (pin) => banKhai({ maVaoToChuc: MA_VAO, ...(pin ? { pin: PIN } : {}) }),
  });
});
test("(9) lần gửi thứ hai (phiếu đã qua tay văn phòng, cần bổ sung rồi gửi lại) ⇒ phiếu thường", async () => {
  await soVoiPhieuThuong("lần gửi thứ hai", {
    chuanBi: async (w) => {
      assert.equal((await luu(w, VAI)).status, 200);
      assert.equal((await gui(w, banKhai())).status, 200);
      w.sqlite.prepare("UPDATE dk_registration SET status = 'CAN_BO_SUNG', reason_code = 'KHONG_DOC_DUOC', expires_at = '2099-01-01T00:00:00.000Z' WHERE id = ?").run(PHIEU);
    },
  });
});
test("(10) không gửi PIN khi công tắc bật ⇒ phiếu thường (điều kiện d)", async () => {
  await soVoiPhieuThuong("không PIN", { than: () => banKhai() });
});
// Vai Tài xế đối tác (quyền DRIVER_PARTNER, không phải Đối tác): mo-ngay.ts không mở (phán quyết Task 3). Hôm nay vai này CHƯA mở được cho phiếu đăng ký (lyDoChuaMoDuoc — biểu mẫu
// chưa có ô bằng lái), nên ca này không đi được qua route; điều kiện trong mo-ngay.ts là lưới khi vai đó mở sau này.

test("(12) mốc 30 phút: công tắc bật + có PIN + phiên bắt đầu quá 30 phút ⇒ 401 can_ma_moi TRƯỚC lô gửi (phiếu vẫn đang điền, không bản khai); 29 phút ⇒ mở; công tắc tắt hay không PIN ⇒ không xét mốc", async () => {
  const w = setup();
  assert.equal((await luu(w, VAI)).status, 200);
  const qua = await gui(w, banKhai({ pin: PIN }), await cookie({ batDauTruocPhut: 31 }));
  assert.equal(qua.status, 401, qua.text);
  assert.equal(qua.json.error.code, "can_ma_moi");
  assert.equal(phieu(w).status, "DANG_DIEN");
  assert.equal(soDong(w, "SELECT count(*) n FROM dk_submission"), 0);
  // Mốc bắt đầu được đặt đúng lúc nhập đúng mã email (route /xac-nhan cấp phiên mới): cookie mới ⇒ gửi lại mở được.
  const emailKey = await khoaBam(SECRET, "email", EMAIL);
  const maId = crypto.randomUUID();
  const t0 = Date.now();
  w.sqlite.prepare("INSERT INTO dk_email_code (id, email_key, code_hash, expires_at, attempts, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)")
    .run(maId, emailKey, await khoaBam(SECRET, "ma", `${maId}:${emailKey}:482915`), new Date(t0 + 10 * PHUT).toISOString(), new Date(t0).toISOString(), new Date(t0).toISOString());
  const xn = await w.call("POST", "/api/dang-ky/xac-nhan", { body: { email: EMAIL, ma: "482915" }, headers: { "cf-connecting-ip": "203.0.113.9" } });
  assert.equal(xn.status, 200, xn.text);
  const moi = (xn.headers.get("set-cookie") ?? "").split(";")[0]!;
  assert.ok(Number(moi.split("=")[1]!.split(".")[3]) >= t0, "mốc bắt đầu = lúc nhập đúng mã");
  const r = await gui(w, banKhai({ pin: PIN }), moi);
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.taiKhoanDaMo, true);

  const w2 = setup();
  assert.equal((await luu(w2, VAI)).status, 200);
  const sat = await gui(w2, banKhai({ pin: PIN }), await cookie({ batDauTruocPhut: 29 }));
  assert.equal(sat.status, 200, sat.text);
  assert.equal(sat.json.taiKhoanDaMo, true, "29 phút vẫn mở");

  const w3 = setup({ congTac: false });
  assert.equal((await luu(w3, VAI)).status, 200);
  const tat = await gui(w3, banKhai({ pin: PIN }), await cookie({ batDauTruocPhut: 31 }));
  assert.equal(tat.status, 200, tat.text);
  assert.equal(tat.json.trangThai, "CHO_XAC_MINH", "công tắc tắt: không xét mốc, phiếu thường");
  const w4 = setup();
  assert.equal((await luu(w4, VAI)).status, 200);
  const khongPin = await gui(w4, banKhai(), await cookie({ batDauTruocPhut: 31 }));
  assert.equal(khongPin.status, 200, khongPin.text);
  assert.equal(khongPin.json.trangThai, "CHO_XAC_MINH");
});

test("(13) PIN sai dạng khi công tắc bật ⇒ 400 trước lô gửi (lỗi của chính thân lệnh, không tra ai); công tắc tắt ⇒ PIN bị bỏ, phiếu thường", async () => {
  for (const pin of ["12345", "123456", "abcdef", 246813, "1111111"]) {
    const w = setup();
    assert.equal((await luu(w, VAI)).status, 200);
    const r = await gui(w, banKhai({ pin }));
    assert.equal(r.status, 400, `${pin}: ${r.text}`);
    assert.equal(r.json.error.code, "invalid_input");
    assert.equal(phieu(w).status, "DANG_DIEN");
    assert.equal(soDong(w, "SELECT count(*) n FROM dk_submission"), 0);
  }
  const w = setup({ congTac: false });
  assert.equal((await luu(w, VAI)).status, 200);
  const r = await gui(w, banKhai({ pin: "123456" }));
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.trangThai, "CHO_XAC_MINH");
});

// (14) Hai lời gọi song song: tuỳ cách đan xen, phiếu thua có thể bị chặn ngay ở lần ĐỌC (e) (số đã là số đăng nhập khi nó đọc) HOẶC ở lưới chỉ mục duy nhất của staff.phone (lô hỏng)
// — bài này chỉ khẳng định kết quả (đúng một tài khoản, thân thường, không 500). Lưới chỉ mục duy nhất được bài (15) phủ riêng (chen tài khoản ngay trước lô, đọc đã qua).
test("(14) hai lời gọi song song cùng số (khác email) ⇒ đúng một tài khoản; phiếu kia nhận thân phiếu thường, không 500", async () => {
  const w = setup();
  moPhieu(w, PHIEU2, IDENT2, EMAIL2);
  const ck1 = await cookie();
  const ck2 = await cookie({ id: PHIEU2, ident: IDENT2 });
  assert.equal((await luu(w, VAI, ck1)).status, 200);
  assert.equal((await luu(w, VAI, ck2)).status, 200);
  const log = batLog();
  let a: any;
  let b: any;
  try {
    [a, b] = await Promise.all([gui(w, banKhai({ pin: PIN }), ck1), gui(w, banKhai({ pin: PIN }), ck2)]);
  } finally {
    log.tra();
  }
  assert.deepEqual([a.status, b.status], [200, 200], `${a.text} | ${b.text}`);
  assert.equal(soDong(w, "SELECT count(*) n FROM staff WHERE phone = ?", DIEN_THOAI), 1, "đúng một tài khoản cho số này");
  const mo = [a, b].filter((x) => x.json.taiKhoanDaMo === true);
  const thuong = [a, b].filter((x) => x.json.taiKhoanDaMo !== true);
  assert.equal(mo.length, 1);
  assert.equal(thuong.length, 1);
  assert.equal(thuong[0].json.trangThai, "CHO_XAC_MINH");
  const conLai = thuong[0] === a ? PHIEU : PHIEU2;
  assert.equal(phieu(w, conLai).status, "CHO_XAC_MINH");
  assert.equal(soDong(w, "SELECT count(*) n FROM dk_decision WHERE registration_id = ?", conLai), 0);
  for (const bi of [PIN, DIEN_THOAI, EMAIL, EMAIL2]) assert.equal(log.dong.join("\n").includes(bi), false, `log lộ ${bi}`);
  khongPinTrongDk(w);
});

test("(15) lô mở hỏng giữa chừng (số vừa thành số đăng nhập ngay trước lô) ⇒ phiếu ở CHỜ XÁC MINH, thân phiếu thường; log không kèm dữ liệu khai", async () => {
  const chay = async (moNgay: boolean) => {
    const w = setup({ congTac: moNgay });
    assert.equal((await luu(w, VAI)).status, 200);
    if (moNgay) {
      w.chenTruocLo((stmts: any[]) => stmts.some((s) => (s.args ?? []).includes(MAY)), () => {
        seedStaff(w.sqlite, { id: "11111111-1111-4111-8111-111111111114", phone: DIEN_THOAI, name: "Chen Ngang", perms: ["SALES"] });
      });
    }
    return { w, r: await gui(w, banKhai(moNgay ? { pin: PIN } : {})) };
  };
  const log = batLog();
  let a: any;
  try {
    a = await chay(true);
  } finally {
    log.tra();
  }
  const b = await chay(false);
  assert.equal(a.r.status, b.r.status, a.r.text);
  assert.deepEqual(cheMoc(a.r.json), cheMoc(b.r.json));
  assert.equal(phieu(a.w).status, "CHO_XAC_MINH");
  assert.equal(soDong(a.w, "SELECT count(*) n FROM dk_decision"), 0);
  assert.equal(soDong(a.w, "SELECT count(*) n FROM staff WHERE phone = ?", DIEN_THOAI), 1, "chỉ tài khoản chen ngang");
  assert.ok(log.dong.some((d) => d.includes("dk_mo_ngay")), "có một dòng log báo lô mở hỏng");
  for (const bi of [PIN, DIEN_THOAI, EMAIL, "Nguyễn"]) assert.equal(log.dong.join("\n").includes(bi), false, `log lộ ${bi}`);
  khongPinTrongDk(a.w);
});

test("(16) route gửi phiếu nằm trong danh sách đường có bí mật (BI_MAT) và vẫn là route công khai không vé (ADR-0257 Đ7)", () => {
  assert.equal(laRouteBiMat("POST", "/api/dang-ky/phieu/gui"), true);
  assert.equal(laRouteKhongVe("POST", "/api/dang-ky/phieu/gui"), true);
});

test("(17) câu GỠ dấu chờ hậu kiểm của parties (cho lô «Đạt» — Task 6): gỡ đúng dấu đang mở của hồ sơ một lần; không còn dấu mở ⇒ 0 dòng; dòng gỡ trỏ đúng dòng đặt", async () => {
  const w = setup();
  assert.equal((await luu(w, VAI)).status, 200);
  assert.equal((await gui(w, banKhai({ pin: PIN }))).json.taiKhoanDaMo, true);
  const ho = w.q("SELECT party_id FROM staff WHERE phone = ?", DIEN_THOAI)[0].party_id;
  const { goDauChoHauKiemStatement } = await import("../parties/repository.ts");
  const at = new Date().toISOString();
  const [lan1] = await w.env.DB.batch([goDauChoHauKiemStatement(w.env.DB, { partyId: ho, at, by: "nguoi-hau-kiem" })]);
  assert.equal(lan1.meta.changes, 1);
  assert.equal(soDong(w, "SELECT count(*) n FROM v_pty_post_review_pending"), 0, "hồ sơ hết chờ hậu kiểm");
  const [lan2] = await w.env.DB.batch([goDauChoHauKiemStatement(w.env.DB, { partyId: ho, at, by: "nguoi-hau-kiem" })]);
  assert.equal(lan2.meta.changes, 0, "không còn dấu mở ⇒ không ghi");
  const [lanKhac] = await w.env.DB.batch([goDauChoHauKiemStatement(w.env.DB, { partyId: "pty-khong-co", at, by: "nguoi-hau-kiem" })]);
  assert.equal(lanKhac.meta.changes, 0, "hồ sơ không có dấu ⇒ không ghi");
  const ds = w.q("SELECT kind, clears_id, (SELECT s.id FROM pty_post_review_mark s WHERE s.kind = 'SET' AND s.party_id = m.party_id) AS dat FROM pty_post_review_mark m WHERE m.party_id = ? ORDER BY m.rowid", ho);
  assert.deepEqual(ds.map((x: any) => x.kind), ["SET", "CLEAR"]);
  assert.equal(ds[1].clears_id, ds[1].dat);
});

// ---- Vòng sửa 1 (rà task D2): cấu hình bản chạy thật, hai ca không mở thêm ----
const KT = "22222222-2222-4222-8222-222222222222";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
/** Một tệp ĐÃ LƯU ở ô `slot` của phiếu (dòng tệp chờ + đối tượng kho), khuôn duyet-route.test.ts. */
async function tepDaLuu(w: any, slot: string): Promise<{ id: string; key: string }> {
  const at = new Date().toISOString();
  const id = crypto.randomUUID();
  const key = `pty/${crypto.randomUUID().replace(/-/g, "")}`;
  const bam = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
  w.sqlite.prepare(`INSERT INTO pty_registration_attachment (id, registration_id, slot, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, ?, 'png', ?, ?, ?, ?, ?, ?)`).run(id, PHIEU, slot, key, PNG.length, bam, at, IDENT, at, IDENT);
  await w.r2.put(key, PNG, { httpMetadata: { contentType: "image/png" } });
  w.sqlite.prepare("UPDATE pty_registration_attachment SET stored_at = ? WHERE id = ?").run(at, id);
  return { id, key };
}

test("(18) ca mở ở cấu hình bản chạy thật: «Cấp cho đối tác tự đăng ký» đã đặt cho vai và phiếu có ảnh căn cước đã lưu ⇒ lô mở chạy đủ, không hỏng — cấp riêng của hồ sơ, nhật ký cấp do tác nhân đứng tên, tệp thành tệp hồ sơ nối dòng giấy tờ", async () => {
  const w = setup();
  seedStaff(w.sqlite, { id: KT, phone: "0900000002", name: "Kế Toán", perms: ["ACCOUNTING"] });
  const muc = await w.call("POST", "/api/pricing/muc-ta", { as: KT, body: { ten: "TA1" } });
  assert.equal(muc.status, 201, muc.text);
  const cap = muc.json.muc.code as string;
  const luc = new Date(Date.now() - 60_000).toISOString();
  w.sqlite.prepare("INSERT INTO prc_signup_tier_policy (id, role_type_code, tier_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), VAI, cap, luc, luc, luc);
  assert.equal((await luu(w, VAI)).status, 200);
  const tep = await tepDaLuu(w, "CCCD_MAT_TRUOC");
  const nkTruoc = Number(w.q("SELECT coalesce(max(rowid), 0) n FROM audit_log")[0].n);
  const log = batLog();
  let r: any;
  try {
    r = await gui(w, banKhai({ pin: PIN }));
  } finally {
    log.tra();
  }
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.taiKhoanDaMo, true, r.text);
  assert.equal(log.dong.some((d) => d.includes("dk_mo_ngay")), false, `lô mở không được hỏng: ${log.dong.join(" | ")}`);
  const t = w.q("SELECT id, party_id, active FROM staff WHERE phone = ?", DIEN_THOAI)[0];
  assert.equal(t.active, 1);
  // Cấp độ đại lý mặc định (ADR-0209 Đ3): một dòng cấp riêng cho hồ sơ mới, người ghi là mã tác nhân.
  assert.deepEqual(w.q("SELECT tier_code, created_by FROM prc_party_tier WHERE party_id = ?", t.party_id).map((x: any) => ({ ...x })), [{ tier_code: cap, created_by: MAY }]);
  assert.deepEqual(w.q("SELECT staff_id, agent_code FROM audit_log WHERE action = 'prc_party_tier_set' AND rowid > ?", nkTruoc).map((x: any) => ({ ...x })), [{ staff_id: null, agent_code: MAY }]);
  // Tệp: dùng lại đúng khoá kho, thành tệp của hồ sơ, nối dòng giấy tờ căn cước của hồ sơ.
  const doc = w.q("SELECT id FROM pty_person_document WHERE party_id = ? AND document_type_code = 'CCCD'", t.party_id)[0];
  assert.ok(doc, "dòng giấy tờ căn cước của hồ sơ mới");
  const ds = w.q("SELECT a.storage_key, l.target_kind, l.target_id FROM pty_attachment a JOIN pty_attachment_link l ON l.attachment_id = a.id WHERE a.party_id = ?", t.party_id).map((x: any) => ({ ...x }));
  assert.deepEqual(ds, [{ storage_key: tep.key, target_kind: "PERSON_DOCUMENT", target_id: doc.id }]);
  assert.ok(await w.r2.get(tep.key), "đối tượng kho còn nguyên (tệp đã chuyển, không xoá)");
  khongPinTrongDk(w);
});

test("(19) bản khai có chữ «Người giới thiệu» ⇒ phiếu thường (ADR-0257 «Bổ sung sau duyệt»: chữ chỉ để người xác minh nối hồ sơ)", async () => {
  await soVoiPhieuThuong("có người giới thiệu", { than: (pin) => banKhai({ nguoiGioiThieu: "Anh Ba ở bến tàu", ...(pin ? { pin: PIN } : {}) }) });
});

test("(20) số căn cước của phiếu đã thuộc một hồ sơ khác ⇒ phiếu thường (ADR-0257 «Bổ sung sau duyệt», lời chủ «căn cước chọn a»)", async () => {
  await soVoiPhieuThuong("căn cước thuộc hồ sơ khác", {
    chuanBi: luuRoi((w) => {
      const at = new Date().toISOString();
      w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-cccd', 'PERSON', 'Người Có Căn Cước', 1, ?, ?)").run(at, at);
      w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('pty-cccd', 'Người Có Căn Cước', ?, ?)").run(at, at);
      w.sqlite.prepare("INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, created_at, updated_at) VALUES ('doc-cccd', 'pty-cccd', 'CCCD', '079 111 222 333', '079111222333', ?, ?)").run(at, at);
    }),
  });
});
