// بناء مُعين المعلّم بـ Vite: الرابط المثبت (انظر tools/vite-muin.mts)
//   npm run build            ← يبني site/ (ما يُنشر على GitHub Pages)
//   npm run dev              ← خادم التطوير
import { defineConfig } from 'vite';
import { muin } from './tools/vite-muin.mts';

export default defineConfig({
  root: 'src',
  base: './',
  publicDir: false,
  plugins: [muin()],
  build: {
    outDir: '../site',
    emptyOutDir: true,
    /* كل ملف يبقى وحده فيُحفظ ويُحدَّث وحده */
    assetsInlineLimit: 0,
    target: 'es2022',
    modulePreload: false,
    reportCompressedSize: false
  }
});
