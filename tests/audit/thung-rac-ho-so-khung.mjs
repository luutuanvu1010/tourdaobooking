// BÀI QUÉT ĐƯỜNG ĐỌC CỦA HỒ SƠ VÀ TÀI KHOẢN ĐÃ XOÁ (ADR-0238 Phần 2, Task 4 Bước 1; ADR-0238 Đ1 + tiêu chí 4; ADR-0164 Đ3–Đ4; lời chủ P2-1 ngày 2026-12-03).
// Kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-2-ho-so-tai-khoan.md. Phần CHUNG; SO_PHAN tệp mỏng src/thung-rac-quet-ho-so-<n>.test.ts, tệp thứ n gọi
// `kiemPhanHoSo(n−1)`; mỗi phần tự dựng CSDL thử, gieo, rồi gọi đúng phần route của mình.
// DÙNG LẠI khung Phần 1 (tests/audit/thung-rac-quet-khung.mjs) bằng import, không sửa: thế giới thử `dungTheGioi` (12 ghế + Toàn quyền, tổ chức, đơn đối chứng Y, chuyến, phiếu
// hỗ trợ, tin; bọc env.DB ghi câu SQL), danh sách route `ROUTE_QUET` (mọi GET + route POST chỉ đọc), tham số `THAM_SO`, thân `THAN_GUI`, truy vấn `TRUY_VAN`.
//
// CÁCH QUÉT (mỗi phần, CÙNG một CSDL thử — khung tests/audit/harness.mjs, cả ứng dụng thật):
//   1. Dựng thế giới của Phần 1. Lượt S0 (trước khi gieo): chỉ để biết chữ nào route VỌNG LẠI từ truy vấn (dấu có sẵn ở S0 không tính).
//   2. Gieo (gieoHoSoSeXoa) — chỉ những trạng thái lệnh «Xoá» CHO PHÉP (kế hoạch mục «Quyết định», ruling 6 của sổ điều phối):
//      TK = tài khoản thứ 14 (không phải ghế quét; Bán hàng + Hướng dẫn viên + Tài xế công ty), HS = hồ sơ cá nhân KHÔNG tài khoản. Mỗi bên mang dấu riêng ở tên, SĐT, email, số giấy tờ
//      (CCCD). TK: lập, phụ trách, nhận Bán hàng phụ trách, tự thu tiền mặt (rồi nộp về công ty) một ĐƠN CŨ đã «Đối tác đã trả đủ»; gửi PHIẾU HỖ
//      TRỢ đã xong và xử lý xong phiếu của một ghế; là thành viên nhóm hỗ trợ, bấm «Đã hiểu» một tin thủ công, gửi phiếu xoá dữ liệu cá nhân (đang chờ — Trọng tâm soát 4), lái CHUYẾN ĐÃ KẾT THÚC (chuyến
//      gián đoạn của Phần 1, đổi tài xế), có phiên đăng nhập. HS: vai «Tài xế taxi» còn mở (vai để nguyên — P2-2), tư cách thành viên tổ chức ĐÃ ĐÓNG (quan hệ mở với hồ sơ
//      còn sống chặn xoá — ruling 6). DÒNG SỔ: hai phân định trên đơn cũ, bên chịu TK và HS, đã ghi sổ và đã nộp đủ ⇒ mỗi bên số dư 0 (còn số dư thì không xoá được).
//      HP = hồ sơ PHỤ (cá nhân không tài khoản, dấu riêng) GỘP vào HS bằng route gộp thật (Quản trị) — «tập hồ sơ» của kế hoạch: xoá HS thì HP cũng là hồ sơ đã xoá
//      (v_pty_party_trash); liên hệ của HP được lô gộp chép sang HS, CCCD của HP bị lô gộp huỷ (HS đã có CCCD) nên không hiện ở đâu.
//      Lượt S1 = lượt NHẠY: route nào thấy dấu khi các bản ghi còn sống.
//   3. Xoá (xoaHoSo) bằng ROUTE THẬT của Task 3, ghế Toàn quyền: `POST /api/staff/:id/xoa` cho TK (một lô: stf_staff_trash + pty_party_trash nguon 'TAI_KHOAN', ngưng, đóng phiên,
//      gỡ Face ID, thu hồi máy tin, tắt tin đẩy), `POST /api/parties/:id/xoa` cho HS (nguon 'HO_SO'). Route từ chối ⇒ đỏ ở bước gieo. Sau đó (sauKhiXoa — vòng sửa 1, soát m4) Kế toán
//      tạo và Quản trị duyệt một điều chỉnh của HS: lệnh sổ tiền vẫn chạy trên bên đã xoá (ADR-0165 Đ3) ⇒ HS đã xoá có số dư khác 0. Lượt S2.
//   Biến thể: route không tham số gọi thêm `?q=<dấu tên HS>` và các truy vấn ở TRUY_VAN (Phần 1) + TRUY_VAN_HO_SO; route có tham số trỏ hồ sơ / tài khoản (THAM_SO_HO_SO,
//   `ganHoSo`) gọi với HS («hs»), hồ sơ của TK («tk») và hồ sơ phụ HP («hsPhu»); route có tham số khác dùng THAM_SO của Phần 1 (đơn = đơn cũ của TK, chuyến = chuyến TK lái, phiếu = phiếu của TK).
//   Route công khai (khai `"public"`, đọc tĩnh từ mã) gọi một lần, không phiên.
//   ĐỎ khi (route, ghế) sau khi xoá:
//   (a) DẤU VẾT — ba lớp, chỉ tính dấu xuất hiện NHIỀU LẦN HƠN ở thân S0 của cùng lời gọi (so số lần — chữ tìm vọng lại không che bản ghi thật):
//       «pii»: SĐT (kể cả ngăn bằng dấu cách / chấm / gạch / ngoặc, «+84», «(+84)»), email, số giấy tờ — KHÔNG route nào trả cho ai, trừ Toàn quyền ở chi tiết bản ghi
//              mở thẳng (CHI_TIET_MO_THANG_HO_SO) và TQ_DUOC_THAY_HO_SO (nhật ký, phiếu xoá dữ liệu cá nhân; hai route trang «Dữ liệu đã xoá» của Task 3 — nhóm TRANG_THUNG_RAC_HO_SO);
//       «ten»: dấu tên — chỉ ở NGOAI_LE_CO_CHU_Y_HO_SO (dòng lịch sử, P2-1: đơn cũ, sổ tiền, phiếu hỗ trợ, chuyến đã chạy — mỗi route một lý do);
//       «id» : mã tài khoản / mã hồ sơ đã xoá (bắt «còn trong danh sách / ô chọn» kể cả khi không mang tên) — ngoại lệ chỉ cho ghế NỘI BỘ khi `dauVetDuocPhep` có "id";
//              ghế bên ngoài (giữ quyền Đối tác / Tài xế đối tác) không bao giờ.
//   (b) ĐƯỜNG DẪN MỞ THẲNG (`ganHoSo`, route không ở ngoại lệ): ghế thấy bản ghi khi còn sống (S1 2xx) ⇒ 410 «Dữ liệu này đã bị xoá»; ghế không thấy ⇒ giữ đúng mã S1 (không
//       dò được). Toàn quyền được mở thẳng: ở CHI_TIET_MO_THANG_HO_SO miễn (a)(b); ở đường dẫn mở thẳng khác được tên, mã, khỏi (b) — SĐT / email / giấy tờ vẫn kiểm.
//   (c) GIỮ TÊN (P2-1, khuôn `giuDong` của Phần 1): route ở NGOAI_LE_CO_CHU_Y_HO_SO (mặc định `giuTen`) — (route, biến thể, ghế) thấy dấu tên ở S1 mà S2 trả 2xx thì S2 PHẢI
//       còn dấu tên (lọc quá tay làm mất tên người đã làm trên dòng lịch sử ⇒ đỏ).
//   CHUA_LOC_HO_SO: route còn lộ — CHỈ CO LẠI (route có tên mà không còn lộ ⇒ đỏ «chưa lọc thừa»); rỗng ở cuối Task 6. Lúc lập (Task 4) chưa route nào lọc.
//   CỔNG ĐỦ DANH SÁCH: mọi route quét phải được XẾP — thấy dấu ở S1 (và có tên ở PHAI_NHAY_HO_SO — chống bỏ gieo); hoặc máy tự xếp «không đọc hồ sơ» (có ghế 2xx ở S1 và mọi
//   câu SQL các lời gọi S1 đã chạy — trừ câu nền mỗi yêu cầu — không nhắc NGUON_HO_SO: bảng mang tên / SĐT / email / số giấy tờ / số tài khoản của hồ sơ, tài khoản, phiếu đăng
//   ký, và mọi view đọc chúng, tính từ lược đồ); hoặc có tên ở CHUA_NHAY_HO_SO (chỉ co lại, rỗng ở cuối Task 6) / KHONG_DOC_HO_SO / KHONG_VOI_TOI_HO_SO. Chưa xếp ⇒ đỏ.
//
// GIỚI HẠN (ghi để người sau biết bài KHÔNG phủ gì):
//   - KHÔNG có phép so SỐ (Phần 1: S2 == S0′). Ở đây lịch sử được gieo (đơn cũ, dòng sổ, phiếu, chuyến) phải CÒN sau khi xoá, nên số đổi giữa trước-gieo và sau-xoá là đúng;
//     một số đếm «người đang…» vẫn tính người đã xoá mà không mang tên / mã thì bài này KHÔNG bắt (Task 6 Bước 2 cần bài riêng — người điều phối quyết).
//   - SĐT bị che một phần (vd 09****1234) không tính là dấu.
//   - Số tài khoản nhận tiền: CHỈ hồ sơ công ty chủ có (trigger bank_account_not_owner, migration 0087) mà công ty chủ không xoá được ⇒ không gieo được cho hồ sơ xoá được;
//     lớp «pii» không có mẫu cho số tài khoản.
//   - Bộ xếp «không đọc hồ sơ» chỉ thấy NHÁNH đã chạy ở S1; câu đọc hồ sơ ở nhánh chưa chạy thì máy không thấy. Câu nền mỗi yêu cầu (getActiveStaff) bỏ ĐÚNG MỘT lần mỗi lời
//     gọi, nên route đọc lại chính câu đó cho người khác vẫn bị xếp «đọc hồ sơ».
//   - Gieo chưa tới: xem CHUA_NHAY_HO_SO (mỗi dòng nói cần gieo gì).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { ROOT, openDb, seedStaff } from "./harness.mjs";
import { GHE, GHE_TOAN_QUYEN, KHACH, ROUTE_QUET, THAM_SO, THAN_GUI, TRUY_VAN, dungTheGioi } from "./thung-rac-quet-khung.mjs";
import { CAU_DA_XOA } from "../../src/shared/thung-rac.ts";

export const SO_PHAN = 2;
const TAT_CA_GHE = [...GHE, GHE_TOAN_QUYEN];

// ---- Hai bản ghi sẽ xoá và dấu riêng ---------------------------------------------------------------------------------------------------------------------
// Dấu tên: chữ ASCII không có a–f (không trùng mã thập lục phân của UUID / băm), so không phân biệt hoa thường (khoá so giấy tờ, tên viết hoa không dấu).
// Số: không thuộc dải số di động đang cấp (đầu 06x / 04x) để không trùng người thật (kho công khai); không chứa các dãy từng làm bài khác đỏ giả (0111, 1911, 079, 4817);
// không trùng số của Phần 1 (09123456xx, 09072384xx). CCCD đầu 099 — không có tỉnh nào mang mã này.
export const TK = {
  id: "0d238501-0000-4000-8000-000000000001", ten: "Nhân Viên Wqtkz", dau: "Wqtkz", sdt: "0648352961", email: "nv.rzpvm@example.invalid", giayTo: "099285937462",
};
TK.party = `pty-${TK.id}`;
export const HS = {
  id: "0d238502-0000-4000-8000-000000000001", ten: "Đối Tác Hspvy", ho: "Đối", dem: "Tác", dau: "Hspvy", sdt: "0462953728", email: "ht.jxqmw@example.invalid",
  giayTo: "099376428593",
};
/**
 * HP = hồ sơ PHỤ, cá nhân không tài khoản, gộp vào HS bằng route gộp thật trước khi xoá (vòng sửa 1, soát Important 2): «hồ sơ» trong mọi cổng đọc = hồ sơ đó và mọi hồ sơ
 * phụ đã gộp vào nó (kế hoạch «Quyết định»; v_pty_party_trash của 0198) — mở thẳng hồ sơ phụ của hồ sơ đã xoá cũng ra 410. Dấu riêng chịu cùng luật lộ.
 */
export const HP = {
  id: "0d238503-0000-4000-8000-000000000001", ten: "Hồ Sơ Phụ Pvqmz", ho: "Hồ", dem: "Sơ Phụ", dau: "Pvqmz", sdt: "0461758293", email: "hp.kwzqt@example.invalid",
  giayTo: "099468315720",
};
/**
 * Task 5 vòng 2 (Bước 5): hai bản ghi xoá THÊM, không dấu riêng mới (không mở rộng lớp dò):
 *   - TK2 = tài khoản thứ hai, tên mang DẤU TÊN của TK (cùng luật lộ), KHÔNG có phiếu xoá dữ liệu cá nhân — để gieo phiếu tự khai ĐANG CHỜ (CSDL cấm phiếu tự khai chờ khi hồ sơ có phiếu xoá
 *     đang chờ — self_submission_erasure_open — nên không gieo được trên TK);
 *   - ORG_Q = tổ chức không dấu, xoá bằng route thật — đường dẫn mở thẳng tổ chức đã xoá (nhạy theo «mở thẳng»: ghế thấy ở S1 ⇒ 410 ở S2).
 */
export const TK2 = { id: "0d238504-0000-4000-8000-000000000001", ten: "Nhân Viên Hai Wqtkz", sdt: "0648259374" };
TK2.party = `pty-${TK2.id}`;
export const ORG_Q = "0d238505-0000-4000-8000-000000000001";
/** Vòng 3 (ruling 21): mã một ảnh của HS hết lý do giữ (hàng chờ dọn ảnh). */
const ANH_HS = "0d238506-0000-4000-8000-000000000001";
/** Vòng 4 (ruling 20 sửa): tệp ảnh CCCD của HS (nối giấy tờ, kho HO_SO giả) — byte mang tên và SỐ CCCD của HS. */
const TEP_HS = "0d238506-0000-4000-8000-000000000002";
/**
 * Vòng 4: TC = TỔ CHỨC sẽ xoá, mang DẤU RIÊNG (tên, SĐT, email liên hệ, mã số thuế) — xoá bằng route thật sau khi gỡ mọi điều kiện chặn. Gieo: lời mời MỞ tới số của ghế Đối tác (lời mời của
 * tôi), lời mời ĐÃ HUỶ mà hai phiếu đăng ký dùng (màn xác minh, màn duyệt). Lời mời mở / đã huỷ không chặn lệnh Xoá (ruling 16 chỉ chặn lời mời đang giữ chỗ).
 */
export const TC = {
  id: "0d238507-0000-4000-8000-000000000001", ten: "Đại Lý Tcvqk", dau: "Tcvqk", sdt: "0468352719", email: "tc.vqkzm@example.invalid", giayTo: "4206385927",
};
const LM_TC_MO = "0d238507-0000-4000-8000-000000000002";
/** Task 6 phần 2: xe đã ngừng đứng tên nhà xe TC; mức hoa hồng riêng đã hết hạn của HS (không làm tham số: xem trước Sửa dòng hết hạn là 400 câu cố định). */
const XE_TC = "0d238508-0000-4000-8000-000000000001";
const MUC_HS = "0d238508-0000-4000-8000-000000000002";
/** Task 6 phần 2 (ruling 31): lô vé TK huỷ một vé — biết trước khi gieo (tham số lô do gieo trả về), số sê-ri cấp sẵn. */
export const SERI_VE_TK = "VE_QUETTKHY";
const LM_TC_HUY = "0d238507-0000-4000-8000-000000000003";
export const DAY_SO_CAM = ["0111", "1911", "079", "4817"];

/** Ngăn cách giữa các chữ số: dấu cách, chấm, gạch, ngoặc (tối đa hai ký tự liền). */
const NGAN = "[\\s.\\-()]{0,2}";
const daySo = (s) => [...s].join(NGAN);
/**
 * SĐT: bỏ số 0 đầu, nhận «0…», «+84…», «84…», «(+84) …», «84-…»; số 0 đầu theo sau là dấu ngăn («0 648…», «(0) 648…») và «(0)» chen sau mã nước («+84 (0) 648…») —
 * soát lại Task 4, nhỏ B.
 */
const mauSdt = (s) => new RegExp(`(?<![0-9])(?:0${NGAN}|\\(?\\+?84\\)?${NGAN}(?:\\(?0\\)?${NGAN})?)${daySo(s.slice(1))}(?![0-9])`, "g");
const mauSo = (s) => new RegExp(`(?<![0-9])${daySo(s)}(?![0-9])`, "g");
const thoat = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Dấu vết: [lớp, mẫu]. Lớp: «pii» (SĐT, email, số giấy tờ), «ten», «id». Mẫu mang cờ g — chỉ dùng qua `demKhop`. */
export const DAU_VET = [TK, HS, HP, TC].flatMap((b) => [
  ["ten", new RegExp(b.dau, "gi")],
  ["pii", mauSdt(b.sdt)],
  ["pii", new RegExp(thoat(b.email), "gi")],
  ["pii", mauSo(b.giayTo)],
  ["id", new RegExp(thoat(b.id), "gi")],
]);
export const demKhop = (re, s) => (s.match(re) ?? []).length;
/**
 * Lớp dấu vết thân `text` mang NHIỀU LẦN HƠN thân S0 `goc` của cùng lời gọi (vòng sửa 1, soát Minor 1: so số lần chứ không có / không — truy vấn vọng lại số ở S0 không làm mất
 * lớp «pii» khi bản ghi thật cũng hiện số đó).
 */
export const vetMoi = (text, goc) => [...new Set(DAU_VET.filter(([, re]) => demKhop(re, text) > (goc === undefined ? 0 : demKhop(re, goc))).map(([l]) => l))];

// ---- Danh sách chờ (chỉ co lại) / ngoại lệ có chủ ý / xếp nhóm -------------------------------------------------------------------------------------------

/** Route CÒN LỘ hồ sơ / tài khoản đã xoá. Chỉ co lại: route có tên mà không còn lộ ⇒ đỏ. Task 5 (parties, staff, accounts, dang-ky, auth), Task 6 (module khác). Rỗng ở cuối Task 6. */
export const CHUA_LOC_HO_SO = [
  // Task 4 (2026-12-04, trước cổng ADR-0240): chưa route nào lọc. Mỗi dòng: task nhận + chỗ lộ.
  // Task 6 (feedback) đã lọc và rút: GET /api/feedback/admin/teams (câu thành viên bỏ tài khoản ở Thùng rác).
  // Task 6 (orders) đã lọc và rút: GET /api/orders/nguoi-lap (ô chọn «Người lập» bỏ tài khoản ở Thùng rác).
  // Task 5 (2026-12-04) đã lọc và rút: GET /api/parties/:id, …/documents (410, Toàn quyền mở thẳng), GET /api/parties/lookup (N1), GET /api/sessions, GET /api/staff (N4),
  // GET /api/staff/:id/roles (410, Toàn quyền mở thẳng).
  // Task 6 (pricing) đã lọc và rút: GET /api/pricing/cap-hien-hanh (câu vai được hưởng bỏ hồ sơ ở Thùng rác), GET /api/pricing/ho-so/:id/hoa-hong (410, Toàn quyền mở thẳng).
  // Task 6 (thongbao) đã lọc và rút: GET /api/thong-bao (tin dùng dạng «không tên» khi người làm ở Thùng rác).
  // Task 6 (billing) đã lọc và rút: GET /api/tra-sau/han-muc/:partyId, …/don (410, Toàn quyền mở thẳng).
  // Task 6 (ruling 7d) đã lọc và rút: GET /api/dispatch/handlers, GET /api/orders/:id, GET /api/van-chuyen/chuyen/:id, GET /api/van-chuyen/lich — ghế bên ngoài nhận mã rỗng của người
  // đã xoá, tên giữ (P2-1; tên tài xế của chuyến đã chạy — lần lưu trước).
];

/**
 * Ngoại lệ CÓ CHỦ Ý (lời chủ P2-1, 2026-12-03: tên người đã xoá vẫn hiện trên DÒNG LỊCH SỬ — đơn cũ, sổ tiền, phiếu hỗ trợ, chuyến đã chạy): từng route, không dùng mẫu.
 * Dấu tên được phép với mọi ghế; `dauVetDuocPhep: ["id"]` cho ghế NỘI BỘ thấy mã (ghế bên ngoài không bao giờ); SĐT, email, giấy tờ KHÔNG BAO GIỜ được phép ở đây.
 * Route ở đây không chịu phép (b) (đường dẫn mở thẳng). `giuTen` (mặc định true): phép (c) — tên thấy ở S1 phải còn ở S2; `giuTenBien` (tuỳ chọn): phép (c) chỉ áp các biến thể kê
 * tên (route gộp ô chọn — phải lọc — với dòng lịch sử ở một biến thể khác), và biến thể KHÔNG kê không được dấu tên lẫn mã ở phép (a) (chặt hai chiều — Minor 1 của soát Task 6 phần 1; mã — m6 của soát phần 2). `chiToanQuyen` (tuỳ chọn, ruling 28): ghế khác Toàn quyền nhận 2xx ⇒ đỏ.
 */
