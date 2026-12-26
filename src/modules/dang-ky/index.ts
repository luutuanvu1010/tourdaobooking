// Module dang-ky — phiếu đăng ký đối tác tự đăng ký (ADR-0206 Đ2; đợt 1 Task 1). Chủ duy nhất của bảng dk_*. Chưa có route (routes: []): route, lệnh gửi, xác minh, duyệt thêm ở các Task sau.
// Phụ thuộc (khai ở ALLOWED_EDGES): parties (hồ sơ, tệp), staff (tài khoản), auth (Turnstile, bộ đếm chống dò), audit (nhật ký lệnh của người trong công ty và tác nhân). Câu của pricing do gốc lắp ráp ghép vào lô duyệt, không có cạnh.
import { suaThay } from "./sua-thay-route.ts";
import { cauTuChoiXoa, quyenXoaPhieuDangKy } from "../../shared/quyen-xoa.ts";
import { CHI_TOAN_QUYEN } from "../../shared/thung-rac-ho-so.ts";
import { error } from "../../shared/http.ts";
import { dsThungRacPhieu, khoiPhucPhieu, xoaPhieu } from "./thung-rac-route.ts";
import { can, tacNhan } from "../../shared/permissions";
import { route, type AppModule } from "../../shared/router";
import { chinhSachHienHanh } from "./repository";
import { guiPhieu, luuNhapPhieu, rutPhieu, thoatPhienDangKy, xemPhieuCuaToi } from "./phieu-route";
import { taiTepPhieu } from "./tep-route";
import { CAM_CHINH_SACH, doiChinhSach, xemChinhSach } from "./chinh-sach-route";
import { luuNoiDung } from "./noi-dung-route";
import { datPinKichHoat } from "./kich-hoat-route";
import { donPhieuDangKy } from "./don-phieu";
import { cauHinhDangKy, xacNhanMa, xinMa } from "./xin-ma-route";
import { CAM_DUYET, duyetPhieu, guiLaiLoiMoi, traVeXacMinh, tuChoiDuyet, xemDeDuyet } from "./duyet-route";
import { guiLaiThu } from "./thu-bao";
import { CAM, ketLuanMuc, moTep, tuChoiPhieu, xacMinhDat, xemHangCho, xemPhieu, xemSo, yeuCauBoSung } from "./xac-minh-route";
import { CAM_HAU_KIEM_CUA_TOI, docPhieuHauKiem, hauKiemBoSung, hauKiemDat, hauKiemNgung, xemHauKiemCuaToi } from "./hau-kiem-route";

export { cauLyDoChoNguoiDangKy } from "../../shared/dang-ky-hien-thi";
export { chuaKichHoat, hauKiemDaKetLuan, lyDoCuaPhieu, taiKhoanChuaKichHoat, taiKhoanCuaPhieuDaXoa } from "./repository";
// ADR-0238 Phần 2 (Task 2): phiếu chưa kết thúc trỏ hồ sơ chặn Xoá hồ sơ / tài khoản + câu gác cùng định nghĩa — CHỈ gốc lắp ráp gọi.
export { cauGacPhieuDangKyCuaTap, demPhieuDangKyCuaTap } from "./repository";
// ADR-0238 Phần 3 (Task 3): phần của dang-ky trong điều kiện chặn Xoá VAI TRÒ (phiếu đang chờ văn phòng, mã còn trong danh sách mở đăng ký — Trọng tâm 4). CHỈ gốc lắp ráp gọi.
export { cauGacLoaiDoiTacDangKy, demVuongLoaiDoiTacDangKy } from "./repository";
// Câu CHƯA CHẠY của dang-ky cho LÔ DUYỆT (ADR-0207 Đ5; đợt 1 Task 8): gốc lắp ráp ghép với câu của parties, staff (và pricing) — câu 1 chốt, câu 10 phiếu + lịch sử + ẩn danh bản khai.
export { cauAnDanhBanKhai, cauAnDanhBanKhaiToChuc, cauChotDuyet, cauDuyetPhieu, suKienLenhStatement } from "./repository";
export { TRANG_THAI, TRANG_THAI_KET_THUC, chuyenHopLe, daKetThuc, type TrangThai } from "./rules";

