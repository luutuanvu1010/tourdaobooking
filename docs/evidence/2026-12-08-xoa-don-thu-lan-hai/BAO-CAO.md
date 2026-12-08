# Chạy thử tệp xoá của ADR-0245 trên dữ liệu mẫu (2026-12-08)

Hồ sơ có ngày. Người chạy: phiên thi công (AI), trên máy, không lệnh nào chạm bản chạy thật. Wrangler 4.135.0 (bản đã khoá); thư mục gốc của chủ đang cài 4.147.0, đường áp tệp giống nhau (đã đọc mã cả hai).

## Dữ liệu mẫu

`CI=1 E2E_GIU_D1=1 npm run test:e2e`: 105/105 kịch bản xanh, ba nhóm, ba cơ sở dữ liệu D1 trên máy.

| Nhóm | Đơn | Phiếu thu | Chuyến | Vé đã cấp | Mức hoa hồng | Cấp |
|---|---|---|---|---|---|---|
| 1 | 209 | 25 | 11 | 0 | 2 | 0 |
| 2 | 122 | 43 | 37 | 23 | 13 | 5 |
| 3 | 175 | 21 | 17 | 14 | 11 | 7 |

## Kết quả

1. **Chốt chặn dừng thật** (`chay-thu.mjs --tran-thap`, bản chụp nhóm 1 lúc có 133 đơn, trần đơn 132): `wrangler d1 migrations apply --local` dừng với «CHOT_CHAN_ADR_0245 don: số đơn nhiều hơn số đã đếm, chưa xoá gì»; đếm lại mọi bảng và vân tay lược đồ không đổi.
2. **Chạy trọn vòng** (`chay-thu.mjs --tran-theo-ban-thu`) trên cả ba nhóm: tệp chạy hết; sáu số về 0; phần giữ nguyên số dòng; lược đồ giống hệt; `PRAGMA foreign_key_check` sạch; `audit-invariants --strict` đạt trước và sau; không vi phạm mới.
3. **Nền tảng sau khi xoá** (`chay-lai-e2e.mjs` trên bản đã xoá của nhóm 1): xanh `bien-lai` (lập đơn, xác nhận, ghi thu có biên lai), `ve-dien-tu`, `gui-don` (tài khoản đối tác gửi đơn khi không còn cấp nào), `dang-ky` (duyệt phiếu khi bảng «Cấp cho đối tác tự đăng ký» trống). Đỏ `orders`, `xac-nhan-don`, `muc-ta`: không đăng nhập được hai tài khoản thử vì nhóm 1 đã đổi mã PIN của chúng trước đó; bảng tài khoản không bị tệp xoá đụng tới. Ba kịch bản này **chưa kiểm được** sau khi xoá.
4. **Lỗi tìm thấy nhờ chạy qua wrangler:** lệnh đếm ban đầu ghép 40 bảng bằng `UNION ALL` và hỏng «too many terms in compound SELECT» trên D1; đã đổi sang mỗi bảng một câu.

## Hai điểm «chưa kiểm» ở cuối Phụ lục ADR

- Vé bị chuyển sang huỷ không kèm lý do: màn kho vé hiện nhãn «Đã huỷ», không có dòng giờ, người, lý do (`web/ve-kho-huy.ts` chỉ in dòng đó khi có giờ huỷ). Vé chưa mở ảnh nhập lại được sau khi huỷ lô (đường «huỷ lô chưa cấp»); vé đã mở ảnh bị trigger chặn. Đã kiểm ở mức cơ sở dữ liệu trong `src/xoa-don-thu-lan-hai.test.ts`; chưa bấm trên màn hình.
- Bảng «Cấp cho đối tác tự đăng ký» trống: mã coi như «chưa đặt» (`capMacDinhChoDuyet` trả rỗng), người được duyệt không nhận cấp riêng; kịch bản `dang-ky` xanh trên bản đã xoá.

## Bảng giữ lại còn mang mã của dòng đã xoá (`quet-ma-mo-coi.mjs`)

Không tự mở rộng phạm vi; nêu cho chủ dự án.

- `lg_lan_gui.ket_qua` (sổ chống ghi trùng): đường dẫn tới đơn và chuyến đã xoá, chỉ có mã. Chỉ lộ ra khi cùng một vé gửi lại.
- `prc_transfer_fee_condition.value`: 3 dòng điều kiện phí đưa đón ghi **mã cấp** đã xoá (nhóm 2). Điều kiện đó không còn khớp đối tác nào tới khi có cấp trùng mã được nhập lại.
- `audit_log`: dòng không gắn đơn nói về chuyến, lịch hẹn chặng, chi phí chuyến, mức hoa hồng và cấp đã xoá. Dòng về mức hoa hồng và cấp là chủ ý của ADR (Đ1 mục 6). Dòng cùng mã với `vc_leg_appt_ack`, `vc_trip_cost_line` và dòng trỏ tới chuyến thì ADR không nói tới: ADR chỉ xoá dòng đi đôi với **sự kiện** chuyến.

## Chưa làm

Bản sao lưu đã mã hoá (`chay-thu.mjs --sao-luu`) chưa chạy: cần khoá của chủ. Hành vi của D1 trên bản chạy thật (hoàn tác cả tệp, dạng thông báo lỗi) chưa quan sát.
