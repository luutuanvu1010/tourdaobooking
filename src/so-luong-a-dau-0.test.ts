// BÀI HỒI QUY «đơn dấu 0» của ADR-0283 / ADR-0284 (kế hoạch 2026-12-25-so-chi-luong-a-va-phieu-thu, luật 1): đơn theo luật cũ KHÔNG đổi một số, một chữ, một trạng thái.
// Mẫu `tests/audit/so-luong-a-dau-0.mau.json` chụp trên mã TRƯỚC khi có dấu luật sổ (commit e761a773b), qua ứng dụng thật (SQLite tạm). Chạy lại ở cuối MỖI lát L1–L9.
// Mỗi bước chụp: đơn, khoản thu, Phiếu công nợ, biên nhận, hoa hồng, vé, cột «Còn thu», nhật ký, và mọi dòng thô của `orders`, khoản thu, phiếu, dòng sổ, khoản nộp.
// (mẫu thứ hai: `GHI_MAU_DAU_0_L5=1`, xem cuối tệp)
// Bài đỏ = hành vi của đơn cũ đã đổi: SỬA MÃ, không chụp lại mẫu. Chụp lại (`GHI_MAU_DAU_0=1 node --test …`) chỉ khi một ADR khác đổi đơn cũ có chủ đích, nêu rõ trong lời lưu.
// Chưa ai đặt mốc bắt đầu ở bài này ⇒ mọi đơn, kể cả đơn của đối tác, phải chạy luật cũ. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, DT, HDV, KT, KT2, NCC, ORG, QL, SALES, SUP, capHanMuc, dichVuDau, donA, donB, donC, dung, dvBaLoai, dvCoPhi, dvMau, ghiNop, ghiThay, khoanCuoi, ngayVN, nopThang, phuTrach, suaSoKhach, than, thu, xacNhanNop } from "../tests/audit/cua-ve-han-muc-khung.mjs";

const MAU = new URL("../tests/audit/so-luong-a-dau-0.mau.json", import.meta.url);
const GHI = process.env.GHI_MAU_DAU_0 === "1";
type Muc = Record<string, unknown>;
const mau: Record<string, Muc[]> = GHI ? {} : JSON.parse(readFileSync(MAU, "utf8"));
// Mẫu thứ hai, chụp MỘT lần trước lát L5 (commit ab70da75a): các đường bước chốt và «Hoàn thành» chạm tới mà mẫu đầu chưa có. Mẫu đầu KHÔNG chụp lại cùng lượt.
const MAU_L5 = new URL("../tests/audit/so-luong-a-dau-0-l5.mau.json", import.meta.url);
const GHI_L5 = process.env.GHI_MAU_DAU_0_L5 === "1";
const mauL5: Record<string, Muc[]> = GHI_L5 ? {} : JSON.parse(readFileSync(MAU_L5, "utf8"));

/** Khoá, cột MỚI của ADR-0283/0284: không có trong mẫu; ở đơn dấu 0 phải mang đúng giá trị «không có gì» này. */
const COT_MOI: Record<string, readonly unknown[]> = { agent_ledger_basis: [null, 0], collect_on_behalf_amount: [0], collect_on_behalf_reviewed: [0], purged_at: [null] }; // purged_at: ADR-0288
const COT_MOI_PHIEU: Record<string, readonly unknown[]> = { collected_snapshot: [null] };
const KHOA_DTO_MOI: Record<string, readonly unknown[]> = { soLuongA: [false], nhoThuHo: [0] };
/** Khoá mới của Sổ công nợ (lát L6): khi không có đơn theo cách ghi sổ mới thì phải là 0 hoặc nhóm rỗng, rồi mới được bỏ khỏi phần so. */
function boNhomMoi<T extends { than: any }>(r: T, cho: string): T {
  if (!r.than || typeof r.than !== "object") return r;
  const { tongNoTheoSo, noTheoSo, ...than } = r.than;
  if (tongNoTheoSo !== undefined) assert.equal(tongNoTheoSo, 0, `${cho}: tongNoTheoSo`);
  if (noTheoSo !== undefined) assert.deepEqual(noTheoSo, { tong: 0, don: [] }, `${cho}: noTheoSo`);
  return { ...r, than };
}
function boMoi(o: Record<string, unknown>, moi: Record<string, readonly unknown[]>, cho: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o).filter(([k, v]) => {
    if (!(k in moi)) return true;
    assert.ok(moi[k]!.includes(v), `${cho}: ${k} = ${String(v)} ở đơn luật cũ`);
    return false;
  }));
}

