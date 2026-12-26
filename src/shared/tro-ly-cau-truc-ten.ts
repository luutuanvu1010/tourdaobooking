// BẢNG TÊN LỜI THƯỜNG cho kho (d) "cấu trúc Nền tảng" của trợ lý Hỗ trợ (ADR-0070 điều 1). VIẾT TAY — một nơi duy nhất dịch mã kỹ thuật sang lời thường.
// Bộ sinh `scripts/sinh-so-do-trang.mjs` đọc bảng này cùng `ALLOWED_EDGES` (src/architecture.test.ts), `MATRIX` (src/shared/permissions.ts), `PAGES` và
// bố cục trang, rồi sinh `src/shared/tro-ly-cau-truc.ts`. Thêm module hoặc ô quyền mà thiếu tên ở đây ⇒ bộ sinh NÉM LỖI ⇒ `npm run build:web` và `npm test` đỏ.
// Tên thừa (module / ô không còn trong mã) cũng ném lỗi.
//
// LUẬT VIẾT (chữ ở đây được gửi sang OpenAI): lời thường cho NGƯỜI DÙNG, không tên bảng / cột / hàm / tệp / đường dẫn API, không máy chủ, hạ tầng, không số
// tiền, SĐT, email. Bộ sinh chạy `viPhamChu` (src/shared/huong-dan.ts) + `viPhamKyThuat` (src/shared/tro-ly-loc-ky-thuat.ts) trên mọi chữ sinh ra và ném lỗi
// khi vi phạm. Chỉ ghi điều người dùng THẤY được; khoá (mã module, mã ô) ở bên trái KHÔNG BAO GIỜ đi ra ngoài.
// Nguồn tham khảo khi soạn: docs/so-do-kien-truc/README.md (KHÔNG gửi nguyên văn — ADR-0070 điều 1).
import type { OperationCode, PermissionCode } from "./permissions.ts";

export interface TenLoiThuong {
  /** Tên ngắn (dùng trong câu "Dựa vào: …", danh sách vai làm được). */
  readonly ten: string;
  /** Một hai câu: lo việc gì, người dùng thấy nó ở đâu. */
  readonly moTa: string;
}

/** Mỗi module của `src/modules/*` và mỗi nút của `ALLOWED_EDGES` (kể cả phân hệ đã khai ranh giới mà chưa có thư mục). */
export const TEN_PHAN_HE: Readonly<Record<string, TenLoiThuong>> = {
  accounts: { ten: "Quản lý tài khoản", moTa: "Tạo tài khoản đăng nhập cho nhân viên, đối tác, tài xế (Hành chính nhân sự hoặc người phụ trách hệ thống); gán vai trò; ngưng tài khoản khi nghỉ việc; đặt lại PIN, gỡ Face ID, mở khoá (Quản trị). Làm ở trang Quản lý tài khoản." },
  audit: { ten: "Nhật ký", moTa: "Ghi dấu vết ai làm gì, lúc nào, cho mọi thay đổi quan trọng của mọi phân hệ. Lịch sử của một đơn lấy từ đây nhưng chỉ Quản trị hệ thống thấy tên người làm; trang Nhật ký toàn hệ thống cũng chỉ Quản trị hệ thống xem." },
  auth: { ten: "Đăng nhập", moTa: "Đăng nhập bằng số điện thoại và mã PIN hoặc Face ID, ghi nhớ máy đang đăng nhập, tạm khoá khi nhập sai nhiều lần." },
  bangtin: { ten: "Bảng tin", moTa: "Báo tức thì cho mọi màn hình đang mở khi một đơn vừa đổi, nên danh sách đơn tự cập nhật mà không cần tải lại trang." },
  billing: { ten: "Sổ tiền", moTa: "Ghi các khoản thu tiền của đơn, bấm Xác nhận đối tác đã trả đủ và Hoàn thành, sổ công nợ của từng người và công ty, ghi hoàn tiền cho khách." },
  catalog: { ten: "Dịch vụ và giá", moTa: "Danh mục dịch vụ tour và bảng giá, đồng bộ từ bảng tính Google của công ty; người lập đơn chọn dịch vụ từ danh mục này." },
  company: { ten: "Thông tin công ty", moTa: "Tên, mã số thuế, địa chỉ, đường dây nóng của Tour Đảo, hiện trên biên nhận gửi khách và trang đăng nhập." },
  "anh-ban-giao": { ten: "Ảnh bàn giao", moTa: "Hướng dẫn viên, tài xế công ty và văn phòng chụp ảnh lúc giao vé, giao khách cho tài xế, gắn vào đơn đã xác nhận; văn phòng, Kế toán, Quản trị xem; Quản trị hệ thống ẩn hoặc xoá có lý do." },
  "dang-ky": { ten: "Đăng ký đối tác", moTa: "Người chưa có tài khoản điền phiếu đăng ký làm đối tác; Quản trị hoặc Quản trị hệ thống xem phiếu, đối chiếu Danh bạ rồi xác minh, yêu cầu bổ sung hoặc từ chối." },
  dispatch: { ten: "Người phụ trách đơn", moTa: "Giao, nhận, đổi người phụ trách một đơn; hàng chờ nhận cho đơn chưa có ai phụ trách; hướng dẫn viên huỷ hoặc sửa số khách đơn mình phụ trách." },
  feedback: { ten: "Hỗ trợ (góp ý, báo lỗi)", moTa: "Mọi tài khoản gửi yêu cầu tới một nhóm hỗ trợ, có thể gắn một đơn do mình lập, và theo dõi yêu cầu của mình; khung trao đổi tự cập nhật tin mới khi đang mở. Thành viên nhóm nhận việc, đặt mức ưu tiên (Thường, Cao, Khẩn), trả lời và chuyển yêu cầu của nhóm mình; Trưởng nhóm giao việc cho thành viên khác; Quản trị hệ thống xem và quản lý mọi nhóm." },
  "giao-dien": { ten: "Giao diện công ty", moTa: "Màu thanh trên, màu nút chính, phông chữ và cỡ chữ chung cho cả công ty; chỉ người phụ trách hệ thống chỉnh, ai cũng thấy kết quả. Có kiểm chữ đủ dễ đọc trước khi lưu và ghi nhật ký mỗi lần đổi." },
  "ve-dien-tu": { ten: "Vé điện tử", moTa: "Quản lý vé ảnh của nhà cung cấp, giữ chỗ vé theo loại vé, nhóm khách và ngày đi; chỉ cho xem hoặc gửi vé khi khách đã trả đủ." },
  "ky-so": { ten: "Khoá sổ tháng", moTa: "Các tháng đã khoá sổ và luật ghi lùi ngày." },
  "lan-gui": { ten: "Chống ghi trùng", moTa: "Khi mạng chập chờn mà bấm Lưu lại, Nền tảng nhận ra lần bấm trước đã được ghi nên không ghi thêm lần nữa, và báo \"Lần bấm trước đã được ghi\". Chạy ngầm cho mọi thao tác lưu, không có màn hình riêng." },
  locations: { ten: "Địa điểm", moTa: "Danh sách nơi đón, nơi trả dùng chung khi lập đơn và xếp chuyến; Quản trị thêm, sửa ở trang Địa điểm." },
  maintenance: { ten: "Chế độ bảo trì", moTa: "Khi bật, chỉ người phụ trách hệ thống còn dùng được Nền tảng; mọi người khác, kể cả Quản trị, thấy màn hình bảo trì. Chỉ người phụ trách hệ thống bật, tắt." },
  orders: { ten: "Đơn hàng", moTa: "Lập, sửa, xác nhận, huỷ đơn; dịch vụ của đơn, lượt đưa đón (giờ, nơi đón), danh sách hành khách. Tiền của đơn do Nền tảng tự tính từ giá danh mục và số khách." },
  parties: { ten: "Danh bạ", moTa: "Hồ sơ khách, đại lý, nhân viên, hướng dẫn viên, tài xế, nhà xe đối tác và công ty chủ; liên hệ, công việc, giấy tờ của người (số giấy tờ luôn bị che)." },
  pricing: { ten: "Bảng mức hoa hồng và nhà cung cấp", moTa: "Mức hoa hồng cho đối tác theo dịch vụ, nhà cung cấp của từng dịch vụ, cách tính hoa hồng và giá đại lý." },
  receipt: { ten: "Biên nhận", moTa: "Dựng ảnh biên nhận gửi khách từ đơn, số tiền đã trả, còn lại và thông tin công ty." },
  staff: { ten: "Tài khoản nhân viên", moTa: "Giữ tài khoản và các quyền của từng người; tên hiển thị lấy từ hồ sơ trong Danh bạ." },
  thongbao: { ten: "Thông báo", moTa: "Hình chuông ở đầu trang, dải tin quan trọng phải bấm Đã hiểu, thông báo trên điện thoại; Quản trị hệ thống gửi thông báo thủ công." },
  "tro-ly": { ten: "Trợ lý Hỗ trợ", moTa: "Trả lời cách dùng Nền tảng dựa trên hướng dẫn và sơ đồ Nền tảng; không xem được dữ liệu thật. Quản trị hệ thống bật, tắt theo vai trò ở trang Trợ lý Hỗ trợ." },
  "van-chuyen": { ten: "Vận chuyển", moTa: "Xe, giấy tờ xe, tài xế và bảng Điều phối xe: xếp khách của nhiều đơn lên một chuyến, tài xế bấm tiến độ. Có Lịch xe bận cho xe vào xưởng." },
};

