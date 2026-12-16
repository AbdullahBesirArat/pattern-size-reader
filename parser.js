/* Pattern reader. Runs only in the browser; never sends text anywhere.
   Rule: a number list is reduced to one size only when it has exactly as many values as there are sizes.
   Anything else that looks like a size list is left untouched and flagged. */
(function (root) {
  "use strict";
  const FR = "¼½¾⅓⅔⅛⅜⅝⅞";
  const UNIT = "(?:\\s?(?:\"|”|″|''|cm|mm|in\\b|inches|yds?|yards|m\\b|g\\b|sts?\\b|rows?\\b|rnds?\\b|rounds?\\b|times\\b|x\\b|nd\\b|rd\\b|th\\b))?";
  const NUM = `(?:\\d+\\s\\d+/\\d+(?![\\s\\d]*/)|\\d+/\\d+(?![\\s\\d]*/)|\\d+(?:[.]\\d+)?(?:\\s?[${FR}])?|[${FR}])`;
  const DASH = "(?:-{1,2}|–|—)";
  const VAL = `(?:${NUM}${UNIT}|${DASH})`;
  const SIZE = "(?:\\d?X-?(?:Small|Large)|\\d?X{1,4}[SL]|\\d{1,2}X|X-?Small|X-?Large|Small|Medium|Large|[SML]|One Size|Newborn|\\d{1,2}T|(?:Baby|Toddler|Child|Teen|Adult|Women'?s?|Men'?s?)(?:\\s(?:X-?Small|X-?Large|Small|Medium|Large|\\d?X{0,3}[SL]|M))?|\\d+(?:-\\d+)?\\s?(?:months?|mos?|yrs?|years?)|\\d+(?:-\\d+)?)";
  const SEP = "\\s*[,:;/|]\\s*";
  const groups = v => `(?:\\s*[(\\[{]\\s*${v}(?:${SEP}${v})*\\s*[,;]?\\s*[)\\]}])+`;
  const before = "(?<![\\d.,½¼¾-])(?<!\\d\\s?/\\s?)(?<!\\d[a-z]*)(?<!\\bUS\\s?)";   // "k2 (3, 4)" counts, "US 7 (4.5 mm)" does not
  const LIST = () => new RegExp(`${before}(${VAL})(${groups(VAL)})`, "gi");
  const SLASH = () => new RegExp(`${before}${NUM}(?:\\s?/\\s?${NUM}){2,19}(?![\\w/])`, "g");
  const INNER = () => new RegExp(`[(\\[]\\s*${VAL}(?:${SEP}${VAL})+\\s*[)\\]]`, "gi");
  const SIZELIST = new RegExp(`(?<![\\w-])(${SIZE})(${groups(SIZE)})`, "i");
  const SIZEFLAT = new RegExp(`(?<![\\w-])${SIZE}(?:\\s*[,/|]\\s*(?:and\\s+)?${SIZE}){1,}(?![\\w])`, "i");

  const COMBO = `${SIZE}(?:\\s?/\\s?${SIZE})?`, COMBOLIST = new RegExp(`(?<![\\w/-])(${COMBO})\\s*[(\\[]\\s*(${COMBO}(?:\\s*[,;|]\\s*${COMBO})*)\\s*[)\\]]`, "i");   // "XS/S (M/L, XL/2XL)"

  /* Shapes that look like size lists but can't be read safely: shown as written, with a warning. */
  const LOOSE = `(?:${NUM}(?:(?:st|nd|rd|th)\\b)?|n/?a\\b|none\\b|x\\b|${DASH})`;
  const notRows = "(?<!\\b(?:rows?|rnds?|rounds?|sts?|stitch(?:es)?|needles?|sizes?|steps?|markers?)\\s)";
  const ODD = () => [
    new RegExp(`${before}${notRows}${NUM}(?:\\s?(?:-|–|—)\\s?${NUM}){2,19}(?![\\w/-])`, "gi"),                          // 80-88-96
    new RegExp(`${before}${NUM}(?:(?:st|nd|rd|th)\\b)?\\s*[(\\[{][\\s(\\[{]*${LOOSE}(?:[\\s,;:/|()\\[\\]{}]+${LOOSE}){1,30}[)\\]}]*`, "gi"),   // 80 (88 96 104), 80 (88, n/a, 104), missing bracket
    new RegExp(`${before}${NUM}(?:\\s?\\|\\s?${NUM}){2,19}`, "g"),                                                          // 80 | 88 | 96
    new RegExp(`${before}${notRows}${NUM}(?:\\s?,\\s(?:and\\s)?${NUM}){2,19}(?!\\s?[\\d,)])`, "gi")                        // 80, 88, 96
  ];

  const clean = s => s.trim().replace(/\s+/g, " ");
  const inner = g => g.replace(/[)\]}]\s*[(\[{]/g, ",").replace(/[()\[\]{}]/g, "").split(/[,:;|]|\/(?!\d)|(?<!\d)\//).map(clean).filter(Boolean);
  // "88/96/104" inside brackets is a list; "1/2" is a fraction
  const values = (first, g) => {
    let v = inner(g);
    if (v.length === 1 && (v[0].match(/\//g) || []).length >= 2) v = v[0].split("/").map(clean);
    return [clean(first), ...v];
  };

  function normalise(t) {
    return String(t).replace(/\r\n?/g, "\n").replace(/[\u00a0\u2007\u202f]/g, " ").replace(/[\u200b\ufeff]/g, "").replace(/\t/g, " ");
  }
  const open = s => (s.match(/[(\[{]/g) || []).length > (s.match(/[)\]}]/g) || []).length;
  const ROW = /^(?:(?:set-?up|next|foundation|foll(?:owing)?)\s+)?(?:rows?|rnds?|rounds?)\b/i;

  /* Join lines broken by PDF copying, then split run-on "Row 1: … Row 2: …" text. */
  function toSteps(text) {
    const out = []; let gap = true;
    for (const raw of normalise(text).split("\n")) {
      const l = clean(raw);
      if (!l) { gap = !(out.length && open(out[out.length - 1])); continue; }
      const p = out[out.length - 1];
      const joins = p && !gap && !/^[•*●▪-]\s/.test(l) && !ROW.test(l) &&
        (open(p) || /[,&–-]$/.test(p) || (/^[a-z(\[\d]/.test(l) && !/[.:!?]$/.test(p) && p.length > 34));
      if (joins) out[out.length - 1] = p + " " + l; else out.push(l);
      gap = false;
    }
    const steps = [];
    for (const l of out) l.split(/(?<=[.;)\]]\s)(?=(?:Rows?|Rnds?|Rounds?)\s\d+(?:\s?(?:-|–|—|to|and|&)\s?\d+)?(?:\s\([^)]*\))?\s?[:.])/i).map(clean).filter(Boolean).forEach(s => steps.push(s));
    return steps;
  }

  /* Every list that could name the sizes; detect() keeps the one that fits the numbers. */
  function sizeNames(steps) {
    const strong = [], weak = [];
    const real = a => new Set(a.map(x => x.toLowerCase())).size === a.length && a.every(x => !/^\d{3,}/.test(x));
    steps.forEach((s, i) => {
      if (/^sizes?\b.*\bonly\b/i.test(s)) return;                       // "Size M (L) only:" is an instruction
      const m = /^(?:finished\s+|to\s+fit\s+)?sizes?\b(?:\s+(?:available|included))?\s*[:\-–—]?\s*(.*)$/i.exec(s);
      const body = m ? m[1] || steps[i + 1] || "" : s, a = SIZELIST.exec(body), b = SIZEFLAT.exec(body);
      const k = COMBOLIST.exec(body), combo = k && k[0].includes("/") && [k[1], ...k[2].split(/[,;|]/)].map(clean);
      if (m && combo && real(combo)) { strong.push(combo); return; }
      const la = a && values(a[1], a[2]), lb = b && b[0].split(/\s*[,/|]\s*(?:and\s+)?/i).map(clean);
      const letters = l => l.filter(x => /^(?:\d?x{0,4}[sml]|\d{1,2}x|\d?x-?small|small|medium|large|\d?x-?large)$/i.test(x)).length >= Math.min(3, l.length);
      if (m) [la, lb].forEach(l => l && real(l) && (l.length > 2 || letters(l)) && strong.push(l));
      else if (la && real(la) && la.length > 2 && letters(la)) weak.push(la);   // "XS (S, M, L)" without the word "Sizes"
    });
    return strong.concat(weak);
  }

  function detect(text) {
    const steps = toSteps(text), found = sizeNames(steps), c = {};
    for (const s of steps) {
      for (const m of s.matchAll(LIST())) { const v = values(m[1], m[2]); if (notSizes(v, s, m.index + m[0].length)) continue; const n = v.length; c[n] = (c[n] || 0) + 1; }
      for (const m of s.matchAll(SLASH())) { const n = m[0].split("/").length; if (n > 2) c[n] = (c[n] || 0) + 1; }
    }
    const ranked = Object.entries(c).map(([n, k]) => [+n, k]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    // Pairs are often sub-groups ("Size M (L) only"), so a longer list seen three times outranks them
    const best = ranked[0] && ranked[0][0] === 2 ? ranked.find(x => x[0] > 2 && x[1] > 2) || ranked[0] : ranked[0];
    // Names win only when the numbers support them, or when there are hardly any numbers
    const names = found.filter(l => c[l.length] > 2 && c[l.length] * 4 >= best[1]).sort((a, b) => b.length - a.length)[0] || found.find(l => best && l.length === best[0]) || found.find(l => !best || best[1] < 3 || (c[l.length] || 0) * 2 >= best[1]) || null;
    const conflict = !names && found.some(l => l.length > 2);
    const count = names ? names.length : best && (best[0] > 2 || best[1] > 1) ? best[0] : 1;
    const read = steps.map(s => resolve(s, 0, count > 1 ? count : 99)), strange = read.filter(r => r.some(x => x.odd)).length;
    const good = read.filter(r => r.some(x => x.all) && !r.some(x => x.odd)).length;
    const sizes = names || Array.from({ length: count }, (_, i) => count === 1 ? "One size" : "Size " + (i + 1));
    return { steps, count, sizes, named: !!names, conflict, odd: strange > 0 && strange >= good, lists: best ? best[1] : 0 };
  }

  const unitOf = v => (/(cm|mm|yds?|yards|inches|in|m|g|"|”)$/i.exec(v.replace(/[\d\s./¼½¾⅓⅔⅛⅜⅝⅞]+/g, "")) || [""])[0].toLowerCase();
  /* "4 in (10 cm)" is a conversion; "Rnd 2: inc x 6 (12)" ends with a stitch count. Neither is a size list. */
  function notSizes(all, step, end) {
    const first = unitOf(all[0]), rest = all.slice(1).map(unitOf);
    if (rest.some(u => u && u !== first) && !(first === "" && all.length > 2 && rest.slice(0, -1).every(u => u === ""))) return "text";
    if (all.length === 2 && ROW.test(step) && /^[\s.]*$/.test(step.slice(end))) return "flag";
    return "";
  }

  /* → [{t:text}] | {v:value, all:[…], src} for a chosen number | {q:text} for a list we refuse to guess */
  function resolve(step, idx, count) {
    const hits = [];
    const free = (a, b) => !hits.some(h => a < h.b && b > h.a);
    if (count > 1) {
      for (const m of step.matchAll(LIST())) {
        const all = values(m[1], m[2]), a = m.index, b = a + m[0].length;
        const no = notSizes(all, step, b);
        if (no === "text") hits.push({ a, b, skip: true });
        else if (all.length === count && !no) hits.push({ a, b, v: all[idx], all, src: m[0] });
        else if (no) hits.push({ a, b, q: m[0] });
        else if (all.length > 2) hits.push({ a, b, q: m[0] });
      }
      for (const m of step.matchAll(SLASH())) {
        const all = m[0].split("/").map(clean), a = m.index, b = a + m[0].length;
        if (free(a, b)) hits.push(all.length === count ? { a, b, v: all[idx], all, src: m[0] } : { a, b, q: m[0] });
      }
      // "1 (2, 3) – 4 (5, 6)" may be one list for six sizes or a range: don't choose
      const H = hits.filter(h => h.all).sort((x, y) => x.a - y.a);
      H.forEach((h, i) => { const g = H[i + 1]; if (g && /^\s*[-–—]\s*$/.test(step.slice(h.b, g.a))) [h, g].forEach(z => { z.q = z.q || step.slice(z.a, z.b); z.odd = 1; }); });
      ODD().forEach((re, i) => { for (const m of step.matchAll(re)) {
        const a = m.index, b = a + m[0].trimEnd().length;
        if (i === 3 && m[0].split(",").length !== count) continue;
        if (free(a, b)) hits.push({ a, b, q: step.slice(a, b), odd: 1 });
      } });
      for (const m of step.matchAll(INNER())) { const a = m.index, b = a + m[0].length; if (free(a, b)) hits.push({ a, b, q: m[0] }); }
    }
    hits.sort((x, y) => x.a - y.a);
    const out = []; let p = 0;
    for (const h of hits) {
      if (h.skip) continue;
      if (h.a > p) out.push({ t: step.slice(p, h.a) });
      if (h.q) out.push(h.odd ? { q: h.q, odd: 1 } : { q: h.q });
      else {
        const none = new RegExp(`^${DASH}$`).test(h.v);
        // "4 (5, 6) cm" keeps its unit in the text; "4 cm (5 cm, 6 cm)" carries it in the value
        out.push({ v: none ? "none" : h.v, none, all: h.all, src: h.src });
      }
      p = h.b;
      if (!h.q && /[a-z]/i.test(step[p] || "") && !/^(?:st|nd|rd|th)\b/i.test(step.slice(p))) out.push({ t: " " });
    }
    if (p < step.length) out.push({ t: step.slice(p) });
    return out;
  }

  /* "Rows 3-8:" → 6 rows to count */
  function rowsIn(text) {
    const m = /^(?:rows?|rnds?|rounds?)\s+(\d+)\s?(?:-|–|—|to|through)\s?(\d+)\b/i.exec(text);
    const n = m ? +m[2] - +m[1] + 1 : 1;
    return n > 1 && n < 500 ? n : 1;
  }
  const plain = parts => parts.map(p => p.t ?? p.q ?? p.v).join("");
  const isHeading = s => s.length < 46 && !/[.,;]$/.test(s) && !/\d/.test(s) && !ROW.test(s) && (/:$/.test(s) || s === s.toUpperCase() || /^[A-Z][\w'’&-]*(?:\s[\w'’&-]+){0,4}$/.test(s));
  const api = { detect, resolve, toSteps, rowsIn, plain, isHeading };
  if (typeof module !== "undefined") module.exports = api; else root.PatternReader = api;
})(this);
