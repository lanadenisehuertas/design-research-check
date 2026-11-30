// Turns a run folder into case-study.html: the run presented the way a designer presents work in a portfolio, not
// as a log. Chapters: the brief and the problem, the research wall, the directions, the chosen system (type and
// colour specimens), before and after, the decisions and what they trace to, and the numbers. Every chapter is
// built only from files the run wrote; a chapter with no source file is left out, never filled in.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : "");
const strip = (s) => s.replace(/\*\*/g, "").replace(/`/g, "").trim();
const pngs = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => /\.png$/i.test(f)) : []);

/** "- **Label:** value" or "- Label: value" lines under a heading, as a map. */
function fields(block) {
  const out = {};
  for (const line of block.split("\n")) {
    const m = line.match(/^\s*[-*]\s*(?:\*\*)?([A-Z][\w '/-]{1,40}?)(?::\*\*|\*\*:|:)\s*(.+)$/);
    if (m) out[m[1].trim().toLowerCase()] = strip(m[2]);
  }
  return out;
}

export function parseBrief(md) {
  const run = md.match(/^Run:\s*(.+)$/m)?.[1]?.trim();
  const sheet = fields(md.split(/^## Fact sheet/m)[1]?.split(/^## /m)[0] || "");
  const clean = (v) => v?.replace(/^\[(stated|assumed)\]\s*/i, "");
  return { run, what: clean(sheet["what it is"]), who: clean(sheet["who buys it"]), difference: clean(sheet["the real difference"]), limit: clean(sheet["one honest limit"]), action: clean(sheet["the one main action"]) };
}

export function parseProblems(md) {
  const rows = [];
  for (const line of md.split("\n")) {
    let m = line.match(/^\|\s*(P\d+)\s*\|\s*([^|]+)\|\s*([^|]*)\|\s*([^|]*)\|/);
    if (m) { rows.push({ id: m[1], what: strip(m[2]), where: strip(m[3]), why: strip(m[4]) }); continue; }
    m = line.match(/^\s*[-*]\s*\**(P\d+)\**[:.\s-]+(.+)$/);
    if (m) rows.push({ id: m[1], what: strip(m[2]), where: "", why: "" });
  }
  return rows;
}

export function parseCards(md) {
  const cards = [];
  const parts = md.split(/^## /m).slice(1);
  for (const p of parts) {
    const head = p.split("\n")[0];
    const m = head.match(/^([A-Z])\s*[:.]\s*(.+)$/);
    if (!m) continue;
    cards.push({ letter: m[1], name: strip(m[2]), ...fields(p) });
  }
  return cards;
}

export function chosenLetter(synthesis, verification) {
  const s = `${synthesis}\n${verification}`;
  return (s.match(/^###\s*(?:Direction\s*)?([A-C])\b[^\n]*\((?:recommended|selected|chosen)\)/im) ||
    s.match(/(?:selected|chosen|recommend(?:ed|s)?|picked)[^\n.]{0,40}?(?:direction|proposal)\s*([A-C])\b/i) ||
    s.match(/(?:direction|proposal)\s*([A-C])\b[^\n.]{0,30}(?:selected|chosen|recommended)/i))?.[1]?.toUpperCase();
}

export function parseTokens(md) {
  const m = md.match(/```json\s*([\s\S]*?)```/);
  if (!m) return null;
  try {
    const t = JSON.parse(m[1]);
    const colors = Object.entries(t.colors || {}).filter(([, v]) => typeof v === "string" && v.trim());
    const fonts = Object.entries(t.fonts || {}).filter(([, v]) => typeof v === "string" && v.trim());
    return colors.length || fonts.length ? { colors, fonts, scale: t.type_scale_px || [], spacing: t.spacing_px || [] } : null;
  } catch { return null; }
}

function decisions(md) {
  const rows = [];
  for (const line of md.split("\n")) {
    const c = line.split("|").map((x) => x.trim());
    if (c.length < 5 || /^-+$/.test(c[1]) || /^component$/i.test(c[1])) continue;
    rows.push({ component: strip(c[1]), decision: strip(c[2]), spec: strip(c[3]), refs: strip(c[4]), replaces: strip(c[5] || "") });
  }
  return rows;
}

function rendersFor(run, letter) {
  const l = letter.toLowerCase();
  for (const dir of ["proposals", "final"]) {
    const f = pngs(join(run, dir)).find((x) => new RegExp(`^(proposal-)?${l}-1440\\.png$`, "i").test(x)) || pngs(join(run, dir)).find((x) => new RegExp(`^(proposal-)?${l}-\\d+\\.png$`, "i").test(x));
    if (f) return `${dir}/${f}`;
  }
  return null;
}

function beforeAfter(run) {
  const isPage = (f) => !/^(proposal-|board-)/i.test(f) && /-1440\.png$/i.test(f);
  const b = pngs(join(run, "baseline")).find(isPage);
  const a = pngs(join(run, "final")).find(isPage);
  return b && a ? { before: `baseline/${b}`, after: `final/${a}` } : null;
}

const slopScore = (run, dir) => {
  const p = join(run, dir, "slop.json");
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, "utf8")).weighted ?? null; } catch { return null; }
};

export function renderCaseStudy(run) {
  const brief = parseBrief(read(join(run, "brief.md")));
  const problems = parseProblems(read(join(run, "baseline.md")));
  const cards = parseCards(read(join(run, "art-direction.md")));
  const chosen = chosenLetter(read(join(run, "synthesis.md")), read(join(run, "verification.md"))) || cards[0]?.letter;
  let ledger = { references: [] };
  try { ledger = JSON.parse(read(join(run, "references.json")) || "{}"); } catch {}
  const refs = (ledger.references || []);
  const inspected = refs.filter((r) => /^visually_inspected/.test(r.evidence_type || "") && r.local_image);
  const blocked = refs.filter((r) => r.access_status === "blocked").length;
  const tokens = parseTokens(read(join(run, "..", "..", "design-system.md"))) || parseTokens(read(join(run, "design-system.md")));
  const dmap = decisions(read(join(run, "decision-map.md")));
  const ba = beforeAfter(run);
  const sb = slopScore(run, "baseline"), sf = slopScore(run, "final");
  const fixture = ledger.fixture === true;
  const card = cards.find((c) => c.letter === chosen) || cards[0];
  const title = card?.name || brief.run || "Case study";
  const chapters = [];
  let n = 0;
  const ch = (label, title, body) => chapters.push(`<section class="ch"><header class="ch__h"><span class="ch__n">${String(++n).padStart(2, "0")}</span><span class="ch__l">${esc(label)}</span><h2>${esc(title)}</h2></header>${body}</section>`);

  if (brief.what || problems.length) {
    ch("Brief", brief.difference ? "What was true, and what the page hid" : "The brief", `<div class="cols">
      <dl class="facts">${[["What it is", brief.what], ["Who it is for", brief.who], ["The real difference", brief.difference], ["One honest limit", brief.limit], ["The main action", brief.action]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      ${problems.length ? `<ol class="probs">${problems.map((p) => `<li><b>${esc(p.id)}</b><span>${esc(p.what)}${p.why ? `<small>${esc(p.why)}</small>` : ""}</span></li>`).join("")}</ol>` : ""}
    </div>`);
  }
  if (inspected.length) {
    ch("Research", `${inspected.length} works looked at, ${blocked ? `${blocked} blocked and logged` : "every one logged"}`, `<div class="wall">${inspected.slice(0, 24).map((r) => `<figure><img src="${esc(r.local_image)}" alt="${esc(r.title || r.id)}" loading="lazy"><figcaption><b>${esc(r.id)}</b> ${esc(r.title || "")}${r.creator ? ` · ${esc(r.creator)}` : ""}<small>${esc(r.proposed_use || r.relevance || "")}</small></figcaption></figure>`).join("")}</div>`);
  }
  if (cards.length) {
    ch("Directions", `${cards.length} ideas, rendered, then one chosen`, `<div class="dirs">${cards.map((c) => {
      const img = rendersFor(run, c.letter);
      return `<article class="dir${c.letter === chosen ? " is-chosen" : ""}">${img ? `<img src="${esc(img)}" alt="Proposal ${esc(c.letter)} rendered at 1440" loading="lazy">` : ""}<p class="dir__l">${esc(c.letter)}${c.letter === chosen ? " · chosen" : ""}</p><h3>${esc(c.name)}</h3><p>${esc(c.concept || "")}</p>${c.signature ? `<p class="dir__s"><span>Signature</span>${esc(c.signature)}</p>` : ""}${c.critique ? `<p class="dir__s"><span>Critique</span>${esc(c.critique)}</p>` : ""}</article>`;
    }).join("")}</div>`);
  }
  if (tokens) {
    ch("System", "The decisions that carry to every page", `<div class="sys">
      ${tokens.fonts.length ? `<div class="spec">${tokens.fonts.map(([role, fam]) => `<div class="spec__row"><span>${esc(role)}</span><p style="font-family:${esc(fam)}, serif">Aa Bb Gg 0123</p><code>${esc(fam)}</code></div>`).join("")}</div>` : ""}
      ${tokens.colors.length ? `<ul class="sw">${tokens.colors.map(([role, hex]) => `<li><i style="background:${esc(hex)}"></i><span>${esc(role)}</span><code>${esc(hex)}</code></li>`).join("")}</ul>` : ""}
      ${tokens.scale.length ? `<p class="scale">Type scale ${tokens.scale.map((s) => `<b>${esc(s)}</b>`).join(" ")} px</p>` : ""}
    </div>`);
  }
  if (ba) {
    ch("Before and after", sb != null && sf != null ? `AI-tell score ${sb} before, ${sf} after` : "The same page, before and after", `<div class="ba"><figure><img src="${esc(ba.before)}" alt="The page before the run" loading="lazy"><figcaption>Before</figcaption></figure><figure><img src="${esc(ba.after)}" alt="The page after the run" loading="lazy"><figcaption>After</figcaption></figure></div>`);
  }
  if (dmap.length) {
    ch("Decisions", "Every change, and what it traces to", `<table class="dm"><thead><tr><th>Where</th><th>Decision</th><th>Spec</th><th>References</th></tr></thead><tbody>${dmap.map((d) => `<tr><td>${esc(d.component)}</td><td>${esc(d.decision)}</td><td>${esc(d.spec)}</td><td>${esc(d.refs)}</td></tr>`).join("")}</tbody></table>`);
  }

  const lede = card?.concept || brief.difference || "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}: case study</title>
<style>
:root{--bg:#f2f1ec;--ink:#151514;--muted:#5b5a55;--line:rgba(21,21,20,.14);--accent:#b8340f;--serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;--sans:"Helvetica Neue",Arial,system-ui,sans-serif;--mono:ui-monospace,"SFMono-Regular",Consolas,monospace}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.6 var(--sans);-webkit-font-smoothing:antialiased}
img{display:block;max-width:100%;height:auto}h1,h2,h3,p,figure,dl,dd,ol{margin:0}ol{padding:0;list-style:none}
.wrap{max-width:1320px;margin:0 auto;padding:0 clamp(20px,4vw,48px)}
.cover{padding:clamp(56px,9vw,128px) 0 clamp(40px,6vw,80px);border-bottom:1px solid var(--ink)}
.cover__meta{display:flex;flex-wrap:wrap;gap:8px 32px;font:400 12px/1.4 var(--mono);color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.cover h1{margin:clamp(32px,5vw,64px) 0 24px;max-width:14ch;font:400 clamp(48px,8.4vw,128px)/.94 var(--serif);letter-spacing:-.02em;text-wrap:balance}
.cover p{max-width:46ch;font-size:clamp(18px,1.6vw,22px);line-height:1.45;color:var(--muted);text-wrap:pretty}
.ch{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,9fr);gap:24px clamp(24px,4vw,64px);padding:clamp(48px,7vw,96px) 0;border-bottom:1px solid var(--line)}
.ch__h{position:sticky;top:24px;align-self:start}.ch__n{display:block;font:400 clamp(40px,5vw,72px)/1 var(--serif);color:var(--accent)}
.ch__l{display:block;margin:16px 0 8px;font:400 12px/1.4 var(--mono);text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.ch__h h2{font:400 clamp(22px,2.2vw,30px)/1.2 var(--serif);text-wrap:balance}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:40px}
.facts div{padding:14px 0;border-top:1px solid var(--line)}.facts dt{font:400 12px/1.4 var(--mono);color:var(--muted);text-transform:uppercase;letter-spacing:.06em}.facts dd{margin-top:4px;font-size:17px}
.probs li{display:grid;grid-template-columns:44px 1fr;gap:8px;padding:14px 0;border-top:1px solid var(--line)}.probs b{font:500 13px/1.6 var(--mono);color:var(--accent)}.probs small{display:block;color:var(--muted);font-size:14px}
.wall{columns:4 200px;column-gap:16px}.wall figure{break-inside:avoid;margin-bottom:20px}.wall img{width:100%;border:1px solid var(--line);background:#fff}
.wall figcaption{margin-top:8px;font-size:13px;line-height:1.4}.wall b{font:500 12px var(--mono);color:var(--accent);margin-right:4px}.wall small{display:block;color:var(--muted)}
.dirs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px}.dir img{width:100%;aspect-ratio:1440/900;object-fit:cover;object-position:top;border:1px solid var(--line)}
.dir.is-chosen img{outline:2px solid var(--accent);outline-offset:4px}.dir__l{margin-top:16px;font:400 12px/1.4 var(--mono);color:var(--accent);text-transform:uppercase;letter-spacing:.08em}
.dir h3{margin:6px 0 8px;font:400 26px/1.15 var(--serif)}.dir p{color:var(--muted);font-size:15px}.dir__s{margin-top:12px;font-size:14px}.dir__s span{display:block;font:400 11px/1.4 var(--mono);text-transform:uppercase;letter-spacing:.08em;color:var(--ink)}
.spec__row{display:grid;grid-template-columns:120px 1fr auto;align-items:baseline;gap:24px;padding:18px 0;border-top:1px solid var(--line)}.spec__row span,.spec__row code{font:400 12px var(--mono);color:var(--muted)}.spec__row p{font-size:clamp(32px,4vw,56px);line-height:1}
.sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:16px;margin:32px 0 0;padding:0;list-style:none}.sw i{display:block;aspect-ratio:4/3;border:1px solid var(--line);margin-bottom:8px}.sw span{display:block;font-size:14px}.sw code{font:400 12px var(--mono);color:var(--muted)}
.scale{margin-top:24px;font:400 13px var(--mono);color:var(--muted)}.scale b{font-weight:500;color:var(--ink);margin:0 4px}
.ba{display:grid;grid-template-columns:1fr 1fr;gap:16px}.ba img{border:1px solid var(--line)}.ba figcaption{margin-top:8px;font:400 12px var(--mono);text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.dm{width:100%;border-collapse:collapse;font-size:14px}.dm th{text-align:left;font:400 11px var(--mono);text-transform:uppercase;letter-spacing:.08em;color:var(--muted);padding:10px 12px 10px 0}.dm td{padding:12px 12px 12px 0;border-top:1px solid var(--line);vertical-align:top}
.colophon{padding:40px 0 64px;font:400 12px/1.6 var(--mono);color:var(--muted)}.fixture{background:var(--ink);color:var(--bg);padding:8px 0;font:400 12px var(--mono);text-align:center}
@media (max-width:820px){.ch{grid-template-columns:1fr}.ch__h{position:static}.cols,.ba{grid-template-columns:1fr}}
</style></head><body>
${fixture ? `<p class="fixture">Fixture: invented test data, not real research</p>` : ""}
<header class="wrap cover"><p class="cover__meta"><span>Case study</span><span>${esc(brief.run || "")}</span><span>${refs.length} references logged</span><span>${cards.length} directions</span></p>
<h1>${esc(title)}</h1>${lede ? `<p>${esc(lede)}</p>` : ""}</header>
<main class="wrap">${chapters.join("\n")}</main>
<footer class="wrap colophon">Built by design-research-check from the run folder. Every image and number on this page comes from a file in it. Reference images belong to their creators and are shown here as research notes, not as work by this project.</footer>
</body></html>
`;
}
