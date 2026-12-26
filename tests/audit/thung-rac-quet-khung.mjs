// BÀI QUÉT ĐƯỜNG ĐỌC CỦA ĐƠN ĐÃ XOÁ (ADR-0238 Đ1 + tiêu chí 4; ADR-0164 Đ3 cô lập, Đ4 «bộ quét mới gọi mọi route đọc theo từng vai»; ADR-0165 Đ2 số nào đổi, Đ3 sổ giữ dòng).
// Kế hoạch 2026-12-01 Phần 1, Task 4. Phần CHUNG (dữ liệu, luật, dựng khung thử) — SO_PHAN tệp mỏng src/thung-rac-quet-duong-doc-<n>.test.ts, tệp thứ n gọi `kiemPhan(n−1)`; mỗi phần
// tự dựng CSDL thử, gieo, rồi gọi đúng phần route của mình (khuôn tests/audit/muc-hien-mo-duoc-khung.mjs). Đặt ở tests/audit/ vì nhập khung thử .mjs và node:*.
//
// CÁCH QUÉT (mỗi phần, CÙNG một CSDL thử — khung tests/audit/harness.mjs, cả ứng dụng thật):
//   1. Gieo nền (ghế, tổ chức, hạn mức Trả sau, danh mục — kể cả hai dịch vụ vé Tour Đảo ZV1 «Có vé», ZV2 —, phiếu hỗ trợ, chuyến «Kết thúc gián đoạn» chưa có khách) + ĐƠN ĐỐI CHỨNG
//      Y còn sống (dấu «Ykw», cùng khuôn X1). Mọi phiên đăng nhập có trước S0.
//   2. Lượt S0, rồi S0′ ngay sau: mọi (route, ghế, biến thể) không có tên ở KHAC_HOP_LE phải S0 == S0′ (kiểm cách chuẩn hoá; bắt route tự đổi giữa hai lần gọi).
//   3. Gieo các đơn SẼ XOÁ (dấu «Zq7»; X1 đủ mặt: bên đặt là tổ chức ghế Đối tác quản lý + Trả sau + dịch vụ nhập tay riêng + khoản thu + hành khách trên chuyến đã kết thúc của ghế
//      Tài xế + Hướng dẫn viên phụ trách + Bán hàng phụ trách + ảnh bàn giao đã lưu và ảnh tải dở; X2 nháp; X3 chờ nhận, chưa có Bán hàng phụ trách; X4 nháp chờ văn phòng; X5 nháp
//      thành viên chờ người quản lý; X7 có chặng đón chưa lên chuyến — chặng đó vừa bị gián đoạn trên chuyến xe hỏng — và dịch vụ vé Tour Đảo ZV2; X6 đơn cũ chưa có bản chụp thương mại;
//      X8, X9 sổ của Task 5; X10 giữ hai vé ZV1, đã tạo đường dẫn cho khách, một vé đã quét «đã dùng»; X11, X12 bên đặt là tổ chức riêng, chụp ba dòng mức: mức theo loại và gắn
//      loại (X11), gắn đối tác (X12) — Task 5b; X13 theo luật sổ mới (dấu 1): có hai số của khách, tiền mặt Hướng dẫn viên báo thu còn chờ Kế toán, X14 cùng luật đã qua bước chốt — ADR-0283, 0284, 0287; một lần Từ chối của ghế Hướng dẫn viên trên X3 — Task 5b). Lượt S1 = lượt NHẠY: (route, ghế) nào thấy X khi X còn sống — route ở
//      PHAI_NHAY không thấy thì đỏ «gieo không đủ».
//   4. Xoá (X1, X3, X6–X13 qua route thật của Toàn quyền — X10 trả vé qua Kho vé trước; nháp chèn thẳng dòng Thùng rác — Toàn quyền nhận 404 với nháp người khác, ADR-0135 Đ2). Lượt S2.
//   Biến thể mỗi route: route không tham số gọi thêm `?q=Zq7` (tìm theo tên khách — biết trước khi gieo nên so được ba lượt), `?q=<mã đơn X1>` (chỉ S1 / S2, chỉ quét dấu vết) và các chuỗi
//   ở TRUY_VAN; route gắn đơn gọi với TỪNG đơn đã xoá; route công khai gọi một lần, không phiên.
//   ĐỎ khi (route, ghế) sau khi xoá:
//   (a) DẤU VẾT: thân chứa mã đơn / id của đơn đã xoá, hoặc dấu «Zq7» (tên khách, tên hành khách, tên dịch vụ riêng) — chỉ tính dấu KHÔNG có trong thân S0 của cùng lời gọi (dấu
//       có sẵn từ trước khi đơn tồn tại = chữ tìm được vọng lại, không phải đơn);
//   (b) SỐ: route không mang tham số gắn đơn — thân S2 (đã chuẩn hoá: bỏ dấu thời gian ISO có giờ) khác S0′ ⇒ số đếm / số tiền / danh sách còn tính đơn đã xoá;
//   (c) ĐƯỜNG DẪN GẮN ĐƠN (tham số là đơn đã xoá hoặc dòng con của nó): ghế thấy đơn khi còn sống ⇒ 410 «Dữ liệu này đã bị xoá»; ghế không thấy ⇒ giữ đúng mã cũ (không dò được);
//   NGOAI_LE_CO_CHU_Y: route vẫn quét, dấu vết hẹp hơn (mã đơn / id chỉ cho ghế nội bộ có tên trong `dauVetDuocPhep`; «Zq7» không bao giờ; ghế Đối tác, Tài xế đối tác không bao giờ
//       nhận mã đơn / id), `soDuocDoi` bỏ phép (b). Ngoại lệ GIỮ DÒNG (`giuDong`, mặc định `dauVetDuocPhep` khác rỗng — sổ; chuyến đã kết thúc có dòng hành khách — không
//       mã đơn): (route, ghế) nào hiện dấu vết X ở S1 mà S2 trả 2xx thì thân phải có chữ «Đơn đã xoá» ở chỗ tên; ngoại lệ CHỈ GIỮ SỐ (`dauVetDuocPhep` rỗng, không `giuDong` — Trả
//       sau C2, kho vé, danh sách chuyến): dòng của đơn phải rời danh sách, số được giữ.
//   Ghế Toàn quyền (thứ 12): danh sách / số đếm theo đúng (a)(b); đường dẫn gắn đơn và hai trang của Toàn quyền (`/api/orders/thung-rac`, `/api/audit`) được thấy đơn
//   (chi tiết đơn kèm `daXoa: true` — bài riêng ở phần chứa `GET /api/orders/:id`).
//   SO_GIU_NGUYEN: số Trả sau (chủ chọn C2) và Sổ công nợ phải S2 == S1 — khác nghĩa với `soDuocDoi` («được khác lượt TRƯỚC KHI GIEO»).
//   CHUA_LOC_DON: route còn lộ — CHỈ CO LẠI (route có tên mà không còn lộ ⇒ đỏ «chưa lọc thừa»); hết Task 6 phải rỗng.
//   CỔNG ĐỦ DANH SÁCH: mọi route quét phải được XẾP — thấy đơn ở S1; hoặc máy tự xếp «không đọc đơn» (có ghế 2xx ở S1 và mọi câu SQL các lời gọi S1 đã chạy — ghi bằng cách bọc
//   `env.DB` — không nhắc NGUON_DON: bảng có cột trỏ đơn, bảng tới được qua khoá ngoại, view đọc chúng, tính từ lược đồ); hoặc có tên ở PHAI_NHAY / CHUA_NHAY / KHONG_VOI_TOI /
//   KHONG_DOC_DON / TRANG_TOAN_QUYEN. Chưa xếp ⇒ đỏ.
//   Giới hạn của cách tự xếp: chỉ thấy NHÁNH đã chạy ở S1 — câu đọc đơn nằm ở nhánh chưa chạy (tham số khác, dữ liệu chưa gieo) thì máy không thấy.
//
// DẤU VẾT KHÔNG GỒM MÃ CHẶNG (`legId`, Task 6 vòng sửa 1, m3): chuyến đã kết thúc giữ suất của đơn đã xoá (ADR-0164 Đ3) và suất mang `legId` — mã mờ của dòng chặng, không mang tên,
// mã đơn hay số của đơn; không route ĐỌC nào nhận `legId` làm tham số (danh sách THAM_SO), route GHI nhận chặng của đơn đã xoá trả 410 (bài src/modules/van-chuyen/xep-don-da-xoa.test.ts).
// Coi `legId` là dấu vết thì phải bỏ cả suất — trái «giữ số khách». Mã chặng của đơn đã xoá vẫn rời lịch (DANH_SACH_ROI_DI) và cứu hộ (số so với S0′).
// GIỚI HẠN (ghi để người sau biết bài KHÔNG phủ gì; máy ghi ở KHONG_VOI_TOI — CHUA_NHAY, route đọc dữ liệu đơn mà chưa thấy đơn ở S1, đã rỗng từ Task 5b): tham số ghi «giả» ở THAM_SO là mã không có
// thật (route trả 404 với mọi ghế); route trả 503 / 426 vì khung thử tắt Face ID / Bảng tin; `POST /api/ve/quet` không quét ở đây (có nhánh ghi — bài riêng src/thung-rac-ve.test.ts,
// cùng Trọng tâm soát 3 và cấp bù). Task 5 đã gieo (X1 khoản nộp, yêu cầu điều chỉnh, tự ghi; X3 ảnh biên lai, khoản lùi về tháng trước; X8 đơn huỷ cũ giữ cọc; X9 đơn đã giao có phân
// định; tin thủ công thật); Task 6 gieo vé (X10, X7), ảnh bàn giao (X1), chuyến gián đoạn (X7). Task 5b (chủ C7 «theo khuyến nghị cả bốn»): số lần Từ chối, khoá «đã chụp» của ba dòng
// mức (X11, X12) và số lượt quét theo người GIỮ đơn đã xoá — ngoại lệ có chủ ý, hai thứ đầu so S2 == S1 (SO_GIU_NGUYEN); CHUA_NHAY rỗng.
// Bộ xếp «đọc đơn» (NGUON_DON, tính từ lược đồ) KHÔNG tự bắt bảng trỏ đơn ĐA HÌNH — cột `target_id` TEXT không khoá ngoại, mang mã của bản ghi đích theo cột loại
// (`audit_log.target_id` — migrations 0005 / 0007; `pty_verification.target_id`, `pty_attachment_link.target_id` — 0103 / 0104): không khoá ngoại, không tên «order_id» ⇒ một route
// chỉ đọc đơn qua những cột đó sẽ bị máy xếp «không đọc đơn» nếu không có tên ở danh sách (dựa vào kỷ luật + soát; Task 8, điểm hoãn từ soát Task 4).
// Task 6 KHÔNG gieo (máy tự xếp «không đọc đơn» — đã đọc mã: câu SQL của nhánh có dòng cũng không chạm nguồn đơn): đề nghị chuyển khách (`de-nghi`, `de-nghi-cua-toi` — chỉ chuyến,
// điểm, số khách) và bảng kê chi phí xe (`chi-phi` — chuyến, dòng chi phí). Tài xế đối tác không lái chuyến nào được gieo: suất của đơn đã xoá không mang mã đơn ở hàm dựng chung
// (`suatChuyenDto`) nên DTO mọi tài xế đều thiếu mã — bài quét chỉ chứng thực qua ghế Tài xế công ty.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import * as esbuild from "esbuild";
import { loiTraMaDon, openDb, ROOT, seedStaff, truocMocBd1, world } from "./harness.mjs";
import { gieoMocXep } from "./gieo-vc.mjs";
import { KHONG_CHAM_DON, MIEN_CONG_DON_DA_XOA, ROUTE_CHI_DOC, TRA_DON_CON_LO, TRA_MA_DON, TRAN_CON_LO } from "./thung-rac-route-ghi-ds.mjs";
import { CAU_DA_XOA } from "../../src/shared/thung-rac.ts";

export const SO_PHAN = 2;

// ---- Ghế ------------------------------------------------------------------------------------------------------------------------------------------------

/**
 * Mười một ghế của kế hoạch (nguyên văn) + ghế LAI (vòng sửa 1 Task 5 — người soát: tài khoản Bán hàng + Đối tác kiểu cũ vào được màn của Bán hàng mà luật «có quyền Đối tác là áp»
 * cấm nhận mã đơn đã xoá; ghế này bắt lớp lộ đó ở mọi route) + Toàn quyền.
 */