const P21 = "lời chủ P2-1 (2026-12-03): tên người đã xoá vẫn hiện trên dòng lịch sử";
export const NGOAI_LE_CO_CHU_Y_HO_SO = {
  // Đơn cũ
  "GET /api/orders": { lyDo: `${P21} — đơn cũ: tên người lập trên dòng đơn`, dauVetDuocPhep: [] },
  "GET /api/orders/dashboard": { lyDo: `${P21} — đơn cũ: tên người lập trên dòng đơn của Trang chủ`, dauVetDuocPhep: [] },
  "GET /api/orders/:id": { lyDo: `${P21} — đơn cũ: người lập, người phụ trách trên chi tiết đơn`, dauVetDuocPhep: ["id"] },
  "GET /api/dispatch/handlers": { lyDo: `${P21} — đơn cũ: người phụ trách của đơn (tra theo mã đơn)`, dauVetDuocPhep: ["id"] },
  "GET /api/dispatch/ban-hang": { lyDo: `${P21} — đơn cũ: Bán hàng phụ trách của đơn (tra theo mã đơn)`, dauVetDuocPhep: ["id"] },
  // Sổ tiền
  "GET /api/orders/:id/payments": { lyDo: `${P21} — sổ tiền: người thu trên khoản thu của đơn cũ`, dauVetDuocPhep: ["id"] },
  "GET /api/ledger/phan-dinh": { lyDo: `${P21} — sổ tiền: bên chịu của phân định đã ghi sổ`, dauVetDuocPhep: [] },
  // Ruling 7b (sổ điều phối): sổ của MỘT bên mở theo mã hồ sơ là SỔ TIỀN — không lọc, không 410 (HC 4.2, ADR-0165 Đ3), tên và mã giữ cho ghế nội bộ; SĐT, email, giấy tờ vẫn bị kiểm
  // (Toàn quyền cũng vậy — đường dẫn này không ở CHI_TIET_MO_THANG_HO_SO).
  "GET /api/ledger/ben/:partyId": { lyDo: `${P21} — sổ tiền (ruling 7b): sổ công nợ của một bên mở theo mã hồ sơ, gồm bên đã xoá`, dauVetDuocPhep: ["id"] },
  // Phiếu hỗ trợ
  "GET /api/feedback": { lyDo: `${P21} — phiếu hỗ trợ: người gửi, người xử lý`, dauVetDuocPhep: ["id"] },
  "GET /api/feedback/:id": { lyDo: `${P21} — phiếu hỗ trợ: người gửi, người xử lý, người viết tin`, dauVetDuocPhep: ["id"] },
  "GET /api/feedback/:id/messages": { lyDo: `${P21} — phiếu hỗ trợ: người viết tin`, dauVetDuocPhep: ["id"] },
  "GET /api/feedback/queue": { lyDo: `${P21} — phiếu hỗ trợ: hàng chờ của nhóm, người gửi, người xử lý`, dauVetDuocPhep: ["id"] },
  "GET /api/feedback/mine": { lyDo: `${P21} — phiếu hỗ trợ: người xử lý trên phiếu của tôi`, dauVetDuocPhep: ["id"] },
  // Chuyến đã chạy
  "GET /api/van-chuyen/chuyen/:id": { lyDo: `${P21} — chuyến đã chạy: tài xế của chuyến đã kết thúc`, dauVetDuocPhep: ["id"] },
  // Task 6: lịch ngày gộp HAI thứ — ô chọn tài xế (bảng tài xế điều phối: người đã xoá PHẢI rời) và dòng chuyến (tên người đã lái PHẢI còn). Chuyến đã chạy của thế giới quét nằm ở ngày
  // NGAY (biến thể `ngay` của Phần 1); biến thể không ngày chỉ thấy tên trong ô chọn ở S1 ⇒ phép (c) chỉ áp biến thể `ngay` (`giuTenBien`).
  "GET /api/van-chuyen/lich": { lyDo: `${P21} — chuyến đã chạy: tài xế của chuyến đã kết thúc trên lịch ngày`, dauVetDuocPhep: ["id"], giuTenBien: ["ngay"] },
  // Không phải P2-1: ngoại lệ có tên của kế hoạch.
  "GET /api/parties/phieu-xoa": { lyDo: "phiếu xoá dữ liệu cá nhân (HC 5.24) KHÔNG lọc — kế hoạch Task 5 Bước 3, Trọng tâm soát 4: phiếu của hồ sơ đang ở Thùng rác vẫn xem, quyết, thực hiện được", dauVetDuocPhep: ["id"] },
  "GET /api/parties/phieu-xoa/:pid": { lyDo: "phiếu xoá dữ liệu cá nhân (HC 5.24) KHÔNG lọc — kế hoạch Task 5 Bước 3, Trọng tâm soát 4", dauVetDuocPhep: ["id"] },
  // Ruling 28 (Task 6 phần 2): lịch sử trợ lý xếp NHƯ NHẬT KÝ — chỉ Toàn quyền đọc (ô settings.ops), thấy TÊN (và mã) người đã hỏi / đã sửa (dấu vết ai làm gì); SĐT, email, giấy tờ
  // vẫn bị kiểm. Không dùng TQ_DUOC_THAY_HO_SO dù ruling nêu tên nhóm đó: nhóm đó bỏ qua MỌI lớp dấu với Toàn quyền (kể cả SĐT / email / giấy tờ) nên vế «số liên lạc, giấy tờ
  // vẫn cấm» của ruling không còn ai canh; ở đây lớp «pii» vẫn kiểm và tên phải còn ở S2 (phép c). `chiToanQuyen`: ghế khác Toàn quyền nhận 2xx ở S1 hay S2 ⇒ đỏ (ruling 28: route
  // không chỉ Toàn quyền thì phải lọc, không được ở đây).
  "GET /api/tro-ly/lich-su": { lyDo: "ruling 28: lịch sử hỏi trợ lý (ADR-0069 đ5) — như nhật ký, chỉ Toàn quyền; tên người đã hỏi trên dòng hỏi đáp và ô lọc người", dauVetDuocPhep: ["id"], chiToanQuyen: true },
  "GET /api/tro-ly/bo-nao/lich-su": { lyDo: "ruling 28: lịch sử sửa bộ não trợ lý (ADR-0073) — như nhật ký, chỉ Toàn quyền; tên người đã sửa trên từng bản", dauVetDuocPhep: ["id"], chiToanQuyen: true },
  "GET /api/tro-ly/loi-dan": { lyDo: "ruling 28: lời dặn trợ lý và các bản cũ (ADR-0069) — như nhật ký, chỉ Toàn quyền; tên người đã sửa trên từng bản", dauVetDuocPhep: ["id"], chiToanQuyen: true },
  // Ruling 31 (Task 6 phần 2): dòng ghi AI ĐÃ LÀM một việc có hệ quả đơn / tiền / vé / chuyến đã chạy giữ TÊN người đã xoá; số liên lạc, giấy tờ vẫn kiểm. Màn trạng thái hiện hành
  // và màn quản lý cấu hình thì lọc (các lần lưu trước của Task 6 phần 2).
  // Vòng sửa 1 (soát m4; ruling 33(a)): hàng số dư mang mã hồ sơ (partyId) — bên đã xoá còn số dư khác 0 sau khi xoá (lệnh sổ tiền vẫn chạy: sauKhiXoa) hiện tên và MÃ cho ghế nội bộ;
  // ghế bên ngoài không có mã trong thân ở lượt quét nào (bài vẫn cấm «id» cho ghế bên ngoài — ruling 7d). Hàng số dư 0 của bên đã xoá vẫn bỏ (Minor 8); ba ô tổng tính trên toàn bộ sổ
  // (ruling 33(c)).
  "GET /api/ledger": { lyDo: `${P21} — sổ tiền (ruling 31, ruling 33(a)): «chờ xác nhận» nêu người khai và bên kia của khoản thu chưa đối chiếu, kể cả trên đơn đã xoá; hàng số dư của bên đã xoá còn số dư (tên + mã cho ghế nội bộ)`, dauVetDuocPhep: ["id"] },
  "GET /api/ledger/adjustment-requests": { lyDo: `${P21} — sổ tiền (ruling 31): yêu cầu điều chỉnh nêu bên nợ / bên được nợ, người tạo / người quyết`, dauVetDuocPhep: [] },
  "GET /api/ledger/coc": { lyDo: `${P21} — sổ tiền (ruling 31): «đối chiếu» của Sổ cọc nêu bên kia (bên đặt / nhà cung cấp thu) của khoản chưa đối chiếu, kể cả trên đơn đã xoá`, dauVetDuocPhep: [] },
  "GET /api/ledger/khoan-nop-cho": { lyDo: `${P21} — sổ tiền (ruling 31): khoản nộp đại lý đang chờ nêu đại lý (ADR-0165 Đ3: khoản nộp giữ nguyên, kèm «Đơn đã xoá»)`, dauVetDuocPhep: [] },
  "GET /api/ledger/tu-ghi": { lyDo: `${P21} — sổ tiền (ruling 31): dòng tiền «tự ghi đơn mình lập» (ADR-0187) nêu người ghi, người soát`, dauVetDuocPhep: ["id"] },
  "GET /api/van-chuyen/chi-phi": { lyDo: `${P21} — sổ tiền (ruling 31; chi phí xe — cùng lý do ruling 25): bảng kê nêu nhà xe chịu chi phí của chuyến`, dauVetDuocPhep: ["id"] },
  // Vòng sửa 1 (soát Important 1; ruling 33(a)): dòng sổ tiền — ghế NỘI BỘ thấy tên và MÃ nội bộ của nhà xe đã xoá (đối soát, nối chứng từ); ô transport.cost.view chỉ cho Kế toán,
  // Quản trị, Toàn quyền nên ghế bên ngoài không đọc được route (bài vẫn cấm «id» cho ghế bên ngoài — ruling 7d); số liên lạc, giấy tờ vẫn kiểm. Gieo: chuyến thuê của TC, dòng chi phí do
  // lệnh thật ghi (gieo (l), THAM_SO_HO_SO).
  "GET /api/van-chuyen/chuyen/:id/chi-phi": { lyDo: `${P21} — sổ tiền (ruling 31, ruling 33(a); chi phí xe): màn chi phí một chuyến nêu nhà xe chịu chi phí (tên + mã cho ghế nội bộ), người ghi từng dòng`, dauVetDuocPhep: ["id"] },
  "GET /api/van-chuyen/xe-cua-don/:orderId": { lyDo: `${P21} — chuyến đã chạy (ruling 31, ruling 30): xe của đơn nêu tài xế của chuyến đã kết thúc chở khách của đơn`, dauVetDuocPhep: [] },
  // Vòng sửa 1 (soát Minor 3; ruling 33(b)): bảng kiểm khoá tháng là ẢNH CHỤP sổ tại ngày cuối tháng — giữ hàng của hồ sơ đã xoá, kể cả hàng chỉ có khoản phân định (ADR-0165 Đ2 «bảng
  // kiểm khoá tháng giữ nguyên»); số liên lạc, giấy tờ vẫn kiểm. Hàng chỉ có tên + số (KySoResponse.soDuCuoiThang không mang mã hồ sơ) nên không khai «id» dù ruling 33(a) cho ghế nội
  // bộ — route mà thêm mã thì bài đỏ để người sửa quyết có chủ đích. Gieo (u): HS giữ tiền cuối tháng trước, nộp đủ tháng này.
  "GET /api/ledger/ky": { lyDo: `${P21} — sổ tiền (ruling 33(b), ADR-0165 Đ2): bảng kiểm khoá tháng nêu số dư cuối tháng của từng bên, gồm bên đã xoá (kể cả hàng chỉ có khoản phân định)`, dauVetDuocPhep: [] },
  "GET /api/orders/:id/nhap-ke-toan": { lyDo: `${P21} — đơn cũ / sổ tiền (ruling 31): lịch sử dấu «đã nhập phần mềm kế toán» nêu người bấm`, dauVetDuocPhep: [] },
  "GET /api/orders/thung-rac": { lyDo: "ruling 31 (khuôn ruling 28): trang Thùng rác của đơn — dấu vết ai đã xoá đơn, chỉ Toàn quyền", dauVetDuocPhep: [], chiToanQuyen: true },
  "GET /api/ve/lo/:id/ve-trong-lo": { lyDo: `${P21} — vé (ruling 31: vé là chứng từ tiền gắn đơn): danh sách vé của lô nêu người huỷ vé`, dauVetDuocPhep: [] },
  "GET /api/ve/tim": { lyDo: `${P21} — vé (ruling 31): tìm vé theo số sê-ri nêu người huỷ vé`, dauVetDuocPhep: [] },
  "GET /api/ve/don/:orderId/tung-ve": { lyDo: `${P21} — vé (ruling 31; đặc tả 2026-12-08-xem-tung-ve-cua-don): từng vé của đơn cũ nêu người quét «đã dùng»`, dauVetDuocPhep: [] },
};

/**
 * Route Toàn quyền ĐƯỢC thấy mọi dấu (kể cả SĐT, email, giấy tờ) — cộng CHI_TIET_MO_THANG_HO_SO. Ghế khác vẫn quét đủ. Đường dẫn mở thẳng (`ganHoSo`) KHÁC: Toàn quyền được tên,
 * mã, khỏi phép (b), nhưng SĐT / email / giấy tờ vẫn bị kiểm (vòng sửa 1, soát Minor 2; ruling 7b «sổ giữ tên nhưng không lộ số»).
 */
export const TQ_DUOC_THAY_HO_SO = {
  "GET /api/dang-ky/thung-rac": "trang «Thùng rác» mục Phiếu đăng ký (ADR-0264 Đ2): chỉ Quản trị hệ thống (ô data.restore) — ghế khác 403 trước mọi câu đọc; thân chỉ mã phiếu, trạng thái, tên loại vai, mốc, tên NHÂN VIÊN đã xoá — không tên, liên hệ, giấy tờ của người đăng ký. Khung thử không gieo phiếu đã xoá nên Toàn quyền thấy danh sách rỗng",
  "GET /api/audit": "nhật ký: chỉ Toàn quyền đọc (ô audit.view), không bao giờ lọc hay xoá (ADR-0238 Đ1)",
  "GET /api/parties/phieu-xoa": "phiếu xoá dữ liệu cá nhân: Toàn quyền quyết và thực hiện phiếu của hồ sơ đã xoá (Trọng tâm soát 4) — người điều phối ghi rõ ngoại lệ này",
  "GET /api/parties/phieu-xoa/:pid": "chi tiết phiếu xoá dữ liệu cá nhân — như GET /api/parties/phieu-xoa",
  "GET /api/parties/thung-rac": "trang «Thùng rác» khối Hồ sơ (ADR-0238 Đ6, Task 3): Toàn quyền xem đủ bản ghi đã xoá — ghế khác 403 (TRANG_THUNG_RAC_HO_SO)",
  "GET /api/staff/thung-rac": "trang «Thùng rác» khối Tài khoản (ADR-0238 Đ6, Task 3): Toàn quyền xem đủ bản ghi đã xoá — ghế khác 403 (TRANG_THUNG_RAC_HO_SO)",
};

/**
 * TRANG THÙNG RÁC của hồ sơ / tài khoản (ADR-0238 Đ6; Task 3 — khuôn TRANG_TOAN_QUYEN của bài quét Phần 1): route CHỈ có nội dung SAU khi xoá, nên không bao giờ «nhạy» ở S1 và
 * cũng không «không đọc hồ sơ». Xếp nhóm riêng có ĐIỀU KIỆN (siết, không miễn): ở S2 ghế Toàn quyền PHẢI thấy dấu tên của bản ghi vừa xoá (tiêu chí 5 — trang hiện đúng bản ghi), mọi ghế
 * khác 403 ở cả S1 lẫn S2; route phải có tên ở TQ_DUOC_THAY_HO_SO. Bài riêng: src/thung-rac-ho-so.test.ts (tiêu chí 5).
 */
export const TRANG_THUNG_RAC_HO_SO = {
  "GET /api/parties/thung-rac": "khối Hồ sơ — hồ sơ không gắn tài khoản đã xoá (HS)",
  "GET /api/staff/thung-rac": "khối Tài khoản — tài khoản đã xoá cùng hồ sơ của nó (TK)",
};

/**
 * Trần số mục của hai danh sách tạm (lúc lưu vòng sửa 1 của Task 4). Chỉ được HẠ: lọc xong / gieo tới thì hạ trần theo TRONG CÙNG lần lưu — bài tĩnh đòi số mục BẰNG trần
 * và trần không vượt số lúc lưu.
 */
export const TRAN_CHUA_LOC_HO_SO = 0; // 18 lúc lưu vòng sửa 1 của Task 4; Task 5: −6 (parties, staff, accounts); Task 6: −1 (sổ của một bên → ngoại lệ sổ tiền, ruling 7b), −2 (pricing), −2 (Trả sau), −1 (nhóm hỗ trợ), −1 (ô chọn người lập), −4 (ruling 7d), −1 (hộp tin) ⇒ RỖNG
export const TRAN_CHUA_NHAY_HO_SO = 0; // RỖNG. Task 6 phần 2 vòng 2: −13 (ruling 31: 12 gieo tới, «phân định của tôi» «không đọc»), −1 (tin mới nhất gieo tới). Task 6 phần 2: −1 (danh sách hạn mức Trả sau gieo tới — Minor 8); −11 (orders, dispatch, billing, thongbao: 3 gieo tới, 3 «không đọc», 5 «không với tới»); −3 (ruling 28: lịch sử trợ lý gieo tới), −12 (đọc mã: 10 «không đọc hồ sơ», 2 «không với tới»), −3 (xe đã ngừng của nhà xe TC gieo tới; khung bận của xe «không đọc»), −3 (dải tài xế bận gieo tới; cứu hộ «không với tới»; chuyến của tôi «không đọc»), −6 (pricing: năm route gieo tới, xem trước Sửa mức «không đọc»). Task 6: −3 (N8: nhà xe, bảng giá thuê, giấy tờ sắp hết hạn gieo tới), −2 (cấp của tổ chức, nháp thành viên «không với tới»). 72 lúc lưu vòng sửa 1 của Task 4; Task 5: −2 (xem trước gộp gieo tới; tư cách của tôi xếp «không với tới»); vòng 2: −7 (5 gieo tới, màn tổ chức của người quản lý «không với tới», hàng chờ phiếu đăng ký «không đọc»); vòng 3: −1 (hàng chờ dọn ảnh gieo tới — ruling 21); vòng 4: −3 (tổ chức đã xoá mang dấu TC: lời mời của tôi, màn duyệt; tệp ảnh giấy tờ — ruling 20 sửa); vòng sửa 2 sau soát: −1 (tệp phiếu đăng ký «không với tới» — ruling 24)

/** Route PHẢI thấy dấu ở lượt nhạy S1 với ít nhất một ghế — không thì bài quét route đó rỗng nghĩa («gieo không đủ»). */
export const PHAI_NHAY_HO_SO = [
  "GET /api/audit", "GET /api/dispatch/assignees", "GET /api/dispatch/ban-hang",
  "GET /api/dispatch/ban-hang-moi", "GET /api/dispatch/han-muc-tu-choi", "GET /api/dispatch/handlers",
  "GET /api/feedback", "GET /api/feedback/:id", "GET /api/feedback/:id/messages",
  "GET /api/feedback/admin/teams", "GET /api/feedback/mine", "GET /api/feedback/queue",
  "GET /api/feedback/teams/:id/members", "GET /api/ledger/ben/:partyId", "GET /api/ledger/phan-dinh",
  "GET /api/orders", "GET /api/orders/:id", "GET /api/orders/:id/payments",
  "GET /api/orders/dashboard", "GET /api/orders/nguoi-lap", "GET /api/parties",
  "GET /api/parties/:id", "GET /api/parties/:id/documents", "GET /api/parties/:id/documents/:did/tep",
  "GET /api/parties/documents/thung-rac", // ADR-0247 (gói Hồ sơ): khối «Giấy tờ của hồ sơ» nêu tên HS ở S1 (gieo (r)); hồ sơ đã xoá thì giấy tờ của nó rời khối
  "GET /api/parties/lookup", "GET /api/parties/phieu-xoa", "GET /api/parties/phieu-xoa/:pid",
  "GET /api/pricing/cap-dai-ly", "GET /api/pricing/cap-hien-hanh", "GET /api/pricing/ho-so/:id/hoa-hong",
  "GET /api/pricing/nguoi-huong", "GET /api/sessions", "GET /api/staff",
  "GET /api/staff/:id/roles", "GET /api/staff/ho-so-khop", "GET /api/thong-bao",
  "GET /api/thong-bao/:id/nguoi-da-hieu", "GET /api/tra-sau/han-muc/:partyId", "GET /api/tra-sau/han-muc/:partyId/don",
  "GET /api/van-chuyen/chuyen/:id", "GET /api/van-chuyen/huong-dan-vien", "GET /api/van-chuyen/lich",
  "POST /api/parties/:id/merge/preview", // Task 5 Bước 5: gieo bằng đường dẫn mở thẳng hồ sơ phụ đã xoá (THAM_SO_HO_SO)
  // Task 5 vòng 2: cặp nghi trùng HS – TK; phiếu tự khai đang chờ của TK2 (hàng chờ + chi tiết); màn tổ chức của ORG_Q (mở thẳng); màn xác minh phiếu đăng ký khai số CCCD của HS (gợi ý khớp).
  "GET /api/parties/duplicates", "GET /api/parties/xac-minh", "GET /api/parties/xac-minh/:pid", "GET /api/parties/:id/to-chuc", "GET /api/dang-ky/phieu/:id",
  "GET /api/parties/anh-can-xoa", // vòng 3 (ruling 21): ảnh hết lý do giữ của HS — S2 giữ dòng, tên thay bằng chữ trung tính
  // Vòng 4: tổ chức đã xoá TC (lời mời mở tới ghế Đối tác; lời mời đã huỷ ở phiếu chờ duyệt); tệp ảnh CCCD của HS (ruling 20 sửa — 410 cả Toàn quyền).
  "GET /api/to-chuc/loi-moi-cua-toi", "GET /api/dang-ky/phieu/:id/xem-duyet", "GET /api/parties/:id/documents/:did/tep/:tid",
  // Task 6 (N8): TC mở vai Nhà xe (danh sách nhà xe, bảng giá thuê — ô chọn nhà xe), TK có GPLX sắp hết hạn (giấy tờ sắp hết hạn).
  "GET /api/van-chuyen/nha-xe", "GET /api/van-chuyen/bang-gia", "GET /api/van-chuyen/sap-het-han",
  // Task 6 phần 2 (ruling 28): TK đã hỏi trợ lý, đã sửa bộ não và lời dặn — ba màn lịch sử của Toàn quyền.
  "GET /api/tro-ly/lich-su", "GET /api/tro-ly/bo-nao/lich-su", "GET /api/tro-ly/loi-dan",
  // Task 6 phần 2: xe đã ngừng đứng tên nhà xe TC — danh sách xe, chi tiết xe (mở thẳng).
  "GET /api/van-chuyen/xe", "GET /api/van-chuyen/xe/:id",
  "GET /api/van-chuyen/ban-tai-xe", // Task 6 phần 2: khung bận TK tự báo
  // Task 6 phần 2 (pricing): điều khoản cung ứng, mức riêng đã hết hạn, chương trình đưa đón theo đối tác, người tạo / sửa cấp đại lý và loại đối tác.
  "GET /api/pricing/cung-ung", "GET /api/pricing/hoa-hong", "GET /api/pricing/chuong-trinh-phi-don", "GET /api/pricing/muc-ta", "GET /api/pricing/loai-doi-tac",
  // Task 6 phần 2: lần Từ chối của TK trên đơn cũ; lịch sử công tắc kênh thu do TK đổi; tin quan trọng do TK gửi.
  "GET /api/orders/:id/tu-choi-truoc", "GET /api/kenh-thu-doi-tac", "GET /api/thong-bao/tom-tat",
  "GET /api/tra-sau/han-muc", // Task 6 phần 2 (Minor 8): bên đặt TC của đơn Trả sau đã xoá, số dư 0
  // Task 6 phần 2 (ruling 31): dòng sổ tiền / lịch sử giữ tên người đã xoá (NGOAI_LE_CO_CHU_Y_HO_SO).
  "GET /api/ledger", "GET /api/ledger/adjustment-requests", "GET /api/ledger/coc", "GET /api/ledger/khoan-nop-cho", "GET /api/ledger/tu-ghi",
  "GET /api/van-chuyen/chi-phi", "GET /api/van-chuyen/chuyen/:id/chi-phi", "GET /api/van-chuyen/xe-cua-don/:orderId",
  "GET /api/orders/:id/nhap-ke-toan", "GET /api/orders/thung-rac", "GET /api/ve/lo/:id/ve-trong-lo", "GET /api/ve/tim",
  "GET /api/ve/don/:orderId/tung-ve", // đặc tả 2026-12-08: vé đơn cũ TK quét «đã dùng» (gieo (s))
  "GET /api/thong-bao/moi-nhat", // Task 6 phần 2 vòng 2: tin «chờ nhận» của đơn TK lập là tin chưa đọc mới nhất của Toàn quyền
  "GET /api/ledger/ky", // vòng sửa 1 (ruling 33(b)): số dư cuối tháng trước của HS trên bảng kiểm khoá tháng — gieo (u)
];

