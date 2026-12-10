// اختبارات واجهة التطبيق: الشاشات والتبويب والرجوع وسهولة الوصول على الجوال
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..'),FILE='file://'+ROOT+'/dist/index.html';
const results=[];let browser;const t0=Date.now();
async function page(o={}){const ctx=await browser.newContext({viewport:o.vp||{width:390,height:844},colorScheme:o.dark?'dark':'light',acceptDownloads:true,hasTouch:!!o.touch});const p=await ctx.newPage();p.errors=[];p.net=[];
 p.on('pageerror',e=>p.errors.push(e.message));await p.route(/^(?!file:)/,r=>{p.net.push(r.request().url());r.abort()});await p.goto(FILE);await p.waitForSelector('body[data-ready]',{timeout:30000});
 if(!o.noPlan)await p.evaluate(()=>Plans.create({type:'madd',portion:'الحزب ٥١',u:'auto',halves:'less',ms:'auto'}));return p}
async function T(name,fn){try{await fn();results.push(['✅',name])}catch(e){results.push(['❌',name,String(e.message||e).split('\n')[0].slice(0,300)])}process.stdout.write('.')}
const ok=(c,m)=>{if(!c)throw new Error(m)};
const cur=p=>p.evaluate(()=>App.current());
const hub=async p=>{await p.click('.tabbar button[data-tab=tajweed]');await p.click('#t-lessonList li:first-child button')};
const visibleScreens=p=>p.$$eval('.screen',s=>s.filter(x=>!x.hidden).map(x=>x.id));
const SCREENS=['s-home','d-hub','d-content','d-look','d-edit','d-eye','t-lessons','t-new','t-hub','t-add','t-slide','t-seq','t-settings','t-bulk','t-export','t-file','s-more','t-quran','t-hl','t-outs','t-series','s-id','s-backup','s-guide','s-about','p-list','p-new','p-hub','p-rows','p-row','p-gen','p-head','p-cols','p-col','p-sched','p-text','p-look','p-export','p-file'];
const axe=async p=>{await p.addScriptTag({path:ROOT+'/node_modules/axe-core/axe.min.js'});return p.evaluate(async()=>(await axe.run()).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id+':'+v.nodes.length+' '+v.nodes[0].target))};
(async()=>{browser=await chromium.launch();
await T('1.1 يفتح على الرئيسية: شاشة واحدة ظاهرة، وعنوانها في الشريط العلوي، ولا رجوع',async()=>{const p=await page();ok(!p.errors.length,p.errors.join('|'));const v=await visibleScreens(p);ok(v.length===1&&v[0]==='s-home',v);
 ok(await p.textContent('#scrTitle')==='مُعين المعلّم','');ok(await p.isHidden('#backBtn'),'زر الرجوع ظاهر')});
await T('1.2 شريط التبويب: خمسة أقسام، والحالي معلَّم، والعنوان يتغير والتركيز ينتقل إليه',async()=>{const p=await page();const tabs=await p.$$eval('.tabbar button',b=>b.map(x=>x.textContent.trim()));ok(tabs.join(',')==='الرئيسية,التصميم,التجويد,الخطط,المزيد',tabs);
 for(const [t,title] of [['design','التصميم'],['tajweed','دروس التجويد'],['plans','الخطط'],['more','المزيد'],['home','مُعين المعلّم']]){await p.click(`.tabbar button[data-tab=${t}]`);ok(await p.textContent('#scrTitle')===title,t);
  ok(await p.getAttribute(`.tabbar button[data-tab=${t}]`,'aria-current')==='page','aria-current '+t);ok(await p.evaluate(()=>document.activeElement.id)==='scrTitle','التركيز '+t);ok((await visibleScreens(p)).length===1,'أكثر من شاشة')}});
await T('1.3 الدخول إلى شاشة فرعية يُظهر زر الرجوع، والرجوع يعيد للشاشة السابقة',async()=>{const p=await page();await p.click('.tabbar button[data-tab=design]');await p.click('[data-go=d-look]');ok(await cur(p)==='d-look','');ok(await p.isVisible('#backBtn'),'لا رجوع');
 await p.click('#backBtn');ok(await cur(p)==='d-hub','الرجوع');ok(await p.isHidden('#backBtn'),'')});
await T('1.4 الرجوع بمفتاح Esc وبـ Alt+سهم، والتنقل بين الأقسام بـ Alt+1..5',async()=>{const p=await page();await p.keyboard.press('Alt+3');ok(await cur(p)==='t-lessons','Alt+3');await p.click('#t-lessonList li:first-child button');ok(await cur(p)==='t-hub','فتح الدرس');await p.click('[data-go=t-export]');await p.keyboard.press('Escape');ok(await cur(p)==='t-hub','Esc');
 await p.click('[data-go=t-file]');await p.keyboard.press('Alt+ArrowLeft');ok(await cur(p)==='t-hub','Alt+Left');await p.keyboard.press('Alt+4');ok(await cur(p)==='p-list','Alt+4');await p.keyboard.press('Alt+5');ok(await cur(p)==='s-more','Alt+5')});
await T('1.5 Esc داخل حقل كتابة لا يخرج من الشاشة',async()=>{const p=await page();await p.click('.tabbar button[data-tab=design]');await p.click('[data-go=d-content]');await p.focus('#title');await p.keyboard.press('Escape');ok(await cur(p)==='d-content','خرج')});
await T('1.6 زر الرجوع في المتصفح أو الجوال يعيد للشاشة السابقة',async()=>{const p=await page();await p.click('.tabbar button[data-tab=design]');await p.click('[data-go=d-eye]');await p.goBack();await p.waitForTimeout(200);ok(await cur(p)==='d-hub',await cur(p))});
await T('1.7 بطاقات الرئيسية تفتح التصميم بالنوع المختار، ودرس التجويد',async()=>{const p=await page();await p.click('[data-new=letter]');ok(await cur(p)==='d-hub','');ok(await p.isChecked('input[name=type][value=letter]'),'النوع');
 await p.click('.tabbar button[data-tab=home]');await p.click('.tile[data-go=t-lessons]');ok(await cur(p)==='t-lessons','')});
await T('1.8 «تابع عملك» يذكر آخر تصميم وآخر درس',async()=>{const p=await page();await p.waitForTimeout(300);const a=await p.textContent('#homeDoc'),b=await p.textContent('#homeLesson');ok(/شهادة تقدير/.test(a),a);ok(/شرائح/.test(b),b)});
await T('1.9 كل شاشة لها عنوان، وكل شاشة فرعية يُرجَع منها',async()=>{const p=await page();for(const s of SCREENS){await p.evaluate(s=>App.go(s),s);ok((await p.textContent('#scrTitle')).trim().length>1,s);const root=await p.$eval('#'+s,e=>e.dataset.root!=null);ok(root===await p.isHidden('#backBtn'),'رجوع '+s)}});
// سهولة الوصول
await T('2.1 فحص axe لكل الشاشات (فاتح)',async()=>{const p=await page();const bad=[];await p.addScriptTag({path:ROOT+'/node_modules/axe-core/axe.min.js'});for(const s of SCREENS){await p.evaluate(s=>App.go(s),s);await p.waitForTimeout(150);
 const r=await p.evaluate(async()=>(await axe.run()).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id+':'+v.nodes[0].target));if(r.length)bad.push(s+' '+r.join(','))}ok(!bad.length,bad.join(' | '))});
await T('2.2 فحص axe لكل الشاشات (داكن)',async()=>{const p=await page({dark:1});const bad=[];await p.addScriptTag({path:ROOT+'/node_modules/axe-core/axe.min.js'});for(const s of SCREENS){await p.evaluate(s=>App.go(s),s);await p.waitForTimeout(150);
 const r=await p.evaluate(async()=>(await axe.run()).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id+':'+v.nodes[0].target));if(r.length)bad.push(s+' '+r.join(','))}ok(!bad.length,bad.join(' | '))});
