// MỘT bảng tiền tố mã định danh máy chủ sinh + MỘT hàm sinh mã. Thuần, không I/O. Bài `ma-dinh-danh.test.ts` canh «không hai loại bản ghi dùng chung một tiền tố».
/** Mỗi loại bản ghi có mã máy chủ sinh một dòng ở đây; tiền tố 2–3 chữ hoa. */
export const TIEN_TO_MA: readonly { tienTo: string; loai: string }[] = [
  { tienTo: "LD", loai: "Vai người dùng" },
  { tienTo: "MT", loai: "Cấp độ đại lý" },
  { tienTo: "DK", loai: "Phiếu đăng ký" },
  { tienTo: "MV", loai: "Lời mời vào tổ chức" }, // ADR-0213 Đ7 (mốc B2, Task 15)
  { tienTo: "VE", loai: "Số sê-ri vé điện tử" }, // ADR-0217 Đ1: không bí mật, khác mã vé
  { tienTo: "DD", loai: "Điểm đến" }, // ADR-0253 Đ1.2: dòng gieo mang mã viết sẵn trong migration 0219; điểm đến thêm sau do máy cấp
  { tienTo: "DV", loai: "Dịch vụ danh mục" }, // ADR-0242 Đ2.1: dịch vụ thêm trên Nền tảng (mã cũ từ Sheet giữ nguyên)
];
/** Hình dạng mã: tiền tố + `_` + 8 chữ hoa (khớp CODE_RE / MA_RE của các module). */
export const MA_DINH_DANH_RE = /^[A-Z]{2,3}_[A-Z]{8}$/;
/** Mã = `<tiền tố>_` + 8 chữ hoa; `bytes` lấy từ `crypto.getRandomValues` ở nơi gọi. Tiền tố ngoài bảng ⇒ ném lỗi. */
export function sinhMa(tienTo: string, bytes: Uint8Array): string {
  if (!TIEN_TO_MA.some((d) => d.tienTo === tienTo)) throw new Error(`Tiền tố mã không có trong bảng: ${tienTo}`);
  return tienTo + "_" + Array.from(bytes.slice(0, 8), (b) => String.fromCharCode(65 + (b % 26))).join("");
}
