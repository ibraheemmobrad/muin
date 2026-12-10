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
