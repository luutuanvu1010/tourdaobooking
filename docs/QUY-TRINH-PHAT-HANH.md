# Quy trình phát hành phiên bản mới — Tour Đảo Booking

> Tài liệu cho **chủ dự án**, viết bằng lời thường. Cập nhật 2026-09-24 (sau lần phát hành bản 1.4); bước 5–6 viết lại 2026-11-06 theo ADR-0179 (kiểm đủ bộ chuyển lên máy GitHub, mục tiêu cả lần phát hành khoảng 10 phút); 2026-12-09 thêm bước kiểm cuối trên máy ở bước 2.
> Chi tiết kỹ thuật cho AI và lập trình viên: `docs/HANDOFF-N1.md` (mục "HAI LỆNH" và "bước A.0"), `docs/CHANGE-GUIDE.md` (công thức s và t).

## Tóm tắt một trang

| Bước | Ai làm | Làm gì | Ở đâu |
|---|---|---|---|
| 1 | Bạn | Nói với AI: **"Chuẩn bị phát hành bản mới"** | Trong Claude |
| 2 | AI | Thêm mục nhật ký (số mới, ví dụ 1.5), kiểm trên máy đúng như GitHub sẽ kiểm, báo **tên nhánh** | — |
| 3 | Bạn | Đọc lướt mấy dòng nhật ký, đồng ý hoặc bảo sửa | Trong Claude |
| 4 | Bạn | `cd …tourdao-sales` → `git checkout main` → `git pull --ff-only` | Ứng dụng **Terminal** |
| 5 | Bạn | `npm run day-len -- <tên-nhánh>` → trả lời các câu trong phút đầu → gõ `c` (tự đẩy khi kiểm xanh, rời máy được) | Terminal |
| 6 | Bạn | `npm run trien-khai` → trả lời các câu hỏi | Terminal |
| 7 | Bạn | Báo AI: **"Đã chạy xong"** | Trong Claude |
| 8 | AI | Kiểm production, ghi trạng thái, báo tên nhánh ghi chép | — |
| 9 | Bạn | `npm run day-len -- <tên-nhánh ghi chép>` → gõ `c` | Terminal |

---

## Vì sao có quy trình này

- **Số phiên bản đi theo nhật ký.** Số phiên bản không nằm rời ở đâu cả. Nó lấy từ **mục đầu tiên của nhật ký thay đổi**. Thêm một mục mới thì mọi chỗ hiện "Phiên bản…" đều đổi theo: màn đăng nhập, trang Hướng dẫn, thông tin máy chủ gửi ra. Chấm đỏ "có bản mới" cũng hiện cho nhân viên. Trước đây số phiên bản đứng yên ở 1.0 qua 9 lần phát hành, vì không có bước nào nhắc phải đổi.
- **AI không được tự đẩy code lên GitHub hay tự phát hành** (luật dự án). Hai việc này luôn do bạn gõ lệnh, để mọi thay đổi lên hệ thống thật đều qua tay bạn.
- **Hai lệnh `day-len` và `trien-khai` tự kiểm và tự dừng** khi có gì sai. Nhờ vậy không bỏ sót bước nào và không lỗi do quên. Hai lệnh chỉ chạy trong **ứng dụng Terminal của macOS**. Gõ qua Claude thì lệnh tự từ chối.

---

## Bước 1–3: Chuẩn bị (trong Claude)

**Bạn nói:**
> Chuẩn bị phát hành bản mới

Nếu lần này **không muốn lên số** (chỉ sửa bên trong, không có gì nhân viên thấy khác, hoặc triển khai lại đúng bản cũ), nói:
> Phát hành, không lên số

