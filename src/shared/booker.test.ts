import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_BOOKER_TEXT, benDatChoTaiKhoan, benDatDoiTacBiCam, chonTuCach, tuCachCuaDon, type TuCachDong, bookerPayload, canPickMatch, describeBookerChange, doiTacTrungSo, lookupReady, matchNote, parseBooker } from "./booker.ts";

const U = "0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0";

test("parseBooker: vắng cả hai (undefined/null/rỗng) = không gắn", () => {
  for (const [id, nb] of [[undefined, undefined], [null, null], ["", undefined]] as const) assert.deepEqual(parseBooker(id, nb), { ok: true, value: { kind: "none" } });
});

test("parseBooker: hồ sơ có sẵn — UUID hoặc pty-UUID; sai dạng bị từ chối", () => {
  assert.deepEqual(parseBooker(U, undefined), { ok: true, value: { kind: "existing", partyId: U } });
  assert.deepEqual(parseBooker(`pty-${U}`, null), { ok: true, value: { kind: "existing", partyId: `pty-${U}` } });
  for (const bad of ["x", 42, `ptr-${U}`]) assert.deepEqual(parseBooker(bad, undefined), { ok: false, message: "Hồ sơ khách không hợp lệ." });
});

test("parseBooker: gửi cả hai → lỗi", () => {
  assert.deepEqual(parseBooker(U, { fullName: "A", phone: "0901234567" }), { ok: false, message: "Chỉ chọn một: dùng hồ sơ có sẵn hoặc tạo hồ sơ mới." });
});

// ĐỔI CÓ CHỦ ĐÍCH 9/12/2026 (ADR-0250 Đ5, chủ chọn A): hồ sơ nhận số nước ngoài — «+1 415 555 0100» nay hợp lệ; số sai dạng nhận câu mới CAU_SO_HO_SO_SAI.
test("parseBooker: hồ sơ mới — gọn khoảng trắng tên, chuẩn hoá SĐT (kể cả số nước ngoài); thiếu tên / số sai dạng bị từ chối", () => {
  assert.deepEqual(parseBooker(undefined, { fullName: "  Trần   Thị B ", phone: "+84 901 234 567" }), { ok: true, value: { kind: "new", fullName: "Trần Thị B", phone: "0901234567" } });
  assert.deepEqual(parseBooker(undefined, { fullName: " ", phone: "0901234567" }), { ok: false, message: "Cần tên khách để tạo hồ sơ." });
  assert.deepEqual(parseBooker(undefined, { fullName: "A", phone: "+1 415 555 0100" }), { ok: true, value: { kind: "new", fullName: "A", phone: "+14155550100" } });
  const r = parseBooker(undefined, { fullName: "A", phone: "+1 41" });
  assert.ok(!r.ok && /số nước ngoài dạng \+mã nước/.test(r.message));
  assert.deepEqual(parseBooker(undefined, ["A"]), { ok: false, message: "Thông tin tạo hồ sơ khách không hợp lệ." });
  assert.deepEqual(parseBooker(undefined, { fullName: "A".repeat(201), phone: "0901234567" }), { ok: false, message: "Tên khách tối đa 200 ký tự." });
});

test("canPickMatch / matchNote: chỉ cá nhân đang hoạt động chọn được", () => {
  assert.equal(canPickMatch({ kind: "PERSON", active: true }), true);
  assert.equal(canPickMatch({ kind: "PERSON", active: false }), false);
  assert.equal(canPickMatch({ kind: "ORGANIZATION", active: true }), false);
  for (const coO of [true, false]) {
    assert.equal(matchNote({ kind: "PERSON", active: true }, coO), null);
    assert.equal(matchNote({ kind: "PERSON", active: false }, coO), "đã ngưng");
    assert.equal(matchNote({ kind: "ORGANIZATION", active: false }, coO), "đã ngưng", "ngưng được nói trước tổ chức");
  }
});

