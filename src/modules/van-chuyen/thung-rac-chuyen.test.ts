// ADR-0267 bản một — CHUYẾN XE đã xoá qua ROUTE THẬT (khung tests/audit/dieu-phoi-khung.mjs — mọi module trên SQLite dựng từ migrations; NGAY = 2027-03-11, đồng hồ giả
// 06:00 VN). Kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md mục A1, B1, Task 2. Phần lệnh Xoá / Khôi phục (thứ tự mã, lô, khối «Dữ liệu đã xoá») ở
// src/thung-rac-ban-mot-lenh.test.ts; ở đây: (1) chuyến đã xoá rời MỌI danh sách của mọi vai (có đối chứng: trước khi xoá chuyến CÓ trong danh sách), (2) mở thẳng ⇒ 410
// (Quản trị hệ thống mở được, kèm cờ `daXoa`), route tài xế ⇒ 404, (3) MỌI route ghi `…/chuyen/:id*`, `…/cuoc-cua-toi/:id/*` ⇒ 410 không ghi gì, (4) Khôi phục ⇒ chuyến về
// lại mọi danh sách. Tên, số ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as esbuild from "esbuild";
import type { AppModule } from "../../shared/router.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../../../tests/audit/harness.mjs";
import {
  ACC, ADM, DRIVER, DRIVER2, LOC, NGAY, SALES, SUP, batDongHo, chuyenSan, denGio, nhaXeKhung, setup, taiXeNhaXe, taoChuyen, tienDo, uuid, xe, xeNhaXe,
} from "../../../tests/audit/dieu-phoi-khung.mjs";

const QT = "0e267200-0000-4000-8000-000000000001"; // Quản trị + Quyền xoá

function dung() {
  const w = setup();
  seedStaff(w.sqlite, { id: QT, phone: "0907267201", name: "Quản Trị Xoá Chuyến", perms: ["ADMIN", "DATA_TRASH"] });
  return w;
}
type W = ReturnType<typeof dung>;
type Res = { status: number; text: string; json: any };
const goi = (w: W, as: string, method: string, duong: string, body?: unknown): Promise<Res> => w.call(method, duong, { as, body });
const ma = (r: Res) => r.json?.error?.code as string | undefined;
const dem = (w: W, sql: string, ...a: unknown[]) => (w.q(sql, ...a)[0] as { n: number }).n;
const LY_DO_KP = { lyDo: "Xoá nhầm, lấy lại" };

