// Trục «Điểm đến» (ADR-0253, phần ba bản 1 Task 6) trên API THẬT (wrangler dev, D1 local tạm):
//   (0) đọc danh sách cho mọi nhân viên; route quản chỉ Quản trị hệ thống (Quản trị, Bán hàng ⇒ 403, không ghi gì);
//   (1) thêm điểm đến ⇒ sinh ra TẮT; thêm dịch vụ (route ADR-0242), nhóm của điểm đến mới, xếp dịch vụ vào nhóm; lập đơn khi điểm đến còn tắt ⇒ 400; bật;
//   (2) `GET /api/catalog/for-order?diemDen=` theo hai điểm đến (vắng = mặc định, `tat-ca` = mọi điểm đến);
//   (3) lập đơn cho điểm đến mới (201) với nơi đón là địa điểm của điểm đến mặc định ⇒ được; đơn trộn dịch vụ hai điểm đến ⇒ 400 đúng câu;
//   (4) tạo chuyến cho điểm đến mới; xếp chặng vào chuyến cùng điểm đến ⇒ 200, vào chuyến điểm đến khác ⇒ 409 `diem_den_khac`;
//   (5) tắt điểm đến: lập mới ⇒ 400 «Điểm đến này chưa nhận đơn.», nháp có sẵn vẫn xác nhận được.
//   (6) ADR-0254 Đ1: khung giờ đón theo điểm đến (chưa đặt riêng ⇒ theo chung; đặt riêng; quay về chung; 403 / 400; nhật ký mang tên); (7) ADR-0254 Đ3: biên nhận
//       đơn điểm đến chưa điền chữ mang chữ của điểm đến mặc định. Không ghi dòng khung CHUNG (kịch bản khác đọc nó).
//   (8) ADR-0254 Đ2: ngày bắt đầu thu phí đưa đón riêng cho PQ (tương lai ⇒ chưa áp), khoá theo phạm vi (409), 403 / 400, quay về chung. Không ghi ngày CHUNG.
// Không viết mã điểm đến gieo (bài src/diem-den-ma-gieo.test.ts): điểm đến mặc định tìm bằng cờ `macDinh`, địa điểm của nó tìm qua `GET /api/locations`.
// Cách ly cho kịch bản sau cùng nhóm: điểm đến mới để lại ở trạng thái TẮT, dịch vụ mới NGỪNG BÁN (`finally`); chuyến chạy NGÀY KIA. Tên, SĐT, số giấy tờ là GIẢ.
import assert from "node:assert/strict";
import { ACCOUNTS, call, catalogService, ensureFakeCatalog, randomPhone, session, sql, sqlRows, vnDate } from "./lib.mjs";

