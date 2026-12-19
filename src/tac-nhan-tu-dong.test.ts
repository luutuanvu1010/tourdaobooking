// ADR-0186 (đóng HC-5.11): ba việc định giờ chạy dưới TÁC NHÂN tự động có định danh riêng, quyền riêng, đi qua cùng cổng `can()`; dòng nhật ký của
// tác nhân mang `audit_log.agent_code`, không bao giờ rỗng người làm. Quản lý bán hàng được «Đồng bộ ngay từ Google Sheet» (lời chủ 8/11).
// Tiêu chí N1, N2, N4, N7 của đặc tả docs/superpowers/specs/2026-11-08-tac-nhan-dong-bo-danh-muc.md. N5 ở src/tra-sau-don-da-xong.test.ts, N6 ở
// src/modules/ve-dien-tu/adr-0156.test.ts. Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs); Google Sheet là bản giả trong bộ nhớ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import * as P from "./shared/permissions.ts";
import { maskSource } from "../scripts/source-mask-lib.mjs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { app, world, seedStaff } from "../tests/audit/harness.mjs";

// Đọc qua `any`: trước khi có mã của ADR-0186 các tên này chưa tồn tại — bài phải ĐỎ ở từng ca, không chết cả tệp lúc nạp.
const Q = P as any;
const MA = ["DONG_BO_DANH_MUC", "NHAC_HAN_TRA_SAU", "DON_ANH_VE", "DON_PHIEU_DANG_KY", "SOAT_TIEN_HANG_NGAY", "TU_MO_TAI_KHOAN", "TINH_HAN_KHI_DU_VE"] as const;
const O_CUA = {
  DONG_BO_DANH_MUC: ["catalog.sync"], NHAC_HAN_TRA_SAU: ["credit.due.remind"], DON_ANH_VE: ["ve.kho.purge"], DON_PHIEU_DANG_KY: ["registration.agent.purge"], SOAT_TIEN_HANG_NGAY: ["audit.money.daily"], // ADR-0208 Đ8 (đợt 1 Task 9): tác nhân dọn phiếu đăng ký
  TU_MO_TAI_KHOAN: ["registration.auto_open"], // ADR-0257 Đ1.1, Đ3: tác nhân mở tài khoản ngay — đúng một ô, không ô tiền
  TINH_HAN_KHI_DU_VE: ["credit.due.set_on_tickets"], // ADR-0278 Đ3: lượt Cron chụp hạn trả khi đơn duyệt lúc chờ vé đã đủ vé — đúng một ô, không ô tiền
} as const;

test("N7: bảy tác nhân (ADR-0186 + DON_PHIEU_DANG_KY của ADR-0208 Đ8 + SOAT_TIEN_HANG_NGAY của Đợt 2 sau kiểm toán + TU_MO_TAI_KHOAN của ADR-0257 + TINH_HAN_KHI_DU_VE của ADR-0278), mỗi tác nhân đúng một ô; ô có trong bản đồ quyền; không ô ghi tiền, không admin.manage", () => {
  assert.deepEqual(Q.MA_TAC_NHAN, MA);
  assert.deepEqual(Q.QUYEN_TAC_NHAN, O_CUA);
  for (const [ma, ops] of Object.entries(Q.QUYEN_TAC_NHAN as Record<string, string[]>)) {
    for (const op of ops) {
      assert.ok(op in P.MATRIX, `${ma}: ô "${op}" không có trong bản đồ quyền`);
      assert.ok(!(P.O_GHI_TIEN as readonly string[]).includes(op), `${ma}: tác nhân không bao giờ giữ ô ghi tiền (Hiến chương 5.15)`);
      assert.notEqual(op, "admin.manage", `${ma}: tác nhân không giữ admin.manage`);
    }
  }
});

test("N7: can(tác nhân, ô) đúng ở ô của nó, sai ở mọi ô khác; tác nhân không qua cổng router nào", () => {
  for (const ma of MA) {
    const t = Q.tacNhan(ma);
    assert.deepEqual(t.permissions, [], `${ma}: tác nhân không giữ mã quyền nào của người`);
    for (const op of Object.keys(P.MATRIX) as P.OperationCode[]) {
      assert.equal(P.can(t, op, { ownerId: t.id, assigned: true }), (O_CUA[ma] as readonly string[]).includes(op), `${ma} × ${op}`);
    }
    for (const cong of [P.passesAdminGate, P.passesAccountsGate, P.isOffice, P.canAccessOrders]) assert.equal(cong(t), false, `${ma}: cổng ${cong.name}`);
  }
});

