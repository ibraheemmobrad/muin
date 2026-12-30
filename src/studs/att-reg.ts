// يسجّل الحضور والإجازات نفسه في «الطلاب» (انظر ext.tsx): «الطلاب» لا يستدعيه، وهو يستعمل «الطلاب».
import * as A from './att';
import { AttHead, MissHead, StudAtt, UAtt, UMiss, day } from './att-ui';
import { hols, setHols } from './hol';
import { Ext } from './ext';
import * as S from './state';

Ext.att = {
  AttHead,
  MissHead,
  UAtt,
  UMiss,
  StudAtt,
  forget: A.forget,
  left() {
    const L = A.afterClass() ? A.leftOn(S.today()) : [],
      late = A.lateDays();
    return { today: L.length, names: L.length ? A.names(L) : '', late: late.length, miss: A.misses().length };
  },
  open(past) {
    day.iso = past ? A.lateDays()[0] || '' : '';
    App.go('u-att');
    S.bump();
  },
  hols,
  setHols,
  mod: A as unknown as Record<string, unknown>
};
