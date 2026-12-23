// ألوان البطاقات على الشاشة (السرد والمِقرأة) وحساب الألوان: المزج والتباين ولون الكتابة. أدوات نقية.

export interface Col {
  l: string;
  c: string;
  c2: string;
}
export const COLORS: Record<string, Col> = {
  emerald: { l: 'الأخضر الزمردي', c: '#00a86b', c2: '#2ee59d' },
  lime: { l: 'الأخضر الليموني', c: '#5cbf00', c2: '#b4f03c' },
  turq: { l: 'الفيروزي', c: '#00acb3', c2: '#40e8d8' },
  sky: { l: 'الأزرق السماوي', c: '#0a96f0', c2: '#62d2ff' },
  royal: { l: 'الأزرق الملكي', c: '#2343f0', c2: '#5c8dff' },
  violet: { l: 'البنفسجي', c: '#7a2ff5', c2: '#b26cff' },
  fuchsia: { l: 'الوردي الفوشي', c: '#ec1280', c2: '#ff6cb6' },
  crimson: { l: 'الأحمر القاني', c: '#d4062a', c2: '#ff4f4f' },
  orange: { l: 'البرتقالي الناري', c: '#ff5a00', c2: '#ffa424' },
  sun: { l: 'الأصفر الشمسي', c: '#ffc200', c2: '#ffe45e' },
  gold: { l: 'الذهبي', c: '#c9970f', c2: '#f3d36a' },
  navy: { l: 'الكحلي', c: '#1b2a6b', c2: '#3c52ad' },
  maroon: { l: 'العنّابي', c: '#8a1538', c2: '#c4305f' },
  silver: { l: 'الفضي', c: '#768196', c2: '#b9c2d1' }
};
export const COLOR_KEYS = Object.keys(COLORS);
export const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = (a: number[]) =>
  '#' +
  a
    .map(v =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
/** يمزج اللون بلون آخر بنسبة t */
export const mix = (a: string, b: string, t: number) => {
  const x = rgb(a),
    y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const lum = (h: string) => {
  const [r, g, b] = rgb(h).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const lab = (h: string) => {
  const [r, g, b] = rgb(h).map(lin);
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047),
    y = f(r * 0.2126 + g * 0.7152 + b * 0.0722),
    z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
export const deltaE = (a: string, b: string) => {
  const x = lab(a),
    y = lab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
/** أقرب لون مسمّى، لوصف لون كتبه المعلّم برمزه */
export const nearest = (h: string) =>
  COLOR_KEYS.reduce((b, k) => (deltaE(h, COLORS[k].c) < deltaE(h, COLORS[b].c) ? k : b), COLOR_KEYS[0]);
export function colOf(k: string): Col {
  if (COLORS[k]) return COLORS[k];
  if (HEX.test(k)) {
    const c = k.toLowerCase();
    return { l: 'لونك ' + c + '، وهو قريب من ' + COLORS[nearest(c)].l, c, c2: mix(c, '#ffffff', 0.38) };
  }
  return COLORS.emerald;
}
/** لون الكتابة على خلفية متدرجة: الأبيض أو الداكن، أيهما أوضح على طرفيها */
export function inkOn(c: string, c2 = c) {
  const w = Math.min(contrast('#ffffff', c), contrast('#ffffff', c2)),
    k = Math.min(contrast('#12131c', c), contrast('#12131c', c2));
  return w >= k ? '#ffffff' : '#12131c';
}
/** يُغمَّق اللون حتى يُقرأ على خلفية فاتحة، أو يُفتَّح حتى يُقرأ على خلفية داكنة */
export function readable(c: string, bg: string, min = 3) {
  const dark = lum(bg) < 0.2,
    to = dark ? '#ffffff' : '#000000';
  let x = c;
  for (let t = 0.08; contrast(x, bg) < min && t <= 1; t += 0.08) x = mix(c, to, t);
  return x;
}
