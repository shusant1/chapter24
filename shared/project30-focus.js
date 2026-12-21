/* Project30 Focus: persistent timers, optional work blocks, session history.
   All durations derive from timestamps; no background worker is required. */
(() => {
  "use strict";
  const ACTIVE = "p30_focus_active_v1";
  const HISTORY = "p30_focus_history_v1";
  const SIGNAL = "p30_focus_signal_v1";
  const REVIEW_MS = 4 * 60 * 60 * 1000;
  let syncing = false;
  let committing = false;
  const read = (key, fallback) => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch { return fallback; }
  };
  const emit = () => window.dispatchEvent(new CustomEvent("p30:focus-changed"));
  const save = (key, value) => { localStorage.setItem(key, JSON.stringify(value)); emit(); };
  const clear = key => { localStorage.removeItem(key); emit(); };
  const id = () => typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const dateOf = ms => {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };
  const rawActive = () => read(ACTIVE, null);
  const history = () => read(HISTORY, []).filter(s => Number.isFinite(s.durationMs));
  const spansOf = (s, now=Date.now()) => [
    ...(s.intervals || []),
    ...(s.runningSince != null ? [{from:s.runningSince,to:now}] : [])
  ];
  const measured = (s, now=Date.now()) => spansOf(s,now).reduce((n,span)=>n+Math.max(0,span.to-span.from),0);
  const snap = s => s ? ({...s, intervals:(s.intervals||[]).map(x=>({...x})), plan:s.plan?{...s.plan}:null}) : null;

  function splitDays(spans, multiplier=1) {
    const totals = new Map();
    for (const span of spans) {
      let at = span.from;
      while (at < span.to) {
        const d = new Date(at);
        const boundary = new Date(d.getFullYear(), d.getMonth(), d.getDate()+1).getTime();
        const end = Math.min(span.to,boundary);
        const key = dateOf(at);
        totals.set(key,(totals.get(key)||0)+(end-at)*multiplier);
        at=end;
      }
    }
    return [...totals].map(([date,ms])=>({date,ms:Math.round(ms)}));
  }
  function closeInterval(s,at=Date.now()) {
    if (s.runningSince != null) {
      s.intervals.push({from:s.runningSince,to:Math.max(s.runningSince,at)});
      s.runningSince=null;
    }
  }
  function record(s, at=Date.now(), adjustedMs=null, clearActive=true) {
    committing = true;
    try {
    closeInterval(s,at);
    const raw=measured(s,at);
    const durationMs=adjustedMs===null?raw:adjustedMs;
    if (!Number.isFinite(durationMs)||durationMs<0) throw new Error("Invalid session duration.");
    const plan=s.plan&&s.plan.total>1?s.plan:null;
    const entry={
      id:s.id,mode:s.mode,goalMs:s.goalMs,taskId:s.taskId||null,
      interestId:s.interestId||null,scheduledBlockId:s.scheduledBlockId||null,
      taskTitle:s.taskTitle||"Independent session",note:s.note||"",
      startedAt:s.createdAt,endedAt:at,measuredMs:raw,durationMs,
      reviewed:adjustedMs!==null,segments:splitDays(s.intervals,raw?durationMs/raw:0),
      ...(plan ? {planId:plan.id,blockNumber:plan.index,blockTotal:plan.total}: {})
    };
    save(HISTORY,[...history(),entry].slice(-1500));
    if (clearActive) clear(ACTIVE);
    return entry;
    } finally { committing = false; }
  }
  function signal(kind, at, details={}) {
    save(SIGNAL,{id:id(),kind,at,...details});
  }
  function completeCountdown(s, endAt) {
    const plan=s.plan&&s.plan.total>1?s.plan:null;
    const hasMore=!!plan&&plan.index<plan.total;
    const entry=record(s,endAt,null,!hasMore);
    if (!hasMore) {
      signal("session-complete",endAt,{taskTitle:s.taskTitle,blockTotal:plan?.total||1});
      return null;
    }
    const next={
      ...s,id:id(),createdAt:endAt,intervals:[],runningSince:null,
      breakUntil:endAt+plan.breakMs,note:"",reviewPending:false,
      plan:{...plan,index:plan.index+1,stage:"between",breakSignaled:false}
    };
    save(ACTIVE,next);
    signal("block-complete",endAt,{taskTitle:s.taskTitle,blockNumber:plan.index,blockTotal:plan.total});
    return next;
  }
  /* Sync timers on any page view. Events use their original scheduled timestamp,
     so reopening later won't falsely sound an alarm as if completion happened now. */
  function sync() {
    if (syncing || committing) return rawActive();
    syncing = true;
    try {
    const s=rawActive();
    if (!s) return null;
    const now=Date.now();
    if (s.plan?.stage==="between") {
      if (s.breakUntil!==null&&now>=s.breakUntil&&!s.plan.breakSignaled) {
        s.plan.breakSignaled=true;
        save(ACTIVE,s);
        signal("break-complete",s.breakUntil,{taskTitle:s.taskTitle,blockNumber:s.plan.index,blockTotal:s.plan.total});
      }
      return s;
    }
    if (s.mode==="countdown"&&s.runningSince!=null&&!s.reviewPending) {
      const before=measured({...s,runningSince:null});
      const remaining=Math.max(0,s.goalMs-before);
      if (now-s.runningSince>=remaining) {
        return completeCountdown(s,s.runningSince+remaining);
      }
    }
    return s;
    } finally { syncing = false; }
  }
  function active() { return snap(sync()); }
  function start({mode,minutes,taskId="",blocks=1,breakMinutes=5,interestId="",scheduledBlockId=""}={}) {
    if (sync()) throw new Error("Finish or discard your current session first.");
    if (mode!=="stopwatch"&&mode!=="countdown") throw new Error("Choose Countdown or Stopwatch.");
    const goalMs=mode==="countdown"?Number(minutes)*60000:null;
    if (mode==="countdown"&&(!Number.isFinite(goalMs)||goalMs<60000||goalMs>240*60000)) throw new Error("Choose 1–240 minutes.");
    const blockCount=Number(blocks),breakDuration=Number(breakMinutes);
    if (!Number.isInteger(blockCount)||blockCount<1||blockCount>8) throw new Error("Choose 1–8 work blocks.");
    if (mode==="stopwatch"&&blockCount!==1) throw new Error("Work blocks are available with Countdown.");
    if (blockCount>1&&![5,10,15].includes(breakDuration)) throw new Error("Choose a 5, 10, or 15-minute break.");
    let taskTitle="Independent session",linkedId=null;
    if (taskId&&window.Project30Data) {
      const all=window.Project30Data.summary(window.Project30Data.today()).tasks;
      const task=all.find(t=>t.id===taskId);
      if (!task) throw new Error("The linked task is no longer available.");
      taskTitle=task.title;linkedId=task.id;
    }
    if(interestId && (!window.Project30Week || !window.Project30Week.interests().some(a=>a.id===interestId))) throw new Error("Choose a valid interest.");
    const now=Date.now();
    const session={
      id:id(),mode,goalMs,createdAt:now,taskId:linkedId,taskTitle,interestId:interestId||null,scheduledBlockId:scheduledBlockId||null,
      intervals:[],runningSince:now,breakUntil:null,note:"",reviewPending:false,
      plan:blockCount>1?{id:id(),total:blockCount,index:1,breakMs:breakDuration*60000,stage:"focus",breakSignaled:false}:null
    };
    save(ACTIVE,session);
    return snap(session);
  }
  function update(mutator) {
    const s=sync();
    if (!s) throw new Error("No active session.");
    mutator(s);
    save(ACTIVE,s);
    return snap(s);
  }
  function pause() { return update(s=>{
    if (s.reviewPending||s.plan?.stage==="between") throw new Error("This block is not running.");
    closeInterval(s);s.breakUntil=null;
  }); }
  function resume() { return update(s=>{
    if (s.reviewPending||s.plan?.stage==="between") throw new Error("Start the next block instead.");
    s.breakUntil=null;
    if (s.runningSince===null) s.runningSince=Date.now();
  }); }
  function breakStart(minutes) {
    const duration=Number(minutes);
    if (![5,10,15].includes(duration)) throw new Error("Choose a 5, 10, or 15-minute break.");
    return update(s=>{
      if (s.reviewPending||s.plan?.stage==="between") throw new Error("A scheduled break is already in progress.");
      closeInterval(s);s.breakUntil=Date.now()+duration*60000;
    });
  }
  function breakEnd() { return update(s=>{
    if(s.plan?.stage==="between")throw new Error("Use Start next block.");
    s.breakUntil=null;
  }); }
  function nextBlock() { return update(s=>{
    if(s.plan?.stage!=="between") throw new Error("There is no next block ready.");
    const now=Date.now();
    s.plan.stage="focus";
    s.createdAt=now;s.runningSince=now;s.intervals=[];s.breakUntil=null;
    s.note="";
  }); }
  function setNote(note) {
    note=String(note);
    if(note.length>2000)throw new Error("Session notes are limited to 2,000 characters.");
    return update(s=>{s.note=note;});
  }
  function stop() {
    const s=sync();
    if (!s) return {status:"completed"};
    if (s.plan?.stage==="between") { clear(ACTIVE); return {status:"plan-ended"}; }
    closeInterval(s);s.breakUntil=null;
    const total=measured(s);
    if (s.mode==="stopwatch"&&total>=REVIEW_MS) {
      s.reviewPending=true;save(ACTIVE,s);
      return {status:"review",durationMs:total};
    }
    const entry=record(s);
    signal("session-complete",entry.endedAt,{taskTitle:s.taskTitle,manual:true});
    return {status:"saved",entry};
  }
  function review(actualMinutes) {
    const s=sync();
    if (!s||!s.reviewPending) throw new Error("No session awaiting review.");
    const actualMs=Math.round(Number(actualMinutes)*60000),total=measured(s);
    if (!Number.isFinite(actualMs)||actualMs<=0||actualMs>total+500) throw new Error("Enter a duration greater than zero and no longer than the recorded time.");
    const entry=record(s,Date.now(),actualMs);
    signal("session-complete",entry.endedAt,{taskTitle:s.taskTitle,manual:true});
    return entry;
  }
  function discard() { if(!sync())throw new Error("No active session.");clear(ACTIVE); }
  function status(s=active(),now=Date.now()) {
    if (!s)return null;
    const between=s.plan?.stage==="between";
    const elapsedMs=between?0:measured(s,now);
    const phase=s.reviewPending?"review":between?(now<s.breakUntil?"break":"break-done"):
      s.breakUntil!==null?(now<s.breakUntil?"break":"break-done"):
      s.runningSince===null?"paused":"running";
    return {...s,elapsedMs,phase,
      remainingMs:s.mode==="countdown"?Math.max(0,s.goalMs-elapsedMs):null,
      breakRemainingMs:s.breakUntil!==null?Math.max(0,s.breakUntil-now):0,
      needsReview:s.mode==="stopwatch"&&elapsedMs>=REVIEW_MS};
  }
  function totalsForDates(dates) {
    const datesSet=new Set(dates),totals=Object.fromEntries(dates.map(d=>[d,0]));
    for (const entry of history()) for (const segment of entry.segments||[]) {
      if (datesSet.has(segment.date))totals[segment.date]+=segment.ms;
    }
    return totals;
  }
  function statistics() {
    const entries=history();
    const totalMs=entries.reduce((sum,s)=>sum+s.durationMs,0);
    const count=new Set(entries.map(s=>s.planId||s.id)).size;
    return {count,totalMs,averageMs:count?totalMs/count:0,blocks:entries.length};
  }
  window.Project30Focus={active,history,status,start,pause,resume,breakStart,breakEnd,nextBlock,setNote,stop,review,discard,
    statistics,totalsForDates,REVIEW_MS,dateOf};
})();