const HOM_NAY = ngayVN(0);
/** Ngày cuối tháng trước (giờ Việt Nam) — khoản ghi ngày đó mới vào được bảng kiểm khoá tháng; ở mẫu thứ hai che thành chữ cố định vì số ngày lệch đổi theo hôm chạy bài. */
const CUOI_THANG_TRUOC = new Date(Date.parse(`${HOM_NAY.slice(0, 7)}-01`) - 86400e3).toISOString().slice(0, 10);
let cheCuoiThang = false;
const lechNgay = (d: string) => cheCuoiThang && d === CUOI_THANG_TRUOC ? "«cuối tháng trước»" : `N${Math.round((Date.parse(d) - Date.parse(HOM_NAY)) / 86400e3) >= 0 ? "+" : ""}${Math.round((Date.parse(d) - Date.parse(HOM_NAY)) / 86400e3)}`;
/** Bỏ phần đổi theo lần chạy: định danh, mã đơn, giờ, ngày (đổi thành số ngày lệch hôm nay), mã QR; che mã điểm đến gieo (ADR-0253 Đ1.2: mã đó không được nằm trong tests/). Số tiền và chữ giữ nguyên. */
function chuan(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(chuan);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [chuan(k), k === "payload" && typeof v === "string" ? `QR ${/54\d\d(\d+?)5802VN/.exec(v)?.[1] ?? "không số tiền"}` : chuan(v)]));
  if (typeof x !== "string") return x;
  return x
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "«lúc»")
    .replace(/TD-?\d{8}-?\d{4}/g, "«mã đơn»")
    .replace(/(?<![0-9a-f])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])/g, (u) => (GIU.get(u) ?? "«id»"))
    .replace(/\b(20\d\d-\d\d-\d\d)\b/g, (_, d: string) => (d === "2026-01-01" || d === "2026-10-01" ? d : lechNgay(d)))
    .replace(/\b(\d\d)\/(\d\d)\/(20\d\d)\b/g, (_, d: string, m: string, y: string) => lechNgay(`${y}-${m}-${d}`))
    .replace(/\bDD_[A-Z]{8}\b/g, "«điểm đến»")
    .replace(/ảnh [0-9a-f]{8}\b/g, "ảnh «id»")
    .replace(/\b\d\d:\d\d(:\d\d)?\b/g, "«giờ»");
}
const GIU = new Map([[ADM, "ADM"], [DT, "DT"], [HDV, "HDV"], [KT, "KT"], [QL, "QL"], [SALES, "SALES"], [SUP, "SUP"]]);

