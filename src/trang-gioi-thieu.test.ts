// Bài canh TĨNH cho phần giới thiệu của /dang-ky (kế hoạch 2026-12-09 mục 4, T4). Hành vi thật trên trình duyệt do kịch bản Chrome (docs/evidence/2026-12-09-trang-gioi-thieu) kiểm.
// Khoá: (1) ba vùng chứa ẩn sẵn, là «vùng tự do», <main> nằm trong lớp bọc của dải mở đầu; (2) mọi luật `gt-` ở trong PHẦN KHUNG của tệp kiểu (không làm tăng ba con số «chưa theo khung»);
// (3) ảnh nêu ở nội dung có thật và mỗi tệp ≤ 250 KB; (4) tệp dựng không dùng innerHTML, confirm, alert; (5) mọi bước sau email tắt phần giới thiệu; (6) sổ ngoại lệ có mục của trang.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { catKhung, tachLuat } from "../scripts/giao-dien/dem-khung-goc.mjs";
import { GIOI_THIEU } from "./shared/trang-gioi-thieu-noi-dung.ts";
import { SO_NGOAI_LE } from "./shared/khung-goc.ts";

const GOC = new URL("../", import.meta.url);
const doc = (duong: string): string => readFileSync(new URL(duong, GOC), "utf8");
const boChuThich = (ma: string): string => ma.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const html = doc("public/dang-ky.html").replace(/<!--[\s\S]*?-->/g, ""); // bỏ chú thích (chú thích nhắc tên thẻ <main>)
const web = doc("web/dang-ky.ts");
const gt = doc("web/dang-ky-gioi-thieu.ts");

test("dang-ky.html: ba vùng chứa có hidden và lớp vung-tu-do; <main> nằm trong .gt-mo-dau-ruot", () => {
  for (const [id, the] of [["gt-dau", "header"], ["gt-loi-moi", "div"], ["gt-than", "div"]] as const) {
    const m = new RegExp(`<${the}\\b[^>]*\\bid="${id}"[^>]*>`).exec(html)?.[0] ?? "";
    assert.ok(m, `thiếu <${the} id="${id}">`);
    assert.match(m, /\bhidden\b/, `${id} phải ẩn sẵn`);
    assert.match(m, /\bclass="[^"]*\bvung-tu-do\b/, `${id} phải là vùng tự do`);
  }
  const a = html.indexOf('<div class="gt-mo-dau">');
  const b = html.indexOf('<div class="gt-mo-dau-ruot">');
  const main = html.indexOf("<main>");
  const hetMain = html.indexOf("</main>");
  assert.ok(a >= 0 && b > a && main > b && hetMain > main, "<main> phải nằm trong .gt-mo-dau > .gt-mo-dau-ruot");
  assert.ok(html.indexOf('id="gt-loi-moi"') > b && html.indexOf('id="gt-loi-moi"') < main, "lời mời nằm trong lớp bọc, trước <main>");
  assert.ok(html.indexOf('id="gt-than"') > hetMain, "thân trang nằm sau <main>");
  assert.match(html, /data-khung-goc="bieu-mau"[^>]*data-rong="hep"|data-rong="hep"[^>]*data-khung-goc="bieu-mau"/, "trang giữ khuôn Biểu mẫu, mức hẹp");
});

test("mọi luật `gt-` và `data-gioi-thieu` của tệp kiểu nằm trong phần khung, không có ngoài", () => {
  const css = doc("public/app.css");
  const { co, khung, ngoai } = catKhung(css);
  assert.ok(co);
  const ngoaiGt = tachLuat(ngoai).flatMap((l) => l.bo).filter((b) => /(?<![\w-])gt-|data-gioi-thieu/.test(b));
  assert.deepEqual(ngoaiGt, [], "luật của phần giới thiệu lọt ra ngoài phần khung (làm tăng số luật bố cục riêng)");
  const trongGt = tachLuat(khung).flatMap((l) => l.bo).filter((b) => /(?<![\w-])gt-/.test(b));
  assert.ok(trongGt.length >= 40, `phần khung chỉ có ${trongGt.length} bộ chọn gt-: CSS của phần giới thiệu chưa vào`);
  assert.ok(trongGt.every((b) => /^body\[data-khung-goc\]/.test(b)), "bộ chọn gt- phải mở đầu bằng body[data-khung-goc]");
});

test("ảnh nêu ở nội dung có trong public/ và mỗi tệp không quá 250 KB", () => {
  for (const [ten, duong] of Object.entries(GIOI_THIEU.anh)) {
    assert.match(duong, /^\/anh\/gioi-thieu\/[\w-]+\.(jpg|png)$/, ten);
    const kb = statSync(new URL(`public${duong}`, GOC)).size / 1024;
    assert.ok(kb > 0 && kb <= 250, `${duong}: ${kb.toFixed(0)} KB`);
  }
});

test("web/dang-ky-gioi-thieu.ts không dùng innerHTML, confirm, alert; dựng bằng h()", () => {
  const ma = boChuThich(gt);
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML/.test(ma), "không dựng DOM bằng chuỗi HTML");
  assert.ok(!/\b(?:confirm|alert)\(/.test(ma));
  assert.match(ma, /\bh\(/);
  assert.match(ma, /export function batGioiThieu/);
  assert.match(ma, /export function tatGioiThieu/);
});

test("web/dang-ky.ts: buocMa và vePhieu tắt phần giới thiệu; buocEmail bật khi đang nhận đăng ký và tắt khi đóng", () => {
  const than = (ten: string): string => new RegExp(`function ${ten}\\([^)]*\\)[^{]*\\{\\n([\\s\\S]*?)\\n\\}\\n`).exec(boChuThich(web))?.[1] ?? "";
  assert.match(than("buocMa"), /\btatGioiThieu\(\)/, "buocMa phải tắt phần giới thiệu");
  assert.match(than("vePhieu"), /\btatGioiThieu\(\)/, "vePhieu (phiếu, đặt PIN, trang trạng thái) phải tắt phần giới thiệu");
  const email = than("buocEmail");
  assert.match(email, /\bbatGioiThieu\(/);
  assert.match(email, /\btatGioiThieu\(\)/);
  assert.match(web, /\/api\/company/, "trang đọc thông tin công ty từ GET /api/company");
  assert.match(web, /import \{ batGioiThieu, tatGioiThieu \} from "\.\/dang-ky-gioi-thieu"/);
});

test("sổ ngoại lệ có mục «vùng tự do» của trang /dang-ky trỏ tới web/dang-ky-gioi-thieu.ts", () => {
  const m = SO_NGOAI_LE.find((x) => x.trang === "/dang-ky");
  assert.ok(m, "thiếu mục của /dang-ky");
  assert.equal(m.loai, "vung-tu-do");
  assert.deepEqual([...m.tep], ["web/dang-ky-gioi-thieu.ts"]);
});