await ensureFakeCatalog();
const CHU = await session(ACCOUNTS.superAdmin);
const ADMIN = await session(ACCOUNTS.admin);
const SALES = await session(ACCOUNTS.salesA);
const duoi = String(Date.now()).slice(-6);
const D = vnDate(2);
const uuid = () => crypto.randomUUID();
const phai = (r, status, nhan) => { assert.equal(r.status, status, `${nhan}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
const CAU_CHI_QTHT = "Chỉ Quản trị hệ thống được quản lý điểm đến.";
const CAU_CHUA_NHAN = "Điểm đến này chưa nhận đơn.";
const CAU_TRON = "Dịch vụ này thuộc điểm đến khác. Mỗi đơn chỉ đi một điểm đến; hãy lập đơn riêng.";
const P = (n) => ({ fullName: `Khách Điểm Đến E2E ${n}`, birthYear: 1990, paxCode: null });

let PQ = null;
let MA_DV = null;
try {
  // --- (0) đọc và quyền ---
  assert.equal((await call(null, "GET", "/api/diem-den")).status, 401);
  const ds0 = phai(await call(SALES, "GET", "/api/diem-den"), 200, "Bán hàng đọc danh sách điểm đến").diemDen;
  const macDinh = ds0.filter((d) => d.macDinh);
  assert.equal(macDinh.length, 1, "đúng một điểm đến mặc định");
  const MD = macDinh[0].ma;
  assert.equal(macDinh[0].dangBat, true);
  const soTruoc = ds0.length;
  for (const [ai, ten] of [[ADMIN, "Quản trị"], [SALES, "Bán hàng"]]) {
    assert.equal((await call(ai, "GET", "/api/diem-den/quan")).status, 403, `${ten}: GET /api/diem-den/quan`);
    assert.equal((await call(ai, "POST", "/api/diem-den", { ten: `Cấm ${duoi}` })).status, 403, `${ten}: POST /api/diem-den`);
    assert.equal((await call(ai, "PUT", `/api/diem-den/${MD}`, { ten: "Đổi", thuTu: 1, dongThuongHieu: "", khauHieu: "", dangBat: true, expectedUpdatedAt: "x" })).status, 403, `${ten}: PUT`);
  }
  const cam = await call(ADMIN, "POST", "/api/diem-den", { ten: `Cấm ${duoi}` });
  assert.equal(cam.body.error.message, CAU_CHI_QTHT);
  assert.equal((await call(SALES, "GET", "/api/diem-den")).body.diemDen.length, soTruoc, "403 không ghi gì");
  console.log("✓ (0) mọi nhân viên đọc danh sách; Quản trị, Bán hàng 403 ở route quản, không ghi");

  // --- (1) thêm điểm đến (tắt), dịch vụ, nhóm; bật ---
  const tao = phai(await call(CHU, "POST", "/api/diem-den", { ten: `Phú Quốc e2e ${duoi}` }), 201, "thêm điểm đến").diemDen;
  PQ = tao.ma;
  assert.match(PQ, /^DD_[A-Z]{8}$/);
  assert.equal(tao.dangBat, false, "điểm đến mới sinh ra tắt");
  assert.equal(tao.macDinh, false);
  const dv = phai(await call(ADMIN, "POST", "/api/catalog", {
    ten: `Tour Phú Quốc e2e ${duoi}`, donVi: "perPax", gia: { adult: 777000, child: null, senior: null, infant: null },
    ghiChu: { child: null, senior: null, infant: null }, phiDon: { moiKhach: null, xeRieng: null }, moTa: null,
  }), 201, "thêm dịch vụ").item;
  MA_DV = dv.code;
  assert.equal(dv.diemDen, MD, "dịch vụ chưa phân loại thuộc điểm đến mặc định");
  const nhom = phai(await call(ADMIN, "POST", "/api/catalog/groups", { name: `Tour Phú Quốc e2e ${duoi}`, diemDen: PQ }), 201, "thêm nhóm").group;
  assert.equal(nhom.diemDen, PQ);
  phai(await call(ADMIN, "PUT", "/api/catalog/group-assignments", { codes: [MA_DV], groupCode: nhom.code }), 200, "xếp dịch vụ vào nhóm");
  const dvPQ = (extra = {}) => catalogService({ catalogCode: MA_DV, catalogPriceSeen: { adult: 777000 }, pax: { adult: 2 }, departDate: D, ...extra });
  let r = await call(SALES, "POST", "/api/orders", { customerName: "Khách Phú Quốc", customerPhone: randomPhone(), diemDen: PQ, services: [dvPQ()] });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.message, CAU_CHUA_NHAN, "điểm đến còn tắt chưa nhận đơn");
  const bat = phai(await call(CHU, "PUT", `/api/diem-den/${PQ}`, { ten: tao.ten, thuTu: tao.thuTu, dongThuongHieu: tao.dongThuongHieu, khauHieu: tao.khauHieu, dangBat: true, expectedUpdatedAt: tao.updatedAt }), 200, "bật điểm đến").diemDen;
  assert.equal(bat.dangBat, true);
  const ds1 = phai(await call(SALES, "GET", "/api/diem-den"), 200, "đọc lại").diemDen;
  assert.ok(ds1.some((d) => d.ma === PQ && d.dangBat && !d.macDinh));
  console.log("✓ (1) thêm điểm đến (tắt), dịch vụ, nhóm; lập đơn khi tắt ⇒ 400; bật");

  // --- (2) for-order theo hai điểm đến ---
  const ma = async (qs) => {
    const b = phai(await call(SALES, "GET", `/api/catalog/for-order${qs}`), 200, `for-order${qs}`);
    return { dv: new Set(b.items.map((i) => i.code)), nhom: new Set(b.groups.map((g) => g.code)) };
  };
  const fPQ = await ma(`?diemDen=${PQ}`);
  assert.ok(fPQ.dv.has(MA_DV) && !fPQ.dv.has("ZE1"), "điểm đến mới: chỉ dịch vụ của nó");
  assert.ok(fPQ.nhom.has(nhom.code));
  const fMD = await ma(`?diemDen=${MD}`);
  assert.ok(fMD.dv.has("ZE1") && !fMD.dv.has(MA_DV), "mặc định: không có dịch vụ của điểm đến mới");
  assert.ok(!fMD.nhom.has(nhom.code));
  const fVang = await ma("");
  assert.deepEqual([...fVang.dv].sort(), [...fMD.dv].sort(), "vắng tham số = điểm đến mặc định");
  const fTatCa = await ma("?diemDen=tat-ca");
  assert.ok(fTatCa.dv.has(MA_DV) && fTatCa.dv.has("ZE1"));
  assert.equal((await call(SALES, "GET", "/api/catalog/for-order?diemDen=DD_ZZZZZZZZ")).status, 400, "mã lạ ⇒ 400");
  console.log("✓ (2) for-order lọc theo điểm đến; vắng = mặc định; tat-ca = mọi điểm đến");

  // --- (3) lập đơn cho điểm đến mới; nơi đón là địa điểm của điểm đến mặc định; đơn trộn ---
  const loc = phai(await call(SALES, "GET", "/api/locations"), 200, "địa điểm").locations.find((l) => l.active && l.diemDen === MD);
  assert.ok(loc, "có địa điểm đang dùng thuộc điểm đến mặc định");
  const leg = { direction: "OUT", pickupDate: D, pickupTime: "10:00", pickupLocationId: loc.id, pickupPlace: "", dropoffLocationId: null, dropoffPlace: `Khách sạn Phú Quốc E2E ${duoi}` };
  const lapPQ = async (ten) => phai(await call(SALES, "POST", "/api/orders", { customerName: ten, customerPhone: randomPhone(), diemDen: PQ, services: [dvPQ({ legs: [leg] })], passengers: [P(1), P(2)] }), 201, `lập đơn ${ten}`).order;
  const don = await lapPQ("Khách Phú Quốc Một");
  assert.equal(don.diemDen.ma, PQ);
  assert.equal(don.diemDen.ten, tao.ten);
  assert.equal(don.services[0].legs[0].pickupLocationId, loc.id, "nơi đón là địa điểm của điểm đến mặc định ⇒ được");
  phai(await call(SALES, "POST", `/api/orders/${don.id}/status`, { status: "confirmed" }), 200, "xác nhận đơn điểm đến mới");
  const [{ d: ddDon }] = await sqlRows(`SELECT destination_code d FROM orders WHERE id = '${don.id}'`);
  assert.equal(ddDon, PQ);
  const soDon = async () => (await sqlRows("SELECT count(*) n FROM orders"))[0].n;
  const truocTron = await soDon();
  for (const [than, nhan] of [
    [{ diemDen: PQ, services: [dvPQ(), catalogService({ departDate: D })] }, "điểm đến mới + dịch vụ mặc định"],
    [{ services: [dvPQ()] }, "vắng điểm đến (= mặc định) + dịch vụ điểm đến mới"],
    [{ diemDen: MD, services: [dvPQ()] }, "mặc định + dịch vụ điểm đến mới"],
  ]) {
    r = await call(SALES, "POST", "/api/orders", { customerName: "Khách Trộn", customerPhone: randomPhone(), ...than });
    assert.equal(r.status, 400, `${nhan}: ${JSON.stringify(r.body)}`);
    assert.equal(r.body.error.message, CAU_TRON, nhan);
  }
  assert.equal(await soDon(), truocTron, "đơn trộn không ghi");
  console.log("✓ (3) đơn điểm đến mới 201 (nơi đón ở điểm đến mặc định được); đơn trộn 400 đúng câu, không ghi");

  // --- (4) chuyến xe một điểm đến ---
  const tx = phai(await call(CHU, "POST", "/api/staff", { taoHoSoMoi: true, fullName: "Tài Xế Điểm Đến E2E", phone: randomPhone(), roles: ["DRIVER_INTERNAL"] }), 201, "tài xế").staff;
  const [{ party_id: txParty }] = await sqlRows(`SELECT party_id FROM staff WHERE id = '${tx.id}'`);
  phai(await call(ADMIN, "POST", `/api/parties/${txParty}/documents`, { typeCode: "GPLX", number: `79${String(Date.now()).slice(-10)}`, classCode: "D1", expiryDate: vnDate(400) }), 201, "GPLX");
  const xeId = uuid();
  const [{ party_id: chuXe }] = await sqlRows("SELECT party_id FROM v_pty_owner_company");
  const AT = new Date().toISOString();
  await sql(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at)
    VALUES ('${xeId}', '79F-${duoi.slice(0, 3)}.${duoi.slice(3)}', '79FDD${duoi}', 'E2EDD${duoi}', 'E2EDD${duoi}', 'Xe điểm đến E2E', 2021, 15, '${chuXe}', 'active', '2026-09-01', '${AT}', '${AT}')`);
  for (const loai of ["INSPECTION", "TPL_INSURANCE"]) {
    await sql(`INSERT INTO vc_vehicle_document (id, vehicle_id, document_type_code, expiry_date, created_at, updated_at) VALUES ('${uuid()}', '${xeId}', '${loai}', '${vnDate(400)}', '${AT}', '${AT}')`);
  }
  const chuyen = async (gio, gioXong, diemDen) => phai(await call(SALES, "POST", "/api/van-chuyen/chuyen", {
    requestId: uuid(), xeId, taiXePartyId: txParty, batDau: { ngay: D, gio }, ketThuc: { ngay: D, gio: gioXong }, ...(diemDen ? { diemDen } : {}),
  }), 201, `tạo chuyến ${gio}`).chuyen;
  const cPQ = await chuyen("09:30", "12:00", PQ);
  assert.equal(cPQ.diemDen, PQ);
  const cMD = await chuyen("13:00", "15:00", null);
  assert.equal(cMD.diemDen, MD, "thân không có điểm đến ⇒ chuyến của điểm đến mặc định");
  const legId = don.services[0].legs[0].id;
  const xep = (c) => call(SALES, "POST", `/api/van-chuyen/chuyen/${c.id}/phan-bo`, { version: c.version, requestId: uuid(), chang: [{ legId, soSuat: 2 }] });
  const truocXep = (await sqlRows("SELECT count(*) n FROM vc_trip_allocation"))[0].n;
  r = await xep(cMD);
  assert.equal(r.status, 409, JSON.stringify(r.body));
  assert.equal(r.body.error.code, "diem_den_khac");
  assert.equal(r.body.error.message, "Chuyến này thuộc điểm đến khác.");
  assert.equal((await sqlRows("SELECT count(*) n FROM vc_trip_allocation"))[0].n, truocXep, "xếp sai điểm đến không ghi suất");
  phai(await xep(cPQ), 200, "xếp vào chuyến cùng điểm đến");
  const lich = phai(await call(SALES, "GET", `/api/van-chuyen/lich?ngay=${D}`), 200, "lịch chung");
  assert.equal(lich.chuyen.find((c) => c.id === cPQ.id).diemDen, PQ);
  assert.equal(lich.chang.find((c) => c.legId === legId).diemDen, PQ);
  console.log("✓ (4) chuyến điểm đến mới; xếp đúng điểm đến 200, sai điểm đến 409 không ghi");

  // --- (5) tắt điểm đến ---
  const nhap = await lapPQ("Khách Phú Quốc Nháp");
  const hienTai = phai(await call(CHU, "GET", "/api/diem-den/quan"), 200, "danh sách quản").diemDen.find((d) => d.ma === PQ);
  const tat = phai(await call(CHU, "PUT", `/api/diem-den/${PQ}`, { ten: hienTai.ten, thuTu: hienTai.thuTu, dongThuongHieu: hienTai.dongThuongHieu, khauHieu: hienTai.khauHieu, dangBat: false, expectedUpdatedAt: hienTai.updatedAt }), 200, "tắt điểm đến").diemDen;
  assert.equal(tat.dangBat, false);
  r = await call(SALES, "POST", "/api/orders", { customerName: "Khách Sau Khi Tắt", customerPhone: randomPhone(), diemDen: PQ, services: [dvPQ({ legs: [leg] })], passengers: [P(3), P(4)] });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.message, CAU_CHUA_NHAN);
  phai(await call(SALES, "POST", `/api/orders/${nhap.id}/status`, { status: "confirmed" }), 200, "nháp có sẵn của điểm đến đã tắt vẫn xác nhận được");
  assert.ok((await ma(`?diemDen=${PQ}`)).dv.has(MA_DV), "điểm đến đã tắt vẫn đọc được danh mục (sửa nháp có sẵn)");
  const audit = phai(await call(CHU, "GET", "/api/audit?action=destination_updated&limit=50"), 200, "nhật ký").entries.filter((e) => e.targetId === PQ);
  assert.equal(audit.length, 2, "nhật ký: bật, tắt");
  console.log("✓ (5) tắt điểm đến: lập mới 400, nháp có sẵn vẫn xác nhận; nhật ký bật / tắt");

  // --- (6) ADR-0254 Đ1: khung giờ đón theo điểm đến (điểm đến đang TẮT vẫn đặt được). KHÔNG ghi dòng chung (kịch bản khác đọc khung chung); cuối mục đưa PQ về chung. ---
  const khung = (q, ai = SALES) => call(ai, "GET", `/api/cai-dat/khung-gio-don${q}`);
  const chung = phai(await khung("?diemDen=chung"), 200, "khung chung");
  assert.equal(chung.rieng, false);
  assert.deepEqual(phai(await khung(`?diemDen=${PQ}`), 200, "khung PQ chưa đặt riêng"), { ...chung, rieng: false }, "chưa đặt riêng ⇒ theo chung");
  assert.equal((await khung("?diemDen=DD_ZZZZZZZZ")).status, 400, "mã lạ ⇒ 400");
  const KHUNG_PQ = [{ tu: "13:00", den: "13:30" }, { tu: "13:30", den: "14:00" }];
  assert.equal((await call(ADMIN, "POST", "/api/cai-dat/khung-gio-don", { diemDen: PQ, khung: KHUNG_PQ, luuY: "Giờ Phú Quốc e2e." })).status, 403, "Quản trị ⇒ 403");
  assert.equal((await call(CHU, "POST", "/api/cai-dat/khung-gio-don", { diemDen: "DD_ZZZZZZZZ", khung: KHUNG_PQ, luuY: "x" })).status, 400, "ghi mã lạ ⇒ 400");
  const rieng = phai(await call(CHU, "POST", "/api/cai-dat/khung-gio-don", { diemDen: PQ, khung: KHUNG_PQ, luuY: "Giờ Phú Quốc e2e." }), 200, "đặt riêng PQ");
  assert.deepEqual({ khung: rieng.khung, rieng: rieng.rieng }, { khung: KHUNG_PQ, rieng: true });
  assert.deepEqual(phai(await khung(`?diemDen=${PQ}`), 200, "đọc PQ").khung, KHUNG_PQ);
  assert.deepEqual(phai(await khung(""), 200, "vắng tham số = mặc định").khung, chung.khung, "điểm đến mặc định vẫn theo chung");
  const ve = phai(await call(CHU, "POST", "/api/cai-dat/khung-gio-don", { diemDen: PQ, dungChung: true }), 200, "quay về chung");
  assert.deepEqual({ khung: ve.khung, rieng: ve.rieng }, { khung: chung.khung, rieng: false });
  assert.equal(phai(await khung(`?diemDen=${PQ}`), 200, "đọc PQ sau quay về").rieng, false);
  const nkKhung = phai(await call(CHU, "GET", "/api/audit?action=pickup_slot_policy_changed&limit=50"), 200, "nhật ký khung").entries;
  assert.equal(nkKhung.filter((e) => String(e.detail ?? "").includes(tao.ten)).length, 2, "nhật ký mang tên điểm đến (đặt riêng, quay về chung)");
  console.log("✓ (6) khung giờ đón: PQ theo chung → đặt riêng → quay về chung; mặc định không đổi; 403 / 400; nhật ký mang tên");

  // --- (7) ADR-0254 Đ3: biên nhận của đơn PQ (điểm đến để trống chữ) mang dòng thương hiệu, khẩu hiệu của điểm đến mặc định ---
  const mdQuan = phai(await call(CHU, "GET", "/api/diem-den/quan"), 200, "danh sách quản").diemDen.find((d) => d.macDinh);
  const bn = phai(await call(SALES, "GET", `/api/orders/${nhap.id}/receipt`), 200, "biên nhận đơn PQ").receipt;
  assert.deepEqual({ thuongHieu: bn.thuongHieu, khauHieu: bn.khauHieu }, { thuongHieu: mdQuan.dongThuongHieu, khauHieu: mdQuan.khauHieu });
  console.log("✓ (7) biên nhận đơn điểm đến chưa điền chữ mang chữ của điểm đến mặc định");

  // --- (8) ADR-0254 Đ2 (chạm tiền): ngày bắt đầu thu phí đưa đón theo điểm đến. CHỈ ghi phạm vi PQ (kịch bản phí khác ghi dòng chung); cuối mục đưa PQ về chung. ---
  const BAT = "/api/pricing/phi-don/bat-dau-ap";
  const docPQ = async () => phai(await call(ADMIN, "GET", `/api/pricing/phi-don?diemDen=${PQ}`), 200, "bảng phí phạm vi PQ").batDauAp;
  assert.equal((await call(SALES, "POST", BAT, { diemDen: PQ, ngay: vnDate(60), tuLucDaDoc: null })).status, 403, "Bán hàng ⇒ 403");
  assert.equal((await call(ADMIN, "POST", BAT, { diemDen: "DD_ZZZZZZZZ", ngay: vnDate(60), tuLucDaDoc: null })).status, 400, "mã lạ ⇒ 400");
  assert.equal((await call(SALES, "GET", "/api/orders/phi-don-ap?diemDen=DD_ZZZZZZZZ")).status, 400, "phi-don-ap mã lạ ⇒ 400");
  const pq0 = await docPQ();
  assert.equal(pq0.rieng, false, "PQ chưa đặt riêng");
  const tuongLai = vnDate(60);
  const datRieng = phai(await call(ADMIN, "POST", BAT, { diemDen: PQ, ngay: tuongLai, tuLucDaDoc: pq0.tuLuc }), 200, "ngày riêng PQ").batDauAp;
  assert.deepEqual({ ngay: datRieng.ngay, rieng: datRieng.rieng }, { ngay: tuongLai, rieng: true });
  assert.equal((await call(ADMIN, "POST", BAT, { diemDen: PQ, ngay: vnDate(61), tuLucDaDoc: pq0.tuLuc })).status, 409, "cùng phạm vi, mốc cũ ⇒ 409");
  assert.equal(phai(await call(SALES, "GET", `/api/orders/phi-don-ap?diemDen=${PQ}`), 200, "phí PQ đang áp").dangAp, false, "ngày riêng ở tương lai ⇒ chưa áp");
  const nkPhi = phai(await call(CHU, "GET", "/api/audit?action=prc_transfer_fee_start_set&limit=50"), 200, "nhật ký ngày áp").entries;
  assert.ok(nkPhi.some((e) => String(e.detail ?? "").includes(tao.ten)), "nhật ký mang tên điểm đến");
  const veChung = phai(await call(ADMIN, "POST", BAT, { diemDen: PQ, dungChung: true, tuLucDaDoc: datRieng.tuLuc }), 200, "PQ quay về chung").batDauAp;
  assert.equal(veChung.rieng, false);
  assert.equal((await docPQ()).rieng, false);
  console.log("✓ (8) ngày thu phí đưa đón: PQ đặt riêng tương lai (chưa áp), 409 cùng phạm vi, 403 / 400, quay về chung");
} finally {
  // Cách ly: dịch vụ mới ngừng bán; điểm đến mới về TẮT (một điểm đến đang bật như trước kịch bản).
  if (MA_DV) await call(ADMIN, "PUT", `/api/catalog/${MA_DV}/ngung-ban`, { ngungBan: true });
  if (PQ) {
    const d = (await call(CHU, "GET", "/api/diem-den/quan")).body?.diemDen?.find((x) => x.ma === PQ);
    if (d?.dangBat) await call(CHU, "PUT", `/api/diem-den/${PQ}`, { ten: d.ten, thuTu: d.thuTu, dongThuongHieu: d.dongThuongHieu, khauHieu: d.khauHieu, dangBat: false, expectedUpdatedAt: d.updatedAt });
  }
}
console.log("E2E DIEM DEN OK");
