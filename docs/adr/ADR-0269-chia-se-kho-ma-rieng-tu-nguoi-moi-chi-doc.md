# ADR-0269 — Chia sẻ kho mã cho người trong công ty: kho riêng tư, người mới chỉ được đọc, một cửa vào bản chính

- **Trạng thái:** **proposed** 2026-12-12 — AI soạn theo lời giao của chủ dự án trong phiên soạn, nguyên văn: *«tôi muốn chia sẻ dự án này trên Github cho người khác cùng công ty, giờ hãy nghiên cứu cách thức để chia sẻ đúng, đảm bảo (1) bảo mật , không bị sao chép bất hợp pháp , lộ bí mật phần mềm (2) Chỉ chia sẻ đủ mức tối thiểu để đảm bảo người khác vẫn có thể làm được, phát triển phần mềm, (3) Tôi vẫn kiểm soát được sự thay đổi, mỗi PR phải đạt tiêu chí mà hệ thống đã đặt ra, khớp với sơ đồ thiết kế, không đi chệch khỏi hướng cốt lõi (4) Tôi vẫn có bản sao lưu chuẩn, phù hợp»* và *«ok - vậy để công riêng tư, không kèm theo gói team có được không? chỉ thêm 2 người, cho soạn đề xuất chi tiết»*. Chưa có lời duyệt; AI không tự duyệt (Hiến pháp N3). Chưa đổi cài đặt nào trên GitHub, chưa có dòng mã nào.
- **Loại:** việc lớn (quyền: ai đọc, ai ghi kho mã; tiền: phí máy kiểm; triển khai: cài đặt GitHub; luật: thay ý muốn «kho công khai» ghi ở ADR-0179). **Cửa:** hai chiều với cài đặt (đổi lại được trong vài phút); một chiều với thứ đã lộ (điều đã công khai trước ngày chuyển không thu hồi được).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử theo lịch; `docs/quyen-hoan.json`). Lý do xin xây: Đ5 chỉ THÊM một gói mã nguồn vào lần sao lưu hằng tuần đã có; không đổi phần dữ liệu, không làm tăng thứ có thể mất.
- **Sửa ADR cũ:** không đổi chữ nào. ADR-0179 ghi nhận «kho đang công khai — chủ xác nhận đó là ý muốn» và nêu ở phần mất «Kho phải còn công khai để Actions miễn phí»; ADR này thay ý muốn đó. Cơ chế kiểm của ADR-0179 và ADR-0215 giữ nguyên nếu chủ chọn 2a; chọn 2b thì cần một ADR riêng.

## Bối cảnh (đo ngày 12/12/2026, toàn lệnh chỉ đọc)

**Kho hôm nay.** Kho `tourdaobooking` thuộc tài khoản tổ chức của công ty, gói miễn phí, một thành viên là chủ dự án. Kho đang công khai: người lạ đọc và tải được mã, toàn bộ lịch sử, sổ lỗ hổng đang mở (`docs/quyen-hoan.json`, hai mục mức HIGH) và vài dòng có số điện thoại, mã Google Sheet. Kho không có giấy phép. Bản chính không có luật bảo vệ phía GitHub; tổ chức chưa bắt buộc đăng nhập hai bước; quét bí mật đang tắt; chưa ai tạo bản sao riêng (fork). GitHub chỉ giữ số liệu 14 ngày: 22 lượt xem trang kho từ 2 người; 2.515 lượt tải về phần lớn là máy kiểm của GitHub nên không tách được người lạ. Tức là không biết được đã có ai chép kho hay chưa.

**Bộ kiểm tốn bao nhiêu.** Trong 30 ngày (12/11 → 11/12) có 199 lượt «Kiểm đủ bộ» (173 xanh, 24 đỏ, 2 huỷ; 51 lượt có chạy lại). Tính trên 198 lượt đọc được: khoảng 22.900 phút máy, hay 25.500 phút nếu GitHub làm tròn lên từng việc (cách làm tròn chưa kiểm). Một lượt trung vị 96 phút máy, 21 việc. Tám ngày gần nhất (5/12 → 11/12, 67 lượt) nhịp cao hơn: quy ra 30.800 đến 34.000 phút một tháng. 45 trong 199 lượt chỉ đổi tài liệu, luật cho AI hay bài kiểm (theo hàm `laTepTro` của `scripts/kiem-truoc-nhap.mjs`).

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

