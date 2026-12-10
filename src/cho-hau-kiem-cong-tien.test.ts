// ADR-0257 Đ5 (Task 4 của kế hoạch 2026-12-10) — cổng tiền theo dấu «chờ hậu kiểm» của BÊN ĐẶT, route thật trên khung thử (tests/audit/harness.mjs, gốc lắp ráp thật).
// Phủ TỪNG đường của bảng «Mọi đường» (sổ thi công, Task 0): (1) lập, (2) lưu nháp, (3) `/status`, (4) Gửi đơn, (5) Còn vé — và Gửi kiểm vé (chốt riêng «Trả lúc check-in»),
// (6) sửa tăng của văn phòng và của người phụ trách, (7) đổi bên đặt; (8) gộp hồ sơ ở src/modules/parties/gop-hau-kiem.test.ts; (9) `ord_checkin_payment` sau xác nhận không sống.
// Mặc định GỠ hai trigger `orders_cho_hau_kiem_*` (lưới cơ sở dữ liệu, migration 0228) để CHỈ cổng máy chủ chặn được: tắt cổng thì bài đỏ (Hiến pháp P16; kế hoạch Task 9 phép
// «bỏ choHauKiem ở cổng xác nhận»). Bài «lưới còn» giữ trigger: cổng chặn trước nên mã là `cho_hau_kiem`, lưới dịch ra mã khác (`cho_hau_kiem_csdl`). Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../tests/audit/harness.mjs";
import { A, ADM, H, INTERN, SUP, datCo, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CAU_CHO_HAU_KIEM, CAU_CHO_HAU_KIEM_DOI_TAC } from "./shared/tra-sau.ts";
// Câu GỠ dấu là hàm công bố của parties (`cauGoDauChoHauKiem` ở index.ts = `goDauChoHauKiemStatement` của repository.ts — index.ts không nạp thẳng được bằng node --test).
import { goDauChoHauKiemStatement as cauGoDauChoHauKiem } from "./modules/parties/repository.ts";

const DT = "88888888-8888-4888-8888-888888888801"; // Đối tác có hồ sơ mang vai được hưởng ⇒ bên đặt = chính hồ sơ này (hồ sơ sẽ mang dấu chờ hậu kiểm)
const BEN = `pty-${DT}`;
const DT2 = "88888888-8888-4888-8888-888888888802"; // đối tác khác, KHÔNG chờ hậu kiểm
const BEN2 = `pty-${DT2}`;
const AT0 = "2026-01-01T00:00:00.000Z";

type W = ReturnType<typeof setup>;
type R = { status: number; text: string; json: any };

/** `luoi`: giữ lưới cơ sở dữ liệu (mặc định gỡ). `canXacNhan`: ZA1 thuộc diện «cần xác nhận» (đường Còn vé, Gửi kiểm vé). */
function dung(o: { luoi?: boolean; canXacNhan?: boolean } = {}): W {
  const w = setup();
  const s = w.sqlite;
  seedStaff(s, { id: DT, phone: "0900000021", name: "Đối Tác Chờ", perms: ["PARTNER"] });
  seedStaff(s, { id: DT2, phone: "0900000022", name: "Đối Tác Khác", perms: ["PARTNER"] });
  // «Trả lúc check-in» bật cho ZB1, ZA1 (ADR-0237); ZA1 là vé Tour Đảo (nguồn vé) để đặt dấu «Trả sau theo dịch vụ».
  for (const code of ["ZB1", "ZA1"]) {
    s.prepare("INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, created_at, updated_at) VALUES (?, 'SERVICE', ?, 1, ?, ?, ?)").run(`ck-${code}`, code, AT0, AT0, AT0);
  }
  s.prepare("INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES ('nv-ZA1', 'ZA1', 'TOUR_DAO', ?, ?, ?)").run(AT0, AT0, AT0);
  if (o.canXacNhan) datCo(w, "SERVICE", "ZA1", true);
  if (!o.luoi) s.exec("DROP TRIGGER orders_cho_hau_kiem_ins; DROP TRIGGER orders_cho_hau_kiem_upd;");
  return w;
}
/** Dấu chờ hậu kiểm đặt THẲNG (lô mở của tác nhân có bài riêng ở src/modules/dang-ky/mo-ngay.test.ts). */
const datDau = (w: W, party = BEN) =>
  w.sqlite.prepare("INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'SET', NULL, ?, 'may-thu', ?, 'may-thu')")
    .run(`dau-${party}`, party, AT0, AT0);
