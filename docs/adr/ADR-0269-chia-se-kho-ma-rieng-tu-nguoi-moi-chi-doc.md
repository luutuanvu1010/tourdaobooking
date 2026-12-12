# ADR-0269 — Chia sẻ kho mã cho người trong công ty: kho gốc riêng tư, người khác làm việc trên một bản sao, một cửa vào bản chính

- **Trạng thái:** **Đ1 accepted** 2026-12-12; **Đ2 được chủ thay bằng Đ2′** cùng ngày; **Đ4, Đ5 còn proposed** — AI soạn theo lời giao của chủ dự án trong phiên soạn, nguyên văn: *«tôi muốn chia sẻ dự án này trên Github cho người khác cùng công ty, giờ hãy nghiên cứu cách thức để chia sẻ đúng, đảm bảo (1) bảo mật , không bị sao chép bất hợp pháp , lộ bí mật phần mềm (2) Chỉ chia sẻ đủ mức tối thiểu để đảm bảo người khác vẫn có thể làm được, phát triển phần mềm, (3) Tôi vẫn kiểm soát được sự thay đổi, mỗi PR phải đạt tiêu chí mà hệ thống đã đặt ra, khớp với sơ đồ thiết kế, không đi chệch khỏi hướng cốt lõi (4) Tôi vẫn có bản sao lưu chuẩn, phù hợp»* và *«ok - vậy để công riêng tư, không kèm theo gói team có được không? chỉ thêm 2 người, cho soạn đề xuất chi tiết»*. **Lời quyết của chủ dự án**, gõ trong khung trò chuyện của phiên soạn ngày 12/12 sau khi đọc bản đề xuất, nguyên văn: *«ok, chuyển sang riêng tư, cho họ quyền đọc nhưng chép bản sao về máy của họ»*. Ghi nhận: chủ quyết Đ1 (kho riêng tư) và Đ2 (hai người chỉ đọc, làm việc trên bản sao của mình). AI hiểu vế «chép bản sao về máy của họ» là cách làm việc ở Đ2 và đã nói lại để chủ sửa nếu hiểu sai. Đ3 không cần lời riêng: giữ nguyên một cửa đang có, ba điều thêm chỉ siết cách phiên AI của chủ xử lý bản sửa của người khác. Chưa có lời cho Đ4 (tiền máy kiểm; chủ chọn bằng việc tự cài thẻ và hạn mức trên GitHub) và cho Đ5 cùng lời cho phép xây trên HC-5.19. AI không tự duyệt (Hiến pháp N3). Lúc ghi: chưa đổi cài đặt nào trên GitHub, chưa có dòng mã nào. **Chủ đổi cách chia sẻ, cũng ngày 12/12**, nguyên văn: *«tôi nghĩ thế này, tạo bản sao của dự án hiện tại và chia sẻ bản sao đó với những người khác trong công ty, thế là xong. họ làm gì thì làm»*. Ghi nhận: Đ2 được thay bằng Đ2′ (một bản sao dùng chung); Đ1 giữ nguyên. Các lựa chọn chi tiết trong Đ2′ (không kèm lịch sử, tắt máy kiểm, quyền ghi) là đề xuất của AI; chủ xác nhận bằng việc tự chạy các bước. **Chủ siết phạm vi bản sao, cũng ngày 12/12**: bản sao chỉ mang mã, không mang «phần hồn» (nguyên văn ở mục «Bổ sung 12/12»); Đ2′ viết lại thành chín điều, kèm luật lọc, công cụ và máy canh.
- **Loại:** việc lớn (quyền: ai đọc, ai ghi kho mã; tiền: phí máy kiểm; triển khai: cài đặt GitHub; luật: thay ý muốn «kho công khai» ghi ở ADR-0179). **Cửa:** hai chiều với cài đặt (đổi lại được trong vài phút); một chiều với thứ đã lộ (điều đã công khai trước ngày chuyển không thu hồi được).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1 (một ADR; ba câu hỏi bên dưới là ba phần của cùng quyết định này). Không cần trang ghép: không đụng bảng dùng chung hay bản đồ quyền của Nền tảng.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử theo lịch; `docs/quyen-hoan.json`). Lý do xin xây: Đ5 thêm một gói mã nguồn vào lần sao lưu đã có; không đổi phần dữ liệu, không làm tăng thứ có thể mất.
- **Sửa ADR cũ:** không đổi chữ nào. ADR-0179 ghi nhận «kho đang công khai — chủ xác nhận đó là ý muốn» và nêu ở phần mất «Kho phải còn công khai để Actions miễn phí»; ADR này thay ý muốn đó. Cơ chế kiểm của ADR-0179, ADR-0215, ADR-0261 giữ nguyên nếu chủ chọn 2a; chọn 2b thì cần một ADR riêng. ADR-0216 (xoá ảnh bằng chứng khỏi toàn bộ lịch sử kho; đã duyệt 16/11, chưa chạy) vẫn hiệu lực, không đổi; Đ6e nói nó nên đứng ở đâu trong thứ tự.
- **Kiểm độc lập:** một vòng, chỉ đọc, ngày 12/12. Đã sửa theo phát hiện: nhịp gần nhất tính trên bảy ngày chứ không phải tám, cách GitHub làm tròn phút, mô tả lịch sao lưu, quan hệ với ADR-0216, rủi ro chạy mã của bản sửa trên máy chủ dự án, đường «nhập ngay» của lệnh nhập, Google Sheet bảng giá.

