// ADR-0283 Đ1: đơn theo luật sổ nào — hàm thuần `theoLuatSoMoi` là nơi DUY NHẤT trả lời. Đơn đã rời nháp đọc dấu; nháp là luật mới ⟺ bên đặt là «đối tác trả phí» VÀ có mốc VÀ hôm nay từ mốc trở đi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dauSoLucXacNhan, theoLuatSoMoi, tinhNhapTheoMoc, datMocXaHon } from "./so-luong-a.ts";

const nhap = (benDatTraPhi: boolean, moc: string | null, homNay: string) => ({ status: "draft", dau: null, benDatTraPhi, moc, homNay });

test("nháp: đủ cả ba điều kiện mới là luật mới; đúng ngày mốc là đã áp, trước một ngày thì chưa", () => {
  assert.equal(theoLuatSoMoi(nhap(true, "2027-01-01", "2027-01-01")), true);
  assert.equal(theoLuatSoMoi(nhap(true, "2027-01-01", "2027-06-30")), true);
  assert.equal(theoLuatSoMoi(nhap(true, "2027-01-01", "2026-12-31")), false);
  assert.equal(theoLuatSoMoi(nhap(true, null, "2027-06-30")), false, "chưa có mốc, hoặc mốc đã dừng");
  assert.equal(theoLuatSoMoi(nhap(false, "2027-01-01", "2027-06-30")), false, "bên đặt chỉ mang «Khách lẻ»");
});

test("đơn đã rời nháp chỉ đọc dấu: dấu 1 giữ luật mới dù mốc đã dừng hay bên đặt đổi loại; dấu 0 hoặc trống là luật cũ dù mốc đang chạy", () => {
  for (const status of ["confirmed", "cancelled"]) {
    assert.equal(theoLuatSoMoi({ status, dau: 1, benDatTraPhi: false, moc: null, homNay: "2027-06-30" }), true);
    for (const dau of [0, null, undefined]) assert.equal(theoLuatSoMoi({ status, dau, benDatTraPhi: true, moc: "2027-01-01", homNay: "2027-06-30" }), false, `${status} ${String(dau)}`);
  }
  assert.equal(theoLuatSoMoi({ status: "draft", dau: 1, benDatTraPhi: false, moc: null, homNay: "2027-06-30" }), false, "nháp không đọc cột dấu (cơ sở dữ liệu không cho nháp mang dấu)");
});

test("dấu lúc xác nhận = câu trả lời của nháp cùng ngày; cờ của DTO nháp tính lại theo mốc, đơn khác giữ nguyên", () => {
  for (const [phi, moc, ngay] of [[true, "2027-01-01", "2027-01-01"], [true, "2027-01-02", "2027-01-01"], [false, "2027-01-01", "2027-01-01"], [true, null, "2027-01-01"]] as const) {
    assert.equal(dauSoLucXacNhan({ benDatTraPhi: phi, moc, homNay: ngay }) === 1, theoLuatSoMoi(nhap(phi, moc, ngay)));
  }
  assert.equal(tinhNhapTheoMoc({ status: "draft", phiBenDatTra: true, soLuongA: null }, "2027-01-01", "2027-01-01").soLuongA, true);
  assert.equal(tinhNhapTheoMoc({ status: "draft", phiBenDatTra: true, soLuongA: null }, null, "2027-01-01").soLuongA, false);
  assert.equal(tinhNhapTheoMoc({ status: "confirmed", phiBenDatTra: true, soLuongA: false }, "2027-01-01", "2027-01-01").soLuongA, false);
});

// Bài quét (kế hoạch, luật 6): dấu chỉ hỏi qua hàm thuần. Tệp nhắc tên cột phải nằm trong danh sách khai dưới đây; nơi khác đọc cờ `soLuongA` của đơn hoặc gọi hàm.
const DUOC_NHAC_COT: Record<string, string> = {
  "src/shared/so-luong-a.ts": "hàm thuần",
  "src/modules/orders/chang-hanh-khach-repo.ts": "câu xác nhận ghi dấu",
  "src/modules/orders/repository.ts": "đọc cột rồi đưa thẳng vào hàm thuần; vế gác của câu đổi khách",
  "src/modules/orders/nguoi-dat-gop-repo.ts": "đọc cột rồi đưa thẳng vào hàm thuần; vế gác của câu đổi người đặt khi gộp hồ sơ",
  "src/modules/billing/so-luong-a-repo.ts": "đọc view công bố rồi đưa thẳng vào hàm thuần (một nơi cho cả billing)",
  "scripts/audit-checks.mjs": "câu kiểm dữ liệu (SQL)",
  "src/modules/orders/xoa-han-repo.ts": "ADR-0288: câu ghi rỗng đơn xoá hẳn đưa cột về NULL — không đọc",
};
test("tĩnh: ngoài danh sách khai, không tệp mã nào nhắc cột dấu `agent_ledger_basis` (hỏi qua `src/shared/so-luong-a.ts`)", () => {
  const goc = new URL("../../", import.meta.url);
  const nhac: string[] = [];
  const quet = (thuMuc: string): void => {
    for (const e of readdirSync(new URL(`${thuMuc}/`, goc), { withFileTypes: true })) {
      const p = `${thuMuc}/${e.name}`;
      if (e.isDirectory()) quet(p);
      else if (/\.(ts|mjs)$/.test(e.name) && !e.name.endsWith(".test.ts") && readFileSync(new URL(p, goc), "utf8").includes("agent_ledger_basis")) nhac.push(p);
    }
  };
  for (const t of ["src", "web", "scripts"]) quet(t);
  assert.ok(nhac.includes("src/modules/orders/chang-hanh-khach-repo.ts"), "chống bài rỗng");
  assert.deepEqual(nhac.filter((p) => !(p in DUOC_NHAC_COT)), []);
});

test("đặt lại ngày bắt đầu: chỉ khi đang áp dụng mà ngày mới ở phía trước thì đơn quay về cách cũ một thời gian", () => {
  const h = (dangAp: string | null, moi: string) => datMocXaHon({ dangAp, moi, homNay: "2026-12-25" });
  assert.equal(h("2026-12-20", "2026-12-31"), true);
  assert.equal(h("2026-12-25", "2026-12-26"), true, "bắt đầu đúng hôm nay cũng là đang áp dụng");
  assert.equal(h("2026-12-20", "2026-12-25"), false, "đặt lại hôm nay: không hở ngày nào");
  assert.equal(h("2026-12-28", "2026-12-31"), false, "chưa tới ngày thì chưa áp dụng");
  assert.equal(h(null, "2026-12-31"), false);
});
