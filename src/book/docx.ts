// كتاب من ملف وورد (docx): العنوان الرئيسي اسم الكتاب، وعناوين المستوى الأعلى وحدات، والذي تحته دروس،
// وما تحتهما عناوين فرعية. والفقرات والقوائم والجداول والصور أقسام في الدرس، وما قبل أول عنوان مقدمة الكتاب.
// لا يُنقل من الملف إلا نصه وصوره، والتنسيق (الخطوط والألوان) من هوية الكتاب.
import * as M from './model';
import type { Lesson, Sec, Unit } from './model';

const NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  DML = 'http://schemas.openxmlformats.org/drawingml/2006/main',
  WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';

type Img = { path: string; alt: string };
type Para = { k: 'p'; lvl: number; title: boolean; list: '' | 'dot' | 'num'; text: string; imgs: Img[] };
type Table = { k: 't'; rows: string[][] };
type Block = Para | Table;
export interface Docx {
  title: string;
  intro: string;
  units: Unit[];
  /** صور تُفتح بعد القراءة: كل صورة وقسمها */
  imgs: { sec: Sec; path: string }[];
  zip: any;
}

const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
const kids = (el: Element | undefined, name: string) =>
  el ? Array.from(el.children).filter(c => c.namespaceURI === NS && c.localName === name) : [];
const kid = (el: Element | undefined, name: string) => kids(el, name)[0] as Element | undefined;
const val = (el: Element | undefined) => (el ? el.getAttributeNS(NS, 'val') || '' : '');
const read = async (zip: any, path: string) => {
  const f = zip.file(path);
  return f ? xml(await f.async('string')) : null;
};

/** مستوى كل نمط فقرة: ١ وما بعده للعناوين، و-١ للعنوان الرئيسي */
async function levels(zip: any) {
  const m = new Map<string, number>(),
    d = await read(zip, 'word/styles.xml');
  if (!d) return m;
  for (const s of Array.from(d.getElementsByTagNameNS(NS, 'style'))) {
    if (s.getAttributeNS(NS, 'type') !== 'paragraph') continue;
    const id = s.getAttributeNS(NS, 'styleId') || '',
      name = val(kid(s, 'name')).toLowerCase(),
      ol = kid(kid(s, 'pPr'), 'outlineLvl'),
      h = /^heading\s*(\d)$/.exec(name);
    if (name === 'title') m.set(id, -1);
    else if (h) m.set(id, +h[1]);
    else if (ol && +val(ol) < 9) m.set(id, +val(ol) + 1);
  }
  return m;
}
/** نوع كل قائمة: بنقاط أو بأرقام */
async function lists(zip: any) {
  const m = new Map<string, 'dot' | 'num'>(),
    d = await read(zip, 'word/numbering.xml');
  if (!d) return m;
  const abs = new Map<string, 'dot' | 'num'>();
  for (const a of Array.from(d.getElementsByTagNameNS(NS, 'abstractNum'))) {
    const f = val(kid(kids(a, 'lvl')[0], 'numFmt'));
    abs.set(a.getAttributeNS(NS, 'abstractNumId') || '', !f || f === 'bullet' || f === 'none' ? 'dot' : 'num');
  }
  for (const n of Array.from(d.getElementsByTagNameNS(NS, 'num')))
    m.set(n.getAttributeNS(NS, 'numId') || '', abs.get(val(kid(n, 'abstractNumId'))) || 'dot');
  return m;
}
async function rels(zip: any) {
  const m = new Map<string, string>(),
    d = await read(zip, 'word/_rels/document.xml.rels');
  if (d)
    for (const r of Array.from(d.getElementsByTagName('Relationship'))) {
      const t = r.getAttribute('Target') || '';
      m.set(r.getAttribute('Id') || '', t.startsWith('/') ? t.slice(1) : 'word/' + t);
    }
  return m;
}
/** نص الفقرة: بلا المحذوف في تتبع التغييرات، ولا رموز الحقول، ولا النسخة البديلة من الأشكال */
function textOf(p: Element) {
  let t = '';
  const walk = (el: Element) => {
    for (const c of Array.from(el.children)) {
      if (c.localName === 'Fallback') continue;
      if (c.namespaceURI === NS) {
        if (c.localName === 't') t += c.textContent || '';
        else if (c.localName === 'tab' || c.localName === 'br' || c.localName === 'cr') t += ' ';
        else if (c.localName !== 'delText' && c.localName !== 'instrText' && c.localName !== 'pPr') walk(c);
      } else walk(c);
    }
  };
  walk(p);
  return t.replace(/\s+/g, ' ').trim();
}
function imgsOf(p: Element, rel: Map<string, string>): Img[] {
  return Array.from(p.getElementsByTagNameNS(DML, 'blip'))
    .map(b => {
      let el: Element | null = b,
        alt = '';
      while (el && el !== p) {
        const dp = el.getElementsByTagNameNS(WP, 'docPr')[0];
        if (dp) {
          alt = dp.getAttribute('descr') || dp.getAttribute('title') || '';
          break;
        }
        el = el.parentElement;
      }
      return { path: rel.get(b.getAttributeNS(REL, 'embed') || '') || '', alt: alt.replace(/\s+/g, ' ').trim() };
    })
    .filter(x => x.path);
}

