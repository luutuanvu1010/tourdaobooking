// ADR-0247 (gói 2 — Hồ sơ): «Xoá» / «Khôi phục» giấy tờ của hồ sơ (người, tổ chức), khối «Giấy tờ của hồ sơ» của trang «Dữ liệu đã xoá», cổng 410 của các cửa ghi giấy tờ, ảnh giữ khi
// ảnh của giấy tờ ở dữ liệu đã xoá (Đ6, theo Hiến chương 5.25), điều kiện «còn vướng» `dd_vai_mo` của địa điểm, lọc `?location=` của Danh bạ — chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs).
// Cổng quyền (403 / 404 / 410 hồ sơ đã xoá; Kế toán, Quản lý bán hàng có «Quyền xoá» ⇒ 403) đã ghim ở src/thung-rac-van-hanh-khung.test.ts. Số giấy tờ, tên ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../../../tests/audit/harness.mjs";
import { CAU_GIAY_TO_DA_AN_DANH, CAU_GIAY_TO_DA_GIA_HAN, CAU_GIAY_TO_KHONG_O_THUNG_RAC, MA_GIAY_TO_DA_AN_DANH, MA_GIAY_TO_DA_GIA_HAN } from "../../shared/thung-rac-cau-hinh.ts";
import { cauGacDiaDiemParties, demVuongDiaDiemParties } from "./giay-to-thung-rac-repo.ts";

