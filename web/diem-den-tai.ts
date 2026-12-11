// Tải danh sách «Điểm đến» (`GET /api/diem-den`, cổng nhân viên — ADR-0253 Đ1.6) MỘT lần mỗi trang. Lỗi ⇒ [] (mọi ô ẩn như khi chỉ có một điểm đến; máy chủ vẫn dùng mặc định).
import type { DiemDenDto, DiemDenListResponse } from "../src/shared/contracts";
import { api } from "./api";

let dsP: Promise<DiemDenDto[]> | null = null;
export const layDiemDen = (): Promise<DiemDenDto[]> => (dsP ??= api<DiemDenListResponse>("/api/diem-den").then((r) => r.diemDen, () => []));
