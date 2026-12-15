// اختبارات مصمم الكتب: ترتيب الصفحات (لا آية تُقطع، ولا بيت، ولا عنوان وحده في آخر الصفحة، ولا نص خارج حدوده)،
// والحفظ والنسخ الاحتياطي، والشاشات بقارئ الشاشة: ما يُعلَن بعد كل خطوة، وبقاء التركيز، وملف PDF.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/book.test.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..'),{FILE,external}=require('./lib');const {PDFDocument}=require(path.join(ROOT,'node_modules/pdf-lib'));
const results=[];let browser;const t0=Date.now();
async function T(name,fn){if(process.env.ONLY&&!process.env.ONLY.split(',').some(x=>name.startsWith(x)))return;try{await fn();results.push(['✅',name])}catch(e){results.push(['❌',name,String(e&&e.message||e).split('\n')[0].slice(0,500)])}process.stdout.write('.')}
const ok=(c,m)=>{if(!c)throw new Error(typeof m==='string'?m:JSON.stringify(m))};
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m?m+': ':'')+JSON.stringify(a)+' ≠ '+JSON.stringify(b));
async function page(o={}){const ctx=o.ctx||await browser.newContext({viewport:o.vp||{width:390,height:844},acceptDownloads:true});const p=await ctx.newPage();p.errors=[];
 p.on('pageerror',e=>p.errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR/.test(m.text()))p.errors.push('console: '+m.text())});
 await p.route(external,r=>r.abort());await p.goto(FILE);await p.waitForSelector('body[data-ready]',{timeout:60000});return p}
const close=p=>p.context().close();
const noErr=p=>ok(!p.errors.length,'أخطاء في الصفحة: '+p.errors.join(' | '));
const hush=p=>p.evaluate(()=>{document.getElementById('status').textContent=''});
async function said(p,re,ms=20000){try{const h=await p.waitForFunction(src=>{const t=document.getElementById('status').textContent;return new RegExp(src).test(t)&&t},re.source,{timeout:ms});return await h.jsonValue()}
 catch(e){throw new Error('لم يُعلَن '+re+' — المعلَن: «'+await p.textContent('#status')+'»')}}
const cur=p=>p.evaluate(()=>App.current());
const focused=p=>p.evaluate(()=>document.activeElement&&document.activeElement.id);
/* كتاب للتجربة يُبنى في الصفحة: fill دالة تُنفَّذ هناك على الكتاب (b) والنموذج (M) */
const mkBook=(p,kind,fill,arg)=>p.evaluate(async([kind,fill,arg])=>{const B=window.Books,M=B.M;B.create(kind);const b=B.cur;new Function('b','M','arg',fill)(b,M,arg);await B.relayout();return B.lay.pages.length},[kind,fill,arg||null]);
/* كل ما في الصفحات: قطع كل صفحة بنوعها وموضعها، والمحتوى الذي حولها */
const pieces=p=>p.evaluate(()=>{const L=Books.lay;return{G:L.G,probs:L.probs,lessons:L.lessons,pages:L.pages.map(pg=>({key:pg.T.key,y:pg.y,ps:pg.pieces.map(q=>({k:q.it.kind,l:q.it.lesson,y:q.y,h:q.f.h,first:q.f.first,last:q.f.last,part:q.f.part||'',rows:q.f.rows.length,label:q.it.label,forced:q.f.forced||''}))}))}});
const FILL_Q=`b.title='كتاب الحفظ';const L=b.units[0].lessons;const l=L[0];l.t='النبأ';l.secs[0].s=78;l.secs[0].a=1;l.secs[0].b=40;
 l.secs[1].t='الكلمة: معناها\\nعمّ: عن أي شيء\\nمهادًا: فراشًا';l.secs[1].rows=M.tableRows(l.secs[1].t,':');l.secs[2].t='مثال لسبب النزول.';
 const l2=M.freshLesson(b.tpl,'البقرة');l2.secs[0].s=2;l2.secs[0].a=1;l2.secs[0].b=60;L.push(l2);
 const l3=M.freshLesson(b.tpl,'النازعات');l3.secs[0].s=79;l3.secs[0].a=1;l3.secs[0].b=46;L.push(l3);`;

