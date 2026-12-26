// Thẻ «Đối tác nợ» của màn Sổ công nợ — việc V2 của kế hoạch docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md: luật THUẦN gom từng đơn theo bên đặt.
// Mỗi bài mang đúng số của một ví dụ ở mục 3 của đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md (ví dụ 1, 3, 4, 5, 6, 7) — đúng từng đồng. Ba số của mỗi đơn
// là số ĐÃ TÍNH của Phiếu công nợ (hàm này không tính lại, chỉ cộng theo bên đặt). Tên đối tác là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gomDoiTacNo, ngayDiGanNhat, type DonDoiTacNo } from "./doi-tac-no-luat.ts";

const BAY_GIO = "2026-12-24T05:00:00.000Z";
const HOM_NAY = "2026-12-24"; // ngày Việt Nam của BAY_GIO
const HOM_QUA = "2026-12-23T05:00:00.000Z";
const TUAN_SAU = "2026-12-31T05:00:00.000Z";
let seq = 0;
/** Một đơn đã có Phiếu: mặc định Thanh toán ngay, đi 30/12, chưa trả gì. */
function don(partyId: string, tong: number, daThu = 0, them: Partial<DonDoiTacNo> = {}): DonDoiTacNo {
  const n = ++seq;
  return { orderId: `don-${n}`, maDon: `TD-${String(n).padStart(4, "0")}`, partyId, ngayDi: "2026-12-30", nguoiLapId: `nv-${n}`, chiKhachLe: false, traSau: false, hanTra: null, hetAnHan: null, phieu: { tong, daThu, daTraLai: 0, conLai: tong - daThu, thieuMuc: false }, choKeToan: 0, nguoiDoiTacGiu: 0, ...them };
}
const TEN: Record<string, string> = { A: "Đại lý A", B: "Đại lý B", X: "Đại lý X", Y: "Đại lý Y", Z: "Đại lý Z", L: "Khách Lẻ L" };
/** `khachLe`: các bên đặt chỉ mang loại «Khách lẻ» (cờ `chiKhachLe` của từng đơn — máy chủ đọc từ vai đang mở của bên đặt). */
const gom = (ds: DonDoiTacNo[], khachLe: string[] = []) => gomDoiTacNo({ don: ds.map((d) => ({ ...d, chiKhachLe: khachLe.includes(d.partyId) })), ten: (p) => TEN[p] ?? "—", bayGio: BAY_GIO });
const traSau = { traSau: true, hanTra: TUAN_SAU, hetAnHan: TUAN_SAU };
const quaHan = { traSau: true, hanTra: HOM_QUA, hetAnHan: HOM_QUA };

/** Dữ liệu của ví dụ 1: A có đơn 1 thanh toán ngay 997.500 chưa trả; đơn 2 trả sau trong hạn 950.000 đã thu 500.000. */
const viDu1 = () => [don("A", 997_500), don("A", 950_000, 500_000, traSau)];
/** Ví dụ 3 + 4: B có đơn phải trả 950.000 mà đã thu 1.000.000 (Tour Đảo cần trả lại 50.000) và một đơn khác đang nợ 300.000 (thanh toán ngay). */
const viDu34 = () => [don("B", 950_000, 1_000_000), don("B", 300_000)];

test("Ví dụ 1 — cộng theo đối tác: «2 đơn · 1.447.500 ₫ · trong đó trả sau 450.000 ₫»; từng đơn đúng ba số của Phiếu", () => {
  const r = gom(viDu1());
  assert.equal(r.doiTac.length, 1);
  const a = r.doiTac[0]!;
  assert.deepEqual([a.partyId, a.ten, a.soDon, a.no, a.traSau, a.thanhToanNgay, a.canTraLai, a.quaHan, a.choXacNhan], ["A", "Đại lý A", 2, 1_447_500, 450_000, 997_500, 0, 0, 0]);
  assert.deepEqual(a.don.map((d) => [d.tong, d.daThu, d.conLai]).sort((x, y) => y[2]! - x[2]!), [[997_500, 0, 997_500], [950_000, 500_000, 450_000]]);
  const don2 = a.don.find((d) => d.traSau)!;
  assert.deepEqual([don2.hanTra, don2.quaHan], [TUAN_SAU, false], "đơn trả sau trong hạn: có hạn trả, không gắn dấu quá hạn");
});

