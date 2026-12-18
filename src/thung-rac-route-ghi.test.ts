// BÀI CHẠY THẬT của cổng ghi đơn đã xoá (ADR-0238 Đ1; ADR-0164 Đ4 «từ chối … mọi lệnh sửa nó»; Hiến chương 5.1 — đợt sửa cuối 02/12/2026, I-1 của người kiểm độc lập).
// Khung tests/audit/harness.mjs (cả ứng dụng, SQLite dựng từ migrations). Phần tĩnh (mọi route ghi đã xếp nhóm) ở luật CONG_DON_DA_XOA của src/route-write-guard.test.ts.
// Mỗi ca: đơn X ở Thùng rác (Toàn quyền xoá bằng route thật), đơn sinh đôi Y còn sống, cùng hình dạng.
//   - ghế TỪNG THẤY được đơn (đọc được Y — đối chứng) gọi lệnh trên X ⇒ 410 «Dữ liệu này đã bị xoá», thân chỉ có lời báo;
//   - ghế KHÔNG thấy / không được làm ⇒ mã trên X ĐÚNG BẰNG mã trên Y (403 / 404 / 409 của chính route — không dò được đơn nào đã xoá);
//   - sau MỌI lời gọi: không dòng nào của X đổi (mọi bảng có cột trỏ đơn + suất / mốc của chặng), không thân nào chứa tên khách, tên hành khách, mã đơn, id đơn.
// Tên khách, hành khách, SĐT ở đây là dữ liệu GIẢ (dấu «Zq7» để dò lộ).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ADM, B, H, INTERN, PARTNER, SUP, inDays, lap, leg, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CAU_DA_XOA } from "./shared/thung-rac.ts";

type W = ReturnType<typeof setup>;
interface Don { id: string; code: string; leg: string; pax: string; svc: string; updatedAt: string; departDate: string }
const DAU = "Zq7";
const pty = (id: string) => `pty-${id}`;
const one = (w: W, sql: string, ...a: unknown[]) => w.q(sql, ...a)[0] as Record<string, unknown>;

