(() => {
  "use strict";
  const $ = id => document.getElementById(id), R = window.PatternReader, C = window.SITE_CONFIG;
  const KEY = "psr.project";
  const SAMPLE = `Simple Ribbed Hat
Sizes: XS (S, M, L)
Finished circumference: 12¾ (16, 17½, 19¼)"
Gauge: 20 sts = 4" in stockinette stitch
BRIM
With 16" circular needle, CO 64 (80, 88, 96) sts. Join to work in the round, being careful not to twist. PM for beginning of round.
Rnds 1-8: *K2, p2; rep from * to end.
BODY
Knit every round until hat measures 5 (6, 6½, 7)" from cast-on edge.
CROWN
Change to double-pointed needles when needed.
Rnd 1: *K6, k2tog; rep from * to end. 56 (70, 77, 84) sts.
Rnd 2: Knit.
Rnd 3: *K5, k2tog; rep from * to end. 48 (60, 66, 72) sts.
Rnd 4: Knit.
Rnd 5: *K4, k2tog; rep from * to end. 40 (50, 55, 60) sts.
Rnd 6: *K3, k2tog; rep from * to end. 32 (40, 44, 48) sts.
Rnd 7: *K2, k2tog; rep from * to end. 24 (30, 33, 36) sts.
Rnd 8: *K1, k2tog; rep from * to end. 16 (20, 22, 24) sts.
Rnd 9: *K2tog; rep from * to end. 8 (10, 11, 12) sts.
FINISHING
Cut yarn, thread through remaining sts and pull tight. Weave in ends.`;

  /* ---------- storage: this browser only; falls back to memory when blocked ---------- */
  const mem = {};
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode or full */ } },
    del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { /* blocked */ } }
  };

  /* ---------- anonymous counts: see measure.js ---------- */
  const M = window.Measure.inBrowser(C), seen = M.seen;
  $("owner").textContent = M.label; $("owner").hidden = !M.label;
  let answeredNow = false;
  M.open();
  /* A tab left open overnight and looked at the next day is a return too */
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && M.open());
  const asked = () => seen.answered || answeredNow;
  $("privacy").textContent = "Your pattern, size and place are saved only in this browser. They are never sent anywhere. " +
    (C.counter ? "We count visits, the kind of site you came from and a few button uses (for example, that someone started a pattern) with GoatCounter, without cookies, names or IDs. GoatCounter also keeps totals for browser type, screen size and country." : "Nothing is being counted at the moment.");
  $("cost").textContent = C.price;
  $("anon").textContent = C.counter ? "Only the number of answers is counted. No name or email." : "Answers are not being collected at the moment.";

  /* ---------- views ---------- */
  let p = store.get(KEY), d = null, pick = null, items = [];
  if (p && (typeof p.text !== "string" || !p.text.trim() || !(Number.isInteger(p.count) && p.count > 0 && p.count < 21) || !(Number.isInteger(p.size) && p.size >= 0 && p.size < p.count) || !Array.isArray(p.names) || p.names.length !== p.count)) p = null;
  if (p) { p.row = Math.max(0, p.row | 0); p.moved = Math.max(0, p.moved | 0); p.names = p.names.map(String); p.title = String(p.title || "My pattern"); }
  const VIEWS = ["home", "size", "follow", "finish"];
  function show(v) {
    VIEWS.forEach(x => $(x).hidden = x !== v);
    $("price").hidden = !(v === "finish" || (v === "follow" && p && p.moved >= 5 && !asked()) || askOpen);
    if (v === "follow") $("listBox").before($("price")); else document.querySelector("main").append($("price"));
    const h = $(v).querySelector("h1"); if (h.tabIndex === -1) h.focus({ preventScroll: true });
    scrollTo(0, 0); if (v === "home") home(); wake(v === "follow");
  }
  let askOpen = false;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const save = () => p && store.set(KEY, p);

  function home() {
    const b = $("resume"); b.hidden = !p;
    if (p) { build(); b.textContent = `Continue “${p.title}”, step ${Math.min(p.at + 1, items.length)} of ${items.length}`; }
  }
  function fail(m) { $("err").textContent = m; $("err").hidden = false; $("text").focus(); }
  let draft = null;
  function read(text, sample) {
    $("err").hidden = true;
    if (text.trim().length < 20) return fail("Paste at least a few lines of your pattern first.");
    if (text.length > 200000) return fail("That is too long. Paste one pattern at a time.");
    d = R.detect(text); draft = { text, sample, count: d.count }; pick = d.count === 1 ? 0 : null;
    $("count").value = d.count; sizeView(); show("size");
  }
  const names = n => n === d.count ? d.sizes : Array.from({ length: n }, (_, i) => "Size " + (i + 1));
  function sizeView() {
    const n = draft.count, note = $("sizeNote");
    note.textContent = d.odd && n === d.count ? "Some size lists in this pattern are written in a way this page can't read safely, like 80-88-96. They are shown as written, so check those numbers yourself."
      : n === 1 ? "No size list found. You can still follow the pattern step by step. If it does have sizes, set how many below."
      : d.conflict && n === d.count ? `The size names and the numbers don't match. Most lists have ${n} numbers. Check this against your pattern.`
      : !d.named && n === d.count ? `No size names found, but the pattern lists ${n} numbers at a time. Size 1 is the first number.` : "";
    note.hidden = !note.textContent;
    $("chips").replaceChildren(...(n === 1 ? [] : names(n).map((s, i) => { const b = el("button", s); b.setAttribute("aria-pressed", i === pick); b.onclick = () => { pick = i; sizeView(); $("chips").children[i].focus(); }; return b; })));
    const ex = pick === null || n === 1 ? [] : d.steps.map(s => ({ s, r: R.resolve(s, pick, n) })).filter(x => x.r.some(y => y.all)).slice(0, 3);
    $("preview").replaceChildren(...ex.map(x => { const li = el("li"); li.append(...parts(x.r)); li.append(el("small", x.s)); return li; }));
    $("check").hidden = !ex.length; $("start").disabled = pick === null;
  }
  function parts(r, tap) {
    return r.map(x => {
      if (x.t != null) return document.createTextNode(x.t);
      if (x.q) return el("span", x.q, "q");
      const e = el(tap ? "button" : "b", x.v, "ring");
      if (tap) { e.setAttribute("aria-label", `${x.v}, show all sizes`); e.onclick = () => allSizes(x); }
      return e;
    });
  }
  function allSizes(x) {
    const a = $("all"); if (!a.hidden && a.dataset.src === x.src) { a.hidden = true; return; }
    a.dataset.src = x.src; a.replaceChildren();
    x.all.forEach((v, i) => { if (i) a.append(" · "); a.append(el(i === p.size ? "b" : "span", `${p.names[i]}: ${v}`)); }); a.hidden = false;
  }
  function build() {
    items = []; let part = "";
    for (const s of R.toSteps(p.text)) { if (R.isHeading(s)) part = s.replace(/:$/, ""); else items.push({ s, part }); }
    if (!items.length) items = R.toSteps(p.text).map(s => ({ s, part: "" }));
    p.at = Math.max(0, Math.min(p.at | 0, items.length - 1));
  }
  function draw() {
    const it = items[p.at], r = R.resolve(it.s, p.size, p.count), n = R.rowsIn(R.plain(r));
    $("where").textContent = `Step ${p.at + 1} of ${items.length}`;
    $("sizeBtn").textContent = p.count === 1 ? "Set size" : "Size " + p.names[p.size].replace(/^Size /, "");
    const s = $("stitches"); s.style.setProperty("--p", Math.round(100 * p.at / items.length) + "%"); s.setAttribute("aria-valuemax", items.length); s.setAttribute("aria-valuenow", p.at);
    $("part").textContent = it.part; $("part").hidden = !it.part;
    $("step").replaceChildren(...parts(r, true)); $("all").hidden = true; $("warn").hidden = !r.some(x => x.q);
    $("counter").hidden = n < 2; $("rows").textContent = `${p.row} of ${n} rows done`; $("minus").disabled = p.row < 1; $("plus").disabled = p.row >= n;
    const nx = items[p.at + 1]; $("next").textContent = nx ? "Next: " + R.plain(R.resolve(nx.s, p.size, p.count)) : "This is the last step.";
    $("prev").disabled = p.at === 0; $("done").textContent = nx ? "Done, next" : "Done";
    $("list").replaceChildren(...items.map((x, i) => { const li = el("li"), b = el("button", R.plain(R.resolve(x.s, p.size, p.count))); if (i === p.at) b.setAttribute("aria-current", "step"); b.onclick = () => { go(i); $("listBox").open = false; scrollTo(0, 0); }; li.append(b); return li; }));
  }
  function go(i) { p.at = i; p.row = 0; save(); draw(); }
  function done() {
    p.moved = (p.moved || 0) + 1;
    if (p.moved >= 5) M.follow(!p.sample);
    if (p.at + 1 >= items.length) { M.once("finished"); save(); return show("finish"); }
    go(p.at + 1);
    if (p.moved >= 5 && !asked()) $("price").hidden = false;
  }
  function another() { $("text").value = ""; askOpen = false; show("home"); }

  $("go").onclick = () => read($("text").value, false);
  $("sample").onclick = () => { $("text").value = ""; read(SAMPLE, true); };
  $("resume").onclick = () => { build(); draw(); show("follow"); };
  $("count").onchange = () => { const n = Math.max(1, Math.min(20, Math.round(+$("count").value) || 1)); $("count").value = n; draft.count = n; pick = n === 1 ? 0 : null; sizeView(); };
  $("back").onclick = () => { $("text").value = draft.sample ? "" : draft.text; show("home"); };
  $("start").onclick = () => {
    if (p && !p.sample && p.text !== draft.text && p.at > 0 && !confirm(`This replaces “${p.title}”, where you are at step ${p.at + 1}. Go on?`)) return;
    const same = p && p.text === draft.text, title = R.toSteps(draft.text)[0].slice(0, 40);
    p = { text: draft.text, sample: draft.sample, count: draft.count, size: pick, names: names(draft.count), title, at: same ? p.at : 0, row: same ? p.row : 0, moved: same ? p.moved : 0 };
    M.start(!p.sample); build(); save(); $("text").value = ""; draw(); show("follow");
  };
  $("sizeBtn").onclick = () => { d = R.detect(p.text); draft = { text: p.text, sample: p.sample, count: p.count }; pick = p.size; $("count").value = p.count; sizeView(); show("size"); };
  $("prev").onclick = () => p.at && go(p.at - 1);
  $("done").onclick = done;
  $("plus").onclick = () => { p.row++; save(); draw(); }; $("minus").onclick = () => { p.row--; save(); draw(); };
  $("other").onclick = $("again").onclick = another;
  $("forget").onclick = () => { if (confirm("Delete this pattern and your place from this browser?")) { store.del(KEY); p = null; another(); } };
  $("review").onclick = () => { draw(); show("follow"); };
  $("askApp").onclick = () => { askOpen = true; $("price").hidden = false; $("price").scrollIntoView({ block: "center" }); };
  $("answers").onclick = e => { const a = e.target.dataset.a; if (!a || asked()) return; M.answer(a); answeredNow = true; answered(); };
  function answered() { $("answers").hidden = true; $("thanks").hidden = false; }
  if (asked()) answered();
  /* "Seen" = the price line itself fully on screen for one second in a visible tab */
  let timer = 0;
  new IntersectionObserver(e => {
    clearTimeout(timer);
    if (e[e.length - 1].intersectionRatio >= .99) timer = setTimeout(() => document.visibilityState === "visible" && M.price(), 1000);
  }, { threshold: [0, .99] }).observe($("price").querySelector(".cost"));
  $("pdfHelp").ontoggle = () => $("pdfHelp").open && M.once("pdf-help");
  addEventListener("keydown", e => { if ($("follow").hidden || /INPUT|TEXTAREA|BUTTON|SUMMARY/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === "ArrowRight") done(); if (e.key === "ArrowLeft" && p.at) go(p.at - 1); });

  /* keep the screen on while following, where the browser allows it */
  let lock = null;
  async function wake(on) { try { if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request("screen"); lock.onrelease = () => lock = null; } else if (!on && lock) await lock.release(); } catch { /* not allowed */ } }
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && wake(!$("follow").hidden));
  /* Pasted text survives a refresh in this tab, before a size has been picked */
  const DRAFT = "psr.draft";
  try { $("text").value = $("text").value || sessionStorage.getItem(DRAFT) || ""; } catch { /* blocked */ }
  addEventListener("pagehide", () => { try { const t = $("follow").hidden && $("finish").hidden ? $("text").value : ""; t && t.length <= 200000 ? sessionStorage.setItem(DRAFT, t) : sessionStorage.removeItem(DRAFT); } catch { /* blocked */ } });
  show("home");
})();
