// Nhật ký thay đổi của ứng dụng (đặc tả docs/superpowers/specs/2026-09-23-nhat-ky-thay-doi-tro-giup-design.md). Thuần, không I/O.
// NGUỒN DUY NHẤT của số phiên bản: app-info.ts dẫn xuất APP_VERSION/APP_RELEASE_DATE từ mục đầu. Mỗi lần deploy mã mới = thêm MỘT mục vào ĐẦU mảng,
// số tăng 1 (1.N), lời thường cho nhân viên (công thức "Ghi nhật ký thay đổi" ở docs/CHANGE-GUIDE.md). changelog.test.ts chặn cách viết sai.
import { compareVersions, hasUnseenRelease, parseVersion } from "./phien-ban.ts";
import { isISODate } from "./vn-date.ts";

export type ChangeKind = "moi" | "sua" | "doi";
export const CHANGE_KIND_LABEL: Record<ChangeKind, string> = { moi: "Mới", sua: "Đã sửa", doi: "Thay đổi" };
export interface ChangeItem {
  readonly kind: ChangeKind;
  readonly text: string;
  /** Mục đụng tới một bài hướng dẫn: lối sang bài đó. changelog.test.ts kiểm id và tên khớp bài thật. */
  readonly bai?: { readonly id: string; readonly ten: string };
}
export interface ReleaseNote { readonly version: string; readonly date: string; readonly items: readonly ChangeItem[] }

/** Mới nhất ở ĐẦU. */
export const CHANGELOG: readonly ReleaseNote[] = [
  {
    // ADR-0295 (chủ 26/12 và 27/12/2026): dọn bề mặt giao diện theo vai. KHÔNG migration, không đổi quyền. Số và ngày TẠM: chỉnh lúc phát hành.
    version: "3.129",
    date: "2026-12-27",
    items: [
      { kind: "doi", text: "Nút «Xem ảnh gửi khách» và «Tạo biên nhận cho khách» đổi tên thành «Biên lai khách lẻ»; hộp mở ra cùng tên, có thêm nút «Đóng»." },
      { kind: "doi", text: "Nút mở ảnh chuyển khoản ở dòng khoản thu đổi tên từ «Xem biên lai» thành «Ảnh chuyển khoản»." },
      { kind: "doi", text: "Đơn của đối tác: nút «Phiếu công nợ» của Bán hàng, Quản trị nay là «Quét QR thanh toán», hết nợ là «Xem phiếu công nợ»; Kế toán giữ tên cũ." },
      { kind: "doi", text: "Hộp «Quét QR thanh toán» gọn hơn: số cần chuyển, mã QR, tài khoản nhận; bảng dịch vụ và các số cộng trừ nằm trong «Xem chi tiết công nợ»." },
      { kind: "doi", text: "Văn phòng xem đơn của đối tác: nút mã QR theo giá bán đổi tên thành «QR khách trả»." },
      { kind: "doi", text: "Trang đơn bớt dòng 0 ₫, dòng trống và việc chờ đã hết nghĩa; «Lịch sử» đóng sẵn." },
      { kind: "doi", text: "Trang chủ của Bán hàng: ô «Còn thiếu» chỉ tính đơn mình lập hoặc đang phụ trách, ghi «Của tôi»." },
      { kind: "doi", text: "Hướng dẫn viên không còn thấy số đối tác nợ Tour Đảo ở trang đơn và danh sách Đơn hàng; đơn theo cách ghi sổ mới chỉ thấy số cần thu của khách." },
      { kind: "doi", text: "Thực tập: màn Tạo đơn không còn ô «Giảm giá»." },
      { kind: "doi", text: "Giấy gửi khách của đơn đối tác theo cách ghi sổ mới: «Tổng giá công bố» nay là «Tạm tính», «Đã trả cho nơi bán» nay là «Đối tác đã thu»." },
      { kind: "doi", text: "Hướng dẫn viên không còn nút «Biên lai khách lẻ» (trên đó có giá bán)." },
      { kind: "doi", text: "Tài khoản Đối tác: màn Tạo đơn hiện «Bạn trả Công ty (dự kiến)»; thẻ đơn ở danh sách không còn dòng «Tổng».", bai: { id: "doi-tac/xem-so-ban-tra-tour-dao", ten: "Xem số bạn trả Tour Đảo" } },
    ],
  },
  {
    // ADR-0294 (chủ 26/12/2026): nhập phần ẩn khối của PR 1, kho nhóm Tdbooking; tên nút phía văn phòng. KHÔNG migration. Số và ngày TẠM: chỉnh lúc phát hành.
    version: "3.128",
    date: "2026-12-26",
    items: [
      { kind: "doi", text: "Trang đơn: đơn chỉ có dịch vụ không đưa đón thì không còn khối «Đưa đón» trống." },
      { kind: "doi", text: "Văn phòng xem đơn của đối tác: nút «Thanh toán đơn này cho công ty Tour Đảo» đổi tên thành «Phiếu công nợ», việc không đổi." },
    ],
  },
  {
    // ADR-0293 (chủ 26/12/2026): nhập PR 8 của kho nhóm Tdbooking (có sửa). KHÔNG migration. Số và ngày TẠM: chỉnh lúc phát hành.
    version: "3.127",
    date: "2026-12-26",
    items: [
      { kind: "doi", text: "Lập đơn: chọn ngày khởi hành rồi thì dịch vụ đang ngừng bán đúng ngày đó không hiện trong ô chọn." },
      { kind: "doi", text: "Lập đơn mới: ngày khởi hành đã qua thì không lưu được. Chưa chọn ngày thì vẫn lưu đơn chưa xác nhận được như trước." },
    ],
  },
  {
    // Mục «Công nợ với Tour Đảo» của đối tác — phần 1b của việc tách hai luồng tiền (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md, chủ duyệt 24/12/2026). Chỉ thêm
    // hiển thị: KHÔNG migration, không đổi ô quyền, không đổi công thức nào; đơn «Hoàn thành» còn nợ nay được tính ở thẻ và ở mục (chủ 26/12/2026 «đồng ý»). Số 3.126 và ngày là TẠM: chỉnh nếu bản khác phát hành trước.
    version: "3.126",
    date: "2026-12-26",
    items: [
      { kind: "moi", text: "Đối tác mở trang Tôi thấy mục «Công nợ với Tour Đảo»: tổng còn phải trả và từng đơn còn nợ; bấm đơn thì mở thẳng Phiếu công nợ." },
      { kind: "moi", text: "Mục này ghi riêng phần quá hạn, phần chờ Kế toán xác nhận và phần Tour Đảo cần trả lại. Người của tổ chức thấy thêm nhóm mang tên tổ chức." },
      { kind: "doi", text: "Mục «Trả sau của tôi» chỉ còn thời hạn trả và số đang nợ; danh sách đơn còn nợ chuyển sang mục «Công nợ với Tour Đảo»." },
      { kind: "doi", text: "Thẻ «Đối tác nợ» của Sổ công nợ nay tính cả đơn đã Hoàn thành mà đối tác còn nợ, ví dụ đơn được điều chỉnh sau khi đóng sổ." },
    ],
  },
  {
    // ADR-0292 (chủ 26/12/2026): nhập PR 6, 7 của kho nhóm Tdbooking (có sửa). KHÔNG migration. Số và ngày TẠM: chỉnh lúc phát hành.
    version: "3.125",
    date: "2026-12-26",
    items: [
      { kind: "moi", text: "Có đối tác gửi phiếu đăng ký mới thì Quản lý bán hàng và Quản trị hệ thống nhận tin ở chuông và màn hình khoá." },
      { kind: "doi", text: "Danh sách Phiếu đăng ký đối tác hiện họ tên và số điện thoại ở phiếu bạn xử lý được; mở phiếu thì thấy thêm email." },
      { kind: "sua", text: "Trên điện thoại, khung mở phiếu đăng ký không còn tràn ngang làm mất chữ cuối dòng." },
    ],
  },
  {
    // ADR-0291 (chủ duyệt 26/12/2026): «Xoá hẳn» mọi loại trong «Dữ liệu đã xoá». CÓ hai migration (0244, 0245). Không phát hành trước khi luật gốc v5.0.0 có hiệu lực. Ngày TẠM.
    version: "3.124",
    date: "2026-12-26",
    items: [
      { kind: "moi", text: "«Dữ liệu đã xoá»: «Xoá hẳn» được mọi loại, như dịch vụ, hồ sơ, mức hoa hồng, xe, địa điểm, chuyến xe; chọn từng mục hoặc nhiều mục." },
      { kind: "moi", text: "Mục còn được dùng thì chưa xoá hẳn được, máy nói rõ còn vướng gì, ví dụ «còn 1 đơn đang dùng». Người có tài khoản đăng nhập chưa xoá hẳn được." },
      { kind: "doi", text: "Quản trị xem được mọi khối của trang «Dữ liệu đã xoá», trừ «Tài khoản»." },
    ],
  },
  {
    // Thẻ «Đối tác nợ» của Sổ công nợ — phần 1 của việc tách hai luồng tiền (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, chủ duyệt 24/12/2026). Chỉ thêm
    // hiển thị: KHÔNG migration, không đổi ô quyền, không ghi dòng sổ nào. Công thức «Công nợ đại lý» chỉ đổi ở đơn cách cũ mà Tour Đảo đã trả lại đối tác (ADR-0290, chủ 26/12/2026 «ok», «sửa luôn»). Số 3.123 và ngày là TẠM: chỉnh nếu bản khác phát hành trước.
    version: "3.123",
    date: "2026-12-26",
    items: [
      { kind: "moi", text: "Sổ công nợ có thêm thẻ «Đối tác nợ»: mỗi đối tác còn phải trả Tour Đảo bao nhiêu, cộng từ Phiếu công nợ của từng đơn, kể cả đối tác chưa có dòng nào trong sổ." },
      { kind: "moi", text: "Thẻ «Đối tác nợ» tách bốn ô tổng (quá hạn, trả sau trong hạn, thanh toán ngay chưa trả, Tour Đảo cần trả lại), có ô tìm, nút lọc và nút «Mở Phiếu» ở từng đơn." },
      { kind: "moi", text: "Khoản đối tác đã bấm «Đã chuyển tiền» mà Kế toán chưa xác nhận được ghi ngay trên hàng của đối tác, để không ai gọi đòi người đã chuyển." },
      { kind: "sua", text: "Đơn theo cách cũ mà Tour Đảo đã trả lại tiền cho đối tác: Phiếu công nợ nay trừ khoản đã trả, không còn báo nợ lại đối tác." },
      { kind: "doi", text: "Phiếu công nợ của đơn theo cách cũ: dòng «Tour Đảo nợ đại lý» nay ghi «Tour Đảo cần trả lại đối tác»." },
    ],
  },
  {
    // Nhập đợt 1 các PR của kho nhóm Tdbooking (PR 4, 14, một phần 5, 10, 11) và ADR-0289 (chủ 26/12/2026): trang đơn của Đối tác. KHÔNG migration. Số và ngày TẠM: chỉnh lúc phát hành.
    version: "3.122",
    date: "2026-12-26",
    items: [
      { kind: "doi", text: "Đối tác xem đơn: khối «Thanh toán» nằm cuối trang và nói rõ số phải trả Tour Đảo; không còn khối «Hoa hồng của bạn»." },
      { kind: "doi", text: "Đối tác xem đơn: nút thanh toán nay tên «Quét QR thanh toán», ngay dưới số còn phải trả; hết nợ thì tên «Xem phiếu công nợ»." },
      { kind: "moi", text: "Đơn chưa xác nhận của đối tác: khối «Thanh toán» có số dự kiến phải trả, gồm phí đưa đón nếu đối tác chịu phí." },
      { kind: "doi", text: "Lập đơn hoặc «Gửi đơn» xong, hộp «Ảnh gửi khách» không tự mở nữa; bấm nút trên trang đơn khi cần gửi ảnh cho khách." },
      { kind: "doi", text: "Trang đơn gọn hơn: Email và Ghi chú của khách chỉ hiện khi có; «Phần đối tác» bỏ dòng «Người hưởng»." },
    ],
  },
  {
    // ADR-0288 (chủ duyệt 26/12/2026): «Xoá hẳn» đơn từ «Dữ liệu đã xoá». CÓ một migration (0243).
    version: "3.121",
    date: "2026-12-26",
    items: [
      { kind: "moi", text: "Trang «Dữ liệu đã xoá» có nút «Xoá hẳn» cho từng đơn hoặc nhiều đơn đã chọn. Đơn mất hẳn cùng tiền của đơn, không khôi phục được." },
      { kind: "moi", text: "Trước khi «Xoá hẳn», máy nêu số tiền sẽ mất và hỏi lý do, mã PIN. Đơn có tiền thì phải xác nhận chứng từ đã được lưu." },
      { kind: "doi", text: "Quản trị mở được trang «Dữ liệu đã xoá» để xoá hẳn đơn. «Khôi phục» vẫn chỉ Quản trị hệ thống làm được." },
    ],
  },
  {
    // ADR-0283, ADR-0284 (chủ duyệt 25/12/2026 «ok theo khuyến nghị»), ADR-0287 (chủ «duyệt quyết định 0287, gồm cả ba điểm trên»): sổ của đơn đối tác chỉ ghi đối tác với Tour Đảo. CÓ một migration (0242, số tạm).
    // Phát hành khi CHƯA đặt ngày bắt đầu: mọi đơn vẫn theo cách cũ. Số 3.120 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.120",
    date: "2026-12-26",
    items: [
      { kind: "moi", text: "Chuẩn bị cách ghi sổ mới cho đơn của đối tác. Chưa đặt ngày bắt đầu thì mọi đơn vẫn như cũ; Quản trị hệ thống sẽ đặt ngày và báo trước." },
      { kind: "doi", text: "Từ ngày bắt đầu, sổ chỉ ghi số đối tác phải trả Tour Đảo. Tiền khách trả đối tác chỉ in trên giấy gửi khách, sửa được sau khi xác nhận đơn." },
      { kind: "moi", text: "Đơn «Trả lúc check-in» theo cách mới có ô «Nhờ Tour Đảo thu hộ lúc check-in»; hướng dẫn viên thấy đúng số cần thu của khách." },
      { kind: "doi", text: "Đơn theo cách mới: hướng dẫn viên báo thu tiền mặt đủ thì vé mở ngay; nợ của đối tác giảm khi Kế toán xác nhận." },
      { kind: "moi", text: "Đơn theo cách mới: Kế toán trả lại phần Tour Đảo nợ đối tác bằng nút «Công ty trả» ở Sổ công nợ." },
      { kind: "doi", text: "Đơn đã xác nhận trước ngày bắt đầu giữ cách cũ tới khi xong. Xem mục «cách ghi sổ mới» trong Hướng dẫn của bạn." },
    ],
  },
  {
    // ADR-0282 (chủ duyệt 25/12/2026 «ok theo khuyến nghị»): đơn của đối tác — cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo; ADR-0285 (chủ «duyệt» cùng ngày); ADR-0286 (chủ «1» cùng ngày). KHÔNG migration. Số 3.119 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.119",
    date: "2026-12-25",
    items: [
      { kind: "doi", text: "Vé của đơn đối tác nay mở khi đối tác đã trả đủ cho Tour Đảo, không xét khách đã trả đối tác đủ chưa; áp cả đơn văn phòng lập hộ." },
      { kind: "doi", text: "Đơn đối tác: tiền mặt văn phòng ghi «Công ty thu» hoặc tiền thu tại quầy còn chờ Kế toán xác nhận thì vé chưa mở." },
      { kind: "doi", text: "Hạn mức trả sau nay tính theo số đối tác phải trả Tour Đảo, không tính theo giá bán cho khách." },
      { kind: "doi", text: "Quét vé của đơn mà đối tác còn nợ: màn hình báo «Đối tác chưa trả đủ cho Tour Đảo», không còn hiện số tiền thiếu của khách." },
      { kind: "doi", text: "Đối tác được trả sau nay tự chọn «Trả sau» hoặc «Thanh toán ngay» khi lập đơn; đơn mới vẫn chọn sẵn «Trả sau»." },
      { kind: "moi", text: "Sửa số khách vượt hạn mức trả sau: ở đơn văn phòng lập hộ có nút «Trả phần vượt» và «Trả hết»; Kế toán xác nhận tiền rồi sửa lại được." },
      { kind: "moi", text: "Phiếu công nợ: văn phòng ghi thay đối tác thì mã QR theo đúng số tiền ở ô «Số tiền đã chuyển»." },
      { kind: "doi", text: "Đối tác mới chuyển một phần thì Nền tảng không ghi «Khách đã trả đối tác» nữa; trả đủ mới ghi." },
    ],
  },
  {
    // Bản vá L1 (chủ 25/12/2026 «ok phát hành»): tiền người của tổ chức đối tác cầm («Tôi thu») không còn tính là tổ chức đã trả Tour Đảo — đúng ADR-0182 Đ1 mục 6. KHÔNG migration. Kèm tài liệu ADR-0282–0284 (chưa có mã).
    version: "3.118",
    date: "2026-12-25",
    items: [
      { kind: "sua", text: "Đơn của tổ chức đối tác: người của đối tác thu tiền khách rồi còn giữ thì đơn vẫn còn nợ Tour Đảo, tới khi họ nộp tiền về Công ty." },
    ],
  },
  {
    // Rà tên nút lượt 1 (chủ 22/12/2026 «Theo khuyến nghị», docs/superpowers/specs/2026-12-22-ra-ten-nut-man-hang-ngay-trinh-chu.md): lượt 1 đổi chữ 20 nút, lượt 2 (…-luot-2-man-cai-dat-trinh-chu.md) đổi chữ 24 nút và tên trang Phân định, sửa bố cục khối tiền đơn huỷ; KHÔNG migration, không đổi hành vi. Số 3.117 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.117",
    date: "2026-12-23",
    items: [
      { kind: "doi", text: "Đổi tên 20 nút trên trang đơn, Trang chủ, Việc của tôi cho dễ hiểu, ví dụ «Hết vé, huỷ đơn», «Công ty đã nhận tiền», «Gửi vé cho khách»." },
      { kind: "doi", text: "Đổi tên 24 nút ở các màn cài đặt cho dễ hiểu, ví dụ «Ngừng tài khoản», «Bỏ chặn ngay»; trang «Phân định trách nhiệm» nay là «Hoàn tiền, bồi thường»." },
      { kind: "doi", text: "Đổi tên khoảng 30 nút ở trang Tôi, Quét vé, Cuốc của tôi, Vận chuyển và Hỗ trợ, ví dụ «Bỏ tin máy này», «Dừng chuyến giữa chừng», «Không duyệt»." },
      { kind: "doi", text: "Tin báo, lịch sử đơn và Sổ công nợ gọi theo tên mới: «đề nghị hoàn, bồi thường», «quyết định ai chịu», «chờ ghi tiền»." },
      { kind: "sua", text: "Trang đơn đã huỷ: khối «Tiền của đơn huỷ» không còn chồng chữ lên số tiền." },
    ],
  },
  {
    // ADR-0280 (chủ duyệt 22/12/2026 «Duyệt 0280»): đơn của đối tác lấy số nợ với Tour Đảo làm số chính; bước chốt chặn theo nợ; đổi tên bước. CÓ một migration (0241).
    // Số 3.116 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.116",
    date: "2026-12-22",
    items: [
      { kind: "doi", text: "Đơn của đối tác: chỉ bấm được bước chốt thứ nhất khi đối tác đã trả đủ cho Tour Đảo, dù khách đã trả đối tác hay chưa." },
      { kind: "doi", text: "Bước chốt thứ nhất của đơn nay tên là «Đối tác đã trả đủ»; nút là «Xác nhận đối tác đã trả đủ»." },
      { kind: "doi", text: "Tiền khách trả tại quầy nhà cung cấp, sau khi Kế toán xác nhận, được trừ vào số đối tác còn nợ Tour Đảo." },
      { kind: "moi", text: "Đối tác còn nợ mà không giữ tiền khách của đơn vẫn nộp được: Kế toán xác nhận khoản nộp tới đúng số còn nợ." },
      { kind: "doi", text: "Trang đơn của đối tác: dòng in đậm là số đối tác còn nợ Tour Đảo; ô «Còn thiếu» ở Trang chủ cũng cộng theo số này." },
      { kind: "moi", text: "Sổ công nợ: tiền đối tác nộp trước khi đơn chốt bước nằm ở ô «Đối tác nộp trước», không tính là «Công ty đang nợ»; chốt bước xong thì tự hết." },
      { kind: "doi", text: "Trang đơn của đối tác, khối «Kế toán»: ghi rõ số đối tác đang giữ là tiền khách của đơn, gồm cả hoa hồng, không phải số phải thu." },
    ],
  },
  {
    // ADR-0279 (chủ duyệt 21/12/2026 «Duyệt, mọi vai»): đơn đại lý theo số đại lý phải trả Tour Đảo. KHÔNG migration. Số 3.115 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.115",
    date: "2026-12-22",
    items: [
      { kind: "doi", text: "Đơn của đối tác: bấm được «Xác nhận khách đã trả đủ» khi đối tác đã trả đủ cho Tour Đảo; phần khách chưa ghi trên sổ thì máy tự ghi là khách đã trả đối tác." },
      { kind: "moi", text: "Kế toán nay cũng bấm được «Xác nhận khách đã trả đủ» trên trang đơn." },
      { kind: "doi", text: "Đơn hàng và Trang chủ: cột «Còn thu» của đơn đối tác đã xác nhận nay hiện số đối tác còn nợ Tour Đảo; «Việc của tôi» vẫn hiện số khách còn phải trả." },
    ],
  },
  {
    // Đổi tên nút «Ghi mức tay» (chủ 21/12/2026 «Chọn tên B») và «Chụp bù» (chủ 21/12 «a»): chỉ đổi chữ, KHÔNG migration, không đổi hành vi. Số 3.114 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.114",
    date: "2026-12-21",
    items: [
      { kind: "doi", text: "Trang đơn, khối «Phần đối tác»: nút «Ghi mức tay» đổi tên thành «Sửa hoa hồng, nhà cung cấp»; các câu báo và Hướng dẫn Kế toán dùng tên mới." },
      { kind: "doi", text: "Nút «Chụp bù» đổi tên thành «Lấy hoa hồng theo bảng mức»; trang «Chụp bù mức» nay là «Đơn chờ lấy hoa hồng»." },
    ],
  },
  {
    // Trang chủ của Quản trị (đặc tả docs/superpowers/specs/2026-12-19-trang-chu-quan-tri-bo-thong-ke.md, chủ duyệt 19/12/2026 «Duyệt, 1a và 2a»): chỉ đổi hiển thị, KHÔNG migration.
    // Số 3.113 TẠM (3.111 và 3.112 đã có trên bản chính): chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.113",
    date: "2026-12-20",
    items: [
      { kind: "doi", text: "Tài khoản có quyền Quản trị: Trang chủ không còn phần số liệu (doanh thu tuần, các ô số); danh sách «Đang chờ bạn» đứng đầu, trên điện thoại cũng có." },
      { kind: "doi", text: "Tài khoản có quyền Quản trị: Trang chủ trên điện thoại bỏ hàng ô lối tắt; các mục vẫn mở được ở tab «Thiết lập» và trang «Tôi»." },
      { kind: "doi", text: "Dải «… đơn chờ xác nhận» ở Trang chủ nay màu đỏ cho dễ thấy." },
    ],
  },
  {
    // Sự cố 19/12/2026 (chủ 20/12 «Làm hàng rào chặn»): Hotline của công ty chủ bị «Ngừng dùng», số mới không ghi chú «Hotline» → mọi biên nhận và ảnh gửi
    // khách báo lỗi. Nay máy chủ chặn ngừng dùng Hotline cuối cùng (409). KHÔNG migration. Số 3.112 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.112",
    date: "2026-12-20",
    items: [
      { kind: "doi", text: "Ở Danh bạ, Hotline cuối cùng của công ty chủ không bấm «Ngừng dùng» được nữa: thêm Hotline mới trước, vì biên nhận và ảnh gửi khách cần Hotline." },
    ],
  },
  {
    // ADR-0278 (chủ duyệt 19/12/2026, «Duyệt theo khuyến nghị»: câu 1 — a, câu 2 — a): «Duyệt trả sau» được cả khi kho còn thiếu vé ở dịch vụ «Cần kiểm vé» đã có «Còn vé»; hạn trả
    // tính khi đơn giữ đủ vé (hoặc 00:00 ngày đi). CÓ migration 0240 (chủ tự áp). Số 3.111 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.111",
    date: "2026-12-19",
    items: [
      { kind: "doi", text: "Vé gắn «Cần kiểm vé» (như Vinpearl có ăn) đã được bấm «Còn vé, xác nhận đơn» nay bấm «Duyệt trả sau» được cả khi kho chưa có vé.", bai: { id: "viec/han-muc-tra-sau", ten: "Cấp hạn mức trả sau cho đối tác" } },
      { kind: "moi", text: "Đơn duyệt lúc chưa có vé ghi «Hạn trả: tính khi đủ vé»: hạn tính từ lúc máy giữ đủ vé, hoặc từ 00:00 ngày đi nếu vẫn thiếu vé." },
      { kind: "doi", text: "Công nợ của đơn chưa có vé vẫn tính ngay vào mức trần duyệt trả sau và hạn mức của đối tác." },
    ],
  },
  {
    // ADR-0277 Đ1 (chủ duyệt 19/12/2026): thu hồi Đ1, Đ2 của ADR-0276 (bản 3.109) — dịch vụ không có dòng cờ kiểm vé trở lại là «không cần», bấm «Xác nhận đơn» không mở ô người phụ trách;
    // GIỮ Đ3 (thẻ Trang chủ hiện đơn ngay). Phần huy hiệu tám trạng thái (Đ2) CHƯA có ở bản này. KHÔNG migration. Số 3.110 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.110",
    date: "2026-12-19",
    items: [
      { kind: "doi", text: "Đối tác bấm «Gửi đơn» với vé thông thường thì đơn lại được xác nhận ngay. Vé hoặc nhóm đã gạt bật «Cần kiểm vé» thì vẫn phải chờ người kiểm vé." },
      { kind: "doi", text: "Thực tập lại tự xác nhận được đơn vé thông thường." },
      { kind: "doi", text: "Bấm «Xác nhận đơn» không còn tự đưa người bấm thành người phụ trách của đơn." },
      { kind: "doi", text: "Thẻ «Đơn chưa có người phụ trách» ở Trang chủ vẫn hiện đơn ngay, không chờ 15 phút." },
      { kind: "doi", text: "Ở màn Dịch vụ & giá, vé và nhóm chưa ai gạt nay hiện công tắc «Cần kiểm vé» ở tắt; chữ dưới công tắc của vé là «Theo nhóm» hoặc «Mặc định: không cần kiểm».", bai: { id: "viec/dich-vu-can-kiem-ve", ten: "Đánh dấu vé cần kiểm vé" } },
    ],
  },
  {
    // ADR-0276 (chủ duyệt 18/12/2026: «Duyệt ADR-0276 (Đ1, Đ2, Đ3).»): mặc định đơn phải được người phụ trách duyệt mới thành «Đã xác nhận» (dịch vụ không có dòng cờ kiểm vé nay là
    // «cần»); người được tự quyết vẫn bấm một lần và thành người phụ trách; thẻ Trang chủ bỏ điều kiện 15 phút. KHÔNG migration. Số 3.109 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.109",
    date: "2026-12-18",
    items: [
      { kind: "doi", text: "Đơn đối tác gửi nay chờ Bán hàng hoặc Quản trị bấm «Còn vé» rồi mới thành «Đã xác nhận»; người bấm là người phụ trách của đơn. Trong lúc chờ, vé chưa được giữ." },
      { kind: "doi", text: "Bán hàng, Quản trị tự lập đơn vẫn bấm «Xác nhận» một lần khi công tắc «Nhân viên tự kiểm vé đơn mình lập» đang bật; không mời ai thì thành người phụ trách." },
      { kind: "doi", text: "Vé đã được gạt bật riêng «Cần kiểm vé» thì đơn vẫn phải «Gửi kiểm vé» như trước; khi công tắc trên đang tắt, đơn có vé «Mặc định: cần kiểm» cũng vậy." },
      { kind: "doi", text: "Thực tập lập đơn nay bấm «Gửi kiểm vé» để người khác duyệt, không còn tự xác nhận, trừ đơn chỉ gồm dịch vụ đã đặt không cần kiểm vé." },
      { kind: "doi", text: "Thẻ «Đơn chưa có người phụ trách» ở Trang chủ hiện đơn ngay khi đơn được gửi chờ duyệt hoặc được xác nhận, không còn chờ 15 phút." },
      { kind: "doi", text: "Muốn một dịch vụ hay cả nhóm vẫn tự xác nhận: gạt tắt «Cần kiểm vé» ở màn Dịch vụ & giá. Vé chưa ai gạt nay ghi «Mặc định: cần kiểm».", bai: { id: "viec/dich-vu-can-kiem-ve", ten: "Đánh dấu vé cần kiểm vé" } },
    ],
  },
  {
    // ADR-0275 (chủ dự án 17/12/2026: «phần khách hàng đã trả trước, chính là trả cho vai đối tác … không phải trả cho công ty Tour đảo»; «đúng ý tôi, sửa đi»): sửa ADR-0274 Đ2 —
    // số ở ô «Khách thanh toán trước» của văn phòng ghi là tiền BÊN ĐẶT đang giữ, không phải tiền nhân viên giữ. Không migration. Số 3.108 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.108",
    date: "2026-12-17",
    items: [
      { kind: "sua", text: "Ô «Khách thanh toán trước» ở màn Tạo đơn: số tiền này nay được ghi là khách đã trả cho đối tác của đơn, không còn ghi là nhân viên lập đơn đang giữ tiền." },
      { kind: "sua", text: "Phiếu công nợ với Tour Đảo và mã QR không còn trừ số khách trả trước: đối tác vẫn trả công ty đủ số theo giá đại lý." },
      { kind: "doi", text: "Vé của đơn chỉ mở khi đối tác đã nộp tiền về công ty; số khách trả trước cho đối tác không mở vé." },
    ],
  },
  {
    // ADR-0273 và ADR-0272 Đ2 (chủ duyệt 17/12/2026: «Duyệt ADR-0273 (Đ1, Đ2). Duyệt ADR-0272 (Đ2).»): lệnh «Duyệt trả sau» cho từng đơn trong hai mức trần do Toàn quyền đặt;
    // ở đơn nhân viên lập, tiền bên đặt đang cầm không còn mở vé. CÓ migration 0239. Số 3.107 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.107",
    date: "2026-12-17",
    items: [
      { kind: "moi", text: "Trang đơn có nút «Duyệt trả sau»: chuyển một đơn Thanh toán ngay đã xác nhận, đã giữ đủ vé, thành đơn trả sau. Vé mở ngay, đơn có hạn trả. Phải ghi lý do." },
      { kind: "moi", text: "Duyệt trả sau được: Quản lý bán hàng, Kế toán, Quản trị; Bán hàng chỉ đơn mình lập hoặc phụ trách. Công nợ tính cho đối tác đặt đơn." },
      { kind: "moi", text: "Màn «Cấp độ đại lý» có khối «Duyệt trả sau cho từng đơn»: Quản trị hệ thống bật, tắt và đặt hai mức trần. Chưa đặt thì chưa ai duyệt được." },
      { kind: "doi", text: "Ở đơn nhân viên lập, ghi «bên đặt nhận» không còn mở được vé cho tới khi bên đặt nộp tiền về công ty. Cần mở vé sớm thì dùng «Duyệt trả sau»." },
    ],
  },
  {
    // ADR-0274 (chủ duyệt 17/12/2026: «1- Duyệt ADR-0274, …»): ô «Khách thanh toán trước» cho văn phòng ở màn Tạo đơn — số khai khi nháp, khoản thu tiền mặt lúc xác nhận.
    // KHÔNG migration. Số 3.106 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.106",
    date: "2026-12-17",
    items: [
      { kind: "moi", text: "Màn Tạo đơn của văn phòng có ô «Khách thanh toán trước»: gõ số tiền mặt khách đã đưa; khi đơn được xác nhận, số này tự thành khoản thu do người lập đơn thu." },
    ],
  },
  {
    // ADR-0271 (chủ duyệt 15/12/2026: «Duyệt ADR-0271 (Đ1, Đ2).»): «đơn của mình» với Đối tác gồm đơn đứng tên mình do người khác lập (chỉ xem); nút phiếu công nợ ở danh sách
    // và trang đơn theo cờ máy chủ. KHÔNG migration. Số 3.105 TẠM: chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.105",
    date: "2026-12-15",
    items: [
      { kind: "moi", text: "Đối tác thấy cả đơn do nhân viên Tour Đảo lập giùm mình (đã xác nhận hoặc đã huỷ), xem được tiền và tự gửi biên lai; không sửa, không huỷ được đơn đó." },
      { kind: "moi", text: "Danh sách đơn của đối tác có nút «Thanh toán đơn này cho công ty Tour Đảo» ngay dưới từng đơn đã xác nhận." },
      { kind: "sua", text: "Người quản lý của tổ chức đối tác nay thấy nút «Thanh toán đơn này cho công ty Tour Đảo» ở đơn của tổ chức; thành viên thấy nút ở đơn chính mình lập." },
    ],
  },
  {
    // ADR-0270 (lời chủ 14/12/2026): khối «Quản trị hệ thống» ở Quản lý tài khoản và tài khoản gốc. CÓ migration 0238 (chỉ thêm một bảng một dòng, view, sáu trigger).
    version: "3.104",
    date: "2026-12-14",
    items: [
      { kind: "moi", text: "Quản trị hệ thống có khối «Quản trị hệ thống» ở trang Quản lý tài khoản: xem ai đang giữ quyền này, cấp cho một tài khoản nội bộ, gỡ của người khác." },
      { kind: "moi", text: "Có một tài khoản gốc: không ai gỡ được quyền Quản trị hệ thống, ngưng hay xoá tài khoản này. Chỉ chính tài khoản gốc chuyển được tài khoản gốc cho người khác." },
    ],
  },
  {
    // Rà soát luồng đối tác 14/12/2026 (chủ duyệt trong phiên: «đồng ý, sửa mục 1 trước, sau đó đến hết mục 7»): tài khoản do văn phòng duyệt nhận email đã chứng minh làm email
    // đăng nhập lúc tự đặt mã PIN; các chỗ vấp nhỏ ở trang đăng ký và trang Quên mã PIN. KHÔNG migration. Không gửi thư «PIN vừa đổi» (ADR-0263 Đ2.5 giữ nguyên).
    version: "3.103",
    date: "2026-12-14",
    items: [
      { kind: "sua", text: "Đối tác được văn phòng duyệt nay đăng nhập được bằng email đã đăng ký và lấy lại được mã PIN qua email đó (áp dụng cho tài khoản kích hoạt từ bản này)." },
      { kind: "moi", text: "Trang đăng ký có lối «Gửi lại mã» ở bước nhập mã, và ô «Hiện mã PIN» để xem lại mã PIN vừa gõ. Trang Quên mã PIN cũng có ô «Hiện mã PIN»." },
      { kind: "sua", text: "Gõ số điện thoại ở trang Quên mã PIN nay được chỉ rõ cách làm; phiếu đăng ký chuyển sang chờ văn phòng nay nói rõ mã PIN vừa nhập chưa được dùng." },
      { kind: "sua", text: "Màn Đăng nhập không còn điền sẵn email của người đăng ký trước trên máy dùng chung." },
    ],
  },
  {
    // ADR-0267 bản một (chủ duyệt 11/12/2026: «Duyệt ADR-0267; cho phép xây trên HC-5.19, có ghi lý do»): nút «Xoá» vào «Dữ liệu đã xoá» cho chuyến xe, điểm đến, khu vực địa điểm, nhóm
    // dịch vụ, đặc điểm dịch vụ. CÓ migration 0237 (chỉ thêm năm bảng dấu, view, trigger). Không thêm ô quyền: ai sửa được loại nào và có «Quyền xoá» mới xoá được loại đó.
    version: "3.102",
    date: "2026-12-12",
    items: [
      { kind: "moi", text: "Thêm nút «Xoá» cho chuyến xe đã huỷ hoặc đã kết thúc, điểm đến, khu vực địa điểm, nhóm dịch vụ và đặc điểm dịch vụ." },
      { kind: "moi", text: "Bản ghi đã xoá rời mọi danh sách và ô chọn; đơn và chuyến cũ vẫn hiện tên. Quản trị hệ thống «Khôi phục» được ở trang «Dữ liệu đã xoá»." },
      { kind: "doi", text: "Muốn xoá chuyến xe thì huỷ chuyến trước; chuyến đã có dòng chi phí xe thì không xoá được." },
      { kind: "doi", text: "Khôi phục không tự bật lại: điểm đến, nhóm dịch vụ, đặc điểm vẫn tắt, khu vực vẫn ngưng cho tới khi bật lại bằng tay." },
    ],
  },
  {
    // Chủ dự án 11/12/2026: «thêm chỉ dấu i ở phía trên để ghi chú rằng đây là khoản công nợ của đối tác với công ty TNHH Tour Đảo… không cần hiển thị dòng "Đối tác nợ Tour Đảo" ở mỗi dòng».
    // Chỉ giao diện, không migration. Người kiểm độc lập và người chấm giao diện đã xem lần lưu c92381807.
    version: "3.101",
    date: "2026-12-11",
    items: [
      { kind: "doi", text: "Đơn hàng trên máy tính: cột «Còn thu» có chỉ dấu «i» ở đầu cột để xem ghi chú; nhãn «Đối tác nợ Tour Đảo» không còn lặp ở từng dòng." },
    ],
  },
  {
    // Sửa lỗi hiển thị chủ dự án báo 11/12/2026 (có ảnh): bảng Đơn hàng trên máy tính, chữ ngày đi đè tên khách, số tiền đè nhãn trạng thái. Chỉ giao diện, không migration.
    version: "3.100",
    date: "2026-12-11",
    items: [
      { kind: "sua", text: "Đơn hàng trên máy tính: tên điểm đến xuống dòng dưới ngày giờ, nhãn nợ đối tác nằm trên số tiền; chữ không còn đè lên tên khách và nhãn trạng thái." },
    ],
  },
  {
    // Chủ dự án 11/12/2026: «rà soát lại trợ lý Mai…», «thêm những bộ lọc cần thiết để người dùng dễ dàng lọc và tìm dữ liệu», rồi «Duyệt, làm 1b trước», «Làm đợt 2»
    // (đặc tả docs/superpowers/specs/2026-12-11-bo-loc-cac-man-danh-sach.md). Máy chủ chỉ đổi GET /api/audit (thêm ba điều kiện thu hẹp). KHÔNG migration ⇒ triển khai chỉ mã.
    // Số 3.99 TẠM — chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.99",
    date: "2026-12-11",
    items: [
      { kind: "moi", text: "Thêm ô tìm ở Quản lý tài khoản, Dữ liệu đã xoá, Hạn mức trả sau, Địa điểm, Phiếu đăng ký đối tác và danh sách lượt quét của Đối chiếu vé." },
      { kind: "moi", text: "Nhật ký lọc được theo khoảng ngày và theo người thao tác; Quản lý tài khoản lọc được theo trạng thái." },
      { kind: "doi", text: "Ô tìm ở Dịch vụ & giá gõ không dấu vẫn ra kết quả; ô tìm ở Cấp độ đại lý khớp thêm tên vai trò và tên cấp." },
      { kind: "sua", text: "Trợ lý Mai trả lời đúng về các vai trò mới và về nút «Xoá», trang «Dữ liệu đã xoá»." },
    ],
  },
  {
    // ADR-0266 (chủ duyệt 11/12/2026 «Duyệt ADR-0266 (ba quyết định A, B, C); cho phép xây trên HC-5.19»). CÓ MIGRATION 0236 (hai bảng chỉ-thêm ctl_price_policy,
    // ctl_price_policy_line + cột NULL order_item.price_policy_id + trigger — không sửa dòng có sẵn; bảng rỗng không đổi giá nào) ⇒ cần triển khai, có bước áp thay đổi dữ liệu.
    // Số 3.98 (đổi từ 3.97 lúc gộp: nhánh «Duyệt tất cả» + đăng ký đối tác vào trước với 3.97, 11/12).
    version: "3.98",
    date: "2026-12-11",
    items: [
      { kind: "moi", text: "Dịch vụ & giá: nút «Chính sách giá» ở dòng nhóm đặt trước giá cho cả nhóm theo khoảng ngày đi. Giá chỉ áp sau khi một người khác duyệt." },
      { kind: "moi", text: "Ngày đi có nhiều chính sách giá thì chính sách bắt đầu muộn hơn được áp; ô để trống dùng giá hiện tại; giá mùa vụ vẫn cộng thêm trên giá chính sách." },
      { kind: "doi", text: "Đơn đã xác nhận giữ nguyên giá khi có chính sách mới; đơn đã xác nhận không dời ngày đi sang khoảng của chính sách giá khác được (huỷ rồi lập đơn mới)." },
    ],
  },
  {
    // Chủ dự án 11/12/2026, nguyên văn «bổ sung nút Duyệt tất cả»: 40 quy tắc giá mùa vụ chờ duyệt trên bản chạy thật phải bấm từng cái. Chỉ giao diện: mỗi quy tắc vẫn đi
    // qua lệnh duyệt sẵn có (ADR-0229 Đ8). KHÔNG migration ⇒ triển khai chỉ mã. Số 3.97 TẠM — chỉnh số và ngày nếu bản khác nhập trước.
    version: "3.97",
    date: "2026-12-11",
    items: [
      { kind: "moi", text: "Bảng «Giá mùa vụ» có nút «Duyệt tất cả»: duyệt một lượt mọi quy tắc đang chờ duyệt của dịch vụ hoặc nhóm đó do người khác đặt." },
      { kind: "doi", text: "Trang đăng ký làm đối tác: khối «Mật khẩu đăng nhập (mã PIN 6 số)» đứng ngay dưới số điện thoại và bắt buộc đặt mã trước khi gửi phiếu." },
    ],
  },
  {
    // ADR-0258 (chủ duyệt 11/12/2026 «1-a, 2-a, duyệt ADR-0258»): đơn đối tác chưa có nơi đón vẫn xác nhận; vai nội bộ điền sau; Điều phối xe giữ lượt chưa có nơi đón; công tắc miễn
    // nơi đón cả chiều về. KHÔNG migration ⇒ triển khai chỉ mã. Số 3.96 TẠM (phiên điều phối 11/12: nhập sau Quên mã PIN 3.95) — chỉnh số và ngày khi xếp lượt nhập.
    version: "3.96",
    date: "2026-12-11",
    items: [
      { kind: "doi", text: "Đơn đối tác gửi lúc công tắc «Đối tác không nhập nơi đón» bật không còn phải chờ văn phòng vì chưa có nơi đón; văn phòng điền nơi đón sau bằng «Sửa đưa đón»." },
      { kind: "doi", text: "Bảng «Xác nhận đơn»: ô «Nơi đón» không còn bắt buộc khi bấm «Còn vé, xác nhận đơn»." },
      { kind: "sua", text: "Dịch vụ cài hai chiều: đối tác không còn bị đòi nơi đón ở chiều về; form hiện gọn hai dòng «Chiều đi», «Chiều về»." },
      { kind: "moi", text: "Điều phối xe chưa xếp được lượt «Chưa có nơi đón» lên xe và ghi lý do «Lượt đưa đón chưa có nơi đón» cho tới khi văn phòng điền nơi đón." },
    ],
  },
  {
    // ADR-0263 (chủ duyệt 10/12; đặc tả 2026-12-10-quen-ma-pin-va-bao-trung-email; nới rào TRAN_MIEN_HO_SO 18 → 20 chủ gõ 11/12 «tiếp tục và cho nâng»). CÓ MIGRATION 0235
    // (một bảng chỉ-thêm aut_pin_reset_code + chỉ mục + trigger Thùng rác — không sửa dòng có sẵn) ⇒ cần triển khai, có bước áp thay đổi dữ liệu; khuyên bật bảo trì khi áp.
    // Số 3.95 do phiên điều phối xếp (sau 3.94; ADR-0258 đổi sang 3.96). Nhánh khác vào trước thì bước A.0 đặt lại số và ngày.
    version: "3.95",
    date: "2026-12-11",
    items: [
      { kind: "moi", text: "Màn Đăng nhập có lối «Quên mã PIN?»: người đã có email đăng nhập nhận mã 6 số qua email rồi tự đặt mã PIN mới." },
      { kind: "moi", text: "Đặt mã PIN mới xong, mọi máy khác của tài khoản bị đăng xuất; người dùng đăng nhập lại bằng mã PIN mới." },
      { kind: "doi", text: "Trang Đăng ký làm đối tác: email đã có tài khoản thì báo ngay sau khi nhập đúng mã, kèm lối «Đăng nhập» và «Quên mã PIN?»." },
    ],
  },
  {
    // ADR-0264 (chủ duyệt 10/12 «Duyệt ADR-0264 (ba quyết định A, B, C); cho phép xây trên HC-5.19, có ghi lý do») + nút «Đăng xuất» khỏi phiếu đăng ký (chủ yêu cầu 10/12; đặc tả
    // 2026-12-10-thoat-phien-va-sua-xoa-phieu-dang-ky). CÓ MIGRATION 0234 (bảng chỉ-thêm dk_registration_trash, view, trigger — không sửa dòng có sẵn) ⇒ cần triển khai, có bước áp thay đổi
    // dữ liệu. Công tắc «Quyền xoá» của vai Nhân sự gieo TẮT. Số 3.94 do phiên điều phối xếp (sau 3.93). Tên nút chờ chủ chọn: «Sửa», «Lưu bản sửa», mục «Phiếu đăng ký»; nút thoát chủ chọn «Thoát phiếu này» (10/12).
    version: "3.94",
    date: "2026-12-10",
    items: [
      { kind: "moi", text: "Người xác minh bấm «Sửa» để sửa giúp phiếu đăng ký đang chờ xác minh: máy thêm bản khai mới, giữ bản ứng viên tự khai; phải ghi lý do." },
      { kind: "moi", text: "Người có «Quyền xoá» xoá được phiếu đăng ký trên hàng chờ của mình; email của phiếu đó đăng ký lại được ngay." },
      { kind: "moi", text: "Trang «Dữ liệu đã xoá» có mục «Phiếu đăng ký»: Quản trị hệ thống khôi phục phiếu về đúng trạng thái trước khi xoá." },
      { kind: "doi", text: "Quản trị hệ thống bật được «Quyền xoá» cho cả vai trò Nhân sự ở Quản lý tài khoản (mặc định tắt)." },
      { kind: "moi", text: "Trang Đăng ký làm đối tác có nút «Thoát phiếu này»: rời phiếu đang mở trên máy này để vào phiếu khác; phiếu, ảnh đã gửi giữ nguyên." },
    ],
  },
  {
    // ADR-0262 (chủ duyệt 10/12 «Duyệt hướng 2 theo ba khuyến nghị; cho nới rào ghi cài đặt đăng ký thêm một đường lưu; cho phép xây trên HC-5.19.»), kế hoạch
    // 2026-12-10-trang-gioi-thieu-nang-cap-mot-phien. CÓ MIGRATION 0232 (một bảng chỉ-thêm dk_intro_content + dòng gieo, không sửa dòng có sẵn) ⇒ cần triển khai, có bước áp thay đổi dữ liệu.
    // Số 3.93 do phiên điều phối xếp (sau «Điểm đến» 3.92). Nhánh khác vào trước thì bước A.0 đặt lại số và ngày.
    version: "3.93",
    date: "2026-12-10",
    items: [
      { kind: "moi", text: "Trang «Phiếu đăng ký đối tác» có khối «Nội dung trang giới thiệu»: Quản trị hệ thống tự sửa chữ và con số ở đầu trang đăng ký đối tác." },
      { kind: "moi", text: "Đổi xong, người xem tải lại trang đăng ký là thấy chữ mới, không cần chờ bản mới." },
      { kind: "doi", text: "Mức chiết khấu chỉ gõ một lần; trang tự ghi vào tiêu đề, ô số và thẻ chiết khấu. Ô có số điện thoại hay email thì không lưu được." },
      { kind: "sua", text: "Trang đăng ký trên điện thoại: ô nhập email hiện cao hơn ở màn đầu; thẻ đăng ký cho công ty cùng khoảng cách, màu chữ với các thẻ khác." },
    ],
  },
  {
    // ADR-0254 (cài đặt theo điểm đến, phần ba bản 2; chủ duyệt 09/12 «Duyệt ADR-0254; cho phép xây trên HC-5.19, có ghi lý do.»). CÓ MIGRATION 0230, 0231 (soạn là 0226, 0227;
    // đổi số lúc gộp sau 0228 và 0229 của nhánh email) ⇒ cần triển khai, có bước áp thay đổi dữ liệu. Số 3.92: soạn là 3.91; ADR-0259 vào trước (3.91, lệnh chủ «chạy luôn») nên đổi số lúc gộp. Nhánh khác vào trước thì bước A.0 đặt lại số và ngày.
    version: "3.92",
    date: "2026-12-10",
    items: [
      { kind: "moi", text: "Màn «Điểm đến» có khối «Khung giờ đón»: mỗi điểm đến đặt khung giờ đón và câu lưu ý riêng, hoặc dùng giá trị chung cho mọi điểm đến." },
      { kind: "moi", text: "Màn «Phí đưa đón» chọn được điểm đến: mỗi điểm đến có ngày bắt đầu thu phí riêng, hoặc theo ngày chung." },
      { kind: "doi", text: "Ảnh gửi khách mẫu đối tác in tên thương hiệu và khẩu hiệu của điểm đến của đơn." },
      { kind: "doi", text: "Khi chỉ có một điểm đến (như hiện nay), khung giờ đón, phí đưa đón và ảnh gửi khách giữ nguyên như trước." },
    ],
  },
  {
    // ADR-0259 (chủ duyệt 10/12, câu 1 chọn a), kế hoạch 2026-12-10-email-dang-nhap-moi-tai-khoan. CÓ MIGRATION 0229 (bảng mã email đăng nhập, chỉ thêm) ⇒ cần triển khai.
    // Số 3.91: nhập ngay sau 3.90 theo lệnh chủ 10/12 «chạy luôn» (vượt «Điểm đến» bản 2, bản đó đổi số khi gộp).
    version: "3.91",
    date: "2026-12-10",
    items: [
      { kind: "moi", text: "Mọi tài khoản tự thêm hoặc đổi email đăng nhập ở trang Tôi: gõ email và mã PIN, rồi nhập mã 6 số gửi tới email đó." },
      { kind: "moi", text: "Sau đó đăng nhập được bằng email này hoặc số điện thoại, cùng mã PIN như cũ." },
      { kind: "doi", text: "Đổi email đăng nhập thì Nền tảng gửi thư báo tới email cũ." },
      { kind: "doi", text: "Chữ gợi ý ở ô đầu màn Đăng nhập nói rõ gõ số điện thoại hoặc email." },
    ],
  },
  {
    // ADR-0250 (chủ duyệt 09/12 «Duyệt ADR-0250»), bản 3 lát A + B của đặc tả 2026-12-07-mot-loai-khach-doi-tac. CÓ MIGRATION 0225 (soạn là 0208; đổi số lúc gộp sau 0224)
    // ⇒ cần triển khai, bật bảo trì trước; ngay sau khi áp, gán cấp và mức «mọi dịch vụ» cho «Khách lẻ» rồi mới tắt bảo trì (runbook ở docs/HANDOFF-N1.md). Số 3.90: lúc soạn
    // đặt 3.83; các bản 3.83–3.89 vào bản chính trước nên đổi số lúc gộp (sau 3.88 phí đưa đón, 3.89 đăng ký dùng ngay — ADR-0257). Bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.90",
    date: "2026-12-10",
    items: [
      { kind: "doi", text: "Mọi đơn mới cần một đối tác đứng tên. Màn Tạo đơn và bảng «Đổi khách» chỉ còn một ô «Đối tác», không còn công tắc «Khách lẻ / Qua đối tác»." },
      { kind: "moi", text: "Người mua lần đầu: chạm «＋ Thêm đối tác mới», điền tên và số; khi lưu, Nền tảng tạo hồ sơ mang vai «Khách lẻ», số đã có hồ sơ thì dùng lại." },
      { kind: "moi", text: "Chọn đối tác xong, tên và số khách tự điền; ô đã sửa tay thì giữ, có nút «Điền lại theo đối tác». Hồ sơ nhận số điện thoại nước ngoài dạng +mã nước." },
      { kind: "doi", text: "Đơn đã xác nhận giữ nguyên là đơn đối tác hay không như lúc xác nhận, kể cả khi hồ sơ được gắn hay gỡ vai đối tác về sau." },
      { kind: "doi", text: "Người mua lần đầu (loại «Khách lẻ») trả phí đưa đón ngay trong tổng tiền, có trên biên nhận và mã QR; đơn của đại lý vẫn ẩn phí như bản 3.88." },
      { kind: "doi", text: "Nháp chưa có đối tác lập trước bản này phải chọn đối tác rồi mới xác nhận được." },
    ],
  },
  {
    // ADR-0257 (chủ duyệt 10/12), kế hoạch 2026-12-10-dang-ky-dung-ngay-hau-kiem. CÓ MIGRATION 0228 (công tắc chính sách đăng ký, email đăng nhập, dấu chờ hậu kiểm, bảng kết luận
    // hậu kiểm, trigger câu chốt và trigger đơn) ⇒ cần triển khai, BẬT BẢO TRÌ trong lúc áp. Số 3.89 = số lớn nhất lúc soạn (3.88) + 0,01; nhánh khác vào trước thì bước A.0 đặt lại số và ngày.
    version: "3.89",
    date: "2026-12-10",
    items: [
      { kind: "moi", text: "Đối tác tự đăng ký đặt được mã PIN ngay trên phiếu và dùng Nền tảng liền, khi Quản trị hệ thống bật «Mở tài khoản ngay» (mặc định tắt)." },
      { kind: "doi", text: "Phiếu có số điện thoại hoặc email đã có trong Danh bạ, hay có phần tổ chức, vẫn chờ văn phòng như cũ." },
      { kind: "moi", text: "Màn Đăng nhập nhận số điện thoại hoặc email trong cùng một ô." },
      { kind: "moi", text: "Trang Phiếu đăng ký đối tác có danh sách «Chờ hậu kiểm»: văn phòng gọi điện rồi chọn «Đạt», «Cần bổ sung» hoặc «Ngưng tài khoản»." },
      { kind: "doi", text: "Tài khoản do Nền tảng mở ngay chưa trả sau được (kể cả «Trả lúc check-in») tới khi Tour Đảo hậu kiểm «Đạt»; Thanh toán ngay dùng được luôn." },
    ],
  },
  {
    // ADR-0251 (chủ duyệt 09/12 «ok»), bản 4 lát C của đặc tả 2026-12-07-mot-loai-khach-doi-tac. CÓ MIGRATION 0224 (cột dấu, dựng lại trigger tiền, loại dòng sổ mới, viết lại
    // tổng của nháp có đối tác) ⇒ cần triển khai, BẬT BẢO TRÌ trong lúc áp. 0224 SỬA 10/12 (lần áp production đầu vấp `da_xoa`, D1 huỷ trọn tệp, chưa áp lần nào): gỡ hai khoá
    // Thùng rác trước câu điền, dựng lại sau (khuôn 0225); bài canh `src/migrations-ap-voi-thung-rac.test.ts`. Số 3.88 (soạn là 3.83; dấu «*» 3.83, ADR-0255 3.84, ADR-0256 3.85, «Điểm đến» bản 1 3.86, trang giới thiệu đối tác 3.87 vào trước): bước A.0 đặt lại số và ngày lúc nhập nếu nhánh khác nhập trước.
    version: "3.88",
    date: "2026-12-10",
    items: [
      { kind: "doi", text: "Đơn có đối tác đứng tên: phí đưa đón không còn nằm trong tổng tiền của khách, biên nhận và ảnh gửi khách; khách chỉ trả giá bán lẻ." },
      { kind: "moi", text: "Phí đưa đón của đơn đó do đối tác trả Công ty: khối hoa hồng ở trang đơn có «Phí đưa đón» và «Bạn trả Công ty», bằng số trên phiếu công nợ." },
      { kind: "doi", text: "Đối tác nộp tiền cho Công ty được gồm cả phí đưa đón; công nợ về 0 khi nộp đủ. Đơn xác nhận trước bản này giữ nguyên mọi số." },
    ],
  },
  {
    // Phần giới thiệu trên trang công khai /dang-ky (đặc tả docs/superpowers/specs/2026-12-09-trang-gioi-thieu-doi-tac.md, chủ duyệt hướng A 9/12). Chỉ giao diện, KHÔNG migration
    // ⇒ cần triển khai, không có bước áp thay đổi dữ liệu. Số 3.87 đặt lúc soạn; nhánh khác vào trước thì bước A.0 đặt lại số và ngày.
    version: "3.87",
    date: "2026-12-10",
    items: [
      { kind: "moi", text: "Trang «Đăng ký làm đối tác» có phần giới thiệu ở bước nhập email: quyền lợi, ưu điểm của Nền tảng, ai đăng ký được, ba bước tham gia và hỏi đáp." },
      { kind: "moi", text: "Phần giới thiệu lấy hotline, tên công ty, mã số thuế, địa chỉ từ hồ sơ công ty ở Danh bạ; đổi ở Danh bạ thì trang đổi theo." },
      { kind: "doi", text: "Phần giới thiệu chỉ hiện khi đang nhận đăng ký; bước nhập mã, điền phiếu, đặt mã PIN và trang tạm ngừng nhận đăng ký giữ nguyên." },
    ],
  },
  {
    // ADR-0253 (trục «Điểm đến», phần ba bản 1; chủ duyệt 9/12). CÓ MIGRATION 0222, 0223 (soạn là 0214, 0215; đổi số lúc gộp sau 0221) ⇒ lần triển khai có bước áp thay đổi dữ liệu; cần triển khai.
    // Số 3.86: lúc soạn đặt 3.83; bản dấu «*» (3.83), ADR-0255 (3.84), ADR-0256 (3.85) vào bản chính trước (9/12) nên bản này đổi số lúc gộp.
    version: "3.86",
    date: "2026-12-10",
    items: [
      { kind: "moi", text: "Quản trị hệ thống có màn «Điểm đến» (Thiết lập › Hệ thống): thêm, sửa, bật, tắt điểm đến; điểm đến mới thêm vào ở trạng thái tắt." },
      { kind: "moi", text: "Khi có từ hai điểm đến đang bật, form tạo đơn có ô «Điểm đến» ở đầu và nhớ lựa chọn gần nhất." },
      { kind: "moi", text: "Danh sách đơn, Điều phối xe, Danh mục có bộ lọc «Điểm đến» ngay khi có điểm đến thứ hai, kể cả lúc điểm đến đó còn tắt." },
      { kind: "doi", text: "Mỗi đơn, mỗi chuyến xe thuộc một điểm đến: không lập chung một đơn cho dịch vụ của hai điểm đến, không xếp khách vào chuyến của điểm đến khác." },
      { kind: "doi", text: "Khi chỉ có một điểm đến (như hiện nay), các màn hình giữ nguyên như trước." },
    ],
  },
  {
    // ADR-0256 (chủ quyết 09/12) + ba điểm nhỏ người kiểm độc lập nêu ở 3.84. CÓ MIGRATION 0221 (dựng lại dk_submission_org, một dòng chính sách mới) ⇒ lần triển khai có bước áp.
    // Số 3.85 đặt lúc soạn; nhánh khác vào trước thì bước A.0 đặt lại số và ngày.
    version: "3.85",
    date: "2026-12-09",
    items: [
      { kind: "moi", text: "Quản trị hệ thống bỏ được bắt buộc «Số giấy chứng nhận đăng ký kinh doanh» của phiếu đăng ký; lúc lên bản vẫn để bắt buộc." },
      { kind: "sua", text: "Màn duyệt phiếu không còn báo nhầm «vai đã tắt» khi người đăng ký để trống vai; người duyệt chọn vai như thường." },
    ],
  },
  {
    // ADR-0255 (chủ duyệt 09/12 «Duyệt ADR-0255»). CÓ MIGRATION 0218 (thêm cột dk_policy.form_required_fields) ⇒ lần triển khai có bước áp thay đổi dữ liệu.
    // Số 3.84 đặt lúc soạn; phiên điều phối xếp nhập sau Điểm đến 1 (cũng 3.84), Phí đưa đón, Mọi đơn có đối tác ⇒ bước A.0 đặt lại số và ngày lúc gộp.
    version: "3.84",
    date: "2026-12-09",
    items: [
      { kind: "moi", text: "Quản trị hệ thống tự chọn ô nào của phiếu đăng ký là bắt buộc, ở khối «Nhận đăng ký mới»; Họ tên, Số điện thoại, Tên tổ chức luôn bắt buộc." },
      { kind: "doi", text: "Ô không bắt buộc mà người đăng ký để trống thì người xác minh không phải kết luận; hồ sơ vẫn cần bổ sung đủ mới có dấu «Đã xác minh»." },
    ],
  },
  {
    // Chủ dự án 09/12: «làm cho việc đăng ký tài khoản của cá nhân và tổ chức được đơn giản nhất có thể. Hiển thị rõ trường nào là bắt buộc với dấu *». Chỉ giao diện, không migration.
    version: "3.83",
    date: "2026-12-09",
    items: [
      { kind: "doi", text: "Trang đăng ký đối tác: ô bắt buộc có dấu «*», kể cả phần tổ chức; đầu mỗi bước ghi «* là ô bắt buộc». Ô không có dấu để trống được." },
    ],
  },
  {
    // ADR-0246 (chủ duyệt 08/12 «ok duyệt, thi công»), bản 2 lát E của đặc tả 2026-12-07-mot-loai-khach-doi-tac. Có migration 0204 (chỉ thêm trigger) ⇒ cần triển khai.
    // Số 3.82: lúc soạn (08/12) đặt 3.81; bản nút «Xoá» (ADR-0247) giữ 3.81 và vào bản chính trước (09/12) nên bản này đổi số lúc gộp.
    version: "3.82",
    date: "2026-12-09",
    items: [
      { kind: "moi", text: "Đơn đối tác chưa có tài khoản hoặc văn phòng lập: Bán hàng lập/phụ trách đơn, Kế toán, Quản trị hệ thống mở được «Thanh toán đơn này cho công ty Tour Đảo»." },
      { kind: "moi", text: "Nút «Ghi đối tác đã chuyển tiền»: văn phòng ghi thay khoản đối tác đã chuyển, kèm ảnh biên lai; máy tự điền «Khách đã trả đối tác»." },
      { kind: "doi", text: "Kế toán xác nhận khoản ghi thay một lần là xong, gồm cả phần khách đã trả đối tác; người ghi không tự xác nhận được." },
    ],
  },
  {
    // ADR-0247 (nút «Xoá» cho xe, giấy tờ, địa điểm — chủ chưa duyệt lúc soạn mục này). CÓ MIGRATION 0203 (năm bảng dấu đã xoá cùng trigger) ⇒ lần triển khai có bước áp thay đổi
    // dữ liệu; đổi màn xe, Danh bạ, Địa điểm, «Dữ liệu đã xoá» ⇒ cần triển khai. Số 3.81 = sau 3.80 (mục đầu của bản chính lúc soạn, 08/12); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.81",
    date: "2026-12-08",
    items: [
      { kind: "moi", text: "Quản trị có «Quyền xoá» xoá được xe, giấy tờ của xe, giấy tờ trong hồ sơ Danh bạ và địa điểm; máy tự ngừng dùng hoặc huỷ dòng rồi mới xoá." },
      { kind: "moi", text: "Xe, địa điểm còn đang dùng (chuyến chưa chạy xong, đơn chưa xong…) thì chưa xoá được; hộp nói rõ còn vướng gì và mở đúng màn để xử lý." },
      { kind: "moi", text: "Quản trị hệ thống xem và «Khôi phục» xe, giấy tờ, địa điểm đã xoá ở trang «Dữ liệu đã xoá»; chuyến và đơn cũ vẫn hiện biển số, tên địa điểm." },
    ],
  },
  {
    // Đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong (chủ «Duyệt cả ba»); phần xem như theo ADR-0244 (chủ duyệt 08/12 «Duyệt, …»); câu hộp Xoá chủ chọn lại cùng lời duyệt.
    // Không migration; thêm trường `error.vuong` vào 409 «còn vướng» (chỉ thêm), đổi quyền hiệu lực của chế độ xem như, đổi giao diện ⇒ cần triển khai.
    version: "3.80",
    date: "2026-12-08",
    items: [
      { kind: "doi", text: "«Xem như vai trò» Quản trị, Kế toán hoặc Quản lý bán hàng: thấy nút «Xoá» đúng như nhân viên thật khi vai đó đã được bật «Quyền xoá»." },
      { kind: "doi", text: "Xoá bị vướng: hộp liệt kê từng việc phải làm trước, có nút «Mở …» tới đúng màn xử lý, cảnh báo chữ đỏ khi chạm tiền, chuyến sắp chạy hoặc vé đã gửi." },
      { kind: "doi", text: "Hộp «Xoá» hỏi ngắn gọn: «Thao tác không thể đảo ngược, bạn có chắc chắn xoá?»" },
    ],
  },
  {
    // Đặc tả 2026-12-08-xem-tung-ve-cua-don §8 (chủ dùng thử 3.77: «Xóa lẻ tự bỏ lượt và Có luôn nút ở vị trí thích hợp nếu xóa nhiều»). Không migration; đổi trang đơn ⇒ cần triển khai.
    // Số 3.79 = sau 3.78 (bản 1 «tính thử hoa hồng», đã nhập bản chính trước, chưa triển khai lúc gộp 08/12). Ban đầu thi công là 3.78.
    version: "3.79",
    date: "2026-12-08",
    items: [
      { kind: "doi", text: "Trang đơn, nút «Xoá» (Quản trị hệ thống): đơn còn vé thì máy tự bỏ lượt quét của vé đã dùng, huỷ đơn rồi xoá — một lần bấm, không phải đi tìm vé." },
      { kind: "doi", text: "Đơn đã có tiền thì máy không tự huỷ để xoá; hộp nói rõ lý do, đơn giữ nguyên." },
    ],
  },
  {
    // ADR-0243 (chủ duyệt 08/12, nguyên văn «duyệt và thi công»). Không migration; thêm route chỉ đọc POST /api/orders/tinh-thu, đổi luật ai thấy hoa hồng, đổi chữ giao diện ⇒ cần triển khai.
    // Số 3.78 = sau 3.77 (nhánh «xem từng vé», đã nhập bản chính sáng 08/12). Bản 1 nhập sau nên đổi từ 3.77 thành 3.78 (phán quyết R4 của sổ điều phối).
    version: "3.78",
    date: "2026-12-08",
    items: [
      { kind: "moi", text: "Đối tác: màn Tạo đơn có khối «Hoa hồng của bạn (dự kiến)» cho thấy thành tiền, hoa hồng, phí đưa đón và số bạn trả Công ty ngay trước khi gửi đơn.", bai: { id: "doi-tac/xem-so-ban-tra-tour-dao", ten: "Xem số bạn trả Tour Đảo" } }, // ADR-0295 E1 (chủ dự án 26/12/2026): bài đổi tên; chỉ sửa lối sang bài, câu chữ của mục giữ nguyên
      { kind: "moi", text: "Người quản lý của tổ chức thấy khối «Hoa hồng của bạn» ở trang đơn do chính mình lập thay tổ chức." },
    ],
  },
  {
    // Đặc tả 2026-12-08-xem-tung-ve-cua-don (chủ 08/12 «Cho tự bỏ lượt quét», «Giữ, làm đi»). Không migration; thêm một đường ĐỌC vé, đổi trang Đơn hàng và trang đơn ⇒ cần triển khai.
    // Số 3.77 = sau 3.76 đang chạy thật (08/12 05:00).
    version: "3.77",
    date: "2026-12-08",
    items: [
      { kind: "moi", text: "Trang đơn, khối Vé điện tử: người dùng được Kho vé thấy «Từng vé của đơn» — số sê-ri, đã gửi khách chưa, đã dùng lúc nào, ai quét." },
      { kind: "moi", text: "Quản trị, Quản trị hệ thống bấm «Bỏ lượt quét» ngay trên từng vé đã dùng ở trang đơn." },
      { kind: "moi", text: "Xoá nhiều đơn: đơn có vé khách đã dùng thì máy bỏ lượt quét trước (lượt vẫn lưu, ghi «đã bỏ»), rồi huỷ và xoá; kết quả liệt kê riêng." },
      { kind: "sua", text: "Dịch vụ và Giá: chọn quá 50 dịch vụ thì dòng nhắc nói rõ mỗi lần chuyển hoặc xoá tối đa 50." },
    ],
  },
  {
    // Đặc tả 2026-12-07-xoa-nhieu-dich-vu (chủ duyệt 07/12 «Duyệt cả hai»). Không migration; ô quyền `data.trash.bulk` nay phủ cả dịch vụ, đổi chữ giao diện ⇒ cần triển khai.
    // Số 3.76 = sau 3.75 đang chạy thật (07/12 20:33).
    version: "3.76",
    date: "2026-12-07",
    items: [
      { kind: "moi", text: "Dịch vụ và Giá: Quản trị hệ thống tick chọn nhiều dịch vụ rồi bấm «Xoá N dịch vụ» để xoá một lượt (tối đa 50); dịch vụ còn vướng thì máy bỏ qua và nói lý do." },
      { kind: "sua", text: "Hộp «Xoá» nay nói đúng: dữ liệu đã xoá vẫn khôi phục được ở mục Dữ liệu đã xoá." },
    ],
  },
  {
    // ADR-0242 (chủ duyệt 07/12, nguyên văn «Duyệt»; yêu cầu «hãy áp dụng việc thêm, xóa, sửa dịch vụ đi»): Nền tảng là nguồn duy nhất của danh mục dịch vụ. CÓ migration 0201
    // (gộp giá ghi đè, tên hiển thị; dịch vụ rời Sheet thành «Đã ngừng bán») ⇒ áp migration remote rồi triển khai. Số 3.75 = sau 3.74 đang chạy thật (07/12 12:42).
    version: "3.75",
    date: "2026-12-07",
    items: [
      { kind: "moi", text: "Dịch vụ và Giá: Quản trị thêm dịch vụ mới ngay trên Nền tảng bằng nút «+ Thêm dịch vụ»; mã dịch vụ do Nền tảng tự cấp." },
      { kind: "doi", text: "Dịch vụ và Giá: nút «Sửa» mở một bảng sửa đủ tên, đơn vị tính, giá, ghi chú, giá gốc phí đưa đón, mô tả và ảnh. Đơn đã lập giữ nguyên giá cũ." },
      { kind: "doi", text: "Dịch vụ và Giá: nút «Xoá» hiện ngay trên dòng dịch vụ; máy tự ngừng bán rồi đưa vào «Dữ liệu đã xoá», khôi phục được. Còn đơn chưa xong thì chưa xoá được." },
      { kind: "doi", text: "Danh mục dịch vụ không còn lấy từ Google Sheet: sửa Sheet không còn làm đổi giá trên Nền tảng. Giá đang ghi đè trở thành giá chính." },
    ],
  },
  {
    // Ba điểm Nhỏ của người chấm giao diện cho xoá nhiều đơn đợt 2 (07/12; S8, S9, S10 — README docs/evidence/2026-12-07-xoa-nhieu-don-dot-2). Không migration; đổi CSS, chữ
    // giao diện ⇒ cần triển khai. Số 3.74 = sau 3.73 đang chạy thật (07/12 10:02).
    version: "3.74",
    date: "2026-12-07",
    items: [
      { kind: "sua", text: "Xoá nhiều đơn: câu tóm tắt kết quả to và rõ hơn; câu báo máy huỷ đơn trước khi xoá ngắn, dễ hiểu hơn." },
      { kind: "sua", text: "Xoá nhiều đơn: lý do xoá có dãy số không còn làm máy từ chối huỷ đơn còn vé; đơn đã huỷ mà còn vé không còn bị khuyên «huỷ đơn trước»." },
    ],
  },
  {
    // Xoá nhiều đơn đợt 2 (đặc tả docs/superpowers/specs/2026-12-06-xoa-nhieu-don-dot-2.md; chủ duyệt 06/12 «Duyệt cả hai, chọn A»; chủ giao sửa 07/12, nguyên văn «hãy sửa
    // lỗi Còn 1 vé đã cấp chưa đóng, khi thực hiện xóa đơn, làm hàng loạt»). Không migration; đổi mã máy chủ (lệnh Xoá và Huỷ đơn) và gói trang Đơn hàng ⇒ cần triển khai.
    // Số 3.73 = sau 3.72 đang chạy thật (07/12).
    version: "3.73",
    date: "2026-12-07",
    items: [
      { kind: "moi", text: "Xoá nhiều đơn: nút «Chọn tất cả» tick một lần mọi đơn đang hiện, tối đa 50 đơn." },
      { kind: "doi", text: "Xoá nhiều đơn: đơn còn vé hoặc còn khách trên chuyến chưa có tiền thì máy tự huỷ (trả vé, rút khách) rồi xoá; đơn đã có tiền vẫn xoá được, tiền giữ nguyên." },
    ],
  },
  {
    // Nợ của xoá nhiều đơn và lỗi cấp vé thay (báo cáo docs/superpowers/specs/2026-12-06-xoa-nhieu-don-ket-qua.md mục 4; mục tiêu chủ đặt 06/12, nguyên văn «hoàn thành phiên ,
    // những việc nào chưa làm thì làm nốt»). Nhánh claude/xoa-nhieu-don-no-3b. Không migration; đổi mã máy chủ và gói trang Đơn hàng ⇒ cần triển khai. Số 3.72 = sau 3.71
    // (đổi tên quyền cao nhất): nhánh này gộp sẵn 3.71 (69725b791) ngày 07/12 theo lời nhờ của phiên điều phối, nên nhập SAU 3.71. Chữ mục không gọi tên quyền.
    version: "3.72",
    date: "2026-12-06",
    items: [
      { kind: "sua", text: "Xoá nhiều đơn: xoá lại một đơn từng báo «chưa rõ» nay tính là đã xoá, không tự tải lại trang." },
      { kind: "sua", text: "Xoá nhiều đơn: hết phiên đăng nhập giữa lượt thì dừng và vẫn giữ bảng kết quả; đăng nhập lại rồi xoá tiếp các đơn chưa thử." },
      { kind: "sua", text: "Huỷ vé hoặc huỷ lô vé đã cấp: chỉ cấp vé thay cho đơn đang xác nhận, không giữ thêm vé cho đơn đã huỷ." },
    ],
  },
  {
    // Đổi tên quyền cao nhất (đặc tả docs/superpowers/specs/2026-12-06-doi-ten-toan-quyen.md; chủ chọn tên 05/12, duyệt đặc tả 06/12). Nhánh claude/doi-ten-toan-quyen-78edf3.
    // CÓ migration 0200 (chỉ đổi stf_permission_type.name của SUPER_ADMIN cho khớp nhãn trong mã — bài src/roles-schema.test.ts; lệch đặc tả «không sửa cơ sở
    // dữ liệu», chủ duyệt tối 06/12, nguyên văn «Chọn A, duyệt migration 0200» và «Duyệt cả hai, chọn A»); đổi nhãn và chữ giao diện ⇒ CẦN triển khai.
    // Số 3.71 = sau 3.70 (xoá nhiều đơn, đã chạy thật 06/12). Các mục cũ bên dưới cũng đổi sang tên mới (đặc tả mục 6); mục vượt 160 ký tự được rút gọn vài chữ.
    version: "3.71",
    date: "2026-12-06",
    items: [
      { kind: "doi", text: "Quyền cao nhất đổi tên thành «Quản trị hệ thống» ở mọi màn hình, câu báo, Hướng dẫn và Trợ lý; việc mỗi người làm được vẫn như cũ." },
    ],
  },
  {
    // Xoá nhiều đơn một lượt (đặc tả docs/superpowers/specs/2026-12-05-xoa-nhieu-don.md; chủ «Đồng ý cả 3», «Duyệt, làm đi» 5/12). Nhánh claude/xoa-nhieu-don.
    // Không migration; thêm ô quyền `data.trash.bulk` (chỉ Toàn quyền) ⇒ cần triển khai. Số 3.70 = sau 3.69 (Phần 3 ADR-0238, đã chạy thật); gộp nhánh Phần 3 vào nhánh này 06/12.
    version: "3.70",
    date: "2026-12-06",
    items: [
      { kind: "moi", text: "Quản trị hệ thống bấm «Chọn nhiều đơn» ở trang Đơn hàng để xoá tối đa 50 đơn một lượt; đơn đã có tiền, còn vé hoặc còn khách trên chuyến được bỏ qua, kèm lý do." },
    ],
  },
  {
    // ADR-0238 Phần 3 (cấu hình: dịch vụ, vai trò, cấp độ đại lý, mức hoa hồng). Nhánh claude/happy-franklin-dcfeaa. Có MỘT migration (0199 — bốn bảng dấu đã xoá, view và
    // trigger; không gieo, không sửa dòng nào) ⇒ cần triển khai. Số 3.69 = sau 3.68 đang chạy thật (kho chủ đề và bốn màn thí điểm lô 2; sổ điều phối Phần 3, ruling 26
    // thay phần số phiên bản của ruling 17: Phần 3 nhập sau nên đổi số của mình).
    version: "3.69",
    date: "2026-12-05",
    items: [
      { kind: "moi", text: "Người có «Quyền xoá» xoá được dịch vụ đã ngừng bán ở «Dịch vụ & giá»; còn đơn, mức hoa hồng, luật bán hay lô vé đang dùng thì máy báo rõ phải gỡ gì trước." },
      { kind: "moi", text: "Ở «Hoa hồng đối tác», người có «Quyền xoá» xoá được vai trò đã tắt, cấp độ đại lý đã khoá và mức hoa hồng đã ngừng; hoa hồng của đơn cũ không đổi." },
      { kind: "moi", text: "Thứ đã xoá rời ô chọn và danh sách, nhưng tên vẫn giữ trên đơn cũ, sổ vé và lịch sử." },
      { kind: "moi", text: "Trang «Dữ liệu đã xoá» thêm dịch vụ, vai người dùng, cấp độ đại lý, mức hoa hồng; khôi phục xong vẫn ngừng bán, vẫn tắt hoặc vẫn khoá như lúc xoá." },
    ],
  },
  {
    // ADR-0241 (chủ duyệt 05/12): kho chủ đề, lô 1 — lô 2 (bốn màn thí điểm) thêm mục vào CÙNG phiên bản này. Nhánh claude/saas-ui-design-system-7ccff7.
    // KHÔNG migration (khoá `chu-de` nằm trong JSON gd_setting.tokens) ⇒ chỉ cần triển khai mã. Số 3.68 = sau 3.67 đang chạy thật (vá Toàn quyền cuối, main 859e401ac,
    // nhập vào nhánh 05/12). Phần 3 ADR-0238 cũng định lấy 3.68: bên nào nhập sau thì đổi số của mình.
    // Lô 2 (kế hoạch 2026-12-05, Task 8–11): Trang chủ, Đơn hàng, Chi tiết đơn, Dịch vụ & giá bày theo bản vẽ — chỉ đổi cách bày, không đổi phép tính tiền, không thêm trường dữ liệu.
    version: "3.68",
    date: "2026-12-05",
    items: [
      { kind: "moi", text: "Quản trị hệ thống chọn được chủ đề giao diện Tĩnh hoặc Biển ở màn Giao diện; chưa chọn thì mọi thứ giữ như cũ.", bai: { id: "viec/giao-dien", ten: "Đổi giao diện công ty" } },
      { kind: "doi", text: "Trang chủ máy tính bày lại: việc gấp ngay dưới lời chào, «Đang chờ bạn» ở cột rộng bên trái, Doanh thu và Đơn đi ở cột hẹp bên phải; số tiền viết đủ." },
      { kind: "doi", text: "Trang chủ điện thoại: đầu trang cùng màu nền trang, dải đơn chờ xác nhận nằm ngay dưới ô tìm." },
      { kind: "doi", text: "Đơn hàng: dòng đơn có thêm tên dịch vụ, số điện thoại nằm dưới tên khách, tiền viết đủ cả trên điện thoại; nút «+ Tạo đơn» lên đầu trang." },
      { kind: "doi", text: "Trang đơn: bỏ dải xanh đầu trang, trạng thái, ngày đi, giờ đón và số khách gom vào dòng đầu; khối Dịch vụ lên đầu, Người phụ trách sang cột phải." },
      { kind: "doi", text: "Trang đơn: khối Thanh toán chỉ in to số «Còn lại», số khách hàng còn phải trả." },
      { kind: "doi", text: "Trang đơn: «Sửa số khách dịch vụ», «Huỷ đơn», «Xoá» nằm trong nút ⋯; bấm «Huỷ đơn» thì chọn lý do trong bảng riêng, việc huỷ vẫn như cũ." },
      { kind: "doi", text: "Dịch vụ & giá: mỗi nhóm, mỗi dịch vụ một dòng gọn. Bấm dòng nhóm để xem dịch vụ và công tắc của nhóm; bấm dòng dịch vụ để mở công tắc vé và nút sửa.", bai: { id: "viec/dich-vu-can-kiem-ve", ten: "Đánh dấu vé cần kiểm vé" } },
      { kind: "doi", text: "Dịch vụ & giá: nút «Đồng bộ ngay từ Google Sheet» lên đầu trang, khối Nhóm dịch vụ đứng trước danh sách dịch vụ." },
    ],
  },
  {
    // Vá lỗ có từ trước Phần 2 ADR-0238 (sổ điều phối ruling 42; tiêu chí nghiệm thu 8 «không xoá được tài khoản Toàn quyền cuối cùng», nay ngưng và gỡ quyền cũng thế). Nhánh
    // claude/xoa-phan-2-ho-so-tai-khoan-d9733c. KHÔNG migration (chỉ đổi câu lệnh và luật máy chủ) ⇒ cần triển khai. Số 3.67 = sau 3.66.
    version: "3.67",
    date: "2026-12-05",
    items: [
      { kind: "sua", text: "Không ngưng hay gỡ quyền được tài khoản Quản trị hệ thống cuối cùng đang hoạt động; hai Quản trị hệ thống làm vậy với nhau cùng lúc thì chỉ một bên được." },
    ],
  },
  {
    // ADR-0238 Phần 2 (hồ sơ và tài khoản; chủ nói «bắt đầu Phần 2» 4/12). Nhánh claude/xoa-phan-2-ho-so-tai-khoan-d9733c. Có MỘT migration (0198 — bảng Thùng rác của hồ sơ,
    // tài khoản và trigger; không gieo, không sửa dòng nào) ⇒ cần triển khai. Số 3.66 = sau 3.65 đang chạy thật (đọc `main` 4/12).
    version: "3.66",
    date: "2026-12-05",
    items: [
      { kind: "moi", text: "Người có «Quyền xoá» xoá được hồ sơ ở Danh bạ và tài khoản ở Quản lý tài khoản; còn đơn, công nợ, thoả thuận hay việc dở thì máy báo rõ phải xử lý gì trước." },
      { kind: "moi", text: "Xoá tài khoản thì tài khoản ngưng ngay, người đó bị đăng xuất mọi máy; tên họ vẫn hiện trên đơn cũ, sổ tiền, chuyến đã chạy." },
      { kind: "moi", text: "Trang «Dữ liệu đã xoá» thêm hồ sơ, tài khoản đã xoá và lọc theo loại; tài khoản được khôi phục vẫn ngưng tới khi bấm «Kích hoạt lại»." },
    ],
  },
  {
    // ADR-0240 (chủ duyệt 4/12): «Quyền xoá» theo vai trò, trang «Thùng rác» đổi tên «Dữ liệu đã xoá». Nhánh claude/quyen-xoa-theo-vai-tro. Có MỘT migration
    // (0197, chỉ thêm bảng chính sách; ba công tắc tắt lúc phát hành nên không ai đổi quyền). Số 3.65 = sau 3.64 đang chạy thật.
    version: "3.65",
    date: "2026-12-04",
    items: [
      { kind: "moi", text: "Quản trị hệ thống bật, tắt «Quyền xoá» cho cả vai trò Quản trị, Kế toán, Quản lý bán hàng ở Quản lý tài khoản; trước khi lưu thấy số người sẽ có thêm, sẽ mất." },
      { kind: "doi", text: "Trang «Thùng rác» đổi tên thành «Dữ liệu đã xoá», chuyển sang nhóm «Tài khoản & an toàn» cạnh «Nhật ký»." },
      { kind: "doi", text: "Danh sách người giữ «Quyền xoá» chuyển sang Quản lý tài khoản, ghi rõ có quyền theo vai trò hay được cấp riêng." },
    ],
  },
  {
    // Lời chủ 3/12 ở ADR-0238 mục «Bổ sung sau duyệt (2026-12-03)»: hộp «Xoá» gọn, lý do không bắt buộc, ba câu theo khuyến nghị. Nhánh claude/serene-wilbur-77ba2b.
    // Không migration, không đổi quyền. Số 3.64 = sau 3.63 (nhánh ghép claude/gop-thung-rac-0312, nhập trước).
    version: "3.64",
    date: "2026-12-03",
    items: [
      { kind: "doi", text: "Bấm «Xoá» trên đơn chỉ còn một câu hỏi xác nhận; lý do xoá không bắt buộc." },
      { kind: "doi", text: "Đơn nháp đã xoá không còn chặn việc kết thúc vai trò hưởng hoa hồng cuối cùng của hồ sơ." },
      { kind: "sua", text: "Câu báo khi gộp hồ sơ hoặc ngừng đại lý mà còn vướng đơn đã xoá nói rõ phải nhờ Quản trị hệ thống «Khôi phục» trước." },
      { kind: "sua", text: "Đặt ngừng bán theo ngày: số đơn đã xác nhận trong khoảng không còn đếm đơn đã xoá." },
    ],
  },
  {
    // Siết bài quét Thùng rác (ADR-0238 Đ1; ADR-0165 Đ2 «số tính từ đơn thì lọc»): nhánh claude/trusting-mcnulty-82503e, nhập chung với phần ghi sổ 3.62 theo lời chủ 3/12
    // «gộp cả ba, đưa lệnh cần chạy…»; nhánh ghép claude/gop-thung-rac-0312. Không migration, không đổi quyền. Số 3.63 = sau 3.62 đang chạy thật.
    version: "3.63",
    date: "2026-12-03",
    items: [
      { kind: "sua", text: "Xem trước khi gộp hai hồ sơ: số đơn đổi người đặt và số đơn giữ lại không còn đếm đơn đã xoá." },
    ],
  },
  {
    // ADR-0238 Đợt 1 Phần 1: nút «Xoá», trang «Thùng rác», nút «Khôi phục» cho đơn (chủ duyệt 1/12 «Duyệt ADR-0238; cho phép xây trên HC-5.19, có ghi lý do.»; trần gói
    // và ba câu phát hành 2/12 «Duyệt trần +280 byte, theo khuyến nghị cả ba câu»). Nhánh claude/serene-wilbur-77ba2b. Có migration 0195, 0196. Phát hành SAU buổi diễn tập
    // khôi phục dữ liệu (Câu 1; ĐẠT 03/12). Số 3.62 = sau 3.61 đang chạy thật; nhánh khác nhập trước thì bước A.0 đặt lại số và ngày.
    version: "3.62",
    date: "2026-12-03",
    items: [
      { kind: "moi", text: "Quản trị hệ thống cấp được «Quyền xoá» cho từng người giữ Quản trị, Kế toán hoặc Quản lý bán hàng." },
      { kind: "moi", text: "Người có «Quyền xoá» bấm «Xoá» trên đơn trong phạm vi mình quản lý và ghi lý do; đơn đã có tiền thì chỉ Quản trị hệ thống xoá được." },
      { kind: "moi", text: "Đơn còn khách trên chuyến xe chưa chạy xong, hoặc còn vé đã cấp chưa đóng, thì chưa xoá được." },
      { kind: "moi", text: "Đơn đã xoá không còn hiện ở các màn hình làm việc; Quản trị hệ thống xem ở trang «Thùng rác» và bấm «Khôi phục» để đưa đơn trở lại y nguyên." },
      { kind: "doi", text: "Sổ công nợ vẫn giữ tiền của đơn đã xoá và ghi «Đơn đã xoá» ở chỗ mã đơn." },
    ],
  },
  {
    // Đợt G4 gỡ lớp kiểu cũ (ADR-0222 Đ4, kế hoạch khung gốc mục 4; chủ duyệt ảnh 1/12 «Duyệt cả bốn» qua phiên điều phối, ba điều theo khuyến nghị + luật nút đỏ chung):
    // Tôi, Hỗ trợ, Đăng nhập, Trang chủ và ba khối Hàng chờ xác minh / Phiếu xoá / Người quản lý tổ chức dùng bộ thành phần chung. Nhánh claude/go-lop-cu-g4-3e7782.
    // Không migration, không đổi quyền, không đổi luồng đăng nhập. Số 3.61 = sau 3.60 (đợt G3, nhập trước).
    // GỘP MỘT LẦN NHẬP (chủ 1/12: «gộp 5 phiên vào thành 1 lần gộp với 1 lần chạy duy nhất»): mục này gom cả G1 (dùng chung + quản trị, nhánh claude/go-lop-cu-g1-6db9af)
    // và G2 (họ Đơn hàng, nhánh claude/go-lop-cu-g2-b4018e) — một lần triển khai thì một số phiên bản; nhánh gộp claude/go-lop-cu-gop-g124.
    version: "3.61",
    date: "2026-12-01",
    items: [
      { kind: "doi", text: "Trang Tôi, Hỗ trợ, bước nhập mã hai lớp: nút và nhãn trạng thái theo kiểu chung của Nền tảng; nút chốt việc không hoàn tác có nền đỏ." },
      { kind: "doi", text: "Nút ở hộp hỏi xác nhận, bảng thông báo, Trợ lý và các màn quản trị cùng kiểu với trang khác: chữ nút phụ mảnh hơn, nút «Kết thúc» có viền đỏ." },
      { kind: "doi", text: "Huy hiệu «Đang áp dụng», «Sắp áp dụng», «Đã ngừng» ở phần lịch sử có thêm hình nhỏ để dễ phân biệt." },
      { kind: "doi", text: "Đơn hàng: nút xác nhận việc không làm lại được (Huỷ đơn, Bỏ lượt, Bỏ khỏi danh sách, Trả lại, Từ chối khoản nộp) có nền đỏ đặc, dễ nhận ra hơn." },
      { kind: "doi", text: "Đơn hàng: nhãn trạng thái đơn (Nháp, Đã xác nhận, Khách đã trả đủ…) có thêm hình nhỏ; nút trong các bảng sửa đơn theo cùng một kiểu." },
    ],
  },
  {
    // Gỡ lớp kiểu cũ đợt G3 (họ Vận chuyển; chủ duyệt ảnh 1/12 «Duyệt cả bốn», «Duyệt, làm tiếp»): nút chân hộp trượt của Chuyến, Cuốc, tiến độ, Giấy tờ sang
    // bộ nút chung .nut. Nhánh claude/go-lop-cu-g3-d8e29c. Không migration, không đổi quyền. Số 3.60 = sau 3.59 đang chạy thật; nhánh khác nhập trước thì bước A.0 đặt lại số.
    version: "3.60",
    date: "2026-12-01",
    items: [
      { kind: "doi", text: "Vận chuyển: nút ở chân các hộp của Chuyến, Cuốc của tôi và Giấy tờ dùng cùng kiểu nút với các trang khác; nút chưa bấm được hiện mờ thay vì ô xám." },
    ],
  },
  {
    // Đợt F khung gốc (ADR-0222; chủ duyệt ảnh 1/12 «Duyệt F»): khuôn Trạng thái (Không có trang, Ngoài mạng, không có quyền); Trang chủ và Đăng nhập khai khuôn, giữ
    // bản vẽ riêng (main là vùng tự do). Hết trang chưa chuyển khuôn. Nhánh claude/khung-goc-dot-f-b7cd70. Không migration, không đổi quyền. Số 3.59 = sau 3.58 (rà soát Cài đặt lập đơn) đã ở bản chính.
    version: "3.59",
    date: "2026-12-01",
    items: [
      { kind: "doi", text: "Trang báo không có trang, mất mạng, không có quyền: bỏ khung viền xanh sát mép, chữ và nút xếp gọn giữa trang." },
    ],
  },
  {
    // Rà soát cuối phiên menu Thiết lập (01/12): máy đo giao diện bắt axe label-content-name-mismatch ở nút chữ cái đầu thanh trên (mọi trang, điện thoại).
    // Nhánh claude/cai-dat-lap-don. Không migration, không đổi quyền. Số 3.58 = sau 3.57 đang chạy thật; nhánh khác nhập trước thì bước A.0 đặt lại số.
    version: "3.58",
    date: "2026-12-01",
    items: [
      { kind: "sua", text: "Điện thoại: nút chữ cái đầu ở thanh trên được máy đọc màn hình đọc kèm đúng chữ đang hiện, dễ gọi bằng giọng nói." },
    ],
  },
  {
    // Trang riêng «Cài đặt lập đơn» (đặc tả 2026-11-26 menu Thiết lập nhiều tầng, câu 3; chủ duyệt «Duyệt cả ba»). Nhánh claude/cai-dat-lap-don. Không migration, không đổi quyền.
    // Số 3.57 = sau 3.56 (đợt E khung gốc, đã gộp vào main trên máy); nhánh khác nhập trước thì bước A.0 đặt lại số và ngày.
    version: "3.57",
    date: "2026-11-30",
    items: [
      { kind: "doi", text: "Quản trị hệ thống: các công tắc lập đơn chuyển từ trang Tôi sang trang riêng «Cài đặt lập đơn» ở nhóm Thiết lập › Hệ thống." },
    ],
  },
  {
    // Đợt E khung gốc (ADR-0222, ADR-0234; chủ duyệt ảnh 30/11 «E duyệt theo khuyến nghị»): 8 trang Trợ giúp, Của tôi, Đối tác bên ngoài + Thiết lập; khuôn Trang đọc lần đầu;
    // Hướng dẫn cùng bề rộng với Yêu cầu của tôi (phương án B). Nhánh claude/khung-goc-dot-e-b7cd70. Không migration, không đổi quyền. Số 3.56 = sau 3.55 (ADR-0237) đã ở bản chính.
    version: "3.56",
    date: "2026-11-30",
    items: [
      { kind: "doi", text: "Tôi, Hồ sơ tổ chức, Hướng dẫn, Yêu cầu của tôi, Nhật ký thay đổi, Đăng ký đối tác, Quét vé, Thiết lập theo khuôn chung." },
      { kind: "doi", text: "Tôi: đổi mã PIN, nội dung màn bảo trì, nút thanh dưới hiện để xem, bấm «Đổi PIN» hoặc «Sửa» mới mở ô nhập." },
      { kind: "doi", text: "Hỗ trợ: Hướng dẫn và Yêu cầu của tôi cùng một bề rộng, chuyển thẻ trên máy tính không còn nhảy ngang." },
    ],
  },
  {
    // ADR-0237 (lệnh chủ 30/11, câu mặc định «a»): «Trả lúc check-in» theo nhóm / dịch vụ. Nhánh claude/tra-checkin-theo-dv. Migration 0194 (bảng chỉ thêm + trigger), hai ô quyền mới.
    // Số 3.55 = sau 3.54 (đợt D2) đã nhập; nhánh khác nhập trước thì bước A.0 đặt lại số và ngày. SAU TRIỂN KHAI: bật các nhóm dùng tiền mặt trước khi xác nhận đơn (ADR-0237 Hệ quả).
    version: "3.55",
    date: "2026-11-30",
    items: [
      { kind: "moi", text: "Dịch vụ & giá: Quản trị, Quản lý bán hàng, Quản trị hệ thống bật hoặc tắt «Trả lúc check-in» cho từng nhóm dịch vụ hay từng dịch vụ." },
      { kind: "doi", text: "Tạo đơn: «Trả lúc check-in» chỉ chọn được khi mọi dịch vụ trong danh mục của đơn đã được bật. Dòng dịch vụ nhập tay không ảnh hưởng." },
    ],
  },
  {
    // Đợt D2 khung gốc (ADR-0222, ADR-0234; chủ duyệt ảnh 30/11 «D2 duyệt theo khuyến nghị»): 7 trang Danh mục và vé; luật khung nút phụ chữ thường. Nhánh claude/khung-goc-dot-d2-b7cd70.
    // Không migration, không đổi quyền, không đổi cách tính tiền. Số 3.54 = sau 3.53 (sửa giao diện sau rà soát, phần A) nhập trước; bước A.0 đặt lại số và ngày nếu thứ tự nhập khác.
    version: "3.54",
    date: "2026-11-30",
    items: [
      { kind: "doi", text: "Dịch vụ & giá, Luật bán, Đặc điểm dịch vụ, Phí đưa đón, Kho vé, Đối chiếu vé, Cài đặt vé theo khuôn chung." },
      { kind: "doi", text: "Dịch vụ & giá: việc của từng dịch vụ (Ghi đè giá, Ngừng bán…) nằm trong nút «⋯» cuối dòng; khối Nhóm dịch vụ xuống dưới danh sách." },
      { kind: "doi", text: "Nút phụ trên các trang theo khuôn chung viết chữ thường, chỉ nút chính và nút nguy hiểm còn chữ đậm." },
      { kind: "sua", text: "Phí đưa đón: bấm «Đặt ngày bắt đầu áp» nay hiện ngay ô chọn ngày." },
    ],
  },
  {
    // Sửa giao diện sau rà soát 29/11 (kế hoạch docs/superpowers/plans/2026-11-29-sua-giao-dien-sau-ra-soat-danh-sach-viec.md, phần A: A1, A2, B7). Nhánh claude/sua-giao-dien-phan-a-2911. Không migration, không đổi quyền.
    // Số 3.53 = ngay sau 3.52 của main; nhánh đợt D2 cũng đang giữ 3.53: nhánh nào nhập sau thì bước A.0 đặt lại số (3.54) và ngày.
    version: "3.53",
    date: "2026-11-30",
    items: [
      { kind: "sua", text: "Tạo đơn, Sửa đưa đón: ô «Ngày đón» hiện đủ ngày; trên điện thoại, ô ngày và ô giờ xếp thành hai hàng." },
      { kind: "doi", text: "Quản lý tài khoản: mã PIN mới hiện theo từng dòng Họ tên, Số điện thoại, PIN; trên điện thoại không còn bị cắt ở mép phải." },
      { kind: "sua", text: "Giá mùa vụ: nhập sai thì bảng tự cuộn tới câu báo lỗi." },
    ],
  },
  {
    // Đợt D1 khung gốc (ADR-0222, ADR-0234; chủ duyệt ảnh 26/11 «D3 và D1 duyệt theo khuyến nghị»): 6 trang Người và tài khoản. Nhánh claude/khung-goc-dot-d1-b7cd70. Không migration, không đổi quyền.
    // Số 3.52 = sau 3.51 (đợt D3) nhập trước; bước A.0 đặt lại số và ngày nếu thứ tự nhập khác.
    version: "3.52",
    date: "2026-11-27",
    items: [
      { kind: "doi", text: "Quản lý tài khoản, Danh bạ, Máy đang đăng nhập, Phiếu đăng ký, Nhật ký, Gửi thông báo theo khuôn chung; thêm, sửa mở trong bảng trượt." },
      { kind: "sua", text: "Điện thoại: liên kết đầu trang Quản lý tài khoản, ô chọn nhóm ở Gửi thông báo, ô chọn ở Máy đang đăng nhập to hơn, dễ bấm." },
    ],
  },
  {
    // Đợt D3 khung gốc (ADR-0222, ADR-0234; chủ duyệt ảnh 26/11 «D3 và D1 duyệt theo khuyến nghị»): 7 trang Thiết lập. Nhánh claude/khung-goc-dot-d3-b7cd70. Không migration, không đổi quyền.
    // Số 3.51 = sau 3.50 (ADR-0236, đặt cọc) đã vào bản chính trước; bước A.0 đặt lại số và ngày nếu thứ tự nhập khác.
    version: "3.51",
    date: "2026-11-26",
    items: [
      { kind: "doi", text: "Thiết lập: bảy trang (Loại giấy tờ, Lý do và Chính sách điều phối, Điều kiện cho xe chạy, Giao diện, Trợ lý) theo một khuôn chung." },
      { kind: "doi", text: "Chính sách điều phối, Trợ lý cài đặt: phần cài đặt hiện để xem, bấm «Sửa» mới mở ô nhập; dòng đã ngừng tô chữ xám cho dễ đọc." },
    ],
  },
  {
    // ADR-0236 (lệnh chủ 26/11 «1- bật lại đi. 2- giữ nguyên như vậy, nhưng cho cả 2 tùy chọn này vào trong bảng điều khiển của Admin , Super Admin»). Nhánh claude/cong-tac-dat-coc-bang-lai-6434a8.
    // Có migration 0193 (một bảng cài đặt chỉ-thêm). Số 3.50 = sau 3.49 (menu Thiết lập) đã vào bản chính trước; bước A.0 đặt lại số và ngày nếu thứ tự nhập khác. Sửa 26/11: hai công tắc chỉ Toàn quyền.
    version: "3.50",
    date: "2026-11-26",
    items: [
      { kind: "doi", text: "Tạo đơn của đối tác: ô «Khách đặt cọc cho đối tác» hiện lại. Khách đưa cọc tiền mặt cho đối tác thì ghi số vào ô này; đơn xác nhận thì số đó thành khoản thu." },
      { kind: "moi", text: "Trang Tôi của Quản trị hệ thống: thêm nút bật / tắt ô «Khách đặt cọc cho đối tác». Tắt thì đối tác không ghi được số cọc mới; số đã ghi giữ nguyên." },
      { kind: "moi", text: "Trang Tôi của Quản trị hệ thống: thêm mục «Ô bằng lái trên phiếu đăng ký», hiện đang tắt và chưa bật được vì phiếu đăng ký chưa có ô bằng lái." },
    ],
  },
  {
    // Menu Thiết lập nhiều tầng (đặc tả 2026-11-26-menu-thiet-lap-nhieu-tang; chủ duyệt «Duyệt cả ba» và «Duyệt ảnh» 26/11). Nhánh claude/menu-quan-tri-nhieu-tang-82d17f. Không migration, không đổi quyền.
    // Số 3.49 = sau 3.48 mà nhánh ADR-0236 (phiên P1) đã giữ, chưa nhập lúc soạn; bước A.0 đặt lại số và ngày nếu thứ tự nhập khác.
    version: "3.49",
    date: "2026-11-26",
    items: [
      { kind: "doi", text: "Thiết lập: các trang chia thành nhóm theo chủ đề (Dịch vụ & giá bán, Đối tác & hoa hồng, Vé…) thay cho một danh sách dài." },
      { kind: "doi", text: "Máy tính: bấm tên nhóm để mở, nhóm có trang đang xem tự mở. Điện thoại: mỗi nhóm có tiêu đề riêng." },
    ],
  },
  {
    // Sửa lỗi Nặng người chấm giao diện phát hiện 25/11 (có từ trước đợt C): dải thiếu mức ở Hoa hồng bị cắt hai dòng ở điện thoại. Chỉ CSS, không migration, không đổi số tiền.
    // Số 3.47 = số trống kế tiếp sau 3.46 (bản chạy thật lúc soạn, 26/11); bước A.0 đặt lại số và ngày nếu việc khác nhập trước.
    version: "3.47",
    date: "2026-11-26",
    items: [
      { kind: "sua", text: "Hoa hồng đối tác: trên điện thoại, dải vàng báo vai trò còn thiếu mức nay hiện đủ câu và danh sách từng vai trò, không còn bị cắt «…»." },
    ],
  },
  {
    // Đợt C khung gốc (ADR-0222, ADR-0234; chủ duyệt ảnh 25/11 «Duyệt theo khuyến nghị»): 10 trang Tiền. Nhánh claude/khung-goc-dot-c-9a95ac. Không migration, không đổi số tiền.
    // Số 3.46 = số trống kế tiếp sau 3.45 (bản chạy thật lúc soạn, GET /api/auth/config 25/11); bước A.0 đặt lại số và ngày nếu việc khác nhập trước.
    version: "3.46",
    date: "2026-11-25",
    items: [
      { kind: "doi", text: "Mười màn Tiền (Sổ công nợ, Hoa hồng đối tác, Cấp độ đại lý, Hạn mức trả sau…) dựng lại theo khuôn chung: khối, nút, bảng thẳng hàng. Số tiền không đổi." },
      { kind: "doi", text: "Sổ công nợ: ba số tổng nằm chung một dải; danh sách các bên và phần đối chiếu từng đơn đứng cạnh nhau ở máy tính; số tiền một màu, dễ đọc." },
      { kind: "doi", text: "Hoa hồng đối tác: nút «＋ Thêm mức riêng cho đối tác» nằm ở đầu khối của thẻ đang xem; ở điện thoại vẫn ở thanh dưới cùng." },
      { kind: "doi", text: "Cấp độ đại lý: mức giảm phí đưa đón của mỗi cấp hiện thành một dòng; bấm «Sửa» để đổi số tiền hoặc kết thúc mức giảm." },
    ],
  },
  {
    // Đợt B khung gốc (ADR-0222, ADR-0234; chủ duyệt ảnh 24/11 «Duyệt cả ba»): 15 trang Tài xế – Vận chuyển. Nhánh claude/khung-goc-dot-b-18ab84. Không migration.
    // Số 3.45 = số trống kế tiếp sau 3.44 (đợt A khung gốc, đã trên main) lúc gộp bản chính 25/11; bước A.0 đặt lại số và ngày nếu việc khác nhập trước.
    version: "3.45",
    date: "2026-11-25",
    items: [
      { kind: "doi", text: "Các màn Vận chuyển và màn tài xế (Cuốc của tôi, Cho xe chạy, Báo bận) dựng lại theo khuôn chung: khối, nút, bảng thẳng hàng như Đơn hàng." },
      { kind: "doi", text: "Điều phối xe: dòng thời gian rộng hơn, đủ giờ cả ngày; ô «Cần xử lý» xuống hàng dưới; số tóm tắt trong ngày to, dễ đọc." },
      { kind: "doi", text: "Mỗi màn chỉ còn một nút nền đặc cho việc chính; «Huỷ chuyến» viền đỏ, nền đỏ chỉ trong hộp xác nhận." },
      { kind: "doi", text: "Báo bận: chọn lý do bằng ba ô liền nhau; ở điện thoại vẫn giữ thanh tab của tài xế." },
    ],
  },
  {
    // Khung gốc đợt A: Tạo / Sửa đơn, Đơn chờ xác nhận (ADR-0222, ADR-0234; chủ duyệt ảnh 24/11 «Duyệt»). Nhánh claude/jolly-tereshkova-ffd30e. Không migration.
    // Số 3.44 = số trống kế tiếp sau 3.43 trên main lúc báo sẵn sàng 24/11; bước A.0 đặt lại số và ngày nếu việc khác (vd đợt B) nhập trước.
    version: "3.44",
    date: "2026-11-24",
    items: [
      { kind: "doi", text: "Tạo đơn, Sửa đơn: mọi phần cùng một kiểu khối, tên khối ở đầu khối. Ở máy tính nút «Lưu» nằm ở thanh cuối trang, bên phải, luôn thấy khi cuộn." },
      { kind: "doi", text: "Tạo đơn bớt chữ đậm: trong danh mục chỉ tên dịch vụ đậm; nút phụ nền trắng; ô chọn và ô tròn cùng dáng với ô nhập." },
      { kind: "doi", text: "Đơn chờ xác nhận: một danh sách, mỗi đơn một dòng; nút «Kiểm vé» nền trắng, «Quá hạn» là huy hiệu có hình. Không còn đơn nào thì có câu báo rõ." },
      { kind: "doi", text: "Mở trang không được dùng (Tạo đơn bằng tài khoản không lập đơn, Sửa đơn đã xác nhận) thì hiện câu báo và nút quay về, không còn biểu mẫu trống bị khoá." },
    ],
  },
  {
    // Đợt gốc ngôn ngữ thị giác (ADR-0234, chủ duyệt 24/11 «duyệt, thi công»). Nhánh claude/dot-goc-thi-giac-e74c62. Không migration.
    // Số 3.43 = số trống kế tiếp sau 3.42 trên main lúc báo sẵn sàng 24/11; bước A.0 đặt lại số và ngày nếu việc khác nhập trước.
    version: "3.43",
    date: "2026-11-24",
    items: [
      { kind: "doi", text: "Giao diện phẳng và gọn hơn: thẻ, khối thôi đổ bóng, chỉ còn một đường viền mảnh; nút phụ nền trắng thay nền xanh nhạt." },
      { kind: "doi", text: "Mọi số tiền viết cùng một màu chữ, số thẳng cột; tiền đã đủ thì chữ nhạt hơn. Số tiền thôi tô đỏ." },
      { kind: "doi", text: "Dải nhắc đầu trang («Tin quan trọng», bật bảo mật hai lớp) nền trắng, vạch màu bên trái nói mức độ; ở máy tính gọn một dòng." },
      { kind: "doi", text: "Tiêu đề dùng cùng phông với chữ nội dung; cỡ chữ gom lại còn sáu cỡ. Huy hiệu trạng thái có thêm chấm tròn." },
      { kind: "doi", text: "Ở máy tính có chuột, bảng Đơn hàng hiện nhiều dòng hơn trên một màn. Điện thoại giữ nguyên độ thoáng và cỡ chỗ bấm." },
    ],
  },
  {
    // Nhà cung cấp (kế hoạch 16 việc 21/11, Việc 15; chủ chọn tên 23/11; đặc tả docs/superpowers/specs/2026-11-23-viec-15-nha-cung-cap.md). Nhánh claude/viec-15-nha-cung-cap-8c79d1.
    // Không migration. Số 3.42 = số trống kế tiếp sau 3.41 (việc 9d, đã nhập) trên main lúc báo sẵn sàng 24/11; bước A.0 đặt lại số và ngày nếu việc khác nhập trước.
    version: "3.42",
    date: "2026-11-24",
    items: [
      { kind: "doi", text: "Màn «Người bán dịch vụ» đổi tên thành «Nhà cung cấp»; mọi chữ «người bán» theo nghĩa bên cung cấp dịch vụ cũng đổi theo." },
      { kind: "doi", text: "Nhà cung cấp: dòng «Mọi dịch vụ» không còn nút ngừng, vì ngừng nó thì đơn mới bị giữ lại. Muốn đổi cho một nhóm hay dịch vụ, thêm điều khoản riêng." },
      { kind: "sua", text: "Biên nhận: dịch vụ do chính công ty cung cấp luôn ở phần của công ty, kể cả khi đổi hồ sơ công ty chủ; không còn ghi «thanh toán tại quầy» công ty cũ." },
    ],
  },
  {
    // Quét vé không tự tải lại trang khi máy chủ phát lại «lần trước đã ghi» (kế hoạch 16 việc 21/11, Việc 9 phần d; chủ 23/11 «Đồng ý khuyến nghị việc 9»;
    // ADR-0175 dòng lịch sử 2026-11-23). Không migration, không đổi máy chủ. Số 3.41 = số trống kế tiếp sau 3.40 trên main lúc báo sẵn sàng; bước A.0 đặt lại nếu việc khác nhập trước.
    version: "3.41",
    date: "2026-11-23",
    items: [
      { kind: "sua", text: "Quét vé: mạng chập chờn làm mất kết quả lần quét trước thì màn báo «Lần quét trước đã được ghi», cho quét tiếp ngay. Trang không tự tải lại, camera vẫn chạy." },
    ],
  },
  {
    // Giá mùa vụ (kế hoạch 16 việc 21/11, Việc 10; ADR-0229 chủ duyệt 22/11). Nhánh claude/modest-goldstine-a52295. CÓ migration 0188, 0189.
    // Số 3.40 = số trống kế tiếp sau 3.39 (việc 1) trên main lúc gộp lần ba 23/11; bước A.0 đặt lại số và ngày nếu việc khác nhập trước. Xây trên HC-5.19: khoá xay_tren_cho_phep_adr_0229.
    version: "3.40",
    date: "2026-11-23",
    items: [
      { kind: "moi", text: "Dịch vụ & giá: nút «Giá mùa vụ» cho một dịch vụ hoặc cả nhóm — tăng theo phần trăm hoặc số tiền trong một khoảng ngày đi. Giá chỉ áp sau khi người khác duyệt." },
      { kind: "moi", text: "Lập đơn: dịch vụ có ngày đi trong mùa tự lấy giá mùa vụ. Văn phòng thấy thêm dòng nhỏ ghi mức tăng." },
      { kind: "doi", text: "Đơn đã xác nhận giữ nguyên giá; muốn dời sang ngày thuộc mùa giá khác thì huỷ và lập đơn mới. Đơn nháp đổi ngày đi thì giá được tính lại theo ngày mới." },
      { kind: "doi", text: "Hoa hồng theo phần trăm của đại lý không tính trên phần tăng giá mùa vụ." },
    ],
  },
  {
    // Bản dùng thử demo.tourdao.vn (kế hoạch 16 việc 21/11, Việc 1; ADR-0223). Nhánh claude/beautiful-engelbart-74cf25. Không migration. Bản chính thức không đổi hành vi.
    // Số 3.39 = số trống kế tiếp sau 3.38 (bản sửa Việc 11) trên main lúc gộp 23/11, lượt nhập của việc 1: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.39",
    date: "2026-11-23",
    items: [
      { kind: "moi", text: "Có bản dùng thử riêng ở demo.tourdao.vn để người mới tự bấm thử Nền tảng với vai trò mình chọn. Dữ liệu mẫu tự xoá mỗi 2 giờ, không chạm dữ liệu thật." },
    ],
  },
  {
    // Việc 11, phần nối tiếp sau khi 3.37 đã triển khai (23/11): hai bản sửa 7556c95b7, d927c3594. Không migration.
    // Số 3.38 = số trống kế tiếp sau 3.37 (bản chạy thật lúc kiểm): bước A.0 đặt lại số và ngày nếu việc khác nhập trước.
    version: "3.38",
    date: "2026-11-23",
    items: [
      { kind: "sua", text: "Dịch vụ & giá trên máy tính: ô «Vé do ai phát» hiện đủ hai nút «Vé hãng ngoài» và «Vé Tour Đảo»; các ô vé xếp gọn từng cặp." },
      { kind: "sua", text: "Chọn «Vé hãng ngoài» cho một dịch vụ nay luôn được giữ riêng, không đổi theo khi nhóm của dịch vụ được đặt «Vé Tour Đảo»." },
    ],
  },
  {
    // Việc 11 kế hoạch 16 việc 21/11 (ADR-0230 chủ duyệt 22/11, migration 0186–0187). Nhánh claude/jolly-taussig-db3da9.
    // Số 3.37 = số trống kế tiếp sau 3.36 (Việc 13) trên main lúc gộp 23/11: bước A.0 đặt lại số và ngày nếu việc khác nhập trước.
    version: "3.37",
    date: "2026-11-23",
    items: [
      { kind: "moi", text: "Trả sau theo dịch vụ: Quản trị hệ thống đặt dấu cho nhóm hoặc dịch vụ ở màn Dịch vụ & giá, kèm số giờ trả và giờ ân hạn." },
      { kind: "moi", text: "Đơn đối tác mà mọi dịch vụ có vé đều là vé Tour Đảo có dấu thì được trả sau không cần hạn mức: vé hiện ngay khi đơn xác nhận." },
      { kind: "moi", text: "Hình thức mới «Trả lúc check-in»: khách trả tiền mặt khi check-in. Đơn này không nhận chuyển khoản, không có mã QR." },
      { kind: "moi", text: "«Việc của tôi» của hướng dẫn viên nhắc số cần thu ở đơn «Trả lúc check-in»." },
      { kind: "moi", text: "«Vé do ai phát» nay đặt được cho cả nhóm dịch vụ; dịch vụ đã đặt riêng giữ giá trị riêng." },
      { kind: "doi", text: "Màn nợ trả sau tách hai số: nợ theo hạn mức và nợ Trả sau theo dịch vụ. Số «còn được dùng» chỉ trừ nợ theo hạn mức." },
    ],
  },
  {
    // Ảnh bàn giao (kế hoạch 16 việc 21/11, Việc 13; ADR-0232). Nhánh claude/upbeat-payne-c7e621. CÓ migration 0192 và kho R2 mới tourdao-sales-anh-ban-giao (chủ tạo trước).
    // Số 3.36 = số trống kế tiếp sau 3.35 (Việc 12) trên main lúc gộp 23/11: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước. Chỉ bật khi Toàn quyền đăng chính sách riêng tư có «Số năm giữ ảnh bàn giao».
    version: "3.36",
    date: "2026-11-23",
    items: [
      { kind: "moi", text: "Ảnh bàn giao: ở trang đơn đã xác nhận, văn phòng và hướng dẫn viên phụ trách chụp ảnh lúc giao vé, giao khách rồi bấm «Gửi ảnh»." },
      { kind: "moi", text: "Tài xế công ty gửi ảnh bàn giao ngay trên điểm đón trong màn chuyến." },
      { kind: "moi", text: "Văn phòng, Kế toán, Quản trị xem được ảnh; đối tác và khách không thấy. Ảnh gửi nhầm chỉ Quản trị hệ thống ẩn được, có ghi lý do." },
      { kind: "moi", text: "Chính sách riêng tư có thêm ô «Số năm giữ ảnh bàn giao»; còn trống thì chưa ai gửi được ảnh." },
    ],
  },
  {
    // Hotline trên vé Tour Đảo theo dịch vụ (kế hoạch 16 việc 21/11, Việc 12; ADR-0231 chủ duyệt 22/11). Nhánh claude/jovial-tharp-11a62e. CÓ migration 0185.
    // Số 3.35 = số trống kế tiếp sau 3.34 (Việc 8) trên main lúc gộp 23/11: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước. Xây trên HC-5.19: khoá xay_tren_cho_phep_adr_0231.
    version: "3.35",
    date: "2026-11-23",
    items: [
      { kind: "moi", text: "Vé Tour Đảo in số riêng của dịch vụ: đặt ở ô «Hotline trên vé» màn Dịch vụ & giá; chưa đặt thì in hotline công ty. Lúc tạo vé sửa được cho riêng lô.", bai: { id: "viec/kho-ve", ten: "Kho vé điện tử" } },
    ],
  },
  {
    // Việc 8 kế hoạch 16 việc 21/11 (ADR-0228 chủ duyệt 22/11, migration 0183). Nhánh claude/eloquent-snyder-7de04b.
    // Số 3.34 = số trống kế tiếp sau 3.33 (Việc 14) trên main lúc gộp 23/11: bước A.0 đặt lại số và ngày nếu việc khác nhập trước.
    version: "3.34",
    date: "2026-11-23",
    items: [
      { kind: "doi", text: "Công tắc «Ẩn thông tin khách» tách làm hai: «Đối tác không nhập tên, SĐT khách» và «Đối tác không nhập danh sách hành khách». Cả hai giữ vị trí cũ." },
      { kind: "moi", text: "Công tắc mới «Đơn đối tác không cần đủ tên khách» (mặc định bật): đơn đối tác cho xe chạy được dù chưa đủ tên khách. Tắt thì phải đủ tên." },
      { kind: "moi", text: "Công tắc mới «Đơn đối tác không cần giờ đón»: bật thì đơn có đón chưa có giờ không phải chờ văn phòng xét chỉ vì thiếu giờ. Mặc định tắt." },
      { kind: "sua", text: "Trang đơn: dải tóm tắt đầu trang không còn lặp tên khách và nơi đón đã có ngay bên dưới; dòng «Tên» không hiện khi trùng tên bên đặt." },
    ],
  },
  {
    // Ô tệp phiếu đăng ký theo vai, «Tệp khác», 12 tệp mỗi phiếu (ADR-0233, kế hoạch 16 việc Việc 14). Nhánh claude/objective-euclid-6c8a85. CÓ migration 0191.
    // SỐ TẠM 3.33 (3.32 Việc 7, 3.31 Việc 6, 3.30 Việc 5 đã ở main 23/11): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.33",
    date: "2026-11-23",
    items: [
      { kind: "doi", text: "Đăng ký làm đối tác: các ô gửi ảnh giấy tờ hiện theo vai người đăng ký chọn. Mỗi phiếu nay gửi được tối đa 12 tệp (trước là 8)." },
      { kind: "moi", text: "Đăng ký làm đối tác: thêm ô «Tệp khác» để gửi kèm giấy tờ ngoài danh sách." },
      { kind: "moi", text: "Ô «Tệp khác» chỉ hiện khi Quản trị hệ thống đăng chính sách riêng tư mới có tích «Bản này nêu việc thu tệp khác»." },
      { kind: "doi", text: "Đăng ký làm đối tác: chọn tệp Word thì Nền tảng báo ngay dưới ô «Tệp Word: hãy lưu thành PDF rồi gửi.»" },
    ],
  },
  {
    // Công tắc chặn đơn chưa có giờ đón khi sát ngày đón + nhóm «Cài đặt lập đơn» (kế hoạch 16 việc 21/11, Việc 7; ADR-0227 chủ duyệt 22/11). Nhánh claude/keen-austin-0abaf2. Migration 0182.
    // Số 3.32 = số trống kế tiếp sau 3.31 (Việc 6) trên main lúc gộp 23/11: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước. Xây trên HC-5.19: khoá xay_tren_cho_phep_adr_0227.
    version: "3.32",
    date: "2026-11-23",
    items: [
      { kind: "moi", text: "Trang Tôi của Quản trị hệ thống: các công tắc lập đơn gom vào một nhóm «Cài đặt lập đơn»." },
      { kind: "moi", text: "Công tắc mới «Chặn đơn chưa có giờ đón khi sát ngày đón» (đang bật). Tắt thì đơn đón hôm nay chưa có giờ vẫn xác nhận được, nhưng chưa xếp xe tới khi có giờ." },
    ],
  },
  {
    // Kế toán thấy nợ đối tác (kế hoạch 16 việc 21/11, Việc 6; ADR-0226). Nhánh claude/frosty-heyrovsky-f7ea0a. Không migration.
    // Số 3.31 = số trống kế tiếp sau 3.30 (Việc 5) trên main lúc gộp 23/11; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.31",
    date: "2026-11-23",
    items: [
      { kind: "doi", text: "Đơn hàng và Trang chủ của Kế toán: đơn đối tác hiện số đối tác nợ Tour Đảo và số Tour Đảo đã thu hộ tiền mặt, không còn hiện giá đối tác bán cho khách." },
      { kind: "doi", text: "Đơn khách lẻ và trang chi tiết từng đơn của Kế toán giữ như cũ." },
    ],
  },
  {
    // Bỏ thu hộ chuyển khoản ở đơn đối tác (kế hoạch 16 việc 21/11, Việc 5; ADR-0225). Nhánh claude/suspicious-almeida-d32ea2. CÓ migration 0184.
    // SỐ TẠM 3.30 (3.29 = Việc 2, 3.28 = Việc 3 đã ở main 22/11): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước. CÓ migration 0184.
    version: "3.30",
    date: "2026-11-23",
    items: [
      { kind: "doi", text: "Màn Tạo đơn của đối tác không còn ô «Khách đặt cọc cho đối tác» và không còn chữ gợi ý «nội dung chuyển khoản»." },
      { kind: "doi", text: "Đơn của đối tác xác nhận từ bản này (kể cả văn phòng lập «Qua đối tác»): Tour Đảo chỉ thu hộ tiền mặt, trang đơn không còn mã QR." },
      { kind: "doi", text: "Ở các đơn đó, hướng dẫn viên và nhân viên chỉ ghi được khoản thu tiền mặt. Đơn xác nhận trước bản này giữ như cũ." },
    ],
  },
  {
    // Đối tác Trả sau chỉ thấy «Trả sau» (kế hoạch 16 việc 21/11, Việc 2; ADR-0224). Nhánh claude/great-montalcini-69b67b. Không migration.
    // SỐ TẠM 3.29 (3.28 là Việc 3, 3.27 là sửa giu-cho-dai): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.29",
    date: "2026-11-22",
    items: [
      { kind: "doi", text: "Đối tác được trả sau: màn Tạo đơn chỉ còn «Trả sau»." },
      { kind: "doi", text: "Khi Trả sau tạm khoá (có đơn quá hạn) hoặc đơn vượt mức được trả sau, «Thanh toán ngay» hiện lại kèm câu lý do." },
    ],
  },
  {
    // Tìm đối tác theo số điện thoại ở màn Tạo đơn (kế hoạch 16 việc 21/11, Việc 3). Nhánh claude/nostalgic-jepsen-bb3f99. Không migration.
    // SỐ TẠM 3.28 (3.27 = bản sửa «giữ chỗ dải» ee0bc120d đã ở main 22/11 06:17; bản chạy thật 3.26): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.28",
    date: "2026-11-22",
    items: [
      { kind: "sua", text: "Tạo đơn: ô «Tìm đối tác» nhận cả số điện thoại. Gõ đủ số liên hệ của đối tác là ra đúng người, gõ tên vẫn tìm như cũ." },
      { kind: "sua", text: "Tạo đơn: bấm «Điền thông tin đối tác» mà đối tác chưa có số điện thoại thì Nền tảng nói rõ ai thêm được số và mở sẵn hồ sơ ở Danh bạ." },
    ],
  },
  {
    // Tệp đầu trang web/giu-cho-dai.ts không ném khi lệnh đọc / ghi sessionStorage bị chặn (kịch bản chip-nhom-smoke bước 12). Nhánh claude/recursing-mahavira-be4522.
    // Không migration. SỐ TẠM 3.27 (3.26 là Việc 4 Kho vé, đã nhập main): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.27",
    date: "2026-11-22",
    items: [
      { kind: "sua", text: "Trình duyệt đang chặn lưu dữ liệu (chế độ riêng tư trên máy cũ): Nền tảng không còn báo lỗi ngầm khi mở trang, vẫn chạy như thường." },
    ],
  },
  {
    // Bộ lọc dùng chung của Kho vé (kế hoạch 16 việc 21/11, Việc 4). Nhánh claude/nostalgic-newton-418d14. Không migration.
    // SỐ TẠM 3.26 (3.25 là Việc 16, đã nhập main 21/11; bản chạy thật 3.24): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.26",
    date: "2026-11-21",
    items: [
      { kind: "moi", text: "Kho vé: thanh «Lọc theo dịch vụ» đầu trang. Chọn nhóm hoặc gõ tên (không dấu cũng được) là cả ba danh sách vé cùng thu hẹp, kể cả lô ở trang sau.", bai: { id: "viec/kho-ve", ten: "Kho vé điện tử" } },
      { kind: "doi", text: "Tạo vé Tour Đảo: chọn dịch vụ bằng ô tìm và hàng nhóm giống bước nhập lô vé, thay cho danh sách thả xuống." },
    ],
  },
  {
    // Biểu tượng cho menu Thiết lập (kế hoạch 16 việc 21/11, Việc 16). Nhánh claude/relaxed-noether-c3cb22. Không migration.
    // SỐ TẠM 3.25 (3.24 là Việc 9, có thể chưa lên bản chạy thật): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.25",
    date: "2026-11-21",
    items: [
      { kind: "moi", text: "Thiết lập: mỗi mục có một biểu tượng riêng bên trái tên, ở cả thanh bên máy tính lẫn trang Thiết lập trên điện thoại, để tìm nhanh hơn." },
      { kind: "moi", text: "Các thẻ trong màn Hoa hồng đối tác, Luật bán và Đặc điểm dịch vụ cũng có biểu tượng." },
    ],
  },
  {
    // Sửa lỗi treo ở màn Quét vé (kế hoạch 16 việc 21/11, Việc 9). Nhánh claude/beautiful-burnell-3c3798. Không migration.
    // SỐ TẠM 3.24 (bản chạy thật đang 3.23): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.24",
    date: "2026-11-21",
    items: [
      { kind: "sua", text: "Quét vé: bấm «Quét tiếp» mà vé vừa quét còn trước camera thì màn không đứng im nữa. Nền tảng nhắc, 3 giây sau tự kiểm lại; vé đã dùng báo đỏ «Đã dùng».", bai: { id: "viec/quet-ve", ten: "Quét vé Tour Đảo" } },
      { kind: "sua", text: "Quét vé khi mạng yếu: Nền tảng tự gửi lại vài lần, rồi trong khoảng 15 giây báo «Không gửi được» kèm nút «Thử lại», không còn chờ mãi." },
      { kind: "sua", text: "Quét vé trên iPhone: bấm «Chụp ảnh mã vé» thì camera trong trang tắt trước; ảnh chụp được thu nhỏ trước khi đọc nên không đứng hình; camera bị dừng thì có báo." },
    ],
  },
  {
    // Chữ nhẹ hơn, phương án 1 «Nhẹ vừa» (đặc tả docs/superpowers/specs/2026-11-21-chu-nhe-hon.md). Nhánh claude/sweet-grothendieck-122c41. Không migration.
    // SỐ TẠM 3.23 (bản chạy thật đang 3.22): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.23",
    date: "2026-11-21",
    items: [
      { kind: "doi", text: "Chữ mặc định nhẹ hơn: nút, tên khách và tiêu đề cột bớt đậm một bậc, tiêu đề giữ nguyên nên dễ phân biệt hơn." },
      { kind: "doi", text: "Giao diện công ty: ô «Độ đậm tiêu đề» chỉ đổi tiêu đề, ô «Độ đậm chữ nhấn» đổi nút, tên và số tiền; hai ô chỉnh riêng được." },
      { kind: "doi", text: "Số lớn ở Trang chủ nay đậm một mức cố định, không còn đổi theo ô «Độ đậm tiêu đề»." },
    ],
  },
  {
    // Khung gốc giao diện (ADR-0222, chủ duyệt 21/11): bốn màn mẫu dựng theo khung. Nhánh claude/jovial-leakey-a25fd6. Không migration.
    // SỐ TẠM 3.22 (3.21 là số tạm của ADR-0221): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.22",
    date: "2026-11-21",
    items: [
      { kind: "doi", text: "Đơn hàng, Chi tiết đơn, Sửa xe và Địa điểm được xếp lại theo một khung chung: cùng khoảng cách, cùng kiểu khối, nút chính ở chỗ cố định." },
      { kind: "doi", text: "Chi tiết đơn trên điện thoại: nút «Xem ảnh gửi khách» nằm ở đáy màn hình, «Huỷ đơn» ở cuối trang." },
      { kind: "doi", text: "Địa điểm: bấm «Thêm địa điểm» hoặc «Sửa» thì biểu mẫu mở ra trong một bảng, không còn nằm sẵn trên trang." },
      { kind: "sua", text: "Màn cửa sổ cỡ vừa có thanh bên: các bảng và khối tự đổi theo chỗ trống thật, không còn chữ bị bóp." },
    ],
  },
  {
    // ADR-0221 (chủ duyệt 21/11): «Đối tác không nhập nơi đón». ADR-0221, nhánh claude/exciting-tu-2efdb7, migration 0181.
    // SỐ TẠM 3.21 (bản 3.20 đã lên production 21/11): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.21",
    date: "2026-11-21",
    items: [
      { kind: "moi", text: "Quản trị hệ thống có công tắc «Đối tác không nhập nơi đón» ở trang Tôi. Khi bật, đối tác chọn Đón là xong, không phải điền nơi đón. Mặc định tắt." },
      { kind: "moi", text: "Khi công tắc bật, văn phòng điền nơi đón ngay trong bảng Xác nhận đơn lúc bấm «Còn vé, xác nhận đơn». Chưa có nơi đón thì đơn chưa xác nhận được." },
      { kind: "doi", text: "Chi tiết đơn ghi «Chưa có nơi đón» ở lượt đối tác gửi mà văn phòng chưa điền nơi đón." },
    ],
  },
  {
    // Sửa hai lỗi bố cục làm hỏng việc (đợt đánh giá giao diện 20/11, đợt phân tích bố cục 21/11): cột tên khách ở Đơn hàng, nút lưu ở Chính sách điều phối trên điện thoại.
    // Nhánh claude/jolly-jemison-3b33e1. Không migration. SỐ TẠM 3.20: nhánh claude/exciting-tu-2efdb7 (ADR-0221) cũng đặt số tạm 3.20 — bước A.0 đặt lại số và ngày
    // cho nhánh nhập sau.
    version: "3.20",
    date: "2026-11-21",
    items: [
      { kind: "sua", text: "Đơn hàng trên máy tính: cửa sổ cỡ vừa không còn làm tên khách gãy mỗi dòng một chữ. Chỗ hẹp thì danh sách hiện dạng thẻ, đủ rộng mới thành bảng." },
      { kind: "sua", text: "Chính sách điều phối trên điện thoại: Quản trị đã có nút «Lưu hạn chốt» để lưu hai con số hạn chốt." },
      { kind: "sua", text: "Chính sách điều phối trên điện thoại: thẻ Hạn mức Từ chối của hướng dẫn viên đã có nút «Lưu cài đặt»." },
      { kind: "doi", text: "Chính sách điều phối trên điện thoại: thanh «Lưu thành bản mới» chỉ bám đáy màn hình khi đang ở phần chính sách, không còn che thẻ Hạn mức." },
      { kind: "sua", text: "Hai nút lưu trên: bấm xong, màn hình tự đưa câu báo đã lưu vào tầm nhìn, không phải kéo lên đầu trang để xem." },
      // Lỗi có sẵn tìm thấy khi đo, sửa thêm theo khuyến nghị của phiên điều phối (lần lưu riêng, bỏ ra được): cờ «đang gửi» không được hạ sau khi lưu xong.
      { kind: "sua", text: "Chính sách điều phối: Quản trị hệ thống lưu bản mới xong, sửa tiếp rồi bấm lưu lần nữa trên cùng trang thì lần sau được lưu thật. Trước đây lần sau bị bỏ qua." },
    ],
  },
  {
    // ADR-0220 (chủ duyệt 20/11): ngừng bán một dịch vụ hoặc cả nhóm theo khoảng ngày khởi hành. Nhánh claude/pause-service-sales-23eea5. Có migration 0180.
    // SỐ TẠM 3.19: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.19",
    date: "2026-11-20",
    items: [
      { kind: "moi", text: "Dịch vụ & giá có nút «Ngừng bán theo ngày» cho từng dịch vụ và từng nhóm: đơn có ngày khởi hành trong khoảng đã chọn không lập được. Ngày khác vẫn bán." },
      { kind: "moi", text: "Sau khi đặt, máy báo đang có bao nhiêu đơn đã xác nhận nằm trong khoảng ngày để văn phòng gọi khách. Đơn đã xác nhận không bị huỷ." },
      { kind: "doi", text: "Trong khoảng ngày đã ngừng bán, mọi tài khoản đều bị chặn, kể cả Quản trị. Muốn bán lại thì bấm «Kết thúc» ở khoảng đó." },
      // Đặc tả 2026-11-20 «tối ưu giao diện Tạo đơn và mẫu Xác nhận đơn» (chủ duyệt ảnh đề xuất 20/11), cùng nhánh.
      { kind: "doi", text: "Tạo đơn: chọn dịch vụ xong thì danh sách tự thu lại. Muốn thêm dịch vụ khác, bấm hoặc gõ vào ô tìm." },
      { kind: "doi", text: "Tạo đơn: khối Hành khách nằm ngay sau Dịch vụ, có nút «Điền tên khách đi tour» để khỏi gõ lại tên. «Ghi chú thanh toán» mở bằng một nút." },
      { kind: "doi", text: "Tạo đơn và ảnh xác nhận đơn chỉ còn một số tiền tô đậm. Dòng bằng 0 và dòng lặp lại tổng không còn in." },
      // Đặc tả 2026-11-20 «sửa giao diện theo bốn ý của chủ» (chủ duyệt ảnh đề xuất 20/11). Nhánh claude/exciting-tu-2efdb7. Không migration.
      { kind: "doi", text: "Đổi tên hai nút, việc không đổi: «Ghi khoản thu» thành «Nhập khoản thu»; «Xem công nợ với Tour Đảo» thành «Thanh toán đơn này cho công ty Tour Đảo»." },
      { kind: "doi", text: "Đối tác xem đơn: nút «Nhập khoản thu» nằm ngay dưới dòng Còn lại; nút «Thanh toán đơn này cho công ty Tour Đảo» nằm cuối khối Hoa hồng của bạn." },
      { kind: "doi", text: "Đối tác tạo đơn: chọn Đón thì chỉ cần điền Nơi đón. Không còn khối Người phụ trách: đơn tự chờ Bán hàng nhận." },
      { kind: "doi", text: "Đối tác tạo đơn: Hình thức thanh toán nằm ngay trên nút Gửi đơn. Câu giải thích về giảm giá và đặt cọc mở bằng một nút." },
      { kind: "moi", text: "Kho vé điện tử: khối Số vé còn có ô tìm theo tên sản phẩm và các nút lọc Hết vé, Còn 1 đến 5, Còn trên 5." },
      { kind: "sua", text: "Trang đơn trên màn hình cỡ vừa: số tiền và số điện thoại không còn bị ngắt giữa chừng." },
    ],
  },
  {
    // ADR-0219 (chủ duyệt 18/11): Quản lý bán hàng xác minh, Quản trị / Nhân sự / Toàn quyền duyệt phiếu đăng ký; hàng chờ sang trang riêng; nút Duyệt khoá khi người mở là người xác minh.
    // Nhánh claude/partner-signup-approval-flow-e665d1. SỐ TẠM 3.18: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.18",
    date: "2026-11-18",
    items: [
      { kind: "doi", text: "Phiếu đăng ký đối tác nay có trang riêng «Phiếu đăng ký đối tác». Trang Quản lý tài khoản còn một đường dẫn sang trang này." },
      { kind: "doi", text: "Quản lý bán hàng xác minh phiếu đăng ký. Quản trị hoặc Nhân sự duyệt mở tài khoản. Quản trị không còn xác minh phiếu đăng ký." },
      { kind: "sua", text: "Người đã xác minh phiếu thì thấy nút «Duyệt mở tài khoản» khoá sẵn, kèm câu giải thích. Phiếu ở bước của người khác thì máy nói phiếu đang chờ ai." },
    ],
  },
  {
    // Số sê-ri vé, gõ số sê-ri ở Quét vé, huỷ vé lẻ, huỷ lô đã cấp (ADR-0217; migration 0177; nhánh claude/ticket-series-management-0cca10).
    // SỐ TẠM 3.17: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.17",
    date: "2026-11-17",
    items: [
      { kind: "moi", text: "Mỗi vé điện tử có một số sê-ri riêng dạng VE_ và tám chữ cái. Vé Tour Đảo tạo từ nay in đủ số này dưới mã QR.", bai: { id: "viec/kho-ve", ten: "Kho vé điện tử" } },
      { kind: "moi", text: "Màn Quét vé có ô «Tra số sê-ri» cho vé không quét được. Gõ tay thì máy luôn hỏi xác nhận lại trước khi ghi vé đã dùng.", bai: { id: "viec/quet-ve", ten: "Quét vé Tour Đảo" } },
      { kind: "moi", text: "Màn Vé điện tử: người phụ trách lô bấm «Xem vé» để thấy từng vé theo số sê-ri và tình trạng, hoặc tìm một vé theo số sê-ri." },
      { kind: "moi", text: "Huỷ được từng vé lẻ, có ghi lý do. Vé đang giữ cho đơn bị huỷ thì máy tự cấp vé khác cho đơn; vé đã gửi khách thì văn phòng phải gửi lại vé thay." },
      { kind: "doi", text: "«Huỷ lô» nay dùng được cả với lô đã cấp cho đơn: máy báo trước số vé huỷ, số vé giữ nguyên vì đã dùng, số đơn được cấp vé thay." },
      { kind: "doi", text: "Huỷ vé hoặc lô vé hãng ngoài đã cấp cho đơn: chỉ Quản lý bán hàng, Quản trị và Quản trị hệ thống làm được. Bán hàng vẫn huỷ được lô nhập dở chưa cấp cho đơn." },
      { kind: "moi", text: "Vé hãng ngoài chưa từng giữ cho đơn mà huỷ nhầm thì nhập lại đúng ảnh là được. Dòng vé đã huỷ ghi giờ huỷ, người huỷ, lý do." },
      { kind: "moi", text: "Huỷ vé đã gửi khách phải gõ lại bốn chữ cuối số sê-ri; huỷ lô có vé đã gửi khách phải gõ đúng số vé đó, để khỏi bấm nhầm." },
      { kind: "doi", text: "Danh sách lô và danh sách vé của lô chia trang, mỗi trang 50 dòng, có nút «Trang trước» và «Trang sau»." },
    ],
  },
  {
    // Sau nghiệm thu đợt 2 đăng ký (không migration): sửa dòng báo ở trang đăng ký. SỐ TẠM 3.16: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.16",
    date: "2026-11-17",
    items: [
      { kind: "sua", text: "Trang đăng ký: dòng nhắc «Hãy chọn vai… hoặc nhập mã vào tổ chức» tự tắt ngay khi bạn gõ mã vào tổ chức." },
    ],
  },
  {
    // Đăng ký đối tác đợt 2 (ADR-0212, ADR-0213; migration 0174, 0175, 0176; nhánh claude/account-signup-approval-flow-ee612c): chủ chốt 17/11 «Gộp cả ba»
    // — lần A (phiếu có phần tổ chức), B1 (người quản lý tổ chức, tư cách theo đơn), B2 (lời mời, thành viên) lên CÙNG một lần phát hành, sau 3.13 và 3.14 trên main.
    // Phần tổ chức của phiếu ẨN cho tới khi chủ đăng chính sách riêng tư có ô «Thu thông tin tổ chức» (văn bản: PHAN-THEM-TO-CHUC.md, cần luật sư).
    // SỐ TẠM 3.15: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.15",
    date: "2026-11-17",
    items: [
      { kind: "moi", text: "Phiếu đăng ký có thêm phần khai tổ chức (giấy phép, mã số thuế). Phần này chỉ hiện khi Quản trị hệ thống đăng chính sách riêng tư có ô «Thu thông tin tổ chức»." },
      { kind: "moi", text: "Phiếu đăng ký có thêm ô «Giới tính», và các loại đối tác cho chọn lấy từ danh sách loại đối tác thật; loại Kế toán vừa thêm hiện ngay, không cần sửa mã." },
      { kind: "moi", text: "Màn xác minh chia hai nhóm mục, người và tổ chức; mã số thuế, giấy phép kinh doanh được đối chiếu với hồ sơ tổ chức trong Danh bạ để báo trùng." },
      { kind: "moi", text: "Khi Nhân sự duyệt phiếu có phần tổ chức, máy tạo hoặc gắn hồ sơ tổ chức và nối người đăng ký là «Người liên hệ của» tổ chức đó." },
      { kind: "doi", text: "Mọi hồ sơ tổ chức đã có nay hiện «Chưa xác minh» cho tới khi Quản trị xác minh từng mục; đây chỉ là nhãn thông tin, không khoá việc gì." },
      { kind: "moi", text: "Khi lập đơn, người quản lý của một tổ chức có ô «Tư cách»: lập cho chính mình hoặc thay mặt tổ chức. Đơn ghi tư cách lúc lập, không đổi về sau." },
      { kind: "moi", text: "Có màn «Tổ chức của tôi» cho người quản lý: xem tổ chức và đơn của tổ chức, gỡ thành viên, rời tổ chức hoặc xin chuyển quyền quản lý." },
      { kind: "moi", text: "Mỗi tổ chức có đúng một người quản lý. Khi giao cho người mới, người quản lý cũ nhận thư báo; thư chưa đi được thì văn phòng bấm gửi lại." },
      { kind: "moi", text: "Văn phòng giao, chuyển, gỡ người quản lý hoặc thành viên ngay trên hồ sơ tổ chức, và xử lý các yêu cầu chuyển quyền từ người quản lý." },
      { kind: "moi", text: "Có loại đối tác «Công ty lữ hành» và phiếu đăng ký «chỉ tổ chức»: được duyệt thì người đăng ký làm người quản lý, không có hồ sơ cá nhân riêng." },
      { kind: "doi", text: "Người quản lý thấy đơn của tổ chức (kể cả tiền, lịch sử) và gửi được đơn lên Tour Đảo; sửa, huỷ, gửi vé đơn người khác vẫn do người lập làm." },
      { kind: "moi", text: "Người quản lý mời thành viên vào tổ chức bằng số điện thoại: Nền tảng tạo một mã dùng một lần, hạn 7 ngày, người quản lý tự gửi mã cho người được mời." },
      { kind: "moi", text: "Phiếu đăng ký có ô «Mã vào tổ chức»: có mã thì được duyệt xong là thành viên của tổ chức. Người đã có tài khoản nhận lời mời ở trang Tôi." },
      { kind: "moi", text: "Người quản lý chọn chế độ thành viên: «Chỉ soạn» (tự xem mọi nháp của thành viên) hoặc «Soạn và gửi người quản lý xác nhận»." },
      { kind: "moi", text: "Thành viên lập đơn thay mặt tổ chức rồi gửi người quản lý; người quản lý gửi đơn lên Tour Đảo hoặc trả lại kèm lý do, thành viên thấy lý do." },
      { kind: "moi", text: "Màn tổ chức có mục «Nháp chờ»: các nháp của thành viên mà người quản lý được mở, bấm vào là tới trang đơn." },
    ],
  },
  {
    // Sửa chữ cũ ở màn Phí đưa đón sau ADR-0214 (không migration). SỐ TẠM 3.14: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.14",
    date: "2026-11-17",
    items: [
      { kind: "sua", text: "Màn Phí đưa đón: khung đặt ngày bắt đầu áp, hộp tắt phí và kết quả «Thử tra» nay nói đúng cách mới: phí do văn phòng chọn trên đơn, bảng mức chỉ để tham khảo." },
    ],
  },
  {
    // Phí đưa đón do văn phòng chọn (ADR-0214; migration 0173; nhánh claude/heuristic-turing-a00d98). Phí chỉ chạy sau khi Quản trị đặt «ngày bắt đầu áp»;
    // lúc mới cập nhật chưa đặt ngày nên đơn chạy như cũ. SỐ TẠM 3.13: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.13",
    date: "2026-11-16",
    items: [
      { kind: "moi", text: "Mỗi lượt đón trên đơn có ô «Phí đưa đón»: Miễn phí, 5.000 đến 100.000 đ hoặc Số khác. Văn phòng chọn; chưa chọn thì không xác nhận được đơn." },
      { kind: "moi", text: "Đơn của Đối tác có lượt đón sẽ vào «chờ xác nhận»; văn phòng chọn phí đưa đón ngay ở bảng Còn vé rồi xác nhận." },
      { kind: "doi", text: "Ô phí chỉ hiện sau khi Quản trị đặt ngày bắt đầu áp phí đưa đón; bảng phí theo khu vực không còn dùng để tính tiền cho đơn." },
    ],
  },
  {
    // Đợt 2 sau kiểm toán (đặc tả docs/superpowers/specs/2026-11-16-dot-2-lay-lai-duoc-du-lieu.md, chủ duyệt 16/11): soát tiền hằng ngày + thư báo việc tự động lỗi;
    // không migration. Sao lưu và diễn tập chạy trên máy Mac của chủ, không thuộc bản triển khai. SỐ TẠM 3.12: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.12",
    date: "2026-11-16",
    items: [
      { kind: "moi", text: "Mỗi sáng 7 giờ Nền tảng tự soát số liệu tiền và vé; có chỗ lệch, hoặc việc tự động nào bị lỗi, thì gửi một thư báo cho quản trị." },
    ],
  },
  {
    // Đăng ký đối tác đợt 1 (ADR-0206 … ADR-0210; migration 0170–0172; nhánh claude/account-signup-approval-flow-ee612c, vào main 16/11): production đã ở 3.10 (kiểm 16/11),
    // nên các dòng của đợt này tách khỏi mục 3.10 sang mục mới 3.11. Công tắc «Nhận đăng ký mới» gieo TẮT; lối «Đăng ký làm đối tác» ở màn Đăng nhập hiện ngay.
    // SỐ TẠM 3.11: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.11",
    date: "2026-11-16",
    items: [
      { kind: "moi", text: "Màn Đăng nhập có lối «Đăng ký làm đối tác». Người ngoài chỉ gửi được phiếu khi Quản trị hệ thống bật «Nhận đăng ký mới»; lúc mới cập nhật công tắc đang tắt." },
      { kind: "moi", text: "Quản lý tài khoản có hàng chờ phiếu đăng ký: Quản trị xác minh từng mục, Nhân sự bấm «Duyệt mở tài khoản»; hai bước do hai người khác nhau làm." },
      { kind: "moi", text: "Tài khoản mở từ phiếu ghi «Chưa kích hoạt» cho tới khi chính người đăng ký tự đặt mã PIN; trong công ty không ai đặt hộ được." },
      { kind: "moi", text: "Danh sách tài khoản hiện dấu «Đã xác minh», «Chưa xác minh» hoặc «Cần xác minh lại» theo hồ sơ của từng người." },
    ],
  },
  {
    // Sau Phí đưa đón Đợt C (chủ chốt bốn câu chờ 15/11, «ok theo khuyến nghị»): câu báo trần giảm giá nói đúng «tiền dịch vụ».
    // SỐ TẠM 3.10: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.10",
    date: "2026-11-15",
    items: [
      { kind: "sua", text: "Câu báo khi giảm giá quá mức nay ghi «Giảm giá không được vượt quá tiền dịch vụ.», vì tạm tính trên đơn đã gồm phí đưa đón mà giảm giá không trừ vào phí." },
    ],
  },
  {
    // Phí đưa đón, Đợt C (ADR-0147 Đ3, ADR-0203 ĐB2–ĐB3; 15/11): migration 0169; phí chỉ chạy khi Quản trị đặt «ngày bắt đầu áp» (Đợt D).
    // Sổ: docs/superpowers/plans/2026-11-15-phi-don-dot-c-thi-cong-nhat-ky.md. SỐ TẠM 3.9: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.9",
    date: "2026-11-15",
    items: [
      { kind: "moi", text: "Đơn có lượt đưa đón tự có dòng «Phí đưa đón» do máy tính theo bảng phí, kể từ ngày bắt đầu áp Quản trị đặt; đơn nháp ghi «dự kiến», mức 0 đồng in «Miễn phí»." },
      { kind: "doi", text: "Khu vực đón chưa có mức phí thì văn phòng chưa xác nhận được đơn; đơn Đối tác gửi sẽ chuyển sang chờ xác nhận cho tới khi Quản trị đặt mức." },
      { kind: "doi", text: "Phí đưa đón được cộng vào công nợ đại lý và biên nhận ở phần của Tour Đảo, không tính hoa hồng và không bị giảm giá của đơn trừ vào." },
    ],
  },
  {
    // Đợt 1 sau kiểm toán 14/11 (chủ: «Làm Đợt 1», «Chặn Đối tác, Thực tập», «Chỉ cảnh báo đỏ»): mã giao dịch cho khoản nộp đại lý (ADR-0204, migration 0166), dời ngày cân lại vé,
    // dòng Sheet hỏng giữ dịch vụ, nháp giá cũ chặn Đối tác / Thực tập (ADR-0205). Sổ: docs/superpowers/plans/2026-11-14-dot-1-sau-kiem-toan-thi-cong-nhat-ky.md.
    // SỐ TẠM 3.8: main có 3.7 (Phí đưa đón); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.8",
    date: "2026-11-15",
    items: [
      { kind: "doi", text: "Kế toán xác nhận khoản nộp của đại lý phải nhập mã giao dịch ngân hàng và số tiền thực chuyển; một lần chuyển khoản không còn bị ghi nhận hai lần." },
      { kind: "doi", text: "Dòng sổ của khoản nộp đã xác nhận không huỷ lẻ được nữa; muốn sửa thì dùng điều chỉnh có người thứ hai duyệt." },
      { kind: "sua", text: "Dời ngày đi của đơn đã có vé: vé không còn hợp ngày được thu lại, đơn nhận vé hợp ngày mới hoặc báo thiếu vé.", bai: { id: "viec/kho-ve", ten: "Kho vé điện tử" } },
      { kind: "sua", text: "Một ô gõ sai trên Sheet không còn làm dịch vụ biến khỏi form lập đơn: dịch vụ vẫn bán theo giá đã lưu, màn Danh mục hiện cảnh báo đỏ." },
      { kind: "doi", text: "Đối tác và Thực tập không xác nhận được đơn nháp lưu giá danh mục cũ sau khi bảng giá đổi; nhân viên được nhắc trước khi xác nhận." },
    ],
  },
  {
    // Phí đưa đón, Đợt A + B (ADR-0147 Đ1–Đ2, ADR-0203 ĐB1–ĐB2; 15/11): hai migration 0164, 0165; chưa cộng phí vào đơn nào.
    // SỐ TẠM 3.7 (sau 3.6 đã lên production): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.7",
    date: "2026-11-15",
    items: [
      { kind: "moi", text: "Quản trị có thêm «Khu vực đón» trong trang Địa điểm để gom các điểm đón theo vùng." },
      { kind: "moi", text: "Màn «Phí đưa đón» cho đặt mức theo khu vực, cấp độ đại lý, dịch vụ hoặc nhóm dịch vụ; có «Thử tra» và «Đặt ngày bắt đầu áp». Phí chưa được cộng vào đơn." },
    ],
  },
  {
    // Bước 2 lưới bố cục chung (kế hoạch 2026-11-14; chủ duyệt 15/11 «Duyệt, bám trái»): một lề trang mỗi khổ, ba mức bề rộng nội dung (hẹp 720, vừa 1120, rộng),
    // một nhịp 16 giữa các khối, thanh bên máy tính có chỗ từ lần vẽ đầu. Chỉ giao diện, không migration, không đổi máy chủ.
    // SỐ TẠM 3.6 (sau 3.5 của main): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.6",
    date: "2026-11-15",
    items: [
      { kind: "doi", text: "Bố cục các trang đều hơn: lề hai bên rộng hơn ở iPad và máy tính, biểu mẫu và trang thiết lập không còn giãn hết màn rộng, khoảng cách các khối bằng nhau." },
      { kind: "sua", text: "Ở máy tính, mở trang không còn bị thanh bên đẩy nội dung sang ngang." },
    ],
  },
  {
    // Chủ dự án 14/11 (sau khi lên 3.4): «ở giao diện điện thoại cần kéo, như thế là ngoài phạm vi». Thẻ gọn lại, ô đăng nhập thu sau nút «Quản trị đăng nhập» (tên chủ chọn 14/11). Chỉ giao diện.
    // SỐ TẠM 3.5: main có 3.4; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.5",
    date: "2026-11-14",
    items: [
      { kind: "sua", text: "Trang đăng nhập khi đang bảo trì vừa một màn hình điện thoại, không phải kéo; ô đăng nhập mở bằng nút «Quản trị đăng nhập»." },
    ],
  },
  {
    // Chủ dự án 14/11 («Có, làm như vậy»): người chưa đăng nhập thấy đúng thẻ bảo trì như bản xem trước; ô đăng nhập ngay dưới cho Toàn quyền. Chỉ giao diện, không migration.
    // SỐ TẠM 3.4: main có 3.3 (bước 1 khung chung); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.4",
    date: "2026-11-14",
    items: [
      { kind: "doi", text: "Khi đang bảo trì, trang đăng nhập hiện đúng thẻ bảo trì như bản xem trước của Quản trị hệ thống, có đồng hồ đếm ngược và nút liên hệ." },
    ],
  },
  {
    // Bước 1 khung chung giao diện (kế hoạch 2026-11-13, chủ duyệt «Làm cả hai», «Theo khuyến nghị», «Làm tiếp cả hai»): vùng bấm ảnh đại diện, dải đầu trang hai
    // dòng ở điện thoại, thanh nút Lưu khi màn thấp, bỏ hộp hỏi của trình duyệt, chống nhảy bố cục (tệp đầu trang giu-cho-dai). Không migration, không đổi máy chủ.
    // SỐ TẠM 3.3 (sau 3.2 của main): bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.3",
    date: "2026-11-14",
    items: [
      { kind: "doi", text: "Các câu hỏi «có chắc không» nay hiện ngay trong Nền tảng; nút đỏ mang đúng tên việc sắp làm, nút còn lại là «Giữ nguyên»." },
      { kind: "doi", text: "Trên điện thoại, dải thông báo ở đầu trang gọn còn tối đa hai dòng; bấm «Xem» để đọc đủ." },
      { kind: "sua", text: "Trang không còn giật khi dải thông báo hoặc dữ liệu hiện ra sau, nhất là Quản lý tài khoản, Danh bạ, Dịch vụ và giá, Vé điện tử." },
      { kind: "sua", text: "Điện thoại xoay ngang: nút Lưu nằm cuối biểu mẫu, không còn che ô đang gõ." },
      { kind: "sua", text: "Ô chữ cái tên bạn ở góc trên điện thoại dễ bấm hơn." },
    ],
  },
  {
    // Chủ dự án 14/11 (sau khi lên 3.1): «vẫn khác rất xa so với bản mockup ở Desktop, đồng thời, số điện thoại lại hiện 2 lần». Chỉ giao diện, không migration.
    // SỐ TẠM 3.2: main có 3.1; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.2",
    date: "2026-11-14",
    items: [
      { kind: "sua", text: "Trang Tôi ở máy tính: mục Chế độ bảo trì trải ngang, xem trước khung điện thoại nằm bên phải như bản mẫu, hiện đủ tiêu đề và đếm theo giờ thật." },
      { kind: "sua", text: "Số điện thoại hỗ trợ không còn hiện hai lần ở trang Tôi và trang đăng nhập." },
    ],
  },
  {
    // ADR-0202 bổ sung (chủ 13/11, «Có, nối luôn»): GET /api/auth/config luôn có supportPhone; dòng «Hỗ trợ kỹ thuật» ở trang đăng nhập dùng số đó. Không migration.
    // SỐ TẠM 3.1: main có 3.0; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.1",
    date: "2026-11-13",
    items: [
      { kind: "doi", text: "Dòng «Hỗ trợ kỹ thuật» ở trang đăng nhập nay hiện số hỗ trợ Quản trị hệ thống đã lưu ở «Nội dung màn bảo trì», không còn số cố định." },
    ],
  },
  {
    // Bản mẫu 2c của chủ dự án (13/11/2026; ADR-0202 accepted, chủ «Duyệt cả hai»): nội dung màn bảo trì do Toàn quyền tự sửa — migration 0162 (cột mnt_setting.content_json).
    // Trần gói trang Đơn hàng 113.492 → 114.524: chủ duyệt cùng lời «Duyệt cả hai» (đo trước khi gộp chi tiết dịch vụ). SỐ TẠM 3.0 (sau 2.99 như 1.97 → 2.0): main có 2.99 (chi tiết dịch vụ); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "3.0",
    date: "2026-11-13",
    items: [
      { kind: "moi", text: "Trang Tôi › Chế độ bảo trì có khung «Nội dung màn bảo trì»: Quản trị hệ thống sửa chữ, số điện thoại hỗ trợ, Zalo, website và chọn khối nào hiện, có xem trước." },
    ],
  },
  {
    // Sửa «Ghi khoản thu» điền sẵn số Còn lại (chủ 13/11) + ADR-0201 Đ1, Đ3 (chủ duyệt 13/11, «Duyệt»): chi tiết dịch vụ — tên hiển thị, mô tả, ảnh đại diện.
    // Migration 0160 (ctl_service_detail) + kho R2 MỚI `tourdao-sales-anh-dich-vu` (chủ tạo trước khi triển khai; cổng 1e dừng nếu thiếu). SỐ TẠM 2.99: main có 2.98 (màn bảo trì); bước A.0 đặt lại số và ngày.
    version: "2.99",
    date: "2026-11-13",
    items: [
      { kind: "sua", text: "«Ghi khoản thu»: ô số tiền điền sẵn số Còn lại, chỉ cần bấm «Ghi»; khách trả khác thì sửa lại, form báo ngay phần thiếu hoặc dư." },
      { kind: "moi", text: "Màn Dịch vụ và Giá có nút «Sửa chi tiết»: đặt tên hiển thị, mô tả, ảnh đại diện cho từng dịch vụ. Đơn mới dùng tên hiển thị; đơn cũ giữ tên cũ." },
    ],
  },
  {
    // Màn bảo trì mới theo bản mẫu 2a của chủ dự án (13/11/2026). Không migration, không đổi máy chủ. Trần gói trang Đơn hàng 111.589 → 113.492: chủ duyệt
    // 13/11 trong chat, nguyên văn «Duyệt nới 1,9 KB». SỐ TẠM 2.98: main có 2.97; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.98",
    date: "2026-11-13",
    items: [
      { kind: "doi", text: "Màn «Hệ thống đang bảo trì» làm mới: đồng hồ đếm ngược, giờ mở lại, nút gọi và nhắn Zalo cho quản trị viên. Mở lại xong thì màn tự báo «Đã mở lại»." },
    ],
  },
  {
    // ADR-0182 phần B (chủ duyệt 13/11, «Duyệt, phát hành ngay»; chữ theo khuyến nghị; xây trên TNV-G1 + HC-5.19, khoá xay_tren_cho_phep_adr_0182_b — KHÔNG chờ diễn tập).
    // Trần gói trang Đơn hàng 111.444 → 111.589 (+145, ba ô quyền mới): chủ duyệt 13/11 trong phiên soạn ADR (chat), nguyên văn «Duyệt nới trần gói Đơn hàng cho ba ô quyền phần B».
    // Migration 0159 (khoản nộp + ảnh biên lai khoản nộp, cùng kho R2 ảnh biên lai của ADR-0196). SỐ TẠM 2.97: main có 2.96; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.97",
    date: "2026-11-13",
    items: [
      { kind: "moi", text: "Đơn đối tác đã xác nhận: trong «Xem công nợ với Tour Đảo» có nút «Đã chuyển tiền» để gửi số tiền đã chuyển kèm ảnh biên lai; Kế toán xác nhận rồi mới trừ nợ." },
      { kind: "moi", text: "Kế toán thấy các khoản nộp đang chờ ở trang Sổ công nợ, mở đơn để «Xác nhận đã nhận» hoặc «Từ chối» kèm lý do. Đối tác thấy lý do khi bị từ chối." },
      { kind: "doi", text: "Đơn trả ngay của đối tác mở vé khi Tour Đảo đã nhận và xác nhận đủ giá đại lý, không phải chờ đủ giá bán lẻ." },
      { kind: "sua", text: "Sửa hoa hồng sau khi khách đã trả đủ nay làm đổi đúng số công nợ của đối tác." },
    ],
  },
  {
    // ADR-0182 phần A (chủ duyệt 12/11, «Duyệt, chọn cách 1»; chữ theo khuyến nghị; xây trên TNV-G1 có lời chủ «Cho phép, có lý do»): công nợ đại lý theo giá đại lý, hai phiếu. KHÔNG migration.
    // SỐ TẠM 2.96: main có 2.95 (ADR-0198, chưa triển khai); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.96",
    date: "2026-11-12",
    items: [
      { kind: "doi", text: "Số đối tác còn nợ Tour Đảo nay tính theo giá đại lý (giá bán trừ hoa hồng) ngay từ khi đơn được xác nhận, nên phần trả sau còn dùng được rộng hơn." },
      { kind: "moi", text: "Đơn của đối tác có nút «Xem công nợ với Tour Đảo»: phiếu ghi giá đại lý, số đã thu, số còn lại và mã QR đúng số còn lại để chuyển khoản từng đơn." },
      { kind: "doi", text: "Nút gửi khách của đối tác nay là «Tạo biên nhận cho khách» (giá bán lẻ, không mã QR, không số tài khoản). Đối tác không còn nút «QR thanh toán»." },
    ],
  },
  {
    // ADR-0198 (chủ duyệt 12/11, «Duyệt, chọn cách 1»; chữ theo cột «Khuyến nghị»): đối tác không thấy số hạn mức trả sau; đơn mới của đối tác chọn sẵn «Trả sau». KHÔNG migration.
    // SỐ TẠM 2.95: main có 2.94; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.95",
    date: "2026-11-12",
    items: [
      { kind: "doi", text: "Đối tác được trả sau không còn thấy con số hạn mức. Ô lập đơn chỉ ghi «Bạn được trả sau»; mục «Trả sau của tôi» ghi số giờ phải trả, giờ ân hạn và số đang nợ." },
      { kind: "doi", text: "Đơn mới do đối tác lập được chọn sẵn «Trả sau» khi đối tác đang được trả sau. Muốn trả ngay thì bấm «Thanh toán ngay»." },
    ],
  },
  {
    // Đợt 6A kế hoạch sửa sau rà soát lần 2: ADR-0196 (chủ duyệt 11/11) — ảnh biên lai chuyển khoản bắt buộc. Migration 0158, kho R2 tourdao-sales-bien-lai (chủ đã tạo 12/11).
    // SỐ TẠM 2.94: main có 2.93 (chưa triển khai); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.94",
    date: "2026-11-12",
    items: [
      { kind: "moi", text: "Đối tác ghi khoản thu «Công ty thu, chuyển khoản» thì phải kèm ảnh hoặc tệp PDF biên lai chuyển khoản. Tiền mặt và «Tôi thu» không cần ảnh." },
      { kind: "moi", text: "Kế toán bấm «Xem biên lai» ở dòng khoản thu để đối chiếu trước khi xác nhận đã nhận tiền. Khoản thu vẫn chờ Kế toán xác nhận như cũ." },
    ],
  },
  {
    // Sửa vùng chạm ô tích mục «Nút thanh dưới» (ADR-0187 Đ2.3) — chỉ CSS, KHÔNG migration. Bằng chứng docs/evidence/2026-11-12-o-tick-thanh-duoi/.
    // SỐ TẠM 2.93: main có 2.92 (Đợt 6B đã lên production 12/11); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.93",
    date: "2026-11-12",
    items: [
      { kind: "sua", text: "Ô chọn ở mục «Nút thanh dưới» trang Tôi to hơn, dễ bấm trên điện thoại." },
    ],
  },
  {
    // Đợt 6B kế hoạch sửa sau rà soát lần 2: ADR-0197 (chủ duyệt 11/11, tên ô phương án 1, luật huỷ phương án c1). KHÔNG migration. Phát hành ngay khi xong (khoá xay_tren_cho_phep_adr_0197).
    // SỐ TẠM 2.92: main có 2.91; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.92",
    date: "2026-11-11",
    items: [
      { kind: "doi", text: "Ô «Khách đặt cọc trước» nay tên «Khách đặt cọc cho đối tác» và có cả khi chọn «Trả sau». Tiền cọc ở tay đối tác, không làm giảm số nợ với Công ty." },
      { kind: "doi", text: "Đơn trả sau đã xác nhận còn tiền cọc ở tay đối tác thì đối tác không tự huỷ được; Quản trị, Quản trị hệ thống hoặc Hướng dẫn viên phụ trách đơn huỷ giúp." },
      { kind: "doi", text: "Đơn trả sau còn tiền cọc ở tay đối tác thì chưa bấm «Xác nhận khách đã trả đủ» được; đối tác nộp cọc về Công ty xong mới bấm được." },
    ],
  },
  {
    // Đợt 5B của kế hoạch sửa sau rà soát lần 2 (ADR-0193), CÓ migration 0157 (bảng chính sách chỉ thêm, gieo Bật). Chủ chọn phát hành trước buổi diễn tập khôi phục (11/11).
    // SỐ TẠM 2.91: main có 2.90 (Đợt 5A đã lên production 11/11); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.91",
    date: "2026-11-11",
    items: [
      { kind: "moi", text: "Quản trị hệ thống có nút «Tắt bắt buộc giờ đón» ở trang Tôi (mặc định đang bật). Khi tắt, văn phòng xác nhận được đơn có đón của đối tác mà chưa cần ghi giờ." },
      { kind: "doi", text: "Đơn có lượt đón chưa có giờ mà ngày đón đã sát hạn chốt (ví dụ đón ngay hôm nay) thì phải điền giờ đón trước rồi mới xác nhận được." },
    ],
  },
  {
    // Đợt 5A kế hoạch sửa sau rà soát lần 2: ADR-0191 (PIN đầu), ADR-0192 (giữ chữ khi hết phiên), chủ duyệt 9/11. KHÔNG migration.
    // SỐ TẠM 2.90: main có 2.89; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.90",
    date: "2026-11-10",
    items: [
      { kind: "doi", text: "Nhân sự tạo tài khoản Bán hàng thì không thấy PIN; Quản trị bấm «Đặt lại PIN» rồi giao PIN tận tay cho người mới." },
      { kind: "doi", text: "Nhân sự không gán thêm vai trò xem được thông tin khách cho tài khoản có sẵn; nhờ Quản trị hoặc Quản trị hệ thống gán." },
      { kind: "sua", text: "Hết hạn đăng nhập giữa lúc lập hoặc sửa đơn: đăng nhập lại trong 30 phút, cùng tài khoản, là chữ đã gõ còn nguyên." },
      { kind: "sua", text: "Đối tác bấm «Gửi đơn» đúng lúc hết hạn đăng nhập: đăng nhập lại sẽ về trang đơn vừa tạo, không tạo đơn trùng." },
    ],
  },
  {
    // Đợt 3 «chữ do chủ chọn» của kế hoạch sửa sau rà soát lần 2 (phiếu Phụ lục B, phương án (1); câu khoá vé dùng dự phòng B-2), KHÔNG migration.
    // SỐ TẠM 2.89: main có 2.88 (ADR-0195 và lời nhắc màn chỉnh); bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.89",
    date: "2026-11-10",
    items: [
      { kind: "sua", text: "Khi đơn đang giữ vì thiếu mức hoa hồng, câu báo nói rõ cài mức mới không gỡ được đơn đã xác nhận; Kế toán ghi mức tay cho dòng đó." },
      { kind: "doi", text: "Đối tác còn tiền khách chưa nộp về Công ty thấy câu «Vé mở sau khi Công ty ghi nhận bạn đã nộp tiền.» thay cho câu cũ." },
      { kind: "doi", text: "Màn Dịch vụ cần kiểm vé: công tắc có chữ «Cần kiểm vé» kèm dòng nói theo nhóm hay đặt riêng; nhóm có mũi tên và số vé." },
      { kind: "doi", text: "Bấm «Ngừng bán» một dịch vụ thì Nền tảng hỏi lại trước khi ngừng." },
      { kind: "sua", text: "Lập đơn có dịch vụ đã ngừng bán thì Nền tảng bảo chọn dịch vụ khác." },
      { kind: "doi", text: "Nút đặt gấp đổi tên thành «Ghi đặt gấp»." },
      { kind: "sua", text: "Một số câu khó hiểu được viết lại: câu chờ kiểm vé, câu chưa tới ngày đi, câu danh sách đơn trống, câu loại đối tác tạo trước 31/10/2026." },
      { kind: "doi", text: "Trang chủ trên điện thoại viết số tiền đầy đủ, ví dụ «2.800.000 ₫»." },
      { kind: "sua", text: "Bị đăng xuất giữa chừng vì hết hạn đăng nhập thì trang đăng nhập báo rõ để bạn đăng nhập lại." },
    ],
  },
  {
    // Sửa lời nhắc ở màn chỉnh giao diện của Toàn quyền (ADR-0195). KHÔNG migration. Số 2.88: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.88",
    date: "2026-11-10",
    items: [
      { kind: "doi", text: "Màn chỉnh giao diện của Quản trị hệ thống nhắc rõ: ô «Ghi chú của dịch vụ» là chỗ Đối tác ghi giờ đón, chỉ nên ẩn ở dòng «Dịch vụ không đón»." },
    ],
  },
  {
    // ADR-0195 (accepted 10/11): ẩn/hiện trường theo điều kiện «không đón / có đón» và thêm trường ở Chi tiết đơn, tài khoản, Hỗ trợ. Migration 0156. SỐ TẠM 2.87: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.87",
    date: "2026-11-10",
    items: [
      { kind: "moi", text: "Quản trị hệ thống chọn ẩn ghi chú, số hiệu chuyến bay ở từng dịch vụ, riêng cho dịch vụ không đón, có đón; ẩn thêm vài dòng ở Chi tiết đơn, tài khoản, Hỗ trợ." },
    ],
  },
  {
    // Đợt 2 kế hoạch sửa sau rà soát lần 2: ADR-0188 (T-03), ADR-0189 (Q-05), ADR-0190 (R3d), chủ duyệt 9/11. KHÔNG migration. Số 2.86: main đã có 2.84 (vé Tour Đảo
    // Đợt 2) và 2.85 (ADR-0194 đợt 1); bước A.0 đặt lại số và ngày nếu nhánh khác (Đợt 3) nhập trước.
    version: "2.86",
    date: "2026-11-10",
    items: [
      { kind: "doi", text: "Đơn trả sau đã xác nhận chỉ đổi bên đặt sang đối tác có hạn mức trả sau còn hiệu lực, không có đơn quá hạn; gộp hồ sơ có đơn trả sau cũng vậy." },
      { kind: "doi", text: "Tài xế quên bấm «Kết thúc»: từ 0 giờ ngày thứ hai sau ngày xe chạy, màn chuyến ẩn tên, số liên hệ của khách và nhắc bấm «Kết thúc»." },
      { kind: "doi", text: "Chỉ Quản trị, Quản trị hệ thống ngừng dùng hoặc dùng lại hồ sơ khách, đại lý; Bán hàng, Kế toán vẫn sửa tên, liên hệ. Nhật ký ghi rõ «ngừng dùng», «dùng lại»." },
    ],
  },
  {
    // ADR-0194 đợt 1 (accepted 9/11): bảng điều khiển hiện/ẩn/bắt buộc trường của Toàn quyền. Migration 0154. SỐ TẠM 2.85: bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.85",
    date: "2026-11-09",
    items: [
      { kind: "moi", text: "Quản trị hệ thống chọn trường nào hiện, ẩn hay bắt buộc theo từng quyền ở màn Tạo đơn và vài cột phụ. Chỉnh trong trang Giao diện, có nút khôi phục mặc định." },
    ],
  },
  {
    // Vé Tour Đảo Đợt 2 (ADR-0175): quét vé và đối chiếu. KHÔNG có migration mới ngoài 0155_ve_quet. Bước A.0 ngày 9/11 (sau 2.83 của Đợt 1 sửa nhỏ). Mọi dịch vụ vẫn «Vé hãng ngoài» cho tới khi chủ gạt ô «Vé do ai phát».
    version: "2.84",
    date: "2026-11-09",
    items: [
      { kind: "moi", text: "Trang «Quét vé»: Hướng dẫn viên, Tài xế dùng camera quét mã vé Tour Đảo; xanh cho đi, vàng cần xác nhận, đỏ từ chối; có nút chụp ảnh dự phòng." },
      { kind: "moi", text: "Đơn có ô «Đã dùng» theo từng dịch vụ; màn «Đối chiếu vé» so số khách theo đơn với số vé đã dùng trong ngày; Quản trị bỏ được lượt quét nhầm." },
      { kind: "doi", text: "Đơn đã có vé Tour Đảo được quét thì không huỷ được và không giảm số khách xuống dưới số vé đã dùng; muốn huỷ thì bỏ lượt quét trước." },
    ],
  },
  {
    // Đợt 1 «sửa nhỏ» của kế hoạch sửa sau rà soát lần 2 (9/11), KHÔNG migration. SỐ TẠM 2.83: production/main đang 2.82; bước A.0 đặt lại số và ngày nếu nhánh khác nhập trước.
    version: "2.83",
    date: "2026-11-09",
    items: [
      { kind: "sua", text: "Khi Nền tảng báo lỗi hệ thống, câu báo có kèm mã lỗi để bạn chụp gửi Quản trị." },
      { kind: "doi", text: "Đối tác bấm «Gửi đơn» mà chưa chọn Đón hay Không đón thì đơn chưa được lưu; Nền tảng chỉ ra dịch vụ nào còn thiếu. Trang đơn chưa xác nhận ghi «Chưa chọn đón»." },
      { kind: "doi", text: "Khi lập đơn qua đối tác, nhân viên văn phòng có thêm nút «Điền thông tin đối tác» để điền sẵn tên và số của đối tác vào khung Khách hàng." },
      { kind: "doi", text: "Ở ô chọn cách thanh toán khi lập đơn cho đối tác có hạn mức, chữ «Trả trước» đổi thành «Thanh toán ngay»." },
      { kind: "doi", text: "Trang Vé điện tử chọn dịch vụ bằng ô tìm và hàng nút nhóm giống màn Tạo đơn, thay cho hộp thả xuống dài." },
      { kind: "sua", text: "Quản lý bán hàng có ô «Dịch vụ & giá» ở Trang chủ trên điện thoại." },
      { kind: "sua", text: "Dịch vụ không có đưa đón thì Đối tác không còn dòng ghi chú về giờ đón." },
      { kind: "sua", text: "Các bài hướng dẫn ghi đúng tên tab và mục menu mà bạn đang thấy." },
    ],
  },
  {
    // ADR-0187 Đ2.3 (accepted 8/11): người dùng tự chọn nút thanh dưới điện thoại, lưu ở máy chủ. Migration 0153. Ban đầu lấy tạm 2.81; vé Tour Đảo Đợt 1 nhập
    // bản chính trước và lên production bản 2.81 (9/11) nên khi gộp bản chính ngày 9/11 đánh lại thành 2.82.
    version: "2.82",
    date: "2026-11-09",
    items: [
      { kind: "moi", text: "Trang Tôi trên điện thoại có mục «Nút thanh dưới»: tự chọn tối đa 4 trang mình hay dùng cho thanh dưới; nút Tôi luôn có." },
      { kind: "moi", text: "Lựa chọn lưu theo tài khoản nên đổi máy vẫn còn. Bấm «Về mặc định» để quay lại cách Nền tảng tự xếp." },
    ],
  },
  {
    // Vé Tour Đảo Đợt 1 (ADR-0175), CÓ migration 0151, 0152. Bước A.0 ngày 9/11: production đang 2.80 nên lấy 2.81. Mọi dịch vụ vẫn «Vé hãng ngoài» tới khi Đợt 2 (quét vé) xong.
    version: "2.81",
    date: "2026-11-09",
    items: [
      { kind: "moi", text: "Màn Dịch vụ & giá có ô «Vé do ai phát» cho từng dịch vụ: «Vé hãng ngoài» (như cũ) hoặc «Vé Tour Đảo». Hiện mọi dịch vụ vẫn là «Vé hãng ngoài»." },
      { kind: "moi", text: "Kho vé có thêm lô «Vé Tour Đảo»; Kế toán, Quản trị, Quản trị hệ thống và Quản lý bán hàng tạo được vé có mã QR, còn Kế toán chỉ thấy lô Tour Đảo." },
    ],
  },
  {
    // Ô «Có vé» theo nhóm và dịch vụ (ADR-0174), CÓ migration 0142. Số tạm 8/11: 2.78 (ADR-0186) đang chờ, 2.79 giữ cho ADR-0185, nên lấy 2.80; bước A.0 đặt lại nếu cần.
    version: "2.80",
    date: "2026-11-08",
    items: [
      { kind: "moi", text: "Màn Dịch vụ & giá có ô «Có vé» cho từng nhóm và từng dịch vụ; Quản trị và Quản trị hệ thống bật tắt được." },
      { kind: "sua", text: "Dịch vụ không dùng vé không còn hiện «Thiếu vé» và nút «Cấp vé» trên trang đơn." },
    ],
  },
  {
    // ADR-0185 (chủ duyệt 8/11: Đ1 a, Đ2 a, Đ3): chặn đơn của tài khoản Đối tác chưa gán vai trò (T-01). Migration 0149. Ngày đặt lại ở bước A.0 của lần triển khai; đổi số 2.77 → 2.78 khi gộp ADR-0184 (nhập và triển khai trước, giữ 2.77), rồi 2.78 → 2.79 khi gộp ADR-0186 (nhập trước theo phiên điều phối, giữ 2.78).
    version: "2.79",
    date: "2026-11-08",
    items: [
      { kind: "doi", text: "Tài khoản Đối tác chưa được gán vai trò đối tác vẫn lập và lưu nháp được, nhưng chưa Gửi đơn được; trang lập đơn có dải vàng báo trước." },
      { kind: "doi", text: "Tài khoản Đối tác, Tài xế đối tác chỉ tạo được bằng cách chọn vai trò ở màn Quản lý tài khoản, không qua khối «Quyền cũ»." },
    ],
  },
  {
    // ADR-0186 (chủ duyệt 8/11, đóng HC-5.11): ba việc định giờ chạy dưới tác nhân có định danh riêng; Quản lý bán hàng được đồng bộ danh mục. Migration 0148.
    // Bước A.0 ngày 8/11 trên nhánh claude/pensive-keller-274010. SỐ TẠM: 2.76 (ADR-0187 Đ3) và 2.77 (ADR-0184) đã lên production trước nên đổi 2.76 → 2.77 → 2.78
    // theo hai lần nhập đó; bản sửa ADR-0185 nhập sau lấy 2.79 (phiên điều phối 8/11). Nhánh khác nhập trước mà cũng lấy 2.78 thì phiên phát hành đánh lại số.
    version: "2.78",
    date: "2026-11-08",
    items: [
      { kind: "moi", text: "Quản lý bán hàng có nút «Đồng bộ ngay từ Google Sheet» ở màn Dịch vụ & giá để lấy giá mới ngay, không phải nhờ Quản trị. Nền tảng vẫn tự đồng bộ mỗi 15 phút.", bai: { id: "quan-ly-ban-hang/lay-bang-gia-moi-tu-google-sheet", ten: "Lấy bảng giá mới từ Google Sheet" } },
      { kind: "doi", text: "Quản trị hệ thống thấy thêm dòng «Xoá ảnh vé hết hạn lưu» ở trang Nhật ký mỗi lần Nền tảng tự xoá ảnh vé của lô đã huỷ khi quá hạn lưu; dòng chỉ ghi số ảnh." },
    ],
  },
  {
    // ADR-0184 (chủ duyệt 7/11, chọn chữ 7–8/11): cho chạy dù thiếu giấy tờ xe, kèm nhãn vàng. Migration 0147. Bước A.0 ngày 8/11; đổi số 2.76 → 2.77 khi gộp ADR-0187 (nhập trước, giữ 2.76).
    version: "2.77",
    date: "2026-11-08",
    items: [
      { kind: "moi", text: "Quản trị và Quản trị hệ thống nay cho chạy được một lần chuyến có xe thiếu hoặc hết hạn giấy tờ: bấm «Cho chạy dù thiếu giấy tờ» ở chi tiết chuyến." },
      { kind: "moi", text: "Riêng Kiểm định và Bảo hiểm thì chỉ Quản trị hệ thống cho chạy được. Mỗi lần cho phép chỉ dùng cho đúng chuyến và đúng xe đó." },
      { kind: "moi", text: "Chuyến được cho chạy mang nhãn vàng «Xe thiếu … — đã cho chạy» ở chi tiết chuyến, Điều phối xe và cuốc của tài xế; tài xế nhận tin báo." },
      { kind: "moi", text: "Văn phòng xem được lý do và ghi chú của lần cho chạy ngay dưới nhãn vàng ở chi tiết chuyến." },
      { kind: "moi", text: "Trang chủ của Quản trị và Quản trị hệ thống có thẻ «Xe thiếu giấy tờ — đã cho chạy», đếm số chuyến hôm nay chưa kết thúc đã được cho chạy dù thiếu giấy tờ." },
      { kind: "doi", text: "Xe thiếu Kiểm định hoặc Bảo hiểm thì dòng «Ai xử lý» ghi «Quản trị, Quản trị hệ thống»." },
    ],
  },
  {
    // ADR-0187 Đ3 mức (a) (chủ duyệt 8/11 «Duyệt, mức a»): tách nhiệm vụ — đánh dấu, không chặn. Migration 0150. Ngày đặt lại ở bước A.0 của lần triển khai.
    version: "2.76",
    date: "2026-11-08",
    items: [
      { kind: "moi", text: "Người vừa lập đơn vừa ghi tiền cho đơn đó vẫn ghi được, nhưng dòng tiền mang dấu «Tự ghi đơn mình lập» để người thứ hai soát." },
      { kind: "moi", text: "Sổ công nợ có bộ lọc «Cần người thứ hai soát»; Kế toán khác hoặc Quản trị hệ thống bấm «Đã soát». Trang chủ của người soát được có thẻ số dòng chưa soát." },
    ],
  },
  {
    // Chủ dự án 8/11: «Xem như vai trò khác» chuyển từ trang Tôi vào menu tên tài khoản. Không migration.
    version: "2.75",
    date: "2026-11-08",
    items: [
      { kind: "doi", text: "Bấm tên tài khoản (chân menu trái trên máy tính, ô chữ cái góc trên trên điện thoại) mở menu nhỏ: «Đăng xuất»; Quản trị hệ thống có thêm «Xem như vai trò khác»." },
    ],
  },
  {
    // ADR-0180 (chủ duyệt 7/11): Toàn quyền xem như vai trò khác. Migration 0145. Bước A.0 ngày 7/11.
    version: "2.74",
    date: "2026-11-07",
    items: [
      { kind: "moi", text: "Quản trị hệ thống chọn «Xem như vai trò khác» ở trang Tôi để dùng Nền tảng như một vai trò khác; bấm «Thoát» hoặc sau 60 phút không thao tác thì trở lại như cũ." },
    ],
  },
  {
    // ADR-0181 (chủ duyệt 7/11): đơn trả sau đã xong còn nợ được nhắc và «Ân hạn»; thôi làm đối tác thì hết hạn mức. Migration 0146. Ngày đặt lại ở bước A.0 của lần triển khai.
    version: "2.73",
    date: "2026-11-07",
    items: [
      { kind: "doi", text: "Bước «Xong và đủ tiền» đổi tên thành «Khách đã trả đủ», nút ghi «Xác nhận khách đã trả đủ», cho khỏi hiểu nhầm là tiền đã về công ty. Cách làm việc không đổi." },
      { kind: "sua", text: "Đơn trả sau đã tới bước «Khách đã trả đủ» mà đối tác chưa nộp tiền về công ty: hộp thư vẫn nhắc trước hạn trả 6 giờ và khi quá hạn, như đơn chưa xong." },
      { kind: "sua", text: "Quản trị, Quản trị hệ thống bấm «Ân hạn» được cả trên đơn trả sau đã tới bước «Khách đã trả đủ» mà còn nợ. Ngoài hạn trả, đơn đó vẫn khoá như cũ." },
      { kind: "doi", text: "Gỡ vai trò đối tác cuối cùng của một hồ sơ (ở Danh bạ hay ở Tài khoản) thì hạn mức trả sau của hồ sơ đó đóng luôn. Gán lại vai trò thì phải cấp lại hạn mức." },
    ],
  },
  {
    // Biên nhận mẫu HD-02-DT cho đơn đối tác. Không migration. Bước A.0 ngày 7/11: 2.70, 2.71, 2.72 lên cùng một lần triển khai, giữ ba mục riêng (tiền lệ 2.55–2.57).
    version: "2.72",
    date: "2026-11-07",
    items: [
      { kind: "doi", text: "Ảnh gửi khách của đơn đối tác có mẫu riêng: đầu ảnh là thương hiệu Tour Đảo Nha Trang và câu khẩu hiệu, có giá công bố và dòng Phải thu.", bai: { id: "doi-tac/gui-bien-nhan-cho-khach", ten: "Gửi biên nhận cho khách" } },
    ],
  },
  {
    // Công tắc «Khách của đối tác trả cho Công ty» (ADR-0178 Phần A, migration 0144) và Quản trị gán mọi vai trò trừ IT (ADR-0176, không migration). Ngày đặt ở bước A.0 7/11.
    version: "2.71",
    date: "2026-11-07",
    items: [
      { kind: "moi", text: "Công tắc «Khách của đối tác trả cho Công ty» ở màn Cấp độ đại lý: Quản trị hệ thống bật, tắt; Kế toán, Quản trị xem. Mặc định Bật, như trước." },
      { kind: "doi", text: "Đơn Đối tác lập lúc công tắc Tắt: chỉ đối tác đó ghi khoản thu («Tôi thu»), không có QR thanh toán. Đơn đã lập giữ cách thu của lúc lập." },
      { kind: "doi", text: "Quản trị gán được mọi vai trò cho tài khoản, kể cả Kế toán, Giám đốc, Điều hành chung, Hành chính nhân sự; riêng vai trò IT thì không." },
    ],
  },
  {
    // Trả sau theo giờ và luật vận hành công nợ (ADR-0172, ADR-0173), kèm phần làm hết nợ Trả sau (Task 2, 3). Migration 0143. Ngày đặt ở bước A.0 7/11.
    version: "2.70",
    date: "2026-11-07",
    items: [
      { kind: "doi", text: "Trả sau đặt ở màn Cấp độ đại lý, cột «Trả sau»: Quản trị, Quản trị hệ thống cấp, chỉnh, đóng hạn mức; Kế toán xem. Màn Hạn mức trả sau chỉ để xem ai đang nợ.", bai: { id: "viec/han-muc-tra-sau", ten: "Cấp hạn mức trả sau cho đối tác" } },
      { kind: "doi", text: "Thời hạn trả tính bằng giờ từ lúc đơn được xác nhận, có thêm số giờ ân hạn. Trong ân hạn chỉ báo; hết ân hạn mà còn nợ mới chặn đơn trả sau mới và vé chưa mở." },
      { kind: "moi", text: "Mỗi Cấp độ đại lý có số gợi ý Trả sau, tự điền sẵn khi cấp hạn mức cho một đối tác. Quản trị hệ thống đặt mức tối đa Quản trị được cấp." },
      { kind: "moi", text: "Nút «Ân hạn» trên đơn trả sau còn nợ: Quản trị, Quản trị hệ thống lùi hạn trả kèm lý do." },
      { kind: "moi", text: "Đối tác xem mục «Trả sau của tôi» ở trang Tôi: hạn mức, số đang nợ và từng đơn còn nợ." },
      { kind: "moi", text: "Hộp thư nhắc đối tác trước hạn trả 6 giờ và khi đơn quá hạn; Kế toán cũng được báo khi quá hạn." },
      { kind: "doi", text: "Đối tác còn nợ Trả sau thì chưa ngừng tài khoản, gỡ vai trò đối tác hay xoá hồ sơ được." },
      { kind: "sua", text: "Sửa đơn trả sau làm tăng tiền: Nền tảng so phần tăng với hạn mức khả dụng, không còn báo vượt hạn mức nhầm khi đơn đã thu một phần." },
    ],
  },
  {
    // Đối tác xem và gửi vé (ADR-0170), siết ba đường (ADR-0171), sửa số nợ Trả sau khi nộp một phần. Không migration. Số và ngày tạm: bước A.0 đặt lại nếu cần.
    version: "2.69",
    date: "2026-11-05",
    items: [
      { kind: "moi", text: "Đối tác xem và gửi được vé của đơn mình lập, khi tiền của đơn đã về công ty." },
      { kind: "doi", text: "Đơn do Đối tác lập: khoản Đối tác tự ghi chỉ tính sau khi đã nộp về công ty hoặc Kế toán xác nhận, nên vé mở sau bước đó." },
      { kind: "doi", text: "Đối tác không tự huỷ hoặc tự sửa số khách trên đơn đã mở vé; cần thì liên hệ văn phòng." },
      { kind: "doi", text: "Đường dẫn gửi khách: vé đã mở vẫn xem được, vé chưa mở chỉ hiện khi đơn đủ tiền." },
      { kind: "doi", text: "Chuyển tiền sang đơn mới: phải ghi đúng người chưa nộp tiền; đơn của Đối tác chỉ mở vé sau khi người đó nộp." },
      { kind: "sua", text: "Đơn trả sau: số nợ tính đúng khi mới nộp một phần tiền." },
      { kind: "sua", text: "Màn Hạn mức trả sau: danh sách đối tác hiện sẵn để chọn, lọc theo tên gõ có dấu hay không đều ra." },
    ],
  },
  {
    // Sửa khe đua ADR-0142 (nợ T4): nhận / đổi người phụ trách đúng lúc đơn bị huỷ. Không migration. Số và ngày tạm cho nhánh: bước A.0 đặt lại nếu cần.
    version: "2.68",
    date: "2026-11-05",
    items: [
      { kind: "sua", text: "Bấm nhận hoặc đổi người phụ trách đúng lúc đơn vừa bị huỷ: Nền tảng báo đơn đã huỷ và không ghi tên người lên đơn đó nữa." },
    ],
  },
  {
    // Thanh toán trả sau theo hạn mức (ADR-0168): migration 0141, ô quyền credit.limit.view / credit.limit.write.
    // Số 2.67 và ngày chỉ là tạm cho nhánh: bước A.0 của lần triển khai đặt lại nếu cần.
    version: "2.67",
    date: "2026-11-05",
    items: [
      { kind: "moi", text: "Đối tác có hạn mức được chọn «Trả sau» khi lập đơn: vé mở trước, tiền thu sau trong số ngày được nợ." },
      { kind: "moi", text: "Quản trị hệ thống có màn Hạn mức trả sau để cấp hoặc ngừng hạn mức cho từng đối tác; Kế toán xem được số nợ và đơn quá hạn.", bai: { id: "viec/han-muc-tra-sau", ten: "Cấp hạn mức trả sau cho đối tác" } },
      { kind: "moi", text: "Đơn trả sau vượt hạn mức, hoặc của đối tác còn đơn quá hạn, không xác nhận được; chi tiết đơn ghi hình thức thanh toán và hạn trả." },
    ],
  },
  {
    // Đổi chữ trạng thái đơn (chủ 2026-11-05, «chốt hướng»): chỉ đổi chữ người dùng thấy, mã và CSDL giữ tên cũ; không có migration.
    version: "2.66",
    date: "2026-11-05",
    items: [
      { kind: "doi", text: "Trạng thái Đã giao đổi tên thành Xong và đủ tiền để khỏi nhầm với giao vé; nút ghi Xác nhận xong và đủ tiền. Cách làm việc không đổi." },
    ],
  },
  {
    // ADR-0169: vai Quản lý bán hàng, công tắc kiểm vé về Dịch vụ & giá. Migration 0140_quan_ly_ban_hang (khác tệp 0140_hop_thu_ban_hang của mục 2.64).
    version: "2.65",
    date: "2026-11-05",
    items: [
      { kind: "moi", text: "Vai mới Quản lý bán hàng: làm mọi việc của Bán hàng, thêm bật, tắt cần kiểm vé, Ngừng bán, Mở bán lại. Quản trị, Giám đốc, Quản trị hệ thống gán được vai này." },
      { kind: "doi", text: "Công tắc Cần kiểm vé nay nằm ngay trong Dịch vụ & giá, theo từng vé và cả nhóm. Trang Dịch vụ cần kiểm vé không còn nữa. Quản trị cũng gạt được.", bai: { id: "viec/dich-vu-can-kiem-ve", ten: "Đánh dấu vé cần kiểm vé" } },
    ],
  },
  {
    // Bán hàng phụ trách đơn (ADR-0142; migration 0138, 0140; ô quyền mới `dispatch.sales.*`; `order.confirm.review` thu về Bán hàng, Quản trị, Toàn quyền).
    version: "2.64",
    date: "2026-11-05",
    items: [
      { kind: "moi", text: "Mỗi đơn có hai người: «Người phụ trách» là Bán hàng chịu trách nhiệm chính; «Hướng dẫn viên» đón, hướng dẫn, gặp khách, thu tiền tại cảng." },
      { kind: "moi", text: "Lập đơn có thể mời một Bán hàng làm người phụ trách. Người đó bấm «Nhận phụ trách» hoặc «Từ chối» trong thời gian ưu tiên; hết hạn thì Bán hàng nào cũng nhận." },
      { kind: "moi", text: "Danh sách đơn có «Phụ trách: tên» hay «Chờ Bán hàng nhận»; Trang chủ có thẻ «Đơn chưa có người phụ trách». Quản trị, Quản trị hệ thống đổi được người phụ trách." },
      { kind: "doi", text: "Kế toán và Hướng dẫn viên không còn bấm «Còn vé, xác nhận đơn» nữa: đơn cần kiểm vé do Bán hàng, Quản trị hoặc Quản trị hệ thống xác nhận." },
      { kind: "doi", text: "Nút «Nhận làm HDV» nay chỉ hiện với tài khoản có quyền Hướng dẫn viên." },
    ],
  },
  {
    // Bảng tham chiếu ngôn ngữ đợt 2 (ADR-0167): 16 tên nút đổi theo lời chủ 2026-11-05. Không migration, không ô quyền, không lệnh ghi mới.
    version: "2.63",
    date: "2026-11-05",
    items: [
      { kind: "doi", text: "Đổi chữ trên một số nút cho dễ hiểu hơn, ví dụ «Tải ảnh về máy», «Xem ảnh gửi khách», «Bỏ khỏi danh sách», «Đổi giờ dự kiến». Việc nút làm không đổi." },
      { kind: "doi", text: "Nút «Sửa giá» trong đơn nay là «Sửa giá đơn này»; ở màn Dịch vụ & giá là «Ghi đè giá», để hai việc khác nhau không trùng tên." },
    ],
  },
  {
    // Màn «Dịch vụ cần kiểm vé» (ADR-0136 Đ1, Đ5) và sửa máy chủ: vé tắt riêng trong nhóm đang bật. Không migration, không ô quyền mới.
    version: "2.62",
    date: "2026-11-04",
    items: [
      { kind: "moi", text: "Quản trị hệ thống có màn Dịch vụ cần kiểm vé: đánh dấu vé phải chờ người kiểm vé báo còn vé rồi đơn mới được xác nhận, theo từng vé hoặc cả nhóm.", bai: { id: "viec/dich-vu-can-kiem-ve", ten: "Đánh dấu vé cần kiểm vé" } },
    ],
  },
  {
    // Màn «Cấp độ đại lý» (đặc tả docs/superpowers/specs/2026-11-04-man-cap-dai-ly.md). Không migration, không ô quyền mới, không lệnh ghi mới.
    // Đổi 12 tên nút sau rà soát 4/11 và tách nhãn đơn nháp (ADR-0166). Không migration, không ô quyền; có đổi cách chạy ở «Bỏ ghi đè giá», hộp hỏi «Còn vé, xác nhận đơn», cờ `dangCho` ở danh sách đơn.
    // Số 2.61 và ngày chỉ là tạm cho nhánh: bước A.0 của lần triển khai đặt lại nếu cần.
    version: "2.61",
    date: "2026-11-04",
    items: [
      { kind: "moi", text: "Có màn Cấp độ đại lý: gán cấp hoa hồng nhanh cho mọi đối tác, kể cả công ty chưa có tài khoản, không cần vào trang Hoa hồng đối tác." },
      { kind: "doi", text: "Đơn chưa gửi kiểm vé nay ghi «Chưa xác nhận»; đơn đã gửi và đang chờ người kiểm vé ghi «Chờ xác nhận». Ảnh gửi khách không đổi." },
      { kind: "doi", text: "Bấm «Còn vé, xác nhận đơn» nay được hỏi lại và nói rõ việc gì sẽ xảy ra, vì bước này không hoàn tác được." },
      { kind: "moi", text: "Hoa hồng đối tác: trong một cấp đại lý có hai nút «Gán cho vai trò» và «Gán cho đối tác»." },
      { kind: "sua", text: "Dịch vụ & giá: «Bỏ ghi đè giá» chỉ đưa giá về theo Sheet, dịch vụ đang ngừng bán vẫn ngừng bán." },
      { kind: "doi", text: "Đổi tên nút cho đúng việc: «Gửi kiểm vé», «Lưu đơn (chưa xác nhận)», «Ghi khoản thu này», «Ghi khoản thu đòi được», «Mở vé để gửi khách»." },
      { kind: "doi", text: "Đổi tên nút cho đúng việc: «Ngừng bán», «Mở bán lại», «Kết thúc gián đoạn (xe hỏng)», «Đặt ngày kết thúc», «Ngừng dùng»." },
      { kind: "sua", text: "Điện thoại: khung «Xác nhận đơn» trải đủ bề ngang, chữ không còn tràn khỏi viền." },
    ],
  },
  {
    // Hồ sơ chưa có tài khoản (cả tổ chức) mang năm vai đối tác ở Danh bạ và hưởng hoa hồng theo cấp (ADR-0155 Đ1, C3, C4, C6). Không migration, không ô quyền mới.
    // Số 2.60 và ngày chỉ là tạm cho nhánh: bước A.0 của lần triển khai đặt lại nếu cần.
    version: "2.60",
    date: "2026-11-04",
    items: [
      { kind: "moi", text: "Công ty lữ hành và đối tác chưa có tài khoản nay gắn được vai trò ở Danh bạ và hưởng hoa hồng theo cấp." },
    ],
  },
  {
    // Tin «số dư của bạn đổi» tới cả Đối tác và Tài xế đối tác (ADR-0092 Đ5d, ADR-0115 điều 5; sửa mã cho khớp tài liệu đã duyệt). Không migration, không ô quyền mới.
    // Số 2.59 và ngày chỉ là tạm cho nhánh: bước A.0 của lần triển khai đặt lại nếu cần.
    version: "2.59",
    date: "2026-11-04",
    items: [
      { kind: "sua", text: "Đối tác và tài xế đối tác nay nhận tin khi số dư của mình được Kế toán điều chỉnh." },
    ],
  },
  {
    // Phân định trách nhiệm sau «Đã giao» (ADR-0116, TNV-G3) và cảnh báo khoản thu giống nhau (ADR-0092 Đ6a, TNV-G4). Có migration 0135; thêm hai ô quyền attribution.request, attribution.decide.
    // Cùng bản: Khách đặt cọc trước (ADR-0159, migration 0136). Lên 3/11 trước diễn tập khôi phục HC-5.19, do chủ dự án quyết; xem docs/HANDOFF-N1.md.
    // Cùng bản: Chính sách chiết khấu bốn trục (ADR-0161, migration 0137, không thêm ô quyền, công thức hoa hồng và sổ không đổi).
    // Số 2.58 và ngày chỉ là tạm cho nhánh: bước A.0 của lần triển khai đặt lại nếu cần.
    version: "2.58",
    date: "2026-11-02",
    items: [
      { kind: "moi", text: "Hỗ trợ có thẻ Hướng dẫn riêng: tìm theo việc cần làm, mỗi bài một trang, phần màn nằm ở đâu và ai dùng được do Nền tảng tự điền.", bai: { id: "viec/kho-ve", ten: "Kho vé điện tử" } },
      { kind: "doi", text: "Nhật ký thay đổi tách thành trang riêng ở chân menu, vẫn có chấm đỏ khi có bản mới." },
      { kind: "moi", text: "Đối tác đặt vé có ô «Khách đặt cọc trước». Khi đơn được xác nhận, số này tự thành khoản thu; đối tác giữ số tiền đó tới khi nộp về công ty." },
      { kind: "moi", text: "Số đặt cọc đối tác khai chưa nộp về công ty thì chưa tính là thu đủ, nên vé của đơn chỉ mở sau khi nộp." },
      { kind: "moi", text: "Màn Phân định trách nhiệm: khách cần được hoàn sau khi đơn đã giao thì một người đề nghị, Quản trị hoặc Quản trị hệ thống phân định ai chịu, Kế toán ghi sổ." },
      { kind: "moi", text: "Người được phân định chịu một khoản nhận tin báo, xem khoản của mình và phản hồi trong 3 ngày làm việc." },
      { kind: "moi", text: "Sửa khoản thu đã ghi: người thu cũ và người thu mới đều nhận tin báo." },
      { kind: "moi", text: "Khoản thu tiền mặt cùng số, cùng ngày trên một đơn hoặc mã giao dịch đã gắn ở đơn khác: Nền tảng hỏi lại, vẫn ghi được khi có lý do." },
      { kind: "doi", text: "Đơn đã giao có giảm trừ theo phân định: số phải thu trên đơn đã trừ phần này và ghi rõ một dòng." },
      { kind: "moi", text: "Trang Hoa hồng đối tác có bảng nhập: mỗi hàng là một dịch vụ kèm giá bán lẻ, mỗi cột là một cấp đại lý. Bấm vào ô để nhập mức, chọn «Tính bằng» và «Áp cho»." },
      { kind: "moi", text: "Quản trị hệ thống đổi được phần trăm tối đa và bước tiền khi nhập hoa hồng; mức đã có và đơn đã xác nhận giữ nguyên.", bai: { id: "viec/gioi-han-nhap-hoa-hong", ten: "Đổi giới hạn nhập hoa hồng" } },
      { kind: "doi", text: "Hoa hồng một dịch vụ không nhập được lớn hơn giá bán. Đơn có hoa hồng vượt thành tiền hiện lời nhắc Kế toán xem lại; dòng đó không làm tăng mức giảm giá tối đa." },
      { kind: "doi", text: "Vai trò nay đi theo cấp đại lý: màn hình không còn lối thêm mức riêng cho vai trò. Mức riêng đã có vẫn Đổi, Sửa, Ngừng được." },
    ],
  },
  {
    // Đặt vé của đối tác, lượt 2 (ADR-0154 giờ đón + công tắc ẩn thông tin khách, ADR-0155 cột Cấp độ đại lý; chủ duyệt 2/11).
    // Có migration 0133 (cờ miễn danh sách của đơn, bảng chính sách), ba route mới, đổi luật xác nhận đơn đối tác có đón. Không đổi cách tính tiền. Số 2.57 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.57",
    date: "2026-11-02",
    items: [
      { kind: "doi", text: "Đối tác không còn nhập giờ đón: ghi giờ khách muốn vào Ghi chú, văn phòng chốt giờ rồi báo lại. Đơn có đón luôn chờ văn phòng xác nhận." },
      { kind: "moi", text: "Quản trị hệ thống có công tắc «Ẩn thông tin khách khi đối tác đặt vé» ở trang Tôi. Bật thì đối tác chỉ chọn ngày, dịch vụ và đưa đón." },
      { kind: "moi", text: "Bảng Còn vé có ghi chú của đối tác, ô giờ đón từng lượt (bắt buộc với lượt đầu) và nút Đặt gấp ngay trong bảng cho Bán hàng, Quản trị." },
      { kind: "moi", text: "Quản lý tài khoản có cột Cấp độ đại lý: xem và đổi cấp của tài khoản đối tác ngay tại đó." },
      { kind: "doi", text: "Nháp của đối tác đã có giờ đón: lưu lại thì giờ của lượt đầu bị bỏ và đơn chờ văn phòng chốt giờ." },
    ],
  },
  {
    // Đặt vé của đối tác, lượt 1 (đặc tả docs/superpowers/specs/2026-11-01-dat-ve-doi-tac-design.md, chủ duyệt 2/11): form Tạo đơn gọn cho tài khoản Đối tác, trang Hoa hồng còn hai thẻ với tên mới, bộ lọc ở Quản lý tài khoản.
    // Chỉ giao diện và chữ; KHÔNG migration, không đổi quyền, không đổi cách tính tiền (máy chủ chỉ đổi vài câu báo lỗi cho khớp tên mới). Số 2.56 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.56",
    date: "2026-11-02",
    items: [
      { kind: "doi", text: "Màn Tạo đơn của đối tác gọn hơn: mỗi dịch vụ có dòng Ghi chú thay cho khối Thông tin chuyến; ô giảm giá có chữ mờ «Giảm giá cho khách»." },
      { kind: "doi", text: "Trang Hoa hồng còn hai thẻ: Cấp độ đại lý và Vai người dùng; phần Người có cấp riêng nằm trong thẻ Vai người dùng. Hai tên mới thay tên cũ ở mọi màn." },
      { kind: "moi", text: "Quản lý tài khoản lọc được theo vai trò: bấm một nút để chỉ xem tài khoản của vai trò đó." },
    ],
  },
  {
    // Kho vé điện tử (ADR-0153, ADR-0156, ADR-0157). Có migration 0131, 0132, 0134 đi cùng một lần. Không đổi cách tính tiền. Số 2.55 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md; nhánh đặt vé của đối tác đang dùng tạm cùng số, ai gộp sau đổi số.
    version: "2.55",
    date: "2026-11-02",
    items: [
      { kind: "moi", text: "Kho vé điện tử: nhập ảnh vé theo lô, máy tự đọc mã QR và không cho nhập trùng vé." },
      { kind: "moi", text: "Đơn xác nhận tự được giữ vé; thiếu vé thì trang đơn báo số còn thiếu và có nút «Cấp vé»." },
      { kind: "moi", text: "Lô vé có thêm loại «Mọi loại khách» cho vé dùng chung người lớn, trẻ em và người cao tuổi." },
    ],
  },
  {
    // Mã định danh + nút «Sửa» cho Loại đối tác và Cấp đại lý (Hiến chương 5.26; đặc tả docs/superpowers/specs/2026-10-31-ma-dinh-danh-va-sua-loai-doi-tac-design.md, chủ duyệt 31/10).
    // Có migration 0130 (ghi chú + dấu vết), hai route PATCH mới, màn tài khoản đọc tên vai bên ngoài từ CSDL. Không đổi cách tính tiền. Số 2.54 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.54",
    date: "2026-10-31",
    items: [
      { kind: "moi", text: "Sửa được tên và ghi chú của loại đối tác và cấp đại lý; mã định danh hiện ra để chép." },
      { kind: "doi", text: "Đổi tên một loại đối tác có sẵn thì màn Quản lý tài khoản cũng hiện tên mới." },
    ],
  },
  {
    // Trang chủ máy tính vòng 2 (31/10, sau nghiệm thu thất bại một phần của 2.52: chủ chụp trên dữ liệu thật — 54 khoản chờ đối chiếu làm trang dài, lối tắt nằm cuối, một dải trống bên phải).
    // Chỉ giao diện, KHÔNG migration, không đổi máy chủ, không đổi quyền, không đổi cách tính tiền. LƯU Ý: có MỘT thay đổi bề rộng TOÀN ỨNG DỤNG ở khung chung (`--w-noi-dung-max` 1280px → 1920px, public/app.css) — mọi trang dùng khung mặc định rộng ra trên màn lớn.
    // Số 2.53 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.53",
    date: "2026-10-31",
    items: [
      { kind: "doi", text: "Trang chủ máy tính: Lối tắt nằm ngay dưới lời chào, một hàng gọn." },
      { kind: "sua", text: "Chờ đối chiếu và Thu trước của đơn huỷ gọn lại: ba dòng mỗi khối, mỗi đơn một dòng thẳng cột; bấm Xem tất cả để mở hết. Nhãn quá 3 ngày là viên nhỏ cùng dòng." },
      { kind: "sua", text: "Cần xem lại không nhắc lại việc đã có ở Đang chờ bạn (dòng đối chiếu ghi sẵn số khoản quá hạn); khoản quá hạn xếp lên đầu. Đơn đi trống chỉ còn một dòng." },
      { kind: "sua", text: "Màn hình rộng: nội dung các trang dùng hết bề ngang, không còn dải trống bên phải." },
      { kind: "sua", text: "Máy tính bảng và cửa sổ vừa: Lối tắt xếp hai hàng bốn ô đều; dòng cuối Trang chủ không còn nằm dưới thanh tab." },
    ],
  },
  {
    // Trang chủ máy tính Phương án A (chủ duyệt 31/10; đặc tả docs/superpowers/specs/2026-10-31-trang-chu-phuong-an-a/DAC-TA.md). Chỉ giao diện Trang chủ máy tính + MỘT trường đọc-thêm `guiLuc` ở danh sách chờ xác nhận;
    // KHÔNG migration, không đổi cách tính tiền, điện thoại giữ nguyên. Số 2.52 và ngày là TẠM (mục đầu lúc làm: 2.51, cùng nhánh luật khung chưa lên production) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.52",
    date: "2026-10-31",
    items: [
      { kind: "moi", text: "Trang chủ máy tính có dải việc gấp: đơn chờ xác nhận mà khách đi hôm nay, ngày mai hoặc đã chờ quá 2 giờ hiện ngay đầu trang, kèm nút Xác nhận ngay." },
      { kind: "doi", text: "Các khối chờ xử lý của Trang chủ gom thành một thẻ Đang chờ bạn: mỗi việc một dòng có số, bấm vào để làm tiếp." },
      { kind: "doi", text: "Chuyến đón hôm nay xếp thẳng cột: giờ, tên khách và số khách, điểm đón, tiền còn thu. Tên và số tiền không còn bị cắt." },
      { kind: "sua", text: "Biểu đồ doanh thu tuần giãn theo thẻ, không còn nằm lọt thỏm ở góc phải." },
    ],
  },
  {
    // Luật khung 30/10 (chủ duyệt gói khuyến nghị của bản đánh giá khung giao diện; kế hoạch docs/superpowers/plans/2026-10-30-sua-hien-thi-va-luat-khung.md).
    // Chỉ giao diện, KHÔNG migration, không đổi máy chủ. Số 2.51 đánh lại sau khi nhận main (main đã có 2.49 luật bán, 2.50 chữ Hoa hồng); trước đó production báo 2.48 (GET công khai /api/auth/config, 30/10). Ngày là TẠM — phiên phát hành kiểm lại ở bước A.0.
    version: "2.51",
    date: "2026-10-30",
    items: [
      { kind: "doi", text: "Danh sách Đơn hàng trên máy tính nay xếp thành bảng thẳng cột: ngày đi, khách, điện thoại, số khách, còn thu, trạng thái." },
      { kind: "sua", text: "Trên điện thoại, thẻ đơn hiện đủ tên khách, số khách và số tiền còn thu, không còn bị cắt bằng dấu ba chấm." },
      { kind: "sua", text: "Chi tiết đơn trên laptop: dải tóm tắt đầu đơn không còn xuống dòng từng chữ; các nút gom một hàng, nút Huỷ đơn tách sang bên phải." },
      { kind: "sua", text: "Thanh bên trên máy tính tự cuộn tới mục bạn đang mở; tên và vai của bạn ở cuối thanh bên hiện đủ, không bị cắt." },
      { kind: "doi", text: "Tên trang chỉ hiện một lần ở thanh trên cùng, không lặp lại ở đầu trang." },
      { kind: "doi", text: "Sổ công nợ trên máy tính tự mở bên đầu tiên trong danh sách. Trang Tôi xếp gọn thành hai cột, không còn khoảng trống lớn." },
      { kind: "doi", text: "Dải nhắc bật bảo mật hai lớp hiện màu vàng nhạt khi còn hơn 3 ngày, chuyển sang đỏ khi sắp hết hạn." },
      { kind: "doi", text: "Tiêu đề các khối đổi sang màu chữ đen cho dễ đọc; màu xanh dành cho những chỗ bấm được." },
    ],
  },
  {
    // Rà soát ngôn ngữ trang Hoa hồng đối tác (chủ duyệt 30/10, hồ sơ docs/superpowers/specs/2026-10-30-ra-soat-ngon-ngu-hoa-hong/). Chỉ đổi chữ, KHÔNG migration, không đổi hành vi.
    // Số 2.50 và ngày là TẠM (mục đầu lúc làm: 2.49) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.50",
    date: "2026-10-30",
    items: [
      { kind: "doi", text: "Trang Hoa hồng đối tác: đổi chữ cho dễ hiểu (Chọn cấp cho loại này, Thôi theo cấp này, Kiểm tra hoa hồng…)." },
      { kind: "doi", text: "Các hộp chọn cấp nay dùng nút «Lưu», ô ngày ghi «Từ ngày», «Đến ngày», và các câu giải thích ngắn gọn hơn." },
    ],
  },
  {
    // Luật bán theo loại đối tác + đặc điểm dịch vụ (ADR-0146, ADR-0152; kế hoạch docs/superpowers/plans/2026-10-30-adr-0146-va-dac-diem-dich-vu-ke-hoach.md). CÓ migration 0128, 0129
    // nên cần npm run trien-khai. Số 2.49 và ngày là TẠM (mục đầu lúc làm: 2.48) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.49",
    date: "2026-10-30",
    items: [
      { kind: "moi", text: "Trang «Luật bán» trong Thiết lập: đặt quy tắc «loại đối tác này không được đặt một dịch vụ, một nhóm, hoặc dịch vụ mang một đặc điểm», có hạn ngày." },
      { kind: "moi", text: "Đơn có dịch vụ bị luật bán chặn với bên đặt thì không lập, lưu, xác nhận hay gửi được, kèm câu báo rõ dịch vụ nào. Đối tác không thấy các dịch vụ đó." },
      { kind: "moi", text: "Trang «Đặc điểm dịch vụ»: Quản trị định nghĩa đặc điểm (ví dụ «Gồm vé tàu: Có / Không»), Bán hàng gắn giá trị cho từng dịch vụ, có danh sách «Chưa khai»." },
      { kind: "moi", text: "Đổi giá trị đặc điểm hoặc chuyển nhóm làm đổi luật bán thì Nền tảng hỏi lại trước khi lưu, nói rõ loại đối tác nào bắt đầu hoặc thôi bị chặn." },
    ],
  },
  {
    // Hoa hồng theo cấp đại lý (chủ 30/10, quyết định 14: MỘT lần phát hành). Số 2.48 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    // Nếu phần 2 phát hành cùng lần thì Task 17 thêm dòng «Đổi cấp» vào CHÍNH mục này, không tách mục.
    version: "2.48",
    date: "2026-10-30",
    items: [
      { kind: "doi", text: "Trang Hoa hồng đổi tên «Chính sách hoa hồng» thành «Cấp đại lý» và chia làm ba thẻ cho dễ tìm." },
      { kind: "moi", text: "Đầu trang có dải báo những loại đối tác còn thiếu mức hoa hồng, ghi rõ thiếu ở dịch vụ nào." },
      { kind: "moi", text: "Nút «Đổi cấp» ở thẻ một đối tác: đổi cấp riêng sang cấp khác chỉ một bước, cấp cũ tự ngừng ngay trước ngày cấp mới bắt đầu." },
      { kind: "moi", text: "Đặt cấp riêng cho một đối tác ngay trên trang Hoa hồng, không cần sang Danh bạ." },
      { kind: "moi", text: "Nút «Khoá cấp» cho một cấp đại lý không dùng nữa. Hộp xác nhận nói rõ: khoá cấp thì các khoản hoa hồng đang chi vẫn được chi tiếp." },
    ],
  },
  {
    // Đợt 0 khung chung (chủ 28/10): khung chung của Nền tảng. Chỉ giao diện và service worker, KHÔNG migration. Số 2.47 và ngày là TẠM (29/10 main đã có tới 2.46) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.47",
    date: "2026-10-29",
    items: [
      { kind: "doi", text: "Thanh tab dưới cùng trên điện thoại nay hiện những việc hay dùng nhất của từng vai, tối đa năm mục, thay vì bốn mục cố định." },
      { kind: "doi", text: "Thanh bên trên máy tính gom các mục cùng nhóm vào khối gập; khối chứa trang bạn đang xem tự mở sẵn. Nút Trợ lý chuyển lên thanh trên cùng." },
      { kind: "moi", text: "Khi mất mạng, Nền tảng hiện một dải thông báo gọn ở đầu trang và vẫn giữ nội dung đã xem, không còn thay cả trang bằng dòng chữ lỗi." },
      { kind: "moi", text: "Mở một địa chỉ không có thì hiện trang «Không tìm thấy» có sẵn thanh điều hướng, thay vì trang trắng." },
      { kind: "moi", text: "Mất mạng khi mở một trang chưa từng xem thì hiện trang «Đang ngoài mạng» với hướng dẫn thử lại." },
      { kind: "doi", text: "Các thông báo ngắn hiện ở góc màn hình nay có nút đóng, và thông báo lỗi hiện màu đỏ cho dễ thấy." },
      { kind: "doi", text: "Một số câu hỏi xác nhận trước khi xoá hoặc gỡ nay hiện thành hộp thoại của Nền tảng, đồng nhất chữ và nút, thay cho hộp hỏi mặc định của trình duyệt." },
    ],
  },
  {
    // «Sửa» cho lần áp dụng chính sách SẮP tới + lịch sử «Đã huỷ» của hai loại gắn (ADR-0148 Đ1 phần N5, kế hoạch docs/superpowers/plans/2026-10-29-sua-muc-n5-ke-hoach.md).
    // KHÔNG migration; đổi mã máy chủ (trường `ganRieng` của khối hồ sơ) + giao diện nên cần npm run trien-khai. Số 2.46 và ngày là TẠM (main có 2.45 tạm của đưa đón theo dịch vụ
    // lúc làm, 29/10) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.46",
    date: "2026-10-29",
    items: [
      { kind: "moi", text: "Hoa hồng đối tác: chính sách hẹn áp dụng từ một ngày sắp tới (cho một loại đối tác hoặc riêng một đại lý) nay hiện ra, kèm nút «Sửa»." },
      { kind: "moi", text: "Các lần áp dụng chính sách đã ngừng hoặc đã huỷ xem được bằng nút «Xem lịch sử»." },
    ],
  },
  {
    // Đưa đón theo từng dịch vụ (ADR-0149 Đ1, kế hoạch docs/superpowers/plans/2026-10-29-adr-0149-dua-don-theo-dich-vu-ke-hoach.md). CÓ migration 0127 (bảng ô «Được đón không»
    // + dựng lại view v_ctl_service_transfer) nên cần npm run trien-khai. Số 2.45 và ngày là TẠM (main có 2.44 tạm của nút «Sửa» lúc làm, 29/10) — phiên phát hành kiểm lại ở bước A.0
    // của docs/HANDOFF-N1.md.
    version: "2.45",
    date: "2026-10-29",
    items: [
      { kind: "moi", text: "Dịch vụ & giá: khung «Đưa đón» của mỗi dịch vụ có ô «Được đón không» — Theo nhóm, Luôn đón hoặc Không đón. Ô của dịch vụ thắng cài đặt «Có đưa đón» của nhóm." },
      { kind: "moi", text: "Dịch vụ đặt «Không đón» thì form lập đơn không mở phần đưa đón cho dịch vụ đó, kể cả khi nhóm của nó có đưa đón; đơn đã có lượt đưa đón không bị đổi." },
      { kind: "doi", text: "Câu báo khi không ghi được lượt đưa đón nay nói rõ lý do: nhóm đã tắt đưa đón, hay dịch vụ đã đặt «Không đón»." },
    ],
  },
  {
    // Nút «Sửa» mức hoa hồng, gắn loại theo chính sách và chính sách riêng (ADR-0148 Đ1, kế hoạch docs/superpowers/plans/2026-10-29-sua-muc-luot-1-ke-hoach.md).
    // CÓ migration 0126 (dấu huỷ + dòng thay thế cho ba bảng mức) nên cần npm run trien-khai. Số 2.44 và ngày là TẠM (main có 2.43 tạm của phần sửa ô tích lúc nhập, 29/10) —
    // phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.44",
    date: "2026-10-29",
    items: [
      { kind: "moi", text: "Hoa hồng đối tác: mức, chính sách theo loại khách và chính sách riêng của đại lý có nút «Sửa» khi gõ nhầm, kèm ô ghi lý do sửa." },
      { kind: "moi", text: "Mức chưa có đơn nào dùng thì «Sửa» thay hẳn mức cũ; mức đã có đơn dùng thì phần sửa áp từ ngày sau đơn cuối, đơn cũ giữ mức cũ." },
      { kind: "doi", text: "Dòng mức bị thay bằng nút «Sửa» hiện chữ «Đã huỷ — thay bằng dòng khác» và không còn dùng để tính hoa hồng." },
      { kind: "doi", text: "«Đổi» và «Ngừng» không cho đặt ngày kết thúc trước ngày của đơn đã dùng mức đó; mức đã có ngày kết thúc vẫn rút ngắn được." },
    ],
  },
  {
    // Sửa ô tích lệch (nhánh claude/pricing-age-discount-config-328499, 29/10). Chỉ giao diện, KHÔNG migration. Dòng này từng ở mục 2.41 rồi 2.42 nhưng cả hai bản
    // lên production không có phần sửa (29/10 chủ triển khai 2.42 từ main 195e9d3e) nên tách thành mục riêng. Số 2.43 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0.
    version: "2.43",
    date: "2026-10-29",
    items: [
      { kind: "sua", text: "Ô tích «Tách theo loại khách» ở Hoa hồng đối tác và ô chọn ở Đơn hàng, Chính sách đăng nhập không còn nằm lệch giữa dòng." },
    ],
  },
  {
    // Đóng lỗ TNV-G1 (ADR-0089; chủ 28/10 «vá luôn lỗi»): ô đếm + khối «Thu trước của đơn huỷ» trên Trang chủ Kế toán (NT-V6), tin «đã được duyệt hoàn» cho người
    // ghi chi hoàn (NT-V7), hai dòng tiền chủ chọn 28/10. CÓ migration 0125 (dựng lại view hộp thư) nên cần npm run trien-khai. Số 2.42 và ngày là TẠM (2.41 = nút «Đổi» đã vào main; main có
    // 2.40 tạm của tệp kèm vé lúc làm) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.42",
    date: "2026-10-28",
    items: [
      { kind: "moi", text: "Trang chủ Kế toán: mục «Cần xem lại» đếm khoản thu trước đã duyệt chờ chi, đơn huỷ sắp hết hạn hoàn và đơn huỷ còn người chưa nộp tiền." },
      { kind: "moi", text: "Trang chủ Kế toán có khối «Thu trước của đơn huỷ» liệt kê từng việc kèm mã đơn; bấm mã đơn để mở và ghi chi hoàn." },
      { kind: "moi", text: "Khi Quản trị duyệt hoàn thu trước, Kế toán nhận tin «đã được duyệt hoàn thu trước cho khách, chờ ghi chi hoàn» trong hộp thông báo." },
      { kind: "doi", text: "Đơn huỷ: trang đơn và thông báo gửi khách ghi «Đã hoàn trả» thay «Đã hoàn», và thêm dòng «Đã trả lại khách trước khi huỷ» khi có." },
    ],
  },
  {
    // Hoa hồng đối tác (chủ dự án 28/10, bấm «Cho hiện ngay»): dòng mức bắt đầu hôm nay nay có nút «Đổi» / «Ngừng»; hộp Đổi chọn ngày từ ngày mai (máy chủ đã cho từ trước, `kiemDoi`).
    // Chỉ giao diện, KHÔNG migration. Số 2.41 và ngày là TẠM (main có 2.40 tạm của ADR-0144 lúc nhập) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.41",
    date: "2026-10-28",
    items: [
      { kind: "sua", text: "Hoa hồng đối tác: mức vừa thêm trong hôm nay đã có nút «Đổi» và «Ngừng» ngay, không phải chờ sang hôm sau." },
      { kind: "sua", text: "Đổi một mức thêm trong hôm nay thì mức mới áp dụng từ ngày mai; đơn xác nhận trong hôm nay vẫn tính theo mức cũ." },
    ],
  },
  {
    // Đính kèm tệp trong vé hỗ trợ (ADR-0144; kế hoạch docs/superpowers/plans/2026-10-28-dinh-kem-ve-ho-tro.md). CÓ migration 0124 và kho R2 MỚI `tourdao-sales-ho-tro`
    // (chủ tạo kho TRƯỚC npm run trien-khai — docs/HANDOFF-N1.md). Số 2.40 và ngày là TẠM (production 2.38, main có 2.39 tạm của ADR-0118 lúc làm) — phiên phát hành kiểm lại ở bước A.0.
    version: "2.40",
    date: "2026-10-28",
    items: [
      { kind: "moi", text: "Hỗ trợ: bấm «Đính kèm» để gửi kèm tới 5 ảnh (JPG, PNG, HEIC) hoặc tệp PDF, tổng tối đa 10 MB một tin. Ảnh chụp tự thu nhỏ trước khi gửi." },
      { kind: "moi", text: "Trong cuộc trao đổi, ảnh hiện xem trước ngay dưới tin, tệp PDF có nút «Tải về». Ai đọc được tin thì xem được tệp kèm tin đó." },
      { kind: "moi", text: "Quản trị hệ thống gỡ được tệp gửi nhầm; tin vẫn giữ dòng «Tệp đã được gỡ»." },
    ],
  },
  {
    // Đưa đón theo nhóm dịch vụ + điểm «Chọn nhanh» (ADR-0118, chủ duyệt 14/10; thi công 14/10 trên nhánh claude/tour-dao-booking-audit-bc6c77, dựng lại trên main 28/10).
    // CÓ migration 0121 (đổi từ số tạm 0098) nên cần npm run trien-khai sau day-len. Số 2.39 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.39",
    date: "2026-10-28",
    items: [
      { kind: "moi", text: "Quản trị bật hoặc tắt phần Đưa đón cho từng nhóm ở trang Dịch vụ & giá. Nhóm tắt thì dịch vụ của nhóm không có phần Đưa đón khi lập đơn, ghi là «Không đón»." },
      { kind: "moi", text: "Ở form Tạo đơn, dưới ô Nơi trả (chiều đi) và Nơi đón (chiều về) có nút bấm nhanh cho những điểm hay dùng như Bến cảng Vinpearl." },
      { kind: "moi", text: "Quản trị chọn điểm nào hiện thành nút bấm nhanh và xếp thứ tự ở trang Địa điểm, cột Chọn nhanh." },
      { kind: "doi", text: "Nhóm vừa tắt Đưa đón: đơn đã xác nhận chỉ bỏ được lượt đưa đón, không thêm hay sửa; đơn nháp phải bỏ lượt đưa đón rồi mới xác nhận hoặc gửi được." },
    ],
  },
  {
    // Rà chữ Trang chủ (chủ 28/10): «Chuyến đón» → «Đơn đi», «khai <ngày>» → «ghi ngày <ngày>» (chủ chọn trong hộp hỏi), nhãn «Công ty thu – chuyển khoản» sai cho khoản tiền mặt.
    // Lượt 3 (chủ 28/10): ẩn hai ô «Của tôi» với người không lập được đơn; cảnh báo đổi giá ghi tên dịch vụ. Chỉ giao diện, KHÔNG migration. Số 2.38 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.38",
    date: "2026-10-28",
    items: [
      { kind: "sua", text: "Trang chủ: khối «Chuyến đón» đổi tên thành «Đơn đi», thẻ «Chuyến hôm nay» thành «Đơn đi hôm nay», vì các số ở đây đếm đơn có ngày đi, không phải chuyến xe." },
      { kind: "sua", text: "Trang chủ Kế toán, khối Chờ đối chiếu: chữ «khai 18/10» nay ghi «ghi ngày 18/10»; khoản tiền mặt chưa nộp về công ty không còn bị ghi nhầm là «chuyển khoản»." },
      { kind: "sua", text: "Hoa hồng đối tác: «Loại gốc» đổi thành «Có sẵn», kèm câu nói vì sao không tắt được; mức bắt đầu hôm nay ghi «đổi hoặc ngừng từ ngày mai» thay vì để trống." },
      { kind: "sua", text: "Danh bạ, khối Hoa hồng hiện hành của đại lý: chính sách gắn riêng nay gọi đúng là «Chính sách riêng», không còn lẫn với «mức riêng»." },
      { kind: "sua", text: "Trang chủ Kế toán không còn hai ô «Doanh thu của tôi» và «Đơn nháp», vì hai ô này chỉ đếm đơn do chính người xem lập nên với Kế toán luôn bằng 0." },
      { kind: "sua", text: "Trang chủ Quản trị, khối Cần xem lại: dòng «Sheet đã đổi giá» nay ghi tên dịch vụ thay cho mã dịch vụ." },
      { kind: "sua", text: "Trang chủ trên điện thoại: dải nhắc «Còn … ngày để bật bảo mật hai lớp» không còn bị ô tìm kiếm che mất chữ." },
    ],
  },
  {
    // Sửa lỗi 2.36 (ADR-0136 Đ10): tin «đang chờ xác nhận» không vào hộp thông báo, màn hình khoá đọc nhầm tin cũ. CÓ migration 0120 (dựng lại view hộp thư)
    // nên cần npm run trien-khai. Số 2.37 và ngày là TẠM (production 2.36 lúc làm — GET /api/auth/config 27/10) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.37",
    date: "2026-10-27",
    items: [
      { kind: "sua", text: "Khi một đơn được gửi xác nhận, người xét duyệt nay thấy tin «Đơn … đang chờ xác nhận» trong hộp thông báo, và chữ trên màn hình khoá điện thoại đúng với tin đó." },
    ],
  },
  {
    // Bước xác nhận đơn + «Gửi đơn» của Đối tác + nháp riêng tư (ADR-0135 Đợt 2, ADR-0136 Đợt 3; kế hoạch docs/superpowers/plans/2026-10-19-xac-nhan-don.md).
    // CÓ migration 0119 (ba bảng yêu cầu xác nhận / cờ / khung giờ) nên cần npm run trien-khai. Task 3.3b (sửa tiền khi đơn đang chờ) HOÃN, chưa có trong bản này.
    // Số 2.36 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.36",
    date: "2026-10-27",
    items: [
      { kind: "moi", text: "Đối tác bấm «Gửi đơn» để gửi đơn đi. Đơn có dịch vụ cần kiểm vé được văn phòng xác nhận trước; các đơn còn lại xác nhận ngay." },
      { kind: "moi", text: "Đơn có dịch vụ cần kiểm vé: bấm «Gửi xác nhận», còn «Rút lại» được. Kế toán và hướng dẫn viên quyết định ở trang «Đơn chờ xác nhận»." },
      { kind: "doi", text: "Đơn nháp là của riêng người lập: người khác không thấy và không sửa được, kể cả Quản trị." },
      { kind: "doi", text: "Màn Tạo đơn không còn ô «Thanh toán trước». Thu tiền ghi sau khi đơn đã xác nhận, và mã QR chỉ hiện sau khi đơn đã xác nhận." },
    ],
  },
  {
    // PR giao diện Hỗ trợ (PR 3; kế hoạch docs/superpowers/plans/2026-10-25-hoa-hong-ho-tro-3-giao-dien-ho-tro.md). KHÔNG migration; có mã mới nên cần npm run trien-khai.
    // Số 2.35 và ngày là TẠM: production đang 2.34 (GET /api/auth/config 27/10) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.35",
    date: "2026-10-27",
    items: [
      { kind: "moi", text: "Trang Hỗ trợ làm lại, có ba thẻ: «Yêu cầu của tôi», «Việc của nhóm», «Nhóm hỗ trợ». Máy tính chia hai cột; điện thoại mở yêu cầu toàn màn hình." },
      { kind: "moi", text: "«Việc của nhóm» (trước là «Hàng đợi nhóm») có ba nút lọc kèm số, ô tìm, «Tải thêm». Đổi trạng thái, ưu tiên, người xử lý ngay đầu yêu cầu; ô trả lời sát đáy." },
      { kind: "moi", text: "Từ chối một yêu cầu phải ghi lý do, người gửi đọc được lý do đó. Khi bấm «Gửi yêu cầu» từ trang đơn của bạn, đơn được điền sẵn." },
      { kind: "moi", text: "Quản trị hệ thống thêm nhóm hỗ trợ chỉ cần tên và mô tả, không phải đặt mã. Màn «Nhóm hỗ trợ» xem dạng bảng, gạt công tắc «Nhạy cảm» là lưu ngay." },
      { kind: "doi", text: "Đổi tên «Trợ giúp» thành «Hướng dẫn» ở mọi màn. Trợ lý vẫn hiểu khi bạn gõ «trợ giúp»." },
    ],
  },
  {
    // PR giao diện Hoa hồng + Hỗ trợ (PR 2; kế hoạch docs/superpowers/plans/2026-10-25-hoa-hong-ho-tro-2-giao-dien-hoa-hong.md). KHÔNG migration; có mã mới nên cần npm run trien-khai.
    // Số 2.34 và ngày là TẠM: production đang 2.33 (GET /api/auth/config 26/10) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.34",
    date: "2026-10-26",
    items: [
      { kind: "moi", text: "Trang Hoa hồng đối tác làm lại, có hai thẻ «Mức đang áp dụng» và «Thiết lập». Có Tra nhanh: chọn đối tác hoặc loại, dịch vụ, ngày là biết mức nào được áp." },
      { kind: "moi", text: "Bảng «ai hưởng gì» xếp theo loại đối tác, mở từng đối tác để xem mức riêng; dòng mức riêng đang áp dụng có nút Đổi, Ngừng (điện thoại: chạm vào dòng)." },
      { kind: "moi", text: "Thẻ Thiết lập gom việc quản lý loại đối tác và chính sách hoa hồng: thêm loại, thêm chính sách, áp dụng cho loại, tắt/bật, ngừng áp dụng." },
      { kind: "doi", text: "Đổi chữ ở mọi màn: «Mức TA» thành «Chính sách hoa hồng»; «Đang áp», «Sắp áp», «Đã đóng» thành «Đang áp dụng», «Sắp áp dụng», «Đã ngừng»." },
    ],
  },
  {
    // PR máy chủ Hoa hồng + Hỗ trợ (ADR-0141; kế hoạch docs/superpowers/plans/2026-10-25-hoa-hong-ho-tro-1-may-chu.md). KHÔNG migration; có mã mới nên cần
    // npm run trien-khai. Số 2.33 và ngày là TẠM: production đã 2.32 (GET /api/auth/config 26/10) — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md.
    version: "2.33",
    date: "2026-10-26",
    items: [
      { kind: "doi", text: "Kế toán nay tìm được đối tác theo tên ở trang Hoa hồng đối tác (ô «Một đối tác» và «Thử tra»)." },
    ],
  },
  {
    // Hai chỗ lệch nhỏ của màn chuyến xe (việc 25/10 sau «tài xế thấy khách»): cùng một cách đếm «Khách i» ở màn văn phòng; lề trái dòng «Dịch vụ». Chỉ giao diện + luật hiển thị, KHÔNG migration.
    // Cùng mục 2.32 (gộp hai nhánh khi nhập): đổi nhãn dưới tên khách trên màn tài xế công ty: «Trả: …» → «Trả khách ở: …» (chủ dự án chọn chữ 25/10; «Trả:» một mình dễ đọc thành trả tiền). Chỉ chữ, KHÔNG migration.
    // Số 2.32 và ngày là TẠM — phiên phát hành kiểm lại ở bước A.0 của docs/HANDOFF-N1.md; cần npm run trien-khai (có mã mới). Cả hai việc KHÔNG migration.
    version: "2.32",
    date: "2026-10-26",
    items: [
      { kind: "sua", text: "Màn chuyến của văn phòng: khối «Khách đang chờ» đếm «Khách i» theo từng điểm đón, cùng số với thẻ điểm — không còn «Khách 3» chỗ này, «Khách 2» chỗ kia." },
      { kind: "sua", text: "Màn tài xế: dòng «Dịch vụ: …» dưới điểm đón nay thẳng cột với tên nơi đón, không còn lệch ra sát mép trái." },
      { kind: "doi", text: "Màn tài xế công ty: dòng dưới tên mỗi khách nay ghi «Trả khách ở: …» thay cho «Trả: …», để rõ đây là nơi khách xuống xe." },
    ],
  },
  {
    // Nhãn bảng kiểm khoá tháng (chủ dự án 2026-10-25 chọn chữ; mục «Chốt sổ 2026-10-25» của docs/superpowers/plans/2026-10-18-so-dai-ly-dot-2-thi-cong-nhat-ky.md). Chỉ chữ, KHÔNG migration.
    // Chủ dặn «đi cùng lần phát hành sau»: không triển khai riêng. Số 2.31 và ngày là TẠM — phiên phát hành kế tiếp kiểm lại ở bước A.0 của docs/HANDOFF-N1.md
    // và GỘP mục của mình vào mục này (cùng một số), đừng chồng thêm số mới chỉ vì mục này đã có sẵn (cổng «bản ở máy mới hơn production» qua sẵn nhờ mục này).
    // Đã gộp 25/10 (production còn 2.30), theo thứ tự dòng sau dòng khoá tháng — cả hai KHÔNG migration, có mã mới nên lần phát hành này cần npm run trien-khai:
    // (1) ba dòng ADR-0107 (accepted 2026-10-08; kế hoạch docs/superpowers/plans/2026-10-25-adr-0107-dat-gap-ban-hang.md) — Bán hàng tự đặt gấp; dấu chỉ ghi lên
    //     lượt đang dưới hạn chốt, kể cả Quản trị (409 short_notice_not_needed); nhãn dấu «Điều chỉnh khẩn cấp».
    // (2) bốn dòng màn tài xế thấy khách trước khi cho xe chạy — đề xuất docs/superpowers/specs/2026-10-25-de-xuat-tai-xe-thay-khach-truoc-khi-cho-xe-chay.md (chủ duyệt Q1 a, Q2 a).
    version: "2.31",
    date: "2026-10-25",
    items: [
      { kind: "doi", text: "Khoá sổ tháng: mục «Khoản Công ty thu – chuyển khoản chờ xác nhận» nay tên «Khoản thu chờ đối chiếu», vì gồm cả tiền khách trả đại lý hoặc quầy nhà cung cấp." },
      { kind: "doi", text: "Nhân viên bán hàng tự bấm «Đặt gấp» cho lượt đưa đón đã qua hạn chốt (kể cả đơn người khác lập), chọn lý do — không phải gọi Quản trị nữa." },
      { kind: "doi", text: "«Đặt gấp» chỉ bấm được khi lượt đưa đón thật sự đã qua hạn chốt, với mọi người kể cả Quản trị. Lượt đã đặt gấp mà bị dời ra xa thì mất dấu." },
      { kind: "doi", text: "Lượt đã đặt gấp nay mang nhãn «Điều chỉnh khẩn cấp»; Đối tác thấy «Điều chỉnh khẩn cấp (văn phòng)»." },
      { kind: "moi", text: "Tài xế công ty, trong ngày chạy, thấy tên, năm sinh từng khách và số liên hệ ngay trên màn chuyến, trước khi bấm «Cho xe chạy»." },
      { kind: "moi", text: "Màn tài xế công ty: chuyến có từ hai điểm trả thì dưới tên mỗi khách có chữ «Trả: …» cho biết khách xuống ở đâu." },
      { kind: "doi", text: "Màn tài xế: khối «Suất của khách» nay ghi «Điểm 2 · Khách 1», cùng cách đếm với dòng khách dưới điểm đón." },
      { kind: "doi", text: "Màn tài xế: dòng hẹn giờ thấy khách nay ghi «tên khách và số liên hệ» thay cho «tên khách và mã đơn»; tài xế đối tác ghi rõ là sau khi bấm «Cho xe chạy»." },
    ],
  },
  {
    // Màn Sổ công nợ (P1 của docs/superpowers/plans/2026-10-24-so-cong-no-doi-tac-ke-hoach-thi-cong.md; bản vẽ 2a). Thêm route chỉ đọc GET /api/ledger/ben/:partyId. KHÔNG migration.
    version: "2.30",
    date: "2026-10-25",
    items: [
      { kind: "moi", text: "Màn mới «Sổ công nợ» cho Kế toán: ai còn giữ tiền chưa nộp về công ty, công ty còn nợ ai bao nhiêu; bấm một bên để xem từng đơn." },
      { kind: "doi", text: "Thanh bên: «Sổ công nợ» và «Khoá sổ tháng» gộp chung một mục «Sổ công nợ & khoá sổ» ở nhóm Tiền; hai trang có dải chuyển qua lại." },
    ],
  },
  {
    // Góp ý màn Hỗ trợ (kế hoạch docs/superpowers/specs/2026-10-24-phan-tich-gop-y-ho-tro-ke-hoach.md): YC-0013, 0015, 0016, 0018, 0020; ADR-0138, ADR-0139. Migration 0118.
    version: "2.29",
    date: "2026-10-25",
    items: [
      { kind: "moi", text: "Hồ sơ đại lý trong Danh bạ có mục «Hoa hồng hiện hành». Kế toán, Quản trị, Quản trị hệ thống gắn được mức TA riêng cho từng đại lý ngay tại đây." },
      { kind: "moi", text: "Danh sách đơn có bộ lọc «Chưa có người phụ trách»." },
      { kind: "moi", text: "Tài xế công ty, trong ngày chạy, thấy số điện thoại người đi kèm chuyến và tên dịch vụ của từng nhóm khách." },
      { kind: "doi", text: "Trang đơn: đơn chưa có ngày thì nút «Xác nhận đơn» bị khoá và có dòng nói vì sao." },
      { kind: "doi", text: "Thẻ đơn: nhãn «Đã nhập phần mềm kế toán» nay có viền xanh, dễ nhận ra hơn." },
    ],
  },
  {
    // Ba sửa nhỏ sau rà soát «Sổ đại lý đợt 2» (chủ duyệt 24/10; Ruling R-154…R-157 ở docs/superpowers/plans/2026-10-18-so-dai-ly-dot-2-thi-cong-nhat-ky.md). KHÔNG migration.
    // Số 2.28 là số TẠM (main đang ở 2.27) — phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.28",
    date: "2026-10-24",
    items: [
      { kind: "sua", text: "Đơn có giảm giá: số tiền tối đa ghi được cho phần khách trả tại quầy nhà cung cấp nay tính sau giảm giá, bằng phần của quầy in trên biên nhận." },
      { kind: "doi", text: "Tài khoản đối tác vốn không thấy ô «Phần tiền này cho»; nay Nền tảng cũng từ chối khoản thu gửi kèm ô này. Cần thì báo Kế toán ghi giúp." },
      { kind: "moi", text: "Ghi mức hoa hồng tay: nếu mức mới làm tổng hoa hồng nhỏ hơn giảm giá của đơn, Nền tảng báo trước số đại lý sẽ phải trả thêm (vẫn lưu được)." },
    ],
  },
  {
    // Nút «Từ chối đơn» (ADR-0030 điều 1, kế hoạch docs/superpowers/plans/2026-10-20-tu-choi-don-thi-cong.md) + hạn mức Từ chối (ADR-0032, kế hoạch
    // docs/superpowers/plans/2026-10-23-han-muc-tu-choi-thi-cong.md — phát hành CHUNG theo khuyến nghị Q-PH; CÓ migration *_han_muc_tu_choi.sql). Chạy npm run trien-khai
    // sau day-len (mã mới). Số 2.27 là số TẠM (main đang ở 2.26) — phiên phát hành kiểm lại số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.27",
    date: "2026-10-23",
    items: [
      { kind: "moi", text: "Người đang lo một đơn bấm «Từ chối đơn» để trả đơn, chọn lý do; đơn quay về Chờ nhận, có chữ «được trả lại» để người khác nhận." },
      { kind: "doi", text: "Đơn đi hôm nay hoặc ngày mai thì không trả được nữa: gọi văn phòng để đổi người." },
      { kind: "moi", text: "Đếm số lần hướng dẫn viên từ chối: tối đa 2 đơn liên tiếp, 15 lần mỗi tuần (đang chỉ đo, chưa chặn). Quản trị hệ thống chỉnh ở Chính sách điều phối." },
      { kind: "moi", text: "Khi giao lại đơn, bảng chọn người ghi rõ ai đã từ chối chính đơn đó, lúc nào, lý do gì." },
    ],
  },
  {
    // Vá bản 2.25 (người kiểm độc lập 19/10): đường «Đã giao» / màn tiền của đơn và kiểm định kỳ bỏ rơi số khách theo loại nên đơn đại lý dùng mức theo loại khách sẽ lỗi. KHÔNG migration.
    // Số 2.26 là số TẠM (main đang ở 2.25) — phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.26",
    date: "2026-10-19",
    items: [
      { kind: "sua", text: "Đơn đại lý tính hoa hồng theo mức riêng từng loại khách (người lớn, trẻ em, người cao tuổi) nay bấm Đã giao và mở màn tiền được bình thường." },
    ],
  },
  {
    // ADR-0133 chiết khấu «mỗi khách» tách theo loại khách (migration 0116). CÓ migration ⇒ cần npm run trien-khai sau day-len.
    // Bản 2.25 đã lên production 2026-10-19 21:12 giờ VN.
    version: "2.25",
    date: "2026-10-19",
    items: [
      { kind: "moi", text: "Hoa hồng đối tác: khai số tiền mỗi khách riêng cho người lớn, trẻ em, người cao tuổi (phải điền, không trả thì gõ 0); em bé không tính." },
      { kind: "doi", text: "Đơn đã xác nhận giữ nguyên mức đã chụp lúc xác nhận; sửa số khách sau đó thì hoa hồng tính lại theo đúng mức ấy." },
    ],
  },
  {
    // Sổ đại lý đợt 2 (đặc tả docs/superpowers/specs/2026-10-18-so-dai-ly-dot-2/README.md; ADR-0132, ADR-0079, ADR-0078): đơn có người hưởng hoa hồng đi tới «Đã giao»,
    // khách trả cho đại lý / tại quầy nhà cung cấp chờ Kế toán, Chụp bù mức, biên nhận chia phần, trần giảm giá theo hoa hồng. Hai migration (0112, 0113 — số tạm).
    // Số 2.24 là số TẠM (kiểm lại 2026-10-19 17:50 ở Task 14: main đã dùng 2.22 — commit 01e46f33, thẻ gập «Đã duyệt đặt gấp» —, nhánh worktree-xac-nhan-don
    // giữ 2.23 — đã lên main 7dfd642a, gộp vào nhánh này 2026-10-19 nên 2.24 vẫn là số kế tiếp; trước đó nhánh này ghi 2.22, Ruling R-127) — phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.24",
    date: "2026-10-19",
    items: [
      { kind: "moi", text: "Đơn đặt qua đại lý nay bấm được Đã giao – đã thu đủ; khi đó Nền tảng tự ghi hoa hồng của đại lý và tiền phải trả nhà cung cấp." },
      { kind: "moi", text: "Ghi khoản thu: thêm lựa chọn Khách trả cho đại lý và Khách trả tại quầy nhà cung cấp. Khoản này chờ Kế toán bấm Bên kia đã nhận rồi đơn mới Đã giao được." },
      { kind: "moi", text: "Kế toán: Trang chủ có khối Chờ đối chiếu; trang Chụp bù mức (menu Thiết lập) cho đơn xác nhận trước khi có bảng mức." },
      { kind: "moi", text: "Biên nhận gửi khách chia phần theo người bán: phần Tour Đảo và phần trả tại quầy nhà cung cấp." },
      { kind: "doi", text: "Đơn có người hưởng hoa hồng: giảm giá tối đa bằng hoa hồng của đơn. Tài khoản đối tác được hưởng giảm được tới mức hoa hồng của đơn mình." },
    ],
  },
  {
    // Bước Xác nhận đơn — Đợt 1 (ADR-0134, migration 0115; nhánh worktree-xac-nhan-don): mỗi dịch vụ bắt buộc chọn Đón / Không đón trước khi xác nhận (máy chủ 409
    // pickup_choice_required), khung giờ đón chọn sẵn hoặc Giờ khác, câu lưu ý giờ đón thực tế. CÓ migration ⇒ cần npm run trien-khai sau day-len.
    // Số 2.23 là số TẠM (đầu mảng hiện tại 2.22 tạm) — phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.23",
    date: "2026-10-19",
    items: [
      { kind: "doi", text: "Lập đơn: mỗi dịch vụ phải chọn Đón hoặc Không đón. Đơn nháp chưa chọn vẫn lưu được, nhưng phải chọn xong cho mọi dịch vụ thì mới xác nhận được đơn." },
      { kind: "moi", text: "Khi chọn Đón, chọn nhanh một khung giờ đón có sẵn (ví dụ 07:30 – 08:00), hoặc bấm Giờ khác để tự nhập giờ đón." },
      { kind: "moi", text: "Dưới hàng khung giờ có câu lưu ý: giờ đón thực tế có thể điều chỉnh cho phù hợp tình hình hoạt động." },
    ],
  },
  {
    // Nợ nhỏ cuối của màn Tạo đơn thiết kế lại (Việc 14, 19/10): dòng gập của thẻ ghi «Đã duyệt đặt gấp» khi chặng đã được duyệt. KHÔNG migration, không đổi thân gửi.
    // Cùng đợt có công cụ dọn máy `npm run don-may` và bộ bọc Chrome tự đóng — công cụ của nhà phát triển, không hiện cho người dùng nên không ghi ở đây.
    // Số 2.22 là số TẠM (production báo 2.21; kiểm main ngày 19/10: chưa dùng 2.22) — phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md).
    version: "2.22",
    date: "2026-10-19",
    items: [
      { kind: "moi", text: "Màn Tạo đơn: thẻ dịch vụ đã gập nay ghi rõ Đã duyệt đặt gấp khi chặng đưa đón đã được duyệt, nên không cần mở thẻ ra mới biết." },
    ],
  },
  {
    // Vòng sửa sau khi màn Tạo đơn mới lên production (Việc 12, chủ dự án báo 19/10 bằng tài khoản Đối tác trên Safari): nhãn nổi đè chữ ở hai ô chọn của khối Thanh toán
    // (lỗi riêng của Safari / iPhone, có từ khi có nhãn nổi 13/10); thẻ gập của dịch vụ không có chặng nêu "Không đưa đón". KHÔNG migration, không đổi thân gửi lên máy chủ.
    // Số 2.21 là số TẠM (production báo 2.20 qua GET /api/auth/config ngày 19/10; kiểm git trên main, mọi nhánh và mọi worktree: chưa nơi nào dùng 2.21) — phiên phát hành
    // kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.21",
    date: "2026-10-19",
    items: [
      { kind: "sua", text: "Màn Tạo đơn trên Safari và iPhone: tên ô Hình thức, Người thu tiền không còn đè lên chữ đã chọn; hai ô cao bằng ô bên cạnh." },
      { kind: "sua", text: "Thẻ dịch vụ gập lại nay ghi rõ Không đưa đón khi dịch vụ chưa có chặng đưa đón, để biết là chưa nhập chứ không bị ẩn." },
    ],
  },
  {
    // Màn Tạo đơn thiết kế lại (đặc tả docs/superpowers/specs/2026-10-18-tao-don-thiet-ke-lai/DAC-TA.md, việc 1–9). KHÔNG migration, không đổi thân gửi lên máy chủ.
    // Số 2.20 là số TẠM (main có 2.19 tạm; kiểm 2026-10-19 bằng git trên main, mọi nhánh và mọi worktree: chưa nơi nào dùng 2.20): phiên phát hành kiểm lại
    // cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.20",
    date: "2026-10-19",
    items: [
      { kind: "doi", text: "Màn Tạo đơn mới: chọn dịch vụ bằng hàng nhóm cuộn ngang và khung danh sách luôn mở; chạm một dòng là thêm, dòng hiện ✓ đã thêm." },
      { kind: "doi", text: "Thẻ dịch vụ gập thành một dòng (tên, số khách, giờ đón, thành tiền), mỗi lúc chỉ mở một thẻ; xoá dịch vụ bằng nút thùng rác." },
      { kind: "doi", text: "Số khách xếp hai cột, mỗi loại khách ghi giá; dòng tiền ghi rõ, ví dụ 2 người lớn × 1.350.000 = 2.700.000." },
      { kind: "doi", text: "Đưa đón chỉ còn một ô Nơi đón và một ô Nơi trả: gõ để chọn điểm có sẵn hoặc ghi địa chỉ tự do." },
      { kind: "doi", text: "Khối khách có công tắc Đơn của (Khách lẻ hoặc Qua đối tác), bảng Đổi khách ở trang đơn cũng vậy; gõ số điện thoại của đối tác sẽ được nhắc." },
      { kind: "doi", text: "Tổng tiền nằm ở thanh dưới cùng, chạm để xem chi tiết; lỗi khi lưu hiện ngay trên nút Lưu. Hình thức, Người thu tiền chỉ hiện khi có trả trước." },
    ],
  },
  {
    // ADR-0130 (rà soát ngôn ngữ giao diện, lượt 1 + lượt 2 — hồ sơ docs/superpowers/specs/2026-10-18-ra-soat-ngon-ngu-luot-2.md): đổi chữ hiện cho người dùng,
    // dấu trừ trên dòng huỷ khoản thu, hai lỗi nút thẻ Thanh toán, ô hạn chốt nhập phút; MỘT migration 0111 (chỉ đổi hai nhãn luật chuyển khách). Số 2.19 là số TẠM
    // (= 2.18 của main + 1, kiểm 2026-10-19 bằng git): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0). Ngày là ngày dự kiến.
    version: "2.19",
    date: "2026-10-19",
    items: [
      { kind: "doi", text: "Trang đơn, khối Thanh toán: «Ghi lần thu» nay là «Ghi khoản thu»; «Thay lần thu» nay là «Sửa khoản thu đã ghi»; nút «Đảo» nay là «Huỷ khoản thu»." },
      { kind: "doi", text: "Khoản thu đã huỷ ghi «(đã huỷ)»; dòng huỷ hiện số có dấu trừ để không bị đọc thành khách trả thêm một lần." },
      { kind: "doi", text: "Chi phí xe thuê: nút «Đảo dòng» nay là «Huỷ dòng». Trong hộp huỷ đơn, nút «Giữ đơn» nay là «Không huỷ»." },
      { kind: "doi", text: "Đổi tên cho dễ hiểu: «chặng» thành «lượt đưa đón», «mốc tối thiểu» thành «hạn chốt», «xuất bến» thành «cho xe chạy»." },
      { kind: "doi", text: "«Vai» nay là «vai trò»; «phiên đăng nhập» nay là «máy đang đăng nhập»." },
      { kind: "doi", text: "Tiền: ô chọn ai cầm tiền nay thống nhất là «Người thu tiền»; tiền nhân viên đang cầm của công ty nay ghi «chưa nộp về công ty»." },
      { kind: "sua", text: "Khối Thanh toán: khoản đang chờ Kế toán xác nhận không còn nút «Sửa khoản thu đã ghi»; khoản tiền mặt không còn bị hỏi «vào tài khoản?»." },
      { kind: "doi", text: "Chính sách điều phối: ô hạn chốt của Quản trị hệ thống nay nhập theo phút như của Quản trị; gợi ý ghi rõ đơn tính trước giờ đón, xếp xe trước giờ xe chạy." },
    ],
  },
  {
    // ADR-0131 (thu hẹp quyền đọc nhật ký): lịch sử đơn và thông báo về đơn bỏ tên người làm với mọi người trừ Toàn quyền. Không migration. Số 2.18 là số TẠM
    // (= 2.17 + 1, kiểm 2026-10-18): phiên phát hành kiểm lại số ở bước A.0 của docs/HANDOFF-N1.md. Ngày là ngày dự kiến.
    version: "2.18",
    date: "2026-10-18",
    items: [
      { kind: "doi", text: "Khối Lịch sử của đơn và các thông báo về đơn không còn ghi tên người đã làm; chỉ tài khoản Quản trị hệ thống xem được đầy đủ ai làm gì." },
    ],
  },
  {
    // Sửa B-01 (rà soát trước launch): tin «giao đơn» gửi tới chính người được giao không còn đọc «cho người khác phụ trách». Chỉ đổi chữ, không migration, không cần
    // đổi dữ liệu. Số 2.17 là số TẠM (= production 2.16 + 1, kiểm 2026-10-18): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md).
    // Ngày là ngày dự kiến.
    version: "2.17",
    date: "2026-10-18",
    items: [
      { kind: "sua", text: "Khi được giao đơn, bạn đọc «… giao đơn … cho bạn phụ trách» (trên chuông và trên màn hình khoá), không còn đọc «cho người khác phụ trách» như trước." },
    ],
  },
  {
    // Gói 2 hồ sơ riêng tư, lát H-5 (ADR-0126): yêu cầu xoá dữ liệu cá nhân + Quản trị xem trước / thực hiện (ẩn danh hoá) + danh sách ảnh giấy tờ hết lý do giữ + ẩn danh phiên cũ;
    // migration 0108 (đã áp trên production cùng lần 2.16 — d1 migrations list --remote, kiểm 2026-10-18). Chính sách riêng tư KHÔNG đăng trên production
    // cho tới khi luật sư duyệt chữ và chủ nhập số ngày hợp pháp (docs/HANDOFF-N1.md).
    // Số 2.16 đã là số CHÍNH THỨC: production chạy 2.16 (GET /api/auth/config, kiểm 2026-10-17). Không đổi số.
    version: "2.16",
    date: "2026-10-17",
    items: [
      { kind: "moi", text: "Bạn có thể gửi yêu cầu xoá dữ liệu cá nhân của mình ở Tôi → Hồ sơ của tôi." },
      { kind: "moi", text: "Quản trị xem trước rồi thực hiện yêu cầu xoá: giấy tờ, địa chỉ, ngày sinh, liên hệ, thông tin máy đăng nhập được xoá; phần phải giữ được liệt kê rõ." },
      { kind: "moi", text: "Danh bạ có danh sách ảnh giấy tờ đã hết lý do giữ để người có quyền bấm xoá." },
    ],
  },
  {
    // Gói 2 hồ sơ riêng tư, lát H-4 (ADR-0125): Hàng chờ xác minh ở trang Quản lý tài khoản + luật tách nhiệm vụ; migration 0107 (đã áp trên production cùng lần 2.16,
    // kiểm 2026-10-18; nhánh vé hỗ trợ giữ 0106). Tự khai vẫn chỉ bật khi Toàn quyền đăng chính sách; chấp nhận phiếu giấy tờ chưa có (chưa có ảnh).
    // Số 2.15 đã là số CHÍNH THỨC (lên production cùng lần phát hành chạy 2.16, kiểm 2026-10-17). Không đổi số.
    version: "2.15",
    date: "2026-10-17",
    items: [
      { kind: "moi", text: "Quản trị và Nhân sự có Hàng chờ xác minh ở trang Quản lý tài khoản: xem thông tin người dùng tự khai, chấp nhận nguyên văn hoặc từ chối kèm lý do." },
      { kind: "doi", text: "Người đã tạo tài khoản hoặc từng hỗ trợ đăng nhập cho người đó không xác minh được phiếu của họ." },
    ],
  },
  {
    // Gói 2 hồ sơ riêng tư, lát H-3 (ADR-0124, ADR-0126 đ1): khối "Hồ sơ của tôi" ở trang Tôi, chính sách riêng tư + đồng ý, phiếu tự khai (chưa có xác minh — lát H-4);
    // migration 0105. CÓ migration — cần trien-khai sau day-len. TỰ KHAI CHỈ BẬT KHI TOÀN QUYỀN ĐĂNG CHÍNH SÁCH (không gieo bản nào — ruling Q1).
    // Số 2.14 đã là số CHÍNH THỨC (lên production cùng lần phát hành chạy 2.16, kiểm 2026-10-17). Không đổi số.
    version: "2.14",
    date: "2026-10-17",
    items: [
      { kind: "moi", text: "Trang Tôi có mục Hồ sơ của tôi: xem thông tin của mình, đọc chính sách riêng tư và gửi ngày sinh, địa chỉ, giấy tờ để được xác minh." },
      { kind: "doi", text: "Thông tin bạn gửi chỉ được dùng sau khi người khác xác minh; chưa có chính sách riêng tư thì chưa gửi được." },
    ],
  },
  {
    // Gói 2 hồ sơ riêng tư, lát H-2 (ADR-0123): kho tệp hồ sơ R2, route tải / mở ảnh giấy tờ chỉ Toàn quyền, hàng chờ xoá, gộp mang ảnh;
    // migration 0104. CÓ migration + CHỦ PHẢI TẠO KHO R2 TRƯỚC (docs/HANDOFF-N1.md; cổng 1e của trien-khai dừng nếu chưa có). Chưa có màn hình.
    // Số 2.13 đã là số CHÍNH THỨC (lên production cùng 2.12 và các mục sau trong một lần phát hành, kiểm 2026-10-17). Không đổi số.
    version: "2.13",
    date: "2026-10-17",
    items: [
      { kind: "doi", text: "Nền tảng đã có chỗ cất ảnh chụp giấy tờ (căn cước, bằng lái): chỉ Quản trị hệ thống tải lên và mở xem, mỗi lần mở đều được ghi lại." },
      { kind: "doi", text: "Chưa có màn hình tải hay xem ảnh nên người dùng chưa thấy gì thay đổi." },
    ],
  },
  {
    // Gói 2 hồ sơ riêng tư, lát H-0 + H-1 (Hiến chương 5.20; ADR-0122, ADR-0126 đ1): hạng dữ liệu cá nhân cho mọi cột; migration 0103 thêm ngày sinh, liên hệ địa chỉ,
    // giấy tờ tổ chức, sổ xác minh, chính sách riêng tư + đồng ý (chưa có màn nhập). CÓ migration — cần trien-khai sau day-len.
    // Số 2.12 đã là số CHÍNH THỨC (lên production cùng lần phát hành chạy 2.16, kiểm 2026-10-17). Không đổi số.
    version: "2.12",
    date: "2026-10-17",
    items: [
      { kind: "doi", text: "Danh bạ: ngày sinh, địa chỉ cá nhân chỉ Quản trị, Quản trị hệ thống và chính người đó xem được. Bán hàng, Kế toán không thấy; tìm theo số địa chỉ cũng không ra." },
      { kind: "doi", text: "Nền tảng đã có chỗ lưu giấy phép công ty đối tác và kết quả xác minh hồ sơ, nhưng chưa có màn hình nhập nên chưa có gì cho người dùng thấy." },
    ],
  },
  {
    // Sổ vàng vận chuyển (ADR-0128, ADR-0129): mốc ra lệnh Quản trị tự đặt, xe riêng không ghép khách lẻ, thêm khách thiếu chỗ giữ nguyên xe, tài xế công ty lái xe thuê.
    // Có thay đổi cơ sở dữ liệu (migration 0109 viết lại hai trigger) — cần trien-khai sau day-len. Số 2.11 = production 2.10 + 1 (kiểm 2026-10-17).
    version: "2.11",
    date: "2026-10-17",
    items: [
      { kind: "moi", text: "Quản trị tự đặt được mốc ra lệnh và mức cảnh báo sát mốc (tính bằng phút) trong Chính sách điều phối; các cài đặt khác của trang vẫn chỉ Quản trị hệ thống." },
      { kind: "doi", text: "Xe riêng không bao giờ ghép thêm khách lẻ: bị chặn cả khi điều chỉnh khẩn cấp hay phá lệ. Riêng đơn đòi số chỗ tối thiểu thì Quản trị vẫn phá lệ được như trước." },
      { kind: "doi", text: "Đơn tăng thêm khách mà xe không đủ chỗ cho cả phần tăng thì máy không thêm ghế nào, giữ nguyên xe và báo người xếp xe; đơn vẫn lưu số khách mới." },
      { kind: "moi", text: "Tài xế công ty được lái xe nhà xe thuê khi đủ hạng bằng; chuyến hiện cảnh báo «chéo xe – tài xế». Tài xế nhà xe vẫn không lái xe công ty hay xe nhà xe khác." },
      { kind: "sua", text: "Các hướng dẫn và trợ lý Mai nói «mốc ra lệnh» thay vì ghi cứng 6 giờ, vì mốc nay do Quản trị đặt." },
    ],
  },
  {
    // Vé hỗ trợ đợt 2a (ADR-0127): khung trò chuyện tự làm mới, mức ưu tiên, đơn liên quan, Trưởng nhóm giao việc. Có thay đổi cơ sở dữ liệu (migration 0106 thêm
    // ba cột ở phiếu) — cần trien-khai sau day-len. Số 2.10 là số TẠM (= main / production 2.9 + 1, kiểm 2026-10-17; đã nhập main có mục 2.9):
    // phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.10",
    date: "2026-10-17",
    items: [
      { kind: "moi", text: "Trong một yêu cầu hỗ trợ, tin trả lời mới tự hiện sau vài giây khi trang đang mở, không cần tải lại; chữ bạn đang gõ vẫn giữ nguyên." },
      { kind: "moi", text: "Khi gửi yêu cầu, bạn chọn được một đơn do chính mình lập ở ô Đơn liên quan; người xử lý thấy mã đơn; ai có quyền xem đơn đó thì bấm mở được." },
      { kind: "moi", text: "Người xử lý đặt mức ưu tiên Thường, Cao hoặc Khẩn; hàng đợi nhóm xếp Khẩn lên đầu. Người gửi thấy mức nhưng không đổi được." },
      { kind: "moi", text: "Trưởng nhóm hỗ trợ có nút Giao cho người khác để chọn thành viên trong nhóm nhận yêu cầu." },
    ],
  },
  {
    // Sửa hiển thị Góp ý ở Trang chủ (chỉ giao diện và cách đếm, KHÔNG đổi cơ sở dữ liệu, không migration).
    // Số 2.9 là số TẠM (= main 2.8 + 1, kiểm 2026-10-16): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.9",
    date: "2026-10-16",
    items: [
      { kind: "sua", text: "Trang chủ của Quản trị: dòng \"góp ý mới chưa trả lời\" chỉ có một phiếu thì bấm vào mở thẳng phiếu đó, không còn mở danh sách chung." },
      { kind: "sua", text: "Chấm đếm Góp ý (thanh bên và thẻ \"Góp ý chờ xử lý\") không còn đếm phiếu đã xong hoặc đã từ chối; người gửi trả lời lại thì phiếu được đếm lại." },
    ],
  },
  {
    // Dòng giải thích ở trang Tôi → Bảo mật đăng nhập khi không có lựa chọn Email (chủ dự án 2026-10-16: Toàn quyền không thấy Email, tưởng là lỗi). Không migration.
    // Số 2.8 là số TẠM (= main 2.7 + 1, kiểm 2026-10-16: main 476099d3): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md).
    version: "2.8",
    date: "2026-10-16",
    items: [
      { kind: "sua", text: "Trang Tôi, mục Bảo mật đăng nhập: tài khoản Quản trị, Quản trị hệ thống, Kế toán nay có dòng giải thích vì sao không có lựa chọn nhận mã qua email." },
    ],
  },
  {
    // Mã đăng nhập qua email (ADR-0074 Phần C). Có thay đổi cơ sở dữ liệu (migration 0102 thêm bảng mã email) — cần trien-khai sau day-len. Gửi thư dùng binding
    // EMAIL + bí mật FEEDBACK_MAIL_FROM đã có (chủ xác nhận; gửi thật chưa thử — docs/HANDOFF-N1.md).
    // Số 2.7 là số TẠM (= main 2.6 «thẻ góp ý chưa trả lời» + 1, kiểm 2026-10-16: main 238f740a): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của
    // docs/HANDOFF-N1.md) — người thi công KHÔNG tự chốt số. Ngày là ngày dự kiến.
    version: "2.7",
    date: "2026-10-16",
    items: [
      { kind: "moi", text: "Có thể nhận mã đăng nhập qua email thay cho ứng dụng xác thực (không áp cho Quản trị, Quản trị hệ thống, Kế toán). Bật ở trang Tôi, mục Bảo mật đăng nhập." },
      { kind: "moi", text: "Khi đăng nhập bằng PIN trên máy lạ, bấm \"Gửi mã qua email\" rồi nhập mã 6 số trong thư. Mã dùng được 10 phút; thư thật không bao giờ có liên kết." },
    ],
  },
  {
    // Thẻ «góp ý mới chưa trả lời» ở Trang chủ không còn đếm phiếu đã có người trả lời công khai (chủ dự án 2026-10-16). Không migration. Số tạm.
    version: "2.6",
    date: "2026-10-16",
    items: [
      { kind: "sua", text: "Thẻ «góp ý mới chưa trả lời» ở Trang chủ không còn đếm những yêu cầu đã được trả lời." },
    ],
  },
  {
    // Bảo mật hai lớp bằng ứng dụng xác thực (ADR-0074 Phần B). Có thay đổi cơ sở dữ liệu (migration 0101) — cần trien-khai sau day-len; chủ đặt bí mật
    // MFA_ENCRYPTION_KEY TRƯỚC khi triển khai (docs/HANDOFF-N1.md). Ân hạn 14 ngày tính từ lúc migration áp.
    // Số 2.5 là số TẠM (= main 2.4 «Mức TA» + 1, kiểm 2026-10-16): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "2.5",
    date: "2026-10-16",
    items: [
      { kind: "moi", text: "Bảo mật hai lớp: đăng nhập bằng PIN trên máy lạ sẽ hỏi thêm mã 6 số từ ứng dụng xác thực (Google Authenticator) trên điện thoại của bạn." },
      { kind: "moi", text: "Nhân viên nội bộ có 14 ngày để bật ở trang Tôi, mục Bảo mật đăng nhập. Mất điện thoại thì dùng mã dự phòng hoặc nhờ Quản trị tắt giúp." },
    ],
  },
  {
    // Mức TA dùng chung (ADR-0117 lần 2; chủ duyệt lần 2 bằng lời trong chat 2026-10-14): bộ hoa hồng có tên, gắn loại đối tác vào mức theo ngày; chọn mức thêm bậc 7–9.
    // Có thay đổi cơ sở dữ liệu (migration 0096 thêm hai bảng, 0097 dựng lại bảng mức hoa hồng) — cần npm run trien-khai sau day-len (Task 7 của kế hoạch, chủ tự chạy).
    // Số 2.4 là số TẠM (= main 2.3 «Trợ lý» + 1, kiểm 2026-10-16: main 4ac66bc1): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md) —
    // người thi công KHÔNG tự chốt số. Ngày là ngày dự kiến.
    version: "2.4",
    date: "2026-10-16",
    items: [
      { kind: "moi", text: "Trang Hoa hồng đối tác có thêm khối Mức TA: Kế toán đặt tên mức (ví dụ Đại lý cấp 1), thêm dòng hoa hồng cho mức, rồi gắn loại đối tác vào mức từ một ngày." },
      { kind: "moi", text: "Đối tác mang loại đã gắn mức được tính hoa hồng theo mức đó khi đơn được xác nhận. Mức riêng của đối tác hay của loại vẫn được ưu tiên hơn mức TA." },
      { kind: "moi", text: "Gắn mức cho loại còn mức riêng: Nền tảng hiện khung vàng liệt kê các dòng riêng đó, không chặn. Đóng các dòng riêng nếu muốn dùng mức TA." },
      { kind: "moi", text: "Thử tra cho biết mức TA nào đang áp, kèm tên mức." },
      { kind: "doi", text: "Đổi mức hay sửa số của mức không làm đổi hoa hồng đơn đã xác nhận. Mỗi loại một mức trong một ngày: muốn đổi từ hôm nay thì kết thúc gắn cũ tới hôm qua." },
    ],
  },
  {
    // Đổi tên nút nổi và khung của trợ lý AI từ «Hỗ trợ» thành «Trợ lý» để khỏi trùng mục menu Hỗ trợ (chủ dự án 2026-10-15). Không migration. Số tạm.
    version: "2.3",
    date: "2026-10-16",
    items: [
      { kind: "doi", text: "Nút nổi và khung hỏi đáp của trợ lý đổi tên từ «Hỗ trợ» thành «Trợ lý», để khỏi nhầm với mục Hỗ trợ ở menu." },
    ],
  },
  {
    // Khoản chuyển khoản «Công ty thu» không tạo nợ cho người khai + Kế toán duyệt chuyển tiền sang đơn khác + đổi chữ «cọc» thành «Thu trước» (ADR-0120 của dòng sổ tiền, chủ duyệt 14/10: «duyệt cả hai theo khuyến nghị»).
    // Có thay đổi cơ sở dữ liệu (migration 0099) — cần trien-khai sau day-len.
    // Số 2.2 là số TẠM (= main 2.1 của Vé hỗ trợ + 1, 2026-10-16; chủ chọn cho mục này vào main trước nhánh đưa đón): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md) — người thi công KHÔNG tự chốt số. Ngày là ngày dự kiến.
    version: "2.2",
    date: "2026-10-16",
    items: [
      { kind: "doi", text: "Hướng dẫn viên khai \"Công ty thu\" bằng chuyển khoản thì không bị tính nợ phần đó; khoản hiện \"đang đối chiếu\" tới khi Kế toán bấm \"Công ty đã nhận\"." },
      { kind: "doi", text: "Đơn còn khoản chuyển khoản đang đối chiếu thì chưa bấm được \"Đã giao – đã thu đủ\". Tiền mặt khai \"Công ty thu\" vẫn tính vào nợ người khai như trước." },
      { kind: "moi", text: "Khoản đang đối chiếu quá 3 ngày được nhắc đỏ cho Kế toán ở trang đơn và Trang chủ." },
      { kind: "moi", text: "Kế toán duyệt được chuyển tiền thu trước sang đơn mới. Duyệt hoàn tiền cho khách vẫn chỉ Quản trị và Quản trị hệ thống; người duyệt phải khác người ghi chuyển." },
      { kind: "doi", text: "Chữ \"cọc\" trên màn hình nhân viên đổi thành \"Thu trước\"; bản xác nhận gửi khách giữ nguyên." },
    ],
  },
  {
    // Vé hỗ trợ đợt 1 (ADR-0119): nhóm hỗ trợ, hàng đợi nhóm, nhận việc, chuyển nhóm, quản lý nhóm; menu «Góp ý / Báo lỗi» đổi thành «Hỗ trợ».
    // Có thay đổi cơ sở dữ liệu (migration 0100) — cần trien-khai sau day-len.
    // Số 2.1 là số TẠM (= main 2.0 + 1, lúc gộp main fc533d49 ngày 2026-10-15; trước đó nhánh dùng 1.97 tạm, nay main đã chiếm 1.97 và 2.0): phiên phát hành
    // kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md) — người thi công KHÔNG tự chốt số. Ngày là ngày dự kiến.
    version: "2.1",
    date: "2026-10-16",
    items: [
      { kind: "doi", text: "Mục Góp ý / Báo lỗi đổi tên thành Hỗ trợ. Khi gửi yêu cầu, bạn chọn nhóm nhận: Kỹ thuật, Kế toán, Nhân sự hoặc Điều hành." },
      { kind: "moi", text: "Thành viên nhóm hỗ trợ có tab Hàng đợi nhóm: xem yêu cầu gửi tới nhóm mình, lọc Của tôi hoặc Chưa ai nhận, bấm Nhận việc rồi đổi trạng thái." },
      { kind: "moi", text: "Trưởng nhóm chuyển được yêu cầu sang nhóm khác, kèm lý do. Nhóm mới không đọc ghi chú nội bộ của nhóm cũ." },
      { kind: "moi", text: "Người phụ trách hệ thống có tab Quản lý nhóm: tạo nhóm, ngưng nhóm, thêm hoặc gỡ thành viên, chọn Trưởng nhóm." },
      { kind: "doi", text: "Yêu cầu chỉ người gửi, nhóm nhận và người phụ trách hệ thống đọc được. Yêu cầu gửi Kế toán hoặc Nhân sự không hiện tiêu đề trong thư báo." },
    ],
  },
  {
    // Sửa chữ nút thẻ «Đơn nháp» ở Trang chủ (chủ chốt 2026-10-16, DAC-TA §10.7). Không migration, không đổi quyền ở máy chủ.
    // Số 2.0 do chủ dự án chốt (2026-10-16, «cho lên bản 2.0»), đánh dấu menu mới theo việc. Ngày là ngày dự kiến.
    version: "2.0",
    date: "2026-10-16",
    items: [
      { kind: "doi", text: "Trang chủ: thẻ Đơn nháp chỉ Quản trị có nút Xác nhận đơn, vai khác có nút Xem đơn nháp." },
    ],
  },
  {
    // Menu máy tính theo việc + khối Việc của bạn ở Trang chủ (chủ chọn bản dựng 14/10; đặc tả docs/superpowers/specs/2026-10-14-menu-may-tinh-viec-cua-ban/DAC-TA.md). Không migration, không đổi quyền.
    // Số 1.97 là số TẠM (= main 1.96 + 1, 2026-10-15): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md) — người thi công KHÔNG tự chốt số. Ngày là ngày dự kiến.
    version: "1.97",
    date: "2026-10-15",
    items: [
      { kind: "doi", text: "Menu bên trái trên máy tính gọn hơn, xếp theo việc: việc hằng ngày ở đầu, rồi Vận chuyển, Tiền; các mục cài đặt gom vào Thiết lập, bấm để mở hoặc thu gọn." },
      { kind: "moi", text: "Trang chủ trên máy tính có khối Việc của bạn: mỗi thẻ cho biết có bao nhiêu việc đang chờ (đơn nháp, đơn còn thiếu tiền, chuyến hôm nay…) kèm nút làm ngay." },
      { kind: "doi", text: "Xe & giấy tờ, Giá & chi phí mỗi mục gộp nhiều trang; mở ra thì đầu trang có dải nút chuyển nhanh sang trang cùng nhóm." },
      { kind: "doi", text: "Hoa hồng đối tác và Người bán dịch vụ chuyển vào nhóm Thiết lập; Điều chỉnh công nợ và Khoá sổ tháng nằm ở nhóm Tiền." },
      { kind: "moi", text: "Hướng dẫn viên có mục Đơn hàng trong menu, hiện các đơn mình đang phụ trách." },
    ],
  },
  {
    // Loại đối tác là dữ liệu (ADR-0117 lần 1; chủ duyệt 14/10: «duyệt gắn vai làm ADR-0117»): Kế toán/Quản trị/Toàn quyền thêm, tắt, bật loại đối tác trên màn Hoa hồng đối tác; nhân viên nội bộ không mang loại được hưởng hoa hồng.
    // Có thay đổi cơ sở dữ liệu (migration 0095) — cần trien-khai sau day-len.
    // Số 1.96 là số TẠM (= main 1.95 + 1, 2026-10-14): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md) — người thi công KHÔNG tự chốt số. Ngày là ngày dự kiến.
    version: "1.96",
    date: "2026-10-14",
    items: [
      { kind: "moi", text: "Kế toán thêm loại đối tác mới ngay ở trang Hoa hồng đối tác (ví dụ Nhân viên spa), tắt hoặc bật lại khi cần, rồi đặt mức hoa hồng cho loại đó." },
      { kind: "moi", text: "Quản trị gắn loại đối tác mới cho hồ sơ ở Danh bạ; trong ô chọn công việc, loại mới có thêm chữ \"(đối tác)\"." },
      { kind: "doi", text: "Nhân viên nội bộ không gắn được loại đối tác được hưởng hoa hồng; Nền tảng báo bằng một câu tiếng Việt." },
      { kind: "doi", text: "Loại đã tắt thì không gắn thêm cho hồ sơ nào; đơn đã xác nhận vẫn giữ nguyên hoa hồng đã chụp." },
    ],
  },
  {
    // Tạo đơn bốn bước + đổi chữ "Check-in" thành "Khách có mặt" (chủ duyệt 14/10: «chốt tên "Khách có mặt", làm bản bốn bước»); chỉ đổi cách bày và chữ hiện, không migration, dữ liệu gửi máy chủ giữ nguyên.
    // Số 1.95 là số TẠM (= main 1.94 + 1, 2026-10-14): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md) — người thi công KHÔNG tự chốt số. Ngày là ngày dự kiến.
    version: "1.95",
    date: "2026-10-14",
    items: [
      { kind: "doi", text: "Màn Tạo đơn chia bốn bước trên một trang: Khách, Dịch vụ, Thanh toán, Phụ trách. Thanh tiến độ ở đầu trang luôn dính; chạm tên bước để nhảy tới." },
      { kind: "doi", text: "Bước nào đủ thông tin thì hiện dấu ✓ trên thanh tiến độ; bước bạn đang xem được tô đậm." },
      { kind: "doi", text: "Thông tin khách hàng lên đầu trang, ngay dưới ngày khởi hành." },
      { kind: "doi", text: "Email, ghi chú khách, xe riêng, số chỗ tối thiểu gom vào nút \"Thêm chi tiết\"; đã có chữ hoặc lưu báo lỗi ở đó thì khối tự mở. Số hiệu chuyến bay vẫn hiện sẵn." },
      { kind: "doi", text: "Chặng đưa đón đã đủ giờ và nơi đón gập thành một dòng tóm tắt; chạm dòng đó để sửa." },
      { kind: "sua", text: "Bấm Tab hay Shift+Tab trên màn Tạo đơn: thanh tiến độ không còn che ô đang chọn. Chấm bước vừa bấm giữ được tô khi trang không cuộn thêm." },
      { kind: "doi", text: "Chữ \"Check-in\" đổi thành \"Khách có mặt\" ở ô nhập, trang đơn, Việc của tôi, tin báo đổi đơn và bản xác nhận gửi khách." },
      { kind: "doi", text: "Bản xác nhận gửi khách: dòng \"Đón khách\" thành \"Xe đón khách\", dòng \"Check-in\" thành \"Khách có mặt\"." },
      { kind: "doi", text: "Ô ngày khách có mặt chỉ hiện khi khác ngày khởi hành hoặc khi bấm \"Có mặt khác ngày\"." },
    ],
  },
  {
    // Sửa nút Gửi của màn Điều chỉnh công nợ + Trợ giúp theo vai cho màn đó (ADR-0115). Không migration. Số 1.94 = main 1.93 (sửa số khách, ADR-0114) + 1: số TẠM, phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md).
    version: "1.94",
    date: "2026-10-13",
    items: [
      { kind: "sua", text: "Màn Điều chỉnh công nợ: nút Gửi yêu cầu không còn bị khoá xám sau khi gửi xong hoặc bị từ chối; gửi tiếp được ngay, không cần tải lại trang." },
      { kind: "moi", text: "Trợ giúp của Kế toán và Quản trị có thêm hướng dẫn Điều chỉnh công nợ: gửi, rút, duyệt, từ chối, và số dư chỉ đổi sau khi người thứ hai duyệt." },
    ],
  },
  {
    // Sửa số khách (ADR-0114): nhắc khuyến mại khi bớt khách, lịch sử số khách đủ dòng, mỗi đơn có ít nhất một người lớn. Không migration. Số 1.93 là số TẠM (= main 1.92 bản gộp D-1/ADR-0115 + 1, gộp main 277f5983 vào nhánh 2026-10-13): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "1.93",
    date: "2026-10-13",
    items: [
      { kind: "moi", text: "Đơn có giảm giá mà bớt khách: mục Thanh toán hiện thêm một câu màu đỏ nhắc Kế toán xem lại khuyến mại. Số tiền vẫn giữ nguyên, chỉ nhắc." },
      { kind: "moi", text: "Trang đơn có thêm phần Số khách qua các lần sửa, ghi số khách và tạm tính từ lúc xác nhận đến hiện tại. Chỉ hiện khi đơn đã sửa số khách." },
      { kind: "doi", text: "Mỗi đơn cần ít nhất một người lớn đi cùng, kể cả khi lưu nháp, xác nhận hay sửa số khách. Đơn nháp cũ chưa có người lớn thì thêm vào rồi mới lưu được." },
    ],
  },
  {
    // Bản gộp 2026-10-13: vá D-1 (lịch sử đơn của Đối tác theo danh sách cho phép), ADR-0115 đợt 1 (điều chỉnh công nợ cần người thứ hai duyệt, migration 0094) và vá khe «Đã giao» không hoa hồng (BL-HH-DA-GIAO-KHE). Số 1.92 = main 1.91 + 1 (số TẠM; ghép main 298f0c05 vào nhánh 2026-10-13): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "1.92",
    date: "2026-10-13",
    items: [
      { kind: "moi", text: "Điều chỉnh công nợ nay cần người thứ hai duyệt (Quản trị hệ thống, Quản trị hoặc Kế toán, khác người tạo). Có màn Điều chỉnh công nợ và tin báo cho người duyệt." },
      { kind: "doi", text: "Yêu cầu điều chỉnh công nợ không ai quyết sau 7 ngày thì hết hạn; mức tăng nợ tối đa được tính cộng dồn qua các lần điều chỉnh, không tính riêng từng lần." },
      { kind: "sua", text: "Đối tác không còn thấy lý do nội bộ và tên người duyệt trong lịch sử đơn của mình." },
      { kind: "doi", text: "Tài khoản vừa là nhân viên vừa là Đối tác thấy lịch sử đơn rút gọn trên mọi đơn, kể cả đơn không phải của mình." },
      { kind: "sua", text: "Đơn có người hưởng hoa hồng không còn bấm được Đã giao sau khi bên đặt bị đổi vai; Nền tảng tính theo mức hoa hồng đã chụp lúc xác nhận đơn." },
    ],
  },
  {
    // Đợt 1 giao diện Tạo đơn trên điện thoại (bảng việc 13/10: #3, #4, #7, #8, #9 phần ô; gom "Đặt qua đối tác"); chỉ đổi cách vẽ, không migration. Số 1.91 là số TẠM (= nhánh 1.90 + 1, 2026-10-13):
    // chủ / phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md) — người thi công KHÔNG tự chốt số.
    version: "1.91",
    date: "2026-10-13",
    items: [
      { kind: "doi", text: "Màn Tạo đơn gọn hơn trên điện thoại: tên ô nằm ngay trong ô thay vì một dòng riêng phía trên, bớt vài tiêu đề thừa." },
      { kind: "doi", text: "Ô chọn dịch vụ chỉ còn một nút \"Nhóm dịch vụ\" bấm xổ xuống, đánh dấu một hay nhiều nhóm; bỏ các nút lọc khác. Chạm vào ô là hiện cả danh sách." },
      { kind: "doi", text: "Dịch vụ bạn gắn ☆ ở đầu dòng nay được xếp lên trên cùng danh sách, để lần sau chọn cho nhanh." },
      { kind: "doi", text: "Ô \"Ngày đón\" của chặng đưa đón ẩn khi cùng ngày khởi hành. Cần đón khác ngày thì bấm \"Đón khác ngày\"." },
      { kind: "doi", text: "\"Khách tự đặt\" và \"Đặt qua đối tác\" nay là một hàng hai lựa chọn trong khối khách hàng." },
    ],
  },
  {
    // Sửa lỗi ô tìm của danh sách đơn (chữ tìm dài → báo lỗi hệ thống; D1 từ chối mẫu LIKE quá 50 byte). Số 1.90 là số TẠM (= main 1.89 + 1 lúc dựng lại 2026-10-13): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md).
    version: "1.90",
    date: "2026-10-13",
    items: [
      { kind: "sua", text: "Ô tìm ở danh sách đơn không còn báo lỗi hệ thống khi gõ chữ dài, ví dụ cả họ tên khách có dấu. Chữ quá dài thì Nền tảng tìm theo phần đầu." },
      { kind: "sua", text: "Ô tìm ở Danh bạ, Nhật ký, chọn người hưởng khi lập đơn và Lịch sử trợ lý cũng không còn báo lỗi hệ thống khi gõ chữ dài; chữ quá dài thì tìm theo phần đầu." },
    ],
  },
  {
    // Luật giá Thực tập (ADR-0100), không migration. Số 1.89 là số TẠM (= main 1.88 gói Vận chuyển A+C + 1, ghép main 94024872 vào nhánh 2026-10-13): nếu bản khác vào main trước thì đổi sang số kế tiếp (bước A.0 của docs/HANDOFF-N1.md). Ngày là ngày dự kiến.
    version: "1.89",
    date: "2026-10-13",
    items: [
      { kind: "doi", text: "Tài khoản Thực tập chỉ lập và xác nhận được đơn theo giá danh mục, không giảm giá. Cần giá khác thì nhờ nhân viên Bán hàng." },
      { kind: "doi", text: "Ở màn lập đơn, ô đơn giá và ô giảm giá của tài khoản Thực tập chỉ đọc, kèm một dòng giải thích." },
    ],
  },
  {
    // Gói Vận chuyển A + C (ADR-0104 Đ2, 0105, 0109, 0111, 0112, 0113; A4 tài xế nhà xe ngoài; C2 màn tài xế; C3 bảng điều phối), migration 0091–0093.
    // Số 1.88 = main 1.87 + 1 (ghép main 1c471990 vào nhánh gói A+C, 2026-10-12): mục 1.85 cũ của nhánh (chuyển khách giữa hai xe, đã đánh lại số) nằm trong mục này, không nhân đôi.
    version: "1.88",
    date: "2026-10-12",
    items: [
      { kind: "moi", text: "Màn tài xế có hai nút Chỉ đường cho mỗi điểm đón, điểm trả: Google Maps trên mọi máy, Apple Maps trên iPhone, iPad và Mac." },
      { kind: "moi", text: "Tài xế nhà xe ngoài dùng được Nền tảng: xem chuyến của mình, báo bận theo khung giờ và từ chối chuyến khi không nhận được." },
      { kind: "moi", text: "Tài xế không kịp tới một điểm đón có thể nhờ một xe khác cùng ngày đón giúp. Tài xế xe kia bấm Nhận hoặc Không nhận; chưa ai nhận thì khách vẫn ở xe cũ." },
      { kind: "moi", text: "Xe hỏng giữa đường: tài xế, hoặc văn phòng gửi thay, nhờ một xe đang chạy tới nơi gặp nhận cả khách trên xe lẫn khách đang chờ đón." },
      { kind: "moi", text: "Việc chuyển khách vượt số chỗ, sai cam kết xe riêng hoặc khi tắt tự đồng ý sẽ chờ Quản trị duyệt hoặc bác ở màn Đề nghị chuyển khách." },
      { kind: "moi", text: "Màn tài xế có khối Điểm kế tiếp, nút Kết thúc dính đáy màn hình, hỏi lại \"Đã đón N khách\" và đồng hồ chờ khi khách vắng." },
      { kind: "moi", text: "Bảng điều phối chọn được nhiều chặng cùng lúc, lọc chặng, hiện tổng khách chưa xếp và ghế trống, tô màu chuyến theo mức đầy." },
      { kind: "moi", text: "Văn phòng bấm \"Cập nhật khách / điểm theo đơn\" khi xe chưa chạy thì tài xế nhận tin báo ngay." },
      { kind: "doi", text: "Chuyến đã có khách được chuyển sang từ xe khác thì tài xế không bấm Từ chối chuyến được nữa." },
      { kind: "sua", text: "Bớt khách mà giảm giá lớn hơn tiền dịch vụ còn lại thì phải thu về 0 chứ không âm; khoản khách đã trả dư được ghi để hoàn." },
    ],
  },
  {
    // Sổ đại lý đợt 1 (ADR-0077/0078/0080), migration 0090. Số 1.87 là số TẠM (= 1.86 + 1 lúc soạn 2026-10-12): phiên phát hành kiểm lại cho đúng số kế tiếp ở main (bước A.0 của docs/HANDOFF-N1.md).
    version: "1.87",
    date: "2026-10-12",
    items: [
      { kind: "moi", text: "Kế toán đặt mức hoa hồng cho đối tác theo từng dịch vụ hoặc nhóm dịch vụ, và ghi rõ ai bán dịch vụ nào, ở hai mục mới dưới Quản trị." },
      { kind: "moi", text: "Đơn đặt qua đại lý hiện hoa hồng và giá đại lý theo mức đã đặt lúc xác nhận; Kế toán ghi mức riêng cho từng dòng khi chưa có mức." },
      { kind: "moi", text: "Đối tác thấy số tiền hoa hồng của chính mình trên đơn đặt qua mình. Nhân viên lập đơn chọn đại lý ở ô \"Đặt qua đối tác\"." },
      { kind: "moi", text: "Kế toán khoá sổ từng tháng đã qua; từ đó không ghi thêm tiền vào tháng đã khoá, và tháng đã khoá không mở lại được." },
      { kind: "doi", text: "Đơn đặt qua đại lý có hoa hồng chưa bấm được \"Đã giao\" cho tới bản cập nhật sau; hoa hồng vẫn hiện đủ trên đơn." },
    ],
  },
  {
    // QR thanh toán VietQR (ADR-0108) + mã giao dịch ngân hàng bắt buộc (ADR-0092 Đ6), migration 0087–0088. Chủ duyệt nhật ký 2026-10-08. Số 1.86 = main 1.85 + 1.
    version: "1.86",
    date: "2026-10-08",
    items: [
      { kind: "moi", text: "Trang đơn có nút \"QR thanh toán\": khách quét bằng ứng dụng ngân hàng là đúng số tiền và nội dung là mã đơn. Lưu được ảnh mã để gửi khách." },
      { kind: "moi", text: "Bấm \"Khách đã chuyển khoản\" dưới mã QR thì form ghi tiền tự điền sẵn số tiền, hình thức Chuyển khoản và người nhận Công ty." },
      { kind: "moi", text: "Kế toán xác nhận tiền chuyển khoản về công ty phải nhập mã giao dịch và số tiền thực chuyển như sao kê; một khoản chuyển không ghi được hai lần." },
      { kind: "doi", text: "Kế toán và người phụ trách hệ thống không còn ô trả trước ở màn tạo đơn; ghi khoản khách trả trước ở trang đơn, mục Thanh toán." },
    ],
  },
  {
    // Vòng focus của ô số bộ đếm (bị luật focus ô nhập của 1c718023 đè — a2-smoke-form bước 4b). Số 1.85 = main 1.84 + 1.
    version: "1.85",
    date: "2026-10-08",
    items: [
      { kind: "sua", text: "Ô số khách ở bộ đếm (màn tạo và sửa đơn) hiện lại viền đậm khi đang gõ, dễ thấy mình đang sửa ô nào." },
    ],
  },
  {
    // Năm lỗi tiền (TNV-G1 ADR-0089, F-03, TNV-G3 ADR-0088, TNV-G4 + TNV-VP01 ADR-0092), migration 0078–0083. Dựng lại 2026-10-06 lên trên bản 1.83 (Tốc độ đợt 1) đã vào main trước — số đổi thành 1.84 = main 1.83 + 1.
    version: "1.84",
    date: "2026-10-06",
    items: [
      { kind: "moi", text: "Huỷ đơn phải chọn lý do. Đơn huỷ không còn hiện \"còn lại\"; thông báo gửi khách ghi rõ khoản khách đã trả trước và khoản sẽ hoàn." },
      { kind: "moi", text: "Hoàn cọc đơn huỷ đi hai bước: Quản trị duyệt, Kế toán chi. Có thể chuyển tiền đã trả sang đơn mới của cùng khách." },
      { kind: "moi", text: "Kế toán có lệnh \"Thay lần thu\" để sửa lần thu ghi nhầm, kể cả sau Đã giao. Sau Đã giao không còn nút \"Đảo\"." },
      { kind: "doi", text: "Sau Đã giao, hoàn tiền cho khách tạm thời bị chặn tới khi có bước phân định trách nhiệm; báo Quản trị." },
      { kind: "sua", text: "Sổ tiền không còn bị âm hay trừ hai lần: không nộp và xác nhận cùng một khoản, không đảo lần thu đã hoàn, hoàn không quá số người trả đang giữ." },
      { kind: "sua", text: "Tiền của đơn đã xác nhận được khoá chặt; điều chỉnh sổ có giới hạn số tiền và cần lý do ít nhất 10 ký tự." },
    ],
  },
  {
    // Tốc độ đợt 1 (ADR-0102): trang không chờ tệp màu, gói giao diện gọn, quay lại app không tải lại, bớt một chặng chờ mỗi lời gọi, huy hiệu thanh bên nhẹ, Smart Placement. Số 1.83 = main 1.82 + 1.
    version: "1.83",
    date: "2026-10-05",
    items: [
      { kind: "sua", text: "Mở trang và chuyển màn nhanh hơn: trang không còn chờ tải màu giao diện, và mỗi trang nhẹ hơn nhiều nên tải xong sớm hơn." },
      { kind: "sua", text: "Quay lại ứng dụng (đổi tab, mở lại trên điện thoại) không còn tải lại toàn bộ dữ liệu khi kết nối vẫn tốt; để lâu quá 2 phút thì vẫn tải mới." },
      { kind: "sua", text: "Các con số nhỏ ở thanh bên máy tính (đơn chờ xác nhận, dịch vụ lệch giá) nay tải nhẹ hơn nhiều, nên mọi trang bớt chậm." },
      { kind: "doi", text: "Quản trị hệ thống đổi màu giao diện công ty: máy khác sẽ thấy màu mới sau một đến hai lần chuyển trang, không còn thấy ngay." },
    ],
  },
  {
    // Làm nốt phát hiện của báo cáo kiểm tra giao diện 2026-09-23: giờ ở trang Góp ý theo giờ Việt Nam; bài src/gio-viet-nam-web.test.ts canh mọi chỗ định dạng ngày giờ. Số 1.82 = main 1.81 + 1 (nhánh khác nhập trước thì đánh lại số).
    version: "1.82",
    date: "2026-10-05",
    items: [
      { kind: "sua", text: "Giờ hiện ở trang Góp ý nay luôn theo giờ Việt Nam, kể cả khi máy đang đặt múi giờ khác." },
      { kind: "sua", text: "Trang Đăng nhập trên iPhone màn hình cao: thông tin công ty nằm sát đáy màn hình, không còn lơ lửng giữa trang hay bị lẹm mất một phần." },
    ],
  },
  {
    // Vận chuyển Đợt 7 — cam kết "xe riêng" / "xe tối thiểu N chỗ" trên chặng đưa đón (ADR-0056 VK3-A), migration 0077. Số 1.81 = main 1.80 + 1.
    version: "1.81",
    date: "2026-10-05",
    items: [
      { kind: "moi", text: "Chặng đưa đón có thêm hai ô: Xe riêng (không ghép khách khác) và Xe tối thiểu … chỗ. Nhãn XE RIÊNG và ≥ N chỗ hiện trên trang đơn và bảng điều phối." },
      { kind: "moi", text: "Bảng điều phối chặn ghép khách vào xe riêng, hoặc xếp khách vào xe nhỏ hơn số chỗ đã hứa. Quản trị vẫn cho phép được, kèm lý do." },
      { kind: "doi", text: "Chuyến đã được phá lệ cam kết mà sau đó hết vi phạm thì Nền tảng tự bỏ dấu phá lệ; kiểm định kỳ báo chuyến đã chạy trái cam kết mà chưa có phá lệ." },
    ],
  },
  {
    // Vận chuyển Đợt 5 tầng 3 — tài xế bổ sung tên khách (ADR-0052 D5b; chủ duyệt 5/10: chỉ tài xế công ty). Không migration. Số 1.80 = main 1.79 + 1.
    version: "1.80",
    date: "2026-10-05",
    items: [
      { kind: "moi", text: "Tài xế công ty bổ sung tên cho khách chưa có tên, ngay trên màn chuyến trong ngày chạy: hỏi khách, nhập họ tên và năm sinh." },
      { kind: "doi", text: "Chuyến bị giữ vì thiếu tên khách: màn của tài xế công ty chỉ chỗ tự bổ sung tên, không còn chỉ ghi văn phòng lo." },
    ],
  },
  {
    // Vận chuyển Đợt 5 "Xe đang chạy" (ADR-0052 D5), migration 0076. Số 1.79: gộp sau Đợt 4 (1.78, 5/10) — Đợt 4 lên main trước.
    version: "1.79",
    date: "2026-10-05",
    items: [
      { kind: "moi", text: "Xe đang chạy: văn phòng thêm khách của đơn khác vào xe đang chạy. Khách đặt gấp thì thêm ngay; khách khác cần Quản trị phá lệ." },
      { kind: "moi", text: "Văn phòng báo khách huỷ khi xe đang chạy: tài xế thấy giờ báo và lý do, ghế vẫn giữ tới khi tài xế bấm Khách đã huỷ." },
      { kind: "doi", text: "Cập nhật điểm theo đơn dùng được cả khi xe đang chạy, cho khách còn chờ ở điểm xe chưa tới." },
      { kind: "moi", text: "Tài xế đang lái nhận thông báo khi văn phòng thêm khách, báo khách huỷ hoặc đổi điểm đón." },
      { kind: "moi", text: "Trang Xe đang chạy (menu Vận chuyển): mọi xe đang chạy, bấm vào để thêm khách, báo huỷ hay cập nhật điểm." },
      { kind: "moi", text: "Xe hỏng: văn phòng bấm Cứu hộ để kết thúc gián đoạn, rồi thấy ngay khách cần chuyển và xe cùng ngày để xếp sang, hoặc tạo chuyến cứu hộ." },
    ],
  },
  {
    // Vận chuyển Đợt 4 — tiền xe thuê (ADR-0057 T1 + T2, migration 0072, 0073). MỘT mục cho cả đợt (máy chủ + giao diện cùng một bản phát hành — Cần chủ 2 = A).
    // Đánh số: 1.71 → 1.74 (gộp origin/main e0d62688) → 1.78 = main 1.77 + 1 (gộp origin/main ffed6f1c, 5/10). Bốn dòng cuối: phần giao diện G0–G5 (đã thêm 2/10).
    version: "1.78",
    date: "2026-10-05",
    items: [
      { kind: "moi", text: "Kế toán, Quản trị có Bảng giá thuê xe: giá mỗi chuyến của từng nhà xe theo cả tuyến và cỡ xe, có ngày hiệu lực." },
      { kind: "moi", text: "Chuyến xe của nhà xe đối tác có chi phí: máy tự lấy giá trong bảng giá lúc xếp xe; đổi xe, tuyến hoặc ngày chạy thì máy tính lại." },
      { kind: "doi", text: "Chuyến xe thuê chưa có giá thì chưa được xuất bến — Kế toán hoặc Quản trị nhập giá bảng hoặc giá thoả thuận với nhà xe." },
      { kind: "moi", text: "Kế toán, Quản trị điều chỉnh chi phí từng chuyến có lý do và xem bảng kê chi phí xe thuê theo nhà xe." },
      { kind: "moi", text: "Menu Vận chuyển có thêm hai mục Bảng giá thuê xe và Bảng kê chi phí xe (máy tính: thanh bên; điện thoại: trang Tôi)." },
      { kind: "moi", text: "Trang chi tiết chuyến có khối Chi phí chuyến cho Kế toán, Quản trị: nhập giá thoả thuận, lấy lại giá bảng, điều chỉnh, đảo dòng ghi sai." },
      { kind: "moi", text: "Tạo và sửa chuyến có ô chọn tuyến." },
      { kind: "doi", text: "Thanh menu bên trái trên máy tính nay cùng màu nền trang, có đường viền mảnh." },
    ],
  },
  {
    // Trợ giúp: bỏ câu "chưa dùng Điều phối cho chuyến thật" (lý do cũ — chưa có màn nhập tên khách — đã hết từ 1.62); thêm Lịch xe bận, ba nhóm cuốc,
    // thông báo tài xế. Chủ 2/10: "Nếu đã đủ điều kiện để điều xe thật thì cập nhật trong Trợ giúp". Chỉ chữ hướng dẫn: không migration, không đổi máy chủ.
    version: "1.77",
    date: "2026-10-02",
    items: [
      { kind: "doi", text: "Trợ giúp: Điều phối xe dùng được cho chuyến thật khi xe, tài xế và đơn đã đủ điều kiện; bỏ lời dặn cũ \"chưa dùng cho chuyến thật\"." },
      { kind: "doi", text: "Trợ giúp Bán hàng có các bước tạo chuyến và xếp khách; Quản trị có mục Lịch xe bận." },
      { kind: "doi", text: "Trợ giúp Tài xế: cuốc chia ba nhóm Hôm nay, Ngày mai, Ngày kia; bật thông báo để được báo khi được xếp chuyến." },
    ],
  },
  {
    // Đợt 0 luồng L — lớp chống ghi trùng chung (ADR-0094, bản mở rộng), migration 0074. Đánh lại 1.71 → 1.76 lúc gộp main a6fd0a3d (1.75 Vận chuyển Đợt 3).
    // Cần khoá LAN_GUI_SECRET trên Cloudflare TRƯỚC khi triển khai (chủ đã đặt 2/10; npm run trien-khai tự kiểm).
    version: "1.76",
    date: "2026-10-02",
    items: [
      { kind: "sua", text: "Mất mạng ngay sau khi bấm Lưu, Lập đơn hay Ghi lần thu rồi bấm lại: Nền tảng không ghi thêm lần nữa, báo \"Lần bấm trước đã được ghi\" và mở đúng đơn." },
      { kind: "sua", text: "Bấm đúp nút lưu cũng chỉ ghi một lần." },
      { kind: "doi", text: "Nếu bấm lại trong lúc lần trước còn đang được xử lý, Nền tảng tự chờ vài giây rồi mới báo kết quả." },
    ],
  },
  {
    // Vận chuyển Đợt 3 — Lịch xe bận (khung bận của xe) + nhắc giờ lái (ADR-0055 VK2-A, VK2-B), migration 0071. Đánh lại 1.75 lúc gộp (chủ chọn A 2/10: Đợt 3 lên
    // trước, sau 1.74 quyền tiền của main; Đợt 4 tiền xe thuê chờ Kế toán ký sổ vàng). Câu chữ theo lời chủ 2/10 (câu 3.1–3.4 theo khuyến nghị).
    version: "1.75",
    date: "2026-10-02",
    items: [
      { kind: "moi", text: "Trang mới Vận chuyển › Lịch xe bận: Quản trị xem lịch bận của mọi xe theo tuần, cùng các chuyến đã xếp." },
      { kind: "moi", text: "Thêm lịch xe vào xưởng (bảo dưỡng, đăng kiểm, sửa chữa), ghi được nhiều ngày một lần. Trong giờ đó máy không cho xếp chuyến cho xe." },
      { kind: "moi", text: "Xe ra xưởng sớm thì bấm dấu ✕ trên lịch để rút lịch bận. Lịch bận không ghi chồng lên chuyến đã xếp — máy báo mã chuyến cần dời hoặc đổi xe trước." },
      { kind: "moi", text: "Điều phối xe hiện dải “Xe bận” trên hàng của xe trong ngày." },
      { kind: "moi", text: "Điều phối xe và Chi tiết chuyến nhắc khi tài xế lái quá 8 giờ một ngày hoặc chuyến dài quá 4 giờ — chỉ nhắc, không chặn." },
      { kind: "moi", text: "Quản trị hệ thống đổi hai con số giờ lái ở Chính sách điều phối." },
    ],
  },
  {
    // Đợt 0 luồng Q — ADR-0090 (quyền tiền chỉ Toàn quyền), migration 0075 (chỉ một view). Số 1.74 = main 1.73 + 1 (đánh lại lúc gộp main e0d62688).
    // Đã kiểm lúc gộp Đợt 3 (production 1.73).
    version: "1.74",
    date: "2026-10-02",
    items: [
      { kind: "doi", text: "Tài khoản Kế toán nay chỉ người phụ trách hệ thống (Quản trị hệ thống) được tạo, gán vai Kế toán, cộng quyền Kế toán và đặt lại PIN." },
      { kind: "doi", text: "Quản trị vẫn đổi tên, ngưng và mở khoá đăng nhập cho tài khoản Kế toán như trước; nút Đặt lại PIN không còn hiện ở dòng Kế toán." },
      { kind: "moi", text: "Khi một tài khoản Kế toán bị ngưng, người phụ trách hệ thống nhận thông báo trong mục Của tôi." },
    ],
  },
  {
    // Trang chủ Quản trị và Toàn quyền theo bản vẽ Claude Design "Trang chu Quan tri.dc.html" (2/10). Chỉ giao diện: không migration, không đổi máy chủ.
    version: "1.73",
    date: "2026-10-02",
    items: [
      { kind: "doi", text: "Trang chủ máy tính gọn hơn: bỏ lưới mọi chức năng ở lời chào (đã có ở thanh bên). Bên phải có thẻ Lối tắt 7 ô, ô Tất cả mở bảng mọi chức năng." },
      { kind: "doi", text: "Bốn con số đầu ca xếp một hàng: Còn thiếu tiền, Chờ xác nhận, Chưa phụ trách, Doanh thu tuần của tôi (kèm biểu đồ)." },
      { kind: "moi", text: "Cần xem lại có thêm dòng giấy tờ sắp hết hạn (Quản trị, Quản trị hệ thống). Lời chào ghi số chuyến đón hôm nay và số việc cần xem lại." },
      { kind: "doi", text: "Điện thoại: lời chào theo buổi kèm vai của bạn; hàng ô chức năng chỉ còn những gì chưa có ở thanh dưới; Cần xem lại đứng trước Chuyến đón." },
    ],
  },
  {
    // Thị giác toàn Nền tảng "Năng động – Tin cậy – Tinh tế" (đặc tả docs/superpowers/specs/2026-10-02-thi-giac-nen-tang-design.md, chủ duyệt hướng A 2/10).
    // Chỉ giao diện: không migration, không đổi máy chủ. Số 1.70 = main 1.69 (Vận chuyển Đợt 2) + 1 — đánh lại lúc gộp main e7cd764f. KIỂM LẠI LÚC GỘP.
    version: "1.70",
    date: "2026-10-02",
    items: [
      { kind: "doi", text: "Giao diện làm mới cho cả Nền tảng: nền trang xám xanh nhẹ, các thẻ có bóng mềm, ô nhập rõ viền hơn. Bố cục và cỡ chữ giữ nguyên." },
      { kind: "doi", text: "Nút lưu, xác nhận chính (cuối form, trong bảng trượt, nút Đăng nhập) nay đặc màu xanh biển, dễ nhận ra. Các nút khác vẫn nền nhạt." },
      { kind: "doi", text: "Thêm màu xanh ngọc cho mục đang chọn ở thanh bên và ô đang gõ. Ô chức năng ở Trang chủ tô màu theo nhóm, nhóm Vận chuyển màu ngọc." },
      { kind: "doi", text: "Điện thoại: nút tròn Tạo đơn ở thanh dưới đặc màu san hô; thanh dưới trong mờ như kính." },
      { kind: "sua", text: "Đầu trang chi tiết đơn: số tiền Còn lại trước đây rất khó đọc, nay là chữ vàng trên dải màu xanh đậm." },
      { kind: "doi", text: "Rê chuột hay bấm vào thẻ, nút có hiệu ứng nhẹ. Máy đặt Giảm chuyển động thì hiệu ứng tự tắt." },
    ],
  },
  {
    // Vận chuyển Đợt 2 — tin báo + Bảng tin khi chuyến xe đổi (ADR-0052 D6), migration 0070 (chỉ một view). Số 1.69 TẠM — điều phối đánh lại lúc gộp.
    version: "1.69",
    date: "2026-10-02",
    items: [
      { kind: "moi", text: "Tài xế nhận thông báo khi được xếp lái, bị đổi sang người khác, chuyến bị sửa hoặc bị huỷ." },
      { kind: "moi", text: "Văn phòng nhận thông báo khi một chuyến kết thúc giữa chừng, hoặc có khách vắng ở đơn mình lập hay phụ trách." },
      { kind: "moi", text: "Màn Điều phối xe, Chi tiết chuyến và Cuốc của tôi tự cập nhật khi chuyến thay đổi, không cần tải lại trang." },
    ],
  },
  {
    // Trang chủ máy tính theo bản vẽ "Trang chu may tinh v2.dc.html" (Claude Design 2026-10-02). Không migration, không đổi máy chủ.
    // Số 1.68 = main 1.67 + 1. KIỂM LẠI LÚC GỘP (nhánh khác gộp trước thì đánh lại số).
    version: "1.68",
    date: "2026-10-02",
    items: [
      { kind: "doi", text: "Trang chủ trên máy tính làm mới: lời chào, ngày và mọi chức năng bạn được dùng hiện thành ô vuông chia theo nhóm ngay đầu trang." },
      { kind: "doi", text: "Chuyến đón có dòng thời gian trong ngày: chuyến kế tiếp ghi \"Sắp tới\" và số phút còn lại, chuyến đã qua giờ hiện chữ xám." },
      { kind: "doi", text: "Bốn con số và biểu đồ doanh thu tuần gom vào một thẻ bên phải; chuyến đã trả đủ hiện chữ Đủ tiền." },
      { kind: "doi", text: "Bảng Tất cả chức năng trên điện thoại: tên nhóm viết chữ thường; Quản trị hệ thống có thêm ô Giao diện." },
    ],
  },
  {
    // Thanh sáng + chữ mảnh (thanh-sang-chu-manh) + Giao diện công ty (ADR-0087, migration 0069). Số 1.67 = main 1.66 + 1. KIỂM LẠI LÚC GỘP.
    version: "1.67",
    date: "2026-10-02",
    items: [
      { kind: "doi", text: "Giao diện nhẹ hơn: thanh bên trái, thanh trên cùng và đầu Trang chủ điện thoại chuyển nền trắng; nút chính nền xanh nhạt; chữ toàn app mảnh hơn." },
      { kind: "doi", text: "Trên iPhone, giờ và pin ở trên cùng chuyển sang chữ đen. Nếu vẫn thấy thanh màu xanh cũ, hãy đóng hẳn app rồi mở lại." },
      { kind: "moi", text: "Quản trị hệ thống đổi được màu nền, thanh, nút, phông và cỡ chữ của cả app ở Tôi → Giao diện; mọi người thấy ở lần mở trang kế tiếp." },
      { kind: "doi", text: "Thanh trên cùng bản máy tính đổi màu theo cài đặt giao diện, giống thanh trên điện thoại." },
    ],
  },
  {
    // Trang chủ điện thoại theo bản vẽ "Trang chu dien thoai.dc.html" (Claude Design 2026-09-30, 1a–1g). Không migration, không đổi máy chủ.
    // Số "1.66" = main 1.65 (Vận chuyển đợt 1) + 1 (gộp main 2026-10-02). KIỂM LẠI LÚC GỘP (nhánh khác gộp trước thì đánh lại số).
    version: "1.66",
    date: "2026-10-02",
    items: [
      { kind: "doi", text: "Trang chủ trên điện thoại làm mới: lời chào, ô tìm đơn ở đầu trang và lưới ô vuông mở nhanh mọi chức năng bạn được dùng (nhiều chức năng thì có ô Tất cả)." },
      { kind: "doi", text: "Bốn con số Còn thiếu, Doanh thu, Chờ xác nhận, Chưa phụ trách gom vào một thẻ; chuyến đón đã trả đủ hiện chữ Đủ tiền. Máy tính giữ nguyên." },
    ],
  },
  {
    // Đợt 1 Vận chuyển còn lại (kế hoạch docs/superpowers/plans/2026-10-01-van-chuyen-con-lai-01-viec-nho.md): ADR-0056 VK3-B, đổi thứ tự điểm, mốc nhắc, người đi kèm.
    // Có migration 0068. Số "1.65" = main 1.64 + 1 — kiểm lại lúc gộp (nhánh khác gộp trước thì đánh lại số).
    version: "1.65",
    date: "2026-10-02",
    items: [
      { kind: "moi", text: "Xe đã có một loại giấy tờ đang dùng thì không \"Thêm\" loại đó nữa — bấm \"Gia hạn\" hoặc \"Sửa sai\"; form Thêm chỉ hiện loại chưa có." },
      { kind: "moi", text: "Chi tiết chuyến: văn phòng đổi được thứ tự các điểm chưa tới khi xe đang chạy (nút lên / xuống)." },
      { kind: "moi", text: "Giấy tờ sắp hết hạn: Quản trị hệ thống đổi được số ngày nhắc trước (nút \"Đổi mốc nhắc\"); nhãn hạn giấy tờ cá nhân theo đúng số này." },
      { kind: "moi", text: "Chi tiết chuyến: gắn hướng dẫn viên đi kèm lên xe; tên hiện ở Chi tiết chuyến và màn tài xế. Người đi kèm có nút \"Đã lên xe\" / \"Đã xuống\"." },
      { kind: "doi", text: "Chuẩn bị cho bản sau: máy chủ ghi nhận máy nào còn dùng ứng dụng bản cũ khi lưu đơn (không ghi thông tin khách)." },
    ],
  },
  {
    // Có migration 0067 (ADR-0085). Số "1.64" = main 1.63 + 1 (đánh lại lúc gộp main 1.63, 2026-10-01; trước ghi 1.62). KIỂM LẠI LÚC GỘP (nhánh khác gộp trước thì đánh lại số).
    version: "1.64",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Quản trị hệ thống đặt được quyền nào chỉ đăng nhập một máy, quyền nào được nhiều máy, ở trang Phiên đăng nhập → Chính sách đăng nhập." },
      { kind: "doi", text: "Chuyển một quyền về Một máy thì các máy thừa đăng xuất ngay, giữ máy đăng nhập gần nhất. Đổi vai của một người cũng có thể đăng xuất máy thừa của họ." },
    ],
  },
  {
    // Nợ nhỏ sau 1.62 (Đưa đón + Hành khách): PM-1, PM-2, số hiệu chuyến bay trên điều phối / thẻ tài xế, "Người đổi" ở lịch sử mẫu chặng, đơn vị bằng chữ ở Danh mục.
    // Không migration. Số "1.63" = main 1.62 + 1 (2026-10-01).
    version: "1.63",
    date: "2026-10-01",
    items: [
      { kind: "sua", text: "Danh sách hành khách hiện đúng thứ tự đã nhập." },
      { kind: "sua", text: "Hai người cùng sửa một đơn nháp: người lưu sau được báo \"đơn vừa được cập nhật — tải lại\" thay vì báo lỗi khó hiểu." },
      { kind: "moi", text: "Bảng điều phối và thẻ chuyến của tài xế hiện số hiệu chuyến bay (✈︎) ở chặng đón." },
      { kind: "moi", text: "Danh mục: lịch sử cài đưa đón có cột \"Người đổi\"." },
      { kind: "sua", text: "Danh mục hiện đơn vị bằng chữ (\"theo người\", \"theo nhóm 5 khách\") thay cho mã kỹ thuật." },
    ],
  },
  {
    // ADR-0047 Phần B (giao diện Đưa đón + Hành khách theo bản vẽ Claude Design của chủ 1/10) + màn mẫu chặng ADR-0054/0076 + cảnh báo sớm (chủ "2 — Có").
    // Không migration. Số "1.62" = main 1.61 + 1 (đánh lại lần năm lúc gộp main 1.61 — Mai in đậm, 2026-10-01; trước ghi 1.57–1.61).
    version: "1.62",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Form đơn có khối \"Đưa đón\": chiều đi, chiều về, ngày giờ đón, nơi đón, nơi trả, số hiệu chuyến bay, số người chiều về." },
      { kind: "moi", text: "Form đơn có khối \"Hành khách\": họ tên và năm sinh từng người — cần đủ trước khi xe chạy." },
      { kind: "moi", text: "Dịch vụ có đưa đón tự tạo sẵn chiều đi, chiều về và nơi trả gợi ý; sửa hoặc bỏ được." },
      { kind: "moi", text: "Chi tiết đơn có \"Sửa đưa đón\" và \"Sửa danh sách\" cho đơn đã xác nhận." },
      { kind: "moi", text: "Danh mục: Quản trị cài mỗi dịch vụ đưa đón mấy chiều, giờ về và nơi trả gợi ý." },
      { kind: "moi", text: "Nhắc sớm khi xác nhận đơn và khi xếp xe nếu còn thiếu nơi trả hoặc tên khách; vẫn làm tiếp được." },
    ],
  },
  {
    // Yêu cầu chủ 2026-10-01: Mai in đậm tên nút / đường điều hướng bằng cặp ** (luật 9 mới + dòng định dạng máy chủ nối); khung chat, ô thử, lịch sử hiện chữ đậm.
    // Số "1.61" = main 1.60 (đổi tên Loại giấy tờ cá nhân) + 1 — đánh lại lúc gộp main b8032a45 (thi công ghi 1.60).
    version: "1.61",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Mai in đậm đúng tên nút và đường đi trong app, ví dụ: bấm Lưu thông tin; vào Danh bạ › Hồ sơ mới, để bạn dễ nhìn từng bước." },
      { kind: "doi", text: "Quản trị hệ thống: bản lời nhắc tự lưu vẫn dùng được, máy chủ tự thêm một dòng cho phép Mai in đậm tên nút." },
    ],
  },
  {
    // Chủ dự án 2026-10-01: đổi tên trang "Loại giấy tờ người" → "Loại giấy tờ cá nhân" (chỉ đổi chữ; đường dẫn /loai-giay-to-nguoi giữ nguyên). Không migration. Số "1.60" = main 1.59 + 1 (đánh lại lúc gộp main 1.59 — trợ lý Mai, 2026-10-01).
    version: "1.60",
    date: "2026-10-01",
    items: [
      { kind: "doi", text: "Trang \"Loại giấy tờ người\" đổi tên thành \"Loại giấy tờ cá nhân\" (căn cước, bằng lái, khám sức khoẻ, tập huấn). Nội dung không đổi." },
    ],
  },
  {
    // Khung Hỗ trợ: biểu tượng đổi cỡ, bong bóng "đang trả lời", chữ gợi ý; ô thử báo riêng khi mẫu AI hết token cho phần suy nghĩ.
    // ADR-0084 (trợ lý Mai gọi tên, ô Giới tính): có migration 0066 (main đã có 0065_aut_session).
    // Số "1.59" = main 1.58 (ADR-0075 sổ phiên) + 1 — đánh lại lúc gộp main fe3d73f4 (2026-10-01; thi công ghi 1.57, rồi 1.58). Nhánh khác gộp trước thì đánh lại số.
    version: "1.59",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Trợ lý tên Mai: gọi bạn là \"anh/chị + tên\" theo ô Giới tính mới trong hồ sơ người và xưng \"em\"; chưa ghi giới tính thì gọi \"bạn\"." },
      { kind: "moi", text: "Khung Hỗ trợ: khi bạn gửi câu hỏi, hiện ngay ba chấm nhấp nháy kèm chữ \"Mai đang trả lời…\" cho đến khi có câu trả lời." },
      { kind: "doi", text: "Khung Hỗ trợ: nút đổi cỡ đổi sang biểu tượng hai mũi tên chéo, ô gõ ghi \"Hãy hỏi Mai tại đây nhé!\"." },
      { kind: "doi", text: "Khung Hỗ trợ bỏ hai dòng nhắc nhỏ (vẫn có ở Trợ giúp). Nút \"Về góc\" trả cả vị trí lẫn cỡ về mặc định và nháy viền để biết đã nhận." },
      { kind: "sua", text: "Quản trị hệ thống: khi mẫu AI dùng hết số token cho phần suy nghĩ nên chưa viết được câu trả lời, ô thử nói rõ và chỉ cách chỉnh." },
    ],
  },
  {
    // ADR-0075 Phần A (sổ phiên đăng nhập, mỗi tài khoản một máy). Có migration 0065. Cookie phiên đổi định dạng ⇒ mọi người đăng nhập lại một lần.
    // Số "1.58" = main 1.57 + 1 (đánh lại lúc gộp main 1.57, 2026-10-01; thi công ghi 1.54, migration thi công ghi 0061).
    version: "1.58",
    date: "2026-10-01",
    items: [
      { kind: "doi", text: "Mỗi tài khoản chỉ đăng nhập trên một máy (trừ IT và Quản trị hệ thống). Đăng nhập máy mới thì máy cũ tự đăng xuất, kèm lời báo lúc nào." },
      { kind: "doi", text: "Sau bản này mọi người cần đăng nhập lại một lần." },
      { kind: "moi", text: "Trang Tôi có mục \"Phiên đăng nhập của tôi\": xem mình đã đăng nhập trên máy nào, lúc nào." },
      { kind: "moi", text: "IT và Quản trị hệ thống có trang \"Phiên đăng nhập\": xem ai đang đăng nhập trên máy nào, gỡ phiên, hoặc gỡ phiên kèm đặt lại PIN." },
    ],
  },
  {
    // ADR-0083 (nợ rà soát vai ↔ quyền): gán quyền kiểu cũ chỉ Toàn quyền + chặn tài khoản lai; xem đủ số giấy tờ chỉ Toàn quyền; đổi tên vai Tài xế taxi.
    // Có migration 0063. Số "1.57" = main 1.56 + 1 (đánh lại lúc gộp main 1.56 — trợ lý tìm theo nghĩa, 2026-10-01; thi công ghi 1.56).
    version: "1.57",
    date: "2026-10-01",
    items: [
      { kind: "doi", text: "Quản trị không còn xem đủ số giấy tờ (căn cước, bằng lái): vẫn thấy số đã che, vẫn thêm, gia hạn, sửa sai. Cần số đầy đủ thì nhờ người phụ trách hệ thống." },
      { kind: "doi", text: "Vai \"Tài xế taxi\" đổi tên thành \"Tài xế taxi (giới thiệu khách)\" cho khỏi nhầm với \"Tài xế đối tác\" (người lái chuyến). Quyền không đổi." },
      { kind: "doi", text: "Màn Sửa tài khoản: khối \"Quyền cũ\" (tài khoản chưa gán vai) chỉ người phụ trách hệ thống thấy. Quản trị và Hành chính nhân sự đổi quyền bằng cách gán vai." },
      { kind: "doi", text: "Một tài khoản không còn giữ cùng lúc quyền nội bộ và quyền đối tác, dù gán theo vai hay theo cách cũ: ô cộng tay tạo kiểu lai này bị khoá." },
    ],
  },
  {
    // ADR-0082 (trợ lý tìm đoạn hướng dẫn theo nghĩa trộn từ khoá). Số "1.56" = main 1.55 + 1 lúc thi công (2026-10-01); nhánh khác gộp trước thì đánh lại số.
    // Có migration 0062 (số tạm).
    version: "1.56",
    date: "2026-10-01",
    items: [
      { kind: "doi", text: "Trợ lý Hỗ trợ tìm đúng phần hướng dẫn hơn khi bạn hỏi bằng lời của mình, không cần gõ đúng tên nút hay tên mục." },
      { kind: "moi", text: "Quản trị hệ thống: ô thử ở trang Trợ lý Hỗ trợ cho xem trợ lý đã dùng những đoạn hướng dẫn nào để trả lời." },
    ],
  },
  {
    // Chủ dự án 2026-10-01: giữ luật "không tự đổi quyền của chính mình", sửa màn hình báo trước, không lưu nửa chừng. Không migration. Số tạm — nhánh khác gộp trước thì đổi.
    version: "1.55",
    date: "2026-10-01",
    items: [
      { kind: "sua", text: "Sửa tài khoản của chính mình: nếu vai vừa chọn làm đổi quyền của bạn, app báo ngay và không lưu gì, thay vì lưu tên rồi mới báo lỗi." },
    ],
  },
  {
    // ADR-0073 (trợ lý bộ não tuỳ biến, ô thử, nhớ 3 lượt, ẩn số tiền). Số "1.54" = main 1.53 + 1 (đánh lại lúc gộp main 1.53, 2026-10-01; thi công ghi 1.53). Có migration 0060.
    version: "1.54",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Trợ lý Hỗ trợ nhớ vài câu vừa hỏi trong cùng cuộc trò chuyện, nên hỏi tiếp \"còn trên điện thoại thì sao\" vẫn hiểu. Bấm \"Cuộc trò chuyện mới\" để bắt đầu lại." },
      { kind: "doi", text: "Trợ lý trả lời tự nhiên hơn: câu chưa rõ thì hỏi lại; việc hướng dẫn chưa nói thì nói thật, chỉ chỗ gần nhất hoặc mời gửi Góp ý." },
      { kind: "doi", text: "Trợ lý không nêu số tiền trong câu trả lời — chỗ có số tiền hiện \"[đã ẩn số tiền]\"." },
      { kind: "moi", text: "Quản trị hệ thống: trang Trợ lý Hỗ trợ có mục Bộ não — chọn mẫu AI kèm giá, sửa lời nhắc, xem lịch sử bản, thử câu hỏi trước khi lưu." },
    ],
  },
  {
    // Phần máy chủ "ô mới của chặng" (ADR-0054 D10.1/D10.3, ADR-0055 VK2-C, ADR nháp nơi trả mặc định — chủ duyệt Q-D 1/10). Có migration 0058, 0059.
    // Giao diện chưa làm (chờ bản vẽ Claude Design) — người dùng chưa thấy ô mới trên màn hình.
    version: "1.53",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Chuẩn bị cho màn nhập khách: mỗi chặng đưa đón lưu được số hiệu chuyến bay và số người chiều về; màn nhập sẽ có ở bản sau." },
      { kind: "moi", text: "Chuẩn bị cho Danh mục: Quản trị sẽ cài được chiều đón và nơi trả gợi ý theo từng dịch vụ đưa đón." },
    ],
  },
  {
    // ADR-0071 (vai Hành chính nhân sự, gỡ đồng bộ nhân viên từ Sheet, bảo trì miễn trừ theo Toàn quyền) + đồng hồ bảo trì theo ngày (commit 3de1435f).
    // Số "1.52" = số lớn nhất trên nhánh + 1 lúc thi công (2026-10-01); nhánh khác gộp trước thì đánh lại số. Có migration 0057.
    version: "1.52",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Vai mới \"Hành chính nhân sự\": người giữ vai này tạo tài khoản cho nhân viên, đối tác, tài xế đối tác ở trang Quản lý tài khoản." },
      { kind: "doi", text: "Quản trị không còn nút \"Thêm tài khoản\"; vẫn sửa, ngưng, gán vai, đặt lại PIN, mở khoá cho tài khoản cấp dưới." },
      { kind: "doi", text: "Bỏ nạp danh sách nhân viên từ Google Sheet; tài khoản mới chỉ tạo trong app. Danh mục dịch vụ vẫn đồng bộ từ Sheet như cũ." },
      { kind: "doi", text: "Chế độ bảo trì: khi bật, mọi người trừ tài khoản Quản trị hệ thống đều thấy màn hình bảo trì, kể cả Quản trị." },
      { kind: "doi", text: "Đồng hồ bảo trì còn từ một ngày trở lên hiện dạng \"3 ngày 5 giờ 10 phút\"." },
      { kind: "doi", text: "Dải nhắc bảo trì đổi chữ: \"Đang ở chế độ bảo trì — chỉ tài khoản Quản trị hệ thống dùng được\"." },
      { kind: "doi", text: "Vai Giám đốc chỉ có quyền Quản trị, không còn mặc định Quản trị hệ thống. Cần thêm việc kỹ thuật hay kế toán thì người phụ trách hệ thống cộng tay, kèm lý do." },
      { kind: "sua", text: "Menu, trang và nút ẩn/hiện theo cùng bảng quyền với máy chủ: tài khoản chỉ có Quản trị hệ thống hoặc chỉ có Nhân sự thấy đúng mục mình làm được." },
      { kind: "doi", text: "Thêm tài khoản: nếu bạn không xem được Danh bạ, hồ sơ trùng chỉ báo \"đã có trong Danh bạ\", không hiện tên; vẫn tạo được hồ sơ mới." },
    ],
  },
  {
    // Gộp hồ sơ cá nhân trùng (ADR-0068). Số "1.51" chốt lúc gộp main 1.49 (nhánh phat-hanh-1-50 đã nhận 1.50 — ai gộp sau đánh lại số). Có migration 0056.
    version: "1.51",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Danh bạ: Quản trị gộp được hai hồ sơ của cùng một người — xem trước phần chuyển sang, gõ lại tên rồi gộp. Không tách lại được." },
      { kind: "moi", text: "Danh bạ có mục \"Hồ sơ nghi trùng\": các cặp trùng số điện thoại hoặc họ tên để Quản trị rà và gộp." },
      { kind: "doi", text: "Thêm tài khoản: nếu đã có hồ sơ trùng số hoặc tên, app liệt kê để chọn dùng hồ sơ có sẵn thay vì tạo hồ sơ mới." },
    ],
  },
  {
    // Bản 1.49 = khung Hỗ trợ kéo / đổi cỡ (kế hoạch 2026-10-01-khung-tro-ly-keo-doi-co) + ADR-0070 (trợ lý hiểu cấu trúc, tự sinh kho lúc build; kiểm độc
    // lập ĐẠT CÓ ĐIỀU KIỆN, đã sửa I-1..I-3) + hướng dẫn bỏ câu "chưa có" về thu tiền / Đã giao / Hoàn thành. Số 1.50 vì main đã có 1.48 (nhóm dịch vụ) và 1.49 (Góp ý).
    version: "1.50",
    date: "2026-10-01",
    items: [
      { kind: "doi", text: "Khung Hỗ trợ gọn hơn, nằm ở góc phải phía dưới trên mọi máy; vẫn dùng được trang phía sau khi khung đang mở." },
      { kind: "moi", text: "Kéo thanh tiêu đề để dời khung Hỗ trợ, kéo góc trên bên trái để đổi cỡ. Máy nhớ chỗ đã đặt; bấm \"Về góc\" để trả về như cũ." },
      { kind: "moi", text: "Trợ lý Hỗ trợ hiểu các phần của app nối với nhau thế nào, vai nào làm được việc gì, nút nằm ở đâu trên trang — và tự cập nhật mỗi khi app đổi." },
      { kind: "sua", text: "Hướng dẫn: Hướng dẫn viên và Kế toán nay có phần ghi lần thu, Đã giao, Hoàn thành và đánh dấu đã nhập phần mềm kế toán (trước ghi nhầm là chưa có)." },
    ],
  },
  {
    // Sửa góp ý của chủ 1/10: màn Góp ý khổ máy tính — danh sách bên trái không nạp lại sau khi đổi trạng thái nên vẫn ghi "Mới".
    version: "1.49",
    date: "2026-10-01",
    items: [
      { kind: "sua", text: "Góp ý / Báo lỗi trên máy tính: đổi trạng thái hay trả lời xong thì danh sách bên trái cập nhật ngay, không còn ghi \"Mới\" cho yêu cầu đã xong." },
    ],
  },
  {
    // Nhóm dịch vụ (ADR-0058, lượt 1a, migration 0055). Số 1.48 chốt lúc gộp main 1.47 (bảng điều khiển trợ lý) — 2026-10-01.
    // Chip cũ "Theo nhóm" (giá tính theo nhóm khách) đổi chữ thành "Giá theo nhóm" cho khỏi nhầm (chủ chọn cách 1).
    version: "1.48",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Chọn dịch vụ khi lập đơn: bấm chip ở hàng Nhóm dịch vụ (Tour đảo, Thể thao biển…) để chỉ thấy dịch vụ nhóm đó; app nhớ lựa chọn trên máy này." },
      { kind: "moi", text: "Quản trị sửa nhóm dịch vụ ở màn Dịch vụ & giá: thêm, đổi tên, sắp thứ tự, tắt nhóm, chuyển nhiều dịch vụ cùng lúc và xem lịch sử đổi nhóm." },
      { kind: "doi", text: "Nút lọc \"Theo nhóm\" đổi tên thành \"Giá theo nhóm\" cho khỏi nhầm với nhóm dịch vụ." },
    ],
  },
  {
    // Bản 1.47 = bảng điều khiển trợ lý (ADR-0069, migration 0054, kiểm độc lập + 4 đột biến 30/9) + khoá phóng to (chủ quyết 30/9) + e2e chạy
    // song song (chỉ bộ kiểm, không đổi app). Số 1.47 vì main đã có 1.46 (chưa deploy lúc gộp).
    version: "1.47",
    date: "2026-10-01",
    items: [
      { kind: "moi", text: "Quản trị hệ thống có trang \"Trợ lý Hỗ trợ\": thử khoá AI, bật tắt trợ lý theo vai, sửa câu chào và lời dặn, thêm ngữ cảnh, xem lịch sử câu hỏi và chi phí." },
      { kind: "doi", text: "Khung Hỗ trợ ghi rõ câu hỏi được lưu để cải thiện trợ lý — đừng gõ thông tin khách vào câu hỏi." },
      { kind: "doi", text: "Điện thoại: không còn phóng to màn hình khi lỡ chạm hai lần hay chụm hai ngón." },
    ],
  },
  {
    // Bản 1.46 = gộp bốn nhánh đã qua kiểm độc lập (ADR-0059 xe đón trên đơn; ADR-0060 dấu kế toán, migration 0051; ADR-0061 nhập tay nội bộ,
    // migration 0052; ADR-0067 ô Người lập). Mỗi nhánh ghi số tạm 1.45; người gộp chốt 1.46 trên 1.45 của main.
    version: "1.46",
    date: "2026-09-30",
    items: [
      { kind: "moi", text: "Chi tiết đơn: dưới giờ đón hiện xe đón khách — biển số, tên tài xế, số khách trên từng xe và xe đã chạy chưa. Chỉ người xem được Điều phối xe mới thấy." },
      { kind: "moi", text: "Kế toán đánh dấu đơn \"Đã nhập phần mềm kế toán\" kèm số hoá đơn; danh sách đơn có nhãn và lọc được đơn chưa nhập / đã nhập theo khoảng ngày." },
      { kind: "moi", text: "Dịch vụ nhập tay trở lại khi Quản trị hệ thống bật ở trang Tôi (mặc định tắt): Bán hàng, Quản trị thêm được dịch vụ gõ tên, giá tay. Đối tác không dùng được." },
      { kind: "moi", text: "Lọc đơn theo từng người lập: trong nút \"Lọc\", gõ tên để chọn người đã lập đơn (Bán hàng, Kế toán, Quản trị). Bộ lọc \"Đơn tôi lập\" đã nhớ vẫn giữ nguyên." },
    ],
  },
  {
    // Chủ báo 30/9 sau 1.44: (1) "chưa thấy trợ lý bật lên" — shell không gắn nút khi đang bảo trì; (2) thông báo điện thoại mất sau mỗi lần triển khai
    // — chưa chốt nguyên nhân gốc (điều tra chỉ đọc); sửa phần chắc chắn: nút "Bật" không còn luôn huỷ đăng ký cũ. Số "1.45" theo main 1.44.
    version: "1.45",
    date: "2026-09-30",
    items: [
      { kind: "sua", text: "Nút \"Hỗ trợ\" nay hiện cả khi app đang bảo trì, cho những người vẫn được dùng app lúc đó." },
      { kind: "sua", text: "Bật lại thông báo trên điện thoại không còn tạo đăng ký mới mỗi lần bấm; máy đã đăng ký thì giữ nguyên." },
    ],
  },
  {
    // Trợ lý Hỗ trợ AI (ADR-0066, chủ duyệt 30/9) + sửa các lỗi chủ báo 30/9 (Đối tác/Thực tập; HDV sửa số khách — "Cho sửa đến hết ngày đi").
    // Ba nhánh, mỗi nhánh người kiểm độc lập ĐẠT. Số "1.44" theo main 1.43; người gộp chốt số trống kế tiếp LÚC GỘP. Có migration 0050.
    version: "1.44",
    date: "2026-09-30",
    items: [
      { kind: "moi", text: "Nút \"Hỗ trợ\" ở mọi trang: hỏi trợ lý AI cách dùng app, trả lời theo hướng dẫn kèm nguồn. Trợ lý có thể sai — đối chiếu màn hình." },
      { kind: "sua", text: "Tài khoản đối tác, thực tập: đơn đã xác nhận không còn hiện nút \"Sửa thông tin chuyến\", \"Đổi khách\" mà bấm lưu lại bị từ chối." },
      { kind: "sua", text: "Tài khoản đối tác, thực tập: trang đơn không còn báo \"Chưa tải được người phụ trách\"." },
      { kind: "moi", text: "Tài khoản đối tác, thực tập có mục \"Đơn hàng\" trên thanh dưới đáy để xem lại đơn mình đã lập." },
      { kind: "doi", text: "Hướng dẫn viên: lý do sửa số khách không được chứa số điện thoại; chỉ sửa số khách được tới hết ngày đi tour." },
    ],
  },
  {
    // Sửa lỗi chủ dự án báo 30/9: hết giờ bảo trì mà hệ thống không tự tắt (docs/HANDOFF-CHE-DO-BAO-TRI.md mục 0). 1.42 đã lên production; người gộp chốt số trống kế tiếp LÚC GỘP.
    version: "1.43",
    date: "2026-09-30",
    items: [
      { kind: "sua", text: "Chế độ bảo trì tự tắt đúng giờ dự kiến hoàn tất: mọi người vào lại app được ngay, không phải chờ quản trị viên tắt tay." },
    ],
  },
  {
    // Một lần phát hành gộp (chủ muốn "dễ và tiện nhất", 30/9): sổ tiền lượt 1 = Hoàn tất đơn (ADR-0024 đ1–5, ADR-0025, ADR-0026; kế hoạch
    // docs/superpowers/plans/2026-09-29-so-tien-luot-1-ke-hoach.md) + đợt giao diện theo góp ý người dùng 30/9 (docs/design/gop-y-2026-09-30/). Số "1.42"
    // theo điều phối (1.41 = "Hướng dẫn theo vai" đã lên main trước); người gộp chốt số trống kế tiếp LÚC GỘP. Hai màn "Sổ của tôi" / "Sổ công nợ" CHƯA dựng nên mục này không nhắc tới.
    version: "1.42",
    date: "2026-09-30",
    items: [
      { kind: "doi", text: "Lập đơn: mục Thanh toán nay nằm trước thông tin khách; tiền khách trả trước mặc định là chuyển khoản và được ghi thành một lần thu." },
      { kind: "moi", text: "Chi tiết đơn có khung tiền: phải thu, đã thu, còn lại và từng lần thu; ghi thêm lần thu ngay trên đơn." },
      { kind: "moi", text: "Hướng dẫn viên đang phụ trách (và Quản trị) bấm \"Đã giao – đã thu đủ\" khi khách đã trả đủ; từ lúc đó đơn không sửa được nữa." },
      { kind: "moi", text: "Kế toán bấm \"Hoàn thành\" sau khi tiền đã về công ty; nếu chưa bấm được, đơn ghi rõ lý do và ai cần xử lý." },
      { kind: "doi", text: "Tiền cọc ghi trên đơn cũ được chuyển thành lần thu \"chưa rõ người thu\"; Kế toán sẽ ghi lại đúng người thu." },
      { kind: "doi", text: "Việc của tôi (hướng dẫn viên): ô tiền ghi \"Đã thu / Còn lại\" theo số tiền thật đã thu của đơn." },
      { kind: "moi", text: "Kế toán xác nhận, đảo lần thu, ghi đã nộp và ghi hoàn cho khách ngay trên trang đơn; màn sổ riêng sẽ có sau." },
      { kind: "moi", text: "Danh sách đơn có nút \"Lọc\": lọc cùng lúc theo ngày đi, dịch vụ, trạng thái và đơn mình lập; máy nhớ bộ lọc cho lần sau, bấm \"Xoá lọc\" để bỏ." },
      { kind: "moi", text: "Trang chủ: khối \"Chuyến đón\" có ba nút Hôm nay / Ngày mai / Ngày kia." },
      { kind: "moi", text: "Tạo đơn: lọc dịch vụ theo \"Hay dùng\" (bấm ☆ để ghim), theo người hoặc theo nhóm; máy nhớ lựa chọn cho lần sau." },
      { kind: "moi", text: "Tài xế xem được cuốc của ngày kia ở trang \"Cuốc của tôi\" (trước chỉ hôm nay và ngày mai)." },
      { kind: "doi", text: "Màn tài xế: mỗi điểm đón hiện thêm giờ xe tới nếu khác giờ hẹn khách." },
      { kind: "doi", text: "Danh sách đơn: đơn có nơi đón hiện luôn dòng \"Đón tại …\" ngay trên thẻ, không phải bấm mở." },
      { kind: "doi", text: "Góp ý / Báo lỗi: trạng thái hiện nổi bật theo từng bước (Mới → Đã tiếp nhận → Đang xử lý → Đã xong); yêu cầu đã xong hoặc bị từ chối có nút \"Mở lại\"." },
    ],
  },
  {
    // Hướng dẫn theo vai trong Trợ giúp (đặc tả docs/superpowers/specs/2026-09-30-huong-dan-theo-vai.md). Chỉ giao diện + nội dung, không đổi máy chủ / dữ liệu.
    // Số "1.41" TẠM (main 1.40); người gộp chốt số trống kế tiếp LÚC GỘP.
    version: "1.41",
    date: "2026-09-30",
    items: [
      { kind: "moi", text: "Trợ giúp có \"Hướng dẫn cho bạn\": cách dùng app theo đúng vai của bạn. Đọc \"Bắt đầu nhanh\" trước, khoảng 30 phút là dùng được." },
    ],
  },
  {
    // Sửa giao diện nhỏ theo rà soát 30/9 (docs/superpowers/specs/2026-09-30-ra-soat-luong-giao-dien-phan-loai-huong-dan.md §2 trên nhánh
    // ra-soat-luong-giao-dien): chỉ bề mặt, không đổi máy chủ / dữ liệu. Số 1.40 (1.39 = bản phông chữ đã lên production 30/9).
    version: "1.40",
    date: "2026-09-30",
    items: [
      { kind: "doi", text: "Tạo đơn: tiêu đề, phần Tóm tắt và thanh dưới đáy ghi rõ đơn đang có mấy dịch vụ; chọn xong có báo ngắn, dịch vụ đã chọn có nhãn \"đã chọn\"." },
      { kind: "doi", text: "Tạo đơn: phần \"Thông tin chuyến\" nay thu gọn sẵn cả trên máy tính; dòng tóm tắt ghi giờ đón, nơi đón và giờ check-in." },
      { kind: "doi", text: "Việc của tôi (hướng dẫn viên): thẻ đơn có giờ khởi hành, check-in, ghi chú và nút \"Xem đơn\"; nhãn tiền đổi thành \"Thanh toán trước / Còn lại\"." },
      { kind: "doi", text: "Trang đơn: không lặp ngày khởi hành ở từng dịch vụ; số khách ở đầu trang ghi đủ chữ, ví dụ \"8 người lớn, 1 trẻ em\"." },
      { kind: "doi", text: "Màn tài xế: nút \"Kết thúc gián đoạn\" nhỏ lại, viền đỏ; nút \"Kết thúc chuyến\" khi chưa bấm được vẫn hiện rõ là một nút." },
      { kind: "moi", text: "Tài xế thấy trước các điểm đón, giờ hẹn và số khách của chuyến." },
    ],
  },
  {
    // Rà soát phông + cỡ chữ (chủ dự án giao 30/9: "chọn phông tiếng Việt chuẩn", lỗi phông nhẹ trên Windows) — đặc tả
    // docs/superpowers/specs/2026-09-30-phong-chu-va-co-chu.md. Số "1.39" TẠM (production 1.38); người gộp chốt số trống kế tiếp LÚC GỘP.
    version: "1.39",
    date: "2026-09-30",
    items: [
      { kind: "sua", text: "Sửa lỗi chữ tiếng Việt trên máy tính Windows: dấu có lúc bị lệch hoặc tách khỏi chữ, nút bấm hiện phông khác." },
      { kind: "doi", text: "Toàn bộ app dùng một phông chữ thiết kế riêng cho tiếng Việt (Be Vietnam Pro), hiển thị giống nhau trên iPhone, Android và máy tính." },
    ],
  },
  {
    // Phát hành 1.38 (phân hệ Vận chuyển lượt 1): ADR-0049 (bảng điều phối chung, mốc 6 giờ + đặt gấp, cuốc tài xế — Task K1 của
    // docs/superpowers/plans/2026-09-29-adr-0049-thi-cong.md), ADR-0047 (chặng đưa đón + danh sách hành khách), Q-L3-B (ADR-0053 D7.2). Production 1.37
    // (kiem-phien-ban 30/9). Chủ quyết 30/9: phát hành nhưng CHƯA dùng Điều phối cho chuyến thật tới khi có màn nhập tên khách (ADR-0047 Phần B).
    version: "1.38",
    date: "2026-09-30",
    items: [
      { kind: "doi", text: "Đơn có giờ đón cách bây giờ dưới 6 giờ vẫn lưu nháp được, nhưng muốn xác nhận thì phải có Quản trị bấm \"Đặt gấp\" cho chặng đó." },
      { kind: "moi", text: "Có Bảng điều phối xe: lịch đón theo ngày, tạo chuyến, xếp khách lên xe; tài xế công ty xem cuốc của mình ở trang \"Cuốc của tôi\"." },
      { kind: "doi", text: "Lưu ý: CHƯA dùng Bảng điều phối cho chuyến thật cho tới khi có màn nhập tên khách. Văn phòng vẫn điều xe như cũ." },
      { kind: "doi", text: "Tài xế chỉ thấy tên và số liên hệ của khách trong ngày chạy; bấm Xuất bến sớm từ hôm trước cũng không thấy trước." },
      { kind: "doi", text: "Thông tin đưa đón nay được lưu theo từng chặng (lượt đi, lượt về); màn nhập đơn vẫn như cũ." },
    ],
  },
  {
    // ADR-0048 (nhà xe đối tác, tài xế đối tác; Task K1 của docs/superpowers/plans/2026-09-29-adr-0048-thi-cong.md). Số "1.37" TẠM theo điều phối
    // (production 1.36 từ 28/9 23:21 giờ VN; 1.37 là bản kế tiếp); người gộp chốt số trống kế tiếp LÚC GỘP (nhánh ADR-0047 đang xếp hàng).
    version: "1.37",
    date: "2026-09-29",
    items: [
      { kind: "moi", text: "Có tài khoản cho tài xế của nhà xe đối tác: đăng nhập, xem giấy tờ của mình; không thấy đơn, giá hay tin nội bộ của công ty." },
      { kind: "moi", text: "Quản trị ghi được nhà xe đối tác ở Danh bạ, tài xế của từng nhà xe và xe của nhà xe; danh sách xe lọc được theo chủ xe." },
      { kind: "doi", text: "Danh sách giấy tờ sắp hết hạn có thêm xe và tài xế của nhà xe đối tác, ghi rõ tên nhà xe." },
    ],
  },
  {
    // ADR-0046 (thông báo điện thoại tự tắt đúng máy — sửa ADR-0036 điều 6) + tách "Danh mục giấy tờ" theo chủ dữ liệu (chủ chọn 28/9).
    version: "1.36",
    date: "2026-09-28",
    items: [
      { kind: "sua", text: "Đăng xuất ở máy tính không còn làm tắt thông báo trên điện thoại: chỉ máy đang đăng xuất mới thôi nhận thông báo." },
      { kind: "doi", text: "Đổi vai hoặc quyền của một người không còn làm tắt thông báo trên điện thoại của họ; đổi PIN, gỡ Face ID, ngưng tài khoản thì vẫn tắt." },
      { kind: "doi", text: "Danh mục giấy tờ tách làm hai: \"Loại giấy tờ xe\" nằm trong Vận chuyển, \"Loại giấy tờ người\" nằm trong nhóm Quản trị." },
    ],
  },
  {
    // Vận chuyển lượt 1a (ADR-0040; Task K1 của docs/superpowers/plans/2026-09-28-van-chuyen-1a.md). Số "1.35" theo điều phối (main 1.34, 1.32 để trống);
    // điều phối chốt số thật lúc gộp cuối.
    version: "1.35",
    date: "2026-09-28",
    items: [
      { kind: "moi", text: "Mục Vận chuyển mới cho Quản trị: quản lý xe của công ty (biển số, số người được chở, trạng thái) và giấy tờ từng xe kèm ngày hết hạn, gia hạn, lịch sử." },
      { kind: "moi", text: "Quản trị ghi giấy tờ của nhân viên (căn cước, bằng lái, khám sức khoẻ, tập huấn) trong hồ sơ ở Danh bạ; số luôn che, bấm \"Xem đủ số\" thì số hiện 10 giây." },
      { kind: "moi", text: "Trang Tôi có mục \"Giấy tờ của tôi\": nhân viên xem giấy tờ và ngày hết hạn của mình, số được che." },
      { kind: "moi", text: "Có tài khoản cho tài xế công ty: mở app là vào trang của tài xế, xem giấy tờ và hạn giấy tờ của mình." },
      { kind: "moi", text: "Quản trị có danh sách giấy tờ của xe và tài xế còn 30 ngày trở xuống hoặc đã hết hạn; số đếm hiện ở menu và trang Tôi, bấm một dòng để mở xe hoặc hồ sơ." },
      { kind: "moi", text: "Quản trị sửa được danh mục loại giấy tờ xe, loại giấy tờ của người và hạng bằng lái (mục \"Danh mục giấy tờ\" ở trang Tôi)." },
    ],
  },
  {
    // T2b — hồ sơ công ty chủ (ADR-0024 điều 6, ADR-0043). SỐ "1.34" theo chỉ đạo D19 của điều phối: main 356084a đã có 1.33 (HDV — ADR-0030 +
    // ADR-0037) ngay trên 1.31, số 1.32 để trống đúng như main; điều phối chốt số thật lúc gộp cuối.
    version: "1.34",
    date: "2026-09-28",
    items: [
      { kind: "doi", text: "Tên và mã số thuế ở cuối trang đăng nhập, cùng thông tin công ty trên ảnh xác nhận đơn, nay lấy từ hồ sơ công ty trong Danh bạ: sửa một nơi là đổi mọi nơi." },
      { kind: "doi", text: "Chỉ người phụ trách hệ thống sửa được tên, mã số thuế, địa chỉ, số liên hệ của hồ sơ công ty trong Danh bạ, và đổi sang hồ sơ công ty khác khi cần." },
      { kind: "sua", text: "Địa chỉ ở cuối trang đăng nhập viết lại đúng như hồ sơ công ty." },
    ],
  },
  {
    version: "1.33",
    date: "2026-09-28",
    items: [
      { kind: "doi", text: "Đơn mới lập không còn tự ghi người lập là người phụ trách: đơn chưa có ai hiện “Chờ nhận”, chờ hướng dẫn viên hoặc nhân viên bấm Nhận." },
      { kind: "moi", text: "Hướng dẫn viên thấy danh sách đơn chờ nhận (không có số điện thoại, không có tiền) và bấm Nhận; đơn mình đang phụ trách thì xem đủ thông tin." },
      { kind: "moi", text: "Khi lập đơn, bạn chọn được hướng dẫn viên phụ trách ngay; chọn xong là có hiệu lực luôn." },
      { kind: "doi", text: "Mục “Việc của tôi” làm lại theo mẫu mới: đơn chờ nhận và đơn của bạn (kể cả chưa xác nhận) trên một màn; mỗi đơn có Tổng tiền, Đã cọc, Còn thu, nút gọi khách." },
      { kind: "doi", text: "Hướng dẫn viên sửa số khách hoặc huỷ đơn qua một bảng hỏi lại: sửa số khách có nút chọn nhanh lý do, huỷ đơn phải chọn lý do rồi mới bấm được." },
      { kind: "doi", text: "Đơn đã lưu mà chưa chốt nay ghi “Chờ xác nhận” thay cho “Nháp”; người đang lo đơn hiện “HDV: tên người đó”." },
    ],
  },
  {
    version: "1.31",
    date: "2026-09-28",
    items: [
      { kind: "doi", text: "Lưu đơn nháp không còn báo ai; khi đơn được bấm \"Xác nhận đơn\" mà chưa có người phụ trách, người nhận được đơn mới được báo (cả trên màn hình khoá)." },
    ],
  },
  {
    version: "1.30",
    date: "2026-09-28",
    items: [
      { kind: "moi", text: "Thêm vai IT trong nhóm nội bộ." },
    ],
  },
  {
    version: "1.29",
    date: "2026-09-28",
    items: [
      { kind: "sua", text: "Tài khoản Đối tác tạo lại được ảnh xác nhận đơn (bản 1.28 báo \"Chưa tải được người phụ trách\"); ảnh của Đối tác không in dòng người phụ trách." },
    ],
  },
  {
    version: "1.28",
    date: "2026-09-28",
    items: [
      { kind: "sua", text: "Ảnh xác nhận đơn chưa có người phụ trách nay ghi \"Đơn khởi tạo thành công và đang chờ hướng dẫn viên nhận khách\" thay vì tên người lập." },
      { kind: "doi", text: "Từ 22:00 đến 6:00 thông báo vẫn hiện trên màn hình khoá nhưng không rung, không kêu; tin quan trọng vẫn rung." },
    ],
  },
  {
    version: "1.27",
    date: "2026-09-28",
    items: [
      { kind: "doi", text: "Quản trị đặt lại được mã PIN, mở khoá đăng nhập và gỡ Face ID cho nhân viên mình quản lý." },
    ],
  },
  {
    version: "1.26",
    date: "2026-09-28",
    items: [
      { kind: "doi", text: "Góp ý và Báo lỗi do người phụ trách hệ thống tiếp nhận; tài khoản Quản trị không còn mở hàng đợi Góp ý. Mọi người vẫn gửi và xem góp ý của mình như cũ." },
      { kind: "doi", text: "Quản trị tập trung việc kinh doanh, nhân sự. Đặt lại PIN, gỡ Face ID, mở khoá, đồng bộ từ Sheet và trang Nhật ký do người phụ trách hệ thống làm." },
    ],
  },
  {
    version: "1.25",
    date: "2026-09-28",
    items: [
      { kind: "moi", text: "Thông báo hiện trên màn hình khoá điện thoại: vào trang Tài khoản, bấm \"Bật thông báo trên điện thoại\" rồi cho phép." },
      { kind: "moi", text: "Trên iPhone, cần mở app từ biểu tượng ngoài màn hình chính thì mới bật được." },
    ],
  },
  {
    version: "1.24",
    date: "2026-09-28",
    items: [
      { kind: "moi", text: "Chuẩn bị thông báo hiện trên màn hình khoá điện thoại; mục bật sẽ xuất hiện trong trang Tài khoản khi công ty mở tính năng." },
      { kind: "doi", text: "Đăng xuất hoặc đổi mã PIN sẽ tắt thông báo trên mọi điện thoại của tài khoản; muốn nhận lại thì bấm Bật lần nữa." },
    ],
  },
  {
    version: "1.23",
    date: "2026-09-28",
    items: [
      { kind: "sua", text: "Nút quay về trong ngăn Thông báo không còn bị phần tai thỏ và đồng hồ của iPhone che." },
      { kind: "sua", text: "Chuông thông báo nằm đúng góc phải ở tài khoản Hướng dẫn viên và Đối tác trên máy tính." },
    ],
  },
  {
    version: "1.22",
    date: "2026-09-28",
    items: [
      { kind: "moi", text: "Chuông thông báo trên thanh trên: báo khi có đơn mới, có người nhận đơn, giao đơn, xác nhận hay huỷ đơn liên quan tới bạn." },
      { kind: "moi", text: "Bấm chuông để xem hai ngăn \"Của tôi\" và \"Tất cả\"; mở ra là coi như đã đọc hết, bấm một tin để mở đúng đơn." },
      { kind: "moi", text: "Chủ công ty gửi được thông báo cho cả công ty hoặc từng nhóm; tin quan trọng hiện dải nhắc cho tới khi bạn bấm \"Đã hiểu\"." },
    ],
  },
  {
    version: "1.21",
    date: "2026-09-27",
    items: [
      { kind: "sua", text: "Thanh tab dưới đáy không còn nhảy lên xuống khi chuyển trang trên iPhone." },
      { kind: "sua", text: "Trong lúc chờ dữ liệu, trang hiện khung thẻ trắng thay vì một khoảng trống." },
    ],
  },
  {
    version: "1.20",
    date: "2026-09-27",
    items: [
      { kind: "doi", text: "Mở trang nhanh hơn: thanh trên, menu và thanh tab hiện ngay khi bấm; danh sách đơn và Trang chủ hiện dữ liệu nhanh gần gấp đôi." },
      { kind: "doi", text: "Sau mỗi lần cập nhật, app lưu sẵn mọi màn hình trên máy nên lần mở đầu tiên của từng màn cũng không phải chờ tải." },
    ],
  },
  {
    version: "1.19",
    date: "2026-09-27",
    items: [
      { kind: "doi", text: "Tài khoản đối tác và thực tập sinh nay lấy danh mục dịch vụ khi tạo đơn qua một đường riêng, kiểm quyền chặt hơn; bạn không thấy gì khác." },
    ],
  },
  {
    version: "1.18",
    date: "2026-09-27",
    items: [
      { kind: "doi", text: "Hệ thống kiểm tra quyền chặt hơn ở các màn quản trị và màn đơn; với đa số nhân viên bạn không thấy gì khác." },
      { kind: "doi", text: "Chế độ bảo trì: chỉ tài khoản Quản trị hệ thống có số điện thoại trong danh sách được phép mới bật hoặc tắt được." },
      { kind: "doi", text: "Quản trị viên thôi thêm hay kết thúc vai, quan hệ (như “Người liên hệ của”) trên hồ sơ quản trị viên khác hay Quản trị hệ thống; chỉ Quản trị hệ thống làm được." },
    ],
  },
  {
    version: "1.17",
    date: "2026-09-26",
    items: [
      { kind: "sua", text: "Form lập đơn của tài khoản đối tác: dòng báo “tạm chưa được giảm giá” nay nằm gọn một hàng dưới mục Thanh toán, không còn bị bóp hẹp." },
    ],
  },
  {
    version: "1.16",
    date: "2026-09-26",
    items: [
      { kind: "moi", text: "Danh sách đơn, Trang chủ và trang đơn tự cập nhật khi đồng nghiệp nhận, giao, xác nhận hoặc huỷ đơn; có thông báo nhỏ ở góc màn hình." },
    ],
  },
  {
    version: "1.15",
    date: "2026-09-26",
    items: [
      { kind: "moi", text: "Tài khoản đối tác và thực tập sinh nay chọn được dịch vụ trong danh mục để lập đơn (chỉ xem, không sửa được danh mục)." },
      { kind: "doi", text: "Với tài khoản đối tác, ô đơn giá và ô giảm giá trên form lập đơn được khoá sẵn: giá luôn theo giá bán lẻ, tạm chưa giảm giá." },
    ],
  },
  {
    version: "1.14",
    date: "2026-09-26",
    items: [
      { kind: "sua", text: "Hướng dẫn viên bấm huỷ đơn nay được hỏi lại một lần trước khi huỷ; vùng huỷ đơn tách xa nút lưu số khách và có nút Thôi." },
      { kind: "doi", text: "Hướng dẫn viên không huỷ được tour đã qua ngày đi; cần huỷ thì nhờ văn phòng. Ngay trong ngày đi vẫn huỷ được." },
      { kind: "doi", text: "Dịch vụ nhập tay đã ngừng, không thêm mới được. Dịch vụ nhập tay trên đơn cũ chỉ để xem; muốn đổi thì xoá rồi chọn trong danh mục." },
      { kind: "doi", text: "Tài khoản đối tác lập đơn theo đúng giá bán lẻ của danh mục và tạm chưa được giảm giá; cần giảm cho khách thì nhờ văn phòng." },
      { kind: "doi", text: "Quản trị viên không tự đặt lại mã PIN của chính mình ở trang Quản lý tài khoản nữa; muốn đổi mã PIN thì vào trang Tôi." },
    ],
  },
  {
    version: "1.13",
    date: "2026-09-25",
    items: [
      { kind: "sua", text: "Sửa lỗi: hướng dẫn viên lưu số khách không còn làm đổi giá đã thoả thuận với khách; thêm khách thì tính theo đúng giá đã thoả thuận." },
      { kind: "sua", text: "Hướng dẫn viên bấm lưu mà không đổi số khách thì đơn giữ nguyên, không ghi thêm lần sửa nào." },
    ],
  },
  {
    version: "1.12",
    date: "2026-09-25",
    items: [
      { kind: "doi", text: "\"Sửa thông tin chuyến\" nay có một ô ngày khởi hành cho cả đơn; đổi ngày là đổi cho mọi dịch vụ trong đơn." },
      { kind: "doi", text: "Hệ thống không nhận đơn có các dịch vụ khác ngày nhau. Đơn cũ đang khác ngày vẫn sửa được giờ, điểm đón, ghi chú như trước." },
    ],
  },
  {
    version: "1.11",
    date: "2026-09-25",
    items: [
      { kind: "doi", text: "\"Lập đơn mới\" đổi tên thành \"Tạo đơn\". Màn Tạo đơn nay đi theo thứ tự: chọn ngày, chọn dịch vụ, rồi nhập thông tin khách." },
      { kind: "doi", text: "Mỗi đơn chỉ có một ngày khởi hành, chọn ở đầu màn Tạo đơn; không còn nút thêm dịch vụ nhập tay." },
      { kind: "moi", text: "Nút \"Sử dụng thông tin của tôi\" ở Tạo đơn: tự điền tên và số điện thoại của chính bạn làm thông tin khách." },
      { kind: "doi", text: "\"Đã cọc\" đổi thành \"Thanh toán trước\", \"Hình thức cọc\" đổi thành \"Phương thức thanh toán\" (để sẵn Tiền mặt)." },
      { kind: "doi", text: "Nút \"Xác nhận gửi khách\" trong đơn đổi tên thành \"Xem biên nhận\"; danh sách đơn hàng có thêm số thứ tự." },
    ],
  },
  {
    version: "1.10",
    date: "2026-09-25",
    items: [
      { kind: "doi", text: "Màn \"Nhân viên\" đổi tên thành \"Quản lý tài khoản\" (trên điện thoại là tab \"Tài khoản\"), vì ở đây quản lý cả tài khoản của đối tác." },
      { kind: "doi", text: "Mục \"Tài khoản\" ở thanh bên máy tính đổi tên thành \"Của tôi\"." },
      { kind: "doi", text: "Màn \"Hồ sơ\" đổi tên thành \"Danh bạ\"; trong mỗi hồ sơ, \"Vai trò theo nơi\" nay là \"Công việc tại đâu\", \"Quan hệ\" nay là \"Người liên hệ\"." },
    ],
  },
  {
    version: "1.9",
    date: "2026-09-24",
    items: [
      { kind: "doi", text: "Hồ sơ của người có tài khoản (nhân viên, đối tác) giờ chỉ quản trị viên sửa được tên và số liên hệ." },
      { kind: "doi", text: "Muốn tạm khoá hay cho nghỉ việc một người, dùng màn Nhân viên; màn Hồ sơ không còn tắt được người có tài khoản." },
    ],
  },
  {
    version: "1.8",
    date: "2026-09-24",
    items: [
      { kind: "moi", text: "Quản trị viên gán vai cho từng tài khoản (Giám đốc, Kế toán, Hướng dẫn viên nội bộ, Cộng tác viên…); quyền tự theo vai, xem trước trước khi lưu." },
      { kind: "moi", text: "Thêm vai Thực tập sinh: lập đơn và chỉ thấy đơn của mình (chưa chọn được dịch vụ từ danh mục — chờ quyết định)." },
      { kind: "moi", text: "Tạo tài khoản cho người đã có hồ sơ (ví dụ khách cũ) mà không tạo hồ sơ trùng." },
      { kind: "doi", text: "Quyền \"Super Admin\" đổi sang tên tiếng Việt. Chỉ Quản trị hệ thống mới cấp được quyền Quản trị." },
    ],
  },
  {
    version: "1.7",
    date: "2026-09-24",
    items: [
      { kind: "sua", text: "Trang Đăng nhập trên điện thoại gọn hơn, hiện đủ trong một màn hình, không phải kéo, kể cả khi mở bằng Safari." },
    ],
  },
  {
    version: "1.6",
    date: "2026-09-24",
    items: [
      { kind: "doi", text: "Trang Đăng nhập có giao diện mới, gọn trong một màn hình, không cần kéo. Nút Đăng nhập chỉ bấm được khi đã gõ đủ số điện thoại và 6 số mã PIN." },
      { kind: "moi", text: "Nút Face ID / vân tay nằm ngay cạnh nút Đăng nhập. Ô mã PIN có nút Hiện để xem lại số vừa gõ và bộ đếm 0/6." },
      { kind: "doi", text: "Gõ sai mã PIN thì ô PIN tự xoá để gõ lại. Số hỗ trợ kỹ thuật 0989 929 373 hiện ngay dưới nút Đăng nhập." },
      { kind: "doi", text: "Tên ứng dụng đổi thành Island Booking System. App đã cài trên iPhone vẫn giữ tên cũ dưới biểu tượng tới khi cài lại." },
    ],
  },
  {
    version: "1.5",
    date: "2026-09-24",
    items: [
      { kind: "sua", text: "Đơn do Đối tác lập nay để trống người phụ trách, chờ nhân viên Tour Đảo nhận lo đơn, không còn tự ghi Đối tác làm người phụ trách." },
    ],
  },
  {
    version: "1.4",
    date: "2026-09-24",
    items: [
      { kind: "moi", text: "Trang Trợ giúp mới (ở trang Tôi và menu bên trái): xem app vừa đổi gì qua từng bản. Chấm đỏ nhỏ báo khi có bản mới mà bạn chưa xem." },
      { kind: "doi", text: "Mở app là vào thẳng Trang chủ. Danh sách đơn nay nằm ở mục Đơn hàng." },
      { kind: "doi", text: "Trên máy tính và iPad, menu chuyển sang cột dọc bên trái; cạnh mục Đơn hàng có số đơn chưa xác nhận." },
      { kind: "moi", text: "Ô tìm kiếm trên đầu trang (máy tính): gõ mã đơn, tên khách hoặc số điện thoại rồi bấm Enter để lọc danh sách đơn." },
      { kind: "moi", text: "Trang chủ có biểu đồ doanh thu từng ngày trong tuần của bạn (máy tính, iPad). Quản trị viên thấy thêm khối \"Cần xem lại\": Sheet đổi giá, góp ý chưa trả lời." },
      { kind: "sua", text: "Tài khoản Đối tác mở app được đưa thẳng tới danh sách đơn, không còn gặp báo lỗi ở Trang chủ." },
    ],
  },
  {
    version: "1.3",
    date: "2026-09-23",
    items: [
      { kind: "moi", text: "Đăng nhập bằng Face ID hoặc vân tay: bật một lần ở trang Tôi, lần sau chạm một cái là vào, không cần gõ số điện thoại và mã PIN." },
      { kind: "moi", text: "Quên mã PIN: đặt mã PIN mới ngay trên máy đã bật Face ID, không cần nhờ quản trị viên." },
      { kind: "doi", text: "Quản trị viên thấy ai đã bật Face ID và gỡ được khi cần. Ngưng tài khoản hoặc đặt lại mã PIN sẽ gỡ luôn Face ID của người đó." },
    ],
  },
  {
    version: "1.2",
    date: "2026-09-23",
    items: [
      { kind: "moi", text: "Trang chủ mới cho nhân viên văn phòng: đơn còn thiếu tiền, đơn nháp chưa xác nhận, đơn chưa có người phụ trách, chuyến đón hôm nay và doanh thu tuần." },
    ],
  },
  {
    version: "1.1",
    date: "2026-09-22",
    items: [
      { kind: "doi", text: "Giao diện mới cho các trang: dễ đọc hơn trên điện thoại, bố cục hai cột trên máy tính." },
      { kind: "moi", text: "Ghi được người đặt tour trên từng đơn." },
      { kind: "moi", text: "Hướng dẫn viên có mục \"Việc của tôi\" ở trang Tôi: sửa số khách hoặc huỷ đơn kèm lý do cho đơn đã xác nhận mà mình phụ trách." },
      { kind: "doi", text: "Quyền \"Thực hiện\" đổi tên thành \"Hướng dẫn viên\"." },
      { kind: "sua", text: "Sửa lỗi không tạo được tài khoản nhân viên mới." },
    ],
  },
  {
    version: "1.0",
    date: "2026-09-21",
    items: [
      { kind: "moi", text: "Lập đơn dịch vụ tour từ bảng giá chung, ghi thông tin chuyến cho từng dịch vụ và xác nhận đơn." },
      { kind: "moi", text: "Gửi ảnh xác nhận đơn cho khách; giao người phụ trách cho từng đơn." },
      { kind: "moi", text: "Đăng nhập bằng số điện thoại và mã PIN, có bước xác minh chống dò mã." },
      { kind: "moi", text: "Cài app lên màn hình chính điện thoại; gửi ý kiến cho quản trị viên ở mục Góp ý / Báo lỗi." },
    ],
  },
];

// So sánh số phiên bản nằm ở `phien-ban.ts` (tách để giao diện không phải kéo cả nhật ký này vào gói mọi trang); xuất lại ở đây cho nơi đã nhập từ đây.
export { compareVersions, hasUnseenRelease };

/** Nhãn "Mới cập nhật" trên từng bản: chưa từng xem (hoặc rác) ⇒ chỉ bản mới nhất; đã xem X ⇒ mọi bản mới hơn X. */
export function isNewForViewer(version: string, seen: string | null, latest: string): boolean {
  if (seen === null || !parseVersion(seen)) return version === latest;
  return compareVersions(version, seen) > 0;
}

export const MAX_ITEM_LENGTH = 160;
const FORBIDDEN_WORDS = ["task", "commit", "api", "route", "migration", "worker", "deploy", "e2e", "d1", "null", "undefined"];
const FORBIDDEN_RE = new RegExp(`(^|[^\\p{L}\\p{N}_])(${FORBIDDEN_WORDS.join("|")})(?=$|[^\\p{L}\\p{N}_])`, "iu");
const SNAKE_RE = /[A-Za-z0-9]+_[A-Za-z0-9]+/;
const KINDS = new Set<string>(Object.keys(CHANGE_KIND_LABEL));

/** Mọi lỗi viết của nhật ký (rỗng = hợp lệ). Dùng ở changelog.test.ts. */
export function changelogProblems(log: readonly ReleaseNote[]): string[] {
  const out: string[] = [];
  if (log.length === 0) return ["Nhật ký rỗng: cần ít nhất một bản."];
  log.forEach((n, i) => {
    const at = `bản #${i} (${n.version})`;
    if (!parseVersion(n.version)) out.push(`${at}: số phiên bản không hợp lệ, cần dạng X.Y`);
    if (!isISODate(n.date)) out.push(`${at}: ngày không hợp lệ "${n.date}"`);
    if (n.items.length === 0) out.push(`${at}: cần ít nhất một gạch`);
    n.items.forEach((it, j) => {
      const t = it.text.trim();
      if (!KINDS.has(it.kind)) out.push(`${at} gạch ${j}: loại không hợp lệ "${it.kind}"`);
      if (!t) out.push(`${at} gạch ${j}: chữ rỗng`);
      if (t.length > MAX_ITEM_LENGTH) out.push(`${at} gạch ${j}: dài ${t.length} ký tự, tối đa ${MAX_ITEM_LENGTH}`);
      const bad = FORBIDDEN_RE.exec(t);
      if (bad) out.push(`${at} gạch ${j}: có chữ kỹ thuật "${bad[2]}"`);
      if (t.includes("`")) out.push(`${at} gạch ${j}: có dấu \``);
      if (SNAKE_RE.test(t)) out.push(`${at} gạch ${j}: có định danh kiểu snake_case`);
    });
    const next = log[i + 1];
    if (next && parseVersion(n.version) && parseVersion(next.version) && compareVersions(n.version, next.version) <= 0) out.push(`${at}: số phiên bản phải tăng dần nghiêm ngặt (mới nhất ở đầu), bản sau là ${next.version}`);
    if (next && isISODate(n.date) && isISODate(next.date) && n.date < next.date) out.push(`${at}: ngày ${n.date} sớm hơn bản cũ hơn (${next.date})`);
  });
  return out;
}

/** Cổng phát hành (scripts/kiem-phien-ban.mjs). "truoc": bản ở máy phải MỚI HƠN production; "sau": production phải BẰNG bản ở máy. remote null = production chưa báo số (coi là 1.0). */
export function releaseGate(local: string, remote: string | null, mode: "truoc" | "sau"): { ok: boolean; message: string } {
  const note = remote === null ? " (production chưa báo số phiên bản: coi là 1.0)" : "";
  const prod = remote ?? "1.0";
  if (!parseVersion(prod)) return { ok: false, message: `CHƯA ĐẠT: production trả số phiên bản lạ "${prod}".` };
  const cmp = compareVersions(local, prod);
  if (mode === "truoc") {
    return cmp > 0
      ? { ok: true, message: `ĐẠT: bản ở máy ${local} mới hơn production ${prod}${note}.` }
      : { ok: false, message: `CHƯA ĐẠT: bản ở máy ${local} không mới hơn production ${prod}${note}. Thêm mục mới vào đầu CHANGELOG (src/shared/changelog.ts).` };
  }
  return remote !== null && cmp === 0
    ? { ok: true, message: `ĐẠT: production đang chạy đúng bản ${local}.` }
    : { ok: false, message: `CHƯA ĐẠT: production báo ${prod}${note}, bản ở máy là ${local}.` };
}