(async()=>{browser=await chromium.launch();

/* ---------- ١) ترتيب الصفحات ---------- */
await T('1.1 الآيات لا تُقطع إلا عند نهاية آية: أجزاء كل سورة متصلة بلا تكرار ولا نقص، والبسملة في أول السورة',async()=>{const p=await page();
 await mkBook(p,'quran',FILL_Q);const P=await pieces(p);
 const got={};for(const pg of P.pages)for(const q of pg.ps)if(q.k==='quran'){const m=q.part.match(/\(([٠-٩]+)(?:–([٠-٩]+))?\)/);ok(m,'جزء بلا آيات '+q.part);const n=s=>+s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));(got[q.l]=got[q.l]||[]).push([n(m[1]),n(m[2]||m[1]),q.forced])}
 const want={0:[1,40],1:[1,60],2:[1,46]};for(const l in want){const g=got[l];ok(g&&g.length,'لا آيات في الدرس '+l);ok(g[0][0]===want[l][0]&&g[g.length-1][1]===want[l][1],'الدرس '+l+' '+JSON.stringify(g));
  for(let i=1;i<g.length;i++)ok(g[i][0]===g[i-1][1]+1,'فجوة أو تكرار في الدرس '+l+': '+JSON.stringify(g));ok(g.every(x=>!x[2]),'آية قُطعت '+JSON.stringify(g))}
 ok(got[1].length>=3,'البقرة ١–٦٠ في صفحات قليلة: '+got[1].length);
 const d=await p.evaluate(()=>Books.E.describePage(Books.lay,Books.lay.pages[Books.lay.lessons[1].p0]));ok(/^الصفحة [٠-٩]+ بلون [؀-ۿ]+: تتمة آيات سورة البقرة \([٠-٩]+–[٠-٩]+\)، (نحو|الصفحة)/.test(d),d);
 noErr(p);await close(p)});

await T('1.2 لا شيء خارج حدود الصفحة، ولا عنوان أو رأس درس وحده في آخر صفحة، ولا صفحة فارغة',async()=>{const p=await page();
 await mkBook(p,'quran',FILL_Q);const P=await pieces(p);const G=P.G;
 P.pages.forEach((pg,i)=>{ok(pg.ps.length,'صفحة فارغة '+(i+1));pg.ps.forEach(q=>ok(q.y>=G.y0-0.5&&q.y+q.h<=G.y1+0.5,'الصفحة '+(i+1)+': '+q.k+' من '+Math.round(q.y)+' إلى '+Math.round(q.y+q.h)+' والحد '+Math.round(G.y1)));
  const last=pg.ps[pg.ps.length-1];ok(pg.ps.length===1||!['label','lesson','unit','head'].includes(last.k),'الصفحة '+(i+1)+' تنتهي بـ'+last.k)});
 ok(!P.probs.some(x=>x.lvl==='err'),JSON.stringify(P.probs));noErr(p);await close(p)});

await T('1.3 كل نص مرسوم داخل الإطار في الهويات الاثنتي عشرة والمقاسين وأحجام الخط',async()=>{const p=await page();
 const bad=await p.evaluate(async()=>{const B=Books,M=B.M,E=B.E,out=[];B.create('mutoon');const b=B.cur,l=b.units[0].lessons[0];
  l.t='درس بعنوان طويل نسبيًا ليختبر التفاف عنوان الدرس على أكثر من سطر في الرأس';l.secs[0].t='يقول راجي رحمة الغفور * دومًا سليمان هو الجمزوري\nالحمد لله مصليًا على * محمد وآله ومن تلا';l.secs[0].rows=M.poemRows(l.secs[0].t);
  l.secs[1].t='فقرة '.repeat(120);l.secs[2].t='احفظ '.repeat(40);
  for(const k of['quran','hadith','dhikr','table','list']){const s=M.freshSec(k,{title:'قسم '+k});l.secs.push(s)}
  const S=l.secs;S[3].s=2;S[3].a=255;S[3].b=257;S[4].rawi='عن عمر رضي الله عنه قال:';S[4].t='إنما الأعمال بالنيات وإنما لكل امرئ ما نوى '.repeat(3);S[4].src='متفق عليه';
  S[5].t='سبحان الله وبحمده';S[5].n='مئة مرة';S[5].fadl='حُطّت خطاياه وإن كانت مثل زبد البحر';S[5].src='متفق عليه';S[6].t='أ: ب: ج\n'+Array.from({length:30},(_,i)=>'كلمة '+i+': معنى طويل بعض الشيء '+i+': ملاحظة').join('\n');S[6].rows=M.tableRows(S[6].t,':');S[7].t='بند أول\nبند ثان طويل '.repeat(3);
  const c=document.createElement('canvas'),x=c.getContext('2d'),of=x.fillText;
  for(const id of PlanDraw.KEYS)for(const size of['a4','a5'])for(const fs of(id==='emerald'?['s','m','l','xl']:['m'])){b.look=M.normLook({...b.look,id,size,fs,color:'book'});
   const lay=await E.layout(b),G=lay.G,k=0.2;c.width=Math.round(G.W*k);c.height=Math.round(G.H*k);
   x.fillText=function(t,X,Y){const tr=this.getTransform(),w=this.measureText(t).width*tr.a,al=this.textAlign,px=tr.e+X*tr.a,left=al==='right'?px-w:al==='center'?px-w/2:px;
    if(String(t).trim()&&(left<G.x0*k-3||left+w>G.x1*k+3))out.push(id+'/'+size+'/'+fs+': «'+String(t).slice(0,20)+'» من '+Math.round(left)+' إلى '+Math.round(left+w)+' والحدود '+Math.round(G.x0*k)+'–'+Math.round(G.x1*k));return of.call(this,t,X,Y)};
   for(const pg of lay.pages)E.drawPage(x,lay,pg,k);x.fillText=of;if(lay.probs.some(q=>q.lvl==='err'))out.push(id+'/'+size+'/'+fs+': '+lay.probs.map(q=>q.msg).join(' '))}
  return out});
 ok(!bad.length,bad.length+' — '+bad.slice(0,4).join(' | '));noErr(p);await close(p)});