/** Đơn đã xác nhận do A lập: một dịch vụ ZB1 (không vé), một chặng đón, một hành khách; HDV H phụ trách, A là Bán hàng phụ trách, lời mời Bán hàng còn mở cho B. */
async function donDay(w: W): Promise<Don> {
  const ngay = inDays(3);
  const o = await lap(w, A, [svc("ZB1", ngay, [leg(ngay, "09:00")])], { customerName: `Khách ${DAU} Bí Mật`, passengers: [{ fullName: `${DAU} Hành Khách`, birthYear: 1990, paxCode: "adult" }] });
  const xn = await w.call("POST", `/api/orders/${o.id}/status`, { as: A, body: { status: "confirmed" } });
  assert.equal(xn.status, 200, xn.text);
  const hdv = await w.call("PUT", `/api/orders/${o.id}/handler`, { as: ADM, body: { staffId: H } });
  assert.equal(hdv.status, 200, hdv.text);
  // ADR-0276 Đ2: A xác nhận thẳng đơn mình lập, không mời ai ⇒ lô xác nhận đã ghi A là Bán hàng phụ trách (trước ADR-0276 bài phải nhờ Quản trị «Đổi» sang A).
  assert.equal(one(w, "SELECT party_id p FROM dsp_sales_owner WHERE order_id = ? AND valid_to_at IS NULL", o.id)?.p, pty(A));
  const luc = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO dsp_sales_invite (id, order_id, invitee_party_id, invited_by, recorded_at, priority_until_at, created_at, created_by, updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run(crypto.randomUUID(), o.id, pty(B), A, luc, new Date(Date.now() + 3600_000).toISOString(), luc, A, luc, A);
  const r = one(w, "SELECT o.order_code c, o.updated_at u, s.id s, s.depart_date d, l.id l, p.id p FROM orders o JOIN order_service s ON s.order_id = o.id JOIN ord_transfer_leg l ON l.order_id = o.id JOIN ord_passenger p ON p.order_id = o.id WHERE o.id = ?", o.id);
  return { id: o.id, code: String(r.c), leg: String(r.l), pax: String(r.p), svc: String(r.s), updatedAt: String(r.u), departDate: String(r.d) };
}

/** Mọi dòng của đơn: mọi bảng có cột trỏ đơn (order_id / *_order_id), suất xe và mốc giờ hẹn của chặng, đếm nhật ký. */
function chup(w: W, id: string): Record<string, unknown[]> {
  const bang = (w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name") as { name: string }[]).map((r) => r.name);
  const out: Record<string, unknown[]> = {};
  for (const b of bang) {
    for (const c of (w.q(`PRAGMA table_info(${b})`) as { name: string }[]).filter((x) => /(^|_)order_id$/.test(x.name))) {
      out[`${b}.${c.name}`] = w.q(`SELECT * FROM ${b} WHERE ${c.name} = ? ORDER BY rowid`, id);
    }
  }
  out["orders"] = w.q("SELECT * FROM orders WHERE id = ?", id);
  out["vc_trip_allocation"] = w.q("SELECT * FROM vc_trip_allocation WHERE leg_id IN (SELECT id FROM ord_transfer_leg WHERE order_id = ?) ORDER BY rowid", id);
  out["vc_leg_appt_ack"] = w.q("SELECT * FROM vc_leg_appt_ack WHERE leg_id IN (SELECT id FROM ord_transfer_leg WHERE order_id = ?) ORDER BY rowid", id);
  return out;
}
const DA_XOA = { error: { code: "da_xoa", message: CAU_DA_XOA } };
function khongLo(r: { text: string }, d: Don, tag: string): void {
  for (const dau of [DAU, d.code, d.id]) assert.ok(!r.text.includes(dau), `${tag}: thân trả về lộ «${dau === d.id ? "id đơn" : dau}» — ${r.text.slice(0, 200)}`);
}

interface Ca {
  ten: string;
  m: "POST" | "PUT";
  p: (d: Don) => string;
  body: (d: Don) => unknown;
  /** Ghế từng thấy được đơn và được làm lệnh này ⇒ 410 trên đơn đã xoá. */
  thay: string[];
  /** Ghế không thấy / không được làm ⇒ cùng mã với đơn còn sống. */
  khongThay: string[];
}
const CA: Ca[] = [
  { ten: "đặt gấp chặng (I-1 ca 1)", m: "POST", p: (d) => `/api/orders/${d.id}/legs/${d.leg}/short-notice`, body: () => ({ lyDo: "KHACH_DOAN_GOI_GAP" }), thay: [A, B, ADM, SUP], khongThay: [H, PARTNER, INTERN] },
  { ten: "bỏ trống Bán hàng phụ trách (I-1 ca 2)", m: "PUT", p: (d) => `/api/orders/${d.id}/ban-hang`, body: () => ({ staffId: null }), thay: [ADM, SUP], khongThay: [A, H, INTERN] },
  { ten: "từ chối lời mời Bán hàng (I-1 ca 3)", m: "POST", p: (d) => `/api/orders/${d.id}/ban-hang/tu-choi`, body: () => ({}), thay: [B], khongThay: [A, H, INTERN] },
  { ten: "huỷ hành khách", m: "POST", p: (d) => `/api/orders/${d.id}/passengers`, body: (d) => ({ expectedUpdatedAt: d.updatedAt, them: [], sua: [], huy: [d.pax] }), thay: [A, SUP], khongThay: [INTERN, PARTNER] },
  {
    ten: "sửa thông tin chuyến", m: "PUT", p: (d) => `/api/orders/${d.id}/trip`, thay: [A], khongThay: [INTERN, PARTNER],
    body: (d) => ({ expectedUpdatedAt: d.updatedAt, services: [{ id: d.svc, departDate: d.departDate, departTime: "", pickupTime: "07:30", pickupPlace: "Khách sạn Mới", checkinDate: "", checkinTime: "", checkinPlace: "", note: "" }] }),
  },
  { ten: "huỷ đơn", m: "POST", p: (d) => `/api/orders/${d.id}/status`, body: () => ({ status: "cancelled", lyDo: "KHACH_DOI_Y" }), thay: [A, SUP], khongThay: [INTERN, PARTNER] },
  { ten: "ghi lý do huỷ", m: "POST", p: (d) => `/api/orders/${d.id}/cancel-reason`, body: () => ({ lyDo: "KHACH_DOI_Y" }), thay: [ADM, SUP], khongThay: [A, INTERN, PARTNER] },
  { ten: "đổi Hướng dẫn viên", m: "PUT", p: (d) => `/api/orders/${d.id}/handler`, body: () => ({ staffId: H }), thay: [ADM], khongThay: [INTERN, PARTNER] },
  { ten: "Hướng dẫn viên Từ chối", m: "POST", p: (d) => `/api/orders/${d.id}/handler-refuse`, body: () => ({ lyDo: "BAN_LICH" }), thay: [H], khongThay: [B, INTERN] },
  { ten: "ghi nhận khoản thu", m: "POST", p: (d) => `/api/orders/${d.id}/payments`, body: () => ({ soTien: 100_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }), thay: [A], khongThay: [INTERN, PARTNER] },
  { ten: "khách đã trả đủ (Đã giao)", m: "POST", p: (d) => `/api/orders/${d.id}/delivered`, body: () => ({}), thay: [H, ADM], khongThay: [B, INTERN] },
  { ten: "văn phòng sửa số khách", m: "POST", p: (d) => `/api/orders/${d.id}/money-edit`, body: (d) => ({ lyDo: "THEM_NGUOI", services: [{ id: d.svc, pax: { adult: 3, child: 0, senior: 0, infant: 0 } }] }), thay: [ADM], khongThay: [B, INTERN] },
  { ten: "cấp vé", m: "POST", p: () => "/api/ve/cap", body: (d) => ({ orderId: d.id }), thay: [A], khongThay: [INTERN, PARTNER] },
  { ten: "tạo đường dẫn vé cho khách", m: "POST", p: () => "/api/ve/duong-dan", body: (d) => ({ orderId: d.id }), thay: [A], khongThay: [INTERN, PARTNER] },
  { ten: "đã gọi báo khách (chặng)", m: "POST", p: (d) => `/api/van-chuyen/chang/${d.leg}/da-goi-bao`, body: () => ({ requestId: crypto.randomUUID() }), thay: [ADM], khongThay: [INTERN, H] },
];

test("route ghi gắn đơn trên đơn ĐÃ XÁC NHẬN ở Thùng rác: ghế từng thấy ⇒ 410 (kể cả Toàn quyền); ghế không thấy ⇒ đúng mã của đơn còn sống; không dòng nào đổi, thân không lộ", async () => {
  const w = setup();
  const x = await donDay(w);
  const y = await donDay(w);
  const xoa = await w.call("POST", `/api/orders/${x.id}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn, đơn thật đã lập lại" } });
  assert.equal(xoa.status, 200, xoa.text);
  const truoc = chup(w, x.id);
  assert.ok(Object.values(truoc).reduce((s, v) => s + v.length, 0) >= 10, "chống bài rỗng: đơn X phải có đủ dòng con");
  const loi: string[] = [];
  for (const ca of CA) {
    for (const ghe of ca.thay) {
      const doi = await w.call("GET", `/api/orders/${y.id}`, { as: ghe });
      assert.equal(doi.status, 200, `${ca.ten} — đối chứng: ghế ${ghe} phải đọc được đơn còn sống`);
      const r = await w.call(ca.m, ca.p(x), { as: ghe, body: ca.body(x) });
      if (r.status !== 410 || JSON.stringify(r.json) !== JSON.stringify(DA_XOA)) loi.push(`${ca.ten} · ghế ${ghe}: ${r.status} ${r.text.slice(0, 160)}`);
      khongLo(r, x, `${ca.ten} · ${ghe}`);
      assert.deepEqual(chup(w, x.id), truoc, `${ca.ten} · ghế ${ghe}: dòng của đơn đã xoá bị đổi`);
    }
    for (const ghe of ca.khongThay) {
      const rx = await w.call(ca.m, ca.p(x), { as: ghe, body: ca.body(x) });
      const ry = await w.call(ca.m, ca.p(y), { as: ghe, body: ca.body(y) });
      if (rx.status !== ry.status || rx.json?.error?.code !== ry.json?.error?.code || ![403, 404, 409].includes(rx.status)) {
        loi.push(`${ca.ten} · ghế không thấy ${ghe}: đơn đã xoá ${rx.status} ${rx.json?.error?.code} ≠ đơn còn sống ${ry.status} ${ry.json?.error?.code}`);
      }
      khongLo(rx, x, `${ca.ten} · ${ghe}`);
      assert.deepEqual(chup(w, x.id), truoc, `${ca.ten} · ghế ${ghe}: dòng của đơn đã xoá bị đổi`);
    }
  }
  assert.deepEqual(loi, []);
});

test("đơn NHÁP ở Thùng rác (dòng Thùng rác chèn thẳng — I-1 ca nháp): người lập lưu nháp / xác nhận / đặt gấp ⇒ 410, không dòng nào đổi; người khác ⇒ 404 như mọi nháp của người khác", async () => {
  const w = setup();
  const ngay = inDays(3);
  const o = await lap(w, A, [svc("ZB1", ngay, [leg(ngay, "09:00")])], { customerName: `Khách ${DAU} Nháp` });
  const r0 = one(w, "SELECT o.order_code c, o.updated_at u, l.id l FROM orders o JOIN ord_transfer_leg l ON l.order_id = o.id WHERE o.id = ?", o.id);
  const d: Don = { id: o.id, code: String(r0.c), leg: String(r0.l), pax: "", svc: "", updatedAt: String(r0.u), departDate: ngay };
  const at = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 'Nháp thừa', ?, ?, ?, ?)")
    .run(crypto.randomUUID(), o.id, at, A, at, A, at, A);
  const truoc = chup(w, o.id);
  const goi = [
    { m: "POST" as const, p: `/api/orders/${o.id}/legs/${d.leg}/short-notice`, body: { lyDo: "KHACH_DOAN_GOI_GAP" } },
    { m: "POST" as const, p: `/api/orders/${o.id}/status`, body: { status: "confirmed" } },
    { m: "PUT" as const, p: `/api/orders/${o.id}`, body: { customerName: `Khách ${DAU} Đổi`, customerPhone: "0912345678", services: [svc("ZB1", inDays(4))], expectedUpdatedAt: d.updatedAt } },
  ];
  for (const g of goi) {
    const r = await w.call(g.m, g.p, { as: A, body: g.body });
    assert.equal(r.status, 410, `${g.m} ${g.p}: ${r.text}`);
    assert.deepEqual(r.json, DA_XOA);
    khongLo(r, d, g.p);
    const k = await w.call(g.m, g.p, { as: B, body: g.body });
    assert.equal(k.status, 404, `${g.m} ${g.p} — người khác: ${k.text}`);
    khongLo(k, d, g.p);
    assert.deepEqual(chup(w, o.id), truoc, `${g.m} ${g.p}: dòng của nháp đã xoá bị đổi`);
  }
});

test("lệnh miễn vẫn chạy trên đơn ở Thùng rác: Khôi phục (Toàn quyền) — đơn trở lại y nguyên, lệnh ghi thường chạy lại được", async () => {
  const w = setup();
  const x = await donDay(w);
  assert.equal((await w.call("POST", `/api/orders/${x.id}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn, đơn thật đã lập lại" } })).status, 200);
  const truoc = chup(w, x.id);
  const hong = await w.call("PUT", `/api/orders/${x.id}/ban-hang`, { as: ADM, body: { staffId: null } });
  assert.equal(hong.status, 410, hong.text);
  const kp = await w.call("POST", `/api/orders/${x.id}/khoi-phuc`, { as: SUP, body: { lyDo: "Xoá nhầm, lấy lại" } });
  assert.equal(kp.status, 200, kp.text);
  const sau = chup(w, x.id);
  // ADR-0238 tiêu chí 7: mọi dòng giống hệt lúc xoá — chỉ dòng Thùng rác (đã khôi phục) và nhật ký khôi phục là mới.
  for (const k of Object.keys(truoc).filter((k) => k !== "ord_order_trash.order_id" && k !== "audit_log.order_id")) assert.deepEqual(sau[k], truoc[k], `${k}: khôi phục phải y nguyên`);
  const lai = await w.call("PUT", `/api/orders/${x.id}/ban-hang`, { as: ADM, body: { staffId: null } });
  assert.equal(lai.status, 200, lai.text);
});

// ---- Gộp hồ sơ (lệnh miễn có tên — ADR-0068; trigger orders_trash_frozen_* miễn theo cột) và A4 của đợt sửa cuối: câu chặn / câu lỗi của gộp không nêu mã đơn đã xoá ------------------
// ADR-0238 Đ1: chỉ Sổ công nợ (và trang Thùng rác của Toàn quyền) thấy mã đơn đã xoá ⇒ ở màn gộp hồ sơ (Quản trị) mã đơn đã xoá thay bằng «Đơn đã xoá», việc chặn gộp giữ nguyên.
const TEN_GOP = "Nguyễn Gộp Thử";
/** Chủ chọn 3/12 («theo khuyến nghị cả ba câu»): danh sách có «Đơn đã xoá» thì câu chặn gộp chỉ thêm cách gỡ. */
const CAU_KHOI_PHUC_TRUOC = " Đơn đã xoá thì nhờ Quản trị hệ thống «Khôi phục» trước.";
async function haiHoSo(w: W): Promise<{ phu: string; chinh: string }> {
  const tao = async (so: string | null) => {
    const r = await w.call("POST", "/api/parties", { as: ADM, body: { kind: "PERSON", fullName: TEN_GOP, contacts: so ? [{ kind: "PHONE", value: so }] : [] } });
    assert.equal(r.status, 201, r.text);
    return r.json.party.id as string;
  };
  return { phu: await tao("0912000777"), chinh: await tao(null) };
}
/** Đặt bên đặt (và tuỳ chọn làm lệch số tiền — dữ liệu CŨ có trên bản thật) TRƯỚC khi xoá: gỡ tạm mọi trigger của `orders` chỉ trong CSDL thử, rồi dựng lại nguyên văn. */
function datBenDat(w: W, orderId: string, party: string, lech: "tong" | "coc-cu" | null): void {
  const trg = w.q("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'") as { name: string; sql: string }[];
  for (const t of trg) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(party, orderId);
  if (lech === "tong") w.sqlite.prepare("UPDATE orders SET total = total + 1 WHERE id = ?").run(orderId); // lệch total ≠ subtotal − discount (kế hoạch gộp đọc được)
  if (lech === "coc-cu") w.sqlite.prepare("UPDATE orders SET remaining_amount = 5 WHERE id = ?").run(orderId); // lệch ở cột cọc cũ (kế hoạch không đọc — trigger huỷ lô)
  for (const t of trg) w.sqlite.exec(t.sql);
}
const xoaDon = async (w: W, id: string) => assert.equal((await w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn, đơn thật đã lập lại" } })).status, 200);

test("A4: xem trước gộp hồ sơ — đơn ĐÃ XOÁ lệch số tiền vẫn chặn gộp nhưng câu chặn ghi «Đơn đã xoá», không mã đơn; đơn còn sống lệch tiền vẫn nêu mã", async () => {
  const w = setup();
  const { phu, chinh } = await haiHoSo(w);
  const x = await donDay(w);
  const y = await donDay(w);
  datBenDat(w, x.id, phu, "tong");
  datBenDat(w, y.id, phu, "tong");
  await xoaDon(w, x.id);
  const r = await w.call("POST", `/api/parties/${phu}/merge/preview`, { as: ADM, body: { intoPartyId: chinh } });
  assert.equal(r.status, 200, r.text);
  const chan = (r.json.chan as { code: string; message: string }[]).find((c) => c.code === "merge_order_invalid");
  assert.ok(chan, `vẫn chặn gộp: ${r.text}`);
  assert.ok(!r.text.includes(x.code) && !r.text.includes(x.id), `lộ mã đơn đã xoá: ${chan!.message}`);
  assert.match(chan!.message, /Đơn đã xoá/);
  assert.match(chan!.message, new RegExp(y.code), "đơn còn sống vẫn nêu mã");
  assert.ok(chan!.message.endsWith(` — sửa đơn trước khi gộp.${CAU_KHOI_PHUC_TRUOC}`), chan!.message);
});

test("A4 (m3): chỉ có đơn CÒN SỐNG lệch số tiền — câu chặn gộp giữ nguyên, không nhắc «Khôi phục»", async () => {
  const w = setup();
  const { phu, chinh } = await haiHoSo(w);
  const y = await donDay(w);
  datBenDat(w, y.id, phu, "tong");
  const r = await w.call("POST", `/api/parties/${phu}/merge/preview`, { as: ADM, body: { intoPartyId: chinh } });
  assert.equal(r.status, 200, r.text);
  const chan = (r.json.chan as { code: string; message: string }[]).find((c) => c.code === "merge_order_invalid");
  assert.equal(chan?.message, `Có đơn của hồ sơ phụ đang lệch số tiền: ${y.code} — sửa đơn trước khi gộp.`);
});

test("A4: lô gộp đổ vì đơn ĐÃ XOÁ lệch ở cột cọc cũ (merge_order_invalid của câu lỗi lô) — câu lỗi không nêu mã đơn đã xoá; hồ sơ, đơn không đổi", async () => {
  const w = setup();
  const { phu, chinh } = await haiHoSo(w);
  const x = await donDay(w);
  datBenDat(w, x.id, phu, "coc-cu");
  await xoaDon(w, x.id);
  const truoc = chup(w, x.id);
  const r = await w.call("POST", `/api/parties/${phu}/merge`, { as: ADM, body: { intoPartyId: chinh, xacNhan: TEN_GOP } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "merge_order_invalid");
  assert.ok(!r.text.includes(x.code) && !r.text.includes(x.id), `lộ mã đơn đã xoá: ${r.text}`);
  assert.ok((r.json.error.message as string).endsWith(`Sửa đơn đó trước khi gộp.${CAU_KHOI_PHUC_TRUOC}`), r.json.error.message);
  assert.deepEqual(chup(w, x.id), truoc);
});

test("gộp hồ sơ (lệnh miễn) qua route thật: hồ sơ phụ là bên đặt của đơn ĐÃ XOÁ có dịch vụ, chặng, hành khách, phụ trách — gộp chạy, đơn đổi bên đặt, mọi dòng con y nguyên", async () => {
  const w = setup();
  const { phu, chinh } = await haiHoSo(w);
  const x = await donDay(w);
  datBenDat(w, x.id, phu, null);
  await xoaDon(w, x.id);
  const truoc = chup(w, x.id);
  const r = await w.call("POST", `/api/parties/${phu}/merge`, { as: ADM, body: { intoPartyId: chinh, xacNhan: TEN_GOP } });
  assert.equal(r.status, 200, r.text);
  const sau = chup(w, x.id);
  assert.equal((sau.orders[0] as { booker_party_id: string }).booker_party_id, chinh, "đơn đã xoá trỏ sang hồ sơ còn lại");
  for (const k of Object.keys(truoc).filter((k) => k !== "orders" && k !== "audit_log.order_id")) assert.deepEqual(sau[k], truoc[k], `${k}: gộp hồ sơ không chạm dòng con`);
  const { booker_party_id: _b1, updated_at: _u1, ...donTruoc } = truoc.orders[0] as Record<string, unknown>;
  const { booker_party_id: _b2, updated_at: _u2, ...donSau } = sau.orders[0] as Record<string, unknown>;
  assert.deepEqual(donSau, donTruoc, "gộp chỉ đổi bên đặt và giờ sửa của đơn đã xoá");
});

test("A4: xem trước / lệnh gộp hồ sơ — đơn Trả sau ĐÃ XOÁ còn nợ vẫn chặn gộp (chủ C2: nợ vẫn tính) nhưng câu chặn ghi «Đơn đã xoá», không mã đơn", async () => {
  const w = setup();
  const B2 = await w.call("POST", "/api/staff", { as: SUP, body: { fullName: "Hồ Sơ Chính", phone: "0900000066", roles: ["SALES_STAFF"], taoHoSoMoi: true } });
  assert.equal(B2.status, 201, B2.text);
  const chinh = B2.json.staff.partyId as string;
  const P = await w.call("POST", "/api/parties", { as: ADM, body: { kind: "PERSON", fullName: TEN_GOP, contacts: [{ kind: "PHONE", value: "0912000222" }] } });
  assert.equal(P.status, 201, P.text);
  const phu = P.json.party.id as string;
  const AT0 = "2026-01-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-gop', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(phu, AT0, AT0);
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: phu, hanMuc: 1_000_000, gioTra: 168, gioAnHan: 0, lyDo: "thử" } })).status, 201);
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: `Khách ${DAU}`, customerPhone: "0912345678", bookerPartyId: phu, paymentTerm: "CREDIT", services: [svc("ZB1", inDays(3))] } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  const code = String(one(w, "SELECT order_code c FROM orders WHERE id = ?", id).c);
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-06-01' WHERE id = 'r-gop'").run(); // khuôn src/tra-sau-duong-ghi.test.ts: chỉ còn lý do «còn nợ Trả sau»
  await xoaDon(w, id);
  const xem = await w.call("POST", `/api/parties/${phu}/merge/preview`, { as: ADM, body: { intoPartyId: chinh } });
  assert.equal(xem.status, 200, xem.text);
  const chan = (xem.json.chan as { code: string; message: string }[]).find((c) => c.code === "merge_credit_debt");
  assert.ok(chan, `vẫn chặn gộp vì nợ Trả sau: ${xem.text}`);
  assert.ok(!xem.text.includes(code) && !xem.text.includes(id), `lộ mã đơn đã xoá: ${chan!.message}`);
  assert.ok(chan!.message.endsWith(`: Đơn đã xoá — chờ thanh toán xong rồi gộp.${CAU_KHOI_PHUC_TRUOC}`), chan!.message);
  const gop = await w.call("POST", `/api/parties/${phu}/merge`, { as: ADM, body: { intoPartyId: chinh, xacNhan: TEN_GOP } });
  assert.equal(gop.status, 409, gop.text);
  assert.ok(!gop.text.includes(code), `lộ mã đơn đã xoá: ${gop.text}`);
});
