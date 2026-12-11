// Migration «đăng ký xong dùng ngay, hậu kiểm sau» (ADR-0257, Task 1 của kế hoạch 2026-12-10): công tắc `dk_policy.auto_open` (Đ7), email đăng nhập `staff.login_email`
// (Đ6.1), bảng dấu chờ hậu kiểm của `parties` + view công bố (Đ5.1), bảng kết luận hậu kiểm của `dang-ky` (Đ4.3), câu chốt `dk_decision_guard` dựng lại với vế tác nhân và
// chỗ nới «cùng người» có tên (Đ2.2), trigger đơn MỚI theo dấu chờ hậu kiểm (Đ5.4). Chèn / sửa THẲNG bằng SQL — chứng minh chặn nằm ở cơ sở dữ liệu.
// Mỗi ca chỉ để ĐÚNG MỘT điều kiện sai và khẳng định ĐÚNG tiền tố thông báo của vế đó. Mọi giá trị là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const MATCHES = files.filter((f) => /^\d{4}_dang_ky_dung_ngay_hau_kiem\.sql$/.test(f));
const sqlOf = (f: string) => readFileSync(new URL(f, DIR), "utf8");
const open = () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of files) db.exec(sqlOf(f));
  return db;
};
type Db = DatabaseSync;
type Row = Record<string, unknown>;
type V = string | number | null;
const run = (db: Db, sql: string, ...a: V[]) => db.prepare(sql).run(...a);
const rows = (db: Db, sql: string, ...a: V[]): Row[] => db.prepare(sql).all(...a).map((r) => ({ ...(r as Row) }));
const loi = (re: RegExp) => ({ message: re });
const AT = "2026-12-10T03:00:00.000Z";
const TAC_NHAN = "TU_MO_TAI_KHOAN";
// Mốc ở xa trong tương lai: câu chốt đọc công tắc ở dòng chính sách hiệu lực tại max(decided_at, giờ CSDL) — dòng gieo của migration mang giờ lúc chạy, nên ca thử dùng năm 2990.
const BAT = "2990-01-01T00:00:00.000Z";
const QUYET = "2990-06-01T00:00:00.000Z";
let n = 0;
const ma = () => "DK_" + String(++n).padStart(8, "0").replace(/\d/g, (d) => "ABCDEFGHIJ"[Number(d)]!);

/** Chèn một dòng chính sách chép dòng gieo 0170, chỉ đổi công tắc và mốc hiệu lực. */
function congTac(db: Db, bat: 0 | 1, tu: string) {
  run(db, `INSERT INTO dk_policy (id, registration_open, open_role_codes, code_digits, code_ttl_minutes, code_max_attempts, ask_per_mailbox, ask_per_network, ask_window_minutes,
      ask_global_per_hour, session_idle_minutes, session_max_hours, draft_expire_days, supplement_expire_days, activation_days, activation_grace_days, photo_max_mb, photo_max_count,
      anonymize_days, files_per_network_hour, phieu_required_items, form_required_fields, auto_open, valid_from_at, created_at, created_by, updated_at, updated_by)
    SELECT ?, registration_open, open_role_codes, code_digits, code_ttl_minutes, code_max_attempts, ask_per_mailbox, ask_per_network, ask_window_minutes,
      ask_global_per_hour, session_idle_minutes, session_max_hours, draft_expire_days, supplement_expire_days, activation_days, activation_grace_days, photo_max_mb, photo_max_count,
      anonymize_days, files_per_network_hour, phieu_required_items, form_required_fields, ?, ?, ?, NULL, ?, NULL FROM dk_policy WHERE id = 'gieo-0170'`,
  `pol-${++n}`, bat, tu, AT, AT);
}
function chinhSachRiengTu(db: Db) {
  run(db, `INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES ('pol-rt', 1, 'Mục đích thử', 'Toàn văn thử', ?, ?, 's-sup', ?, 's-sup')`, AT, AT, AT);
}
const khai = (db: Db, reg: string, version: number) =>
  run(db, `INSERT INTO dk_submission (id, registration_id, version, given_name, phone_value, phone_key, policy_id, consented_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'Thử', '0900000000', '0900000000', 'pol-rt', ?, ?, NULL, ?, NULL)`, `sub-${++n}`, reg, version, AT, AT, AT);