**AI sẽ làm:**
- Thêm **một mục mới vào đầu nhật ký thay đổi**. Số phiên bản tăng 1 ở phần sau dấu chấm: 1.4 → 1.5, và 1.9 → 1.10 (không phải 2.0). Ngày ghi là ngày phát hành dự kiến. Nội dung là vài dòng **lời thường cho nhân viên**: họ thấy gì mới, cái gì đã sửa, cái gì đổi cách dùng.
- Chạy kiểm thử. Máy tự chặn câu có chữ kỹ thuật (như "API", "deploy", tên tệp…), câu dài quá 160 ký tự, và số phiên bản sai thứ tự.
- Chạy **bước kiểm cuối trên máy** (lệnh «kiểm trước nhập»): máy chạy đúng các phần GitHub sẽ kiểm ở bước 5, gồm cả đo khung giao diện trên trang thật, rồi ghi một báo cáo gắn với đúng bản sẽ nhập. Bước này mất khoảng 40–50 phút (máy bận thì lâu hơn). AI chỉ báo tên nhánh khi báo cáo **đạt**.
  **Vì sao:** ngày 9/12/2026 lệnh nhập của bạn bị đỏ ở GitHub vì phần đo khung giao diện trước đó chỉ chạy trên GitHub, không chạy trên máy. Đó là lần thứ tư cùng một kiểu lỗi; mỗi lần bạn mất một lượt nhập. Từ nay phần nào GitHub kiểm thì máy cũng kiểm trước, và máy tự báo lỗi nếu GitHub có thêm phần kiểm mà máy chưa có.
- Báo bạn **tên nhánh** cần gộp, ví dụ `worktree-ten-viec`.

**Bạn làm:** đọc lướt các dòng nhật ký. Đây là thứ nhân viên sẽ đọc, nên chỉ cần chắc là đúng và dễ hiểu. Đồng ý, hoặc bảo AI sửa câu nào.

**Vì sao:** nhật ký không tự sinh được từ ghi chú lập trình, vì ghi chú đó toàn chữ kỹ thuật. Để AI viết lời thường và bạn duyệt là cách chắc nhất.

---

## Bước 4: Về đúng chỗ, lấy bản mới nhất (Terminal)

Mở **ứng dụng Terminal** (không gõ qua Claude). Gõ lần lượt từng dòng:

```
cd /Users/tuanbao/Documents/Projects/ctytnhhtourdao/tourdao-sales
```
**Để làm gì:** vào thư mục gốc của dự án. Hai lệnh phát hành chỉ chạy ở đây.

```
git checkout main
```
**Để làm gì:** chuyển sang **nhánh chính (`main`)**, là bản sẽ được phát hành. Nếu báo lỗi "có thay đổi chưa lưu", dừng lại và hỏi AI.

```
git pull --ff-only
```
**Để làm gì:** lấy những gì mới nhất trên GitHub về máy. Có thể một phiên làm việc khác đã đẩy thứ gì lên. `--ff-only` nghĩa là chỉ lấy khi không phải trộn lẫn gì; nếu phải trộn thì lệnh dừng, để không có gì bị gộp âm thầm.

---

## Bước 5: Gộp và đẩy lên GitHub — `npm run day-len`

```
npm run day-len -- <tên-nhánh>
```
Thay `<tên-nhánh>` bằng tên AI báo ở bước 2. Nếu nhánh chính đã có sẵn mọi thứ, gõ `npm run day-len` (không kèm tên nhánh).

