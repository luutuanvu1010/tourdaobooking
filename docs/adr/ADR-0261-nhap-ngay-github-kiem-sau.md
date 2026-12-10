# ADR-0261 — Nhập ngay, GitHub kiểm sau ở nền

- **Trạng thái:** **accepted** 2026-12-10. Chủ dự án gõ trong khung trò chuyện của phiên thi công, nguyên văn: *«Duyệt ADR-0260 và ADR-0261»*. AI chỉ ghi lại dòng này. Diễn biến trước câu duyệt: chủ dự án nêu trong phiên thi công: «mỗi lần chuẩn bị triển khai, đẩy lên thì phải chờ GitHub kiểm tới 10 phút… tôi thấy không cần thiết, nghiên cứu loại bỏ luôn», rồi chọn hướng «Đi ngay, kiểm sau» trong ba hướng AI đưa. Câu chọn đến từ nút trả lời, nên chưa coi là lời duyệt: ADR này có hiệu lực khi chủ gõ «Duyệt ADR-0261» trong khung trò chuyện. AI soạn, không tự duyệt (Hiến pháp N3, N9).
- **Thay một phần:** ADR-0179 Đ2.1 («kiểm xong mới đẩy `main`») và Đ2.2 (`trien-khai` chỉ nhận lượt kiểm đã xong, xanh); ADR-0215 Đ2.1 (câu chọn ba lựa chọn). Chỉ thay cho lần nhập đủ điều kiện ở Đ1; mọi lần khác giữ nguyên hai ADR đó.
- **Liên quan:** ADR-0260 (cùng ngày): tệp «chỉ liệt kê» không cản nhập ngay; đổi luật thật hay bộ máy kiểm thì cản.
- **Kernel 18:** không chạm dòng nào của tờ khai (cách phát hành, không phải dữ liệu, quyền hay tiền của Nền tảng).

## Bối cảnh

Từ ADR-0179, mỗi lần nhập phải chờ GitHub chạy đủ bộ kiểm rồi mới đẩy lên bản chính. Số đo 150 lượt kiểm từ 16/11 đến 10/12:

- 126 lượt xanh, 21 lượt đỏ, 2 lượt bị huỷ, 1 đang chạy: khoảng một phần bảy số lượt bị chặn.
- Lượt xanh mất 7,5 phút (ở giữa), nhanh nhất 4,8 phút, lâu nhất 17,7 phút.
- 40 lượt phải chạy lại, nên trong số đỏ có đỏ giả. Chưa phân loại được bao nhiêu lượt đỏ là lỗi thật.

Hai điều làm khoảng chờ này bớt giá trị vào lúc này: dữ liệu trên bản chạy thật còn là dữ liệu thử (ghi chú 5/12), và AI đã chạy bộ kiểm trên máy trước khi giao lệnh nhập cho chủ. Điều còn giá trị: GitHub là bằng chứng độc lập, không phải lời AI tự khai (N8).

## Quyết định

**Đ1. Thêm lựa chọn `n` = nhập ngay** vào câu chọn của `npm run day-len`. Lệnh chỉ mời `n` khi lần nhập này đủ cả ba điều:

1. Không có migration mới.
2. Không đổi bộ máy kiểm, không bỏ câu kiểm dữ liệu (không có khối «ĐỔI QUY TRÌNH KIỂM»).
3. Không đổi tệp luật (không có khối «TỆP LUẬT ĐÃ ĐỔI»).

Thiếu một điều thì lệnh nói lý do và chỉ còn `c/x/k` như cũ.

**Đ2. Chọn `n` thì:**

1. Lệnh xem lượt kiểm của bản chính hiện tại. Lượt đó đã xong mà không xanh, hoặc bản ghi của nó có số liệu lạ, hoặc không đọc được: dừng, chưa đẩy gì, chủ chạy lại và chọn `c`. Đang chạy hoặc chưa có lượt: đi tiếp.
2. Đẩy mã lên nhánh chờ kiểm (GitHub bắt đầu kiểm đủ bộ như cũ), ghi bản ghi kết luận với kết quả «đang kiểm», rồi đẩy đúng mã đó lên bản chính ngay.
3. Khởi chạy **bộ theo dõi nền** (`scripts/theo-doi-kiem.mjs`, sống tiếp khi đóng Terminal). Bộ này chờ lượt kiểm; đỏ thì tự chạy lại phần đỏ đúng một lần; xanh thì so số tệp, số bài, số kịch bản với lượt xanh của bản chính trước; rồi ghi kết quả vào bản ghi và báo bằng thông báo trên máy, xanh hay đỏ đều báo.

