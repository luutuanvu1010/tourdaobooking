# ADR-0250 — Mọi đơn mới có một đối tác đứng tên: loại đối tác «Khách lẻ» cho người mua mới, dấu «đơn đối tác» chụp theo đơn, hồ sơ nhận số nước ngoài

- **Trạng thái:** **accepted** 2026-12-09 — chủ dự án gõ trong khung trò chuyện của phiên thi công bản 3 khoảng 10:50, nguyên văn «Duyệt ADR-0250» (nút trả lời do AI soạn). Không thêm vế ở Đ6 nên nhận phương án đề nghị. Câu cho phép HC-5.19 không được gõ riêng; người chép hiểu lời duyệt gồm nó, ghi ở khoá `xay_tren_cho_phep_adr_0250` của `docs/quyen-hoan.json` kèm cách bỏ nếu chủ nói khác. Trước lời duyệt: AI soạn (phiên thi công bản 3, phần một «Một loại khách là đối tác»), chưa có lời duyệt của chủ dự án. AI không tự duyệt (Hiến pháp N3). Đã qua một lượt soát dữ kiện độc lập, chỉ đọc, trên lần lưu `32d8801c5` (kết luận «đủ điều kiện sau khi sửa»: không Cao, ba Trung, năm Thấp; bản này đã sửa ba Trung và bốn Thấp, còn lại là lời nhắc kiểm số migration lúc nhập). Nguồn: lời chủ 7/12/2026 ý 3 (nguyên văn ở mục 1 bản thiết kế) và ba điều chủ chốt cùng ngày, trong đó «1- theo khuyến nghị» (người chưa là đối tác thì tạo luôn thành đối tác cấp 6 ngay trên màn Tạo đơn); bản thiết kế chủ duyệt 7/12 («1-a, 2-a, duyệt, lập kế hoạch đi»): `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md`, mục 2 điểm 1–2, mục 4, mục 5 quyết định 3, mục 6, mục 7, lát A và lát B ở mục 12; kế hoạch `docs/superpowers/plans/2026-12-07-mot-loai-khach-ban-3-moi-don-co-doi-tac.md`.
- **Loại:** việc lớn (dữ liệu: một cột mới trên `orders`, một loại đối tác gieo sẵn, dựng lại hai view và hai trigger; quyền: người lập đơn được gắn một loại đối tác cho hồ sơ; luồng: lưu và xác nhận đơn). **Cửa:** hai chiều với mã; cột mới, loại mới và hồ sơ đã mang loại mới ở lại khi phát hành lại bản trước (mục Hoàn tác).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1 (ba vế của cùng một quyết định 3 ở mục 5 bản thiết kế). Có một chỗ sửa ADR đã duyệt mà chủ cần thấy (Đ6, ADR-0098 Đ3b). Trang ghép ở cuối tệp, vì hai bảng dùng chung nhận thêm loại dữ liệu mới (CLAUDE.md §9).
- **Xây trên lỗ đang hở: HC-5.19** (migration thêm cột, điền dữ liệu cũ, gieo một loại). Cần câu cho phép của chủ, ghi khoá `xay_tren_cho_phep_adr_0250` vào `docs/quyen-hoan.json`.
- **Sửa hoặc thay ADR cũ** (ghi dòng trỏ ở trạng thái văn bản cũ khi thi công, không sửa thân): ADR-0011 điều 1 (vai sinh ra khi lập đơn); ADR-0077 điều 3 («bên đặt là khách lẻ ⇒ không người hưởng»: không còn được xác nhận với đơn mới); ADR-0098 Đ2 (cả hàng «từ 2 hồ sơ» với người không xem được hồ sơ: nay là nháp, chưa xác nhận được), Đ3b, Đ4 (xem Đ6); ADR-0117 đ1 (thêm, tắt, bật loại đối tác: **trừ** loại `LD_MUA_MOI`, không tắt được) và đ3 (người lập đơn gắn được đúng một loại, chỉ trong lô lưu đơn); ADR-0212 Đ1 (danh sách vai đăng ký được trừ loại mới); ADR-0238 mục «Bổ sung sau duyệt 5/12 — Phần 3», phần dấu đã xoá của loại đối tác (loại `LD_MUA_MOI` không vào Thùng rác được); ADR-0116 mục Quyết định số 3 (định nghĩa «khách thuần», xem Đ7); ADR-0182 Đ1 mục 1 (định nghĩa «đơn đại lý» nay đọc dấu chụp với đơn đã rời nháp, xem Đ4).
- **Quyết thêm một điểm ADR-0117 đ7 để ngỏ:** gộp hồ sơ sau khi đơn đã xác nhận không đổi dấu «đơn đối tác» của đơn (ADR-0068 về gộp hồ sơ giữ nguyên, xem Đ4).
- **Giữ:** ADR-0117 đ4; ADR-0146 (luật «không bán» theo loại); ADR-0185 (tài khoản Đối tác chưa có vai trò bị chặn gửi); ADR-0209 (cấp cho đối tác tự đăng ký); ADR-0170, 0175 Đ2, 0178, 0225 Đ2, 0230 (nay áp cho mọi đơn mới); ADR-0001 mục 5 (không chép số đăng nhập); ADR-0246 (văn phòng ghi thay); ADR-0243.

