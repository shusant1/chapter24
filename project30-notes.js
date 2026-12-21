/* Project30 Notes v1 — separate from midnight-locked daily results. */
(() => {
  "use strict";
  const KEY = "p30_notes_v1";
  const MAX_ITEMS = 1500;
  const MAX_TITLE = 120;
  const MAX_BODY = 8000;
  const uuid = () => typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value.filter(n => n && typeof n.id === "string") : [];
    } catch { return []; }
  };
  const emit = () => {
    window.dispatchEvent(new Event("p30:notes-changed"));
    window.dispatchEvent(new CustomEvent("p30:changed", { detail: { key: KEY } }));
  };
  const write = items => {
    if (items.length > MAX_ITEMS) throw new Error("Notes storage limit reached. Archive or export older notes before adding more.");
    localStorage.setItem(KEY, JSON.stringify(items));
    emit();
  };
  const check = (title, body) => {
    title = String(title || "").trim();
    body = String(body || "").trim();
    if (!title && !body) throw new Error("Write something before saving.");
    if (title.length > MAX_TITLE) throw new Error(`Titles can be up to ${MAX_TITLE} characters.`);
    if (body.length > MAX_BODY) throw new Error(`Notes can be up to ${MAX_BODY} characters.`);
    return { title, body };
  };
  const localDate = timestamp => {
    const d = new Date(timestamp);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };
  const all = () => read().sort((a,b) => Number(b.pinned)-Number(a.pinned) || b.updatedAt-a.updatedAt);
  const get = id => read().find(n => n.id === id) || null;
  const counts = () => {
    const items = read();
    return { inbox: items.filter(n => !n.archived && n.type === "capture").length,
      library: items.filter(n => !n.archived && n.type === "note").length,
      pinned: items.filter(n => !n.archived && n.pinned).length,
      archived: items.filter(n => n.archived).length };
  };
  function create({ title = "", body = "", type = "note", source = "" } = {}) {
    ({title,body} = check(title,body));
    if (!["capture","note"].includes(type)) throw new Error("Invalid note type.");
    const now = Date.now();
    const item = { id:uuid(), type, title, body, source:String(source).slice(0,75),
      pinned:false, archived:false, createdAt:now, updatedAt:now, convertedTaskId:null };
    const items = read(); items.unshift(item); write(items);
    return item;
  }
  const capture = (text, source = "") => {
    text = String(text || "").trim();
    if (!text || text.length > 1000) throw new Error("Quick Capture must be 1–1,000 characters.");
    return create({body:text,type:"capture",source});
  };
  function update(id, patch) {
    const items = read();
    const item = items.find(n => n.id === id);
    if (!item) throw new Error("Note not found.");
    if (Object.hasOwn(patch,"title") || Object.hasOwn(patch,"body")) {
      const cleaned = check(Object.hasOwn(patch,"title") ? patch.title : item.title,
        Object.hasOwn(patch,"body") ? patch.body : item.body);
      item.title = cleaned.title; item.body = cleaned.body;
    }
    if (Object.hasOwn(patch,"type")) {
      if (!["capture","note"].includes(patch.type)) throw new Error("Invalid note type.");
      item.type = patch.type;
    }
    if (Object.hasOwn(patch,"archived")) item.archived = !!patch.archived;
    if (Object.hasOwn(patch,"pinned")) item.pinned = !!patch.pinned;
    item.updatedAt = Date.now();
    write(items); return item;
  }
  function remove(id) {
    const items = read();
    if (!items.some(n => n.id === id)) throw new Error("Note not found.");
    write(items.filter(n => n.id !== id));
  }
  function convertToTask(id, kind = "required") {
    const item = get(id);
    if (!item || item.archived) throw new Error("This note is not available.");
    if (item.convertedTaskId) throw new Error("This note was already converted to a task.");
    if (!["required","optional"].includes(kind)) throw new Error("Invalid task category.");
    const data = window.Project30Data;
    if (!data) throw new Error("Today is unavailable on this page.");
    const before = new Set(data.summary(data.today()).tasks.map(t => t.id));
    const firstLine = item.body.split(/\r?\n/).map(s => s.trim()).find(Boolean) || "";
    const title = (item.title || firstLine).slice(0,160).trim();
    if (!title) throw new Error("Enter a title before converting.");
    // addTask enforces the strict day-lock. Notes remain editable separately.
    const result = data.addTask(title, kind);
    const added = result.tasks.find(t => !before.has(t.id) && t.title === title);
    if (!added) throw new Error("Task saved, but its link could not be found. Check Today.");
    const items = read();
    const original = items.find(n => n.id === id);
    if (original) {
      original.convertedTaskId = added.id;
      original.convertedAt = Date.now();
      original.type = "note";
      original.updatedAt = Date.now();
      write(items);
    }
    return { taskId:added.id, title };
  }
  const forDate = date => read().filter(n => localDate(n.createdAt) === date && !n.archived)
    .sort((a,b) => b.createdAt-a.createdAt);
  window.Project30Notes = { all, get, counts, create, capture, update, remove, convertToTask, forDate, localDate };
})();
