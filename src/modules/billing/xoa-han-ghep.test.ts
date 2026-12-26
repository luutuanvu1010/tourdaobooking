// «XOÁ HẲN» ĐƠN (ADR-0288) ở các chỗ đơn dính với thứ khác, qua route thật: chuyến xe chở khách hai đơn, vé khách đã mở, một lần chuyển khoản trả hai đơn, cọc chuyển sang đơn khác, tháng đã
// khoá, tệp ảnh ở kho, số dòng đổi giữa lúc đếm và lúc ghi. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import * as DP from "../../../tests/audit/dieu-phoi-khung.mjs";
import { A, ACC, H, SUP, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { doNhatKyHang } from "../../../tests/audit/nhat-ky-hang.mjs";
import { gieoBanChup } from "../../../tests/audit/gieo-ban-chup.mjs";
import { CHECKS, demViPham } from "../../../scripts/audit-checks.mjs";
import { hashPin } from "../staff/password.ts";

const PIN = "246810";
const BAM = await hashPin(PIN);
const AT = "2026-09-01T00:00:00.000Z";
const xoaHan = (w: any, ids: string[]) => w.call("POST", "/api/orders/xoa-han", { as: SUP, body: { ids, lyDo: "Dọn đơn thử", pin: PIN, xacNhanChungTu: true } });
/** Đưa thẳng vào «Dữ liệu đã xoá» (lệnh Xoá và điều kiện của nó có bài riêng). */
const vaoDaXoa = (w: any, id: string) => w.sqlite.prepare("INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 'Thử', ?, ?, ?, ?)").run(crypto.randomUUID(), id, AT, SUP, AT, SUP, AT, SUP);
const n = (w: any, sql: string, ...a: unknown[]) => Number(w.q(sql, ...a)[0].n);
const ok = (r: any, ma = 200) => { assert.equal(r.status, ma, r.text); return r.json; };
function don(w: any, tong = 5_000_000): string {
  const id = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at) VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000099', ?, ?, ?, ?, ?)`)
    .run(id, `TD-20260901-${String(n(w, "SELECT count(*) AS n FROM orders") + 1).padStart(4, "0")}`, A, tong, tong, tong, AT, AT);
  w.sqlite.prepare("INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Vé', 'perPax', 1, ?)").run(`${id}-s`, id, inDays(0));
  w.sqlite.prepare("INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 1, ?, ?)").run(`${id}-i`, id, `${id}-s`, tong, tong);
  w.sqlite.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?").run(AT, AT, id);
  gieoBanChup(w.sqlite, id);
  w.sqlite.prepare("INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, updated_at) VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, ?)").run(crypto.randomUUID(), id, `pty-${H}`, AT, AT, AT);
  return id;
}
function the() { const w = setup(); w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(BAM); return w; }
const thuCk = async (w: any, id: string, soTien: number, ma: string, thuc: number, them = {}) => {
  ok(await w.call("POST", `/api/orders/${id}/payments`, { as: H, body: { soTien, hinhThuc: "BANK_TRANSFER", nguoiThu: "cong_ty" } }), 201);
  const r = w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? ORDER BY rowid DESC LIMIT 1", id)[0].id;
  return w.call("POST", `/api/ledger/company-receipts/${r}/confirm`, { as: ACC, body: { maGiaoDich: ma, soThucChuyen: thuc, ...them } });
};
const boQuaTrung = { ma: "ma_giao_dich_khac_don", lyDo: "Một lần chuyển trả hai đơn" };

