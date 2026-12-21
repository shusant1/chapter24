/* Project30: one local, date-locked source of truth. Version 1. */
(() => {
  "use strict";
  const PREFIX = "p30_day_v1_";
  const START = "p30_start_v1";
  const ROUTINES = "p30_routines_v1";
  const DISMISSED = "p30_dismissed_v1";
  const pad = number => String(number).padStart(2, "0");
  const nextDay = date => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
  const read = (key, fallback) => { try { const text = localStorage.getItem(key); return text === null ? fallback : JSON.parse(text); } catch { return fallback; } };
  const write = (key, data) => {
    localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent("p30:changed", { detail: { key } }));
  };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const isDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && !Number.isNaN(new Date(`${value}T12:00:00`).getTime());
  const startDate = () => localStorage.getItem(START);
  const activeDate = date => isDate(date) && !!startDate() && date >= startDate() && date <= today();
  const editable = date => date === today() && activeDate(date);
  const requireToday = date => { if (!editable(date)) throw new Error("This day is locked. Only today's records can be changed."); };
  const fresh = date => ({ date, tasks: [], priorityId: null, assessment: "bad", reflection: "" });
  const record = date => (isDate(date) ? read(PREFIX + date, null) : null);
  const routines = () => read(ROUTINES, []);
  const weekdays = date => new Date(`${date}T12:00:00`).getDay(); // Sunday = 0
  const taskFrom = (title, kind, extra = {}) => ({ id: uid(), title: title.trim(), kind, done: false, ...extra });

  function ensureToday() {
    const date = today();
    requireToday(date);
    const day = record(date) || fresh(date);
    let changed = !record(date);
    for (const routine of routines()) {
      if (!routine.active || routine.createdDate > date || (routine.resumeFrom && routine.resumeFrom > date) || !routine.days.includes(weekdays(date))) continue;
      if (day.tasks.some(task => task.routineId === routine.id)) continue;
      day.tasks.push(taskFrom(routine.title, routine.kind, { routineId: routine.id }));
      changed = true;
    }
    if (changed) write(PREFIX + date, day);
    return day;
  }

  function initialize() {
    if (!startDate()) localStorage.setItem(START, today());
    return ensureToday();
  }
  function summary(date) {
    const day = record(date) || fresh(date);
    const required = day.tasks.filter(t => t.kind === "required");
    const optional = day.tasks.filter(t => t.kind === "optional");
    const requiredDone = required.filter(t => t.done).length;
    const optionalDone = optional.filter(t => t.done).length;
    const managed = activeDate(date);
    return {
      date, managed, locked: date < today(), future: date > today(),
      tasks: day.tasks, priorityId: day.priorityId, reflection: day.reflection,
      requiredTotal: required.length, requiredDone, optionalTotal: optional.length, optionalDone,
      requiredPercent: required.length ? Math.round(100 * requiredDone / required.length) : 0,
      optionalPercent: optional.length ? Math.round(100 * optionalDone / optional.length) : 0,
      overallPercent: day.tasks.length ? Math.round(100 * (requiredDone + optionalDone) / day.tasks.length) : 0,
      outcome: !managed ? null : required.length > 0 && requiredDone === required.length ? "good" : "bad",
      assessment: !managed ? null : day.assessment === "good" ? "good" : "bad"
    };
  }
  function changeDay(mutator) {
    const date = today(); requireToday(date);
    const day = ensureToday();
    mutator(day);
    write(PREFIX + date, day);
    return summary(date);
  }
  function addTask(title, kind = "required") {
    title = String(title || "").trim();
    if (!title || title.length > 160) throw new Error("Enter a task between 1 and 160 characters.");
    if (!['required','optional'].includes(kind)) throw new Error("Invalid task category.");
    return changeDay(day => day.tasks.push(taskFrom(title, kind)));
  }
  function modifyTask(id, patch) {
    return changeDay(day => {
      const task = day.tasks.find(item => item.id === id);
      if (!task) throw new Error("Task not found.");
      if (Object.hasOwn(patch, "title")) {
        const title = String(patch.title || "").trim();
        if (!title || title.length > 160) throw new Error("Task title must have 1–160 characters.");
        task.title = title;
      }
      if (Object.hasOwn(patch, "done")) task.done = !!patch.done;
      if (Object.hasOwn(patch, "kind")) {
        if (!['required','optional'].includes(patch.kind)) throw new Error("Invalid category.");
        task.kind = patch.kind;
        if (day.priorityId === id && task.kind !== "required") day.priorityId = null;
      }
    });
  }
  function removeTask(id) {
    return changeDay(day => {
      day.tasks = day.tasks.filter(task => task.id !== id);
      if (day.priorityId === id) day.priorityId = null;
    });
  }
  function setPriority(id) {
    return changeDay(day => {
      if (id !== null && !day.tasks.some(t => t.id === id && t.kind === "required")) throw new Error("Top Priority must be a commitment.");
      day.priorityId = id;
    });
  }
  function setAssessment(state) {
    if (!['good','bad'].includes(state)) throw new Error("Choose Met or Missed.");
    return changeDay(day => { day.assessment = state; });
  }
  function setReflection(text) {
    if (String(text).length > 3000) throw new Error("Reflection is limited to 3,000 characters.");
    return changeDay(day => { day.reflection = String(text); });
  }
  function addRoutine(title, kind, days) {
    title = String(title || "").trim();
    days = [...new Set(days.map(Number))].filter(n => Number.isInteger(n) && n >= 0 && n <= 6);
    if (!title || title.length > 160 || !days.length || !['required','optional'].includes(kind)) throw new Error("Enter a title, category, and at least one weekday.");
    const all = routines();
    all.push({ id: uid(), title, kind, days, active: true, createdDate: today() });
    write(ROUTINES, all);
    ensureToday();
  }
  function setRoutineActive(id, active) {
    const all = routines();
    const routine = all.find(r => r.id === id);
    if (!routine) throw new Error("Recurring task not found.");
    routine.active = !!active;
    if (active) routine.resumeFrom = nextDay(today());
    write(ROUTINES, all); // Today's existing copy remains unchanged.
  }
  function pastRecords() {
    const records = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(PREFIX)) {
        const date = key.slice(PREFIX.length);
        if (activeDate(date) && date < today()) {
          const data = record(date);
          if (data && Array.isArray(data.tasks)) records.push(data);
        }
      }
    }
    return records.sort((a,b) => b.date.localeCompare(a.date));
  }
  function carryCandidates() {
    const excluded = new Set(read(DISMISSED, []));
    const existing = ensureToday().tasks;
    const alreadyCarried = new Set(existing.map(t => t.carriedFrom).filter(Boolean));
    // Never repeatedly offer a source task that was moved on a previous day.
    for (const day of pastRecords()) for (const task of day.tasks) if (task.carriedFrom) alreadyCarried.add(task.carriedFrom);
    const currentRoutines = new Set(existing.map(t => t.routineId).filter(Boolean));
    return pastRecords().flatMap(day => day.tasks.filter(task => {
      const source = `${day.date}|${task.id}`;
      return !task.done && !excluded.has(source) && !alreadyCarried.has(source) && !(task.routineId && currentRoutines.has(task.routineId));
    }).map(task => ({ ...task, source: `${day.date}|${task.id}`, fromDate: day.date })));
  }
  function carryForward(source) {
    const item = carryCandidates().find(candidate => candidate.source === source);
    if (!item) throw new Error("This task is no longer available to carry forward.");
    return changeDay(day => day.tasks.push(taskFrom(item.title, item.kind, { carriedFrom: source })));
  }
  function dismissCarry(source) {
    const dismissed = new Set(read(DISMISSED, []));
    dismissed.add(source);
    write(DISMISSED, [...dismissed]);
  }
  function exportBackup() {
    const saved = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("p30_") || key?.startsWith("calendar_day_") || key?.startsWith("project30.chapter.")) saved[key] = localStorage.getItem(key);
    }
    const blob = new Blob([JSON.stringify({ app: "Chapter24", exportedAt: new Date().toISOString(), data: saved }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `chapter24-backup-${today()}.json`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  window.Project30Data = {
    today, startDate, initialize, summary, isManagedDate: activeDate, ensureToday,
    addTask, modifyTask, removeTask, setPriority, setAssessment, setReflection,
    listRoutines: routines, addRoutine, setRoutineActive,
    carryCandidates, carryForward, dismissCarry, exportBackup
  };
})();