## Bối cảnh (đo ngày 12/12/2026, toàn lệnh chỉ đọc)

**Kho hôm nay.** Kho `tourdaobooking` thuộc tài khoản tổ chức của công ty, gói miễn phí, một thành viên là chủ dự án. Kho đang công khai: người lạ đọc và tải được mã, toàn bộ lịch sử (trong đó có ảnh chụp màn hình cũ, khoảng 718 MB theo ADR-0216), sổ lỗ hổng đang mở (`docs/quyen-hoan.json`, hai mục mức HIGH) và vài dòng có số điện thoại, mã Google Sheet. Kho không có giấy phép. Bản chính không có luật bảo vệ phía GitHub; tổ chức chưa bắt buộc đăng nhập hai bước; quét bí mật đang tắt; kho không giữ bí mật nào của GitHub Actions; chưa ai tạo bản sao riêng (fork). GitHub chỉ giữ số liệu 14 ngày: 22 lượt xem trang kho từ 2 người, 2.515 lượt tải về không tách được người lạ khỏi máy kiểm. Tức là không biết được đã có ai chép kho hay chưa.

**Bộ kiểm tốn bao nhiêu.** Trong 30 ngày (12/11 → 11/12) có 199 lượt «Kiểm đủ bộ» (173 xanh, 24 đỏ, 2 huỷ; 51 lượt có chạy lại). GitHub tính tiền theo phút của từng việc, làm tròn lên. Tính trên 198 lượt đọc được: khoảng 25.500 phút tính tiền (22.900 phút chạy thật), trung bình 129 phút một lượt (trung vị 107), mỗi lượt 21 việc. Nhịp đang tăng: bảy ngày gần nhất (5/12 → 11/12, 67 lượt) tương đương khoảng 38.900 phút một tháng; bốn ngày gần nhất (8/12 → 11/12) tương đương khoảng 49.000 phút. 45 trong 199 lượt chỉ đổi tài liệu, luật cho AI hay bài kiểm (theo hàm `laTepTro` của `scripts/kiem-truoc-nhap.mjs`).

**GitHub cho gì ở từng gói** (đọc tài liệu chính thức của GitHub ngày 12/12/2026):

| Thứ cần | Kho riêng tư, gói miễn phí | Gói Team (4 USD một người một tháng) |
|---|---|---|
| Vai trò «chỉ đọc», «được ghi»; số người cộng tác | có, không giới hạn | có |
| Bắt buộc đăng nhập hai bước cho cả tổ chức | có | có |
| Luật bảo vệ bản chính, bắt buộc người duyệt, tệp khai chủ vùng mã (CODEOWNERS) | không (chỉ kho công khai mới có) | có |
| Tiền máy kiểm tặng mỗi tháng | 12 USD, tức 2.000 phút (0,006 USD một phút máy Linux chuẩn) | 18 USD, tức 3.000 phút |
| Quét bí mật tự động | không (sản phẩm trả tiền riêng) | mua thêm |
| Bản sao riêng (fork) của kho riêng tư | được nếu tổ chức bật; mặc định tắt | như bên |

Bản sao riêng của kho riêng tư: người chỉ có quyền đọc tạo được về tài khoản cá nhân và gửi bản sửa chờ nhập (PR) về kho gốc; bản sao không tự đổi thành công khai được; tự bị xoá khi người đó mất quyền ở kho gốc; chủ kho gốc vẫn đọc được mọi bản sao.

