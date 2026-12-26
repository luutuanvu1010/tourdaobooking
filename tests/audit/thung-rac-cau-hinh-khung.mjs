// BÀI QUÉT ĐƯỜNG ĐỌC CỦA CẤU HÌNH ĐÃ XOÁ — dịch vụ, vai trò (loại đối tác), cấp độ đại lý, mức hoa hồng (ADR-0238 Phần 3, Task 4 Bước 1; ADR-0238 Đ1 + tiêu chí 4;
// ADR-0164 Đ3–Đ4; ruling 2, 4, 16, 19 của sổ điều phối docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-thi-cong-nhat-ky.md). Phần CHUNG; SO_PHAN tệp mỏng
// src/thung-rac-quet-cau-hinh-<n>.test.ts, tệp thứ n gọi `kiemPhanCauHinh(n−1)`; mỗi phần tự dựng CSDL thử, gieo, rồi gọi đúng phần route của mình.
// DÙNG LẠI khung Phần 1 (tests/audit/thung-rac-quet-khung.mjs: thế giới thử `dungTheGioi` — 12 ghế + Toàn quyền, tổ chức, đơn Y, chuyến, phiếu, tin; bọc env.DB ghi câu SQL; danh
// sách route `ROUTE_QUET`, tham số `THAM_SO`, thân `THAN_GUI`, truy vấn `TRUY_VAN`) và khung Phần 2 (tests/audit/thung-rac-ho-so-khung.mjs: ô quyền đọc tĩnh `QUYEN_ROUTE`) bằng
// import, không sửa.
//
// CÁCH QUÉT (mỗi phần, CÙNG một CSDL thử — khung tests/audit/harness.mjs, cả ứng dụng thật):
//   1. Dựng thế giới của Phần 1. Lượt S0 (trước khi gieo): chữ nào route VỌNG LẠI từ truy vấn, và thân «trước khi có» để so từng byte (route công khai — ruling 2).
//   2. Gieo (gieoCauHinhSeXoa) — bốn bản ghi mang DẤU RIÊNG ở tên / mã, đi qua LỆNH THẬT khi tạo, gắn, dùng (Toàn quyền, Quản trị); dòng con «đã hết» không lệnh nào tạo được ở
//      ngày đã qua thì chèn ĐÚNG bộ cột câu chèn thật của module chủ (khuôn bài Task 2, 3). Dịch vụ sinh ở Google Sheet: chèn dòng catalog_item như bài Phần 1 / Task 2.
//      Lượt S1 = lượt NHẠY: route nào thấy dấu khi các bản ghi còn sống.
//   3. Tắt bằng nút có sẵn (ngừng bán, tắt vai trò, khoá cấp; mức đã ngừng từ khi tạo), kết thúc / gỡ những thứ «đang áp» bằng lệnh thật, rồi XOÁ bằng route Xoá thật (Toàn quyền):
//      POST /api/catalog/:code/xoa, /api/pricing/loai-doi-tac/:code/xoa, /muc-ta/:code/xoa, /hoa-hong/:id/xoa. Route từ chối ⇒ đỏ ở bước gieo. Lượt S2.
//   Biến thể: route GET không tham số gọi thêm `?q=<dấu tên dịch vụ>` và các truy vấn TRUY_VAN (Phần 1) + TRUY_VAN_CAU_HINH; route có tham số trỏ cấu hình (THAM_SO_CAU_HINH)
//   gọi với bản ghi đã xoá; route có tham số khác dùng THAM_SO của Phần 1 (đơn = đơn Y của Phần 1). Route công khai gọi một lần, không phiên.
//   ĐỎ khi (route, ghế) sau khi xoá:
//   (a) DẤU VẾT — hai lớp, chỉ tính dấu xuất hiện NHIỀU LẦN HƠN ở thân S0 của cùng lời gọi: «ten» (dấu tên dịch vụ / vai trò / cấp), «ma» (mã dịch vụ / vai trò / cấp, mã mức).
//       Được phép chỉ ở NGOAI_LE_CO_CHU_Y_CAU_HINH (bản chụp đơn cũ, dòng lịch sử — P2-1; mỗi route một lý do, lớp được phép kê từng route), TQ_DUOC_THAY_CAU_HINH (Toàn quyền: nhật ký,
//       trang Thùng rác) và đường dẫn mở thẳng của Toàn quyền (ADR-0238 Đ1).
//   (b) ĐƯỜNG DẪN MỞ THẲNG (`ganCauHinh`): ghế thấy bản ghi khi còn sống (S1 2xx) ⇒ 410 «Dữ liệu này đã bị xoá»; ghế không thấy ⇒ giữ đúng mã S1; Toàn quyền mở được (ruling 2).
//   (b') GIỐNG HỆT TỪNG BYTE (ruling 2: route công khai của đăng ký, route Đối tác thấy): BYTE_NHU_KHONG_CO — lời gọi `byte` trả ĐÚNG mã và thân như lời gọi đối chứng cùng lượt
//       (mã không có / tổ chức chưa từng có cấp; mã đối chứng thay bằng mã của bản ghi trước khi so); route công khai không tham số: thân S2 == thân S0.
//   (c) GIỮ TÊN (P2-1): route ở NGOAI_LE_CO_CHU_Y_CAU_HINH (mặc định `giuTen`) — thấy dấu tên ở S1 mà S2 trả 2xx thì S2 PHẢI còn dấu tên.
//   CHUA_LOC_CAU_HINH: route còn lộ — CHỈ CO LẠI (route có tên mà không còn lộ ⇒ đỏ «chưa lọc thừa»), trần TRAN_CHUA_LOC_CAU_HINH; RỖNG ở lần lưu cuối của Task 4.
//   CỔNG ĐỦ DANH SÁCH: mọi route quét phải được XẾP — thấy dấu ở S1 (có tên ở PHAI_NHAY_CAU_HINH — chống bỏ gieo); máy tự xếp «không đọc cấu hình» (có ghế 2xx ở S1 và mọi câu SQL
//   các lời gọi S1 đã chạy — trừ câu nền mỗi yêu cầu — không nhắc NGUON_CAU_HINH); hoặc có tên ở CHUA_NHAY_CAU_HINH (chỉ co lại) / KHONG_DOC_CAU_HINH / KHONG_VOI_TOI_CAU_HINH /
//   TRANG_THUNG_RAC_CAU_HINH. Chưa xếp ⇒ đỏ.
//   NGUON_CAU_HINH (tính MÁY từ lược đồ): bốn bảng gốc (catalog_item, pty_role_type, prc_rate_tier, prc_commission_rule) + prc_beneficiary_role + mọi bảng có trigger của 0199 đọc
//   một trong bốn view Thùng rác (bảng mang mã cấu hình — khảo sát Task 1) + mọi view nhắc chúng (bắc cầu).
//
// GIỚI HẠN (ghi để người sau biết bài KHÔNG phủ gì):
//   - Mức hoa hồng không có tên: dấu là MÃ MỨC. Màn hiện mức mà không kèm mã (chỉ đối tượng · phạm vi · tỉ lệ) thì bài không phân biệt được — lọc ở các màn đó dựa vào bài riêng
//     của Task 3 (`src/thung-rac-hoa-hong.test.ts` «Bước 2»).
//   - Không phép so SỐ: số đếm «cấu hình đang…» tính cả bản ghi đã xoá mà không mang tên / mã thì bài không bắt.
//   - Bộ xếp «không đọc cấu hình» chỉ thấy NHÁNH đã chạy ở S1.
//   - Dòng con «đã hết» gieo bằng câu chèn thật của module chủ (không lệnh nào tạo được dòng ở ngày đã qua); lệnh tạo / gắn / dùng khi còn sống thì qua route.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { ROOT, openDb } from "./harness.mjs";
import { GHE, GHE_TOAN_QUYEN, KHACH, ROUTE_QUET, THAM_SO, THAN_GUI, TRUY_VAN, dungTheGioi } from "./thung-rac-quet-khung.mjs";
import { QUYEN_ROUTE } from "./thung-rac-ho-so-khung.mjs";
import { CAU_DA_XOA } from "../../src/shared/thung-rac.ts";

export const SO_PHAN = 2;
const TAT_CA_GHE = [...GHE, GHE_TOAN_QUYEN];

// ---- Bốn bản ghi sẽ xoá và dấu riêng --------------------------------------------------------------------------------------------------------------------------
// Dấu tên: chữ g–z (không trùng mã thập lục phân của UUID / băm), không trùng dấu Phần 1 (Zq7, Ykw…), Phần 2 (Wqtkz, Hspvy, Pvqmz, Tcvqk); so không phân biệt hoa thường.
// Mã dịch vụ: chữ hoa g–z, không trùng mã dịch vụ của thế giới Phần 1 (ZB1, ZV1, ZV2, ZM1, ZM2). Mã vai trò (`LD_` + 8 chữ hoa), mã cấp (`MT_` + 8 chữ hoa), mã mức (UUID) do máy chủ
// sinh lúc gieo — so có biên (không khớp giữa một mã dài hơn).
export const DV = { ma: "ZWNKQ", ten: "Tour Đảo Vxrqm", dau: "Vxrqm" };
/**
 * DV2 = dịch vụ thứ hai mang CÙNG dấu tên, mã riêng — DỮ LIỆU ĐUA (khuôn TC của Phần 2): còn dấu Trả sau / Trả lúc check-in MỞ và cờ «Cần xác nhận đơn» mà đã vào Thùng rác (lệnh Xoá
 * chen giữa lúc đặt dấu và lúc đọc). Route Xoá thật từ chối khi còn dấu mở (409) nên dòng Thùng rác chèn bằng tay đúng bộ cột câu chèn thật — để bài canh các màn chỉ liệt kê dấu
 * MỞ (ruling 16: «chỉ dấu MỞ — rỗng, trừ đua»).
 */
export const DV2 = { ma: "ZXRWN", ten: "Tour Đảo Vxrqm Hai" };
export const LD = { ten: "Vai Người Dùng Rkvgx", dau: "Rkvgx" };
export const CAP = { ten: "Cấp Đại Lý Lzwhq", dau: "Lzwhq" };
/** Đối tác (ghế PARTNER của Phần 1) là người quản lý của hai tổ chức gieo riêng: TC_CAP có cấp riêng là CAP (ngừng trước khi xoá), TC_DOI_CHUNG chưa từng có cấp. */
const DOI_TAC_PTY = "pty-0d238400-0000-4000-8000-000000000007";
export const TC_CAP = "0d238609-0000-4000-8000-000000000001";
export const TC_DOI_CHUNG = "0d238609-0000-4000-8000-000000000002";
/** Hồ sơ cá nhân mang vai LD (gắn qua Danh bạ, kết thúc trước khi xoá). */
const HS_VAI = "0d238609-0000-4000-8000-000000000003";
/** Vòng sửa 1 (ruling 21): hai phiếu đăng ký xin vai LD — CẦN BỔ SUNG (còn sửa được) và TỪ CHỐI (đã quyết), qua lệnh thật của người xác minh. */
export const PHIEU_BS = "DK_WZXRQGVM";
export const PHIEU_TC = "DK_WZXRQGVN";
/** Vòng sửa 1: ảnh vé (byte cuối khác nhau mỗi vé). */
const PNG_VE = (b) => Buffer.from(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 5, 5, b])).toString("base64");
/** Mã cấu hình chưa từng có — đối chứng của route công khai / Đối tác (ruling 2). */
export const MA_KHONG_CO = { dv: "ZWNKX", ld: "LD_QWRTZXVN", cap: "MT_QWRTZXVN", muc: "0d238609-0000-4000-8000-0000000000ff" };
/** Khoảng ngày ĐÃ QUA, trước mọi đơn của thế giới thử (điều kiện Xoá mức theo DK_CHO_CHUP_BU không vướng; dòng «đã hết» không chặn Xoá). */
const P1 = "2025-03-01";
const P2 = "2025-03-31";
const AT = "2025-03-01T00:00:00.000Z";

const thoat = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const maCoBien = (s) => new RegExp(`(?<![A-Za-z0-9_])${thoat(s)}(?![A-Za-z0-9_])`, "g");
/** Dấu vết: [lớp, mẫu, nhãn]. Lớp «ten» / «ma». Mẫu mang cờ g — chỉ dùng qua `demKhop`. Mã sinh lúc gieo nên dựng theo f. */
export function dauVet(f) {
  const ds = [["ten", new RegExp(DV.dau, "gi"), "tên dịch vụ"], ["ten", new RegExp(LD.dau, "gi"), "tên vai trò"], ["ten", new RegExp(CAP.dau, "gi"), "tên cấp"], ["ma", maCoBien(DV.ma), "mã dịch vụ"],
    ["ma", maCoBien(DV2.ma), "mã dịch vụ hai"]];
  if (f?.ld) ds.push(["ma", maCoBien(f.ld), "mã vai trò"], ["ma", maCoBien(f.cap), "mã cấp"], ["ma", maCoBien(f.muc), "mã mức"]);
  return ds;
}
export const demKhop = (re, s) => (s.match(re) ?? []).length;
/** Nhãn dấu (kèm lớp) mà thân `text` mang NHIỀU LẦN HƠN thân S0 `goc` của cùng lời gọi. */
export const vetMoi = (text, goc, ds) => ds.filter(([, re]) => demKhop(re, text) > (goc === undefined ? 0 : demKhop(re, goc))).map(([l, , n]) => `${l}:${n}`);
const lopCua = (vet) => [...new Set(vet.map((v) => v.split(":")[0]))];

// ---- Danh sách chờ (chỉ co lại) / ngoại lệ có chủ ý / xếp nhóm ---------------------------------------------------------------------------------------------------