// Task 14, nợ (d) (T11 M3): câu cạnh hồ sơ tổ chức trỏ tới ô chọn đối tác CHỈ khi người đọc có ô đó (người lập đơn không giữ quyền Đối tác); Đối tác và tài khoản lai không có ô ⇒ câu trung tính.
// Từ thiết kế lại màn Tạo đơn (18/10, DAC-TA §4.3) ô đó là công tắc «Đơn của: Khách lẻ | Qua đối tác» ở cả form lẫn bảng «Đổi khách» — câu phải gọi đúng NHÃN đang thấy
// (vòng sửa cuối 19/10: câu cũ trỏ tới nút «Đặt qua đối tác» đã không còn).
test("matchNote: tổ chức — chỉ trỏ tới công tắc «Đơn của» khi người đọc CÓ ô chọn đối tác; không thì câu trung tính, không nhắc ô", () => {
  const coO = matchNote({ kind: "ORGANIZATION", active: true }, true);
  assert.equal(coO, "tổ chức — đại lý thì bấm “Qua đối tác” ở hàng “Đơn của”");
  assert.ok(!/Đặt qua đối tác/.test(coO ?? ""), "không nhắc nhãn cũ đã gỡ");
  const trungTinh = matchNote({ kind: "ORGANIZATION", active: true }, false);
  assert.equal(trungTinh, "tổ chức — do văn phòng gắn bên đặt");
  assert.ok(!/ ô /.test(trungTinh ?? ""), "câu trung tính không nhắc ô nào");
});

test("lookupReady: cùng chuẩn với máy chủ (số Việt Nam 10 số)", () => {
  assert.equal(lookupReady("0901 234 567"), true);
  assert.equal(lookupReady("+84901234567"), true);
  assert.equal(lookupReady("090123"), false);
  assert.equal(lookupReady("+1 415 555 0100"), false);
});

test("bookerPayload: lựa chọn giao diện → trường gửi lên", () => {
  assert.deepEqual(bookerPayload({ kind: "none" }, "A", "0901"), { bookerPartyId: null });
  assert.deepEqual(bookerPayload({ kind: "existing", partyId: U, name: "B" }, "A", "0901"), { bookerPartyId: U });
  assert.deepEqual(bookerPayload({ kind: "new" }, "  Trần B ", " 0901234567 "), { newBooker: { fullName: "Trần B", phone: "0901234567" } });
});

test("describeBookerChange: chỉ tên, null khi không đổi", () => {
  const a = { id: "a", name: "Nguyễn A" };
  const b = { id: "b", name: "Trần B" };
  const none = { id: null, name: null };
  assert.equal(describeBookerChange(a, a), null);
  assert.equal(describeBookerChange(none, none), null);
  assert.equal(describeBookerChange(none, b), "gắn hồ sơ khách “Trần B”");
  assert.equal(describeBookerChange(a, none), "bỏ gắn hồ sơ khách “Nguyễn A”");
  assert.equal(describeBookerChange(a, b), "đổi hồ sơ khách “Nguyễn A” → “Trần B”");
});

test("benDatChoTaiKhoan (ADR-0077 đ3 (i), thu hẹp): Đối tác có hồ sơ được hưởng ⇒ chính hồ sơ đó, bất kể thân gửi gì", () => {
  const nhieu = [{ kind: "none" }, { kind: "existing", partyId: "pty-khac" }, { kind: "new", fullName: "A", phone: "0901234567" }] as const;
  for (const guiLen of nhieu) assert.deepEqual(benDatChoTaiKhoan({ laDoiTac: true, benThayMat: "pty-minh", laNguoiHuong: true, guiLen }), { kind: "existing", partyId: "pty-minh" });
});

