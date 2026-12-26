// Mục «Công nợ với Tour Đảo» của đối tác trên nền cách ghi sổ mới (bản 3.124; ADR-0282, 0283, 0287, 0288). `theKhopPhieu` đã so mục với thẻ và Phiếu ở mọi bước của mọi bài dùng nó; bài này
// khoá số cứng (đáp án tính tay) cho đối tác lẫn đơn cũ và đơn mới, từng loại khoản chờ, người của tổ chức đang giữ tiền và đơn đã xoá hẳn. Qua ứng dụng thật (SQLite tạm).
// Đơn mẫu: 2 khách × 525.000 = 1.050.000 ₫, hoa hồng 5 % ⇒ đối tác phải trả 997.500 ₫. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { DT, HDV, QL, SUP, TV, datMocSo, dauSo, donA, donB, donC, dung, dvMau, ghiThay, khoanCuoi, ngayVN, phuTrach, thu, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { theKhopPhieu } from "../tests/audit/the-doi-tac-no-khop-phieu.mjs";
import { hashPin } from "./modules/staff/password.ts";

type W = Awaited<ReturnType<typeof dung>>;
const ok = (r: any) => { assert.ok(r.status < 300, r.text); return r; };
const muc = async (w: W, as: string) => ok(await w.call("GET", "/api/cong-no/cua-toi", { as }));
const nhom = async (w: W, as: string, i = 0) => (await muc(w, as)).json.nhom[i];
const tom = (g: any) => ({ phaiTra: g.phaiTra, canTraLai: g.canTraLai, choXacNhan: g.choXacNhan, soDon: g.don.length });
const dvHomNay = () => ({ ...dvMau(), departDate: ngayVN(0) });

test("đối tác lẫn đơn cách cũ và đơn cách ghi sổ mới: một tổng; tiền mặt nhân viên thu làm đơn cũ giảm nợ ngay, đơn mới thì vẫn nợ đủ kèm phần chờ Kế toán (ADR-0287)", async () => {
  const w = await dung();
  const cu = await donB(w, {}, [dvHomNay()]);
  await datMocSo(w);
  const moi = await donB(w, {}, [dvHomNay()]);
  assert.deepEqual([dauSo(w, cu), dauSo(w, moi)], [0, 1], "chống bài rỗng: hai cách ghi sổ");
  for (const id of [cu, moi]) { phuTrach(w, id); ok(await thu(w, id, HDV, 550_000, "toi")); }
  await theKhopPhieu(w);
  assert.deepEqual(tom(await nhom(w, DT)), { phaiTra: 447_500 + 997_500, canTraLai: 0, choXacNhan: 550_000, soDon: 2 });
  ok(await ghiThay(w, moi, 200_000, 0));
  await theKhopPhieu(w);
  assert.equal((await nhom(w, DT)).choXacNhan, 750_000, "tiền mặt chờ và khoản nộp chờ cộng lại, mỗi khoản một lần");
  ok(await xacNhanTienMat(w, khoanCuoi(w, moi)));
  await theKhopPhieu(w);
  assert.deepEqual(tom(await nhom(w, DT)), { phaiTra: 447_500 + 447_500, canTraLai: 0, choXacNhan: 200_000, soDon: 2 });
});

test("«Công ty thu» còn chờ đối chiếu tính là chờ; nhân viên thu dư ở một đơn thì «cần trả lại» đứng riêng, không trừ vào đơn khác", async () => {
  const w = await dung();
  const no = await donA(w);
  ok(await thu(w, no, DT, 300_000, "cong_ty"));
  const du = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, du);
  ok(await thu(w, du, HDV, 1_050_000, "toi"));
  await theKhopPhieu(w);
  assert.deepEqual(tom(await nhom(w, DT)), { phaiTra: 997_500, canTraLai: 52_500, choXacNhan: 300_000, soDon: 2 });
});

test("người của tổ chức đang giữ tiền khách: người quản lý thấy số tiền (không tên, không mã); thành viên không nhận con số đó", async () => {
  const w = await dung();
  const id = await donC(w, TV);
  ok(await thu(w, id, TV, 510_000, "toi"));
  await theKhopPhieu(w);
  const [ql, tv] = [await muc(w, QL), await muc(w, TV)];
  assert.deepEqual([ql.json.nhom[0].phaiTra, ql.json.nhom[0].don[0].nguoiDoiTacGiu], [997_500, 510_000]);
  assert.deepEqual([tv.json.nhom[0].chiDonToiLap, tv.json.nhom[0].phaiTra, tv.json.nhom[0].don.map((d: any) => d.orderId)], [true, 997_500, [id]]);
  assert.doesNotMatch(tv.text, /nguoiDoiTacGiu|510000|487500/);
  for (const r of [ql, tv]) assert.ok(!r.text.includes(QL) && !r.text.includes("Quang Quản Lý") && !r.text.includes("Tú Thành Viên") && !r.text.includes(TV), "không mã, không tên ai");
});

test("đơn đã xoá hẳn (ADR-0288) không còn trong mục; đơn còn lại không đổi", async () => {
  const w = await dung();
  const pin = "246810";
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(await hashPin(pin));
  const [a, b] = [await donA(w), await donA(w)];
  const truoc = (await nhom(w, DT)).don.find((d: any) => d.orderId === b);
  ok(await w.call("POST", `/api/orders/${a}/xoa`, { as: SUP, body: { lyDo: "Đơn thử" } }));
  ok(await w.call("POST", "/api/orders/xoa-han", { as: SUP, body: { ids: [a], lyDo: "Dọn đơn thử", pin, xacNhanChungTu: true } }));
  await theKhopPhieu(w);
  const g = await nhom(w, DT);
  assert.deepEqual([g.phaiTra, g.don], [997_500, [truoc]]);
});