/** Route CÒN LỘ cấu hình đã xoá. Chỉ co lại; RỖNG ở lần lưu cuối của Task 4. Lúc lập (lần lưu 2 của Task 4) — chỗ lộ quan sát được ở S2, mỗi dòng một lỗi: */
export const CHUA_LOC_CAU_HINH = [
  // Lần lưu 3 của Task 4 đã lọc và rút (đỏ trước ở lần lưu 2): GET /api/cai-dat/xac-nhan-don, GET /api/tra-luc-checkin/dich-vu, …/cho-form (orders — chỉ màn hiển thị, cổng ghi đơn đọc
  // đủ); GET /api/pricing/cung-ung, GET /api/pricing/muc-ta, GET /api/pricing/phi-don/thu-tra (pricing — mã đầu vào đã xoá như mã không có); GET /api/parties (parties — cột roleCodes);
  // GET /api/tra-sau/goi-y (billing — tập cấp đã xoá do gốc lắp ráp tiêm, ruling 19), GET /api/tra-sau/dich-vu (billing — danh mục tiêm đã bỏ dịch vụ ở Thùng rác).
  // Ruling 23 (P3-Q3 = B) đã lọc và rút: GET /api/pricing/thu-tra — chạm cấu hình đã xoá ⇒ 410 cho ghế văn phòng, Toàn quyền xem đủ (xét như mở thẳng). RỖNG.
];

/**
 * Ngoại lệ CÓ CHỦ Ý (P2-1: bản chụp đơn cũ, dòng lịch sử) — từng route, không dùng mẫu. `duoc`: lớp dấu được phép (["ten"], ["ten","ma"]); `giuTen` (mặc định true): phép (c);
 * `chiNoiBo` (tuỳ chọn): ghế bên ngoài không được dấu nào. `dongLichSu` (tuỳ chọn — route TRỘN dòng lịch sử với dòng phải lọc): `{ mang, khoa, giaTri }` — dấu chỉ được nằm ở các phần
 * tử của mảng `mang` (gốc thân) có `khoa` thuộc `giaTri`; bỏ các phần tử đó đi mà thân còn dấu (so S0) ⇒ lộ. Gắn dấu theo DÒNG, không chỉ đếm số lần (`toiDa`).
 */
const LS = "dòng lịch sử (P2-1)";
export const NGOAI_LE_CO_CHU_Y_CAU_HINH = {
  "GET /api/parties/:id": { lyDo: `${LS}: vai đã kết thúc của hồ sơ giữ tên vai (Task 3 lần lưu 6 — dòng vai đã đóng mang tên từ ROLES_OF, giữ nguyên)`, duoc: ["ten", "ma"] },
  // Chỉ biến thể tcCap (gắn cấp riêng đã ngừng); biến thể hsVai (vai đang mở của hồ sơ) không được dấu nào — vai đã kết thúc rời màn này.
  "GET /api/pricing/ho-so/:id/hoa-hong": { lyDo: `${LS}: gắn cấp riêng đã ngừng của hồ sơ giữ tên cấp (Task 3 lần lưu 6 — tên cho lịch sử ở hoaHongHoSo)`, duoc: ["ten", "ma"], bienLichSu: ["tcCap"] },
  "GET /api/pricing/luat-ban": { lyDo: `${LS}: luật bán đã hết hạn nêu dịch vụ / vai trò (Task 2 quyết định 15; việc hoãn f — tenDichVuLichSu, cùng kết quả)`, duoc: ["ten", "ma"] },
  "GET /api/pricing/chuong-trinh-phi-don": { lyDo: `${LS}: chương trình phí đã qua ngày nêu dịch vụ của phạm vi (Task 2 quyết định 15; việc hoãn f)`, duoc: ["ten", "ma"] },
  "GET /api/ve/lo": { lyDo: "sổ vé (ADR-0164 Đ2; Task 2 quyết định 15): lô vé là chứng từ kho của dịch vụ, giữ tên dịch vụ", duoc: ["ten", "ma"] },
  "GET /api/ve/lo/:id/ve-trong-lo": { lyDo: "sổ vé (ADR-0164 Đ2; Task 2 quyết định 15): vé trong lô nêu tên dịch vụ của lô", duoc: ["ten", "ma"] },
  // Vòng sửa 1 — ruling 22 (khuôn sổ vé): kho vé (lô đã kích hoạt, vé đã huỷ), lô đã huỷ, tìm vé theo số sê-ri.
  "GET /api/ve/kho": { lyDo: "sổ vé (ruling 22; ADR-0164 Đ2): kho nêu tên dịch vụ của lô đã kích hoạt", duoc: ["ten", "ma"] },
  "GET /api/ve/lo-da-huy": { lyDo: "sổ vé (ruling 22; ADR-0164 Đ2): lô đã huỷ nêu tên dịch vụ của lô", duoc: ["ten", "ma"] },
  "GET /api/ve/tim": { lyDo: "sổ vé (ruling 22; ADR-0164 Đ2): tìm vé theo số sê-ri nêu tên dịch vụ của lô", duoc: ["ten", "ma"] },
  // Vòng sửa 1 — ruling 21: phiếu ĐÃ QUYẾT (từ chối) là chứng từ cũ, giữ tên vai; phiếu còn sửa được (cần bổ sung) không được dấu nào (đã lọc).
  "GET /api/dang-ky/phieu/:id": { lyDo: "ruling 21 (chứng từ cũ — P2-1): phiếu đăng ký đã quyết giữ tên vai đã xin", duoc: ["ten", "ma"], bienLichSu: ["tuChoi"] },
  // Hàng chờ trộn hai phiếu gieo: TỪ CHỐI (đã quyết — giữ tên, một dòng) và CẦN BỔ SUNG (còn sửa được — phải lọc): mỗi dấu tối đa MỘT lần, và chỉ ở DÒNG phiếu từ chối (đợt sửa cuối,
  // n2 của soát Task 4: lọc nhầm dòng từ chối mà lộ dòng cần bổ sung vẫn ra «một lần» — `toiDa` một mình không bắt).
  "GET /api/dang-ky/hang-cho": {
    lyDo: "ruling 21 (chứng từ cũ — P2-1): dòng phiếu đã quyết trong hàng chờ giữ tên vai; dòng phiếu còn sửa được như chưa chọn vai", duoc: ["ten", "ma"], toiDa: { ten: 1, ma: 1 },
    dongLichSu: { mang: "phieu", khoa: "id", giaTri: [PHIEU_TC] },
  },
  "GET /api/dang-ky/phieu/:id/xem-duyet": { lyDo: "ruling 21 (chứng từ cũ — P2-1): tóm tắt phiếu đăng ký đã quyết giữ tên vai đã xin", duoc: ["ten", "ma"], bienLichSu: ["tuChoi"] },
};

/** Route Toàn quyền ĐƯỢC thấy mọi dấu. Ghế khác vẫn quét đủ. */
export const TQ_DUOC_THAY_CAU_HINH = {
  "GET /api/dang-ky/thung-rac": "trang «Thùng rác» mục Phiếu đăng ký (ADR-0264 Đ2): chỉ Quản trị hệ thống (ô data.restore) — ghế khác 403 trước mọi câu đọc; thân chỉ mã phiếu, trạng thái, tên loại vai, mốc, tên NHÂN VIÊN đã xoá — không tên, liên hệ, giấy tờ của người đăng ký. Khung thử không gieo phiếu đã xoá nên Toàn quyền thấy danh sách rỗng",
  "GET /api/audit": "nhật ký: chỉ Toàn quyền đọc (ô audit.view), không bao giờ lọc hay xoá (ADR-0238 Đ1)",
  "GET /api/catalog/thung-rac": "trang «Thùng rác» khối Dịch vụ (ADR-0238 Đ6, Task 2): Toàn quyền xem bản ghi đã xoá — ghế khác 403 (TRANG_THUNG_RAC_CAU_HINH)",
  "GET /api/pricing/thung-rac": "trang «Thùng rác» khối Vai trò, Cấp, Mức (ADR-0238 Đ6, Task 3): Toàn quyền xem bản ghi đã xoá — ghế khác 403 (TRANG_THUNG_RAC_CAU_HINH)",
};

/** Trang Thùng rác của cấu hình (ADR-0238 Đ6; Task 2, 3): chỉ có nội dung SAU khi xoá — Toàn quyền PHẢI thấy dấu tên / mã của bản ghi vừa xoá ở S2, ghế khác 403 ở S1 và S2. */
export const TRANG_THUNG_RAC_CAU_HINH = {
  "GET /api/catalog/thung-rac": "khối Dịch vụ — DV (route Xoá) và DV2 (dữ liệu đua)",
  "GET /api/pricing/thung-rac": "khối Vai trò, Cấp, Mức — LD, CAP, M",
};

/** Đường dẫn mở thẳng mà Toàn quyền được mở (miễn (a)(b) với Toàn quyền). */
export const CHI_TIET_MO_THANG_CAU_HINH = {};

/** Trần số mục hai danh sách tạm (lúc lập). Chỉ được HẠ, số mục PHẢI BẰNG trần. */
export const TRAN_CHUA_LOC_CAU_HINH = 0; // 10 lúc lập (lần lưu 2 của Task 4); lần lưu 3: −9 (lọc ở orders, pricing, parties, billing); ruling 23: −1 (thu-tra) ⇒ RỖNG
export const TRAN_CHUA_NHAY_CAU_HINH = 0; // 10 lúc lập (lần lưu 2 của Task 4); vòng sửa 1: −8 gieo tới, −2 «không với tới» ⇒ RỖNG