test("benDatChoTaiKhoan: Đối tác có hồ sơ nhưng KHÔNG được hưởng, Đối tác chưa gắn hồ sơ, hoặc không phải Đối tác ⇒ giữ nguyên điều thân gửi", () => {
  const guiLen = { kind: "existing", partyId: "pty-khac" } as const;
  assert.equal(benDatChoTaiKhoan({ laDoiTac: true, benThayMat: "pty-minh", laNguoiHuong: false, guiLen }), guiLen);
  assert.equal(benDatChoTaiKhoan({ laDoiTac: true, benThayMat: null, laNguoiHuong: false, guiLen }), guiLen);
  assert.equal(benDatChoTaiKhoan({ laDoiTac: true, benThayMat: null, laNguoiHuong: true, guiLen }), guiLen, "không có hồ sơ thì không thể ghi hồ sơ của tài khoản");
  assert.equal(benDatChoTaiKhoan({ laDoiTac: false, benThayMat: "pty-minh", laNguoiHuong: true, guiLen }), guiLen, "tài khoản không giữ quyền Đối tác không bị ép");
  assert.equal(benDatChoTaiKhoan({ laDoiTac: false, benThayMat: "pty-minh", laNguoiHuong: false, guiLen: { kind: "none" } }).kind, "none");
});

test("benDatDoiTacBiCam (K1, lời chủ 2026-10-09): tài khoản Đối tác gửi hồ sơ CÓ SẴN đang được hưởng mà khác hồ sơ của chính mình và khác bên đặt đang lưu ⇒ bị cấm", () => {
  const goc = { laDoiTac: true, benThayMat: "pty-minh", guiLen: { kind: "existing", partyId: "pty-dai-ly" }, guiLaNguoiHuong: true, benDatDangLuu: null } as const;
  assert.equal(benDatDoiTacBiCam(goc), true);
  assert.equal(benDatDoiTacBiCam({ ...goc, benDatDangLuu: "pty-khac-nua" }), true, "bên đặt đang lưu là hồ sơ khác thì không được miễn");
  assert.equal(benDatDoiTacBiCam({ ...goc, benThayMat: null }), true, "chưa gắn hồ sơ: luật này vẫn cấm (đường lập đơn trả 409 trước, đường đổi khách trả 403)");
});

test("benDatDoiTacBiCam: các ngoại lệ — bên đặt đang lưu, chính hồ sơ của tài khoản, hồ sơ không được hưởng, không gửi hồ sơ có sẵn, không giữ quyền Đối tác", () => {
  const goc = { laDoiTac: true, benThayMat: "pty-minh", guiLen: { kind: "existing", partyId: "pty-dai-ly" }, guiLaNguoiHuong: true, benDatDangLuu: null } as const;
  assert.equal(benDatDoiTacBiCam({ ...goc, benDatDangLuu: "pty-dai-ly" }), false, "văn phòng đã gắn đúng bên này lên nháp: Đối tác lưu lại nháp không bị chặn");
  assert.equal(benDatDoiTacBiCam({ ...goc, guiLen: { kind: "existing", partyId: "pty-minh" } }), false, "chọn đúng hồ sơ của chính mình");
  assert.equal(benDatDoiTacBiCam({ ...goc, guiLaNguoiHuong: false }), false, "khách lẻ / tổ chức không được hưởng: luật khác lo");
  assert.equal(benDatDoiTacBiCam({ ...goc, guiLen: { kind: "none" } }), false);
  assert.equal(benDatDoiTacBiCam({ ...goc, guiLen: { kind: "new", fullName: "A", phone: "0901234567" } }), false);
  assert.equal(benDatDoiTacBiCam({ ...goc, laDoiTac: false }), false, "nhân viên văn phòng không giữ quyền Đối tác chọn tự do");
});

test("NO_BOOKER_TEXT: dòng xám «chưa liên kết (không bắt buộc)», không còn nhãn vàng «Chưa gắn hồ sơ khách»", () => {
  assert.equal(NO_BOOKER_TEXT, "Hồ sơ khách: chưa liên kết (không bắt buộc)");
});

