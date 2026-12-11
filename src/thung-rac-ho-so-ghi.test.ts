// BÀI QUÉT ĐƯỜNG GHI CỦA HỒ SƠ VÀ TÀI KHOẢN ĐÃ XOÁ — phần TĨNH (ADR-0238 Phần 2, Task 4 Bước 2; ADR-0238 Đ1; ADR-0164 Đ4 «từ chối … mọi lệnh sửa nó»; Hiến chương 5.1).
// Kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-2-ho-so-tai-khoan.md; ruling 3, 5 của sổ điều phối. Khuôn luật CONG_DON_DA_XOA của src/route-write-guard.test.ts (Phần 1).
// Danh sách và lý do: tests/audit/thung-rac-ho-so-ghi-ds.mjs. Bộ gom route và bộ bắt «kết quả cổng phải được dùng» DÙNG CHUNG với route-write-guard: tests/audit/gom-route.mjs.
//
// LUẬT (phân tích tĩnh trên thân handler đã che chuỗi / chú thích):
//   (1) MỌI route POST / PUT / PATCH / DELETE đã đăng ký thuộc ĐÚNG MỘT nhóm: «qua cổng» (thân GỌI `chanGhiHoSoDaXoa(` hoặc `chanGhiTaiKhoanDaXoa(` và DÙNG kết quả — lời gọi
//       đứng trơ, kể cả `await ctx.chanGhi…(id);`, không tính), «không chạm», «miễn», «chưa gắn cổng». Chưa xếp hoặc hai nhóm ⇒ đỏ.
//   (2) «Qua cổng»: MỖI lời gọi cổng có dùng kết quả đứng SAU lời hỏi quyền đầu tiên (không trả 410 trước bước kiểm quyền — ghế không thấy bản ghi sẽ dò được bản ghi nào đã xoá),
//       TRƯỚC `.batch(` và `json(` đầu tiên của thân.
//   (3) Danh sách không thừa: mục là route ghi có thật; lý do «không chạm» / «miễn» và ghi chú «chưa gắn cổng» ≥ 40 ký tự; mục «chưa gắn cổng» có task đúng module (ruling 3), cổng hợp lệ; ba danh
//       sách rời nhau; số mục «miễn» = TRAN_MIEN_HO_SO, «chưa gắn cổng» = TRAN_CHUA_GAN_CONG_HO_SO (gỡ mục thì hạ trần cùng lần lưu; trần không vượt số lúc lập ghi ở bài —
//       chỉ được hạ); route «qua cổng» + «chưa gắn cổng»
//       ≥ SAN_CAN_CONG_HO_SO (gỡ một mục «chưa gắn cổng» mà không gắn cổng ⇒ đỏ); đường dẫn mang mã hồ sơ / tài khoản (MANG_MA_HO_SO) không được «không chạm».
//   (4) Chống bài rỗng: số route ghi ≥ 350; route đã biết của mỗi nhóm có mặt đúng nhóm.
//   (5) Bộ bắt tự kiểm trên đoạn mã mẫu cho hai tên cổng mới (bảng ca CHUNG caTuKiemCong — cùng bảng luật CONG_DON_DA_XOA chạy cho chanGhiDonDaXoa — cộng ca riêng).
// BÀI CHẠY THẬT (Task 5 Bước 4): src/thung-rac-ho-so-route-ghi.test.ts — ghế từng thấy bản ghi ⇒ 410, ghế không thấy giữ 403 / 404 (khuôn src/thung-rac-route-ghi.test.ts của Phần 1) cho
// các route accounts, parties, tổ chức, phiếu tự khai đã gắn cổng; route Task 6 gắn cổng thì thêm ca vào đó. (6) Bảng sống DA_GAN_CONG_HO_SO: route qua cổng gọi ĐÚNG tập cổng của loại.
// GIỚI HẠN (như CONG_DON_DA_XOA): canh QUÊN, không canh CỐ Ý — không biết mã đưa vào cổng có đúng hồ sơ / tài khoản của route không, không biết cổng hồ sơ hay cổng tài khoản mới
// đúng loại; «sau lời hỏi quyền đầu tiên» không bảo đảm sau MỌI cổng xem. Chỉ đọc THÂN route ở index.ts / TEP_ROUTE_PHU: lời gọi cổng trong hàm mà thân route gọi tới (vd
// dang-ky/*-route.ts, parties/to-chuc-route.ts) KHÔNG được thấy — Task 5 / 6 đặt lời gọi cổng ngay trong thân route. Xếp «không chạm» dựa vào người xếp đọc thân; máy chỉ
// chặn đường dẫn mang mã.
import { test } from "node:test";
import assert from "node:assert/strict";
import { maskSource } from "../scripts/source-mask-lib.mjs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { WRITE_METHODS, caTuKiemCong, collectRoutes, key, loiThuTuCong as loiThuTuCongChung, viTriCongDaDung, type RouteInfo } from "../tests/audit/gom-route.mjs";
import {
  CHUA_GAN_CONG_HO_SO, DA_GAN_CONG_HO_SO, HAM_CUA_LOAI_CONG, KHONG_CHAM_HO_SO, LOAI_CONG, MANG_MA_HO_SO, MIEN_GHI_HO_SO, MODULE_TASK_5, SAN_CAN_CONG_HO_SO, TASK_CONG, TRAN_CHUA_GAN_CONG_HO_SO,
  TRAN_MIEN_HO_SO,
} from "../tests/audit/thung-rac-ho-so-ghi-ds.mjs";

