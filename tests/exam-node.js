// يحمّل المصحف ومحرّك الخطط ومحرّك الاختبارات في node للاختبارات السريعة (دون متصفح)
const fs = require('fs'),
  path = require('path');
const base = require('./plans-node.js');
const { Q, qn, QAR, QNAT, PlanCore } = base;
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const em = { exports: {} };
new Function('Q', 'qn', 'QAR', 'QNAT', 'PlanCore', 'module', R('src/exam-core.js'))(Q, qn, QAR, QNAT, PlanCore, em);
module.exports = Object.assign({}, base, { ExamCore: em.exports.ExamCore });
