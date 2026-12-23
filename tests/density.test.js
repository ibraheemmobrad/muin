// معايير كثافة الواجهة (docs/ui-standards.md): لا تعود شاشة إلى الازدحام.
// يفتح الشاشات الرئيسية بعرض ٣٩٠ ببيانات تجريبية (٣ طلاب، خطتان، مجلس سرد) والأقسام المطويّة مطويّة،
// فيقيس ارتفاع محتواها وعدد الوقفات قبل أول عمل رئيسي، ثم يتحقق من أن كل قسم مطويّ يُفتح ويُطوى بلوحة المفاتيح.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/density.test.js
process.env.KEEP_FOLDS = '1'; // الأقسام المطويّة تبقى مطويّة هنا
const {chromium}=require('playwright');const fs=require('fs');
const {FILE,external,results:resFile}=require('./lib');
const results=[];let browser;const t0=Date.now();
async function T(name,fn){try{await fn();results.push(['✅',name])}catch(e){results.push(['❌',name,String(e&&e.message||e).split('\n')[0].slice(0,600)])}process.stdout.write(results[results.length-1][0])}
const ok=(c,m)=>{if(!c)throw new Error(typeof m==='string'?m:JSON.stringify(m))};
/* أصناف الشاشات وحدودها (بكسل، عرض ٣٩٠) والوقفات المسموحة قبل أول عمل رئيسي */
const CLASS={root:{h:1260,stops:6},entity:{h:1700,stops:8},form:{h:2100,stops:8}};
const SCREENS={
 root:['s-home','s-tools','u-list','r-list','d-list','b-list','p-list','e-list','t-lessons','s-more'],
 entity:['u-stud','r-student','d-hub','p-hub','t-hub','u-asg'],
 form:['p-gen','p-look','r-scheme','r-texts','r-set','r-ins','r-card','r-appt','p-daily','t-add','s-guide','u-new','p-method','p-parent']
};
async function page(w=390,dark=false){const ctx=await browser.newContext({viewport:{width:w,height:844},colorScheme:dark?'dark':'light'});const p=await ctx.newPage();p.errors=[];
 p.on('pageerror',e=>p.errors.push(e.message));await p.route(external,r=>r.abort());await p.goto(FILE);await p.waitForSelector('body[data-ready]',{timeout:60000});return p}
const seed=p=>p.evaluate(async()=>{await PlanCore.init();const ids=[];
 for(const [por,n,start] of [['الحزب ٦٠',10,'auto'],['الحزب ٥٩',8,'']]){await Plans.create({type:'split',portion:por,n,extra:'end',snap:false,rev:false,ms:'auto'});const P=Plans.plan;if(start)P.sched={start:Plans.asg.today(),days:[0,1,2,3,4,5,6],cal:'greg'};Plans.save();ids.push(P.id)}
 Studs.S.change(d=>{Studs.M.addStuds(d,['أحمد علي','محمد سعد','خالد عمر'],Studs.M.addGroup(d,'المجموعة أ'))});
 const sid=n=>Studs.byName(n).id,t=Plans.asg.today();let a1='';
 Studs.S.change(d=>{a1=Studs.M.addAsg(d,{sid:sid('أحمد علي'),pid:ids[0],name:'خطة',sched:{start:t,days:[0,1,2,3,4,5,6],cal:'greg',offL:[],off:[]}}).id;
  Studs.M.addAsg(d,{sid:sid('محمد سعد'),pid:ids[1],name:'خطة',sched:{start:'',days:[0,1,2,3,4,5,6],cal:'greg',offL:[],off:[]}})});
 for(const n of ['أحمد علي','محمد سعد','خالد عمر'])Sard.S.add({name:n,level:'٣',cur:'م',est:'',sid:sid(n)});
 const a=Sard.d.students;Sard.S.update(a[0].id,{date:Sard.M.today(),time:'16:00'});
 return {ids,sid1:sid('أحمد علي'),a1,r1:a[0].id}});
const enter=(p,id,S)=>p.evaluate(([id,S])=>{
 if(id.startsWith('p-')&&!['p-list','p-new','p-quick'].includes(id))Plans.open(S.ids[0]);
 if(id.startsWith('r-')&&!['r-list','r-add'].includes(id))Sard.open(S.r1);
 if(id==='u-stud')Studs.showStud(S.sid1);else if(id==='u-asg'){Studs.S.st.aid=S.a1;App.go('u-asg')}
 else if(id==='u-new'){Studs.S.st.nw={pid:S.ids[0],sids:[S.sid1],multi:false,from:''};App.go('u-new')}
 else App.go(id)},[id,S]);
const prim='button:not(.alt):not(.tonal):not(.danger):not(.tile):not(.item):not(.iconbtn):not(.fab):not(summary)';
const measure=(p,id)=>p.evaluate(([id,prim])=>{const s=document.getElementById(id),r=s.getBoundingClientRect();
 const vis=e=>{const b=e.getBoundingClientRect();return !!(b.width&&b.height)&&e.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true})};
 const foc=[...s.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex]:not([tabindex="-1"]),h1,h2,h3,h4,.item,.tile')].filter(vis);
 const first=foc.find(e=>e.matches(prim+',.item,.tile,input:not([type=checkbox]):not([type=radio]),textarea,select,.fab'));
 return {h:Math.round(r.height),stops:first?foc.indexOf(first):-1}},[id,prim]);
