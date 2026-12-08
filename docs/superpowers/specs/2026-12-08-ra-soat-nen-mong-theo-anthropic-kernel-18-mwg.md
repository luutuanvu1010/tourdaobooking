# Rà soát nền móng dự án theo thực hành Anthropic, Kernel 18 và MWG — 2026-12-08

Hồ sơ có ngày, viết xong đóng băng. Nối tiếp `2026-11-15-kiem-toan-harness-va-cach-thi-cong-mot-nguoi.md` (cách làm với AI) và `2026-10-05-doi-chieu-bo-luat-v2.md` (lộ trình nâng bản ghim); không thay hai hồ sơ đó. Người làm: phiên AI trên nhánh `claude/project-audit-ai-standards-e6d98d`, vai kiểm, chỉ đọc, không sửa mã và không sửa tệp luật. Số đo lấy ngày 08/12 trên bản chính `9623de0b4`.

Câu hỏi của chủ dự án: dự án đã đạt chuẩn mực chưa về cấu trúc, bộ nhớ (`CLAUDE.md`), Hiến pháp, mô hình dữ liệu, kiến trúc, khung thực thi và hệ thống thiết kế; các văn bản đó có logic và phụ thuộc lẫn nhau không; có mang triết lý Oracle (Kernel 18) và năm trụ MWG không.

## Phần I. Trang cho chủ dự án

### 1. Kết luận

Phần mã và dữ liệu đạt chuẩn, và là phần mạnh nhất của dự án: các nguyên lý kiểu Oracle và MWG được máy ép thật, không chỉ viết ra. Phần văn bản nền thì chưa khép thành một chuỗi. Trong năm văn bản nền, hai đã có và tốt (Hiến pháp, Hiến chương kiến trúc), một đang là bản viết cho loại dự án khác (luật thi hành), và hai chưa có ở dạng văn bản nền (mô hình dữ liệu ở mức khái niệm, hệ thống thiết kế).

Mắt xích quyết định là việc đưa dự án lên bộ luật mới của kho luật gốc. Dự án đang chạy theo Hiến pháp bản 2.3.0, kho luật gốc đã ở bản 4.1.0 từ ngày 05/10, và tài liệu của dự án đã dùng số điều của bản mới dù bản đó chưa có trong kho. Theo ghi nhận ở ADR-0239, ngày 01/12 chủ dự án đã chọn theo khuyến nghị: một lần phát hành gộp ở kho luật gốc, rồi nâng bản chép của dự án một lần. Việc này chưa có bảng việc riêng.

So với thực hành của Anthropic, dự án đạt phần khó (máy chặn, AI tự kiểm, người làm khác người kiểm). Phần chưa đạt là giữ cho giấy tờ gọn và đúng: năm tài liệu sống viết tay nặng gấp ba sau hai tháng, và các tệp AI đọc đầu tiên còn câu đã cũ.

### 2. Bảng chấm bảy mảng

| Mảng | Chấm | Vì sao |
|---|---|---|
| Cấu trúc dự án | Đạt | 25 module, mỗi module một cửa vào, không vòng phụ thuộc, có máy canh và hôm nay chạy xanh. Còn 11 tệp mã dài hơn 1.500 dòng, và module đơn hàng (lõi tiền) vẫn ở diện miễn kiểm ranh giới mà không có hạn theo ngày |
| Bộ nhớ của AI, tệp `CLAUDE.md` | Đạt một phần | Chia tầng đúng, tám tệp đều dưới 200 dòng, có máy canh cỡ tệp. Tệp gốc dày và còn câu cũ; tệp luật giao diện không nhắc khuôn trang và kho chủ đề; mục lục bộ nhớ đã tới 80% trần nạp |
| Hiến pháp | Đạt một phần | Nội dung rõ, không gắn công nghệ, khớp điều Anthropic khuyên. Nhưng dự án ghim bản 2.3.0 trong khi kho luật gốc đã ở 4.1.0 |
| Mô hình dữ liệu | Đạt một phần | Lược đồ rất chặt: 234 bảng, 984 trigger, sổ tiền và nhật ký chặn sửa xoá thật, sổ dữ liệu khớp lược đồ có máy ép. Thiếu trang mô hình ở mức khái niệm; ở sổ công nợ và phần lớn cột tiền, luật «tiền là số nguyên» mới chỉ máy chủ kiểm |
| Kiến trúc hệ thống | Đạt một phần | Hiến chương kiến trúc viết tốt và mã theo đúng phần lõi. Bảng thi hành trong Hiến chương đã cũ ở 10 trên 14 dòng lấy mẫu; danh sách module trong tệp luật ghi 16, thật có 25 |
| Khung thực thi | Đạt một phần | Việc không đảo ngược được đều có máy chặn; sổ hạn làm bộ kiểm đỏ khi quá hạn. Văn bản luật thi hành đang ghim là bản cho dự án làm trang web; 8 trên 18 điều «phải» đã rà chỉ dựa vào kỷ luật; bản chính trên GitHub chưa khoá |
| Hệ thống thiết kế | Đạt một phần | Hơn 540 token có máy canh, 67 trên 67 trang khai khuôn, chữ giao diện lấy từ một nguồn. Chưa có tầng thành phần dùng chung thật sự và chưa có một trang nền; mới 4 trên 67 màn theo hợp đồng thiết kế mới |

### 3. Năm văn bản nền và chuỗi phụ thuộc

Chuỗi mà luật của dự án đang ghi là: Hiến pháp → Hiến chương kiến trúc của dự án → ADR → quy trình → đặc tả → mã. Phần này tự nhất quán: 149 đường dẫn và 44 số ADR được trích trong các tệp luật đều trỏ tới thứ có thật. Chỗ hở là ba trong năm văn bản nền chưa nằm trong chuỗi, và hai văn bản còn lại đang ở bản cũ.

| Văn bản nền | Ở dự án hôm nay | Ở kho luật gốc, bản trên GitHub | Khoảng hở |
|---|---|---|---|
| Hiến pháp | Bản chép 2.3.0, lấy từ dòng luật cũ ngày 21/09 | 4.1.0 từ ngày 05/10, kèm một bản sửa về xoá vĩnh viễn đang chờ chốt | Hai thế hệ luật. Bản mới xếp thêm hai tầng vào chuỗi: ràng buộc bên ngoài, rồi Hiến chương hệ thống cùng Mô hình dữ liệu lõi |
| Kiến trúc | Hiến chương kiến trúc của dự án: 27 điều kỹ thuật và một bảng thi hành | Hiến chương hệ thống 2.0.0 | Dự án đã trích điều 5.18 và 5.19 của bản gốc, ví dụ mục «sao lưu phải khôi phục thử» trong sổ hạn, dù bản gốc chưa có trong kho. Bảng thi hành đã cũ |
| Khung thực thi | Bản chép 1.0.0, các cổng viết cho dự án làm trang web. Khung thật nằm ở tệp luật phiên, lớp chặn của máy, sổ hàng rào, sổ hạn và lệnh phát hành | 1.4.0: cổng đã viết chung cho mọi loại dự án, có sẵn sổ hàng rào và luật dừng dây chuyền | Chưa có trang nào nối «cổng của luật» với «máy nào ép ở đây» |
| Mô hình dữ liệu | Không có văn bản ở mức khái niệm. Có sổ dữ liệu từng cột do máy sinh và tờ khai Kernel 18 | Mô hình dữ liệu lõi 1.0.1 | Chưa chép vào dự án, chưa tệp sống nào trỏ tới. Chưa có trang chiếu từng khái niệm sang bảng |
| Hệ thống thiết kế | Không có văn bản nền. Luật nằm ở tệp luật giao diện, ba ADR, tệp tiêu chí chấm, đặc tả hợp đồng thiết kế và mã | Chỉ có một mẫu token rỗng | Không có bậc nào trong chuỗi, ở cả hai nơi |

