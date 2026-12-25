// Luật THUẦN của Sổ công nợ ở đơn theo luật sổ mới (ADR-0283 Đ10, Đ11, Đ13; ADR-0281; lát L6). Một nơi cho danh sách, chi tiết một bên, bảng kiểm khoá tháng và trần lệnh «Công ty trả».
import type { SoMoiCuaBenDto } from "../../shared/contracts.ts";
import type { LineRow } from "./rules.ts";

/** Số dư sổ của PHÍA ĐỐI TÁC ở MỘT đơn luật mới (dương = đối tác nợ Công ty), kèm trạng thái đơn ở thời điểm xét. */
export interface SoDuDonMoi { so: number; daHuy: boolean; daChot: boolean }
/**
 * ADR-0283 Đ11: đơn luật mới không nằm ở nhóm «đang giữ». Số dương ⇒ «Đối tác nợ theo sổ». Số âm ⇒ trước bước chốt là «Nộp trước» (không trả bằng nút — ADR-0281), sau chốt hoặc ở đơn
 * huỷ là «Công ty nợ». Nơi gọi cộng kết quả theo TỪNG ĐƠN, không cộng số dư rồi mới phân loại: đơn này không bù đơn kia (G8).
 */
export function phanLoaiSoMoi(d: SoDuDonMoi): { noTheoSo: number; nopTruoc: number; congTyNo: number } {
  const am = Math.max(0, -d.so);
  const cho = !d.daHuy && !d.daChot;
  return { noTheoSo: Math.max(0, d.so), nopTruoc: cho ? am : 0, congTyNo: cho ? 0 : am };
}

/**
 * Bên này có là PHÍA ĐỐI TÁC của đơn luật mới không: bên đặt hiện tại, hoặc bên đã nộp theo công nợ đại lý ở chính đơn đó (đối tác cũ, sau khi đơn đổi sang đối tác khác — khoản nộp vẫn
 * là tiền của họ, cùng cách nhìn «theo bên đã nộp» của ADR-0281 Đ1). `lines` = dòng sổ của đơn.
 */
export const laPhiaDoiTacSoMoi = (i: { benDat: string | null; ben: string; lines: readonly Pick<LineRow, "creditorPartyId" | "agentDebtBasis">[] }): boolean =>
  i.ben === i.benDat || i.lines.some((l) => l.agentDebtBasis === true && l.creditorPartyId === i.ben);

/** Gộp phần đơn luật mới của một bên với số dư còn lại của các đơn khác thành các số để HIỆN (trang không cộng trừ). `duConLai` > 0: đang giữ; < 0: Công ty nợ ở đơn cũ. */
export const gopSoMoi = (duConLai: number, moi: { noTheoSo: number; congTyNo: number }): SoMoiCuaBenDto | undefined =>
  moi.noTheoSo === 0 && moi.congTyNo === 0 ? undefined : { dangGiu: Math.max(0, duConLai), congTyNo: Math.max(0, -duConLai) + moi.congTyNo, noTheoSo: moi.noTheoSo };