const SUP = "0e247200-0000-4000-8000-000000000001"; // Quản trị hệ thống
const QT = "0e247200-0000-4000-8000-000000000002"; // Quản trị + Quyền xoá
const KHACH = "0e247200-0000-4000-8000-0000000000b1"; // hồ sơ người không gắn tài khoản
const TC = "0e247200-0000-4000-8000-0000000000b2"; // hồ sơ tổ chức
const GTT = "0e247200-0000-4000-8000-0000000000b3";
const DD = "0e247200-0000-4000-8000-0000000000b4";
const SO = "079247222111"; // số GIẢ — không được lộ ở thân trả về / nhật ký (trừ «xem đủ số»)
const NOI = "NOI CAP GOI HAI DANH DAU";
const T = "2026-12-01T03:00:00.000Z";
let dem = 0;
const ma = () => `0e247200-0000-4000-8000-${String(++dem).padStart(12, "0")}`;

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0907247201", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907247202", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  const run = (sql: string, ...a: (string | number | null)[]) => w.sqlite.prepare(sql).run(...a);
  run("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Khách Gói Hai', 1, ?, ?)", KHACH, T, T);
  run("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Khách Gói Hai', ?, ?)", KHACH, T, T);
  run("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, 'CUSTOMER', NULL, '2026-01-01', NULL, ?, ?)", ma(), KHACH, T, T);
  run("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Tổ Chức Gói Hai', 1, ?, ?)", TC, T, T);
  run("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)", TC, T, T);
  run(`INSERT INTO pty_organization_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'GPKD', '4200247222', '4200247222', '2020-01-01', ?, NULL, ?, 's-1', ?, 's-1')`, GTT, TC, NOI, T, T);
  run("INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, created_at, updated_at) VALUES (?, 'DD_GOI_HAI', 'Điểm gói hai', 'OFFICE', 50, 1, ?, ?)", DD, T, T);
  return { w, run };
}
type W = ReturnType<typeof setup>["w"];
const giayTo = (run: ReturnType<typeof setup>["run"], o: { party?: string; type?: string; so?: string | null; prev?: string | null; het?: string | null }): string => {
  const id = ma();
  const so = o.so === undefined ? SO : o.so;
  run(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, previous_id, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, ?, ?, '2020-01-01', ?, ?, ?, ?, 's-1', ?, 's-1')`, id, o.party ?? KHACH, o.type ?? "CCCD", so, so, NOI, o.het === undefined ? "2035-01-01" : o.het, o.prev ?? null, T, T);
  return id;
};
const goi = (w: W, as: string, method: string, duong: string, body?: unknown) => w.call(method, duong, { as, body });
const maLoi = (r: { json: any }) => r.json?.error?.code as string | undefined;
const coDau = (w: W, bang: string, cot: string, id: string) => (w.q(`SELECT count(*) AS n FROM ${bang} WHERE ${cot} = ? AND restored_at IS NULL`, id)[0] as { n: number }).n;
const daySo = (s: string) => [SO, SO.slice(0, 8), SO.slice(-8), NOI, "4200247222"].filter((x) => s.includes(x));

test("Xoá giấy tờ HIỆN HÀNH của người: lô tự huỷ dòng rồi ghi dấu; dòng rời danh sách giấy tờ; nhật ký không số; xoá lần hai ⇒ 409 da_xoa", async () => {
  const { w, run } = setup();
  const did = giayTo(run, {});
  assert.equal((await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${did}/xoa`, { lyDo: 5 })).status, 400, "lý do không phải chữ ⇒ 400, chưa ghi gì");
  assert.equal(coDau(w, "pty_person_document_trash", "person_document_id", did), 0);
  const r = await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${did}/xoa`, { lyDo: "Nhập nhầm cả dòng" });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ok: true });
  assert.notEqual((w.q("SELECT voided_at FROM pty_person_document WHERE id = ?", did)[0] as { voided_at: string | null }).voided_at, null, "dòng đã huỷ trong cùng lô");
  assert.equal(coDau(w, "pty_person_document_trash", "person_document_id", did), 1);
  const ds = await goi(w, SUP, "GET", `/api/parties/${KHACH}/documents`);
  assert.equal(ds.status, 200, ds.text);
  assert.equal(ds.json.documents.some((d: { id: string }) => d.id === did), false, "dòng đã xoá rời lịch sử giấy tờ");
  const nk = w.q("SELECT action, target_type, target_id, detail FROM audit_log WHERE action = 'party_document_trashed'") as { target_id: string; detail: string }[];
  assert.equal(nk.length, 1);
  assert.equal(nk[0]!.target_id, KHACH, "đích nhật ký là mã HỒ SƠ");
  assert.match(nk[0]!.detail, /Nhập nhầm cả dòng/);
  assert.deepEqual(daySo(nk[0]!.detail), [], "nhật ký không có số, không nơi cấp");
  const lan2 = await goi(w, SUP, "POST", `/api/parties/${KHACH}/documents/${did}/xoa`, {});
  assert.equal(lan2.status, 409, lan2.text);
  assert.equal(maLoi(lan2), "da_xoa");
});

test("Xoá dòng ĐÃ HUỶ (Sửa sai → huỷ dòng trước đó) — chỉ chèn dấu; dòng cũ đã có dòng gia hạn ⇒ 409 giay_to_da_gia_han; xoá dòng mới trước rồi dòng cũ được (mới → cũ)", async () => {
  const { w, run } = setup();
  const huy = giayTo(run, { type: "CCCD" });
  run("UPDATE pty_person_document SET voided_at = ?, updated_at = ? WHERE id = ?", T, T, huy);
  assert.equal((await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${huy}/xoa`, {})).status, 200);
  const cu = giayTo(run, { type: "HEALTH_CHECK", so: null, het: "2026-12-30" });
  const moi = giayTo(run, { type: "HEALTH_CHECK", so: null, prev: cu, het: "2031-12-30" });
  const r = await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${cu}/xoa`, {});
  assert.equal(r.status, 409, r.text);
  assert.equal(maLoi(r), MA_GIAY_TO_DA_GIA_HAN);
  assert.equal(r.json.error.message, CAU_GIAY_TO_DA_GIA_HAN);
  assert.equal((await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${moi}/xoa`, {})).status, 200, "dòng gia hạn (hiện hành) xoá được");
  assert.equal((await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${cu}/xoa`, {})).status, 200, "dòng cũ thành hiện hành trở lại ⇒ xoá được");
  assert.equal(coDau(w, "pty_person_document_trash", "person_document_id", cu), 1);
});

test("dòng đã ẩn danh theo yêu cầu xoá dữ liệu cá nhân ⇒ 409 giay_to_da_an_danh (Đ4); mã dòng của hồ sơ khác ⇒ 404", async () => {
  const { w, run } = setup();
  const did = giayTo(run, {});
  run("UPDATE pty_person_document SET erased_at = ?, document_number = ?, number_key = ?, issued_place = NULL, updated_at = ? WHERE id = ?", T, `XOA${did.replace(/-/g, "").toUpperCase()}`, `XOA${did.replace(/-/g, "").toUpperCase()}`, T, did);
  const r = await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${did}/xoa`, {});
  assert.equal(r.status, 409, r.text);
  assert.equal(maLoi(r), MA_GIAY_TO_DA_AN_DANH);
  assert.equal(r.json.error.message, CAU_GIAY_TO_DA_AN_DANH);
  assert.equal((await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${GTT}/xoa`, {})).status, 404, "dòng của tổ chức không thuộc hồ sơ người này");
});

test("hồ sơ ĐÃ GỘP là chỉ đọc (ADR-0068 G16; người kiểm độc lập TRUNG-1): Xoá và Khôi phục giấy tờ của nó ⇒ 409 party_merged, không ghi gì", async () => {
  const { w, run } = setup();
  const did = giayTo(run, {});
  run("UPDATE pty_person_document SET voided_at = ?, updated_at = ? WHERE id = ?", T, T, did); // dòng đã huỷ, như lô gộp để lại ở hồ sơ phụ
  const chinh = ma(); // hồ sơ chính: cá nhân đang dùng (trigger party_merge_target chỉ nhận cá nhân → cá nhân)
  run("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Khách Chính', 1, ?, ?)", chinh, T, T);
  run("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Khách Chính', ?, ?)", chinh, T, T);
  run("UPDATE pty_party SET active = 0, merged_into_id = ?, merged_at = ? WHERE id = ?", chinh, T, KHACH);
  const x = await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${did}/xoa`, { lyDo: "Nhập nhầm" });
  assert.equal(x.status, 409, x.text);
  assert.equal(maLoi(x), "party_merged");
  assert.equal(coDau(w, "pty_person_document_trash", "person_document_id", did), 0, "không ghi dấu");
  const k = await goi(w, SUP, "POST", `/api/parties/${KHACH}/documents/${did}/khoi-phuc`, { lyDo: "Khôi phục thử" });
  assert.equal(k.status, 409, k.text);
  assert.equal(maLoi(k), "party_merged");
});