Hiện trạng của dự án đang ghi ở ba nơi: bảng thi hành trong Hiến chương, tờ khai Kernel 18, và bản đồ lõi trong tài liệu thiết kế hệ thống. Tờ khai là nơi sát nhất. Nhưng tờ khai chưa có người duyệt từ ngày 05/10, dòng 12 quá hạn từ 31/10, và máy kiểm tờ khai của kho luật gốc chạy ngày 08/12 báo không đạt vì dòng đó.

Về đường nâng bộ luật: trên GitHub, phần hợp nhất luật thi hành đã nhập vào kho luật gốc từ 06/10 nhưng chưa gắn nhãn phiên bản, và đề xuất sửa Hiến pháp về xoá vĩnh viễn được ghi nhận ngày 05/12. ADR-0239 (xoá vĩnh viễn) đang chờ đúng hai điều: kho luật gốc chốt bản sửa, và dự án nâng bản chép. Bản `main` trên máy của kho luật gốc đang chậm hơn GitHub, nên mọi phép kiểm phải đọc bản trên GitHub.

### 4. Triết lý Oracle, Kernel 18 và MWG trong mã

Cả sáu nguyên lý Oracle và năm trụ MWG đều có bằng chứng trong mã, phần lớn có máy canh. Hai chỗ hở đáng kể nhất: luật «tiền là số nguyên» chưa xuống tới cơ sở dữ liệu ở sổ công nợ, và Nền tảng được dựng nhanh hơn nhịp dùng thật.

| Nguyên lý | Bằng chứng mạnh nhất trong mã | Chỗ hở lớn nhất |
|---|---|---|
| Oracle 1 · Danh tính trước vai trò | Mỗi người, mỗi tổ chức một hồ sơ; vai và quan hệ là dữ liệu riêng (32 bảng `pty_`); máy cấm lập bảng «danh sách khách» riêng | Tài khoản nhân viên chưa bị buộc gắn hồ sơ ở tầng dữ liệu; việc siết này chờ từ tháng 9 |
| Oracle 2 · Mọi thay đổi là một lệnh có dấu vết | Xác nhận đơn và huỷ đơn mỗi việc chỉ có đúng một câu ghi; nhật ký ghi cùng một lô với dữ liệu | Ngoài phân hệ vận chuyển, chưa có máy ép «lô nào cũng kèm nhật ký» |
| Oracle 3 · Luật nằm sát dữ liệu | 984 trigger; sổ tiền và nhật ký không sửa, không xoá được (đã thử trên bản sao) | «Tiền là số nguyên» phần lớn chỉ máy chủ kiểm. Ở cơ sở dữ liệu mới có năm bảng tiền có rào; sổ công nợ thì chưa, vẫn nhận số lẻ và chữ |
| Oracle 4 · Quyền = ai × việc × phạm vi dữ liệu | Một bản đồ quyền dùng chung cho máy chủ và giao diện, có máy canh | Còn một lớp điều kiện nằm ngoài bản đồ: 277 chỗ hỏi «có phải Đối tác»; phạm vi dữ liệu do từng nơi gọi tự truyền |
| Oracle 5 · Điều hay đổi là dữ liệu, không sửa lõi | 75 bảng có ngày hiệu lực; bảng chính sách chỉ thêm, không sửa | Giá dịch vụ sửa đè tại chỗ, lịch sử giá chỉ còn trong nhật ký (nợ đã ghi) |
| Oracle 6 · AI là tác nhân, không phải nguồn sự thật | 5 tác nhân tự động có định danh riêng, mỗi cái một ô quyền, không ô ghi tiền; trợ lý không có công cụ ghi và bị ẩn số tiền | Không thấy chỗ hở đáng kể |
| MWG 1 · Giao diện chỉ là cánh cửa | Giao diện không gọi thẳng vào module, không tự tính tiền; biên nhận do máy chủ dựng theo danh sách trường được phép | Vài phép tính chỉ để hiển thị |
| MWG 2 · Một sự thật | Mỗi số tiền một hàm tính, có máy chặn đường tính thứ hai; không bảng nào lưu số dư | Cột và bảng cũ còn lại sau khi thôi đồng bộ Google Sheet chưa được đánh dấu là đã bỏ |
| MWG 3 · Kiểm soát bằng thiết kế | Lớp chặn của máy có cả bài tự kiểm chính nó | Giấy tờ không có máy canh nên cũ dần: bảng thi hành, sổ hàng rào |
| MWG 4 · Chuẩn hoá trước, lớn lên từng bước theo nhu cầu thật | Mọi lần đổi lược đồ đều chỉ thêm; quyết định nào cũng có bản ghi | Theo ghi chú phiên ngày 05/12 chép lời chủ dự án, dữ liệu trên bản chạy thật vẫn là dữ liệu thử. 25 module và 234 bảng đã dựng trước khi có vận hành thật; mỗi tháng thêm khoảng 50 đến 65 lần đổi lược đồ và 60 đến 80 ADR |
| MWG 5 · Chủ sở hữu rõ | Mỗi bảng một module chủ; mọi cạnh phụ thuộc đều phải khai | Module đơn hàng, nơi giữ nhiều tiền nhất, còn ở diện miễn kiểm ranh giới, không có hạn theo ngày |

Tờ khai Kernel 18 ghi 14 dòng «Có», 2 «Gộp», 1 «Hoãn», 1 «Không áp dụng». Soát mẫu 49 bảng, trigger và bài kiểm mà tờ khai nêu: cả 49 đều có thật. Kernel 18 trong bộ luật là 16 khái niệm lõi của Hiến chương cộng 2 dòng ngoài lõi, chưng cất từ tư duy Oracle.

### 5. So với thực hành hiện hành của Anthropic