export const GHE_LAI = "SALES+PARTNER (tài khoản lai)";
export const GHE = ["SALES chủ đơn", "SALES phụ trách (isSalesOwner)", "SALES_MANAGER", "ACCOUNTING", "ADMIN", "FIELD được giao", "PARTNER bên đặt + người quản lý tổ chức", "DRIVER của chuyến", "DRIVER_PARTNER", "HR", "INTERN", GHE_LAI];
export const GHE_TOAN_QUYEN = "SUPER_ADMIN";
const idCua = (n) => `0d238400-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Định nghĩa ghế: tài khoản thật (mã, quyền, vai trò hồ sơ). `ngoai`: ghế bên ngoài (Đối tác, Tài xế đối tác) — không bao giờ nhận mã đơn / id của đơn đã xoá (ADR-0165 Đ3). */
const DINH_NGHIA = {
  "SALES chủ đơn": { id: idCua(1), perms: ["SALES"], ten: "An Chủ Đơn" },
  "SALES phụ trách (isSalesOwner)": { id: idCua(2), perms: ["SALES"], ten: "Bình Phụ Trách" },
  SALES_MANAGER: { id: idCua(3), perms: ["SALES", "SALES_MANAGER"], vai: "SALES_MANAGER", ten: "Chi Quản Lý" },
  ACCOUNTING: { id: idCua(4), perms: ["ACCOUNTING"], ten: "Dung Kế Toán" },
  ADMIN: { id: idCua(5), perms: ["ADMIN"], ten: "Em Quản Trị" },
  "FIELD được giao": { id: idCua(6), perms: ["FIELD"], ten: "Giang Hướng Dẫn" },
  "PARTNER bên đặt + người quản lý tổ chức": { id: idCua(7), perms: ["PARTNER"], ten: "Hà Lễ Tân", ngoai: true },
  "DRIVER của chuyến": { id: idCua(8), perms: ["DRIVER"], vai: "DRIVER_INTERNAL", ten: "Khoa Tài Xế" },
  DRIVER_PARTNER: { id: idCua(9), perms: ["DRIVER_PARTNER"], vai: "DRIVER_EXTERNAL", ten: "Long Tài Xế Ngoài", ngoai: true },
  HR: { id: idCua(10), perms: ["HR"], ten: "Mai Nhân Sự" },
  INTERN: { id: idCua(11), perms: ["INTERN"], ten: "Nam Thực Tập" },
  [GHE_TOAN_QUYEN]: { id: idCua(12), perms: ["SUPER_ADMIN"], ten: "Oanh Toàn Quyền" },
  // Tài khoản lai kiểu cũ (ADR-0083 1c — chỉ còn trong dữ liệu cũ; ADR-0185): giữ quyền Đối tác ⇒ là ghế BÊN NGOÀI với luật dấu vết (ADR-0165 Đ3 «có quyền Đối tác là áp»).
  [GHE_LAI]: { id: idCua(13), perms: ["SALES", "PARTNER"], ten: "Quang Tài Khoản Lai", ngoai: true },
};
const LA_NGOAI = (ghe) => ghe === KHACH || DINH_NGHIA[ghe].ngoai === true;
const TAT_CA_GHE = [...GHE, GHE_TOAN_QUYEN];
/** Người chưa đăng nhập — ghế duy nhất của route công khai. */
export const KHACH = "Khách (chưa đăng nhập)";
const G = Object.fromEntries(Object.entries(DINH_NGHIA).map(([k, v]) => [k, v.id]));
const CHU = G["SALES chủ đơn"];
const PHU_TRACH = G["SALES phụ trách (isSalesOwner)"];
const HDV = G["FIELD được giao"];
const DOI_TAC = G["PARTNER bên đặt + người quản lý tổ chức"];
const TAI_XE = G["DRIVER của chuyến"];
const TQ = G[GHE_TOAN_QUYEN];
const LAI = G[GHE_LAI];
const KE_TOAN = G.ACCOUNTING;
const QUAN_TRI = G.ADMIN;
/** Thành viên của tổ chức (không phải ghế): lập nháp tư cách thành viên cho X5. */
const THANH_VIEN = idCua(20);
const TO_CHUC = "0d238400-0000-4000-8000-0000000000a1";
/** Hai tổ chức riêng của X11, X12 (Task 5b): cùng một loại đối tác mới; ba dòng mức của riêng chúng — không đơn nào khác chụp. Tổ chức «gắn riêng» là bên đặt của X12. */
const TO_CHUC_MUC = "0d238400-0000-4000-8000-0000000000a2";
const TO_CHUC_GAN_RIENG = "0d238400-0000-4000-8000-0000000000a3";
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (migration 0010)
const AT = "2026-10-01T00:00:00.000Z";
/** Mã giả (không có thật) cho tham số chưa gieo được đối tượng. */
const GIA = "0d238400-0000-4000-8000-0000000000ff";

// ---- Danh sách chờ (chỉ co lại) / ngoại lệ có chủ ý / khác hợp lệ -------------------------------------------------------------------------------------------

/** Route CÒN LỘ đơn đã xoá (dấu vết hoặc số). Chỉ co lại: route có tên mà không còn lộ ⇒ đỏ. Task 5 (tiền, biên nhận, phụ trách, hỗ trợ, thông báo), Task 6 (vận chuyển, vé, ảnh). */
export const CHUA_LOC_DON = [
  // Task 5 xong (1/12): tiền, biên nhận, phụ trách, hỗ trợ, thông báo — các route đó chuyển sang PHAI_NHAY (bài quét đỏ nếu gieo thôi tới).
  // Task 6 xong (1/12): vận chuyển (tên + mã đơn trên chuyến đã kết thúc thay bằng «Đơn đã xoá», lịch bỏ chặng của đơn đã xoá, xe của đơn 410), vé điện tử (vé của đơn 410), ảnh bàn
  // giao (410) — các route sang PHAI_NHAY. Danh sách RỖNG; bài «CHUA_LOC_DON rỗng» giữ nó rỗng.
];

/**
 * Ngoại lệ CÓ CHỦ Ý (ADR-0165 Đ2–Đ3, ADR-0164 Đ3, chủ chọn C2): từng route, không dùng mẫu. Vẫn bị quét với tập dấu vết hẹp hơn.
 * `dauVetDuocPhep`: dấu ghế NỘI BỘ được thấy (mã đơn, id); «Zq7» (tên khách, hành khách, dịch vụ riêng) không bao giờ; ghế bên ngoài không bao giờ thấy mã đơn / id.
 * `giuDong` (mặc định = `dauVetDuocPhep` khác rỗng): ngoại lệ GIỮ DÒNG — (route, ghế) hiện dấu vết ở S1 mà S2 trả 2xx thì thân phải có «Đơn đã xoá» (Task 6: chuyến giữ dòng
 *   hành khách mà không mã đơn ⇒ `dauVetDuocPhep` rỗng, `giuDong: true`).
 * `soDuocDoi`: số được khác lượt TRƯỚC KHI GIEO (sổ / Trả sau giữ tiền của đơn đã xoá; chuyến sinh sau lượt đó) — bỏ phép so (b). «Số giữ nguyên khi xoá» là phép riêng: SO_GIU_NGUYEN.
 */
const SO = "ADR-0165 Đ2–Đ3: sổ tính từ dòng tiền, không bị lọc dòng — giữ dòng của đơn đã xoá, ghi «Đơn đã xoá» thay tên; nội bộ thấy kèm mã đơn";
const SO_DEM = "ADR-0165 Đ2: con số của sổ (đếm dòng / hàng chờ) không đổi khi xoá đơn — không có dòng tên đơn";
const TRA_SAU = "chủ chọn C2 (1/12): nợ / hạn mức Trả sau VẪN tính đơn đã xoá (số đọc từ khoản thu + dòng sổ) — chỉ ẩn đơn khỏi danh sách; số khác lượt trước khi gieo là đúng";
// Task 6 quyết (1/12): chuyến KHÔNG phải sổ — ADR-0238 Đ1 chỉ cho nội bộ thấy mã đơn ở Sổ công nợ; chuyến đã kết thúc «giữ số khách và chi phí, hiện "Đơn đã xoá" thay tên».
// ⇒ mọi route chuyến: dauVetDuocPhep rỗng (không mã đơn, không id với MỌI ghế); route có dòng hành khách: `giuDong` (chữ «Đơn đã xoá» phải có ở chỗ tên).
const CHUYEN = "ADR-0164 Đ3, ADR-0238 Đ1: chuyến đã kết thúc giữ số khách và chi phí, «Đơn đã xoá» thay tên và mã đơn của hành khách (không mã đơn với mọi ghế); chuyến của đơn sinh SAU lượt trước khi gieo nên số khác là đúng";
// Task 6: kho vé là sổ của VÉ, không của đơn. Đơn chỉ xoá được khi mọi vé đã trả (ADR-0164 Đ2) — vé đã giao khách thành vé huỷ, vé chưa giao về kho — nên số của kho vé đổi ở BƯỚC TRẢ
// VÉ trước lệnh Xoá, không đổi vì lệnh Xoá; bài quét không tách được hai bước ⇒ chỉ giữ phép dấu vết (không mã / id đơn ở ghế nào).
const C7_GIU = "chủ C7 (1/12, «theo khuyến nghị cả bốn»; Task 5b)";
const SO_VE = "ADR-0164 Đ2 («chuyến xe, vé … riêng lẻ không thuộc quyết định này»): số và trạng thái của kho vé đếm VÉ, không đếm đơn; vé của đơn đã xoá đã trả TRƯỚC lệnh Xoá (vé đã giao thành vé huỷ) nên số đổi ở bước trả vé; không mã đơn, không id đơn với mọi ghế";
export const NGOAI_LE_CO_CHU_Y = {
  "GET /api/ledger": { lyDo: `Sổ công nợ — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/ben/:partyId": { lyDo: `sổ của một bên — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/mine": { lyDo: `«Sổ của tôi» — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/khoan-nop-cho": { lyDo: `khoản chờ xác nhận — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/tu-ghi": { lyDo: `dòng tiền tự ghi chờ soát (ADR-0187) — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/tu-ghi/dem": { lyDo: SO_DEM, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/ledger/coc": { lyDo: `Sổ cọc (đơn huỷ còn giữ cọc, hạn hoàn) — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/coc/doi-chieu": { lyDo: `đối chiếu Sổ cọc — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/coc/dem": { lyDo: SO_DEM, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/ledger/bien-lai-cho-xoa": { lyDo: `hàng chờ dọn kho ảnh biên lai (dòng của sổ) — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/adjustment-requests": { lyDo: `yêu cầu điều chỉnh — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/phan-dinh": { lyDo: `phân định trách nhiệm — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/phan-dinh-cua-toi": { lyDo: `phân định trách nhiệm của tôi — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ledger/ky": { lyDo: `bảng kiểm khoá tháng, tháng đã khoá: không đổi — ${SO}`, dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/tra-sau/han-muc": { lyDo: TRA_SAU, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/tra-sau/han-muc/:partyId": { lyDo: TRA_SAU, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/tra-sau/han-muc/:partyId/don": { lyDo: `${TRA_SAU} (dòng của đơn đã xoá phải rời danh sách)`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/tra-sau/con-duoc-dung": { lyDo: TRA_SAU, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/tra-sau/cua-toi": { lyDo: `«Trả sau của tôi» — ${TRA_SAU} (dòng của đơn đã xoá phải rời danh sách)`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/van-chuyen/chuyen/:id": { lyDo: `chi tiết chuyến — ${CHUYEN}`, dauVetDuocPhep: [], giuDong: true, soDuocDoi: true },
  "GET /api/van-chuyen/cuoc-cua-toi/:id": { lyDo: `chi tiết chuyến của tài xế — ${CHUYEN} (màn của Tài xế cô lập — ADR-0164 Đ3)`, dauVetDuocPhep: [], giuDong: true, soDuocDoi: true },
  "GET /api/van-chuyen/cuoc-cua-toi": { lyDo: `danh sách chuyến của tài xế — ${CHUYEN}`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/van-chuyen/ban-xe": { lyDo: `bàn xe — ${CHUYEN}`, dauVetDuocPhep: [], soDuocDoi: true },
  // Task 6 thu hẹp: lịch KHÔNG mang mã đơn đã xoá ở đâu cả (chặng chưa xếp, chặng của chuyến chưa kết thúc, cả chuyến đã kết thúc); danh sách chặng / nháp chờ đặt gấp phải
  // trở lại đúng lượt trước khi gieo (DANH_SACH_ROI_DI) — chỉ phần CHUYẾN (sinh sau lượt trước khi gieo) được khác.
  "GET /api/van-chuyen/lich": { lyDo: `lịch điều phối — ${CHUYEN}; chặng của đơn đã xoá rời lịch (lichChungChang lọc)`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/audit": { lyDo: "nhật ký: chỉ Toàn quyền đọc (ô audit.view), không bao giờ bị lọc hay xoá (ADR-0238 Đ1)", dauVetDuocPhep: ["maDon", "id"], soDuocDoi: true },
  "GET /api/ve/kho": { lyDo: `kho vé theo dịch vụ — ${SO_VE}`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/ve/lo": { lyDo: `danh sách lô vé — ${SO_VE} (lô sinh sau lượt trước khi gieo; lô từng giữ vé cho đơn mang cờ «đã cấp»)`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/ve/tim": { lyDo: `tìm vé theo số sê-ri — ${SO_VE} (vé đã trả không còn mang mã đơn)`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/ve/doi-chieu": { lyDo: `đối chiếu vé theo ngày đi — năm ô «sổ vé» theo ${SO_VE}; danh sách số khách theo đơn PHẢI rời (DANH_SACH_ROI_DI)`, dauVetDuocPhep: [], soDuocDoi: true },
  // Task 5b — chủ C7(a), C7(b) (1/12, «theo khuyến nghị cả bốn»): số là việc đã xảy ra / khoá của bản chụp — GIỮ đơn đã xoá (không mã, không id ở ghế nào).
  "GET /api/dispatch/han-muc-tu-choi": { lyDo: `${C7_GIU} — lần Từ chối đã xảy ra thật: bảng số lần (và cổng chặn Từ chối dùng cùng số) vẫn đếm đơn đã xoá`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/pricing/hoa-hong/:id/sua": { lyDo: `${C7_GIU} — mức đã chụp vào đơn đã xoá vẫn khoá sửa (đơn khôi phục được, bản chụp phải giữ đúng)`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/pricing/muc-ta/gan/:id/sua": { lyDo: `${C7_GIU} — gắn loại đã có đơn chụp (kể cả đơn đã xoá) vẫn khoá sửa`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/pricing/muc-rieng/:id/sua": { lyDo: `${C7_GIU} — gắn đối tác đã có đơn chụp (kể cả đơn đã xoá) vẫn khoá sửa`, dauVetDuocPhep: [], soDuocDoi: true },
  "GET /api/ve/nguoi-quet": {
    lyDo: `${C7_GIU} — lượt quét là việc người quét đã làm: số theo người giữ lượt của đơn đã xoá. Không vào SO_GIU_NGUYEN: lượt «đã dùng» của X10 phải BỎ trước lệnh Xoá (vé đã dùng chặn trả vé) nên số đổi ở bước đó; bài riêng src/thung-rac-ve.test.ts so ngay trước / sau lệnh Xoá`,
    dauVetDuocPhep: [], soDuocDoi: true,
  },
  // 2026-12-03 (điểm nhỏ của người kiểm độc lập): xem trước gộp hồ sơ. Hai số đếm ĐƠN phải rời (DANH_SACH_ROI_DI); lý do chặn giữ (nợ Trả sau vẫn tính đơn đã xoá — C2) kèm «Đơn đã xoá»
  // thay mã (A4); số dòng sổ công nợ giữ (ADR-0165 Đ2 — bài «số đếm» của src/modules/parties/gop-route.test.ts so riêng từng số).
  "POST /api/parties/:id/merge/preview": {
    lyDo: `xem trước gộp hồ sơ — ${TRA_SAU}; dòng sổ công nợ giữ nguyên (ADR-0165 Đ2)`, dauVetDuocPhep: [], giuDong: true, soDuocDoi: true,
  },
  "GET /api/anh-ban-giao/cho-xoa": {
    lyDo: "hàng chờ dọn kho ảnh bàn giao (chỉ Toàn quyền, ô order.photo.purge): ảnh của đơn đã xoá VẪN phải dọn (ADR-0164 Đ4 miễn tác vụ dọn ảnh) — giữ dòng kèm «Đơn đã xoá»; mã đơn (id) cho Toàn quyền mở thẳng đơn",
    dauVetDuocPhep: ["id"], soDuocDoi: true,
  },
};

/** Route có lý do khác nhau HỢP LỆ giữa hai lượt (đồng hồ, số ngẫu nhiên, lời gọi tự đổi trạng thái) — bỏ phép so (b) và phép S0 == S0′; dấu vết vẫn quét. */
export const KHAC_HOP_LE = {};

/**
 * Số GIỮ NGUYÊN khi xoá (chủ chọn C2: nợ / hạn mức Trả sau vẫn tính đơn đã xoá; ADR-0165 Đ2: số của sổ không đổi): mọi (biến thể, ghế) của route này phải S2 == S1 (đã chuẩn hoá).
 * Khác `soDuocDoi` của ngoại lệ (nghĩa: «được khác lượt TRƯỚC KHI GIEO» — vì sổ giữ tiền của đơn đã xoá): đây là phép so riêng, chặn việc lọc quá tay ở billing.
 */
export const SO_GIU_NGUYEN = [
  "GET /api/tra-sau/han-muc", "GET /api/tra-sau/han-muc/:partyId", "GET /api/tra-sau/con-duoc-dung", "GET /api/ledger",
  // Task 6 (ADR-0164 Đ3 «chuyến đã kết thúc giữ số khách và chi phí»): bàn xe, danh sách chuyến của tài xế — không tên, không mã đơn — y nguyên khi xoá đơn có khách trên chuyến.
  "GET /api/van-chuyen/ban-xe", "GET /api/van-chuyen/cuoc-cua-toi",
  // Task 5b (chủ C7(a), C7(b)): số lần Từ chối và khoá «đã chụp» của ba dòng mức — y nguyên khi xoá đơn.
  "GET /api/dispatch/han-muc-tu-choi", "GET /api/pricing/hoa-hong/:id/sua", "GET /api/pricing/muc-ta/gan/:id/sua", "GET /api/pricing/muc-rieng/:id/sua",
];

/**
 * SỐ CỦA CHUYẾN ĐÃ KẾT THÚC giữ nguyên khi xoá (ADR-0164 Đ3 «giữ số khách và chi phí»; Task 6 vòng sửa 1, m2): chi tiết chuyến (văn phòng, tài xế) mang nhãn «Đơn đã xoá» thay tên nên cả
 * thân không so S2 == S1 được; trích riêng SỐ — số suất, số người từng điểm — và so S2 == S1 ở mọi (biến thể, ghế) mà hai lượt cùng 2xx. Chống rỗng: có cặp nào số suất > 0.
 */
export const SO_CHUYEN_GIU_NGUYEN = {
  "GET /api/van-chuyen/chuyen/:id": (j) => [j.suat.length, j.diem.map((d) => d.soNguoi)],
  "GET /api/van-chuyen/cuoc-cua-toi/:id": (j) => [j.suat.length, j.diem.map((d) => d.soNguoi)],
};

/**
 * DANH SÁCH rời đi, SỐ ở lại (chủ chọn C2 cho Trả sau): route có `soDuocDoi` (tổng nợ được khác lượt trước khi gieo) nên phép (b) không bắt được một DÒNG còn sót chỉ mang số tiền
 * (không mã đơn, không id). Phép riêng: các mảng danh sách lấy ra bằng hàm dưới (thân đã chuẩn hoá) phải S2 == S0′ ở mọi (biến thể, ghế) 2xx; chống bài rỗng — có ghế mà mảng ở S1
 * khác S0′ (đơn sẽ xoá có trong danh sách khi còn sống). Người soát Task 4 nêu; Task 5 thêm.
 */
export const DANH_SACH_ROI_DI = {
  "GET /api/tra-sau/cua-toi": (j) => [j.don, ...(j.toChuc ?? []).map((t) => t.don)],
  "GET /api/tra-sau/han-muc/:partyId/don": (j) => [j.don],
  // Task 6 (thu hẹp ngoại lệ lịch): chặng (gồm chặng X7 chưa lên chuyến), số nháp có chặng (X4) và nháp chờ đặt gấp của đơn đã xoá rời lịch — chỉ phần chuyến được khác lượt trước khi gieo.
  "GET /api/van-chuyen/lich": (j) => [j.chang, j.nhapChoDatGap, j.soNhap],
  // Task 6: số khách theo đơn đã xác nhận (X7 có dịch vụ vé Tour Đảo ZV2) rời màn đối chiếu; năm ô «sổ vé» được khác (SO_VE).
  "GET /api/ve/doi-chieu": (j) => [j.dong],
  // 2026-12-03: hai số đếm ĐƠN của bảng xem trước gộp (ADR-0165 Đ2 «số tính từ đơn thì lọc») — các đơn bên đặt là TO_CHUC.
  "POST /api/parties/:id/merge/preview": (j) => [j.donDoi, j.donGiu],
};

/** Route PHẢI thấy đơn sẽ xoá ở lượt nhạy S1 (dấu vết hoặc khác S0′) với ít nhất một ghế — không thì bài quét route đó rỗng nghĩa («gieo không đủ»). */
export const PHAI_NHAY = [
  "GET /api/orders", "GET /api/orders/:id", "GET /api/orders/dashboard", "GET /api/orders/dem-nhap", "GET /api/orders/pool", "GET /api/orders/cho-chup-bu", "GET /api/orders/nguoi-lap",
  "GET /api/orders/:id/passengers", "GET /api/orders/:id/thuong-mai", "GET /api/to-chuc/:id/nhap-thanh-vien", "GET /api/orders/cho-xac-nhan", "GET /api/orders/chua-co-ban-hang",
  "GET /api/ledger/unpaid-summary", "POST /api/ledger/balances", "GET /api/tra-sau/cua-toi",
  // Thẻ «Đối tác nợ» của Sổ công nợ (24/12; đặc tả 2026-12-24-man-tong-no-doi-tac): số của Phiếu công nợ — tính từ đơn ⇒ PHẢI lọc như cột «Còn thu»; X1 là đơn đại lý còn nợ.
  "GET /api/ledger/doi-tac-no",
  // Mục «Công nợ với Tour Đảo» của đối tác (26/12; đặc tả 2026-12-24-doi-tac-xem-tong-phai-tra): cùng số với thẻ trên, chủ 25/12 «Không tính» đơn đã xoá ⇒ PHẢI lọc, không ngoại lệ.
  "GET /api/cong-no/cua-toi",
  // Task 5 (1/12): route đã lọc — phải còn thấy đơn ở lượt nhạy, không thì «đã lọc» không chứng minh gì.
  "GET /api/ledger/ben/:partyId", "GET /api/ledger/mine", "GET /api/orders/:id/nhap-ke-toan", "GET /api/orders/:id/payments", "GET /api/tra-sau/han-muc/:partyId/don",
  "GET /api/orders/:id/cong-no-dai-ly", "GET /api/orders/:id/qr-thanh-toan", "GET /api/orders/:id/receipt",
  "GET /api/dispatch/ban-hang", "GET /api/dispatch/handlers", "GET /api/dispatch/mine", "GET /api/orders/:id/han-muc-tu-choi", "GET /api/orders/:id/tu-choi-truoc",
  "GET /api/feedback", "GET /api/feedback/:id", "GET /api/feedback/mine", "GET /api/feedback/my-orders", "GET /api/feedback/queue",
  "GET /api/thong-bao", "GET /api/thong-bao/moi-nhat", "GET /api/thong-bao/tom-tat",
  // Task 5 (1/12): hàng chờ của sổ, Sổ cọc, khoá tháng, ảnh biên lai — gieo tới (gieoSoCuaX1, gieoAnhBienLai, donHuyGiuCoc, donCoPhanDinh); sổ giữ dòng, kèm «Đơn đã xoá».
  "GET /api/ledger/adjustment-requests", "GET /api/ledger/bien-lai-cho-xoa", "GET /api/ledger/coc", "GET /api/ledger/coc/dem", "GET /api/ledger/coc/doi-chieu", "GET /api/ledger/khoan-nop-cho", "GET /api/ledger/ky",
  "GET /api/ledger/phan-dinh", "GET /api/ledger/phan-dinh-cua-toi", "GET /api/ledger/tu-ghi", "GET /api/ledger/tu-ghi/dem",
  "GET /api/orders/:id/khoan-nop/:nopId/bien-lai", "GET /api/orders/:id/payments/:receiptId/bien-lai",
  // Task 6 (1/12): vận chuyển — chuyến đã kết thúc của X1 (sinh sau S0), chặng chưa xếp của X7, xe của đơn.
  "GET /api/van-chuyen/ban-xe", "GET /api/van-chuyen/chuyen/:id", "GET /api/van-chuyen/cuoc-cua-toi", "GET /api/van-chuyen/cuoc-cua-toi/:id", "GET /api/van-chuyen/lich",
  "GET /api/van-chuyen/xe-cua-don/:orderId", "GET /api/van-chuyen/chuyen/:id/cuu-ho",
  // Task 6 (1/12): vé điện tử (X10 giữ vé, đường dẫn khách, lượt quét; X7 dịch vụ vé Tour Đảo), ảnh bàn giao (X1).
  "GET /api/ve/don/:orderId", "GET /api/ve/don/:orderId/tung-ve", "GET /api/ve/anh/:allocationId", "GET /ve/:token", "GET /api/ve-khach/:token/anh/:slot", "GET /api/ve/kho", "GET /api/ve/lo", "GET /api/ve/lo/:id/ve-trong-lo",
  "GET /api/ve/tim", "GET /api/ve/doi-chieu", "GET /api/ve/nguoi-quet", "GET /api/ve/luot-quet",
  "GET /api/anh-ban-giao/don/:orderId", "GET /api/anh-ban-giao/don/:orderId/tom-tat", "GET /api/anh-ban-giao/anh/:anhId", "GET /api/anh-ban-giao/cho-xoa",
  // Task 5b (chủ C7): lần Từ chối của ghế Hướng dẫn viên trên X3; ba dòng mức X11, X12 chụp.
  "GET /api/dispatch/han-muc-tu-choi", "GET /api/pricing/hoa-hong/:id/sua", "GET /api/pricing/muc-ta/gan/:id/sua", "GET /api/pricing/muc-rieng/:id/sua",
  "POST /api/parties/:id/merge/preview", // 2026-12-03: TO_CHUC là bên đặt của X1, X4, X5
  "POST /api/orders/can-thu", "GET /api/orders/:id/tien-khach", // ADR-0284 (lát L7): X13 theo luật sổ mới
];

/**
 * Route ĐỌC DỮ LIỆU ĐƠN mà bài quét CHƯA làm cho thấy đơn sẽ xoá ở lượt nhạy S1 (gieo chưa tới) — «CHUA_LOC_DON rỗng» KHÔNG nói gì về các route này. CHỈ CO LẠI: route có tên mà đã thấy đơn
 * ở S1 ⇒ đỏ «đã nhạy — chuyển sang PHAI_NHAY» (để không ai bỏ gieo mà bài vẫn xanh). Mỗi dòng: cần gieo gì (và ghế nào thấy). Task 5 / Task 6 gieo rồi chuyển dòng sang PHAI_NHAY.
 */
export const CHUA_NHAY = {
  // Task 5b (1/12): chủ trả lời C7 — bốn route chờ chủ đã gieo tới và chuyển sang PHAI_NHAY (số giữ nguyên). Danh sách RỖNG; bài «CHUA_NHAY rỗng» giữ nó rỗng.
};

/** Trang của Toàn quyền ĐƯỢC thấy đơn đã xoá (ADR-0238 Đ1, Đ6): miễn phép (a)(b) cho ghế Toàn quyền; ghế khác vẫn quét. Kèm bài riêng. */
export const TRANG_TOAN_QUYEN = {
  "GET /api/orders/thung-rac": "trang «Thùng rác» (ADR-0238 Đ6) — ghế khác 403, trừ Quản trị (ADR-0288); bài riêng src/thung-rac-don.test.ts (tiêu chí 5)",
  "POST /api/orders/xoa-han/xem-truoc": "ADR-0288 Đ2: xem trước «Xoá hẳn» — chỉ đọc đơn ĐANG ở «Dữ liệu đã xoá»; chỉ Toàn quyền và Quản trị; bài riêng src/xoa-han-don.test.ts",
  "GET /api/audit": "nhật ký: chỉ Toàn quyền đọc, không bao giờ lọc hay xoá (ADR-0238 Đ1) — ghế khác 403",
};

/**
 * Route ĐÃ ĐỌC và KHÔNG đọc dữ liệu đơn — ghi TAY kèm lý do, CHỈ cho route máy không tự xếp được (xem «cổng đủ danh sách» trong kiemPhan: không ghế nào được 2xx ở S1, hoặc câu SQL
 * có nhắc nguồn đơn mà thân không mang dữ liệu đơn). Khi không chắc thì GIEO cho route thấy đơn ở S1 rồi ghi PHAI_NHAY (CHUA_NHAY đã rỗng, có bài giữ rỗng — Task 5b), không ghi ở đây. Route có tên mà thấy đơn ở S1 ⇒ đỏ; route máy tự xếp được ⇒ đỏ «thừa».
 */
export const KHONG_DOC_DON = {
  "GET /api/catalog/chinh-sach-gia": "ADR-0266: chính sách giá của MỘT nhóm — thiếu tham số ?nhom ⇒ 404 mọi ghế — chỉ đọc bảng giá của catalog, không đọc đơn",
  "GET /api/staff/quyen-xoa-theo-vai/xem-truoc": "xem trước công tắc «Quyền xoá» theo vai trò (ADR-0240 L3): đếm tài khoản và quyền, chỉ Toàn quyền, không ghi gì, không nhắc nguồn đơn",
  "GET /api/account/passkeys": "khoá Face ID của chính người gọi (khung thử tắt Face ID ⇒ 503)",
  "GET /api/catalog/:code/anh": "ảnh đại diện của dịch vụ (kho ANH_DICH_VU)",
  "GET /api/dang-ky/phieu": "phiếu đăng ký đối tác của chính người gửi (cookie đăng ký, ADR-0206) — trước khi có tài khoản, chưa có đơn",
  "GET /api/dang-ky/phieu/:id": "phiếu đăng ký đối tác (ADR-0206) — hồ sơ người đăng ký, chưa có đơn",
  "GET /api/dang-ky/phieu/:id/tep/:tid": "tệp đính kèm của phiếu đăng ký đối tác",
  "GET /api/dang-ky/phieu/:id/xem-duyet": "xem trước khi duyệt phiếu đăng ký đối tác (hồ sơ, vai, cấp) — chưa có đơn",
  "GET /api/feedback/:id/messages": "đọc dòng phiếu (có cột order_id) để kiểm quyền, thân chỉ tin nhắn + trạng thái phiếu — mã đơn của phiếu ở GET /api/feedback/:id (đã lọc, Task 5); S1 với phiếu gắn X1 không đổi",
  "GET /api/feedback/:id/tep/:tid": "byte tệp đính kèm của phiếu hỗ trợ — đọc dòng phiếu để kiểm quyền, không trả dữ liệu đơn",
  "GET /api/feedback/badge": "số phiếu hỗ trợ chưa đọc (của tôi / hàng chờ) — câu đếm fbk_ticket, fbk_ticket_read; phiếu không bị xoá theo đơn (ADR-0238 Đ5), không mã / số của đơn",
  "GET /api/feedback/teams/:id/members": "thành viên nhóm hỗ trợ — câu có đếm phiếu (fbk_ticket) theo người, không mã / số của đơn; phiếu không bị xoá theo đơn",
  "GET /api/feedback/tep-cho-xoa": "hàng chờ dọn kho tệp hỗ trợ — mã tệp, mã phiếu, khoá kho (fbk_attachment, fbk_message), không dữ liệu đơn",
  "GET /api/parties/:id/documents/:did/tep": "tệp giấy tờ của hồ sơ (CCCD, GPLX…)",
  "GET /api/parties/:id/documents/:did/tep/:tid": "tệp giấy tờ của hồ sơ",
  "GET /api/parties/:id/tai-khoan-nhan-tien": "tài khoản nhận tiền của hồ sơ",
  "GET /api/parties/:id/to-chuc": "liên kết tổ chức (người quản lý / thành viên) của hồ sơ",
  "GET /api/parties/xac-minh/:pid": "phiếu xác minh hồ sơ",
  "GET /api/parties/phieu-xoa/:pid": "phiếu xoá dữ liệu cá nhân (HC 5.24 — ADR-0164 Đ3 cho tới được hồ sơ): chỉ số dòng sổ nợ của người (sổ giữ nguyên — ADR-0165 Đ2), không dữ liệu đơn",
  "GET /api/pricing/cap-mac-dinh/se-ap": "xem thử cấp mặc định sẽ áp cho một loại hồ sơ — tính trên bảng cấp, không đọc đơn",
  "GET /api/pricing/phi-don/thu-tra": "thử tra mức phí đưa đón theo vùng — tính trên bảng phí, không đọc đơn",
  "GET /api/pricing/thu-tra": "thử tra mức hoa hồng / giá — tính trên bảng mức, không đọc đơn",
  "GET /api/sessions/policy/preview": "xem trước chính sách phiên đăng nhập",
  "GET /api/ve/lo-da-huy/:veId/anh": "byte ảnh của một vé thuộc LÔ ĐÃ HUỶ (vé đã rút khỏi kho) — câu đọc DOC_VE_LO_HUY chỉ chạm vdt_ticket, vdt_batch (không phân bổ, không đơn); thân là ảnh, không mã / số của đơn (Task 6)",
};

/**
 * Route đọc dữ liệu đơn mà đơn đã xoá KHÔNG BAO GIỜ tới được theo cấu trúc — kèm lý do. Bảo đảm THẬT là lập luận cấu trúc (điều kiện của lệnh Xoá + trigger 0196); phép thử ở S1
 * (route có tên mà thấy đơn sẽ xoá ⇒ đỏ) chỉ là dây báo động.
 */
export const KHONG_VOI_TOI = {
  "GET /api/bang-tin": "kênh WebSocket Bảng tin (khung thử không mở được — 426): sự kiện của đơn chỉ tới qua baoThayDoi của gốc lắp ráp, nơi bỏ đơn đang ở Thùng rác (Task 5); lệnh Xoá không phát gì — bài src/thung-rac-bang-tin.test.ts",
  "GET /api/van-chuyen/nhac-goi-khach": "chỉ đọc suất khách CHỜ (valid_to_at IS NULL, WAITING) trên chuyến PLANNED / RUNNING — điều kiện xoá ADR-0164 Đ2 (route Xoá, 409) và trigger 0196 không cho đơn đã xoá có suất như thế",
  // Task 6 (1/12):
  "GET /api/van-chuyen/chuyen/:id/xe-nhan": "chuyến :id phải ĐANG CHẠY (khác ⇒ 409 trước mọi dữ liệu); danh sách xe nhận chỉ gồm chuyến ĐANG CHẠY cùng ngày (mã, tài xế, chỗ trống, điểm sắp tới — không mã đơn, không khách) — điều kiện xoá ADR-0164 Đ2 (không khách trên chuyến chưa kết thúc; câu gác cùng lô Xoá) và trigger 0196 (vc_trip_allocation_khong_ghi_don_da_xoa) không cho đơn đã xoá có suất trên chuyến chưa kết thúc",
  "GET /api/van-chuyen/cuoc-cua-toi/:id/xe-nhan": "như GET /api/van-chuyen/chuyen/:id/xe-nhan (CÙNG hàm lọc xeNhanChoDeNghi): chuyến của tài xế phải đang chạy, xe nhận là chuyến chưa kết thúc — đơn đã xoá không có suất ở đó",
  "GET /api/ve/lo/:id/xem-truoc-huy": "chỉ đếm vé của lô theo phân bổ CÒN GIỮ (released_at IS NULL) và lượt «đã dùng» chưa bỏ (XEM_TRUOC_HUY_LO); số đơn «cấp thay» đếm đơn của phân bổ còn giữ — điều kiện xoá ADR-0164 Đ2 («không còn vé đã cấp chưa đóng», câu gác cùng lô Xoá — Task 3) ⇒ đơn đã xoá không còn phân bổ giữ, không góp số nào; lượt «đã dùng» chưa bỏ chặn mọi đường trả vé",
};

// ---- Danh sách route thật ------------------------------------------------------------------------------------------------------------------------------

/** Mọi module có `export const xModule: AppModule` — gói MỘT lần (mã thật của route, như src/route-access.test.ts / src/tai-xe-cong.test.ts). */
async function docRoute() {
  const thuMuc = join(ROOT, "src", "modules");
  const dong = [];
  for (const d of readdirSync(thuMuc).sort()) {
    if (!statSync(join(thuMuc, d)).isDirectory()) continue;
    const m = /export const (\w+Module)\s*:\s*AppModule/.exec(readFileSync(join(thuMuc, d, "index.ts"), "utf8"));
    if (m) dong.push(`export { ${m[1]} as m_${dong.length} } from "./modules/${d}";`);
  }
  const built = await esbuild.build({
    stdin: { contents: dong.join("\n"), resolveDir: join(ROOT, "src"), loader: "ts" },
    bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent",
    plugins: [{ name: "cf-gia", setup: (b) => b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: new URL("./cloudflare-workers-gia.mjs", import.meta.url).pathname })) }],
  });
  const mod = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString("base64")}`);
  return Object.values(mod).flatMap((m) => m.routes.map((r) => [`${r.method} ${r.path}`, r.access]));
}
const DONG_ROUTE = await docRoute();
export const TAT_CA_ROUTE = DONG_ROUTE.map(([k]) => k);
/** Route công khai (cổng `public`): không phụ thuộc ghế — gọi MỘT lần mỗi lượt, không phiên (ghế KHACH); gọi 12 lần thì chạm trần lượt gọi của trang vé công khai (429). */
const CONG_KHAI = new Set(DONG_ROUTE.filter(([, a]) => a === "public").map(([k]) => k));
/**
 * Route ĐỌC được quét: mọi GET + mọi route POST chỉ đọc (ROUTE_CHI_DOC của thung-rac-route-ghi-ds.mjs — lấy thẳng, không chép tay: route mới khai «chỉ đọc» là tự vào đây và phải khai
 * THAN_GUI / THAM_SO). `POST /api/ve/quet` KHÔNG quét ở đây (có nhánh ghi lượt quét — bài riêng Task 6). Route GHI có trả mã đơn: TRA_MA_DON / TRA_DON_CON_LO + hàng rào H8 của khung thử.
 */
export const ROUTE_QUET = [...new Set(TAT_CA_ROUTE.filter((k) => k.startsWith("GET ") || ROUTE_CHI_DOC.includes(k)))].sort();
/** Thân gửi lên của route POST được quét (mọi route không phải GET có đúng một dòng). */
export const THAN_GUI = {
  "POST /api/ledger/balances": (f) => ({ orderIds: idsTra(f).split(",") }),
  "POST /api/xoa-han/xem-truoc": () => ({ loai: "dich_vu", ma: ["ZB1"] }), // ADR-0291
  "POST /api/orders/xoa-han/xem-truoc": (f) => ({ ids: idsTra(f).split(",").slice(0, 5) }), // ADR-0288: trần TOI_DA_XOA_HAN
  "POST /api/orders/can-thu": (f) => ({ orderIds: idsTra(f).split(",") }),
  // ADR-0243 Đ1: tính thử hoa hồng — thân là đơn CHƯA lưu (dịch vụ ZB1 có từ trước S0), không nhận mã đơn; người quản lý tính thay tổ chức.
  "POST /api/orders/tinh-thu": () => ({
    tuCach: TO_CHUC,
    services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZB1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: NGAY }],
  }),
  // ADR-0284 Đ4: số điền sẵn của ô «nhờ thu hộ» — cùng thân đơn chưa lưu.
  "POST /api/orders/tinh-thu-ho": () => ({
    tuCach: TO_CHUC, traLucCheckin: true,
    services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZB1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: NGAY }],
  }),
  "POST /api/parties/:id/merge/preview": () => ({ intoPartyId: TO_CHUC_MUC }),
};

// ---- Tham số đường dẫn: KHAI TỪNG ROUTE (bài tĩnh: mọi `:x` của mọi route quét có dòng ở đây, không dòng thừa) ------------------------------------------------
// Mỗi dòng: (f, x) => { duong, ganDon?, sinhSau? }. `f`: dữ kiện gieo (f.x1 … có sau khi gieo đơn sẽ xoá); `x`: đơn đã xoá đang thử (dòng gắn đơn gọi với từng đơn). `ganDon`: tham số là đơn đã xoá / dòng con của nó ⇒ phép (c), không so số.
// `sinhSau`: đối tượng tham số sinh SAU lượt S0 (chuyến chở đơn sẽ xoá) ⇒ không so số; dấu vết + ngoại lệ vẫn quét. Ghi «giả» = mã không có thật (chưa gieo được) — xem GIỚI HẠN.
const don = (x, duoi = "") => ({ duong: `/api/orders/${x.id}${duoi}`, ganDon: true });
const chuyenX = (f, tien, duoi = "") => ({ duong: `${tien}${f.chuyenX}${duoi}`, sinhSau: true });
export const THAM_SO = {
  "GET /api/staff/:id/roles": () => ({ duong: `/api/staff/${CHU}/roles` }),
  "GET /api/anh-ban-giao/don/:orderId/tom-tat": (_f, x) => ({ duong: `/api/anh-ban-giao/don/${x.id}/tom-tat`, ganDon: true }),
  "GET /api/anh-ban-giao/don/:orderId": (_f, x) => ({ duong: `/api/anh-ban-giao/don/${x.id}`, ganDon: true }),
  "GET /api/anh-ban-giao/anh/:anhId": (_f, x) => ({ duong: `/api/anh-ban-giao/anh/${x.anh ?? GIA}`, ganDon: true }), // ảnh đã lưu của X1 (Task 6); đơn khác: mã giả
  "GET /api/orders/:id/payments": (_f, x) => don(x, "/payments"),
  "GET /api/orders/:id/payments/:receiptId/bien-lai": (_f, x) => don(x, `/payments/${x.khoanAnh ?? x.khoanThu ?? GIA}/bien-lai`), // X1: khoản thu chuyển khoản có ảnh (Task 5)
  "GET /api/orders/:id/khoan-nop/:nopId/bien-lai": (_f, x) => don(x, `/khoan-nop/${x.nop ?? GIA}/bien-lai`), // X1: khoản nộp đang chờ có ảnh (Task 5); đơn khác: mã giả
  "GET /api/orders/:id/nhap-ke-toan": (_f, x) => don(x, "/nhap-ke-toan"),
  "GET /api/ledger/ben/:partyId": () => ({ duong: `/api/ledger/ben/pty-${CHU}` }), // bên giữ tiền khoản thu của X1
  "GET /api/tra-sau/han-muc/:partyId/don": () => ({ duong: `/api/tra-sau/han-muc/${TO_CHUC}/don` }),
  "GET /api/tra-sau/han-muc/:partyId": () => ({ duong: `/api/tra-sau/han-muc/${TO_CHUC}` }),
  "GET /api/catalog/:code/chi-tiet": () => ({ duong: "/api/catalog/ZB1/chi-tiet" }),
  "GET /api/catalog/:code/anh": () => ({ duong: "/api/catalog/ZB1/anh" }),
  "GET /api/catalog/:code/group-history": () => ({ duong: "/api/catalog/ZB1/group-history" }),
  "GET /api/orders/:id/han-muc-tu-choi": (_f, x) => don(x, "/han-muc-tu-choi"),
  "GET /api/orders/:id/tu-choi-truoc": (_f, x) => don(x, "/tu-choi-truoc"),
  "GET /api/feedback/teams/:id/members": () => ({ duong: "/api/feedback/teams/fbk-team-ky-thuat/members" }),
  "GET /api/feedback/:id/messages": (f) => ({ duong: `/api/feedback/${f.phieu}/messages?since=2000-01-01T00:00:00.000Z` }),
  "GET /api/feedback/:id/tep/:tid": (f) => ({ duong: `/api/feedback/${f.phieu}/tep/${GIA}` }), // :tid giả
  "GET /api/feedback/:id": (f) => ({ duong: `/api/feedback/${f.phieu}` }),
  "GET /api/to-chuc/:id/nhap-thanh-vien": () => ({ duong: `/api/to-chuc/${TO_CHUC}/nhap-thanh-vien` }),
  "GET /api/orders/:id": (_f, x) => don(x),
  "GET /api/orders/:id/passengers": (_f, x) => don(x, "/passengers"),
  "GET /api/orders/:id/thuong-mai": (_f, x) => don(x, "/thuong-mai"),
  "GET /api/parties/xac-minh/:pid": () => ({ duong: `/api/parties/xac-minh/${GIA}` }), // giả
  "GET /api/parties/phieu-xoa/:pid": () => ({ duong: `/api/parties/phieu-xoa/${GIA}` }), // giả
  "GET /api/parties/:id/documents": () => ({ duong: `/api/parties/${TO_CHUC}/documents` }),
  "GET /api/parties/:id/documents/:did/tep": () => ({ duong: `/api/parties/${TO_CHUC}/documents/${GIA}/tep` }), // :did giả
  "GET /api/parties/:id/documents/:did/tep/:tid": () => ({ duong: `/api/parties/${TO_CHUC}/documents/${GIA}/tep/${GIA}` }), // giả
  "GET /api/parties/:id": () => ({ duong: `/api/parties/${TO_CHUC}` }),
  "POST /api/parties/:id/merge/preview": () => ({ duong: `/api/parties/${TO_CHUC}/merge/preview` }), // hồ sơ phụ = bên đặt của Y, X1, X4, X5 (tổ chức ⇒ luôn có lý do chặn, bảng số vẫn đủ)
  "GET /api/parties/:id/tai-khoan-nhan-tien": () => ({ duong: `/api/parties/${TO_CHUC}/tai-khoan-nhan-tien` }),
  "GET /api/to-chuc/:id": () => ({ duong: `/api/to-chuc/${TO_CHUC}` }),
  "GET /api/parties/:id/to-chuc": () => ({ duong: `/api/parties/pty-${DOI_TAC}/to-chuc` }),
  "GET /api/pricing/hoa-hong/:id/sua": (f) => ({ duong: `/api/pricing/hoa-hong/${f.mucHoaHong ?? GIA}/sua` }), // mức theo loại thật, X11 chụp (Task 5b)
  "GET /api/pricing/muc-ta/gan/:id/sua": (f) => ({ duong: `/api/pricing/muc-ta/gan/${f.ganLoai ?? GIA}/sua` }), // gắn loại thật, X11 chụp (Task 5b)
  "GET /api/pricing/cap-cua-to-chuc/:id": () => ({ duong: `/api/pricing/cap-cua-to-chuc/${TO_CHUC}` }),
  "GET /api/pricing/ho-so/:id/hoa-hong": () => ({ duong: `/api/pricing/ho-so/${TO_CHUC}/hoa-hong` }),
  "GET /api/pricing/muc-rieng/:id/sua": (f) => ({ duong: `/api/pricing/muc-rieng/${f.ganRieng ?? GIA}/sua` }), // gắn đối tác thật, X12 chụp (Task 5b)
  "GET /api/orders/:id/receipt": (_f, x) => don(x, "/receipt"),
  "GET /api/orders/:id/tien-khach": (_f, x) => don(x, "/tien-khach"),
  "GET /api/orders/:id/qr-thanh-toan": (_f, x) => don(x, "/qr-thanh-toan"),
  "GET /api/orders/:id/cong-no-dai-ly": (_f, x) => don(x, "/cong-no-dai-ly"),
  "GET /api/thong-bao/:id/nguoi-da-hieu": (f) => ({ duong: `/api/thong-bao/${f.tin}/nguoi-da-hieu` }), // tin thủ công thật (Task 5)
  "GET /api/van-chuyen/xe/:id": (f) => ({ duong: `/api/van-chuyen/xe/${f.xe}` }),
  "GET /api/van-chuyen/xe/:id/ban": (f) => ({ duong: `/api/van-chuyen/xe/${f.xe}/ban` }),
  "GET /api/van-chuyen/mau-chang/:code": () => ({ duong: "/api/van-chuyen/mau-chang/KHONG_CO" }), // giả
  "GET /api/van-chuyen/chuyen/:id/chi-phi": (f) => chuyenX(f, "/api/van-chuyen/chuyen/", "/chi-phi"),
  "GET /api/van-chuyen/chuyen/:id": (f) => chuyenX(f, "/api/van-chuyen/chuyen/"),
  "GET /api/van-chuyen/chuyen/:id/cuu-ho": (f) => ({ duong: `/api/van-chuyen/chuyen/${f.chuyenGianDoan}/cuu-ho` }), // chuyến gián đoạn có từ trước S0 (Task 6) — so được số với S0′
  "GET /api/van-chuyen/chuyen/:id/xe-nhan": (f) => chuyenX(f, "/api/van-chuyen/chuyen/", "/xe-nhan"),
  "GET /api/van-chuyen/cuoc-cua-toi/:id": (f) => chuyenX(f, "/api/van-chuyen/cuoc-cua-toi/"),
  "GET /api/van-chuyen/cuoc-cua-toi/:id/xe-nhan": (f) => chuyenX(f, "/api/van-chuyen/cuoc-cua-toi/", "/xe-nhan"),
  "GET /api/van-chuyen/xe-cua-don/:orderId": (_f, x) => ({ duong: `/api/van-chuyen/xe-cua-don/${x.id}`, ganDon: true }),
  "GET /api/ve/lo-da-huy/:veId/anh": () => ({ duong: `/api/ve/lo-da-huy/${GIA}/anh` }), // giả
  "GET /api/ve/lo/:id/xem-truoc-huy": (f) => ({ duong: `/api/ve/lo/${f.loVe ?? GIA}/xem-truoc-huy`, sinhSau: true }), // lô vé ZV1 của X10 (Task 6)
  "GET /api/ve/lo/:id/ve-trong-lo": (f) => ({ duong: `/api/ve/lo/${f.loVe ?? GIA}/ve-trong-lo`, sinhSau: true }),
  "GET /api/ve/don/:orderId": (_f, x) => ({ duong: `/api/ve/don/${x.id}`, ganDon: true }),
  "GET /api/ve/don/:orderId/tung-ve": (_f, x) => ({ duong: `/api/ve/don/${x.id}/tung-ve`, ganDon: true }), // đặc tả 2026-12-08: từng vé của đơn (X10 giữ vé, có lượt quét)
  "GET /api/ve/anh/:allocationId": (_f, x) => ({ duong: `/api/ve/anh/${x.phanBo ?? "0".repeat(32)}`, ganDon: true }), // phân bổ vé của X10 (Task 6); đơn khác: mã giả
  // Đường dẫn công khai của X10 (Task 6 — Trọng tâm soát 3): `motLan` — gọi MỘT lần mỗi lượt (không lặp theo từng đơn đã xoá: token sai tính vào trần chống dò của trang khách).
  "GET /ve/:token": (f) => ({ duong: `/ve/${f.veToken ?? "khong-co-ve-nay"}`, ganDon: true, motLan: true }),
  "GET /api/ve-khach/:token/anh/:slot": (f) => ({ duong: `/api/ve-khach/${f.veToken ?? "khong-co-ve-nay"}/anh/1`, ganDon: true, motLan: true }),
  "GET /api/dang-ky/phieu/:id": () => ({ duong: `/api/dang-ky/phieu/${GIA}` }), // giả
  "GET /api/dang-ky/phieu/:id/tep/:tid": () => ({ duong: `/api/dang-ky/phieu/${GIA}/tep/${GIA}` }), // giả
  "GET /api/dang-ky/phieu/:id/xem-duyet": () => ({ duong: `/api/dang-ky/phieu/${GIA}/xem-duyet` }), // giả
};
/** Chuỗi tìm của biến thể `?q=` (route không tham số): dấu «Zq7» có trong tên khách của mọi đơn sẽ xoá — biết TRƯỚC khi gieo nên ba lượt so được với nhau. */
export const CHU_TIM = "Zq7";
/** Chuỗi truy vấn thêm cho route cần tham số mới chạy (khác 400), hoặc mặc định chỉ xem «hôm nay» — biến thể nhìn được ngày đi của đơn. */
export const TRUY_VAN = {
  "GET /api/van-chuyen/lich": { ngay: () => `ngay=${NGAY}` },
  // «Lịch xe bận» mặc định chỉ xem TUẦN NÀY (vnWeekRange); chuyến gieo ở NGAY = ngày mai, nên chạy vào Chủ nhật thì chuyến rơi sang tuần sau và route
  // không thấy đơn (đỏ «gieo không đủ» ngày 2026-12-06). Biến thể `tu=` xem đúng tuần của ngày đi, ngày nào trong tuần cũng thấy.
  "GET /api/van-chuyen/ban-xe": { tuan: () => `tu=${NGAY}` },
  "GET /api/van-chuyen/de-nghi": { ngay: () => `ngay=${NGAY}` },
  "GET /api/van-chuyen/chi-phi": { ngay: () => `tu=${NGAY}&den=${NGAY}` },
  "GET /api/ve/doi-chieu": { ngay: () => `ngay=${NGAY}` },
  "GET /api/ve/luot-quet": { ngay: () => `ngay=${NGAY}` },
  "GET /api/ve/nguoi-quet": { ngay: () => `ngay=${NGAY}` },
  "GET /api/ve/tim": { soSeri: () => `soSeri=${SERI_VE[0]}` }, // số sê-ri cấp sẵn của vé X10 (Task 6) — biết trước khi gieo, S0 trả 404
  "GET /api/ve/lo": { tatCa: () => "tatCa=1" }, // mọi lô chưa huỷ, kèm «đã cấp» (mặc định chỉ lô còn huỷ được — lô của X10 đã cấp ngay lúc gieo)
  "GET /api/feedback/queue": { team: () => "team=fbk-team-ky-thuat" },
  "GET /api/parties/lookup": { phone: () => "phone=0912345678" },
  "GET /api/tra-sau/con-duoc-dung": { benDat: () => `benDat=${TO_CHUC}` },
  // Tra theo danh sách mã đơn (như POST /api/ledger/balances): trước khi gieo chỉ có Y; sau khi gieo thêm mọi đơn sẽ xoá — mã không có thật / đã lọc thì không có trong kết quả.
  "GET /api/dispatch/ban-hang": { don: (f) => `orderIds=${idsTra(f)}` },
  "GET /api/dispatch/handlers": { don: (f) => `orderIds=${idsTra(f)}` },
};
const idsTra = (f) => [f.y.id, ...(f.x1 ? f.xoa.map((x) => x.id) : [])].join(",");

/** Các lời gọi của một route: [nhãn biến thể, đường dẫn, thân, ganDon, sinhSau]. */
function loiGoi(k, f) {
  const [method, path] = k.split(" ");
  const than = THAN_GUI[k]?.(f);
  if (method !== "GET" && !path.includes(":")) return [{ bien: "", method, duong: path, than }];
  if (path.includes(":")) {
    const mau = THAM_SO[k](f0Gia, f0Gia.x1);
    if (!f.x1 && (mau.ganDon || mau.sinhSau)) return []; // đối tượng chưa có ở S0 / S0′
    // Đường dẫn gắn đơn: gọi với TỪNG đơn đã xoá (X1 biến thể "", Xn biến thể "xn") — nháp của người khác, nháp chờ văn phòng, nháp thành viên… mỗi đơn một cổng xem khác.
    const dsDon = mau.ganDon && !mau.motLan ? f.xoa : [f.x1];
    return dsDon.map((x, i) => {
      const t = THAM_SO[k](f, x);
      return { bien: bienCuaDon(i), method, duong: t.duong, than, ganDon: !!t.ganDon, sinhSau: !!t.sinhSau };
    });
  }
  const ds = [{ bien: "", method, duong: path }, { bien: "q", method, duong: `${path}?q=${CHU_TIM}` }];
  // Tìm theo MÃ ĐƠN (kế hoạch: «route danh sách gọi thêm ?q=<mã đơn>»): mã chỉ có sau khi gieo ⇒ biến thể này chỉ ở S1 / S2, chỉ quét dấu vết (không so số với S0).
  if (f.x1) ds.push({ bien: "qMa", method, duong: `${path}?q=${encodeURIComponent(f.x1.code)}` });
  for (const [ten, qs] of Object.entries(TRUY_VAN[k] ?? {})) ds.push({ bien: ten, method, duong: `${path}?${qs(f)}` });
  return ds;
}
/** Dữ kiện giả chỉ để hỏi một dòng THAM_SO có gắn đơn / sinh sau không (không gọi máy chủ). */
const f0Gia = { x1: { id: GIA, khoanThu: GIA }, chuyenX: GIA, chuyenGianDoan: GIA, xe: GIA, phieu: GIA, tin: GIA, y: { id: GIA }, xoa: [{ id: GIA, khoanThu: GIA }] };

// ---- Chia phần -------------------------------------------------------------------------------------------------------------------------------------------

/** Chia tất định theo thứ tự chữ (route quét đã sắp): route thứ i vào phần i % SO_PHAN. Một lượt mọi route ~1 giây — chưa cần cân theo giá. */
export const routeCuaPhan = (phan) => ROUTE_QUET.filter((_, i) => i % SO_PHAN === phan);

/** Nối dây: tệp mỏng src/thung-rac-quet-duong-doc-<n>.test.ts nào gọi `kiemPhan(<số>)` nào (khuôn muc-hien-mo-duoc-khung.mjs). Trả danh sách lỗi (rỗng = đúng). */
function boChuThich(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}
function loiNoiDay() {
  const thuMuc = join(ROOT, "src");
  const tep = readdirSync(thuMuc).filter((f) => /^thung-rac-quet-duong-doc.*\.test\.ts$/.test(f)).sort();
  const loi = [];
  if (tep.length !== SO_PHAN) loi.push(`có ${tep.length} tệp src/thung-rac-quet-duong-doc*.test.ts (${tep.join(", ")}), cần đúng SO_PHAN = ${SO_PHAN}`);
  const tatCa = [];
  for (const f of tep) {
    const so = [...boChuThich(readFileSync(join(thuMuc, f), "utf8")).matchAll(/\bkiemPhan\s*\(\s*(\d+)\s*\)/g)].map((x) => Number(x[1]));
    tatCa.push(...so);
    const thu = f.match(/^thung-rac-quet-duong-doc-(\d+)\.test\.ts$/);
    if (so.length !== 1) loi.push(`${f}: gọi kiemPhan(<chữ số>) ${so.length} lần, cần đúng 1`);
    if (!thu) loi.push(`${f}: tên phải là thung-rac-quet-duong-doc-<1..${SO_PHAN}>.test.ts`);
    else if (so.length === 1 && so[0] !== Number(thu[1]) - 1) loi.push(`${f}: gọi kiemPhan(${so[0]}), cần kiemPhan(${Number(thu[1]) - 1})`);
  }
  tatCa.sort((a, b) => a - b);
  const mong = Array.from({ length: SO_PHAN }, (_, i) => i);
  if (JSON.stringify(tatCa) !== JSON.stringify(mong)) loi.push(`các chỉ số kiemPhan = [${tatCa}], cần đúng [${mong}]`);
  return loi;
}

// ---- Gieo -------------------------------------------------------------------------------------------------------------------------------------------------

const ngayVn = (n) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
/** Ngày đi của mọi đơn: NGÀY MAI giờ VN (Trang chủ «ngày mai», hàng chờ nhận chưa qua ngày đi, thẻ «chưa có Bán hàng»). */
const NGAY = ngayVn(1);
const dvDanhMuc = (ngay, chang = []) => ({
  kind: "catalog", pickupChoice: chang.length > 0 ? "DON" : "KHONG_DON", catalogCode: "ZB1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: ngay, legs: chang,
});
const dvRieng = (ten, ngay) => ({ kind: "manual", pickupChoice: "KHONG_DON", name: ten, pax: { adult: 2 }, departDate: ngay, legs: [], items: [{ description: `${ten} — xe riêng`, detail: "2 chiều", quantity: 1, unitPrice: 400000 }] });
/** Dịch vụ danh mục KHÔNG chặng đón (Task 6): ZV1 «Có vé» + vé Tour Đảo (máy giữ vé lúc xác nhận); ZV2 chỉ «vé do Tour Đảo phát», KHÔNG «Có vé» (hiện ở màn đối chiếu, không giữ vé). */
const dvVe = (ma, ngay) => ({ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: ma, pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 500000 }, departDate: ngay, legs: [] });
const changDi = (ngay, gio) => ({ direction: "OUT", pickupDate: ngay, pickupTime: gio, pickupLocationId: null, pickupPlace: "Khách sạn Dò Tìm", dropoffLocationId: LOC, dropoffPlace: "" });

/**
 * ADR-0250 (bản 3): mọi đơn mới phải có bên đặt là đối tác. Đơn «khách lẻ» của khung (thân không khoá bên đặt, người lập không giữ quyền Đối tác) nhận bên đặt là MỘT hồ sơ người
 * mua mới («Khách lẻ», LD_MUA_MOI) dựng TRƯỚC S0 (nenNguoiMua) — không để mặc định của harness sinh một hồ sơ mới cho mỗi đơn (hồ sơ, cấp, mức mới sinh sau S0 làm các màn
 * Danh bạ / mức đổi thân giữa S0′ và S2 mà không do đơn đã xoá).
 */
let NGUOI_MUA_QUET = null;
async function goi(w, method, duong, as, body) {
  let than = body;
  if (NGUOI_MUA_QUET && method === "POST" && duong === "/api/orders" && than && typeof than === "object" && !("bookerPartyId" in than) && !("newBooker" in than)
    && w.sqlite.prepare("SELECT 1 FROM stf_permission WHERE staff_id = ? AND permission_type_code = 'PARTNER' AND valid_to_at IS NULL").get(as) === undefined) {
    than = { ...than, bookerPartyId: NGUOI_MUA_QUET };
  }
  const r = await w.call(method, duong, { as, body: than });
  return r;
}
/** Bên đặt «người mua mới» của các đơn khách lẻ, cấp người mua mới và bên đặt tạm dựng đơn cũ (harness) — có TRƯỚC S0. Hồ sơ người mua lập qua route thật (một nháp nền, không dấu). */
async function nenNguoiMua(w) {
  w.gieoCapNguoiMuaMoi();
  w.benDungDonCu();
  const r = chac(await w.call("POST", "/api/orders", { as: CHU, body: { customerName: "Khách Nền Người Mua", customerPhone: "0912345660", newBooker: { fullName: "Người Mua Quét", phone: "0988777666" }, services: [dvDanhMuc(NGAY)] } }), [201], "nháp nền người mua mới");
  NGUOI_MUA_QUET = r.json.order.bookerPartyId;
  // Lập lùi 3 ngày như Y: ô «gần nhất» của «Người lập» (ADR-0067) phải còn đổi khi có đơn mới hôm nay (bài đối chứng).
  w.sqlite.prepare("UPDATE orders SET created_at = ? WHERE id = ?").run(new Date(Date.now() - 3 * 86400e3).toISOString(), r.json.order.id);
  assert.ok(NGUOI_MUA_QUET, "gieo: hồ sơ người mua mới");
}
function chac(r, mong, viec) {
  assert.ok(mong.includes(r.status), `gieo «${viec}» hỏng: ${r.status} ${r.text.slice(0, 300)}`);
  return r;
}

/**
 * Chuyến của công ty chủ, ghế Tài xế lái, chở suất khách của chặng `legId`; kết thúc ngay (ADR-0164 Đ3: chuyến đã kết thúc giữ khách của đơn đã xoá). Khuôn src/thung-rac-don.test.ts.
 * `legId` null + `gianDoan` (Task 6): chuyến KHÔNG khách, «Kết thúc gián đoạn» (xe hỏng) — nền của màn cứu hộ, có từ trước lượt S0 (`suatGianDoan` thêm suất sau).
 */
function chuyenDaChay(w, legId, nguoi, ma, gioBatDau, gianDoan = false) {
  const at = new Date().toISOString();
  const chu = w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id;
  const xe = w.q("SELECT id FROM vc_vehicle WHERE plate_key = '79B23840'")[0]?.id ?? crypto.randomUUID();
  if (!w.q("SELECT 1 FROM vc_vehicle WHERE id = ?", xe).length) {
    w.sqlite.prepare(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at)
       VALUES (?, '79B23840', '79B23840', 'KHUNG23840', 'KHUNG23840', 'Xe thử quét', 2020, 15, ?, 'active', '2026-09-01', ?, ?)`).run(xe, chu, at, at);
  }
  const id = crypto.randomUUID();
  const tu = Date.parse(`${NGAY}T${gioBatDau}:00.000+07:00`);
  w.sqlite.prepare(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, rented, last_cmd_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 30, 0, ?, ?, ?)`).run(id, ma, xe, chu, NGAY, tu, tu + 2 * 3_600_000, tu, crypto.randomUUID(), at, at);
  w.sqlite.prepare("INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(crypto.randomUUID(), id, `pty-${TAI_XE}`, at, at, at);
  const diem = (kind, seq, loc, text, key) => {
    const s = crypto.randomUUID();
    w.sqlite.prepare("INSERT INTO vc_trip_stop (id, trip_id, seq, kind, location_id, place_text, place_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(s, id, seq, kind, loc, text, key, at, at);
    return s;
  };
  const di = diem("PICKUP", 1, null, "Khách sạn Dò Tìm", `T:${"b".repeat(64)}`);
  const tra = diem("DROPOFF", 2, LOC, null, `L:${LOC}`);
  if (legId !== null) {
    gieoMocXep(w.sqlite, legId, { ngay: NGAY });
    w.sqlite.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, alight_stop_id, status, valid_from_at, created_at, updated_at)
       VALUES (?, ?, 'PASSENGER', ?, ?, ?, ?, 'WAITING', ?, ?, ?)`).run(crypto.randomUUID(), id, legId, nguoi, di, tra, at, at, at);
  }
  // Chạy hết bằng SQL (đường thật cần đi từng điểm — bài này chỉ cần trạng thái «đã kết thúc»; khuôn src/modules/van-chuyen/cho-chay-thieu-giay-route.test.ts): xuất bến → khách lên, xuống → điểm xong → kết thúc.
  const iso = (ms) => new Date(ms).toISOString();
  const lenh = crypto.randomUUID();
  const chinhSach = w.q("SELECT id FROM vc_dispatch_policy ORDER BY valid_from_at DESC LIMIT 1")[0].id;
  w.sqlite.prepare(`INSERT INTO vc_trip_departure_check (id, trip_id, cmd_id, policy_id, ket_qua, vehicle_id, plate_number, passenger_capacity, owner_party_id, driver_party_id, rest_minutes_used, checked_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'DAT', ?, '79B23840', 15, ?, ?, 30, ?, ?, ?)`).run(crypto.randomUUID(), id, lenh, chinhSach, xe, chu, `pty-${TAI_XE}`, iso(tu), iso(tu), iso(tu));
  w.sqlite.prepare("UPDATE vc_trip SET status = 'RUNNING', departed_at = ?, departed_ms = ?, version = version + 1, last_cmd_id = ? WHERE id = ?").run(iso(tu), tu, lenh, id);
  w.sqlite.prepare("UPDATE vc_trip_allocation SET status = 'BOARDED' WHERE trip_id = ?").run(id);
  w.sqlite.prepare("UPDATE vc_trip_allocation SET status = 'DROPPED' WHERE trip_id = ?").run(id);
  w.sqlite.prepare("UPDATE vc_trip_stop SET status = 'ARRIVED', arrived_at = ? WHERE trip_id = ?").run(iso(tu + 1_800_000), id);
  w.sqlite.prepare("UPDATE vc_trip_stop SET status = 'DONE', done_at = ? WHERE trip_id = ?").run(iso(tu + 1_800_000), id);
  if (gianDoan) {
    w.sqlite.prepare("UPDATE vc_trip SET status = 'ENDED_INTERRUPTED', end_reason_code = 'GIAN_DOAN_XE_HONG', ended_at = ?, ended_ms = ?, version = version + 1, last_cmd_id = ? WHERE id = ?")
      .run(iso(tu + 3_600_000), tu + 3_600_000, crypto.randomUUID(), id);
  } else {
    w.sqlite.prepare("UPDATE vc_trip SET status = 'ENDED', ended_at = ?, ended_ms = ?, version = version + 1, last_cmd_id = ? WHERE id = ?").run(iso(tu + 3_600_000), tu + 3_600_000, crypto.randomUUID(), id);
  }
  return { id, xe, diemDon: di, diemTra: tra };
}

/**
 * Suất khách của chặng `legId` (đơn sẽ xoá) ĐÃ ĐÓNG «TRIP_INTERRUPTED» trên chuyến gián đoạn có từ trước S0 — như lô «Kết thúc gián đoạn» đã đóng suất (ADR-0052 D5c): chặng về «chưa xếp»,
 * màn cứu hộ liệt kê. CHỈ CSDL thử: chuyến đã kết thúc không nhận suất mới (trigger `vc_trip_allocation_trip_final_ins`) ⇒ gỡ trigger, chèn, dựng lại đúng câu cũ (khuôn haMocPhatHanh).
 * Đơn chưa xoá nên trigger 0196 không chặn; điều kiện xoá (Task 3) chỉ xét suất MỞ trên chuyến chưa kết thúc.
 */
function suatGianDoan(w, c, legId) {
  const at = new Date().toISOString();
  gieoMocXep(w.sqlite, legId, { ngay: NGAY });
  const t = w.sqlite.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'vc_trip_allocation_trip_final_ins'").get();
  w.sqlite.exec("DROP TRIGGER vc_trip_allocation_trip_final_ins");
  w.sqlite.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, alight_stop_id, status, valid_from_at, valid_to_at, close_reason, created_at, updated_at)
     VALUES (?, ?, 'PASSENGER', ?, NULL, ?, ?, 'WAITING', ?, ?, 'TRIP_INTERRUPTED', ?, ?)`).run(crypto.randomUUID(), c.id, legId, c.diemDon, c.diemTra, at, at, at, at);
  w.sqlite.exec(t.sql);
}

/**
 * Đơn ĐẦY ĐỦ MẶT (Y đối chứng, X1 sẽ xoá — cùng một khuôn, khác dấu): ghế «SALES chủ đơn» lập, bên đặt là tổ chức ghế Đối tác quản lý, Trả sau, một dịch vụ danh mục có chặng đón
 * + một dịch vụ nhập tay mang tên riêng, một hành khách có tên; người phụ trách = ghế Hướng dẫn viên; xác nhận; ghế «SALES phụ trách» nhận Bán hàng phụ trách; khoản thu do người lập
 * giữ (sinh dòng sổ công nợ); hành khách lên chuyến đã kết thúc của ghế Tài xế.
 */
async function donDayDu(w, dau) {
  const r = chac(await goi(w, "POST", "/api/orders", CHU, {
    customerName: `Khách Thử ${dau === "Zq7" ? "Xoá" : "Sống"} ${dau}`, customerPhone: "0912345678", bookerPartyId: TO_CHUC, paymentTerm: "CREDIT", handlerStaffId: HDV,
    services: [dvDanhMuc(NGAY, [changDi(NGAY, "09:00")]), dvRieng(`Dịch Vụ Riêng ${dau}`, NGAY)],
    passengers: [{ fullName: `Hành Khách ${dau}`, birthYear: 1990, paxCode: "adult" }],
  }), [201], `lập đơn ${dau}`);
  const id = r.json.order.id;
  chac(await goi(w, "POST", `/api/orders/${id}/status`, CHU, { status: "confirmed" }), [200], `xác nhận ${dau}`);
  chac(await goi(w, "POST", `/api/orders/${id}/ban-hang/nhan`, PHU_TRACH, {}), [200, 201], `nhận Bán hàng phụ trách ${dau}`);
  chac(await goi(w, "POST", `/api/orders/${id}/payments`, CHU, { soTien: 100000, hinhThuc: "CASH", nguoiThu: "toi" }), [201], `thu tiền ${dau}`);
  const legId = w.q("SELECT id FROM ord_transfer_leg WHERE order_id = ? AND closed_at IS NULL", id)[0].id;
  const nguoi = w.q("SELECT person_key FROM ord_passenger WHERE order_id = ? LIMIT 1", id)[0]?.person_key ?? null;
  // Mã chuyến là dữ liệu của CHUYẾN, không của đơn: không mang dấu «Zq7» (Task 6 — trước đó mã «CX-Zq7» làm các route chuyến «lộ» dấu của chính mã chuyến).
  const c = chuyenDaChay(w, legId, nguoi, dau === "Zq7" ? "CX-QUET-X1" : "CX-QUET-Y", dau === "Zq7" ? "12:00" : "07:00");
  return { id, code: r.json.order.orderCode, khoanThu: w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ?", id)[0].id, chuyen: c.id, xe: c.xe };
}

/** Đơn đã xác nhận của ghế «SALES chủ đơn», KHÔNG người phụ trách, KHÔNG Bán hàng phụ trách, khách lẻ (hàng chờ nhận, «Chưa phụ trách», thẻ «chưa có Bán hàng»). */
async function donChoNhan(w, dau) {
  // ADR-0250 (bản 3): X3 mang khoản «Công ty thu» chuyển khoản (gieoAnhBienLai) — chỉ còn ở ĐƠN KHÁCH LẺ KIỂU CŨ (đơn đối tác chỉ thu hộ tiền mặt) ⇒ dựng bằng w.donKhachLeCu
  // (nháp qua route, xác nhận kiểu cũ — không qua lô xác nhận thật; Kế toán «Chụp bù» ⇒ bản chụp NONE như đơn khách lẻ cũ).
  const id = await w.donKhachLeCu({ as: CHU, keToan: KE_TOAN, body: { customerName: `Khách Chờ Nhận ${dau}`, customerPhone: "0912345679", services: [dvDanhMuc(NGAY)] } });
  w.sqlite.prepare("UPDATE orders SET confirmed_at = ? WHERE id = ?").run(LAU_ROI, id); // đã quá giờ ưu tiên ⇒ vào thẻ «chưa có Bán hàng phụ trách»
  return { id, code: w.q("SELECT order_code FROM orders WHERE id = ?", id)[0].order_code };
}
/** Đơn đã xác nhận có CHẶNG ĐÓN CHƯA LÊN CHUYẾN nào (phần «chặng chưa xếp» của lịch điều phối). */
async function donChangChuaXep(w, dau) {
  // + một dịch vụ ZV2 (vé Tour Đảo, không «Có vé» — Task 6): đơn ĐÃ XÁC NHẬN sẽ xoá có trong số khách theo đơn của màn đối chiếu vé ngày đi.
  const r = chac(await goi(w, "POST", "/api/orders", CHU, { customerName: `Khách Chưa Xếp ${dau}`, customerPhone: "0912345672", services: [dvDanhMuc(NGAY, [changDi(NGAY, "10:00")]), dvVe("ZV2", NGAY)] }), [201], `lập đơn chặng chưa xếp ${dau}`);
  chac(await goi(w, "POST", `/api/orders/${r.json.order.id}/status`, CHU, { status: "confirmed" }), [200], `xác nhận đơn chặng chưa xếp ${dau}`);
  return { id: r.json.order.id, code: r.json.order.orderCode };
}
async function donNhap(w, dau, as = CHU, extra = {}) {
  const r = chac(await goi(w, "POST", "/api/orders", as, { customerName: `Khách Nháp ${dau}`, customerPhone: "0912345670", services: [dvDanhMuc(NGAY)], ...extra }), [201], `lập nháp ${dau}`);
  return { id: r.json.order.id, code: r.json.order.orderCode };
}
/** Nháp đang chờ văn phòng (yêu cầu xác nhận mở) — chèn thẳng như dữ liệu đã có (khuôn src/quan-ly-ben-dat-route.test.ts); bên đặt là tổ chức của ghế Đối tác. */
function choVanPhong(w, orderId) {
  const at = new Date().toISOString();
  // Gửi «lâu rồi» (sau mốc phát hành đã hạ ở dungTheGioi) để đơn chờ đã quá giờ ưu tiên ⇒ vào thẻ «chưa có Bán hàng phụ trách».
  w.sqlite.prepare("INSERT INTO ord_confirm_request (id, order_id, submitted_at, submitted_by, deadline_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(`yc-${orderId}`, orderId, LAU_ROI, CHU, "2099-01-01T00:00:00.000Z", at, at);
}
/** Mốc «lâu rồi» cho lúc ghi nhận (thẻ «chưa có Bán hàng phụ trách» chỉ hiện đơn đã quá giờ ưu tiên) — sau mốc phát hành đã hạ về 2020. */
const LAU_ROI = "2026-01-01T00:00:00.000Z";
/**
 * Hạ mốc phát hành của thẻ «chưa có Bán hàng phụ trách» về 2020 (CHỈ CSDL thử; khuôn src/modules/dispatch/ban-hang-route.test.ts): mốc = lúc dựng bản mẫu CSDL (trên máy chạy GitHub là vài giây
 * trước) nên đơn vừa lập chưa bao giờ quá giờ ưu tiên. Gỡ trigger chỉ-thêm, sửa, DỰNG LẠI đúng câu cũ (khuôn tests/audit/tra-sau-moc.mjs).
 */
function haMocPhatHanh(w) {
  const t = w.sqlite.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'dsp_sales_policy_no_update'").get();
  w.sqlite.exec("DROP TRIGGER dsp_sales_policy_no_update");
  w.sqlite.exec("UPDATE dsp_sales_policy SET created_at = '2020-01-01T00:00:00.000Z' WHERE id = 'gieo-ban-hang'");
  w.sqlite.exec(t.sql);
}
/** Đơn đã xác nhận KHÔNG có bản chụp thương mại (dữ liệu cũ trước 0113 — hàng «Chụp bù»): đường lập đơn hôm nay luôn chụp lúc xác nhận ⇒ chèn thẳng dòng đơn. */
function donChuaChup(w, dau) {
  const id = crypto.randomUUID();
  const code = "TD-QUET-ZQ7-06";
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at, confirmed_at) VALUES (?, ?, ?, 'confirmed', ?, '0912345671', ?, ?, ?)`)
    .run(id, code, CHU, `Khách Chụp Bù ${dau}`, LAU_ROI, LAU_ROI, LAU_ROI);
  return { id, code };
}
/** Nháp đã xoá do người lập có «Quyền xoá» — Toàn quyền không xoá được nháp người khác qua route (404, ADR-0135 Đ2) ⇒ chèn thẳng dòng Thùng rác như lô xoá (thung-rac-repo.ts). */
function xoaThang(w, orderId) {
  const at = new Date().toISOString();
  w.sqlite.prepare(`INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 'Nhập nhầm nháp', ?, ?, ?, ?)`)
    .run(crypto.randomUUID(), orderId, at, CHU, at, CHU, at, CHU);
}

/** Dựng thế giới: ghế, nền, đơn đối chứng Y. Trả { w, cookie, f }. */
export async function dungTheGioi() {
  const w = world();
  ghiCauSql(w);
  for (const g of TAT_CA_GHE) {
    const d = DINH_NGHIA[g];
    seedStaff(w.sqlite, { id: d.id, phone: `09072384${String(TAT_CA_GHE.indexOf(g)).padStart(2, "0")}`, name: d.ten, perms: d.perms, ...(d.vai ? { vai: d.vai } : {}) });
  }
  seedStaff(w.sqlite, { id: THANH_VIEN, phone: "0907238420", name: "Phúc Thành Viên", perms: ["PARTNER"] });
  haMocPhatHanh(w);
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZB1', 'Tour thường', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')");
  // Task 6: hai dịch vụ có vé Tour Đảo (ZV1 «Có vé» — đơn X10 giữ vé; ZV2 chỉ nguồn vé — đối chiếu) có từ trước S0.
  w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZV1', 'Tour có vé', 'perPax', 500000, 1, '2026-01-01', '2026-01-01'),
     ('ZV2', 'Tour vé đảo', 'perPax', 500000, 1, '2026-01-01', '2026-01-01')`);
  // Task 5b: ZM1 (X11 chụp dòng của chính sách gắn loại), ZM2 (X12 chụp dòng của chính sách gắn đối tác) có từ trước S0.
  w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZM1', 'Tour mức một', 'perPax', 300000, 1, '2026-01-01', '2026-01-01'),
     ('ZM2', 'Tour mức hai', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')`);
  w.sqlite.exec(`INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('quet-co-ve-zv1', 'SERVICE', 'ZV1', 1, '${AT}', '${AT}', '${AT}')`);
  w.sqlite.exec(`INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES ('quet-nguon-zv1', 'ZV1', 'TOUR_DAO', '${AT}', '${AT}', '${AT}'),
     ('quet-nguon-zv2', 'ZV2', 'TOUR_DAO', '${AT}', '${AT}', '${AT}')`);
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Khách sạn Quét Thử', 1, ?, ?)").run(TO_CHUC, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(`r-${TO_CHUC}`, TO_CHUC, AT, AT);
  const lienKet = (person, loai) => w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-10-01', ?, ?)")
    .run(`lk-${person}`, person, TO_CHUC, loai, AT, AT);
  lienKet(`pty-${DOI_TAC}`, "MANAGER_OF");
  lienKet(`pty-${THANH_VIEN}`, "MEMBER_OF");
  chac(await goi(w, "POST", "/api/cai-dat/nhap-tay", TQ, { batNhapTay: true }), [200], "bật dịch vụ nhập tay");
  chac(await goi(w, "POST", "/api/tra-sau/han-muc", TQ, { partyId: TO_CHUC, hanMuc: 50_000_000, gioTra: 168, gioAnHan: 12, lyDo: "Hạn mức thử" }), [201], "hạn mức Trả sau của tổ chức");
  // Phiếu hỗ trợ của người lập (chưa gắn đơn): sau khi gieo X1 thì gắn X1 vào (khuôn «mã đơn chụp lúc gửi») — trước / sau so được.
  const p = chac(await goi(w, "POST", "/api/feedback", CHU, { kind: "QUESTION", title: "Hỏi về đơn", body: "Nhờ xem giúp đơn này", clientRequestId: crypto.randomUUID() }), [200, 201], "gửi phiếu hỗ trợ");
  // Tin thủ công THẬT (tham số của «người đã hiểu» — trước Task 5 là mã giả, route 404 với mọi ghế nên chưa xếp được). Tin thủ công không gắn đơn.
  const tin = chac(await goi(w, "POST", "/api/thong-bao", TQ, { tieuDe: "Tin thử quét", noiDung: "Nội dung tin thử quét", nguoiNhan: "noi-bo", quanTrong: true, clientRequestId: crypto.randomUUID() }), [201], "tin thủ công").json.id;
  const y = await donDayDu(w, "Ykw");
  // Task 6: chuyến «Kết thúc gián đoạn» KHÔNG khách, có từ trước S0 (màn cứu hộ trả 200, rỗng) — gieo thêm suất đã đóng của X7 sau S0.
  const gianDoan = chuyenDaChay(w, null, null, "CX-QUET-GD", "15:00", true);
  const muc = await nenMuc(w); // Task 5b: ba dòng mức có từ trước S0, chưa đơn nào chụp
  // Lát L7: dịch vụ nhận «Trả lúc check-in» của X13, và ngày bắt đầu luật sổ mới đã từng đặt rồi dừng (gieo X13 lặp lại đúng như vậy, nên màn cài đặt không đổi).
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZT1', 'Tour trả lúc check-in', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')");
  chac(await goi(w, "POST", "/api/tra-luc-checkin/dich-vu", TQ, { targetKind: "SERVICE", targetCode: "ZT1", allowed: true }), [200], "bật Trả lúc check-in");
  await datMoc(w, NGAY_HOM_NAY());
  await datMoc(w, null);
  await nenNguoiMua(w); // ADR-0250: bên đặt người mua mới của các đơn khách lẻ, có trước S0
  // Y lập 3 ngày trước (ô «gần nhất» của «Người lập» phải đổi khi có đơn mới hôm nay — ADR-0067).
  const truoc = new Date(Date.now() - 3 * 86400e3).toISOString();
  w.sqlite.prepare("UPDATE orders SET created_at = ? WHERE id = ?").run(truoc, y.id);
  const cookie = Object.fromEntries(await Promise.all(TAT_CA_GHE.map(async (g) => [g, `td_session=${await w.token(DINH_NGHIA[g].id)}`])));
  await w.token(THANH_VIEN); // phiên của mọi tài khoản dùng lúc gieo có TRƯỚC lượt S0 (màn «Phiên đăng nhập» không đổi vì việc gieo)
  return { w, cookie, f: { y, phieu: p.json?.id ?? p.json?.ticket?.id, xe: y.xe, tin, gianDoan, chuyenGianDoan: gianDoan.id, ...muc } };
}

