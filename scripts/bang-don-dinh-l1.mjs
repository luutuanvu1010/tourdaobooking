// LỆNH CHỈ ĐỌC cho chủ dự án — bản vá L1 (24/12/2026): TRƯỚC khi phát hành bản vá, xem trên bản chạy thật các đơn ĐANG CÓ khoản khách trả mang vai nhân viên
// («Tôi thu») mà người cầm tiền là NGƯỜI PHÍA ĐỐI TÁC — người lập đơn thay mặt tổ chức, hoặc người của tổ chức đứng tên đơn. Trước bản vá, máy coi tiền đó đã về Công ty
// (tổ chức hết nợ dù chưa nộp đồng nào); sau bản vá, tiền đó chỉ trừ nợ khi người cầm đã nộp về Công ty. Bảng in: mã đơn, tên tổ chức, số tiền người phía đối tác cầm,
// số tổ chức còn nợ TRƯỚC và SAU bản vá. Liệt kê CẢ đơn không có Phiếu công nợ (đơn không phải đơn đại lý — nợ tính theo phải thu bán lẻ): nhánh đó của `congNoNhieuDon` cũng nhận
// vị từ «phía đối tác» nên số cũng đổi. Cửa mở vé của đơn do tài khoản Đối tác lập dùng cùng vị từ: đơn nào có tên trong bảng thì số tiền ở cột thứ ba cũng thôi được tính là đã về khi mở vé.
// Chủ tự chạy; AI KHÔNG chạy lệnh nào trên bản chạy thật (CLAUDE.md §8). Đứng ở thư mục gốc kho tourdao-sales (nhánh có bản vá L1), gõ:
//   node scripts/bang-don-dinh-l1.mjs --db remote
// Lệnh CHỈ phát câu SELECT / WITH qua `wrangler d1 execute … --command` (bộ nối `dbChiDoc` của scripts/bang-don-doi-so-adr-0280.mjs từ chối mọi câu khác, từ chối `batch`);
// không ghi gì lên cơ sở dữ liệu, không gọi máy chủ booking. Kết quả chỉ gồm mã đơn, tên TỔ CHỨC đối tác và số tiền — không tên người, không số điện thoại, không email.
// Số được tính bằng CHÍNH hàm «Công nợ đại lý» của máy chủ (`congNoNhieuDon`, đóng gói bằng esbuild như khung thử) — số «trước» là cùng lượt tính với tập người phía đối tác
// rỗng, không viết công thức thứ hai. Bài kiểm: src/cong-no-to-chuc-toi-thu.test.ts (chạy `tinhBang` trên cơ sở dữ liệu thử; bộ nối chỉ đọc).
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chayWrangler, dbChiDoc, dienThamSo, laCauDoc, napCongNo } from "./bang-don-doi-so-adr-0280.mjs";

export { dbChiDoc, dienThamSo, laCauDoc, napCongNo };

/**
 * Đơn đã xác nhận, chưa «Hoàn thành» (gồm đơn chưa qua và đã qua bước chốt thứ nhất), có bên đặt. Chỉ mã và cờ — không dữ liệu khách. Tên chỉ lấy khi bên đặt là hồ sơ TỔ CHỨC
 * (tên một doanh nghiệp đối tác, không phải tên người); bên đặt cá nhân ra NULL.
 */
export const CAU_DON_DANG_MO = `SELECT o.id, o.order_code AS ma, o.booker_party_id AS ben, (o.delivered_at IS NOT NULL) AS da_buoc,
  (SELECT p.display_name FROM pty_party p WHERE p.id = o.booker_party_id AND p.party_kind = 'ORGANIZATION') AS to_chuc
  FROM orders o WHERE o.status = 'confirmed' AND o.completed_at IS NULL AND o.booker_party_id IS NOT NULL ORDER BY o.order_code`;