| Anthropic khuyên (đọc ngày 08/12) | Dự án hôm nay | Chấm |
|---|---|---|
| AI phải tự kiểm được việc mình làm | Hơn 1.100 tệp bài kiểm, khoảng 100 kịch bản chạy từ đầu đến cuối, có máy chụp và đo màn hình. Lượt kiểm trên GitHub mất khoảng 8 phút, sáu lượt gần nhất đều đạt | Đạt |
| Điều không được sai thì để máy chặn, đừng chỉ dặn | Lệnh đưa mã lên bản chính, triển khai và ghi dữ liệu thật đều bị chặn hai lớp. Sửa tệp luật thì máy hỏi chủ. Lúc AI định dừng, máy tự chạy kiểm nhanh | Đạt |
| Người làm khác người kiểm | Có trợ lý kiểm độc lập chỉ đọc và trợ lý chấm giao diện. Nhưng máy không ghi lại việc lớn nào đã qua kiểm, nên vẫn dựa vào lời khai | Đạt một phần |
| Tệp luật AI đọc mỗi phiên: dưới 200 dòng, chỉ ghi điều AI không tự suy ra được | Cả tám tệp đều dưới 200 dòng. Tệp gốc 139 dòng nhưng nặng 28 KB vì mỗi gạch đầu dòng là một đoạn văn, và đang chạm trần do chính dự án đặt | Đạt một phần |
| Không tả kiến trúc, cây thư mục trong tệp luật | Tệp luật của phần máy chủ còn một danh sách module: ghi 16, thật có 25 | Chưa đạt |
| Rà định kỳ để gỡ câu cũ, câu mâu thuẫn | Tệp gốc còn câu nói danh mục «đồng bộ Google Sheet», dù ADR-0242 ngày 07/12 đã thôi đồng bộ. Tệp luật giao diện chưa nhắc khuôn trang và kho chủ đề màu. Lệnh rà có sẵn của Claude Code (`/doctor prompt-audit`) chưa ai chạy | Chưa đạt |
| Quy trình nhiều bước để thành gói hướng dẫn, mở khi cần | Mới có hai gói (đặc tả ngắn, phát hành). Phần lớn quy trình vẫn nằm trong tệp gốc và cuốn cẩm nang 628 KB | Đạt một phần |
| Mục lục bộ nhớ của AI: máy chỉ nạp 200 dòng hoặc 25 KB đầu | 144 dòng, khoảng 20.000 ký tự trên trần 25.000, 255 tệp ghi nhớ. Máy đã nhắc phải rút gọn; phiên rà soát đã rút bớt ngay trong ngày | Đạt một phần |
| Định kỳ gỡ bớt phần của bộ khung không còn cần | Chưa có nhịp gỡ. Năm tài liệu sống viết tay nặng gấp ba so với ngày 01/10, từ 1,4 MB lên 4,1 MB | Chưa đạt |

Anthropic cũng đã rút lại vài lời khuyên cũ: nay không cần ép lượng chữ thật ít, cũng không cần viết hoa để nhấn mạnh. Vì vậy điều đáng lo không còn là tệp luật dài bao nhiêu, mà là trong đó có câu cũ và câu chỏi nhau.

### 6. Việc nên làm, xếp theo lợi ích

Không cần viết thêm luật. Việc đáng làm là nối chuỗi, gỡ câu cũ, và để máy giữ thay cho giấy.

1. **Lập một bảng việc riêng cho lần nâng bộ luật.** Đường đi đã chọn nhưng hiện chỉ nằm trong mục 63 của `docs/BACKLOG.md` («xoá hẳn dữ liệu»), còn lộ trình ngày 05/10 là hồ sơ đã đóng băng. Bảng việc gồm năm bước: kho luật gốc chốt bản sửa, gắn nhãn phiên bản, dựng xong bản Development, nâng bản chép của dự án, rồi rút gọn Hiến chương của dự án. Lần nâng mang theo luôn Mô hình dữ liệu lõi, máy kiểm tờ khai Kernel 18 và luật thi hành 1.4.0; đồng thời bỏ mức «tệp luật dưới 4 KB», vì văn bản đặt ra mức đó (`FRAMEWORK.md`) không còn ở kho luật gốc. Bước đang chặn là bản Development: `wrangler.dev.jsonc` còn mã cơ sở dữ liệu toàn số 0 và địa chỉ dev.tourdao.vn chưa trả lời; phần tạo tài nguyên là việc của chủ dự án.
2. **Sửa gọn một lần các tệp luật AI đọc.** Danh sách ở mục II.3, khoảng mười chỗ, không đổi nghĩa luật nào. Làm ở một phiên thi công riêng, vì phiên rà soát không tự sửa thứ mình rà (Hiến pháp P15, N8).
3. **Khoá bản chính trên GitHub.** Kho đang công khai nên tính năng này miễn phí. Chủ dự án bật trong cài đặt GitHub, rồi chạy thử một lần lệnh nhập bản chính để chắc luồng cũ vẫn qua (mục `BL-AI-GITHUB-KHOA-BAN-CHINH` của `docs/BACKLOG.md`, mở từ 15/11).
4. **Ép «tiền là số nguyên» ở cơ sở dữ liệu trước ngày nhập dữ liệu thật.** Một lần đổi lược đồ thêm ràng buộc cho các cột tiền, kèm một câu kiểm dữ liệu định kỳ.
5. **Cho hệ thống thiết kế một trang nền.** Một trang, trỏ tới token, thành phần, bảy khuôn trang, kho chủ đề và tiêu chí chấm. Bước 2 của hợp đồng thiết kế (rút thành phần dùng chung) vẫn chờ chủ dự án nói «đạt» cho bốn màn thí điểm.
6. **Bớt giấy viết tay.** Sổ hàng rào nặng 1,7 MB và không máy nào đọc: mỗi hàng rào nên giữ một dòng ngắn, lịch sử thử phá chuyển sang hồ sơ có ngày. Dọn 37 nhánh chưa nhập vào bản chính; một trong số đó giữ dòng ghi lời duyệt ADR-0211 từ ngày 17/11.
7. **Chạy lệnh rà có sẵn.** Trong một phiên Claude Code ở thư mục dự án, gõ `/doctor prompt-audit`. Lệnh chỉ báo cáo, không tự sửa.

Điều bộ kiểm không thay được là người dùng thật. Nên chốt ngày cho một nhóm nhỏ dùng thật trước khi dựng thêm phân hệ mới.

### 7. Ba điều cần chủ dự án quyết

1. **Dòng 12 của tờ khai Kernel 18**, việc che dãy số trong phần chữ tự do của nhật ký (`PH-TDS-01`), quá hạn từ 31/10. Khuyến nghị: gia hạn có lý do tới ngày nhập dữ liệu thật, và ghi vào `docs/quyen-hoan.json` để máy canh. Lý do: dữ liệu hiện vẫn là dữ liệu thử; chỗ hở thật là một việc quá hạn 38 ngày mà không máy nào báo.
2. **Ép «tiền là số nguyên» ở cơ sở dữ liệu** (việc 4). Khuyến nghị: làm trước ngày nhập dữ liệu thật. Đây là việc đổi lược đồ nên cần đặc tả ngắn và người kiểm độc lập.
3. **Mở phiên thi công sửa gọn các tệp luật** (việc 2). Khuyến nghị: mở. Mỗi tệp luật máy sẽ hỏi chủ dự án một lần khi ghi.