/**
 * Route ĐỌC dữ liệu hồ sơ / tài khoản mà bài quét CHƯA làm cho thấy dấu ở S1 (gieo chưa tới). CHỈ CO LẠI: route có tên mà đã thấy dấu ở S1 ⇒ đỏ «đã nhạy — chuyển sang
 * PHAI_NHAY_HO_SO». Mỗi dòng: cần gieo gì. Rỗng ở cuối Task 6.
 */
// Task 6 phần 2 vòng 2: RỖNG — ruling 31 (mười hai route giữ tên gieo tới; «phân định của tôi» «không đọc»), «Tin mới nhất» gieo tới (gieo (t): tin «chờ nhận» của Toàn quyền).
export const CHUA_NHAY_HO_SO = {};

/** Route ĐÃ ĐỌC mã và KHÔNG đọc tên / số liên lạc / giấy tờ của hồ sơ — ghi tay, CHỈ cho route máy không tự xếp được. Route có tên mà máy tự xếp được ⇒ đỏ «thừa». */
export const KHONG_DOC_HO_SO = {
  "GET /api/catalog/chinh-sach-gia": "ADR-0266: chính sách giá của MỘT nhóm — thiếu tham số ?nhom ⇒ 404 mọi ghế — chỉ đọc bảng giá của catalog, không đọc hồ sơ / tài khoản (cuaToi so mã người gọi, không trả mã người đặt)",
  "GET /api/account/passkeys": "khoá Face ID của chính người gọi (khung thử tắt Face ID ⇒ 503)",
  "GET /api/anh-ban-giao/anh/:anhId": "byte một ảnh bàn giao (tham số giả ⇒ 404 mọi ghế) — thân là ảnh, không tên / số liên lạc",
  "GET /api/bang-tin": "kênh WebSocket Bảng tin (khung thử không mở được — 426)",
  "GET /api/catalog/:code/anh": "ảnh đại diện của dịch vụ (kho ANH_DICH_VU)",
  "GET /api/dang-ky/hang-cho":
    "hàng chờ phiếu đăng ký (Task 5 vòng 2 đọc mã: xemHangCho) — mỗi dòng chỉ mã PHIẾU, trạng thái, tên loại vai, số bản khai, lúc gửi, loại + trạng thái thư báo; họ tên, SĐT (ADR-0292) là của BẢN KHAI đang chờ (chưa thành hồ sơ), không email, không số giấy tờ, không mã hồ sơ / tài khoản (câu đọc phiếu nhắc bảng có cột tên nên máy xếp «đọc»). Phiếu ĐÃ DUYỆT của tài khoản đã xoá vẫn bỏ ở mã — bài «Trọng tâm soát 1» của src/thung-rac-ho-so.test.ts",
  "GET /api/dang-ky/phieu": "phiếu đăng ký của chính người gửi (cookie đăng ký, ADR-0206) — trước khi có tài khoản; không cookie ⇒ 401",
  "GET /api/feedback/:id/tep/:tid": "byte tệp đính kèm của phiếu hỗ trợ (mã tệp giả ⇒ 404) — đọc nhãn người để kiểm quyền, thân là tệp",
  "GET /api/feedback/badge": "số phiếu hỗ trợ chưa đọc của người gọi — chỉ số đếm, không tên / số liên lạc (đọc nhãn để kiểm quyền)",
  "GET /api/ledger/coc/dem": "số đếm của Sổ cọc — chỉ số, không tên / số liên lạc",
  "GET /api/ledger/coc/doi-chieu":
    "đối chiếu cọc đơn huỷ (đọc mã: doiChieuCoc) — mỗi dòng chỉ mã đơn, ngày huỷ, số tiền, cờ; không tên, số liên lạc, mã hồ sơ. Máy xếp «đọc» vì view v_bil_coc_don mang chữ vai người thu 'STAFF' (ADR-0287, migration 0242), trùng chữ với bảng staff; view không đọc bảng đó",
  "GET /api/orders/:id/khoan-nop/:nopId/bien-lai": "byte ảnh biên lai khoản nộp (tham số giả ⇒ 404)",
  "GET /api/orders/:id/payments/:receiptId/bien-lai": "byte ảnh biên lai (khoản thu tiền mặt không có ảnh ⇒ 404)",
  // Task 6 (điểm nhỏ M4 của soát Task 4): lý do viết lại cho thật — hai route NHẬN mã hồ sơ (đọc vai / cấp của nó) nhưng thân chỉ có cấp / mức, không tên, liên hệ, giấy tờ, mã người khác.
  "GET /api/pricing/cap-mac-dinh/se-ap": "xem thử cấp mặc định sẽ áp (tham số `hoSo` = mã hồ sơ — route đọc vai đang mở của hồ sơ đó) — thân chỉ mã / tên CẤP, không tên, liên hệ, giấy tờ của hồ sơ; bài gọi không tham số (400)",
  "GET /api/pricing/phi-don/thu-tra": "thử tra mức phí đưa đón theo vùng — tính trên bảng phí, không đọc hồ sơ",
  // Task 6 phần 2: ruleById đọc nhãn đối tượng nhưng thân không dùng; xem trước Sửa dòng đã huỷ / hết hạn là 400 câu cố định (gieo mức hết hạn của HS: 400 ở S1).
  "GET /api/pricing/hoa-hong/:id/sua": "xem trước Sửa một dòng mức (xemTruoc): thân chỉ cách sửa + ngày sớm nhất, hoặc 400 câu cố định (đã huỷ / hết hạn / hết ngày) — không tên, mã đối tượng của dòng",
  "GET /api/pricing/thu-tra": "thử tra mức hoa hồng (tham số `doiTac` = mã hồ sơ — route đọc vai / cấp riêng của hồ sơ đó để chọn mức) — thân chỉ người hưởng dạng loại + tên VAI và dòng mức, không tên, liên hệ, giấy tờ của hồ sơ; bài gọi không tham số (400)",
  "GET /api/sessions/policy/preview": "xem trước chính sách phiên đăng nhập (thiếu tham số ⇒ 400) — không đọc hồ sơ",
  "GET /api/staff/quyen-xoa-theo-vai/xem-truoc":
    "xem trước công tắc «Quyền xoá» theo vai (ADR-0240 L3, chỉ Toàn quyền; thiếu tham số ⇒ 400) — chỉ trả số đếm, không tên / số liên lạc. Đếm bỏ tài khoản đã xoá: câu chọn chung ở Task 3 Bước 0, số «kiểu cũ» ở Task 6 Bước 2",
  "GET /api/ve-khach/:token/anh/:slot": "byte ảnh vé trên trang khách (token giả ⇒ 404)",
  "GET /api/ve/anh/:allocationId": "byte ảnh vé của một phân bổ (mã giả ⇒ 404)",
  "GET /api/ve/lo-da-huy/:veId/anh": "byte ảnh một vé thuộc lô đã huỷ (mã giả ⇒ 404)",
  "GET /api/ve/lo/:id/xem-truoc-huy": "chỉ đếm vé của lô (mã giả ⇒ 404) — không tên / số liên lạc",
  // Task 6 phần 2 (đọc mã từng route): câu đọc hồ sơ chỉ để xét quyền / bên đặt của NGƯỜI GỌI; thân không tên, liên hệ, giấy tờ, mã hồ sơ / tài khoản của ai.
  "GET /api/ledger/unpaid-summary": "ô «Còn thiếu tiền» của Trang chủ: thân chỉ có số đơn, tổng số tiền và ngày đi sớm nhất ({ count, total, earliestDate }) — từ ADR-0280 Đ1 mục 7 đơn của đối tác góp theo số đối tác còn nợ Tour Đảo, nên câu đọc có nhắc hồ sơ (công ty chủ, bên đặt, hồ sơ người lập của dấu kênh thu) chỉ để TÍNH số; không tên, số liên lạc, mã hồ sơ nào ra thân. Đơn đã xoá bị bỏ như trước (bài src/thung-rac-so-tien.test.ts)",
  "POST /api/orders/can-thu": "số cần thu của khách theo mã đơn (ADR-0284 Đ6): trạng thái và ba con số — không tên, liên hệ, mã hồ sơ / tài khoản của ai; mã đơn đã xoá bị bỏ",
  "GET /api/orders/:id/tien-khach": "số của khách ở trang đơn (ADR-0284 Đ7): số tiền và cờ — không tên khách, tên đối tác, mã hồ sơ của ai; câu đọc hồ sơ là của chi tiết đơn, chỉ để xét quyền xem",
  "POST /api/ledger/balances": "số tiền theo mã đơn (balances: phải thu, đã thu, còn lại…; noDoiTac: số nợ + nhãn cố định) — câu đọc hồ sơ (người quản lý có hiệu lực, bên đặt, người lập) chỉ để lọc đơn xem được; mã đơn đã xoá bị bỏ (Task 5)",
  "GET /api/orders/:id/han-muc-tu-choi": "thân chỉ số lượt Từ chối CÒN LẠI của người gọi ({ conLai }) — đọc người phụ trách đơn để kiểm quyền (chỉ chính người đang phụ trách)",
  "GET /api/orders/chua-co-ban-hang": "thẻ «đơn chưa có Bán hàng phụ trách»: mã đơn, mã hiển thị, ngày, tên dịch vụ, cờ «của tôi» — không tên người lập / người phụ trách (view v_dsp_sales_owner chỉ để biết đơn đã có Bán hàng chưa)",
  "GET /api/anh-ban-giao/don/:orderId/tom-tat": "tóm tắt ảnh bàn giao: số ảnh + cờ «tải được» — không tên người tải (đọc người phụ trách đơn để kiểm quyền)",
  "GET /api/thong-bao/da-gui": "tin đã gửi (chỉ Toàn quyền): tiêu đề, nhóm nhận (mã vai), lúc gửi / thu hồi, số người nhận và số đã hiểu — không tên người gửi / người nhận; số người nhận chỉ tính tài khoản đang hoạt động (tài khoản đã xoá staff.active = 0)",
  "GET /api/tra-sau/con-duoc-dung": "hạn mức Trả sau còn dùng của bên đặt: chỉ cờ và số (coHanMuc, conDuocDung, coDonQuaHan, giờ trả) — đọc tư cách thay mặt của người gọi để chọn bên đặt; không tên, liên hệ, mã người khác",
  // ADR-0243 Đ1 (khuôn GET /api/tra-sau/con-duoc-dung): tính thử hoa hồng của đơn chưa gửi.
  "POST /api/orders/tinh-thu-ho": "số điền sẵn của ô «nhờ thu hộ» (ADR-0284 Đ4): chỉ một cờ và một con số — không tên, liên hệ, mã hồ sơ / tài khoản của ai",
  "POST /api/orders/tinh-thu": "tính thử hoa hồng (TinhThuHoaHongResponse): chỉ tên dịch vụ và số tiền (thành tiền, hoa hồng, giá đại lý, phí đưa đón, trả Công ty) — câu đọc hồ sơ chỉ để chọn tư cách thay mặt của người gọi (tuCachCuaToi), người hưởng của bên đặt và người quản lý có hiệu lực; không tên, liên hệ, giấy tờ, mã hồ sơ / tài khoản của ai",
  "GET /api/ve/don/:orderId": "khối vé của đơn: dịch vụ, số vé cần / giữ / đã dùng (chỉ con số — ADR-0175 §2.7), đường dẫn khách (mã, hạn, lượt mở — không token), mã phân bổ, cờ — không tên người giao / quét",
  "GET /ve/:token": "trang vé CÔNG KHAI của khách (token giả ⇒ 404): chỉ ô ảnh vé theo thứ tự, nhóm khách, ngày hiệu lực — không tên, liên hệ người nào (kể cả người liên hệ của đơn)",
  "GET /api/feedback/teams": "danh sách nhóm hỗ trợ (mã, tên, mô tả nhóm) + tư cách nhóm của CHÍNH người gọi (mã nhóm, vai) — không tên thành viên",
  "GET /api/ledger/phan-dinh-cua-toi": "khoản phân định của CHÍNH người gọi là bên chịu (KhoanTrachNhiemDto): mã đơn, số, trường hợp, lý do, lúc, hạn và nội dung phản hồi — không tên người đề nghị / người quyết / người ghi (câu đọc nhãn để xét quyền và đơn đã xoá)",
  "GET /api/orders/:id/passengers": "danh sách hành khách của đơn (passengerList): họ tên, năm sinh khách do người lập đơn nhập (chữ của đơn, không phải hồ sơ), số khách — không tên người nhập / người lập; đọc người phụ trách, người quản lý bên đặt để kiểm quyền",
  "GET /api/orders/pool": "hàng chờ nhận (PoolOrderDto): mã đơn, ngày đi, dịch vụ, cờ «được trả lại» (chỉ cờ — không tên, không lý do) — đọc người phụ trách để lọc đơn chưa có người",
  "GET /api/dispatch/mine": "việc của CHÍNH người gọi (MyAssignmentDto): mã đơn, khách (chữ của đơn), trạng thái, tiền, dịch vụ — không tên người lập / người phụ trách / Bán hàng",
  "GET /api/van-chuyen/xe/:id/ban": "khung bận của MỘT xe (giờ, lý do, cờ đã rút / đã qua, phiên bản — khungBanXeDto) — không tên chủ xe / người ghi; findVehicle chỉ để biết xe có thật",
  "GET /api/catalog/for-order": "danh mục dịch vụ cho form lập đơn (mã, tên, giá, nhóm, giá mùa vụ) — câu đọc hồ sơ chỉ tìm bên đặt đang thay mặt của người gọi để áp luật bán (ADR-0146 Đ4); không tên, liên hệ người nào",
};

/** Route đọc hồ sơ mà hồ sơ / tài khoản đã xoá KHÔNG BAO GIỜ tới được theo cấu trúc (điều kiện của lệnh Xoá, trigger 0198) — kèm lý do. Thấy dấu ở S1 ⇒ đỏ. */
const TU_THAN = "chỉ đọc hồ sơ / tài khoản của CHÍNH người gọi — tài khoản đã xoá không đăng nhập được (staff.active = 0, phiên đóng cùng lô Xoá; câu nền getActiveStaff)";
const CONG_TY_CHU = "chỉ đọc hồ sơ công ty chủ (tên, liên hệ) — công ty chủ không xoá được (kế hoạch «Không xoá được»)";
/**
 * Ruling 24 (sửa, vòng sửa 2 sau soát Task 5): route tệp đính kèm phiếu đăng ký theo CẤU TRÚC không bao giờ trả tệp của bản ghi đã xoá. Mỗi vế có bài canh nêu tên.
 */
const TEP_PHIEU_DANG_KY =
  "ruling 24: tệp chỉ phục vụ khi phiếu CHỜ XÁC MINH — cùng luật hiển thị với phiếu cha (ruling 23, hàm banKhaiMoNoiDung; bài «(ruling 23)» của src/modules/dang-ky/xac-minh-route.test.ts), lúc đó chưa có tài khoản / hồ sơ sinh ra (staff_id, party_id chỉ có sau khi duyệt, đồ thị một chiều — bài quét mã «ruling 24 (bài ghim TEP_PHIEU_DANG_KY)» của src/thung-rac-ho-so.test.ts: chỉ câu duyệt gán hai cột đó), và phiếu chờ trỏ hồ sơ (bốn cột) chặn lệnh Xoá hồ sơ đó (điều kiện Task 2); lô duyệt CHUYỂN tệp sang hồ sơ (transferred_at) và từ đó route trả 403 «đã xử lý» cho mọi ghế, trước lẫn sau khi xoá tài khoản (bài «vòng sửa 2 (ruling 24 a)» của src/thung-rac-ho-so.test.ts); ảnh giấy tờ ấy nằm ở GET /api/parties/:id/documents/:did/tep/:tid — 410 mọi ghế (ruling 20). Phiếu chỉ KHỚP / khai trùng số với hồ sơ đã xoá thì tệp là ảnh của chính người đăng ký còn sống (vòng sửa 1 gieo thử: dấu đó ở S2 là dương tính giả của cách gieo)";
export const KHONG_VOI_TOI_HO_SO = {
  "GET /api/ledger/doi-tac-no":
    "thẻ «Đối tác nợ» của Sổ công nợ (24/12/2026; đặc tả 2026-12-24-man-tong-no-doi-tac): chỉ nêu tên BÊN ĐẶT của đơn CHƯA XOÁ (đã xác nhận, chưa «Hoàn thành» — câu `doi_tac_no_orders` lọc `is_trashed = 0`); hồ sơ còn là bên đặt của một đơn chưa xoá thì lệnh Xoá bị chặn (DEM_DON_GAN_HO_SO — ADR-0164 Đ2, ruling 12) và đơn đã xoá không khôi phục được khi còn trỏ hồ sơ ở Thùng rác (ruling 10c), nên hồ sơ đã xoá không bao giờ có hàng ở thẻ này",
  "GET /api/dang-ky/thung-rac": "trang «Thùng rác» mục Phiếu đăng ký (ADR-0264 Đ2): chỉ Quản trị hệ thống (ô data.restore) — ghế khác 403 trước mọi câu đọc; thân chỉ mã phiếu, trạng thái, tên loại vai, mốc, tên NHÂN VIÊN đã xoá — không tên, liên hệ, giấy tờ của người đăng ký. Khung thử không gieo phiếu đã xoá nên Toàn quyền thấy danh sách rỗng",
  "GET /api/account/mfa": TU_THAN,
  "GET /api/account/sessions": TU_THAN,
  "GET /api/auth/config": CONG_TY_CHU,
  "GET /api/auth/me": TU_THAN,
  "GET /api/company": CONG_TY_CHU,
  "GET /api/dang-ky/phieu/:id/tep/:tid": TEP_PHIEU_DANG_KY,
  "GET /api/parties/:id/tai-khoan-nhan-tien": `tài khoản nhận tiền chỉ của hồ sơ công ty chủ (trigger bank_account_not_owner, migration 0087) — công ty chủ không xoá được; hai bên đã xoá trả 403 / 409`,
  "GET /api/parties/cua-toi": TU_THAN,
  "GET /api/parties/documents/mine": TU_THAN,
  "GET /api/to-chuc/cua-toi":
    "tư cách của CHÍNH người gọi (Task 5 Bước 5 đọc mã: tuCachCuaToi — hồ sơ của người gọi + tổ chức người gọi đang có liên kết MỞ «Người quản lý / Thành viên của»): tài khoản đã xoá không đăng nhập được; tổ chức còn liên kết mở với hồ sơ còn sống không xoá được (ruling 6)",
  "GET /api/to-chuc/:id":
    "màn tổ chức của NGƯỜI QUẢN LÝ có hiệu lực (Task 5 vòng 2 đọc mã: dtoToChuc chỉ nêu tên ở liên kết MỞ và yêu cầu đổi người quản lý ĐANG MỞ; thư báo chỉ trạng thái, lời mời không tên): tổ chức đã xoá không còn người quản lý (quan hệ mở chặn Xoá — ruling 6) nên không ai mở được; ở tổ chức còn sống, người đã xoá không có liên kết mở (ruling 6) và không ở yêu cầu đang mở (ruling 16 chặn Xoá, TC_YEU_CAU_MO còn lọc)",
  "GET /api/tro-ly/khung": TU_THAN,
  // Task 6 (lời giao «Xong khi» nêu tên hai route này): cùng một cổng — người gọi là người quản lý CÓ HIỆU LỰC của tổ chức tham số (laQuanLyCuaBen).
  "GET /api/pricing/cap-cua-to-chuc/:id":
    "cấp đại lý của MỘT tổ chức cho người quản lý có hiệu lực của chính tổ chức đó (laQuanLyCuaBen) — thân chỉ cấp của tổ chức tham số. Tổ chức đã xoá không còn người quản lý (quan hệ MANAGER_OF mở với hồ sơ còn sống chặn lệnh Xoá ở cả hai đầu — ruling 6) ⇒ mọi ghế 403; tổ chức còn sống thì thân không mang hồ sơ nào khác, và từ b52fca7d8 câu cấp (open_beneficiary_roles_all) bỏ hồ sơ ở Thùng rác",
  "GET /api/to-chuc/:id/nhap-thanh-vien":
    "nháp của thành viên tổ chức (module orders; Task 5 vòng 4 đọc mã) — thân chỉ mã đơn, tên NGƯỜI LẬP (thành viên), ngày đi, hai cờ; cổng là người quản lý CÓ HIỆU LỰC của tổ chức tham số: tổ chức đã xoá không còn người quản lý (ruling 6) ⇒ mọi ghế 403. Thành viên đã xoá: nháp CÒN SỐNG của người lập chặn lệnh Xoá tài khoản (điều kiện don_dang_lam — DEM_DON_DANG_LAM đếm nháp), nháp ĐÃ XOÁ bị câu member_drafts_of_org bỏ (WHERE … AND DIEU_KIEN_DON_CON_SONG(o), chang-hanh-khach-repo.ts) ⇒ không dòng nào mang tên người đã xoá",
  "GET /api/van-chuyen/chuyen/:id/xe-nhan": `chuyến :id phải ĐANG CHẠY (khác ⇒ 409); xe nhận là chuyến đang chạy — tài xế, người đi kèm đã xoá không có chuyến PLANNED / RUNNING (việc dở chặn xoá — kế hoạch «Quyết định»)`,
  "GET /api/van-chuyen/cuoc-cua-toi/:id": `chỉ phục vụ chuyến NGƯỜI GỌI đang lái (src/CLAUDE.md) — chuyến TK lái trả 404 mọi ghế; tài khoản đã xoá không đăng nhập được`,
  "GET /api/van-chuyen/cuoc-cua-toi/:id/xe-nhan": `như GET /api/van-chuyen/cuoc-cua-toi/:id, cộng điều kiện chuyến đang chạy của GET /api/van-chuyen/chuyen/:id/xe-nhan`,
  // Task 6 phần 2 (đọc mã từng route).
  "GET /api/orders/:id/qr-thanh-toan": `${CONG_TY_CHU}: thân QR chỉ mã đơn, số tiền, tên công ty chủ và tài khoản nhận tiền của công ty chủ (taiKhoanNhanTienHienHanh); đơn đã xoá ⇒ 410 (Task 5). Đọc người phụ trách / người quản lý bên đặt chỉ để kiểm quyền`,
  "GET /api/van-chuyen/chuyen/:id/cuu-ho": "cứu hộ chuyến gián đoạn (cuuHoTu): chuyến hỏng (mã, ngày, số khách), chặng chờ xếp (nơi đón, giờ hẹn — chữ của đơn), xe nhận = chuyến PLANNED / RUNNING có tài xế công ty CÒN ở bảng tài xế (tên lấy từ bảng — bảng bỏ người đã xoá); người lái chuyến chưa xong không xoá được (DEM_CHUYEN_CHUA_XONG_CUA_TAP)",
  "GET /api/orders/:id/receipt": `biên nhận: ${CONG_TY_CHU}; khách (chữ của đơn), dịch vụ, tiền, phần chia theo NGƯỜI BÁN — người bán là bên của đơn (ord_service_terms, COT_BEN_DON) nên chặn lệnh Xoá khi đơn chưa xoá (ruling 12); đơn đã xoá ⇒ 410 (Task 5); không tên người lập / người thu`,
  "GET /api/orders/:id/thuong-mai": "phần thương mại của đơn (dungThuongMai): tên NGƯỜI HƯỞNG và NGƯỜI BÁN — cả hai là bên của đơn (ord_service_terms: beneficiary_party_id, seller_party_id — COT_BEN_DON) nên chặn lệnh Xoá khi đơn chưa xoá (ruling 12); đơn đã xoá ⇒ 410 (xetDonDaXoa); dòng dịch vụ chỉ tên dịch vụ, tiền",
  "GET /api/orders/cho-chup-bu": "đơn chờ chụp bù: mã đơn, ngày xác nhận, tên BÊN ĐẶT, lý do — chỉ đơn ĐÃ XÁC NHẬN chưa giao còn sống (DK_CHO_CHUP_BU: DIEU_KIEN_DON_CON_SONG) nên bên đặt là bên của đơn chưa xoá — chặn lệnh Xoá (ruling 12); người lập / phụ trách đơn chưa giao là việc dở",
  "GET /api/orders/:id/cong-no-dai-ly": `phiếu công nợ của đơn đại lý ĐÃ XÁC NHẬN: tên dịch vụ, giá đại lý, hạn trả, tài khoản nhận tiền của công ty chủ (${CONG_TY_CHU}), khoản nộp chỉ số / ngày / trạng thái / cờ «của tôi» — không tên người ghi / người quyết; bên đặt là bên của đơn chưa xoá (chặn lệnh Xoá — ruling 12); đơn đã xoá ⇒ 410`,
  "GET /api/cong-no/cua-toi":
    "mục «Công nợ với Tour Đảo» của đối tác (26/12/2026; đặc tả 2026-12-24-doi-tac-xem-tong-phai-tra): chỉ nêu tên TỔ CHỨC người gọi đang gắn (toChucToiQuanLy, tuCachCuaToi — cùng nguồn với GET /api/tra-sau/cua-toi và ô «Tư cách»), không tên, không mã hồ sơ nào khác; đơn đọc từ câu `doi_tac_no_orders` như thẻ «Đối tác nợ» ở trên",
  "GET /api/tra-sau/cua-toi": "Trả sau của CHÍNH người gọi và các tổ chức người gọi đang quản lý (toChucToiQuanLy — người quản lý có hiệu lực ⇒ tổ chức không xoá được, ruling 6): hạn mức, số nợ, đơn (mã, hạn, số nợ — đơn đã xoá bị bỏ: boDongDonDaXoa); tài khoản đã xoá không đăng nhập được",
  "GET /api/van-chuyen/ban-xe": "lịch xe bận theo tuần: chỉ xe CHƯA NGỪNG (xeDieuPhoi: status <> 'retired') kèm tên chủ xe — xe chưa ngừng đứng tên hồ sơ nào thì hồ sơ đó không xoá được («còn đứng tên xe đang dùng», DEM_XE_DANG_DUNG_CUA_TAP, cả tập hồ sơ); khung bận (lý do, giờ) và chuyến (mã, giờ) không mang tên người",
};

