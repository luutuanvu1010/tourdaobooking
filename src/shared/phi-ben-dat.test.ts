// Luật thuần «phí đưa đón do bên đặt trả Công ty» (ADR-0251 Q1; kế hoạch bản 4 Task 2; phán quyết B4-R1: nháp theo luật mới CHỈ khi bên đặt hiện là đối tác được hưởng).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dauKhiXacNhan, phiThuocBenDat, phiTrongPhaiThu, soTraCongTy } from "./phi-ben-dat.ts";

test("phiThuocBenDat: dấu 0 = luật cũ, dấu 1 = luật mới, bất kể bên đặt hiện giờ", () => {
  assert.equal(phiThuocBenDat({ dau: 0, benDatLaDoiTac: true }), false, "đơn cũ / đơn xác nhận không đối tác: không đổi khi bên đặt đổi vai");
  assert.equal(phiThuocBenDat({ dau: 0, benDatLaDoiTac: false }), false);
  assert.equal(phiThuocBenDat({ dau: 1, benDatLaDoiTac: true }), true);
  assert.equal(phiThuocBenDat({ dau: 1, benDatLaDoiTac: false }), true, "dấu đã chụp thắng vai hiện giờ");
});

test("phiThuocBenDat: nháp (dấu NULL) theo bên đặt HIỆN là đối tác được hưởng (ADR-0251 Q1.3)", () => {
  assert.equal(phiThuocBenDat({ dau: null, benDatLaDoiTac: true }), true);
  assert.equal(phiThuocBenDat({ dau: null, benDatLaDoiTac: false }), false, "nháp không có đối tác: tổng gồm phí như hôm nay");
});

test("phiTrongPhaiThu: phần phí nằm trong phải thu của khách (đối số thứ ba của effectiveMoney)", () => {
  assert.equal(phiTrongPhaiThu({ dau: 0, benDatLaDoiTac: true }, 50_000), 50_000);
  assert.equal(phiTrongPhaiThu({ dau: 1, benDatLaDoiTac: false }, 50_000), 0);
  assert.equal(phiTrongPhaiThu({ dau: null, benDatLaDoiTac: true }, 50_000), 0);
  assert.equal(phiTrongPhaiThu({ dau: null, benDatLaDoiTac: false }, 50_000), 50_000);
  assert.equal(phiTrongPhaiThu({ dau: 1, benDatLaDoiTac: true }, 0), 0);
});

test("dauKhiXacNhan: câu xác nhận ghi 1 ⟺ bên đặt lúc xác nhận là đối tác được hưởng (Q1.1)", () => {
  assert.equal(dauKhiXacNhan(true), 1);
  assert.equal(dauKhiXacNhan(false), 0);
});

test("soTraCongTy: tổng giá đại lý + phí; một trong hai chưa biết (null) ⇒ null; phí 0 là số thật", () => {
  assert.equal(soTraCongTy(900_000, 50_000), 950_000);
  assert.equal(soTraCongTy(1_000_000, 0), 1_000_000);
  assert.equal(soTraCongTy(null, 50_000), null);
  assert.equal(soTraCongTy(900_000, null), null);
});
