// اختبارات قسم «الاختبارات»: المحرّك على المصحف كله، والشاشات، ووضع الممتحن، والتنزيل، وجودة التصميم
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/exam.test.js   (ENGINE=1 للمحرّك وحده)
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..'),
  { FILE } = require('./lib'),
  FX = path.join(__dirname, '.exam-fx');
const { ExamCore: E, PlanCore: P, QAR } = require('./exam-node.js');
fs.rmSync(FX, { recursive: true, force: true });
fs.mkdirSync(FX, { recursive: true });
const results = [];
let browser;
const t0 = Date.now();
/* ONLY=3. مثلًا: تُشغَّل الاختبارات التي تبدأ أسماؤها به وحدها، ولا يُكتب ملف النتائج */
const ONLY = process.env.ONLY;
async function T(name, fn) {
  if (ONLY && !name.startsWith(ONLY)) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String((e && e.message) || e)
        .split('\n')[0]
        .slice(0, 600)
    ]);
  }
  process.stdout.write('.');
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
const AR = n => String(n).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]);

/* ---------- فحص اختبار مصنوع: التمييز، والحدود، والتداخل، والنماذج ---------- */
function audit(nm, parts, res, spec, bad) {
  const blocks = parts.flatMap(p => p.blocks),
    owner = new Map();
  res.models.forEach((qs, mi) => {
    const cov = new Map(),
      M = ' م' + (mi + 1);
    const w = E.check(qs, { blocks, scope: spec.scope }).filter(x => !/قُصّر المقدار/.test(x));
    if (w.length) bad.push(nm + M + ': ' + w.slice(0, 2).join(' / '));
    qs.forEach((q, i) => {
      const r = E.span(q);
      if (E.AYAH_T.has(q.t)) {
        if (!blocks.some(([a, b]) => q.k >= a && q.k <= b)) bad.push(nm + M + ': سؤال خارج المقرر ' + E.posT(q.k));
        const o = owner.get(q.k);
        if (o != null && o !== mi) bad.push(nm + ': آية في نموذجين ' + E.posT(q.k));
        owner.set(q.k, mi);
      }
      if (q.t === 'surah' && E.ansTxt(q) !== 'سورة ' + P.sname(P.surahOf(q.k)))
        bad.push(nm + M + ': جواب «ما السورة» خطأ');
      if (q.t === 'order') {
        const s2 = q.s + (q.dir === 'prev' ? -1 : 1);
        if (s2 < 1 || s2 > 114) bad.push(nm + M + ': ترتيب خارج المصحف');
        if (E.ansTxt(q) !== 'سورة ' + P.sname(s2)) bad.push(nm + M + ': جواب الترتيب خطأ');
      }
      if (q.t === 'read') {
        const p = E.text(q),
          m = E.minWords(q.k, E.scopeFor(blocks, q.k, spec.scope));
        if (!p.u || !p.i) bad.push(nm + M + ': نص فارغ');
        if (p.w < m) bad.push(nm + M + ': بداية قصيرة ' + E.posT(q.k));
        const want = spec.minW || E.DIFF[spec.diff || 'medium'];
        if (p.w < Math.min(p.n, want)) bad.push(nm + M + ': بداية أقصر من الصعوبة ' + E.posT(q.k) + ' ' + p.w);
      }
      if (r) {
        if (q.lim && (r.a < q.lim[0] || r.b > q.lim[1])) bad.push(nm + M + ': المقدار خارج المقرر');
        if (q.t === 'first' && r.a !== P.surahR(q.s)[0]) bad.push(nm + M + ': أول السورة');
        if (q.t === 'last' && r.b !== P.surahR(q.s)[1]) bad.push(nm + M + ': آخر السورة');
        if (q.t === 'next' && r.a !== q.k + 1) bad.push(nm + M + ': ما بعدها');
        if (q.t === 'prev' && r.b !== q.k - 1) bad.push(nm + M + ': ما قبلها');
      }
      const lo = r ? Math.min(r.a, q.k != null ? q.k : r.a) : q.k,
        hi = r ? Math.max(r.b, q.k != null ? q.k : r.b) : q.k;
      if (lo != null)
        for (let k = lo; k <= hi; k++) {
          if (cov.has(k)) {
            bad.push(nm + M + ': السؤالان ' + AR(cov.get(k)) + ' و' + AR(i + 1) + ' يتداخلان عند ' + E.posT(k));
            break;
          }
          cov.set(k, i + 1);
        }
    });
  });
}
const MIX = ['read', 'next', 'prev', 'surah', 'first', 'last', 'order'];