test("N7: đối tượng tự dựng mang mã tác nhân lạ không qua can()", () => {
  const gia = { id: "GIA", permissions: [], tacNhan: "GIA" } as unknown as P.PermissionHolder;
  for (const op of ["catalog.sync", "credit.due.remind", "ve.kho.purge", "admin.manage"]) assert.equal(P.can(gia, op as P.OperationCode), false, op);
});

test("ô catalog.sync với người: Quản lý bán hàng, Quản trị, Toàn quyền được; mọi quyền khác không (lời chủ 8/11)", () => {
  const duoc = new Set(["SALES_MANAGER", "ADMIN", "SUPER_ADMIN"]);
  for (const p of P.PERMISSION_CODES) {
    const perms: P.PermissionCode[] = p === "SALES_MANAGER" ? ["SALES", "SALES_MANAGER"] : [p]; // ADR-0169: Quản lý bán hàng luôn đi kèm Bán hàng
    assert.equal(P.can({ id: "u", permissions: perms }, "catalog.sync" as P.OperationCode), duoc.has(p), p);
  }
});

// ---- Hàng rào chỗ dùng: chỉ ba việc định giờ (và đồng bộ lần đầu) dựng tác nhân ----------------------------------------------------------------------
const SRC = fileURLToPath(new URL(".", import.meta.url));
const ROOT = join(SRC, "..");
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith(".ts") && !name.endsWith(".test.ts") && !name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}
// ADR-0257 Đ3: thêm ĐÚNG một tệp dựng — tệp của hàm mở tài khoản ngay (ngoại lệ có tên: tác nhân chạy trong lời gọi công khai gửi phiếu).
// ADR-0278 Đ3: thêm ĐÚNG một tệp dựng — tệp lượt Cron tính hạn trả khi đủ vé của orders.
const CHO_DUNG_TAC_NHAN = ["src/modules/audit/soat-tien-hang-ngay.ts", "src/modules/billing/tra-sau-nhac.ts", "src/modules/dang-ky/index.ts", "src/modules/dang-ky/mo-ngay.ts", "src/modules/orders/cho-ve-han.ts", "src/modules/ve-dien-tu/index.ts", "src/shared/permissions.ts"];