**Lệnh hỏi hết trong khoảng phút đầu, rồi tự làm tiếp (ADR-0215). Nó dừng ngay khi có gì sai:**
1. Kiểm bạn đang ở Terminal thật, đang ở nhánh `main`, không còn thay đổi chưa lưu.
2. Kiểm GitHub không có thứ gì mới hơn máy bạn. Nếu có, lệnh dừng và bảo bạn chạy `git pull --ff-only`.
3. Gộp nhánh vào `main` trên máy bạn. Chỉ gộp khi nối thẳng được; không bao giờ trộn hay ghi đè.
4. Nếu lần này **đổi bộ máy kiểm** (cách GitHub chạy kiểm, bảng chia, bộ chạy, chính lệnh này), hoặc **bỏ một câu kiểm dữ liệu hay đổi mức của nó**, lệnh in danh sách và đòi bạn **gõ lý do**. Việc lớn lên theo tính năng (thêm câu kiểm dữ liệu, thêm kịch bản thử, điền giây đo, thêm hay sửa ADR) thì lệnh **không hỏi**, chỉ in tên tệp ở dòng «Chỉ liệt kê, không hỏi lý do» của bảng tóm tắt (ADR-0260).
5. Nếu lần này **sửa luật dành cho AI** (các tệp `CLAUDE.md`, thư mục `.claude/`, `playbook/`, hoặc **xoá** một tệp trong `docs/adr/`), lệnh in khối **«TỆP LUẬT ĐÃ ĐỔI»** liệt kê từng tệp, kèm lệnh xem đủ khác biệt, và đòi bạn **gõ lý do**. Câu này tách riêng với câu ở bước 4: lần nào đổi cả hai thì bạn gõ hai lý do. Không đổi tệp luật thì lệnh không hỏi câu này.
6. In danh sách những gì sắp đẩy. Nếu có **thay đổi dữ liệu mới (migration)** thì in cảnh báo.
7. Hỏi **một câu chọn** (chỉ nhận chữ thường):
   - `n`: **nhập ngay, GitHub kiểm sau** (ADR-0261). Lệnh chỉ mời `n` khi lần này không có thay đổi dữ liệu (migration) mới, không đổi luật dành cho AI và không đổi bộ máy kiểm; thiếu một điều thì lệnh nói lý do và chỉ còn `c/x/k`. Chọn `n` thì lệnh đẩy nhánh phụ cho GitHub kiểm, rồi **đẩy nhánh chính ngay, không chờ** (bỏ qua bước 9 đến 11), và bạn chạy `npm run trien-khai` được luôn. Một **bộ theo dõi chạy ngầm** chờ kết quả rồi báo bằng thông báo trên máy, xanh hay đỏ đều báo; đóng Terminal nó vẫn chạy. Nếu báo **đỏ**: báo AI sửa; lần nhập kế tiếp lệnh sẽ không cho chọn `n` mà bắt chờ xanh. Nếu bản chính hiện tại đang đỏ thì `n` cũng bị từ chối. Không thấy thông báo nào (máy tắt giữa chừng): chạy dòng `npm run theo-doi-kiem -- …` mà lệnh nhập đã in sẵn (AI không chạy được lệnh này, bạn tự gõ).
   - `c`: **kiểm xanh thì tự đẩy**. Lệnh in «Bạn có thể rời máy», giữ máy không ngủ, và báo bằng thông báo trên máy khi xong. **Để nguyên cửa sổ Terminal mở**; đóng cửa sổ là dừng, nhánh chính trên GitHub không đổi.
   - `x`: **ngồi chờ**, xem kết quả rồi mới quyết (đúng cách cũ: đỏ thì hỏi `r`/`d`/`q`, cuối cùng hỏi "Đẩy lên GitHub? (c/k)").
   - `k` (hay bất cứ chữ nào khác): dừng, không đẩy gì lên GitHub.
8. **Đẩy đúng bản vừa gộp lên một nhánh phụ trên GitHub** tên `cho-kiem/<mã bản>`. Đây là **lần đẩy phụ**: nhánh chính trên GitHub chưa đổi, nhưng nhánh phụ này công khai như mọi nhánh khác của kho.
9. **Chờ GitHub kiểm đủ bộ** (toàn bộ bài kiểm, kiểm thử đầu-cuối và đo khung giao diện trên trang thật, chia 20 máy chạy cùng lúc). Lệnh in tiến độ, ví dụ "đang kiểm: 7/20 phần xong". Mục tiêu bạn đặt ngày 25/11/2026: **tối đa 5 phút** từ lúc đẩy nhánh phụ tới lúc có kết luận. Xong, lệnh in "Lượt kiểm mất … phút … giây"; vượt 5 phút thì in thêm dòng vàng nhắc báo AI chia lại phần kiểm (chỉ nhắc, không chặn).
10. Nếu kiểm **đỏ**:
    - đã chọn `c`: lệnh **tự chạy lại phần đỏ đúng một lần** (kiểm thử đầu-cuối từng đỏ giả rồi chạy lại xanh). Vẫn đỏ thì **dừng, không đẩy**, báo bằng thông báo và in tên bài đỏ. Lệnh **không bao giờ tự cho qua**.
    - đã chọn `x`: lệnh nêu tên bài đỏ và hỏi chạy lại (`r`), dừng (`d`), hay cho qua (`q`). Cho qua thì phải **gõ lý do**, ví dụ "giá Sheet thật vừa đổi".
