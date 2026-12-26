// ADR-0251 Q3.2 (bản 4, Task 5; khuôn src/doc-dong-tien-phi-don.test.ts): «Người thi công lập bài quét xếp mọi nơi đọc số dư sổ vào một trong ba nhóm (tính phí / bỏ phí / không liên
// quan)». Dòng PHI_DUA_DON là khoản bên đặt NỢ Công ty, không phải tiền khách bên đặt đang giữ hộ. Mọi tệp chạy thật trong src/modules gọi một hàm đọc số dư sổ (`soDuCap(`,
// `soChuaVeCongTy(`, `soKhaiChuaNop(`, `soDuGiuHo(`, `linesOfOrder(`, `dongCuaCacDon(`, `soDuTheoBen(` — thêm ở vòng sửa 1, B4-R33) phải có mặt ở bảng dưới với ĐÚNG số lời gọi từng hàm và nhóm kèm lý do: nơi mới / nơi
// mất ⇒ đỏ, buộc người sửa xếp loại lại. Chỗ phải «bỏ phí» có bài hành vi riêng (src/modules/billing/phi-don-so.test.ts, src/migrations-phi-ben-dat.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const GOC = new URL(".", import.meta.url).pathname;
const che = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1 ");
const HAM = /(?<!function )\b(soDuCap|soChuaVeCongTy|linesOfOrder|dongCuaCacDon|soKhaiChuaNop|soDuGiuHo|soDuTheoBen)\(/g;

type Nhom = "TINH_PHI" | "BO_PHI" | "KHONG_LIEN_QUAN";
const DA_XEP: Record<string, { goi: Record<string, number>; nhom: Nhom[]; lyDo: string }> = {
  "modules/billing/cong-no-dai-ly.ts": {
    goi: { dongCuaCacDon: 1, soKhaiChuaNop: 1, soChuaVeCongTy: 1, soDuCap: 6 },
    nhom: ["BO_PHI", "TINH_PHI"],
    lyDo: "BỎ PHÍ: «còn giữ» của Công nợ đại lý lọc LOAI_DONG_NGOAI_GIU_HO (đơn đại lý) hoặc bỏ PHI_DUA_DON (đơn khác), «cọc còn giữ» qua soKhaiChuaNop (tự bỏ phí). " +
      "TÍNH PHÍ: phiDaNop đọc phí trên sổ (phiTrenSo) cùng giữ hộ gốc (HELD) và đã nộp (SETTLEMENT) — phần bên đặt nộp cho dòng phí; soDuCap HOA_HONG sửa sau «Đã giao» (không liên quan phí); " +
      "ADR-0283 Đ5: `soLech` của bước chốt ở đơn theo luật sổ mới cộng MỌI dòng của Phiếu (dongCuaPhieu — gồm phí), vì Công nợ còn lại đem so cũng gồm phí. " +
      "ADR-0290: điều chỉnh GIAM_GIA_BEN_DAT ở đơn cách cũ đã có lần trả lại (không liên quan phí); `soSach` của lệnh chỉ đọc bang-don-cong-ty-tra cộng MỌI dòng trừ phân định — gồm phí, vì đem so với Công nợ còn lại (cũng gồm phí).",
  },
  "modules/billing/tien-khach-tra.ts": {
    goi: { dongCuaCacDon: 1 },
    nhom: ["KHONG_LIEN_QUAN"],
    lyDo: "ADR-0284 Đ5, Đ6: số khách đã trả phía Tour Đảo đếm từ KHOẢN THU; dòng sổ chỉ để hỏi khoản nào còn chờ Kế toán (`khoanChoXacNhan`, chỉ cộng dòng giữ hộ). Không tính số dư của ai.",
  },
  "modules/billing/dat-coc.ts": {
    goi: { linesOfOrder: 1, soKhaiChuaNop: 1, soChuaVeCongTy: 1 },
    nhom: ["BO_PHI"],
    lyDo: "Cổng mở vé (tienDonVe): soChuaVeCongTy nhận dòng đã lọc LOAI_DONG_NGOAI_GIU_HO; số khai chưa nộp qua soKhaiChuaNop (tự bỏ PHI_DUA_DON, giữ hoa hồng như cũ).",
  },
  "modules/billing/rules.ts": {
    goi: { soDuCap: 8, soKhaiChuaNop: 3, soDuGiuHo: 2, soChuaVeCongTy: 2 },
    nhom: ["BO_PHI", "TINH_PHI"],
    lyDo: "soCongThucKhongThay (ADR-0290) bỏ PHI_DUA_DON trước soDuCap, vì phí đã nằm trong Tổng công nợ; soKhaiChuaNop bỏ PHI_DUA_DON trước soDuCap; soChuaVeCongTy gọi soKhaiChuaNop; phiaDoiTacDangGiu (bản vá L1, 25/12/2026 — phần người phía đối tác của đơn đang cầm chưa nộp, " +
      "cho trần khoản nộp) gọi soKhaiChuaNop lần thứ ba trên CÙNG danh sách khoản và cùng tập dòng với soChuaVeCongTy (nơi gọi duy nhất cong-no-dai-ly.ts đã lọc LOAI_DONG_NGOAI_GIU_HO — bỏ phí); tienQuayDaXacNhan (ADR-0280 Đ2 mục 1 — tiền quầy nhà cung cấp đã được Kế toán xác nhận) gọi soChuaVeCongTy hai lần " +
      "(có và bỏ khoản quầy) trên ĐÚNG tập dòng nơi gọi truyền, mà nơi gọi duy nhất (cong-no-dai-ly.ts) đã lọc LOAI_DONG_NGOAI_GIU_HO (bỏ phí); nopVuotGiu (ADR-0280 Đ3 mục 2) không đọc dòng, chỉ nhận ba số của phiDaNop; " +
      "tienBenDatCam (ADR-0272 Đ2 — tiền bên đặt đang cầm ở đơn nhân viên lập) gọi soKhaiChuaNop trên dòng đã lọc LOAI_DONG_NGOAI_GIU_HO (bỏ phí); soDuGiuHo chỉ HELD/SETTLEMENT/REFUND (phí không vào); soDaNopKhoanPhanDinh: SETTLEMENT + soDuGiuHo " +
      "(phân định, không đọc phí); phiTrenSo: CHỈ dòng PHI_DUA_DON (tính phí); nopTruocChoChot (ADR-0281 Đ1 — khoản nộp trước chờ chốt) gọi soDuCap trên MỌI dòng giữa bên và công ty ở đơn, " +
      "kể cả phí (tính phí): đúng tập dòng mà trần lệnh «trả» của kiemQuyetToan đang cộng, nên hai số trừ được cho nhau; " +
      "soSauChot (ADR-0283 Đ7 — Phiếu sau bước chốt của đơn theo luật sổ mới) gọi soDuCap hai lần: từng dòng một để đi theo thứ tự ghi, và Tổng (nghĩa vụ + phí), đều TÍNH PHÍ; giá vốn đi số riêng, không vào Phiếu.",
  },
  "modules/billing/service.ts": {
    goi: { linesOfOrder: 5, soDuGiuHo: 1, soDuCap: 5, soDuTheoBen: 3 },
    nhom: ["TINH_PHI", "BO_PHI", "KHONG_LIEN_QUAN"],
    lyDo: "TÍNH PHÍ: số dư từng bên trên trang tiền của đơn và trên «Hoàn thành» (bil_posting_completed_settled tính mọi dòng trừ phân định — Hoàn thành bị giữ khi còn nợ phí, ADR nêu); " +
      "kiemQuyetToan nộp / trả (soDuCap mọi dòng — trần khoản nộp tính cả phí, cùng trigger settlement_no_flip). BỎ PHÍ: trần hoàn khách của người đang giữ (bỏ ATTRIBUTION, PHI_DUA_DON " +
      "— cùng trigger bil_refund_within_held 0224); soDuTheoBen thứ hai của trang tiền (soDuGiu, B4-R33) cho «còn … chưa nộp về công ty» của Kế toán và «Bạn còn … chưa nộp» " +
      "(lọc PHI_DUA_DON; bài «B4-R33» ở billing/phi-don-so.test.ts). soDuTheoBen thứ nhất (lý do giữ Hoàn thành) và của hoanThanh: TÍNH PHÍ. KHÔNG LIÊN QUAN: soDuGiuHo «Công ty đã nhận» (chỉ dòng giữ hộ), soDuCap ATTRIBUTION (tự nộp khoản phân định). TÍNH PHÍ (lát L6, ADR-0283 Đ10, Đ11): hai soDuCap của đơn luật sổ mới — số nộp trước ở lệnh «công ty trả» và trần `traDuoc` của nút — trên MỌI dòng giữa phía đối tác và Công ty, cùng tập với trần của lệnh.",
  },
  "modules/billing/khoan-nop.ts": {
    goi: { linesOfOrder: 1, soDuCap: 1 },
    nhom: ["TINH_PHI"],
    lyDo: "Xác nhận khoản nộp: kiemQuyetToan với soDuCap mọi dòng — đối tác nộp được phần phí (SV-PD-42: 1.050.000 khi khách trả 1.000.000).",
  },
  "modules/billing/dieu-chinh.ts": {
    goi: { linesOfOrder: 1, soDuCap: 3 },
    nhom: ["TINH_PHI"],
    lyDo: "KHÔNG LIÊN QUAN (lát L6): soDuCap riêng dòng MUA_GIA_DAI_LY / THU_HO — số đang ghi của chính loại dòng cần điều chỉnh. Điều chỉnh có duyệt: kiểm không đổi dấu số dư giữa hai bên trên MỌI dòng (số thật hai bên nợ nhau). Loại PHI_DUA_DON không nhận làm loại dòng điều chỉnh (Q2.5).",
  },
  "modules/billing/phan-dinh.ts": {
    goi: { linesOfOrder: 2, soDuGiuHo: 1 },
    nhom: ["BO_PHI", "KHONG_LIEN_QUAN"],
    lyDo: "Hoàn khách qua phân định: soDuGiuHo chỉ dòng giữ hộ (phí không vào); khoản phân định đã nộp (soDaNopKhoanPhanDinh — không đọc phí).",
  },
  "modules/billing/phi-don-so.ts": {
    goi: { linesOfOrder: 1 },
    nhom: ["TINH_PHI"],
    lyDo: "Chính nơi ghi dòng phí: đọc dòng PHI_DUA_DON đang có để ghi phần chênh (dongPhiCanGhi).",
  },
  "modules/billing/coc.ts": {
    goi: { linesOfOrder: 1, soDuTheoBen: 1 },
    nhom: ["KHONG_LIEN_QUAN"],
    lyDo: "Cọc của đơn ĐÃ HUỶ: lệnh huỷ đơn dấu 1 đã bù dòng phí về 0 cùng lô (Q2.1), nên tổng ròng PHI_DUA_DON của mọi bên ở đơn huỷ là 0.",
  },
  "modules/billing/thay-lan-thu.ts": {
    goi: { linesOfOrder: 1 },
    nhom: ["KHONG_LIEN_QUAN"],
    lyDo: "Thay lần thu: chỉ dùng dòng sổ để biết khoản nào đang chờ xác nhận (khoanChoXacNhan — dòng HELD gắn khoản thu), không cộng số dư.",
  },
};

function demThat(): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  const di = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) di(p);
      else if (e.name.endsWith(".ts") && !e.name.endsWith(".test.ts")) {
        for (const m of che(readFileSync(p, "utf8")).matchAll(HAM)) {
          const r = relative(GOC, p);
          out[r] ??= {};
          out[r][m[1]!] = (out[r][m[1]!] ?? 0) + 1;
        }
      }
    }
  };
  di(join(GOC, "modules"));
  return out;
}