**Đ3. `npm run trien-khai` với một bản nhập ngay:**

1. Không còn migration nào chờ áp, lượt kiểm chưa xong: **cho triển khai**, bảng tóm tắt ghi rõ «ĐANG CHẠY ở nền». «Chưa xong» có hạn, tính từ giờ nhập: GitHub chưa có kết quả kiểm nào thì chỉ được trong **10 phút** đầu; lượt kiểm còn chạy thì tối đa **2 giờ**. Quá hạn thì dừng (quy trình kiểm không chạy, hoặc bị kẹt).
2. Lượt kiểm đã có một phần đỏ (kể cả bị huỷ, hết giờ), bản ghi có số liệu lạ, hoặc bộ theo dõi đã ghi đỏ mà lượt đang chạy lại: **dừng**.
3. Còn migration chờ áp: **phải xong và xanh** như ADR-0179 (thay đổi dữ liệu đã áp thì khó rút lại), **và** bộ theo dõi nền đã ghi kết luận xanh, vì nó là bên so số bài kiểm với bản chính trước. Bộ theo dõi chưa xong hoặc đã chết thì dừng; lời dừng đưa sẵn lệnh chạy lại nó.

**Đ4. Bản chính đỏ thì lần kế tiếp chờ xanh.** Theo Đ2.1, bản sửa cho một lượt đỏ luôn đi qua `c` hoặc `x`, tức là được kiểm xanh rồi mới lên.

**Đ5. Công tắc.** Hằng `CHO_PHEP_DI_NGAY` ở `scripts/release-lib.mjs`. Đổi thành `false` thì chỉ còn luồng chờ xanh. Tệp đó là bộ máy kiểm nên đổi công tắc thì lệnh nhập đòi lý do. **Khi Nền tảng có khách thật, nên tắt công tắc này**; việc tắt do chủ quyết.

## Đối chiếu

- **Oracle (lệnh và dấu vết; luật sát dữ liệu):** thay đổi được ghi nhận ngay, kiểm soát chạy sau và để lại dấu vết (bản ghi, thông báo). Điều không rút lại được (thay đổi cấu trúc dữ liệu) thì kiểm trước. ADR này giữ đúng ranh đó ở Đ1.1 và Đ3.3.
- **MWG (từng bước nhỏ, đúng quy mô):** nhiều lần nhập nhỏ mỗi ngày, mỗi lần chờ 8 phút là thủ tục nặng so với một người cùng AI. Cùng nguyên lý với «đăng ký dùng ngay, hậu kiểm sau» chủ đã chọn 10/12 (ADR-0257).
- **Anthropic (cách làm với AI):** AI không tự viết, tự kiểm, tự duyệt, tự triển khai. Phần này không đổi: GitHub vẫn kiểm đủ bộ mọi lần, chủ vẫn là người gõ hai lệnh. Điều đổi là thứ tự: kiểm độc lập đến sau lần nhập vài phút.
- **Chọn:** kiểm sau cho lần nhập thường, kiểm trước cho thay đổi dữ liệu, luật và bộ máy kiểm. Không chọn «bỏ hẳn kiểm trên GitHub» vì khi đó chỉ còn lời AI tự khai.

## Hệ quả