## Phần II. Bằng chứng (cho AI và người kiểm sau)

Quy ước: «tôi đo» là lệnh do phiên điều phối tự chạy; «trợ lý đếm» là số của một trợ lý chỉ đọc mà phiên điều phối chưa đo lại.

### II.1 Số đo ngày 08/12 (bản chính `9623de0b4`), tôi đo

- **Nhịp:** lần lưu đầu tiên 2026-09-19. Lần lưu trên bản chính theo tháng: 09: 2.031; 10: 2.471; 11: 2.196; 12 (tới 08/12): 693.
- **Mã:** 25 thư mục trong `src/modules/`. 11 tệp mã (bỏ `*.test.ts`, `*.d.ts`) dài hơn 1.500 dòng; lớn nhất: `src/shared/bang-tham-chieu-viec.ts` 6.528 dòng, `src/shared/contracts.ts` 3.991, `src/shared/changelog.ts` 3.087, `src/modules/parties/index.ts` 2.869, `src/modules/van-chuyen/index.ts` 2.583, `src/modules/orders/index.ts` 2.573 (244 KB).
- **Kiểm:** 1.162 tệp `*.test.ts` trong `src/`; 105 tệp `.mjs` trong `tests/e2e/` (kể cả `lib.mjs`, `run.mjs`). `src/architecture.test.ts` chạy lẻ: 61 đạt, 0 đỏ. Sáu lượt kiểm GitHub gần nhất (07–08/12) đều `success`, mỗi lượt 7 đến 8,5 phút.
- **Lược đồ** (cơ sở dữ liệu SQLite tạm dựng từ 183 tệp `migrations/*.sql`): 234 bảng, 88 view, 984 trigger, 260 chỉ mục khai rõ; 75 bảng có cột `valid_from`; 32 bảng `pty_`.
- **Giấy tờ:** 229 tệp ADR: 221 `accepted`, 7 còn đề xuất (0137, 0150, 0160, 0163, 0183, 0211, 0239), 1 `rejected`. ADR theo tháng tệp vào git: 09: 61; 10: 80; 11: 81; 12: 5. Migration theo tháng: 47; 66; 55; 7. `docs/superpowers/specs/` 321 mục, `docs/superpowers/plans/` 307 mục. 37 nhánh chưa nhập bản chính, 41 bản làm việc riêng.
- **Bộ nhớ nạp lúc mở phiên:** `CLAUDE.md` 139 dòng, 27.994 byte (trần của `src/claude-md-gioi-han.test.ts`: 28.000), 32 dòng dài hơn 300 byte; `~/.claude/CLAUDE.md` 5.701 byte; `Projects/CLAUDE.md` 1.635 byte; mục lục bộ nhớ `MEMORY.md` 144 dòng, 23.780 byte, khoảng 20.000 ký tự, 255 tệp ghi nhớ. Móc của máy đo theo ký tự: báo 19,6 KB trên ngưỡng đọc 24,4 KB và đòi rút xuống dưới 17,1 KB; cùng ngày phiên rà soát đã rút mục lục (bỏ chi tiết đã có trong tệp chủ đề, giữ đủ mục). `src/CLAUDE.md` 8.967 ký tự và `web/CLAUDE.md` 6.953 ký tự, dưới ngưỡng 40.000 ký tự mỗi tệp của tệp nạp theo nhu cầu.
- **Tài liệu sống, KB theo mốc** (`git show <lần lưu cuối tính tới hết ngày mốc>:<tệp> | wc -c`, 1 KB = 1.024 byte; nếu lấy mốc đầu ngày 01/10 thì hai tệp đầu là 421 và 396):

| Tệp trong `docs/` | 01/10 | 01/11 | 15/11 | 08/12 |
|---|---|---|---|---|
| `SO-HANG-RAO.md` | 474 | 1.233 | 1.477 | 1.720 |
| `SYSTEM-DESIGN.md` | 422 | 831 | 909 | 1.015 |
| `CHANGE-GUIDE.md` | 283 | 507 | 576 | 628 |
| `HANDOFF-N1.md` | 179 | 325 | 427 | 541 |
| `BACKLOG.md` | 19 | 152 | 179 | 206 |
| `BANG-THAM-CHIEU.md` (máy sinh) | chưa có | chưa có | 424 | 572 |

Năm tệp viết tay cộng lại: 1.377 KB ngày 01/10, 4.110 KB ngày 08/12.

### II.2 Chuỗi luật

