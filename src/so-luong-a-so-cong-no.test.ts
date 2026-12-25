// ADR-0283 Đ10, Đ11, Đ13; ADR-0281 (lát L6): Sổ công nợ, chi tiết một bên, bảng kiểm khoá tháng và lệnh «Công ty trả» của đơn theo luật sổ mới. Qua ứng dụng thật (SQLite tạm). Tên là GIẢ.
// `bamChot` bấm bước chốt thật (lát L5).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, DT, HDV, KT, NCC, ORG, SALES, SUP, datMocSo, dichVuDau, donA, donB, dongSo, dung, dvCoPhi, dvMau, loi, ngayVN, nopVaXacNhan, phieuDu, phuTrach, suaSoKhach, thu, xacNhanTienMat, khoanCuoi } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { bamChot, benLaNhaCungCap, congTy, ghiTayMuc, goTrigger, soDu } from "../tests/audit/so-luong-a-chot-tay.mjs";
import { cauTraKhoanNopTruoc } from "./modules/billing/rules.ts";
import { phanLoaiSoMoi } from "./modules/billing/so-moi-rules.ts";

type W = Awaited<ReturnType<typeof dung>>;
const tra = (w: W, id: string, soTien: number, ben: string = BEN, them: object = {}) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: ben, phanBo: [{ orderId: id, soTien }], ...them } });
const hang = async (w: W, ben: string = BEN) => (await w.call("GET", "/api/ledger", { as: KT })).json.soDu.find((x: any) => x.partyId === ben) ?? null;
const tong = async (w: W) => { const j = (await w.call("GET", "/api/ledger", { as: KT })).json; return { giu: j.tongDangGiu, no: j.tongCongTyNo, nopTruoc: j.tongNopTruoc, theoSo: j.tongNoTheoSo }; };
const chiTiet = async (w: W, ben: string = BEN) => { const r = await w.call("GET", `/api/ledger/ben/${ben}`, { as: KT }); assert.equal(r.status, 200, r.text); return r.json; };
/** Các nhóm có đơn, gọn: tên nhóm → [[mã đơn trong hệ thống, số tiền]]. */
const nhom = (c: any) => Object.fromEntries(["dangGiu", "congTyNo", "nopTruoc", "noTheoSo", "khoanPhanDinh"].filter((k) => c[k]?.don.length > 0).map((k) => [k, c[k].don.map((d: any) => [d.orderId, d.soTien])]));
const mo = async (them: object = {}) => { const w = await dung(them); await datMocSo(w); return w; };

test("hàm phân loại: số dương luôn là «nợ theo sổ»; số âm trước chốt là nộp trước, sau chốt hoặc đơn huỷ là công ty nợ", () => {
  const p = (so: number, daHuy = false, daChot = false) => phanLoaiSoMoi({ so, daHuy, daChot });
  assert.deepEqual(p(50_000), { noTheoSo: 50_000, nopTruoc: 0, congTyNo: 0 });
  assert.deepEqual(p(50_000, true), { noTheoSo: 50_000, nopTruoc: 0, congTyNo: 0 });
  assert.deepEqual(p(-997_500), { noTheoSo: 0, nopTruoc: 997_500, congTyNo: 0 });
  assert.deepEqual(p(-997_500, true), { noTheoSo: 0, nopTruoc: 0, congTyNo: 997_500 });
  assert.deepEqual(p(-50_000, false, true), { noTheoSo: 0, nopTruoc: 0, congTyNo: 50_000 });
  assert.deepEqual(p(0, false, true), { noTheoSo: 0, nopTruoc: 0, congTyNo: 0 });
});

