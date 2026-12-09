// ADR-0253 Đ2.4, Đ2.5 (phần ba bản 1, Task 4): chuyến xe một điểm đến — route THẬT, SQLite thật, đồng hồ giả (tests/audit/dieu-phoi-khung.mjs). Điểm đến thứ hai «Phú Quốc» tạo qua
// route rồi bật; nhóm và dịch vụ ZPQ của nó qua route nhóm. Không viết mã điểm đến gieo (bài src/diem-den-ma-gieo.test.ts): điểm đến mặc định tìm bằng cờ. Tên, SĐT GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import {
  ADM, DRIVER, FIELD, LOC, NGAY, SALES, SUP, batDongHo, chiTiet, chuyenSan, denGio, don, setup, taoChuyen, tienDo, uuid, xe,
} from "../../../tests/audit/dieu-phoi-khung.mjs";

const CAU = "Chuyến này thuộc điểm đến khác.";
type W = any;
const macDinh = (w: W): string => w.q("SELECT code FROM loc_destination WHERE is_default = 1")[0].code;

/** Điểm đến «Phú Quốc» đang bật, nhóm «Tour Phú Quốc» chứa dịch vụ ZPQ (Có vé như ZA1 của khung). */
async function themPQ(w: W): Promise<string> {
  const tao = await w.call("POST", "/api/diem-den", { as: SUP, body: { ten: "Phú Quốc" } });
  assert.equal(tao.status, 201, tao.text);
  const d = tao.json.diemDen;
  const bat = await w.call("PUT", `/api/diem-den/${d.ma}`, { as: SUP, body: { ten: d.ten, thuTu: d.thuTu, dongThuongHieu: d.dongThuongHieu, khauHieu: d.khauHieu, dangBat: true, expectedUpdatedAt: d.updatedAt } });
  assert.equal(bat.status, 200, bat.text);
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZPQ', 'Tour Phú Quốc', 'perPax', 777000, 1, '2026-01-01', '2026-01-01')");
  w.sqlite.exec("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('co-ve-zpq', 'SERVICE', 'ZPQ', 1, '2026-01-01T00:00:00.000Z', '2026-01-01', '2026-01-01')");
  const g = await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Tour Phú Quốc", diemDen: d.ma } });
  assert.equal(g.status, 201, g.text);
  const xep = await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZPQ"], groupCode: g.json.group.code } });
  assert.equal(xep.status, 200, xep.text);
  return d.ma;
}
/** Đơn PQ ĐÃ XÁC NHẬN (khuôn `don()` của khung, dịch vụ ZPQ, thân mang `diemDen`). */
async function donPQ(w: W, pq: string, v: { gio?: string; handler?: string } = {}): Promise<{ id: string; legId: string }> {
  const r = await w.call("POST", "/api/orders", {
    as: SALES,
    body: {
      customerName: "Khách Phú Quốc", customerPhone: "0912345679", diemDen: pq, ...(v.handler ? { handlerStaffId: v.handler } : {}),
      services: [{
        kind: "catalog", catalogCode: "ZPQ", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 777000 }, departDate: NGAY, pickupChoice: "DON",
        legs: [{ direction: "OUT", pickupDate: NGAY, pickupTime: v.gio ?? "13:00", pickupLocationId: null, pickupPlace: "Khách sạn Phú Quốc", dropoffLocationId: LOC, dropoffPlace: "" }],
      }],
      passengers: [{ fullName: "Khách PQ Một", birthYear: 1990, paxCode: "adult" }, { fullName: "Khách PQ Hai", birthYear: 1991, paxCode: "adult" }],
    },
  });
  assert.equal(r.status, 201, r.text);
  const o = r.json.order;
  const x = await w.call("POST", `/api/orders/${o.id}/status`, { as: SALES, body: { status: "confirmed" } });
  assert.equal(x.status, 200, x.text);
  return { id: o.id, legId: o.services[0].legs[0].id };
}
const phanBo = async (w: W, tripId: string, legId: string) => {
  const c = await chiTiet(w, tripId);
  return w.call("POST", `/api/van-chuyen/chuyen/${tripId}/phan-bo`, { as: SALES, body: { version: c.chuyen.version, requestId: uuid(), chang: [{ legId, soSuat: 2 }] } });
};
const dem = (w: W) => ({
  suat: w.q("SELECT count(*) n FROM vc_trip_allocation")[0].n, suKien: w.q("SELECT count(*) n FROM vc_trip_event")[0].n, nhatKy: w.q("SELECT count(*) n FROM audit_log")[0].n,
});
const laDiemDenKhac = (r: any) => {
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "diem_den_khac");
  assert.equal(r.json.error.message, CAU);
  assert.ok(r.json.error.lyDo.some((l: any) => l.ma === "DIEM_DEN_KHAC"));
};

