/* Coming Time · immersive weather. Rendered only while the timetable is visible.
   Effects are intentionally pronounced, remain behind activity blocks, and work offline. */
(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let board=null,canvas=null,ctx=null,observer=null;
  let mode='auto',enabled=true,frame=0,lastFrame=0,w=0,h=0,particles=[];
  const animated = () => mode==='rainy'||mode==='snowy';
  const visible = () => !!(board&&board.isConnected&&document.body.classList.contains('p30-calendar-week-active')&&!document.hidden);
  const active = () => visible()&&enabled&&!reduce.matches&&animated();
  const range = (min,max) => min+Math.random()*(max-min);

  function makeParticle(onScreen=false){
    const rain=mode==='rainy';
    const depth=Math.random();
    const size=rain ? range(.7,2.05) : depth>.88?range(3,5.4):depth>.50?range(1.7,3.15):range(.8,1.7);
    return {
      x:range(-20,w+35),
      y:onScreen?range(0,h):range(-95,-5),
      speed:rain?range(330,690):range(18,62)*(size/2.1),
      wind:rain?range(-135,-65):range(-16,9),
      radius:size,
      alpha:rain?range(.43,.82):range(.56,.97),
      length:rain?range(14,29):0,
      phase:range(0,Math.PI*2)
    };
  }
  function populate(){
    // Enough particles to show up in both the Fit and Detail timetables.
    // Scale with board area but cap counts for modest devices.
    const area=w*h;
    const count=mode==='rainy'?
      Math.min(620,Math.max(160,Math.round(area/1250))):
      Math.min(460,Math.max(125,Math.round(area/1600)));
    particles=Array.from({length:count},()=>makeParticle(true));
  }
  function resize(){
    if(!canvas)return;
    const r=canvas.getBoundingClientRect();
    const nw=Math.max(1,Math.round(r.width)),nh=Math.max(1,Math.round(r.height));
    if(nw===w&&nh===h)return;
    w=nw;h=nh;
    const dpr=Math.min(1.5,window.devicePixelRatio||1);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx=canvas.getContext('2d',{alpha:true});
    if(ctx)ctx.setTransform(dpr,0,0,dpr,0,0);
    populate();
  }
  function tick(time){
    frame=0;
    if(!active())return;
    if(!lastFrame)lastFrame=time;
    const elapsed=time-lastFrame;
    // Aim for roughly 30 frames/s. Do not burn CPU while no visible change is due.
    if(elapsed<33){frame=requestAnimationFrame(tick);return;}
    const dt=Math.min(.075,elapsed/1000);lastFrame=time;
    resize();
    if(!ctx)return;
    ctx.clearRect(0,0,w,h);
    const rain=mode==='rainy';
    ctx.lineCap='round';
    for(let i=0;i<particles.length;i++){
      const p=particles[i];
      p.x+=(p.wind+(rain?0:Math.sin(time/1100+p.phase)*7))*dt;
      p.y+=p.speed*dt;
      if(p.y>h+35||p.x < -50||p.x>w+55){
        particles[i]=makeParticle();
        if(!rain&&p.x< -50)particles[i].x=w+range(0,30);
        continue;
      }
      if(rain){
        const dx=-p.length*.39,dy=p.length;
        // Two-tone strokes stay visible against pale daylight and dark evening.
        ctx.lineWidth=p.radius+1.3;
        ctx.strokeStyle=`rgba(29,54,76,${(p.alpha*.39).toFixed(3)})`;
        ctx.beginPath();ctx.moveTo(p.x+1,p.y);ctx.lineTo(p.x+dx+1,p.y+dy);ctx.stroke();
        ctx.lineWidth=p.radius;
        ctx.strokeStyle=`rgba(234,247,255,${p.alpha.toFixed(3)})`;
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+dx,p.y+dy);ctx.stroke();
      }else{
        // Dark outline on pale sky and a soft outer halo on the night gradient.
        ctx.beginPath();ctx.arc(p.x,p.y,p.radius+.65,0,Math.PI*2);
        ctx.fillStyle=`rgba(36,62,82,${(p.alpha*.23).toFixed(3)})`;ctx.fill();
        if(p.radius>2.9){
          ctx.beginPath();ctx.arc(p.x,p.y,p.radius*1.85,0,Math.PI*2);
          ctx.fillStyle=`rgba(232,245,255,${(p.alpha*.16).toFixed(3)})`;ctx.fill();
        }
        ctx.beginPath();ctx.arc(p.x,p.y,p.radius,0,Math.PI*2);
        ctx.fillStyle=`rgba(250,253,255,${p.alpha.toFixed(3)})`;ctx.fill();
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;lastFrame=0;
    if(ctx)ctx.clearRect(0,0,w,h);
  }
  function sync(){
    if(board)board.classList.toggle('p30-weather-static',!enabled||reduce.matches);
    if(!active()){stop();return;}
    resize();
    if(!frame){lastFrame=0;frame=requestAnimationFrame(tick);}
  }
  function mount(next){
    stop();observer?.disconnect();board=next;
    const ambient=document.createElement('div');
    ambient.className='p30-sky-weather-layer';ambient.setAttribute('aria-hidden','true');
    canvas=document.createElement('canvas');
    canvas.className='p30-sky-particles';canvas.setAttribute('aria-hidden','true');
    board.append(ambient,canvas);
    w=0;h=0;ctx=null;particles=[];
    board.dataset.p30Weather=mode;
    if(typeof ResizeObserver==='function'){
      observer=new ResizeObserver(()=>{if(active())resize();});observer.observe(canvas);
    }
    sync();
  }
  function setMode(next){
    const changed=next!==mode;mode=next;
    if(board)board.dataset.p30Weather=mode;
    if(changed){stop();particles=[];w=0;h=0;}
    sync();
  }
  function setEnabled(value){enabled=!!value;sync();}
  if(reduce.addEventListener)reduce.addEventListener('change',sync);
  else if(reduce.addListener)reduce.addListener(sync);
  window.P30Weather={mount,setMode,setEnabled,sync};
})();
