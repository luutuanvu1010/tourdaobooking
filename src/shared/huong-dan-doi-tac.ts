// Hướng dẫn: Đối tác (bản 1.40). Luật viết ở src/shared/huong-dan.ts; nguồn đối chiếu docs/superpowers/plans/2026-09-30-huong-dan-theo-vai-nguon/doi-tac.md.
import type { NhomHuongDan } from "./huong-dan.ts";
import { mucBatHaiLop, mucNhanMaEmail } from "./huong-dan-hai-lop.ts";

export const HD_DOI_TAC: NhomHuongDan = {
  id: "doi-tac",
  tieuDe: "Đối tác",
  quyen: ["PARTNER"],
  gioiThieu:
    "Bạn là đối tác của công ty: đại lý, khách sạn hay nơi gửi khách đi tour. Bạn lập đơn cho khách của mình bằng dịch vụ trong danh mục, theo đúng giá bán lẻ, và chỉ thấy đơn do chính mình lập.",
  batDauNhanh: `1. Mở Nền tảng, gõ **Số điện thoại** và **Mã PIN 6 số** công ty đã cấp, bấm [[Đăng nhập]].
2. Vào [[Tôi]], bấm [[Đổi mã PIN]] để đổi sang mã PIN của riêng bạn.
3. Bấm [[Tạo đơn]], chọn **Ngày khởi hành**, rồi chạm dịch vụ trong danh sách dưới ô [[Tìm theo tên hoặc mã dịch vụ]].
   Muốn lọc nhanh, chạm một nhóm ở hàng nhóm ngay dưới ô tìm ([[Tất cả]] để xem lại toàn bộ).
4. Nhập số khách. Form có ô tên và số điện thoại của khách thì nhập luôn.
5. Bấm [[Gửi đơn]]. Nền tảng lưu đơn rồi gửi đi. Đơn có đón thì văn phòng chốt giờ đón rồi mới xác nhận.
6. Đơn đã xác nhận thì bấm [[Xem ảnh gửi khách]] để gửi ảnh cho khách.`,
  muc: [
    {
      tieuDe: "Menu của bạn",
      noiDung: `### Trên máy tính

Thanh menu dọc bên trái có:
- Đầu menu: [[Đơn hàng]]. [[Tạo đơn]] ở thanh trên.
- Chân menu: [[Của tôi]], [[Hỗ trợ]], [[Nhật ký thay đổi]].

### Trên điện thoại

Thanh tab dưới đáy: [[Đơn hàng]], [[Tạo đơn]], [[Hỗ trợ]], [[Tôi]].

### Mở danh sách đơn của bạn

Bấm [[Đơn hàng]] trên menu (máy tính) hoặc thanh tab (điện thoại). Trang này chỉ có các đơn bạn đã lập. Mở Nền tảng cũng tự vào trang này.`,
    },
    {
      tieuDe: "Đăng nhập và đổi mã PIN",
      noiDung: `1. Mở Nền tảng **Island Booking System**. Trên iPhone, biểu tượng có thể vẫn mang tên cũ "Tour Đảo Booking".
2. Gõ **Số điện thoại** và **Mã PIN 6 số** công ty đã cấp.
3. Bấm [[Đăng nhập]].

Nên đổi mã PIN ngay lần đầu:
1. Vào [[Tôi]], ở phần [[Đổi mã PIN]] bấm [[Đổi PIN]].
2. Gõ **PIN hiện tại**, **PIN mới (6 số)**, **Nhập lại PIN mới**.
3. Bấm [[Đổi PIN]] ở cuối bảng.

Muốn đăng nhập nhanh bằng Face ID: vào [[Tôi]], phần **Đăng nhập bằng Face ID**, gõ lại PIN ở ô [[Nhập lại PIN để xác nhận]] rồi bấm [[Bật]]. Chỉ bật trên điện thoại riêng của bạn.

> Lưu ý: Đừng dùng mã PIN dễ đoán, ví dụ sáu số giống nhau.`,
    },
    {
      tieuDe: "Lập đơn cho khách",
      noiDung: `1. Bấm [[Tạo đơn]].
2. Đầu trang: chọn **Ngày khởi hành** (dùng cho mọi dịch vụ trong đơn).
   - Không thấy khối **Khách hàng** hay **Hành khách** là Công ty đã tắt khối đó: bạn bỏ qua.
   - Khi công tắc tắt, ở phần **Khách hàng** gõ **Tên khách đi tour**, **Số điện thoại**. Muốn ghi Email hoặc **Ghi chú / yêu cầu đặc biệt** thì bấm [[Email, ghi chú]].
   - Khách liên hệ qua bạn: bấm [[Điền thông tin của tôi]] để tự điền tên và số của bạn.
   - Dòng **Bên đặt** (nếu có) ghi tên của bạn: Nền tảng tự điền, bạn không cần chọn.
3. Phần **Dịch vụ**: gõ tên hoặc mã vào ô [[Tìm theo tên hoặc mã dịch vụ]] (hoặc chạm một nhóm), rồi chạm dịch vụ cần chọn.
   - Dịch vụ có nhãn "chưa có giá" hoặc "chưa hỗ trợ" thì không chọn được.
   - Dịch vụ vừa chạm hiện "✓ đã thêm" và thẻ dịch vụ hiện bên dưới. Mỗi lúc chỉ một thẻ mở; chạm dòng gập của thẻ để mở lại.
4. Trong thẻ dịch vụ, nhập **Số khách**: **Người lớn**, **Trẻ em**… tuỳ dịch vụ. Dòng tiền tự hiện, ví dụ "2 người lớn × giá = thành tiền". Cả đơn cần ít nhất một người lớn đi cùng; trẻ em và em bé không đi một mình.
5. Phần **Đưa đón** trên thẻ: chọn **Đón** hoặc **Không đón** (bắt buộc trước khi gửi đơn). Chọn **Đón** thì điền **Nơi đón** (văn phòng bật «Đối tác không nhập nơi đón» thì không phải điền, kể cả chiều về). Giờ đón bạn không nhập: giờ, nơi khách muốn đón gõ vào dòng **Ghi chú** ngay dưới. Đơn có đón thường chờ văn phòng chốt giờ và xác nhận.
6. Hai ô tiền ở cuối: «Giảm giá cho khách» (nếu có) và **Khách đặt cọc cho đối tác** (nếu văn phòng bật); luật của hai ô ở nút [[Giải thích giảm giá, đặt cọc]]. Được trả sau thì chọn **Hình thức thanh toán** ngay trên nút [[Gửi đơn]]. Khách đưa tiền trước cho bạn thì ghi số tiền vào ô đó, kể cả đơn trả sau. Đơn theo cách cũ: khi xác nhận, số này thành khoản thu, đừng ghi thêm lần nữa. Đơn theo cách mới: xem mục **Đơn theo cách ghi sổ mới**.
7. Xem tổng tiền ở thanh dưới cùng (chạm để xem chi tiết); trên máy tính là khối **Tóm tắt** bên phải.
8. Bấm [[Gửi đơn]]. Thiếu gì thì khung đỏ hiện ngay trên nút. Đơn được lưu rồi gửi đi. Nếu chưa gửi được (ví dụ giá danh mục vừa đổi), đơn vẫn được lưu nháp, Nền tảng mở trang đơn nháp kèm lý do để bạn sửa rồi bấm [[Gửi đơn]] lại.

### Giá của đối tác

- Đơn giá là giá bán lẻ của danh mục. Thẻ dịch vụ của bạn không có nút **Sửa giá đơn này** như của văn phòng.
- Ô có chữ mờ «Giảm giá cho khách»: đơn bạn được hưởng hoa hồng thì giảm được tới mức hoa hồng của đơn; còn lại ô khoá.
- Bạn không thêm được dịch vụ nhập tay (dịch vụ ngoài danh mục).
- Muốn giảm giá, dùng giá khác hay thêm dịch vụ ngoài danh mục thì **nhờ văn phòng**.

### Người phụ trách

Đơn bạn gửi tự chờ Bán hàng nhận; có người nhận thì trang đơn hiện tên ở khối **Người phụ trách**. Bạn không chọn Hướng dẫn viên.`,
    },
    {
      tieuDe: "Sửa đơn nháp",
      noiDung: `1. Mở danh sách [[Đơn hàng]], bấm vào đơn nháp (đơn chưa gửi).
2. Bấm [[Sửa]]. Màn **Sửa đơn** mở ra.
3. Sửa những gì cần, rồi bấm [[Lưu thay đổi]].

Đơn đã gửi và đang chờ thì bấm [[Rút đơn về để sửa]] trước.

Nháp lập từ trước đã có giờ đón: lưu lại thì giờ của lượt đầu bị bỏ, và đơn chờ văn phòng chốt giờ.`,
    },
    {
      tieuDe: "Xác nhận đơn",
      noiDung: `1. Mở đơn nháp, kiểm lại ngày, số khách, nơi đón.
2. Bấm [[Gửi đơn]]. Nền tảng báo một trong hai câu: **Đơn của bạn đã được gửi và chờ xác nhận** (nhân viên kiểm vé, bạn [[Rút đơn về để sửa]] được), hoặc **Đơn của bạn đã được chuyển đến chuyên viên phụ trách & chờ hướng dẫn viên** (đơn đã xác nhận, có ảnh biên nhận). Đơn có **Đón** thường nhận câu thứ nhất: văn phòng chọn giờ đón rồi báo giờ cho khách.

Sau khi xác nhận, dịch vụ, số khách và tiền **bị khoá**.

Nền tảng **không cho gửi đơn** khi:
- Có dịch vụ chưa chọn Đón hay Không đón. Nền tảng báo dịch vụ thứ mấy còn thiếu. Bấm [[Sửa]] để chọn.
- Thiếu thông tin chuyến. Nền tảng báo "Chưa đủ thông tin chuyến để xác nhận đơn." và chỉ rõ dịch vụ còn thiếu. Bấm [[Sửa]] để bổ sung.
- Đơn có giá khác giá bán lẻ hoặc có giảm giá. Nền tảng báo "Tài khoản đối tác dùng đúng giá bán lẻ theo danh mục; muốn giá khác, nhờ văn phòng."

Giờ đón quá sát không chặn bạn gửi đơn: văn phòng chốt giờ và đặt gấp nếu cần.`,
    },
    {
      tieuDe: "Gửi biên nhận cho khách",
      noiDung: `1. Mở đơn.
2. Bấm [[Xem ảnh gửi khách]].
3. Hộp **Ảnh gửi khách** hiện ảnh theo mẫu đối tác: giá công bố, dòng **Phải thu** (số khách còn phải trả), không có dòng người phụ trách.
4. Bấm [[Chia sẻ]] để gửi qua Zalo, hoặc [[Tải ảnh về máy]] để lưu lại.`,
    },
    {
      tieuDe: "Huỷ đơn",
      noiDung: `1. Mở đơn của bạn.
2. Bấm **⋯** → [[Huỷ đơn]]. Nền tảng hỏi: "Huỷ đơn này? Việc huỷ không hoàn tác được."
3. Chọn lý do rồi bấm [[Huỷ đơn]]: đơn chuyển sang **Đã huỷ**.

> Lưu ý: Đơn đã huỷ không mở lại được. Khách muốn đi lại thì phải lập đơn mới.

Đơn đã mở vé thì bạn không tự huỷ được: trang đơn không có nút [[Huỷ đơn]] và hiện câu "Đơn đã mở vé nên bạn không tự huỷ được. Liên hệ văn phòng." Vé đã mở thì khách có thể đã cầm ảnh trong tay, nên việc huỷ do văn phòng quyết.`,
    },
    {
      tieuDe: "Xem và gửi vé cho khách",
      noiDung: `1. Mở đơn đã xác nhận do bạn lập, kéo xuống khối **Vé điện tử**.
2. Vé chỉ mở khi bạn đã trả đủ cho Tour Đảo theo Phiếu công nợ của đơn và Kế toán đã xác nhận. Chưa đủ thì khối báo "Vé mở sau khi Công ty ghi nhận bạn đã nộp tiền.", dù đã ghi "Tôi thu".
3. Khi mở được, bấm [[Cấp vé]] nếu khối báo còn thiếu vé. Vẫn thiếu thì báo văn phòng nhập thêm vé.
4. Bấm nút **Mở … vé để gửi khách**, rồi bấm [[Gửi vé cho khách]], chọn người nhận.

Bạn chỉ thấy vé của đơn do chính bạn lập, không thấy vé của đơn người khác.

> Lưu ý: Đã bấm mở vé thì vé coi như đã đến tay khách, không trả về kho được và bạn không tự huỷ đơn được nữa. Chưa chắc khách lấy thì đừng bấm.`,
    },
    {
      tieuDe: "Xem lại đơn của mình",
      noiDung: `1. Mở danh sách [[Đơn hàng]] (xem cách mở ở mục Menu của bạn).
2. Gõ mã đơn, tên hoặc số điện thoại vào ô tìm kiếm, hoặc bấm nút **Lọc** để lọc theo ngày đi, dịch vụ, trạng thái rồi bấm [[Áp dụng]]; [[Xoá lọc]] để bỏ.
3. Bấm vào một đơn để xem đủ khách, dịch vụ, tiền.

Trang đơn ghi **Bạn còn phải trả Tour Đảo**: số bạn còn nợ ở đơn đó.`,
    },
    {
      tieuDe: "Xem tổng còn phải trả Tour Đảo",
      noiDung: `Mở [[Của tôi]] (máy tính) hoặc [[Tôi]] (điện thoại), xem mục **Công nợ với Tour Đảo**.

- Dòng đầu là tổng bạn còn phải trả. Dưới là từng đơn, đơn quá hạn đứng trước.
- Để trả: bấm vào đơn, quét mã QR trên phiếu để chuyển khoản, rồi bấm [[Đã chuyển tiền]] và gửi ảnh biên lai. Mỗi lần chuyển cho một đơn.
- Số còn phải trả chỉ giảm sau khi Kế toán xác nhận. Trước đó đơn ghi "Đang chờ Kế toán xác nhận".
- **Tour Đảo cần trả lại bạn** là phần Tour Đảo đã nhận dư, không tự trừ vào đơn khác.
- Thành viên của tổ chức chỉ thấy đơn mình lập. Đơn đứng tên tổ chức thì nhờ văn phòng ghi khoản chuyển.`,
    },
    {
      tieuDe: "Đơn theo cách ghi sổ mới",
      noiDung: `Công ty đặt một ngày bắt đầu. Đơn xác nhận từ ngày đó theo cách mới. Đơn xác nhận trước đó vẫn theo cách cũ tới khi xong. Đơn theo cách mới có nhóm **Tiền của khách** ở khối **Thanh toán**.

- Bạn trả Tour Đảo đúng số ở dòng **Bạn còn phải trả Tour Đảo**. Tiền khách đưa cho bạn không làm số này giảm, không mở vé.
- Trả tiền: bấm [[Đã chuyển tiền]] như cũ, không phải khai khách đã trả bạn bao nhiêu. Bạn không ghi khoản thu nữa.
- Khách trả thêm cho bạn: bấm [[Sửa tiền khách đã trả]], sửa ô **Đối tác đã thu của khách**, bấm [[Lưu]]. Số này chỉ để in trên giấy gửi khách. Đơn văn phòng lập hộ thì nhờ văn phòng sửa.
- Đơn **Trả lúc check-in**: ô **Nhờ Tour Đảo thu hộ lúc check-in** là tiền mặt hướng dẫn viên thu của khách. Ghi 0 nếu không nhờ.
- Đơn nháp **Trả lúc check-in** soạn trước ngày bắt đầu: bấm [[Sửa]], xem số nhờ thu hộ, lưu lại rồi mới gửi được.
- Đơn huỷ: tiền khách đã đưa cho bạn thì bạn và khách tự thu xếp.`,
    },
    {
      tieuDe: "Xem hoa hồng của bạn",
      noiDung: `Hoa hồng hiện lúc lập đơn: màn Tạo đơn có khối [[Hoa hồng của bạn (dự kiến)]] ghi tổng **Thành tiền**, **Hoa hồng**, **Phí đưa đón** (nếu có) và **Bạn trả Công ty**. Số chốt khi đơn được xác nhận.

Sau khi lưu, xem số bạn trả Tour Đảo ở khối **Thanh toán** cuối trang đơn:

- Đơn chưa xác nhận: **Tổng giá đại lý** (dự kiến); bạn chịu phí đưa đón thì thêm **Phí đưa đón** và **Bạn trả Công ty**.
- Đơn đã xác nhận: **Bạn còn phải trả Tour Đảo**, dưới là nút [[Quét QR thanh toán]]; hết nợ thì nút tên [[Xem phiếu công nợ]].
- "Đang chờ Công ty cài mức" là Công ty chưa đặt mức hoa hồng; bạn không cần làm gì.
- Bạn chỉ thấy tiền của mình, không thấy tỷ lệ hay giá vốn của Công ty.`,
    },
    {
      tieuDe: "Tình huống hay gặp",
      noiDung: `### Khách muốn đổi giờ đón hoặc điểm đón sau khi đơn đã xác nhận

Hãy **gọi văn phòng** để nhân viên sửa. Sau khi xác nhận, tài khoản đối tác không sửa thông tin chuyến và không đổi khách, nên trang đơn không có hai nút này.

### Tìm không thấy dịch vụ

Nền tảng ghi "Không tìm thấy dịch vụ nào khớp." Thử gõ ngắn hơn, ví dụ một từ trong tên, hoặc chạm [[Tất cả]] nếu đang ở một nhóm. Vẫn không có thì hỏi văn phòng. Tài khoản đối tác chỉ xem danh mục ngay trong danh sách dịch vụ khi lập đơn; không có trang bảng giá riêng.

### Khách đi gấp trong vài giờ tới

Vẫn lập đơn và bấm [[Gửi đơn]] được. Văn phòng chọn giờ và đặt gấp cho lượt đó nếu cần. Gọi văn phòng ngay sau khi gửi để họ làm trước.`,
    },
    {
      tieuDe: "Điều bạn không làm được — hỏi ai",
      noiDung: `- Xem đơn của người khác: không.
- Nhập giá khác giá bán lẻ: không. Nhờ văn phòng.
- Chọn hướng dẫn viên phụ trách: không. Nhờ văn phòng.
- Sửa giờ đón, điểm đón, đổi khách sau khi xác nhận: không. Nhờ văn phòng.
- Sửa số khách, giá sau khi xác nhận: không. Nhờ văn phòng.
- Huỷ đơn đã mở vé: không. Nhờ văn phòng.
- Nhập giờ đón: không. Ghi giờ khách muốn vào dòng **Ghi chú**, văn phòng chốt giờ.
- Bấm "Đặt gấp": không. Nhờ văn phòng (nhân viên bán hàng hoặc Quản trị).
- Xem Danh bạ, Trang chủ của công ty: không.
- Xin nhận lo một đơn, báo tiến độ tour (chưa có ở bản này).
- Nhận tin gửi toàn công ty: không, chỉ nhân viên nội bộ nhận.`,
    },
    {
      tieuDe: "Câu hỏi thường gặp",
      noiDung: `### Sao trang đơn không ghi Hướng dẫn viên?

Tài khoản đối tác chỉ thấy tên **Người phụ trách** (nhân viên Bán hàng) ở trang đơn và danh sách đơn, không thấy Hướng dẫn viên. Muốn biết ai đón khách thì gọi văn phòng.

### Đơn tôi gửi rồi, ai sẽ lo cho khách?

Đơn đã xác nhận chờ nhân viên Tour Đảo bấm nhận. Khi đơn được xác nhận mà chưa có người lo, nhân viên nhận được thông báo. Đơn của bạn được xác nhận hoặc bị huỷ thì bạn nhận thông báo trong hộp thông báo (không kèm tên người xử lý).

### Tôi quên mã PIN

Máy đã bật Face ID: vào [[Tôi]], bấm [[Quên PIN? Đặt PIN mới bằng Face ID]]. Chưa bật: gọi văn phòng để đặt lại.

### Tôi muốn góp ý về Nền tảng

Bấm [[Hỗ trợ]]. Bạn xem lại được các góp ý mình đã gửi.`,
    },
    mucBatHaiLop("doi-tac"), mucNhanMaEmail("doi-tac"),
  ],
};
