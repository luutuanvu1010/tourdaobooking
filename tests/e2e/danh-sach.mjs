// MỘT nguồn danh sách kịch bản e2e (ADR-0179 Đ1.3): tests/e2e/run.mjs (chạy) và scripts/kiem-phan.mjs (chia phần trên GitHub, máy kiểm "hợp các phần =
// toàn bộ") cùng đọc ở đây. Tệp KHÔNG có tác dụng phụ (không dựng D1, không bật máy chủ) để nhập được từ bài kiểm. Tệp điều khiển việc kiểm (Đ2.3).

// "feedback" đứng TRƯỚC "maintenance": cổng bảo trì của router chặn mọi route cần đăng nhập, nên kịch bản Góp ý không được chạy khi chế độ bảo trì còn đang bật dở.
// "bangtin" (ADR-0022) đứng SAU "company", TRƯỚC "maintenance": tự bật/tắt bảo trì ở ca 10 và khôi phục ở `finally`, không đụng salesB/field mà "passkey" đổi.
// "thongbao" (ADR-0034) đứng SAU "bangtin", TRƯỚC "maintenance": chỉ đọc hộp thông báo (không tự bật/tắt bảo trì); cổng bảo trì của router
// chặn mọi route cần đăng nhập nên phải chạy trước khi "maintenance" bật dở.
// "roles" (ADR-0018) đứng TRƯỚC "passkey": đổi vai của tài khoản superAdmin (quyền giữ nguyên) và tạo tài khoản mới — không đụng salesB/field của passkey.
// "van-chuyen" (ADR-0040) đứng SAU "roles", TRƯỚC "passkey": tạo tài khoản tài xế + hồ sơ + xe dùng một lần (SĐT ngẫu nhiên, biển số theo Date.now()), đổi ngưỡng
// "sắp hết hạn" rồi khôi phục 30 ở `finally`; không đụng salesB/field của passkey.
// "tai-xe-doi-tac" (ADR-0048) đứng SAU "van-chuyen", TRƯỚC "passkey": tạo tài khoản / hồ sơ / nhà xe / xe dùng một lần (SĐT ngẫu nhiên, biển số theo Date.now()),
// gửi hai tin thông báo KHÔNG quan trọng rồi thu hồi ở `finally`; chèn SQL thử trigger chỉ vào tài khoản của chính kịch bản (SQL vào salesA luôn bị chặn — không đổi gì).
// "chinh-sach-dieu-phoi" (ADR-0049 lát 1.1) đứng SAU "tai-xe-doi-tac", TRƯỚC "passkey": đổi chính sách điều phối / hạng bằng / điều kiện xuất bến (bảng CHỈ THÊM)
// rồi ở `finally` THÊM dòng khôi phục giá trị gieo và đóng điều kiện đã thêm; không đụng salesB/field của passkey.
// "dieu-phoi", "tai-xe-cuoc" (ADR-0049 Task A13 / A15) đứng SAU "chinh-sach-dieu-phoi" (chính sách, điều kiện gieo đã khôi phục), TRƯỚC "passkey": tạo tài khoản
// tài xế / xe / đơn / chuyến dùng một lần (SĐT ngẫu nhiên, biển số theo Date.now()), chuyến chạy NGÀY MAI (cửa sổ xuất bến 48 giờ — ADR-0096); không đụng salesB/field của passkey.
// "tu-choi-bao-ban" (ADR-0053 D7–D9, A4) đứng SAU "tin-chuyen", TRƯỚC "xe-tren-don": tài khoản / nhà xe / xe / chuyến dùng một lần (SĐT ngẫu nhiên, biển số theo Date.now(), chuyến D+2…D+4 và một chuyến +1 giờ cho ca quá hạn); không đổi chính sách, không đụng salesB/field.
// "cho-chay-thieu-giay" (ADR-0184 việc 3) ngay sau "dieu-phoi", cùng khuôn: tài xế / xe thiếu Bảo hiểm / đơn / chuyến dùng một lần, chuyến NGÀY MAI; dọn bằng kết thúc gián đoạn;
// không đổi chính sách, salesB/field.
// "khung-ban-xe" (ADR-0055 VK2-A, Vận chuyển Đợt 3) ngay sau "dieu-phoi", cùng khuôn: tài xế / xe / chuyến dùng một lần (D+3…D+5); rút mọi khung bận của xe thử
// ở `finally`; chuyến của tài xế thử nằm trên xe thử nên không chạm kịch bản khác.
// "cam-ket-xe" (ADR-0056 VK3-A, Vận chuyển Đợt 7) ngay sau "khung-ban-xe", cùng khuôn: Đối tác / tài xế / xe / đơn / chuyến dùng một lần, chuyến NGÀY MAI; không đụng salesB/field.
// "dieu-chinh-khan-cap" (ADR-0104 Đ1) ngay sau "cam-ket-xe", cùng khuôn: tài xế / hai xe / chuyến dùng một lần (không đơn) — một chuyến sau 2 giờ (dưới mốc), hai chuyến
// sau 2 ngày; không đụng chính sách, salesB/field.
// "dong-bo-chuyen" (ADR-0104 Đ2) ngay sau "dieu-chinh-khan-cap", cùng khuôn: tài xế / xe / hai đơn / chuyến dùng một lần, chuyến NGÀY MAI; dùng field làm HDV phụ
// trách (chỉ sửa số khách đơn của chính kịch bản — không đổi PIN / quyền).
// "dua-don-dau-cuoi" (kế hoạch giao diện Đưa đón 2026-10-01, tiêu chí 5) ngay sau "dieu-phoi", cùng khuôn: tài xế / xe / đơn / chuyến dùng một lần, chuyến NGÀY MAI.
// "xe-tren-don" (ADR-0059) ngay sau "tai-xe-cuoc", cùng khuôn: tài xế / xe / đơn / chuyến / tài khoản lai dùng một lần, chuyến NGÀY MAI; không đụng salesB/field.
// "xe-dang-chay" (ADR-0052 D5 — Vận chuyển Đợt 5) ngay sau "xe-tren-don", cùng khuôn: tài xế / xe / đơn / chuyến dùng một lần, chuyến NGÀY MAI (xuất bến sớm);
// dọn bằng kết thúc gián đoạn; không đụng salesB/field.
// "chuyen-khach" (gói A5 — ADR-0111) ngay sau "xe-dang-chay", cùng khuôn: tài xế / xe / đơn / chuyến dùng một lần, chuyến NGÀY MAI (xuất bến sớm). Đổi chính sách
// điều phối (chờ 1 phút, tắt tự đồng ý) rồi KHÔI PHỤC (10 phút, bật) ở `finally`; có một lần chờ thật ~1 phút (hết hạn đề nghị); không đụng salesB/field.
// "dieu-phoi-chay-dua" (TC-33, Task A14) sau đó: 10 yêu cầu xếp song song vào chuyến 3 chỗ trên dữ liệu dùng một lần (chạy riêng: npm run test:e2e -- dieu-phoi-chay-dua).
// "coc-don-huy" (ADR-0089, năm lỗi tiền Đợt 1) đứng ngay sau "so-tien", TRƯỚC "passkey": dùng salesA/admin/kế toán/superAdmin/field, tự cài/gỡ trigger thử.
// "qr-thanh-toan" (ADR-0108 + ADR-0092 Đ6) đứng ngay sau "coc-don-huy", TRƯỚC "chong-ghi-trung" và "passkey": dùng superAdmin/salesA/salesB/admin/kế toán/field/fieldB (không đổi tài khoản dùng chung);
// cài một tài khoản nhận tiền cho công ty chủ (bảng chỉ-thêm: dòng cũ đóng, không xoá được — không đổi công ty chủ) và lập đơn dùng một lần; mã giao dịch theo Date.now() nên chạy lại không va chạm.
// "so-tien" (sổ tiền lượt 1 — ADR-0024/0025/0026) đứng TRƯỚC "passkey": dùng field/fieldB/salesA/kế toán; tự cài/gỡ trigger thử trên D1 tạm
// (ca R1, F6) — gỡ ở `finally`.
// "giao-dien" (ADR-0087) đứng SAU "tro-ly", TRƯỚC "maintenance": tự bật/tắt bảo trì ở ca 7 và khôi phục ở `finally`; cổng bảo trì chặn mọi route cần đăng nhập nên không được chạy khi bảo trì còn bật dở.
// "tro-ly" (ADR-0066) đứng SAU "thongbao", TRƯỚC "maintenance" (cổng bảo trì chặn mọi route cần đăng nhập): dựng máy OpenAI GIẢ trên cổng E2E_OPENAI_PORT
// (máy chủ trỏ vào nó bằng --var OPENAI_BASE_URL dưới đây); đổi cài đặt trợ lý rồi KHÔI PHỤC (bật, 5 USD, 30 câu) ở `finally`; tạo tài khoản dùng một lần.
// "chinh-sach-phien" (ADR-0085) đứng TRƯỚC "phien": đổi chính sách toàn hệ thống rồi KHÔI PHỤC ở finally; tài khoản thử dùng một lần + 1000 tài khoản Đối tác giả (hồ sơ đầy đủ).
// "phien" (ADR-0075 Task 4) đứng TRƯỚC "passkey": đăng nhập lại salesA nhiều lần (luật một máy đá cookie cũ) rồi `sessionMoi` để lại phiên sống; không đổi PIN/quyền của ai.
// "mau-chang" (nợ nhỏ đưa đón 2026-10-01) ngay sau "catalog", TRƯỚC "maintenance": mã dịch vụ riêng ZMC1 + một điểm đã ngưng dùng một lần; bảng mẫu chỉ-thêm.
// "khoan-nop" (ADR-0182 phần B) ngay sau "cong-no-dai-ly": tài khoản Đối tác dùng một lần, mức hoa hồng riêng của hồ sơ đó, mã danh mục riêng ZKN1; Kế toán xác nhận một khoản nộp của chính đơn đó; chỉ đọc tài khoản dùng chung.
// "khoan-nop-thay" (ADR-0246, bản 2 lát E) ngay sau "khoan-nop": hồ sơ bên đặt KHÔNG tài khoản (cá nhân, tổ chức) và một tài khoản Đối tác dùng một lần, mức hoa hồng riêng từng hồ sơ, mã danh mục riêng ZKT1; Bán hàng A lập đơn và ghi thay, Kế toán xác nhận; salesB chỉ đọc (403).
// "cong-no-dai-ly" (ADR-0182 phần A) ngay sau "bien-lai": tài khoản Đối tác dùng một lần, mức hoa hồng riêng của hồ sơ đó (không mức theo vai), mã danh mục riêng ZCN1; chỉ đọc tài khoản dùng chung.
// "bien-lai" (ADR-0196, Đợt 6A) ngay sau "qr-thanh-toan": tài khoản Đối tác dùng một lần (tên theo Date.now()), mã danh mục riêng ZBL1; chỉ đọc tài khoản dùng chung (Toàn quyền, Kế toán, Quản trị, salesA).
// "so-dai-ly" (sổ đại lý đợt 1 — ADR-0077, ADR-0078 B1) ngay sau "qr-thanh-toan": hồ sơ đại lý dùng một lần (tên theo Date.now()), thêm mức theo vai TRAVEL_AGENCY rồi ĐÓNG nó
// (bảng chỉ-thêm), thêm mức riêng cho đại lý của chính nó; KHÔNG đóng dòng điều khoản gieo sẵn `prc-st-goc-all`, KHÔNG đổi công ty chủ; dùng accountant/admin/hr/salesA/field (hr chỉ tạo hai tài khoản Đối tác dùng một lần).
// "loai-doi-tac" (ADR-0117 lần 1) ngay sau "so-dai-ly": thêm MỘT loại đối tác dùng một lần (tên theo Date.now(), chỉ chữ) + hai hồ sơ tổ chức + hai đơn; mức theo mã loại mới (không đụng
// mức của vai có sẵn), tắt rồi bật lại loại của chính nó; KHÔNG đổi công ty chủ, KHÔNG đụng tài khoản của `passkey`; dùng accountant/admin/salesA/field.
// "luat-ban" (ADR-0146, ADR-0152; kế hoạch 2026-10-30 T14) ngay sau "loai-doi-tac" (kế hoạch ghi «sau catalog», nhưng loai-doi-tac đếm «chỉ năm loại có sẵn, đều đang dùng» lúc
// đầu nên phải chạy TRƯỚC — luat-ban thêm rồi TẮT một loại dùng một lần): một loại, một đặc điểm (tắt ở cuối), hai nhóm, mã dịch vụ riêng ZLB1…ZLB5, tài khoản Đối tác (Cộng tác viên) tạo qua route;
// mọi luật kết thúc, cờ «cần xác nhận» trả về, yêu cầu mở được rút ở cuối; KHÔNG đổi công ty chủ; dùng salesA/admin/superAdmin/accountant.
// "muc-ta" (ADR-0117 lần 2) ngay sau "loai-doi-tac" (loai-doi-tac đếm «chỉ năm loại có sẵn» lúc đầu nên phải chạy TRƯỚC): hai loại + hai mức TA + hai hồ sơ tổ chức dùng một lần (tên theo
// Date.now(), chỉ chữ), hai đơn; KHÔNG gắn mức cho vai có sẵn, KHÔNG đổi công ty chủ, KHÔNG đụng tài khoản của `passkey`; dùng accountant/admin/salesA/field.
// "sua-muc" (ADR-0148 Đ1, nút «Sửa») ngay sau "muc-ta": hai loại + hai chính sách + hai hồ sơ tổ chức dùng một lần (tên theo Date.now(), chỉ chữ), một đơn, một tài khoản Đối tác
// gieo SQL; chỉ mức theo loại MỚI của chính nó — KHÔNG mức theo vai có sẵn, KHÔNG đổi công ty chủ, KHÔNG đụng tài khoản của `passkey`; dùng accountant/admin/salesA.
// "so-dai-ly-dot-2" (sổ đại lý đợt 2 — ADR-0079, ADR-0132; Task 13) ngay sau "muc-ta", TRƯỚC "khoa-thang" và "passkey": hồ sơ / tài khoản Đối tác dùng một lần (tên theo Date.now()),
// chỉ mức riêng (DOI_TAC) cho hồ sơ của chính nó — KHÔNG mức theo vai, KHÔNG loại đối tác, KHÔNG điều khoản ALL; mã dịch vụ riêng ZSD2T / ZSD2I; tự chạy audit-invariants --strict ở cuối.
// "dieu-chinh-duyet", "phan-dinh" (ADR-0115 đợt 1) ngay sau "so-tien": đơn dùng một lần, không khoá tháng, không đổi công ty chủ; dùng accountant/admin/superAdmin/field/salesA.
// "ve-dien-tu" (ADR-0153) ngay sau "sua-so-khach", TRƯỚC "khoa-thang" và "passkey": mã dịch vụ riêng ZVD1, lô vé riêng, đơn dùng một lần (huỷ ở cuối); dùng salesA/kế toán; KHÔNG ghi tiền, KHÔNG đổi công ty chủ.
// "ve-tour-dao" (ADR-0175 Đợt 1–2) ngay sau "ve-dien-tu", TRƯỚC "tach-nhiem-vu": mã dịch vụ riêng ZTD1/ZTD2/ZTD3, lô vé Tour Đảo và hãng ngoài riêng, đơn dùng một lần (ngày đi hôm nay); mã vé TD1 sinh ngẫu nhiên trong kịch bản, không in ra;
// đổi ô «Vé do ai phát» của ZTD1 rồi trả lại ở `finally`; ba tài khoản dùng một lần (Quản lý bán hàng, Tài xế, Đối tác); KHÔNG đổi công ty chủ.
// "tach-nhiem-vu" (ADR-0187 Đ3 mức (a)) ngay sau "ve-dien-tu", TRƯỚC "khoa-thang": tài khoản lai SALES + ACCOUNTING gieo SQL dùng một lần; đơn ngày đi hôm nay + 43; chỉ đánh dấu nhập kế toán và soát, KHÔNG ghi tiền thật, KHÔNG khoá tháng.
// "khoa-thang" (ADR-0080 D1; đặc tả sổ đại lý đợt 1 §12 mục 11c) đứng CUỐI, ngay trước "passkey": khoá tháng 2025-01 và 2025-02 — KHÔNG mở lại được, nên không kịch bản nào được
// ghi tiền vào năm 2025, và mọi kịch bản ghi tiền của nhóm phải chạy TRƯỚC nó.
// "hai-lop" (ADR-0074, Phần B Task 4) ngay trước "passkey": tài khoản Bán hàng dùng một lần (SĐT ngẫu nhiên) có yếu tố TOTP gieo bằng SQL (khoá E2E_MFA_KEY dưới);
// tự bật chế độ bảo trì rồi KHÔI PHỤC ở `finally`; khoá mfa:<id> của chính tài khoản đó 15 phút (ca 429 cuối kịch bản) — không đụng tài khoản dùng chung.
// "hai-lop-email" (ADR-0074 điều 4, Phần C Task 2) ngay sau "hai-lop", trước "passkey": hai tài khoản Bán hàng dùng một lần, yếu tố EMAIL / TOTP gieo bằng SQL,
// mã email gieo bằng SQL (gieoMaEmail — e2e không đọc được hộp thư); không có người gửi nên gửi mã luôn 502; khoá mfa-mail:<id> của tài khoản thử 15 phút.
// "email-dang-nhap" (ADR-0259) ngay sau "hai-lop-email", trước "passkey": bốn tài khoản Bán hàng dùng một lần, email ngẫu nhiên mỗi lần chạy; gửi mã luôn 502 (không người gửi),
// mã đặt bằng SQL vào dòng do lệnh gửi thật tạo (khuôn gieoMaEmail); không đụng tài khoản dùng chung.
// "quen-ma-pin" (ADR-0263) ngay sau "email-dang-nhap": một tài khoản Bán hàng dùng một lần, email ngẫu nhiên; thư đi trong waitUntil nên gửi mã trả 200; mã đặt bằng SQL
// (khuôn gieoMaEmail); kết thúc mọi phiên của chính tài khoản đó; không đụng tài khoản dùng chung.
// "ho-so-tep" (ADR-0123) ngay sau "ho-so-rieng-tu": hồ sơ / ảnh dùng một lần (CCCD theo Date.now()), kho R2 MÔ PHỎNG của wrangler dev trong thư mục --persist-to của nhóm; không đụng salesB/field.
// "tu-khai" (ADR-0124) ngay sau "ho-so-tep": tự khai — tài khoản Đối tác / Tài xế đối tác dùng một lần; đăng một phiên bản chính sách THỬ mỗi lần chạy.
// "xac-minh" (ADR-0125, lát H-4) ngay sau "tu-khai": Đối tác A (SQL) và B (Nhân sự tạo) dùng một lần, một phiên bản chính sách THỬ mỗi lần chạy; Quản trị đặt lại PIN của A (A dùng một lần); dùng hr/admin/superAdmin.
// "xoa-an-danh" (ADR-0126, lát H-5) ngay sau "xac-minh": Đối tác A (ẩn danh hoá — cửa MỘT CHIỀU, chỉ trên D1 tạm) và C dùng một lần; đăng chính sách THỬ (cuối cùng đăng lại bản không số ngày); dùng admin/superAdmin.
// "dang-ky" (ADR-0206 … ADR-0210, đợt 1 Task 13) ngay sau "xoa-an-danh": dùng lại chính sách riêng tư đang hiệu lực (chỉ đăng bản thử khi chưa có), Toàn quyền mở rồi ĐÓNG lại «Nhận đăng ký mới»;
//   email, SĐT, số căn cước theo Date.now(); mã email gieo bằng E2E_SESSION_SECRET (run.mjs). Dùng admin (xác minh), hr (duyệt), superAdmin (công tắc).
// "ban-hang-phu-trach" (ADR-0142, Task 5) ngay sau "xac-nhan-don" (cùng mã danh mục giả ZXN1 / ZXN2: xac-nhan-don trả cờ về trước khi nó chạy): bốn tài khoản dùng một lần (Bán hàng Y / X2 / X3, lai, Đối tác),
// một mã dịch vụ có cờ trả về ở cuối; thêm hai dòng chính sách giờ hành chính rồi trả về giá trị cũ (bảng chỉ-thêm); đơn thử dùng một lần; KHÔNG đổi công ty chủ; dùng salesA/salesB/admin/accountant/field/superAdmin.
// "nguoi-phu-trach-duyet-don" (ADR-0277 Đ1; tên tệp giữ từ ADR-0276) ngay sau "doi-tac-chua-co-vai-tro": mã danh mục riêng ZPT1 (KHÔNG BAO GIỜ đặt cờ — vé thông thường) / ZPT2 (gạt
// bật «cần» qua route thật, gạt tắt lại ở `finally`), lô vé riêng của ZPT1, ba tài khoản dùng một lần (Bán hàng Y, Đối tác, Thực tập); tắt rồi TRẢ công tắc tự xác nhận nội bộ ở
// `finally`; cuối kịch bản không để lại đơn đang chờ hay đơn chưa có người phụ trách. Dùng salesA/salesB/admin/accountant/superAdmin (chỉ đọc, không đổi PIN / quyền).
// "doi-tac-chua-co-vai-tro" (ADR-0185 Đ1) ngay sau "gui-don": mã danh mục riêng ZCV1 (cờ «không cần xác nhận» đặt tường minh), một tài khoản Đối tác KIỂU CŨ dùng một lần được
// Toàn quyền gán vai trò Cộng tác viên rồi ĐỂ LẠI (không vào danh sách ngưng — audit-invariants cuối máy kiểm trạng thái cuối); không đụng tài khoản dùng chung.
// "passkey" đứng CUỐI CÙNG: đổi PIN của salesB, tạm ngưng rồi kích hoạt lại field — mọi kịch bản CÙNG NHÓM dùng chung một D1 tạm (passkey luôn cuối nhóm của nó).
// "phi-don" (kế hoạch Phí đưa đón Đợt A+B, Task 9) ngay sau "locations", TRƯỚC "maintenance": khu vực đón + cấp đại lý dùng một lần (hậu tố theo Date.now()), mọi ngày của bảng phí ở QUÁ KHỨ xa (từ 2000, mỗi lần chạy sau lần trước ≥ 40 ngày);
// ở `finally` TẮT ngày bắt đầu áp, kết thúc mọi mức đã thêm, ngưng khu vực thử (D1 chung không còn «khu vực đang bật thiếu mức chung»); KHÔNG đổi công ty chủ; dùng salesA/admin/accountant/superAdmin.
// "phi-don-don" (Phí đưa đón Đợt C, Task 3) ngay sau "phi-don": khu vực + địa điểm dùng một lần (hậu tố theo Date.now()), mức chung từ HÔM QUA cho khu vực thử và cho khu vực đang bật còn thiếu,
// ngày bắt đầu áp NGÀY MAI rồi HÔM NAY; ở `finally` TẮT phí, kết thúc mọi mức đã thêm, ngưng khu vực thử; để lại vài đơn NHÁP thử; dùng salesA/admin.
// "phi-don-xac-nhan" (Phí đưa đón Đợt C, Task 4) ngay sau "phi-don-don": hai khu vực + địa điểm, hai cấp, hai loại đối tác, một hồ sơ tổ chức, một tài khoản Đối tác dùng một lần (hậu tố theo
// Date.now()); mã danh mục riêng ZPX1 (cờ «cần xác nhận» đặt lại mỗi lần chạy); mức quanh HÔM NAY; ở `finally` TẮT phí, kết thúc mọi mức đã thêm, ngưng khu vực thử; để lại vài đơn thử
// (có đơn ĐÃ XÁC NHẬN mang dòng phí — audit-invariants cuối máy kiểm chúng); dùng salesA/admin/accountant/superAdmin.
// "phi-don-gia-goc" (ADR-0218 Đợt 2) ngay sau "phi-don-xac-nhan": giá gốc ZE1 gieo thẳng bảng `ctl_service_transfer_price`, chương trình miễn phí tạo rồi kết thúc, `finally` tắt phí và ghi dòng giá gốc rỗng mới.
// Phí đưa đón Đợt C, Task 5: "qr-thanh-toan", "bien-lai", "cong-no-dai-ly", "sua-so-khach" mỗi kịch bản có MỘT ca phí đón dựng bằng tests/e2e/lib-phi-don.mjs (khu vực thử dùng một lần,
// bật phí từ hôm nay, `finally` tắt phí, kết thúc mức của khu vực thử, ngưng khu vực); đầu ca đòi phí đang tắt — đứng SAU "phi-don-xac-nhan" như hiện nay. Mức chung thêm cho khu vực
// đang bật còn thiếu được để MỞ (phí đã tắt nên không đổi tiền đơn nào) để kịch bản phí sau trên cùng D1 không vướng 409 prc_overlap (phi-don-don, phi-don-xac-nhan dọn cùng cách).
// "tra-luc-checkin" (ADR-0230 Đ2, Việc 11) ngay sau "tra-sau-dich-vu": đơn văn phòng + tài khoản đối tác dùng một lần (hạn mức riêng); không đổi công tắc kênh thu.
// "tien-khach-tren-don" (ADR-0284 Đ4, lát L3) ngay sau "tra-luc-checkin": ĐẶT mốc luật sổ mới trên D1 tạm rồi DỪNG ở `finally` (bảng chỉ thêm: để lại ba dòng mốc, dòng hiện hành là «dừng»);
// tài khoản đối tác dùng một lần; để lại một đơn đã xác nhận mang dấu 1.
// "so-luong-a-vi-du" (ADR-0283, ADR-0284, lát L7) ngay sau "tien-khach-tren-don": mười ví dụ đọc từ golden/so-luong-a-vi-du.json; ĐẶT mốc rồi DỪNG, bật phí đưa đón rồi tắt ở `finally`; mã
// danh mục riêng ZLA1, ZLA2; đối tác, nhà cung cấp dùng một lần; chỉ đọc tài khoản dùng chung.
// "chinh-sach-gia" (ADR-0266) ngay sau "tra-sau-dich-vu": mã dịch vụ riêng ZCS1, một nhóm dùng một lần; chính sách đặt rồi KẾT THÚC trong kịch bản, ZCS1 ngừng bán ở `finally`;
// chỉ đọc tài khoản dùng chung (superAdmin, accountant, salesA). Đếm nhật ký `catalog_price_policy_%` trên cả D1 — không kịch bản nào khác ghi mã này.
// "tra-sau-dich-vu" (ADR-0230 Đ1, Việc 11) ngay sau "tra-sau": mã dịch vụ riêng ZSD1/ZSD2, lô vé Tour Đảo riêng, tài khoản đối tác dùng một lần; dấu Trả sau theo dịch vụ đặt cho ZSD1 (chỉ ZSD1).
// "anh-ban-giao" (ADR-0232) đứng ngay TRƯỚC "passkey" (passkey luôn cuối — nó đặt lại PIN của field mà kịch bản này đăng nhập; lượt kiểm GitHub 47465670412 đỏ
// khi hai kịch bản rơi vào cùng phần mà anh-ban-giao đứng sau): đăng một bản chính sách riêng tư THỬ có số năm giữ ảnh; tài khoản Đối tác dùng một lần; chỉ đọc tài khoản dùng chung.
// "thung-rac-ho-so" (ADR-0238 Phần 2) ngay sau "thung-rac", SỚM trong danh sách: ĐỔI công tắc «Quyền xoá» của vai Kế toán (chạm mọi tài khoản có vai Kế toán đang có trên D1 của nhóm — đứng sớm
// thì chưa kịch bản nào tạo tài khoản vai đó) rồi trả về giá trị lúc đầu ở `finally`; hồ sơ, tài khoản, đơn thử dùng một lần, khôi phục hết ở cuối; để lại một tài khoản thử bị NGƯNG; dùng
// superAdmin/admin/salesA; tự chạy tám kiểm R-PTY-XOA-*, R-STF-DAXOA-*, R-STF-XOA-* giữa chừng và cuối.
// "thung-rac-cau-hinh" (ADR-0238 Phần 3, Task 5a) đứng SAU "catalog" (kịch bản đó `DELETE FROM catalog_item` — dòng ở `ctl_service_trash` trỏ mã dịch vụ, kể cả dòng đã khôi phục, làm
// câu đó hỏng) và SAU "loai-doi-tac" / "muc-ta" / "sua-muc" (đếm «chỉ năm loại có sẵn» lúc đầu; vai trò, cấp của kịch bản này còn ở danh sách — đã tắt — sau khi khôi phục): cấp, mức,
// vai trò, hồ sơ tổ chức dùng một lần (tên theo hậu tố chữ); MỘT dịch vụ thật của Sheet (dòng cuối) xoá rồi khôi phục và mở bán lại như lúc đầu (cả trong `finally`); đồng bộ Sheet thật
// hai lần (cần mạng); dùng superAdmin/admin/accountant/salesA (chỉ đọc) và hai tài khoản «Quyền xoá» dùng một lần. Task 5b: cuối kịch bản ĐỂ LẠI ở mục đã xoá một vai trò, một cấp, một mức
// của riêng nó (audit cuối phần kiểm R-*-XOA-1 trên dữ liệu thật) — kịch bản sau cùng nhóm không thấy chúng ở màn nào.
// "thung-rac-van-hanh" (ADR-0247) ngay sau "thung-rac-cau-hinh": xe, giấy tờ xe, giấy tờ của tài xế, địa điểm dùng một lần (biển số, mã theo Date.now()), chuyến NGÀY MAI
// huỷ trong kịch bản; chạy được trên D1 mới; ĐỂ LẠI ở «Dữ liệu đã xoá» một dòng giấy tờ xe cho audit cuối phần (R-VH-XOA-*).
// "thung-rac-ban-mot" (ADR-0267 bản một) ngay sau "thung-rac-van-hanh": một chuyến NGÀY MAI (tài xế, xe dùng một lần; huỷ trong kịch bản), một khu vực, một địa điểm, một nhóm dịch vụ,
// một đặc điểm, một điểm đến dùng một lần (mã / tên theo Date.now()); khôi phục xong thì khu vực vẫn ngưng, nhóm và điểm đến vẫn tắt (kịch bản sau cùng nhóm thấy số bản ghi ĐANG BẬT
// như trước); ĐỂ LẠI ở «Dữ liệu đã xoá» một đặc điểm dịch vụ cho audit cuối phần (R-VH-XOA-5…8); chỉ đọc tài khoản dùng chung.
// "tai-khoan-goc" (ADR-0270) ngay sau "thung-rac-ban-mot": ba tài khoản dùng một lần; chèn dòng tài khoản gốc bằng SQL (bảng gốc của D1 tạm vốn rỗng) và GỠ dòng đó ở `finally`
// (tạm bỏ rồi dựng lại đúng trigger cấm xoá dòng) — kịch bản sau cùng nhóm thấy bảng rỗng như trước; ba tài khoản ngưng ở cuối; chỉ đọc tài khoản dùng chung.
// "tinh-thu-hoa-hong" (ADR-0243 Đ1, Đ3; bản 1 Task 4) ngay sau "cong-no-dai-ly" (SAU "phi-don-xac-nhan" như mọi ca phí của tests/e2e/lib-phi-don.mjs — đầu ca đòi phí đang tắt): mã danh mục riêng
// ZQH1, hai tài khoản Đối tác dùng một lần (mức 10% RIÊNG của hồ sơ đại lý — không thêm mức theo vai, xem so-dai-ly), một dòng giá gốc phí đưa đón của ZQH1; `finally` tắt phí, kết
// thúc mức của khu vực thử, ngưng khu vực, ghi dòng giá gốc rỗng mới; để lại một đơn nháp thử; chỉ đọc tài khoản dùng chung. Ca (g) đếm dòng mọi bảng: cần các kịch bản cùng nhóm chạy lần lượt.
// "phi-don-ben-dat" (ADR-0251, bản 4 Task 8) ngay sau "tinh-thu-hoa-hong" (SAU "phi-don-xac-nhan" như mọi ca phí của tests/e2e/lib-phi-don.mjs — đầu ca đòi phí đang tắt): mã danh mục
// riêng ZPB1, năm tài khoản Đối tác dùng một lần (mức hoa hồng RIÊNG của từng hồ sơ), bốn ca SV-PD-40…43 tới «Đối tác đã trả đủ» (ba ca tới «Hoàn thành») và một đơn luật cũ gieo
// bằng SQL; `finally` tắt phí; công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ» trả về tắt (mặc định); chỉ đọc tài khoản dùng chung.
// "diem-den" (ADR-0253, phần ba bản 1 Task 6) đứng MUỘN, ngay trước "anh-ban-giao": thêm một điểm đến dùng một lần (tên theo Date.now()), bật rồi TẮT lại (điểm đến không xoá được —
// kịch bản sau cùng nhóm thấy một điểm đến đang bật như trước), một dịch vụ (route ADR-0242) + một nhóm của điểm đến đó, dịch vụ NGỪNG BÁN ở `finally`; tài xế / xe / hai chuyến
// dùng một lần chạy NGÀY KIA; chỉ đọc tài khoản dùng chung; không đổi chính sách, công ty chủ.
export const ALL = ["platform", "pwa", "orders", "nhap-rieng-tu", "thung-rac", "xoa-han", "xoa-han-loai", "thung-rac-ho-so", "trip", "chang-hanh-khach", "chon-don", "xac-nhan-don", "ban-hang-phu-trach", "gui-don", "doi-tac-chua-co-vai-tro", "nguoi-phu-trach-duyet-don", "dat-coc", "nhap-tay-va-gia-doi-tac", "admin", "turnstile", "catalog", "mau-chang", "dispatch", "han-muc-tu-choi", "admin-race", "locations", "phi-don", "phi-don-don", "phi-don-xac-nhan", "phi-don-gia-goc", "dua-don-theo-nhom", "parties", "gop-ho-so", "ho-so-rieng-tu", "ho-so-tep", "tu-khai", "xac-minh", "xoa-an-danh", "dang-ky", "booker", "mot-loai-khach", "permissions", "feedback", "ve-ho-tro-tep", "company", "bangtin", "thongbao", "tro-ly", "giao-dien", "maintenance", "roles", "xem-nhu-vai", "thanh-duoi-ghim", "quyen-tien", "van-chuyen", "tai-xe-doi-tac", "chinh-sach-dieu-phoi", "dieu-phoi", "cho-chay-thieu-giay", "khung-ban-xe", "cam-ket-xe", "dieu-chinh-khan-cap", "dong-bo-chuyen", "tien-xe-thue", "dua-don-dau-cuoi", "tai-xe-cuoc", "tin-chuyen", "tu-choi-bao-ban", "xe-tren-don", "xe-dang-chay", "chuyen-khach", "dieu-phoi-chay-dua", "so-tien", "dieu-chinh-duyet", "phan-dinh", "coc-don-huy", "qr-thanh-toan", "bien-lai", "cong-no-dai-ly", "tinh-thu-hoa-hong", "phi-don-ben-dat", "khoan-nop", "khoan-nop-thay", "so-dai-ly", "loai-doi-tac", "luat-ban", "muc-ta", "sua-muc", "so-dai-ly-dot-2", "thung-rac-cau-hinh", "thung-rac-van-hanh", "thung-rac-ban-mot", "tai-khoan-goc", "chong-ghi-trung", "nhap-ke-toan", "chinh-sach-phien", "phien", "sua-so-khach", "ve-dien-tu", "ve-tour-dao", "tach-nhiem-vu", "khoa-thang", "tra-sau", "tra-sau-dich-vu", "chinh-sach-gia", "tra-luc-checkin", "tien-khach-tren-don", "so-luong-a-vi-du", "hai-lop", "hai-lop-email", "email-dang-nhap", "quen-ma-pin", "diem-den", "anh-ban-giao", "passkey"];