- Bản ghim: `playbook/CONSTITUTION.md:5` (v2.3.0, hiệu lực 2026-08-22), chuỗi sáu tầng ở `:50`; `playbook/PIN-README.md:8-11` (chép từ `CoreSchemaProject/playbook` ngày 2026-09-21); `playbook/GOVERNANCE.md:5` (v1.0.0), cổng QA1, QA2 riêng cho trang web ở `:94-111` (JSON-LD, Lighthouse, `prices.yaml`, hreflang). Băm 44 trên 44 tệp khớp `.PINNED_SHA256` (trợ lý đếm).
- Kho luật gốc, đọc bằng `git ls-remote origin` và `git show origin/main:<tệp>` (tôi đo): `main` trên GitHub = `425fc0f`; `main` trên máy = `8fae544`, chậm. Nhãn: chỉ `v1.0.0`, `v2.0.0`. PR #3 «Hợp nhất luật thực thi (dự kiến tag v2.1.0)» nhập 2026-10-06; PR #4 «Ghi nhận đề xuất sửa Hiến pháp N5, 5.8 và Hiến chương 5.5, 4.2a» nhập 2026-12-05. Phiên bản trên GitHub: Hiến pháp v4.1.0, `GOVERNANCE.md` v1.4.0 (QA1, QA2 viết chung; thêm 4.9 sổ hàng rào, 4.10 dừng dây chuyền), Hiến chương hệ thống v2.0.0, Mô hình dữ liệu lõi v1.0.1, Kernel 18 v1.0.0; không còn `FRAMEWORK.md`; về thiết kế chỉ có `templates/07-DESIGN_TOKENS.md` (mẫu rỗng).
- Hiến pháp v4.1.0 Điều 3.1: «Hiến pháp → Ràng buộc bên ngoài → Hiến chương hệ thống và Mô hình dữ liệu lõi (khi dự án thuộc phạm vi) → Ràng buộc cấp dự án → Bản ghi quyết định kiến trúc → Quy trình/Playbook → Đặc tả từng bước → Sản phẩm». Hiến chương hệ thống 6.1 đòi mỗi dự án có tài liệu kiến trúc riêng kèm sơ đồ kiến trúc và mô hình thực thể.
- Số điều: Phần I của `docs/ARCHITECTURE.md` nhảy từ 5.17 (`:123`) sang 5.20 (`:125`). 5.18, 5.19 chỉ có ở Hiến chương hệ thống. Nơi dự án dùng số của bản gốc: `docs/quyen-hoan.json:67` (`HC-5.19`), `docs/ARCHITECTURE.md:186`, `docs/kernel-18.md:16` (5.18), `docs/kernel-18.md:22` («ba vế của Hiến chương 5.2», chỉ đúng với bản gốc), `docs/kernel-18.md:25` («Mô hình dữ liệu lõi mục 5»).
- Đường nâng: `docs/adr/ADR-0239-*.md:3-5` (proposed, «CHỜ HIẾN PHÁP», hai điều kiện; chủ trả lời 01/12 «Đợt 2 theo khuyến nghị cả hai câu», câu 2 là đường A; duyệt tạm Phần A ngày 02/12); `docs/BACKLOG.md:740-741`; `docs/superpowers/specs/2026-12-01-de-xuat-sua-hien-phap-xoa-vinh-vien.md` mục B.1–B.3. `docs/BACKLOG.md` không có mục riêng theo dõi việc nâng bản ghim. Bản Development: `wrangler.dev.jsonc:29` `database_id` toàn số 0; `curl https://dev.tourdao.vn/api/auth/config` ngày 08/12 không kết nối được.
- Tờ khai: `node <kho luật gốc>/scripts/kiem-kernel-18.mjs docs/kernel-18.md --ngay 2026-12-08` in «KHÔNG ĐẠT — 1 lỗi»: dòng 12 hạn 2026-10-31 đã qua. `PH-TDS-01` có ở `docs/kernel-18.md:24` và `docs/BACKLOG.md:872`, không có trong `docs/quyen-hoan.json`.
- Trích dẫn (trợ lý đếm): 149 đường dẫn trong các `CLAUDE.md`, `docs/kernel-18.md`, `docs/Ref/tieu-chi-doi-chieu.md`: 0 chết; 15 lệnh `npm run` đúng cả; 44 số ADR đều có tệp. Mã Hiến pháp dự án hay trích (P5–P20, N1–N10, Điều 3.1, 5, 6.1, 7.1–7.3, 9, 9.4) giữ nguyên số ở v4.1.0; đổi nghĩa ở P4, P8, P17, N2, Điều 3.1.

### II.3 Câu cần sửa trong các tệp luật (đầu vào cho việc 2)

Tôi đã mở từng dòng dưới đây, trừ chỗ ghi «trợ lý».

1. `CLAUDE.md:7` «chọn từ danh mục đồng bộ Google Sheet». ADR-0242 Đ1 (accepted 2026-12-07): Sheet không còn được đọc.
2. `CLAUDE.md:70` e2e «đọc Sheet thật». Đã cũ: `tests/e2e/catalog.mjs:3` ghi kịch bản không còn đọc Google Sheet; chú thích ở `tests/e2e/run.mjs:4` cũng cũ. E2e vẫn cần mạng vì bước đăng nhập gọi siteverify của Turnstile.
3. `CLAUDE.md:108`, `src/CLAUDE.md:28`, `docs/ARCHITECTURE.md:225` «ngoại lệ có tên duy nhất» về xoá cứng. Mã chạy (bỏ tệp test) có `DELETE FROM` trên tám bảng: `ord_transfer_leg`, `ord_passenger` (`XOA_CUNG_NHAP`); `order_item`, `order_service` (đơn nháp); `login_attempt`, `dk_email_code`, `dk_upload_attempt` (bảng kỹ thuật, danh sách `XOA_CUNG_KY_THUAT` trong `src/architecture.test.ts`); `catalog_override` (ADR-0058 Đ6, hạn 2027-03-31). Việc tác nhân dọn phiếu đăng ký xoá và ẩn danh là ngoại lệ có tên ở Hiến chương 5.29 (chủ dự án duyệt 2026-11-15); riêng danh sách `XOA_CUNG_KY_THUAT` thì hàng 5.29 của bảng thi hành còn ghi «chờ chủ duyệt».
4. `src/CLAUDE.md:6` liệt kê 16 module, thật có 25 (thiếu `anh-ban-giao`, `billing`, `dang-ky`, `ky-so`, `lan-gui`, `pricing`, `receipt`, `tro-ly`, `ve-dien-tu`). `src/CLAUDE.md:15` liệt kê 11 module «nghiêm»; bài kiểm khai 19 (trợ lý). `src/CLAUDE.md:28` «sau này `bil_`» (đã có 29 bảng `bil_`). Đề nghị bỏ hai danh sách, trỏ sang `src/architecture.test.ts`.
5. `web/CLAUDE.md`: không nhắc ADR-0222, ADR-0234, ADR-0241, `src/shared/khung-goc.ts`, `src/shared/chu-de.ts` (grep: 0). Mục token ghi nhóm đầu «không đổi giá trị» trong khi kho chủ đề và bộ núm giao diện đè giá trị lúc chạy.
6. `docs/ARCHITECTURE.md` (Phần I chỉ chủ dự án sửa): `:68`, `:71` K11, K14 còn «đồng bộ Sheet»; `:155` «cập nhật 2026-09-25»; các hàng đã cũ của bảng thi hành: 1.4 (`:160`, biên nhận nay do module `receipt` dựng), 4.2/5.5 (`:165`, «sổ công nợ chưa có»: `bil_posting` có ở 13 migration), 5.1 (`:167`, tiền đơn đã xác nhận đã khoá ở cơ sở dữ liệu: `migrations/0081_khoa_tien_don_xac_nhan.sql`), 5.11 (`:175`, «ba tác nhân»: `QUYEN_TAC_NHAN` có 5), 5.14 (`:178`, «chưa có»: đã có module `ky-so`, bảng `ky_period_close`), và theo trợ lý 5.17, 5.20, 5.22, 5.23, 5.24 (`:181-186`). Phần II: `:206` sơ đồ tầng nêu 13 module; `:223` danh sách 10 module nghiêm; `:225` «sau này `bil_`»; `:251` «Hiện mã không có đường xoá đơn» (nay có xoá mềm vào Thùng rác, ADR-0238).
7. `docs/kernel-18.md`: `:3` «lần chạy 2026-10-05: đạt» (hôm nay không đạt); `:9` «Người duyệt: chưa»; `:17` «giá đang có trên Sheet»; `:24` `PH-TDS-01` quá hạn; `:26` trỏ mục F-02 không còn trong `docs/quyen-hoan.json`; mục «Kiểm lại bằng người» trống.
8. `docs/adr/ADR-0160-*.md:3` Trạng thái `proposed`, dù khối ba khung đã ở bản chính từ 24/11 (`docs/adr/README.md:169` cũng ghi proposed).
9. `docs/adr/ADR-0211-*.md:3` trên bản chính còn «đề xuất»; nhánh `claude/ai-agent-assistants-strategy-f05ea3` (lần lưu cuối 2026-11-17, chưa nhập) ghi `accepted 2026-11-17` kèm lời chủ dự án.
10. «Toàn quyền» còn 13 chỗ trong `CLAUDE.md`, `src/CLAUDE.md`, `web/CLAUDE.md`, `docs/kernel-18.md`, `docs/ARCHITECTURE.md`, trong khi nhãn trên màn hình là «Quản trị hệ thống» từ bản 3.71. Không phải lỗi: `docs/superpowers/specs/2026-12-06-doi-ten-toan-quyen.md:24` ghi tờ khai không phải sửa. Đề nghị một dòng ánh xạ tên cũ sang tên mới ở `CLAUDE.md` §1.
11. Ngoài kho: `~/.claude/CLAUDE.md` mục «Câu hỏi bị hết giờ» (10 dòng) không chạy được vì `~/.claude/settings.json` cấm công cụ hỏi; `.claude/settings.local.json` đặt kiểu trả lời `Explanatory`, ngược mục «Cách trả lời tôi» (đã ghi nợ `BL-AI-KIEU-TRA-LOI`).