await T('1.4 الجدول الطويل ينقسم بين الصفحات ويتكرر صف عناوينه، والبيت لا يُقطع، والعنوان الفرعي يبقى مع ما بعده',async()=>{const p=await page();
 await mkBook(p,'hadith',`const l=b.units[0].lessons[0];l.secs[0].t='نص';l.secs[1].t='الكلمة: معناها\\n'+Array.from({length:70},(_,i)=>'كلمة '+(i+1)+': معناها').join('\\n');l.secs[1].rows=M.tableRows(l.secs[1].t,':');
  const po=M.freshSec('poem',{title:'منظومة'});po.t=Array.from({length:60},(_,i)=>'صدر البيت رقم '+(i+1)+' * وعجز البيت رقم '+(i+1)).join('\\n');po.rows=M.poemRows(po.t);l.secs.push(po);`);
 const P=await pieces(p);const tb=P.pages.flatMap(pg=>pg.ps).filter(q=>q.k==='table');ok(tb.length>=2,'الجدول في صفحة واحدة');eq(tb.reduce((a,q)=>a+q.rows,0),70,'صفوف الجدول');
 const top=await p.evaluate(()=>{const it=Books.lay.pages.flatMap(pg=>pg.pieces).find(q=>q.it.kind==='table'&&!q.f.first);return it&&it.it.top(false)});ok(top>0,'لا صف عناوين في تتمة الجدول');
 const po=P.pages.flatMap(pg=>pg.ps).filter(q=>q.k==='poem');ok(po.length>=2,'الأبيات في صفحة واحدة');eq(po.reduce((a,q)=>a+q.rows,0),60,'الأبيات صف لكل بيت');
 const d=await p.evaluate(()=>{const L=Books.lay;return L.pages.map(pg=>Books.E.describePage(L,pg)).join(' ')});ok(/تتمة جدول فيه [٠-٩]+ صف/.test(d)&&/تتمة الأبيات: [٠-٩]+ (أبيات|بيتًا)/.test(d),d);
 noErr(p);await close(p)});

await T('1.5 الفحص: آية أطول من الصفحة تُقسم وتُذكر، والمدى الخاطئ يُصحَّح ويُذكر، والقسم الفارغ لا يُطبع، والدرس الفارغ يُذكر',async()=>{const p=await page();
 await mkBook(p,'quran',`b.look.size='a5';b.look.fs='xl';const L=b.units[0].lessons;L[0].secs[0].s=2;L[0].secs[0].a=282;L[0].secs[0].b=282;
  const l2=M.freshLesson(b.tpl);l2.secs[0].s=114;l2.secs[0].a=3;l2.secs[0].b=9;L.push(l2);const l3=M.freshLesson(b.tpl);l3.secs[0].s=112;l3.secs[0].a=4;l3.secs[0].b=2;L.push(l3);L.push(M.freshLesson(b.tpl));`);
 const P=await pieces(p),m=P.probs.map(x=>x.msg).join(' | ');
 ok(/الدرس ١: الآية ٢٨٢ أطول من صفحة، فقُسمت بين صفحتين\./.test(m),m);ok(/الدرس ٢: سورة الناس فيها ٦ آية، فأُخذت الآيات إلى آخرها\./.test(m),m);
 ok(/الدرس ٣: نهاية الآيات قبل بدايتها في سورة الإخلاص\./.test(m),m);ok(/الدرس ٤: لا محتوى فيه بعد\./.test(m),m);
 ok(!P.pages.flatMap(pg=>pg.ps).some(q=>q.k==='table'||q.k==='box'),'قسم فارغ طُبع');noErr(p);await close(p)});

