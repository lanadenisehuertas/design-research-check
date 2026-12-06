/* X-ray for the sample pages.
 * Reads the page's own computed styles in the browser and draws what it finds: the column grid, the type of every
 * text block, the colour pairs with their contrast, and each design decision checked against the element it names.
 * The decisions and the reference list come from the JSON block #xray-spec in the page; every number is measured.
 * Inside an iframe the landing page drives it with postMessage; opened on its own, it shows a small X-ray switch.
 */
(function () {
  "use strict";
  var specEl = document.getElementById("xray-spec");
  var spec = {};
  try { spec = specEl ? JSON.parse(specEl.textContent) : {}; } catch (e) { spec = {}; }
  var framed = window.parent !== window;
  var on = { grid: false, type: false, decisions: false };
  var state = (spec.states && spec.states[0] && spec.states[0].id) || null;
  var layer, gridLayer, tip, bar;
  var root = document.documentElement;
  if (state) root.setAttribute("data-state", state);

  /* ---- colour ------------------------------------------------------------------------------------------------ */
  function rgba(str) {
    var m = /rgba?\(([^)]+)\)/.exec(str || "");
    if (!m) return null;
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]];
  }
  function hex(c) {
    return "#" + c.slice(0, 3).map(function (v) { return Math.round(v).toString(16).padStart(2, "0"); }).join("");
  }
  function lum(c) {
    var a = c.slice(0, 3).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function ratio(a, b) {
    var x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function blend(top, under) {
    var a = top[3];
    return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
  }
  /* The colour behind an element: walk up until an opaque background. "image" when a picture sits behind it. */
  function backOf(el) {
    var stack = [];
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== "none" && !/gradient/.test(cs.backgroundImage)) return "image";
      var c = rgba(cs.backgroundColor);
      if (c && c[3] > 0) {
        stack.push(c);
        if (c[3] >= 1) break;
      }
    }
    var out = [255, 255, 255, 1];
    for (var i = stack.length - 1; i >= 0; i--) out = stack[i][3] >= 1 ? stack[i] : blend(stack[i], out);
    return out;
  }
  function overImage(el) {
    var r = el.getBoundingClientRect();
    var imgs = document.querySelectorAll("img, picture, video");
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].closest("[data-xray-ui]")) continue;
      var q = imgs[i].getBoundingClientRect();
      if (q.width < 40) continue;
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x > q.left && x < q.right && y > q.top && y < q.bottom && !imgs[i].contains(el) && !el.contains(imgs[i])) {
        var z = getComputedStyle(imgs[i]).position;
        if (z === "absolute" || z === "fixed" || el.closest("figure") === imgs[i].closest("figure")) return true;
      }
    }
    return false;
  }

  /* ---- text blocks ------------------------------------------------------------------------------------------- */
  function visible(el) {
    if (el.closest("[data-xray-ui]")) return false;
    var cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function ownText(el) {
    var t = "";
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) t += n.nodeValue;
    return t.replace(/\s+/g, " ").trim();
  }
  function textBlocks() {
    var all = document.body.querySelectorAll("*:not(script):not(style):not(svg *)");
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.hasAttribute("aria-hidden") && el.getAttribute("aria-hidden") === "true") continue;
      var t = ownText(el);
      if (t.length < 1 || !visible(el)) continue;
      if (el.closest("[aria-hidden='true']")) continue;
      out.push({ el: el, text: t });
    }
    return out;
  }
  function family(cs) {
    return cs.fontFamily.split(",")[0].replace(/["']/g, "").trim();
  }
  function lh(cs) {
    return cs.lineHeight === "normal" ? Math.round(parseFloat(cs.fontSize) * 1.2) : Math.round(parseFloat(cs.lineHeight));
  }
  function typeOf(el) {
    var cs = getComputedStyle(el);
    return {
      family: family(cs),
      size: Math.round(parseFloat(cs.fontSize) * 10) / 10,
      weight: cs.fontWeight,
      italic: cs.fontStyle === "italic",
      lh: lh(cs),
      track: cs.letterSpacing === "normal" ? 0 : Math.round(parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) * 1000) / 1000,
      upper: cs.textTransform === "uppercase",
      color: hex(rgba(cs.color) || [0, 0, 0, 1]),
    };
  }

  /* ---- grid -------------------------------------------------------------------------------------------------- */
  function gridNow() {
    var g = spec.grid;
    if (!g) return null;
    var list = Array.isArray(g) ? g : [g];
    var w = document.documentElement.clientWidth, pick = list[0];
    list.forEach(function (x) { if (w >= (x.min || 0)) pick = x; });
    var m = pick.margin, inner = w - 2 * m;
    if (pick.max && inner > pick.max) { m = (w - pick.max) / 2; inner = pick.max; }
    if (pick.left !== undefined) { m = pick.left; inner = Math.min(pick.width || 1e9, w - pick.left - (pick.right || 0)); }
    return { cols: pick.cols, margin: m, gutter: pick.gutter, col: (inner - (pick.cols - 1) * pick.gutter) / pick.cols, label: pick.label || pick.cols + " columns, " + pick.margin + "px margin, " + pick.gutter + "px gutter" };
  }

  /* ---- decisions --------------------------------------------------------------------------------------------- */
  function near(a, b) {
    var x = parseFloat(a), y = parseFloat(b);
    if (!isNaN(x) && !isNaN(y) && /px$/.test(String(b))) return Math.abs(x - y) <= 1;
    var norm = function (v) { v = String(v).toLowerCase().replace(/\s+/g, " "); return v === "start" ? "left" : v; };
    return norm(a) === norm(b);
  }
  function readProp(el, cs, p) {
    if (p === "bleed-right") return Math.round(el.getBoundingClientRect().right) >= document.documentElement.clientWidth - 1 ? "yes" : "no";
    if (p === "bleed-left") return Math.round(el.getBoundingClientRect().left) <= 1 ? "yes" : "no";
    if (p === "right") return Math.round(el.getBoundingClientRect().right) + "px";
    if (p === "left") return Math.round(el.getBoundingClientRect().left) + "px";
    if (p === "on-grid") {
      var g = gridNow(), l = el.getBoundingClientRect().left;
      if (!g) return "no grid";
      for (var i = 0; i < g.cols; i++) if (Math.abs(g.margin + i * (g.col + g.gutter) - l) <= 1.5) return "column " + (i + 1);
      return "off grid (" + Math.round(l) + "px)";
    }
    if (p === "width") return Math.round(el.getBoundingClientRect().width) + "px";
    if (p === "height") return Math.round(el.getBoundingClientRect().height) + "px";
    if (p === "ratio-to-body") return null;
    var v = cs.getPropertyValue(p);
    if (/color/.test(p) && rgba(v)) return hex(rgba(v));
    if (p === "font-family") return v.split(",")[0].replace(/["']/g, "").trim();
    return v;
  }
  function checkDecisions(bodySize) {
    return (spec.decisions || []).map(function (d) {
      var els = d.sel ? document.querySelectorAll(d.sel) : [];
      var el = null;
      for (var i = 0; i < els.length; i++) if (visible(els[i])) { el = els[i]; break; }
      var out = { id: d.id, say: d.say, refs: d.refs || [], state: d.state || null, found: !!el, measured: [], ok: null };
      if (!el) return out;
      var cs = getComputedStyle(el);
      var narrow = d.min && document.documentElement.clientWidth < d.min;
      if (narrow) out.note = "checked at desktop width; this is the phone layout";
      var checks = d.check || {};
      var all = true, any = false;
      Object.keys(narrow ? {} : checks).forEach(function (p) {
        var want = checks[p], got;
        if (p === "ratio-to-body") {
          got = Math.round(parseFloat(cs.fontSize) / bodySize * 10) / 10;
          var okR = got >= want;
          out.measured.push({ prop: "size vs body", value: got + "x", want: "≥ " + want + "x", ok: okR });
          all = all && okR; any = true;
          return;
        }
        got = readProp(el, cs, p);
        var ok = p === "on-grid" ? /^column/.test(got) && (want === "any" || got === want) : near(got, want);
        out.measured.push({ prop: p, value: got, want: want, ok: ok });
        all = all && ok; any = true;
      });
      (d.show || []).forEach(function (p) { out.measured.push({ prop: p, value: readProp(el, cs, p) }); });
      if (ownText(el) || el.innerText) {
        var b = backOf(el);
        if (b !== "image") {
          var r = Math.round(ratio(rgba(cs.color), b) * 10) / 10;
          out.measured.push({ prop: "contrast", value: r + ":1" });
        }
      }
      out.ok = any ? all : null;
      return out;
    });
  }

  /* ---- measure ----------------------------------------------------------------------------------------------- */
  function measure() {
    var blocks = textBlocks();
    var groups = {}, pairs = {}, chars = {}, fams = {};
    blocks.forEach(function (b) {
      var t = typeOf(b.el);
      var key = [t.family, t.size, t.weight, t.italic ? "i" : "", t.upper ? "u" : ""].join("|");
      var g = groups[key] || (groups[key] = { family: t.family, size: t.size, weight: t.weight, italic: t.italic, upper: t.upper, lh: t.lh, track: t.track, count: 0, chars: 0, sample: b.text.slice(0, 40) });
      g.count++;
      g.chars += b.text.length;
      if (b.text.length >= 60) chars[t.size] = (chars[t.size] || 0) + b.text.length;
      fams[t.family] = (fams[t.family] || 0) + b.text.length;
      var back = backOf(b.el);
      if (back === "image" || overImage(b.el)) {
        var pk = t.color + "|image";
        pairs[pk] = pairs[pk] || { fg: t.color, bg: "image", ratio: null, count: 0 };
        pairs[pk].count++;
        return;
      }
      var bg = hex(back);
      var k = t.color + "|" + bg;
      var r = Math.round(ratio(rgba(getComputedStyle(b.el).color), back) * 10) / 10;
      var p = pairs[k] || (pairs[k] = { fg: t.color, bg: bg, ratio: r, count: 0, min: t.size });
      p.count++;
      p.min = Math.min(p.min, t.size);
    });
    if (!Object.keys(chars).length) blocks.forEach(function (b) { var z = typeOf(b.el).size; chars[z] = (chars[z] || 0) + b.text.length; });
    var body = 16, most = 0;
    Object.keys(chars).forEach(function (s) { if (chars[s] > most) { most = chars[s]; body = parseFloat(s); } });
    var named = spec.bodySel && document.querySelector(spec.bodySel);
    if (named) body = Math.round(parseFloat(getComputedStyle(named).fontSize) * 10) / 10;
    var type = Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.size - a.size || b.count - a.count; });
    var colours = Object.keys(pairs).map(function (k) { return pairs[k]; }).sort(function (a, b) { return b.count - a.count; });
    var g = gridNow();
    return {
      name: spec.name || document.title,
      brief: spec.brief || "",
      gridNote: spec.gridNote || null,
      width: document.documentElement.clientWidth,
      height: document.documentElement.scrollHeight,
      body: body,
      largest: type.length ? type[0].size : body,
      fonts: Object.keys(fams).sort(function (a, b) { return fams[b] - fams[a]; }),
      type: type,
      colours: colours,
      grid: g ? g.label : null,
      decisions: checkDecisions(body),
      refs: spec.refs || [],
      anchor: spec.anchor || null,
      credits: spec.credits || null,
      states: spec.states || [],
      state: state,
    };
  }

  /* ---- drawing ----------------------------------------------------------------------------------------------- */
  var CSS =
    "[data-xray-ui]{all:initial}" +
    ".xr-layer{position:absolute;left:0;top:0;width:100%;pointer-events:none;z-index:2147483000}" +
    ".xr-grid{position:fixed;inset:0;pointer-events:none;z-index:2147482999}" +
    ".xr-grid i{position:absolute;top:0;bottom:0;background:#ff5b1f14;box-shadow:inset 1px 0 #ff5b1f66,inset -1px 0 #ff5b1f66}" +
    ".xr-grid b{position:absolute;top:0;bottom:0;border-left:1px dashed #ff5b1f}" +
    ".xr-box{position:absolute;outline:1px dashed #ff5b1fb3;outline-offset:0}" +
    ".xr-lab{position:absolute;font:500 calc(11px * var(--xk,1))/1.3 ui-monospace,Menlo,Consolas,monospace;color:#ffffff;background:#121212;padding:calc(2px * var(--xk,1)) calc(5px * var(--xk,1));border-radius:3px;white-space:nowrap;transform:translateY(-100%)}" +
    ".xr-dec{position:absolute;outline:calc(2px * var(--xk,1)) solid #ff5b1f;outline-offset:2px}" +
    ".xr-dec.bad{outline-style:dashed}" +
    ".xr-pin{position:absolute;font:700 calc(12px * var(--xk,1))/calc(22px * var(--xk,1)) system-ui,sans-serif;color:#121212;background:#ff5b1f;min-width:calc(22px * var(--xk,1));height:calc(22px * var(--xk,1));padding:0 calc(6px * var(--xk,1));border-radius:999px;text-align:center;transform:translate(-30%,-60%)}" +
    ".xr-tip{position:fixed;z-index:2147483001;pointer-events:none;font:calc(12px * var(--xk,1))/1.45 system-ui,sans-serif;color:#ffffff;background:#121212;padding:calc(8px * var(--xk,1)) calc(10px * var(--xk,1));border-radius:6px;max-width:calc(260px * var(--xk,1));display:none}" +
    ".xr-tip b{font-weight:600}" +
    ".xr-bar{position:fixed;right:16px;bottom:16px;z-index:2147483002;font:13px/1.2 system-ui,sans-serif;color:#121212;background:#ffffff;border-radius:10px;box-shadow:0 0 0 1px #12121226,0 8px 24px #12121226;display:flex;gap:4px;padding:4px;align-items:center}" +
    ".xr-bar button,.xr-bar select{font:inherit;color:inherit;background:transparent;border:0;border-radius:7px;padding:8px 10px;cursor:pointer;min-height:32px}" +
    ".xr-bar button[aria-pressed=true]{background:#121212;color:#ffffff}" +
    ".xr-bar button:focus-visible,.xr-bar select:focus-visible{outline:2px solid #ff5b1f;outline-offset:1px}" +
    ".xr-bar .xr-k{font-weight:600}" +
    ".xr-bar:not(.open)>:not(.xr-k){display:none}" +
    "@media (max-width:600px){.xr-bar.open{left:12px;right:12px;bottom:12px;flex-wrap:wrap}}";

  function ensure() {
    if (layer) return;
    var st = document.createElement("style");
    st.setAttribute("data-xray-ui", "");
    st.textContent = CSS;
    document.head.appendChild(st);
    layer = document.createElement("div");
    layer.className = "xr-layer";
    layer.setAttribute("data-xray-ui", "");
    layer.setAttribute("aria-hidden", "true");
    gridLayer = document.createElement("div");
    gridLayer.className = "xr-grid";
    gridLayer.setAttribute("data-xray-ui", "");
    gridLayer.setAttribute("aria-hidden", "true");
    tip = document.createElement("div");
    tip.className = "xr-tip";
    tip.setAttribute("data-xray-ui", "");
    tip.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
    document.body.appendChild(gridLayer);
    document.body.appendChild(tip);
  }
  function box(cls, r) {
    var d = document.createElement("div");
    d.className = cls;
    d.style.left = r.left + scrollX + "px";
    d.style.top = r.top + scrollY + "px";
    d.style.width = r.width + "px";
    d.style.height = r.height + "px";
    layer.appendChild(d);
    return d;
  }
  function label(cls, text, x, y) {
    var d = document.createElement("div");
    d.className = cls;
    d.textContent = text;
    d.style.left = x + "px";
    d.style.top = y + "px";
    layer.appendChild(d);
    return d;
  }
  var oneFamily = false;
  function typeLabel(t) {
    return (oneFamily ? "" : t.family + " ") + t.weight + (t.italic ? " italic" : "") + " · " + t.size + "/" + t.lh + (t.upper ? " caps" : "");
  }
  function draw() {
    ensure();
    layer.textContent = "";
    gridLayer.textContent = "";
    layer.style.height = document.documentElement.scrollHeight + "px";
    if (on.grid) {
      var g = gridNow();
      if (g) {
        for (var i = 0; i < g.cols; i++) {
          var c = document.createElement("i");
          c.style.left = g.margin + i * (g.col + g.gutter) + "px";
          c.style.width = g.col + "px";
          gridLayer.appendChild(c);
        }
      }
    }
    if (on.type) {
      var seen = 0, used = [], fams = {};
      var k = parseFloat(getComputedStyle(root).getPropertyValue("--xk")) || 1;
      textBlocks().forEach(function (b) { fams[typeOf(b.el).family] = 1; });
      oneFamily = Object.keys(fams).length === 1;
      textBlocks().forEach(function (b) {
        if (seen > 160) return;
        var r = b.el.getBoundingClientRect();
        if (r.width < 8) return;
        box("xr-box", r);
        var x = r.left + scrollX, y = r.top + scrollY;
        var clash = used.some(function (u) { return Math.abs(u[0] - x) < 130 * k && Math.abs(u[1] - y) < 22 * k; });
        if (!clash) {
          label("xr-lab", typeLabel(typeOf(b.el)), x, y);
          used.push([x, y]);
        }
        seen++;
      });
    }
    if (on.decisions) {
      (spec.decisions || []).forEach(function (d) {
        var els = d.sel ? document.querySelectorAll(d.sel) : [];
        for (var i = 0; i < els.length; i++) {
          if (!visible(els[i])) continue;
          var r = els[i].getBoundingClientRect();
          box("xr-dec", r);
          label("xr-pin", d.id, r.left + scrollX, r.top + scrollY);
          break;
        }
      });
    }
    var any = on.grid || on.type || on.decisions;
    if (!any) tip.style.display = "none";
  }

  /* ---- hover inspector ---------------------------------------------------------------------------------------- */
  document.addEventListener("pointermove", function (e) {
    if (!tip || !(on.grid || on.type || on.decisions) || e.pointerType !== "mouse") return;
    var el = document.elementFromPoint(e.clientX, e.clientY);
    while (el && el !== document.body && !ownText(el)) el = el.parentElement;
    if (!el || el === document.body || el.closest("[data-xray-ui]")) { tip.style.display = "none"; return; }
    var t = typeOf(el), cs = getComputedStyle(el), b = backOf(el);
    var con = b === "image" || overImage(el) ? "on a photograph" : (Math.round(ratio(rgba(cs.color), b) * 10) / 10) + ":1 on " + hex(b);
    tip.innerHTML = "<b></b><br>";
    tip.firstChild.textContent = t.family + " " + t.weight + (t.italic ? " italic" : "");
    tip.appendChild(document.createTextNode(t.size + "px / " + t.lh + "px" + (t.track ? ", tracking " + t.track + "em" : "") + (t.upper ? ", caps" : "")));
    tip.appendChild(document.createElement("br"));
    tip.appendChild(document.createTextNode(t.color + ", contrast " + con));
    tip.style.display = "block";
    var x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
    var y = e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 18;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }, { passive: true });
  document.addEventListener("pointerleave", function () { if (tip) tip.style.display = "none"; });

  /* ---- talking to the landing page --------------------------------------------------------------------------- */
  function report() {
    if (!framed) return;
    try { window.parent.postMessage({ xrayReport: measure() }, "*"); } catch (e) { /* a page that cannot report still renders */ }
  }
  function setState(s) {
    state = s;
    root.setAttribute("data-state", s);
    if (bar) bar.querySelector("select") && (bar.querySelector("select").value = s);
    requestAnimationFrame(function () { draw(); report(); });
  }
  window.addEventListener("message", function (e) {
    var d = e.data || {};
    if (d.xrayScale) root.style.setProperty("--xk", Math.min(1.8, Math.max(1, 1 / d.xrayScale)).toFixed(3));
    if (d.xray) {
      on.grid = !!d.xray.grid;
      on.type = !!d.xray.type;
      on.decisions = !!d.xray.decisions;
      draw();
    }
    if (d.xrayState) setState(d.xrayState);
    if (d.xrayAsk) report();
  });
  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); report(); }, 150);
  });

  /* ---- the switch on a page opened on its own ---------------------------------------------------------------- */
  function standalone() {
    if (framed) return;
    ensure();
    bar = document.createElement("div");
    bar.className = "xr-bar";
    bar.setAttribute("data-xray-ui", "");
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "X-ray");
    var k = document.createElement("button");
    k.type = "button";
    k.className = "xr-k";
    k.textContent = "X-ray";
    k.setAttribute("aria-expanded", "false");
    k.title = "See how this page is built: grid, type and the decisions behind it";
    k.addEventListener("click", function () {
      var open = !bar.classList.contains("open");
      bar.classList.toggle("open", open);
      k.setAttribute("aria-expanded", String(open));
      if (!open) { on.grid = on.type = on.decisions = false; bar.querySelectorAll("[aria-pressed]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); }); draw(); }
    });
    bar.appendChild(k);
    [["grid", "Grid"], ["type", "Type"], ["decisions", "Decisions"]].forEach(function (p) {
      if (p[0] === "grid" && !spec.grid) return;
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = p[1];
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () {
        on[p[0]] = !on[p[0]];
        b.setAttribute("aria-pressed", String(on[p[0]]));
        draw();
      });
      bar.appendChild(b);
    });
    if (spec.states && spec.states.length > 1) {
      var s = document.createElement("select");
      s.setAttribute("aria-label", "State");
      spec.states.forEach(function (x) {
        var o = document.createElement("option");
        o.value = x.id;
        o.textContent = x.label;
        s.appendChild(o);
      });
      s.value = state;
      s.addEventListener("change", function () { setState(s.value); });
      bar.appendChild(s);
    }
    document.body.appendChild(bar);
  }

  function ready() {
    standalone();
    draw();
    report();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(ready, 60); });
  else window.addEventListener("load", ready);
  window.addEventListener("load", function () { setTimeout(function () { draw(); report(); }, 200); });
})();
