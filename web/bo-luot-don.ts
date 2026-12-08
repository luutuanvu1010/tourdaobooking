// Bỏ mọi lượt «đã dùng» chưa bỏ của MỘT đơn (đặc tả 2026-12-08-xem-tung-ve-cua-don, mục 5 và §8) — dùng chung cho «Xoá nhiều đơn» (trang Đơn hàng) và nút «Xoá» ở trang đơn.
// Mã lượt lấy từ danh sách từng vé; bỏ bằng lệnh có sẵn (máy chủ kiểm lại quyền, ghi nhật ký từng lượt). Lượt đã bỏ từ lần trước (kết quả «chưa rõ») trả 409 `da_bo` ⇒ coi như đã bỏ.
// Tệp nhỏ, không kéo giao diện xoá nhiều vào gói trang đơn.
import { LY_DO_BO_LUOT_KHI_XOA } from "../src/shared/xoa-nhieu";
import { ApiError, api } from "./api";

export async function boLuotCuaDon(id: string, lyDo = LY_DO_BO_LUOT_KHI_XOA): Promise<number> {
  const r = await api<{ ve: { luot?: { id: string } }[]; luotLe: { id: string }[] }>(`/api/ve/don/${encodeURIComponent(id)}/tung-ve`, { giuTrangKhiHetPhien: true });
  const ids = [...r.ve.flatMap((v) => (v.luot ? [v.luot.id] : [])), ...r.luotLe.map((l) => l.id)];
  for (const l of ids) {
    try {
      await api(`/api/ve/quet/${encodeURIComponent(l)}/bo`, { method: "POST", body: { lyDo }, giuTrangKhiHetPhien: true });
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "da_bo")) throw e;
    }
  }
  return ids.length;
}
