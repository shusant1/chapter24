/* Project30 Week: separate, editable planning records; never writes locked day results. */
(() => {
  'use strict';
  const PREFIX='p30_week_v1_', AREAS='p30_week_interests_v1', ARCHIVED='p30_week_deleted_interests_v1', TEMPLATES='p30_week_templates_v1', MANUAL='p30_week_manual_v1', TAGS='p30_week_focus_tags_v1';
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
  function saveInterest(fields,id=null,weekDate=null){
    const all=interests(),index=all.findIndex(a=>a.id===id);
    if(id&&index<0)throw Error('Interest not found.');
    if(!id&&all.length>=10)throw Error('Maximum 10 interests.');
    const name=String(fields.name||'').trim();if(!name||name.length>45)throw Error('Interest name must be 1–45 characters.');
    const mode=['both','hours','sessions'].includes(fields.mode)?fields.mode:'both';
    const hours=number(fields.hours,0,80,'Hours must be from 0 to 80.');
    const sessions=number(fields.sessions,0,60,'Sessions must be from 0 to 60.');
    const existing=index>=0?all[index]:null;
    const item={id:existing?.id||uid(),name,mode,hours,sessions,color:existing?.color||COLORS[all.length%COLORS.length],active:existing?.active!==false};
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
    const b={id:id||uid(),type,interestId,title,minutes,date,start,color,status,actualMinutes};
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
      const n=ensure(block.interestId);n.plannedMinutes+=block.minutes;n.plannedSessions++;
      // One-click completion supplies actual time only if the same block was
      // not already recorded with Focus or a legacy manual entry.
      if(block.status==='done'&&!linkedWork(block)){
        const actual=Number(block.actualMinutes)||block.minutes;
        n.minutes+=actual;n.sessions++;n.manualMinutes+=actual;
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
    templates,saveTemplate,applyTemplate,deleteTemplate,duplicateBlock,blockStatus,setBlockStatus,manual,saveManual,deleteManual,focusEntries,interestOfFocus,assignFocus,progress,dayEntries,duplicates,timeMinutes};
})();
