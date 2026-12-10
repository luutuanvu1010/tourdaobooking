// ADR-0259 Đ6 (câu 1 = a; kế hoạch Task 6): hai lô xoá đặt `staff.login_email` về rỗng NGAY trong lô của chúng — lô Thực hiện phiếu xoá dữ liệu cá nhân (ADR-0126; parties, câu của
// staff do gốc lắp ráp tiêm — parties không import staff) và lô Xoá tài khoản (ADR-0238 Phần 2; accounts). Khôi phục không trả lại email; tạm ngưng thì giữ email. Email đã gỡ thêm lại
// được ở tài khoản khác (qua hai route thật của Task 4). Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../tests/audit/harness.mjs";
import { hashPin } from "./modules/staff/password.ts";
import { PHAN_GIU_LAI } from "./shared/xoa-an-danh-hien-thi.ts";

const A = "0e596000-0000-4000-8000-000000000001"; // Đối tác có email đăng nhập (bị xoá / ngưng)
const B = "0e596000-0000-4000-8000-000000000002"; // Đối tác khác — thêm lại email sau khi gỡ
const SUP = "0e596000-0000-4000-8000-000000000007"; // Toàn quyền (xoá, khôi phục, thực hiện phiếu)
const PIN = "135790";
const EMAIL = "an.xoa@gmail.com";

type Thu = { to: string; text?: string };

async function setup() {
  const w = world();
  w.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 4).toString("base64");
  w.env.FEEDBACK_MAIL_FROM = "no-reply@tourdao.vn";
  const thu: Thu[] = [];
  w.env.EMAIL = { send: async (m: Thu) => { thu.push(m); } };
  seedStaff(w.sqlite, { id: A, phone: "0905960001", name: "An Xoá", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: B, phone: "0905960002", name: "Bình Thêm", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0905960007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(await hashPin(PIN));
  w.sqlite.prepare("UPDATE staff SET login_email = ? WHERE id = ?").run(EMAIL, A);
  return { w, thu };
}
type W = Awaited<ReturnType<typeof setup>>["w"];
const cot = (w: W, id: string): string | null => (w.q("SELECT login_email AS e FROM staff WHERE id = ?", id)[0] as { e: string | null }).e;

/** B thêm email qua hai route thật (gửi mã + xác nhận) — chứng minh email đã thật sự trống ở chỉ mục duy nhất. */
async function bThem(w: W, thu: Thu[]): Promise<void> {
  const g = await w.call("POST", "/api/account/email-dang-nhap/gui-ma", { as: B, body: { email: EMAIL, pin: PIN } });
  assert.equal(g.status, 200, g.text);
  const ma = /(\d{6})/.exec(thu.at(-1)!.text ?? "")![1]!;
  const x = await w.call("POST", "/api/account/email-dang-nhap/xac-nhan", { as: B, body: { email: EMAIL, code: ma } });
  assert.equal(x.status, 200, x.text);
  assert.equal(cot(w, B), EMAIL);
}

test("Xoá tài khoản: cột về rỗng trong lô; Khôi phục không trả lại email; email thêm lại được ở tài khoản khác", async () => {
  const { w, thu } = await setup();
  const r = await w.call("POST", `/api/staff/${A}/xoa`, { as: SUP, body: {} });
  assert.equal(r.status, 200, r.text);
  assert.equal(cot(w, A), null);
  const kp = await w.call("POST", `/api/staff/${A}/khoi-phuc`, { as: SUP, body: { lyDo: "Khôi phục thử" } });
  assert.equal(kp.status, 200, kp.text);
  assert.equal(cot(w, A), null, "khôi phục không trả lại email");
  await bThem(w, thu);
});

test("Tạm ngưng tài khoản: email đăng nhập được giữ (không ai khác thêm được)", async () => {
  const { w, thu } = await setup();
  const r = await w.call("PATCH", `/api/staff/${A}`, { as: SUP, body: { active: false } });
  assert.equal(r.status, 200, r.text);
  assert.equal(cot(w, A), EMAIL);
  const g = await w.call("POST", "/api/account/email-dang-nhap/gui-ma", { as: B, body: { email: EMAIL, pin: PIN } });
  assert.equal(g.status, 200, g.text);
  const x = await w.call("POST", "/api/account/email-dang-nhap/xac-nhan", { as: B, body: { email: EMAIL, code: /(\d{6})/.exec(thu.at(-1)!.text ?? "")![1]! } });
  assert.equal(x.status, 409, x.text);
});

test("Thực hiện phiếu xoá dữ liệu cá nhân: cột về rỗng trong lô; email thêm lại được ở tài khoản khác", async () => {
  const { w, thu } = await setup();
  const gui = await w.call("POST", "/api/parties/cua-toi/phieu-xoa", { as: A, body: { xacNhan: true } });
  assert.equal(gui.status, 201, gui.text);
  const pid = (w.q("SELECT id FROM pty_erasure_request WHERE party_id = ? AND status = 'CHO_XU_LY'", `pty-${A}`)[0] as { id: string }).id;
  const r = await w.call("POST", `/api/parties/phieu-xoa/${pid}/thuc-hien`, { as: SUP, body: { xacNhan: true } });
  assert.equal(r.status, 200, r.text);
  assert.equal(cot(w, A), null);
  const giu = (w.q("SELECT retained_codes AS g FROM pty_erasure_request WHERE id = ?", pid)[0] as { g: string }).g;
  assert.equal(/EMAIL_DANG_NHAP/.test(giu), false, "phần giữ lại không nói giữ email đăng nhập");
  assert.equal(PHAN_GIU_LAI.some((x) => /email đăng nhập|thư điện tử đăng nhập/i.test(x.nhan)), false, "danh sách phần giữ lại không ghi giữ email đăng nhập (đã gỡ)");
  await bThem(w, thu);
});
