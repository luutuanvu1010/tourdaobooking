// Chữ, con số và ảnh của phần giới thiệu trên trang công khai /dang-ky (kế hoạch docs/superpowers/plans/2026-12-09-trang-gioi-thieu-doi-tac.md mục 3), cộng ba hàm thuần:
// số liên hệ từ hotline, thẻ «Dành cho ai» theo loại đang mở, câu «cần giấy tờ gì» theo ô đang bắt buộc. MỘT nguồn cho chữ quảng cáo: đổi chữ = sửa ở đây.
// Thuần, chỉ nhập luật đăng ký dùng chung; chữ nút («Đăng ký ngay», «Gọi», «Nhắn Zalo»…) viết thẳng ở web/ để máy quét nút đọc được.
import { KHOA_VAI, NHAN_O_BAT_BUOC, oBatBuoc, truongBatBuocThieu } from "./dang-ky-truong.ts";
import { oTheoVai, type DongOTep } from "./dang-ky-o-tep.ts";

export const GIOI_THIEU = {
  moDau: {
    nhan: "Chương trình đối tác Tour Đảo",
    tieuDe: ["Bán vé, tour đảo Nha Trang. Nhận chiết khấu ", "đến 10%", "."],
    moTa: "Dành cho hướng dẫn viên, cộng tác viên, lễ tân khách sạn và tài xế. Đặt vé Sun World, Vinpearl, VinWonders và tour đảo cho khách ngay trên điện thoại — vé cấp tự động, chiết khấu cao nhất thị trường.",
    diem: ["Miễn phí đăng ký", "Có vé ngay", "Đối tác toàn quốc của Vinpearl, Sun Group"],
    daCoTaiKhoan: "Đã có tài khoản?",
  },
  conSo: [
    { so: "2022", chu: "Năm bắt đầu hoạt động" },
    { so: "150+ tỷ", chu: "Doanh thu mỗi năm" },
    { so: "Đến 10%", chu: "Chiết khấu vé Sun World, Vinpearl, VinWonders" },
    { so: "300+", chu: "Đối tác doanh nghiệp và không ngừng tăng" },
  ],
  doiTacLon: { dan: "Đối tác toàn quốc của", ten: ["Vinpearl", "Sun Group"] },
  quyenLoi: {
    nhan: "Quyền lợi đối tác",
    tieuDe: "Vì sao nên làm đối tác của Tour Đảo?",
    moTa: "Bạn tập trung giới thiệu khách. Giá tốt, vé, xe và hỗ trợ khách đã có Tour Đảo lo.",
    the: [
      { hinh: "phanTram", noiBat: true, ten: "Chiết khấu cao nhất thị trường", moTa: "Vé Sun World, Vinpearl, VinWonders chiết khấu đến 10%, cùng hoa hồng tour hấp dẫn. Hoa hồng của từng đơn ghi rõ trên Nền tảng." },
      { hinh: "taiNghe", noiBat: false, ten: "Hỗ trợ bán và chăm sóc khách", moTa: "Văn phòng Tour Đảo tư vấn sản phẩm, giữ chỗ và hỗ trợ khách cùng bạn." },
      { hinh: "nhomNguoi", noiBat: false, ten: "Kết nối chuyên gia, hướng dẫn viên", moTa: "Hỏi nhanh chuyên viên qua hotline, Zalo. Cần hướng dẫn viên cho đoàn, nhắn văn phòng Tour Đảo sắp xếp giúp bạn." },
      { hinh: "khien", noiBat: false, ten: "Minh bạch từng đồng", moTa: "Giá, chiết khấu, tiền đã thu và công nợ của mỗi đơn đều ghi rõ, xem lại được bất cứ lúc nào." },
    ],
  },
  nenTang: {
    nhan: "Nền tảng Tour Đảo Booking",
    tieuDe: "Cả văn phòng đặt tour nằm gọn trong điện thoại",
    moTa: "Đặt dịch vụ, nhận vé, chọn đưa đón và theo dõi tiền trên cùng một nơi. Cài lên điện thoại như một ứng dụng.",
    muc: [
      { hinh: "ve", ten: "Cấp vé tự động", moTa: "Đơn xác nhận xong, vé điện tử được cấp từ kho vé, không phải gọi điện xin vé." },
      { hinh: "tiaChop", ten: "Có vé ngay", moTa: "Vé mở khi đơn đã thanh toán hoặc được trả sau. Bạn gửi vé mã QR cho khách ngay trên điện thoại." },
      { hinh: "vi", ten: "Thanh toán linh hoạt", moTa: "Chuyển khoản hoặc tiền mặt; đối tác đủ điều kiện được trả sau theo hạn mức." },
      { hinh: "nhip", ten: "Theo dõi đơn theo thời gian thực", moTa: "Xem trạng thái đơn và vé bất cứ lúc nào. Có thông báo khi đơn được xác nhận hoặc huỷ." },
      { hinh: "xe", ten: "Đặt xe dễ dàng", moTa: "Chọn đưa đón ngay trong đơn. Tour Đảo xếp xe và báo giờ đón cho khách." },
      { hinh: "muiTenTang", ten: "Chi phí tối ưu", moTa: "Giá và hoa hồng ghi rõ trên từng đơn. Một nơi đặt đủ vé, tour và xe, đỡ công đặt nhiều chỗ." },
    ],
    theNoi: { ten: "Vé đã cấp", moTa: "Gửi khách trên điện thoại" },
  },
  danhChoAi: {
    nhan: "Dành cho ai",
    tieuDe: "Ai có thể trở thành đối tác?",
    moTa: "Bất kỳ ai thường xuyên gặp du khách ở Nha Trang đều có thể kiếm thêm thu nhập cùng Tour Đảo.",
    theoMa: {
      GUIDE_FREELANCE: { hinh: "co", moTa: "Đặt thêm vé, dịch vụ cho đoàn đang dẫn và nhận chiết khấu trên từng vé." },
      COLLABORATOR: { hinh: "themNguoi", moTa: "Bán vé, tour qua Zalo, Facebook của bạn. Tour Đảo lo phần còn lại." },
      HOTEL_RECEPTION: { hinh: "chuong", moTa: "Tư vấn tour, vé cho khách lưu trú ngay tại quầy và nhận hoa hồng." },
      TAXI_DRIVER: { hinh: "taxi", moTa: "Giới thiệu khách ra đảo, đặt vé giúp khách ngay trên xe và nhận hoa hồng." },
    },
    macDinh: { hinh: "themNguoi", moTa: "Giới thiệu khách, đặt dịch vụ trên Nền tảng và nhận hoa hồng." },
    toChuc: { danhCho: "Dành cho:", tieuDe: "Bạn đăng ký cho công ty, tổ chức?", moTa: "Đăng ký tài khoản tổ chức, mời nhân viên cùng đặt dịch vụ, công nợ gom rõ ràng theo công ty." },
  },
  cacBuoc: {
    nhan: "Cách tham gia",
    tieuDe: "Bắt đầu trong 3 bước",
    buoc: [
      { ten: "Nhập email", moTa: "Tour Đảo gửi mã 6 số tới email để bạn mở phiếu đăng ký." },
      { ten: "Điền phiếu", moTa: "Chọn vai trò của bạn và điền thông tin. Chỉ các ô có dấu * là bắt buộc." },
      { ten: "Được duyệt, bắt đầu bán", moTa: "Tour Đảo kiểm phiếu và gửi thư báo. Bạn đặt mã PIN, đăng nhập là lập đơn được ngay." },
    ],
  },
  hoiDap: {
    nhan: "Hỏi đáp",
    tieuDe: "Câu hỏi thường gặp",
    phi: { hoi: "Đăng ký có mất phí không?", dap: "Không. Đăng ký làm đối tác của Tour Đảo hoàn toàn miễn phí." },
    giayTo: { hoi: "Tôi cần chuẩn bị giấy tờ gì?" },
    hoaHong: { hoi: "Chiết khấu, hoa hồng được ghi nhận thế nào?", dap: "Mức chiết khấu, hoa hồng ghi trên từng đơn. Bạn xem lại được bất cứ lúc nào trên Nền tảng." },
    duyet: { hoi: "Bao lâu thì phiếu được duyệt?", dap: "Văn phòng Tour Đảo kiểm phiếu và báo kết quả qua email.", canGap: "Cần gấp, gọi" },
  },
  loiMoi: { nhan: "Sẵn sàng chưa?", tieuDe: "Bắt đầu bán cùng Tour Đảo ngay hôm nay", moTa: "Đăng ký miễn phí trong vài phút.", moTaCoLienHe: "Cần tư vấn, gọi hoặc nhắn Zalo cho chúng tôi." },
  chan: { web: "tourdao.vn", webUrl: "https://tourdao.vn", nhanMst: "Mã số thuế", nhanHotline: "Hotline" },
  anh: {
    dauTrangNho: "/anh/gioi-thieu/dau-trang-800.jpg", dauTrangLon: "/anh/gioi-thieu/dau-trang-1500.jpg",
    thuyCung: "/anh/gioi-thieu/thuy-cung-1000.jpg", xe: "/anh/gioi-thieu/xe-dua-don-480.jpg", logo: "/anh/gioi-thieu/logo-tourdao.png",
  },
} as const;

