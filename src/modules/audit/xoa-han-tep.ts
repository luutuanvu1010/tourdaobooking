// GỠ TỆP ẢNH của bản ghi đã xoá hẳn khỏi kho (ADR-0291 Đ5; Hiến chương 5.16): đọc hàng chờ `aud_purge_file`, gỡ từng tệp rồi đóng dấu. Không ném: tệp gỡ hỏng ở lại hàng chờ,
// lần xoá hẳn sau hoặc việc định giờ `don-tep-xoa-han` chạy lại. Gỡ lần hai một tệp đã mất là lệnh không làm gì.
import { danhDauDaGo, tepChoGo } from "./xoa-han-repo";

const TOI_DA_MOI_LUOT = 50;
export async function goTepXoaHanLoai(env: Env): Promise<void> {
  try {
    for (const t of await tepChoGo(env.DB, TOI_DA_MOI_LUOT)) {
      const kho = t.bucket === "HO_SO" ? env.HO_SO : t.bucket === "ANH_DICH_VU" ? env.ANH_DICH_VU : undefined;
      if (!kho) continue;
      try { await kho.delete(t.storage_key); await danhDauDaGo(env.DB, t.id, new Date().toISOString()); } catch (e) { console.error("go_tep_xoa_han_loai", t.id, e instanceof Error ? e.name : "loi"); }
    }
  } catch (e) { console.error("doc_tep_xoa_han_loai", e instanceof Error ? e.name : "loi"); }
}
