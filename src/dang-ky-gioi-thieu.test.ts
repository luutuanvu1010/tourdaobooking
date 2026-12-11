// Phần giới thiệu của /dang-ky chạy thật trong node với DOM giả (src/dom-gia.ts, không sửa): số thẻ theo loại đang mở, thẻ tổ chức theo phần tổ chức,
// nút gọi và Zalo chỉ khi có số hợp lệ, chân trang giữ chữ hotline nguyên văn, tắt thì ba vùng chứa ẩn. Mỗi ca nạp bản mô-đun mới (mô-đun nhớ DOM đã dựng).
import assert from "node:assert/strict";
import { test } from "node:test";
import { dungDomGia, NutGia } from "./dom-gia.ts";
import { NOI_DUNG_GOC, type NoiDungGioiThieu } from "./shared/noi-dung-gioi-thieu.ts";

// DOM giả chưa có hai hàm này: bổ sung ở đây (không sửa dom-gia.ts).
const P = NutGia.prototype as unknown as Record<string, unknown>;
P.toggleAttribute = function (this: NutGia, k: string, ep?: boolean) {
  const them = ep ?? !this.hasAttribute(k);
  if (them) this.setAttribute(k, ""); else this.removeAttribute(k);
  return them;
};
P.prepend = function (this: NutGia, ...c: NutGia[]) {
  for (const x of c) { x.remove(); x.parent = this; this.children.unshift(x); }
};

dungDomGia();
(globalThis as Record<string, unknown>).matchMedia = () => ({ matches: false });
(globalThis.window as unknown as Record<string, unknown>).scrollTo = () => undefined;
const g = globalThis as unknown as { document: { body: NutGia; createElement: (t: string) => NutGia } };

function dungTrang(): void {
  const b = g.document.body;
  b.children = [];
  const them = (tag: string, id: string | null, lop: string): NutGia => { const n = g.document.createElement(tag); if (id) n.setAttribute("id", id); n.setAttribute("class", lop); n.hidden = true; b.append(n); return n; };
  them("header", "gt-dau", "gt-dau");
  const mo = them("div", null, "gt-mo-dau"); mo.hidden = false;
  them("div", "gt-loi-moi", "gt-loi-moi");
  them("div", "gt-than", "gt-than");
  b.removeAttribute("data-gioi-thieu");
}
const duyet = (n: NutGia, f: (x: NutGia) => void): void => { f(n); n.children.forEach((c) => duyet(c, f)); };
const timA = (goc: NutGia, chu: string): NutGia | undefined => { let r: NutGia | undefined; duyet(goc, (x) => { if (!r && x.tag === "a" && x.textContent.includes(chu)) r = x; }); return r; };
const doi = (): Promise<void> => new Promise((xong) => setTimeout(xong, 0));
const LOAI = [
  { ma: "GUIDE_FREELANCE", ten: "Hướng dẫn viên", phan: "CA_NHAN" },
  { ma: "TAXI_DRIVER", ten: "Tài xế taxi", phan: "CA_NHAN" },
  { ma: "LU_HANH", ten: "Công ty lữ hành", phan: "CHI_TO_CHUC" },
];
const congTy = (hotline: string) => ({ name: "Công ty TNHH Tour Đảo", taxCode: "4201", address: "Nha Trang", hotline }) as never;
const nguon = (loaiMo = LOAI, phanToChucMo = true, noiDung: NoiDungGioiThieu = NOI_DUNG_GOC) => ({ noiDung, loaiMo, phanToChucMo, oBatBuoc: [], oTep: [], tepKhacMo: false });

async function bat(n: string, ct: () => Promise<unknown>, loai = LOAI, toChuc = true): Promise<{ than: NutGia; M: Awaited<ReturnType<typeof nap>> }> {
  dungTrang();
  const M = await nap(n);
  M.batGioiThieu(nguon(loai, toChuc), { congTy: ct as never });
  await doi(); await doi();
  return { than: g.document.body.querySelector("#gt-than")!, M };
}
const nap = (n: string) => import(`../web/dang-ky-gioi-thieu.ts?ca=${n}`) as Promise<{ batGioiThieu: (a: unknown, b: unknown) => void; tatGioiThieu: () => void }>;
const soThe = (than: NutGia, vung: string): number => (than.querySelector(vung)?.querySelectorAll(".gt-the") ?? []).length;

