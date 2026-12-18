// ADR-0238 Phần 2, Task 2 Bước 2 — ĐIỀU KIỆN CHẶN «XOÁ» HỒ SƠ VÀ TÀI KHOẢN trên khung thử thật (tests/audit/harness.mjs: router + mọi module trên SQLite dựng từ migrations).
// Gọi thẳng bốn hàm ghép ở gốc lắp ráp (src/index.ts: vuongXoaHoSo / cauGacXoaHoSo / vuongXoaTaiKhoan / cauGacXoaTaiKhoan — route Xoá là Task 3). Mỗi ca kiểm HAI phía: danh sách
// còn vướng (câu đọc) và lô câu gác (chạy trên cùng dữ liệu: vướng ⇒ lô ném đúng dấu, không vướng ⇒ lô qua). Trạng thái «đã xoá» gieo thẳng như lô Xoá sẽ làm (khuôn
// tests/audit/thung-rac-ho-so-khung.mjs). Định nghĩa: kế hoạch 2026-12-03 mục «Quyết định»; ruling 6 của sổ điều phối. Tên, số điện thoại là dữ liệu GIẢ.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { app } from "../tests/audit/harness.mjs";
import { A, ACC, ADM, B, PARTNER, SUP, inDays, lap, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { loaiVuongXoa, type MaVuongXoa, type VuongXoa } from "./shared/thung-rac-ho-so.ts";

type W = ReturnType<typeof setup>;
const AT = "2026-11-01T00:00:00.000Z";
const LY_DO_HUY = "KHACH_DOI_Y";

/** Mã hồ sơ thử đúng dạng PARTY_ID_RE (bên đặt chỉ nhận mã dạng này). */
const pid = (n: number): string => `0e238222-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Hồ sơ cá nhân không tài khoản (dùng làm bên đặt). */
function hoSo(w: W, id: string, ten = "Khách Thử Xoá"): string {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, ten, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'CUSTOMER', '2026-01-01', ?, ?)").run(`r-${id}`, id, AT, AT);
  return id;
}
const vuongHs = async (w: W, id: string): Promise<VuongXoa[]> => app.vuongXoaHoSo(w.env.DB, id);
const vuongTk = async (w: W, id: string): Promise<VuongXoa[]> => app.vuongXoaTaiKhoan(w.env.DB, id);
/** Chạy lô câu gác (như đầu lô Xoá): qua ⇒ null; ném ⇒ mã của dấu (lỗi lạ thì ném tiếp). */
async function chayGac(cau: unknown[], w: W): Promise<MaVuongXoa | null> {
  try {
    await w.env.DB.batch(cau);
    return null;
  } catch (e) {
    const ma = loaiVuongXoa(e);
    if (ma === null) throw e;
    return ma;
  }
}
/** Mã hồ sơ gắn tài khoản như route Xoá đọc (getStaffAccount) rồi truyền vào câu gác (đợt sửa cuối Task 7b mục 10). */
const hoSoCuaTk = (w: W, id: string): string | null => (w.q("SELECT party_id AS p FROM staff WHERE id = ?", id)[0] as { p: string | null } | undefined)?.p ?? null;
const cauGacTk = (w: W, id: string) => app.cauGacXoaTaiKhoan(w.env.DB, id, hoSoCuaTk(w, id));
const gacHs = async (w: W, id: string) => chayGac(await app.cauGacXoaHoSo(w.env.DB, id), w);
const gacTk = async (w: W, id: string) => chayGac(await cauGacTk(w, id), w);
/**
 * Hai phía cùng kết quả trên CÙNG dữ liệu (bài so đôi phần chạy — phần chữ ở src/thung-rac-ho-so-cau-gac.test.ts): danh sách mã còn vướng = `mong`; chạy RIÊNG TỪNG câu gác thì đúng các câu
 * của `mong` ném, mỗi câu một dấu (không thừa, không thiếu); cả lô câu gác ném khi `mong` khác rỗng, qua khi rỗng.
 */
async function kiem(w: W, loai: "hs" | "tk", id: string, mong: MaVuongXoa[], viec: string) {
  const v = loai === "hs" ? await vuongHs(w, id) : await vuongTk(w, id);
  assert.deepEqual(v.map((x) => x.ma), mong, `${viec}: câu đọc`);
  const cau = loai === "hs" ? await app.cauGacXoaHoSo(w.env.DB, id) : await cauGacTk(w, id);
  const nem: MaVuongXoa[] = [];
  for (const c of cau) {
    const m = await chayGac([c], w);
    if (m !== null) nem.push(m);
  }
  assert.deepEqual([...nem].sort(), [...mong].sort(), `${viec}: từng câu gác`);
  const g = loai === "hs" ? await gacHs(w, id) : await gacTk(w, id);
  if (mong.length === 0) assert.equal(g, null, `${viec}: cả lô câu gác phải qua`);
  else assert.ok(g !== null && mong.includes(g), `${viec}: cả lô câu gác phải ném một trong ${mong.join(", ")} (được ${g})`);
}
const soCua = (v: VuongXoa[], ma: MaVuongXoa): number => Number(/\d+/.exec(v.find((x) => x.ma === ma)?.cau ?? "")?.[0] ?? 0);
/** Đưa đơn vào Thùng rác như lô Xoá đơn của Phần 1 (dòng mở). */
const xoaDon = (w: W, orderId: string) =>
  w.sqlite.prepare("INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 'thử', ?, ?, ?, ?)")
    .run(crypto.randomUUID(), orderId, AT, ADM, AT, ADM, AT, ADM);
const huyDon = async (w: W, id: string) => assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: LY_DO_HUY } })).status, 200);
const xacNhan = async (w: W, id: string, as = A) => assert.equal((await w.xacNhanDon(id, as)).status, 200);

test("đơn gắn với hồ sơ: đơn nháp / đã xác nhận / đã HUỶ đều tính (đơn huỷ CÓ tính); đơn ĐÃ XOÁ không tính; câu nêu số đơn", async () => {
  const w = setup();
  const k = hoSo(w, pid(1));
  await kiem(w, "hs", k, [], "chưa có đơn");
  const d1 = await lap(w, A, [svc("ZB1", inDays(3))], { bookerPartyId: k });
  const d2 = await lap(w, A, [svc("ZB1", inDays(4))], { bookerPartyId: k });
  await xacNhan(w, d2.id);
  await kiem(w, "hs", k, ["don_chua_xoa"], "nháp + đã xác nhận");
  assert.equal(soCua(await vuongHs(w, k), "don_chua_xoa"), 2, "câu nêu đúng số đơn");
  await huyDon(w, d2.id);
  assert.equal(soCua(await vuongHs(w, k), "don_chua_xoa"), 2, "đơn đã huỷ vẫn tính");
  xoaDon(w, d1.id);
  xoaDon(w, d2.id);
  await kiem(w, "hs", k, [], "mọi đơn đã xoá ⇒ không vướng");
});

test("việc dở của tài khoản (người LẬP): nháp, đã xác nhận chưa giao tính; đơn HUỶ không tính; đơn đã xoá không tính; người khác không vướng", async () => {
  const w = setup();
  await kiem(w, "tk", A, [], "chưa lập đơn nào");
  const nhap = await lap(w, A, [svc("ZB1", inDays(3))]);
  const xn = await lap(w, A, [svc("ZB1", inDays(4))]);
  await xacNhan(w, xn.id);
  // ADR-0276 Đ2 (đổi kỳ vọng 18/12/2026): A xác nhận thẳng đơn mình lập, không mời ai ⇒ A cũng là Bán hàng phụ trách của đơn đó, nên tài khoản vướng thêm «ban_hang_phu_trach»
  // (trước ADR-0276 đơn vừa xác nhận chưa có ai phụ trách, chỉ vướng «don_dang_lam»). Đơn huỷ thì cả hai việc dở cùng hết.
  await kiem(w, "tk", A, ["don_dang_lam", "ban_hang_phu_trach"], "nháp + đã xác nhận");
  assert.equal(soCua(await vuongTk(w, A), "don_dang_lam"), 2);
  await kiem(w, "tk", B, [], "Bán hàng khác không lập đơn nào");
  await huyDon(w, xn.id);
  assert.equal(soCua(await vuongTk(w, A), "don_dang_lam"), 1, "đơn huỷ không còn là việc dở");
  xoaDon(w, nhap.id);
  await kiem(w, "tk", A, [], "nháp đã xoá không tính");
});

test("đang phụ trách và Bán hàng phụ trách (theo hồ sơ của tài khoản): đơn chưa giao tính; đơn huỷ, đơn đã xoá không tính", async () => {
  const w = setup();
  const d = await lap(w, B, [svc("ZB1", inDays(3))]);
  await xacNhan(w, d.id, B);
  const moDong = (bang: "dsp_assignment" | "dsp_sales_owner", party: string, id: string) =>
    bang === "dsp_assignment"
      ? w.sqlite.prepare("INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, updated_at) VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, ?)").run(id, d.id, party, AT, AT, AT)
      : w.sqlite.prepare("INSERT INTO dsp_sales_owner (id, order_id, party_id, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, d.id, party, AT, AT, AT);
  w.sqlite.prepare("UPDATE dsp_assignment SET valid_to_at = ?, updated_at = ? WHERE order_id = ? AND valid_to_at IS NULL").run(AT, AT, d.id);
  // ADR-0276 Đ2: B xác nhận thẳng đơn mình lập ⇒ lô xác nhận đã mở ô Bán hàng cho B (từ lúc xác nhận) — khép nó bằng giờ hiện tại (AT đứng trước lúc mở, CHECK của bảng từ chối).
  { const luc = new Date().toISOString(); w.sqlite.prepare("UPDATE dsp_sales_owner SET valid_to_at = ?, updated_at = ? WHERE order_id = ? AND valid_to_at IS NULL").run(luc, luc, d.id); }
  moDong("dsp_assignment", `pty-${A}`, "pt-a");
  moDong("dsp_sales_owner", `pty-${A}`, "bh-a");
  await kiem(w, "tk", A, ["don_dang_phu_trach", "ban_hang_phu_trach"], "A phụ trách + Bán hàng phụ trách đơn chưa giao");
  await kiem(w, "hs", `pty-${A}`, ["don_dang_phu_trach", "ban_hang_phu_trach"], "cùng điều kiện theo hồ sơ");
  xoaDon(w, d.id);
  await kiem(w, "tk", A, [], "đơn đã xoá không tính");
  const d2 = await lap(w, B, [svc("ZB1", inDays(5))]);
  await xacNhan(w, d2.id, B);
  w.sqlite.prepare("UPDATE dsp_assignment SET valid_to_at = ?, updated_at = ? WHERE order_id = ? AND valid_to_at IS NULL").run(AT, AT, d2.id);
  w.sqlite.prepare("INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, updated_at) VALUES ('pt-a2', ?, 'HANDLE', ?, 'PENDING', ?, ?, ?)").run(d2.id, `pty-${A}`, AT, AT, AT);
  await kiem(w, "tk", A, ["don_dang_phu_trach"], "đơn mới");
  await huyDon(w, d2.id);
  await kiem(w, "tk", A, [], "đơn huỷ không tính ở việc dở");
});

test("chuyến chưa kết thúc (lái) và xe đang dùng (chủ xe là nhà xe) chặn; xe ngừng dùng thì không", async () => {
  const w = setup();
  const congTy = (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
  const taiXe = hoSo(w, pid(2), "Tài Xế Thử");
  const ngay = inDays(2);
  const bd = Date.parse(`${ngay}T08:00:00+07:00`);
  const xe = (id: string, chu: string) =>
    w.sqlite.prepare(`INSERT INTO vc_vehicle (id, plate_number, plate_key, name, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at)
      VALUES (?, ?, ?, 'Xe thử', 15, ?, 'active', '2026-01-01', ?, ?)`).run(id, `79B${id.slice(-5)}`, `79B${id.slice(-5)}`, chu, AT, AT);
  xe("xe-cong-ty-00001", congTy);
  w.sqlite.prepare(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, last_cmd_id, created_at, updated_at)
    VALUES ('tr-xoa-1', 'CX-XOA-1', 'xe-cong-ty-00001', ?, ?, ?, ?, ?, 30, ?, ?, ?)`).run(congTy, ngay, bd, bd + 7200e3, bd, crypto.randomUUID(), AT, AT);
  w.sqlite.prepare("INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES ('dr-xoa-1', 'tr-xoa-1', ?, ?, ?, ?)").run(taiXe, AT, AT, AT);
  await kiem(w, "hs", taiXe, ["chuyen_chua_xong"], "đang lái chuyến PLANNED");
  // Nhà xe đối tác đứng tên một xe đang dùng.
  const nhaXe = pid(3);
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Nhà Xe Thử', 1, ?, ?)").run(nhaXe, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES (?, 'Nhà Xe Thử', ?, ?)").run(nhaXe, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-nx', ?, 'CARRIER', '2026-01-01', ?, ?)").run(nhaXe, AT, AT);
  xe("xe-nha-xe-000002", nhaXe);
  await kiem(w, "hs", nhaXe, ["xe_dang_dung"], "đứng tên xe đang dùng");
  w.sqlite.prepare("UPDATE vc_vehicle SET status = 'retired', valid_to_date = '2026-06-30', updated_at = ? WHERE id = 'xe-nha-xe-000002'").run(AT);
  await kiem(w, "hs", nhaXe, [], "xe đã ngừng dùng");
});