const hanMuc = async (w: W, ben = BEN) => {
  const r = await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: ben, hanMuc: 50_000_000, gioTra: 168, gioAnHan: 0, lyDo: "thử" } });
  assert.equal(r.status, 201, r.text);
};
const dauDichVuZA1 = async (w: W) => {
  const r = await w.call("POST", "/api/tra-sau/dich-vu", { as: SUP, body: { targetKind: "SERVICE", targetCode: "ZA1", gioTra: 24, gioAnHan: 0 } });
  assert.equal(r.status, 200, r.text);
};
/** Lập nháp. Đối tác: bên đặt là hồ sơ của phiên; văn phòng: `ben`. */
const lap = (w: W, as: string, o: { ma?: string; term?: "PREPAID" | "CREDIT"; checkin?: boolean; ben?: string } = {}): Promise<R> =>
  w.call("POST", "/api/orders", {
    as,
    body: {
      customerName: "Khách Thử", customerPhone: "0912345678", services: [svc(o.ma ?? "ZB1", inDays(3))],
      ...(o.term ? { paymentTerm: o.term } : {}), ...(o.checkin ? { traLucCheckin: true } : {}), ...(as === DT || as === DT2 ? {} : { bookerPartyId: o.ben ?? BEN }),
    },
  });
const nhap = async (w: W, as: string, o: Parameters<typeof lap>[2] = {}): Promise<string> => {
  const r = await lap(w, as, o);
  assert.equal(r.status, 201, r.text);
  return r.json.order.id;
};
const xem = async (w: W, id: string, as = A) => (await w.call("GET", `/api/orders/${id}`, { as })).json;
const ma = (r: R) => r.json?.error?.code;
const cau = (r: R) => r.json?.error?.message;
const chan = (r: R, cauMongDoi: string, ten: string) => {
  assert.deepEqual([r.status, ma(r)], [409, "cho_hau_kiem"], `${ten}: ${r.text}`);
  assert.equal(cau(r), cauMongDoi, ten);
};
const soDon = (w: W) => w.q("SELECT count(*) AS n FROM orders")[0].n as number;
const don = (w: W, id: string) => w.q("SELECT status, payment_term, booker_party_id FROM orders WHERE id = ?", id)[0] as { status: string; payment_term: string; booker_party_id: string };
const xacNhanVP = (w: W, id: string) => w.call("POST", `/api/orders/${id}/status`, { as: A, body: { status: "confirmed" } });
const doiBen = async (w: W, id: string, ben: string): Promise<R> =>
  w.call("PUT", `/api/orders/${id}/booker`, { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: ben, expectedUpdatedAt: (await xem(w, id)).order.updatedAt } });

test("(1) lập đơn: bên đặt chờ hậu kiểm ⇒ Trả sau (theo hạn mức, theo dịch vụ) và «Trả lúc check-in» 409 cho_hau_kiem, kể cả văn phòng lập thay; Thanh toán ngay vẫn lập được", async () => {
  const w = dung();
  await hanMuc(w);
  await hanMuc(w, BEN2);
  await dauDichVuZA1(w);
  datDau(w);
  const n0 = soDon(w);
  chan(await lap(w, A, { term: "CREDIT" }), CAU_CHO_HAU_KIEM, "văn phòng lập Trả sau theo hạn mức");
  chan(await lap(w, A, { ma: "ZA1", term: "CREDIT" }), CAU_CHO_HAU_KIEM, "văn phòng lập Trả sau, đơn đủ điều kiện theo dịch vụ");
  chan(await lap(w, A, { checkin: true }), CAU_CHO_HAU_KIEM, "văn phòng lập «Trả lúc check-in» thay bên đặt");
  chan(await lap(w, DT, { ma: "ZA1", term: "CREDIT" }), CAU_CHO_HAU_KIEM_DOI_TAC, "đối tác tự lập Trả sau theo dịch vụ");
  chan(await lap(w, DT, { term: "CREDIT" }), CAU_CHO_HAU_KIEM_DOI_TAC, "đối tác tự lập Trả sau theo hạn mức (đã có hạn mức)");
  chan(await lap(w, DT, { checkin: true }), CAU_CHO_HAU_KIEM_DOI_TAC, "đối tác chọn «Trả lúc check-in»");
  assert.equal(soDon(w), n0, "không đơn nào được tạo");
  // ADR-0224: đối tác có hạn mức / đủ theo dịch vụ bình thường bị ÉP Trả sau; đang chờ hậu kiểm thì «Thanh toán ngay» phải lập được (không kẹt cả hai đường).
  assert.equal((await lap(w, DT, { ma: "ZA1" })).status, 201, "đối tác chờ hậu kiểm lập Thanh toán ngay");
  assert.equal((await lap(w, A)).status, 201, "văn phòng lập Thanh toán ngay cho bên chờ hậu kiểm");
  // Đối chứng: bên đặt KHÔNG chờ hậu kiểm vẫn như cũ.
  assert.equal((await lap(w, A, { term: "CREDIT", ben: BEN2 })).status, 201);
  assert.equal((await lap(w, A, { checkin: true, ben: BEN2 })).status, 201);
});

