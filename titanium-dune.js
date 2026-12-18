/* PROJECT 30 — TITANIUM DUNE
 * Calendar-only interaction layer. No external dependencies.
 * Uses the existing project30_origin_paused motion preference.
 */
(() => {
  'use strict';
  const root = document.body;
  const layers = [...document.querySelectorAll('[data-depth]')];
  const light = document.querySelector('.dune-pointer-light');
  const cards = [...document.querySelectorAll('.tactile-card')];
  const toggle = document.querySelector('#motion-toggle');
  const label = document.querySelector('#motion-label');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  let paused = false;
  try { paused = localStorage.getItem('project30_origin_paused') === '1'; } catch (_) {}

  const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
  let width = Math.max(1,innerWidth), height = Math.max(1,innerHeight);
  let targetX=0,targetY=0, currentX=0,currentY=0;
  let lightX=width/2,lightY=height/2,targetLightX=lightX,targetLightY=lightY;
  let frame=0,last=0;
  const allowed=()=>!paused&&!reduce.matches&&!document.hidden;

  function updateToggle() {
    const still=paused||reduce.matches;
    root.classList.toggle('is-still',still);
    toggle.disabled=reduce.matches;
    toggle.setAttribute('aria-pressed',String(still));
    toggle.setAttribute('aria-label',still?'Resume ambient animations':'Pause ambient animations');
    toggle.title=still?'Resume ambient animations':'Pause ambient animations';
    label.textContent=still?'Motion off':'Motion on';
  }
  function render(timestamp) {
    frame=0;
    if(!allowed())return;
    const dt=clamp(timestamp-last,0,42)||16;
    last=timestamp;
    const smooth=1-Math.pow(.85,dt/16.7);
    currentX+=(targetX-currentX)*smooth;
    currentY+=(targetY-currentY)*smooth;
    lightX+=(targetLightX-lightX)*smooth*.55;
    lightY+=(targetLightY-lightY)*smooth*.55;
    if(fine.matches) {
      for(const layer of layers) {
        const depth=Number(layer.dataset.depth)||0;
        layer.style.transform=`translate3d(${(-currentX*28*depth).toFixed(2)}px,${(-currentY*28*depth).toFixed(2)}px,0)`;
      }
    }
    light.style.transform=`translate3d(${(lightX-275).toFixed(2)}px,${(lightY-275).toFixed(2)}px,0)`;
    frame=requestAnimationFrame(render);
  }
  function reset() {
    if(frame){cancelAnimationFrame(frame);frame=0;}
    if(!allowed()) {
      targetX=targetY=currentX=currentY=0;
      layers.forEach(layer=>layer.style.transform='');
      light.style.transform=`translate3d(${Math.round(width/2-275)}px,${Math.round(height/2-275)}px,0)`;
      cards.forEach(card=>{card.style.transform='';card.style.setProperty('--shine-x','50%');card.style.setProperty('--shine-y','0%');});
      return;
    }
    last=0;frame=requestAnimationFrame(render);
  }
  toggle.addEventListener('click',()=>{
    if(reduce.matches)return;
    paused=!paused;
    try{localStorage.setItem('project30_origin_paused',paused?'1':'0');}catch(_){}
    updateToggle();reset();
  });
  if(typeof reduce.addEventListener==='function')reduce.addEventListener('change',()=>{updateToggle();reset();});
  document.addEventListener('visibilitychange',reset);
  window.addEventListener('resize',()=>{
    width=Math.max(1,innerWidth);height=Math.max(1,innerHeight);
    targetLightX=lightX=width/2;targetLightY=lightY=height/2;
    reset();
  },{passive:true});
  window.addEventListener('blur',()=>{targetX=targetY=0;});
  window.addEventListener('pointermove',event=>{
    if(!fine.matches||!allowed())return;
    targetX=clamp((event.clientX/width-.5)*2,-1,1);
    targetY=clamp((event.clientY/height-.5)*2,-1,1);
    targetLightX=event.clientX;targetLightY=event.clientY;
  },{passive:true});
  if(fine.matches&&!reduce.matches){
    cards.forEach(card=>{
      card.addEventListener('pointermove',event=>{
        if(!allowed())return;
        const r=card.getBoundingClientRect();
        const x=clamp((event.clientX-r.left)/r.width,0,1);
        const y=clamp((event.clientY-r.top)/r.height,0,1);
        card.style.setProperty('--shine-x',(x*100).toFixed(1)+'%');
        card.style.setProperty('--shine-y',(y*100).toFixed(1)+'%');
        card.style.transform=`perspective(1200px) rotateX(${((.5-y)*2.0).toFixed(2)}deg) rotateY(${((x-.5)*2.0).toFixed(2)}deg) translateZ(1px)`;
      },{passive:true});
      card.addEventListener('pointerleave',()=>{
        card.style.transform='';card.style.setProperty('--shine-x','50%');card.style.setProperty('--shine-y','0%');
      });
    });
  }
  // The existing calendar calls this after updating a date. Keep its API stable.
  window.P30Origin={
    pulse(cell,event){
      if(reduce.matches||paused)return;
      const r=cell.getBoundingClientRect();
      const ripple=document.createElement('span');
      ripple.className='click-ripple';
      const hasCoords=event&&event.detail!==0;
      ripple.style.left=(hasCoords?event.clientX-r.left:r.width/2)+'px';
      ripple.style.top=(hasCoords?event.clientY-r.top:r.height/2)+'px';
      cell.append(ripple);
      ripple.addEventListener('animationend',()=>ripple.remove(),{once:true});
      setTimeout(()=>ripple.remove(),650);
      cell.classList.remove('just-clicked');void cell.offsetWidth;
      cell.classList.add('just-clicked');
      setTimeout(()=>cell.classList.remove('just-clicked'),350);
    }
  };
  // Keep selected-month Analytics links and normal browser navigation intact.
  document.querySelectorAll('.page-nav .nav-link:not(.active)').forEach(link=>{
    link.addEventListener('click',event=>{
      if(reduce.matches||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
      event.preventDefault();
      const destination=link.href;
      root.classList.add('leaving-origin');
      setTimeout(()=>location.assign(destination),270);
    });
  });
  updateToggle();reset();
})();