**Sao lưu hôm nay.** Dữ liệu đã có sao lưu mã hoá hằng tuần và đã diễn tập khôi phục đạt (3/12). Mã nguồn chỉ có hai bản: máy của chủ dự án và GitHub. Kho nặng khoảng 1,1 GB; chưa bản phát hành nào được đặt nhãn phiên bản trong kho.

## Quyết định

**Đ1 — Kho chuyển sang riêng tư, không mua gói Team.** Thứ gói Team thêm (luật bảo vệ bản chính) được thay bằng Đ2: không ai ngoài chủ dự án có quyền ghi. Chỉ chuyển sau khi câu 2 (tiền máy kiểm) đã chốt và đã cài xong; nếu không, phần miễn phí hết sau khoảng 18 lượt kiểm và lệnh nhập sẽ đứng.

**Đ2 — Hai người mới chỉ có quyền đọc.** Mỗi người được mời vào đúng kho này với vai trò «Read»: không quản trị, không ghi. Tổ chức bật cho phép bản sao riêng của kho riêng tư. Cách họ làm việc: tạo bản sao riêng → chạy Nền tảng ở máy mình trên cơ sở dữ liệu thử (`npm run dev`, tệp mẫu `.dev.vars.example`, không cần khoá nào của bản chạy thật) → tự chạy `npm test`, `npm run typecheck`, và `npm run kiem-truoc-nhap` khi chạm mã → gửi bản sửa chờ nhập. Họ không nhận: quyền vào Cloudflare, khoá bí mật của bản chạy thật, nơi cất bản sao lưu, quyền trên Nền tảng ngoài vai trò công việc sẵn có.

**Đ3 — Một cửa vào bản chính, như hôm nay.** Thay đổi chỉ vào bản chính bằng lệnh `npm run day-len` do chủ dự án gõ; không bấm «Merge» trên GitHub, không mở đường thứ hai. Bản sửa của người khác đi đúng đường của mọi thay đổi: phiên AI của chủ lấy bản sửa về một bản làm việc riêng; việc lớn phải có ADR hoặc đặc tả đã duyệt và người kiểm độc lập (`CLAUDE.md` §3); lượt kiểm đủ bộ xanh trên đúng mã lần lưu; chủ gõ lệnh. «Khớp sơ đồ thiết kế, không chệch hướng» do các bài kiểm máy đã có giữ (ranh giới module, migration, bảng từ ngữ, khung giao diện, bất biến dữ liệu); ADR này không thêm bài kiểm mới. Bản sửa gửi từ bản sao riêng không tự chạy lượt kiểm ở kho gốc (cố ý: phút máy chỉ tốn khi chủ quyết nhập).

**Đ4 — Tiền máy kiểm: chờ chủ chọn ở câu 2.**

| | Cách | Tốn | Được, mất |
|---|---|---|---|
| **2a** (khuyến nghị) | Giữ nguyên cách kiểm, trả theo phút, đặt hạn mức chi mỗi tháng trên GitHub | Theo nhịp 30 ngày qua: 125 đến 140 USD một tháng. Theo nhịp tám ngày gần nhất: 170 đến 190 USD. Mỗi lượt kiểm khoảng 0,6 USD | Không đổi dòng mã nào, chuyển riêng tư được ngay. Chạm hạn mức thì lượt kiểm dừng và lệnh nhập không qua cho tới khi chủ nâng hạn mức |
| **2b** | Cổng kiểm về máy của chủ dự án (`npm run kiem-truoc-nhap`); GitHub chỉ kiểm đủ bộ định kỳ trong 2.000 phút miễn phí, khoảng 18 lượt một tháng | 0 đồng | Mỗi lần nhập chờ máy kiểm đủ bộ 40 đến 50 phút, các lần nối đuôi nhau, trong khi nhịp hiện nay khoảng 6 lần nhập một ngày. Lượt kiểm không còn độc lập với máy đang thi công. Phải sửa lệnh nhập và lệnh phát hành: một ADR riêng thay phần tương ứng của ADR-0179, là việc lớn |
| **2c** | Máy kiểm riêng: máy công ty tự đặt, hoặc thuê nơi rẻ hơn GitHub | Chưa đo | GitHub không tính phút cho máy tự đặt. Thuê ngoài là thêm một bên thấy mã. Chưa xét kỹ; chỉ xét khi 2a quá đắt |

Hai cách giảm phí của 2a, làm sau, mỗi cách là một lần sửa tệp điều khiển việc kiểm cần chủ duyệt riêng: lượt chỉ đổi tài liệu thì GitHub chỉ chạy kiểm kiểu và `npm test` (đo trên 30 ngày qua: bớt khoảng 14 %); gom nhiều thay đổi nhỏ vào một lần nhập.

