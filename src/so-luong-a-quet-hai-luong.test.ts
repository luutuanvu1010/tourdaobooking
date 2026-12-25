// Bài quét của lát L7 (trang ghép 24/12/2026 mục 4 điểm 3; ADR-0283 Đ1, Đ6; ADR-0284 Đ6 mục 6): số nợ, cửa mở vé, hạn mức trả sau, «Hoàn thành» không đọc hai số của khách (K = khách đã trả đối tác,
// X = nhờ thu hộ); lệnh chốt chỉ nhận số còn phải thu hộ R do gốc lắp ráp tiêm; dấu luật sổ hỏi qua một hàm thuần. Hai lớp: quét chữ trong mã, và đổi thẳng K, X trong cơ sở dữ liệu rồi so kết quả.
// Bài sẵn có không chép lại ở đây: `billing` không nhắc tên cột (cuối src/so-luong-a-tien-khach.test.ts), cột dấu chỉ ở tệp đã khai (src/shared/so-luong-a.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, HDV, KT, capHanMuc, datMocSo, donB, dung, ghiThay, khoiVe, manHanMuc, ngayVN, phieu, phieuDu, phuTrach, thu, tienVe, xacNhanNop } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { DA_GHEP } from "../tests/audit/so-luong-a-ghep.mjs";

const GOC = new URL("../", import.meta.url);
const boChuThich = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1 ");
/** Mọi tệp mã chạy thật (không bài kiểm), đã bỏ chú thích. */
const TEP = new Map<string, string>();
const nap = (thuMuc: string): void => {
  for (const e of readdirSync(new URL(`${thuMuc}/`, GOC), { withFileTypes: true })) {
    const p = `${thuMuc}/${e.name}`;
    if (e.isDirectory()) nap(p);
    else if (/\.ts$/.test(e.name) && !/\.(test|d)\.ts$/.test(e.name)) TEP.set(p, boChuThich(readFileSync(new URL(p, GOC), "utf8")));
  }
};
nap("src");
nap("web");
const coNhac = (re: RegExp): string[] => [...TEP].filter(([, ma]) => re.test(ma)).map(([p]) => p);