(async () => {
  await E.init();
  /* ===== ١. المحرّك (دون متصفح) ===== */
  await T(
    '1.1 البداية والنص الإملائي في كل آيات المصحف (٦٢٣٦) وبكل طول: البداية العثمانية وبقيتها تعيدان الآية كما هي، ومثلهما الإملائي، والمقابلة كلمة بكلمة لا ترجع إلى الوراء',
    async () => {
      const bad = [];
      for (let k = 0; k < P.N; k++) {
        const n = E.nWords(k);
        let prevI = -1;
        for (let w = 1; w <= n; w++) {
          const p = E.prompt(k, w);
          const U = E.words(k).tok.join(' '),
            I = E.words(k).itok.join(' ');
          if (p.u + (p.ru ? ' ' + p.ru : '') !== U || (p.i + (p.ri ? ' ' + p.ri : '')).trim() !== I)
            bad.push(E.posT(k) + ' ' + w);
          const ni = p.i ? p.i.split(' ').length : 0;
          if (ni < prevI || !p.u) bad.push(E.posT(k) + ' رجوع ' + w);
          prevI = ni;
          if (w === n && (!p.full || p.ru || p.ri)) bad.push(E.posT(k) + ' الكاملة');
        }
      }
      ok(!bad.length, bad.slice(0, 8).join(' | '));
      eq(E.prompt(P.pos('البقرة 77').k, 2).i, 'أو لا يعلمون', 'أَوَلَا = أو لا');
      eq(E.prompt(P.pos('آل عمران 119').k, 1).i, 'ها أنتم', 'هَٰٓأَنتُمۡ = ها أنتم');
    }
  );
  await T(
    '1.2 الحزب الستون كله وكل حزب: ستة أسئلة «اقرأ» في نموذجين، كل بداية لا تحتمل إلا موضعًا واحدًا في الحزب، داخل المقرر، بلا تداخل، ولا آية مشتركة بين النموذجين',
    async () => {
      const bad = [];
      for (let h = 1; h <= 60; h++) {
        const parts = [{ blocks: [P.hizbR(h)], n: 6, label: 'الحزب ' + h }],
          spec = { parts, types: ['read'], diff: 'medium', models: 2, seed: h };
        const r = E.generate(spec);
        audit('الحزب ' + h, parts, r, spec, bad);
        if (r.models.some(m => m.length !== 6))
          bad.push('الحزب ' + h + ': ' + r.models.map(m => m.length) + ' ' + r.notes.join(' '));
      }
      ok(!bad.length, bad.slice(0, 6).join(' | '));
    }
  );
  await T(
    '1.3 الأجزاء الثلاثون بالأنواع السبعة وثلاثة نماذج وصعوبة عالية: الأجوبة صحيحة، والحدود والتداخل سليمة، وما لا يتسع له الجزء (أوائل السور في الجزء ٢) يُستبدل بأنواع أخرى ويُذكر للمعلّم',
    async () => {
      const bad = [];
      for (let j = 1; j <= 30; j++) {
        const parts = [{ blocks: [P.juzR(j)], n: 10, label: 'الجزء ' + j }],
          spec = { parts, types: MIX, diff: 'hard', models: 3, seed: j * 7, orderDir: 'both' };
        const r = E.generate(spec);
        audit('الجزء ' + j, parts, r, spec, bad);
        if (r.models.some(m => m.length !== 10))
          bad.push('الجزء ' + j + ': ' + r.models.map(m => m.length) + ' ' + r.notes.join(' '));
      }
      ok(!bad.length, bad.slice(0, 6).join(' | '));
      const r = E.generate({
        parts: [{ blocks: [P.juzR(2)], n: 10, label: 'الجزء (٢)' }],
        types: MIX,
        models: 3,
        seed: 1
      });
      eq(
        r.models.map(m => m.length),
        [10, 10, 10]
      );
      ok(
        r.models.flat().every(q => !['first', 'last'].includes(q.t)),
        'أوائل في الجزء ٢'
      );
      ok(
        r.notes.some(x =>
          /^لم يكفِ المقرر «الجزء \(٢\)» لكل ما طلبت من «أوائل السور»، فجعلت مكان ٣ منها أسئلة من الأنواع الأخرى التي اخترتها \(في النماذج كلها\)\.$/.test(
            x
          )
        ),
        r.notes.join(' | ')
      );
    }
  );
  await T(
    '1.4 السور المئة والأربع عشرة: «اقرأ» و«ما بعدها» و«ما قبلها» سليمة في كل سورة، والسورة القصيرة تأخذ ما يتسع له وتذكر النقص بعدده',
    async () => {
      const bad = [];
      for (let s = 1; s <= 114; s++) {
        const parts = [{ blocks: [P.surahR(s)], n: 3, label: 'سورة ' + P.sname(s) }],
          spec = { parts, types: ['read', 'next', 'prev'], diff: 'easy', seed: s };
        const r = E.generate(spec);
        audit('سورة ' + P.sname(s), parts, r, spec, bad);
        const miss = 3 - r.models[0].length;
        if (miss && !r.notes.length) bad.push('سورة ' + P.sname(s) + ': نقص بلا تنبيه');
      }
      ok(!bad.length, bad.slice(0, 6).join(' | '));
      const k = E.parseQuick('اختبار سورة الكوثر ١٠ أسئلة');
      const r = E.generate(Object.assign({ seed: 3 }, k.spec));
      eq(r.models[0].length, 1);
      eq(r.notes, [
        'نقص من الاختبار ٩ أسئلة من نوع «اقرأ من قوله تعالى»: لا يتسع المقرر «سورة الكوثر» لأكثر من ذلك دون تكرار ولا تداخل.'
      ]);
    }
  );
  await T(
    '1.5 نطاق التمييز «المصحف كله»: جزء عم بعشرين سؤالًا سهلًا لكل نموذج، وكل بداية لا تحتمل إلا موضعًا واحدًا في المصحف؛ وأطول بداية للآيات التي تتشابه في المصحف',
    async () => {
      const bad = [];
      const parts = [{ blocks: [P.juzR(30)], n: 20 }],
        spec = { parts, types: ['read'], diff: 'easy', scope: 'quran', models: 2, seed: 5 };
      const r = E.generate(spec);
      audit('عم', parts, r, spec, bad);
      ok(!bad.length, bad.slice(0, 6).join(' | '));
      eq(
        r.models.map(m => m.length),
        [20, 20]
      );
      const Qs = E.scope('quran');
      eq(E.minWords(P.pos('المرسلات 15').k, Qs), Infinity, 'ويل يومئذ للمكذبين');
      eq(E.minWords(P.pos('النبأ 1').k, Qs), 1, 'عم يتساءلون');
      const r2 = P.pos('الرحمن 13').k;
      eq(E.minWords(r2, E.scope([P.surahR(55)])), Infinity, 'فبأي آلاء ربكما تكذبان تتكرر');
    }
  );
  await T(
    '1.6 الصعوبة: «سهل» يعطي بداية من خمس كلمات أو أكثر، و«صعب» أقل ما يميز الآية؛ والمقدار المطلوب يُحترم ولا يتجاوز حدود الحزب، و«تجاوز السورة» يعبر إليها',
    async () => {
      const B = [P.hizbR(53)];
      const g = (diff, amt, cross) =>
        E.generate({ parts: [{ blocks: B, n: 5 }], types: ['read'], diff, amt, cross, seed: 11 }).models[0];
      ok(
        g('easy').every(q => E.text(q).w >= Math.min(5, E.nWords(q.k))),
        'سهل'
      );
      const hard = g('hard');
      ok(
        hard.every(q => E.text(q).w === E.minWords(q.k, E.scope(B))),
        'صعب: ' + hard.map(q => E.text(q).w + '/' + E.minWords(q.k, E.scope(B)))
      );
      g('medium', { u: 'line', n: 15 }).forEach(q => {
        const r = E.span(q);
        ok(r.b <= B[0][1] && P.surahOf(r.b) === P.surahOf(q.k), 'صفحة داخل السورة والحزب');
      });
      g('medium', { u: 'ayah', n: 3 }).forEach(q => {
        const r = E.span(q);
        ok(r.b - r.a + 1 === 3 || r.clamped, 'ثلاث آيات');
      });
      g('medium', { u: 'pageEnd' }).forEach(q => {
        const r = E.span(q);
        ok(P.pageOf(r.b) === P.pageOf(q.k) && (r.clamped || P.pageR(P.pageOf(q.k))[1] === r.b), 'آخر الصفحة');
      });
      const fa = E.span({ t: 'read', k: P.pos('الذاريات 55').k, amt: { u: 'ayah', n: 10 }, lim: B[0], x: true });
      ok(P.surahOf(fa.b) === 52 && !fa.clamped, 'تجاوز السورة');
      const fb = E.span({ t: 'read', k: P.pos('الذاريات 55').k, amt: { u: 'ayah', n: 10 }, lim: B[0], x: false });
      ok(P.surahOf(fb.b) === 51 && fb.clamped, 'دون تجاوز');
    }
  );
  await T(
    '1.7 تجنّب اختبارات سابقة: الآيات المستعملة لا تتكرر ما اتسع المقرر، وإن ضاق أُعيدت مع تنبيه بعددها؛ والبذرة نفسها تعيد الاختبار نفسه',
    async () => {
      const sp = E.parseQuick('اختبار الحزب ٥٣، ٥ أسئلة').spec,
        a = E.generate(Object.assign({ seed: 4 }, sp)),
        used = new Set(a.models[0].map(q => q.k));
      const b = E.generate(Object.assign({ seed: 9 }, sp), { used });
      ok(
        b.models[0].every(q => !used.has(q.k)),
        'تكرار'
      );
      eq(b.notes, []);
      eq(JSON.stringify(E.generate(Object.assign({ seed: 4 }, sp))), JSON.stringify(a), 'البذرة');
      const f = E.parseQuick('اختبار سورة الفيل ٥ أسئلة آية واحدة').spec,
        u = new Set();
      for (let k = P.surahR(105)[0]; k <= P.surahR(105)[1]; k++) u.add(k);
      const c = E.generate(Object.assign({ seed: 9 }, f), { used: u });
      eq(c.models[0].length, 5);
      eq(c.notes, ['أعدت ٥ أسئلة من آيات اختبارات سابقة، لأن المقرر لم يتسع لغيرها.']);
    }
  );
  await T(
    '1.8 السطر الواحد: الحزب والجزء والمستوى، وأعداد بالأرقام والكلمات، وأكثر من مقرر، والأنواع والصعوبة والنماذج والمقدار، وأخطاء مفهومة',
    async () => {
      const q = t => {
        const r = E.parseQuick(t);
        if (r.error) return 'خطأ: ' + r.error;
        const s = r.spec;
        return (
          s.parts.map(p => p.n + '@' + p.label + (p.level ? '/' + P.levelTitle(p.level) : '')).join('+') +
          ' ' +
          (s.types.join(',') || '-') +
          ' ' +
          (s.diff || '-') +
          ' ' +
          s.models +
          ' ' +
          (s.amt ? JSON.stringify(s.amt) : '-') +
          (s.amt2 ? ' جواب:' + JSON.stringify(s.amt2) : '')
        );
      };
      eq(q('اختبار الحزب ٥٣، ٥ أسئلة'), '5@الحزب (٥٣) - - 1 -');
      eq(q('٣ أسئلة من الحزب ٥٣ وسؤالان من الأحزاب ٥٤ إلى ٦٠'), '3@الحزب (٥٣)+2@الأحزاب (٥٤–٦٠) - - 1 -');
      eq(
        q('مسابقة جزء عم عشرة أسئلة منوعة صعبة ٣ نماذج'),
        '10@الجزء (٣٠) read,next,prev,surah,first,last,order hard 3 -'
      );
      eq(q('ربط ٦ أسئلة من سورة الملك نصف صفحة'), '6@سورة الملك next,prev - 1 - جواب:{"u":"line","n":7.5}');
      eq(q('ما بعدها ٥ أسئلة من الحزب ٥٣ ٤ أسطر'), '5@الحزب (٥٣) next - 1 - جواب:{"u":"line","n":4}');
      const lk = E.generate(Object.assign({ seed: 5 }, E.parseQuick('ربط ٦ أسئلة من سورة الملك آيتين').spec));
      eq(lk.models[0].length, 6);
      eq(lk.notes, []);
      ok(
        lk.models[0].every(x => (x.t === 'next' || x.t === 'prev') && x.amt.u === 'ayah' && +x.amt.n === 2),
        'مقدار الجواب في الربط'
      );
      eq(q('ما السورة ١٠ أسئلة من الجزء ٢٩ نموذجين'), '10@الجزء (٢٩) surah - 2 -');
      eq(q('أوائل السور وأواخرها ٨ أسئلة من جزء تبارك ثلاث آيات'), '8@الجزء (٢٩) first,last - 1 {"u":"ayah","n":3}');
      eq(q('ترتيب السور ٥ أسئلة من الجزء ٣٠'), '5@الجزء (٣٠) order - 1 -');
      eq(q('اختبار المستوى ٨ خمسة أسئلة إلى آخر الصفحة'), '5@الأحزاب (٥٣–٦٠)/المستوى الثامن - - 1 {"u":"pageEnd"}');
      eq(q('اختبار سورة البقرة'), '5@سورة البقرة - - 1 -');
      ok(/^خطأ: اكتب الاختبار المطلوب/.test(q('  ')), 'فارغ');
      ok(/^خطأ: /.test(q('اختبار الحزب ٧٠، ٥ أسئلة')), 'حزب ٧٠');
      ok(/^خطأ: عدد الأسئلة كبير/.test(q('اختبار الجزء ١، ٥٠٠ سؤال')), '٥٠٠');
      ok(/^خطأ: سؤال ترتيب سورة بعينها/.test(q('بعد سورة يس')), 'ترتيب سورة بعينها');
    }
  );
  await T(
    '1.9 كتابة الأسئلة نصًا: ٨٤٠ سؤالًا بالأنواع والمقادير كلها تُكتب ثم تُقرأ فتعود كما هي، بالمسافة وبدونها، مع العناوين والملاحظات والأسئلة الحرة',
    async () => {
      const bad = [];
      const norm = q => {
        if (q.head) return JSON.stringify({ head: q.head });
        const o = { t: q.t };
        if (E.AYAH_T.has(q.t)) o.k = q.k;
        if (q.t === 'read') o.w = E.qWords(q);
        if (q.s) o.s = q.s;
        if (q.dir) o.dir = q.dir;
        if (q.amt && q.t !== 'surah' && q.t !== 'order') {
          const a = q.amt;
          o.amt =
            a.u === 'to'
              ? { u: 'to', k: a.k }
              : a.u === 'ayah'
                ? { u: 'ayah', n: +a.n || 1 }
                : a.u === 'line'
                  ? { u: 'line', n: +a.n }
                  : { u: a.u };
        }
        if ((q.t === 'next' || q.t === 'prev') && !o.amt) o.amt = { u: 'ayah', n: 1 };
        if (q.note) o.note = q.note;
        if (q.t === 'free') {
          o.q = q.q;
          o.a = q.a || '';
        }
        return JSON.stringify(o);
      };
      const amts = [
        { u: 'ayah', n: 1 },
        { u: 'ayah', n: 3 },
        { u: 'line', n: 7.5 },
        { u: 'line', n: 15 },
        { u: 'line', n: 3.75 },
        { u: 'line', n: 5 },
        { u: 'pageEnd' },
        { u: 'surahEnd' },
        { u: 'line', n: 30 },
        { u: 'line', n: 22.5 }
      ];
      for (let j = 1; j <= 30; j++) {
        const g = E.generate({
          parts: [{ blocks: [P.juzR(j)], n: 12 }],
          types: MIX,
          amt: amts[j % 10],
          amt2: amts[(j + 3) % 10],
          diff: ['easy', 'medium', 'hard'][j % 3],
          seed: j,
          orderDir: 'both'
        });
        const qs = g.models[0];
        qs.splice(3, 0, { head: 'القسم الثاني' });
        qs.push({ t: 'free', q: 'ما معنى الإتقان؟', a: 'الحفظ المتين', note: 'سؤال إضافي' });
        qs[1].note = 'انتبه للمتشابه';
        if (j === 1)
          qs.push(
            { t: 'read', k: P.pos('الملك 1').k, w: 4, amt: { u: 'to', k: P.pos('الملك 10').k } },
            { t: 'next', k: P.pos('البقرة 255').k, amt: { u: 'to', k: P.pos('البقرة 257').k } },
            { t: 'prev', k: P.pos('البقرة 255').k, amt: { u: 'to', k: P.pos('البقرة 250').k } }
          );
        for (const st of [undefined, { pos: 'glued' }]) {
          const r = E.parseText(E.toText(qs, st));
          if (r.errors.length) {
            bad.push('ج' + j + ': ' + JSON.stringify(r.errors[0]));
            continue;
          }
          if (r.qs.length !== qs.length) {
            bad.push('ج' + j + ': العدد');
            continue;
          }
          qs.forEach((q, i) => {
            if (norm(q) !== norm(r.qs[i])) bad.push('ج' + j + ' س' + (i + 1) + ': ' + E.lineOf(q, st));
          });
        }
      }
      ok(!bad.length, bad.slice(0, 5).join(' | '));
    }
  );
  await T(
    '1.10 السطر المكتوب بيد المعلّم: كلمات من الآية بدل رقمها، و«إلى» داخل الآية لا تُفهم حدًّا، والحدّ برقم وحده من السورة نفسها، والفاصلة بعد الرقم، والأخطاء بسطرها',
    async () => {
      const L = t => {
        const r = E.parseLine(t);
        return r.error ? 'خطأ: ' + r.error : E.lineOf(r.q);
      };
      eq(L('اقرأ من إذ أوى الفتية إلى الكهف'), 'اقرأ من الكهف ١٠، ٥ كلمات، آية واحدة');
      eq(L('اقرأ من إذ أوى الفتية إلى الكهف إلى ١٦'), 'اقرأ من الكهف ١٠، ٥ كلمات إلى الكهف ١٦');
      eq(L('اقرأ من تبارك الذي بيده الملك إلى ١٠'), 'اقرأ من الملك ١، ٤ كلمات إلى الملك ١٠');
      eq(L('بعد البقرة ٢٥٥، ٣ آيات'), 'بعد البقرة ٢٥٥، ٣ آيات');
      eq(L('اقرأ من قوله تعالى: من كان يريد العزة'), 'اقرأ من فاطر ١٠، ٤ كلمات، آية واحدة');
      eq(L('قبل البقرة ٢٥٥ من البقرة ٢٥٠'), 'قبل البقرة ٢٥٥ من البقرة ٢٥٠');
      eq(
        L('ما السورة: فبأي آلاء ربكما تكذبان'),
        'خطأ: «فبأي آلاء ربكما تكذبان» تأتي في ٣١ مواضع، منها: الرحمن ١٣، الرحمن ١٦، الرحمن ١٨. اكتب السورة ورقم الآية.'
      );
      eq(L('اقرأ من الكهف ١٠، إلى الكهف ٥'), 'خطأ: النهاية قبل البداية في «اقرأ من الكهف ١٠، إلى الكهف ٥».');
      eq(L('أول سورة البقرة، ٥ آيات'), 'أول سورة البقرة، ٥ آيات');
      eq(L('آخر سورة الحشر، صفحة'), 'آخر سورة الحشر، صفحة');
      eq(L('قبل سورة الناس'), 'قبل سورة الناس');
      eq(
        L('سؤال: كم آيات الفاتحة؟ | الجواب: سبع | ملاحظة: شفهي'),
        'سؤال: كم آيات الفاتحة؟ | الجواب: سبع | ملاحظة: شفهي'
      );
      const r = E.parseText('اقرأ من الملك ١\n\nبعد سورة الزهراء\nما السورة: الرحمن ٩٩');
      eq(r.qs.length, 1);
      eq(
        r.errors.map(e => e.line),
        [3, 4]
      );
      const f = E.fillW(E.parseText('اقرأ من الملك ٥').qs, { blocks: [P.surahR(67)] });
      ok(f[0].w >= 3 && f[0].w < E.nWords(f[0].k), 'عدد كلمات تلقائي ' + f[0].w);
    }
  );
  await T(
    '1.11 النصوص المسموعة: وصف السؤال بالموضع والصفحة والمقدار والمتشابه، والتكملة بأرقام الآيات، والجواب لكل نوع، والجواب للمعلّم آيةً آية، ولا تنبيه على المتشابه حين لا يوجد',
    async () => {
      const k = P.pos('النجم 52').k;
      const q = { t: 'read', k, w: E.minWords(k, E.scope([P.hizbR(53)])), amt: { u: 'ayah', n: 2 }, lim: P.hizbR(53) };
      const s = E.say(q);
      ok(
        /^اقرأ من قوله تعالى: وقوم نوح من قبل .+\. الموضع: سورة النجم، الآية ٥٢، في الصفحة ٥٢٨\. يقرأ إلى الآية ٥٣، آيتان، وآخرها: .+\./.test(
          s
        ),
        s
      );
      ok(/تأتي هذه البداية أيضًا في: |تشبه بدايتها في أول/.test(s), 'المتشابه: ' + s);
      ok(/^التكملة: .+ \(٥٢\) .+ \(٥٣\)$/.test(E.answer(q)), E.answer(q));
      eq(E.answer({ t: 'surah', k: P.pos('يس 1').k }), 'الجواب: سورة يس، الآية ١.');
      eq(E.answer({ t: 'order', s: 36, dir: 'next' }), 'الجواب: سورة الصافات.');
      eq(E.say({ t: 'order', s: 1, dir: 'prev' }), 'ما السورة التي قبل سورة الفاتحة؟');
      ok(E.check([{ t: 'order', s: 1, dir: 'prev' }]).includes('السؤال ١: لا سورة قبل الفاتحة.'), 'الفاتحة');
      const nx = { t: 'next', k: P.surahR(67)[1], amt: { u: 'ayah', n: 1 } };
      ok(/تنبيه: هذه آخر آية في سورتها\./.test(E.say(nx)), E.say(nx));
      ok(
        E.check([nx]).some(x => /آخر سورتها/.test(x)),
        'فحص'
      );
      const u = E.say({ t: 'read', k: P.pos('الملك 1').k, w: 4, amt: { u: 'ayah', n: 1 } });
      ok(!/تأتي هذه البداية|تشبه بدايتها/.test(u), u);
      const sh = E.show({ t: 'read', k: P.pos('الملك 1').k, w: 4, amt: { u: 'ayah', n: 2 } });
      ok(sh.quran && /^تَبَٰرَكَ/.test(sh.q) && / …$/.test(sh.q) && /۝١ .+ ۝٢$/.test(sh.a), JSON.stringify(sh));
      eq(sh.al.length, 2);
      eq(sh.a, sh.al.join(' '));
      ok(/۝١$/.test(sh.al[0]) && /۝٢$/.test(sh.al[1]), 'سطر لكل آية');
      /* الجواب للمعلّم: كل آية في سطر برقمها ونصها الإملائي، والآية الأولى كاملة في «اقرأ»، واسم السورة حين يعبر الجواب إلى سورة أخرى */
      eq(E.answerList(q), {
        head: 'الجواب: من النجم ٥٢ إلى النجم ٥٣، آيتان',
        items: ['وقوم نوح من قبل إنهم كانوا هم أظلم وأطغى (٥٢)', 'والمؤتفكة أهوى (٥٣)']
      });
      const cx = E.answerList({ t: 'read', k: P.pos('التحريم 12').k, w: 4, amt: { u: 'ayah', n: 3 }, x: true });
      eq(cx.head, 'الجواب: من التحريم ١٢ إلى الملك ٢، ٣ آيات');
      ok(
        /^ومريم .+ \(التحريم ١٢\)$/.test(cx.items[0]) &&
          /^تبارك الذي بيده الملك .+ \(الملك ١\)$/.test(cx.items[1]) &&
          cx.items.length === 3,
        JSON.stringify(cx)
      );
      ok(
        / يقرأ آيتين\.$/.test(E.say({ t: 'next', k: P.pos('الملك 1').k, amt: { u: 'ayah', n: 2 } })),
        E.say({ t: 'next', k: P.pos('الملك 1').k, amt: { u: 'ayah', n: 2 } })
      );
      ok(/ يقرأ آيتين قبلها\.$/.test(E.say({ t: 'prev', k: P.pos('الملك 5').k, amt: { u: 'ayah', n: 2 } })), 'قبلها');
      eq(E.answerList({ t: 'next', k: P.pos('الملك 1').k, amt: { u: 'ayah', n: 1 } }), {
        head: 'الجواب: الملك ٢',
        items: ['الذي خلق الموت والحياة ليبلوكم أيكم أحسن عملا وهو العزيز الغفور (٢)']
      });
      eq(E.answerList({ t: 'surah', k: P.pos('يس 1').k }).items, ['سورة يس، الآية ١']);
      eq(E.answerList({ t: 'free', q: 'س', a: 'سطر أول\nسطر ثان' }).items, ['سطر أول', 'سطر ثان']);
      eq(E.answerList({ t: 'next', k: P.surahR(67)[1], amt: { u: 'ayah', n: 1 } }).items, [
        'لا جواب: هذه آخر آية في سورتها.'
      ]);
      const big = E.answerList({ t: 'first', s: 78, amt: { u: 'line', n: 15 } });
      ok(
        big.items.length > 5 &&
          big.items.every((t, i) => t.endsWith(' (' + QAR(i + 1) + ')') && !/^الآية /.test(t) && !/[ٱۡۖۗۚ]/.test(t)),
        JSON.stringify(big).slice(0, 300)
      );
    }
  );
  await T(
    '1.12 البديل والفحص: بديل السؤال من الجزء نفسه بالنوع والمقدار نفسيهما ودون تكرار، والفحص يكشف البداية القصيرة والمكرر والسؤال الفارغ',
    async () => {
      const B = [P.hizbR(53)];
      const g = E.generate({ parts: [{ blocks: B, n: 5 }], types: ['read', 'next', 'surah'], seed: 2 }).models[0];
      const used = new Set(g.map(q => q.k));
      g.forEach(q => {
        const n = E.replace(q, { blocks: B, used, seed: 5 });
        ok(n && n.t === q.t && n.k !== q.k && !used.has(n.k), 'بديل ' + q.t);
        if (q.seg) ok(n.k >= q.seg[0] && n.k <= q.seg[1], 'من الجزء نفسه');
        eq(
          E.check([n], { blocks: B }).filter(x => !/قُصّر/.test(x)),
          [],
          'بديل سليم'
        );
      });
      const k = P.pos('النجم 52').k;
      const w = E.check(
        [
          { t: 'read', k, w: 1 },
          { t: 'read', k, w: 9 },
          { t: 'free', q: '' }
        ],
        { blocks: B }
      );
      ok(/^السؤال ١: البداية «وقوم» تحتمل أكثر من موضع؛ أطِلها إلى [٠-٩]+ كلمات على الأقل\.$/.test(w[0]), w[0]);
      ok(w.includes('السؤال ٢: مكرر، مثل السؤال ١.'), w.join('|'));
      ok(w.includes('السؤال ٣: السؤال فارغ.'), w.join('|'));
    }
  );

  if (process.env.ENGINE) {
    report();
    return;
  }
  /* ===== ٢. الشاشات والتنقل (المتصفح) ===== */
  const { chromium } = require('playwright');
  browser = await chromium.launch();
  await require('./exam-ui.js')({ T, ok, eq, AR, E, P, FILE, FX, browser, audit });
  await browser.close();
  report();
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
function report() {
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات الاختبارات والمسابقات\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!ONLY) fs.writeFileSync(require('./lib').results('exam'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
}
