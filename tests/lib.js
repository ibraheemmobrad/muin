// يجعل الاختبارات القديمة تعمل مع شاشات التطبيق: قبل أي تفاعل مع عنصر تُفتح الشاشة التي فيه.
// prefix: يضيف t- لمعرّفات قسم التجويد.
const mapSel=(s,prefix)=>prefix&&typeof s==='string'?s.replace(/#(?!t-|status\b|scrTitle\b|backBtn\b|selfBtn\b|appTheme\b)([A-Za-z_][\w-]*)/g,'#t-$1'):s;
function wrap(p,prefix){for(const m of ['click','fill','check','uncheck','selectOption','setInputFiles','focus','press','type','textContent','inputValue','getAttribute','isDisabled','isEnabled','$$eval','$eval','isVisible','isHidden','waitForSelector','dispatchEvent']){
  const o=p[m].bind(p);p[m]=async(sel,...a)=>{sel=mapSel(sel,prefix);
   if(typeof sel==='string'&&!['$$eval','$eval','textContent','getAttribute','inputValue','isDisabled','isEnabled','waitForSelector'].includes(m))
    await p.evaluate(s=>{const el=document.querySelector(s);if(el&&typeof App!=='undefined')App.reveal(el)},sel).catch(()=>{});
   return o(sel,...a)}}
 const oe=p.waitForEvent.bind(p);return p}
module.exports={wrap,mapSel};

// نسخة التطبيق التي تُختبر: الملف الواحد dist/index.html (الأصل)، أو الرابط المثبت site/ (APP=site)
// يُقدَّم من خادم محلي تحت /muin/ كما في GitHub Pages، وفيه عامل الخدمة والملفات المستقلة.
const fs=require('fs'),path=require('path'),http=require('http');
const ROOT=path.resolve(__dirname,'..'),APP=process.env.APP==='site'?'site':'portable';
let FILE='file://'+ROOT+'/dist/index.html',ORIGIN='';
if(APP==='site'){const SITE=path.join(ROOT,'site'),MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.ttf':'font/ttf','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json'};
 const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(SITE,u.startsWith('/muin/')?u.slice(6)||'index.html':'\0');
  if(!f.startsWith(SITE+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'max-age=600'});r.end(fs.readFileSync(f))}).listen(0);
 srv.unref();ORIGIN='http://127.0.0.1:'+srv.address().port;FILE=ORIGIN+'/muin/'}
/** طلب إلى خارج التطبيق: يُمنع في الاختبارات (يعمل التطبيق دون إنترنت) */
const external=u=>!(['file:','data:','blob:'].includes(u.protocol)||(ORIGIN&&u.origin===ORIGIN));
/** ملف النتائج: لكل نسخة ملفها */
const results=name=>path.join(__dirname,'results-'+name+(APP==='site'?'-site':'')+'.md');
Object.assign(module.exports,{APP,FILE,ORIGIN,external,results});