test("ca có phí (B 3.2): phí chưa nộp nằm ở «Đối tác nợ theo sổ», không ở «đang giữ»; nộp đủ thì «Nộp trước 900.000»; chốt xong hết hàng", async () => {
  const w = await mo({ phi: true, tyLeBp: 1000 });
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  const h = await hang(w);
  assert.deepEqual([h.dangGiu, h.nopTruoc, h.soMoi], [0, undefined, { dangGiu: 0, congTyNo: 0, noTheoSo: 50_000 }]);
  assert.deepEqual(await tong(w), { giu: 0, no: 0, nopTruoc: 0, theoSo: 50_000 });
  const c = await chiTiet(w);
  assert.deepEqual(nhom(c), { noTheoSo: [[id, 50_000]] });
  assert.deepEqual([c.lech, c.soDu, c.noTheoSo.don[0].trangThai], [0, 50_000, "Đã xác nhận"]);
  await nopVaXacNhan(w, id, "b", 950_000);
  assert.deepEqual([(await hang(w)).nopTruoc, (await hang(w)).soMoi, await tong(w)], [900_000, undefined, { giu: 0, no: 0, nopTruoc: 900_000, theoSo: 0 }]);
  assert.deepEqual([nhom(await chiTiet(w)), (await chiTiet(w)).lech], [{ nopTruoc: [[id, 900_000]] }, 0]);
  await bamChot(w, id);
  assert.equal(await hang(w), null);
});

test("B 3.3: hướng dẫn viên thu hộ quá số nợ ⇒ sau chốt «Công ty nợ 50.000»; «Công ty trả» 50.000 đưa sổ về 0; quá trần thì từ chối; ghi số chứng từ vào phiếu và nhật ký", async () => {
  const w = await mo({ phi: true, tyLeBp: 1000 });
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 1_000_000, "toi")).status, 201);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.deepEqual(await bamChot(w, id), { nghiaVu: 900_000, thuHo: 1_000_000 });
  assert.equal(soDu(w, id, BEN), -50_000);
  const c = await chiTiet(w);
  assert.deepEqual(nhom(c), { congTyNo: [[id, 50_000]] });
  assert.equal(c.congTyNo.don[0].traDuoc, 50_000, "trần của nút, máy chủ tính");
  assert.deepEqual((await hang(w)).soMoi, { dangGiu: 0, congTyNo: 50_000, noTheoSo: 0 });
  assert.equal((await tong(w)).no, 50_000);
  assert.deepEqual((await chiTiet(w, `pty-${HDV}`)).dangGiu.don.map((d: any) => d.soTien), [1_000_000], "người cầm tiền mặt vẫn ở nhóm đang giữ");
  const hdv = await hang(w, `pty-${HDV}`);
  assert.deepEqual([hdv.dangGiu, hdv.soMoi], [1_000_000, undefined], "danh sách cũng vậy");
  assert.equal(loi(await tra(w, id, 50_001)).ma, "settlement_exceeds_owed");
  for (const as of [SALES, HDV, ADM, DT]) assert.equal((await w.call("POST", "/api/ledger/settlements", { as, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: 50_000 }] } })).status, 403, "quyền không đổi");
  const r = await tra(w, id, 50_000, BEN, { ghiChu: "Số chứng từ: PC-12/26" });
  assert.equal(r.status, 201, r.text);
  assert.equal(soDu(w, id, BEN), 0);
  assert.equal(w.q("SELECT reason AS r FROM bil_posting WHERE kind_code = 'SETTLEMENT'").at(-1)!.r, "Số chứng từ: PC-12/26");
  assert.match(String(w.q("SELECT detail AS d FROM audit_log WHERE action = 'ledger_settlement' ORDER BY rowid DESC LIMIT 1")[0].d), /^công ty trả · 1 đơn · Số chứng từ: PC-12\/26$/);
  assert.equal(await hang(w), null);
});

test("B 3.4 và C ví dụ 4: huỷ sau khi đối tác đã nộp 997.500 ⇒ «Công ty nợ 997.500», trả được; không đòi 500.000 khách đưa đối tác; đơn không vào «Đơn huỷ giữ cọc»", async () => {
  const w = await mo();
  const id = await donA(w, { declaredDeposit: 500_000 });
  await nopVaXacNhan(w, id, "a", 997_500);
  assert.deepEqual(loi(await tra(w, id, 997_500)), { status: 409, ma: "tra_khoan_nop_truoc", cau: cauTraKhoanNopTruoc(String(w.q("SELECT order_code AS m FROM orders WHERE id = ?", id)[0].m), "997.500 ₫") });
  const h = await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(h.status, 200, h.text);
  const c = await chiTiet(w);
  assert.deepEqual([nhom(c), c.congTyNo.don[0].traDuoc, c.congTyNo.don[0].daHuy, c.lech], [{ congTyNo: [[id, 997_500]] }, 997_500, true, 0]);
  const coc = (await w.call("GET", "/api/ledger/coc", { as: KT })).json;
  assert.deepEqual([coc.donHuyGiuCoc, coc.conNguoiGiu], [[], []]);
  assert.equal((await tra(w, id, 997_500)).status, 201);
  assert.deepEqual([soDu(w, id, BEN), await hang(w)], [0, null]);
  assert.equal(dongSo(w, id).some((d: any) => d.so === 500_000), false, "số khách đưa đối tác không thành dòng sổ nào");
});