const doi = (db: Db, id: string, den: string) => run(db, "UPDATE dk_registration SET status = ?, updated_at = ? WHERE id = ?", den, AT, id);

interface Phieu { nguoiXm?: string; match?: "NEW" | "EXISTING"; phienBan?: 1 | 2; toChuc?: boolean; maMoi?: boolean; vaiToChuc?: boolean }
/** Phiếu ở CHỜ DUYỆT: xác minh bởi `nguoiXm` (mặc định tác nhân), kết luận Danh bạ `match` (mặc định hồ sơ mới), bản khai hiện hành `phienBan`. */
function choDuyet(db: Db, o: Phieu = {}): string {
  const id = ma();
  run(db, `INSERT INTO dk_registration (id, kind, status, role_code, current_version, org_role_code, created_at, created_by, updated_at, updated_by)
    VALUES (?, 'PERSON', 'DANG_DIEN', 'AGENT', 0, ?, ?, NULL, ?, NULL)`, id, o.vaiToChuc ? "AGENT" : null, AT, AT);
  const ban = o.phienBan ?? 1;
  for (let v = 1; v <= ban; v++) {
    khai(db, id, v);
    if (o.toChuc && v === ban) {
      run(db, `INSERT INTO dk_submission_org (id, registration_id, version, display_name, authority_confirmed_at, created_at, created_by, updated_at, updated_by)
        VALUES (?, ?, ?, 'Tổ chức thử', ?, ?, NULL, ?, NULL)`, `org-${++n}`, id, v, AT, AT, AT);
    }
    run(db, "UPDATE dk_registration SET current_version = ?, updated_at = ? WHERE id = ?", v, AT, id);
  }
  doi(db, id, "CHO_XAC_MINH");
  if (o.maMoi) run(db, "UPDATE dk_registration SET invite_id = 'moi-1', updated_at = ? WHERE id = ?", AT, id);
  const match = o.match ?? "NEW";
  run(db, "UPDATE dk_registration SET match_kind = ?, match_party_id = ?, verified_by = ?, verified_version = ?, verified_at = ?, updated_at = ? WHERE id = ?",
    match, match === "EXISTING" ? "pty-co-san" : null, o.nguoiXm ?? TAC_NHAN, ban, AT, AT, id);
  // Có phần tổ chức thì người xác minh đã kết luận Danh bạ cho tổ chức (không thì vế cũ dk_decision_no_org_match báo trước).
  if (o.toChuc) run(db, "UPDATE dk_registration SET org_match_kind = 'NEW', updated_at = ? WHERE id = ?", AT, id);
  doi(db, id, "CHO_DUYET");
  return id;
}
const quyet = (db: Db, reg: string, x: { by?: string; flag?: 0 | 1; version?: number; at?: string } = {}) =>
  run(db, `INSERT INTO dk_decision (id, registration_id, kind, version, decided_by, super_admin_flag, decided_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'DUYET', ?, ?, ?, ?, ?, NULL, ?, NULL)`, `qd-${++n}`, reg, x.version ?? 1, x.by ?? TAC_NHAN, x.flag ?? 0, x.at ?? QUYET, AT, AT);
/** Cơ sở có công tắc BẬT từ năm 2990 (mọi lệnh quyết của tác nhân trong bài ở năm 2990). */
const coSoBat = () => { const db = open(); chinhSachRiengTu(db); congTac(db, 1, BAT); return db; };