Mức tuân thủ luật «mục Đối chiếu» (`CLAUDE.md` §2) kể từ ngày khối ba khung vào bản chính (24/11): ADR 0236–0242 có đủ 7 trên 7; đặc tả ghi ngày cấp ngoài cùng từ 25/11 có 8 trên 15. Chưa có máy canh trên bản chính (`BL-CM-RAO-DOI-CHIEU`).

### II.4 Dữ liệu

- Tiền là số nguyên, tôi đo: 0 tệp migration khai bảng `STRICT`. Năm bảng tiền có rào ở cơ sở dữ liệu: ba bảng dùng `typeof(...)` (`order_item`, `ctl_seasonal_price`, `ctl_seasonal_price_cap`) và hai bảng dùng `CHECK (amount = round(amount))` (`vc_rental_rate` ở `migrations/0072_vc_bang_gia_thue.sql:55`, `vc_trip_cost_line` ở `migrations/0073_vc_chi_phi_chuyen.sql:39`; thử trên SQLite: `100.5` và `'12abc'` đều bị chặn). Các bảng tiền còn lại, kể cả sổ công nợ, không có rào: thử đúng khai báo `amount INTEGER NOT NULL CHECK (amount > 0)` (như `migrations/0045*.sql:70`) thì chèn `100.5` lưu thành `real`, chèn `'12abc'` lưu thành `text`; người kiểm độc lập chèn thẳng `100.5` vào `bil_debt_line.amount` trên cơ sở dữ liệu tạm và cũng không bị chặn. Không trigger nào kiểm `typeof`; `scripts/audit-checks.mjs` không có câu dò tiền không nguyên. Trợ lý đếm 52 cột tiền kiểu INTEGER và 54 tệp máy chủ có `Number.isInteger`. Hiến chương 5.1 đòi hai lớp; ở các bảng này lớp cơ sở dữ liệu chưa có. Không tìm thấy ADR, mục «lệch có chủ ý», mục `docs/BACKLOG.md` hay `docs/quyen-hoan.json` nào quyết rằng kiểm ở máy chủ là đủ, cũng chưa có nợ ghi sẵn.
- Chỉ-thêm (trợ lý thử trên bản sao; tôi xem lại trigger của `audit_log`): `audit_log`, `bil_posting`, `bil_debt_line`, `vc_trip_cost_line`, `vc_trip_event`, `fbk_ticket_event`, `pty_verification`, `bil_accounting_entry`, `vdt_scan` chặn cả UPDATE lẫn DELETE.
- Sổ dữ liệu ↔ lược đồ (trợ lý): tên bảng 234 trên 234, view 88 trên 88, có `src/architecture.test.ts` ép; mọi cột có hạng dữ liệu cá nhân (`src/hang-du-lieu.test.ts`, 3 trên 3 đạt). 52 trên 234 bảng không có ghi chú nghĩa cột.
- Bên trước vai, tôi đo: `staff.party_id` cho phép rỗng; migration `staff_party_required` (B5) chưa có trong `migrations/`.
- Khái niệm ↔ bảng (trợ lý): không văn bản nào của dự án chiếu Mô hình dữ liệu lõi sang bảng; `docs/so-do-kien-truc/README.md` §7 chỉ chiếu tiền tố sang module. Chưa có bảng cho: thực thể Sổ, số và phiên bản chứng từ, vết áp luật tách khỏi nhật ký (đều đã ghi nợ ở `docs/kernel-18.md`).
- Sau ADR-0242 (trợ lý): `catalog_item.in_sheet`, `sheet_row`, bảng `catalog_sync` chưa vào danh sách cột chết của `docs/data-dictionary.json`.
- Ba module `accounts`, `audit`, `orders` ở `LEGACY` không có hạn bằng ngày (`src/architecture.test.ts:146`); hạn của `audit`, `orders` ghi theo sự kiện: «chuyển STRICT khi được chạm ở N2» (`:142`). Chỉ `catalog` có hạn bằng ngày, 2027-03-31, và có bài kiểm.

### II.5 Kiến trúc (trợ lý rà, tôi kiểm theo mẫu)

- Ranh giới: đo độc lập trên mã chạy thật: 0 import chéo không qua `index.ts`, 0 vòng, 25 trên 25 module có `index.ts`; `src/shared/` và `web/` không import module. STRICT 19, LEGACY 4, KHONG_DB 1 (`bangtin`), KHONG_BANG 1 (`receipt`).
- Lệnh: câu đổi trạng thái đơn, tôi đo: huỷ ở `src/modules/orders/huy-don-repo.ts:22`, xác nhận ở `src/modules/orders/chang-hanh-khach-repo.ts:491`. Trợ lý quét 109 lời gọi `.batch(`, soi tay 11 chỗ: lô ghi nào cũng có câu nhật ký cùng lô; không bài máy nào ép điều này ngoài vận chuyển.
- Quyền, tôi đo: `holdsPartner(` 250 chỗ trong `src/` (bỏ test), 27 chỗ trong `web/`. Trợ lý: thêm 38 chỗ `permissions.includes(`; `can()` cần nơi gọi tự truyền `ownerId`, `assigned`, không bài máy nào kiểm nguồn của `ownerId`.
- Tiền (trợ lý): `buildLines` có 3 chỗ gọi được phép, có bài canh; `web/` có hai phép tính chỉ để hiển thị (`web/order.ts:1123`, `web/phan-dinh.ts:189`).
- AI: `QUYEN_TAC_NHAN` (`src/shared/permissions.ts:504`) có 5 tác nhân (tôi đo). Trợ lý trong Nền tảng gọi mô hình của OpenAI, không có công cụ ghi; Anthropic chỉ có ở `tro-ly-may/` (chủ dự án chạy tay, ngoài Worker) (trợ lý).
- Bảng thi hành: 14 dòng lấy mẫu, 10 dòng đã cũ (trợ lý); tôi kiểm lại 4 dòng (5.1, 5.11, 5.14, 4.2), cả 4 đã cũ.
- `docs/SYSTEM-DESIGN.md` §16 (trợ lý, đếm theo từ khoá): 77 dòng lệch, 27 dòng còn chờ chủ dự án, dòng mở cũ nhất từ 21–25/09.

