"use strict";
/* ---- notes ---- */
function renderNotes() {
  const t = TILES.notes; t.body.textContent = ""; t.body.style.padding = "6px 10px";
  const ta = el("textarea"); ta.value = store.get("notes", ""); ta.spellcheck = false;
  ta.placeholder = "scratchpad · autosaves locally";
  // save ~300 ms after typing stops (and straight away on blur or when the page goes away)
  let timer = 0;
  const save = () => {
    if (!timer) return;
    clearTimeout(timer); timer = 0; store.set("notes", ta.value);
    t.meta.textContent = "saved " + pad(new Date().getHours()) + ":" + pad(new Date().getMinutes());
  };
  ta.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(save, 300); });
  ta.addEventListener("blur", save);
  window.addEventListener("pagehide", save);
  ta.addEventListener("focus", () => {   // pick up anything another tab saved while this box was focused
    const v = store.get("notes", ""); if (v !== ta.value) ta.value = v;
    setFocus("notes");
  });
  t.body.append(ta); t.meta.textContent = "plain text";
}