// Thời gian từng kịch bản (giây) — chỉ để CHIA cho cân, không phải cổng. Nguồn: tests/e2e/thoi-gian.json (giây THẬT đo trên máy GitHub, lượt kiểm ghi lại
// ở tệp kết quả gom — ADR-0179 Đ1.4); kịch bản chưa có số: 15. Sai số chỉ làm phần lệch nhau (chậm hơn), không làm bỏ sót kịch bản nào.
import THOI_GIAN from "./thoi-gian.json" with { type: "json" };
export { THOI_GIAN };
export const nang = (name) => THOI_GIAN[name] ?? 15;

/** Chia kịch bản vào `n` nhóm: nặng trước, vào nhóm đang nhẹ nhất (LPT); rồi trả mỗi nhóm về đúng thứ tự của `ALL`. Tất định (không ngẫu nhiên). */
export function chiaNhom(list, n) {
  const nhom = Array.from({ length: n }, () => ({ tong: 0, ten: [] }));
  const theoNang = [...list].sort((a, b) => nang(b) - nang(a) || ALL.indexOf(a) - ALL.indexOf(b));
  for (const name of theoNang) {
    const nhe = nhom.reduce((m, g) => (g.tong < m.tong ? g : m));
    nhe.tong += nang(name);
    nhe.ten.push(name);
  }
  return nhom.map((g) => g.ten.sort((a, b) => ALL.indexOf(a) - ALL.indexOf(b)));
}

// Bật `wrangler dev` (tests/e2e/run.mjs): `freePort()` hỏi một cổng trống rồi TRẢ LẠI trước khi wrangler mở nó — trong khoảng hở đó tiến trình khác có thể
// chiếm mất (lượt kiểm 42180826984 trên GitHub, 6/11: workerd "bind(): Address already in use", phần e2e chết sau 69 giây). Chỉ ĐÚNG lỗi này mới thử lại,
// với bộ cổng mới, tối đa SO_LAN_BAT_TOI_DA lần; lỗi khác (mã hỏng, cấu hình sai) vẫn dừng ngay.
export const SO_LAN_BAT_TOI_DA = 3;
export const laLoiTrungCong = (log) => /Address already in use|EADDRINUSE/i.test(String(log ?? ""));