await T('2.3 الشاشات المخفية لا تصلها لوحة المفاتيح ولا قارئ الشاشة',async()=>{const p=await page();const ids=new Set();for(let i=0;i<40;i++){await p.keyboard.press('Tab');ids.add(await p.evaluate(()=>{const s=document.activeElement.closest('.screen');return s?s.id:'-'}))}
 ids.delete('-');ok([...ids].every(x=>x==='s-home'),[...ids])});
await T('2.4 شريط التبويب منطقة تنقل لها اسم، وزر الرجوع له اسم',async()=>{const p=await page();ok(await p.getAttribute('.tabbar','aria-label')==='الأقسام','');ok(await p.getAttribute('#backBtn','aria-label')==='رجوع','')});
await T('2.5 الإعلانات تبقى في منطقة الحالة المقروءة، ويختفي شريطها بصريًا بعد قليل',async()=>{const p=await page();await hub(p);await p.click('#t-slides li:nth-child(2) button');await p.waitForTimeout(300);
 ok(await p.isVisible('#status'),'لا يظهر');ok(await p.getAttribute('#status','role')==='status','role');await p.waitForTimeout(9000);ok(await p.isHidden('#status'),'لم يختفِ')});
// الجوال
await T('3.1 الجوال (٣٩٠): لا تمرير أفقي في أي شاشة',async()=>{const p=await page();const bad=[];for(const s of SCREENS){await p.evaluate(s=>App.go(s),s);await p.waitForTimeout(80);const w=await p.evaluate(()=>document.documentElement.scrollWidth);if(w>391)bad.push(s+':'+w)}ok(!bad.length,bad.join(' '))});
await T('3.2 الجوال: كل زر ظاهر بارتفاع ٤٤ على الأقل للمس',async()=>{const p=await page();const bad=[];for(const s of SCREENS){await p.evaluate(s=>App.go(s),s);await p.waitForTimeout(80);
 const r=await p.evaluate(()=>[...document.querySelectorAll('button,select,input[type=text],input[type=number],textarea,summary')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<44).map(b=>(b.id||b.textContent.trim()).slice(0,20)));if(r.length)bad.push(s+':'+r.join('،'))}ok(!bad.length,bad.join(' | '))});
