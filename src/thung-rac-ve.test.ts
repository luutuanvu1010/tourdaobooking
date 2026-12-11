// ADR-0238 Đ1, ADR-0164 Đ2 (kế hoạch 2026-12-01 Phần 1, Task 6): VÉ ĐIỆN TỬ của đơn đã xoá, qua ROUTE THẬT (khung tests/audit/harness.mjs — router + mọi module trên SQLite dựng từ
// migrations). Ba bài riêng (bài quét đường đọc tests/audit/thung-rac-quet-khung.mjs không quét lệnh ghi và chỉ gọi trang công khai theo luật chung):
//   1. Trọng tâm soát 3 — đường dẫn vé đã gửi khách của đơn đã xoá: trang 410 đọc được («Dữ liệu này đã bị xoá»), không tên khách, không tên dịch vụ, không mã đơn, không 500; KHÔNG
//      nới 410 sang đơn còn sống đã trả vé (vẫn 404 như cũ) hay token sai (404).
//   2. `POST /api/ve/quet` vé của đơn đã xoá: 410, không mã đơn, KHÔNG ghi lượt quét — cả khi gỡ trigger 0196 của `vdt_scan` (cổng ở route, không dựa vào trigger); vé đã về kho
//      mà phân bổ cũ thuộc đơn đã xoá thì quét như vé trong kho (vòng sửa 1, m1).
//   3. Cấp bù khi lô vào kho (`donXacNhanTheoMa` của orders — việc mang sang từ Task 2): bỏ đơn đã xoá, không lỗi nào bị nuốt.
//   4. Chủ C7(a) (Task 5b): «Người quét trong ngày» giữ lượt quét của đơn đã xoá (số theo người y nguyên trước / sau lệnh Xoá) — bài quét chỉ giữ phép dấu vết cho route này.
// Tên khách, số điện thoại ở đây là dữ liệu GIẢ.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { truocMocBd1 } from "../tests/audit/harness.mjs";
import { A, ACC, ADM, H, SUP, inDays, lap, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CAU_DA_XOA } from "./shared/thung-rac.ts";

const AT = "2026-01-01T00:00:00.000Z";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 9, 9, 9]);
const LY_DO_XOA = "Nhập trùng đơn, đơn thật đã lập lại";
type W = ReturnType<typeof setup>;
const dem = (w: W, sql: string, ...a: unknown[]): number => Number((w.q(sql, ...a)[0] as { n: number }).n);