const LO = 100;
/**
 * Tính bảng trên một cơ sở dữ liệu kiểu D1 (thật qua `dbChiDoc`, hoặc cơ sở dữ liệu thử). `congNoNhieuDon` = hàm của máy chủ (`napCongNo`).
 * `dinh`: đơn có ít nhất một khoản khách trả còn hiệu lực vai nhân viên do người phía đối tác cầm (`tien` > 0). `noTruoc` / `noSau`: số nợ trước và sau bản vá —
 * `coPhieu` true: Công nợ còn lại của Phiếu công nợ, theo giá đại lý (âm = Tour Đảo nợ lại đối tác); `coPhieu` false: đơn không phải đơn đại lý, không có Phiếu,
 * số nợ theo phải thu bán lẻ (không âm). Không bỏ qua đơn không có Phiếu: bản vá đổi cả nhánh đó (bài «điểm 3» ở src/cong-no-to-chuc-toi-thu.test.ts).
 */
export async function tinhBang(db, congNoNhieuDon) {
  const don = (await db.prepare(CAU_DON_DANG_MO).all()).results;
  const dinh = [];
  for (let i = 0; i < don.length; i += LO) { // từng lô nhỏ: mỗi câu đọc đi qua một dòng lệnh, không để danh sách mã đơn quá dài
    const lo = don.slice(i, i + LO);
    const kq = await congNoNhieuDon(db, lo.map((d) => ({ id: d.id, booker_party_id: d.ben ?? null, status: "confirmed" })), { kemPhiaDoiTac: true });
    for (const d of lo) {
      const x = kq.get(d.id);
      if (!x || !x.phiaDoiTac || x.phiaDoiTac.tien <= 0) continue;
      dinh.push({ ma: d.ma, toChuc: d.to_chuc ?? null, tien: x.phiaDoiTac.tien, noTruoc: x.phiaDoiTac.conLaiTruoc, noSau: x.phieu ? x.phieu.conLai : x.no, coPhieu: x.phieu !== null });
    }
  }
  return { dangMo: don.length, dinh, doiSo: dinh.filter((d) => d.noTruoc !== d.noSau) };
}

const dong = (n) => `${n < 0 ? "−" : ""}${String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;

/** Bảng lời thường để chủ đọc (và dán lại cho phiên thi công). */
export function inBang(b) {
  const out = [];
  out.push(`ĐƠN ĐANG MỞ CÓ BÊN ĐẶT (đã xác nhận, chưa Hoàn thành): ${b.dangMo} đơn`);
  out.push(`ĐƠN CÓ KHOẢN «TÔI THU» DO NGƯỜI PHÍA ĐỐI TÁC CẦM: ${b.dinh.length} đơn — trong đó ${b.doiSo.length} đơn đổi số nợ khi phát hành bản vá`);
  if (b.dinh.length > 0) out.push("  mã đơn | tổ chức | tiền người phía đối tác đang ghi là đã thu | số nợ trước bản vá | số nợ sau bản vá | số nợ lấy từ đâu");
  for (const d of b.dinh) out.push(`  ${d.ma} | ${d.toChuc ?? "(bên đặt không phải tổ chức)"} | ${dong(d.tien)} | ${dong(d.noTruoc)} | ${dong(d.noSau)} | ${d.coPhieu ? "Phiếu công nợ (giá đại lý)" : "không có Phiếu (đơn không phải đơn đại lý, số theo giá bán lẻ)"}`);
  out.push("");
  out.push("Số âm = Tour Đảo nợ lại đối tác. Số nợ sau bản vá giảm dần khi người cầm tiền nộp về Công ty.");
  out.push("Cửa mở vé của các đơn trên (đơn do tài khoản Đối tác lập) cũng thôi tính số tiền ở cột thứ ba là đã về Công ty. Lệnh này chỉ đọc, không ghi gì.");
  return out.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf("--db");
  const noi = i > 0 ? process.argv[i + 1] : "";
  if (!["local", "remote"].includes(noi)) {
    console.error("Dùng: node scripts/bang-don-dinh-l1.mjs --db remote   (chỉ đọc; chủ dự án tự chạy)");
    process.exit(1);
  }
  try {
    const { congNoNhieuDon } = await napCongNo();
    console.log(inBang(await tinhBang(dbChiDoc(chayWrangler(noi)), congNoNhieuDon)));
  } catch (e) {
    console.error(`Không chạy được (không phải «không có đơn nào»): ${e instanceof Error ? e.message.slice(0, 600) : e}`);
    process.exit(2);
  }
}