interface MucChuaGanCong { task: string; cong: string; ghiChu: string }

/** Hai cổng ghi của Phần 2 (ruling 3). Thêm tên = đổi bài này (người rà thấy). */
const CONG_HO_SO = ["chanGhiHoSoDaXoa", "chanGhiTaiKhoanDaXoa"] as const;
const KHONG_CHAM = KHONG_CHAM_HO_SO as Record<string, string>;
const MIEN = MIEN_GHI_HO_SO as Record<string, string>;
const CHUA = CHUA_GAN_CONG_HO_SO as Record<string, MucChuaGanCong>;

/** Mỗi tên cổng có lời gọi dùng kết quả trong thân (đã che) ⇒ [tên, vị trí tên hàm]. */
const congDaDung = (masked: string): [string, number][] =>
  CONG_HO_SO.map((ten) => [ten, viTriCongDaDung(masked, ten)] as [string, number]).filter(([, v]) => v !== -1);

/** Luật (2) trên một thân đã che: lỗi thứ tự của từng lời gọi cổng có dùng kết quả (rỗng = đạt). MỘT bản chung với CONG_DON_DA_XOA (`loiThuTuCong` của tests/audit/gom-route.mjs). */
const loiThuTuCong = (masked: string): string[] => loiThuTuCongChung(masked, CONG_HO_SO);

const BANG_CONG = DA_GAN_CONG_HO_SO as Record<string, string>;
const HAM_LOAI = HAM_CUA_LOAI_CONG as Record<string, readonly string[]>;
/**
 * Luật bảng sống «route → cổng bắt buộc» (Task 5 Bước 4): `quaCong` = route qua cổng → tên các hàm cổng thân DÙNG kết quả; `bang` = DA_GAN_CONG_HO_SO; `chua` = khoá CHUA_GAN_CONG_HO_SO.
 * Trả danh sách lỗi (rỗng = đạt). Hàm thuần để bài tự kiểm trên dữ liệu mẫu.
 */
export function loiBangCong(quaCong: ReadonlyMap<string, readonly string[]>, bang: Readonly<Record<string, string>>, chua: ReadonlySet<string>): string[] {
  const loi: string[] = [];
  for (const [k, ham] of quaCong) {
    const loai = bang[k];
    if (loai === undefined) { loi.push(`${k}: qua cổng mà chưa có tên ở DA_GAN_CONG_HO_SO — chép loại cổng từ trường «cong» của mục CHUA_GAN_CONG_HO_SO vừa gỡ`); continue; }
    const can = HAM_LOAI[loai];
    if (!can) { loi.push(`${k}: loại cổng «${loai}» không thuộc ${(LOAI_CONG as string[]).join(" / ")}`); continue; }
    const thieu = can.filter((h) => !ham.includes(h));
    const thua = ham.filter((h) => !can.includes(h));
    if (thieu.length) loi.push(`${k}: bảng ghi cổng «${loai}» mà thân không gọi (dùng kết quả) ${thieu.join(", ")}`);
    if (thua.length) loi.push(`${k}: thân gọi ${thua.join(", ")} ngoài loại «${loai}» của bảng — sửa loại có chủ đích (vd «cả hai»)`);
  }
  for (const k of Object.keys(bang)) {
    if (!quaCong.has(k)) loi.push(`${k}: có tên ở DA_GAN_CONG_HO_SO mà thân không qua cổng`);
    if (chua.has(k)) loi.push(`${k}: có tên ở cả DA_GAN_CONG_HO_SO và CHUA_GAN_CONG_HO_SO`);
  }
  return loi;
}

