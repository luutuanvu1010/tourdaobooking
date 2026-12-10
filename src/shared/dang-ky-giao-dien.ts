// Chữ của trang công khai «Đăng ký làm đối tác» và của hàng chờ phiếu đăng ký (đợt 1 Task 12). Thuần, chỉ dữ liệu.
// Chữ chủ đã duyệt «theo khuyến nghị» (docs/superpowers/specs/2026-11-15-dang-ky-dot-1-luot-a/PHU-LUC.md): tên nút của người đăng ký, ba nút kết thúc xác minh, nút của Nhân sự,
// «Chưa kích hoạt», câu đóng đăng ký, lối vào ở màn Đăng nhập. Chữ còn lại do AI viết, chờ chủ chọn (BANG-THAM-CHIEU — khái niệm «Chữ của trang đăng ký đối tác»).

import type { KHU_TO_CHUC, KhuO } from "./dang-ky-truong.ts";
import { O_TEP_TO_CHUC } from "./dang-ky-o-tep.ts";

/** PHU-LUC lượt A, «Câu khi đang đóng đăng ký» (nguyên văn). Cùng câu với 409 `registration_closed` của bước nhập mã. */
export const CAU_DONG_DANG_KY = "Tour Đảo tạm ngừng nhận đăng ký mới.";
/** PHU-LUC lượt A, «Lối vào ở màn Đăng nhập». */
export const LOI_VAO_DANG_KY = "Đăng ký làm đối tác";

/** Ô của phần tổ chức mà phiếu còn tệp chờ (theo thứ tự khai ở `O_TEP`). Biểu mẫu LUÔN hiện các ô này kèm «Bỏ ảnh này», kể cả khi phần tổ chức đã đóng — nếu không, máy chủ báo `org_photo_without_org` mà không có lối ra.
 *  Tên hiện của mọi ô: `nhanOTep` ở src/shared/dang-ky-o-tep.ts (ADR-0233 — một nguồn cho máy chủ, trang đăng ký, hàng chờ xác minh). */
export const anhToChucConLai = (tep: readonly { o: string }[]): string[] => O_TEP_TO_CHUC.filter((ma) => tep.some((t) => t.o === ma));
/** Khu của phần tổ chức → ô ảnh nằm ở khu đó (khu không có ô ảnh thì vắng). */
export const O_TEP_CUA_KHU: Readonly<Partial<Record<KhuO, string>>> = { gpkd: "GPKD", giayPhepThem: "GIAY_PHEP_THEM" };
/** Tiêu đề từng khu của phần tổ chức (chờ chủ chọn). */
export const TIEU_DE_KHU_TO_CHUC: Readonly<Record<(typeof KHU_TO_CHUC)[number], string>> = {
  toChuc: "Thông tin tổ chức", gpkd: "Giấy chứng nhận đăng ký kinh doanh", giayPhepThem: "Giấy phép thêm", uyQuyen: "Xác nhận",
};

