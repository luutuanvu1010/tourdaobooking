// Module receipt — BIÊN NHẬN / ảnh xác nhận gửi khách (ADR-0024 đ1, ADR-0026 đ11; kế hoạch sổ tiền lượt 1 Task 8). Hạng KHONG_BANG: không bảng, không câu
// SQL — chỉ chuyển tay cầm `env.DB` cho HÀM CÔNG BỐ của module mình phụ thuộc (orders: chi tiết đơn; billing: đã trả / còn lại; company: hồ sơ công ty chủ)
// rồi dựng `ReceiptDto` theo danh sách trắng (`rules.ts`); sổ đại lý đợt 2: chia phần theo người bán (bản chụp của orders). Chiều phụ thuộc: receipt → orders, billing, parties, company.
import type { CanThuNhieuDonResponse, PhieuCongNoResponse, QrKhongCoResponse, QrThanhToanResponse, ReceiptResponse, TienKhachResponse } from "../../shared/contracts";
import { chiThaySoCanThu } from "../../shared/can-thu-khach";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA } from "../../shared/thung-rac";
import { can, holdsPartner, seesOnlyAssignedOrders } from "../../shared/permissions";
import { laBenDatCuaDon } from "../../shared/ben-dat-cua-toi";
import { CAU_PHIEU_CHUA_XAC_NHAN, coPhieuNopTien, laTaiKhoanDoiTac, lamThayBenDat, xemDuocPhieuCongNo } from "../../shared/cong-no-dai-ly";
import { route, type AppModule } from "../../shared/router";
import { donDaGuiLen, ketQuaXemDon } from "../../shared/xem-don-nhap";
import { congTyNhanTienKhach, doiTacTuGhiDuoc, khoanNopDto, soNopCuaDon, soTienBienNhan, soTienChoQr, tienKhachTraNhieuDon } from "../billing";
import { congTyChoBienNhan } from "../company";
import { docHienODatCoc, donChoBienNhan, donThanhVienCungToChuc, donDaXoaHan, donTrongThungRac, haiSoKhachNhieuDon, hienRiengPhiDonBienNhan, locDonConSong, nguoiLapDoiTacThuan, phanThuongMaiCuaDon, xemPhieuToChuc } from "../orders";
import { taiKhoanNhanTienHienHanh } from "../parties";
import { dungBienNhan, dungPhieuCongNo, dungQrThanhToan, kiemSoTienQr } from "./rules";
import { tienKhachCuaDon, tienKhachNhieuDon } from "./tien-khach";

const NOT_FOUND = () => error(404, "not_found", "Không tìm thấy đơn.");
const FORBIDDEN_VIEW = () => error(403, "forbidden", "Tài khoản này không được xem thông tin này.");
/**
 * ADR-0238 Đ1 (Task 5): biên nhận, QR, phiếu công nợ đại lý của đơn đã xoá ⇒ 410 «Dữ liệu này đã bị xoá», không nội dung (không tên khách). Gọi ở nhánh TRẢ 200, sau mọi cổng có
 * thể trả mã khác (xem, tiền, trạng thái, thiếu tài khoản nhận tiền): ghế không mở được đơn khi còn sống giữ đúng mã cũ, không dò được đơn nào đã xoá. Toàn quyền (ô `data.restore`)
 * mở thẳng được như chi tiết đơn.
 */
async function chanDonDaXoa(db: D1Database, staff: Parameters<typeof can>[0], orderId: string): Promise<Response | null> {
  return (!can(staff, "data.restore") && (await donTrongThungRac(db, orderId))) || (await donDaXoaHan(db, orderId)) ? error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA) : null;
}

