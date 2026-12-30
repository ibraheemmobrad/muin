// سجلّ المخطط وفاحص السلامة (للقراءة فقط).
// يصف جداول التطبيق وعلاقاتها كما هي اليوم في المخزن (لا نقل ولا تغيير في المفاتيح)، ثم يفحص بيانات المعلّم:
// أي سجل يشير إلى طالب أو خطة أو فرع لم يعد موجودًا؟ أي معرّف تكرر؟ أي اسمين تطابقا؟
// ملف واحد بلا استيراد، ليُفحص في node مباشرة.

export interface TableDef {
  id: string;
  /** كما يُقال للمعلّم */
  name: string;
  /** القسم الكاتب */
  part: string;
  /** مفتاح التخزين الذي فيه */
  key: string;
}
export interface RelDef {
  /** من أين: جدول.حقل */
  from: string;
  field: string;
  /** إلى أين: جداول (الأول هو المقصود، وغيره يُقبل أيضًا، كالمؤرشفين) */
  to: string[];
  /** وصف للمعلّم: «حضور يوم» */
  what: string;
  /** فارغ مسموح (لا يُعدّ خللًا) */
  optional: boolean;
  /** إن كان الفارغ يستحق التنبيه (لا الخطأ): كطالب سرد بلا ربط */
  noteEmpty?: string;
}
export interface Issue {
  level: 'error' | 'note';
  table: string;
  text: string;
}
export interface Report {
  tables: Array<{ id: string; name: string; count: number }>;
  /** مفاتيح لا بيانات فيها (تثبيت جديد أو قسم لم يُستعمل) */
  empty: string[];
  issues: Issue[];
}
type Row = Record<string, unknown> & { _label: string };
type Rows = Map<string, Row[]>;

export const TABLES: TableDef[] = [
  { id: 'students', name: 'الطلاب', part: 'students', key: 'muin-studs' },
  { id: 'archived', name: 'المؤرشفون', part: 'students', key: 'muin-studs' },
  { id: 'groups', name: 'مجموعات الطلاب', part: 'students', key: 'muin-studs' },
  { id: 'assignments', name: 'إسنادات الخطط', part: 'students', key: 'muin-studs' },
  { id: 'plans', name: 'الخطط', part: 'plans', key: 'muin-plans' },
  { id: 'folders', name: 'فروع المناهج', part: 'curriculum', key: 'muin-curr' },
  { id: 'levels', name: 'المستويات', part: 'curriculum', key: 'muin-curr' },
  { id: 'attendance', name: 'الحضور والغياب', part: 'attendance', key: 'muin-att' },
  { id: 'missed', name: 'الدروس الفائتة', part: 'attendance', key: 'muin-att' },
  { id: 'sard', name: 'مجالس السرد', part: 'sard', key: 'muin-sard' },
  { id: 'maqraa_members', name: 'أعضاء المقرأة', part: 'maqraa', key: 'muin-maqraa' },
  { id: 'maqraa_families', name: 'أسر المقرأة', part: 'maqraa', key: 'muin-maqraa' }
];

const STUD = ['students', 'archived'];
export const RELATIONS: RelDef[] = [
  { from: 'students', field: 'grp', to: ['groups'], what: 'مجموعة الطالب', optional: true },
  { from: 'assignments', field: 'sid', to: STUD, what: 'طالب الإسناد', optional: false },
  { from: 'assignments', field: 'pid', to: ['plans'], what: 'خطة الإسناد', optional: true },
  { from: 'assignments', field: 'own', to: ['plans'], what: 'نسخة الطالب الخاصة من الخطة', optional: true },
  { from: 'assignments', field: 'prev', to: ['assignments'], what: 'الإسناد السابق', optional: true },
  { from: 'attendance', field: 'sid', to: STUD, what: 'طالب الحضور', optional: false },
  { from: 'missed', field: 'sid', to: STUD, what: 'طالب الدرس الفائت', optional: false },
  { from: 'missed', field: 'aid', to: ['assignments'], what: 'إسناد الدرس الفائت', optional: true },
  {
    from: 'sard',
    field: 'sid',
    to: STUD,
    what: 'طالب مجلس السرد',
    optional: true,
    noteEmpty: 'غير مربوط بقائمة الطلاب (يُعرف باسمه فقط)'
  },
  {
    from: 'maqraa_members',
    field: 'sid',
    to: STUD,
    what: 'طالب عضو المقرأة',
    optional: true,
    noteEmpty: 'غير مربوط بقائمة الطلاب (يُعرف باسمه فقط)'
  },
  {
    from: 'maqraa_families',
    field: 'sid',
    to: STUD,
    what: 'طالب أسرة المقرأة',
    optional: true,
    noteEmpty: 'غير مربوط بقائمة الطلاب (يُعرف باسمه فقط)'
  },
  { from: 'folders', field: 'lv', to: ['levels'], what: 'مستوى الفرع', optional: true }
];