export { donPhieuDangKy, type KetQuaDonPhieu } from "./don-phieu";
// Tin «có phiếu đăng ký mới» — CHỈ gốc lắp ráp gọi (hộp thông báo, màn hình khoá).
export { phieuDangKyMoi } from "./tin-phieu-moi";

/** Tác nhân tự động dọn phiếu đăng ký (ADR-0208 Đ8, khuôn ADR-0186 Đ1): chỉ Cron dùng; giữ đúng ô `registration.agent.purge`, không có nút hay route nào cho người. */
const DON_PHIEU_DANG_KY = tacNhan("DON_PHIEU_DANG_KY");
/** Cron ở gốc lắp ráp: một lượt dọn phiếu dưới tác nhân DON_PHIEU_DANG_KY. KHÔNG BAO GIỜ NÉM (lỗi ở đây không kéo theo việc định kỳ khác).
 *  Trả tên lỗi khi hỏng (gốc lắp ráp báo thư lỗi việc định giờ — Đợt 2 sau kiểm toán), `null` khi thành. */
export async function donPhieuDangKyDinhGio(env: Env): Promise<string | null> {
  try {
    await donPhieuDangKy(env, DON_PHIEU_DANG_KY, new Date());
    return null;
  } catch (e) {
    const loi = e instanceof Error ? e.name : "unknown";
    console.error(JSON.stringify({ level: "error", event: "dk_don_phieu_loi", viec: "luot", loi }));
    return loi;
  }
}

/** Chính sách đăng ký hiệu lực tại `at`; null ⇒ coi là đóng đăng ký. */
export const chinhSachDangKy = chinhSachHienHanh;