test("đơn huỷ: tiền hướng dẫn viên đã thu của khách giữ luật đơn huỷ hiện có, chỉ đúng số đó nằm ở «Đơn huỷ giữ cọc»", async () => {
  const w = await mo();
  const id = await donB(w, { declaredDeposit: 500_000 });
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 300_000, "toi")).status, 201);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  const coc = (await w.call("GET", "/api/ledger/coc", { as: KT })).json;
  assert.deepEqual(coc.donHuyGiuCoc.map((d: any) => [d.orderId, d.conGiu]), [[id, 300_000]]);
  assert.equal(await hang(w), null, "đối tác không nợ, không giữ gì");
});

test("B 3.5: bớt khách sau khi nộp đủ ⇒ trước chốt vẫn «Nộp trước 997.500», lệnh trả bị từ chối bằng câu của ADR-0281; sau chốt «Công ty nợ 498.750», trả được", async () => {
  const w = await mo();
  const id = await donA(w);
  await nopVaXacNhan(w, id, "a", 997_500);
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
  assert.equal((await hang(w)).nopTruoc, 997_500);
  for (const so of [1, 498_750]) assert.equal(loi(await tra(w, id, so)).ma, "tra_khoan_nop_truoc");
  assert.deepEqual(await bamChot(w, id), { nghiaVu: 498_750, thuHo: 0 });
  assert.deepEqual(nhom(await chiTiet(w)), { congTyNo: [[id, 498_750]] });
  assert.equal((await tra(w, id, 498_750)).status, 201);
  assert.equal(soDu(w, id, BEN), 0);
});

test("trước chốt, mọi số Công ty nợ bên đặt ở đơn luật mới đều là nộp trước, kể cả phần không mang dấu nộp (yêu cầu điều chỉnh); đơn luật cũ giữ ADR-0281", async () => {
  const w = await dung();
  const cu = await donB(w);
  await datMocSo(w);
  const id = await donB(w);
  const dc = async (don: string) => {
    const y = await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: don, benNo: congTy(w), benDuocNo: BEN, soTien: 100_000, loaiDong: "REFUND", lyDo: "Nhận hộ khoản hoàn của khách" } });
    assert.equal(y.status, 201, y.text);
    assert.equal((await w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as: "45454545-4545-4545-8545-454545454545" })).status, 201);
  };
  await dc(cu); await dc(id);
  assert.deepEqual(nhom(await chiTiet(w)), { congTyNo: [[cu, 100_000]], nopTruoc: [[id, 100_000]] });
  assert.equal((await chiTiet(w)).congTyNo.don[0].traDuoc, undefined, "đơn luật cũ không có nút");
  assert.equal(loi(await tra(w, id, 100_000)).ma, "tra_khoan_nop_truoc");
  assert.equal((await tra(w, cu, 100_000)).status, 201);
});