test("Ví dụ 3 — chiều ngược: đơn đã thu vượt số phải trả ⇒ «Tour Đảo cần trả lại đối tác 50.000 ₫» (dùng số còn lại GIỮ DẤU của Phiếu)", () => {
  const r = gom([don("B", 950_000, 1_000_000)]);
  const b = r.doiTac[0]!;
  assert.deepEqual([b.no, b.canTraLai, b.soDon], [0, 50_000, 1]);
  assert.equal(b.don[0]!.conLai, -50_000);
  assert.deepEqual(r.tong, { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0, canTraLai: 50_000, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } });
});

test("Ví dụ 4 — không tự trừ giữa các đơn: hàng của B ghi cả hai «Đối tác nợ Tour Đảo 300.000 ₫ · Tour Đảo cần trả lại đối tác 50.000 ₫»", () => {
  const b = gom(viDu34()).doiTac[0]!;
  assert.deepEqual([b.no, b.canTraLai, b.soDon], [300_000, 50_000, 2], "300.000 không bị trừ 50.000");
});

test("Ví dụ 5 — bốn ô tổng của A và B: quá hạn 0 · trả sau trong hạn 450.000 · thanh toán ngay chưa trả 1.297.500 · cần trả lại 50.000", () => {
  assert.deepEqual(gom([...viDu1(), ...viDu34()]).tong, { quaHan: 0, traSauTrongHan: 450_000, thanhToanNgay: 1_297_500, canTraLai: 50_000, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } });
});

test("Ví dụ 6 — khoản chờ: đơn vẫn ghi còn 997.500, kèm «trong đó 997.500 ₫ chờ Kế toán xác nhận»; hàng mang cùng số để lọc «Có khoản chờ»", () => {
  const [d1, d2] = viDu1();
  const a = gom([{ ...d1!, choKeToan: 997_500 }, d2!]).doiTac[0]!;
  assert.equal(a.choXacNhan, 997_500);
  const don1 = a.don.find((d) => !d.traSau)!;
  assert.deepEqual([don1.conLai, don1.choXacNhan], [997_500, 997_500], "khoản chờ không trừ vào số còn lại");
  assert.equal(a.no, 1_447_500, "tổng nợ không đổi vì khoản chờ");
});

test("Ví dụ 7 — thứ tự mặc định: X (có đơn quá hạn) → Y (đi ngày mai) → Z (đi tuần sau), dù Z nợ lớn nhất", () => {
  const r = gom([
    don("Z", 5_000_000, 0, { ...traSau, ngayDi: "2026-12-31" }),
    don("Y", 997_500, 0, { ngayDi: "2026-12-25" }),
    don("X", 300_000, 0, { ...quaHan, ngayDi: "2027-01-15" }),
  ]);
  assert.deepEqual(r.doiTac.map((h) => h.partyId), ["X", "Y", "Z"]);
  assert.deepEqual(r.tong, { quaHan: 300_000, traSauTrongHan: 5_000_000, thanhToanNgay: 997_500, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } });
  assert.deepEqual([r.doiTac[0]!.quaHan, r.doiTac[0]!.don[0]!.quaHan], [300_000, true]);
});

test("Thứ tự mặc định — cùng ngày đi thì số nợ lớn trước; bên không có ngày đi đứng sau; cùng hết thì theo tên", () => {
  const r = gom([
    don("A", 100_000, 0, { ngayDi: "2026-12-26" }), don("B", 900_000, 0, { ngayDi: "2026-12-26" }),
    don("Z", 5_000_000, 0, { ngayDi: null }), don("Y", 5_000_000, 0, { ngayDi: null }),
  ]);
  assert.deepEqual(r.doiTac.map((h) => h.partyId), ["B", "A", "Y", "Z"]);
  assert.equal(r.doiTac[2]!.ngayDiGanNhat, null);
});