/** ZA1 (Có vé — khung xac-nhan) thêm «vé do Tour Đảo phát»: vé mở ngay khi đơn khách lẻ đã xác nhận (ADR-0175 Đ2.2). */
function the(): W {
  const w = setup();
  w.sqlite.prepare("INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES ('nguon-za1', 'ZA1', 'TOUR_DAO', ?, ?, ?)").run(AT, AT, AT);
  return w;
}
/** Lô ZA1 người lớn đã vào kho, `ma.length` vé — chèn thẳng như lô đã xác nhận (route «xác nhận lô» chạy cấp bù; bài 3 đi đường đó). Trả số sê-ri. */
async function loVe(w: W, ma: readonly string[]): Promise<string[]> {
  const lo = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, source, created_at, updated_at) VALUES (?, 'ZA1', 'ADULT', 'Vé thử', 'ACTIVE', 'TOUR_DAO', ?, ?)").run(lo, AT, AT);
  const seri: string[] = [];
  for (const [i, m] of ma.entries()) {
    const s = `VE_THUXOA${"ABCDEFGH"[i]}${"ABCDEFGH"[i]}`;
    const khoa = `ve/${m.slice(-8)}${String(i).repeat(24)}`;
    w.sqlite.prepare("INSERT INTO vdt_serial (serial, batch_id, created_at, updated_at) VALUES (?, ?, ?, ?)").run(s, lo, AT, AT);
    w.sqlite.prepare(`INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, serial, created_at, updated_at)
       VALUES (?, ?, ?, '2026-01-01', '2099-12-31', ?, 'image/png', ?, ?, ?, 'AVAILABLE', ?, ?, ?)`).run(crypto.randomUUID(), lo, m, khoa, PNG.length, `${i}`.repeat(64), AT, s, AT, AT);
    await w.env.VE_DIEN_TU.put(khoa, PNG, { httpMetadata: { contentType: "image/png" } });
    seri.push(s);
  }
  return seri;
}
/** Đơn khách lẻ ZA1 hai người lớn, đã xác nhận (máy giữ vé), đã tạo đường dẫn cho khách (vé đã lộ). */
async function donCoDuongDan(w: W): Promise<{ id: string; code: string; token: string; seri: string[] }> {
  const d = await lap(w, A, [svc("ZA1", inDays(3))]);
  assert.equal((await w.xacNhanDon(d.id, A)).status, 200);
  // ADR-0250 (bản 3) — cách dựng thứ hai: vé TỰ MỞ khi đơn đã xác nhận (không cổng «chưa thu đủ») chỉ còn ở ĐƠN KHÁCH LẺ KIỂU CŨ, mà bài cần lô xác nhận thật (máy giữ vé) ⇒
  // xác nhận qua route với bên đặt người mua mới (mặc định của khung), rồi đưa đơn về dấu đơn cũ. Bản chụp thương mại vẫn mang người hưởng — bài không đọc bản chụp / sổ hoa hồng.
  w.sqlite.prepare(`UPDATE orders SET booker_partner_snapshot = 0, partner_cash_only = 0, booker_party_id = NULL, confirmed_at = ${truocMocBd1("confirmed_at")} WHERE id = ?`).run(d.id);
  const dd = await w.call("POST", "/api/ve/duong-dan", { as: A, body: { orderId: d.id } });
  assert.equal(dd.status, 200, dd.text);
  const seri = w.q("SELECT t.serial FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE a.order_id = ? AND a.released_at IS NULL ORDER BY t.serial", d.id).map((r: any) => r.serial);
  assert.equal(seri.length, 2, "máy giữ đủ hai vé");
  return { id: d.id, code: d.orderCode, token: dd.json.duongDan.replace(/^\/ve\//, ""), seri };
}
/** Trả vé (điều kiện Xoá — ADR-0164 Đ2) qua Kho vé: huỷ từng vé đã gửi khách (gõ bốn chữ cuối số sê-ri); kho hết vé nên không cấp vé thay. */
async function traVe(w: W, seri: readonly string[]) {
  for (const s of seri) {
    const r = await w.call("POST", "/api/ve/huy-ve", { as: ACC, body: { soSeri: s, lyDo: "Khách đổi ý không đi nữa", xacNhanBonCuoi: s.slice(-4) } });
    assert.equal(r.status, 200, r.text);
  }
}
const xoa = async (w: W, id: string) => {
  const r = await w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: LY_DO_XOA } });
  assert.equal(r.status, 200, r.text);
};
const khach = (w: W, duong: string) => w.call("GET", duong, { headers: {} });

