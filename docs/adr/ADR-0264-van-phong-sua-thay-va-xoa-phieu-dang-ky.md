# ADR-0264 — Văn phòng sửa thay và xoá phiếu đăng ký đối tác

- **Trạng thái:** **proposed** 2026-12-10 — AI soạn, không tự duyệt (Hiến pháp N3). Chưa có dòng mã nào của ba quyết định dưới đây.
- **Đặc tả đã duyệt:** `docs/superpowers/specs/2026-12-10-thoat-phien-va-sua-xoa-phieu-dang-ky.md` — chủ 10/12, nguyên văn «1-a, 2-a, 3-a, duyệt đặc tả». Lời duyệt đặc tả không phải lời duyệt ADR này.
- **Số:** 0264 (kiểm 10/12 trên mọi nhánh cục bộ và `origin/*`: số lớn nhất là 0263). **Ngày:** 2026-12-10.
- **Loại:** việc lớn — quyền (một vai trò thêm vào danh sách bật được «Quyền xoá»; một lệnh sửa và một lệnh xoá mới), dữ liệu (một bảng chỉ-thêm mới của `dang-ky`, một migration). Người kiểm độc lập chỉ đọc sau khi thi công. **Cửa:** hai chiều (mỗi lần xoá khôi phục được; bản khai sửa thay là bản mới, bản cũ còn nguyên); **một chiều** với điều người sửa đã nhìn thấy.
- **Lượt duyệt:** ba quyết định chạm quyền, dữ liệu (đúng trần 3 của `CLAUDE.md` §9): **A** = Đ1 (sửa thay), **B** = Đ2 (xoá phiếu), **C** = Đ3 (Nhân sự bật được «Quyền xoá»). Trang ghép ở cuối tệp.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử; `docs/quyen-hoan.json`). Lý do xin xây: migration chỉ thêm một bảng chỉ-thêm, một view và trigger siết; không xoá, không sửa dòng nào đã có; phần cơ sở dữ liệu đã diễn tập khôi phục đạt 2026-12-03. Cần câu cho phép của chủ, ghi khoá `xay_tren_cho_phep_adr_0264`.
- **Mở rộng:** ADR-0206 Đ3 (bản khai bất biến: thêm một người được nộp bản mới), ADR-0219 Đ1 (người xác minh làm thêm việc sửa thay), ADR-0238 Đ5 (thêm một loại dữ liệu xoá được: phiếu đăng ký), ADR-0240 (thêm một vai trò vào danh sách). **Giữ nguyên:** ADR-0207 (người duyệt khác người xác minh), ADR-0219 (Quản trị, Nhân sự không xem giấy tờ), ADR-0238 Đ1, Đ2, Đ6 (xoá là vào Thùng rác; chỉ Quản trị hệ thống thấy và khôi phục; «Quyền xoá» chỉ dùng ứng dụng xác thực), ADR-0238 Phần 2 mục «Số định danh của bản ghi đã xoá vẫn giữ chỗ», ADR-0257.
- **Kernel 18:** dòng 4 (quyền), 9 (luồng phiếu), 12 (nhật ký). Tờ khai sửa cùng lần lưu thi công nếu lệch.

## Bối cảnh (đọc mã 10/12/2026)

Lời chủ 10/12, nguyên văn: «cho phép xóa,cập nhật, sửa bản ghi Đơn đăng ký đối tác, thông tin đối tác, tương tự như đơn hàng (đối với tài khoản quyền Admin, superadmin hoặc vai Nhân sự, Quản lý kinh doanh) Mục đích là để linh hoạt và nhanh chóng trong việc tạo , cập nhật tài khoản giúp ứng viên, hoặc xóa tài khoản ứng viên hoàn toàn khỏi hệ thống».

