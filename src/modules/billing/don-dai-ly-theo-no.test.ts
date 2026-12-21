// ADR-0279 Đ1 (chủ duyệt 21/12/2026), luật thuần: đơn ĐẠI LÝ qua bước «Khách đã trả đủ» theo Công nợ còn lại của đại lý với Tour Đảo, không theo giá bán lẻ.
// `lyDoChuaGiaoDuoc` nhận thêm `congNoDaiLy` (số của hàm «Công nợ đại lý», nơi gọi đọc). Có số: > 0 thì chặn bằng câu nói số công nợ; ≤ 0 thì không chặn vì tiền.
// Vắng / null (đơn thường, đơn không có bên đặt được hưởng, lệnh kèm khoản thu của người bấm): luật cũ, từng chữ. Mọi lý do khác giữ đúng thứ tự cũ (Đ1 mục 3).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAU_COC_CHUA_NOP, conLai, lyDoChuaGiaoDuoc } from "./rules.ts";
import { cauDoiTacConNo } from "../../shared/cong-no-dai-ly.ts";

const DAI_LY = "pty-dai-ly";
const DU = { trangThai: "DU", nguoiHuongPartyId: DAI_LY } as const;
const base = { status: "confirmed" as const, deliveredAt: null, homNay: "2026-10-10", ngayDi: ["2026-10-09", "2026-10-10"], dichVuThieuNgay: [], thuongMai: DU, soKhoanDoiChieu: 0, anGiaVon: false };
const so = (daThu: number, phaiThu: number, chuaRo = 0) => ({ ...conLai([], phaiThu, "confirmed"), daThu, conLai: Math.max(0, phaiThu - daThu), du: Math.max(0, daThu - phaiThu), chuaRo });

test("tiêu chí 1: đơn 2.000.000 ₫, hoa hồng 300.000 ₫, đại lý đã trả đủ 1.700.000 ₫ (Công nợ còn lại 0) ⇒ không còn lý do chặn, dù bán lẻ còn thiếu 300.000 ₫", () => {
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), congNoDaiLy: 0 }), null);
  // Cả đơn Trả sau (chủ chọn 1a): 8 trong 9 đơn kẹt ngày 21/12 là đơn trả sau.
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), congNoDaiLy: 0, traSau: true, cocConGiu: 0 }), null);
});

test("tiêu chí 2: đại lý mới trả 1.000.000 ₫ (Công nợ còn lại 700.000 ₫) ⇒ chặn, câu nói số công nợ, không nói số bán lẻ; Trả trước lẫn Trả sau cùng một câu", () => {
  for (const traSau of [false, true]) {
    const ly = lyDoChuaGiaoDuoc({ ...base, so: so(1_000_000, 2_000_000), congNoDaiLy: 700_000, traSau })!;
    assert.deepEqual([ly.ma, ly.aiXuLy], ["underpaid", "Kế toán"]);
    assert.equal(ly.cau, "Đối tác còn nợ Tour Đảo 700.000 ₫ — chờ đối tác thanh toán.");
    assert.equal(ly.cau, cauDoiTacConNo("700.000 ₫"));
    assert.doesNotMatch(ly.cau, /1\.000\.000/, "không nói số bán lẻ còn thiếu");
  }
});

test("Đ1 mục 2: điều kiện tiền của đơn đại lý là Công nợ còn lại — bán lẻ đã đủ mà đại lý còn nợ thì vẫn chặn", () => {
  const ly = lyDoChuaGiaoDuoc({ ...base, so: so(2_000_000, 2_000_000), congNoDaiLy: 1_700_000 })!;
  assert.equal(ly.ma, "underpaid");
  assert.equal(ly.cau, cauDoiTacConNo("1.700.000 ₫"));
});

test("tiêu chí 4: Công nợ còn lại âm (Tour Đảo nợ lại đại lý 10.000 ₫) ⇒ không chặn (chủ chọn 2a)", () => {
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_710_000, 2_000_000), congNoDaiLy: -10_000 }), null);
});

test("tiêu chí 5: đơn không phải đơn đại lý (congNoDaiLy vắng hoặc null) ⇒ câu cũ từng chữ, người xử lý cũ", () => {
  for (const them of [{}, { congNoDaiLy: null }]) {
    const tt = lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), ...them })!;
    assert.deepEqual([tt.ma, tt.aiXuLy, tt.cau], ["underpaid", "Hướng dẫn viên", "Còn thiếu 300.000 ₫ — ghi thêm khoản thu hoặc sửa đơn trước."]);
    const ts = lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), traSau: true, ...them })!;
    assert.deepEqual([ts.ma, ts.aiXuLy, ts.cau], ["underpaid", "Kế toán", "Đơn trả sau còn nợ 300.000 ₫ — chờ đối tác thanh toán."]);
  }
});

test("Đ1 mục 3: mọi lý do khác giữ đúng thứ tự cũ — đứng TRƯỚC điều kiện tiền: chưa tới ngày đi, thiếu mức, đang đối chiếu, chưa rõ người thu", () => {
  const daTra = { so: so(1_700_000, 2_000_000), congNoDaiLy: 0 };
  assert.equal(lyDoChuaGiaoDuoc({ ...base, ...daTra, homNay: "2026-10-08" })!.ma, "before_departure");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, ...daTra, thuongMai: { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Tour đảo"], canChupBu: true } })!.ma, "terms_missing");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, ...daTra, soKhoanDoiChieu: 1 })!.ma, "reconciling");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000, 500_000), congNoDaiLy: 0 })!.ma, "unknown_collector");
  // Đại lý còn nợ nhưng còn lý do đứng trước ⇒ lý do đứng trước thắng (như luật cũ với «còn thiếu»).
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_000_000, 2_000_000), congNoDaiLy: 700_000, soKhoanDoiChieu: 1 })!.ma, "reconciling");
});

test("Đ1 mục 3: đứng SAU điều kiện tiền vẫn như cũ — cọc trả sau còn ở tay đại lý, khách trả dư", () => {
  const coc = lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), congNoDaiLy: 0, traSau: true, cocConGiu: 200_000 })!;
  assert.deepEqual([coc.ma, coc.cau], ["deposit_held", CAU_COC_CHUA_NOP(200_000)]);
  // Còn nợ lẫn còn cọc ⇒ câu công nợ trước câu cọc (thứ tự cũ: «còn nợ» trước «cọc»).
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_000_000, 2_000_000), congNoDaiLy: 700_000, traSau: true, cocConGiu: 200_000 })!.ma, "underpaid");
  const du = lyDoChuaGiaoDuoc({ ...base, so: so(2_050_000, 2_000_000), congNoDaiLy: -350_000 })!;
  assert.deepEqual([du.ma, du.cau], ["overpaid", "Khách đã trả dư 50.000 ₫ — chờ Kế toán hoàn."]);
});