/**
 * CHI TIẾT BẢN GHI MỞ THẲNG: route của màn chi tiết hồ sơ / tài khoản (web/parties.ts, web/staff.ts gọi theo mã bản ghi) — Toàn quyền mở thẳng bản ghi đã xoá thấy đủ (kể cả
 * SĐT, email, giấy tờ). Mỗi route phải có dòng `ganHoSo` ở THAM_SO_HO_SO (bài tĩnh).
 */
export const CHI_TIET_MO_THANG_HO_SO = {
  "GET /api/parties/:id": "chi tiết hồ sơ (liên hệ, vai, quan hệ)",
  "GET /api/parties/:id/documents": "giấy tờ của hồ sơ (số giấy tờ)",
  "GET /api/parties/:id/documents/:did/tep": "danh sách tệp của một giấy tờ",
  "GET /api/staff/:id/roles": "vai và chỉnh riêng của một tài khoản (màn Quản lý tài khoản)",
};

// ---- Route: quyền khai (đọc tĩnh), tham số, truy vấn ----------------------------------------------------------------------------------------------------

/** Ô `access` của mọi route khai bằng `route("METHOD", "path", "access"` trong src/modules (cả tệp phụ). Bài tĩnh: phủ đủ ROUTE_QUET. */
export const QUYEN_ROUTE = (() => {
  const m = new Map();
  const di = (thuMuc) => {
    for (const t of readdirSync(thuMuc, { withFileTypes: true })) {
      const p = join(thuMuc, t.name);
      if (t.isDirectory()) di(p);
      else if (t.name.endsWith(".ts") && !t.name.endsWith(".test.ts")) {
        for (const x of readFileSync(p, "utf8").matchAll(/route\(\s*"(GET|POST|PUT|PATCH|DELETE)",\s*"([^"]+)",\s*"([a-z]+)"/g)) m.set(`${x[1]} ${x[2]}`, x[3]);
      }
    }
  };
  di(join(ROOT, "src", "modules"));
  return m;
})();
const CONG_KHAI = new Set(ROUTE_QUET.filter((k) => QUYEN_ROUTE.get(k) === "public"));

/**
 * Tham số trỏ hồ sơ / tài khoản đã xoá (hoặc bản ghi gieo riêng cho chúng). Mỗi dòng: (f) => [{ bien, duong, ganHoSo? }]; f.tk vắng (lượt S0) ⇒ [] (bản ghi chưa có).
 * `ganHoSo`: đường dẫn MỞ THẲNG hồ sơ / tài khoản đã xoá ⇒ phép (b). Route có tham số không ở đây dùng THAM_SO của Phần 1.
 */
const haiBen = (f, duong) => (f.tk ? [
  { bien: "hs", duong: duong(HS.id), ganHoSo: true }, { bien: "tk", duong: duong(TK.party), ganHoSo: true }, { bien: "hsPhu", duong: duong(HP.id), ganHoSo: true },
] : []);
export const THAM_SO_HO_SO = {
  "GET /api/parties/:id": (f) => haiBen(f, (p) => `/api/parties/${p}`),
  "GET /api/parties/:id/documents": (f) => haiBen(f, (p) => `/api/parties/${p}/documents`),
  "GET /api/parties/:id/documents/:did/tep": (f) => (f.tk ? [{ bien: "hs", duong: `/api/parties/${HS.id}/documents/${f.giayToHs}/tep`, ganHoSo: true }] : []),
  "GET /api/parties/:id/tai-khoan-nhan-tien": (f) => haiBen(f, (p) => `/api/parties/${p}/tai-khoan-nhan-tien`),
  // + tổ chức đã xoá ORG_Q (Task 5 vòng 2): mở thẳng ⇒ ghế văn phòng thấy ở S1 thì 410 ở S2.
  "GET /api/parties/:id/to-chuc": (f) => (f.tk ? [...haiBen(f, (p) => `/api/parties/${p}/to-chuc`), { bien: "org", duong: `/api/parties/${ORG_Q}/to-chuc`, ganHoSo: true }] : []),
  "GET /api/staff/:id/roles": (f) => (f.tk ? [{ bien: "tk", duong: `/api/staff/${TK.id}/roles`, ganHoSo: true }] : []),
  "GET /api/pricing/ho-so/:id/hoa-hong": (f) => haiBen(f, (p) => `/api/pricing/ho-so/${p}/hoa-hong`),
  // Sổ của MỘT bên, tham số là hồ sơ đã xoá: ruling 7b — sổ tiền, ngoại lệ giữ tên (NGOAI_LE_CO_CHU_Y_HO_SO); `ganHoSo` giữ để Toàn quyền vẫn bị kiểm số (không ở chi tiết mở thẳng).
  "GET /api/ledger/ben/:partyId": (f) => haiBen(f, (p) => `/api/ledger/ben/${p}`),
  "GET /api/tra-sau/han-muc/:partyId": (f) => haiBen(f, (p) => `/api/tra-sau/han-muc/${p}`),
  "GET /api/tra-sau/han-muc/:partyId/don": (f) => haiBen(f, (p) => `/api/tra-sau/han-muc/${p}/don`),
  "GET /api/parties/phieu-xoa/:pid": (f) => (f.tk ? [{ bien: "", duong: `/api/parties/phieu-xoa/${f.phieuXoa}` }] : []),
  // Task 5 Bước 5: xem trước gộp với hồ sơ phụ là hồ sơ đã xoá (thân của Phần 1: hồ sơ chính = một tổ chức ⇒ luôn có lý do chặn, bảng vẫn kê tên / liên hệ của hồ sơ phụ) ⇒ 410.
  "POST /api/parties/:id/merge/preview": (f) => haiBen(f, (p) => `/api/parties/${p}/merge/preview`),
  // Task 5 vòng 2: chi tiết phiếu tự khai ĐANG CHỜ của TK2 — mở thẳng một bản ghi của hồ sơ đã xoá ⇒ 410 (Toàn quyền mở thẳng được).
  "GET /api/parties/xac-minh/:pid": (f) => (f.tk ? [{ bien: "tk2", duong: `/api/parties/xac-minh/${f.phieuTuKhai}`, ganHoSo: true }] : []),
  // Task 5 vòng 2: phiếu đăng ký CÒN SỐNG của người lạ khai số CCCD của HS — không mở thẳng hồ sơ đã xoá; S2 chỉ xét dấu (gợi ý hồ sơ khớp phải bỏ HS). Lối CCCD vốn sạch (nhãn hồ sơ):
  // quét chứng route tới được và không lộ HS; hai lỗ đã vá của màn này (gợi ý tổ chức, tên tổ chức ở dòng lời mời) chỉ có bài chạy thật ở src/thung-rac-ho-so.test.ts.
  // Vòng sửa 2 (ruling 24 a): + phiếu ĐÃ DUYỆT mà tài khoản sinh ra là TK — mở thẳng (phép (b)): ghế thấy màn tóm tắt ở S1 ⇒ 410 ở S2, Toàn quyền mở thẳng, ghế khác giữ mã S1.
  "GET /api/dang-ky/phieu/:id": (f) => (f.tk ? [{ bien: "cccdHs", duong: `/api/dang-ky/phieu/${f.phieuDk}` }, { bien: "tkDaDuyet", duong: `/api/dang-ky/phieu/${f.phieuTkDuyet}`, ganHoSo: true }] : []),
  // Vòng 4: phiếu CHỜ DUYỆT còn sống dùng lời mời đã huỷ của TC — không mở thẳng bản ghi đã xoá; S2 chỉ xét dấu (dòng lời mời phải bỏ tên TC).
  "GET /api/dang-ky/phieu/:id/xem-duyet": (f) => (f.tk ? [{ bien: "loiMoiTc", duong: `/api/dang-ky/phieu/${f.phieuDuyet}/xem-duyet` }] : []),
  // Vòng 4 (ruling 20 sửa): tải tệp ảnh CCCD của HS — mở thẳng bản ghi đã xoá; Toàn quyền tải được ở S1 ⇒ 410 ở S2 (không ở CHI_TIET_MO_THANG_HO_SO).
  "GET /api/parties/:id/documents/:did/tep/:tid": (f) => (f.tk ? [{ bien: "hs", duong: `/api/parties/${HS.id}/documents/${f.giayToHs}/tep/${TEP_HS}`, ganHoSo: true }] : []),
  // Task 6 phần 2: chi tiết xe đã ngừng của nhà xe TC — mở thẳng bản ghi gắn hồ sơ đã xoá (chủ xe): ghế thấy ở S1 (Quản trị) ⇒ 410; Toàn quyền mở thẳng (8a).
  "GET /api/van-chuyen/xe/:id": (f) => (f.tk ? [{ bien: "tc", duong: `/api/van-chuyen/xe/${XE_TC}`, ganHoSo: true }] : []),
  // Task 6 phần 2 (ruling 31): xe của đơn Y (đơn sống của Phần 1) — chặng của Y đi trên chuyến đã chạy mà TK lái (gieo đổi tài xế); có cả lượt S0.
  "GET /api/van-chuyen/xe-cua-don/:orderId": (f) => [{ bien: "y", duong: `/api/van-chuyen/xe-cua-don/${f.nen.y.id}` }],
  // Ruling 31: lô vé có vé TK huỷ (sinh lúc gieo — không lượt S0).
  "GET /api/ve/lo/:id/ve-trong-lo": (f) => (f.tk ? [{ bien: "loTk", duong: `/api/ve/lo/${f.loVeTk}/ve-trong-lo` }] : []),
  // Vòng sửa 1 (soát Important 1): chuyến THUÊ của nhà xe TC — dòng chi phí do lệnh thật ghi (gieo (l)); sinh lúc gieo, không lượt S0. Thay chuyến gián đoạn của công ty của Phần 1 (không
  // nhà xe nào chịu chi phí ⇒ route không bao giờ nêu nhà xe đã xoá).
  "GET /api/van-chuyen/chuyen/:id/chi-phi": (f) => (f.tk ? [{ bien: "tc", duong: `/api/van-chuyen/chuyen/${f.chuyenTc}/chi-phi` }] : []),
};
/** Truy vấn thêm theo dấu của hồ sơ / tài khoản (route tìm kiếm). Mỗi dòng: { nhãn: () => chuỗi truy vấn }. */
export const TRUY_VAN_HO_SO = {
  "GET /api/parties": { qSdt: () => `q=${HS.sdt}`, qGiayTo: () => `q=${HS.giayTo}` }, // `q=<dấu tên TK>` nay là biến thể chung `qTk` của mọi route không tham số (loiGoi)
  "GET /api/parties/lookup": { sdtHs: () => `phone=${HS.sdt}`, sdtTk: () => `phone=${TK.sdt}` },
  // Task 5 vòng 2: thêm tên ĐẦY ĐỦ của HS — khớp tên so họ tên chuẩn hoá (personsForMatch), dấu tên đơn lẻ không bao giờ khớp.
  "GET /api/staff/ho-so-khop": { sdtHs: () => `phone=${HS.sdt}`, tenHs: () => `ten=${HS.dau}`, sdtTk: () => `phone=${TK.sdt}`, tenHsDu: () => `ten=${encodeURIComponent(HS.ten)}` },
  "GET /api/ve/tim": { seriTk: () => `soSeri=${SERI_VE_TK}` }, // Task 6 phần 2 (ruling 31): vé TK huỷ
};

/** Dữ kiện theo hình của Phần 1 (THAM_SO / THAN_GUI / TRUY_VAN của khung Phần 1 đọc f.x1, f.xoa, f.chuyenX, f.phieu…): đơn = đơn cũ của TK, chuyến = chuyến TK lái. */
const fPhan1 = (f) => ({
  ...f.nen, x1: f.donCu, xoa: f.donCu ? [f.donCu] : [], chuyenX: f.nen.chuyenGianDoan, phieu: f.phieuTk ?? f.nen.phieu,
});
const GIA = "0d238400-0000-4000-8000-0000000000ff";
/** Dữ kiện giả chỉ để hỏi một dòng THAM_SO của Phần 1 có cần bản ghi gieo sau S0 không. */
const F_GIA = { x1: { id: GIA, khoanThu: GIA }, chuyenX: GIA, chuyenGianDoan: GIA, xe: GIA, phieu: GIA, tin: GIA, y: { id: GIA }, xoa: [{ id: GIA, khoanThu: GIA }] };

/** Các lời gọi của một route: { bien, method, duong, than, ganHoSo }. */
function loiGoi(k, f) {
  const [method, path] = k.split(" ");
  const fp = fPhan1(f);
  const than = THAN_GUI[k]?.(fp);
  if (path.includes(":")) {
    if (THAM_SO_HO_SO[k]) return THAM_SO_HO_SO[k](f).map((t) => ({ method, than, ganHoSo: false, ...t }));
    const mau = THAM_SO[k](F_GIA, F_GIA.x1);
    if (!f.tk && (mau.ganDon || mau.sinhSau)) return [];
    return [{ bien: "", method, duong: THAM_SO[k](fp, f.donCu ?? F_GIA.x1).duong, than, ganHoSo: false }];
  }
  if (method !== "GET") return [{ bien: "", method, duong: path, than, ganHoSo: false }];
  // `q` = dấu tên HS; `qTk` = dấu tên TÀI KHOẢN đã xoá (vòng sửa 1 sau soát Task 5, m7 — M4 của soát Task 4): ô tìm theo tên người dùng / nhân viên phải bỏ cả tài khoản đã xoá.
  const ds = [
    { bien: "", method, duong: path, ganHoSo: false }, { bien: "q", method, duong: `${path}?q=${HS.dau}`, ganHoSo: false }, { bien: "qTk", method, duong: `${path}?q=${TK.dau}`, ganHoSo: false },
  ];
  for (const [ten, qs] of Object.entries({ ...TRUY_VAN[k], ...TRUY_VAN_HO_SO[k] })) ds.push({ bien: ten, method, duong: `${path}?${qs(fp)}`, ganHoSo: false });
  return ds;
}

// ---- Chia phần ------------------------------------------------------------------------------------------------------------------------------------------

/** Chia tất định theo thứ tự chữ (ROUTE_QUET đã sắp): route thứ i vào phần i % SO_PHAN. */
export const routeCuaPhan = (phan) => ROUTE_QUET.filter((_, i) => i % SO_PHAN === phan);

function boChuThich(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}
/** Nối dây: đúng SO_PHAN tệp src/thung-rac-quet-ho-so-<n>.test.ts, tệp thứ n gọi đúng một lần kiemPhanHoSo(n−1). Trả danh sách lỗi (rỗng = đúng). */
function loiNoiDay() {
  const thuMuc = join(ROOT, "src");
  const tep = readdirSync(thuMuc).filter((f) => /^thung-rac-quet-ho-so.*\.test\.ts$/.test(f)).sort();
  const loi = [];
  if (tep.length !== SO_PHAN) loi.push(`có ${tep.length} tệp src/thung-rac-quet-ho-so*.test.ts (${tep.join(", ")}), cần đúng SO_PHAN = ${SO_PHAN}`);
  const tatCa = [];
  for (const f of tep) {
    const so = [...boChuThich(readFileSync(join(thuMuc, f), "utf8")).matchAll(/\bkiemPhanHoSo\s*\(\s*(\d+)\s*\)/g)].map((x) => Number(x[1]));
    tatCa.push(...so);
    const thu = f.match(/^thung-rac-quet-ho-so-(\d+)\.test\.ts$/);
    if (so.length !== 1) loi.push(`${f}: gọi kiemPhanHoSo(<chữ số>) ${so.length} lần, cần đúng 1`);
    if (!thu) loi.push(`${f}: tên phải là thung-rac-quet-ho-so-<1..${SO_PHAN}>.test.ts`);
    else if (so.length === 1 && so[0] !== Number(thu[1]) - 1) loi.push(`${f}: gọi kiemPhanHoSo(${so[0]}), cần kiemPhanHoSo(${Number(thu[1]) - 1})`);
  }
  tatCa.sort((a, b) => a - b);
  const mong = Array.from({ length: SO_PHAN }, (_, i) => i);
  if (JSON.stringify(tatCa) !== JSON.stringify(mong)) loi.push(`các chỉ số kiemPhanHoSo = [${tatCa}], cần đúng [${mong}]`);
  return loi;
}

// ---- Nguồn dữ liệu hồ sơ (tính từ lược đồ) ---------------------------------------------------------------------------------------------------------------

/** Cột mang tên / SĐT / email / số (giấy tờ, tài khoản) của người hoặc tổ chức. */
const COT_TEN_HO_SO = /(^|_)(name|phone|email|number)$/;
/** Bảng thuộc vùng hồ sơ / tài khoản / phiếu đăng ký / đăng nhập. */
const VUNG_HO_SO = /^(pty_|stf_|dk_|aut_)|^staff$/;
/** Bảng DANH MỤC của vùng đó (tên của mã tra cứu, không phải của người): có cột tên nhưng không mang dữ liệu một hồ sơ. Bài tĩnh: bảng có thật, có cột `code`. */
export const BANG_DANH_MUC_HO_SO = {
  pty_bank: "danh mục ngân hàng (mã, tên ngân hàng)",
  pty_contact_kind: "loại liên hệ",
  pty_license_class: "hạng giấy phép lái xe",
  pty_organization_document_type: "loại giấy tờ tổ chức",
  pty_person_document_type: "loại giấy tờ cá nhân",
  pty_relationship_type: "loại quan hệ",
  pty_role_type: "loại vai trò hồ sơ",
  pty_verification_attribute: "thuộc tính xác minh",
  stf_permission_type: "loại quyền",
};
/** Bảng mang SĐT / email mà tên cột không lộ (cột `value`). */
export const BANG_THEM_HO_SO = { pty_contact_point: "liên hệ: cột value giữ SĐT / email / địa chỉ" };
/**
 * NGUỒN DỮ LIỆU HỒ SƠ — tính MÁY từ lược đồ CSDL thử: bảng vùng hồ sơ có cột tên / SĐT / email / số (trừ danh mục) + BANG_THEM_HO_SO; view: mọi view mà câu định nghĩa
 * (bắc cầu qua view khác) nhắc một bảng / view của tập. Câu SQL nhắc một tên trong tập = đọc dữ liệu hồ sơ.
 */
export const NGUON_HO_SO = (() => {
  const db = openDb();
  try {
    const bang = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
    const nguon = new Set(Object.keys(BANG_THEM_HO_SO));
    for (const t of bang) {
      if (!VUNG_HO_SO.test(t) || BANG_DANH_MUC_HO_SO[t]) continue;
      if (db.prepare("SELECT name FROM pragma_table_info(?)").all(t).some((c) => COT_TEN_HO_SO.test(c.name))) nguon.add(t);
    }
    const view = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'view'").all().map((r) => ({ name: r.name, ten: new Set((r.sql ?? "").toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? []) }));
    for (let doi = true; doi; ) {
      doi = false;
      for (const v of view) if (!nguon.has(v.name) && [...v.ten].some((x) => nguon.has(x))) { nguon.add(v.name); doi = true; }
    }
    return nguon;
  } finally {
    db.close();
  }
})();
/** Câu nền MỖI yêu cầu có đăng nhập (getActiveStaff — khuôn src/modules/auth/nen-moi-yeu-cau.test.ts): bỏ đúng một lần mỗi lời gọi. */
const CAU_NEN = /FROM staff s LEFT JOIN v_pty_party_label pl ON pl\.id = s\.party_id WHERE s\.id = \?1/;
const tenNguonCua = (sql) => (sql.toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? []).filter((x) => NGUON_HO_SO.has(x));
/** Tên bảng / view nguồn hồ sơ mà các câu của MỘT lời gọi nhắc tới, sau khi bỏ MỘT lần câu nền. Rỗng = lời gọi không đọc dữ liệu hồ sơ. */
export function nguonDaDoc(ds) {
  const con = [...ds];
  const i = con.findIndex((s) => CAU_NEN.test(s));
  if (i >= 0) con.splice(i, 1);
  return [...new Set(con.flatMap(tenNguonCua))].sort();
}
export const cauDocHoSo = (ds) => nguonDaDoc(ds).length > 0;

// ---- Gieo -------------------------------------------------------------------------------------------------------------------------------------------------

const ngayVn = (n = 0) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
async function goi(w, method, duong, nguoi, body, mong, viec) {
  const r = await w.call(method, duong, typeof nguoi === "string" && nguoi.startsWith("td_session=") ? { headers: { cookie: nguoi }, body } : { as: nguoi, body });
  assert.ok(mong.includes(r.status), `gieo «${viec}» hỏng: ${r.status} ${r.text.slice(0, 300)}`);
  return r;
}
/** Mã, quyền của từng ghế (đọc qua /api/auth/me — không chép bảng ghế của Phần 1). */
async function docGhe(w, cookie) {
  const ghe = {};
  for (const g of TAT_CA_GHE) {
    const r = await w.call("GET", "/api/auth/me", { headers: { cookie: cookie[g] } });
    assert.equal(r.status, 200, `đọc ghế ${g}: ${r.text.slice(0, 200)}`);
    ghe[g] = { id: r.json.staff.id, ngoai: r.json.staff.permissions.some((p) => p === "PARTNER" || p === "DRIVER_PARTNER") };
  }
  return ghe;
}
/** Liên hệ (SĐT chính, email), CCCD của một hồ sơ cá nhân `b` (tài khoản nhận tiền: chỉ công ty chủ — GIỚI HẠN). Trả mã dòng giấy tờ. */
function noiDungHoSo(w, partyId, b, at) {
  const lh = w.sqlite.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, '2026-01-01', ?, ?)`);
  lh.run(crypto.randomUUID(), partyId, "PHONE", b.sdt, b.sdt, 1, at, at);
  lh.run(crypto.randomUUID(), partyId, "EMAIL", b.email, b.email.toLowerCase(), 0, at, at);
  const giayTo = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, created_at, updated_at)
     VALUES (?, ?, 'CCCD', ?, ?, '2021-05-01', ?, ?)`).run(giayTo, partyId, b.giayTo, b.giayTo, at, at);
  return giayTo;
}
/** Đổi tài xế của chuyến ĐÃ KẾT THÚC (chuyến gián đoạn của Phần 1) sang TK — CHỈ CSDL thử: gỡ hai trigger «chuyến đã kết thúc», đóng dòng cũ, chèn dòng TK, dựng lại đúng câu cũ. */
function taiXeChuyenDaChay(w, chuyen, nguoiDong, at) {
  const ten = ["vc_trip_driver_trip_final_ins", "vc_trip_driver_trip_final_upd"];
  const cu = ten.map((t) => w.sqlite.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?").get(t).sql);
  for (const t of ten) w.sqlite.exec(`DROP TRIGGER ${t}`);
  // Task 6 (điểm nhỏ M4 của soát Task 4): dòng của TK bắt đầu ĐÚNG lúc dòng cũ bắt đầu (dòng cũ đóng ngay tại mốc đó — CHECK cho phép độ dài 0), nên TK là người lái suốt thời gian chạy —
  // route chọn tài xế theo giờ chạy thấy TK như hệ thống thật (trước: dòng TK bắt đầu SAU khi chuyến đã xong).
  const tu = w.q("SELECT valid_from_at AS t FROM vc_trip_driver WHERE trip_id = ? AND valid_to_at IS NULL", chuyen)[0].t;
  w.sqlite.prepare("UPDATE vc_trip_driver SET valid_to_at = ?, close_reason = 'REASSIGNED', closed_by = ?, updated_at = ? WHERE trip_id = ? AND valid_to_at IS NULL").run(tu, nguoiDong, at, chuyen);
  w.sqlite.prepare("INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(crypto.randomUUID(), chuyen, TK.party, tu, at, at);
  for (const sql of cu) w.sqlite.exec(sql);
}
/** Số dư ròng của hồ sơ `p` với từng bên (dòng sổ). Hồ sơ còn số dư không xoá được (kế hoạch «Quyết định»). */
const soDuTheoCap = (w, p) => w.q(`SELECT ben, sum(so) AS so FROM (
     SELECT creditor_party_id AS ben, amount AS so FROM bil_debt_line WHERE debtor_party_id = ?1
     UNION ALL SELECT debtor_party_id, -amount FROM bil_debt_line WHERE creditor_party_id = ?1) GROUP BY ben HAVING sum(so) <> 0`, p);

/** Gieo TK, HS và lịch sử của chúng (còn sống). `nen` = f của dungTheGioi. Trả dữ kiện cho lượt gọi. */
export async function gieoHoSoSeXoa(w, cookie, nen, ghe) {
  const at = new Date().toISOString();
  const KT = cookie.ACCOUNTING;
  const QT = cookie.ADMIN;
  const TQ = cookie[GHE_TOAN_QUYEN];
  const toChuc = w.q("SELECT booker_party_id AS p FROM orders WHERE id = ?", nen.y.id)[0].p;
  // TK: tài khoản thứ 14, Bán hàng + Hướng dẫn viên + Tài xế công ty (vai DRIVER_INTERNAL), dấu ở hồ sơ.
  seedStaff(w.sqlite, { id: TK.id, phone: TK.sdt, name: TK.ten, perms: ["SALES", "FIELD", "DRIVER"], vai: "DRIVER_INTERNAL" });
  noiDungHoSo(w, TK.party, TK, at);
  // HS: hồ sơ cá nhân không tài khoản, vai «Tài xế taxi» (người hưởng) còn mở, đã từng là thành viên tổ chức (quan hệ ĐÃ ĐÓNG).
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(HS.id, HS.ten, at, at);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, family_name, middle_name, given_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(HS.id, HS.ho, HS.dem, HS.dau, at, at);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TAXI_DRIVER', '2026-01-01', ?, ?)").run(crypto.randomUUID(), HS.id, at, at);
  const giayToHs = noiDungHoSo(w, HS.id, HS, at);
  // HP: hồ sơ phụ cá nhân không tài khoản, liên hệ + CCCD riêng, GỘP vào HS bằng route gộp thật (Quản trị) — đúng trạng thái đường gộp để lại (merged_into_id; liên hệ của
  // HP đóng và chép sang HS; CCCD của HP bị huỷ vì HS đã có CCCD).
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(HP.id, HP.ten, at, at);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, family_name, middle_name, given_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(HP.id, HP.ho, HP.dem, HP.dau, at, at);
  noiDungHoSo(w, HP.id, HP, at);
  await goi(w, "POST", `/api/parties/${HP.id}/merge`, cookie.ADMIN, { intoPartyId: HS.id, xacNhan: HP.ten }, [200], "gộp hồ sơ phụ vào HS");
  assert.equal(w.q("SELECT merged_into_id AS m FROM pty_party WHERE id = ?", HP.id)[0].m, HS.id, "gieo: hồ sơ phụ đã gộp vào HS");
  w.sqlite.prepare(`INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, updated_at)
     VALUES (?, ?, ?, 'MEMBER_OF', '2026-02-01', '2026-06-30', ?, ?)`).run(crypto.randomUUID(), HS.id, toChuc, at, at);
  // ĐƠN CŨ của TK: ngày đi hôm nay («Đối tác đã trả đủ» chỉ từ ngày đi); TK lập, phụ trách, nhận Bán hàng phụ trách, tự thu đủ tiền mặt rồi nộp về công ty; đã giao.
  const r = await goi(w, "POST", "/api/orders", TK.id, {
    customerName: "Khách Đơn Cũ", customerPhone: "0652846390", handlerStaffId: TK.id,
    services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZB1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: ngayVn(), legs: [] }],
  }, [201], "TK lập đơn cũ");
  const donCu = { id: r.json.order.id, code: r.json.order.orderCode };
  await goi(w, "POST", `/api/orders/${donCu.id}/status`, TK.id, { status: "confirmed" }, [200], "TK xác nhận đơn cũ");
  await goi(w, "POST", `/api/orders/${donCu.id}/ban-hang/nhan`, TK.id, {}, [200, 201], "TK nhận Bán hàng phụ trách");
  await goi(w, "POST", `/api/orders/${donCu.id}/payments`, TK.id, { soTien: 600_000, hinhThuc: "CASH", nguoiThu: "toi" }, [201], "TK thu đủ đơn cũ");
  await goi(w, "POST", `/api/orders/${donCu.id}/delivered`, TK.id, {}, [200], "khách đã trả đủ");
  await goi(w, "POST", "/api/ledger/settlements", KT, { chieu: "nop", partyId: TK.party, phanBo: [{ orderId: donCu.id, soTien: 600_000 }] }, [201], "TK nộp tiền thu về công ty");
  donCu.khoanThu = w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ?", donCu.id)[0].id;
  // DÒNG SỔ: phân định trên đơn cũ, bên chịu TK rồi HS, ghi sổ; Kế toán ghi bên chịu đã nộp đủ (quyết toán) ⇒ số dư 0.
  for (const [ben, tien] of [[TK.party, 40_000], [HS.id, 30_000]]) {
    const q = (await goi(w, "POST", "/api/ledger/phan-dinh", KT, { orderId: donCu.id, soTien: tien, lyDo: "Khách phản ánh quên đón" }, [201], "đề nghị phân định")).json.id;
    const pd = (await goi(w, "POST", `/api/ledger/phan-dinh/${q}/quyet`, QT, { soTien: tien, truongHop: "T6", coTienRa: true, lyDo: "Đã nghe hai bên trình bày", benChiuPartyId: ben }, [201], "phân định")).json.id;
    await goi(w, "POST", `/api/ledger/phan-dinh/${pd}/ghi`, KT, { hinhThuc: "CASH" }, [201], "ghi sổ phân định");
    await goi(w, "POST", "/api/ledger/settlements", KT, { chieu: "nop", partyId: ben, phanBo: [{ orderId: donCu.id, soTien: tien }] }, [201], "bên chịu nộp đủ khoản phân định");
  }
  // PHIẾU HỖ TRỢ của TK, đã xong; TK là thành viên nhóm hỗ trợ.
  const phieuTk = (await goi(w, "POST", "/api/feedback", TK.id, { kind: "QUESTION", title: "Hỏi về đơn cũ", body: "Nhờ xem giúp đơn này", clientRequestId: crypto.randomUUID() }, [200, 201], "TK gửi phiếu hỗ trợ")).json;
  const phieuId = phieuTk.id ?? phieuTk.ticket?.id;
  await goi(w, "PATCH", `/api/feedback/${phieuId}`, TQ, { status: "ACK" }, [200], "tiếp nhận phiếu của TK");
  await goi(w, "PATCH", `/api/feedback/${phieuId}`, TQ, { status: "DONE" }, [200], "đóng phiếu của TK");
  await goi(w, "PUT", `/api/feedback/admin/teams/fbk-team-ky-thuat/members/${TK.id}`, TQ, { role: "MEMBER" }, [200, 201], "TK vào nhóm hỗ trợ");
  // Phiếu của ghế «SALES chủ đơn» (có từ trước S0) do TK xử lý, đã xong.
  await goi(w, "PATCH", `/api/feedback/${nen.phieu}`, TQ, { assigneeId: TK.id, status: "ACK" }, [200], "giao phiếu cho TK");
  await goi(w, "PATCH", `/api/feedback/${nen.phieu}`, TQ, { status: "DONE" }, [200], "đóng phiếu TK xử lý");
  // TK bấm «Đã hiểu» tin thủ công; gửi phiếu xoá dữ liệu cá nhân (đang chờ).
  await goi(w, "POST", `/api/account/thong-bao/${nen.tin}/da-hieu`, TK.id, {}, [200], "TK đã hiểu tin");
  await goi(w, "POST", "/api/parties/cua-toi/phieu-xoa", TK.id, { xacNhan: true }, [200, 201], "TK gửi phiếu xoá dữ liệu cá nhân");
  const phieuXoa = w.q("SELECT id FROM pty_erasure_request WHERE party_id = ?", TK.party)[0].id;
  // Task 5 vòng 2 (Bước 5):
  // (a) cặp nghi trùng: HS có thêm liên hệ mang số đăng nhập của TK (một người, hai bản ghi) ⇒ «Cặp nghi trùng» nêu HS – TK ở S1; cả hai đã xoá ở S2.
  w.sqlite.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at)
     VALUES (?, ?, 'PHONE', ?, ?, 0, '2026-01-01', ?, ?)`).run(crypto.randomUUID(), HS.id, TK.sdt, TK.sdt, at, at);
  // (b) TK2 (Bán hàng) có phiếu tự khai ĐANG CHỜ (ngày sinh), đồng ý chính sách trước (R-PTY-13) — phiếu chờ không chặn lệnh Xoá.
  // Task 6 phần 2 (ruling 31): TK2 giữ «Quyền xoá» (DATA_TRASH) để xoá một đơn không tiền — trang Thùng rác của đơn nêu tên người xoá.
  seedStaff(w.sqlite, { id: TK2.id, phone: TK2.sdt, name: TK2.ten, perms: ["SALES", "DATA_TRASH"], vai: "SALES_STAFF" });
  const chinhSachRt = w.q("SELECT id FROM pty_privacy_policy ORDER BY valid_from_at DESC LIMIT 1")[0]?.id ?? "pol-quet-ho-so";
  if (chinhSachRt === "pol-quet-ho-so") w.sqlite.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, 1, 'thử', 'thử', ?, ?, 's', ?, 's')").run(chinhSachRt, at, at, at);
  w.sqlite.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'DONG_Y', ?, ?, ?, ?)").run(crypto.randomUUID(), TK2.party, chinhSachRt, at, TK2.id, at, TK2.id);
  const phieuTuKhai = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, birth_date, status, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, 'NGAY_SINH', ?, '1990-01-01', 'CHO_XAC_MINH', ?, ?, ?, ?)`).run(phieuTuKhai, TK2.party, chinhSachRt, at, TK2.id, at, TK2.id);
  // (f) vòng 4: TC — tổ chức đại lý mang dấu riêng (tên, SĐT + email liên hệ, mã số thuế), không quan hệ. Lời mời MỞ tới số của ghế Đối tác («lời mời của tôi» nêu tên TC ở S1); lời mời
  // ĐÃ HUỶ mà hai phiếu đăng ký dùng (dòng lời mời ở màn xác minh, màn duyệt nêu tên TC ở S1). Không cái nào chặn lệnh Xoá (ruling 16 chỉ chặn lời mời đang giữ chỗ).
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(TC.id, TC.ten, at, at);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, tax_code, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(TC.id, TC.ten, TC.giayTo, at, at);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(crypto.randomUUID(), TC.id, at, at);
  for (const [kind, v] of [["PHONE", TC.sdt], ["EMAIL", TC.email]]) {
    w.sqlite.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, '2026-01-01', ?, ?)`).run(crypto.randomUUID(), TC.id, kind, v, v, at, at);
  }
  const soDoiTac = w.q("SELECT phone FROM staff WHERE id = ?", ghe["PARTNER bên đặt + người quản lý tổ chức"].id)[0].phone;
  for (const [lm, so] of [[LM_TC_MO, soDoiTac], [LM_TC_HUY, "0652846127"]]) {
    w.sqlite.prepare("INSERT INTO pty_org_invite (id, org_party_id, phone_key, code_hash, status, expires_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 'MO', '2099-01-01T00:00:00.000Z', ?, ?, ?, ?)")
      .run(lm, TC.id, so, `bam-${lm}`, at, ghe[GHE_TOAN_QUYEN].id, at, ghe[GHE_TOAN_QUYEN].id);
  }
  w.sqlite.prepare("UPDATE pty_org_invite SET status = 'DA_HUY', cancelled_by = ?, cancelled_at = ?, updated_at = ? WHERE id = ?").run(ghe[GHE_TOAN_QUYEN].id, at, at, LM_TC_HUY);
  // (d) phiếu đăng ký CHỜ XÁC MINH của một người lạ khai ĐÚNG số CCCD của HS (không trỏ HS — không chặn lệnh Xoá): màn xác minh gợi ý HS (tên, mã) ở S1. Tên, SĐT của người đăng ký KHÔNG mang dấu
  // nào; số CCCD chỉ ra ở dạng che (4 số cuối) — mauSo đòi đủ dãy số. Vòng 4: phiếu dùng lời mời đã huỷ của TC (dòng lời mời nêu tên TC ở S1).
  const phieuDk = "DK_QUETHSCC";
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, invite_id, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?, ?)").run(phieuDk, LM_TC_HUY, at, at);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', 'quet-hs-cc@example.invalid', 'lh-quet-hs-cc@example.invalid', ?, ?)")
    .run(`ident-${phieuDk}`, phieuDk, at, at);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Người Đăng Ký', '1990-05-06', '12 Đường Thử, Nha Trang', '0652 846 113', '0652846113', 'CCCD', ?, ?, '2021-01-02', 'Cục thử',
      '2040-01-02', ?, ?, ?, ?)`).run(`sub-${phieuDk}`, phieuDk, HS.giayTo, HS.giayTo, chinhSachRt, at, at, at);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ?, status = 'CHO_XAC_MINH' WHERE id = ?").run(at, phieuDk);
  // (g) vòng 4: phiếu CHỜ DUYỆT dùng lời mời đã huỷ của TC (màn duyệt nêu tên TC ở S1 cho Quản trị, Toàn quyền). Người đăng ký không dấu, số CCCD không trùng ai; tới «chờ duyệt» bằng route
  // thật (Toàn quyền kết luận từng mục rồi «Đạt» — bước «Đạt» gắn cổng tổ chức của lời mời nên chạy TRƯỚC khi xoá TC).
  const phieuDuyet = "DK_QUETTCDY";
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, invite_id, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?, ?)").run(phieuDuyet, LM_TC_HUY, at, at);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', 'quet-tc-dy@example.invalid', 'lh-quet-tc-dy@example.invalid', ?, ?)")
    .run(`ident-${phieuDuyet}`, phieuDuyet, at, at);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Người Chờ Duyệt', '1991-06-07', '14 Đường Thử, Nha Trang', '0652 846 128', '0652846128', 'CCCD', '036265508642', '036265508642',
      '2021-01-02', 'Cục thử', '2040-01-02', ?, ?, ?, ?)`).run(`sub-${phieuDuyet}`, phieuDuyet, chinhSachRt, at, at, at);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ?, status = 'CHO_XAC_MINH' WHERE id = ?").run(at, phieuDuyet);
  for (const m of ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD"]) await goi(w, "POST", `/api/dang-ky/phieu/${phieuDuyet}/ket-luan`, TQ, { phienBan: 1, muc: m, dat: true }, [200], `kết luận ${m}`);
  await goi(w, "POST", `/api/dang-ky/phieu/${phieuDuyet}/dat`, TQ, { phienBan: 1, hoSo: { kieu: "MOI" } }, [200], "xác minh đạt phiếu chờ duyệt");
  // (i) vòng sửa 2 sau soát Task 5 (ruling 24 a): phiếu ĐÃ DUYỆT, ĐÃ KÍCH HOẠT mà tài khoản sinh ra là TK (hồ sơ = hồ sơ của TK) — dựng thẳng theo đồ thị trạng thái (bản khai không mang dấu: lô
  // duyệt ẩn danh bản khai). Màn phiếu chỉ tóm tắt (không dấu) ở S1; sau khi xoá TK: ghế xem được phiếu 410, Toàn quyền mở thẳng, ghế khác giữ 403 (phép (b)). Không tệp: lô duyệt chuyển
  // tệp chờ sang hồ sơ (R-DK-2), nên phiếu đã duyệt không còn tệp nào ở đường tệp của phiếu.
  const phieuTkDuyet = "DK_QUETTKDY";
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(phieuTkDuyet, at, at);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Người Đã Duyệt', '1992-07-08', '16 Đường Thử, Nha Trang', '0652 846 131', '0652846131', 'CCCD', '036265508644', '036265508644',
      '2021-01-02', 'Cục thử', '2040-01-02', ?, ?, ?, ?)`).run(`sub-${phieuTkDuyet}`, phieuTkDuyet, chinhSachRt, at, at, at);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ?, status = 'CHO_XAC_MINH' WHERE id = ?").run(at, phieuTkDuyet);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_DUYET' WHERE id = ?").run(phieuTkDuyet);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'DA_DUYET', staff_id = ?, party_id = ?, activated_at = ? WHERE id = ?").run(TK.id, TK.party, at, phieuTkDuyet);
  // (h) vòng 4 (ruling 20 sửa): tệp ảnh CCCD của HS nối giấy tờ, byte mang SỐ CCCD của HS (như ảnh thật — lớp «pii»: Toàn quyền ở đường dẫn mở thẳng được tên / mã nhưng KHÔNG được số,
  // nên chỉ dấu số mới bắt được Toàn quyền tải ở S2) — Toàn quyền tải được ở S1, 410 ở S2.
  const khoaTep = `pty/${TEP_HS.replace(/-/g, "")}`;
  w.sqlite.prepare(`INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, 'png', 16, ?, ?, ?, 'x', ?, 'x')`).run(TEP_HS, HS.id, khoaTep, "d".repeat(64), at, at, at);
  w.sqlite.prepare("INSERT INTO pty_attachment_link (attachment_id, target_kind, target_id, created_at, created_by, updated_at, updated_by) VALUES (?, 'PERSON_DOCUMENT', ?, ?, 'x', ?, 'x')").run(TEP_HS, giayToHs, at, at);
  // (r) ADR-0247 (gói Hồ sơ): một dòng khám sức khoẻ ĐÃ HUỶ của HS (không số) nằm ở «Dữ liệu đã xoá» ⇒ khối «Giấy tờ của hồ sơ» nêu tên HS ở S1; S2 (HS đã xoá) bỏ dòng.
  const gtHsDaXoa = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, expiry_date, voided_at, created_at, updated_at)
     VALUES (?, ?, 'HEALTH_CHECK', NULL, NULL, '2021-05-01', '2030-01-01', ?, ?, ?)`).run(gtHsDaXoa, HS.id, at, at, at);
  w.sqlite.prepare(`INSERT INTO pty_person_document_trash (id, person_document_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, 'x', NULL, ?, 'x', ?, 'x')`).run(crypto.randomUUID(), gtHsDaXoa, at, at, at);
  await w.r2.put(khoaTep, new TextEncoder().encode(`PNG ${HS.ten} ${HS.giayTo}`));
  // (e) vòng 3 (ruling 21): một ảnh của HS không nối giấy tờ nào (hết lý do giữ — KHONG_NOI) ⇒ hàng chờ dọn ảnh nêu tên HS ở S1; S2 giữ dòng, tên thay bằng chữ trung tính.
  w.sqlite.prepare(`INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, 'jpg', 3, ?, ?, ?, 'x', ?, 'x')`).run(ANH_HS, HS.id, `pty/${ANH_HS.replace(/-/g, "")}`, "c".repeat(64), at, at, at);
  // (j) Task 6 (điểm nghẽn N8): TC cũng mở vai Nhà xe (CARRIER — không xe, không tài xế: không chặn lệnh Xoá) ⇒ «nhà xe đang hợp tác» nêu TC ở S1; TK có GPLX còn hạn mà SẮP hết
  // (5 ngày — trong mọi ngưỡng cảnh báo) ⇒ «giấy tờ sắp hết hạn», bàn tài xế nêu TK ở S1. Số GPLX không phải dấu (không mở rộng lớp dò).
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'CARRIER', '2026-01-01', ?, ?)").run(crypto.randomUUID(), TC.id, at, at);
  w.sqlite.prepare(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_place, license_class_code, issued_date, expiry_date, created_at, updated_at)
     VALUES (?, ?, 'GPLX', '640000005551', '640000005551', 'Nơi cấp thử', 'D', '2021-05-01', ?, ?, ?)`).run(crypto.randomUUID(), TK.party, ngayVn(5), at, at);
  // (l) Task 6 phần 2: một xe ĐÃ NGỪNG đứng tên nhà xe TC (xe đã ngừng không chặn lệnh Xoá) — danh sách xe và chi tiết xe nêu tên TC ở S1; S2 bỏ xe khỏi danh sách, chi tiết 410.
  // Vòng sửa 1 (soát Important 1 + m2; ruling 31, 33(a)): trước khi ngừng, xe chở một chuyến THUÊ của TC ngày NGAY (Phần 1). Chỉ DÒNG CHUYẾN chèn thẳng (lên kế hoạch, xe của TC, không
  // tài xế — khuôn chuyenDaChay của Phần 1); mọi DÒNG CHI PHÍ do LỆNH THẬT ghi: Kế toán nhập giá thoả thuận (…/chi-phi/gia-thoa-thuan), Quản trị huỷ chuyến (…/huy — lô huỷ đảo dòng
  // giá, R-VC-COST), Kế toán ghi phí huỷ muộn cho nhà xe (…/chi-phi/dieu-chinh). Chuyến đã huỷ không chặn lệnh Xoá. Màn chi phí của chuyến (THAM_SO_HO_SO) và bảng kê chi phí xe nêu
  // nhà xe chịu chi phí TC (tên + mã) — dòng sổ tiền, giữ tên (ruling 31); người ghi các dòng là ghế Kế toán / Quản trị còn sống.
  w.sqlite.prepare(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date,
     created_at, updated_at) VALUES (?, '79D23861', '79D23861', 'KHUNGTC2386', 'KHUNGTC2386', 'Xe đã ngừng của nhà xe', 2018, 16, ?, 'active', '2026-01-01', ?, ?)`).run(XE_TC, TC.id, at, at);
  const ngayP1 = w.q("SELECT service_date d FROM vc_trip WHERE id = ?", nen.chuyenGianDoan)[0].d;
  const chuyenTc = crypto.randomUUID();
  const tuTc = Date.parse(`${ngayP1}T18:00:00.000+07:00`);
  w.sqlite.prepare(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, rented, last_cmd_id, created_at, updated_at)
     VALUES (?, 'CX-QUET-TC', ?, ?, ?, ?, ?, ?, 30, 1, ?, ?, ?)`).run(chuyenTc, XE_TC, TC.id, ngayP1, tuTc, tuTc + 3_600_000, tuTc, crypto.randomUUID(), at, at);
  const chiPhiTc = async (duoi, than, viec) => {
    const pb = w.q("SELECT count(*) n FROM vc_trip_cost_line WHERE trip_id = ?", chuyenTc)[0].n;
    await goi(w, "POST", `/api/van-chuyen/chuyen/${chuyenTc}/chi-phi/${duoi}`, KT, { requestId: crypto.randomUUID(), phienBanChiPhi: pb, ...than }, [201], viec);
  };
  await chiPhiTc("gia-thoa-thuan", { soTien: 900_000, ghiChu: "đã chốt với nhà xe" }, "giá thoả thuận chuyến thuê của TC");
  const banTc = w.q("SELECT version v FROM vc_trip WHERE id = ?", chuyenTc)[0].v;
  await goi(w, "POST", `/api/van-chuyen/chuyen/${chuyenTc}/huy`, QT, { version: banTc, requestId: crypto.randomUUID(), lyDo: "HUY_KHAC" }, [200], "huỷ chuyến thuê của TC");
  await chiPhiTc("dieu-chinh", { soTien: 300_000, lyDo: "CPX_HUY_MUON", ghiChu: "nhà xe đã điều xe tới bến" }, "phí huỷ muộn cho nhà xe TC");
  w.sqlite.prepare("UPDATE vc_vehicle SET status = 'retired', valid_to_date = '2026-06-30', updated_at = ? WHERE id = ?").run(at, XE_TC);
  // (m) Task 6 phần 2: một khung bận của TK ngày kia (khung bận không chặn lệnh Xoá) — dải «Tài xế bận» của văn phòng nêu tên, mã TK ở S1; S2 bỏ khung của người ở Thùng rác
  // (mã không lộ). Chèn thẳng đúng hình dòng mà lệnh «Báo bận» ghi (route chỉ mở cho Tài xế đối tác — ô unavailability.self; TK là tài xế công ty).
  const banTu = Date.parse(`${ngayVn(2)}T08:00:00.000+07:00`);
  w.sqlite.prepare(`INSERT INTO vc_unavailability (id, subject, driver_party_id, start_ms, end_ms, start_at, end_at, reason_code, created_at, created_by, updated_at, updated_by)
     VALUES (?, 'DRIVER', ?, ?, ?, ?, ?, 'BTX_OM', ?, ?, ?, ?)`).run(crypto.randomUUID(), TK.party, banTu, banTu + 7_200_000, new Date(banTu).toISOString(), new Date(banTu + 7_200_000).toISOString(), at, TK.id, at, TK.id);
  // (n) Task 6 phần 2 (pricing): thoả thuận ĐÃ HẾT HẠN không chặn lệnh Xoá (P2-2 chỉ chặn thoả thuận còn hiệu lực / sắp áp) — TC mở vai Nhà cung cấp (vai để nguyên) và có một điều
  // khoản cung ứng tháng 1; HS có một mức hoa hồng riêng tháng 1; một chương trình miễn phí đưa đón đang chạy theo đối tác HS (chương trình không chặn lệnh Xoá); TK đã tạo một
  // cấp đại lý và sửa loại đối tác «Tài xế taxi» (người tạo / sửa hiện tên ở màn Cấp độ đại lý, Loại đối tác). S2: các dòng / phạm vi của hồ sơ ở Thùng rác rời danh sách, xem
  // tên người tạo / sửa đã xoá thành trống.
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'SUPPLIER', '2026-01-01', ?, ?)").run(crypto.randomUUID(), TC.id, at, at);
  w.sqlite.prepare(`INSERT INTO prc_supply_term (id, scope, catalog_code, seller_party_id, supplier_party_id, cost_rate_bp, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
     VALUES (?, 'SERVICE', 'ZB1', ?, ?, 1000, '2026-01-01', '2026-01-31', ?, ?, ?, ?)`).run(crypto.randomUUID(), TC.id, TC.id, at, ghe[GHE_TOAN_QUYEN].id, at, ghe[GHE_TOAN_QUYEN].id);
  w.sqlite.prepare(`INSERT INTO prc_commission_rule (id, target_party_id, scope, catalog_code, kind, rate_bp, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, 'SERVICE', 'ZB1', 'RATE', 500, '2026-01-01', '2026-01-31', ?, ?, ?, ?)`).run(MUC_HS, HS.id, at, ghe[GHE_TOAN_QUYEN].id, at, ghe[GHE_TOAN_QUYEN].id);
  const ctPhiDon = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO prc_transfer_fee_program (id, name, scope, trip_from, trip_to, created_at, created_by, updated_at, updated_by) VALUES (?, 'Miễn phí đón thử quét', 'PARTNERS', ?, ?, ?, ?, ?, ?)`)
    .run(ctPhiDon, ngayVn(), ngayVn(30), at, ghe[GHE_TOAN_QUYEN].id, at, ghe[GHE_TOAN_QUYEN].id);
  w.sqlite.prepare("INSERT INTO prc_transfer_fee_program_scope (program_id, party_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?)").run(ctPhiDon, HS.id, at, ghe[GHE_TOAN_QUYEN].id, at, ghe[GHE_TOAN_QUYEN].id);
  w.sqlite.prepare("INSERT INTO prc_rate_tier (code, name, name_key, created_at, created_by, updated_at, updated_by) VALUES ('QUETTK', 'Cấp thử quét', 'cap thu quet', ?, ?, ?, ?)").run(at, TK.id, at, TK.id);
  w.sqlite.prepare("UPDATE pty_role_type SET updated_by = ?, updated_at = ? WHERE code = 'TAXI_DRIVER'").run(TK.id, at);
  // (o) Task 6 phần 2: một lần TK «Từ chối» đơn cũ (sự kiện REFUSE — chèn thẳng đúng hình dòng của lệnh Từ chối; không chặn lệnh Xoá) — «lần Từ chối trước» của đơn nêu MÃ hồ sơ TK
  // ở S1; một lần TK đổi công tắc «Khách của đối tác trả cho Công ty» (bản cũ, mốc 2026-01-01 — không đổi giá trị hiện hành) — lịch sử công tắc nêu tên TK ở S1; một tin thủ công
  // QUAN TRỌNG do TK gửi tới cả công ty (gửi sau mọi việc gieo khác) — dải tin quan trọng chưa hiểu nêu tên người gửi TK ở S1. S2: mã / tên người ở Thùng rác vắng.
  w.sqlite.prepare(`INSERT INTO dsp_release_event (id, seq, party_id, order_id, kind_code, reason_code, occurred_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM dsp_release_event), ?, ?, 'REFUSE', 'KHAC', ?, ?, ?, ?, ?)`).run(crypto.randomUUID(), TK.party, donCu.id, at, at, TK.id, at, TK.id);
  w.sqlite.prepare(`INSERT INTO bil_partner_channel_setting (id, company_collects, valid_from, valid_to, created_at, created_by, updated_at, updated_by)
     VALUES (?, 1, '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z', ?, ?, ?, ?)`).run(crypto.randomUUID(), at, TK.id, at, TK.id);
  // (k) Task 6 phần 2 (ruling 28): TK đã hỏi trợ lý một câu (lượt + dòng hỏi đáp), đã sửa bộ não và lời dặn một lần (bản CŨ — mốc hiệu lực 2026-01-01, không thành bản đang dùng
  // khi còn bản mới hơn). Không cái nào chặn lệnh Xoá. Ba màn lịch sử của Toàn quyền nêu tên TK ở S1; S2 giữ tên (như nhật ký), không số.
  const luotTl = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO tl_luot_hoi (id, staff_id, ngay_vn, ket_qua, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'ok', ?, ?, ?, ?)").run(luotTl, TK.id, ngayVn(), at, TK.id, at, TK.id);
  w.sqlite.prepare(`INSERT INTO tl_hoi_dap (id, luot_id, staff_id, vai, ngay_vn, cau_hoi, tra_loi, ket_qua, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, '["SALES"]', ?, 'Tour đảo mấy giờ đón khách?', 'Tám giờ sáng.', 'ok', ?, ?, ?, ?)`).run(crypto.randomUUID(), luotTl, TK.id, ngayVn(), at, TK.id, at, TK.id);
  w.sqlite.prepare(`INSERT INTO tl_bo_nao (id, mau, muc_suy_nghi, do_dai, token_ra_toi_da, loi_nhac, valid_from_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, 'gpt-5-mini', 'low', 'medium', 1500, 'Trả lời ngắn gọn.', '2026-01-01T00:00:00.000Z', ?, ?, ?, ?)`).run(crypto.randomUUID(), at, TK.id, at, TK.id);
  w.sqlite.prepare(`INSERT INTO tl_loi_dan (id, cau_chao, valid_from_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, 'Xin chào', '2026-01-01T00:00:00.000Z', ?, ?, ?, ?)`).run(crypto.randomUUID(), at, TK.id, at, TK.id);
  // (c) ORG_Q: tổ chức đại lý không dấu, không quan hệ, không lời mời — xoá được bằng route thật.
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Tổ Chức Thử Xoá', 1, ?, ?)").run(ORG_Q, at, at);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES (?, 'Tổ Chức Thử Xoá', ?, ?)").run(ORG_Q, at, at);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(crypto.randomUUID(), ORG_Q, at, at);
  // CHUYẾN ĐÃ CHẠY: TK lái chuyến gián đoạn có từ trước S0.
  taiXeChuyenDaChay(w, nen.chuyenGianDoan, ghe[GHE_TOAN_QUYEN].id, at);
  // (p) Task 6 phần 2 (Minor 8 của soát phần 1 — billing «bỏ hàng hồ sơ đã xoá có số dư 0»): TC có hạn mức Trả sau, một đơn Trả sau của TC đã xác nhận rồi Toàn quyền XOÁ đơn, hạn mức
  // của TC ngừng — TC không còn đơn sống, không hạn mức mở (không chặn lệnh Xoá). Đơn Trả sau đã xoá vẫn «đã xác nhận» trong view nên danh sách hạn mức Trả sau nêu TC ở S1.
  await goi(w, "POST", "/api/tra-sau/han-muc", TQ, { partyId: TC.id, hanMuc: 10_000_000, gioTra: 168, gioAnHan: 12, lyDo: "Hạn mức thử" }, [201], "hạn mức Trả sau của TC");
  const donTs = (await goi(w, "POST", "/api/orders", cookie["SALES chủ đơn"], {
    customerName: "Khách Trả Sau Thử", customerPhone: "0652846392", bookerPartyId: TC.id, paymentTerm: "CREDIT",
    services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZB1", pax: { adult: 1, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: ngayVn(), legs: [] }],
  }, [201], "lập đơn Trả sau của TC")).json.order.id;
  await goi(w, "POST", `/api/orders/${donTs}/status`, cookie["SALES chủ đơn"], { status: "confirmed" }, [200], "xác nhận đơn Trả sau của TC");
  // Đơn Trả sau còn nợ (kể cả đơn đã xoá) chặn lệnh Xoá bên đặt ⇒ thu đủ trước (người lập giữ tiền mặt — số dư thuộc người lập, không thuộc TC).
  await goi(w, "POST", `/api/orders/${donTs}/payments`, cookie["SALES chủ đơn"], { soTien: 300_000, hinhThuc: "CASH", nguoiThu: "toi" }, [201], "thu đủ đơn Trả sau của TC");
  // Ruling 31: khoản nộp ĐANG CHỜ của đại lý TC trên đơn đó (chèn thẳng đúng hình dòng «Đã chuyển tiền»; đơn bị xoá sau — khoản nộp giữ, ADR-0165 Đ3) — hàng chờ khoản nộp nêu tên TC.
  w.sqlite.prepare(`INSERT INTO bil_agent_remittance (id, order_id, agent_party_id, amount, transfer_date, status_code, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, 50000, ?, 'PENDING', ?, ?, ?, ?)`).run(crypto.randomUUID(), donTs, TC.id, ngayVn(), at, ghe["PARTNER bên đặt + người quản lý tổ chức"].id, at, ghe["PARTNER bên đặt + người quản lý tổ chức"].id);
  await goi(w, "POST", `/api/orders/${donTs}/xoa`, TQ, { lyDo: "Nhập trùng đơn, xoá thử" }, [200], "xoá đơn Trả sau của TC");
  await goi(w, "POST", `/api/tra-sau/han-muc/${TC.id}/ngung`, TQ, {}, [200], "ngừng hạn mức Trả sau của TC");
  // Ruling 31: đơn thường của bên đặt TC, khách chuyển khoản cho BÊN ĐẶT (khoản khai chờ đối chiếu, người thu TC); Toàn quyền xoá đơn (đơn có tiền) — «đối chiếu» của Sổ cọc và
  // «chờ xác nhận» của Sổ công nợ nêu bên kia TC (dòng sổ tiền — giữ tên).
  const donBenDat = (await goi(w, "POST", "/api/orders", cookie["SALES chủ đơn"], {
    customerName: "Khách Trả Bên Đặt", customerPhone: "0652846396", bookerPartyId: TC.id,
    services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZB1", pax: { adult: 1, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: ngayVn(2), legs: [] }],
  }, [201], "lập đơn thường của TC")).json.order.id;
  await goi(w, "POST", `/api/orders/${donBenDat}/status`, cookie["SALES chủ đơn"], { status: "confirmed" }, [200], "xác nhận đơn thường của TC");
  await goi(w, "POST", `/api/orders/${donBenDat}/payments`, cookie["SALES chủ đơn"], { soTien: 100_000, hinhThuc: "BANK_TRANSFER", nguoiThu: "ben_dat" }, [201], "khách chuyển khoản cho bên đặt TC");
  await goi(w, "POST", `/api/orders/${donBenDat}/xoa`, TQ, { lyDo: "Nhập trùng đơn, xoá thử" }, [200], "xoá đơn thường của TC");
  // (r) Task 6 phần 2 (ruling 31 — sổ tiền giữ tên): TK lập, xác nhận một đơn rồi KHAI khách chuyển khoản cho công ty (Kế toán chưa đối chiếu); Toàn quyền xoá đơn (đơn có tiền —
  // ADR-0165 Đ3: dòng sổ giữ, kèm «Đơn đã xoá») ⇒ TK không còn đơn sống, không số dư. «Chờ xác nhận» của Sổ công nợ nêu tên người khai TK ở S1 và S2.
  // ADR-0250 (bản 3): «Công ty thu» chuyển khoản chỉ còn ở ĐƠN KHÁCH LẺ KIỂU CŨ (đơn đối tác chỉ thu hộ tiền mặt) ⇒ TK lập nháp qua route rồi dựng đơn cũ đã xác nhận
  // (w.donKhachLeCu — không qua lô xác nhận thật: không dòng nhật ký `confirmed`; Kế toán «Chụp bù» ⇒ bản chụp NONE như đơn khách lẻ cũ).
  const donKhai = await w.donKhachLeCu({ as: TK.id, keToan: ghe.ACCOUNTING.id, body: {
    customerName: "Khách Chuyển Khoản", customerPhone: "0652846394",
    services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZB1", pax: { adult: 1, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: ngayVn(2), legs: [] }],
  } });
  await goi(w, "POST", `/api/orders/${donKhai}/payments`, TK.id, { soTien: 300_000, hinhThuc: "BANK_TRANSFER", nguoiThu: "cong_ty" }, [201], "TK khai khách chuyển khoản cho công ty");
  await goi(w, "POST", `/api/orders/${donKhai}/xoa`, TQ, { lyDo: "Nhập trùng đơn, xoá thử" }, [200], "xoá đơn khai chuyển khoản");
  // (s) Task 6 phần 2 (ruling 31 — dòng lịch sử / sổ tiền giữ tên người đã xoá). Chèn thẳng đúng hình dòng của lệnh thật khi lệnh đó cần quyền TK không có:
  //   - dòng nhật ký «tự ghi đơn mình lập» của TK trên đơn cũ (danh sách dòng tự ghi chờ soát nêu người ghi);
  //   - dấu «đã nhập phần mềm kế toán» do TK bấm trên đơn cũ (lịch sử dấu nhập nêu người bấm);
  //   - vé Tour Đảo TK huỷ (danh sách vé của lô, tìm vé theo số sê-ri nêu người huỷ).
  // (Dòng chi phí xe của nhà xe TC: lệnh thật ở (l) — vòng sửa 1 bỏ dòng điều chỉnh chèn thẳng trên chuyến gián đoạn của công ty: hình đó không lệnh thật nào ghi ra.)
  // Qua route thật: yêu cầu điều chỉnh bên nợ HS, Kế toán tạo, Quản trị từ chối (danh sách yêu cầu nêu bên nợ); TK lái chuyến đã chạy chở khách của đơn Y (xe của đơn nêu tài xế);
  // TK2 (Quyền xoá) xoá một đơn không tiền (trang Thùng rác của đơn nêu người xoá).
  w.sqlite.prepare("INSERT INTO audit_log (id, order_id, staff_id, action, target_type, target_id, detail, created_at, tu_ghi_don_minh_lap) VALUES (?, ?, ?, 'ledger_reversal', NULL, NULL, 'thử quét', ?, 1)")
    .run(crypto.randomUUID(), donCu.id, TK.id, at);
  w.sqlite.prepare("INSERT INTO bil_accounting_entry (id, order_id, entered, invoice_number, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 1, 'HD-QUET-01', ?, ?, ?, ?)")
    .run(crypto.randomUUID(), donCu.id, at, TK.id, at, TK.id);
  const loVeTk = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, source, created_at, updated_at) VALUES (?, 'ZB1', 'ADULT', 'Vé quét hồ sơ', 'ACTIVE', 'TOUR_DAO', ?, ?)").run(loVeTk, at, at);
  w.sqlite.prepare("INSERT INTO vdt_serial (serial, batch_id, created_at, updated_at) VALUES (?, ?, ?, ?)").run(SERI_VE_TK, loVeTk, at, at);
  const veTk = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, serial, created_at, updated_at)
     VALUES (?, ?, ?, '2026-01-01', '2099-12-31', ?, 'image/png', 19, ?, ?, 'AVAILABLE', ?, ?, ?)`).run(veTk, loVeTk, "TD1." + "S".repeat(26), `ve/${"7".repeat(32)}`, "7".repeat(64), at, SERI_VE_TK, at, at);
  // Đúng cột câu huỷ vé thật (ve-dien-tu/repository.ts: voided_*, updated_at, updated_by = người huỷ) — vòng sửa 1, soát m2.
  w.sqlite.prepare("UPDATE vdt_ticket SET status = 'VOID', voided_at = ?1, voided_by = ?2, void_reason = 'Vé in hỏng', updated_at = ?1, updated_by = ?2 WHERE id = ?3").run(at, TK.id, veTk);
  // Đặc tả 2026-12-08-xem-tung-ve-cua-don: đơn cũ (Đã giao) giữ một vé Tour Đảo đã gửi khách, TK quét «đã dùng» — «Từng vé của đơn» nêu người quét (dòng lịch sử, P2-1).
  // Đúng hình dòng của lệnh thật (cấp vé: phân bổ mở, vé ALLOCATED; giao: revealed_at; quét: vdt_scan DA_TINH). Giờ quét ở ngày XA (2026-01-02) để các màn theo NGÀY
  // (đối chiếu, người quét, lượt quét — tham số ngày của khung) không đổi.
  const loVeDung = crypto.randomUUID(), veDung = crypto.randomUUID(), pbDung = crypto.randomUUID(), luc = "2026-01-02T02:00:00.000Z";
  const dvCu = w.q("SELECT id FROM order_service WHERE order_id = ?", donCu.id)[0].id;
  w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, source, created_at, updated_at) VALUES (?, 'ZB1', 'ADULT', 'Vé đã dùng hồ sơ', 'ACTIVE', 'TOUR_DAO', ?, ?)").run(loVeDung, at, at);
  w.sqlite.prepare(`INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, created_at, updated_at)
     VALUES (?, ?, ?, '2026-01-01', '2099-12-31', ?, 'image/png', 19, ?, ?, 'AVAILABLE', ?, ?)`).run(veDung, loVeDung, "TD1." + "U".repeat(26), `ve/${"8".repeat(32)}`, "8".repeat(64), at, at, at);
  w.sqlite.prepare("UPDATE vdt_ticket SET status = 'ALLOCATED' WHERE id = ?").run(veDung); // trigger 0131: vé mới vào kho là AVAILABLE, cấp vé đổi sau
  w.sqlite.prepare("INSERT INTO vdt_allocation (id, ticket_id, order_id, order_service_id, pax_group, slot_no, allocated_at, revealed_at, created_at, updated_at) VALUES (?, ?, ?, ?, 'ADULT', 1, ?, ?, ?, ?)")
    .run(pbDung, veDung, donCu.id, dvCu, at, at, at, at);
  w.sqlite.prepare("INSERT INTO vdt_scan (id, ticket_id, allocation_id, order_id, order_service_id, ket_qua, so_khach, scanned_at, scanned_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, 'DA_TINH', 1, ?, ?, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), veDung, pbDung, donCu.id, dvCu, luc, TK.id, luc, TK.id, luc, TK.id);
  const ct = w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id;
  const yc = (await goi(w, "POST", "/api/ledger/adjustments", KT, { loai: "dieu_chinh", loaiDong: "HELD", orderId: donCu.id, benNo: HS.id, benDuocNo: ct, soTien: 10_000, lyDo: "Ghi thử bên nợ" }, [201], "yêu cầu điều chỉnh bên nợ HS")).json.yeuCauId;
  await goi(w, "POST", `/api/ledger/adjustment-requests/${yc}/reject`, QT, { lyDo: "số tiền chưa đúng với biên nhận" }, [201], "từ chối yêu cầu điều chỉnh");
  // (u) Vòng sửa 1 (soát Minor 3; ruling 33(b)) — bảng kiểm khoá tháng (GET /api/ledger/ky). Mọi dòng sổ khác của thế giới quét ở tháng này nên không có tháng khoá được (bảng null —
  // máy từng tự xếp route «không đọc»). Lệnh thật: Kế toán ghi bổ sung «HS giữ 20.000 của công ty» với ngày phát sinh ngày 15 THÁNG TRƯỚC, Quản trị duyệt; hôm nay HS nộp đủ (Kế toán
  // ghi nộp) ⇒ số dư HS về 0 (lệnh Xoá cho). Tháng trước thành tháng khoá được kế tiếp; bảng số dư cuối tháng đó nêu tên HS ở S1, GIỮ ở S2 (ảnh chụp sổ tại một ngày — ADR-0165 Đ2).
  const [nam, thang] = ngayVn().split("-").map(Number);
  const ngayThangTruoc = `${thang === 1 ? nam - 1 : nam}-${String(thang === 1 ? 12 : thang - 1).padStart(2, "0")}-15`;
  const ycTruoc = (await goi(w, "POST", "/api/ledger/adjustments", KT, {
    loai: "dieu_chinh", loaiDong: "HELD", orderId: donCu.id, benNo: HS.id, benDuocNo: ct, soTien: 20_000, lyDo: "Ghi bổ sung tiền HS giữ từ tháng trước", ngayPhatSinh: ngayThangTruoc,
  }, [201], "yêu cầu điều chỉnh tháng trước của HS")).json.yeuCauId;
  await goi(w, "POST", `/api/ledger/adjustment-requests/${ycTruoc}/approve`, QT, {}, [200, 201], "duyệt điều chỉnh tháng trước của HS");
  await goi(w, "POST", "/api/ledger/settlements", KT, { chieu: "nop", partyId: HS.id, phanBo: [{ orderId: donCu.id, soTien: 20_000 }] }, [201], "HS nộp khoản giữ từ tháng trước");
  taiXeChuyenDaChay(w, nen.y.chuyen, ghe[GHE_TOAN_QUYEN].id, at);
  const donXoaTk2 = (await goi(w, "POST", "/api/orders", TK2.id, {
    customerName: "Khách Xoá Thử", customerPhone: "0652846395",
    services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZB1", pax: { adult: 1, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: ngayVn(2), legs: [] }],
  }, [201], "lập đơn TK2 sẽ xoá")).json.order.id;
  await goi(w, "POST", `/api/orders/${donXoaTk2}/status`, TK2.id, { status: "confirmed" }, [200], "xác nhận đơn TK2 sẽ xoá");
  await goi(w, "POST", `/api/orders/${donXoaTk2}/xoa`, TK2.id, { lyDo: "Nhập trùng đơn, xoá thử" }, [200], "TK2 xoá đơn không tiền");
  // (o, tiếp) Tin thủ công QUAN TRỌNG do TK gửi tới «noi-bo» (chèn thẳng đúng hình dòng của lệnh gửi tin; TK không giữ ô gửi tin).
  const tinTk = crypto.randomUUID();
  const lucTin = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO ntf_notice (id, tieu_de, noi_dung, quan_trong, client_request_id, created_at, created_by, updated_at, updated_by) VALUES (?, 'Nhắc lịch họp', 'Họp đầu tuần lúc tám giờ', 1, ?, ?, ?, ?, ?)")
    .run(tinTk, crypto.randomUUID(), lucTin, TK.id, lucTin, TK.id);
  w.sqlite.prepare("INSERT INTO ntf_notice_target (notice_id, tag, created_at, created_by, updated_at, updated_by) VALUES (?, 'noi-bo', ?, ?, ?, ?)").run(tinTk, lucTin, TK.id, lucTin, TK.id);
  // Trạng thái lệnh Xoá cho phép (kế hoạch «Quyết định», ruling 6): không số dư, không quan hệ mở với hồ sơ còn sống, đơn của TK đã giao.
  for (const p of [TK.party, HS.id, HP.id]) assert.deepEqual(soDuTheoCap(w, p), [], `gieo: ${p} còn số dư — lệnh Xoá không cho`);
  assert.equal(w.q("SELECT count(*) AS n FROM pty_party_relationship WHERE (from_party_id IN (?1, ?2) OR to_party_id IN (?1, ?2)) AND valid_to_date IS NULL", HS.id, TK.party)[0].n, 0, "gieo: còn quan hệ mở");
  // (t) Task 6 phần 2 (tin mới nhất) — việc CUỐI CÙNG của lúc gieo: TK lập và xác nhận một đơn CHƯA có Hướng dẫn viên (tin «chờ nhận» vào ngăn «Của tôi» của người nhận được đơn —
  // Toàn quyền, người duy nhất thấy tên người làm: xemTenNguoiLam), rồi HUỶ đơn (đơn đã huỷ không phải việc dở; tin huỷ chỉ tới người lập). Tin chưa đọc MỚI NHẤT của Toàn quyền nêu tên TK
  // ở S1; S2 câu «không tên» (4bfd58275).
  const donMoiNhat = (await goi(w, "POST", "/api/orders", TK.id, {
    customerName: "Khách Tin Mới", customerPhone: "0652846397",
    services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZB1", pax: { adult: 1, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: ngayVn(2), legs: [] }],
  }, [201], "TK lập đơn tin mới nhất")).json.order.id;
  await goi(w, "POST", `/api/orders/${donMoiNhat}/status`, TK.id, { status: "confirmed" }, [200], "TK xác nhận đơn tin mới nhất");
  await goi(w, "POST", `/api/orders/${donMoiNhat}/status`, TK.id, { status: "cancelled", lyDo: "KHACH_DOI_Y" }, [200], "TK huỷ đơn tin mới nhất");
  // Đơn ĐÃ XOÁ (DIEU_KIEN_DON_CON_SONG) và đơn ĐÃ HUỶ không phải việc dở — (r), (t) gieo đơn đã xoá, đơn đã huỷ của TK.
  assert.equal(w.q("SELECT count(*) AS n FROM orders WHERE staff_id = ? AND delivered_at IS NULL AND status <> 'cancelled' AND id NOT IN (SELECT order_id FROM v_ord_order_trash)", TK.id)[0].n, 0, "gieo: TK còn đơn chưa giao");
  return { nen, tk: true, donCu, phieuTk: phieuId, phieuXoa, giayToHs, toChuc, phieuTuKhai, phieuDk, phieuDuyet, phieuTkDuyet, loVeTk, chuyenTc };
}

