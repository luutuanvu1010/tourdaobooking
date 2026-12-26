// Luật thuần của mục «Công nợ với Tour Đảo» ở trang «Của tôi» của đối tác (src/modules/billing/cong-no-cua-toi-luat.ts — kế hoạch
// docs/superpowers/plans/2026-12-24-doi-tac-xem-tong-phai-tra-ke-hoach.md việc W1). Số tiền lấy đúng từng đồng từ mục 3 của đặc tả
// docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md (ví dụ 1, 3, 4, 5). Tên người, tên tổ chức là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { xemDuocPhieuCongNo } from "../../shared/cong-no-dai-ly.ts";
import type { PermissionCode } from "../../shared/permissions.ts";
import { benDatTrongPhamVi, donTrongMuc, nhomCongNoCuaToi, type NguoiXemCongNo, type TuCachXem } from "./cong-no-cua-toi-luat.ts";
import { gomDoiTacNo, type DonDoiTacNo } from "./doi-tac-no-luat.ts";

const BAY_GIO = "2026-12-24T03:00:00.000Z"; // 10:00 ngày 24/12/2026 giờ Việt Nam
const NGAY_28 = "2026-12-28";
const TUAN_SAU = "2026-12-31";
const HAN_CON = "2026-12-30T03:00:00.000Z";
const AN_HAN_CON = "2026-12-30T15:00:00.000Z";
const HAN_QUA = "2026-12-20T03:00:00.000Z";
const AN_HAN_QUA = "2026-12-21T03:00:00.000Z";
const TEN = new Map([["A", "Lễ tân A"], ["B", "Đối tác B"], ["X", "Công ty lữ hành X"], ["Y", "Khách sạn Y"], ["Z", "Nhà nghỉ Z"]]);
const KHONG_TO_CHUC: TuCachXem = { quanLy: [], dangGan: [] };
const nguoi = (id: string, partyId: string | null, permissions: PermissionCode[] = ["PARTNER"]): NguoiXemCongNo => ({ id, partyId, permissions });
const A = nguoi("tk-a", "A");
const B = nguoi("tk-b", "B");
const C = nguoi("tk-c", "C"); // người quản lý của X
const D = nguoi("tk-d", "D"); // thành viên của X
let n = 0;
/** Một đơn đầu vào (đầu ra theo đơn của phần 1); mặc định Thanh toán ngay, đi tuần sau. */
function don(benDat: string, nguoiLapId: string, tong: number, daThu: number, them: Partial<DonDoiTacNo> = {}): DonDoiTacNo {
  const so = ++n;
  return {
    orderId: `o${so}`, maDon: `TD-20261224-${String(so).padStart(4, "0")}`, nguoiLapId, partyId: benDat, phieu: { tong, daThu, daTraLai: 0, conLai: tong - daThu, thieuMuc: false },
    traSau: false, hanTra: null, hetAnHan: null, ngayDi: TUAN_SAU, choKeToan: 0, nguoiDoiTacGiu: 0, chiKhachLe: false, ...them,
  };
}
const traSau = (hanTra: string | null = HAN_CON, hetAnHan: string | null = AN_HAN_CON): Partial<DonDoiTacNo> => ({ traSau: true, hanTra, hetAnHan });
const muc = (dons: readonly DonDoiTacNo[], ai: NguoiXemCongNo, tuCach: TuCachXem = KHONG_TO_CHUC) => nhomCongNoCuaToi(dons, { nguoi: ai, tuCach, ten: (p) => TEN.get(p) ?? "—", bayGio: BAY_GIO });
const KHOA_NHOM = ["canTraLai", "chiDonToiLap", "choXacNhan", "don", "loai", "phaiTra", "quaHan", "tenToChuc"];
const KHOA_DON = ["choXacNhan", "conLai", "hanTra", "maDon", "ngayDi", "orderId", "quaHan", "traSau"];