test("«Làm rõ» mục 1, 2: chuyển 5.000.000 trả X 2.000.000 và Y 3.000.000 — xoá hẳn X thì Y nguyên, đơn thứ ba không lấy được 2.000.000 kia, Y sửa lại khoản của mình được", async () => {
  const w = the();
  const [x, y, z] = [don(w), don(w), don(w)];
  ok(await thuCk(w, x, 2_000_000, "FT0001", 5_000_000));
  ok(await thuCk(w, y, 3_000_000, "FT0001", 5_000_000, { boQuaTrung }));
  vaoDaXoa(w, x);
  assert.equal(ok(await xoaHan(w, [x])).daXoa.length, 1);
  assert.deepEqual(w.q("SELECT txn_code, transferred_amount, purged_amount FROM bil_purged_bank_txn").map((r: any) => ({ ...r })), [{ txn_code: "FT0001", transferred_amount: 5_000_000, purged_amount: 2_000_000 }]);
  assert.equal(n(w, "SELECT sum(amount) AS n FROM bil_payment_receipt WHERE order_id = ?", y), 3_000_000);
  assert.ok(!JSON.stringify(w.q("SELECT * FROM ord_purge_log")).includes("FT0001"), "sổ xoá không mang mã giao dịch");
  const lay = await thuCk(w, z, 1_000_000, "FT0001", 5_000_000, { boQuaTrung });
  assert.equal(lay.status, 409, lay.text);
  assert.equal(lay.json.error.code, "bank_txn_over");
  // Y huỷ khoản cũ rồi ghi lại đúng 3.000.000 với chính mã đó.
  const cu = w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ?", y)[0].id;
  w.sqlite.prepare("INSERT INTO bil_payment_receipt SELECT * FROM (SELECT 'dao-1' AS id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date, id AS reverses_id, 'Ghi sai', created_at, created_by, updated_at, updated_by, NULL, NULL, NULL, NULL FROM bil_payment_receipt WHERE id = ?)").run(cu);
  ok(await thuCk(w, y, 3_000_000, "FT0001", 5_000_000, { boQuaTrung }));
});

test("Đ5: cọc chuyển từ đơn này sang đơn kia — chọn một đơn thì từ chối và nêu mã đơn kia; chọn cả hai thì xoá được trong một lô", async () => {
  const w = the();
  const [x, y, z] = [don(w), don(w), don(w)];
  w.sqlite.exec("DROP TRIGGER IF EXISTS bil_deposit_approval_state");
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_deposit_approval' AND sql LIKE '%BEFORE INSERT%'") as { name: string }[]) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("INSERT INTO bil_deposit_approval (id, order_id, kind_code, amount, target_order_id, reason, approved_date, created_at, updated_at) VALUES ('cd', ?, 'TRANSFER', 100000, ?, 'Chuyển cọc', '2026-09-01', ?, ?)").run(x, y, AT, AT);
  for (const id of [x, y, z]) vaoDaXoa(w, id);
  const mot = ok(await xoaHan(w, [x, z]));
  assert.deepEqual(mot.daXoa.map((d: any) => d.id), [z], "đơn không dính vẫn xoá");
  assert.ok(mot.boQua[0].lyDo.includes(w.q("SELECT order_code FROM orders WHERE id = ?", y)[0].order_code), mot.boQua[0].lyDo);
  assert.equal(n(w, "SELECT count(*) AS n FROM order_service WHERE order_id = ?", x), 1, "đơn bị từ chối còn nguyên");
  assert.equal(ok(await xoaHan(w, [y, x])).daXoa.length, 2);
  assert.equal(n(w, "SELECT count(*) AS n FROM bil_deposit_approval"), 0);
});