**Đ5 — Sao lưu mã nguồn.** Lần sao lưu hằng tuần đã có (`docs/KHOI-PHUC-DU-LIEU.md` mục 3) thêm một gói mã nguồn: toàn bộ kho kèm lịch sử và mọi nhánh (`git bundle --all`), mã hoá cùng mật khẩu, cất cùng nơi, giữ 4 gói gần nhất. Diễn tập: dựng lại kho từ gói ở một thư mục tạm, kiểm toàn vẹn, mã lần lưu của bản chính khớp GitHub. Sau đó mã có ba bản ở ba nơi: GitHub (bản chuẩn), máy của chủ dự án, nơi cất sao lưu.

**Đ6 — Việc dọn một lần, không cần viết mã.** (a) Bật bắt buộc đăng nhập hai bước cho tổ chức; cất mã khôi phục của tài khoản chủ ở nơi an toàn. (b) Tắt chia sẻ công khai của Google Sheet nhân viên cũ (mã của Nền tảng không còn đọc Sheet này). (c) Thêm tệp ghi bản quyền ở gốc kho: mã thuộc Công ty TNHH Tour Đảo, là tài liệu nội bộ, không được sao chép hay chuyển ra ngoài. (d) Trước khi mời, mỗi người ký cam kết bảo mật và điều khoản quyền sở hữu phần mềm; văn bản do luật sư của công ty soạn, AI không soạn. (e) Không viết lại lịch sử kho: thứ đã công khai nhiều tháng coi như đã lộ, và viết lại sẽ làm sai mọi mã lần lưu mà sổ bàn giao đang trỏ tới.

## Ba câu chờ chủ dự án

1. Đồng ý Đ1, Đ2, Đ3, Đ6 (kho riêng tư, hai người chỉ đọc, một cửa vào bản chính, các việc dọn)?
2. Tiền máy kiểm: 2a, 2b hay 2c? Chọn 2a thì hạn mức chi mỗi tháng là bao nhiêu (đề xuất 200 USD: đây là trần, không phải số sẽ tiêu, đặt trên nhịp cao nhất đã đo để lệnh nhập không đứng giữa tháng)?
3. Đồng ý Đ5 và cho phép xây trên HC-5.19, có ghi lý do?

Câu duyệt mẫu nếu theo khuyến nghị: *«Duyệt ADR-0269; câu 2 chọn 2a, hạn mức 200 USD; cho phép xây trên HC-5.19, có ghi lý do»*.

## Đối chiếu

- **Theo Oracle:** quyền là «ai × thao tác × phạm vi» do máy chủ quyết, không dựa vào lòng tin; mọi thay đổi đi qua một lệnh có kiểm và để lại dấu vết. Áp vào kho mã: quyền đọc, ghi do GitHub giữ (Đ2); một lệnh nhập có lượt kiểm gắn mã lần lưu (Đ3).
- **Theo MWG:** lõi tự xây, thứ phổ thông thì mua; từng bước nhỏ; sao chép nguyên lý, không sao chép quy mô. Phút máy kiểm là thứ phổ thông nên mua (2a); ba người thì không cần quy trình duyệt nhiều tầng hay gói tính tiền theo đầu người.
- **Theo Anthropic:** không chạm cách làm với AI; không sửa `CLAUDE.md`, hook hay trợ lý con.
- **Kernel 18:** không chạm dòng nào (kho mã không phải dữ liệu của Nền tảng); tờ khai không sửa.
- **Chọn:** quyền đọc cộng một cửa nhập, vì chặn tại nguồn bằng thứ gói miễn phí đã có và không thêm thành phần nào. Lệch đã biết: bản chính vẫn không có luật bảo vệ phía GitHub đối với chính chủ dự án, như hôm nay; lớp chặn nhầm vẫn là hook ở máy (`docs/SO-HANG-RAO.md`).

## Được và mất

- **Được:** người lạ thôi đọc được mã, lịch sử và sổ lỗ hổng; hai đồng nghiệp làm được việc mà không ghi được vào kho; phí kiểm chỉ phát sinh khi chủ quyết nhập; mã có bản thứ ba.
- **Mất, rủi ro còn lại:**
  - Phí hằng tháng (câu 2).
  - Người đã có quyền đọc luôn chép được mã về máy mình; không công cụ nào chặn. Lớp chặn là cam kết đã ký (Đ6d). Dựa vào kỷ luật.
  - Hai người mới thấy cả lịch sử kho, trong đó có vài dòng số điện thoại và mã Sheet.
  - Kho riêng tư gói miễn phí không có quét bí mật tự động (hôm nay cũng đang tắt). Lớp chặn còn lại: `.gitignore`, hook cấm ghi tệp bí mật, và việc chủ soát bản sửa trước khi nhập.
  - Người gửi bản sửa không thấy kết quả lượt kiểm GitHub cho tới khi chủ nhập; họ tự kiểm ở máy mình.

