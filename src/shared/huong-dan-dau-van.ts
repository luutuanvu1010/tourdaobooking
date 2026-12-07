// SINH bởi scripts/huong-dan-xem-lai.mjs, không sửa tay. Mỗi bài: dấu vân lúc xem lại gần nhất, kèm bản và ngày.
export interface DauVanBai { readonly neo: string; readonly chu: string; readonly ban: string; readonly ngay: string }
export const DAU_VAN: Readonly<Record<string, DauVanBai>> = {
  "kho-ve": {"neo":"cb245c363f7f600d","chu":"2e0b82849f94bff5","ban":"3.72","ngay":"2026-12-07"},
  "quet-ve": {"neo":"005472c6ff7776c7","chu":"a44eef5edc87a346","ban":"3.56","ngay":"2026-11-30"},
  "doi-chieu-ve": {"neo":"552f365b5d67e4e9","chu":"5074bf88967f4b2c","ban":"3.72","ngay":"2026-12-07"},
  "cai-dat-ve": {"neo":"16c59374b694541b","chu":"93fdf8fe442c5d94","ban":"3.71","ngay":"2026-12-06"},
  "dich-vu-can-kiem-ve": {"neo":"3752aee4f44a6fe4","chu":"12c0830b249def98","ban":"3.74","ngay":"2026-12-07"},
  "gioi-han-nhap-hoa-hong": {"neo":"874773d1ce971a62","chu":"f2fe829bae2aff80","ban":"3.71","ngay":"2026-12-06"},
  "han-muc-tra-sau": {"neo":"7b84ffb4fe51903d","chu":"39ddc9864f9bd73e","ban":"3.71","ngay":"2026-12-06"},
  "xem-no-tra-sau": {"neo":"afb2a8372769575f","chu":"87acc817cf3c3645","ban":"3.71","ngay":"2026-12-06"},
  "giao-dien": {"neo":"b3fbc9ccdc9e616c","chu":"4dcb38e93cd87deb","ban":"3.68","ngay":"2026-12-05"},
  "phi-don": {"neo":"2e07e994476cdde4","chu":"19bd88ff8bec3e67","ban":"3.53","ngay":"2026-11-30"},
};
