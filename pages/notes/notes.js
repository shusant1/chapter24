/* Notes workspace — one panel at a time, no changes to Calendar or Focus records. */
(() => {
  "use strict";
  const store = window.Project30Notes;
  const $ = id => document.getElementById(id);
  const views = ["inbox","library","pinned","capture","daynote","compose","editor","archive"];
  // Single-day scratchpad. Never stored in the permanent Notes collection.
  const DAYNOTE_KEY = "p30_daynote_v1";
  const dayKey = () => store.localDate(Date.now());
  let daynoteDate = dayKey();
  const daynoteBody = $("notes-daynote-body");
  const daynoteStatus = $("notes-daynote-status");
  function daynoteRead() {
    try {
      const value = JSON.parse(localStorage.getItem(DAYNOTE_KEY) || "null");
      if(value && value.date === dayKey() && typeof value.body === "string") return value.body.slice(0,8000);
      if(value) localStorage.removeItem(DAYNOTE_KEY); // expired, never show old content
    } catch { try { localStorage.removeItem(DAYNOTE_KEY); } catch {} }
    return "";
  }
  function daynoteResetIfExpired() {
    if(daynoteDate === dayKey()) return false;
    daynoteDate = dayKey();
    try { localStorage.removeItem(DAYNOTE_KEY); } catch {}
    daynoteBody.value = "";
    daynoteStatus.textContent = "New day";
    $("notes-date").textContent = new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"});
    return true;
  }
  daynoteBody.value = daynoteRead();
  daynoteBody.addEventListener("input", () => {
    if(daynoteResetIfExpired()) return;
    try {
      if(daynoteBody.value) localStorage.setItem(DAYNOTE_KEY,JSON.stringify({date:daynoteDate,body:daynoteBody.value}));
      else localStorage.removeItem(DAYNOTE_KEY);
      daynoteStatus.textContent = "Saved";
    } catch { daynoteStatus.textContent = "Could not save"; }
  });
  $("notes-daynote-clear").addEventListener("click", () => {
    daynoteResetIfExpired();
    daynoteBody.value="";
    try { localStorage.removeItem(DAYNOTE_KEY); daynoteStatus.textContent="Cleared"; }
    catch { daynoteStatus.textContent="Could not clear"; }
    daynoteBody.focus();
  });
  window.addEventListener("storage", event => {
    if(event.key === DAYNOTE_KEY) {
      daynoteResetIfExpired();
      if(document.activeElement !== daynoteBody) daynoteBody.value=daynoteRead();
    }
  });
  document.addEventListener("visibilitychange",daynoteResetIfExpired);
  window.addEventListener("focus",daynoteResetIfExpired);
  window.setInterval(daynoteResetIfExpired,1000);

  let current = "compose";
  let editing = null;
  let previous = "library";
  const params = new URLSearchParams(location.search);
  const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(params.get("date")||"") ? params.get("date") : null;
  const filterDate = n => !fromDate || store.localDate(n.createdAt) === fromDate;
  const dateLabel = ms => new Date(ms).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});
  function notice(message="",error=false) {
    const node = $("notes-message");
    node.textContent = message;
    node.classList.toggle("p30-error",error);
    node.hidden = !message;
  }
  function act(fn, success="") {
    try { const result = fn(); render(); notice(success); return result; }
    catch (error) { notice(error.message||"Couldn't save this change.",true); return null; }
  }
  const el = (tag,className,text) => {
    const node = document.createElement(tag);
    if(className) node.className=className;
    if(text!==undefined) node.textContent=text;
    return node;
  };
  function empty(message,icon="○") {
    const box=el("div","notes-empty");
    box.append(el("span","notes-empty-icon",icon),el("strong","",message));
    return box;
  }
  function shortTitle(note) {return note.title || note.body.split(/\r?\n/).find(s=>s.trim())?.slice(0,95) || "Untitled note";}
  function icon(label,action,id,title) {
    const btn=el("button","notes-icon-btn",label);
    btn.type="button";btn.dataset.action=action;btn.dataset.id=id;
    btn.setAttribute("aria-label",title);
    btn.title=title;
    return btn;
  }
  function rows(container,items,kind="library") {
    container.replaceChildren();
    if(!items.length) {
      container.append(empty(({inbox:"Your inbox is clear.",library:"No notes yet.",pinned:"Nothing pinned.",archive:"Nothing archived."})[kind]));
      return;
    }
    for(const n of items) {
      const row=el("article","notes-item");
      const main=el("button","notes-item-main");main.type="button";
      main.dataset.action="edit";main.dataset.id=n.id;
      main.append(el("strong","",shortTitle(n)));
      if(n.title && n.body) main.append(el("p","",n.body));
      if(!n.title && n.body.includes("\n")) main.append(el("p","",n.body.split(/\r?\n/).slice(1).join(" ")));
      const meta=[dateLabel(n.createdAt),n.convertedTaskId?"Task created":"",n.pinned?"Pinned":""].filter(Boolean).join(" · ");
      main.append(el("small","",meta));
      const actions=el("div","notes-item-actions");
      if(kind==="archive") {
        actions.append(icon("↺","restore",n.id,"Restore note"),icon("×","delete",n.id,"Delete permanently"));
      } else {
        if(n.type==="capture") actions.append(icon("↗","keep",n.id,"Move to Library"));
        actions.append(icon(n.pinned?"★":"☆","pin",n.id,n.pinned?"Unpin":"Pin"));
        actions.append(icon("▱","archive",n.id,"Archive note"));
      }
      row.append(main,actions);container.append(row);
    }
  }
  function shown(name) {
    if(name==="pinned" && $("notes-tab-pinned").hidden) name="library";
    if(name==="archive" && $("notes-tab-archive").hidden) name="library";
    if(name==="editor" && !editing) name="library";
    current=name;
    for(const key of views) {
      const tab=$("notes-tab-"+key),panel=$("notes-view-"+key);
      const active=key===name;
      panel.hidden=!active;
      tab.hidden = (key==="pinned"&&store.counts().pinned===0) || (key==="archive"&&store.counts().archived===0) || (key==="editor"&&!editing);
      tab.classList.toggle("is-active",active);
      tab.setAttribute("aria-selected",String(active));
      tab.tabIndex=active?0:-1;
    }
    if(name==="capture") $("notes-capture-body").focus({preventScroll:true});
    if(name==="daynote") {daynoteResetIfExpired();daynoteBody.focus({preventScroll:true});}
    if(name==="compose") $("notes-new-title").focus({preventScroll:true});
  }
  function openEditor(id) {
    const note=store.get(id);
    if(!note) return notice("Note not found.",true);
    previous=current==="editor"?previous:current;
    editing=id;
    $("notes-edit-title").value=note.title;
    $("notes-edit-body").value=note.body;
    shown("editor");
    updateEditorControls(note);
    notice();
  }
  function updateEditorControls(n) {
    $("notes-pin").textContent=n.pinned?"Unpin":"Pin";
    $("notes-archive").textContent=n.archived?"Restore":"Archive";
    $("notes-meta").textContent=`Created ${dateLabel(n.createdAt)} · Updated ${dateLabel(n.updatedAt)}`;
    const converted=!!n.convertedTaskId;
    $("notes-to-required").disabled=converted||n.archived;
    $("notes-to-optional").disabled=converted||n.archived;
    $("notes-task-state").textContent=converted?"Already added to Today":"Convert to Today";
  }
  function render() {
    const items=store.all();
    const active=items.filter(n=>!n.archived && filterDate(n));
    const inbox=active.filter(n=>n.type==="capture");
    const library=active.filter(n=>n.type==="note");
    const pinned=active.filter(n=>n.pinned);
    const archive=items.filter(n=>n.archived && filterDate(n));
    rows($("notes-inbox-list"),inbox,"inbox");
    const query=$("notes-search").value.toLowerCase().trim();
    rows($("notes-library-list"),library.filter(n=>!query || `${n.title} ${n.body}`.toLowerCase().includes(query)),"library");
    rows($("notes-pinned-list"),pinned,"pinned");
    rows($("notes-archive-list"),archive,"archive");
    const counts=store.counts();
    $("notes-inbox-count").textContent=inbox.length?String(inbox.length):"";
    $("notes-library-count").textContent=library.length?String(library.length):"";
    $("notes-tab-pinned").hidden=counts.pinned===0;
    $("notes-tab-archive").hidden=counts.archived===0;
    $("notes-tab-editor").hidden=!editing;
    $("notes-total").textContent=`${active.length} saved`;
    if(editing) {
      const n=store.get(editing);
      if(!n){editing=null;if(current==="editor")current="library";}
      else updateEditorControls(n);
    }
    shown(current);
  }
  $("notes-date").textContent=fromDate?`From ${new Date(fromDate+"T12:00:00").toLocaleDateString(undefined,{month:"long",day:"numeric",year:"numeric"})}`:
    new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"});
  $("notes-search").addEventListener("input",render);
  document.querySelectorAll("[data-open]").forEach(btn=>btn.addEventListener("click",()=>{notice();shown(btn.dataset.open);}));
  document.querySelectorAll(".notes-rail [data-view]").forEach(btn=>btn.addEventListener("click",()=>{notice();shown(btn.dataset.view);}));
  $("notes-capture-form").addEventListener("submit",e=>{
    e.preventDefault();
    if(act(()=>store.capture($("notes-capture-body").value,"Notes"),"Saved to Inbox")){
      $("notes-capture-body").value="";shown("inbox");
    }
  });
  $("notes-compose-form").addEventListener("submit",e=>{
    e.preventDefault();
    const item=act(()=>store.create({title:$("notes-new-title").value,body:$("notes-new-body").value}),"Note saved");
    if(item){$("notes-new-title").value="";$("notes-new-body").value="";shown("library");}
  });
  $("notes-edit-form").addEventListener("submit",e=>{
    e.preventDefault();
    act(()=>store.update(editing,{title:$("notes-edit-title").value,body:$("notes-edit-body").value}),"Changes saved");
  });
  $("notes-back").addEventListener("click",()=>{editing=null;shown(previous==="editor"?"library":previous);});
  $("notes-pin").addEventListener("click",()=>{
    const n=store.get(editing);if(n)act(()=>store.update(n.id,{pinned:!n.pinned}),n.pinned?"Unpinned":"Pinned");
  });
  $("notes-archive").addEventListener("click",()=>{
    const n=store.get(editing);if(n)act(()=>store.update(n.id,{archived:!n.archived}),n.archived?"Restored":"Archived");
  });
  $("notes-delete").addEventListener("click",()=>{
    if(!editing || !confirm("Delete this note permanently?"))return;
    act(()=>store.remove(editing),"Note deleted");
    // remove() intentionally returns undefined on success; check whether record still exists.
    if(!store.get(editing)){editing=null;shown("library");}
  });
  for(const [id,kind] of [["notes-to-required","required"],["notes-to-optional","optional"]]){
    $(id).addEventListener("click",()=>{
      const updated=act(()=>{
        // Save unsaved editor text before converting.
        store.update(editing,{title:$("notes-edit-title").value,body:$("notes-edit-body").value});
        if(window.Project30Data && !window.Project30Data.startDate()) window.Project30Data.initialize();
        return store.convertToTask(editing,kind);
      },"Added to Today");
      if(updated)updateEditorControls(store.get(editing));
    });
  }
  document.querySelectorAll(".notes-list").forEach(list=>list.addEventListener("click",e=>{
    const btn=e.target.closest("button[data-action]");
    if(!btn)return;
    const id=btn.dataset.id,action=btn.dataset.action,n=store.get(id);
    if(!n)return;
    if(action==="edit"){openEditor(id);return;}
    if(action==="delete"&&!confirm("Delete this note permanently?"))return;
    act(()=>{
      if(action==="pin")store.update(id,{pinned:!n.pinned});
      else if(action==="archive")store.update(id,{archived:true});
      else if(action==="restore")store.update(id,{archived:false});
      else if(action==="keep")store.update(id,{type:"note"});
      else if(action==="delete")store.remove(id);
    });
  }));
  window.addEventListener("p30:notes-changed",render);
  window.addEventListener("storage",e=>{if(e.key==="p30_notes_v1")render();});
  const starting=store.counts();
  current=fromDate?(store.forDate(fromDate).some(n=>n.type==="capture")?"inbox":"library"):
    starting.inbox?"inbox":starting.library?"library":"compose";
  render();
})();
