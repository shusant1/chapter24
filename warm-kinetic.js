/* Project 30 — Warm Kinetic Blur / Analytics only.
   Motion uses frame-rate independent damped interpolation and respects reduced motion. */
(() => {
  'use strict';
  const scene = document.querySelector('.blur-environment');
  if (!scene) return;
  const layers = [...scene.querySelectorAll('.blur-layer')];
  const cards = [...document.querySelectorAll('.metric-card')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paused = reduced;
  let targetX=0,targetY=0,x=0,y=0,lastTime=0,frame=0;
  const depth=[1,.65,-.82,-.42,.36];
  function tick(time) {
    frame=0;
    if (paused || document.hidden) return;
    const delta = lastTime ? Math.min(50,time-lastTime) : 16;
    lastTime=time;
    const blend=1-Math.exp(-delta/180);
    x+=(targetX-x)*blend;y+=(targetY-y)*blend;
    layers.forEach((layer,i)=>{
      layer.style.setProperty('--dx',(x*depth[i]).toFixed(2)+'px');
      layer.style.setProperty('--dy',(y*depth[i]).toFixed(2)+'px');
    });
    scene.style.setProperty('--silk-x',(x*-.24).toFixed(2)+'px');
    scene.style.setProperty('--silk-y',(y*.38).toFixed(2)+'px');
    if(Math.abs(targetX-x)+Math.abs(targetY-y)>.06) frame=requestAnimationFrame(tick);
  }
  function requestTick(){if(!frame&&!paused&&!document.hidden)frame=requestAnimationFrame(tick);}
  function clearMovement(){
    cancelAnimationFrame(frame);frame=0;lastTime=0;
    x=0;y=0;targetX=0;targetY=0;
    layers.forEach(layer=>{layer.style.removeProperty('--dx');layer.style.removeProperty('--dy');});
    scene.style.removeProperty('--silk-x');scene.style.removeProperty('--silk-y');
  }
  addEventListener('pointermove',event=>{
    if(paused||event.pointerType==='touch')return;
    const nx=event.clientX/Math.max(innerWidth,1)-.5;
    const ny=event.clientY/Math.max(innerHeight,1)-.5;
    targetX=nx*54;targetY=ny*40;
    scene.style.setProperty('--glow-x',(event.clientX/innerWidth*100).toFixed(1)+'%');
    scene.style.setProperty('--glow-y',(event.clientY/innerHeight*100).toFixed(1)+'%');
    requestTick();
  },{passive:true});
  addEventListener('pointerout',event=>{if(!event.relatedTarget){targetX=0;targetY=0;requestTick();}});
  cards.forEach(card=>{
    card.addEventListener('pointermove',event=>{
      if(paused||event.pointerType==='touch')return;
      const rect=card.getBoundingClientRect();
      const px=(event.clientX-rect.left)/rect.width;
      const py=(event.clientY-rect.top)/rect.height;
      card.style.setProperty('--card-light-x',(px*100).toFixed(1)+'%');
      card.style.setProperty('--card-light-y',(py*100).toFixed(1)+'%');
      card.style.setProperty('--card-rx',((.5-py)*1.6).toFixed(2)+'deg');
      card.style.setProperty('--card-ry',((px-.5)*1.6).toFixed(2)+'deg');
    },{passive:true});
    card.addEventListener('pointerleave',()=>{card.style.removeProperty('--card-rx');card.style.removeProperty('--card-ry');});
  });
  document.addEventListener('visibilitychange',()=>{lastTime=0;if(!document.hidden)requestTick();});
  document.addEventListener('pointerdown',event=>{
    if(paused||event.button!==0||event.pointerType==='touch')return;
    const ripple=document.createElement('span');
    ripple.className='blur-ripple';ripple.style.left=event.clientX+'px';ripple.style.top=event.clientY+'px';
    scene.appendChild(ripple);
    ripple.addEventListener('animationend',()=>ripple.remove(),{once:true});
  },{passive:true});
})();
