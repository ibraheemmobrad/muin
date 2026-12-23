#!/usr/bin/env python3
"""يولّد جدول مواضع الآيات بالأسطر (LSTR) لمحرّك الخطط.

المدخلات (تُنزَّل خارج المستودع، وروابطها في vendor/quran/SOURCE.md):
  --hafs  ملف data/hafs.json من حزمة npm ‏@quran.ws/text (نص مجمع الملك فهد v3.0)
  --db    ملف qpc-v1-15-lines.db من مكتبة QUL: تخطيط مصحف المدينة طبعة ١٤٠٥هـ (١٥ سطرًا في الصفحة)
  --core  ملف src/plans/core/mushaf.ts (منه بدايات الصفحات PSTR، وفيه LSTR الحالي)

الخرج: سطر «LSTR …» يوضع في src/plans/core/mushaf.ts، وتقرير تحقق. مع --check يقارن بما في الملف.
كل موضع بعُشر السطر: الصحيح يعني أن الآية تبدأ من أول سطر، والكسر أنها تبدأ داخله.
"""
import argparse, bisect, json, re, sqlite3, statistics, sys, unicodedata

ap = argparse.ArgumentParser()
ap.add_argument('--hafs', required=True)
ap.add_argument('--db', required=True)
ap.add_argument('--core', required=True)
ap.add_argument('--check', action='store_true')
ap.add_argument('--quiet', action='store_true')
ap.add_argument('--dump', help='يكتب المواضع بعُشر السطر في ملف JSON')
A = ap.parse_args()

def say(*a):
    if not A.quiet:
        print(*a)

d = json.load(open(A.hafs, encoding='utf-8'))
W, R, ast = d['words'], d['rasm_imlai'], d['ayah_starts']
NW, N = len(W), len(ast)
assert (NW, N) == (77432, 6236), (NW, N)
a = ast + [NW]
a0 = lambda k: a[k] + k              # رقم أول كلمة في الآية ضمن تسلسل الكلمات وعلامات نهاية الآيات
TOK = NW + N                          # ٨٣٦٦٨
assert a0(N) == TOK
ISM = [False] * TOK                   # هل الرمز علامة نهاية آية
AY = [0] * TOK
for k in range(N):
    for t in range(a0(k), a0(k + 1)):
        AY[t] = k
    ISM[a0(k + 1) - 1] = True

core = open(A.core, encoding='utf-8').read()
m = re.search(r"const PSTR =\s*'([^']+)'", core)
t = 0
PG = []
for x in m.group(1).split(' '):
    t += int(x, 36)
    PG.append(t)
assert len(PG) == 604

def letters(s):
    return sum(1 for c in s if 'ء' <= c <= 'ي' or c == 'ٱ')

WL = [letters(R[i] if R[i] else W[i]) for i in range(NW)]   # حيث لا رسم إملائي مستقل يُعدّ حرف الرسم العثماني
print('كلمات بلا رسم إملائي مستقل:', sum(1 for x in R if not x), file=sys.stderr)
assert min(WL) >= 1

db = sqlite3.connect(A.db)
rows = db.execute("select page_number,line_number,line_type,is_centered,first_word_id,last_word_id,surah_number "
                  "from pages order by page_number,line_number").fetchall()
bypage = {}
for r in rows:
    bypage.setdefault(r[0], []).append(r)
assert sorted(bypage) == list(range(1, 605))
base, g = {}, 0
for p in range(1, 605):
    base[p] = g
    ls = bypage[p]
    assert [r[1] for r in ls] == list(range(1, len(ls) + 1)), p
    assert len(ls) == (8 if p <= 2 else 15), (p, len(ls))
    g += len(ls)
TOTAL = g                              # ٩٠٤٦ سطرًا
assert TOTAL == 9046

# ---- توزيع الرموز على الأسطر: كل صفحة تبدأ بأول آية فيها حسب PSTR، وتنتهي بنهاية آية ----
LINES = []                             # (أول رمز، آخر رمز، رقم السطر في المصحف كله، سطر مركزي)
hdr = {}                               # سورة -> (رقم سطر اسم السورة، عدد سطري الرأس)
notes = []
for p in range(1, 605):
    T0 = a0(PG[p - 1])
    T1 = a0(PG[p]) if p < 604 else TOK
    ls = bypage[p]
    ay = [r for r in ls if r[2] == 'ayah']
    cur, out = T0, []
    for r in ay:
        n = int(r[5]) - int(r[4]) + 1
        out.append([cur, cur + n - 1, base[p] + r[1] - 1, r[3]])
        cur += n
    # في طبعة ١٤٠٥ قد يبدأ السطر بعلامة نهاية آية، فلا يُفترض غير عدّ الرموز كما هي.
    # عدد رموز القاعدة يطابق عدد رموز النص في كل صفحة إلا صفحتين تختلف فيهما كلمة واحدة:
    # ٢٦٢ (الحجر ١٥) وفيها رمز زائد، و٤٥١ (الصافات) وفيها رمز ناقص. وتقع في آخر سطر منهما؛
    # وهو سطر يبدأ وينتهي عند نهايتي آيتين، فلا يتغير بها شيء غير مواضع داخل ذلك السطر.
    if cur != T1:
        assert (p, T1 - cur) in ((262, -1), (451, 1)), ('اختلاف غير معروف', p, T1 - cur)
        notes.append((p, ay[-1][1], 'السطر الأخير يأخذ الفرق %d' % (T1 - cur)))
        out[-1][1] = T1 - 1
        assert out[-1][0] == a0(AY[out[-1][0]]), ('آخر سطر لا يبدأ من أول آية', p)
    assert out[-1][1] == T1 - 1 and ISM[T1 - 1], p
    assert all(o[0] <= o[1] for o in out), p
    LINES += out
    for r in ls:
        if r[2] == 'surah_name':
            hdr[r[6]] = [base[p] + r[1] - 1, 1]
        elif r[2] == 'basmallah':
            s = max(hdr)                  # الرأس السابق لها مباشرة
            assert base[p] + r[1] - 1 == hdr[s][0] + 1
            hdr[s][1] = 2
