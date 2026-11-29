// The #run showcase: switch proposals, drag to compare, pins tied to notes, three views.
const D = {
  a: {
    letter: "A", name: "the packshot", fullH: 3085, phoneH: 6603,
    concept: "Three coffees, three bags: each one shot like a studio still on the colour of its taste.",
    alt: "Proposal A, the packshot: Roasted on Tuesday, posted on Wednesday in a light italic serif over a dark roastery photograph, with a cream Halden bag standing like a studio still",
    notes: [
      [13, 22, "A light italic serif,", "46px at weight 300, measured from the anchor.", ["R01"]],
      [61, 34, "The bag as a packshot,", "standing in a dark still life, Halden's own label.", ["R01", "M01"]],
      [10, 55, "This week's coffees", "stacked as a list, the next ones dimmed until they turn.", ["R01"]],
      [44, 10, "A quiet nav:", "14px light sans over a 1px hairline.", ["R01"]],
      [55, 2.5, "A thin top bar", "with what is on the drum this week.", ["M01"]],
    ],
  },
  b: {
    letter: "B", name: "the roast day", fullH: 4172, phoneH: 7092,
    concept: "The schedule is the headline: roasted Tuesday, shipped Wednesday, set across the drum where it happens.",
    alt: "Proposal B, the roast day: Roasted Tuesday Shipped Wednesday in tall light capitals across a full-bleed photograph of beans leaving the drum, with a vertical rail at the right edge",
    notes: [
      [26, 42, "Tall light capitals", "across the photograph, sized and spaced from the anchor's display type.", ["R02"]],
      [97.5, 30, "A rail on the right edge:", "menu, free shipping set vertically, bag and language.", ["R02"]],
      [86, 88, "One short line and a boxed label", "instead of a row of buttons.", ["R02", "M03"]],
      [62, 55, "The work, full bleed:", "beans leaving the drum, nothing laid over them but the words.", ["R02"]],
      [5, 5, "A small condensed wordmark", "and nothing else at the top.", ["R02"]],
    ],
  },
  c: {
    letter: "C", name: "the corner roastery", fullH: 2543, phoneH: 6500,
    concept: "A roastery you can walk into in Majorna: the drum in a frame, the shop around it, this week's coffee on the counter.",
    alt: "Proposal C, the corner roastery: Halden Coffee in a soft heavy serif over a roastery photograph in a rounded frame on an apricot ground, with this week's coffee in a cream card",
    notes: [
      [12, 18, "A soft heavy serif,", "tight, over the photograph, as the anchor sets its name.", ["R03"]],
      [45, 50, "The drum in a frame:", "22px corners on an apricot ground.", ["R03", "M02"]],
      [82, 80, "This week's coffee", "on a cream card, ready to add.", ["R03"]],
      [92, 73, "Mono for the small print:", "the process, the roast, the price.", ["R03"]],
      [99, 40, "A coloured ground", "around the frame, one per section, as the anchor does.", ["R03"]],
    ],
  },
};