await T('1.6 الألوان: لون للكتاب، أو لكل وحدة، أو لكل درس، والدرس الملوّن يبدأ في صفحة جديدة',async()=>{const p=await page();
 const r=await p.evaluate(async()=>{const B=Books,M=B.M;B.create('lessons');const b=B.cur;b.unitsOn=true;b.units[0].t='الأولى';b.units[0].lessons[0].secs[0].t='نص قصير';
  b.units[0].lessons.push(M.freshLesson(b.tpl));b.units[0].lessons[1].secs[0].t='نص ثان';b.units.push({id:'u2',t:'الثانية',lessons:[M.freshLesson(b.tpl)]});b.units[1].lessons[0].secs[0].t='نص ثالث';
  const o={};for(const c of['book','unit','lesson']){b.look.color=c;b.look.newPage=false;await B.relayout();const L=B.lay;o[c]=L.lessons.map(a=>L.pages[a.p0-1].T.key+'@'+a.p0)}return o});
 const k=a=>a.map(x=>x.split('@')[0]),pg=a=>a.map(x=>+x.split('@')[1]);
 eq(new Set(k(r.book)).size,1,'لون الكتاب');ok(k(r.unit)[0]===k(r.unit)[1]&&k(r.unit)[1]!==k(r.unit)[2],'لون الوحدة '+r.unit);ok(new Set(k(r.lesson)).size===3,'لون الدرس '+r.lesson);
 ok(pg(r.book)[0]===pg(r.book)[1],'مع لون واحد وبلا صفحة جديدة يتتابع الدرسان في صفحة '+r.book);ok(pg(r.lesson)[1]>pg(r.lesson)[0],'الدرس الملوّن في صفحة جديدة '+r.lesson);noErr(p);await close(p)});

await T('1.7 الرسم ثابت: الصفحة نفسها تُرسم بالبكسلات نفسها كل مرة',async()=>{const p=await page();await mkBook(p,'kids',`b.units[0].lessons[0].secs[0].t='نشاط';`);
 const h=await p.evaluate(()=>{const f=()=>{const c=Books.E.canvasOf(Books.lay,Books.lay.pages[0],0.15),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=0;for(let i=0;i<d.length;i+=7)s=(s*31+d[i])>>>0;return s};return[f(),f()]});
 eq(h[0],h[1],'بصمة الرسم');noErr(p);await close(p)});

/* ---------- ٢) الحفظ ---------- */
await T('2.1 الكتاب يُحفظ بعد كل تعديل ويبقى بعد إعادة الفتح، والقسم من نوع لا يعرفه الإصدار يبقى كما هو',async()=>{const ctx=await browser.newContext({viewport:{width:390,height:844}});let p=await page({ctx});
 const id=await p.evaluate(async()=>{Books.create('quran');const b=Books.cur;b.secret={x:1};b.units[0].lessons[0].secs.push({id:'sx',k:'future',title:'نوع جديد',z:[1,2]});Books.cur.title='محفوظ';
  /* يُحفظ عبر التعديل المعتاد */Books.openLesson(b.units[0].lessons[0].id);await new Promise(r=>setTimeout(r,50));return b.id});
 await p.fill('#b-lt','درس محفوظ');await p.waitForTimeout(300);await p.evaluate(()=>Store.flush());
 const k=await p.evaluate(id=>[Store.get('muin-book-'+id),Store.get('muin-books')],id);ok(k[0]&&k[1],'لم يُحفظ');ok(JSON.parse(k[1]).list.some(e=>e.id===id&&e.n===1),k[1]);
 await p.close();p=await page({ctx});const b=await p.evaluate(id=>{const L=Books.list;Books.open(id);return{inList:L.some(e=>e.id===id),b:Books.cur}},id);
 ok(b.inList,'ليس في القائمة');eq(b.b.units[0].lessons[0].t,'درس محفوظ');const fx=b.b.units[0].lessons[0].secs.find(s=>s.k==='future');ok(fx&&fx.z&&fx.z[1]===2,'القسم المجهول '+JSON.stringify(fx));
 const pr=await p.evaluate(async()=>{await Books.relayout();return Books.lay.probs.map(x=>x.msg).join(' ')});ok(/نوع لا يعرفه هذا الإصدار/.test(pr),pr);noErr(p);await ctx.close()});

