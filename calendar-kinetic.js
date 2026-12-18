/* Project 30 — Calendar Kinetic Blur
   Always-active ambient animation (unless OS reduced-motion setting requests less).
   Keeps all calendar behavior and data keys unchanged. */
(() => {
  'use strict';
  const scene=document.querySelector('.mineral-environment');
  const layers=[...document.querySelectorAll('.mineral-layer[data-depth]')];
  const cards=[...document.querySelectorAll('.tactile-card')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const fine=matchMedia('(hover: hover) and (pointer: fine)');
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  let targetX=0,targetY=0,currentX=0,currentY=0;
  let shineX=50,shineY=45,targetShineX=50,targetShineY=45;
  let frame=0,last=0;
  const active=()=>!document.hidden&&!reduced.matches;
  function tick(time){
    frame=0;
    if(!active())return;
    const dt=last?clamp(time-last,0,50):16;
    last=time;
    const smooth=1-Math.exp(-dt/175);
    currentX+=(targetX-currentX)*smooth;
    currentY+=(targetY-currentY)*smooth;
    shineX+=(targetShineX-shineX)*smooth*.8;
    shineY+=(targetShineY-shineY)*smooth*.8;
    for(const layer of layers){
      const d=Number(layer.dataset.depth)||0;
      layer.style.setProperty('--dx',(currentX*d*37).toFixed(2)+'px');
      layer.style.setProperty('--dy',(currentY*d*29).toFixed(2)+'px');
    }
    scene.style.setProperty('--silk-x',(-currentX*15).toFixed(2)+'px');
    scene.style.setProperty('--silk-y',(currentY*10).toFixed(2)+'px');
    scene.style.setProperty('--light-x',shineX.toFixed(2)+'%');
    scene.style.setProperty('--light-y',shineY.toFixed(2)+'%');
    if(Math.abs(targetX-currentX)+Math.abs(targetY-currentY)>.005||Math.abs(targetShineX-shineX)+Math.abs(targetShineY-shineY)>.08)
      frame=requestAnimationFrame(tick);
  }
  function requestTick(){if(!frame&&active())frame=requestAnimationFrame(tick);}
  function reset(){
    targetX=0;targetY=0;targetShineX=50;targetShineY=45;
    if(!active()){
      if(frame)cancelAnimationFrame(frame);
      frame=0;last=0;currentX=currentY=0;
      for(const layer of layers){layer.style.removeProperty('--dx');layer.style.removeProperty('--dy');}
      scene.style.removeProperty('--silk-x');scene.style.removeProperty('--silk-y');
      scene.style.removeProperty('--light-x');scene.style.removeProperty('--light-y');
      cards.forEach(card=>{card.style.transform='';card.style.setProperty('--shine-x','50%');card.style.setProperty('--shine-y','0%');});
    } else {last=0;requestTick();}
  }
  addEventListener('pointermove',event=>{
    if(!fine.matches||!active()||event.pointerType==='touch')return;
    const w=Math.max(innerWidth,1),h=Math.max(innerHeight,1);
    targetX=clamp((event.clientX/w-.5)*2,-1,1);
    targetY=clamp((event.clientY/h-.5)*2,-1,1);
    targetShineX=100*event.clientX/w;
    targetShineY=clamp(100*(event.clientY+scrollY)/Math.max(scene.offsetHeight,1),0,100);
    requestTick();
  },{passive:true});
  addEventListener('pointerout',event=>{if(!event.relatedTarget){targetX=0;targetY=0;requestTick();}});
  document.addEventListener('visibilitychange',reset);
  reduced.addEventListener?.('change',reset);
  if(fine.matches){
    cards.forEach(card=>{
      card.addEventListener('pointermove',event=>{
        if(!active())return;
        const r=card.getBoundingClientRect();
        const x=clamp((event.clientX-r.left)/r.width,0,1);
        const y=clamp((event.clientY-r.top)/r.height,0,1);
        card.style.setProperty('--shine-x',(x*100).toFixed(1)+'%');
        card.style.setProperty('--shine-y',(y*100).toFixed(1)+'%');
        card.style.transform=`perspective(1200px) rotateX(${((.5-y)*1.8).toFixed(2)}deg) rotateY(${((x-.5)*1.8).toFixed(2)}deg) translateZ(1px)`;
      },{passive:true});
      card.addEventListener('pointerleave',()=>{
        card.style.transform='';card.style.setProperty('--shine-x','50%');card.style.setProperty('--shine-y','0%');
      });
    });
  }
  window.P30Origin={
    pulse(cell,event){
      if(reduced.matches)return;
      const rect=cell.getBoundingClientRect();
      const ripple=document.createElement('span');
      ripple.className='click-ripple';
      const coords=event&&event.detail!==0;
      ripple.style.left=(coords?event.clientX-rect.left:rect.width/2)+'px';
      ripple.style.top=(coords?event.clientY-rect.top:rect.height/2)+'px';
      cell.append(ripple);
      ripple.addEventListener('animationend',()=>ripple.remove(),{once:true});
      setTimeout(()=>ripple.remove(),700);
      cell.classList.remove('just-clicked');void cell.offsetWidth;cell.classList.add('just-clicked');
      setTimeout(()=>cell.classList.remove('just-clicked'),360);
    }
  };
  document.addEventListener('pointerdown',event=>{
    if(reduced.matches||event.pointerType==='touch'||event.button!==0)return;
    const point=document.createElement('span');point.className='mineral-click';
    point.style.left=event.pageX+'px';point.style.top=event.pageY+'px';
    scene.append(point);point.addEventListener('animationend',()=>point.remove(),{once:true});
    setTimeout(()=>point.remove(),850);
  },{passive:true});
  document.querySelectorAll('.page-nav .nav-link:not(.active)').forEach(link=>{
    link.addEventListener('click',event=>{
      if(reduced.matches||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
      event.preventDefault();const href=link.href;
      document.body.classList.add('leaving-origin');
      setTimeout(()=>location.assign(href),265);
    });
  });
  reset();
})();
