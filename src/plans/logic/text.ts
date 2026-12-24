// خانات الخطة ونصها: ما يُكتب في كل خانة، والصف مقروءًا، والخطة كلها رسالة نصية
import { AR as A } from '../../lib/ar.ts';
import { DAYS } from '../../lib/date.ts';
import { D, amountTxt, rangeTxt } from '../core/mushaf.ts';
import { levelTitle } from '../core/place.ts';
import type { Cell, Col, Plan, Row } from '../model.ts';
import { dateTxt } from './dates.ts';
import { doneN, rowDates, rowOf } from './start.ts';

/** اسم العمود إن لم يسمّه المعلّم */
const COLN: Record<string, string> = {
  num: 'رقم الدرس',
  from: 'من',
  to: 'إلى',
  range: 'المقطع',
  amount: 'المقدار',
  pct: 'الإنجاز',
  date: 'التاريخ',
  day: 'اليوم',
  text: 'الملاحظات',
  check: 'تم',
  q: 'النص'
};
const KN: Record<string, string> = { rev: 'مراجعة', test: 'اختبار' };
const colName = (c: Pick<Col, 't' | 'name'>) => c.name || COLN[c.t];
function pctTxt(v: number, st?: Plan['look']) {
  const dec = st && st.pct === 'int' ? 0 : 2;
  const t = dec ? (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, '') : String(Math.round(v));
  return st && st.digits === 'en' ? t + '%' : A(t).replace('.', '٫') + '٪';
}
/** وحدة المقدار في الخطة: «line» إن كان الحفظ بالأسطر، فيُكتب المقدار أسطرًا لا صفحات */
const amtUnit = (plan: Plan) =>
  plan.gen && (plan.gen.type === 'amount' || plan.gen.type === 'combo') && plan.gen.unit === 'line'
    ? 'line'
    : undefined;
