// HẬU KIỂM tài khoản do máy mở (ADR-0257 Đ4, Đ5.6; bài kiểm 6 của ADR; kế hoạch 2026-12-10 Task 6) qua route thật trên khung thử THẬT (tests/audit/harness.mjs, SQLite thật).
// Tài khoản được mở bằng ĐÚNG đường thật (gửi phiếu kèm PIN khi công tắc bật — lô của tác nhân), rồi người hậu kiểm kết luận qua `POST /api/dang-ky/hau-kiem/:id/{dat,bo-sung,ngung}`.
// Mọi giá trị là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff, SECRET } from "../../../tests/audit/harness.mjs";
import { DK_COOKIE, taoPhienDangKy } from "./phien.ts";
import { cauLyDoChoNguoiDangKy } from "../../shared/dang-ky-hien-thi.ts";
import { CAU_CHO_HAU_KIEM_DOI_TAC } from "../../shared/tra-sau.ts";
import { inDays, setup as nenXacNhan, svc } from "../../../tests/audit/xac-nhan-khung.mjs";

const PHIEU = "DK_HAUKIEMA";
const IDENT = "ident-hk";
const EMAIL = "doi.tac.moi@example.com";
const DIEN_THOAI = "0912345678";
const HO_TEN = "Nguyễn Văn Thử";
const VAI = "GUIDE_FREELANCE";
const PIN = "246813";
const XM = "44444444-4444-4444-8444-444444444441"; // Quản lý bán hàng (kèm Bán hàng): registration.verify + party.view
const XM_CHI = "44444444-4444-4444-8444-444444444442"; // chỉ mã Quản lý bán hàng: registration.verify, KHÔNG party.view
const ADM = "33333333-3333-4333-8333-333333333333"; // Quản trị: party.view, KHÔNG registration.verify
const HR = "99999999-9999-4999-8999-999999999999"; // Nhân sự: xem hàng chờ, KHÔNG party.view
const SUP = "77777777-7777-4777-8777-777777777777";

type W = ReturnType<typeof world>;
type Thu = { to: string; subject: string; text?: string; html?: string };

