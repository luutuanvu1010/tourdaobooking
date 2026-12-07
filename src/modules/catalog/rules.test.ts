import { test } from "node:test";
import assert from "node:assert/strict";
import { acknowledge, applyOverride, kePhiDonGoc, moTaDoiDichVu, moTaThemDichVu, patchOverride, planSync, summarizePlan, syncGuard, toEffective, type CatalogRecord, type DichVuSoSanh } from "./rules.ts";
import type { CatalogInput, CatalogParse } from "./sheet.ts";

const P = (adult: number, child: number | null = null) => ({ adult, child, senior: null, infant: null });
const N = { child: null, senior: null, infant: null };
const input = (code: string, adult: number, extra: Partial<CatalogInput> = {}): CatalogInput => ({ row: 2, code, name: `Tour ${code}`, unit: "perPax", prices: P(adult), notes: N, ...extra });
const rec = (code: string, adult: number, inSheet = true): CatalogRecord => ({ code, name: `Tour ${code}`, unit: "perPax", prices: P(adult), notes: N, inSheet });
const map = (...r: CatalogRecord[]) => new Map(r.map((x) => [x.code, x]));

test("kế hoạch đồng bộ: thêm / đổi / ẩn / không đổi", () => {
  const plan = planSync(map(rec("A", 100), rec("B", 200), rec("C", 300)), [input("A", 100), input("B", 250), input("D", 400)]);
  assert.deepEqual(plan.added.map((x) => x.code), ["D"]);
  assert.deepEqual(plan.changed.map((x) => x.input.code), ["B"]);
  assert.match(plan.changed[0]!.changes[0]!, /giá người lớn 200 ₫ → 250 ₫/);
  assert.deepEqual(plan.missing, ["C"]);
  assert.equal(plan.unchanged, 1);
});

test("dịch vụ quay lại Sheet được đánh dấu; dịch vụ đã ẩn không bị ẩn lại", () => {
  const plan = planSync(map(rec("A", 100, false), rec("B", 200, false)), [input("A", 100)]);
  assert.deepEqual(plan.changed.map((x) => x.changes), [["quay lại Sheet"]]);
  assert.deepEqual(plan.missing, []); // B đã không còn trong Sheet từ trước
});

test("chỉ đổi số dòng trong Sheet thì không tính là thay đổi", () => {
  const plan = planSync(map(rec("A", 100)), [input("A", 100, { row: 99 })]);
  assert.equal(plan.changed.length, 0);
  assert.equal(plan.unchanged, 1);
});

test("chốt chặn Sheet hỏng", () => {
  const all = map(rec("A", 1), rec("B", 1), rec("C", 1), rec("D", 1), rec("E", 1));
  assert.match(syncGuard(5, planSync(all, []), 0)!, /không còn dịch vụ hợp lệ/);
  assert.match(syncGuard(5, planSync(all, [input("A", 1), input("B", 1)]), 2)!, /ẩn 3\/5/);
  assert.equal(syncGuard(5, planSync(all, [input("A", 1), input("B", 1), input("C", 1), input("D", 1)]), 4), null); // ẩn 1/5: bình thường
  assert.equal(syncGuard(2, planSync(map(rec("A", 1), rec("B", 1)), [input("A", 1)]), 1), null); // danh mục nhỏ: không chặn
  assert.equal(syncGuard(0, planSync(new Map(), []), 0), null); // chưa có gì → lần đầu
});

test("tóm tắt cho nhật ký gọn, không quá dài", () => {
  const many = map(...Array.from({ length: 20 }, (_, i) => rec(`T${i}`, 100)));
  const plan = planSync(many, Array.from({ length: 20 }, (_, i) => input(`T${i}`, 200)));
  const s = summarizePlan(plan);
  assert.match(s, /đổi 20/);
  assert.match(s, /và 14 dịch vụ khác/);
});

test("ghi đè: giá hiệu lực, không xung đột khi Sheet chưa đổi", () => {
  const sheet = P(850000, 595000);
  const ov = patchOverride(sheet, null, { prices: { adult: 800000 } })!;
  assert.deepEqual(ov.prices, { adult: 800000 });
  assert.deepEqual(ov.base, { adult: 850000 });
  const eff = applyOverride(sheet, ov);
  assert.equal(eff.prices.adult, 800000);
  assert.equal(eff.prices.child, 595000); // loại không ghi đè vẫn theo Sheet
  assert.deepEqual(eff.overridden, ["adult"]);
  assert.equal(eff.conflicts.length, 0);
});

test("Sheet đổi giá sau khi ghi đè → cảnh báo xung đột, KHÔNG đè mất ghi đè", () => {
  const ov = patchOverride(P(850000), null, { prices: { adult: 800000 } })!;
  const eff = applyOverride(P(900000), ov); // Sheet tăng lên 900k
  assert.equal(eff.prices.adult, 800000);
  assert.deepEqual(eff.conflicts, [{ code: "adult", base: 850000, current: 900000, override: 800000 }]);
  // "Giữ ghi đè" = xác nhận: hết cảnh báo, giá ghi đè vẫn giữ
  const kept = acknowledge(P(900000), ov);
  assert.equal(applyOverride(P(900000), kept).conflicts.length, 0);
  assert.equal(applyOverride(P(900000), kept).prices.adult, 800000);
});

