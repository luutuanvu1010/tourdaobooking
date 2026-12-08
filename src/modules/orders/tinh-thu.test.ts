// ADR-0243 Đ1, Đ3 — luật THUẦN `dungTinhThu` của route tính thử `POST /api/orders/tinh-thu`: phí đưa đón dự kiến và «Bạn trả Công ty» từ DTO hoa hồng của Đối tác + kết quả tính phí.
// Chưa biết thì không bao giờ hiện 0: thiếu mức ⇒ số trả Công ty null; lượt đón thiếu giá gốc ⇒ phí và số trả Công ty null; không đưa đón / phí chưa áp ⇒ không dòng phí.
// Gói tinh-thu.ts bằng esbuild (khuôn src/modules/accounts/chua-kich-hoat.test.ts): tệp nhập `../pricing` và `./xac-nhan-chung.ts` theo đường thư mục (`../audit` không đuôi),
// `node --test` không giải được kiểu nhập đó.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as esbuild from "esbuild";
import type { TinhThuHoaHongResponse, ThuongMaiDoiTacDto } from "../../shared/contracts.ts";

type Module = { dungTinhThu: (v: { doiTac: ThuongMaiDoiTacDto; phi: { apDung: boolean; tong: number; thieu: unknown[] } }) => TinhThuHoaHongResponse };
const built = await esbuild.build({
  entryPoints: [new URL("./tinh-thu.ts", import.meta.url).pathname], bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent",
  plugins: [{ name: "cf-gia", setup: (b) => b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: new URL("../../../tests/audit/cloudflare-workers-gia.mjs", import.meta.url).pathname })) }],
});
const { dungTinhThu } = (await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString("base64")}`)) as Module;

const dt = (tong: { thanhTien: number; hoaHong: number | null; giaDaiLy: number | null }) => ({ duKien: true, choCongTyCaiMuc: tong.hoaHong === null, dong: [], tong });
const so = (r: { phiDon: number | null; phiChuaTinhDuoc: boolean; traCongTy: number | null }) => [r.phiDon, r.phiChuaTinhDuoc, r.traCongTy];
const du = dt({ thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 });
test("dungTinhThu: không đưa đón ⇒ không dòng phí, trả Công ty bằng giá đại lý", () => assert.deepEqual(so(dungTinhThu({ doiTac: du, phi: { apDung: false, tong: 0, thieu: [] } })), [null, false, 900_000]));
test("dungTinhThu: phí đang áp 50.000 ⇒ trả Công ty 950.000", () => assert.deepEqual(so(dungTinhThu({ doiTac: du, phi: { apDung: true, tong: 50_000, thieu: [] } })), [50_000, false, 950_000]));
test("dungTinhThu: đang áp mà miễn phí ⇒ phí 0 là số thật", () => assert.deepEqual(so(dungTinhThu({ doiTac: du, phi: { apDung: true, tong: 0, thieu: [] } })), [0, false, 900_000]));
test("dungTinhThu: có lượt thiếu giá gốc ⇒ phí và số trả Công ty đều null", () => assert.deepEqual(so(dungTinhThu({ doiTac: du, phi: { apDung: true, tong: 25_000, thieu: [{}] as never } })), [null, true, null]));
test("dungTinhThu: còn dịch vụ chờ cài mức ⇒ số trả Công ty null dù phí tính được", () => assert.deepEqual(so(dungTinhThu({ doiTac: dt({ thanhTien: 1_000_000, hoaHong: null, giaDaiLy: null }), phi: { apDung: true, tong: 50_000, thieu: [] } })), [50_000, false, null]));
test("dungTinhThu: không lộ tỷ lệ", () => assert.doesNotMatch(JSON.stringify(dungTinhThu({ doiTac: du, phi: { apDung: false, tong: 0, thieu: [] } })), /rateBp|perPax|tyLe|"muc"|giaVon/));
test("dungTinhThu: doiTac chép từng trường (danh sách trắng) — khoá lạ của đầu vào không đi ra", () => {
  const r = dungTinhThu({ doiTac: { ...du, rateBp: 1000 } as never, phi: { apDung: false, tong: 0, thieu: [] } });
  assert.deepEqual(Object.keys(r).sort(), ["doiTac", "phiChuaTinhDuoc", "phiDon", "traCongTy"]);
  assert.deepEqual(Object.keys(r.doiTac).sort(), ["choCongTyCaiMuc", "dong", "duKien", "tong"]);
});