## Bối cảnh (đọc mã ngày 9/12/2026, bản chính `aaafad79b`, bản chạy thật 3.82)

- **Không có cột «loại khách».** Đơn là «đơn đối tác» khi bên đặt (`orders.booker_party_id`) đang mang một vai có trong danh sách được hưởng hoa hồng. Các nơi đọc điều này theo vai **hiện tại** của bên đặt: cờ `bookerLaDoiTac` của chi tiết đơn (câu `BOOKER_LA_DOI_TAC` và hàm `bookerLaDoiTacCuaDon`, `src/modules/orders/repository.ts`; route trong `src/modules/orders/index.ts` đọc lại cờ này), diện đối tác của cổng vé (`dienDoiTacCuaDon`, `src/modules/orders/index.ts`), mẫu biên nhận (`mauBienNhan`, `src/modules/receipt/rules.ts`), cờ đơn đại lý của phiếu công nợ (`DON_DAI_LY_NHIEU`, `src/modules/orders/thuong-mai-repo.ts`; định nghĩa «đơn đại lý» của ADR-0182 Đ1 mục 1). Dấu «chỉ thu hộ tiền mặt» (`partner_cash_only`) là chụp ở câu xác nhận (`ORDER_CONFIRM`, `src/modules/orders/chang-hanh-khach-repo.ts`) và được `changeBooker` tính lại khi «Đổi khách». Hệ quả hôm nay: gắn loại đối tác cho một hồ sơ khách cũ thì các đơn «khách lẻ» đã xác nhận của hồ sơ đó đổi mẫu biên nhận, mọc phiếu công nợ, vé có thể bị khoá lại.
- **Một nơi đọc nữa, giữ nguyên có chủ đích:** danh sách «đơn chờ chụp bù» của Kế toán (`CHO_CHUP_BU`, `src/modules/orders/thuong-mai-repo.ts`) gắn nhãn lý do «có người hưởng» / «khách lẻ» theo một định nghĩa rộng hơn (tính cả vai bên ngoài chưa được hưởng). Đó là gợi ý lý do cần chụp bù, không phải phán «đơn đối tác», nên bản này không đổi nó.
- **Lưu đơn sinh hồ sơ:** `resolveBooker` (`src/modules/orders/service.ts`) tạo thẳng hồ sơ cá nhân + số chính + vai `CUSTOMER` trong cùng lô (ADR-0011 điều 1), **không tra trùng theo số**: ADR-0098 (tra trùng, duyệt 3/10) chưa có trong mã. Không có bên đặt thì vẫn lưu và xác nhận được («khách lẻ»).
- **Câu xác nhận và một định nghĩa:** «là đối tác» đang viết tay ở ít nhất năm câu SQL của `orders` (`ORDER_CONFIRM`, `BOOKER_LA_DOI_TAC`, `DON_DAI_LY_NHIEU`, câu tính lại `partner_cash_only` của `changeBooker`, `CHO_CHUP_BU`); bốn câu đầu không loại công ty chủ, trong khi hàm `nguoiHuongCua` của pricing và `CHO_CHUP_BU` loại công ty chủ.
- **Số điện thoại:** `normalizePhone` (`src/shared/phone.ts`) chỉ nhận số Việt Nam; dùng chung cho số đăng nhập và số của hồ sơ. ADR-0098 Đ4 chọn phương án B cho số nước ngoài và ghi nợ «chuẩn hoá số quốc tế».
- **Loại đối tác là dữ liệu** (ADR-0117): dòng `pty_role_type` nhóm `OTHER` mang cờ loại đối tác, cộng dòng `prc_beneficiary_role`. Cờ của một vai không đổi được khi đã có hồ sơ dùng (trigger của migration 0095), nên không biến vai `CUSTOMER` thành loại đối tác được. `vaiDangKyDuoc` (`src/modules/parties/index.ts`) tự đưa mọi loại đối tác đang bật vào danh sách đăng ký công khai (ADR-0212). Vai trò vào được Thùng rác (ADR-0238 Phần 3).
- **«Khách thuần»** cho phần phân định trách nhiệm (`v_pty_khach_thuan`, `v_pty_co_vai_khac_khach`, migration 0135): hồ sơ chỉ mở vai `CUSTOMER`. Trigger `bil_attribution_ruling_check` cấm chọn khách thuần làm bên chịu.
- **Bản chạy thật:** dữ liệu đơn còn là dữ liệu thử (lời chủ 5/12); ADR-0245 đã xoá cả cấp độ đại lý và mức hoa hồng ngày 8/12. **Chưa kiểm** bản chạy thật hiện có cấp nào, «cấp 6» có còn không.