type W = Awaited<ReturnType<typeof dung>>;
const doc = async (w: W, duong: string, as: string, method = "GET", body?: unknown) => {
  const r = await w.call(method, duong, { as, ...(body === undefined ? {} : { body }) });
  return { ma: r.status, than: r.json ?? r.text };
};
/** Mọi điều người dùng hoặc sổ thấy về một đơn. */
async function chup(w: W, id: string): Promise<Muc> {
  const don = (await doc(w, `/api/orders/${id}`, SUP)) as { ma: number; than: any };
  if (don.than?.order) don.than.order = boMoi(don.than.order, KHOA_DTO_MOI, "order");
  if (Array.isArray(don.than?.history)) don.than.history = (don.than.history as unknown[]).map((h) => JSON.stringify(chuan(h))).sort();
  const dong = (sql: string) => w.q(sql, id).map((r: Record<string, unknown>) => ({ ...r }));
  return chuan({
    don,
    khoanThu: await doc(w, `/api/orders/${id}/payments`, SUP),
    phieuKeToan: await doc(w, `/api/orders/${id}/cong-no-dai-ly`, KT),
    phieuDoiTac: await doc(w, `/api/orders/${id}/cong-no-dai-ly`, DT),
    bienNhan: await doc(w, `/api/orders/${id}/receipt`, SUP),
    hoaHong: await doc(w, `/api/orders/${id}/thuong-mai`, KT),
    ve: await doc(w, `/api/ve/don/${id}`, ADM),
    conThu: await doc(w, "/api/ledger/balances", KT, "POST", { orderIds: [id] }),
    csdlDon: dong("SELECT * FROM orders WHERE id = ?").map((r) => boMoi(r, COT_MOI, "orders")),
    csdlThu: dong("SELECT * FROM bil_payment_receipt WHERE order_id = ? ORDER BY rowid"),
    csdlPhieu: dong("SELECT * FROM bil_posting WHERE order_id = ? ORDER BY rowid").map((r) => boMoi(r, COT_MOI_PHIEU, "bil_posting")),
    csdlSo: dong("SELECT * FROM bil_debt_line WHERE order_id = ? ORDER BY rowid"),
    csdlNop: dong("SELECT * FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid"),
    nhatKy: dong("SELECT action, detail, staff_id FROM audit_log WHERE order_id = ? ORDER BY rowid"),
  }) as Muc;
}

/** Một ca: chạy `viec` với hàm `ghi(bước, kết quả lệnh)`; mỗi bước chỉ giữ phần KHÁC bước trước (mẫu gọn, đọc được cái gì vừa đổi). */
type Ghi = (w: W, id: string, buoc: string, r?: { status: number; json: unknown; text: string }) => Promise<void>;
const TEP_DAU = { mau, tep: MAU, ghi: GHI, chup };
function ca(ten: string, viec: (ghi: Ghi) => Promise<void>, { mau, tep, ghi: GHI, chup }: { mau: Record<string, Muc[]>; tep: URL; ghi: boolean; chup: (w: W, id: string) => Promise<Muc> } = TEP_DAU) {
  test(`đơn dấu 0 không đổi: ${ten}`, async () => {
    const thay: Muc[] = [];
    let truoc: Muc = {};
    await viec(async (w, id, buoc, r) => {
      const nay = await chup(w, id);
      const doi = Object.fromEntries(Object.entries(nay).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(truoc[k])));
      const loi = r && r.status >= 400 ? { loi: chuan(r.json ?? r.text) } : {};
      thay.push(JSON.parse(JSON.stringify({ buoc, ...(r ? { ma: r.status, ...loi } : {}), ...doi })));
      truoc = nay;
    });
    assert.ok(thay.length >= 3, "chống bài rỗng");
    if (GHI) { mau[ten] = thay; writeFileSync(tep, `{\n${Object.entries(mau).map(([k, v]) => `${JSON.stringify(k)}: [\n${v.map((b) => JSON.stringify(b)).join(",\n")}\n]`).join(",\n")}\n}\n`); return; }
    assert.deepEqual(thay.map((b) => b.buoc), mau[ten]!.map((b) => b.buoc));
    thay.forEach((b, i) => assert.deepEqual(b, mau[ten]![i], `${ten} — bước «${String(b.buoc)}»`));
  });
}

const dvHomNay = (dv: Record<string, unknown> = dvMau()) => ({ ...dv, departDate: HOM_NAY });
const buoc = (w: W, id: string, ten: "delivered" | "completed", as = KT) => w.call("POST", `/api/orders/${id}/${ten}`, { as, body: {} });
const huy = (w: W, id: string) => w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
const doiKhach = async (w: W, id: string, them: Record<string, unknown>) => {
  const o = (await w.call("GET", `/api/orders/${id}`, { as: ADM })).json.order;
  return w.call("PUT", `/api/orders/${id}/booker`, { as: ADM, body: { customerName: o.customerName, customerPhone: o.customerPhone, expectedUpdatedAt: o.updatedAt, ...them } });
};