### II.6 Khung thực thi (trợ lý rà, tôi kiểm theo mẫu)

| Điều «phải» | Cơ chế | Mức |
|---|---|---|
| Cấm AI đẩy, nhập bản chính, triển khai, ghi dữ liệu thật | hook `guard-remote.mjs` + `permissions.deny` (`.claude/settings.json`), phủ cả công cụ Terminal | Máy chặn |
| Tệp luật phải hỏi chủ | `permissions.ask` + `guard-luat-lib.mjs` | Máy chặn |
| Migration đã có trên bản chính không sửa; không ghi `.dev.vars` | `guard-tep.mjs` | Máy chặn |
| Mã chỉ lên bản chính khi GitHub kiểm xanh | `scripts/release-lib.mjs` (`day-len`), không có luật bảo vệ nhánh phía GitHub | Máy chặn, chỉ ở lệnh của chủ |
| Lên bản chạy thật phải có lượt xanh, mục nhật ký phiên bản | `scripts/trien-khai.mjs`, `scripts/kiem-phien-ban.mjs` | Máy chặn |
| Phát hiện mức cao quá hạn thì dừng | `src/phat-hien-han.test.ts` + `docs/quyen-hoan.json` | Máy chặn |
| Ô quyền chưa thi hành phải có hạn | `src/permission-enforcement.test.ts`, `src/route-write-guard.test.ts` | Máy chặn |
| Cỡ `CLAUDE.md`, đường dẫn không treo | `src/claude-md-gioi-han.test.ts` | Máy chặn |
| Không nói «xong» khi đỏ | hook Stop `cong-xanh.mjs` (kiểm nhanh, không chạy e2e) | Máy nhắc |
| Không khẳng định bản chạy thật từ trí nhớ | hook SessionStart `trang-thai-phien.mjs` | Máy nhắc |
| Việc lớn có người kiểm độc lập | trợ lý `nguoi-kiem-doc-lap`; không cổng nào đòi báo cáo kiểm | Kỷ luật |
| Đỏ trước, xanh sau | không có | Kỷ luật |
| Sổ hàng rào: dòng có ngày quan sát chặn thật | không bài nào đọc `docs/SO-HANG-RAO.md` | Kỷ luật |
| Trang ghép khi duyệt từ hai quyết định; tối đa ba quyết định mỗi lượt | chỉ có chữ | Kỷ luật |
| ADR, đặc tả có mục Đối chiếu | chưa có bài trên bản chính | Kỷ luật |

- GitHub, tôi đo: kho `PUBLIC`; `branches/main/protection` trả 404 «Branch not protected»; `rulesets` rỗng. Chủ dự án chọn «tạm giữ công khai» ngày 05/12 (`docs/BACKLOG.md:877`).
- Sổ hạn, tôi đo: 2 phát hiện mức cao (`HC-5.19`, `HC-4.2`), hạn 2027-06-30; 5 ô quyền hoãn, trong đó 3 ô hạn 2026-12-31; 20 mục `cua_ghi`. Tệp có 32 dòng `xay_tren_cho_phep_*`, tức 32 lần chủ dự án cho xây trên chỗ đang hở có ghi lý do.
- Sổ hàng rào (trợ lý): 1.141 dòng hàng rào, trung vị 1.248 byte một dòng, dòng dài nhất 11.527 byte; khoảng 48 dòng không có ngày quan sát.
- Dấu vết kiểm độc lập (trợ lý): trong 10 lần lưu gần nhất chạm `migrations/` hoặc `src/shared/permissions.ts`, 1 thông điệp nhắc «độc lập».
- Khuyến nghị 13/11 và 15/11 đã làm: lớp chặn phủ Terminal, cổng xanh bản nhẹ, trang trạng thái lúc mở phiên, người kiểm chạy trên bản sao riêng, hai gói `dac-ta-ngan`, `phat-hanh`. Chưa làm: khoá bản chính GitHub, dọn bản làm việc riêng, dọn bộ nhớ, nhịp gỡ tài liệu, vòng «mỗi việc hai lần duyệt» (ADR-0211 chưa vào bản chính ở trạng thái đã duyệt).

### II.7 Hệ thống thiết kế (trợ lý rà trên mã, tôi kiểm theo mẫu)

- Token: `:root` của `public/app.css` có khoảng 543 token (tôi đo), 130 token tầng nghĩa trỏ `var()`; màu thô ngoài `:root` còn 1 chỗ; 14 bậc cỡ chữ chỉ có 6 giá trị; 112 token `--w-*` riêng.
- Thành phần: 814 lời gọi `h("button"` trong `web/` (tôi đo); 672 dùng lớp `nut`; khoảng 20 họ lớp nút trong CSS; 10 tệp tự dựng hộp thoại ngoài `web/bang-truot.ts`. Không có phép gán `innerHTML` trong `web/`.
- Khuôn trang, tôi đo: 67 trên 67 tệp `public/*.html` khai `data-khung-goc` (danh sách 21, thiết lập 18, biểu mẫu 10, chi tiết 6, tổng quan 5, trạng thái 5, trang đọc 2); máy canh `src/khung-goc.test.ts`.
- Từ ngữ: `docs/BANG-THAM-CHIEU.md` do máy sinh, `src/bang-tham-chieu.test.ts` ép.
- Tiếp cận: máy đo T1–T15 cần Chrome, không nằm trong `npm test`; `--c-placeholder: #94a3b8` khoảng 2,56:1 trên nền trắng. Không có chế độ tối, có quyết định (ADR-0200).
- Hợp đồng thiết kế 05/12: bốn màn thí điểm trên 67; bước 2–5 chưa bắt đầu; chờ chủ dự án nói «đạt» (`docs/BACKLOG.md` mục 83).

### II.8 Tiêu chí Anthropic đã dùng và nguồn

Một trợ lý đọc trực tiếp ngày 08/12 các trang `code.claude.com/docs/en/` `memory`, `best-practices`, `skills`, `sub-agents`, `hooks-guide`, `permissions`; hai bài `anthropic.com/engineering` về bộ khung cho việc dài nhiều phiên đọc qua bản tóm tắt; bài nói «Vibe coding in prod» chỉ xác nhận được tiêu đề.

