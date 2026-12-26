// GỐC LẮP RÁP của «Xoá hẳn» đơn (ADR-0288 Đ3): ghép phần của từng module thành MỘT danh sách câu cho lô của orders, và gỡ tệp ảnh sau lô. orders không import module nào ở đây.
// Thứ tự module có nghĩa: van-chuyen trước (điều kiện của nó đọc chặng của đơn), sổ tiền và phân công trước khi orders xoá dịch vụ mà chúng trỏ tới bằng khoá ngoại.
import { goTepXoaHanAnhBanGiao, xoaHanAnhBanGiao } from "./modules/anh-ban-giao";
import { verifyPinThrottled } from "./modules/auth";
import { donDaCoDongTien, donDinhTien, goTepXoaHanBienLai, tomTatTienXoaHan, xoaHanSoTien } from "./modules/billing";
import { xoaHanPhanCong } from "./modules/dispatch";
import { xoaHanPhieuHoTro } from "./modules/feedback";
import { xoaHanVanChuyen } from "./modules/van-chuyen";
import { xoaHanVe } from "./modules/ve-dien-tu";
import { error } from "./shared/http";
import type { XoaHanCtx } from "./shared/router";
import { CAU_XOA_HAN } from "./shared/xoa-han";
import type { PhanXoaHan } from "./shared/xoa-han-sql";

const PHAN: readonly PhanXoaHan[] = [xoaHanVanChuyen, xoaHanVe, xoaHanAnhBanGiao, xoaHanPhieuHoTro, xoaHanSoTien, xoaHanPhanCong];

/** Gỡ tệp còn ở hàng chờ của hai kho. Không ném: tệp gỡ hỏng ở lại hàng chờ, lần xoá hẳn sau hoặc việc định giờ `don-tep-xoa-han` chạy lại. */
export async function donTepXoaHan(env: Env): Promise<void> {
  await goTepXoaHanBienLai(env);
  await goTepXoaHanAnhBanGiao(env);
}

export const lapRapXoaHan = (env: Env, request: Request, soDienThoai: string): XoaHanCtx => ({
  tomTatTien: async (id) => ({ ...(await tomTatTienXoaHan(env.DB, id)), coDongTien: await donDaCoDongTien(env.DB, id) }),
  donDinhTien: (id) => donDinhTien(env.DB, id),
  dem: (id) => Promise.all(PHAN.map((p) => p.dem(env.DB, id))),
  gac: (id, soDong) => PHAN.map((p, i) => p.gac(env.DB, id, soDong[i]!)),
  xoa: (v) => PHAN.flatMap((p) => p.xoa(env.DB, v)),
  // Xác nhận lại danh tính ngay trước mỗi lần chạy (Hiến pháp N5 điều kiện (1)); cùng bộ chống dò với đăng nhập.
  kiemPin: async (pin) => {
    const kq = await verifyPinThrottled(request, env, soDienThoai, pin);
    return kq.ok ? null : kq.response.status === 401 ? error(401, "invalid_pin", CAU_XOA_HAN.pin_sai) : kq.response;
  },
  donTep: () => donTepXoaHan(env),
});