// Sửa sau lượt kiểm kế hoạch (điểm 1): «ngày đi gần nhất» của một đối tác = ngày đi SỚM NHẤT trong các đơn CÒN NỢ CHƯA ĐI; mọi đơn còn nợ đều đã đi thì lấy ngày đi MUỘN NHẤT.
test("Ngày đi gần nhất của hàng = ngày đi sớm nhất trong các đơn còn nợ chưa đi (hôm nay tính là chưa đi); đơn không có ngày đi bị bỏ qua", () => {
  const a = gom([don("A", 100_000, 0, { ngayDi: "2027-01-10" }), don("A", 100_000, 0, { ngayDi: "2026-12-27" }), don("A", 100_000, 0, { ngayDi: null })]).doiTac[0]!;
  assert.equal(a.ngayDiGanNhat, "2026-12-27");
  const b = gom([don("B", 100_000, 0, { ngayDi: "2026-12-20" }), don("B", 100_000, 0, { ngayDi: "2026-12-27" }), don("B", 100_000, 0, { ngayDi: "2027-01-10" })]).doiTac[0]!;
  assert.equal(b.ngayDiGanNhat, "2026-12-27", "đơn đã đi (20/12) không kéo ngày về quá khứ khi còn đơn chưa đi");
  assert.equal(gom([don("X", 100_000, 0, { ngayDi: HOM_NAY }), don("X", 100_000, 0, { ngayDi: "2026-12-30" })]).doiTac[0]!.ngayDiGanNhat, HOM_NAY, "đi hôm nay vẫn là chưa đi");
});

test("Ngày đi gần nhất — mọi đơn còn nợ đều đã đi thì lấy ngày đi MUỘN NHẤT; đơn mà Tour Đảo cần trả lại không được tính; bên chỉ có phần cần trả lại thì không có ngày", () => {
  assert.equal(gom([don("A", 100_000, 0, { ngayDi: "2026-12-10" }), don("A", 100_000, 0, { ngayDi: "2026-12-20" })]).doiTac[0]!.ngayDiGanNhat, "2026-12-20");
  // Đơn cần trả lại đi ngày mai KHÔNG làm bên này «gấp»: ngày lấy theo đơn còn nợ (đi tuần sau).
  assert.equal(gom([don("B", 950_000, 1_000_000, { ngayDi: "2026-12-25" }), don("B", 300_000, 0, { ngayDi: "2026-12-31" })]).doiTac[0]!.ngayDiGanNhat, "2026-12-31");
  assert.equal(gom([don("Z", 950_000, 1_000_000, { ngayDi: "2026-12-25" })]).doiTac[0]!.ngayDiGanNhat, null);
  assert.equal(ngayDiGanNhat([], HOM_NAY), null);
});

test("«Hôm nay» là ngày VIỆT NAM của mốc giờ, không phải ngày UTC: 00:30 sáng 25/12 giờ Việt Nam (17:30 ngày 24/12 UTC) thì đơn đi 24/12 đã là hôm qua", () => {
  const dons = [don("A", 100_000, 0, { ngayDi: "2026-12-24" }), don("A", 100_000, 0, { ngayDi: "2026-12-27" })];
  const luc = (bayGio: string) => gomDoiTacNo({ don: dons, ten: () => "Đại lý A", bayGio }).doiTac[0]!.ngayDiGanNhat;
  assert.equal(luc("2026-12-24T16:59:00.000Z"), "2026-12-24", "23:59 ngày 24/12 giờ Việt Nam: đơn đi 24/12 còn là hôm nay");
  assert.equal(luc("2026-12-24T17:30:00.000Z"), "2026-12-27", "00:30 ngày 25/12 giờ Việt Nam: đơn đi 24/12 đã đi, lấy đơn chưa đi");
});

