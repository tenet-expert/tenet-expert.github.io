/* TO-PRICES · «Цены ТО» — стоимость регламентного ТО TENET и CHERY (файлы от 09.12.26, загружены 15.12.2026). */
(function(){
  var TO_DATA = {"tenet": [{"m": "T4", "v": "1.5T 6DCT Prime", "p": [16894, 23665, 23665, 32543, 31955, 23655, 62749, 23665, 31955, 32543, 23655]}, {"m": "T4", "v": "1.5T 7DCT 4WD", "p": [16894, 24231, 24231, 31393, 32521, 24231, 76018, 24231, 32521, 31293, 24231]}, {"m": "T4", "v": "1.5 MT Line", "p": [16730, 23500, 23500, 41697, 30040, 23500, 41700, 23500, 30040, 43696, 23500]}, {"m": "T4", "v": "1.5 CVT Line", "p": [16730, 23500, 23500, 32750, 53734, 23500, 33800, 23500, 62344, 32750, 23500]}, {"m": "T7", "v": "1.6T 2WD", "p": [17369, 25158, 25158, 32244, 31547, 25158, 63704, 25158, 31547, 32244, 25158]}, {"m": "T7", "v": "1.6T 4WD", "p": [17369, 25158, 25158, 32244, 31547, 50683, 63704, 25158, 31547, 33994, 50683]}, {"m": "T8", "v": "2.0T 4WD", "p": [18409, 25733, 25733, 35631, 32122, 51258, 64830, 25733, 32122, 37097, 51258]}, {"m": "T4L", "v": "1.5T FWD", "p": [16894, 24117, 24117, 32645, 32407, 24117, 62500, 24117, 32407, 32645, 24117]}, {"m": "T9", "v": "2.0T 4WD", "p": [18246, 25570, 25570, 37284, 32110, 44733, 56972, 25570, 32110, 35912, 44733]}, {"m": "T9", "v": "2.0T 4WD", "p": [18246, 25570, 25570, 37284, 32110, 44733, 56972, 25570, 32110, 35912, 44733]}, {"m": "A8", "v": "1.6T 2WD", "p": [18409, 26200, 26200, 37912, 32100, 26200, 57100, 26200, 32100, 37950, 26200]}, {"m": "A8", "v": "2.0T 2WD", "p": [18409, 26200, 26200, 37912, 32100, 26200, 57100, 26200, 32100, 37950, 26200]}], "chery": [{"m": "TIGGO 7L", "v": "1.6T DCT 2WD", "p": [16860, 24182, 24182, 31270, 30723, 24182, 62730, 24182, 30723, 31270, 24182]}, {"m": "TIGGO 7L", "v": "1.6T DCT 4WD", "p": [16860, 24182, 24182, 31270, 30723, 49707, 62730, 24182, 30723, 31270, 49707]}, {"m": "TIGGO 7 PRO MAX", "v": "1.5T CVT", "p": [17334, 24557, 24557, 31643, 50681, 24557, 31643, 24557, 61100, 31870, 28675]}, {"m": "TIGGO 7 PRO MAX", "v": "1.6T 4WD", "p": [17334, 25123, 25123, 32909, 27648, 37672, 64019, 25123, 27648, 32909, 41687]}, {"m": "ARRIZO 8", "v": "1.6T DCT", "p": [17903, 25227, 25227, 34129, 27752, 25227, 70729, 25227, 27752, 34129, 29242]}, {"m": "TIGGO 8 PRO MAX NEW", "v": "2.0T", "p": [18373, 25697, 25697, 35595, 28222, 43786, 64560, 25697, 28222, 35595, 47801]}, {"m": "TIGGO 8 PRO MAX NEW", "v": "1.6T FWD", "p": [16859, 24648, 24648, 31731, 27172, 24648, 69384, 24648, 27172, 31731, 30214]}, {"m": "TIGGO 8 PRO MAX", "v": "2.0T", "p": [18373, 25697, 25697, 35595, 28222, 43786, 64560, 25697, 28222, 35595, 47801]}, {"m": "TIGGO 9", "v": "2.0T 8AT 4WD", "p": [18210, 25535, 25535, 37250, 32075, 44698, 54840, 25535, 32075, 37250, 44698]}, {"m": "TIGGO 4 NEW", "v": "1.5T 6DCT", "p": [16858, 23629, 23629, 32507, 31919, 23629, 61815, 23629, 31919, 32507, 23629]}, {"m": "TIGGO 4 NEW", "v": "1.5 MT Line", "p": [16695, 22078, 22078, 29513, 34788, 22078, 29513, 22078, 34788, 29513, 22078]}, {"m": "TIGGO 4 NEW", "v": "1.5 CVT Line", "p": [16695, 22078, 22078, 29513, 48184, 22078, 29513, 22078, 58571, 29513, 22078]}, {"m": "TIGGO 4 PRO", "v": "1.5 CVT18", "p": [16695, 22078, 22078, 31701, 49786, 22078, 31701, 22078, 60174, 31701, 22078]}, {"m": "TIGGO 4 PRO", "v": "1.5T CVT025", "p": [17334, 24557, 24557, 31993, 50426, 24557, 31993, 24557, 60814, 31993, 29821]}, {"m": "TIGGO 4 PRO MT", "v": "", "p": [16695, 23918, 23918, 40298, 26443, 23918, 40298, 23918, 26443, 40298, 27432]}, {"m": "TIGGO 8 PRO", "v": "1.6 Т", "p": [18216, 25540, 25540, 32626, 28065, 25540, 62561, 25540, 28065, 32626, 29555]}, {"m": "TIGGO 7 PRO HYBRID", "v": "", "p": [17340, 25040, 25040, 34040, 55940, 25040, 64560, 25040, 25040, 55940, 34040]}, {"m": "TIGGO 8 PRO HYBRID", "v": "", "p": [17340, 25040, 25040, 34040, 55940, 25040, 54840, 25040, 25040, 55940, 34040]}]};
  var TO = { brand: "all", model: "", q: "" };
  var BRANDS = [["all", "Все"], ["tenet", "TENET"], ["chery", "CHERY"]];
  /* Базовые модели для фильтра; варианты двигателя/коробки сгруппированы под ними. [ключ, подпись, марка, [названия строк в файле]] */
  var MODELS = [
    ["t4", "T4", "tenet", ["T4"]],
    ["t4l", "T4L", "tenet", ["T4L"]],
    ["t7", "T7", "tenet", ["T7"]],
    ["t8", "T8", "tenet", ["T8"]],
    ["t9", "T9", "tenet", ["T9"]],
    ["a8", "A8", "tenet", ["A8"]],
    ["tg4", "Tiggo 4", "chery", ["TIGGO 4 NEW"]],
    ["tg4pro", "Tiggo 4 Pro", "chery", ["TIGGO 4 PRO", "TIGGO 4 PRO MT"]],
    ["tg7l", "Tiggo 7L", "chery", ["TIGGO 7L"]],
    ["tg7pm", "Tiggo 7 Pro Max", "chery", ["TIGGO 7 PRO MAX"]],
    ["tg7hyb", "Tiggo 7 Pro Hybrid", "chery", ["TIGGO 7 PRO HYBRID"]],
    ["tg8pro", "Tiggo 8 Pro", "chery", ["TIGGO 8 PRO"]],
    ["tg8pm", "Tiggo 8 Pro Max", "chery", ["TIGGO 8 PRO MAX"]],
    ["tg8pmn", "Tiggo 8 Pro Max New", "chery", ["TIGGO 8 PRO MAX NEW"]],
    ["tg8hyb", "Tiggo 8 Pro Hybrid", "chery", ["TIGGO 8 PRO HYBRID"]],
    ["tg9", "Tiggo 9", "chery", ["TIGGO 9"]],
    ["arr8", "Arrizo 8", "chery", ["ARRIZO 8"]]
  ];
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function money(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f"); }
  var ALIAS = {"тигго": "tiggo", "арризо": "arrizo", "тенет": "tenet", "чери": "chery", "гибрид": "hybrid"};
  function words(s){ return String(s || "").toLowerCase().replace(/ё/g, "е").split(/[^a-zа-я0-9]+/).filter(Boolean).map(function(w){ return ALIAS[w] || w; }); }
  function match(r, brand, q){
    if (!q) return true;
    var ws = words(r.m + " " + r.v + " " + brand);
    var joined = ws.join("");
    var parts = words(q);
    return parts.every(function(p){
      if (ws.some(function(w){ return w.indexOf(p) === 0; })) return true;
      return /[a-zа-я]/.test(p) && joined.indexOf(p) === 0;
    });
  }
  function modelOf(key){ for (var i = 0; i < MODELS.length; i++) if (MODELS[i][0] === key) return MODELS[i]; return null; }
  function inModel(r){
    var m = modelOf(TO.model);
    return !m || m[3].indexOf(r.m) >= 0;
  }
  function modelsForBrand(){
    return MODELS.filter(function(m){ return TO.brand === "all" || m[2] === TO.brand; });
  }
  function modelSelectHtml(){
    var list = modelsForBrand();
    if (TO.model && !list.some(function(m){ return m[0] === TO.model; })) TO.model = "";
    var opts = '<option value="">Все модели</option>';
    [["tenet", "TENET"], ["chery", "CHERY"]].forEach(function(b){
      var ms = list.filter(function(m){ return m[2] === b[0]; });
      if (!ms.length) return;
      opts += '<optgroup label="' + b[1] + '">' + ms.map(function(m){ return '<option value="' + m[0] + '"' + (TO.model === m[0] ? " selected" : "") + ">" + esc(m[1]) + "</option>"; }).join("") + "</optgroup>";
    });
    return '<label class="to-model"><span>Модель</span><select id="toModel" aria-label="Фильтр по модели">' + opts + "</select></label>";
  }
  function refreshModelSelect(){
    var box = document.getElementById("toModelBox");
    if (box) box.innerHTML = modelSelectHtml();
  }
  function tableHtml(brand, title, file){
    var rows = TO_DATA[brand].filter(function(r){ return inModel(r) && match(r, title, TO.q); });
    if (!rows.length) return "";
    var cols = [0,1,2,3,4,5,6,7,8,9,10];
    var head = '<tr><th class="to-c-model" scope="col">Модель</th><th class="to-c-ver" scope="col">Версия</th>' + cols.map(function(i){ return '<th scope="col">ТО-' + i + "</th>"; }).join("") + "</tr>";
    var last = null, zi = 0;
    var body = rows.map(function(r){
      var grp = "";
      if (r.m !== last) { grp = '<tr class="grp"><th class="to-c-model" scope="rowgroup"><span>' + esc(r.m) + '</span></th><td colspan="12"></td></tr>'; zi = 0; }
      last = r.m;
      var z = (zi++ % 2) ? " to-odd" : "";
      return grp + '<tr class="to-row' + z + '"><th class="to-c-model" scope="row">' + esc(r.m) + '</th><td class="to-c-ver">' + esc(r.v || "—") + "</td>" + r.p.map(function(n){ return '<td class="to-num">' + money(n) + "</td>"; }).join("") + "</tr>";
    }).join("");
    return '<div class="card to-card"><p class="eyebrow">' + esc(title) + ' · стоимость регламентного ТО</p><h3 style="margin:4px 0 8px">' + esc(title) + "</h3>" +
      '<p class="tune-note">Цены в рублях, как в файле «' + esc(file) + "». Строк: " + rows.length + ".</p>" +
      '<div class="to-scroll" tabindex="0" role="region" aria-label="' + esc(title) + ': таблица цен ТО"><table class="to-table"><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div></div>";
  }
  function resultsHtml(){
    var out = "";
    if (TO.brand === "all" || TO.brand === "tenet") out += tableHtml("tenet", "TENET", "Калькулятор ТО TENET 09.12.26");
    if (TO.brand === "all" || TO.brand === "chery") out += tableHtml("chery", "CHERY", "Таблица стоимости ТО CHERY 09.12.26");
    if (!out) out = '<div class="card"><p class="tune-note">Ничего не найдено' + (TO.q ? ' по запросу «' + esc(TO.q) + "»" : "") + '. Попробуйте другую модель или сбросьте фильтры.</p></div>';
    return out;
  }
  function refreshResults(){
    var box = document.getElementById("toResults");
    if (box) box.innerHTML = resultsHtml();
  }
  function css(){
    if (document.getElementById("toPricesCss")) return;
    var s = document.createElement("style"); s.id = "toPricesCss";
    s.textContent =
      ".to-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0}" +
      ".to-search{flex:1 1 220px;min-width:0;font:inherit;font-size:16px;padding:10px 12px;border:1px solid var(--v2-line-strong,#d6cfc2);border-radius:12px;background:var(--v2-surface,#fff);color:var(--v2-ink,#141417)}" +
      ".to-brands{display:flex;gap:6px;flex-wrap:wrap}" +
      ".to-model{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--v2-ink-2,#4b4943)}" +
      ".to-model select{font:inherit;font-size:15px;font-weight:600;min-height:42px;padding:8px 32px 8px 12px;border:1px solid var(--v2-line-strong,#d6cfc2);border-radius:12px;background-color:var(--v2-surface,#fff);color:var(--v2-ink,#141417);max-width:100%}" +
      "#toModelBox{display:flex}" +
      /* сетка */
      ".to-scroll{overflow:auto;-webkit-overflow-scrolling:touch;max-width:100%;max-height:min(78vh,760px);margin-top:8px;border:1px solid var(--to-grid,#cfc7b8);border-radius:10px;background:var(--to-bg,#fff)}" +
      ".to-scroll{--to-bg:#ffffff;--to-zebra:#f6f2ea;--to-head:#ece6da;--to-grp:#e3dccd;--to-grid:#cfc7b8;--to-ink:#141417;--to-muted:#5d594f;}" +
        "#app table.to-table.v2-wide{display:table!important;overflow:visible!important;max-width:none!important}" +
        ".to-table{" +
        "width:100%;min-width:900px;border-collapse:separate;border-spacing:0;font-size:13px;color:var(--to-ink);font-variant-numeric:tabular-nums}" +
      ".to-table th,.to-table td{padding:8px 10px;border-right:1px solid var(--to-grid);border-bottom:1px solid var(--to-grid);text-align:right;white-space:nowrap;vertical-align:middle;background:var(--to-bg)}" +
      ".to-table th:last-child,.to-table td:last-child{border-right:0}" +
      ".to-table tbody tr:last-child > *{border-bottom:0}" +
      ".to-table thead th{position:sticky;top:0;z-index:3;background:var(--to-head);color:var(--to-ink);font-size:11.5px;letter-spacing:.04em;text-transform:uppercase;font-weight:800;text-align:center;border-bottom:2px solid var(--to-grid)}" +
      ".to-table .to-c-model{position:sticky;left:0;z-index:2;text-align:left;font-weight:700;min-width:118px;box-shadow:1px 0 0 var(--to-grid)}" +
      ".to-table thead th.to-c-model{z-index:4;text-align:left}" +
      ".to-table .to-c-ver{text-align:left;font-weight:500;color:var(--to-ink)}" +
      ".to-table thead th.to-c-ver{text-align:left}" +
      ".to-table tbody tr.to-odd > *{background:var(--to-zebra)}" +
      ".to-table tbody tr.grp > *{background:var(--to-grp);font-weight:800;text-align:left;padding-top:6px;padding-bottom:6px}" +
      ".to-table tbody tr.grp th.to-c-model{background:var(--to-grp)}" +
      ".to-table tbody tr.grp span{position:sticky;left:10px}" +
      ".to-files{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.to-files a{text-decoration:none}" +
      ".to-date{display:inline-block;padding:3px 10px;border-radius:999px;background:#f3e3c3;color:#7a5410;font-size:12px;font-weight:700}" +
      "@media(max-width:520px){.to-tools{gap:6px}#toModelBox{flex:1 1 100%}.to-model{width:100%}.to-model select{flex:1 1 auto;min-width:0}" +
        ".to-table{font-size:12px;min-width:760px}.to-table th,.to-table td{padding:7px 7px}.to-table .to-c-model{min-width:92px}.to-scroll{max-height:72vh}}" +
      /* тёмная тема — если её включат атрибутом или классом на странице */
      "/*dark*/html[data-theme='dark'] .to-scroll,html.dark .to-scroll,body.dark .to-scroll,body.theme-dark .to-scroll{--to-bg:#1c1b19;--to-zebra:#252320;--to-head:#302d28;--to-grp:#3a352d;--to-grid:#4a453d;--to-ink:#f1ede6;--to-muted:#bdb6aa}html[data-theme='dark'] .to-search,html[data-theme='dark'] .to-model select,html.dark .to-search,html.dark .to-model select,body.dark .to-search,body.dark .to-model select,body.theme-dark .to-search,body.theme-dark .to-model select{background:var(--to-bg,#1c1b19);color:#f1ede6;border-color:#4a453d}html[data-theme='dark'] .to-date,html.dark .to-date,body.dark .to-date,body.theme-dark .to-date{background:#4a3a17;color:#f3d38a}";
    document.head.appendChild(s);
  }
  window.toPrices = function toPrices(){
    try { if (typeof needAuth === "function" && needAuth()) return login(); } catch (e) {}
    css();
    var brands = BRANDS.map(function(b){ return '<button type="button" class="btn ' + (TO.brand === b[0] ? "ivory" : "ghost") + '" data-to-brand="' + b[0] + '" aria-pressed="' + (TO.brand === b[0]) + '">' + b[1] + "</button>"; }).join("");
    var ban = (typeof banner === "function") ? banner("Цены ТО", "Стоимость регламентного ТО · TENET и CHERY", "TENET") : "<h2>Цены ТО</h2>";
    return ban +
      '<div class="card to-card"><p style="margin:0 0 6px"><span class="to-date">актуально на 15.12.2026</span></p>' +
      '<p class="tune-note">Источник: «Калькулятор ТО TENET 09.12.26» и «Таблица стоимости ТО CHERY 09.12.26». В файле TENET у T9 две строки «2.0T 4WD» с одинаковыми ценами — показаны обе, как в файле.</p>' +
      '<div class="to-files">' +
      '<a class="btn ghost" href="files/to/to-tenet-09-12-26.pdf" target="_blank" rel="noopener">TENET · PDF</a>' +
      '<a class="btn ghost" href="files/to/to-tenet-09-12-26.pptx" download="Калькулятор ТО TENET 09.12.26.pptx">TENET · оригинал PPTX</a>' +
      '<a class="btn ghost" href="files/to/to-chery-09-12-26.pdf" target="_blank" rel="noopener">CHERY · PDF</a>' +
      '<a class="btn ghost" href="files/to/to-chery-09-12-26.pptx" download="Таблица стоимости ТО CHERY 09.12.26.pptx">CHERY · оригинал PPTX</a>' +
      "</div></div>" +
      '<div class="to-tools"><div class="to-brands" role="group" aria-label="Марка">' + brands + "</div>" +
      '<div id="toModelBox">' + modelSelectHtml() + "</div>" +
      '<input class="to-search" id="toSearch" type="search" placeholder="Поиск, например T7 или Tiggo 8" aria-label="Поиск по модели" autocomplete="off" value="' + esc(TO.q) + '"></div>' +
      '<div id="toResults">' + resultsHtml() + "</div>" +
      '<div class="who-line"><button class="btn ghost" data-go="hub" type="button">В кабинет</button></div>';
  };
  if (!window.__toPricesBound2) {
    window.__toPricesBound2 = true;
    document.addEventListener("input", function(ev){
      var t = ev.target;
      if (!t || t.id !== "toSearch") return;
      TO.q = t.value;
      refreshResults();
    });
    document.addEventListener("change", function(ev){
      var t = ev.target;
      if (!t || t.id !== "toModel") return;
      TO.model = t.value || "";
      refreshResults();
    });
    document.addEventListener("click", function(ev){
      var b = ev.target && ev.target.closest ? ev.target.closest("[data-to-brand]") : null;
      if (!b) return;
      TO.brand = b.getAttribute("data-to-brand") || "all";
      document.querySelectorAll("[data-to-brand]").forEach(function(x){
        var on = x === b;
        x.classList.toggle("ivory", on); x.classList.toggle("ghost", !on); x.setAttribute("aria-pressed", on ? "true" : "false");
      });
      refreshModelSelect();
      refreshResults();
    });
  }
})();
