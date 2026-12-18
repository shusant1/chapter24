/* Project 30 — Chapter. Separate quote data; no changes to calendar storage. */
(() => {
  "use strict";

  const BAG_KEY = "project30.chapter.shufflebag.v1";
  const IMPORT_KEY = "project30.chapter.imported_library.v1";
  const SOURCE = "content/chapter-content.json";
  const KIND_LABELS = {
    impact: "THE OPENING", hard_truth: "THE TRUTH", philosophy: "PERSPECTIVE",
    wisdom: "WISDOM", biology: "THE SCIENCE", anime: "ANOTHER STORY",
    reflection: "INNER MONOLOGUE", motivation: "THE NEXT STEP", perspective: "LOOK AGAIN",
    closing: "THE LAST WORD", discipline: "THE PRACTICE", psychology: "THE MIND"
  };
  const VARIANTS = new Set(["paper", "muted-sand", "muted-blue", "ink-dark"]);
  const LAYOUTS = ["layout-a", "layout-b", "layout-c"];
  const preview = window.Project30ChapterPreview;
  let library = null;
  let activeChapter = null;
  let transitioning = false;
  let renderCounter = 0;
  let volatileBag = null;

  const byId = (id) => document.getElementById(id);
  const spreadEl = byId("chapter-spread");
  const statusEl = byId("chapter-status");
  const importButton = byId("import-library");
  const fileInput = byId("library-file");
  const pageEl = byId("chapter-page");

  function storedRead(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function storedWrite(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (_) { return false; }
  }
  function parseSafe(str) { try { return JSON.parse(str); } catch (_) { return null; } }

  // Treat user-provided text as plain text, never HTML. This also prevents
  // malformed content from breaking an entire spread.
  function validateLibrary(raw) {
    if (!raw || !Array.isArray(raw.chapters)) return null;
    const chapters = raw.chapters.flatMap((chapter, index) => {
      if (!chapter || !Array.isArray(chapter.panels) || chapter.panels.length < 1) return [];
      const panels = chapter.panels.slice(0, 10).flatMap((panel, pi) => {
        if (!panel || typeof panel.text !== "string" || !panel.text.trim()) return [];
        return [{
          id: String(panel.id || `${index}-${pi}`).slice(0, 50),
          kind: String(panel.kind || "reflection").replace(/[^a-z_]/g, "").slice(0, 24),
          text: panel.text.trim().slice(0, 1300),
          variant: VARIANTS.has(panel.variant) ? panel.variant : "paper"
        }];
      });
      if (panels.length < 1) return [];
      return [{
        id: String(chapter.id || `chapter-${index}`).slice(0, 100),
        number: String(chapter.chapter_number || String(index + 1).padStart(3, "0")).slice(0, 8),
        title: String(chapter.title || `CHAPTER ${index + 1}`).slice(0, 140),
        theme: String(chapter.theme || "Another perspective").slice(0, 140),
        panels
      }];
    });
    if (chapters.length === 0) return null;
    const ids = new Set();
    for (const ch of chapters) {
      if (ids.has(ch.id)) return null;
      ids.add(ch.id);
    }
    return { chapters };
  }

  function shuffled(array) {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function drawNextChapter() {
    const ids = library.chapters.map(ch => ch.id);
    const signature = ids.join("|");
    let state = parseSafe(storedRead(BAG_KEY)) || volatileBag;
    if (!state || state.signature !== signature || !Array.isArray(state.remaining)) {
      state = { signature, remaining: [], last: null };
    }
    if (!state.remaining.length) {
      state.remaining = shuffled(ids);
      if (state.remaining.length > 1 && state.remaining[state.remaining.length - 1] === state.last) {
        [state.remaining[0], state.remaining[state.remaining.length - 1]] =
          [state.remaining[state.remaining.length - 1], state.remaining[0]];
      }
    }
    const nextId = state.remaining.pop();
    state.last = nextId;
    storedWrite(BAG_KEY, JSON.stringify(state));
    volatileBag = state;
    return library.chapters.find(ch => ch.id === nextId) || library.chapters[0];
  }

  function createEmphasizedText(element, panel) {
    const value = panel.text.trim();
    if (panel.kind !== "impact" && panel.kind !== "closing") {
      element.textContent = value;
      return;
    }
    // Split only at sentence boundaries or explicit punctuation to preserve meaning.
    const match = value.match(/^(.+?[.!?])\s+(.+)$/);
    if (match) {
      const first = document.createElement("span");
      first.textContent = match[1];
      const second = document.createElement("strong");
      second.className = "impact-last";
      second.textContent = match[2];
      element.append(first, second);
    } else {
      element.textContent = value;
    }
  }

  function createPanel(panel, index) {
    const article = document.createElement("article");
    const kind = Object.prototype.hasOwnProperty.call(KIND_LABELS, panel.kind) ? panel.kind : "reflection";
    article.className = `thought-panel kind-${kind} variant-${panel.variant}`;
    article.style.setProperty("--panel-index", index);
    article.setAttribute("aria-label", `Panel ${index + 1} of 10`);

    const tag = document.createElement("span");
    tag.className = "panel-kind";
    tag.textContent = KIND_LABELS[kind];
    const body = document.createElement("p");
    body.className = "panel-body";
    createEmphasizedText(body, panel);
    const number = document.createElement("span");
    number.className = "panel-number";
    number.setAttribute("aria-hidden", "true");
    number.textContent = String(index + 1).padStart(2, "0");
    article.append(tag, body, number);
    return article;
  }

  function render(chapter) {
    if (!chapter) return;
    activeChapter = chapter;
    const layout = LAYOUTS[renderCounter++ % LAYOUTS.length];
    spreadEl.className = `chapter-spread ${layout}`;
    spreadEl.replaceChildren(...chapter.panels.map(createPanel));
    byId("spread-number").textContent = `CHAPTER ${chapter.number}`;
    byId("spread-theme").textContent = chapter.title;
    byId("spread-title").textContent = `${chapter.title}: ${chapter.theme}`;
    byId("spread-footer-right").textContent = `${String(chapter.panels.length).padStart(2, "0")} PANELS  ◇  END`;
    document.title = `${chapter.title.replace(/\b\w/g, m => m.toUpperCase()).toLowerCase().replace(/\b\w/g, m => m.toUpperCase())} · Chapter · Project 30`;
  }

  function updateLibraryUi(isPreview) {
    const chapters = library.chapters.length;
    const total = library.chapters.reduce((sum,ch) => sum + ch.panels.length,0);
    byId("chapter-library-count").textContent = isPreview
      ? `PREVIEW · ${chapters} CHAPTERS`
      : `${String(chapters).padStart(2, "0")} CHAPTERS · ${total} THOUGHTS`;
    // Visible only if the user is using the limited preview. On file://,
    // one-time importing the JSON is needed because browsers block fetch().
    importButton.hidden = !isPreview;
  }

  function activate(raw, isPreview) {
    const parsed = validateLibrary(raw);
    if (!parsed) return false;
    const previousIds = library?.chapters.map(ch=>ch.id).join("|");
    const newIds = parsed.chapters.map(ch=>ch.id).join("|");
    library = parsed;
    updateLibraryUi(isPreview);
    if (newIds !== previousIds || !activeChapter) render(drawNextChapter());
    return true;
  }

  async function loadLibrary() {
    const saved = parseSafe(storedRead(IMPORT_KEY));
    const savedValid = validateLibrary(saved);
    if (savedValid && savedValid.chapters.length > 2) activate(saved, false);
    else activate(preview, true);

    try {
      const response = await fetch(SOURCE, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const contents = await response.json();
      const checked = validateLibrary(contents);
      if (!checked) throw new Error("Invalid JSON schema");
      if (savedValid && checked.chapters.length < savedValid.chapters.length) return;
      activate(contents, checked.chapters.length <= 2);
    } catch (_) {
      // A double-clicked file:// website can still display the preview.
      // Users can import a complete library once into browser storage.
    }
  }

  async function nextChapter() {
    if (!library || transitioning) return;
    transitioning = true;
    document.querySelectorAll("[data-next-chapter]").forEach(btn => btn.disabled = true);
    spreadEl.classList.add("turning");
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await new Promise(resolve => setTimeout(resolve, 190));
    }
    render(drawNextChapter());
    statusEl.textContent = `Showing chapter ${activeChapter.number}, ${activeChapter.title.toLowerCase()}.`;
    transitioning = false;
    document.querySelectorAll("[data-next-chapter]").forEach(btn => btn.disabled = false);
    if (pageEl.getBoundingClientRect().top < -140) {
      pageEl.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    }
  }

  document.querySelectorAll("[data-next-chapter]").forEach(button => {
    button.addEventListener("click", nextChapter);
  });
  importButton.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      const checked = validateLibrary(raw);
      if (!checked) throw new Error("The JSON must contain a chapters array with panels and text.");
      if (!storedWrite(IMPORT_KEY, JSON.stringify(raw))) {
        throw new Error("Browser storage is unavailable. Please use a local web server and replace content/chapter-content.json instead.");
      }
      activate(raw, false);
      statusEl.textContent = `Loaded ${checked.chapters.length} chapters. The library is saved in this browser.`;
    } catch (error) {
      statusEl.textContent = `Could not load library: ${error.message}`;
    }
    fileInput.value = "";
  });
  pageEl.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") return;
    const rect = pageEl.getBoundingClientRect();
    pageEl.style.setProperty("--paper-x", `${((event.clientX-rect.left)/rect.width*100).toFixed(1)}%`);
    pageEl.style.setProperty("--paper-y", `${((event.clientY-rect.top)/rect.height*100).toFixed(1)}%`);
  }, { passive:true });

  if (window.Project30?.updateNavLinks) window.Project30.updateNavLinks(window.Project30.selectedMonth());
  loadLibrary();
  window.addEventListener("pageshow", event => {
    // When restored from back/forward cache, reopening Chapter still shows a new spread.
    if (event.persisted && library) render(drawNextChapter());
  });
})();