await T('2.2 فهرس تالف يُصلح من الكتب المحفوظة، وكتاب تالف لا يكسر القائمة',async()=>{const ctx=await browser.newContext({viewport:{width:390,height:844}});let p=await page({ctx});
 await p.evaluate(async()=>{Books.create('adhkar');Store.set('muin-books','{خطأ');Store.set('muin-book-bad','[1,2');await Store.flush()});await p.close();p=await page({ctx});
 const r=await p.evaluate(()=>({n:Books.list.length,kinds:Books.list.map(e=>e.kind)}));eq(r,{n:1,kinds:['adhkar']});noErr(p);await ctx.close()});

await T('2.3 النسخة الاحتياطية فيها الكتب وتُذكر، والاستعادة مع الإبقاء تضيف الكتاب وتُحدّث الأقدم',async()=>{const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const p=await page({ctx});
 await p.evaluate(async()=>{Books.create('quran');Books.cur.title='كتاب النسخة';Books.create('kids');await Store.flush()});
 await p.evaluate(()=>App.go('s-backup'));await hush(p);const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#bkSave')]);const f=await dl.path();
 const t=await said(p,/^حُفظت النسخة الاحتياطية/);ok(/وكتابان و/.test(t),t);
 const p2=await page();await p2.evaluate(async()=>{Books.create('blank');await Store.flush()});await p2.evaluate(()=>App.go('s-backup'));
 await p2.setInputFiles('#bkFile',f);const info=await said(p2,/^نسخة محفوظة/);ok(/وكتابان و/.test(info),info);
 await Promise.all([p2.waitForEvent('load'),p2.click('#bkMerge')]);await p2.waitForSelector('body[data-ready]');const m=await said(p2,/^اكتملت الاستعادة/);ok(/أُضيف كتابان/.test(m),m);
 eq(await p2.evaluate(()=>Books.list.length),3,'الكتب بعد الدمج');noErr(p);await close(p2);await ctx.close()});

/* ---------- ٣) الشاشات ---------- */
await T('3.1 «كتبي» من تبويب التصميم: القوالب السبعة، وكتاب جديد يُفتح ويُعلَن، وملخص الكتاب',async()=>{const p=await page();
 await p.evaluate(()=>App.tab('design'));await p.click('#d-books');eq(await cur(p),'b-list');ok(/لا كتب بعد/.test(await p.textContent('#b-listHint')),'التلميح');
 eq((await p.$$('[id^=b-new-]')).length,7,'القوالب');await hush(p);await p.click('#b-new-quran');eq(await cur(p),'b-hub');
 ok(/^كتاب جديد: كتاب حفظ القرآن، فيه درس واحد بأقسام القالب/.test(await said(p,/^كتاب جديد/)),'الإعلان');
 await p.waitForFunction(()=>/^الكتاب صفحة واحدة بمقاس A4، فيه درس واحد\. الهوية زمرّدي، ولون لكل درس\./.test(document.getElementById('b-sum').textContent));
 eq(await p.textContent('#scrTitle'),'كتاب الحفظ');await hush(p);await p.click('#b-sumBtn');await said(p,/^الكتاب صفحة واحدة/);
 await p.evaluate(()=>App.go('b-list'));ok(/عندك كتاب واحد/.test(await p.textContent('#b-listHint')),'القائمة');noErr(p);await close(p)});