11. So số bài với lần kiểm của nhánh chính trên GitHub. Nếu **số bài kiểm ít đi, số bài bị bỏ qua nhiều lên, không đọc được số liệu, hay chưa có lần kiểm cũ để so**: đã chọn `c` thì **dừng, không đẩy**, báo bằng thông báo; bạn chạy lại lệnh, chọn `x` rồi gõ lý do. Lượt kiểm nhận được **cũ hơn 24 giờ** cũng vậy.
12. Ghi một bản ghi kết luận trên máy bạn (trong thư mục ẩn `.git`), bước 6 sẽ đọc lại bản ghi này, rồi đẩy nhánh chính. Lệnh **chỉ đẩy đúng bản vừa được GitHub kiểm**, không đẩy thứ gì khác. Đã chọn `c` thì có thông báo «ĐÃ đẩy lên bản chính».
    - Nếu trong lúc chờ có **một lệnh `day-len` khác** nhập thêm phần của nó vào nhánh chính trên máy, lệnh này vẫn chỉ đẩy phần của mình và in «LƯU Ý: … phần nhập thêm kia CHƯA lên GitHub». Phần kia chờ lệnh của chính nó kiểm xong. Trong lúc đó `npm run trien-khai` sẽ từ chối; chờ lệnh kia xong rồi mới triển khai.
    - Nếu lệnh kia đã đẩy trước (kèm luôn phần của lệnh này), lệnh báo «đã nằm trong `main` trên GitHub» và kết thúc, không đẩy lại.
    - Ngày 21/11 từng xảy ra chuyện ngược lại: lệnh xong trước đẩy luôn phần chưa kiểm của lệnh kia. Dù đã vá, **tốt nhất vẫn chạy từng lệnh một**.
    - Đẩy xong, lệnh **xoá các nhánh phụ `cho-kiem/…` cũ** trên GitHub (bản của chúng đã nằm trong nhánh chính), chỉ giữ nhánh phụ của bản vừa đẩy và của lệnh nhập khác còn đang chờ (từ 5/12/2026; trước đó mỗi lần nhập để lại một nhánh, tới 186 nhánh). Dọn lỗi thì lệnh chỉ in một dòng «Chưa dọn được…»: bản vừa đẩy không bị ảnh hưởng, lần nhập sau dọn tiếp. Dọn một lần mọi nhánh cũ khác: `npm run don-nhanh-github` (in kế hoạch, sao lưu vào thư mục `.git`, hỏi c/k rồi mới xoá).

**Nếu lệnh dừng sau khi đã gộp**, nó in một dòng lệnh để quay nhánh chính về chỗ cũ (lệnh không tự chạy dòng này). Dòng đó **tự kiểm trước**: chỉ quay về khi nhánh chính trên máy còn đúng như lệnh để lại; nếu một lệnh nhập khác đã nhập thêm vào thì nó in «DỪNG: chưa quay về» và không đổi gì. Thường bạn không cần chạy dòng này: chạy lại đúng lệnh `day-len` là đủ.

Lệnh **không còn chạy kiểm ở máy bạn** nữa: kiểm chạy một lần trên GitHub, kết quả nằm trên GitHub nên không ai trên máy (kể cả AI) làm giả được.

**Vì sao:** chỉ phát hành mã **đã có trên GitHub**. Như vậy luôn có bản lưu và luôn biết chính xác đang chạy bản nào.

---

## Bước 6: Phát hành lên hệ thống thật — `npm run trien-khai`

```
npm run trien-khai
```
Lệnh chạy khoảng **3 phút**. Từ ADR-0179 nó **không chạy lại kiểm thử**: nó đọc kết quả GitHub đã kiểm ở bước 5 cho đúng bản đang phát hành (chỉ nhận kết quả do GitHub tạo, không cũ quá 24 giờ) cùng bản ghi kết luận bước 5 để lại.

**Lệnh tự làm theo thứ tự:**