test("sửa ghi đè nhiều lần giữ nguyên mốc Sheet ban đầu; null = bỏ ghi đè loại đó", () => {
  let ov = patchOverride(P(850000), null, { prices: { adult: 800000 } });
  ov = patchOverride(P(900000), ov, { prices: { adult: 790000 } }); // Sheet đã đổi sang 900k, admin sửa tiếp
  assert.deepEqual(ov!.base, { adult: 850000 }); // mốc KHÔNG bị chụp lại ngầm → xung đột vẫn hiện
  ov = patchOverride(P(900000), ov, { prices: { adult: null } });
  assert.equal(ov, null); // không còn ghi đè nào
});

test("ẩn dịch vụ là một ghi đè; hiện lại thì bỏ", () => {
  let ov = patchOverride(P(1), null, { hidden: true });
  assert.equal(applyOverride(P(1), ov).hidden, true);
  ov = patchOverride(P(1), ov, { hidden: false });
  assert.equal(ov, null);
  assert.equal(applyOverride(P(1), null).hidden, false);
});

test("toEffective: giá hiệu lực (đã ghi đè) + visible = còn trong Sheet và không bị ẩn", () => {
  const base = { ...rec("A", 850000), prices: P(850000, 595000), override: null };
  assert.deepEqual(toEffective(base), { code: "A", name: "Tour A", unit: "perPax", prices: P(850000, 595000), notes: N, visible: true });
  // ghi đè giá: giá hiệu lực đổi, vẫn hiện
  const priced = toEffective({ ...base, override: patchOverride(base.prices, null, { prices: { adult: 800000 } }) });
  assert.deepEqual([priced.prices.adult, priced.prices.child, priced.visible], [800000, 595000, true]);
  // Admin ẩn → không hiện, nhưng vẫn có mặt (để đơn nháp cũ nhận ra "dịch vụ đã ẩn")
  assert.equal(toEffective({ ...base, override: patchOverride(base.prices, null, { hidden: true }) }).visible, false);
  // biến mất khỏi Sheet → không hiện
  assert.equal(toEffective({ ...base, inSheet: false }).visible, false);
  // vừa bị ẩn vừa rời Sheet
  assert.equal(toEffective({ ...base, inSheet: false, override: patchOverride(base.prices, null, { hidden: true }) }).visible, false);
});

// ---- TT1: dòng Sheet gõ sai không làm dịch vụ đang bán biến mất ----
test("TT1: mã đang bán mà dòng của nó hỏng → giữ lại bản đã lưu, KHÔNG vào danh sách ẩn", () => {
  const plan = planSync(map(rec("A", 100), rec("B", 200), rec("C", 300)), [input("A", 100), input("C", 300)], [{ code: "B" }]);
  assert.deepEqual(plan.giuLai, ["B"]);
  assert.deepEqual(plan.missing, []);
  assert.deepEqual(plan.changed, []);
});

test("TT1: dòng bị XOÁ hẳn vẫn ẩn như cũ; dòng hỏng của mã CHƯA từng có không tạo gì; ô mã không đọc được → như cũ", () => {
  const plan = planSync(map(rec("A", 100), rec("B", 200)), [input("A", 100)], [{ code: "Z" }, {}]);
  assert.deepEqual(plan.missing, ["B"]);
  assert.deepEqual(plan.giuLai, []);
  assert.deepEqual(plan.added, []);
});

test("TT1: dịch vụ đã ẩn khỏi Sheet từ trước thì dòng hỏng không đổi gì (không vào giữ lại)", () => {
  const plan = planSync(map(rec("A", 100), rec("B", 200, false)), [input("A", 100)], [{ code: "B" }]);
  assert.deepEqual(plan.giuLai, []);
  assert.deepEqual(plan.missing, []);
});

test("TT1: chốt chặn không đếm dòng giữ lại là mất, nhưng vẫn chặn khi Sheet mất quá nửa thật", () => {
  const all = map(rec("A", 1), rec("B", 1), rec("C", 1), rec("D", 1), rec("E", 1));
  const hong = planSync(all, [input("A", 1)], [{ code: "B" }, { code: "C" }, { code: "D" }, { code: "E" }]);
  assert.equal(hong.missing.length, 0);
  assert.equal(syncGuard(5, hong, 1), null); // bốn dòng chỉ sai chữ: không phải Sheet bị xoá
  const that = planSync(all, [input("A", 1), input("B", 1)], [{ code: "C" }]);
  assert.equal(syncGuard(5, that, 2), null); // D, E thật sự vắng: 2/5 → chưa chặn
  const nua = planSync(all, [input("A", 1)], [{ code: "B" }]);
  assert.match(syncGuard(5, nua, 1)!, /ẩn 3\/5/);
});