await T('3.3 شريط التبويب ثابت أسفل الشاشة، والمحتوى لا يختفي تحته',async()=>{const p=await page();await hub(p);await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(200);
 const r=await p.evaluate(()=>{const tb=document.querySelector('.tabbar').getBoundingClientRect(),last=[...document.querySelectorAll('#t-hub .list')].pop().getBoundingClientRect();return{tb:tb.bottom===innerHeight,gap:tb.top-last.bottom}});ok(r.tb,'الشريط ليس في الأسفل');ok(r.gap>=0,'المحتوى تحت الشريط '+r.gap)});
await T('3.4 الحاسوب (١٢٨٠): التطبيق في عمود وسط بعرض الجوال',async()=>{const p=await page({vp:{width:1280,height:900}});const w=await p.$eval('.app',e=>e.getBoundingClientRect().width);ok(w<=680&&w>=600,w)});
// التجويد بأسلوب الجوال
await T('4.1 قائمة الشرائح فيها صور مصغرة، واختيار شريحة يفتح تحريرها بعنوان رقمها',async()=>{const p=await page();await hub(p);await p.waitForTimeout(800);
 const n=await p.$$eval('#t-slides img',im=>im.filter(i=>i.src.startsWith('data:image')).length);ok(n===5,'المصغرات '+n);await p.click('#t-slides li:nth-child(3) button');ok(await cur(p)==='t-slide','');ok(await p.textContent('#scrTitle')==='الشريحة ٣ من ٥',await p.textContent('#scrTitle'))});
await T('4.2 السابقة والتالية داخل التحرير تغيّر الشريحة والعنوان',async()=>{const p=await page();await hub(p);await p.click('#t-slides li:nth-child(1) button');ok(await p.isDisabled('#t-prevSlide'),'');
 await p.click('#t-nextSlide');ok(await p.textContent('#scrTitle')==='الشريحة ٢ من ٥','');await p.click('#t-prevSlide');ok(await p.textContent('#scrTitle')==='الشريحة ١ من ٥','')});
await T('4.3 زر «شريحة جديدة» يفتح قائمة الأنماط مجمّعة، ولكل نمط وصف بحقوله',async()=>{const p=await page();await hub(p);await p.click('#t-hub .fab');ok(await cur(p)==='t-add','');
 const r=await p.evaluate(()=>({g:document.querySelectorAll('#t-addList ul').length,n:document.querySelectorAll('#t-addList [data-layout]').length,lab:[...document.querySelectorAll('#t-addList ul')].every(u=>document.getElementById(u.getAttribute('aria-labelledby')))}));ok(r.g===7&&r.n===64&&r.lab,JSON.stringify(r))});
