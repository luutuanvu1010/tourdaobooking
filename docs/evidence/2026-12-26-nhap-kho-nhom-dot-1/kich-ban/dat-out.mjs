// Bản chép 19/12/2026 (ADR-0277 Đ1): đặt OUT mặc định ra NGOÀI kho trước khi thư viện gốc (a2-cdp, dp-lib) đọc biến — ảnh chỉ nằm trên máy (ADR-0215 Đ3).
// Bản chép nào nhập thư viện gốc bằng `import` tĩnh thì nhập tệp này TRƯỚC (thứ tự nạp của ESM theo thứ tự import).
process.env.OUT ??= "/tmp/kich-ban-adr-0277";