test("(a) đúng MỘT tệp *_dang_ky_dung_ngay_hau_kiem.sql, đứng sau 0224; chỉ DROP câu chốt; không dựng lại trigger nào của orders, không chạm booker_partner_snapshot", () => {
  assert.equal(MATCHES.length, 1, `cần đúng một tệp, thấy ${MATCHES.join(", ") || "không tệp nào"}`);
  const file = MATCHES[0]!;
  assert.ok(file.slice(0, 4) > "0224", "số migration phải lớn hơn 0224 (bản chính)");
  const code = sqlOf(file).split("\n").filter((d) => !d.trim().startsWith("--")).join("\n");
  assert.deepEqual([...code.matchAll(/\bDROP\s+(\w+)\s+(\w+)/gi)].map((m) => `${m[1]!.toUpperCase()} ${m[2]}`), ["TRIGGER dk_decision_guard"], "chỉ dựng lại câu chốt (phán quyết điều phối 6, 7)");
  assert.doesNotMatch(code, /booker_partner_snapshot/, "danh sách cột của trigger đơn không gồm booker_partner_snapshot (phán quyết điều phối 6)");
  assert.doesNotMatch(code, /ALTER\s+TABLE\s+orders\b/i, "không thêm cột vào orders (hai khoá liệt kê cột của orders đang được nhánh khác dựng lại)");
  assert.doesNotMatch(code, /CASE\b[^;]*?\bEND\s*\)/i, "không `CASE … END)` trong thân trigger (bẫy D1, ghi ở 0187)");
});

test("(b) công tắc «Mở tài khoản ngay»: mọi dòng chính sách đang có = 0 (gieo TẮT), mặc định 0, chỉ nhận 0/1; bảng vẫn chỉ-thêm", () => {
  const db = open();
  const ds = rows(db, "SELECT auto_open FROM dk_policy");
  assert.ok(ds.length >= 1);
  assert.ok(ds.every((r) => r.auto_open === 0), "mọi dòng chính sách đang có phải TẮT");
  run(db, `INSERT INTO dk_policy (id, registration_open, code_digits, code_ttl_minutes, code_max_attempts, ask_per_mailbox, ask_per_network, ask_window_minutes, ask_global_per_hour,
    session_idle_minutes, session_max_hours, draft_expire_days, supplement_expire_days, activation_days, activation_grace_days, photo_max_mb, photo_max_count, anonymize_days,
    files_per_network_hour, valid_from_at, created_at, updated_at) VALUES ('mac-dinh', 0, 6, 10, 5, 3, 10, 15, 60, 30, 12, 7, 14, 14, 30, 5, 8, 30, 20, ?, ?, ?)`, BAT, AT, AT);
  assert.equal(rows(db, "SELECT auto_open FROM dk_policy WHERE id = 'mac-dinh'")[0]!.auto_open, 0, "câu chèn không nêu cột ⇒ TẮT");
  assert.throws(() => congTac(db, 2 as 1, "2990-02-01T00:00:00.000Z"), /CHECK/);
  assert.throws(() => run(db, "UPDATE dk_policy SET auto_open = 1"), loi(/dk_policy_append_only/));
});

test("(c) email đăng nhập của staff: nhiều tài khoản không email; có email thì duy nhất — tính cả tài khoản ngưng, ở Thùng rác; chữ thường, có «@»", () => {
  const db = open();
  let so = 0;
  const tk = (email: string | null, active = 1) => {
    const id = `s-${++so}`;
    run(db, `INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, login_email) VALUES (?, '', ?, 'x', 'sales', ?, ?, ?)`, id, `09000001${String(so).padStart(2, "0")}`, active, AT, email);
    return id;
  };
  tk(null);
  tk(null);
  tk("a@vidu.vn");
  assert.throws(() => tk("a@vidu.vn"), /UNIQUE/, "trùng email đăng nhập");
  tk("ngung@vidu.vn", 0);
  assert.throws(() => tk("ngung@vidu.vn"), /UNIQUE/, "tài khoản ngưng vẫn giữ email đăng nhập");
  const rac = tk("rac@vidu.vn", 0);
  run(db, `INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, updated_at) VALUES ('tr-1', ?, ?, 's-sup', ?, ?)`, rac, AT, AT, AT);
  assert.throws(() => tk("rac@vidu.vn"), /UNIQUE/, "tài khoản ở Thùng rác vẫn giữ email đăng nhập");
  assert.throws(() => tk("Hoa@vidu.vn"), /CHECK/, "phải chữ thường (đã chuẩn hoá)");
  assert.throws(() => tk("khong-co-a-cong"), /CHECK/);
  assert.throws(() => tk(" b@vidu.vn"), /CHECK/, "không khoảng trắng đầu / cuối");
  const ix = rows(db, "SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = 'staff' AND sql LIKE '%login_email%'");
  assert.equal(ix.length, 1);
  assert.match(String(ix[0]!.sql), /UNIQUE INDEX \w+ ON staff\s*\(\s*login_email\s*\)\s+WHERE login_email IS NOT NULL$/, "chỉ mục duy nhất một phần, chỉ lọc theo có giá trị (không theo trạng thái)");
});

