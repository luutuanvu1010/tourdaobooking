// SINH bởi scripts/huong-dan-xem-lai.mjs, không sửa tay. Mỗi bài: dấu vân lúc xem lại gần nhất, kèm bản và ngày.
export interface DauVanBai { readonly neo: string; readonly chu: string; readonly ban: string; readonly ngay: string }
export const DAU_VAN: Readonly<Record<string, DauVanBai>> = {
  "kho-ve": {"neo":"75c3c59c2486deb1","chu":"c52033b04cfbba63","ban":"3.79","ngay":"2026-12-08"},
  "quet-ve": {"neo":"005472c6ff7776c7","chu":"a44eef5edc87a346","ban":"3.56","ngay":"2026-11-30"},
  "doi-chieu-ve": {"neo":"275c706ebf9a1cac","chu":"35758636a8a36847","ban":"3.96","ngay":"2026-12-11"},
  "cai-dat-ve": {"neo":"16c59374b694541b","chu":"93fdf8fe442c5d94","ban":"3.71","ngay":"2026-12-06"},
  "dich-vu-can-kiem-ve": {"neo":"c21b320e3d9dec08","chu":"12c0830b249def98","ban":"3.109","ngay":"2026-12-18"},
  "gioi-han-nhap-hoa-hong": {"neo":"874773d1ce971a62","chu":"f2fe829bae2aff80","ban":"3.71","ngay":"2026-12-06"},
  "han-muc-tra-sau": {"neo":"7362b146d2c9acbe","chu":"c33c1f8da0e63123","ban":"3.107","ngay":"2026-12-17"},
  "xem-no-tra-sau": {"neo":"c030f184ad33d802","chu":"ca2b9eeced2f7c94","ban":"3.96","ngay":"2026-12-11"},
  "giao-dien": {"neo":"b3fbc9ccdc9e616c","chu":"4dcb38e93cd87deb","ban":"3.68","ngay":"2026-12-05"},
  "phi-don": {"neo":"39c88757851bbfd3","chu":"a897e105e6084f10","ban":"3.109","ngay":"2026-12-18"},
};
