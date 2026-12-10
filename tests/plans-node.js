// يحمّل المصحف ومحرّك الخطط في node للاختبارات السريعة (دون متصفح)
const fs=require('fs'),zlib=require('zlib'),path=require('path');
const R=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const m={exports:{}};new Function('module','exports',R('src/quran.js'))(m,m.exports);
const {Q,qn,QNAT}=m.exports;
const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'..','vendor/quran/hafs.json.gz'))).toString());Q.index(d);Q.data=d;
const QAR=s=>String(s).replace(/\d/g,x=>'٠١٢٣٤٥٦٧٨٩'[x]);
const pm={exports:{}};new Function('Q','qn','QAR','QNAT','module',R('src/plans-core.js'))(Q,qn,QAR,QNAT,pm);
module.exports={Q,qn,QAR,QNAT,PlanCore:pm.exports.PlanCore};
