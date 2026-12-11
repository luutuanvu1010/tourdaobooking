-- Migration 0232 — ADR-0262 (accepted 2026-12-10): «Nội dung trang giới thiệu». Quản trị hệ thống tự sửa mười bốn ô chữ và con số của trang công khai /dang-ky, không cần phát hành.
-- Module `dang-ky`, tiền tố `dk_`. CHỈ THÊM: một bảng mới chỉ-thêm (khuôn dk_policy, 0170) + một dòng gieo. Không đổi bảng, dòng nào đang có. Không dữ liệu cá nhân.
-- Mỗi ô một cột có kiểu (Hiến chương 5.2: không khối JSON tự do). Trần độ dài = hằng TRAN ở src/shared/noi-dung-gioi-thieu.ts (bài src/migrations-noi-dung-gioi-thieu.test.ts so hai bên);
-- length() của SQLite đếm ký tự, máy chủ chuẩn hoá NFC trước khi ghi. Số điện thoại và email bị chặn ở máy chủ (luật thuần cùng tệp), không ở đây.
-- Bảng RIÊNG, không nhét vào dk_policy: khoá «có người vừa sửa» của dk_policy dùng chung sẽ khiến lưu chữ và bật tắt công tắc chặn nhau (đặc tả §6).
-- Mức chiết khấu là MỘT ô; trang tự ghép vào ba chỗ. Ô số 3 không có cột con số (là mức chiết khấu).
-- Dòng hiệu lực = valid_from_at lớn nhất ≤ lúc xét. Dòng gieo do migration ghi, không gắn người, mang đúng chữ đang chạy trước ADR-0262.
CREATE TABLE dk_intro_content (
  id                     TEXT PRIMARY KEY,
  title_before           TEXT NOT NULL CHECK (typeof(title_before) = 'text' AND length(title_before) BETWEEN 1 AND 70 AND instr(title_before, char(10)) = 0 AND instr(title_before, char(13)) = 0),
  title_after            TEXT NOT NULL CHECK (typeof(title_after) = 'text' AND length(title_after) BETWEEN 0 AND 70 AND instr(title_after, char(10)) = 0 AND instr(title_after, char(13)) = 0),
  description            TEXT NOT NULL CHECK (typeof(description) = 'text' AND length(description) BETWEEN 1 AND 240 AND instr(description, char(10)) = 0 AND instr(description, char(13)) = 0),
  highlight_1            TEXT NOT NULL CHECK (typeof(highlight_1) = 'text' AND length(highlight_1) BETWEEN 0 AND 45 AND instr(highlight_1, char(10)) = 0 AND instr(highlight_1, char(13)) = 0),
  highlight_2            TEXT NOT NULL CHECK (typeof(highlight_2) = 'text' AND length(highlight_2) BETWEEN 0 AND 45 AND instr(highlight_2, char(10)) = 0 AND instr(highlight_2, char(13)) = 0),
  highlight_3            TEXT NOT NULL CHECK (typeof(highlight_3) = 'text' AND length(highlight_3) BETWEEN 0 AND 45 AND instr(highlight_3, char(10)) = 0 AND instr(highlight_3, char(13)) = 0),
  discount_max_percent   INTEGER NOT NULL CHECK (typeof(discount_max_percent) = 'integer' AND discount_max_percent BETWEEN 1 AND 100),
  stat_1_value           TEXT NOT NULL CHECK (typeof(stat_1_value) = 'text' AND length(stat_1_value) BETWEEN 1 AND 9 AND instr(stat_1_value, char(10)) = 0 AND instr(stat_1_value, char(13)) = 0),
  stat_1_label           TEXT NOT NULL CHECK (typeof(stat_1_label) = 'text' AND length(stat_1_label) BETWEEN 1 AND 50 AND instr(stat_1_label, char(10)) = 0 AND instr(stat_1_label, char(13)) = 0),
  stat_2_value           TEXT NOT NULL CHECK (typeof(stat_2_value) = 'text' AND length(stat_2_value) BETWEEN 1 AND 9 AND instr(stat_2_value, char(10)) = 0 AND instr(stat_2_value, char(13)) = 0),
  stat_2_label           TEXT NOT NULL CHECK (typeof(stat_2_label) = 'text' AND length(stat_2_label) BETWEEN 1 AND 50 AND instr(stat_2_label, char(10)) = 0 AND instr(stat_2_label, char(13)) = 0),
  stat_3_label           TEXT NOT NULL CHECK (typeof(stat_3_label) = 'text' AND length(stat_3_label) BETWEEN 1 AND 50 AND instr(stat_3_label, char(10)) = 0 AND instr(stat_3_label, char(13)) = 0),
  stat_4_value           TEXT NOT NULL CHECK (typeof(stat_4_value) = 'text' AND length(stat_4_value) BETWEEN 1 AND 9 AND instr(stat_4_value, char(10)) = 0 AND instr(stat_4_value, char(13)) = 0),
  stat_4_label           TEXT NOT NULL CHECK (typeof(stat_4_label) = 'text' AND length(stat_4_label) BETWEEN 1 AND 50 AND instr(stat_4_label, char(10)) = 0 AND instr(stat_4_label, char(13)) = 0),
  valid_from_at          TEXT NOT NULL UNIQUE,
  created_at             TEXT NOT NULL,
  created_by             TEXT,
  updated_at             TEXT NOT NULL,
  updated_by             TEXT,
  CHECK (length(title_before) + length(title_after) <= 70)
);
INSERT INTO dk_intro_content (id, title_before, title_after, description, highlight_1, highlight_2, highlight_3, discount_max_percent, stat_1_value, stat_1_label, stat_2_value, stat_2_label, stat_3_label, stat_4_value, stat_4_label, valid_from_at, created_at, created_by, updated_at, updated_by)
VALUES ('gieo-0232', 'Bán vé, tour đảo Nha Trang. Nhận chiết khấu', '.', 'Dành cho hướng dẫn viên, cộng tác viên, lễ tân khách sạn và tài xế. Đặt vé Sun World, Vinpearl, VinWonders và tour đảo cho khách ngay trên điện thoại — vé cấp tự động, chiết khấu cao nhất thị trường.', 'Miễn phí đăng ký', 'Có vé ngay', 'Đối tác toàn quốc của Vinpearl, Sun Group', 10, '2022', 'Năm bắt đầu hoạt động', '150+ tỷ', 'Doanh thu mỗi năm', 'Chiết khấu vé Sun World, Vinpearl, VinWonders', '300+', 'Đối tác doanh nghiệp và không ngừng tăng',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL);
CREATE TRIGGER dk_intro_content_no_update BEFORE UPDATE ON dk_intro_content
BEGIN SELECT RAISE(ABORT, 'dk_intro_content_append_only: nội dung trang giới thiệu chỉ thêm dòng mới, không sửa'); END;
CREATE TRIGGER dk_intro_content_no_delete BEFORE DELETE ON dk_intro_content
BEGIN SELECT RAISE(ABORT, 'dk_intro_content_append_only: nội dung trang giới thiệu không xoá'); END;
