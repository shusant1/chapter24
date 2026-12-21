/* Project30's own select and time menus, avoiding OS-styled native popups.
   Values and change/input events remain normal HTML controls for existing code. */
(() => {
  'use strict';
  const TARGET = '#p30-week-dialog select, #p30-week-unassigned select, body.page-focus select, body.page-today .p30-form select';
  const TIME_TARGET = '#p30-week-dialog input[type="time"]';
  const pad = n => String(n).padStart(2, '0');
  const hourString = (h,m) => `${pad(h)}:${pad(m)}`;
  const menuOpen = wrapper => wrapper.classList.contains('is-open');
  let opened = null;
  function close(restore = false) {
    if (!opened) return;
    const current = opened;
    opened = null;
    current.classList.remove('is-open');
    const menu = current.querySelector('.p30-ui-popover');
    const button = current.querySelector('.p30-ui-trigger');
    if (menu) menu.hidden = true;
    if (button) button.setAttribute('aria-expanded', 'false');
    if (restore && button) button.focus({preventScroll: true});
  }
  function show(wrapper, menu, trigger) {
    if (opened && opened !== wrapper) close();
    opened = wrapper;
    menu.hidden = false;
    wrapper.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    menu.classList.remove('is-above');
    const bounds = trigger.getBoundingClientRect();
    const available = Math.min(window.innerHeight, wrapper.closest('dialog')?.getBoundingClientRect().bottom ?? window.innerHeight);
    if (available - bounds.bottom < Math.min(240,menu.scrollHeight) && bounds.top > 220) menu.classList.add('is-above');
  }
  function enhanceSelect(select) {
    if (select.dataset.p30Styled) return;
    select.dataset.p30Styled = '1';
    const wrapper = document.createElement('div');wrapper.className = 'p30-ui-select';
    select.before(wrapper);wrapper.append(select);
    select.classList.add('p30-ui-native');select.tabIndex = -1;
    const trigger = document.createElement('button');trigger.type = 'button';trigger.className = 'p30-ui-trigger';
    trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
    const nearbyLabel = wrapper.parentElement?.querySelector(':scope > span');
    trigger.setAttribute('aria-label', nearbyLabel?.textContent?.trim() || select.getAttribute('aria-label') || 'Choose option');
    const value = document.createElement('span');value.className = 'p30-ui-value';trigger.append(value);
    const chevron = document.createElement('span');chevron.className = 'p30-ui-chevron';chevron.setAttribute('aria-hidden','true');chevron.textContent = '⌄';trigger.append(chevron);
    const menu = document.createElement('div');menu.className = 'p30-ui-popover p30-ui-options';menu.setAttribute('role','listbox');menu.hidden = true;
    wrapper.append(trigger,menu);
    const sync = () => {value.textContent = select.selectedOptions[0]?.textContent?.trim() || select.options[0]?.textContent?.trim() || 'Select';};
    const build = () => {
      menu.replaceChildren();
      for (const option of select.options) {
        const item = document.createElement('button');item.type='button';item.className='p30-ui-option';item.textContent=option.textContent;
        item.setAttribute('role','option');item.setAttribute('aria-selected', String(option.value===select.value));
        if (option.disabled) item.disabled=true;
        if (option.value === select.value) item.classList.add('is-selected');
        item.addEventListener('click', () => {
          select.value = option.value;
          select.dispatchEvent(new Event('input',{bubbles:true}));
          select.dispatchEvent(new Event('change',{bubbles:true}));
          sync();close(true);
        });
        menu.append(item);
      }
    };
    trigger.addEventListener('click', () => {if (menuOpen(wrapper)){close();return;}sync();build();show(wrapper,menu,trigger);});
    trigger.addEventListener('keydown', e => {if(['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){e.preventDefault();if(!menuOpen(wrapper)){sync();build();show(wrapper,menu,trigger);}const opts=[...menu.querySelectorAll('button:not(:disabled)')];(opts.find(x=>x.classList.contains('is-selected'))||opts[0])?.focus();}});
    menu.addEventListener('keydown',e=>{
      const opts=[...menu.querySelectorAll('button:not(:disabled)')];const i=opts.indexOf(document.activeElement);
      if(e.key==='Escape'){e.preventDefault();close(true);}
      else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();opts[(i+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length]?.focus();}
      else if(e.key==='Home'){e.preventDefault();opts[0]?.focus();}
      else if(e.key==='End'){e.preventDefault();opts.at(-1)?.focus();}
    });
    select.addEventListener('change', sync);
    const observer=new MutationObserver(sync);
    observer.observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['selected','disabled']});
    sync();
  }
  function enhanceTime(input) {
    if (input.dataset.p30Styled) return;
    input.dataset.p30Styled='1';
    // Use an ordinary text field so the browser cannot open its unstyleable native clock.
    input.type='text';input.inputMode='numeric';input.maxLength=5;input.autocomplete='off';
    const isEnd = input.name==='end';
    input.pattern = isEnd ? '(?:[01][0-9]|2[0-3]):[0-5][0-9]|24:00' : '(?:[01][0-9]|2[0-3]):[0-5][0-9]';
    input.placeholder = 'HH:MM';
    const wrap=document.createElement('div');wrap.className='p30-ui-time';input.before(wrap);wrap.append(input);
    const trigger=document.createElement('button');trigger.type='button';trigger.className='p30-ui-trigger p30-ui-clock';
    trigger.setAttribute('aria-label','Choose '+(isEnd?'end':'start')+' time');trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
    trigger.textContent='◷';
    const menu=document.createElement('div');menu.className='p30-ui-popover p30-ui-clockmenu';menu.hidden=true;
    wrap.append(trigger,menu);
    const fixed = Boolean(input.closest('.p30-week-fixed-fields'));
    const minHour = fixed ? 6 : 0;
    function build() {
      menu.replaceChildren();
      const match=/^(\d{2}):(\d{2})$/.exec(input.value);
      let hour=match?Number(match[1]):9,minute=match?Number(match[2]):0;
      const makeGroup=(label,values,onPick,selected) => {
        const col=document.createElement('div');col.className='p30-ui-time-column';
        const caption=document.createElement('div');caption.className='p30-ui-time-caption';caption.textContent=label;col.append(caption);
        const list=document.createElement('div');list.className='p30-ui-time-list';
        for(const num of values){const btn=document.createElement('button');btn.type='button';btn.textContent=pad(num);btn.className='p30-ui-time-choice';
          if(num===selected)btn.classList.add('is-selected');
          btn.addEventListener('click',()=>onPick(num));list.append(btn);
        }
        col.append(list);menu.append(col);
        const selectedButton=list.querySelector('.is-selected');if(selectedButton)requestAnimationFrame(()=>{if(menuOpen(wrap))selectedButton.scrollIntoView({block:'center'});});
      };
      const choose=(h,m,done)=>{
        if(h===24)m=0;
        input.value=hourString(h,m);
        input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
        if(done){close(true);} else {build();}
      };
      makeGroup('Hour',Array.from({length:24-minHour+(isEnd?1:0)},(_,i)=>i+minHour),v=>choose(v,minute,false),hour);
      makeGroup('Minute',[0,15,30,45],v=>choose(hour,v,true),minute);
    }
    trigger.addEventListener('click',()=>{if(menuOpen(wrap)){close();return;}build();show(wrap,menu,trigger);});
    input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();build();show(wrap,menu,trigger);}});
    menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true);}});
  }
  function enhance(root=document) {
    if(root.matches?.('select') && root.matches(TARGET))enhanceSelect(root);
    if(root.matches?.('input[type="time"]') && root.matches(TIME_TARGET))enhanceTime(root);
    root.querySelectorAll?.(TARGET).forEach(enhanceSelect);
    root.querySelectorAll?.(TIME_TARGET).forEach(enhanceTime);
  }
  function init() {
    enhance();
    let queued=false;
    new MutationObserver(records=>{
      if(!records.some(r=>r.addedNodes.length && !r.target.closest?.('.p30-ui-popover')))return;
      if(queued)return;queued=true;
      queueMicrotask(()=>{queued=false;enhance();});
    }).observe(document.body,{childList:true,subtree:true});
    document.addEventListener('pointerdown',e=>{if(opened && !opened.contains(e.target))close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){e.preventDefault();e.stopPropagation();close(true);}},true);
    window.P30Controls={enhance};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
