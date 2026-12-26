// ADR-0273 bài kiểm 15 — BÀI QUÉT: ngoài lệnh «Duyệt trả sau», không nơi nào trong mã ghi `payment_term` của đơn đã rời nháp. Lưới thật nằm ở cơ sở dữ liệu (trigger
// `orders_payment_term_locked`, migration 0239 — bài src/duyet-tra-sau-csdl.test.ts); bài này bắt sớm, ngay lúc ai đó viết thêm một câu ghi, trước khi nó chạm lưới ở bản chạy thật.
// Quét mọi chuỗi SQL «UPDATE orders SET …» trong src/ và scripts/ (bỏ tệp *.test.ts). Câu có `payment_term` ở phần SET chỉ được là một trong hai:
//   (a) câu của lệnh duyệt ở src/modules/orders/chang-hanh-khach-repo.ts: đơn đang đã xác nhận, đang Thanh toán ngay, đã có dòng duyệt;
//   (b) câu lưu NHÁP: phần WHERE có `status = 'draft'`.
// GIỚI HẠN: chỉ thấy câu viết liền trong chuỗi mã (không thấy câu ghép động từ nhiều mảnh) — vì vậy lưới cơ sở dữ liệu mới là lớp chặn; bài này chặn NHẦM / QUÊN.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const GOC = join(new URL(".", import.meta.url).pathname, "..");

function tepMa(thuMuc: string): string[] {
  const out: string[] = [];
  for (const ten of readdirSync(thuMuc)) {
    const p = join(thuMuc, ten);
    if (statSync(p).isDirectory()) out.push(...tepMa(p));
    else if (/\.(ts|mjs)$/.test(ten) && !/\.test\.(ts|mjs)$/.test(ten)) out.push(p);
  }
  return out;
}

type Loai = "duyet" | "nhap" | "xoa_han" | "vi_pham";
/** Mọi câu «UPDATE orders SET … WHERE …» của một tệp mà phần SET có `payment_term`, kèm phân loại. */
export function cauGhiHinhThuc(tep: string, src: string): { tep: string; set: string; loai: Loai }[] {
  const out: { tep: string; set: string; loai: Loai }[] = [];
  for (const m of src.matchAll(/UPDATE\s+orders\s+SET\s+([\s\S]*?)\bWHERE\b([\s\S]*?)[`"]/g)) {
    const [set, where] = [m[1]!, m[2]!];
    if (!/\bpayment_term\s*=/.test(set)) continue;
    const laDuyet = tep === "src/modules/orders/chang-hanh-khach-repo.ts" && /status = 'confirmed'/.test(where) && /payment_term = 'PREPAID'/.test(where)
      && /EXISTS \(SELECT 1 FROM ord_credit_approval/.test(where) && /payment_term = 'CREDIT'/.test(set);
    // ADR-0288: ghi rỗng dòng gốc của đơn xoá hẳn đưa hình thức về mặc định — chỉ với đơn đang có vé xoá, đúng một tệp.
    const laXoaHan = tep === "src/modules/orders/xoa-han-repo.ts" && /purged_at = \?1/.test(set) && /id \$\{CO_VE\}/.test(where);
    out.push({ tep, set: set.replace(/\s+/g, " ").slice(0, 80), loai: laDuyet ? "duyet" : laXoaHan ? "xoa_han" : /status = 'draft'/.test(where) ? "nhap" : "vi_pham" });
  }
  return out;
}

test("bài quét tự bắt được câu ghi lạ: đổi hình thức của đơn không còn nháp, ở tệp khác, hoặc thiếu điều kiện dòng duyệt", () => {
  const loai = (tep: string, sql: string) => cauGhiHinhThuc(tep, `db.prepare(\`${sql}\`)`).map((x) => x.loai);
  assert.deepEqual(loai("src/modules/orders/x.ts", "UPDATE orders SET payment_term = ?1 WHERE id = ?2"), ["vi_pham"]);
  assert.deepEqual(loai("src/modules/billing/x.ts", "UPDATE orders SET updated_at = ?1, payment_term = 'CREDIT' WHERE id = ?2 AND status = 'confirmed'"), ["vi_pham"]);
  // Đúng chữ của câu duyệt nhưng ở tệp khác, hoặc thiếu điều kiện dòng duyệt ⇒ vẫn là vi phạm.
  const duyet = "UPDATE orders SET payment_term = 'CREDIT', credit_due_at = ?2 WHERE id = ?1 AND status = 'confirmed' AND payment_term = 'PREPAID' AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = ?1)";
  assert.deepEqual(loai("src/modules/orders/chang-hanh-khach-repo.ts", duyet), ["duyet"]);
  assert.deepEqual(loai("src/modules/orders/repository.ts", duyet), ["vi_pham"]);
  assert.deepEqual(loai("src/modules/orders/chang-hanh-khach-repo.ts", duyet.replace(" AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = ?1)", "")), ["vi_pham"]);
  assert.deepEqual(loai("src/modules/orders/repository.ts", "UPDATE orders SET payment_term = COALESCE(?, payment_term) WHERE id = ? AND status = 'draft' AND updated_at = ?"), ["nhap"]);
  // Câu không đụng hình thức thanh toán ở phần SET thì không tính (điều kiện ở WHERE không phải câu ghi).
  assert.deepEqual(loai("src/modules/orders/x.ts", "UPDATE orders SET credit_due_at = ?2 WHERE id = ?1 AND payment_term = 'CREDIT'"), []);
});

test("ADR-0273 bài kiểm 15: ngoài lệnh duyệt, không nơi nào trong mã ghi payment_term của đơn đã rời nháp", () => {
  const tatCa = [...tepMa(join(GOC, "src")), ...tepMa(join(GOC, "scripts"))].flatMap((p) => cauGhiHinhThuc(relative(GOC, p), readFileSync(p, "utf8")));
  assert.deepEqual(tatCa.filter((x) => x.loai === "vi_pham"), [], "có câu ghi payment_term của đơn đã rời nháp ngoài lệnh «Duyệt trả sau» (ADR-0273 Đ1 mục 10)");
  assert.deepEqual(tatCa.filter((x) => x.loai === "duyet").map((x) => x.tep), ["src/modules/orders/chang-hanh-khach-repo.ts"], "lệnh duyệt phải là ĐÚNG MỘT câu");
  assert.ok(tatCa.some((x) => x.loai === "nhap"), "không thấy câu lưu nháp — bài quét có còn đọc đúng tệp không?");
});
