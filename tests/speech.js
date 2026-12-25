/* تسجيل مولَّد للاختبار وحده يشبه الكلام: مقاطع قصيرة بتوافقيات وبينها حبسات حروف (٥٠–٩٠ مللي ثانية)،
   وضوضاء خلفية دائمة، ونَفَس في السكتات. يعيد مواضع السكتات الحقيقية ليُقاس عليها. */
const fs = require('fs');
/** segs: ['s', ثوانٍ] كلام · ['p', ثوانٍ] سكتة · ['b', ثوانٍ] سكتة فيها نَفَس · ['z', ثوانٍ] صمت رقمي تام */
function speech(file, segs, { rate = 24000, noise = 60, seed = 7 } = {}) {
  let r = seed;
  const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  const n = segs.reduce((s, x) => s + Math.round(x[1] * rate), 0),
    b = Buffer.alloc(44 + n * 2),
    gaps = [];
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  let o = 0;
  for (const [k, sec] of segs) {
    const m = Math.round(sec * rate);
    if (k !== 's') gaps.push([o / rate, (o + m) / rate]);
    let left = 0,
      f = 0,
      amp = 0,
      len = 0,
      mute = false;
    for (let i = 0; i < m; i++, o++) {
      let x = 0;
      if (k === 's') {
        if (!left) {
          /* لا حبسة في أول الكلام ولا في آخره */
          mute = !mute && i > 0 && m - i > rate * 0.4 && rnd() > 0.2;
          len = left = Math.min(m - i, Math.round(rate * (mute ? 0.07 + 0.02 * rnd() : 0.19 + 0.06 * rnd())));
          f = 150 + 50 * rnd();
          amp = 7000 + 3500 * rnd();
        }
        const p = (len - left) / len;
        if (!mute)
          for (let h = 1; h < 6; h++)
            x += (Math.sin((2 * Math.PI * f * h * i) / rate) / h) * amp * Math.min(1, p * 12, (1 - p) * 12 + 0.02);
        left--;
      } else if (k === 'b') {
        const p = i / m;
        if (p > 0.3 && p < 0.7) x = rnd() * 260;
      }
      if (k !== 'z') x += rnd() * noise;
      b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x))), 44 + o * 2);
    }
  }
  fs.writeFileSync(file, b);
  return { file, gaps, dur: n / rate };
}
module.exports = { speech };
