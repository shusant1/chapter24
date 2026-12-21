/* Chapter24 Pocket — mobile presentation over the existing Chapter24 data.
 * Only the layout and input surfaces change; Firebase, saved keys, locked
 * Today results and desktop rendering remain owned by their original modules.
 */
(() => {
  'use strict';
  const mobile = matchMedia('(max-width: 760px)');
  const W = window.Project30Week;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const pad = v => String(v).padStart(2,'0');
  const today = () => {
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
    return {date:`${parts.year}-${parts.month}-${parts.day}`,minutes:Number(parts.hour)*60+Number(parts.minute)};
  };
  const fmt = minutes => {const n=Math.round(Number(minutes)||0);return n>=60?`${Math.floor(n/60)}h${n%60?` ${n%60}m`:''}`:`${n}m`;};
  const displayDate=(d,opts={weekday:'long',month:'long',day:'numeric'})=>new Date(d+'T12:00:00').toLocaleDateString(undefined,opts);
  const dayOf=(date)=>W.days(date).indexOf(date);
  const end=(b)=>{const m=(W.timeMinutes(b.start)||0)+Number(b.minutes||0);return m===1440?'24:00':`${pad(Math.floor(m/60))}:${pad(m%60)}`;};
  const interest=id=>W.interestInfo(id)||{name:'Archived interest',color:'#95A9A2',id};
  const state={day:today().date,mode:'day',sheet:null,tools:false,notesReady:false};
  let snackbarTimer=null;

  function button(label,fn,cls=''){
    const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.addEventListener('click',fn);return b;
  }
  function badgeStatus(b){const s=W.blockStatus(b);return s==='done'?'Complete':s==='missed'?'Missed':'Planned';}
  function makeCard(b,selectedDate=state.day){
    const status=W.blockStatus(b),area=interest(b.interestId);
    const el=document.createElement('button');el.type='button';el.className=`ch24-agenda-card ch24-is-${status}`;
    el.dataset.block=b.id;
    el.style.setProperty('--ch24-accent',W.colorForBlock(b));
    el.setAttribute('aria-label',`${b.title}, ${b.start} to ${end(b)}, ${badgeStatus(b)}. Open actions.`);
    el.innerHTML=`<span class="ch24-agenda-color" aria-hidden="true"></span><span class="ch24-agenda-main"><span class="ch24-agenda-time">${esc(b.start)} — ${esc(end(b))} · ${fmt(b.minutes)}</span><strong>${esc(b.title)}</strong><span class="ch24-agenda-sub">${esc(area.name)}</span></span><span class="ch24-agenda-state">${status==='done'?'✓':status==='missed'?'✕':'›'}</span>`;
    el.addEventListener('click',()=>openActivity(b,selectedDate));return el;
  }
  function toast(message,undo){
    let bar=$('ch24-pocket-toast');if(!bar){bar=document.createElement('div');bar.id='ch24-pocket-toast';bar.className='ch24-pocket-toast';document.body.append(bar);}
    clearTimeout(snackbarTimer);bar.replaceChildren(document.createTextNode(message));
    if(undo)bar.append(button('Undo',()=>{undo();bar.hidden=true;},'ch24-toast-undo'));
    bar.hidden=false;snackbarTimer=setTimeout(()=>{bar.hidden=true;},4500);
  }
  function closeSheet(){if(state.sheet?.open)state.sheet.close();}
  function sheet(title,body,extraClass=''){
    if(!state.sheet){const dlg=document.createElement('dialog');dlg.id='ch24-mobile-sheet';dlg.className='ch24-mobile-sheet';document.body.append(dlg);state.sheet=dlg;}
    const dlg=state.sheet;dlg.className='ch24-mobile-sheet '+extraClass;
    dlg.replaceChildren();
    const head=document.createElement('div');head.className='ch24-sheet-head';
    const grab=document.createElement('div');grab.className='ch24-sheet-grab';grab.setAttribute('aria-hidden','true');
    const top=document.createElement('div');top.className='ch24-sheet-titlebar';
    const h=document.createElement('h2');h.textContent=title;
    const close=button('×',closeSheet,'ch24-sheet-close');close.setAttribute('aria-label','Close');top.append(h,close);head.append(grab,top);
    dlg.append(head,body);
    if(!dlg.open)dlg.showModal();
    return dlg;
  }
  function openActivity(b,d){
    const box=document.createElement('div');box.className='ch24-sheet-content';
    const info=document.createElement('p');info.className='ch24-sheet-summary';info.textContent=`${displayDate(d,{weekday:'short',month:'short',day:'numeric'})} · ${b.start}–${end(b)} · ${fmt(b.minutes)}`;box.append(info);
    const status=W.blockStatus(b);
    const main=document.createElement('div');main.className='ch24-sheet-binary';
    for(const [s,label,cls] of [['done','✓ Complete','ch24-choice-done'],['missed','✕ Missed','ch24-choice-missed']]){
      const choice=button(label,()=>{
        const previous=b.status||'planned';try{
          W.setBlockStatus(d,b.id,s);closeSheet();refresh();toast(s==='done'?'Marked complete':'Marked missed',()=>{W.setBlockStatus(d,b.id,previous);refresh();});
        }catch(e){toast(e.message||'Could not save');}
      },`ch24-choice ${cls}`);
      if(status===s)choice.setAttribute('aria-pressed','true');main.append(choice);
    }
    box.append(main);
    const tools=document.createElement('div');tools.className='ch24-sheet-tools';
    tools.append(button('Edit',()=>{closeSheet();if(document.body.classList.contains('page-today'))location.href=`index.html?week=${encodeURIComponent(d)}&mobileDay=${encodeURIComponent(d)}&openBlock=${encodeURIComponent(b.id)}`;else window.P30WeekUI?.openBlock(b);}),button('Duplicate',()=>{
      closeSheet();if(document.body.classList.contains('page-today'))location.href=`index.html?week=${encodeURIComponent(d)}&mobileDay=${encodeURIComponent(d)}&duplicateBlock=${encodeURIComponent(b.id)}`;else window.P30WeekUI?.openDuplicate(b);
    }));
    // Using the existing focus link keeps completed Focus work associated with the original block.
    const focus=document.createElement('a');focus.href=`focus.html?interest=${encodeURIComponent(b.interestId)}&block=${encodeURIComponent(b.id)}`;focus.textContent='Start Focus';tools.append(focus);
    box.append(tools);
    sheet(b.title,box);
  }
  function dayData(day){
    const items=W.dayEntries(day).blocks.filter(b=>b.type==='fixed').sort((a,b)=>(W.timeMinutes(a.start)||0)-(W.timeMinutes(b.start)||0));
    const total=items.reduce((sum,b)=>sum+b.minutes,0),done=items.filter(b=>W.blockStatus(b)==='done').length;
    return {items,total,done};
  }
  function renderToday(){
    const root=$('ch24-today-agenda');if(!root||!W)return;
    const day=today().date,{items,total,done}=dayData(day),now=today().minutes;
    const next=items.find(b=>W.blockStatus(b)==='planned'&&((W.timeMinutes(b.start)||0)+b.minutes)>now);
    const heading=root.querySelector('.ch24-today-brief');
    heading.textContent=items.length?`${items.length} scheduled · ${fmt(total)} · ${done} complete`:'No scheduled blocks today';
    const list=root.querySelector('.ch24-today-list');list.replaceChildren();
    if(!items.length){const empty=document.createElement('div');empty.className='ch24-empty-card';empty.innerHTML='<strong>A little space today.</strong><span>Add a block when you have something planned.</span>';list.append(empty);}
    else{
      const label=document.createElement('p');label.className='ch24-section-label';label.textContent=next?'Up next':'Your schedule';list.append(label);
      // Keep the nearest activity at the top; everything else stays ordered.
      if(next){const card=makeCard(next,day);card.classList.add('ch24-up-next');list.append(card);}
      if(items.length>(next?1:0)){
        const other=document.createElement('p');other.className='ch24-section-label';other.textContent=next?'Other activities':'Activities';list.append(other);
        for(const b of items.filter(x=>x!==next))list.append(makeCard(b,day));
      }
    }
  }
  function initToday(){
    const main=document.querySelector('.p30-today-main'),workspace=main?.querySelector('.p30-workspace');if(!main||!workspace)return;
    const agenda=document.createElement('section');agenda.id='ch24-today-agenda';agenda.className='ch24-pocket-surface';
    agenda.innerHTML='<div class="ch24-pocket-head"><div><span class="ch24-kicker">YOUR DAY</span><h2>Scheduled for today</h2><p class="ch24-today-brief"></p></div><a class="ch24-pocket-small-link" href="index.html?mobile=day">Plan ›</a></div><div class="ch24-today-list"></div><a class="ch24-today-add" href="index.html?quick=1">+ Add a block</a>';
    workspace.before(agenda);
    renderToday();
  }
  function initCalendar(){
    const main=document.querySelector('.p30-calendar-main');if(!main)return;
    const query=new URLSearchParams(location.search),qd=query.get('mobileDay')||query.get('week');
    if(/^\d{4}-\d{2}-\d{2}$/.test(qd||''))state.day=qd;
    const wrap=document.createElement('section');wrap.id='ch24-mobile-planner';wrap.className='ch24-mobile-planner';
    wrap.innerHTML=`<div class="ch24-mobile-hero"><div><span class="ch24-kicker">YOUR SPACE · YOUR TIME</span><h1>Coming Time<span>.</span></h1></div><button type="button" id="ch24-open-tools" class="ch24-plain-icon" aria-label="Planner tools">☷<small>Tools</small></button></div><div class="ch24-mode-switch" role="group" aria-label="Calendar view"><button type="button" data-ch24-mode="day">Day</button><button type="button" data-ch24-mode="week">Week</button><button type="button" data-ch24-mode="month">Month</button></div><div class="ch24-day-pane"><div class="ch24-date-bar"><button type="button" data-ch24-day-nav="-1" aria-label="Previous day">‹</button><div><strong id="ch24-date-title"></strong><span id="ch24-date-subtitle"></span></div><button type="button" data-ch24-day-nav="1" aria-label="Next day">›</button></div><div id="ch24-day-strip" class="ch24-day-strip"></div><div id="ch24-day-summary" class="ch24-day-summary"></div><div id="ch24-mobile-agenda" class="ch24-mobile-agenda"></div></div><div class="ch24-week-pane"><div class="ch24-week-top"><div><span class="ch24-kicker">WEEKLY VIEW</span><h2 id="ch24-week-range"></h2></div><div class="ch24-week-arrows"><button type="button" data-ch24-week-nav="-1" aria-label="Previous week">‹</button><button type="button" data-ch24-week-nav="1" aria-label="Next week">›</button></div></div><div id="ch24-week-cards" class="ch24-week-cards"></div></div><button type="button" id="ch24-quick-add" class="ch24-quick-add">+ Add block</button>`;
    main.querySelector('.p30-calendar-hero').before(wrap);
    const dim=document.createElement('button');dim.id='ch24-tools-backdrop';dim.type='button';dim.className='ch24-tools-backdrop';dim.setAttribute('aria-label','Close planner tools');dim.addEventListener('click',closeTools);document.querySelector('.page').append(dim);
    const tools=document.createElement('div');tools.className='ch24-mobile-tools-top';tools.innerHTML='<span>Planner tools</span><button type="button" id="ch24-tools-close" aria-label="Close planner tools">×</button>';
    document.querySelector('.p30-calendar-sidebar')?.prepend(tools);
    $('ch24-tools-close').addEventListener('click',closeTools);
    $('ch24-open-tools').addEventListener('click',()=>openTools());
    wrap.querySelectorAll('[data-ch24-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.ch24Mode)));
    wrap.querySelectorAll('[data-ch24-day-nav]').forEach(b=>b.addEventListener('click',()=>moveDay(Number(b.dataset.ch24DayNav))));
    wrap.querySelectorAll('[data-ch24-week-nav]').forEach(b=>b.addEventListener('click',()=>moveDay(Number(b.dataset.ch24WeekNav)*7)));
    $('ch24-quick-add').addEventListener('click',openQuickAdd);
    // Swipe the day view horizontally to move between dates. Vertical page scrolling remains normal.
    const surface=wrap.querySelector('.ch24-day-pane');let x=0,y=0;
    surface.addEventListener('touchstart',e=>{if(e.touches.length!==1)return;x=e.touches[0].clientX;y=e.touches[0].clientY;},{passive:true});
    surface.addEventListener('touchend',e=>{if(!x||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;x=0;if(Math.abs(dx)>75&&Math.abs(dx)>Math.abs(dy)*1.4)moveDay(dx<0?1:-1);},{passive:true});
    if(mobile.matches){window.P30WeekUI?.showWeek(state.day);setMode(query.get('mobile')==='month'?'month':query.get('mobile')==='week'?'week':'day');}
    if(query.get('quick')==='1')setTimeout(openQuickAdd,0);
    const openId=query.get('openBlock'),duplicateId=query.get('duplicateBlock');
    if(openId||duplicateId){
      const b=W.getWeek(state.day).blocks.find(x=>x.id===(openId||duplicateId));
      if(b)setTimeout(()=>{
        if(duplicateId)window.P30WeekUI?.openDuplicate(b);
        else window.P30WeekUI?.openBlock(b);
      },100);
    }
  }
  function openTools(panel='plan'){
    if(!mobile.matches)return;
    document.body.classList.add('ch24-tools-open');state.tools=true;
    window.P30WeekUI?.showWeek(state.day);window.P30WeekUI?.activePanel(panel);
  }
  function closeTools(){document.body.classList.remove('ch24-tools-open');state.tools=false;}
  function setMode(mode){
    if(!['day','week','month'].includes(mode))return;
    state.mode=mode;
    document.body.classList.remove('ch24-mode-day','ch24-mode-week','ch24-mode-month');document.body.classList.add(`ch24-mode-${mode}`);
    document.querySelectorAll('[data-ch24-mode]').forEach(b=>{b.classList.toggle('is-selected',b.dataset.ch24Mode===mode);b.setAttribute('aria-pressed',String(b.dataset.ch24Mode===mode));});
    if(mode==='month')document.getElementById('p30-view-month')?.click();
    else window.P30WeekUI?.showWeek(state.day);
    refresh();
  }
  function moveDay(delta){state.day=W.addDays(state.day,delta);if(state.mode!=='month')window.P30WeekUI?.showWeek(state.day);refresh();}
  function renderDayStrip(){
    const strip=$('ch24-day-strip');if(!strip)return;
    strip.replaceChildren();for(const d of W.days(state.day)){
      const item=dayData(d),b=button('',()=>{state.day=d;window.P30WeekUI?.showWeek(d);refresh();},'ch24-day-pill');
      b.setAttribute('aria-label',`${displayDate(d)}, ${item.items.length} scheduled activities`);
      if(d===state.day)b.classList.add('is-selected');if(d===today().date)b.classList.add('is-today');
      b.innerHTML=`<span>${displayDate(d,{weekday:'short'})}</span><strong>${Number(d.slice(8))}</strong><i aria-hidden="true" class="${item.items.length?'has-blocks':''}"></i>`;
      strip.append(b);
    }
  }
  function renderCalendarDay(){
    if(!$('ch24-mobile-planner'))return;
    $('ch24-date-title').textContent=displayDate(state.day);
    $('ch24-date-subtitle').textContent=state.day===today().date?'Today':`${displayDate(W.days(state.day)[0],{month:'short',day:'numeric'})} – ${displayDate(W.days(state.day)[6],{month:'short',day:'numeric'})}`;
    renderDayStrip();
    const {items,total,done}=dayData(state.day),sum=$('ch24-day-summary'),agenda=$('ch24-mobile-agenda');
    sum.replaceChildren();agenda.replaceChildren();
    for(const [label,val] of [['Scheduled',fmt(total)],['Activities',String(items.length)],['Completed',String(done)]]){
      const stat=document.createElement('div');stat.className='ch24-day-stat';stat.innerHTML=`<span>${label}</span><strong>${esc(val)}</strong>`;sum.append(stat);
    }
    const label=document.createElement('p');label.className='ch24-section-label';label.textContent=items.length?'Your timeline':'YOUR TIMELINE';agenda.append(label);
    if(items.length){for(const b of items)agenda.append(makeCard(b,state.day));}
    else{
      const empty=document.createElement('div');empty.className='ch24-empty-card';empty.innerHTML='<strong>Nothing planned yet.</strong><span>A free day, unless you want to add something.</span>';agenda.append(empty);
    }
    const flex=W.getWeek(state.day).blocks.filter(b=>b.type==='flex');
    if(flex.length){
      const flexTitle=document.createElement('p');flexTitle.className='ch24-section-label';flexTitle.textContent='Flexible this week';agenda.append(flexTitle);
      for(const b of flex){const item=button(`${b.title} · ${fmt(b.minutes)}`,()=>{closeTools();window.P30WeekUI?.openBlockActions(b);},'ch24-flex-link');agenda.append(item);}
    }
  }
  function renderWeek(){
    const el=$('ch24-week-cards');if(!el)return;const days=W.days(state.day);
    $('ch24-week-range').textContent=`${displayDate(days[0],{month:'short',day:'numeric'})} – ${displayDate(days[6],{month:'short',day:'numeric'})}`;
    const summary=W.capacitySnapshot(state.day);el.replaceChildren();
    for(const [i,d] of days.entries()){
      const {items,total,done}=dayData(d),cap=summary.perDay[i];
      const buttonEl=document.createElement('button');buttonEl.type='button';buttonEl.className='ch24-week-day-card';
      if(d===today().date)buttonEl.classList.add('is-today');
      buttonEl.innerHTML=`<span class="ch24-week-date"><strong>${displayDate(d,{weekday:'short'})}</strong><em>${d.slice(8)}</em></span><span class="ch24-week-info"><strong>${fmt(total)} planned</strong><small>${items.length} block${items.length===1?'':'s'} · ${done} complete</small></span>${summary.configured?`<span class="ch24-week-room">${fmt(Math.max(0,cap.availableMinutes-cap.scheduledMinutes))} free</span>`:''}<span class="ch24-week-arrow">›</span>`;
      buttonEl.addEventListener('click',()=>{state.day=d;setMode('day');});el.append(buttonEl);
    }
    const hint=document.createElement('button');hint.type='button';hint.className='ch24-manage-link';hint.textContent='Interests · Templates · Weekly balance ›';hint.addEventListener('click',()=>openTools('areas'));el.append(hint);
  }
  function refresh(){
    if(!mobile.matches||!W)return;
    renderToday();
    if($('ch24-mobile-planner')){renderCalendarDay();renderWeek();}
  }
  function openQuickAdd(){
    if(!mobile.matches||!W)return;
    const interests=W.interests().filter(a=>a.active!==false);
    if(!interests.length){
      const wrap=document.createElement('div');wrap.className='ch24-sheet-content';
      const p=document.createElement('p');p.className='ch24-sheet-summary';p.textContent='Start with one interest. Then you can schedule activities in seconds.';wrap.append(p);
      wrap.append(button('Add an interest',()=>{closeSheet();openTools('areas');$('p30-add-interest')?.click();},'ch24-primary-action'));
      sheet('First, an interest',wrap);return;
    }
    const prev=localStorage.getItem('ch24_mobile_last_interest_v1');
    const defaultArea=interests.find(a=>a.id===prev)||interests[0];
    const day=state.day,minute=today().minutes;
    let start=day===today().date?Math.ceil(Math.max(360,minute)/30)*30:540;
    if(start>1320)start=540;
    const collision=W.getWeek(day).blocks.some(b=>b.type==='fixed'&&b.date===day&&W.timeMinutes(b.start)<start+60&&start<W.timeMinutes(b.start)+b.minutes);
    if(collision){const suggestion=W.bestSlot(day,60,[dayOf(day)]);if(suggestion?.date===day&&suggestion?.start)start=W.timeMinutes(suggestion.start);}
    const container=document.createElement('form');container.className='ch24-quick-form';container.noValidate=true;
    container.innerHTML=`<p class="ch24-sheet-summary">${esc(displayDate(day))}</p><label for="ch24-quick-interest">Interest</label><select id="ch24-quick-interest" name="interest" required>${interests.map(a=>`<option value="${esc(a.id)}" ${a.id===defaultArea.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select><label for="ch24-quick-title">Activity</label><input id="ch24-quick-title" name="title" maxlength="90" required value="${esc(defaultArea.name)}" placeholder="What will you do?"><div class="ch24-quick-two"><div><label for="ch24-quick-date">Day</label><input id="ch24-quick-date" type="date" name="day" required value="${day}"></div><div><label for="ch24-quick-time">Starts</label><input id="ch24-quick-time" type="time" name="start" required step="900" value="${pad(Math.floor(start/60))}:${pad(start%60)}"></div></div><label>Duration</label><div class="ch24-duration-pills" role="group" aria-label="Duration"><button type="button" data-ch24-minutes="30">30m</button><button type="button" data-ch24-minutes="60" class="is-selected">1h</button><button type="button" data-ch24-minutes="90">1h 30m</button><button type="button" data-ch24-minutes="120">2h</button></div><div class="ch24-custom-duration"><label for="ch24-quick-minutes">Minutes</label><input id="ch24-quick-minutes" name="minutes" type="number" min="15" max="720" step="15" value="60" required></div><p class="ch24-quick-error" role="alert" hidden></p><button type="submit" class="ch24-primary-action">Save block</button><button type="button" class="ch24-secondary-action" id="ch24-advanced-block">More options</button>`;
    const areaSelect=container.querySelector('#ch24-quick-interest'),title=container.querySelector('#ch24-quick-title'),duration=container.querySelector('#ch24-quick-minutes');
    areaSelect.addEventListener('change',()=>{if(!title.value.trim()||interests.some(a=>a.name===title.value.trim()))title.value=interests.find(a=>a.id===areaSelect.value)?.name||'';});
    container.querySelectorAll('[data-ch24-minutes]').forEach(b=>b.addEventListener('click',()=>{duration.value=b.dataset.ch24Minutes;container.querySelectorAll('[data-ch24-minutes]').forEach(x=>x.classList.toggle('is-selected',x===b));}));
    duration.addEventListener('input',()=>container.querySelectorAll('[data-ch24-minutes]').forEach(x=>x.classList.toggle('is-selected',Number(x.dataset.ch24Minutes)===Number(duration.value))));
    container.querySelector('#ch24-advanced-block').addEventListener('click',()=>{const chosen=container.querySelector('#ch24-quick-date').value;state.day=chosen;closeSheet();window.P30WeekUI?.showWeek(chosen);window.P30WeekUI?.openBlock(null,{type:'fixed',date:chosen,start:container.querySelector('#ch24-quick-time').value,minutes:Number(duration.value),interestId:areaSelect.value,title:title.value});});
    container.addEventListener('submit',e=>{
      e.preventDefault();const fd=new FormData(container),target=String(fd.get('day')),minutes=Number(fd.get('minutes'));
      const err=container.querySelector('.ch24-quick-error');err.hidden=true;
      try{
        if(!/^\d{4}-\d{2}-\d{2}$/.test(target))throw Error('Choose a date.');
        // Pick the requested week's saved record; never use the current week implicitly.
        W.saveBlock(target,{type:'fixed',date:target,title:fd.get('title'),interestId:fd.get('interest'),start:fd.get('start'),minutes});
        localStorage.setItem('ch24_mobile_last_interest_v1',String(fd.get('interest')));
        state.day=target;closeSheet();window.P30WeekUI?.showWeek(target);setMode('day');toast('Block added');
      }catch(error){err.textContent=error.message||'Could not save this block.';err.hidden=false;}
    });
    sheet('Add a block',container,'ch24-quick-add-sheet');
  }
  function initNav(){
    const page=location.pathname.split('/').pop()||'index.html';
    const nav=document.createElement('nav');nav.className='ch24-bottom-nav';nav.setAttribute('aria-label','Mobile navigation');
    const glyphs={today:'◉',plan:'▦',focus:'◷',notes:'▤',more:'☷'};
    const entries=[['Today','today.html','today'],['Plan','index.html?mobile=day','plan'],['Focus','focus.html','focus'],['Notes','notes.html','notes']];
    for(const [label,url,key] of entries){const a=document.createElement('a');a.href=url;a.className='ch24-nav-item';a.innerHTML=`<span class="ch24-nav-glyph" aria-hidden="true">${glyphs[key]}</span><span>${label}</span>`;
      if((page==='index.html'&&key==='plan')||(page===`${key}.html`&&key!=='plan')){a.classList.add('is-current');a.setAttribute('aria-current','page');}nav.append(a);
    }
    const more=button('',()=>{}, 'ch24-nav-item');more.innerHTML=`<span class="ch24-nav-glyph" aria-hidden="true">${glyphs.more}</span><span>More</span>`;more.setAttribute('aria-label','More pages');nav.append(more);
    document.body.append(nav);
    const moreDlg=document.createElement('dialog');moreDlg.className='ch24-more-sheet';moreDlg.innerHTML='<div class="ch24-sheet-grab" aria-hidden="true"></div><div class="ch24-more-title">More in Chapter24<button type="button" aria-label="Close">×</button></div><a href="analytics.html">▥ <span>Analytics</span> ›</a><a href="analytics.html?tab=growth">↗ <span>Potential Growth</span> ›</a><a href="chapter.html">◈ <span>Chapter</span> ›</a>';
    moreDlg.querySelector('button').addEventListener('click',()=>moreDlg.close());
    more.addEventListener('click',()=>moreDlg.showModal());document.body.append(moreDlg);
    document.addEventListener('focusin',e=>{if(e.target.matches('input, textarea, select,[contenteditable="true"]'))document.body.classList.add('ch24-input-focused');});
    document.addEventListener('focusout',()=>setTimeout(()=>{if(!document.activeElement?.matches('input, textarea, select,[contenteditable="true"]'))document.body.classList.remove('ch24-input-focused');},90));
    if(['analytics.html','chapter.html'].includes(page))more.classList.add('is-current');
    if(page==='analytics.html'&&new URLSearchParams(location.search).get('tab')==='growth'){
      const change=()=>{document.querySelector('.p30-analytics-tabs button:last-child')?.click();};
      change();
    }
  }
  function start(){
    const page=location.pathname.split('/').pop()||'index.html';
    if(mobile.matches&&page==='index.html'&&!location.search&&matchMedia('(display-mode:standalone)').matches){location.replace('today.html');return;}
    initNav();if(!W)return;
    if(document.body.classList.contains('page-today'))initToday();
    if(document.body.classList.contains('page-calendar')&&!document.body.classList.contains('page-today')&&!document.body.classList.contains('page-focus')&&!document.body.classList.contains('page-notes'))initCalendar();
    document.addEventListener('click',event=>{const open=event.target.closest('[data-ch24-mobile-day]');if(open&&mobile.matches&&$('ch24-mobile-planner')){state.day=open.dataset.ch24MobileDay;setMode('day');}});
    window.addEventListener('ch24:week-render',refresh);
    window.addEventListener('p30:week-changed',refresh);
    window.addEventListener('storage',e=>{if(e.key?.startsWith('p30_week_'))refresh();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
    mobile.addEventListener('change',()=>{if(mobile.matches&&$('ch24-mobile-planner'))setMode(state.mode);else if(!mobile.matches){document.body.classList.remove('ch24-mode-day','ch24-mode-week','ch24-mode-month','ch24-tools-open');}});
    refresh();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