(async()=>{browser=await chromium.launch();
 const p=await page();const S=await seed(p);await p.waitForTimeout(300);
 for(const [cls,ids] of Object.entries(SCREENS))for(const id of ids)
  await T(`1.${cls} ${id}: الارتفاع ≤ ${CLASS[cls].h} والوقفات قبل العمل الرئيسي ≤ ${CLASS[cls].stops}`,async()=>{
   await enter(p,id,S);await p.waitForTimeout(200);ok(await p.evaluate(()=>App.current())===id,'لم تُفتح '+id);
   const m=await measure(p,id);ok(m.h<=CLASS[cls].h,id+' ارتفاعها '+m.h+' > '+CLASS[cls].h);ok(m.stops<=CLASS[cls].stops,id+' وقفاتها '+m.stops+' > '+CLASS[cls].stops)});
 await T('2.1 لا قسم مطويّ يبدأ مفتوحًا، وعنوان كل قسم بارتفاع ٤٤ فأكثر، ولكل قسم عنوان',async()=>{const bad=[];
  for(const id of [...SCREENS.root,...SCREENS.entity,...SCREENS.form]){await enter(p,id,S);await p.waitForTimeout(80);
   const r=await p.evaluate(id=>[...document.querySelectorAll('#'+id+' details.fold')].filter(d=>d.getBoundingClientRect().width).map(d=>{const s=d.querySelector(':scope>summary');return{open:d.open,h:s?s.getBoundingClientRect().height:0,t:s?s.textContent.trim():''}}),id);
   r.forEach(x=>{if(x.open||x.h<44||!x.t)bad.push(id+':'+JSON.stringify(x))})}
  ok(!bad.length,bad.join(' | '))});
 await T('2.2 القسم المطويّ يُفتح ويُطوى بلوحة المفاتيح (Enter) ويتغير ما يظهر منه، ومنه الإجراءات المتفرعة',async()=>{
  await enter(p,'u-asg',S);await p.waitForTimeout(100);
  const sel='#u-asg #u-aF1>summary';await p.focus(sel);const hid=()=>p.evaluate(()=>{const e=document.getElementById('u-aOffF')||document.querySelector('#u-aF1 button');return !!(e&&e.checkVisibility())});
  ok(!(await hid()),'ظاهر قبل الفتح');await p.keyboard.press('Enter');ok(await p.evaluate(()=>document.getElementById('u-aF1').open),'لم يُفتح');ok(await hid(),'لم يظهر ما بداخله');
  await p.keyboard.press('Enter');ok(!(await p.evaluate(()=>document.getElementById('u-aF1').open)),'لم يُطوَ');
  await p.keyboard.press('Space');ok(await p.evaluate(()=>document.getElementById('u-aF1').open),'المسافة لا تفتح')});
 await T('2.3 بعد فتح كل الأقسام لا يزال التطبيق بلا تمرير أفقي في ٣٢٠ و٣٩٠ على كل الشاشات المقاسة',async()=>{const bad=[];
  for(const w of [320,390]){const q=await page(w);const S2=await seed(q);for(const id of [...SCREENS.root,...SCREENS.entity,...SCREENS.form]){await enter(q,id,S2);await q.waitForTimeout(80);
   await q.evaluate(()=>document.querySelectorAll('details.fold').forEach(d=>d.open=true));const sw=await q.evaluate(()=>document.documentElement.scrollWidth);if(sw>w+1)bad.push(w+':'+id+':'+sw)}await q.context().close()}
  ok(!bad.length,bad.join(' '))});
 await T('2.4 الرئيسية: لا بلاطات إنشاء ظاهرة تحت لوحة اليوم قبل طلب المعلّم، وهي تُفتح من «ابدأ عملًا جديدًا»',async()=>{await enter(p,'s-home',S);
  ok(!(await p.evaluate(()=>document.querySelector('#s-home .tile').checkVisibility())),'البلاطات ظاهرة');await p.focus('#homeNew>summary');await p.keyboard.press('Enter');
  ok(await p.evaluate(()=>document.querySelector('#s-home .tile').checkVisibility()),'لم تظهر بعد الفتح')});
 await T('2.5 الرئيسية والطلاب بالعرض الداكن وعرض ١٢٨٠: لا أخطاء في الصفحة',async()=>{const q=await page(1280,true);await seed(q);await q.evaluate(()=>App.go('u-list'));await q.waitForTimeout(150);ok(!q.errors.length,q.errors.join('|'));ok(!p.errors.length,p.errors.join('|'))});
 await browser.close();
 const fail=results.filter(r=>r[0]==='❌').length;
 let md='# اختبارات الكثافة (docs/ui-standards.md)\n\n'+results.map(r=>`- ${r[0]} ${r[1]}${r[2]?'\n  - '+r[2]:''}`).join('\n')+`\n\nنجح ${results.length-fail} من ${results.length} في ${((Date.now()-t0)/1000).toFixed(0)} ثانية.\n`;
 fs.writeFileSync(resFile('density'),md);console.log('\n'+md);process.exit(fail?1:0)})();