test("G8: đơn luật mới không bù đơn luật cũ của cùng đối tác, và các đơn luật mới không bù nhau; ô tổng cộng từng phía", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  const cu = await donB(w, {}, [dvMau()]);
  assert.equal((await thu(w, cu, KT, 200_000, "ben_dat")).status, 201); // luật cũ: đối tác đang giữ 200.000
  await datMocSo(w);
  const phi = await donB(w, {}, [dvCoPhi(25_000)]); // +50.000 phí
  const nop = await donB(w, {}, [dvMau()]);
  await nopVaXacNhan(w, nop, "b", 945_000); // nộp trước
  const huy = await donB(w, {}, [dvMau()]);
  await nopVaXacNhan(w, huy, "b", 200_000);
  assert.equal((await w.call("POST", `/api/orders/${huy}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  const h = await hang(w);
  assert.deepEqual([h.dangGiu, h.nopTruoc, h.soMoi], [200_000, 945_000, { dangGiu: 200_000, congTyNo: 200_000, noTheoSo: 50_000 }]);
  assert.deepEqual(await tong(w), { giu: 200_000, no: 200_000, nopTruoc: 945_000, theoSo: 50_000 });
  const c = await chiTiet(w);
  assert.deepEqual(nhom(c), { dangGiu: [[cu, 200_000]], congTyNo: [[huy, 200_000]], nopTruoc: [[nop, 945_000]], noTheoSo: [[phi, 50_000]] });
  assert.deepEqual([c.lech, c.soMoi, c.congConLai, c.conLai], [0, h.soMoi, 50_000, 50_000]);
});

test("đơn luật cũ đang làm Công ty nợ đối tác: câu gộp đủ hai phần công ty nợ, không trừ vào nợ theo sổ của đơn mới", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  const cu = await donB(w);
  goTrigger(w, ["bil_debt_line", "bil_posting"], () => { // số dư âm ở đơn cũ (hoa hồng còn phải trả), dựng thẳng
    const pid = crypto.randomUUID();
    w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES (?, 'ADJUSTMENT', ?, ?, ?, ?)").run(pid, cu, ngayVN(0), "2026-12-25T00:00:00.000Z", "2026-12-25T00:00:00.000Z");
    w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at) VALUES (?, ?, ?, ?, 70000, 'REFUND', ?, ?, ?)").run(crypto.randomUUID(), pid, congTy(w), BEN, cu, "2026-12-25T00:00:00.000Z", "2026-12-25T00:00:00.000Z");
  });
  await datMocSo(w);
  await donB(w, {}, [dvCoPhi(25_000)]);
  assert.deepEqual((await hang(w)).soMoi, { dangGiu: 0, congTyNo: 70_000, noTheoSo: 50_000 });
  assert.deepEqual(await tong(w), { giu: 0, no: 70_000, nopTruoc: 0, theoSo: 50_000 });
});

test("đổi sang đối tác khác sau khi đã nộp: khoản nộp của đối tác CŨ vẫn là nộp trước của họ, sau chốt là công ty nợ và trả được; không bù đơn khác", async () => {
  const w = await mo();
  const id = await donB(w);
  await nopVaXacNhan(w, id, "b", 997_500);
  const r = await w.call("PUT", `/api/orders/${id}/booker`, { as: SALES, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: ORG, expectedUpdatedAt: w.q("SELECT updated_at AS u FROM orders WHERE id = ?", id)[0].u } });
  assert.equal(r.status, 200, r.text);
  assert.equal((await hang(w)).nopTruoc, 997_500);
  assert.equal(loi(await tra(w, id, 1)).ma, "tra_khoan_nop_truoc");
  await assert.rejects(bamChot(w, id), /Đối tác còn nợ Tour Đảo 997\.500 ₫/, "tiền của đối tác cũ không trả hộ nợ của đối tác mới");
  await nopVaXacNhan(w, id, "b", 997_500); // đối tác mới nộp phần của họ
  await bamChot(w, id);
  assert.deepEqual(nhom(await chiTiet(w)), { congTyNo: [[id, 997_500]] });
  assert.equal((await chiTiet(w)).congTyNo.don[0].traDuoc, 997_500, "đối tác cũ cũng có nút");
  assert.equal(soDu(w, id, ORG), 0);
  assert.equal((await tra(w, id, 997_500)).status, 201);
});

const thangTruoc = () => { const d = new Date(Date.now() + 7 * 3600e3); d.setUTCDate(0); return d.toISOString().slice(0, 10); };
const doiNgayPhieu = (w: W, id: string, ngay: string, dk = "") => goTrigger(w, ["bil_posting"], () => w.sqlite.prepare(`UPDATE bil_posting SET occurred_date = ? WHERE id IN (SELECT posting_id FROM bil_debt_line WHERE order_id = ?) ${dk}`).run(ngay, id));

test("bảng kiểm khoá tháng: tách «Nộp trước», «Đối tác nợ theo sổ», «Công ty nợ» của đơn luật mới khỏi «Số dư»; đơn luật cũ giữ nguyên một dòng số dư", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  const cu = await donB(w);
  assert.equal((await thu(w, cu, KT, 200_000, "ben_dat")).status, 201);
  await datMocSo(w);
  const phi = await donB(w, {}, [dvCoPhi(25_000)]);
  const nop = await donB(w);
  await nopVaXacNhan(w, nop, "b", 945_000);
  const ngay = thangTruoc();
  for (const id of [cu, phi, nop]) doiNgayPhieu(w, id, ngay);
  const ky = async () => (await w.call("GET", "/api/ledger/ky", { as: KT })).json.bangKiem.soDuCuoiThang.find((x: any) => x.ten === "Đối Tác Hưởng");
  assert.deepEqual(await ky(), { ten: "Đối Tác Hưởng", soDu: 200_000, nopTruoc: 945_000, noTheoSo: 50_000 });
  // Chốt trong tháng này: cuối tháng trước đơn CHƯA chốt, số vẫn là nộp trước (dòng nghĩa vụ mang ngày tháng này chưa tính).
  await bamChot(w, nop);
  assert.deepEqual(await ky(), { ten: "Đối Tác Hưởng", soDu: 200_000, nopTruoc: 945_000, noTheoSo: 50_000 });
  assert.equal((await hang(w)).nopTruoc, undefined, "Sổ công nợ hôm nay: đơn đã chốt, hết nộp trước");
});

test("bảng kiểm khoá tháng: đơn luật mới huỷ sau cuối tháng vẫn là «Nộp trước» của tháng đó; huỷ trong tháng thì «Công ty nợ»", async () => {
  const w = await mo();
  const id = await donB(w);
  await nopVaXacNhan(w, id, "b", 997_500);
  doiNgayPhieu(w, id, thangTruoc());
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  const ky = async () => (await w.call("GET", "/api/ledger/ky", { as: KT })).json.bangKiem.soDuCuoiThang;
  assert.deepEqual(await ky(), [{ ten: "Đối Tác Hưởng", soDu: 0, nopTruoc: 997_500 }]);
  goTrigger(w, ["ord_cancel_reason"], () => w.sqlite.prepare("UPDATE ord_cancel_reason SET cancelled_date = ? WHERE order_id = ?").run(thangTruoc(), id));
  assert.deepEqual(await ky(), [{ ten: "Đối Tác Hưởng", soDu: 0, congTyNo: 997_500 }]);
});

test("lớp cơ sở dữ liệu: đơn luật mới chưa huỷ, chưa chốt không nhận dòng «trả» cho đối tác ở phiếu quyết toán; dòng nộp, dòng đảo, bên khác, phiếu điều chỉnh, đơn đã chốt, đơn huỷ, đơn luật cũ thì nhận", async () => {
  const w = await dung();
  const cu = await donB(w);
  await datMocSo(w);
  const [moi, chot, huy] = [await donB(w), await donB(w), await donB(w)];
  for (const id of [moi, chot, huy]) await nopVaXacNhan(w, id, "b", 997_500);
  await bamChot(w, chot);
  assert.equal((await w.call("POST", `/api/orders/${huy}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  w.sqlite.exec("DROP TRIGGER bil_debt_line_settlement_no_flip"); // đo riêng lớp mới, không nhờ lưới «không đổi dấu» che hộ
  const at = "2026-12-25T00:00:00.000Z";
  const chen = (id: string, ben: string, { phieu = "SETTLEMENT", nop = false, dao = null as string | null } = {}) => {
    const pid = crypto.randomUUID();
    w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, reason, occurred_date, created_at, created_by, updated_at) VALUES (?, ?, ?, 'thử lớp dữ liệu', ?, ?, 'x', ?)").run(pid, phieu, id, ngayVN(0), at, at);
    const [no, co] = nop ? [congTy(w), ben] : [ben, congTy(w)];
    w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, reverses_line_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'SETTLEMENT', ?, ?, ?, ?)").run(crypto.randomUUID(), pid, no, co, dao ? 1_000 : 1_000, id, dao, at, at);
  };
  assert.throws(() => chen(moi, BEN), /tra_truoc_chot/);
  chen(moi, BEN, { nop: true });
  const goc = String(w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND amount = 1000", moi)[0].id);
  chen(moi, BEN, { dao: goc }); // dòng đảo, kể cả trong phiếu quyết toán
  chen(moi, BEN, { phieu: "REFUND" }); // cùng dòng ở phiếu loại khác (đường điều chỉnh hai người ghi phiếu ADJUSTMENT) không thuộc lớp này
  chen(moi, NCC);
  chen(chot, BEN); chen(huy, BEN); chen(cu, BEN);
  assert.throws(() => goTrigger(w, ["orders"], () => { w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(ORG, moi); chen(moi, BEN); }), /tra_truoc_chot/, "đối tác cũ đã nộp cũng vậy");
});

test("đơn luật mới đã chốt bị xoá vào Thùng rác: chi tiết đối tác giữ số, ghi «Đơn đã xoá», không còn nút trả", async () => {
  const w = await mo();
  const id = await donA(w);
  await nopVaXacNhan(w, id, "a", 997_500);
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
  await bamChot(w, id);
  const dong = async () => { const d = (await chiTiet(w)).congTyNo.don[0]; return [d.orderId, d.soTien, d.trangThai, d.traDuoc]; };
  const truoc = await dong();
  assert.deepEqual([truoc[1], truoc[3]], [498_750, 498_750]);
  const xoa = await w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn, xoá thử" } });
  assert.equal(xoa.status, 200, xoa.text);
  assert.deepEqual(await dong(), [id, 498_750, "Đơn đã xoá", undefined]);
});

// ---- Chỗ gặp nhau của lát 5 (Phiếu sau chốt không trừ giá vốn) và lát 6 (nút «Công ty trả» đọc số dư sổ) ----
const soPhieu = async (w: W, id: string) => { const p = await phieuDu(w, id); return [p.tong, p.daThu, p.daTraLai ?? 0, p.conLai]; };
test("bên đặt cũng là nhà cung cấp: sau chốt Sổ công nợ và trần nút «Công ty trả» gồm cả giá vốn; trả từng phần rồi trả hết, Phiếu không nhảy, trả quá thì từ chối", async () => {
  const w = await dung();
  await benLaNhaCungCap(w);
  await datMocSo(w);
  const id = await donB(w);
  await ghiTayMuc(w, id);
  await nopVaXacNhan(w, id, "b", 997_500);
  assert.equal(loi(await tra(w, id, 1)).ma, "tra_khoan_nop_truoc", "trước chốt chưa có giá vốn trên sổ, tiền nộp trước không trả bằng nút");
  assert.deepEqual(await bamChot(w, id), { nghiaVu: 997_500, thuHo: 0 });
  const xem = async () => { const c = await chiTiet(w); return [nhom(c), c.congTyNo.don[0]?.traDuoc, c.lech, (await hang(w))?.soMoi, await soPhieu(w, id)]; };
  const PHIEU = [997_500, 997_500, 0, 0];
  assert.deepEqual(await xem(), [{ congTyNo: [[id, 840_000]] }, 840_000, 0, { dangGiu: 0, congTyNo: 840_000, noTheoSo: 0 }, PHIEU]);
  assert.equal(loi(await tra(w, id, 840_001)).ma, "settlement_exceeds_owed");
  assert.equal((await tra(w, id, 300_000)).status, 201);
  assert.deepEqual(await xem(), [{ congTyNo: [[id, 540_000]] }, 540_000, 0, { dangGiu: 0, congTyNo: 540_000, noTheoSo: 0 }, PHIEU]);
  assert.equal((await tra(w, id, 540_000)).status, 201);
  assert.deepEqual([await hang(w), await soPhieu(w, id), soDu(w, id, BEN)], [null, PHIEU, 0]);
});
test("bên đặt cũng là nhà cung cấp, bớt khách sau khi nộp đủ: trần nút là tổng hai món; trả hết một lần thì Phiếu về 0, không thành đối tác nợ", async () => {
  const w = await dung();
  await benLaNhaCungCap(w);
  await datMocSo(w);
  const id = await donB(w);
  await ghiTayMuc(w, id);
  await nopVaXacNhan(w, id, "b", 997_500);
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
  assert.deepEqual(await bamChot(w, id), { nghiaVu: 498_750, thuHo: 0 });
  assert.deepEqual([(await chiTiet(w)).congTyNo.don[0].traDuoc, await soPhieu(w, id)], [498_750 + 420_000, [498_750, 997_500, 0, -498_750]]);
  assert.equal((await tra(w, id, 918_750)).status, 201);
  assert.deepEqual([await hang(w), await soPhieu(w, id)], [null, [498_750, 997_500, 498_750, 0]]);
});