**Sao lưu hôm nay.** Dữ liệu đã có bản sao lưu mã hoá do chủ dự án chạy tay và đã diễn tập khôi phục đạt (3/12); lịch tự chạy hằng tuần đã cài 3/12 nhưng chưa có lần nào tự xuất được bản sao (`docs/SO-HANG-RAO.md`). Mã nguồn chỉ có hai bản: máy của chủ dự án và GitHub. Kho nặng khoảng 1,1 GB, phần lớn là ảnh cũ trong lịch sử; chưa bản phát hành nào được đặt nhãn phiên bản trong kho.

## Quyết định

**Đ1 — Kho chuyển sang riêng tư, không mua gói Team.** Thứ gói Team thêm (luật bảo vệ bản chính) được thay bằng Đ2′: không ai ngoài chủ dự án có quyền nào ở kho gốc. Chỉ chuyển sau khi câu 2 (tiền máy kiểm) đã chốt và đã cài xong; nếu không, phần miễn phí hết sau khoảng 15 lượt kiểm và lệnh nhập sẽ đứng.

**Đ2′ — Người khác chỉ làm việc trên một bản sao dùng chung, và bản sao chỉ mang mã, không mang «phần hồn»** (thay Đ2, theo hai lời của chủ ngày 12/12; lời thứ hai nguyên văn ở mục «Bổ sung 12/12» cuối tệp).

1. **Kho thứ hai**, riêng tư, cùng tổ chức (tên dự định `tourdaobooking-ban-sao`), là một lần lưu duy nhất, không kèm lịch sử. Hai người được mời vào đó với quyền ghi («Write») và muốn làm gì trong đó thì làm. Họ **không có quyền nào ở kho gốc**, kể cả đọc.
2. **Danh sách trắng.** Chỉ thứ cần để dựng, chạy và kiểm sản phẩm mới đi: mã máy chủ và giao diện, migration, bài kiểm của sản phẩm, công cụ dựng và thử ở máy, ba tệp mô tả dữ liệu do máy sinh. Mọi thứ khác ở lại, kể cả thư mục hay tài liệu thêm sau này.
3. **Phần ở lại** gồm năm nhóm: (a) bộ luật nền: `playbook/`, Hiến chương `docs/ARCHITECTURE.md`, tờ khai `docs/kernel-18.md`, ba khung đối chiếu ở `docs/Ref/`; (b) quyết định và lý do: `docs/adr/`, đặc tả, kế hoạch, báo cáo kiểm toán; (c) cách làm với AI: `CLAUDE.md` mọi cấp, `.claude/`, sổ hàng rào, sổ lỗ hổng, bài kiểm của các hàng rào đó; (d) vận hành: sổ bàn giao, lệnh nhập, lệnh phát hành, sao lưu, lượt kiểm GitHub, cấu hình bản Development và bản dùng thử; (e) bằng chứng và bản thiết kế giao diện.
4. **Một nguồn.** Danh sách cụ thể nằm ở `scripts/chia-se/luat-loc.mjs`; ADR này không chép lại. Thư mục `scripts/chia-se/` và máy canh của nó cũng ở lại.
5. **Số đo ngày 12/12** trên bản đang có ở GitHub (lần lưu `7fc2df85f`): 5.706 tệp, đi 2.598 tệp (37 MB), ở lại 3.108 tệp. Trên bản đã lọc: kiểm kiểu đạt, dựng giao diện đạt, 1.220 trên 1.254 tệp bài kiểm đi theo và xanh; 34 tệp bài kiểm ở lại vì chúng kiểm chính phần ở lại (ghi từng tên trong luật lọc).
6. **Bản sao nhận ba tệp riêng:** trang hướng dẫn một trang (README), bộ chạy bài kiểm gọn, và `package.json` đã bớt các lệnh nhập, phát hành.
7. **Máy kiểm của GitHub** trong bản sao được tắt, và bản sao không mang tệp lượt kiểm; người làm trong đó tự chạy kiểm ở máy mình.
8. **Làm mới và lấy về.** Bản sao đứng yên ở thời điểm chép. Làm mới: chủ chạy công cụ rồi tự đẩy vào nhánh `tu-ban-chinh` của bản sao. Lấy việc của họ về kho gốc: chủ quyết từng lần, đi đúng Đ3. Tệp của bản sao giống hệt tệp tương ứng ở kho gốc (trừ ba tệp riêng), nên thay đổi lấy về áp thẳng được.
9. **Điều không giấu được.** Mã tự nó cho thấy cách chia module, bảng và luật trong cơ sở dữ liệu. Ghi chú trong mã còn số hiệu quyết định (kiểu «ADR-0123», có ở hơn hai nghìn tệp) và số điều của Hiến chương (khoảng 370 dòng, thường kèm vài chữ ý chính); văn bản tương ứng không đi. Che các dòng đó bằng máy sẽ làm tệp của bản sao lệch tệp gốc và việc lấy về khó hơn; chưa làm.

