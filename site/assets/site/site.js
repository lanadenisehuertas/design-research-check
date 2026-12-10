/* design-research-check landing. Scroll drives the story; every scroll moment also has buttons,
   keys and a finished still state (no script, reduced motion). Transform and opacity only. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  var vh = function () { return window.innerHeight; };
  var jobs = [];
  var queued = false;
  /* Each job measures and returns its writes; every read runs before any write, so a frame lays out once. */
  function frame() { queued = false; jobs.map(function (j) { return j(); }).forEach(function (w) { if (w) w(); }); }
  function request() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* Scroll stops: one invisible snap point per step, so a pinned section settles on a step instead of between two */
  function snaps(track, n) {
    if (reduce) return;
    document.documentElement.classList.add("snaps");
    if (getComputedStyle(track).position === "static") track.style.position = "relative";
    var marks = [];
    for (var i = 0; i < n; i++) { var m = document.createElement("i"); m.className = "snap"; m.setAttribute("aria-hidden", "true"); track.appendChild(m); marks.push(m); }
    function place() { var span = track.offsetHeight - vh(); marks.forEach(function (m, i) { m.style.top = Math.round(span * (i + 0.5) / n) + "px"; }); }
    place(); window.addEventListener("resize", place);
  }

  /* Header rule once the page moves */
  var top = document.querySelector(".top");
  jobs.push(function () { var on = window.scrollY > 8; return function () { top.classList.toggle("scrolled", on); }; });

  /* Hero: cards rise in once, lean with the pointer and lift away as the page scrolls */
  var hero = document.querySelector(".hero"), drift = document.querySelector(".drift");
  if (hero && drift && !reduce) {
    /* Near cards land first, then mid, then far: depth read in the order the eye should take it. */
    var tier = function (f) { return f.classList.contains("near") ? 0 : f.classList.contains("mid") ? 1 : 2; };
    [].slice.call(drift.querySelectorAll("figure")).map(function (f, i) { return [tier(f), i, f]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).forEach(function (t, k) { t[2].style.setProperty("--k", k); });
    var lastSp = "";
    jobs.push(function () {
      var r = hero.getBoundingClientRect();
      var sp = clamp(-r.top / (r.height * 0.9), 0, 1).toFixed(3);
      if (sp === lastSp) return;
      return function () { lastSp = sp; drift.style.setProperty("--sp", sp); };
    });
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      drift.style.setProperty("--py", x * 6 + "deg");
      drift.style.setProperty("--px", y * -6 + "deg");
      /* Depth parallax: near cards follow the pointer most, far ones barely */
      drift.style.setProperty("--mx", (x * 2).toFixed(3));
      drift.style.setProperty("--my", (y * 2).toFixed(3));
    });
    hero.addEventListener("pointerleave", function () { drift.style.setProperty("--mx", 0); drift.style.setProperty("--my", 0); });

    /* Idle float: each card on its own period and phase, so the field never moves in step */
    [].slice.call(drift.querySelectorAll(".f")).forEach(function (f, i) {
      f.style.setProperty("--bd", (6 + (i * 1.37) % 3).toFixed(2) + "s");
      f.style.setProperty("--bdl", (-(i * 2.3) % 6).toFixed(2) + "s");
    });

    /* Scores count up as each card lands */
    drift.addEventListener("animationend", function (e) {
      if (e.animationName !== "rise-in" || e.target.tagName !== "FIGURE") return;
      [].slice.call(e.target.querySelectorAll(".n[data-to]")).forEach(function (n) {
        var to = +n.getAttribute("data-to"), t0 = performance.now();
        (function tick(now) {
          var t = clamp((now - t0) / 900, 0, 1), v = Math.round(to * (1 - Math.pow(1 - t, 3)));
          n.textContent = v;
          if (t < 1) requestAnimationFrame(tick);
        })(t0);
      });
    });

    /* Loops stop when the hero is off-screen; the button stops them for good */
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { hero.classList.toggle("off", !es[0].isIntersecting); }).observe(hero);
    var toggle = hero.querySelector(".motion-toggle");
    if (toggle) toggle.addEventListener("click", function () {
      var still = document.documentElement.classList.toggle("still");
      toggle.setAttribute("aria-pressed", still ? "true" : "false");
      toggle.textContent = still ? "Play motion" : "Pause motion";
    });
  }

  /* The measuring box on the headline prints the headline's own size, line height, weight and family, read here */
  document.querySelectorAll("[data-measure]").forEach(function (s) {
    var h = s.closest("h1");
    function put() {
      var c = getComputedStyle(h), size = Math.round(parseFloat(c.fontSize)), lh = Math.round(parseFloat(c.lineHeight)) || size;
      s.setAttribute("data-m", size + " / " + lh + " px · " + c.fontWeight + (window.innerWidth > 600 ? " · " + c.fontFamily.split(",")[0].replace(/["']/g, "") : ""));
    }
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(put);
    window.addEventListener("resize", put);
  });

  /* Story: the pinned drawing builds one step per scroll stop */
  document.querySelectorAll("[data-story]").forEach(function (track) {
    var steps = [].slice.call(track.querySelectorAll(".step"));
    var buttons = steps.map(function (s) { return s.querySelector("button"); });
    var list = track.querySelector(".steps");
    var world = track.querySelector(".world"), stage = track.querySelector(".stage");
    var pieces = [].slice.call(track.querySelectorAll(".pc")).map(function (el) {
      return { el: el, s: parseFloat(el.getAttribute("data-s")), d: parseFloat(el.getAttribute("data-d") || 0), o: el.hasAttribute("data-o") ? parseFloat(el.getAttribute("data-o")) : null, t: "", pe: null };
    });
    var N = steps.length, current = -1;
    var turn = { rz: 0, rx: 0 }, lean = { rz: 0, rx: 0 }, lastP = 0.5;
    var scount = track.querySelector("[data-scount]"), bign = track.querySelector("[data-bign]");
    var reset = track.querySelector("[data-reset]");

    function paint(f) {
      pieces.forEach(function (p) {
        var tin = p.s < 0 ? 1 : smooth((f - p.s - p.d) / 0.55);
        var tout = p.o === null ? 0 : smooth((f - p.o) / 0.45);
        var v = tin * (1 - tout), t = v.toFixed(3), pe = v < 0.4 ? "none" : "";
        /* Write only what changed: most pieces sit at 0 or 1, and each write restyles the piece */
        if (t !== p.t) { p.t = t; p.el.style.setProperty("--t", t); }
        if (pe !== p.pe) { p.pe = pe; p.el.style.pointerEvents = pe; }
      });
    }
    function setStep(i) {
      if (i === current) return;
      current = i;
      if (scount) scount.textContent = "Step " + (i + 1) + " of " + N;
      if (bign) { bign.textContent = ("0" + (i + 1)).slice(-2); if (!reduce) { bign.classList.remove("roll"); void bign.offsetWidth; bign.classList.add("roll"); } }
      steps.forEach(function (s, k) {
        s.classList.toggle("on", k === i); s.classList.toggle("done", k < i);
        buttons[k].setAttribute("aria-pressed", k === i ? "true" : "false");
      });
    }
    function orbit(p) {
      lastP = p;
      world.style.setProperty("--rz", (-40 + p * 16 + turn.rz + lean.rz) + "deg");
      world.style.setProperty("--rx", clamp(56 + turn.rx + lean.rx, 28, 74) + "deg");
    }
    if (reduce) { paint(N + 1); setStep(N - 1); steps.forEach(function (s) { s.classList.add("on"); }); orbit(0.5); }
    else {
      var lastKey = "";
      jobs.push(function () {
        var r = track.getBoundingClientRect();
        var span = r.height - vh();
        var p = clamp(-r.top / span, 0, 1);
        /* Off-screen, p is pinned at 0 or 1: nothing to repaint unless the drawing was turned */
        var key = p + "," + turn.rz + "," + turn.rx + "," + lean.rz + "," + lean.rx;
        if (key === lastKey) return;
        return function () {
          lastKey = key;
          var f = p * N;
          list.style.setProperty("--prog", clamp(f / (N - 1), 0, 1).toFixed(3));
          paint(f + 0.2);
          setStep(clamp(Math.floor(f), 0, N - 1));
          orbit(p);
        };
      });
    }
    function go(i) {
      var r = track.getBoundingClientRect();
      var span = r.height - vh();
      var y = window.scrollY + r.top + span * ((i + 0.5) / N);
      window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
    }
    buttons.forEach(function (b, i) {
      b.addEventListener("click", function () { go(i); });
      b.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
        if (d) { e.preventDefault(); var n = clamp(i + d, 0, N - 1); buttons[n].focus(); go(n); }
      });
    });

    /* Drag or arrow keys turn the drawing */
    var start = null;
    function moved() { reset.hidden = turn.rz === 0 && turn.rx === 0; request(); }
    stage.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button")) return;
      start = { x: e.clientX, y: e.clientY, rz: turn.rz, rx: turn.rx };
      stage.setPointerCapture(e.pointerId); stage.classList.add("grab");
    });
    stage.addEventListener("pointermove", function (e) {
      if (!start) return;
      turn.rz = clamp(start.rz + (e.clientX - start.x) * 0.35, -70, 60);
      turn.rx = clamp(start.rx - (e.clientY - start.y) * 0.2, -26, 18);
      if (reduce) orbit(0.5); moved();
    });
    var end = function () { start = null; stage.classList.remove("grab"); };
    stage.addEventListener("pointerup", end); stage.addEventListener("pointercancel", end);
    stage.addEventListener("keydown", function (e) {
      var k = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key];
      if (!k) return;
      e.preventDefault();
      turn.rz = clamp(turn.rz + k[0], -70, 60); turn.rx = clamp(turn.rx + k[1], -26, 18);
      if (reduce) orbit(0.5); moved();
    });
    reset.addEventListener("click", function () { turn.rz = 0; turn.rx = 0; if (reduce) orbit(0.5); moved(); stage.focus(); });

    /* Hover: the plane leans a few degrees toward the pointer; the piece under it lifts (CSS) */
    if (fine && !reduce) {
      stage.addEventListener("pointerenter", function () { stage.classList.add("hovering"); });
      stage.addEventListener("pointermove", function (e) {
        if (start) return;
        var r = stage.getBoundingClientRect();
        lean.rz = ((e.clientX - r.left) / r.width - 0.5) * 12;
        lean.rx = ((e.clientY - r.top) / r.height - 0.5) * -8;
        orbit(lastP);
      });
      stage.addEventListener("pointerleave", function () { stage.classList.remove("hovering"); lean.rz = 0; lean.rx = 0; orbit(lastP); });
    }
    snaps(track, N);
  });

  /* Samples, x-rayed. The frame holds a real sample page; its own script (assets/xray/xray.js) measures the page and
     posts the numbers back. This side only draws what it is sent, so the read-out cannot drift from the page. */
  document.querySelectorAll("[data-xr]").forEach(function (xr) {
    var tabs = [].slice.call(document.querySelectorAll("[data-xr-tabs] [role=tab]"));
    var frame = xr.querySelector("[data-frame]"), view = xr.querySelector("[data-view]"), read = xr.querySelector("[data-read]");
    var open = xr.querySelector("[data-open]"), stateBox = xr.querySelector(".xr-state"), stateSel = xr.querySelector("[data-state]");
    var widths = [].slice.call(xr.querySelectorAll("[data-w]")), togs = [].slice.call(xr.querySelectorAll("[data-x]"));
    var q = function (k) { return xr.querySelector("[data-" + k + "]"); };
    var on = { grid: false, type: false, decisions: true };
    var narrow = window.matchMedia("(max-width: 720px)");
    var W = narrow.matches ? 390 : 1440, report = null;
    var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

    function fit() {
      var avail = view.clientWidth, h, s;
      if (W === 1440) { s = avail / 1440; h = Math.round(900 * s); }
      else { h = narrow.matches ? Math.min(640, Math.round(window.innerHeight * 0.72)) : Math.max(680, Math.round(900 * (avail / 1440))); s = Math.min(1, h / 844, (avail - 24) / 390); h = Math.max(h, Math.round(844 * s)); }
      view.classList.toggle("phone", W === 390);
      view.style.setProperty("--s", s.toFixed(4));
      view.style.setProperty("--fw", W + "px");
      view.style.setProperty("--fh", (W === 1440 ? 900 : 844) + "px");
      view.style.height = h + "px";
      send({ xrayScale: s });
      if (window.innerWidth > 1100) read.style.setProperty("--rh", (h + 56) + "px");
    }
    function send(msg) { try { frame.contentWindow.postMessage(msg, "*"); } catch (e) { /* frame not ready */ } }
    function sync() { send({ xrayScale: +view.style.getPropertyValue("--s") || 1 }); send({ xray: on }); send({ xrayAsk: 1 }); }

    function decisions(r) {
      var ol = q("dec"); ol.textContent = "";
      var held = 0, checked = 0;
      r.decisions.forEach(function (d) {
        var li = el("li"), other = d.state && d.state !== r.state;
        li.appendChild(el("span", "pin", d.id));
        li.appendChild(el("span", "say", d.say));
        var got = el("span", "got");
        if (other) {
          li.classList.add("off");
          var label = (r.states.filter(function (s) { return s.id === d.state; })[0] || {}).label || d.state;
          got.appendChild(document.createTextNode("Shown in the state “" + label + "”. "));
          var b = el("button", "see", "Switch to it");
          b.type = "button";
          b.addEventListener("click", function () { stateSel.value = d.state; send({ xrayState: d.state }); });
          got.appendChild(b);
        } else if (!d.found) {
          li.classList.add("off");
          got.textContent = "Not on screen in this view.";
        } else {
          var parts = d.measured.map(function (m) {
            var t = m.prop + " " + (m.value === null ? "" : m.value);
            if (m.want !== undefined) t += m.ok ? " ✓" : " ✗ (wanted " + m.want + ")";
            return { t: t, bad: m.ok === false };
          });
          parts.forEach(function (p, i) {
            if (i) got.appendChild(document.createTextNode(" · "));
            var s = el(p.bad ? "b" : "span", p.bad ? "no" : "", p.t);
            got.appendChild(s);
          });
          if (d.note) got.appendChild(document.createTextNode(" (" + d.note + ")"));
          if (d.ok !== null) { checked++; if (d.ok) held++; }
        }
        li.appendChild(got);
        if (d.refs.length) li.appendChild(el("span", "from", "From: " + d.refs.join(", ")));
        ol.appendChild(li);
      });
      q("dscore").textContent = checked ? held + " of " + checked + " hold at " + r.width + "px" : "";
    }
    function type(r) {
      var tb = q("type"); tb.textContent = "";
      var cap = el("caption", "sr", "Type styles found on the page"); tb.appendChild(cap);
      var body = el("tbody");
      r.type.slice(0, 8).forEach(function (t) {
        var tr = el("tr");
        tr.appendChild(el("td", "", t.size + "/" + t.lh));
        var f = el("td");
        f.appendChild(document.createTextNode(t.family + " "));
        f.appendChild(el("span", "fam", t.weight + (t.italic ? " italic" : "") + (t.upper ? " caps" : "")));
        tr.appendChild(f);
        tr.appendChild(el("td", "", t.count + "×"));
        body.appendChild(tr);
      });
      tb.appendChild(body);
      var fam = r.fonts.length === 1 ? "1 family" : r.fonts.length + " families";
      q("tsum").textContent = "largest " + Math.round(r.largest / r.body * 10) / 10 + "× the " + r.body + "px body · " + fam;
    }
    function colours(r) {
      var ul = q("col"); ul.textContent = "";
      var low = null;
      r.colours.slice(0, 7).forEach(function (c) {
        var li = el("li"), chip = el("span", "chip", "Aa");
        chip.style.color = c.fg;
        chip.style.background = c.bg === "image" ? "linear-gradient(135deg, #57544f, #121212)" : c.bg;
        li.appendChild(chip);
        li.appendChild(el("span", "hx", c.bg === "image" ? c.fg + " on a photograph" : c.fg + " on " + c.bg));
        if (c.ratio === null) li.appendChild(el("span", "r", "not measured"));
        else {
          var bad = c.ratio < 4.5 && c.min < 24;
          li.appendChild(el("span", "r" + (bad ? " low" : ""), c.ratio + ":1"));
          if (low === null || c.ratio < low) low = c.ratio;
        }
        ul.appendChild(li);
      });
      q("csum").textContent = low === null ? "" : "lowest " + low + ":1";
    }
    function refs(r) {
      var ul = q("refs"); ul.textContent = "";
      r.refs.forEach(function (x) {
        var li = el("li"), a = el("a", "", x.name);
        a.href = x.url; a.rel = "noopener"; a.target = "_blank";
        li.appendChild(a);
        li.appendChild(document.createTextNode(": " + x.took));
        ul.appendChild(li);
      });
    }
    function anchor(r) {
      var box = q("anchor"), a = r.anchor;
      box.hidden = !a; if (!a) return;
      var link = q("anchor-link"); link.textContent = a.name; link.href = a.url;
      q("anchor-what").textContent = a.what ? ", " + a.what : "";
      q("anchor-score").textContent = a.score + " of 100";
      q("anchor-note").textContent = a.passed + " of " + a.total + " measurements within tolerance, at 1440 and 390" + (a.stand ? ". Stand-in fonts: " + a.stand : "") + ".";
    }
    function render(r) {
      report = r;
      view.classList.remove("loading");
      q("brief").textContent = r.brief || "";
      decisions(r); type(r); colours(r); refs(r); anchor(r);
      q("credits").textContent = r.credits || "";
      var hasStates = r.states && r.states.length > 1;
      stateBox.hidden = !hasStates;
      if (hasStates && stateSel.options.length !== r.states.length) {
        stateSel.textContent = "";
        r.states.forEach(function (s) { var o = el("option", "", s.label); o.value = s.id; stateSel.appendChild(o); });
      }
      if (hasStates) stateSel.value = r.state;
      var g = xr.querySelector('[data-x="grid"]');
      g.disabled = !r.grid;
      g.title = r.grid || r.gridNote || "";
    }
    window.addEventListener("message", function (e) {
      if (e.source !== frame.contentWindow || !e.data || !e.data.xrayReport) return;
      render(e.data.xrayReport);
    });
    frame.addEventListener("load", function () { sync(); setTimeout(sync, 600); });

    function pick(i, focus) {
      tabs.forEach(function (t, k) {
        var sel = k === i;
        t.setAttribute("aria-selected", String(sel));
        t.tabIndex = sel ? 0 : -1;
      });
      var t = tabs[i];
      if (focus) t.focus();
      xr.setAttribute("aria-labelledby", t.id);
      var src = t.getAttribute("data-src");
      if (frame.getAttribute("src") !== src) {
        view.classList.add("loading");
        frame.title = "Sample page: " + t.querySelector("b").textContent + ", " + t.querySelector("span").textContent;
        frame.setAttribute("src", src);
        open.href = src;
        q("dec").innerHTML = '<li class="xr-wait">Measuring the page…</li>';
      }
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { pick(i); });
      t.addEventListener("keydown", function (e) {
        var k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (e.key === "Home") { e.preventDefault(); pick(0, true); }
        else if (e.key === "End") { e.preventDefault(); pick(tabs.length - 1, true); }
        else if (k) { e.preventDefault(); pick((i + k + tabs.length) % tabs.length, true); }
      });
    });
    widths.forEach(function (b) {
      b.addEventListener("click", function () {
        W = +b.getAttribute("data-w");
        widths.forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
        fit();
      });
    });
    togs.forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-x");
        on[k] = !on[k];
        b.setAttribute("aria-pressed", String(on[k]));
        send({ xray: on });
      });
    });
    stateSel.addEventListener("change", function () { send({ xrayState: stateSel.value }); });
    if (!fine) q("hint").textContent = "Scroll inside the frame to read the whole page.";
    widths.forEach(function (x) { x.setAttribute("aria-checked", String(+x.getAttribute("data-w") === W)); });
    window.addEventListener("resize", fit);
    fit();
  });

  /* Depth: one choice updates the figures and the reference dots */
  var depthData = {
    audit: { tr: [0, 1.5], pp: 0, time: ["about 88 s", "measured"], cost: ["about $0.29", "measured"], refs: ["0", "no web research"], props: "0", lo: 0, hi: 0, note: "A two-minute check of one page: contrast, overflow, labels, focus, touch targets and AI tells. No web research, no edits." },
    quick: { tr: [8, 12], pp: 2, time: ["8–12 min", "estimate"], cost: ["Small", "a small share of your usage; not yet measured in dollars"], refs: ["12–20", "5–8 opened and looked at"], props: "2", lo: 5, hi: 20, note: "The default. No helper agents: it searches the galleries and live sites itself, then shows two directions." },
    standard: { tr: [10, 20], pp: 2.5, time: ["10–20 min", "estimate"], cost: ["Medium", "between quick and deep; not yet measured in dollars"], refs: ["20–30", "10–12 opened and looked at"], props: "2 or 3", lo: 10, hi: 30, note: "Up to two helper agents on the cheapest model. Used for “match this”, where each reference is measured in a browser." },
    deep: { tr: [15, 30], pp: 3, time: ["15–30 min", "measured"], cost: ["$4–8", "measured"], refs: ["30–50", "15–20 opened and looked at"], props: "3", lo: 15, hi: 50, note: "One helper agent per source on the cheapest model, then three directions, each built to a different measured site." }
  };
  document.querySelectorAll("[data-depth]").forEach(function (box) {
    var radios = [].slice.call(box.querySelectorAll("[role=radio]"));
    var ol = box.querySelector("[data-dots]");
    for (var i = 0; i < 50; i++) { var li = document.createElement("li"); li.style.setProperty("--i", i); ol.appendChild(li); }
    var dots = [].slice.call(ol.children);
    var field = function (k) { return box.querySelector('[data-f="' + k + '"]'); };
    var seg = box.querySelector(".seg"), thumb = seg.querySelector(".thumb"), tbar = box.querySelector("[data-tbar]");
    var pps = [].slice.call(box.querySelectorAll("[data-pp] img")), first = true;
    pps.forEach(function (im, k) { im.style.setProperty("--i", k); });
    function slide(r) { thumb.style.setProperty("--tl", r.offsetLeft + "px"); thumb.style.setProperty("--tr", Math.max(0, thumb.offsetWidth - r.offsetLeft - r.offsetWidth) + "px"); }
    window.addEventListener("resize", function () { slide(box.querySelector("[aria-checked=true]")); });
    function set(k, html) {
      var el = field(k);
      if (el.innerHTML === html) return;
      el.innerHTML = html;
      if (!first && !reduce) { el.classList.remove("roll"); void el.offsetWidth; el.classList.add("roll"); }
    }
    function pick(r, focus) {
      var d = depthData[r.getAttribute("data-k")];
      radios.forEach(function (x) { var on = x === r; x.setAttribute("aria-checked", on); x.tabIndex = on ? 0 : -1; });
      set("time", d.time[0] + "<small>" + d.time[1] + "</small>");
      set("cost", d.cost[0] + "<small>" + d.cost[1] + "</small>");
      set("refs", d.refs[0] + "<small>" + d.refs[1] + "</small>"); set("props", d.props); field("note").textContent = d.note;
      dots.forEach(function (li, k) { li.className = k < d.lo ? "on" : k < d.hi ? "maybe" : ""; });
      tbar.style.setProperty("--a", (d.tr[0] / 30 * 100) + "%"); tbar.style.setProperty("--w", ((d.tr[1] - d.tr[0]) / 30 * 100) + "%");
      pps.forEach(function (im, k) { im.className = k < Math.floor(d.pp) ? "on" : k < d.pp ? "maybe" : ""; });
      slide(r); first = false;
      if (focus) r.focus();
    }
    radios.forEach(function (r, i) {
      r.addEventListener("click", function () { pick(r); });
      r.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (d) { e.preventDefault(); pick(radios[(i + d + radios.length) % radios.length], true); }
      });
    });
    pick(radios[1]);
  });

  /* Before and after: drag line; tabs pick which proposal sits on the right. In view, the line sweeps in once,
     the stamps land, then the tabs play A, B, C with a filling bar until the reader touches anything. */
  document.querySelectorAll("[data-compare]").forEach(function (f) {
    var r = f.querySelector("input[type=range]"), s = f.querySelector(".cmp");
    var opts = f.parentNode.querySelector(".opts"), tabs = opts ? [].slice.call(opts.querySelectorAll("[role=tab]")) : [];
    var afts = [].slice.call(s.querySelectorAll(".lay.aft")), side = s.querySelector("[data-side]"), cap = f.querySelector("[data-cap]");
    var caps = [
      '<b>Proposal A, the packshot.</b> Built to a measured roaster site, 82/100. <a href="samples/halden/a.html">Open A live</a>',
      '<b>Proposal B, the roast day.</b> Built to a second roaster site, 82/100. <a href="samples/halden/b.html">Open B live</a>',
      '<b>Proposal C, the corner roastery.</b> Built to a third roaster site, 80/100. <a href="samples/halden/c.html">Open C live</a>'
    ];
    var cur = 0, touched = false, sweeping = false;
    /* Scrolling inside the frame reads both pages top to bottom together: the scroll length is the picked
       proposal's, and each page moves by the same fraction of its own length. */
    var before = s.querySelector(".lay.before"), tall = s.querySelector(".tall");
    function fit() {
      var V = s.clientHeight, f = s.scrollTop / Math.max(1, tall.offsetHeight);
      tall.style.height = Math.max(0, afts[cur].offsetHeight - V) + "px";
      s.scrollTop = f * tall.offsetHeight; place();
    }
    function place() {
      var V = s.clientHeight, room = tall.offsetHeight, f = room ? clamp(s.scrollTop / room, 0, 1) : 0;
      var layers = afts.concat(before), hs = layers.map(function (l) { return l.offsetHeight; });
      layers.forEach(function (l, i) { l.style.transform = "translate3d(0," + (-f * Math.max(0, hs[i] - V)).toFixed(1) + "px,0)"; });
      s.style.setProperty("--f", f.toFixed(3));
      if (f > 0.02) { s.classList.add("moved"); stop(); }
    }
    var placing = false;
    s.addEventListener("scroll", function () { if (placing) return; placing = true; requestAnimationFrame(function () { placing = false; place(); }); }, { passive: true });
    window.addEventListener("resize", fit);
    [].forEach.call(s.querySelectorAll(".lay img"), function (im) { if (!im.complete) im.addEventListener("load", fit); });
    fit();
    var set = function () { s.style.setProperty("--p", r.value + "%"); };
    r.addEventListener("input", function () { sweeping = false; stop(); set(); }); set();
    function pick(i, focus) {
      if (i === cur) { if (focus) tabs[i].focus(); return; }
      var old = afts[cur];
      afts.forEach(function (im, k) { im.style.zIndex = k === i ? 2 : k === cur ? 1 : 0; });
      old.classList.add("under"); old.classList.remove("on");
      void afts[i].offsetWidth; afts[i].classList.add("on");
      setTimeout(function () { old.classList.remove("under"); }, 850);
      cur = i; fit();
      tabs.forEach(function (t, k) { t.setAttribute("aria-selected", k === i ? "true" : "false"); t.tabIndex = k === i ? 0 : -1; });
      if (side) side.textContent = "Proposal " + "ABC"[i];
      if (cap) cap.innerHTML = caps[i];
      if (focus) tabs[i].focus();
    }
    function stop() { touched = true; if (opts) opts.classList.remove("auto"); }
    if (opts) {
      opts.hidden = false;
      tabs.forEach(function (t, i) {
        t.addEventListener("click", function () { stop(); pick(i); });
        t.addEventListener("keydown", function (e) {
          var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (d) { e.preventDefault(); stop(); pick((i + d + tabs.length) % tabs.length, true); }
        });
        t.querySelector(".bar i").addEventListener("animationend", function () { if (!touched && opts.classList.contains("auto")) pick((cur + 1) % tabs.length); });
      });
      s.addEventListener("pointerenter", function () { opts.classList.add("hold"); });
      s.addEventListener("pointerleave", function () { opts.classList.remove("hold"); });
      s.addEventListener("pointerdown", stop);
    }
    function sweep() {
      if (reduce) return;
      var t0 = performance.now(), from = 88, to = 50; sweeping = true;
      (function step(now) {
        if (!sweeping) return;
        var k = clamp((now - t0) / 1400, 0, 1), e = 1 - Math.pow(1 - k, 3);
        r.value = Math.round(from + (to - from) * e); set();
        if (k < 1) requestAnimationFrame(step); else sweeping = false;
      })(t0);
    }
    if ("IntersectionObserver" in window && !reduce) {
      var first = true;
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && first) { first = false; f.classList.add("in"); sweep(); }
          if (opts && !touched) opts.classList.toggle("auto", e.isIntersecting);
        });
      }, { threshold: 0.5 }).observe(f);
    } else { f.classList.add("in"); }
  });

  /* Install: tabs and copy */
  document.querySelectorAll("[data-copy]").forEach(function (b) {
    var label = b.querySelector("span");
    b.hidden = false;
    b.addEventListener("click", function () {
      var lines = document.getElementById(b.getAttribute("data-copy")).querySelectorAll("span:not(.c)");
      var text = Array.prototype.map.call(lines, function (l) { return l.textContent; }).join("\n");
      if (!navigator.clipboard) { label.textContent = "Select and copy"; return; }
      navigator.clipboard.writeText(text).then(function () { label.textContent = "Copied"; setTimeout(function () { label.textContent = "Copy"; }, 2000); });
    });
  });
  document.querySelectorAll("[data-tabs]").forEach(function (w) {
    var list = w.querySelector("[role=tablist]"), tabs = [].slice.call(w.querySelectorAll("[role=tab]"));
    list.hidden = false;
    function pick(t, focus) {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) t.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { pick(t); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
    pick(tabs[0]);
  });

  request();
})();