test("Thứ tự mặc định — bên chỉ có phần cần trả lại (không có ngày) đứng sau bên đang nợ; bên có mọi đơn còn nợ đã đi đứng trước bên sắp đi", () => {
  const r = gom([
    don("Z", 950_000, 1_000_000, { ngayDi: "2026-12-25" }), // chỉ cần trả lại
    don("Y", 100_000, 0, { ngayDi: "2026-12-26" }), // còn nợ, sắp đi
    don("A", 100_000, 0, { ngayDi: "2026-12-01" }), // còn nợ, đã đi
  ]);
  assert.deepEqual(r.doiTac.map((h) => [h.partyId, h.ngayDiGanNhat]), [["A", "2026-12-01"], ["Y", "2026-12-26"], ["Z", null]]);
});

test("Đầu ra cho màn KHÔNG mang mã người lập (chỉ là dữ liệu nội bộ của từng đơn) và không mang cờ nội bộ «chỉ Khách lẻ»", () => {
  const r = gom([...viDu1(), don("L", 600_000)], ["L"]);
  const khoa = new Set<string>();
  JSON.stringify(r, (k, v) => (khoa.add(k), v));
  assert.ok(khoa.has("orderId") && khoa.has("conLai"), "chống bài rỗng");
  assert.ok(!khoa.has("nguoiLapId") && !khoa.has("chiKhachLe") && !JSON.stringify(r).includes("nv-"), [...khoa].join(","));
});

test("Khách lẻ tách riêng: không vào bốn ô tổng của đối tác, không vào danh sách đối tác; có tổng riêng", () => {
  const r = gom([...viDu1(), don("L", 600_000), don("L", 200_000, 250_000)], ["L"]);
  assert.deepEqual(r.doiTac.map((h) => h.partyId), ["A"]);
  assert.deepEqual(r.tong, { quaHan: 0, traSauTrongHan: 450_000, thanhToanNgay: 997_500, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } }, "bốn ô tổng chỉ của đối tác");
  assert.deepEqual([r.khachLe.tong.thanhToanNgay, r.khachLe.tong.canTraLai, r.khachLe.hang.map((h) => [h.partyId, h.no, h.canTraLai, h.soDon])], [600_000, 50_000, [["L", 600_000, 50_000, 2]]]);
});

test("Đơn không có Phiếu bị bỏ (không đoán số); đơn có Công nợ còn lại bằng 0 không hiện; bên không còn đơn nào thì không có hàng", () => {
  const r = gom([{ ...don("A", 500_000), phieu: null }, don("A", 400_000, 400_000), don("B", 700_000, 700_000), don("B", 200_000)]);
  assert.deepEqual(r.doiTac.map((h) => [h.partyId, h.soDon, h.no]), [["B", 1, 200_000]]);
});

test("Quá hạn theo ĐÚNG hàm của màn Hạn mức trả sau: đã qua hạn trả nhưng còn ân hạn thì CHƯA là quá hạn; đơn trả sau chưa có hạn cũng không; đơn thanh toán ngay không bao giờ", () => {
  const r = gom([
    don("A", 100_000, 0, { traSau: true, hanTra: HOM_QUA, hetAnHan: TUAN_SAU }), // đang ân hạn
    don("A", 200_000, 0, { traSau: true, hanTra: null, hetAnHan: null }), // hạn trả tính khi đủ vé
    don("A", 400_000, 0, { ngayDi: "2026-01-01" }), // thanh toán ngay, ngày đi đã qua lâu
    don("A", 800_000, 0, quaHan),
  ]);
  assert.deepEqual(r.tong, { quaHan: 800_000, traSauTrongHan: 300_000, thanhToanNgay: 400_000, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } });
  assert.deepEqual(r.doiTac[0]!.don.filter((d) => d.quaHan).map((d) => d.conLai), [800_000]);
});