## Quyết định

### Đ1 — Loại đối tác «Khách lẻ» cho người mua mới

- Migration gieo một loại: mã cố định `LD_MUA_MOI` (khai một lần ở `src/shared/roles.ts`), tên hiện «Khách lẻ» (mục 7 bản thiết kế, phương án đứng đầu), nhóm `OTHER`, cờ loại đối tác, đang bật, có trong danh sách được hưởng. Không gieo cấp, không gieo mức.
- **Đổi tên được; KHÔNG tắt được, KHÔNG đưa vào Thùng rác được** (máy chủ trả 409), vì tắt nó thì mọi đơn của người mua mới bị giữ. **Không vào danh sách vai mở đăng ký công khai** (ngoại lệ có tên ở `vaiDangKyDuoc`). Không sinh quyền đăng nhập.
- **Cấp:** sau phát hành, Kế toán gán loại này vào một cấp bằng nút «Gán cho vai trò» ở màn Cấp độ đại lý (ý chủ: cấp 6) và đặt mức hoa hồng phạm vi «mọi dịch vụ» cho cấp đó (0 % cũng là một mức). Thiếu mức thì đơn của người mua mới kẹt ở bước «Khách đã trả đủ» (mục 4 điểm 4 bản thiết kế). Màn Cấp độ đại lý hiện câu nhắc khi việc này chưa xong; kiểm dữ liệu có luật cảnh báo `R-PRC-MM1`.

### Đ2 — «Bảo đảm là đối tác» trong cùng lô lưu đơn

Máy chủ tra theo số đã chuẩn hoá trước (ADR-0098 Đ1), rồi:

