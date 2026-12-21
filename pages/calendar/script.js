/* Calendar: dates use automatic commitment results; personal assessment is separate. */
(() => {
  "use strict";
  const app = window.Project30;
  const store = window.Project30Data;
  const calendar = document.getElementById("calendar");
  const message = document.getElementById("calendar-message");
  const monthLabel = document.getElementById("month-label");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let month = app.selectedMonth();
  let transition = 0;
  const weekdays = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const statusText = value => value === "good" ? "Met" : value === "bad" ? "Missed" : "Not evaluated";
  const dateText = date => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {weekday:"long",month:"long",day:"numeric",year:"numeric"});
  const dialog = document.createElement("dialog");
  dialog.className = "p30-dialog";
  document.body.append(dialog);

  function labelled(tag, text, className) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function openDay(date) {
    window.P30WeekUI?.selectDate(date);
    const managed = store.isManagedDate(date);
    const detail = store.summary(date);
    dialog.replaceChildren();
    const head = labelled("div", "", "p30-dialog-head");
    head.append(labelled("h2", dateText(date)));
    const close = labelled("button", "Close", "p30-button p30-button-outline");
    close.type = "button"; close.addEventListener("click", () => dialog.close());
    head.append(close); dialog.append(head);
    if (!managed) {
      const explanation = date > store.today() ? "This day has not occurred yet." : "This date is outside the new tracking period. Existing calendar records are preserved.";
      dialog.append(labelled("p", explanation, "p30-muted"));
      const old = app.stateOf(date);
      if (old) dialog.append(labelled("p", `Previous calendar result: ${statusText(old)}`));
    } else {
      dialog.append(labelled("p", `Commitments: ${detail.requiredDone}/${detail.requiredTotal} · ${detail.requiredPercent}%`, "p30-muted"));
      dialog.append(labelled("p", `Completion status: ${statusText(detail.outcome)}`, "p30-muted"));
      dialog.append(labelled("p", `Personal Assessment: ${statusText(detail.assessment)}`, "p30-muted"));
      if (window.Project30Focus) {
        const ms = window.Project30Focus.totalsForDates([date])[date] || 0;
        if (ms > 0) dialog.append(labelled("p", `Focus time: ${Math.round(ms/60000)} min`, "p30-muted"));
      }
      const list = document.createElement("ul"); list.className = "p30-dialog-list";
      for (const task of detail.tasks) {
        const li = document.createElement("li");
        li.textContent = `${task.done ? "✓" : "○"} ${task.title}${task.kind === "optional" ? " (optional)" : ""}`;
        list.append(li);
      }
      if (!detail.tasks.length) list.append(labelled("li", "No tasks recorded."));
      dialog.append(list);
      if (detail.reflection) dialog.append(labelled("p", detail.reflection, "p30-muted"));
      if (date === store.today()) {
        const actions = labelled("div", "", "p30-dialog-actions");
        for (const [state, label] of [["good","Personal: Met"],["bad","Personal: Missed"]]) {
          const control = labelled("button", label, `p30-button ${state === "good" ? "p30-good" : "p30-bad"}`);
          control.type = "button";
          if (detail.assessment === state) { control.classList.add("p30-selected"); control.setAttribute("aria-pressed","true"); }
          control.addEventListener("click", () => {
            try { store.setAssessment(state); paintCalendar(); openDay(date); }
            catch (error) { message.textContent = error.message; }
          });
          actions.append(control);
        }
        const link = labelled("a", "Open Today", "p30-button p30-button-primary");
        link.href = "today.html"; actions.append(link); dialog.append(actions);
      } else dialog.append(labelled("p", "Locked after midnight.", "p30-muted"));
    }
    // Notes are independent of the midnight task lock: show captures made on this day.
    if (window.Project30Notes) {
      const notes = window.Project30Notes.forDate(date);
      if (notes.length) {
        const section = labelled("div", "", "p30-calendar-notes");
        section.append(labelled("p", `Notes · ${notes.length}`, "p30-muted"));
        const noteList = labelled("ul", "", "p30-dialog-list");
        for (const note of notes.slice(0, 3)) {
          const title = note.title || note.body.split(/\r?\n/)[0] || "Untitled";
          noteList.append(labelled("li", title.slice(0, 110)));
        }
        section.append(noteList);
        const open = labelled("a", "Open Notes", "p30-button p30-button-outline");
        open.href = `notes.html?date=${encodeURIComponent(date)}`;
        section.append(open);
        dialog.append(section);
      }
    }
    if (window.Project30Week) {
      const weekly=window.Project30Week.dayEntries(date);
      const section=labelled("div", "", "p30-calendar-planned-day");
      section.append(labelled("h3", `Planned & recorded · ${weekly.blocks.length} scheduled / ${weekly.manual.length} manual`, "p30-dialog-day-title"));
      const dayList=labelled("ul", "", "p30-dialog-list");
      for(const block of weekly.blocks)dayList.append(labelled("li", `${block.start||"Flexible"} · ${block.title} · ${block.minutes}m (planned)`));
      for(const m of weekly.manual)dayList.append(labelled("li", `${m.title} · ${m.minutes}m (recorded)`));
      if(!weekly.blocks.length&&!weekly.manual.length)dayList.append(labelled("li", "No weekly activities for this date."));
      section.append(dayList);
      const view=labelled("button", matchMedia("(max-width: 760px)").matches ? "See this day" : "See this week", "p30-button p30-button-outline");view.type="button";view.dataset.ch24MobileDay=date;
      view.addEventListener("click",()=>{dialog.close();window.P30WeekUI?.showWeek(date);});
      section.append(view);dialog.append(section);
    }
    if (!dialog.open) dialog.showModal();
  }
  function paintCalendar(animate = false) {
    const data = app.monthData(month);
    monthLabel.textContent = data.label;
    const fragment = document.createDocumentFragment();
    weekdays.forEach(text => fragment.append(labelled("div", text, "cal-dow")));
    for (let i = 0; i < data.mondayOffset; i++) {
      const blank = labelled("div", "", "cal-cell muted");
      blank.setAttribute("aria-hidden", "true"); fragment.append(blank);
    }
    for (const entry of data.entries) {
      const button = document.createElement("button"); button.type = "button";
      button.className = "cal-cell p30-calendar-cell";
      button.append(labelled("span", String(entry.day)));
      if(window.Project30Week){
        const planned=window.Project30Week.getWeek(entry.date).blocks.filter(b=>b.date===entry.date).length;
        if(planned){const mark=labelled("span", String(planned), "p30-month-planned-count");mark.title=`${planned} planned activities`;button.append(mark);}
      }
      if (entry.date === store.today()) button.classList.add("today");
      if (entry.state === "good" || entry.state === "bad") button.classList.add(entry.state);
      const detail = store.summary(entry.date);
      if (detail.managed) {
        const meter = labelled("span", "", "p30-calendar-meter");
        const fill = document.createElement("span"); fill.style.width = `${detail.requiredPercent}%`;
        meter.append(fill); button.append(meter);
      }
      button.setAttribute("aria-label", `${dateText(entry.date)}. ${statusText(entry.state)}. View details.`);
      button.title = `${statusText(entry.state)}${detail.managed ? ` · ${detail.requiredPercent}%` : ""}`;
      button.addEventListener("click", event => { window.P30Origin?.pulse(button, event); openDay(entry.date); });
      fragment.append(button);
    }
    calendar.replaceChildren(fragment);
    calendar.classList.remove("month-in","month-out");
    if (animate && !reduceMotion.matches) { void calendar.offsetWidth; calendar.classList.add("month-in"); }
    app.updateUrlMonth(month);
    refreshTimeWidget();
  }
  function refreshTimeWidget() {
    const now = new Date();
    document.getElementById("today-text").textContent = now.toLocaleDateString(undefined, {weekday:"short",month:"short",day:"numeric",year:"numeric"});
    const info = app.monthInfo(month);
    const monthsApart = (now.getFullYear()-info.year)*12 + now.getMonth()+1-info.month;
    const elapsed = monthsApart === 0 ? now.getDate() : monthsApart > 0 ? info.days : 0;
    const percentage = elapsed / info.days * 100;
    const data = app.monthData(month);
    document.getElementById("month-progress-percent").textContent = `${Math.round(percentage)}%`;
    document.getElementById("month-progress-sub").textContent = `${elapsed} of ${info.days} days elapsed · ${info.label}`;
    document.getElementById("month-progress-bar").style.width = `${percentage}%`;
    document.getElementById("mini-good").textContent = data.good;
    document.getElementById("mini-bad").textContent = data.bad;
    document.getElementById("mini-consistency").textContent = data.consistency === null ? "—" : `${data.consistency}%`;
  }
  function changeMonth(direction, reset = false) {
    if(window.P30WeekUI?.isWeek()) {window.P30WeekUI.navigate(direction,reset);return;}
    month = reset ? app.todayMonth() : app.offsetMonth(month, direction);
    clearTimeout(transition);
    if (reduceMotion.matches) { paintCalendar(); return; }
    calendar.classList.add("month-out");
    transition = setTimeout(() => { transition = 0; paintCalendar(true); }, 140);
  }
  document.getElementById("previous-month").addEventListener("click", () => changeMonth(-1));
  document.getElementById("next-month").addEventListener("click", () => changeMonth(1));
  document.getElementById("reset-month").addEventListener("click", () => changeMonth(0,true));
  window.addEventListener("p30:changed", () => { if (!transition) paintCalendar(); });
  window.addEventListener("p30:week-changed",()=>{if(!transition)paintCalendar();});
  window.P30CalendarControls={
    month:()=>month,
    selectDate:date=>{month=date.slice(0,7);clearTimeout(transition);transition=0;paintCalendar();},
    refresh:()=>paintCalendar(),openDay
  };
  window.addEventListener("storage", event => { if (!event.key || event.key.startsWith("p30_") || event.key.startsWith("calendar_day_")) paintCalendar(); });
  window.addEventListener("focus", () => { if (!transition) paintCalendar(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !transition) paintCalendar(); });
  setInterval(() => { if (!document.hidden && !transition) paintCalendar(); }, 60000);
  paintCalendar();
})();
