// يجمع التطبيق في ملف واحد مستقل: dist/index.html
const fs=require('fs'),P=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const libs=['node_modules/jszip/dist/jszip.min.js','node_modules/jspdf/dist/jspdf.umd.min.js','node_modules/pptxgenjs/dist/pptxgen.bundle.js','node_modules/mp4-muxer/build/mp4-muxer.js','node_modules/webm-muxer/build/webm-muxer.js'].map(P).join('\n;\n');
const safe=s=>s.replace(/<\/script/gi,'<\\/script');
const sv=d=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I={home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',brush:'<path d="M14 4l6 6-9 9H5v-6z"/><path d="M12 6l6 6"/>',video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
 dots:'<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',award:'<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
 star:'<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',slides:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>',
 edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',palette:'<path d="M12 3a9 9 0 100 18c1.5 0 2-1 2-2s-1-2 0-3 2-1 3-1a4 4 0 004-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
 move:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',download:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',folder:'<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 014.9.6c0 1.7-2.5 2.2-2.5 4"/><circle cx="12" cy="17.2" r=".9" fill="currentColor"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.7" r=".9" fill="currentColor"/>',
 shield:'<path d="M12 3l8 3v6c0 4.6-3.4 8-8 9-4.6-1-8-4.4-8-9V6z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
 table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 15h18M9.5 9.5V20"/>',rows:'<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1.3" fill="currentColor"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor"/><circle cx="4.5" cy="18" r="1.3" fill="currentColor"/>',
 cols:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',wave:'<path d="M3 9c2.5-3 5-3 7.5 0s5 3 7.5 0 2.5-1 3-1"/><path d="M3 15c2.5-3 5-3 7.5 0s5 3 7.5 0 2.5-1 3-1"/>',
 quiz:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8.5 12.5l2.2 2.2 4.8-4.8"/>',
 chev:null};
let h=P('src/shell.html');
h=h.replace(/__I_(\w+)__/g,(m,k)=>k==='chev'?'<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>':I[k]?sv(I[k]):(()=>{throw new Error('icon '+k)})());
const put=(k,v)=>{const i=h.indexOf(k);if(i<0)throw new Error('missing '+k);h=h.slice(0,i)+v+h.slice(i+k.length)};
const QF=fs.readFileSync(__dirname+'/vendor/quran/UthmanicHafs-v-3.0.ttf').toString('base64');const QD=fs.readFileSync(__dirname+'/vendor/quran/hafs.json.gz').toString('base64');
put('/*FONTS*/',P('vendor/fonts-embedded.css')+`\n@font-face{font-family:"KFGQPC HAFS Uthmanic Script";src:url(data:font/ttf;base64,${QF}) format('truetype');font-display:block}`);put('/*LIBS*/',safe(libs));put('/*CORE*/',safe(P('src/core.js')));put('/*MUIN*/',safe(P('src/muin.js')));put('/*QURAN*/',safe(P('src/quran.js')).replace("'/*QDATA*/'",'"'+QD+'"'));put('/*TJRENDER*/',safe(P('src/tj-render.js')));put('/*TJHL*/',safe(P('src/tj-hl.js')));put('/*TJAPP*/',safe(P('src/tj-app.js')));put('/*TJMORE*/',safe(P('src/tj-more.js')));put('/*PLANCORE*/',safe(P('src/plans-core.js')));put('/*PLANDRAW*/',safe(P('src/plans-draw.js')));put('/*PLANS*/',safe(P('src/plans.js')));put('/*EXAMCORE*/',safe(P('src/exam-core.js')));put('/*EXAM*/',safe(P('src/exam.js')));put('/*REL*/',safe(P('src/release.js')).replace("/*VER*/{v:'1.0',b:'dev',date:'',site:''}",'__BUILD_VER__'));
/* رقم الإصدار: معرّف البناء من بصمة المحتوى، فيتغير بتغيّره وحده */
const crypto=require('crypto'),SITE=(()=>{try{return JSON.parse(fs.readFileSync(__dirname+'/site.json','utf8'))}catch(e){return{}}})();
const now=new Date(),p2=x=>String(x).padStart(2,'0'),date=`${now.getFullYear()}-${p2(now.getMonth()+1)}-${p2(now.getDate())}`;
const hash=crypto.createHash('sha256').update(h).update('\n'+(SITE.url||'')).digest('hex').slice(0,10),VER={v:'1.0',b:date.replace(/-/g,'.')+'-'+hash,date,site:SITE.url||''};
h=h.replace('__BUILD_VER__',JSON.stringify(VER));
fs.mkdirSync(__dirname+'/dist',{recursive:true});fs.writeFileSync(__dirname+'/dist/index.html',h);
/* ---------- رابط التطبيق المستقل (site/): التطبيق نفسه مع ما يلزم لتثبيته وعمله دون إنترنت ---------- */
const SD=__dirname+'/site';fs.rmSync(SD,{recursive:true,force:true});fs.mkdirSync(SD+'/icons',{recursive:true});
const head=`<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="description" content="تصميم الشهادات والبطاقات ودروس التجويد المسجّلة لمعلّم القرآن الكفيف، ويعمل دون إنترنت.">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="مُعين المعلّم">`;
const tc='<meta name="theme-color" content="#0f5a43">';if(!h.includes(tc))throw new Error('theme-color');
fs.writeFileSync(SD+'/index.html',h.replace(tc,tc+'\n'+head));
const ICONS=['favicon-32.png','icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png'];ICONS.forEach(f=>fs.copyFileSync(__dirname+'/vendor/icons/'+f,SD+'/icons/'+f));
fs.writeFileSync(SD+'/manifest.webmanifest',JSON.stringify({id:'./',name:'مُعين المعلّم',short_name:'مُعين',description:'تصميم الشهادات والبطاقات ودروس التجويد المسجّلة لمعلّم القرآن الكفيف، ويعمل دون إنترنت.',lang:'ar',dir:'rtl',start_url:'./',scope:'./',display:'standalone',orientation:'any',background_color:'#efe9dc',theme_color:'#0f5a43',categories:['education'],
 icons:[{src:'icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'icons/icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]},null,1));
fs.writeFileSync(SD+'/sw.js',P('src/sw.js').replace('__BUILD__',VER.b).replace('__ICONS__',JSON.stringify(ICONS.map(f=>'./icons/'+f))));
fs.writeFileSync(SD+'/.nojekyll','');
console.log('site/ ',fs.readdirSync(SD).join(' '),VER.b);
console.log('dist/index.html',(h.length/1024/1024).toFixed(2)+' MB');