test("tập hồ sơ: hồ sơ phụ đã gộp còn một đơn ĐÃ GIAO ⇒ hồ sơ chính không xoá được", async () => {
  const w = setup();
  // ADR-0250 (bản 3) — dữ liệu: hồ sơ khách CUSTOMER đứng tên đơn được gắn loại «Khách lẻ» (LD_MUA_MOI) ⇒ đơn đối tác, «Khách đã trả đủ» cần mức của cấp người mua mới ⇒ gieo cấp đó.
  w.gieoCapNguoiMuaMoi();
  const chinh = hoSo(w, pid(4), "Khách Chính");
  const phu = hoSo(w, pid(5), "Khách Phụ");
  const d = await lap(w, A, [svc("ZB1", inDays(0))], { bookerPartyId: phu });
  await xacNhan(w, d.id);
  assert.equal((await w.call("POST", `/api/orders/${d.id}/payments`, { as: A, body: { soTien: 600_000, hinhThuc: "CASH", nguoiThu: "toi" } })).status, 201);
  const giao = await w.call("POST", `/api/orders/${d.id}/delivered`, { as: ADM, body: {} });
  assert.equal(giao.status, 200, giao.text);
  await kiem(w, "hs", chinh, [], "trước khi gộp: hồ sơ chính không vướng");
  const gop = await w.call("POST", `/api/parties/${phu}/merge`, { as: ADM, body: { intoPartyId: chinh, xacNhan: "Khách Phụ" } });
  assert.equal(gop.status, 200, gop.text);
  assert.equal((w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", d.id)[0] as { b: string }).b, phu, "gộp không dời đơn đã giao");
  await kiem(w, "hs", chinh, ["don_chua_xoa"], "đơn đã giao của hồ sơ phụ tính vào tập");
});

test("câu gác bắt việc CHEN GIỮA lúc đọc và lúc ghi: dựng câu gác khi sạch, rồi lập đơn / gộp hồ sơ mới vào ⇒ lô ném đúng dấu", async () => {
  const w = setup();
  const k = hoSo(w, pid(6), "Khách Chen");
  assert.deepEqual(await vuongHs(w, k), []);
  const gac = await app.cauGacXoaHoSo(w.env.DB, k);
  await lap(w, A, [svc("ZB1", inDays(3))], { bookerPartyId: k });
  assert.equal(await chayGac(gac, w), "don_chua_xoa", "đơn chen vào sau lúc dựng câu gác");
  // Gộp chen giữa: tập đọc lúc dựng câu gác chỉ có hồ sơ chính.
  const chinh = hoSo(w, pid(7), "Chính Chen");
  const phu = hoSo(w, pid(8), "Phụ Chen");
  const gac2 = await app.cauGacXoaHoSo(w.env.DB, chinh);
  const gop = await w.call("POST", `/api/parties/${phu}/merge`, { as: ADM, body: { intoPartyId: chinh, xacNhan: "Phụ Chen" } });
  assert.equal(gop.status, 200, gop.text);
  assert.equal(await chayGac(gac2, w), "tap_ho_so_doi", "tập hồ sơ đổi giữa lúc đọc và lúc ghi");
  assert.equal(await gacHs(w, chinh), null, "dựng lại câu gác trên tập mới ⇒ qua");
  // Tài khoản: câu gác việc dở của người lập.
  const gac3 = await cauGacTk(w, B);
  await lap(w, B, [svc("ZB1", inDays(3))]);
  assert.equal(await chayGac(gac3, w), "don_dang_lam");
});

test("tài khoản chưa có hồ sơ (dữ liệu cũ): chỉ xét việc riêng của tài khoản; tài khoản không có ⇒ câu đọc ném (route trả 503 qua ctx)", async () => {
  const w = setup();
  w.sqlite.prepare("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('tk-khong-ho-so', '', '0907000099', 'x', 'sales', 1, ?, NULL)").run(AT);
  await kiem(w, "tk", "tk-khong-ho-so", [], "không hồ sơ, không việc");
  await assert.rejects(() => vuongTk(w, "khong-co-tai-khoan-nay"));
  // Câu gác không đọc lại tài khoản (nhận mã hồ sơ route đã đọc — mục 10); tài khoản không có thì route đã trả 404 từ trước.
});

// ---- Tiền và thoả thuận thương mại (billing, pricing) ---------------------------------------------------------------------------------------------------------
const homQuaVn = () => inDays(-1);
/** Hồ sơ mang một vai (nhà cung cấp, đại lý…) — không tài khoản. */
function hoSoVai(w: W, id: string, vai: string, ten: string): string {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(id, ten, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)").run(`r-${id}`, id, vai, AT, AT);
  return id;
}

test("số dư: xét MỌI cặp nợ — số dư giữa hai bên đều không phải công ty chủ ⇒ chặn cả hai bên; cặp về 0 ⇒ hết chặn", async () => {
  const w = setup();
  const x = hoSo(w, pid(11), "Bên X");
  const y = hoSo(w, pid(12), "Bên Y");
  const d = await lap(w, A, [svc("ZB1", inDays(3))]);
  // Dòng sổ thẳng (sổ chỉ thêm; loại «Hoa hồng» giữa hai bên đều không phải công ty chủ — đủ để thấy phép cộng theo CẶP, không phải đường nghiệp vụ thật).
  const dong = (id: string, no: string, duocNo: string) =>
    w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at) VALUES (?, 'ps-xy', ?, ?, 150000, 'HOA_HONG', ?, ?, ?)").run(id, no, duocNo, d.id, AT, AT);
  w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES ('ps-xy', 'SETTLEMENT', ?, '2026-11-01', ?, ?)").run(d.id, AT, AT);
  dong("ln-xy", x, y);
  const congTy = (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
  assert.notEqual(x, congTy);
  await kiem(w, "hs", x, ["so_du"], "bên nợ");
  await kiem(w, "hs", y, ["so_du"], "bên được nợ");
  dong("ln-yx", y, x);
  await kiem(w, "hs", x, [], "dòng ngược chiều cùng số ⇒ số dư của cặp về 0");
  await kiem(w, "hs", y, [], "dòng ngược chiều cùng số ⇒ số dư của cặp về 0");
});

test("số dư tính cả dòng sổ của ĐƠN ĐÃ XOÁ (chủ C2; ADR-0165 Đ2 — xoá đơn không đổi số dư từng bên; Đ3 — lệnh sổ vẫn quyết toán được): còn dòng ⇒ chặn; quyết toán về 0 ⇒ hết chặn", async () => {
  const w = setup();
  const x = hoSo(w, pid(13), "Bên Nợ Đơn Đã Xoá");
  const y = hoSo(w, pid(14), "Bên Được Nợ");
  const d = await lap(w, A, [svc("ZB1", inDays(3))]);
  w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES ('ps-xoa', 'SETTLEMENT', ?, '2026-11-01', ?, ?)").run(d.id, AT, AT);
  const dong = (id: string, no: string, duocNo: string) =>
    w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at) VALUES (?, 'ps-xoa', ?, ?, 90000, 'HOA_HONG', ?, ?, ?)").run(id, no, duocNo, d.id, AT, AT);
  dong("ln-xoa-1", x, y);
  xoaDon(w, d.id);
  await kiem(w, "hs", x, ["so_du"], "đơn đã xoá vẫn còn dòng sổ chưa quyết toán");
  dong("ln-xoa-2", y, x); // quyết toán: dòng ngược chiều cùng số (sổ bil_* không bị trigger đơn đã xoá chặn — ADR-0165 Đ3)
  await kiem(w, "hs", x, [], "đã quyết toán về 0");
});

test("câu số dư đếm BÊN KIA khác nhau: hồ sơ chính và hồ sơ phụ đã gộp cùng nợ một bên ⇒ «với 1 bên»", async () => {
  const w = setup();
  const chinh = hoSo(w, pid(15), "Chính Nợ");
  const phu = hoSo(w, pid(16), "Phụ Nợ");
  const y = hoSo(w, pid(17), "Chủ Nợ Chung");
  const gop = await w.call("POST", `/api/parties/${phu}/merge`, { as: ADM, body: { intoPartyId: chinh, xacNhan: "Phụ Nợ" } });
  assert.equal(gop.status, 200, gop.text);
  const d = await lap(w, A, [svc("ZB1", inDays(3))]);
  w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES ('ps-chung', 'SETTLEMENT', ?, '2026-11-01', ?, ?)").run(d.id, AT, AT);
  for (const [id, no] of [["ln-c1", chinh], ["ln-c2", phu]] as const)
    w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at) VALUES (?, 'ps-chung', ?, ?, 50000, 'HOA_HONG', ?, ?, ?)").run(id, no, y, d.id, AT, AT);
  await kiem(w, "hs", chinh, ["so_du"], "tập nợ một bên");
  assert.equal(soCua(await vuongHs(w, chinh), "so_du"), 1, "một bên kia, không phải hai cặp");
});