**Đ2 — (đã thay bằng Đ2′ ngày 12/12; giữ lại để biết đã cân nhắc gì) Hai người mới chỉ có quyền đọc.** Mỗi người được mời riêng vào đúng kho này với vai trò «Read» (cộng tác viên ngoài tổ chức): không quản trị, không ghi. Không thêm họ làm thành viên tổ chức, vì thành viên mặc định đọc được mọi kho của tổ chức và tạo được kho mới. Tổ chức bật cho phép bản sao riêng của kho riêng tư. Cách họ làm việc: tạo bản sao riêng → chạy Nền tảng ở máy mình trên cơ sở dữ liệu thử (`npm run dev`, tệp mẫu `.dev.vars.example`, không cần khoá nào của bản chạy thật) → tự chạy `npm test`, `npm run typecheck`, và `npm run kiem-truoc-nhap` khi chạm mã → gửi bản sửa chờ nhập. Họ không nhận: quyền vào Cloudflare, khoá bí mật của bản chạy thật, nơi cất bản sao lưu, quyền trên Nền tảng ngoài vai trò công việc sẵn có.

**Đ3 — Một cửa vào bản chính, như hôm nay.** Thay đổi chỉ vào bản chính bằng lệnh `npm run day-len` do chủ dự án gõ; không bấm «Merge» trên GitHub, không mở đường thứ hai. Thay đổi lấy về từ bản sao (Đ2′) đi đúng đường của mọi thay đổi, thêm ba điều:

1. **Đọc trước khi chạy.** Trước khi chạy bất cứ lệnh nào trên bản sửa của người khác (kể cả cài gói, chạy bài kiểm, mở phiên AI trong thư mục đó), phiên của chủ đọc phần thay đổi ở những tệp chạy được ngay: `package.json`, `package-lock.json`, `.claude/`, `scripts/`, `.github/`. Lý do: máy của chủ dự án đang giữ đăng nhập GitHub, Cloudflare và mật khẩu sao lưu. Dựa vào kỷ luật.
2. **Kiểm trước, nhập sau.** Bản sửa của người khác luôn đi đường kiểm trước (chọn `c` ở lệnh nhập): lượt kiểm đủ bộ xanh trên đúng mã lần lưu rồi bản chính mới nhận. Không dùng đường «nhập ngay, kiểm sau» (chọn `n`, ADR-0261) cho bản sửa của người khác. Dựa vào kỷ luật.
3. **Việc lớn** vẫn phải có ADR hoặc đặc tả đã duyệt và người kiểm độc lập (`CLAUDE.md` §3).

«Khớp sơ đồ thiết kế, không chệch hướng» do các bài kiểm máy đã có giữ (ranh giới module, migration, bảng từ ngữ, khung giao diện, bất biến dữ liệu); ADR này không thêm bài kiểm mới. Việc làm trong bản sao không chạm kho gốc và không tự chạy lượt kiểm nào (cố ý: phút máy chỉ tốn khi chủ quyết nhập).

**Đ4 — Tiền máy kiểm: chờ chủ chọn ở câu 2.**

| | Cách | Tốn | Được, mất |
|---|---|---|---|
| **2a** (khuyến nghị) | Giữ nguyên cách kiểm, trả theo phút, đặt hạn mức chi mỗi tháng trên GitHub | Theo 30 ngày qua: khoảng 140 USD một tháng. Theo bảy ngày gần nhất: khoảng 220 USD. Theo bốn ngày gần nhất: khoảng 280 USD. Mỗi lần nhập thành công tốn khoảng 0,9 USD, tính cả lượt đỏ và lượt chạy lại đi kèm | Không đổi dòng mã nào, chuyển riêng tư được ngay. Nhập ít lần hơn thì tốn ít hơn. Chạm hạn mức thì lượt kiểm dừng và lệnh nhập không qua cho tới khi chủ nâng hạn mức |
| **2b** | Cổng kiểm về máy của chủ dự án (`npm run kiem-truoc-nhap`); GitHub chỉ kiểm đủ bộ định kỳ trong 2.000 phút miễn phí, khoảng 15 lượt một tháng | 0 đồng | Mỗi lần nhập chờ máy kiểm đủ bộ 40 đến 50 phút (theo lời ghi trong kịch bản, chưa đo lại), các lần nối đuôi nhau, trong khi nhịp hiện nay khoảng 6 lần nhập một ngày. Lượt kiểm không còn độc lập với máy đang thi công. Phải sửa lệnh nhập và lệnh phát hành: một ADR riêng thay phần tương ứng của ADR-0179, là việc lớn |
| **2c** | Máy kiểm riêng: máy công ty tự đặt, hoặc thuê nơi rẻ hơn GitHub | Chưa đo | GitHub không tính phút cho máy tự đặt. Thuê ngoài là thêm một bên thấy mã. Chưa xét kỹ; chỉ xét khi 2a quá đắt |