ca("văn phòng lập cho đối tác, khai khách trả trước 500.000 ₫, nộp đủ, chốt, Hoàn thành", async (ghi) => {
  const w = await dung();
  const nhap = await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, declaredDeposit: 500_000 }, [dvHomNay()]) });
  const id = nhap.json.order.id as string;
  await ghi(w, id, "nháp", nhap);
  await ghi(w, id, "xác nhận", await w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } }));
  phuTrach(w, id);
  await ghi(w, id, "chốt khi còn nợ", await buoc(w, id, "delivered", HDV));
  await ghi(w, id, "nộp đủ", await ghiThay(w, id, 997_500));
  await ghi(w, id, "Kế toán xác nhận khoản nộp", await xacNhanNop(w, id));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered", HDV));
  await ghi(w, id, "Hoàn thành", await buoc(w, id, "completed"));
});

ca("đối tác tự lập, Trả sau: nộp một phần rồi nộp nốt (ADR-0286)", async (ghi) => {
  const w = await dung();
  assert.equal((await capHanMuc(w, BEN, 2_000_000)).status, 201);
  const id = await donA(w, { paymentTerm: "CREDIT" }, [dvHomNay()]);
  await ghi(w, id, "đã gửi đơn");
  await ghi(w, id, "nộp một phần", await ghiNop(w, id, 400_000));
  await ghi(w, id, "Kế toán xác nhận phần đầu", await xacNhanNop(w, id));
  await ghi(w, id, "nộp nốt", await ghiNop(w, id, 597_500));
  await ghi(w, id, "Kế toán xác nhận phần sau", await xacNhanNop(w, id));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered"));
  await ghi(w, id, "Hoàn thành", await buoc(w, id, "completed"));
});

ca("sửa số khách vượt hạn mức (ADR-0285), QR theo số chọn", async (ghi) => {
  const w = await dung({ moiKhach: 200_000, theoLoai: { treEm: 0, nguoiCaoTuoi: 300_000 } });
  assert.equal((await capHanMuc(w, BEN, 1_700_000)).status, 201);
  const id = await donB(w, { paymentTerm: "CREDIT" }, [dvBaLoai({ adult: 2, child: 1, senior: 1 })]);
  assert.equal((await capHanMuc(w, BEN, 1_050_000)).status, 201);
  const xemQr = (so: number) => w.call("GET", `/api/orders/${id}/cong-no-dai-ly?soTien=${so}`, { as: SALES });
  await ghi(w, id, "đã xác nhận");
  await ghi(w, id, "sửa số khách vượt hạn mức", await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1, child: 2, senior: 1 }, SALES));
  const qr = await xemQr(50_000);
  assert.deepEqual([qr.status, qr.json.phieu.qr.soTien, /540550000/.test(qr.json.phieu.qr.payload)], [200, 50_000, true]);
  await ghi(w, id, "QR quá mức", await xemQr(1_000_001));
  await ghi(w, id, "trả phần vượt", await ghiThay(w, id, 50_000));
  await ghi(w, id, "Kế toán xác nhận", await xacNhanNop(w, id));
  await ghi(w, id, "sửa lại số khách", await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1, child: 2, senior: 1 }, SALES));
});

ca("đơn có phí đưa đón", async (ghi) => {
  const w = await dung({ tyLeBp: 1000, phi: true });
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  await ghi(w, id, "đã xác nhận");
  await ghi(w, id, "nộp đủ", await ghiThay(w, id, 950_000));
  await ghi(w, id, "Kế toán xác nhận", await xacNhanNop(w, id));
  await ghi(w, id, "đổi khách sang Khách lẻ (có phí)", await doiKhach(w, id, { newBooker: { fullName: "Người Mua", phone: "0988777666" } }));
  await ghi(w, id, "huỷ", await huy(w, id));
});