| Tình huống | Người có quyền xem hồ sơ (Bán hàng, Kế toán, Quản trị…) | Người không xem được hồ sơ (Thực tập) |
|---|---|---|
| Người mới, không hồ sơ cá nhân nào trùng số | Tạo hồ sơ cá nhân + số chính + loại «Khách lẻ» (không còn vai `CUSTOMER`) | Như cột bên |
| Trùng đúng một hồ sơ, hoặc chọn một hồ sơ, đã là đối tác được hưởng | Dùng hồ sơ đó, không ghi thêm gì | Dùng hồ sơ đó; chỉ nhận câu «Khách này đã có hồ sơ, hệ thống dùng lại.», không nhận tên hay mã hồ sơ |
| Hồ sơ cá nhân chưa mang vai bên ngoài hay loại đối tác nào, không phải nội bộ (ví dụ chỉ có `CUSTOMER`, hoặc chưa có vai) | Mở thêm loại «Khách lẻ», cùng lô | Như cột bên, kèm câu «dùng lại» |
| Hồ sơ nội bộ (vai nội bộ, hoặc tài khoản gắn hồ sơ giữ quyền nội bộ) | 409, câu «nhân viên Tour Đảo» | Nháp lưu không bên đặt, câu chung |
| Hồ sơ có vai bên ngoài hoặc loại đối tác nhưng không được hưởng (ví dụ tài xế đối tác, loại đã tắt) | 409, câu «chưa được hưởng hoa hồng»; không tự thêm vai | Nháp lưu không bên đặt, câu chung |
| Tổ chức chưa là đối tác; hồ sơ đã ngưng | Từ chối như hôm nay | Như cột bên |
| Từ 2 hồ sơ trùng số | 409 kèm danh sách (chỉ mã và tên) để chọn một, rồi đi tiếp theo các dòng trên | Nháp lưu không bên đặt, câu chung |

- **Người làm được:** đúng người đang được lập hoặc sửa đơn đó (như ADR-0011 điều 1). **Tài khoản Đối tác không bao giờ đi nhánh này:** máy chủ vẫn ép bên đặt theo tư cách như hôm nay.
- **Hai người cùng lập đơn cho một số mới cùng lúc:** chỉ một hồ sơ được tạo (câu chèn hồ sơ chỉ chạy khi chưa có hồ sơ mang số đó); lệnh thua tự chạy lại một lần và dùng lại hồ sơ kia; không ai nhận lỗi 500 (ADR-0098 Đ5).
- **Nhật ký cùng lô:** dòng `party_created` như cũ; thêm hành động «Thêm đối tác khi lập đơn» khi gắn loại cho hồ sơ có sẵn (ai, hồ sơ, mã loại; không số điện thoại).
- Dòng vai `CUSTOMER` cũ giữ nguyên; hồ sơ khách cũ không bị chuyển hàng loạt (mục 6 điểm 5 bản thiết kế).

### Đ3 — Đơn mới phải có đối tác, ở mọi lối

- **Lưu** (`POST /api/orders`, `PUT /api/orders/:id`): thân phải mang bên đặt. Thiếu ⇒ 400 «Chọn đối tác cho đơn.» Chỉ áp cho người không giữ quyền Đối tác. Ngoại lệ duy nhất: các ô «nháp lưu không bên đặt» của cột Thực tập ở Đ2.
- **Xác nhận**, ở cả ba cửa (xác nhận trực tiếp, «Còn vé, xác nhận đơn», «Gửi đơn» tự xác nhận): bên đặt phải đang là đối tác được hưởng. Thiếu bên đặt ⇒ 409 «Đơn chưa có đối tác. Chọn đối tác rồi xác nhận.»; bên đặt không được hưởng ⇒ 409 «chưa được hưởng hoa hồng». Mã chặn của ADR-0185 (tài khoản Đối tác chưa có vai trò) đứng trước, không bị mã mới che.
- **«Đổi khách»** (`PUT /api/orders/:id/booker`): bên đặt mới phải là đối tác; không còn lối bỏ gắn.
- **Lớp cơ sở dữ liệu:** chính câu xác nhận `ORDER_CONFIRM` thêm vế «bên đặt là đối tác»; chạy thẳng câu này cho một nháp không bên đặt thì không dòng nào đổi.
- **Nháp cũ chưa có đối tác** (có sẵn trước bản này): phải chọn đối tác rồi mới lưu lại hay xác nhận.
- **Từ bản này, năm luật của đơn đối tác áp cho mọi đơn mới** (mục 4 bản thiết kế, chủ đã duyệt 7/12): Công ty chỉ thu hộ tiền mặt, biên nhận không có mã QR; vé Tour Đảo mở theo cổng tiền, trừ đơn «Trả sau»; giảm giá không vượt hoa hồng của đơn; người mua mới cần cấp có mức; dịch vụ «Trả sau theo dịch vụ» áp cho cả người mua mới.