test("Hiến chương 5.14: đơn có tiền ở tháng đã khoá — vẫn xoá hẳn được, sổ xoá nêu đúng tháng", async () => {
  const w = the();
  const x = don(w);
  ok(await thuCk(w, x, 1_000_000, "FT0002", 1_000_000));
  const thang = String(w.q("SELECT substr(occurred_date, 1, 7) AS t FROM bil_payment_receipt")[0].t);
  w.sqlite.prepare("INSERT INTO ky_period_close (period, closed_at, closed_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(thang, AT, SUP, AT, AT);
  vaoDaXoa(w, x);
  assert.deepEqual(ok(await w.call("POST", "/api/orders/xoa-han/xem-truoc", { as: SUP, body: { ids: [x] } })).don[0].thangDaKhoa, [thang]);
  assert.equal(ok(await xoaHan(w, [x])).daXoa.length, 1);
  assert.deepEqual(JSON.parse(w.q("SELECT closed_periods FROM ord_purge_log")[0].closed_periods), [thang]);
});

test("Đ3 mục 5: tệp ảnh của đơn gỡ khỏi kho sau lô; kho lỗi thì dòng ở lại hàng chờ và lần xoá hẳn sau gỡ tiếp; ảnh của đơn khác còn nguyên", async () => {
  const w = the();
  const [x, y] = [don(w), don(w)];
  const cot = "id, order_id, order_service_id, task_kind, thumb_key, view_key, thumb_size, view_size, content_hash, retain_until, stored_at, created_at, updated_at";
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'abg_photo' AND sql LIKE '%BEFORE INSERT%'") as { name: string }[]) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.exec("PRAGMA ignore_check_constraints = ON");
  for (const [id, k] of [[x, "x"], [y, "y"]]) w.sqlite.prepare(`INSERT INTO abg_photo (${cot}) VALUES (?, ?, ?, 'KHAC', ?, ?, 1, 1, 'h', '2030-01-01', ?, ?, ?)`).run(`anh-${k}`, id, `${id}-s`, `nho/anh-cua-${k}`, `xem/anh-cua-${k}`, AT, AT, AT);
  w.sqlite.exec("PRAGMA ignore_check_constraints = OFF");
  ok(await thuCk(w, x, 1_000_000, "FT0009", 1_000_000));
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_receipt_proof' AND sql LIKE '%BEFORE INSERT%'") as { name: string }[]) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("INSERT INTO bil_receipt_proof (id, receipt_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by) VALUES ('bl', (SELECT id FROM bil_payment_receipt WHERE order_id = ?), ?, 'jpg', 1, ?, ?, ?, ?, ?, ?)").run(x, `bln/${"a".repeat(32)}`, "b".repeat(64), AT, AT, A, AT, A);
  const daGo: string[] = [];
  let hong = true;
  w.env.BIEN_LAI = { delete: async (k: string) => { daGo.push(k); } };
  w.env.ANH_BAN_GIAO = { delete: async (k: string | string[]) => { if (hong) throw new Error("kho"); daGo.push(...[k].flat()); } };
  vaoDaXoa(w, x);
  assert.equal(ok(await xoaHan(w, [x])).daXoa.length, 1, "kho lỗi không làm hỏng lệnh");
  assert.equal(n(w, "SELECT count(*) AS n FROM abg_purge_file WHERE r2_deleted_at IS NULL"), 2);
  hong = false;
  const z = don(w); vaoDaXoa(w, z);
  ok(await xoaHan(w, [z]));
  assert.deepEqual([...new Set(daGo)].sort(), [`bln/${"a".repeat(32)}`, "nho/anh-cua-x", "xem/anh-cua-x"]);
  assert.deepEqual(doNhatKyHang(w.sqlite, ["abg_purge_file.storage_key", "bil_purge_file.storage_key"]), { lo: [], rong: [] });
  assert.equal(n(w, "SELECT count(*) AS n FROM abg_purge_file WHERE r2_deleted_at IS NULL"), 0);
  assert.equal(n(w, "SELECT count(*) AS n FROM abg_photo WHERE order_id = ?", y), 1);
});

test("tiêu chí 8 + Đ3 mục 3: chuyến chở khách hai đơn — xoá hẳn một đơn, suất, bản chốt, chi phí, điểm dừng của đơn kia không đổi; địa chỉ chỉ của đơn bị xoá thì ghi đè", async () => {
  const dongHo = DP.batDongHo();
  try {
    const w = DP.setup();
    w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(BAM);
    const s = await DP.chuyenSan(w, { xe: DP.xe(w, 15), noiDon: "Khách sạn Riêng X" });
    const kia = await DP.don(w, { noiDon: "Khách sạn Riêng Y" });
    await DP.xepHet(w, { chuyen: { id: s.id } }, kia, 2);
    const chup = () => JSON.stringify([
      w.q("SELECT * FROM vc_trip_allocation WHERE leg_id = ? ORDER BY id", kia.legId), w.q("SELECT * FROM vc_trip_stop WHERE place_text = 'Khách sạn Riêng Y'"), w.q("SELECT * FROM vc_trip WHERE id = ?", s.id),
      w.q("SELECT id, kind, trip_id, stop_id, occurred_at FROM vc_trip_event ORDER BY id"), w.q("SELECT * FROM order_service WHERE order_id = ?", kia.id),
    ]);
    const truoc = chup();
    const x = s.don.id;
    assert.ok(n(w, "SELECT count(*) AS n FROM vc_trip_allocation WHERE leg_id = ?", s.don.legId) >= 2, "đơn X có suất");
    vaoDaXoa(w, x);
    const r = ok(await xoaHan(w, [x]));
    assert.equal(r.daXoa.length, 1, JSON.stringify(r));
    assert.equal(n(w, "SELECT count(*) AS n FROM vc_trip_allocation WHERE leg_id = ?", s.don.legId), 0);
    assert.equal(chup(), truoc, "phần của đơn kia và của chuyến không đổi");
    assert.equal(n(w, "SELECT count(*) AS n FROM vc_trip_stop WHERE place_text = 'Khách sạn Riêng X'"), 0);
    assert.equal(n(w, "SELECT count(*) AS n FROM vc_trip_stop WHERE place_text = 'Đã xoá hẳn'"), 1);
    assert.deepEqual(w.q("PRAGMA foreign_key_check"), []);
    assert.equal((await DP.chiTiet(w, s.id)).chuyen.id, s.id, "chuyến vẫn mở được");
    const loi = CHECKS.filter((c: any) => c.level === "fail" && /^R-(VC|ORD-X|ORD-H)/.test(c.code)).filter((c: any) => demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all()) > 0).map((c: any) => c.code);
    assert.deepEqual(loi, []);
  } finally { (dongHo as any)?.restore?.(); }
});