const HAI_SO = /\bdeclared_deposit\b|\bcollect_on_behalf_amount\b|\bdeclaredDeposit\b|\bnhoThuHo\b/;
test("tĩnh: ngoài orders (chủ của hai cột) và receipt (nơi ghép giấy), không module nào nhắc hai số của khách; gốc lắp ráp cũng không", () => {
  const nhac = coNhac(HAI_SO).filter((p) => p.startsWith("src/") && !p.startsWith("src/shared/"));
  assert.ok(nhac.includes("src/modules/orders/repository.ts") && nhac.includes("src/modules/orders/thu-ho.ts"), "chống bài rỗng");
  assert.deepEqual(nhac.filter((p) => !/^src\/modules\/(orders|receipt)\//.test(p)), []);
});

test("tĩnh: hàm trả hai số thô chỉ receipt gọi; billing không nhập khẩu receipt và không lấy hàm nào nhận hai số", () => {
  const goi = coNhac(/\b(haiSoKhachNhieuDon|tienKhachNhieuDon|tienKhachCuaDon)\b/);
  assert.deepEqual(goi.sort(), ["src/index.ts", "src/modules/orders/chang-hanh-khach-repo.ts", "src/modules/orders/index.ts", "src/modules/receipt/index.ts", "src/modules/receipt/tien-khach.ts"]);
  // Gốc lắp ráp chỉ lấy số K cho MỘT ô tiêm: chặn chuyển cọc vào đơn đã có K (ADR-0283 Đ2 lệnh 3, ADR-0284 Đ8 mục 5); trong billing chỉ hai route chuyển cọc nhận ô đó.
  assert.match(TEP.get("src/index.ts")!, /soKhachTraDoiTac: async \(env, orderId\) => \(await haiSoKhachNhieuDon\(env\.DB, \[orderId\]\)\)\.get\(orderId\)\?\.k \?\? 0,/);
  assert.equal([...TEP.get("src/index.ts")!.matchAll(/\bhaiSoKhachNhieuDon\(/g)].length, 1);
  assert.deepEqual(coNhac(/\bsoKhachTraDoiTac\b/).sort(), ["src/index.ts", "src/modules/billing/coc.ts", "src/modules/billing/index.ts", "src/shared/router.ts"]);
  assert.deepEqual([...routeCua(TEP.get("src/modules/billing/index.ts")!)].filter(([, than]) => /\bsoKhachTraDoiTac\b/.test(than)).map(([k]) => k).sort(), ["POST /api/orders/:id/coc/chuyen", "POST /api/orders/:id/coc/duyet"]);
  const billing = [...TEP].filter(([p]) => p.startsWith("src/modules/billing/"));
  assert.ok(billing.length > 20, "chống bài rỗng");
  for (const [p, ma] of billing) {
    assert.doesNotMatch(ma, /from "[^"]*(\/receipt|shared\/tien-khach|shared\/thu-ho-form)(\.ts)?(\/[^"]*)?"/, p);
    assert.doesNotMatch(ma, /import \{[^}]*\} from "[^"]*shared\/can-thu-khach(\.ts)?"/, `${p}: từ tệp luật của số cần thu, billing chỉ được lấy KIỂU (import type)`);
  }
});

/** Các route của một tệp mã: «METHOD đường» → thân. */
const routeCua = (ma: string): Map<string, string> => {
  const manh = ma.split(/\broute\(\s*"(?=[A-Z]+",)/).slice(1);
  return new Map(manh.map((m) => { const k = /^([A-Z]+)",\s*"([^"]+)"/.exec(m)!; return [`${k[1]} ${k[2]}`, m]; }));
};
test("tĩnh: số còn phải thu hộ R đi một đường — receipt tính, gốc lắp ráp tiêm, chỉ màn quét vé (chọn câu), trang tiền của đơn và lệnh chốt hỏi", () => {
  const TEN = /\bsoCanThuKhach\b/;
  assert.deepEqual(coNhac(TEN).filter((p) => p !== "src/modules/billing/index.ts").sort(), ["src/index.ts", "src/modules/receipt/index.ts", "src/modules/receipt/tien-khach.ts", "src/modules/ve-dien-tu/index.ts", "src/shared/router.ts"]);
  assert.match(TEP.get("src/index.ts")!, /soCanThuKhach: \(env, orderId\) => soCanThuKhach\(env\.DB, orderId\)/);
  const hoi = (tep: string) => [...routeCua(TEP.get(tep)!)].filter(([, than]) => TEN.test(than)).map(([k]) => k).sort();
  assert.deepEqual(hoi("src/modules/ve-dien-tu/index.ts"), ["POST /api/ve/quet"], "cửa mở vé, kho vé không hỏi R");
  // «Hoàn thành», quyết toán, hạn mức trả sau không có mặt. Trước khi ghép L5: billing chưa hỏi R ở đâu.
  assert.deepEqual(hoi("src/modules/billing/index.ts"), DA_GHEP.L5 ? ["GET /api/orders/:id/payments", "POST /api/orders/:id/delivered"] : []);
});

test("tĩnh: view công bố dấu luật sổ chỉ đọc ở một tệp của billing (tệp đó đưa thẳng cột dấu vào hàm thuần)", () => {
  assert.deepEqual(coNhac(/\bv_ord_so_luong_a\b/), ["src/modules/billing/so-luong-a-repo.ts"]);
  assert.match(TEP.get("src/modules/billing/so-luong-a-repo.ts")!, /coSoTuDau\(/);
  // Ba tệp được nhắc cột dấu ngoài hàm thuần không tự so số ở mã TypeScript: chỉ câu SQL dùng `IS 1`, `IS NOT 1`.
  for (const p of coNhac(/\bagent_ledger_basis\b/).filter((x) => x !== "src/shared/so-luong-a.ts")) assert.doesNotMatch(TEP.get(p)!, /agent_ledger_basis\s*(===|!==|==|!=)/, p);
});

test("chạy thật: đổi thẳng K, X trong cơ sở dữ liệu thì Phiếu công nợ, cửa vé, hạn mức, Sổ công nợ, lý do giữ «Hoàn thành» không đổi một đồng", async () => {
  const w = await dung({ checkin: true });
  await datMocSo(w);
  assert.equal((await capHanMuc(w, BEN, 5_000_000)).status, 201);
  const ngay = await donB(w, { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 550_000 });
  const sau = await donB(w, { paymentTerm: "CREDIT", declaredDeposit: 500_000 });
  for (const id of [ngay, sau]) phuTrach(w, id);
  assert.equal((await thu(w, ngay, HDV, 300_000, "toi")).status, 201);
  const chup = async () => ({
    phieu: [await phieu(w, ngay), await phieu(w, sau)], nop: [(await phieuDu(w, ngay)).nop, (await phieuDu(w, sau)).nop], hanMuc: await manHanMuc(w, BEN),
    ve: [await tienVe(w, ngay), await tienVe(w, sau)], thuDu: [(await khoiVe(w, ngay)).thuDu, (await khoiVe(w, sau)).thuDu],
    so: (await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT })).text,
    hoanThanh: await Promise.all([ngay, sau].map(async (id) => (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.lyDoChuaHoanThanh)),
  });
  const goc = await chup();
  assert.deepEqual([goc.phieu[0]!.conLai, goc.nop[0].nhanVienCho, goc.hanMuc!.dangNo], [997_500, 300_000, 997_500], "chống bài rỗng");
  for (const [k, x] of [[0, 0], [1_050_000, 0], [0, 1_050_000], [1_050_000, 1_050_000]]) {
    w.sqlite.prepare("UPDATE orders SET declared_deposit = ?, collect_on_behalf_amount = ? WHERE id IN (?, ?)").run(k, x, ngay, sau);
    assert.deepEqual(await chup(), goc, `K = ${k}, X = ${x}`);
  }
});

test("chạy thật, sau bước chốt: K bất kỳ, lý do giữ «Hoàn thành» và lệnh «Hoàn thành» không đổi", { todo: DA_GHEP.L5 ? false : "chờ ghép L5" }, async () => {
  if (!DA_GHEP.L5) return;
  for (const k of [0, 1_050_000]) {
    const w = await dung();
    await datMocSo(w);
    const id = await donB(w);
    assert.equal((await ghiThay(w, id, 997_500)).status, 201);
    assert.equal((await xacNhanNop(w, id)).status, 200);
    w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(ngayVN(0), id);
    const chot = await w.call("POST", `/api/orders/${id}/delivered`, { as: KT, body: {} });
    assert.equal(chot.status, 200, chot.text);
    w.sqlite.prepare("UPDATE orders SET declared_deposit = ? WHERE id = ? AND declared_deposit <> ?").run(k, id, k);
    assert.equal((await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.lyDoChuaHoanThanh, null);
    const h = await w.call("POST", `/api/orders/${id}/completed`, { as: KT, body: {} });
    assert.equal(h.status, 200, h.text);
  }
});