Hôm nay: phiếu gõ sai chỉ người đăng ký tự sửa (văn phòng bấm «Yêu cầu bổ sung» rồi chờ); phiếu thử, phiếu trùng không ai dọn được, chỉ chờ máy tự cho hết hạn. Phiếu chưa có dấu «đã xoá» nào. Hồ sơ và tài khoản thì đã xoá được vào Thùng rác (ADR-0238 Phần 2); lệnh Xoá tài khoản kéo theo hồ sơ của nó trong cùng một lô. Sửa thông tin đối tác đã có tài khoản đã có sẵn ở Danh bạ và Quản lý tài khoản, quyết định này không đụng.

## Quyết định

### Đ1 — Người xác minh sửa thay bản khai (quyết định A)

1. **Ai:** người giữ đủ `registration.verify` và `party.view` (hôm nay: Quản lý bán hàng, Quản trị hệ thống). Quản trị và Nhân sự không sửa thay, vì sửa là thấy giấy tờ (ADR-0219 giữ nguyên).
2. **Khi nào:** chỉ phiếu đang **Chờ xác minh**, tức đúng lúc người xác minh đang được xem nội dung.
3. **Sửa gì:** các ô chữ của bản khai cá nhân và phần tổ chức. Không sửa: ảnh và tệp, vai trò xin đăng ký, email của người đăng ký, mã vào tổ chức. Sửa số giấy tờ thì phải gõ lại đủ số; máy không điền sẵn số đã che.
4. **Ghi thế nào:** thêm **một bản khai mới** (số bản = số hiện tại + 1), bản cũ giữ nguyên. Cùng lô: một dòng lịch sử phiếu «văn phòng sửa thay» đứng tên nhân viên, kèm **lý do bắt buộc** và danh sách tên ô đã đổi (không ghi giá trị); một dòng nhật ký chung không mang số, tên, liên hệ. Phiếu vẫn Chờ xác minh; kết luận từng mục đã bấm trên bản cũ không tính cho bản mới.
5. **Kiểm như người đăng ký tự gửi:** cùng một bộ luật kiểm ô (họ tên, ngày sinh, giấy tờ, ô bắt buộc). Không có đường tắt cho văn phòng.
6. **Giới hạn nói thẳng:** người sửa thay cũng là người bấm «Đạt». Lưới còn lại là người duyệt mở tài khoản phải là người khác (ADR-0207), và lịch sử ghi ai sửa ô nào. Với tài khoản do máy mở ngay (ADR-0257) thì không có phiếu Chờ xác minh, nên không có sửa thay; sửa ở Danh bạ như mọi đối tác.

### Đ2 — Nút «Xoá» cho phiếu đăng ký (quyết định B)

1. **Xoá nghĩa là** như ADR-0238 Đ1: phiếu rời hàng chờ và mọi màn hình; chỉ Quản trị hệ thống thấy ở «Thùng rác», mục mới «Phiếu đăng ký», và «Khôi phục» được (lý do bắt buộc). Không xoá khỏi cơ sở dữ liệu.
2. **Ai:** người giữ «Quyền xoá» (`data.trash`) **và** xem được hàng chờ (`registration.queue.view`). Phiếu đã sinh tài khoản thì còn phải qua đúng luật của lệnh Xoá tài khoản đang có (trong đó có ô `account.edit`: Quản trị, Nhân sự, Quản trị hệ thống). Hệ quả: Quản lý bán hàng có «Quyền xoá» xoá được phiếu **chưa** có tài khoản; phiếu đã có tài khoản thì Quản trị, Nhân sự hoặc Quản trị hệ thống xoá.
3. **Một lần bấm, theo trạng thái phiếu:**
   - *Chưa kết thúc* (Đang điền, Chờ xác minh, Cần bổ sung, Chờ duyệt): phiếu vào Thùng rác; email của người đăng ký được nhả ngay trong cùng lô để người đó đăng ký phiếu mới; lời mời vào tổ chức phiếu đang giữ chỗ được trả lại; tệp chờ giữ nguyên cho tới khi máy dọn theo hạn sẵn có.
   - *Đã duyệt, đã có tài khoản:* một lô ghép gồm phiếu vào Thùng rác và đúng lô Xoá tài khoản hiện có (tài khoản ngưng, phiên đăng nhập kết thúc, hồ sơ đi theo). Còn vướng đơn hàng, tiền, thoả thuận thì máy từ chối cả lô và nói rõ vướng gì, như hôm nay.
   - *Đã kết thúc khác* (Từ chối, Đã rút, Hết hạn): phiếu vào Thùng rác, không kéo gì theo.