## Đã cân nhắc, không chọn

- Giữ kho công khai để máy kiểm miễn phí: không đạt yêu cầu (1) của chủ.
- Mua gói Team cho ba người (12 USD một tháng) để hai người mới có quyền ghi kèm luật bảo vệ bản chính: thêm một đường vào bản chính và để người khác tiêu phút máy kiểm; gói này chỉ thêm 1.000 phút, không giải được phí ở câu 2. Xét lại khi có người thứ hai cần quyền ghi.
- Chuyển kho về tài khoản cá nhân có gói trả tiền: kho mã của công ty sẽ đứng tên một cá nhân.

## Không làm lần này

Luật bảo vệ bản chính và tệp CODEOWNERS; viết lại lịch sử; tách kho để giấu bớt mã; cấp quyền Cloudflare cho người mới; đặt nhãn phiên bản cho từng bản phát hành; trang hướng dẫn cho người mới (một trang, viết sau khi ADR được duyệt).

## Tiêu chí nghiệm thu (viết trước khi làm, Hiến pháp P20)

1. Lệnh đọc chế độ kho trả «PRIVATE»; mở địa chỉ kho khi không đăng nhập thì nhận trang «không tìm thấy».
2. Một tài khoản chỉ có quyền đọc thử đẩy thẳng vào bản chính và vào nhánh chờ kiểm: GitHub từ chối cả hai. Ghi ngày quan sát vào `docs/SO-HANG-RAO.md` (P16).
3. Cũng tài khoản đó tạo được bản sao riêng và gửi được một bản sửa chờ nhập; không lượt kiểm nào tự chạy ở kho gốc vì bản sửa đó.
4. Sau khi chuyển riêng tư, một lần `npm run day-len` thật chạy trọn: lượt kiểm chạy, xanh, bản chính nhận đúng mã đã kiểm.
5. Tổ chức báo «bắt buộc đăng nhập hai bước: bật».
6. Gói sao lưu tuần có gói mã nguồn; diễn tập dựng lại đạt ba điều ở Đ5; ghi ngày vào `docs/SO-HANG-RAO.md`.
7. Sau một tháng: số tiền máy kiểm thật nằm trong hạn mức đã chọn; lệch thì báo chủ, không tự nới.

## Trình tự sau khi duyệt (chủ dự án tự làm phần cài đặt; AI chuẩn bị và kiểm)

1. Câu 2: cài thẻ và hạn mức (2a), hoặc thi công ADR riêng (2b).
2. Đ6a, Đ6b, Đ6d.
3. Chuyển kho sang riêng tư; nghiệm thu điều 1, 4, 5.
4. Bật bản sao riêng, mời người thứ nhất với quyền đọc; nghiệm thu điều 2, 3; rồi mời người thứ hai.
5. Thi công Đ5 và Đ6c trên một bản sửa riêng (việc lớn: có người kiểm độc lập); nghiệm thu điều 6.

Lệnh cụ thể cho bước 3 và 4 do phiên thi công đưa lúc đó, sau khi kiểm lại cú pháp; ADR này không chép lệnh.

## Nguồn số liệu

- Chế độ kho, cài đặt tổ chức, luật bảo vệ, lượt xem: `gh repo view`, `gh api` ngày 12/12/2026.
- Phút máy: `gh api …/actions/runs` và `…/runs/<mã>/jobs` (tính cả các lần chạy lại), cộng thời gian từng việc; lượt «chỉ đổi tài liệu» tính bằng `git diff` giữa hai lượt xanh liền nhau.
- Điều kiện gói: các trang «GitHub's plans», «About rulesets», «About protected branches», «GitHub Actions billing», «About permissions and visibility of forks», «About secret scanning» của tài liệu GitHub và trang giá.
- Chưa kiểm: GitHub có làm tròn lên từng việc không; màn hình đặt thẻ và hạn mức chi; người được mời riêng vào một kho (không phải thành viên tổ chức) có tạo được bản sao riêng không, điều nghiệm thu 3 sẽ trả lời; Google Sheet nhân viên cũ hôm nay còn mở công khai không (lần kiểm gần nhất 15/11: còn).