export const CHU_DANG_KY = {
  // Tên nút viết thẳng ở web/dang-ky.ts (bảng tham chiếu đối chiếu chữ nút trong mã): «Gửi phiếu», «Gửi lại», «Rút phiếu», «Đặt PIN» (PHU-LUC), «Gửi mã» (chờ chủ chọn).
  // Chữ dưới đây do AI viết, chờ chủ chọn.
  tieuDeEmail: "Bắt đầu bằng email",
  tieuDeVaoLai: "Đã gửi phiếu trước đây?",
  dongVaoLai: "Nếu bạn đã có phiếu, nhập email để xem lại phiếu.",
  giaiThichEmail: "Tour Đảo gửi một mã 6 số tới email này. Bạn dùng mã để mở phiếu, và xin mã mới mỗi lần quay lại.",
  daGuiMa: "Nếu email hợp lệ, mã đã được gửi. Hãy kiểm tra hộp thư (cả mục thư rác).",
  tieuDeMa: "Nhập mã",
  tieuDeThongTin: "Thông tin của bạn",
  nhapLaiSo: "Phiếu cần bổ sung: hãy xem lý do ở trên, sửa thông tin rồi bấm «Gửi lại». Số căn cước và số điện thoại cần nhập lại.",
  giaiThichTepKhac: "Giấy tờ khác bạn muốn gửi kèm: ảnh JPG, PNG, HEIC hoặc tệp PDF.",
  giaiThichAnh: "Chụp hoặc chọn ảnh hai mặt căn cước. Ảnh được thu nhỏ trên máy trước khi gửi. Sau khi gửi, bạn không xem lại được ảnh.",
  dongY: "Tôi đã đọc và đồng ý chính sách riêng tư của Tour Đảo.",
  daGui: "Đã gửi phiếu. Tour Đảo sẽ xác minh và báo kết quả qua email.",
  choXuLy: "Tour Đảo đang xử lý phiếu. Kết quả sẽ được báo qua email.",
  hoiRut: "Rút phiếu? Phiếu kết thúc và ảnh đã gửi bị xoá ngay. Muốn đăng ký lại, bạn phải điền phiếu mới.",
  daRut: "Đã rút phiếu.",
  tieuDeDatPin: "Đặt mã PIN để kích hoạt tài khoản",
  giaiThichDatPin: "Phiếu đã được duyệt. Xin một mã mới qua email, rồi tự đặt mã PIN 6 số. Không ai trong công ty biết mã PIN của bạn.",
  daKichHoat: "Đã kích hoạt tài khoản",
  moiDangNhap: "Hãy đăng nhập bằng số điện thoại đã khai và mã PIN vừa đặt.",
  // Phần tổ chức của biểu mẫu (đợt 2 Task 8). Công tắc «Tôi đăng ký cho cả tổ chức» là chữ trong brief; các câu còn lại AI viết, chờ chủ chọn.
  congTacToChuc: "Tôi đăng ký cho cả tổ chức",
  giaiThichToChuc: "Bật nếu bạn đại diện một công ty hay cơ sở kinh doanh. Tour Đảo sẽ lập hồ sơ cho tổ chức; phần thông tin cá nhân của bạn vẫn cần điền.",
  nhanVaiToChuc: "Vai trò của tổ chức",
  chonVaiToChuc: "Chọn vai trò của tổ chức",
  giaiThichAnhToChuc: "Chụp hoặc chọn ảnh giấy chứng nhận đăng ký kinh doanh. Giấy phép thêm không bắt buộc.",
  toChucDangDong: "Tour Đảo tạm ngừng nhận thông tin tổ chức. Nếu bạn đã tải ảnh giấy phép, hãy bỏ ảnh ở dưới. Phiếu đã gửi kèm phần tổ chức thì chưa gửi lại được, hãy quay lại sau.",
  hayChonVaiToChuc: "Hãy chọn vai trò của tổ chức.",
  hoiBoToChuc: "Bỏ phần tổ chức? Ảnh giấy phép đã gửi sẽ bị gỡ.",
  khoiPhucToChuc: "Thôi",
  daGoAnh: "Đã gỡ ảnh.",
  daThoat: "Đã đăng xuất khỏi phiếu này. Phiếu vẫn được giữ; nhập lại email và mã để vào lại.",
  anhChoTrongPhan: "Không có ảnh nào để gỡ.",
  // Ô «Mã vào tổ chức» (ADR-0213 Đ7.5; Task 17). Tiêu đề là chữ của brief; câu giải thích AI viết, chờ chủ chọn.
  tieuDeMaVao: "Mã vào tổ chức",
  giaiThichMaVao: "Nếu người quản lý của một tổ chức đã gửi bạn mã, hãy nhập mã ở đây. Có mã thì không cần chọn vai người dùng. Số điện thoại bạn khai ở trên phải trùng số đã được mời.",
} as const;

/** Chữ nút của phần tổ chức (viết thẳng ở web/dang-ky.ts để bảng tham chiếu đối chiếu được; liệt kê đây cho người đọc). «Bỏ ảnh này», «Bỏ ảnh và phần tổ chức», «Thôi». */

/** Hàng chờ phiếu đăng ký ở trang Phiếu đăng ký đối tác (ADR-0219 Đ3). */
export const CHU_HANG_CHO_DK = {
  // Phiếu «chỉ tổ chức» (mốc B1 Task 14; nhãn, chờ chủ chọn)
  chiToChuc: "Chỉ làm cho tổ chức",
  khongVaiRieng: "Không có vai người dùng riêng (chỉ làm cho tổ chức)",
  // PHU-LUC (da-chot)
  dat: "Đạt",
  khongDat: "Không đạt",
  xacMinhDat: "Xác minh đạt",
  yeuCauBoSung: "Yêu cầu bổ sung",
  duyet: "Duyệt mở tài khoản",
  chuaKichHoat: "Chưa kích hoạt",
  // cho-chon
  guiLaiLoiMoi: "Gửi lại lời mời",
  tieuDe: "Phiếu đăng ký đối tác",
  rong: "Không có phiếu nào đang chờ.",
  hoSoMoi: "Hồ sơ mới",
  ganHoSo: "Gắn vào hồ sơ này",
  // cho-chon (đợt 2 Task 8, phần tổ chức)
  thongTinToChuc: "Thông tin tổ chức",
  mucToChuc: "Kết luận mục của tổ chức",
  doiChieuToChuc: "Đối chiếu Danh bạ cho tổ chức",
  hoSoToChucMoi: "Hồ sơ tổ chức mới",
  ganToChuc: "Gắn vào tổ chức này",
  ketLuanToChuc: "Kết luận Danh bạ của tổ chức",
  capSeAp: "Cấp sẽ áp",
  capDaAp: "Cấp đã áp",
  // cho-chon (rà soát cuối 2026-11-16): «Trả về xác minh» (ADR-0207 Đ5), thư báo người đăng ký (ADR-0206 Đ13), cờ «còn nữa» của hàng chờ
  traVeXacMinh: "Trả về xác minh",
  guiLaiThu: "Gửi lại thư",
  thuCho: "Thư đang chờ gửi",
  thuLoi: "Thư chưa gửi được",
  conNua: "Còn phiếu khác chưa hiện. Hãy xử lý bớt các phiếu trên rồi tải lại.",
} as const;