| # | Lệnh làm gì | Vì sao |
|---|---|---|
| 1 | Kiểm `main` trên máy trùng với GitHub | Chỉ phát hành mã đã đẩy |
| 1b | **Kiểm đăng nhập Cloudflare** và làm mới vé đăng nhập | Phòng lỗi 7403 (xem dưới) |
| 1c | **Kiểm khoá bí mật bắt buộc** đã đặt chưa (`SESSION_SECRET`, `LAN_GUI_SECRET` — chỉ đọc TÊN, không đọc giá trị) | Thiếu khoá thì sau khi phát hành mọi màn hình báo lỗi. Lệnh dừng và in đúng câu `npx wrangler secret put …` cần chạy |
| 1d | **Kiểm khoá bảo mật hai lớp** `MFA_ENCRYPTION_KEY` (cùng danh sách TÊN ở bước 1c, không gọi thêm lệnh) | Thiếu khoá thì không ai bật được bảo mật hai lớp, và từ ngày thứ 15 sau khi phát hành mọi tài khoản nội bộ không đăng nhập PIN được. Lệnh dừng và in hai lệnh: `openssl rand -base64 32` (khoá đúng 32 byte) rồi `npx wrangler secret put MFA_ENCRYPTION_KEY` |
| 1e | **Kiểm kho tệp hồ sơ** (kho lưu ảnh giấy tờ trên Cloudflare, tên đọc từ `wrangler.jsonc`) đã được tạo chưa — chỉ đọc danh sách kho, **không bao giờ tự tạo** | Thiếu kho thì sau khi phát hành không tải lên hay mở được ảnh giấy tờ. Lệnh dừng và in đúng câu `npx wrangler r2 bucket create tourdao-sales-ho-so` cần chạy |
| 2 | Đọc xem hệ thống thật còn **thay đổi dữ liệu** nào chưa áp | Phát hành mã cần dữ liệu mới khi dữ liệu chưa có là hỏng app |
| 2a | **Chỉ lần phát hành đầu mang migration `…_aud_order_change.sql`** (hôm nay số `0086`; lệnh nhận theo đuôi tên nên đổi số lúc gộp vẫn kiểm): kiểm mốc `MOC_TIN_DOI` (trong `src/shared/thong-bao.ts`) lệch không quá 24 giờ so với lúc chạy | Trước lần phát hành đó phải đặt `MOC_TIN_DOI` = thời điểm phát hành; mốc cũ thì mọi lần sửa đơn của tháng trước hiện thành thông báo hàng loạt. Các lần phát hành sau không kiểm nữa |
| 2b | **So số phiên bản**: bản trên máy phải **mới hơn** bản đang chạy | Bắt lỗi quên ghi nhật ký |
| 3 | Dựng giao diện (1 giây) | Sản phẩm để phát hành |
| 3b | **Đọc kết quả kiểm đủ bộ trên GitHub** cho đúng bản này, cùng bản ghi của bước 5. Thiếu, đang chạy, đỏ mà bạn chưa cho qua, cũ quá 24 giờ, hay không có bản ghi (bản lên nhánh chính không qua `day-len`) thì **dừng**. Riêng bản **nhập ngay** (chọn `n`, ADR-0261) mà không còn thay đổi dữ liệu nào chờ áp: lượt kiểm còn chạy thì **vẫn đi**, tóm tắt ghi «ĐANG CHẠY ở nền» (có hạn: GitHub chưa có kết quả nào thì chỉ trong 10 phút đầu sau khi nhập, còn chạy thì tối đa 2 giờ); đã có phần đỏ hoặc số bài kiểm giảm thì dừng. Bản nhập ngay mà còn thay đổi dữ liệu chờ áp thì phải chờ thông báo «lượt kiểm XANH» của bộ theo dõi | Không phát hành mã chưa qua kiểm |
| 4 | Nếu có thay đổi dữ liệu: tạo **điểm khôi phục**, rồi hỏi có áp không | Có đường quay lại nếu dữ liệu hỏng |
| 5–6 | Hỏi, rồi **phát hành** | — |
| 7 | **Kiểm dữ liệu thật** (chỉ đọc) | Chắc dữ liệu không bị vi phạm quy tắc |
| 7b | **So số phiên bản lần nữa**: hệ thống thật phải chạy **đúng** số mới (không đạt thì chờ 20 giây rồi thử lại một lần) | Chắc bản mới đã thực sự lên |
| 8 | In **khối tóm tắt**, gồm đường dẫn lượt kiểm, lý do cho qua hay đổi cách kiểm (nếu có), và **thời gian từng chặng** của cả hai lệnh (không tính lúc bạn suy nghĩ). Tổng vượt 10 phút thì in cảnh báo, không chặn | Để ghi lại và đo mục tiêu 10 phút |

**Các câu lệnh có thể hỏi, và cách trả lời:**

