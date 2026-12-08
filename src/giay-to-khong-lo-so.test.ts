// HÀNG RÀO TOÀN TUYẾN — số giấy tờ của NGƯỜI không lọt ra ngoài (ADR-0040 D2: "nhật ký, Bảng tin, thông báo không bao giờ chứa số giấy tờ"; số CCCD, số bằng lái
// luôn che ở mọi DTO mặc định; số đầy đủ CHỈ ở route "xem đủ số"). Kế hoạch Task A16.
//   (1) ĐỦ TUYẾN (siết): tập route thật (phương thức + đường dẫn) của parties + van-chuyen có "/documents" hoặc "/giay-to" trong đường dẫn — lấy từ MÃ THẬT
//       (esbuild, như src/route-access.test.ts) — phải BẰNG tập khoá của TUYEN. Thêm route giấy tờ mới mà quên ca ở đây → đỏ.
//   (2) NHẬT KÝ: toàn bộ audit_log không chứa số đánh dấu nào (người lẫn xe — một luật chung, G4), không chứa nơi cấp đánh dấu.
//   (3) THÂN TRẢ VỀ: mọi lời gọi ở TUYEN trừ "xem đủ số", cộng GET /api/parties/:id, GET /api/van-chuyen/sap-het-han, GET /api/audit (Toàn quyền), không chứa số
//       đánh dấu của NGƯỜI (giấy tờ xe hiện đủ số — không phải dữ liệu cá nhân). Nơi cấp được hiện ở danh sách giấy tờ, KHÔNG ở nhật ký.
//   (4) Chống bài rỗng: thân "xem đủ số" CÓ đúng số.
// Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs). Mọi số ở đây là số GIẢ, đánh dấu để dò.
// Bài thứ hai (ADR-0049 Task A18 bước 1): ba route điều phối — GET /chuyen/:id, GET /cuoc-cua-toi/:id, POST …/xuat-ben — thêm luật quét NƠI CẤP (cuối tệp).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as esbuild from "esbuild";
import type { AppModule } from "./shared/router.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";
import { doNhatKyHang } from "../tests/audit/nhat-ky-hang.mjs";
import { DK_COOKIE, taoPhienDangKy } from "./modules/dang-ky/phien.ts";
import { DRIVER, DRIVER2, SALES, batDongHo, denGio, don, setup, taoChuyen, uuid, xe, xepHet } from "../tests/audit/dieu-phoi-khung.mjs";

