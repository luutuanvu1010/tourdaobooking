# ADR-0260 — Lệnh nhập bản chính chỉ hỏi lý do khi đổi luật thật hoặc bộ máy kiểm

- **Trạng thái:** **accepted** 2026-12-10. Chủ dự án gõ trong khung trò chuyện của phiên thi công, nguyên văn: *«Duyệt ADR-0260 và ADR-0261»*. AI chỉ ghi lại dòng này. Diễn biến trước câu duyệt: chủ dự án nêu trong phiên thi công: «mỗi lần đẩy lên lại bị thông báo đổi quy trình kiểm, rồi đổi tệp luật, phải ghi lý do… nó không cần thiết», rồi chọn hướng «Có, thu hẹp» trong ba hướng AI đưa. Câu chọn đó đến từ nút trả lời, nên chưa coi là lời duyệt: ADR này có hiệu lực khi chủ gõ «Duyệt ADR-0260» trong khung trò chuyện. AI soạn, không tự duyệt (Hiến pháp N3, N9).
- **Thay một phần:** ADR-0179 Đ2.3 và Đ3.2 (tệp điều khiển việc kiểm đổi thì đòi lý do); kế hoạch 2026-11-15 việc 2.1 (tệp luật đổi thì đòi lý do). Các phần khác của hai văn bản đó giữ nguyên. ADR-0215 không đổi.
- **Kernel 18:** không chạm dòng nào của tờ khai (đây là cách phát hành, không phải dữ liệu, quyền hay tiền của Nền tảng).

## Bối cảnh

`npm run day-len` so bản chính trên máy với bản trên GitHub. Tệp thuộc hai danh sách (`TEP_DIEU_KHIEN`, `TEP_LUAT`) có đổi thì lệnh dừng và đòi chủ gõ lý do ít nhất 5 chữ.

Số đo ngày 10/12 trên bản chính:

- Trong các lần lưu chạm «tệp luật», khoảng chín phần mười chạm thư mục `docs/adr/` (ADR mới và mục lục). Tính năng nào cũng thêm một ADR, nên câu «đổi tệp luật» bật gần như mọi lần nhập.
- Trong 800 lần lưu gần nhất, tệp câu kiểm dữ liệu `scripts/audit-checks.mjs` đổi 178 lần, bảng giây `scripts/thoi-gian-test.json` 52 lần, danh sách kịch bản `tests/e2e/danh-sach.mjs` 32 lần. Phần lớn là **thêm** câu kiểm, thêm kịch bản, điền giây đo, tức là kiểm chặt hơn, nhưng vẫn bị hỏi như đang nới.
- Lý do chủ đã gõ, chép từ `docs/HANDOFF-N1.md`: «hoan thanh», «ok roi», «xong roi», «OKE XONG», «hoan tat». Câu hỏi đã thành thủ tục; nó không còn làm ai dừng lại đọc.

Lỗi thật mà hai câu hỏi này sinh ra để chặn vẫn còn nguyên giá trị: bỏ bớt bài kiểm, hoặc sửa luật chi phối AI, mà chủ không thấy.

## Quyết định

**Đ1. Canh dấu hiệu xấu, không canh tên tệp.** Lệnh vẫn so đủ hai danh sách như cũ và vẫn in tên mọi tệp đổi. Chỉ đổi việc *khi nào đòi gõ lý do*.

**Đ2. Tệp chỉ liệt kê, không hỏi** (tập đóng, có bài khoá; thêm tệp vào đây là nới, phải qua ADR):

1. `scripts/audit-checks.mjs`, với điều kiện không câu kiểm nào bị bỏ hay đổi mức (Đ3.1).
2. `tests/e2e/danh-sach.mjs`.
3. Ba bảng giây: `tests/e2e/thoi-gian.json`, `scripts/thoi-gian-test.json`, `scripts/giao-dien/thoi-gian-khung.json`.
4. Tệp trong `docs/adr/` được thêm hoặc sửa.

Các tệp này hiện ở một dòng «Chỉ liệt kê, không hỏi lý do» trong bảng tóm tắt trước câu chọn `c/x/k`, và ghi vào bản ghi kết luận kiểm (mục `lietKe`).

**Đ3. Vẫn đòi lý do** khi:

1. Một câu kiểm dữ liệu bị bỏ, hoặc mức của nó đổi. Máy **nạp tệp thật** của hai bản (bản trên GitHub và bản sắp nhập) rồi so từng cặp mã + mức theo số lần, nêu mã câu. Không so theo chữ: người kiểm độc lập 10/12 chỉ ra so chữ sẽ sót câu bị vô hiệu bằng chú thích và nhóm câu sinh bằng vòng lặp (R-TIEN-1).
2. Một tệp ADR bị **xoá**.
3. Luật thật đổi: các tệp `CLAUDE.md`, thư mục `.claude/`, `playbook/`.
4. Bộ máy kiểm đổi: mọi tệp còn lại của `TEP_DIEU_KHIEN` (quy trình GitHub, bảng chia, bộ chạy, bộ đếm, khung e2e, lệnh `day-len` và `trien-khai`, các khoá của `package.json`).
5. Sau khi kiểm: số tệp kiểm, số bài, số kịch bản giảm, hoặc số bài bỏ qua tăng (giữ nguyên ADR-0179 Đ2.3).

