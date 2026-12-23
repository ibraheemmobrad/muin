// ما تشترك فيه بطاقات السرد والمِقرأة عند الرسم: تحميل خطوطها، وصورة PNG من اللوحة.

let fontsP: Promise<unknown> | null = null;
export function fonts() {
  return (fontsP =
    fontsP ||
    Promise.all(
      ['400 60px Lalezar', '700 60px "Readex Pro"', '500 60px "Readex Pro"', '400 60px Cairo', '700 60px Cairo'].map(
        s => document.fonts.load(s, 'أحمد المستوى ١٢').catch(() => null)
      )
    ));
}
export const toBlob = (cv: HTMLCanvasElement) =>
  new Promise<Blob>((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/png'));
