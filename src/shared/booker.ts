// Người đặt (hồ sơ khách) gắn vào đơn — N2 lát 1 (docs/superpowers/specs/2026-09-21-n2-lat-1-khach-tren-don.md), ADR-0011.
// Thuần, dùng chung server (orders/rules.ts kiểm đầu vào, orders/service.ts ghi nhật ký) ↔ web (form đơn, bảng đổi khách): một nguồn cho dạng dữ liệu và câu chữ.
import type { PartyListItemDto } from "./contracts.ts";
import { PARTY_ID_RE } from "./party-id.ts";
import { CAU_SO_HO_SO_SAI, chuanHoaSoHoSo, normalizePhone } from "./phone.ts";

/** Đầu vào đã kiểm: không gắn / gắn hồ sơ có sẵn / tạo hồ sơ cá nhân mới cùng batch với đơn (ADR-0011 điều 1). `phone` đã chuẩn hoá 0xxxxxxxxx. */
export type BookerInput = { kind: "none" } | { kind: "existing"; partyId: string } | { kind: "new"; fullName: string; phone: string };

/** Lựa chọn trên giao diện (chưa gửi): hồ sơ có sẵn mang theo tên để hiển thị. */
export type BookerChoice = { kind: "none" } | { kind: "existing"; partyId: string; name: string } | { kind: "new" };

/**
 * ADR-0077 điều 3 (i), THU HẸP theo lời chủ (đặc tả sổ đại lý đợt 1 §7): tài khoản Đối tác mà hồ sơ cá nhân đang mang vai được hưởng ⇒ bên đặt = chính hồ sơ đó,
 * bỏ qua bên đặt trình duyệt gửi. Đối tác khác (hồ sơ không mang vai được hưởng, chưa gắn hồ sơ) và tài khoản không giữ quyền Đối tác giữ điều thân gửi — riêng việc
 * Đối tác CHỌN một đại lý / cộng tác viên khác thì bị `benDatDoiTacBiCam` chặn. (Tài khoản lai thường không có vai được hưởng trên hồ sơ của nó: chặn ở TẦNG ỨNG DỤNG —
 * route vai của `parties` trả 409 `role_via_account` cho vai nhóm nội bộ, `DRIVER_EXTERNAL` và vai bên ngoài trên hồ sơ ĐÃ có tài khoản (`isAccountGroup`; từ ADR-0155 năm vai hưởng gắn được cho hồ sơ CHƯA có tài khoản), `src/shared/roles.ts` xếp quyền theo nhóm vai — và kiểm định kỳ
 * `R-LC-1`; KHÔNG có trigger CSDL nào chặn vai bên ngoài trên hồ sơ của tài khoản lai, trigger LC-1 chỉ canh lúc cấp quyền.)
 * `laDoiTac` = giữ mã quyền Đối tác (`holdsPartner`); `laNguoiHuong` = hồ sơ của tài khoản đang mang vai được hưởng (máy chủ tính, `laNguoiHuong` của pricing).
 * ADR-0213 Đ4.1 (mốc B1 Task 11): `benThayMat` = hồ sơ của TƯ CÁCH đã chọn cho đơn (`chonTuCach`) — cá nhân hoặc tổ chức; thay cho `staff.partyId`. Đường «không tư cách» truyền
 * `laNguoiHuong` false nên giữ điều thân gửi như hôm nay.
 */
export function benDatChoTaiKhoan(v: { laDoiTac: boolean; benThayMat: string | null; laNguoiHuong: boolean; guiLen: BookerInput }): BookerInput {
  return v.laDoiTac && v.benThayMat !== null && v.laNguoiHuong ? { kind: "existing", partyId: v.benThayMat } : v.guiLen;
}

/**
 * Lời chủ 2026-10-09 (K1): tài khoản giữ quyền Đối tác — kể cả tài khoản lai Bán hàng + Đối tác — KHÔNG chọn được một đại lý / cộng tác viên KHÁC đang được hưởng
 * hoa hồng làm bên đặt; đơn qua đại lý do văn phòng lập hộ. MỘT luật cho cả ba đường gửi bên đặt (`POST /api/orders`, `PUT /api/orders/:id`, `PUT /api/orders/:id/booker`).
 * Bị cấm khi bên đặt gửi lên là hồ sơ CÓ SẴN đang được hưởng (cá nhân hay tổ chức) VÀ khác hồ sơ của chính tài khoản VÀ khác bên đặt đang lưu trên đơn (văn phòng đã
 * gắn rồi thì Đối tác lưu lại nháp / sửa tên khách không bị chặn; đơn mới: `benDatDangLuu` = null). `guiLaNguoiHuong` do máy chủ tính (`laNguoiHuong` của pricing).
 * Thứ tự ở đường lập đơn / lưu nháp: ép bên đặt (`benDatChoTaiKhoan`) → 409 chưa gắn hồ sơ → luật này.
 */