/**
 * Lý do một phân hệ dựa vào phân hệ khác (khoá "<phân hệ>><phân hệ được dựa vào>", tuỳ chọn). Khoá phải là cạnh có thật trong `ALLOWED_EDGES`, không thì bộ
 * sinh ném lỗi (cạnh đã bỏ mà lý do còn = chữ sai).
 */
export const LY_DO_PHU_THUOC: Readonly<Record<string, string>> = {
  "van-chuyen>orders": "lấy khách và lượt đưa đón từ đơn đã xác nhận",
  "van-chuyen>parties": "lấy tài xế, nhà xe và giấy tờ của tài xế",
  "van-chuyen>locations": "điểm đón, điểm trả của chuyến",
  "dispatch>orders": "người phụ trách gắn với một đơn",
  "orders>catalog": "đơn chọn dịch vụ và giá từ danh mục",
  "orders>parties": "khách của đơn là một hồ sơ trong Danh bạ",
  "orders>locations": "nơi đón, nơi trả của lượt đưa đón",
  "billing>orders": "khoản thu tiền gắn với một đơn",
  "receipt>orders": "biên nhận lấy dịch vụ và khách từ đơn",
  "receipt>billing": "biên nhận lấy số đã trả, còn lại từ sổ tiền",
  "thongbao>orders": "tin báo khi đơn được xác nhận, giao, nhận, huỷ",
  "auth>maintenance": "đang bảo trì thì chặn đăng nhập",
};

/**
 * Mỗi ô quyền của `MATRIX`. `ten` dùng trong danh sách "vai làm được / không làm được" nên viết như một việc ("xác nhận, sửa, huỷ đơn").
 * Kiểu `Record<OperationCode, …>` nên `tsc` cũng bắt thiếu; bộ sinh bắt lần nữa (và bắt tên thừa).
 */