Hai cách giảm phí của 2a, làm sau, mỗi cách là một lần sửa tệp điều khiển việc kiểm cần chủ duyệt riêng: lượt chỉ đổi tài liệu thì GitHub chỉ chạy kiểm kiểu và `npm test` (đo trên 30 ngày qua: bớt khoảng 14 %); gom nhiều thay đổi nhỏ vào một lần nhập.

**Đ5 — Sao lưu mã nguồn.** Lần sao lưu đã có (`docs/KHOI-PHUC-DU-LIEU.md` mục 3) thêm một gói mã nguồn: toàn bộ kho kèm lịch sử và mọi nhánh (`git bundle --all`), mã hoá cùng mật khẩu, cất cùng nơi, giữ 4 gói gần nhất. Việc này phải sửa kịch bản sao lưu (tên gói và luật giữ riêng, như gói ảnh bàn giao) cùng bài kiểm của nó. Gói nặng khoảng 1,1 GB một bản, trong khi bản sao lưu dữ liệu hôm nay khoảng 2,5 MB; sau khi ADR-0216 chạy thì ước còn 0,3 đến 0,4 GB (chưa đo). Diễn tập: dựng lại kho từ gói ở một thư mục tạm, kiểm toàn vẹn, mã lần lưu của bản chính khớp GitHub. Sau đó mã có ba bản ở ba nơi: GitHub (bản chuẩn), máy của chủ dự án, nơi cất sao lưu. Nơi cất hiện là Google Drive của một tài khoản cá nhân, điều tài liệu khôi phục đã ghi là «còn hở»; ADR này không giải điều đó.

**Đ6 — Việc dọn một lần và thứ tự.** (a) Bật bắt buộc đăng nhập hai bước cho tổ chức; cất mã khôi phục của tài khoản chủ ở nơi an toàn. (b) Tắt chia sẻ công khai của Google Sheet nhân viên cũ (mã của Nền tảng không còn đọc Sheet này). (c) Thêm tệp ghi bản quyền ở gốc kho: mã thuộc Công ty TNHH Tour Đảo, là tài liệu nội bộ, không được sao chép hay chuyển ra ngoài. (d) Trước khi mời, mỗi người ký cam kết bảo mật và điều khoản quyền sở hữu phần mềm; văn bản do luật sư của công ty soạn, AI không soạn. (e) ADR này không thêm việc viết lại lịch sử nào. Việc xoá ảnh cũ khỏi lịch sử đã có ADR-0216; với Đ2′, người được mời không thấy lịch sử kho gốc, nên ADR-0216 không còn phải chạy trước khi mời; nó vẫn có ích cho cỡ kho và cỡ gói sao lưu (Đ5). (f) Google Sheet bảng giá dịch vụ vẫn phải mở để Nền tảng và bộ kiểm đọc; mã của Sheet này đã nằm trong kho công khai nhiều tháng, chuyển kho sang riêng tư không thu hồi được. ADR này không đổi Sheet; nếu bảng giá có cột cần giữ kín thì đổi sang Sheet mới là một việc riêng.

## Ba câu chờ chủ dự án

1. Đồng ý Đ1, Đ2, Đ3, Đ6 (kho riêng tư, hai người chỉ đọc, một cửa vào bản chính, các việc dọn)? **Đã trả lời 12/12:** chủ quyết Đ1; Đ2 được chủ thay bằng Đ2′ cùng ngày (xem dòng Trạng thái); các việc dọn ở Đ6 chủ tự làm theo trình tự bên dưới.
2. Tiền máy kiểm: 2a, 2b hay 2c? Chọn 2a thì hạn mức chi mỗi tháng là bao nhiêu (đề xuất 300 USD: đây là trần, không phải số sẽ tiêu, đặt trên nhịp cao nhất đã đo để lệnh nhập không đứng giữa tháng)?
3. Đồng ý Đ5 và cho phép xây trên HC-5.19, có ghi lý do?

