// ADR-0165 tiêu chí nghiệm thu 1–7 (đọc bằng tên mới của ADR-0238 «Tên gọi»: Ẩn → Xoá, Hiện lại → Khôi phục, «Đơn đã ẩn» → «Đơn đã xoá») — Task 5 kế hoạch 2026-12-01, với đơn CÓ TIỀN
// do Toàn quyền xoá qua route thật. Bài quét đường đọc (tests/audit/thung-rac-quet-khung.mjs) giữ phần «không lộ» của mọi route; bài này giữ phần SỐ và LỆNH SỔ:
//   1. mọi bảng bil_* có đúng số dòng như trước; số dư từ v_bil_party_balance giống hệt;   2. kiểm dữ liệu (audit-checks) 0 vi phạm mức fail trước / sau, kể cả đơn đã giao;
//   3. «Doanh thu của tôi» và số đếm giảm đúng đơn đó;   4. Kế toán nộp, đảo, «Thay lần thu» (C8-2) được trên đơn đã xoá; khoản thu MỚI của khách — kể cả ghi bù N = 0
//      và huỷ khoản phân định (đòi được khách) — bị CSDL từ chối (và route trả 410 rõ ràng —
//      cả «Khách đã trả bạn X» kèm khoản nộp của đại lý);   5. xoá rồi khôi phục: mọi con số như cũ;   6. tài khoản giữ quyền Đối tác thấy «Đơn đã xoá» mà không nhận mã đơn
//      lẫn id của đơn; Đối tác không mở được đơn;   7. đơn huỷ còn giữ cọc sau khi xoá vẫn ở Sổ cọc với hạn hoàn đúng.
// Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { A, ACC, ADM, H, LAI, PARTNER, SUP, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CAU_DA_XOA, CHU_DON_DA_XOA } from "./shared/thung-rac.ts";

type W = ReturnType<typeof setup>;
const LY_DO = { lyDo: "Đơn thử có tiền, xoá thử" };
const xoa = (w: W, id: string) => w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: LY_DO });
const khoiPhuc = (w: W, id: string) => w.call("POST", `/api/orders/${id}/khoi-phuc`, { as: SUP, body: { lyDo: "Xoá nhầm, khôi phục" } });
const ok = async (p: Promise<{ status: number; text: string; json: any }>, ma: number, viec: string) => {
  const r = await p;
  assert.equal(r.status, ma, `${viec}: ${r.text}`);
  return r;
};

async function donXacNhan(w: W, ngay = inDays(3), them: Record<string, unknown> = {}): Promise<{ id: string; ma: string; tong: number }> {
  const r = await ok(w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Sổ Tiền", customerPhone: "0912345678", services: [svc("ZB1", ngay)], ...them } }), 201, "lập đơn");
  await ok(w.call("POST", `/api/orders/${r.json.order.id}/status`, { as: A, body: { status: "confirmed" } }), 200, "xác nhận");
  return { id: r.json.order.id, ma: r.json.order.orderCode, tong: Number(w.q("SELECT total FROM orders WHERE id = ?", r.json.order.id)[0].total) };
}
/**
 * ADR-0250 (bản 3): «ĐƠN KHÁCH LẺ KIỂU CŨ» đã xác nhận (w.donKhachLeCu — không bên đặt, không dấu đơn đối tác; Kế toán «Chụp bù» ⇒ bản chụp NONE). Dùng ở bài cần hành vi chỉ còn ở
 * đơn cũ («Công ty thu» chuyển khoản) hoặc số của đơn bán lẻ (ô «Còn thiếu tiền» của Kế toán không cộng đơn đối tác).
 */
async function donCuXacNhan(w: W, ngay = inDays(3)): Promise<{ id: string; ma: string; tong: number }> {
  const id: string = await w.donKhachLeCu({ as: A, keToan: ACC, body: { customerName: "Khách Sổ Tiền", customerPhone: "0912345678", services: [svc("ZB1", ngay)] } });
  const o = w.q("SELECT order_code, total FROM orders WHERE id = ?", id)[0];
  return { id, ma: String(o.order_code), tong: Number(o.total) };
}
/** Đơn ĐÃ GIAO có tiền: ngày đi hôm nay, người phụ trách H; người lập A tự thu đủ tiền mặt (dòng giữ hộ trên A) rồi H bấm «Đối tác đã trả đủ». */
async function donDaGiao(w: W) {
  const d = await donXacNhan(w, inDays(0), { handlerStaffId: H });
  await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: d.tong, hinhThuc: "CASH", nguoiThu: "toi" } }), 201, "thu đủ");
  await ok(w.call("POST", `/api/orders/${d.id}/delivered`, { as: H, body: {} }), 200, "khách đã trả đủ");
  return d;
}
/** Số dòng của MỌI bảng bil_* (danh sách lấy từ lược đồ — bảng mới không lọt) + toàn bộ view số dư. */
function anhSo(w: W) {
  const bang = (w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'bil\\_%' ESCAPE '\\' ORDER BY name") as { name: string }[]).map((r) => r.name);
  assert.ok(bang.length >= 20, `chống bài rỗng: chỉ ${bang.length} bảng bil_*`);
  return {
    dem: Object.fromEntries(bang.map((t) => [t, Number(w.q(`SELECT count(*) AS n FROM "${t}"`)[0].n)])),
    soDu: w.q("SELECT * FROM v_bil_party_balance ORDER BY 1, 2"),
  };
}
function kiemDuLieu(w: W): { fail: number; loi: string[] } {
  let fail = 0;
  const loi: string[] = [];
  for (const c of CHECKS) {
    if (c.level !== "fail") continue;
    const n = demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
    fail += n;
    if (n > 0) loi.push(`${c.code}: ${n}`);
  }
  return { fail, loi };
}

test("tiêu chí 1, 2, 5: đơn ĐÃ GIAO có tiền — xoá: mọi bảng bil_* đúng số dòng, số dư v_bil_party_balance giống hệt, kiểm dữ liệu 0 vi phạm; khôi phục: mọi con số như cũ", async () => {
  const w = setup();
  // Dữ liệu khoẻ (khuôn src/audit-invariants.test.ts): tài khoản lai kiểu cũ của khung thử ĐÚNG là vi phạm R-LC-1c — không liên quan đơn — đóng dòng Đối tác của nó.
  w.sqlite.prepare("UPDATE stf_permission SET valid_to_at = valid_from_at WHERE staff_id = ? AND permission_type_code = 'PARTNER'").run(LAI);
  const d = await donDaGiao(w);
  const truoc = anhSo(w);
  assert.ok(truoc.dem.bil_debt_line > 0 && truoc.soDu.length > 0, "đơn có dòng sổ và số dư");
  const k0 = kiemDuLieu(w);
  assert.equal(k0.fail, 0, `trước khi xoá: ${k0.loi.join("; ")}`);
  const soCongNo0 = (await ok(w.call("GET", "/api/ledger", { as: ACC }), 200, "Sổ công nợ")).json.soDu;
  await ok(xoa(w, d.id), 200, "Toàn quyền xoá đơn đã giao có tiền");
  assert.deepEqual(anhSo(w), truoc, "sau khi xoá: số dòng mọi bảng bil_* và số dư không đổi");
  const k1 = kiemDuLieu(w);
  assert.equal(k1.fail, 0, `sau khi xoá: ${k1.loi.join("; ")}`);
  assert.deepEqual((await w.call("GET", "/api/ledger", { as: ACC })).json.soDu, soCongNo0, "Sổ công nợ: số dư từng bên không đổi");
  // «Sổ của tôi» của người đang giữ tiền: dòng còn nguyên, ghi «Đơn đã xoá» (nhân viên nội bộ thấy kèm mã đơn — ADR-0165 Đ3).
  const cuaToi = (await ok(w.call("GET", "/api/ledger/mine", { as: A }), 200, "Sổ của tôi")).json;
  const dong = cuaToi.dong.filter((x: { nhanDon?: string }) => x.nhanDon === CHU_DON_DA_XOA);
  assert.ok(dong.length > 0 && dong.every((x: { maDon: string | null }) => x.maDon === d.ma), "dòng của đơn đã xoá: nhãn «Đơn đã xoá» kèm mã đơn cho nhân viên nội bộ");
  await ok(khoiPhuc(w, d.id), 200, "khôi phục");
  assert.deepEqual(anhSo(w), truoc, "sau khôi phục: như cũ");
  assert.equal(kiemDuLieu(w).fail, 0);
  assert.ok(!(await w.call("GET", "/api/ledger/mine", { as: A })).text.includes(CHU_DON_DA_XOA), "khôi phục: không còn nhãn");
});

test("tiêu chí 3, 5: «Doanh thu của tôi» và số đếm giảm đúng giá trị đơn đã xoá, khớp danh sách đơn; «Còn thiếu tiền» bỏ đơn đó; khôi phục ⇒ như cũ", async () => {
  const w = setup();
  // ADR-0250 (bản 3) — dữ liệu: ô «Còn thiếu tiền» của Kế toán chỉ cộng số bán lẻ của đơn KHÔNG phải đơn đối tác ⇒ hai đơn khách lẻ kiểu cũ (ý bài giữ nguyên: số giảm đúng đơn đã xoá).
  await donCuXacNhan(w);
  const d = await donCuXacNhan(w);
  await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: "toi" } }), 201, "thu một phần");
  const doc = async () => {
    const db = (await ok(w.call("GET", "/api/orders/dashboard", { as: A }), 200, "Trang chủ")).json.revenueWeek;
    const ds = (await ok(w.call("GET", "/api/orders?limit=100", { as: A }), 200, "danh sách")).json.orders as { id: string; total: number; status: string }[];
    const thieu = (await ok(w.call("GET", "/api/ledger/unpaid-summary", { as: ACC }), 200, "Còn thiếu tiền")).json;
    return { tong: db.total as number, so: db.count as number, ds, thieu };
  };
  const truoc = await doc();
  assert.ok(truoc.so >= 2 && truoc.tong >= 2 * d.tong, "chống bài rỗng: doanh thu tuần có hai đơn");
  await ok(xoa(w, d.id), 200, "xoá");
  const sau = await doc();
  assert.equal(sau.tong, truoc.tong - d.tong, "doanh thu giảm đúng giá trị đơn");
  assert.equal(sau.so, truoc.so - 1, "số đơn giảm một");
  assert.deepEqual(sau.ds.map((o) => o.id).sort(), truoc.ds.map((o) => o.id).filter((id) => id !== d.id).sort(), "danh sách bỏ đúng đơn đó");
  assert.equal(sau.tong, sau.ds.filter((o) => o.status === "confirmed").reduce((s, o) => s + o.total, 0), "doanh thu khớp danh sách đơn sau khi lọc");
  assert.equal(sau.thieu.count, truoc.thieu.count - 1, "«Còn thiếu tiền» bỏ đơn đã xoá");
  assert.equal(sau.thieu.total, truoc.thieu.total - (d.tong - 100_000));
  await ok(khoiPhuc(w, d.id), 200, "khôi phục");
  const lai = await doc();
  assert.deepEqual([lai.tong, lai.so, lai.thieu], [truoc.tong, truoc.so, truoc.thieu], "khôi phục: mọi con số như cũ");
});

