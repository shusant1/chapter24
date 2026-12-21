/* Today workspace: presentation only. All saved data stays in Project30Data. */
(() => {
  "use strict";
  const store = window.Project30Data;
  const $ = id => document.getElementById(id);
  const views = ["tasks", "overview", "add", "recurring", "carry", "assessment", "reflection"];
  let currentView = "tasks";

  const notice = (message, error = false) => {
    const box = $("p30-notice");
    box.hidden = !message;
    box.textContent = message || "";
    box.classList.toggle("p30-error", error);
  };
  const run = fn => {
    try { fn(); render(); notice(""); return true; }
    catch (error) { notice(error.message || "Action failed.", true); return false; }
  };
  const empty = label => {
    const node = document.createElement("p");
    node.className = "p30-empty";
    node.textContent = label;
    return node;
  };
  const button = (label, description, action, id, pressed) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "p30-mini";
    el.textContent = label;
    el.title = description;
    el.setAttribute("aria-label", description);
    el.dataset.action = action;
    el.dataset.id = id;
    if (pressed !== undefined) el.setAttribute("aria-pressed", String(pressed));
    return el;
  };

  function selectView(name, focusTab = false) {
    if (!views.includes(name) || (name === "carry" && $("p30-nav-carry").hidden)) name = "tasks";
    currentView = name;
    for (const key of views) {
      const active = key === name;
      const tab = $("p30-nav-" + key);
      $("p30-view-" + key).hidden = !active;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    try { sessionStorage.setItem("p30_today_view", name); } catch { /* optional */ }
    if (focusTab) $("p30-nav-" + name).focus();
    if (name === "add") $("p30-task-title").focus({ preventScroll: true });
  }

  function renderTasks(kind, tasks, priorityId) {
    const box = $(kind === "required" ? "p30-required-tasks" : "p30-optional-tasks");
    box.replaceChildren();
    if (!tasks.length) {
      if (kind === "required") box.append(empty("No commitments yet."));
      return;
    }
    for (const task of tasks) {
      const row = document.createElement("div");
      row.className = "p30-task-row" + (task.done ? " p30-task-done" : "");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = !!task.done;
      check.className = "p30-task-check";
      check.dataset.action = "check";
      check.dataset.id = task.id;
      check.setAttribute("aria-label", `Complete ${task.title}`);
      const title = document.createElement("span");
      title.className = "p30-task-title";
      title.textContent = task.title;
      const actions = document.createElement("div");
      actions.className = "p30-task-actions";
      if (kind === "required") actions.append(button("★", "Set as Top Priority", "priority", task.id, task.id === priorityId));
      actions.append(button("◷", "Focus on this task", "focus", task.id));
      actions.append(button("✎", "Edit task", "edit", task.id));
      actions.append(button("⇄", kind === "required" ? "Make optional" : "Make a commitment", "kind", task.id));
      actions.append(button("×", "Delete task", "delete", task.id));
      row.append(check, title, actions);
      box.append(row);
    }
  }

  function renderRoutines() {
    const list = store.listRoutines();
    $("p30-routines-wrap").hidden = list.length === 0;
    $("p30-routine-count").hidden = list.length === 0;
    $("p30-routine-count").textContent = String(list.length);
    $("p30-rail-recurring-count").textContent = list.length ? String(list.length) : "";
    const box = $("p30-routines");
    box.replaceChildren();
    for (const routine of list) {
      const row = document.createElement("div");
      row.className = "p30-compact-row";
      const info = document.createElement("div");
      info.className = "p30-compact-text";
      info.textContent = routine.title;
      const subtitle = document.createElement("small");
      subtitle.textContent = `${routine.kind === "required" ? "Commitment" : "Optional"} · ${routine.days.length === 7 ? "Every day" : ["Su","Mo","Tu","We","Th","Fr","Sa"].filter((_,i) => routine.days.includes(i)).join(" ")}`;
      info.append(subtitle);
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "p30-button p30-compact-button";
      toggle.textContent = routine.active ? "Pause" : "Resume";
      toggle.dataset.action = "routine";
      toggle.dataset.id = routine.id;
      toggle.dataset.active = String(routine.active);
      row.append(info, toggle);
      box.append(row);
    }
  }

  function renderCarry() {
    const list = store.carryCandidates();
    const hasItems = list.length > 0;
    $("p30-nav-carry").hidden = !hasItems;
    $("p30-carry-count").textContent = String(list.length);
    $("p30-rail-carry-count").textContent = hasItems ? String(list.length) : "";
    const box = $("p30-carry");
    box.replaceChildren();
    for (const task of list.slice(0, 20)) {
      const row = document.createElement("div");
      row.className = "p30-compact-row";
      const info = document.createElement("div");
      info.className = "p30-compact-text";
      info.textContent = task.title;
      const subtitle = document.createElement("small");
      subtitle.textContent = task.fromDate;
      info.append(subtitle);
      const add = document.createElement("button");
      add.type = "button";
      add.className = "p30-button p30-compact-button";
      add.textContent = "Move";
      add.dataset.action = "carry";
      add.dataset.source = task.source;
      const dismiss = button("×", "Dismiss unfinished task", "dismiss", task.source);
      row.append(info, add, dismiss);
      box.append(row);
    }
    if (!hasItems && currentView === "carry") selectView("tasks");
  }

  function render() {
    store.ensureToday();
    const day = store.summary(store.today());
    $("p30-date").textContent = new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const status = day.outcome === "good" ? "Met" : "Missed";
    $("p30-header-state").textContent = status;
    $("p30-header-state").classList.toggle("p30-state-good", day.outcome === "good");
    $("p30-rail-tasks-count").textContent = `${day.requiredDone}/${day.requiredTotal}`;
    $("p30-required-small").textContent = `${day.requiredDone}/${day.requiredTotal}`;
    $("p30-optional-small").textContent = `${day.optionalDone}/${day.optionalTotal}`;
    $("p30-optional-section").hidden = day.optionalTotal === 0;
    $("p30-tasks-overview").hidden = day.requiredTotal === 0;
    $("p30-task-progress").textContent = `${day.requiredDone} / ${day.requiredTotal}`;
    $("p30-task-progress-fill").style.width = `${day.requiredPercent}%`;
    $("p30-task-progress-fill").classList.toggle("is-complete", day.outcome === "good");
    $("p30-tasks-outcome").textContent = status;
    $("p30-tasks-outcome").classList.toggle("p30-state-good", day.outcome === "good");
    $("p30-task-hint").hidden = day.requiredTotal === 0 || !!day.priorityId;

    const priority = day.tasks.find(task => task.id === day.priorityId && task.kind === "required");
    $("p30-priority-wrap").hidden = !priority;
    $("p30-overview-priority").hidden = !priority;
    $("p30-priority").textContent = priority?.title || "";
    $("p30-priority-focus").href = priority ? `focus.html?task=${encodeURIComponent(priority.id)}` : "focus.html";
    $("p30-priority").classList.toggle("p30-done", !!priority?.done);
    $("p30-overview-priority-title").textContent = priority?.title || "";

    const hasTasks = day.tasks.length > 0;
    $("p30-overview-empty").hidden = hasTasks;
    $("p30-overview-filled").hidden = !hasTasks;
    $("p30-overview-state").hidden = !hasTasks;
    $("p30-overview-state").textContent = status;
    $("p30-overview-state").classList.toggle("p30-state-good", day.outcome === "good");
    $("p30-outcome").textContent = status;
    $("p30-outcome").classList.toggle("p30-is-good", day.outcome === "good");
    $("p30-overview-detail").textContent = `${day.requiredDone} / ${day.requiredTotal} commitments`;
    $("p30-optional-metric").hidden = day.optionalTotal === 0;
    for (const [prefix, percent, done, total] of [
      ["required", day.requiredPercent, day.requiredDone, day.requiredTotal],
      ["optional", day.optionalPercent, day.optionalDone, day.optionalTotal]
    ]) {
      $("p30-" + prefix + "-ring").style.setProperty("--percent", `${percent}%`);
      $("p30-" + prefix + "-ring").setAttribute("aria-valuenow", String(percent));
      $("p30-" + prefix + "-pct").textContent = `${percent}%`;
      $("p30-" + prefix + "-count").textContent = `${done} / ${total}`;
    }

    $("p30-personal-status").textContent = day.assessment === "good" ? "Met" : "Missed";
    $("p30-personal-status").classList.toggle("p30-is-good", day.assessment === "good");
    $("p30-rail-assess-indicator").textContent = day.assessment === "good" ? "●" : "";
    $("p30-rail-assess-indicator").classList.toggle("is-positive", day.assessment === "good");
    for (const state of ["good", "bad"]) {
      const chosen = day.assessment === state;
      const el = $(state === "good" ? "p30-assess-good" : "p30-assess-bad");
      el.classList.toggle("p30-selected", chosen);
      el.setAttribute("aria-pressed", String(chosen));
    }
    const hasReflection = !!day.reflection?.trim();
    $("p30-reflection-indicator").hidden = !hasReflection;
    $("p30-rail-reflection-indicator").textContent = hasReflection ? "●" : "";
    if (document.activeElement !== $("p30-reflection")) $("p30-reflection").value = day.reflection || "";

    renderTasks("required", day.tasks.filter(task => task.kind === "required"), day.priorityId);
    renderTasks("optional", day.tasks.filter(task => task.kind === "optional"), day.priorityId);
    renderRoutines();
    renderCarry();
  }

  function taskAction(event) {
    const el = event.target.closest("[data-action]");
    if (!el) return;
    if ((el.dataset.action === "check") !== (event.type === "change")) return;
    const id = el.dataset.id;
    switch (el.dataset.action) {
      case "check": run(() => store.modifyTask(id, { done: el.checked })); break;
      case "priority": run(() => store.setPriority(store.summary(store.today()).priorityId === id ? null : id)); break;
      case "edit": {
        const task = store.summary(store.today()).tasks.find(t => t.id === id);
        if (!task) break;
        const title = window.prompt("Edit task", task.title);
        if (title !== null) run(() => store.modifyTask(id, { title }));
        break;
      }
      case "kind": {
        const task = store.summary(store.today()).tasks.find(t => t.id === id);
        if (task) run(() => store.modifyTask(id, { kind: task.kind === "required" ? "optional" : "required" }));
        break;
      }
      case "focus": window.location.assign(`focus.html?task=${encodeURIComponent(id)}`); break;
      case "delete": run(() => store.removeTask(id)); break;
      case "routine": run(() => store.setRoutineActive(id, el.dataset.active !== "true")); break;
      case "carry": if (run(() => store.carryForward(el.dataset.source))) selectView("tasks"); break;
      case "dismiss": run(() => store.dismissCarry(id)); break;
    }
  }

  try { store.initialize(); render(); }
  catch (error) { notice(`Storage unavailable: ${error.message}`, true); return; }

  document.addEventListener("click", event => {
    const target = event.target.closest("[data-open-view]");
    if (target) selectView(target.dataset.openView);
  });
  document.querySelectorAll(".p30-rail-item[data-panel]").forEach(button => {
    button.addEventListener("click", () => selectView(button.dataset.panel));
  });
  const rail = $("p30-nav-tasks").parentElement;
  rail.addEventListener("keydown", event => {
    if (!["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    const available = [...rail.querySelectorAll('[role="tab"]')].filter(item => !item.hidden);
    const position = available.indexOf(document.activeElement);
    if (position === -1) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? available.length - 1
      : (position + (["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1) + available.length) % available.length;
    selectView(available[next].dataset.panel, true);
  });

  $("p30-task-form").addEventListener("submit", event => {
    event.preventDefault();
    if (run(() => store.addTask($("p30-task-title").value, $("p30-task-kind").value))) {
      $("p30-task-form").reset();
      selectView("tasks");
    }
  });
  $("p30-routine-form").addEventListener("submit", event => {
    event.preventDefault();
    const days = [...$("p30-weekdays").querySelectorAll("input:checked")].map(input => Number(input.value));
    if (run(() => store.addRoutine($("p30-routine-title").value, $("p30-routine-kind").value, days))) {
      $("p30-routine-title").value = "";
    }
  });
  for (const id of ["p30-required-tasks", "p30-optional-tasks", "p30-routines", "p30-carry"]) {
    $(id).addEventListener("click", taskAction);
    if (id.endsWith("tasks")) $(id).addEventListener("change", taskAction);
  }
  $("p30-assess-good").addEventListener("click", () => run(() => store.setAssessment("good")));
  $("p30-assess-bad").addEventListener("click", () => run(() => store.setAssessment("bad")));
  $("p30-reflection-save").addEventListener("click", () => run(() => store.setReflection($("p30-reflection").value)));
  $("p30-export").addEventListener("click", () => run(() => store.exportBackup()));

  window.addEventListener("storage", () => { try { render(); } catch (error) { notice(error.message, true); } });
  window.addEventListener("focus", () => { try { render(); } catch (error) { notice(error.message, true); } });
  let activeDate = store.today();
  setInterval(() => {
    if (store.today() !== activeDate) {
      activeDate = store.today();
      try { render(); selectView("tasks"); notice("New day. Previous records are locked."); }
      catch (error) { notice(error.message, true); }
    }
  }, 15000);
  try { selectView(sessionStorage.getItem("p30_today_view") || "tasks"); }
  catch { selectView("tasks"); }
})();