Câu duyệt mẫu cho hai câu còn lại, nếu theo khuyến nghị: *«Duyệt ADR-0269 câu 2 chọn 2a, hạn mức 300 USD; câu 3 đồng ý, cho phép xây trên HC-5.19, có ghi lý do»*.

## Đối chiếu

- **Theo Oracle:** quyền là «ai × thao tác × phạm vi» do máy chủ quyết, không dựa vào lòng tin; mọi thay đổi đi qua một lệnh có kiểm và để lại dấu vết. Áp vào kho mã: quyền ở từng kho do GitHub giữ (Đ2′); một lệnh nhập có lượt kiểm gắn mã lần lưu (Đ3).
- **Theo MWG:** lõi tự xây, thứ phổ thông thì mua; từng bước nhỏ; sao chép nguyên lý, không sao chép quy mô. Phút máy kiểm là thứ phổ thông nên mua (2a); ba người thì không cần quy trình duyệt nhiều tầng hay gói tính tiền theo đầu người.
- **Theo Anthropic:** không chạm cách làm với AI; không sửa `CLAUDE.md`, hook hay trợ lý con.
- **Kernel 18:** không chạm dòng nào (kho mã không phải dữ liệu của Nền tảng); tờ khai không sửa.
- **Chọn:** kho gốc chỉ chủ dự án có quyền, người khác làm trên một bản sao, cộng một cửa nhập; chặn tại nguồn bằng thứ gói miễn phí đã có. Thêm đúng một thành phần là kho bản sao; điều nó chặn: người khác thấy lịch sử kho gốc hoặc chạm được kho gốc. Lệch đã biết: bản chính vẫn không có luật bảo vệ phía GitHub đối với chính chủ dự án, như hôm nay; lớp chặn nhầm vẫn là hook ở máy (`docs/SO-HANG-RAO.md`). Hai điều ở Đ3 (đọc trước khi chạy, kiểm trước nhập sau) mới chỉ dựa vào kỷ luật.

## Được và mất

- **Được:** người lạ thôi đọc được mã, lịch sử và sổ lỗ hổng; hai đồng nghiệp có chỗ làm việc riêng mà không có quyền nào ở kho gốc; phí kiểm chỉ phát sinh khi chủ quyết nhập; mã có bản thứ ba.
- **Mất, rủi ro còn lại:**
  - Phí hằng tháng (câu 2), và nhịp đang tăng.
  - Người đã có quyền đọc luôn chép được mã về máy mình; không công cụ nào chặn. Lớp chặn là cam kết đã ký (Đ6d). Dựa vào kỷ luật.
  - Hai người mới thấy toàn bộ mã sản phẩm tại lúc chép, cùng số hiệu quyết định và số điều luật trong ghi chú mã (Đ2′ điều 9). Họ không thấy lịch sử, tài liệu, sổ lỗ hổng, báo cáo kiểm toán.
  - Hai hàng rào quyền (mọi ô quyền được máy chủ hỏi, mọi đường ghi có hỏi quyền) không chạy được trong bản sao vì chúng đọc sổ lỗ hổng; lỗi loại này của người làm trong bản sao chỉ bị bắt khi chủ lấy việc về và chạy bộ kiểm ở kho gốc.
  - Bản sao đứng yên ở thời điểm chép và cũ dần so với kho gốc; việc họ làm trên mã cũ có thể vướng khi lấy về.
  - Mã trong bản sửa của người khác có thể chạy trên máy của chủ dự án trước khi được soát, nếu bỏ qua điều 1 của Đ3.
  - Bảng giá trên Google Sheet vẫn đọc được bằng mã Sheet đã lộ (Đ6f).
  - Kho riêng tư gói miễn phí không có quét bí mật tự động (hôm nay cũng đang tắt). Lớp chặn còn lại: `.gitignore`, hook cấm ghi tệp bí mật, và việc chủ soát bản sửa trước khi nhập.
  - Máy kiểm của bản sao tắt; người làm trong bản sao tự kiểm ở máy mình và không thấy kết quả lượt kiểm GitHub cho tới khi chủ lấy việc về và nhập.

## Đã cân nhắc, không chọn