await T('3.2 محرر الدرس: السورة والآيات بالتحقق المسموع، والجدول يُفهم ويُقال، وإضافة قسم ونقله يُعلَنان ويبقى التركيز، والتراجع',async()=>{const p=await page();
 await p.evaluate(()=>{Books.create('quran');Books.openLesson(Books.cur.units[0].lessons[0].id)});await p.waitForSelector('#b-lt');eq(await cur(p),'b-lesson');eq(await p.textContent('#scrTitle'),'الدرس ١');
 const sid=await p.evaluate(()=>Books.cur.units[0].lessons[0].secs[0].id);await p.waitForSelector('#b-qs-'+sid);await hush(p);
 await p.selectOption('#b-qs-'+sid,'78');ok(/^سورة النبإ، ٤٠ آية\. أُخذت الآيات من ١ إلى ١٠، وغيّر «إلى الآية» كما تشاء\. الدرس ١ في الصفحة ١\.$/.test(await said(p,/^سورة النبإ/)),'إعلان السورة');
 await p.fill('#b-qb-'+sid,'١٦');const chk=await p.textContent('#b-qchk-'+sid);ok(/^سورة النبإ، من الآية ١ إلى ١٦، ١٦ آية\. أولها: «عَمَّ يَتَسَآءَلُونَ عَنِ ٱلنَّبَإِ», وآخرها|^سورة النبإ، من الآية ١ إلى ١٦، ١٦ آية\. أولها: «.+»، وآخرها: «.+»\.$/.test(chk),chk);
 await p.fill('#b-qb-'+sid,'٥٠');ok(/في السورة ٤٠ آية فقط\./.test(await p.textContent('#b-qchk-'+sid)),'تنبيه المدى');await p.fill('#b-qb-'+sid,'١٦');
 const tid=await p.evaluate(()=>Books.cur.units[0].lessons[0].secs[1].id);ok((await p.inputValue('#b-t-'+tid)).startsWith('الكلمة: معناها'),'نص الجدول من النموذج');
 await p.fill('#b-t-'+tid,'الكلمة: معناها\nعمّ: عن أي شيء\nمهادًا: فراشًا');eq(await p.textContent('#b-tsay-'+tid),'فهمت عمودين، وصفين، عناوينها: الكلمة، معناها.');
 await hush(p);await p.selectOption('#b-addSecK','hadith');ok(/الراوي/.test(await p.textContent('#b-addSecH')),'وصف النوع');await p.click('#b-addSec');
 ok(/^أُضيف قسم «حديث» في آخر الدرس\. الدرس ١ في /.test(await said(p,/^أُضيف قسم/)),'إعلان الإضافة');
 const hid=await p.evaluate(()=>{const s=Books.cur.units[0].lessons[0].secs;return s[s.length-1].id});await p.waitForFunction(id=>document.activeElement&&document.activeElement.id==='b-sec-'+id||document.activeElement.closest&&document.activeElement.closest('#b-sec-'+id),hid).catch(()=>{});
 await hush(p);await p.click('#b-smvu-'+hid);eq(await said(p,/^صار حديث/),'صار حديث القسم ٣ من ٤. الدرس ١ في الصفحة ١.','إعلان النقل');await p.waitForTimeout(100);eq(await focused(p),'b-smvu-'+hid,'التركيز بعد النقل');
 eq(await p.evaluate(()=>Books.cur.units[0].lessons[0].secs.map(s=>s.k)),['quran','table','hadith','box']);
 await hush(p);await p.evaluate(()=>App.go('b-hub'));await p.click('#b-undo');await said(p,/^تراجعت عن آخر تعديل\. الكتاب الآن صفحة واحدة\.$/);eq(await p.evaluate(()=>Books.cur.units[0].lessons[0].secs.map(s=>s.k)),['quran','table','box','hadith'],'بعد التراجع');
 noErr(p);await close(p)});

await T('3.3 الدروس والوحدات: إضافة درس ونقله وحذفه بتأكيد، والوحدات تُضاف وتُحذف فتنتقل دروسها',async()=>{const p=await page();
 await p.evaluate(()=>{Books.create('lessons');App.go('b-lessons')});await p.waitForSelector('#b-addLesson');await hush(p);await p.click('#b-addLesson');
 ok(/^أُضيف الدرس ٢ بأقسام نموذج الدرس\./.test(await said(p,/^أُضيف الدرس/)),'إعلان الدرس');const ids=await p.evaluate(()=>Books.cur.units[0].lessons.map(l=>l.id));
 await hush(p);await p.click('#b-lmvu-'+ids[1]);await said(p,/^صار الدرس ١\./);eq(await p.evaluate(()=>Books.cur.units[0].lessons.map(l=>l.id)),[ids[1],ids[0]]);
 await hush(p);await p.click('[aria-label="احذف الدرس ٢"]');await said(p,/^سيُحذف الدرس ٢ بكل أقسامه/);await p.click('[aria-label="تأكيد: احذف الدرس ٢"]');await said(p,/^حُذف الدرس ٢\. يمكنك التراجع\./);
 eq(await p.evaluate(()=>Books.cur.units[0].lessons.length),1);
 await hush(p);await p.check('#b-unitsOn');await said(p,/^الكتاب مقسّم إلى وحدات، وفيه وحدة واحدة\./);await hush(p);await p.click('#b-addLesson');await said(p,/^أُضيفت الوحدة ٢، وفيها درس جديد/);
 const u=await p.evaluate(()=>Books.cur.units.map(u=>u.id));await p.fill('#b-ut-'+u[1],'العقيدة');await hush(p);await p.click('[aria-label="احذف الوحدة الثانية: العقيدة وانقل دروسها"], [aria-label^="احذف الوحدة الثانية"]');
 ok(/^حُذفت الوحدة، وانتقلت دروسها إلى الوحدة ١\./.test(await said(p,/^حُذفت الوحدة/)),'حذف الوحدة');eq(await p.evaluate(()=>[Books.cur.units.length,Books.cur.units[0].lessons.length]),[1,2]);noErr(p);await close(p)});