/** Hồ sơ người thử. */
function hoSo(db: Db, id: string) {
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)", id, `Người ${id}`, AT, AT);
  run(db, "INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)", id, `Người ${id}`, AT, AT);
}
const datDau = (db: Db, party: string, id = `dau-${++n}`) => {
  run(db, `INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'SET', NULL, ?, ?, ?, ?)`, id, party, AT, TAC_NHAN, AT, TAC_NHAN);
  return id;
};
const goDau = (db: Db, party: string, clears: string | null) =>
  run(db, `INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'CLEAR', ?, ?, 's-xm', ?, 's-xm')`, `go-${++n}`, party, clears, AT, AT);
const choHauKiem = (db: Db) => rows(db, "SELECT party_id FROM v_pty_post_review_pending ORDER BY party_id").map((r) => r.party_id);

test("(d) dấu chờ hậu kiểm (parties): đặt một lần, gỡ một lần đúng dấu của hồ sơ; chỉ-thêm; hồ sơ ở Thùng rác không nhận dấu; view công bố chỉ hồ sơ còn chờ", () => {
  const db = open();
  for (const p of ["pty-a", "pty-b", "pty-c"]) hoSo(db, p);
  assert.deepEqual(rows(db, "PRAGMA table_info(v_pty_post_review_pending)").map((r) => r.name), ["party_id", "since"]);
  const a = datDau(db, "pty-a");
  const b = datDau(db, "pty-b");
  assert.deepEqual(choHauKiem(db), ["pty-a", "pty-b"]);
  assert.throws(() => datDau(db, "pty-a"), /UNIQUE/, "mỗi hồ sơ một dấu đặt");
  assert.throws(() => goDau(db, "pty-a", null), /CHECK|pty_post_review_clear_target/, "dòng gỡ phải trỏ dấu đặt");
  assert.throws(() => goDau(db, "pty-a", b), loi(/pty_post_review_clear_target/), "gỡ dấu của hồ sơ khác");
  assert.throws(() => goDau(db, "pty-c", "khong-co"), /pty_post_review_clear_target|FOREIGN KEY/);
  assert.throws(() => run(db, `INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, updated_at) VALUES ('x', 'pty-c', 'SET', ?, ?, ?)`, a, AT, AT), /CHECK/, "dấu đặt không trỏ dòng khác");
  goDau(db, "pty-a", a);
  assert.deepEqual(choHauKiem(db), ["pty-b"]);
  assert.throws(() => goDau(db, "pty-a", a), /UNIQUE/, "mỗi dấu gỡ một lần");
  assert.throws(() => run(db, "UPDATE pty_post_review_mark SET created_by = 'khac'"), loi(/pty_post_review_append_only/));
  assert.throws(() => run(db, "DELETE FROM pty_post_review_mark"), loi(/pty_post_review_append_only/));
  run(db, `INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('rac-c', 'pty-c', 'HO_SO', ?, 's-sup', NULL, ?, 's-sup', ?, 's-sup')`, AT, AT, AT);
  assert.throws(() => datDau(db, "pty-c"), loi(/^da_xoa: /));
});

