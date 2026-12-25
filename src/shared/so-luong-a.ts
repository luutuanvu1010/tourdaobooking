/**
 * Đơn theo luật sổ nào (ADR-0283 Đ1, chủ duyệt 25/12/2026) — luật THUẦN, một nơi cho máy chủ và giao diện; mọi nơi khác hỏi ở đây, không tự so cột dấu (bài quét ở so-luong-a.test.ts).
 * Luật mới: sổ của Công ty chỉ ghi đối tác nợ Tour Đảo bao nhiêu, đã trả bao nhiêu; tiền khách trả đối tác không vào sổ (ADR-0283), hai số của khách nằm trên đơn (ADR-0284).
 * Dấu `orders.agent_ledger_basis` do câu xác nhận ghi MỘT lần: 1 = luật mới; 0 hoặc trống = luật cũ. Nháp chưa có dấu: luật mới ⟺ bên đặt là «đối tác trả phí» (vị từ `VE_BEN_DAT_HUONG`,
 * cùng vị từ với dấu phí đưa đón) VÀ có mốc bắt đầu VÀ hôm nay (giờ Việt Nam) từ mốc trở đi. Chưa đặt mốc, hoặc mốc đã dừng ⇒ không nháp nào theo luật mới.
 */
/** Câu từ chối khi ghi tiền khách trả phía đối tác vào sổ ở đơn theo luật sổ mới (chữ chủ chốt — ADR-0284 Đ11). */
export const CAU_TU_CHOI_TIEN_KHACH_PHIA_DOI_TAC = "Đơn này không ghi tiền khách trả cho đối tác vào sổ. Hãy sửa số trên đơn.";
export interface DuKienXacNhan { benDatTraPhi: boolean; /** Ngày bắt đầu đang áp (YYYY-MM-DD, giờ Việt Nam); null = chưa đặt hoặc đã dừng. */ moc: string | null; /** Hôm nay, giờ Việt Nam. */ homNay: string }

/** Dấu câu xác nhận sẽ ghi — cùng luật với vế SQL của `ORDER_CONFIRM` (orders/chang-hanh-khach-repo.ts). */
export const dauSoLucXacNhan = (i: DuKienXacNhan): 0 | 1 => (i.benDatTraPhi && i.moc !== null && i.homNay >= i.moc ? 1 : 0);

/** Đơn theo luật sổ mới? Đơn đã rời nháp chỉ đọc dấu; nháp chỉ đọc bên đặt hiện tại và mốc. */
export const theoLuatSoMoi = (i: DuKienXacNhan & { status: string; dau: unknown }): boolean => (i.status === "draft" ? dauSoLucXacNhan(i) === 1 : i.dau === 1);

/** Cờ của đơn ĐỌC RA khi chưa biết mốc: đơn đã rời nháp trả lời được ngay theo dấu; nháp = null («chưa xét mốc») cho tới khi `tinhNhapTheoMoc` chạy — không trả `false` giả. */
export const coSoTuDau = (status: string, dau: unknown): boolean | null =>
  status === "draft" ? null : theoLuatSoMoi({ status, dau, benDatTraPhi: false, moc: null, homNay: "" });

/** Điền cờ cho NHÁP theo mốc (`phiBenDatTra` của nháp chính là «bên đặt hiện là đối tác trả phí»); đơn đã rời nháp giữ nguyên. */
export const tinhNhapTheoMoc = <T extends { status: string; phiBenDatTra: boolean; soLuongA: boolean | null }>(o: T, moc: string | null, homNay: string): T =>
  o.status === "draft" ? { ...o, soLuongA: theoLuatSoMoi({ status: o.status, dau: null, benDatTraPhi: o.phiBenDatTra, moc, homNay }) } : o;

/** Đặt lại ngày bắt đầu lúc cách ghi sổ mới ĐANG áp dụng mà ngày mới còn ở phía trước: từ giờ tới ngày đó đơn xác nhận quay về luật cũ (mốc đang áp là dòng đặt sau cùng) — hộp hỏi lại phải nói ra. */
export const datMocXaHon = (i: { dangAp: string | null; moi: string; homNay: string }): boolean => i.dangAp !== null && i.dangAp <= i.homNay && i.moi > i.homNay;