function datChinhSach(w: W, doi: Record<string, unknown>): void {
  const cu = w.sqlite.prepare("SELECT * FROM dk_policy ORDER BY valid_from_at DESC LIMIT 1").get() as Record<string, unknown>;
  const moi = { ...cu, ...doi, id: `cs-${crypto.randomUUID()}`, valid_from_at: new Date(Date.parse(String(cu.valid_from_at)) + 1).toISOString() };
  w.sqlite.prepare(`INSERT INTO dk_policy (${Object.keys(moi).join(",")}) VALUES (${Object.keys(moi).map(() => "?").join(",")})`).run(...Object.values(moi));
}
async function cookie(id = PHIEU, ident = IDENT): Promise<string> {
  const now = Date.now();
  return `${DK_COOKIE}=${await taoPhienDangKy(SECRET, id, ident, now, now)}`;
}
/** Thế giới có người xem hàng chờ các vai, và MỘT tài khoản đối tác vừa được máy mở qua route gửi phiếu thật (công tắc bật). Thư đi qua bộ gửi giả (`thu`). */
async function setup(o: { guiHong?: boolean; nenDon?: boolean } = {}): Promise<{ w: W; thu: Thu[]; dt: { id: string; party: string } }> {
  // `nenDon`: thế giới có danh mục, đơn (tests/audit/xac-nhan-khung.mjs — đã gieo Quản trị, Toàn quyền) để lập đơn Trả sau thật; chỉ thêm người hậu kiểm.
  const w: W = o.nenDon ? nenXacNhan() : world();
  for (const [id, phone, name, perms] of [[XM, "0900000095", "Quản Lý Bán Hàng", ["SALES_MANAGER", "SALES"]], [XM_CHI, "0900000006", "Quản Lý Chỉ Mã", ["SALES_MANAGER"]],
    [ADM, "0900000003", "Quản Trị", ["ADMIN"]], [HR, "0900000013", "Nhân Sự", ["HR"]], [SUP, "0900000007", "Chủ", ["SUPER_ADMIN"]]] as const) {
    if (o.nenDon && id !== XM) continue;
    seedStaff(w.sqlite, { id, phone, name, perms: [...perms] });
  }
  const at = new Date(Date.now() - 3_600_000).toISOString();
  w.sqlite.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('cs-1', 1, 'mục đích', 'Toàn văn.', ?, ?, 'x', ?, 'x')").run(at, at, at);
  datChinhSach(w, { auto_open: 1 });
  const thu: Thu[] = [];
  w.env.EMAIL = { send: async (m: Thu) => { if (o.guiHong) throw new Error("hỏng"); thu.push(m); } };
  w.env.FEEDBACK_MAIL_FROM = "Tour Đảo <khong-tra-loi@example.com>";
  const now = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', '', ?, ?)").run(PHIEU, now, now);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(IDENT, PHIEU, EMAIL, EMAIL, now, now);
  const ck = await cookie();
  assert.equal((await w.call("PUT", "/api/dang-ky/phieu", { body: { loai: VAI }, headers: { cookie: ck } })).status, 200);
  const r = await w.call("POST", "/api/dang-ky/phieu/gui", {
    headers: { cookie: ck },
    body: { chinhSachPhienBan: 1, hoTen: HO_TEN, ngaySinh: "1990-05-06", diaChi: "12 Đường Thử, Nha Trang", dienThoai: "0912 345 678", pin: PIN,
      giayTo: { typeCode: "CCCD", number: "079 111 222 333", issuedDate: "2021-03-04", issuedPlace: "Cục thử", expiryDate: "2036-05-06" } },
  });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.taiKhoanDaMo, true, "máy mở tài khoản");
  const t = w.q("SELECT id, party_id FROM staff WHERE phone = ?", DIEN_THOAI)[0];
  return { w, thu, dt: { id: t.id, party: t.party_id } };
}
const dat = (w: W, as: string, body: unknown = { daGoi: true }, id = PHIEU) => w.call("POST", `/api/dang-ky/hau-kiem/${id}/dat`, { as, body });
const boSung = (w: W, as: string, lyDo: unknown = ["KHONG_DOC_DUOC"], id = PHIEU) => w.call("POST", `/api/dang-ky/hau-kiem/${id}/bo-sung`, { as, body: { lyDo } });
const ngung = (w: W, as: string, id = PHIEU) => w.call("POST", `/api/dang-ky/hau-kiem/${id}/ngung`, { as, body: {} });
const ma = (r: { json: any }) => r.json?.error?.code;
const soKetLuan = (w: W): number => Number(w.q("SELECT count(*) AS n FROM dk_post_review")[0].n);
const conDau = (w: W, party: string): boolean => w.q("SELECT 1 FROM v_pty_post_review_pending WHERE party_id = ?", party).length === 1;
const hangCho = async (w: W, as: string) => {
  const r = await w.call("GET", "/api/dang-ky/hang-cho", { as });
  assert.equal(r.status, 200, r.text);
  return r.json.hauKiem as { ds: any[]; conNua: boolean };
};

// Giới hạn (quan sát P16 10/12): mọi mã qua cổng `office` (Bán hàng, Kế toán, Quản trị, Toàn quyền) đều giữ party.view, nên ca «có registration.verify, thiếu party.view» (chỉ mã Quản lý
// bán hàng) bị CỔNG chặn 403 trước thân route — câu hỏi party.view trong thân không quan sát được qua route; rào của nó là bài đọc mã src/route-write-guard.test.ts «ADR-0219: …» (đỏ khi bỏ).
test("403 khi thiếu ô (mỗi ô một ca): thiếu registration.verify (Quản trị — qua cổng, chặn ở thân), thiếu party.view (chỉ mã Quản lý bán hàng — cổng office chặn), thiếu cả hai (Nhân sự) — cả ba kết luận; không ghi gì", async () => {
  const { w } = await setup();
  for (const [ten, as] of [["thiếu party.view (cổng office chặn)", XM_CHI], ["thiếu registration.verify (Quản trị, chặn ở thân route)", ADM], ["thiếu cả hai (Nhân sự)", HR]] as const) {
    for (const [lenh, goi] of [["Đạt", () => dat(w, as)], ["Cần bổ sung", () => boSung(w, as)], ["Ngưng tài khoản", () => ngung(w, as)]] as const) {
      const r = await goi();
      assert.equal(r.status, 403, `${ten} — ${lenh}: ${r.text}`);
      assert.equal(ma(r), "forbidden");
    }
  }
  assert.equal(soKetLuan(w), 0);
});