/**
 * Xoá TK và HS bằng ROUTE THẬT của Task 3 (ghế Toàn quyền): `POST /api/staff/:id/xoa` (một lô: hai dòng Thùng rác — tài khoản và hồ sơ «TAI_KHOAN» —, ngưng, đóng phiên, gỡ Face ID,
 * thu hồi máy tin, tắt tin đẩy) rồi `POST /api/parties/:id/xoa` (dòng «HO_SO»). Phải 200: route từ chối (còn vướng) thì sửa phần GIEO cho đủ điều kiện, không nới điều kiện (việc hoãn
 * Task 4 việc a, sổ điều phối). Trước Task 3 bước này chèn thẳng các dòng.
 */
export async function xoaHoSo(w, cookieTq) {
  await goi(w, "POST", `/api/staff/${TK.id}/xoa`, cookieTq, { lyDo: "Nhân viên nghỉ việc" }, [200], "xoá tài khoản TK bằng route Xoá");
  await goi(w, "POST", `/api/parties/${HS.id}/xoa`, cookieTq, {}, [200], "xoá hồ sơ HS bằng route Xoá");
  await goi(w, "POST", `/api/staff/${TK2.id}/xoa`, cookieTq, {}, [200], "xoá tài khoản TK2 bằng route Xoá"); // Task 5 vòng 2
  await goi(w, "POST", `/api/parties/${ORG_Q}/xoa`, cookieTq, {}, [200], "xoá tổ chức ORG_Q bằng route Xoá"); // Task 5 vòng 2
  // Task 5 vòng 4: TC xoá bằng route Xoá. Bổ sung ruling 38 («lớp chặn khoản chờ»): TC còn khoản nộp CHỜ và khoản khai «khách trả cho bên đặt» CHỜ (gieo (p), ruling 31) ⇒ lệnh Xoá
  // thật nay 409 đúng hai điều đó. Hồ sơ đã xoá mà còn khoản chờ chỉ còn ở dữ liệu ĐUA (lệnh Xoá chen giữa lúc khai và lúc đọc của lệnh đó) ⇒ đặt dòng Thùng rác bằng tay đúng hình
  // dòng của lô Xoá hồ sơ (khuôn «dữ liệu cũ / đua» của Phần 2), để bài quét vẫn canh các danh sách chờ GIỮ TÊN bên đã xoá (ruling 31).
  const xTc = await goi(w, "POST", `/api/parties/${TC.id}/xoa`, cookieTq, {}, [409], "lệnh Xoá tổ chức TC bị lớp chặn khoản chờ từ chối");
  assert.deepEqual(xTc.json.vuong.map((v) => v.ma), ["khoan_thu_cho_xac_nhan", "khoan_nop_cho_xac_nhan"], "TC: lệnh Xoá chỉ vướng hai khoản chờ");
  const luc = new Date().toISOString();
  const nguoiXoa = w.q("SELECT p.staff_id AS id FROM stf_permission p WHERE p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL ORDER BY p.staff_id LIMIT 1")[0].id;
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), TC.id, luc, nguoiXoa, luc, nguoiXoa, luc, nguoiXoa);
  assert.equal(w.q("SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", TK.id)[0].n, 0, "xoá: phiên của TK đóng cùng lô");
  assert.deepEqual(w.q("SELECT nguon FROM pty_party_trash WHERE party_id IN (?, ?) AND restored_at IS NULL ORDER BY nguon", TK.party, HS.id).map((x) => x.nguon), ["HO_SO", "TAI_KHOAN"]);
  assert.deepEqual(w.q("SELECT id, active FROM v_pty_party_label WHERE id IN (?, ?, ?) ORDER BY id", TK.party, HS.id, HP.id).map((x) => x.active), [0, 0, 0], "xoá: nhãn hồ sơ (kể cả hồ sơ phụ) phải ngưng");
  assert.equal(w.q("SELECT count(*) AS n FROM v_pty_party_trash WHERE party_id = ?", HP.id)[0].n, 1, "xoá: hồ sơ phụ thuộc tập hồ sơ đã xoá");
}
/**
 * Vòng sửa 1 (soát m4; ruling 33(a)): lệnh SỔ TIỀN chạy SAU khi xoá (ADR-0165 Đ3 «mọi lệnh sổ tiền vẫn chạy»; hai route ở nhóm miễn SO_TIEN của bài quét ghi) — Kế toán tạo yêu cầu điều
 * chỉnh «HS còn giữ 10.000» trên đơn cũ, Quản trị duyệt ⇒ HS đã xoá có số dư khác 0 ở S2: hàng số dư của Sổ công nợ mang tên và MÃ HS. Tạo và duyệt đều sau lượt S1 (yêu cầu chờ duyệt
 * ở S1 sẽ hiện tên HS với ghế chỉ thấy yêu cầu chờ — Quản trị — rồi biến mất ở S2 vì đã duyệt, không vì lọc: phép giữ tên đỏ giả). Lệnh từ chối ⇒ bài đỏ ở bước này.
 */