test("Trọng tâm soát 3: đường dẫn vé đã gửi khách của đơn đã xoá → 410, trang một câu «Dữ liệu này đã bị xoá» (không tên khách, dịch vụ, mã đơn, không 500, không ghi gì); đơn còn sống đã trả vé và token sai vẫn 404", async () => {
  const w = the();
  await loVe(w, ["TD1.AAAAAAAAAAAAAAAAAAAAAAAAAA", "TD1.BBBBBBBBBBBBBBBBBBBBBBBBBB", "TD1.CCCCCCCCCCCCCCCCCCCCCCCCCC", "TD1.DDDDDDDDDDDDDDDDDDDDDDDDDD"]);
  const x = await donCoDuongDan(w);
  const y = await donCoDuongDan(w);
  const truoc = await khach(w, `/ve/${x.token}`);
  assert.equal(truoc.status, 200, "đơn còn sống: khách xem được vé");
  await traVe(w, x.seri);
  await xoa(w, x.id);
  await traVe(w, y.seri); // đối chứng: đơn CÒN SỐNG đã trả vé
  const moTruoc = dem(w, "SELECT opened_count AS n FROM vdt_guest_link WHERE order_id = ?", x.id);
  const loTruoc = dem(w, "SELECT count(*) AS n FROM vdt_allocation WHERE order_id = ? AND revealed_at IS NOT NULL", x.id);
  for (const duong of [`/ve/${x.token}`, `/api/ve-khach/${x.token}/anh/1`]) {
    const r = await khach(w, duong);
    assert.equal(r.status, 410, `${duong}: ${r.text.slice(0, 200)}`);
    assert.match(r.headers.get("content-type") ?? "", /^text\/html/, `${duong}: trang đọc được, không JSON`);
    assert.ok(r.text.includes(CAU_DA_XOA), `${duong}: câu chủ đã chốt`);
    for (const lo of ["Khách Thử", "0912345678", "Tour đảo", "Vé thử", x.code, x.id]) assert.ok(!r.text.includes(lo), `${duong}: lộ «${lo}»`);
    assert.equal(r.headers.get("cache-control"), "no-store", `${duong}: đầu của trang khách`);
    assert.match(r.headers.get("content-security-policy") ?? "", /default-src 'none'/, `${duong}: CSP của trang khách`);
  }
  assert.equal(dem(w, "SELECT opened_count AS n FROM vdt_guest_link WHERE order_id = ?", x.id), moTruoc, "410 đứng TRƯỚC câu đếm lượt mở");
  assert.equal(dem(w, "SELECT count(*) AS n FROM vdt_allocation WHERE order_id = ? AND revealed_at IS NOT NULL", x.id), loTruoc, "không đóng dấu lộ");
  // Không nới 410: đơn còn sống đã trả vé — 404 như cũ; token sai — 404 (không dò được đơn nào đã xoá).
  assert.equal((await khach(w, `/ve/${y.token}`)).status, 404, "đơn còn sống, vé đã trả: vẫn 404");
  assert.equal((await khach(w, `/api/ve-khach/${y.token}/anh/1`)).status, 404);
  assert.equal((await khach(w, `/ve/${"x".repeat(43)}`)).status, 404, "token sai: 404");
  // Khôi phục ⇒ đường dẫn trở lại đúng hành vi của đơn còn sống (vé đã trả ⇒ 404), không còn 410.
  const kp = await w.call("POST", `/api/orders/${x.id}/khoi-phuc`, { as: SUP, body: { lyDo: "Xoá nhầm, lấy lại" } });
  assert.equal(kp.status, 200, kp.text);
  assert.equal((await khach(w, `/ve/${x.token}`)).status, 404);
});

