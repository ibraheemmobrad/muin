// يسجّل الحضور والإجازات نفسه في «الطلاب» (انظر ext.ts): «الطلاب» لا يستدعيه، وهو يستعمل «الطلاب».
import * as A from './att';
import { hols, setHols } from './hol';
import { Ext } from './ext';
import { AttCard, registerAttScreens } from './att-ui';
import * as S from './state';

Ext.att = {
  forget: A.forget,
  left() {
    const L = A.afterClass() ? A.leftOn(S.today()) : [],
      late = A.lateDays();
    return { today: L.length, names: L.length ? A.names(L) : '', late: late.length, miss: A.misses().length };
  },
  hols,
  setHols,
  mod: A as unknown as Record<string, unknown>
};

Ext.attCard = AttCard;
registerAttScreens();
