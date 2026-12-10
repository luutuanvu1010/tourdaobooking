// ADR-0251 Q2.2 (bản 4, Task 4): «Bốn hàm soạn lô của orders nhận câu dòng phí là tham số BẮT BUỘC, nên quên một nơi gọi là lỗi kiểu, không lọt». Kiểu ở repository.ts buộc
// tham số; bài quét này (khuôn src/dat-coc-noi-goi.test.ts) chặn phần kiểu không thấy: MỌI lời gọi `soanXacNhan(` / `confirmOrder(` / `chayLoSuaSoKhach(` / `soanHuyDon(` /
// `changeBooker(` ngoài định nghĩa nằm trong danh sách đã khai (số nơi gọi ghim theo mã thật 9/12/2026), và mỗi nơi truyền `phiSo.cau` dựng bằng `phiSoChoLenh` trong CHÍNH
// thân route / hàm, trả lỗi của nó trước khi ghi — không ai truyền mảng rỗng cho qua.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const GOC = new URL(".", import.meta.url).pathname;
/** Che chú thích để không khớp nhầm câu trong lời bình. */
const che = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1 ");

function tepNguon(): string[] {
  const out: string[] = [];
  const di = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) di(p);
      else if (e.name.endsWith(".ts") && !e.name.endsWith(".test.ts")) out.push(p);
    }
  };
  di(GOC);
  return out;
}

const HAM = ["soanXacNhan", "confirmOrder", "chayLoSuaSoKhach", "soanHuyDon", "changeBooker"] as const;
/** Hàm → tệp → số lời gọi (phần định nghĩa `function` không tính). `repository.ts`: `confirmOrder` gọi `soanXacNhan` (chuyền tham số của chính nó). */
const DA_KHAI: Record<(typeof HAM)[number], Record<string, number>> = {
  soanXacNhan: { "modules/orders/repository.ts": 1, "modules/orders/xac-nhan-route.ts": 2 /* Gửi đơn nhánh B, Còn vé */, "modules/orders/index.ts": 1 /* POST /status */ },
  confirmOrder: {},
  chayLoSuaSoKhach: { "modules/orders/index.ts": 2 /* money-edit (văn phòng), editMoneyAsHandler (hướng dẫn viên) */ },
  soanHuyDon: { "modules/orders/index.ts": 2 /* POST /status, cancelOrderByHandler */, "modules/orders/xac-nhan-route.ts": 1 /* quyet-dinh Hết vé / huỷ */ },
  changeBooker: { "modules/orders/index.ts": 1 /* PUT /booker */ },
};

function loiGoi(ham: string): Map<string, number[]> {
  const m = new Map<string, number[]>();
  const re = new RegExp(`(?<!function )\\b${ham}\\(`, "g");
  for (const f of tepNguon()) {
    const nguon = che(readFileSync(f, "utf8"));
    for (const k of nguon.matchAll(re)) {
      const r = relative(GOC, f);
      m.set(r, [...(m.get(r) ?? []), k.index!]);
    }
  }
  return m;
}

/** Cắt trọn lời gọi bắt đầu ở `i` (tới dấu ngoặc đóng khớp). */
function loiGoiDay(nguon: string, i: number): string {
  let sau = nguon.indexOf("(", i);
  let sau0 = sau;
  let muc = 0;
  for (; sau < nguon.length; sau++) {
    if (nguon[sau] === "(") muc++;
    else if (nguon[sau] === ")" && --muc === 0) break;
  }
  return nguon.slice(sau0, sau + 1);
}

test("nơi gọi bốn hàm soạn lô làm phí đổi: đúng danh sách đã khai — nơi mới chưa khai thì đỏ", () => {
  for (const ham of HAM) {
    const thuc = Object.fromEntries([...loiGoi(ham)].map(([f, a]) => [f, a.length]));
    assert.deepEqual(thuc, DA_KHAI[ham], `${ham}: thêm đường mới thì truyền phiSo.cau từ phiSoChoLenh rồi khai ở đây`);
  }
});

test("mỗi nơi gọi truyền `phiSo.cau` dựng bằng `phiSoChoLenh` trong CHÍNH thân route / hàm, và trả lỗi của nó trước khi ghi", () => {
  for (const ham of HAM) {
    for (const [f, ds] of loiGoi(ham)) {
      if (f === "modules/orders/repository.ts") continue; // confirmOrder chuyền tham số `phiSo` của chính nó
      const nguon = che(readFileSync(join(GOC, f), "utf8"));
      for (const i of ds) {
        const goi = loiGoiDay(nguon, i);
        assert.match(goi, /\bphiSo\.cau\b/, `${f}: ${ham} không truyền phiSo.cau: ${goi.slice(0, 160)}`);
        const dau = Math.max(nguon.lastIndexOf('route("', i), nguon.lastIndexOf("async function ", i));
        const truoc = nguon.slice(dau, i);
        assert.match(truoc, /const phiSo = await phiSoChoLenh\(/, `${f}: ${ham} — thân không dựng phiSo bằng phiSoChoLenh`);
        assert.match(truoc, /if \("loi" in phiSo\) return /, `${f}: ${ham} — phải trả lỗi của phiSoChoLenh trước khi ghi`);
      }
    }
  }
});

test("không ai né bài quét: không đổi tên hàm khi import; chỉ phiSoChoLenh dùng KHONG_PHI_SO; orders không import billing", () => {
  for (const f of tepNguon()) {
    const r = relative(GOC, f);
    const nguon = che(readFileSync(f, "utf8"));
    for (const ham of [...HAM, "phiSoChoLenh"]) assert.doesNotMatch(nguon, new RegExp(`\\b${ham}\\s+as\\b`), `${r}: đổi tên ${ham} khi import làm bài quét mù`);
    if (!["modules/orders/xac-nhan-chung.ts", "shared/phi-don-so-kieu.ts", "modules/billing/phi-don-so.ts"].includes(r)) {
      assert.doesNotMatch(nguon, /\bKHONG_PHI_SO\b/, `${r}: chỉ phiSoChoLenh (và billing) được dùng KHONG_PHI_SO`);
    }
    if (r.startsWith("modules/orders/")) assert.doesNotMatch(nguon, /from "\.\.\/billing/, r);
  }
});

test("gốc lắp ráp tiêm `cauPhiDonTrenSo` từ billing; router không tiêm ⇒ null (lệnh đơn dấu 1 trả 503, không đoán «không phí»)", () => {
  const idx = readFileSync(join(GOC, "index.ts"), "utf8");
  assert.match(idx, /cauPhiDonTrenSo: \(env, i\) => cauPhiDonTrenSo\(env\.DB, i\)/);
  const router = readFileSync(join(GOC, "shared/router.ts"), "utf8");
  assert.match(router, /cauPhiDonTrenSo: \(i\) => \(typeof opts\.injected\.cauPhiDonTrenSo !== "function" \? Promise\.resolve\(null\)/);
  const chung = che(readFileSync(join(GOC, "modules/orders/xac-nhan-chung.ts"), "utf8"));
  const than = chung.slice(chung.indexOf("export async function phiSoChoLenh("), chung.indexOf("export function dichLoiXacNhan("));
  assert.match(than, /if \(!kq\) return ROI\(\);/, "không tiêm ⇒ 503");
  assert.match(than, /catch \{\s*return ROI\(\);/, "hàm dựng ném ⇒ 503");
});