// ---------- Ba hàm thuần ----------

export interface LienHe {
  /** Số như hồ sơ công ty ghi (đã bỏ khoảng trắng hai đầu): hiện cho người đọc. */
  hien: string;
  tel: string;
  /** Chỉ khi là số di động Việt Nam 10 chữ số (Zalo cần số di động); không thì null. */
  zalo: string | null;
}

/** Số liên hệ từ hotline của hồ sơ công ty chủ. Chỉ nhận khi CẢ chuỗi là một số điện thoại (chữ số, khoảng trắng, dấu . - ( ) và dấu + đầu) có 8 tới 15 chữ số; ghi chú hay hai số trong một chuỗi thì null (không gộp chữ số thành số gọi sai). */
export function lienHeTuHotline(hotline: string | null | undefined): LienHe | null {
  const hien = (hotline ?? "").trim();
  if (!/^[+\d\s.\-()]+$/.test(hien)) return null;
  const gon = hien.replace(/[\s.\-()]/g, ""); // chỉ còn chữ số và dấu +
  if (!/^\+?\d{8,15}$/.test(gon)) return null; // dấu + chỉ được đứng đầu («0912+345678» không phải một số gọi được)
  const quocTe = gon.startsWith("+");
  let so = quocTe ? gon.slice(1) : gon;
  if (quocTe && so.startsWith("840")) so = `84${so.slice(3)}`; // «(+84) 0912…»: bỏ số 0 viết thừa sau mã nước
  const trongNuoc = quocTe && so.startsWith("84") ? `0${so.slice(2)}` : so;
  return { hien, tel: `tel:${quocTe ? "+" : ""}${so}`, zalo: /^0[35789]\d{8}$/.test(trongNuoc) ? `https://zalo.me/${trongNuoc}` : null };
}