- Giữ kho công khai để máy kiểm miễn phí: không đạt yêu cầu (1) của chủ.
- Mua gói Team cho ba người (12 USD một tháng) để hai người mới có quyền ghi kèm luật bảo vệ bản chính: thêm một đường vào bản chính và để người khác tiêu phút máy kiểm; gói này chỉ thêm 1.000 phút, không giải được phí ở câu 2. Xét lại khi có người thứ hai cần quyền ghi.
- Chuyển kho về tài khoản cá nhân có gói trả tiền: kho mã của công ty sẽ đứng tên một cá nhân.
- Cho hai người quyền đọc ở kho gốc và để mỗi người tự tạo bản sao riêng (Đ2 cũ): họ luôn thấy bản mới nhất và gửi bản sửa thẳng về kho gốc, nhưng thấy cả lịch sử và cần thêm hai cài đặt ở tổ chức. Chủ chọn một bản sao dùng chung vì gọn hơn.

## Không làm lần này

Luật bảo vệ bản chính và tệp CODEOWNERS; viết lại lịch sử ngoài điều ADR-0216 đã quyết; đổi Google Sheet bảng giá; tách kho để giấu bớt mã; cấp quyền Cloudflare cho người mới; đặt nhãn phiên bản cho từng bản phát hành; che số hiệu quyết định và số điều luật trong ghi chú mã của bản sao; tự động làm mới bản sao từ kho gốc; cho hai hàng rào quyền chạy trong bản sao.

## Tiêu chí nghiệm thu (viết trước khi làm, Hiến pháp P20)

1. Lệnh đọc chế độ kho trả «PRIVATE»; mở địa chỉ kho khi không đăng nhập thì nhận trang «không tìm thấy».
2. Kho gốc chỉ có chủ dự án trong danh sách người có quyền; một người được mời vào bản sao mở địa chỉ kho gốc thì nhận trang «không tìm thấy». Ghi ngày quan sát vào `docs/SO-HANG-RAO.md` (P16).
3. Bản sao: riêng tư, đúng một lần lưu (không lịch sử), máy kiểm tắt, hai người có quyền «Write», chỉ chủ dự án là quản trị. Trong bản sao không có tệp nào của phần ở lại: tìm `CLAUDE.md`, `playbook`, `docs/adr`, `kernel-18`, các tên cấm của luật lọc đều không ra; `npm ci`, kiểm kiểu, dựng giao diện và `npm test` chạy được trên một bản tải về từ chính kho bản sao.
4. Sau khi chuyển riêng tư, một lần `npm run day-len` thật theo đường kiểm trước (chọn `c`) chạy trọn: lượt kiểm chạy, xanh, bản chính nhận đúng mã đã kiểm.
5. Tổ chức báo «bắt buộc đăng nhập hai bước: bật».
6. Gói sao lưu có gói mã nguồn; diễn tập dựng lại đạt ba điều ở Đ5; ghi ngày vào `docs/SO-HANG-RAO.md`.
7. Sau một tháng: số tiền máy kiểm thật nằm trong hạn mức đã chọn; lệch thì báo chủ, không tự nới.

## Trình tự sau khi duyệt (chủ dự án tự làm phần cài đặt; AI chuẩn bị và kiểm)

1. Câu 2: cài thẻ và hạn mức (2a), hoặc thi công ADR riêng (2b).
2. Đ6a, Đ6b, Đ6d. Sửa địa chỉ kho cũ còn ghi trong `scripts/release-lib.mjs` (lệnh nhập đang chạy được nhờ GitHub tự chuyển hướng từ địa chỉ cũ).
3. Chuyển kho sang riêng tư; nghiệm thu điều 1, 4, 5.
4. AI chạy `node scripts/chia-se/tao-ban-sao.mjs` (lệnh chỉ tạo lần lưu ở máy và in lệnh đẩy); chủ tạo kho bản sao, tự đẩy lần lưu đó, tắt máy kiểm của bản sao, mời hai người với quyền ghi; nghiệm thu điều 2, 3.
5. Thi công Đ5 và Đ6c trên một bản sửa riêng (việc lớn: có người kiểm độc lập); nghiệm thu điều 6.

Lệnh cụ thể cho bước 3 và 4 do phiên thi công đưa lúc đó, sau khi kiểm lại cú pháp; ADR này không chép lệnh.

