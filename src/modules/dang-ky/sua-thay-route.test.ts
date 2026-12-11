// Văn phòng SỬA THAY bản khai (ADR-0264 Đ1; bài kiểm 1 và 3b của ADR) qua route thật — khung thử tests/audit/harness.mjs (SQLite thật). Mọi giá trị là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore tệp .mjs không có khai kiểu
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const XM = "44444444-4444-4444-8444-444444444441"; // Quản lý bán hàng — người xác minh
const ADM = "33333333-3333-4333-8333-333333333333";
const HR = "99999999-9999-4999-8999-999999999999";
const BH = "11111111-1111-4111-8111-111111111111";
const DT_TAC = "55555555-5555-4555-8555-555555555555";
const SUP = "77777777-7777-4777-8777-777777777777";
const AT = "2026-11-10T00:00:00.000Z";
let dem = 0;

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: XM, phone: "0900000005", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: HR, phone: "0900000013", name: "Nhân Sự", perms: ["HR"] });
  seedStaff(w.sqlite, { id: BH, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: DT_TAC, phone: "0900000010", name: "Đối Tác", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  if (w.q("SELECT 1 FROM pty_privacy_policy LIMIT 1").length === 0) {
    w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', '${SUP}', '${AT}', '${SUP}')`);
  }
  return w;
}

/** Phiếu cá nhân đã gửi bản khai 1, ở CHỜ XÁC MINH. */
function phieu(w: any): string {
  const id = `DK_${"ABCDEFGHIJKLMNOPQRSTUVWXYZ".slice(dem % 18, (dem % 18) + 8)}`;
  dem++;
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(id, AT, AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(`ident-${id}`, id, `k-${id.toLowerCase()}@example.com`, `k-${id.toLowerCase()}@example.com`, AT, AT);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, created_by, updated_at) VALUES (?, ?, 1, 'Phạm', 'Thử Nghiệm', '1990-05-06', '12 Đường Thử, Nha Trang', '0912 345 678', '0912345678', 'CCCD', '079 000 000 111', '079000000111', '2021-01-02', 'Cục thử', '2040-01-02', 'pol', '2026-11-09T00:00:00.000Z', ?, ?, ?)`)
    .run(`sub-${id}`, id, AT, `ident-${id}`, AT);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(AT, id);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
  return id;
}
/** Thân sửa thay: bản khai mới (cùng khuôn thân gửi của người đăng ký) + phiên bản đang xem + lý do. Số căn cước gõ lại đủ. */
const than = (o: Record<string, unknown> = {}) => ({
  phienBan: 1, lyDo: "ứng viên báo gõ sai tên qua điện thoại",
  hoTen: "Phạm Thử Nghiệm Mới", ngaySinh: "1990-05-06", diaChi: "12 Đường Thử, Nha Trang", dienThoai: "0912 345 678",
  giayTo: { typeCode: "CCCD", number: "079 000 000 111", issuedDate: "2021-01-02", issuedPlace: "Cục thử", expiryDate: "2040-01-02" },
  ...o,
});
const suaThay = (w: any, as: string, id: string, body: any = than()) => w.call("POST", `/api/dang-ky/phieu/${id}/sua-thay`, { as, body });
const n = (w: any, sql: string, ...a: unknown[]): number => Number(w.q(sql, ...a)[0].n);

test("bài 1 (403): Quản trị, Nhân sự, Bán hàng, Đối tác không sửa thay — sửa là thấy giấy tờ (ADR-0219); không dòng nào đổi", async () => {
  const w = setup();
  const id = phieu(w);
  for (const as of [ADM, HR, BH, DT_TAC]) assert.equal((await suaThay(w, as, id)).status, 403, as);
  assert.equal(n(w, "SELECT count(*) n FROM dk_submission WHERE registration_id = ?", id), 1);
});

test("bài 1 (409, 400): phiếu không ở Chờ xác minh ⇒ 409; thiếu lý do ⇒ 400; bản khai sai luật như người đăng ký ⇒ 400; không đổi ô nào ⇒ 400", async () => {
  const w = setup();
  const id = phieu(w);
  assert.equal((await suaThay(w, XM, id, than({ lyDo: undefined }))).status, 400, "thiếu lý do");
  assert.equal((await suaThay(w, XM, id, than({ hoTen: "" }))).status, 400, "họ tên trống — cùng luật kiểm ô với người đăng ký");
  assert.equal((await suaThay(w, XM, id, than({ hoTen: "Phạm Thử Nghiệm" }))).status, 400, "không đổi ô nào");
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CAN_BO_SUNG' WHERE id = ?").run(id);
  assert.equal((await suaThay(w, XM, id)).status, 409, "Cần bổ sung: người đăng ký tự sửa");
  assert.equal(n(w, "SELECT count(*) n FROM dk_submission WHERE registration_id = ?", id), 1);
});

test("bài 1 (thành công): thêm đúng một bản khai, bản cũ không đổi một byte, đồng ý chính sách chép từ bản trước; lịch sử và nhật ký không mang số, tên, liên hệ", async () => {
  const w = setup();
  const id = phieu(w);
  const cu = JSON.stringify(w.q("SELECT * FROM dk_submission WHERE registration_id = ? AND version = 1", id)[0]);
  const r = await suaThay(w, XM, id);
  assert.equal(r.status, 200, r.text);
  assert.equal(JSON.stringify(w.q("SELECT * FROM dk_submission WHERE registration_id = ? AND version = 1", id)[0]), cu, "bản cũ giữ nguyên");
  const moi = w.q("SELECT * FROM dk_submission WHERE registration_id = ? AND version = 2", id)[0];
  assert.ok(moi, "có bản khai số 2");
  assert.equal([moi.family_name, moi.middle_name, moi.given_name].filter(Boolean).join(" "), "Phạm Thử Nghiệm Mới");
  assert.equal(moi.policy_id, "pol");
  assert.equal(moi.consented_at, "2026-11-09T00:00:00.000Z", "đồng ý của người đăng ký chép từ bản trước — văn phòng không đồng ý thay");
  assert.equal(moi.created_by, XM);
  const reg = w.q("SELECT status, current_version FROM dk_registration WHERE id = ?", id)[0];
  assert.deepEqual({ ...reg }, { status: "CHO_XAC_MINH", current_version: 2 });
  assert.equal(n(w, "SELECT count(*) n FROM dk_event WHERE registration_id = ? AND command = 'SUA_THAY' AND actor_kind = 'STAFF' AND actor_ref = ?", id, XM), 1);
  const [nk] = w.q("SELECT detail FROM audit_log WHERE action = 'registration_edited_by_office'");
  assert.ok(nk, "có nhật ký");
  assert.ok(nk.detail.includes("Họ tên"), `nêu tên ô đã đổi: ${nk.detail}`);
  for (const lo of ["Thử Nghiệm Mới", "0912", "079", "@"]) assert.ok(!nk.detail.includes(lo), `nhật ký không mang «${lo}»: ${nk.detail}`);
  // Kết luận từng mục bấm trên bản cũ không tính cho bản mới: màn xác minh đọc bản 2 và mục chưa kết luận.
  const xem = await w.call("GET", `/api/dang-ky/phieu/${id}`, { as: XM });
  assert.equal(xem.status, 200, xem.text);
  assert.equal(xem.json.phienBan, 2);
  assert.equal((await suaThay(w, XM, id)).status, 409, "gửi lại với phiên bản cũ ⇒ 409 phiếu đã đổi");
});

test("bài 3b: trigger siết — chèn bản khai khi phiếu Chờ xác minh mà không có dòng lịch sử «văn phòng sửa thay» cùng lô ⇒ cơ sở dữ liệu từ chối", () => {
  const w = setup();
  const id = phieu(w);
  const chen = (by: string, at: string) => w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, policy_id, consented_at, created_at, created_by, updated_at)
      VALUES (?, ?, 2, 'Phạm', 'Lén', 'pol', ?, ?, ?, ?)`).run(`sub-len-${at}`, id, AT, at, by, at);
  assert.throws(() => chen(XM, "2026-11-11T00:00:00.000Z"), /dk_submission_sua_thay/, "không có dòng lịch sử");
  w.sqlite.prepare("INSERT INTO dk_event (id, registration_id, actor_kind, actor_ref, command, at, created_at, updated_at) VALUES ('ev1', ?, 'STAFF', 'khong-co-that', 'SUA_THAY', '2026-11-12T00:00:00.000Z', '2026-11-12T00:00:00.000Z', '2026-11-12T00:00:00.000Z')").run(id);
  assert.throws(() => chen("khong-co-that", "2026-11-12T00:00:00.000Z"), /dk_submission_sua_thay/, "người đứng tên không phải nhân viên");
  w.sqlite.prepare("INSERT INTO dk_event (id, registration_id, actor_kind, actor_ref, command, at, created_at, updated_at) VALUES ('ev2', ?, 'STAFF', ?, 'SUA_THAY', '2026-11-13T00:00:00.000Z', '2026-11-13T00:00:00.000Z', '2026-11-13T00:00:00.000Z')").run(id, XM);
  assert.throws(() => chen(XM, "2026-11-14T00:00:00.000Z"), /dk_submission_sua_thay/, "dòng lịch sử khác lúc — không cùng lô");
  chen(XM, "2026-11-13T00:00:00.000Z"); // cùng lô (cùng người, cùng lúc): qua
  assert.equal(n(w, "SELECT count(*) n FROM dk_submission WHERE registration_id = ?", id), 2);
});

