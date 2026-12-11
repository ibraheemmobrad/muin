// إضافة Vite الخاصة بمُعين المعلّم.
//
// تبني نسختين من المصدر نفسه:
//   site      الرابط المثبت (GitHub Pages): ملفات مستقلة بأسماء فيها بصمة محتواها، فلا يُنزَّل في التحديث إلا ما تغيّر،
//             ومكتبات التصدير تُحمَّل عند أول حاجة إليها، وعامل خدمة يحفظ كل الملفات فيعمل التطبيق دون إنترنت.
//   portable  ملف واحد يعمل وحده دون إنترنت ودون خادم (يُرسل بالواتساب، ويُفتح من الملفات، ويُنشر في صفحة Claude).
// وفي وضع التطوير (npm run dev) تُخدم الأقسام نفسها من المصدر مباشرة دون تصغير.
//
// أقسام التطبيق المكتوبة قبل الانتقال (src/*.js) سكربتات عادية تتشارك النطاق العام: يبقى كل قسم سكربتًا مستقلًا بترتيبه
// كما كان (فلا يوقف خطأ في قسم ما بعده، ويبقى وضع 'use strict' لكل ملف)، ويخرج منها كل قسم حين يُعاد بناؤه بـ React وTypeScript.
// في الصفحة كتلٌ لا تُنفَّذ بنفسها (<script type="text/plain" data-part>)، يشغّلها src/data/boot.ts بترتيبها
// بعد أن يفتح مخزن البيانات ويملأ الذاكرة منه، فتجد الأقسام بياناتها جاهزة.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { minify } from 'terser';
import { ICONS } from './ui-icons.mts';

export type Mode = 'site' | 'portable';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (f: string) => fs.readFileSync(path.join(ROOT, f));
const text = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const sha = (b: string | Buffer, n = 8) => crypto.createHash('sha256').update(b).digest('hex').slice(0, n);

/** أقسام التطبيق القديمة بترتيب تنفيذها: كل قسم يعتمد على ما قبله */
export const LEGACY = [
  'libs',
  'core',
  'quran',
  'tj-render',
  'tj-hl',
  'tj-app',
  'tj-more',
  'plans-core',
  'plans-draw',
  'plans',
  'exam-core',
  'exam',
  'release'
];

/** مكتبات التصدير: كل منها يعرّف متغيرًا عامًا كما في نسخها الأصلية. min: تُصغَّر لأنها منشورة دون تصغير */
export const LIBS: Record<string, { file: string; global: string; min?: boolean }> = {
  jszip: { file: 'node_modules/jszip/dist/jszip.min.js', global: 'JSZip' },
  jspdf: { file: 'node_modules/jspdf/dist/jspdf.umd.min.js', global: 'jspdf' },
  pptx: { file: 'node_modules/pptxgenjs/dist/pptxgen.bundle.js', global: 'PptxGenJS' },
  mp4: { file: 'node_modules/mp4-muxer/build/mp4-muxer.js', global: 'Mp4Muxer', min: true },
  webm: { file: 'node_modules/webm-muxer/build/webm-muxer.js', global: 'WebMMuxer', min: true }
};