- `CLAUDE.md`: đích dưới 200 dòng mỗi tệp; chỉ ghi điều AI không suy ra được từ mã; bỏ mô tả kiến trúc và cây thư mục; rà định kỳ câu cũ và câu mâu thuẫn; dòng nhập `@tệp` không giảm ngữ cảnh; mọi tệp được nối vào ngữ cảnh, không có thứ tự ghi đè giữa tệp người dùng và tệp dự án.
- `MEMORY.md` chỉ nạp 200 dòng hoặc 25 KB đầu. Tệp `CLAUDE.md` thư mục con có ngưỡng 40.000 ký tự mỗi tệp (cửa sổ 200K).
- Bảng «What you can stop doing» của trang best-practices: không cần quản ngữ cảnh gắt, không cần IMPORTANT hay viết hoa, không cần dùng trợ lý con để giữ ngữ cảnh, không cần tả kiến trúc trong `CLAUDE.md`.
- `/doctor prompt-audit` (Claude Code từ 2.1.283; máy của chủ dự án 2.1.339): tìm chỉ dẫn viết cho mô hình cũ, tham chiếu không tồn tại, mâu thuẫn giữa các tệp; chỉ báo cáo.
- Luật phải luôn đúng thì thành hook hoặc deny; hook là cưỡng chế tất định, quy tắc Bash không phải ranh giới bảo mật.
- Việc dài nhiều phiên: tệp tiến độ, kiểm đầu–cuối như người dùng thật, tách người làm và người chấm, gỡ bớt thành phần bộ khung khi mô hình mạnh hơn.

### II.9 Đính chính trong lúc rà

- Kho luật gốc: `main` trên máy (`8fae544`) chậm so với GitHub (`425fc0f`). Một trợ lý và phiên điều phối lúc đầu đọc bản trên máy nên tưởng phần hợp nhất luật thi hành chưa nhập; thực tế đã nhập ngày 06/10, chưa gắn nhãn. Bẫy này đã được ghi ở mục B.1 của tệp đề xuất ngày 01/12.
- Mục Đối chiếu: phép đếm đầu «71 trên 80 ADR từ 0161 thiếu mục» là sai khung, vì luật chỉ vào bản chính ngày 24/11; tính từ đó là 7 trên 7.
- Một trợ lý báo dòng 12 của tờ khai không còn nhắc `PH-TDS-01`: sai, vẫn còn ở `docs/kernel-18.md:24`.
- Số module là 25, không phải 26 như đề giao cho trợ lý.
- Bản đầu ghi «chỉ ba bảng tiền tự kiểm kiểu số»; người kiểm độc lập tìm ra thêm hai bảng dùng `round(`. Đã sửa thành năm.
- Bản đầu đo mục lục bộ nhớ bằng byte (23,8 KB trên 25 KB, «còn 5%»); móc của máy đo theo ký tự (khoảng 20.000 trên 25.000). Đã sửa.

### II.10 Điều chưa kiểm

- Không chạy `npm test` đủ bộ, e2e, kịch bản Chrome; chỉ chạy lẻ khoảng 20 tệp bài kiểm (đều xanh).
- Không đăng nhập bản chạy thật; câu «dữ liệu còn là dữ liệu thử» lấy từ ghi chú phiên ngày 05/12.
- Không xem ảnh màn hình.
- Chưa kiểm hai bảng Google Sheet (nhân viên, bảng giá) còn chia sẻ công khai hay không.
- Chưa đọc từng dòng `docs/SYSTEM-DESIGN.md` §16 và `docs/SO-HANG-RAO.md`.

### II.11 Cách làm

Sáu trợ lý chỉ đọc chạy song song: chuẩn Anthropic (đọc trang chính thức), chuỗi luật và tham chiếu chéo, mô hình dữ liệu (dựng cơ sở dữ liệu tạm từ migration), kiến trúc so với mã, khung thực thi, hệ thống thiết kế. Phiên điều phối tự đọc Hiến pháp, luật thi hành, Hiến chương, tờ khai và các tệp `CLAUDE.md`; đo lại các con số dùng ở Phần I; dùng `gh` và `git ls-remote` chỉ để đọc. Không sửa tệp nào ngoài hồ sơ này.

### II.12 Kết quả kiểm độc lập

Một vòng, trợ lý `nguoi-kiem-doc-lap` chỉ đọc, chạy trên bản sao riêng ở lần lưu `69a84cec2`, kiểm 18 nhận định và hai câu hỏi mở. Kết luận: «đủ đúng sau khi sửa». 14 nhận định đúng nguyên (số module, cỡ `CLAUDE.md`, phiên bản bộ luật ở hai kho, số điều 5.18 và 5.19, câu trích ADR-0239 trung thành với văn bản, máy kiểm tờ khai, tám bảng xoá cứng, bốn hàng bảng thi hành, trạng thái ADR-0211 và ADR-0160, kho công khai và bản chính chưa khoá, tệp luật giao diện, 250 và 27 chỗ `holdsPartner(`, `staff.party_id`, `wrangler.dev.jsonc`). Bốn chỗ phải chỉnh, đã chỉnh trong bản này:

1. Số bảng tiền có rào kiểu số là năm, không phải ba: bản đầu chỉ dò `typeof(` nên sót hai bảng dùng `round(` (mục 4, II.4).
2. Cỡ tài liệu ở mốc 01/10 phụ thuộc cách chốt mốc; bảng ở II.1 nay ghi rõ là cuối ngày.
3. Kịch bản đầu–cuối không còn đọc Google Sheet (II.3 mục 2).
4. Module `orders` có hạn theo sự kiện, không theo ngày (mục 2, mục 4, II.4).

Người kiểm cũng nêu: con số «10 trên 14 dòng bảng thi hành» là số lấy mẫu của trợ lý, người kiểm chỉ xác nhận bốn hàng. Không kiểm được: số trigger, số tệp bài kiểm, cỡ bộ nhớ ngoài kho, việc dev.tourdao.vn không trả lời, và các nhận định đối chiếu Oracle, MWG, Anthropic (là nhận định, không phải số đo).

## Đối chiếu

- **Theo Oracle:** nguyên lý nào cũng soi bằng mã và lược đồ thật (mục 4, II.4, II.5); chỗ hở lớn nhất là bất biến «tiền là số nguyên» chưa nằm sát dữ liệu.
- **Theo MWG:** kiểm soát bằng thiết kế đã đạt ở mã; phần giấy tờ chưa có máy canh. Đúng quy mô: không đề xuất thêm tầng luật hay thủ tục nào; mọi việc ở mục 6 là nối, gỡ hoặc chuyển cho máy giữ.
- **Theo Anthropic:** tiêu chí lấy từ trang chính thức đọc ngày 08/12 (II.8); dữ kiện về công cụ ở `RANG_BUOC_NGOAI.md` mục 6 không bị hồ sơ này sửa.
- **Kernel 18:** hồ sơ không đổi tờ khai. Nêu các chỗ tờ khai cần sửa ở II.3 mục 7 để phiên thi công và chủ dự án xử lý.
- **Chọn:** giữ đường nâng bộ luật đã chọn ngày 01/12 và làm nó thành một bảng việc; không viết lại `CLAUDE.md`, chỉ gỡ câu cũ.