/**
 * Chữ của danh sách «Chờ hậu kiểm» ở trang Phiếu đăng ký đối tác (ADR-0257 Đ4; Task 6). Tên ba kết luận và ô «Đã gọi số điện thoại» là nguyên văn ADR; câu khác AI viết 2026-12-10 — mọi
 * chữ ở trạng thái chờ chọn (bảng tham chiếu). Thẻ của đối tác dùng `CHU_THE_HAU_KIEM` (tệp phụ của trang Đơn hàng).
 */
export const CHU_HAU_KIEM = {
  tieuDe: "Chờ hậu kiểm",
  moTa: "Tài khoản do máy mở ngay khi người đăng ký gửi phiếu. Gọi số điện thoại đã khai, xem hồ sơ rồi kết luận; trả sau chỉ mở sau «Đạt».",
  rong: "Không có tài khoản nào chờ hậu kiểm.",
  conNua: "Còn tài khoản khác chưa hiện. Hãy kết luận bớt các tài khoản trên rồi tải lại.",
  moLuc: "Mở lúc",
  vai: "Vai người dùng",
  hoSo: "Hồ sơ",
  moHoSo: "Mở hồ sơ ở Danh bạ ›",
  coPhieuTuKhai: "Có phiếu tự khai đang chờ",
  daCanBoSung: "Đã báo cần bổ sung",
  thuBao: "Thư báo đối tác",
  daGoi: "Đã gọi số điện thoại",
  dat: "Đạt",
  canBoSung: "Cần bổ sung",
  ngung: "Ngưng tài khoản",
  chonMuc: "Chọn mục cần bổ sung",
  hoiNgung: "Ngưng tài khoản này? Tài khoản bị đăng xuất ngay, không đăng nhập được nữa; trả sau vẫn đóng. Muốn mở lại thì Quản trị kích hoạt lại ở Quản lý tài khoản.",
  daDat: "Đã kết luận «Đạt». Trả sau của tài khoản này đã mở theo luật trả sau thường.",
  daBoSung: "Đã báo đối tác cần bổ sung. Thư báo đang được gửi; đối tác thấy thẻ trên trang chủ.",
  daNgung: "Đã ngưng tài khoản.",
} as const;

/** Thẻ «Cần bổ sung» trên trang chủ của đối tác (ADR-0257 Đ4.2; chữ AI viết 2026-12-10, chờ chọn). */
export const CHU_THE_HAU_KIEM = {
  tieuDe: "Tour Đảo cần bạn bổ sung thông tin",
  moTa: "Tour Đảo đã kiểm tài khoản của bạn và cần thêm:",
  nut: "Mở Hồ sơ của tôi",
} as const;

/**
 * Cột vai của một dòng hàng chờ (ADR-0238 Phần 3, ruling 24): có tên vai ⇒ tên; vai rỗng mà máy chủ nói phiếu ĐÚNG là chỉ làm cho tổ chức (`chiToChuc`, tính từ cấu trúc phiếu) ⇒
 * «Chỉ làm cho tổ chức»; vai rỗng còn lại (phiếu cá nhân còn sửa được mà vai trò đã xoá — ruling 21) ⇒ «—» như ô trống ở các bảng khác, không chữ mới (ADR-0167).
 */
export const nhanVaiHangCho = (p: { tenLoai: string; chiToChuc: boolean }): string => p.tenLoai || (p.chiToChuc ? CHU_HANG_CHO_DK.chiToChuc : "—");

/** Câu ở khung chi tiết khi phiếu đang ở bước của người khác: nói phiếu đang chờ ai (rà 18/11/2026 — thay câu chung «không thuộc việc của bạn»). */
const CAU_BUOC_KHAC: Readonly<Record<string, string>> = {
  CHO_XAC_MINH: "Phiếu đang chờ người xác minh.",
  CAN_BO_SUNG: "Phiếu đang chờ người đăng ký bổ sung thông tin.",
  CHO_DUYET: "Phiếu đã xác minh xong, đang chờ người duyệt mở tài khoản.",
  DA_DUYET: "Phiếu đã được duyệt, đang chờ người đăng ký tự đặt mã PIN.",
};
export const cauBuocKhac = (trangThai: string): string => (Object.hasOwn(CAU_BUOC_KHAC, trangThai) ? CAU_BUOC_KHAC[trangThai]! : "Bước này không thuộc việc của bạn.");

/** Tên loại thư báo người đăng ký, để người trong công ty biết thư nào đang chờ (ADR-0206 Đ13; cho-chon). */
export const NHAN_LOAI_THU: Readonly<Record<string, string>> = {
  BO_SUNG: "thư «cần bổ sung»",
  DA_DUYET: "thư «đã được duyệt»",
  TU_CHOI: "thư «không được duyệt»",
  TU_CHOI_DUYET: "thư «không được duyệt»",
};
