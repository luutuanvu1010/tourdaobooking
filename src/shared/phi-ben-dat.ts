/**
 * Phí đưa đón do bên đặt trả Công ty (ADR-0251 Q1, accepted 2026-12-09) — luật THUẦN, một nơi cho máy chủ và giao diện.
 * Dấu `orders.transfer_fee_on_booker`: 0 = luật cũ (phí trong tổng của khách); 1 = luật mới (bên đặt lúc xác nhận là đối tác được hưởng — phí không nằm trong tổng, tạm tính,
 * phải thu của khách; bên đặt nợ Công ty khoản phí trên sổ); NULL = đơn chưa từng xác nhận (nháp): theo luật mới ⟺ bên đặt HIỆN là đối tác được hưởng (Q1.3; phán quyết B4-R1).
 * `benDatLaDoiTac` = cờ «bên đặt là đối tác trả phí» do máy chủ tính bằng MỘT vị từ SQL (`VE_BEN_DAT_HUONG`, orders/chang-hanh-khach-repo.ts — ADR-0251 sửa đổi 9/12:
 * đối tác được hưởng của ADR-0250 Đ4 mang ít nhất một vai được hưởng khác «Khách lẻ») — cùng vế với câu xác nhận.
 */
export interface DauPhiBenDat { dau: 0 | 1 | null; benDatLaDoiTac: boolean }

/** Luật mới (phí do bên đặt trả Công ty, ngoài tổng của khách)? */
export const phiThuocBenDat = (i: DauPhiBenDat): boolean => i.dau === 1 || (i.dau === null && i.benDatLaDoiTac);

/** Phần phí nằm TRONG phải thu của khách: đối số thứ ba của `effectiveMoney`. Số đo Trả sau KHÔNG dùng hàm này (luôn cộng đủ phí — Q1.6). */
export const phiTrongPhaiThu = (i: DauPhiBenDat, phi: number): number => (phiThuocBenDat(i) ? 0 : phi);

/** Như `phiTrongPhaiThu` khi đã có cờ của DTO (`OrderDto.phiBenDatTra`) — cùng luật, đầu vào đã tính. */
export const phiTrongPhaiThuTheoCo = (phiBenDatTra: boolean, phi: number): number => (phiBenDatTra ? 0 : phi);

/** Dữ kiện của một dòng `orders`: dấu đã lưu + cờ bên đặt hiện được hưởng, cờ chỉ có nghĩa với NHÁP (đơn đã rời nháp mà dấu trống — chỉ có ở dữ liệu thử chèn thẳng — theo luật cũ). */
export const dauCuaDon = (r: { status: string; dau: unknown; benDatHuong: boolean }): DauPhiBenDat => ({ dau: docDau(r.dau), benDatLaDoiTac: r.status === "draft" && r.benDatHuong });

/** Giá trị câu xác nhận ghi vào dấu (Q1.1): 1 ⟺ bên đặt lúc xác nhận là đối tác được hưởng. */
export const dauKhiXacNhan = (benDatLaDoiTac: boolean): 0 | 1 => (benDatLaDoiTac ? 1 : 0);

/** Đọc cột dấu từ CSDL (INTEGER | NULL) về kiểu chặt; giá trị lạ coi như luật cũ (0) — CHECK của cột đã chặn ở CSDL. */
export const docDau = (v: unknown): 0 | 1 | null => (v === null || v === undefined ? null : Number(v) === 1 ? 1 : 0);

/**
 * Số bên đặt trả Công ty cho một đơn = tổng giá đại lý + phí đưa đón (ADR-0243 Đ3; ADR-0251 Q1.2) — MỘT công thức cho tính thử trước khi gửi (`TinhThuHoaHongResponse.traCongTy`)
 * và khối đối tác của trang đơn (`PhanPhiThuongMai.traCongTy`); cùng số «Phiếu công nợ với Tour Đảo» (`tong` của `ghepGiaDaiLy`). Không cộng nửa vời: giá đại lý còn thiếu mức
 * (null) hoặc phí chưa tính được (null) ⇒ null.
 */
export const soTraCongTy = (giaDaiLy: number | null, phi: number | null): number | null => (giaDaiLy === null || phi === null ? null : giaDaiLy + phi);