export async function sauKhiXoa(w, cookie, f) {
  const ct = w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id;
  // Ruling 38 (T2-A): lệnh tạo yêu cầu điều chỉnh với bên ở Thùng rác nay 410, không ghi gì. Hồ sơ đã xoá mà có số dư khác 0 chỉ còn ở dữ liệu ĐUA / cũ ⇒ đặt một dòng sổ bằng tay
  // (phiếu + dòng nợ, khuôn src/thung-rac-ho-so-dieu-kien.test.ts) để bài quét vẫn canh hàng số dư của bên đã xoá (ruling 33(a)).
  await goi(w, "POST", "/api/ledger/adjustments", cookie.ACCOUNTING, {
    loai: "dieu_chinh", loaiDong: "HELD", orderId: f.donCu.id, benNo: HS.id, benDuocNo: ct, soTien: 10_000, lyDo: "Ghi bổ sung tiền HS còn giữ của đơn cũ",
  }, [410], "yêu cầu điều chỉnh HS sau khi xoá bị cổng hồ sơ đã xoá từ chối");
  const luc = new Date().toISOString();
  const phieu = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES (?, 'SETTLEMENT', ?, ?, ?, ?)").run(phieu, f.donCu.id, luc.slice(0, 10), luc, luc);
  w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at) VALUES (?, ?, ?, ?, 10000, 'HOA_HONG', ?, ?, ?)")
    .run(crypto.randomUUID(), phieu, HS.id, ct, f.donCu.id, luc, luc);
  assert.notDeepEqual(soDuTheoCap(w, HS.id), [], "sau khi xoá: HS có số dư khác 0");
}

