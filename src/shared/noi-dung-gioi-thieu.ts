// «Nội dung trang giới thiệu» (ADR-0262; đặc tả docs/superpowers/specs/2026-12-10-tu-sua-chu-trang-gioi-thieu.md): mười bốn ô Quản trị hệ thống tự sửa trong Nền tảng.
// MỘT nguồn cho: tên và trần từng ô (máy chủ kiểm, migration 0232 lấy CHECK theo TRAN — bài kiểm so hai bên), bản gieo (= chữ đang chạy trước ADR-0262), và cách ghép ra chữ trên trang.
// Mức chiết khấu là MỘT ô số; máy tự ghép vào ba chỗ (tiêu đề, ô số thứ ba, thẻ chiết khấu) nên ba chỗ không bao giờ lệch nhau.
// Mười bốn ô này nằm NGOÀI luật từ ngữ (bảng chữ đã loại, ADR-0130): máy chỉ kiểm độ dài, ô trống, số điện thoại và email (ADR-0262 câu 2).
// Thuần: không I/O, dùng ở cả máy chủ và web/.

export interface NoiDungGioiThieu {
  tieuDeTruoc: string;
  tieuDeSau: string;
  moTa: string;
  diem1: string;
  diem2: string;
  diem3: string;
  chietKhau: number;
  so1: string;
  nhan1: string;
  so2: string;
  nhan2: string;
  nhan3: string;
  so4: string;
  nhan4: string;
}
export type OChu = Exclude<keyof NoiDungGioiThieu, "chietKhau">;

/** Trần độ dài, đếm theo ký tự sau chuẩn hoá NFC. `tieuDe` là trần của phần trước + phần sau cộng lại. */
export const TRAN = { tieuDe: 70, moTa: 240, diem: 45, so: 9, nhan: 50 } as const;

/** Mười bốn ô theo thứ tự hiện trên khối; `cot` = tên cột ở bảng dk_intro_content. */
export const O_NOI_DUNG: readonly { khoa: keyof NoiDungGioiThieu; cot: string; nhan: string; batBuoc: boolean; tran: number }[] = [
  { khoa: "tieuDeTruoc", cot: "title_before", nhan: "Tiêu đề, phần trước mức chiết khấu", batBuoc: true, tran: TRAN.tieuDe },
  { khoa: "chietKhau", cot: "discount_max_percent", nhan: "Mức chiết khấu tối đa (%)", batBuoc: true, tran: 3 },
  { khoa: "tieuDeSau", cot: "title_after", nhan: "Tiêu đề, phần sau mức chiết khấu", batBuoc: false, tran: TRAN.tieuDe },
  { khoa: "moTa", cot: "description", nhan: "Đoạn mô tả đầu trang", batBuoc: true, tran: TRAN.moTa },
  { khoa: "diem1", cot: "highlight_1", nhan: "Điểm nổi 1", batBuoc: false, tran: TRAN.diem },
  { khoa: "diem2", cot: "highlight_2", nhan: "Điểm nổi 2", batBuoc: false, tran: TRAN.diem },
  { khoa: "diem3", cot: "highlight_3", nhan: "Điểm nổi 3", batBuoc: false, tran: TRAN.diem },
  { khoa: "so1", cot: "stat_1_value", nhan: "Ô số 1, con số", batBuoc: true, tran: TRAN.so },
  { khoa: "nhan1", cot: "stat_1_label", nhan: "Ô số 1, chữ dưới số", batBuoc: true, tran: TRAN.nhan },
  { khoa: "so2", cot: "stat_2_value", nhan: "Ô số 2, con số", batBuoc: true, tran: TRAN.so },
  { khoa: "nhan2", cot: "stat_2_label", nhan: "Ô số 2, chữ dưới số", batBuoc: true, tran: TRAN.nhan },
  { khoa: "nhan3", cot: "stat_3_label", nhan: "Ô số 3, chữ dưới mức chiết khấu", batBuoc: true, tran: TRAN.nhan },
  { khoa: "so4", cot: "stat_4_value", nhan: "Ô số 4, con số", batBuoc: true, tran: TRAN.so },
  { khoa: "nhan4", cot: "stat_4_label", nhan: "Ô số 4, chữ dưới số", batBuoc: true, tran: TRAN.nhan },
];

/** Bản gieo = đúng chữ trang /dang-ky đang chạy trước ADR-0262 (migration 0232 gieo cùng giá trị; bài kiểm so hai bên). */
export const NOI_DUNG_GOC: NoiDungGioiThieu = {
  tieuDeTruoc: "Bán vé, tour đảo Nha Trang. Nhận chiết khấu",
  tieuDeSau: ".",
  moTa: "Dành cho hướng dẫn viên, cộng tác viên, lễ tân khách sạn và tài xế. Đặt vé Sun World, Vinpearl, VinWonders và tour đảo cho khách ngay trên điện thoại — vé cấp tự động, chiết khấu cao nhất thị trường.",
  diem1: "Miễn phí đăng ký",
  diem2: "Có vé ngay",
  diem3: "Đối tác toàn quốc của Vinpearl, Sun Group",
  chietKhau: 10,
  so1: "2022",
  nhan1: "Năm bắt đầu hoạt động",
  so2: "150+ tỷ",
  nhan2: "Doanh thu mỗi năm",
  nhan3: "Chiết khấu vé Sun World, Vinpearl, VinWonders",
  so4: "300+",
  nhan4: "Đối tác doanh nghiệp và không ngừng tăng",
};