export function benDatDoiTacBiCam(v: { laDoiTac: boolean; benThayMat: string | null; guiLen: BookerInput; guiLaNguoiHuong: boolean; benDatDangLuu: string | null }): boolean {
  return v.laDoiTac && v.guiLen.kind === "existing" && v.guiLaNguoiHuong && v.guiLen.partyId !== v.benThayMat && v.guiLen.partyId !== v.benDatDangLuu;
}

/**
 * ADR-0213 Đ3 (mốc B1 Task 11): MỘT tư cách của người gọi. `loai` = loại liên kết LÚC LẬP (ghi vào `orders.acting_link_kind`): `CA_NHAN` (hồ sơ của mình mang vai đối tác
 * riêng — Đ3.3), `MANAGER` (người quản lý có hiệu lực — Đ2.8), `MEMBER` (thành viên — mở ở B2, ruling R4: danh sách do gốc lắp ráp dựng, hàm này không lọc loại).
 */
export type LoaiTuCach = "CA_NHAN" | "MANAGER" | "MEMBER";
export interface TuCachDong { partyId: string; ten: string; laToChuc: boolean; loai: LoaiTuCach }
export type KetQuaChonTuCach = { ok: true; chon: TuCachDong | null } | { ok: false; loi: "CAN_CHON" | "KHONG_CON_THAY_MAT" | "KHONG_HOP_LE" };

/**
 * Chọn tư cách cho đơn đang lập / đang lưu (Đ3.1, Đ3.2) — MỘT chỗ kiểm; `ds` = tư cách hiện có của người gọi (gốc lắp ráp đối chiếu liên kết đang mở). Danh sách rỗng
 * (không giữ quyền Đối tác, hoặc Đối tác chưa có vai trò — ADR-0185) mà không gửi ⇒ `chon: null` = đường hôm nay. Vắng ⇒ tư cách cá nhân nếu có, không thì phải chọn.
 * Gửi một mã ngoài danh sách (kể cả khi danh sách rỗng) ⇒ «không còn thay mặt» (403 ở route).
 */
export function chonTuCach(ds: readonly TuCachDong[], tuCach: unknown): KetQuaChonTuCach {
  if (tuCach === undefined || tuCach === null || tuCach === "") {
    if (ds.length === 0) return { ok: true, chon: null };
    const caNhan = ds.find((t) => t.loai === "CA_NHAN");
    return caNhan ? { ok: true, chon: caNhan } : { ok: false, loi: "CAN_CHON" };
  }
  if (typeof tuCach !== "string") return { ok: false, loi: "KHONG_HOP_LE" };
  const t = ds.find((x) => x.partyId === tuCach);
  return t ? { ok: true, chon: t } : { ok: false, loi: "KHONG_CON_THAY_MAT" };
}

/** Tư cách của một đơn theo `orders.acting_link_kind` (Đ3.4): cá nhân, thay mặt tổ chức, hoặc null (đơn văn phòng, đơn lập trước B1 — hành vi hôm nay). */
export function tuCachCuaDon(loai: string | null): "CA_NHAN" | "TO_CHUC" | null {
  return loai === "CA_NHAN" ? "CA_NHAN" : loai === "MANAGER" || loai === "MEMBER" ? "TO_CHUC" : null;
}

export const NO_BOOKER_TEXT = "Hồ sơ khách: chưa liên kết (không bắt buộc)";
/** Giá trị ngắn của dòng «Hồ sơ khách» ở trang đơn (nhãn đã nằm cạnh): không lặp «Hồ sơ khách:». */
export const NO_BOOKER_VALUE = "Chưa gắn hồ sơ khách";
const MAX_NAME = 200;

type Parsed = { ok: true; value: BookerInput } | { ok: false; message: string };
const absent = (v: unknown): boolean => v === undefined || v === null || v === "";

/** Kiểm hai trường `bookerPartyId` / `newBooker` của thân yêu cầu. Vắng cả hai = không gắn (câu hỏi A của đặc tả: được bỏ qua). */
export function parseBooker(bookerPartyId: unknown, newBooker: unknown): Parsed {
  const hasExisting = !absent(bookerPartyId);
  const hasNew = newBooker !== undefined && newBooker !== null;
  if (hasExisting && hasNew) return { ok: false, message: "Chỉ chọn một: dùng hồ sơ có sẵn hoặc tạo hồ sơ mới." };
  if (hasExisting) {
    if (typeof bookerPartyId !== "string" || !PARTY_ID_RE.test(bookerPartyId)) return { ok: false, message: "Hồ sơ khách không hợp lệ." };
    return { ok: true, value: { kind: "existing", partyId: bookerPartyId } };
  }
  if (!hasNew) return { ok: true, value: { kind: "none" } };
  if (typeof newBooker !== "object" || Array.isArray(newBooker)) return { ok: false, message: "Thông tin tạo hồ sơ khách không hợp lệ." };
  const b = newBooker as Record<string, unknown>;
  const fullName = typeof b.fullName === "string" ? b.fullName.trim().replace(/\s+/g, " ") : "";
  if (!fullName) return { ok: false, message: "Cần tên khách để tạo hồ sơ." };
  if (fullName.length > MAX_NAME) return { ok: false, message: `Tên khách tối đa ${MAX_NAME} ký tự.` };
  const phone = typeof b.phone === "string" ? chuanHoaSoHoSo(b.phone) : null; // ADR-0250 Đ5: số của hồ sơ nhận số nước ngoài
  if (!phone) return { ok: false, message: CAU_SO_HO_SO_SAI };
  return { ok: true, value: { kind: "new", fullName, phone } };
}

