// ADR-0284 Đ8 mục 5 (chuyển cọc vào đơn luật mới đã có số khách trả đối tác) và ADR-0283 Đ1 với lệnh gộp hồ sơ (Q5 của sổ điều phối) — lát L6. Qua ứng dụng thật. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, HDV, KT, SALES, SUP, datMocSo, dauSo, demGhi, donB, dung, dvMau, loi, ngayVN, thu } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { app } from "../tests/audit/harness.mjs";
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";

type W = Awaited<ReturnType<typeof dung>>;
const TU_CHOI = { status: 409, ma: "coc_target_has_declared_deposit", cau: CHU_SO_MOI.chuyenCocDonCoTienKhach };
const maDon = (w: W, id: string) => String(w.q("SELECT order_code AS m FROM orders WHERE id = ?", id)[0].m);
/** Đơn cũ đã huỷ, hướng dẫn viên đang cầm 200.000 ₫; đơn nhận luật mới với số khách đã trả đối tác `k`. */
async function dungCoc(w: W, k: number) {
  const cu = await donB(w);
  assert.equal((await thu(w, cu, KT, 200_000, { partyId: `pty-${HDV}` })).status, 201);
  await datMocSo(w);
  assert.equal((await w.call("POST", `/api/orders/${cu}/status`, { as: ADM, body: { status: "cancelled", lyDo: "SAI_THONG_TIN" } })).status, 200);
  const nhan = await donB(w, { declaredDeposit: k });
  assert.equal(dauSo(w, nhan), 1);
  return { cu, nhan };
}
const duyetChuyen = (w: W, cu: string, nhan: string) => w.call("POST", `/api/orders/${cu}/coc/duyet`, { as: ADM, body: { loai: "chuyen", soTien: 200_000, lyDo: "Lập lại đơn cho khách", donNhan: maDon(w, nhan) } });
const chuyen = (w: W, cu: string, duyetId: string) => w.call("POST", `/api/orders/${cu}/coc/chuyen`, { as: KT, body: { duyetId, soTien: 200_000, nguoiGiu: { partyId: `pty-${HDV}` }, ngayPhatSinh: ngayVN(0) } });

test("duyệt chuyển cọc vào đơn luật mới đã có số khách trả đối tác ⇒ 409 bằng câu rõ, không ghi gì; số đó bằng 0 thì được", async () => {
  const w = await dung();
  const { cu, nhan } = await dungCoc(w, 500_000);
  assert.deepEqual(loi(await duyetChuyen(w, cu, nhan)), TU_CHOI);
  assert.equal(w.q("SELECT count(*) AS n FROM bil_deposit_approval")[0].n, 0);
  const w2 = await dung();
  const y = await dungCoc(w2, 0);
  const d = await duyetChuyen(w2, y.cu, y.nhan);
  assert.equal(d.status, 201, d.text);
  assert.equal((await chuyen(w2, y.cu, d.json.duyetId)).status, 201);
});

test("số khách trả đối tác được ghi SAU khi duyệt ⇒ lệnh chuyển bị từ chối, cả hai đơn không ghi gì; đưa số về 0 thì chuyển được", async () => {
  const w = await dung();
  const { cu, nhan } = await dungCoc(w, 0);
  const d = await duyetChuyen(w, cu, nhan);
  const datK = (k: number) => w.call("PUT", `/api/orders/${nhan}/tien-khach`, { as: SALES, body: { declaredDeposit: k, expectedUpdatedAt: w.q("SELECT updated_at AS u FROM orders WHERE id = ?", nhan)[0].u } });
  assert.equal((await datK(300_000)).status, 200);
  const truoc = [demGhi(w, cu), demGhi(w, nhan)];
  assert.deepEqual(loi(await chuyen(w, cu, d.json.duyetId)), TU_CHOI);
  assert.deepEqual([demGhi(w, cu), demGhi(w, nhan)], truoc);
  assert.equal((await datK(0)).status, 200);
  assert.equal((await chuyen(w, cu, d.json.duyetId)).status, 201);
});