test("cửa ghi vào giấy tờ ĐÃ XOÁ ⇒ 410 (gia hạn, sửa sai, xem đủ số, tải ảnh, danh sách ảnh) — kể cả Quản trị hệ thống", async () => {
  const { w, run } = setup();
  const did = giayTo(run, {});
  assert.equal((await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${did}/xoa`, {})).status, 200);
  const moc = (w.q("SELECT updated_at FROM pty_person_document WHERE id = ?", did)[0] as { updated_at: string }).updated_at;
  for (const [method, duong, body] of [
    ["POST", `/api/parties/${KHACH}/documents/${did}/renew`, { expiryDate: "2040-01-01" }],
    ["POST", `/api/parties/${KHACH}/documents/${did}/correct`, { reason: "NHAP_NHAM_DONG", expectedUpdatedAt: moc }],
    ["POST", `/api/parties/${KHACH}/documents/${did}/reveal`, undefined],
    ["POST", `/api/parties/${KHACH}/documents/${did}/tep`, { noiDung: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]).toString("base64") }],
    ["GET", `/api/parties/${KHACH}/documents/${did}/tep`, undefined],
  ] as const) {
    const r = await goi(w, SUP, method, duong, body);
    assert.equal(r.status, 410, `${method} ${duong}: ${r.text}`);
    assert.equal(maLoi(r), "da_xoa");
    assert.deepEqual(daySo(r.text), []);
  }
  assert.equal((w.q("SELECT count(*) AS n FROM audit_log WHERE action = 'party_document_number_viewed'")[0] as { n: number }).n, 0, "không dòng nhật ký «xem đủ số» nào");
});

test("Khôi phục: chỉ dòng mở; dòng trở về như dòng ĐÃ HUỶ (không thành hiện hành); khôi phục lần hai ⇒ 409 khong_o_thung_rac; danh sách «Dữ liệu đã xoá» không số, không nơi cấp", async () => {
  const { w, run } = setup();
  const did = giayTo(run, {});
  assert.equal((await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${did}/xoa`, { lyDo: "Nhập nhầm" })).status, 200);
  assert.equal((await goi(w, QT, "POST", `/api/parties/${TC}/documents/${GTT}/xoa`, {})).status, 200, "giấy tờ của tổ chức: lô tự huỷ dòng rồi ghi dấu");
  const ds = await goi(w, SUP, "GET", "/api/parties/documents/thung-rac");
  assert.equal(ds.status, 200, ds.text);
  assert.deepEqual(daySo(ds.text), [], "danh sách không có số, không nơi cấp");
  const theoId = new Map(ds.json.giayTo.map((x: any) => [x.id, x]));
  assert.deepEqual(
    { ...(theoId.get(did) as object), xoaLuc: undefined },
    { id: did, hoSoId: KHACH, tenHoSo: "Khách Gói Hai", loaiHoSo: "PERSON", tenLoai: "Căn cước công dân (CCCD)", hetHan: "2035-01-01", nguoiXoa: "Quản Trị Xoá", xoaLuc: undefined, lyDo: "Nhập nhầm" },
  );
  assert.equal((theoId.get(GTT) as any)?.loaiHoSo, "ORGANIZATION");
  assert.equal((theoId.get(GTT) as any)?.lyDo, null);
  const thieuLyDo = await goi(w, SUP, "POST", `/api/parties/${KHACH}/documents/${did}/khoi-phuc`, {});
  assert.equal(thieuLyDo.status, 400, "khôi phục bắt buộc lý do");
  for (const [ho, gt] of [[KHACH, did], [TC, GTT]] as const) {
    const r = await goi(w, SUP, "POST", `/api/parties/${ho}/documents/${gt}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" });
    assert.equal(r.status, 200, r.text);
    const lan2 = await goi(w, SUP, "POST", `/api/parties/${ho}/documents/${gt}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" });
    assert.equal(lan2.status, 409, lan2.text);
    assert.equal(maLoi(lan2), "khong_o_thung_rac");
    assert.equal(lan2.json.error.message, CAU_GIAY_TO_KHONG_O_THUNG_RAC);
  }
  const sau = await goi(w, SUP, "GET", `/api/parties/${KHACH}/documents`);
  const dong = sau.json.documents.find((d: { id: string }) => d.id === did);
  assert.ok(dong, "dòng hiện lại trong lịch sử giấy tờ");
  assert.equal(dong.voided, true);
  assert.equal(dong.current, false, "khôi phục không làm dòng thành hiện hành");
  assert.equal((w.q("SELECT count(*) AS n FROM audit_log WHERE action IN ('party_document_restored', 'party_org_document_restored', 'party_org_document_trashed')")[0] as { n: number }).n, 3);
  assert.equal((await goi(w, SUP, "GET", "/api/parties/documents/thung-rac")).json.giayTo.length, 0);
});

