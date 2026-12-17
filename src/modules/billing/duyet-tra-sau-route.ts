// Chính sách «Duyệt trả sau» (ADR-0273 Đ2): công tắc, trần mỗi đơn, trần mỗi đối tác, thời hạn trả, ân hạn — bảng CHỈ THÊM, mỗi lần lưu một dòng có mốc hiệu lực = lúc lưu.
//   GET  /api/tra-sau/chinh-sach-duyet → dòng đang áp dụng (ô `credit.approval_policy.view`: Kế toán, Quản trị, Toàn quyền, Quản lý bán hàng)
//   POST /api/tra-sau/chinh-sach-duyet { bat, tranDon, tranDoiTac, gioTra, gioAnHan } → thêm dòng mới (ô `credit.approval_policy.write`: chỉ Toàn quyền); nhật ký trước → sau
// Tài khoản giữ quyền Đối tác không vào (khuôn Trả sau). Chưa có dòng nào, hoặc dòng áp dụng đang tắt ⇒ không ai duyệt được (cổng `kiemDuyetTraSau`).
import type { ChinhSachDuyetTraSauResponse } from "../../shared/contracts";
import { kiemChinhSachDuyet, type ChinhSachDuyet } from "../../shared/duyet-tra-sau";
import { error, json, readJson } from "../../shared/http";
import { can, holdsPartner } from "../../shared/permissions";
import { route } from "../../shared/router";
import { dongTien } from "../../shared/tra-sau";
import { auditStatement } from "../audit";
import { chinhSachDuyetHienHanh, laVaMocChinhSach, themChinhSachDuyetStatement } from "./duyet-tra-sau-repo";

const KHONG_XEM = () => error(403, "forbidden", "Chỉ Kế toán, Quản trị, Quản lý bán hàng hoặc Quản trị hệ thống mới xem được chính sách duyệt trả sau.");
const KHONG_DAT = () => error(403, "forbidden", "Chỉ Quản trị hệ thống mới đặt được chính sách duyệt trả sau.");

type So = Omit<ChinhSachDuyet, "hieuLucTu">;
/** Một dòng chính sách bằng chữ cho nhật ký (không SĐT, không email). */
const moTa = (c: So | null): string =>
  c === null ? "chưa đặt" : `${c.bat ? "bật" : "tắt"}, trần mỗi đơn ${dongTien(c.tranDon)}, trần mỗi đối tác ${dongTien(c.tranDoiTac)}, trả trong ${c.gioTra} giờ, ân hạn ${c.gioAnHan} giờ`;

export const duyetTraSauRoutes = [
  route("GET", "/api/tra-sau/chinh-sach-duyet", "office", async ({ env, staff }) => {
    if (!can(staff, "credit.approval_policy.view") || holdsPartner(staff)) return KHONG_XEM();
    const chinhSach = await chinhSachDuyetHienHanh(env.DB, new Date().toISOString());
    return json({ chinhSach, coQuyenDat: can(staff, "credit.approval_policy.write") } satisfies ChinhSachDuyetTraSauResponse);
  }),
  route("POST", "/api/tra-sau/chinh-sach-duyet", "office", async ({ env, request, staff }) => {
    if (!can(staff, "credit.approval_policy.write") || holdsPartner(staff)) return KHONG_DAT();
    const kq = kiemChinhSachDuyet(await readJson(request));
    if (!kq.ok) return error(400, "invalid_input", kq.cau);
    const at = new Date().toISOString();
    const truoc = await chinhSachDuyetHienHanh(env.DB, at);
    try {
      await env.DB.batch([
        themChinhSachDuyetStatement(env.DB, { id: crypto.randomUUID(), ...kq.v, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "credit_approval_policy_set", at, targetType: "ledger", targetId: "chinh-sach-duyet", detail: `${moTa(truoc)} → ${moTa(kq.v)}` }),
      ]);
    } catch (e) {
      if (laVaMocChinhSach(e)) return error(409, "stale", "Chính sách duyệt trả sau vừa được lưu ở nơi khác. Tải lại rồi làm lại.");
      throw e;
    }
    return json({ chinhSach: { ...kq.v, hieuLucTu: at }, coQuyenDat: true } satisfies ChinhSachDuyetTraSauResponse, 201, { location: "/cap-dai-ly" });
  }),
];