test("Đ6: số dòng của đơn đổi giữa lúc đếm và lúc ghi ⇒ cả lô lui, đơn còn nguyên, lần sau xoá được", async () => {
  const w = the();
  const x = don(w);
  vaoDaXoa(w, x);
  const goc = w.env.DB.batch.bind(w.env.DB);
  let chen = true;
  w.env.DB.batch = async (cau: unknown[]) => {
    if (chen && cau.length > 40) { chen = false; w.sqlite.prepare("INSERT INTO bil_accounting_entry (id, order_id, entered, invoice_number, reason, created_at, updated_at) VALUES ('ke', ?, 1, 'HD1', NULL, ?, ?)").run(x, AT, AT); }
    return goc(cau as never);
  };
  const mot = ok(await xoaHan(w, [x]));
  assert.deepEqual([mot.daXoa.length, mot.boQua.length], [0, 1], JSON.stringify(mot));
  assert.match(mot.boQua[0].lyDo, /vừa thay đổi/);
  assert.equal(n(w, "SELECT count(*) AS n FROM order_service WHERE order_id = ?", x), 1);
  assert.equal(n(w, "SELECT count(*) AS n FROM ord_purge_ticket"), 0);
  assert.deepEqual(ok(await w.call("POST", "/api/orders/xoa-han/xem-truoc", { as: SUP, body: { ids: [x] } })).don[0].soHoaDon, ["HD1"]);
  assert.equal(ok(await xoaHan(w, [x])).daXoa.length, 1);
});