const routes = collectRoutes() as RouteInfo[];
const ghi = routes.filter((r) => WRITE_METHODS.has(r.method));
const ghiTheoKhoa = new Map(ghi.map((r) => [key(r.method, r.path), r]));

test("CONG_HO_SO_DA_XOA: mọi route ghi đã đăng ký thuộc ĐÚNG MỘT nhóm — qua cổng hồ sơ / tài khoản (sau lời hỏi quyền đầu tiên, trước lô ghi và thân trả về), không chạm, miễn, hoặc chưa gắn cổng", () => {
  assert.ok(ghi.length >= 350, `chống bài rỗng: ${ghi.length} route ghi`);
  const loi: string[] = [];
  let quaCong = 0;
  for (const r of ghi) {
    const k = key(r.method, r.path);
    const masked = maskSource(r.body);
    const cong = congDaDung(masked);
    const nhom = [cong.length > 0 && "qua cổng", k in KHONG_CHAM && "không chạm", k in MIEN && "miễn", k in CHUA && "chưa gắn cổng"].filter(Boolean);
    if (nhom.length !== 1) {
      loi.push(`${k} (${r.module}): ${nhom.length === 0
        ? "CHƯA XẾP NHÓM — gọi chanGhiHoSoDaXoa(<mã hồ sơ>) / chanGhiTaiKhoanDaXoa(<mã tài khoản>) trong thân route sau cổng quyền, hoặc khai ở tests/audit/thung-rac-ho-so-ghi-ds.mjs"
        : `ở ${nhom.join(" + ")} (gắn cổng xong thì gỡ mục khỏi danh sách)`}`);
      continue;
    }
    if (cong.length === 0) continue;
    quaCong++;
    for (const l of loiThuTuCong(masked)) loi.push(`${k}: ${l}`);
  }
  assert.deepEqual(loi, []);
  const chua = Object.keys(CHUA).length;
  assert.ok(quaCong + chua >= SAN_CAN_CONG_HO_SO,
    `route qua cổng (${quaCong}) + chưa gắn cổng (${chua}) = ${quaCong + chua} < SAN_CAN_CONG_HO_SO ${SAN_CAN_CONG_HO_SO}: một mục «chưa gắn cổng» rời danh sách mà không gắn cổng — gắn cổng, hoặc nói vì sao xếp lúc lập là sai rồi hạ sàn`);
});

