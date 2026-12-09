// ADR-0250 Đ4 (Task 2 của kế hoạch bản 3): «đơn đối tác» đọc theo DẤU CHỤP của đơn (`orders.booker_partner_snapshot`, migration 0208) với đơn đã rời nháp; đơn nháp
// đọc vai hiện tại của bên đặt. Các nơi đọc: cờ `bookerLaDoiTac` của chi tiết đơn (câu BOOKER_LA_DOI_TAC — cũng là nguồn của mẫu biên nhận và diện đối tác của cổng vé
// `dienDoiTacCuaDon`), phiếu công nợ đại lý (DON_DAI_LY_NHIEU). Câu xác nhận ghi dấu; «Đổi khách» chụp lại dấu theo bên đặt mới.
// Khung thử thật (tests/audit/xac-nhan-khung.mjs). Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, ADM, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";

type W = ReturnType<typeof setup>;
const AT = "2026-09-01T00:00:00.000Z";
let n = 0;
function hoSo(w: W, kind: "PERSON" | "ORGANIZATION", ...vai: string[]): string {
  const p = `dd000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)").run(p, kind, `Bên Đặt ${n}`, AT, AT);
  for (const c of vai) ganVai(w, p, c);
  return p;
}
function ganVai(w: W, p: string, code: string): void {
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)").run(`r-${++n}`, p, code, AT, AT);
}
/** Nháp lập qua route KHÔNG bên đặt rồi gắn bên đặt bằng SQL: từ Task 3 (ADR-0250 Đ2) lô lưu đơn gắn «Khách lẻ» cho hồ sơ khách — bài này cần đơn của hồ sơ CHỈ mang CUSTOMER. */
async function lap(w: W, ben: string): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))] } });
  assert.equal(r.status, 201, r.text);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(ben, r.json.order.id);
  return r.json.order.id as string;
}
async function lapXacNhan(w: W, ben: string): Promise<string> {
  const id = await lap(w, ben);
  const c = await w.call("POST", `/api/orders/${id}/status`, { as: A, body: { status: "confirmed" } });
  assert.equal(c.status, 200, c.text);
  return id;
}
/**
 * ADR-0250 (Task 5): đơn của khách thường (hồ sơ CHỈ mang CUSTOMER) không còn xác nhận được qua route (409 ben_dat_khong_huong) — dấu 0 nay chỉ còn ở «đơn kiểu cũ»:
 * `xacNhanKhachLeCu` (xác nhận bằng SQL, dấu 0), trả lại bên đặt khách bằng SQL, rồi Kế toán «Chụp bù» qua route thật (bản chụp NONE như lúc xác nhận cũ).
 */
async function lapXacNhanCu(w: W, ben: string): Promise<string> {
  const id = await lap(w, ben);
  await w.xacNhanKhachLeCu(id);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(ben, id);
  const c = await w.call("POST", `/api/orders/${id}/chup-bu`, { as: ACC, body: {} });
  assert.ok(c.status === 200 || c.status === 201, c.text);
  return id;
}
const dau = (w: W, id: string) => w.q("SELECT booker_partner_snapshot AS d FROM orders WHERE id = ?", id)[0].d as number | null;
const laDoiTac = async (w: W, id: string, as = ADM): Promise<boolean> => {
  const r = await w.call("GET", `/api/orders/${id}`, { as });
  assert.equal(r.status, 200, r.text);
  return r.json.order.bookerLaDoiTac as boolean;
};
const mau = async (w: W, id: string): Promise<string> => {
  const r = await w.call("GET", `/api/orders/${id}/receipt`, { as: ADM });
  assert.equal(r.status, 200, r.text);
  return r.json.receipt.mau as string;
};
/** true = phiếu công nợ coi là đơn đại lý (không trả 409 khong_phai_don_dai_ly). */
const phieuDaiLy = async (w: W, id: string): Promise<boolean> => {
  const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC });
  return !(r.status === 409 && r.json.error?.code === "khong_phai_don_dai_ly");
};
async function bonNoi(w: W, id: string): Promise<[boolean, string, boolean]> {
  return [await laDoiTac(w, id), await mau(w, id), await phieuDaiLy(w, id)];
}

test("(a) xác nhận đơn của đại lý ghi dấu 1 (cùng lúc dấu «chỉ thu hộ tiền mặt»); đơn của khách thường ghi 0; ba nơi đọc trả theo dấu", async () => {
  const w = setup();
  const daiLy = hoSo(w, "ORGANIZATION", "TRAVEL_AGENCY");
  const khach = hoSo(w, "PERSON", "CUSTOMER");
  const a = await lapXacNhan(w, daiLy);
  const b = await lapXacNhanCu(w, khach); // ADR-0250: đơn khách thường dấu 0 = đơn kiểu cũ
  assert.equal(dau(w, a), 1);
  assert.equal(w.q("SELECT partner_cash_only AS p FROM orders WHERE id = ?", a)[0].p, 1);
  assert.equal(dau(w, b), 0);
  assert.deepEqual(await bonNoi(w, a), [true, "doi_tac", true]);
  assert.deepEqual(await bonNoi(w, b), [false, "noi_bo", false]);
});

test("(c) đơn đã xác nhận dấu 0 mà bên đặt nay được gắn «Khách lẻ» ⇒ ba nơi vẫn trả «không phải đơn đối tác»", async () => {
  const w = setup();
  const khach = hoSo(w, "PERSON", "CUSTOMER");
  const id = await lapXacNhanCu(w, khach); // ADR-0250: đơn khách thường dấu 0 = đơn kiểu cũ
  assert.equal(dau(w, id), 0);
  ganVai(w, khach, "LD_MUA_MOI");
  assert.deepEqual(await bonNoi(w, id), [false, "noi_bo", false]);
});

test("(d) đơn đã xác nhận dấu 1 mà bên đặt bị gỡ vai được hưởng, hoặc loại vai bị tắt khỏi danh sách được hưởng ⇒ ba nơi vẫn trả «đơn đối tác»", async () => {
  const w = setup();
  const daiLy = hoSo(w, "ORGANIZATION", "TRAVEL_AGENCY");
  const id = await lapXacNhan(w, daiLy);
  assert.equal(dau(w, id), 1);
  w.sqlite.prepare("UPDATE prc_beneficiary_role SET active = 0 WHERE role_type_code = 'TRAVEL_AGENCY'").run();
  assert.deepEqual(await bonNoi(w, id), [true, "doi_tac", true], "loại vai tắt khỏi danh sách được hưởng");
  w.sqlite.prepare("UPDATE prc_beneficiary_role SET active = 1 WHERE role_type_code = 'TRAVEL_AGENCY'").run();
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-06-01', updated_at = ? WHERE party_id = ?").run(AT, daiLy);
  assert.deepEqual(await bonNoi(w, id), [true, "doi_tac", true], "bên đặt bị đóng vai");
});

// ĐỔI CÓ CHỦ ĐÍCH (Task 3, ADR-0250 Đ2): «Đổi khách» sang hồ sơ khách nay gắn «Khách lẻ» (thành đối tác). ĐỔI KỲ VỌNG (Task 6, ADR-0250): lối bỏ gắn bên đặt
// (`bookerPartyId: null`) nay 400 — chiều 1 → 0 không còn lối nào của API; bài khoá: 0 → 1 chụp lại dấu, bỏ gắn bị từ chối và dấu giữ 1.
test("(e) «Đổi khách» của đơn đã xác nhận chụp lại dấu theo bên đặt mới (0 → 1); bỏ gắn bên đặt ⇒ 400, dấu giữ 1", async () => {
  const w = setup();
  const khach = hoSo(w, "PERSON", "CUSTOMER");
  const daiLy = hoSo(w, "ORGANIZATION", "TRAVEL_AGENCY");
  const id = await lapXacNhanCu(w, khach); // ADR-0250: đơn khách thường dấu 0 = đơn kiểu cũ
  assert.equal(dau(w, id), 0);
  const doi = async (ben: string | null) => {
    const cur = (await w.call("GET", `/api/orders/${id}`, { as: A })).json.order;
    return w.call("PUT", `/api/orders/${id}/booker`, { as: A, body: { customerName: cur.customerName, customerPhone: cur.customerPhone, bookerPartyId: ben, expectedUpdatedAt: cur.updatedAt } });
  };
  const r1 = await doi(daiLy);
  assert.equal(r1.status, 200, r1.text);
  assert.equal(dau(w, id), 1);
  assert.equal(await laDoiTac(w, id), true);
  const r2 = await doi(null);
  assert.equal(r2.status, 400, r2.text);
  assert.equal(dau(w, id), 1);
  assert.equal(await laDoiTac(w, id), true);
});

test("(f) đơn nháp: đọc vai hiện tại như trước — gắn «Khách lẻ» cho bên đặt của nháp thì nháp thành đơn đối tác; dấu vẫn NULL", async () => {
  const w = setup();
  const khach = hoSo(w, "PERSON", "CUSTOMER");
  const id = await lap(w, khach);
  assert.equal(await laDoiTac(w, id, A), false); // nháp chỉ người lập xem
  ganVai(w, khach, "LD_MUA_MOI");
  assert.equal(await laDoiTac(w, id, A), true);
  assert.equal(dau(w, id), null);
});

test("diện đối tác của cổng vé dùng CHUNG câu với chi tiết đơn (bookerLaDoiTacCuaDon)", () => {
  const nguon = readFileSync(new URL("./modules/orders/index.ts", import.meta.url), "utf8");
  const than = nguon.slice(nguon.indexOf("export async function dienDoiTacCuaDon"), nguon.indexOf("export async function dienDoiTacCuaDon") + 600);
  assert.match(than, /bookerLaDoiTacCuaDon\(db, orderId\)/);
});
