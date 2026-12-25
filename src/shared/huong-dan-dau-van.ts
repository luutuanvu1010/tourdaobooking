// SINH bởi scripts/huong-dan-xem-lai.mjs, không sửa tay. Mỗi bài: dấu vân lúc xem lại gần nhất, kèm bản và ngày.
export interface DauVanBai { readonly neo: string; readonly chu: string; readonly ban: string; readonly ngay: string }
export const DAU_VAN: Readonly<Record<string, DauVanBai>> = {
  "kho-ve": {"neo":"6aae598b494690e3","chu":"1da1007033929169","ban":"3.119","ngay":"2026-12-25"},
  "quet-ve": {"neo":"59abd7250a723782","chu":"02401059b16c8e5c","ban":"3.119","ngay":"2026-12-25"},
  "doi-chieu-ve": {"neo":"a672d957f7d182d5","chu":"35758636a8a36847","ban":"3.119","ngay":"2026-12-25"},
  "cai-dat-ve": {"neo":"16c59374b694541b","chu":"93fdf8fe442c5d94","ban":"3.71","ngay":"2026-12-06"},
  "dich-vu-can-kiem-ve": {"neo":"f69b9bdabcc42058","chu":"12c0830b249def98","ban":"3.96","ngay":"2026-12-11"},
  "gioi-han-nhap-hoa-hong": {"neo":"874773d1ce971a62","chu":"f2fe829bae2aff80","ban":"3.71","ngay":"2026-12-06"},
  "han-muc-tra-sau": {"neo":"e270fa4c53371ee1","chu":"05edb23917841bd5","ban":"3.119","ngay":"2026-12-25"},
  "xem-no-tra-sau": {"neo":"c030f184ad33d802","chu":"ca2b9eeced2f7c94","ban":"3.96","ngay":"2026-12-11"},
  "giao-dien": {"neo":"b3fbc9ccdc9e616c","chu":"9763d3676bc77d3c","ban":"3.116","ngay":"2026-12-22"},
  "phi-don": {"neo":"3f60381494f2a932","chu":"8e892fad1d1818af","ban":"3.116","ngay":"2026-12-22"},
};