### Đ4 — Dấu «đơn đối tác» chụp theo đơn

- Thêm cột `orders.booker_partner_snapshot` (0, 1 hoặc trống). Câu xác nhận ghi 1; «Đổi khách» chụp lại theo bên đặt mới; không đường nào khác đổi được (trigger gác: trống chỉ thành giá trị trong câu xác nhận, không quay về trống).
- **Trong cùng migration, TRƯỚC khi gieo loại mới,** điền cột cho mọi đơn đã rời nháp theo vai của bên đặt tại lúc chạy migration, **theo đúng cách bốn nơi đọc đang tính hôm nay** (không loại công ty chủ), để không đơn nào đổi giấy, tiền hay vé lúc phát hành. Bài kiểm migration ghim ca này.
- Các nơi đọc ở Bối cảnh (trừ `CHO_CHUP_BU`): đơn đã rời nháp đọc dấu; đơn nháp đọc vai hiện tại như hôm nay.
- **Một định nghĩa «là đối tác» cho mọi lần xác nhận và đọc từ bản này** (một đoạn câu SQL dựng sẵn bằng một hàm TypeScript, dùng chung cho câu xác nhận, câu «Đổi khách» và các nơi đọc đơn nháp; cơ sở dữ liệu D1 không có hàm SQL tự định nghĩa): hồ sơ đang mở một vai có trong danh sách được hưởng đang bật **và không phải công ty chủ**, thống nhất theo `nguoiHuongCua`. Hệ quả: một nháp đứng tên công ty chủ không xác nhận được (đúng Đ3).
- **Hệ quả chủ cần biết:** từ bản này, gỡ loại đối tác khỏi một hồ sơ, hoặc gộp hồ sơ, **không** còn làm đơn đã xác nhận của hồ sơ đó «thành khách lẻ»; ngược lại, gắn loại đối tác cho hồ sơ khách cũ không làm đơn cũ của họ đổi giấy, tiền hay vé. Đúng Hiến chương 5.6 (trạng thái dẫn xuất quan trọng được chụp lúc chốt).
- Kiểm dữ liệu mới `R-ORD-BD1` (mức lỗi): đơn xác nhận từ mốc phát hành mà dấu khác 1 hoặc không có bên đặt.

### Đ5 — Hồ sơ nhận số điện thoại nước ngoài (chủ chọn A ở câu 1, 7/12)

- Số của **hồ sơ**: số Việt Nam lưu `0xxxxxxxxx` như hôm nay; số nước ngoài lưu `+<mã nước><số>`, tổng 8 đến 15 chữ số, mã nước khác 84, nhận tiền tố `+` hoặc `00`. Tra trùng theo số đầy đủ như số Việt Nam. Áp ở lập đơn, Danh bạ, tra hồ sơ theo số, ô tìm đối tác.
- **Không đổi:** số đăng nhập của tài khoản (vẫn chỉ số Việt Nam) và ô «Số điện thoại khách» trên đơn.
- Câu báo số sai: «Số điện thoại không hợp lệ (số Việt Nam 10 số, hoặc số nước ngoài dạng +mã nước).»
- Thay ADR-0098 Đ4 (phương án B) và trả món nợ «chuẩn hoá số quốc tế» ghi từ 3/10.

