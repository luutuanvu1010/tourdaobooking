// SINH bởi scripts/huong-dan-xem-lai.mjs, không sửa tay. Mỗi bài: dấu vân lúc xem lại gần nhất, kèm bản và ngày.
export interface DauVanBai { readonly neo: string; readonly chu: string; readonly ban: string; readonly ngay: string }
export const DAU_VAN: Readonly<Record<string, DauVanBai>> = {
  "kho-ve": {"neo":"75c3c59c2486deb1","chu":"c52033b04cfbba63","ban":"3.79","ngay":"2026-12-08"},
  "quet-ve": {"neo":"005472c6ff7776c7","chu":"a44eef5edc87a346","ban":"3.56","ngay":"2026-11-30"},
  "doi-chieu-ve": {"neo":"8f911ffb8dfb2c5b","chu":"cb8ed58389fe3a22","ban":"3.79","ngay":"2026-12-08"},
  "cai-dat-ve": {"neo":"16c59374b694541b","chu":"93fdf8fe442c5d94","ban":"3.71","ngay":"2026-12-06"},
  "dich-vu-can-kiem-ve": {"neo":"810772e5a4033ee3","chu":"12c0830b249def98","ban":"3.80","ngay":"2026-12-08"},
  "gioi-han-nhap-hoa-hong": {"neo":"874773d1ce971a62","chu":"f2fe829bae2aff80","ban":"3.71","ngay":"2026-12-06"},
  "han-muc-tra-sau": {"neo":"7b84ffb4fe51903d","chu":"39ddc9864f9bd73e","ban":"3.71","ngay":"2026-12-06"},
  "xem-no-tra-sau": {"neo":"afb2a8372769575f","chu":"87acc817cf3c3645","ban":"3.71","ngay":"2026-12-06"},
  "giao-dien": {"neo":"b3fbc9ccdc9e616c","chu":"4dcb38e93cd87deb","ban":"3.68","ngay":"2026-12-05"},
  "phi-don": {"neo":"2e07e994476cdde4","chu":"19bd88ff8bec3e67","ban":"3.53","ngay":"2026-11-30"},
};