test("(e) kết luận hậu kiểm (dang-ky): chỉ phiếu có quyết định DUYỆT của tác nhân; «Cần bổ sung» nhiều lần; «Đạt» phải kèm đã gọi số; sau «Đạt» / «Ngưng» không kết luận nữa; chỉ-thêm", () => {
  const db = coSoBat();
  const ket = (reg: string, kq: string, x: { goi?: 0 | 1; lyDo?: string | null } = {}) =>
    run(db, `INSERT INTO dk_post_review (id, registration_id, outcome, call_confirmed, reason_codes, decided_by, decided_at, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, ?, ?, ?, 's-xm', ?, ?, 's-xm', ?, 's-xm')`, `hk-${++n}`, reg, kq, x.goi ?? 0, x.lyDo === undefined ? (kq === "CAN_BO_SUNG" ? "ANH_CCCD,SO_DIEN_THOAI" : null) : x.lyDo, AT, AT, AT);
  const mo = choDuyet(db);
  quyet(db, mo);
  const nguoi = choDuyet(db, { nguoiXm: "s-xm" });
  quyet(db, nguoi, { by: "s-duyet" });
  assert.throws(() => ket(nguoi, "CAN_BO_SUNG"), loi(/dk_post_review_not_agent/), "phiếu do người duyệt");
  assert.throws(() => ket(choDuyet(db), "CAN_BO_SUNG"), loi(/dk_post_review_not_agent/), "phiếu chưa có quyết định");
  ket(mo, "CAN_BO_SUNG");
  ket(mo, "CAN_BO_SUNG");
  assert.throws(() => ket(mo, "CAN_BO_SUNG", { lyDo: null }), /CHECK/, "«Cần bổ sung» phải chọn mục còn thiếu");
  assert.throws(() => ket(mo, "CAN_BO_SUNG", { lyDo: "chu thuong" }), /CHECK/);
  assert.throws(() => ket(mo, "DAT"), /CHECK/, "«Đạt» thiếu «Đã gọi số điện thoại»");
  assert.throws(() => ket(mo, "DAT", { goi: 1, lyDo: "ANH_CCCD" }), /CHECK/, "chỉ «Cần bổ sung» mang mục còn thiếu");
  ket(mo, "DAT", { goi: 1 });
  for (const kq of ["DAT", "NGUNG", "CAN_BO_SUNG"]) assert.throws(() => ket(mo, kq, { goi: 1 }), loi(/dk_post_review_closed/), `sau «Đạt»: ${kq}`);
  const mo2 = choDuyet(db);
  quyet(db, mo2);
  ket(mo2, "NGUNG");
  assert.throws(() => ket(mo2, "DAT", { goi: 1 }), loi(/dk_post_review_closed/), "sau «Ngưng tài khoản»");
  assert.throws(() => run(db, "UPDATE dk_post_review SET decided_by = 'khac'"), loi(/dk_append_only/));
  assert.throws(() => run(db, "DELETE FROM dk_post_review"), loi(/dk_append_only/));
});

test("(f) câu chốt — ca tác nhân hợp lệ qua: công tắc bật, phiếu cá nhân lần đầu, hồ sơ mới, tác nhân xác minh và quyết (chỗ nới «cùng người» có tên)", () => {
  const db = coSoBat();
  assert.doesNotThrow(() => quyet(db, choDuyet(db)));
});