test("Trả sau: đơn trả sau còn nợ chặn kể cả khi đơn ĐÃ XOÁ; hạn mức trả sau mở chặn tới khi «Đóng hạn mức»; câu gác bắt công nợ trả sau đổi giữa lúc đọc và lúc ghi", async () => {
  const w = setup();
  const DT = "0e238222-0000-4000-8000-00000000d701";
  const ben = `pty-${DT}`;
  const { seedStaff } = await import("../tests/audit/harness.mjs");
  const { SUP } = await import("../tests/audit/xac-nhan-khung.mjs");
  seedStaff(w.sqlite, { id: DT, phone: "0900000071", name: "Đại Lý Trả Sau", perms: ["PARTNER"] });
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: ben, hanMuc: 10_000_000, gioTra: 36, gioAnHan: 12, lyDo: "thử" } })).status, 201);
  await kiem(w, "hs", ben, ["han_muc_tra_sau"], "hạn mức mở");
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Trả Sau", customerPhone: "0912345678", bookerPartyId: ben, paymentTerm: "CREDIT", services: [svc("ZB1", inDays(2))] } });
  assert.equal(r.status, 201, r.text);
  await xacNhan(w, r.json.order.id);
  await kiem(w, "hs", ben, ["don_chua_xoa", "tra_sau_con_no", "han_muc_tra_sau"], "đơn trả sau còn sống còn nợ");
  const x = await w.call("POST", `/api/orders/${r.json.order.id}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn" } });
  assert.equal(x.status, 200, x.text);
  await kiem(w, "hs", ben, ["tra_sau_con_no", "han_muc_tra_sau"], "đơn đã xoá: không còn «đơn gắn», nợ trả sau vẫn tính (chủ C2)");
  await kiem(w, "tk", DT, ["tra_sau_con_no", "han_muc_tra_sau"], "tài khoản xét cả hồ sơ của nó");
  const gac = await app.cauGacXoaHoSo(w.env.DB, ben);
  assert.equal((await w.call("POST", `/api/tra-sau/han-muc/${ben}/ngung`, { as: SUP, body: {} })).status, 200, "Đóng hạn mức (đường thật)");
  await kiem(w, "hs", ben, ["tra_sau_con_no"], "đã đóng hạn mức");
  const nem = new Set<string>();
  for (const c of gac) { const m = await chayGac([c], w); if (m) nem.add(m); }
  assert.ok(nem.has("tra_sau_doi"), "câu gác dựng trước khi đóng hạn mức bắt phiên bản công nợ trả sau đã đổi");
  assert.equal(nem.has("han_muc_tra_sau"), false, "hạn mức đã đóng: câu gác hạn mức qua");
});

test("điều khoản nhà cung cấp còn hiệu lực ⇒ không xoá được; (đối chứng) bỏ qua điều kiện mà xoá thì xác nhận đơn của dịch vụ đó HỎNG; ngừng điều khoản bằng route thật rồi xoá ⇒ xác nhận đơn vẫn chạy", async () => {
  const w = setup();
  const { SUP } = await import("../tests/audit/xac-nhan-khung.mjs");
  const ncc = hoSoVai(w, pid(21), "SUPPLIER", "Nhà Cung Cấp Thử");
  const t = await w.call("POST", "/api/pricing/cung-ung", { as: SUP, body: { phamVi: "SERVICE", catalogCode: "ZB1", nguoiBanPartyId: ncc, tyLeMuaBp: 8000, tuNgay: "2026-01-01" } });
  assert.equal(t.status, 201, t.text);
  const termId = t.json.dong.id as string;
  await kiem(w, "hs", ncc, ["dieu_khoan_cung_ung"], "điều khoản đang hiệu lực");
  // Đối chứng (vì sao phải chặn): đặt thẳng dòng Thùng rác khi điều khoản còn mở ⇒ xác nhận đơn ZB1 của NGƯỜI KHÁC vấp trigger xoa_hs_ord_service_terms.
  const trashId = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)").run(trashId, ncc, AT, SUP, AT, SUP, AT, SUP);
  const hong = await lap(w, B, [svc("ZB1", inDays(3))]);
  const xnHong = await w.xacNhanDon(hong.id, B);
  assert.equal(xnHong.status, 410, "xác nhận đơn của người khác hỏng (410 «đã bị xoá») khi nhà cung cấp đã xoá mà điều khoản còn mở");
  assert.equal(xnHong.json?.error?.code, "da_xoa");
  w.sqlite.prepare("UPDATE pty_party_trash SET restored_at = ?, restored_by = ?, restore_reason = 'đối chứng', updated_at = ?, updated_by = ? WHERE id = ?").run(AT, SUP, AT, SUP, trashId);
  // Đường đúng: ngừng điều khoản (ngày cuối = hôm qua) ở màn «Nhà cung cấp» ⇒ hết vướng ⇒ xoá ⇒ xác nhận đơn ZB1 vẫn chạy, bên bán về công ty chủ.
  const dong = await w.call("POST", `/api/pricing/cung-ung/${termId}/dong`, { as: SUP, body: { denNgay: homQuaVn() } });
  assert.equal(dong.status, 200, dong.text);
  await kiem(w, "hs", ncc, [], "điều khoản đã ngừng (ngày cuối đã qua)");
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)").run(crypto.randomUUID(), ncc, AT, SUP, AT, SUP, AT, SUP);
  const tot = await lap(w, B, [svc("ZB1", inDays(4))]);
  const xn = await w.xacNhanDon(tot.id, B);
  assert.equal(xn.status, 200, xn.text);
  const congTy = (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
  assert.deepEqual(w.q("SELECT DISTINCT seller_party_id AS s FROM ord_service_terms WHERE order_id = ?", tot.id).map((x: any) => x.s), [congTy], "bên bán về công ty chủ");
});

test("mức hoa hồng riêng và cấp riêng: đang hiệu lực, SẮP ÁP đều chặn; đã huỷ hoặc ngày cuối đã qua thì không", async () => {
  const w = setup();
  const dl = hoSoVai(w, pid(31), "TRAVEL_AGENCY", "Đại Lý Thử");
  w.sqlite.prepare("INSERT INTO prc_rate_tier (code, name, name_key, active, created_at, updated_at) VALUES ('CAP-THU-XOA', 'Cấp thử xoá', 'cap thu xoa', 1, ?, ?)").run(AT, AT);
  const muc = (id: string, tu: string, den: string | null) =>
    w.sqlite.prepare("INSERT INTO prc_commission_rule (id, target_party_id, scope, kind, rate_bp, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, 'ALL', 'RATE', 500, ?, ?, ?, ?)").run(id, dl, tu, den, AT, AT);
  muc("muc-cu", "2026-01-01", "2026-02-01");
  w.sqlite.prepare("INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, updated_at) VALUES ('cap-cu', ?, 'CAP-THU-XOA', '2026-01-01', '2026-02-01', ?, ?)").run(dl, AT, AT);
  await kiem(w, "hs", dl, [], "chỉ còn dòng đã hết hạn");
  muc("muc-sap", inDays(10), null);
  w.sqlite.prepare("INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, created_at, updated_at) VALUES ('cap-sap', ?, 'CAP-THU-XOA', ?, ?, ?)").run(dl, inDays(10), AT, AT);
  await kiem(w, "hs", dl, ["muc_hoa_hong_rieng", "cap_rieng"], "mức riêng, cấp riêng sắp áp");
  w.sqlite.prepare("UPDATE prc_commission_rule SET voided_at = ?, voided_by = ?, updated_at = ? WHERE id = 'muc-sap'").run(AT, ADM, AT);
  w.sqlite.prepare("UPDATE prc_party_tier SET voided_at = ?, voided_by = ?, updated_at = ? WHERE id = 'cap-sap'").run(AT, ADM, AT);
  await kiem(w, "hs", dl, [], "đã huỷ");
  muc("muc-nay", "2026-03-01", null);
  await kiem(w, "hs", dl, ["muc_hoa_hong_rieng"], "đang hiệu lực, chưa có ngày cuối");
  w.sqlite.prepare("UPDATE prc_commission_rule SET valid_to_date = ?, updated_at = ? WHERE id = 'muc-nay'").run(inDays(0), AT);
  await kiem(w, "hs", dl, ["muc_hoa_hong_rieng"], "ngày cuối là hôm nay: vẫn còn hiệu lực hôm nay");
});

// ---- Quan hệ, tổ chức, phiếu đăng ký, yêu cầu hỗ trợ, Toàn quyền / quản trị viên cuối (parties, dang-ky, feedback, staff) ---------------------------------------
/** Đặt hồ sơ vào Thùng rác như lô Xoá (chèn thẳng — route Xoá là Task 3). */
const vaoThungRac = (w: W, partyId: string, nguon: "HO_SO" | "TAI_KHOAN" = "HO_SO") =>
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), partyId, nguon, AT, ADM, AT, ADM, AT, ADM);
const khoiPhucHoSo = (w: W, partyId: string) =>
  w.sqlite.prepare("UPDATE pty_party_trash SET restored_at = ?, restored_by = ?, restore_reason = 'đối chứng', updated_at = ?, updated_by = ? WHERE party_id = ? AND restored_at IS NULL").run(AT, ADM, AT, ADM, partyId);
const quanHe = (w: W, id: string, tu: string, den: string, loai: string) =>
  w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-01-01', ?, ?)").run(id, tu, den, loai, AT, AT);
const LY_DO_TC = "THEO_YEU_CAU_TO_CHUC";

test("ruling 6 (a): còn quan hệ mở với hồ sơ còn sống ⇒ chặn cả hai đầu; người quản lý duy nhất của tổ chức đang mở ⇒ chặn; quan hệ với hồ sơ ĐÃ XOÁ không tính", async () => {
  const w = setup();
  const org = hoSoVai(w, pid(41), "TRAVEL_AGENCY", "Tổ Chức Thử");
  const ql = hoSo(w, pid(42), "Người Quản Lý");
  const tv = hoSo(w, pid(43), "Thành Viên Xoá");
  quanHe(w, "qh-ql", ql, org, "MANAGER_OF");
  quanHe(w, "qh-tv", tv, org, "MEMBER_OF");
  await kiem(w, "hs", tv, ["quan_he_mo"], "thành viên của tổ chức còn sống");
  await kiem(w, "hs", ql, ["quan_ly_to_chuc"], "người quản lý duy nhất của tổ chức đang mở");
  await kiem(w, "hs", org, ["quan_he_mo"], "tổ chức còn thành viên, người quản lý");
  assert.equal(soCua(await vuongHs(w, org), "quan_he_mo"), 2);
  // Đầu kia đã ở Thùng rác ⇒ không tính (hai bản ghi đã xoá trỏ nhau không làm hỏng việc của ai).
  const khac = hoSo(w, pid(44), "Người Giới Thiệu Đã Xoá");
  const nguoi = hoSo(w, pid(45), "Người Được Giới Thiệu");
  quanHe(w, "qh-gt", nguoi, khac, "REFERRED_BY");
  await kiem(w, "hs", nguoi, ["quan_he_mo"], "người giới thiệu còn sống");
  vaoThungRac(w, khac);
  await kiem(w, "hs", nguoi, [], "người giới thiệu đã ở Thùng rác");
});

test("ruling 6 (b): đóng quan hệ bằng route thật rồi xoá ⇒ tổ chức còn sống gỡ người quản lý, đóng thành viên khác bình thường; (đối chứng) xoá khi quan hệ còn mở thì tổ chức kẹt", async () => {
  const w = setup();
  const org = hoSoVai(w, pid(51), "TRAVEL_AGENCY", "Tổ Chức Sống");
  const ql = hoSo(w, pid(52), "Quản Lý Tổ Chức");
  const tv = hoSo(w, pid(53), "Thành Viên Sẽ Xoá");
  const tv2 = hoSo(w, pid(54), "Thành Viên Khác");
  quanHe(w, "qh-ql2", ql, org, "MANAGER_OF");
  quanHe(w, "qh-tv2", tv, org, "MEMBER_OF");
  quanHe(w, "qh-tv3", tv2, org, "MEMBER_OF");
  const goTv = (p: string) => w.call("POST", `/api/parties/${org}/to-chuc/go-thanh-vien`, { as: ADM, body: { personPartyId: p, lyDo: LY_DO_TC } });
  // Đối chứng: bỏ qua điều kiện, đặt thành viên vào Thùng rác khi quan hệ còn mở ⇒ văn phòng không gỡ được thành viên đó (trigger 0198 khoá câu sửa quan hệ).
  vaoThungRac(w, tv);
  const ket = await goTv(tv);
  assert.notEqual(ket.status, 200, `đối chứng: gỡ thành viên đã xoá phải hỏng (${ket.status} ${ket.text.slice(0, 120)})`);
  khoiPhucHoSo(w, tv);
  // Đường đúng: Quản trị gỡ thành viên trước ⇒ hết vướng ⇒ xoá.
  assert.equal((await goTv(tv)).status, 200);
  await kiem(w, "hs", tv, [], "đã gỡ khỏi tổ chức");
  vaoThungRac(w, tv);
  // Tổ chức còn sống vẫn làm việc bình thường: gỡ thành viên khác, rồi gỡ người quản lý (không còn thành viên).
  const g2 = await goTv(tv2);
  assert.equal(g2.status, 200, g2.text);
  const gql = await w.call("POST", `/api/parties/${org}/to-chuc/go-nguoi-quan-ly`, { as: ADM, body: { lyDo: LY_DO_TC } });
  assert.equal(gql.status, 200, gql.text);
  await kiem(w, "hs", ql, [], "người quản lý đã được gỡ");
});

test("phiếu đăng ký: chỉ chặn ở trạng thái VĂN PHÒNG đóng được (chờ xác minh: Từ chối / Yêu cầu bổ sung; chờ duyệt: Duyệt / Từ chối / Trả về xác minh); đang điền, cần bổ sung (ở tay người đăng ký) và phiếu đã kết thúc không chặn", async () => {
  const w = setup();
  const p = hoSo(w, pid(61), "Người Có Phiếu");
  const dat = (st: string) => w.sqlite.prepare("UPDATE dk_registration SET status = ?, updated_at = ? WHERE id = 'DK_XOAHSABC'").run(st, AT);
  // Cột hồ sơ đặt thẳng ở mọi trạng thái (đường thật chỉ ghi khi «Đạt» sang CHỜ DUYỆT, «Trả về xác minh» xoá) — để thử RIÊNG phép lọc theo trạng thái.
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, match_kind, match_party_id, created_at, updated_at) VALUES ('DK_XOAHSABC', 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', 'EXISTING', ?, ?, ?)").run(p, AT, AT);
  await kiem(w, "hs", p, [], "đang điền: phiếu ở tay người đăng ký");
  dat("CHO_XAC_MINH");
  await kiem(w, "hs", p, ["phieu_dang_ky"], "chờ xác minh: văn phòng Từ chối / Yêu cầu bổ sung được");
  dat("CAN_BO_SUNG");
  await kiem(w, "hs", p, [], "cần bổ sung: phiếu ở tay người đăng ký");
  dat("CHO_XAC_MINH");
  dat("CHO_DUYET");
  await kiem(w, "hs", p, ["phieu_dang_ky"], "chờ duyệt");
  assert.match((await vuongHs(w, p))[0]!.cau, /«Phiếu đăng ký đối tác»/);
  dat("DA_RUT");
  await kiem(w, "hs", p, [], "phiếu đã rút");
});

test("yêu cầu hỗ trợ đang giữ chưa xong ⇒ chặn tài khoản; đã xong thì không", async () => {
  const w = setup();
  const { SUP } = await import("../tests/audit/xac-nhan-khung.mjs");
  w.env.FEEDBACK_MAIL_FROM = "no-reply@tourdao.vn";
  w.env.EMAIL = { send: async () => {} };
  assert.ok([200, 201].includes((await w.call("PUT", `/api/feedback/admin/teams/fbk-team-ky-thuat/members/${A}`, { as: SUP, body: { role: "MEMBER" } })).status));
  const gui = await w.call("POST", "/api/feedback", { as: B, body: { kind: "QUESTION", title: "Hỏi thử", body: "Nhờ xem giúp", clientRequestId: crypto.randomUUID() } });
  assert.ok([200, 201].includes(gui.status), gui.text);
  const phieu = gui.json.id ?? gui.json.ticket?.id;
  assert.equal((await w.call("PATCH", `/api/feedback/${phieu}`, { as: SUP, body: { assigneeId: A, status: "ACK" } })).status, 200);
  await kiem(w, "tk", A, ["phieu_ho_tro"], "đang giữ yêu cầu đã tiếp nhận");
  assert.equal((await w.call("PATCH", `/api/feedback/${phieu}`, { as: SUP, body: { status: "DONE" } })).status, 200);
  await kiem(w, "tk", A, [], "yêu cầu đã xong");
});

test("Toàn quyền cuối: chặn khi tài khoản là Toàn quyền duy nhất đang hoạt động, không ở Thùng rác; Toàn quyền khác ngưng / ở Thùng rác không tính; tài khoản không phải Toàn quyền không bị chặn nhầm", async () => {
  const w = setup();
  const { SUP } = await import("../tests/audit/xac-nhan-khung.mjs");
  const { seedStaff } = await import("../tests/audit/harness.mjs");
  const { demToanQuyenConLai } = await import("./modules/staff/repository.ts");
  assert.equal(await demToanQuyenConLai(w.env.DB, SUP), 0);
  await kiem(w, "tk", SUP, ["toan_quyen_cuoi"], "Toàn quyền duy nhất");
  await kiem(w, "tk", B, [], "Bán hàng: không bị chặn nhầm dù chỉ có một Toàn quyền");
  const TQ2 = "0e238222-0000-4000-8000-0000000000a2";
  seedStaff(w.sqlite, { id: TQ2, phone: "0900000072", name: "Toàn Quyền Hai", perms: ["SUPER_ADMIN"] });
  assert.equal(await demToanQuyenConLai(w.env.DB, SUP), 1);
  await kiem(w, "tk", SUP, [], "còn Toàn quyền khác");
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(TQ2);
  assert.equal(await demToanQuyenConLai(w.env.DB, SUP), 0, "Toàn quyền khác đang ngưng không tính (v_stf_toan_quyen không lọc active)");
  w.sqlite.prepare("UPDATE staff SET active = 1 WHERE id = ?").run(TQ2);
  w.sqlite.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES ('tr-tq2', ?, ?, ?, ?, ?, ?, ?)").run(TQ2, AT, SUP, AT, SUP, AT, SUP);
  assert.equal(await demToanQuyenConLai(w.env.DB, SUP), 0, "Toàn quyền khác ở Thùng rác không tính (kể cả dữ liệu lệch còn active = 1)");
});

test("Trọng tâm soát 2: hai Toàn quyền xoá lẫn nhau cùng lúc ⇒ đúng một lô thắng, luôn còn một Toàn quyền đang hoạt động", async () => {
  const w = setup();
  const { SUP } = await import("../tests/audit/xac-nhan-khung.mjs");
  const { seedStaff } = await import("../tests/audit/harness.mjs");
  const TQ2 = "0e238222-0000-4000-8000-0000000000a3";
  seedStaff(w.sqlite, { id: TQ2, phone: "0900000073", name: "Toàn Quyền Ba", perms: ["SUPER_ADMIN"] });
  // Cả hai đọc lúc còn hai Toàn quyền: không vướng. Dựng hai lô (câu gác + dòng Thùng rác + ngưng) TRƯỚC khi lô nào chạy.
  assert.deepEqual(await vuongTk(w, SUP), []);
  assert.deepEqual(await vuongTk(w, TQ2), []);
  const lo = async (bi: string, nguoi: string) => [
    ...(await cauGacTk(w, bi)),
    w.env.DB.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), bi, AT, nguoi, AT, nguoi, AT, nguoi),
    w.env.DB.prepare("UPDATE staff SET active = 0 WHERE id = ?").bind(bi),
  ];
  const lo1 = await lo(SUP, TQ2);
  const lo2 = await lo(TQ2, SUP);
  assert.equal(await chayGac(lo1, w), null, "lô thứ nhất thắng");
  assert.equal(await chayGac(lo2, w), "toan_quyen_cuoi", "lô thứ hai vấp câu gác Toàn quyền cuối");
  assert.equal((w.q("SELECT count(*) AS n FROM staff s WHERE s.active = 1 AND EXISTS (SELECT 1 FROM v_stf_toan_quyen q WHERE q.staff_id = s.id)")[0] as { n: number }).n, 1);
});

test("quản trị viên cuối (OTHER_ADMIN, bất biến R-N1-5): chỉ chặn khi tài khoản bị xoá đang giữ ADMIN; xoá Kế toán không bị chặn nhầm", async () => {
  const w = setup();
  const { ACC } = await import("../tests/audit/xac-nhan-khung.mjs");
  const { seedStaff } = await import("../tests/audit/harness.mjs");
  await kiem(w, "tk", ADM, ["quan_tri_cuoi"], "quản trị viên duy nhất");
  await kiem(w, "tk", ACC, [], "Kế toán không giữ ADMIN");
  seedStaff(w.sqlite, { id: "0e238222-0000-4000-8000-0000000000a4", phone: "0900000074", name: "Quản Trị Hai", perms: ["ADMIN"] });
  await kiem(w, "tk", ADM, [], "còn quản trị viên khác");
});

test("tài khoản đổi hồ sơ gắn kèm giữa lúc đọc và lúc ghi ⇒ câu gác ném", async () => {
  const w = setup();
  const gac = await cauGacTk(w, B);
  const moi = hoSo(w, pid(71), "Hồ Sơ Mới Của B");
  w.sqlite.prepare("UPDATE staff SET party_id = ? WHERE id = ?").run(moi, B);
  const nem = new Set<string>();
  for (const c of gac) { const m = await chayGac([c], w); if (m) nem.add(m); }
  assert.deepEqual([...nem], ["ho_so_tai_khoan_doi"]);
});

test("đợt sửa cuối Task 7b mục 10 (soát Task 3, nhỏ 3): câu gác dựng theo ĐÚNG mã hồ sơ route đã đọc — hồ sơ gắn tài khoản đổi TRƯỚC lúc dựng câu gác ⇒ vẫn ném ho_so_tai_khoan_doi", async () => {
  const w = setup();
  const cu = (w.q("SELECT party_id AS p FROM staff WHERE id = ?", B)[0] as { p: string }).p; // mã hồ sơ route đọc (getStaffAccount) lúc đầu lệnh Xoá
  const moi = hoSo(w, pid(96), "Hồ Sơ Mới Của B");
  w.sqlite.prepare("UPDATE staff SET party_id = ? WHERE id = ?").run(moi, B); // đổi giữa lúc route đọc và lúc gốc lắp ráp dựng câu gác
  const gac = await app.cauGacXoaTaiKhoan(w.env.DB, B, cu);
  const nem = new Set<string>();
  for (const c of gac) { const m = await chayGac([c], w); if (m) nem.add(m); }
  assert.deepEqual([...nem], ["ho_so_tai_khoan_doi"], "câu gác so với mã hồ sơ route đã dùng (dòng Thùng rác hồ sơ của lô), không đọc lại mã mới");
});

test("Trọng tâm soát 4: phiếu xoá dữ liệu cá nhân đang chờ của hồ sơ KHÔNG chặn lệnh Xoá", async () => {
  const w = setup();
  w.sqlite.prepare("INSERT INTO pty_erasure_request (id, party_id, status, created_at, created_by, updated_at, updated_by) VALUES ('px-1', ?, 'CHO_XU_LY', ?, ?, ?, ?)").run(`pty-${A}`, AT, A, AT, A);
  await kiem(w, "tk", A, [], "phiếu xoá đang chờ");
  await kiem(w, "hs", `pty-${A}`, [], "phiếu xoá đang chờ (theo hồ sơ)");
});

test("Trọng tâm soát 1: tài khoản duyệt từ phiếu đăng ký, CHƯA kích hoạt — điều kiện Xoá không chặn nhầm (phiếu đã duyệt là phiếu kết thúc); xoá rồi đặt PIN kích hoạt ⇒ bị từ chối, không bật lại", async () => {
  const w = setup();
  const { seedStaff, SECRET } = await import("../tests/audit/harness.mjs");
  const { DK_COOKIE, khoaBam, taoPhienDangKy } = await import("./modules/dang-ky/phien.ts");
  const XM = "0e238222-0000-4000-8000-0000000000b1";
  const HR = "0e238222-0000-4000-8000-0000000000b2";
  seedStaff(w.sqlite, { id: XM, phone: "0900000081", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: HR, phone: "0900000082", name: "Nhân Sự", perms: ["HR"] });
  w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', 'x', '${AT}', 'x')`);
  // Phiếu đi xác minh + duyệt bằng ROUTE thật (khuôn src/modules/dang-ky/kich-hoat-route.test.ts) ⇒ tài khoản TẮT, phiếu ĐÃ DUYỆT, chưa kích hoạt.
  const id = "DK_XOATKCHO";
  const ident = `ident-${id}`;
  const email = "khach-xoa-tk@example.com";
  const sdt = "0912 777 001";
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(id, AT, AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(ident, id, email, "lien-he-xoa@example.com", AT, AT);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Chờ Kích Hoạt', '1990-05-06', '12 Đường Thử, Nha Trang', ?, ?, 'CCCD', '079 000 777 001', '079000777001', '2021-01-02', 'Cục thử', '2040-01-02', 'pol', ?, ?, ?)`)
    .run(`sub-${id}`, id, sdt, sdt.replace(/ /g, ""), AT, AT, AT);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(AT, id);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
  for (const m of ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD"]) assert.equal((await w.call("POST", `/api/dang-ky/phieu/${id}/ket-luan`, { as: XM, body: { phienBan: 1, muc: m, dat: true } })).status, 200, m);
  assert.equal((await w.call("POST", `/api/dang-ky/phieu/${id}/dat`, { as: XM, body: { phienBan: 1, hoSo: { kieu: "MOI" } } })).status, 200);
  const duyet = await w.call("POST", `/api/dang-ky/phieu/${id}/duyet`, { as: HR, body: { roleCode: "GUIDE_FREELANCE", phienBan: 1 } });
  assert.equal(duyet.status, 200, duyet.text);
  const tk = w.q("SELECT id, party_id, active FROM staff WHERE phone = ?", sdt.replace(/ /g, ""))[0] as { id: string; party_id: string; active: number };
  assert.equal(tk.active, 0, "chưa kích hoạt");
  await kiem(w, "tk", tk.id, [], "tài khoản chờ kích hoạt: không vướng");
  // Xoá như lô Xoá (Task 3): hai dòng Thùng rác; tài khoản vốn đã tắt.
  w.sqlite.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(crypto.randomUUID(), tk.id, AT, ADM, AT, ADM, AT, ADM);
  vaoThungRac(w, tk.party_id, "TAI_KHOAN");
  // Đặt PIN bằng route thật (cookie đăng ký + mã email mới, băm đúng như route xin mã).
  const maId = crypto.randomUUID();
  const emailKey = await khoaBam(SECRET, "email", email);
  w.sqlite.prepare("INSERT INTO dk_email_code (id, email_key, code_hash, expires_at, attempts, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)")
    .run(maId, emailKey, await khoaBam(SECRET, "ma", `${maId}:${emailKey}:482915`), new Date(Date.now() + 600_000).toISOString(), new Date().toISOString(), new Date().toISOString());
  const ck = `${DK_COOKIE}=${await taoPhienDangKy(SECRET, id, ident, Date.now())}`;
  const r = await w.call("POST", "/api/dang-ky/phieu/dat-pin", { body: { ma: "482915", pin: "246813" }, headers: { cookie: ck } });
  assert.notEqual(r.status, 200, r.text);
  assert.equal((w.q("SELECT active FROM staff WHERE id = ?", tk.id)[0] as { active: number }).active, 0, "không bật lại (trigger xoa_tk_khong_mo_lai, 0198)");
  // Câu trả lời (câu chung KHONG_CHO_KICH_HOAT, 409 activation_not_pending, mã email không bị tiêu) ghim ở bài «Trọng tâm soát 1» của src/thung-rac-ho-so.test.ts; bài này chỉ ghim phần
  // của Task 2 (không chặn nhầm, không bật lại).
});

