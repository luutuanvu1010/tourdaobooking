# Kế hoạch thi công bản 2: văn phòng làm thay đối tác chưa có tài khoản (lát E)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát E ở mục 12 và mục 7, 8, 10 của bản thiết kế, rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-07-mot-loai-khach-danh-sach-viec.md`. **Làm sau khi bản 1 đã vào bản chính.**

**Mục tiêu:** với đơn đối tác mà không tài khoản Đối tác nào tự ghi khoản nộp được (bên đặt cá nhân chưa có tài khoản đang hoạt động, và mọi bên đặt là tổ chức), nhân viên Bán hàng lập đơn hoặc được giao đơn, cùng Kế toán, xem được «Phiếu công nợ với Tour Đảo» và ghi thay «đối tác đã chuyển tiền»; một Kế toán khác người ghi xác nhận một lần cho cả lời khai «Khách đã trả đối tác» lẫn khoản nộp.

**Kiến trúc:** không đường tiền mới. Ghi thay đi đúng lô của khoản nộp sẵn có (`ghiKhoanNop`), chỉ khác người nộp là bên đặt của đơn chứ không phải hồ sơ của người bấm. Khoản «Khách đã trả đối tác» do nhân viên không phải Kế toán khai là lời khai ADR-0132 (dấu `DECLARED`, chưa có dòng giữ hộ); lô xác nhận của Kế toán ghép các câu của «Bên kia đã nhận» vào TRƯỚC câu quyết toán. Ai làm thay được nằm ở một ô quyền mới và một hàm thuần dùng chung cho máy chủ và giao diện.

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md`, lát E. Kiểm kê mã ngày 7/12/2026 ở lần lưu `2a6a029c5`; bản 1 hay bản chính đổi tệp nào dưới đây thì kiểm kê lại đúng chỗ bị đổi trước Task 1.

**Xây trên lỗ đang hở: HC-5.19** (có một migration). Cần câu cho phép của chủ ở lượt duyệt ADR, ghi khoá `xay_tren_cho_phep_adr_<số>` vào `docs/quyen-hoan.json`. **Kernel 18:** dòng 4 (Quyền), 13 (Sổ: không thêm loại dòng, chỉ thêm một lô ghép).

**Đối chiếu:** Oracle 2 và 4 (lệnh có dấu vết; người khai và người duyệt là hai người; quyền theo ai × thao tác × phạm vi đơn), Oracle 3 và MWG T3 (người nộp phải là bên đặt được chặn ngay ở cơ sở dữ liệu). Chọn: dùng lại sổ và bảng khoản nộp đang có, thêm đúng một ô quyền và một trigger.

## Ràng buộc riêng của bản 2

- **Không nới `coPhieuNopTien`:** cổng mở vé (`moVeTheoGiaDaiLy`, `src/modules/billing/dat-coc.ts`) và route xem ảnh biên lai cũng dùng nó; lát E3 nói cổng vé không đổi. Làm thay dùng vị từ riêng.
- **Người nộp là bên đặt:** cột `bil_agent_remittance.agent_party_id` của khoản ghi thay = `orders.booker_party_id`; `created_by` = người bấm. Quyết toán tay trùng (`coNopChoCuaBen`), số dư lúc xác nhận (`soDuCap`) và dòng quyết toán đều khoá theo cột này.
- **Số «Khách đã trả đối tác» do máy chủ tính** (`soNopCuaDon(…).khachDaTra`, đơn đã «Khách đã trả đủ» thì 0); thân gửi lệch ⇒ 409 `stale`. Không nhận số người dùng gõ.
- **Người ghi khác người xác nhận** (CHECK `decided_by <> created_by` đang có); Kế toán ghi thay thì cần một Kế toán khác xác nhận.
- **Tài khoản giữ quyền Đối tác, kể cả tài khoản lai, không bao giờ làm thay.**
- **Bài `src/ben-thay-mat-xep-nhom.test.ts` đếm số lần chuỗi `coPhieuNopTien({ nguoi: staff, partyId: staff.partyId, bookerPartyId:` và mọi chỗ đọc `staff.partyId`:** không thêm chỗ đọc hồ sơ của phiên; nếu buộc phải thêm thì xếp nhóm theo đúng bài đó.
- **Chữ:** nút «Ghi đối tác đã chuyển tiền», dòng «Khách đã trả đối tác» (mục 7 của bản thiết kế); nhãn nhật ký dùng lại đúng chữ nút. Câu báo lỗi ghép từ chữ đang có («Chờ Kế toán xác nhận», «Khoản nộp», «bên đặt»).
- **Ảnh gửi đối tác** là ảnh QR sẵn có của phiếu (nút «Lưu ảnh»: mã QR kèm số tiền và nội dung chuyển khoản bắt đầu «DL»). Bản này không vẽ ảnh cả phiếu.
- **Trần cỡ gói:** gói Đơn hàng (`TRAN_ORDERS`, `src/goi-trang-nhe.test.ts`) nhúng `permissions.ts`. Nới trần là việc chủ duyệt trong Task 0, tối đa 600 byte; vượt số đó thì dừng và hỏi lại. **Kiểm kê lại 8/12 (bản chính `3f0349fcd`):** bài chỉ có MỘT trần, cho gói trang Đơn hàng (`web/orders.ts`); gói trang Chi tiết đơn (`web/order.ts`) không có trần byte. Gói Đơn hàng đo 128.830 byte, trần 128.934, còn dư 104 byte (không còn «dư 0» như lúc lập kế hoạch). Trong các tệp bản này sửa, gói chỉ nhúng `permissions.ts`, nên chỉ hàng quyền mới làm gói lớn thêm: viết hàng theo dạng gọn (xem Task 1) và đo trước khi xin nới.

## Kiểm kê lại ngày 8/12/2026 (trước Task 0; chi tiết ở sổ điều phối, mục Bản 2)

Số ADR của bản này là **0246** (0245 đã có ở nhánh `claude/ra1-delete-all-orders-b88229`, chưa vào bản chính). Số migration **đặt lúc làm Task 1**: tối 8/12, 0202 do nhánh `claude/project-audit-ai-standards-e6d98d` giữ («tiền là số nguyên»), 0203 do nhánh `claude/nut-xoa-xe-giay-to-dia-diem` giữ, cả hai chưa vào bản chính, nên dự kiến là **0204**; liệt kê lại mọi nhánh ngay trước khi tạo tệp. Bốn chỗ kế hoạch lệch mã, đã sửa ngay tại chỗ ở dưới:

1. `row()` của bảng quyền nay có 12 cột (thêm «Quản lý bán hàng», «Quyền xoá», mặc định «không»). Hàng mới viết gọn bằng `chiToanQuyen()` (Task 1).
2. `postingIfRemittancePendingStatement` chỉ nhận kiểu phiếu `SETTLEMENT`; Task 3 phải nới kiểu tham số cho `COUNTERPARTY_CONFIRMED` (câu SQL không đổi).
3. Route POST mới phải khai ở nhiều danh sách canh hơn kế hoạch kể (bài học R8, R16 của bản 1; Task 2 Bước 4).
4. Trần cỡ gói: một trần, còn dư 104 byte (gạch trên).

**Sau lượt soát dữ kiện của ADR-0246 (8/12): ADR khác kế hoạch này ở hai điểm, ADR thắng.** Các task bên dưới ĐÃ viết lại tối 8/12 theo phương án ADR đề nghị (sổ điều phối, B2-R7, B2-R8, B2-R9): chủ gõ «ok duyệt, thi công» ở phiên lập kế hoạch, không thêm vế chọn khác; lời cho phép HC-5.19 và mức nới trần gói còn chờ chủ gõ. Nếu câu duyệt cuối của chủ thêm vế chọn khác cho Đ1 hoặc Đ2 thì sửa lại các task trước khi giao Task 1. Chỗ đã đổi:

- **«Bán hàng phụ trách» không nhận ô ghi thay** (ADR-0142 QĐ1 cấm ô tiền; bài `src/ban-hang-khong-lan-o-tien.test.ts` cấm chữ `isSalesOwner` / `laBanHangPhuTrach` trong `billing`, `receipt`). Bỏ: dòng thêm vào `QUYEN_DUOC_GIAO_BAN_HANG`, bài `duocGiaoTheoO` ở Task 1 Bước 1, mọi lời gọi `duocGiaoTheoO` / `ctx.isSalesOwner` ở Task 2 và Task 4. `duocGiao` = `await isAssigned(id)`. Ca (d) Task 2: Bán hàng `B` được giao làm Bán hàng phụ trách vẫn 403; thêm ca `B` là người phụ trách của đơn (tài khoản lai Bán hàng + Hướng dẫn viên) ra 200.
- **«Đối tác tự ghi được» tính theo người lập đơn**, không theo «bên đặt có tài khoản». Thay `benDatCoTaiKhoanDoiTac(db, partyId)` bằng `doiTacTuGhiDuoc(db, nguoiLapId, bookerPartyId)` của billing: người lập đơn có phải tài khoản Đối tác ĐANG HOẠT ĐỘNG mà hồ sơ là chính bên đặt không. Cùng vị từ với `moVeTheoGiaDaiLy` (`src/modules/billing/dat-coc.ts`): `coPhieuNopTien` với NGƯỜI LẬP; khác một chỗ là phải kiểm thêm tài khoản còn hoạt động (view `v_stf_quyen_mo` mà `quyenMoCua` đọc KHÔNG lọc tài khoản đã ngưng), nên đọc bằng `getStaffAccount` của module `staff`. Tham số của `lamThayBenDat` đổi tên cho đúng nghĩa (`doiTacTuGhi`). Ca (g) Task 2 thành ba ca: đơn do chính tài khoản đối tác là bên đặt lập ⇒ văn phòng 403; ngưng tài khoản đó ⇒ 201; đơn văn phòng lập giùm đối tác đang có tài khoản ⇒ 201. Ca `benDatCoTaiKhoanDoiTac` ở Task 1 Bước 4 viết lại theo hàm mới.
- **Thêm ca cho Đ3 gạch 5 của ADR:** đơn mà bản chụp không chỉ ra bên đặt là người hưởng (`benDatHuong` trả `null` hoặc khác bên đặt), ghi thay với X > 0 ⇒ bị từ chối bằng câu rõ, đếm dòng không đổi; X = 0 ⇒ 201.

## Trọng tâm soát

1. **Bên đặt có tài khoản đã ngưng, hoặc vừa được cấp tài khoản sau khi văn phòng đã ghi thay** ⇒ tài khoản ngưng thì văn phòng làm thay được; khoản đang chờ vẫn xác nhận hoặc từ chối được; không lúc nào một lần chuyển tiền có hai nơi ghi. Task 1 ca `doiTacTuGhiDuoc`, Task 2 ca (g1), (g2), (g3).
2. **Đơn đã «Khách đã trả đủ», hoặc khách đã trả một phần thẳng cho Công ty** ⇒ số «Khách đã trả đối tác» là 0 hoặc đúng phần còn thiếu, không có khoản thu kèm khi bằng 0. Task 2 ca (h).
3. **Một Kế toán xác nhận trong lúc Kế toán khác từ chối** ⇒ không bao giờ còn dấu «đã nhận» hay dòng giữ hộ của khoản «Khách đã trả đối tác» khi khoản nộp bị từ chối. Task 3 ca (d).
4. **Bên đặt của đơn bị đổi («Đổi khách») giữa lúc ghi thay và lúc xác nhận** ⇒ xác nhận bị từ chối bằng câu rõ, khoản vẫn chờ. Task 3 ca (e).
5. **Nhân viên gõ số điện thoại vào lý do hay ghi chú** ⇒ nhật ký của lệnh ghi thay không chứa chuỗi từ 8 chữ số liên tiếp. Task 2 ca (i).

## Người lập kế hoạch quyết

- **«Đang phụ trách đơn»** trong bản thiết kế, viết thành mã là: người phụ trách của đơn (`ctx.isAssigned`). «Bán hàng phụ trách» của ADR-0142 KHÔNG tính (ADR-0246 Đ2; sửa 8/12, bản ngày 7/12 có tính). Chỉ cột Bán hàng nhận phạm vi này; Hướng dẫn viên, Thực tập, Quản trị không ghi thay.
- **Một ô quyền `dai-ly.nop.ghi-thay`**, không thêm ô xem riêng: ai ghi thay được đơn nào thì xem được phiếu của đơn đó.
- **Route riêng `POST /api/orders/:id/khoan-nop-thay`, cổng `office`**, để route của đối tác (`…/khoan-nop`, cổng `orders`) không đổi một chữ.
- **Nhận ra khoản «Khách đã trả đối tác» ghi kèm một khoản nộp** bằng: cùng đơn, cùng người ghi, cùng mốc `created_at` (hai câu chèn dùng chung một mốc `at` của lô), người thu là bên đặt, còn chờ đối chiếu. Không thêm cột hay bảng nối. Bài kiểm ghim mốc chung này.
- **Lô xác nhận chỉ nhận lời khai ghi kèm chính khoản nộp đó.** Lời khai khác của đơn (người khác khai từ trước) vẫn chờ nút «Bên kia đã nhận» như hôm nay; thiếu số dư thì lệnh trả đúng câu `settlement_exceeds_held` đang có.
- **Thêm trigger «người nộp phải là bên đặt của đơn»** cho MỌI khoản nộp. Đường của đối tác vốn đã thoả (vị từ `coPhieuNopTien` đòi hồ sơ của phiên bằng bên đặt).
- **Người ghi thay thấy danh sách khoản nộp của phiếu** (số tiền, trạng thái) để biết khoản đang «Chờ Kế toán xác nhận»; chưa mở quyền xem lại ảnh biên lai cho họ (ghi vào Nợ).

---

### Task 0: ADR của bản 2 (cổng: chủ duyệt rồi mới làm Task 1)

> Đã soạn 8/12 thành ADR-0246. Các gạch Đ1, Đ2 dưới đây là đề bài ngày 7/12; nội dung thật của ADR khác ở hai điểm đã ghi ở mục «Kiểm kê lại». Đọc ADR, không đọc các gạch này.

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-van-phong-lam-thay-doi-tac-chua-co-tai-khoan.md`; sửa `docs/adr/README.md`, `docs/quyen-hoan.json`. Chỉ dùng công cụ sửa tệp. Việc của phiên điều phối.

- [ ] **Bước 1: soạn ADR**, gồm đúng các điều:
  - Đ1. Phạm vi: đơn có phiếu công nợ mà không tài khoản đang hoạt động nào giữ quyền Đối tác có hồ sơ là chính bên đặt. Bên đặt cá nhân có tài khoản giữ nguyên ADR-0182.
  - Đ2. Ai làm thay: hàng quyền của ô mới `dai-ly.nop.ghi-thay`: Bán hàng «đơn mình lập hoặc được giao» (người phụ trách của đơn, Bán hàng phụ trách), Kế toán «mọi đơn», Quản trị hệ thống «mọi đơn», mọi cột khác «không». Thêm ô này vào danh sách ô mà Bán hàng phụ trách được cộng (`QUYEN_DUOC_GIAO_BAN_HANG`). Ai có ô này với đơn nào thì xem được phiếu và danh sách khoản nộp của đơn đó.
  - Đ3. Ghi thay: khuôn khoản nộp của ADR-0182 Đ2 mục 4, 5; người nộp ghi là bên đặt, người ghi là nhân viên; số «Khách đã trả đối tác» do máy chủ tính; ảnh biên lai bắt buộc.
  - Đ4. Xác nhận: Kế toán khác người ghi bấm một lần, một lô: dấu «đã nhận» của lời khai ghi kèm, dòng giữ hộ của bên đặt, rồi dòng quyết toán. Từ chối: có lý do, không dòng sổ, lời khai giữ nguyên.
  - Đ5. Lớp cơ sở dữ liệu: người nộp của mọi khoản nộp phải là bên đặt của đơn lúc ghi.
  - Đ6. Không đổi: cổng mở vé, thu hộ tiền mặt, chống ghi trùng của ADR-0182 Đ2 mục 12, 13.
  - Mở rộng ADR-0182 Đ2 mục 2, 4, 11; giữ ADR-0132, ADR-0196. Đoạn Đối chiếu, Hệ quả (gồm: nới trần gói Đơn hàng và gói trang đơn đúng bằng số byte tăng, không quá 600 byte mỗi gói), Hoàn tác (phát hành lại bản trước; trigger mới chỉ siết nên để nguyên; khoản ghi thay đang chờ thì Kế toán từ chối).
  - Dòng «Xây trên lỗ đang hở: HC-5.19».
- [ ] **Bước 2: trình chủ một lượt duyệt**; nhận nguyên văn câu cho phép xây trên HC-5.19 và ghi khoá vào `docs/quyen-hoan.json`.
- [ ] **Bước 3: lưu** `git commit -m "ADR-<số>: văn phòng làm thay đối tác chưa có tài khoản (đề xuất)"`.

### Task 1: ô quyền, luật thuần, trigger «người nộp là bên đặt»

**Tệp:** sửa `src/shared/permissions.ts`, `src/shared/cong-no-dai-ly.ts`, `src/shared/tro-ly-cau-truc-ten.ts`, `src/modules/billing/khoan-nop-repo.ts`, `src/modules/billing/index.ts` (xuất hàm mới); tạo `migrations/<số kế tiếp>_khoan_nop_nguoi_nop_la_ben_dat.sql` (tối 8/12 dự kiến 0204, xem mục «Kiểm kê lại»; kiểm `ls migrations` và mọi nhánh chưa nhập ngay trước khi tạo), `src/shared/cong-no-dai-ly.test.ts`; sửa các bài ghim: `src/shared/permissions.test.ts`, `src/modules/orders/xem-don-theo-quyen.test.ts`, `src/permission-enforcement.test.ts` (ô mới phải có route hỏi: Task 2 làm xong mới xanh; trong lúc chờ khai hoãn theo đúng cách bài đó cho phép), `src/migrations-khoan-nop.test.ts`; thêm dòng `docs/SO-HANG-RAO.md`. KHÔNG sửa `src/shared/ban-hang-phu-trach.ts` và không dùng chữ `isSalesOwner` / `laBanHangPhuTrach` trong `billing`, `receipt` (bài `src/ban-hang-khong-lan-o-tien.test.ts` phải xanh nguyên, không nới).

**Giao diện mã (sinh ra):**
```ts
// src/shared/permissions.ts — thêm vào MATRIX (kiểm kê 8/12: dạng gọn, cùng giá trị với row("ownOrAssigned", "any", "none", "none", "none", "any", "none", "none", "none", "none"); cột SALES_MANAGER và DATA_TRASH là "none")
"dai-ly.nop.ghi-thay": { ...chiToanQuyen(), SALES: "ownOrAssigned", ACCOUNTING: "any" },
// src/shared/cong-no-dai-ly.ts
export const NUT_GHI_THAY = "Ghi đối tác đã chuyển tiền";
export const dongKhachDaTraDoiTac = (soTien: string): string => `Khách đã trả đối tác ${soTien}`;
/** Lát E: người này làm thay bên đặt của đơn này được không. «Đơn có phiếu» do nơi gọi kiểm riêng (`soNopCuaDon` khác null). */
export function lamThayBenDat(v: { nguoi: Pick<PermissionHolder, "id" | "permissions">; nguoiLapId: string; duocGiao: boolean; doiTacTuGhi: boolean }): boolean;
// src/modules/billing (xuất qua index.ts)
/** ADR-0246 Đ1: NGƯỜI LẬP đơn là tài khoản ĐANG HOẠT ĐỘNG, là tài khoản Đối tác (`laTaiKhoanDoiTac`), có hồ sơ bằng bên đặt của đơn không. Không đọc được tài khoản, hoặc bên đặt null ⇒ false. */
export async function doiTacTuGhiDuoc(db: D1Database, nguoiLapId: string, bookerPartyId: string | null): Promise<boolean>;
```
`lamThayBenDat` = `!holdsPartner(nguoi) && !doiTacTuGhi && can(nguoi, "dai-ly.nop.ghi-thay", { ownerId: nguoiLapId, assigned: duocGiao })`. Nơi gọi tính `duocGiao = await ctx.isAssigned(orderId)` (chỉ người phụ trách của đơn). `doiTacTuGhiDuoc` = `tk = await getStaffAccount(db, nguoiLapId)` (module `staff`; billing được import `staff`) rồi `tk !== null && tk.active && coPhieuNopTien({ nguoi: tk, partyId: tk.partyId, bookerPartyId, laDonDaiLy: true })`; tên trường của `StaffAccount` theo mã thật lúc làm.

Migration:
```sql
CREATE TRIGGER bil_agent_remittance_payer_is_booker BEFORE INSERT ON bil_agent_remittance
WHEN NOT EXISTS (SELECT 1 FROM v_ord_order_booker b WHERE b.id = NEW.order_id AND b.booker_party_id = NEW.agent_party_id)
BEGIN SELECT RAISE(ABORT, 'remittance_payer_not_booker: người nộp phải là bên đặt của đơn'); END;
```

- [ ] **Bước 1: bài kiểm đỏ** (`src/shared/cong-no-dai-ly.test.ts`); `nv(...quyền)` dựng `{ id: "nv", permissions: [...] }`:
  ```ts
  const goc = { nguoiLapId: "nv", duocGiao: false, doiTacTuGhi: false };
  test("lamThayBenDat: Bán hàng lập đơn ⇒ được; Bán hàng khác không lập, không được giao ⇒ không", () => {
    assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES") }), true);
    assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES"), nguoiLapId: "khac" }), false);
    assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES"), nguoiLapId: "khac", duocGiao: true }), true);
  });
  test("lamThayBenDat: Kế toán và Quản trị hệ thống mọi đơn; Quản trị, Hướng dẫn viên, Thực tập không", () => {
    for (const q of ["ACCOUNTING", "SUPER_ADMIN"]) assert.equal(lamThayBenDat({ ...goc, nguoi: nv(q), nguoiLapId: "khac" }), true);
    for (const q of ["ADMIN", "FIELD", "INTERN", "HR"]) assert.equal(lamThayBenDat({ ...goc, nguoi: nv(q), duocGiao: true }), false);
  });
  test("lamThayBenDat: đơn do chính tài khoản Đối tác là bên đặt lập ⇒ không ai làm thay", () => { for (const q of ["SALES", "ACCOUNTING", "SUPER_ADMIN"]) assert.equal(lamThayBenDat({ ...goc, nguoi: nv(q), doiTacTuGhi: true }), false); });
  test("lamThayBenDat: giữ quyền Đối tác, kể cả tài khoản lai ⇒ không", () => { assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES", "PARTNER") }), false); assert.equal(lamThayBenDat({ ...goc, nguoi: nv("ACCOUNTING", "PARTNER"), nguoiLapId: "khac" }), false); });
  test("Bán hàng phụ trách KHÔNG được cộng ô ghi thay (ADR-0142 QĐ1, ADR-0246 Đ2)", () => { assert.equal((QUYEN_DUOC_GIAO_BAN_HANG as readonly string[]).includes("dai-ly.nop.ghi-thay"), false); assert.equal(duocGiaoTheoO("dai-ly.nop.ghi-thay", { laNguoiPhuTrach: false, laBanHangPhuTrach: true }), false); });
  ```
  Trong `src/migrations-khoan-nop.test.ts` thêm: chèn thẳng một khoản nộp có `agent_party_id` khác bên đặt của đơn ⇒ lỗi chứa `remittance_payer_not_booker`; chèn với đúng bên đặt ⇒ qua; đơn không có bên đặt ⇒ lỗi.
- [ ] **Bước 2: chạy** `node --test src/shared/cong-no-dai-ly.test.ts src/migrations-khoan-nop.test.ts`. Mong: ĐỎ.
- [ ] **Bước 3: viết mã và migration** theo «Giao diện mã». Sửa các bài ghim ma trận quyền cho khớp hàng mới (danh sách tệp ở trên); `TEN_THAO_TAC` của ô mới = «Ghi đối tác đã chuyển tiền».
- [ ] **Bước 4: bài kiểm `doiTacTuGhiDuoc`** (trong `src/khoan-nop-dai-ly.test.ts`, cùng khung thử), theo NGƯỜI LẬP đơn: tài khoản Đối tác đang hoạt động, hồ sơ là bên đặt ⇒ true; cùng tài khoản đó đã ngưng ⇒ false; tài khoản Đối tác đang hoạt động nhưng hồ sơ KHÁC bên đặt ⇒ false; người lập là Bán hàng (văn phòng lập giùm), kể cả khi bên đặt có tài khoản Đối tác đang hoạt động ⇒ false; tài khoản lai Kế toán + Đối tác (giữ `ledger.write`) ⇒ false; bên đặt `null` ⇒ false; mã người lập không tồn tại ⇒ false.
- [ ] **Bước 5: quan sát trigger chặn thật** (bài ở Bước 1 đỏ khi bỏ trigger khỏi migration tạm, xanh khi trả lại) rồi ghi dòng vào `docs/SO-HANG-RAO.md` kèm ngày.
- [ ] **Bước 6: chạy** `node --test src/shared/cong-no-dai-ly.test.ts src/shared/permissions.test.ts src/modules/orders/xem-don-theo-quyen.test.ts src/migrations-khoan-nop.test.ts src/khoan-nop-dai-ly.test.ts src/architecture.test.ts && npm run typecheck`. Mong: xanh, 0 lỗi kiểu.
- [ ] **Bước 7: lưu** `git commit -m "Khoản nộp: ô quyền ghi thay, luật «ai làm thay», trigger người nộp là bên đặt (ADR-<số> Đ2, Đ5)"`.

### Task 2: xem phiếu và ghi thay

**Tệp:** sửa `src/modules/billing/khoan-nop.ts`, `src/modules/billing/index.ts` (route mới), `src/modules/receipt/index.ts` (route phiếu), `src/shared/contracts.ts` (`PhieuNopDto`), `src/shared/audit-actions.ts`, `src/shared/lich-su-noi-bo.ts`, `src/route-access.test.ts`; bài kiểm `src/khoan-nop-dai-ly.test.ts`, `src/cong-no-dai-ly.test.ts`.

**Giao diện mã:**
- Dùng: `lamThayBenDat`, `doiTacTuGhiDuoc` (Task 1); `ctx.isAssigned`. Không dùng `ctx.isSalesOwner`, `duocGiaoTheoO`.
- Sinh ra:
  ```ts
  // khoan-nop.ts — thêm tham số tuỳ chọn; vắng = đường của đối tác, không đổi hành vi
  export async function ghiKhoanNop(db: D1Database, input: { don: DonNop; phan: PhanThuongMai | null; raw: unknown; ai: NguoiGoi; kho?: R2Bucket; thay?: { benDat: string } }): Promise<KetQua<{ id: string; bienLaiChuaTaiXong: boolean }>>;
  // contracts.ts — PhieuNopDto thêm
  ghiThay: boolean;   // true = người xem ghi thay được; form dùng nút «Ghi đối tác đã chuyển tiền» và gửi tới …/khoan-nop-thay
  // audit-actions.ts
  agent_remittance_recorded_for: "Ghi đối tác đã chuyển tiền"
  ```
- Luật khi có `thay`: người nộp = `thay.benDat`; người thu của khoản «Khách đã trả đối tác» (do `docLanThu` suy từ bản chụp) phải bằng `thay.benDat`; lệch hoặc không có người hưởng (`benDatHuong` trả `null`, `docLanThu` trả `KHONG_CO_DAI_LY`) mà X > 0 ⇒ 409 với mã riêng `ghi_thay_ben_dat_khong_huong` và một câu rõ (ADR-0246 Đ3 gạch 5: nói đơn này chưa ghi nhận bên đặt là người hưởng, nhờ Kế toán ghi), không ghi dòng nào; X = 0 thì không dựng khoản thu nên không vướng; nhật ký dùng action `agent_remittance_recorded_for`; câu thiếu số X đổi «bạn» thành «đối tác». Mọi kiểm còn lại (trần, khoản đang chờ, ảnh, kho, trần ảnh mỗi giờ) dùng nguyên.

- [ ] **Bước 1: bài kiểm đỏ** (khung thử của `src/khoan-nop-dai-ly.test.ts`; đơn 1.000.000, mức 10%, bên đặt cá nhân CHƯA có tài khoản, Bán hàng `A` lập và đơn đã xác nhận). `p` = phản hồi `GET /api/orders/:id/cong-no-dai-ly`, `g` = phản hồi `POST /api/orders/:id/khoan-nop-thay`:
  - (a) `A` mở phiếu: 200; `p.body.phieu.tong === 900_000`; `p.body.phieu.nop.ghiThay === true`; `p.body.phieu.nop.ghiDuoc === false`; `p.body.phieu.nop.khachDaTra === 1_000_000`; `p.body.phieu.nop.tran === 900_000`; `p.body.phieu.qr.noiDung` bắt đầu bằng `"DL"`.
  - (b) `A` gửi `{ soTien: 900_000, ngayChuyen: <hôm nay>, khachDaTra: 1_000_000, bienLai }`: 201. Trong cơ sở dữ liệu: khoản nộp `PENDING`, `agent_party_id` = bên đặt, `created_by` = `A`; một khoản thu 1.000.000 người thu `BOOKER` = bên đặt có dấu `DECLARED`, KHÔNG có dấu `CONFIRMED`; không dòng `bil_debt_line` nào của đơn; nhật ký có `agent_remittance_recorded_for`, không có `agent_remittance_recorded`.
  - (c) `A` mở lại phiếu: `nop.ghiThay === false` (đang có khoản chờ), `nop.khoan.length === 1`, `nop.khoan[0].trangThai === "PENDING"`.
  - (d) Bán hàng `B` (không lập, không được giao): phiếu 403, ghi thay 403. Giao `B` làm Bán hàng phụ trách (ADR-0142): phiếu VẪN 403, ghi thay VẪN 403. Tài khoản lai Bán hàng + Hướng dẫn viên `C` đang là người phụ trách của đơn: phiếu 200, `nop.ghiThay === true`.
  - (e) Hướng dẫn viên đang phụ trách đơn, Thực tập lập đơn, Quản trị: ghi thay 403.
  - (f) Tài khoản lai Bán hàng + Đối tác: ghi thay 403.
  - (g1) Đơn do chính tài khoản Đối tác `D` (hồ sơ là bên đặt, đang hoạt động) lập: Kế toán ghi thay 403, `nop.ghiThay === false` với Kế toán; `D` tự ghi qua `…/khoan-nop` 201 như hôm nay.
  - (g2) Ngưng tài khoản `D` (đơn không còn khoản chờ): Kế toán ghi thay 201.
  - (g3) Bên đặt là hồ sơ của `D` (tài khoản đang hoạt động) nhưng đơn do Bán hàng `A` lập giùm: `A` mở phiếu 200, `nop.ghiThay === true`, ghi thay 201; `D` gọi `…/khoan-nop` cho đơn này vẫn bị từ chối như hôm nay (không đổi một kỳ vọng nào của đường đối tác).
  - (h) Đơn đã «Khách đã trả đủ»: `nop.khachDaTra === 0`; ghi thay với `khachDaTra: 0` ⇒ 201, không sinh khoản thu nào. Khách đã trả thẳng Công ty 400.000 tiền mặt: `nop.khachDaTra === 600_000`. Gửi `khachDaTra` khác số máy chủ ⇒ 409 `stale`.
  - (i) Bên đặt là tổ chức: `A` ghi thay 201 (Xong khi 4). Ghi thay lần hai khi còn khoản chờ ⇒ 409 `nop_dang_cho`. Kế toán ghi quyết toán tay chiều «nộp» cho bên đặt khi còn khoản chờ ⇒ 409 `nop_dang_cho` (Xong khi 5). Cột `detail` của mọi dòng nhật ký do lệnh ghi thay sinh ra không khớp `/\d{8,}/`.
  - (k) Kế toán ghi thay: khoản «Khách đã trả đối tác» thành dòng `HELD` ngay (không dấu `DECLARED`), như ADR-0132 điều 3.
  - (l) Đường của đối tác (`POST …/khoan-nop`) với mọi ca đang có của tệp: không đổi một kỳ vọng nào.
  - (m) Đơn mà bản chụp không chỉ ra bên đặt là người hưởng (`benDatHuong` trả `null`), khách chưa trả gì: `A` ghi thay với `khachDaTra` > 0 ⇒ 409 `ghi_thay_ben_dat_khong_huong`, số dòng của `bil_agent_remittance`, `bil_receipt`, `bil_receipt_recon` không đổi. Cùng loại đơn nhưng đã «Khách đã trả đủ» (X = 0) ⇒ 201.
- [ ] **Bước 2: chạy** `node --test src/khoan-nop-dai-ly.test.ts`. Mong: ĐỎ ở các ca mới.
- [ ] **Bước 3: sửa `ghiKhoanNop`** theo «Luật khi có `thay`».
- [ ] **Bước 4: route `POST /api/orders/:id/khoan-nop-thay`** (cổng `office`), cùng khuôn thân với route `…/khoan-nop`: trần cỡ thân; đơn không thấy ⇒ 404; `!lamThayBenDat({ nguoi: staff, nguoiLapId, duocGiao: await ctx.isAssigned(id), doiTacTuGhi: await doiTacTuGhiDuoc(db, nguoiLapId, bookerPartyId) })` hoặc đơn không có bên đặt ⇒ 403 (câu của `KHONG_GHI_NOP`); rồi `phanThuongMaiCuaDon`, `ghiKhoanNop({ …, thay: { benDat: bookerPartyId } })`, `baoThayDoi`, 201 kèm `Location`. Khai route ở `src/route-access.test.ts` và lớp chống ghi trùng (công thức z11). **Kiểm kê 8/12:** route POST mới dưới `/api/orders` còn phải khai ở các danh sách canh mà bản 1 đã vấp (sổ điều phối, R8 và R16 của bản 1; gạch «Route POST» ở z11 của `docs/CHANGE-GUIDE.md`): hai số đếm và dòng lịch sử của `src/route-access.test.ts`, `src/lan-gui-phu-route.test.ts`, `src/xem-nhu-vai-khong-lo-toan-quyen.test.ts`; ba danh sách route ghi của bộ Thùng rác dưới `tests/audit/`; `src/bang-tin-guard.test.ts` (route này GHI nên phải gọi `baoThayDoi`, không xếp miễn); `src/dong-bo-chuyen-guard.test.ts`; bảng CA ∪ MIEN của `src/modules/billing/sau-da-giao.test.ts`; `src/kenh-thu-noi-goi.test.ts` (đường ghi khoản thu phải qua `kiemNguoiThuKenh`: `ghiKhoanNop` đã gọi). Xếp theo đúng sự thật của route và theo tiền lệ là route `POST /api/orders/:id/khoan-nop`; không nới trần, không thêm miễn. Chạy bộ «canh danh sách route» (`route-access`, `route-write-guard`, `nhap-tay-guard`, mọi `src/thung-rac-*.test.ts`) trước khi lưu.
- [ ] **Bước 5: route phiếu** (`src/modules/receipt/index.ts`): bước kiểm người xem thành `xemDuocPhieuCongNo(…) || lamThay`; `ghiThay = lamThay && so.nopCho === 0 && so.tran > 0`; `khachDaTra` có giá trị khi `ghiDuoc || ghiThay`; danh sách `khoan` trả cho cả người có `lamThay`. Gọi `doiTacTuGhiDuoc` qua `index.ts` của billing (receipt không import `staff`); `duocGiao` lấy từ `ctx.isAssigned` (biến `assigned` route này đã tính sẵn), không lấy `ctx.isSalesOwner`.
- [ ] **Bước 6: chạy** `node --test src/khoan-nop-dai-ly.test.ts src/cong-no-dai-ly.test.ts src/route-access.test.ts src/ben-thay-mat-xep-nhom.test.ts src/permission-enforcement.test.ts src/architecture.test.ts && npm run typecheck`. Mong: xanh.
- [ ] **Bước 7: lưu** `git commit -m "Khoản nộp: văn phòng xem phiếu và ghi thay đối tác chưa có tài khoản (ADR-<số> Đ1–Đ3)"`.

### Task 3: Kế toán xác nhận một lần cho cả hai

**Tệp:** sửa `src/modules/billing/khoan-nop.ts`, `src/modules/billing/khoan-nop-repo.ts`, `src/modules/billing/repository.ts` (một câu dấu đối chiếu có lính gác), `src/shared/contracts.ts` (`KhoanNopDto`); bài kiểm `src/khoan-nop-dai-ly.test.ts`, `src/audit-khoan-nop.test.ts`.

**Giao diện mã (sinh ra):**
```ts
// khoan-nop-repo.ts
/** Khoản thu «Khách đã trả đối tác» ghi KÈM khoản nộp `nop`: cùng đơn, cùng `created_by`, cùng `created_at`, người thu BOOKER = `nop.agent_party_id`. Nhiều hơn một dòng ⇒ ném lỗi. */
export async function lanThuKemKhoanNop(db: D1Database, nop: Pick<NopRow, "order_id" | "agent_party_id" | "created_by" | "created_at">): Promise<ReceiptDbRow | null>;
// repository.ts
/** Dấu đối chiếu chỉ chèn khi khoản nộp `remittanceId` còn PENDING (cùng lính gác với `postingIfRemittancePendingStatement`). */
export const reconIfRemittancePendingStatement: (db: D1Database, r: { id: string; receiptId: string; kind: "CONFIRMED"; occurredDate: string; at: string; by: string }, remittanceId: string) => D1PreparedStatement;
// contracts.ts — KhoanNopDto thêm
khachDaTraKem: number | null;   // số «Khách đã trả đối tác» còn là lời khai, sẽ được xác nhận cùng khoản nộp này; null = không có
```
`xacNhanKhoanNop` đổi ba chỗ:
1. `don.bookerPartyId !== nop.agent_party_id` ⇒ 409 `ben_dat_da_doi`, câu «Bên đặt của đơn đã đổi — từ chối khoản nộp này kèm lý do.»
2. `kem = await lanThuKemKhoanNop(db, nop)`; `kem` còn chờ đối chiếu (`khoanMoiDoiChieu`) thì `soDu` truyền vào `kiemQuyetToan` cộng thêm `kem.amount`.
3. Lô, theo thứ tự: [dấu `CONFIRMED` của `kem`, có lính gác khoản còn PENDING] → [phiếu `COUNTERPARTY_CONFIRMED` bằng `postingIfRemittancePendingStatement`, ngày phát sinh = `nop.transfer_date`; kiểm kê 8/12: hàm này đang khai kiểu `p: NewPosting & { kind: "SETTLEMENT" }`, nới thành `"SETTLEMENT" | "COUNTERPARTY_CONFIRMED"`, câu SQL `POSTING_IF_REMITTANCE_PENDING` giữ nguyên] → [dòng `HELD` bên đặt → Công ty, số = `kem.amount`, mang `receipt_id` của `kem`] → [nhật ký `ledger_counterparty_confirmed`, `changes() > 0`] → các câu đang có (phiếu `SETTLEMENT` …). Không có `kem` chờ đối chiếu thì lô y như hôm nay. `kq[0].meta.changes === 0` vẫn nghĩa là «khoản đã được quyết».

- [ ] **Bước 1: bài kiểm đỏ** (tiếp trạng thái sau ca (b) của Task 2; Kế toán `K1`, `K2`):
  - (a) `K1` xác nhận kèm mã giao dịch và số thực chuyển 900.000: 200. Sau lô: dấu `CONFIRMED` của khoản thu 1.000.000; một phiếu `COUNTERPARTY_CONFIRMED` với một dòng `HELD` 1.000.000 (bên đặt nợ Công ty) mang `receipt_id` của khoản thu đó; một phiếu `SETTLEMENT` 900.000; khoản nộp `CONFIRMED`; `GET …/cong-no-dai-ly` ra `conLai === 0`; số dư bên đặt đang giữ ở đơn = 100.000.
  - (b) Trạng thái khác, `K1` từ chối kèm lý do: 200; không phiếu nào mới; khoản thu vẫn chỉ có dấu `DECLARED`; khoản nộp `REJECTED`. Sau đó `K1` bấm «Bên kia đã nhận» trên khoản thu đó bằng route sẵn có: 200 (lời khai vẫn dùng được như khoản thường).
  - (c) Kế toán ghi thay rồi tự xác nhận: 409 `tach_nguoi`; Kế toán khác xác nhận: 200, lô chỉ có phiếu `SETTLEMENT` (khoản X đã là `HELD` từ lúc ghi).
  - (d) Đua: `K1` xác nhận và `K2` từ chối cùng lúc (`Promise.all`): đúng một lệnh 200, lệnh kia 409 `nop_da_quyet`; nếu khoản kết thúc `REJECTED` thì đếm dấu `CONFIRMED` = 0 và dòng `HELD` = 0; nếu `CONFIRMED` thì mỗi thứ đúng 1. Hai Kế toán cùng xác nhận: đúng một dấu `CONFIRMED`, một dòng `HELD`, một phiếu `SETTLEMENT`.
  - (e) Đổi bên đặt của đơn sang đối tác khác sau khi ghi thay: xác nhận ⇒ 409 `ben_dat_da_doi`, khoản vẫn `PENDING`; từ chối ⇒ 200.
  - (f) Đơn có sẵn một lời khai 400.000 do người khác khai từ trước, ghi thay với X = 600.000 và nộp 900.000: xác nhận ⇒ 409 `settlement_exceeds_held`, khoản vẫn `PENDING`; Kế toán bấm «Bên kia đã nhận» cho 400.000 rồi xác nhận lại ⇒ 200.
  - (g) Ghim mốc chung: sau một lần ghi thay có X > 0, `created_at` của khoản thu kèm bằng đúng `created_at` của khoản nộp.
  - (h) `GET /api/ledger/khoan-nop-cho` và phiếu: khoản ghi thay đang chờ có `khachDaTraKem === 1_000_000`; khoản của đối tác tự ghi có `khachDaTraKem === null`.
  - (i) `node scripts/audit-invariants.mjs` trên cơ sở dữ liệu của khung thử sau ca (a): không vi phạm (R-BIL-NP1, NP2 và các luật sổ khác).
- [ ] **Bước 2: chạy** `node --test src/khoan-nop-dai-ly.test.ts`. Mong: ĐỎ ở ca (a) với `settlement_exceeds_held`.
- [ ] **Bước 3: viết `lanThuKemKhoanNop`, `reconIfRemittancePendingStatement`, sửa `xacNhanKhoanNop` và `khoanNopDto`** theo «Giao diện mã». Giữ đúng thứ tự dấu → phiếu → dòng của `xacNhanBenKia` (trigger `bil_receipt_recon_confirmed` canh thứ tự đó).
- [ ] **Bước 4: chạy** `node --test src/khoan-nop-dai-ly.test.ts src/audit-khoan-nop.test.ts src/modules/billing/ben-kia.test.ts && npm run typecheck`. Mong: xanh.
- [ ] **Bước 5: lưu** `git commit -m "Khoản nộp ghi thay: Kế toán xác nhận một lần cho lời khai và khoản nộp (ADR-<số> Đ4)"`.

### Task 4: giao diện trang đơn, phiếu, màn Kế toán

**Tệp:** sửa `src/shared/router.ts` và `src/index.ts` (tiêm `ctx.doiTacTuGhiDuoc`), `src/modules/orders/index.ts` (`GET /api/orders/:id` trả cờ), `src/shared/contracts.ts` (`OrderDetailResponse.lamThayBenDat?: true`), `web/order.ts` (điều kiện hiện nút phiếu), `web/khoan-nop-ui.ts` (form ghi thay, dòng của Kế toán), `src/shared/bang-tham-chieu-viec.ts`, `docs/BANG-THAM-CHIEU.md` (máy sinh), `src/goi-trang-nhe.test.ts` (trần, theo số chủ đã duyệt ở Task 0).

- [ ] **Bước 1: bài kiểm đỏ** cho cờ của trang đơn (cùng khung thử của bài route đơn): Bán hàng lập đơn đối tác chưa có tài khoản, đơn đã xác nhận ⇒ `GET /api/orders/:id` có `lamThayBenDat === true`; Bán hàng lập giùm đối tác ĐANG có tài khoản ⇒ cũng `true`; Bán hàng khác (kể cả đang là Bán hàng phụ trách), đơn nháp, đơn do chính tài khoản Đối tác là bên đặt lập, người gọi là tài khoản Đối tác ⇒ không có khoá này.
- [ ] **Bước 2: máy chủ:** gốc lắp ráp tiêm `doiTacTuGhiDuoc` (hàm của billing) vào `ctx`; `duocGiao` = `ctx.isAssigned`; `GET /api/orders/:id` tính cờ bằng `lamThayBenDat` chỉ khi người gọi không giữ quyền Đối tác, đơn `confirmed`, có bên đặt và `bookerLaDoiTac`. `orders` không import `billing`.
- [ ] **Bước 3: `web/order.ts`:** `coPhieu` thêm vế «phản hồi đơn có `lamThayBenDat`». Không đổi chữ nút mở phiếu.
- [ ] **Bước 4: `web/khoan-nop-ui.ts`:** `nop.ghiThay` ⇒ form dùng `NUT_GHI_THAY`, dòng `dongKhachDaTraDoiTac(vnd(X))` (chỉ khi X > 0), gửi `POST …/khoan-nop-thay`; mọi ô khác như form của đối tác. Dòng của Kế toán (`dongKhoan`): khoản có `khachDaTraKem` khác null hiện thêm `dongKhachDaTraDoiTac(vnd(khachDaTraKem))` ngay trên nút «Xác nhận đã nhận». Không `innerHTML`; ô gõ 16px.
- [ ] **Bước 5: bảng tham chiếu** (z34): khai nút «Ghi đối tác đã chuyển tiền» với `noiDat` là `web/khoan-nop-ui.ts`; chạy `npm run tham-chieu`.
- [ ] **Bước 6: chạy** `npm run build:web && node --test src/goi-trang-nhe.test.ts src/bang-tham-chieu.test.ts && npm run typecheck`. Số byte tăng của mỗi gói ≤ 600 thì sửa trần đúng bằng số đo và ghi số vào sổ điều phối; hơn thì DỪNG, báo phiên điều phối.
- [ ] **Bước 7: lưu** `git commit -m "Trang đơn và phiếu công nợ: lối ghi thay của văn phòng, dòng «Khách đã trả đối tác» cho Kế toán"`.

### Task 5: e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi

**Tệp:** tạo `tests/e2e/khoan-nop-thay.mjs` (đăng ký ở `tests/e2e/danh-sach.mjs`, `tests/e2e/thoi-gian.json`, dòng ở `tests/e2e/README.md`); kịch bản Chrome mới theo khuôn `docs/evidence/2026-11-25-khung-goc-dot-c/kich-ban/khoan-nop-smoke.mjs`; sửa `docs/SYSTEM-DESIGN.md` (§6 luồng, §7 API, §8 quyền), `docs/CHANGE-GUIDE.md` (z24 thêm dòng về đường ghi thay), `docs/kernel-18.md` (dòng 4 nếu sai), `docs/HANDOFF-N1.md` (runbook của bản: một migration chỉ thêm trigger), mục nhật ký thay đổi (công thức t), bài Hướng dẫn chạm phiếu công nợ (z32).

- [ ] **Bước 1: e2e** qua HTTP thật, theo khuôn `tests/e2e/khoan-nop.mjs` (mã danh mục riêng, tài khoản dùng một lần): năm điều «Xong khi» của lát E theo đúng thứ tự, với các số của Task 2 ca (a), (b), (d), (g), (i) và Task 3 ca (a); cuối kịch bản đọc nhật ký của đơn, khẳng định không dòng nào chứa khoá kho ảnh (`nop/`).
- [ ] **Bước 2: kịch bản Chrome**, khổ 390 trước rồi 1280: Bán hàng mở trang đơn ⇒ nút mở phiếu ⇒ phiếu có QR ⇒ form có nút «Ghi đối tác đã chuyển tiền» và dòng «Khách đã trả đối tác 1.000.000 ₫» ⇒ gửi kèm ảnh ⇒ thấy «Chờ Kế toán xác nhận». Kế toán (mở SAU CÙNG vì chung kho cookie) ⇒ thấy dòng «Khách đã trả đối tác 1.000.000 ₫» ⇒ «Xác nhận đã nhận» ⇒ công nợ còn lại 0 ₫. Cần `AXE_JS`.
- [ ] **Bước 3: tài liệu và nhật ký thay đổi** như danh sách tệp.
- [ ] **Bước 4: bộ kiểm dài, mỗi bộ MỘT lần:** `TMPDIR=$(mktemp -d) npm test`, rồi `npm run test:e2e` (cuối cùng nó tự chạy `audit-invariants`).
- [ ] **Bước 5: lưu** `git commit -m "Văn phòng làm thay: e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi"`.

### Task 6: kiểm độc lập, đánh giá giao diện, giao lệnh cho chủ

- [ ] **Bước 1:** giao `nguoi-kiem-doc-lap` (chỉ đọc) mã lần lưu cuối của Task 5, lát E, ADR và kế hoạch này. Trần sửa cố ý, đúng bốn phép: (1) gán người nộp bằng hồ sơ người bấm ⇒ ca (b) Task 2 và bài trigger đỏ; (2) bỏ lính gác PENDING của dấu `CONFIRMED` ⇒ ca (d) Task 3 đỏ; (3) bỏ vế `!doiTacTuGhi` ⇒ ca (g1) Task 2 đỏ; (4) bỏ `!holdsPartner` ⇒ ca (f) Task 2 đỏ. Người kiểm không chạy `npm test`, e2e.
- [ ] **Bước 2:** song song, giao `nguoi-danh-gia-giao-dien` chấm phiếu công nợ và form ghi thay ở 390 và 1280.
- [ ] **Bước 3:** lỗi Cao hoặc Trung thì sửa và chạy lại đúng bài liên quan; lỗi Thấp ghi vào Nợ.
- [ ] **Bước 4:** đưa chủ ảnh thật hai khổ, rồi MỘT khối lệnh `npm run day-len`, kèm câu «cần triển khai (có một migration, `npm run trien-khai` tự áp)» và việc sau triển khai: Bán hàng mở một đơn đối tác chưa có tài khoản, xem nút mở phiếu có hiện.

**Xong khi** (bản thiết kế, lát E): năm điều «Xong khi» của lát E đều có bằng chứng ở e2e và kịch bản Chrome; bốn ca của «Trọng tâm soát» có bài kiểm xanh.

**Nợ ghi sẵn** (không chặn phát hành): người ghi thay chưa xem lại được ảnh biên lai mình gửi; trần 20 ảnh mỗi giờ mỗi tài khoản có thể chạm khi một nhân viên ghi thay nhiều đơn; ảnh cả phiếu công nợ để gửi đối tác chưa có.