4. **Số định danh:** email của phiếu chưa có tài khoản dùng lại được ngay. **Số điện thoại đăng nhập của tài khoản đã xoá vẫn giữ chỗ** (ADR-0238 Phần 2 giữ nguyên): muốn dùng lại số đó thì Khôi phục. Chỗ này **khác câu chữ ở đặc tả** («số điện thoại, email dùng lại được»); đúng là: email dùng lại được, số điện thoại của tài khoản đã mở thì không.
5. **Khôi phục:** phiếu về đúng trạng thái trước khi xoá. Phiếu chưa kết thúc mà email đó đã mở phiếu mới thì máy từ chối khôi phục và nói lý do. Phiếu đã có tài khoản: khôi phục phiếu cùng tài khoản và hồ sơ trong một lô; tài khoản về vẫn ở trạng thái ngưng như luật hiện có.
6. **Nơi giữ dấu:** bảng chỉ-thêm mới của `dang-ky` (`dk_registration_trash`, khuôn `pty_party_trash`: ai xoá, lúc nào, ai khôi phục, lý do) và một view công bố. Lệnh của người đăng ký trên phiếu đã xoá trả lời y như phiếu không có.
7. **Máy dọn định kỳ** (ẩn danh, hết hạn, xoá tệp chờ) vẫn chạy trên phiếu trong Thùng rác, để dữ liệu cá nhân không nằm lại quá hạn.

### Đ3 — Vai trò Nhân sự bật được «Quyền xoá» (quyết định C)

1. Thêm **Nhân sự** vào danh sách vai trò mà Quản trị hệ thống gạt công tắc «Quyền xoá theo vai trò» (hôm nay: Quản trị, Kế toán, Quản lý bán hàng). **Công tắc gieo tắt**: bản phát hành không cho ai thêm quyền cho tới khi Quản trị hệ thống bật.
2. Nhân sự có «Quyền xoá» thì xoá được: tài khoản (kéo hồ sơ của tài khoản đó, theo luật sẵn có) và phiếu đăng ký (Đ2). **Không** xoá được hồ sơ đứng riêng, đơn hàng, dịch vụ, vì Nhân sự không giữ ô ghi của các loại đó; quyết định này không cấp thêm ô nào khác.
3. Như mọi người giữ «Quyền xoá»: bắt buộc đăng nhập lớp hai bằng ứng dụng xác thực; đang dùng mã qua email thì bị đăng xuất khi công tắc bật.

## Chữ trên màn (HC 5.27 — chủ chọn khi xem ảnh thật)
Nút «Sửa» và «Xoá» trên trang phiếu ở hàng chờ; hộp xác nhận dùng lại hộp «Xoá» và «Khôi phục» đã có. Tên chờ chủ chọn: mục Thùng rác «Phiếu đăng ký»; dòng lịch sử «Văn phòng sửa thay».

## Đối chiếu
- **Oracle:** chứng từ đã nộp không sửa đè, thêm bản mới có người đứng tên (lệnh và dấu vết); luật nằm ở cơ sở dữ liệu (trigger số bản, bảng chỉ-thêm). ⇒ Đ1 mục 4, Đ2 mục 6.
- **MWG:** một việc một luật: xoá phiếu dùng đúng «Quyền xoá» và Thùng rác của cả Nền tảng, không mở luật xoá riêng; bước nhỏ, công tắc tắt sẵn. ⇒ Đ2 mục 2, Đ3 mục 1.
- **Chọn:** như trên. Hợp quy mô: không thêm vai trò, không thêm màn mới ngoài một mục ở Thùng rác.