const run = document.getElementById("run");
if (run) {
  const stage = run.querySelector(".run__stage");
  const cmp = run.querySelector(".cmp");
  const range = run.querySelector(".cmp__range");
  const pins = run.querySelector("[data-pins]");
  const list = run.querySelector('[data-f="notes"]');
  const tabs = [...run.querySelectorAll(".run__tab")];
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const light = (n, on) => {
    run.querySelectorAll(`[data-n="${n}"]`).forEach((el) => el.classList.toggle("is-on", on));
  };

  function show(dir) {
    const d = D[dir];
    run.dataset.letter = d.letter;
    stage.dataset.dir = dir;
    tabs.forEach((t) => t.setAttribute("aria-pressed", t.dataset.dir === dir));
    const after = run.querySelector('[data-src="fold"]');
    after.src = `img/run/fold-${dir}-1440.webp`;
    after.srcset = `img/run/fold-${dir}-720.webp 720w, img/run/fold-${dir}-1440.webp 1440w`;
    after.alt = d.alt;
    const full = run.querySelector('[data-src="full"]');
    full.src = `img/run/full-${dir}-900.webp`;
    full.height = d.fullH;
    full.alt = `The whole of proposal ${d.letter}, top to bottom`;
    const phone = run.querySelector('[data-src="phone"]');
    phone.src = `img/run/phone-${dir}.webp`;
    phone.height = d.phoneH;
    phone.alt = `Proposal ${d.letter} at phone width`;
    run.querySelector('[data-f="concept"]').textContent = d.concept;
    const open = run.querySelector('[data-f="href"]');
    open.href = `samples/halden/${dir}.html`;
    open.firstChild.textContent = `Open proposal ${d.letter} live`;
    list.innerHTML = d.notes.map((n, i) => `<li data-n="${i + 1}"><b>${esc(n[2])}</b> ${esc(n[3])} ${n[4].map((r) => `<span class="run__ref">${r}</span>`).join(" ")}</li>`).join("");
    pins.innerHTML = d.notes.map((n, i) => `<button type="button" class="pin" data-n="${i + 1}" style="left:${n[0]}%;top:${Math.max(4, n[1])}%" aria-label="Note ${i + 1}: ${esc(n[2])} ${esc(n[3])}">${i + 1}</button>`).join("");
    if (typeof setPos === "function") setPos(range.value);
  }

  tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.dir)));

  const setPos = (v) => {
    cmp.style.setProperty("--pos", v + "%");
    pins.querySelectorAll(".pin").forEach((p) => p.classList.toggle("is-hidden", parseFloat(p.style.left) < v));
  };
  range.addEventListener("input", () => setPos(range.value));

  // pins sit above the range input; dragging still works on the rest of the frame
  pins.addEventListener("mouseover", (e) => { const p = e.target.closest(".pin"); if (p) light(p.dataset.n, true); });
  pins.addEventListener("mouseout", (e) => { const p = e.target.closest(".pin"); if (p) light(p.dataset.n, false); });
  pins.addEventListener("focusin", (e) => { const p = e.target.closest(".pin"); if (p) light(p.dataset.n, true); });
  pins.addEventListener("focusout", (e) => { const p = e.target.closest(".pin"); if (p) light(p.dataset.n, false); });
  pins.addEventListener("click", (e) => {
    const p = e.target.closest(".pin");
    if (!p) return;
    range.value = 0; setPos(0);
    const li = list.querySelector(`[data-n="${p.dataset.n}"]`);
    if (li) li.scrollIntoView({ block: "nearest" });
  });
  list.addEventListener("mouseover", (e) => { const li = e.target.closest("li"); if (li) light(li.dataset.n, true); });
  list.addEventListener("mouseout", (e) => { const li = e.target.closest("li"); if (li) light(li.dataset.n, false); });

  run.querySelectorAll(".run__view").forEach((b) => b.addEventListener("click", () => {
    run.querySelectorAll(".run__view").forEach((x) => x.setAttribute("aria-pressed", x === b));
    stage.dataset.view = b.dataset.view;
    run.querySelectorAll("[data-view-panel]").forEach((p) => { p.hidden = p.dataset.viewPanel !== b.dataset.view; });
  }));

  // the whole-page view scrolls both pages together, by share of their height
  const sc = [...run.querySelectorAll(".run__scroll")];
  let busy = false;
  sc.forEach((a) => a.addEventListener("scroll", () => {
    if (busy) return;
    busy = true;
    const f = a.scrollTop / Math.max(1, a.scrollHeight - a.clientHeight);
    sc.forEach((b) => { if (b !== a) b.scrollTop = f * (b.scrollHeight - b.clientHeight); });
    requestAnimationFrame(() => { busy = false; });
  }));

  show("a");
  setPos(range.value);
}