test("(f) câu chốt — mỗi vế tác nhân một ca đỏ", () => {
  // Công tắc: không có dòng bật ⇒ tắt (dòng gieo = 0); bật rồi tắt trước lúc quyết ⇒ tắt; quyết TRƯỚC mốc bật ⇒ đọc dòng cũ (tắt).
  { const db = open(); chinhSachRiengTu(db); assert.throws(() => quyet(db, choDuyet(db)), loi(/dk_decision_agent_switch/), "không dòng bật"); }
  { const db = coSoBat(); congTac(db, 0, "2990-03-01T00:00:00.000Z"); assert.throws(() => quyet(db, choDuyet(db)), loi(/dk_decision_agent_switch/), "đã tắt lại"); }
  { const db = coSoBat(); assert.throws(() => quyet(db, choDuyet(db), { at: "2989-12-31T00:00:00.000Z" }), loi(/dk_decision_agent_switch/), "quyết trước mốc bật"); }
  const db = coSoBat();
  assert.throws(() => quyet(db, choDuyet(db, { toChuc: true })), loi(/dk_decision_agent_org/), "bản khai có phần tổ chức");
  assert.throws(() => quyet(db, choDuyet(db, { maMoi: true })), loi(/dk_decision_agent_org/), "phiếu dùng mã mời vào tổ chức");
  assert.throws(() => quyet(db, choDuyet(db, { vaiToChuc: true })), loi(/dk_decision_agent_org/), "phiếu đã chọn vai cho tổ chức");
  assert.throws(() => quyet(db, choDuyet(db, { match: "EXISTING" })), loi(/dk_decision_agent_match/), "gắn hồ sơ có sẵn");
  assert.throws(() => quyet(db, choDuyet(db, { phienBan: 2 }), { version: 2 }), loi(/dk_decision_agent_version/), "lần gửi thứ hai");
  assert.throws(() => quyet(db, choDuyet(db, { nguoiXm: "s-xm" })), loi(/dk_decision_agent_verifier/), "người xác minh, tác nhân quyết");
  assert.throws(() => quyet(db, choDuyet(db), { flag: 1 }), loi(/dk_decision_agent_flag/), "tác nhân mang cờ Toàn quyền");
  // Vế ngược: tác nhân xác minh thì chỉ tác nhân quyết — kể cả Toàn quyền mang cờ.
  assert.throws(() => quyet(db, choDuyet(db), { by: "s-duyet" }), loi(/dk_decision_agent_only/), "tác nhân xác minh, người quyết");
  assert.throws(() => quyet(db, choDuyet(db), { by: "s-sup", flag: 1 }), loi(/dk_decision_agent_only/), "tác nhân xác minh, Toàn quyền quyết");
});

test("(f) câu chốt — chỗ nới chỉ cho tác nhân: hai NGƯỜI trùng nhau ở xác minh và duyệt vẫn bị vế «cùng người» chặn; ca người cũ giữ nguyên", () => {
  const db = coSoBat();
  assert.throws(() => quyet(db, choDuyet(db, { nguoiXm: "s-1" }), { by: "s-1" }), loi(/dk_decision_same_person/));
  assert.doesNotThrow(() => quyet(db, choDuyet(db, { nguoiXm: "s-1" }), { by: "s-1", flag: 1 }), "Toàn quyền làm cả hai bước, có ghi dấu (như trước)");
  assert.doesNotThrow(() => quyet(db, choDuyet(db, { nguoiXm: "s-1" }), { by: "s-2" }), "hai người khác nhau (như trước)");
  // Công tắc tắt không đụng đường của người.
  { const d2 = open(); chinhSachRiengTu(d2); assert.doesNotThrow(() => quyet(d2, choDuyet(d2, { nguoiXm: "s-1", match: "EXISTING", toChuc: true }), { by: "s-2" })); }
});

