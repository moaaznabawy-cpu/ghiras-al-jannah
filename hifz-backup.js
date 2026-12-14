/* نسخة احتياطية لتقدّم الحفظ (بند ١ من المرحلة التانية).
   الملف كله بيتعمل على الجهاز: تصدير بيحمّل ملف، واستيراد بيقرا ملف. مفيش أي شبكة.
   القاعدة الأساسية: الاستيراد بالدمج ما بينقصش أي تقدّم موجود على الجهاز. */
(function(global){
  const APP='ghiras-aljannah', KIND='hifz-backup', V=1;
  const RANK={h:3,m:2,n:1};

  const isObj=(x)=>x&&typeof x==='object'&&!Array.isArray(x);

  function make(state,at){
    return {app:APP,kind:KIND,v:V,at:at||new Date().toISOString(),state:JSON.parse(JSON.stringify(state||{}))};
  }

  /* بيقبل الشكل الجديد {app,state} والشكل القديم (حالة خام اتصدّرت قبل كده). */
  function parse(text){
    let o;
    try{o=JSON.parse(String(text))}catch(e){return {ok:false,error:'الملف مش JSON صالح'}}
    if(!isObj(o)) return {ok:false,error:'الملف مش نسخة احتياطية'};
    let st=null,legacy=false;
    if(isObj(o.state)){st=o.state}
    else if(o.mem||o.rev||o.hfz||o.track||o.days){st=o;legacy=true}
    if(!st) return {ok:false,error:'الملف مش نسخة احتياطية من غراس الجنة'};
    if(o.app&&o.app!==APP) return {ok:false,error:'النسخة دي من تطبيق تاني'};
    const bad=[];
    ['mem','rev','days','adh','conf','adn','fav','hfz'].forEach(k=>{if(st[k]!==undefined&&!isObj(st[k]))bad.push(k)});
    ['bm','log'].forEach(k=>{if(st[k]!==undefined&&!Array.isArray(st[k]))bad.push(k)});
    if(bad.length) return {ok:false,error:'الملف ناقص أو فيه حقول مش مفهومة: '+bad.join('، ')};
    return {ok:true,state:st,at:o.at||'',legacy:legacy,app:o.app||''};
  }

  function summary(state){
    const s=state||{};
    const mem=isObj(s.mem)?s.mem:{};
    const days=isObj(s.days)?s.days:{};
    const rev=isObj(s.rev)?s.rev:{};
    const log=Array.isArray(s.log)?s.log:[];
    const hfz=isObj(s.hfz)?s.hfz:{};
    const hlog=isObj(hfz.log)?hfz.log:{};
    const keys=Object.keys(days).sort();
    return {
      ayahs:Object.keys(mem).length,
      mastered:Object.keys(mem).filter(k=>mem[k]&&mem[k].r==='h').length,
      reviewDays:keys.length,
      reviews:Object.keys(rev).length,
      log:log.length,
      hfzDays:Object.keys(hlog).length,
      lastDay:keys.length?keys[keys.length-1]:''
    };
  }

  function betterMem(a,b){
    if(!isObj(a)) return b;
    if(!isObj(b)) return a;
    const ra=RANK[a.r]||0, rb=RANK[b.r]||0;
    if(rb!==ra) return rb>ra?b:a;
    return a; // التعادل: اللي على الجهاز بيفضل
  }
  function laterRev(a,b){
    if(!isObj(a)) return b;
    if(!isObj(b)) return a;
    const da=String(a.due||a.d||''), db=String(b.due||b.d||'');
    if(db&&da&&db>da) return b;
    if(db&&!da) return b;
    if(Number(b.box)>Number(a.box)) return b;
    return a;
  }
  function unionList(a,b){
    const out=[],seen={};
    (Array.isArray(a)?a:[]).concat(Array.isArray(b)?b:[]).forEach(x=>{
      const k=typeof x==='string'?x:JSON.stringify(x);
      if(seen[k])return;seen[k]=1;out.push(x);
    });
    return out;
  }
  function maxDays(a,b){
    const out=Object.assign({},isObj(a)?a:{});
    if(isObj(b)) Object.keys(b).forEach(k=>{const n=Number(b[k])||0;if(n>(Number(out[k])||0))out[k]=n});
    return out;
  }
  function unionMap(a,b){
    const out=Object.assign({},isObj(a)?a:{});
    if(isObj(b)) Object.keys(b).forEach(k=>{if(out[k]===undefined)out[k]=b[k]});
    return out;
  }

  /* دمج: كل حقل بياخد الأكبر/الأحدث، وما فيش حقل بيرجع لورا. */
  function merge(cur,inc){
    const a=Object.assign({},cur||{}), b=inc||{};
    const out=Object.assign({},a); // إعدادات الجهاز تفضل زي ما هي
    const mem={};[a.mem,b.mem].forEach(m=>{if(isObj(m))Object.keys(m).forEach(k=>{mem[k]=betterMem(mem[k],m[k])})});
    out.mem=mem;
    const rev={};[a.rev,b.rev].forEach(r=>{if(isObj(r))Object.keys(r).forEach(k=>{rev[k]=laterRev(rev[k],r[k])})});
    out.rev=rev;
    out.days=maxDays(a.days,b.days);
    out.bm=unionList(a.bm,b.bm);
    out.log=unionList(a.log,b.log).slice(-500);
    ['adh','conf','adn','fav'].forEach(k=>{out[k]=unionMap(a[k],b[k])});
    const hfz=Object.assign({},isObj(a.hfz)?a.hfz:{});
    if(isObj(b.hfz)){
      hfz.log=maxDays(a.hfz&&a.hfz.log,b.hfz.log);
      ['from','to','reps','pause'].forEach(k=>{if(hfz[k]===undefined&&b.hfz[k]!==undefined)hfz[k]=b.hfz[k]});
    }
    out.hfz=hfz;
    if(!isObj(out.khatma)&&isObj(b.khatma)) out.khatma=b.khatma;
    return out;
  }

  /* استبدال: النسخة المستوردة بتبقى هي الحالة، والناقص منها بيرجع للافتراضي بره. */
  function replace(def,inc){
    return Object.assign({},def||{},inc||{});
  }

  global.HifzBackup={APP:APP,KIND:KIND,V:V,make:make,parse:parse,summary:summary,merge:merge,replace:replace};
})(typeof window!=='undefined'?window:globalThis);