| Câu hỏi | Trả lời |
|---|---|
| "Bản ở máy không mới hơn production (quên thêm mục nhật ký thay đổi?)… Vẫn tiếp tục? (c/k)" | Gõ `c` **chỉ khi** bạn đã chọn "không lên số". Nếu không, gõ `k` rồi báo AI (tức là quên thêm mục nhật ký). |
| "Áp N migration này lên production? (c/k)" | Gõ `c` **chỉ khi AI đã báo trước** là lần này có thay đổi dữ liệu. Nếu không được báo, gõ `k` rồi hỏi AI. |
| "Triển khai Worker lên production? (c/k)" | Gõ `c`. (Nếu vừa áp thay đổi dữ liệu thì **phải** gõ `c` ngay, vì mã cũ không chạy đúng trên dữ liệu mới.) |

**Nếu lệnh dừng ở bước 1c ("Chưa đặt khoá …")**: chưa có gì bị đổi. Chạy đúng dòng lệnh nó in ra (ở thư mục `tourdao-sales`, trong Terminal), rồi chạy lại `npm run trien-khai`. Khoá sinh ngẫu nhiên, không cần ghi lại.

**Nếu lệnh dừng ở bước 1d ("Chưa đặt khoá MFA_ENCRYPTION_KEY")**: chưa có gì bị đổi. Chạy lần lượt hai lệnh nó in ra (ở thư mục `tourdao-sales`, trong Terminal): lệnh đầu in một chuỗi, lệnh sau hỏi thì dán chuỗi đó vào. **Khoá này PHẢI cất lại** (trình quản lý mật khẩu): mất hoặc đổi khoá thì mọi người đã bật phải nhờ Quản trị tắt rồi bật lại. Rồi chạy lại `npm run trien-khai`.

**Nếu lệnh dừng ở bước 1e ("Chưa có kho tệp hồ sơ …")**: chưa có gì bị đổi. Chạy đúng dòng `npx wrangler r2 bucket create …` nó in ra (ở thư mục `tourdao-sales`, trong Terminal), kiểm lại bằng `npx wrangler r2 bucket list` (phải thấy dòng `name: tourdao-sales-ho-so`), rồi chạy lại `npm run trien-khai`. Chỉ làm một lần. Nếu nó báo "không đọc được đầu ra của `wrangler r2 bucket list`" thì tự chạy `npx wrangler r2 bucket list` xem: không có dòng `name: tourdao-sales-ho-so` thì tạo kho như trên; CÓ dòng đó mà lệnh vẫn dừng thì báo AI (dạng chữ của wrangler đã đổi). Nếu bước này báo "`wrangler r2 bucket list` lỗi" thì chạy lại `npm run trien-khai` một lần; vẫn lỗi thì chép thông báo gửi AI. Nếu nó báo "không đọc được tên kho … trong wrangler.jsonc" thì báo AI (lỗi tệp cấu hình, không phải lỗi của bạn).

**Nếu lệnh dừng ở bước 2a ("MOC_TIN_DOI … cũ hơn 24 giờ" hoặc "xa hơn 24 giờ về sau")**: chưa có gì bị đổi. Báo AI đặt lại mốc bằng thời điểm phát hành (một dòng trong `src/shared/thong-bao.ts`), gộp vào `main` như mọi lần, rồi chạy lại `npm run trien-khai`.
**Trong lúc `npm run trien-khai` đang chạy, đừng chạy `npm run day-len` (hay lệnh git nào) ở cùng thư mục `tourdao-sales`**, kể cả khi một phiên AI khác nhờ. Ngày 8/10 đã xảy ra: phần mã mới nhập vào giữa chừng làm kiểm thử đỏ giả. Từ 8/10 lệnh tự so lại mã ở ba lúc: sau bước đọc kết quả kiểm, trước khi áp thay đổi dữ liệu, và trước khi phát hành (hai lúc sau nằm ngay sau câu hỏi, nên dù bạn gõ `c` lệnh vẫn không đi tiếp). Mã đã đổi thì lệnh **dừng** và in câu "mã trong thư mục đã đổi". Khi đó chờ việc kia xong rồi chạy lại `npm run trien-khai` từ đầu. Nếu lệnh dừng kiểu này **sau khi đã áp thay đổi dữ liệu**, nó in một khối chữ đỏ gồm ba bước lệnh để phát hành đúng bản đã kiểm. Làm theo **ngay**, từng dòng thụt vào, vì mã cũ đang chạy trên dữ liệu mới. Dòng đầu tự dừng nếu thư mục chưa sạch, nếu không đổi được về bản đã kiểm, hoặc nếu phát hành lỗi: nếu nó in "DỪNG", hoặc bất kỳ lệnh nào báo lỗi, thì ngừng, chép khối chữ đỏ cùng các dòng lỗi phía trên gửi AI, rồi chạy `git switch main` để về lại nhánh chính.

