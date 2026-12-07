// Chép khuôn docs/evidence/2026-12-05-thung-rac-cau-hinh-lo-2/kich-ban/dat-out.mjs: đặt OUT mặc định TRƯỚC khi thư viện gốc (dp-lib, a2-cdp) đọc biến. Ảnh .png ở thư mục
// đợt này bị .gitignore chặn (ADR-0215 Đ3) — chỉ nằm trên máy.
process.env.OUT ??= new URL("../", import.meta.url).pathname.replace(/\/$/, "");
