// Page behaviour: the nav (scrolled hairline, phone menu), the hero frame that steps through before / A / B / C, and
// the ARIA tab sets for the modes and the run folder. Nothing here is needed to read the page: without the script the
// first slide, first mode and first file stay visible.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- nav ---------- */
const nav = document.querySelector("[data-nav]");
if (nav) {
  // the nav turns dark over the dark bands (the trailer, install, the footer)
  const darks = [...document.querySelectorAll(".reel, .sec--dark, .foot")];
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      nav.toggleAttribute("data-scrolled", scrollY > 8);
      const y = nav.offsetHeight / 2;
      nav.toggleAttribute("data-dark", darks.some((d) => { const r = d.getBoundingClientRect(); return r.top <= y && r.bottom > y; }));
    });
  };
  addEventListener("resize", onScroll);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const btn = nav.querySelector("[data-menu-btn]");
  const menu = document.getElementById("menu");
  const setOpen = (open) => {
    btn.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
    document.documentElement.style.overflow = open ? "hidden" : "";
  };
  btn?.addEventListener("click", () => setOpen(btn.getAttribute("aria-expanded") !== "true"));
  menu?.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") { setOpen(false); btn.focus(); }
  });
  matchMedia("(min-width: 901px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });
}

/* ---------- hero frame ---------- */
const show = document.querySelector("[data-show]");
if (show) {
  const slides = [...show.querySelectorAll("[data-slide]")];
  const tos = [...show.querySelectorAll("[data-show-to]")];
  const play = show.querySelector("[data-show-play]");
  const url = show.querySelector("[data-show-url]");
  const cap = show.querySelector("[data-show-cap]");
  const score = show.querySelector("[data-show-score]");
  const timer = show.querySelector("[data-show-timer]");
  const MS = 5000;
  show.style.setProperty("--show-ms", MS + "ms");
  let at = 0, playing = !reduce.matches, visible = false, t = 0;

  const go = (i) => {
    at = (i + slides.length) % slides.length;
    slides.forEach((s, n) => s.classList.toggle("is-on", n === at));
    tos.forEach((b, n) => b.setAttribute("aria-pressed", String(n === at)));
    const s = slides[at];
    url.textContent = s.dataset.url;
    cap.textContent = s.dataset.cap;
    score.textContent = at === 0 ? "14" : "0";
    show.dataset.at = String(at);
    arm();
  };
  const arm = () => {
    clearTimeout(t);
    const on = playing && visible;
    show.classList.remove("is-playing");
    if (!on) return;
    void timer.offsetWidth; // restart the timer line
    show.classList.add("is-playing");
    t = setTimeout(() => go(at + 1), MS);
  };
  const setPlaying = (on) => {
    playing = on;
    play.setAttribute("aria-pressed", String(on));
    play.setAttribute("aria-label", on ? "Pause the slideshow" : "Play the slideshow");
    arm();
  };

  tos.forEach((b, n) => b.addEventListener("click", () => { setPlaying(false); go(n); }));
  play.addEventListener("click", () => setPlaying(!playing));
  show.addEventListener("focusin", (e) => { if (!e.target.closest("[data-show-play]")) setPlaying(false); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; arm(); }, { threshold: 0.35 }).observe(show);
  reduce.addEventListener("change", () => { if (reduce.matches) setPlaying(false); });
  setPlaying(playing);
  go(0);
}

/* ---------- tab sets ---------- */
for (const set of document.querySelectorAll("[data-modes], [data-files]")) {
  const tabs = [...set.querySelectorAll('[role="tab"]')];
  const vertical = set.querySelector('[aria-orientation="vertical"]') && matchMedia("(min-width: 901px)");
  const select = (tab, focus) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (e) => {
      const keys = { Home: 0, End: tabs.length - 1, ArrowRight: i + 1, ArrowLeft: i - 1 };
      if (vertical && vertical.matches) Object.assign(keys, { ArrowDown: i + 1, ArrowUp: i - 1 });
      const n = keys[e.key];
      if (n === undefined) return;
      e.preventDefault();
      select(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
}