await T('3.4 نموذج الدرس: إضافة قسم إليه وتطبيقه على كل الدروس دون حذف ما كُتب',async()=>{const p=await page();
 await p.evaluate(async()=>{Books.create('lessons');const b=Books.cur;b.units[0].lessons[0].secs[0].t='نص محفوظ';b.units[0].lessons.push(Books.M.freshLesson(b.tpl));await Books.relayout();App.go('b-tpl')});
 await p.waitForSelector('#b-addSlot');await p.selectOption('#b-addSlotK','list');await hush(p);await p.click('#b-addSlot');await said(p,/^أُضيف «قائمة» إلى نموذج الدرس/);
 await hush(p);await p.click('#b-applyTpl');eq(await said(p,/^طُبّق النموذج/),'طُبّق النموذج على درسين، وأُضيف قسمان. لم يُحذف شيء مما كتبت.');
 const r=await p.evaluate(()=>Books.cur.units[0].lessons.map(l=>l.secs.map(s=>s.k).join()+'|'+l.secs[0].t));eq(r,['para,box,list|نص محفوظ','para,box,list|']);
 await hush(p);await p.click('#b-applyTpl');await said(p,/^كل الدروس على النموذج، فلم يتغير شيء\.$/);noErr(p);await close(p)});

await T('3.5 الشكل: تغيير الهوية والمقاس وحجم الخط يُعلَن مع أثره على عدد الصفحات',async()=>{const p=await page();
 await mkBook(p,'quran',FILL_Q);await p.evaluate(()=>App.go('b-look'));await p.waitForSelector('#b-lookId');await hush(p);
 await p.selectOption('#b-lookId','navy');ok(/^الهوية: [؀-ۿ]+\./.test(await said(p,/^الهوية/)),'الهوية');const n0=await p.evaluate(()=>Books.lay.pages.length);
 await hush(p);await p.check('input[name=b-size][value=a5]');const m=await said(p,/^المقاس A5\./);ok(new RegExp('^المقاس A5\\. صار الكتاب .+ بعد أن كان ').test(m),m);ok(await p.evaluate(()=>Books.lay.pages.length)>n0,'A5 أكثر صفحات');
 await hush(p);await p.check('input[name=b-fs][value=xl]');await said(p,/^حجم الخط كبير جدًا\./);await hush(p);await p.selectOption('#b-tf','Reem Kufi');await said(p,/^خط العناوين: الكوفي\./);
 eq(await p.evaluate(()=>Books.cur.look),{id:'navy',color:'lesson',tint:1,size:'a5',fs:'xl',tf:'Reem Kufi',bf:'',newPage:true});noErr(p);await close(p)});

await T('3.6 الصفحات والفحص: وصف لكل صفحة وصورة مصغرة، وملاحظة الفحص تفتح الدرس',async()=>{const p=await page();
 await mkBook(p,'quran',`const L=b.units[0].lessons;L[0].secs[0].s=114;L[0].secs[0].a=1;L[0].secs[0].b=9;L.push(M.freshLesson(b.tpl));`);
 await p.evaluate(()=>App.go('b-pages'));await p.waitForSelector('.bk-pages li');const n=await p.evaluate(()=>Books.lay.pages.length);
 eq((await p.$$('.bk-pages li p')).length,n,'وصف لكل صفحة');await p.waitForFunction(n=>document.querySelectorAll('.bk-thumb canvas').length===n,n);
 ok(/^الصفحة ١ بلون زمرّدي: رأس الدرس ١ مع شارة رقمه، ثم «آيات الحفظ»: آيات سورة الناس \(١–٦\)/.test(await p.textContent('.bk-pages li p')),await p.textContent('.bk-pages li p'));
 const pr=await p.textContent('.bk-probs');ok(/الدرس ١: سورة الناس فيها ٦ آية/.test(pr)&&/الدرس ٢: لا محتوى فيه بعد\./.test(pr),pr);
 await p.click('.bk-probs li:nth-child(2) button');eq(await cur(p),'b-lesson');eq(await p.textContent('#scrTitle'),'الدرس ٢');noErr(p);await close(p)});

