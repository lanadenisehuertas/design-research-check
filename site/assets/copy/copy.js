// Install blocks: one tab per agent, each with exact text and a Copy button. The copied text is the code element's own
// text (the "$ " prompts are CSS, so they are never copied). Copy uses the Clipboard API, then a hidden textarea and
// execCommand, then selects the text so it can be copied by hand. Tabs follow the ARIA tabs pattern (arrows, Home, End).
function select(node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

async function copyText(text, node) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.append(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (ok) return true;
  } catch {}
  select(node); // last resort: the text is selected, ready for Ctrl+C
  return false;
}

for (const block of document.querySelectorAll("[data-copy]")) {
  const tabs = Array.from(block.querySelectorAll('[role="tab"]'));
  const show = (tab, focus) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => show(tab));
    tab.addEventListener("keydown", (e) => {
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault();
      show(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
  for (const btn of block.querySelectorAll("[data-copy-btn]")) {
    const code = btn.closest("[role='tabpanel']").querySelector("code");
    const label = btn.querySelector("span") || btn;
    let timer = 0;
    btn.addEventListener("click", async () => {
      const text = Array.from(code.querySelectorAll(".cp__ln")).map((l) => l.textContent).join("\n") || code.textContent;
      const ok = await copyText(text, code);
      label.textContent = ok ? "Copied" : "Press Ctrl+C";
      btn.classList.toggle("is-done", ok);
      clearTimeout(timer);
      timer = setTimeout(() => { label.textContent = "Copy"; btn.classList.remove("is-done"); }, 1800);
    });
  }
}