export const TEN_THAO_TAC: Readonly<Record<OperationCode, TenLoiThuong>> = {
  "order.view": { ten: "xem đơn", moTa: "Mở danh sách đơn và trang chi tiết đơn." },
  "money.view": { ten: "xem tiền của đơn", moTa: "Thấy thành tiền, tổng, đã trả, còn lại của đơn và giá trong danh mục." },
  "order.history.view": { ten: "xem lịch sử sửa đơn", moTa: "Xem đơn đã đổi gì, lúc nào. Tên người làm chỉ Quản trị hệ thống xem được." },
  "contact.view": { ten: "xem liên hệ khách", moTa: "Thấy tên, số điện thoại khách, nơi đón, giờ đón và danh sách hành khách của đơn." },
  "order.create": { ten: "lập đơn mới", moTa: "Dùng trang Tạo đơn; đơn mới là của người lập." },
  "order.modify": { ten: "sửa, xác nhận, huỷ đơn", moTa: "Sửa đơn chưa xác nhận, bấm Xác nhận đơn, huỷ đơn. Đối tác không bấm Xác nhận đơn mà bấm Gửi đơn." },
  "order.submit": { ten: "gửi đơn", moTa: "Đối tác bấm Gửi đơn để đơn của mình vào bước xác nhận hoặc chuyển cho chuyên viên phụ trách." },
  "order.confirm.review": { ten: "quyết định đơn chờ xác nhận (Bán hàng, Quản trị, Quản trị hệ thống)", moTa: "Chỉ Bán hàng, Quản trị và Quản trị hệ thống: xem đơn đang chờ xác nhận và chọn Còn vé, xác nhận đơn, Hết vé hoặc Huỷ. Người lập đơn không tự quyết đơn của mình, trừ nhân viên nội bộ khi Quản trị hệ thống bật tự xác nhận." },
  "order.trip.edit": { ten: "sửa thông tin chuyến sau xác nhận", moTa: "Sửa giờ đón, nơi đón, ghi chú của đơn đã xác nhận." },
  "order.leg.short_notice": { ten: "đặt gấp lượt đưa đón", moTa: "Bấm Đặt gấp kèm lý do cho lượt đưa đón đã qua hạn chốt để xác nhận và xếp xe được. Lượt chưa qua hạn chốt thì không cần (và không bấm được)." },
  "order.leg.short_notice.view": { ten: "xem chi tiết dấu Đặt gấp", moTa: "Thấy lý do, người bấm và lúc bấm Đặt gấp của lượt đưa đón." },
  "order.passenger.write": { ten: "nhập danh sách hành khách", moTa: "Thêm, sửa, huỷ dòng họ tên và năm sinh hành khách của đơn." },
  "order.service.manual": { ten: "thêm dịch vụ nhập tay", moTa: "Gõ tên và giá một dịch vụ không có trong danh mục, khi Quản trị hệ thống đang bật Dịch vụ nhập tay." },
  "task.progress": { ten: "cập nhật tiến độ việc được giao", moTa: "Báo tiến độ việc được giao trên đơn." },
  "order.money.edit": { ten: "sửa số khách sau xác nhận", moTa: "Sửa số khách của đơn đã xác nhận, chưa tới bước Đối tác đã trả đủ, kèm lý do: người lập đơn (Bán hàng), Kế toán, Quản trị bấm Sửa số khách dịch vụ trên trang đơn và chọn lý do từ danh sách, kể cả sau ngày đi; hướng dẫn viên đang phụ trách sửa ở Việc của tôi tới hết ngày đi. Nền tảng tự tính lại tiền và ghi thành dòng điều chỉnh." },
  "deposit.refund.approve": { ten: "duyệt hoàn thu trước đơn huỷ", moTa: "Duyệt hoàn tiền khách đã trả của đơn huỷ (có lý do, trong hạn), huỷ phần duyệt hoàn chưa chi, xác nhận dòng đã hoàn ngoài hệ thống. Người duyệt không tự chi." },
  "deposit.transfer.approve": { ten: "duyệt chuyển thu trước sang đơn mới", moTa: "Duyệt chuyển tiền khách đã trả của đơn huỷ sang một đơn khác (có lý do), huỷ phần duyệt chuyển chưa ghi. Kế toán, Quản trị, Quản trị hệ thống làm được; người duyệt không tự ghi chuyển." },
  "deposit.outside.record": { ten: "ghi đã hoàn ngoài hệ thống", moTa: "Ghi một dòng “đã hoàn ngoài hệ thống” cho đơn huỷ cũ mà công ty đã trả tay cho khách; cần Quản trị xác nhận mới tính." },
  "order.cancel.classify": { ten: "chọn lý do “Công ty huỷ” và phân loại lý do huỷ", moTa: "Khi huỷ đơn, chọn được nhóm lý do “Công ty huỷ” (hoàn toàn bộ, không bị hạn 60 ngày); phân loại đơn huỷ “chưa kết luận” sang khách huỷ, công ty huỷ hoặc huỷ để lập lại." },
  "order.cancel": { ten: "huỷ đơn mình phụ trách theo quyền hướng dẫn viên (kèm lý do)", moTa: "Hướng dẫn viên huỷ đơn mình đang phụ trách (đơn đã xác nhận, trước ngày đi), luôn kèm lý do. Người lập đơn huỷ đơn bằng việc sửa, xác nhận, huỷ đơn." },
  "dispatch.assign": { ten: "giao, đổi người phụ trách", moTa: "Chọn hoặc đổi người phụ trách một đơn." },
  "dispatch.claim": { ten: "nhận đơn đang chờ", moTa: "Bấm nhận phụ trách một đơn chưa có người phụ trách." },
  "dispatch.sales.claim": { ten: "nhận người phụ trách", moTa: "Bấm nhận làm người phụ trách một đơn chưa có người (người được mời có ưu tiên trong giờ hành chính)." },
  "dispatch.sales.assign": { ten: "đổi người phụ trách", moTa: "Quản trị hoặc Quản trị hệ thống đặt, đổi hoặc gỡ người phụ trách của một đơn." },
  "dispatch.sales.invitees": { ten: "xem danh sách Bán hàng để mời làm người phụ trách", moTa: "Ở trang Tạo đơn, chọn người Bán hàng để mời nhận phụ trách đơn; chỉ hiện tên, không có số điện thoại." },
  "dispatch.refuse": { ten: "trả đơn mình đang phụ trách (Từ chối)", moTa: "Người đang phụ trách bấm Từ chối đơn, chọn lý do; đơn về hàng chờ. Không trả được khi đơn đi hôm nay hoặc ngày mai — gọi văn phòng để đổi người." },
  "dispatch.guides.view": { ten: "xem danh sách hướng dẫn viên", moTa: "Danh sách hẹp các hướng dẫn viên nội bộ." },
  "payment.receive": { ten: "ghi khoản thu tiền", moTa: "Ghi số tiền khách đã trả cho đơn ở mục Thanh toán của trang đơn." },
  "payment.proof.view": { ten: "xem ảnh biên lai chuyển khoản", moTa: "Mở ảnh biên lai Đối tác gửi kèm khoản «Công ty thu, chuyển khoản» ở mục Thanh toán của trang đơn." },
  "payment.proof.purge": { ten: "gỡ ảnh biên lai gửi nhầm", moTa: "Gỡ ảnh biên lai chuyển khoản gửi nhầm và dọn kho ảnh biên lai." },
  "order.photo.upload": { ten: "gửi ảnh bàn giao", moTa: "Chụp và gửi ảnh lúc giao vé, giao khách cho tài xế, gắn vào đơn đã xác nhận (Hướng dẫn viên: đơn đang phụ trách; tài xế công ty: lượt đón trong chuyến mình lái)." },
  "order.photo.view": { ten: "xem ảnh bàn giao", moTa: "Xem ảnh bàn giao của đơn (Hướng dẫn viên, tài xế chỉ xem ảnh mình gửi). Mỗi lần mở đều được ghi lại." },
  "order.photo.hide": { ten: "ẩn ảnh bàn giao", moTa: "Ẩn ảnh bàn giao gửi nhầm, có ghi lý do; ảnh vẫn được giữ trong kho." },
  "order.photo.purge": { ten: "xoá ảnh bàn giao", moTa: "Xoá hẳn ảnh lọt giấy tờ tuỳ thân, ảnh khách yêu cầu xoá, ảnh quá hạn giữ; dọn kho ảnh bàn giao." },
  "dai-ly.nop.ghi": { ten: "gửi khoản nộp kèm biên lai", moTa: "Bấm «Đã chuyển tiền» trên Phiếu công nợ với Tour Đảo của đơn mình đặt, kèm ảnh biên lai." },
  "dai-ly.nop.xac-nhan": { ten: "xác nhận khoản nộp của đại lý", moTa: "Đối chiếu với tài khoản ngân hàng rồi xác nhận hoặc từ chối khoản nộp đại lý gửi; khoản đã xác nhận được trừ vào công nợ." },
  "dai-ly.nop.xem": { ten: "xem khoản nộp của đại lý", moTa: "Xem khoản nộp và ảnh biên lai trên Phiếu công nợ với Tour Đảo." },
  "dai-ly.nop.ghi-thay": { ten: "ghi đối tác đã chuyển tiền", moTa: "Ghi thay đối tác khoản tiền họ đã chuyển cho Tour Đảo, kèm ảnh biên lai, với đơn mà đối tác không tự ghi được; Kế toán khác người ghi xác nhận." },
  "payment.refund": { ten: "ghi hoàn tiền cho khách", moTa: "Ghi khoản trả lại khách trong sổ." },
  "order.handover": { ten: "bấm Xác nhận đối tác đã trả đủ", moTa: "Báo đơn đã phục vụ xong và đã thu đủ tiền." },
  "order.complete": { ten: "bấm Hoàn thành", moTa: "Kế toán chốt đơn sau khi đối chiếu tiền." },
  "ledger.view": { ten: "xem sổ công nợ", moTa: "Xem sổ của mình, hoặc sổ mọi người và công ty." },
  "ledger.write": { ten: "ghi sổ công nợ", moTa: "Xác nhận công ty đã nhận tiền, ghi nộp, trả, huỷ dòng sổ; gửi yêu cầu điều chỉnh công nợ (số dư chỉ đổi khi người khác duyệt)." },
  "attribution.request": { ten: "đề nghị hoàn, bồi thường", moTa: "Mở phiếu đề nghị khi đơn đã tới bước Đối tác đã trả đủ có sai sót hoặc khách cần được hoàn, bồi thường." },
  "attribution.decide": { ten: "quyết định ai chịu", moTa: "Chọn trường hợp, bên chịu và số tiền của một đề nghị; người ghi tiền phải là người khác." },
  "ledger.adjust.approve": { ten: "duyệt điều chỉnh công nợ", moTa: "Duyệt hoặc từ chối yêu cầu điều chỉnh công nợ do người khác tạo; không tự duyệt yêu cầu của mình." },
  "ledger.period.close": { ten: "khoá sổ tháng", moTa: "Khoá một tháng đã qua: không ghi thêm tiền có ngày trong tháng đó; không mở lại được." },
  "partner.commission.view": { ten: "xem bảng mức hoa hồng đối tác", moTa: "Xem mức hoa hồng theo vai người dùng, theo đối tác, theo dịch vụ hoặc nhóm dịch vụ." },
  "partner.commission.write": { ten: "đặt mức hoa hồng đối tác", moTa: "Thêm mức hoa hồng mới, đóng mức cũ (không sửa, không xoá)." },
  "partner.signup_tier.write": { ten: "đặt cấp cho đối tác tự đăng ký", moTa: "Chọn cấp mà người được duyệt từ phiếu đăng ký nhận sẵn, tuỳ vai trò lúc duyệt." },
  "partner.org.manager.write": { ten: "giao, chuyển quyền quản lý tổ chức", moTa: "Giao hoặc chuyển người quản lý tổ chức, gỡ người quản lý khi tổ chức không còn thành viên, gỡ thành viên. Quản lý bán hàng, Quản trị và Quản trị hệ thống." },
  "catalog.ticket_flag.write": { ten: "đặt ô Có vé", moTa: "Chọn dịch vụ hoặc cả nhóm có vé điện tử hay không; máy chỉ giữ vé và báo thiếu vé cho dịch vụ Có vé." },
  "catalog.confirm_flag.write": { ten: "bật, tắt cần kiểm vé", moTa: "Chọn vé hoặc cả nhóm vé phải chờ người kiểm vé trước khi đơn được xác nhận." },
  "catalog.hidden.write": { ten: "ngừng bán, mở bán lại dịch vụ", moTa: "Tạm không cho lập đơn với một dịch vụ, rồi mở lại khi bán được." },
  "catalog.seasonal.write": { ten: "đặt, kết thúc giá mùa vụ", moTa: "Đặt mức tăng giá cho một dịch vụ hoặc cả nhóm trong một khoảng ngày đi; giá chỉ áp sau khi người khác duyệt." },
  "catalog.seasonal.approve": { ten: "duyệt giá mùa vụ", moTa: "Duyệt mức tăng giá mùa vụ do người khác đặt; không duyệt được mức do chính mình đặt." },
  "catalog.price_policy.write": { ten: "đặt, kết thúc chính sách giá", moTa: "Đặt trước giá của các dịch vụ trong một nhóm cho một khoảng ngày đi; giá chỉ áp sau khi người khác duyệt." },
  "catalog.price_policy.approve": { ten: "duyệt chính sách giá", moTa: "Duyệt chính sách giá do người khác đặt; không duyệt được chính sách do chính mình đặt." },
  "catalog.seasonal.cap": { ten: "đặt mức tăng tối đa của giá mùa vụ", moTa: "Đặt số phần trăm tăng giá mùa vụ cao nhất được phép." },
  "catalog.sync": { ten: "đồng bộ danh mục từ Google Sheet (đã thôi dùng)", moTa: "Danh mục không còn đồng bộ từ Google Sheet: Quản trị thêm, sửa dịch vụ ngay ở Dịch vụ & giá. Ô quyền này còn giữ nhưng không mở việc gì." },
  "catalog.attribute.assign": { ten: "gắn đặc điểm cho dịch vụ", moTa: "Chọn giá trị đặc điểm (ví dụ có gồm vận chuyển hay không) cho từng dịch vụ, hoặc để dịch vụ theo giá trị chung của nhóm." },
  "sales.block.write": { ten: "đặt và kết thúc luật bán theo vai người dùng", moTa: "Thêm luật «vai trò này không được đặt dịch vụ, nhóm hoặc đặc điểm này», đặt ngày kết thúc luật (không sửa, không xoá)." },
  "credit.limit.write": { ten: "bật, đổi và ngừng Trả sau của đại lý", moTa: "Bật, đổi hoặc ngừng Trả sau của một đối tác: hạn mức, thời hạn trả và ân hạn tính bằng giờ, cả số gợi ý. Quản trị chỉ tới mức tối đa Quản trị hệ thống đặt." },
  "credit.ceiling.write": { ten: "đặt mức tối đa Quản trị được cấp", moTa: "Đặt con số hạn mức lớn nhất mà Quản trị được bật cho một đại lý; cao hơn thì Quản trị hệ thống tự đặt." },
  "billing.partner_channel.write": { ten: "đổi công tắc «Khách của đối tác trả cho Công ty»", moTa: "Bật hoặc tắt công tắc chung cho cả Nền tảng: Bật thì khách của đối tác trả thẳng cho Công ty như trước, Tắt thì đơn lập sau đó do đối tác tự thu. Chỉ Quản trị hệ thống đổi." },
  "billing.partner_channel.view": { ten: "xem công tắc «Khách của đối tác trả cho Công ty»", moTa: "Xem công tắc đang Bật hay Tắt, từ lúc nào và ai đã đổi." },
  "credit.service_rule.write": { ten: "đặt và gỡ Trả sau theo dịch vụ", moTa: "Đặt, đổi số giờ trả và ân hạn, hoặc gỡ dấu Trả sau theo dịch vụ cho một nhóm hay một dịch vụ. Chỉ Quản trị hệ thống." },
  "checkin.service_rule.write": { ten: "bật và tắt Trả lúc check-in theo dịch vụ", moTa: "Bật, tắt hoặc gỡ dấu «Trả lúc check-in» cho một nhóm hay một dịch vụ. Dịch vụ chưa được bật thì đơn không chọn được «Trả lúc check-in». Quản trị, Quản lý bán hàng, Quản trị hệ thống." },
  "checkin.service_rule.view": { ten: "xem Trả lúc check-in theo dịch vụ", moTa: "Xem nhóm và dịch vụ nào đang được bật hay tắt «Trả lúc check-in»." },
  "credit.service_rule.view": { ten: "xem Trả sau theo dịch vụ", moTa: "Xem nhóm và dịch vụ nào đang có dấu Trả sau theo dịch vụ, số giờ trả, ân hạn và cảnh báo nếu có." },
  "credit.due.extend": { ten: "ân hạn đơn trả sau", moTa: "Lùi hạn trả của một đơn trả sau đã xác nhận về sau, bắt buộc ghi lý do; không rút ngắn được." },
  "credit.order.approve": { ten: "duyệt trả sau cho một đơn", moTa: "Chuyển một đơn Thanh toán ngay đã xác nhận, đã giữ đủ vé, thành đơn trả sau trong mức trần Quản trị hệ thống đặt; bắt buộc ghi lý do. Bán hàng chỉ duyệt đơn mình lập hoặc đang phụ trách." },
  "credit.approval_policy.write": { ten: "đổi cài đặt duyệt trả sau", moTa: "Bật hoặc tắt duyệt trả sau cho từng đơn, đặt mức trần mỗi đơn, mức trần mỗi đối tác, thời hạn trả và ân hạn." },
  "credit.approval_policy.view": { ten: "xem cài đặt duyệt trả sau", moTa: "Xem duyệt trả sau cho từng đơn đang bật hay tắt, hai mức trần và số giờ đang áp dụng." },
  "credit.own.view": { ten: "xem Trả sau của mình", moTa: "Đại lý xem hạn mức, số đang nợ, hạn mức khả dụng và từng đơn nợ kèm hạn trả của chính hồ sơ mình." },
  "credit.due.remind": { ten: "nhắc hạn trả sau (Nền tảng tự làm)", moTa: "Nền tảng tự gửi tin nhắc đại lý trước hạn trả 6 giờ và lúc quá hạn, mỗi 15 phút xét một lượt. Không có nút cho người bấm." },
  "credit.due.set_on_tickets": { ten: "tính hạn trả khi đủ vé (Nền tảng tự làm)", moTa: "Đơn trả sau được duyệt lúc còn chờ vé: Nền tảng tự tính hạn trả khi đơn giữ đủ vé, hoặc khi tới ngày đi mà vẫn thiếu vé, mỗi 15 phút xét một lượt. Không có nút cho người bấm." },
  "credit.limit.view": { ten: "xem hạn mức trả sau và nợ", moTa: "Xem hạn mức, số đang nợ, hạn mức khả dụng và các đơn trả sau còn nợ của từng đối tác." },
  "supply.terms.view": { ten: "xem nhà cung cấp dịch vụ", moTa: "Xem dịch vụ nào do Tour Đảo bán, dịch vụ nào do nhà cung cấp bán và tỷ lệ mua lại." },
  "supply.terms.write": { ten: "đặt nhà cung cấp dịch vụ", moTa: "Thêm điều khoản nhà cung cấp mới, ngừng điều khoản cũ." },
  "order.terms.view": { ten: "xem phần đối tác của đơn", moTa: "Xem hoa hồng, giá đại lý của từng dịch vụ trên đơn; Đối tác chỉ thấy số tiền hoa hồng của mình." },
  "order.terms.override": { ten: "sửa hoa hồng, nhà cung cấp", moTa: "Sửa mức hoa hồng hoặc nhà cung cấp cho một dịch vụ của đơn đã xác nhận, có lý do." },
  "invoice.request": { ten: "yêu cầu xuất hoá đơn", moTa: "Ghi yêu cầu và thông tin xuất hoá đơn." },
  "invoice.issue": { ten: "đánh dấu đã xuất hoá đơn", moTa: "Ghi hoá đơn đã xuất." },
  "accounting.entry.mark": { ten: "đánh dấu đã nhập phần mềm kế toán", moTa: "Ghi đơn đã nhập vào phần mềm kế toán và số hoá đơn đã nhập." },
  "accounting.entry.view": { ten: "xem dấu đã nhập phần mềm kế toán", moTa: "Thấy nhãn đã nhập phần mềm kế toán trên đơn." },
  "party.view": { ten: "xem Danh bạ", moTa: "Xem hồ sơ khách, đại lý và người trong Danh bạ." },
  "party.write": { ten: "thêm, sửa hồ sơ trong Danh bạ", moTa: "Tạo, sửa hồ sơ khách, đại lý, người chưa có tài khoản." },
  "party.staff.write": { ten: "sửa hồ sơ người có tài khoản", moTa: "Sửa tên, liên hệ của hồ sơ gắn với một tài khoản." },
  "party.deactivate": { ten: "ngừng dùng, dùng lại hồ sơ trong Danh bạ", moTa: "Bỏ hoặc tick lại ô «Đang dùng» của hồ sơ khách, đại lý, người chưa có tài khoản." },
  "party.personal.view": { ten: "xem ngày sinh, địa chỉ cá nhân", moTa: "Xem và ghi ngày sinh, địa chỉ cá nhân của hồ sơ người khác trong Danh bạ." },
  "admin.manage": { ten: "quản trị danh mục", moTa: "Quản lý địa điểm, dịch vụ và giá, các danh mục cài đặt, vai trò trong Danh bạ." },
  "admin.manage.superadmin": { ten: "gán, gỡ quyền Quản trị hệ thống", moTa: "Cấp hoặc bỏ quyền Quản trị hệ thống của một tài khoản." },
  "account.access.manage": { ten: "đặt lại PIN, gỡ Face ID, mở khoá", moTa: "Giúp tài khoản khác đăng nhập lại." },
  "account.create": { ten: "thêm tài khoản", moTa: "Tạo tài khoản mới (nhân viên, đối tác, tài xế đối tác) ở trang Quản lý tài khoản." },
  "account.view": { ten: "xem danh sách tài khoản", moTa: "Mở trang Quản lý tài khoản." },
  "account.edit": { ten: "sửa tài khoản", moTa: "Sửa tên, số điện thoại, ngưng hoặc mở lại, gán vai trò cho tài khoản cấp dưới." },
  "audit.view": { ten: "xem trang Nhật ký", moTa: "Xem nhật ký toàn hệ thống." },
  "feedback.submit": { ten: "gửi góp ý, báo lỗi", moTa: "Gửi góp ý hoặc báo lỗi từ mục Hỗ trợ." },
  "feedback.view": { ten: "xem yêu cầu hỗ trợ", moTa: "Xem yêu cầu mình đã gửi. Thành viên nhóm xem thêm yêu cầu của nhóm mình; Quản trị hệ thống xem mọi yêu cầu." },
  "feedback.triage": { ten: "tiếp nhận mọi yêu cầu hỗ trợ", moTa: "Đổi trạng thái, người xử lý, ghi chú nội bộ cho yêu cầu của mọi nhóm. Thành viên nhóm làm các việc này với yêu cầu của nhóm mình mà không cần quyền này." },
  "feedback.team.manage": { ten: "quản lý nhóm hỗ trợ", moTa: "Tạo, sửa, ngưng nhóm hỗ trợ và gán, gỡ thành viên nhóm." },
  "dispatch.policy.lead": { ten: "đặt hạn chốt", moTa: "Đổi hạn chốt trước giờ đón và cảnh báo sắp tới hạn chốt (Quản trị, Quản trị hệ thống); các cài đặt điều phối khác chỉ Quản trị hệ thống." },
  "ve.kho.manage": { ten: "nhập và quản lý vé điện tử", moTa: "Nhập lô vé ảnh của nhà cung cấp, xem còn bao nhiêu vé theo từng loại, thu hồi vé hỏng. Bán hàng, Quản trị và Quản trị hệ thống." },
  "ve.huy-hang-ngoai": { ten: "huỷ vé hãng ngoài đã cấp cho đơn", moTa: "Huỷ một vé hoặc cả lô vé hãng ngoài đã từng giữ cho đơn. Quản lý bán hàng, Quản trị (gồm Điều hành chung) và Quản trị hệ thống; Bán hàng thường không, nhưng vẫn huỷ được lô nhập dở chưa cấp cho đơn nào." },
  "ve.phat-hanh": { ten: "tạo vé Tour Đảo", moTa: "Tạo và thao tác lô vé Tour Đảo (vé do công ty tự phát). Kế toán, Quản trị, Quản trị hệ thống và Quản lý bán hàng; Bán hàng thường không." },
  "ve.doi-chieu.view": { ten: "đối chiếu vé và người quét", moTa: "Xem theo ngày số khách theo đơn so với số vé đã quét, số vé Tour Đảo từng loại, và số lượt quét của từng người. Kế toán, Quản trị, Quản trị hệ thống và Quản lý bán hàng; chỉ xem, không sửa." },
  "ve.quet.tinh": { ten: "quét vé Tour Đảo (tính đã dùng)", moTa: "Quét vé Tour Đảo và tính vé đã dùng. Hướng dẫn viên, Bán hàng, Quản lý bán hàng, Kế toán, Quản trị và Quản trị hệ thống; Tài xế chỉ xem." },
  "ve.quet.xem": { ten: "quét vé Tour Đảo (chỉ xem)", moTa: "Quét vé Tour Đảo để xem vé có hợp lệ không, không tính đã dùng. Mọi người quét được, thêm Tài xế công ty." },
  "ve.cap.send": { ten: "giữ chỗ và gửi vé điện tử cho khách", moTa: "Bấm cấp vé khi còn thiếu, xem ảnh vé và gửi cho khách khi khách đã trả đủ. Bán hàng chỉ với khách của mình hoặc được giao; Quản trị và Quản trị hệ thống với mọi khách." },
  "audit.money.daily": { ten: "soát tiền hằng ngày (Nền tảng tự làm)", moTa: "Mỗi sáng 7 giờ Nền tảng tự soát số liệu tiền và vé; có chỗ lệch thì gửi một thư nêu tên luật và số chỗ lệch, không kèm tên khách hay số tiền. Không có nút cho người bấm." },
  "ve.kho.purge": { ten: "xoá ảnh vé hết hạn lưu (Nền tảng tự làm)", moTa: "Nền tảng tự xoá ảnh vé của lô đã huỷ khi quá hạn lưu, rồi ghi một dòng Xoá ảnh vé hết hạn lưu vào nhật ký. Không có nút cho người bấm." },
  "settings.ops": { ten: "cài đặt vận hành", moTa: "Bảo trì, chính sách điều phối, trợ lý Hỗ trợ và các cài đặt chung." },
  "order.pool.view": { ten: "xem hàng chờ nhận", moTa: "Xem các đơn chưa có người phụ trách để bấm nhận." },
  "notice.send": { ten: "gửi thông báo thủ công", moTa: "Gửi, thu hồi thông báo và xem ai đã bấm Đã hiểu." },
  "company.legal.write": { ten: "sửa thông tin công ty chủ", moTa: "Sửa tên, mã số thuế, địa chỉ, liên hệ, tài khoản nhận tiền của công ty chủ hoặc đổi công ty chủ." },
  "party.document.view": { ten: "xem giấy tờ của mình", moTa: "Xem giấy tờ của chính mình ở trang Tôi (số bị che)." },
  "party.document.write": { ten: "ghi giấy tờ của người", moTa: "Thêm, gia hạn, sửa sai giấy tờ của người và xem danh sách giấy tờ (số bị che)." },
  "party.document.reveal": { ten: "xem đủ số giấy tờ", moTa: "Bấm Xem đủ số; mỗi lần xem được ghi lại." },
  "party.attachment.view": { ten: "mở ảnh giấy tờ", moTa: "Tải ảnh giấy tờ lên và mở ảnh giấy tờ của người khác; mỗi lần mở được ghi lại." },
  "party.self.view": { ten: "xem hồ sơ của mình", moTa: "Xem thông tin hồ sơ của chính mình, chính sách riêng tư và các phiếu tự khai đã gửi." },
  "party.self.submit": { ten: "tự khai hồ sơ", moTa: "Đồng ý chính sách riêng tư, gửi và rút phiếu tự khai ngày sinh, địa chỉ, giấy tờ của chính mình." },
  "party.privacy.policy": { ten: "đăng chính sách riêng tư", moTa: "Đăng phiên bản mới của chính sách riêng tư; mọi người phải đồng ý lại trước khi tự khai." },
  "party.erasure.request": { ten: "gửi yêu cầu xoá dữ liệu của mình", moTa: "Gửi hoặc rút yêu cầu xoá dữ liệu cá nhân của chính mình; việc xoá do Quản trị xử lý." },
  "me.favorites.write": { ten: "đổi nút thanh dưới của mình", moTa: "Chọn tối đa bốn trang mình mở được đặt lên thanh dưới điện thoại (nút Tôi luôn có), hoặc về mặc định." },
  "party.erasure.process": { ten: "xử lý yêu cầu xoá dữ liệu", moTa: "Xem hàng chờ yêu cầu xoá dữ liệu của người khác, xem trước những gì sẽ xoá, thực hiện hoặc từ chối kèm lý do; không xử lý được yêu cầu của chính mình." },
  "party.verify": { ten: "xác minh hồ sơ tự khai", moTa: "Xem hàng chờ phiếu tự khai của nhân viên và đối tác, chấp nhận đúng như khai hoặc từ chối kèm lý do; số giấy tờ luôn che." },
  "party.verify.attachment": { ten: "xem đủ số giấy tờ khi xác minh", moTa: "Xem số đầy đủ của giấy tờ trong phiếu đang chờ xác minh; mỗi lần xem đều để lại dấu vết." },
  "registration.queue.view": { ten: "xem hàng chờ phiếu đăng ký", moTa: "Xem danh sách phiếu đăng ký đối tác đang chờ xử lý; người xác minh thấy phiếu chờ xác minh, người duyệt thấy phiếu chờ duyệt mở tài khoản." },
  "registration.verify": { ten: "xác minh phiếu đăng ký đối tác", moTa: "Xem nội dung phiếu đăng ký đối tác, kết luận từng mục, đối chiếu Danh bạ, rồi xác minh đạt, yêu cầu bổ sung hoặc từ chối; số giấy tờ luôn che." },
  "registration.verify.attachment": { ten: "xem đủ số và ảnh khi xác minh phiếu đăng ký", moTa: "Xem số giấy tờ đầy đủ và mở ảnh của phiếu đăng ký đang chờ xác minh; mỗi lần xem đều để lại dấu vết." },
  "registration.approve": { ten: "duyệt mở tài khoản đối tác", moTa: "Duyệt mở tài khoản từ phiếu đăng ký đã được người khác xác minh, từ chối, trả về xác minh hoặc gửi lại lời mời kích hoạt tài khoản; không xem ảnh hay số giấy tờ." },
  "registration.policy.write": { ten: "đổi chính sách đăng ký đối tác", moTa: "Đổi công tắc nhận đăng ký mới và các con số của việc đăng ký đối tác." },
  "registration.auto_open": { ten: "mở tài khoản ngay khi gửi phiếu (Nền tảng tự làm)", moTa: "Khi công tắc «Mở tài khoản ngay» bật, Nền tảng tự mở tài khoản cho phiếu cá nhân gửi lần đầu, không trùng số hay email nào đã có, với mã PIN người đăng ký đặt trên phiếu; tài khoản chưa trả sau được tới khi Tour Đảo hậu kiểm «Đạt». Không có nút cho người bấm." },
  "registration.agent.purge": { ten: "dọn phiếu đăng ký (Nền tảng tự làm)", moTa: "Nền tảng tự cho hết hạn phiếu đăng ký bỏ dở, xoá thông tin cá nhân của phiếu đã kết thúc quá hạn giữ, xoá ảnh giấy tờ chờ xoá và mã email cũ, rồi ghi một dòng Dọn phiếu đăng ký vào nhật ký. Không có nút cho người bấm." },
  "verification.requirement.write": { ten: "đặt mục bắt buộc của dấu xác minh", moTa: "Đổi danh sách các mục (họ tên, ngày sinh, căn cước) hồ sơ phải có kết luận đạt để được «Đã xác minh»." },
  "vehicle.manage": { ten: "quản lý xe và giấy tờ xe", moTa: "Thêm, sửa xe, giấy tờ xe, xem danh sách sắp hết hạn." },
  "transport.rate.view": { ten: "xem bảng giá thuê xe", moTa: "Xem giá thuê xe theo chuyến của từng nhà xe." },
  "transport.rate.manage": { ten: "nhập bảng giá thuê xe", moTa: "Thêm, kết thúc giá thuê xe; sửa danh mục tuyến và cỡ xe." },
  "transport.cost.view": { ten: "xem chi phí xe thuê", moTa: "Xem chi phí từng chuyến xe thuê và bảng kê chi phí theo nhà xe." },
  "transport.cost.adjust": { ten: "sửa chi phí xe thuê", moTa: "Nhập giá thoả thuận, lấy lại giá bảng, điều chỉnh hoặc huỷ dòng chi phí chuyến xe thuê." },
  "trip.view": { ten: "xem chuyến xe", moTa: "Xem bảng Điều phối xe và chi tiết chuyến (tài xế: chỉ chuyến mình lái)." },
  "trip.dispatch": { ten: "tạo, xếp, sửa, huỷ chuyến", moTa: "Tạo chuyến, xếp khách lên chuyến, rút, dời, huỷ chuyến." },
  "trip.override": { ten: "phá lệ khi điều xe", moTa: "Bỏ qua khoảng nghỉ giữa hai chuyến hoặc cam kết xe riêng, số chỗ khi chuyến chưa tới hạn chốt, hoặc cho chạy dù thiếu giấy tờ xe khác Kiểm định, Bảo hiểm, kèm lý do." },
  "trip.override.giay_to_cung": { ten: "cho chạy dù thiếu Kiểm định, Bảo hiểm", moTa: "Cho xe thiếu Kiểm định hoặc Bảo hiểm trách nhiệm dân sự vẫn được chạy; được bỏ trống lý do." },
  "trip.urgent_adjust": { ten: "điều chỉnh khẩn cấp", moTa: "Xếp, rút, dời khách, đổi xe, đổi tài xế, huỷ chuyến khi đã qua hạn chốt; bỏ qua khoảng nghỉ, cam kết khi chuyến đã qua hạn chốt, kèm lý do." },
  "trip.progress": { ten: "bấm tiến độ chuyến", moTa: "Cho xe chạy, đã đón, đã trả, kết thúc chuyến (văn phòng bấm thay được)." },
  "trip.call_ack": { ten: "ghi đã gọi báo khách", moTa: "Đánh dấu đã gọi báo khách giờ hẹn mới của lượt đưa đón." },
  "trip.passenger.add": { ten: "tài xế bổ sung tên khách", moTa: "Tài xế nhập họ tên, năm sinh cho khách chưa có tên trên chuyến mình đang lái, trong ngày chạy." },
  "trip.transfer": { ten: "tài xế nhờ xe khác đón khách", moTa: "Tài xế nhờ xe khác đón khách của chuyến mình đang lái, hoặc nhận / không nhận lời nhờ gửi tới chuyến mình đang lái." },
  "trip.refuse": { ten: "từ chối chuyến", moTa: "Tài xế nhà xe trả lại chuyến mình đang được xếp, trước hạn từ chối, kèm lý do; trước hạn đó chưa thấy tên khách, mã đơn." },
  "unavailability.self": { ten: "báo bận của tôi", moTa: "Tài xế nhà xe ghi, xem, rút khung giờ mình bận để văn phòng không xếp chuyến vào giờ đó; văn phòng chỉ thấy là bận, không thấy lý do." },
  "assistant.ask": { ten: "hỏi trợ lý Hỗ trợ", moTa: "Hỏi cách dùng Nền tảng qua nút Trợ lý." },
  "auth.session.viewAll": { ten: "xem máy đang đăng nhập của mọi người", moTa: "Xem ai đang đăng nhập trên máy nào, lúc nào, bằng cách nào." },
  "auth.session.revoke": { ten: "đăng xuất máy của người khác", moTa: "Đăng xuất ngay một máy đang đăng nhập của tài khoản khác." },
  "auth.session.policy": { ten: "đặt chính sách đăng nhập", moTa: "Chọn quyền nào chỉ đăng nhập một máy, quyền nào được nhiều máy." },
  "data.trash": { ten: "xoá (chuyển sang Dữ liệu đã xoá)", moTa: "Xoá một đơn mình được sửa, chưa có tiền, không còn khách trên chuyến chưa chạy xong và không còn vé đã cấp; lý do không bắt buộc. Đơn biến khỏi mọi màn hình, chỉ Quản trị hệ thống thấy ở trang «Dữ liệu đã xoá». Cần Quản trị hệ thống cấp Quyền xoá." },
  "data.trash.bulk": { ten: "xoá nhiều đơn, nhiều dịch vụ một lượt", moTa: "Chọn nhiều đơn ở trang Đơn hàng, hoặc nhiều dịch vụ ở màn Dịch vụ & giá, rồi xoá một lượt; mỗi bản ghi vẫn qua đủ điều kiện như xoá lẻ; đơn còn vé hoặc khách mà chưa có tiền thì máy huỷ trước. Chỉ Quản trị hệ thống." },
  "order.purge": { ten: "xoá hẳn đơn đã xoá", moTa: "Xoá hẳn một hoặc nhiều đơn đang ở «Dữ liệu đã xoá», kể cả đơn có tiền: mọi dòng của đơn và tiền của đơn mất, chỉ còn nhật ký; không khôi phục được. Phải ghi lý do và nhập lại mã PIN. Chỉ Quản trị hệ thống và Quản trị." },
  "data.purge": { ten: "xoá hẳn dữ liệu đã xoá", moTa: "Xoá hẳn dịch vụ, hồ sơ, mức hoa hồng, xe, địa điểm và các loại khác đang ở «Dữ liệu đã xoá» khi không còn dữ liệu nào đang dùng; chỉ còn nhật ký, không khôi phục được. Phải ghi lý do và nhập lại mã PIN. Chỉ Quản trị hệ thống và Quản trị." },
  "data.restore": { ten: "xem dữ liệu đã xoá và khôi phục", moTa: "Xem các bản ghi đã xoá, ai xoá, lúc nào, lý do; khôi phục bản ghi về như cũ, kèm lý do." },
};

