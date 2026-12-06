// SINH bởi scripts/huong-dan-xem-lai.mjs, không sửa tay. Mỗi bài: dấu vân lúc xem lại gần nhất, kèm bản và ngày.
export interface DauVanBai { readonly neo: string; readonly chu: string; readonly ban: string; readonly ngay: string }
export const DAU_VAN: Readonly<Record<string, DauVanBai>> = {
  "kho-ve": {"neo":"acf5225cb98c719d","chu":"56110eb7bdca2d3b","ban":"3.72","ngay":"2026-12-06"},
  "quet-ve": {"neo":"005472c6ff7776c7","chu":"a44eef5edc87a346","ban":"3.56","ngay":"2026-11-30"},
  "doi-chieu-ve": {"neo":"14e78117a62f549f","chu":"15a8a5c93d2a66d8","ban":"3.72","ngay":"2026-12-06"},
  "cai-dat-ve": {"neo":"6b10e333080611e0","chu":"93fdf8fe442c5d94","ban":"3.53","ngay":"2026-11-30"},
  "dich-vu-can-kiem-ve": {"neo":"4d00dbccf3639d6b","chu":"95d09feff495a2a0","ban":"3.69","ngay":"2026-12-05"},
  "gioi-han-nhap-hoa-hong": {"neo":"9e56bee20378a347","chu":"f2fe829bae2aff80","ban":"3.46","ngay":"2026-11-25"},
  "han-muc-tra-sau": {"neo":"c4dc15252d1cf0f6","chu":"e1ce3060c41a683e","ban":"3.60","ngay":"2026-12-01"},
  "xem-no-tra-sau": {"neo":"e2d1bf42302398af","chu":"87acc817cf3c3645","ban":"3.46","ngay":"2026-11-25"},
  "giao-dien": {"neo":"b3fbc9ccdc9e616c","chu":"4dcb38e93cd87deb","ban":"3.68","ngay":"2026-12-05"},
  "phi-don": {"neo":"2e07e994476cdde4","chu":"19bd88ff8bec3e67","ban":"3.53","ngay":"2026-11-30"},
};