// ---- Trigger đơn theo dấu chờ hậu kiểm (Đ5.4) -------------------------------------------------------------------------------------------------------------
function coSoDon(): Db {
  const db = open();
  hoSo(db, "pty-nv");
  run(db, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('s1', '', '0900000001', 'x', 'sales', 1, ?, 'pty-nv')", AT);
  run(db, "INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('TOUR', 'Dịch vụ thử', 'perPax', 100000, 1, ?, ?)", AT, AT);
  run(db, `INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, valid_to, created_at, created_by, updated_at, updated_by)
    VALUES ('r-tour', 'SERVICE', 'TOUR', 1, ?, NULL, ?, 's1', ?, 's1')`, AT, AT, AT);
  for (const p of ["pty-cho", "pty-thuong", "pty-dat"]) hoSo(db, p);
  datDau(db, "pty-cho");
  return db;
}
function don(db: Db, id: string, ben: string, x: { kieu?: "PREPAID" | "CREDIT"; checkin?: boolean } = {}) {
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, payment_term, booker_party_id, created_at, updated_at)
    VALUES (?, ?, 's1', 'draft', 'Khách Giả', '0900000009', 100000, 100000, 100000, ?, ?, ?, ?)`, id, `TD-${id}`, x.kieu ?? "PREPAID", ben, AT, AT);
  run(db, "INSERT INTO order_service (id, order_id, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, 'TOUR', 'Tour', 'perPax', 1, '2026-12-20')", `${id}-svc`, id);
  run(db, "INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 1, 100000, 100000)", `${id}-it`, id, `${id}-svc`);
  if (x.checkin) run(db, `INSERT INTO ord_checkin_payment (id, order_id, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 1, ?, ?, 's1', ?, 's1')`, `ck-${id}`, id, AT, AT, AT);
}
const xacNhan = (db: Db, id: string) => run(db, "UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?", AT, AT, id);
const doiBen = (db: Db, id: string, ben: string) => run(db, "UPDATE orders SET booker_party_id = ? WHERE id = ?", ben, id);
const huy = (db: Db, id: string) => {
  run(db, `INSERT INTO ord_cancel_reason (id, order_id, reason_code, group_code, note, cancelled_date, reclassifies_id, legacy, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'X', 'KHACH', NULL, '2026-12-10', NULL, 0, ?, 's1', ?, 's1')`, `lydo-${id}`, id, AT, AT);
  run(db, "UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?", AT, id);
};

test("(g) trigger đơn — vế trạng thái: bên đặt chờ hậu kiểm không xác nhận được đơn trả sau hay «Trả lúc check-in»; Thanh toán ngay thì được; gỡ dấu rồi thì được", () => {
  const db = coSoDon();
  don(db, "ts", "pty-cho", { kieu: "CREDIT" });
  assert.throws(() => xacNhan(db, "ts"), loi(/^cho_hau_kiem: /), "trả sau");
  don(db, "ck", "pty-cho", { checkin: true });
  assert.throws(() => xacNhan(db, "ck"), loi(/^cho_hau_kiem: /), "«Trả lúc check-in»");
  don(db, "tt", "pty-cho");
  assert.doesNotThrow(() => xacNhan(db, "tt"), "Thanh toán ngay");
  don(db, "ts-thuong", "pty-thuong", { kieu: "CREDIT" });
  assert.doesNotThrow(() => xacNhan(db, "ts-thuong"), "bên đặt không chờ hậu kiểm");
  goDau(db, "pty-cho", String(rows(db, "SELECT id FROM pty_post_review_mark WHERE party_id = 'pty-cho' AND kind = 'SET'")[0]!.id));
  assert.doesNotThrow(() => xacNhan(db, "ts"), "sau «Đạt» (gỡ dấu) trả sau xác nhận được");
  assert.doesNotThrow(() => xacNhan(db, "ck"));
});

test("(g) trigger đơn — vế bên đặt: đổi bên đặt (trạng thái giữ nguyên) của đơn đã xác nhận trả sau / «Trả lúc check-in» sang hồ sơ chờ hậu kiểm bị chặn", () => {
  const db = coSoDon();
  don(db, "ts", "pty-thuong", { kieu: "CREDIT" });
  xacNhan(db, "ts");
  assert.throws(() => doiBen(db, "ts", "pty-cho"), loi(/^cho_hau_kiem: /), "trả sau");
  don(db, "ck", "pty-thuong", { checkin: true });
  xacNhan(db, "ck");
  assert.throws(() => doiBen(db, "ck", "pty-cho"), loi(/^cho_hau_kiem: /), "«Trả lúc check-in»");
  don(db, "tt", "pty-thuong");
  xacNhan(db, "tt");
  assert.doesNotThrow(() => doiBen(db, "tt", "pty-cho"), "Thanh toán ngay đổi bên được");
  assert.doesNotThrow(() => doiBen(db, "ts", "pty-dat"), "sang hồ sơ không chờ hậu kiểm được");
  // Nháp: lưới cơ sở dữ liệu không xét (máy chủ chặn lúc lưu — Task 4).
  don(db, "nhap", "pty-thuong", { kieu: "CREDIT" });
  assert.doesNotThrow(() => doiBen(db, "nhap", "pty-cho"));
});

test("(g) trigger đơn — vế cột kiểu trả (Task 4, rà D1 m3): đổi payment_term sang 'CREDIT' hay ghi credit_basis trên đơn đã xác nhận của bên chờ hậu kiểm bị chặn", () => {
  const db = coSoDon();
  // payment_term: khoá cũ `orders_payment_term_locked` (0141) cũng chặn đơn rời nháp — gỡ nó để ca này chỉ đo vế payment_term của trigger mới.
  run(db, "DROP TRIGGER orders_payment_term_locked");
  don(db, "tt", "pty-cho");
  xacNhan(db, "tt"); // Thanh toán ngay xác nhận được
  assert.throws(() => run(db, "UPDATE orders SET payment_term = 'CREDIT' WHERE id = 'tt'"), loi(/^cho_hau_kiem: /), "đổi sang trả sau sau xác nhận");
  // credit_basis: đơn trả sau xác nhận TRƯỚC khi hồ sơ có dấu (chỉ dựng được bằng SQL tay), câu chụp hạn trả đúng khuôn (khoá `orders_credit_basis_guard` cho qua) vẫn bị chặn.
  don(db, "cu", "pty-dat", { kieu: "CREDIT" });
  xacNhan(db, "cu");
  datDau(db, "pty-dat");
  assert.throws(
    () => run(db, "UPDATE orders SET credit_due_at = ?, credit_grace_until = ?, credit_due_date = '2026-12-17', credit_basis = 'LIMIT' WHERE id = 'cu'", "2026-12-17T03:00:00.000Z", "2026-12-17T03:00:00.000Z"),
    loi(/^cho_hau_kiem: /),
    "ghi loại trả sau",
  );
  // Đối chứng: bên không chờ hậu kiểm, câu chụp hạn trả như trên qua được.
  don(db, "thuong", "pty-thuong", { kieu: "CREDIT" });
  xacNhan(db, "thuong");
  assert.doesNotThrow(() => run(db, "UPDATE orders SET credit_due_at = ?, credit_grace_until = ?, credit_due_date = '2026-12-17', credit_basis = 'LIMIT' WHERE id = 'thuong'", "2026-12-17T03:00:00.000Z", "2026-12-17T03:00:00.000Z"));
});
test("(g) trigger đơn — chèn thẳng đơn đã xác nhận trả sau cho bên chờ hậu kiểm bị chặn; huỷ, đơn nháp không bị chặn", () => {
  const db = coSoDon();
  assert.throws(() => run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, payment_term, booker_party_id, created_at, updated_at)
    VALUES ('chen', 'TD-chen', 's1', 'confirmed', 'Khách Giả', '0900000009', 0, 0, 0, 'CREDIT', 'pty-cho', ?, ?)`, AT, AT), loi(/^cho_hau_kiem: /));
  don(db, "nhap", "pty-cho", { kieu: "CREDIT" });
  assert.doesNotThrow(() => huy(db, "nhap"), "huỷ nháp");
  // Đơn đã xác nhận trả sau của hồ sơ được đặt dấu SAU (chỉ dựng được bằng SQL tay): huỷ vẫn được.
  don(db, "cu", "pty-dat", { kieu: "CREDIT" });
  xacNhan(db, "cu");
  datDau(db, "pty-dat");
  assert.doesNotThrow(() => huy(db, "cu"), "huỷ đơn đã xác nhận");
});