const QDATA = 'vendor/quran/hafs.json.gz';
const ICON_FILES = ['favicon-32.png', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const PORTABLE_NAME = 'muin.html';
const DEV = '/@muin/';

/** كل ما يدخل في البناء: يتغير رقم الإصدار بتغيّر أي منه، ويتطابق في النسختين */
function inputs(): string[] {
  const walk = (d: string): string[] =>
    fs
      .readdirSync(path.join(ROOT, d), { withFileTypes: true })
      .flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  return [
    ...walk('src'),
    ...walk('tools'),
    ...walk('vendor/fonts'),
    ...walk('vendor/quran'),
    ...walk('vendor/icons'),
    ...Object.values(LIBS).map(l => l.file),
    'vite.config.mts',
    'package-lock.json',
    'site.json'
  ]
    .filter(f => fs.existsSync(path.join(ROOT, f)))
    .sort();
}

function version() {
  const h = crypto.createHash('sha256');
  for (const f of inputs()) h.update(f + '\n').update(read(f));
  const site = (() => {
    try {
      return JSON.parse(text('site.json')).url || '';
    } catch {
      return '';
    }
  })();
  h.update('\n' + site);
  const d = new Date(),
    p2 = (x: number) => String(x).padStart(2, '0');
  const date = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  return { v: '1.0', b: date.replace(/-/g, '.') + '-' + h.digest('hex').slice(0, 10), date, site };
}

const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const CHEV =
  '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const SITE_HEAD = `<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="description" content="تصميم الشهادات والبطاقات ودروس التجويد المسجّلة لمعلّم القرآن الكفيف، ويعمل دون إنترنت.">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="مُعين المعلّم">`;

const MANIFEST = {
  id: './',
  name: 'مُعين المعلّم',
  short_name: 'مُعين',
  description: 'تصميم الشهادات والبطاقات ودروس التجويد المسجّلة لمعلّم القرآن الكفيف، ويعمل دون إنترنت.',
  lang: 'ar',
  dir: 'rtl',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'any',
  background_color: '#efe9dc',
  theme_color: '#0f5a43',
  categories: ['education'],
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
};

/** شيفرة تُضمَّن في الصفحة نفسها: لا يُسمح بما ينهي وسمها أو يغيّر قراءة المتصفح لها */
function inline(name: string, code: string) {
  if (/<!--/.test(code)) throw new Error(`${name}: "<!--" cannot be inlined safely in a <script>`);
  return code.replace(/<\/script/gi, '<\\/script');
}

/** تصغير آمن: لا تُختصر الأسماء العامة التي تتشاركها الأقسام، ولا يُعاد ترتيب أي شيء */
async function small(name: string, code: string) {
  const out = await minify(code, {
    compress: false,
    mangle: { toplevel: false, keep_fnames: true },
    format: { comments: false }
  });
  if (out.code == null) throw new Error('terser ' + name);
  return out.code;
}

/** الأقسام القديمة، وفيها مواضع روابط المكتبات وبيانات المصحف ورقم الإصدار */
function legacy(o: { lib: (k: string) => string; hafs: string; ver: object }) {
  return LEGACY.map(name => {
    let s = text(`src/${name}.js`);
    const put = (re: RegExp, v: string) => {
      if (!re.test(s)) throw new Error(`src/${name}.js: placeholder ${re} missing`);
      s = s.replace(re, () => v);
    };
    if (name === 'libs') {
      const libs = Object.fromEntries(Object.entries(LIBS).map(([k, l]) => [k, { global: l.global, src: o.lib(k) }]));
      put(/\/\*LIBS\*\/\s*\{\}/, JSON.stringify(libs));
    }
    if (name === 'quran') put(/(['"])\/\*QDATA\*\/\1/, JSON.stringify(o.hafs));
    if (name === 'release') put(/\/\*VER\*\/\s*\{[^}]*\}/, JSON.stringify(o.ver));
    return { name, code: s };
  });
}

/** نص المكتبة كما يُنشر: مصغّرة إن كانت منشورة دون تصغير */
const libCode = async (k: string) => {
  const l = LIBS[k],
    s = text(l.file);
  return l.min ? small(k, s) : s;
};

export function muin(mode: Mode): Plugin {
  const VER = version();
  let serve = false;
  /** كتل الأقسام القديمة بترتيبها، تُضاف في آخر الصفحة؛ وفي الرابط المثبت روابط تنزيلها المبكر في رأس الصفحة */
  let tags = '',
    head = '';

  return {
    name: 'muin',
    enforce: 'post',

    configResolved(c) {
      serve = c.command === 'serve';
    },

    async buildStart() {
      if (serve) return;
      if (mode === 'site') {
        const emit = (name: string, ext: string, source: string | Buffer) => {
          const fileName = `assets/${name}-${sha(source)}${ext}`;
          this.emitFile({ type: 'asset', fileName, source });
          return './' + fileName;
        };
        const libs: Record<string, string> = {};
        for (const k of Object.keys(LIBS)) libs[k] = emit(k, '.js', await libCode(k));
        /* ‎.bin لا ‎.gz: فلا يفكّ GitHub Pages ضغطها من تلقاء نفسه، ويفكّه التطبيق */
        const hafs = emit('hafs', '.bin', read(QDATA));
        const parts = legacy({ lib: k => libs[k], hafs, ver: VER });
        const out: string[] = [],
          pre: string[] = [];
        for (const p of parts) {
          const u = emit(p.name, '.js', await small(p.name, p.code));
          out.push(`<script type="text/plain" data-app data-part="${p.name}" data-src="${u}"></script>`);
          /* يبدأ تنزيلها مع الصفحة، وتُشغَّل حين يجهز مخزن البيانات */
          pre.push(`<link rel="preload" as="script" href="${u}">`);
        }
        tags = out.join('\n');
        head = pre.join('\n');
      } else {
        const hafs = `data:application/octet-stream;base64,${read(QDATA).toString('base64')}`;
        const out: string[] = [];
        for (const p of legacy({ lib: () => '', hafs, ver: VER }))
          out.push(
            `<script type="text/plain" data-app data-part="${p.name}">${inline(p.name, await small(p.name, p.code))}</script>`
          );
        /* المكتبات كتل نصية لا تُنفَّذ عند الفتح، ينفّذها Libs.load عند أول حاجة */
        for (const k of Object.keys(LIBS))
          out.push(`<script type="text/plain" data-app id="lib-${k}">${inline(k, await libCode(k))}</script>`);
        tags = out.join('\n');
      }
    },

    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        html = html.replace(/__I_(\w+)__/g, (_m, k: string) => {
          if (k === 'chev') return CHEV;
          if (!ICONS[k]) throw new Error('icon ' + k);
          return svg(ICONS[k]);
        });
        if (mode === 'site' && !serve) {
          const tc = '<meta name="theme-color" content="#0f5a43">';
          if (!html.includes(tc)) throw new Error('theme-color');
          html = html.replace(tc, tc + '\n' + SITE_HEAD);
        }
        if (serve) {
          const dev = LEGACY.map(
            n => `<script type="text/plain" data-app data-part="${n}" data-src="${DEV}${n}.js"></script>`
          ).join('\n');
          html = html.replace('</body>', () => dev + '\n</body>');
        }
        return html;
      }
    },

    /* وضع التطوير: الأقسام من المصدر كما هي، وتُعاد الصفحة كلها عند تعديل أحدها */
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const u = (req.url || '').split('?')[0];
        if (!u.startsWith(DEV)) return next();
        try {
          const name = u.slice(DEV.length);
          let body: string | Buffer | undefined,
            type = 'text/javascript; charset=utf-8';
          if (name === 'hafs.bin') {
            body = read(QDATA);
            type = 'application/octet-stream';
          } else if (name.startsWith('lib/')) {
            const l = LIBS[name.slice(4).replace(/\.js$/, '')];
            body = l && text(l.file);
          } else {
            const ver = { ...VER, b: 'dev' };
            body = legacy({ lib: k => `${DEV}lib/${k}.js`, hafs: `${DEV}hafs.bin`, ver }).find(
              p => p.name + '.js' === name
            )?.code;
          }
          if (body == null) return next();
          res.setHeader('Content-Type', type);
          res.setHeader('Cache-Control', 'no-store');
          res.end(body);
        } catch (e) {
          next(e);
        }
      });
    },

    handleHotUpdate({ file, server }) {
      if (LEGACY.some(n => path.resolve(file) === path.join(ROOT, 'src', n + '.js'))) {
        server.ws.send({ type: 'full-reload' });
        return [];
      }
    },

    generateBundle(_o, bundle) {
      const page = bundle['index.html'];
      if (!page || page.type !== 'asset') throw new Error('index.html missing from bundle');
      let html = String(page.source);
      /* الأقسام القديمة في آخر الصفحة كتلًا، يشغّلها src/data/boot.ts بعد أن يجهز مخزن البيانات */
      if (!html.includes('</body>') || !html.includes('</head>')) throw new Error('</body> or </head> missing');
      html = html.replace('</body>', () => tags + '\n</body>');
      if (head) html = html.replace('</head>', () => head + '\n</head>');
      if (mode === 'portable') {
        /* أجزاء التطبيق تُعلَّم، فيعرف زر «نزّل نسخة من التطبيق» ما يحفظه مما أضافته صفحة تستضيفه */
        html = html
          .replace(/<style(?![^>]*data-app)/g, '<style data-app')
          .replace(/<script type="module"/g, '<script data-app type="module"');
      }
      page.source = html;
      if (mode !== 'site') return;

      for (const f of ICON_FILES)
        this.emitFile({ type: 'asset', fileName: 'icons/' + f, source: read('vendor/icons/' + f) });
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(MANIFEST, null, 1) });
      this.emitFile({ type: 'asset', fileName: '.nojekyll', source: '' });
      /* نسخة الملف الواحد بجانب التطبيق: يحفظها زر «نزّل نسخة من التطبيق» */
      const portable = path.join(ROOT, 'dist/index.html');
      if (!fs.existsSync(portable)) throw new Error('build the portable copy first: vite build --mode portable');
      const ph = fs.readFileSync(portable, 'utf8');
      if (!ph.includes(`"${VER.b}"`))
        throw new Error('dist/index.html is from another build; rebuild both (npm run build)');
      this.emitFile({ type: 'asset', fileName: PORTABLE_NAME, source: ph });
      /* عامل الخدمة يعرف كل ملفات هذا الإصدار */
      const files = [
        './index.html',
        './manifest.webmanifest',
        ...ICON_FILES.map(f => './icons/' + f),
        ...Object.keys(bundle)
          .filter(f => f.startsWith('assets/'))
          .sort()
          .map(f => './' + f)
      ];
      const sw = text('src/sw.js')
        .replace('__BUILD__', VER.b)
        .replace('__FILES__', JSON.stringify(files))
        .replace('__PORTABLE__', JSON.stringify('./' + PORTABLE_NAME));
      if (/__(BUILD|FILES|PORTABLE)__/.test(sw)) throw new Error('sw.js placeholders');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    }
  };
}