ca("«Trả lúc check-in»: hướng dẫn viên thu tiền mặt của khách, quyết toán, chốt", async (ghi) => {
  const w = await dung({ checkin: true });
  const id = await donB(w, { traLucCheckin: true, declaredDeposit: 500_000 }, [dvHomNay()]);
  phuTrach(w, id);
  await ghi(w, id, "đã xác nhận");
  await ghi(w, id, "hướng dẫn viên thu", await thu(w, id, HDV, 550_000, "toi"));
  await ghi(w, id, "đối tác nộp phần giữ", await nopThang(w, id, 447_500));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered", HDV));
  await ghi(w, id, "hướng dẫn viên nộp", await nopThang(w, id, 550_000, `pty-${HDV}`));
  await ghi(w, id, "Hoàn thành", await buoc(w, id, "completed"));
});

ca("vé nhà cung cấp bán tại quầy: tiền trả tại quầy", async (ghi) => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay(dvMau("ZQ1"))]);
  await ghi(w, id, "đã xác nhận");
  await ghi(w, id, "khách trả tại quầy", await thu(w, id, SALES, 1_050_000, { nhaCungCapPartyId: NCC }));
  await ghi(w, id, "Kế toán xác nhận quầy đã nhận", await w.call("POST", `/api/ledger/counterparty-receipts/${String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ?", id)[0].id)}/confirm`, { as: KT, body: {} }));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered"));
});

ca("huỷ đơn của đối tác đã khai cọc và đã nộp", async (ghi) => {
  const w = await dung();
  const id = await donA(w, { declaredDeposit: 500_000 });
  await ghi(w, id, "đã gửi đơn");
  await ghi(w, id, "nộp đủ", await ghiNop(w, id, 997_500));
  await ghi(w, id, "Kế toán xác nhận", await xacNhanNop(w, id));
  await ghi(w, id, "huỷ", await huy(w, id));
});

ca("đơn của tổ chức đối tác; đổi khách sang «Khách lẻ» khi đơn không có phí", async (ghi) => {
  const w = await dung();
  const id = await donC(w);
  await ghi(w, id, "đã gửi đơn");
  await ghi(w, id, "đổi sang đối tác khác", await doiKhach(w, id, { bookerPartyId: BEN }));
  await ghi(w, id, "đổi sang Khách lẻ", await doiKhach(w, id, { newBooker: { fullName: "Người Mua", phone: "0988777666" } }));
});

ca("đơn «Khách lẻ»: Công ty thu, chốt, Hoàn thành", async (ghi) => {
  const w = await dung();
  const r = await w.call("POST", "/api/orders", { as: SALES, body: than({ declaredDeposit: 300_000 }, [dvHomNay()]) });
  const id = r.json.order.id as string;
  await ghi(w, id, "nháp", r);
  await ghi(w, id, "xác nhận", await w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } }));
  await ghi(w, id, "khách trả nốt vào tài khoản Công ty", await thu(w, id, SALES, 750_000, "cong_ty", "BANK_TRANSFER"));
  await ghi(w, id, "Kế toán xác nhận khoản thu", await w.call("POST", `/api/ledger/company-receipts/${khoanCuoi(w, id)}/confirm`, { as: KT, body: { maGiaoDich: "FT0001", soThucChuyen: 750_000 } }));
  await ghi(w, id, "Bán hàng nộp phần đã thu", await nopThang(w, id, 300_000, String(w.q("SELECT collector_party_id AS b FROM bil_payment_receipt WHERE order_id = ? ORDER BY rowid LIMIT 1", id)[0].b)));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered"));
  await ghi(w, id, "Hoàn thành", await buoc(w, id, "completed"));
});

