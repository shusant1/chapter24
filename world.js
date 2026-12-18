/* Project 30 V2.0 — animated worlds. Vanilla canvas, pause on hidden tabs, reduced-motion support. */
(() => {
  "use strict";
  const analytical = document.body.classList.contains("page-analytics");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "world-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;
  let w = 1, h = 1, dpr = 1, raf = 0, previous = 0;
  let stars = [], motes = [];
  const random = (min,max) => min + Math.random() * (max-min);

  function reset() {
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(w*dpr);
    canvas.height = Math.ceil(h*dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
    stars = Array.from({length: Math.min(95, Math.ceil(w*h/14500))}, () => ({
      x: Math.random()*w, y: Math.random()*h,
      r: random(.55,2.05), phase: Math.random()*Math.PI*2,
      drift: random(.04,.18), twinkle: random(.4,1.3)
    }));
    motes = Array.from({length: analytical ? 18 : 11}, () => ({
      x: Math.random()*w, y: Math.random()*h,
      radius: random(8,30), phase: Math.random()*Math.PI*2,
      speed: random(.08,.32)
    }));
  }
  function draw(timestamp) {
    const elapsed = Math.min(34, timestamp-previous || 16);
    previous = timestamp;
    ctx.clearRect(0,0,w,h);
    const time = timestamp*.001;
    for (const star of stars) {
      const alpha = .14 + .28 * (.5 + .5*Math.sin(time*star.twinkle+star.phase));
      const yy = (star.y - (time*star.drift*4) % h + h) % h;
      ctx.fillStyle = analytical ? `rgba(111,220,255,${alpha})` : `rgba(194,212,255,${alpha})`;
      ctx.beginPath(); ctx.arc(star.x, yy, star.r, 0, Math.PI*2); ctx.fill();
    }
    if (analytical) {
      // Observatory: orbiting signal nodes and rings. Deliberately subtle behind the glass UI.
      const cx=w*.78, cy=h*.19;
      motes.forEach((p,i) => {
        const angle = p.phase + time*p.speed*.045;
        const radiusX = w * (.07 + (i%6)*.035), radiusY = h * (.08 + (i%5)*.027);
        const x = cx + Math.cos(angle)*radiusX;
        const y = cy + Math.sin(angle)*radiusY;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${i%3===0?'191,128,255':'88,215,245'},.35)`;
        ctx.arc(x,y,i%3===0?2.1:1.35,0,Math.PI*2);ctx.fill();
      });
      ctx.strokeStyle = `rgba(128,195,255,${.055+.012*Math.sin(time)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();ctx.ellipse(cx,cy,w*.23,h*.125,-.35,0,Math.PI*2);ctx.stroke();
    } else {
      // Origin: faint drifting atmospheric embers / space dust.
      for (const p of motes) {
        const x=p.x + Math.cos(time*.13+p.phase)*p.radius;
        const y=p.y + Math.sin(time*.17+p.phase)*p.radius;
        const r=6+(p.radius*.28);
        const grad=ctx.createRadialGradient(x,y,0,x,y,r);
        grad.addColorStop(0,"rgba(170,111,255,.085)");
        grad.addColorStop(1,"rgba(170,111,255,0)");
        ctx.fillStyle=grad; ctx.fillRect(x-r,y-r,r*2,r*2);
      }
    }
    if (!reduced && !document.hidden) raf = requestAnimationFrame(draw);
  }
  reset();
  draw(0);
  if (!reduced) {
    window.addEventListener("resize", reset, {passive:true});
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else { previous = 0; raf = requestAnimationFrame(draw); }
    });
    // Parallax response is slow and capped to avoid disrupting text readability.
    let pending = false;
    window.addEventListener("pointermove", e => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        document.body.style.setProperty("--pointer-x", ((e.clientX/window.innerWidth-.5)*12).toFixed(1)+"px");
        document.body.style.setProperty("--pointer-y", ((e.clientY/window.innerHeight-.5)*12).toFixed(1)+"px");
        pending = false;
      });
    }, {passive:true});
  }

  // The 'dimensional doorway' navigates normally, never intercepts cmd/ctrl clicks.
  const veil = document.createElement("div");
  veil.className = "dimension-veil";
  veil.setAttribute("aria-hidden","true");
  veil.innerHTML = '<div class="veil-ring"></div><div class="veil-copy">'+
    (analytical?'RETURNING TO ORIGIN':'ENTERING OBSERVATORY')+'</div>';
  document.body.appendChild(veil);
  if (!reduced) {
    document.body.classList.add("world-arriving");
    document.querySelectorAll(".page-nav .nav-link:not(.active)").forEach(link => {
      link.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const href = link.getAttribute("href");
        if (!href) return;
        event.preventDefault();
        document.body.classList.add("world-exiting");
        setTimeout(() => { window.location.href = href; }, 480);
      });
    });
  }
})();