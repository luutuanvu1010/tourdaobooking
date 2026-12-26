// «Xoá nhiều đơn» phía trang — M2, M3 của báo cáo kết quả 2026-12-06 (mục 4). Bài tĩnh vì web/*.ts import không đuôi `.ts` (node không nạp thẳng được);
// khuôn: src/quet-ve-may-web.test.ts. Luật thuần (mã lượt, `da_xoa`, dừng khi hết phiên) ở src/shared/xoa-nhieu.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { maskSource } from "../scripts/source-mask-lib.mjs";

const doc = (tep: string): string => maskSource(readFileSync(new URL(`../${tep}`, import.meta.url), "utf8"), { strings: false });

test("M3: api() vẫn đưa người hết phiên (401 unauthenticated) về đăng nhập, TRỪ lời gọi xin giữ trang — lời gọi đó nhận lỗi 401 để màn tự báo, không mất bảng kết quả", () => {
  const t = doc("web/api.ts");
  assert.match(t, /giuTrangKhiHetPhien\?: boolean/);
  assert.match(t, /data\?\.error\?\.code === "unauthenticated" && !location\.pathname\.startsWith\("\/login"\) && !giuTrang\) return \{ dangXuLy: false, ket: \(\) => goLogin\(\) \};/);
});

test("S1 (người chấm giao diện 06/12): bảng KẾT QUẢ gọi đơn bằng mã và tên khách, KHÔNG kèm trạng thái lúc chọn (đơn vừa xoá vẫn ghi «Đã xác nhận» làm người xem tưởng đơn còn nguyên)", () => {
  const t = doc("web/xoa-nhieu.ts");
  assert.match(t, /const chu = `\$\{ma\} · \$\{d\.ten\}`;/);
  assert.match(doc("web/orders.ts"), /ten: o\.customerName/);
});

test("chỉ chuỗi xoá nhiều (đơn: web/xoa-nhieu.ts; dịch vụ: web/xoa-nhieu-dich-vu.ts — đặc tả 2026-12-07), hàm bỏ lượt chung web/bo-luot-don.ts và chuỗi xoá lẻ của trang đơn web/order.ts (đặc tả 2026-12-08 §8) xin giữ trang khi hết phiên, cho đúng lệnh xoá trong lượt; thân lệnh theo mã lượt sinh MỘT lần mỗi lượt (M2)", () => {
  const tep = readdirSync(new URL("../web/", import.meta.url), { recursive: true }).map(String).filter((f) => f.endsWith(".ts") && f !== "api.ts");
  assert.deepEqual(tep.filter((f) => /\bgiuTrangKhiHetPhien\b/.test(doc(`web/${f}`))).sort(), ["bo-luot-don.ts", "order.ts", "xoa-han-don.ts", "xoa-han-loai.ts", "xoa-nhieu-dich-vu.ts", "xoa-nhieu.ts"]); // xoa-han-don: ADR-0288, một lượt nhiều lệnh, hết phiên giữa chừng thì dừng và giữ bảng kết quả
  assert.equal(doc("web/order.ts").match(/\bgiuTrangKhiHetPhien\b/g)?.length, 2, "trang đơn: chỉ hai lệnh xoá và huỷ của chuỗi xoá lẻ");
  const t = doc("web/xoa-nhieu.ts");
  assert.match(t, /body: thanLenhXoaNhieu\(lyDo, luot\), giuTrangKhiHetPhien: true/);
  assert.match(t, /const luot = [^;]+;[\s\S]*chayXoaNhieu\(/, "mã lượt sinh trong `chay` trước vòng gửi, không trong hàm gửi từng đơn");
  const d = doc("web/xoa-nhieu-dich-vu.ts");
  assert.match(d, /body: thanLenhXoaNhieuDichVu\(lyDo, luot\), giuTrangKhiHetPhien: true/);
  assert.match(d, /const luot = [^;]+;[\s\S]*chayXoaNhieu\(/, "lượt xoá nhiều dịch vụ: mã lượt sinh trước vòng gửi");
});