test("POST /api/ve/quet vé của đơn đã xoá → 410 «Dữ liệu này đã bị xoá», không mã đơn, KHÔNG ghi lượt quét (trigger 0196 của vdt_scan đã gỡ — cổng ở route); trước khi xoá quét được như thường", async () => {
  const w = the();
  const MA = ["TD1.EEEEEEEEEEEEEEEEEEEEEEEEEE", "TD1.FFFFFFFFFFFFFFFFFFFFFFFFFF"];
  await loVe(w, MA);
  const x = await donCoDuongDan(w);
  await traVe(w, x.seri);
  // Đối chứng (đơn còn sống, vé đã huỷ): quét được — một lượt «từ chối», Quản trị (order.view) thấy mã đơn.
  const song = await w.call("POST", "/api/ve/quet", { as: ADM, body: { ma: MA[0] } });
  assert.equal(song.status, 200, song.text);
  assert.equal(song.json.ma, "VE_DA_HUY");
  assert.equal(song.json.maDon, x.code, "đơn còn sống: người có order.view thấy mã đơn");
  const luot = () => dem(w, "SELECT count(*) AS n FROM vdt_scan WHERE order_id = ?", x.id);
  assert.equal(luot(), 1);
  await xoa(w, x.id);
  // Gỡ trigger chặn ghi của 0196 trên vdt_scan (CHỈ CSDL thử): bài chỉ xanh khi CHÍNH route chặn — không dựa vào việc trigger làm lô ghi đổ và router dịch ra 410.
  w.sqlite.exec("DROP TRIGGER vdt_scan_khong_ghi_don_da_xoa");
  for (const as of [ADM, H, A]) {
    for (const ma of [MA[0], x.seri[1]]) {
      const r = await w.call("POST", "/api/ve/quet", { as, body: { ma, xacNhan: { lechNgay: true, chuaThu: true, vuotKhach: true, nhapTay: true } } });
      assert.equal(r.status, 410, `${as} ${ma}: ${r.text.slice(0, 200)}`);
      assert.deepEqual(r.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
      assert.ok(!r.text.includes(x.code) && !r.text.includes(x.id), "không mã đơn, không id đơn");
    }
  }
  assert.equal(luot(), 1, "không ghi thêm lượt quét nào cho vé của đơn đã xoá");
});

test("vòng sửa 1 (m1): vé ĐÃ VỀ KHO mà phân bổ cũ (đã trả) thuộc đơn đã xoá ⇒ quét như vé trong kho chưa giao (200 «chưa giao», không mã đơn, lượt quét không gắn đơn) — không 410", async () => {
  const w = the();
  const MA = ["TD1.MMMMMMMMMMMMMMMMMMMMMMMMMM", "TD1.NNNNNNNNNNNNNNNNNNNNNNNNNN"];
  await loVe(w, MA);
  const d = await lap(w, A, [svc("ZA1", inDays(3))]);
  assert.equal((await w.xacNhanDon(d.id, A)).status, 200);
  assert.equal(dem(w, "SELECT count(*) AS n FROM vdt_allocation WHERE order_id = ? AND released_at IS NULL AND revealed_at IS NULL", d.id), 2, "giữ hai vé, chưa gửi khách");
  const huy = await w.call("POST", `/api/orders/${d.id}/status`, { as: A, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(huy.status, 200, huy.text);
  assert.equal(dem(w, "SELECT count(*) AS n FROM vdt_ticket WHERE ticket_code IN (?, ?) AND status = 'AVAILABLE'", MA[0], MA[1]), 2, "vé chưa gửi về lại kho");
  await xoa(w, d.id);
  for (const as of [ADM, H]) {
    const r = await w.call("POST", "/api/ve/quet", { as, body: { ma: MA[0] } });
    assert.equal(r.status, 200, `${as}: ${r.text.slice(0, 200)}`);
    assert.equal(r.json.ma, "CHUA_GIAO");
    assert.equal(r.json.maDon, undefined, "không mã đơn");
    assert.ok(!r.text.includes(d.orderCode) && !r.text.includes(d.id), "không mã / id đơn đã xoá");
  }
  assert.equal(dem(w, "SELECT count(*) AS n FROM vdt_scan WHERE order_id = ?", d.id), 0, "không lượt quét nào gắn đơn đã xoá");
  assert.equal(dem(w, "SELECT count(*) AS n FROM vdt_scan s JOIN vdt_ticket t ON t.id = s.ticket_id WHERE t.ticket_code = ? AND s.order_id IS NULL AND s.ket_qua = 'TU_CHOI'", MA[0]), 2, "lượt «chưa giao» ghi như vé trong kho");
});

test("chủ C7(a) (1/12): «Người quét trong ngày» GIỮ lượt quét của đơn đã xoá — số mỗi người y nguyên trước / sau lệnh Xoá; không mã / id đơn; lượt «đã dùng có thể bỏ» vẫn bỏ đơn đã xoá", async () => {
  const w = the();
  const MA = ["TD1.PPPPPPPPPPPPPPPPPPPPPPPPPP", "TD1.QQQQQQQQQQQQQQQQQQQQQQQQQQ"];
  await loVe(w, MA);
  const x = await donCoDuongDan(w);
  // Lượt «đã dùng» rồi bỏ (vé đã dùng chặn trả vé — điều kiện Xoá); trả vé; quét lại vé đã huỷ ⇒ lượt «từ chối». Đơn đã xoá không bao giờ còn lượt «đã dùng» chưa bỏ.
  const q = await w.call("POST", "/api/ve/quet", { as: ADM, body: { ma: MA[0], xacNhan: { lechNgay: true, chuaThu: true, vuotKhach: true } } });
  assert.equal(q.json?.ghi, "DA_TINH", q.text);
  const bo = await w.call("POST", `/api/ve/quet/${q.json.lanQuetId}/bo`, { as: ADM, body: { lyDo: "Quét nhầm khi thử" } });
  assert.equal(bo.status, 200, bo.text);
  await traVe(w, x.seri);
  const tc = await w.call("POST", "/api/ve/quet", { as: H, body: { ma: MA[1] } });
  assert.equal(tc.status, 200, tc.text);
  const ngay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const doc = async () => {
    const r = await w.call("GET", `/api/ve/nguoi-quet?ngay=${ngay}`, { as: ADM });
    assert.equal(r.status, 200, r.text);
    return r;
  };
  const truoc = await doc();
  const dong = truoc.json.dong as { daTinh: number; chiXem: number; tuChoi: number; daBo: number }[];
  assert.ok(dong.some((d) => d.daBo >= 1) && dong.some((d) => d.tuChoi >= 1), `chống bài rỗng: số có lượt bỏ và lượt từ chối của đơn sẽ xoá — ${truoc.text}`);
  await xoa(w, x.id);
  const sau = await doc();
  assert.deepEqual(sau.json, truoc.json, "lượt quét là việc đã làm: số mỗi người không đổi khi đơn bị xoá");
  assert.ok(!sau.text.includes(x.code) && !sau.text.includes(x.id), "không mã / id đơn đã xoá");
  const luot = await w.call("GET", `/api/ve/luot-quet?ngay=${ngay}`, { as: ADM });
  assert.equal(luot.status, 200, luot.text);
  assert.ok(!luot.text.includes(x.code) && !luot.text.includes(x.id), "danh sách lượt để bỏ: không mã / id đơn đã xoá");
});

test("cấp bù khi lô vào kho (donXacNhanTheoMa): bỏ đơn đã xoá — chỉ đơn còn sống được giữ vé, không lỗi cấp vé nào bị nuốt", async () => {
  const w = the();
  const loi = mock.method(console, "error", () => {});
  try {
    const xoaDi = await lap(w, A, [svc("ZA1", inDays(2))]); // ngày đi GẦN hơn: đứng trước trong danh sách ứng viên
    assert.equal((await w.xacNhanDon(xoaDi.id, A)).status, 200);
    const song = await lap(w, A, [svc("ZA1", inDays(3))]);
    assert.equal((await w.xacNhanDon(song.id, A)).status, 200);
    await xoa(w, xoaDi.id);
    const lo = await w.call("POST", "/api/ve/lo", { as: ACC, body: { catalogCode: "ZA1", nhomKhach: "ADULT", tenSanPham: "Tour đảo", nguon: "TOUR_DAO", soVeDuKien: 4 } });
    assert.equal(lo.status, 201, lo.text);
    const ve = ["G", "H", "J", "K"].map((c, i) => ({ noiDung: Buffer.from(PNG.map((b, k) => (k === PNG.length - 1 ? i + 20 : b))).toString("base64"), maVe: `TD1.${c.repeat(26)}`, tuNgay: "2026-01-01", denNgay: "2099-12-31", soSeri: lo.json.soSeri[i] }));
    const them = await w.call("POST", `/api/ve/lo/${lo.json.loId}/ve`, { as: ACC, body: { ve } });
    assert.equal(them.json.themDuoc, 4, them.text);
    const kq = await w.call("POST", `/api/ve/lo/${lo.json.loId}/xac-nhan`, { as: ACC, body: {} });
    assert.equal(kq.status, 200, kq.text);
    assert.equal(dem(w, "SELECT count(*) AS n FROM vdt_allocation WHERE order_id = ?", xoaDi.id), 0, "đơn đã xoá không được giữ vé");
    assert.equal(dem(w, "SELECT count(*) AS n FROM vdt_allocation WHERE order_id = ? AND released_at IS NULL", song.id), 2, "đơn còn sống được giữ đủ vé");
    assert.equal(kq.json.capBu, 1, `chỉ MỘT đơn được cấp bù: ${JSON.stringify(kq.json)}`);
    const nuot = loi.mock.calls.map((c) => String(c.arguments[0])).filter((s) => /^ve_/.test(s));
    assert.deepEqual(nuot, [], "không lỗi cấp vé nào bị nuốt (đơn đã xoá không vào vòng cấp bù)");
  } finally {
    loi.mock.restore();
  }
});