/** نفس ما تعتمده الأقسام لمقارنة الأسماء: بلا تشكيل ولا تطويل، وهمزات الألف واحدة */
export const nameKey = (s: string) =>
  String(s || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const row = (label: string, o: Record<string, unknown>): Row => ({ ...o, _label: label || '(بلا اسم)' });

/** يحوّل ما في المخزن إلى صفوف الجداول. read(key) يعيد القيمة بعد JSON.parse، أو null إن غابت */
export function rowsOf(read: (key: string) => unknown): { rows: Rows; empty: string[] } {
  const rows: Rows = new Map(TABLES.map(t => [t.id, []]));
  const empty: string[] = [];
  const put = (id: string, r: Row) => rows.get(id)!.push(r);
  const seen = new Set<string>();
  const get = (key: string) => {
    const v = read(key);
    if (v == null && !seen.has(key)) empty.push(key);
    seen.add(key);
    return isObj(v) ? v : null;
  };

  const st = get('muin-studs');
  if (st) {
    for (const s of arr(st.list).filter(isObj)) put('students', row(str(s.name), { id: str(s.id), grp: str(s.grp) }));
    for (const g of arr(st.groups).filter(isObj)) put('groups', row(str(g.name), { id: str(g.id) }));
    for (const a of arr(st.asg).filter(isObj)) {
      put(
        'assignments',
        row(str(a.name), {
          id: str(a.id),
          sid: str(a.sid),
          pid: a.pid == null ? '' : str(a.pid),
          own: a.own == null ? '' : str(a.own),
          prev: a.prev == null ? '' : str(a.prev)
        })
      );
    }
    for (const x of arr(st.arch).filter(isObj)) {
      const s = isObj(x.s) ? x.s : {};
      put('archived', row(str(s.name), { id: str(s.id) }));
      for (const a of arr(x.asg).filter(isObj))
        put(
          'assignments',
          row(str(a.name) + ' (مؤرشف)', {
            id: str(a.id),
            sid: str(a.sid),
            pid: a.pid == null ? '' : str(a.pid),
            own: a.own == null ? '' : str(a.own),
            prev: a.prev == null ? '' : str(a.prev)
          })
        );
    }
  }
  const pl = get('muin-plans');
  if (pl) for (const p of arr(pl.list).filter(isObj)) put('plans', row(str(p.name) || str(p.title), { id: str(p.id) }));

  const cu = get('muin-curr');
  if (cu) {
    const f = isObj(cu.f) ? cu.f : {};
    for (const [id, v] of Object.entries(f)) {
      if (!isObj(v)) continue;
      put('folders', row(str(v.name), { id: str(v.id) || id, lv: str(v.lv), items: arr(v.items) }));
    }
    for (const l of arr(cu.lad).filter(isObj))
      for (const lv of arr(l.levels).filter(isObj)) put('levels', row(str(lv.name), { id: str(lv.id) }));
  }
  const at = get('muin-att');
  if (at) {
    for (const [day, m] of Object.entries(isObj(at.days) ? at.days : {}))
      if (isObj(m)) for (const sid of Object.keys(m)) put('attendance', row(day, { id: day + '|' + sid, sid, day }));
    for (const m of arr(at.miss).filter(isObj))
      put(
        'missed',
        row(str(m.d), { id: str(m.aid) + '|' + str(m.d) + '|' + str(m.i), sid: str(m.sid), aid: str(m.aid) })
      );
  }
  const sd = get('muin-sard');
  if (sd)
    for (const s of arr(sd.students).filter(isObj)) put('sard', row(str(s.name), { id: str(s.id), sid: str(s.sid) }));
  const mq = get('muin-maqraa');
  if (mq) {
    for (const g of arr(mq.groups).filter(isObj))
      for (const m of arr(g.members).filter(isObj))
        put(
          'maqraa_members',
          row(str(m.name) + ' في «' + str(g.name) + '»', { id: str(g.id) + '|' + str(m.id), sid: str(m.sid) })
        );
    for (const f of arr(mq.fams).filter(isObj))
      put('maqraa_families', row(str(f.name), { id: str(f.id), sid: str(f.sid) }));
  }
  return { rows, empty };
}

const tname = (id: string) => TABLES.find(t => t.id === id)?.name || id;

export function check(read: (key: string) => unknown): Report {
  const { rows, empty } = rowsOf(read);
  const issues: Issue[] = [];
  const ids = (list: string[]) => {
    const s = new Set<string>();
    for (const t of list) for (const r of rows.get(t) || []) s.add(str(r.id));
    return s;
  };

  /* المعرّف يتكرر داخل الجدول الواحد */
  for (const t of TABLES) {
    if (['attendance', 'missed'].includes(t.id)) continue;
    const seen = new Map<string, string>();
    for (const r of rows.get(t.id) || []) {
      const id = str(r.id);
      if (!id) {
        issues.push({ level: 'error', table: t.id, text: tname(t.id) + ': سجلّ «' + r._label + '» بلا معرّف.' });
        continue;
      }
      if (seen.has(id))
        issues.push({
          level: 'error',
          table: t.id,
          text: tname(t.id) + ': «' + r._label + '» و«' + seen.get(id) + '» لهما المعرّف نفسه (' + id + ').'
        });
      else seen.set(id, r._label);
    }
  }
  /* طالب في القائمة ومؤرشف معًا */
  const arch = ids(['archived']);
  for (const r of rows.get('students') || [])
    if (arch.has(str(r.id)))
      issues.push({
        level: 'error',
        table: 'students',
        text: 'الطلاب: «' + r._label + '» في القائمة وفي المؤرشفين معًا.'
      });

  /* العلاقات */
  const pools = new Map<string, Set<string>>();
  for (const rel of RELATIONS) {
    const key = rel.to.join(',');
    if (!pools.has(key)) pools.set(key, ids(rel.to));
    const pool = pools.get(key)!;
    for (const r of rows.get(rel.from) || []) {
      const v = str(r[rel.field]);
      if (!v) {
        if (rel.noteEmpty)
          issues.push({
            level: 'note',
            table: rel.from,
            text: tname(rel.from) + ': «' + r._label + '» ' + rel.noteEmpty + '.'
          });
        else if (!rel.optional)
          issues.push({
            level: 'error',
            table: rel.from,
            text: tname(rel.from) + ': «' + r._label + '» بلا ' + rel.what + '.'
          });
        continue;
      }
      if (!pool.has(v))
        issues.push({
          level: 'error',
          table: rel.from,
          text:
            tname(rel.from) +
            ': «' +
            r._label +
            '» يشير إلى ' +
            rel.what +
            ' (' +
            v +
            ') وهو غير موجود في «' +
            tname(rel.to[0]) +
            '».'
        });
    }
  }
  /* عناصر الفروع: خطة أو فرع */
  const planIds = ids(['plans']);
  const folderIds = ids(['folders']);
  const refs = (list: unknown[], where: string) => {
    for (const x of list.filter(isObj)) {
      const id = str(x.id);
      if (x.t === 'p' && !planIds.has(id))
        issues.push({
          level: 'error',
          table: 'folders',
          text: 'فروع المناهج: ' + where + ' فيه خطة (' + id + ') لم تعد في قائمة الخطط.'
        });
      if (x.t === 'f' && !folderIds.has(id))
        issues.push({
          level: 'error',
          table: 'folders',
          text: 'فروع المناهج: ' + where + ' فيه فرع (' + id + ') غير موجود.'
        });
    }
  };
  for (const r of rows.get('folders') || []) refs(arr(r.items), 'الفرع «' + r._label + '»');
  const cu = read('muin-curr');
  if (isObj(cu)) refs(arr(cu.root), 'جذر المناهج');

  /* أسماء متطابقة بين طلاب لم يُفرَّقوا */
  const byName = new Map<string, string[]>();
  for (const r of [...(rows.get('students') || []), ...(rows.get('archived') || [])]) {
    const k = nameKey(r._label);
    if (k) (byName.get(k) || byName.set(k, []).get(k)!).push(r._label);
  }
  for (const names of byName.values())
    if (names.length > 1)
      issues.push({
        level: 'note',
        table: 'students',
        text:
          'الطلاب: ' +
          names.length +
          ' طلاب بالاسم نفسه («' +
          names[0] +
          '»). الربط بالاسم يلتبس بينهم، فاجعل الاسمين مختلفين.'
      });

  return { tables: TABLES.map(t => ({ id: t.id, name: t.name, count: (rows.get(t.id) || []).length })), empty, issues };
}