export const dangKyModule: AppModule = {
  name: "dang-ky",
  routes: [
    // Cấu hình, xin mã, nhập mã (ADR-0206 Đ6; đợt 1 Task 3). Công khai: người đăng ký chưa có tài khoản; chỉ route nhập mã CẤP cookie đăng ký, không route nào ở đây đọc nó.
    route("GET", "/api/dang-ky/cau-hinh", "public", async (ctx) => {
      return cauHinhDangKy(ctx);
    }),
    route("POST", "/api/dang-ky/ma", "public", async (ctx) => {
      return xinMa(ctx);
    }),
    route("POST", "/api/dang-ky/xac-nhan", "public", async (ctx) => {
      return xacNhanMa(ctx);
    }),
    // Phiếu của CHÍNH người đăng ký (ADR-0206 Đ6; đợt 1 Task 4): xem, lưu nháp, gửi, rút. Công khai; cổng là cookie đăng ký kiểm trong thân (phieu-route.ts). Phiếu lấy từ cookie, không từ đường dẫn.
    // Khai các đường chữ (`/phieu/gui`, `/phieu/rut`) TRƯỚC các đường `/phieu/:id…` của người trong công ty.
    route("GET", "/api/dang-ky/phieu", "public", async (ctx) => {
      return xemPhieuCuaToi(ctx);
    }),
    route("PUT", "/api/dang-ky/phieu", "public", async (ctx) => {
      return luuNhapPhieu(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/gui", "public", async (ctx) => {
      return guiPhieu(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/rut", "public", async (ctx) => {
      return rutPhieu(ctx);
    }),
    // «Đăng xuất» của phiên đăng ký (chủ dự án 10/12/2026): chỉ xoá cookie đăng ký của máy này; không đọc, không ghi dữ liệu.
    route("POST", "/api/dang-ky/phien/thoat", "public", async (ctx) => {
      return thoatPhienDangKy(ctx);
    }),
    // KÍCH HOẠT (ADR-0207 Đ7; đợt 1 Task 9): người được duyệt tự đặt PIN. Công khai; cổng là cookie đăng ký + mã email MỚI kiểm trong thân (kich-hoat-route.ts). Không cấp td_session.
    route("POST", "/api/dang-ky/phieu/dat-pin", "public", async (ctx) => {
      return datPinKichHoat(ctx);
    }),
    // Tải một tệp vào ô của phiếu (ADR-0208 Đ2). Công khai: người đăng ký chưa có tài khoản; cổng là cookie đăng ký kiểm trong thân (ADR-0206 Đ7).
    route("POST", "/api/dang-ky/phieu/tep", "public", async (ctx) => {
      return taiTepPhieu(ctx);
    }),
    // Chỗ mở, đóng đăng ký của Toàn quyền (ADR-0206 Đ9; đợt 1 Task 12 vòng sửa 1). Cổng `accounts`; ô `registration.policy.write` (chỉ Toàn quyền). Lệnh đổi chỉ thêm một dòng dk_policy.
    route("GET", "/api/dang-ky/chinh-sach", "accounts", async (ctx) => {
      if (!can(ctx.staff, "registration.policy.write")) return CAM_CHINH_SACH();
      return xemChinhSach(ctx);
    }),
    route("POST", "/api/dang-ky/chinh-sach", "accounts", async (ctx) => {
      if (!can(ctx.staff, "registration.policy.write")) return CAM_CHINH_SACH();
      return doiChinhSach(ctx, (...ma) => ctx.chanGhiCauHinhDaXoa("loai_doi_tac", ...ma)); // ADR-0238 Phần 3 (ruling 1): mã vai trò đã xoá trong danh sách mở ⇒ 410
    }),
    // «Nội dung trang giới thiệu» (ADR-0262): cùng ô `registration.policy.write` (chỉ Toàn quyền); lưu = thêm một dòng dk_intro_content, khoá «có người vừa sửa» riêng. Bản để đọc đi kèm GET …/chinh-sach.
    route("POST", "/api/dang-ky/noi-dung-gioi-thieu", "accounts", async (ctx) => {
      if (!can(ctx.staff, "registration.policy.write")) return CAM_CHINH_SACH();
      return luuNoiDung(ctx);
    }),
    // Hàng chờ (ADR-0219 Đ3): cổng `staff` vì người xác minh (Quản lý bán hàng, cổng office) và người duyệt (Nhân sự, cổng accounts) không chung cổng nào; chặn bằng ô
    // `registration.queue.view` trong thân (Đối tác, Tài xế đối tác = none), lọc theo năng lực ở xemHangCho.
    route("GET", "/api/dang-ky/hang-cho", "staff", async (ctx) => {
      if (!can(ctx.staff, "registration.queue.view")) return CAM();
      return xemHangCho(ctx);
    }),
    // THÙNG RÁC CỦA PHIẾU (ADR-0264 Đ2): cổng `staff` như hàng chờ (người xác minh cổng office, người duyệt cổng accounts); «Quyền xoá» / «khôi phục» hỏi trong thân (thung-rac-route.ts).
    // Đặt TRƯỚC `GET /api/dang-ky/phieu/:id` để đường «thung-rac» không bị `:id` nuốt.
    route("GET", "/api/dang-ky/thung-rac", "staff", async (ctx) => {
      if (!can(ctx.staff, "data.restore") && !can(ctx.staff, "data.purge")) return CHI_TOAN_QUYEN(); // ADR-0291 Đ1: Quản trị xem để «Xoá hẳn»
      return dsThungRacPhieu(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/:id/xoa", "staff", async (ctx) => {
      // ADR-0264 Đ2: «Quyền xoá» + làm được một bước của hàng chờ; rồi «phiếu ở hàng chờ của người gọi» (xoaPhieu).
      if (!can(ctx.staff, "data.trash")) return error(403, "khong_co_quyen_xoa", cauTuChoiXoa("khong_co_quyen_xoa", "phieu_dang_ky"));
      const quyen = quyenXoaPhieuDangKy(ctx.staff);
      if (!quyen.duoc) return error(403, quyen.ma, cauTuChoiXoa(quyen.ma, "phieu_dang_ky"));
      return xoaPhieu(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/:id/khoi-phuc", "staff", async (ctx) => {
      if (!can(ctx.staff, "data.restore")) return CHI_TOAN_QUYEN(); // chỉ Quản trị hệ thống
      return khoiPhucPhieu(ctx);
    }),
    // Bước xác minh (ADR-0207 Đ2, Đ9; ADR-0219 Đ1, Đ2): cổng `office`; mỗi route hỏi `registration.verify` VÀ `party.view` (Quản lý bán hàng, Toàn quyền — Quản trị, Nhân sự không);
    // xem đủ số, mở ảnh thêm `registration.verify.attachment`. Hàm xử lý ở xac-minh-route.ts.
    route("GET", "/api/dang-ky/phieu/:id", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      return xemPhieu(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/:id/ket-luan", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      return ketLuanMuc(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/:id/xem-so", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view") || !can(ctx.staff, "registration.verify.attachment")) return CAM();
      return xemSo(ctx);
    }),
    route("GET", "/api/dang-ky/phieu/:id/tep/:tid", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view") || !can(ctx.staff, "registration.verify.attachment")) return CAM();
      return moTep(ctx);
    }),
    // ADR-0238 Phần 2 (Task 5 Bước 4): «Đạt», «Duyệt», «Gửi lại lời mời» truyền cổng hồ sơ / tài khoản đã xoá vào hàm xử lý — hồ sơ / tài khoản chỉ biết sau khi đọc phiếu (và thân).
    // «Đạt», «Duyệt», «Từ chối» ở hai bước: cổng chạy SAU kiểm trạng thái chờ (phiếu không có ⇒ 404, đã xử lý ⇒ 409 như cũ — trạng thái chờ là cổng xem của màn xác minh / màn duyệt).
    // «Từ chối» ở hai bước (ruling 16) chỉ là LƯỚI: tổ chức của lời mời CHỈ vào cổng khi lời mời đang giữ chỗ cho chính phiếu (loiMoiDangGiuCuaPhieu — vị từ của điều kiện chặn Xoá), phiếu
    // chờ trỏ hồ sơ cũng chặn lệnh Xoá; lời mời đã huỷ của tổ chức đã xoá không chặn gì (vòng sửa 1 sau soát Task 5, I1) — văn phòng luôn đóng được phiếu.
    route("POST", "/api/dang-ky/phieu/:id/dat", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      return xacMinhDat(ctx, (...ids) => ctx.chanGhiHoSoDaXoa(...ids));
    }),
    // ADR-0264 Đ1: người xác minh sửa thay bản khai của phiếu CHỜ XÁC MINH — cùng hai ô của bước xác minh (sửa là thấy giấy tờ; Quản trị, Nhân sự không). Hàm xử lý ở sua-thay-route.ts.
    route("POST", "/api/dang-ky/phieu/:id/sua-thay", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      return suaThay(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/:id/bo-sung", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      return yeuCauBoSung(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/:id/tu-choi", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      return tuChoiPhieu(ctx, (...ids) => ctx.chanGhiHoSoDaXoa(...ids)); // ruling 16: lưới (điều kiện Xoá đã chặn)
    }),
    // Bước DUYỆT MỞ TÀI KHOẢN (ADR-0207 Đ1, Đ4–Đ7, Đ9; ADR-0219 Đ1, Đ2). Cổng `accounts`; mỗi route hỏi `registration.approve` (Quản trị, Nhân sự, Toàn quyền). Người duyệt có thể không xem Danh bạ:
    // màn duyệt riêng (không ảnh, không số giấy tờ, không ngày sinh, không địa chỉ). Lệnh duyệt: một lô do gốc lắp ráp ghép (`ctx.loDuyetDangKy`), câu chốt làm hỏng cả lô.
    route("GET", "/api/dang-ky/phieu/:id/xem-duyet", "accounts", async (ctx) => {
      if (!can(ctx.staff, "registration.approve")) return CAM_DUYET();
      return xemDeDuyet(ctx);
    }),
    route("POST", "/api/dang-ky/phieu/:id/duyet", "accounts", async (ctx) => {
      if (!can(ctx.staff, "registration.approve")) return CAM_DUYET();
      return duyetPhieu(ctx, (...ids) => ctx.chanGhiHoSoDaXoa(...ids), (...ma) => ctx.chanGhiCauHinhDaXoa("loai_doi_tac", ...ma)); // + vai trò đã xoá ⇒ 410 (ADR-0238 Phần 3, ruling 1)
    }),
    route("POST", "/api/dang-ky/phieu/:id/tu-choi-duyet", "accounts", async (ctx) => {
      if (!can(ctx.staff, "registration.approve")) return CAM_DUYET();
      return tuChoiDuyet(ctx, (...ids) => ctx.chanGhiHoSoDaXoa(...ids)); // ruling 16: lưới (điều kiện Xoá đã chặn)
    }),
    route("POST", "/api/dang-ky/phieu/:id/gui-lai-loi-moi", "accounts", async (ctx) => {
      if (!can(ctx.staff, "registration.approve")) return CAM_DUYET();
      return guiLaiLoiMoi(ctx, (staffId) => ctx.chanGhiTaiKhoanDaXoa(staffId));
    }),
    // «Trả về xác minh» (ADR-0207 Đ5; rà soát cuối I-3): cùng ô registration.approve với bước duyệt.
    route("POST", "/api/dang-ky/phieu/:id/tra-ve-xac-minh", "accounts", async (ctx) => {
      if (!can(ctx.staff, "registration.approve")) return CAM_DUYET();
      return traVeXacMinh(ctx);
    }),
    // HẬU KIỂM tài khoản do máy mở (ADR-0257 Đ4.2): cổng `office`; mỗi route hỏi `registration.verify` VÀ `party.view` (Quản lý bán hàng, Toàn quyền — ADR-0219). `:id` = mã phiếu đã sinh tài
    // khoản. Đọc phiếu (404 / 409 ngoài phạm vi hậu kiểm) TRƯỚC cổng hồ sơ / tài khoản đã xoá (410) — trigger xoa_hs_pty_post_review_mark, xoa_tk_sua là lưới. Hàm xử lý ở hau-kiem-route.ts.
    route("POST", "/api/dang-ky/hau-kiem/:id/dat", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      const p = await docPhieuHauKiem(ctx.env.DB, ctx.params);
      if (p instanceof Response) return p;
      const xoa = (await ctx.chanGhiHoSoDaXoa(p.party_id)) ?? (await ctx.chanGhiTaiKhoanDaXoa(p.staff_id!));
      if (xoa) return xoa;
      return hauKiemDat(ctx, p);
    }),
    route("POST", "/api/dang-ky/hau-kiem/:id/bo-sung", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      const p = await docPhieuHauKiem(ctx.env.DB, ctx.params);
      if (p instanceof Response) return p;
      const xoa = (await ctx.chanGhiHoSoDaXoa(p.party_id)) ?? (await ctx.chanGhiTaiKhoanDaXoa(p.staff_id!));
      if (xoa) return xoa;
      return hauKiemBoSung(ctx, p);
    }),
    route("POST", "/api/dang-ky/hau-kiem/:id/ngung", "office", async (ctx) => {
      if (!can(ctx.staff, "registration.verify") || !can(ctx.staff, "party.view")) return CAM();
      const p = await docPhieuHauKiem(ctx.env.DB, ctx.params);
      if (p instanceof Response) return p;
      const xoa = (await ctx.chanGhiHoSoDaXoa(p.party_id)) ?? (await ctx.chanGhiTaiKhoanDaXoa(p.staff_id!));
      if (xoa) return xoa;
      return hauKiemNgung(ctx, p);
    }),
    // Thẻ «Cần bổ sung» trên trang chủ của CHÍNH đối tác (ADR-0257 Đ4.2): cổng `staff`, CÙNG ô với «Hồ sơ của tôi» mà thẻ trỏ tới (`party.self.view`, phạm vi chính mình) — chỉ đọc kết luận
    // hậu kiểm về tài khoản của người gọi (mã lý do đổi sang câu cho người đăng ký).
    route("GET", "/api/dang-ky/hau-kiem/cua-toi", "staff", async (ctx) => {
      if (!can(ctx.staff, "party.self.view", { ownerId: ctx.staff.id })) return CAM_HAU_KIEM_CUA_TOI();
      return xemHauKiemCuaToi(ctx);
    }),
    // Gửi lại thư báo chưa gửi được (ADR-0206 Đ13; rà soát cuối I-1). Cổng `staff` (như hàng chờ, ADR-0219 Đ3) + ô `registration.queue.view`; ô theo BƯỚC đã sinh thư kiểm trong thân (thu-bao.ts): xác minh ⇒ registration.verify + party.view,
    // từ chối ở bước duyệt ⇒ registration.approve.
    route("POST", "/api/dang-ky/phieu/:id/gui-lai-thu", "staff", async (ctx) => {
      if (!can(ctx.staff, "registration.queue.view")) return CAM();
      return guiLaiThu(ctx);
    }),
  ],
};
// ADR-0291: phần của dang-ky trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiDangKy } from "./xoa-han-loai-repo";