test("doiTacTrungSo: trùng số, hai hồ sơ, một hồ sơ là người được hưởng → trả đúng đối tác đó", () => {
  const matches = [{ id: "pty-a", displayName: "Khách A" }, { id: "pty-b", displayName: "Đại lý B" }];
  assert.deepEqual(doiTacTrungSo(matches, [{ partyId: "pty-b", ten: "Đại lý B" }]), { partyId: "pty-b", ten: "Đại lý B" });
});

test("doiTacTrungSo: không hồ sơ nào là người được hưởng → null; matches rỗng → null", () => {
  assert.equal(doiTacTrungSo([{ id: "pty-a", displayName: "Khách A" }], [{ partyId: "pty-z", ten: "Z" }]), null);
  assert.equal(doiTacTrungSo([{ id: "pty-a", displayName: "Khách A" }], []), null);
  assert.equal(doiTacTrungSo([], [{ partyId: "pty-b", ten: "B" }]), null);
});

// ---- ADR-0213 Đ3 (mốc B1 Task 11): chọn tư cách theo từng đơn — hàm thuần, gốc lắp ráp đưa danh sách tư cách của người gọi -----------------------------------
const CA_NHAN: TuCachDong = { partyId: "pty-nam", ten: "Nam", laToChuc: false, loai: "CA_NHAN" };
const SUNRISE: TuCachDong = { partyId: "pty-sunrise", ten: "Khách sạn Sunrise", laToChuc: true, loai: "MANAGER" };

test("chonTuCach: không có tư cách nào ⇒ đường hôm nay (chon null) khi không gửi; gửi một tư cách ⇒ 403 (không còn thay mặt)", () => {
  for (const t of [undefined, null, ""]) assert.deepEqual(chonTuCach([], t), { ok: true, chon: null });
  assert.deepEqual(chonTuCach([], "pty-sunrise"), { ok: false, loi: "KHONG_CON_THAY_MAT" });
});

test("chonTuCach: vắng ⇒ tư cách cá nhân nếu có; chỉ có tư cách tổ chức mà vắng ⇒ phải chọn; gửi đúng ⇒ tư cách đó; ngoài danh sách ⇒ không còn thay mặt; sai kiểu ⇒ không hợp lệ", () => {
  assert.deepEqual(chonTuCach([CA_NHAN, SUNRISE], undefined), { ok: true, chon: CA_NHAN });
  assert.deepEqual(chonTuCach([CA_NHAN], null), { ok: true, chon: CA_NHAN });
  assert.deepEqual(chonTuCach([SUNRISE], undefined), { ok: false, loi: "CAN_CHON" });
  assert.deepEqual(chonTuCach([CA_NHAN, SUNRISE], "pty-sunrise"), { ok: true, chon: SUNRISE });
  assert.deepEqual(chonTuCach([CA_NHAN, SUNRISE], "pty-nam"), { ok: true, chon: CA_NHAN });
  assert.deepEqual(chonTuCach([CA_NHAN], "pty-sunrise"), { ok: false, loi: "KHONG_CON_THAY_MAT" });
  assert.deepEqual(chonTuCach([CA_NHAN], 12), { ok: false, loi: "KHONG_HOP_LE" });
});

test("tuCachCuaDon: CA_NHAN ⇒ CA_NHAN; MANAGER, MEMBER ⇒ TO_CHUC; NULL (đơn văn phòng, đơn trước B1) hay giá trị lạ ⇒ null", () => {
  assert.equal(tuCachCuaDon("CA_NHAN"), "CA_NHAN");
  assert.equal(tuCachCuaDon("MANAGER"), "TO_CHUC");
  assert.equal(tuCachCuaDon("MEMBER"), "TO_CHUC");
  assert.equal(tuCachCuaDon(null), null);
  assert.equal(tuCachCuaDon("XYZ"), null);
});
