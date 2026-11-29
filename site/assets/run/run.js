// The #run showcase: switch proposals, drag to compare, pins tied to notes, three views.
const D = {
  a: {
    letter: "A", name: "the roast docket",
    concept: "Every bag leaves on a docket. The week is the brand: roast Tuesday, ship Wednesday.",
    alt: "Proposal A, the roast docket: Roast Tuesday, Ship Wednesday in condensed capitals beside a photograph of beans leaving the roaster, with a red rubber stamp",
    notes: [
      [12, 31, "The headline is the fact.", "Condensed capitals set like a printed form.", ["X08"]],
      [55, 73, "A rubber stamp", "printed over the photo: roasted in Gothenburg every Tuesday.", ["X17"]],
      [82, 36, "The work, not a cup.", "Beans leaving the drum, framed with a torn ticket edge.", ["A02", "W11"]],
      [48, 3, "Three facts", "in the top bar, read before anything else.", ["W01"]],
      [22, 70, "One word in outline:", "SHIP is the quiet word in the stack, so the two days stay loudest.", ["X08"]],
    ],
  },
  b: {
    letter: "B", name: "the label",
    concept: "The bag label is the brand. Each coffee gets its own colour and a cut-paper picture of where it grows.",
    alt: "Proposal B, the label: a serif headline, Three coffees, roasted on Tuesday, on deep green beside three fanned illustrated bag labels",
    notes: [
      [76, 45, "Illustrated labels,", "one colour and one flat picture per coffee: hills and jasmine, a volcano and an apple, two cups.", ["X01", "X03"]],
      [16, 47, "A soft display serif", "in two weights; the italic carries the fact.", ["X15"]],
      [91, 26, "A turning badge:", "small batch, roasted Tuesday, Gothenburg.", ["X14"]],
      [70, 78, "Spec rows with dot leaders", "taken from the bag-label references.", ["B01", "X09"]],
      [10, 91, "Two buttons only,", "an apricot action and an outline, on every screen.", ["X15"]],
    ],
  },
  c: {
    letter: "C", name: "pick by taste",
    concept: "People choose coffee by taste, not by country. The tasting notes are the headline, set like a Swiss poster.",
    alt: "Proposal C, pick by taste: the words Jasmine, Red apple and Hazelnut set huge in orange, red and brown, each pinned to its coffee and price",
    notes: [
      [18, 36, "Tasting notes are the headline,", "each in its coffee's colour. You choose by taste first.", ["W05", "X04"]],
      [41, 32, "Each word is pinned", "to its coffee, roast and price.", ["X12"]],
      [86, 45, "One round crop", "of the roaster, the only photo on the first screen.", ["X10"]],
      [57, 80, "A visible 12-column grid,", "drawn in hairlines like a poster's guides.", ["X11"]],
      [97.5, 73, "The promise set vertically", "along the edge: roasted Tuesday, shipped Wednesday.", ["X11"]],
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
    full.alt = `The whole of proposal ${d.letter}, top to bottom`;
    const phone = run.querySelector('[data-src="phone"]');
    phone.src = `img/run/phone-${dir}.webp`;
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