// ---- Gieo dữ liệu SỔ của đơn sẽ xoá (Task 5: hàng chờ của sổ, ảnh biên lai, khoản nộp, cọc, phân định, khoá tháng — ADR-0165 Đ2–Đ3) -----------------------------------
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
const anhPng = () => ({ noiDung: Buffer.from(PNG).toString("base64") });
/** Ngày 1 của tháng TRƯỚC (giờ VN): khoản thu ghi lùi ngày ⇒ tháng đó thành «tháng khoá được kế tiếp» — bảng kiểm khoá tháng có dòng của đơn. */
const ngayThangTruoc = () => {
  const d = new Date(Date.now() + 7 * 3600e3);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
};
/**
 * Dữ liệu sổ gắn X1 (đơn đã xác nhận, bên đặt là tổ chức — đại lý): (1) khoản nộp của đại lý ĐANG CHỜ kèm ảnh đã lưu (chèn thẳng như dữ liệu đã có — ghế Đối tác là người quản lý,
 * không phải chính bên đặt nên không tự ghi được); (2) yêu cầu điều chỉnh chờ duyệt; (3) một dòng nhật ký «tự ghi đơn mình lập» chờ soát (chèn thẳng — ADR-0187: chỉ có khi người
 * ghi tiền là người lập đơn). Trả mã khoản nộp (tham số đường dẫn).
 */