test("ADR-0251 Q3.2: mọi nơi đọc số dư sổ trong src/modules đã xếp vào ba nhóm (tính phí / bỏ phí / không liên quan), đúng số lời gọi từng hàm", () => {
  const that = demThat();
  const daKhai = Object.fromEntries(Object.entries(DA_XEP).map(([f, v]) => [f, v.goi]));
  assert.deepEqual(that, daKhai, "Nơi đọc số dư sổ mới / mất: xếp nhóm cho dòng PHI_DUA_DON (tính phí / bỏ phí / không liên quan), ghi lý do vào DA_XEP");
  for (const [f, v] of Object.entries(DA_XEP)) {
    assert.ok(v.nhom.length > 0 && v.lyDo.length > 40, `${f}: thiếu nhóm hoặc lý do`);
  }
});

test("hai nơi «bỏ phí» khớp nhau: trần hoàn khách ở máy chủ và trigger bil_refund_within_held cùng bỏ ATTRIBUTION, PHI_DUA_DON và hai loại của bước chốt theo luật sổ mới; trần khoản nộp KHÔNG bỏ phí", () => {
  const sv = che(readFileSync(join(GOC, "modules/billing/service.ts"), "utf8"));
  assert.match(sv, /kiemHoanNguoiGiu\(\{ dangGiu: soDuCap\([^;]*\.filter\(\(l\) => l\.kind !== "ATTRIBUTION" && l\.kind !== "PHI_DUA_DON" && l\.kind !== "MUA_GIA_DAI_LY" && l\.kind !== "THU_HO"\)/);
  assert.match(sv, /kiemQuyetToan\(\{ chieu: b\.chieu, soDu: soDuCap\(dongDon\.map\(toLineRow\), b\.partyId, congTyId\)/, "trần nộp / trả tính mọi dòng");
  // Bản MỚI NHẤT dựng trigger (ADR-0283 thêm hai loại của bước chốt theo luật sổ mới) — tìm theo nội dung, số tệp đặt lại lúc gộp.
  const cacBan = readdirSync(join(GOC, "../migrations")).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(join(GOC, "../migrations", f), "utf8")).filter((s) => s.includes("CREATE TRIGGER bil_refund_within_held "));
  assert.ok(cacBan.length >= 4);
  assert.match(cacBan.at(-1)!.split("CREATE TRIGGER bil_refund_within_held ")[1]!, /l\.kind_code NOT IN \('ATTRIBUTION', 'PHI_DUA_DON', 'MUA_GIA_DAI_LY', 'THU_HO'\)/);
});