test("ví dụ 1 — đối tác cá nhân A có hai đơn đứng tên mình: «Bạn còn phải trả Tour Đảo 1.447.500 ₫», đơn 1 «997.500 ₫ · đi 28/12», đơn 2 «450.000 ₫ · hạn trả …»", () => {
  const d1 = don("A", "tk-a", 997_500, 0, { ngayDi: NGAY_28 }); // thanh toán ngay, đi 28/12, chưa trả
  const d2 = don("A", "nv-1", 950_000, 500_000, traSau()); // trả sau còn trong hạn (văn phòng lập giùm), đã chuyển 500.000 ₫ và Kế toán đã xác nhận
  const cuaB = don("B", "tk-b", 300_000, 0);
  const kq = muc([d1, d2, cuaB], A);
  assert.equal(kq.nhom.length, 1, "đối tác cá nhân: đúng một nhóm của chính mình");
  const g = kq.nhom[0]!;
  assert.deepEqual([g.loai, g.tenToChuc, g.chiDonToiLap, g.phaiTra, g.quaHan, g.choXacNhan, g.canTraLai], ["CUA_TOI", null, false, 1_447_500, 0, 0, 0]);
  assert.deepEqual(g.don, [
    { orderId: d1.orderId, maDon: d1.maDon, ngayDi: NGAY_28, traSau: false, hanTra: null, quaHan: false, conLai: 997_500, choXacNhan: 0 },
    { orderId: d2.orderId, maDon: d2.maDon, ngayDi: TUAN_SAU, traSau: true, hanTra: HAN_CON, quaHan: false, conLai: 450_000, choXacNhan: 0 },
  ], "thứ tự: ngày đi gần trước; đơn của B không lọt vào");
  // Ví dụ 6 (vế «bằng hàng của A trong thẻ Đối tác nợ của Kế toán»): cùng hàm gom của phần 1 nên cùng số.
  const the = gomDoiTacNo({ don: [d1, d2, cuaB], ten: (p) => TEN.get(p) ?? "—", bayGio: BAY_GIO }).doiTac.find((b) => b.partyId === "A")!;
  assert.deepEqual([g.phaiTra, g.canTraLai, g.quaHan, g.choXacNhan, g.don.map((d) => d.conLai)], [the.no, the.canTraLai, the.quaHan, the.choXacNhan, the.don.map((d) => d.conLai)]);
});

test("ví dụ 2 và 3 — khoản chờ Kế toán xác nhận không trừ vào số phải trả; đơn trả sau quá hạn lên đầu và vào «trong đó quá hạn»; ân hạn và «chờ vé» không tính là quá hạn", () => {
  const d1 = don("A", "tk-a", 997_500, 0, { ngayDi: NGAY_28, choKeToan: 997_500 });
  const d2 = don("A", "tk-a", 950_000, 500_000, traSau(HAN_QUA, AN_HAN_QUA));
  const g = muc([d1, d2], A).nhom[0]!;
  assert.deepEqual([g.phaiTra, g.choXacNhan, g.quaHan], [1_447_500, 997_500, 450_000]);
  assert.deepEqual(g.don.map((d) => [d.orderId, d.quaHan, d.conLai, d.choXacNhan]), [[d2.orderId, true, 450_000, 0], [d1.orderId, false, 997_500, 997_500]], "đơn quá hạn đứng đầu dù đi sau");
  const anHan = don("A", "tk-a", 300_000, 0, traSau(HAN_QUA, AN_HAN_CON)); // qua hạn trả, còn trong ân hạn
  const choVe = don("A", "tk-a", 200_000, 0, traSau(null, null)); // đơn «chờ vé» chưa tính hạn
  const g2 = muc([anHan, choVe], A).nhom[0]!;
  assert.deepEqual([g2.phaiTra, g2.quaHan, g2.don.map((d) => d.quaHan)], [500_000, 0, [false, false]]);
  // Đang ân hạn thì mang mốc hết ân hạn (danh sách cũ ở «Trả sau của tôi» có báo — W4 không được làm mất); trong hạn, quá hạn, «chờ vé», Tour Đảo cần trả lại thì không.
  assert.deepEqual(g2.don.map((d) => [d.orderId, d.anHan]), [[anHan.orderId, { hetLuc: AN_HAN_CON }], [choVe.orderId, undefined]]);
  assert.equal(g.don.some((d) => "anHan" in d), false, "đơn đã hết ân hạn: chỉ «Quá hạn»");
  assert.equal("anHan" in muc([don("A", "tk-a", 100_000, 150_000, traSau(HAN_QUA, AN_HAN_CON))], A).nhom[0]!.don[0]!, false, "không còn nợ thì không có ân hạn");
});

test("ví dụ 4 — Tour Đảo thu dư: B thấy «Bạn còn phải trả Tour Đảo 300.000 ₫» và dòng riêng «Tour Đảo cần trả lại bạn 50.000 ₫», hai số không tự trừ cho nhau", () => {
  const thuDu = don("B", "tk-b", 950_000, 1_000_000);
  const conNo = don("B", "tk-b", 300_000, 0);
  const g = muc([thuDu, conNo, don("A", "tk-a", 997_500, 0)], B).nhom[0]!;
  assert.deepEqual([g.phaiTra, g.canTraLai], [300_000, 50_000], "không bù thành 250.000");
  assert.deepEqual(g.don.map((d) => [d.orderId, d.conLai]).sort(), [[thuDu.orderId, -50_000], [conNo.orderId, 300_000]].sort(), "đơn Tour Đảo cần trả lại vẫn có dòng, giữ dấu âm");
});