### Đ6 — ADR-0098 làm tới đâu

- Đ1, Đ2, Đ3, Đ5: làm đủ trong bản này. Đ4: thay bằng Đ5 ở trên. Đ6 (bất biến trùng số): làm ở mức cảnh báo, mã `R-PTY-SDT1` (mã `R-PTY-7` mà ADR-0098 đặt đã bị luật khác dùng). Đ7 (chặn tạo trùng ở Danh bạ): **chưa làm**, ghi nợ.
- **Chỗ sửa ADR-0098 Đ3b (chủ cần thấy):** Đ3b viết người không xem được hồ sơ (Thực tập, tài khoản Đối tác) không nhận tên bên đặt. Bản này thu hẹp: chỉ người **không có quyền xem hồ sơ VÀ không giữ quyền Đối tác** mới không nhận mã và tên bên đặt (qua phản hồi lưu đơn, trang đơn, lịch sử). **Tài khoản Đối tác vẫn thấy tên bên đặt trên đơn của chính mình**, vì bên đặt đó là chính họ hoặc tổ chức họ thay mặt, như hôm nay. Với Thực tập đây là thay đổi thật: hôm nay mọi người xem được đơn đều nhận tên bên đặt (Đ3b đã duyệt nhưng chưa có trong mã), từ bản này Thực tập không nhận nữa. Phương án khác: giữ nguyên chữ Đ3b (tài khoản Đối tác không thấy tên bên đặt cả trên đơn mình), đổi hiển thị hiện có của màn đối tác.

### Đ7 — «Khách thuần» với phần phân định trách nhiệm

Hồ sơ chỉ mang `CUSTOMER` và/hoặc «Khách lẻ» vẫn là **khách thuần**: không bao giờ bị chọn làm bên chịu trong phân định trách nhiệm (ADR-0116, mục Quyết định số 3), vì với phần đó họ vẫn là khách cuối. Dựng lại hai view `v_pty_khach_thuan` và `v_pty_co_vai_khac_khach` coi «Khách lẻ» như `CUSTOMER`. Trigger `bil_attribution_ruling_check` không đổi.

## Chữ trên màn

Theo mục 7 bản thiết kế (phương án đứng đầu, chủ không chọn khác): «Khách lẻ» (tên loại); «＋ Thêm đối tác mới»; «Điền lại theo đối tác»; «Chọn đối tác cho đơn.»; «Đơn chưa có đối tác. Chọn đối tác rồi xác nhận.»; «Hồ sơ này là nhân viên Tour Đảo nên không đứng tên đơn được. Chọn đối tác khác.»; «Hồ sơ này chưa được hưởng hoa hồng. Nhờ Quản trị gắn loại đối tác ở Danh bạ.»; «Chưa gắn được đối tác cho số này. Văn phòng sẽ gắn.»

**Bốn câu mới chưa có ở mục 7, ghép từ chữ đang có, đưa ra để chủ thấy:**
1. «Khách này đã có hồ sơ, hệ thống dùng lại.» (ADR-0098 Đ3)
2. «Có nhiều hồ sơ trùng số này. Chọn một hồ sơ.»
3. Câu nhắc ở màn Cấp độ đại lý: «Loại «Khách lẻ» chưa được gán cấp, hoặc cấp của nó chưa có mức cho mọi dịch vụ. Đơn của người mua mới sẽ bị giữ ở bước «Khách đã trả đủ».»
4. Chữ nhỏ cạnh dòng tìm thấy hồ sơ chưa là đối tác: «sẽ thành đối tác khi lưu» (có ở khung vẽ lát B).