await T('4.4 تعديل العنوان يحدّث القائمة والصورة المصغرة',async()=>{const p=await page();await hub(p);await p.click('#t-slides li:nth-child(1) button');const a=await p.evaluate(()=>document.querySelector('#t-slides img').src);
 await p.fill('#t-f_title','عنوان جديد');await p.waitForTimeout(1200);const r=await p.evaluate(()=>({t:document.querySelector('#t-slides li b').textContent,s:document.querySelector('#t-slides img').src}));ok(/عنوان جديد/.test(r.t),r.t);ok(r.s!==a&&r.s.startsWith('data:'),'المصغرة لم تتغير')});
await T('4.5 تشغيل الدرس ينتقل إلى المعاينة ويظهر زر الإيقاف ويُعيد التركيز عند الانتهاء',async()=>{const p=await page();await p.evaluate(()=>{lesson.slides.forEach(s=>s.dur='1');lesson.defDur=1;syncAll()});await hub(p);await p.click('#t-playAll');
 ok(await cur(p)==='t-slide','');ok(await p.isVisible('#t-stopPlay'),'لا زر إيقاف');ok(await p.evaluate(()=>document.activeElement.id)==='t-stopPlay','التركيز');await p.click('#t-stopPlay');ok(await p.isHidden('#t-stopPlay'),'');ok(await p.evaluate(()=>document.activeElement.id)==='t-descBtn','التركيز بعد الإيقاف')});
// المزيد
await T('5.1 مظهر التطبيق الداكن يُحفظ',async()=>{const ctx=await browser.newContext();const p=await ctx.newPage();await p.goto(FILE);await p.waitForSelector('body[data-ready]');await p.evaluate(()=>App.go('s-more'));await p.check('input[name=apptheme][value=dark]');
 ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='dark','');await p.reload();await p.waitForSelector('body[data-ready]');ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='dark','لم يُحفظ')});
await T('5.2 نسخة التطبيق تُنزَّل وتعمل وحدها وتفتح على الرئيسية',async()=>{const p=await page();await p.evaluate(()=>App.go('t-export'));await p.evaluate(()=>App.go('s-more'));const[d]=await Promise.all([p.waitForEvent('download'),p.click('#selfBtn')]);const f=path.join(__dirname,'.fixtures','copy-app.html');fs.mkdirSync(path.dirname(f),{recursive:true});fs.copyFileSync(await d.path(),f);
 ok(d.suggestedFilename()==='مُعين المعلّم.html',d.suggestedFilename());const ctx=await browser.newContext();const q=await ctx.newPage();const errs=[];q.on('pageerror',e=>errs.push(e.message));await q.route(/^(?!file:)/,r=>r.abort());await q.goto('file://'+f);await q.waitForSelector('body[data-ready]');
 ok(!errs.length,errs.join('|'));const v=await q.$$eval('.screen',s=>s.filter(x=>!x.hidden).map(x=>x.id));ok(v.join()==='s-home',v);
 const n=await q.evaluate(()=>({scripts:document.querySelectorAll('script[data-app]').length,all:typeof REL==='object'&&typeof flushSave==='function'}));const n0=await p.evaluate(()=>document.querySelectorAll('script[data-app]').length);ok(n.scripts===n0&&n.all,'أجزاء التطبيق في النسخة '+JSON.stringify(n)+' من '+n0)});
await T('5.3 التنقل في كل الشاشات لا يطلب شيئًا من الإنترنت ولا يُحدث أخطاء',async()=>{const p=await page();for(const s of SCREENS)await p.evaluate(s=>App.go(s),s);ok(!p.net.length,p.net.join(' '));ok(!p.errors.length,p.errors.join('|'))});
await browser.close();const pass=results.filter(r=>r[0]==='✅').length,fail=results.filter(r=>r[0]==='❌').length;
const md=`# نتائج اختبارات واجهة التطبيق\n\nنجح ${pass} وفشل ${fail} — المدة ${Math.round((Date.now()-t0)/1000)} ثانية\n\n`+results.map(r=>`- ${r[0]} ${r[1]}${r[2]?' — '+r[2]:''}`).join('\n')+'\n';
fs.writeFileSync(__dirname+'/results-nav.md',md);console.log('\n'+md);process.exit(fail?1:0)})();