/** Route thật của module (dựng bằng esbuild — khuôn src/hanh-khach-khong-lo-ten.test.ts). */
async function routeVanChuyen(): Promise<string[]> {
  const built = await esbuild.build({ entryPoints: [new URL("./index.ts", import.meta.url).pathname], bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false });
  const mod = (await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString("base64")}`)) as Record<string, AppModule>;
  return mod.vanChuyenModule!.routes.map((r) => `${r.method} ${r.path}`);
}

/**
 * Chuyến A (xe công ty, tài xế DRIVER, một khách) chạy TRỌN tới «Hoàn tất» qua route văn phòng; giữa chừng tài xế A gửi rồi rút một đề nghị chuyển khách sang chuyến B
 * (tài xế DRIVER2, cùng ngày) — để danh sách đề nghị có dòng trỏ A. Trả A, B.
 */
async function chuyenDaChay(w: W) {
  const a = await chuyenSan(w, { soNguoi: 1 });
  const b = await taoChuyen(w, { xe: xe(w), taiXe: `pty-${DRIVER2}`, bd: "16:00", kt: "17:00" });
  denGio("12:40");
  assert.equal((await tienDo(w, "van-phong", a.id, "xuat-ben")).status, 200, "xuất bến");
  const gui = await goi(w, DRIVER, "POST", `/api/van-chuyen/cuoc-cua-toi/${a.id}/de-nghi`, { requestId: uuid(), denChuyenId: b.chuyen.id, phamVi: "STOP", diemId: a.diemDon });
  assert.equal(gui.status, 200, `gửi đề nghị: ${gui.text}`);
  const rut = await goi(w, DRIVER, "POST", `/api/van-chuyen/de-nghi/${gui.json.deNghi.id}/rut`, { requestId: uuid() });
  assert.equal(rut.status, 200, `rút đề nghị: ${rut.text}`);
  for (const d of [`diem/${a.diemDon}/da-toi`, `phan-bo/${a.suat[0]}/don`, `diem/${a.diemTra}/da-toi`, `phan-bo/${a.suat[0]}/tra`, "ket-thuc"]) {
    const r = await tienDo(w, "van-phong", a.id, d);
    assert.equal(r.status, 200, `${d}: ${r.text}`);
  }
  assert.equal(w.q("SELECT status s FROM vc_trip WHERE id = ?", a.id)[0].s, "ENDED");
  return { a, b: b.chuyen.id as string };
}

/** Chuyến A có mặt ở từng danh sách? (mỗi mục một vai, một route). */
async function coMat(w: W, a: { id: string; don: { id: string } }, b: string) {
  const lich = (await goi(w, SALES, "GET", `/api/van-chuyen/lich?ngay=${NGAY}`)).json;
  const cuoc = (await goi(w, DRIVER, "GET", `/api/van-chuyen/cuoc-cua-toi?tu=${NGAY}&den=${NGAY}`)).json;
  const xeDon = (await goi(w, SALES, "GET", `/api/van-chuyen/xe-cua-don/${a.don.id}`)).json;
  const banXe = (await goi(w, ADM, "GET", `/api/van-chuyen/ban-xe?tu=${NGAY}`)).json;
  const deNghi = (await goi(w, SALES, "GET", `/api/van-chuyen/de-nghi?ngay=${NGAY}`)).json;
  const deNghiB = (await goi(w, DRIVER2, "GET", "/api/van-chuyen/de-nghi-cua-toi")).json;
  return {
    lich: lich.chuyen.some((c: { id: string }) => c.id === a.id),
    cuocCuaToi: cuoc.chuyen.some((c: { id: string }) => c.id === a.id),
    xeCuaDon: xeDon.chang.some((c: { xe: unknown[] }) => c.xe.length > 0),
    banXe: banXe.chuyen.some((c: { id: string }) => c.id === a.id),
    deNghi: deNghi.deNghi.some((d: { tuChuyenId: string }) => d.tuChuyenId === a.id),
    deNghiCuaToi: deNghiB.guiToi.some((d: { tuChuyenId: string; denChuyenId: string }) => d.tuChuyenId === a.id && d.denChuyenId === b),
  };
}
const MOI_DANH_SACH = ["lich", "cuocCuaToi", "xeCuaDon", "banXe", "deNghi", "deNghiCuaToi"] as const;

test("Chuyến đã xoá rời MỌI danh sách (lịch, cuốc của tài xế, xe của đơn, lịch xe bận, đề nghị chuyển khách ×2); mở thẳng 410 (Quản trị hệ thống mở được, có cờ daXoa); khôi phục thì về lại", async () => {
  const tat = batDongHo();
  try {
    const w = dung();
    const { a, b } = await chuyenDaChay(w);
    // Đối chứng: trước khi xoá, chuyến có ở mọi danh sách.
    assert.deepEqual(await coMat(w, a, b), Object.fromEntries(MOI_DANH_SACH.map((k) => [k, true])), "chống bài rỗng: trước khi xoá chuyến phải có ở mọi danh sách");
    const x = await goi(w, QT, "POST", `/api/van-chuyen/chuyen/${a.id}/xoa`, { lyDo: "Chuyến thử" });
    assert.equal(x.status, 200, x.text);
    assert.deepEqual(await coMat(w, a, b), Object.fromEntries(MOI_DANH_SACH.map((k) => [k, false])), "chuyến đã xoá rời mọi danh sách");
    // Chuyến B (không xoá) vẫn ở lịch.
    assert.ok((await goi(w, SALES, "GET", `/api/van-chuyen/lich?ngay=${NGAY}`)).json.chuyen.some((c: { id: string }) => c.id === b), "chuyến khác vẫn ở lịch");

    // Mở thẳng: 410 da_xoa cho mọi người; Quản trị hệ thống (data.restore) mở được chi tiết, có cờ daXoa.
    for (const [as, d] of [
      [SALES, `/api/van-chuyen/chuyen/${a.id}`], [ADM, `/api/van-chuyen/chuyen/${a.id}`], [ACC, `/api/van-chuyen/chuyen/${a.id}/chi-phi`],
      [SALES, `/api/van-chuyen/chuyen/${a.id}/cuu-ho`], [SALES, `/api/van-chuyen/chuyen/${a.id}/xe-nhan`],
    ] as const) {
      const r = await goi(w, as, "GET", d);
      assert.equal(r.status, 410, `${as} ${d}: ${r.text}`);
      assert.equal(ma(r), "da_xoa");
    }
    const sup = await goi(w, SUP, "GET", `/api/van-chuyen/chuyen/${a.id}`);
    assert.equal(sup.status, 200, sup.text);
    assert.equal(sup.json.daXoa, true, "Quản trị hệ thống mở chuyến đã xoá: có cờ daXoa");
    assert.equal(sup.json.chuyen.id, a.id);
    assert.equal((await goi(w, SUP, "GET", `/api/van-chuyen/chuyen/${a.id}/chi-phi`)).status, 200);
    // Route tài xế: chuyến đã xoá như chuyến không phải của mình ⇒ 404.
    for (const d of [`/api/van-chuyen/cuoc-cua-toi/${a.id}`, `/api/van-chuyen/cuoc-cua-toi/${a.id}/xe-nhan`]) {
      const r = await goi(w, DRIVER, "GET", d);
      assert.equal(r.status, 404, `${d}: ${r.text}`);
    }
    // Chuyến ĐÍCH trong THÂN là chuyến đã xoá (chuyến trên đường dẫn là B — còn sống) ⇒ 410: dời khách, gửi đề nghị (tài xế), văn phòng gửi thay đề nghị cứu hộ.
    for (const [as, d, than] of [
      [SALES, `/api/van-chuyen/chuyen/${b}/doi`, { version: 1, requestId: uuid(), denChuyenId: a.id, denVersion: 1, suatIds: [uuid()] }],
      [DRIVER2, `/api/van-chuyen/cuoc-cua-toi/${b}/de-nghi`, { requestId: uuid(), denChuyenId: a.id, phamVi: "STOP", diemId: uuid() }],
      [SALES, `/api/van-chuyen/chuyen/${b}/cuu-ho`, { requestId: uuid(), denChuyenId: a.id, phamVi: "ONBOARD", noiGap: { diaDiemId: LOC } }],
    ] as const) {
      const r = await goi(w, as, "POST", d, than);
      assert.equal(r.status, 410, `${d} (đích đã xoá): ${r.text}`);
      assert.equal(ma(r), "da_xoa");
    }

    // Khôi phục: về lại mọi danh sách, mở thẳng được, không còn cờ daXoa.
    assert.equal((await goi(w, SUP, "POST", `/api/van-chuyen/chuyen/${a.id}/khoi-phuc`, LY_DO_KP)).status, 200);
    assert.deepEqual(await coMat(w, a, b), Object.fromEntries(MOI_DANH_SACH.map((k) => [k, true])), "khôi phục ⇒ về lại mọi danh sách");
    const lai = await goi(w, SALES, "GET", `/api/van-chuyen/chuyen/${a.id}`);
    assert.equal(lai.status, 200, lai.text);
    assert.ok(!lai.json.daXoa, "chuyến đã khôi phục không mang cờ daXoa");
    assert.equal((await goi(w, DRIVER, "GET", `/api/van-chuyen/cuoc-cua-toi/${a.id}`)).status, 200);
  } finally { tat(); }
});

test("Bảng kê tiền xe: chuyến xe thuê đã xoá rời bảng kê; mở chi phí 410", async () => {
  const tat = batDongHo();
  try {
    const w = dung();
    const nx = nhaXeKhung(w);
    const c = await taoChuyen(w, { xe: xeNhaXe(w, nx), taiXe: taiXeNhaXe(w, nx) });
    const id = c.chuyen.id as string;
    const bangKe = async () => (await goi(w, ACC, "GET", `/api/van-chuyen/chi-phi?tu=${NGAY}&den=${NGAY}`)).text.includes(id);
    assert.equal(await bangKe(), true, "chống bài rỗng: chuyến xe thuê có ở bảng kê");
    w.sqlite.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(id);
    const at = new Date().toISOString();
    w.sqlite.prepare("INSERT INTO vc_trip_trash (id, trip_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)")
      .run(uuid(), id, at, QT, at, QT, at, QT);
    assert.equal(await bangKe(), false, "chuyến đã xoá rời bảng kê");
    const r = await goi(w, ACC, "GET", `/api/van-chuyen/chuyen/${id}/chi-phi`);
    assert.equal(r.status, 410, r.text);
  } finally { tat(); }
});

test("MỌI route ghi …/chuyen/:id* và …/cuoc-cua-toi/:id/* (trừ chính Xoá / Khôi phục) trên chuyến đã xoá ⇒ 410 da_xoa, không ghi gì — kể cả Quản trị hệ thống", async () => {
  const tat = batDongHo();
  try {
    const w = dung();
    const { a } = await chuyenDaChay(w);
    assert.equal((await goi(w, QT, "POST", `/api/van-chuyen/chuyen/${a.id}/xoa`, {})).status, 200);
    const routes = (await routeVanChuyen()).filter((k) => /^(POST|PUT) \/api\/van-chuyen\/(chuyen\/:id|cuoc-cua-toi\/:id)(\/|$)/.test(k) && !/\/(xoa|khoi-phuc)$/.test(k));
    assert.ok(routes.length >= 38, `chống bài rỗng: ${routes.length} route ghi`);
    const truoc = {
      suKien: dem(w, "SELECT count(*) n FROM vc_trip_event"), nhatKy: dem(w, "SELECT count(*) n FROM audit_log"), chiPhi: dem(w, "SELECT count(*) n FROM vc_trip_cost_line"),
      phienBan: w.q("SELECT version v FROM vc_trip WHERE id = ?", a.id)[0].v,
    };
    const loi: string[] = [];
    for (const k of routes) {
      const [method, mau] = k.split(" ") as [string, string];
      const duong = mau.replace(":id", a.id).replace(":sid", a.diemDon).replace(":aid", a.suat[0]);
      const laTaiXe = mau.includes("/cuoc-cua-toi/");
      const r = await goi(w, laTaiXe ? DRIVER : SUP, method, duong, { requestId: uuid(), version: 1, denChuyenId: a.id });
      // Từ chối: tài xế công ty không có ô trip.refuse ⇒ 403 trước mọi truy vấn (cổng quyền đứng trước cổng «đã xoá»).
      const mong = k.endsWith("/tu-choi") ? 403 : 410;
      if (r.status !== mong || (mong === 410 && ma(r) !== "da_xoa")) loi.push(`${k}: ${r.status} ${r.text.slice(0, 160)}`);
    }
    assert.deepEqual(loi, []);
    assert.deepEqual({
      suKien: dem(w, "SELECT count(*) n FROM vc_trip_event"), nhatKy: dem(w, "SELECT count(*) n FROM audit_log"), chiPhi: dem(w, "SELECT count(*) n FROM vc_trip_cost_line"),
      phienBan: w.q("SELECT version v FROM vc_trip WHERE id = ?", a.id)[0].v,
    }, truoc, "không ghi gì");
  } finally { tat(); }
});