export async function parseDocx(file: Blob): Promise<Docx> {
  const zip = await JSZip.loadAsync(file),
    doc = await read(zip, 'word/document.xml');
  if (!doc) throw new Error('not docx');
  const [lv, ls, rel] = await Promise.all([levels(zip), lists(zip), rels(zip)]),
    body = doc.getElementsByTagNameNS(NS, 'body')[0],
    blocks: Block[] = [];
  const para = (p: Element): Para => {
    const pr = kid(p, 'pPr'),
      st = val(kid(pr, 'pStyle')),
      ol = kid(pr, 'outlineLvl'),
      h = /^heading(\d)$/i.exec(st);
    let lvl = lv.has(st) ? lv.get(st)! : h ? +h[1] : /^title$/i.test(st) ? -1 : 0;
    if (ol && +val(ol) < 9) lvl = +val(ol) + 1;
    const np = kid(pr, 'numPr'),
      nid = val(kid(np, 'numId'));
    return {
      k: 'p',
      lvl: Math.max(lvl, 0),
      title: lvl === -1,
      list: lvl <= 0 && np && nid && nid !== '0' ? ls.get(nid) || 'dot' : '',
      text: textOf(p),
      imgs: imgsOf(p, rel)
    };
  };
  const table = (t: Element): Table => ({
    k: 't',
    rows: kids(t, 'tr')
      .map(tr => kids(tr, 'tc').map(tc => kids(tc, 'p').map(textOf).filter(Boolean).join(' ')))
      .filter(r => r.some(Boolean))
  });
  const visit = (el: Element | undefined) => {
    if (!el) return;
    for (const c of Array.from(el.children)) {
      if (c.namespaceURI !== NS) continue;
      if (c.localName === 'p') blocks.push(para(c));
      else if (c.localName === 'tbl') blocks.push(table(c));
      else if (c.localName === 'sdt') visit(kid(c, 'sdtContent'));
    }
  };
  visit(body);

  /* العنوان الرئيسي: نمط «العنوان»، أو عنوان أعلى مستوى لا يتكرر في أول الملف */
  let title = '';
  const heads = () => blocks.filter((b): b is Para => b.k === 'p' && b.lvl > 0 && !!b.text);
  for (const b of blocks)
    if (b.k === 'p' && b.title && b.text && !title) {
      title = b.text;
      b.text = '';
    }
  {
    const hs = heads(),
      top = Math.min(...hs.map(b => b.lvl));
    if (!title && hs.length > 1 && hs.filter(b => b.lvl === top).length === 1 && hs[0].lvl === top) {
      title = hs[0].text;
      hs[0].text = '';
    }
  }
  const used = [...new Set(heads().map(b => b.lvl))].sort((a, b) => a - b),
    unitL = used.length >= 2 ? used[0] : 0,
    lesL = used.length >= 2 ? used[1] : used[0] || 0;

  const units: Unit[] = [],
    intro: string[] = [],
    imgs: Docx['imgs'] = [];
  let u: Unit | null = null,
    l: Lesson | null = null,
    cur: Sec | null = null;
  const newUnit = (t: string) => {
    u = { id: M.uid('u'), t, lessons: [] };
    units.push(u);
    l = null;
    cur = null;
  };
  const newLesson = (t: string) => {
    if (!u) newUnit('');
    l = { id: M.uid('l'), t, secs: [] };
    u!.lessons.push(l);
    cur = null;
  };
  const need = () => {
    if (!l) newLesson('');
    return l!;
  };
  for (const b of blocks) {
    if (b.k === 't') {
      if (!b.rows.length) continue;
      const s = M.freshSec('table', { head: true, sep: '|' });
      s.rows = b.rows;
      s.t = b.rows.map(r => r.join(' | ')).join('\n');
      need().secs.push(s);
      cur = null;
      continue;
    }
    if (b.lvl && b.text) {
      if (b.lvl === unitL) newUnit(b.text);
      else if (b.lvl === lesL || b.lvl < lesL) newLesson(b.text);
      else {
        const s = M.freshSec('head');
        s.t = b.text;
        need().secs.push(s);
        cur = null;
      }
    } else if (b.text) {
      if (lesL && !l && !units.length && !b.list) intro.push(b.text);
      else if (b.list) {
        if (!cur || cur.k !== 'list' || !!cur.num !== (b.list === 'num')) {
          cur = M.freshSec('list', { num: b.list === 'num' });
          need().secs.push(cur);
        }
        cur.t = cur.t ? cur.t + '\n' + b.text : b.text;
      } else {
        if (!cur || cur.k !== 'para') {
          cur = M.freshSec('para');
          need().secs.push(cur);
        }
        cur.t = cur.t ? cur.t + '\n' + b.text : b.text;
      }
    }
    for (const im of b.imgs) {
      const s = M.freshSec('image');
      s.alt = im.alt;
      need().secs.push(s);
      imgs.push({ sec: s, path: im.path });
      cur = null;
    }
  }
  return { title, intro: intro.join('\n'), units: units.filter(x => x.lessons.length), imgs, zip };
}