test("(2) lưu nháp: đổi sang Trả sau / «Trả lúc check-in» ⇒ 409; nháp ĐANG mang Trả sau / «Trả lúc check-in» (lưu trước khi có dấu) mà lưu lại thiếu khoá ⇒ 409; Thanh toán ngay lưu được", async () => {
  const w = dung();
  await hanMuc(w);
  const ts = await nhap(w, A, { term: "CREDIT" });
  const ck = await nhap(w, A, { checkin: true });
  const tt = await nhap(w, A);
  datDau(w);
  const luu = async (id: string, o: Record<string, unknown>) =>
    w.call("PUT", `/api/orders/${id}`, { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: BEN, services: [svc("ZB1", inDays(3))], expectedUpdatedAt: (await xem(w, id)).order.updatedAt, ...o } });
  chan(await luu(tt, { paymentTerm: "CREDIT" }), CAU_CHO_HAU_KIEM, "đổi sang Trả sau");
  chan(await luu(tt, { traLucCheckin: true }), CAU_CHO_HAU_KIEM, "chọn «Trả lúc check-in»");
  chan(await luu(ts, {}), CAU_CHO_HAU_KIEM, "nháp Trả sau lưu lại (thiếu khoá ⇒ giữ hình thức đang lưu)");
  chan(await luu(ck, {}), CAU_CHO_HAU_KIEM, "nháp «Trả lúc check-in» lưu lại (thiếu khoá ⇒ giữ lựa chọn)");
  assert.equal((await luu(tt, { paymentTerm: "PREPAID" })).status, 200, "Thanh toán ngay");
  assert.equal((await luu(ts, { paymentTerm: "PREPAID" })).status, 200, "nháp Trả sau chuyển về Thanh toán ngay thì lưu được");
  assert.equal((await luu(ck, { traLucCheckin: false })).status, 200, "bỏ «Trả lúc check-in» thì lưu được");
});

test("(3) xác nhận `/status`: nháp Trả sau / «Trả lúc check-in» của bên vừa thành chờ hậu kiểm ⇒ 409, đơn ở lại nháp; Thanh toán ngay xác nhận được", async () => {
  const w = dung();
  await hanMuc(w);
  const ts = await nhap(w, A, { term: "CREDIT" });
  const ck = await nhap(w, A, { checkin: true });
  const tt = await nhap(w, A);
  datDau(w);
  chan(await xacNhanVP(w, ts), CAU_CHO_HAU_KIEM, "Trả sau");
  chan(await xacNhanVP(w, ck), CAU_CHO_HAU_KIEM, "«Trả lúc check-in»");
  assert.equal(don(w, ts).status, "draft");
  assert.equal(don(w, ck).status, "draft");
  assert.equal((await xacNhanVP(w, tt)).status, 200);
});

