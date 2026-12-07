// Phần nối trình duyệt của khối «Hoa hồng của bạn (dự kiến)» (web/tinh-thu-hoa-hong.ts, ADR-0243 Đ3) trên DOM giả (src/dom-gia.ts), đồng hồ giả của node:test và `fetch` giả.
// m2 của lượt soát Task 3 (sổ điều phối bản 1): ba bất biến chưa có bài nào canh — (1) phản hồi cũ về SAU phản hồi mới thì chỉ số mới được vẽ; (2) `huy()` bỏ hẹn giờ đang chờ
// (màn gọi lúc bắt đầu lưu) ⇒ không gọi máy chủ; (3) `sauKhiVe` không gọi lại `capNhat` (gọi lại thì thành vòng gọi máy chủ không dứt).
// Tệp web/ nhập `src/shared` và `./api` KHÔNG đuôi (luật web/CLAUDE.md), node không nạp thẳng được ⇒ gói bằng esbuild (cùng cấu hình `define` của build:web) vào thư mục tạm rồi
// `import()` động, SAU `dungDomGia()`.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import { dungDomGia, type NutGia } from "./dom-gia.ts";

dungDomGia();
const thuMuc = mkdtempSync(join(tmpdir(), "tinh-thu-web-"));
after(() => rmSync(thuMuc, { recursive: true, force: true }));
const goi = join(thuMuc, "khoi.mjs");
buildSync({
  entryPoints: [new URL("../web/tinh-thu-hoa-hong.ts", import.meta.url).pathname], bundle: true, format: "esm", target: "es2022", outfile: goi, logLevel: "silent",
  define: { __BUILD_ID__: '"thu"', __APP_VERSION__: '"1.0"', __APP_RELEASE_DATE__: '"2026-01-01"' },
});
const { taoKhoiTinhThu } = (await import(pathToFileURL(goi).href)) as typeof import("../web/tinh-thu-hoa-hong.ts");

const thanTra = (traCongTy: number) => ({ doiTac: { duKien: true, choCongTyCaiMuc: false, dong: [], tong: { thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 } }, phiDon: null, phiChuaTinhDuoc: false, traCongTy });
type Cho = { resolve: (r: Response) => void };
/** `fetch` giả: mỗi lần gọi treo tới khi bài tự trả lời (`tra(i, traCongTy)`), để bài quyết thứ tự phản hồi về. */
function fetchGia() {
  const dangCho: Cho[] = [];
  const goi: string[] = [];
  globalThis.fetch = ((path: string) => {
    goi.push(String(path));
    return new Promise<Response>((resolve) => dangCho.push({ resolve }));
  }) as typeof fetch;
  const tra = (i: number, traCongTy: number): void =>
    dangCho[i]!.resolve(new Response(JSON.stringify(thanTra(traCongTy)), { status: 200, headers: { "content-type": "application/json" } }));
  return { goi, tra };
}
/** Nhường vòng sự kiện cho chuỗi `await` của `api()` chạy xong (đồng hồ giả chỉ giả setTimeout). */
const nhuong = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); };
function dungKhoi(sauKhiVe?: () => void) {
  const noi = document.createElement("div") as unknown as NutGia;
  noi.setAttribute("aria-labelledby", "tt-ten");
  noi.hidden = true;
  const daVe: string[] = [];
  const k = taoKhoiTinhThu({
    layThan: () => ({ services: [{ a: 1 }] }),
    noiVe: [noi as unknown as HTMLElement],
    sauKhiVe: (x) => { daVe.push(x.kieu); sauKhiVe?.(); },
  });
  const traCongTyDangVe = (): string | undefined => noi.children.find((c) => c.textContent.startsWith("Bạn trả Công ty"))?.textContent;
  return { k, noi, daVe, traCongTyDangVe };
}

describe("khối tính thử: phần nối trình duyệt", () => {
  beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
  afterEach(() => mock.timers.reset());

  it("phản hồi cũ về SAU phản hồi mới ⇒ chỉ số của lần gọi mới được vẽ", async () => {
    const f = fetchGia();
    const { k, traCongTyDangVe } = dungKhoi();
    k.capNhat();
    mock.timers.tick(500);
    await nhuong();
    k.capNhat();
    mock.timers.tick(500);
    await nhuong();
    assert.deepEqual(f.goi, ["/api/orders/tinh-thu", "/api/orders/tinh-thu"], "hai lần gọi");
    f.tra(1, 222_000); // lần mới về trước
    await nhuong();
    assert.match(traCongTyDangVe() ?? "", /222\.000/);
    f.tra(0, 111_000); // lần cũ về sau
    await nhuong();
    assert.match(traCongTyDangVe() ?? "", /222\.000/, "số của lần gọi cũ về muộn không được đè");
  });

  it("huy() bỏ hẹn giờ đang chờ ⇒ không gọi máy chủ (màn gọi lúc bắt đầu lưu)", async () => {
    const f = fetchGia();
    const { k, daVe } = dungKhoi();
    k.capNhat();
    mock.timers.tick(300);
    k.huy();
    mock.timers.tick(5_000);
    await nhuong();
    assert.deepEqual(f.goi, [], "không lần gọi nào");
    assert.deepEqual(daVe, [], "không vẽ gì");
    k.capNhat(); // huỷ không khoá khối: lần đổi sau vẫn tính
    mock.timers.tick(500);
    await nhuong();
    assert.equal(f.goi.length, 1);
  });

  it("sauKhiVe chạy sau mỗi lần vẽ và không gọi lại capNhat: một lần đổi ⇒ đúng một lần gọi máy chủ", async () => {
    const f = fetchGia();
    let soLanSauKhiVe = 0;
    const { k, daVe } = dungKhoi(() => { soLanSauKhiVe++; });
    k.capNhat();
    mock.timers.tick(500);
    await nhuong();
    f.tra(0, 900_000);
    await nhuong();
    mock.timers.tick(10_000);
    await nhuong();
    assert.equal(f.goi.length, 1, "khối tự nó không gọi lại sau khi vẽ");
    assert.deepEqual(daVe, ["co"]);
    assert.equal(soLanSauKhiVe, 1);
  });

  // Hàm `sauKhiVe` và lệnh huỷ hẹn giờ nằm ở web/order-form.ts (tệp dựng cả màn, không nạp được dưới DOM giả): canh bằng đọc mã.
  it("web/order-form.ts: sauKhiVe không gọi recompute() / capNhat(); setSaving(true) gọi huy()", () => {
    const nguon = readFileSync(new URL("../web/order-form.ts", import.meta.url), "utf8");
    const dau = nguon.indexOf("sauKhiVe: (k) => {");
    assert.notEqual(dau, -1, "không thấy sauKhiVe của khối tính thử");
    const than = nguon.slice(dau, nguon.indexOf("\n    },", dau));
    assert.match(than, /datHangPhiCu\(\)/, "chống bài rỗng: thân phải có datHangPhiCu()");
    const lenh = than.split("\n").map((d) => d.replace(/\/\/.*$/, "")).join("\n"); // bỏ chú thích
    assert.doesNotMatch(lenh, /recompute\(|capNhat\(/);
    const luu = nguon.slice(nguon.indexOf("function setSaving("), nguon.indexOf("\n}", nguon.indexOf("function setSaving(")));
    assert.match(luu, /if \(value\) tinhThu\?\.huy\(\);/);
  });
});
