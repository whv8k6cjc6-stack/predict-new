(function(global){
  const D = global.BaZiData;
  const {STEMS,BRANCHES,ELEMENTS,YIN_YANG,STEM_ELEMENT,BRANCH_ELEMENT,HIDDEN_STEMS,PRODUCES,CONTROLS,PRODUCED_BY,CONTROLLED_BY,SOLAR_TERMS,MONTH_STRENGTH,SEASON_TONE,TEN_GOD_BRIEF,GOD_INVEST_STYLE,CLASH,SIX_COMBINE,HARM,BREAK,SELF_PUNISH,THREE_COMBOS,SHENSHA,GROUP_STAR,TWELVE_STAGE,QIONGTONG,RISK_ADJUST,NAME_ELEMENT_BY_DIGIT,GOOD_STROKE_NUMBERS,MID_STROKE_NUMBERS,KNOWN_STROKES} = D;
  const STORAGE_KEY = "bazi-invest-ultimate-profile-v1";
  const TRADE_STORAGE_KEY = "bazi-invest-ultimate-trades-v1";
  const DEFAULT_PROFILE = {
    name:"",strokeOverride:"",gender:"male",birthDate:"",birthTime:"",timezone:8,longitude:120.30,
    useSolarTime:true,useEquationOfTime:true,ziBoundaryNextDay:true,luckDirectionOverride:"auto",
    risk:"balanced",horizon:"swing",riskUnit:1.0,dailyRiskUnit:2.5,maxExposure:60,accountSize:1000000,maxDailyRisk:2.0,maxOpenRisk:6.0,
    requireMarketConfirm:true,marketPolicy:"confirm",defaultSession:"09:30",
    customUseful:"",customAvoid:"",yearOverride:"",monthOverride:"",dayOverride:"",hourOverride:""
  };
  function mod(n,m){return ((n%m)+m)%m;}
  function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
  function pad(n){return String(n).padStart(2,"0");}
  // 本引擎使用「UTC 假本地時間」：所有生日、節氣與指定日期都以 UTC 欄位存放民用時間。
  // 這可避免 iPhone / Vercel / 桌機時區不同時，立春、流月、日柱被重複偏移。
  function civilFields(date){return {year:date.getUTCFullYear(),month:date.getUTCMonth()+1,day:date.getUTCDate(),hour:date.getUTCHours(),minute:date.getUTCMinutes(),second:date.getUTCSeconds()};}
  function fmt(date){return `${date.getUTCFullYear()}-${pad(date.getUTCMonth()+1)}-${pad(date.getUTCDate())}`;}
  function fmtDT(date){return `${fmt(date)} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;}
  function addDays(date,days){const c=new Date(date); c.setUTCDate(c.getUTCDate()+days); return c;}
  function addYears(date,years){const c=new Date(date); c.setUTCFullYear(c.getUTCFullYear()+years); return c;}
  function addMonths(date,months){const c=new Date(date); c.setUTCMonth(c.getUTCMonth()+months); return c;}
  function parseDateLocal(dateString,timeString="12:00"){
    const [y,m,d]=String(dateString||"").split("-").map(Number);
    const [hh,mm]=String(timeString||"12:00").split(":").map(Number);
    if(!y||!m||!d) return new Date(NaN);
    return new Date(Date.UTC(y,m-1,d,Number.isFinite(hh)?hh:12,Number.isFinite(mm)?mm:0,0));
  }
  function nowCivil(tz=8){return new Date(Date.now()+Number(tz||8)*3600000);}
  function esc(v){return String(v ?? "").replace(/[&<>'"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[ch]));}
  function gzFromIndex(index){index=mod(index,60); const stem=STEMS[index%10]; const branch=BRANCHES[index%12]; return {stem,branch,text:`${stem}${branch}`,index,stemEl:STEM_ELEMENT[stem],branchEl:BRANCH_ELEMENT[branch],yinYang:YIN_YANG[stem]};}
  function pillarToIndex(stem,branch){for(let i=0;i<60;i++){if(STEMS[i%10]===stem && BRANCHES[i%12]===branch) return i;} return 0;}
  function nextPillar(pillar,step){return gzFromIndex((typeof pillar==="number"?pillar:pillar.index)+step);}
  function parsePillarText(text){
    const clean=String(text||"").trim();
    if(!clean) return null;
    const stem=clean[0], branch=clean[1];
    if(!STEMS.includes(stem)||!BRANCHES.includes(branch)) return null;
    const idx=pillarToIndex(stem,branch);
    if(STEMS[idx%10]!==stem||BRANCHES[idx%12]!==branch) return null;
    return gzFromIndex(idx);
  }
  function parseElements(text){return [...new Set(String(text||"").split(/[、,，\s]+/).filter(x=>ELEMENTS.includes(x)))];}
  function julianDay(date){
    const utc = new Date(date.getTime());
    let y=utc.getUTCFullYear(); let m=utc.getUTCMonth()+1;
    const d=utc.getUTCDate()+(utc.getUTCHours()+utc.getUTCMinutes()/60+utc.getUTCSeconds()/3600)/24;
    if(m<=2){y-=1;m+=12;}
    const A=Math.floor(y/100); const B=2-A+Math.floor(A/4);
    return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5;
  }
  function jdToDate(jd){
    let Z=Math.floor(jd+0.5); let F=jd+0.5-Z; let A=Z;
    if(Z>=2299161){const alpha=Math.floor((Z-1867216.25)/36524.25); A=Z+1+alpha-Math.floor(alpha/4);} 
    const B=A+1524; const C=Math.floor((B-122.1)/365.25); const E=Math.floor(365.25*C); const G=Math.floor((B-E)/30.6001);
    const day=B-E-Math.floor(30.6001*G)+F;
    const month=(G<13.5)?G-1:G-13; const year=(month>2.5)?C-4716:C-4715;
    const dayInt=Math.floor(day); const frac=day-dayInt;
    const hours=frac*24; const hour=Math.floor(hours); const minutes=(hours-hour)*60; const minute=Math.floor(minutes); const seconds=Math.round((minutes-minute)*60);
    return new Date(Date.UTC(year,month-1,dayInt,hour,minute,seconds));
  }
  function sunLongitude(date){
    const jd=julianDay(date); const T=(jd-2451545.0)/36525;
    let L0=280.46646+36000.76983*T+0.0003032*T*T; L0=mod(L0,360);
    const M=357.52911+35999.05029*T-0.0001537*T*T;
    const Mrad=M*Math.PI/180;
    const C=(1.914602-0.004817*T-0.000014*T*T)*Math.sin(Mrad)+(0.019993-0.000101*T)*Math.sin(2*Mrad)+0.000289*Math.sin(3*Mrad);
    const trueLong=L0+C;
    const omega=125.04-1934.136*T;
    const lambda=trueLong-0.00569-0.00478*Math.sin(omega*Math.PI/180);
    return mod(lambda,360);
  }
  function equationOfTimeMinutes(date){
    const start=new Date(Date.UTC(date.getUTCFullYear(),0,0));
    const n=Math.floor((date-start)/86400000);
    const gamma=2*Math.PI/365*(n-1+(date.getUTCHours()-12)/24);
    return 229.18*(0.000075+0.001868*Math.cos(gamma)-0.032077*Math.sin(gamma)-0.014615*Math.cos(2*gamma)-0.040849*Math.sin(2*gamma));
  }
  function angleDiff(a,b){return mod(a-b+180,360)-180;}
  function findSolarTermUTC(year,term){
    // Seed windows are intentionally wide; bisection on apparent solar longitude refines to minutes-hours accuracy for app use.
    const seedDates = {小寒:[0,4],大寒:[0,19],立春:[1,3],雨水:[1,18],驚蟄:[2,5],春分:[2,20],清明:[3,4],穀雨:[3,20],立夏:[4,5],小滿:[4,21],芒種:[5,5],夏至:[5,21],小暑:[6,7],大暑:[6,22],立秋:[7,7],處暑:[7,23],白露:[8,7],秋分:[8,23],寒露:[9,8],霜降:[9,23],立冬:[10,7],小雪:[10,22],大雪:[11,7],冬至:[11,21]};
    const seed=seedDates[term.name];
    let lo=new Date(Date.UTC(year,seed[0],seed[1]-3,0,0,0));
    let hi=new Date(Date.UTC(year,seed[0],seed[1]+3,23,59,59));
    const target=term.lon;
    function f(date){return angleDiff(sunLongitude(date),target);}
    let flo=f(lo); let fhi=f(hi);
    // If angle wrapping makes the window awkward, scan for bracketing points hourly.
    if(flo*fhi>0){
      let prev=lo, fp=flo, found=false;
      for(let t=lo.getTime()+3600000;t<=hi.getTime();t+=3600000){
        const cur=new Date(t); const fc=f(cur);
        if(fp===0 || fp*fc<=0){lo=prev; hi=cur; found=true; break;}
        prev=cur; fp=fc;
      }
      if(!found) return new Date(Date.UTC(year,seed[0],seed[1],12,0,0));
    }
    for(let i=0;i<48;i++){
      const mid=new Date((lo.getTime()+hi.getTime())/2);
      const fm=f(mid);
      if(f(lo)*fm<=0) hi=mid; else lo=mid;
    }
    return new Date((lo.getTime()+hi.getTime())/2);
  }
  const termCache = new Map();
  function solarTermsForYear(year,tz=8){
    const key=`${year}_${tz}`;
    if(termCache.has(key)) return termCache.get(key);
    const rows=SOLAR_TERMS.map(term=>{
      const utc=findSolarTermUTC(year,term);
      const local=new Date(utc.getTime()+Number(tz)*3600000);
      return {...term,utc,local};
    }).sort((a,b)=>a.local-b.local);
    termCache.set(key,rows); return rows;
  }
  function allTermsNear(date,tz=8){
    const y=date.getUTCFullYear();
    return [...solarTermsForYear(y-1,tz),...solarTermsForYear(y,tz),...solarTermsForYear(y+1,tz)].sort((a,b)=>a.local-b.local);
  }
  function nearestJie(date,tz=8){
    const terms=allTermsNear(date,tz).filter(t=>t.kind==="節");
    let prev=terms[0], next=terms[terms.length-1];
    for(const t of terms){ if(t.local<=date) prev=t; if(t.local>date){next=t; break;} }
    return {prev,next,hoursToPrev:Math.abs(date-prev.local)/3600000,hoursToNext:Math.abs(next.local-date)/3600000};
  }
  function applySolarTime(date,profile){
    if(!profile.useSolarTime) return new Date(date);
    const standardLongitude=Number(profile.timezone||8)*15;
    const longitude=Number(profile.longitude||standardLongitude);
    const longitudeOffset=(longitude-standardLongitude)*4;
    const eot=profile.useEquationOfTime===false?0:equationOfTimeMinutes(date);
    const minuteOffset=Math.round(longitudeOffset+eot);
    return new Date(date.getTime()+minuteOffset*60000);
  }
  function adjustedBirthDate(profile){
    const original=parseDateLocal(profile.birthDate,profile.birthTime||"00:00");
    const adjusted=applySolarTime(original,profile);
    if(profile.ziBoundaryNextDay && adjusted.getUTCHours()===23){adjusted.setUTCDate(adjusted.getUTCDate()+1);} 
    return adjusted;
  }
  function yearPillar(date,tz=8){
    let y=date.getUTCFullYear();
    const liChun=solarTermsForYear(y,tz).find(t=>t.name==="立春").local;
    if(date<liChun) y-=1;
    return gzFromIndex(y-4);
  }
  function monthInfo(date,tz=8){
    const terms=allTermsNear(date,tz).filter(t=>t.kind==="節");
    let active=terms[0], next=terms[terms.length-1];
    for(let i=0;i<terms.length;i++){ if(terms[i].local<=date) active=terms[i]; if(terms[i].local>date){next=terms[i]; break;} }
    const yp=yearPillar(date,tz);
    const yearStemIndex=STEMS.indexOf(yp.stem);
    const branchIndex=BRANCHES.indexOf(active.branch);
    const yinStemStart=[2,4,6,8,0][yearStemIndex%5];
    const offsetFromYin=mod(branchIndex-2,12);
    const stemIndex=mod(yinStemStart+offsetFromYin,10);
    const pillar={stem:STEMS[stemIndex],branch:active.branch,text:`${STEMS[stemIndex]}${active.branch}`,index:pillarToIndex(STEMS[stemIndex],active.branch),stemEl:STEM_ELEMENT[STEMS[stemIndex]],branchEl:BRANCH_ELEMENT[active.branch],yinYang:YIN_YANG[STEMS[stemIndex]]};
    return {pillar,activeTerm:active,nextTerm:next};
  }
  function dayPillar(date){
    // Gregorian local civil day. Formula calibrated against common ganzhi calendars: 2000-01-01 = 戊午.
    const noon=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate(),12,0,0));
    let y=noon.getUTCFullYear(), m=noon.getUTCMonth()+1, d=noon.getUTCDate();
    if(m<=2){y-=1; m+=12;}
    const a=Math.floor(y/100); const b=2-a+Math.floor(a/4);
    const jdn=Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+b-1524;
    return gzFromIndex(jdn+49);
  }
  function hourPillar(date,dayStem){
    const hour=date.getUTCHours();
    const branchIndex=hour===23?0:Math.floor((hour+1)/2)%12;
    const dayStemIndex=STEMS.indexOf(dayStem);
    const ziStemStart=[0,2,4,6,8][dayStemIndex%5];
    const stemIndex=mod(ziStemStart+branchIndex,10);
    return {stem:STEMS[stemIndex],branch:BRANCHES[branchIndex],text:`${STEMS[stemIndex]}${BRANCHES[branchIndex]}`,index:pillarToIndex(STEMS[stemIndex],BRANCHES[branchIndex]),stemEl:STEM_ELEMENT[STEMS[stemIndex]],branchEl:BRANCH_ELEMENT[BRANCHES[branchIndex]],yinYang:YIN_YANG[STEMS[stemIndex]]};
  }
  function tenGod(dayStem,targetStem){
    const dmEl=STEM_ELEMENT[dayStem], targetEl=STEM_ELEMENT[targetStem];
    const same=YIN_YANG[dayStem]===YIN_YANG[targetStem];
    if(targetEl===dmEl) return same?"比肩":"劫財";
    if(PRODUCES[dmEl]===targetEl) return same?"食神":"傷官";
    if(CONTROLS[dmEl]===targetEl) return same?"偏財":"正財";
    if(CONTROLS[targetEl]===dmEl) return same?"七殺":"正官";
    if(PRODUCES[targetEl]===dmEl) return same?"偏印":"正印";
    return "";
  }
  function elementScores(chart){
    const scores=Object.fromEntries(ELEMENTS.map(el=>[el,0]));
    const mult=MONTH_STRENGTH[chart.month.branch] || Object.fromEntries(ELEMENTS.map(el=>[el,1]));
    for(const pillar of [chart.year,chart.month,chart.day,chart.hour]){
      scores[STEM_ELEMENT[pillar.stem]] += 1.0*(mult[STEM_ELEMENT[pillar.stem]]||1);
      for(const h of HIDDEN_STEMS[pillar.branch]) scores[STEM_ELEMENT[h.stem]] += h.weight*0.95*(mult[STEM_ELEMENT[h.stem]]||1);
    }
    return scores;
  }
  function tenGodCounts(chart){
    const counts=Object.fromEntries(Object.keys(TEN_GOD_BRIEF).map(g=>[g,0]));
    for(const pillar of [chart.year,chart.month,chart.day,chart.hour]){
      const sg=tenGod(chart.dayMaster,pillar.stem); if(sg) counts[sg]+=1;
      for(const h of HIDDEN_STEMS[pillar.branch]){ const hg=tenGod(chart.dayMaster,h.stem); if(hg) counts[hg]+=h.weight; }
    }
    return counts;
  }
  function dayMasterStrength(chart){
    const s=chart.elementScores, dm=chart.dayElement;
    const support=s[dm]+0.82*s[PRODUCED_BY[dm]];
    const drain=0.72*s[PRODUCES[dm]]+0.86*s[CONTROLS[dm]]+0.92*s[CONTROLLED_BY[dm]];
    const ratio=support/(support+drain+0.01);
    const stage=TWELVE_STAGE[chart.dayMaster][chart.month.branch];
    let stageBonus=0;
    if(["長生","冠帶","臨官","帝旺"].includes(stage)) stageBonus=0.06;
    if(["病","死","墓","絕"].includes(stage)) stageBonus=-0.06;
    const finalRatio=clamp(ratio+stageBonus,0,1);
    let label="中和"; if(finalRatio>=0.62) label="偏旺"; if(finalRatio>=0.72) label="旺極"; if(finalRatio<=0.42) label="偏弱"; if(finalRatio<=0.32) label="弱極";
    return {support,drain,ratio:finalRatio,label,stage};
  }
  function suggestUseful(chart,profile={}){
    const customUseful=parseElements(profile.customUseful);
    const customAvoid=parseElements(profile.customAvoid);
    const dm=chart.dayElement, strong=chart.strength.ratio>=0.58;
    let balanceUseful = strong ? [PRODUCES[dm], CONTROLS[dm], CONTROLLED_BY[dm]] : [dm, PRODUCED_BY[dm]];
    let avoid = strong ? [dm, PRODUCED_BY[dm]] : [PRODUCES[dm], CONTROLS[dm], CONTROLLED_BY[dm]];
    const qt=(QIONGTONG[chart.dayMaster]||{})[chart.month.branch];
    const seasonalNeed=qt?qt.need:[]; const seasonalAvoid=qt?qt.avoid:[];
    let useful=[...new Set([...seasonalNeed,...balanceUseful])];
    let unfav=[...new Set([...seasonalAvoid,...avoid].filter(el=>!useful.includes(el)))];
    let source=qt?.text || "依日主強弱與月令氣候取平衡。";
    if(customUseful.length){useful=[...new Set(customUseful)]; source+=` 已套用手動喜用：${customUseful.join("、")}。`;}
    if(customAvoid.length){unfav=[...new Set(customAvoid.filter(el=>!useful.includes(el)))]; source+=` 已套用手動忌避：${customAvoid.join("、")}。`;}
    return {useful,avoid:unfav,seasonalNeed,seasonalAvoid,source,manual:!!(customUseful.length||customAvoid.length)};
  }
  function detectPattern(chart){
    const main=HIDDEN_STEMS[chart.month.branch][0].stem;
    const god=tenGod(chart.dayMaster,main);
    const hasReveal=[chart.year.stem,chart.month.stem,chart.hour.stem].some(s=>tenGod(chart.dayMaster,s)===god);
    const strength=chart.strength.label;
    let quality="普通"; let text=`月令本氣為 ${main}，對日主形成「${god}」，可視為${god}取格的基礎。`;
    if(hasReveal){quality="成格度較高"; text+=` ${god}透出天干，主題更明顯。`;}
    else {text+=` ${god}未明透，需看歲運引動。`;}
    if(["正官","正財","食神","正印"].includes(god) && chart.strength.ratio>0.42 && chart.strength.ratio<0.72){quality="穩定可用";}
    if(["七殺","傷官","劫財"].includes(god)){quality="波動性較高"; text+=" 投資上更要以紀律化解波動。";}
    return {god,quality,text};
  }
  function branchRelations(natalBranches,targetBranches){
    const notes=[]; let score=0; const all=[...natalBranches,...targetBranches];
    for(const nb of natalBranches){
      for(const tb of targetBranches){
        if(CLASH[nb]===tb){score-=8; notes.push({type:"沖",score:-8,text:`${nb}${tb}相沖：波動、變動或情緒反應放大。`});}
        if(SIX_COMBINE[nb]===tb){score+=4; notes.push({type:"合",score:4,text:`${nb}${tb}六合：有整合、協調或轉圜空間。`});}
        if(HARM[nb]===tb){score-=5; notes.push({type:"害",score:-5,text:`${nb}${tb}相害：暗耗、誤判或小問題累積。`});}
        if(BREAK[nb]===tb){score-=3; notes.push({type:"破",score:-3,text:`${nb}${tb}相破：計畫容易被打斷，宜留備案。`});}
        if(nb===tb && SELF_PUNISH.has(nb)){score-=3; notes.push({type:"自刑",score:-3,text:`${nb}${tb}自刑：容易內耗或執念加重。`});}
      }
    }
    for(const combo of THREE_COMBOS){
      const count=combo.branches.filter(b=>all.includes(b)).length;
      if(count>=3){score+=6; notes.push({type:"三合",score:6,text:`形成${combo.name}，${combo.element}氣成勢，需看其為喜或忌。`,element:combo.element});}
      else if(count===2){score+=2; notes.push({type:"半合",score:2,text:`有${combo.name}半合跡象，${combo.element}氣被引動。`,element:combo.element});}
    }
    return {score,notes};
  }
  function groupByBranch(branch){
    for(const key of Object.keys(GROUP_STAR)){ if(key.includes(branch)) return GROUP_STAR[key];}
    return null;
  }
  function emptyBranches(dayIndex){
    const group=Math.floor(dayIndex/10);
    return [["戌","亥"],["申","酉"],["午","未"],["辰","巳"],["寅","卯"],["子","丑"]][group] || [];
  }
  function shenSha(chart,targetPillars){
    const branches=targetPillars.map(p=>p.branch); const notes=[]; let score=0;
    const dm=chart.dayMaster;
    for(const b of branches){
      if((SHENSHA.tianyi[dm]||[]).includes(b)){score+=4; notes.push({name:"天乙",score:4,text:`${b}為天乙貴人：遇事較有緩衝，適合請教與求證。`});}
      if(SHENSHA.wenchang[dm]===b){score+=3; notes.push({name:"文昌",score:3,text:`${b}為文昌：適合研究財報、技術線型與交易紀錄。`});}
      if(SHENSHA.yangren[dm]===b){score-=5; notes.push({name:"羊刃",score:-5,text:`${b}臨羊刃：膽量上升但容易過度用力，忌槓桿。`});}
      if(SHENSHA.lushen[dm]===b){score+=2; notes.push({name:"祿神",score:2,text:`${b}臨祿神：執行力較佳，但不可貪多。`});}
    }
    const stars=groupByBranch(chart.day.branch) || groupByBranch(chart.year.branch);
    if(stars){
      for(const b of branches){
        if(b===stars.taohua){score-=1; notes.push({name:"桃花",score:-1,text:"桃花被引動：消息與情緒吸引力提高，防題材迷惑。"});}
        if(b===stars.yima){score+=1; notes.push({name:"驛馬",score:1,text:"驛馬被引動：適合調整、換股或檢視移動停利。"});}
        if(b===stars.huagai){score+=1; notes.push({name:"華蓋",score:1,text:"華蓋被引動：適合獨立研究，但防孤注一擲。"});}
        if(b===stars.jiangxing){score+=2; notes.push({name:"將星",score:2,text:"將星被引動：決斷力提高，仍須服從交易規則。"});}
      }
    }
    const empty=emptyBranches(chart.day.index);
    for(const b of branches){ if(empty.includes(b)){score-=2; notes.push({name:"空亡",score:-2,text:`${b}落空亡：訊號可能落空，宜等待確認。`});} }
    return {score,notes};
  }
  function buildChart(profile){
    const birth=adjustedBirthDate(profile); const tz=Number(profile.timezone||8);
    const monthRaw=monthInfo(birth,tz);
    let year=yearPillar(birth,tz), month=monthRaw.pillar, day=dayPillar(birth), hour=hourPillar(birth,day.stem);
    const overrideNotes=[];
    const overrides={year:parsePillarText(profile.yearOverride),month:parsePillarText(profile.monthOverride),day:parsePillarText(profile.dayOverride),hour:parsePillarText(profile.hourOverride)};
    if(overrides.year){year=overrides.year; overrideNotes.push("年柱已採萬年曆覆核");}
    if(overrides.month){month=overrides.month; overrideNotes.push("月柱已採萬年曆覆核");}
    if(overrides.day){day=overrides.day; overrideNotes.push("日柱已採萬年曆覆核");}
    if(overrides.day && !overrides.hour) hour=hourPillar(birth,day.stem);
    if(overrides.hour){hour=overrides.hour; overrideNotes.push("時柱已採萬年曆覆核");}
    const chart={birth,year,month,day,hour,activeTerm:monthRaw.activeTerm,nextTerm:monthRaw.nextTerm,dayMaster:day.stem,dayElement:STEM_ELEMENT[day.stem],dayYinYang:YIN_YANG[day.stem],timezone:tz,profile:{...profile},overrideNotes};
    chart.elementScores=elementScores(chart); chart.tenGodCounts=tenGodCounts(chart); chart.strength=dayMasterStrength(chart); chart.useful=suggestUseful(chart,profile); chart.pattern=detectPattern(chart); chart.name=analyzeName(profile.name,profile.strokeOverride);
    chart.boundaryWarning=boundaryWarning(birth,tz);
    chart.luck=computeLuckCycles(profile,chart);
    return chart;
  }
  function boundaryWarning(date,tz=8){
    const n=nearestJie(date,tz); const minHours=Math.min(n.hoursToPrev,n.hoursToNext);
    if(minHours<=24){return `出生時間距離節氣交界約 ${Math.round(minHours)} 小時，建議用專業萬年曆校對。前節：${n.prev.name} ${fmtDT(n.prev.local)}；後節：${n.next.name} ${fmtDT(n.next.local)}。`;}
    return "";
  }
  function ageAt(birth,target){return (target-birth)/(365.2425*86400000);}
  function computeLuckCycles(profile,chart){
    const tz=Number(profile.timezone||8); const yYang=YIN_YANG[chart.year.stem]==="陽";
    const gender=profile.gender||"other";
    let forward = gender==="other" ? true : ((gender==="male" && yYang) || (gender==="female" && !yYang));
    if(profile.luckDirectionOverride==="forward") forward=true;
    if(profile.luckDirectionOverride==="backward") forward=false;
    const near=nearestJie(chart.birth,tz); const anchor=forward?near.next.local:near.prev.local;
    const days=Math.abs(anchor-chart.birth)/86400000; const startAge=days/3;
    const cycles=[];
    for(let i=0;i<10;i++){
      const ageStart=startAge+i*10; const ageEnd=ageStart+10;
      const pillar=nextPillar(chart.month,forward?i+1:-(i+1));
      // 大運起運：三日折一年，一日折四個月。以日數轉換為實際日期，比只換算年月更穩定。
      const startDate=addDays(chart.birth, Math.round(ageStart*365.2425));
      cycles.push({i,ageStart,ageEnd,pillar,startDate});
    }
    return {forward,startAge,anchor,cycles};
  }
  function currentLuck(chart,target){
    const age=ageAt(chart.birth,target);
    let found=chart.luck.cycles[0];
    for(const c of chart.luck.cycles){ if(age>=c.ageStart && age<c.ageEnd){found=c;break;} }
    return {...found,age};
  }
  function precisionReport(chart,target,profile={}){
    let score=100; const notes=[];
    const birthNear=nearestJie(chart.birth,chart.timezone);
    const birthHours=Math.min(birthNear.hoursToPrev,birthNear.hoursToNext);
    if(birthHours<=3){score-=28; notes.push(`出生時間距節氣僅約 ${Math.round(birthHours)} 小時，年柱／月柱需用專業萬年曆複核。`);} 
    else if(birthHours<=24){score-=14; notes.push(`出生時間距節氣約 ${Math.round(birthHours)} 小時，建議複核節氣時刻。`);} 
    const targetNear=nearestJie(target,chart.timezone);
    const targetHours=Math.min(targetNear.hoursToPrev,targetNear.hoursToNext);
    if(targetHours<=3){score-=18; notes.push(`目標時間距節氣僅約 ${Math.round(targetHours)} 小時，流月可能在盤中切換。`);} 
    else if(targetHours<=24){score-=8; notes.push(`目標時間距節氣約 ${Math.round(targetHours)} 小時，解讀宜保留。`);} 
    if(!chart.name.ready){score-=10; notes.push(chart.name.warning || "姓名筆畫未完整確認，姓名五格未納入。 ");}
    if(!profile.useSolarTime){score-=3; notes.push("未啟用真太陽時；若出生地經度與標準經線差距大，時柱可能需校正。 ");}
    else if(profile.useEquationOfTime===false){score-=2; notes.push("真太陽時未納入均時差；接近時辰邊界時需保留。 ");}
    if(chart.overrideNotes&&chart.overrideNotes.length){score+=4; notes.push(`已使用手動覆核：${chart.overrideNotes.join("、")}。`);}
    if(chart.useful&&chart.useful.manual){notes.push("喜用／忌避採手動命理師模式，請確認與實際排盤一致。 ");}
    const hour=target.getUTCHours();
    if(hour===12 && target.getUTCMinutes()===0){score-=3; notes.push("目標時間為中午預設值；若用於盤前／盤中，建議選擇實際時段。 ");}
    const label=score>=90?"高":score>=78?"中高":score>=65?"中":score>=50?"偏低":"低";
    if(notes.length===0) notes.push("排盤條件穩定，未見節氣交界或姓名字庫缺漏。 ");
    return {score:clamp(Math.round(score),0,100),label,notes};
  }
  function targetPillars(date,chart){
    const tz=chart.timezone||8; const year=yearPillar(date,tz); const month=monthInfo(date,tz); const day=dayPillar(date); const hour=hourPillar(date,day.stem);
    return {year,month:month.pillar,day,hour,activeTerm:month.activeTerm,nextTerm:month.nextTerm};
  }
  function targetWeightRows(pillars,luck,profile={}){
    const isDayTrade=profile.horizon==="day";
    return [
      {name:"流年",p:pillars.year,weight:0.85},
      {name:"流月",p:pillars.month,weight:1.05},
      {name:"流日",p:pillars.day,weight:1.20},
      {name:"流時",p:pillars.hour,weight:isDayTrade?0.85:0.40},
      {name:"大運",p:luck?.pillar,weight:1.10}
    ].filter(x=>x.p);
  }
  function elementImpact(chart,pillars,luck,profile={}){
    const counts=Object.fromEntries(ELEMENTS.map(el=>[el,0]));
    const all=targetWeightRows(pillars,luck,profile);
    for(const row of all){const p=row.p,w=row.weight; counts[p.stemEl]+=1.1*w; counts[p.branchEl]+=0.7*w; for(const h of HIDDEN_STEMS[p.branch]||[]) counts[STEM_ELEMENT[h.stem]]+=0.25*h.weight*w;}
    let score=0; const notes=[];
    for(const el of ELEMENTS){
      if(chart.useful.useful.includes(el) && counts[el]>0){const v=Math.min(10,Math.round(counts[el]*4)); score+=v; notes.push({label:`喜用 ${el}`,score:v,text:`日期／大運引動 ${el}，符合命局所需。`});}
      if(chart.useful.avoid.includes(el) && counts[el]>0){const v=-Math.min(10,Math.round(counts[el]*4)); score+=v; notes.push({label:`忌避 ${el}`,score:v,text:`日期／大運增加 ${el}，容易放大命局壓力。`});}
    }
    return {score,notes,counts};
  }
  function tenGodImpact(chart,pillars,luck,profile={}){
    const rows=[]; let score=0;
    const all=targetWeightRows(pillars,luck,profile);
    for(const x of all){
      const god=tenGod(chart.dayMaster,x.p.stem); let base=(GOD_INVEST_STYLE[god]?.score||0)*x.weight;
      if(["正財","偏財"].includes(god) && chart.strength.ratio<0.45) base-=6*x.weight;
      if(["正財","偏財"].includes(god) && chart.strength.ratio>0.55) base+=3*x.weight;
      if(["七殺","傷官","劫財"].includes(god) && chart.strength.ratio<0.42) base-=3*x.weight;
      score+=base;
      rows.push({label:`${x.name} ${x.p.text} ${god}`,score:Math.round(base),text:GOD_INVEST_STYLE[god]?.tone || TEN_GOD_BRIEF[god] || ""});
    }
    return {score:Math.round(score),notes:rows};
  }
  function flowImpact(chart,pillars,profile={}){
    const allNatal=[chart.year,chart.month,chart.day,chart.hour]; const allTarget=[pillars.year,pillars.month,pillars.day,pillars.hour].filter(Boolean);
    const relation=branchRelations(allNatal.map(p=>p.branch),allTarget.map(p=>p.branch));
    let flow=0; const notes=[...relation.notes];
    for(const p of allTarget){
      if(PRODUCES[p.stemEl]===p.branchEl){flow+=2; notes.push({type:"干支相生",score:2,text:`${p.text} 天干生地支，氣勢有流通。`});}
      if(CONTROLS[p.stemEl]===p.branchEl){flow-=2; notes.push({type:"干支相剋",score:-2,text:`${p.text} 天干剋地支，執行易有拉扯。`});}
      const stage=TWELVE_STAGE[chart.dayMaster][p.branch];
      if(["長生","臨官","帝旺"].includes(stage)){flow+=3; notes.push({type:"十二運",score:3,text:`日主逢${p.branch}為${stage}，行動力較足。`});}
      if(["死","墓","絕"].includes(stage)){flow-=3; notes.push({type:"十二運",score:-3,text:`日主逢${p.branch}為${stage}，宜保守與留現金。`});}
    }
    return {score:relation.score+flow,notes};
  }
  function qiongTongImpact(chart,pillars){
    const qt=(QIONGTONG[chart.dayMaster]||{})[pillars.month.branch];
    if(!qt) return {score:0,notes:[]};
    const els=[pillars.year.stemEl,pillars.year.branchEl,pillars.month.stemEl,pillars.month.branchEl,pillars.day.stemEl,pillars.day.branchEl,pillars.hour?.stemEl,pillars.hour?.branchEl].filter(Boolean);
    let score=0; const notes=[{label:"調候",score:0,text:qt.text}];
    for(const el of qt.need){if(els.includes(el)){score+=4; notes.push({label:`調候得 ${el}`,score:4,text:`目標日帶 ${el}，有助於調候。`});}}
    for(const el of qt.avoid){if(els.includes(el)){score-=3; notes.push({label:`調候忌 ${el}`,score:-3,text:`目標日帶 ${el}，需防氣候偏頗。`});}}
    return {score,notes};
  }
  function nameImpact(chart){
    const n=chart.name; if(!n || !n.ready) return {score:0,notes:[{label:"姓名",score:0,text:"姓名筆畫不足或未輸入，未納入評分。"}]};
    let score=0; const notes=[];
    for(const el of [n.personalityElement,n.totalElement]){
      if(chart.useful.useful.includes(el)){score+=2; notes.push({label:`姓名補 ${el}`,score:2,text:`姓名五格帶 ${el}，與喜用相合，作為小幅加分。`});}
      if(chart.useful.avoid.includes(el)){score-=2; notes.push({label:`姓名偏 ${el}`,score:-2,text:`姓名五格帶 ${el}，與忌避相疊，作為小幅扣分。`});}
    }
    score += Math.max(-4,Math.min(4,n.nameScore/10));
    notes.push({label:"姓名五格",score:Math.round(Math.max(-4,Math.min(4,n.nameScore/10))),text:`五格綜合為 ${n.overallLabel}，僅作長期人格與風格輔助，不主導單日買賣。`});
    return {score:Math.round(score),notes};
  }

  function marketImpact(profile,options={}){
    let score=0; const notes=[];
    const bias=options.marketBias || "unknown";
    const vol=options.volatility || "normal";
    const eventRisk=options.eventRisk || "normal";
    if(profile.requireMarketConfirm!==false){
      if(bias==="confirmed"){score+=4; notes.push({label:"市場確認",score:4,text:"你標記量價／趨勢已確認，命理分數可作第二層濾網。"});}
      if(bias==="unknown"){score-=4; notes.push({label:"市場未確認",score:-4,text:"尚未確認市場條件，職業交易模式不應只憑運勢進場。"});}
      if(bias==="against"){score-=10; notes.push({label:"市場逆風",score:-10,text:"市場方向與計畫相反，命理分數自動降權。"});}
    }
    if(vol==="high"){score-=5; notes.push({label:"高波動",score:-5,text:"波動偏高，需縮小張數或等待回測確認。"});}
    if(vol==="extreme"){score-=10; notes.push({label:"極端波動",score:-10,text:"極端波動不適合用運勢合理化新倉或槓桿。"});}
    if(eventRisk==="medium"){score-=3; notes.push({label:"事件風險",score:-3,text:"有財報、央行、CPI、政策等事件，降低追價。"});}
    if(eventRisk==="high"){score-=8; notes.push({label:"重大事件",score:-8,text:"重大事件窗口，優先避險或管理既有部位。"});}
    return {score,notes};
  }
  function explainInvestorBias(result){
    const chart=result.chart, pillars=result.pillars; const dayGod=tenGod(chart.dayMaster,pillars.day.stem); const risk=[];
    if(["偏財","傷官","劫財","七殺"].includes(dayGod)) risk.push("容易想加速、追突破或臨盤放大部位");
    if(["正印","偏印"].includes(dayGod)) risk.push("容易研究過度、訊號猶豫或錯過原先計畫");
    if(result.breakdown.some(x=>String(x.label).includes("沖"))) risk.push("沖象啟動時，先假設波動會比預期更大");
    if(result.precision&&result.precision.score<75) risk.push("排盤條件存在保留，當日結論降一級使用");
    return risk.length?risk.join("；")+"。":"今日命理訊號相對平穩，重點是維持原交易計畫。";
  }
  function applyMarketGate(result,gate={}){
    const g={trend:"neutral",volatility:"normal",eventRisk:"none",liquidity:"normal",confirmation:"mixed",positionState:"flat",...gate};
    let score=result.score; const additions=[]; const flags=[...result.riskFlags];
    const mapTrend={strongUp:6,up:3,neutral:0,down:-5,strongDown:-9};
    const trendText={strongUp:"大盤強勢多頭，允許按計畫提高執行意願，但仍不追價。",up:"大盤偏多，若標的量價確認，可小幅加分。",neutral:"大盤中性，命理分數需等待市場確認。",down:"大盤偏空，命理偏順也須降槓桿與縮部位。",strongDown:"大盤強空或系統性風險高，優先避險與現金。"};
    const tv=mapTrend[g.trend]??0; score+=tv; additions.push({label:"市場趨勢",score:tv,text:trendText[g.trend]||trendText.neutral});
    const mapVol={low:1,normal:0,high:-4,extreme:-9};
    const volText={low:"波動偏低，適合等價位與分批，不宜預期瞬間大行情。",normal:"波動正常，依原風控。",high:"波動偏高，停損距離與張數需重算。",extreme:"極端波動，禁止為了運勢分數重倉或槓桿。"};
    const vv=mapVol[g.volatility]??0; score+=vv; additions.push({label:"波動狀態",score:vv,text:volText[g.volatility]||volText.normal});
    const mapEvent={none:0,medium:-3,high:-8};
    const ev=mapEvent[g.eventRisk]??0; score+=ev; additions.push({label:"事件風險",score:ev,text:g.eventRisk==="high"?"重大事件窗口，先減少新倉。":g.eventRisk==="medium"?"事件風險中等，降低追價。":"未標記事件風險。"});
    const mapConf={pass:4,mixed:-2,fail:-10};
    const cv=mapConf[g.confirmation]??-2; score+=cv; additions.push({label:"市場確認",score:cv,text:g.confirmation==="pass"?"你的市場系統已確認，命理可作第二層濾網。":g.confirmation==="fail"?"市場系統未確認，不應因命理分數進場。":"市場訊號不完整，先降低部位或等待。"});
    if(g.confirmation!=="pass") flags.push("市場確認未完全通過：只允許觀察、試單或既有部位管理，不做重倉新倉。 ");
    const mapLiquidity={normal:0,thin:-3,crowded:-4};
    const liq=mapLiquidity[g.liquidity]??0; score+=liq; additions.push({label:"流動性",score:liq,text:g.liquidity==="thin"?"流動性偏薄，進出場滑價風險提高，張數需下修。":g.liquidity==="crowded"?"交易過熱擁擠，防題材反轉與踩踏。":"流動性正常，依原計畫。"});
    if(g.liquidity==="thin") flags.push("流動性偏薄：不可用理想價格估算風險，需提高滑價假設。 ");
    if(g.liquidity==="crowded") flags.push("籌碼或題材可能過熱：禁止因運勢分數高而追最後一段。 ");
    const mapState={flat:0,holding:-1,overweight:-6,profit:1,loss:-5};
    const ps=mapState[g.positionState]??0; score+=ps; additions.push({label:"既有部位",score:ps,text:g.positionState==="profit"?"已有獲利部位，重點是移動停利與避免回吐。":g.positionState==="loss"?"已有虧損部位，禁止攤平與情緒性加碼。":g.positionState==="holding"?"已有部位，優先管理停損、停利與加碼條件。":g.positionState==="overweight"?"部位偏重，即使命理分數偏順也應優先降風險。":"目前低持倉或空手，可先等市場確認。"});
    if(g.positionState==="loss") flags.push("已有虧損部位：今天不把加碼當成修正錯誤，先檢查停損是否執行。 ");
    if(g.positionState==="overweight") flags.push("部位偏重：優先降曝險，不用運勢分數替加碼找理由。 ");
    const finalScore=clamp(Math.round(score),0,100); const grade=gradeOf(finalScore);
    return {...result,score:finalScore,grade,stance:stanceOf(finalScore,[...result.breakdown,...additions],result.chart,result.chart.profile||{}),breakdown:[...result.breakdown,...additions],riskFlags:[...new Set(flags)],marketGate:g,marketAdjusted:true,baseScore:result.score,marketDelta:finalScore-result.score,investorBias:explainInvestorBias(result)};
  }
  function positionSize({capital,riskPercent,entry,stop,lotSize=1,unitMultiplier=1}){
    const cap=Number(capital), rp=Number(riskPercent), e=Number(entry), s=Number(stop), lot=Math.max(1,Number(lotSize)||1), mul=Math.max(0.0001,Number(unitMultiplier)||1);
    if(!Number.isFinite(cap)||cap<=0) return {ok:false,error:"請輸入有效帳戶資金。"};
    if(!Number.isFinite(rp)||rp<=0) return {ok:false,error:"請輸入有效單筆風險百分比。"};
    if(!Number.isFinite(e)||!Number.isFinite(s)||e<=0||s<=0||e===s) return {ok:false,error:"請輸入有效進場價與停損價。"};
    const riskMoney=cap*rp/100; const perUnitRisk=Math.abs(e-s)*mul; const rawUnits=Math.floor(riskMoney/perUnitRisk); const units=Math.floor(rawUnits/lot)*lot; const usedRisk=units*perUnitRisk; const stopPct=Math.abs(e-s)/e*100;
    return {ok:true,capital:cap,riskPercent:rp,entry:e,stop:s,lotSize:lot,unitMultiplier:mul,riskMoney,perUnitRisk,rawUnits,units,usedRisk,stopPct,notional:units*e*mul};
  }
  function intradayPlan(profile,date){
    const d=new Date(date); const slots=[["08:45","盤前"],["09:30","開盤後"],["12:30","盤中"],["13:35","收盤後"],["20:00","夜間檢討"]];
    return slots.map(([time,label])=>{const [h,m]=time.split(":").map(Number); const t=new Date(d); t.setUTCHours(h,m,0,0); return {time,label,result:forecast(profile,t)};});
  }
  function behavioralProfile(chart){
    const counts=chart.tenGodCounts||{}; const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]); const rules=[];
    const add=(condition,title,text)=>{if(condition) rules.push({title,text});};
    add((counts.比肩||0)+(counts.劫財||0)>=2.4,"比劫偏明：防主觀與硬拗","容易相信自己的盤感，也容易在虧損時想加碼證明自己對。交易前要先寫取消條件。 ");
    add((counts.正財||0)+(counts.偏財||0)>=2.2,"財星偏明：防機會感過強","容易看見獲利空間，但若日主偏弱，最怕重倉追價。適合把部位拆成多段。 ");
    add((counts.正官||0)+(counts.七殺||0)>=2.0,"官殺偏明：壓力驅動決策","適合紀律化交易，但遇到連續虧損時容易被壓力推著做單。需限制每日交易次數。 ");
    add((counts.食神||0)+(counts.傷官||0)>=2.0,"食傷偏明：反應快但易破規則","擅長找題材與轉折，但要防過度自信、提早進場或臨盤改策略。 ");
    add((counts.正印||0)+(counts.偏印||0)>=2.0,"印星偏明：研究力強但易猶豫","適合做功課、等確認，不宜因資料太多而延後停損。 ");
    if(!rules.length) rules.push({title:"結構較均衡",text:"沒有單一十神壓倒性偏強，重點在歲運與當日流日觸發。"});
    const elementSorted=Object.entries(chart.elementScores||{}).sort((a,b)=>b[1]-a[1]);
    return {mainGod:(sorted[0]||["未定"])[0],strongestElement:elementSorted[0]?.[0]||"",weakestElement:elementSorted[elementSorted.length-1]?.[0]||"",rules};
  }
  function forecast(profile,date,options={}){
    const chart=buildChart(profile); const target=new Date(date);
    if(Number.isNaN(target.getTime())) throw new Error("Invalid target date");
    if(target.getUTCHours()===0 && target.getUTCMinutes()===0 && target.getUTCSeconds()===0) target.setUTCHours(9,30,0,0);
    const pillars=targetPillars(target,chart); const luck=currentLuck(chart,target);
    let score=60 + (RISK_ADJUST[profile.risk]||0); const breakdown=[{label:"基礎分",score:60,text:"以中性觀察分開始，再依命局、日期與風控加減。"}];
    const ei=elementImpact(chart,pillars,luck,profile); score+=ei.score; breakdown.push(...ei.notes);
    const ti=tenGodImpact(chart,pillars,luck,profile); score+=ti.score; breakdown.push(...ti.notes);
    const fi=flowImpact(chart,pillars,profile); score+=fi.score; breakdown.push(...fi.notes.map(n=>({label:n.type,score:n.score,text:n.text})));
    const qi=qiongTongImpact(chart,pillars); score+=qi.score; breakdown.push(...qi.notes);
    const ss=shenSha(chart,[pillars.year,pillars.month,pillars.day,pillars.hour].filter(Boolean)); score+=ss.score; breakdown.push(...ss.notes.map(n=>({label:n.name,score:n.score,text:n.text})));
    const ni=nameImpact(chart); score+=ni.score; breakdown.push(...ni.notes);
    const mi=marketImpact(profile,options); score+=mi.score; breakdown.push(...mi.notes);
    const boundary=boundaryWarning(target,chart.timezone); if(boundary){score-=2; breakdown.push({label:"節氣交界",score:-2,text:boundary});}
    const precision=precisionReport(chart,target,profile);
    if(precision.score<75){score-=3; breakdown.push({label:"精準度保留",score:-3,text:`可信度 ${precision.label} ${precision.score}/100：${precision.notes.join(" ")}`});}
    const rawScore=Math.round(score); const finalScore=clamp(rawScore,0,100); const grade=gradeOf(finalScore);
    const stance=stanceOf(finalScore,breakdown,chart,profile);
    const riskFlags=buildRiskFlags(finalScore,breakdown,chart,pillars,luck,profile);
    const advice=buildAdvice(finalScore,chart,pillars,luck,riskFlags,profile,precision);
    return {chart,target,pillars,luck,score:finalScore,rawScore,grade,stance,riskFlags,advice,breakdown,precision,elementImpact:ei,tenGodImpact:ti,flowImpact:fi,qiongTongImpact:qi,shenSha:ss,investorBias:explainInvestorBias({chart,pillars,breakdown,precision})};
  }
  function gradeOf(score){if(score>=82)return"A"; if(score>=70)return"B"; if(score>=58)return"C"; if(score>=46)return"D"; return"E";}
  function stanceOf(score,breakdown,chart,profile){
    if(score>=82) return "可按計畫進攻，但仍禁止臨盤失控加碼";
    if(score>=70) return "偏順，可小到中部位依紀律執行";
    if(score>=58) return "中性，適合觀察、研究或小額試單";
    if(score>=46) return "偏保守，宜減少交易頻率並嚴守停損";
    return "高風險日，建議觀察為主，不宜重倉或槓桿";
  }
  function buildRiskFlags(score,breakdown,chart,pillars,luck,profile){
    const flags=[];
    const unit=Number(profile.riskUnit||1); const daily=Number(profile.dailyRiskUnit||2.5); const exposure=Number(profile.maxExposure||60);
    if(score<58) flags.push("當日分數偏低，先以保護本金為優先。");
    if(breakdown.some(x=>x.label.includes("沖"))) flags.push("有沖象，行情或情緒容易劇烈波動，避免追價。 ");
    if(breakdown.some(x=>x.label.includes("劫財")||x.label.includes("羊刃"))) flags.push("劫財／羊刃訊號出現，禁止槓桿、攤平與臨盤放大部位。 ");
    if(chart.strength.ratio<0.45 && ["正財","偏財"].includes(tenGod(chart.dayMaster,pillars.day.stem))) flags.push("身弱逢財，看到機會也要先控倉，不宜一次押重。 ");
    if(profile.requireMarketConfirm!==false) flags.push("命理只當第二層濾網；標的必須同時通過你的基本面、技術面或量價確認。 ");
    flags.push(`單筆最大虧損以帳戶 ${unit.toFixed(2)}% 為上限；若停損距離過大，縮小張數而不是放寬停損。 `);
    flags.push(`單日累計風險建議不超過帳戶 ${daily.toFixed(2)}%；計畫總曝險不超過 ${exposure.toFixed(0)}%，高波動日再下修。 `);
    flags.push(`單日累計風險以帳戶 ${daily.toFixed(2)}% 為上限；連續虧損達標即停止交易。 `);
    flags.push(`計畫總曝險上限 ${exposure.toFixed(0)}%；分數再高也不突破預先設定的曝險框架。 `);
    if(profile.horizon==="day") flags.push("日內交易模式：若開盤 30 分鐘方向不清，避免為了分數而硬做。 ");
    if(profile.horizon==="position") flags.push("波段／部位交易模式：單日分數只影響加減碼節奏，不應推翻長線投資論點。 ");
    flags.push("任何進場都先寫明停損價、停利條件與取消交易條件。 ");
    return [...new Set(flags)];
  }
  function buildAdvice(score,chart,pillars,luck,flags,profile,precision){
    const dayGod=tenGod(chart.dayMaster,pillars.day.stem); const hourGod=pillars.hour?tenGod(chart.dayMaster,pillars.hour.stem):""; const dayBrief=TEN_GOD_BRIEF[dayGod]||"";
    const unit=Number(profile.riskUnit||1);
    const horizonLabel=profile.horizon==="day"?"日內／短打":profile.horizon==="position"?"波段／部位":"隔日到數週波段";
    const pos = score>=82?"可用計畫部位的 40%–60%":score>=70?"可用計畫部位的 25%–45%":score>=58?"以 10%–25% 試單或觀察為主":score>=46?"建議 0%–15%，只做必要調整":"建議 0%，不做新倉或槓桿";
    const style = score>=70?"若已有明確標的與交易計畫，可分批，不追市價。":score>=58?"適合研究清單、回測策略、等待突破或回測確認。":"適合檢查持倉風險、降低噪音交易、暫停衝動單。";
    const precisionText=precision?` 排盤可信度：${precision.label} ${precision.score}/100。`:"";
    return `交易週期：${horizonLabel}。流日 ${pillars.day.text} 對你形成「${dayGod}」，流時 ${pillars.hour?.text||"--"} 為「${hourGod||"--"}」。${dayBrief} 今日建議部位：${pos}；單筆風險上限 ${unit.toFixed(2)}%，單日風險 ${Number(profile.dailyRiskUnit||2.5).toFixed(2)}%，總曝險上限 ${Number(profile.maxExposure||60).toFixed(0)}%。${style}${precisionText}`;
  }
  function scan(profile,startDate,days=30){const arr=[]; for(let i=0;i<days;i++){const d=addDays(startDate,i); arr.push(forecast(profile,d));} return arr;}
  function analyzeName(name,override=""){
    const clean=String(name||"").replace(/\s+/g,""); if(!clean) return {ready:false,warning:"未輸入姓名"};
    const overrideNums=String(override||"").split(/[，,\s]+/).filter(Boolean).map(x=>Number(x)).filter(n=>Number.isFinite(n)&&n>0);
    const chars=[...clean]; const strokes=[]; const unknown=[];
    chars.forEach((ch,i)=>{const st=overrideNums[i] || KNOWN_STROKES[ch]; if(st) strokes.push(st); else {strokes.push(0); unknown.push(ch);}});
    if(strokes.some(n=>!n)) return {ready:false,chars,strokes,unknown,warning:`缺少康熙筆畫：${unknown.join("、")}。請在設定輸入覆寫筆畫。`};
    const surname=strokes[0]; const given=strokes.slice(1); const sum=strokes.reduce((a,b)=>a+b,0);
    const tian=surname+1; const ren=surname+(given[0]||1); const di=given.length>1?given.reduce((a,b)=>a+b,0):((given[0]||1)+1); const zong=sum; const wai=zong-ren+1;
    const grids={天格:tian,人格:ren,地格:di,外格:wai,總格:zong};
    const gridRows=Object.entries(grids).map(([k,v])=>({name:k,value:v,element:numberElement(v),luck:numberLuck(v)}));
    const nameScore=gridRows.reduce((s,r)=>s+(r.luck.label==="吉"?8:r.luck.label==="半吉"?2:-6),0);
    const overallLabel=nameScore>=24?"吉勢較明":nameScore>=8?"平穩可用":nameScore>=-8?"吉凶參半":"需以八字喜用修正";
    return {ready:true,chars,strokes,grids,gridRows,personalityElement:numberElement(ren),totalElement:numberElement(zong),nameScore,overallLabel,warning:unknown.length?`部分字未確認：${unknown.join("、")}`:""};
  }
  function numberElement(n){return NAME_ELEMENT_BY_DIGIT[mod(n,10)];}
  function numberLuck(n){const v=((n-1)%81)+1; if(GOOD_STROKE_NUMBERS.has(v)) return {label:"吉",value:v}; if(MID_STROKE_NUMBERS.has(v)) return {label:"半吉",value:v}; return {label:"凶",value:v};}
  function loadProfile(){try{return {...DEFAULT_PROFILE,...(JSON.parse(localStorage.getItem(STORAGE_KEY)||"null")||{})};}catch{return {...DEFAULT_PROFILE};}}
  function saveProfile(p){localStorage.setItem(STORAGE_KEY,JSON.stringify(p));}
  function clearProfile(){localStorage.removeItem(STORAGE_KEY);}
  function hasProfile(p){return !!(p.name && p.birthDate && p.birthTime);}
  function loadTrades(){try{return JSON.parse(localStorage.getItem(TRADE_STORAGE_KEY)||"[]")||[];}catch{return [];}}
  function saveTrades(rows){localStorage.setItem(TRADE_STORAGE_KEY,JSON.stringify(rows.slice(-500)));}
  function clearTrades(){localStorage.removeItem(TRADE_STORAGE_KEY);}
  global.BaZiEngine={STORAGE_KEY,TRADE_STORAGE_KEY,DEFAULT_PROFILE,mod,clamp,pad,civilFields,fmt,fmtDT,addDays,addMonths,addYears,parseDateLocal,nowCivil,esc,gzFromIndex,pillarToIndex,parsePillarText,parseElements,nextPillar,julianDay,sunLongitude,equationOfTimeMinutes,solarTermsForYear,nearestJie,adjustedBirthDate,applySolarTime,yearPillar,monthInfo,dayPillar,hourPillar,tenGod,elementScores,dayMasterStrength,suggestUseful,detectPattern,buildChart,forecast,marketImpact,applyMarketGate,positionSize,intradayPlan,behavioralProfile,scan,analyzeName,loadProfile,saveProfile,clearProfile,hasProfile,loadTrades,saveTrades,clearTrades,currentLuck,precisionReport,emptyBranches,shenSha,branchRelations,explainInvestorBias};
})(typeof window !== "undefined" ? window : globalThis);
