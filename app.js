(function(){
  "use strict";
  const E = window.BaZiEngine;
  const D = window.BaZiData;
  const $ = id => document.getElementById(id);
  const GATE_KEY = "bazi-invest-ultimate-market-gate-v2";
  const DEFAULT_GATE = {trend:"neutral",volatility:"normal",eventRisk:"none",confirmation:"mixed",liquidity:"normal",positionState:"flat"};
  let profile = E.loadProfile();
  let marketGate = loadGate();

  function setAppHeight(){document.documentElement.style.setProperty("--app-height", `${window.innerHeight}px`);} 
  window.addEventListener("resize", setAppHeight); window.addEventListener("orientationchange", setAppHeight); setAppHeight();

  function has(id){return !!$(id);} 
  function value(id, fallback=""){const el=$(id); return el ? el.value : fallback;}
  function setValue(id,v){const el=$(id); if(el) el.value = v ?? "";}
  function setChecked(id,v){const el=$(id); if(el) el.checked = !!v;}
  function setText(id,v){const el=$(id); if(el) el.textContent = v ?? "";}
  function setHTML(id,v){const el=$(id); if(el) el.innerHTML = v ?? "";}
  function safeRun(fn,fallback=null){try{return fn();}catch(err){console.error(err); return fallback;}}
  function emptyState(text){return `<div class="empty-state">${E.esc(text)}</div>`;}
  function money(n){return Number(n||0).toLocaleString("zh-TW",{maximumFractionDigits:0});}
  function sessionToTime(v){return {preopen:"08:45",open:"09:30",midday:"12:30",close:"13:25",review:"20:00"}[v] || v || "09:30";}
  function todayDate(){const n=E.nowCivil(profile.timezone||8); const t=sessionToTime(profile.defaultSessionKey||profile.defaultSession||"09:30"); const [h,m]=t.split(":").map(Number); n.setUTCHours(Number.isFinite(h)?h:9,Number.isFinite(m)?m:30,0,0); return n;}
  function dateWithTime(dateString,time="09:30"){return E.parseDateLocal(dateString,sessionToTime(time));}
  function gradeClass(g){return `grade-${String(g||"").replace(/[^A-E]/g,"")}`;}
  function clampText(s,len=60){s=String(s||""); return s.length>len ? s.slice(0,len-1)+"…" : s;}

  function route(name){
    document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));
    const target=$(`screen${name[0].toUpperCase()}${name.slice(1)}`)||$("screenToday");
    target.classList.add("active");
    document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active", b.dataset.route===name));
    window.scrollTo(0,0);
    if(name==="chart") renderChart();
    if(name==="risk") renderRisk();
    if(name==="knowledge") renderKnowledge();
    if(name==="forecast" && !value("targetDate")) setValue("targetDate", E.fmt(todayDate()));
  }
  function bindRoutes(){document.querySelectorAll("[data-route]").forEach(el=>el.addEventListener("click",()=>route(el.dataset.route))); $("openSettingsBtn")?.addEventListener("click",()=>route("settings"));}

  function fillSettings(){
    const p={...E.DEFAULT_PROFILE,...profile};
    setValue("nameInput",p.name||""); setValue("strokeOverrideInput",p.strokeOverride||""); setValue("genderInput",p.gender||"male");
    setValue("assetClassInput",p.assetClass||"tw_stock"); setValue("birthDateInput",p.birthDate||""); setValue("birthTimeInput",p.birthTime||"");
    setValue("timezoneInput",String(p.timezone??8)); setValue("longitudeInput",String(p.longitude??120.30));
    setChecked("solarTimeInput",p.useSolarTime!==false); setChecked("equationInput",p.useEquationOfTime!==false); setChecked("ziBoundaryInput",p.ziBoundaryNextDay!==false);
    setValue("riskInput",p.risk||"balanced"); setValue("horizonInput",p.horizon||"swing"); setValue("riskUnitInput",String(p.riskUnit??1));
    setValue("dailyRiskUnitInput",String(p.dailyRiskUnit??2.5)); setValue("accountSizeInput",String(p.accountSize??1000000)); setValue("maxExposureInput",String(p.maxExposure??60));
    setValue("defaultSessionInput",p.defaultSessionKey||keyFromSession(p.defaultSession)||"open"); setChecked("requireConfirmInput",p.requireMarketConfirm!==false);
    setValue("luckDirectionInput",p.luckDirectionOverride||"auto"); setValue("yearOverrideInput",p.yearOverride||""); setValue("monthOverrideInput",p.monthOverride||""); setValue("dayOverrideInput",p.dayOverride||""); setValue("hourOverrideInput",p.hourOverride||""); setValue("customUsefulInput",p.customUseful||""); setValue("customAvoidInput",p.customAvoid||"");
    if(has("capitalInput") && !value("capitalInput")) setValue("capitalInput",p.accountSize||"");
    if(has("maxRiskInput") && !value("maxRiskInput")) setValue("maxRiskInput",p.riskUnit||1);
    fillGate();
  }
  function keyFromSession(time){return {"08:45":"preopen","09:30":"open","12:30":"midday","13:25":"close","13:35":"close","20:00":"review"}[time]||"open";}
  function readSettings(){
    const sessionKey=value("defaultSessionInput","open");
    const account=Number(value("accountSizeInput", profile.accountSize||1000000)) || profile.accountSize || 1000000;
    return {...E.DEFAULT_PROFILE,...profile,
      name:value("nameInput").trim(), strokeOverride:value("strokeOverrideInput").trim(), gender:value("genderInput","male"), assetClass:value("assetClassInput","tw_stock"),
      birthDate:value("birthDateInput"), birthTime:value("birthTimeInput"), timezone:Number(value("timezoneInput",8)), longitude:Number(value("longitudeInput",120.30)) || 120.30,
      useSolarTime:has("solarTimeInput")?$("solarTimeInput").checked:true, useEquationOfTime:has("equationInput")?$("equationInput").checked:true, ziBoundaryNextDay:has("ziBoundaryInput")?$("ziBoundaryInput").checked:true,
      luckDirectionOverride:value("luckDirectionInput","auto"), yearOverride:value("yearOverrideInput").trim(), monthOverride:value("monthOverrideInput").trim(), dayOverride:value("dayOverrideInput").trim(), hourOverride:value("hourOverrideInput").trim(), customUseful:value("customUsefulInput").trim(), customAvoid:value("customAvoidInput").trim(),
      risk:value("riskInput","balanced"), horizon:value("horizonInput","swing"), riskUnit:Math.max(0.1,Math.min(5,Number(value("riskUnitInput",1))||1)), dailyRiskUnit:Math.max(0.1,Math.min(10,Number(value("dailyRiskUnitInput",2.5))||2.5)), accountSize:account, maxExposure:Math.max(0,Math.min(100,Number(value("maxExposureInput",60))||60)),
      defaultSessionKey:sessionKey, defaultSession:sessionToTime(sessionKey), requireMarketConfirm:has("requireConfirmInput")?$("requireConfirmInput").checked:true
    };
  }

  function loadGate(){try{return {...DEFAULT_GATE,...(JSON.parse(localStorage.getItem(GATE_KEY)||"null")||{})};}catch{return {...DEFAULT_GATE};}}
  function saveGate(g){marketGate={...DEFAULT_GATE,...g}; localStorage.setItem(GATE_KEY,JSON.stringify(marketGate));}
  function readGate(){
    const trendMap={unknown:"neutral",up:"up",range:"neutral",down:"down"};
    const volMap={normal:"normal",high:"high",panic:"extreme"};
    const eventMap={normal:"none",earnings:"medium",macro:"high"};
    return {trend:trendMap[value("marketTrendInput","unknown")]||"neutral", volatility:volMap[value("marketVolatilityInput","normal")]||"normal", eventRisk:eventMap[value("eventRiskInput","normal")]||"none", confirmation:value("confirmationInput",marketGate.confirmation||"mixed"), liquidity:value("liquidityInput",marketGate.liquidity||"normal"), positionState:value("positionStateInput",marketGate.positionState||"flat")};
  }
  function fillGate(){
    const revTrend={strongUp:"up",up:"up",neutral:"range",down:"down",strongDown:"down"}; const revVol={low:"normal",normal:"normal",high:"high",extreme:"panic"}; const revEvent={none:"normal",medium:"earnings",high:"macro"};
    setValue("marketTrendInput",revTrend[marketGate.trend]||"unknown"); setValue("marketVolatilityInput",revVol[marketGate.volatility]||"normal"); setValue("eventRiskInput",revEvent[marketGate.eventRisk]||"normal"); setValue("confirmationInput",marketGate.confirmation||"mixed"); setValue("liquidityInput",marketGate.liquidity||"normal"); setValue("positionStateInput",marketGate.positionState||"flat");
  }
  function marketOptionsFromGate(g=marketGate){return {marketBias:g.confirmation==="pass"?"confirmed":g.confirmation==="fail"?"against":"unknown",volatility:g.volatility==="extreme"?"extreme":g.volatility,eventRisk:g.eventRisk==="none"?"normal":g.eventRisk==="medium"?"medium":"high"};}
  function forecastWithGate(date){const base=E.forecast(profile,date,marketOptionsFromGate()); return E.applyMarketGate(base, marketGate);}

  function bindForms(){
    $("profileForm")?.addEventListener("submit", e=>{e.preventDefault(); profile=readSettings(); E.saveProfile(profile); renderAll(); route("today");});
    $("clearBtn")?.addEventListener("click",()=>{if(confirm("確定清除本機命盤與備份欄位？")){E.clearProfile(); profile=E.loadProfile(); setValue("backupBox",""); renderAll(); route("settings");}});
    $("forecastBtn")?.addEventListener("click",()=>renderForecast(true));
    $("compareDatesBtn")?.addEventListener("click",renderCompareDates);
    $("scanBtn")?.addEventListener("click",renderScan);
    $("saveMarketBtn")?.addEventListener("click",()=>{saveGate(readGate()); renderRisk(); renderToday(); renderForecast(false);});
    $("positionCalcBtn")?.addEventListener("click",renderPositionSize);
    $("saveJournalBtn")?.addEventListener("click",saveJournal);
    $("exportBtn")?.addEventListener("click",exportBackup);
    $("importBtn")?.addEventListener("click",importBackup);
  }

  function renderAll(){fillSettings(); if(has("targetDate")&&!value("targetDate")) setValue("targetDate",E.fmt(todayDate())); if(has("targetTime")&&!value("targetTime")) setValue("targetTime",profile.defaultSession||"09:30"); renderToday(); renderChart(); renderRisk(); renderKnowledge();}
  function renderToday(){
    const hasProfile=E.hasProfile(profile); const notice=$("profileNotice"); if(notice) notice.style.display=hasProfile?"none":"block";
    if(!hasProfile){setText("todaySubtitle","請先在設定輸入出生資料與姓名。"); setText("todayGrade","--"); setText("todayScore","未評分"); setText("todayAction","尚未產生"); setText("todayAdvice","建立命盤後會顯示今日宜忌、倉位、追價風險與停損提醒。"); setText("todayBasis","--"); setText("todayBasisText","--"); setText("precisionTitle","--"); setText("precisionText","--"); setHTML("sessionList",emptyState("尚未建立命盤")); setHTML("scoreBreakdown",emptyState("尚未建立命盤")); setHTML("riskChecklist",""); setHTML("weekList",emptyState("尚未建立命盤")); return;}
    const r=safeRun(()=>forecastWithGate(todayDate()),null); if(!r){setText("todayAdvice","計算失敗，請檢查出生資料、覆核四柱或姓名筆畫。 "); return;}
    setText("todaySubtitle",`${E.fmtDT(r.target)}｜流日 ${r.pillars.day.text}｜流時 ${r.pillars.hour.text}｜大運 ${r.luck.pillar.text}｜市場調整 ${r.marketDelta>=0?"+":""}${r.marketDelta||0}`);
    setText("todayGrade",r.grade); setText("todayScore",`${r.score} 分`); setText("todayAction",r.stance); setText("todayAdvice",r.advice);
    setText("todayBasis",`${r.chart.dayMaster}日主 ${r.chart.strength.label}｜${r.chart.pattern.god}格｜喜用 ${r.chart.useful.useful.join("、")}`);
    setText("todayBasisText",`${r.chart.useful.source} 今日月令：${r.pillars.month.branch}；${D.SEASON_TONE[r.pillars.month.branch]||""} 行為偏誤：${r.investorBias}`);
    setText("precisionTitle",`排盤可信度 ${r.precision.label}｜${r.precision.score}/100`); setText("precisionText",r.precision.notes.join(" "));
    setHTML("scoreBreakdown",renderBreakdown(r.breakdown)); setHTML("riskChecklist",r.riskFlags.map(x=>`<li>${E.esc(x)}</li>`).join("")); renderSessions(); renderWeek();
  }
  function renderSessions(){
    if(!E.hasProfile(profile)){setHTML("sessionList",emptyState("尚未建立命盤")); return;}
    const rows=E.intradayPlan(profile,todayDate()).map(row=>({time:row.time,label:row.label,result:E.applyMarketGate(row.result,marketGate)}));
    setHTML("sessionList", rows.map(x=>`<div class="session-row ${gradeClass(x.result.grade)}"><span>${E.esc(x.label)}<small>${E.esc(x.time)}</small></span><b>${x.result.grade} ${x.result.score}</b><em>${E.esc(clampText(x.result.stance,32))}</em></div>`).join(""));
  }
  function renderWeek(){
    const rows=[]; const base=todayDate(); const [h,m]=sessionToTime(profile.defaultSessionKey||profile.defaultSession||"09:30").split(":").map(Number);
    for(let i=0;i<7;i++){const d=E.addDays(base,i); d.setUTCHours(h||9,m||30,0,0); rows.push(forecastWithGate(d));}
    setHTML("weekList",rows.map(r=>`<div class="week-item ${gradeClass(r.grade)}"><div><strong>${E.fmt(r.target)}</strong><span>${r.pillars.day.text}｜${E.esc(clampText(r.stance,28))}</span></div><b>${r.grade}</b><small>${r.score}</small></div>`).join(""));
  }

  function renderForecast(force=false){
    if(!E.hasProfile(profile)){if(force)route("settings"); return;}
    if(!force && !$("forecastResult")?.innerHTML) return;
    const d=value("targetDate") || E.fmt(todayDate()); const t=value("targetTime",profile.defaultSession||"09:30"); const date=dateWithTime(d,t);
    const r=safeRun(()=>forecastWithGate(date),null); if(!r){setHTML("forecastResult",emptyState("計算失敗，請檢查日期或覆核四柱格式。")); return;}
    setHTML("forecastResult",`<article class="hero-card compact"><div><p class="eyebrow">${E.fmtDT(r.target)} 指定時間</p><h2>${r.grade}｜${r.score} 分</h2><p class="muted">流年 ${r.pillars.year.text}｜流月 ${r.pillars.month.text}｜流日 ${r.pillars.day.text}｜流時 ${r.pillars.hour.text}｜大運 ${r.luck.pillar.text}</p></div><div class="score-ring"><span>${r.grade}</span><small>${r.score} 分</small></div></article><article class="card"><p class="eyebrow">操作結論</p><h3>${E.esc(r.stance)}</h3><p class="body-text">${E.esc(r.advice)}</p><p class="body-text"><strong>偏誤提醒：</strong>${E.esc(r.investorBias||"")}</p></article><article class="card"><p class="eyebrow">可信度</p><h3>${r.precision.label}｜${r.precision.score}/100</h3><p class="body-text">${E.esc(r.precision.notes.join(" "))}</p></article><article class="card"><p class="eyebrow">風控清單</p><ul class="check-list">${r.riskFlags.map(x=>`<li>${E.esc(x)}</li>`).join("")}</ul></article><article class="card"><p class="eyebrow">分數拆解</p><div class="breakdown-list">${renderBreakdown(r.breakdown)}</div></article>`);
  }
  function renderCompareDates(){
    if(!E.hasProfile(profile)){route("settings");return;}
    const lines=value("compareDatesInput").split(/\n+/).map(x=>x.trim()).filter(Boolean);
    const rows=lines.map(line=>{const [d,t="09:30"]=line.split(/\s+/); return safeRun(()=>forecastWithGate(dateWithTime(d,t)),null);}).filter(Boolean).sort((a,b)=>b.score-a.score);
    setHTML("compareDatesResult", rows.map(scanRow).join("") || emptyState("請輸入日期，例如 2026-06-17 09:30"));
  }
  function renderScan(){
    if(!E.hasProfile(profile)){route("settings");return;}
    const days=Number(value("scanDaysInput",30))||30; const base=todayDate(); const [h,m]=sessionToTime(value("targetTime",profile.defaultSession||"09:30")).split(":").map(Number); base.setUTCHours(h||9,m||30,0,0);
    const rows=[]; for(let i=0;i<days;i++){const d=E.addDays(base,i); rows.push(forecastWithGate(d));}
    const top=[...rows].sort((a,b)=>b.score-a.score).slice(0,7), low=[...rows].sort((a,b)=>a.score-b.score).slice(0,7);
    setHTML("scanResult",`<div class="scan-group"><h4>較順的日子</h4>${top.map(scanRow).join("")}</div><div class="scan-group"><h4>需保守的日子</h4>${low.map(scanRow).join("")}</div>`);
  }
  function scanRow(r){return `<div class="scan-row ${gradeClass(r.grade)}"><span>${E.fmt(r.target)}</span><strong>${r.grade} ${r.score}</strong><small>${r.pillars.day.text}｜${E.esc(clampText(r.stance,34))}</small></div>`;}

  function renderChart(){
    if(!E.hasProfile(profile)){setHTML("chartGrid",emptyState("尚未建立命盤")); ["chartWarnings","elementMeter","tenGodGrid","luckList","nameGrid"].forEach(id=>setHTML(id,"")); return;}
    const chart=safeRun(()=>E.buildChart(profile),null); if(!chart){setHTML("chartGrid",emptyState("命盤計算失敗，請檢查出生資料或四柱覆核格式。")); return;}
    const pillars=[["年柱",chart.year],["月柱",chart.month],["日柱",chart.day],["時柱",chart.hour]];
    setHTML("chartGrid",pillars.map(([name,p])=>pillarCard(name,p,chart.dayMaster)).join(""));
    const warnings=[]; if(chart.boundaryWarning) warnings.push(chart.boundaryWarning); if(chart.name.warning) warnings.push(chart.name.warning); if(chart.overrideNotes?.length) warnings.push(`手動覆核：${chart.overrideNotes.join("、")}`);
    const pr=E.precisionReport(chart,todayDate(),profile); warnings.push(`排盤可信度 ${pr.label} ${pr.score}/100：${pr.notes.join(" ")}`); setHTML("chartWarnings",warnings.map(w=>`<div class="warning">${E.esc(w)}</div>`).join(""));
    setText("dayMasterTitle",`${chart.dayMaster}日主｜${chart.dayElement}｜${chart.strength.label}｜十二運 ${chart.strength.stage}`);
    setText("dayMasterText",`喜用：${chart.useful.useful.join("、")}；忌避：${chart.useful.avoid.join("、")}。${chart.useful.source}`);
    renderElementMeter(chart); renderTenGodGrid(chart); renderInvestorProfile(chart); renderLuck(chart); renderName(chart.name);
  }
  function pillarCard(name,p,dm){const hidden=(D.HIDDEN_STEMS[p.branch]||[]).map(h=>`${h.stem}${E.tenGod(dm,h.stem)}${Math.round(h.weight*100)}%`).join("、"); return `<div class="pillar-card"><span>${name}</span><strong>${p.text}</strong><small>${p.stemEl}${p.branchEl}｜${E.tenGod(dm,p.stem)}</small><em>${E.esc(hidden)}</em></div>`;}
  function renderElementMeter(chart){const vals=Object.values(chart.elementScores); const max=Math.max(...vals,1); setHTML("elementMeter",D.ELEMENTS.map(el=>{const val=chart.elementScores[el]; return `<div class="meter-row"><span>${el}</span><div class="meter"><i style="width:${Math.round(val/max*100)}%"></i></div><b>${val.toFixed(1)}</b></div>`;}).join(""));}
  function renderTenGodGrid(chart){setHTML("tenGodGrid",Object.entries(chart.tenGodCounts).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="tag-card"><strong>${k}</strong><span>${v.toFixed(1)}</span><small>${E.esc(D.TEN_GOD_BRIEF[k]||"")}</small></div>`).join(""));}
  function renderInvestorProfile(chart){const bp=E.behavioralProfile(chart); setText("investorProfileTitle",`${chart.pattern.god}格｜${chart.pattern.quality}｜主偏誤 ${bp.mainGod}`); setText("investorProfileText",`${chart.pattern.text} ${bp.rules.map(r=>r.title+"："+r.text).join(" ")}`);}
  function renderLuck(chart){const now=E.currentLuck(chart,todayDate()); setText("luckTitle",`${chart.luck.forward?"順行":"逆行"}｜約 ${chart.luck.startAge.toFixed(1)} 歲起運｜目前 ${now.pillar.text}`); setHTML("luckList",chart.luck.cycles.slice(0,8).map(c=>`<div class="luck-row${c.i===now.i?" active":""}"><strong>${c.pillar.text}</strong><span>${c.ageStart.toFixed(1)}–${c.ageEnd.toFixed(1)}歲</span><small>${E.fmt(c.startDate)} 起</small></div>`).join(""));}
  function renderName(n){if(!n.ready){setText("nameTitle","姓名資料不足"); setHTML("nameGrid",""); setText("nameText",n.warning||"請輸入姓名。若是罕用字，請填康熙筆畫覆寫。"); return;} setText("nameTitle",`${n.chars.join("")}｜${n.overallLabel}`); setHTML("nameGrid",n.gridRows.map(r=>`<div class="name-cell"><span>${r.name}</span><strong>${r.value}</strong><small>${r.element}｜${r.luck.label}</small></div>`).join("")); setText("nameText",`筆畫：${n.strokes.join("、")}。人格五行 ${n.personalityElement}、總格五行 ${n.totalElement}；姓名只作長期風格輔助，不主導單日買賣。`);}

  function renderRisk(){
    fillGate();
    if(E.hasProfile(profile)){const r=safeRun(()=>forecastWithGate(todayDate()),null); setHTML("decisionPanel",r?`<div class="decision-grid"><div><span>今日評級</span><strong>${r.grade}</strong><small>${r.score} 分</small></div><div><span>命理原始</span><strong>${r.baseScore??r.rawScore}</strong><small>市場前</small></div><div><span>市場修正</span><strong class="${(r.marketDelta||0)>=0?"plus":"minus"}">${(r.marketDelta||0)>=0?"+":""}${r.marketDelta||0}</strong><small>${marketGate.confirmation==="pass"?"已確認":"未完整確認"}</small></div></div><p class="body-text">${E.esc(r.stance)}</p><p class="body-text">${E.esc(r.advice)}</p>`:emptyState("計算失敗"));} else setHTML("decisionPanel",emptyState("尚未建立命盤"));
    renderJournal();
  }
  function renderPositionSize(){const r=E.positionSize({capital:value("capitalInput"),riskPercent:value("maxRiskInput"),entry:value("entryPriceInput"),stop:value("stopPriceInput")}); if(!r.ok){setHTML("positionResult",`<div class="warning">${E.esc(r.error)}</div>`);return;} setHTML("positionResult",`<div class="stats-grid"><div><span>可承擔風險</span><strong>${money(r.riskMoney)}</strong></div><div><span>建議單位</span><strong>${money(r.units)}</strong></div><div><span>停損距離</span><strong>${r.stopPct.toFixed(2)}%</strong></div><div><span>名目金額</span><strong>${money(r.notional)}</strong></div></div><p class="hint">若今日為 D/E 或市場確認未通過，建議再將計算單位降低一半或只管理既有部位。</p>`);}
  function saveJournal(){const text=value("journalInput").trim(); const rawSymbol=value("tradeSymbolInput").trim(); const symbol=rawSymbol||"自用紀錄"; const action=value("tradeActionInput","note"); const mood=value("journalMoodInput","neutral"); const rawR=value("tradeResultInput").trim(); const resultR=rawR===""?null:Number(rawR); if(!text && !rawSymbol && rawR==="")return; const r=E.hasProfile(profile)?safeRun(()=>forecastWithGate(todayDate()),null):null; const rows=E.loadTrades(); rows.push({createdAt:Date.now(),date:E.fmt(todayDate()),note:text,grade:r?.grade||"--",score:r?.score||"--",symbol,action,mood,resultR:Number.isFinite(resultR)?resultR:null}); E.saveTrades(rows); setValue("journalInput",""); setValue("tradeSymbolInput",""); setValue("tradeResultInput",""); renderJournal();}
  function renderJournal(){const all=E.loadTrades().sort((a,b)=>b.createdAt-a.createdAt); const rows=all.slice(0,20); if(!rows.length){setHTML("journalList",emptyState("尚無日誌。建議記錄：交易前分數、進場原因、停損、是否遵守計畫、盤後 R 值。")); return;} const closed=all.filter(x=>Number.isFinite(Number(x.resultR))); const totalR=closed.reduce((s,x)=>s+Number(x.resultR),0); const avgR=closed.length?totalR/closed.length:0; const winRate=closed.length?closed.filter(x=>Number(x.resultR)>0).length/closed.length*100:0; const stats=`<div class="stats-grid"><div><span>已填 R 筆數</span><strong>${closed.length}</strong></div><div><span>累計 R</span><strong class="${totalR>=0?"plus":"minus"}">${totalR.toFixed(1)}</strong></div><div><span>平均 R</span><strong class="${avgR>=0?"plus":"minus"}">${avgR.toFixed(2)}</strong></div><div><span>勝率</span><strong>${winRate.toFixed(0)}%</strong></div></div>`; const list=rows.map(r=>`<div class="journal-item"><strong>${E.esc(r.date)}｜${E.esc(r.grade)} ${E.esc(String(r.score))}｜${E.esc(r.symbol||"紀錄")}</strong><p>${E.esc(actionText(r.action))}｜狀態：${E.esc(moodText(r.mood))}${Number.isFinite(Number(r.resultR))?`｜R：${Number(r.resultR).toFixed(1)}`:""}</p><p>${E.esc(r.note||"")}</p></div>`).join(""); setHTML("journalList",stats+list);}

  function actionText(v){return {observe:"觀察",buy:"進場／加碼",sell:"減碼／出場",hedge:"避險",skip:"放棄交易",note:"純紀錄"}[v]||"紀錄";}
  function moodText(v){return {planned:"照計畫",hesitate:"猶豫",impulsive:"衝動",revenge:"想翻本",neutral:"未標記"}[v]||"未標記";}
  function renderKnowledge(){const extras=[{title:"手動覆核優先",text:"若你用專業萬年曆確認四柱，請填入覆核欄位。節氣交界、子時換日、真太陽時邊界，比一般五行加減更重要。"},{title:"職業投資者模式",text:"A/B 日不是買進訊號，D/E 日也不是放空訊號；它們是你的執行狀態與風控濾網。真正交易仍應由市場系統決定，命理只決定是否加速、縮手或等待。"},{title:"自我回測",text:"請用日誌累積至少 50 筆以上紀錄，比對分數與實際 R 值。若某種分數對你無效，就把它降權；這比迷信單日結論更準。"}]; const blocks=[...D.KNOWLEDGE_BLOCKS,...extras]; setHTML("knowledgeBlocks",blocks.map(k=>`<div class="knowledge-block"><h3>${E.esc(k.title)}</h3><p>${E.esc(k.text)}</p></div>`).join(""));}
  function renderBreakdown(items){return (items||[]).filter(x=>x&&(x.text||x.label)).slice(0,44).map(x=>{const sc=Number(x.score)||0; return `<div class="breakdown-item"><div><strong>${E.esc(x.label||"判斷")}</strong><span>${E.esc(x.text||"")}</span></div><b class="${sc>=0?"plus":"minus"}">${sc>0?"+":""}${Math.round(sc)}</b></div>`;}).join("");}
  function exportBackup(){const payload={version:"ultimate-v2",exportedAt:new Date().toISOString(),profile:E.loadProfile(),marketGate,trades:E.loadTrades()}; setValue("backupBox",JSON.stringify(payload,null,2));}
  function importBackup(){try{const data=JSON.parse(value("backupBox")); if(data.profile){E.saveProfile({...E.DEFAULT_PROFILE,...data.profile}); profile=E.loadProfile();} if(data.marketGate) saveGate(data.marketGate); if(Array.isArray(data.trades)) E.saveTrades(data.trades); renderAll(); alert("匯入完成");}catch{alert("JSON 格式錯誤");}}
  function init(){bindRoutes(); bindForms(); fillSettings(); renderAll(); if("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js").catch(console.warn);}
  document.addEventListener("DOMContentLoaded", init);
})();
