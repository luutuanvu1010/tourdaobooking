// Kiểm migration phiếu đăng ký đối tác (ADR-0206 Đ2–Đ4, ADR-0207 Đ5; module dang-ky; đợt 1 Task 1). Chèn / sửa THẲNG bằng SQL — chứng minh chặn nằm ở CSDL.
// Tệp tìm theo ĐUÔI tên. Mỗi ca chỉ để ĐÚNG MỘT điều kiện trigger sai. Mọi giá trị là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const MATCHES = files.filter((f) => /^\d{4}_dang_ky\.sql$/.test(f));
const FILE = MATCHES[0]!;
const sqlOf = (f: string) => readFileSync(new URL(f, DIR), "utf8");
const all = () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of files) db.exec(sqlOf(f));
  return db;
};
type Row = Record<string, unknown>;
const rows = (db: DatabaseSync, sql: string, ...a: string[]): Row[] => db.prepare(sql).all(...a).map((r) => ({ ...(r as Row) }));
const AT = "2026-11-15T03:00:00.000Z";
let n = 0;
const ma = () => "DK_" + String(++n).padStart(8, "0").replace(/\d/g, (d) => "ABCDEFGHIJ"[Number(d)]!);

function chinhSach(db: DatabaseSync, id = "pol-1"): string {
  db.prepare(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, 1, 'Mục đích thử', 'Toàn văn thử', ?, ?, 's-sup', ?, 's-sup')`).run(id, AT, AT, AT);
  return id;
}
function phieu(db: DatabaseSync, x: Record<string, unknown> = {}): string {
  const id = String(x.id ?? ma());
  db.prepare(`INSERT INTO dk_registration (id, kind, status, role_code, current_version, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'AGENT', 0, ?, NULL, ?, NULL)`).run(id, String(x.kind ?? "PERSON"), String(x.status ?? "DANG_DIEN"), AT, AT);
  return id;
}
const doi = (db: DatabaseSync, id: string, den: string) =>
  db.prepare("UPDATE dk_registration SET status = ?, updated_at = ? WHERE id = ?").run(den, AT, id);
function khai(db: DatabaseSync, reg: string, version: number, x: Record<string, unknown> = {}) {
  db.prepare(`INSERT INTO dk_submission (id, registration_id, version, given_name, phone_value, phone_key, policy_id, consented_at, referrer_text, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'Thử', '0900000000', '0900000000', ?, ?, ?, ?, NULL, ?, NULL)`)
    .run(`sub-${++n}`, reg, version, String(x.policy ?? "pol-1"), AT, (x.referrer ?? null) as string | null, AT, AT);
}
/** Phiếu ở CHO_DUYET, bản khai v1, đã xác minh bởi `nguoiXm` ở v1, có kết luận Danh bạ. */
function choDuyet(db: DatabaseSync, o: { nguoiXm?: string | null; match?: string | null; verifiedVersion?: number } = {}): string {
  const id = phieu(db);
  khai(db, id, 1);
  db.prepare("UPDATE dk_registration SET current_version = 1, updated_at = ? WHERE id = ?").run(AT, id);
  doi(db, id, "CHO_XAC_MINH");
  db.prepare("UPDATE dk_registration SET match_kind = ?, verified_by = ?, verified_version = ?, updated_at = ? WHERE id = ?")
    .run(o.match === undefined ? "NEW" : o.match, o.nguoiXm === undefined ? "s-xm" : o.nguoiXm, o.verifiedVersion ?? 1, AT, id);
  doi(db, id, "CHO_DUYET");
  return id;
}
const quyetDinh = (db: DatabaseSync, reg: string, x: { kind?: string; version?: number; by?: string; flag?: number; at?: string } = {}) =>
  db.prepare(`INSERT INTO dk_decision (id, registration_id, kind, version, decided_by, super_admin_flag, decided_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL)`).run(`qd-${++n}`, reg, x.kind ?? "DUYET", x.version ?? 1, x.by ?? "s-duyet", x.flag ?? 0, x.at ?? AT, AT, AT);
const base = () => { const db = all(); chinhSach(db); return db; };
const loi = (re: RegExp) => ({ message: re });

test("(a) đúng MỘT tệp đuôi _dang_ky.sql, đứng sau 0166; chỉ THÊM: không DROP, không ALTER TABLE", () => {
  assert.equal(MATCHES.length, 1, `cần đúng một tệp *_dang_ky.sql, thấy ${MATCHES.join(", ")}`);
  assert.ok(files.indexOf(FILE) > files.findIndex((f) => f.startsWith("0166_")), "migration đăng ký phải đứng sau 0166");
  const code = sqlOf(FILE).split("\n").filter((d) => !d.trim().startsWith("--")).join("\n");
  assert.doesNotMatch(code, /\bDROP\b/i);
  assert.doesNotMatch(code, /\bALTER\s+TABLE\b/i);
});

test("(b) chính sách: gieo đúng một dòng, registration_open = 0, con số PHU-LUC; không sửa, không xoá", () => {
  const db = all();
  // Dòng gieo của 0170 (0191 chèn thêm MỘT dòng 12 tệp chép từ dòng này — ADR-0233 Đ4, kiểm ở src/migrations-o-tep-dang-ky.test.ts).
  const r = rows(db, "SELECT * FROM dk_policy WHERE id = 'gieo-0170'");
  assert.equal(r.length, 1);
  const p = r[0]!;
  assert.equal(p.registration_open, 0);
  assert.deepEqual(
    [p.code_digits, p.code_ttl_minutes, p.code_max_attempts, p.ask_per_mailbox, p.ask_per_network, p.ask_window_minutes, p.ask_global_per_hour],
    [6, 10, 5, 3, 10, 15, 60]);
  assert.deepEqual([p.session_idle_minutes, p.session_max_hours, p.draft_expire_days, p.supplement_expire_days, p.activation_days], [30, 12, 7, 14, 14]);
  assert.equal(p.activation_grace_days, 30, "ân hạn sau hạn đặt PIN: 30 ngày (phán quyết điều phối đợt 1 Task 9, chủ xác nhận sau)");
  assert.throws(() => db.prepare("INSERT INTO dk_policy SELECT 'g0', registration_open, open_role_codes, code_digits, code_ttl_minutes, code_max_attempts, ask_per_mailbox, ask_per_network, ask_window_minutes, ask_global_per_hour, session_idle_minutes, session_max_hours, draft_expire_days, supplement_expire_days, activation_days, 0, photo_max_mb, photo_max_count, anonymize_days, files_per_network_hour, phieu_required_items, '2099-01-01T00:00:00.000Z', created_at, created_by, updated_at, updated_by, form_required_fields, auto_open FROM dk_policy LIMIT 1").run(), /CHECK/); // form_required_fields: cột thêm ở 0218 (ADR-0255), auto_open ở 0228 (ADR-0257) — nằm cuối bảng
  assert.deepEqual([p.photo_max_mb, p.photo_max_count, p.anonymize_days, p.files_per_network_hour, p.phieu_required_items], [5, 8, 30, 20, "ROLE,CALLED"]);
  assert.throws(() => db.prepare("UPDATE dk_policy SET registration_open = 1").run(), loi(/dk_policy_append_only/));
  assert.throws(() => db.prepare("DELETE FROM dk_policy").run(), loi(/dk_policy_append_only/));
});

test("(c) phiếu mới: mã DK_XXXXXXXX, loại PERSON, trạng thái DANG_DIEN", () => {
  const db = base();
  assert.doesNotThrow(() => phieu(db));
  assert.throws(() => phieu(db, { id: "XX_AAAAAAAA" }));
  assert.throws(() => phieu(db, { kind: "ORGANIZATION" }), loi(/dk_registration_kind_closed/));
  assert.throws(() => phieu(db, { status: "CHO_DUYET" }), loi(/dk_registration_new_not_draft/));
});

test("(d) chuyển trạng thái: đúng đồ thị; trái đồ thị bị chặn; trạng thái kết thúc không đổi", () => {
  const db = base();
  const a = phieu(db);
  assert.throws(() => doi(db, a, "DA_DUYET"), loi(/dk_registration_transition/));
  assert.throws(() => doi(db, a, "CHO_DUYET"), loi(/dk_registration_transition/));
  doi(db, a, "CHO_XAC_MINH");
  doi(db, a, "CAN_BO_SUNG");
  doi(db, a, "CHO_XAC_MINH");
  doi(db, a, "CHO_DUYET");
  assert.throws(() => doi(db, a, "CAN_BO_SUNG"), loi(/dk_registration_transition/));
  assert.throws(() => doi(db, a, "DANG_DIEN"), loi(/dk_registration_transition/));
  doi(db, a, "DA_DUYET");
  // «Trả về xác minh» (ADR-0207 Đ5): CHỜ DUYỆT → CHỜ XÁC MINH được, nhưng PHẢI xoá kết luận Danh bạ + người xác minh trong cùng câu.
  const tv = choDuyet(db);
  assert.throws(() => doi(db, tv, "CHO_XAC_MINH"), loi(/dk_registration_return_clear/));
  assert.throws(() => db.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH', verified_by = NULL, verified_version = NULL, verified_at = NULL, updated_at = ? WHERE id = ?").run(AT, tv), loi(/dk_registration_return_clear/));
  assert.throws(() => db.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH', verified_version = NULL, verified_at = NULL, match_kind = NULL, match_party_id = NULL, referrer_party_id = NULL, updated_at = ? WHERE id = ?").run(AT, tv), loi(/dk_registration_return_clear/), "giữ người xác minh cũ ⇒ chặn");
  db.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH', verified_by = NULL, verified_version = NULL, verified_at = NULL, match_kind = NULL, match_party_id = NULL, referrer_party_id = NULL, updated_at = ? WHERE id = ?").run(AT, tv);
  assert.equal(rows(db, "SELECT status FROM dk_registration WHERE id = ?", tv)[0]!.status, "CHO_XAC_MINH");
  for (const t of ["TU_CHOI", "DA_RUT", "HET_HAN", "CHO_DUYET", "DANG_DIEN"]) assert.throws(() => doi(db, a, t), loi(/dk_registration_transition/));
  for (const t of ["TU_CHOI", "DA_RUT", "HET_HAN"]) { const b = phieu(db); doi(db, b, t); assert.throws(() => doi(db, b, "CHO_XAC_MINH"), loi(/dk_registration_transition/)); }
  assert.throws(() => db.prepare("UPDATE dk_registration SET status = 'KHAC' WHERE id = ?").run(a));
});

test("(e) danh tính: một phiếu ĐANG MỞ mỗi (provider, subject); phiếu kết thúc thì nhận lại được", () => {
  const db = base();
  const ins = (reg: string, subject = "thu@example.com", provider = "EMAIL") =>
    db.prepare(`INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, NULL)`)
      .run(`id-${++n}`, reg, provider, subject, subject, AT, AT);
  const a = phieu(db);
  ins(a);
  assert.throws(() => ins(phieu(db)), /UNIQUE/);
  assert.doesNotThrow(() => ins(phieu(db), "khac@example.com"));
  assert.throws(() => ins(phieu(db), "x@example.com", "GOOGLE"), loi(/dk_identity_provider_closed/));
  doi(db, a, "DA_RUT");
  assert.doesNotThrow(() => ins(phieu(db)));
});

test("(f) bản khai bất biến (dk_submission_content); ẩn danh một lần được; phiên bản phải kế tiếp", () => {
  const db = base();
  const a = phieu(db);
  khai(db, a, 1);
  assert.throws(() => db.prepare("UPDATE dk_submission SET given_name = 'Sửa' WHERE registration_id = ?").run(a), loi(/dk_submission_content/));
  assert.throws(() => db.prepare("DELETE FROM dk_submission WHERE registration_id = ?").run(a), loi(/dk_submission_content/));
  assert.throws(() => khai(db, a, 3), loi(/dk_submission_version/));
  db.prepare("UPDATE dk_registration SET current_version = 1, updated_at = ? WHERE id = ?").run(AT, a);
  assert.doesNotThrow(() => khai(db, a, 2));
  db.prepare(`UPDATE dk_submission SET given_name = '(đã ẩn)', phone_value = NULL, phone_key = NULL, erased_at = ? WHERE registration_id = ? AND version = 1`).run(AT, a);
  assert.throws(() => db.prepare("UPDATE dk_submission SET given_name = 'Lại' WHERE registration_id = ? AND version = 1").run(a), loi(/dk_submission_content/));
});

test("(g) quyết định DUYỆT: ca đúng qua; mỗi điều kiện sai bị chặn riêng", () => {
  const db = base();
  assert.doesNotThrow(() => quyetDinh(db, choDuyet(db)));
  assert.throws(() => quyetDinh(db, phieu(db), {}), loi(/dk_decision_state/));
  assert.throws(() => quyetDinh(db, choDuyet(db), { version: 2 }), loi(/dk_decision_version/));
  assert.throws(() => quyetDinh(db, choDuyet(db, { match: null })), loi(/dk_decision_no_match/));
  assert.throws(() => quyetDinh(db, choDuyet(db, { nguoiXm: null })), loi(/dk_decision_not_verified/));
  assert.throws(() => quyetDinh(db, choDuyet(db, { verifiedVersion: 0 })), loi(/dk_decision_not_verified/));
  const t = choDuyet(db, { nguoiXm: "s-1" });
  assert.throws(() => quyetDinh(db, t, { by: "s-1" }), loi(/dk_decision_same_person/));
  assert.doesNotThrow(() => quyetDinh(db, t, { by: "s-1", flag: 1 }));
  assert.throws(() => quyetDinh(db, t, { by: "s-1", flag: 1 }), /UNIQUE/);
});

test("(h) quyết định KÍCH HOẠT: chỉ khi ĐÃ DUYỆT, chưa kích hoạt, còn hạn (hạn nằm ở phiếu, mở lại được)", () => {
  const db = base();
  const sau = (days: number) => new Date(Date.parse(AT) + days * 86400000).toISOString();
  const hanMoi = (id: string, han: string) => db.prepare("UPDATE dk_registration SET activation_deadline_at = ?, updated_at = ? WHERE id = ?").run(han, AT, id);
  assert.throws(() => quyetDinh(db, choDuyet(db), { kind: "KICH_HOAT", by: "s-moi" }), loi(/dk_activation_state/));
  const a = choDuyet(db);
  quyetDinh(db, a);
  db.prepare("UPDATE dk_registration SET status = 'DA_DUYET', activation_deadline_at = ?, updated_at = ? WHERE id = ?").run(sau(14), AT, a);
  assert.throws(() => quyetDinh(db, a, { kind: "KICH_HOAT", by: "s-moi", at: sau(15) }), loi(/dk_activation_late/));
  hanMoi(a, sau(30)); // «gửi lại lời mời»: mở lại hạn
  assert.doesNotThrow(() => quyetDinh(db, a, { kind: "KICH_HOAT", by: "s-moi", at: sau(15) }));
  assert.throws(() => quyetDinh(db, a, { kind: "KICH_HOAT", by: "s-moi", at: sau(1) }), loi(/dk_activation_done/));
  assert.throws(() => quyetDinh(db, a, { kind: "LA" }));
  // phiếu đã duyệt nhưng thiếu mốc hạn: không kích hoạt được
  const b = choDuyet(db);
  quyetDinh(db, b);
  doi(db, b, "DA_DUYET");
  assert.throws(() => quyetDinh(db, b, { kind: "KICH_HOAT", by: "s-moi" }), loi(/dk_activation_late/));
  // mốc hạn chỉ đổi được khi phiếu ĐÃ DUYỆT và chưa kích hoạt
  const c = choDuyet(db);
  assert.throws(() => hanMoi(c, sau(5)), loi(/dk_registration_deadline/));
  db.prepare("UPDATE dk_registration SET activated_at = ?, updated_at = ? WHERE id = ?").run(AT, AT, a);
  assert.throws(() => hanMoi(a, sau(60)), loi(/dk_registration_deadline/));
});

test("(i) lịch sử, kết luận mục, quyết định: chỉ thêm; actor_kind trong tập đóng; mã gửi email xoá được", () => {
  const db = base();
  const a = phieu(db);
  khai(db, a, 1);
  db.prepare(`INSERT INTO dk_event (id, registration_id, actor_kind, actor_ref, command, reason_code, at, created_at, created_by, updated_at, updated_by) VALUES ('ev-1', ?, 'STAFF', 's-1', 'XAC_MINH', NULL, ?, ?, NULL, ?, NULL)`).run(a, AT, AT, AT);
  assert.throws(() => db.prepare(`INSERT INTO dk_event (id, registration_id, actor_kind, command, at, created_at, updated_at) VALUES ('ev-2', ?, 'KHACH', 'X_Y', ?, ?, ?)`).run(a, AT, AT, AT));
  assert.throws(() => db.prepare(`INSERT INTO dk_event (id, registration_id, actor_kind, actor_ref, command, at, created_at, updated_at) VALUES ('ev-3', ?, 'AGENT', 'chu thuong', 'X_Y', ?, ?, ?)`).run(a, AT, AT, AT));
  assert.throws(() => db.prepare(`INSERT INTO dk_event (id, registration_id, actor_kind, command, at, created_at, updated_at) VALUES ('ev-4', ?, 'STAFF', 'X_Y', ?, ?, ?)`).run(a, AT, AT, AT));
  assert.throws(() => db.prepare("UPDATE dk_event SET command = 'KHAC'").run(), loi(/dk_append_only/));
  assert.throws(() => db.prepare("DELETE FROM dk_event").run(), loi(/dk_append_only/));
  db.prepare(`INSERT INTO dk_item_result (id, registration_id, version, item_code, result, verified_by, verified_at, created_at, created_by, updated_at, updated_by) VALUES ('ir-1', ?, 1, 'SO_DIEN_THOAI', 'DAT', 's-1', ?, ?, NULL, ?, NULL)`).run(a, AT, AT, AT);
  assert.throws(() => db.prepare(`INSERT INTO dk_item_result (id, registration_id, version, item_code, result, verified_by, verified_at, created_at, updated_at) VALUES ('ir-2', ?, 2, 'SO_DIEN_THOAI', 'DAT', 's-1', ?, ?, ?)`).run(a, AT, AT, AT), loi(/dk_item_result_version/));
  assert.throws(() => db.prepare("UPDATE dk_item_result SET result = 'KHONG_DAT'").run(), loi(/dk_append_only/));
  assert.throws(() => db.prepare("DELETE FROM dk_item_result").run(), loi(/dk_append_only/));
  const b = choDuyet(db);
  quyetDinh(db, b);
  assert.throws(() => db.prepare("UPDATE dk_decision SET decided_by = 'x'").run(), loi(/dk_append_only/));
  assert.throws(() => db.prepare("DELETE FROM dk_decision").run(), loi(/dk_append_only/));
  db.prepare(`INSERT INTO dk_email_code (id, email_key, code_hash, expires_at, attempts, created_at, created_by, updated_at, updated_by) VALUES ('mc-1', 'thu@example.com', 'bam', ?, 0, ?, NULL, ?, NULL)`).run(AT, AT, AT);
  db.prepare("UPDATE dk_email_code SET attempts = 1 WHERE id = 'mc-1'").run();
  db.prepare("DELETE FROM dk_email_code WHERE id = 'mc-1'").run();
});

test("(j) phiếu và danh tính: không xoá; cột bất biến; current_version chỉ +1; danh tính chỉ hạ is_open hoặc ẩn danh một lần", () => {
  const db = base();
  const up = (id: string, set: string, ...v: (string | number)[]) => db.prepare(`UPDATE dk_registration SET ${set} WHERE id = ?`).run(...v, id);
  const a = phieu(db);
  assert.throws(() => db.prepare("DELETE FROM dk_registration WHERE id = ?").run(a), loi(/dk_registration_no_delete/));
  assert.throws(() => up(a, "kind = 'ORGANIZATION'"), loi(/dk_registration_immutable/));
  assert.throws(() => up(a, "id = 'DK_ZZZZZZZZ'"), loi(/dk_registration_immutable/));
  assert.throws(() => up(a, "created_at = ?", "2020-01-01T00:00:00.000Z"), loi(/dk_registration_immutable/));
  assert.throws(() => up(a, "created_by = 'x'"), loi(/dk_registration_immutable/));
  assert.doesNotThrow(() => up(a, "role_code = 'GUIDE'")); // trước lần gửi đầu còn đổi được
  assert.throws(() => up(a, "current_version = 2"), loi(/dk_registration_immutable/));
  khai(db, a, 1);
  up(a, "current_version = 1");
  assert.throws(() => up(a, "current_version = 0"), loi(/dk_registration_immutable/));
  assert.throws(() => up(a, "role_code = 'AGENT'"), loi(/dk_registration_immutable/));
  const ins = (reg: string) => db.prepare(`INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'EMAIL', 'j@example.com', 'j@example.com', ?, NULL, ?, NULL)`).run(`id-${++n}`, reg, AT, AT);
  const idRow = () => String((rows(db, "SELECT id FROM dk_identity WHERE registration_id = ?", a)[0] as Row).id);
  ins(a);
  assert.throws(() => db.prepare("DELETE FROM dk_identity").run(), loi(/dk_identity_no_delete/));
  assert.throws(() => db.prepare("UPDATE dk_identity SET subject = 'khac@example.com'").run(), loi(/dk_identity_shape/));
  assert.throws(() => db.prepare("UPDATE dk_identity SET registration_id = ?").run(phieu(db)), loi(/dk_identity_shape/));
  doi(db, a, "DA_RUT"); // trigger phiếu hạ is_open → 0
  assert.equal(rows(db, "SELECT is_open FROM dk_identity")[0]!.is_open, 0);
  assert.throws(() => db.prepare("UPDATE dk_identity SET is_open = 1").run(), loi(/dk_identity_shape/));
  assert.throws(() => db.prepare("UPDATE dk_identity SET erased_at = ?, subject = 'x', contact_email = NULL").run(AT), loi(/dk_identity_shape/));
  const dau = "XOA" + idRow().replace(/-/g, "").toUpperCase();
  db.prepare("UPDATE dk_identity SET erased_at = ?, subject = ?, contact_email = NULL").run(AT, dau);
  assert.throws(() => db.prepare("UPDATE dk_identity SET erased_at = ?, subject = ?").run(AT, dau), loi(/dk_identity_shape/));
});

test("(k) ẩn danh bản khai: chỉ cột cá nhân đổi sang dấu / NULL; khoá, chứng cứ đồng ý giữ nguyên; một lần", () => {
  const db = base();
  const a = phieu(db);
  khai(db, a, 1);
  const sua = (set: string) => db.prepare(`UPDATE dk_submission SET erased_at = ?, ${set} WHERE registration_id = ?`).run(AT, a);
  const du = "given_name = '(đã ẩn)', phone_value = NULL, phone_key = NULL";
  assert.throws(() => sua(`${du}, version = 9`), loi(/dk_submission_erase_shape/));
  assert.throws(() => sua(`${du}, policy_id = 'pol-2'`), loi(/dk_submission_erase_shape/));
  assert.throws(() => sua(`${du}, consented_at = '2020-01-01T00:00:00.000Z'`), loi(/dk_submission_erase_shape/));
  assert.throws(() => sua(`${du}, created_by = 'x'`), loi(/dk_submission_erase_shape/));
  assert.throws(() => sua("given_name = 'Thử', phone_value = NULL, phone_key = NULL"), loi(/dk_submission_erase_shape/)); // tên còn nguyên
  assert.throws(() => sua("given_name = '(đã ẩn)'"), loi(/dk_submission_erase_shape/)); // SĐT còn nguyên
  assert.doesNotThrow(() => sua(du));
  assert.throws(() => sua(du), loi(/dk_submission_content/));
});

test("Fix 6 (Task 5): dk_policy.photo_max_mb bị CHECK ≤ 10 — chính sách không thể vượt trần byte_size của bảng tệp chờ (0171)", () => {
  const db = all();
  const them = (mb: number, at: string) => db.prepare(`INSERT INTO dk_policy (id, registration_open, open_role_codes, code_digits, code_ttl_minutes, code_max_attempts, ask_per_mailbox, ask_per_network, ask_window_minutes, ask_global_per_hour,
    session_idle_minutes, session_max_hours, draft_expire_days, supplement_expire_days, activation_days, activation_grace_days, photo_max_mb, photo_max_count, anonymize_days, files_per_network_hour, phieu_required_items, valid_from_at, created_at, updated_at)
    VALUES (?, 0, '', 6, 10, 5, 3, 10, 15, 60, 30, 12, 7, 14, 14, 30, ?, 8, 30, 20, '', ?, ?, ?)`).run(`t-${mb}`, mb, at, at, at);
  assert.doesNotThrow(() => them(10, "2099-01-01T00:00:00.000Z"));
  assert.throws(() => them(11, "2099-01-02T00:00:00.000Z"), /CHECK/);
});

test("M-2 (rà soát cuối): dk_policy.code_max_attempts có trần CHECK ≤ 20 — luôn dưới dấu MA_CHET của mã đã chết", () => {
  const db = all();
  const them = (n: number, at: string) => db.prepare(`INSERT INTO dk_policy (id, registration_open, open_role_codes, code_digits, code_ttl_minutes, code_max_attempts, ask_per_mailbox, ask_per_network, ask_window_minutes, ask_global_per_hour,
    session_idle_minutes, session_max_hours, draft_expire_days, supplement_expire_days, activation_days, activation_grace_days, photo_max_mb, photo_max_count, anonymize_days, files_per_network_hour, phieu_required_items, valid_from_at, created_at, updated_at)
    VALUES (?, 0, '', 6, 10, ?, 3, 10, 15, 60, 30, 12, 7, 14, 14, 30, 5, 8, 30, 20, '', ?, ?, ?)`).run(`m-${n}`, n, at, at, at);
  assert.doesNotThrow(() => them(20, "2099-01-01T00:00:00.000Z"));
  assert.throws(() => them(21, "2099-01-02T00:00:00.000Z"), /CHECK/);
  assert.throws(() => them(1_000_000_000, "2099-01-03T00:00:00.000Z"), /CHECK/);
  assert.throws(() => them(0, "2099-01-04T00:00:00.000Z"), /CHECK/);
});

// ---- Đợt 2 Task 5 (ADR-0212 Đ4): phần tổ chức của bản khai, vai và kết luận Danh bạ của tổ chức (migration *_dang_ky_to_chuc.sql) ----
function khaiToChuc(db: DatabaseSync, reg: string, version: number, x: Record<string, unknown> = {}): string {
  const id = String(x.id ?? `org-${++n}`);
  db.prepare(`INSERT INTO dk_submission_org (id, registration_id, version, display_name, legal_name, tax_code, tax_key, address, invoice_email, phone_value, phone_key,
      gpkd_number, gpkd_key, gpkd_issued_date, gpkd_issued_place, extra_type_code, extra_number, extra_key, authority_confirmed_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'Công ty Thử', 'CÔNG TY TNHH THỬ', '0123456789-001', '0123456789-001', '1 Đường Thử', 'hd@example.com', '0900000001', '0900000001',
      '41A8 001234', '41A8001234', '2020-01-02', 'Sở KH-ĐT Thử', 'TRAVEL_DOMESTIC', 'GP 123', 'GP123', ?, ?, NULL, ?, NULL)`).run(id, reg, version, AT, AT, AT);
  return id;
}

test("(l) dk_submission_org: chỉ chèn cùng bản khai kế tiếp; bất biến; không xoá; một dòng mỗi phiên bản", () => {
  const db = base();
  const a = phieu(db);
  assert.throws(() => khaiToChuc(db, a, 1), loi(/dk_submission_org_version/), "chưa có bản khai cá nhân cùng phiên bản");
  khai(db, a, 1);
  assert.throws(() => khaiToChuc(db, a, 2), loi(/dk_submission_org_version/), "sai phiên bản");
  const o = khaiToChuc(db, a, 1);
  assert.throws(() => khaiToChuc(db, a, 1), /dk_submission_org_version|UNIQUE/);
  assert.throws(() => db.prepare("UPDATE dk_submission_org SET display_name = 'Sửa' WHERE id = ?").run(o), loi(/dk_submission_org_content/));
  assert.throws(() => db.prepare("UPDATE dk_submission_org SET tax_code = '0999999999', tax_key = '0999999999' WHERE id = ?").run(o), loi(/dk_submission_org_content/));
  assert.throws(() => db.prepare("DELETE FROM dk_submission_org WHERE id = ?").run(o), loi(/dk_submission_org_content/));
  db.prepare("UPDATE dk_registration SET current_version = 1, updated_at = ? WHERE id = ?").run(AT, a);
  assert.throws(() => khaiToChuc(db, a, 1), loi(/dk_submission_org_version/), "phiên bản cũ sau khi phiếu đã tăng");
  khai(db, a, 2);
  assert.doesNotThrow(() => khaiToChuc(db, a, 2));
});

test("(m) ẩn danh dk_submission_org: chỉ giá trị khai đổi sang dấu / NULL; khoá, ngày, chứng cứ giữ nguyên; một lần", () => {
  const db = base();
  const a = phieu(db);
  khai(db, a, 1);
  const o = khaiToChuc(db, a, 1);
  const dau = "XOA" + o.replace(/-/g, "").toUpperCase();
  const du = `display_name = '(đã ẩn)', legal_name = NULL, address = NULL, invoice_email = NULL, phone_value = NULL, phone_key = NULL, gpkd_issued_place = NULL,
    extra_issued_place = NULL, tax_code = '${dau}', tax_key = '${dau}', gpkd_number = '${dau}', gpkd_key = '${dau}', extra_number = '${dau}', extra_key = '${dau}'`;
  const sua = (set: string) => db.prepare(`UPDATE dk_submission_org SET erased_at = ?, ${set} WHERE id = ?`).run(AT, o);
  assert.throws(() => sua(`${du}, version = 9`), loi(/dk_submission_org_erase_shape/));
  assert.throws(() => sua(`${du}, authority_confirmed_at = '2020-01-01T00:00:00.000Z'`), loi(/dk_submission_org_erase_shape/));
  assert.throws(() => sua(`${du}, extra_type_code = 'TRANSPORT'`), loi(/dk_submission_org_erase_shape/));
  assert.throws(() => sua(du.replace(`tax_code = '${dau}'`, "tax_code = '0123456789-001'")), loi(/dk_submission_org_erase_shape/), "mã số thuế còn nguyên");
  assert.throws(() => sua(du.replace(`gpkd_key = '${dau}'`, "gpkd_key = '41A8001234'")), loi(/dk_submission_org_erase_shape/), "khoá GPKD còn nguyên");
  assert.throws(() => sua(du.replace("legal_name = NULL", "legal_name = 'CÔNG TY TNHH THỬ'")), loi(/dk_submission_org_erase_shape/), "tên pháp lý còn nguyên");
  assert.doesNotThrow(() => sua(du));
  assert.throws(() => sua(du), loi(/dk_submission_org_content/));
});

test("(n) dk_registration: org_role_code khoá sau lần gửi đầu; org_match_* đúng khuôn; «trả về xác minh» phải xoá org_match_*", () => {
  const db = base();
  const up = (id: string, set: string, ...v: (string | number | null)[]) => db.prepare(`UPDATE dk_registration SET ${set} WHERE id = ?`).run(...v, id);
  const a = phieu(db);
  assert.doesNotThrow(() => up(a, "org_role_code = 'LD_THU'")); // trước lần gửi đầu còn đổi được
  khai(db, a, 1);
  up(a, "current_version = 1");
  assert.throws(() => up(a, "org_role_code = 'LD_KHAC'"), loi(/dk_registration_immutable/));
  assert.throws(() => up(a, "org_role_code = NULL"), loi(/dk_registration_immutable/));
  // Khuôn kết luận Danh bạ của tổ chức (trigger thay CHECK).
  assert.throws(() => up(a, "org_match_kind = 'EXISTING'"), loi(/dk_registration_org_match_shape/));
  assert.throws(() => up(a, "org_match_kind = 'NEW', org_match_party_id = 'pty-x'"), loi(/dk_registration_org_match_shape/));
  assert.throws(() => up(a, "org_match_party_id = 'pty-x'"), loi(/dk_registration_org_match_shape/));
  assert.throws(() => up(a, "org_match_kind = 'KHAC'"), /CHECK|dk_registration_org_match_shape/);
  assert.doesNotThrow(() => up(a, "org_match_kind = 'EXISTING', org_match_party_id = 'pty-x'"));
  assert.doesNotThrow(() => up(a, "org_match_kind = 'NEW', org_match_party_id = NULL"));
  assert.throws(() => db.prepare(`INSERT INTO dk_registration (id, kind, status, role_code, org_match_kind, created_at, updated_at) VALUES ('DK_ZZZZZZZY', 'PERSON', 'DANG_DIEN', 'X', 'EXISTING', ?, ?)`).run(AT, AT),
    loi(/dk_registration_org_match_shape/));
  // «Trả về xác minh»: còn org_match_* ⇒ chặn; xoá đủ ⇒ qua.
  const t = choDuyet(db);
  up(t, "org_match_kind = 'EXISTING', org_match_party_id = 'pty-y'");
  const veXm = (extra: string) => up(t, `status = 'CHO_XAC_MINH', verified_by = NULL, verified_version = NULL, verified_at = NULL, match_kind = NULL, match_party_id = NULL, referrer_party_id = NULL${extra}`);
  assert.throws(() => veXm(""), loi(/dk_registration_return_clear/));
  assert.throws(() => veXm(", org_match_kind = NULL"), /dk_registration_return_clear|dk_registration_org_match_shape/);
  assert.doesNotThrow(() => veXm(", org_match_kind = NULL, org_match_party_id = NULL"));
});

test("(o) quyết định DUYỆT khi bản khai đang duyệt có phần tổ chức: thiếu kết luận Danh bạ của tổ chức ⇒ chặn; có thì qua; phiếu không có phần tổ chức không bị đòi", () => {
  const db = base();
  const coToChuc = () => { const id = phieu(db); khai(db, id, 1); khaiToChuc(db, id, 1);
    db.prepare("UPDATE dk_registration SET current_version = 1, updated_at = ? WHERE id = ?").run(AT, id);
    doi(db, id, "CHO_XAC_MINH");
    db.prepare("UPDATE dk_registration SET match_kind = 'NEW', verified_by = 's-xm', verified_version = 1, updated_at = ? WHERE id = ?").run(AT, id);
    doi(db, id, "CHO_DUYET"); return id; };
  assert.throws(() => quyetDinh(db, coToChuc()), loi(/dk_decision_no_org_match/));
  const b = coToChuc();
  db.prepare("UPDATE dk_registration SET org_match_kind = 'NEW' WHERE id = ?").run(b);
  assert.doesNotThrow(() => quyetDinh(db, b));
  assert.doesNotThrow(() => quyetDinh(db, choDuyet(db)), "phiếu không có phần tổ chức: không đòi org_match_kind");
});

test("0221 (ADR-0256): dựng lại dk_submission_org — đủ cột như cũ, đúng thứ tự; số GPKD nhận NULL nhưng cùng NULL hoặc cùng có; đủ bốn trigger + dk_decision_guard; dòng chính sách mới giữ số GPKD bắt buộc", () => {
  const truoc = new DatabaseSync(":memory:");
  for (const f of files.filter((x) => x < "0221")) truoc.exec(sqlOf(f));
  const cotTruoc = rows(truoc, "PRAGMA table_info(dk_submission_org)");
  const db = all();
  const cot = rows(db, "PRAGMA table_info(dk_submission_org)");
  assert.deepEqual(cot.map((c) => c.name), cotTruoc.map((c) => c.name), "cùng cột, cùng thứ tự");
  for (const c of cot) {
    const cu = cotTruoc.find((x) => x.name === c.name)!;
    if (c.name === "gpkd_number" || c.name === "gpkd_key") assert.equal(c.notnull, 0, `${c.name} nhận NULL`);
    else assert.equal(c.notnull, cu.notnull, `${c.name}: NOT NULL giữ như cũ`);
  }
  const trig = rows(db, "SELECT name FROM sqlite_master WHERE type = 'trigger' AND (tbl_name = 'dk_submission_org' OR name = 'dk_decision_guard') ORDER BY name").map((r) => r.name);
  assert.deepEqual(trig, ["dk_decision_guard", "dk_submission_org_content", "dk_submission_org_erase_shape", "dk_submission_org_no_delete", "dk_submission_org_version"]);
  assert.match(String(rows(db, "SELECT sql FROM sqlite_master WHERE name = 'dk_decision_guard'")[0]!.sql), /dk_decision_no_org_match[\s\S]*dk_submission_org/);
  const ddl = String(rows(db, "SELECT sql FROM sqlite_master WHERE name = 'dk_submission_org'")[0]!.sql);
  assert.match(ddl, /CHECK \(\(gpkd_number IS NULL\) = \(gpkd_key IS NULL\)\)/);
  const moi = rows(db, "SELECT id, form_required_fields FROM dk_policy ORDER BY valid_from_at DESC LIMIT 1")[0]!;
  assert.equal(moi.id, "mig-0221");
  assert.equal(moi.form_required_fields, "vai,ngaySinh,giayTo.number,toChuc.soGpkd");
});