test("số thẻ «Dành cho ai» theo loại đang mở; thẻ tổ chức theo phần tổ chức", async () => {
  const a = await bat("a", async () => null);
  assert.equal(soThe(a.than, ".gt-danh-cho-ai"), 3); // hai thẻ cá nhân + thẻ tổ chức
  assert.ok(a.than.querySelector(".gt-to-chuc")!.textContent.includes("Dành cho: Công ty lữ hành"));
  const b = await bat("b", async () => null, LOAI, false);
  assert.equal(soThe(b.than, ".gt-danh-cho-ai"), 2);
  assert.equal(b.than.querySelector(".gt-to-chuc"), null);
  const c = await bat("c", async () => null, LOAI.slice(0, 1), true);
  assert.equal(soThe(c.than, ".gt-danh-cho-ai"), 1);
});

test("công ty null: không có nút gọi, nút Zalo, hotline đầu trang ẩn", async () => {
  const { than } = await bat("d", async () => null);
  assert.equal(timA(than, "Gọi "), undefined);
  assert.equal(timA(than, "Nhắn Zalo"), undefined);
  assert.equal(g.document.body.querySelector(".gt-hotline")!.hidden, true);
  assert.equal(than.querySelector(".gt-chan-cty")!.hidden, true);
});

test("có hotline hợp lệ: nút Gọi và Nhắn Zalo có href đúng; chân trang có công ty và hotline", async () => {
  const { than } = await bat("e", async () => congTy("0845 256 256"));
  assert.equal(timA(than, "Gọi ")!.getAttribute("href"), "tel:0845256256");
  assert.equal(timA(than, "Nhắn Zalo")!.getAttribute("href"), "https://zalo.me/0845256256");
  assert.equal(g.document.body.querySelector(".gt-hotline")!.hidden, false);
  const chan = than.querySelector(".gt-chan-cty")!;
  assert.ok(chan.textContent.includes("Công ty TNHH Tour Đảo") && chan.textContent.includes("Hotline: 0845 256 256"));
});

test("hotline không dựng được liên kết: chân trang vẫn hiện chữ nguyên văn, nút gọi và Zalo không có", async () => {
  const { than } = await bat("f", async () => congTy("0912 345 678 (24/7)"));
  assert.equal(timA(than, "Gọi "), undefined);
  assert.equal(timA(than, "Nhắn Zalo"), undefined);
  assert.equal(g.document.body.querySelector(".gt-hotline")!.hidden, true);
  assert.ok(than.querySelector(".gt-chan-cty")!.textContent.includes("Hotline: 0912 345 678 (24/7)"));
});

test("tắt: body mất data-gioi-thieu, ba vùng chứa ẩn", async () => {
  const { M } = await bat("g", async () => null);
  assert.ok(g.document.body.hasAttribute("data-gioi-thieu"));
  for (const id of ["gt-dau", "gt-loi-moi", "gt-than"]) assert.equal(g.document.body.querySelector("#" + id)!.hidden, false);
  M.tatGioiThieu();
  assert.equal(g.document.body.hasAttribute("data-gioi-thieu"), false);
  for (const id of ["gt-dau", "gt-loi-moi", "gt-than"]) assert.equal(g.document.body.querySelector("#" + id)!.hidden, true);
});

test("ADR-0262: chữ đầu trang lấy từ «Nội dung trang giới thiệu»; mức chiết khấu hiện đủ ba chỗ; điểm nổi trống thì không hiện", async () => {
  dungTrang();
  const M = await nap("nd");
  M.batGioiThieu(nguon(LOAI, true, { ...NOI_DUNG_GOC, chietKhau: 12, diem3: "", so2: "200+ tỷ" }), { congTy: async () => null });
  await doi();
  const loiMoi = g.document.body.querySelector("#gt-loi-moi")!;
  const than = g.document.body.querySelector("#gt-than")!;
  assert.match(loiMoi.textContent, /Nhận chiết khấu đến 12%\./);
  assert.ok(loiMoi.textContent.includes("Có vé ngay"));
  assert.ok(!loiMoi.textContent.includes("Đối tác toàn quốc của Vinpearl, Sun Group"), "điểm nổi 3 trống thì không hiện");
  assert.ok(than.textContent.includes("Đến 12%"));
  assert.ok(than.textContent.includes("200+ tỷ"));
  assert.ok(than.textContent.includes("chiết khấu đến 12%,"), "thẻ chiết khấu");
  assert.ok(!(loiMoi.textContent + than.textContent).includes("10%"));
});
