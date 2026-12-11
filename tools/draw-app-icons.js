// يرسم أيقونات التطبيق المثبَّت (PWA) — تشغيل: node tools/draw-app-icons.js
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const OUT = path.join(__dirname, '..', 'vendor', 'icons');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [name, size, mask] of [
    ['icon-512.png', 512, 0],
    ['icon-192.png', 192, 0],
    ['icon-180.png', 180, 1],
    ['icon-maskable-512.png', 512, 1],
    ['favicon-32.png', 32, 0]
  ]) {
    const u = await p.evaluate(
      ([S, mask]) => {
        const c = document.createElement('canvas');
        c.width = c.height = S;
        const g = c.getContext('2d');
        const k = S / 512;
        g.scale(k, k);
        // الخلفية: أخضر التطبيق، مستديرة الحواف في العادية وممتلئة في القابلة للقص
        const gr = g.createLinearGradient(0, 0, 0, 512);
        gr.addColorStop(0, '#13704f');
        gr.addColorStop(1, '#0b4a36');
        g.fillStyle = gr;
        if (mask) g.fillRect(0, 0, 512, 512);
        else {
          g.beginPath();
          g.roundRect(0, 0, 512, 512, 112);
          g.fill();
        }
        const z = mask ? 0.78 : 1;
        g.translate(256, 256);
        g.scale(z, z);
        g.translate(-256, -256);
        // كتاب مفتوح
        g.fillStyle = '#FFFDF6';
        g.strokeStyle = '#D9A520';
        g.lineWidth = 10;
        g.lineJoin = 'round';
        const page = dir => {
          g.beginPath();
          g.moveTo(256, 388);
          g.bezierCurveTo(256 - dir * 40, 360, 256 - dir * 110, 352, 256 - dir * 170, 366);
          g.lineTo(256 - dir * 170, 236);
          g.bezierCurveTo(256 - dir * 110, 222, 256 - dir * 40, 230, 256, 258);
          g.closePath();
          g.fill();
          g.stroke();
        };
        page(1);
        page(-1);
        g.strokeStyle = '#C9D8CF';
        g.lineWidth = 7;
        for (const d of [1, -1])
          for (let i = 0; i < 3; i++) {
            g.beginPath();
            const y = 282 + i * 30;
            g.moveTo(256 - d * 28, y + 8);
            g.quadraticCurveTo(256 - d * 90, y - 6, 256 - d * 145, y + 4);
            g.stroke();
          }
        // هلال ذهبي فوق الكتاب
        /* الهلال يُرسم على لوح منفصل حتى لا يثقب القصُّ الخلفية */ const o = document.createElement('canvas');
        o.width = o.height = 512;
        const q = o.getContext('2d');
        q.fillStyle = '#F2C230';
        q.beginPath();
        q.arc(256, 150, 74, 0, Math.PI * 2);
        q.fill();
        q.globalCompositeOperation = 'destination-out';
        q.beginPath();
        q.arc(284, 132, 64, 0, Math.PI * 2);
        q.fill();
        g.drawImage(o, 0, 0);
        g.fillStyle = '#F2C230';
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5,
            r = i % 2 ? 11 : 26;
          g.lineTo(300 + Math.cos(a) * r, 150 + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
        return c.toDataURL('image/png');
      },
      [size, mask]
    );
    fs.writeFileSync(path.join(OUT, name), Buffer.from(u.split(',')[1], 'base64'));
  }
  await b.close();
  console.log(fs.readdirSync(OUT).join(' '));
})();