test("tạo chuyến: thân không có diemDen ⇒ điểm đến mặc định; gửi PQ ⇒ chuyến PQ, DTO chuyến và lịch chung mang diemDen; mã lạ / sai dạng ⇒ 400 không ghi", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    const pq = await themPQ(w);
    const md = await taoChuyen(w, { xe: xe(w), taiXe: `pty-${DRIVER}` });
    assert.equal(md.chuyen.diemDen, macDinh(w));
    const r = await w.call("POST", "/api/van-chuyen/chuyen", {
      as: SALES, body: { requestId: uuid(), xeId: xe(w), taiXePartyId: `pty-${DRIVER}`, batDau: { ngay: NGAY, gio: "16:00" }, ketThuc: { ngay: NGAY, gio: "18:00" }, diemDen: pq },
    });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.json.chuyen.diemDen, pq);
    assert.equal(w.q("SELECT destination_code d FROM vc_trip WHERE id = ?", r.json.chuyen.id)[0].d, pq);
    const truoc = w.q("SELECT count(*) n FROM vc_trip")[0].n;
    for (const diemDen of ["DD_ZZZZZZZZ", "khanh-hoa"]) {
      const la = await w.call("POST", "/api/van-chuyen/chuyen", {
        as: SALES, body: { requestId: uuid(), xeId: xe(w), taiXePartyId: `pty-${DRIVER}`, batDau: { ngay: NGAY, gio: "19:00" }, ketThuc: { ngay: NGAY, gio: "20:00" }, diemDen },
      });
      assert.equal(la.status, 400, la.text);
      assert.equal(la.json.error.message, "Điểm đến không có trong danh sách điểm đến.");
    }
    assert.equal(w.q("SELECT count(*) n FROM vc_trip")[0].n, truoc);
    const d = await donPQ(w, pq);
    const lich = (await w.call("GET", `/api/van-chuyen/lich?ngay=${NGAY}`, { as: SALES })).json;
    assert.equal(lich.chang.find((c: any) => c.legId === d.legId).diemDen, pq);
    assert.equal(lich.chuyen.find((c: any) => c.id === r.json.chuyen.id).diemDen, pq);
    assert.throws(() => w.sqlite.prepare("UPDATE vc_trip SET destination_code = ? WHERE id = ?").run(macDinh(w), r.json.chuyen.id), /lc04_identity/);
  } finally {
    tat();
  }
});

test("xếp: chặng của đơn PQ lên chuyến mặc định ⇒ 409 «Chuyến này thuộc điểm đến khác.», không ghi gì; lên chuyến PQ ⇒ 200", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    const pq = await themPQ(w);
    const d = await donPQ(w, pq);
    const md = await taoChuyen(w, { xe: xe(w), taiXe: `pty-${DRIVER}` });
    const truoc = dem(w);
    laDiemDenKhac(await phanBo(w, md.chuyen.id, d.legId));
    assert.deepEqual(dem(w), truoc, "không ghi suất, sự kiện, nhật ký");
    const p = await w.call("POST", "/api/van-chuyen/chuyen", {
      as: SALES, body: { requestId: uuid(), xeId: xe(w), taiXePartyId: `pty-${DRIVER}`, batDau: { ngay: NGAY, gio: "16:00" }, ketThuc: { ngay: NGAY, gio: "18:00" }, diemDen: pq },
    });
    assert.equal(p.status, 201, p.text);
    const ok = await phanBo(w, p.json.chuyen.id, d.legId);
    assert.equal(ok.status, 200, ok.text);
  } finally {
    tat();
  }
});

test("đổi chuyến: suất của đơn mặc định dời sang chuyến PQ ⇒ 409 đúng câu, không ghi gì", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    const pq = await themPQ(w);
    const a = await chuyenSan(w);
    const p = await w.call("POST", "/api/van-chuyen/chuyen", {
      as: SALES, body: { requestId: uuid(), xeId: xe(w), taiXePartyId: `pty-${DRIVER}`, batDau: { ngay: NGAY, gio: "16:00" }, ketThuc: { ngay: NGAY, gio: "18:00" }, diemDen: pq },
    });
    assert.equal(p.status, 201, p.text);
    const truoc = dem(w);
    const r = await w.call("POST", `/api/van-chuyen/chuyen/${a.id}/doi`, {
      as: SALES, body: { version: (await chiTiet(w, a.id)).chuyen.version, requestId: uuid(), suatIds: a.suat, denChuyenId: p.json.chuyen.id, denVersion: (await chiTiet(w, p.json.chuyen.id)).chuyen.version },
    });
    laDiemDenKhac(r);
    assert.deepEqual(dem(w), truoc);
  } finally {
    tat();
  }
});

