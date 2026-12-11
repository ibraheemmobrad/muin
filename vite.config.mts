// بناء مُعين المعلّم بـ Vite: نسختان من المصدر نفسه (انظر tools/vite-muin.mts)
//   npm run build            ← النسختان معًا: الملف الواحد (dist/index.html) ثم الرابط المثبت (site/)
//   npm run dev              ← خادم التطوير
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { muin, type Mode } from './tools/vite-muin.mts';

export default defineConfig(({ mode }) => {
  const m: Mode = mode === 'portable' ? 'portable' : 'site';
  return {
    root: 'src',
    base: './',
    publicDir: false,
    plugins: m === 'portable' ? [viteSingleFile({ removeViteModuleLoader: true }), muin(m)] : [muin(m)],
    build: {
      outDir: m === 'portable' ? '../dist' : '../site',
      emptyOutDir: true,
      /* في الملف الواحد يُضمَّن كل شيء، وفي الرابط يبقى كل ملف وحده فيُحفظ ويُحدَّث وحده */
      assetsInlineLimit: m === 'portable' ? Number.MAX_SAFE_INTEGER : 0,
      target: 'es2022',
      modulePreload: false,
      reportCompressedSize: false
    }
  };
});
