/* Project30 Week: separate, editable planning records; never writes locked day results. */
(() => {
  'use strict';
  const PREFIX='p30_week_v1_', AREAS='p30_week_interests_v1', ARCHIVED='p30_week_deleted_interests_v1', TEMPLATES='p30_week_templates_v1', MANUAL='p30_week_manual_v1', TAGS='p30_week_focus_tags_v1', CAPACITY='p30_week_capacity_v1';
  // Coordinated warm colours for individual scheduled and flexible activity blocks.
  const PALETTE=[
    {name:'Apricot',hex:'#E5A17B'},
    {name:'Terracotta',hex:'#CE8067'},
    {name:'Honey',hex:'#D5AA60'},
    {name:'Dusty rose',hex:'#C98E98'},
    {name:'Peach',hex:'#DCAE91'},
    {name:'Sienna',hex:'#BA705C'},
    {name:'Olive gold',hex:'#AAA36B'},
    {name:'Soft coral',hex:'#DB9282'},
    {name:'Warm mauve',hex:'#B48EAC'},
    {name:'Toasted almond',hex:'#BA9878'}
  ];
  const COLORS=PALETTE.map(x=>x.hex);
  // The original eight interest colours remain intact in saved user data.
  // Show their warm counterparts without silently rewriting existing records.
  const LEGACY_COLORS=['#8bc0aa','#9db3d1','#d4b896','#b7a4ca','#8ab9c1','#c6a5a0','#c4c68f','#a2b1a1'];
  function colorForInterest(id){
    const a=interests().find(x=>x.id===id)||deletedInterests().find(x=>x.id===id);
    if(!a)return COLORS[0];
    if(COLORS.includes(a.color))return a.color;
    const original=LEGACY_COLORS.indexOf(String(a.color||'').toLowerCase());
    if(original>=0)return COLORS[original%COLORS.length];
    const index=interests().findIndex(x=>x.id===id);
    return COLORS[Math.max(0,index)%COLORS.length];
  }
  function colorForBlock(block){return COLORS.includes(block?.color)?block.color:colorForInterest(block?.interestId);}

  const read=(k,def)=>{try{const raw=localStorage.getItem(k);return raw===null?def:JSON.parse(raw);}catch{return def;}};
  const write=(k,data)=>{localStorage.setItem(k,JSON.stringify(data));dispatchEvent(new CustomEvent('p30:week-changed',{detail:{key:k}}));};
  const uid=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const dateOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const dayDate=k=>new Date(`${k}T12:00:00`);
  const validDate=k=>/^\d{4}-\d{2}-\d{2}$/.test(k||'')&&!Number.isNaN(dayDate(k).getTime())&&dateOf(dayDate(k))===k;
  const addDays=(date,n)=>{const d=dayDate(date);d.setDate(d.getDate()+n);return dateOf(d);};
  const monday=date=>{if(!validDate(date))throw Error('Choose a valid date.');return addDays(date,-((dayDate(date).getDay()+6)%7));};
  const days=week=>Array.from({length:7},(_,i)=>addDays(monday(week),i));
  const interests=()=>{const a=read(AREAS,[]);return Array.isArray(a)?a:[];};
  // Deleted interests remain as labels for old manual/Focus records, but do not
  // appear in the interest editor or count toward the 10-interest limit.
  const deletedInterests=()=>{const a=read(ARCHIVED,[]);return Array.isArray(a)?a:[];};
  const interestInfo=id=>interests().find(a=>a.id===id)||deletedInterests().find(a=>a.id===id)||null;
  const templates=()=>{const t=read(TEMPLATES,[]);return Array.isArray(t)?t:[];};
  const manual=()=>{const m=read(MANUAL,[]);return Array.isArray(m)?m:[];};
  const tags=()=>read(TAGS,{});
  const fresh=week=>({monday:week,blocks:[],goals:Object.fromEntries(interests().map(a=>[a.id,{mode:a.mode,hours:a.hours,sessions:a.sessions}]))});
  function getWeek(date){const week=monday(date),saved=read(PREFIX+week,null);return saved&&Array.isArray(saved.blocks)?saved:fresh(week);}
  function ensureWeek(date){const week=monday(date),key=PREFIX+week;let saved=read(key,null);if(!saved||!Array.isArray(saved.blocks)){saved=fresh(week);write(key,saved);}return saved;}
  const number=(val,min,max,msg)=>{const n=Number(val);if(!Number.isFinite(n)||n<min||n>max)throw Error(msg);return n;};
  // Commitment presets are starting points, not predicted skill outcomes.
  const PATTERNS={
    minimum:{label:'Minimum',hours:1,sessions:2,sessionMinutes:30,days:[1,4]},
    consistent:{label:'Consistent',hours:3,sessions:4,sessionMinutes:45,days:[0,2,4,6]},
    deep:{label:'Deep Focus',hours:4.5,sessions:3,sessionMinutes:90,days:[1,3,5]}
  };
  function capacitySettings(){
    const s=read(CAPACITY,null);
    if(!s||typeof s!=='object')return {configured:false,defaultHours:16,days:Array(7).fill(null)};
    const baseline=Number(s.defaultHours);
    return {configured:!!s.configured,defaultHours:Number.isFinite(baseline)?Math.min(24,Math.max(0,baseline)):16,
      days:Array.from({length:7},(_,i)=>{const n=s.days?.[i];return n===null||n===undefined||n===''?null:Number(n);})};
  }
  function saveCapacity(fields){
    const defaultHours=number(fields.defaultHours,0,24,'Available hours must be 0–24.');
    const days=Array.from({length:7},(_,i)=>{
      const v=fields.days?.[i];return v===''||v===null||v===undefined?null:number(v,0,24,'Daily hours must be 0–24.');
    });
    write(CAPACITY,{configured:true,defaultHours,days});
  }
  function capacitySnapshot(weekDate){
    const config=capacitySettings(), mondayDate=monday(weekDate), dates=days(mondayDate),w=getWeek(mondayDate);
    const perDay=dates.map((date,i)=>({date,day:i,availableMinutes:(config.days[i]??config.defaultHours)*60,scheduledMinutes:0}));
    const byInterest={};
    const all=interests().filter(a=>a.active!==false),valid=new Set(all.map(a=>a.id));
    for(const a of all){
      const g=goal(mondayDate,a.id);
      // Hour goals already describe the planned commitment. Scheduled blocks
      // place those same hours on days: take the larger, never their sum.
      // For sessions-only goals, provide an explicitly estimated 45m/session.
      const targetMinutes=g.mode==='sessions'?Math.round(g.sessions*45):Math.round(g.hours*60);
      byInterest[a.id]={id:a.id,name:a.name,goalMinutes:targetMinutes,blockMinutes:0,allocatedMinutes:0,estimated:g.mode==='sessions'};
    }
    let otherMinutes=0;
    for(const b of w.blocks){
      const minutes=Number(b.minutes)||0;
      if(byInterest[b.interestId])byInterest[b.interestId].blockMinutes+=minutes;
      else otherMinutes+=minutes;
      if(b.type==='fixed'){
        const d=perDay.find(x=>x.date===b.date);
        if(d)d.scheduledMinutes+=minutes;
      }
    }
    let allocatedMinutes=otherMinutes;
    for(const data of Object.values(byInterest)){
      data.allocatedMinutes=Math.max(data.goalMinutes,data.blockMinutes);
      allocatedMinutes+=data.allocatedMinutes;
    }
    const availableMinutes=perDay.reduce((n,d)=>n+d.availableMinutes,0);
    for(const d of perDay){d.remainingMinutes=d.availableMinutes-d.scheduledMinutes;d.percent=d.availableMinutes?100*d.scheduledMinutes/d.availableMinutes:(d.scheduledMinutes?Infinity:0);}
    return {configured:config.configured,settings:config,week:mondayDate,perDay,byInterest,otherMinutes,allocatedMinutes,availableMinutes,
      remainingMinutes:availableMinutes-allocatedMinutes,percentage:availableMinutes?allocatedMinutes/availableMinutes*100:(allocatedMinutes?Infinity:0)};
  }
  function bestSlot(weekDate,minutes,preferredDays=[],excludeBlockId=null,afterDate=null){
    const w=getWeek(weekDate),c=capacitySnapshot(weekDate),today=torontoNow();
    const order=[...new Set([...preferredDays,...Array.from({length:7},(_,i)=>i)])].filter(i=>i>=0&&i<7);
    for(const i of order){
      const d=c.perDay[i];if(afterDate&&d.date<afterDate)continue;
      if(d.date<today.date)continue;
      const busy=w.blocks.filter(b=>b.type==='fixed'&&b.date===d.date&&b.id!==excludeBlockId);
      const used=busy.reduce((sum,b)=>sum+b.minutes,0);
      if(d.availableMinutes-used<minutes)continue;
      const earliest=d.date===today.date?Math.ceil((today.minute+15)/15)*15:6*60;
      const preferred=[17*60,18*60,9*60,12*60,6*60];
      const candidates=[...preferred.filter(n=>n>=earliest),...Array.from({length:Math.max(0,Math.floor((1440-earliest)/15))},(_,j)=>earliest+j*15)];
      for(const start of candidates){
        if(start+minutes>1440)continue;
        if(busy.every(b=>{const x=timeMinutes(b.start)||0;return start+minutes<=x||x+b.minutes<=start;})){
          return {date:d.date,start:`${String(Math.floor(start/60)).padStart(2,'0')}:${String(start%60).padStart(2,'0')}`,day:i};
        }
      }
    }
    return null;
  }
  function smartSuggestion(weekDate){
    const c=capacitySnapshot(weekDate);
    if(!c.configured)return null;
    const w=getWeek(weekDate);
    const overload=c.perDay.find(d=>d.remainingMinutes<-0.01);
    if(overload){
      const candidates=w.blocks.filter(b=>b.type==='fixed'&&b.date===overload.date&&b.status!=='done'&&blockStatus(b)!=='done');
      for(const b of candidates){
        const preferred=c.perDay.filter(d=>d.date!==overload.date&&d.remainingMinutes>=b.minutes).map(d=>d.day);
        const slot=bestSlot(weekDate,b.minutes,preferred,b.id,overload.date);
        if(slot&&slot.date!==overload.date)return {kind:'move',blockId:b.id,from:overload.date,to:slot.date,start:slot.start,
          text:`${b.title} could move to ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][slot.day]}.`,button:'Move block'};
      }
      return {kind:'warning',text:`${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][overload.day]} needs ${Math.round(-overload.remainingMinutes)} fewer minutes. Shorten or move a block.`};
    }
    if(c.remainingMinutes<0){
      const choices=interests().filter(a=>a.active!==false).map(a=>{
        const g=goal(weekDate,a.id),n=c.byInterest[a.id];
        const current=n?.goalMinutes||0,min=Math.round((a.minHours??Math.min(1,a.hours))*60);
        const reducible=Math.max(0,current-Math.max(n?.blockMinutes||0,min));
        return {a,g,reducible};
      }).sort((x,y)=>y.reducible-x.reducible);
      const chosen=choices.find(x=>x.reducible>0);
      if(chosen)return {kind:'minimum',interestId:chosen.a.id,
        text:`Your week is over capacity. Try ${chosen.a.name}'s smaller commitment.`,button:'Use minimum'};
      return {kind:'warning',text:`Your week is over capacity by ${Math.ceil(-c.remainingMinutes/60*10)/10}h. Move or reduce a commitment.`};
    }
    // One gentle nudge, never a checklist of unfinished tasks. Do not flag
    // a past week, or an interest already receiving recorded attention.
    if(c.perDay[6].date>=torontoNow().date){
      const stats=progress(weekDate).counts;
      const missing=interests().find(a=>a.active!==false&&
        (goal(weekDate,a.id).hours>0||goal(weekDate,a.id).sessions>0)&&
        (c.byInterest[a.id]?.blockMinutes||0)===0&&
        (stats[a.id]?.minutes||0)===0);
      if(missing)return {kind:'plan',interestId:missing.id,
        text:`No time reserved for ${missing.name} this week.`,button:'Find time'};
    }
    return null;
  }
  function acceptSuggestion(weekDate,suggestion){
    if(suggestion?.kind==='move'){
      const b=getWeek(weekDate).blocks.find(x=>x.id===suggestion.blockId);
      if(!b||b.status==='done'||blockStatus(b)==='done')throw Error('That block is already complete.');
      return saveBlock(weekDate,{...b,date:suggestion.to,start:suggestion.start},b.id);
    }
    if(suggestion?.kind==='minimum'){
      const a=interests().find(x=>x.id===suggestion.interestId);
      if(!a)throw Error('Interest not found.');
      const g=goal(weekDate,a.id);
      if(g.mode==='sessions'){
        const sessions=Math.min(g.sessions,Math.ceil(Math.max(0,a.minHours??1)*60/45));
        return setGoal(weekDate,a.id,{...g,sessions});
      }
      const min=Math.max(0,Math.min(a.minHours??1,g.hours));
      const ratio=g.hours>0?min/g.hours:1;
      return setGoal(weekDate,a.id,{...g,hours:min,sessions:Math.ceil(g.sessions*ratio)});
    }
    if(suggestion?.kind==='plan'){
      const r=planPattern(weekDate,suggestion.interestId);
      if(!r.added)throw Error(r.reason==='already-planned'?'Already planned.':'Not enough free time. Try reducing the commitment or choosing another week.');
      return r;
    }
    throw Error('No available adjustment.');
  }
  // One block represents one planned work period, not a pile of default
  // 45-minute fragments. Weekly hours determine the LENGTH of each block;
  // the session target determines HOW MANY work periods to distribute.
  function planPattern(weekDate,id){
    const a=interests().find(x=>x.id===id);
    if(!a||a.active===false)throw Error('Interest is not active.');
    const pattern=PATTERNS[a.pattern]||null;
    const g=goal(weekDate,id),w=getWeek(weekDate);
    const existing=w.blocks.filter(b=>b.interestId===id);
    const minutesPlanned=existing.reduce((n,b)=>n+b.minutes,0);
    const sessionsPlanned=existing.reduce((n,b)=>n+Math.max(1,Number(b.sessionUnits)||1),0);
    const sessionsNeeded=g.mode==='hours'?0:Math.max(0,g.sessions-sessionsPlanned);
    const minutesNeeded=g.mode==='sessions'?0:Math.max(0,Math.round(g.hours*60)-minutesPlanned);
    if(!sessionsNeeded&&!minutesNeeded){
      // Older versions scheduled many adjacent 45-minute blocks. Tidying is
      // explicit (via Plan), limited to untouched future blocks, and preserves
      // how many sessions those original blocks represented.
      const combined=consolidateAdjacentPlans(weekDate,id);
      return combined?{added:0,combined,reason:'combined'}:{added:0,reason:'already-planned'};
    }
    const maxBlocks=7;
    let count=sessionsNeeded||Math.min(maxBlocks,Math.max(1,Math.ceil(minutesNeeded/120)));
    // Ensure no single event exceeds the normal editor's 12-hour limit.
    count=Math.max(count,Math.ceil(minutesNeeded/720));
    if(count>60)return {added:0,reason:'no-space'};
    // Hours targets take priority. For sessions-only targets the preset gives
    // each session a sensible default length.
    const totalMinutes=g.mode==='sessions'||(minutesNeeded===0&&sessionsNeeded)
      ?count*(pattern?.sessionMinutes||45)
      :Math.max(minutesNeeded,count*15);
    const quarterHours=Math.ceil(totalMinutes/15);
    const units=Array.from({length:count},(_,i)=>Math.floor(quarterHours/count)+(i<quarterHours%count?1:0));
    if(units.some(n=>n<=0||n*15>720))return {added:0,reason:'no-space'};
    const durations=units.map(n=>n*15);
    const preference=pattern?.days||[0,2,4,6,1,3,5];
    const order=[...new Set([...preference,0,1,2,3,4,5,6])];
    const staged=structuredClone(w),locations=[],used=new Set(existing.filter(b=>b.type==='fixed').map(b=>b.date));
    const c=capacitySnapshot(weekDate),current=torontoNow(),weekDates=days(weekDate);
    for(const minutes of durations){
      let placed=null;
      // Prefer a different day for each session. Only reuse the same day if
      // there are no possible new days with enough room.
      const indexOrder=[...order.filter(i=>!used.has(weekDates[i])),...order.filter(i=>used.has(weekDates[i]))];
      for(const day of indexOrder){
        const date=weekDates[day];if(date<current.date)continue;
        const busy=staged.blocks.filter(b=>b.type==='fixed'&&b.date===date);
        if(busy.reduce((n,b)=>n+b.minutes,0)+minutes>c.perDay[day].availableMinutes)continue;
        const earliest=date===current.date?Math.ceil((current.minute+15)/15)*15:6*60;
        // Start at familiar daytime hours; never default to 06:00 unless
        // later slots are unavailable.
        const starts=[9*60,12*60,14*60,15*60,17*60,18*60,19*60,7*60,6*60,
          ...Array.from({length:Math.max(0,Math.floor((1440-earliest)/15))},(_,i)=>earliest+i*15)];
        for(const start of starts){
          if(start<earliest||start+minutes>1440)continue;
          if(busy.every(b=>{const at=timeMinutes(b.start)||0;return start+minutes<=at||at+b.minutes<=start;})){
            placed={date,start:`${String(Math.floor(start/60)).padStart(2,'0')}:${String(start%60).padStart(2,'0')}`};
            break;
          }
        }
        if(placed)break;
      }
      if(!placed)return {added:0,reason:'no-space'};
      staged.blocks.push({id:uid(),type:'fixed',interestId:id,title:a.name,minutes,date:placed.date,start:placed.start,
        color:colorForInterest(id),status:'planned',actualMinutes:null});
      locations.push(placed);used.add(placed.date);
    }
    write(PREFIX+staged.monday,staged);
    return {added:locations.length,locations};
  }
  function consolidateAdjacentPlans(weekDate,id){
    const w=getWeek(weekDate),current=torontoNow();
    // Do not touch historical / completed / manually named / linked blocks.
    const eligible=b=>b.type==='fixed'&&b.interestId===id&&b.minutes===45&&
      b.status!=='done'&&b.status!=='missed'&&blockStatus(b,current)==='planned'&&
      b.title===interestInfo(id)?.name&&!linkedWork(b);
    const blocks=w.blocks.filter(eligible).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
    const discard=new Set();let count=0;
    for(let i=0;i<blocks.length;i++){
      const first=blocks[i];if(discard.has(first.id))continue;
      let end=(timeMinutes(first.start)||0)+first.minutes;
      let next=i+1,extra=0;
      while(next<blocks.length){
        const b=blocks[next],start=timeMinutes(b.start)||0;
        if(b.date!==first.date||b.color!==first.color||b.title!==first.title||start!==end||end+b.minutes>1440||end+b.minutes-(timeMinutes(first.start)||0)>720)break;
        discard.add(b.id);end+=b.minutes;extra+=(Number(b.sessionUnits)||1);next++;
      }
      if(extra){
        first.minutes=end-(timeMinutes(first.start)||0);
        first.sessionUnits=(Number(first.sessionUnits)||1)+extra;
        count+=extra;
      }
    }
    if(count){w.blocks=w.blocks.filter(b=>!discard.has(b.id));write(PREFIX+w.monday,w);}
    return count;
  }
  function saveInterest(fields,id=null,weekDate=null){
    const all=interests(),index=all.findIndex(a=>a.id===id);
    if(id&&index<0)throw Error('Interest not found.');
    if(!id&&all.length>=10)throw Error('Maximum 10 interests.');
    const name=String(fields.name||'').trim();if(!name||name.length>45)throw Error('Interest name must be 1–45 characters.');
    const mode=['both','hours','sessions'].includes(fields.mode)?fields.mode:'both';
    const hours=number(fields.hours,0,80,'Hours must be from 0 to 80.');
    const sessions=number(fields.sessions,0,60,'Sessions must be from 0 to 60.');
    const existing=index>=0?all[index]:null;
    const pattern=fields.pattern==='custom'||Object.hasOwn(PATTERNS,fields.pattern)?fields.pattern:(existing?.pattern||'custom');
    const minHours=fields.minHours===undefined?(existing?.minHours??Math.min(1,hours)):number(fields.minHours,0,80,'Minimum hours must be 0–80.');
    if(minHours>hours&&mode!=='sessions')throw Error('Minimum hours cannot exceed your weekly target.');
    const item={id:existing?.id||uid(),name,mode,hours,sessions,pattern,minHours,color:existing?.color||COLORS[all.length%COLORS.length],active:existing?.active!==false};
    if(existing)all[index]=item;else all.push(item);
    write(AREAS,all);
    if(weekDate){const week=ensureWeek(weekDate);week.goals||={};week.goals[item.id]={mode,hours,sessions};write(PREFIX+week.monday,week);}
    return item;
  }
  function setActive(id,active){const all=interests(),item=all.find(a=>a.id===id);if(!item)throw Error('Interest not found.');item.active=!!active;write(AREAS,all);}
  function deleteInterest(id){
    const all=interests(),item=all.find(a=>a.id===id);
    if(!item)throw Error('Interest not found.');
    // Keep historical completed work and the original name/colour, so deleting
    // an interest never erases manually logged time or confirmed Focus history.
    const archive=deletedInterests();
    if(!archive.some(a=>a.id===id))archive.push({...item,deletedAt:Date.now()});
    localStorage.setItem(ARCHIVED,JSON.stringify(archive));
    // Remove scheduled/flexible planning items and targets, not actual work.
    // Only our precisely namespaced week keys may be edited here.
    const weekKeys=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key&&/^p30_week_v1_\d{4}-\d{2}-\d{2}$/.test(key))weekKeys.push(key);
    }
    for(const key of weekKeys){
      const saved=read(key,null);
      if(!saved||!Array.isArray(saved.blocks))continue;
      const blocks=saved.blocks.filter(b=>b.interestId!==id||blockStatus(b)==='done');
      if(blocks.length===saved.blocks.length&&!Object.hasOwn(saved.goals||{},id))continue;
      saved.blocks=blocks;
      if(saved.goals)delete saved.goals[id];
      localStorage.setItem(key,JSON.stringify(saved));
    }
    const list=templates();
    for(const template of list){
      template.blocks=(template.blocks||[]).filter(b=>b.interestId!==id);
      if(template.goals)delete template.goals[id];
    }
    localStorage.setItem(TEMPLATES,JSON.stringify(list));
    write(AREAS,all.filter(a=>a.id!==id));
  }
  function goal(week,id){const a=interests().find(x=>x.id===id);return getWeek(week).goals?.[id]||{mode:a?.mode||'both',hours:a?.hours||0,sessions:a?.sessions||0};}
  function setGoal(date,id,values){if(!interests().some(a=>a.id===id))throw Error('Interest not found.');
    const w=ensureWeek(date);w.goals||={};w.goals[id]={mode:['both','hours','sessions'].includes(values.mode)?values.mode:'both',hours:number(values.hours,0,80,'Hours must be 0–80.'),sessions:number(values.sessions,0,60,'Sessions must be 0–60.')};write(PREFIX+w.monday,w);}
  function timeMinutes(text){const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(text||''));return m?Number(m[1])*60+Number(m[2]):null;}
  // A block stays editable after its end time. Its visual "Missed" state is
  // derived rather than silently writing an irreversible midnight result.
  function torontoNow(){
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{
      timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',hourCycle:'h23'
    }).formatToParts(new Date()).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
    return {date:`${parts.year}-${parts.month}-${parts.day}`,minute:Number(parts.hour)*60+Number(parts.minute)};
  }
  function linkedWork(block){
    return manual().some(m=>m.blockId===block.id)||focusEntries().some(e=>e.scheduledBlockId===block.id&&Number(e.durationMs)>0);
  }
  function blockStatus(block,clockNow=torontoNow()){
    if(block.status==='done'||block.status==='missed')return block.status;
    if(linkedWork(block))return 'done';
    if(block.type==='fixed'&&block.date){
      const end=(timeMinutes(block.start)||0)+Number(block.minutes||0);
      if(block.date<clockNow.date||(block.date===clockNow.date&&end<=clockNow.minute))return 'missed';
    }else if(block.type==='flex'&&block.weekDate){
      if(addDays(monday(block.weekDate),7)<=clockNow.date)return 'missed';
    }
    return 'planned';
  }
  function setBlockStatus(weekDate,id,status){
    if(!['done','missed','planned'].includes(status))throw Error('Invalid activity status.');
    const w=ensureWeek(weekDate),b=w.blocks.find(x=>x.id===id);
    if(!b)throw Error('Activity not found.');
    b.status=status;
    b.actualMinutes=status==='done'?(Number.isFinite(Number(b.actualMinutes))&&b.actualMinutes>0?b.actualMinutes:b.minutes):null;
    write(PREFIX+w.monday,w);return b;
  }
  function duplicateBlock(weekDate,id,targetDate=null,targetStart=null){
    const source=getWeek(weekDate).blocks.find(x=>x.id===id);
    if(!source)throw Error('Activity not found.');
    return saveBlock(weekDate,{
      ...source, date:source.type==='fixed'?(targetDate||source.date):null,
      start:source.type==='fixed'?(targetStart||source.start):null,
      status:'planned',actualMinutes:null
    });
  }
  function saveBlock(weekDate,fields,id=null){const week=ensureWeek(weekDate),index=week.blocks.findIndex(b=>b.id===id);
    if(id&&index<0)throw Error('Activity not found.');
    const interestId=String(fields.interestId||'');if(!interests().some(a=>a.id===interestId))throw Error('Choose an interest.');
    const title=String(fields.title||'').trim();if(!title||title.length>90)throw Error('Activity title must be 1–90 characters.');
    const minutes=number(fields.minutes,15,720,'Duration must be 15–720 minutes.');
    if(minutes%15)throw Error('Use 15-minute increments.');
    const type=fields.type==='fixed'?'fixed':'flex';const date=type==='fixed'?String(fields.date||''):null;
    const start=type==='fixed'?String(fields.start||''):null;
    if(type==='fixed'&&!days(week.monday).includes(date))throw Error('Choose a date in the selected week.');
    const from=type==='fixed'?timeMinutes(start):null;
    if(type==='fixed'&&(from===null||from+minutes>1440||from%15))throw Error('Choose a valid time; activities must end by midnight.');
    const overlap=week.blocks.some(b=>b.id!==id&&b.type==='fixed'&&b.date===date&&((timeMinutes(b.start)||0)<from+minutes)&&from<(timeMinutes(b.start)||0)+b.minutes);
    if(overlap)throw Error('This time overlaps another block. Move one of them first.');
    const color=COLORS.includes(fields.color)?fields.color:(index>=0&&COLORS.includes(week.blocks[index].color)?week.blocks[index].color:colorForInterest(interestId));
    const prev=index>=0?week.blocks[index]:null;
    const status=['done','missed','planned'].includes(fields.status)?fields.status:(prev?.status||'planned');
    const adjusted=fields.actualMinutes!==undefined?fields.actualMinutes:prev?.actualMinutes;
    const actualMinutes=status==='done'?(adjusted!==null&&adjusted!==undefined&&adjusted!==''?number(adjusted,1,1440,'Actual time must be 1–1440 minutes.'):minutes):null;
    const inheritedSessions=Number(fields.sessionUnits??prev?.sessionUnits)||1;
    const b={id:id||uid(),type,interestId,title,minutes,date,start,color,status,actualMinutes,...(inheritedSessions>1&&inheritedSessions<=60?{sessionUnits:inheritedSessions}:{})};
    if(index>=0)week.blocks[index]=b;else week.blocks.push(b);write(PREFIX+week.monday,week);return b;
  }
  function deleteBlock(date,id){const w=ensureWeek(date);w.blocks=w.blocks.filter(b=>b.id!==id);write(PREFIX+w.monday,w);}
  function saveTemplate(weekDate,name){name=String(name||'').trim();if(!name||name.length>50)throw Error('Template name must be 1–50 characters.');
    const w=getWeek(weekDate);const list=templates();const t={id:uid(),name,createdAt:Date.now(),goals:structuredClone(w.goals||{}),blocks:w.blocks.map(b=>({type:b.type,interestId:b.interestId,title:b.title,minutes:b.minutes,weekday:b.date?days(w.monday).indexOf(b.date):null,start:b.start,color:colorForBlock(b)}))};
    list.push(t);write(TEMPLATES,list);return t;
  }
  function applyTemplate(weekDate,templateId,replace=true){const t=templates().find(x=>x.id===templateId);if(!t)throw Error('Template not found.');const w=ensureWeek(weekDate),weekDays=days(w.monday);
    const blocks=t.blocks.filter(b=>interests().some(a=>a.id===b.interestId)).map(b=>({id:uid(),type:b.type,interestId:b.interestId,title:b.title,minutes:b.minutes,date:b.type==='fixed'?weekDays[b.weekday]:null,start:b.type==='fixed'?b.start:null,color:colorForBlock(b)}));
    // Templates can be applied only after explicitly choosing whether to replace or append.
    if(replace){w.blocks=blocks;w.goals={...t.goals};}else{for(const b of blocks){if(b.type==='fixed'&&w.blocks.some(x=>x.type==='fixed'&&x.date===b.date&&(timeMinutes(x.start)||0)<(timeMinutes(b.start)||0)+b.minutes&&(timeMinutes(b.start)||0)<(timeMinutes(x.start)||0)+x.minutes))continue;w.blocks.push(b);}w.goals={...w.goals};}
    write(PREFIX+w.monday,w);return w;
  }
  function deleteTemplate(id){write(TEMPLATES,templates().filter(t=>t.id!==id));}
  function saveManual(fields,id=null){const all=manual(),index=all.findIndex(x=>x.id===id);if(id&&index<0)throw Error('Entry not found.');
    const date=String(fields.date||''),interestId=String(fields.interestId||''),title=String(fields.title||'').trim();
    if(!validDate(date)||date>dateOf(new Date()))throw Error('Choose today or a past date.');
    if(!interests().some(a=>a.id===interestId)&&!(id&&index>=0&&all[index].interestId===interestId&&deletedInterests().some(a=>a.id===interestId)))throw Error('Choose an interest.');
    if(!title||title.length>90)throw Error('Describe the activity in 1–90 characters.');
    const minutes=number(fields.minutes,1,1440,'Time must be 1–1440 minutes.');
    const start=fields.start?String(fields.start):null;if(start&& (timeMinutes(start)===null||timeMinutes(start)+minutes>1440))throw Error('Invalid start time or duration.');
    if(fields.blockId&&focusEntries().some(e=>e.scheduledBlockId===fields.blockId&&interestOfFocus(e)===interestId&&focusSegments(e).some(s=>s.date===date)&&e.durationMs>0))
      throw Error('This planned activity already has recorded Focus time. Log only additional, separate work without linking it to the same block.');
    const item={id:id||uid(),date,interestId,title,minutes,start,blockId:fields.blockId||null,createdAt:index>=0?all[index].createdAt:Date.now()};
    if(index>=0)all[index]=item;else all.push(item);write(MANUAL,all);return item;
  }
  function deleteManual(id){write(MANUAL,manual().filter(x=>x.id!==id));}
  function focusEntries(){return window.Project30Focus?.history()||[];}
  function interestOfFocus(entry){return tags()[entry.id]||entry.interestId||null;}
  function assignFocus(id,interestId){if(!focusEntries().some(e=>e.id===id))throw Error('Focus record not found.');if(interestId&&!interests().some(a=>a.id===interestId))throw Error('Interest not found.');const all=tags();all[id]=interestId;write(TAGS,all);}
  function focusSegments(entry){if(Array.isArray(entry.segments)&&entry.segments.length)return entry.segments;
    return [{date:dateOf(new Date(entry.startedAt||entry.endedAt)),ms:entry.durationMs||0}];}
  function progress(weekDate){const w=getWeek(weekDate),weekDates=new Set(days(w.monday));const counts={};
    const ensure=id=>(counts[id]||={minutes:0,sessions:0,manualMinutes:0,focusMinutes:0,plannedMinutes:0,plannedSessions:0});
    for(const a of interests())ensure(a.id);
    // A deleted interest can still have real past activity, which remains
    // visible in weekly reports rather than becoming 'unassigned'.
    for(const a of deletedInterests())ensure(a.id);
    for(const block of w.blocks){
      const n=ensure(block.interestId);n.plannedMinutes+=block.minutes;n.plannedSessions+=Math.max(1,Number(block.sessionUnits)||1);
      // One-click completion supplies actual time only if the same block was
      // not already recorded with Focus or a legacy manual entry.
      if(block.status==='done'&&!linkedWork(block)){
        const actual=Number(block.actualMinutes)||block.minutes;
        n.minutes+=actual;n.sessions+=Math.max(1,Number(block.sessionUnits)||1);n.manualMinutes+=actual;
      }
    }
    for(const m of manual())if(weekDates.has(m.date)){const n=ensure(m.interestId);n.minutes+=m.minutes;n.manualMinutes+=m.minutes;n.sessions++;}
    const unassigned=[];
    for(const e of focusEntries()){
      const segments=focusSegments(e).filter(s=>weekDates.has(s.date));if(!segments.length)continue;
      const id=interestOfFocus(e);if(!id||!interestInfo(id)){unassigned.push(e);continue;}
      const n=ensure(id);const ms=segments.reduce((sum,s)=>sum+(Number(s.ms)||0),0);
      n.minutes+=ms/60000;n.focusMinutes+=ms/60000;
      // A completed Focus work block counts once in the week where it started.
      if(Number(e.durationMs)>0&&weekDates.has(dateOf(new Date(e.startedAt||e.endedAt))))n.sessions++;
    }
    return {week:w.monday,counts,unassigned};
  }
  function dayEntries(date){const w=getWeek(date);return {blocks:w.blocks.filter(b=>b.date===date),manual:manual().filter(e=>e.date===date),focus:focusEntries().filter(e=>focusSegments(e).some(s=>s.date===date))};}
  function duplicates(fields,id=null){const start=timeMinutes(fields.start);if(start===null)return [];
    const end=start+Number(fields.minutes),result=[];
    for(const m of manual())if(m.id!==id&&m.date===fields.date&&m.interestId===fields.interestId&&m.start&&timeMinutes(m.start)<end&&start<timeMinutes(m.start)+m.minutes)result.push('another manual entry');
    for(const e of focusEntries())if(interestOfFocus(e)===fields.interestId){
      const from=new Date(e.startedAt),to=new Date(e.endedAt);
      if(dateOf(from)===fields.date){const a=from.getHours()*60+from.getMinutes(),b=to.getHours()*60+to.getMinutes();if(a<end&&start<b)result.push('a Focus session');}
    }
    return [...new Set(result)];
  }
  window.Project30Week={COLORS,PALETTE,colorForInterest,colorForBlock,dateOf,addDays,monday,days,interests,deletedInterests,interestInfo,saveInterest,setActive,deleteInterest,goal,setGoal,getWeek,ensureWeek,saveBlock,deleteBlock,
    templates,saveTemplate,applyTemplate,deleteTemplate,duplicateBlock,blockStatus,setBlockStatus,manual,saveManual,deleteManual,focusEntries,interestOfFocus,assignFocus,progress,dayEntries,duplicates,timeMinutes,PATTERNS,capacitySettings,saveCapacity,capacitySnapshot,bestSlot,smartSuggestion,acceptSuggestion,planPattern};
})();
