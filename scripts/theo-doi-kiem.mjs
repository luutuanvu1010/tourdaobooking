#!/usr/bin/env node
// Bộ theo dõi nền của một bản NHẬP NGAY (ADR-0261 Đ2). Lệnh nhập bản chính (chọn `n`) tự khởi chạy tệp này tách rời sau khi GitHub đã nhận `main`; chủ cũng
// chạy tay được: `npm run theo-doi-kiem -- <mã bản vừa nhập> [<mã bản chính trước đó>]` (mã thứ hai chỉ để đối chiếu: mốc so luôn lấy từ bản ghi). Việc: chờ lượt kiểm đủ bộ của đúng mã trên GitHub, đỏ thì chạy lại
// phần đỏ một lần, rồi cập nhật bản ghi kết luận trong .git/tourdao-kiem/ và báo bằng thông báo macOS. Chỉ cập nhật bản ghi nhập ngay ĐÃ CÓ do lệnh nhập tạo;
// không đẩy gì lên GitHub. Logic: scripts/release-lib.mjs (theoDoiKiem).
import { theoDoiKiem } from "./release-lib.mjs";
import { run } from "./release-shell.mjs";
import { giuThuc, thongBao } from "./thong-bao-may.mjs";

const [sha, goc, ...thua] = process.argv.slice(2).filter((a) => a !== "--");
const laMa = (s) => typeof s === "string" && /^[0-9a-f]{40}$/.test(s);
if (thua.length || !laMa(sha) || (goc !== undefined && !laMa(goc))) {
  console.log("Dùng: npm run theo-doi-kiem -- <mã 40 ký tự của bản vừa nhập> [<mã 40 ký tự của bản chính trước đó>]");
  process.exit(2);
}
giuThuc();
const log = (dong) => console.log(`${new Date().toISOString()} ${dong}`);
process.exitCode = await theoDoiKiem({ run, log, thongBao, sha, goc });
