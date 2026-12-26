// Luật thuần tìm theo nghĩa (ADR-0082): khoá đoạn (V1), giá + chi phí embedding (P1), mức trần trên (P2), BLOB float32, chia lô, đọc phản hồi Embeddings.
// Review Focus 1 (phản hồi lệch khuôn), 3 (BLOB nhiều dạng). Bài chọn đoạn trộn (C1–C5) thêm ở Task 2 cùng tệp.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  GIA_NHUNG, HET_GIO_NHUNG_MS, LO_GHI_D1, LO_NHUNG_DAU_VAO, LO_NHUNG_TOKEN_UOC, MAU_NHUNG, NGAY_TRA_GIA_NHUNG, NGUON_GIA_NHUNG, SO_CHIEU_NHUNG,
  K_RRF, NGUONG_COSIN, blobSangVec, chiaLo, chiaLoNhung, chiPhiNhungMicroUsd, chonDoanTron, cosin, daChonTuKhoa, docPhanHoiNhung, khoaDoan, khopManh, mucTranTren, thanNhung, tienBuUoc, vecSangBlob,
} from "./tro-ly-van-nghia.ts";
import { KHONG_TIM_THAY, SO_DOAN_TOI_DA, chiaKho, dinhDangDoan, dungLoiNhac, tachTu, truyVanTim, uocToken, type DoanTriThuc } from "./tro-ly.ts";
import { GIOI_HAN_TRO_LY as G } from "./tro-ly-gioi-han.ts";
import { xungHo } from "./xung-ho.ts";
import type { PermissionCode } from "./permissions.ts";