test("giấy tờ của tài xế đã xoá rời cả màn «Giấy tờ của tôi» (GET /api/parties/documents/mine)", async () => {
  const { w } = setup();
  const tk = await goi(w, SUP, "POST", "/api/staff", { fullName: "Tài Xế Gói Hai", phone: "0907247299", roles: ["DRIVER_INTERNAL"] });
  assert.equal(tk.status, 201, tk.text);
  const tx = tk.json.staff.id as string;
  const p = (w.q("SELECT party_id FROM staff WHERE id = ?", tx)[0] as { party_id: string }).party_id;
  const them = await goi(w, SUP, "POST", `/api/parties/${p}/documents`, { typeCode: "CCCD", number: SO, issuedPlace: NOI, expiryDate: "2035-01-01" });
  assert.equal(them.status, 201, them.text);
  const did = them.json.documents[0].id as string;
  assert.equal((await goi(w, tx, "GET", "/api/parties/documents/mine")).json.documents.length, 1);
  const r = await goi(w, SUP, "POST", `/api/parties/${p}/documents/${did}/xoa`, {});
  assert.equal(r.status, 200, r.text);
  assert.deepEqual((await goi(w, tx, "GET", "/api/parties/documents/mine")).json.documents, []);
});

test("ADR-0247 Đ6 (theo Hiến chương 5.25): ảnh của giấy tờ đã huỷ vào hàng «ảnh cần xoá» (DA_HUY); giấy tờ vào dữ liệu đã xoá thì ảnh VẪN ở hàng đó; mở thẳng ảnh ⇒ 410; khôi phục không đổi gì", async () => {
  const { w, run } = setup();
  const did = giayTo(run, {});
  const tep = ma();
  run(`INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'jpg', 3, ?, ?, ?, 's-1', ?, 's-1')`, tep, KHACH, `pty/${tep.replace(/-/g, "")}`, "c".repeat(64), T, T, T);
  run("INSERT INTO pty_attachment_link (attachment_id, target_kind, target_id, created_at, created_by, updated_at, updated_by) VALUES (?, 'PERSON_DOCUMENT', ?, ?, 's-1', ?, 's-1')", tep, did, T, T);
  const hang = async () => new Map((await goi(w, SUP, "GET", "/api/parties/anh-can-xoa")).json.anh.map((a: { id: string; lyDo: string }) => [a.id, a.lyDo]));
  assert.equal((await hang()).has(tep), false, "giấy tờ hiện hành còn hạn, vai mở ⇒ giữ ảnh");
  run("UPDATE pty_person_document SET voided_at = ?, updated_at = ? WHERE id = ?", T, T, did);
  assert.equal((await hang()).get(tep), "DA_HUY", "huỷ dòng thường ⇒ ảnh vào hàng");
  assert.equal((await goi(w, QT, "POST", `/api/parties/${KHACH}/documents/${did}/xoa`, {})).status, 200);
  assert.equal((await hang()).get(tep), "DA_HUY", "giấy tờ ở dữ liệu đã xoá là dòng đã huỷ ⇒ ảnh vẫn ở hàng cần xoá (không có ngoại lệ giữ ảnh)");
  assert.equal((await goi(w, SUP, "GET", `/api/parties/${KHACH}/documents/${did}/tep`)).status, 410, "ảnh của giấy tờ đã xoá không mở được");
  assert.equal((await goi(w, SUP, "POST", `/api/parties/${KHACH}/documents/${did}/khoi-phuc`, { lyDo: "Xoá nhầm, lấy lại" })).status, 200);
  assert.equal((await hang()).get(tep), "DA_HUY", "khôi phục xong theo luật của dòng đã huỷ như cũ");
});