Giao diện (lát B): màn Tạo đơn của văn phòng và bảng «Đổi khách» chỉ còn một ô «Đối tác *»; bỏ công tắc «Đơn của: Khách lẻ | Qua đối tác», khung «Đúng, qua …», nút «Điền thông tin đối tác», dòng «Hồ sơ khách: chưa liên kết (không bắt buộc)»; giữ nút «Điền thông tin của tôi». Chọn đối tác xong, tên và số chính của đối tác tự vào hai ô khách khi ô trống hoặc đang mang giá trị tự điền; ô đã sửa tay thì giữ và hiện «Điền lại theo đối tác». Người không xem được hồ sơ chỉ được tự điền tên. Màn của tài khoản Đối tác không đổi. Ảnh thật hai khổ 390 và 1280 trình chủ duyệt trước lệnh nhập.

## Đối chiếu

- **Theo Oracle:** một người một hồ sơ, vai đứng sau; tra trùng trước khi tạo (Oracle 1). Tạo hồ sơ, gắn loại và lưu đơn là một lệnh, một lô, có nhật ký (Oracle 2). Điều kiện xác nhận nằm trong chính câu cập nhật của cơ sở dữ liệu, không chỉ ở máy chủ (Oracle 3). Ai được gắn loại: người lập hoặc sửa đơn đó, máy chủ quyết (Oracle 4).
- **Theo MWG:** một sự thật (T1): «đơn đối tác» có một định nghĩa và một dấu chụp; chặn tại nguồn (T3); từng bước nhỏ (T4): bản này chưa đụng phí đưa đón (bản 4), không đổi cổng mở vé, không chuyển hàng loạt hồ sơ khách cũ.
- **Hiến chương:** 2.1 (một hồ sơ nhiều vai), 5.1 (luật ở cả cơ sở dữ liệu lẫn máy chủ), 5.3 (câu ghi của `parties` do module đó công bố, `orders` ghép lô), 5.6 (chụp lúc chốt), 5.12 (nhật ký cùng lô), 5.27 (chữ mới đưa chủ thấy).
- **Kernel 18:** dòng 2 (Bên, vai: loại mới, số nước ngoài), 4 (Quyền: người lập đơn gắn loại), 5 (Vòng đời đơn: điều kiện xác nhận), 10 (Bản chụp: dấu đơn đối tác). Tờ khai `docs/kernel-18.md` sửa trong cùng lần lưu thi công.
- **Chọn:** gieo một loại đối tác bằng cơ chế loại là dữ liệu của ADR-0117. Không lệch tiêu chí nào; không dùng trường mở rộng tự do (Hiến chương 5.2).

## Phương án bị loại

- **Dùng loại «Cộng tác viên» cho người mua mới:** kéo theo mức và luật «không bán» riêng của cộng tác viên (mục 6 điểm 1 bản thiết kế).
- **Biến vai `CUSTOMER` thành loại đối tác:** phải gỡ trigger bất biến của ADR-0117 và lật mọi khách cũ cùng lúc.
- **Không chụp dấu, đọc vai hiện tại như hôm nay:** hồ sơ khách cũ được gắn loại thì đơn cũ đổi giấy, tiền, vé (điều phải tránh ở mục 8 bản thiết kế).
- **Một hồ sơ chung cho khách số nước ngoài** (phương án B câu 1): chủ đã chọn A.

## Hệ quả

