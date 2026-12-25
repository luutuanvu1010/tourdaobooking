// Trang «Cài đặt lập đơn» (/cai-dat-lap-don — đặc tả 2026-11-26 menu Thiết lập nhiều tầng, câu 3; chủ duyệt «Duyệt cả ba»): mười một công tắc lập đơn của Toàn quyền,
// trước nằm ở trang Tôi (ADR-0227 Đ2). Chốt chặn `moTrang` của bảng mục (ô settings.ops); mỗi thẻ vẫn chỉ hiện khi máy chủ trả `doiDuoc`, máy chủ kiểm lại khi ghi. Không innerHTML.
import { ganCaiDatMocSo } from "./moc-so-cai-dat";
import { ganCaiDatNhapTay } from "./nhap-tay-cai-dat";
import { ganCaiDatAnKhach } from "./an-khach-cai-dat";
import { ganCongTacDoiTac } from "./cong-tac-doi-tac-cai-dat";
import { ganCaiDatGioDon } from "./gio-don-cai-dat";
import { ganCaiDatPhiDonBienNhan } from "./phi-don-bien-nhan-cai-dat";
import { ganCaiDatNoiDon } from "./noi-don-cai-dat";
import { ganCaiDatChanChuaGio } from "./chan-chua-gio-cai-dat";
import { ganCaiDatODatCoc } from "./o-dat-coc-cai-dat";
import { ganCaiDatOBangLai } from "./o-bang-lai-cai-dat";
import { moTrang } from "../src/shared/muc-giao-dien";
import { byId } from "./dom";
import { can } from "../src/shared/permissions";
import { initShell, showError } from "./shell";

const staff = await initShell();

// Mỗi công tắc giữ nguyên dòng gắn như khi còn ở trang Tôi (điều kiện can(staff, "settings.ops") ngay trước lời gọi — các bài nối dây đọc khuôn này).
if (!moTrang("caiDatLapDon", staff)) showError(byId("error"), "Trang này chỉ Quản trị hệ thống dùng được.");

// Khối gom (khung gốc, khuôn đợt E): hiện khi có ít nhất một mục con đang hiện (mục con tự hiện sau khi máy chủ trả `doiDuoc`) — người không phải Toàn quyền không thấy khối rỗng.
{
  const nhom = byId("cai-dat-lap-don");
  const xet = (): void => { nhom.hidden = !nhom.querySelector(":scope > section:not([hidden])"); };
  new MutationObserver(xet).observe(nhom, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
}

// ADR-0283 Đ1: ngày bắt đầu cách ghi sổ mới — đứng đầu trang để thấy ngay chưa đặt hay đã đặt; chỉ Quản trị hệ thống (ô settings.ops; máy chủ kiểm lại).
if (can(staff, "settings.ops")) void ganCaiDatMocSo(byId("moc-so-cai-dat"));

// ---- Dịch vụ nhập tay (ADR-0061 điều 6): công tắc bật / tắt — chỉ Toàn quyền (ô settings.ops; máy chủ kiểm lại) ----
if (can(staff, "settings.ops")) void ganCaiDatNhapTay(byId("nhap-tay-cai-dat"));

// ---- Ẩn thông tin khách khi đối tác đặt vé (ADR-0154 Đ2.1): công tắc bật / tắt — chỉ Toàn quyền (ô settings.ops; máy chủ kiểm lại), cạnh «Dịch vụ nhập tay» ----
if (can(staff, "settings.ops")) void ganCaiDatAnKhach(byId("an-khach-cai-dat"));
// ADR-0228 Đ1: «Đối tác không nhập danh sách hành khách» — tách khỏi công tắc trên; ngay dưới nó.
if (can(staff, "settings.ops")) void ganCongTacDoiTac(byId("hanh-khach-dt-cai-dat"), "hanhKhach");
// ADR-0228 Đ2: «Đơn đối tác không cần đủ tên khách» — ngay dưới công tắc danh sách hành khách.
if (can(staff, "settings.ops")) void ganCongTacDoiTac(byId("mien-du-ten-cai-dat"), "mienDuTen");
// ADR-0193 mục 1: «Bắt buộc giờ đón cho đơn đối tác» — chỉ Toàn quyền (ô settings.ops; máy chủ kiểm lại), ngay dưới «Ẩn thông tin khách».
if (can(staff, "settings.ops")) void ganCaiDatGioDon(byId("gio-don-cai-dat"));
// ADR-0228 Đ3: «Đơn đối tác không cần giờ đón» — ngay dưới «Bắt buộc giờ đón».
if (can(staff, "settings.ops")) void ganCongTacDoiTac(byId("khong-can-gio-cai-dat"), "gioDon");
// ADR-0218 Đ3.4: «Hiện riêng phí đưa đón trên biên nhận khách lẻ» — chỉ Toàn quyền (ô settings.ops; máy chủ kiểm lại).
if (can(staff, "settings.ops")) void ganCaiDatPhiDonBienNhan(byId("phi-don-bien-nhan-cai-dat"));
// ADR-0221 Đ1: «Đối tác không nhập nơi đón» — chỉ Toàn quyền (ô settings.ops; máy chủ kiểm lại), ngay dưới «Bắt buộc giờ đón».
if (can(staff, "settings.ops")) void ganCaiDatNoiDon(byId("noi-don-cai-dat"));
// ADR-0227 Đ1: «Chặn đơn chưa có giờ đón khi sát ngày đón» — chỉ Toàn quyền (ô settings.ops; máy chủ kiểm lại), cuối nhóm «Cài đặt lập đơn».
if (can(staff, "settings.ops")) void ganCaiDatChanChuaGio(byId("chan-chua-gio-cai-dat"));
// ADR-0236 Đ2, Đ3 (lệnh chủ 26/11): «Ô khách đặt cọc cho đối tác» và «Ô bằng lái trên phiếu đăng ký» — chỉ Toàn quyền (ô settings.ops như cả nhóm; chủ 26/11 «không thay đổi quyền của Quản trị»; máy chủ kiểm lại khi ghi), cuối nhóm.
if (can(staff, "settings.ops")) void ganCaiDatODatCoc(byId("o-dat-coc-cai-dat"));
if (can(staff, "settings.ops")) ganCaiDatOBangLai(byId("o-bang-lai-cai-dat"));