test("(4) Gửi đơn của đối tác (nhánh B tự xác nhận): Trả sau / «Trả lúc check-in» ⇒ 409 câu cho đối tác", async () => {
  const w = dung();
  const ck = await nhap(w, DT, { checkin: true }); // lập lúc chưa có hạn mức (có hạn mức thì luật ADR-0224 ép Trả sau)
  await hanMuc(w);
  const ts = await nhap(w, DT, { term: "CREDIT" });
  datDau(w);
  chan(await w.call("POST", `/api/orders/${ts}/gui-don`, { as: DT, body: {} }), CAU_CHO_HAU_KIEM_DOI_TAC, "Trả sau");
  chan(await w.call("POST", `/api/orders/${ck}/gui-don`, { as: DT, body: {} }), CAU_CHO_HAU_KIEM_DOI_TAC, "«Trả lúc check-in»");
  assert.equal(don(w, ts).status, "draft");
  assert.equal(don(w, ck).status, "draft");
});

test("(5) Còn vé (quyet-dinh) và Gửi kiểm vé: đơn đã gửi xin xác nhận trước khi bên đặt có dấu ⇒ Còn vé 409; văn phòng không mở được yêu cầu cho đơn «Trả lúc check-in»", async () => {
  const w = dung({ canXacNhan: true });
  const ck = await nhap(w, DT, { ma: "ZA1", checkin: true });
  await hanMuc(w);
  const ts = await nhap(w, DT, { ma: "ZA1", term: "CREDIT" });
  for (const id of [ts, ck]) {
    const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: DT, body: {} });
    assert.equal(g.status, 201, g.text);
  }
  const ckVP = await nhap(w, A, { ma: "ZA1", checkin: true });
  datDau(w);
  const conVe = async (id: string) => {
    const x = await xem(w, id, ADM);
    return w.call("POST", `/api/orders/${id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: x.xacNhan.yeuCau.id, updatedAt: x.order.updatedAt } });
  };
  chan(await conVe(ts), CAU_CHO_HAU_KIEM, "Còn vé đơn Trả sau (người bấm là văn phòng)");
  chan(await conVe(ck), CAU_CHO_HAU_KIEM, "Còn vé đơn «Trả lúc check-in»");
  assert.equal(don(w, ts).status, "draft");
  chan(await w.call("POST", `/api/orders/${ckVP}/gui-xac-nhan`, { as: A, body: {} }), CAU_CHO_HAU_KIEM, "Gửi kiểm vé đơn «Trả lúc check-in»");
});

test("(6) sửa tăng đơn Trả sau đã xác nhận (văn phòng và người phụ trách — MỘT cổng): bên đặt chờ hậu kiểm ⇒ 409; giảm thì không gác", async () => {
  const w = dung();
  await hanMuc(w);
  const id = await nhap(w, A, { term: "CREDIT" });
  assert.equal((await xacNhanVP(w, id)).status, 200);
  assert.equal((await w.call("PUT", `/api/orders/${id}/handler`, { as: A, body: { staffId: H } })).status, 200);
  datDau(w); // chỉ dựng được bằng SQL tay: hồ sơ có dấu từ lúc sinh, không bao giờ có đơn trước dấu
  const svcId = w.q("SELECT id FROM order_service WHERE order_id = ?", id)[0].id as string;
  const pax = (adult: number) => ({ adult, child: 0, senior: 0, infant: 0 });
  chan(await w.call("POST", `/api/orders/${id}/money-edit`, { as: A, body: { lyDo: "THEM_NGUOI", services: [{ id: svcId, pax: pax(3) }] } }), CAU_CHO_HAU_KIEM, "văn phòng sửa tăng");
  chan(await w.call("POST", `/api/orders/${id}/handler-money-edit`, { as: H, body: { reason: "Khách thêm người", services: [{ id: svcId, pax: pax(3) }] } }), CAU_CHO_HAU_KIEM, "người phụ trách sửa tăng");
  assert.equal(w.q("SELECT count(*) AS n FROM order_money_adjustment WHERE order_id = ?", id)[0].n, 0);
  const giam = await w.call("POST", `/api/orders/${id}/money-edit`, { as: A, body: { lyDo: "THEM_NGUOI", services: [{ id: svcId, pax: pax(1) }] } });
  assert.equal(giam.status, 200, giam.text);
});

test("(7) đổi bên đặt sang hồ sơ chờ hậu kiểm: đơn Trả sau / «Trả lúc check-in», nháp lẫn đã xác nhận ⇒ 409 (bên đặt giữ nguyên); Thanh toán ngay đổi được", async () => {
  const w = dung();
  await hanMuc(w, BEN2);
  const tsNhap = await nhap(w, A, { term: "CREDIT", ben: BEN2 });
  const ckNhap = await nhap(w, A, { checkin: true, ben: BEN2 });
  const tsXn = await nhap(w, A, { term: "CREDIT", ben: BEN2 });
  const ckXn = await nhap(w, A, { checkin: true, ben: BEN2 });
  const ttXn = await nhap(w, A, { ben: BEN2 });
  for (const id of [tsXn, ckXn, ttXn]) assert.equal((await xacNhanVP(w, id)).status, 200);
  datDau(w);
  for (const [id, ten] of [[tsNhap, "nháp Trả sau"], [ckNhap, "nháp «Trả lúc check-in»"], [tsXn, "Trả sau đã xác nhận (còn nợ — câu hậu kiểm đứng trước)"], [ckXn, "«Trả lúc check-in» đã xác nhận"]] as const) {
    chan(await doiBen(w, id, BEN), CAU_CHO_HAU_KIEM, ten);
    assert.equal(don(w, id).booker_party_id, BEN2, `${ten}: bên đặt giữ nguyên`);
  }
  const r = await doiBen(w, ttXn, BEN);
  assert.equal(r.status, 200, r.text);
  assert.equal(don(w, ttXn).booker_party_id, BEN);
});

test("lưới còn (trigger 0228 KHÔNG gỡ): cổng máy chủ chặn TRƯỚC ⇒ mã cho_hau_kiem (lưới mà phải chặn thì mã là cho_hau_kiem_csdl)", async () => {
  const w = dung({ luoi: true });
  await hanMuc(w);
  await hanMuc(w, BEN2);
  const ts = await nhap(w, A, { term: "CREDIT" });
  const ck = await nhap(w, A, { checkin: true });
  const tsXn = await nhap(w, A, { term: "CREDIT", ben: BEN2 });
  const ckXn = await nhap(w, A, { checkin: true, ben: BEN2 });
  for (const id of [tsXn, ckXn]) assert.equal((await xacNhanVP(w, id)).status, 200);
  datDau(w);
  // Gom cả bốn kết quả rồi so MỘT lần: tắt cổng thì câu báo đỏ cho thấy đủ bốn đường lưới bắt được (mã cho_hau_kiem_csdl), không dừng ở đường đầu.
  const kq = [await xacNhanVP(w, ts), await xacNhanVP(w, ck), await doiBen(w, tsXn, BEN), await doiBen(w, ckXn, BEN)];
  assert.deepEqual(kq.map((r) => `${r.status} ${ma(r)}`), Array(4).fill("409 cho_hau_kiem"), "xác nhận Trả sau, xác nhận «Trả lúc check-in», đổi bên đặt hai đơn đã xác nhận");
  for (const r of kq) assert.equal(cau(r), CAU_CHO_HAU_KIEM);
});

test("lưới cơ sở dữ liệu: dấu đặt CHEN giữa lúc cổng đọc và lúc lô ghi (xác nhận, đổi bên đặt) ⇒ trigger 0228 huỷ cả lô, route dịch 409 cho_hau_kiem_csdl (không 500), đơn giữ nguyên", async () => {
  const w = dung({ luoi: true });
  await hanMuc(w);
  await hanMuc(w, BEN2);
  const ts = await nhap(w, A, { term: "CREDIT" });
  const xn = await nhap(w, A, { checkin: true, ben: BEN2 }); // «Trả lúc check-in» đã xác nhận (đơn Trả sau còn nợ thì luật nợ chặn đổi bên trước)
  assert.equal((await xacNhanVP(w, xn)).status, 200);
  const luoi = (r: R, ten: string) => {
    assert.deepEqual([r.status, ma(r)], [409, "cho_hau_kiem_csdl"], `${ten}: ${r.text}`);
    assert.equal(cau(r), CAU_CHO_HAU_KIEM, ten);
  };
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /UPDATE orders SET status = 'confirmed'/.test(x.sql)), () => datDau(w));
  luoi(await xacNhanVP(w, ts), "lô xác nhận");
  assert.equal(don(w, ts).status, "draft", "cả lô huỷ");
  // Lần hai: bên đặt MỚI (hồ sơ thứ ba, chưa dấu lúc cổng đọc) nhận dấu chen giữa.
  const DT3 = "88888888-8888-4888-8888-888888888803";
  seedStaff(w.sqlite, { id: DT3, phone: "0900000023", name: "Đối Tác Ba", perms: ["PARTNER"] });
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /UPDATE orders/.test(x.sql) && /booker_party_id/.test(x.sql)), () => datDau(w, `pty-${DT3}`));
  luoi(await doiBen(w, xn, `pty-${DT3}`), "lô đổi bên đặt");
  assert.equal(don(w, xn).booker_party_id, BEN2, "bên đặt giữ nguyên");
});

test("nối Task 6: gỡ dấu (câu công bố của parties — lô «Đạt») ⇒ đối tác lập và gửi được đơn Trả sau theo dịch vụ", async () => {
  const w = dung({ luoi: true });
  await dauDichVuZA1(w);
  datDau(w);
  chan(await lap(w, DT, { ma: "ZA1", term: "CREDIT" }), CAU_CHO_HAU_KIEM_DOI_TAC, "trước «Đạt»");
  const go = await cauGoDauChoHauKiem(w.env.DB, { partyId: BEN, at: new Date().toISOString(), by: SUP }).run();
  assert.equal(go.meta.changes, 1, "gỡ đúng một dấu");
  const id = await nhap(w, DT, { ma: "ZA1", term: "CREDIT" });
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: DT, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.deepEqual({ ...w.q("SELECT status, payment_term, credit_basis FROM orders WHERE id = ?", id)[0] }, { status: "confirmed", payment_term: "CREDIT", credit_basis: "SERVICE" });
});

test("con-duoc-dung (form): choHauKiem đúng cho bên đặt chờ hậu kiểm, sai cho bên khác; đối tác bị ép về hồ sơ của mình", async () => {
  const w = dung();
  datDau(w);
  const toi = await w.call("GET", "/api/tra-sau/con-duoc-dung", { as: DT });
  assert.equal(toi.status, 200, toi.text);
  assert.equal(toi.json.choHauKiem, true);
  assert.equal((await w.call("GET", `/api/tra-sau/con-duoc-dung?benDat=${BEN}`, { as: A })).json.choHauKiem, true, "văn phòng chọn bên đặt chờ hậu kiểm");
  assert.equal((await w.call("GET", `/api/tra-sau/con-duoc-dung?benDat=${BEN2}`, { as: A })).json.choHauKiem, false);
  assert.equal((await w.call("GET", "/api/tra-sau/con-duoc-dung", { as: A })).json.choHauKiem, false, "chưa chọn bên đặt");
});

test("con-duoc-dung (siết quyền xem, phán quyết điều phối D5): người không giữ `party.view` và không phải Đối tác (Thực tập) hỏi bên đặt đang chờ hậu kiểm ⇒ choHauKiem false; Bán hàng (có party.view) vẫn thấy", async () => {
  const w = dung();
  datDau(w);
  const tt = await w.call("GET", `/api/tra-sau/con-duoc-dung?benDat=${BEN}`, { as: INTERN });
  assert.equal(tt.status, 200, tt.text);
  assert.equal(tt.json.choHauKiem, false, "Thực tập không được thấy dấu chờ hậu kiểm của bên đặt khác (ADR-0257 Đ4.1: tên, trạng thái hồ sơ chỉ với party.view)");
  assert.equal((await w.call("GET", `/api/tra-sau/con-duoc-dung?benDat=${BEN}`, { as: A })).json.choHauKiem, true, "Bán hàng giữ party.view ⇒ thấy");
  assert.equal((await w.call("GET", "/api/tra-sau/con-duoc-dung", { as: DT })).json.choHauKiem, true, "Đối tác thấy trạng thái của chính mình");
});

test("(9) `ord_checkin_payment` sau xác nhận không sống: chèn dòng bật vào đơn đã xác nhận bị trigger 0187 chặn (không cần trigger riêng cho dấu chờ hậu kiểm)", async () => {
  const w = dung({ luoi: true });
  const id = await nhap(w, A);
  assert.equal((await xacNhanVP(w, id)).status, 200);
  assert.throws(
    () => w.sqlite.prepare("INSERT INTO ord_checkin_payment (id, order_id, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('x', ?, 1, ?, ?, 's', ?, 's')").run(id, AT0, AT0, AT0),
    /checkin|draft|nháp/i,
  );
});