async function routesOf(entry: string, exportName: string): Promise<string[]> {
  const built = await esbuild.build({ entryPoints: [new URL(entry, import.meta.url).pathname], bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false });
  const mod = (await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString("base64")}`)) as Record<string, AppModule>;
  return mod[exportName]!.routes.map((r) => `${r.method} ${r.path}`);
}
const TUYEN_THAT = [...(await routesOf("./modules/parties/index.ts", "partiesModule")), ...(await routesOf("./modules/van-chuyen/index.ts", "vanChuyenModule")), ...(await routesOf("./modules/dang-ky/index.ts", "dangKyModule"))]
  .filter((k) => /\/documents|\/giay-to|^\/api\/parties\/cua-toi|^\/api\/parties\/xac-minh|^\/api\/parties\/(phieu-xoa|anh-can-xoa)|^\/api\/dang-ky\/phieu\/:id(\/xem-so|\/tep\/:tid|\/xem-duyet|\/duyet)?$|^\/api\/dang-ky\/phieu(\/gui|\/rut)?$/.test(k.split(" ")[1]!)) // lát H-5: năm route xử lý phiếu xoá (ADR-0126) — KHÔNG bắt route khác; lát H-3: route "của tôi" (phiếu tự khai mang số giấy tờ) — không bắt /api/van-chuyen/ban/cua-toi; lát H-4: ba route xác minh phiếu (ADR-0125)
  .sort();

const ADM = "33333333-3333-4333-8333-333333333333";
const XM = "44444444-4444-4444-8444-444444444441"; // ADR-0219 Đ1: người xác minh phiếu đăng ký = Quản lý bán hàng (kèm mã Bán hàng)
const SUP = "77777777-7777-4777-8777-777777777777";
const SO_CCCD = "079888777666";
const SO_CCCD_MOI = "079888777665";
const SO_GPLX = "790888777666";
const SO_SUC_KHOE = "SK888777444";
// ADR-0124 (lát H-3): số + nơi cấp đánh dấu của PHIẾU TỰ KHAI (giá trị đề xuất — cũng không bao giờ rời máy chủ, kể cả với chính chủ).
const SO_PHIEU = "079666555444";
// ADR-0126 (lát H-5): giấy tờ của hồ sơ KHÔNG tài khoản bị ẩn danh hoá qua route Thực hiện — số + nơi cấp đánh dấu không được lọt vào xem trước / thực hiện / nhật ký.
const SO_XOA = "079777666555";
// ADR-0207 Đ9 (đợt 1 Task 6): bản khai của PHIẾU ĐĂNG KÝ (người chưa có tài khoản) — số + nơi cấp đánh dấu; chỉ route xem-so của phiếu được trả số đầy đủ, sau khi nhật ký đã ghi.
const SO_DK = "079333222111";
const NOI_DK = "NOI CAP DANG KY DANH DAU";
// ADR-0206 Đ6 (đợt 1 Task 4): bản khai gửi QUA ROUTE THẬT của người đăng ký (cookie đăng ký, chưa có tài khoản) — số + nơi cấp đánh dấu riêng.
const SO_DK2 = "079222111000";
const NOI_DK2 = "NOI CAP GUI QUA ROUTE DANH DAU";
// ADR-0212 Đ7 (đợt 2 Task 5): phần tổ chức của phiếu đăng ký gửi qua route thật — mã số thuế, số GPKD, nơi cấp đánh dấu (N3 trên phiếu); mã số thuế của hồ sơ tổ chức (R8: N3).
const MST_DK = "0377766655-002";
const GPKD_DK = "41B7 665544";
const NOI_GPKD_DK = "NOI CAP GPKD GUI DANH DAU";
const MST_HO_SO = "0366655544";
const DAU_SO_TO_CHUC = [MST_DK, "0377766655", GPKD_DK, "41B7665544", MST_HO_SO, NOI_GPKD_DK];
const NOI_XOA = "NOI CAP XOA DANH DAU";
const NOI_PHIEU = "NOI CAP PHIEU DANH DAU";
const NOI = "NOI CAP DANH DAU";
const NOI_MOI = "NOI CAP DANH DAU MOI";
// ADR-0048 D1: tài xế ĐỐI TÁC (vai "Tài xế đối tác", thuộc một nhà xe) cũng có giấy tờ — số đánh dấu riêng, sắp hết hạn để lên danh sách "sắp hết hạn".
const SO_CCCD_DT = "079555444333";
const SO_GPLX_DT = "790555444333";
const SO_XE = "KD-DANHDAU-9";
const SO_XE_MOI = "KD-DANHDAU-8";
const PNG_B64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString("base64"); // ADR-0123: ảnh giả (chữ ký PNG)
/** Mọi dạng lộ của số người: đủ số, 8 ký tự đầu, 8 ký tự cuối (số che chỉ để lộ 4 ký tự cuối). */
const DAU_SO_NGUOI = [SO_CCCD, SO_CCCD_MOI, SO_GPLX, SO_SUC_KHOE, SO_CCCD_DT, SO_GPLX_DT, SO_PHIEU, SO_XOA, SO_DK, SO_DK2].flatMap((s) => [s, s.slice(0, 8), s.slice(-8)]);
const DAU_SO_XE = [SO_XE, SO_XE_MOI, "DANHDAU"];
const HOM_NAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const ngay = (n: number) => new Date(Date.parse(`${HOM_NAY}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

test("số giấy tờ của người chỉ rời máy chủ ở 'xem đủ số': đủ tuyến, nhật ký sạch, thân trả về sạch, 'xem đủ số' có số", async () => {
  const w = world();
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: XM, phone: "0900000005", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  const tk = await w.call("POST", "/api/staff", { as: SUP, body: { fullName: "Tài Xế Dò Số", phone: "0900000097", roles: ["DRIVER_INTERNAL"] } });
  assert.equal(tk.status, 201, tk.text);
  const TX = tk.json.staff.id as string;
  const P = w.q("SELECT party_id FROM staff WHERE id = ?", TX)[0].party_id as string;
  const khac = (await w.call("POST", "/api/parties", { as: ADM, body: { kind: "PERSON", fullName: "Người Khác", contacts: [] } })).json.party.id as string;
  const xe = (await w.call("POST", "/api/van-chuyen/xe", { as: ADM, body: { plateNumber: "79B-777.77", chassisNumber: "KHUNGDOSO01", name: "Xe Dò Số", passengerCapacity: 15 } })).json.vehicle.id as string;
  const idCua = (r: any, type: string) => r.json.documents.find((d: any) => d.typeCode === type && d.current)?.id as string;
  let gtxDaXoa = ""; // ADR-0247 (gói Vận chuyển): dòng giấy tờ xe ca «xoá» ghi lại cho ca «khôi phục»
  let gtnDaXoa = ""; // ADR-0247 (gói Hồ sơ): dòng giấy tờ của người ca «xoá» ghi lại cho ca «khôi phục»

  const than: { khoa: string; text: string }[] = [];
  let lanXemSo = "";
  let lanXemSoPhieu = "";
  let lanXemSoDk = "";
  let phieuDk = "";
  const goi = async (khoa: string, method: string, path: string, as: string, body?: unknown, mongDoi?: number) => {
    const r = await w.call(method, path, { as, body });
    if (mongDoi !== undefined) assert.equal(r.status, mongDoi, `${khoa}: ${r.text}`);
    than.push({ khoa, text: r.text });
    return r;
  };
  const moc = (did: string, bang = "pty_person_document") => w.q(`SELECT updated_at FROM ${bang} WHERE id = ?`, did)[0].updated_at as string;
  const doi = () => new Promise((res) => setTimeout(res, 5));

  // Bảng ca: mỗi route giấy tờ chạy ÍT NHẤT một lần (khoá = "PHƯƠNG_THỨC đường_dẫn" đúng như route khai).
  const TUYEN: Record<string, () => Promise<void>> = {
    // Lát H-3 (ADR-0124): bốn route "của tôi" chạy TRƯỚC — ca đầu đăng chính sách (Toàn quyền), hồ sơ TX lúc này chưa có giấy tờ.
    "GET /api/parties/cua-toi": async () => {
      await goi("Toàn quyền đăng chính sách (thử)", "POST", "/api/parties/chinh-sach-rieng-tu", SUP, { mucDich: "thử", noiDung: "thử", coPhanToChuc: true }, 201); // ADR-0212 Đ7: mở phần tổ chức cho ca gửi phiếu
      await goi("hồ sơ của tôi", "GET", "/api/parties/cua-toi", TX, undefined, 200);
    },
    "POST /api/parties/cua-toi/dong-y": async () => {
      const cs = (await w.call("GET", "/api/parties/cua-toi", { as: TX })).json.chinhSach.id as string;
      await goi("đồng ý chính sách", "POST", "/api/parties/cua-toi/dong-y", TX, { chinhSachId: cs, quyetDinh: "DONG_Y" }, 200);
    },
    "POST /api/parties/cua-toi/phieu": async () => {
      const cs = (await w.call("GET", "/api/parties/cua-toi", { as: TX })).json.chinhSach.id as string;
      await goi("phiếu tự khai CCCD", "POST", "/api/parties/cua-toi/phieu", TX, { chinhSachId: cs, loai: "GIAY_TO", giayTo: { typeCode: "CCCD", number: "079 666 555 444", issuedPlace: NOI_PHIEU, expiryDate: "2036-01-01" } }, 201);
      // Vòng sửa 1 (M-5): ngày sinh + địa chỉ đánh dấu của phiếu (hạng N2) — để doNhatKyHang có dữ liệu thật dò ở nhật ký.
      await goi("phiếu tự khai ngày sinh", "POST", "/api/parties/cua-toi/phieu", TX, { chinhSachId: cs, loai: "NGAY_SINH", ngaySinh: "1977-07-17" }, 201);
      await goi("phiếu tự khai địa chỉ", "POST", "/api/parties/cua-toi/phieu", TX, { chinhSachId: cs, loai: "DIA_CHI", diaChi: "88 Đường Đánh Dấu Phiếu" }, 201);
      await goi("hồ sơ của tôi sau khi khai", "GET", "/api/parties/cua-toi", TX, undefined, 200);
    },
    "POST /api/parties/cua-toi/phieu/:pid/rut": async () => {
      const cs = (await w.call("GET", "/api/parties/cua-toi", { as: TX })).json.chinhSach.id as string;
      const r = await goi("phiếu khám sức khoẻ để rút", "POST", "/api/parties/cua-toi/phieu", TX, { chinhSachId: cs, loai: "GIAY_TO", giayTo: { typeCode: "HEALTH_CHECK", number: SO_SUC_KHOE, expiryDate: ngay(30) } }, 201);
      await goi("rút phiếu", "POST", `/api/parties/cua-toi/phieu/${r.json.phieuId}/rut`, TX, undefined, 200);
    },
    // Lát H-4 (ADR-0125): ba route xác minh — chạy SAU ba phiếu chờ của TX. Hàng chờ và chi tiết chỉ mang số CHE; "xem đủ số" là route trả số DUY NHẤT của nhóm này
    // (thân vào `lanXemSo`, như "reveal"), nhật ký của nó ghi mã phiếu + tên loại, không số.
    "GET /api/parties/xac-minh": async () => {
      await goi("hàng chờ xác minh", "GET", "/api/parties/xac-minh?trang=cho", ADM, undefined, 200);
      await goi("hàng đã xử lý", "GET", "/api/parties/xac-minh?trang=da-xu-ly", ADM, undefined, 200);
    },
    "GET /api/parties/xac-minh/:pid": async () => {
      const ds = await w.call("GET", "/api/parties/xac-minh?trang=cho", { as: ADM });
      const giayTo = ds.json.phieu.find((x: any) => x.loai === "GIAY_TO");
      assert.ok(giayTo, "chống bài rỗng: có phiếu giấy tờ chờ xác minh");
      const r = await goi("chi tiết phiếu chờ", "GET", `/api/parties/xac-minh/${giayTo.id}`, ADM, undefined, 200);
      assert.equal(r.json.giayTo.soChe, "••••5444", "chống bài rỗng: chi tiết mang số che của phiếu");
    },
    "POST /api/parties/xac-minh/:pid/xem-so": async () => {
      const ds = await w.call("GET", "/api/parties/xac-minh?trang=cho", { as: ADM });
      const x = await w.call("POST", `/api/parties/xac-minh/${ds.json.phieu.find((p: any) => p.loai === "GIAY_TO").id}/xem-so`, { as: ADM });
      assert.equal(x.status, 200, x.text);
      lanXemSoPhieu += x.text; // KHÔNG đưa vào `than`
    },
    // Lát H-4 việc 4: chấp nhận ngày sinh + địa chỉ (giá trị đề xuất chép vào hồ sơ — nhật ký chỉ mã phiếu + loại) và từ chối phiếu giấy tờ (nhật ký chỉ mã lý do). Phản hồi chỉ { ok }.
    "POST /api/parties/xac-minh/:pid/chap-nhan": async () => {
      const ds = await w.call("GET", "/api/parties/xac-minh?trang=cho", { as: ADM });
      for (const loai of ["NGAY_SINH", "DIA_CHI"]) {
        const ph = ds.json.phieu.find((x: any) => x.loai === loai);
        assert.ok(ph, `chống bài rỗng: có phiếu ${loai}`);
        await goi(`chấp nhận phiếu ${loai}`, "POST", `/api/parties/xac-minh/${ph.id}/chap-nhan`, ADM, {}, 200);
      }
    },
    "POST /api/parties/xac-minh/:pid/tu-choi": async () => {
      const ds = await w.call("GET", "/api/parties/xac-minh?trang=cho", { as: ADM });
      const ph = ds.json.phieu.find((x: any) => x.loai === "GIAY_TO");
      assert.ok(ph, "chống bài rỗng: có phiếu giấy tờ");
      await goi("từ chối phiếu giấy tờ", "POST", `/api/parties/xac-minh/${ph.id}/tu-choi`, ADM, { lyDo: "TRUNG_HO_SO_KHAC" }, 200);
    },
    "POST /api/parties/:id/documents": async () => {
      await goi("thêm CCCD", "POST", `/api/parties/${P}/documents`, ADM, { typeCode: "CCCD", number: "079 888 777 666", issuedPlace: NOI, expiryDate: "2035-01-01" }, 201);
      await goi("thêm GPLX", "POST", `/api/parties/${P}/documents`, ADM, { typeCode: "GPLX", number: SO_GPLX, classCode: "D2", issuedPlace: NOI, expiryDate: ngay(10) }, 201);
      await goi("thêm khám sức khoẻ", "POST", `/api/parties/${P}/documents`, ADM, { typeCode: "HEALTH_CHECK", number: SO_SUC_KHOE, issuedPlace: NOI, expiryDate: ngay(40) }, 201);
      await goi("CCCD trùng người khác", "POST", `/api/parties/${khac}/documents`, ADM, { typeCode: "CCCD", number: SO_CCCD }, 409);
    },
    "POST /api/parties/:id/documents/:did/renew": async () => {
      const r = await goi("đọc để gia hạn", "GET", `/api/parties/${P}/documents`, ADM, undefined, 200);
      await goi("gia hạn GPLX (không gửi số)", "POST", `/api/parties/${P}/documents/${idCua(r, "GPLX")}/renew`, ADM, { issuedPlace: NOI, expiryDate: ngay(20) }, 201);
    },
    "POST /api/parties/:id/documents/:did/correct": async () => {
      const r = await goi("đọc để sửa", "GET", `/api/parties/${P}/documents`, ADM, undefined, 200);
      const cccd = idCua(r, "CCCD");
      await doi();
      await goi("sửa sai số CCCD", "POST", `/api/parties/${P}/documents/${cccd}/correct`, ADM, { reason: "SAI_SO", value: SO_CCCD_MOI, expectedUpdatedAt: moc(cccd) }, 200);
      await doi();
      await goi("sửa sai nơi cấp", "POST", `/api/parties/${P}/documents/${cccd}/correct`, ADM, { reason: "SAI_NOI_CAP", value: NOI_MOI, expectedUpdatedAt: moc(cccd) }, 200);
      const sk = idCua(r, "HEALTH_CHECK");
      await goi("huỷ dòng khám sức khoẻ", "POST", `/api/parties/${P}/documents/${sk}/correct`, ADM, { reason: "NHAP_NHAM_DONG", expectedUpdatedAt: moc(sk) }, 200);
    },
    "POST /api/parties/:id/documents/:did/reveal": async () => {
      const r = await w.call("GET", `/api/parties/${P}/documents`, { as: ADM });
      for (const as of [SUP]) { // ADR-0083 điều 2: chỉ Toàn quyền xem đủ số
        const x = await w.call("POST", `/api/parties/${P}/documents/${idCua(r, "CCCD")}/reveal`, { as });
        assert.equal(x.status, 200, x.text);
        lanXemSo += x.text; // KHÔNG đưa vào `than` — thân "xem đủ số" là nơi DUY NHẤT được có số
      }
    },
    "POST /api/parties/:id/documents/:did/tep": async () => {
      const r = await w.call("GET", `/api/parties/${P}/documents`, { as: ADM });
      await goi("tải ảnh CCCD (Toàn quyền)", "POST", `/api/parties/${P}/documents/${idCua(r, "CCCD")}/tep`, SUP, { noiDung: PNG_B64 }, 201);
    },
    "GET /api/parties/:id/documents/:did/tep": async () => {
      const r = await w.call("GET", `/api/parties/${P}/documents`, { as: ADM });
      await goi("danh sách ảnh CCCD", "GET", `/api/parties/${P}/documents/${idCua(r, "CCCD")}/tep`, SUP, undefined, 200);
    },
    "GET /api/parties/:id/documents/:did/tep/:tid": async () => {
      const r = await w.call("GET", `/api/parties/${P}/documents`, { as: ADM });
      const did = idCua(r, "CCCD");
      const ds = await w.call("GET", `/api/parties/${P}/documents/${did}/tep`, { as: SUP });
      await goi("mở ảnh CCCD", "GET", `/api/parties/${P}/documents/${did}/tep/${ds.json.tep[0].id}`, SUP, undefined, 200);
    },
    "GET /api/parties/documents/mine": async () => {
      await goi("giấy tờ của tôi", "GET", "/api/parties/documents/mine", TX, undefined, 200);
    },
    "GET /api/parties/documents/meta": async () => {
      await goi("danh mục giấy tờ", "GET", "/api/parties/documents/meta", ADM, undefined, 200);
    },
    "GET /api/parties/:id/documents": async () => {
      await goi("giấy tờ của một người", "GET", `/api/parties/${P}/documents`, SUP, undefined, 200);
    },
    "POST /api/van-chuyen/xe/:id/giay-to": async () => {
      await goi("thêm giấy tờ xe", "POST", `/api/van-chuyen/xe/${xe}/giay-to`, ADM, { typeCode: "INSPECTION", number: SO_XE, expiryDate: ngay(5) }, 201);
    },
    "POST /api/van-chuyen/xe/:id/giay-to/:did/gia-han": async () => {
      const r = await w.call("GET", `/api/van-chuyen/xe/${xe}`, { as: ADM });
      await goi("gia hạn giấy tờ xe", "POST", `/api/van-chuyen/xe/${xe}/giay-to/${idCua(r, "INSPECTION")}/gia-han`, ADM, { expiryDate: ngay(365) }, 201);
    },
    "POST /api/van-chuyen/xe/:id/giay-to/:did/sua-sai": async () => {
      const r = await w.call("GET", `/api/van-chuyen/xe/${xe}`, { as: ADM });
      const did = idCua(r, "INSPECTION");
      await doi();
      await goi("sửa sai số giấy tờ xe", "POST", `/api/van-chuyen/xe/${xe}/giay-to/${did}/sua-sai`, ADM, { reason: "SAI_SO", value: SO_XE_MOI, expectedUpdatedAt: moc(did, "vc_vehicle_document") }, 200);
    },
    // ADR-0247 (gói NỀN, 8/12/2026): năm route «Xoá» / «Khôi phục» / «Dữ liệu đã xoá» của giấy tờ — hôm nay mới là KHUNG (qua đủ cổng quyền rồi thân nghiệp vụ trả 503 `chua_dung`). Mỗi ca chạy
    // route thật trên dòng giấy tờ CÓ số đánh dấu, ghim 503, và thân trả về vào bộ dò số như mọi ca khác. Gói Vận chuyển / gói Hồ sơ dựng thân thật thì các ca này ĐỎ (hết 503): thay bằng ca
    // thật — xoá một dòng có số đánh dấu, đọc danh sách đã xoá, khôi phục — và bỏ chữ «khung».
    // Gói Vận chuyển (8/12/2026): ca thật — xoá dòng hiện hành mang số đánh dấu (lô tự huỷ), đọc khối «Giấy tờ xe» của trang «Dữ liệu đã xoá», khôi phục; cả ba thân vào bộ dò số.
    "POST /api/van-chuyen/xe/:id/giay-to/:did/xoa": async () => {
      const r = await w.call("GET", `/api/van-chuyen/xe/${xe}`, { as: ADM });
      gtxDaXoa = idCua(r, "INSPECTION");
      await goi("xoá giấy tờ xe", "POST", `/api/van-chuyen/xe/${xe}/giay-to/${gtxDaXoa}/xoa`, SUP, { lyDo: "Nhập nhầm dòng" }, 200);
      const ds = await goi("giấy tờ xe đã xoá", "GET", "/api/van-chuyen/thung-rac", SUP, undefined, 200);
      assert.ok(ds.json.giayToXe.some((g: { id: string }) => g.id === gtxDaXoa), "chống bài rỗng: dòng vừa xoá có ở danh sách đã xoá");
    },
    "POST /api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc": async () => {
      assert.ok(gtxDaXoa, "chống bài rỗng: có dòng giấy tờ xe đã xoá");
      await goi("khôi phục giấy tờ xe", "POST", `/api/van-chuyen/xe/${xe}/giay-to/${gtxDaXoa}/khoi-phuc`, SUP, { lyDo: "Xoá nhầm, lấy lại" }, 200);
    },
    // Gói Hồ sơ (8/12/2026): ca thật trên dòng khám sức khoẻ ĐÃ HUỶ ở ca «sửa sai» (mang SO_SUC_KHOE + nơi cấp đánh dấu; CCCD của TX giữ cho các ca sau) — xoá, đọc khối «Giấy tờ của
    // hồ sơ» của trang «Dữ liệu đã xoá», đọc lại danh sách giấy tờ (dòng đã rời), khôi phục; mọi thân vào bộ dò số. Xoá dòng HIỆN HÀNH (lô tự huỷ): src/modules/parties/giay-to-thung-rac.test.ts.
    "POST /api/parties/:id/documents/:did/xoa": async () => {
      const r = await w.call("GET", `/api/parties/${P}/documents`, { as: ADM });
      gtnDaXoa = r.json.documents.find((d: any) => d.typeCode === "HEALTH_CHECK" && d.voided)?.id ?? "";
      assert.ok(gtnDaXoa, "chống bài rỗng: có dòng khám sức khoẻ đã huỷ");
      await goi("xoá giấy tờ của hồ sơ", "POST", `/api/parties/${P}/documents/${gtnDaXoa}/xoa`, SUP, { lyDo: "Nhập nhầm dòng" }, 200);
      const ds = await goi("giấy tờ của hồ sơ đã xoá", "GET", "/api/parties/documents/thung-rac", SUP, undefined, 200);
      assert.ok(ds.json.giayTo.some((g: { id: string }) => g.id === gtnDaXoa), "chống bài rỗng: dòng vừa xoá có ở danh sách đã xoá");
      const sau = await goi("giấy tờ của một người sau khi xoá", "GET", `/api/parties/${P}/documents`, SUP, undefined, 200);
      assert.equal(sau.json.documents.some((d: { id: string }) => d.id === gtnDaXoa), false, "dòng đã xoá rời danh sách giấy tờ");
    },
    "POST /api/parties/:id/documents/:did/khoi-phuc": async () => {
      assert.ok(gtnDaXoa, "chống bài rỗng: có dòng giấy tờ của người đã xoá");
      await goi("khôi phục giấy tờ của hồ sơ", "POST", `/api/parties/${P}/documents/${gtnDaXoa}/khoi-phuc`, SUP, { lyDo: "Xoá nhầm, lấy lại" }, 200);
    },
    "GET /api/parties/documents/thung-rac": async () => {
      await goi("giấy tờ của hồ sơ đã xoá (sau khôi phục)", "GET", "/api/parties/documents/thung-rac", SUP, undefined, 200);
    },
    // Lát H-5 (ADR-0126 đ2): hai route yêu cầu xoá của chính mình — chạy CUỐI (gửi xoá rút mọi phiếu tự khai đang chờ của TX và chặn phiếu mới tới khi rút). Phản hồi chỉ mã phiếu, không giá trị nào.
    "POST /api/parties/cua-toi/phieu-xoa": async () => {
      const r = await goi("gửi yêu cầu xoá dữ liệu", "POST", "/api/parties/cua-toi/phieu-xoa", TX, { xacNhan: true }, 201);
      assert.match(r.json.id, /^[0-9a-f-]{36}$/, "chống bài rỗng: có mã phiếu xoá");
    },
    "POST /api/parties/cua-toi/phieu-xoa/:pid/rut": async () => {
      const cho = w.q("SELECT id FROM pty_erasure_request WHERE status = 'CHO_XU_LY'")[0];
      assert.ok(cho, "chống bài rỗng: có phiếu xoá đang chờ để rút");
      await goi("rút yêu cầu xoá dữ liệu", "POST", `/api/parties/cua-toi/phieu-xoa/${cho.id}/rut`, TX, undefined, 200);
    },
    // Lát H-5 việc 5 (ADR-0126 đ2, đ3, đ7): năm route XỬ LÝ phiếu xoá, chạy trên hồ sơ KHÔNG tài khoản `khac` (Toàn quyền xử lý) có giấy tờ mang số + nơi cấp đánh dấu — để hồ sơ TX
    // (đã gieo dữ liệu cho các bài dò ở cuối) không bị ẩn danh. Xem trước chỉ SỐ ĐẾM; thực hiện / nhật ký không có số; sau khi thực hiện, số đánh dấu không còn trong CSDL.
    "GET /api/parties/phieu-xoa": async () => {
      await goi("gieo giấy tờ cho hồ sơ sẽ bị xoá", "POST", `/api/parties/${khac}/documents`, ADM, { typeCode: "CCCD", number: SO_XOA, issuedPlace: NOI_XOA, expiryDate: "2035-01-01" }, 201);
      guiXoaThang(khac);
      const r = await goi("hàng chờ phiếu xoá", "GET", "/api/parties/phieu-xoa", SUP, undefined, 200);
      assert.equal(r.json.phieu.length, 1, "chống bài rỗng: có phiếu xoá đang chờ");
    },
    "GET /api/parties/phieu-xoa/:pid": async () => {
      const r = await goi("xem trước phiếu xoá", "GET", `/api/parties/phieu-xoa/${phieuXoaCho(khac)}`, SUP, undefined, 200);
      assert.equal(r.json.seXoa.giayTo, 1, "chống bài rỗng: xem trước đếm được giấy tờ");
    },
    "POST /api/parties/phieu-xoa/:pid/tu-choi": async () => {
      await goi("từ chối phiếu xoá", "POST", `/api/parties/phieu-xoa/${phieuXoaCho(khac)}/tu-choi`, SUP, { lyDo: "CAN_GIU_THEO_LUAT" }, 200);
      guiXoaThang(khac); // phiếu mới để Thực hiện (mỗi hồ sơ một phiếu chờ)
    },
    "POST /api/parties/phieu-xoa/:pid/thuc-hien": async () => {
      const r = await goi("thực hiện phiếu xoá", "POST", `/api/parties/phieu-xoa/${phieuXoaCho(khac)}/thuc-hien`, SUP, { xacNhan: true }, 200);
      assert.equal(r.json.ok, true);
      assert.notEqual(w.q("SELECT erased_at FROM pty_person_document WHERE party_id = ?", khac)[0].erased_at, null, "chống bài rỗng: giấy tờ đã ẩn danh");
    },
    "POST /api/parties/phieu-xoa/chay-lai": async () => {
      await goi("chạy lại xoá kho + bản ngoài", "POST", "/api/parties/phieu-xoa/chay-lai", SUP, undefined, 200);
    },
    // Lát H-5 việc 6 (ADR-0126 đ6): danh sách ảnh HẾT lý do giữ + bấm xoá. Một tệp không nối đâu của hồ sơ `khac`; DTO chỉ tên hồ sơ / loại giấy tờ / mã lý do, không số, không khoá kho.
    "GET /api/parties/anh-can-xoa": async () => {
      w.sqlite.prepare(
        `INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
         VALUES (?, ?, ?, 'jpg', 3, ?, ?, ?, 'x', ?, 'x')`,
      ).run(ANH_XOA, khac, `pty/${ANH_XOA.replace(/-/g, "")}`, "c".repeat(64), "2026-10-01T00:00:00.000Z", "2026-10-01T00:00:00.000Z", "2026-10-01T00:00:00.000Z");
      const r = await goi("danh sách ảnh hết lý do giữ", "GET", "/api/parties/anh-can-xoa", SUP, undefined, 200);
      assert.deepEqual(r.json.anh.map((x: { id: string; lyDo: string }) => [x.id, x.lyDo]), [[ANH_XOA, "KHONG_NOI"]], "chống bài rỗng: có tệp hết lý do giữ");
    },
    // ADR-0207 Đ9 (Task 6): ba route của phiếu đăng ký mang số giấy tờ. Chi tiết chỉ số CHE; mở ảnh trả byte ảnh (không số); xem-so là route trả số đầy đủ DUY NHẤT của nhóm (vào `lanXemSoDk`).
    "GET /api/dang-ky/phieu/:id": async () => {
      await gieoPhieuDk();
      const r = await goi("chi tiết phiếu đăng ký", "GET", `/api/dang-ky/phieu/${phieuDk}`, XM, undefined, 200);
      assert.equal(r.json.noiDung.giayTo.soChe, "••••2111", "chống bài rỗng: chi tiết phiếu đăng ký mang số che");
    },
    "GET /api/dang-ky/phieu/:id/tep/:tid": async () => {
      const tid = w.q("SELECT id FROM pty_registration_attachment WHERE registration_id = ?", phieuDk)[0].id as string;
      await goi("mở ảnh phiếu đăng ký", "GET", `/api/dang-ky/phieu/${phieuDk}/tep/${tid}`, XM, undefined, 200);
    },
    "POST /api/dang-ky/phieu/:id/xem-so": async () => {
      const x = await w.call("POST", `/api/dang-ky/phieu/${phieuDk}/xem-so`, { as: XM });
      assert.equal(x.status, 200, x.text);
      lanXemSoDk += x.text; // KHÔNG đưa vào `than`
    },
    // ADR-0207 Đ4, Đ5 (đợt 1 Task 8, vòng sửa 1 I4): màn duyệt KHÔNG mang số (kể cả số che); lệnh duyệt ĐỌC số đầy đủ (chép sang hồ sơ) nhưng phản hồi, nhật ký, lịch sử không có số.
    "GET /api/dang-ky/phieu/:id/xem-duyet": async () => {
      for (const muc of ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD"]) await goi(`kết luận ${muc}`, "POST", `/api/dang-ky/phieu/${phieuDk}/ket-luan`, XM, { muc, dat: true, phienBan: 1 }, 200);
      await goi("xác minh đạt phiếu đăng ký", "POST", `/api/dang-ky/phieu/${phieuDk}/dat`, XM, { hoSo: { kieu: "MOI" }, phienBan: 1 }, 200);
      const r = await goi("màn duyệt phiếu đăng ký", "GET", `/api/dang-ky/phieu/${phieuDk}/xem-duyet`, SUP, undefined, 200);
      assert.equal(r.json.hoTen, "Dò Số", "chống bài rỗng: màn duyệt có nội dung");
      assert.equal(r.text.includes("••••"), false, "màn duyệt không mang cả số che");
    },
    "POST /api/dang-ky/phieu/:id/duyet": async () => {
      await goi("duyệt phiếu đăng ký", "POST", `/api/dang-ky/phieu/${phieuDk}/duyet`, SUP, { roleCode: "GUIDE_FREELANCE", phienBan: 1 }, 200);
      assert.equal(w.q("SELECT count(*) n FROM pty_person_document WHERE number_key = ?", SO_DK)[0].n, 1, "chống bài rỗng: lệnh duyệt đã chép số sang hồ sơ");
      const lichSu = JSON.stringify(w.q("SELECT * FROM dk_event WHERE registration_id = ?", phieuDk));
      for (const s of DAU_SO_NGUOI) assert.equal(lichSu.includes(s), false, `lịch sử phiếu lộ "${s}"`);
      assert.equal(lichSu.includes(NOI_DK), false, "lịch sử phiếu lộ nơi cấp");
    },
    // ADR-0206 Đ6 (đợt 1 Task 4): bốn route của CHÍNH người đăng ký (cookie đăng ký, không tài khoản). Gửi thật qua route: bản khai mang SO_DK2 + NOI_DK2 — số chỉ ở bảng, không ở thân trả về, nhật ký, lịch sử phiếu.
    "GET /api/dang-ky/phieu": async () => {
      await gieoDangKy();
      const r = await goiDk("xem phiếu của tôi", "GET", "/api/dang-ky/phieu");
      assert.equal(r.json.trangThai, "DANG_DIEN", "chống bài rỗng: đọc được phiếu của chính mình");
    },
    "PUT /api/dang-ky/phieu": async () => {
      const r = await goiDk("lưu nháp phiếu", "PUT", "/api/dang-ky/phieu", { loai: "GUIDE_FREELANCE" });
      assert.equal(r.json.loai.ma, "GUIDE_FREELANCE");
    },
    "POST /api/dang-ky/phieu/gui": async () => {
      const phienBan = w.q("SELECT version FROM v_pty_privacy_current")[0].version as number;
      const r = await goiDk("gửi phiếu", "POST", "/api/dang-ky/phieu/gui", {
        chinhSachPhienBan: phienBan, hoTen: "Người Gửi Dò Số", ngaySinh: "1991-02-03", dienThoai: "0912000222", diaChi: "9 Đường Gửi Dò Số",
        giayTo: { typeCode: "CCCD", number: "079 222 111 000", issuedPlace: NOI_DK2, issuedDate: "2022-01-02", expiryDate: "2037-02-03" },
        toChuc: { tenToChuc: "Công ty Gửi Dò Số", maSoThue: MST_DK, soGpkd: GPKD_DK, noiCapGpkd: NOI_GPKD_DK, duocUyQuyen: true }, // ADR-0212 Đ4
      });
      assert.equal(r.json.trangThai, "CHO_XAC_MINH");
      assert.equal(w.q("SELECT number_key FROM dk_submission WHERE registration_id = 'DK_GUIGUIGI'")[0].number_key, SO_DK2, "chống bài rỗng: số đã vào bảng qua route thật");
      assert.deepEqual({ ...w.q("SELECT tax_code, gpkd_key FROM dk_submission_org WHERE registration_id = 'DK_GUIGUIGI'")[0] }, { tax_code: MST_DK, gpkd_key: "41B7665544" }, "chống bài rỗng: mã số thuế, số GPKD đã vào bảng qua route thật");
      const lichSu = JSON.stringify(w.q("SELECT * FROM dk_event WHERE registration_id = 'DK_GUIGUIGI'"));
      for (const s of DAU_SO_TO_CHUC) assert.equal(lichSu.includes(s), false, `lịch sử phiếu lộ "${s}"`);
    },
    "POST /api/dang-ky/phieu/rut": async () => {
      const r = await goiDk("rút phiếu", "POST", "/api/dang-ky/phieu/rut", {});
      assert.equal(r.json.trangThai, "DA_RUT");
    },
    "POST /api/parties/anh-can-xoa/xoa": async () => {
      const r = await goi("xoá ảnh hết lý do giữ", "POST", "/api/parties/anh-can-xoa/xoa", SUP, { ids: [ANH_XOA] }, 200);
      assert.equal(r.json.daQuyet, 1, "chống bài rỗng: đã quyết xoá tệp");
    },
  };
  /** Phiếu đăng ký CHỜ XÁC MINH gieo thẳng (route công khai tạo phiếu thuộc task khác): bản khai 1 mang SO_DK + NOI_DK, một tệp chờ đã lưu trong kho giả. */
  const gieoPhieuDk = async () => {
    const at = new Date().toISOString();
    const id = "DK_DOSODANH";
    w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'TRAVEL_AGENCY', ?, ?)").run(id, at, at);
    w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES ('ident-dk', ?, 'EMAIL', 'dk-do-so@example.com', 'dk-do-so@example.com', ?, ?)").run(id, at, at);
    w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, given_name, birth_date, phone_value, phone_key, document_type_code, document_number, number_key, issued_place, policy_id, consented_at, created_at, updated_at)
      VALUES ('sub-dk', ?, 1, 'Dò Số', '1990-05-06', '0912 000 111', '0912000111', 'CCCD', '079 333 222 111', ?, ?, (SELECT id FROM pty_privacy_policy LIMIT 1), ?, ?, ?)`).run(id, SO_DK, NOI_DK, at, at, at);
    w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(at, id);
    w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
    const tid = crypto.randomUUID();
    const key = `pty/${crypto.randomUUID().replace(/-/g, "")}`;
    w.sqlite.prepare(`INSERT INTO pty_registration_attachment (id, registration_id, slot, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, 'CCCD_MAT_TRUOC', ?, 'png', 11, ?, ?, 'ident-dk', ?, 'ident-dk')`).run(tid, id, key, "d".repeat(64), at, at);
    await w.r2.put(key, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]), { httpMetadata: { contentType: "image/png" } });
    w.sqlite.prepare("UPDATE pty_registration_attachment SET stored_at = ? WHERE id = ?").run(at, tid);
    phieuDk = id;
    return tid;
  };
  /** Phiếu đăng ký ĐANG ĐIỀN cho người đăng ký chưa có tài khoản (không có route công khai nào tạo phiếu ở đây — route nhập mã thuộc task khác); email riêng, cookie đăng ký ký thật. */
  const gieoDangKy = async () => {
    const at = new Date().toISOString();
    // Vai của tổ chức chọn trước lần gửi đầu (Task 5 vòng sửa 1: phần tổ chức đòi vai của tổ chức) — gieo thẳng lúc phiếu còn đang điền.
    // Mốc A kiểm cuối: lệnh gửi đòi vai đã lưu TỰ NÓ còn mở; «Công ty lữ hành» chưa mở được ở mốc A, nên dùng một loại đối tác thử mở sẵn (khuôn phieu-route.test.ts).
    w.sqlite.exec(`INSERT INTO pty_role_type (code, name, sort_order, active, role_group, is_partner_label, created_at, created_by, updated_at, updated_by) VALUES ('LD_TEST', 'Loại thử', 150, 1, 'OTHER', 1, '${at}', 'x', '${at}', 'x')`);
    w.sqlite.exec("DROP TRIGGER dk_policy_no_update");
    w.sqlite.exec("UPDATE dk_policy SET open_role_codes = open_role_codes || ',LD_TEST'");
    w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, org_role_code, created_at, updated_at) VALUES ('DK_GUIGUIGI', 'PERSON', 'DANG_DIEN', '', 'LD_TEST', ?, ?)").run(at, at);
    w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES ('ident-gui', 'DK_GUIGUIGI', 'EMAIL', 'gui-do-so@example.com', 'gui-do-so@example.com', ?, ?)").run(at, at);
    // Ảnh GPKD đã lưu (ADR-0212 Đ4: bắt buộc khi gửi kèm phần tổ chức) — gieo thẳng như tệp chờ của gieoPhieuDk.
    w.sqlite.prepare(`INSERT INTO pty_registration_attachment (id, registration_id, slot, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
      VALUES ('tep-gpkd-gui', 'DK_GUIGUIGI', 'GPKD', ?, 'png', 11, ?, ?, 'ident-gui', ?, 'ident-gui')`).run(`pty/${crypto.randomUUID().replace(/-/g, "")}`, "c".repeat(64), at, at);
    w.sqlite.prepare("UPDATE pty_registration_attachment SET stored_at = ? WHERE id = 'tep-gpkd-gui'").run(at);
  };
  const goiDk = async (khoa: string, method: string, path: string, body?: unknown, mongDoi = 200) => {
    const ck = `${DK_COOKIE}=${await taoPhienDangKy(w.env.SESSION_SECRET, "DK_GUIGUIGI", "ident-gui", Date.now())}`;
    const r = await w.call(method, path, { ...(body !== undefined ? { body } : {}), headers: { cookie: ck } });
    assert.equal(r.status, mongDoi, `${khoa}: ${r.text}`);
    than.push({ khoa, text: r.text });
    return r;
  };
  const ANH_XOA = "0b1e5c2a-2222-4000-8000-000000000001";
  /** Phiếu xoá đang chờ chèn THẲNG cho hồ sơ không tài khoản (người gửi = TX: hồ sơ này không đăng nhập được để tự gửi); route Thực hiện đọc phiếu như mọi phiếu khác. */
  const guiXoaThang = (partyId: string) => {
    w.sqlite.prepare("INSERT INTO pty_erasure_request (id, party_id, status, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'CHO_XU_LY', ?, ?, ?, ?)")
      .run(crypto.randomUUID(), partyId, new Date().toISOString(), TX, new Date().toISOString(), TX);
  };
  const phieuXoaCho = (partyId: string): string => w.q("SELECT id FROM pty_erasure_request WHERE party_id = ? AND status = 'CHO_XU_LY'", partyId)[0].id as string;

  // (1) ĐỦ TUYẾN
  assert.deepEqual(Object.keys(TUYEN).sort(), TUYEN_THAT, "mỗi route giấy tờ thật phải có ca ở TUYEN (và ngược lại)");

  for (const k of Object.keys(TUYEN)) await TUYEN[k]!();
  await goi("hồ sơ người", "GET", `/api/parties/${P}`, ADM, undefined, 200);
  // Vòng sửa 2 (M-3, người kiểm cuối lát H-3): "Hồ sơ của tôi" khi hồ sơ ĐÃ có giấy tờ HIỆN HÀNH (CCCD sửa số, GPLX gia hạn) — khối hoSo.giayTo chỉ mang số che.
  // Lúc ca "GET /api/parties/cua-toi" ở TUYEN chạy, hồ sơ TX chưa có giấy tờ nào nên khối này rỗng; gọi lại ở đây để bài có dữ liệu thật dò.
  const cuaToiCoGiay = await goi("hồ sơ của tôi có giấy tờ hiện hành", "GET", "/api/parties/cua-toi", TX, undefined, 200);
  assert.ok(cuaToiCoGiay.json.hoSo.giayTo.length >= 2, "chống bài rỗng: Hồ sơ của tôi CÓ giấy tờ hiện hành");
  // ADR-0048 D1: tài xế đối tác của một nhà xe, giấy tờ có số đánh dấu, sắp hết hạn → lên danh sách "sắp hết hạn" (nhãn nhà xe, KHÔNG số).
  const tkDt = await w.call("POST", "/api/staff", { as: SUP, body: { fullName: "Tài Xế Đối Tác Dò Số", phone: "0900000096", roles: ["DRIVER_EXTERNAL"] } });
  assert.equal(tkDt.status, 201, tkDt.text);
  const PDT = w.q("SELECT party_id FROM staff WHERE id = ?", tkDt.json.staff.id)[0].party_id as string;
  const taoNhaXe = await goi("tạo hồ sơ tổ chức có mã số thuế", "POST", "/api/parties", ADM, { kind: "ORGANIZATION", displayName: "Nhà Xe Dò Số", taxCode: MST_HO_SO }, 201); // R8: tax_code N3
  const nhaXe = taoNhaXe.json.party.id as string;
  await goi("gán Nhà xe đối tác", "POST", `/api/parties/${nhaXe}/roles`, ADM, { roleTypeCode: "CARRIER" }, 201);
  await goi("Tài xế của", "POST", `/api/parties/${nhaXe}/relationships`, ADM, { fromPartyId: PDT, toPartyId: nhaXe, relationshipTypeCode: "DRIVES_FOR" }, 201);
  await goi("thêm CCCD tài xế đối tác", "POST", `/api/parties/${PDT}/documents`, ADM, { typeCode: "CCCD", number: SO_CCCD_DT, issuedPlace: NOI, expiryDate: ngay(4) }, 201);
  await goi("thêm GPLX tài xế đối tác", "POST", `/api/parties/${PDT}/documents`, ADM, { typeCode: "GPLX", number: SO_GPLX_DT, classCode: "D2", issuedPlace: NOI, expiryDate: ngay(6) }, 201);
  const sapHet = await goi("sắp hết hạn", "GET", "/api/van-chuyen/sap-het-han", ADM, undefined, 200);
  const dongDt = sapHet.json.items.filter((i: any) => i.targetId === PDT);
  assert.equal(dongDt.length, 2, "chống bài rỗng: giấy tờ tài xế đối tác CÓ lên danh sách sắp hết hạn");
  for (const d of dongDt) assert.equal(d.ownerLabel, "Nhà Xe Dò Số", "dòng tài xế đối tác mang nhãn nhà xe (tên, không số)");
  await goi("trang Nhật ký (Toàn quyền)", "GET", "/api/audit?limit=100", SUP, undefined, 200);

  // (2) NHẬT KÝ: không số (người lẫn xe), không nơi cấp; bỏ dấu cách/chấm/gạch cũng không có.
  const nhatKy = JSON.stringify(w.q("SELECT * FROM audit_log"));
  const nhatKyGon = nhatKy.replace(/[\s.\-]/g, "");
  for (const s of [...DAU_SO_NGUOI, ...DAU_SO_XE, ...DAU_SO_TO_CHUC]) assert.ok(!nhatKy.includes(s) && !nhatKyGon.includes(s.replace(/[\s.\-]/g, "")), `nhật ký lộ "${s}"`);
  for (const noi of [NOI, NOI_MOI, NOI_PHIEU, NOI_XOA, NOI_DK, NOI_DK2]) assert.ok(!nhatKy.includes(noi), `nhật ký lộ nơi cấp "${noi}"`);
  assert.ok(w.q("SELECT count(*) n FROM audit_log WHERE action LIKE 'party_document_%' OR action LIKE 'vehicle_document_%'")[0].n >= 10, "chống bài rỗng: có nhật ký giấy tờ để quét");

  // (3) THÂN TRẢ VỀ (trừ "xem đủ số"): không số của NGƯỜI.
  for (const t of than) for (const s of DAU_SO_NGUOI) assert.ok(!t.text.includes(s), `thân "${t.khoa}" lộ "${s}"`);
  // ADR-0212 Đ7: mã số thuế, số GPKD, nơi cấp của PHẦN TỔ CHỨC CỦA PHIẾU không ở thân trả về nào. Mã số thuế của hồ sơ tổ chức (R8) văn phòng vẫn xem ở hồ sơ — chỉ dò ở nhật ký.
  for (const t of than) for (const s of DAU_SO_TO_CHUC.filter((x) => x !== MST_HO_SO)) assert.ok(!t.text.includes(s), `thân "${t.khoa}" lộ "${s}"`);
  for (const t of than.filter((x) => /phiếu xoá|chạy lại xoá/.test(x.khoa))) assert.ok(!t.text.includes(NOI_XOA), `thân "${t.khoa}" lộ nơi cấp`); // xem trước / thực hiện chỉ số đếm
  assert.ok(than.some((t) => t.text.includes(NOI)), "chống bài rỗng: nơi cấp CÓ hiện ở danh sách giấy tờ (không phải số)");
  assert.ok(than.some((t) => t.text.includes("••••7665")), "chống bài rỗng: số che có mặt");
  assert.ok(cuaToiCoGiay.text.includes("••••7665") && cuaToiCoGiay.text.includes("••••7666"), "chống bài rỗng: Hồ sơ của tôi mang số che của CCCD và GPLX hiện hành");

  // (4) "xem đủ số" có đúng số.
  assert.ok(lanXemSo.includes(SO_CCCD_MOI), "thân 'xem đủ số' phải có số đầy đủ");
  assert.ok(lanXemSoPhieu.includes("079 666 555 444"), "thân 'xem đủ số' của phiếu (ADR-0125) phải có số đầy đủ như khai");
  assert.ok(lanXemSoDk.includes("079 333 222 111"), "thân 'xem đủ số' của phiếu đăng ký (ADR-0207 Đ9) phải có số đầy đủ như khai");
  assert.equal(w.q("SELECT count(*) n FROM audit_log WHERE action = 'registration_number_viewed'")[0].n, 1, "mỗi lần xem số phiếu đăng ký đúng một dòng nhật ký (ghi TRƯỚC khi trả)");
  assert.equal(w.q("SELECT count(*) n FROM audit_log WHERE action = 'self_submission_number_viewed'")[0].n, 1, "mỗi lần xem số phiếu đúng một dòng nhật ký");

  // Hiến chương 5.20 (lát H-0 Gói 2): dò MỌI cột N3/N4 của sổ dữ liệu trong nhật ký; bài này chịu trách nhiệm sinh dữ liệu thật cho cột giấy tờ người.
  const dsN3 = doNhatKyHang(w.sqlite, [
    "pty_person_document.document_number", "pty_person_document.number_key", "pty_person_document.issued_place",
    "pty_self_submission.document_number", "pty_self_submission.number_key", "pty_self_submission.issued_place", // lát H-3 Task 4: phiếu tự khai qua route thật
    "dk_submission.document_number", "dk_submission.number_key", "dk_submission.issued_place", // ADR-0207 Đ9: bản khai phiếu đăng ký
    "dk_submission_org.tax_code", "dk_submission_org.gpkd_key", // ADR-0212 Đ4: phần tổ chức gửi qua route thật (bài phụ trách chính: dang-ky/phieu-route.test.ts)
    "pty_organization.tax_code", // ADR-0212 Đ7 (R8): mã số thuế hồ sơ tổ chức N3 — bài này phụ trách
    "pty_self_submission.birth_date", "pty_self_submission.address_value", // vòng sửa 1 (M-5): hai cột N2 của phiếu cũng dò (cột thêm bên dưới)
  ], ["pty_self_submission.birth_date", "pty_self_submission.address_value"]);
  assert.deepEqual(dsN3.rong, [], "bài rỗng: cột N3 phụ trách chưa có dữ liệu thật");
  assert.deepEqual(dsN3.lo, [], "nhật ký chứa giá trị hạng N3/N4");
});

// ==== BA ROUTE ĐIỀU PHỐI (ADR-0049 Task A18 bước 1 — kế hoạch mục 1.6): GET /chuyen/:id, GET /cuoc-cua-toi/:id, POST …/xuat-ben ===============================
// Tài xế + xe có số giấy tờ đánh dấu, chuyến có ĐIỀU KIỆN giấy tờ (khám sức khoẻ tài xế, phù hiệu xe) — một chuyến đủ (xuất bến ĐẠT), một chuyến thiếu (xuất bến
// bị chặn, DTO kể "còn thiếu"). Thân trả về của ba route: không số của NGƯỜI (mọi dạng), KHÔNG NƠI CẤP (luật quét thêm — phần (3) ở trên chỉ quét số);
// nhật ký + bản chụp xuất bến (`vc_trip_departure_check*`): không số (người lẫn xe), không nơi cấp.
const SO_CCCD_TX = "079444333222";
const SO_SK_TX = "SK444333222";
const SO_CCCD_TX2 = "079444333221";
const SO_PHU_HIEU = "PH-DANHDAU-7";
const NOI_TX = "NOI CAP TAI XE DANH DAU";
/** Số GPLX + nơi cấp khung thử gieo (tests/audit/dieu-phoi-khung.mjs `thanhTaiXe`): tài xế thứ nhất / thứ hai. */
const SO_GPLX_KHUNG = ["791100000001", "791100000002"];
const NOI_KHUNG = "Nơi cấp Dò Tìm";

test("ba route điều phối (chi tiết chuyến, cuốc của tôi, xuất bến) + xe của đơn (ADR-0059): thân không số của người, KHÔNG NƠI CẤP; nhật ký + bản chụp không số, không nơi cấp", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    const P1 = `pty-${DRIVER}`;
    const P2 = `pty-${DRIVER2}`;
    for (const [p, body] of [
      [P1, { typeCode: "CCCD", number: SO_CCCD_TX, issuedPlace: NOI_TX, expiryDate: "2035-01-01" }],
      [P1, { typeCode: "HEALTH_CHECK", number: SO_SK_TX, issuedPlace: NOI_TX, expiryDate: "2030-01-01" }],
      [P2, { typeCode: "CCCD", number: SO_CCCD_TX2, issuedPlace: NOI_TX, expiryDate: "2035-01-01" }],
    ] as const) {
      const r = await w.call("POST", `/api/parties/${p}/documents`, { as: SUP, body });
      assert.equal(r.status, 201, r.text);
    }
    for (const body of [{ minCapacity: 10, subject: "DRIVER", documentTypeCode: "HEALTH_CHECK" }, { minCapacity: 10, subject: "VEHICLE", documentTypeCode: "CONTRACT_BADGE" }]) {
      const r = await w.call("POST", "/api/van-chuyen/dieu-kien", { as: SUP, body });
      assert.ok(r.status < 300, r.text);
    }
    const xeDu = xe(w);
    const ph = await w.call("POST", `/api/van-chuyen/xe/${xeDu}/giay-to`, { as: ADM, body: { typeCode: "CONTRACT_BADGE", number: SO_PHU_HIEU, expiryDate: "2030-01-01" } });
    assert.equal(ph.status, 201, ph.text);
    // Chuyến A đủ điều kiện (tài xế một có khám sức khoẻ, xe có phù hiệu); chuyến B thiếu cả hai (tài xế hai, xe không phù hiệu).
    const dA = await don(w, { soNguoi: 2, gio: "13:00" });
    const dB = await don(w, { soNguoi: 2, gio: "13:00" });
    const A = await taoChuyen(w, { xe: xeDu, taiXe: P1 });
    const B = await taoChuyen(w, { xe: xe(w), taiXe: P2 });
    await xepHet(w, A, dA, 2);
    await xepHet(w, B, dB, 2);

    const than: { khoa: string; text: string }[] = [];
    const goi = async (khoa: string, method: string, path: string, as: string, body?: unknown) => {
      const r = await w.call(method, path, { as, body });
      than.push({ khoa, text: r.text });
      return r;
    };
    for (const [k, t] of [["A", A], ["B", B]] as const) {
      assert.equal((await goi(`chi tiết chuyến ${k}`, "GET", `/api/van-chuyen/chuyen/${t.chuyen.id}`, SALES)).status, 200);
      assert.equal((await goi(`chi tiết chuyến ${k} (Toàn quyền)`, "GET", `/api/van-chuyen/chuyen/${t.chuyen.id}`, SUP)).status, 200);
    }
    const cuocB = await goi("cuốc B (thiếu)", "GET", `/api/van-chuyen/cuoc-cua-toi/${B.chuyen.id}`, DRIVER2);
    assert.equal(cuocB.status, 200, cuocB.text);
    assert.ok(cuocB.json.dieuKienConThieu.length >= 2, `chống bài rỗng: cuốc thiếu điều kiện kể "còn thiếu" — ${cuocB.text}`);
    denGio("12:40");
    const xbB = await goi("xuất bến B (thiếu — tài xế)", "POST", `/api/van-chuyen/cuoc-cua-toi/${B.chuyen.id}/xuat-ben`, DRIVER2, { requestId: uuid() });
    assert.equal(xbB.status, 409, `chống bài rỗng: thiếu điều kiện → xuất bến bị chặn — ${xbB.text}`);
    const xbB2 = await goi("xuất bến B (thiếu — văn phòng)", "POST", `/api/van-chuyen/chuyen/${B.chuyen.id}/xuat-ben`, SALES, { requestId: uuid() });
    assert.equal(xbB2.status, 409, xbB2.text);
    const xbA = await goi("xuất bến A (đủ)", "POST", `/api/van-chuyen/cuoc-cua-toi/${A.chuyen.id}/xuat-ben`, DRIVER, { requestId: uuid() });
    assert.equal(xbA.status, 200, xbA.text);
    assert.equal((await goi("cuốc A sau xuất bến", "GET", `/api/van-chuyen/cuoc-cua-toi/${A.chuyen.id}`, DRIVER)).status, 200);
    assert.equal((await goi("chi tiết A sau xuất bến", "GET", `/api/van-chuyen/chuyen/${A.chuyen.id}`, SALES)).status, 200);
    // ADR-0059: xe trên chi tiết đơn có TÊN tài xế — thân không số giấy tờ, không nơi cấp của người.
    const xeDon = await goi("xe của đơn A (ADR-0059)", "GET", `/api/van-chuyen/xe-cua-don/${dA.id}`, SALES);
    assert.equal(xeDon.status, 200, xeDon.text);
    assert.ok(xeDon.json.chang[0].xe[0].tenTaiXe, "chống bài rỗng: có tên tài xế");
    const chup = w.q("SELECT id, ket_qua FROM vc_trip_departure_check WHERE trip_id = ?", A.chuyen.id);
    assert.deepEqual(chup.map((c: any) => c.ket_qua), ["DAT"]);
    const muc = w.q("SELECT * FROM vc_trip_departure_check_item WHERE check_id = ?", chup[0].id);
    assert.ok(muc.length >= 5, `chống bài rỗng: bản chụp có GPLX + khám sức khoẻ + Kiểm định + Bảo hiểm + phù hiệu (${muc.length})`);

    // ADR-0111 (gói A5 T11): đề nghị chuyển khách A → B (B thiếu giấy tờ) — Nhận chạy 11 điều kiện, GIAY_TO_DICH không đạt ⇒ leo thang. Thân gửi / nhận / danh
    // sách văn phòng và DÒNG KIỂM (gia_tri = ngày hết hạn sớm nhất yyyymmdd, không số giấy tờ) không chứa số của người, không nơi cấp.
    const diemA = w.q("SELECT id FROM vc_trip_stop WHERE trip_id = ? AND kind = 'PICKUP'", A.chuyen.id)[0].id;
    const gui = await goi("gửi đề nghị A → B", "POST", `/api/van-chuyen/cuoc-cua-toi/${A.chuyen.id}/de-nghi`, DRIVER, { requestId: uuid(), denChuyenId: B.chuyen.id, phamVi: "STOP", diemId: diemA });
    assert.equal(gui.status, 200, gui.text);
    const nhan = await goi("nhận đề nghị (B thiếu giấy tờ)", "POST", `/api/van-chuyen/de-nghi/${gui.json.deNghi.id}/nhan`, DRIVER2, { requestId: uuid() });
    assert.equal(nhan.status, 200, nhan.text);
    assert.equal(nhan.json.ketQua, "LEO_THANG", "chống bài rỗng: giấy tờ thiếu ⇒ leo thang");
    assert.equal((await goi("đề nghị trong ngày (văn phòng)", "GET", "/api/van-chuyen/de-nghi", ADM)).status, 200);
    const gt = w.q("SELECT ket_qua, gia_tri, gioi_han FROM vc_transfer_check WHERE transfer_id = ? AND rule_code = 'GIAY_TO_DICH'", gui.json.deNghi.id);
    assert.equal(gt.length, 1, "chống bài rỗng: có dòng kiểm giấy tờ");
    assert.equal(gt[0].ket_qua, "KHONG_DAT");
    for (const x of [gt[0].gia_tri, gt[0].gioi_han]) assert.ok(x === null || /^20\d{6}$/.test(String(x)), `gia_tri / gioi_han của GIAY_TO_DICH chỉ là ngày yyyymmdd: ${x}`);

    const soNguoi = [SO_CCCD_TX, SO_SK_TX, SO_CCCD_TX2, ...SO_GPLX_KHUNG].flatMap((s) => [s, s.slice(0, 8), s.slice(-8)]);
    const noiCap = [NOI_TX, NOI_KHUNG];
    // Thân của ba route: không số người, không nơi cấp.
    for (const t of than) {
      for (const s of soNguoi) assert.ok(!t.text.includes(s), `thân "${t.khoa}" lộ số "${s}"`);
      for (const n of noiCap) assert.ok(!t.text.includes(n), `thân "${t.khoa}" lộ nơi cấp "${n}"`);
    }
    // Nhật ký + bản chụp: không số (người lẫn xe), không nơi cấp; bỏ dấu cách / chấm / gạch cũng không có.
    for (const [ten, dl] of [["nhật ký", w.q("SELECT * FROM audit_log")], ["bản chụp xuất bến", [...w.q("SELECT * FROM vc_trip_departure_check"), ...w.q("SELECT * FROM vc_trip_departure_check_item")]],
      ["đề nghị + dòng kiểm chuyển khách", [...w.q("SELECT * FROM vc_transfer_request"), ...w.q("SELECT * FROM vc_transfer_check")]]] as const) {
      const txt = JSON.stringify(dl);
      const gon = txt.replace(/[\s.\-]/g, "");
      for (const s of [...soNguoi, SO_PHU_HIEU, "DANHDAU"]) assert.ok(!txt.includes(s) && !gon.includes(s.replace(/[\s.\-]/g, "")), `${ten} lộ số "${s}"`);
      for (const n of noiCap) assert.ok(!txt.includes(n), `${ten} lộ nơi cấp "${n}"`);
    }
  } finally {
    tat();
  }
});

test("ADR-0068 G8/G10: gộp hồ sơ — xem trước, phản hồi gộp, câu lỗi, nhật ký KHÔNG chứa số giấy tờ; số đi đúng sang hồ sơ chính (xem đủ số)", async () => {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  const tao = async (ten: string) => (await w.call("POST", "/api/parties", { as: SUP, body: { kind: "PERSON", fullName: ten, contacts: [] } })).json.party.id as string;
  const A = await tao("Gộp Dò Số");
  const B = await tao("Gộp Dò Số Chính");
  assert.equal((await w.call("POST", `/api/parties/${A}/documents`, { as: SUP, body: { typeCode: "CCCD", number: SO_CCCD, issuedPlace: NOI, expiryDate: "2035-01-01" } })).status, 201);
  assert.equal((await w.call("POST", `/api/parties/${A}/documents`, { as: SUP, body: { typeCode: "GPLX", number: SO_GPLX, classCode: "D2", expiryDate: "2031-01-01" } })).status, 201);
  const than: string[] = [];
  const p = await w.call("POST", `/api/parties/${A}/merge/preview`, { as: SUP, body: { intoPartyId: B } });
  assert.equal(p.status, 200, p.text);
  than.push(p.text);
  assert.deepEqual(p.json.chuyen.filter((x: any) => x.loai === "GIAY_TO").map((x: any) => x.nhan).sort(), ["Căn cước công dân (CCCD)", "Giấy phép lái xe Hạng D2"]);
  const sai = await w.call("POST", `/api/parties/${A}/merge`, { as: SUP, body: { intoPartyId: B, xacNhan: "sai tên" } });
  assert.equal(sai.status, 409, sai.text);
  than.push(sai.text);
  const r = await w.call("POST", `/api/parties/${A}/merge`, { as: SUP, body: { intoPartyId: B, xacNhan: "Gộp Dò Số" } });
  assert.equal(r.status, 200, r.text);
  than.push(r.text);
  than.push((await w.call("GET", `/api/parties/${A}`, { as: SUP })).text, (await w.call("GET", `/api/parties/${B}`, { as: SUP })).text);
  const nhatKy = JSON.stringify(w.q("SELECT detail FROM audit_log"));
  for (const s of [...than, nhatKy]) for (const dau of DAU_SO_NGUOI) assert.ok(!s.includes(dau), `lộ số ${dau}`);
  assert.ok(!nhatKy.includes(NOI), "nơi cấp không vào nhật ký");
  // Kế hoạch R5: bảng giấy tờ không có cột lý do — lý do huỷ dòng ở hồ sơ phụ nằm ở chi tiết nhật ký party_merged.
  assert.match(w.q("SELECT detail FROM audit_log WHERE action = 'party_merged' AND target_id = ?", A)[0].detail, /đã gộp vào hồ sơ khác/);
  const cccdB = w.q("SELECT id FROM pty_person_document WHERE party_id = ? AND document_type_code = 'CCCD'", B)[0].id;
  const xem = await w.call("POST", `/api/parties/${B}/documents/${cccdB}/reveal`, { as: SUP, body: {} });
  assert.equal(xem.json.number, SO_CCCD, "chống bài rỗng: số thật đã sang hồ sơ chính");
});

// ADR-0184 việc 3: route «Cho chạy dù thiếu giấy tờ» — số giấy tờ xe (Kiểm định) có số đánh dấu, ghi chú tự do có đánh dấu: thân trả về (200 và các câu lỗi 400 / 403 / 409),
// nhật ký, sự kiện chuyến KHÔNG chứa số giấy tờ; ghi chú tự do chỉ ở dòng cho phép — KHÔNG vào nhật ký, sự kiện, bản chụp (phán quyết P5).
test("ADR-0184: cho chạy dù thiếu giấy tờ — thân trả về, câu lỗi, nhật ký, sự kiện không chứa số giấy tờ xe; ghi chú tự do chỉ ở dòng cho phép", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    const SO_KD = "KD-DANHDAU-777";
    const GHI_CHU = "GHICHU-DANHDAU-0905123456";
    const xeId = xe(w);
    w.sqlite.prepare("UPDATE vc_vehicle_document SET document_number = ? WHERE vehicle_id = ? AND document_type_code = 'INSPECTION'").run(SO_KD, xeId);
    w.sqlite.prepare("UPDATE vc_vehicle_document SET expiry_date = '2027-03-01' WHERE vehicle_id = ?").run(xeId); // Kiểm định + Bảo hiểm hết hạn trước ngày chạy ⇒ thiếu cả hai
    const d = await don(w, { soNguoi: 2, gio: "13:00" });
    const T = await taoChuyen(w, { xe: xeId, taiXe: `pty-${DRIVER}` });
    await xepHet(w, T, d, 2);
    const id = T.chuyen.id as string;
    const version = (await w.call("GET", `/api/van-chuyen/chuyen/${id}`, { as: SUP })).json.chuyen.version;
    const goi = (as: string, body: Record<string, unknown>) => w.call("POST", `/api/van-chuyen/chuyen/${id}/cho-chay-thieu-giay`, { as, body: { version, requestId: uuid(), lyDo: null, ghiChu: null, ...body } });
    const than: string[] = [];
    const a = await goi(ADM, { loaiGiayTo: ["TPL_INSURANCE"], lyDo: "THIEU_GIAY_GIA_HAN" });
    assert.equal(a.status, 403, a.text);
    than.push(a.text);
    const b = await goi(ADM, { loaiGiayTo: ["INSPECTION"] });
    assert.equal(b.status, 403, b.text);
    than.push(b.text);
    const c = await goi(SUP, { loaiGiayTo: ["REGISTRATION"] });
    assert.equal(c.status, 409, c.text); // không có điều kiện Đăng ký xe ⇒ không thiếu
    than.push(c.text);
    const ok = await goi(SUP, { loaiGiayTo: ["TPL_INSURANCE"], ghiChu: GHI_CHU });
    assert.ok(ok.status === 200 || ok.status === 201, ok.text);
    // P12 (đợt sửa 1, chủ 2026-11-08): phản hồi thành công là chi tiết chuyến của VĂN PHÒNG nên CÓ ghi chú — đúng một chỗ, mục `choChayThieuChiTiet`; số giấy tờ thì vẫn không.
    // Đợt sửa 2 (Thấp 1): ghi chú là chữ tự do nên hiện qua `maskLongDigits` — chữ đánh dấu còn, dãy 10 chữ số thì che; dữ liệu đã ghi không đổi.
    const ghiChuHien = ok.json.choChayThieuChiTiet[0].ghiChu as string;
    assert.ok(ghiChuHien.startsWith("GHICHU-DANHDAU-"), "phần chữ của ghi chú vẫn hiện ở mục riêng của chi tiết chuyến văn phòng");
    assert.ok(!ok.text.includes("0905123456"), "dãy 10 chữ số trong ghi chú không còn trong phản hồi");
    assert.ok(!/\d{8,}/.test(ghiChuHien), "ghi chú hiện ra không còn dãy từ 8 chữ số");
    assert.equal(ok.text.split("GHICHU-DANHDAU-").length - 1, 1, "ghi chú chỉ xuất hiện một lần ở phản hồi");
    assert.ok(!ok.text.includes(SO_KD), "phản hồi thành công không có số giấy tờ");
    const lai = await goi(SUP, { loaiGiayTo: ["TPL_INSURANCE"], ghiChu: GHI_CHU, version: version + 1 });
    assert.equal(lai.status, 409, lai.text);
    than.push(lai.text);
    for (const t of than) for (const s of [SO_KD, GHI_CHU, "DANHDAU", "0905123456"]) assert.ok(!t.includes(s), `thân trả về lộ "${s}"`);
    assert.equal(w.q("SELECT note FROM vc_trip_departure_waiver WHERE trip_id = ?", id)[0].note, GHI_CHU, "chống bài rỗng: ghi chú có ở dòng cho phép");
    const nk = w.q("SELECT detail FROM audit_log WHERE action = 'trip_departure_waived'");
    assert.equal(nk.length, 1, "chống bài rỗng: có nhật ký");
    for (const [ten, dl] of [["nhật ký", w.q("SELECT * FROM audit_log")], ["sự kiện chuyến", w.q("SELECT * FROM vc_trip_event")]] as const) {
      const txt = JSON.stringify(dl);
      for (const s of [SO_KD, GHI_CHU, "DANHDAU", "0905123456"]) assert.ok(!txt.includes(s), `${ten} lộ "${s}"`);
    }
  } finally {
    tat();
  }
});

test("ADR-0212 Đ7 (đợt 2 vòng sửa 1 I-2): phiếu đăng ký CÓ PHẦN TỔ CHỨC đi hết xác minh → «đạt» (kèm kết luận Danh bạ tổ chức) → màn duyệt → duyệt: thân trả về, nhật ký, lịch sử phiếu không chứa mã số thuế, số GPKD, nơi cấp GPKD", async () => {
  const w = world();
  const HR_DK = "99999999-9999-4999-8999-999999999999";
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: XM, phone: "0900000005", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: HR_DK, phone: "0900000013", name: "Nhân Sự", perms: ["HR"] });
  const at = new Date().toISOString();
  if (w.q("SELECT 1 FROM pty_privacy_policy LIMIT 1").length === 0) {
    w.sqlite.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', ?, ?, 'x', ?, 'x')").run(at, at, at);
  }
  const id = "DK_TOCHUCDS";
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, org_role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', 'TRAVEL_AGENCY', ?, ?)").run(id, at, at);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES ('ident-tc', ?, 'EMAIL', 'tc-do-so@example.com', 'tc-do-so@example.com', ?, ?)").run(id, at, at);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, given_name, birth_date, phone_value, phone_key, document_type_code, document_number, number_key, issued_place, policy_id, consented_at, created_at, updated_at)
    VALUES ('sub-tc', ?, 1, 'Dò Tổ Chức', '1990-05-06', '0912 000 333', '0912000333', 'CCCD', '079 444 333 222', '079444333222', 'Cục thử', (SELECT id FROM pty_privacy_policy LIMIT 1), ?, ?, ?)`).run(id, at, at, at);
  w.sqlite.prepare(`INSERT INTO dk_submission_org (id, registration_id, version, display_name, legal_name, tax_code, tax_key, gpkd_number, gpkd_key, gpkd_issued_place, authority_confirmed_at, created_at, updated_at)
    VALUES ('org-tc', ?, 1, 'Công ty Dò Số Tổ Chức', 'CÔNG TY TNHH DÒ SỐ', ?, ?, ?, '41B7665544', ?, ?, ?, ?)`).run(id, MST_DK, MST_DK, GPKD_DK, NOI_GPKD_DK, at, at, at);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(at, id);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
  const tid = crypto.randomUUID();
  const key = `pty/${crypto.randomUUID().replace(/-/g, "")}`;
  w.sqlite.prepare(`INSERT INTO pty_registration_attachment (id, registration_id, slot, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'GPKD', ?, 'png', 11, ?, ?, 'ident-tc', ?, 'ident-tc')`).run(tid, id, key, "e".repeat(64), at, at);
  await w.r2.put(key, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]), { httpMetadata: { contentType: "image/png" } });
  w.sqlite.prepare("UPDATE pty_registration_attachment SET stored_at = ? WHERE id = ?").run(at, tid);
  const than: { khoa: string; text: string }[] = [];
  const goi = async (khoa: string, method: string, path: string, as: string, body?: unknown, mongDoi = 200) => {
    const r = await w.call(method, path, { as, body });
    assert.equal(r.status, mongDoi, `${khoa}: ${r.text}`);
    than.push({ khoa, text: r.text });
    return r;
  };
  const ct = await goi("chi tiết phiếu có phần tổ chức", "GET", `/api/dang-ky/phieu/${id}`, XM);
  assert.equal(ct.json.toChuc.tenToChuc, "Công ty Dò Số Tổ Chức", "chống bài rỗng: phần tổ chức có mặt");
  for (const muc of ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD", "TEN_PHAP_LY", "MA_SO_THUE", "GPKD"]) await goi(`kết luận ${muc}`, "POST", `/api/dang-ky/phieu/${id}/ket-luan`, XM, { muc, dat: true, phienBan: 1 });
  await goi("mở ảnh GPKD", "GET", `/api/dang-ky/phieu/${id}/tep/${tid}`, XM);
  await goi("xác minh đạt kèm hồ sơ tổ chức mới", "POST", `/api/dang-ky/phieu/${id}/dat`, XM, { hoSo: { kieu: "MOI" }, hoSoToChuc: { kieu: "MOI" }, phienBan: 1 });
  await goi("màn duyệt", "GET", `/api/dang-ky/phieu/${id}/xem-duyet`, HR_DK);
  await goi("duyệt", "POST", `/api/dang-ky/phieu/${id}/duyet`, HR_DK, { roleCode: "GUIDE_FREELANCE", phienBan: 1 });
  assert.equal(w.q("SELECT count(*) n FROM pty_organization_document WHERE number_key = '41B7665544'")[0].n, 1, "chống bài rỗng: GPKD đã sang hồ sơ tổ chức");
  const nhatKy = JSON.stringify(w.q("SELECT * FROM audit_log"));
  const lichSu = JSON.stringify(w.q("SELECT * FROM dk_event"));
  const gon = (t: string) => t.replace(/[\s.\-]/g, "");
  for (const s of DAU_SO_TO_CHUC.filter((x) => x !== MST_HO_SO)) {
    // Nơi cấp GPKD được hiện cho người xác minh ở chi tiết phiếu (đối chiếu với ảnh) — cùng luật nơi cấp căn cước ở đầu tệp; mọi thân khác không có. Số thì không thân nào có.
    for (const t of than) if (!(s === NOI_GPKD_DK && t.khoa === "chi tiết phiếu có phần tổ chức")) assert.ok(!t.text.includes(s) && !gon(t.text).includes(gon(s)), `thân «${t.khoa}» lộ «${s}»`);
    assert.ok(!nhatKy.includes(s) && !gon(nhatKy).includes(gon(s)), `nhật ký lộ «${s}»`);
    assert.ok(!lichSu.includes(s) && !gon(lichSu).includes(gon(s)), `lịch sử phiếu lộ «${s}»`);
  }
});
