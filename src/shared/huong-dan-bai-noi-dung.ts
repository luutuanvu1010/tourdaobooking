// Chữ viết tay của các bài theo việc (đặc tả docs/superpowers/specs/2026-11-03-huong-dan-muc-rieng/DAC-TA.md). Thuần. Luật viết như src/shared/huong-dan.ts:
// chỉ tên nút và cách làm; con số giới hạn NHẬP TỪ MÃ, không gõ tay vào chữ. `neo` = các tệp mã bài dựa vào: đổi tệp mà chưa xem lại bài thì
// src/huong-dan-may-canh.test.ts đỏ; xem lại xong chạy `npm run huong-dan:xem-lai -- <id>`.
import type { OperationCode } from "./permissions.ts";
import type { KhoaTrang } from "./muc-giao-dien.ts";
import { NGAY_HAN_DUONG_DAN_SAU_NGAY_DUNG, NGAY_LUU_ANH_LO_HUY, TOI_DA_BYTE_ANH, TRAN_LO_LON_NHAT, TRAN_LO_MAC_DINH, TRAN_LO_NHO_NHAT } from "./ve-nhap-lo.ts";

export interface BaiViec {
  readonly id: string;
  readonly tieuDe: string;
  /** Tên nhóm việc trong danh sách của vai: trùng nhóm có sẵn thì xếp vào đó, không thì thành nhóm mới. */
  readonly nhomViec: string;
  /** Màn của bài: máy điền «Ở đâu» và nút mở màn từ khoá này. */
  readonly trang: KhoaTrang;
  /** Ô quyền của việc: máy điền «Ai dùng được» và quyết ai thấy bài. */
  readonly o: readonly OperationCode[];
  /** Các dòng giới hạn, ghép từ hằng số của mã. */
  readonly gioiHan: readonly string[];
  readonly neo: readonly string[];
  /** Câu mở bài, nói thẳng điều quan trọng nhất. */
  readonly moDau: string;
  readonly noiDung: string;
  /** Đổi đáng báo ở một bản: hiện dải «Bài này vừa đổi» khi đúng bản đang chạy. */
  readonly doiO?: { readonly ban: string; readonly cau: string };
}

const SO_MB_ANH = TOI_DA_BYTE_ANH / (1024 * 1024);

