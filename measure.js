/* Anonymous counts. Fixed event names only, each at most once per browser. Never pattern text, names or IDs.
   Groups: "own" = this browser has started its own pattern; "sample" = only the sample so far; "none" = neither.
   Phases never mix: each has its own marks in the browser and its own name prefix.
   "test-" = technical checks (?test=1), "pre-" = before the start date, no prefix = the real 28-day test. */
(function (root) {
  "use strict";
  const G = ["own", "sample", "none"], by = n => G.map(g => n + "-" + g);
  const EVENTS = ["visit", "guide", "from-pinterest", "from-youtube", "from-tiktok", "from-search", "from-direct", "from-other",
    "started", "start-own", "start-sample", "followed", "followed-own", "followed-sample", "finished", "pdf-help",
    ...by("return-day"), ...by("price-seen"), ...by("price-yes"), ...by("price-no_price"), ...by("price-no")];
  function source(tag, referrer, host) {
    if (["pinterest", "youtube", "tiktok", "search"].includes(tag)) return tag;
    let h = ""; try { h = new URL(referrer).hostname.toLowerCase(); } catch { return "direct"; }
    if (h === host) return "direct";
    if (/(^|\.)pinterest\.[a-z.]+$|^pin\.it$|com\.pinterest/.test(h)) return "pinterest";
    if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) return "youtube";
    if (/(^|\.)tiktok\.com$/.test(h)) return "tiktok";
    if (/^(www\.)?google\.[a-z.]+$|googlequicksearchbox|(^|\.)(bing|duckduckgo|ecosia|qwant|startpage)\.(com|org)$|(^|\.)search\.(yahoo|brave)\.com$|(^|\.)yandex\.[a-z.]+$/.test(h)) return "search";
    return "other";
  }
  const phase = (start, test, utcDay) => test ? "test-" : /^\d{4}-\d\d-\d\d$/.test(start || "") && utcDay >= start ? "" : "pre-";
  function meter({ code, prefix = "", seen, save, sync = () => {}, send, today, tag, referrer, host, robot }) {
    const on = () => /^[a-z0-9-]+$/i.test(code || "") && !seen.owner && !robot;
    const day = () => typeof today === "function" ? today() : today;
    function once(name) {
      sync();                                                              // marks made by another open tab
      if (!on() || !EVENTS.includes(name) || seen[name]) return false;     // nothing is marked while counting is off
      seen[name] = 1; save(seen); send(prefix + name); return true;
    }
    const group = () => seen["start-own"] ? "own" : seen["start-sample"] ? "sample" : "none";
    const kind = own => own ? "own" : "sample";
    const origin = () => { if (!seen.src) { seen.src = source(tag, referrer, host); save(seen); } return seen.src; };
    const m = {
      on, once, group,
      // Help articles: remember where the browser came from, but only opening the tool itself is a "visit"
      guide() { if (on()) { origin(); once("guide"); } },
      open() {
        if (!on()) return;
        if (once("visit")) once("from-" + origin());
        if (!seen.first) { seen.first = day(); save(seen); }
        else if (seen.first !== day() && !seen.back) { seen.back = 1; once("return-day-" + group()); }
      },
      start(own) { once("started"); once("start-" + kind(own)); },
      follow(own) { m.start(own); once("followed"); once("followed-" + kind(own)); },
      // The group is fixed when the price is first seen, so seen and answered always share a denominator
      price() { sync(); if (on() && !seen.priceGroup) { seen.priceGroup = group(); once("price-seen-" + seen.priceGroup); } },
      answer(a) { sync(); if (!on() || seen.answered || !["yes", "no_price", "no"].includes(a)) return; m.price(); seen.answered = 1; once(`price-${a}-${seen.priceGroup}`); }
    };
    return m;
  }
  /* The counter refuses more than 4 requests a second, so events wait in line. Unsent ones stay in the browser
     and go out on the next visit. After 3 failures in a row (an ad blocker, no network) this page stops trying. */
  function queue({ box, save, request, wait, gap = 350 }) {
    let busy = false, fails = 0;
    function pump() {
      if (busy || !box.q.length || fails >= 3) return;
      busy = true; const name = box.q[0];
      request(name, ok => {
        if (ok) { box.q.shift(); fails = 0; save(); } else fails++;
        wait(() => { busy = false; pump(); }, ok ? gap : gap * 4 * fails);
      });
    }
    box.q = Array.isArray(box.q) ? box.q : [];
    return { add(name) { box.q.push(name); save(); pump(); }, pump };
  }
  function inBrowser(C) {
    const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* blocked */ } };
    const url = new URLSearchParams(location.search), q = k => url.get(k);
    if (q("owner") === "1") set("psr.owner", "1"); if (q("owner") === "0") set("psr.owner", null);
    if (q("test") === "1") set("psr.test", "1"); if (q("test") === "0") set("psr.test", null);
    const test = q("test") === "1" || (q("test") !== "0" && get("psr.test") === "1"), owner = !test && (q("owner") === "1" || get("psr.owner") === "1");
    const prefix = phase(C.start, test, new Date().toISOString().slice(0, 10)), KEY = "psr.seen." + (prefix.slice(0, -1) || "live");
    let seen = {}; try { seen = JSON.parse(get(KEY)) || {}; } catch { /* unreadable */ }
    const save = () => set(KEY, JSON.stringify(seen)); let line = null;
    const m = meter({
      code: owner ? "" : C.counter, prefix, seen, save, today: () => new Date().toLocaleDateString("en-CA"),
      sync() { try { const s = JSON.parse(get(KEY)) || {}; delete s.q; Object.assign(seen, s); } catch { /* blocked */ } }, tag: q("s"),
      referrer: document.referrer, host: location.hostname, robot: navigator.webdriver, send: name => line.add(name)
    });
    if (m.on()) {
      line = queue({ box: seen, save, wait: (f, ms) => setTimeout(f, ms), request(name, done) {
        const i = new Image(); i.onload = () => done(true); i.onerror = () => done(false);
        i.src = `https://${C.counter}.goatcounter.com/count?p=${name}&e=true&rnd=${Math.random().toString(36).slice(2)}`;
      } });
      line.pump();
    }
    return Object.assign(m, { seen, label: test ? "Test mode: kept apart from real results" : owner ? "Not counted on this device" : "" });
  }
  const api = { EVENTS, source, phase, meter, queue, inBrowser };
  if (typeof module !== "undefined") module.exports = api; else root.Measure = api;
})(this);