test("hằng embedding: mẫu text-embedding-3-small, 512 chiều, 0,02 USD / 1 triệu token = 20.000 micro-USD, có ngày tra + nguồn; hạn giờ riêng 8 giây", () => {
  assert.equal(MAU_NHUNG, "text-embedding-3-small");
  assert.equal(SO_CHIEU_NHUNG, 512);
  assert.equal(GIA_NHUNG, 20_000);
  assert.match(NGAY_TRA_GIA_NHUNG, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(NGUON_GIA_NHUNG, /^https:\/\/developers\.openai\.com\//);
  assert.equal(HET_GIO_NHUNG_MS, 8_000);
});

test("V1: khoaDoan = SHA-256 hex của 'chữ|mẫu|số chiều'; cùng chữ ⇒ cùng khoá; đổi 1 ký tự / mẫu / số chiều ⇒ khoá khác", async () => {
  const chu = "[Đổi PIN]\nVào trang Tôi.";
  const k = await khoaDoan(chu);
  assert.match(k, /^[0-9a-f]{64}$/);
  assert.equal(k, createHash("sha256").update(`${chu}|${MAU_NHUNG}|${SO_CHIEU_NHUNG}`, "utf8").digest("hex"));
  assert.equal(k, await khoaDoan(chu));
  assert.notEqual(k, await khoaDoan("[Đổi PIN]\nVào trang Tôi!"));
  assert.notEqual(k, await khoaDoan(chu, "text-embedding-3-large"));
  assert.notEqual(k, await khoaDoan(chu, MAU_NHUNG, 256));
});

test("P1: chiPhiNhungMicroUsd làm tròn LÊN — 0 ⇒ 0; 1 ⇒ 1; 50 ⇒ 1; 51 ⇒ 2; 39.329 ⇒ 787; 1 triệu ⇒ 20.000", () => {
  assert.deepEqual([0, 1, 50, 51, 39_329, 1_000_000].map(chiPhiNhungMicroUsd), [0, 1, 1, 2, 787, 20_000]);
});

test("P2: mức trần trên = (token vào chưa tài liệu + 6.000) × giá vào + token ra tối đa × giá ra + embedding ước của truy vấn", () => {
  // nano: 7.000 × 0,05 + 1.200 × 0,40 = 830; truy vấn 300 ký tự = 100 token ⇒ 2
  assert.equal(mucTranTren("gpt-5-nano", 1000, 1200, "a".repeat(300)), 832);
  // mini: 7.000 × 0,25 + 1.500 × 2 = 4.750; truy vấn 3 ký tự = 1 token ⇒ 1
  assert.equal(mucTranTren("gpt-5-mini", 1000, 1500, "abc"), 4751);
});

test("P2: tienBuUoc = tiền embedding ước của các đoạn sẽ tính bù (1 token ≈ 3 ký tự)", () => {
  assert.equal(tienBuUoc([]), 0);
  assert.equal(tienBuUoc(["a".repeat(300), "b".repeat(3000)]), 22); // 1.100 token
});

test("cosin: cùng hướng 1, vuông góc 0, 45° ≈ 0,7071; véc-tơ 0 hoặc khác độ dài ⇒ −1", () => {
  const v = (...x: number[]) => Float32Array.from(x);
  assert.equal(cosin(v(1, 0), v(2, 0)), 1);
  assert.equal(cosin(v(1, 0), v(0, 3)), 0);
  assert.ok(Math.abs(cosin(v(1, 1), v(1, 0)) - Math.SQRT1_2) < 1e-6);
  assert.equal(cosin(v(0, 0), v(1, 0)), -1);
  assert.equal(cosin(v(1, 0), v(1, 0, 0)), -1);
});

test("Review Focus 3: BLOB float32 — vecSangBlob ↔ blobSangVec khứ hồi; nhận ArrayBuffer, Uint8Array, mảng số (D1); sai độ dài / dạng lạ ⇒ null", () => {
  const v = Float32Array.from([0.5, -1.25, 3]);
  const b = vecSangBlob(v);
  assert.ok(b instanceof Uint8Array);
  assert.equal(b.byteLength, 12);
  for (const dang of [b, b.slice().buffer, [...b]]) assert.deepEqual([...blobSangVec(dang, 3)!], [0.5, -1.25, 3]);
  assert.equal(blobSangVec(b, 4), null);
  assert.equal(blobSangVec("abc", 3), null);
  assert.equal(blobSangVec([...b].map((x, i) => (i ? x : 300)), 3), null);
  assert.equal(blobSangVec(null, 3), null);
  // véc-tơ con (byteOffset ≠ 0) vẫn mã hoá đúng
  const con = new Float32Array(Float32Array.from([9, 0.5, -1.25, 3]).buffer, 4, 3);
  assert.deepEqual([...blobSangVec(vecSangBlob(con), 3)!], [0.5, -1.25, 3]);
  // thứ tự byte khoá cứng: float32 LITTLE-ENDIAN như migration ghi (1.0 = 0x3f800000 ⇒ 00 00 80 3f)
  assert.deepEqual([...vecSangBlob(Float32Array.from([1]))], [0x00, 0x00, 0x80, 0x3f]);
});

test("chiaLo / chiaLoNhung: theo số đầu vào và theo token ước; một đầu vào lớn hơn trần token vẫn đi riêng một lô", () => {
  assert.deepEqual(chiaLo([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chiaLoNhung(Array.from({ length: 600 }, () => "ab")).map((l) => l.length), [256, 256, 88]);
  assert.deepEqual(chiaLoNhung(Array.from({ length: 5 }, () => "x".repeat(3000)), 256, 2500).map((l) => l.length), [2, 2, 1]);
  assert.deepEqual(chiaLoNhung(["x".repeat(9000)], 256, 100).map((l) => l.length), [1]);
  assert.deepEqual(chiaLoNhung([]), []);
});

test("G2: thân yêu cầu Embeddings ĐÚNG bốn khoá — không user / định danh", () => {
  assert.deepEqual(thanNhung(["đổi PIN"]), { model: MAU_NHUNG, input: ["đổi PIN"], dimensions: SO_CHIEU_NHUNG, encoding_format: "float" });
});

test("Review Focus 1: docPhanHoiNhung xếp theo index; thiếu / trùng index, sai số chiều, số không hữu hạn, số phần tử lệch ⇒ null; usage.prompt_tokens hoặc null", () => {
  const e = (i: number, n = 2) => { const x = new Array(n).fill(0); x[i % n] = 1; return x; };
  const ok = docPhanHoiNhung({ data: [{ index: 1, embedding: e(1) }, { index: 0, embedding: e(0) }], usage: { prompt_tokens: 7 } }, 2, 2)!;
  assert.deepEqual(ok.vec.map((v) => [...v]), [[1, 0], [0, 1]]);
  assert.equal(ok.token, 7);
  assert.equal(docPhanHoiNhung({ data: [{ index: 0, embedding: e(0) }, { index: 1, embedding: e(1) }] }, 2, 2)!.token, null);
  assert.equal(docPhanHoiNhung({ data: [{ index: 0, embedding: e(0) }, { index: 0, embedding: e(1) }] }, 2, 2), null);
  assert.equal(docPhanHoiNhung({ data: [{ index: 0, embedding: e(0) }] }, 2, 2), null);
  assert.equal(docPhanHoiNhung({ data: [{ index: 0, embedding: [1, 0, 0] }] }, 1, 2), null);
  assert.equal(docPhanHoiNhung({ data: [{ index: 0, embedding: [1, Number.NaN] }] }, 1, 2), null);
  assert.equal(docPhanHoiNhung({ data: [{ index: 2, embedding: e(0) }] }, 1, 2), null);
  assert.equal(docPhanHoiNhung({ error: { message: "x" } }, 1, 2), null);
  assert.equal(docPhanHoiNhung(null, 1, 2), null);
});

test("hàng rào lô: đoạn dài nhất của kho + đoạn ngữ cảnh tối đa < 8.192 ký tự (an toàn kể cả 1 ký tự = 1 token); lô ≤ 2.048 đầu vào, ≤ 300.000 token kể cả ước thấp 3 lần; kho ≤ 600 đoạn (giữ số câu D1 lần tính bù đầu xa trần 1.000)", () => {
  const kho = chiaKho();
  assert.ok(Math.max(...kho.map((d) => dinhDangDoan(d).length)) < 8192);
  assert.ok(G.tieuDeNguCanh + G.noiDungNguCanh + 40 < 8192);
  assert.ok(LO_NHUNG_DAU_VAO <= 2048 && LO_NHUNG_TOKEN_UOC * 3 <= 300_000);
  assert.ok(kho.length + G.soNguCanh <= 600, `kho ${kho.length} đoạn: tính bù lần đầu ghi mỗi đoạn một câu D1 — xem lại LO_GHI_D1 / cách ghi`);
  assert.equal(LO_GHI_D1, 50);
});

// ---- Chọn đoạn trộn (Đ3: C1–C5) ----
const mot = (i: number): Float32Array => { const v = new Float32Array(SO_CHIEU_NHUNG); v[i] = 1; return v; };
/** Véc-tơ có cô-sin với mot(0) ĐÚNG bằng x. */
const coSin = (x: number): Float32Array => { const v = new Float32Array(SO_CHIEU_NHUNG); v[0] = x; v[1] = Math.sqrt(1 - x * x); return v; };
const KHO: DoanTriThuc[] = [
  { ten: "Đặt gấp", quyen: [], chu: "Bấm nút Đặt gấp khi chặng dưới mốc sáu giờ." },
  { ten: "Trang chủ", quyen: [], chu: "Trang chủ dùng để xem việc hôm nay." },
  { ten: "Đổi PIN", quyen: [], chu: "Vào trang Tôi, bấm Đổi PIN, gõ mã mới hai lần." },
  { ten: "Xe", quyen: [], chu: "Danh sách xe của công ty và giấy tờ xe." },
];
const tom = (ds: ReturnType<typeof chonDoanTron>) => ds.map((x) => [x.doan.ten, x.theoNghia, x.theoTuKhoa]);

test("C1: RRF — đoạn có CẢ hai tín hiệu đứng trước đoạn chỉ khớp nghĩa; ngưỡng cô-sin 0,3 (0,29 bỏ, 0,31 giữ); vecDoan null = không có nghĩa", () => {
  assert.equal(NGUONG_COSIN, 0.3);
  assert.equal(K_RRF, 60);
  const ds = chonDoanTron("đổi PIN", mot(0), KHO, [null, coSin(0.29), mot(0), coSin(0.31)], ["SALES"]);
  assert.deepEqual(tom(ds), [["Đổi PIN", true, true], ["Xe", true, false]]);
});

test("C1: giữ trọng số vai — hai đoạn cùng chữ, đoạn của nhóm vai người hỏi đứng trước; đoạn vai khác vẫn được chọn (xếp sau)", () => {
  const kho: DoanTriThuc[] = [
    { ten: "Kế toán › Đổi PIN", quyen: ["ACCOUNTING"], chu: "Vào trang Tôi, bấm Đổi PIN." },
    { ten: "Bán hàng › Đổi PIN", quyen: ["SALES"], chu: "Vào trang Tôi, bấm Đổi PIN." },
  ];
  assert.deepEqual(chonDoanTron("đổi PIN", mot(0), kho, [mot(0), mot(0)], ["SALES"]).map((x) => x.doan.ten), ["Bán hàng › Đổi PIN", "Kế toán › Đổi PIN"]);
});

test("C1: ngân sách token và tối đa 12 đoạn như chonDoan", () => {
  const kho: DoanTriThuc[] = Array.from({ length: 20 }, (_, i) => ({ ten: `Mục ${String.fromCharCode(65 + i)}`, quyen: [], chu: `Đổi PIN cách ${String.fromCharCode(65 + i)}.` }));
  const vec = kho.map(() => mot(0));
  assert.equal(chonDoanTron("đổi PIN", mot(0), kho, vec, ["SALES"]).length, SO_DOAN_TOI_DA);
  const motDoan = uocToken(dinhDangDoan(kho[0]!));
  assert.equal(chonDoanTron("đổi PIN", mot(0), kho, vec, ["SALES"], motDoan * 3).length, 3);
});

test("C2: đoạn khớp CẶP âm tiết (tên nút 'Đặt gấp') được giữ dù cô-sin thấp; đoạn chỉ khớp lẻ chữ phổ biến 'dùng' mà cô-sin thấp bị bỏ", () => {
  assert.deepEqual(tom(chonDoanTron("cách dùng nút đặt gấp", mot(0), KHO, KHO.map(() => mot(1)), ["SALES"])), [["Đặt gấp", false, true]]);
});

test("C3: câu không khớp từ khoá nào nhưng gần nghĩa một đoạn ⇒ đoạn đó được chọn, cờ khớp nghĩa", () => {
  assert.deepEqual(tom(chonDoanTron("quên mật khẩu đăng nhập", mot(0), KHO, [mot(1), mot(1), mot(0), mot(1)], ["SALES"])), [["Đổi PIN", true, false]]);
});

test("C4: kho THẬT + mọi véc-tơ đoạn trực giao câu hỏi ⇒ chỉ còn đoạn khớp MẠNH — đo 2026-10-19, vai Bán hàng: than phiền 17, đổi PIN 10, lập đơn 44 (trần 12); không còn đoạn ⇒ khối tài liệu 'không tìm thấy'", () => {
  // Hướng dẫn đổi chữ ⇒ con số có thể đổi: đo lại (nhật ký thi công "Số đo luật khớp mạnh"), sửa số ở đây kèm lý do — không nới luật để giữ số.
  const kho = chiaKho();
  const vec = kho.map(() => mot(1));
  const dem = (c: string) => khopManh(c, kho, ["SALES"]).filter(Boolean).length;
  // 2026-10-02 (1.77): bỏ đoạn "Điều phối xe — chưa dùng cho chuyến thật" (Trợ giúp + kho "Cách Nền tảng vận hành") — đoạn đó lặp chữ "dùng" nên đè điểm cao nhất,
  // chỉ MÌNH nó vượt 0,7 × max (1 khớp). Bỏ đi ⇒ max thấp xuống ⇒ 15 đoạn có "app" + "dùng" vượt ngưỡng tương đối; luật không đổi. Câu than phiền nay ra
  // đoạn Câu hỏi thường gặp thay vì đoạn Điều phối xe (đúng hơn); trần 12 đoạn cắt bớt.
  // 2026-10-05 (năm lỗi tiền, Đợt 1 ADR-0089): ba ô quyền mới (chọn lý do "Công ty huỷ" / phân loại, duyệt hoàn cọc, ghi đã hoàn ngoài hệ thống) có tên lời
  // thường chứa "đơn" / "lập lại đơn" ⇒ một đoạn "Cấu trúc app" nữa vượt ngưỡng của câu lập đơn (41 → 42); luật không đổi, trần 12 vẫn cắt.
  // 2026-10-08 (gói A2, ADR-0063 D1 — văn phòng sửa số khách): hướng dẫn HDV / Kế toán và ô "sửa số khách sau xác nhận" nay nói "nhờ văn phòng (người lập đơn,
  // Kế toán hoặc Quản trị)" / "người lập đơn (Bán hàng)" ⇒ thêm đoạn chứa "lập đơn" vượt ngưỡng của câu lập đơn (42 → 46); điểm cao nhất đổi nên câu than phiền
  // bớt một đoạn sát ngưỡng (17 → 16). Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-12 (ghép main 1c471990 vào gói A+C): hai nhánh cùng đổi chữ Trợ giúp / kho cấu trúc — nhánh A+C một mình: 16 / 10 / 46 (đoạn trên); main một mình (sổ đại lý
  // đợt 1: mô tả phân hệ pricing và ky-so, thêm gạch «Đặt qua đối tác», cắt một câu hỏi thường gặp): 17 / 10 / 42. Chạy THẬT trên bản ghép (đo bằng chính bài này): 17 / 10 / 46 —
  // lập đơn giữ +4 của gói A2 (42 → 46); than phiền 17 khi chưa cắt chữ. Rồi hướng dẫn Quản trị phải cắt 29 chữ (bỏ câu «lượt thử tính vào trần…» và câu «Key chỉ hiện…») và hướng dẫn Bán hàng cắt 8 chữ để
  // «Phần chung + một nhóm vai» còn ≤ 30 phút (huong-dan.test.ts A4; ghép hai nhánh cùng dài thêm) ⇒ đo lại: 16 / 10 / 46. Số đo, không suy ra từng đoạn. Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-13 (đợt 1 giao diện Tạo đơn, 1.91 tạm): hướng dẫn Bán hàng/Đối tác đổi chữ theo form mới (ô danh mục mở khi chạm, «Đón khác ngày», hàng «Khách tự đặt | Đặt qua đối tác»)
  // ⇒ đo lại bằng chính bài này: 17 / 10 / 46 — thêm MỘT đoạn sát ngưỡng ở câu than phiền; luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-17 (ADR-0125, lát H-4 việc 3): hai ô quyền mới `party.verify` / `party.verify.attachment` thêm hai dòng lời thường vào kho cấu trúc app (bảng tên tro-ly-cau-truc-ten.ts)
  // ⇒ đo lại bằng chính bài này: 18 / 10 / 46 — MỘT đoạn nữa sát ngưỡng ở câu than phiền; luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-18 (thiết kế lại màn Tạo đơn, việc 2 — ô chọn dịch vụ): hướng dẫn Bán hàng/Đối tác đổi chữ theo ô chọn mới (ô «Tìm theo tên hoặc mã dịch vụ», hàng nhóm,
  // «✓ đã thêm»), bỏ «(app nhớ)» và đổi «App ghi …» thành «Nền tảng ghi …» (luật gọi là Nền tảng) ⇒ đo lại bằng chính bài này: 15 / 10 / 46 — câu than phiền bớt
  // ba đoạn sát ngưỡng (trước khi đổi chữ hướng dẫn, cùng nhánh: 18). Số đo, không suy ra từng đoạn. Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-18 (thiết kế lại màn Tạo đơn, việc 3 — khối khách và công tắc «Đơn của»): hướng dẫn Bán hàng/Đối tác và sơ đồ trang đổi chữ theo công tắc «Khách lẻ | Qua đối tác»,
  // «Khách hàng», «Email, ghi chú», «Điền thông tin của tôi» ⇒ đo lại bằng chính bài này: 18 / 10 / 46 — câu than phiền thêm ba đoạn sát ngưỡng (15 → 18). Số đo, không suy ra từng đoạn. Luật không đổi, trần 12 vẫn cắt.
  // (Trên main, cùng ngày, song song với hai dòng trên:)
  // 2026-10-18 (ADR-0131, Task 4): câu về lịch sử đơn trong hướng dẫn Kế toán và trợ lý nay nói «đổi gì, lúc nào; tên người sửa chỉ … xem được» (bỏ «ai sửa») ⇒ MỘT đoạn
  // chứa «lập đơn» rơi khỏi ngưỡng của câu lập đơn; đo lại bằng chính bài này: 18 / 10 / 45. Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-18 (ADR-0131, sửa sau kiểm cuối): mô tả ô `order.history.view` và phân hệ Nhật ký trong kho cấu trúc nói «tên người làm chỉ Toàn quyền xem được» ⇒ đo lại bằng chính bài này: 18 / 10 / 45 (không đổi).
  // Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-19 (gộp main 38e4921c vào nhánh thiết kế lại màn Tạo đơn): nhánh một mình 18 / 10 / 46, main một mình 18 / 10 / 45. Bản gộp giữ chữ của main («lượt», «Người thu tiền»,
  // bỏ «app») và cắt sáu chữ ở hướng dẫn Bán hàng để giữ bài A4 ≤ 30 phút ⇒ đo lại bằng chính bài này: 17 / 10 / 45. Số đo, không suy ra từng đoạn. Luật không đổi, trần 12 vẫn cắt.
  // 2026-10-19 (sổ đại lý đợt 2, Task 12): Trợ giúp Kế toán bỏ ba mục hỏi đáp và rút gọn «Đơn bị huỷ» (giữ trần 30 phút), thêm Chụp bù / Bên kia đã nhận; HDV và Đối tác đổi
  // câu khoản thu / giảm giá ⇒ đo lại bằng chính bài này: 17 / 10 / 44 — MỘT đoạn chứa «lập đơn» rơi khỏi ngưỡng. Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-23 (ADR-0030 điều 1, nút Từ chối): hướng dẫn HDV / Bán hàng / Quản trị thêm chữ «Từ chối đơn», «người lập đơn», bảng tên kho cấu trúc thêm ô `dispatch.refuse`
  // ⇒ đo lại bằng chính bài này: 17 / 10 / 45 — MỘT đoạn chứa «lập đơn» vượt ngưỡng (mục «Trả đơn (Từ chối)» của HDV: «báo người lập đơn đổi người phụ trách»). Luật không đổi,
  // trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-26 (ADR-0136, ô quyền `order.confirm.review`): mô tả ô trong bảng tên kho cấu trúc nói «Người lập đơn không tự quyết đơn của mình…» ⇒ đo lại bằng chính bài này:
  // 17 / 10 / 46 — MỘT đoạn chứa «lập đơn» vượt ngưỡng của câu lập đơn. Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-10-28 (rà chữ Trang chủ lượt 3): Trợ giúp Kế toán bỏ câu «Kế toán không lập đơn nên ô này luôn bằng không» (ô «Doanh thu của tôi» nay ẩn với người không
  // lập được đơn) ⇒ đo lại bằng chính bài này: 17 / 10 / 45 — MỘT đoạn chứa «lập đơn» rơi khỏi ngưỡng. Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-11-02 (đặt vé của đối tác, lượt 1, Task 3): «Loại đối tác» → «Vai người dùng», «loại» → «vai trò» trong Trợ giúp và kho cấu trúc ⇒ chữ «dùng» có thêm ở ba đoạn
  // («Bán hàng › Luật bán và đặc điểm dịch vụ», «Việc: xem bảng mức hoa hồng đối tác», «Việc: đặt và kết thúc luật bán theo vai người dùng») nên câu than phiền «sao app khó dùng thế»
  // thêm ba đoạn vượt ngưỡng tương đối (17 → 20); đổi PIN và lập đơn không đổi ⇒ đo lại bằng chính bài này: 20 / 10 / 45. Số đo, không suy ra từng đoạn. Luật không đổi,
  // trần 12 vẫn cắt (bài khoá `thanPhien.length === SO_DOAN_TOI_DA` ngay dưới); các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-11-03 (Hướng dẫn thành mục riêng): thêm các đoạn «Bài theo việc» vào kho và tách «khó» khỏi «kho» ở `tachTu`, ngưỡng tương đối đổi ⇒ đo lại bằng chính bài này: 15 / 9 / 45. Số đo, luật không đổi; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-11-04 (màn Dịch vụ cần kiểm vé, ADR-0136 Đ1): bài Hướng dẫn mới có chữ «đơn mình lập» ⇒ đo lại bằng chính bài này: 15 / 9 / 46 — MỘT đoạn nữa vượt ngưỡng của câu lập đơn. Luật không đổi, trần 12 vẫn cắt.
  // 2026-11-05 (ADR-0169): thêm mã quyền Quản lý bán hàng ⇒ thêm đoạn vai trò và hai ô mới (mã này không vào dòng «Không làm được» vì luôn kèm Bán hàng), thêm nhóm hướng dẫn có chữ «lập đơn» ⇒ đo lại bằng chính bài này: 15 / 9 / 50 (46 → 50). Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-11-05 (trả sau, ADR-0168): bài Hướng dẫn «Cấp hạn mức trả sau cho đối tác», trang Hạn mức trả sau và ô quyền credit.limit.* thêm chữ vào kho ⇒ câu than phiền từ 15 lên 16; luật không đổi, trần 12 vẫn cắt.
  // 2026-11-06 (ADR-0172, ADR-0173): hai bài Hướng dẫn Trả sau mới («Bật Trả sau cho đối tác», «Xem đối tác đang nợ Trả sau») và ba ô quyền credit.* thêm chữ vào kho ⇒ đo lại bằng chính bài này: 17 / 9 / 49 — thêm MỘT đoạn sát ngưỡng ở câu than phiền; luật không đổi, trần 12 vẫn cắt.
  // 2026-11-09 (vé Tour Đảo Đợt 2, bài Hướng dẫn «Quét vé Tour Đảo», «Đối chiếu vé», «Kho vé»): đoạn «Điều dễ sai» của bài Quét vé từng có chữ «Đã dùng» hai lần và thành đoạn điểm cao nhất của câu than phiền
  // (số đo rớt xuống 8, dưới trần 12, mất khoá «đúng 12 đoạn» và đoạn Câu hỏi thường gặp). Đã bỏ một chữ «Đã dùng» thừa ở bài (chữ bài, không đổi luật); đo lại bằng chính bài này: 12 / 9 / 49. Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-11-09 (ADR-0190, ô quyền `party.deactivate`): bảng tên kho cấu trúc thêm dòng «ngừng dùng, dùng lại hồ sơ trong Danh bạ» (chữ «dùng» hai lần) ⇒ đo lại bằng chính bài này (sau khi gộp main có vé Tour Đảo Đợt 2, 12 → 13): 13 / 9 / 49 — thêm MỘT đoạn sát ngưỡng ở câu than phiền. Số đo, luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-11-11 (ADR-0196, Đợt 6A): bảng tên kho cấu trúc thêm hai ô «xem ảnh biên lai chuyển khoản», «gỡ ảnh biên lai gửi nhầm» ⇒ đo lại bằng chính bài này: câu than phiền
  // 13 → 12 (vẫn bằng trần 12 nên khối tài liệu không đổi số đoạn); hai câu kia giữ nguyên. Luật không đổi.
  // 2026-11-12 (ADR-0198): bài Hướng dẫn «Cấp hạn mức trả sau cho đối tác» thêm câu «Đơn mới đối tác lập được chọn sẵn "Trả sau"» ⇒ đo lại bằng chính bài này: 12 / 9 / 50 —
  // MỘT đoạn nữa vượt ngưỡng của câu lập đơn. Luật không đổi, trần 12 vẫn cắt.
  // 2026-11-13 (ADR-0182 phần B): bảng tên kho cấu trúc thêm ba ô «gửi khoản nộp kèm biên lai», «xác nhận khoản nộp của đại lý», «xem khoản nộp của đại lý» (thêm đoạn vào kho,
  // tần suất từ đổi) ⇒ đo lại bằng chính bài này: 11 / 9 / 50 — đoạn «Cấu trúc Nền tảng › Phân hệ Địa điểm» rơi khỏi ngưỡng của câu than phiền (12 → 11, dưới trần 12 nên khối tài liệu
  // còn 11 đoạn; đoạn Câu hỏi thường gặp vẫn có). Số đo, luật không đổi.
  // 2026-11-15 (Phí đưa đón): bài Hướng dẫn `phi-don` và mô tả Địa điểm có «Khu vực đón» làm đổi thống kê kho ⇒ đo lại bằng chính bài này: 13 / 9 / 50 (11 → 13) — hai đoạn cũ
  // «Cấu trúc Nền tảng › Phân hệ Địa điểm» và «Cấu trúc Nền tảng › Việc: xem bảng mức hoa hồng đối tác» qua ngưỡng của câu than phiền lại; không đoạn phí đưa đón nào lọt vào.
  // Số đo, không đổi luật. Chủ dự án duyệt 2026-11-15, nguyên văn: «Duyệt ghi số mới». Lưu ý người soát cuối: 13 vượt trần nên đoạn «Câu hỏi thường gặp» nay đứng thứ 11 trên 12;
  // thêm hai đoạn sát ngưỡng nữa có thể đẩy nó ra khỏi 12 — rủi ro có sẵn của bài, không do đợt này.
  // 2026-11-15 (ghép Đợt 1 sau kiểm toán với Phí đưa đón): hai bài hướng dẫn về vé thêm câu dời ngày đi (Đợt 1) cộng bài phí đưa đón ⇒ đo lại bằng chính bài này trên bản ghép: 17 / 9 / 50 (13 của Phí đưa đón cộng bốn đoạn sát ngưỡng do câu dời ngày; trần 12 cắt). Số đo, luật không đổi.
  // 2026-11-16 (nhập main vào nhánh đăng ký đối tác, đợt 1 Task 13): nhánh một mình 11 / 9 / 50, main một mình 17 / 9 / 50; đo lại bằng chính bài này trên bản ghép: 15 / 9 / 50 —
  // bài Hướng dẫn và bảng tên kho cấu trúc của đăng ký đối tác đổi thống kê kho, hai đoạn sát ngưỡng của câu than phiền rơi xuống. Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-11-16 (Đợt 2 sau kiểm toán): bảng tên kho cấu trúc thêm ô «soát tiền hằng ngày (Nền tảng tự làm)» ⇒ đo lại bằng chính bài này: 16 / 9 / 50 (15 → 16, câu than phiền
  // thêm một đoạn sát ngưỡng). Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-11-22 (Việc 2, ADR-0224): bài hướng dẫn «Cấp hạn mức trả sau cho đối tác» đổi câu về đối tác (bỏ «Đơn mới đối tác lập được chọn sẵn», thêm «chỉ thấy lựa chọn
  // «Trả sau»… văn phòng lập hộ») ⇒ đo lại bằng chính bài này: 16 / 9 / 49 (câu lập đơn bớt MỘT đoạn sát ngưỡng). Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-11-22 (gộp main vào nhánh ADR-0218): bài Hướng dẫn «Bật phí đưa đón trên đơn» và mô tả màn Phí đưa đón viết lại theo giá gốc Sheet (bỏ chữ «ô chọn phí») ⇒ đo lại bằng chính bài này
  // trên bản gộp: 15 / 9 / 50 (16 → 15, một đoạn rơi khỏi ngưỡng tương đối của câu than phiền). Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-11-23 (gộp main vào nhánh việc 7, ADR-0227): trang Tôi có nhóm «Cài đặt lập đơn» và việc «Tắt/Bật chặn chưa có giờ đón» ⇒ đo lại bằng chính bài này trên bản gộp:
  // 15 / 9 / 50 (49 → 50, câu lập đơn thêm một đoạn chứa «lập đơn»). Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-11-23 (Việc 11, ADR-0230, gộp main 3.34): bảng tham chiếu thêm «Trả lúc check-in», «Trả sau theo dịch vụ», việc đặt dấu ở Dịch vụ & giá, bài «Cấp hạn mức trả sau» thêm câu
  // «Chưa cấp hạn mức», bài «Xem đối tác đang nợ Trả sau» thêm câu hai dòng nợ ⇒ đo lại bằng chính bài này trên bản gộp: 14 / 9 / 50 (15 → 14, một đoạn sát ngưỡng của câu than phiền rơi xuống). Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-11-23 (gộp main vào nhánh Việc 13, ADR-0232 Ảnh bàn giao): bảng tên kho cấu trúc thêm phân hệ «Ảnh bàn giao» và bốn ô «gửi / xem / ẩn / xoá ảnh bàn giao» ⇒ đo lại bằng
  // chính bài này trên bản gộp: 12 / 9 / 50 (15 → 12, các đoạn sát ngưỡng của câu than phiền rơi xuống; bằng trần 12). Số đo, luật không đổi.
  // 2026-11-23 (gộp main vào nhánh Việc 11, ADR-0230; main mang Việc 12 ADR-0231, Việc 13 ADR-0232, bản 3.36): đo lại bằng chính bài này trên bản gộp: 12 / 9 / 50 (bằng số của main; bằng trần 12). Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-11-23 (gộp main lần ba vào nhánh Việc 10, ADR-0229 Giá mùa vụ): ba ô quyền giá mùa vụ thêm dòng lời thường vào kho cấu trúc ⇒ đo lại trên bản gộp: 11 / 9 / 50 (một đoạn sát ngưỡng của câu than phiền rơi xuống). Luật không đổi, trần 12 vẫn cắt.
  // 2026-11-30 (trang riêng «Cài đặt lập đơn», menu Thiết lập câu 3): bảng tham chiếu đổi nơi mười công tắc thành «Thiết lập › Cài đặt lập đơn», bài Hướng dẫn Quản trị chỉ tới trang mới
  // ⇒ đo lại bằng chính bài này: 11 / 9 / 51 (câu lập đơn thêm một đoạn chứa «lập đơn»). Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-12-05 (ADR-0238 Phần 3, Task 5b): hướng dẫn Quản trị, mục «Dịch vụ & giá (Google Sheet)», thêm câu kế hoạch đòi «Đổi mã tour trên Sheet là một dịch vụ mới; Nền tảng không
  // chặn được» ⇒ đoạn đó có cả «đổi» lẫn «mã» nên vượt ngưỡng tương đối của câu đổi PIN; đo lại bằng chính bài này (thử riêng từng chỗ sửa trên bản sạch: chỉ câu này đổi số): 11 / 10 / 51.
  // Số đo, luật không đổi; 10 < trần 12 nên chọn đủ, đoạn «Trang Tôi, đổi PIN, đăng xuất» vẫn có (khoá ngay dưới).
  // 2026-12-07 (ADR-0242 đợt 2): mục «Dịch vụ & giá» của hướng dẫn Quản trị bỏ câu «Đổi mã tour trên Sheet…» (Nền tảng là nguồn duy nhất) ⇒ đoạn đó hết vượt ngưỡng của
  // câu đổi PIN, về lại số trước 2026-12-05: 11 / 9 / 51. Số đo, luật không đổi.
  // 2026-12-08 (ADR-0243, bản 1 Task 4): bài Hướng dẫn Đối tác «Xem hoa hồng của bạn» thêm câu «Khi lập đơn mới, màn Tạo đơn có khối …» ⇒ đoạn «Đối tác › Xem hoa hồng
  // của bạn» chứa «lập đơn mới» vượt ngưỡng của câu lập đơn; đo bằng chính hàm khopManh trên hai bản (trước Task 4 và sau): 11 / 9 / 52, đoạn thêm duy nhất là đoạn đó. Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-12-10 (ADR-0257, mở tài khoản ngay): hai đoạn MỚI nói đúng về mã PIN vượt ngưỡng của câu đổi PIN — «Cấu trúc Nền tảng › Việc: mở tài khoản ngay khi gửi phiếu (Nền tảng tự làm)»
  // («…với mã PIN người đăng ký đặt trên phiếu», bảng tên kho cấu trúc, Task 3 d5b6732ca) và «Sơ đồ trang › Đăng ký làm đối tác» (mục «Mã PIN» của khối nhập PIN, Task 7 57fd0c321).
  // Đo bằng chính hàm khopManh trên bản chính (11 / 9 / 52) và bản nhánh: 11 / 11 / 52, hai đoạn thêm đúng là hai đoạn trên. Nội dung đúng nên không sửa chữ; số đo, luật không đổi; 11 < trần 12 nên chọn đủ.
  // 2026-12-10 (ADR-0263, «Quên mã PIN»): trang công khai mới /quen-ma-pin vào sơ đồ trang (scripts/sinh-so-do-trang.mjs) ⇒ đoạn «Sơ đồ trang › Quên mã PIN» vượt ngưỡng của câu đổi PIN.
  // Đo bằng chính hàm khopManh: 11 / 12 / 52, đoạn thêm duy nhất là đoạn đó (nói đúng về mã PIN). Số đo, luật không đổi; 12 = trần 12 nên vẫn chọn đủ.
  // 2026-12-11 (rà soát trợ lý Mai): kho (b) viết lại hai đoạn cho khớp bản 3.96 — «Vai trò và quyền» lấy tên vai từ bảng nhãn quyền (thêm Quản lý bán hàng, Nhân sự, Quyền xoá),
  // «Ngưng, huỷ, xoá: dữ liệu vẫn được giữ để tra lại» thay đoạn «Dữ liệu không bị xoá…» ⇒ đo lại bằng chính bài này: 10 / 12 / 52 (một đoạn sát ngưỡng của câu than phiền rơi xuống). Số đo, luật không đổi.
  // 2026-12-22 (rà tên nút lượt 1, chủ «Theo khuyến nghị»): 20 tên nút trên các màn hằng ngày đổi chữ; Hướng dẫn và sơ đồ trang theo tên mới («Rút đơn về để sửa»,
  // «Trả đơn về để sửa», «Hết vé, huỷ đơn», «Hoàn thành đơn (đóng sổ)»… có chữ «đơn») ⇒ đo lại bằng chính bài này: 10 / 12 / 53 — MỘT đoạn nữa vượt ngưỡng ở câu lập đơn; luật không đổi, trần 12 vẫn cắt.
  // 2026-12-25 (ADR-0285): bài «Cấp hạn mức trả sau cho đối tác» tả lại việc đối tác tự chọn hình thức khi lập đơn và hai nút trả ngay ⇒ đo lại bằng chính bài này: 10 / 12 / 54 — MỘT đoạn nữa
  // vượt ngưỡng ở câu lập đơn. Số đo, luật không đổi, trần 12 vẫn cắt.
  // 2026-12-25 (ADR-0283, 0284, 0287, lát L8): bốn bài Hướng dẫn thêm mục «cách ghi sổ mới», cắt chữ thừa để giữ trần 30 phút ⇒ đo lại bằng chính bài này: 10 / 12 / 55 — MỘT đoạn nữa
  // có «lập đơn» vượt ngưỡng của câu lập đơn. Luật không đổi, trần 12 vẫn cắt; các tên đoạn khoá dưới đây giữ nguyên.
  // 2026-12-26 (ADR-0288, ô quyền `order.purge`): mô tả ô mới nói «nhập lại mã PIN» ⇒ thêm MỘT đoạn khớp câu đổi PIN: 10 / 13 / 55. Luật không đổi.
  // 2026-12-26 (ADR-0291, ô quyền `data.purge`): cùng lẽ, thêm MỘT đoạn nữa: 10 / 14 / 54 (đo trên nền 3.122).
  // 2026-12-26 (nhập PR 14 của kho nhóm Tdbooking: tắt tự mở hộp ảnh gửi khách sau khi lập đơn): bài Hướng dẫn Bán hàng «Gửi ảnh biên nhận cho khách» bỏ câu «(lần đầu sau lập đơn, hộp tự mở)»
  // ⇒ đoạn đó hết chứa «lập đơn», rơi khỏi ngưỡng của câu lập đơn. Đo lại bằng chính bài này trên bản chính 3.120: 10 / 12 / 54 (kho nhóm đo 51 trên bản 3.104). Số đo, luật không đổi.
  // Gộp hai việc trên (26/12/2026), đo lại bằng chính bài này: 10 / 13 / 54.
  assert.deepEqual([dem("sao app khó dùng thế"), dem("đổi mã PIN thế nào"), dem("lập đơn mới ra sao")], [10, 14, 54]);
  // 2026-10-05 (1.81, Đợt 7): Trợ giúp thêm câu về hai ô "Xe riêng" / "Xe tối thiểu" (Bán hàng, Quản trị) và bỏ vài dòng trùng ý ⇒ hai đoạn nữa vượt ngưỡng tương đối của câu than phiền (15 → 17); luật không đổi, trần 12 vẫn cắt.
  const thanPhien = chonDoanTron("sao app khó dùng thế", mot(0), kho, vec, ["SALES"]).map((x) => x.doan.ten);
  // 2026-11-23 (gộp main vào nhánh Việc 10): số khớp mạnh đo ở trên còn 11 < trần 12 ⇒ chọn đủ cả 11 (trước đó vượt trần nên bị cắt đúng bằng trần, 2026-11-15).
  assert.equal(thanPhien.length, Math.min(10, SO_DOAN_TOI_DA));
  assert.ok(thanPhien.includes("Phần chung › Câu hỏi thường gặp"), JSON.stringify(thanPhien));
  assert.ok(!thanPhien.some((t) => t.includes("Điều phối xe")), JSON.stringify(thanPhien));
  // 46 khớp mạnh ⇒ RRF + trần 12 đoạn / 6.000 token chọn tiếp (F7: khoá tên cụ thể, không chỉ "có đoạn").
  const lapDon = chonDoanTron("lập đơn mới ra sao", mot(0), kho, vec, ["SALES"]).map((x) => x.doan.ten);
  assert.equal(lapDon.length, SO_DOAN_TOI_DA);
  assert.equal(lapDon[0], "Cấu trúc Nền tảng › Việc: lập đơn mới");
  assert.ok(lapDon.includes("Bán hàng › Lập đơn mới"), JSON.stringify(lapDon));
  const doiPin = chonDoanTron("đổi mã PIN thế nào", mot(0), kho, vec, ["SALES"]).map((x) => x.doan.ten);
  // 2026-11-02 (đặt vé đối tác lượt 2, Đợt 5): cắt lời trùng ở Trợ giúp Kế toán / Bán hàng / Quản trị để giữ trần 30 phút ⇒ một đoạn chứa «PIN» rơi khỏi ngưỡng: đo lại 9. Luật không đổi.
  // 2026-12-05 (ADR-0238 Phần 3, Task 5b): câu «Đổi mã tour…» ở mục «Dịch vụ & giá (Google Sheet)» của hướng dẫn Quản trị thêm MỘT đoạn khớp mạnh (đo ở trên) ⇒ 10. Luật không đổi.
  // 2026-12-07 (ADR-0242 đợt 2): câu đó đã bỏ cùng mục đồng bộ Sheet ⇒ về lại 9. Luật không đổi.
  // 2026-12-10 (ADR-0257): hai đoạn về mã PIN của trang đăng ký và việc mở tài khoản ngay (đo ở trên) ⇒ 11. Luật không đổi; 11 < trần 12.
  // 2026-12-10 (ADR-0263): + đoạn «Sơ đồ trang › Quên mã PIN» (đo ở trên) ⇒ 12 = trần.
  assert.equal(doiPin.length, 12);
  assert.ok(doiPin.includes("Phần chung › Trang Tôi, đổi PIN, đăng xuất"), JSON.stringify(doiPin));
  assert.deepEqual(chonDoanTron("zzqx wqpv", mot(0), kho, vec, ["SALES"]), []);
  assert.ok(dungLoiNhac("Bạn là trợ lý.", ["SALES"], xungHo(null, null), []).endsWith(`TÀI LIỆU:\n${KHONG_TIM_THAY}`));
});

test("C4b (ADR-0130): giao diện đổi «app» → «Nền tảng» — câu hỏi gõ «app» hay «nền tảng» đều khớp như nhau và đều ra đoạn Hỏi đáp; cụm «nền tảng» không thành khớp cặp với cả kho", () => {
  assert.ok(!tachTu("khó dùng").includes("kho"), "«khó» không được trùng «kho» của Kho vé");
  assert.ok(tachTu("kho vé").includes("kho"));
  assert.ok(!tachTu("KHÓ DÙNG").includes("kho"));
  const kho = chiaKho();
  const vec = kho.map(() => mot(1));
  const dem = (c: string) => khopManh(c, kho, ["SALES"]).filter(Boolean).length;
  assert.equal(dem("sao nền tảng khó dùng thế"), dem("sao app khó dùng thế"));
  assert.ok(dem("sao nền tảng khó dùng thế") <= 20, "cụm «nền tảng» không được khớp mạnh gần cả kho");
  for (const c of ["sao app khó dùng thế", "sao Nền tảng khó dùng thế"]) {
    assert.ok(chonDoanTron(c, mot(0), kho, vec, ["SALES"]).some((x) => x.doan.ten === "Phần chung › Câu hỏi thường gặp"), c);
  }
});

test("C4c (đổi chữ «Trợ giúp» → «Hướng dẫn», 2026-10-27): người gõ «trợ giúp» được đối xử như «hướng dẫn» — cùng đoạn, và có trang Hướng dẫn", () => {
  const kho = chiaKho();
  const vec = kho.map(() => mot(1));
  const ten = (c: string) => chonDoanTron(c, mot(0), kho, vec, ["SALES"]).map((x) => x.doan.ten);
  for (const [cu, moi] of [["trợ giúp", "hướng dẫn"], ["mở trang Trợ giúp", "mở trang Hướng dẫn"]] as const) {
    assert.deepEqual(ten(cu), ten(moi), cu);
    assert.ok(ten(cu).includes("Sơ đồ trang › Hướng dẫn"), `${cu}: ${JSON.stringify(ten(cu))}`);
  }
});

test("C4e (đổi tên «Loại đối tác» → «Vai người dùng», «Cấp đại lý» → «Cấp độ đại lý», 2/11): người gõ tên cũ được đối xử như tên mới — cùng đoạn, và có đoạn «Thêm vai trò» / «Cấp độ đại lý» ở kết quả đầu", () => {
  assert.deepEqual(tachTu("loại đối tác"), tachTu("vai người dùng"));
  assert.deepEqual(tachTu("cấp đại lý"), tachTu("cấp độ đại lý"));
  const kho = chiaKho();
  const vec = kho.map(() => mot(1));
  const ten = (c: string, quyen: PermissionCode[]) => chonDoanTron(c, mot(0), kho, vec, quyen).map((x) => x.doan.ten);
  for (const quyen of [["SALES"], ["ACCOUNTING"]] as PermissionCode[][]) {
    assert.deepEqual(ten("loại đối tác là gì", quyen), ten("vai người dùng là gì", quyen), `${quyen}: loại đối tác`);
    assert.ok(ten("loại đối tác là gì", quyen).slice(0, 5).includes("Kế toán › Thêm vai trò"), `${quyen}: ${JSON.stringify(ten("loại đối tác là gì", quyen).slice(0, 5))}`);
    assert.deepEqual(ten("cấp đại lý là gì", quyen), ten("cấp độ đại lý là gì", quyen), `${quyen}: cấp đại lý`);
    assert.ok(ten("cấp đại lý là gì", quyen).slice(0, 3).includes("Kế toán › Cấp độ đại lý"), `${quyen}: ${JSON.stringify(ten("cấp đại lý là gì", quyen).slice(0, 3))}`);
  }
});

test("C4d (R44, 2026-10-27): «trợ giúp ở đâu» / «hướng dẫn ở đâu» ra đoạn nói trang Hướng dẫn nằm ở đâu (trước đổi tên, «trợ giúp ở đâu» ra trang Trợ giúp)", () => {
  const kho = chiaKho();
  const vec = kho.map(() => mot(1));
  const ten = (c: string) => chonDoanTron(c, mot(0), kho, vec, ["SALES"]).map((x) => x.doan.ten);
  for (const c of ["trợ giúp ở đâu", "hướng dẫn ở đâu", "trang trợ giúp ở đâu", "trang hướng dẫn ở đâu"]) {
    assert.ok(ten(c).slice(0, 3).includes("Phần chung › Hướng dẫn và Hỗ trợ"), `${c}: ${JSON.stringify(ten(c).slice(0, 4))}`);
  }
});

test("C5: truy vấn = câu hiện tại + câu trước gần nhất — câu nối tiếp không khớp gì vẫn ra đoạn nhờ câu trước", () => {
  const vec = KHO.map(() => mot(1));
  assert.deepEqual(chonDoanTron("còn trên điện thoại thì sao", mot(0), KHO, vec, ["SALES"]), []);
  assert.deepEqual(tom(chonDoanTron(truyVanTim("còn trên điện thoại thì sao", "đổi PIN thế nào"), mot(0), KHO, vec, ["SALES"])), [["Đổi PIN", false, true]]);
});

test("daChonTuKhoa (đường lùi): mọi đoạn cờ khớp từ khoá, không khớp nghĩa", () => {
  assert.deepEqual(tom(daChonTuKhoa([KHO[2]!])), [["Đổi PIN", false, true]]);
});

test("biên: đoạn vecDoan null nhưng khớp từ khoá mạnh vẫn được giữ — cờ [không nghĩa, có từ khoá]", () => {
  assert.deepEqual(tom(chonDoanTron("cách dùng nút đặt gấp", mot(0), KHO, [null, null, null, null], ["SALES"])), [["Đặt gấp", false, true]]);
});

test("biên: véc-tơ toàn 0 (câu hỏi hoặc đoạn) và vecDoan ngắn hơn kho ⇒ không lỗi, coi như không có tín hiệu nghĩa", () => {
  const khong = new Float32Array(SO_CHIEU_NHUNG);
  assert.deepEqual(tom(chonDoanTron("đổi PIN", mot(0), KHO, [khong, khong, khong, khong], ["SALES"])), [["Đổi PIN", false, true]]);
  assert.deepEqual(tom(chonDoanTron("đổi PIN", khong, KHO, KHO.map(() => mot(0)), ["SALES"])), [["Đổi PIN", false, true]]);
  assert.deepEqual(tom(chonDoanTron("đổi PIN", mot(0), KHO, [mot(1)], ["SALES"])), [["Đổi PIN", false, true]]);
  assert.deepEqual(chonDoanTron("quên mật khẩu", mot(0), KHO, [], ["SALES"]), []);
});

test("khớp mạnh nhánh CẶP âm tiết: đoạn chỉ khớp một cặp liền nhau + một âm tiết đơn (không đủ nhánh điểm cao) vẫn được giữ; đoạn khớp lẻ âm tiết bị bỏ", () => {
  const kho: DoanTriThuc[] = [
    { ten: "Kho", quyen: [], chu: "Xe có hàng sẵn ở bến." },
    { ten: "Khác", quyen: [], chu: "Hàng mới về kho hôm qua." },
  ];
  assert.deepEqual(khopManh("có hàng", kho, ["SALES"]), [true, false]);
  assert.deepEqual(tom(chonDoanTron("có hàng", mot(0), kho, [mot(1), mot(1)], ["SALES"])), [["Kho", false, true]]);
});