test("Đ3 mục 4: vé khách đã mở — mất phân bổ, lần giao, lượt quét, đường dẫn; vé ở lại «đã huỷ» và mang dấu đã mở nên không nhập lại được; vé của đơn khác không đổi", async () => {
  const w = the();
  const [x, y] = [don(w), don(w)];
  for (const b of ["vdt_ticket", "vdt_allocation", "vdt_scan", "vdt_delivery", "vdt_guest_link"])
    for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ? AND sql LIKE '%BEFORE INSERT%' AND name <> 'vdt_ticket_opened_no_reimport'", b) as { name: string }[]) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
  const cot = (bang: string) => (w.q(`PRAGMA table_info(${bang})`) as { name: string; notnull: number; dflt_value: unknown }[]);
  const chen = (bang: string, gt: Record<string, unknown>) => {
    const c = cot(bang).filter((k) => k.name in gt || (k.notnull === 1 && k.dflt_value === null)).map((k) => k.name);
    w.sqlite.prepare(`INSERT INTO ${bang} (${c.join(", ")}) VALUES (${c.map(() => "?").join(", ")})`).run(...c.map((k) => gt[k] !== undefined ? gt[k] : (/_at$/.test(k) ? AT : "1")));
  };
  for (const [id, k] of [[x, "x"], [y, "y"]] as const) {
    chen("vdt_ticket", { id: `ve-${k}`, batch_id: "lo", ticket_code: `MA-VE-${k}`, status: "VOID", valid_from: "2026-01-01", valid_to: "2099-01-01", content_hash: `bam-${k}`, storage_key: `khoa-${k}`, serial: `VE_${k}` });
    chen("vdt_allocation", { id: `pb-${k}`, ticket_id: `ve-${k}`, order_id: id, order_service_id: `${id}-s`, pax_group: "ADULT", slot_no: 1, revealed_at: AT, released_at: AT, release_reason: "DON_HUY" });
    chen("vdt_delivery", { id: `gi-${k}`, allocation_id: `pb-${k}` });
    chen("vdt_scan", { id: `qu-${k}`, ticket_id: `ve-${k}`, allocation_id: `pb-${k}`, order_id: null, ket_qua: "CHI_XEM", so_khach: 1 });
    chen("vdt_guest_link", { id: `dd-${k}`, order_id: id, token_hash: `t-${k}` });
  }
  w.sqlite.exec("PRAGMA ignore_check_constraints = OFF; PRAGMA foreign_keys = ON");
  const cuaY = () => JSON.stringify(["vdt_ticket WHERE id = 've-y'", "vdt_allocation WHERE id = 'pb-y'", "vdt_delivery WHERE id = 'gi-y'", "vdt_scan WHERE id = 'qu-y'", "vdt_guest_link WHERE id = 'dd-y'"].map((b) => w.q(`SELECT * FROM ${b}`)));
  const truoc = cuaY();
  vaoDaXoa(w, x);
  const r = ok(await xoaHan(w, [x]));
  assert.equal(r.daXoa.length, 1, JSON.stringify(r));
  for (const b of ["vdt_allocation WHERE id = 'pb-x'", "vdt_delivery WHERE id = 'gi-x'", "vdt_scan WHERE id = 'qu-x'", "vdt_guest_link WHERE id = 'dd-x'"]) assert.equal(n(w, `SELECT count(*) AS n FROM ${b}`), 0, b);
  assert.deepEqual({ ...w.q("SELECT status, opened_at FROM vdt_ticket WHERE id = 've-x'")[0] }, { status: "VOID", opened_at: AT });
  assert.equal(cuaY(), truoc);
  assert.throws(() => chen("vdt_ticket", { id: "ve-lai", batch_id: "lo", ticket_code: "MA-VE-x", status: "AVAILABLE", valid_from: "2026-01-01", valid_to: "2099-01-01", content_hash: "khac", storage_key: "khac", serial: "VE_z" }), /vdt_|nhập lại|mở/);
});