/** Route PHẢI thấy dấu ở lượt nhạy S1 với ít nhất một ghế. */
export const PHAI_NHAY_CAU_HINH = [
  "GET /api/audit", "GET /api/cai-dat/xac-nhan-don", "GET /api/catalog", "GET /api/catalog/:code/anh", "GET /api/catalog/:code/chi-tiet", "GET /api/catalog/:code/group-history",
  "GET /api/catalog/admin", "GET /api/catalog/co-ve", "GET /api/catalog/dac-diem", "GET /api/catalog/for-order", "GET /api/catalog/nguon-ve", "GET /api/catalog/quan-ly-ban",
  "GET /api/catalog/so-ho-tro", "GET /api/dang-ky/cau-hinh", "GET /api/dang-ky/chinh-sach", "GET /api/parties", "GET /api/parties/:id", "GET /api/parties/meta",
  "GET /api/pricing/cap-cua-to-chuc/:id", "GET /api/pricing/cap-dai-ly", "GET /api/pricing/cap-hien-hanh", "GET /api/pricing/cap-mac-dinh", "GET /api/pricing/cap-mac-dinh/se-ap",
  "GET /api/pricing/chuong-trinh-phi-don", "GET /api/pricing/cung-ung", "GET /api/pricing/giam-phi-don", "GET /api/pricing/ho-so/:id/hoa-hong", "GET /api/pricing/hoa-hong",
  "GET /api/pricing/hoa-hong/:id/sua", "GET /api/pricing/loai-doi-tac", "GET /api/pricing/luat-ban", "GET /api/pricing/muc-ta", "GET /api/pricing/phi-don",
  "GET /api/pricing/phi-don/dich-vu-chua-co-phi", "GET /api/pricing/thu-tra", "GET /api/tra-luc-checkin/dich-vu", "GET /api/tra-luc-checkin/dich-vu/cho-form", "GET /api/tra-sau/dich-vu",
  "GET /api/tra-sau/goi-y", "GET /api/ve/lo", "GET /api/ve/lo/:id/ve-trong-lo",
  // Vòng sửa 1: gieo tới (phiếu đăng ký, giá mùa vụ / ngừng bán theo ngày sắp áp, sổ vé).
  "GET /api/dang-ky/hang-cho", "GET /api/dang-ky/phieu/:id", "GET /api/dang-ky/phieu/:id/xem-duyet", "GET /api/catalog/gia-mua-vu", "GET /api/catalog/ngung-ban-ngay",
  "GET /api/ve/kho", "GET /api/ve/lo-da-huy", "GET /api/ve/tim",
];
/** Route ĐỌC cấu hình mà gieo CHƯA tới (thấy dấu ở S1). Chỉ co lại. Mỗi dòng: cần gieo gì. */
// Vòng sửa 1 (Task 4): RỖNG — mười route đã gieo tới bằng lệnh thật (phiếu đăng ký cần bổ sung / từ chối; giá mùa vụ, ngừng bán theo ngày sắp áp rồi kết thúc; lô vé đã kích hoạt, lô đã
// huỷ, tìm vé) hoặc xếp «không với tới» có lý do (đối chiếu vé, lượt quét).
export const CHUA_NHAY_CAU_HINH = {};
/** Route ĐÃ ĐỌC mã và KHÔNG trả tên / mã cấu hình — ghi tay, CHỈ cho route máy không tự xếp được. */
const THAM_GIA = "tham số giả của khung thử ⇒ 404 / 403 / 409 mọi ghế — byte ảnh / tệp hay bản ghi không thuộc cấu hình, không tên / mã cấu hình";
export const KHONG_DOC_CAU_HINH = {
  "GET /api/orders/:id": "`loadOrderView` gắn cờ `transferEnabled` của từng dịch vụ trong đơn (đọc view công bố `v_ctl_service_transfer`: chỉ khoá + cờ đúng/sai, để trang đơn ẩn khối «Đưa đón») — không tên / mã nhóm hay quy tắc",
  "GET /api/dispatch/mine": "`loadOrderView` gắn cờ `transferEnabled` của từng dịch vụ trong đơn (đọc view công bố `v_ctl_service_transfer`: chỉ khoá + cờ đúng/sai, để trang đơn ẩn khối «Đưa đón») — không tên / mã nhóm hay quy tắc",
  "GET /api/orders/:id/cong-no-dai-ly": "`loadOrderView` gắn cờ `transferEnabled` của từng dịch vụ trong đơn (đọc view công bố `v_ctl_service_transfer`: chỉ khoá + cờ đúng/sai, để trang đơn ẩn khối «Đưa đón») — không tên / mã nhóm hay quy tắc",
  "GET /api/orders/:id/receipt": "`loadOrderView` gắn cờ `transferEnabled` của từng dịch vụ trong đơn (đọc view công bố `v_ctl_service_transfer`: chỉ khoá + cờ đúng/sai, để trang đơn ẩn khối «Đưa đón») — không tên / mã nhóm hay quy tắc",
  "GET /api/orders/:id/payments": "`loadOrderView` gắn cờ `transferEnabled` của từng dịch vụ trong đơn (đọc view công bố `v_ctl_service_transfer`: chỉ khoá + cờ đúng/sai, để trang đơn ẩn khối «Đưa đón») — không tên / mã nhóm hay quy tắc",
  "GET /api/orders/:id/qr-thanh-toan": "`loadOrderView` gắn cờ `transferEnabled` của từng dịch vụ trong đơn (đọc view công bố `v_ctl_service_transfer`: chỉ khoá + cờ đúng/sai, để trang đơn ẩn khối «Đưa đón») — không tên / mã nhóm hay quy tắc",
  "GET /api/orders/:id/thuong-mai": "`loadOrderView` gắn cờ `transferEnabled` của từng dịch vụ trong đơn (đọc view công bố `v_ctl_service_transfer`: chỉ khoá + cờ đúng/sai, để trang đơn ẩn khối «Đưa đón») — không tên / mã nhóm hay quy tắc",
  "GET /api/orders/:id/tien-khach": "`donChoBienNhan` → `loadOrderView` gắn cờ `transferEnabled` (đọc view công bố `v_ctl_service_transfer`: chỉ khoá + cờ đúng/sai); thân route chỉ trả các số tiền của khách ({ tienKhach }) — không tên / mã nhóm hay quy tắc",
  "GET /api/catalog/dac-diem/dem-chua-khai": "chỉ một số đếm ({ soChuaKhai }) — không tên / mã dịch vụ",
  "GET /api/catalog/dem-xung-dot": "chỉ một số đếm ({ conflictCount }) — không tên / mã dịch vụ",
  "GET /api/dang-ky/hau-kiem/cua-toi": "ADR-0257 Đ4.2: thẻ hậu kiểm của chính người gọi — câu nối phiếu (dk_registration) với kết luận hậu kiểm, chỉ trả câu lý do của danh sách đóng ({ canBoSung }) — không tên / mã vai, cấp, dịch vụ",
  "GET /api/catalog/groups": "danh sách NHÓM và số dịch vụ hiển thị của nhóm (bỏ dịch vụ đã xoá — Task 3 lần lưu 7) — không tên / mã dịch vụ",
  "GET /api/pricing/muc-rieng/:id/sua": "xem trước Sửa một gắn cấp riêng: thân chỉ cách sửa + ngày sớm nhất — không tên / mã cấp (gọi trên gắn của cấp CAP đã xoá)",
  "GET /api/pricing/muc-ta/gan/:id/sua": "xem trước Sửa một gắn vai trò ↔ cấp: thân chỉ cách sửa + ngày sớm nhất — không tên / mã cấp",
  "GET /api/pricing/phi-don/thu-tra": "thử tra phí đưa đón: thân chỉ kết quả tính (trạng thái, số tiền, dòng thừa) — mã dịch vụ / cấp đầu vào kiểm như mã không có (phép (b'), ruling 2)",
  "GET /api/staff": "đọc bảng loại vai để dựng vai TÀI KHOẢN (nhóm nội bộ) — vai trò (loại đối tác, nhóm OTHER) không vào thân: S1 không thấy dấu dù LD đang sống",
  "GET /api/ve/lo/:id/xem-truoc-huy": "chỉ đếm vé của lô — không tên / mã dịch vụ",
  "GET /api/account/passkeys": "khoá Face ID của chính người gọi (khung thử tắt Face ID ⇒ 503)",
  "GET /api/bang-tin": "kênh WebSocket Bảng tin (khung thử không mở được — 426)",
  "GET /api/sessions/policy/preview": "xem trước chính sách phiên đăng nhập (thiếu tham số ⇒ 400) — không đọc cấu hình",
  "GET /api/staff/quyen-xoa-theo-vai/xem-truoc": "xem trước công tắc «Quyền xoá» theo vai (thiếu tham số ⇒ 400) — chỉ số đếm tài khoản",
  "GET /api/anh-ban-giao/anh/:anhId": THAM_GIA, "GET /api/feedback/:id/tep/:tid": THAM_GIA, "GET /api/parties/:id/documents/:did/tep": THAM_GIA,
  "GET /api/parties/:id/documents/:did/tep/:tid": THAM_GIA, "GET /api/dang-ky/phieu/:id/tep/:tid": THAM_GIA, "GET /api/orders/:id/khoan-nop/:nopId/bien-lai": THAM_GIA,
  "GET /api/orders/:id/payments/:receiptId/bien-lai": THAM_GIA, "GET /api/ve-khach/:token/anh/:slot": THAM_GIA, "GET /api/ve/anh/:allocationId": THAM_GIA,
  "GET /api/ve/lo-da-huy/:veId/anh": THAM_GIA, "GET /api/parties/:id/tai-khoan-nhan-tien": THAM_GIA, "GET /api/parties/phieu-xoa/:pid": THAM_GIA, "GET /api/parties/xac-minh/:pid": THAM_GIA,
  "GET /api/van-chuyen/chuyen/:id/xe-nhan": THAM_GIA, "GET /api/van-chuyen/cuoc-cua-toi/:id/xe-nhan": THAM_GIA,
};
/** Route đọc cấu hình nhưng không ghế nào tới được phần đó trong khung thử (thiếu tham số, cổng ngoài, phiên riêng…). */
const KHONG_AI_MANG_VAI = "vai của chính người gọi / tổ chức người gọi quản lý — không ghế nào mang vai LD; vai trò đã xoá không còn hồ sơ nào mang (điều kiện Xoá đếm mọi dòng vai chưa kết thúc — ruling 10)";
export const KHONG_VOI_TOI_CAU_HINH = {
  "GET /api/catalog/chinh-sach-gia": "ADR-0266: chính sách giá của MỘT nhóm — thiếu tham số ?nhom ⇒ 404 mọi ghế; dòng giá và danh sách dịch vụ làm sẵn bỏ dịch vụ ở Thùng rác (`dichVuHienTai` lọc `maDichVuDaXoa`) — ca chạy thật ở src/modules/catalog/chinh-sach-gia-route.test.ts «ADR-0238 Phần 3»",
  "GET /api/dang-ky/thung-rac": "trang «Thùng rác» mục Phiếu đăng ký (ADR-0264 Đ2): chỉ Quản trị hệ thống (ô data.restore) — ghế khác 403 trước mọi câu đọc; thân chỉ mã phiếu, trạng thái, tên loại vai, mốc, tên NHÂN VIÊN đã xoá — không tên, liên hệ, giấy tờ của người đăng ký. Khung thử không gieo phiếu đã xoá nên Toàn quyền thấy danh sách rỗng",
  // Có ca chạy thật riêng (cookie đăng ký thật): src/thung-rac-cau-hinh-ghi.test.ts «Ruling 20 …» — phiếu có vai (cá nhân / tổ chức) là vai trò đã xoá trả GIỐNG HỆT từng byte
  // chính phiếu đó khi chưa chọn vai (đã lọc ở dtoPhieu, lần lưu 00d3aba9e; cờ GET_PHIEU_CON_LO = false).
  "GET /api/dang-ky/phieu": "phiếu của chính người đăng ký — cần cookie đăng ký (ADR-0206); khung quét không có ⇒ 401 — ca chạy thật ở src/thung-rac-cau-hinh-ghi.test.ts",
  "GET /api/parties/cua-toi": KHONG_AI_MANG_VAI,
  // ADR-0243 Đ1 (điều phối 8/12, Q2 của Task 2): khung chỉ gửi MỘT thân cố định cho route POST (THAN_GUI của khung Phần 1).
  "POST /api/orders/tinh-thu-ho": "số điền sẵn của ô «nhờ thu hộ» (ADR-0284 Đ4): chỉ một cờ và một con số — không tên dịch vụ, nhóm, mức nào",
  "POST /api/orders/tinh-thu":
    "tính thử hoa hồng — quan sát (Task 2, 8/12): THAN_GUI chỉ gửi dịch vụ ZB1 còn sống (tuCach = tổ chức của khung); ở S0, S1, S2 chỉ ghế «PARTNER bên đặt + người quản lý tổ chức» nhận 200 (dòng «Tour thường», chờ cài mức vì mức M của ZB1 chỉ hiệu lực P1–P2), ghế lai 403 not_acting_for_org, mọi ghế khác 403 — thân không bao giờ nhắc DV nên không ghế nào thấy dấu. Ca chạy thật riêng: «Thùng rác: tính thử với mã dịch vụ đã xoá …» ở src/modules/orders/tinh-thu-route.test.ts — mã đã xoá trả GIỐNG HỆT từng byte mã không có (cùng câu với POST /api/orders). Hai lớp chặn: validationContext / danhMucConSong bỏ dịch vụ đã xoá khỏi danh mục; validateService từ chối dịch vụ đang ẩn bằng đúng câu của mã không có, mà dịch vụ đã xoá luôn đã ngừng bán — ca chạy thật xanh khi còn MỘT lớp, nên không bắt được việc bỏ một lớp",
  "GET /api/parties/:id/to-chuc": "màn tổ chức của một hồ sơ — tham số Phần 1 không phải tổ chức ⇒ 403 / 404; vai của tổ chức: " + KHONG_AI_MANG_VAI,
  "POST /api/parties/:id/merge/preview": "xem trước gộp hai hồ sơ của thế giới Phần 1 — không hồ sơ nào mang vai LD; vai đã kết thúc của hồ sơ là dòng lịch sử như GET /api/parties/:id",
  "GET /api/ve/don/:orderId": "vé của đơn Y (dịch vụ ZV1 sống) — tên dịch vụ trên vé của đơn là bản chụp của đơn (ngoại lệ có chủ ý), không gieo đơn mang dịch vụ đã xoá",
  "GET /api/ve/don/:orderId/tung-ve": "từng vé của đơn Y (đặc tả 2026-12-08; dịch vụ ZV1 sống) — tên dịch vụ lấy theo lô vé như sổ vé (GET /api/ve/tim); không gieo đơn mang dịch vụ đã xoá",
  "GET /ve/:token": "trang vé của khách theo token (token giả ⇒ 404) — tên dịch vụ trên vé là bản chụp của đơn",
  // Vòng sửa 1: lô vé kích hoạt (vé huỷ) và lô đã huỷ gieo bằng lệnh thật mà hai màn không thấy dấu ở S1. Đợt sửa cuối (n3 của soát Task 4): phần «chỉ tới được qua đơn… nếu có thì là sổ vé»
  // của hai lý do dưới CHỈ DỰA VÀO ĐỌC MÃ — chưa có ca chạy (lệnh quét gieo nhận 200 / 400 / 404 / 409, không gieo đơn đã giao có vé của dịch vụ đã xoá); phần «lô gieo không hiện» là quan sát.
  "GET /api/ve/doi-chieu": "đối chiếu vé đã cấp cho ĐƠN — quan sát: lô gieo (kích hoạt, vé huỷ) không hiện ở S1; đọc mã (chưa có ca chạy): chỉ tới được qua một đơn có vé của dịch vụ, khung thử không gieo đơn mang dịch vụ đã xoá (quyết định 5); nếu có (đơn đã giao không chặn Xoá — Task 2 quyết định 6) thì màn này là sổ vé (ruling 22)",
  "GET /api/ve/luot-quet": "lượt quét vé — quan sát: màn này không thấy dấu ở S1 dù có một lượt quét gieo trên vé lô A (lệnh quét nhận 200 / 400 / 404 / 409); đọc mã (chưa có ca chạy): chỉ tới được qua vé đã cấp cho một ĐƠN, khung thử không gieo đơn mang dịch vụ đã xoá (quyết định 5); nếu có (đơn đã giao không chặn Xoá — Task 2 quyết định 6) thì là sổ vé (ruling 22)",
};

// ---- Route: tham số, truy vấn ---------------------------------------------------------------------------------------------------------------------------------
const CONG_KHAI = new Set(ROUTE_QUET.filter((k) => QUYEN_ROUTE.get(k) === "public"));

/**
 * Tham số trỏ bản ghi cấu hình (hoặc tổ chức gieo riêng). Mỗi dòng: (f) => [{ bien, duong, ganCauHinh?, byte?, doiChung? }]; f.ld vắng (lượt S0) ⇒ chỉ lời gọi không phụ thuộc gieo.
 * `ganCauHinh`: đường dẫn MỞ THẲNG bản ghi đã xoá ⇒ phép (b). `byte` + `doiChung`: phép (b') — lời gọi `doiChung` (đường dẫn đối chứng) chạy cùng lượt, thân phải giống từng byte.
 */