const doDai = (s: string): number => [...s].length;
const DIEU_KHIEN = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
// Số điện thoại Việt Nam: 0… hoặc +84/84… rồi 8–10 chữ số (cho phép tối đa hai ký tự dấu cách, chấm, gạch, chấm giữa, ngoặc giữa các số); tổng đài 1800/1900. Không bắt đầu ngay sau một chữ số (kể cả «1.000.000.000»).
const SO_DIEN_THOAI = /(?<!\d[\s.\-·()]{0,2})(?:(?:\+?84|0)(?:[\s.\-·()]{0,2}\d){8,10}|1[89]00(?:[\s.\-·()]{0,2}\d){4,6})(?![\s.\-·()]{0,2}\d)/;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;

/** Chữ có số điện thoại hoặc email: hai thứ này sửa ở Danh bạ (hồ sơ công ty), không gõ vào chữ quảng cáo. */
export const coLienHe = (s: string): boolean => SO_DIEN_THOAI.test(s) || EMAIL.test(s);

export type KetQuaKiem = { ok: true; noiDung: NoiDungGioiThieu } | { ok: false; loi: Partial<Record<keyof NoiDungGioiThieu, string>>; message: string };

/** Kiểm thân lệnh lưu: đúng mười bốn khoá, chữ chuẩn hoá NFC và bỏ khoảng trắng hai đầu. Lỗi trả theo từng ô để trang báo ngay dưới ô đó. */
export function kiemNoiDung(raw: unknown): KetQuaKiem {
  const khoa = O_NOI_DUNG.map((o) => o.khoa as string);
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || Object.keys(raw).some((k) => !khoa.includes(k))) return { ok: false, loi: {}, message: "Yêu cầu không hợp lệ." };
  const r = raw as Record<string, unknown>;
  const loi: Partial<Record<keyof NoiDungGioiThieu, string>> = {};
  const nd: Record<string, string | number> = {};
  for (const o of O_NOI_DUNG) {
    const v = r[o.khoa];
    if (o.khoa === "chietKhau") {
      if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 100) loi.chietKhau = "Nhập số nguyên từ 1 đến 100.";
      else nd.chietKhau = v;
      continue;
    }
    if (typeof v !== "string") { loi[o.khoa] = "Yêu cầu không hợp lệ."; continue; }
    const s = v.normalize("NFC").trim();
    if (DIEU_KHIEN.test(s)) loi[o.khoa] = "Không xuống dòng, không dùng ký tự đặc biệt.";
    else if (o.batBuoc && !s) loi[o.khoa] = "Ô này không được để trống.";
    else if (doDai(s) > o.tran) loi[o.khoa] = `Tối đa ${o.tran} ký tự (đang ${doDai(s)}).`;
    else if (coLienHe(s)) loi[o.khoa] = "Không ghi số điện thoại hay email ở đây. Hotline và email sửa ở Danh bạ, hồ sơ công ty.";
    nd[o.khoa] = s;
  }
  if (!loi.tieuDeTruoc && !loi.tieuDeSau && typeof nd.tieuDeTruoc === "string" && typeof nd.tieuDeSau === "string") {
    const tong = doDai(nd.tieuDeTruoc) + doDai(nd.tieuDeSau);
    if (tong > TRAN.tieuDe) loi.tieuDeTruoc = `Hai phần của tiêu đề cộng lại tối đa ${TRAN.tieuDe} ký tự (đang ${tong}).`;
  }
  if (Object.keys(loi).length) return { ok: false, loi, message: "Có ô chưa đúng. Sửa các ô được đánh dấu rồi lưu lại." };
  return { ok: true, noiDung: nd as unknown as NoiDungGioiThieu };
}

/** Tên các ô khác nhau giữa hai bản (cho nhật ký: chỉ tên ô, không chép chữ). */
export const oDaDoi = (cu: NoiDungGioiThieu, moi: NoiDungGioiThieu): string[] => O_NOI_DUNG.filter((o) => cu[o.khoa] !== moi[o.khoa]).map((o) => o.nhan);

export interface GioiThieuDaGhep {
  /** [phần trước kèm dấu cách, phần tô màu, phần sau]. */
  tieuDe: [string, string, string];
  moTa: string;
  diem: string[];
  conSo: { so: string; chu: string }[];
  moTaTheChietKhau: string;
}

/** Ghép mười bốn ô ra chữ trên trang. Phần sau tiêu đề bắt đầu bằng chữ hoặc số thì máy chèn dấu cách; bắt đầu bằng dấu câu thì không. */
export function ghepGioiThieu(n: NoiDungGioiThieu): GioiThieuDaGhep {
  const sau = n.tieuDeSau && /^[\p{L}\p{N}]/u.test(n.tieuDeSau) ? ` ${n.tieuDeSau}` : n.tieuDeSau;
  return {
    tieuDe: [`${n.tieuDeTruoc} `, `đến ${n.chietKhau}%`, sau],
    moTa: n.moTa,
    diem: [n.diem1, n.diem2, n.diem3].filter(Boolean),
    conSo: [
      { so: n.so1, chu: n.nhan1 },
      { so: n.so2, chu: n.nhan2 },
      { so: `Đến ${n.chietKhau}%`, chu: n.nhan3 },
      { so: n.so4, chu: n.nhan4 },
    ],
    moTaTheChietKhau: `Vé Sun World, Vinpearl, VinWonders chiết khấu đến ${n.chietKhau}%, cùng hoa hồng tour hấp dẫn. Hoa hồng của từng đơn ghi rõ trên Nền tảng.`,
  };
}