export const BAI_VIEC: readonly BaiViec[] = [
  {
    id: "kho-ve",
    tieuDe: "Kho vé điện tử",
    nhomViec: "Gửi cho khách",
    trang: "veKho",
    o: ["ve.kho.manage"], // bài này là của màn Kho vé; ADR-0170 mở ve.cap.send cho Đối tác nhưng Đối tác không vào kho, nên không tính ô này (bài riêng của Đối tác ở huong-dan-doi-tac.ts)
    gioiHan: [
      `Mỗi lô mặc định tối đa ${TRAN_LO_MAC_DINH} vé; Quản trị hệ thống đổi được từ ${TRAN_LO_NHO_NHAT} đến ${TRAN_LO_LON_NHAT}`,
      `Mỗi ảnh tối đa ${SO_MB_ANH} MB, ảnh JPG hoặc PNG`,
      `Ảnh của lô đã huỷ lưu ${NGAY_LUU_ANH_LO_HUY} ngày`,
      `Đường dẫn cho khách hết hạn sau ngày dùng cuối ${NGAY_HAN_DUONG_DAN_SAU_NGAY_DUNG} ngày`,
    ],
    neo: ["web/ve-kho.ts", "public/ve-kho.html", "web/ve-don.ts", "src/shared/ve-nhap-lo.ts", "src/modules/ve-dien-tu/index.ts", "src/modules/ve-dien-tu/rules.ts", "src/modules/ve-dien-tu/repository.ts", "src/modules/ve-dien-tu/nhap-lo.ts", "src/modules/ve-dien-tu/cap-ve.ts", "src/modules/ve-dien-tu/noi-orders.ts", "src/modules/ve-dien-tu/duong-dan-khach.ts", "web/ve-kho-huy.ts"],
    moDau: "Máy chống được trùng vé, nhưng không biết vé có đúng loại hay không, nên phần khai lô vẫn phụ thuộc vào người nhập.",
    noiDung: `### Các bước
1. **Tải vé từ nhà cung cấp.** Mỗi lần chỉ tải đúng một sản phẩm, một loại khách, một khoảng ngày dùng. Giữ nguyên ảnh gốc, vì ảnh nén quá nhỏ có thể không đọc được QR.
2. **Nhập vào kho.** Bấm [[Nhập lô vé]] ở đầu trang để mở khối nhập. Chọn dịch vụ và loại khách, gõ tên sản phẩm, chọn ngày dùng, chọn các ảnh vé rồi bấm [[Nhập lô vé]]. Giữ nguyên trang này cho tới khi gửi xong. Ảnh hỏng hoặc trùng bị loại kèm tên tệp, các ảnh còn lại vẫn vào kho.
3. **Máy giữ vé cho đơn.** Máy tự giữ vé theo số khách khi đơn được xác nhận; em bé không có vé. Máy lấy lô đúng loại khách trước, rồi đến lô «Mọi loại khách»; trong mỗi nhóm, vé sắp hết hạn ra trước. Kho thiếu thì đơn báo còn thiếu vé: nhập thêm lô, mở đơn rồi bấm [[Cấp vé]]. Muốn biết sản phẩm nào sắp hết, xem khối **Số vé còn** và bấm **Hết vé**, **Còn 1 đến 5**, **Còn trên 5**. Thanh **Lọc theo dịch vụ** ở đầu trang (chọn một nhóm dịch vụ, hoặc gõ tên, mã, tên in trên vé, không dấu cũng được) thu hẹp cùng lúc Số vé còn, Lô trong kho và Lô đã huỷ gần đây; lọc ra trống thì bấm [[Xoá lọc]].
4. **Giao vé.** Vé chỉ mở khi đơn đã thu đủ; đơn trả sau thì vé mở trước, trừ khi đơn đã quá hạn còn nợ. Riêng đơn của đối tác (đối tác tự lập hay văn phòng lập hộ) thì vé mở khi đối tác đã trả đủ cho Tour Đảo, tức Phiếu công nợ với Tour Đảo của đơn không còn nợ: chỉ tính tiền đã về công ty (đối tác tự ghi «Tôi thu», hoặc khoản còn chờ Kế toán xác nhận, chưa đủ để mở). Một ngoại lệ, chỉ ở đơn của đối tác xác nhận từ ngày Công ty đổi cách ghi sổ: tiền mặt nhân viên Tour Đảo đã ghi thu của khách được tính vào để mở vé ngay, dù Kế toán chưa xác nhận; Kế toán huỷ khoản báo sai thì vé chưa gửi khách bị khoá lại; vé đã gửi khách thì khi quét sẽ hiện cảnh báo vàng. Bấm nút **Mở … vé để gửi khách** (có số vé của đơn; màn hình nhắc vé sẽ không về kho nữa), rồi bấm [[Gửi vé cho khách]] và tự chọn người nhận. Máy không có nút này thì bấm các nút **Tải vé** để lưu ảnh rồi tự gửi. Hoặc bấm [[Tạo đường dẫn cho khách]] để khách tự mở và lưu vé; đường dẫn chỉ hiện một lần, nên chép gửi ngay. Khi đơn tăng số khách, vé thêm chỉ hiện cho khách sau khi đơn thu đủ; vé khách đã mở rồi thì vẫn xem được.

### Điều dễ sai
- Máy chỉ giữ vé cho dịch vụ đang bật ô «Có vé». Dịch vụ sắp có vé thì báo Quản trị bật ô này trước khi nhập lô.
- Đừng trộn loại vé trong một lô: vé trẻ em lẫn vào lô người lớn sẽ tới tay khách người lớn.
- Chỉ chọn «Mọi loại khách» khi vé thật sự dùng chung, như vé Harbour tiêu chuẩn.
- Chưa chắc khách lấy thì đừng bấm nút mở vé hay tạo đường dẫn: mọi vé của đơn bị coi là đã lộ, và vé đã lộ không về lại kho, kể cả khi đơn huỷ.
- Không chụp màn hình vé hay gửi mã vé vào nhóm chat chung, vì mã QR có giá trị như tiền.
- Dời ngày đi của đơn đã có vé thì vé không còn hợp ngày mới bị thu lại: vé chưa mở về kho, vé đã mở bị vô hiệu dù khách còn giữ ảnh. Máy tự giữ vé hợp ngày mới nếu kho còn; kho thiếu thì đơn báo còn thiếu vé. Vé đã quét thì giữ nguyên.
- Vé Tour Đảo đã quét thì dòng «Đã dùng» của dịch vụ trên đơn tăng lên. Đơn có vé đã dùng không huỷ được; phải bỏ lượt quét trước.
- Mỗi vé Tour Đảo có **số sê-ri** dạng VE_ và tám chữ cái, in trên ảnh vé và hiện ở danh sách vé của lô. Số này không bí mật nên gọi tên vé được, nhưng một mình nó không cho khách đi: mã trong QR mới là bí mật.
- Huỷ vé hay huỷ lô mà vé đã gửi khách thì khách còn cầm vé cũ, vé đó quét ra đỏ «Vé đã huỷ». Máy cấp vé thay từ kho nhưng không tự báo ai: bạn phải gửi lại vé thay cho khách.
- Đơn còn giữ vé thì chưa **Xoá** được: huỷ vé hoặc huỷ đơn trước (vé chưa gửi khách về lại kho, vé đã gửi bị vô hiệu). Sau khi đơn bị xoá, đường dẫn đã gửi khách chỉ hiện «Dữ liệu này đã bị xoá», và quét vé đã gửi của đơn đó cũng ra câu này. Khôi phục đơn không trả lại vé: mở đơn rồi bấm [[Cấp vé]] nếu khách vẫn đi.
- Muốn biết vé nào đang chặn: mở đơn, xem «Từng vé của đơn» trong khối Vé điện tử. Mỗi vé ghi đã gửi khách chưa, đã dùng lúc nào, ai quét; Quản trị, Quản trị hệ thống bấm [[Bỏ lượt quét]] ngay tại đó. Quản trị hệ thống bấm «Xoá» ở trang đơn, hay «Xoá nhiều đơn», thì máy tự bỏ lượt quét của vé đã dùng rồi mới huỷ và xoá (đơn chưa có tiền); lượt vẫn lưu, ghi «đã bỏ», khôi phục đơn không làm lượt sống lại.

### Khi gặp sự cố
| Gặp | Làm gì |
| --- | --- |
| Nhập xong máy báo dịch vụ đang tắt ô «Có vé» | Báo Quản trị bật ô này ở màn Dịch vụ & giá. Sau đó đơn chưa tới ngày đi sẽ báo thiếu vé và cấp được vé. |
| Lỗi giữa chừng khi nhập | Bấm [[Huỷ lô]] rồi nhập lại từ đầu. |
| Nhập xong mới thấy khai sai, chưa có vé nào được giữ | Bấm [[Huỷ lô]] rồi nhập lại cho đúng. |
| Khai sai và đã có vé được giữ cho đơn | Bấm [[Huỷ lô]] ở lô đó, đọc con số máy hiện (bao nhiêu vé huỷ, bao nhiêu vé giữ nguyên vì đã dùng, bao nhiêu đơn được cấp vé thay), ghi lý do rồi xác nhận. Có vé đã gửi khách thì gõ đúng số vé đó vào ô xác nhận, vì khách còn cầm vé cũ nhưng vé đó hết dùng được; máy chưa tự báo ai, nên bạn mở từng đơn đó và gửi lại vé thay. Lô hãng ngoài đã cấp chỉ Quản lý bán hàng, Quản trị và Quản trị hệ thống huỷ được; Bán hàng vẫn huỷ được lô nhập dở chưa cấp cho đơn nào. |
| Một vé sai hoặc cần thu hồi | Gõ số sê-ri của vé vào ô «Số sê-ri của vé» rồi bấm [[Tìm vé]], hoặc bấm [[Xem vé]] ở lô chứa vé. Bấm [[Huỷ vé]], ghi lý do. Vé đang giữ cho đơn thì máy cấp vé khác; vé đã gửi khách thì gõ lại bốn chữ cuối số sê-ri để xác nhận, rồi phải gửi lại vé thay. Vé đã dùng không huỷ được; vé hãng ngoài đã mở cũng không. Vé hãng ngoài chỉ Quản lý bán hàng, Quản trị và Quản trị hệ thống huỷ được. |
| Huỷ nhầm một vé hãng ngoài | Vé chưa từng giữ cho đơn thì nhập lại đúng ảnh vé đó vào một lô là được. Ở danh sách vé của lô, dòng vé đã huỷ ghi huỷ lúc nào, ai huỷ, lý do, và «Nhập lại được», «Đã nhập lại» hoặc «Không nhập lại được». Vé từng giữ cho đơn không nhập lại được. |
| Lô hoặc vé nhiều, không thấy hết | Danh sách chia trang, mỗi trang 50 dòng: bấm «Trang sau» và «Trang trước», hoặc tìm vé theo số sê-ri. |
| Ảnh bị loại vì không đọc được QR | Tải lại ảnh gốc từ nhà cung cấp, vì chưa gõ tay được mã vé. |
| Cần tra soát vé của lô đã huỷ | Mở ảnh ở khối **Lô đã huỷ gần đây**. Vé đã mở bị khoá hẳn, không nhập lại được, nên chỉ mở khi thật cần. |
| Vé Tour Đảo cần in số điện thoại riêng của dịch vụ | Báo Quản trị đặt ô «Hotline trên vé» ở màn Dịch vụ & giá; chưa đặt thì vé in hotline công ty. Khi tạo vé vẫn sửa được số cho riêng lô đó. Vé đã tạo giữ số cũ. |
| Gửi đường dẫn cho nhầm người | Bấm [[Khoá đường dẫn]]. Việc này chỉ đóng đường dẫn; người đó đã lưu ảnh thì vé vẫn dùng được. |

### Nền tảng chưa làm được
- Nhập vé từ tệp PDF hoặc gõ tay mã vé.
- Tự đọc ngày dùng và loại vé trên ảnh để so với phần đã khai.
- Tự cấp vé cho đơn đang thiếu khi kho vừa có thêm, và báo khi kho sắp hết.
- Tự báo người phụ trách đơn khi vé đã gửi khách bị huỷ: người huỷ phải tự mở đơn và gửi lại vé thay.
- Tự gửi Zalo, mua vé tự động, đối soát tiền mua vé.

### Nền tảng không thể làm
- Thu hồi vé khách đã lưu về máy.
- Biết tình trạng vé bên nhà cung cấp, vì chưa có kết nối với họ.
- Biết loại vé từ QR, vì QR không chứa sản phẩm, ngày dùng hay loại khách.
- Chặn việc bán cùng một vé ở nơi khác.
- Chống người có quyền cố ý gian lận: chỉ truy lại được một phần qua nhật ký.`,
  },
  {
    id: "quet-ve",
    tieuDe: "Quét vé Tour Đảo",
    nhomViec: "Quét vé",
    trang: "quetVe",
    o: ["ve.quet.xem"],
    gioiHan: ["Người quét tự bỏ lượt quét trong 5 phút; sau đó nhờ Quản trị", "Cùng một mã trong 3 giây chỉ gửi một lần; vé còn trước camera thì 3 giây sau được kiểm lại"],
    neo: ["web/quet-ve.ts", "web/quet-ve-may.ts", "public/quet-ve.html", "src/shared/ket-qua-quet.ts"],
    moDau: "Màn hình hiện ba màu kèm chữ lớn: xanh là vé hợp lệ, vàng là cần bạn xác nhận, đỏ là không dùng được. Chỉ quét được vé Tour Đảo.",
    noiDung: `### Các bước
1. Mở **Quét vé** rồi bấm [[Bật camera]]. Lần đầu máy hỏi quyền camera, hãy cho phép.
2. Hướng camera vào mã trên vé của khách. Máy tự đọc và hiện kết quả cả màn hình.
3. Xanh thì cho khách đi. Vàng thì đọc câu báo; vẫn cho khách đi thì bấm [[Vẫn cho khách đi]]. Đỏ thì không cho đi, đọc câu báo để biết lý do.
4. Bấm [[Quét tiếp]] để quét vé kế tiếp. Vé vừa quét còn nằm trước camera thì máy hiện dòng nhắc: muốn kiểm lại ngay thì bấm [[Quét lại vé này]], không thì 3 giây sau máy tự kiểm lại (vé đã tính rồi sẽ hiện đỏ «Đã dùng»).
5. Camera không mở được thì bấm **Chụp ảnh mã vé** và chụp mã trên vé. Camera trong trang đang bật sẽ tắt khi bấm nút này; chụp xong bấm [[Bật camera]] để quét tiếp bằng camera.
6. Mã trên vé hỏng hoặc in mờ thì gõ **số sê-ri** in trên vé (dạng VE_ và tám chữ cái, chữ thường hay có khoảng trắng đều được) vào ô «Số sê-ri in trên vé», bấm [[Tra số sê-ri]]. Máy tra như khi quét nhưng luôn hiện màu vàng «nhập tay» vì số in trên vé ai nhìn cũng chép được: kiểm đúng vé trước mặt rồi bấm [[Vẫn cho khách đi]]; lượt đó ghi «nhập tay» trong nhật ký. Vé hãng ngoài không tra được ở đây. Vé đỏ «Vé đã huỷ» thì không cho đi, báo văn phòng gửi lại vé thay.
7. Mạng yếu thì máy tự gửi lại hai lần; vẫn không được thì hiện «Không gửi được». Kiểm tra Wi-Fi hoặc 4G rồi bấm **Thử lại**. Chưa thấy kết quả xanh thì chưa cho khách đi.
8. Nếu hiện «Lần quét trước đã được ghi» (mạng làm mất kết quả của lần quét vừa rồi), bấm [[Quét tiếp]] để kiểm lại vé. Báo đỏ «Đã dùng» với giờ vừa rồi và tên của bạn nghĩa là lần trước đã tính vé hợp lệ: cho khách đi.

### Điều dễ sai
- Tài xế công ty chỉ xem vé có hợp lệ không; lượt quét của họ không tính vào số vé đã đi.
- Quét nhầm thì bấm [[Bỏ lượt quét]] ở danh sách năm lượt gần nhất, ghi lý do. Đừng gõ số điện thoại hay mã vé vào lý do.
- Vé đỏ «Đã dùng» hiện giờ và tên người đã quét trước đó; đừng cho khách đi lần hai.`,
  },
  {
    id: "doi-chieu-ve",
    tieuDe: "Đối chiếu vé Tour Đảo",
    nhomViec: "Quét vé",
    trang: "veDoiChieu",
    o: ["ve.doi-chieu.view"],
    gioiHan: [],
    neo: ["web/ve-doi-chieu.ts", "public/ve-doi-chieu.html", "src/modules/ve-dien-tu/index.ts", "src/modules/ve-dien-tu/repository.ts"],
    moDau: "Màn này chỉ để xem: Nền tảng báo số khách theo đơn và số vé đã dùng lệch bao nhiêu, không tự sửa gì.",
    noiDung: `### Các bước
1. Mở **Đối chiếu vé** rồi chọn **Ngày đi**.
2. Xem bảng **Khách theo đơn và vé đã dùng**: mỗi dịch vụ có vé Tour Đảo một dòng, gồm khách theo đơn đã xác nhận, khách đã quét «Đã dùng» và chênh lệch.
3. Xem bảng **Người quét trong ngày** để biết mỗi người quét bao nhiêu lượt, bị từ chối và bỏ bao nhiêu.
4. Quản trị và Quản trị hệ thống còn thấy **Lượt đã dùng có thể bỏ**: bấm [[Bỏ lượt quét]] ở lượt quét nhầm, ghi lý do rồi bấm lần nữa. Ngày nhiều lượt thì gõ tên dịch vụ, số cuối của vé hoặc tên người quét vào ô tìm ở đầu danh sách. Người khác chỉ tự bỏ được lượt của mình trong 5 phút ở màn **Quét vé**. Lượt cũng có thể bị bỏ ở trang đơn («Từng vé của đơn») hoặc do nút «Xoá» đơn, «Xoá nhiều đơn» tự bỏ trước khi huỷ đơn; lý do ghi «Xoá đơn: máy bỏ lượt quét…» hay «Xoá nhiều đơn: máy bỏ lượt quét…», nên số «đã dùng» của ngày đó giảm theo.
5. Cuối trang, **Sổ vé Tour Đảo** cho biết vé đang ở đâu: trong kho, đã cấp chưa mở, đã mở chưa dùng, đã dùng hay đã huỷ.

### Điều dễ sai
- Chênh lệch dương không có nghĩa là khách vắng: có thể khách chưa quét hoặc quét chưa kịp. Hỏi người phụ trách trước khi kết luận.
- Đơn đã huỷ không có trong bảng; vé đã mở rồi mà đơn bị huỷ, hoặc đơn bị dời sang ngày vé không còn hợp, nằm ở «Đã huỷ» của sổ vé.
- Đơn đã xoá không còn ở bảng **Khách theo đơn và vé đã dùng** và **Lượt đã dùng có thể bỏ**. Lượt quét vé của đơn đó vẫn được đếm ở **Người quét trong ngày** (cột «Chỉ xem», «Từ chối», «Đã bỏ»), vì đó là việc người quét đã làm; bảng này không có mã đơn. Vé của đơn đã xoá vẫn được tính trong **Sổ vé Tour Đảo**: vé đã gửi khách nằm ở «Đã huỷ».
- Sổ vé tính cả kho, không đổi theo ngày chọn.`,
  },
  {
    id: "cai-dat-ve",
    tieuDe: "Đổi số vé tối đa mỗi lô",
    nhomViec: "Cài đặt",
    trang: "veCaiDat",
    o: ["settings.ops"],
    gioiHan: [`Đặt được từ ${TRAN_LO_NHO_NHAT} đến ${TRAN_LO_LON_NHAT} vé, mặc định ${TRAN_LO_MAC_DINH}`],
    neo: ["web/ve-cai-dat.ts", "src/shared/ve-nhap-lo.ts"],
    moDau: "Số mới chỉ áp cho các lô nhập từ lúc đổi; vé đã nhập giữ nguyên.",
    noiDung: `### Các bước
1. Mở **Cài đặt vé điện tử**.
2. Bấm [[Sửa]] ở khối **Số vé tối đa mỗi lô**.
3. Gõ số mới rồi bấm [[Lưu]].

### Điều dễ sai
- Lô càng lớn thì khai sai càng tốn công sửa, vì lô đã có vé được giữ thì không huỷ được. Chỉ nâng số khi thật cần.`,
  },
  {
    id: "dich-vu-can-kiem-ve",
    tieuDe: "Đánh dấu vé cần kiểm vé",
    nhomViec: "Cài đặt",
    trang: "dichVu",
    o: ["catalog.confirm_flag.write"],
    gioiHan: [],
    neo: ["web/catalog-kiem-ve.ts", "src/shared/dich-vu-kiem-ve.ts"],
    moDau: "Vé được bật phải chờ người kiểm vé báo còn vé rồi đơn mới được xác nhận. Vé không bật thì xác nhận như thường. Đơn đã xác nhận không đổi (ADR-0136).",
    noiDung: `### Các bước
1. Mở **Dịch vụ & giá**.
2. Tìm vé ở ô tìm, ví dụ gõ «buffet».
3. Gạt công tắc **Cần kiểm vé** của vé đó. Quản trị, Quản trị hệ thống bấm vào dòng vé trước: công tắc nằm ở phần mở ra bên dưới dòng.
4. Muốn áp cho mọi vé của một nhóm: Quản trị, Quản trị hệ thống bấm dòng nhóm ở khối **Nhóm dịch vụ** rồi gạt công tắc **Cần kiểm vé** ở đầu khối dịch vụ; Quản lý bán hàng mở nhóm rồi gạt công tắc **Cả nhóm cần kiểm vé**.

### Điều dễ sai
- Vé đã gạt riêng không đổi theo nhóm nữa. Ví dụ nhóm đang bật mà một vé gạt tắt thì vé đó không cần kiểm vé.
- Công tắc **Nhân viên tự kiểm vé đơn mình lập** chỉ Quản trị hệ thống đổi được. Đang bật thì người kiểm vé tự quyết được đơn do chính mình lập. Đối tác và Thực tập luôn chờ người khác.`,
  },
  {
    id: "gioi-han-nhap-hoa-hong",
    tieuDe: "Đổi giới hạn nhập hoa hồng",
    nhomViec: "Cài đặt",
    trang: "hoaHongGioiHan",
    o: ["settings.ops"],
    gioiHan: [],
    neo: ["web/hoa-hong-gioi-han.ts", "src/shared/gioi-han-nhap-muc.ts"],
    moDau: "Số mới chỉ áp cho các mức nhập từ lúc đổi; mức đã có và đơn đã xác nhận giữ nguyên (ADR-0161).",
    noiDung: `### Các bước
1. Mở **Giới hạn nhập hoa hồng**.
2. Gõ số mới ở ô **Phần trăm tối đa (%)** và ô **Số tiền phải chia hết cho (đồng)**.
3. Bấm [[Lưu]].

### Điều dễ sai
- Hạ giới hạn không sửa các mức đã nhập. Muốn sửa mức cũ thì bấm Đổi ở trang Hoa hồng đối tác.
- Số **0** luôn được nhận, nên loại khách không hưởng thì gõ 0.
- Nâng giới hạn rồi quên hạ lại thì mức gõ nhầm dễ lọt hơn.`,
  },
  {
    id: "han-muc-tra-sau",
    tieuDe: "Cấp hạn mức trả sau cho đối tác",
    nhomViec: "Cài đặt",
    trang: "capDaiLy",
    o: ["credit.limit.write"],
    gioiHan: [],
    neo: ["web/o-tra-sau.ts", "web/an-han-tra-sau.ts", "web/duyet-tra-sau.ts", "src/shared/han-muc-tra-sau-hien-thi.ts"],
    moDau: "Đối tác được cấp hạn mức trả sau thì đặt được đơn trả sau: vé mở trước, tiền thu sau trong thời hạn trả tính bằng giờ (ADR-0172). Quản trị và Quản trị hệ thống cấp, điều chỉnh, đóng hạn mức; Kế toán chỉ xem.",
    noiDung: `### Các bước
1. Mở **Cấp độ đại lý**, tìm đối tác, bấm chữ ở cột **Trả sau** của dòng đó (đối tác chưa có hạn mức thì ô ghi «Chưa cấp», hoặc «Chưa cấp hạn mức» nếu đối tác đang nợ đơn Trả sau theo dịch vụ).
2. Bảng mở ra đã điền sẵn số gợi ý của cấp (nếu có). Sửa **Hạn mức (đồng)**, **Thời hạn trả (giờ)** và **Ân hạn (giờ)** nếu cần.
3. Bấm [[Cấp hạn mức]]. Đối tác đã có hạn mức thì nút ghi [[Điều chỉnh hạn mức]]: bấm để lưu số mới.

### Điều dễ sai
- Thời hạn trả tính từ lúc đơn được xác nhận. Ví dụ 36 giờ: đơn xác nhận 8 giờ sáng thứ Hai thì hạn trả là 8 giờ tối thứ Ba.
- Trong ân hạn, Nền tảng chỉ báo «Quá hạn, đang trong ân hạn», chưa chặn gì. Hết ân hạn mà còn nợ thì đối tác không đặt thêm đơn trả sau được, vé chưa mở cũng không mở được.
- Đổi số mới chỉ áp cho đơn xác nhận sau đó; đơn đã xác nhận giữ hạn trả cũ.
- Quản trị chỉ đặt được hạn mức tới **Mức tối đa Quản trị được cấp** do Quản trị hệ thống đặt ở khối **Hạn mức trả sau** cuối màn. Chưa có mức này thì Quản trị chưa cấp được cho ai.
- Không ai tự cấp hạn mức trả sau cho hồ sơ của chính mình.
- Tài khoản đối tác do Nền tảng tự mở lúc đăng ký thì chưa dùng được Trả sau, dù đã có hạn mức, cho tới khi được hậu kiểm «Đạt» (danh sách «Chờ hậu kiểm» ở trang Phiếu đăng ký đối tác).
- Đối tác không thấy con số hạn mức, chỉ thấy mình được trả sau và số giờ phải trả. Đối tác đang được trả sau tự chọn «Trả sau» hoặc «Thanh toán ngay»; đơn mới chọn sẵn «Trả sau». Còn đơn quá hạn thì chỉ chọn được «Thanh toán ngay». Sửa số khách làm vượt hạn mức thì chưa lưu: ở đơn văn phòng lập hộ, bấm «Trả phần vượt» hoặc «Trả hết» để ghi tiền đối tác chuyển, Kế toán xác nhận rồi sửa lại.
- Bấm [[Đóng hạn mức]] (rồi xác nhận ở hộp hỏi) thì đối tác không đặt thêm đơn trả sau được, nhưng nợ cũ vẫn phải thu. Muốn giữ thì bấm «Giữ hạn mức». Đối tác còn nợ thì chưa ngừng tài khoản hay gỡ vai trò đối tác được.
- Ngay dưới khối **Hạn mức trả sau** có thẻ **Khách của đối tác trả cho Công ty**: chỉ Quản trị hệ thống bật, tắt. Tắt thì đơn đối tác lập từ lúc đó chỉ do chính đối tác ghi khoản thu và không có nút [[QR khách trả]]; đơn đã lập giữ nguyên.

### Lùi hạn trả một đơn
Khách xin thêm thời gian: mở đơn, ở khối Thanh toán bấm [[Ân hạn]], chọn hạn trả mới (giờ Việt Nam), ghi lý do rồi bấm [[Ân hạn]] trong bảng. Hạn mới phải sau hạn cũ; khoảng ân hạn sau hạn trả giữ nguyên.

### Duyệt trả sau cho một đơn
Đối tác chưa có hạn mức, hoặc đã dùng hết, mà cần mở vé trước khi trả: mở đơn Thanh toán ngay đã xác nhận, ở khối Thanh toán bấm [[Duyệt trả sau]], ghi lý do rồi bấm [[Duyệt trả sau]] trong bảng. Đơn thành đơn trả sau: vé mở ngay, có hạn trả, công nợ tính cho đối tác đặt đơn.
- Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống duyệt được mọi đơn; Bán hàng chỉ đơn mình lập hoặc phụ trách. Tài khoản đối tác không duyệt được; không ai duyệt được đơn mà bên đặt là chính mình hoặc tổ chức của mình.
- Lý do chỉ ghi bằng lời, không ghi số điện thoại hay email.
- Nút chỉ hiện khi Quản trị hệ thống đã bật và đặt **Trần mỗi đơn**, **Trần mỗi đối tác** ở khối **Duyệt trả sau cho từng đơn** cuối màn Cấp độ đại lý. Chưa đặt hoặc đang tắt thì không ai duyệt được.
- Đơn còn thiếu vé, đơn của khách lẻ, đơn «Trả lúc check-in», đối tác còn đơn trả sau quá hạn, hoặc công nợ vượt mức trần thì Nền tảng không cho duyệt và nói rõ lý do.
- Riêng vé gắn «Cần kiểm vé» (ví dụ Vinpearl có ăn) mà đơn đã được bấm «Còn vé, xác nhận đơn» thì duyệt được cả khi kho chưa có vé. Hạn trả lúc đó ghi «Hạn trả: tính khi đủ vé»: khi vé về đủ, hạn tính từ lúc máy giữ đủ vé cho đơn; tới 00:00 ngày đi mà vẫn thiếu vé thì hạn tính từ lúc đó. Công nợ của đơn vẫn tính ngay vào mức trần. Nhà cung cấp hết chỗ thì huỷ đơn như huỷ đơn trả sau.
- Lệnh duyệt không xét hạn mức còn lại của đối tác, nên có thể làm nợ của đối tác vượt hạn mức; khi đó đối tác chưa đặt thêm được đơn trả sau cho tới khi trả bớt.
- Đơn đã duyệt không quay lại Thanh toán ngay. Muốn hết nợ thì thu đủ tiền, hoặc huỷ đơn.`,
  },
  {
    id: "xem-no-tra-sau",
    tieuDe: "Xem đối tác đang nợ Trả sau",
    nhomViec: "Cài đặt",
    trang: "hanMucTraSau",
    o: ["credit.limit.view"],
    gioiHan: [],
    neo: ["web/han-muc-tra-sau.ts", "public/han-muc-tra-sau.html"],
    moDau: "Màn này chỉ để xem. Cấp, điều chỉnh, đóng hạn mức trả sau làm ở màn Cấp độ đại lý.",
    noiDung: `### Các bước
1. Mở **Hạn mức trả sau**: danh sách đối tác đang bật Trả sau hoặc còn nợ, kèm số đơn quá hạn và số đơn đang trong ân hạn. Danh sách dài thì gõ tên đối tác vào ô tìm ở đầu màn.
2. Bấm **Xem đơn nợ** để xem từng đơn còn nợ, hạn trả (giờ Việt Nam) và trạng thái; bấm mã đơn để mở đơn.

### Điều dễ sai
- «Quá hạn, đang trong ân hạn» chỉ là lời báo, chưa chặn gì. «Quá hạn» nghĩa là đã hết ân hạn: đối tác không đặt thêm đơn trả sau được cho tới khi thu đủ.
- Cột «Đang nợ» có thể có hai dòng: «Theo hạn mức» và «Trả sau theo dịch vụ». Chỉ dòng thứ nhất trừ vào hạn mức khả dụng; nợ Trả sau theo dịch vụ không có trần, chỉ có hạn trả.`,
  },
  {
    id: "giao-dien",
    tieuDe: "Đổi giao diện công ty",
    nhomViec: "Cài đặt",
    trang: "giaoDien",
    o: ["settings.ops"],
    gioiHan: [],
    neo: ["web/giao-dien.ts", "public/giao-dien.html"],
    moDau: "Màn này đổi màu và cỡ chữ cho mọi người dùng Nền tảng, nên xem trước kỹ rồi mới áp dụng.",
    noiDung: `### Các bước
1. Mở **Giao diện**. Muốn đổi cả bộ màu và độ bo góc một lần thì chọn một chủ đề ở khối **Chủ đề** đầu trang. Muốn đổi riêng một ô thì đổi ở ô đó. Xem phần xem trước trên cùng màn.
2. Không ưng thì bấm [[Bỏ thay đổi]].
3. Ưng rồi thì bấm [[Áp dụng cho mọi người]], đọc câu hỏi lại rồi bấm [[Áp dụng]].

### Khi gặp sự cố
| Gặp | Làm gì |
| --- | --- |
| Áp dụng xong thấy chữ nhạt, đọc không rõ | Bấm [[Về mặc định toàn bộ]]. |
| Chỉ muốn trả một ô về như cũ | Bấm [[Để Nền tảng tự xếp]] ngay ô đó. Đang chọn chủ đề thì nút ghi [[Về theo chủ đề]]: ô đó lấy lại màu của chủ đề. |`,
  },
  {
    id: "phi-don",
    tieuDe: "Bật phí đưa đón trên đơn",
    nhomViec: "Cài đặt",
    trang: "phiDon",
    o: ["admin.manage"],
    gioiHan: [],
    neo: ["web/phi-don.ts", "public/phi-don.html", "src/shared/phi-don-hien-thi.ts"],
    moDau: "Từ ADR-0218 phí đưa đón do Nền tảng tự tính từ giá gốc trên Sheet dịch vụ, trừ mức giảm theo cấp độ đại lý. Màn Phí đưa đón giữ ngày bắt đầu áp, danh sách dịch vụ chưa có giá gốc và chương trình miễn phí; từ ngày bắt đầu áp, mỗi lượt đón trên đơn có một dòng phí.",
    noiDung: `### Các bước
1. Mở **Phí đưa đón**, bấm [[Đặt ngày bắt đầu áp]] và chọn ngày. Không cần nhập bảng mức. Trước ngày đó đơn không có dòng phí.
2. Xem phần nhắc «dịch vụ chưa có giá gốc phí đưa đón»: dịch vụ nào còn trống ô giá gốc trên Sheet thì đơn có lượt đón của dịch vụ đó không xác nhận được. Nhập giá gốc trên Sheet (ghi 0 nếu miễn phí), hoặc văn phòng bấm Đổi phí trên đơn để đặt số riêng kèm lý do.
3. Muốn miễn phí đưa đón theo đợt: mở khối **Chương trình miễn phí đưa đón**, chọn khoảng ngày đi, và phạm vi (tất cả dịch vụ, một số dịch vụ hoặc một số đối tác). Đơn chưa xác nhận có ngày đón trong khoảng thì phí là 0 đồng; đơn đã xác nhận giữ phí đã chụp.
4. Đơn do Đối tác gửi: nếu Nền tảng tính được phí thì đơn xác nhận luôn; không tính được thì người kiểm vé đặt số lúc bấm [[Còn vé, xác nhận đơn]].
5. Muốn dừng tính phí: bấm [[Tắt phí đưa đón]]. Đơn đã xác nhận giữ nguyên phí đã chụp.
6. Khi có từ hai điểm đến: ô đầu màn chọn «Chung cho mọi điểm đến» hoặc một điểm đến. Điểm đến chưa đặt riêng hiện «Dùng giá trị chung» và theo ngày chung; bấm «Đặt riêng cho điểm đến này» để đặt ngày riêng, «Quay về giá trị chung» để theo lại ngày chung (ADR-0254). Mỗi đơn tính theo điểm đến của chính nó.

### Điều dễ sai
- Phí của đơn tính từ giá gốc trên Sheet, trừ mức giảm theo cấp (Kế toán đặt ở màn Cấp độ đại lý); đổi cấp độ cũng đổi phí của các đơn chưa xác nhận.
- Ô giá gốc để trống khác số 0: trống là chưa có giá, đơn bị giữ; số 0 là miễn phí.
- Đơn có đối tác đứng tên (ADR-0251): phí đưa đón không nằm trong tổng tiền của khách, biên nhận và ảnh gửi khách; đối tác trả phí cho Công ty cùng giá đại lý (dòng «Phí đưa đón» và «Đối tác trả Công ty» ở khối Phần đối tác của đơn). Đơn không có đối tác vẫn tính phí vào tổng của khách như trước.
- Bảng mức theo khu vực và khối **Thử tra** nay nằm trong khối gập «luật cũ, không dùng cho đơn»; vẫn còn để tra cứu, không tính vào đơn.`,
  },
];
