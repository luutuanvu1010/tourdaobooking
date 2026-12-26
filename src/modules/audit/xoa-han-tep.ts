// GỠ TỆP ẢNH của bản ghi đã xoá hẳn khỏi kho (ADR-0291 Đ5; Hiến chương 5.16): đọc hàng chờ `aud_purge_file`, gỡ từng tệp rồi đóng dấu. Không ném: tệp gỡ hỏng ở lại hàng chờ,
// lần xoá hẳn sau hoặc việc định giờ `don-tep-xoa-han` chạy lại. Kho nào thì module chủ của kho đó gỡ — gốc lắp ráp truyền hàm vào (audit không chạm binding của kho).
import type { KhoTepXoaHan } from "../../shared/xoa-han-loai-sql";
import { danhDauDaGo, tepChoGo } from "./xoa-han-repo";

const TOI_DA_MOI_LUOT = 50;
export async function goTepXoaHanLoai(db: D1Database, go: Readonly<Record<KhoTepXoaHan, (khoa: string) => Promise<void>>>): Promise<void> {
  try {
    for (const t of await tepChoGo(db, TOI_DA_MOI_LUOT)) {
      const goKho = go[t.bucket as KhoTepXoaHan];
      if (!goKho) continue;
      try { await goKho(t.storage_key); await danhDauDaGo(db, t.id, new Date().toISOString()); } catch (e) { console.error("go_tep_xoa_han_loai", t.id, e instanceof Error ? e.name : "loi"); }
    }
  } catch (e) { console.error("doc_tep_xoa_han_loai", e instanceof Error ? e.name : "loi"); }
}