/**
 * Ô HẸP (kiểm độc lập 1/10, I-1, I-2): ô mà bảng quyền ghi RỘNG hơn điều máy chủ thực sự cho hôm nay. Kho chỉ tính các vai trong `chiVai` (giữ phạm vi của
 * bảng); vai khác coi như "không làm được". `lyDo` chỉ để người đọc mã (không gửi đi). Bộ sinh ném lỗi nếu ô không còn, hoặc `chiVai` có vai mà bảng ghi
 * "none" (ô hẹp chỉ được THU HẸP, không được mở rộng). Khi route rộng được làm: xoá dòng ở đây trong cùng commit.
 */
export const O_HEP: Readonly<Partial<Record<OperationCode, { readonly chiVai: readonly PermissionCode[]; readonly lyDo: string }>>> = {
  "credit.due.set_on_tickets": {
    chiVai: [],
    lyDo: "ADR-0278 Đ3: chỉ tác nhân TINH_HAN_KHI_DU_VE (Cron) dùng; Quản trị hệ thống có ô chỉ vì ADR-0014 điều 2, không có nút hay route nào cho người.",
  },
  "credit.due.remind": {
    chiVai: [],
    lyDo: "ADR-0186 Đ2: chỉ tác nhân NHAC_HAN_TRA_SAU (Cron) dùng; Quản trị hệ thống có ô chỉ vì ADR-0014 điều 2, không có nút hay route nào cho người.",
  },
  "audit.money.daily": {
    chiVai: [],
    lyDo: "Đợt 2 sau kiểm toán (đặc tả 2026-11-16): chỉ tác nhân SOAT_TIEN_HANG_NGAY (Cron) dùng; Quản trị hệ thống có ô chỉ vì ADR-0014 điều 2, không có nút hay route nào cho người.",
  },
  "registration.auto_open": {
    chiVai: [],
    lyDo: "ADR-0257 Đ1.1, Đ3: chỉ tác nhân mở tài khoản ngay dùng, trong lời gọi gửi phiếu; Quản trị hệ thống có ô chỉ vì ADR-0014 điều 2, không có nút hay route nào cho người.",
  },
  "ve.kho.purge": {
    chiVai: [],
    lyDo: "ADR-0186 Đ2: chỉ tác nhân DON_ANH_VE (Cron) dùng; Quản trị hệ thống có ô chỉ vì ADR-0014 điều 2, không có nút hay route nào cho người.",
  },
  "order.service.manual": {
    chiVai: ["SALES", "ADMIN", "SUPER_ADMIN"],
    lyDo: "permissions.ts: ô 'any' của Kế toán CHƯA có tác dụng — Kế toán không lập / sửa đơn (order.create, order.modify = none); chờ việc C2.",
  },
};

