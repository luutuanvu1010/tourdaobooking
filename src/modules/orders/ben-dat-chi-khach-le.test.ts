// Thẻ «Đối tác nợ» (kế hoạch docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md V1, mục «Chỗ dễ sai»): bên đặt CHỈ mang loại đối tác «Khách lẻ» được tách khỏi
// danh sách đối tác; mang thêm một loại đối tác khác thì tính là đối tác. Hàm công bố `benDatChiKhachLe` dựng trên CHÍNH vị từ của dấu phí đưa đón (`VE_BEN_DAT_HUONG` —
// «đối tác trả phí»), không viết vị từ thứ hai; đọc hiện trạng theo lô (một câu cho cả tập hồ sơ). Khung thử thật; tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, PARTNER, setup } from "../../../tests/audit/xac-nhan-khung.mjs";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";
import { benDatChiKhachLe, benDatHuong } from "./chang-hanh-khach-repo.ts";

type W = ReturnType<typeof setup>;
const AT = "2026-12-01T00:00:00.000Z";
function hoSo(w: W, id: string, vai: string[]): string {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, `Hồ Sơ ${id}`, AT, AT);
  vai.forEach((v, i) => w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)").run(`${id}-r${i}`, id, v, AT, AT));
  return id;
}

test("benDatChiKhachLe: chỉ «Khách lẻ» ⇒ có; «Khách lẻ» + loại đối tác khác ⇒ không; chỉ loại đối tác khác ⇒ không; không loại nào ⇒ không; hồ sơ lạ ⇒ không", async () => {
  const w = setup();
  w.gieoCapNguoiMuaMoi();
  const le = hoSo(w, "pty-chi-le", [LOAI_NGUOI_MUA_MOI]);
  const ca2 = hoSo(w, "pty-le-va-dai-ly", [LOAI_NGUOI_MUA_MOI, "TRAVEL_AGENCY"]);
  const daiLy = hoSo(w, "pty-chi-dai-ly", ["TRAVEL_AGENCY"]);
  const trong = hoSo(w, "pty-khong-loai", []);
  const ra = await benDatChiKhachLe(w.env.DB, [le, ca2, daiLy, trong, `pty-${PARTNER}`, `pty-${A}`, "pty-khong-co-that"]);
  assert.deepEqual([...ra].sort(), [le]);
  // Cùng một vị từ với dấu phí đưa đón: hồ sơ nào `benDatHuong` nhận là «đối tác trả phí» thì không bao giờ nằm trong tập «chỉ Khách lẻ».
  for (const p of [le, ca2, daiLy, trong, `pty-${PARTNER}`]) assert.ok(!((await benDatHuong(w.env.DB, p)) && ra.has(p)), p);
  assert.equal(await benDatHuong(w.env.DB, ca2), true, "mang thêm loại đối tác khác ⇒ là đối tác trả phí");
});

test("benDatChiKhachLe: đóng loại «Khách lẻ» thì thôi; tập rỗng không truy vấn", async () => {
  const w = setup();
  w.gieoCapNguoiMuaMoi();
  const le = hoSo(w, "pty-chi-le", [LOAI_NGUOI_MUA_MOI]);
  assert.deepEqual([...(await benDatChiKhachLe(w.env.DB, [le]))], [le]);
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-06-30' WHERE party_id = ?").run(le);
  assert.deepEqual([...(await benDatChiKhachLe(w.env.DB, [le]))], []);
  assert.deepEqual([...(await benDatChiKhachLe(null as unknown as D1Database, []))], []);
});
