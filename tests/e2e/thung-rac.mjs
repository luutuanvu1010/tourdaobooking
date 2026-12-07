// «XOÁ», «THÙNG RÁC», «KHÔI PHỤC» ĐƠN (ADR-0238 Phần 1) trên API THẬT (wrangler dev, D1 local tạm — workerd). Bài chi tiết từng nhánh ở src/thung-rac-don.test.ts (khung thử
// SQLite); kịch bản này giữ các ca phải chạy trên D1 thật: lô Xoá có CÂU GÁC `json_extract` (bốn câu khi người xoá không phải Toàn quyền, hai câu khi là Toàn quyền) — D1 phải
// nhận câu và chạy đúng (điều kiện sai thì không ném); câu gác ném thì lời báo của D1 mang đúng dấu mà máy chủ dịch (`loaiChanXoa`); trigger 0196 chặn ghi vào đơn đã xoá.
// Người xoá: tài khoản dùng một lần Bán hàng + Quản lý bán hàng + «Quyền xoá» (luật kéo theo: phải có một trong Quản trị / Kế toán / Quản lý bán hàng). Mọi đơn được KHÔI PHỤC ở
// cuối — kiểm dữ liệu cuối máy (R-ORD-XOA-1..3) chạy trên dữ liệu sạch; đơn thử là đơn riêng của kịch bản.
import assert from "node:assert/strict";
import { ACCOUNTS, call, catalogService, ensureFakeCatalog, gieoTaiKhoanLai, orderInput, session, sql, vnDate } from "./lib.mjs";
import { CAU_DA_XOA, DAU_CHAN_XOA, loaiChanXoa } from "../../src/shared/thung-rac.ts";
import { CAU_TU_CHOI_XOA } from "../../src/shared/quyen-xoa.ts";

await ensureFakeCatalog();
const SUPER = await session(ACCOUNTS.superAdmin);
const ACC = await session(ACCOUNTS.accountant);
const tag = Date.now().toString(36);
const QL = (await gieoTaiKhoanLai(`Quản Lý Xoá Thử ${tag}`, ["SALES", "SALES_MANAGER", "DATA_TRASH"])).cookie;
const hinh = (r) => `${r.status} ${JSON.stringify(r.body)}`;
const lapDon = async (cookie, ten) => {
  const r = await call(cookie, "POST", "/api/orders", orderInput({ customerName: ten, customerPhone: "0913570002", services: [catalogService({ departDate: vnDate(6) })] }));
  assert.equal(r.status, 201, hinh(r));
  return r.body.order;
};
const coTrongDanhSach = async (cookie, ma) => (await call(cookie, "GET", `/api/orders?limit=100&q=${encodeURIComponent(ma)}`)).body.orders.some((o) => o.orderCode === ma);

// 1) Người có «Quyền xoá» (không phải Toàn quyền) xoá nháp của mình: lô có đủ bốn câu gác (khách, vé, tiền, lời khai cọc) chạy trên D1 thật.
const nhap = await lapDon(QL, `Khách Thùng Rác ${tag}`);
assert.ok(await coTrongDanhSach(QL, nhap.orderCode), "đối chứng: nháp có trong danh sách trước khi xoá");
let r = await call(QL, "POST", `/api/orders/${nhap.id}/xoa`, { lyDo: "Nhập trùng đơn thử" });
assert.equal(r.status, 200, `xoá nháp: ${hinh(r)}`);
console.log("✓ người có Quyền xoá xoá nháp của mình (lô bốn câu gác trên D1) → 200");
r = await call(QL, "GET", `/api/orders/${nhap.id}`);
assert.equal(r.status, 410, hinh(r));
assert.deepEqual(r.body, { error: { code: "da_xoa", message: CAU_DA_XOA } });
assert.ok(!(await coTrongDanhSach(QL, nhap.orderCode)), "đơn đã xoá rời danh sách");
r = await call(QL, "POST", `/api/orders/${nhap.id}/xoa`, { lyDo: "Xoá lần hai" });
assert.equal(r.status, 409, hinh(r));
assert.equal(r.body.error.code, "da_xoa");
console.log("✓ người lập mở lại → 410 «Dữ liệu này đã bị xoá»; đơn rời danh sách; xoá lần hai → 409");