- **Một migration** (số đã giữ: 0208; 0209 dự phòng): thêm cột, điền đơn cũ, trigger gác cột, dựng lại hai trigger liệt kê cột của `orders` (`orders_delivered_lock`, và `orders_trash_frozen_update` vì migration 0196 đòi thêm cột nào vào `orders` thì phải liệt kê lại; kế hoạch bỏ sót trigger thứ hai), gieo loại, dựng lại hai view, thêm mốc `R-ORD-BD1`.
- **Song song với phiên «Điểm đến» bản 1:** phiên đó cũng dựng lại `orders_delivered_lock` và `orders_trash_frozen_update` trên bảng `orders`. Bản nào nhập sau phải dựng lại trigger với danh sách cột của bản đã nhập trước cộng cột của mình, gộp bản chính và chạy lại đủ bộ kiểm.
- **Bộ kiểm tự động:** khoảng 66 kịch bản e2e và 50 tệp bài đang lập đơn «khách lẻ» rồi xác nhận phải chuyển sang «mọi đơn có đối tác»; hành vi chỉ còn ở đơn cũ (QR giá bán lẻ, chuyển khoản thẳng cho Công ty, giảm giá tự do, vé tự mở) giữ bài kiểm bằng một hàm dựng «đơn khách lẻ kiểu cũ». Nếu nhóm bài phải sửa kỳ vọng vượt 25 tệp thì dừng, báo chủ. Hai tệp điều khiển việc kiểm (`tests/e2e/lib.mjs`, `scripts/audit-checks.mjs`) bị sửa nên lệnh nhập sẽ hỏi lý do.
- **Triển khai:** bật bảo trì trước; áp migration; Kế toán gán cấp và đặt mức «mọi dịch vụ» cho «Khách lẻ»; chủ chạy kiểm dữ liệu chỉ đọc thấy `R-PRC-MM1` đã hết; rồi mới tắt bảo trì.
- **Nợ ghi sẵn:** ADR-0098 Đ7 chưa làm; «người lập là tài khoản Đối tác thuần» vẫn đọc quyền hiện tại; nút «Điền thông tin của tôi» chép số đăng nhập (có từ trước).

## Hoàn tác

Phát hành lại bản trước. Cột mới, loại «Khách lẻ» và hồ sơ đã mang loại đó để nguyên (bản cũ coi «Khách lẻ» là một loại đối tác thường; đơn của người mua mới vẫn là đơn đối tác theo vai hiện tại). Bản cũ không đọc dấu chụp, nên với hồ sơ khách cũ đã được gắn loại trong thời gian chạy bản mới, các đơn cũ của họ sẽ đọc lại theo vai hiện tại như trước bản này.

## Trang ghép ngắn (CLAUDE.md §9)

1. **Bảng chạm và loại dữ liệu mới:** `orders` thêm cột dấu chụp; `pty_role_type` và `prc_beneficiary_role` thêm loại «Khách lẻ»; `pty_party_role` nhận thêm vai «Khách lẻ» do lô lưu đơn ghi (trước chỉ `CUSTOMER`); `pty_contact_point` nhận số nước ngoài; `audit_log` một hành động mới; `ord_audit_cutoff` một mốc.
2. **Bản đồ quyền:** không thêm ô quyền nào. Người có `order.create` hoặc đang sửa đơn được gắn đúng loại «Khách lẻ» cho hồ sơ, chỉ trong lô lưu đơn. Người không có quyền xem hồ sơ không nhận thêm tên, mã hay vai của hồ sơ người khác qua ô tìm, câu báo lỗi, trang đơn, lịch sử.
3. **Cổng canh cửa:** lưu đơn (400), ba cửa xác nhận (409), «Đổi khách», câu xác nhận trong cơ sở dữ liệu. **Chỗ ẩn / hiện đổi nghĩa:** công tắc «Đơn của» biến mất; ô tìm đối tác nay hiện thêm hồ sơ cá nhân chưa là đối tác (chỉ cho người xem được hồ sơ, chỉ khi tìm theo số); nút tắt và nút Xoá của loại «Khách lẻ» bị máy chủ từ chối.

## Câu duyệt mẫu

«Duyệt ADR-0250; cho phép xây trên HC-5.19, có ghi lý do.»

Muốn chọn khác ở Đ6 thì thêm vế: «…, tài khoản Đối tác cũng không thấy tên bên đặt».

Lý do gợi ý cho HC-5.19: migration thêm một cột cho phép trống, điền dấu cho đơn cũ theo đúng cách bốn nơi đọc đang tính hôm nay (không đổi giấy, tiền, vé của đơn nào), gieo một loại đối tác, dựng lại hai view và hai trigger; không xoá dòng nào; phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 3/12/2026; dữ liệu đơn trên bản chạy thật vẫn là dữ liệu thử.