- **Được:** lần nhập thường xong trong khoảng một phút; triển khai được ngay sau đó.
- **Mất, nói thẳng:**
  - Bản chính trên GitHub có thể mang lỗi trong lúc chờ kết quả (khoảng 8 phút, lâu hơn nếu máy ngủ hoặc mất mạng). Các bản làm việc riêng lấy bản chính trong lúc đó sẽ mang theo lỗi.
  - Bản chạy thật có thể nhận một bản mà sau đó lượt kiểm báo đỏ. Cách lùi: `wrangler rollback` (chủ chạy), hoặc nhập bản sửa.
  - Số bài kiểm giảm không còn chặn trước khi nhập; bộ theo dõi nền báo sau, và chặn lần triển khai của đúng bản đó nếu chưa triển khai.
  - Bộ theo dõi nền chạy trên máy chủ dự án: máy tắt hẳn giữa chừng thì không có thông báo. Khi đó `trien-khai` vẫn đọc thẳng GitHub và dừng nếu đã đỏ; chủ chạy lại bộ theo dõi bằng `npm run theo-doi-kiem`.
  - Bộ theo dõi nền cập nhật bản ghi kết luận mà không có người gõ. Nó chỉ cập nhật bản ghi nhập ngay đã có do lệnh nhập tạo, chỉ ghi điều GitHub trả về, và lấy mốc so từ chính bản ghi đó (không nhận mốc do người gọi đưa). AI không tự chạy được nó: bộ chặn lệnh và danh sách cấm đã thêm `theo-doi-kiem`.
  - Trong 10 phút đầu sau khi nhập, lệnh triển khai cho đi cả khi GitHub chưa có kết quả kiểm nào. Đã có vài phần xong mà việc gom chưa xuất hiện thì tính là «còn chạy», hạn 2 giờ.
  - Bộ theo dõi đã ghi đỏ, sau đó chủ chạy lại lượt kiểm và mọi phần xanh, không còn migration chờ áp: lệnh triển khai cho đi theo kết quả trên GitHub, dù số bài chưa được so lại.
  - Nhập ngay nhiều lần liền nhau khi lượt trước còn chạy thì chồng lên nhau được. Nếu lượt trước rồi đỏ, bản sau không có lượt xanh để so số bài nên bị ghi đỏ, và lần nhập kế tiếp phải đi qua `c`.
  - Không còn migration chờ áp thì số bài kiểm chỉ được so sau khi đã triển khai.
- Đây là **nới hàng rào** của ADR-0179 (Hiến pháp Điều 9.4): chỉ có hiệu lực khi chủ duyệt.

## Tiêu chí nghiệm thu (P20)

Bài ở `src/release-lib.test.ts`, nhóm «ADR-0261»:

1. Đủ điều kiện, chọn `n`: đẩy nhánh chờ kiểm rồi đẩy bản chính, không chờ; bản ghi «đang kiểm»; giao bộ theo dõi đúng hai mã.
2. Có migration mới, đổi bộ máy kiểm, hoặc đổi tệp luật: không mời `n`; gõ `n` thì dừng, không đẩy gì.
3. Bản chính hiện tại đỏ, bị huỷ, có số liệu lạ, hoặc không đọc được: `n` bị từ chối, không đẩy gì.
4. Đủ điều kiện nhưng chọn `c`: đúng luồng cũ.
5. Bộ theo dõi: xanh ghi xanh; đỏ thì chạy lại một lần, vẫn đỏ ghi đỏ kèm tên bài; số bài giảm ghi đỏ; không đọc được thì không bao giờ ghi xanh.
6. `trien-khai`: bản nhập ngay, lượt kiểm còn chạy, không còn migration chờ áp thì đi; có phần đỏ, số liệu lạ, hoặc còn migration chờ áp thì dừng; bản không phải nhập ngay mà lượt kiểm còn chạy thì vẫn dừng.

7. Hạn của «đang chạy» (10 phút, 2 giờ), hai việc gom, bản ghi đỏ đang chạy lại: dừng. Còn migration chờ áp mà bộ theo dõi chưa ghi xanh: dừng.
8. Bộ theo dõi: tham số mốc so khác bản ghi thì từ chối, không ghi.
9. Bộ chặn lệnh: AI chạy `theo-doi-kiem` bị chặn (`src/claude-guard.test.ts`).

Quan sát chặn thật: mười ba bài nhóm này đỏ trước khi sửa mã, xanh sau khi sửa (10/12/2026). Người kiểm độc lập (chỉ đọc) soát lần lưu `c60fd677f`: chưa đạt, không lỗi mức Cao, ba điểm mức Trung (cổng cho đi khi chưa hề có lượt kiểm và không có hạn; còn migration chờ áp mà không đòi kết luận của bộ theo dõi; bộ theo dõi nhận mốc so tuỳ ý). Cả ba đã sửa, bốn bài mới của mục 7–8 và hai ca của mục 9 đỏ trước, xanh sau. Lượt soát lại, lần lưu `0d44c69e6`: ĐẠT, không còn điểm mức Cao hay Trung; người kiểm tự tái hiện 14 ca ở cổng triển khai và 20 dạng lệnh ở bộ chặn. Chưa quan sát trên GitHub thật: lần nhập `n` đầu tiên của chủ là lần thử thật đầu tiên.
