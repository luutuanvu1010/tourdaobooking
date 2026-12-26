// Chép khuôn docs/evidence/2026-12-01-cai-dat-lap-don/kich-ban/dat-out.mjs: đặt OUT mặc định ra NGOÀI kho trước khi thư viện gốc (dp-lib, a2-cdp) đọc biến — dp-lib mặc định
// ghi vào docs/evidence/2026-09-29-adr-0049 nên kịch bản nhập dp-lib bằng `import` tĩnh phải nhập tệp này TRƯỚC (thứ tự nạp của ESM theo thứ tự import).
process.env.OUT ??= "/tmp/xoa-han-don";