// ---- Tiêu chí 4 (vòng sửa 1, người soát Task 5 — Quan trọng 3): MỌI lệnh sổ của ADR-0165 Đ3 chạy qua route thật trên đơn ĐÃ XOÁ có tiền -----------------------------------------
const congTy = (w: W): string => String(w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id);
const khoanThu = (w: W, id: string): string => String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL AND kind_code = 'CUSTOMER_PAYMENT' ORDER BY rowid DESC LIMIT 1", id)[0].id);
const homNayVn = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
/** Mức hoa hồng cho vai Đại lý (bên đặt được hưởng: «Đối tác đã trả đủ» sinh dòng hoa hồng — công ty nợ đại lý) + tài khoản nhận tiền của công ty (phiếu công nợ, QR). */
async function nenDaiLy(w: W) {
  await ok(w.call("PUT", `/api/parties/${congTy(w)}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
  await ok(w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 50_000, tuNgay: "2026-01-01" } }), 201, "mức hoa hồng");
}
/** Đơn ĐÃ GIAO có phân định đã quyết (đề nghị của Kế toán, Quản trị quyết). Trả id phân định (bước RULING). */
async function daGiaoVaQuyet(w: W, truongHop: "T4" | "T6" | "T10", soTien = 100_000): Promise<{ d: Awaited<ReturnType<typeof donDaGiao>>; ruling: string }> {
  const d = await donDaGiao(w);
  const q = (await ok(w.call("POST", "/api/ledger/phan-dinh", { as: ACC, body: { orderId: d.id, soTien, lyDo: "Khách phản ánh quên đón" } }), 201, "đề nghị phân định")).json.id;
  const ben = truongHop === "T10" ? {} : { benChiuPartyId: `pty-${H}` };
  const r = await ok(w.call("POST", `/api/ledger/phan-dinh/${q}/quyet`, { as: ADM, body: { soTien, truongHop, coTienRa: truongHop !== "T4", lyDo: "Đã nghe hai bên trình bày", ...ben } }), 201, "phân định");
  return { d, ruling: r.json.id as string };
}
/** Đơn ĐÃ HUỶ còn giữ cọc 200.000 (người lập tự thu tiền mặt rồi huỷ). */
async function donHuyGiuCoc(w: W) {
  const d = await donXacNhan(w);
  await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: 200_000, hinhThuc: "CASH", nguoiThu: "toi" } }), 201, "thu cọc");
  await ok(w.call("POST", `/api/orders/${d.id}/status`, { as: A, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }), 200, "huỷ");
  return d;
}
/** Đơn đại lý (Đối tác lập, Gửi đơn nhánh B) có khoản nộp đang chờ (khai «Khách đã trả bạn X» lúc đơn còn sống). Trả mã khoản nộp. */
async function donCoKhoanNop(w: W) {
  await nenDaiLy(w);
  const r = await ok(w.call("POST", "/api/orders", { as: PARTNER, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], paymentTerm: "PREPAID" } }), 201, "đại lý lập đơn");
  const id = r.json.order.id as string;
  await ok(w.call("POST", `/api/orders/${id}/gui-don`, { as: PARTNER, body: {} }), 200, "gửi đơn");
  const phieu = (await ok(w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: PARTNER }), 200, "phiếu công nợ")).json.phieu;
  await ok(w.call("POST", `/api/orders/${id}/khoan-nop`, { as: PARTNER, body: { soTien: phieu.nop.tran, ngayChuyen: homNayVn(), khachDaTra: phieu.nop.khachDaTra, bienLai: { noiDung: Buffer.from(PNG).toString("base64") } } }), 201, "khoản nộp");
  const nop = w.q("SELECT id, amount FROM bil_agent_remittance WHERE order_id = ?", id)[0] as { id: string; amount: number };
  return { id, nop: nop.id, soTien: nop.amount };
}
type Ket = { status: number; text: string; json: any };
/** Hiệu ứng của một lô «Thay lần thu» trên đơn đã xoá (C8-2): khoản thu cũ có dòng đảo, khoản thu thay thế đúng số, cả hai mang dấu = id phiếu REPLACEMENT duy nhất của đơn. */
function thayDaGhi(w: W, id: string, cu: string, soMoi: number, viec: string): void {
  const phieu = w.q("SELECT id FROM bil_posting WHERE order_id = ? AND kind_code = 'REPLACEMENT'", id) as { id: string }[];
  assert.equal(phieu.length, 1, `${viec}: một phiếu đánh dấu`);
  const dau = phieu[0]!.id;
  assert.equal(w.q("SELECT count(*) AS n FROM bil_payment_receipt WHERE reverses_id = ? AND replacement_id = ?", cu, dau)[0].n, 1, `${viec}: khoản thu cũ có dòng đảo mang dấu`);
  assert.deepEqual(w.q("SELECT amount FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL AND replacement_id = ?", id, dau).map((r: any) => Number(r.amount)), [soMoi], `${viec}: khoản thu thay thế đúng số, mang dấu`);
  assert.equal(w.q("SELECT count(*) AS n FROM ord_order_trash WHERE order_id = ? AND restored_at IS NULL", id)[0].n, 1, `${viec}: đơn vẫn ở Thùng rác`);
}
/**
 * Bảng lệnh sổ: `truoc` dựng đơn có tiền khi đơn CÒN SỐNG (trả đơn sẽ xoá + dữ kiện cho lệnh), bài xoá đơn bằng route thật của Toàn quyền, rồi `lam` gọi lệnh qua route thật.
 * `mong`: mã mong đợi — 2xx (lệnh sổ vẫn chạy, ADR-0165 Đ3) hoặc 410 (đang chặn, có ghi lý do).
 */
const LENH_SO: {
  ten: string; truoc: (w: W) => Promise<{ id: string; x?: any }>; lam: (w: W, id: string, x: any) => Promise<Ket>; mong: 200 | 201 | 410; ghiChu?: string;
  /** Kiểm hiệu ứng riêng của lệnh (sau 2xx) — ngoài phép «có ghi» chung. */
  hieuUng?: (w: W, id: string, x: any) => void;
}[] = [
  {
    ten: "quyết toán «nộp về công ty»",
    truoc: async (w) => {
      const d = await donXacNhan(w);
      await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: 200_000, hinhThuc: "CASH", nguoiThu: "toi" } }), 201, "người lập giữ tiền");
      return d;
    },
    lam: (w, id) => w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: `pty-${A}`, phanBo: [{ orderId: id, soTien: 100_000 }] } }),
    mong: 201,
  },
  {
    ten: "quyết toán «công ty trả» (hoa hồng đại lý của đơn đã giao)",
    truoc: async (w) => {
      await nenDaiLy(w);
      const d = await donXacNhan(w, inDays(0), { bookerPartyId: `pty-${PARTNER}` });
      await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: d.tong, hinhThuc: "CASH", nguoiThu: "cong_ty" } }), 201, "công ty thu đủ");
      await ok(w.call("POST", `/api/orders/${d.id}/delivered`, { as: SUP, body: {} }), 200, "khách đã trả đủ");
      return d;
    },
    lam: (w, id) => w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "tra", partyId: `pty-${PARTNER}`, phanBo: [{ orderId: id, soTien: 50_000 }] } }),
    mong: 201,
  },
  {
    ten: "hoàn khách",
    truoc: async (w) => {
      const d = await donXacNhan(w);
      await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: d.tong, hinhThuc: "CASH", nguoiThu: "cong_ty" } }), 201, "công ty thu đủ");
      return d;
    },
    lam: (w, id) => w.call("POST", "/api/ledger/refunds", { as: ACC, body: { orderId: id, soTien: 100_000, hinhThuc: "CASH", nguoiTra: "cong_ty" } }),
    mong: 201,
  },
  {
    ten: "xác nhận «Công ty đã nhận» (khoản chuyển khoản người lập khai)",
    truoc: async (w) => {
      const d = await donCuXacNhan(w); // ADR-0250: «Công ty thu» chuyển khoản chỉ còn ở đơn khách lẻ kiểu cũ (đơn đối tác chỉ thu hộ tiền mặt)
      await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: 100_000, hinhThuc: "BANK_TRANSFER", nguoiThu: "cong_ty" } }), 201, "khai công ty thu");
      return { id: d.id, x: khoanThu(w, d.id) };
    },
    lam: (w, _id, rc) => w.call("POST", `/api/ledger/company-receipts/${rc}/confirm`, { as: ACC, body: { maGiaoDich: "TRXOA0001", soThucChuyen: 100_000 } }),
    mong: 200,
  },
  {
    ten: "xác nhận «Bên kia đã nhận» (khách trả cho bên đặt)",
    truoc: async (w) => {
      await nenDaiLy(w);
      const d = await donXacNhan(w, inDays(3), { bookerPartyId: `pty-${PARTNER}` });
      await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: "ben_dat" } }), 201, "khai khách trả bên đặt");
      return { id: d.id, x: khoanThu(w, d.id) };
    },
    lam: (w, _id, rc) => w.call("POST", `/api/ledger/counterparty-receipts/${rc}/confirm`, { as: ACC, body: {} }),
    mong: 200,
  },
  {
    ten: "huỷ (đảo) khoản thu",
    truoc: async (w) => {
      const d = await donXacNhan(w);
      await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } }), 201, "công ty thu");
      return { id: d.id, x: khoanThu(w, d.id) };
    },
    lam: (w, _id, rc) => w.call("POST", "/api/ledger/adjustments", { as: ACC, body: { loai: "dao_lan_thu", receiptId: rc, lyDo: "ghi nhầm số tiền khách đưa" } }),
    mong: 201,
  },
  {
    ten: "huỷ (đảo) dòng nộp",
    truoc: async (w) => {
      const d = await donXacNhan(w);
      await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: 200_000, hinhThuc: "CASH", nguoiThu: "toi" } }), 201, "người lập giữ tiền");
      await ok(w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: `pty-${A}`, phanBo: [{ orderId: d.id, soTien: 100_000 }] } }), 201, "nộp");
      return { id: d.id, x: String(w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT' AND reverses_line_id IS NULL", d.id)[0].id) };
    },
    lam: (w, _id, dong) => w.call("POST", "/api/ledger/adjustments", { as: ACC, body: { loai: "dao_dong", lineId: dong, lyDo: "ghi nhầm lần nộp" } }),
    mong: 201,
  },
  ...(["duyet", "tu-choi", "rut"] as const).map((lenh) => ({
    ten: `yêu cầu điều chỉnh: ${lenh === "duyet" ? "người thứ hai duyệt" : lenh === "tu-choi" ? "từ chối" : "người tạo rút"}`,
    truoc: async (w: W) => {
      const d = await donXacNhan(w);
      const y = await ok(w.call("POST", "/api/ledger/adjustments", { as: ACC, body: { loai: "dieu_chinh", orderId: d.id, benNo: `pty-${A}`, benDuocNo: congTy(w), soTien: 100_000, loaiDong: "HELD", lyDo: "nhân viên giữ hộ tiền khách đưa" } }), 201, "tạo yêu cầu");
      return { id: d.id, x: y.json.yeuCauId as string };
    },
    lam: (w: W, _id: string, yc: string) =>
      lenh === "duyet" ? w.call("POST", `/api/ledger/adjustment-requests/${yc}/approve`, { as: SUP, body: {} })
        : lenh === "tu-choi" ? w.call("POST", `/api/ledger/adjustment-requests/${yc}/reject`, { as: ADM, body: { lyDo: "Chưa đủ chứng từ" } })
          : w.call("POST", `/api/ledger/adjustment-requests/${yc}/withdraw`, { as: ACC, body: {} }),
    mong: 201 as const,
  })),
  {
    ten: "phân định: đề nghị (Kế toán)",
    truoc: async (w) => donDaGiao(w),
    lam: (w, id) => w.call("POST", "/api/ledger/phan-dinh", { as: ACC, body: { orderId: id, soTien: 50_000, lyDo: "Khách phản ánh quên đón" } }),
    mong: 201,
  },
  {
    ten: "phân định: quyết (Quản trị)",
    truoc: async (w) => {
      const d = await donDaGiao(w);
      return { id: d.id, x: (await ok(w.call("POST", "/api/ledger/phan-dinh", { as: ACC, body: { orderId: d.id, soTien: 50_000, lyDo: "Khách phản ánh quên đón" } }), 201, "đề nghị")).json.id };
    },
    lam: (w, _id, q) => w.call("POST", `/api/ledger/phan-dinh/${q}/quyet`, { as: ADM, body: { soTien: 50_000, truongHop: "T6", coTienRa: true, lyDo: "Đã nghe hai bên trình bày", benChiuPartyId: `pty-${H}` } }),
    mong: 201,
  },
  {
    ten: "phân định: ghi sổ T6 (nhân viên chịu, có trả khách)",
    truoc: async (w) => { const k = await daGiaoVaQuyet(w, "T6"); return { id: k.d.id, x: k.ruling }; },
    lam: (w, _id, ruling) => w.call("POST", `/api/ledger/phan-dinh/${ruling}/ghi`, { as: ACC, body: { hinhThuc: "CASH" } }),
    mong: 201,
  },
  {
    ten: "phân định: ghi sổ T10 (công ty chịu — bất khả kháng, có trả khách)",
    truoc: async (w) => { const k = await daGiaoVaQuyet(w, "T10"); return { id: k.d.id, x: k.ruling }; },
    lam: (w, _id, ruling) => w.call("POST", `/api/ledger/phan-dinh/${ruling}/ghi`, { as: ACC, body: { hinhThuc: "CASH" } }),
    mong: 201,
  },
  {
    ten: "phân định: ghi sổ T4 «ghi nhầm» (lô Thay khoản thu)",
    truoc: async (w) => { const k = await daGiaoVaQuyet(w, "T4"); return { id: k.d.id, x: { ruling: k.ruling, cu: khoanThu(w, k.d.id), con: k.d.tong - 100_000 } }; },
    lam: (w, _id, x) => w.call("POST", `/api/ledger/phan-dinh/${x.ruling}/ghi`, { as: ACC, body: { thay: { cu: [x.cu], moi: [{ soTien: x.con, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "Khách thật sự chỉ trả ngần này" } } }),
    mong: 201,
    ghiChu: "chủ C8-2 (1/12): lô Thay có dòng đảo là sửa sổ — trigger 0196 miễn khoản thu mang dấu của lô đang ghi, phiếu đánh dấu đòi dòng đảo cùng dấu",
    hieuUng: (w, id, x) => thayDaGhi(w, id, x.cu, x.con, "phân định T4: giảm trừ + lô Thay"),
  },
  {
    ten: "phân định: đổi bên chịu, ghi lại",
    truoc: async (w) => {
      const k = await daGiaoVaQuyet(w, "T6");
      await ok(w.call("POST", `/api/ledger/phan-dinh/${k.ruling}/ghi`, { as: ACC, body: { hinhThuc: "CASH" } }), 201, "ghi");
      return { id: k.d.id, x: String(w.q("SELECT id FROM bil_attribution WHERE order_id = ? AND step_code = 'POSTED'", k.d.id)[0].id) };
    },
    lam: async (w, _id, goc) => {
      const d = await ok(w.call("POST", `/api/ledger/phan-dinh/${goc}/doi-ben-chiu`, { as: ADM, body: { truongHop: "T6", benChiuPartyId: `pty-${A}`, lyDo: "Phân định nhầm người, đổi bên chịu" } }), 201, "đổi bên chịu");
      return w.call("POST", `/api/ledger/phan-dinh/${d.json.id}/ghi`, { as: ACC, body: { hinhThuc: "CASH" } });
    },
    mong: 201,
  },
  {
    ten: "phân định: bên chịu phản hồi",
    truoc: async (w) => {
      const k = await daGiaoVaQuyet(w, "T6");
      await ok(w.call("POST", `/api/ledger/phan-dinh/${k.ruling}/ghi`, { as: ACC, body: { hinhThuc: "CASH" } }), 201, "ghi");
      return { id: k.d.id, x: String(w.q("SELECT id FROM bil_attribution WHERE order_id = ? AND step_code = 'POSTED'", k.d.id)[0].id) };
    },
    lam: (w, _id, goc) => w.call("POST", `/api/ledger/phan-dinh-cua-toi/${goc}/phan-hoi`, { as: H, body: { noiDung: "Tôi không đồng ý vì khách đến muộn" } }),
    mong: 201,
  },
  {
    ten: "cọc: duyệt hoàn",
    truoc: async (w) => donHuyGiuCoc(w),
    lam: (w, id) => w.call("POST", `/api/orders/${id}/coc/duyet`, { as: SUP, body: { loai: "hoan", soTien: 100_000, lyDo: "Khách xin hoàn một phần cọc" } }),
    mong: 201,
  },
  {
    ten: "cọc: huỷ duyệt",
    truoc: async (w) => {
      const d = await donHuyGiuCoc(w);
      return { id: d.id, x: (await ok(w.call("POST", `/api/orders/${d.id}/coc/duyet`, { as: SUP, body: { loai: "hoan", soTien: 100_000, lyDo: "Khách xin hoàn một phần cọc" } }), 201, "duyệt")).json.duyetId };
    },
    lam: (w, id, duyet) => w.call("POST", `/api/orders/${id}/coc/duyet/${duyet}/huy`, { as: ADM, body: { soTien: 100_000, lyDo: "Khách không lấy nữa" } }),
    mong: 201,
  },
  {
    ten: "cọc: chi hoàn",
    truoc: async (w) => {
      const d = await donHuyGiuCoc(w);
      return { id: d.id, x: (await ok(w.call("POST", `/api/orders/${d.id}/coc/duyet`, { as: SUP, body: { loai: "hoan", soTien: 100_000, lyDo: "Khách xin hoàn một phần cọc" } }), 201, "duyệt")).json.duyetId };
    },
    lam: (w, id, duyet) => w.call("POST", `/api/orders/${id}/coc/chi`, { as: ACC, body: { duyetId: duyet, soTien: 100_000, hinhThuc: "CASH", nguoiTra: { partyId: `pty-${A}` }, ngayPhatSinh: homNayVn() } }),
    mong: 201,
  },
  {
    ten: "cọc: duyệt chuyển + chuyển cọc RA khỏi đơn đã xoá sang đơn còn sống",
    truoc: async (w) => {
      const d = await donHuyGiuCoc(w);
      const nhan = await donXacNhan(w);
      return { id: d.id, x: nhan.ma };
    },
    lam: async (w, id, maNhan) => {
      const dd = await ok(w.call("POST", `/api/orders/${id}/coc/duyet`, { as: ADM, body: { loai: "chuyen", soTien: 100_000, lyDo: "Lập lại đơn cho khách", donNhan: maNhan } }), 201, "duyệt chuyển");
      return w.call("POST", `/api/orders/${id}/coc/chuyen`, { as: ACC, body: { duyetId: dd.json.duyetId, soTien: 100_000, ngayPhatSinh: homNayVn(), nguoiGiu: { partyId: `pty-${A}` } } });
    },
    mong: 201,
  },
  {
    ten: "cọc: ghi «đã hoàn ngoài hệ thống» (đơn huỷ cũ) + xác nhận",
    truoc: async (w) => {
      const d = await donHuyGiuCoc(w);
      // Đơn huỷ CŨ (trước 0079 — chỉ loại này có «hoàn ngoài hệ thống»): CHỈ CSDL thử — gỡ trigger chỉ-thêm, sửa cờ, dựng lại đúng câu cũ (khuôn tests/audit/thung-rac-quet-khung.mjs).
      const t = w.q("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'ord_cancel_reason_no_update'")[0].sql as string;
      w.sqlite.exec("DROP TRIGGER ord_cancel_reason_no_update");
      w.sqlite.prepare("UPDATE ord_cancel_reason SET legacy = 1 WHERE order_id = ?").run(d.id);
      w.sqlite.exec(t);
      return d;
    },
    lam: async (w, id) => {
      await ok(w.call("POST", `/api/orders/${id}/coc/hoan-ngoai`, { as: SUP, body: { soTien: 100_000, lyDo: "Đã chuyển khoản tay trả khách ngày 10/9" } }), 201, "ghi hoàn ngoài");
      const ghi = String(w.q("SELECT id FROM bil_outside_refund WHERE order_id = ? AND kind_code = 'RECORD'", id)[0].id);
      return w.call("POST", `/api/orders/${id}/coc/hoan-ngoai/${ghi}/xac-nhan`, { as: ADM, body: { dongY: true } });
    },
    mong: 201,
  },
  {
    ten: "khoản nộp của đại lý: Kế toán xác nhận",
    truoc: async (w) => { const k = await donCoKhoanNop(w); return { id: k.id, x: k }; },
    lam: (w, id, k) => w.call("POST", `/api/orders/${id}/khoan-nop/${k.nop}/xac-nhan`, { as: ACC, body: { maGiaoDich: "NOPXOA0001", soThucChuyen: k.soTien } }),
    mong: 200,
  },
  {
    ten: "khoản nộp của đại lý: Kế toán từ chối",
    truoc: async (w) => { const k = await donCoKhoanNop(w); return { id: k.id, x: k }; },
    lam: (w, id, k) => w.call("POST", `/api/orders/${id}/khoan-nop/${k.nop}/tu-choi`, { as: ACC, body: { lyDo: "Không thấy tiền về sao kê" } }),
    mong: 200,
  },
  {
    ten: "đánh dấu đã nhập phần mềm kế toán",
    truoc: async (w) => donXacNhan(w),
    lam: (w, id) => w.call("POST", `/api/orders/${id}/nhap-ke-toan`, { as: ACC, body: { daNhap: true, truocDo: null } }),
    mong: 200,
  },
  {
    ten: "sửa khoản thu đã ghi (thay lần thu)",
    truoc: async (w) => {
      const d = await donXacNhan(w);
      await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: 300_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } }), 201, "công ty thu");
      return { id: d.id, x: khoanThu(w, d.id) };
    },
    lam: (w, id, rc) => w.call("POST", "/api/ledger/receipt-replacements", { as: ACC, body: { orderId: id, cu: [rc], moi: [{ soTien: 250_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "khách đưa thiếu, sửa lại cho đúng" } }),
    mong: 201,
    ghiChu: "chủ C8-2 (1/12): «Thay lần thu» là sửa sổ (đảo + ghi lại), không phải khoản thu mới — trigger 0196 miễn theo hình lô",
    hieuUng: (w, id, rc) => thayDaGhi(w, id, rc, 250_000, "sửa khoản thu đã ghi"),
  },
];

for (const l of LENH_SO) {
  test(`tiêu chí 4 — lệnh sổ trên đơn đã xoá: ${l.ten} ⇒ ${l.mong}${l.ghiChu ? ` (${l.ghiChu})` : ""}`, async () => {
    const w = setup();
    const t = await l.truoc(w);
    await ok(xoa(w, t.id), 200, "Toàn quyền xoá đơn có tiền");
    const truoc = anhSo(w).dem;
    const nhatKy = () => Number(w.q("SELECT count(*) AS n FROM audit_log WHERE order_id = ?", t.id)[0].n);
    const nk0 = nhatKy();
    const r = await l.lam(w, t.id, t.x);
    assert.equal(r.status, l.mong, r.text);
    if (l.mong === 410) {
      assert.deepEqual(r.json, { error: { code: "da_xoa", message: CAU_DA_XOA } }, "410 câu đã chốt, không lỗi thô");
      assert.deepEqual(anhSo(w).dem, truoc, "bị chặn thì không ghi dòng nào");
    } else {
      // Chống bài rỗng: lệnh có ghi — thêm dòng ở một bảng bil_* (lệnh tiền) hoặc dòng nhật ký của đơn (lệnh chỉ đổi trạng thái, như từ chối khoản nộp).
      const sau = anhSo(w).dem;
      assert.ok(Object.keys(sau).some((k) => sau[k] !== truoc[k]) || nhatKy() > nk0, "lệnh sổ có ghi (chống bài rỗng)");
      l.hieuUng?.(w, t.id, t.x);
    }
    assert.equal(w.q("SELECT count(*) AS n FROM ord_order_trash WHERE order_id = ? AND restored_at IS NULL", t.id)[0].n, 1, "đơn vẫn ở Thùng rác");
  });
}

// Chủ C8-1 = (a), kéo theo C7(c) = (a) (2026-12-01, «theo khuyến nghị cả bốn»): ảnh chứng từ của đơn đã xoá chỉ Toàn quyền mở. Lệnh trên màn Sổ công nợ Kế toán vẫn làm
// được trên đơn đã xoá — đã ghim ở bảng LENH_SO phía trên (mọi lệnh do Kế toán gọi qua route của sổ), không lặp lại ở đây.
test("C8-1 = (a), C7(c) = (a): ảnh chứng từ của đơn đã xoá — Kế toán 410 «Dữ liệu này đã bị xoá» (ảnh khoản thu, ảnh khoản nộp), Toàn quyền 200 mở được ảnh; trước khi xoá Kế toán 200", async () => {
  const w = setup();
  const k = await donCoKhoanNop(w);
  const d = await donXacNhan(w);
  await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } }), 201, "công ty thu");
  const rc = khoanThu(w, d.id);
  // Ảnh chèn thẳng (người tải = người ghi khoản — trigger 0158; khuôn gieoAnhBienLai của bài quét): route tải chỉ nhận ảnh của khoản do tài khoản Đối tác ghi (ADR-0196 Đ1).
  const khoa = `bln/${"d".repeat(32)}`;
  const at = new Date().toISOString();
  w.sqlite.prepare(`INSERT INTO bil_receipt_proof (id, receipt_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, 'png', ?, ?, ?, ?, ?, ?, ?)`).run(crypto.randomUUID(), rc, khoa, PNG.length, "f".repeat(64), at, at, ACC, at, ACC);
  await w.env.BIEN_LAI.put(khoa, PNG, { httpMetadata: { contentType: "image/png" } });
  const anh = [
    { ten: "ảnh khoản thu", id: d.id, duong: `/api/orders/${d.id}/payments/${rc}/bien-lai` },
    { ten: "ảnh khoản nộp", id: k.id, duong: `/api/orders/${k.id}/khoan-nop/${k.nop}/bien-lai` },
  ];
  for (const a of anh) assert.equal((await w.call("GET", a.duong, { as: ACC })).status, 200, `${a.ten}: Kế toán mở được khi đơn còn sống (chống bài rỗng)`);
  for (const a of anh) await ok(xoa(w, a.id), 200, `xoá đơn có ${a.ten}`);
  for (const a of anh) {
    const kt = await w.call("GET", a.duong, { as: ACC });
    assert.deepEqual([kt.status, kt.json], [410, { error: { code: "da_xoa", message: CAU_DA_XOA } }], `${a.ten}: Kế toán — ${kt.text.slice(0, 200)}`);
    const tq = await w.call("GET", a.duong, { as: SUP });
    assert.equal(tq.status, 200, `${a.ten}: Toàn quyền mở được ảnh của đơn đã xoá — ${tq.text.slice(0, 200)}`);
    assert.match(tq.headers.get("content-type") ?? "", /^image\//, `${a.ten}: thân là ảnh`);
  }
});

// Chủ C8-2 (1/12) cho phép «Thay lần thu» vì đó là sửa sổ (đảo + ghi lại). Hai lệnh cùng dùng lô Thay nhưng KHÔNG đảo khoản thu nào (N = 0) thì ghi tiền MỚI của khách:
// «ghi bù» khoản thu của đơn Đã giao đang lệch, và «huỷ khoản phân định» khi đòi được khách — vẫn bị chặn trên đơn đã xoá (phiếu đánh dấu đòi dòng đảo cùng dấu — 0196).
test("C8-2: trên đơn đã xoá, lô Thay KHÔNG đảo khoản thu nào (N = 0) là tiền mới của khách — «ghi bù» khoản thu và «huỷ khoản phân định» (đòi được khách) ⇒ 410, không ghi gì; đơn còn sống ⇒ 201", async () => {
  const w = setup();
  /** Đơn Đã giao lệch từ trước: khoản thu bị đảo đơn lẻ (dữ liệu cũ trước 0083 — CHỈ CSDL thử: gỡ trigger, chèn dòng đảo, dựng lại đúng câu cũ). */
  const daGiaoLech = async () => {
    const d = await donDaGiao(w);
    const t = String(w.q("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'bil_receipt_after_delivered'")[0].sql);
    w.sqlite.exec("DROP TRIGGER bil_receipt_after_delivered");
    w.sqlite.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date,
      reverses_id, created_at, updated_at) SELECT ?, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date, id, ?, ?
      FROM bil_payment_receipt WHERE id = ?`).run(crypto.randomUUID(), new Date().toISOString(), new Date().toISOString(), khoanThu(w, d.id));
    w.sqlite.exec(t);
    return d;
  };
  const ghiBu = (d: { id: string; tong: number }) => w.call("POST", "/api/ledger/receipt-replacements", { as: ACC, body: { orderId: d.id, cu: [], moi: [{ soTien: d.tong, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "Ghi bù khoản thu bị đảo nhầm" } });
  /** Đơn Đã giao, phân định T4 «khách thật sự chưa trả» đã ghi sổ (lô Thay khi đơn còn sống) — trả mã dòng POSTED để huỷ khoản khi đòi được khách. */
  const daPhanDinhT4 = async () => {
    const k = await daGiaoVaQuyet(w, "T4");
    await ok(w.call("POST", `/api/ledger/phan-dinh/${k.ruling}/ghi`, { as: ACC, body: { thay: { cu: [khoanThu(w, k.d.id)], moi: [{ soTien: k.d.tong - 100_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "Khách thật sự chỉ trả ngần này" } } }), 201, "ghi sổ T4");
    return { id: k.d.id, goc: String(w.q("SELECT id FROM bil_attribution WHERE order_id = ? AND step_code = 'POSTED'", k.d.id)[0].id) };
  };
  const huyKhoan = (goc: string) => w.call("POST", `/api/ledger/phan-dinh/${goc}/huy`, { as: ACC, body: { soTien: 100_000, lyDo: "Khách đã trả lại tiền còn thiếu", moi: [{ soTien: 100_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }] } });
  // Sinh đôi trên đơn còn sống: hai lệnh qua (gieo đúng luật tiền, luật lô Thay).
  await ok(ghiBu(await daGiaoLech()), 201, "ghi bù trên đơn còn sống");
  await ok(huyKhoan((await daPhanDinhT4()).goc), 201, "huỷ khoản phân định trên đơn còn sống");
  const bu = await daGiaoLech();
  const pd = await daPhanDinhT4();
  for (const id of [bu.id, pd.id]) await ok(xoa(w, id), 200, "Toàn quyền xoá đơn có tiền");
  const truoc = anhSo(w).dem;
  for (const [viec, r] of [["ghi bù", await ghiBu(bu)], ["huỷ khoản phân định", await huyKhoan(pd.goc)]] as const) {
    assert.deepEqual([r.status, r.json], [410, { error: { code: "da_xoa", message: CAU_DA_XOA } }], `${viec}: ${r.text.slice(0, 200)}`);
  }
  assert.deepEqual(anhSo(w).dem, truoc, "bị chặn thì không ghi dòng nào (cả lô đổ, kể cả khoản thu mang dấu)");
});

// Vòng sửa 1 (người soát Task 5b, QUAN TRỌNG 1; phán quyết điều phối (a)): «Thay lần thu» làm TĂNG tiền thu (đảo 300.000, ghi 5.000.000) là khoản thu mới của khách — máy chủ
// không chặn (trước Đã giao không ràng số), CSDL chặn ở phiếu đánh dấu. Bằng / nhỏ hơn: bảng LENH_SO (300.000 → 250.000; T4).
test("C8-2 (vòng sửa 1): «Sửa khoản thu đã ghi» làm TĂNG tiền thu trên đơn đã xoá ⇒ 410 «Dữ liệu này đã bị xoá», không ghi gì; đơn còn sống ⇒ 201", async () => {
  const w = setup();
  const coTien = async () => {
    const d = await donXacNhan(w);
    await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: 300_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } }), 201, "công ty thu");
    return { id: d.id, rc: khoanThu(w, d.id) };
  };
  const tang = (x: { id: string; rc: string }) =>
    w.call("POST", "/api/ledger/receipt-replacements", { as: ACC, body: { orderId: x.id, cu: [x.rc], moi: [{ soTien: 5_000_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "khách đưa thêm, sửa lại cho đúng" } });
  await ok(tang(await coTien()), 201, "sinh đôi: đơn còn sống sửa tăng được");
  const x = await coTien();
  await ok(xoa(w, x.id), 200, "Toàn quyền xoá đơn có tiền");
  const truoc = anhSo(w).dem;
  const r = await tang(x);
  assert.deepEqual([r.status, r.json], [410, { error: { code: "da_xoa", message: CAU_DA_XOA } }], r.text.slice(0, 200));
  assert.deepEqual(anhSo(w).dem, truoc, "cả lô đổ — không dòng đảo, không khoản thu mang dấu, không phiếu");
});

test("tiêu chí 4: khoản thu MỚI của khách trên đơn đã xoá bị chặn ở CSDL (quan sát chặn thật) và route trả 410 «Dữ liệu này đã bị xoá»; chuyển cọc VÀO đơn đã xoá bị chặn", async () => {
  const w = setup();
  // Khoản thu mới của khách (đơn đã xác nhận, CHƯA giao — đơn đã giao thì máy chủ trả 409 «Đối tác đã trả đủ» trước): route trả 410 (máy chủ dịch lỗi CSDL) — không 500, không ghi gì.
  const c = await donXacNhan(w);
  await ok(xoa(w, c.id), 200, "xoá đơn chưa giao");
  const truoc = anhSo(w).dem;
  const thu = await w.call("POST", `/api/orders/${c.id}/payments`, { as: ACC, body: { soTien: 50_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
  assert.equal(thu.status, 410, thu.text);
  assert.deepEqual(thu.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  assert.deepEqual(anhSo(w).dem, truoc, "không dòng nào được ghi");
  // Lớp CSDL (không qua máy chủ): chèn thẳng một khoản thu của khách vào đơn đã xoá ⇒ trigger 0196 chặn.
  const at = new Date().toISOString();
  assert.throws(() => w.sqlite.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, method_code, collector_role_code, collector_party_id, stage_code, occurred_date, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'CUSTOMER_PAYMENT', 1000, 'CASH', 'COMPANY', (SELECT party_id FROM v_pty_owner_company), 'PREPAID', ?, ?, ?, ?, ?)`).run(crypto.randomUUID(), c.id, at.slice(0, 10), at, ACC, at, ACC), /da_xoa/);
  // Chuyển cọc VÀO đơn đã xoá (đơn nhận đã xoá): là khoản thu mới của khách ⇒ không duyệt / không ghi được.
  const cu = await donHuyGiuCoc(w);
  const dd = await w.call("POST", `/api/orders/${cu.id}/coc/duyet`, { as: ADM, body: { loai: "chuyen", soTien: 100_000, lyDo: "Lập lại đơn cho khách", donNhan: c.ma } });
  assert.deepEqual([dd.status, dd.json], [410, { error: { code: "da_xoa", message: CAU_DA_XOA } }], "duyệt chuyển vào đơn đã xoá: CSDL chặn (chiều đích target_order_id), 410 câu đã chốt");
  assert.equal(w.q("SELECT count(*) AS n FROM bil_deposit_approval WHERE target_order_id = ?", c.id)[0].n, 0, "không dòng duyệt chuyển nào trỏ đơn đã xoá");
});

test("tiêu chí 4 (khoản nộp của đại lý): «Đã chuyển tiền» kèm «Khách đã trả bạn X ₫» trên đơn đã xoá ⇒ 410 «Dữ liệu này đã bị xoá» (CSDL chặn khoản thu mới của khách trong cùng lô), không ghi gì", async () => {
  const w = setup();
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  await ok(w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
  await ok(w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 100_000, tuNgay: "2026-01-01" } }), 201, "mức hoa hồng");
  const r = await ok(w.call("POST", "/api/orders", { as: PARTNER, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], paymentTerm: "PREPAID" } }), 201, "đại lý lập đơn");
  const id = r.json.order.id as string;
  await ok(w.call("POST", `/api/orders/${id}/gui-don`, { as: PARTNER, body: {} }), 200, "gửi đơn");
  const phieu = (await ok(w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: PARTNER }), 200, "phiếu công nợ")).json.phieu;
  assert.ok(phieu.nop.khachDaTra > 0, "chống bài rỗng: phiếu mời khai «Khách đã trả bạn X»");
  await ok(xoa(w, id), 200, "xoá");
  const truoc = anhSo(w).dem;
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
  const n = await w.call("POST", `/api/orders/${id}/khoan-nop`, {
    as: PARTNER, body: { soTien: phieu.nop.tran, ngayChuyen: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), khachDaTra: phieu.nop.khachDaTra, bienLai: { noiDung: Buffer.from(PNG).toString("base64") } },
  });
  assert.equal(n.status, 410, n.text);
  assert.deepEqual(n.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  assert.deepEqual(anhSo(w).dem, truoc, "không khoản nộp, không khoản thu, không ảnh");
  assert.equal(w.r2BienLai.soLan.put, 0, "không đặt ảnh vào kho");
  // Phiếu công nợ của đơn đã xoá: 410 với chính đại lý (từng mở được), không tên khách.
  const p2 = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: PARTNER });
  assert.deepEqual([p2.status, p2.json], [410, { error: { code: "da_xoa", message: CAU_DA_XOA } }]);
});

test("tiêu chí 6: tài khoản giữ quyền Đối tác (kể cả tài khoản lai) thấy «Đơn đã xoá» ở «Sổ của tôi» và «Phân định của tôi» mà không nhận mã đơn lẫn id đơn; Đối tác không mở được đơn đã xoá", async () => {
  const w = setup();
  const d = await donXacNhan(w);
  // Kế toán ghi người thu là tài khoản lai Bán hàng + Đối tác ⇒ dòng giữ hộ trên hồ sơ của họ (ghế Đối tác thuần không có «Sổ của tôi» — ô ledger.view của Đối tác là none).
  await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: { partyId: `pty-${LAI}` } } }), 201, "thu hộ bởi tài khoản lai");
  // Vòng sửa 1 (người soát Task 5, Nghiêm trọng 1): đơn đã giao có phân định trách nhiệm mà bên chịu là tài khoản lai ⇒ khoản ở «Phân định của tôi» của họ.
  const g = await donDaGiao(w);
  const q = (await ok(w.call("POST", "/api/ledger/phan-dinh", { as: ACC, body: { orderId: g.id, soTien: 40_000, lyDo: "Khách phản ánh quên đón" } }), 201, "đề nghị phân định")).json.id;
  const pd = (await ok(w.call("POST", `/api/ledger/phan-dinh/${q}/quyet`, { as: ADM, body: { soTien: 40_000, truongHop: "T6", coTienRa: true, lyDo: "Đã nghe hai bên trình bày", benChiuPartyId: `pty-${LAI}` } }), 201, "phân định")).json.id;
  await ok(w.call("POST", `/api/ledger/phan-dinh/${pd}/ghi`, { as: ACC, body: { hinhThuc: "CASH" } }), 201, "ghi sổ phân định");
  const doc = async () => ({
    so: await ok(w.call("GET", "/api/ledger/mine", { as: LAI }), 200, "Sổ của tôi (lai)"),
    pd: await ok(w.call("GET", "/api/ledger/phan-dinh-cua-toi", { as: LAI }), 200, "Phân định của tôi (lai)"),
  });
  const truoc = await doc();
  assert.ok(truoc.so.text.includes(d.ma) && truoc.pd.text.includes(g.ma), "chống bài rỗng: trước khi xoá hai màn mang mã đơn");
  await ok(xoa(w, d.id), 200, "xoá");
  await ok(xoa(w, g.id), 200, "xoá đơn có phân định");
  const sau = await doc();
  for (const [ten, r] of [["Sổ của tôi", sau.so], ["Phân định của tôi", sau.pd]] as const) {
    assert.ok(r.text.includes(CHU_DON_DA_XOA), `${ten}: dòng ghi «Đơn đã xoá»`);
    for (const x of [d, g]) {
      assert.ok(!r.text.includes(x.ma) && !r.text.includes(x.ma.replaceAll("-", "")) && !r.text.toLowerCase().includes(x.id), `${ten}: không mã đơn, không id đơn — kể cả trong dữ liệu máy chủ trả về`);
    }
  }
  assert.equal(sau.so.json.dangGiu, truoc.so.json.dangGiu, "số đang giữ không đổi");
  assert.deepEqual(sau.pd.json.khoan.map((k: { soTien: number }) => k.soTien), truoc.pd.json.khoan.map((k: { soTien: number }) => k.soTien), "khoản phân định giữ nguyên");
  // Nhân viên nội bộ (không giữ quyền Đối tác) vẫn thấy mã đơn kèm nhãn ở «Phân định của tôi» — đối chứng: bỏ mã chỉ áp cho người giữ quyền Đối tác.
  assert.equal((await w.call("GET", "/api/ledger/mine", { as: PARTNER })).status, 403, "Đối tác thuần: không có «Sổ của tôi» (như trước)");
  assert.equal((await w.call("GET", "/api/ledger/phan-dinh-cua-toi", { as: PARTNER })).status, 403, "Đối tác thuần: không có «Phân định của tôi» (như trước)");
  for (const as of [PARTNER, LAI]) {
    const r = await w.call("GET", `/api/orders/${d.id}`, { as });
    assert.ok([403, 404, 410].includes(r.status), `${as}: không mở được đơn đã xoá (${r.status})`);
    assert.ok(!r.text.includes(d.ma) && !r.text.includes("Khách Sổ Tiền"), `${as}: không nội dung đơn`);
  }
});

test("tiêu chí 7: đơn huỷ còn giữ cọc, sau khi xoá vẫn ở Sổ cọc với số còn giữ và hạn hoàn tiền đúng, ghi «Đơn đã xoá»; ô đếm không đổi", async () => {
  const w = setup();
  const d = await donXacNhan(w);
  await ok(w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: 150_000, hinhThuc: "CASH", nguoiThu: "toi" } }), 201, "thu cọc");
  await ok(w.call("POST", `/api/orders/${d.id}/status`, { as: A, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }), 200, "huỷ");
  const doc = async () => (await ok(w.call("GET", "/api/ledger/coc", { as: ACC }), 200, "Sổ cọc")).json;
  const dem = async () => (await ok(w.call("GET", "/api/ledger/coc/dem", { as: ACC }), 200, "ô đếm")).json;
  const truoc = (await doc()).donHuyGiuCoc.find((x: { orderId: string }) => x.orderId === d.id);
  assert.ok(truoc && truoc.conGiu === 150_000 && truoc.han, "chống bài rỗng: đơn huỷ giữ cọc có trong Sổ cọc");
  const dem0 = await dem();
  await ok(xoa(w, d.id), 200, "xoá đơn huỷ còn giữ cọc");
  const sau = (await doc()).donHuyGiuCoc.find((x: { orderId: string }) => x.orderId === d.id);
  assert.deepEqual(sau, { ...truoc, nhanDon: CHU_DON_DA_XOA }, "dòng giữ nguyên (còn giữ, hạn hoàn), thêm nhãn «Đơn đã xoá»");
  assert.deepEqual(await dem(), dem0, "ô đếm của Sổ cọc không đổi");
});