test("«Đạt»: thiếu «Đã gọi số điện thoại» ⇒ 409; có ⇒ 200, một dòng DAT, gỡ dấu, nhật ký người kết luận không số / email; lần hai, «Ngưng», «Cần bổ sung» sau đó ⇒ 409 (máy chủ)", async () => {
  const { w, dt } = await setup();
  for (const than of [{}, { daGoi: false }]) {
    const r = await dat(w, XM, than);
    assert.equal(r.status, 409, r.text);
    assert.equal(ma(r), "hau_kiem_chua_goi");
  }
  assert.equal((await dat(w, XM, { daGoi: true, them: 1 })).status, 400, "thân có trường lạ");
  assert.equal(soKetLuan(w), 0);
  assert.equal(conDau(w, dt.party), true);
  const nkTruoc = Number(w.q("SELECT coalesce(max(rowid), 0) AS n FROM audit_log")[0].n);
  const r = await dat(w, XM);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ketLuan: "DAT" });
  assert.deepEqual(w.q("SELECT outcome, call_confirmed, reason_codes, decided_by FROM dk_post_review").map((x: any) => ({ ...x })), [{ outcome: "DAT", call_confirmed: 1, reason_codes: null, decided_by: XM }]);
  assert.equal(conDau(w, dt.party), false, "dấu chờ hậu kiểm đã gỡ");
  assert.equal(w.q("SELECT created_by FROM pty_post_review_mark WHERE kind = 'CLEAR'")[0].created_by, XM);
  const nk = w.q("SELECT action, staff_id, agent_code, target_type, target_id, detail FROM audit_log WHERE rowid > ?", nkTruoc).map((x: any) => ({ ...x }));
  assert.deepEqual(nk.map((x: any) => [x.action, x.staff_id, x.agent_code, x.target_type, x.target_id]), [["registration_post_review_passed", XM, null, "party", PHIEU]]);
  for (const bi of [DIEN_THOAI, "345 678", EMAIL, HO_TEN]) assert.equal(JSON.stringify(nk).includes(bi), false, `nhật ký lộ ${bi}`);
  for (const [ten, goi] of [["Đạt lần hai", () => dat(w, XM)], ["Ngưng sau Đạt", () => ngung(w, XM)], ["Cần bổ sung sau Đạt", () => boSung(w, XM)]] as const) {
    const x = await goi();
    assert.equal(x.status, 409, `${ten}: ${x.text}`);
    assert.equal(ma(x), "hau_kiem_da_ket_luan", ten);
  }
  assert.equal(soKetLuan(w), 1);
  assert.deepEqual((await hangCho(w, XM)).ds, [], "tài khoản rời danh sách «Chờ hậu kiểm»");
});

test("lưới cơ sở dữ liệu: có người «Đạt» chen giữa lúc máy chủ kiểm và lúc ghi ⇒ trigger dk_post_review_guard chặn cả lô, route trả 409 hau_kiem_da_doi (không 500); dấu không gỡ hai lần", async () => {
  const { w } = await setup();
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((s) => /INSERT INTO dk_post_review/.test(s.sql)), () => {
    const at = new Date().toISOString();
    w.sqlite.prepare(`INSERT INTO dk_post_review (id, registration_id, outcome, call_confirmed, reason_codes, decided_by, decided_at, created_at, created_by, updated_at, updated_by)
      VALUES ('chen', ?, 'DAT', 1, NULL, ?, ?, ?, ?, ?, ?)`).run(PHIEU, SUP, at, at, SUP, at, SUP);
  });
  const r = await dat(w, XM);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "hau_kiem_da_doi");
  assert.deepEqual(w.q("SELECT id FROM dk_post_review").map((x: any) => x.id), ["chen"], "lô của route không ghi dòng nào");
  assert.equal(w.q("SELECT count(*) AS n FROM audit_log WHERE action = 'registration_post_review_passed'")[0].n, 0);
});