// ADR-0218 Đ1.3: luật ghi giá gốc phí đưa đón.
type PhiDon = Extract<CatalogParse, { ok: true }>["phiDon"];
const phi = (p: Partial<PhiDon> & { theo?: [string, number | null, number | null][] }): PhiDon => ({
  coCotMoiKhach: p.coCotMoiKhach ?? true,
  coCotXeRieng: p.coCotXeRieng ?? true,
  theoMa: new Map((p.theo ?? []).map(([m, a, b]) => [m, { moiKhach: a, xeRieng: b }])),
  loiO: p.loiO ?? [],
});
const cu = (...r: [string, number | null, number | null][]) => new Map(r.map(([m, a, b]) => [m, { moiKhach: a, xeRieng: b }]));

test("kePhiDonGoc: Sheet chưa có cột và bảng chưa có giá → im lặng, không ghi, không vấn đề", () => {
  const k = kePhiDonGoc(cu(), phi({ coCotMoiKhach: false, coCotXeRieng: false, theo: [["T1", null, null]] }));
  assert.deepEqual(k, { ghi: [], vanDe: [] });
});

test("kePhiDonGoc: có cột → lấy giá từ ô; chỉ ghi khi cặp đổi; ô trống đổi giá cũ thành null", () => {
  const k = kePhiDonGoc(cu(["T1", 50000, null], ["T2", 70000, null]), phi({ theo: [["T1", 50000, null], ["T2", null, null], ["T3", 10000, 300000]] }));
  assert.deepEqual(k.ghi, [
    { catalogCode: "T2", moiKhach: null, xeRieng: null },
    { catalogCode: "T3", moiKhach: 10000, xeRieng: 300000 },
  ]);
  assert.deepEqual(k.vanDe, []);
});

test("kePhiDonGoc: ô hỏng → giữ giá cũ của riêng cột đó, cột kia vẫn cập nhật, có vấn đề", () => {
  const loiO = [{ row: 3, code: "T1", cot: "moi_khach" as const, message: "Ô phí đưa đón dòng 3 của T1 không hợp lệ, giữ giá cũ" }];
  const k = kePhiDonGoc(cu(["T1", 50000, 100]), phi({ theo: [["T1", null, 200]], loiO }));
  assert.deepEqual(k.ghi, [{ catalogCode: "T1", moiKhach: 50000, xeRieng: 200 }]);
  assert.deepEqual(k.vanDe, [{ row: 3, code: "T1", message: loiO[0]!.message }]);
});

test("kePhiDonGoc: cột vắng mà đã từng có giá → giữ nguyên mọi giá cũ của cột đó, MỘT vấn đề", () => {
  const k = kePhiDonGoc(cu(["T1", 50000, null], ["T2", 60000, null]), phi({ coCotMoiKhach: false, theo: [["T1", null, 900], ["T2", null, null]] }));
  assert.deepEqual(k.ghi, [{ catalogCode: "T1", moiKhach: 50000, xeRieng: 900 }]);
  assert.equal(k.vanDe.length, 1);
  assert.match(k.vanDe[0]!.message, /Cột «Phí đưa đón» không còn trên Sheet; giữ giá gốc cũ/);
});

test("kePhiDonGoc: cột xe riêng vắng, chưa từng có giá xe riêng → im lặng", () => {
  const k = kePhiDonGoc(cu(["T1", 50000, null]), phi({ coCotXeRieng: false, theo: [["T1", 50000, null]] }));
  assert.deepEqual(k, { ghi: [], vanDe: [] });
});

// ADR-0242 Đ2.5: nhật ký «Thêm / Sửa dịch vụ».
const DV: DichVuSoSanh = { ten: "Tour đảo", donVi: "perPax", gia: P(777000), ghiChu: N, phiDon: null, moTa: null };
test("moTaDoiDichVu: không đổi ⇒ rỗng; đổi tên, giá, phí đưa đón ⇒ trước → sau bằng money(); ghi chú, mô tả chỉ nói đã đổi", () => {
  assert.deepEqual(moTaDoiDichVu(DV, { ...DV }), []);
  assert.deepEqual(moTaDoiDichVu(DV, { ...DV, phiDon: { moiKhach: null, xeRieng: null } }), [], "chưa có dòng = hai ô trống");
  assert.deepEqual(
    moTaDoiDichVu(DV, { ...DV, ten: "Tour VIP", gia: P(800000, 500000), ghiChu: { ...N, child: "Dưới 1m3" }, phiDon: { moiKhach: 50000, xeRieng: null }, moTa: "Mô tả dài bí mật" }),
    ["tên Tour đảo → Tour VIP", "giá người lớn 777.000 ₫ → 800.000 ₫", "giá trẻ em (không có) → 500.000 ₫", "đổi ghi chú trẻ em", "giá gốc đưa đón mỗi khách (không có) → 50.000 ₫", "đổi mô tả"],
  );
});
test("moTaThemDichVu: tên, đơn vị, giá có, phí đưa đón có — không chép ghi chú, mô tả", () => {
  assert.equal(moTaThemDichVu({ ...DV, ghiChu: { ...N, child: "x" }, phiDon: { moiKhach: null, xeRieng: 800000 }, moTa: "bí mật" }), "tên Tour đảo; đơn vị perPax; giá người lớn 777.000 ₫; giá gốc xe riêng 800.000 ₫");
});
