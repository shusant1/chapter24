/* Calendar Week view: timetable, flexible activities, targets and editable work logs. */
(() => {
  'use strict';
  const W=window.Project30Week,C=window.P30CalendarControls,Sky=window.P30Sky,Weather=window.P30Weather;
  if(!W||!C||!Sky)return;
  const $=id=>document.getElementById(id);
  const STORE_VIEW='p30_week_view_v1',STORE_PANEL='p30_week_sidebar_v1';
  const STORE_SKY='p30_week_atmosphere_v1',STORE_ZOOM='p30_week_zoom_v1',STORE_EFFECTS='p30_week_effects_v1';
  const VISIBLE_START=6*60, VISIBLE_END=24*60, VISIBLE_HOURS=18, HEADING_PX=52;
  const previousMood=localStorage.getItem(STORE_SKY);
  let atmosphere=previousMood==='sunset'?'sunny':Sky.MODES.some(m=>m.id===previousMood)?previousMood:'auto';
  let effectsEnabled=localStorage.getItem(STORE_EFFECTS)!=='off';
  let zoom=['fit','standard','detail'].includes(localStorage.getItem(STORE_ZOOM))?localStorage.getItem(STORE_ZOOM):'fit';
  const hourPx=()=>{
    if(zoom==='detail')return 96;
    if(zoom==='standard')return 60;
    const maxHeight=innerWidth<=600?510:650;
    const available=Math.min(maxHeight,Math.max(465,innerHeight-(innerWidth<=600?210:275)));
    return Math.min(32,Math.max(24,Math.floor((available-HEADING_PX-3)/VISIBLE_HOURS)));
  };
  let view=localStorage.getItem(STORE_VIEW)==='week'?'week':'month';
  let panel=localStorage.getItem(STORE_PANEL)||'plan';
  let now=Sky.formatToronto(new Date()).date;
  let date=(()=>{const query=new URLSearchParams(location.search),d=query.get('week');if(/^\d{4}-\d{2}-\d{2}$/.test(d||''))try{return W.monday(d)===W.monday(d)?d:now;}catch{}const month=C.month();return month===now.slice(0,7)?now:`${month}-01`;})();
  let lastRenderedWeek=null;
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fmtMinutes=n=>{const total=Math.round(Number(n)||0),h=Math.floor(total/60),m=total%60;return h?`${h}h${m?` ${m}m`:''}`:`${m}m`;};
  const isWeek=()=>view==='week';
  const week=()=>W.monday(date);
  const weekDays=()=>W.days(date);
  const area=id=>W.interestInfo(id)||{name:'Deleted interest',color:'#9aaba7',id};
  const clock=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
  const endClock=(start,minutes)=>{const total=(W.timeMinutes(start)||0)+Number(minutes);return total===1440?'24:00':clock(total%1440);};
  const endInput=endClock;
  const durationFromTimes=(start,end)=>{
    const from=W.timeMinutes(start),to=String(end).trim()==='24:00'?1440:W.timeMinutes(end);
    // 00:00 as an end time means midnight at the END of the selected date.
    if(from===null||to===null)return null;
    const duration=(to===0&&from>0?1440:to)-from;
    return duration>0?duration:null;
  };
  const dateLabel=d=>new Date(`${d}T12:00:00`).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  const shortDate=d=>new Date(`${d}T12:00:00`).toLocaleDateString(undefined,{month:'short',day:'numeric'});
  const titleWeek=()=>{const d=weekDays();return `${shortDate(d[0])} – ${shortDate(d[6])}, ${d[6].slice(0,4)}`;};
  const html=(node,content)=>{node.innerHTML=content;return node;};
  const notice=(msg,error=false)=>{const node=$('calendar-message');node.textContent=msg;node.classList.toggle('is-error',error);};
  const run=fn=>{try{fn();notice('');render();}catch(e){notice(e.message||'Could not save.',true);}};
  function selectDate(d){date=d;}
  function switchView(next,keepMonth=false){
    if(!['month','week'].includes(next))return;
    if(next==='week'&&view==='month'&&!keepMonth){const visible=C.month();if(date.slice(0,7)!==visible)date=visible===now.slice(0,7)?now:`${visible}-01`;}
    view=next;localStorage.setItem(STORE_VIEW,view);
    if(view==='month')C.selectDate(date);
    render();
  }
  function showWeek(d){date=d;switchView('week',true);}
  function navigate(dir,reset=false){
    if(reset)date=now;
    else date=W.addDays(date,dir*7);
    C.selectDate(date);
    render();
  }
  window.P30WeekUI={isWeek,selectDate,showWeek,navigate};
  function activePanel(name){
    panel=name;localStorage.setItem(STORE_PANEL,name);
    document.querySelectorAll('[data-week-tab]').forEach(button=>{const selected=button.dataset.weekTab===name;button.classList.toggle('is-active',selected);button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;});
    document.querySelectorAll('.p30-week-panel').forEach(p=>p.hidden=p.id!==`p30-panel-${name}`);
  }
  function render(){
    now=Sky.formatToronto(new Date()).date;
    document.body.classList.toggle('p30-calendar-week-active',view==='week');
    Weather?.sync();
    $('p30-view-month').classList.toggle('is-active',view==='month');$('p30-view-week').classList.toggle('is-active',view==='week');
    $('p30-view-month').setAttribute('aria-pressed',view==='month');$('p30-view-week').setAttribute('aria-pressed',view==='week');
    $('p30-month-view').hidden=view!=='month';$('p30-week-view').hidden=view!=='week';
    $('p30-calendar-heading').textContent=view==='week'?'Every Hour is the same':'Month Overview';
    if(view==='week'){$('month-label').textContent=titleWeek();if(!matchMedia('(max-width:760px)').matches)renderTimetable();updateCountdown();}
    else {$('month-label').textContent=new Date(`${C.month()}-01T12:00:00`).toLocaleDateString(undefined,{month:'long',year:'numeric'});}
    renderFlex();renderBalance();renderCapacity();renderAreas();renderTemplates();activePanel(panel);
    window.dispatchEvent(new CustomEvent("ch24:week-render"));
  }
  function renderTimetable(){
    const board=$('p30-week-board'),scroll=$('p30-week-scroll'),prevTop=scroll.scrollTop,prevLeft=scroll.scrollLeft;
    const DAY_PX=hourPx();
    board.style.setProperty('--p30-hour-px',`${DAY_PX}px`);
    board.classList.remove('p30-zoom-fit','p30-zoom-standard','p30-zoom-detail');
    board.classList.add(`p30-zoom-${zoom}`);
    document.querySelectorAll('[data-p30-zoom]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.p30Zoom===zoom)));
    const dates=weekDays(),planned=W.getWeek(date).blocks,early=[];
    const header=document.createElement('div');header.className='p30-week-day-name p30-week-times-head';header.textContent='Time';
    const frag=document.createDocumentFragment();frag.append(header);
    for(const d of dates){const h=document.createElement('div');h.className='p30-week-day-name';h.innerHTML=`<strong>${esc(new Date(`${d}T12:00:00`).toLocaleDateString(undefined,{weekday:'short'}))}</strong><span>${esc(d.slice(8))}</span>`;if(d===now)h.classList.add('is-today');frag.append(h);}
    const times=document.createElement('div');times.className='p30-week-times';
    for(let h=6;h<=24;h+=2){const t=document.createElement('span');t.textContent=clock(h*60);t.style.top=`${(h-6)*DAY_PX}px`;if(h===24)t.classList.add('is-end');times.append(t);}
    frag.append(times);
    for(const d of dates){
      const lane=document.createElement('div');lane.className='p30-week-lane';lane.dataset.date=d;if(d===now)lane.classList.add('is-today');
      lane.style.setProperty('--p30-sky-gradient',Sky.gradient(d,atmosphere).gradient);
      lane.setAttribute('aria-label',`Schedule for ${dateLabel(d)}`);
      lane.addEventListener('click',e=>{if(e.target.closest('.p30-schedule-event'))return;const y=e.clientY-lane.getBoundingClientRect().top;const minute=Math.max(VISIBLE_START,Math.min(23*60+45,VISIBLE_START+Math.floor(y/DAY_PX*60/15)*15));openBlock(null,{type:'fixed',date:d,start:clock(minute),minutes:Math.min(60,1440-minute)});});
      lane.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('text/plain')){e.preventDefault();e.dataTransfer.dropEffect='move';lane.classList.add('is-drop-target');}});
      lane.addEventListener('dragleave',()=>lane.classList.remove('is-drop-target'));
      lane.addEventListener('drop',e=>{e.preventDefault();lane.classList.remove('is-drop-target');const id=e.dataTransfer.getData('text/plain');const b=W.getWeek(date).blocks.find(x=>x.id===id);if(!b)return;const y=e.clientY-lane.getBoundingClientRect().top;const min=Math.min(1440-b.minutes,Math.max(VISIBLE_START,VISIBLE_START+Math.floor(y/DAY_PX*60/15)*15));run(()=>W.saveBlock(date,{...b,type:'fixed',date:d,start:clock(min)},id));});
      for(const b of planned.filter(x=>x.type==='fixed'&&x.date===d)){
        const start=W.timeMinutes(b.start),div=document.createElement('button');div.type='button';div.className='p30-schedule-event';div.draggable=true;div.dataset.block=b.id;const status=W.blockStatus(b);div.dataset.status=status;div.classList.add(`is-${status}`);
        if(start+b.minutes<=VISIBLE_START){early.push(b);continue;}
        const visibleStart=Math.max(start,VISIBLE_START);
        const visibleMinutes=Math.max(0,Math.min(start+b.minutes,VISIBLE_END)-visibleStart);
        div.style.top=`${(visibleStart-VISIBLE_START)/60*DAY_PX+1}px`;
        const blockHeight=Math.max(6,visibleMinutes/60*DAY_PX-2);
        div.style.height=`${blockHeight}px`;
        if(blockHeight<26)div.classList.add('is-compact');
        div.style.setProperty('--area-color',W.colorForBlock(b));
        div.title=`${b.title} · ${area(b.interestId).name} · ${b.start}–${endClock(b.start,b.minutes)} (${fmtMinutes(b.minutes)}) · ${status==='done'?'Complete':status==='missed'?'Missed':'Planned'}`;div.setAttribute('aria-label',div.title);
        // Keep title prominent; show the complete planned range + duration
        // whenever the visual zoom has enough space. Tiny blocks retain a
        // complete accessible tooltip and are editable with a click.
        if(blockHeight<42)div.classList.add('is-tight');
        if(b.minutes<30)div.classList.add('is-brief');
        div.innerHTML=`<strong class="p30-event-title">${esc(b.title)}</strong><span class="p30-event-time">${esc(b.start)}–${esc(endClock(b.start,b.minutes))} (${esc(fmtMinutes(b.minutes))})</span>${status!=='planned'?`<span class="p30-event-status">${status==='done'?'✓ Complete':'● Missed'}</span>`:''}`;
        div.addEventListener('click',e=>{e.stopPropagation();openBlockActions(b);});
        div.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',b.id);e.dataTransfer.effectAllowed='move';});
        const resize=document.createElement('span');resize.className='p30-event-resize';resize.title='Drag this edge to resize the activity';
        resize.addEventListener('pointerdown',e=>{
          e.preventDefault();e.stopPropagation();div.draggable=false;
          const y=e.clientY;let newLength=b.minutes;
          resize.setPointerCapture(e.pointerId);
          const move=ev=>{newLength=Math.max(15,Math.min(1440-start,Math.round((b.minutes+(ev.clientY-y)/DAY_PX*60)/15)*15));div.style.height=`${Math.max(6,newLength/60*DAY_PX-2)}px`;};
          const done=()=>{resize.removeEventListener('pointermove',move);resize.removeEventListener('pointerup',done);resize.removeEventListener('pointercancel',cancel);div.draggable=true;if(newLength!==b.minutes)run(()=>W.saveBlock(date,{...b,minutes:newLength},b.id));};
          const cancel=()=>{resize.removeEventListener('pointermove',move);resize.removeEventListener('pointerup',done);resize.removeEventListener('pointercancel',cancel);div.draggable=true;div.style.height=`${Math.max(6,b.minutes/60*DAY_PX-2)}px`;};
          resize.addEventListener('pointermove',move);resize.addEventListener('pointerup',done);resize.addEventListener('pointercancel',cancel);
        });
        div.append(resize);lane.append(div);
      }
      frag.append(lane);
    }
    const nowline=document.createElement('div');nowline.className='p30-week-nowline';nowline.id='p30-week-nowline';nowline.setAttribute('aria-hidden','true');frag.append(nowline);
    board.replaceChildren(frag);
    Weather?.mount(board);
    updateAtmosphere(false);updateNowline();
    const earlyList=$('p30-week-early');
    if(earlyList){earlyList.replaceChildren();earlyList.hidden=early.length===0;
      for(const b of early){const button=document.createElement('button');button.type='button';button.className='p30-week-early-item';
        button.textContent=`${dateLabel(b.date)} · ${b.title} · ${b.start}–${endClock(b.start,b.minutes)}`;
        button.addEventListener('click',()=>openBlockActions(b));earlyList.append(button);
      }
    }
    if(lastRenderedWeek!==week())scroll.scrollTop=0;else scroll.scrollTop=prevTop;
    scroll.scrollLeft=prevLeft;lastRenderedWeek=week();
  }
  function blank(heading){return `<div class="p30-week-empty"><strong>${esc(heading)}</strong></div>`;}
  function updateAtmosphere(animate=true){
    document.querySelectorAll('#p30-week-board .p30-week-lane').forEach(lane=>{
      const info=Sky.gradient(lane.dataset.date,atmosphere);
      const next=info.gradient,old=lane.style.getPropertyValue('--p30-sky-gradient');
      // Fade out the old sky after placing the new sky underneath. Grid/events
      // remain stationary, and the transition never alters saved schedule data.
      lane.querySelectorAll('.p30-sky-fade').forEach(e=>e.remove());
      if(animate&&old&&old!==next&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const fade=document.createElement('div');fade.className='p30-sky-fade';
        fade.style.backgroundImage=old;lane.prepend(fade);
        fade.getBoundingClientRect(); // Commit the starting opacity before the fade.
        requestAnimationFrame(()=>{fade.style.opacity='0';});
        setTimeout(()=>fade.remove(),1000);
      }
      lane.style.setProperty('--p30-sky-gradient',next);
      lane.style.setProperty('--p30-sunrise-y',`${info.sunrisePct}%`);
      lane.style.setProperty('--p30-sunset-y',`${info.sunsetPct}%`);
    });
    const selected=Sky.MODES.find(m=>m.id===atmosphere)||Sky.MODES[0];
    const season=Sky.seasonFor(weekDays()[3]);
    $('p30-sky-current-name').textContent=atmosphere==='auto'?`Auto · ${season[0].toUpperCase()+season.slice(1)}`:selected.name;
    $('p30-sky-current-symbol').textContent=selected.icon;
    document.querySelectorAll('[data-sky-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skyMode===atmosphere)));
    const filters={auto:'saturate(.87)',sunny:'saturate(.92) brightness(1.02)',cloudy:'saturate(.72) brightness(.96)',rainy:'saturate(.64) brightness(.92)',snowy:'saturate(.70) brightness(1.05)',night:'saturate(.65) brightness(.83)'};
    document.body.style.setProperty('--p30-sky-ambient-filter',filters[atmosphere]||'none');
    Weather?.setMode(atmosphere);
    Weather?.setEnabled(effectsEnabled);
    const toggle=$('p30-sky-effects');
    if(toggle){const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      toggle.disabled=reduced;toggle.setAttribute('aria-pressed',String(effectsEnabled&&!reduced));
      toggle.textContent=`Effects ${effectsEnabled&&!reduced?'On':'Off'}`;
      toggle.title=reduced?'Effects disabled by reduced-motion preference':'Toggle atmospheric animation';
    }
  }
  function updateNowline(){
    const line=$('p30-week-nowline');if(!line)return;
    const toronto=Sky.formatToronto(new Date());
    const dayIndex=weekDays().indexOf(toronto.date);
    const visible=dayIndex>=0&&toronto.minute>=VISIBLE_START&&toronto.minute<VISIBLE_END;
    line.hidden=!visible;
    if(visible){
      line.style.top=`${HEADING_PX+(toronto.minute-VISIBLE_START)/60*hourPx()}px`;
      line.style.setProperty('--p30-today-center',`${(dayIndex+.5)/7*100}%`);
    }
  }
  // Refresh only status paint as time advances; leave the weather canvas,
  // zoom position, and in-progress interactions untouched.
  function refreshOutcomePaint(){
    const list=new Map(W.getWeek(date).blocks.map(b=>[b.id,b]));
    document.querySelectorAll('#p30-week-board .p30-schedule-event').forEach(el=>{
      const block=list.get(el.dataset.block);if(!block)return;
      const status=W.blockStatus(block);
      if(el.dataset.status===status)return;
      el.dataset.status=status;
      el.classList.remove('is-planned','is-done','is-missed');
      el.classList.add(`is-${status}`);
      el.querySelector('.p30-event-status')?.remove();
      if(status!=='planned'){
        const mark=document.createElement('span');mark.className='p30-event-status';
        mark.textContent=status==='done'?'✓ Complete':'● Missed';
        const resize=el.querySelector('.p30-event-resize');el.insertBefore(mark,resize);
      }
    });
  }
  function updateCountdown(){
    const node=$('p30-day-left');if(!node)return;
    const secs=Sky.midnightRemaining(new Date());
    const hh=Math.floor(secs/3600),mm=Math.floor((secs%3600)/60);
    node.textContent=`${String(hh).padStart(2,'0')}h ${String(mm).padStart(2,'0')}m`;
  }
  function setAtmosphere(next){
    if(!Sky.MODES.some(m=>m.id===next))return;
    atmosphere=next;localStorage.setItem(STORE_SKY,next);$('p30-sky-select').open=false;updateAtmosphere();
  }
  function setZoom(next){
    if(!['fit','standard','detail'].includes(next)||next===zoom)return;
    const scroll=$('p30-week-scroll'),old=hourPx(),oldTop=scroll.scrollTop;
    zoom=next;localStorage.setItem(STORE_ZOOM,next);
    if(isWeek()){
      renderTimetable();scroll.scrollTop=oldTop*hourPx()/old;
    }
  }
  Sky.MODES.forEach(mode=>{
    const button=document.createElement('button');button.type='button';button.dataset.skyMode=mode.id;
    const symbol=document.createElement('span');symbol.className='p30-sky-symbol';symbol.textContent=mode.icon;symbol.setAttribute('aria-hidden','true');
    button.append(symbol,document.createTextNode(mode.name));button.addEventListener('click',()=>setAtmosphere(mode.id));
    $('p30-sky-options').append(button);
  });
  document.querySelectorAll('[data-p30-zoom]').forEach(button=>button.addEventListener('click',()=>setZoom(button.dataset.p30Zoom)));
  $('p30-sky-effects')?.addEventListener('click',()=>{effectsEnabled=!effectsEnabled;localStorage.setItem(STORE_EFFECTS,effectsEnabled?'on':'off');updateAtmosphere(false);});
  document.addEventListener('visibilitychange',()=>Weather?.sync());
  document.addEventListener('click',event=>{const details=$('p30-sky-select');if(details.open&&!details.contains(event.target))details.open=false;});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')$('p30-sky-select').open=false;});
  // The moving indicator never changes locked daily results or planned activities.
  let lastStatusMinute=-1;
  setInterval(()=>{
    const current=Sky.formatToronto(new Date()).date;
    if(current!==now){now=current;if(isWeek())render();}
    updateCountdown();if(isWeek()){updateNowline();const minute=Sky.formatToronto(new Date()).minute;if(minute!==lastStatusMinute){lastStatusMinute=minute;if(!dlg.open)refreshOutcomePaint();}}
  },15000);
  window.addEventListener('resize',()=>{if(isWeek()&&zoom==='fit'&&!matchMedia('(max-width:760px)').matches)renderTimetable();});

  function renderFlex(){
    const el=$('p30-flex-list'),items=W.getWeek(date).blocks.filter(b=>b.type==='flex');
    if(!W.interests().some(a=>a.active!==false)){html(el,blank('No interests'));return;}
    if(!items.length){html(el,blank('No flexible activities'));return;}
    el.replaceChildren();
    for(const b of items){const row=document.createElement('div');row.className='p30-flex-item';row.style.setProperty('--area-color',W.colorForBlock(b));
      row.draggable=true;row.innerHTML=`<div class="p30-flex-color"></div><div class="p30-flex-info"><strong>${esc(b.title)}</strong><small>${esc(area(b.interestId).name)} · ${esc(fmtMinutes(b.minutes))}</small></div>`;
      const status=W.blockStatus({...b,weekDate:week()});row.dataset.status=status;
      const actions=document.createElement('div');actions.className='p30-flex-actions';
      const open=document.createElement('button');open.type='button';open.textContent='Open';open.className='p30-wbtn tiny';open.addEventListener('click',()=>openBlockActions(b));
      actions.append(open);row.append(actions);
      row.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',b.id);e.dataTransfer.effectAllowed='move';});el.append(row);
    }
  }
  function progressBar(value,goal){const p=goal?Math.min(100,value/goal*100):0;return `<div class="p30-week-progressbar"><div style="width:${p.toFixed(2)}%"></div></div>`;}
  function renderBalance(){
    const p=W.progress(date),all=W.interests(),archived=W.deletedInterests().filter(a=>(p.counts[a.id]?.minutes||0)>0||(p.counts[a.id]?.sessions||0)>0),visible=[...all,...archived],total=Object.values(p.counts).reduce((n,a)=>n+a.minutes,0);
    const planned=Object.values(p.counts).reduce((n,a)=>n+a.plannedMinutes,0);
    html($('p30-week-totals'),`<div class="p30-week-metrics"><div><strong>${esc(fmtMinutes(total))}</strong><small>Recorded</small></div><div><strong>${esc(fmtMinutes(planned))}</strong><small>Planned</small></div><div><strong>${all.length}</strong><small>Interests</small></div></div>`);
    const list=$('p30-week-progress');list.replaceChildren();
    if(!all.length){html(list,blank('No interests'));}
    for(const a of visible){const stat=p.counts[a.id]||{minutes:0,sessions:0,plannedMinutes:0},g=W.goal(date,a.id),removed=archived.some(x=>x.id===a.id);
      const row=document.createElement('div');row.className='p30-week-progress-item';row.innerHTML=`<div class="p30-week-progress-head"><span class="p30-area-dot" style="background:${W.colorForInterest(a.id)}"></span><strong>${esc(a.name)}${removed?' · Deleted':''}</strong>${removed?'':'<button type="button" class="p30-week-mini-link">Goals</button>'}</div><div class="p30-week-counts"><span>${esc(fmtMinutes(stat.minutes))}${g.mode!=='sessions'?` / ${esc(fmtMinutes(g.hours*60))}`:''}</span><span>${stat.sessions}${g.mode!=='hours'?` / ${g.sessions}`:''} sessions</span></div>${g.mode!=='sessions'?progressBar(stat.minutes,g.hours*60):''}${g.mode!=='hours'?progressBar(stat.sessions,g.sessions):''}<small class="p30-week-planned-label">Planned: ${esc(fmtMinutes(stat.plannedMinutes))}</small>`;
      if(!removed)row.querySelector('button').addEventListener('click',()=>openGoal(a));list.append(row);
    }
    const logs=$('p30-week-logs'),manual=W.manual().filter(x=>weekDays().includes(x.date)).sort((a,b)=>b.date.localeCompare(a.date));logs.replaceChildren();
    if(!manual.length)html(logs,blank('No entries'));
    else for(const item of manual.slice(0,16)){const row=document.createElement('div');row.className='p30-week-log';row.innerHTML=`<div><strong>${esc(item.title)}</strong><small>${esc(shortDate(item.date))} · ${esc(area(item.interestId).name)} · ${esc(fmtMinutes(item.minutes))}</small></div>`;
      const edit=document.createElement('button');edit.type='button';edit.className='p30-wbtn tiny';edit.textContent='Edit';edit.addEventListener('click',()=>openManual(item));row.append(edit);logs.append(row);}
    const un=$('p30-week-unassigned'),focus=p.unassigned;un.replaceChildren();
    if(focus.length){const heading=document.createElement('div');heading.className='p30-week-small-title';heading.textContent=`Unassigned Focus · ${focus.length}`;un.append(heading);
      for(const item of focus.slice(-12).reverse()){const row=document.createElement('div');row.className='p30-week-unassigned-row';
        const label=document.createElement('small');label.textContent=`${item.taskTitle||'Focus block'} · ${fmtMinutes(item.durationMs/60000)}`;
        const select=document.createElement('select');select.setAttribute('aria-label','Assign Focus block to interest');select.innerHTML='<option value="">Assign interest…</option>';
        for(const a of all)select.append(new Option(a.name,a.id));
        select.addEventListener('change',()=>run(()=>W.assignFocus(item.id,select.value)));row.append(label,select);un.append(row);
      }
    }
  }
  const pct=(value,available)=>available?`${Number((100*value/available).toFixed(2))}%`:'—';
  function renderCapacity(){
    const c=W.capacitySnapshot(date),el=$('p30-capacity-panel'),mini=$('p30-plan-capacity');
    const configButton='<button type="button" id="p30-capacity-edit" class="p30-wbtn tiny">Edit hours</button>';
    if(!c.configured){
      el.innerHTML='<div class="p30-capacity-card"><div class="p30-capacity-head"><strong>Your available time</strong>'+configButton+'</div><p class="p30-capacity-note">Set your free hours once to see what fits.</p></div>';
      mini.innerHTML='<span>Time budget not set</span><button type="button" id="p30-plan-set-hours">Set hours</button>';
      $('p30-plan-set-hours').addEventListener('click',openCapacity);
    }else{
      const width=Math.min(100,Math.max(0,c.percentage));
      const over=c.remainingMinutes<0;
      el.innerHTML=`<div class="p30-capacity-card"><div class="p30-capacity-head"><strong>Your time budget</strong>${configButton}</div><div class="p30-capacity-big"><span>${esc(fmtMinutes(c.allocatedMinutes))} <small>of ${esc(fmtMinutes(c.availableMinutes))}</small></span><b class="${over?'is-over':''}">${esc(pct(c.allocatedMinutes,c.availableMinutes))}</b></div><div class="p30-capacity-track"><div style="width:${width}%" class="${over?'is-over':''}"></div></div><div class="p30-capacity-remaining ${over?'is-over':''}">${over?`${esc(fmtMinutes(-c.remainingMinutes))} over capacity`:`${esc(fmtMinutes(c.remainingMinutes))} unallocated`}</div><div class="p30-capacity-days">${c.perDay.map(d=>`<div class="${d.remainingMinutes<0?'is-over':''}" title="${esc(d.date)}: ${esc(fmtMinutes(d.scheduledMinutes))} scheduled of ${esc(fmtMinutes(d.availableMinutes))} available (${esc(pct(d.scheduledMinutes,d.availableMinutes))})"><small>${['M','T','W','T','F','S','S'][d.day]}</small><b>${esc(fmtMinutes(Math.max(0,d.remainingMinutes)))}</b></div>`).join('')}</div><div class="p30-capacity-breakdown">${Object.values(c.byInterest).filter(x=>x.allocatedMinutes>0).map(x=>`<div><span>${esc(x.name)}${x.estimated?'*':''}</span><b>${esc(fmtMinutes(x.allocatedMinutes))} · ${esc(pct(x.allocatedMinutes,c.availableMinutes))}</b></div>`).join('')}</div>${Object.values(c.byInterest).some(x=>x.estimated)?'<small class="p30-capacity-footnote">* Session-only goals estimated at 45 minutes each.</small>':''}</div>`;
      mini.innerHTML=`<span>${esc(fmtMinutes(c.allocatedMinutes))} / ${esc(fmtMinutes(c.availableMinutes))} allocated</span><strong class="${over?'is-over':''}">${esc(pct(c.allocatedMinutes,c.availableMinutes))}</strong>`;
    }
    $('p30-capacity-edit').addEventListener('click',openCapacity);
    const suggestion=W.smartSuggestion(date),place=$('p30-plan-suggestion');place.replaceChildren();
    if(suggestion){
      const row=document.createElement('div');row.className='p30-suggestion';
      const text=document.createElement('span');text.textContent=suggestion.text;row.append(text);
      if(suggestion.button){
        const b=document.createElement('button');b.type='button';b.textContent=suggestion.button;
        b.addEventListener('click',()=>run(()=>W.acceptSuggestion(date,suggestion)));row.append(b);
      }
      place.append(row);
    }
  }
  function openCapacity(){
    const config=W.capacitySettings(),names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const days=names.map((name,i)=>`<label class="p30-capacity-day-input"><span>${name}</span><input aria-label="Available hours ${name}" type="number" name="day${i}" value="${config.days[i]??''}" placeholder="Same" min="0" max="24" step="0.25"></label>`).join('');
    form('Available hours',`${input('defaultHours','Hours per day',config.defaultHours,'number','min="0" max="24" step="0.25" required')}<p class="p30-capacity-form-note">Use the hours truly free for your interests — not all waking hours.</p><details class="p30-capacity-details"><summary>Different hours on some days</summary><div class="p30-capacity-day-inputs">${days}</div></details>`,fd=>{
      W.saveCapacity({defaultHours:fd.get('defaultHours'),days:names.map((_,i)=>fd.get('day'+i))});
    });
  }
  function renderAreas(){const list=$('p30-interests-list');list.replaceChildren();
    const all=W.interests();if(!all.length){html(list,blank('No interests'));return;}
    for(const a of all){const row=document.createElement('div');row.className='p30-area-row';const mode=a.mode==='both'?'Hours + sessions':a.mode==='hours'?'Hours':'Sessions';
      const snapshot=W.capacitySnapshot(date),allocated=snapshot.byInterest[a.id]?.allocatedMinutes||0;
      const pattern=W.PATTERNS[a.pattern]?.label||'Custom';
      row.innerHTML=`<span class="p30-area-dot" style="background:${W.colorForInterest(a.id)}"></span><div><strong>${esc(a.name)}</strong><small>${esc(pattern)} · ${esc(a.hours)}h / ${esc(a.sessions)} sessions${a.active===false?' · Paused':''}</small>${snapshot.configured?`<small>${esc(fmtMinutes(allocated))} · ${esc(pct(allocated,snapshot.availableMinutes))} of your time</small>`:''}</div>`;
      const actions=document.createElement('span');actions.className='p30-interest-actions';
      if(a.active!==false){const plan=document.createElement('button');plan.type='button';plan.className='p30-wbtn tiny';plan.textContent='Plan';plan.title='Place the remaining weekly sessions in free time';
        plan.addEventListener('click',()=>{try{const r=W.planPattern(date,a.id);if(r.combined){render();notice(`Combined ${r.combined} adjacent short block${r.combined===1?'':'s'}. Your planned time is unchanged.`);}else if(!r.added){notice(r.reason==='already-planned'?'This interest is already planned.':'Not enough free time this week. Try fewer hours or another week.',r.reason!=='already-planned');}else{render();notice(`${r.added} longer block${r.added===1?'':'s'} added across the week. You can edit them anytime.`);}}catch(e){notice(e.message||'Could not plan.',true);}});actions.append(plan);}
      const edit=document.createElement('button');edit.type='button';edit.className='p30-wbtn tiny subtle';edit.textContent='Edit';edit.addEventListener('click',()=>openInterest(a));actions.append(edit);row.append(actions);list.append(row);}
  }
  function renderTemplates(){const list=$('p30-templates-list');list.replaceChildren();const all=W.templates();
    if(!all.length){html(list,blank('No templates'));return;}
    for(const t of all){const row=document.createElement('div');row.className='p30-template-row';const label=document.createElement('div');label.innerHTML=`<strong>${esc(t.name)}</strong><small>${t.blocks.length} activities</small>`;
      const act=document.createElement('div');act.className='p30-template-actions';
      const apply=document.createElement('button');apply.type='button';apply.className='p30-wbtn tiny';apply.textContent='Apply';apply.addEventListener('click',()=>{
        const hasExisting=W.getWeek(date).blocks.length;const replace=hasExisting?confirm('Replace the activities in this selected week with this template?\n\nOK = Replace. Cancel = Keep the current week.'):true;
        if(!replace)return;run(()=>W.applyTemplate(date,t.id,true));
      });
      const remove=document.createElement('button');remove.type='button';remove.className='p30-wbtn tiny subtle';remove.textContent='Delete';remove.addEventListener('click',()=>{if(confirm(`Delete template "${t.name}"? Existing weeks stay unchanged.`))run(()=>W.deleteTemplate(t.id));});
      act.append(apply,remove);row.append(label,act);list.append(row);
    }
  }
  const dlg=$('p30-week-dialog');
  function form(title,body,onSubmit,onDelete){
    dlg.innerHTML=`<form class="p30-week-form" id="p30-editor-form"><div class="p30-week-dialog-head"><div><span class="p30-week-eyebrow">CHAPTER24 / WEEKLY PLANNER</span><h2>${esc(title)}</h2></div><button type="button" class="p30-week-close" aria-label="Close">×</button></div><div class="p30-week-form-body">${body}</div><p id="p30-week-dialog-error" class="p30-week-form-error" role="alert" hidden></p><div class="p30-week-form-actions">${onDelete?'<button id="p30-editor-delete" type="button" class="p30-wbtn danger">Delete</button>':''}<button type="button" class="p30-wbtn p30-week-cancel">Cancel</button><button type="submit" class="p30-wbtn primary">Save</button></div></form>`;
    dlg.querySelector('.p30-week-close').addEventListener('click',()=>dlg.close());dlg.querySelector('.p30-week-cancel').addEventListener('click',()=>dlg.close());
    dlg.querySelector('form').addEventListener('submit',e=>{e.preventDefault();try{onSubmit(new FormData(e.currentTarget));dlg.close();notice('');render();}catch(err){const n=$('p30-week-dialog-error');n.textContent=err.message||'Could not save.';n.hidden=false;}});
    if(onDelete)dlg.querySelector('#p30-editor-delete').addEventListener('click',()=>{
      if(title==='Edit interest'){try{const done=onDelete();if(done===false)return;dlg.close();render();}catch(err){const n=$('p30-week-dialog-error');n.textContent=err.message||'Could not delete.';n.hidden=false;}return;}
      if(confirm('Delete this entry?')){onDelete();dlg.close();render();}
    });
    if(!dlg.open)dlg.showModal();
  }
  const input=(name,label,value='',type='text',more='')=>`<label class="p30-week-field"><span>${esc(label)}</span><input name="${name}" type="${type}" value="${esc(value)}" ${more}></label>`;
  const select=(name,label,items,value)=>`<label class="p30-week-field"><span>${esc(label)}</span><select name="${name}">${items.map(x=>`<option value="${esc(x.value)}" ${x.value===value?'selected':''}>${esc(x.label)}</option>`).join('')}</select></label>`;
  const areaChoices=selected=>{const all=W.interests().filter(a=>a.active!==false||a.id===selected);const old=W.deletedInterests().find(a=>a.id===selected);if(old)all.push(old);return all.map(a=>({label:a.name+(a.deletedAt?' · Deleted':''),value:a.id}));};
  function openBlockActions(item){
    const status=W.blockStatus({...item,weekDate:week()});
    const duration=item.type==='fixed'?`${item.start}–${endClock(item.start,item.minutes)}`:'Flexible';
    dlg.innerHTML=`<div class="p30-block-action-sheet"><div class="p30-week-dialog-head"><div><span class="p30-week-eyebrow">${esc(area(item.interestId).name)}</span><h2>${esc(item.title)}</h2><p class="p30-block-detail">${esc(item.date?dateLabel(item.date)+' · ':'')}${esc(duration)} · ${esc(fmtMinutes(item.minutes))}</p></div><button type="button" class="p30-week-close" aria-label="Close">×</button></div><div class="p30-block-status-buttons"><button type="button" id="p30-block-done" class="p30-block-choice is-success" ${status==='done'?'aria-current="true"':''}>✓ Complete</button><button type="button" id="p30-block-missed" class="p30-block-choice is-missed" ${status==='missed'?'aria-current="true"':''}>● Missed</button></div><div class="p30-block-tools"><button type="button" id="p30-block-duplicate">Duplicate</button><button type="button" id="p30-block-edit">Edit</button><button type="button" id="p30-block-delete">Delete</button></div>${item.type==='fixed'?'<div class="p30-block-hint">Select another day to duplicate.</div>':''}</div>`;
    dlg.querySelector('.p30-week-close').addEventListener('click',()=>dlg.close());
    dlg.querySelector('#p30-block-done').addEventListener('click',()=>{dlg.close();run(()=>W.setBlockStatus(date,item.id,'done'));});
    dlg.querySelector('#p30-block-missed').addEventListener('click',()=>{dlg.close();run(()=>W.setBlockStatus(date,item.id,'missed'));});
    dlg.querySelector('#p30-block-edit').addEventListener('click',()=>openBlock(item));
    dlg.querySelector('#p30-block-delete').addEventListener('click',()=>{if(confirm('Delete this block?')){dlg.close();run(()=>W.deleteBlock(date,item.id));}});
    dlg.querySelector('#p30-block-duplicate').addEventListener('click',()=>openDuplicate(item));
    if(!dlg.open)dlg.showModal();
  }
  function openDuplicate(item){
    if(item.type!=='fixed'){
      dlg.close();run(()=>W.duplicateBlock(date,item.id));return;
    }
    const days=weekDays(),current=days.indexOf(item.date);
    const choices=days.map((d,i)=>`<button type="button" class="p30-duplicate-day" data-copy-day="${d}" aria-pressed="${i===(current+1)%7}">${esc(new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'}))}</button>`).join('');
    dlg.innerHTML=`<div class="p30-block-action-sheet"><div class="p30-week-dialog-head"><div><span class="p30-week-eyebrow">DUPLICATE</span><h2>${esc(item.title)}</h2></div><button type="button" class="p30-week-close" aria-label="Close">×</button></div><div class="p30-duplicate-days">${choices}</div><label class="p30-week-field"><span>Start</span><input type="time" id="p30-duplicate-start" value="${esc(item.start)}" step="900"></label><p id="p30-copy-error" class="p30-week-form-error" role="alert" hidden></p><div class="p30-week-form-actions"><button type="button" class="p30-wbtn p30-week-cancel">Cancel</button><button type="button" class="p30-wbtn primary" id="p30-copy-save">Duplicate</button></div></div>`;
    let chosen=days[(current+1)%7];
    dlg.querySelectorAll('[data-copy-day]').forEach(button=>button.addEventListener('click',()=>{chosen=button.dataset.copyDay;dlg.querySelectorAll('[data-copy-day]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));}));
    dlg.querySelector('.p30-week-close').addEventListener('click',()=>dlg.close());
    dlg.querySelector('.p30-week-cancel').addEventListener('click',()=>dlg.close());
    dlg.querySelector('#p30-copy-save').addEventListener('click',()=>{
      try{W.duplicateBlock(date,item.id,chosen,dlg.querySelector('#p30-duplicate-start').value);dlg.close();render();}
      catch(e){const box=dlg.querySelector('#p30-copy-error');box.textContent=e.message||'Could not duplicate.';box.hidden=false;}
    });
  }
  function openBlock(item=null,patch={}){
    const areas=areaChoices(item?.interestId),initial={type:'flex',date:date,start:'09:00',minutes:60,interestId:areas[0]?.value||'',title:'',...item,...patch};
    if(!areas.length){activePanel('areas');notice('Add an interest before scheduling activities.',true);return;}
    // A click late at night should still offer a valid block ending at midnight.
    if(initial.type==='fixed'&&(W.timeMinutes(initial.start)||0)+Number(initial.minutes)>1440)
      initial.minutes=1440-(W.timeMinutes(initial.start)||0);
    const options=weekDays().map(d=>({label:dateLabel(d),value:d}));
    const color=W.colorForBlock(initial);
    const swatches=`<fieldset class="p30-week-colors"><legend>Colour</legend><div class="p30-week-color-grid">${W.PALETTE.map(({name,hex})=>`<label class="p30-week-color-choice" title="${esc(name)}"><input type="radio" name="color" value="${hex}" aria-label="${esc(name)}" ${hex===color?'checked':''} required><span class="p30-week-color-swatch" style="--swatch:${hex}"></span></label>`).join('')}</div></fieldset>`;
    // A scheduled activity is any activity with a day and time; no placement selector.
    // Existing flex records keep their duration and no assigned weekday.
    const fields=`${input('title','Activity',initial.title,'text','required maxlength="90"')}${select('interestId','Interest',areas,initial.interestId)}${select('date','Weekday',[{label:'Unscheduled',value:''},...options],initial.type==='fixed'?initial.date||date:'')}<div class="p30-week-fixed-fields"><div class="p30-week-form-grid">${input('start','Start time',initial.type==='fixed'?initial.start||'09:00':'09:00','time','step="900"')}${input('end','End time',endInput(initial.start||'09:00',initial.minutes),'time','step="900"')}</div><div id="p30-week-duration-preview" class="p30-week-duration-preview" aria-live="polite"></div></div><div class="p30-week-flex-fields">${input('minutes','Planned duration (minutes)',initial.minutes,'number','min="15" max="720" step="15"')}</div>${swatches}${item?.status==='done'?input('actualMinutes','Actual minutes',item.actualMinutes||item.minutes,'number','min="1" max="1440" step="1"'):''}`;
    form(item?'Edit activity':'Add activity',fields,fd=>{
      const fixed=Boolean(fd.get('date'));
      const mins=fixed?durationFromTimes(fd.get('start'),fd.get('end')):Number(fd.get('minutes'));
      if(fixed&&!mins)throw Error('End time must be later than start time.');
      // New blocks use the visible grid. Older pre-06:00 records remain editable.
      if(fixed&&W.timeMinutes(fd.get('start'))<VISIBLE_START&&!(item&&W.timeMinutes(item.start)<VISIBLE_START&&fd.get('start')===item.start))throw Error('Start time must be 06:00 or later.');
      W.saveBlock(date,{title:fd.get('title'),interestId:fd.get('interestId'),type:fixed?'fixed':'flex',date:fixed?fd.get('date'):null,start:fixed?fd.get('start'):null,minutes:mins,color:fd.get('color'),actualMinutes:fd.has('actualMinutes')?fd.get('actualMinutes'):undefined},item?.id);
    },item?()=>W.deleteBlock(date,item.id):null);
    const dayField=dlg.querySelector('[name="date"]'),fixedFields=dlg.querySelector('.p30-week-fixed-fields'),flexFields=dlg.querySelector('.p30-week-flex-fields');
    const startField=dlg.querySelector('[name="start"]'),endField=dlg.querySelector('[name="end"]'),minutesField=dlg.querySelector('[name="minutes"]'),preview=dlg.querySelector('#p30-week-duration-preview');
    const updatePreview=()=>{
      const mins=durationFromTimes(startField.value,endField.value);
      const good=mins!==null&&mins>=15&&mins<=720&&mins%15===0;
      preview.textContent=good?fmtMinutes(mins):'Invalid time range';
      preview.classList.toggle('is-invalid',!good);
    };
    const updateSchedule=()=>{
      const fixed=Boolean(dayField.value),wasFixed=!fixedFields.hidden;
      fixedFields.hidden=!fixed;flexFields.hidden=fixed;
      startField.required=fixed;endField.required=fixed;minutesField.required=!fixed;
      if(fixed&&!wasFixed){
        if(!startField.value)startField.value='09:00';
        endField.value=endInput(startField.value,minutesField.value);
      }
      if(!fixed&&wasFixed){
        const mins=durationFromTimes(startField.value,endField.value);
        if(mins&&mins>=15&&mins<=720&&mins%15===0)minutesField.value=mins;
      }
      updatePreview();
    };
    dayField.addEventListener('change',updateSchedule);
    startField.addEventListener('input',updatePreview);endField.addEventListener('input',updatePreview);
    // At initial render, fixedFields are visible, so transitions work both ways.
    if(initial.type!=='fixed')fixedFields.hidden=true;
    updateSchedule();
    const budget=document.createElement('div');budget.className='p30-block-capacity-preview';
    dlg.querySelector('.p30-week-form-body').append(budget);
    const checkCapacity=()=>{
      budget.replaceChildren();
      const c=W.capacitySnapshot(date);if(!c.configured||!dayField.value)return;
      const minutes=durationFromTimes(startField.value,endField.value);
      if(!minutes||minutes<15)return;
      const day=c.perDay.find(d=>d.date===dayField.value);if(!day)return;
      const original=item?.type==='fixed'&&item.date===day.date?Number(item.minutes)||0:0;
      const used=day.scheduledMinutes-original+minutes;
      if(used<=day.availableMinutes)return;
      const note=document.createElement('span');note.textContent=`This day is ${fmtMinutes(used-day.availableMinutes)} over your available time.`;budget.append(note);
      const alternate=W.bestSlot(date,minutes,c.perDay.filter(d=>d.date!==day.date&&d.remainingMinutes>=minutes).map(d=>d.day),item?.id);
      if(alternate&&alternate.date!==day.date){
        const move=document.createElement('button');move.type='button';move.textContent=`Try ${dateLabel(alternate.date)}`;
        move.addEventListener('click',()=>{dayField.value=alternate.date;startField.value=alternate.start;endField.value=endClock(alternate.start,minutes);checkCapacity();});budget.append(move);
      }
    };
    [dayField,startField,endField].forEach(el=>el.addEventListener('change',checkCapacity));
    [startField,endField].forEach(el=>el.addEventListener('input',checkCapacity));
    checkCapacity();
    if(item){
      const extra=document.createElement('div');extra.className='p30-week-form-extra-actions';
      const focusLink=document.createElement('a');focusLink.className='p30-wbtn primary';focusLink.textContent='Start Focus ↗';
      focusLink.href=`focus.html?interest=${encodeURIComponent(item.interestId)}&block=${encodeURIComponent(item.id)}`;
      extra.append(focusLink);
dlg.querySelector('.p30-week-form-body').append(extra);
    }
  }
  function openInterest(item=null){
    const a=item||{name:'',mode:'both',hours:3,sessions:4,pattern:'consistent',minHours:1};
    const options=[{label:'Minimum · 2 × 30 min',value:'minimum'},{label:'Consistent · 4 × 45 min',value:'consistent'},{label:'Deep Focus · 3 × 90 min',value:'deep'},{label:'Custom',value:'custom'}];
    form(item?'Edit interest':'Add interest',`${input('name','Interest name',a.name,'text','required maxlength="45" placeholder="e.g. English"')}${select('pattern','Practice pattern',options,a.pattern||'custom')}${select('mode','Goal type',[{label:'Hours + Sessions',value:'both'},{label:'Hours only',value:'hours'},{label:'Sessions only',value:'sessions'}],a.mode)}<div class="p30-week-form-grid">${input('hours','Hours / week',a.hours,'number','min="0" max="80" step="0.25" required')}${input('sessions','Sessions / week',a.sessions,'number','min="0" max="60" step="1" required')}</div>${input('minHours','Busy-week minimum (hours)',a.minHours??Math.min(1,a.hours),'number','min="0" max="80" step="0.25" required')}${item?`<label class="p30-week-checkbox"><input type="checkbox" name="active" ${item.active===false?'':'checked'}> Active interest</label>`:''}`,fd=>{
      const saved=W.saveInterest({name:fd.get('name'),mode:fd.get('mode'),hours:fd.get('hours'),sessions:fd.get('sessions'),pattern:fd.get('pattern'),minHours:fd.get('minHours')},item?.id,date);
      if(item)W.setActive(saved.id,fd.has('active'));
    },item?()=>{
      if(!confirm(`Delete "${item.name}"?\n\nThis removes its planned activities and template entries. Completed history is preserved.`))return false;
      W.deleteInterest(item.id);return true;
    }:null);
    const pattern=dlg.querySelector('[name="pattern"]'),h=dlg.querySelector('[name="hours"]'),n=dlg.querySelector('[name="sessions"]'),min=dlg.querySelector('[name="minHours"]');
    pattern.addEventListener('change',()=>{
      const preset=W.PATTERNS[pattern.value];
      if(preset){h.value=preset.hours;n.value=preset.sessions;min.value=pattern.value==='deep'?'1.5':pattern.value==='minimum'?'0.5':'1';}
    });
    for(const el of [h,n])el.addEventListener('input',()=>{if(pattern.value!=='custom'){pattern.value='custom';}});
  }
  function openGoal(a){const g=W.goal(date,a.id);
    form(`Goals · ${a.name}`,`${select('mode','This week',[{label:'Hours + Sessions',value:'both'},{label:'Hours only',value:'hours'},{label:'Sessions only',value:'sessions'}],g.mode)}<div class="p30-week-form-grid">${input('hours','Hours target',g.hours,'number','min="0" max="80" step="0.25" required')}${input('sessions','Sessions target',g.sessions,'number','min="0" max="60" step="1" required')}</div>`,fd=>W.setGoal(date,a.id,{mode:fd.get('mode'),hours:fd.get('hours'),sessions:fd.get('sessions')}));
  }
  function openManual(item=null,defaults={}){const areas=areaChoices(item?.interestId||defaults.interestId);if(!areas.length){activePanel('areas');notice('Add an interest before recording time.',true);return;}
    const initial={date:date>now?now:date,interestId:areas[0]?.value||'',title:'',minutes:30,start:'',...item,...defaults};
    form(item?'Correct time entry':'Log completed activity',`${input('title','What did you do?',initial.title,'text','required maxlength="90" placeholder="e.g. Reading practice"')}${select('interestId','Interest',areas,initial.interestId)}<div class="p30-week-form-grid">${input('date','Date',initial.date,'date',`max="${now}" required`)}${input('minutes','Actual minutes',initial.minutes,'number','min="1" max="1440" step="1" required')}</div>${input('start','Start time · optional',initial.start||'','time','step="60"')}`,fd=>{
      const fields={title:fd.get('title'),interestId:fd.get('interestId'),date:fd.get('date'),minutes:fd.get('minutes'),start:fd.get('start'),blockId:initial.blockId||null};
      const overlaps=W.duplicates(fields,item?.id);if(overlaps.length&&!confirm(`This time overlaps ${overlaps.join(' and ')}.\n\nRecord anyway only if this was separate work?`))throw Error('Entry not saved to avoid double-counting.');
      W.saveManual(fields,item?.id);
    },item?()=>W.deleteManual(item.id):null);
  }
  function saveTemplate(){const name=prompt('Template name (for example, Normal Week or Busy Week):');if(name===null)return;run(()=>W.saveTemplate(date,name));}
  Object.assign(window.P30WeekUI,{openBlock,openBlockActions,openDuplicate,openInterest,activePanel,switchView});
  $('p30-view-month').addEventListener('click',()=>switchView('month'));
  $('p30-view-week').addEventListener('click',()=>switchView('week'));
  document.querySelectorAll('[data-week-tab]').forEach(btn=>btn.addEventListener('click',()=>activePanel(btn.dataset.weekTab)));
  $('p30-add-block').addEventListener('click',()=>openBlock());
  $('p30-add-interest').addEventListener('click',()=>openInterest());$('p30-save-template').addEventListener('click',saveTemplate);
  window.addEventListener('p30:week-changed',render);
  window.addEventListener('p30:focus-changed',()=>{if(panel==='balance')renderBalance();});
  window.addEventListener('storage',e=>{if(e.key?.startsWith('p30_week_')||e.key?.startsWith('p30_focus_'))render();});
  window.addEventListener('focus',()=>render());
  // If a day is selected in Month view, switching to Week opens that exact week.
  render();
})();