// ---- Lượt gọi -------------------------------------------------------------------------------------------------------------------------------------------

async function luot(w, cookie, routes, f) {
  const kq = new Map();
  for (const k of routes) {
    for (const g of loiGoi(k, f)) {
      for (const ghe of CONG_KHAI.has(k) ? [KHACH] : TAT_CA_GHE) {
        const cau = [];
        w.cauSql = { add: (s) => cau.push(s) };
        const r = await w.call(g.method, g.duong, { headers: ghe === KHACH ? {} : { cookie: cookie[ghe] }, body: g.than });
        w.cauSql = null;
        const nguon = nguonDaDoc(cau);
        kq.set(`${k}|${g.bien}|${ghe}`, { k, bien: g.bien, ghe, duong: g.duong, ganHoSo: g.ganHoSo, status: r.status, text: r.text, json: r.json, docHs: nguon.length > 0, nguon });
      }
    }
  }
  return kq;
}

const la2xx = (s) => s >= 200 && s < 300;

/** Đăng ký các bài của phần `phan` (0-based). */
export async function kiemPhanHoSo(phan) {
  const batDau = Date.now();
  const routes = routeCuaPhan(phan);
  const nhan = `[hồ sơ — phần ${phan + 1}/${SO_PHAN}]`;
  const { w, cookie, f: nen } = await dungTheGioi();
  const ghe = await docGhe(w, cookie);
  const s0 = await luot(w, cookie, routes, { nen });
  const f = await gieoHoSoSeXoa(w, cookie, nen, ghe);
  const s1 = await luot(w, cookie, routes, f);
  await xoaHoSo(w, cookie[GHE_TOAN_QUYEN]);
  await sauKhiXoa(w, cookie, f);
  const s2 = await luot(w, cookie, routes, f);
  const gio = Date.now() - batDau;
  const laNgoai = (g) => g === KHACH || ghe[g].ngoai;

  /** Lỗi từng route ở S2; route thấy dấu ở S1 (lượt nhạy) kèm lớp đã thấy. */
  const loi = new Map();
  const ghiLoi = (k, s) => loi.set(k, [...(loi.get(k) ?? []), s]);
  const nhay = new Map();
  for (const [khoa, r2] of s2) {
    const { k, ghe: g, bien } = r2;
    const r1 = s1.get(khoa);
    const goc = s0.get(khoa)?.text;
    const ten = `${g}${bien ? ` (${bien})` : ""}`;
    const vet1 = vetMoi(r1.text, goc);
    if (vet1.length || (r1.ganHoSo && la2xx(r1.status))) nhay.set(k, new Set([...(nhay.get(k) ?? []), ...(vet1.length ? vet1 : ["mở thẳng"])]));
    const laTq = g === GHE_TOAN_QUYEN || (g === "ADMIN" && k === "GET /api/parties/thung-rac"); // ADR-0291 Đ1: Quản trị xem trang «Dữ liệu đã xoá» để «Xoá hẳn» (không có khối tài khoản)
    if (laTq && (TQ_DUOC_THAY_HO_SO[k] || (r2.ganHoSo && CHI_TIET_MO_THANG_HO_SO[k]))) continue;
    // Toàn quyền mở thẳng route khác (sổ, hạn mức, mức của một hồ sơ): được tên, mã, khỏi phép (b) — SĐT, email, giấy tờ vẫn kiểm.
    const tqMoThang = laTq && r2.ganHoSo;
    const ngoaiLe = NGOAI_LE_CO_CHU_Y_HO_SO[k];
    // Ruling 28: ngoại lệ «chỉ Toàn quyền» mà ghế khác đọc được (S1 hay S2) ⇒ đỏ — route phải lọc, không giữ tên cho ghế đó.
    const quanTriDuoc = g === "ADMIN" && k === "GET /api/orders/thung-rac"; // ADR-0288 Đ1: Quản trị xem khối đơn để «Xoá hẳn»
    if (ngoaiLe?.chiToanQuyen && !laTq && !quanTriDuoc && (la2xx(r1.status) || la2xx(r2.status))) ghiLoi(k, `${ten}: ngoại lệ chỉ Toàn quyền (ruling 28) mà ghế này nhận ${r1.status} / ${r2.status}`);
    // (a) dấu vết. Minor 1 của soát Task 6 phần 1 (ruling 29 chặt hai chiều): route có `giuTenBien` — biến thể KHÔNG kê không được dấu tên (ô chọn gộp chung route phải bỏ
    // người đã xoá); vòng sửa 1 Task 6 phần 2 (soát m6): biến thể không kê cũng không được MÃ, kể cả ghế nội bộ (ô chọn bỏ hẳn người đã xoá — không còn tên lẫn mã); biến thể kê theo
    // `dauVetDuocPhep` của route.
    const tenDuoc = !ngoaiLe?.giuTenBien || ngoaiLe.giuTenBien.includes(bien);
    const duoc = new Set(tqMoThang ? ["ten", "id"] : ngoaiLe && tenDuoc ? ["ten", ...(laNgoai(g) ? [] : ngoaiLe.dauVetDuocPhep)] : []);
    const vet2 = vetMoi(r2.text, goc);
    const lo = vet2.filter((l) => !duoc.has(l));
    if (lo.length) ghiLoi(k, `${ten}: thân có dấu ${lo.join(", ")}`);
    // (c) giữ tên trên dòng lịch sử (P2-1)
    const apGiuTen = ngoaiLe && ngoaiLe.giuTen !== false && (ngoaiLe.giuTenBien === undefined || ngoaiLe.giuTenBien.includes(bien));
    if (apGiuTen && vet1.includes("ten") && la2xx(r2.status) && !vet2.includes("ten")) ghiLoi(k, `${ten}: ngoại lệ giữ tên mà thân mất tên (P2-1)`);
    // (b) đường dẫn mở thẳng: ghế thấy bản ghi khi còn sống ⇒ 410; ghế không thấy ⇒ giữ mã cũ (không dò được bản ghi nào đã xoá).
    if (r2.ganHoSo && !ngoaiLe && !tqMoThang) {
      if (la2xx(r1.status) && r2.status !== 410) ghiLoi(k, `${ten}: đường dẫn của bản ghi đã xoá trả ${r2.status} (ghế này thấy khi còn sống — cần 410)`);
      if (!la2xx(r1.status) && r2.status !== r1.status) ghiLoi(k, `${ten}: mã đổi ${r1.status} → ${r2.status} sau khi xoá (ghế không được xem — dò được bản ghi đã xoá)`);
      if (r2.status === 410 && !isDeepStrictEqual(r2.json, { error: { code: "da_xoa", message: CAU_DA_XOA } })) ghiLoi(k, `${ten}: thân 410 khác câu chung «${CAU_DA_XOA}»: ${r2.text.slice(0, 120)}`);
    }
  }
  const s1Cua = (k) => [...s1.values()].filter((r) => r.k === k);
  const tuXep = routes.filter((k) => !nhay.has(k) && s1Cua(k).some((r) => la2xx(r.status)) && !s1Cua(k).some((r) => r.docHs));
  if (process.env.QUET_HO_SO_IN) {
    // Chỉ để người thi công dựng danh sách (không dùng trong bài): in kết quả thô của phần này.
    console.log(JSON.stringify({ phan, loi: Object.fromEntries([...loi].map(([k, v]) => [k, v.slice(0, 4)])), nhay: Object.fromEntries([...nhay].map(([k, v]) => [k, [...v]])), tuXep,
      chuaXep: routes.filter((k) => !nhay.has(k) && !tuXep.includes(k)).map((k) => [k, [...new Set(s1Cua(k).map((r) => r.status))], [...new Set(s1Cua(k).flatMap((r) => r.nguon))]]) }));
  }

  test(`${nhan} khung thử: gieo đủ, ${routes.length} route × ${TAT_CA_GHE.length} ghế × 3 lượt (${gio} ms)`, () => {
    assert.ok(routes.length > 0, "phần này không có route");
    // Không lượt nào có 500: route 500 ở S1 chưa bao giờ «thấy» bản ghi ⇒ S2 sạch cũng không chứng minh gì.
    for (const [ten, l] of [["S0", s0], ["S1", s1], ["S2", s2]]) for (const [, r] of l) assert.notEqual(r.status, 500, `${ten}: ${r.k}${r.bien ? ` (${r.bien})` : ""} — ${r.ghe}: 500 ${r.text.slice(0, 200)}`);
  });

  test(`${nhan} [tĩnh] nối dây: đúng ${SO_PHAN} tệp src/thung-rac-quet-ho-so-<n>.test.ts, tệp thứ n gọi đúng một lần kiemPhanHoSo(n−1)`, () => {
    assert.deepEqual(loiNoiDay(), []);
  });

  test(`${nhan} lượt nhạy: route ở PHAI_NHAY_HO_SO thấy dấu khi hồ sơ / tài khoản còn sống (gieo đủ)`, () => {
    const thieu = PHAI_NHAY_HO_SO.filter((k) => routes.includes(k) && !nhay.has(k));
    assert.deepEqual(thieu, [], "gieo không đủ: route này không thấy dấu ngay cả khi bản ghi còn sống — bài quét rỗng nghĩa");
  });

  test(`${nhan} hồ sơ / tài khoản đã xoá không lộ ở route đọc nào ngoài CHUA_LOC_HO_SO (SĐT, email, giấy tờ; tên ngoài dòng lịch sử; mã; đường dẫn mở thẳng)`, () => {
    const lo = [...loi.keys()].filter((k) => !CHUA_LOC_HO_SO.includes(k)).sort();
    assert.deepEqual(lo.map((k) => `${k}: ${loi.get(k).slice(0, 3).join(" | ")}`), []);
  });

  test(`${nhan} CHUA_LOC_HO_SO chỉ co lại: route có tên mà không còn lộ ⇒ đỏ («chưa lọc thừa»)`, () => {
    const thua = CHUA_LOC_HO_SO.filter((k) => routes.includes(k) && !loi.has(k));
    assert.deepEqual(thua, [], "route này đã lọc xong — bỏ khỏi CHUA_LOC_HO_SO");
  });

  test(`${nhan} CHUA_NHAY_HO_SO chỉ co lại (thấy dấu ở S1 ⇒ chuyển sang PHAI_NHAY_HO_SO); KHONG_VOI_TOI_HO_SO, KHONG_DOC_HO_SO không bao giờ thấy dấu`, () => {
    const daNhay = Object.keys(CHUA_NHAY_HO_SO).filter((k) => routes.includes(k) && nhay.has(k));
    assert.deepEqual(daNhay, [], "route này đã thấy dấu ở S1 — bỏ khỏi CHUA_NHAY_HO_SO, thêm vào PHAI_NHAY_HO_SO");
    const sai = [...Object.keys(KHONG_VOI_TOI_HO_SO), ...Object.keys(KHONG_DOC_HO_SO)].filter((k) => routes.includes(k) && nhay.has(k));
    assert.deepEqual(sai, [], "route ghi «không với tới» / «không đọc hồ sơ» mà thấy dấu ở S1 — lý do sai");
  });

  test(`${nhan} cổng đủ danh sách: mọi route quét được xếp — thấy dấu ở S1 và có tên ở PHAI_NHAY_HO_SO (${[...nhay.keys()].length}), máy tự xếp «không đọc hồ sơ» (${tuXep.length}: có ghế 2xx ở S1, mọi câu SQL trừ câu nền không nhắc ${NGUON_HO_SO.size} bảng / view nguồn hồ sơ), hoặc có tên ở CHUA_NHAY_HO_SO / KHONG_DOC_HO_SO / KHONG_VOI_TOI_HO_SO`, () => {
    const nhayChuaTen = routes.filter((k) => nhay.has(k) && !PHAI_NHAY_HO_SO.includes(k));
    assert.deepEqual(nhayChuaTen, [], "route thấy dấu ở S1 mà chưa có tên ở PHAI_NHAY_HO_SO — thêm vào (chống bỏ gieo)");
    const coTen = (k) => CHUA_NHAY_HO_SO[k] !== undefined || KHONG_DOC_HO_SO[k] !== undefined || KHONG_VOI_TOI_HO_SO[k] !== undefined || TRANG_THUNG_RAC_HO_SO[k] !== undefined;
    const chuaXep = routes.filter((k) => !nhay.has(k) && !tuXep.includes(k) && !coTen(k));
    assert.deepEqual(chuaXep, [], "route chưa được xếp: đọc hồ sơ mà gieo chưa tới ⇒ gieo cho route thấy dấu ở S1 (rồi PHAI_NHAY_HO_SO) hoặc ghi CHUA_NHAY_HO_SO kèm cần gieo gì; chắc chắn không đọc hồ sơ ⇒ KHONG_DOC_HO_SO kèm lý do");
    const thua = Object.keys(KHONG_DOC_HO_SO).filter((k) => routes.includes(k) && tuXep.includes(k));
    assert.deepEqual(thua, [], "KHONG_DOC_HO_SO thừa: máy đã tự xếp route này — bỏ dòng ghi tay");
    // Vòng sửa 1 (soát Minor 3): hai danh sách ghi tay kia cũng không được giữ route máy đã tự xếp «không đọc hồ sơ».
    const thuaKhac = [...Object.keys(KHONG_VOI_TOI_HO_SO), ...Object.keys(CHUA_NHAY_HO_SO)].filter((k) => routes.includes(k) && tuXep.includes(k));
    assert.deepEqual(thuaKhac, [], "KHONG_VOI_TOI_HO_SO / CHUA_NHAY_HO_SO thừa: máy đã tự xếp route này «không đọc hồ sơ» — bỏ dòng ghi tay");
  });

  test(`${nhan} trang Thùng rác (TRANG_THUNG_RAC_HO_SO): Toàn quyền thấy bản ghi vừa xoá ở S2, ghế khác 403 ở S1 và S2; không «nhạy» ở S1`, () => {
    const loiTrang = [];
    for (const k of Object.keys(TRANG_THUNG_RAC_HO_SO).filter((x) => routes.includes(x))) {
      if (TQ_DUOC_THAY_HO_SO[k] === undefined) loiTrang.push(`${k}: thiếu ở TQ_DUOC_THAY_HO_SO`);
      if (nhay.has(k)) loiTrang.push(`${k}: thấy dấu ở S1 (trang Thùng rác phải rỗng trước khi xoá)`);
      for (const [lt, l] of [["S1", s1], ["S2", s2]]) {
        for (const r of [...l.values()].filter((x) => x.k === k)) {
          if (r.ghe === GHE_TOAN_QUYEN) {
            if (lt === "S2" && !vetMoi(r.text, s0.get(`${k}|${r.bien}|${r.ghe}`)?.text).includes("ten")) loiTrang.push(`${k}${r.bien ? ` (${r.bien})` : ""}: Toàn quyền không thấy bản ghi vừa xoá ở S2`);
          } else if (r.status !== (r.ghe === "ADMIN" && k !== "GET /api/staff/thung-rac" ? 200 : 403)) loiTrang.push(`${k}: ${lt} ghế ${r.ghe} nhận ${r.status} (phải 403; Quản trị 200 để «Xoá hẳn», ADR-0291)`);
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
  test("[tĩnh hồ sơ] chia phần: mọi route quét ở ĐÚNG một phần, không phần rỗng; ô quyền đọc tĩnh phủ đủ mọi route quét", () => {
    const phan = Array.from({ length: SO_PHAN }, (_, i) => routeCuaPhan(i));
    assert.ok(phan.every((p) => p.length > 0), "có phần rỗng");
    const gop = phan.flat().sort();
    assert.deepEqual(gop, [...ROUTE_QUET].sort(), "hợp các phần ≠ toàn bộ route quét");
    assert.equal(new Set(gop).size, gop.length, "một route ở hai phần");
    assert.deepEqual(ROUTE_QUET.filter((k) => !QUYEN_ROUTE.has(k)), [], "route quét không đọc được ô quyền (khai route theo khuôn lạ?)");
    assert.ok(CONG_KHAI.size >= 5 && CONG_KHAI.has("GET /ve/:token") && !CONG_KHAI.has("GET /api/parties"), "tập route công khai");
  });
  test("[tĩnh hồ sơ] dấu riêng: tên không có chữ a–f, số không chứa dãy từng làm bài khác đỏ giả, không trùng nhau; mẫu SĐT nhận dấu cách / chấm / gạch / ngoặc / +84; so số lần với S0", () => {
    for (const b of [TK, HS, HP]) {
      assert.match(b.dau, /^[g-zG-Z]{5,}$/);
      assert.ok(b.ten.includes(b.dau), "dấu tên có trong tên");
      for (const so of [b.sdt, b.giayTo]) for (const cam of DAY_SO_CAM) assert.ok(!so.includes(cam), `${so} chứa ${cam}`);
    }
    const so = [TK, HS, HP].flatMap((b) => [b.sdt, b.giayTo]);
    assert.equal(new Set(so).size, so.length);
    assert.equal(new Set([TK, HS, HP].map((b) => b.dau.toLowerCase())).size, 3);
    const sdt = mauSdt(TK.sdt);
    for (const s of ["0648352961", "0648 352 961", "+84648352961", "+84 648.352.961", "(+84) 648352961", "84-648-352-961", "0648-352-961", "(0648) 352 961",
      // Soát lại Task 4 (nhỏ B): số 0 đầu theo sau là dấu ngăn, và «(0)» chen sau mã nước.
      "0 648 352 961", "0-648-352-961", "(0) 648 352 961", "+84 (0) 648 352 961", "+84(0)648352961", "84 (0) 648-352-961", "(+84) 0648 352 961"]) assert.equal(demKhop(sdt, `"${s}"`), 1, s);
    for (const s of ["10648352961", "06483529612"]) assert.equal(demKhop(sdt, s), 0, s);
    // Chữ tìm vọng lại ở S0 không che bản ghi thật ở S2 (soát Minor 1).
    assert.deepEqual(vetMoi(`{"q":"${HS.sdt}","r":[{"ten":"${HS.ten}","p":"${HS.sdt}"}]}`, `{"q":"${HS.sdt}","r":[]}`).sort(), ["pii", "ten"]);
    assert.deepEqual(vetMoi(`{"q":"${HS.sdt}","r":[]}`, `{"q":"${HS.sdt}","r":[]}`), []);
  });
  const bangNguon = [...NGUON_HO_SO].filter((x) => !x.startsWith("v_")).sort();
  test(`[tĩnh hồ sơ] nguồn dữ liệu hồ sơ tính từ lược đồ: ${bangNguon.length} bảng (${bangNguon.join(", ")}) + ${NGUON_HO_SO.size - bangNguon.length} view; câu nền mỗi yêu cầu bỏ đúng một lần`, () => {
    for (const t of ["pty_party", "pty_person", "pty_contact_point", "pty_person_document", "pty_bank_account", "staff", "v_pty_party_label", "v_stf_staff_label"]) assert.ok(NGUON_HO_SO.has(t), `${t} phải thuộc nguồn hồ sơ`);
    for (const t of Object.keys(BANG_DANH_MUC_HO_SO)) assert.ok(!NGUON_HO_SO.has(t), `${t} là danh mục`);
    const db = openDb();
    try {
      for (const t of [...Object.keys(BANG_DANH_MUC_HO_SO), ...Object.keys(BANG_THEM_HO_SO)]) assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t), `${t}: không còn bảng`);
      for (const t of Object.keys(BANG_DANH_MUC_HO_SO)) assert.ok(db.prepare("SELECT name FROM pragma_table_info(?)").all(t).some((c) => c.name === "code"), `${t}: danh mục phải có cột code`);
    } finally {
      db.close();
    }
    const nen = "SELECT s.id, s.phone FROM staff s LEFT JOIN v_pty_party_label pl ON pl.id = s.party_id WHERE s.id = ?1";
    assert.equal(cauDocHoSo([nen, "SELECT * FROM mnt_setting"]), false, "chỉ câu nền ⇒ không đọc hồ sơ");
    assert.equal(cauDocHoSo([nen, nen]), true, "câu nền chạy lần hai (đọc người khác) ⇒ đọc hồ sơ");
    assert.equal(cauDocHoSo(["SELECT label FROM v_stf_staff_label WHERE id = ?1"]), true);
    assert.equal(cauDocHoSo(["SELECT code, name FROM catalog_item"]), false);
  });
  test("[tĩnh hồ sơ] danh sách: tên là route quét có thật, có lý do; một route ở tối đa một nhóm xếp; CHUA_LOC_HO_SO không trùng; tham số riêng chỉ cho route có tham số", () => {
    for (const [ten, ds] of [["CHUA_LOC_HO_SO", CHUA_LOC_HO_SO], ["NGOAI_LE_CO_CHU_Y_HO_SO", Object.keys(NGOAI_LE_CO_CHU_Y_HO_SO)], ["TQ_DUOC_THAY_HO_SO", Object.keys(TQ_DUOC_THAY_HO_SO)],
      ["PHAI_NHAY_HO_SO", PHAI_NHAY_HO_SO], ["CHUA_NHAY_HO_SO", Object.keys(CHUA_NHAY_HO_SO)], ["KHONG_DOC_HO_SO", Object.keys(KHONG_DOC_HO_SO)], ["KHONG_VOI_TOI_HO_SO", Object.keys(KHONG_VOI_TOI_HO_SO)],
      ["THAM_SO_HO_SO", Object.keys(THAM_SO_HO_SO)], ["TRUY_VAN_HO_SO", Object.keys(TRUY_VAN_HO_SO)], ["CHI_TIET_MO_THANG_HO_SO", Object.keys(CHI_TIET_MO_THANG_HO_SO)],
      ["TRANG_THUNG_RAC_HO_SO", Object.keys(TRANG_THUNG_RAC_HO_SO)]]) {
      assert.deepEqual(ds.filter((k) => !ROUTE_QUET.includes(k)), [], `${ten}: tên không phải route quét`);
    }
    assert.equal(new Set(CHUA_LOC_HO_SO).size, CHUA_LOC_HO_SO.length, "CHUA_LOC_HO_SO có tên trùng");
    assert.ok(Object.keys(THAM_SO_HO_SO).every((k) => k.includes(":")) && Object.keys(TRUY_VAN_HO_SO).every((k) => !k.includes(":")));
    for (const [k, v] of Object.entries(NGOAI_LE_CO_CHU_Y_HO_SO)) {
      assert.ok(typeof v.lyDo === "string" && v.lyDo.length > 10, `${k}: thiếu lý do`);
      assert.ok(v.giuTen === undefined || typeof v.giuTen === "boolean", `${k}: giuTen sai dạng`);
      assert.ok(v.chiToanQuyen === undefined || v.chiToanQuyen === true, `${k}: chiToanQuyen chỉ nhận true (ruling 28)`);
      // `giuTenBien` (Task 6): phép (c) chỉ áp các biến thể kê tên — mảng KHÔNG rỗng, mỗi biến thể là biến thể có thật của route (truy vấn Phần 1 / Phần 2), không thì phép (c) mất lặng lẽ.
      if (v.giuTenBien !== undefined) {
        const coThat = Object.keys({ ...TRUY_VAN[k], ...TRUY_VAN_HO_SO[k] });
        assert.ok(Array.isArray(v.giuTenBien) && v.giuTenBien.length > 0 && v.giuTenBien.every((b) => coThat.includes(b)), `${k}: giuTenBien phải kê biến thể có thật (${coThat.join(", ")})`);
      }
      assert.ok(Array.isArray(v.dauVetDuocPhep) && v.dauVetDuocPhep.every((d) => d === "id"), `${k}: chỉ «id» được thêm vào dấu được phép (SĐT, email, giấy tờ không bao giờ)`);
    }
    for (const [k, v] of Object.entries({ ...TQ_DUOC_THAY_HO_SO, ...CHUA_NHAY_HO_SO, ...KHONG_DOC_HO_SO, ...KHONG_VOI_TOI_HO_SO })) assert.ok(typeof v === "string" && v.length > 10, `${k}: thiếu lý do`);
    const nhom = [PHAI_NHAY_HO_SO, Object.keys(CHUA_NHAY_HO_SO), Object.keys(KHONG_DOC_HO_SO), Object.keys(KHONG_VOI_TOI_HO_SO), Object.keys(TRANG_THUNG_RAC_HO_SO)].flat();
    assert.equal(new Set(nhom).size, nhom.length, "một route ở hai nhóm PHAI_NHAY_HO_SO / CHUA_NHAY_HO_SO / KHONG_DOC_HO_SO / KHONG_VOI_TOI_HO_SO / TRANG_THUNG_RAC_HO_SO");
    // Trang Thùng rác: đúng hai route của Task 3, cả hai ở TQ_DUOC_THAY_HO_SO (tập cố định — thêm route = sửa bài có chủ đích).
    assert.deepEqual(Object.keys(TRANG_THUNG_RAC_HO_SO).sort(), ["GET /api/parties/thung-rac", "GET /api/staff/thung-rac"]);
    for (const k of Object.keys(TRANG_THUNG_RAC_HO_SO)) assert.ok(TQ_DUOC_THAY_HO_SO[k] !== undefined, `${k}: phải có tên ở TQ_DUOC_THAY_HO_SO`);
    assert.ok(ROUTE_QUET.length >= 230, `chống bài rỗng: chỉ ${ROUTE_QUET.length} route quét`);
    // Chi tiết mở thẳng (Toàn quyền miễn SĐT / email / giấy tờ): mỗi route có dòng `ganHoSo` ở THAM_SO_HO_SO.
    const fThu = { tk: true, giayToHs: GIA };
    for (const k of Object.keys(CHI_TIET_MO_THANG_HO_SO)) {
      assert.ok(THAM_SO_HO_SO[k] && THAM_SO_HO_SO[k](fThu).length > 0 && THAM_SO_HO_SO[k](fThu).every((t) => t.ganHoSo), `${k}: chi tiết mở thẳng phải là đường dẫn ganHoSo`);
    }
    // Trần số mục (vòng sửa 1, soát Minor 3; khuôn TRAN_CON_LO của Phần 1): hai danh sách tạm chỉ được ngắn đi — số trong bài chỉ được hạ. Số mục PHẢI BẰNG trần (Task 4
    // Bước 2 vòng sửa 1, người điều phối): mục rời danh sách mà không hạ trần cùng lần lưu ⇒ đỏ, không để chỗ trống cho mục mới chui vào sau.
    assert.equal(CHUA_LOC_HO_SO.length, TRAN_CHUA_LOC_HO_SO,
      `CHUA_LOC_HO_SO ${CHUA_LOC_HO_SO.length} mục ≠ trần ${TRAN_CHUA_LOC_HO_SO} — gỡ mục (đã lọc) thì hạ TRAN_CHUA_LOC_HO_SO trong CÙNG lần lưu`);
    assert.ok(TRAN_CHUA_LOC_HO_SO <= 18, `TRAN_CHUA_LOC_HO_SO ${TRAN_CHUA_LOC_HO_SO} chỉ được hạ (18 lúc lưu vòng sửa 1 của Task 4)`);
    assert.equal(Object.keys(CHUA_NHAY_HO_SO).length, TRAN_CHUA_NHAY_HO_SO,
      `CHUA_NHAY_HO_SO ${Object.keys(CHUA_NHAY_HO_SO).length} mục ≠ trần ${TRAN_CHUA_NHAY_HO_SO} — gỡ mục (đã gieo tới / đã xếp) thì hạ TRAN_CHUA_NHAY_HO_SO trong CÙNG lần lưu`);
    assert.ok(TRAN_CHUA_NHAY_HO_SO <= 72, `TRAN_CHUA_NHAY_HO_SO ${TRAN_CHUA_NHAY_HO_SO} chỉ được hạ (72 lúc lưu vòng sửa 1 của Task 4)`);
  });
}