## Phương án bị loại
- **Xoá vĩnh viễn:** vướng Hiến pháp, thuộc Đợt 2 của ADR-0238 (chưa xong). Chủ chọn 1-a.
- **Cho thẳng bốn vai xoá không cần «Quyền xoá»:** thành luật xoá thứ hai. Chủ chọn 2-a.
- **Quản trị, Nhân sự cũng sửa thay:** họ sẽ thấy giấy tờ, không thu hồi được. Chủ chọn 3-a.
- **Sửa đè bản khai:** mất bản người đăng ký đã tự khai; trái ADR-0206 Đ3.
- **Nhả cả số điện thoại của tài khoản đã xoá:** phải đổi luật giữ chỗ của ADR-0238 cho mọi loại hồ sơ; để quyết định riêng nếu chủ cần.

## Bài kiểm (đỏ trước, xanh sau)
1. Sửa thay: Quản trị, Nhân sự, Bán hàng, Đối tác ⇒ 403; phiếu không ở Chờ xác minh ⇒ 409; thiếu lý do ⇒ 400; thành công ⇒ thêm đúng một bản khai, bản cũ không đổi một byte, lịch sử và nhật ký không mang số, tên, liên hệ.
2. Xoá: không «Quyền xoá» ⇒ 403; phiếu chưa kết thúc ⇒ rời hàng chờ, email đăng ký lại được; phiếu đã có tài khoản mà người gọi thiếu `account.edit` ⇒ 403 và không dòng nào đổi; còn vướng ⇒ 409 kể tên; thành công ⇒ tài khoản không đăng nhập được.
3. Khôi phục: chỉ Quản trị hệ thống; về đúng trạng thái cũ; email đã có phiếu mới ⇒ 409.
4. Người đăng ký cầm cookie của phiếu đã xoá ⇒ 401 như phiếu không có.
5. Nhân sự: công tắc tắt ⇒ không có «Quyền xoá»; bật ⇒ có; xoá hồ sơ đứng riêng, đơn hàng ⇒ vẫn 403.
6. Bất biến dữ liệu mới trong bộ soát: mỗi phiếu tối đa một dòng xoá đang mở; phiếu đã có tài khoản ở Thùng rác thì tài khoản cũng ở Thùng rác.

## Hệ quả chủ cần biết
- Có một migration (số kế tiếp lúc thi công; hôm nay là 0233) ⇒ sau khi nhập bản chính **cần triển khai** và áp migration.
- Người sửa thay và người bấm «Đạt» có thể là một người (Đ1 mục 6).
- Số điện thoại của tài khoản đã xoá chưa dùng lại được (Đ2 mục 4).

## Hoàn tác
Gỡ hai lệnh và hai nút là về như cũ; bảng mới để lại (chỉ-thêm). Phiếu đã xoá thì Khôi phục từng phiếu trước khi gỡ. Tắt công tắc của vai trò Nhân sự là Nhân sự mất «Quyền xoá» ngay.

## Trang ghép (`CLAUDE.md` §9)
- **Ba quyết định đụng nhau ở đâu:** B dùng danh sách người của C (Nhân sự có «Quyền xoá» mới xoá được phiếu đã có tài khoản); A và B cùng thêm dòng vào lịch sử phiếu, không cùng sửa dòng nào. A không cần B, C; làm và phát hành riêng được.
- **Bảng dùng chung nhận loại dữ liệu mới:** trang Thùng rác thêm mục thứ năm (phiếu đăng ký); danh sách vai trò bật «Quyền xoá» từ ba thành bốn (dấu vân chính sách dài thêm một ký tự, bộ soát `R-STF-XOA-*` sửa cùng lần lưu).
- **Thứ tự thi công đề nghị:** C (nhỏ nhất) → B → A. Mỗi phần có người kiểm độc lập.

## Câu duyệt mẫu
«Duyệt ADR-0264 (ba quyết định A, B, C); cho phép xây trên HC-5.19, có ghi lý do.»
Muốn duyệt một phần: «Duyệt ADR-0264 phần B, C; phần A để sau.»