type MatchLike = Pick<PartyListItemDto, "kind" | "active">;

/** Hồ sơ trong danh sách trùng số chọn làm người đặt được không: chỉ cá nhân đang hoạt động (đại lý/tổ chức để lát sau — đặc tả §8 mục 2). */
export const canPickMatch = (m: MatchLike): boolean => m.kind === "PERSON" && m.active;

/**
 * Lý do một hồ sơ không chọn được (hiện cạnh tên); null = chọn được.
 * `coODatQuaDoiTac`: người đọc CÓ ô «Đặt qua đối tác» không (`coODatQuaDoiTac(staff)` ở phan-doi-tac-hien-thi.ts — người lập đơn không giữ quyền Đối tác). Không có ô thì câu không được trỏ tới nó
 * (Đối tác và tài khoản lai nhìn thấy câu này mà không có ô nào để chọn). Tham số BẮT BUỘC để không nơi gọi nào lặng lẽ rơi về câu cũ.
 */
export function matchNote(m: MatchLike, coODatQuaDoiTac: boolean): string | null {
  if (!m.active) return "đã ngưng";
  // sổ đại lý đợt 1 (Task 11): tổ chức được hưởng gắn vào đơn được, nhưng qua ô riêng (đặc tả §7), không qua ô tra SĐT
  // Ô đó nay là công tắc «Đơn của: Khách lẻ | Qua đối tác» (thiết kế lại màn Tạo đơn 18/10, ở cả form lẫn bảng «Đổi khách») — câu gọi đúng nhãn đang thấy.
  if (m.kind !== "PERSON") return coODatQuaDoiTac ? "tổ chức — đại lý thì bấm “Qua đối tác” ở hàng “Đơn của”" : "tổ chức — do văn phòng gắn bên đặt";
  return null;
}

/** SĐT đã đủ để tra hồ sơ chưa — cùng chuẩn với máy chủ (`GET /api/parties/lookup` chỉ nhận số Việt Nam 10 số). */
export const lookupReady = (phone: string): boolean => normalizePhone(phone) !== null;

/** Lựa chọn trên giao diện → trường gửi kèm đơn / bảng đổi khách. Hồ sơ mới lấy tên + SĐT đang gõ ở hai ô của đơn. */
export function bookerPayload(choice: BookerChoice, name: string, phone: string): { bookerPartyId: string | null } | { newBooker: { fullName: string; phone: string } } {
  if (choice.kind === "existing") return { bookerPartyId: choice.partyId };
  if (choice.kind === "new") return { newBooker: { fullName: name.trim(), phone: phone.trim() } };
  return { bookerPartyId: null };
}

/** Mẩu nhật ký khi người đặt đổi — CHỈ tên hiển thị, không SĐT (CLAUDE.md §5). null = không đổi. */
export function describeBookerChange(before: { id: string | null; name: string | null }, after: { id: string | null; name: string | null }): string | null {
  if (before.id === after.id) return null;
  const q = (n: string | null): string => `“${n ?? "?"}”`;
  if (before.id === null) return `gắn hồ sơ khách ${q(after.name)}`;
  if (after.id === null) return `bỏ gắn hồ sơ khách ${q(before.name)}`;
  return `đổi hồ sơ khách ${q(before.name)} → ${q(after.name)}`;
}

/**
 * Lớp chặn nhầm (thiết kế lại màn Tạo đơn 18/10, đặc tả §3 B): số điện thoại khách gõ vào trùng số của một đối tác ĐANG được hưởng hoa hồng
 * ⇒ hỏi lại "đơn này đặt qua đối tác đó?". `matches` = hồ sơ trùng số (`GET /api/parties/lookup`); `nguoiHuong` = kết quả `GET /api/pricing/nguoi-huong` (tra theo tên).
 * Trả đối tác ĐẦU TIÊN trong `matches` có `id` nằm trong `nguoiHuong` (tên lấy từ `nguoiHuong`); không có thì null. Chỉ gợi ý — không chặn lưu đơn.
 */
export function doiTacTrungSo(
  matches: readonly { id: string; displayName: string }[],
  nguoiHuong: readonly { partyId: string; ten: string }[],
): { partyId: string; ten: string } | null {
  for (const m of matches) {
    const d = nguoiHuong.find((n) => n.partyId === m.id);
    if (d) return { partyId: d.partyId, ten: d.ten };
  }
  return null;
}