await T('3.7 PDF للطباعة بعدد الصفحات ومقاس A4، والأخف أصغر حجمًا، ويُعلَن الحفظ',async()=>{const p=await page();
 const n=await mkBook(p,'quran',FILL_Q);await p.evaluate(()=>App.go('b-hub'));await hush(p);
 const [d1]=await Promise.all([p.waitForEvent('download',{timeout:120000}),p.click('#b-pdf')]);const f1=fs.readFileSync(await d1.path());ok(/^كتاب الحفظ\.pdf$/.test(d1.suggestedFilename()),d1.suggestedFilename());
 await said(p,/كتاب الحفظ\.pdf/,60000);const doc=await PDFDocument.load(f1);eq(doc.getPageCount(),n,'عدد الصفحات');const sz=doc.getPage(0).getSize();ok(Math.abs(sz.width-595.3)<1&&Math.abs(sz.height-841.9)<1,JSON.stringify(sz));
 await p.waitForFunction(()=>!document.getElementById('b-pdfLight').disabled);const [d2]=await Promise.all([p.waitForEvent('download',{timeout:120000}),p.click('#b-pdfLight')]);
 const f2=fs.readFileSync(await d2.path());ok(f2.length<f1.length*0.6,'الأخف '+f2.length+' والطباعة '+f1.length);noErr(p);await close(p)});

await T('3.8 ملف الكتاب: الاسم، والنسخ، والحذف بتأكيد',async()=>{const p=await page();
 await p.evaluate(()=>{Books.create('adhkar');App.go('b-file')});await p.fill('#b-fname','أذكار الصباح');await p.evaluate(()=>App.go('b-hub'));eq(await p.textContent('#scrTitle'),'أذكار الصباح');
 await p.evaluate(()=>App.go('b-file'));await hush(p);await p.click('#b-fDup');await said(p,/^نُسخ الكتاب، وأنت الآن في النسخة: أذكار الصباح \(نسخة\)\.$/);eq(await p.evaluate(()=>Books.list.length),2);
 await p.evaluate(()=>App.go('b-file'));await hush(p);await p.click('#b-fDel');await said(p,/^سيُحذف الكتاب/);await p.click('#b-fDel');await said(p,/^حُذف الكتاب «أذكار الصباح \(نسخة\)»\.$/);
 eq(await cur(p),'b-list');eq(await p.evaluate(()=>Books.list.map(e=>e.name)),['أذكار الصباح']);noErr(p);await close(p)});

await T('3.9 على شاشة هاتف صغيرة (٣٦٠ بكسل) لا يخرج شيء من شاشات الكتاب عن الشاشة',async()=>{const p=await page({vp:{width:360,height:740}});
 await mkBook(p,'quran',FILL_Q);const bad=[];for(const s of['b-list','b-hub','b-lessons','b-lesson','b-tpl','b-look','b-pages','b-file']){await p.evaluate(s=>{if(s==='b-lesson')Books.openLesson(Books.cur.units[0].lessons[0].id);else App.go(s)},s);await p.waitForTimeout(250);
  const w=await p.evaluate(()=>{const W=document.documentElement.clientWidth;return[...document.querySelectorAll('.screen:not([hidden]) *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>W+1||r.left<-1)}).map(e=>e.tagName+'#'+e.id).slice(0,3)});if(w.length)bad.push(s+': '+w.join(','))}
 ok(!bad.length,bad.join(' | '));noErr(p);await close(p)});

await browser.close();
const pass=results.filter(r=>r[0]==='✅').length,fail=results.length-pass;const secs=((Date.now()-t0)/1000).toFixed(0);
const md='# نتائج اختبارات مصمم الكتب\n\nنجح '+pass+' من '+results.length+(fail?'، وفشل '+fail:'')+' — '+secs+' ثانية\n\n'+results.map(r=>'- '+r[0]+' '+r[1]+(r[2]?'\n  - '+r[2]:'')).join('\n')+'\n';
fs.writeFileSync(require('./lib').results('book'),md);console.log('\n'+md);process.exit(fail?1:0)})().catch(async e=>{console.error(e);try{await browser.close()}catch(_){}process.exit(1)});
