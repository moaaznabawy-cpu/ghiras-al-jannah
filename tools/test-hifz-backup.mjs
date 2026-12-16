import fs from 'node:fs';
const src=fs.readFileSync(new URL('../hifz-backup.js',import.meta.url),'utf8');
const g={}; new Function('globalThis', src)(g);
const B=g.HifzBackup;
let pass=0, fail=0;
function ok(name,cond,got){ if(cond){pass++} else {fail++; console.log('FAIL:',name,'got',JSON.stringify(got))} }
const sort=(x)=>{ if(Array.isArray(x)) return x.map(sort); if(x&&typeof x==='object'){const o={};Object.keys(x).sort().forEach(k=>o[k]=sort(x[k]));return o} return x; };
const eq=(a,b)=>JSON.stringify(sort(a))===JSON.stringify(sort(b));

const def={city:'cairo',fs:30,theme:'day',track:{ayahs:1,streak:1,review:1,test:1},mem:{},rev:{},days:{},bm:[],stop:null,sup:null,log:[],adh:{},conf:{},hfz:{from:1,to:7,reps:3,pause:2,log:{}}};

const full={
  city:'cairo',fs:34,theme:'night',track:{ayahs:1,streak:0,review:1,test:1},
  mem:{'1:1':{r:'h',s:1,a:1},'1:2':{r:'m',s:1,a:2},'2:255':{r:'h',s:2,a:255}},
  rev:{'1:1':{due:'2026-12-20',box:3},'1:2':{due:'2026-12-15',box:1}},
  days:{'2026-12-12':3,'2026-12-13':5},
  bm:[{s:1,a:1}],stop:{s:2,a:255},sup:null,
  log:[{d:'2026-12-12',n:'ورد',ok:1,by:'الطفل'}],
  adh:{morning:1},conf:{'1:1':2},fav:{'1:1':1},
  hfz:{from:1,to:7,reps:3,pause:2,log:{'2026-12-12':2}}
};

/* ١) التصدير والاستيراد بيرجّعوا نفس الحالة بالظبط */
const text=JSON.stringify(B.make(full,'2026-12-14T12:00:00Z'));
const p=B.parse(text);
ok('roundtrip parses',p.ok===true,p.error);
ok('roundtrip same state',eq(p.state,full),p.state);
const restored=B.replace(def,p.state);
ok('replace keeps every key',eq(restored,full),restored);
ok('replace restores memorised count',Object.keys(restored.mem).length===3,Object.keys(restored.mem).length);
ok('replace keeps settings too',restored.fs===34&&restored.theme==='night',[restored.fs,restored.theme]);
ok('at stamped',B.make(full,'2026-12-14T12:00:00Z').at==='2026-12-14T12:00:00Z',null);
ok('app and kind',B.make(full).app===B.APP&&B.make(full).kind===B.KIND,null);

/* ٢) الملف القديم (حالة خام من غير غلاف) بيتقبل */
const legacy=B.parse(JSON.stringify(full));
ok('legacy raw file accepted',legacy.ok===true&&legacy.legacy===true,legacy);
ok('legacy state equal',eq(legacy.state,full),legacy.state);

/* ٣) ملفات غلط بتترفض برسالة */
ok('bad json rejected',B.parse('{oops').ok===false,B.parse('{oops').error);
ok('array rejected',B.parse('[]').ok===false,B.parse('[]').error);
ok('empty object rejected',B.parse('{}').ok===false,B.parse('{}').error);
ok('other app rejected',B.parse(JSON.stringify({app:'another-app',state:{mem:{}}})).ok===false,B.parse(JSON.stringify({app:'another-app',state:{mem:{}}})).error);
ok('wrong type rejected',B.parse(JSON.stringify({state:{mem:[1,2]}})).ok===false,B.parse(JSON.stringify({state:{mem:[1,2]}})).error);
ok('null rejected',B.parse('null').ok===false,null);

/* ٤) الدمج ما بينقصش تقدّم */
const small={mem:{'1:1':{r:'n',s:1,a:1},'3:1':{r:'h',s:3,a:1}},rev:{'1:1':{due:'2026-12-01',box:1}},days:{'2026-12-13':2},bm:[],log:[],hfz:{log:{'2026-12-13':1}}};
const m=B.merge(full,small);
ok('merge keeps all ayahs',Object.keys(m.mem).length===4,Object.keys(m.mem));
ok('merge never downgrades a rating',m.mem['1:1'].r==='h',m.mem['1:1']);
ok('merge takes the newer due date',m.rev['1:1'].due==='2026-12-20',m.rev['1:1']);
ok('merge takes the bigger day count',m.days['2026-12-13']===5,m.days['2026-12-13']);
ok('merge keeps local settings',m.fs===34&&m.theme==='night',[m.fs,m.theme]);
ok('merge keeps hfz log max',m.hfz.log['2026-12-13']===1&&m.hfz.log['2026-12-12']===2,m.hfz.log);
const empty=B.merge(full,{});
ok('merge with empty changes nothing',eq(empty.mem,full.mem)&&eq(empty.days,full.days)&&eq(empty.rev,full.rev),null);
const intoEmpty=B.merge({},full);
ok('merge into empty gains everything',Object.keys(intoEmpty.mem).length===3&&intoEmpty.days['2026-12-12']===3,null);
ok('merge into empty keeps imported settings? no, local wins',intoEmpty.fs===undefined,intoEmpty.fs);

/* ٥) الملخص اللي بيتعرض قبل التأكيد */
const s=B.summary(full);
ok('summary ayahs',s.ayahs===3,s.ayahs);
ok('summary mastered',s.mastered===2,s.mastered);
ok('summary last day',s.lastDay==='2026-12-13',s.lastDay);
ok('summary empty state',B.summary({}).ayahs===0,null);
ok('summary null safe',B.summary(null).ayahs===0,null);

/* ٦) الدمج ما بيضيّعش ذكريات المراجعة */
const revOnly={rev:{'9:9':{due:'2027-01-01',box:2}}};
ok('merge adds a review',B.merge(full,revOnly).rev['9:9'].due==='2027-01-01',B.merge(full,revOnly).rev['9:9']);

console.log(fail===0?('النسخة الاحتياطية: كل الاختبارات نجحت ('+pass+')'):('فشل '+fail+' من '+(pass+fail)));
process.exit(fail===0?0:1);