test("phiếu không do máy mở ⇒ 409 hau_kiem_khong_ap_dung ở cả ba kết luận (máy chủ, trước lưới); mã phiếu lạ ⇒ 404", async () => {
  const { w } = await setup();
  const now = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES ('DK_KHONGMAY', 'PERSON', 'DANG_DIEN', '', ?, ?)").run(now, now);
  for (const [lenh, goi] of [["Đạt", () => dat(w, XM, { daGoi: true }, "DK_KHONGMAY")], ["Cần bổ sung", () => boSung(w, XM, ["KHONG_DOC_DUOC"], "DK_KHONGMAY")], ["Ngưng tài khoản", () => ngung(w, XM, "DK_KHONGMAY")]] as const) {
    const r = await goi();
    assert.equal(r.status, 409, `${lenh}: ${r.text}`);
    assert.equal(ma(r), "hau_kiem_khong_ap_dung", lenh);
  }
  assert.equal((await dat(w, XM, { daGoi: true }, "DK_KHONGCOO")).status, 404);
  assert.equal((await dat(w, XM, { daGoi: true }, "khong-phai-ma")).status, 404);
  assert.equal(soKetLuan(w), 0);
});

test("«Cần bổ sung» hai lần được, dấu giữ nguyên; mỗi lần MỘT thư tới email đăng nhập, chỉ lời báo (không tên, số, email, mã phiếu, liên kết); thẻ của đối tác trỏ «Hồ sơ của tôi»", async () => {
  const { w, thu, dt } = await setup();
  assert.deepEqual((await w.call("GET", "/api/dang-ky/hau-kiem/cua-toi", { as: dt.id })).json, { canBoSung: null }, "chưa kết luận ⇒ không thẻ");
  for (const sai of [[], ["KHONG_CO_MA"], ["KHONG_DOC_DUOC", "KHONG_DOC_DUOC"], "KHONG_DOC_DUOC"]) assert.equal((await boSung(w, XM, sai)).status, 400, JSON.stringify(sai));
  const r1 = await boSung(w, XM, ["GIAY_TO_HET_HAN", "KHONG_DOC_DUOC"]);
  assert.equal(r1.status, 200, r1.text);
  assert.deepEqual(r1.json.lyDo.map((x: any) => x.ma), ["KHONG_DOC_DUOC", "GIAY_TO_HET_HAN"], "xếp theo thứ tự danh sách đóng");
  await w.choNen();
  const r2 = await boSung(w, SUP, ["KHONG_LIEN_LAC_DUOC"]);
  assert.equal(r2.status, 200, r2.text);
  await w.choNen();
  assert.deepEqual(w.q("SELECT outcome, reason_codes, call_confirmed FROM dk_post_review ORDER BY rowid").map((x: any) => ({ ...x })),
    [{ outcome: "CAN_BO_SUNG", reason_codes: "KHONG_DOC_DUOC,GIAY_TO_HET_HAN", call_confirmed: 0 }, { outcome: "CAN_BO_SUNG", reason_codes: "KHONG_LIEN_LAC_DUOC", call_confirmed: 0 }]);
  assert.equal(conDau(w, dt.party), true, "dấu giữ nguyên");
  // Thư: hai lá, tới email ĐĂNG NHẬP (danh tính của phiếu đã ẩn danh khi kích hoạt); chỉ lời báo.
  assert.equal(thu.length, 2);
  for (const m of thu) {
    assert.equal(m.to, EMAIL);
    const chu = [m.subject, m.text ?? "", m.html ?? ""].join("\n");
    for (const cam of [HO_TEN, "Nguyễn", DIEN_THOAI, "0912", "345", EMAIL, "@", "http", "www", ".vn", ".com", PHIEU, "DK_"]) assert.equal(chu.includes(cam), false, `thư lộ «${cam}»`);
    assert.equal(/\d/.test(chu), false, "thư không mang chữ số nào");
    assert.match(chu, /Hồ sơ của tôi/);
  }
  assert.deepEqual(w.q("SELECT command FROM dk_event WHERE command GLOB 'HK_THU_*' ORDER BY rowid").map((x: any) => x.command), ["HK_THU_CHO", "HK_THU_GUI", "HK_THU_CHO", "HK_THU_GUI"]);
  assert.equal(JSON.stringify(w.q("SELECT * FROM dk_event")).includes(EMAIL), false, "lịch sử phiếu không ghi email");
  // Thẻ của đối tác: kết luận MỚI NHẤT, câu viết cho người đăng ký.
  const the = await w.call("GET", "/api/dang-ky/hau-kiem/cua-toi", { as: dt.id });
  assert.equal(the.status, 200, the.text);
  assert.deepEqual(the.json, { canBoSung: { lyDo: [cauLyDoChoNguoiDangKy("KHONG_LIEN_LAC_DUOC")] } });
  assert.deepEqual((await w.call("GET", "/api/dang-ky/hau-kiem/cua-toi", { as: XM })).json, { canBoSung: null }, "người không có phiếu ⇒ không thẻ");
  // Hàng chờ: kết luận «Cần bổ sung» mới nhất + thư đã gửi.
  const dong = (await hangCho(w, XM)).ds[0];
  assert.deepEqual(dong.canBoSung.lyDo.map((x: any) => x.ma), ["KHONG_LIEN_LAC_DUOC"]);
  assert.equal(dong.canBoSung.thu, "GUI");
  // Sau «Đạt»: thẻ tắt.
  assert.equal((await dat(w, XM)).status, 200);
  assert.deepEqual((await w.call("GET", "/api/dang-ky/hau-kiem/cua-toi", { as: dt.id })).json, { canBoSung: null });
});