/** Chèn thẳng một dòng, đủ cột bắt buộc, không qua trigger chèn (dựng trạng thái, không thử đường ghi). */
function chenTho(w: any, bang: string, gt: Record<string, unknown>) {
  const giu = w.q("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ? AND sql LIKE '%BEFORE INSERT%'", bang) as { name: string; sql: string }[];
  for (const t of giu) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
  const c = (w.q(`PRAGMA table_info(${bang})`) as { name: string; notnull: number; dflt_value: unknown }[]).filter((k) => k.name in gt || (k.notnull === 1 && k.dflt_value === null)).map((k) => k.name);
  w.sqlite.prepare(`INSERT INTO ${bang} (${c.join(", ")}) VALUES (${c.map(() => "?").join(", ")})`).run(...c.map((k) => (gt[k] !== undefined ? gt[k] : /_at$/.test(k) ? AT : /date$/.test(k) ? "2026-09-01" : /amount/.test(k) ? 1000 : "x")));
  w.sqlite.exec("PRAGMA ignore_check_constraints = OFF; PRAGMA foreign_keys = ON");
  for (const t of giu) w.sqlite.exec(t.sql);
}
// Mười ba cặp «dính tiền» của billing (`DINH_1` … `DINH_13`): mỗi cặp một ca, để bỏ một câu là đỏ. `x` là đơn được chọn, `y` là đơn kia.
const CAP_DINH: readonly [ten: string, dung: (w: any, x: string, y: string) => void][] = [
  ["cọc chuyển sang đơn khác", (w, x, y) => chenTho(w, "bil_deposit_approval", { id: "c1", order_id: x, target_order_id: y })],
  ["khoản thu chuyển từ khoản của đơn khác", (w, x, y) => { chenTho(w, "bil_payment_receipt", { id: "r-y", order_id: y }); chenTho(w, "bil_payment_receipt", { id: "r-x", order_id: x, transfer_of_id: "r-y" }); }],
  ["khoản thu theo khoản duyệt cọc của đơn khác", (w, x, y) => { chenTho(w, "bil_deposit_approval", { id: "c-y", order_id: y }); chenTho(w, "bil_payment_receipt", { id: "r-x", order_id: x, approval_id: "c-y" }); }],
  ["khoản thu theo phân định của đơn khác", (w, x, y) => { chenTho(w, "bil_attribution", { id: "p-y", order_id: y }); chenTho(w, "bil_payment_receipt", { id: "r-x", order_id: x, attribution_id: "p-y" }); }],
  ["dòng nợ trỏ khoản thu của đơn khác", (w, x, y) => { chenTho(w, "bil_payment_receipt", { id: "r-y", order_id: y }); chenTho(w, "bil_debt_line", { id: "n-x", order_id: x, posting_id: "khong", receipt_id: "r-y" }); }],
  ["dòng nợ nằm trong phiếu sổ của đơn khác", (w, x, y) => { chenTho(w, "bil_posting", { id: "s-y", order_id: y }); chenTho(w, "bil_debt_line", { id: "n-x", order_id: x, posting_id: "s-y" }); }],
  ["dòng nợ đảo dòng của đơn khác", (w, x, y) => { chenTho(w, "bil_debt_line", { id: "n-y", order_id: y, posting_id: "khong" }); chenTho(w, "bil_debt_line", { id: "n-x", order_id: x, posting_id: "khong", reverses_line_id: "n-y" }); }],
  ["phiếu sổ đảo phiếu của đơn khác", (w, x, y) => { chenTho(w, "bil_posting", { id: "s-y", order_id: y }); chenTho(w, "bil_posting", { id: "s-x", order_id: x, reverses_posting_id: "s-y" }); }],
  ["phiếu sổ theo yêu cầu điều chỉnh của đơn khác", (w, x, y) => { chenTho(w, "bil_adjustment_request", { id: "d-y", order_id: y }); chenTho(w, "bil_posting", { id: "s-x", order_id: x, request_id: "d-y" }); }],
  ["yêu cầu điều chỉnh trỏ yêu cầu của đơn khác", (w, x, y) => { chenTho(w, "bil_adjustment_request", { id: "d-y", order_id: y }); chenTho(w, "bil_adjustment_request", { id: "d-x", order_id: x, target_id: "d-y" }); }],
  ["phân định trỏ phân định của đơn khác", (w, x, y) => { chenTho(w, "bil_attribution", { id: "p-y", order_id: y }); chenTho(w, "bil_attribution", { id: "p-x", order_id: x, root_id: "p-y" }); }],
  ["khoản nộp trỏ phiếu sổ của đơn khác", (w, x, y) => { chenTho(w, "bil_posting", { id: "s-y", order_id: y }); chenTho(w, "bil_agent_remittance", { id: "k-x", order_id: x, posting_id: "s-y" }); }],
  ["hoàn ngoài trỏ dòng hoàn của đơn khác", (w, x, y) => { chenTho(w, "bil_outside_refund", { id: "h-y", order_id: y }); chenTho(w, "bil_outside_refund", { id: "h-x", order_id: x, target_id: "h-y" }); }],
];
for (const [ten, dung] of CAP_DINH)
  test(`Đ5 dính tiền — ${ten}: chọn đầu nào cũng bị từ chối và nêu mã đơn kia, không dòng nào mất`, async () => {
    const w = the();
    const [x, y] = [don(w), don(w)];
    dung(w, x, y);
    vaoDaXoa(w, x); vaoDaXoa(w, y);
    const ma = (id: string) => String(w.q("SELECT order_code FROM orders WHERE id = ?", id)[0].order_code);
    for (const [chon, kia] of [[x, y], [y, x]] as const) {
      const r = ok(await xoaHan(w, [chon]));
      assert.equal(r.daXoa.length, 0, JSON.stringify(r));
      assert.ok(r.boQua[0].lyDo.includes(ma(kia)), r.boQua[0].lyDo);
      assert.equal(n(w, "SELECT count(*) AS n FROM order_service WHERE order_id = ?", chon), 1);
    }
  });