export interface TheAi { ma: string; ten: string; hinh: string; moTa: string }
type LoaiMo = { readonly ma: string; readonly ten: string; readonly phan: string };

/** Thẻ «Dành cho ai»: loại có phần cá nhân (giữ thứ tự cấu hình) và tên các loại có phần tổ chức (chỉ khi phần tổ chức đang mở, ngược lại rỗng). */
export function theDanhChoAi(loaiMo: readonly LoaiMo[], phanToChucMo: boolean): { the: TheAi[]; toChuc: string[] } {
  const theoMa: Readonly<Record<string, { hinh: string; moTa: string }>> = GIOI_THIEU.danhChoAi.theoMa;
  const the = loaiMo.filter((l) => l.phan !== "CHI_TO_CHUC").map((l) => {
    const chu = Object.hasOwn(theoMa, l.ma) ? theoMa[l.ma]! : GIOI_THIEU.danhChoAi.macDinh;
    return { ma: l.ma, ten: l.ten, hinh: chu.hinh, moTa: chu.moTa };
  });
  return { the, toChuc: phanToChucMo ? loaiMo.filter((l) => l.phan !== "CA_NHAN").map((l) => l.ten) : [] };
}

/** Câu trả lời «Tôi cần chuẩn bị giấy tờ gì?»: ô bắt buộc của phần cá nhân, rồi phần cần thêm khi đăng ký cho tổ chức (nếu có). Ô và ảnh lấy từ CÙNG hàm với máy chủ (không dùng `mucBatBuoc`, đó là mục xác minh của văn phòng). */
export function cauGiayTo(v: { oBatBuoc: readonly string[]; oTep: readonly DongOTep[]; tepKhacMo: boolean; coToChuc: boolean }): string {
  const dk = { tepKhacMo: v.tepKhacMo };
  const caNhanO = truongBatBuocThieu({}, v.oBatBuoc, false);
  const vai = oBatBuoc(KHOA_VAI, v.oBatBuoc, false) ? [NHAN_O_BAT_BUOC[KHOA_VAI]!] : []; // vai cá nhân bắt buộc khi Quản trị chọn (phiếu có phần tổ chức thì được bỏ trống)
  const caNhan = [...caNhanO.slice(0, 2), ...vai, ...caNhanO.slice(2), ...oTheoVai(v.oTep, "CA_NHAN", "", dk).filter((x) => x.batBuoc).map((x) => x.nhan)];
  const toChucO = truongBatBuocThieu({}, v.oBatBuoc, true).filter((x) => !caNhanO.includes(x));
  const toChuc = [...toChucO, ...oTheoVai(v.oTep, "TO_CHUC", "", dk).filter((x) => x.batBuoc).map((x) => x.nhan)];
  return [
    `Phiếu cá nhân bắt buộc: ${caNhan.join(", ")}.`,
    v.coToChuc && toChuc.length ? `Đăng ký cho tổ chức cần thêm: ${toChuc.join(", ")}.` : "",
    "Các ô và giấy tờ khác không bắt buộc, gửi kèm nếu có.",
  ].filter(Boolean).join(" ");
}
