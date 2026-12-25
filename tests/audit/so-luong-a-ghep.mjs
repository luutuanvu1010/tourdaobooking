// Phần chờ ghép của lát L7 (ADR-0283, 0284): sổ vàng, kiểm dữ liệu, e2e viết sẵn các bước cần bước chốt (L5) và sau chốt (L6). Ghép xong lát nào thì đổi cờ của lát đó thành `true` ở khoá `da_ghep` của golden/so-luong-a-vi-du.json (kịch bản e2e đọc cùng cờ đó);
// bài «cờ chờ ghép còn đúng» (src/so-vang-so-luong-a-vi-du.test.ts) đỏ khi mã đã có mà cờ còn `false`.
// Tệp chỉ là trợ giúp của bài kiểm; mã sản phẩm không import.
import { readFileSync } from "node:fs";

export const DA_GHEP = JSON.parse(readFileSync(new URL("../../golden/so-luong-a-vi-du.json", import.meta.url), "utf8")).da_ghep;

/**
 * Dựng TAY phiếu chốt của đơn dấu 1 đúng hai dòng ADR-0283 Đ5 mô tả (không phải bản thứ hai của bước chốt: mọi số do bài truyền vào, không tính gì ở đây). Gỡ trigger của phiếu, dòng sổ và
 * đơn trên cơ sở dữ liệu tạm. `nghiaVu`, `thuHo`: số tiền, 0 hoặc vắng thì không có dòng. Trả mã phiếu.
 */
export function chotTay(w, id, { nghiaVu = 0, thuHo = 0 }) {
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN ('bil_posting', 'bil_debt_line', 'orders')")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  const { ben, tong } = w.q("SELECT booker_party_id AS ben, total AS tong FROM orders WHERE id = ?", id)[0];
  const ct = w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id;
  const luc = new Date().toISOString();
  const phieu = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, due_snapshot, gross_snapshot, created_at, updated_at) VALUES (?, 'DELIVERED', ?, ?, ?, ?, ?, ?)").run(phieu, id, luc.slice(0, 10), tong, tong, luc, luc);
  if (nghiaVu) themDong(w, id, phieu, "MUA_GIA_DAI_LY", ben, ct, nghiaVu);
  if (thuHo) themDong(w, id, phieu, "THU_HO", ct, ben, thuHo);
  w.sqlite.prepare("UPDATE orders SET delivered_at = ?, updated_at = ? WHERE id = ?").run(luc, luc, id);
  return phieu;
}
/** Chèn thẳng một dòng sổ `no` nợ `co` (chỉ dùng sau khi đã gỡ trigger). */
export function themDong(w, id, phieu, loai, no, co, so) {
  const luc = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(crypto.randomUUID(), phieu, no, co, so, loai, id, luc, luc);
}
