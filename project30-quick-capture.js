/* Small, on-demand note capture available on every Project30 page. */
(() => {
  "use strict";
  if (!window.Project30Notes || document.body.classList.contains("page-notes")) return;
  const root = document.createElement("div");
  root.className = "p30-capture";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "p30-capture-toggle";
  toggle.setAttribute("aria-controls","p30-capture-dialog");
  toggle.setAttribute("aria-expanded","false");
  toggle.setAttribute("aria-label","Open Quick Capture");
  toggle.textContent = "+  Capture";
  const panel = document.createElement("section");
  panel.className = "p30-capture-panel";
  panel.id = "p30-capture-dialog";
  panel.setAttribute("aria-label","Quick Capture");
  panel.hidden = true;
  const head = document.createElement("div");
  head.className = "p30-capture-head";
  const title = document.createElement("strong");
  title.textContent = "Quick Capture";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "p30-capture-x";
  close.setAttribute("aria-label","Close Quick Capture");
  close.textContent = "×";
  head.append(title,close);
  const form = document.createElement("form");
  form.className = "p30-capture-form";
  const field = document.createElement("textarea");
  field.rows = 4;
  field.maxLength = 1000;
  field.placeholder = "Save a thought for later…";
  field.setAttribute("aria-label","Thought to capture");
  field.required = true;
  const buttons = document.createElement("div");
  buttons.className = "p30-capture-actions";
  const notesLink = document.createElement("a");
  notesLink.href = "notes.html";
  notesLink.textContent = "Open Notes";
  const save = document.createElement("button");
  save.type = "submit";
  save.textContent = "Save";
  buttons.append(notesLink,save);
  const status = document.createElement("p");
  status.className = "p30-capture-status";
  status.setAttribute("role","status");
  status.hidden = true;
  form.append(field,buttons,status);panel.append(head,form);root.append(toggle,panel);document.body.append(root);
  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded",String(open));
    if (open) { status.hidden=true; field.focus(); }
    else toggle.focus();
  }
  toggle.addEventListener("click",()=>setOpen(panel.hidden));
  close.addEventListener("click",()=>setOpen(false));
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&!panel.hidden)setOpen(false);
  });
  document.addEventListener("pointerdown",e=>{
    if(!panel.hidden&&!root.contains(e.target)) { panel.hidden=true;toggle.setAttribute("aria-expanded","false"); }
  });
  form.addEventListener("submit",e=>{
    e.preventDefault();
    try {
      window.Project30Notes.capture(field.value,document.title);
      field.value="";
      status.textContent="Saved to Inbox";
      status.hidden=false;
      window.setTimeout(()=>{if(!panel.hidden)setOpen(false);},700);
    } catch(error) {status.textContent=error.message;status.hidden=false;}
  });
})();
