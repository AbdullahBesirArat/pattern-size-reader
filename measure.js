/* Anonymous counts. Fixed event names only, each at most once per browser. Never pattern text, names or IDs.
   Groups: "own" = this browser has started its own pattern; "sample" = only the sample so far; "none" = neither. */
(function (root) {
  "use strict";
  const G = ["own", "sample", "none"], by = n => G.map(g => n + "-" + g);
  const EVENTS = ["visit", "from-pinterest", "from-youtube", "from-tiktok", "from-search", "from-direct", "from-other",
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
  function meter({ code, seen, save, send, today, tag, referrer, host, robot }) {
    const on = () => /^[a-z0-9-]+$/i.test(code || "") && !seen.owner && !robot;
    function once(name) {
      if (!on() || !EVENTS.includes(name) || seen[name]) return false;     // nothing is marked while counting is off
      seen[name] = 1; save(seen); send(name); return true;
    }
    const group = () => seen["start-own"] ? "own" : seen["start-sample"] ? "sample" : "none";
    const kind = own => own ? "own" : "sample";
    const m = {
      on, once, group,
      open() {
        if (!on()) return;
        once("visit");
        if (!seen.src) { seen.src = 1; once("from-" + source(tag, referrer, host)); }
        if (!seen.first) { seen.first = today; save(seen); }
        else if (seen.first !== today && !seen.back) { seen.back = 1; once("return-day-" + group()); }
      },
      start(own) { once("started"); once("start-" + kind(own)); },
      follow(own) { m.start(own); once("followed"); once("followed-" + kind(own)); },
      // The group is fixed when the price is first seen, so seen and answered always share a denominator
      price() { if (on() && !seen.priceGroup) { seen.priceGroup = group(); once("price-seen-" + seen.priceGroup); } },
      answer(a) { if (!on() || seen.answered || !["yes", "no_price", "no"].includes(a)) return; m.price(); seen.answered = 1; once(`price-${a}-${seen.priceGroup}`); }
    };
    return m;
  }
  const api = { EVENTS, source, meter };
  if (typeof module !== "undefined") module.exports = api; else root.Measure = api;
})(this);