/** Một bước của luồng chính (ADR-0070 điều 1: đơn → xác nhận → phụ trách → xếp xe → tiền → hoàn tất). */
export interface BuocLuong {
  readonly ten: string;
  /** Bước này là gì, lời thường. */
  readonly moTa: string;
  /** Vì sao bước này phải đứng trước bước sau / vì sao hay bị chặn. */
  readonly viSao: string;
  /** Ô quyền quyết định ai làm được bước này — bộ sinh tính "Ai làm được" từ `MATRIX`. Ô chưa có máy chủ hỏi ⇒ bộ sinh ném lỗi. */
  readonly thaoTac: readonly OperationCode[];
  /** Trang làm bước này (đường dẫn trong `PAGES`) — bộ sinh gắn tiêu đề trang, nhóm menu. Trang không còn ⇒ ném lỗi. */
  readonly trang?: string;
  /** Mục trên trang (tiêu đề mục trong bố cục, hoặc "Thanh nút cuối trang") — bộ sinh gắn các nút THẬT của mục đó. Mục không còn ⇒ ném lỗi. */
  readonly muc?: string;
}

export const LUONG_CHINH: readonly BuocLuong[] = [
  {
    ten: "Lập đơn và lưu nháp",
    moTa: "Người lập chọn ngày, dịch vụ, khách rồi bấm nút lưu ở cuối biểu mẫu. Đơn vừa lưu là đơn nháp, trạng thái Chưa xác nhận: lưu nháp được cả khi chưa đủ thông tin, sửa thoải mái.",
    viSao: "Đơn nháp chưa báo ai và chưa khoá gì, để người lập sửa cho đúng trước khi chốt.",
    thaoTac: ["order.create"],
    trang: "/order-form",
    muc: "Thanh nút cuối trang",
  },
  {
    ten: "Xác nhận đơn",
    moTa: "Trên trang đơn bấm Xác nhận đơn. Sau khi xác nhận, dịch vụ và tiền bị khoá với người lập đơn: còn sửa được thông tin chuyến, và số khách qua nút Sửa số khách dịch vụ (Nền tảng tự tính lại tiền; Kế toán, Quản trị cũng sửa được); riêng hướng dẫn viên đang phụ trách vẫn sửa được số khách tới hết ngày đi.",
    viSao: "Xác nhận là lúc chốt với khách: từ đây Nền tảng mới báo cho người liên quan, và chỉ đơn đã xác nhận mới xếp lên chuyến xe. Không xác nhận được thường vì: tài khoản không phải người lập hay người phụ trách đơn (hoặc vai trò không có quyền sửa đơn); giờ đón đã qua hạn chốt mà chưa ai bấm Đặt gấp; đơn đã huỷ.",
    thaoTac: ["order.modify", "order.leg.short_notice"],
    trang: "/order",
  },
  {
    ten: "Người phụ trách",
    moTa: "Mỗi đơn có một người phụ trách lo đơn tới ngày đi. Người lập chọn ngay khi lập, hoặc đơn nằm ở hàng chờ để hướng dẫn viên, nhân viên bấm nhận.",
    viSao: "Có người phụ trách thì đơn có người lo; hướng dẫn viên chỉ thấy đơn khi đang là người phụ trách.",
    thaoTac: ["dispatch.assign", "dispatch.claim", "dispatch.refuse"],
  },
  {
    ten: "Xếp xe",
    moTa: "Ở bảng Điều phối xe, khách của nhiều đơn đã xác nhận được xếp lên một chuyến; tài xế bấm tiến độ.",
    viSao: "Chỉ đơn đã xác nhận mới xếp lên chuyến, vì trước đó giờ đón, số khách còn đổi. Chuyến chỉ được cho chạy khi đủ điều kiện (giấy tờ xe còn hạn, bằng lái đúng hạng, đủ tên khách, đủ chỗ).",
    thaoTac: ["trip.dispatch", "trip.progress"],
    trang: "/dieu-phoi",
  },
  {
    ten: "Thu tiền",
    moTa: "Tiền của đơn do Nền tảng tự tính. Mỗi lần khách trả tiền thì ghi một khoản thu ở mục Thanh toán của trang đơn; Kế toán ghi sổ công nợ.",
    viSao: "Không ai gõ tay được tổng tiền, để số trên biên nhận luôn khớp giá danh mục và số khách.",
    thaoTac: ["payment.receive", "ledger.write"],
  },
  {
    ten: "Đối tác đã trả đủ và Hoàn thành",
    moTa: "Phục vụ xong và thu đủ thì bấm Xác nhận đối tác đã trả đủ; Kế toán đối chiếu tiền rồi bấm Hoàn thành.",
    viSao: "Bước Đối tác đã trả đủ đứng trước Hoàn thành để người đi tour báo xong trước, Kế toán chốt sau khi đối chiếu.",
    thaoTac: ["order.handover", "order.complete"],
  },
];