test("N7: chỉ năm việc định giờ dựng tác nhân — không route, không trang giao diện nào dựng được", () => {
  const co = [...walk(join(ROOT, "src")), ...walk(join(ROOT, "web"))]
    .filter((f) => /\btacNhan\s*\(/.test(maskSource(readFileSync(f, "utf8"), { strings: true, comments: true })))
    .map((f) => relative(ROOT, f).split("\\").join("/"))
    .sort();
  assert.deepEqual(co, CHO_DUNG_TAC_NHAN);
});

// Góp ý của người kiểm độc lập 8/11: bài trên chỉ canh lời gọi `tacNhan(`. Bài này canh thêm cách dựng tác nhân KHÔNG qua hàm: viết tay đối tượng có
// khoá `tacNhan` (kể cả khoá viết trong chuỗi, khoá viết gọn `{ tacNhan }`), đặt bí danh cho hàm, nhập hàm dưới tên khác, nhập hàm ở tệp không được dựng.
// Đọc trường `.tacNhan` (nhật ký đọc mã tác nhân) thì được. Còn hở, dựa vào kỷ luật: cố ý lách bằng khoá tính toán hay `import * as` rồi đặt bí danh.
test("N7: ngoài bản đồ quyền không chỗ nào viết tay đối tượng tác nhân, đặt bí danh hay nhập hàm tacNhan dưới tên khác", () => {
  const dong = (s: string, i: number) => s.slice(0, i).split("\n").length;
  const vi: string[] = [];
  for (const f of [...walk(join(ROOT, "src")), ...walk(join(ROOT, "web"))]) {
    const ten = relative(ROOT, f).split("\\").join("/");
    if (ten === "src/shared/permissions.ts") continue;
    const goc = readFileSync(f, "utf8");
    const khongChuThich = maskSource(goc, { strings: false, comments: true });
    for (const m of khongChuThich.matchAll(/["'`]tacNhan["'`]\s*[:\]]/g)) vi.push(`${ten}:${dong(goc, m.index!)}: khoá "tacNhan" viết trong chuỗi`);
    const che = maskSource(goc, { strings: true, comments: true });
    const vungNhap = [...che.matchAll(/\bimport\s+(?:type\s+)?\{[^}]*\}/g)].map((m) => [m.index!, m.index! + m[0].length] as const);
    for (const m of che.matchAll(/(?<![\w$.])tacNhan(?![\w$])/g)) {
      const i = m.index!;
      const sau = che.slice(i + m[0].length);
      if (/^\s*\(/.test(sau)) continue; // lời gọi tacNhan("…"): bài trên giữ danh sách tệp được gọi
      const nhapDungTen = vungNhap.some(([a, b]) => i >= a && i < b) && !/^\s+as\b/.test(sau);
      if (nhapDungTen && CHO_DUNG_TAC_NHAN.includes(ten)) continue;
      vi.push(`${ten}:${dong(goc, i)}: «${goc.slice(i, i + 40).split("\n")[0]}»`);
    }
  }
  assert.deepEqual(vi, [], "chỉ hàm tacNhan() trong src/shared/permissions.ts dựng được tác nhân");
});

// ---- ADR-0257 Đ3: ngoại lệ có tên ở MỨC HÀM — tác nhân mở tài khoản ngay chỉ chạy trong đúng một hàm, gọi từ đúng một route ---------------------------------
// Hàm `moNgaySauKhiGui` (tệp riêng duy nhất dựng tác nhân này) chỉ được nhắc tới (nhập, gọi) ở tệp route gửi phiếu, và chỉ một lời gọi; chuỗi mã tác nhân chỉ ở bản đồ quyền, tệp
// của hàm và tệp nhãn nhật ký (cùng bài kiểm). Bài KHÔNG quét migrations/ (câu chốt 0228 chứa mã trong thân trigger) và không quét tệp bài. Chuỗi quét cả chú thích (chặt hơn).
// Còn hở, dựa vào kỷ luật: dựng mã bằng ghép chuỗi, hay nạp hàm qua `import * as`.
const TEP_HAM_MO_NGAY = "src/modules/dang-ky/mo-ngay.ts";
const CHO_GOI_MO_NGAY = "src/modules/dang-ky/phieu-route.ts";
test("ADR-0257 Đ3: hàm mở tài khoản ngay chỉ được nhập và gọi đúng một lần ở route gửi phiếu; mã tác nhân chỉ ở bản đồ quyền, tệp của hàm, tệp nhãn nhật ký", () => {
  const coHam: string[] = [];
  const coMa: string[] = [];
  for (const f of [...walk(join(ROOT, "src")), ...walk(join(ROOT, "web"))]) {
    const ten = relative(ROOT, f).split("\\").join("/");
    const goc = readFileSync(f, "utf8");
    if (/\bmoNgaySauKhiGui\b/.test(maskSource(goc, { strings: true, comments: true }))) coHam.push(ten);
    if (goc.includes(MA[5])) coMa.push(ten);
  }
  assert.deepEqual(coHam.sort(), [TEP_HAM_MO_NGAY, CHO_GOI_MO_NGAY].sort(), "hàm mở tài khoản ngay chỉ ở tệp của nó và route gửi phiếu");
  assert.deepEqual(coMa.sort(), ["src/modules/audit/repository.ts", TEP_HAM_MO_NGAY, "src/shared/permissions.ts"], "mã tác nhân chỉ ở bản đồ quyền, tệp của hàm, tệp nhãn nhật ký");
  const route = maskSource(readFileSync(join(ROOT, CHO_GOI_MO_NGAY), "utf8"), { strings: true, comments: true });
  assert.equal([...route.matchAll(/\bmoNgaySauKhiGui\s*\(/g)].length, 1, "đúng một lời gọi");
  assert.equal(/\bmoNgaySauKhiGui\s+as\b/.test(route), false, "không đặt bí danh");
});

// ---- Chạy thật trên khung thử ---------------------------------------------------------------------------------------------------------------------------
const SHEET = "1XPx1g0JVTdevdX35MeCpt6Cc6Dgxdmfer6okEWleD3s"; // dạng id hợp lệ; không gọi mạng — fetch bị thay bằng Sheet giả
const HEADER = "Mã tour,Tên tour,Khoá giá,Đường dẫn,Đơn vị,Giá người lớn,Giá trẻ em,Ghi chú trẻ em,Giá người cao tuổi,Ghi chú người cao tuổi,Giá em bé,Ghi chú em bé,Ghi chú nội bộ";
const csv = (giaNguoiLon: number) => [HEADER, `TD101,Tour 3 đảo,k,d,perPax,${giaNguoiLon},595000,,850000,,0,,`, "TD208,Vé Vinwonders,k,d,perPax,1190000,855000,,1000000,,0,,"].join("\n");
const dongDongBo = (w: any): Record<string, unknown>[] => w.q("SELECT * FROM audit_log WHERE action = 'catalog_synced' ORDER BY rowid");

const SALES = "11111111-1111-4111-8111-111111111111";
const KT = "22222222-2222-4222-8222-222222222222";
const SM = "33333333-3333-4333-8333-333333333333";
const ADM = "44444444-4444-4444-8444-444444444444";
const SUP = "55555555-5555-4555-8555-555555555555";

// ADR-0242 Đ1.2: N1 (Cron đồng bộ), N2 (đồng bộ lần đầu khi mở trang lập đơn), N4 («Đồng bộ ngay» chạy) không còn — Cron và trang lập đơn thôi gọi Sheet, route trả 410.
// Bài thay: src/modules/catalog/thoi-dong-bo.test.ts. Hàm lệnh `syncCatalog` còn (gỡ ở lần phát hành sau) nên N3 bên dưới giữ.

// ---- Cổng nằm trong CHÍNH hàm lệnh (ADR-0186 Đ3), không chỉ ở route: gọi thẳng hàm bằng bên không giữ ô ⇒ từ chối trước khi đọc Sheet hay ghi ----------
// N3: bên không giữ ô — người thường, hoặc tác nhân của việc KHÁC (y như một tác nhân bị bỏ ô của mình) — không ghi gì vào dữ liệu nghiệp vụ, không ném ra.
const KHONG_GIU_DONG_BO: [string, unknown][] = [["Bán hàng", { id: SALES, permissions: ["SALES"] }], ["tác nhân nhắc hạn", Q.tacNhan("NHAC_HAN_TRA_SAU")], ["tác nhân dọn ảnh", Q.tacNhan("DON_ANH_VE")]];

test("N3, N7: hàm lệnh đồng bộ tự hỏi cổng — gọi thẳng bằng bên không giữ catalog.sync ⇒ từ chối, không gọi Sheet, không ghi danh mục; lý do vào trạng thái đồng bộ", async () => {
  for (const [ten, ben] of KHONG_GIU_DONG_BO) {
    const w = world();
    w.env.SERVICES_SHEET_ID = SHEET;
    let goiSheet = 0;
    const goc = globalThis.fetch;
    globalThis.fetch = (async () => {
      goiSheet++;
      return new Response(csv(850000), { status: 200, headers: { "content-type": "text/csv; charset=utf-8" } });
    }) as typeof fetch;
    let kq: { ok: boolean; code?: string };
    try {
      kq = await app.syncCatalog(w.env, ben); // không ném ra
    } finally {
      globalThis.fetch = goc;
    }
    assert.deepEqual([kq.ok, kq.code], [false, "forbidden"], ten);
    assert.equal(goiSheet, 0, `${ten}: bị từ chối thì không gọi Google Sheet`);
    assert.equal(w.q("SELECT count(*) AS n FROM catalog_item")[0].n, 0, `${ten}: không ghi danh mục`);
    assert.equal(dongDongBo(w).length, 0, `${ten}: không ghi nhật ký đồng bộ`);
    assert.equal(w.q("SELECT last_error_code FROM catalog_sync WHERE id = 'default'")[0].last_error_code, "forbidden", `${ten}: ADR-0186 Đ6 — bị từ chối thì ghi vào trạng thái đồng bộ`);
  }
});

test("N3, N7: hàm nhắc hạn trả sau tự hỏi cổng — bên không giữ credit.due.remind ⇒ từ chối trước khi chạm cơ sở dữ liệu", async () => {
  const chamCsdl = () => {
    throw new Error("chạm cơ sở dữ liệu trước cổng quyền");
  };
  const dbCanh = { prepare: chamCsdl, batch: chamCsdl, exec: chamCsdl };
  for (const ben of [{ id: KT, permissions: ["ACCOUNTING"] }, Q.tacNhan("DONG_BO_DANH_MUC"), Q.tacNhan("DON_ANH_VE")]) {
    await assert.rejects(app.nhacHanTraSau(dbCanh, ben, new Date().toISOString()), (e: Error) => e.name === "TuChoiQuyen", JSON.stringify(ben));
  }
});

test("ADR-0186 Đ4: câu ghi nhật ký từ chối mã tác nhân lạ và dòng có cả người lẫn tác nhân", () => {
  const w = world();
  const at = new Date().toISOString();
  assert.throws(() => app.auditStatement(w.env.DB, { agentCode: "GIA", action: "catalog_synced", at, targetType: "catalog" }), /Mã tác nhân nhật ký không hợp lệ/);
  assert.throws(() => app.auditStatement(w.env.DB, { staffId: SALES, agentCode: "DONG_BO_DANH_MUC", action: "catalog_synced", at, targetType: "catalog" }), /chỉ có một người làm/);
  assert.doesNotThrow(() => app.auditStatement(w.env.DB, { agentCode: "DONG_BO_DANH_MUC", action: "catalog_synced", at, targetType: "catalog" }));
});