test("CONG_HO_SO_DA_XOA: ba danh sách không thừa, rời nhau — mục là route ghi CÓ THẬT, có lý do; «chưa gắn cổng» đúng task, đúng loại cổng; trần chỉ hạ; đường dẫn mang mã không «không chạm»", () => {
  const loi: string[] = [];
  for (const [ten, ds] of [["KHONG_CHAM_HO_SO", KHONG_CHAM], ["MIEN_GHI_HO_SO", MIEN]] as const) {
    for (const [k, lyDo] of Object.entries(ds)) {
      if (!ghiTheoKhoa.has(k)) loi.push(`${ten}: ${k} không còn là route ghi — gỡ mục`);
      if (typeof lyDo !== "string" || lyDo.trim().length < 40) loi.push(`${ten}: ${k} thiếu lý do (≥ 40 ký tự)`);
    }
  }
  for (const [k, m] of Object.entries(CHUA)) {
    const r = ghiTheoKhoa.get(k);
    if (!r) {
      loi.push(`CHUA_GAN_CONG_HO_SO: ${k} không còn là route ghi — gỡ mục`);
      continue;
    }
    const taskDung = (MODULE_TASK_5 as string[]).includes(r.module) ? "Task 5 Bước 4" : "Task 6 Bước 1";
    if (!(TASK_CONG as string[]).includes(m?.task) || m.task !== taskDung) loi.push(`CHUA_GAN_CONG_HO_SO: ${k} (module ${r.module}) phải do «${taskDung}» nhận (ruling 3), đang ghi «${m?.task}»`);
    if (!(LOAI_CONG as string[]).includes(m?.cong)) loi.push(`CHUA_GAN_CONG_HO_SO: ${k}: cổng phải là một trong ${(LOAI_CONG as string[]).join(" / ")}`);
    if (typeof m?.ghiChu !== "string" || m.ghiChu.trim().length < 40) loi.push(`CHUA_GAN_CONG_HO_SO: ${k}: thiếu ghi chú vì sao cần cổng (≥ 40 ký tự)`);
  }
  const trung = Object.keys(KHONG_CHAM).filter((k) => k in MIEN || k in CHUA).concat(Object.keys(MIEN).filter((k) => k in CHUA));
  for (const k of trung) loi.push(`${k}: có tên ở hai danh sách`);
  for (const k of Object.keys(KHONG_CHAM)) {
    if (MANG_MA_HO_SO.test(k.slice(k.indexOf(" ") + 1))) loi.push(`KHONG_CHAM_HO_SO: ${k} mang mã hồ sơ / tài khoản trong đường dẫn — phải qua cổng, «chưa gắn cổng» hoặc «miễn» có tên`);
  }
  assert.deepEqual(loi, []);
  const soMien = Object.keys(MIEN).length;
  const soChua = Object.keys(CHUA).length;
  // Trần «chỉ hạ» (vòng sửa 1 — soát Minor 2, người điều phối nâng lên Important): số mục PHẢI BẰNG trần, nên mục rời danh sách mà không hạ trần cùng lần lưu ⇒ đỏ
  // (không để chỗ trống cho mục mới chui vào sau); trần không vượt số lúc lập ghi thẳng dưới đây (nâng trần = sửa bài này, người rà thấy).
  assert.equal(soMien, TRAN_MIEN_HO_SO,
    `nhóm miễn ${soMien} mục ≠ TRAN_MIEN_HO_SO ${TRAN_MIEN_HO_SO} — gỡ mục miễn thì hạ TRAN_MIEN_HO_SO trong CÙNG lần lưu; thêm mục miễn = nới hàng rào, trình người điều phối`);
  assert.equal(soChua, TRAN_CHUA_GAN_CONG_HO_SO,
    `nhóm chưa gắn cổng ${soChua} mục ≠ TRAN_CHUA_GAN_CONG_HO_SO ${TRAN_CHUA_GAN_CONG_HO_SO} — gắn cổng xong, gỡ mục thì hạ TRAN_CHUA_GAN_CONG_HO_SO trong CÙNG lần lưu; nhóm tạm rỗng ở cuối Task 6`);
  // 39 lúc lập 04/12/2026; Task 3 nâng đúng +4 (ruling 10a): POST /api/parties/:id/xoa, POST /api/parties/:id/khoi-phuc, POST /api/staff/:id/xoa, POST /api/staff/:id/khoi-phuc.
  // + 1 (ruling 17, Task 5 vòng 2): POST /api/dang-ky/phieu/gui — route công khai, mã của tổ chức đã xoá trả giống mã không có (lọc ở nguồn).
  // + 1 (ruling 19, Task 5 vòng 3): POST /api/dang-ky/phieu/rut — route công khai, không 410 (dò); ruling 16 làm route không gặp tổ chức đã xoá.
  // + 4 (ruling 25, Task 6 phần 2): POST /api/van-chuyen/chuyen/:id/chi-phi/dieu-chinh, …/dao, …/chup-lai, …/gia-thoa-thuan — lệnh sổ chi phí chuyến (ADR-0165 Đ3).
  // − 2 (ruling 32): …/chup-lai, …/gia-thoa-thuan sang «qua cổng» (lưới — chỉ chạy trên chuyến chưa xuất bến).
  // − 2 (vòng sửa 1 Task 6 phần 2, soát m1; ruling 25 «miễn chỉ cho chuyến đã chạy»): …/dieu-chinh, …/dao sang «qua cổng» trên chuyến chưa chạy xong.
  // − 19 (đợt sửa cuối Task 7b mục 13; soát Task 4 Bước 2, nhỏ 5): POST /api/parties/anh-can-xoa/xoa và mười tám lệnh sổ tiền không nhận mã hồ sơ / tài khoản sang «không chạm».
  // + 4 (ruling 35): approve yêu cầu điều chỉnh, xác nhận khoản thu của bên kia, xác nhận khoản công ty nhận, xác nhận khoản nộp — bốn lệnh tạo dòng tiền mới trỏ bên lấy gián tiếp (nay «qua cổng» — ruling 38)
  // (sửa lại chỗ thu quá tay ở Task 7b mục 13, không phải nới; vẫn dưới 45 trước đó).
  // + 1 (ruling 37(a), kiểm bổ sung I-2): POST /api/van-chuyen/chuyen/:id/huy rời «không chạm» (nay «qua cổng» — ruling 39).
  // − 8 (ruling 38, T2-A): tám lệnh sổ tiền ghi dòng tiền mới sang «qua cổng». − 5 (ruling 39): ghi / huỷ phân định, chuyển cọc, sửa khoản thu đã ghi, huỷ chuyến.
  // + 2 (ADR-0263, chủ dự án duyệt 11/12/2026): hai route công khai «Quên mã PIN».
  assert.ok(TRAN_MIEN_HO_SO <= 20, "TRAN_MIEN_HO_SO chỉ được giảm (+ 2 ADR-0263: hai route Quên mã PIN; − 5 ruling 39, − 8 ruling 38: lệnh ghi dòng tiền mới sang «qua cổng»; + 1 ruling 37(a): POST /api/van-chuyen/chuyen/:id/huy;39 lúc lập 04/12/2026 + 4 route Xoá / Khôi phục hồ sơ, tài khoản của Task 3 — ruling 10a + 1 POST /api/dang-ky/phieu/gui — ruling 17 + 1 POST /api/dang-ky/phieu/rut — ruling 19; bốn lệnh sổ chi phí chuyến của ruling 25 đã sang «qua cổng» — ruling 32, vòng sửa 1 m1; − 19 route không nhận mã sang «không chạm» — Task 7b mục 13)");
  assert.ok(TRAN_CHUA_GAN_CONG_HO_SO <= 77, "TRAN_CHUA_GAN_CONG_HO_SO chỉ được giảm (77 lúc lập 04/12/2026; 0 ở cuối Task 6)");
  // 77 lúc lập − 1 (ruling 17: POST /api/dang-ky/phieu/gui không cần cổng — xếp lúc lập là sai, nay miễn) − 1 (ruling 19: POST /api/dang-ky/phieu/rut, cùng lý do)
  // − 4 (ruling 25: bốn lệnh chi phí chuyến xe thuê là lệnh sổ tiền, thân không nhận mã hồ sơ — xếp lúc lập là sai, nay miễn) + 2 (ruling 32: hai lệnh đặt giá qua cổng làm lưới)
  // + 2 (vòng sửa 1 Task 6 phần 2, soát m1: điều chỉnh, đảo dòng qua cổng trên chuyến chưa chạy xong — siết).
  assert.equal(SAN_CAN_CONG_HO_SO, 75, "SAN_CAN_CONG_HO_SO = số route cần cổng lúc lập (77, 04/12/2026) − 1 (ruling 17) − 1 (ruling 19) − 4 (ruling 25) + 2 (ruling 32) + 2 (vòng sửa 1 m1); hạ sàn phải nói vì sao xếp lúc lập là sai");
});