test("ô số căn cước để trống = giữ số cũ (màn không bao giờ điền sẵn số đã che): bản mới giữ nguyên số của bản trước, không coi là đổi", async () => {
  const w = setup();
  const id = phieu(w);
  const r = await suaThay(w, XM, id, than({ giayTo: { typeCode: "CCCD", number: "", issuedDate: "2021-01-02", issuedPlace: "Cục thử mới", expiryDate: "2040-01-02" }, hoTen: "Phạm Thử Nghiệm" }));
  assert.equal(r.status, 200, r.text);
  const moi = w.q("SELECT document_number, number_key, issued_place FROM dk_submission WHERE registration_id = ? AND version = 2", id)[0];
  assert.deepEqual({ ...moi }, { document_number: "079 000 000 111", number_key: "079000000111", issued_place: "Cục thử mới" });
  const [nk] = w.q("SELECT detail FROM audit_log WHERE action = 'registration_edited_by_office'");
  assert.ok(nk.detail.includes("Nơi cấp") && !nk.detail.includes("Số căn cước"), nk.detail);
});

test("thân mang trường không sửa thay được (đồng ý chính sách, mã vào tổ chức, trường lạ) ⇒ 400; thêm phần tổ chức cho phiếu không có ⇒ 400; đổi loại giấy tờ mà để trống số ⇒ không giữ số cũ (400)", async () => {
  const w = setup();
  const id = phieu(w);
  for (const [ten, them] of [["chinhSachPhienBan", { chinhSachPhienBan: 1 }], ["maVaoToChuc", { maVaoToChuc: "ABC123" }], ["trường lạ", { soTaiKhoan: "1" }], ["phần tổ chức", { toChuc: { tenToChuc: "Công ty Thử" } }]] as const) {
    assert.equal((await suaThay(w, XM, id, than(them as Record<string, unknown>))).status, 400, ten);
  }
  const doiLoai = await suaThay(w, XM, id, than({ giayTo: { typeCode: "HO_CHIEU", number: "", issuedDate: "2021-01-02" } }));
  assert.equal(doiLoai.status, 400, doiLoai.text);
  assert.equal(n(w, "SELECT count(*) n FROM dk_submission WHERE registration_id = ?", id), 1);
});

