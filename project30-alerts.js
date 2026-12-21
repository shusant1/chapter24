/* Project30 Focus alerts: one audible/in-page alert per timer boundary.
   Runs on Project30 pages while at least one browser tab remains open. */
(() => {
  "use strict";
  const focus = window.Project30Focus;
  if (!focus) return;
  const EVENT_KEY = "p30_focus_signal_v1";
  const HANDLED_KEY = "p30_focus_signal_handled_v1";
  const SOUND_KEY = "p30_focus_sound_enabled_v1";
  const RECENT_MS = 2 * 60 * 1000;
  const CHIME_DURATION_SECONDS = 5; // controls the length of alert.
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let audioContext = null;
  let processed = null;
  let shownToast = null;
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const enabled = () => read(SOUND_KEY) !== "off";
  function arm() {
    if (!AudioContextClass) return Promise.resolve(false);
    try {
      audioContext ||= new AudioContextClass();
      return audioContext.resume().then(() => audioContext.state === "running").catch(() => false);
    } catch { return Promise.resolve(false); }
  }
  function chime(kind = "session-complete") {
    if (!enabled()) return Promise.resolve(false);
    return arm().then(ok => {
      if (!ok || !audioContext) return false;
      const now = audioContext.currentTime + 0.02;
      const notes = kind === "break-complete"
        ? [523.25, 659.25, 783.99, 659.25]
        : [523.25, 659.25, 783.99, 1046.50];
      const spacing = CHIME_DURATION_SECONDS * 0.21;
      notes.forEach((frequency, i) => {
        const oscillator = audioContext.createOscillator();
        const envelope = audioContext.createGain();
        const start = now + i * spacing;
        const duration = i === notes.length - 1
          ? CHIME_DURATION_SECONDS - i * spacing
          : CHIME_DURATION_SECONDS * 0.29;
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, start);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.exponentialRampToValueAtTime(0.5, start + 0.035); //0.5 controls the volume
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(envelope).connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.01);
      });
      return true;
    });
  }
  function message(event) {
    switch(event.kind) {
      case "block-complete": return {
        heading:`Block ${event.blockNumber} of ${event.blockTotal} finished`,
        detail:"Take your break, then start the next block when you're ready."
      };
      case "break-complete": return {
        heading:"Break finished", detail:`Block ${event.blockNumber} of ${event.blockTotal} is ready.`
      };
      default: return {heading:"Focus session finished",detail:event.taskTitle||"Session saved."};
    }
  }
  function toast(heading,detail,late=false) {
    const box = document.createElement("aside");
    box.className="p30-focus-alert";
    box.setAttribute("role","alert");
    const title=document.createElement("strong");title.textContent=heading;
    const sub=document.createElement("p");sub.textContent=late?`${detail} (Finished while you were away.)`:detail;
    const dismiss=document.createElement("button");
    dismiss.type="button";dismiss.textContent="Close";dismiss.setAttribute("aria-label","Dismiss Focus alert");
    dismiss.addEventListener("click",()=>box.remove());
    box.append(title,sub,dismiss);
    if (shownToast?.isConnected) shownToast.remove();
    shownToast=box;
    document.body.append(box);
  }
  function desktop(heading,detail) {
    if (!("Notification" in window) || Notification.permission!=="granted") return;
    try {
      const notice=new Notification(heading,{body:detail,tag:"project30-focus-event"});
      notice.onclick=()=>{window.focus();notice.close();};
    } catch { /* Some mobile browsers require service workers for system alerts. */ }
  }
  function consume(event) {
    if (!event?.id || processed===event.id) return;
    processed=event.id;
    if (read(HANDLED_KEY)===event.id) return;
    try { localStorage.setItem(HANDLED_KEY,event.id); } catch { /* In-page only. */ }
    const info=message(event);
    const elapsed=Date.now() - Number(event.at);
    const recent=Number.isFinite(elapsed)&&elapsed >= -5000&&elapsed<RECENT_MS;
    toast(info.heading,info.detail,!recent);
    if (recent) {
      chime(event.kind);
      if(document.hidden)desktop(info.heading,info.detail);
    }
  }
  function check() {
    try { focus.active(); } catch { return; } // Materialize completed timers.
    let event=null;
    try { event=JSON.parse(read(EVENT_KEY)||"null"); } catch { /* Ignore malformed state. */ }
    consume(event);
  }
  function setSound(next) { try {localStorage.setItem(SOUND_KEY,next?"on":"off");}catch{} return enabled(); }
  async function requestDesktop() {
    if (!("Notification" in window)) return "unsupported";
    if (!window.isSecureContext) return "insecure";
    try { return await Notification.requestPermission(); }
    catch { return "unsupported"; }
  }
  window.Project30Alerts={
    arm, test:()=>chime("session-complete"), enabled,
    toggle:()=>setSound(!enabled()),requestDesktop,
    desktopState:()=>!("Notification" in window)?"unsupported":Notification.permission,
    check
  };
  const style=document.createElement("style");
  style.textContent=`
    .p30-focus-alert{position:fixed;z-index:9999;right:20px;top:22px;width:min(340px,calc(100vw - 32px));
      display:grid;grid-template-columns:1fr auto;gap:7px 16px;padding:18px 18px 17px;
      border:1px solid rgba(197,225,220,.65);border-radius:15px;background:#263c44;color:#f4f8f6;
      box-shadow:0 20px 56px rgba(12,24,35,.35);font-family:inherit;}
    .p30-focus-alert strong{font-size:15px;line-height:1.3;}
    .p30-focus-alert p{grid-column:1 / -1;order:2;margin:0;font-size:12px;color:#cfdedc;line-height:1.5;}
    .p30-focus-alert button{grid-column:2;grid-row:1;background:rgba(246,248,250,.12);border:1px solid rgba(255,255,255,.15);border-radius:7px;color:#fff;font-family:inherit;font-size:11px;font-weight:600;padding:6px 10px;cursor:pointer;}
    @media(max-width:540px){.p30-focus-alert{top:12px;right:12px;}}
  `;
  document.head.append(style);
  window.addEventListener("storage",e=>{if(e.key===EVENT_KEY||e.key==="p30_focus_active_v1")check();});
  window.addEventListener("p30:focus-changed",check);
  window.addEventListener("focus",check);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)check();});
  setInterval(check,750);
  check();
})();