Kiểm thêm ngày 12/12 trước khi đưa các bước cho chủ (lệnh chỉ đọc và tài liệu GitHub): tài khoản không có thẻ thì GitHub chặn lượt kiểm ngay khi dùng hết phần tặng; hạn mức chi chỉ chặn khi đánh dấu ô «Stop usage when budget limit is reached», không đánh dấu thì chỉ gửi thư báo; muốn bắt buộc đăng nhập hai bước cho tổ chức thì tài khoản của chủ phải bật cho chính mình trước, và người được mời phải bật mới nhận được lời mời; cài đặt cấp tổ chức (đăng nhập hai bước, cho phép bản sao riêng) phải bật ở cấp tổ chức trước rồi mới tới cấp kho, và làm trên trang web vì công cụ dòng lệnh của chủ không có quyền quản trị tổ chức. Cho Đ2′: cách «tạo kho mới từ kho mẫu» của GitHub chép mọi tệp nên không dùng được nữa sau khi chủ siết phạm vi; thay bằng công cụ `scripts/chia-se/tao-ban-sao.mjs`. Lượt kiểm của GitHub vốn chạy trên bản lấy về chỉ có một lần lưu, nên bộ kiểm không cần lịch sử.

## Bổ sung 12/12: bản sao chỉ mang mã, không mang «phần hồn»

**Lời chủ dự án**, gõ trong khung trò chuyện của phiên soạn, nguyên văn: *«Đồng ý theo hướng này, tuy nhiên tôi yêu cầu bản sao ở mức độ chia sẻ tối thiểum tránh làm lộ bí mật,  tức không chia sẻ cái lõi như : trục mwg, hay 18 kernel để tránh mất đi bí mật . Tóm lại chia sẻ mã nguồn nhưng không chia sẻ phần hồn của nó, Bạn hiểu ý tôi không, hãy rà soát lại để cho tôi giải pháp chia sẻ cuối cùng.»*

**AI hiểu thế này** (đã nói lại với chủ): «phần hồn» là bộ khung tư duy đứng sau mã, tức thứ cho phép người khác dựng lại cách làm chứ không chỉ đọc sản phẩm: bộ luật nền, ba khung đối chiếu, tờ khai, các quyết định cùng lý do, cách làm với AI, cách vận hành. Mã sản phẩm thì đi.

**Cách rà.** (1) Kiểm kê 5.700 tệp theo thư mục. (2) Dựng thử bản đã lọc ở thư mục nháp, chạy kiểm kiểu, dựng giao diện, và chạy TỪNG tệp bài kiểm: bài nào đỏ vì thiếu tệp ở lại thì xét từng bài (34 bài, đều thuộc phần ở lại hoặc có một ca dựa vào phần ở lại). (3) Quét tên của bộ khung trong phần đi. (4) Viết luật lọc, công cụ và máy canh; thử phá máy canh và công cụ (bảy phép đột biến, đều bị chặn; ghi ở `docs/SO-HANG-RAO.md`).

**Hai lỗi thật máy canh bắt được ngay lần chạy đầu:** trang mô tả «sổ vàng» (`golden/README.md`) có tên bộ khung, nay ở lại; lệnh dựng giao diện gọi `scripts/in-phien-ban.mjs`, bản lọc nháp bỏ tệp này nên số phiên bản bị dựng thành rỗng mà không báo lỗi, nay tệp đi theo.

**Thay đổi so với Đ2′ bản đầu.** Không dùng «kho mẫu» của GitHub. Tiêu chí nghiệm thu 3 và bước 4 của trình tự đã sửa theo. ADR-0216 vẫn không cần chạy trước khi mời.

## Nguồn số liệu

- Chế độ kho, cài đặt tổ chức, luật bảo vệ, lượt xem: `gh repo view`, `gh api` ngày 12/12/2026.
- Phút máy: `gh api …/actions/runs` và `…/runs/<mã>/jobs` (tính cả các lần chạy lại), cộng thời gian từng việc, làm tròn lên từng việc; lượt «chỉ đổi tài liệu» tính bằng `git diff` giữa hai lượt xanh liền nhau. Người kiểm độc lập tự tính lại và đối chiếu ba lượt với GitHub: khớp.
- Điều kiện gói: các trang «GitHub's plans», «About rulesets», «About protected branches», «GitHub Actions billing», «Actions runner pricing» (câu về làm tròn lên từng việc), «About permissions and visibility of forks», «About secret scanning» của tài liệu GitHub và trang giá.
- Chưa kiểm: tên chính xác của mục «Actions» trên màn hình đặt hạn mức chi và việc lượt kiểm có dừng đúng khi chạm hạn mức (mới đọc tài liệu, chưa thấy trên màn hình thật); người được mời riêng vào một kho (không phải thành viên tổ chức) có tạo được bản sao riêng không, điều nghiệm thu 3 sẽ trả lời; Google Sheet nhân viên cũ hôm nay còn mở công khai không (lần kiểm gần nhất 15/11: còn); thời gian thật của một lần kiểm đủ bộ ở máy (2b).