const NGAY_CU = "2025-03-15"; // trong khoảng P1–P2 của mức M và các dòng «đã hết»
const mo = (f, bien, duong, s1ThayDuoc) => (f.ld ? [{ bien, duong, ganCauHinh: true, ...(s1ThayDuoc ? { s1ThayDuoc } : {}) }] : []);
export const THAM_SO_CAU_HINH = {
  // Mở thẳng dịch vụ đã xoá (Task 2 lần lưu 4): ghế vốn xem được ⇒ 410, Toàn quyền mở được.
  "GET /api/catalog/:code/chi-tiet": (f) => mo(f, "dv", `/api/catalog/${DV.ma}/chi-tiet`),
  "GET /api/catalog/:code/group-history": (f) => mo(f, "dv", `/api/catalog/${DV.ma}/group-history`),
  // Dịch vụ chưa có ảnh: ghế xem được nhận 404 «chưa có ảnh» ở S1 (ghế không quyền 403) — 404 ở S1 tính là «thấy bản ghi».
  "GET /api/catalog/:code/anh": (f) => mo(f, "dv", `/api/catalog/${DV.ma}/anh`, [404]),
  // Mở thẳng mức đã xoá (Task 3 lần lưu 5).
  // Mức đã ngừng: xem trước Sửa trả 400 câu cố định cho ghế xem được ở S1 — 400 ở S1 tính là «thấy bản ghi».
  "GET /api/pricing/hoa-hong/:id/sua": (f) => mo(f, "muc", `/api/pricing/hoa-hong/${f.muc}/sua`, [400]),
  // Ruling 2: route Đối tác thấy — tổ chức có cấp riêng là cấp đã xoá (đã ngừng) trả GIỐNG HỆT tổ chức chưa từng có cấp (mã đối chứng thay bằng mã TC_CAP trước khi so).
  "GET /api/pricing/cap-cua-to-chuc/:id": (f) => (f.ld ? [{ bien: "tcCap", duong: `/api/pricing/cap-cua-to-chuc/${TC_CAP}`, byte: true, doiChung: { duong: `/api/pricing/cap-cua-to-chuc/${TC_DOI_CHUNG}`, thay: [TC_DOI_CHUNG, TC_CAP] } }] : []),
  // Hồ sơ gieo riêng: TC_CAP (cấp riêng là CAP), HS_VAI (mang vai LD rồi kết thúc).
  "GET /api/pricing/ho-so/:id/hoa-hong": (f) => (f.ld ? [{ bien: "tcCap", duong: `/api/pricing/ho-so/${TC_CAP}/hoa-hong` }, { bien: "hsVai", duong: `/api/pricing/ho-so/${HS_VAI}/hoa-hong` }] : []),
  "GET /api/parties/:id": (f) => (f.ld ? [{ bien: "tcCap", duong: `/api/parties/${TC_CAP}` }, { bien: "hsVai", duong: `/api/parties/${HS_VAI}` }] : []),
  "GET /api/pricing/muc-rieng/:id/sua": (f) => (f.ld ? [{ bien: "capRieng", duong: `/api/pricing/muc-rieng/${f.capRieng}/sua` }] : []),
  // Vòng sửa 1 (ruling 21): phiếu cần bổ sung (còn sửa được) và phiếu từ chối (đã quyết) xin vai LD.
  "GET /api/dang-ky/phieu/:id": (f) => (f.ld ? [{ bien: "boSung", duong: `/api/dang-ky/phieu/${PHIEU_BS}` }, { bien: "tuChoi", duong: `/api/dang-ky/phieu/${PHIEU_TC}` }] : []),
  "GET /api/dang-ky/phieu/:id/xem-duyet": (f) => (f.ld ? [{ bien: "boSung", duong: `/api/dang-ky/phieu/${PHIEU_BS}/xem-duyet` }, { bien: "tuChoi", duong: `/api/dang-ky/phieu/${PHIEU_TC}/xem-duyet` }] : []),
  // Lô vé của dịch vụ (lệnh thật, chưa kích hoạt, không vé).
  "GET /api/ve/lo/:id/ve-trong-lo": (f) => (f.ld ? [{ bien: "loDv", duong: `/api/ve/lo/${f.lo}/ve-trong-lo` }] : []),
  "GET /api/ve/lo/:id/xem-truoc-huy": (f) => (f.ld ? [{ bien: "loDv", duong: `/api/ve/lo/${f.lo}/xem-truoc-huy` }] : []),
};
/** Route công khai không tham số mà thân S2 phải BẰNG thân S0 «trước khi có» (ruling 2: không cho dò cấu hình đã xoá). */
export const BYTE_NHU_TRUOC_KHI_CO = {
  "GET /api/dang-ky/cau-hinh": "cấu hình đăng ký công khai: vai trò đã xoá (đã gỡ khỏi danh sách mở, đã tắt) — thân như trước khi vai trò có",
};
/** Truy vấn thêm theo dấu / mã cấu hình (route tìm, lọc, thử tra). Mỗi dòng: { nhãn: (f) => chuỗi truy vấn } — f.ld vắng (S0) ⇒ hàm trả null thì bỏ. */
export const TRUY_VAN_CAU_HINH = {
  // «Thử tra» mức hoa hồng ở ngày cũ (việc hoãn Task 3 «i»; quyết định 18 Task 3): theo vai trò LD (mức M), theo Đại lý lữ hành + dịch vụ DV (mức theo dịch vụ đã hết).
  // Ruling 23: ba biến thể chạm cấu hình đã xoá (dịch vụ đầu vào; mức thắng; cấp riêng + dịch vụ) ⇒ mở thẳng (410 văn phòng, Toàn quyền đủ). Nhánh `loai` giữ 400 (vai trò đã tắt).
  "GET /api/pricing/thu-tra": {
    loaiLd: (f) => (f.ld ? `loai=${f.ld}&dichVu=ZB1&ngay=${NGAY_CU}` : null), taDv: { qs: () => `loai=TRAVEL_AGENCY&dichVu=${DV.ma}&ngay=${NGAY_CU}`, mo: true },
    taZb1: { qs: () => `loai=TRAVEL_AGENCY&dichVu=ZB1&ngay=${NGAY_CU}`, mo: true }, tcCap: { qs: () => `doiTac=${TC_CAP}&dichVu=${DV.ma}&ngay=${NGAY_CU}`, mo: true },
  },
  // «Thử tra» phí đưa đón ở ngày cũ (ruling 16; vùng NGOAI_VUNG có sẵn từ migration): mã dịch vụ / cấp đã xoá trả GIỐNG HỆT mã không có (ruling 2; Task 2 quyết định 11 — đầu vào
  // kiểm bằng danh mục còn sống).
  "GET /api/pricing/phi-don/thu-tra": {
    dvCu: { qs: () => `vung=NGOAI_VUNG&chieu=OUT&xeRieng=0&dichVu=${DV.ma}&soKhach=1&ngay=${NGAY_CU}`, doiChung: () => `vung=NGOAI_VUNG&chieu=OUT&xeRieng=0&dichVu=${MA_KHONG_CO.dv}&soKhach=1&ngay=${NGAY_CU}`, thay: () => [MA_KHONG_CO.dv, DV.ma] },
    capCu: {
      qs: (f) => (f.ld ? `vung=NGOAI_VUNG&chieu=OUT&xeRieng=0&dichVu=ZB1&cap=${f.cap}&soKhach=1&ngay=${NGAY_CU}` : null),
      doiChung: () => `vung=NGOAI_VUNG&chieu=OUT&xeRieng=0&dichVu=ZB1&cap=${MA_KHONG_CO.cap}&soKhach=1&ngay=${NGAY_CU}`, thay: (f) => [MA_KHONG_CO.cap, f.cap],
    },
  },
  "GET /api/pricing/cap-mac-dinh/se-ap": { loaiLd: (f) => (f.ld ? `loai=${f.ld}` : null) },
  "GET /api/ve/tim": { seriA: (f) => (f.ld ? `soSeri=${f.loA.soSeri}` : null), seriB: (f) => (f.ld ? `soSeri=${f.loB.soSeri}` : null) }, // vòng sửa 1
};

/** Dữ kiện theo hình của Phần 1 (THAM_SO / THAN_GUI / TRUY_VAN của khung Phần 1): đơn = đơn Y của Phần 1 (có từ trước S0), chuyến = chuyến gián đoạn. */
const fPhan1 = (f) => ({ ...f.nen, x1: f.nen.y, xoa: [f.nen.y], chuyenX: f.nen.chuyenGianDoan, phieu: f.nen.phieu });

/** Các lời gọi của một route: { bien, method, duong, than, ganCauHinh, byte, doiChung }. */
function loiGoi(k, f) {
  const [method, path] = k.split(" ");
  const fp = fPhan1(f);
  const than = THAN_GUI[k]?.(fp);
  const chuan = (t) => ({ method, than, ganCauHinh: false, byte: false, doiChung: null, ...t });
  if (path.includes(":")) {
    if (THAM_SO_CAU_HINH[k]) return THAM_SO_CAU_HINH[k](f).map(chuan);
    return [chuan({ bien: "", duong: THAM_SO[k](fp, fp.x1).duong })];
  }
  if (method !== "GET") return [chuan({ bien: "", duong: path })];
  const ds = [chuan({ bien: "", duong: path }), chuan({ bien: "q", duong: `${path}?q=${DV.dau}` })];
  for (const [ten, qs] of Object.entries(TRUY_VAN[k] ?? {})) ds.push(chuan({ bien: ten, duong: `${path}?${qs(fp)}` }));
  for (const [ten, qs] of Object.entries(TRUY_VAN_CAU_HINH[k] ?? {})) {
    if (typeof qs === "function") {
      const chuoi = qs(f);
      if (chuoi !== null) ds.push(chuan({ bien: ten, duong: `${path}?${chuoi}` }));
      continue;
    }
    const chuoi = qs.qs(f);
    if (chuoi === null) continue;
    // { qs, mo: true } (ruling 23): truy vấn chạm cấu hình đã xoá ⇒ xét như đường dẫn MỞ THẲNG (phép b: ghế thấy ở S1 ⇒ 410 câu chung; Toàn quyền xem đủ).
    if (qs.mo) { ds.push(chuan({ bien: ten, duong: `${path}?${chuoi}`, ganCauHinh: true })); continue; }
    // { qs, doiChung, thay }: phép (b') — cùng lượt gọi thêm truy vấn đối chứng (mã không có), thay mã đối chứng bằng mã của bản ghi rồi so từng byte.
    ds.push(chuan({ bien: ten, duong: `${path}?${chuoi}`, byte: true, doiChung: { duong: `${path}?${qs.doiChung(f)}`, thay: qs.thay(f) } }));
  }
  // Route công khai không tham số có tên ở BYTE_NHU_TRUOC_KHI_CO: thân S2 phải BẰNG thân S0 (ruling 2 — như khi bản ghi chưa có).
  if (BYTE_NHU_TRUOC_KHI_CO[k]) ds[0].byte = true;
  return ds;
}

// ---- Chia phần ------------------------------------------------------------------------------------------------------------------------------------------------
/** Chia tất định theo thứ tự chữ (ROUTE_QUET đã sắp): route thứ i vào phần i % SO_PHAN. */
export const routeCuaPhan = (phan) => ROUTE_QUET.filter((_, i) => i % SO_PHAN === phan);

function boChuThich(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}
/** Nối dây: đúng SO_PHAN tệp src/thung-rac-quet-cau-hinh-<n>.test.ts, tệp thứ n gọi đúng một lần kiemPhanCauHinh(n−1). */
function loiNoiDay() {
  const thuMuc = join(ROOT, "src");
  const tep = readdirSync(thuMuc).filter((f) => /^thung-rac-quet-cau-hinh.*\.test\.ts$/.test(f)).sort();
  const loi = [];
  if (tep.length !== SO_PHAN) loi.push(`có ${tep.length} tệp src/thung-rac-quet-cau-hinh*.test.ts (${tep.join(", ")}), cần đúng SO_PHAN = ${SO_PHAN}`);
  const tatCa = [];
  for (const f of tep) {
    const so = [...boChuThich(readFileSync(join(thuMuc, f), "utf8")).matchAll(/\bkiemPhanCauHinh\s*\(\s*(\d+)\s*\)/g)].map((x) => Number(x[1]));
    tatCa.push(...so);
    const thu = f.match(/^thung-rac-quet-cau-hinh-(\d+)\.test\.ts$/);
    if (so.length !== 1) loi.push(`${f}: gọi kiemPhanCauHinh(<chữ số>) ${so.length} lần, cần đúng 1`);
    if (!thu) loi.push(`${f}: tên phải là thung-rac-quet-cau-hinh-<1..${SO_PHAN}>.test.ts`);
    else if (so.length === 1 && so[0] !== Number(thu[1]) - 1) loi.push(`${f}: gọi kiemPhanCauHinh(${so[0]}), cần kiemPhanCauHinh(${Number(thu[1]) - 1})`);
  }
  tatCa.sort((a, b) => a - b);
  const mong = Array.from({ length: SO_PHAN }, (_, i) => i);
  if (JSON.stringify(tatCa) !== JSON.stringify(mong)) loi.push(`các chỉ số kiemPhanCauHinh = [${tatCa}], cần đúng [${mong}]`);
  return loi;
}

// ---- Nguồn dữ liệu cấu hình (tính từ lược đồ) -----------------------------------------------------------------------------------------------------------------
/** Bảng gốc của bốn loại (mang tên / mã) và bảng cờ được hưởng của vai trò. */
export const BANG_GOC_CAU_HINH = ["catalog_item", "pty_role_type", "prc_beneficiary_role", "prc_rate_tier", "prc_commission_rule"];
/** Bốn view Thùng rác của 0199. */
export const VIEW_THUNG_RAC_CAU_HINH = ["v_ctl_service_trash", "v_pty_role_type_trash", "v_prc_rate_tier_trash", "v_prc_commission_rule_trash"];
/** Bảng Thùng rác của 0199 (trigger trong cùng module đọc thẳng bảng thay vì view). */
const BANG_THUNG_RAC_CAU_HINH = ["ctl_service_trash", "pty_role_type_trash", "prc_rate_tier_trash", "prc_commission_rule_trash"];
/** Bảng mang mã cấu hình mà KHÔNG có trigger (billing không có cạnh tới catalog / pricing — chỉ cổng máy chủ; kế hoạch «Ràng buộc chung»). Bài tĩnh: bảng có thật. */
export const BANG_THEM_CAU_HINH = {
  bil_service_credit_rule: "dấu Trả sau theo dịch vụ / nhóm (target_code = mã dịch vụ)",
  bil_credit_tier_default: "số gợi ý Trả sau theo cấp (tier_code — ruling 19: dòng nằm yên sau khi xoá cấp)",
};
/**
 * Tên (bảng có trigger nhắc cấu hình, hoặc view) KHÔNG tính là nguồn, mỗi tên một lý do có căn cứ — bảng / view CẤU TRÚC đọc ở gần như mọi yêu cầu (công ty chủ, nhà xe, tài xế, người
 * được hưởng, vai đang mở của người gọi, người phụ trách) và không bao giờ đưa ra tên / mã của cấu hình đã xoá. Route trả VAI của hồ sơ đọc kèm tên vai (pty_role_type, bảng gốc) nên vẫn
 * thuộc nguồn; lộ mã trần thì phép (a) vẫn bắt nếu gieo tới (hồ sơ HS_VAI mang vai LD). Bài tĩnh: tên có thật trong lược đồ.
 */