test("Đơn mà Tour Đảo cần trả lại không bao giờ là «quá hạn», dù là đơn trả sau đã hết ân hạn", () => {
  const r = gom([don("A", 950_000, 1_000_000, quaHan)]);
  assert.deepEqual(r.tong, { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0, canTraLai: 50_000, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } });
  assert.equal(r.doiTac[0]!.don[0]!.quaHan, false);
});

test("Đơn thiếu mức hoa hồng mang cờ (ghi chú «chưa có mức hoa hồng, tính theo giá bán lẻ»); đơn đủ mức thì không", () => {
  const a = gom([don("A", 300_000), { ...don("A", 200_000), phieu: { tong: 200_000, daThu: 0, daTraLai: 0, conLai: 200_000, thieuMuc: true } }]).doiTac[0]!;
  assert.equal(a.no, 500_000);
  assert.deepEqual(a.don.map((d) => [d.conLai, d.thieuMuc]).sort((x, y) => Number(y[0]) - Number(x[0])), [[300_000, false], [200_000, true]]);
});

test("Khoản chờ không vượt «Công nợ còn lại» của đơn; đơn mà Tour Đảo cần trả lại không mang khoản chờ", () => {
  const a = gom([don("A", 500_000, 0, { choKeToan: 700_000 }), don("A", 950_000, 1_000_000, { choKeToan: 100_000 })]).doiTac[0]!;
  assert.deepEqual(a.don.map((d) => [d.conLai, d.choXacNhan]).sort((x, y) => y[0]! - x[0]!), [[500_000, 500_000], [-50_000, 0]]);
  assert.equal(a.choXacNhan, 500_000);
});

test("Trong một hàng: đơn quá hạn trước, rồi ngày đi sớm trước, rồi số còn lại lớn trước", () => {
  const a = gom([
    don("A", 100_000, 0, { ngayDi: "2026-12-28" }), don("A", 900_000, 0, { ngayDi: "2026-12-28" }),
    don("A", 50_000, 0, { ngayDi: "2026-12-26" }), don("A", 10_000, 0, { ...quaHan, ngayDi: "2027-02-01" }),
  ]).doiTac[0]!;
  assert.deepEqual(a.don.map((d) => d.conLai), [10_000, 50_000, 900_000, 100_000]);
});

test("Không đơn nào ⇒ danh sách rỗng, bốn ô tổng bằng 0", () => {
  assert.deepEqual(gom([]), { tong: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } }, doiTac: [], khachLe: { no: 0, tong: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } }, hang: [] } });
});

test("đơn theo cách ghi sổ mới sau bước chốt: «đã trả lại» đi theo đơn khi khác 0, đơn khác thì không có khoá đó", () => {
  const a = gom([{ ...don("A", 950_000), phieu: { tong: 950_000, daThu: 1_000_000, daTraLai: 20_000, conLai: -30_000, thieuMuc: false } }, don("A", 300_000)]).doiTac[0]!;
  assert.deepEqual([a.no, a.canTraLai], [300_000, 30_000]);
  assert.deepEqual(a.don.map((d) => [d.conLai, d.daTraLai, "daTraLai" in d]).sort(), [[-30_000, 20_000, true], [300_000, undefined, false]].sort());
});

test("phần chờ Kế toán nằm TRONG từng ô nợ, chia theo loại đơn; khách lẻ có bốn ô riêng", () => {
  const r = gom([don("A", 300_000, 0, { choKeToan: 100_000 }), don("A", 500_000, 0, { ...traSau, choKeToan: 900_000 }), don("X", 200_000, 0, { ...quaHan, choKeToan: 50_000 }), don("L", 80_000, 0, { choKeToan: 80_000 })], ["L"]);
  assert.deepEqual(r.tong, { quaHan: 200_000, traSauTrongHan: 500_000, thanhToanNgay: 300_000, canTraLai: 0, cho: { quaHan: 50_000, traSauTrongHan: 500_000, thanhToanNgay: 100_000 } });
  assert.deepEqual(r.khachLe.tong, { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 80_000, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 80_000 } });
});
