// Luật thuần của module locations: kiểm đầu vào địa điểm. Không I/O; import kiểu/hằng bằng đuôi .ts (node --test chạy trực tiếp).
import { MA_VUNG_RE } from "./vung-rules.ts";

export type Result<T> = { ok: true; value: T } | { ok: false; message: string };

export interface LocationCreate {
  code: string;
  name: string;
  locationTypeCode: string;
  address: string | null;
  sortOrder: number;
  /** ADR-0253 Đ2.1: mã điểm đến; `undefined` (khoá VẮNG) = điểm đến mặc định. Máy chủ kiểm mã có trong danh sách. */
  diemDen?: string;
}

export interface LocationUpdate {
  name: string;
  locationTypeCode: string;
  address: string | null;
  sortOrder: number;
  active: boolean;
  expectedUpdatedAt: string;
  /** ADR-0118 Đ4: thứ tự «Chọn nhanh» 1–99; `null` = bỏ chọn nhanh; `undefined` (khoá VẮNG) = GIỮ giá trị đang lưu (Ruling R-G). */
  quickPickOrder?: number | null;
  /** ADR-0147 Đ1: khu vực đón; `null` = bỏ xếp vùng; `undefined` (khoá VẮNG) = GIỮ vùng đang lưu (cùng luật với `quickPickOrder`). */
  zoneCode?: string | null;
  /** ADR-0253 Đ2.1: mã điểm đến; `undefined` (khoá VẮNG) = GIỮ điểm đến đang lưu. */
  diemDen?: string;
}

/** Mã điểm đến (ADR-0253 Đ1.2): `DD_` + 8 chữ hoa. */
export const MA_DIEM_DEN_RE = /^DD_[A-Z]{8}$/;
const LOI_DIEM_DEN = "Điểm đến không có trong danh sách điểm đến.";
/** Khoá `diemDen` của thân: vắng ⇒ undefined; sai dạng ⇒ lỗi. */
function diemDenCuaThan(b: Record<string, unknown>): Result<string | undefined> {
  if (!("diemDen" in b) || b.diemDen === undefined) return { ok: true, value: undefined };
  return typeof b.diemDen === "string" && MA_DIEM_DEN_RE.test(b.diemDen) ? { ok: true, value: b.diemDen } : fail(LOI_DIEM_DEN);
}

export const CHON_NHANH_TOI_THIEU = 1;
export const CHON_NHANH_TOI_DA = 99;
const LOI_CHON_NHANH = `Thứ tự chọn nhanh phải là số nguyên từ ${CHON_NHANH_TOI_THIEU} đến ${CHON_NHANH_TOI_DA}, hoặc để trống nếu không chọn nhanh.`;

/** Mã địa điểm: chữ HOA, số, gạch dưới; 2–40 ký tự; bắt đầu bằng chữ (khớp CHECK của migration 0010). */
export const LOCATION_CODE_RE = /^[A-Z][A-Z0-9_]{1,39}$/;
const TYPE_CODE_RE = /^[A-Z][A-Z_]{1,29}$/;

const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

function cleanText(v: unknown, label: string, min: number, max: number): Result<string> {
  if (typeof v !== "string") return fail(`${label} là bắt buộc.`);
  const s = v.trim().replace(/\s+/g, " ");
  if (s.length < min) return fail(`${label} là bắt buộc.`);
  if (s.length > max) return fail(`${label} tối đa ${max} ký tự.`);
  return { ok: true, value: s };
}

function common(b: Record<string, unknown>): Result<Omit<LocationCreate, "code">> {
  const name = cleanText(b.name, "Tên địa điểm", 1, 100);
  if (!name.ok) return name;
  if (typeof b.locationTypeCode !== "string" || !TYPE_CODE_RE.test(b.locationTypeCode)) return fail("Loại địa điểm không hợp lệ.");
  let address: string | null = null;
  if (b.address !== undefined && b.address !== null && b.address !== "") {
    const a = cleanText(b.address, "Địa chỉ", 1, 300);
    if (!a.ok) return a;
    address = a.value;
  }
  const sortOrder = b.sortOrder === undefined ? 0 : b.sortOrder;
  if (typeof sortOrder !== "number" || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) return fail("Thứ tự phải là số nguyên từ 0 đến 9999.");
  return { ok: true, value: { name: name.value, locationTypeCode: b.locationTypeCode, address, sortOrder } };
}

export function validateLocationCreate(body: Record<string, unknown> | null): Result<LocationCreate> {
  if (!body) return fail("Dữ liệu không hợp lệ.");
  if (typeof body.code !== "string" || !LOCATION_CODE_RE.test(body.code)) return fail("Mã địa điểm gồm chữ HOA, số, gạch dưới (2–40 ký tự, bắt đầu bằng chữ), ví dụ QUAY_VE_05.");
  const c = common(body);
  if (!c.ok) return c;
  const dd = diemDenCuaThan(body);
  if (!dd.ok) return dd;
  return { ok: true, value: { code: body.code, ...c.value, ...(dd.value !== undefined ? { diemDen: dd.value } : {}) } };
}

export function validateLocationUpdate(body: Record<string, unknown> | null): Result<LocationUpdate> {
  if (!body) return fail("Dữ liệu không hợp lệ.");
  if (typeof body.expectedUpdatedAt !== "string" || !body.expectedUpdatedAt) return fail("Thiếu mốc cập nhật (expectedUpdatedAt) — hãy tải lại trang.");
  if (typeof body.active !== "boolean") return fail("Trạng thái hoạt động phải là true/false.");
  const c = common(body);
  if (!c.ok) return c;
  // ADR-0118 Đ4: khoá vắng = giữ (undefined); null = bỏ; số nguyên 1–99.
  let quickPickOrder: number | null | undefined;
  if ("quickPickOrder" in body && body.quickPickOrder !== undefined) {
    const q = body.quickPickOrder;
    if (q === null) quickPickOrder = null;
    else if (typeof q === "number" && Number.isInteger(q) && q >= CHON_NHANH_TOI_THIEU && q <= CHON_NHANH_TOI_DA) quickPickOrder = q;
    else return fail(LOI_CHON_NHANH);
  }
  let zoneCode: string | null | undefined;
  if ("zoneCode" in body && body.zoneCode !== undefined) {
    const z = body.zoneCode;
    if (z === null) zoneCode = null;
    else if (typeof z === "string" && MA_VUNG_RE.test(z)) zoneCode = z;
    else return fail("Khu vực đón không hợp lệ.");
  }
  const dd = diemDenCuaThan(body);
  if (!dd.ok) return dd;
  return {
    ok: true,
    value: {
      ...c.value, active: body.active, expectedUpdatedAt: body.expectedUpdatedAt, ...(quickPickOrder !== undefined ? { quickPickOrder } : {}), ...(zoneCode !== undefined ? { zoneCode } : {}),
      ...(dd.value !== undefined ? { diemDen: dd.value } : {}),
    },
  };
}