test("CONG_HO_SO_DA_XOA: bộ gom thấy route đã biết ở đúng nhóm (chống bài rỗng); MANG_MA_HO_SO bắt đúng khuôn", () => {
  const nhomCua = (k: string) => (k in KHONG_CHAM ? "không chạm" : k in MIEN ? "miễn" : k in CHUA ? "chưa gắn cổng" : congDaDung(maskSource(ghiTheoKhoa.get(k)?.body ?? "")).length ? "qua cổng" : "chưa xếp");
  const biet: [string, string][] = [
    ["POST /api/account/change-pin", "không chạm"], ["PUT /api/catalog/:code/chi-tiet", "không chạm"], ["POST /api/van-chuyen/chuyen/:id/xuat-ben", "không chạm"],
    ["POST /api/parties/phieu-xoa/:pid/thuc-hien", "miễn"], ["POST /api/auth/login", "miễn"], ["POST /api/ledger/phan-dinh/:id/quyet", "miễn"], ["POST /api/ledger/settlements", "qua cổng"],
    ["PATCH /api/staff/:id", "qua cổng"], ["PUT /api/parties/:id", "qua cổng"], ["POST /api/van-chuyen/chuyen", "qua cổng"], ["POST /api/orders", "qua cổng"],
  ];
  for (const [k, n] of biet) {
    assert.ok(ghiTheoKhoa.has(k), `không bóc được ${k} — bộ gom route hỏng?`);
    assert.equal(nhomCua(k), n, `${k} phải ở nhóm «${n}» (hoặc đã qua cổng — thì sửa ca này)`);
  }
  for (const p of ["/api/parties/:id", "/api/parties/:id/contacts/:cid/end", "/api/staff/:id/reset-pin", "/api/to-chuc/:id/roi", "/api/pricing/ho-so/:id/muc-rieng",
    "/api/tra-sau/han-muc/:partyId/ngung", "/api/feedback/admin/teams/:id/members/:staffId",
    "/api/parties/xac-minh/:pid/xem-so", "/api/parties/phieu-xoa/:pid/thuc-hien"]) assert.ok(MANG_MA_HO_SO.test(p), `MANG_MA_HO_SO phải bắt ${p}`); // :pid của phiếu gắn hồ sơ — Task 7b mục 13
  for (const p of ["/api/parties", "/api/parties/cua-toi/phieu/:pid/rut", "/api/parties/cua-toi/phieu-xoa/:pid/rut", "/api/staff/quyen-xoa-theo-vai", "/api/staff/:idx",
    "/api/orders/:id", "/api/sessions/:id/revoke", "/api/van-chuyen/xe/:id"]) assert.ok(!MANG_MA_HO_SO.test(p), `MANG_MA_HO_SO không được bắt ${p}`);
});