test("«Cần bổ sung»: bộ gửi thư hỏng ⇒ kết luận vẫn ghi, thư ghi «chưa gửi được» (HK_THU_LOI), hàng chờ hiện; log không có email", async () => {
  const { w } = await setup({ guiHong: true });
  const dong: string[] = [];
  const goc = console.error;
  console.error = (...a: unknown[]) => { dong.push(a.map(String).join(" ")); };
  try {
    assert.equal((await boSung(w, XM)).status, 200);
    await w.choNen();
  } finally {
    console.error = goc;
  }
  assert.deepEqual(w.q("SELECT command FROM dk_event WHERE command GLOB 'HK_THU_*' ORDER BY rowid").map((x: any) => x.command), ["HK_THU_CHO", "HK_THU_LOI"]);
  assert.equal((await hangCho(w, XM)).ds[0].canBoSung.thu, "LOI");
  assert.equal(dong.join("\n").includes(EMAIL), false);
});

test("«Ngưng tài khoản» khi còn chờ: tài khoản tắt, mọi phiên kết thúc, không đăng nhập được, dấu GIỮ (cổng tiền chặn mãi), nhật ký; lần hai / «Đạt» sau đó ⇒ 409", async () => {
  const { w, dt } = await setup();
  const dn = await w.call("POST", "/api/auth/login", { body: { phone: EMAIL, pin: PIN }, headers: { "cf-connecting-ip": "198.51.100.70" } });
  assert.equal(dn.status, 200, dn.text);
  assert.equal(w.q("SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", dt.id)[0].n, 1);
  const r = await ngung(w, XM);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ketLuan: "NGUNG" });
  assert.equal(w.q("SELECT active FROM staff WHERE id = ?", dt.id)[0].active, 0);
  assert.equal(w.q("SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", dt.id)[0].n, 0, "mọi phiên kết thúc");
  const lai = await w.call("POST", "/api/auth/login", { body: { phone: EMAIL, pin: PIN }, headers: { "cf-connecting-ip": "198.51.100.71" } });
  assert.equal(lai.status, 401, lai.text);
  assert.equal(conDau(w, dt.party), true, "Ngưng KHÔNG gỡ dấu");
  assert.deepEqual(w.q("SELECT action, staff_id, target_id FROM audit_log WHERE action = 'registration_post_review_suspended'").map((x: any) => ({ ...x })), [{ action: "registration_post_review_suspended", staff_id: XM, target_id: PHIEU }]);
  for (const [ten, goi] of [["Ngưng lần hai", () => ngung(w, XM)], ["Đạt sau Ngưng", () => dat(w, XM)]] as const) {
    const x = await goi();
    assert.equal(x.status, 409, `${ten}: ${x.text}`);
    assert.equal(ma(x), "hau_kiem_da_ket_luan", ten);
  }
  assert.deepEqual((await hangCho(w, XM)).ds, []);
});