// 2) Toàn quyền: trang Thùng rác có đơn; mở được nháp người lập đã tự xoá (C6) kèm daXoa; khôi phục; khôi phục lần hai → 409.
r = await call(SUPER, "GET", "/api/orders/thung-rac");
assert.equal(r.status, 200, hinh(r));
const dong = r.body.don.find((d) => d.id === nhap.id);
assert.ok(dong && dong.maDon === nhap.orderCode && dong.lyDo === "Nhập trùng đơn thử", `dòng Thùng rác: ${JSON.stringify(dong)}`);
assert.equal((await call(QL, "GET", "/api/orders/thung-rac")).status, 403, "người không phải Toàn quyền không xem Thùng rác");
r = await call(SUPER, "GET", `/api/orders/${nhap.id}`);
assert.equal(r.status, 200, hinh(r));
assert.equal(r.body.daXoa, true);
r = await call(SUPER, "POST", `/api/orders/${nhap.id}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" });
assert.equal(r.status, 200, hinh(r));
r = await call(SUPER, "POST", `/api/orders/${nhap.id}/khoi-phuc`, { lyDo: "Lần hai" });
assert.equal(r.status, 409, hinh(r));
assert.equal(r.body.error.code, "khong_o_thung_rac");
r = await call(QL, "GET", `/api/orders/${nhap.id}`);
assert.equal(r.status, 200, hinh(r));
assert.ok(await coTrongDanhSach(QL, nhap.orderCode), "đơn khôi phục hiện lại ở danh sách");
console.log("✓ Toàn quyền: Thùng rác có đơn, mở được (daXoa), khôi phục 200, lần hai 409; người lập thấy lại đơn");

// 3) Đơn ĐÃ CÓ TIỀN: người có mã nhận 403 don_co_tien (billing trả lời trên D1 thật); Toàn quyền xoá được (lô hai câu gác); trigger 0196 chặn khoản thu MỚI → 410; khôi phục.
const coTien = await lapDon(QL, `Khách Có Tiền ${tag}`);
r = await call(QL, "POST", `/api/orders/${coTien.id}/status`, { status: "confirmed" });
assert.equal(r.status, 200, `xác nhận: ${hinh(r)}`);
r = await call(ACC, "POST", `/api/orders/${coTien.id}/payments`, { soTien: 50000, hinhThuc: "CASH", nguoiThu: "cong_ty" });
assert.equal(r.status, 201, `khoản thu: ${hinh(r)}`);
r = await call(QL, "POST", `/api/orders/${coTien.id}/xoa`, { lyDo: "Khách đổi ý thử" });
assert.equal(r.status, 403, hinh(r));
assert.equal(r.body.error.code, "don_co_tien");
assert.equal(r.body.error.message, CAU_TU_CHOI_XOA.don_co_tien);
r = await call(SUPER, "POST", `/api/orders/${coTien.id}/xoa`, {}); // lý do xoá không bắt buộc (chủ 3/12) — cột reason trên D1 thật nhận «Không nêu lý do»
assert.equal(r.status, 200, `Toàn quyền xoá đơn có tiền, không lý do: ${hinh(r)}`);
assert.equal((await call(SUPER, "GET", "/api/orders/thung-rac")).body.don.find((d) => d.id === coTien.id)?.lyDo, "Không nêu lý do");
r = await call(ACC, "POST", `/api/orders/${coTien.id}/payments`, { soTien: 10000, hinhThuc: "CASH", nguoiThu: "cong_ty" });
assert.equal(r.status, 410, `khoản thu mới vào đơn đã xoá: ${hinh(r)}`);
assert.equal(r.body.error.code, "da_xoa");
r = await call(SUPER, "POST", `/api/orders/${coTien.id}/khoi-phuc`, { lyDo: "Lấy lại đơn thử" });
assert.equal(r.status, 200, hinh(r));
console.log("✓ đơn có tiền: người có mã 403 don_co_tien; Toàn quyền xoá 200; khoản thu mới vào đơn đã xoá 410; khôi phục 200");

// 3b) Xoá nhiều đơn (đặc tả 2026-12-05, đợt 2 2026-12-06): cờ `nhieuDon` — người có «Quyền xoá» bị từ chối; Toàn quyền xoá đơn sạch và đơn có tiền.
const sach = await lapDon(SUPER, `Khách Xoá Nhiều ${tag}`);
const cuaQl = await lapDon(QL, `Khách Của Quản Lý ${tag}`);
r = await call(QL, "POST", `/api/orders/${cuaQl.id}/xoa`, { nhieuDon: true });
assert.equal(r.status, 403, hinh(r));
assert.equal(r.body.error.code, "khong_co_quyen_xoa_nhieu");
r = await call(SUPER, "POST", `/api/orders/${sach.id}/xoa`, { nhieuDon: true });
assert.equal(r.status, 200, hinh(r));
// Đợt 2 (T2): lệnh Huỷ đơn kiểu nhiều đơn từ chối đơn có tiền (câu 1 = A; lô đủ hai câu gác tiền trên D1 thật), đơn vẫn nguyên. coTien đã khôi phục ở bước 3.
r = await call(SUPER, "POST", `/api/orders/${coTien.id}/status`, { status: "cancelled", lyDo: "OTHER", ghiChu: "Xoá nhiều đơn", nhieuDon: true });
assert.equal(r.status, 409, hinh(r));
assert.equal(r.body.error.code, "bo_qua_don_co_tien");
// Đợt 2 (T1): đơn có tiền không còn bị bỏ qua khi xoá nhiều.
r = await call(SUPER, "POST", `/api/orders/${coTien.id}/xoa`, { nhieuDon: true });
assert.equal(r.status, 200, hinh(r));
assert.equal((await call(SUPER, "POST", `/api/orders/${sach.id}/khoi-phuc`, { lyDo: "Lấy lại đơn thử" })).status, 200);
console.log("✓ xoá nhiều: người có mã 403; Toàn quyền xoá đơn sạch 200, đơn có tiền xoá được (đợt 2); huỷ kiểu nhiều đơn đơn có tiền bị từ chối");

// 4) Câu gác NÉM trên D1 thật (workerd, cùng bộ máy của wrangler dev): lời báo phải mang đúng dấu mà máy chủ dịch. Không tạo được đua thật qua API (câu đọc trước và câu gác
// cùng điều kiện), nên chạy đúng khuôn câu gác với điều kiện ĐÚNG qua `wrangler d1 execute --local` trên cùng CSDL tạm.
for (const [loai, dau] of Object.entries(DAU_CHAN_XOA)) {
  let loi = null;
  try {
    await sql(`SELECT json_extract('{}', '${dau}') WHERE EXISTS (SELECT 1)`);
  } catch (e) {
    loi = e;
  }
  assert.ok(loi, `${loai}: câu gác với điều kiện đúng phải ném trên D1`);
  assert.equal(loaiChanXoa(loi), loai, `${loai}: lời báo của D1 phải mang dấu «${dau}» — ${String(loi).slice(0, 300)}`);
}
console.log("✓ câu gác với điều kiện đúng ném trên D1, lời báo mang đúng dấu (khách / vé / tiền)");