/** ما جُمع مع كل صف من دروس فاتت الطالب: «ومعه الدرس ٣: من … إلى …»، برقم الصف بين التي تأخذ يومًا */
function joined(p: Plan): Map<number, string> {
  const out = new Map<number, string>(),
    W = p.sched && Array.isArray(p.sched.with) ? p.sched.with : [];
  if (!W.length) return out;
  const R = (p.rows || []).filter(r => !r.head),
    by = new Map<number, string[]>();
  for (const w of W) {
    if (!w || !Number.isInteger(w.i) || !Number.isInteger(w.to)) continue;
    const i = rowOf(p, w.i, w.a),
      to = rowOf(p, w.to, w.toA),
      r = R[i];
    if (!r || !R[to] || i === to) continue;
    const n = R.slice(0, i + 1).filter(x => !x.k).length,
      rg = r.a != null && r.b != null ? rangeTxt(r.a, r.b, p.look || {}) : null;
    by.set(to, [
      ...(by.get(to) || []),
      'الدرس ' +
        D(n, p.look || {}) +
        (rg ? ': ' + (rg[0] === rg[1] ? 'سورة ' + rg[0] : 'من ' + rg[0] + ' إلى ' + rg[1]) : '')
    ]);
  }
  by.forEach((L, to) => out.set(to, 'ومعه ' + L.join('، و')));
  return out;
}
/** عمود الملاحظات الظاهر: يُكتب فيه ما جُمع مع الدرس */
const noteCol = (p: Plan) => p.cols.find(c => c.id === 'x' && c.t === 'text' && !c.hide);
/** يحسب الخانات كلها: الترقيم والإنجاز والتواريخ، والنص الذي كتبه المعلّم يغلب الحساب */
function cells(plan: Plan): Cell[] {
  const st = plan.look || {},
    cols = plan.cols,
    rows = plan.rows || [],
    tot = rows.filter(r => !r.head).length,
    /* صفوف المراجعة والاختبار تأخذ يومًا ولا تُحسب درسًا: الترقيم والإنجاز للدروس وحدها */
    totL = rows.filter(r => !r.head && !r.k).length,
    ev = (plan.ms && +plan.ms.every!) || 0;
  const dates = rowDates(plan, tot),
    done = doneN(plan),
    J = joined(plan),
    nc = J.size ? noteCol(plan) : undefined;
  let i = 0,
    li = 0;
  return rows.map(r => {
    if (r.head) return { head: r.head };
    const idx = i++,
      k = r.k === 'rev' || r.k === 'test' ? r.k : '',
      lx = k ? -1 : li++,
      out: Cell = {};
    const auto = (c: Col) => {
      switch (c.t) {
        case 'num':
          return k ? (r.full ? 'قراءة' : KN[k]) : D(lx + 1, st);
        case 'from':
          return r.a != null ? rangeTxt(r.a, r.b!, st)[0] : '';
        case 'to':
          return r.b != null ? rangeTxt(r.a!, r.b, st)[1] : '';
        case 'range': {
          if (r.a == null) return '';
          const [f, t] = rangeTxt(r.a, r.b!, st);
          return f === t ? f : f + ' – ' + t;
        }
        case 'amount':
          return r.a != null ? amountTxt(r.a, r.b!, amtUnit(plan)) : '';
        case 'pct': {
          if (k) return '';
          const m = r.m != null ? r.m : ev > 0 && ((lx + 1) % ev === 0 || lx + 1 === totL);
          return m && totL ? pctTxt((100 * (lx + 1)) / totL, st) : '';
        }
        case 'date':
          return idx < done ? 'مُنجز' : dates[idx] ? dateTxt(dates[idx], plan.sched) : '';
        case 'day':
          return dates[idx] ? DAYS[dates[idx].getDay()] : '';
        default:
          return '';
      }
    };
    cols.forEach(c => {
      const v = r.c && r.c[c.id];
      out[c.id] = v != null && v !== '' ? String(v) : auto(c);
    });
    if (nc && J.has(idx)) out.x = [out.x, J.get(idx)].filter(Boolean).join('، ');
    if (r.qf) out._q = 1;
    if (k) {
      out._k = k;
      out._t = r.t || KN[k];
    }
    return out;
  });
}
/** الصف i مقروءًا: «الدرس ٣: من عبس إلى المطففين ٦، الإنجاز ٢٠٪». C خانات الخطة كلها */
function rowTextOf(p: Plan, i: number, C: Cell[]) {
  const r: Row | undefined = p.rows[i],
    c = C[i];
  if (!r) return '';
  if (r.head) return 'عنوان فاصل: ' + r.head;
  const cols = p.cols,
    num = cols.find(x => x.t === 'num' && !x.hide),
    fr = cols.find(x => x.t === 'from'),
    to = cols.find(x => x.t === 'to');
  const bits: string[] = [];
  if (fr && to && (c[fr.id] || c[to.id]))
    bits.push(
      c[fr.id] && c[fr.id] === c[to.id]
        ? 'سورة ' + c[fr.id]
        : 'من ' + (c[fr.id] || '(فارغ)') + ' إلى ' + (c[to.id] || '(فارغ)')
    );
  cols.forEach(col => {
    if (col === num || col === fr || col === to || col.hide) return;
    const v = c[col.id];
    if (!v) return;
    bits.push(col.t === 'pct' ? 'الإنجاز ' + v : col.t === 'range' ? String(v) : colName(col) + ': ' + v);
  });
  const lead = r.k
    ? r.t || (r.k === 'rev' ? 'مراجعة' : 'اختبار')
    : num && c[num.id]
      ? 'الدرس ' + c[num.id]
      : 'الصف ' + A(i + 1);
  const J = joined(p);
  if (J.size && !noteCol(p)) {
    const w = J.get(p.rows.slice(0, i).filter(x => !x.head).length);
    if (w) bits.push(w);
  }
  return lead + ': ' + (bits.join('، ') || 'فارغ');
}
/** الخطة كلها نصًا يُرسل */
function plainText(p: Plan) {
  const C = cells(p),
    cols = p.cols.filter(c => !c.hide),
    L: string[] = [];
  const sub = p.sub != null && p.sub !== '' ? p.sub : p.label || '';
  L.push('*' + ((p.title || '').trim() || 'خطة') + '*');
  if (p.level) L.push(levelTitle(p.level));
  if (sub) L.push(sub);
  (p.info || []).forEach(x => {
    if (x && x.k && (x.v || '').trim()) L.push(x.k + ': ' + x.v.trim());
  });
  L.push('');
  const num = cols.find(c => c.t === 'num'),
    fr = cols.find(c => c.t === 'from'),
    to = cols.find(c => c.t === 'to');
  C.forEach(c => {
    if (c.head) {
      L.push('');
      L.push('*' + c.head + '*');
      return;
    }
    const bits: string[] = [],
      /* اختبار الحزب أو السورة: مداه في اسمه */
      named = c._k === 'test' && c._t !== 'اختبار';
    const lead = c._k ? '• ' + c._t + ' ' : num && c[num.id] ? c[num.id] + ') ' : '';
    if (fr && to && (c[fr.id] || c[to.id]) && !named)
      bits.push(c[fr.id] === c[to.id] ? String(c[fr.id]) : 'من ' + (c[fr.id] || '…') + ' إلى ' + (c[to.id] || '…'));
    cols.forEach(col => {
      if (col === num || col === fr || col === to) return;
      if (c._k && (col.t === 'pct' || (named && col.t === 'range'))) return;
      const v = c[col.id];
      if (!v) return;
      bits.push(col.t === 'range' ? String(v) : col.t === 'pct' ? 'الإنجاز ' + v : colName(col) + ': ' + v);
    });
    if (bits.length || lead) L.push((lead + bits.join(' — ')).trim());
  });
  if (p.foot) L.push('', p.foot);
  return L.join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export { joined, COLN, KN, colName, pctTxt, amtUnit, cells, rowTextOf, plainText };