// ---- Mẫu thứ hai (lát L5): Sổ công nợ tổng hợp và một bên, khoá tháng, điều chỉnh sổ, chuyển cọc, phân định, cửa «Còn vé» quanh bước chốt và «Hoàn thành» ----
/** Tháng (không kèm ngày) đứng riêng trong bảng kiểm khoá tháng và câu báo. */
const cheThang = (x: unknown): unknown => JSON.parse(JSON.stringify(x).replace(new RegExp(`(?<![-\\d/])(${CUOI_THANG_TRUOC.slice(0, 7)}|${CUOI_THANG_TRUOC.slice(5, 7)}/${CUOI_THANG_TRUOC.slice(0, 4)})(?![-\\d])`, "g"), "«tháng trước»"));
/** Mọi điều của `chup`, cộng các màn sổ đọc MỌI đơn. Danh sách do CSDL trả theo giờ ghi (có thể trùng mili giây) thì sắp lại theo chữ. */
const chupSo = async (w: W, id: string): Promise<Muc> => {
  const sap = (x: unknown): unknown => (Array.isArray(x) ? x.map(sap).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, sap(v)])) : x);
  const xem = async (duong: string, as: string, method = "GET", body?: unknown) => {
    const r = await w.call(method, duong, { as, ...(body === undefined ? {} : { body }) });
    return sap(cheThang(chuan({ ma: r.status, than: r.json ?? r.text })));
  };
  return {
    ...(cheThang(await chup(w, id)) as Muc),
    so: boNhomMoi(await xem("/api/ledger", KT), "so"), soBen: boNhomMoi(await xem(`/api/ledger/ben/${BEN}`, KT), "soBen"), soToChuc: boNhomMoi(await xem(`/api/ledger/ben/${ORG}`, KT), "soToChuc"), soHdv: boNhomMoi(await xem(`/api/ledger/ben/pty-${HDV}`, KT), "soHdv"),
    soCuaDoiTac: await xem("/api/ledger/mine", DT), khoaThang: await xem("/api/ledger/ky", KT), coc: await xem("/api/ledger/coc", KT), yeuCauDieuChinh: await xem("/api/ledger/adjustment-requests", KT),
    phanDinh: await xem("/api/ledger/phan-dinh", KT), conThieu: await xem("/api/ledger/unpaid-summary", SUP),
  };
};
const caL5 = (ten: string, viec: (ghi: Ghi) => Promise<void>) => ca(ten, async (ghi) => { cheCuoiThang = true; await viec(ghi); }, { mau: mauL5, tep: MAU_L5, ghi: GHI_L5, chup: chupSo });
const CT = (w: W) => String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
const yeuCau = (w: W, id: string, them: Record<string, unknown>) => w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: id, lyDo: "Điều chỉnh theo biên bản đối soát", ...them } });
const duyetYeuCau = (w: W, id: string) => w.call("POST", `/api/ledger/adjustment-requests/${String(w.q("SELECT id FROM bil_adjustment_request WHERE order_id = ? AND kind_code = 'REQUEST' ORDER BY rowid DESC", id)[0].id)}/approve`, { as: KT2 });
const maDon = (w: W, id: string) => String(w.q("SELECT order_code AS m FROM orders WHERE id = ?", id)[0].m);
const traLai = (w: W, id: string, soTien: number, ben = BEN) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: ben, phanBo: [{ orderId: id, soTien }] } });

caL5("Sổ công nợ: một đối tác hai đơn (một đơn giữ tiền khách, một đơn nộp trước), chốt, Công ty trả, Hoàn thành", async (ghi) => {
  const w = await dung();
  const giu = await donB(w, {}, [dvHomNay()]);
  const nop = await donB(w, {}, [dvHomNay()]);
  await ghi(w, giu, "hai đơn đã xác nhận");
  await ghi(w, giu, "Kế toán ghi khách trả đối tác", await w.call("POST", `/api/orders/${giu}/payments`, { as: KT, body: { soTien: 300_000, hinhThuc: "OTHER", nguoiThu: "ben_dat" } }));
  await ghi(w, nop, "đơn kia nộp trước một phần", await ghiThay(w, nop, 400_000));
  await ghi(w, nop, "Kế toán xác nhận phần đầu", await xacNhanNop(w, nop));
  await ghi(w, nop, "Công ty trả lại khoản nộp trước", await traLai(w, nop, 1));
  await ghi(w, nop, "đơn kia nộp nốt", await ghiThay(w, nop, 597_500));
  await ghi(w, nop, "Kế toán xác nhận phần sau", await xacNhanNop(w, nop));
  await ghi(w, nop, "chốt", await buoc(w, nop, "delivered"));
  await ghi(w, nop, "Hoàn thành", await buoc(w, nop, "completed"));
  await ghi(w, giu, "huỷ đơn còn giữ tiền", await huy(w, giu));
});

