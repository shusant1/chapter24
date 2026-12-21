/* Focus interface. The data engine is in shared/project30-focus.js. */
(() => {
  "use strict";
  const focus = window.Project30Focus;
  const tasks = window.Project30Data;
  const $ = id => document.getElementById(id);
  if (!focus || !tasks) return;
  const views = ["timer","history","break","notes"];
  let view = "timer", mode = "countdown", minutes = 45, currentId = null, reviewId = null;
  let lastHistoryCount = -1;
  const fmtTime = ms => {
    const sec = Math.max(0,Math.ceil(ms/1000));
    const hh = Math.floor(sec/3600), mm = Math.floor(sec/60)%60, ss = sec%60;
    return hh ? `${hh}:${String(mm).padStart(2,"0")}:${String(ss).padStart(2,"0")}` : `${String(mm).padStart(2,"0")}:${String(ss).padStart(2,"0")}`;
  };
  const fmtTotal = ms => { const min = Math.round(ms/60000); return min>=60 ? `${Math.floor(min/60)}h ${String(min%60).padStart(2,"0")}m` : `${min}m`; };
  const notice = (text, error = false) => { const n = $("focus-notice"); n.textContent=text || ""; n.hidden=!text; n.classList.toggle("p30-error",error); };
  const attempt = (fn, success) => { try { const result=fn(); render(); if (success) notice(success); else notice(""); return result; } catch(e) { notice(e.message || "Action failed",true); return null; } };
  function openView(name, focusTab=false) {
    if (!views.includes(name) || $("focus-nav-"+name).hidden) name="timer";
    view=name;
    for (const key of views) {
      const selected=key===name;
      $("focus-view-"+key).hidden=!selected;
      const tab=$("focus-nav-"+key);
      tab.classList.toggle("is-active",selected);
      tab.setAttribute("aria-selected",String(selected));
      tab.tabIndex=selected?0:-1;
    }
    if (focusTab) $("focus-nav-"+name).focus();
  }
  function updateSetup() {
    $("focus-duration-controls").hidden=mode==="stopwatch";
    $("focus-block-controls").hidden=mode==="stopwatch";
    $("focus-block-break-wrap").hidden=$("focus-block-count").value==="1";
    for (const key of ["countdown","stopwatch"]) {
      const control=$("focus-mode-"+key),active=key===mode;
      control.classList.toggle("is-selected",active);control.setAttribute("aria-pressed",String(active));
    }
    const custom=$("focus-custom-minutes").value.trim();
    for (const item of document.querySelectorAll(".focus-preset")) item.classList.toggle("is-selected", !custom && Number(item.dataset.minutes)===minutes);
    if (!focus.active()) {
      $("focus-mode-label").textContent=mode==="countdown"?"Countdown":"Stopwatch";
      $("focus-time").textContent=mode==="countdown"?fmtTime(minutes*60000):"00:00";
      $("focus-dial").style.setProperty("--focus-pct", "0%");
    }
  }
  function fillInterestSelect() {
    const select=$("focus-interest-select");
    const selected=select.dataset.ready?select.value:new URLSearchParams(location.search).get("interest")||"";
    select.replaceChildren(new Option("Unassigned (no weekly credit)",""));
    for(const area of window.Project30Week?.interests().filter(a=>a.active!==false)||[])select.append(new Option(area.name,area.id));
    select.value=[...select.options].some(o=>o.value===selected)?selected:"";
    select.dataset.ready="true";
  }
  function fillTaskSelect() {
    const select=$("focus-task-select");
    const choiceFromUrl=new URLSearchParams(location.search).get("task") || "";
    const saved=select.dataset.ready ? select.value : choiceFromUrl;
    const options=[{id:"",title:"Independent session"}, ...tasks.summary(tasks.today()).tasks];
    select.replaceChildren();
    for (const t of options) { const o=document.createElement("option");o.value=t.id;o.textContent=t.title;select.append(o); }
    select.value=options.some(t=>t.id===saved)?saved:"";
    select.dataset.ready="true";
  }
  function updateClock(s) {
    const state=focus.status(s);
    if (!state) return;
    const countdown=state.mode==="countdown";
    const between=state.plan?.stage==="between";
    const multiple=state.plan?.total>1;
    $("focus-block-label").hidden=!multiple;
    $("focus-block-label").textContent=multiple?`Block ${state.plan.index} / ${state.plan.total}`:"";
    $("focus-time").textContent=fmtTime(countdown?state.remainingMs:state.elapsedMs);
    $("focus-time-caption").textContent=countdown ? "REMAINING" : "ELAPSED";
    $("focus-mode-label").textContent=countdown?"Countdown":"Stopwatch";
    const progress=countdown? Math.min(100,state.elapsedMs/state.goalMs*100) : Math.min(100,state.elapsedMs/(4*3600000)*100);
    $("focus-dial").style.setProperty("--focus-pct",`${progress}%`);
    const labels={running:"In session",paused:"Paused",break:"On break","break-done":"Break complete",review:"Review required"};
    const checkpoint=Math.floor(state.elapsedMs/(45*60*1000))*45;
    $("focus-live-state").textContent=between ? (state.phase==="break" ? "Break in progress" : "Ready for next block") : state.phase==="running" && state.needsReview
      ? "4+ hours · Review when finished"
      : state.phase==="running" && checkpoint>=45
        ? `${checkpoint}m focus checkpoint`
        : labels[state.phase];
    $("focus-break-time").textContent=state.phase==="break"?fmtTime(state.breakRemainingMs):"00:00";
    $("focus-break-caption").textContent=state.phase==="break"?"Your focus time is paused.":state.phase==="break-done"?"Break complete · Resume when ready.":"Your focus time is paused during breaks.";
    $("focus-next-panel").hidden=!between;
    $("focus-next-status").textContent=state.phase==="break"?"BREAK REMAINING":"READY";
    $("focus-next-time").textContent=state.phase==="break"?fmtTime(state.breakRemainingMs):`Block ${state.plan?.index||""} ready`;
    $("focus-next-block").textContent=state.phase==="break"?"Skip break · Start next":"Start next block";
    $("focus-break-preset-buttons").hidden=between||state.phase==="break"||state.phase==="break-done"||state.phase==="review";
    $("focus-break-end").hidden=!(["break","break-done"].includes(state.phase));
    $("focus-break-end").textContent=between?"Start next block":"Return to session";
    $("focus-pause").hidden=between;
    $("focus-stop").textContent=between?"End block plan":"Finish session";
    $("focus-pause").textContent=state.phase==="running"?"Pause":"Resume";
    $("focus-pause").disabled=state.phase==="review"||["break","break-done"].includes(state.phase);
  }
  function showHistory(entries) {
    const stats=focus.statistics(),box=$("focus-history-stats"),list=$("focus-history-list");
    box.replaceChildren();list.replaceChildren();
    for (const [title,value] of [["Focus time",fmtTotal(stats.totalMs)],["Sessions",String(stats.count)],["Average",fmtTotal(stats.averageMs)]]) {
      const card=document.createElement("div");card.className="focus-stat";
      const strong=document.createElement("strong");strong.textContent=value;
      const caption=document.createElement("span");caption.textContent=title;
      card.append(strong,caption);box.append(card);
    }
    for (const entry of entries.slice().reverse().slice(0,40)) {
      const row=document.createElement("div");row.className="focus-history-entry";
      const info=document.createElement("div"),title=document.createElement("strong"),sub=document.createElement("small");
      title.textContent=entry.taskTitle;
      sub.textContent=`${new Date(entry.endedAt).toLocaleDateString(undefined,{month:"short",day:"numeric"})} · ${entry.mode=== "countdown"?"Countdown":"Stopwatch"}${entry.blockTotal>1?` · Block ${entry.blockNumber}/${entry.blockTotal}`:""}${entry.reviewed?" · Reviewed":""}${entry.note?" · Note saved":""}`;
      info.append(title,sub);
      const value=document.createElement("time");value.textContent=fmtTotal(entry.durationMs);
      row.append(info,value);
      if (entry.note?.trim()) {
        const details=document.createElement("details");details.className="focus-entry-note";
        const summary=document.createElement("summary");summary.textContent="Session note";
        const note=document.createElement("p");note.textContent=entry.note;
        details.append(summary,note);
        const wrapper=document.createElement("div");wrapper.className="focus-history-record";
        wrapper.append(row,details);list.append(wrapper);
      } else list.append(row);
    }
  }
  function render() {
    const s=focus.active();
    const list=focus.history();
    $("focus-date").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"});
    document.body.classList.toggle("has-active-focus",!!s);
    $("focus-header-state").textContent=s?"Session active":"Ready";
    $("focus-nav-history").hidden=list.length===0;
    $("focus-rail-history-count").textContent=list.length?String(list.length):"";
    $("focus-nav-break").hidden=!s||s.reviewPending;
    $("focus-nav-notes").hidden=!s||s.reviewPending;
    $("focus-setup").hidden=!!s;
    $("focus-block-label").hidden=!s?.plan;
    $("focus-next-panel").hidden=!s?.plan||s?.plan.stage!=="between";
    $("focus-sound-toggle").textContent=window.Project30Alerts?.enabled()?"Sound: On":"Sound: Off";
    $("focus-controls").hidden=!s||!!s.reviewPending;
    $("focus-review").hidden=!s||!s.reviewPending;
    $("focus-task-label").hidden=!s;
    $("focus-task-label").textContent=s?.taskTitle||"";
    if (!s) {
      $("focus-live-state").textContent="";
      $("focus-time-caption").textContent=mode==="stopwatch"?"ELAPSED":"READY TO START";
      $("focus-note").value="";
      $("focus-pause").hidden=false;
      fillTaskSelect(); fillInterestSelect(); updateSetup();
    } else {
      if (s.id!==currentId) { $("focus-note").value=s.note||"";currentId=s.id; }
      if (document.activeElement!==$("focus-note") && $("focus-note").value!==s.note) $("focus-note").value=s.note;
      updateClock(s);
      if (s.reviewPending && reviewId!==s.id) {
        reviewId=s.id;
        const recorded=focus.status(s).elapsedMs;
        $("focus-recorded-time").textContent=fmtTotal(recorded);
        $("focus-actual-minutes").max=String(Math.floor(recorded/6000)/10);
        $("focus-actual-minutes").value=String(Math.floor(recorded/6000)/10);
        openView("timer");
      }
    }
    if (!s) {currentId=null;reviewId=null;}
    $("focus-history-count").textContent=String(list.length);
    if (lastHistoryCount!==list.length || view==="history") {showHistory(list);lastHistoryCount=list.length;}
    if ($( "focus-nav-"+view).hidden) openView("timer");
  }

  try {render();} catch(e) {notice(`Storage unavailable: ${e.message}`,true);return;}
  document.querySelectorAll("[data-panel]").forEach(btn=>btn.addEventListener("click",()=>openView(btn.dataset.panel)));
  const rail=document.querySelector(".focus-rail-nav")||$("focus-nav-timer").parentElement;
  rail.addEventListener("keydown",event=>{
    if (!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
    const available=[...rail.querySelectorAll('[role="tab"]')].filter(el=>!el.hidden);
    const index=available.indexOf(document.activeElement);if(index<0)return;
    event.preventDefault();
    const next=event.key==="Home"?0:event.key==="End"?available.length-1:(index+(["ArrowRight","ArrowDown"].includes(event.key)?1:-1)+available.length)%available.length;
    openView(available[next].dataset.panel,true);
  });
  document.querySelectorAll("[data-mode]").forEach(btn=>btn.addEventListener("click",()=>{mode=btn.dataset.mode;updateSetup();}));
  document.querySelectorAll("[data-minutes]").forEach(btn=>btn.addEventListener("click",()=>{minutes=Number(btn.dataset.minutes);$("focus-custom-minutes").value="";updateSetup();}));
  $("focus-block-count").addEventListener("change",updateSetup);
  $("focus-custom-minutes").addEventListener("input",()=>{ const value=Number($("focus-custom-minutes").value);if(value>=1&&value<=240&&Number.isInteger(value))minutes=value;updateSetup();});
  $("focus-setup").addEventListener("submit",e=>{
    e.preventDefault();
    const custom=$("focus-custom-minutes").value.trim();
    const chosen=custom?Number(custom):minutes;
    window.Project30Alerts?.arm(); // Direct user gesture unlocks browser audio.
    const chosenInterest=$("focus-interest-select").value;
    const params=new URLSearchParams(location.search);
    const linkedBlock=chosenInterest===params.get("interest")?params.get("block")||"":"";
    const started=attempt(()=>focus.start({mode,minutes:chosen,taskId:$("focus-task-select").value,interestId:chosenInterest,scheduledBlockId:linkedBlock,
      blocks:mode==="countdown"?Number($("focus-block-count").value):1,
      breakMinutes:Number($("focus-block-break").value)}));
    if(started){openView("timer");}
  });
  $("focus-pause").addEventListener("click",()=>{
    const s=focus.active(),state=focus.status(s);
    if (!state) return;
    attempt(()=>state.phase==="running"?focus.pause():focus.resume());
  });
  $("focus-stop").addEventListener("click",()=>{
    const result=attempt(()=>focus.stop());
    if(result?.status==="saved") {notice("Session saved.");}
    if(result?.status==="review")notice("Confirm your actual focus time.");
    if(result?.status==="plan-ended")notice("Block plan ended. Completed blocks were saved.");
  });
  $("focus-confirm-review").addEventListener("click",()=>{
    if(attempt(()=>focus.review($("focus-actual-minutes").value))) {notice("Reviewed session saved.");}
  });
  $("focus-discard-review").addEventListener("click",()=>{
    if(confirm("Discard this session without recording time?")) {attempt(()=>focus.discard());if(!focus.active()){}}
  });
  document.querySelectorAll("[data-break]").forEach(btn=>btn.addEventListener("click",()=>{if(attempt(()=>focus.breakStart(btn.dataset.break)))openView("break");}));
  $("focus-break-end").addEventListener("click",()=>{const s=focus.active();if(attempt(()=>s?.plan?.stage==="between"?focus.nextBlock():focus.breakEnd()))openView("timer");});
  $("focus-next-block").addEventListener("click",()=>{if(attempt(()=>focus.nextBlock()))openView("timer");});
  $("focus-test-sound").addEventListener("click",async()=>{const heard=await window.Project30Alerts?.test();notice(heard?"Sound test played.":"Audio is blocked or unavailable. Try clicking the page and testing again.",!heard);});
  $("focus-sound-toggle").addEventListener("click",()=>{window.Project30Alerts?.toggle();render();});
  $("focus-desktop-alerts").addEventListener("click",async()=>{
    const permission=await window.Project30Alerts?.requestDesktop();
    notice(permission==="granted"?"Desktop alerts enabled.":permission==="denied"?"Blocked by browser settings.":"Desktop alerts need a supported secure browser.",permission!=="granted");
    $("focus-desktop-alerts").textContent=permission==="granted"?"Desktop: On":"Desktop alerts";
  });
  $("focus-note").addEventListener("input",()=>{attempt(()=>focus.setNote($("focus-note").value));});
  window.addEventListener("storage",e=>{if(!e.key||e.key.startsWith("p30_focus_")||e.key.startsWith("p30_day_v1_"))render();});
  window.addEventListener("focus",render);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)render();});
  setInterval(()=>{try{render();}catch(e){notice(e.message||"Timer update failed",true);}},750);
})();