test("CONG_HO_SO_DA_XOA: bộ bắt cổng hồ sơ / tài khoản nhận đúng khuôn, từ chối khuôn lách; luật thứ tự (tự kiểm trên đoạn mã mẫu)", () => {
  for (const ten of CONG_HO_SO) {
    const ca = caTuKiemCong(ten) as [string, boolean, string][];
    assert.ok(ca.length >= 11, "chống bài rỗng: bảng ca tự kiểm chung");
    for (const [than, ky, loi] of ca) assert.equal(viTriCongDaDung(maskSource(than), ten) !== -1, ky, `${ten} — ${loi}: ${than}`);
  }
  const thu = (than: string) => congDaDung(maskSource(than)).map(([ten]) => ten);
  assert.deepEqual(thu(`{ const x = await chanGhiDonDaXoa(id); if (x) return x; }`), [], "cổng ĐƠN không thay cổng hồ sơ / tài khoản");
  assert.deepEqual(thu(`{ const x = await chanGhiHoSoDaXoaCu(id); if (x) return x; }`), [], "tên dài hơn không tính");
  assert.deepEqual(thu(`{ const x = await ctx.chanGhiTaiKhoanDaXoa(id); if (x) return x; const y = await ctx.chanGhiHoSoDaXoa(p); if (y) return y; }`), ["chanGhiHoSoDaXoa", "chanGhiTaiKhoanDaXoa"]);
  assert.deepEqual(thu(`{ if (!can(staff, "x")) return F(); await chanGhiHoSoDaXoa(id); return json({}); }`), [], "P16 (d): await trơ không tính qua cổng");
  // Luật (2): thứ tự.
  assert.deepEqual(loiThuTuCong(maskSource(`{ if (!can(staff, "x")) return F(); const x = await ctx.chanGhiHoSoDaXoa(id); if (x) return x; await db.batch([]); return json({}); }`)), []);
  assert.equal(loiThuTuCong(maskSource(`{ const x = await chanGhiHoSoDaXoa(id); if (x) return x; if (!can(staff, "x")) return F(); return json({}); }`)).length, 1, "cổng trước lời hỏi quyền");
  assert.equal(loiThuTuCong(maskSource(`{ if (!can(staff, "x")) return F(); await db.batch([]); const x = await chanGhiTaiKhoanDaXoa(id); if (x) return x; }`)).length, 1, "cổng sau lô ghi");
  assert.equal(loiThuTuCong(maskSource(`{ if (!can(staff, "x")) return json({}); const x = await chanGhiHoSoDaXoa(id); if (x) return x; }`)).length, 1, "cổng sau thân trả về");
  assert.equal(loiThuTuCong(maskSource(`{ const a = await chanGhiHoSoDaXoa(p); if (a) return a; if (!can(staff, "x")) return F(); const b = await chanGhiTaiKhoanDaXoa(s); if (b) return b; }`)).length, 1,
    "hai cổng: mỗi cổng xét thứ tự riêng (cổng hồ sơ trước lời hỏi quyền, cổng tài khoản sau — một lỗi)");
  assert.equal(loiThuTuCong(maskSource(`{ const a = await chanGhiHoSoDaXoa(p); if (a) return a; const b = await chanGhiTaiKhoanDaXoa(s); if (b) return b; if (!can(staff, "x")) return F(); }`)).length, 2,
    "hai cổng cùng đứng trước lời hỏi quyền — hai lỗi");
});