test("khoản tiền chen vào SAU lúc xét, TRƯỚC lúc đếm ⇒ dừng, không xoá (người bấm chưa thấy khoản đó, chưa xác nhận chứng từ)", async () => {
  const w = the();
  const x = don(w);
  vaoDaXoa(w, x);
  const goc = w.env.DB.prepare.bind(w.env.DB);
  let chen = true;
  // Câu đếm dòng của orders là câu đầu tiên sau lúc xét.
  w.env.DB.prepare = (sql: string) => {
    if (chen && sql.includes("AS ord_service_terms_pax")) { chen = false; chenTho(w, "bil_payment_receipt", { id: "chen", order_id: x, amount: 700_000 }); }
    return goc(sql);
  };
  const r = ok(await w.call("POST", "/api/orders/xoa-han", { as: SUP, body: { ids: [x], lyDo: "Dọn đơn thử", pin: PIN, xacNhanChungTu: false } }));
  assert.equal(chen, false, "chống bài rỗng: đã chen");
  assert.deepEqual([r.daXoa.length, r.boQua.length], [0, 1], JSON.stringify(r));
  assert.match(r.boQua[0].lyDo, /vừa thay đổi/);
  assert.equal(n(w, "SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = ?", x), 1);
});

test("tiêu chí 2: đối tác nợ 5.000.000 gồm đơn X 2.000.000 và đơn Y 3.000.000 — xoá hẳn X thì còn nợ đúng 3.000.000", async () => {
  const w = the();
  const [x, y] = [don(w), don(w)];
  for (const [id, tien] of [[x, 2_000_000], [y, 3_000_000]] as const) {
    chenTho(w, "bil_posting", { id: `s-${id}`, order_id: id });
    chenTho(w, "bil_debt_line", { id: `n-${id}`, order_id: id, posting_id: `s-${id}`, debtor_party_id: `pty-${A}`, creditor_party_id: `pty-${SUP}`, amount: tien });
  }
  const no = () => n(w, "SELECT COALESCE(sum(balance), 0) AS n FROM v_bil_party_balance WHERE party_id = ?", `pty-${A}`);
  assert.equal(no(), 5_000_000);
  vaoDaXoa(w, x);
  assert.equal(no(), 5_000_000, "mới «Xoá» thì nợ còn nguyên (ADR-0165)");
  assert.equal(ok(await xoaHan(w, [x])).daXoa.length, 1);
  assert.equal(no(), 3_000_000);
});

test("tiêu chí 7: DELETE không có vé xoá, hoặc vé của đơn KHÁC, bị cơ sở dữ liệu từ chối ở từng bảng", async () => {
  const w = the();
  const [x, y] = [don(w), don(w)];
  ok(await thuCk(w, x, 1_000_000, "FT0007", 1_000_000));
  vaoDaXoa(w, x); vaoDaXoa(w, y);
  const bang = ["order_item", "order_service", "ord_service_terms", "bil_payment_receipt", "bil_posting", "bil_debt_line", "ord_order_trash"].filter((b) => n(w, `SELECT count(*) AS n FROM ${b} WHERE order_id = ?`, x) > 0);
  assert.ok(bang.length >= 5, `chống bài rỗng: ${bang}`);
  const thu = (khi: string) => { for (const b of bang) assert.throws(() => w.sqlite.prepare(`DELETE FROM ${b} WHERE order_id = ?`).run(x), /frozen|append_only|không xoá|thung_rac/, `${b} — ${khi}`); };
  thu("không vé");
  w.sqlite.prepare("INSERT INTO ord_purge_ticket (order_id, created_at, updated_at) VALUES (?, ?, ?)").run(y, AT, AT);
  thu("vé của đơn khác");
});
void svc;
