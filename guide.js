(() => { "use strict"; const M = window.Measure.inBrowser(window.SITE_CONFIG); M.guide(); const o = document.getElementById("owner"); o.textContent = M.label; o.hidden = !M.label; })();