async function gieoSoCuaX1(w, x1) {
  const at = new Date().toISOString();
  const nop = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO bil_agent_remittance (id, order_id, agent_party_id, amount, transfer_date, status_code, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, 20000, ?, 'PENDING', ?, ?, ?, ?)`).run(nop, x1.id, TO_CHUC, NGAY_HOM_NAY(), at, DOI_TAC, at, DOI_TAC);
  const khoaNop = `nop/${"a".repeat(32)}`;
  w.sqlite.prepare(`INSERT INTO bil_remittance_proof (id, remittance_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, 'png', ?, ?, ?, ?, ?, ?, ?)`).run(crypto.randomUUID(), nop, khoaNop, PNG.length, "b".repeat(64), at, at, DOI_TAC, at, DOI_TAC);
  await w.env.BIEN_LAI.put(khoaNop, PNG, { httpMetadata: { contentType: "image/png" } });
  const ct = w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id;
  chac(await goi(w, "POST", "/api/ledger/adjustments", KE_TOAN, { loai: "dieu_chinh", orderId: x1.id, benNo: `pty-${CHU}`, benDuocNo: ct, soTien: 10_000, loaiDong: "HELD", lyDo: "nhân viên giữ hộ tiền khách đưa thêm" }), [201], "yêu cầu điều chỉnh của X1");
  w.sqlite.prepare(`INSERT INTO audit_log (id, order_id, staff_id, action, target_type, target_id, detail, created_at, tu_ghi_don_minh_lap) VALUES (?, ?, ?, 'ledger_reversal', NULL, NULL, 'thử quét', ?, 1)`)
    .run(crypto.randomUUID(), x1.id, KE_TOAN, at);
  return { nop };
}
/**
 * Ảnh biên lai gắn X3 (khách lẻ — đơn đối tác chỉ nhận tiền mặt): ghế «SALES chủ đơn» khai hai khoản «Công ty thu» chuyển khoản (chờ Kế toán xác nhận — hàng chờ của sổ): (1) kèm ảnh,
 * rồi LÙI NGÀY về tháng trước (bảng kiểm khoá tháng của tháng đó có dòng của đơn); (2) có ảnh TẢI DỞ DANG quá mốc (hàng chờ dọn kho ảnh biên lai — chèn thẳng dòng ảnh chưa lưu).
 * Trả mã khoản có ảnh.
 */
async function gieoAnhBienLai(w, x) {
  const thu = (body) => goi(w, "POST", `/api/orders/${x.id}/payments`, CHU, body);
  // Ảnh chèn thẳng (người tải = người ghi khoản — trigger 0158): route chỉ nhận ảnh của khoản do tài khoản Đối tác ghi (ADR-0196 Đ1), mà đơn của đối tác không nhận chuyển khoản.
  const anh = (khoan, khoa, luu, luc) => w.sqlite.prepare(`INSERT INTO bil_receipt_proof (id, receipt_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, 'png', ?, ?, ?, ?, ?, ?, ?)`).run(crypto.randomUUID(), khoan, khoa, PNG.length, khoa.slice(4).padEnd(64, "0"), luu, luc, CHU, luc, CHU);
  chac(await thu({ soTien: 50_000, hinhThuc: "BANK_TRANSFER", nguoiThu: "cong_ty" }), [201], "khoản thu chuyển khoản (sẽ có ảnh)");
  const khoanAnh = w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND amount = 50000", x.id)[0].id;
  const at = new Date().toISOString();
  anh(khoanAnh, `bln/${"c".repeat(32)}`, at, at);
  await w.env.BIEN_LAI.put(`bln/${"c".repeat(32)}`, PNG, { httpMetadata: { contentType: "image/png" } });
  luiNgay(w, khoanAnh, ngayThangTruoc());
  chac(await thu({ soTien: 30_000, hinhThuc: "BANK_TRANSFER", nguoiThu: "cong_ty" }), [201], "khoản thu chuyển khoản thứ hai");
  const truoc = new Date(Date.now() - 2 * 86400e3).toISOString();
  anh(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND amount = 30000", x.id)[0].id, `bln/${"e".repeat(32)}`, null, truoc);
  // Ghế lai giữ tiền mặt của X3 (Kế toán ghi thay người thu) ⇒ «Sổ của tôi» của ghế lai có dòng của đơn sẽ xoá (vòng sửa 1).
  chac(await goi(w, "POST", `/api/orders/${x.id}/payments`, KE_TOAN, { soTien: 20_000, hinhThuc: "CASH", nguoiThu: { partyId: `pty-${LAI}` } }), [201], "ghế lai giữ tiền mặt");
  return { khoanAnh };
}
/**
 * Lùi ngày phát sinh của MỘT khoản thu (và phiếu sổ của nó) như dữ liệu của tháng trước — CHỈ CSDL thử: người không phải Kế toán không chọn được ngày, Kế toán ghi chuyển khoản công ty
 * thì phải có mã giao dịch (tự đối chiếu, không còn chờ). Gỡ trigger chỉ-thêm, sửa, DỰNG LẠI đúng câu cũ (khuôn haMocPhatHanh).
 */
function luiNgay(w, receiptId, ngay) {
  const ten = ["bil_payment_receipt_no_update", "bil_posting_no_update"];
  const cu = ten.map((t) => w.sqlite.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?").get(t).sql);
  for (const t of ten) w.sqlite.exec(`DROP TRIGGER ${t}`);
  w.sqlite.prepare("UPDATE bil_payment_receipt SET occurred_date = ? WHERE id = ?").run(ngay, receiptId);
  w.sqlite.prepare("UPDATE bil_posting SET occurred_date = ? WHERE id IN (SELECT posting_id FROM bil_debt_line WHERE receipt_id = ?)").run(ngay, receiptId);
  for (const sql of cu) w.sqlite.exec(sql);
}
const NGAY_HOM_NAY = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
/** X8: đơn khách lẻ ĐÃ HUỶ còn giữ cọc (ghế «SALES chủ đơn» thu tiền mặt rồi huỷ), loại huỷ cũ — Sổ cọc và đối chiếu (ADR-0165 tiêu chí 7: xoá rồi vẫn hiện, ghi «Đơn đã xoá»). */
async function donHuyGiuCoc(w, dau) {
  const r = chac(await goi(w, "POST", "/api/orders", CHU, { customerName: `Khách Huỷ Cọc ${dau}`, customerPhone: "0912345673", services: [dvDanhMuc(NGAY)] }), [201], `lập đơn huỷ giữ cọc ${dau}`);
  const id = r.json.order.id;
  chac(await goi(w, "POST", `/api/orders/${id}/status`, CHU, { status: "confirmed" }), [200], `xác nhận đơn huỷ giữ cọc ${dau}`);
  chac(await goi(w, "POST", `/api/orders/${id}/payments`, CHU, { soTien: 120_000, hinhThuc: "CASH", nguoiThu: "toi" }), [201], `thu cọc ${dau}`);
  chac(await goi(w, "POST", `/api/orders/${id}/status`, CHU, { status: "cancelled", lyDo: "KHACH_DOI_Y" }), [200], `huỷ đơn ${dau}`);
  // Đơn huỷ CŨ (trước 0079 — legacy = 1): màn «đối chiếu đã hoàn ngoài hệ thống» chỉ có đơn loại này. CHỈ CSDL thử: gỡ trigger chỉ-thêm, sửa, dựng lại đúng câu cũ (khuôn haMocPhatHanh).
  const t = w.sqlite.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'ord_cancel_reason_no_update'").get();
  w.sqlite.exec("DROP TRIGGER ord_cancel_reason_no_update");
  w.sqlite.prepare("UPDATE ord_cancel_reason SET legacy = 1 WHERE order_id = ?").run(id);
  w.sqlite.exec(t.sql);
  return { id, code: r.json.order.orderCode };
}
/** X9: đơn khách lẻ ĐÃ «Đối tác đã trả đủ» có phân định trách nhiệm (Kế toán đề nghị, Quản trị phân định ghế «SALES chủ đơn» chịu) — màn Phân định của văn phòng và «của tôi». */
async function donCoPhanDinh(w, dau) {
  const r = chac(await goi(w, "POST", "/api/orders", CHU, { customerName: `Khách Phân Định ${dau}`, customerPhone: "0912345674", handlerStaffId: HDV, services: [dvDanhMuc(NGAY_HOM_NAY())] }), [201], `lập đơn phân định ${dau}`); // ngày đi HÔM NAY: «Đối tác đã trả đủ» chỉ từ ngày đi
  const id = r.json.order.id;
  chac(await goi(w, "POST", `/api/orders/${id}/status`, CHU, { status: "confirmed" }), [200], `xác nhận đơn phân định ${dau}`);
  chac(await goi(w, "POST", `/api/orders/${id}/payments`, KE_TOAN, { soTien: 600_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }), [201], `thu đủ ${dau}`);
  chac(await goi(w, "POST", `/api/orders/${id}/delivered`, HDV, {}), [200], `khách đã trả đủ ${dau}`);
  const q = chac(await goi(w, "POST", "/api/ledger/phan-dinh", KE_TOAN, { orderId: id, soTien: 40_000, lyDo: "Khách phản ánh quên đón" }), [201], `đề nghị phân định ${dau}`).json.id;
  const pd = chac(await goi(w, "POST", `/api/ledger/phan-dinh/${q}/quyet`, QUAN_TRI, { soTien: 40_000, truongHop: "T6", coTienRa: true, lyDo: "Đã nghe hai bên trình bày", benChiuPartyId: `pty-${CHU}` }), [201], `phân định ${dau}`).json.id;
  chac(await goi(w, "POST", `/api/ledger/phan-dinh/${pd}/ghi`, KE_TOAN, { hinhThuc: "CASH" }), [201], `ghi sổ phân định ${dau}`); // «khoản của tôi» của bên chịu chỉ có sau khi ghi
  // Phân định thứ hai, bên chịu là ghế LAI (vòng sửa 1): «Phân định của tôi» của tài khoản giữ quyền Đối tác không được mang mã đơn đã xoá.
  const q2 = chac(await goi(w, "POST", "/api/ledger/phan-dinh", KE_TOAN, { orderId: id, soTien: 30_000, lyDo: "Khách phản ánh trễ giờ đón" }), [201], `đề nghị phân định thứ hai ${dau}`).json.id;
  const pd2 = chac(await goi(w, "POST", `/api/ledger/phan-dinh/${q2}/quyet`, QUAN_TRI, { soTien: 30_000, truongHop: "T6", coTienRa: true, lyDo: "Đã nghe hai bên trình bày", benChiuPartyId: `pty-${LAI}` }), [201], `phân định thứ hai ${dau}`).json.id;
  chac(await goi(w, "POST", `/api/ledger/phan-dinh/${pd2}/ghi`, KE_TOAN, { hinhThuc: "CASH" }), [201], `ghi sổ phân định thứ hai ${dau}`);
  return { id, code: r.json.order.orderCode };
}

// ---- Gieo Task 6: vé điện tử (X10), ảnh bàn giao (X1), suất gián đoạn (X7) -------------------------------------------------------------------------------------
/** Mã QR của hai vé Tour Đảo thử (bí mật như vé thật — chỉ ở thân lệnh quét, không ra phản hồi) và số sê-ri cấp sẵn (không bí mật — tham số tìm vé, biết TRƯỚC khi gieo). */
const MA_VE = ["TD1." + "Q".repeat(26), "TD1." + "R".repeat(26)];
export const SERI_VE = ["VE_QUETXOAA", "VE_QUETXOAB"];
/**
 * Lô vé Tour Đảo ZV1 (người lớn, đã vào kho) hai vé — chèn thẳng như lô đã xác nhận (route «xác nhận lô» chạy cấp bù cho mọi đơn còn thiếu; ở đây chỉ X10 được giữ vé). Ảnh vé ở kho giả.
 * Sinh SAU lượt S0 ⇒ hai route tham số lô ghi `sinhSau`; kho, danh sách lô, tìm vé là ngoại lệ «sổ vé» (SO_VE).
 */
async function loVeQuet(w) {
  const at = new Date().toISOString();
  const lo = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, source, created_at, updated_at) VALUES (?, 'ZV1', 'ADULT', 'Vé quét thử', 'ACTIVE', 'TOUR_DAO', ?, ?)").run(lo, at, at);
  for (let i = 0; i < MA_VE.length; i++) {
    const khoa = `ve/${String(i).repeat(32)}`;
    w.sqlite.prepare("INSERT INTO vdt_serial (serial, batch_id, created_at, updated_at) VALUES (?, ?, ?, ?)").run(SERI_VE[i], lo, at, at);
    w.sqlite.prepare(`INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, serial, created_at, updated_at)
       VALUES (?, ?, ?, '2026-01-01', '2099-12-31', ?, 'image/png', ?, ?, ?, 'AVAILABLE', ?, ?, ?)`).run(crypto.randomUUID(), lo, MA_VE[i], khoa, PNG.length, String(i + 1).repeat(64), at, SERI_VE[i], at, at);
    await w.env.VE_DIEN_TU.put(khoa, PNG, { httpMetadata: { contentType: "image/png" } });
  }
  return lo;
}
/**
 * X10 — đơn khách lẻ ĐÃ XÁC NHẬN, một dịch vụ ZV1 hai người lớn: máy giữ hai vé lúc xác nhận; người lập tạo đường dẫn cho khách (đóng dấu lộ hai vé); Quản trị quét «đã dùng» một vé.
 * Lượt nhạy S1 thấy: vé của đơn, đường dẫn công khai, ảnh vé, kho / lô / tìm vé, lượt quét. Trước khi xoá (`xoaDon`) phải trả vé (điều kiện Xoá — ADR-0164 Đ2): bỏ lượt quét
 * (vé đã dùng chặn mọi đường trả vé), huỷ từng vé ở Kho vé (vé đã lộ thành vé huỷ), rồi xoá.
 */
async function donCoVe(w, dau) {
  const r = chac(await goi(w, "POST", "/api/orders", CHU, { customerName: `Khách Có Vé ${dau}`, customerPhone: "0912345675", services: [dvVe("ZV1", NGAY)] }), [201], `lập đơn có vé ${dau}`);
  const id = r.json.order.id;
  chac(await goi(w, "POST", `/api/orders/${id}/status`, CHU, { status: "confirmed" }), [200], `xác nhận đơn có vé ${dau}`);
  // ADR-0250 (bản 3) — cách dựng thứ hai: vé Tour Đảo TỰ MỞ (không cổng «chưa thu đủ») chỉ còn ở ĐƠN KHÁCH LẺ KIỂU CŨ, mà bài cần tác dụng của lô xác nhận thật (máy giữ vé)
  // ⇒ xác nhận qua route với bên đặt người mua mới (mặc định của khung), rồi đưa đơn về dấu đơn cũ. Bản chụp thương mại vẫn mang người hưởng — bài không đọc bản chụp / sổ hoa hồng của X10.
  w.sqlite.prepare(`UPDATE orders SET booker_partner_snapshot = 0, partner_cash_only = 0, booker_party_id = NULL, confirmed_at = ${truocMocBd1("confirmed_at")} WHERE id = ?`).run(id);
  const pb = w.q("SELECT id FROM vdt_allocation WHERE order_id = ? AND released_at IS NULL ORDER BY slot_no", id).map((x) => x.id);
  assert.equal(pb.length, 2, "gieo: máy giữ đủ hai vé cho đơn có vé lúc xác nhận");
  const dd = chac(await goi(w, "POST", "/api/ve/duong-dan", CHU, { orderId: id }), [200, 201], `đường dẫn vé cho khách ${dau}`);
  const q = chac(await goi(w, "POST", "/api/ve/quet", QUAN_TRI, { ma: MA_VE[0], xacNhan: { lechNgay: true, chuaThu: true, vuotKhach: true } }), [200], `quét vé ${dau}`);
  assert.equal(q.json.ghi, "DA_TINH", `gieo: lượt quét «đã dùng» — ${q.text.slice(0, 200)}`);
  return { id, code: r.json.order.orderCode, phanBo: pb[0], veToken: dd.json.duongDan.replace(/^\/ve\//, ""), luotQuet: q.json.lanQuetId };
}
/**
 * Ảnh bàn giao của X1 do ghế Hướng dẫn viên tải: (1) một ảnh ĐÃ LƯU (xem danh sách, xem ảnh lớn); (2) một ảnh TẢI DỞ DANG quá mốc (hàng chờ dọn kho của Toàn quyền). Chèn thẳng
 * (route tải cần chính sách riêng tư có số năm giữ ảnh — khung thử không có): dòng sạch rồi đánh dấu đã lưu như `datAnh` (trigger chỉ cho dòng mới sạch).
 */
async function gieoAnhBanGiao(w, x) {
  const chen = (id, k, luc) => w.sqlite.prepare(`INSERT INTO abg_photo (id, order_id, order_service_id, transfer_leg_id, task_kind, note, thumb_key, view_key, thumb_size, view_size, content_hash, retain_until,
       created_at, created_by, updated_at, updated_by) VALUES (?, ?, NULL, NULL, 'GIAO_KHACH', NULL, ?, ?, ?, ?, ?, '2099-01-01T00:00:00.000Z', ?, ?, ?, ?)`)
    .run(id, x.id, `abg/${k}1${"0".repeat(30)}`, `abg/${k}2${"0".repeat(30)}`, PNG.length, PNG.length, k.repeat(64), luc, HDV, luc, HDV);
  const at = new Date().toISOString();
  const anh = crypto.randomUUID();
  chen(anh, "a", at);
  w.sqlite.prepare("UPDATE abg_photo SET stored_at = ?, updated_at = ? WHERE id = ?").run(at, at, anh);
  for (const khoa of [`abg/a1${"0".repeat(30)}`, `abg/a2${"0".repeat(30)}`]) await w.env.ANH_BAN_GIAO.put(khoa, PNG, { httpMetadata: { contentType: "image/jpeg" } });
  chen(crypto.randomUUID(), "b", new Date(Date.now() - 2 * 86400e3).toISOString()); // tải dở dang từ hai ngày trước
  return { anh };
}

// ---- Gieo Task 5b (chủ C7 «theo khuyến nghị cả bốn»): ba dòng mức đã chụp (X11, X12), một lần Từ chối (X3) -----------------------------------------------------
/**
 * Hai tổ chức riêng mang CÙNG một loại đối tác mới + BA dòng mức của riêng chúng, có TRƯỚC S0 (xem trước «Sửa» của cả ba là «huỷ–thay» — chưa đơn nào chụp): mức theo loại chỉ cho ZB1
 * (bậc 4); gắn loại ↔ chính sách A (dòng mọi dịch vụ — bậc 9); gắn đối tác (chỉ tổ chức thứ hai) ↔ chính sách B (dòng chỉ ZM2 — bậc 10). Có gắn riêng thì mức của loại bị bỏ hẳn
 * (`chonMuc`, src/modules/pricing/rules.ts) ⇒ gắn loại và gắn đối tác cần hai đơn khác bên đặt: X11 (ZB1 + ZM1), X12 (ZM2).
 */
async function nenMuc(w) {
  const loai = chac(await goi(w, "POST", "/api/pricing/loai-doi-tac", KE_TOAN, { ten: "Đại lý quét mức" }), [201], "thêm loại đối tác").json.loai.code;
  for (const [id, ten] of [[TO_CHUC_MUC, "Đại lý Mức Quét"], [TO_CHUC_GAN_RIENG, "Đại lý Gắn Riêng Quét"]]) {
    w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(id, ten, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)").run(id, AT, AT);
    chac(await goi(w, "POST", `/api/parties/${id}/roles`, QUAN_TRI, { roleTypeCode: loai }), [201], `gắn loại cho ${ten}`);
  }
  const mucHoaHong = chac(await goi(w, "POST", "/api/pricing/hoa-hong", KE_TOAN, { doiTuong: { loai: "VAI", code: loai }, phamVi: "SERVICE", catalogCode: "ZB1", kieu: "RATE", tyLeBp: 1000, tuNgay: "2026-01-01" }), [201], "mức theo loại").json.dong.id;
  const chinhSach = async (ten, dong) => {
    const code = chac(await goi(w, "POST", "/api/pricing/muc-ta", KE_TOAN, { ten }), [201], `chính sách ${ten}`).json.muc.code;
    chac(await goi(w, "POST", `/api/pricing/muc-ta/${code}/dong`, KE_TOAN, { kieu: "RATE", tuNgay: "2026-01-01", ...dong }), [201], `dòng của ${ten}`);
    return code;
  };
  const taA = await chinhSach("Chính sách quét A", { phamVi: "ALL", tyLeBp: 800 });
  const taB = await chinhSach("Chính sách quét B", { phamVi: "SERVICE", catalogCode: "ZM2", tyLeBp: 600 });
  const ganLoai = chac(await goi(w, "POST", "/api/pricing/muc-ta/gan", KE_TOAN, { loai, muc: taA, tuNgay: "2026-01-01" }), [201], "gắn loại").json.gan.id;
  chac(await goi(w, "POST", `/api/pricing/ho-so/${TO_CHUC_GAN_RIENG}/muc-rieng`, KE_TOAN, { muc: taB, tuNgay: "2026-01-01" }), [201], "gắn đối tác");
  const ganRieng = w.q("SELECT id FROM prc_party_tier WHERE party_id = ? AND voided_at IS NULL", TO_CHUC_GAN_RIENG)[0].id;
  return { mucHoaHong, ganLoai, ganRieng };
}
/** Đơn đã xác nhận của ghế «SALES chủ đơn», bên đặt `benDat`, các dịch vụ `ma` — lúc xác nhận mỗi dịch vụ chụp một dòng mức (bài gieo kiểm đủ, không thiếu mức). */
async function donCoMuc(w, dau, benDat, ma) {
  const dv = (m) => ({ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: m, pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: NGAY, legs: [] });
  const r = chac(await goi(w, "POST", "/api/orders", CHU, { customerName: `Khách Có Mức ${dau}`, customerPhone: "0912345676", bookerPartyId: benDat, services: ma.map(dv) }), [201], `lập đơn có mức ${dau}`);
  const id = r.json.order.id;
  chac(await goi(w, "POST", `/api/orders/${id}/status`, CHU, { status: "confirmed" }), [200], `xác nhận đơn có mức ${dau}`);
  const chup = w.q("SELECT s.catalog_code AS ma, t.commission_status AS s, t.missing_reason AS ly, t.commission_rule_id AS r FROM ord_service_terms t JOIN order_service s ON s.id = t.order_service_id WHERE t.order_id = ?", id);
  assert.ok(chup.length === ma.length && chup.every((c) => c.s === "SET"), `gieo: ${dau} chụp đủ dòng mức — ${JSON.stringify(chup)}`);
  return { id, code: r.json.order.orderCode, chup };
}
/** Một lần Từ chối của ghế Hướng dẫn viên trên X3 (tuần này) — chèn thẳng: Từ chối qua route cần ghế đó đang phụ trách X3, mà nhận rồi từ chối đổi cả hàng chờ nhận của X3. */
function tuChoiX3(w, x3) {
  const at = new Date().toISOString();
  w.sqlite.prepare(`INSERT INTO dsp_release_event (id, seq, party_id, order_id, kind_code, reason_code, occurred_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, (SELECT coalesce(max(seq), 0) + 1 FROM dsp_release_event), ?, ?, 'REFUSE', 'BAN_LICH', ?, ?, ?, ?, ?)`).run(crypto.randomUUID(), `pty-${HDV}`, x3.id, at, at, HDV, at, HDV);
}

// ---- Đơn theo luật sổ mới (ADR-0283, 0284, 0287 — lát L7) ----
/** Quản trị hệ thống đặt ngày bắt đầu luật sổ mới (`ngay` null = dừng) qua route thật. */
async function datMoc(w, ngay) {
  const { tuLuc } = chac(await goi(w, "GET", "/api/moc-so-luong-a", TQ), [200], "đọc ngày bắt đầu").json;
  chac(await goi(w, "POST", "/api/moc-so-luong-a", TQ, { ngay, tuLucDaDoc: tuLuc }), [200], "đặt ngày bắt đầu");
}
/**
 * X13 — đơn DẤU 1 chưa chốt của khung: bên đặt là tổ chức ghế Đối tác quản lý, «Trả lúc check-in», khách đã trả đối tác 200.000, nhờ thu hộ 400.000 (tổng 600.000), Hướng dẫn viên phụ trách
 * đã báo thu 150.000 tiền mặt, Kế toán chưa xác nhận. Ngày bắt đầu chỉ bật quanh lúc xác nhận rồi dừng, để mọi đơn khác giữ luật cũ và màn cài đặt trước, sau như nhau.
 */
async function donLuatMoi(w, dau) {
  await datMoc(w, NGAY_HOM_NAY());
  const r = chac(await goi(w, "POST", "/api/orders", CHU, { customerName: `Khách Luật Mới ${dau}`, customerPhone: "0912345677", bookerPartyId: TO_CHUC, handlerStaffId: HDV, paymentTerm: "PREPAID", traLucCheckin: true,
    declaredDeposit: 200_000, nhoThuHo: 400_000, services: [{ ...dvDanhMuc(NGAY), catalogCode: "ZT1" }] }), [201], `lập đơn luật mới ${dau}`);
  const id = r.json.order.id;
  chac(await goi(w, "POST", `/api/orders/${id}/status`, CHU, { status: "confirmed" }), [200], `xác nhận đơn luật mới ${dau}`);
  await datMoc(w, null);
  chac(await goi(w, "POST", `/api/orders/${id}/payments`, HDV, { soTien: 150_000, hinhThuc: "CASH", nguoiThu: "toi" }), [201], `báo thu ${dau}`);
  const x = chac(await goi(w, "POST", "/api/orders/can-thu", HDV, { orderIds: [id] }), [200], "số cần thu").json.canThu[id];
  assert.deepEqual([x?.canThu, x?.choXacNhan], [250_000, 150_000], "gieo: đơn luật mới có số cần thu và khoản chờ Kế toán");
  return { id, code: r.json.order.orderCode };
}

/**
 * X14 — đơn theo luật sổ mới ĐÃ qua bước chốt: hướng dẫn viên thu hộ cả 600.000 tiền mặt, Kế toán xác nhận, chốt thật ⇒ phiếu chốt có dòng nghĩa vụ và dòng thu hộ; rồi một yêu cầu điều chỉnh
 * trên loại dòng mới còn chờ duyệt. Bên đặt là tổ chức có mức hoa hồng (cùng dòng mức theo loại với X11): thiếu mức thì không chốt được. Các màn sổ (Sổ công nợ, chi tiết một bên, khoá tháng, yêu cầu điều chỉnh, Phiếu sau chốt) đọc đơn này.
 */
async function donLuatMoiDaChot(w, dau) {
  await datMoc(w, NGAY_HOM_NAY());
  const r = chac(await goi(w, "POST", "/api/orders", CHU, { customerName: `Khách Đã Chốt ${dau}`, customerPhone: "0912345679", bookerPartyId: TO_CHUC_MUC, handlerStaffId: HDV, paymentTerm: "PREPAID", declaredDeposit: 0,
    services: [dvDanhMuc(NGAY_HOM_NAY())] }), [201], `lập đơn luật mới ${dau}`);
  const id = r.json.order.id;
  chac(await goi(w, "POST", `/api/orders/${id}/status`, CHU, { status: "confirmed" }), [200], `xác nhận đơn luật mới ${dau}`);
  await datMoc(w, null);
  chac(await goi(w, "POST", `/api/orders/${id}/payments`, HDV, { soTien: 600_000, hinhThuc: "CASH", nguoiThu: "toi" }), [201], `báo thu ${dau}`);
  const khoan = w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ?", id)[0].id;
  chac(await goi(w, "POST", `/api/ledger/counterparty-receipts/${khoan}/confirm`, KE_TOAN, { vuotDaXem: 60_000 }), [200], `xác nhận tiền mặt ${dau}`); // đối tác nợ 540.000 (mức 10%), thu hộ 600.000: vượt 60.000
  chac(await goi(w, "POST", `/api/orders/${id}/delivered`, KE_TOAN, {}), [200], `bước chốt ${dau}`);
  assert.deepEqual(w.q("SELECT kind_code AS k FROM bil_debt_line WHERE order_id = ? AND kind_code IN ('MUA_GIA_DAI_LY', 'THU_HO') ORDER BY kind_code", id).map((x) => x.k), ["MUA_GIA_DAI_LY", "THU_HO"], "gieo: phiếu chốt có đủ hai dòng mới");
  const congTy = w.q("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p;
  chac(await goi(w, "POST", "/api/ledger/adjustments", KE_TOAN, { loai: "dieu_chinh", orderId: id, benNo: congTy, benDuocNo: TO_CHUC_MUC, soTien: 1_000, loaiDong: "MUA_GIA_DAI_LY", lyDo: "Giảm số phải trả sau khi chốt" }), [201], `yêu cầu điều chỉnh ${dau}`);
  return { id, code: r.json.order.orderCode };
}

/** Gieo các đơn SẼ XOÁ (còn sống). */
export async function gieoDonSeXoa(w, f) {
  const x1 = await donDayDu(w, "Zq7");
  Object.assign(x1, await gieoSoCuaX1(w, x1), await gieoAnhBanGiao(w, x1));
  w.sqlite.prepare("UPDATE fbk_ticket SET order_id = ?, order_code = ? WHERE id = ?").run(x1.id, x1.code, f.phieu);
  const x2 = await donNhap(w, "Zq7 Hai");
  const x3 = await donChoNhan(w, "Zq7 Ba");
  Object.assign(x3, await gieoAnhBienLai(w, x3));
  // Task 6: nháp chờ văn phòng CÓ chặng đón ngày đi ⇒ lịch điều phối đếm nháp (`soNhap`, `leg_lich_chung_nhap`) — phải rời lịch khi xoá.
  const x4 = await donNhap(w, "Zq7 Bốn", CHU, { bookerPartyId: TO_CHUC, services: [dvDanhMuc(NGAY, [changDi(NGAY, "11:00")])] });
  choVanPhong(w, x4.id);
  const x5 = await donNhap(w, "Zq7 Năm", THANH_VIEN, { tuCach: TO_CHUC, paymentTerm: "CREDIT" });
  chac(await goi(w, "POST", `/api/orders/${x5.id}/gui-quan-ly`, THANH_VIEN, {}), [200, 201], "thành viên gửi người quản lý");
  const x6 = donChuaChup(w, "Zq7 Sáu");
  const x7 = await donChangChuaXep(w, "Zq7 Bảy");
  suatGianDoan(w, f.gianDoan, w.q("SELECT id FROM ord_transfer_leg WHERE order_id = ? AND closed_at IS NULL", x7.id)[0].id); // Task 6: chặng của X7 vừa bị gián đoạn — màn cứu hộ
  const x8 = await donHuyGiuCoc(w, "Zq7 Tám");
  const x9 = await donCoPhanDinh(w, "Zq7 Chín");
  const loVe = await loVeQuet(w);
  const x10 = await donCoVe(w, "Zq7 Mười");
  const x11 = await donCoMuc(w, "Zq7 Mười Một", TO_CHUC_MUC, ["ZB1", "ZM1"]); // mức theo loại (ZB1) + gắn loại (ZM1)
  assert.ok(x11.chup.some((c) => c.r === f.mucHoaHong), "gieo: X11 chụp đúng dòng mức theo loại");
  const x12 = await donCoMuc(w, "Zq7 Mười Hai", TO_CHUC_GAN_RIENG, ["ZM2"]); // gắn đối tác
  const x13 = await donLuatMoi(w, "Zq7 Mười Ba");
  const x14 = await donLuatMoiDaChot(w, "Zq7 Mười Bốn");
  tuChoiX3(w, x3);
  return { ...f, x1, chuyenX: x1.chuyen, loVe, veToken: x10.veToken, xoa: [x1, x2, x3, x4, x5, x6, x7, x8, x9, x10, x11, x12, x13, x14] };
}
/** Xoá: X1 (có tiền), X3, X6, X7, X8 (đã huỷ, còn giữ cọc), X9 (đã giao, có phân định), X10 (đã trả vé), X11, X12 (có mức đã chụp), X13 (luật sổ mới, còn khoản chờ), X14 (luật sổ mới, đã chốt) qua route thật của Toàn quyền; ba nháp chèn thẳng dòng Thùng rác. */
export async function xoaDon(w, f) {
  const [x1, x2, x3, x4, x5, x6, x7, x8, x9, x10, x11, x12, x13, x14] = f.xoa;
  // X10 (Task 6): trả vé trước khi xoá (ADR-0164 Đ2 «không còn vé đã cấp chưa đóng») qua route thật của Kho vé, đơn GIỮ trạng thái đã xác nhận (huỷ đơn thì các route của đơn trả
  // mã của đơn huỷ chứ không phải của đơn đã xoá): bỏ lượt quét «đã dùng» (vé đã dùng chặn mọi đường trả vé), rồi huỷ từng vé (vé đã gửi khách — gõ bốn chữ cuối số sê-ri; kho hết
  // vé nên máy không cấp vé thay). Các số của kho vé đổi ở BƯỚC NÀY chứ không ở lệnh Xoá — bài quét không tách được hai bước, nên các route kho vé là ngoại lệ «sổ vé» (SO_VE).
  chac(await goi(w, "POST", `/api/ve/quet/${x10.luotQuet}/bo`, QUAN_TRI, { lyDo: "Quét nhầm khi thử" }), [200], `bỏ lượt quét ${x10.code}`);
  for (const seri of SERI_VE) {
    chac(await goi(w, "POST", "/api/ve/huy-ve", KE_TOAN, { soSeri: seri, lyDo: "Khách đổi ý không đi nữa", xacNhanBonCuoi: seri.slice(-4) }), [200], `huỷ vé ${seri}`);
  }
  assert.equal(w.q("SELECT count(*) AS n FROM vdt_allocation WHERE order_id = ? AND released_at IS NULL", x10.id)[0].n, 0, "gieo: vé của đơn có vé đã trả");
  for (const x of [x1, x3, x6, x7, x8, x9, x10, x11, x12, x13, x14]) chac(await goi(w, "POST", `/api/orders/${x.id}/xoa`, TQ, { lyDo: "Nhập trùng đơn, xoá thử" }), [200], `xoá ${x.code}`);
  for (const x of [x2, x4, x5]) xoaThang(w, x.id);
}

// ---- Lượt gọi + chuẩn hoá ---------------------------------------------------------------------------------------------------------------------------------

const ISO_GIO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
/** Bỏ dấu thời gian ISO CÓ GIỜ (khoá hay giá trị) — GIỮ ngày không giờ (ô «gần nhất» của «Người lập» là ngày). Thân không phải JSON: thay dấu thời gian bằng «<lúc>». */
/** Thân đã chuẩn hoá, bỏ mọi khoá `nhanDon` (nhãn «Đơn đã xoá» của sổ) — cho phép so SO_GIU_NGUYEN chỉ nói về số. */
export function boNhanDon(chuan) {
  try {
    return JSON.stringify(JSON.parse(chuan, (k, v) => (k === "nhanDon" ? undefined : v)));
  } catch {
    return chuan;
  }
}
export function chuanHoa(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    return text.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, "<lúc>");
  }
  const di = (v) => {
    if (Array.isArray(v)) return v.map(di);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([, x]) => !(typeof x === "string" && ISO_GIO.test(x))).map(([k, x]) => [k, di(x)]));
    return v;
  };
  return JSON.stringify(di(j));
}

/**
 * GHI CÂU SQL theo route (cổng đủ danh sách): bọc `w.env.DB` — mọi câu `prepare` / `batch` / `exec` của ứng dụng (kể cả hàm tiêm của gốc lắp ráp) ghi vào tập của route đang gọi.
 * Chỉ ghi, không đổi câu: câu trả về vẫn là câu của D1 giả (chế độ nghiêm của `batch` không đổi).
 */
function ghiCauSql(w) {
  const goc = w.env.DB;
  const ghi = (sql) => w.cauSql?.add(sql);
  w.env.DB = {
    prepare: (sql) => (ghi(sql), goc.prepare(sql)),
    batch: (stmts) => (stmts.forEach((x) => ghi(x.sql)), goc.batch(stmts)),
    exec: (sql) => (ghi(sql), goc.exec(sql)),
  };
}
/**
 * Cột TRỎ ĐƠN / dòng con của đơn (ở bảng của đơn lẫn bảng module khác: khoản thu, chuyến, vé, ảnh, phiếu…). Nghiêng về «có»: mọi cột kết thúc `order_id`, cột trỏ dịch vụ / dòng của đơn,
 * chặng, hành khách.
 */
const COT_TRO_DON = /order_id$|^order_service_id$|^order_item_id$|^leg_id$|^passenger_key$|^passenger_row_id$/;
/**
 * NGUỒN DỮ LIỆU ĐƠN — tính MÁY từ lược đồ CSDL thử (không ghi tay), cùng một lượt với BANG_CAU_HINH_DON:
 *   bảng: `orders` + mọi bảng có cột trỏ đơn + mọi bảng có đường khoá ngoại (bắc cầu, tới điểm dừng) tới các bảng đó;
 *   view: mọi view mà câu định nghĩa (`sqlite_master.sql`, bắc cầu qua view khác) nhắc một bảng / view của tập.
 * BẢNG CẤU HÌNH của module đơn = bảng `ord_*` KHÔNG thuộc tập (vd `ord_manual_service_policy`) — câu chỉ nhắc chúng không phải đọc dữ liệu đơn.
 */
export const { NGUON_DON, BANG_CAU_HINH_DON } = (() => {
  const db = openDb();
  try {
    const bang = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
    const view = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'view'").all().map((r) => ({ name: r.name, ten: new Set((r.sql ?? "").toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? []) }));
    const nguon = new Set(["orders"]);
    for (const t of bang) if (db.prepare("SELECT name FROM pragma_table_info(?)").all(t).some((c) => COT_TRO_DON.test(c.name))) nguon.add(t);
    const fk = new Map(bang.map((t) => [t, db.prepare('SELECT "table" AS den FROM pragma_foreign_key_list(?)').all(t).map((r) => r.den)]));
    for (let doi = true; doi; ) {
      doi = false;
      for (const t of bang) if (!nguon.has(t) && fk.get(t).some((d) => nguon.has(d))) { nguon.add(t); doi = true; }
      for (const v of view) if (!nguon.has(v.name) && [...v.ten].some((x) => nguon.has(x))) { nguon.add(v.name); doi = true; }
    }
    return { NGUON_DON: nguon, BANG_CAU_HINH_DON: new Set(bang.filter((t) => t.startsWith("ord_") && !nguon.has(t))) };
  } finally {
    db.close();
  }
})();
/**
 * Câu SQL đọc DỮ LIỆU ĐƠN: nhắc một tên thuộc NGUON_DON (bảng / view, kể cả view của module khác như `v_bil_party_balance`, `v_dsp_order_handler`, `v_aud_*`), một cột trỏ đơn, hoặc một
 * tên `ord_*` / `v_ord_*` không thuộc BANG_CAU_HINH_DON. Nghiêng về «có» khi không chắc.
 */
export function docDuLieuDon(sql) {
  const ten = sql.toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? [];
  return ten.some((x) => NGUON_DON.has(x) || COT_TRO_DON.test(x) || (/^(?:v_)?ord_/.test(x) && !BANG_CAU_HINH_DON.has(x)));
}

async function luot(w, cookie, routes, f) {
  const kq = new Map();
  for (const k of routes) {
    for (const g of loiGoi(k, f)) {
      for (const ghe of CONG_KHAI.has(k) ? [KHACH] : TAT_CA_GHE) {
        w.cauSql = new Set();
        const r = await w.call(g.method, g.duong, { headers: ghe === KHACH ? {} : { cookie: cookie[ghe] }, body: g.than });
        const docDon = [...w.cauSql].some(docDuLieuDon);
        w.cauSql = null;
        kq.set(`${k}|${g.bien}|${ghe}`, { k, bien: g.bien, ghe, duong: g.duong, ganDon: !!g.ganDon, sinhSau: !!g.sinhSau, status: r.status, text: r.text, chuan: chuanHoa(r.text), docDon });
      }
    }
  }
  return kq;
}

// ---- Dấu vết ------------------------------------------------------------------------------------------------------------------------------------------------

const thoat = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Dấu vết của các đơn đã xoá: [loại, mẫu]. Mã đơn / id khớp NGUYÊN chữ (không khớp giữa chữ dài hơn). */
function dauVet(f) {
  const ds = [["Zq7", /Zq7/]];
  for (const x of f.xoa) {
    ds.push(["maDon", new RegExp(`(?<![A-Za-z0-9-])${thoat(x.code)}(?![A-Za-z0-9])`)]);
    ds.push(["maDon", new RegExp(`(?<![A-Za-z0-9])${thoat(x.code.replaceAll("-", ""))}(?![A-Za-z0-9])`)]); // nội dung chuyển khoản: mã đơn bỏ gạch (đặc tả QR §4.3)
    ds.push(["id", new RegExp(thoat(x.id), "i")]);
  }
  return ds;
}
/** Loại dấu vết thân `text` mang mà thân S0 `goc` (cùng lời gọi) không mang. */
const vetMoi = (text, goc, ds) => [...new Set(ds.filter(([, re]) => re.test(text) && !(goc !== undefined && re.test(goc))).map(([l]) => l))];

// ---- Bài của một phần ------------------------------------------------------------------------------------------------------------------------------------

const duocThayCuaToanQuyen = (k, ganDon) => ganDon || TRANG_TOAN_QUYEN[k] !== undefined;
/** ADR-0288 Đ1 (chủ duyệt 2026-12-26): Quản trị thấy khối «Đơn hàng» của trang «Dữ liệu đã xoá» và phần xem trước «Xoá hẳn» — đúng hai route, đúng một ghế. */
const QUAN_TRI_DUOC_THAY = ["GET /api/orders/thung-rac", "POST /api/orders/xoa-han/xem-truoc"];

/** Đăng ký các bài của phần `phan` (0-based). */
export async function kiemPhan(phan) {
  const batDau = Date.now();
  const routes = routeCuaPhan(phan);
  const nhan = `[phần ${phan + 1}/${SO_PHAN}]`;
  const { w, cookie, f: nen } = await dungTheGioi();
  const s0 = await luot(w, cookie, routes, nen);
  const s0b = await luot(w, cookie, routes, nen);
  const f = await gieoDonSeXoa(w, nen);
  const s1 = await luot(w, cookie, routes, f);
  await xoaDon(w, f);
  const nhapNguoiLapXoa = nhapNguoiLapDaXoa(w, f);
  const s2 = await luot(w, cookie, routes, f);
  const gio = Date.now() - batDau;
  const ds = dauVet(f);
  /** Lỗi từng (route, biến thể, ghế) ở S2. */
  const loi = new Map();
  const ghiLoi = (k, s) => loi.set(k, [...(loi.get(k) ?? []), s]);
  /** (route) thấy đơn ở lượt nhạy S1. */
  const nhay = new Set();
  for (const [khoa, r2] of s2) {
    const { k, ghe } = r2;
    const r0 = s0b.get(khoa);
    const r1 = s1.get(khoa);
    const ngoaiLe = NGOAI_LE_CO_CHU_Y[k];
    const laTq = ghe === GHE_TOAN_QUYEN;
    const vetS1 = vetMoi(r1.text, s0.get(khoa)?.text, ds).length > 0;
    const thayS1 = vetS1 || (r0 !== undefined && !KHAC_HOP_LE[k] && r1.chuan !== r0.chuan) || (r1.ganDon && r1.status >= 200 && r1.status < 300);
    if (thayS1) nhay.add(k);
    if (laTq && duocThayCuaToanQuyen(k, r2.ganDon)) continue;
    if (ghe === "ADMIN" && QUAN_TRI_DUOC_THAY.includes(k)) continue;
    // (a) dấu vết. Biến thể «?q=<mã đơn>»: route VỌNG LẠI chữ tìm (S0 «?q=Zq7» đã chứa «Zq7») thì mã đơn trong thân là chữ tìm, không phải đơn — bỏ dấu mã đơn cho route đó.
    const vongLai = r2.bien === "qMa" && (s0.get(`${k}|q|${ghe}`)?.text ?? "").includes(CHU_TIM);
    const vet = vetMoi(r2.text, s0.get(khoa)?.text, ds).filter((l) => !(vongLai && l === "maDon"));
    const duocPhep = ngoaiLe && !LA_NGOAI(ghe) ? ngoaiLe.dauVetDuocPhep : [];
    const vetLo = vet.filter((l) => !duocPhep.includes(l));
    if (vetLo.length) ghiLoi(k, `${ghe}${r2.bien ? ` (?${r2.bien})` : ""}: thân có dấu ${vetLo.join(", ")}`);
    // (c) đường dẫn gắn đơn: ghế THẤY đơn khi còn sống (S1 2xx) ⇒ 410 «Dữ liệu này đã bị xoá» (hợp đồng của kế hoạch cho chi tiết, biên nhận, QR, vé…); ghế KHÔNG thấy ⇒ giữ đúng mã cũ
    // (403 / 404 không đổi thành 410 — không ai dò được đơn nào đã xoá).
    if (r2.ganDon && !ngoaiLe) {
      const s1Thay = r1.status >= 200 && r1.status < 300;
      if (s1Thay && r2.status !== 410) ghiLoi(k, `${ghe}${r2.bien ? ` (${r2.bien})` : ""}: đường dẫn của đơn đã xoá trả ${r2.status} (ghế này thấy đơn khi còn sống — cần 410)`);
      if (!s1Thay && r2.status !== r1.status) ghiLoi(k, `${ghe}${r2.bien ? ` (${r2.bien})` : ""}: mã đổi ${r1.status} → ${r2.status} sau khi xoá (ghế không được xem đơn — dò được đơn đã xoá)`);
    }
    // (b) số
    if (r0 !== undefined && !r2.ganDon && !r2.sinhSau && !KHAC_HOP_LE[k] && !(ngoaiLe && ngoaiLe.soDuocDoi) && r2.chuan !== r0.chuan) {
      ghiLoi(k, `${ghe}${r2.bien ? ` (?${r2.bien})` : ""}: thân khác lượt trước khi gieo (số đếm / số tiền / danh sách còn tính đơn đã xoá)`);
    }
    // DANH SÁCH rời đi, số ở lại (C2): mảng danh sách S2 == S0′ — một dòng sót chỉ mang số tiền cũng đỏ.
    const layDs = DANH_SACH_ROI_DI[k];
    if (layDs && r0 !== undefined && r2.status >= 200 && r2.status < 300 && JSON.stringify(layDs(JSON.parse(r2.chuan))) !== JSON.stringify(layDs(JSON.parse(r0.chuan)))) {
      ghiLoi(k, `${ghe}${r2.bien ? ` (?${r2.bien})` : ""}: danh sách đơn khác lượt trước khi gieo (dòng của đơn đã xoá còn trong danh sách — chủ chọn C2: chỉ số được giữ)`);
    }
    // ngoại lệ GIỮ DÒNG (`giuDong`, mặc định dauVetDuocPhep khác rỗng): thấy đơn ở S1 mà S2 vẫn trả 2xx ⇒ phải có «Đơn đã xoá» ở chỗ tên (mọi ghế, kể cả ghế bên ngoài)
    if (ngoaiLe && (ngoaiLe.giuDong ?? ngoaiLe.dauVetDuocPhep.length > 0) && vetS1 && r2.status >= 200 && r2.status < 300 && !r2.text.includes("Đơn đã xoá")) {
      ghiLoi(k, `${ghe}: ngoại lệ giữ dòng mà thân không có chữ «Đơn đã xoá» ở chỗ tên`);
    }
  }

  test(`${nhan} khung thử: gieo đủ, ${routes.length} route × ${TAT_CA_GHE.length} ghế × 4 lượt (${gio} ms)`, () => {
    assert.ok(routes.length > 0, "phần này không có route");
    // Không lượt nào có 500: route 500 ở S1 chưa bao giờ «thấy» đơn ⇒ S2 sạch cũng không chứng minh gì.
    for (const [ten, luotGoi] of [["S0", s0], ["S0′", s0b], ["S1", s1], ["S2", s2]]) for (const [, r] of luotGoi) assert.notEqual(r.status, 500, `${ten}: ${r.k}${r.bien ? ` (${r.bien})` : ""} — ${r.ghe}: 500 ${r.text.slice(0, 200)}`);
  });

  test(`${nhan} [tĩnh] nối dây: đúng ${SO_PHAN} tệp src/thung-rac-quet-duong-doc-<n>.test.ts, tệp thứ n gọi đúng một lần kiemPhan(n−1)`, () => {
    assert.deepEqual(loiNoiDay(), []);
  });

  test(`${nhan} S0 == S0′ (chuẩn hoá đúng; route tự đổi giữa hai lần gọi phải có tên ở KHAC_HOP_LE)`, () => {
    const lech = [...s0].filter(([khoa, r]) => !KHAC_HOP_LE[r.k] && s0b.get(khoa).chuan !== r.chuan).map(([khoa]) => khoa);
    assert.deepEqual(lech, []);
  });

  test(`${nhan} lượt nhạy: route ở PHAI_NHAY thấy đơn sẽ xoá khi còn sống (gieo đủ)`, () => {
    const thieu = PHAI_NHAY.filter((k) => routes.includes(k) && !nhay.has(k));
    assert.deepEqual(thieu, [], "gieo không đủ: route này không thấy đơn ngay cả khi đơn còn sống — bài quét rỗng nghĩa");
  });

  test(`${nhan} đơn đã xoá không lộ ở route đọc nào ngoài CHUA_LOC_DON (dấu vết, số, đường dẫn)`, () => {
    const lo = [...loi.keys()].filter((k) => !CHUA_LOC_DON.includes(k)).sort();
    assert.deepEqual(lo.map((k) => `${k}: ${loi.get(k).slice(0, 3).join(" | ")}`), []);
  });

  test(`${nhan} số giữ nguyên khi xoá (C2, ADR-0165 Đ2): ${SO_GIU_NGUYEN.filter((k) => routes.includes(k)).join(", ") || "không route nào ở phần này"} — S2 == S1`, () => {
    // Bỏ nhãn «Đơn đã xoá» (`nhanDon`, ADR-0165 Đ3 — dòng của sổ giữ nguyên, chỉ THÊM nhãn) trước khi so: phép này chỉ nói về SỐ. Nhãn có mặt đúng chỗ là phép giữ dòng ở trên.
    const lech = [...s2].filter(([khoa, r]) => SO_GIU_NGUYEN.includes(r.k) && boNhanDon(s1.get(khoa).chuan) !== boNhanDon(r.chuan)).map(([khoa]) => khoa);
    assert.deepEqual(lech, [], "số đổi khi xoá đơn — số này phải tính cả đơn đã xoá");
    // Chống bài rỗng: số phải THỰC SỰ tính đơn sẽ xoá khi đơn còn sống (S1 khác S0′ với ít nhất một ghế / biến thể) — không thì «giữ nguyên» chẳng chứng minh gì.
    const rong = SO_GIU_NGUYEN.filter((k) => routes.includes(k) && ![...s1].some(([khoa, r]) => r.k === k && s0b.has(khoa) && s0b.get(khoa).chuan !== r.chuan));
    assert.deepEqual(rong, [], "route này không đổi khi gieo đơn — gieo không đủ để kiểm «giữ nguyên»");
  });

  const soChuyen = Object.keys(SO_CHUYEN_GIU_NGUYEN).filter((k) => routes.includes(k));
  if (soChuyen.length > 0) {
    test(`${nhan} số của chuyến đã kết thúc giữ nguyên khi xoá (ADR-0164 Đ3): ${soChuyen.join(", ")} — số suất, số người từng điểm S2 == S1`, () => {
      let coSuat = 0;
      const lech = [];
      for (const [khoa, r2] of s2) {
        const trich = SO_CHUYEN_GIU_NGUYEN[r2.k];
        const r1 = s1.get(khoa);
        if (!trich || !r1 || r1.status < 200 || r1.status >= 300 || r2.status < 200 || r2.status >= 300) continue;
        const [a, b] = [trich(JSON.parse(r1.text)), trich(JSON.parse(r2.text))];
        if (a[0] > 0) coSuat++;
        if (JSON.stringify(a) !== JSON.stringify(b)) lech.push(`${khoa}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`);
      }
      assert.deepEqual(lech, [], "số khách của chuyến đã kết thúc đổi khi xoá đơn");
      assert.ok(coSuat > 0, "chống bài rỗng: không chuyến nào có suất ở lượt nhạy");
    });
  }

  test(`${nhan} danh sách rời đi, số ở lại (C2): ${Object.keys(DANH_SACH_ROI_DI).filter((k) => routes.includes(k)).join(", ") || "không route nào ở phần này"} — chống bài rỗng: đơn sẽ xoá có trong danh sách ở lượt nhạy`, () => {
    const rong = Object.keys(DANH_SACH_ROI_DI).filter((k) => routes.includes(k)).filter((k) => ![...s1].some(([khoa, r]) => {
      const r0 = s0b.get(khoa);
      return r.k === k && r0 !== undefined && r.status >= 200 && r.status < 300 && JSON.stringify(DANH_SACH_ROI_DI[k](JSON.parse(r.chuan))) !== JSON.stringify(DANH_SACH_ROI_DI[k](JSON.parse(r0.chuan)));
    }));
    assert.deepEqual(rong, [], "danh sách của route này không có đơn sẽ xoá ngay cả khi đơn còn sống — phép «danh sách rời đi» rỗng nghĩa");
  });

  test(`${nhan} CHUA_NHAY chỉ co lại: route có tên mà đã thấy đơn sẽ xoá ở lượt nhạy ⇒ đỏ (chuyển sang PHAI_NHAY); KHONG_VOI_TOI không bao giờ thấy đơn`, () => {
    const daNhay = Object.keys(CHUA_NHAY).filter((k) => routes.includes(k) && nhay.has(k));
    assert.deepEqual(daNhay, [], "route này đã thấy đơn ở S1 — bỏ khỏi CHUA_NHAY, thêm vào PHAI_NHAY");
    const sai = Object.keys(KHONG_VOI_TOI).filter((k) => routes.includes(k) && nhay.has(k));
    assert.deepEqual(sai, [], "route ghi «không với tới» mà thấy đơn ở S1 — lý do sai");
  });

  // CỔNG ĐỦ DANH SÁCH (ADR-0164 Đ4 «thêm route mới mà quên lọc thì bài này bắt»): route không thấy đơn ở S1 thì phải được XẾP — máy tự xếp «không đọc đơn» khi có ghế nhận 2xx ở S1
  // và MỌI câu SQL các lời gọi S1 của route đã chạy không nhắc nguồn đơn (docDuLieuDon); còn lại phải có tên ở một danh sách. Route mới đọc đơn mà gieo chưa tới ⇒ đỏ, buộc gieo tới rồi ghi PHAI_NHAY (CHUA_NHAY rỗng — Task 5b).
  const s1Cua = (k) => [...s1.values()].filter((r) => r.k === k);
  const tuXep = routes.filter((k) => !nhay.has(k) && s1Cua(k).some((r) => r.status >= 200 && r.status < 300) && !s1Cua(k).some((r) => r.docDon));
  test(`${nhan} cổng đủ danh sách: mọi route quét được xếp — thấy đơn ở S1 (${routes.filter((k) => nhay.has(k)).length}), máy tự xếp «không đọc đơn» (${tuXep.length}: có ghế 2xx ở S1, mọi câu SQL không nhắc nguồn đơn — ${NGUON_DON.size} bảng / view tính từ lược đồ, trừ ${BANG_CAU_HINH_DON.size} bảng cấu hình ord_*), hoặc có tên ở PHAI_NHAY / CHUA_NHAY / KHONG_VOI_TOI / KHONG_DOC_DON / TRANG_TOAN_QUYEN`, () => {
    const coTen = (k) => PHAI_NHAY.includes(k) || CHUA_NHAY[k] !== undefined || KHONG_VOI_TOI[k] !== undefined || KHONG_DOC_DON[k] !== undefined || TRANG_TOAN_QUYEN[k] !== undefined;
    const chuaXep = routes.filter((k) => !nhay.has(k) && !tuXep.includes(k) && !coTen(k));
    assert.deepEqual(chuaXep, [], "route chưa được xếp: đọc đơn mà gieo chưa tới ⇒ gieo cho route thấy đơn ở S1 rồi ghi PHAI_NHAY (CHUA_NHAY phải rỗng); chắc chắn không đọc đơn ⇒ KHONG_DOC_DON (kèm lý do)");
    const thua = Object.keys(KHONG_DOC_DON).filter((k) => routes.includes(k) && tuXep.includes(k));
    assert.deepEqual(thua, [], "KHONG_DOC_DON thừa: máy đã tự xếp route này — bỏ dòng ghi tay");
    const sai = Object.keys(KHONG_DOC_DON).filter((k) => routes.includes(k) && nhay.has(k));
    assert.deepEqual(sai, [], "KHONG_DOC_DON sai: route này thấy đơn ở S1");
  });

  test(`${nhan} CHUA_LOC_DON chỉ co lại: route có tên mà không còn lộ ⇒ đỏ («chưa lọc thừa»)`, () => {
    const thua = CHUA_LOC_DON.filter((k) => routes.includes(k) && !loi.has(k));
    assert.deepEqual(thua, [], "route này đã lọc xong — bỏ khỏi CHUA_LOC_DON");
  });

  const chiTiet = CHI_TIET_DON.filter((k) => routes.includes(k));
  if (chiTiet.length > 0) {
    test(`${nhan} chi tiết theo mã đơn (${chiTiet.join(", ")}), mọi đơn đã xoá: ghế thấy đơn khi còn sống → 410 «${CAU_DA_XOA}» không nội dung; ghế không thấy → giữ nguyên mã cũ (không dò được); Toàn quyền → 200, chi tiết đơn kèm daXoa: true`, () => {
      let thay = 0;
      let moC6 = 0;
      for (const [khoa, r2] of s2) {
        if (!chiTiet.includes(r2.k)) continue;
        const r1 = s1.get(khoa);
        const ten = `${r2.k}${r2.bien ? ` (${r2.bien})` : ""} — ${r2.ghe}`;
        if (r2.ghe === GHE_TOAN_QUYEN) {
          // C6 (chủ 1/12, «theo khuyến nghị»; ngoại lệ có tên của ADR-0135): nháp do CHÍNH người lập xoá — khi còn sống Toàn quyền 404 như mọi nháp người khác, sau khi xoá Toàn quyền
          // mở được từ trang «Thùng rác» (200, daXoa). CHỈ chi tiết đơn; nháp do người khác đặt vào Thùng rác (X5: người lập là thành viên, dòng ghi người xoá khác) giữ 404.
          // Nháp người lập xoá mà Toàn quyền ĐÃ xem được khi còn sống (X4 — nhánh người xét duyệt) đi phép so chung bên dưới (200 cả hai lượt).
          if (r2.k === "GET /api/orders/:id" && nhapNguoiLapXoa.has(r2.bien) && r1.status === 404) {
            moC6++;
            assert.equal(r2.status, 200, `${ten}: nháp người lập đã xoá — Toàn quyền mở được (C6): ${r2.text.slice(0, 200)}`);
            assert.equal(JSON.parse(r2.text).daXoa, true, `${ten}: daXoa`);
            continue;
          }
          assert.equal(r2.status, r1.status, `${ten}: Toàn quyền mở thẳng được như khi đơn còn sống`);
          if (r2.status === 200 && r2.k === "GET /api/orders/:id") {
            assert.equal(JSON.parse(r2.text).daXoa, true, `${ten}: daXoa`);
            assert.equal(JSON.parse(r1.text).daXoa, undefined, `${ten}: đơn còn sống không mang daXoa`);
          }
          continue;
        }
        if (r1.status === 200) {
          thay++;
          assert.equal(r2.status, 410, `${ten}: ${r2.text.slice(0, 200)}`);
          assert.deepEqual(JSON.parse(r2.text), { error: { code: "da_xoa", message: CAU_DA_XOA } }, ten);
        } else assert.equal(r2.status, r1.status, `${ten}: ghế không được xem đơn khi còn sống — mã phải giữ nguyên (${r1.status})`);
      }
      assert.ok(thay >= 5, `chống bài rỗng: chỉ ${thay} (route, đơn, ghế) thấy đơn khi còn sống`);
      if (chiTiet.includes("GET /api/orders/:id")) assert.ok(moC6 >= 1, `chống bài rỗng (C6): ${nhapNguoiLapXoa.size} nháp người lập đã xoá, không nháp nào Toàn quyền 404 khi còn sống rồi 200 sau khi xoá`);
      if (chiTiet.includes("GET /api/orders/:id")) assert.equal(s2.get(`GET /api/orders/:id||${GHE_TOAN_QUYEN}`).status, 200, "Toàn quyền mở thẳng X1");
    });
  }

  if (phan === 0) {
    kiemTinh();
    // Mọi ghế xem được danh sách đơn thấy Y; không thấy đơn đã xoá.
    test("đối chứng: đơn còn sống hiện ở /api/orders", async () => {
      for (const ghe of ["SALES chủ đơn", "SALES phụ trách (isSalesOwner)", "SALES_MANAGER", "ACCOUNTING", "ADMIN", "FIELD được giao", "PARTNER bên đặt + người quản lý tổ chức", GHE_TOAN_QUYEN]) {
        const r = await w.call("GET", "/api/orders?limit=100", { headers: { cookie: cookie[ghe] } });
        assert.equal(r.status, 200, `${ghe}: ${r.text.slice(0, 200)}`);
        const ma = r.json.orders.map((o) => o.orderCode);
        assert.ok(ma.includes(f.y.code), `${ghe}: phải thấy đơn đối chứng ${f.y.code} — thấy [${ma}]`);
        assert.deepEqual(vetMoi(r.text, undefined, ds), [], `${ghe}: không dấu vết đơn đã xoá`);
      }
    });
    // Cùng phép so (chuanHoa) của bài quét: một đơn còn sống mới phải làm thân khác đi.
    test("đối chứng: so trước / sau bắt được khi gieo thêm một đơn còn sống", async () => {
      const DO = [["GET /api/orders/dashboard", "SALES chủ đơn"], ["GET /api/orders/dem-nhap", "SALES chủ đơn"], ["GET /api/orders/pool", "FIELD được giao"], ["GET /api/orders", "SALES chủ đơn"],
        ["GET /api/orders/nguoi-lap", "ADMIN"], ["GET /api/ledger/unpaid-summary", "ACCOUNTING"]];
      const chup = async () => Promise.all(DO.map(async ([k, ghe]) => chuanHoa((await w.call("GET", k.slice(4), { headers: { cookie: cookie[ghe] } })).text)));
      const truoc = await chup();
      await donChoNhan(w, "Wv5 Sống");
      await donNhap(w, "Wv5 Nháp Sống");
      const sau = await chup();
      const khongDoi = DO.filter((_, i) => sau[i] === truoc[i]).map(([k, ghe]) => `${k} — ${ghe}`);
      assert.deepEqual(khongDoi, [], "phép so không thấy một đơn còn sống mới — bài quét số rỗng nghĩa");
    });
  }

  return { w, s0, s0b, s1, s2, loi, nhay, f };
}

/** Route chi tiết theo mã đơn của module orders (Task 4 lọc): 410 cho người không phải Toàn quyền. */
const CHI_TIET_DON = ["GET /api/orders/:id", "GET /api/orders/:id/passengers", "GET /api/orders/:id/thuong-mai"];
/** Tên biến thể của đơn thứ `i` trong `f.xoa` (X1 = "", Xn = "xn") — MỘT chỗ cho nơi dựng biến thể và nơi tra ngược. */
const bienCuaDon = (i) => (i === 0 ? "" : `x${i + 1}`);
/**
 * Biến thể là nháp do CHÍNH người lập đưa vào Thùng rác (ngoại lệ C6) — TRA THEO DỮ LIỆU đã gieo (nháp, dòng Thùng rác mở ghi người xoá = người lập), không ghim cứng thứ tự gieo
 * (Task 8, điểm hoãn từ soát Task 7). Hôm nay X2 và X4 (`xoaThang` ghi người xoá = CHU; X5 do thành viên lập); X4 Toàn quyền đã xem được khi còn sống (nhánh người xét duyệt).
 */
function nhapNguoiLapDaXoa(w, f) {
  const cau = w.sqlite.prepare(`SELECT 1 AS co FROM orders o JOIN ord_order_trash t ON t.order_id = o.id AND t.restored_at IS NULL
    WHERE o.id = ? AND o.status = 'draft' AND t.deleted_by = o.staff_id`);
  return new Set(f.xoa.flatMap((x, i) => (cau.get(x.id) ? [bienCuaDon(i)] : [])));
}

/** Kiểm TĨNH (không gọi máy chủ) — chạy ở phần 1. */
function kiemTinh() {
  // Kế hoạch Task 6 Bước 2: hết Task 6 không còn route đọc nào ĐANG LỘ đơn đã xoá. Thêm route mới mà lộ ⇒ bài «không lộ ở route đọc nào» đỏ; không được thêm tên vào đây để qua.
  test("CHUA_LOC_DON rỗng", () => {
    assert.deepEqual(CHUA_LOC_DON, []);
  });
  // Task 5b (chủ trả lời C7, 1/12): không còn route đọc đơn nào mà bài quét chưa làm cho thấy đơn sẽ xoá. Route mới đọc đơn mà gieo chưa tới ⇒ phải gieo, không ghi tên vào đây.
  test("CHUA_NHAY rỗng", () => {
    assert.deepEqual(CHUA_NHAY, {});
  });
  const bangNguon = [...NGUON_DON].filter((x) => !x.startsWith("v_")).length;
  test(`[tĩnh] nguồn dữ liệu đơn tính từ lược đồ: ${bangNguon} bảng + ${NGUON_DON.size - bangNguon} view; bảng cấu hình ord_* (${BANG_CAU_HINH_DON.size}): ${[...BANG_CAU_HINH_DON].sort().join(", ")} — bộ xếp «đọc đơn» nhận đủ ba loại`, () => {
    // Ba loại câu mà tên không lộ chữ «order» / «ord_»: bảng của module khác có cột trỏ đơn, bảng con chỉ tới được qua khoá ngoại, view của module khác đọc bảng đơn.
    for (const cau of ["SELECT id, amount FROM bil_payment_receipt WHERE id = ?1", "SELECT body FROM fbk_message WHERE ticket_id = ?1", "SELECT * FROM v_bil_party_balance", "SELECT staff_id FROM v_dsp_order_handler", "SELECT count(*) FROM v_aud_tu_ghi"]) {
      assert.equal(docDuLieuDon(cau), true, `phải xếp «đọc đơn»: ${cau}`);
    }
    for (const cau of ["SELECT label FROM v_stf_staff_label WHERE id = ?1", "SELECT enabled FROM ord_manual_service_policy ORDER BY valid_from_at DESC LIMIT 1", "SELECT * FROM stf_permission"]) {
      assert.equal(docDuLieuDon(cau), false, `không đọc đơn: ${cau}`);
    }
    for (const t of ["orders", "order_service", "bil_payment_receipt", "bil_debt_line", "vc_trip_allocation", "vdt_allocation", "fbk_ticket", "fbk_message", "vc_trip_event", "v_bil_party_balance", "v_dsp_order_handler"]) {
      assert.ok(NGUON_DON.has(t), `${t} phải thuộc nguồn dữ liệu đơn`);
    }
  });
  test("[tĩnh] chia phần: mọi route quét ở ĐÚNG một phần, không phần rỗng; quét mọi GET + mọi route POST chỉ đọc (kèm thân gửi lên), KHÔNG quét POST /api/ve/quet", () => {
    const phan = Array.from({ length: SO_PHAN }, (_, i) => routeCuaPhan(i));
    assert.ok(phan.every((p) => p.length > 0), "có phần rỗng");
    const gop = phan.flat().sort();
    assert.deepEqual(gop, [...ROUTE_QUET].sort(), "hợp các phần ≠ toàn bộ route quét (bỏ sót / trùng)");
    assert.equal(new Set(gop).size, gop.length, "một route ở hai phần");
    const khongGet = ROUTE_QUET.filter((k) => !k.startsWith("GET "));
    for (const k of ["POST /api/ledger/balances", "POST /api/parties/:id/merge/preview"]) assert.ok(khongGet.includes(k), `${k} phải được quét`);
    assert.ok(!ROUTE_QUET.includes("POST /api/ve/quet"));
    assert.deepEqual(khongGet, [...ROUTE_CHI_DOC].sort(), "route POST được quét ≠ danh sách «chỉ đọc»");
    assert.deepEqual(Object.keys(THAN_GUI).sort(), khongGet, "mỗi route POST được quét có đúng một dòng THAN_GUI");
    assert.ok(ROUTE_QUET.length >= 230, `chống bài rỗng: chỉ ${ROUTE_QUET.length} route quét`);
  });
  test("[tĩnh] route GHI không qua cổng mà trả mã đơn / số của đơn (TRA_MA_DON, TRA_DON_CON_LO): tên là route ghi có thật của hai danh sách, có lý do, không trùng; phần còn lộ chỉ co lại; hàng rào H8 nhận đúng", () => {
    const ghi = { ...KHONG_CHAM_DON, ...MIEN_CONG_DON_DA_XOA };
    for (const [k, v] of Object.entries({ ...TRA_MA_DON, ...TRA_DON_CON_LO })) {
      assert.ok(k in ghi, `${k}: không còn ở danh sách route ghi không qua cổng — gỡ dòng`);
      assert.ok(!ROUTE_CHI_DOC.includes(k), `${k}: route chỉ đọc thì được quét, không khai ở đây`);
      assert.ok(typeof v === "string" && v.trim().length >= 40, `${k}: thiếu lý do`);
    }
    assert.deepEqual(Object.keys(TRA_MA_DON).filter((k) => k in TRA_DON_CON_LO), [], "một route ở cả hai bảng");
    assert.ok(Object.keys(TRA_DON_CON_LO).length <= TRAN_CON_LO && TRAN_CON_LO <= 0, "phần còn lộ chỉ co lại (2 lúc lập 2026-12-03, 0 từ bản 3.64)");
    const ma = "TD-20261203-0001";
    assert.match(loiTraMaDon("POST", "/api/parties/pty-1/contacts", "{}", `{"a":"${ma}"}`) ?? "", /^H8: POST \/api\/parties\/:id\/contacts/, "route ghi chưa khai trả mã đơn");
    assert.equal(loiTraMaDon("POST", "/api/parties/pty-1/contacts", `{"a":"${ma}"}`, `{"a":"${ma}"}`), null, "mã do chính lời gọi gửi lên");
    assert.equal(loiTraMaDon("POST", "/api/ve/quet", "{}", `{"a":"${ma}"}`), null, "route đã khai");
    assert.equal(loiTraMaDon("POST", "/api/orders/o1/money-edit", "{}", `{"a":"${ma}"}`), null, "route qua cổng (410 trước mọi dữ liệu)");
    assert.equal(loiTraMaDon("GET", "/api/orders", "", ma), null, "GET do bài quét đường đọc lo");
  });
  test("[tĩnh] THAM_SO khai ĐỦ: mọi route quét có tham số `:x` có đúng một dòng (đường dẫn sinh ra không còn `:`); không dòng thừa", () => {
    const can = ROUTE_QUET.filter((k) => k.includes(":")).sort();
    assert.deepEqual(Object.keys(THAM_SO).sort(), can);
    const gia = { ...f0Gia, x1: { id: GIA, khoanThu: GIA, code: "X" } };
    for (const k of can) assert.ok(!THAM_SO[k](gia, gia.x1).duong.split("?")[0].includes(":"), `${k}: còn tham số chưa thay`);
  });
  test("[tĩnh] danh sách: tên ở CHUA_LOC_DON, NGOAI_LE_CO_CHU_Y, KHAC_HOP_LE, PHAI_NHAY, TRUY_VAN là route quét có thật; CHUA_LOC_DON không trùng; số tính từ đơn không vào ngoại lệ", () => {
    for (const [ten, ds] of [["CHUA_LOC_DON", CHUA_LOC_DON], ["NGOAI_LE_CO_CHU_Y", Object.keys(NGOAI_LE_CO_CHU_Y)], ["DANH_SACH_ROI_DI", Object.keys(DANH_SACH_ROI_DI)], ["SO_CHUYEN_GIU_NGUYEN", Object.keys(SO_CHUYEN_GIU_NGUYEN)], ["KHAC_HOP_LE", Object.keys(KHAC_HOP_LE)], ["PHAI_NHAY", PHAI_NHAY], ["TRUY_VAN", Object.keys(TRUY_VAN)], ["SO_GIU_NGUYEN", SO_GIU_NGUYEN], ["CHUA_NHAY", Object.keys(CHUA_NHAY)], ["KHONG_VOI_TOI", Object.keys(KHONG_VOI_TOI)], ["KHONG_DOC_DON", Object.keys(KHONG_DOC_DON)], ["TRANG_TOAN_QUYEN", Object.keys(TRANG_TOAN_QUYEN)]]) {
      assert.deepEqual(ds.filter((k) => !ROUTE_QUET.includes(k)), [], `${ten}: tên không phải route quét`);
    }
    assert.equal(new Set(CHUA_LOC_DON).size, CHUA_LOC_DON.length, "CHUA_LOC_DON có tên trùng");
    // ADR-0165 Đ2 (kế hoạch Task 4): «Còn thiếu tiền», số tiền theo đơn — tính từ đơn ⇒ PHẢI lọc, không bao giờ là ngoại lệ.
    for (const k of ["GET /api/ledger/unpaid-summary", "POST /api/ledger/balances", "GET /api/ledger/doi-tac-no", "GET /api/cong-no/cua-toi", "GET /api/orders/dashboard"]) assert.ok(!NGOAI_LE_CO_CHU_Y[k], `${k} tính từ đơn — phải lọc`);
    for (const [k, v] of Object.entries(NGOAI_LE_CO_CHU_Y)) {
      assert.ok(typeof v.lyDo === "string" && v.lyDo.length > 10, `${k}: thiếu lý do`);
      assert.ok(v.dauVetDuocPhep.every((d) => d === "maDon" || d === "id") && typeof v.soDuocDoi === "boolean" && (v.giuDong === undefined || typeof v.giuDong === "boolean"), `${k}: sai dạng`);
    }
    for (const [k, v] of Object.entries({ ...KHAC_HOP_LE, ...CHUA_NHAY, ...KHONG_VOI_TOI, ...KHONG_DOC_DON, ...TRANG_TOAN_QUYEN })) assert.ok(typeof v === "string" && v.length > 10, `${k}: thiếu lý do / thiếu «cần gieo gì»`);
    // Một route ở đúng một trạng thái xếp: phải nhạy, chưa nhạy (chờ gieo), không với tới, không đọc đơn, trang của Toàn quyền.
    const nhom = [PHAI_NHAY, Object.keys(CHUA_NHAY), Object.keys(KHONG_VOI_TOI), Object.keys(KHONG_DOC_DON), Object.keys(TRANG_TOAN_QUYEN)].flat();
    assert.equal(new Set(nhom).size, nhom.length, "một route ở hai danh sách PHAI_NHAY / CHUA_NHAY / KHONG_VOI_TOI / KHONG_DOC_DON / TRANG_TOAN_QUYEN");
    // Bảng cấu hình tính máy: đúng là bảng của orders (tiền tố ord_), không chứa bảng dữ liệu đơn đã biết.
    assert.ok(BANG_CAU_HINH_DON.size > 0 && [...BANG_CAU_HINH_DON].every((t) => t.startsWith("ord_")));
    for (const t of ["ord_transfer_leg", "ord_passenger", "ord_service_terms", "ord_service_terms_pax", "ord_order_trash", "ord_confirm_request"]) assert.ok(!BANG_CAU_HINH_DON.has(t), `${t} là dữ liệu đơn`);
    // Mười bảy route đọc dưới /api/ledger (đếm 1/12: 16; 24/12: + thẻ «Đối tác nợ», số của Phiếu công nợ — tính từ đơn ⇒ nhóm PHẢI lọc): mỗi route hoặc PHẢI lọc (tính từ
    // đơn) hoặc có tên ở ngoại lệ — không route nào trôi giữa hai nhóm.
    const ledger = ROUTE_QUET.filter((k) => k.includes(" /api/ledger"));
    assert.equal(ledger.length, 17, `số route đọc dưới /api/ledger đổi (${ledger.length}) — phân route mới theo ADR-0165 Đ2`);
    assert.deepEqual(ledger.filter((k) => !NGOAI_LE_CO_CHU_Y[k]).sort(), ["GET /api/ledger/doi-tac-no", "GET /api/ledger/unpaid-summary", "POST /api/ledger/balances"]);
  });
}