**Đ4. Không so được thì dừng.** Lệnh đọc hai bản của tệp câu kiểm, hay lệnh tìm ADR bị xoá, mà lỗi thì không đẩy gì.

## Đối chiếu

- **Oracle (luật sát dữ liệu, lệnh và dấu vết):** kiểm soát đặt ở điều kiện vi phạm, không ở việc có người chạm vào tệp. Dấu vết vẫn đủ: tên tệp đổi nằm trong bảng tóm tắt, bản ghi và Git.
- **MWG (đúng quy mô, từng bước nhỏ):** một người cùng AI, mỗi ngày nhập nhiều lần. Thủ tục bật ở mọi lần nhập thì người ta gõ cho qua; thêm thủ tục phải chỉ ra lỗi thật nó chặn (lời chủ 2026-10-05, ADR-0160).
- **Anthropic (cách làm với AI):** con người giữ quyền với thay đổi luật chi phối AI. Phần đó giữ nguyên ở Đ3.3; sửa tệp luật vẫn qua hộp hỏi lúc AI ghi tệp.
- **Chọn:** thu hẹp theo dấu hiệu. Không chọn «bỏ hẳn hai câu hỏi» vì khi đó đổi luật thật cũng trôi qua.

## Hệ quả

- **Được:** lần nhập thường chỉ còn một câu chọn `c/x/k`. Câu hỏi lý do thành hiếm, nên khi hiện ra thì đáng đọc.
- **Mất, nói thẳng:** các điều sau không còn làm lệnh dừng, chỉ còn thấy ở dòng liệt kê và ở Git:
  - Một câu kiểm dữ liệu bị làm yếu mà giữ nguyên mã và mức: sửa câu SQL cho lỏng, hoặc sửa hàm đếm, cách đếm của câu đó.
  - Không do ADR này, trước đây cũng vậy: mã nghiệp vụ trong `src/` mà câu kiểm dùng lại thì không thuộc danh sách nào bị hỏi (`npm test` canh).
  - Một kịch bản e2e bị thay bằng kịch bản khác (số kịch bản không giảm).
  - Một ADR đã duyệt bị sửa nội dung (lớp còn lại: hộp hỏi lúc AI ghi tệp vào `docs/adr/`).
  - Dòng liệt kê chỉ hiện lúc nhập (`day-len`); `trien-khai` không in lại.
- Đây là **nới một hàng rào** (Hiến pháp Điều 9.4): chỉ có hiệu lực khi chủ duyệt.

## Tiêu chí nghiệm thu (P20)

Bài ở `src/release-lib.test.ts`, nhóm «ADR-0260»:

1. Chỉ thêm, sửa ADR và mục lục: không hỏi lý do, bản ghi `luat: null`, tên tệp có ở dòng liệt kê.
2. Xoá một ADR: đòi lý do; để trống thì không đẩy gì.
3. Năm tệp ở Đ2.1–Đ2.3 đổi, câu kiểm dữ liệu chỉ thêm: không hỏi lý do.
4. Bỏ một câu kiểm dữ liệu, hoặc đổi mức: đòi lý do, nêu mã câu; để trống thì không đẩy gì.
5. Tệp bộ máy kiểm đổi cùng tệp chỉ liệt kê: chỉ hỏi về bộ máy kiểm.
6. Lệnh so lỗi: dừng, không đẩy gì.
7. Hai danh sách «chỉ liệt kê» đúng bằng Đ2 (bài khoá tập đóng).

8. Hàm đọc câu kiểm chạy trên tệp thật: trả đủ mọi phần tử, nhiều hơn số đếm theo chữ; mốc không đọc được thì hàm báo «không đọc được» và lệnh dừng.

Quan sát chặn thật: mười bài của bản đầu đỏ trước khi sửa mã, xanh sau khi sửa (10/12/2026). Người kiểm độc lập (chỉ đọc) soát hai lượt. Lượt một, lần lưu `aa53306ce`: không lỗi mức Cao, hai điểm mức Trung về cách đếm câu kiểm; mã đã đổi sang nạp tệp thật. Lượt hai, lần lưu `bf6b10a63`: ĐẠT; trên bản chép tạm, vô hiệu một câu bằng chú thích (290 → 289 câu) và tắt vòng sinh R-TIEN-1 (290 → 262) đều bị nêu đúng mã. Bài của mục 8 viết sau khi có mã, chưa được thấy đỏ trước. Dòng tương ứng ở `docs/SO-HANG-RAO.md`.
