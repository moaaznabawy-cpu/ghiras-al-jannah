import fs from 'node:fs';
const src=fs.readFileSync(new URL('../hifz-board.js',import.meta.url),'utf8');
const g={}; new Function('globalThis', src)(g);
const B=g.HifzBoard;
let pass=0, fail=0;
function ok(name,cond,got){ if(cond){pass++} else {fail++; console.log('FAIL:',name,'got',JSON.stringify(got))} }
// بدايات الأجزاء: ٣٠ جزء وكل بداية متسلسلة
ok('30 juz', B.JUZSTARTS.length===30, B.JUZSTARTS.length);
ok('juz(1,1)=1', B.juzOf(1,1)===1, B.juzOf(1,1));
ok('juz(2,141)=1', B.juzOf(2,141)===1, B.juzOf(2,141));
ok('juz(2,142)=2', B.juzOf(2,142)===2, B.juzOf(2,142));
ok('juz(2,252)=2', B.juzOf(2,252)===2, B.juzOf(2,252));
ok('juz(2,253)=3', B.juzOf(2,253)===3, B.juzOf(2,253));
ok('juz(18,74)=15', B.juzOf(18,74)===15, B.juzOf(18,74));
ok('juz(18,75)=16', B.juzOf(18,75)===16, B.juzOf(18,75));
ok('juz(67,1)=29', B.juzOf(67,1)===29, B.juzOf(67,1));
ok('juz(78,1)=30', B.juzOf(78,1)===30, B.juzOf(78,1));
ok('juz(114,6)=30', B.juzOf(114,6)===30, B.juzOf(114,6));
// الإحصاء
const counts=[]; for(let i=0;i<114;i++) counts.push(i===0?7:(i===1?286:5));
const mem={'1:1':{r:'h',s:1,a:1},'1:2':{r:'m',s:1,a:2},'1:3':{r:'h',s:1,a:3},'2:142':{r:'h',s:2,a:142}};
const st=B.stats(mem,counts);
ok('ayahs=4', st.ayahs===4, st.ayahs);
ok('mastered=3', st.mastered===3, st.mastered);
ok('juzs=2', st.juzs===2, st.juzs);
ok('rows=2', st.rows.length===2, st.rows.length);
ok('surah1 pct', st.rows[0].pct===Math.round(2/7*1000)/10, st.rows[0].pct);
ok('surah2 pct', st.rows[1].pct===Math.round(1/286*1000)/10, st.rows[1].pct);
ok('surah1 mem=3', st.rows[0].mem===3, st.rows[0].mem);
ok('empty', B.stats({},counts).ayahs===0, B.stats({},counts).ayahs);
ok('null safe', B.stats(null,counts).rows.length===0, B.stats(null,counts).rows.length);
console.log(fail===0?('لوحة الحفظ: كل الاختبارات نجحت ('+pass+')'):('فشل '+fail+' من '+(pass+fail)));
process.exit(fail===0?0:1);