assert len(hdr) == 114
assert LINES[0][0] == 0 and LINES[-1][1] == TOK - 1
for x, y in zip(LINES, LINES[1:]):
    assert y[0] == x[1] + 1                # تغطية كاملة بلا تداخل
LSTART = [x[0] for x in LINES]

def tokw(t, sp, mw):
    if ISM[t]:
        return mw
    k = AY[t]
    return WL[t - k] + sp                 # t-k = رقم الكلمة (لأن قبلها k علامة)

def calibrate():
    best = None
    for sp in [0, .25, .5, .75, 1, 1.25, 1.5, 2, 2.5]:
        for mw in [1, 1.5, 2, 2.5, 3, 3.5, 4, 5]:
            tot = []
            for (s, e, G, c) in LINES:
                if c:
                    continue
                tot.append(sum(tokw(t, sp, mw) for t in range(s, e + 1)))
            cv = statistics.pstdev(tot) / statistics.mean(tot)
            if best is None or cv < best[0]:
                best = (cv, sp, mw)
    return best

cv, SP, MW = calibrate()
say('معايرة: انحراف أوزان الأسطر الممتدة %.4f عند مسافة %.2f ووزن علامة الآية %.1f' % (cv, SP, MW))

LW = [sum(tokw(t, SP, MW) for t in range(s, e + 1)) for (s, e, G, c) in LINES]

def xs_of(tok):
    i = bisect.bisect_right(LSTART, tok) - 1
    s, e, G, c = LINES[i]
    before = sum(tokw(t, SP, MW) for t in range(s, tok))
    return G + before / LW[i]

SSa = {}
for s_i in range(114):
    SSa[s_i + 1] = bisect.bisect_left(ast, d['surah_starts'][s_i])
    assert ast[SSa[s_i + 1]] == d['surah_starts'][s_i]
FIRST = {v: k for k, v in SSa.items()}

def page_base(g):
    p = bisect.bisect_right([base[q] for q in range(1, 605)], g)
    return base[p]

ORPH = []                              # سور يقع سطر اسمها آخر سطر في الصفحة السابقة، وتبدأ بسملتها الصفحة التالية
LPx = []
for k in range(N):
    x = xs_of(a0(k))
    if k in FIRST:
        s = FIRST[k]
        gh, nh = hdr[s]
        assert abs(x - (gh + nh)) < 1e-9, ('رأس السورة لا يسبق أول آية مباشرة', s, x, gh, nh)
        pb = page_base(int(x))
        if gh < pb:                    # سطر الرأس في الصفحة السابقة: يُحسب فيها كما هو في الطباعة
            assert gh == pb - 1 and nh == 2, (s, gh, pb)
            ORPH.append(s)
            x = pb
        else:
            x = gh
    LPx.append(x)
LPx.append(float(TOTAL))

def quant(x):
    f = x - int(x)
    if f < 1e-9:
        return int(x) * 10
    return int(x) * 10 + min(9, max(1, round(f * 10)))

Q = [quant(x) for x in LPx]
fix = 0
for k in range(1, N + 1):
    if Q[k] <= Q[k - 1]:
        Q[k] = Q[k - 1] + 1
        fix += 1
assert Q[N] == TOTAL * 10, (Q[N], fix)
say('آيات رُفع طولها إلى عُشر سطر بعد التقريب:', fix)

for p in range(1, 605):
    assert Q[PG[p - 1]] == base[p] * 10, ('أول آية في الصفحة ليست عند أول سطرها', p)
say('كل صفحة تبدأ آيتها الأولى عند أول سطر فيها: ٦٠٤ من ٦٠٤')

def b36(n):
    s = ''
    while True:
        n, r = divmod(n, 36)
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
        if not n:
            return s

LSTR = ' '.join([b36(Q[0])] + [b36(Q[k + 1] - Q[k]) for k in range(N)])

if A.check:
    cur = re.search(r"const LSTR =\s*'([^']+)'", core)
    orp = re.search(r"\bORPH = \[([^\]]*)\]", core)
    ok = bool(cur) and cur.group(1) == LSTR and bool(orp) and [int(x) for x in orp.group(1).split(',')] == ORPH
    print('LSTR في الملف', 'يطابق المولَّد' if ok else 'لا يطابق المولَّد')
    sys.exit(0 if ok else 1)

# ---- تقرير ----
say('عدد الصفحات ٦٠٤، الأسطر', TOTAL, '، الآيات', N)
say('تعديلات توزيع الرموز:', notes)
mx = max(Q[k + 1] - Q[k] for k in range(N))
say('أطول آية بالأسطر: %.1f' % (mx / 10), 'الآية', max(range(N), key=lambda k: Q[k + 1] - Q[k]))
say('حجم السلسلة:', len(LSTR), 'حرفًا')
if A.dump:
    json.dump({'Q': Q, 'SP': SP, 'MW': MW}, open(A.dump, 'w'))
say('سور رأسها في آخر صفحة سابقة:', ORPH)
print('LSTR', LSTR)
print('ORPH', ','.join(map(str, ORPH)))