/** CHỈ gốc lắp ráp gọi (tiêm vào `ctx.soCanThuKhach` cho màn quét vé). */
export { soCanThuKhach } from "./tien-khach";
export const receiptModule: AppModule = {
  name: "receipt",
  routes: [
    // Biên nhận của MỘT đơn: khuôn quyền = chi tiết đơn (ADR-0019 đ2) — `order.view` phạm vi đơn (chỉ-FIELD không phụ trách → 404), rồi `money.view` +
    // `contact.view` (biên nhận có tiền và tên/SĐT khách). Người phụ trách KHÔNG nằm ở đây (receipt không phụ thuộc dispatch): trình duyệt tự lấy như trước.
    route("GET", "/api/orders/:id/receipt", "orders", async ({ mocSoLuongA, env, params, staff, isAssigned, laQuanLyCuaBen, tuCachCuaToi }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [order, assigned] = await Promise.all([donChoBienNhan(env.DB, id, mocSoLuongA), isAssigned(id)]);
      if (!order) return NOT_FOUND();
      // ADR-0213 Đ5 (Task 12): người quản lý có hiệu lực của bên đặt — đơn đã gửi lên (biên nhận, QR, phiếu chỉ có ý nghĩa với đơn đã xác nhận; nháp đang chờ không mở ở đây).
      const quanLyBenDat = order.staffId !== staff.id && donDaGuiLen({ status: order.status, coYeuCauMo: false }) && (await laQuanLyCuaBen(order.bookerPartyId));
      const scopeXem = { ownerId: order.staffId, assigned, quanLyBenDat, laBenDat: laBenDatCuaDon(staff, order) }; // ADR-0271 Đ1
      // ADR-0135 Đ1: đơn nháp của người khác → 404 (luật thuần dùng chung); đơn đã xác nhận / huỷ giữ luật cũ.
      const xem = ketQuaXemDon({ coQuyenXem: can(staff, "order.view", scopeXem), status: order.status, laNguoiLap: order.staffId === staff.id, dangCho: false, xetDuyetDuoc: false, chiXemDonDuocGiao: seesOnlyAssignedOrders(staff) });
      if (xem !== "ok") return xem === "404" || (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? NOT_FOUND() : FORBIDDEN_VIEW(); // Q3 (chủ 17/11): thành viên cùng tổ chức ⇒ 404
      if (!can(staff, "money.view", scopeXem) || !can(staff, "contact.view", scopeXem)) return FORBIDDEN_VIEW();
      if (chiThaySoCanThu(order, seesOnlyAssignedOrders(staff))) return FORBIDDEN_VIEW(); // ADR-0295 C2: biên nhận in giá bán ⇒ hướng dẫn viên không nhận ở đơn theo luật sổ mới (người lập đơn, văn phòng gửi)
      // Sổ đại lý đợt 2 Task 8 (ADR-0078 điều 10): người bán từng dịch vụ (bản chụp) để chia phần — hàm công bố của orders KHÔNG tự kiểm quyền nên chỉ gọi ở đây,
      // SAU `can(` (src/orders-cong-bo.test.ts). `dungBienNhan` chỉ đọc người bán + tên người bán; mức, a%, người hưởng không bao giờ ra biên nhận.
      const [company, tien, phan, laDoiTacThuan, hienRiengPhi] = await Promise.all([congTyChoBienNhan(env.DB), soTienBienNhan(env.DB, id), phanThuongMaiCuaDon(env.DB, id), nguoiLapDoiTacThuan(env.DB, order.staffId), hienRiengPhiDonBienNhan(env.DB, new Date().toISOString())]);
      if (!company) return error(404, "not_found", "Chưa có thông tin công ty.");
      // ADR-0089 NT-5: thiếu số tiền thì báo, KHÔNG đoán "còn lại = tổng đơn" (đơn huỷ từng bị ghi "còn nợ" vì dự phòng này).
      if (!tien) return error(503, "money_unavailable", "Chưa đọc được số tiền của đơn — tải lại rồi thử lại.");
      // ADR-0284 Đ5: đơn (và nháp) theo luật sổ mới — đọc thêm số khách đã trả phía Tour Đảo để ghép «Đối tác đã thu» (tên cũ «Đã trả cho nơi bán»), số cần thu. Đơn luật cũ: không đọc thêm gì, giấy như trước.
      const luatMoi = order.soLuongA === true ? ((await tienKhachTraNhieuDon(env.DB, [id])).get(id) ?? null) : null;
      if (order.soLuongA === true && !luatMoi) return error(503, "money_unavailable", "Chưa đọc được số tiền của đơn — tải lại rồi thử lại.");
      const ban = phan ? { chup: phan.chup, ten: phan.ten, congTyChuId: phan.congTyChuId } : null;
      // ADR-0238 Đ1 (Task 5): đơn đã xoá ⇒ 410 ngay trước khi dựng biên nhận (đường dẫn biên nhận đã gửi khách chết tới khi khôi phục — ADR-0165 «Hệ quả»).
      return (await chanDonDaXoa(env.DB, staff, id)) ?? json({ receipt: dungBienNhan(order, company, tien, ban, laDoiTacThuan, hienRiengPhi, luatMoi) } satisfies ReceiptResponse);
    }),

    // ADR-0284 Đ6, Đ7 (lát L4a): số của KHÁCH ở trang đơn theo luật sổ mới. Cùng khuôn quyền với biên nhận (`order.view` rồi `money.view`). Người chỉ xem đơn được giao (hướng dẫn viên) chỉ nhận số
    // cần thu, không nhận số nhờ thu hộ thô hay tổng tiền. Đơn luật cũ, nháp ⇒ null: trang dùng các dòng như trước. Không ghi gì.
    route("GET", "/api/orders/:id/tien-khach", "orders", async ({ env, params, staff, isAssigned, laQuanLyCuaBen, tuCachCuaToi }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [order, assigned] = await Promise.all([donChoBienNhan(env.DB, id), isAssigned(id)]);
      if (!order) return NOT_FOUND();
      const quanLyBenDat = order.staffId !== staff.id && donDaGuiLen({ status: order.status, coYeuCauMo: false }) && (await laQuanLyCuaBen(order.bookerPartyId));
      const scopeXem = { ownerId: order.staffId, assigned, quanLyBenDat, laBenDat: laBenDatCuaDon(staff, order) }; // ADR-0271 Đ1
      const chiXemDonDuocGiao = seesOnlyAssignedOrders(staff);
      const xem = ketQuaXemDon({ coQuyenXem: can(staff, "order.view", scopeXem), status: order.status, laNguoiLap: order.staffId === staff.id, dangCho: false, xetDuyetDuoc: false, chiXemDonDuocGiao });
      if (xem !== "ok") return xem === "404" || (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? NOT_FOUND() : FORBIDDEN_VIEW();
      if (!can(staff, "money.view", scopeXem)) return FORBIDDEN_VIEW();
      const tk = await tienKhachCuaDon(env.DB, id);
      const xoa = await chanDonDaXoa(env.DB, staff, id);
      if (xoa) return xoa;
      if (!tk.laLuatMoi) return json({ tienKhach: null } satisfies TienKhachResponse);
      const so = tk.so;
      if (!so) return error(503, "money_unavailable", "Chưa đọc được số tiền của đơn — tải lại rồi thử lại.");
      const sua = !so.daHuy && !so.daXong && can(staff, "order.modify", { ownerId: order.staffId, assigned });
      // ADR-0236 Đ1: công tắc Tắt thì tài khoản Đối tác không có ô này, trừ khi đơn đang ghi số lớn hơn 0: hạ thì luôn được (ADR-0284 Đ4 mục 5), khớp lệnh sửa của máy chủ.
      const suaK = sua && (so.k > 0 || !holdsPartner(staff) || (await docHienODatCoc(env.DB, new Date().toISOString())));
      return json({
        tienKhach: {
          canThu: so.canThu,
          nhomKhach: chiXemDonDuocGiao ? null : {
            tongCong: so.phaiThu, khachDaTraDoiTac: so.k, khachDaTraTourDao: so.t, choKeToan: so.tCho, coQuay: so.coQuay, conPhaiTra: so.conPhaiTra, nhoThuHo: so.x, vuot: so.vuot, hoanDu: so.hoanDu, daHuy: so.daHuy,
            suaDuoc: { khachDaTraDoiTac: suaK, nhoThuHo: sua && !so.daChot && (order.traLucCheckin || so.x > 0) },
          },
        },
      } satisfies TienKhachResponse);
    }),

    // ADR-0284 Đ6 mục 2, ADR-0287 (lát L4a): số cần thu của khách ở NHIỀU đơn, cho «Việc của tôi» — thay số bán lẻ (`banLe`) ở đơn theo luật sổ mới. POST chỉ-đọc, thân = danh sách mã. Mỗi đơn hỏi
    // `order.view` + `money.view` trong phạm vi CỦA ĐƠN ĐÓ; đơn không được xem, đơn luật cũ, nháp, đã huỷ, đã xoá: vắng khoá (không 403 cả lô).
    route("POST", "/api/orders/can-thu", "orders", async ({ env, request, staff, myHandledOrderIds, toChucToiQuanLy }) => {
      if (!can(staff, "money.view", { ownerId: staff.id }) && !can(staff, "money.view", { assigned: true })) return FORBIDDEN_VIEW();
      const body = await readJson(request);
      const raw = body && typeof body === "object" ? (body as Record<string, unknown>).orderIds : undefined;
      if (!Array.isArray(raw) || raw.length > 100 || raw.some((x) => typeof x !== "string" || !UUID_RE.test(x))) return error(400, "invalid_input", "Danh sách đơn không hợp lệ (tối đa 100 mã).");
      const song = await locDonConSong(env.DB, raw as string[]);
      const [don, phuTrach, toChuc] = await Promise.all([haiSoKhachNhieuDon(env.DB, [...song]), myHandledOrderIds().then((x) => new Set(x)), toChucToiQuanLy()]);
      const xemDuoc = new Map([...don].filter(([id, d]) => {
        // Cùng ngữ cảnh với `POST /api/ledger/balances`: người quản lý có hiệu lực của tổ chức đặt đơn (ADR-0213 Đ5), bên đặt là chính người gọi (ADR-0271 Đ1). Đơn ở đây đã rời nháp.
        const quanLyBenDat = d.nguoiLapId !== staff.id && d.benDatId !== null && toChuc.includes(d.benDatId);
        const scope = { ownerId: d.nguoiLapId, assigned: phuTrach.has(id), quanLyBenDat, laBenDat: laBenDatCuaDon(staff, { status: d.daHuy ? "cancelled" : "confirmed", bookerPartyId: d.benDatId }) };
        return !d.daHuy && can(staff, "order.view", scope) && can(staff, "money.view", scope);
      }));
      const canThu: CanThuNhieuDonResponse["canThu"] = {};
      for (const [id, t] of await tienKhachNhieuDon(env.DB, xemDuoc)) if (t.canThu) canThu[id] = { ...t.canThu, daChot: t.daChot, daXong: t.daXong };
      return json({ canThu } satisfies CanThuNhieuDonResponse);
    }),

    // QR thanh toán của MỘT đơn (ADR-0108 đ3; đặc tả QR §7): cổng `orders` (HDV, Đối tác, Thực tập vào được — cổng office sẽ chặn họ). `order.view` TRƯỚC
    // (chỉ-HDV không phụ trách → 404, không dò được đơn có tồn tại), rồi `money.view` phạm vi đơn, rồi mới đọc tiền và tài khoản. Không ghi gì.
    route("GET", "/api/orders/:id/qr-thanh-toan", "orders", async ({ env, url, params, staff, isAssigned, laQuanLyCuaBen, tuCachCuaToi }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [order, assigned] = await Promise.all([donChoBienNhan(env.DB, id), isAssigned(id)]);
      if (!order) return NOT_FOUND();
      // ADR-0213 Đ5 (Task 12): người quản lý có hiệu lực của bên đặt — đơn đã gửi lên (biên nhận, QR, phiếu chỉ có ý nghĩa với đơn đã xác nhận; nháp đang chờ không mở ở đây).
      const quanLyBenDat = order.staffId !== staff.id && donDaGuiLen({ status: order.status, coYeuCauMo: false }) && (await laQuanLyCuaBen(order.bookerPartyId));
      const scopeXem = { ownerId: order.staffId, assigned, quanLyBenDat, laBenDat: laBenDatCuaDon(staff, order) }; // ADR-0271 Đ1
      // ADR-0135 Đ1: đơn nháp của người khác → 404 (luật thuần dùng chung); đơn đã xác nhận / huỷ giữ luật cũ.
      const xem = ketQuaXemDon({ coQuyenXem: can(staff, "order.view", scopeXem), status: order.status, laNguoiLap: order.staffId === staff.id, dangCho: false, xetDuyetDuoc: false, chiXemDonDuocGiao: seesOnlyAssignedOrders(staff) });
      if (xem !== "ok") return xem === "404" || (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? NOT_FOUND() : FORBIDDEN_VIEW(); // Q3 (chủ 17/11): thành viên cùng tổ chức ⇒ 404
      if (!can(staff, "money.view", scopeXem)) return FORBIDDEN_VIEW();
      // ADR-0135 Đ8: QR chỉ cho đơn ĐÃ XÁC NHẬN (mọi đơn); đặt sau kiểm quyền xem để người không xem được vẫn nhận 404/403.
      if (order.status !== "confirmed") return error(409, "qr_requires_confirmed", "Đơn chưa xác nhận, chưa có mã QR thanh toán.");
      // ADR-0238 Đ1 (Task 5): đơn đã xoá ⇒ 410 ở MỌI nhánh trả 200 (kể cả «không có QR»); các mã lỗi giữa chừng (thiếu tài khoản nhận tiền, số tiền lạ…) giữ như cũ.
      const traVe = async (res: Response): Promise<Response> => (await chanDonDaXoa(env.DB, staff, id)) ?? res;
      // ADR-0182 Đ2 mục 3: tài khoản Đối tác (ADR-0196 mục 1) không nhận QR giá bán lẻ — số đó lớn hơn số đại lý thật phải nộp. Đại lý dùng phiếu công nợ (QR giá đại lý). Trước mọi đọc số tiền / tài khoản.
      if (laTaiKhoanDoiTac(staff)) return traVe(json({ coQr: false } satisfies QrKhongCoResponse));
      if (chiThaySoCanThu(order, seesOnlyAssignedOrders(staff))) return traVe(json({ coQr: false } satisfies QrKhongCoResponse)); // ADR-0295 C2: mã theo giá bán
      // ADR-0178 Đ1 mục 2: đơn mang dấu Tắt (khách trả cho đối tác đã lập đơn) ⇒ không có QR vào tài khoản công ty. Trước mọi đọc số tiền / tài khoản.
      if (!(await congTyNhanTienKhach(env.DB, id))) return traVe(json({ coQr: false } satisfies QrKhongCoResponse));
      const tien = await soTienChoQr(env.DB, id);
      if (!tien) return error(503, "money_unavailable", "Chưa đọc được số tiền của đơn — tải lại rồi thử lại.");
      const so = kiemSoTienQr({ daGiao: tien.daGiao, conLai: tien.conLai, soTienRaw: url.searchParams.get("soTien") });
      if (!so.ok) return error(so.status, so.ma, so.cau);
      const tk = await taiKhoanNhanTienHienHanh(env.DB);
      if (!tk) return error(409, "bank_account_missing", "Công ty chưa cài tài khoản nhận tiền — báo người phụ trách hệ thống.");
      const qr = dungQrThanhToan({ maDon: order.orderCode, soTien: so.soTien, conLai: tien.conLai, tk });
      if (!qr.ok) return error(409, "bank_account_invalid", "Tài khoản nhận tiền của công ty chưa đúng dạng — báo người phụ trách hệ thống.");
      return traVe(json({ qr: qr.dto } satisfies QrThanhToanResponse));
    }),

    // Phiếu công nợ với Tour Đảo của MỘT đơn đại lý (ADR-0182 Đ2 mục 2; accepted 12/11). Cổng `orders`; `order.view` TRƯỚC (khuôn route QR — không dò được đơn), rồi ô xem phiếu
    // (`xemDuocPhieuCongNo`: Kế toán, Quản trị, Toàn quyền; đại lý chủ đơn). Chỉ đơn ĐÃ XÁC NHẬN. Mọi số do «Công nợ đại lý» của billing tính; route chỉ đọc MỘT
    // tham số `soTien` cho QR, và chỉ khi người gọi ghi thay được (ADR-0285 Đ2, chủ 25/12/2026: QR khớp số vừa chọn); người khác gửi thì bỏ qua, QR = trần như ADR-0182 Đ2 mục 7. QR có bất kể công tắc ADR-0178 Đ1 (tiền đại lý nộp, không phải tiền khách). Không ghi gì.
    route("GET", "/api/orders/:id/cong-no-dai-ly", "orders", async ({ env, params, url, staff, isAssigned, laQuanLyCuaBen, tuCachCuaToi }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [order, assigned] = await Promise.all([donChoBienNhan(env.DB, id), isAssigned(id)]);
      if (!order) return NOT_FOUND();
      // ADR-0213 Đ5 (Task 12): người quản lý có hiệu lực của bên đặt — đơn đã gửi lên (biên nhận, QR, phiếu chỉ có ý nghĩa với đơn đã xác nhận; nháp đang chờ không mở ở đây).
      const quanLyBenDat = order.staffId !== staff.id && donDaGuiLen({ status: order.status, coYeuCauMo: false }) && (await laQuanLyCuaBen(order.bookerPartyId));
      const scopeXem = { ownerId: order.staffId, assigned, quanLyBenDat, laBenDat: laBenDatCuaDon(staff, order) }; // ADR-0271 Đ1
      const xem = ketQuaXemDon({ coQuyenXem: can(staff, "order.view", scopeXem), status: order.status, laNguoiLap: order.staffId === staff.id, dangCho: false, xetDuyetDuoc: false, chiXemDonDuocGiao: seesOnlyAssignedOrders(staff) });
      if (xem !== "ok") return xem === "404" || (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? NOT_FOUND() : FORBIDDEN_VIEW(); // Q3 (chủ 17/11): thành viên cùng tổ chức ⇒ 404
      // ADR-0213 Đ5 + ADR-0271 Đ2: phiếu của tổ chức mở cho người quản lý có hiệu lực (kể cả đơn chính họ lập thay mặt tổ chức) và thành viên đang gắn, trên đơn chính mình lập.
      const qlPhieu = await xemPhieuToChuc(staff, order, { laQuanLyCuaBen, tuCachCuaToi });
      // ADR-0246 Đ2: ai làm thay bên đặt được ở đơn này (ô `dai-ly.nop.ghi-thay` + `lamThayBenDat`; `assigned` = người phụ trách, không phải Bán hàng phụ trách) thì xem được phiếu
      // và danh sách khoản nộp của đơn. Đơn không có bên đặt ⇒ không làm thay.
      const lamThay = order.bookerPartyId !== null && can(staff, "dai-ly.nop.ghi-thay", { ownerId: order.staffId, assigned })
        && lamThayBenDat({ nguoi: staff, nguoiLapId: order.staffId, duocGiao: assigned, doiTacTuGhi: await doiTacTuGhiDuoc(env.DB, order.staffId, order.bookerPartyId) });
      if (!xemDuocPhieuCongNo(staff, order.bookerPartyId, qlPhieu) && !lamThay) return FORBIDDEN_VIEW();
      if (order.status !== "confirmed") return error(409, "phieu_requires_confirmed", CAU_PHIEU_CHUA_XAC_NHAN);
      const so = await soNopCuaDon(env.DB, { id: order.id, bookerPartyId: order.bookerPartyId, status: order.status });
      if (!so) return error(409, "khong_phai_don_dai_ly", "Đơn này không phải đơn đại lý, không có phiếu công nợ.");
      // ADR-0182 phần B (Đ2 mục 4–11, Đ3): nút «Đã chuyển tiền» chỉ cho đơn CÓ PHIẾU theo người phiên (một vị từ `coPhieuNopTien`) + ô `dai-ly.nop.ghi`, không còn khoản chờ, còn trần;
      // khoản nộp + trạng thái ảnh chỉ cho người giữ ô `dai-ly.nop.xem` (Đối tác: chính phạm vi phiếu).
      const ghiDuoc = coPhieuNopTien({ nguoi: staff, partyId: staff.partyId, bookerPartyId: order.bookerPartyId, laDonDaiLy: true }) && can(staff, "dai-ly.nop.ghi", { ownerId: staff.id })
        && so.nopCho === 0 && so.tran > 0;
      const ghiThay = lamThay && so.nopCho === 0 && so.tran > 0;
      const xemKhoan = (laTaiKhoanDoiTac(staff) ? can(staff, "dai-ly.nop.xem", { ownerId: staff.id, quanLyBenDat }) : can(staff, "dai-ly.nop.xem")) || lamThay;
      const nop = {
        nopCho: so.nopCho, congTyCho: so.phieu.congTyCho, ...(so.phieu.nhanVienCho > 0 ? { nhanVienCho: so.phieu.nhanVienCho } : {}), tran: so.tran, ghiDuoc, ghiThay, khachDaTra: ghiDuoc || ghiThay ? (order.deliveredAt ? 0 : so.khachDaTra) : null, theoCongNo: so.theoCongNo,
        xacNhanDuoc: !laTaiKhoanDoiTac(staff) && can(staff, "dai-ly.nop.xac-nhan"), khoan: xemKhoan ? await khoanNopDto(env.DB, so.khoan, staff.id, !laTaiKhoanDoiTac(staff) && can(staff, "dai-ly.nop.xac-nhan"), so.luatSoMoi ? so.phieu.conLai : null) : [],
      };
      const tk = so.tran > 0 ? await taiKhoanNhanTienHienHanh(env.DB) : null;
      const soQr = ghiThay ? kiemSoTienQr({ daGiao: false, conLai: so.tran, soTienRaw: url.searchParams.get("soTien") }) : null;
      if (soQr && !soQr.ok) return error(soQr.status, soQr.ma, soQr.cau);
      const p = dungPhieuCongNo({ maDon: order.orderCode, phieu: so.phieu, hanTra: so.hanTra, tk, nop, ...(soQr ? { soTienQr: soQr.soTien } : {}) });
      if (!p.ok) return error(409, "bank_account_invalid", "Tài khoản nhận tiền của công ty chưa đúng dạng — báo người phụ trách hệ thống.");
      return (await chanDonDaXoa(env.DB, staff, id)) ?? json({ phieu: p.dto } satisfies PhieuCongNoResponse); // ADR-0238 Đ1: đơn đã xoá ⇒ 410 thay phiếu
    }),
  ],
};
