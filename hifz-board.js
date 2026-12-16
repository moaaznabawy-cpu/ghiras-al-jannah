/* لوحة الحفظ (بند ٨): إحصاء محلي بالكامل — مفيش أي شبكة ولا تتبع.
   بدايات الأجزاء من meta بتاعة api.alquran.cloud (نفس مصدر النص). */
(function(global){
  const JUZSTARTS=[[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
  function juzOf(s,a){
    let n=1;
    for(let i=0;i<JUZSTARTS.length;i++){
      const [js,ja]=JUZSTARTS[i];
      if(s>js||(s===js&&a>=ja)) n=i+1; else break;
    }
    return n;
  }
  /* mem: {'s:a':{r:'h'|'m'|'n',s,a}} — counts: مصفوفة عدد آيات كل سورة */
  function stats(mem,counts){
    const m=mem||{}, rows=[], juzs={};
    let ayahs=0, mastered=0;
    const perSurah={};
    for(const k in m){
      const rec=m[k]; if(!rec||!rec.s||!rec.a) continue;
      const s=rec.s, a=rec.a;
      ayahs++;
      if(rec.r==='h') mastered++;
      juzs[juzOf(s,a)]=1;
      perSurah[s]=perSurah[s]||{s:s,total:(counts&&counts[s-1])||0,mem:0,mastered:0};
      perSurah[s].mem++;
      if(rec.r==='h') perSurah[s].mastered++;
    }
    Object.keys(perSurah).map(Number).sort((x,y)=>x-y).forEach(s=>{
      const r=perSurah[s];
      r.pct=r.total?Math.round(r.mastered/r.total*1000)/10:0;
      rows.push(r);
    });
    return {ayahs:ayahs,mastered:mastered,juzs:Object.keys(juzs).length,rows:rows};
  }
  global.HifzBoard={JUZSTARTS:JUZSTARTS,juzOf:juzOf,stats:stats};
})(typeof window!=='undefined'?window:globalThis);