test("gốc lắp ráp không cấp được số khách trả đối tác ⇒ không đoán: từ chối 503, không ghi gì; đơn nhận luật cũ không hỏi số này", async () => {
  const w = await dung();
  const { cu, nhan } = await dungCoc(w, 0);
  const ai = { staffId: ADM, partyId: `pty-${ADM}`, laKeToan: false, laDoiTac: false, ghiTien: true };
  const raw = { loai: "chuyen", soTien: 200_000, lyDo: "Lập lại đơn cho khách", donNhan: maDon(w, nhan) };
  const kq = await app.ghiDuyet(w.env.DB, { orderId: cu, raw, ai, soKhachTraDoiTac: async () => null });
  assert.deepEqual([kq.ok, (kq as any).res.status], [false, 503]);
  const w2 = await dung();
  const c2 = await donB(w2, {}, [dvMau()]);
  assert.equal((await thu(w2, c2, KT, 200_000, { partyId: `pty-${HDV}` })).status, 201);
  assert.equal((await w2.call("POST", `/api/orders/${c2}/status`, { as: ADM, body: { status: "cancelled", lyDo: "SAI_THONG_TIN" } })).status, 200);
  const n2 = await donB(w2);
  const k2 = await app.ghiDuyet(w2.env.DB, { orderId: c2, raw: { ...raw, donNhan: maDon(w2, n2) }, ai, soKhachTraDoiTac: async () => { throw new Error("không được hỏi"); } });
  assert.equal(k2.ok, true);
});

// ---- Gộp hồ sơ ----
const A = "eee00000-0000-4000-8000-0000000000a1"; const B = "eee00000-0000-4000-8000-0000000000b1"; const AT = "2026-10-01T00:00:00.000Z";
const vaiMo = (w: W, id: string) => w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(`r-${id}`, id, AT, AT);
const thoiVai = (w: W, id: string) => w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-10-02' WHERE party_id = ?").run(id);
/** Hai hồ sơ cá nhân; `A` là đối tác lúc xác nhận đơn rồi thôi vai (luật gộp đòi hồ sơ phụ thôi vai trước). */
function haiHoSo(w: W) {
  for (const [id, ten] of [[A, "Trần Phụ"], [B, "Trần Chính"]]) {
    w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, ten, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, AT, AT);
  }
  vaiMo(w, A);
}
const gop = (w: W) => w.call("POST", `/api/parties/${A}/merge`, { as: SUP, body: { intoPartyId: B, xacNhan: "Trần Phụ" } });
const xemGop = async (w: W) => (await w.call("POST", `/api/parties/${A}/merge/preview`, { as: SUP, body: { intoPartyId: B } })).json.chan;
const benDat = (w: W, id: string) => w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", id)[0].b;

test("gộp hồ sơ đứng tên đơn luật mới vào hồ sơ KHÔNG phải đối tác ⇒ chặn ở xem trước và ở lệnh, nêu mã đơn; hồ sơ chính là đối tác thì gộp được", async () => {
  const w = await dung();
  haiHoSo(w);
  await datMocSo(w);
  const id = await donB(w, {}, [dvMau()], A);
  assert.equal(dauSo(w, id), 1);
  thoiVai(w, A);
  const cau = CHU_SO_MOI.gopCanDoiTac(maDon(w, id));
  assert.deepEqual(await xemGop(w), [{ code: "merge_so_moi_can_doi_tac", message: cau }]);
  assert.deepEqual(loi(await gop(w)), { status: 409, ma: "merge_so_moi_can_doi_tac", cau });
  assert.equal(benDat(w, id), A);
  vaiMo(w, B);
  assert.deepEqual(await xemGop(w), []);
  assert.equal((await gop(w)).status, 200);
  assert.deepEqual([benDat(w, id), dauSo(w, id)], [B, 1]);
});

test("hồ sơ chính thôi vai đối tác chen giữa lúc kiểm và lúc ghi ⇒ cả lô gộp lui, không đơn nào đổi", async () => {
  const w = await dung();
  haiHoSo(w); vaiMo(w, B);
  await datMocSo(w);
  const id = await donB(w, {}, [dvMau()], A);
  thoiVai(w, A);
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /UPDATE orders SET booker_party_id/.test(x.sql)), () => thoiVai(w, B));
  const r = await gop(w);
  assert.equal(r.status, 409, r.text);
  assert.deepEqual([benDat(w, id), w.q("SELECT merged_into_id AS m FROM pty_party WHERE id = ?", A)[0].m], [A, null]);
});

test("gộp khi hồ sơ phụ chỉ có đơn luật cũ, hoặc đơn luật mới đã huỷ: không đổi so với trước", async () => {
  const w = await dung();
  haiHoSo(w);
  const cu = await donB(w, {}, [dvMau()], A);
  await datMocSo(w);
  const huy = await donB(w, {}, [dvMau()], A);
  assert.equal((await w.call("POST", `/api/orders/${huy}/status`, { as: ADM, body: { status: "cancelled", lyDo: "SAI_THONG_TIN" } })).status, 200);
  thoiVai(w, A);
  const r = await gop(w);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([benDat(w, cu), benDat(w, huy)], [B, A]);
});
