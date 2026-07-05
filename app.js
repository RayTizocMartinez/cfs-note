(() => {
  "use strict";

  const STORAGE_KEY = "fontrot.notes.v1";
  const FONT_COUNT = 9;

  /** @type {{id:string, title:string, text:string, updatedAt:number}[]} */
  let notes = [];
  let activeId = null;
  let saveTimer = null;

  const els = {
    noteList: document.getElementById("noteList"),
    emptyState: document.getElementById("emptyState"),
    newNoteBtn: document.getElementById("newNoteBtn"),
    titleInput: document.getElementById("titleInput"),
    deleteBtn: document.getElementById("deleteBtn"),
    editor: document.getElementById("editor"),
    statusLabel: document.getElementById("statusLabel"),
    charCount: document.getElementById("charCount"),
    fontLegend: document.getElementById("fontLegend"),
    brandMark: document.getElementById("brandMark"),
    menuBtn: document.getElementById("menuBtn"),
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    installBtn: document.getElementById("installBtn"),
  };

  // ---------------------------------------------------------
  // Storage
  // ---------------------------------------------------------

  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      notes = raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error("FONTROT: failed to read notes", e);
      notes = [];
    }
  }

  function persistNotes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      setStatus("saved");
    } catch (e) {
      console.error("FONTROT: failed to save notes", e);
      setStatus("save failed");
    }
  }

  function scheduleSave() {
    setStatus("editing…", true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNotes, 350);
  }

  function setStatus(text, dirty) {
    els.statusLabel.textContent = text;
    els.statusLabel.classList.toggle("dirty", !!dirty);
    els.statusLabel.classList.toggle("saved", !dirty);
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function randomFontClass() {
    return Math.floor(Math.random() * FONT_COUNT) + 1;
  }

  // Assign a random font to every character, but keep already-typed
  // characters stable across re-renders: diff the old and new text
  // (common prefix / common suffix), and only roll new dice for the
  // characters that actually changed in the middle.
  function computeDiffFonts(oldText, oldFonts, newText) {
    const maxPrefix = Math.min(oldText.length, newText.length);
    let prefix = 0;
    while (prefix < maxPrefix && oldText[prefix] === newText[prefix]) prefix++;

    let oldEnd = oldText.length;
    let newEnd = newText.length;
    while (oldEnd > prefix && newEnd > prefix && oldText[oldEnd - 1] === newText[newEnd - 1]) {
      oldEnd--;
      newEnd--;
    }

    const result = new Array(newText.length);
    for (let i = 0; i < prefix; i++) result[i] = oldFonts[i] || randomFontClass();
    for (let i = prefix; i < newEnd; i++) result[i] = randomFontClass();
    const tailLen = oldText.length - oldEnd;
    for (let i = 0; i < tailLen; i++) {
      result[newEnd + i] = oldFonts[oldEnd + i] || randomFontClass();
    }
    return result;
  }

  function ensureFonts(note) {
    if (!Array.isArray(note.fonts) || note.fonts.length !== note.text.length) {
      note.fonts = Array.from({ length: note.text.length }, randomFontClass);
    }
  }

  // ---------------------------------------------------------
  // Note list rendering
  // ---------------------------------------------------------

  function sortedNotes() {
    return [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function renderNoteList() {
    const list = sortedNotes();
    els.noteList.innerHTML = "";
    els.emptyState.hidden = list.length > 0;

    for (const note of list) {
      const li = document.createElement("li");
      li.className = "note-item" + (note.id === activeId ? " active" : "");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(note.id === activeId));
      li.dataset.id = note.id;

      const title = document.createElement("div");
      title.className = "note-item-title";
      title.textContent = note.title || "untitled";

      const meta = document.createElement("div");
      meta.className = "note-item-meta";
      meta.textContent = formatMeta(note);

      li.appendChild(title);
      li.appendChild(meta);
      li.addEventListener("click", () => {
        openNote(note.id);
        closeMobileSidebar();
      });

      els.noteList.appendChild(li);
    }
  }

  function formatMeta(note) {
    const len = note.text.length;
    const date = new Date(note.updatedAt);
    const time = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    return `${len} ch · ${time}`;
  }

  // ---------------------------------------------------------
  // Note CRUD
  // ---------------------------------------------------------

  function createNote() {
    const note = { id: uid(), title: "", text: "", fonts: [], updatedAt: Date.now() };
    notes.push(note);
    persistNotes();
    renderNoteList();
    openNote(note.id);
    els.titleInput.focus();
  }

  function openNote(id) {
    activeId = id;
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    ensureFonts(note);
    els.titleInput.value = note.title;
    renderEditorFromText(note.text, note.fonts);
    renderNoteList();
    setStatus("saved");
    els.editor.focus();
  }

  function deleteActiveNote() {
    if (!activeId) return;
    const note = notes.find((n) => n.id === activeId);
    const label = note && note.title ? `"${note.title}"` : "this note";
    if (!confirm(`Delete ${label}? This can't be undone.`)) return;

    notes = notes.filter((n) => n.id !== activeId);
    persistNotes();
    activeId = null;

    const next = sortedNotes()[0];
    if (next) {
      openNote(next.id);
    } else {
      els.titleInput.value = "";
      renderEditorFromText("", []);
      renderNoteList();
    }
  }

  function getActiveNote() {
    return notes.find((n) => n.id === activeId) || null;
  }

  // ---------------------------------------------------------
  // Per-character font rendering (the whole point)
  // ---------------------------------------------------------

  function getCaretOffset(el) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return el.textContent.length;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.endContainer)) return el.textContent.length;
    const pre = range.cloneRange();
    pre.selectNodeContents(el);
    pre.setEnd(range.endContainer, range.endOffset);
    return pre.toString().length;
  }

  function setCaretOffset(el, offset) {
    const sel = window.getSelection();
    const range = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    let remaining = offset;
    let node = null;

    while (walker.nextNode()) {
      const current = walker.currentNode;
      const len = current.textContent.length;
      if (remaining <= len) {
        node = current;
        break;
      }
      remaining -= len;
    }

    if (node) {
      range.setStart(node, remaining);
    } else {
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function renderEditorFromText(text, fonts) {
    els.editor.innerHTML = "";
    const frag = document.createDocumentFragment();
    for (let i = 0; i < text.length; i++) {
      const span = document.createElement("span");
      span.className = "fc-" + (fonts[i] || randomFontClass());
      span.textContent = text[i];
      frag.appendChild(span);
    }
    els.editor.appendChild(frag);
    updateCharCount(text.length);
  }

  function updateCharCount(n) {
    els.charCount.textContent = `${n} character${n === 1 ? "" : "s"}`;
  }

  function handleEditorInput() {
    const note = getActiveNote();
    if (!note) return;

    const newText = els.editor.textContent;
    const offset = getCaretOffset(els.editor);
    const newFonts = computeDiffFonts(note.text, note.fonts, newText);

    note.text = newText;
    note.fonts = newFonts;
    note.updatedAt = Date.now();

    renderEditorFromText(newText, newFonts);
    setCaretOffset(els.editor, Math.min(offset, newText.length));
    scheduleSave();
  }

  els.editor.addEventListener("input", handleEditorInput);

  // Enter should insert a literal newline character, not a new block element,
  // so the character-index math (and white-space: pre-wrap) stays simple.
  els.editor.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.execCommand("insertText", false, "\n");
    }
  });

  // Force plain-text paste so pasted content still gets the per-character treatment.
  els.editor.addEventListener("paste", (e) => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, text);
  });

  els.titleInput.addEventListener("input", () => {
    const note = getActiveNote();
    if (!note) return;
    note.title = els.titleInput.value;
    note.updatedAt = Date.now();
    scheduleSave();
    renderNoteList();
  });

  els.newNoteBtn.addEventListener("click", createNote);
  els.deleteBtn.addEventListener("click", deleteActiveNote);

  document.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "n") {
      e.preventDefault();
      createNote();
    }
  });

  // ---------------------------------------------------------
  // Mobile sidebar
  // ---------------------------------------------------------

  function openMobileSidebar() {
    els.sidebar.classList.add("open");
    els.sidebarBackdrop.hidden = false;
  }
  function closeMobileSidebar() {
    els.sidebar.classList.remove("open");
    els.sidebarBackdrop.hidden = true;
  }
  els.menuBtn.addEventListener("click", () => {
    els.sidebar.classList.contains("open") ? closeMobileSidebar() : openMobileSidebar();
  });
  els.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

  // ---------------------------------------------------------
  // Brand mark + legend: nine digits, nine hands
  // ---------------------------------------------------------

  function renderFontShowcase() {
    els.brandMark.innerHTML = "";
    els.fontLegend.innerHTML = "";
    for (let i = 1; i <= FONT_COUNT; i++) {
      const b = document.createElement("span");
      b.className = "fc-" + i;
      b.textContent = String(i);
      els.brandMark.appendChild(b);

      const l = document.createElement("span");
      l.className = "fc-" + i;
      l.textContent = String(i);
      els.fontLegend.appendChild(l);
    }
  }

  // ---------------------------------------------------------
  // PWA: service worker + install prompt
  // ---------------------------------------------------------

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((e) => {
        console.warn("FONTROT: service worker registration failed", e);
      });
    });
  }

  let deferredInstallPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    els.installBtn.hidden = false;
  });
  els.installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    els.installBtn.hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    els.installBtn.hidden = true;
  });

  // ---------------------------------------------------------
  // Boot
  // ---------------------------------------------------------

  function boot() {
    renderFontShowcase();
    loadNotes();

    const brandName = document.querySelector(".brand-name");
    if (brandName) {
      requestAnimationFrame(() => brandName.classList.add("glitch"));
    }

    if (notes.length === 0) {
      renderNoteList();
      renderEditorFromText("", []);
      return;
    }

    renderNoteList();
    openNote(sortedNotes()[0].id);
  }

  boot();
})();