test("thêm khi xe đang chạy: chặng của đơn PQ lên xe mặc định đang chạy ⇒ 409 đúng câu, không ghi gì", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    const pq = await themPQ(w);
    const a = await chuyenSan(w);
    const d = await donPQ(w, pq, { gio: "13:30" });
    denGio("12:40");
    assert.equal((await tienDo(w, "tai-xe", a.id, "xuat-ben")).status, 200);
    denGio("12:41");
    const truoc = dem(w);
    const r = await w.call("POST", `/api/van-chuyen/chuyen/${a.id}/them-diem`, {
      as: ADM, body: { version: (await chiTiet(w, a.id, ADM)).chuyen.version, requestId: uuid(), chang: [{ legId: d.legId, soSuat: 2 }], phaLe: { lyDo: "PHA_LE_SU_CO" } },
    });
    laDiemDenKhac(r);
    assert.deepEqual(dem(w), truoc);
    // Tài xế (…/cuoc-cua-toi) không đổi: không khoá điểm đến trong DTO tài xế.
    const tx = await w.call("GET", "/api/van-chuyen/cuoc-cua-toi", { as: DRIVER });
    assert.equal(tx.status, 200, tx.text);
    assert.doesNotMatch(tx.text, /diemDen/);
  } finally {
    tat();
  }
});

test("«Chờ nhận» GET /api/orders/pool?diemDen= và «Việc của tôi» GET /api/dispatch/mine?diemDen= lọc theo điểm đến của đơn; vắng ⇒ mọi điểm đến; sai dạng ⇒ 400", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    const pq = await themPQ(w);
    const md = macDinh(w);
    const a = await don(w, {});
    const b = await donPQ(w, pq);
    const pool = async (qs: string) => new Set((await w.call("GET", `/api/orders/pool${qs}`, { as: FIELD })).json.orders.map((o: any) => o.orderId));
    assert.deepEqual(await pool(""), new Set([a.id, b.id]));
    assert.deepEqual(await pool(`?diemDen=${pq}`), new Set([b.id]));
    assert.deepEqual(await pool(`?diemDen=${md}`), new Set([a.id]));
    assert.equal((await w.call("GET", "/api/orders/pool?diemDen=sai", { as: FIELD })).status, 400);
    const c = await don(w, { handler: FIELD });
    const e = await donPQ(w, pq, { handler: FIELD });
    const mine = async (qs: string) => new Set((await w.call("GET", `/api/dispatch/mine${qs}`, { as: FIELD })).json.assignments.map((x: any) => x.orderId));
    assert.deepEqual(await mine(""), new Set([c.id, e.id]));
    assert.deepEqual(await mine(`?diemDen=${pq}`), new Set([e.id]));
    assert.deepEqual(await mine(`?diemDen=${md}`), new Set([c.id]));
    assert.equal((await w.call("GET", "/api/dispatch/mine?diemDen=sai", { as: FIELD })).status, 400);
  } finally {
    tat();
  }
});

test("R2 (ruling điều phối 9/12): tạo chuyến cho điểm đến ĐANG TẮT ⇒ được (201), chuyến mang mã đó — Đ1.5 «đơn, chuyến đã có chạy tiếp tới xong» cần xếp xe được", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    const pq = await themPQ(w);
    const d = (await w.call("GET", "/api/diem-den/quan", { as: SUP })).json.diemDen.find((x: any) => x.ma === pq);
    const tat2 = await w.call("PUT", `/api/diem-den/${pq}`, { as: SUP, body: { ten: d.ten, thuTu: d.thuTu, dongThuongHieu: d.dongThuongHieu, khauHieu: d.khauHieu, dangBat: false, expectedUpdatedAt: d.updatedAt } });
    assert.equal(tat2.status, 200, tat2.text);
    const r = await w.call("POST", "/api/van-chuyen/chuyen", {
      as: SALES, body: { requestId: uuid(), xeId: xe(w), taiXePartyId: `pty-${DRIVER}`, batDau: { ngay: NGAY, gio: "16:00" }, ketThuc: { ngay: NGAY, gio: "18:00" }, diemDen: pq },
    });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.json.chuyen.diemDen, pq);
    assert.equal(w.q("SELECT destination_code d FROM vc_trip WHERE id = ?", r.json.chuyen.id)[0].d, pq);
  } finally {
    tat();
  }
});