test("ví dụ 5 — tổ chức X: người quản lý C thấy cả ba đơn 5.000.000 ₫; thành viên D chỉ thấy hai đơn mình lập 3.200.000 ₫ kèm cờ «chỉ gồm đơn bạn lập»", () => {
  const x1 = don("X", "tk-d", 1_700_000, 0);
  const x2 = don("X", "tk-d", 1_500_000, 0);
  const x3 = don("X", "tk-e", 1_800_000, 0); // thành viên khác lập
  const dons = [x1, x2, x3, don("A", "tk-a", 997_500, 0)];
  const cuaC = muc(dons, C, { quanLy: ["X"], dangGan: ["X"] });
  assert.equal(cuaC.nhom.length, 1, "C không có đơn đứng tên mình ⇒ không có nhóm của chính mình");
  assert.deepEqual([cuaC.nhom[0]!.loai, cuaC.nhom[0]!.tenToChuc, cuaC.nhom[0]!.chiDonToiLap, cuaC.nhom[0]!.phaiTra, cuaC.nhom[0]!.don.length], ["TO_CHUC", "Công ty lữ hành X", false, 5_000_000, 3]);
  const cuaD = muc(dons, D, { quanLy: [], dangGan: ["X"] });
  assert.equal(cuaD.nhom.length, 1);
  assert.deepEqual([cuaD.nhom[0]!.loai, cuaD.nhom[0]!.tenToChuc, cuaD.nhom[0]!.chiDonToiLap, cuaD.nhom[0]!.phaiTra], ["TO_CHUC", "Công ty lữ hành X", true, 3_200_000]);
  assert.deepEqual(cuaD.nhom[0]!.don.map((d) => d.orderId).sort(), [x1.orderId, x2.orderId].sort(), "đơn của thành viên khác không lọt");
  // Thành viên đã rời tổ chức: không còn nhóm của tổ chức đó, chỉ còn nhóm (trống) của chính mình.
  const daRoi = muc(dons, D, KHONG_TO_CHUC);
  assert.deepEqual(daRoi.nhom, [{ loai: "CUA_TOI", tenToChuc: null, chiDonToiLap: false, phaiTra: 0, quaHan: 0, choXacNhan: 0, canTraLai: 0, don: [] }]);
});

test("nhóm — mỗi nhóm một tổng riêng, không cộng chung: đơn đứng tên mình + tổ chức mình quản lý + tổ chức mình là thành viên ⇒ ba nhóm", () => {
  const E = nguoi("tk-e", "E");
  const dons = [
    don("E", "tk-e", 100_000, 0), don("X", "tk-e", 200_000, 0), don("X", "tk-d", 400_000, 0), don("Y", "tk-e", 800_000, 0), don("Y", "tk-d", 1_600_000, 0), don("Z", "tk-e", 3_200_000, 0),
  ];
  const kq = muc(dons, E, { quanLy: ["X"], dangGan: ["Y", "X"] });
  assert.deepEqual(kq.nhom.map((g) => [g.loai, g.tenToChuc, g.chiDonToiLap, g.phaiTra, g.don.length]), [
    ["CUA_TOI", null, false, 100_000, 1],
    ["TO_CHUC", "Công ty lữ hành X", false, 600_000, 2],
    ["TO_CHUC", "Khách sạn Y", true, 800_000, 1],
  ], "Z không phải tổ chức của E: đơn E lập đứng tên Z không lọt (E đã rời Z)");
  // Tổ chức không có đơn nào vẫn có nhóm (trống); nhóm của chính mình thì vắng khi đã có nhóm tổ chức mà mình không có đơn.
  const trong = muc([], E, { quanLy: ["X"], dangGan: ["Y"] });
  assert.deepEqual(trong.nhom.map((g) => [g.loai, g.tenToChuc, g.chiDonToiLap, g.phaiTra, g.don.length]), [["TO_CHUC", "Công ty lữ hành X", false, 0, 0], ["TO_CHUC", "Khách sạn Y", true, 0, 0]]);
  assert.deepEqual(muc([], E).nhom.map((g) => [g.loai, g.don.length]), [["CUA_TOI", 0]], "không có nhóm tổ chức nào ⇒ vẫn trả nhóm (trống) của chính mình");
  assert.deepEqual(muc([], nguoi("tk-moi", null)).nhom.map((g) => [g.loai, g.don.length]), [["CUA_TOI", 0]], "tài khoản chưa gắn hồ sơ: một nhóm trống");
});

