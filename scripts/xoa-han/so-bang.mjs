// SO MỌI BẢNG trước và sau một lần «Xoá hẳn» (ADR-0291): dòng mất phải đúng bằng tập đã khai trong khai.mjs, dòng đổi chỉ ở bảng gốc, bảng ghi rỗng kèm và cột bỏ con trỏ, dòng mới chỉ ở sổ và nhật ký.
// Dùng chung cho bài kiểm và lệnh thử trên bản sao dữ liệu thật. Chỉ trả tên bảng và số đếm, không bao giờ trả nội dung dòng.
import { KHAI } from "./khai.mjs";

const BANG_THEM = new Set(["aud_purge_log", "aud_purge_file", "audit_log"]);
/** Bảng kỹ thuật của máy chủ (vé chống gửi trùng, bộ đếm chống dò PIN) đổi ở mọi lời gọi. */
const BO_QUA = new Set(["lg_lan_gui", "login_attempt"]);
export function anhMoiBang(db) {
  const bang = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").all().map((r) => r.name).filter((b) => !BO_QUA.has(b));
  return new Map(bang.map((b) => [b, new Map(db.prepare(`SELECT rowid AS _r, * FROM "${b}"`).all().map((r) => [r._r, JSON.stringify(r)]))]));
}
const dong = (db, bang, dk, ma) => (dk.includes("{x}") ? db.prepare(`SELECT rowid AS r FROM "${bang}" WHERE ${dk.replaceAll("{x}", "= ?1")}`).all(ma) : []).map((x) => x.r);
/** Tập dòng được phép mất / đổi khi xoá hẳn một bản ghi — tính TRƯỚC khi xoá, từ chính điều kiện đếm. */
export function tapDaKhai(db, loai, ma) {
  const k = KHAI[loai], mat = new Map(), doi = new Map();
  const them = (m, b, rs) => m.set(b, new Set([...(m.get(b) ?? []), ...rs]));
  for (const [, b, dk] of k.rieng) them(mat, b, dong(db, b, dk, ma));
  for (const [, b, , dk] of k.boTro ?? []) them(doi, b, dong(db, b, dk, ma));
  for (const [b, cot] of k.rongKem ?? []) them(doi, b, dong(db, b, `${cot} {x}`, ma));
  for (const [, b, cot] of k.rongNgoai ?? []) them(doi, b, dong(db, b, `${cot} {x}`, ma));
  them(doi, k.goc, dong(db, k.goc, `${k.khoa} {x}`, ma));
  return { mat, doi };
}
/** Danh sách chỗ lệch dạng «bảng: mô tả n dòng»; rỗng = đúng khai báo. */
export function lechKhai(truoc, sau, khai) {
  const lech = [];
  for (const [b, cu] of truoc) {
    const moi = sau.get(b) ?? new Map(), mat = khai.mat.get(b) ?? new Set(), doi = khai.doi.get(b) ?? new Set();
    let matThua = 0, conSot = 0, doiThua = 0, them = 0;
    for (const [r, s] of cu) {
      if (!moi.has(r)) { if (!mat.has(r)) matThua++; } else if (mat.has(r)) conSot++; else if (moi.get(r) !== s && !doi.has(r)) doiThua++;
    }
    for (const r of moi.keys()) if (!cu.has(r) && !BANG_THEM.has(b)) them++;
    for (const [ten, n] of [["mất ngoài khai", matThua], ["đã khai mà còn", conSot], ["đổi ngoài khai", doiThua], ["thêm", them]]) if (n > 0) lech.push(`${b}: ${ten} ${n}`);
  }
  return lech;
}