test("danh sách «Chờ hậu kiểm» trong hàng chờ: lúc mở, vai, cờ phiếu tự khai đang chờ; tên và lối sang hồ sơ CHỈ khi người xem giữ party.view", async () => {
  const { w, dt } = await setup();
  const xm = (await hangCho(w, XM)).ds;
  assert.equal(xm.length, 1);
  assert.equal(xm[0].maPhieu, PHIEU);
  assert.ok(xm[0].moLuc);
  assert.equal(xm[0].tenVai.length > 0, true);
  assert.equal(xm[0].hoSoId, dt.party);
  assert.equal(xm[0].tenHoSo, HO_TEN);
  assert.equal(xm[0].coPhieuTuKhaiCho, false);
  assert.equal(xm[0].canBoSung, null);
  const hr = (await hangCho(w, HR)).ds;
  assert.equal(hr.length, 1, "Nhân sự thấy danh sách (ô registration.queue.view)");
  assert.equal("tenHoSo" in hr[0] || "hoSoId" in hr[0], false, "không party.view ⇒ không tên, không lối sang hồ sơ");
  assert.equal(JSON.stringify(hr).includes(HO_TEN), false);
  assert.equal((await hangCho(w, ADM)).ds[0].tenHoSo, HO_TEN, "Quản trị giữ party.view");
  // Phiếu tự khai «Hồ sơ của tôi» đang chờ (ADR-0125) ⇒ cờ.
  const at = new Date().toISOString();
  w.sqlite.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, address_value, status, created_at, created_by, updated_at, updated_by)
    VALUES ('tk-1', ?, 'DIA_CHI', 'cs-1', '1 Đường Thử', 'CHO_XAC_MINH', ?, ?, ?, ?)`).run(dt.party, at, dt.id, at, dt.id);
  assert.equal((await hangCho(w, XM)).ds[0].coPhieuTuKhaiCho, true);
});

test("sau «Đạt» cổng tiền mở (nối Task 4: con-duoc-dung của chính đối tác), gộp hồ sơ đang chờ hậu kiểm 409 rồi được (nối D3)", async () => {
  const { w, dt } = await setup();
  assert.equal((await w.call("GET", "/api/tra-sau/con-duoc-dung", { as: dt.id })).json.choHauKiem, true, "trước «Đạt»: chờ hậu kiểm");
  const a = await w.call("POST", "/api/parties", { as: SUP, body: { kind: "PERSON", fullName: "Khách Gộp Thử", contacts: [{ kind: "PHONE", value: "0912000222" }] } });
  assert.equal(a.status, 201, a.text);
  const gop = () => w.call("POST", `/api/parties/${a.json.party.id}/merge`, { as: SUP, body: { intoPartyId: dt.party, xacNhan: "Khách Gộp Thử" } });
  const truoc = await gop();
  assert.equal(truoc.status, 409, truoc.text);
  assert.equal(ma(truoc), "merge_cho_hau_kiem");
  assert.equal((await dat(w, XM)).status, 200);
  assert.equal((await w.call("GET", "/api/tra-sau/con-duoc-dung", { as: dt.id })).json.choHauKiem, false, "sau «Đạt»: cổng trả sau không còn chặn vì chờ hậu kiểm");
  const sau = await gop();
  assert.equal(sau.status, 200, sau.text);
});

test("sau «Đạt» đối tác do máy mở lập và gửi được đơn «Trả sau theo dịch vụ» (trước «Đạt» bị chặn câu Đ5.7) — nối bài cổng tiền Task 4 bằng route «Đạt» thật", async () => {
  const { w, dt } = await setup({ nenDon: true });
  const AT0 = "2026-01-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES ('nv-ZA1', 'ZA1', 'TOUR_DAO', ?, ?, ?)").run(AT0, AT0, AT0);
  const dv = await w.call("POST", "/api/tra-sau/dich-vu", { as: SUP, body: { targetKind: "SERVICE", targetCode: "ZA1", gioTra: 24, gioAnHan: 0 } });
  assert.equal(dv.status, 200, dv.text);
  const lap = () => w.call("POST", "/api/orders", { as: dt.id, body: { customerName: "Khách Thử", customerPhone: "0912000999", services: [svc("ZA1", inDays(3))], paymentTerm: "CREDIT" } });
  const truoc = await lap();
  assert.equal(truoc.status, 409, truoc.text);
  assert.equal(truoc.json.error.message, CAU_CHO_HAU_KIEM_DOI_TAC);
  assert.equal((await dat(w, XM)).status, 200);
  const nhap = await lap();
  assert.equal(nhap.status, 201, nhap.text);
  const id = nhap.json.order.id;
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: dt.id, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.deepEqual({ ...w.q("SELECT status, payment_term, credit_basis, booker_party_id FROM orders WHERE id = ?", id)[0] }, { status: "confirmed", payment_term: "CREDIT", credit_basis: "SERVICE", booker_party_id: dt.party });
});
