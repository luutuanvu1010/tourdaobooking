// Ô chọn và bộ lọc «Điểm đến» dùng chung (web/o-diem-den.ts, web/diem-den-nho.ts; ADR-0253 Task 5) trên DOM giả (src/dom-gia.ts). Ba bộ dữ liệu: một điểm đến; hai mà một
// tắt; hai đang bật. Luật hiện / ẩn do src/shared/diem-den.test.ts canh; bài này canh phần dựng và phần nhớ lựa chọn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dungDomGia, type NutGia } from "./dom-gia.ts";
import type { DiemDenDto } from "./shared/contracts.ts";

dungDomGia();
const kho = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => kho.get(k) ?? null, setItem: (k: string, v: string) => void kho.set(k, v), removeItem: (k: string) => void kho.delete(k) };
const { boLocDiemDen, chonDiemDen, tenDiemDen } = await import("../web/o-diem-den.ts");
const { docDiemDen, luuDiemDen } = await import("../web/diem-den-nho.ts");

const KH: DiemDenDto = { ma: "DD_AAAAAAAA", ten: "Khánh Hoà", dangBat: true, macDinh: true };
const PQ: DiemDenDto = { ma: "DD_BBBBBBBB", ten: "Phú Quốc", dangBat: true, macDinh: false };
const PQ_TAT: DiemDenDto = { ...PQ, dangBat: false };

test("bộ lọc: một điểm đến ⇒ null (không dựng gì); hai mà một tắt ⇒ CÓ, liệt kê cả điểm đến đang tắt; hai đang bật ⇒ có; lựa chọn đầu «Mọi điểm đến»", () => {
  assert.equal(boLocDiemDen({ id: "x", ds: [KH], giaTri: "", onDoi: () => undefined }), null);
  for (const ds of [[KH, PQ_TAT], [KH, PQ]]) {
    const el = boLocDiemDen({ id: "loc-dd", ds, giaTri: PQ.ma, onDoi: () => undefined }) as unknown as NutGia;
    assert.ok(el);
    assert.equal(el.tag, "label");
    assert.match(el.textContent, /^Điểm đến/);
    const opt = el.querySelectorAll("option");
    assert.deepEqual(opt.map((o) => o.getAttribute("value")), ["", KH.ma, PQ.ma]);
    assert.deepEqual(opt.map((o) => o.textContent), ["Mọi điểm đến", "Khánh Hoà", "Phú Quốc"]);
    assert.equal((el.querySelector("select") as unknown as { value: string }).value, PQ.ma);
  }
});

test("đổi ô: nhớ lựa chọn trên máy (một khoá chung) rồi báo màn; «Mọi điểm đến» nhớ là \"\"", () => {
  const bao: string[] = [];
  const el = boLocDiemDen({ id: "loc-dd", ds: [KH, PQ], giaTri: "", onDoi: (m) => bao.push(m) }) as unknown as NutGia;
  const sel = el.querySelector("select") as NutGia & { value: string };
  sel.value = PQ.ma;
  sel.dispatchEvent({ type: "change" });
  assert.deepEqual(bao, [PQ.ma]);
  assert.equal(docDiemDen(), PQ.ma);
  sel.value = "";
  sel.dispatchEvent({ type: "change" });
  assert.equal(docDiemDen(), "");
  luuDiemDen(KH.ma);
  assert.equal(kho.get("tourdao.diemDenCuoi"), KH.ma, "một khoá localStorage cho mọi màn");
});

test("ô chọn của form nhóm / địa điểm (không `nho`): đổi KHÔNG ghi bộ nhớ chung của bộ lọc", () => {
  kho.set("tourdao.diemDenCuoi", KH.ma);
  const bao: string[] = [];
  const sel = chonDiemDen({ id: "o-dd", ds: [KH, PQ], giaTri: KH.ma, onDoi: (m) => bao.push(m) }) as unknown as NutGia & { value: string };
  sel.value = PQ.ma;
  sel.dispatchEvent({ type: "change" });
  assert.deepEqual(bao, [PQ.ma]);
  assert.equal(kho.get("tourdao.diemDenCuoi"), KH.ma);
});

test("ô chọn của form (không «Mọi điểm đến»): chỉ các điểm đến được truyền vào, giá trị đầu đúng", () => {
  const sel = chonDiemDen({ id: "o-dd", ds: [KH, PQ], giaTri: PQ.ma, onDoi: () => undefined }) as unknown as NutGia & { value: string };
  assert.deepEqual(sel.querySelectorAll("option").map((o) => o.getAttribute("value")), [KH.ma, PQ.ma]);
  assert.equal(sel.value, PQ.ma);
  assert.equal(tenDiemDen([KH, PQ], PQ.ma), "Phú Quốc");
  assert.equal(tenDiemDen([KH], "DD_ZZZZZZZZ"), "");
});

test("bộ nhớ trình duyệt bị chặn: đọc ⇒ null, ghi ⇒ bỏ qua, không ném lỗi", () => {
  const g = globalThis as Record<string, unknown>;
  const cu = g.localStorage;
  g.localStorage = { getItem: () => { throw new Error("chặn"); }, setItem: () => { throw new Error("chặn"); } };
  try {
    assert.equal(docDiemDen(), null);
    assert.doesNotThrow(() => luuDiemDen(PQ.ma));
  } finally {
    g.localStorage = cu;
  }
});