test("CONG_HO_SO_DA_XOA: bảng sống «route → cổng bắt buộc» (DA_GAN_CONG_HO_SO) — mọi route qua cổng có tên, gọi ĐÚNG tập cổng của loại; mục nào cũng là route qua cổng, không còn ở nhóm tạm", () => {
  const quaCong = new Map<string, string[]>();
  for (const r of ghi) {
    const cong = congDaDung(maskSource(r.body)).map(([ten]) => ten);
    if (cong.length > 0) quaCong.set(key(r.method, r.path), cong);
  }
  assert.deepEqual(loiBangCong(quaCong, BANG_CONG, new Set(Object.keys(CHUA))), []);
  assert.equal(Object.keys(BANG_CONG).length, quaCong.size, "số mục bảng = số route qua cổng");
});

test("CONG_HO_SO_DA_XOA: luật bảng sống tự kiểm trên dữ liệu mẫu — thiếu tên, thiếu cổng của «cả hai», gọi cổng ngoài loại, mục không qua cổng, mục còn ở nhóm tạm đều đỏ", () => {
  const HS = "chanGhiHoSoDaXoa";
  const TK = "chanGhiTaiKhoanDaXoa";
  const qc = (m: Record<string, string[]>) => new Map(Object.entries(m));
  assert.deepEqual(loiBangCong(qc({ "POST /a": [HS], "POST /b": [TK], "POST /c": [HS, TK] }), { "POST /a": "hồ sơ", "POST /b": "tài khoản", "POST /c": "cả hai" }, new Set()), []);
  assert.equal(loiBangCong(qc({ "POST /a": [HS] }), {}, new Set()).length, 1, "qua cổng mà chưa có tên");
  assert.equal(loiBangCong(qc({ "POST /c": [HS] }), { "POST /c": "cả hai" }, new Set()).length, 1, "«cả hai» thiếu cổng tài khoản");
  assert.equal(loiBangCong(qc({ "POST /a": [TK] }), { "POST /a": "hồ sơ" }, new Set()).length, 2, "route «hồ sơ» gọi cổng tài khoản: thiếu cổng hồ sơ + gọi ngoài loại");
  assert.equal(loiBangCong(qc({}), { "POST /a": "hồ sơ" }, new Set()).length, 1, "mục không qua cổng");
  assert.equal(loiBangCong(qc({ "POST /a": [HS] }), { "POST /a": "hồ sơ" }, new Set(["POST /a"])).length, 1, "mục còn ở nhóm tạm");
  assert.equal(loiBangCong(qc({ "POST /a": [HS] }), { "POST /a": "hồ sơ lẫn tài khoản" }, new Set()).length, 1, "loại lạ");
});
