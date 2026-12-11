// ADR-0240 L6 — các CÂU CHỐT của lô ghi (cả lô thất bại): mỗi câu chốt = khuôn `json_extract` hỏng + ĐÚNG biểu thức của câu đọc tương ứng (sửa một bên mà quên bên kia ⇒ đỏ), và dấu vân chính sách
// ở SQL khớp `dauVanChinhSach` của TypeScript trên mọi tổ hợp công tắc. Khuôn bài src/thung-rac-cau-gac.test.ts. Hành vi đầu-cuối (chen giữa đọc và ghi): src/modules/accounts/quyen-xoa-theo-vai-route.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registeredSql } from "../../shared/sql-registry.ts";
import { cauChotMau } from "../../shared/quyen-xoa-theo-vai.ts";
import { GOC_QUYEN_XOA_THU_TU, dauVanChinhSach, type ChinhSachQuyenXoa } from "../../shared/roles.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world } from "../../../tests/audit/harness.mjs";
import {
  CHON_TAI_KHOAN_TU, DIEU_KIEN_HONG_CHINH_SACH, DIEU_KIEN_HONG_DOI_CONG_TAC, DIEU_KIEN_HONG_QUAN_TRI_KHAC, SQL_DAU_VAN_CHINH_SACH, SQL_DONG_VAN_TAI_KHOAN,
} from "./repository.ts";

const sqlCua = (ten: string): string => {
  const e = registeredSql().find((x) => `${x.module}.${x.name}` === `staff.${ten}`);
  assert.ok(e, `chưa đăng ký câu staff.${ten}`);
  return e.sql;
};

test("câu chốt = khuôn + đúng biểu thức; câu đọc tài khoản và câu chốt lô đổi công tắc dùng CÙNG câu chọn tài khoản và CÙNG dòng văn bản", () => {
  assert.equal(sqlCua("quyen_xoa_chot_chinh_sach"), cauChotMau("chinhSach", DIEU_KIEN_HONG_CHINH_SACH));
  assert.equal(sqlCua("quyen_xoa_chot_doi_cong_tac"), cauChotMau("chinhSach", DIEU_KIEN_HONG_DOI_CONG_TAC));
  assert.equal(sqlCua("quyen_xoa_chot_quan_tri_khac"), cauChotMau("quanTriKhac", DIEU_KIEN_HONG_QUAN_TRI_KHAC));
  const phanChung = `${SQL_DONG_VAN_TAI_KHOAN} AS t ${CHON_TAI_KHOAN_TU} ORDER BY s.id`;
  assert.ok(sqlCua("quyen_xoa_doc_tai_khoan").endsWith(phanChung), "câu đọc kết thúc đúng phần chung");
  assert.ok(sqlCua("quyen_xoa_chot_doi_cong_tac").includes(`SELECT ${phanChung}`), "câu chốt chứa đúng phần chung");
  assert.ok(sqlCua("quyen_xoa_doc_dau_van").includes(SQL_DAU_VAN_CHINH_SACH) && sqlCua("quyen_xoa_chot_chinh_sach").includes(SQL_DAU_VAN_CHINH_SACH), "dấu chính sách cùng biểu thức");
  // Câu chọn tài khoản là MỘT hằng: mọi câu dùng nó đều chứa đúng chuỗi đó (Phần 2 của ADR-0238 sửa một chỗ).
  assert.ok(sqlCua("quyen_xoa_chot_doi_cong_tac").includes(CHON_TAI_KHOAN_TU));
});

test("dấu vân chính sách ở SQL = dauVanChinhSach của TypeScript trên cả 16 tổ hợp công tắc (ADR-0264 Đ3: bốn gốc) (không dòng = tắt; dòng hiệu lực = mốc lớn nhất)", () => {
  const w = world();
  const doc = (): string => (w.sqlite.prepare(`SELECT ${SQL_DAU_VAN_CHINH_SACH} AS dau`).get() as { dau: string }).dau;
  assert.equal(doc(), "0000", "bảng rỗng = mọi công tắc tắt");
  let n = 0;
  const dat = (goc: string, bat: 0 | 1) => {
    const luc = `2026-12-04T00:00:${String(n++).padStart(2, "0")}.000Z`;
    w.sqlite.prepare("INSERT INTO stf_role_grant_policy (id, root_permission_code, granted_permission_code, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'DATA_TRASH', ?, ?, ?, NULL, ?, NULL)").run(`p${n}`, goc, bat, luc, luc, luc);
  };
  for (let mask = 0; mask < 16; mask++) {
    const cs = Object.fromEntries(GOC_QUYEN_XOA_THU_TU.map((g, i) => [g, ((mask >> i) & 1) === 1])) as ChinhSachQuyenXoa;
    for (const g of GOC_QUYEN_XOA_THU_TU) dat(g, cs[g] ? 1 : 0);
    assert.equal(doc(), dauVanChinhSach(cs), `tổ hợp ${mask}`);
  }
});

test("bảng chính sách chỉ thêm: không sửa, không xoá; dòng mới phải có mốc lớn hơn dòng cũ của cặp; trùng mốc bị từ chối", () => {
  const w = world();
  const them = (luc: string) => w.sqlite.prepare("INSERT INTO stf_role_grant_policy (id, root_permission_code, granted_permission_code, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, 'SALES_MANAGER', 'DATA_TRASH', 1, ?, ?, NULL, ?, NULL)").run(`x${luc}`, luc, luc, luc);
  them("2026-12-04T00:00:10.000Z");
  assert.throws(() => them("2026-12-04T00:00:10.000Z"));
  assert.throws(() => them("2026-12-04T00:00:05.000Z"), /stf_policy_stale/);
  assert.throws(() => w.sqlite.prepare("UPDATE stf_role_grant_policy SET enabled = 0").run(), /stf_policy_append_only/);
  assert.throws(() => w.sqlite.prepare("DELETE FROM stf_role_grant_policy").run(), /stf_policy_append_only/);
  assert.throws(() => w.sqlite.prepare("INSERT INTO stf_role_grant_policy (id, root_permission_code, granted_permission_code, enabled, valid_from_at, created_at, updated_at) VALUES ('q', 'SALES_MANAGER', 'DATA_TRASH', 2, '2026-12-05', '2026-12-05', '2026-12-05')").run(), /CHECK/);
});