test("ruling 12: người được mời Bán hàng (sales_invitee_party_id) KHÔNG thuộc «đơn gắn với hồ sơ» — chỉ chặn qua việc dở: đơn đã giao ⇒ xoá được; đơn đã huỷ ⇒ xoá được; đơn đang làm ⇒ chặn với câu việc dở", async () => {
  const w = setup();
  const moi = (id: string) => w.sqlite.prepare("UPDATE orders SET sales_invitee_party_id = ? WHERE id = ?").run(`pty-${B}`, id);
  // Đơn ĐÃ GIAO (khách đã trả đủ): cột người được mời còn giữ nhưng không chặn.
  const giao = await lap(w, A, [svc("ZB1", inDays(0))]);
  moi(giao.id);
  await xacNhan(w, giao.id);
  assert.equal((await w.call("POST", `/api/orders/${giao.id}/payments`, { as: A, body: { soTien: 600_000, hinhThuc: "CASH", nguoiThu: "toi" } })).status, 201);
  const g = await w.call("POST", `/api/orders/${giao.id}/delivered`, { as: ADM, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.equal((w.q("SELECT sales_invitee_party_id AS s FROM orders WHERE id = ?", giao.id)[0] as { s: string }).s, `pty-${B}`, "cột còn giữ sau khi giao");
  await kiem(w, "tk", B, [], "người được mời trên đơn đã giao");
  // Đơn ĐÃ HUỶ: không chặn.
  const huy = await lap(w, A, [svc("ZB1", inDays(3))]);
  moi(huy.id);
  await xacNhan(w, huy.id);
  await huyDon(w, huy.id);
  await kiem(w, "tk", B, [], "người được mời trên đơn đã huỷ");
  // Đơn ĐANG LÀM (nháp, rồi đã xác nhận chưa giao): chặn qua việc dở, câu nói rõ.
  const dang = await lap(w, A, [svc("ZB1", inDays(4))]);
  moi(dang.id);
  await kiem(w, "tk", B, ["ban_hang_duoc_moi"], "người được mời trên đơn nháp");
  await xacNhan(w, dang.id);
  await kiem(w, "hs", `pty-${B}`, ["ban_hang_duoc_moi"], "người được mời trên đơn đã xác nhận chưa giao (theo hồ sơ)");
  const cau = (await vuongTk(w, B)).find((v) => v.ma === "ban_hang_duoc_moi")!.cau;
  assert.match(cau, /được mời/);
  assert.match(cau, /chưa xong/);
  xoaDon(w, dang.id);
  await kiem(w, "tk", B, [], "đơn đang làm đã xoá");
});

// ---- Chụp bù (ruling 14 = hướng (a) của soát I1): route «Chụp bù» chép điều khoản theo NGÀY XÁC NHẬN đã qua (termsOn) ------------------------------------------------
/** Đơn đã xác nhận CHƯA có bản chụp (như đơn cũ trước bảng mức — khuôn src/chup-bu.test.ts): lập nháp bằng SQL rồi đổi sang xác nhận bằng SQL, không qua route. Khách lẻ. */
let soDonCu = 0;
function donChuaChup(w: W, ma: "ZA1" | "ZB1", xacNhanLuc: string): string {
  const id = `0e238333-0000-4000-8000-${String(++soDonCu).padStart(12, "0")}`;
  const gia = ma === "ZA1" ? 500_000 : 300_000;
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, booker_party_id, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', 'Khách Cũ', '0900000099', ?, ?, ?, NULL, ?, ?)`).run(id, `TD-CU-${soDonCu}`, A, gia, gia, gia, AT, AT);
  w.sqlite.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, 0, ?, 'Tour', 'perPax', 1, ?)").run(`${id}-s`, id, ma, inDays(5));
  w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, catalog_code, pax_code, description, quantity, unit_price, catalog_price, line_total)
    VALUES (?, ?, ?, ?, 'adult', 'Người lớn', 1, ?, ?, ?)`).run(`${id}-i`, id, `${id}-s`, ma, gia, gia, gia);
  w.sqlite.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?").run(xacNhanLuc, AT, id);
  return id;
}
async function nhaCungCapDaNgung(w: W, n: number, tuNgay = "2026-01-01", ma: "ZA1" | "ZB1" = "ZB1"): Promise<string> {
  const { SUP } = await import("../tests/audit/xac-nhan-khung.mjs");
  const ncc = hoSoVai(w, pid(n), "SUPPLIER", `Nhà Cung Cấp ${n}`);
  const t = await w.call("POST", "/api/pricing/cung-ung", { as: SUP, body: { phamVi: "SERVICE", catalogCode: ma, nguoiBanPartyId: ncc, tyLeMuaBp: 8000, tuNgay } });
  assert.equal(t.status, 201, t.text);
  const dong = await w.call("POST", `/api/pricing/cung-ung/${t.json.dong.id}/dong`, { as: SUP, body: { denNgay: homQuaVn() } });
  assert.equal(dong.status, 200, dong.text);
  return ncc;
}

test("chụp bù: điều khoản nhà cung cấp đã kết thúc hôm qua + đơn đã xác nhận chưa chụp có ngày xác nhận trong thời hạn ⇒ chặn; (đối chứng) xoá bỏ qua điều kiện thì chụp bù hỏng; chụp bù rồi ⇒ hết chặn; chụp bù đơn của bên khác vẫn chạy", async () => {
  const w = setup();
  const { ACC } = await import("../tests/audit/xac-nhan-khung.mjs");
  const ncc = await nhaCungCapDaNgung(w, 81);
  await kiem(w, "hs", ncc, [], "điều khoản đã kết thúc, chưa có đơn chờ chụp bù");
  const trong = donChuaChup(w, "ZB1", "2026-10-10T03:00:00.000Z"); // trong thời hạn, đúng dịch vụ của điều khoản
  const khacDv = donChuaChup(w, "ZA1", "2026-10-11T03:00:00.000Z"); // trong thời hạn, dịch vụ khác (vẫn tính: điều kiện theo ngày, không chép lại cách chọn điều khoản của chupDon)
  const ngoai = donChuaChup(w, "ZB1", new Date().toISOString()); // xác nhận hôm nay — sau thời hạn
  await kiem(w, "hs", ncc, ["don_cho_chup_bu"], "có đơn chờ chụp bù trong thời hạn điều khoản");
  assert.equal(soCua(await vuongHs(w, ncc), "don_cho_chup_bu"), 2, "chỉ hai đơn có ngày xác nhận trong thời hạn");
  assert.match((await vuongHs(w, ncc))[0]!.cau, /«Chụp bù mức»/);
  const chupBu = (id: string) => w.call("POST", `/api/orders/${id}/chup-bu`, { as: ACC });
  // Đối chứng (vì sao chặn): đặt nhà cung cấp vào Thùng rác khi còn đơn chờ ⇒ chụp bù đơn đó (việc của Kế toán) hỏng.
  vaoThungRac(w, ncc);
  const hong = await chupBu(trong);
  assert.equal(hong.status, 410, `đối chứng: ${hong.status} ${hong.text.slice(0, 160)}`);
  khoiPhucHoSo(w, ncc);
  // Chụp bù đơn khác dịch vụ ⇒ bên bán là công ty chủ ⇒ đơn đó hết vướng.
  const r1 = await chupBu(khacDv);
  assert.equal(r1.status, 200, r1.text);
  assert.equal(soCua(await vuongHs(w, ncc), "don_cho_chup_bu"), 1);
  // Chụp bù đơn đúng dịch vụ ⇒ bản chụp ghi nhà cung cấp ⇒ đơn thành «đơn gắn với hồ sơ» (câu đó nói xoá đơn), không còn «chờ chụp bù».
  const r2 = await chupBu(trong);
  assert.equal(r2.status, 200, r2.text);
  assert.deepEqual(w.q("SELECT DISTINCT seller_party_id AS s FROM ord_service_terms WHERE order_id = ?", trong).map((x: any) => x.s), [ncc]);
  await kiem(w, "hs", ncc, ["don_chua_xoa"], "đơn đã chụp bù ghi nhà cung cấp");
  xoaDon(w, trong);
  await kiem(w, "hs", ncc, [], "hết vướng");
  // Xoá nhà cung cấp; chụp bù đơn của bên khác (ngày xác nhận ngoài thời hạn) vẫn chạy.
  vaoThungRac(w, ncc);
  const r3 = await chupBu(ngoai);
  assert.equal(r3.status, 200, r3.text);
  const congTy = (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
  assert.deepEqual(w.q("SELECT DISTINCT seller_party_id AS s FROM ord_service_terms WHERE order_id = ?", ngoai).map((x: any) => x.s), [congTy]);
});

test("chụp bù: câu gác bắt việc chen giữa — đơn chờ chụp bù mới trong thời hạn, và điều khoản mới của tập (kể cả đã kết thúc) thêm sau lúc dựng câu gác", async () => {
  const w = setup();
  const { SUP } = await import("../tests/audit/xac-nhan-khung.mjs");
  const ncc = await nhaCungCapDaNgung(w, 82);
  const gac = await app.cauGacXoaHoSo(w.env.DB, ncc);
  donChuaChup(w, "ZB1", "2026-10-10T03:00:00.000Z");
  const nem1 = new Set<string>();
  for (const c of gac) { const m = await chayGac([c], w); if (m) nem1.add(m); }
  assert.deepEqual([...nem1], ["don_cho_chup_bu"]);
  // Điều khoản mới (cả khoảng ngày đã qua) cho nhà cung cấp, thêm sau lúc dựng câu gác: «điều khoản còn hiệu lực» không thấy, câu gác thời hạn phải thấy.
  const ncc2 = await nhaCungCapDaNgung(w, 83, "2026-11-01", "ZA1"); // dịch vụ khác (hai điều khoản cùng dịch vụ không chồng ngày được); thời hạn không phủ đơn ở trên
  const gac2 = await app.cauGacXoaHoSo(w.env.DB, ncc2);
  const t = await w.call("POST", "/api/pricing/cung-ung", { as: SUP, body: { phamVi: "SERVICE", catalogCode: "ZA1", nguoiBanPartyId: ncc2, tyLeMuaBp: 7000, tuNgay: "2026-02-01", denNgay: "2026-02-10" } });
  assert.equal(t.status, 201, t.text);
  const nem2 = new Set<string>();
  for (const c of gac2) { const m = await chayGac([c], w); if (m) nem2.add(m); }
  assert.deepEqual([...nem2], ["dieu_khoan_doi"]);
});

// Ruling 16 của sổ điều phối (Task 5 vòng 2): (a) tổ chức còn lời mời ĐANG GIỮ CHỖ cho một phiếu đăng ký chưa xong (`GIU_CHO_PHIEU` — lô kết thúc phiếu bỏ giữ) ⇒ không xoá được: ba lệnh
// đóng phiếu (từ chối ở hai bước, người đăng ký rút) phải bỏ giữ được, nên tổ chức của lời mời không được vào Thùng rác trước; lời mời MỞ (chưa giữ) không chặn. (b) yêu cầu đổi người quản lý ĐANG
// MỞ (`pty_org_transfer_request`) chặn xoá cả tổ chức lẫn người được đề xuất, tới khi yêu cầu đóng (văn phòng giao người quản lý — lô giao đóng mọi yêu cầu đang mở của tổ chức).
test("ruling 16: lời mời đang giữ chỗ cho phiếu đăng ký chặn xoá tổ chức (lời mời mở thì không); yêu cầu đổi người quản lý đang mở chặn xoá tổ chức và người được đề xuất; đóng / bỏ giữ ⇒ hết chặn", async () => {
  const w = setup();
  const org = hoSoVai(w, pid(81), "TRAVEL_AGENCY", "Tổ Chức Lời Mời");
  const at = new Date().toISOString();
  const han = new Date(Date.now() + 7 * 86_400_000).toISOString();
  w.sqlite.prepare("INSERT INTO pty_org_invite (id, org_party_id, phone_key, code_hash, status, expires_at, created_at, updated_at) VALUES ('lm-r16', ?, '0912000816', 'bam-r16', 'MO', ?, ?, ?)").run(org, han, at, at);
  await kiem(w, "hs", org, [], "lời mời MỞ (chưa giữ chỗ) không chặn");
  w.sqlite.prepare("UPDATE pty_org_invite SET status = 'GIU_CHO_PHIEU', held_registration_id = 'DK_R16', updated_at = ? WHERE id = 'lm-r16'").run(at);
  await kiem(w, "hs", org, ["loi_moi_dang_giu"], "lời mời đang giữ chỗ cho phiếu chưa xong");
  assert.equal(soCua(await vuongHs(w, org), "loi_moi_dang_giu"), 1);
  w.sqlite.prepare("UPDATE pty_org_invite SET status = 'MO', held_registration_id = NULL, updated_at = ? WHERE id = 'lm-r16'").run(at);
  await kiem(w, "hs", org, [], "phiếu kết thúc đã bỏ giữ");
  // (b) yêu cầu đổi người quản lý đang mở.
  const org2 = hoSoVai(w, pid(82), "TRAVEL_AGENCY", "Tổ Chức Yêu Cầu");
  const deXuat = hoSo(w, pid(83), "Người Được Đề Xuất");
  w.sqlite.prepare("INSERT INTO pty_org_transfer_request (id, org_party_id, requested_by_staff_id, proposed_person_party_id, status, created_at, updated_at) VALUES ('yc-r16', ?, ?, ?, 'MO', ?, ?)")
    .run(org2, ADM, deXuat, at, at);
  await kiem(w, "hs", org2, ["yeu_cau_chuyen_mo"], "tổ chức còn yêu cầu đổi người quản lý đang mở");
  await kiem(w, "hs", deXuat, ["yeu_cau_chuyen_mo"], "người được đề xuất trong yêu cầu đang mở");
  w.sqlite.prepare("UPDATE pty_org_transfer_request SET status = 'DA_XU_LY', closed_at = ?, closed_by = ?, updated_at = ?, updated_by = ? WHERE id = 'yc-r16'").run(at, ADM, at, ADM);
  await kiem(w, "hs", org2, [], "yêu cầu đã đóng — tổ chức");
  await kiem(w, "hs", deXuat, [], "yêu cầu đã đóng — người được đề xuất");
});

// ---- Bài còn thiếu của Task 2 (soát Task 2, nhỏ 5; đợt sửa cuối Task 7b mục 3) -----------------------------------------------------------------------------
test("tập hồ sơ: hồ sơ PHỤ đã gộp còn quan hệ mở với hồ sơ còn sống, điều khoản nhà cung cấp còn hiệu lực, số dư ⇒ hồ sơ CHÍNH không xoá được — từng điều một", async () => {
  const w = setup();
  const chinh = hoSo(w, pid(91), "Chính Gộp Thử");
  const phu = hoSo(w, pid(92), "Phụ Gộp Thử");
  const ben = hoSo(w, pid(93), "Bên Còn Sống");
  // (1) Điều khoản nhà cung cấp còn hiệu lực của hồ sơ phụ (đặt khi hồ sơ phụ còn mang vai Nhà cung cấp — trigger prc_seller_not_supplier), rồi gộp: điều khoản vẫn trỏ hồ sơ phụ.
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-ncc-phu', ?, 'SUPPLIER', '2026-01-01', ?, ?)").run(phu, AT, AT);
  w.sqlite.prepare(`INSERT INTO prc_supply_term (id, scope, catalog_code, seller_party_id, supplier_party_id, cost_rate_bp, valid_from_date, created_at, updated_at)
    VALUES ('st-phu-gop', 'SERVICE', 'ZB1', ?, ?, 8000, '2026-01-01', ?, ?)`).run(phu, phu, AT, AT);
  await kiem(w, "hs", chinh, [], "trước khi gộp: điều khoản của hồ sơ khác không tính");
  const gop = await w.call("POST", `/api/parties/${phu}/merge`, { as: ADM, body: { intoPartyId: chinh, xacNhan: "Phụ Gộp Thử" } });
  assert.equal(gop.status, 200, gop.text);
  assert.equal((w.q("SELECT supplier_party_id AS s FROM prc_supply_term WHERE id = 'st-phu-gop'")[0] as { s: string }).s, phu, "gộp không dời điều khoản");
  await kiem(w, "hs", chinh, ["dieu_khoan_cung_ung"], "điều khoản nhà cung cấp của hồ sơ phụ còn hiệu lực");
  // (2) Quan hệ mở của hồ sơ phụ — chèn thẳng: lô gộp đóng mọi quan hệ của hồ sơ phụ (GOP_DONG_QUAN_HE), nên dạng này chỉ có ở dữ liệu cũ / sửa tay.
  quanHe(w, "qh-phu", phu, ben, "REFERRED_BY");
  await kiem(w, "hs", chinh, ["dieu_khoan_cung_ung", "quan_he_mo"], "quan hệ mở của hồ sơ phụ với hồ sơ còn sống");
  w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = '2026-06-30', updated_at = ? WHERE id = 'qh-phu'").run(AT);
  await kiem(w, "hs", chinh, ["dieu_khoan_cung_ung"], "quan hệ đã kết thúc");
  // (3) Số dư: hồ sơ phụ nợ một bên còn sống.
  const d = await lap(w, A, [svc("ZB1", inDays(3))]);
  w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES ('ps-phu-gop', 'SETTLEMENT', ?, '2026-11-01', ?, ?)").run(d.id, AT, AT);
  w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at) VALUES ('ln-phu-gop', 'ps-phu-gop', ?, ?, 70000, 'HOA_HONG', ?, ?, ?)")
    .run(phu, ben, d.id, AT, AT);
  await kiem(w, "hs", chinh, ["so_du", "dieu_khoan_cung_ung"], "số dư của hồ sơ phụ");
  assert.equal(soCua(await vuongHs(w, chinh), "so_du"), 1);
});

test("chuyến chưa kết thúc: người ĐI KÈM (suất CREW mở) và CHỦ XE của chuyến (nhà xe thuê) đều chặn, cả khi chuyến PLANNED lẫn RUNNING; chuyến kết thúc / suất đóng thì hết chặn", async () => {
  // Thế giới điều phối xe (tests/audit/dieu-phoi-khung.mjs): xuất bến / kết thúc bằng LỆNH THẬT (kiểm điều kiện xuất bến, cửa sổ giờ) — đồng hồ giả.
  const { setup: setupVc, batDongHo, nhaXeKhung, taiXeNhaXe, xeNhaXe, tienDo, SALES: BH_VC, ACC: KT_VC, NGAY } = await import("../tests/audit/dieu-phoi-khung.mjs");
  const tat = batDongHo();
  try {
    const w = setupVc();
    const nhaXe = nhaXeKhung(w, "Nhà Xe Thuê Thử");
    const taiXe = taiXeNhaXe(w, nhaXe);
    const xeNx = xeNhaXe(w, nhaXe, 16);
    const diKem = hoSo(w, pid(94), "Người Đi Kèm Thử");
    // Chuyến xe thuê cần giá trước khi xuất bến (THIEU_GIA): tuyến, cỡ xe, dòng giá bảng — khuôn src/thung-rac-ho-so-route-ghi-don.test.ts.
    const tuyen = (await w.call("POST", "/api/van-chuyen/tuyen", { as: KT_VC, body: { ten: "Tuyến thử đi kèm" } })).json.tuyen.find((t: any) => t.ten === "Tuyến thử đi kèm").ma as string;
    const coXe = (await w.call("POST", "/api/van-chuyen/co-xe", { as: KT_VC, body: { tuSoKhach: 10, denSoKhach: 16 } })).json.coXe.find((c: any) => c.tuSoKhach === 10 && c.dangDung).ma as string;
    const g = await w.call("POST", "/api/van-chuyen/bang-gia", { as: KT_VC, body: { requestId: crypto.randomUUID(), nhaXePartyId: nhaXe, tuyen, coXe, soTien: 1_200_000, tuNgay: "2027-03-01", denNgay: null, ghiChu: null, thayDongId: null } });
    assert.equal(g.status, 201, g.text);
    const r = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: crypto.randomUUID(), xeId: xeNx, taiXePartyId: taiXe, tuyen, batDau: { ngay: NGAY, gio: "12:30" }, ketThuc: { ngay: NGAY, gio: "15:00" } } });
    assert.equal(r.status, 201, r.text);
    const id = r.json.chuyen.id as string;
    // Suất ĐI KÈM mở (chèn thẳng như src/modules/van-chuyen/viec-xe-cua-nguoi.test.ts).
    w.sqlite.prepare("INSERT INTO vc_trip_allocation (id, trip_id, kind, crew_party_id, status, valid_from_at, created_at, updated_at) VALUES ('al-crew-1', ?, 'CREW', ?, 'WAITING', ?, ?, ?)")
      .run(id, diKem, AT, AT, AT);
    // Nhà xe là CHỦ XE của chuyến (carrier_party_id) — không lái, không đi kèm. Cùng lúc vướng «xe đang dùng» và quan hệ «Tài xế của» mở; số chuyến = 1 chứng minh vế chủ xe.
    const NHA_XE_MO = ["chuyen_chua_xong", "xe_dang_dung", "quan_he_mo"] as MaVuongXoa[];
    await kiem(w, "hs", diKem, ["chuyen_chua_xong"], "đi kèm chuyến PLANNED");
    await kiem(w, "hs", nhaXe, NHA_XE_MO, "chủ xe của chuyến PLANNED");
    assert.equal(soCua(await vuongHs(w, nhaXe), "chuyen_chua_xong"), 1);
    const xb = await tienDo(w, "van-phong", id, "xuat-ben");
    assert.equal(xb.status, 200, xb.text);
    assert.equal((w.q("SELECT status FROM vc_trip WHERE id = ?", id)[0] as { status: string }).status, "RUNNING");
    await kiem(w, "hs", diKem, ["chuyen_chua_xong"], "đi kèm chuyến RUNNING");
    await kiem(w, "hs", nhaXe, NHA_XE_MO, "chủ xe của chuyến RUNNING");
    const kt = await tienDo(w, "van-phong", id, "ket-thuc-gian-doan", { lyDo: "GIAN_DOAN_XE_HONG" });
    assert.equal(kt.status, 200, kt.text);
    await kiem(w, "hs", diKem, [], "chuyến đã kết thúc: người đi kèm hết vướng");
    await kiem(w, "hs", nhaXe, ["xe_dang_dung", "quan_he_mo"], "chuyến đã kết thúc: nhà xe chỉ còn xe đang dùng, quan hệ tài xế");
  } finally {
    tat();
  }
});

test("ruling 37(a): chi phí xe thuê CHƯA CHỐT — phí huỷ muộn ghi cho nhà xe CŨ của chuyến đã đổi sang xe công ty (khuôn 4.7) chặn Xoá nhà xe khi chuyến chưa kết thúc (lên kế hoạch, đang chạy); «Huỷ dòng» / huỷ chuyến (lô huỷ đảo phí) / chuyến kết thúc ⇒ hết chặn; phí ghi lại trên chuyến ĐÃ HUỶ không chặn; chủ xe hiện tại không tính hai lần", async () => {
  const { setup: setupVc, batDongHo, nhaXeKhung, taiXeNhaXe, xeNhaXe, xe: xeCongTy, tienDo, DRIVER, DRIVER2, SALES: BH_VC, ACC: KT_VC, NGAY } = await import("../tests/audit/dieu-phoi-khung.mjs");
  const tat = batDongHo();
  try {
    const w = setupVc();
    const nhaXe = nhaXeKhung(w, "Nhà Xe Phí Huỷ Thử");
    const taiXe = taiXeNhaXe(w, nhaXe);
    const xeNx = xeNhaXe(w, nhaXe, 16);
    const tuyen = (await w.call("POST", "/api/van-chuyen/tuyen", { as: KT_VC, body: { ten: "Tuyến thử phí huỷ" } })).json.tuyen.find((t: any) => t.ten === "Tuyến thử phí huỷ").ma as string;
    const coXe = (await w.call("POST", "/api/van-chuyen/co-xe", { as: KT_VC, body: { tuSoKhach: 10, denSoKhach: 16 } })).json.coXe.find((c: any) => c.tuSoKhach === 10 && c.dangDung).ma as string;
    const g = await w.call("POST", "/api/van-chuyen/bang-gia", { as: KT_VC, body: { requestId: crypto.randomUUID(), nhaXePartyId: nhaXe, tuyen, coXe, soTien: 1_200_000, tuNgay: "2027-03-01", denNgay: null, ghiChu: null, thayDongId: null } });
    assert.equal(g.status, 201, g.text);
    const version = async (id: string) => (await w.call("GET", `/api/van-chuyen/chuyen/${id}`, { as: BH_VC })).json.chuyen.version as number;
    /** Chuyến xe thuê của nhà xe (giá bảng chụp lúc xếp) rồi đổi sang XE CÔNG TY bằng lệnh thật (lô sửa đảo giá bảng). */
    const chuyenDoiXe = async (gio: [string, string], taiXeCty: string): Promise<string> => {
      const r = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: crypto.randomUUID(), xeId: xeNx, taiXePartyId: taiXe, tuyen, batDau: { ngay: NGAY, gio: gio[0] }, ketThuc: { ngay: NGAY, gio: gio[1] } } });
      assert.equal(r.status, 201, r.text);
      const id = r.json.chuyen.id as string;
      const s = await w.call("PUT", `/api/van-chuyen/chuyen/${id}`, { as: BH_VC, body: { version: await version(id), requestId: crypto.randomUUID(), xeId: xeCongTy(w, 16), taiXePartyId: `pty-${taiXeCty}` } });
      assert.equal(s.status, 200, s.text);
      return id;
    };
    const ghiCp = async (id: string, duoi: string, than: Record<string, unknown>) => {
      const pb = (await w.call("GET", `/api/van-chuyen/chuyen/${id}/chi-phi`, { as: KT_VC })).json.chiPhi.phienBanChiPhi as number;
      const r = await w.call("POST", `/api/van-chuyen/chuyen/${id}/chi-phi/${duoi}`, { as: KT_VC, body: { requestId: crypto.randomUUID(), phienBanChiPhi: pb, ...than } });
      assert.equal(r.status, 201, `${duoi}: ${r.text}`);
    };
    const PHI_HUY = { soTien: 300_000, lyDo: "CPX_HUY_MUON", ghiChu: "nhà xe đã điều xe tới bến" };
    const dongPhi = (id: string) => (w.q("SELECT id FROM vc_trip_cost_line WHERE trip_id = ? AND kind = 'ADJUSTMENT' ORDER BY rowid DESC LIMIT 1", id)[0] as { id: string }).id;
    // Nền của nhà xe: xe đang dùng và quan hệ «Tài xế của» mở (không tính chi phí).
    const NEN = ["xe_dang_dung", "quan_he_mo"] as MaVuongXoa[];
    const VUONG_PHI = ["xe_dang_dung", "chi_phi_chua_chot", "quan_he_mo"] as MaVuongXoa[];

    // (1) Chủ xe HIỆN TẠI của chuyến chưa chạy (giá bảng còn hiệu lực) — chỉ «chuyến chưa kết thúc», không tính hai lần.
    const r0 = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: crypto.randomUUID(), xeId: xeNx, taiXePartyId: taiXe, tuyen, batDau: { ngay: NGAY, gio: "08:00" }, ketThuc: { ngay: NGAY, gio: "09:00" } } });
    assert.equal(r0.status, 201, r0.text);
    await kiem(w, "hs", nhaXe, ["chuyen_chua_xong", ...NEN], "chủ xe hiện tại của chuyến chưa chạy");
    const vh0 = await w.call("POST", `/api/van-chuyen/chuyen/${r0.json.chuyen.id}/huy`, { as: BH_VC, body: { version: await version(r0.json.chuyen.id), requestId: crypto.randomUUID(), lyDo: "HUY_KHAC" } });
    assert.equal(vh0.status, 200, vh0.text);
    await kiem(w, "hs", nhaXe, NEN, "chuyến của chủ xe đã huỷ");

    // (2) Khuôn 4.7: đổi sang xe công ty (giá bảng bị đảo) ⇒ không vướng; ghi phí huỷ muộn cho nhà xe CŨ ⇒ vướng; «Huỷ dòng» ⇒ hết vướng.
    const c1 = await chuyenDoiXe(["16:00", "17:00"], DRIVER);
    await kiem(w, "hs", nhaXe, NEN, "đổi sang xe công ty: giá bảng đã đảo");
    await ghiCp(c1, "dieu-chinh", PHI_HUY);
    await kiem(w, "hs", nhaXe, VUONG_PHI, "phí huỷ muộn cho nhà xe cũ, chuyến lên kế hoạch");
    assert.equal(soCua(await vuongHs(w, nhaXe), "chi_phi_chua_chot"), 1, "câu nêu số chuyến");
    await ghiCp(c1, "dao", { dongId: dongPhi(c1), lyDo: "CPX_NHAP_SAI", ghiChu: null });
    await kiem(w, "hs", nhaXe, NEN, "«Huỷ dòng» phí huỷ muộn");

    // (3) Ghi lại phí rồi HUỶ chuyến: lô huỷ đảo mọi dòng còn hiệu lực (ADR-0095 Q5b) ⇒ hết vướng; Kế toán ghi lại phí trên chuyến ĐÃ HUỶ ⇒ không vướng (chuyến huỷ đã chốt —
    // không lô tự động nào đảo dòng của nó nữa; lệnh tay của Kế toán thuộc ruling 25 / T2).
    await ghiCp(c1, "dieu-chinh", PHI_HUY);
    await kiem(w, "hs", nhaXe, VUONG_PHI, "phí ghi lại, chuyến lên kế hoạch");
    const h = await w.call("POST", `/api/van-chuyen/chuyen/${c1}/huy`, { as: BH_VC, body: { version: await version(c1), requestId: crypto.randomUUID(), lyDo: "HUY_KHAC" } });
    assert.equal(h.status, 200, h.text);
    await kiem(w, "hs", nhaXe, NEN, "chuyến đã huỷ: lô huỷ đảo phí");
    await ghiCp(c1, "dieu-chinh", PHI_HUY);
    await kiem(w, "hs", nhaXe, NEN, "phí ghi lại trên chuyến ĐÃ HUỶ");

    // (4) Chuyến đổi sang xe công ty, có phí của nhà xe cũ, XUẤT BẾN (đang chạy) ⇒ vẫn vướng; kết thúc ⇒ hết vướng.
    const c2 = await chuyenDoiXe(["12:30", "15:00"], DRIVER2);
    await ghiCp(c2, "dieu-chinh", PHI_HUY);
    await kiem(w, "hs", nhaXe, VUONG_PHI, "phí của nhà xe cũ, chuyến lên kế hoạch");
    const xb = await tienDo(w, "van-phong", c2, "xuat-ben");
    assert.equal(xb.status, 200, xb.text);
    await kiem(w, "hs", nhaXe, VUONG_PHI, "phí của nhà xe cũ, chuyến ĐANG CHẠY");
    const kt = await tienDo(w, "van-phong", c2, "ket-thuc-gian-doan", { lyDo: "GIAN_DOAN_XE_HONG" });
    assert.equal(kt.status, 200, kt.text);
    await kiem(w, "hs", nhaXe, NEN, "chuyến đã kết thúc");
    // Tài xế của nhà xe không có dòng chi phí nào ⇒ không vướng chi phí (chỉ quan hệ «Tài xế của»).
    await kiem(w, "hs", taiXe, ["quan_he_mo"], "tài xế của nhà xe");
  } finally {
    tat();
  }
});

// ---- Khoản tiền ĐANG CHỜ trỏ hồ sơ (bổ sung ruling 38 — «lớp chặn khoản chờ»; soát Task 7b, nhỏ 5) ----------------------------------------------------------------------
// Lớp 1 của T2-A: không cho Xoá khi còn yêu cầu điều chỉnh chờ duyệt, khoản thu đã khai chưa xác nhận, khoản nộp chờ xác nhận trỏ tập hồ sơ — nếu không, khoản chờ của người đã xoá kẹt ở
// 410 (lớp 2) tới khi khôi phục. Mỗi loại: còn chờ ⇒ vướng (câu đọc + câu gác riêng, hàm `kiem`); lệnh thật đóng khoản chờ ⇒ hết vướng.
const congTyCua = (w: W): string => (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
const xoaTk = (w: W, id: string) => w.call("POST", `/api/staff/${id}/xoa`, { as: SUP, body: { lyDo: "Nhân viên nghỉ việc" } });
/** Đơn ĐÃ GIAO, khách trả đủ cho công ty (lệnh thật). */
async function donDaGiao(w: W): Promise<string> {
  const d = await lap(w, A, [svc("ZB1", inDays(0))]);
  await xacNhan(w, d.id);
  const tong = (w.q("SELECT total AS t FROM orders WHERE id = ?", d.id)[0] as { t: number }).t;
  assert.equal((await w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: tong, hinhThuc: "CASH", nguoiThu: "cong_ty" } })).status, 201);
  const g = await w.call("POST", `/api/orders/${d.id}/delivered`, { as: ADM, body: {} });
  assert.equal(g.status, 200, g.text);
  return d.id;
}
/** Đơn của đại lý (tài khoản Đối tác), trả trước, «Gửi đơn» ⇒ đã xác nhận; đại lý được hưởng hoa hồng theo vai (khuôn src/khoan-nop-dai-ly.test.ts). */
async function donDaiLy(w: W): Promise<string> {
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 100_000, tuNgay: "2026-01-01" } });
  assert.equal(m.status, 201, m.text);
  const r = await w.call("POST", "/api/orders", { as: PARTNER, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], paymentTerm: "PREPAID" } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: PARTNER, body: {} });
  assert.equal(g.status, 200, g.text);
  return id;
}
const nopVeCongTy = async (w: W, ben: string, orderId: string, so: number) => {
  const r = await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: ben, phanBo: [{ orderId, soTien: so }] } });
  assert.equal(r.status, 201, r.text);
};

test("bổ sung ruling 38 (a): yêu cầu điều chỉnh CHỜ DUYỆT có hồ sơ là bên nợ / bên được nợ ⇒ lệnh Xoá 409 nêu màn «Điều chỉnh công nợ»; từ chối (lệnh thật) ⇒ hết vướng, Xoá 200; duyệt ⇒ khoản thành số dư; yêu cầu quá hạn 7 ngày (không duyệt được nữa) không vướng", async () => {
  const dieuChinh = async (w: W, orderId: string, ben: string): Promise<string> => {
    const r = await w.call("POST", "/api/ledger/adjustments", {
      as: ACC, body: { loai: "dieu_chinh", loaiDong: "HOA_HONG", orderId, benNo: congTyCua(w), benDuocNo: ben, soTien: 100_000, lyDo: "Bổ sung hoa hồng còn thiếu của đơn" },
    });
    assert.equal(r.status, 201, r.text);
    return r.json.yeuCauId as string;
  };
  {
    const w = setup();
    const y = await dieuChinh(w, await donDaGiao(w), `pty-${B}`);
    await kiem(w, "tk", B, ["dieu_chinh_cho_duyet"], "yêu cầu chờ duyệt (bên được nợ)");
    await kiem(w, "hs", `pty-${B}`, ["dieu_chinh_cho_duyet"], "cùng điều kiện theo hồ sơ");
    const x1 = await xoaTk(w, B);
    assert.equal(x1.status, 409, x1.text);
    assert.deepEqual(x1.json.vuong.map((v: { ma: string }) => v.ma), ["dieu_chinh_cho_duyet"]);
    assert.match(x1.json.error.message, /«Điều chỉnh công nợ»/);
    const tc = await w.call("POST", `/api/ledger/adjustment-requests/${y}/reject`, { as: ADM, body: { lyDo: "Đơn này không có hoa hồng cho người này" } });
    assert.equal(tc.status, 201, tc.text);
    await kiem(w, "tk", B, [], "đã từ chối");
    const x2 = await xoaTk(w, B);
    assert.equal(x2.status, 200, `hết khoản chờ ⇒ xoá được: ${x2.text}`);
  }
  {
    const w = setup();
    const y = await dieuChinh(w, await donDaGiao(w), `pty-${B}`);
    const d = await w.call("POST", `/api/ledger/adjustment-requests/${y}/approve`, { as: ADM, body: {} });
    assert.equal(d.status, 201, d.text);
    await kiem(w, "tk", B, ["so_du"], "đã duyệt: hết chờ, thành khoản công ty nợ");
  }
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    const w = setup();
    await dieuChinh(w, await donDaGiao(w), `pty-${B}`);
    await kiem(w, "tk", B, ["dieu_chinh_cho_duyet"], "trong hạn 7 ngày");
    mock.timers.tick(8 * 86_400_000);
    await kiem(w, "tk", B, [], "quá hạn 7 ngày: không ai duyệt được nữa ⇒ không vướng");
  } finally {
    mock.timers.reset();
  }
});

test("bổ sung ruling 38 (b): khoản thu ĐÃ KHAI chờ Kế toán xác nhận (khách trả cho đại lý) có hồ sơ là người thu ⇒ vướng, kể cả khi Toàn quyền đã xoá đơn; «Bên kia đã nhận» (lệnh thật) ⇒ hết chờ, thành số dư; quyết toán ⇒ hết vướng", async () => {
  const w = setup();
  const ben = `pty-${PARTNER}`;
  const d = await donDaiLy(w);
  const t = await w.call("POST", `/api/orders/${d}/payments`, { as: ADM, body: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: "ben_dat" } });
  assert.equal(t.status, 201, t.text);
  const rid = String(w.q("SELECT r.id FROM bil_payment_receipt r JOIN bil_receipt_recon d ON d.receipt_id = r.id AND d.kind_code = 'DECLARED' WHERE r.order_id = ?", d)[0].id);
  xoaDon(w, d); // Toàn quyền xoá đơn có tiền (Phần 1) — đơn không còn chặn Xoá hồ sơ bên đặt
  await kiem(w, "hs", ben, ["khoan_thu_cho_xac_nhan"], "khách trả cho đại lý, chờ xác nhận");
  const c = await w.call("POST", `/api/ledger/counterparty-receipts/${rid}/confirm`, { as: ACC, body: {} });
  assert.equal(c.status, 200, c.text);
  await kiem(w, "hs", ben, ["so_du"], "đã xác nhận: đại lý đang giữ tiền");
  await nopVeCongTy(w, ben, d, 100_000);
  await kiem(w, "hs", ben, [], "đã quyết toán");
});

test("bổ sung ruling 38 (c): khoản nộp của đại lý CHỜ Kế toán xác nhận ⇒ vướng (kèm số dư tiền khách đã trả đại lý); xác nhận (lệnh thật) ⇒ hết chờ; quyết toán phần còn giữ ⇒ hết vướng", async () => {
  const w = setup();
  const ben = `pty-${PARTNER}`;
  const tk = await w.call("PUT", `/api/parties/${congTyCua(w)}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } });
  assert.equal(tk.status, 200, tk.text);
  const d = await donDaiLy(w);
  const png = Buffer.from(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7])).toString("base64");
  const n = await w.call("POST", `/api/orders/${d}/khoan-nop`, { as: PARTNER, body: { soTien: 800_000, ngayChuyen: inDays(0), khachDaTra: 1_000_000, bienLai: { noiDung: png } } });
  assert.equal(n.status, 201, n.text);
  const nid = String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ?", d)[0].id);
  xoaDon(w, d);
  await kiem(w, "hs", ben, ["so_du", "khoan_nop_cho_xac_nhan"], "khoản nộp chờ xác nhận");
  const xn = await w.call("POST", `/api/orders/${d}/khoan-nop/${nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: "MAKN000901", soThucChuyen: 800_000 } });
  assert.equal(xn.status, 200, xn.text);
  await kiem(w, "hs", ben, ["so_du"], "đã xác nhận: còn giữ phần hoa hồng chưa tính");
  const con = Number(w.q(`SELECT COALESCE(SUM(CASE WHEN debtor_party_id = ? THEN amount ELSE -amount END), 0) AS n FROM bil_debt_line WHERE order_id = ? AND (debtor_party_id = ? OR creditor_party_id = ?)`, ben, d, ben, ben)[0].n);
  assert.ok(con > 0, `đại lý còn giữ ${con}`);
  await nopVeCongTy(w, ben, d, con);
  await kiem(w, "hs", ben, [], "đã quyết toán");
});
