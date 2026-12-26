// Phần nối trình duyệt của khối «Bạn trả Công ty (dự kiến)» (tên cũ «Hoa hồng của bạn (dự kiến)»; web/tinh-thu-hoa-hong.ts, ADR-0243 Đ3) trên DOM giả (src/dom-gia.ts), đồng hồ giả của node:test và `fetch` giả.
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
/**
 * `fetch` giả của MỘT ca: mỗi lần gọi treo tới khi bài tự trả lời (`tra(i, traCongTy)`), để bài quyết thứ tự phản hồi về. Chỉ ghi lời gọi mang dấu `ca` của chính ca đó
 * (thân `services[0].ca`, do `dungKhoi(ca)` gửi): `api()` băm vé (`crypto.subtle.digest`, luồng phụ) trước khi gọi `fetch`, nên một lời gọi của ca TRƯỚC có thể tới muộn,
 * sau khi ca này đã cài `fetch` giả — lời gọi đó bị bỏ (treo mãi), không lẫn vào danh sách của ca này (vòng sửa 1 của Task 4, R15).
 */
function fetchGia(ca: number) {
  const dangCho: Cho[] = [];
  const goi: string[] = [];
  globalThis.fetch = ((path: string, init?: RequestInit) => {
    const than = JSON.parse(String(init?.body ?? "{}")) as { services?: { ca?: number }[] };
    if (than.services?.[0]?.ca !== ca) return new Promise<Response>(() => {});
    goi.push(String(path));
    return new Promise<Response>((resolve) => dangCho.push({ resolve }));
  }) as typeof fetch;
  const tra = (i: number, traCongTy: number): void =>
    dangCho[i]!.resolve(new Response(JSON.stringify(thanTra(traCongTy)), { status: 200, headers: { "content-type": "application/json" } }));
  return { goi, tra };
}
/**
 * Chờ tới khi `dk()` đúng, có trần 3 giây đồng hồ thật (đồng hồ giả chỉ giả setTimeout; `setImmediate` và `Date` là thật). Thay cho «nhường 20 microtask + một setImmediate»
 * cũ: bước băm vé của `api()` chạy ở luồng phụ, máy bận thì một vòng không đủ (R15 — người soát đo đỏ 1/20 lần khi tải 7–11 trên 10 lõi).
 */
async function choDen(dk: () => boolean, nhan: string): Promise<void> {
  const het = Date.now() + 3_000;
  while (!dk()) {
    if (Date.now() > het) assert.fail(`hết 3 giây chờ: ${nhan}`);
    await new Promise((r) => setImmediate(r));
  }
}
/** Để vòng sự kiện chạy `ms` đồng hồ thật — chỉ dùng trước khi khẳng định điều KHÔNG xảy ra (máy bận thì có thể xanh nhầm, không bao giờ đỏ nhầm). */
async function choThem(ms = 200): Promise<void> {
  const het = Date.now() + ms;
  while (Date.now() < het) await new Promise((r) => setImmediate(r));
}
function dungKhoi(ca: number, sauKhiVe?: () => void) {
  const noi = document.createElement("div") as unknown as NutGia;
  noi.setAttribute("aria-labelledby", "tt-ten");
  noi.hidden = true;
  const daVe: string[] = [];
  const k = taoKhoiTinhThu({
    layThan: () => ({ services: [{ ca }] }),
    noiVe: [noi as unknown as HTMLElement],
    sauKhiVe: (x) => { daVe.push(x.kieu); sauKhiVe?.(); },
  });
  // ADR-0295 E1 (chủ dự án 26/12/2026): tên khối nay là «Bạn trả Công ty (dự kiến)», cùng chữ đầu với dòng số ⇒ tìm dòng số thì bỏ phần tử đầu (tiêu đề), và mỗi lần đọc
  // khẳng định: tiêu đề đúng tên mới, chỉ MỘT dòng «Bạn trả Công ty», không phần tử nào mang chữ «hoa hồng» hay «Thành tiền».
  const traCongTyDangVe = (): string | undefined => {
    const [tieuDe, ...hang] = noi.children;
    assert.equal(tieuDe?.textContent, "Bạn trả Công ty (dự kiến)");
    for (const c of noi.children) assert.doesNotMatch(c.textContent, /hoa hồng|thành tiền/i);
    const dong = hang.filter((c) => c.textContent.startsWith("Bạn trả Công ty"));
    assert.equal(dong.length, 1, "đúng một dòng «Bạn trả Công ty»");
    return dong[0]!.textContent;
  };
  return { k, noi, daVe, traCongTyDangVe };
}

describe("khối tính thử: phần nối trình duyệt", () => {
  beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
  afterEach(() => mock.timers.reset());

  it("phản hồi cũ về SAU phản hồi mới ⇒ chỉ số của lần gọi mới được vẽ", async () => {
    const f = fetchGia(1);
    const { k, daVe, traCongTyDangVe } = dungKhoi(1);
    k.capNhat();
    mock.timers.tick(500);
    await choDen(() => f.goi.length === 1, "lần gọi thứ nhất");
    k.capNhat();
    mock.timers.tick(500);
    await choDen(() => f.goi.length === 2, "lần gọi thứ hai");
    f.tra(1, 222_000); // lần mới về trước
    await choDen(() => daVe.length === 1, "vẽ phản hồi mới");
    assert.match(traCongTyDangVe() ?? "", /222\.000/);
    f.tra(0, 111_000); // lần cũ về sau
    await choThem();
    assert.deepEqual(daVe, ["co"], "phản hồi cũ không được vẽ");
    assert.match(traCongTyDangVe() ?? "", /222\.000/, "số của lần gọi cũ về muộn không được đè");
  });

  it("huy() bỏ hẹn giờ đang chờ ⇒ không gọi máy chủ (màn gọi lúc bắt đầu lưu)", async () => {
    const f = fetchGia(2);
    const { k, daVe } = dungKhoi(2);
    k.capNhat();
    mock.timers.tick(300);
    k.huy();
    mock.timers.tick(5_000);
    k.capNhat(); // huỷ không khoá khối: lần đổi sau vẫn tính
    mock.timers.tick(500);
    await choDen(() => f.goi.length >= 1, "lần gọi của lần đổi sau");
    await choThem();
    assert.equal(f.goi.length, 1, "chỉ lần đổi sau gọi máy chủ; hẹn giờ đã huỷ không gọi");
    assert.deepEqual(daVe, [], "chưa vẽ gì (máy chủ giả chưa trả lời)");
  });

  it("sauKhiVe chạy sau mỗi lần vẽ và không gọi lại capNhat: một lần đổi ⇒ đúng một lần gọi máy chủ", async () => {
    const f = fetchGia(3);
    let soLanSauKhiVe = 0;
    const { k, daVe } = dungKhoi(3, () => { soLanSauKhiVe++; });
    k.capNhat();
    mock.timers.tick(500);
    await choDen(() => f.goi.length === 1, "lần gọi");
    f.tra(0, 900_000);
    await choDen(() => daVe.length === 1, "vẽ");
    mock.timers.tick(10_000);
    await choThem();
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