test("địa điểm — phần của parties: `dd_vai_mo` đếm vai CHƯA KẾT THÚC (trống hoặc ngày kết thúc sau hôm nay — cùng tập lô gộp chép), không đếm vai đã kết thúc; câu gác vấp khi còn vai", async () => {
  const { w, run } = setup();
  const db = w.env.DB as D1Database;
  const HN = "2026-12-08";
  assert.deepEqual(await demVuongDiaDiemParties(db, DD, HN, T), { dd_vai_mo: 0 });
  await db.batch(cauGacDiaDiemParties(db, DD, HN, T)); // không vướng ⇒ câu gác qua
  run("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, 'GUIDE_FREELANCE', ?, '2026-01-01', '2026-12-07', ?, ?)", ma(), KHACH, DD, T, T);
  assert.deepEqual(await demVuongDiaDiemParties(db, DD, HN, T), { dd_vai_mo: 0 }, "vai kết thúc hôm qua không vướng");
  run("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, 'GUIDE_FREELANCE', ?, '2026-12-08', '2027-01-31', ?, ?)", ma(), KHACH, DD, T, T);
  assert.deepEqual(await demVuongDiaDiemParties(db, DD, HN, T), { dd_vai_mo: 1 }, "vai còn hạn ở tương lai vẫn vướng");
  await assert.rejects(db.batch(cauGacDiaDiemParties(db, DD, HN, T)), /vuong_xoa_ddm_vai_chua_ket_thuc/);
});

test("Danh bạ lọc theo địa điểm đã xoá ⇒ danh sách rỗng; thêm vai gắn địa điểm đã xoá ⇒ 410", async () => {
  const { w, run } = setup();
  run("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, 'GUIDE_FREELANCE', ?, '2026-01-01', NULL, ?, ?)", ma(), KHACH, DD, T, T);
  const truoc = await goi(w, SUP, "GET", `/api/parties?location=${DD}&includeInactive=1`);
  assert.equal(truoc.status, 200, truoc.text);
  assert.equal(truoc.json.parties.length, 1, "chống bài rỗng: lọc theo địa điểm còn sống có hồ sơ");
  run("UPDATE loc_location SET active = 0, updated_at = ? WHERE id = ?", T, DD);
  run("INSERT INTO loc_location_trash (id, location_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('dau-dd', ?, ?, 'x', NULL, ?, 'x', ?, 'x')", DD, T, T, T);
  const sau = await goi(w, SUP, "GET", `/api/parties?location=${DD}&includeInactive=1`);
  assert.equal(sau.status, 200, sau.text);
  assert.deepEqual(sau.json.parties, []);
  const vai = await goi(w, SUP, "POST", `/api/parties/${KHACH}/roles`, { roleTypeCode: "GUIDE_FREELANCE", locationId: DD });
  assert.equal(vai.status, 410, vai.text);
  assert.equal(maLoi(vai), "da_xoa");
});