test("tiền khách người của tổ chức đang giữ: người quản lý nhận con số (không tên), thành viên không nhận gì, kể cả trên đơn chính mình lập", () => {
  const dons = [don("X", "tk-d", 1_700_000, 0, { nguoiDoiTacGiu: 500_000 }), don("X", "tk-e", 1_800_000, 0)];
  const quanLy = muc(dons, C, { quanLy: ["X"], dangGan: ["X"] }).nhom[0]!;
  assert.deepEqual([quanLy.phaiTra, quanLy.don.map((d) => d.nguoiDoiTacGiu)], [3_500_000, [undefined, 500_000]], "số phải trả vẫn đủ; chỉ đơn có người giữ mới mang trường này");
  const thanhVien = muc(dons, D, { quanLy: [], dangGan: ["X"] });
  assert.equal(thanhVien.nhom[0]!.phaiTra, 1_700_000);
  assert.doesNotMatch(JSON.stringify(thanhVien), /nguoiDoiTacGiu|500000/);
});

test("đối tác chỉ mang loại «Khách lẻ» (nằm nhóm riêng ở thẻ của Kế toán) vẫn thấy đúng số của mình", () => {
  const g = muc([don("A", "nv-1", 600_000, 0, { chiKhachLe: true })], A).nhom[0]!;
  assert.deepEqual([g.phaiTra, g.don.length], [600_000, 1]);
});

test("danh sách trắng — thân trả không có hạn mức, người lập, mã hồ sơ hay ba số thừa của Phiếu", () => {
  const dons = [don("A", "nv-1", 997_500, 0), don("X", "tk-a", 300_000, 0), don("X", "tk-a", 200_000, 0, { nguoiDoiTacGiu: 50_000 })];
  const kq = muc(dons, A, { quanLy: [], dangGan: ["X"] });
  assert.deepEqual(Object.keys(kq), ["nhom"]);
  for (const g of kq.nhom) {
    assert.deepEqual(Object.keys(g).sort(), KHOA_NHOM);
    for (const d of g.don) assert.deepEqual(Object.keys(d).sort(), KHOA_DON);
  }
  const than = JSON.stringify(kq);
  assert.doesNotMatch(than, /hanMuc|conDuocDung|nguoiLap|partyId|"tong"|daThu|thieuMuc|nv-1|tk-a/);
});

test("ai mở được Phiếu thì mới có đơn — `donTrongMuc` là đúng `xemDuocPhieuCongNo` với tư cách tính theo tập; tài khoản không phải đối tác thuần không có đơn nào", () => {
  const tc: TuCachXem = { quanLy: ["X"], dangGan: ["X", "Y"] };
  const E = nguoi("tk-e", "E");
  for (const [benDat, nguoiLapId, mong] of [["E", "nv-1", true], ["X", "tk-d", true], ["Y", "tk-e", true], ["Y", "tk-d", false], ["Z", "tk-e", false], ["A", "tk-e", false]] as const) {
    assert.equal(donTrongMuc(E, tc, { partyId: benDat, nguoiLapId }), mong, `${benDat} / ${nguoiLapId}`);
    const laNguoiToChuc = tc.quanLy.includes(benDat) || (nguoiLapId === E.id && tc.dangGan.includes(benDat));
    assert.equal(donTrongMuc(E, tc, { partyId: benDat, nguoiLapId }), xemDuocPhieuCongNo(E, benDat, laNguoiToChuc), "cùng một vị từ với route Phiếu");
  }
  assert.deepEqual([...benDatTrongPhamVi(E, tc)].sort(), ["E", "X", "Y"]);
  assert.deepEqual([...benDatTrongPhamVi(nguoi("tk-moi", null), KHONG_TO_CHUC)], []);
  // Hàm thuần tự đóng kín (route còn chặn trước bằng CÙNG luật «đối tác thuần»): tài khoản vừa là nhân viên vừa giữ quyền Đối tác, và nhân viên thuần, không có đơn nào —
  // kể cả khi chính họ mở được Phiếu của đơn đó hôm nay (Bán hàng kèm Đối tác là bên đặt; Kế toán mở được mọi Phiếu).
  const dons = [don("A", "tk-a", 997_500, 0), don("X", "tk-a", 300_000, 0)];
  const quanLyX: TuCachXem = { quanLy: ["X"], dangGan: ["X"] };
  assert.equal(muc(dons, A, quanLyX).nhom.flatMap((g) => g.don).length, 2, "chống bài rỗng: đối tác thuần thấy cả hai đơn");
  for (const quyen of [["SALES", "PARTNER"], ["ADMIN", "PARTNER"], ["FIELD", "PARTNER"], ["ACCOUNTING", "PARTNER"], ["SALES"], ["ACCOUNTING"], ["SUPER_ADMIN"]] as PermissionCode[][]) {
    const lai = nguoi("tk-a", "A", quyen);
    assert.deepEqual(muc(dons, lai, quanLyX).nhom.flatMap((g) => g.don), [], quyen.join("+"));
    assert.equal(benDatTrongPhamVi(lai, quanLyX).size, 0, `${quyen.join("+")}: không đọc đơn của bên nào`);
  }
});