**Nếu lệnh dừng giữa chừng** ở bước 1–3b: chưa có gì bị đổi trên hệ thống thật. Chép thông báo gửi AI. Nếu nó báo kết quả kiểm cũ quá 24 giờ hay thiếu, chạy đúng lệnh `gh run rerun …` nó in, chờ xanh, rồi chạy lại `npm run trien-khai` (không cần chạy lại `day-len`: bản ghi của bước 5 vẫn dùng được).

**Nếu gặp lỗi Cloudflare 7403** ("The given account is not valid or is not authorized to access this service"), đã gặp 26/9, 29/9, 1/10:
- **Nguyên nhân rất có thể:** vé đăng nhập Cloudflare của máy chỉ sống 1 giờ. Lời gọi đầu tiên sau khi vé hết hạn bị từ chối; chạy lại thì qua. Tài khoản và quyền vẫn đúng.
- **Phòng ngừa, lệnh tự làm từ 1/10:** kiểm đăng nhập trước (bước 1b). Nếu vẫn gặp 7403 ở bước đọc thì tự chờ 5 giây và thử lại **một lần**. Các bước ghi (áp dữ liệu, phát hành) không bao giờ tự thử lại.
- **Nếu lệnh vẫn dừng vì 7403:** chưa có gì bị đổi trên hệ thống thật. Làm lần lượt:
  1. Chạy lại `npm run trien-khai`.
  2. Vẫn lỗi thì chạy `npx wrangler logout`, rồi `npx wrangler login`, chọn đúng tài khoản **Lưu Tuấn Vũ**, rồi chạy lại.
  3. Vẫn lỗi thì chép thông báo gửi AI.

**Nếu cần quay lại bản cũ:** lệnh **không tự quay lại**. Hãy báo AI; AI sẽ đưa bạn đúng lệnh quay lại và bản cần quay về (ghi ở mục "TRẠNG THÁI TRIỂN KHAI" của `docs/HANDOFF-N1.md`).

---

## Bước 7–9: Kiểm và ghi lại

Bạn báo AI:
> Đã chạy xong

**AI sẽ:**
- Kiểm hệ thống thật bằng lệnh **chỉ đọc**: số phiên bản đúng chưa, còn thay đổi dữ liệu chờ không, dữ liệu có đạt không.
- Ghi trạng thái vào `docs/HANDOFF-N1.md` và báo bạn **tên nhánh ghi chép**.

**Bạn chạy** (Terminal, thư mục gốc dự án):
```
npm run day-len -- <tên-nhánh ghi chép>
```
Gõ `c` khi được hỏi.

**Vì sao:** tài liệu và bộ nhớ từng ghi sai tình trạng hệ thống thật, khi nhiều phiên làm việc cùng phát hành. Vì vậy mỗi lần đều phải kiểm bằng lệnh thật rồi ghi lại.

---

## Sau khi phát hành

- Số phiên bản mới hiện ở **màn đăng nhập** và **trang Hướng dẫn**. Nhân viên thấy **chấm đỏ** ở mục Hướng dẫn cho tới khi mở trang đó.
- Nhân viên có thể phải **mở lại app một lần** mới thấy bản mới, vì app trên điện thoại giữ bản cũ trong bộ nhớ đệm.
- Nếu **chế độ bảo trì đang bật**, nhân viên chỉ thấy bản mới sau khi tắt bảo trì. Lệnh phát hành không đụng tới chế độ bảo trì.

## Không được làm

- Không phát hành bằng lệnh tay (`wrangler deploy`) thay cho `npm run trien-khai`. Làm tay thì hai lần so số phiên bản và bước kiểm dữ liệu **không chạy**.
- Không gõ hai lệnh phát hành qua Claude. Chúng sẽ tự từ chối.
- Không trả lời `c` cho câu hỏi thay đổi dữ liệu khi chưa được AI báo trước.