export const KHONG_TINH_NGUON = {
  pty_party_role: "vai của hồ sơ — đọc để xét công ty chủ (v_pty_owner_company), nhà xe / tài xế (v_pty_carrier*), vai đang mở ở gần như mọi route",
  prc_beneficiary_role: "cờ «được hưởng» theo mã vai, không tên — đọc để xét người hưởng hoa hồng (v_prc_beneficiary_role) ở mọi route đơn",
  dsp_assignment: "việc phân công của dispatch — cột role_type_code luôn NULL (ba câu chèn của dispatch không đặt cột này; khảo sát câu ghi đầu 0199, Task 3), view người phụ trách không đưa cột đó ra",
  v_pty_open_role: "vai ĐANG MỞ (valid_to_date IS NULL) — vai trò đã xoá không còn dòng mở nào: điều kiện Xoá đếm mọi dòng vai chưa kết thúc (ruling 10), trigger 0199 chặn chèn / mở lại",
};
/**
 * NGUỒN DỮ LIỆU CẤU HÌNH — tính MÁY: bảng gốc + BANG_THEM_CAU_HINH + mọi bảng có trigger nhắc một view / bảng Thùng rác cấu hình (bảng mang mã cấu hình — chính tập Task 1 đặt
 * trigger chặn) hoặc nhắc một bảng gốc (chuỗi «trigger đang bật» có sẵn: gắn cấp, cấp riêng, cấp tự đăng ký, giảm phí — Task 1 quyết định 8) + mọi view nhắc một tên của tập (bắc cầu);
 * trừ KHONG_TINH_NGUON. Bảng Thùng rác của chính cấu hình và view của nó không tính (chỉ trang Thùng rác và câu lọc đọc).
 */
export const NGUON_CAU_HINH = (() => {
  const db = openDb();
  try {
    const goc = BANG_GOC_CAU_HINH.filter((t) => !KHONG_TINH_NGUON[t]);
    const nguon = new Set([...goc, ...Object.keys(BANG_THEM_CAU_HINH)]);
    const coTen = (sql, ten) => new RegExp(`\\b${ten}\\b`).test(sql ?? "");
    for (const t of db.prepare("SELECT tbl_name, sql FROM sqlite_master WHERE type = 'trigger'").all()) {
      if (BANG_THUNG_RAC_CAU_HINH.includes(t.tbl_name) || KHONG_TINH_NGUON[t.tbl_name]) continue;
      if ([...VIEW_THUNG_RAC_CAU_HINH, ...BANG_THUNG_RAC_CAU_HINH, ...goc].some((v) => coTen(t.sql, v))) nguon.add(t.tbl_name);
    }
    const view = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'view'").all().map((r) => ({ name: r.name, ten: new Set((r.sql ?? "").toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? []) }));
    for (let doi = true; doi; ) {
      doi = false;
      for (const v of view) if (!nguon.has(v.name) && !KHONG_TINH_NGUON[v.name] && !VIEW_THUNG_RAC_CAU_HINH.includes(v.name) && [...v.ten].some((x) => nguon.has(x))) { nguon.add(v.name); doi = true; }
    }
    return nguon;
  } finally {
    db.close();
  }
})();
const CAU_NEN = /FROM staff s LEFT JOIN v_pty_party_label pl ON pl\.id = s\.party_id WHERE s\.id = \?1/;
/**
 * Vị từ «có vai bên ngoài» (người quản lý có hiệu lực, hạn mức, đơn chờ chụp bù…): `JOIN [v_]pty_role_type t ON t.code = r.role_type_code` chỉ để lọc theo `t.role_group` /
 * `t.is_partner_label` — đọc NHÓM vai, không đưa tên / mã vai ra. Bỏ mệnh đề JOIN đó trước khi tìm nguồn khi bí danh không được dùng vào cột nào khác (name, code ngoài mệnh đề ON…).
 */
export function boViTuNhomVai(sql) {
  let ra = sql;
  for (const m of sql.matchAll(/JOIN\s+(?:v_)?pty_role_type\s+(\w+)\s+ON\s+(\w+)\.code\s*=\s*\w+\.role_type_code/g)) {
    const bd = m[1];
    const conLai = sql.replace(m[0], "");
    const cot = [...conLai.matchAll(new RegExp(`\\b${bd}\\.(\\w+)`, "g"))].map((x) => x[1]);
    if (cot.length > 0 && cot.every((c) => c === "role_group" || c === "is_partner_label")) ra = ra.replace(m[0], "");
  }
  return ra;
}
const tenNguonCua = (sql) => (boViTuNhomVai(sql).toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? []).filter((x) => NGUON_CAU_HINH.has(x));
/** Tên bảng / view nguồn cấu hình mà các câu của MỘT lời gọi nhắc tới, sau khi bỏ MỘT lần câu nền. */
export function nguonDaDoc(ds) {
  const con = [...ds];
  const i = con.findIndex((s) => CAU_NEN.test(s));
  if (i >= 0) con.splice(i, 1);
  return [...new Set(con.flatMap(tenNguonCua))].sort();
}

// ---- Gieo -----------------------------------------------------------------------------------------------------------------------------------------------------
const ngayVn = (n = 0) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
async function goi(w, method, duong, cookie, body, mong, viec) {
  const r = await w.call(method, duong, { headers: { cookie }, body });
  assert.ok(mong.includes(r.status), `gieo «${viec}» hỏng: ${r.status} ${r.text.slice(0, 300)}`);
  return r;
}
/** Tổ chức do ghế Đối tác quản lý, mang vai Đại lý lữ hành (được hưởng) — đúng bộ cột của câu chèn hồ sơ / vai / quan hệ (khuôn dungTheGioi của Phần 1). */
function toChucCuaDoiTac(w, id, ten) {
  const at = "2026-10-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(id, ten, at, at);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(`r-${id}`, id, at, at);
  w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, 'MANAGER_OF', '2026-10-01', ?, ?)")
    .run(`lk-${id}`, DOI_TAC_PTY, id, at, at);
}

/**
 * Gieo bốn bản ghi và cách dùng khi còn sống. Trả f (mã sinh lúc gieo + mã các dòng cần kết thúc trước khi xoá).
 * Lệnh thật: thêm vai trò, thêm cấp, thêm mức (khoảng đã qua), gắn vai qua Danh bạ, mở đăng ký công khai cho vai, «Cấp cho đối tác tự đăng ký», số gợi ý Trả sau theo cấp (ruling 19),
 * Có vé / Vé do ai phát / Hotline / chi tiết hiển thị của dịch vụ, Trả sau theo dịch vụ, Trả lúc check-in, «Cần xác nhận đơn».
 * Câu chèn thật (dòng đã hết hoặc bắt đầu ở ngày đã qua): gắn vai trò ↔ cấp, mức theo cấp phạm vi dịch vụ, mức theo dịch vụ, luật bán vai trò × dịch vụ, điều khoản cung ứng, mức
 * phí đưa đón theo dịch vụ, theo cấp, chương trình phí, giảm phí theo cấp, giá mùa vụ, ngừng bán theo ngày; cấp riêng của TC_CAP (bắt đầu đã qua, «Ngừng» bằng lệnh thật).
 */