caL5("khoá tháng: khoản nộp ghi ngày cuối tháng trước", async (ghi) => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  await ghi(w, id, "Kế toán ghi khách trả đối tác", await w.call("POST", `/api/orders/${id}/payments`, { as: KT, body: { soTien: 400_000, hinhThuc: "OTHER", nguoiThu: "ben_dat", ngayPhatSinh: CUOI_THANG_TRUOC } }));
  await ghi(w, id, "đối tác nộp phần giữ", await w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId: BEN, ngayPhatSinh: CUOI_THANG_TRUOC, phanBo: [{ orderId: id, soTien: 100_000 }] } }));
  await ghi(w, id, "nộp nốt", await ghiThay(w, id, 897_500));
  await ghi(w, id, "Kế toán xác nhận", await xacNhanNop(w, id));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered"));
  await ghi(w, id, "khoá tháng trước", await w.call("POST", `/api/ledger/ky/${CUOI_THANG_TRUOC.slice(0, 7)}/khoa`, { as: KT, body: {} }));
  await ghi(w, id, "Hoàn thành", await buoc(w, id, "completed"));
});

caL5("điều chỉnh sổ trước và sau bước chốt; sửa khoản thu sau chốt", async (ghi) => {
  const w = await dung();
  const id = await donB(w, { declaredDeposit: 500_000 }, [dvHomNay()]);
  await ghi(w, id, "nộp đủ", await ghiThay(w, id, 997_500));
  await ghi(w, id, "Kế toán xác nhận", await xacNhanNop(w, id));
  await ghi(w, id, "điều chỉnh hoa hồng trước chốt", await yeuCau(w, id, { benNo: BEN, benDuocNo: CT(w), soTien: 20_000, loaiDong: "HOA_HONG" }));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered"));
  await ghi(w, id, "yêu cầu giảm hoa hồng", await yeuCau(w, id, { benNo: BEN, benDuocNo: CT(w), soTien: 20_000, loaiDong: "HOA_HONG" }));
  await ghi(w, id, "duyệt", await duyetYeuCau(w, id));
  await ghi(w, id, "Hoàn thành khi đối tác còn nợ", await buoc(w, id, "completed"));
  await ghi(w, id, "đối tác nộp phần nợ thêm", await nopThang(w, id, 20_000));
  await ghi(w, id, "sửa khoản thu đã ghi", await w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: { orderId: id, cu: [khoanCuoi(w, id)], moi: [{ soTien: 550_000, hinhThuc: "CASH", nguoiThu: "ben_dat" }], lyDo: "Khách trả tiền mặt cho đối tác" } }));
  await ghi(w, id, "Hoàn thành", await buoc(w, id, "completed"));
});

