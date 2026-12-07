// Chép khuôn docs/evidence/2026-12-06-xoa-nhieu-don/kich-ban/dat-out.mjs: đặt OUT mặc định ra NGOÀI kho trước khi dp-lib đọc biến (thứ tự nạp của ESM theo thứ tự import).
process.env.OUT ??= "/tmp/xoa-nhieu-don-dot-2";