export async function gieoCauHinhSeXoa(w, cookie, nen) {
  const tq = cookie[GHE_TOAN_QUYEN];
  // Dịch vụ — nơi sinh là Google Sheet.
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run(DV.ma, DV.ten);
  const ld = (await goi(w, "POST", "/api/pricing/loai-doi-tac", tq, { ten: LD.ten }, [201], "thêm vai trò")).json.loai.code;
  const cap = (await goi(w, "POST", "/api/pricing/muc-ta", tq, { ten: CAP.ten }, [201], "thêm cấp")).json.muc.code;
  // Mức M: Đại lý lữ hành × dịch vụ ZB1 (cả hai SỐNG, của thế giới Phần 1), khoảng đã qua — «Thử tra» ngày cũ chọn đúng mức đã xoá (việc hoãn Task 3 «i»).
  const muc = (await goi(w, "POST", "/api/pricing/hoa-hong", tq, { tuNgay: P1, denNgay: P2, doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "SERVICE", catalogCode: "ZB1", kieu: "RATE", tyLeBp: 700 }, [201], "thêm mức")).json.dong.id;
  // Cấp SỐNG thứ hai có dòng mức theo cấp phạm vi dịch vụ DV (đã hết) — màn Cấp độ đại lý còn nêu mã dịch vụ đã xoá (ruling 16, «muc-ta»).
  const capSong = (await goi(w, "POST", "/api/pricing/muc-ta", tq, { ten: "Cấp Sống Quét" }, [201], "thêm cấp sống")).json.muc.code;
  // Vai của một hồ sơ (Quản trị gắn qua Danh bạ).
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Người Mang Vai', 1, ?, ?)").run(HS_VAI, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Người Mang Vai', ?, ?)").run(HS_VAI, AT, AT);
  await goi(w, "POST", `/api/parties/${HS_VAI}/roles`, cookie.ADMIN, { roleTypeCode: ld }, [200, 201], "gắn vai LD cho hồ sơ");
  // Mở đăng ký công khai cho vai (Toàn quyền — ô registration.policy.write).
  const cs0 = (await goi(w, "GET", "/api/dang-ky/chinh-sach", tq, undefined, [200], "đọc chính sách đăng ký")).json;
  await goi(w, "POST", "/api/dang-ky/chinh-sach", tq, { nhanDangKy: cs0.nhanDangKy ?? false, loaiMo: [...(cs0.loaiMo ?? []), ld], dangHieuLuc: cs0.id ?? null }, [200], "mở đăng ký cho vai LD");
  // «Cấp cho đối tác tự đăng ký» của vai LD = CAP.
  await goi(w, "POST", "/api/pricing/cap-mac-dinh", tq, { loai: ld, muc: cap, dangHieuLuc: null }, [200, 201], "cấp tự đăng ký");
  // Số gợi ý Trả sau theo cấp (ruling 19: không chặn Xoá; dòng nằm yên sau khi xoá).
  await goi(w, "PUT", `/api/tra-sau/goi-y/${cap}`, tq, { hanMuc: 5_000_000, gioTra: 48, gioAnHan: 6 }, [200], "số gợi ý Trả sau");
  // Cấp riêng của TC_CAP: bắt đầu từ ngày đã qua (lệnh tạo chỉ nhận từ hôm nay) — câu chèn thật; «Ngừng» bằng lệnh thật trước khi xoá.
  toChucCuaDoiTac(w, TC_CAP, "Đại Lý Có Cấp");
  toChucCuaDoiTac(w, TC_DOI_CHUNG, "Đại Lý Đối Chứng");
  const capRieng = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, 's', ?, 's')")
    .run(capRieng, TC_CAP, cap, P1, AT, AT);
  // Lịch sử đã hết (câu chèn thật của pricing): gắn vai trò ↔ cấp, mức theo cấp phạm vi dịch vụ, mức theo dịch vụ, luật bán vai trò × dịch vụ, điều khoản cung ứng, giảm phí theo cấp.
  w.sqlite.prepare("INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), ld, cap, P1, P2, AT, AT);
  for (const t of [cap, capSong]) {
    w.sqlite.prepare(`INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
      created_at, created_by, updated_at, updated_by, target_tier_code) VALUES (?, NULL, NULL, 'SERVICE', ?, NULL, 'RATE', 300, NULL, ?, ?, NULL, ?, 's', ?, 's', ?)`).run(crypto.randomUUID(), DV.ma, P1, P2, AT, AT, t);
  }
  w.sqlite.prepare(`INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
    created_at, created_by, updated_at, updated_by, target_tier_code) VALUES (?, NULL, 'TRAVEL_AGENCY', 'SERVICE', ?, NULL, 'RATE', 500, NULL, ?, ?, NULL, ?, 's', ?, 's', NULL)`).run(crypto.randomUUID(), DV.ma, P1, P2, AT, AT);
  w.sqlite.prepare("INSERT INTO prc_sales_block (id, role_type_code, scope, catalog_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'SERVICE', ?, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), ld, DV.ma, P1, P2, AT, AT);
  const congTyChu = w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id;
  w.sqlite.prepare("INSERT INTO prc_supply_term (id, scope, catalog_code, seller_party_id, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, ?, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), DV.ma, congTyChu, P1, P2, AT, AT);
  const giam = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO prc_transfer_fee_tier_discount (id, tier_code, amount, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 10000, ?, NULL, ?, 's', ?, 's')").run(giam, cap, P1, AT, AT);
  w.sqlite.prepare("UPDATE prc_transfer_fee_tier_discount SET valid_to_date = ?, updated_at = ?, updated_by = 's' WHERE id = ? AND valid_to_date IS NULL").run(P2, AT, giam);
  // Phí đưa đón (câu chèn thật của pricing): mức có điều kiện dịch vụ, mức có điều kiện cấp — đã hết; chương trình phí phạm vi dịch vụ đã qua ngày.
  for (const [khoa, giaTri] of [["SERVICE", DV.ma], ["TIER", cap]]) {
    const id = crypto.randomUUID();
    w.sqlite.prepare("INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, note, created_at, created_by, updated_at, updated_by) VALUES (?, 'PER_PAX', 50000, ?, ?, ?, NULL, ?, 's', ?, 's')")
      .run(id, P1, P2, `sig-${id}`, AT, AT);
    w.sqlite.prepare("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 's', ?, 's')").run(id, khoa, giaTri, AT, AT);
  }
  const ct = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO prc_transfer_fee_program (id, name, scope, trip_from, trip_to, include_private, created_at, updated_at) VALUES (?, 'Chương trình đã qua ngày', 'SERVICES', ?, ?, 0, ?, ?)").run(ct, P1, P2, AT, AT);
  w.sqlite.prepare("INSERT INTO prc_transfer_fee_program_scope (program_id, catalog_code, party_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, NULL, ?, 's', ?, 's')").run(ct, DV.ma, AT, AT);
  // Danh mục (câu chèn thật của catalog): giá mùa vụ đã duyệt, đã qua; ngừng bán theo ngày đã kết thúc.
  w.sqlite.prepare("INSERT INTO ctl_seasonal_price (id, scope, catalog_code, group_code, from_date, to_date, pct, amount, created_at, created_by, updated_at, updated_by, approved_at, approved_by) VALUES (?, 'SERVICE', ?, NULL, ?, ?, 10, 0, ?, 'nguoi-dat', ?, 'nguoi-duyet', ?, 'nguoi-duyet')")
    .run(crypto.randomUUID(), DV.ma, P1, P2, AT, AT, AT);
  w.sqlite.prepare("INSERT INTO ctl_sales_pause (id, scope, catalog_code, group_code, from_date, to_date, created_at, created_by, updated_at, updated_by, ended_at) VALUES (?, 'SERVICE', ?, NULL, ?, ?, ?, 's', ?, 's', ?)")
    .run(crypto.randomUUID(), DV.ma, P1, P2, AT, AT, AT);
  // Danh mục qua lệnh thật (không thuộc «đang áp» — còn lại sau khi xoá, màn phải lọc): Có vé, Vé do ai phát, Hotline trên vé, chi tiết hiển thị.
  await goi(w, "POST", "/api/catalog/co-ve", tq, { pham: "SERVICE", ma: DV.ma, coVe: true }, [200, 201], "Có vé");
  await goi(w, "POST", "/api/catalog/nguon-ve", tq, { ma: DV.ma, nguon: "TOUR_DAO" }, [200, 201], "Vé do ai phát");
  await goi(w, "POST", "/api/catalog/so-ho-tro", tq, { ma: DV.ma, so: "02583812345" }, [200, 201], "Hotline trên vé");
  await goi(w, "PUT", `/api/catalog/${DV.ma}/chi-tiet`, tq, { tenHienThi: `${DV.ten} hiển thị`, moTa: null }, [200], "chi tiết hiển thị");
  // Trả sau theo dịch vụ, Trả lúc check-in (dấu MỞ — gỡ trước khi xoá), «Cần xác nhận đơn» (cờ — còn lại sau khi xoá).
  await goi(w, "POST", "/api/tra-sau/dich-vu", tq, { targetKind: "SERVICE", targetCode: DV.ma, gioTra: 24, gioAnHan: 0 }, [200, 201], "Trả sau theo dịch vụ");
  await goi(w, "POST", "/api/tra-luc-checkin/dich-vu", tq, { targetKind: "SERVICE", targetCode: DV.ma, allowed: true }, [200, 201], "Trả lúc check-in");
  await goi(w, "POST", "/api/cai-dat/xac-nhan-don", tq, { pham: "SERVICE", ma: DV.ma, canXacNhan: true }, [200, 201], "Cần xác nhận đơn");
  // DV2 — dữ liệu ĐUA: dấu mở + cờ qua lệnh thật, ngừng bán qua lệnh thật; dòng Thùng rác chèn ở xoaCauHinh.
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run(DV2.ma, DV2.ten);
  await goi(w, "POST", "/api/tra-sau/dich-vu", tq, { targetKind: "SERVICE", targetCode: DV2.ma, gioTra: 24, gioAnHan: 0 }, [200, 201], "Trả sau theo dịch vụ DV2");
  await goi(w, "POST", "/api/tra-luc-checkin/dich-vu", tq, { targetKind: "SERVICE", targetCode: DV2.ma, allowed: true }, [200, 201], "Trả lúc check-in DV2");
  await goi(w, "POST", "/api/cai-dat/xac-nhan-don", tq, { pham: "SERVICE", ma: DV2.ma, canXacNhan: true }, [200, 201], "Cần xác nhận đơn DV2");
  // Vòng sửa 1 — phiếu đăng ký xin LD (ruling 21): bản khai 1 đã gửi, CHỜ XÁC MINH (đúng bộ cột câu chèn thật — khuôn src/modules/dang-ky/duyet-route.test.ts), rồi lệnh thật
  // «Cần bổ sung» / «Từ chối» của người xác minh (Quản lý bán hàng). Phiếu cần bổ sung / từ chối không chặn Xoá vai trò (Task 3 quyết định 5).
  for (const [id, lenh, lyDo, so] of [[PHIEU_BS, "bo-sung", "KHONG_DOC_DUOC", "2"], [PHIEU_TC, "tu-choi", "KHONG_THUOC_DIEN", "3"]]) {
    w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', ?, ?, ?)").run(id, ld, AT, AT);
    w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(`ident-${id}`, id, `${id.toLowerCase()}@example.invalid`, `${id.toLowerCase()}@example.invalid`, AT, AT);
    w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Quét Phiếu', '1990-05-06', '12 Đường Thử, Nha Trang', ?, ?, 'CCCD', ?, ?, '2021-01-02', 'Cục thử', '2040-01-02', (SELECT id FROM pty_privacy_policy LIMIT 1), ?, ?, ?)`)
      .run(`sub-${id}`, id, `0648 352 92${so}`, `064835292${so}`, `099 285 937 46${so}`, `09928593746${so}`, AT, AT, AT);
    w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(AT, id);
    w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
    await goi(w, "POST", `/api/dang-ky/phieu/${id}/${lenh}`, cookie.SALES_MANAGER, { phienBan: 1, lyDo }, [200], `phiếu ${lenh}`);
  }
  // Vòng sửa 1 — giá mùa vụ và ngừng bán theo ngày SẮP ÁP qua lệnh thật (màn chỉ hiện dòng còn hiệu lực / sắp áp); kết thúc bằng lệnh thật trước khi xoá.
  await goi(w, "POST", "/api/catalog/gia-mua-vu", tq, { phamVi: "SERVICE", ma: DV.ma, tuNgay: ngayVn(20), denNgay: ngayVn(25), phanTram: 10, soTien: 0 }, [200, 201], "giá mùa vụ sắp áp");
  await goi(w, "POST", "/api/catalog/ngung-ban-ngay", tq, { phamVi: "SERVICE", ma: DV.ma, tuNgay: ngayVn(30), denNgay: ngayVn(31) }, [200, 201], "ngừng bán theo ngày sắp áp");
  // Vòng sửa 1 — sổ vé của dịch vụ qua lệnh thật: lô A kích hoạt (vé huỷ trước khi xoá — không còn vé chưa dùng), lô B bỏ ngay; một lượt quét vé của lô A.
  const loVe = async (c, b) => {
    const r = (await goi(w, "POST", "/api/ve/lo", tq, { catalogCode: DV.ma, nhomKhach: "ADULT", tenSanPham: "Vé quét kho", nguon: "TOUR_DAO", soVeDuKien: 1 }, [201], "lô vé có vé")).json;
    const ma = `TD1.${c.repeat(26)}`;
    await goi(w, "POST", `/api/ve/lo/${r.loId}/ve`, tq, { ve: [{ noiDung: PNG_VE(b), maVe: ma, tuNgay: "2026-01-01", denNgay: "2099-12-31", soSeri: r.soSeri[0] }] }, [200, 201], "thêm vé vào lô");
    return { loId: r.loId, soSeri: r.soSeri[0], ma };
  };
  const loA = await loVe("W", 31);
  await goi(w, "POST", `/api/ve/lo/${loA.loId}/xac-nhan`, tq, {}, [200], "kích hoạt lô A");
  const loB = await loVe("X", 32);
  await goi(w, "POST", `/api/ve/lo/${loB.loId}/bo`, tq, { lyDo: "Nhà cung cấp thu hồi lô" }, [200], "bỏ lô B"); // lô đã huỷ có từ S1 (màn lô đã huỷ nhạy)
  await goi(w, "POST", "/api/ve/quet", cookie.ADMIN, { ma: loA.ma }, [200, 400, 404, 409], "quét vé của lô A");
  // Lô vé của dịch vụ (lệnh thật): chưa kích hoạt, chưa có vé — không thuộc «đang áp» (điều kiện Xoá chỉ đếm lô còn vé chưa dùng).
  const lo = (await goi(w, "POST", "/api/ve/lo", tq, { catalogCode: DV.ma, nhomKhach: "ADULT", tenSanPham: "Vé tour thử quét" }, [200, 201], "tạo lô vé")).json;
  return { nen, ld, cap, capSong, muc, capRieng, cs0, lo: lo.id ?? lo.lo?.id ?? lo.loId, loA, loB };
}

/** Tắt / kết thúc bằng lệnh thật, rồi XOÁ bằng route Xoá thật (Toàn quyền). */
export async function xoaCauHinh(w, cookie, f) {
  const tq = cookie[GHE_TOAN_QUYEN];
  const homQua = ngayVn(-1);
  // Vòng sửa 1: kết thúc giá mùa vụ / ngừng bán theo ngày sắp áp, huỷ vé lô A — bằng lệnh thật.
  const mv = w.q("SELECT id FROM ctl_seasonal_price WHERE catalog_code = ? AND ended_at IS NULL AND from_date > ?", DV.ma, ngayVn(0))[0].id;
  await goi(w, "POST", `/api/catalog/gia-mua-vu/${mv}/ket-thuc`, tq, {}, [200], "kết thúc giá mùa vụ");
  const np = w.q("SELECT id FROM ctl_sales_pause WHERE catalog_code = ? AND ended_at IS NULL", DV.ma)[0].id;
  await goi(w, "POST", `/api/catalog/ngung-ban-ngay/${np}/ket-thuc`, tq, {}, [200], "kết thúc ngừng bán theo ngày");
  await goi(w, "POST", "/api/ve/huy-ve", tq, { soSeri: f.loA.soSeri, lyDo: "Khách đổi ý không đi nữa", xacNhanBonCuoi: f.loA.soSeri.slice(-4) }, [200], "huỷ vé lô A");
  // Dịch vụ: gỡ hai dấu mở, ngừng bán, xoá.
  await goi(w, "POST", "/api/tra-sau/dich-vu/go", tq, { targetKind: "SERVICE", targetCode: DV.ma }, [200], "gỡ Trả sau theo dịch vụ");
  await goi(w, "POST", "/api/tra-luc-checkin/dich-vu/go", tq, { targetKind: "SERVICE", targetCode: DV.ma }, [200], "gỡ Trả lúc check-in");
  await goi(w, "PUT", `/api/catalog/${DV.ma}/ngung-ban`, tq, { ngungBan: true }, [200], "ngừng bán dịch vụ");
  await goi(w, "POST", `/api/catalog/${DV.ma}/xoa`, tq, {}, [200], "xoá dịch vụ bằng route Xoá");
  // Mức: đã ngừng từ khi tạo.
  await goi(w, "POST", `/api/pricing/hoa-hong/${f.muc}/xoa`, tq, {}, [200], "xoá mức bằng route Xoá");
  // Vai trò: kết thúc vai của hồ sơ, bỏ «Cấp cho đối tác tự đăng ký», gỡ khỏi danh sách mở đăng ký, tắt, xoá.
  const rid = w.q("SELECT id FROM pty_party_role WHERE party_id = ? AND role_type_code = ? AND valid_to_date IS NULL", HS_VAI, f.ld)[0].id;
  await goi(w, "POST", `/api/parties/${HS_VAI}/roles/${rid}/end`, cookie.ADMIN, {}, [200], "kết thúc vai LD của hồ sơ");
  const dangHieuLuc = w.q("SELECT id FROM prc_signup_tier_policy WHERE role_type_code = ? AND valid_from_at <= ? ORDER BY valid_from_at DESC LIMIT 1", f.ld, new Date().toISOString())[0]?.id ?? null;
  await goi(w, "POST", "/api/pricing/cap-mac-dinh", tq, { loai: f.ld, muc: null, dangHieuLuc }, [200, 201], "bỏ cấp tự đăng ký của LD");
  const cs = (await goi(w, "GET", "/api/dang-ky/chinh-sach", tq, undefined, [200], "đọc chính sách đăng ký")).json;
  await goi(w, "POST", "/api/dang-ky/chinh-sach", tq, { nhanDangKy: f.cs0.nhanDangKy ?? false, loaiMo: (cs.loaiMo ?? []).filter((x) => x !== f.ld), dangHieuLuc: cs.id }, [200], "gỡ LD khỏi danh sách mở");
  await goi(w, "POST", `/api/pricing/loai-doi-tac/${f.ld}/tat`, tq, undefined, [200], "tắt vai LD");
  await goi(w, "POST", `/api/pricing/loai-doi-tac/${f.ld}/xoa`, tq, {}, [200], "xoá vai LD bằng route Xoá");
  // Cấp: «Ngừng» cấp riêng của TC_CAP từ hôm qua (lệnh thật), khoá, xoá.
  await goi(w, "POST", `/api/pricing/muc-rieng/${f.capRieng}/ket-thuc`, tq, { denNgay: homQua }, [200], "ngừng cấp riêng của TC_CAP");
  await goi(w, "POST", `/api/pricing/muc-ta/${f.cap}/tat`, tq, undefined, [200], "khoá cấp");
  await goi(w, "POST", `/api/pricing/muc-ta/${f.cap}/xoa`, tq, {}, [200], "xoá cấp bằng route Xoá");
  // DV2: ngừng bán bằng lệnh thật; route Xoá từ chối vì còn dấu mở (đúng luật) ⇒ dòng Thùng rác đúng bộ cột câu chèn thật (dữ liệu đua).
  await goi(w, "PUT", `/api/catalog/${DV2.ma}/ngung-ban`, tq, { ngungBan: true }, [200], "ngừng bán DV2");
  await goi(w, "POST", `/api/catalog/${DV2.ma}/xoa`, tq, {}, [409], "lệnh Xoá DV2 bị từ chối vì còn dấu mở");
  const luc = new Date().toISOString();
  const nguoiXoa = w.q("SELECT p.staff_id AS id FROM stf_permission p WHERE p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL ORDER BY p.staff_id LIMIT 1")[0].id;
  w.sqlite.prepare("INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), DV2.ma, luc, nguoiXoa, luc, nguoiXoa, luc, nguoiXoa);
  for (const [bang, cot, ma] of [["ctl_service_trash", "catalog_code", DV2.ma], ["ctl_service_trash", "catalog_code", DV.ma], ["pty_role_type_trash", "role_type_code", f.ld], ["prc_rate_tier_trash", "tier_code", f.cap], ["prc_commission_rule_trash", "rule_id", f.muc]]) {
    assert.equal(w.q(`SELECT count(*) AS n FROM ${bang} WHERE ${cot} = ? AND restored_at IS NULL`, ma)[0].n, 1, `xoá: ${bang} có dòng mở cho ${ma}`);
  }
}

// ---- Lượt gọi -------------------------------------------------------------------------------------------------------------------------------------------------
async function luot(w, cookie, routes, f) {
  const kq = new Map();
  const goiMot = async (g, ghe, duong) => {
    const cau = [];
    w.cauSql = { add: (s) => cau.push(s) };
    const r = await w.call(g.method, duong, { headers: ghe === KHACH ? {} : { cookie: cookie[ghe] }, body: g.than });
    w.cauSql = null;
    return { r, cau };
  };
  for (const k of routes) {
    for (const g of loiGoi(k, f)) {
      for (const ghe of CONG_KHAI.has(k) ? [KHACH] : TAT_CA_GHE) {
        const { r, cau } = await goiMot(g, ghe, g.duong);
        const nguon = nguonDaDoc(cau);
        const ban = { k, bien: g.bien, ghe, duong: g.duong, ganCauHinh: g.ganCauHinh, s1ThayDuoc: g.s1ThayDuoc ?? [], byte: g.byte, status: r.status, text: r.text, json: r.json, docCh: nguon.length > 0, nguon, doiChung: null };
        if (g.byte && g.doiChung) {
          const dc = await goiMot(g, ghe, g.doiChung.duong);
          ban.doiChung = { status: dc.r.status, text: dc.r.text.split(g.doiChung.thay[0]).join(g.doiChung.thay[1]) };
        }
        kq.set(`${k}|${g.bien}|${ghe}`, ban);
      }
    }
  }
  return kq;
}

const la2xx = (s) => s >= 200 && s < 300;

/** Đăng ký các bài của phần `phan` (0-based). */
export async function kiemPhanCauHinh(phan) {
  const batDau = Date.now();
  const routes = routeCuaPhan(phan);
  const nhan = `[cấu hình — phần ${phan + 1}/${SO_PHAN}]`;
  const { w, cookie, f: nen } = await dungTheGioi();
  const ghe = {};
  for (const g of TAT_CA_GHE) {
    const r = await w.call("GET", "/api/auth/me", { headers: { cookie: cookie[g] } });
    assert.equal(r.status, 200, `đọc ghế ${g}: ${r.text.slice(0, 200)}`);
    ghe[g] = { ngoai: r.json.staff.permissions.some((p) => p === "PARTNER" || p === "DRIVER_PARTNER") };
  }
  // Vòng sửa 1: chính sách riêng tư (phiếu đăng ký gieo ở bước sau cần policy_id) có từ TRƯỚC S0 — không làm thân trang đăng ký công khai đổi giữa S0 và S2 (phép b').
  w.sqlite.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('cs-quet', 1, 'mục đích', 'Toàn văn.', ?, ?, 'x', ?, 'x')").run(AT, AT, AT);
  const s0 = await luot(w, cookie, routes, { nen });
  const f = await gieoCauHinhSeXoa(w, cookie, nen);
  const s1 = await luot(w, cookie, routes, f);
  await xoaCauHinh(w, cookie, f);
  const s2 = await luot(w, cookie, routes, f);
  const gio = Date.now() - batDau;
  const ds = dauVet(f);
  const laNgoai = (g) => g === KHACH || ghe[g].ngoai;

  const loi = new Map();
  const ghiLoi = (k, s) => loi.set(k, [...(loi.get(k) ?? []), s]);
  const nhay = new Map();
  for (const [khoa, r2] of s2) {
    const { k, ghe: g, bien } = r2;
    const r1 = s1.get(khoa);
    const goc = s0.get(khoa)?.text;
    const ten = `${g}${bien ? ` (${bien})` : ""}`;
    const vet1 = vetMoi(r1.text, goc, ds);
    const thay1 = la2xx(r1.status) || r1.s1ThayDuoc.includes(r1.status);
    if (vet1.length || (r1.ganCauHinh && thay1)) nhay.set(k, new Set([...(nhay.get(k) ?? []), ...(vet1.length ? vet1 : ["mở thẳng"])]));
    const laTq = g === GHE_TOAN_QUYEN;
    if (laTq && (TQ_DUOC_THAY_CAU_HINH[k] || (r2.ganCauHinh && CHI_TIET_MO_THANG_CAU_HINH[k]))) continue;
    const tqMoThang = laTq && r2.ganCauHinh;
    // `bienLichSu` (tuỳ chọn): ngoại lệ chỉ áp các biến thể kê — biến thể khác không được dấu nào và không chịu phép (c) (chặt hai chiều, khuôn giuTenBien của Phần 2).
    const ngoaiLeGoc = NGOAI_LE_CO_CHU_Y_CAU_HINH[k];
    const ngoaiLe = ngoaiLeGoc && (!ngoaiLeGoc.bienLichSu || ngoaiLeGoc.bienLichSu.includes(bien)) ? ngoaiLeGoc : undefined;
    const duoc = new Set(tqMoThang ? ["ten", "ma"] : ngoaiLe && !(ngoaiLe.chiNoiBo && laNgoai(g)) ? ngoaiLe.duoc : []);
    const vet2 = vetMoi(r2.text, goc, ds);
    const lo = vet2.filter((v) => !duoc.has(v.split(":")[0]));
    if (lo.length) ghiLoi(k, `${ten}: thân có dấu ${lo.join(", ")}`);
    // `toiDa` (vòng sửa 1): ngoại lệ trên route trộn dòng lịch sử với dòng phải lọc (hàng chờ: phiếu đã quyết giữ tên, phiếu còn sửa được thì không) — mỗi dấu của lớp kê chỉ được
    // xuất hiện THÊM (so S0) tối đa n lần; dòng phải lọc mà lộ lại thì vượt.
    if (ngoaiLe?.toiDa) {
      for (const [lop, re, nhanDau] of ds) {
        const tran = ngoaiLe.toiDa[lop];
        const them = demKhop(re, r2.text) - (goc === undefined ? 0 : demKhop(re, goc));
        if (tran !== undefined && them > tran) ghiLoi(k, `${ten}: ngoại lệ cho tối đa ${tran} lần «${nhanDau}» mà thân có ${them}`);
      }
    }
    // `dongLichSu` (đợt sửa cuối, n2): dấu chỉ được nằm ở dòng lịch sử kê theo khoá — bỏ các dòng đó khỏi thân rồi so lại với S0; còn dấu ⇒ dòng phải lọc đã lộ.
    if (ngoaiLe?.dongLichSu && la2xx(r2.status)) {
      const { mang, khoa: khoaDong, giaTri } = ngoaiLe.dongLichSu;
      const dsDong = r2.json?.[mang];
      if (!Array.isArray(dsDong)) ghiLoi(k, `${ten}: ngoại lệ theo dòng mà thân không có mảng «${mang}»`);
      else {
        const conLai = vetMoi(JSON.stringify({ ...r2.json, [mang]: dsDong.filter((d) => !giaTri.includes(d?.[khoaDong])) }), goc, ds);
        if (conLai.length) ghiLoi(k, `${ten}: dấu ${conLai.join(", ")} nằm ngoài dòng lịch sử (${mang}.${khoaDong} ∈ ${giaTri.join(", ")})`);
      }
    }
    if (ngoaiLe && ngoaiLe.giuTen !== false && lopCua(vet1).includes("ten") && la2xx(r2.status) && !lopCua(vet2).includes("ten")) ghiLoi(k, `${ten}: ngoại lệ giữ tên mà thân mất tên (P2-1)`);
    if (r2.ganCauHinh && !ngoaiLeGoc && !tqMoThang) {
      if (thay1 && r2.status !== 410) ghiLoi(k, `${ten}: đường dẫn của bản ghi đã xoá trả ${r2.status} (ghế này thấy khi còn sống — cần 410)`);
      if (!thay1 && r2.status !== r1.status) ghiLoi(k, `${ten}: mã đổi ${r1.status} → ${r2.status} sau khi xoá (ghế không được xem — dò được bản ghi đã xoá)`);
      if (r2.status === 410 && !isDeepStrictEqual(r2.json, { error: { code: "da_xoa", message: CAU_DA_XOA } })) ghiLoi(k, `${ten}: thân 410 khác câu chung «${CAU_DA_XOA}»: ${r2.text.slice(0, 120)}`);
    }
    if (r2.byte) {
      if (r2.doiChung) {
        if (r2.status !== r2.doiChung.status || r2.text !== r2.doiChung.text) ghiLoi(k, `${ten}: khác đối chứng «như mã không có» (ruling 2): ${r2.status} ${r2.text.slice(0, 120)} ≠ ${r2.doiChung.status} ${r2.doiChung.text.slice(0, 120)}`);
      } else {
        const r0 = s0.get(khoa);
        if (!r0 || r0.status !== r2.status || r0.text !== r2.text) ghiLoi(k, `${ten}: thân S2 khác thân S0 «trước khi có» (ruling 2): ${r2.status} ${r2.text.slice(0, 120)} ≠ ${r0?.status} ${r0?.text.slice(0, 120)}`);
      }
    }
  }
  const s1Cua = (k) => [...s1.values()].filter((r) => r.k === k);
  const tuXep = routes.filter((k) => !nhay.has(k) && s1Cua(k).some((r) => la2xx(r.status)) && !s1Cua(k).some((r) => r.docCh));
  // Đợt sửa cuối (m3 của soát Task 4): đã gỡ mã dựng danh sách lúc lập (ghi tệp, in câu SQL / thân theo biến môi trường) — khung kiểm chỉ kiểm. Cần soi một route: đọc `loi`, `nhay`,
  // `tuXep`, `s1` / `s2` mà `kiemPhanCauHinh` trả về.

  test(`${nhan} khung thử: gieo đủ, ${routes.length} route × ${TAT_CA_GHE.length} ghế × 3 lượt (${gio} ms)`, () => {
    assert.ok(routes.length > 0, "phần này không có route");
    for (const [ten, l] of [["S0", s0], ["S1", s1], ["S2", s2]]) for (const [, r] of l) assert.notEqual(r.status, 500, `${ten}: ${r.k}${r.bien ? ` (${r.bien})` : ""} — ${r.ghe}: 500 ${r.text.slice(0, 200)}`);
  });

  test(`${nhan} [tĩnh] nối dây: đúng ${SO_PHAN} tệp src/thung-rac-quet-cau-hinh-<n>.test.ts, tệp thứ n gọi đúng một lần kiemPhanCauHinh(n−1)`, () => {
    assert.deepEqual(loiNoiDay(), []);
  });

  test(`${nhan} lượt nhạy: route ở PHAI_NHAY_CAU_HINH thấy dấu khi cấu hình còn sống (gieo đủ)`, () => {
    const thieu = PHAI_NHAY_CAU_HINH.filter((k) => routes.includes(k) && !nhay.has(k));
    assert.deepEqual(thieu, [], "gieo không đủ: route này không thấy dấu ngay cả khi bản ghi còn sống — bài quét rỗng nghĩa");
  });

  test(`${nhan} cấu hình đã xoá không lộ ở route đọc nào ngoài CHUA_LOC_CAU_HINH (tên, mã ngoài bản chụp / dòng lịch sử; đường dẫn mở thẳng; giống hệt từng byte ở route công khai / Đối tác)`, () => {
    const lo = [...loi.keys()].filter((k) => !CHUA_LOC_CAU_HINH.includes(k)).sort();
    assert.deepEqual(lo.map((k) => `${k}: ${loi.get(k).slice(0, 3).join(" | ")}`), []);
  });

  test(`${nhan} CHUA_LOC_CAU_HINH chỉ co lại: route có tên mà không còn lộ ⇒ đỏ («chưa lọc thừa»)`, () => {
    const thua = CHUA_LOC_CAU_HINH.filter((k) => routes.includes(k) && !loi.has(k));
    assert.deepEqual(thua, [], "route này đã lọc xong — bỏ khỏi CHUA_LOC_CAU_HINH và hạ TRAN_CHUA_LOC_CAU_HINH cùng lần lưu");
  });

  test(`${nhan} CHUA_NHAY_CAU_HINH chỉ co lại; KHONG_VOI_TOI_CAU_HINH, KHONG_DOC_CAU_HINH không bao giờ thấy dấu`, () => {
    const daNhay = Object.keys(CHUA_NHAY_CAU_HINH).filter((k) => routes.includes(k) && nhay.has(k));
    assert.deepEqual(daNhay, [], "route này đã thấy dấu ở S1 — bỏ khỏi CHUA_NHAY_CAU_HINH, thêm vào PHAI_NHAY_CAU_HINH");
    const sai = [...Object.keys(KHONG_VOI_TOI_CAU_HINH), ...Object.keys(KHONG_DOC_CAU_HINH)].filter((k) => routes.includes(k) && nhay.has(k));
    assert.deepEqual(sai, [], "route ghi «không với tới» / «không đọc cấu hình» mà thấy dấu ở S1 — lý do sai");
  });

  test(`${nhan} cổng đủ danh sách: mọi route quét được xếp — thấy dấu ở S1 và có tên ở PHAI_NHAY_CAU_HINH (${nhay.size}), máy tự xếp «không đọc cấu hình» (${tuXep.length}: có ghế 2xx ở S1, mọi câu SQL trừ câu nền không nhắc ${NGUON_CAU_HINH.size} bảng / view nguồn cấu hình), hoặc có tên ở CHUA_NHAY / KHONG_DOC / KHONG_VOI_TOI / TRANG_THUNG_RAC`, () => {
    const nhayChuaTen = routes.filter((k) => nhay.has(k) && !PHAI_NHAY_CAU_HINH.includes(k));
    assert.deepEqual(nhayChuaTen, [], "route thấy dấu ở S1 mà chưa có tên ở PHAI_NHAY_CAU_HINH — thêm vào (chống bỏ gieo)");
    const coTen = (k) => CHUA_NHAY_CAU_HINH[k] !== undefined || KHONG_DOC_CAU_HINH[k] !== undefined || KHONG_VOI_TOI_CAU_HINH[k] !== undefined || TRANG_THUNG_RAC_CAU_HINH[k] !== undefined;
    const chuaXep = routes.filter((k) => !nhay.has(k) && !tuXep.includes(k) && !coTen(k));
    assert.deepEqual(chuaXep, [], "route chưa được xếp: đọc cấu hình mà gieo chưa tới ⇒ gieo cho route thấy dấu ở S1 (rồi PHAI_NHAY_CAU_HINH) hoặc ghi CHUA_NHAY_CAU_HINH kèm cần gieo gì; chắc chắn không trả tên / mã cấu hình ⇒ KHONG_DOC_CAU_HINH kèm lý do");
    const thua = [...Object.keys(KHONG_DOC_CAU_HINH), ...Object.keys(KHONG_VOI_TOI_CAU_HINH), ...Object.keys(CHUA_NHAY_CAU_HINH)].filter((k) => routes.includes(k) && tuXep.includes(k));
    assert.deepEqual(thua, [], "danh sách ghi tay thừa: máy đã tự xếp route này «không đọc cấu hình» — bỏ dòng ghi tay");
  });

  test(`${nhan} trang Thùng rác (TRANG_THUNG_RAC_CAU_HINH): Toàn quyền thấy bản ghi vừa xoá ở S2, ghế khác 403 ở S1 và S2; không «nhạy» ở S1`, () => {
    const loiTrang = [];
    for (const k of Object.keys(TRANG_THUNG_RAC_CAU_HINH).filter((x) => routes.includes(x))) {
      if (TQ_DUOC_THAY_CAU_HINH[k] === undefined) loiTrang.push(`${k}: thiếu ở TQ_DUOC_THAY_CAU_HINH`);
      if (nhay.has(k)) loiTrang.push(`${k}: thấy dấu ở S1 (trang Thùng rác phải rỗng trước khi xoá)`);
      for (const [lt, l] of [["S1", s1], ["S2", s2]]) {
        for (const r of [...l.values()].filter((x) => x.k === k)) {
          if (r.ghe === GHE_TOAN_QUYEN) {
            if (lt === "S2" && vetMoi(r.text, s0.get(`${k}|${r.bien}|${r.ghe}`)?.text, ds).length === 0) loiTrang.push(`${k}${r.bien ? ` (${r.bien})` : ""}: Toàn quyền không thấy bản ghi vừa xoá ở S2`);
          } else if (r.status !== 403) loiTrang.push(`${k}: ${lt} ghế ${r.ghe} nhận ${r.status} (phải 403)`);
        }
      }
    }
    assert.deepEqual(loiTrang, []);
  });

  if (phan === 0) kiemTinh();
  return { w, s0, s1, s2, loi, nhay, tuXep, f };
}

/** Kiểm TĨNH (không gọi máy chủ) — chạy ở phần 1. */
function kiemTinh() {
  test("[tĩnh cấu hình] chia phần: mọi route quét ở ĐÚNG một phần, không phần rỗng; ô quyền đọc tĩnh phủ đủ mọi route quét", () => {
    const phan = Array.from({ length: SO_PHAN }, (_, i) => routeCuaPhan(i));
    assert.ok(phan.every((p) => p.length > 0), "có phần rỗng");
    const gop = phan.flat().sort();
    assert.deepEqual(gop, [...ROUTE_QUET].sort(), "hợp các phần ≠ toàn bộ route quét");
    assert.equal(new Set(gop).size, gop.length, "một route ở hai phần");
    assert.deepEqual(ROUTE_QUET.filter((k) => !QUYEN_ROUTE.has(k)), [], "route quét không đọc được ô quyền");
  });
  test("[tĩnh cấu hình] dấu riêng: tên chỉ chữ g–z, không trùng nhau, không trùng dấu Phần 1 / 2; mã dịch vụ không trùng mã của thế giới Phần 1; so mã có biên", () => {
    for (const b of [DV, LD, CAP]) {
      assert.match(b.dau, /^[g-zG-Z]{5,}$/);
      assert.ok(b.ten.includes(b.dau), "dấu tên có trong tên");
    }
    assert.equal(new Set([DV, LD, CAP].map((b) => b.dau.toLowerCase())).size, 3);
    for (const cu of ["wqtkz", "hspvy", "pvqmz", "tcvqk", "zq7", "ykw"]) assert.ok(![DV, LD, CAP].some((b) => b.dau.toLowerCase().includes(cu)), cu);
    assert.match(DV.ma, /^[G-Z]{5}$/);
    assert.ok(!["ZB1", "ZV1", "ZV2", "ZM1", "ZM2", MA_KHONG_CO.dv].includes(DV.ma));
    assert.equal(demKhop(maCoBien("LD_ABCDEFGH"), `"LD_ABCDEFGH","LD_ABCDEFGHX","XLD_ABCDEFGH"`), 1, "mã so có biên");
    assert.deepEqual(vetMoi(`{"q":"${DV.dau}","r":["${DV.ten}"]}`, `{"q":"${DV.dau}","r":[]}`, dauVet(null)), ["ten:tên dịch vụ"], "chữ tìm vọng lại ở S0 không che bản ghi thật");
  });
  const bangNguon = [...NGUON_CAU_HINH].filter((x) => !x.startsWith("v_")).sort();
  test(`[tĩnh cấu hình] nguồn dữ liệu cấu hình tính từ lược đồ: ${bangNguon.length} bảng (${bangNguon.join(", ")}) + ${NGUON_CAU_HINH.size - bangNguon.length} view`, () => {
    for (const t of Object.keys(KHONG_TINH_NGUON)) assert.ok(!NGUON_CAU_HINH.has(t), `${t}: ghi «không tính nguồn» mà vẫn ở tập`);
    for (const t of [...BANG_GOC_CAU_HINH.filter((x) => !KHONG_TINH_NGUON[x]), "prc_party_tier", "prc_role_tier", "ctl_service_ticket_flag", "bil_service_credit_rule", "bil_credit_tier_default", "ord_checkin_service_rule", "vdt_batch",
      "prc_transfer_fee_tier_discount", "prc_signup_tier_policy", "dk_policy"]) assert.ok(NGUON_CAU_HINH.has(t), `${t} phải thuộc nguồn cấu hình`);
    const db = openDb();
    try {
      for (const t of Object.keys(BANG_THEM_CAU_HINH)) assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t), `${t}: không còn bảng`);
      for (const t of Object.keys(KHONG_TINH_NGUON)) assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type IN ('table', 'view') AND name = ?").get(t), `${t}: không còn bảng / view`);
    } finally {
      db.close();
    }
    for (const t of ["ctl_service_trash", "pty_role_type_trash", "prc_rate_tier_trash", "prc_commission_rule_trash", "staff", "orders"]) assert.ok(!NGUON_CAU_HINH.has(t), `${t} không thuộc nguồn cấu hình`);
    assert.equal(nguonDaDoc(["SELECT code, name FROM catalog_item"]).length > 0, true);
    assert.equal(nguonDaDoc(["SELECT * FROM mnt_setting"]).length, 0);
    // Vị từ nhóm vai: bỏ khi bí danh chỉ dùng role_group / is_partner_label; giữ khi lấy tên / mã vai.
    assert.equal(nguonDaDoc(["SELECT 1 FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code WHERE t.role_group = 'EXTERNAL' OR t.is_partner_label = 1"]).length, 0);
    assert.deepEqual(nguonDaDoc(["SELECT t.name FROM pty_party_role r JOIN pty_role_type t ON t.code = r.role_type_code WHERE t.role_group = 'EXTERNAL'"]), ["pty_role_type"]);
    for (const k of Object.keys(BYTE_NHU_TRUOC_KHI_CO)) assert.ok(CONG_KHAI.has(k) && !k.includes(":"), `${k}: chỉ route công khai không tham số`);
  });
  test("[tĩnh cấu hình] danh sách: tên là route quét có thật, có lý do; một route ở tối đa một nhóm xếp; trần chỉ hạ, số mục bằng trần", () => {
    for (const [ten, d] of [["CHUA_LOC_CAU_HINH", CHUA_LOC_CAU_HINH], ["NGOAI_LE_CO_CHU_Y_CAU_HINH", Object.keys(NGOAI_LE_CO_CHU_Y_CAU_HINH)], ["TQ_DUOC_THAY_CAU_HINH", Object.keys(TQ_DUOC_THAY_CAU_HINH)],
      ["PHAI_NHAY_CAU_HINH", PHAI_NHAY_CAU_HINH], ["CHUA_NHAY_CAU_HINH", Object.keys(CHUA_NHAY_CAU_HINH)], ["KHONG_DOC_CAU_HINH", Object.keys(KHONG_DOC_CAU_HINH)],
      ["KHONG_VOI_TOI_CAU_HINH", Object.keys(KHONG_VOI_TOI_CAU_HINH)], ["THAM_SO_CAU_HINH", Object.keys(THAM_SO_CAU_HINH)], ["TRUY_VAN_CAU_HINH", Object.keys(TRUY_VAN_CAU_HINH)],
      ["CHI_TIET_MO_THANG_CAU_HINH", Object.keys(CHI_TIET_MO_THANG_CAU_HINH)], ["TRANG_THUNG_RAC_CAU_HINH", Object.keys(TRANG_THUNG_RAC_CAU_HINH)], ["BYTE_NHU_TRUOC_KHI_CO", Object.keys(BYTE_NHU_TRUOC_KHI_CO)]]) {
      assert.deepEqual(d.filter((k) => !ROUTE_QUET.includes(k)), [], `${ten}: tên không phải route quét`);
    }
    assert.equal(new Set(CHUA_LOC_CAU_HINH).size, CHUA_LOC_CAU_HINH.length, "CHUA_LOC_CAU_HINH có tên trùng");
    assert.ok(Object.keys(THAM_SO_CAU_HINH).every((k) => k.includes(":")) && Object.keys(TRUY_VAN_CAU_HINH).every((k) => !k.includes(":")));
    for (const [k, v] of Object.entries(NGOAI_LE_CO_CHU_Y_CAU_HINH)) {
      assert.ok(typeof v.lyDo === "string" && v.lyDo.length > 10, `${k}: thiếu lý do`);
      assert.ok(Array.isArray(v.duoc) && v.duoc.length > 0 && v.duoc.every((d) => d === "ten" || d === "ma"), `${k}: duoc chỉ nhận «ten» / «ma»`);
      assert.ok(v.giuTen === undefined || typeof v.giuTen === "boolean", `${k}: giuTen sai dạng`);
      assert.ok(v.toiDa === undefined || Object.entries(v.toiDa).every(([l, n]) => (l === "ten" || l === "ma") && Number.isInteger(n) && n >= 0), `${k}: toiDa chỉ nhận «ten» / «ma» → số nguyên ≥ 0`);
      const dl = v.dongLichSu;
      assert.ok(dl === undefined || (typeof dl.mang === "string" && typeof dl.khoa === "string" && Array.isArray(dl.giaTri) && dl.giaTri.length > 0 && dl.giaTri.every((x) => typeof x === "string" && x.length > 0)),
        `${k}: dongLichSu = { mang, khoa, giaTri: [mã dòng lịch sử] }`);
      if (v.bienLichSu !== undefined) {
        const coThat = (THAM_SO_CAU_HINH[k]?.({ ld: "LD_X", cap: "MT_X", muc: "m", capRieng: "c", lo: "l" }) ?? []).map((t) => t.bien).concat(Object.keys({ ...TRUY_VAN[k], ...TRUY_VAN_CAU_HINH[k] }));
        assert.ok(Array.isArray(v.bienLichSu) && v.bienLichSu.length > 0 && v.bienLichSu.every((b) => coThat.includes(b)), `${k}: bienLichSu phải kê biến thể có thật (${coThat.join(", ")})`);
      }
    }
    for (const [k, v] of Object.entries({ ...TQ_DUOC_THAY_CAU_HINH, ...CHUA_NHAY_CAU_HINH, ...KHONG_DOC_CAU_HINH, ...KHONG_VOI_TOI_CAU_HINH, ...TRANG_THUNG_RAC_CAU_HINH, ...CHI_TIET_MO_THANG_CAU_HINH })) {
      assert.ok(typeof v === "string" && v.length > 10, `${k}: thiếu lý do`);
    }
    const nhom = [PHAI_NHAY_CAU_HINH, Object.keys(CHUA_NHAY_CAU_HINH), Object.keys(KHONG_DOC_CAU_HINH), Object.keys(KHONG_VOI_TOI_CAU_HINH), Object.keys(TRANG_THUNG_RAC_CAU_HINH)].flat();
    assert.equal(new Set(nhom).size, nhom.length, "một route ở hai nhóm PHAI_NHAY / CHUA_NHAY / KHONG_DOC / KHONG_VOI_TOI / TRANG_THUNG_RAC");
    for (const k of Object.keys(TRANG_THUNG_RAC_CAU_HINH)) assert.ok(TQ_DUOC_THAY_CAU_HINH[k] !== undefined, `${k}: phải có tên ở TQ_DUOC_THAY_CAU_HINH`);
    assert.ok(ROUTE_QUET.length >= 230, `chống bài rỗng: chỉ ${ROUTE_QUET.length} route quét`);
    assert.ok(TRAN_CHUA_LOC_CAU_HINH <= 10, `TRAN_CHUA_LOC_CAU_HINH ${TRAN_CHUA_LOC_CAU_HINH} chỉ được hạ (10 lúc lập)`);
    assert.ok(TRAN_CHUA_NHAY_CAU_HINH <= 0, `TRAN_CHUA_NHAY_CAU_HINH ${TRAN_CHUA_NHAY_CAU_HINH} chỉ được hạ (10 lúc lập; 0 từ vòng sửa 1)`);
    assert.equal(CHUA_LOC_CAU_HINH.length, TRAN_CHUA_LOC_CAU_HINH, `CHUA_LOC_CAU_HINH ${CHUA_LOC_CAU_HINH.length} mục ≠ trần ${TRAN_CHUA_LOC_CAU_HINH} — gỡ mục thì hạ trần trong CÙNG lần lưu`);
    assert.equal(Object.keys(CHUA_NHAY_CAU_HINH).length, TRAN_CHUA_NHAY_CAU_HINH, `CHUA_NHAY_CAU_HINH ≠ trần ${TRAN_CHUA_NHAY_CAU_HINH}`);
  });
}