caL5("chuyển cọc từ đơn huỷ sang đơn mới của đối tác, đơn mới chốt được", async (ghi) => {
  const w = await dung();
  const cu = await donB(w, {}, [dvHomNay()]);
  await ghi(w, cu, "Bán hàng thu tiền mặt", await thu(w, cu, SALES, 300_000, "toi"));
  const moi = await donB(w, {}, [dvHomNay()]);
  await ghi(w, cu, "huỷ", await w.call("POST", `/api/orders/${cu}/status`, { as: ADM, body: { status: "cancelled", lyDo: "SAI_THONG_TIN" } }));
  const d = await w.call("POST", `/api/orders/${cu}/coc/duyet`, { as: ADM, body: { loai: "chuyen", soTien: 300_000, lyDo: "Lập lại đơn cho khách", donNhan: maDon(w, moi) } });
  await ghi(w, cu, "duyệt chuyển", d);
  await ghi(w, moi, "chuyển", await w.call("POST", `/api/orders/${cu}/coc/chuyen`, { as: KT, body: { duyetId: d.json.duyetId, soTien: 300_000, ngayPhatSinh: HOM_NAY, nguoiGiu: { partyId: `pty-${SALES}` } } }));
  await ghi(w, cu, "đơn cũ sau khi chuyển");
  await ghi(w, moi, "nộp nốt", await ghiThay(w, moi, 697_500));
  await ghi(w, moi, "Kế toán xác nhận", await xacNhanNop(w, moi));
  await ghi(w, moi, "chốt khi tiền chuyển chưa về", await buoc(w, moi, "delivered"));
  await ghi(w, moi, "Bán hàng nộp", await nopThang(w, moi, 300_000, `pty-${SALES}`));
  await ghi(w, moi, "nộp nốt sau khi tiền chuyển đã về", await ghiThay(w, moi, 300_000));
  await ghi(w, moi, "chốt", await buoc(w, moi, "delivered"));
  await ghi(w, moi, "Hoàn thành", await buoc(w, moi, "completed"));
});

caL5("phân định trách nhiệm sau bước chốt", async (ghi) => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  await ghi(w, id, "nộp đủ", await ghiThay(w, id, 997_500));
  await ghi(w, id, "Kế toán xác nhận", await xacNhanNop(w, id));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered"));
  const q = await w.call("POST", "/api/ledger/phan-dinh", { as: KT, body: { orderId: id, soTien: 100_000, lyDo: "Khách phản ánh hướng dẫn viên đón trễ" } });
  await ghi(w, id, "đề nghị", q);
  const r = await w.call("POST", `/api/ledger/phan-dinh/${q.json.id}/quyet`, { as: ADM, body: { soTien: 100_000, truongHop: "T6", benChiuPartyId: `pty-${HDV}`, coTienRa: true, lyDo: "Đã nghe hai bên, hướng dẫn viên nhận lỗi" } });
  await ghi(w, id, "phân định", r);
  await ghi(w, id, "ghi", await w.call("POST", `/api/ledger/phan-dinh/${r.json.id}/ghi`, { as: KT, body: { hinhThuc: "CASH", nguoiTra: "cong_ty" } }));
  await ghi(w, id, "Hoàn thành", await buoc(w, id, "completed"));
});

caL5("cửa «Còn vé»: đơn của đối tác chờ duyệt, xác nhận, chốt, bấm lại sau chốt và sau Hoàn thành", async (ghi) => {
  const w = await dung();
  const luc = new Date(Date.now() - 1000).toISOString();
  w.sqlite.prepare("INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) VALUES ('co', 'SERVICE', 'ZC1', 1, ?, ?, ?)").run(luc, luc, luc);
  const id = (await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, declaredDeposit: 500_000 }, [dvHomNay()]) })).json.order.id as string;
  await ghi(w, id, "gửi xác nhận", await w.call("POST", `/api/orders/${id}/gui-xac-nhan`, { as: SALES, body: {} }));
  const xem = (await w.call("GET", `/api/orders/${id}`, { as: ADM })).json;
  const conVe = () => w.call("POST", `/api/orders/${id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: xem.xacNhan.yeuCau.id, updatedAt: xem.order.updatedAt } });
  await ghi(w, id, "Còn vé", await conVe());
  await ghi(w, id, "nộp đủ", await ghiThay(w, id, 997_500));
  await ghi(w, id, "Kế toán xác nhận", await xacNhanNop(w, id));
  await ghi(w, id, "chốt", await buoc(w, id, "delivered"));
  await ghi(w, id, "Còn vé sau chốt", await conVe());
  await ghi(w, id, "Hoàn thành", await buoc(w, id, "completed"));
  await ghi(w, id, "Còn vé sau Hoàn thành", await conVe());
});
