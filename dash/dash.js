(function(){
  var KEY = "tenet-academy-v3";
  var state = window.DASH_STATE || {};
  var data = { stock: [], stockAt: "", funnel: null, events: [] };
  var ui = { pane: "overview", series: "gone", slice: "", range: "all" };

  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(m){
      return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[m];
    });
  }
  function num(n){
    var x = Number(n);
    if (!isFinite(x)) return "—";
    return Math.round(x).toLocaleString("ru-RU");
  }
  function pct(n){
    var x = Number(n);
    if (!isFinite(x)) return "—";
    var t = Math.abs(x - Math.round(x)) < 0.05 ? String(Math.round(x)) : x.toFixed(1).replace(".", ",");
    return t + "%";
  }
  function icon(name){
    var p = {
      home: "<path d='M4 11l8-7 8 7'/><path d='M6 10v10h12V10'/>",
      car: "<path d='M4 15l1.5-5A2 2 0 0 1 7.4 8.5h9.2a2 2 0 0 1 1.9 1.5L20 15'/><path d='M3 15h18v3a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z'/>",
      funnel: "<path d='M4 5h16l-6 7v6l-4 2v-8z'/>",
      plan: "<path d='M4 19h16'/><path d='M7 16v-5M12 16V7M17 16v-8'/>",
      calc: "<rect x='5' y='3' width='14' height='18' rx='2'/><path d='M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2'/>"
    };
    return "<svg viewBox='0 0 24 24' aria-hidden='true'>" + (p[name] || p.home) + "</svg>";
  }
  function dept(){
    return data.funnel && data.funnel.depts && data.funnel.depts.t ? data.funnel.depts.t : null;
  }
  function stockStats(){
    var inn = 0, way = 0, reserved = 0, by = {};
    data.stock.forEach(function(c){
      if (!c) return;
      if (c.status === "in") inn++;
      else if (c.status === "way") way++;
      if (c.reserved) reserved++;
      var name = c.name || c.model || "Другие";
      by[name] = (by[name] || 0) + 1;
    });
    var models = Object.keys(by).map(function(k){ return { name: k, n: by[k] }; })
      .sort(function(a, b){ return b.n - a.n || a.name.localeCompare(b.name, "ru"); });
    return { total: data.stock.length, inn: inn, way: way, reserved: reserved, models: models };
  }
  function seriesRows(){
    var map = {};
    (data.events || []).forEach(function(e){
      if (!e || e.cat !== "stock") return;
      var day = String(e.ts || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
      if (!map[day]) map[day] = { day: day, gone: 0, arrived: 0, way: 0 };
      if (e.type === "gone") map[day].gone++;
      else if (e.type === "arrived") map[day].arrived++;
      else if (e.type === "new_way") map[day].way++;
    });
    var rows = Object.keys(map).sort().map(function(k){ return map[k]; });
    if (ui.range === "week") rows = rows.slice(-7);
    return rows;
  }
  function animateValue(el, to){
    var end = Number(to);
    if (!el || !isFinite(end)) return;
    var start = 0, t0 = 0;
    function step(ts){
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / 700);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = num(start + (end - start) * eased);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function tip(text, x, y){
    var box = document.getElementById("dashTip");
    if (!text) { box.hidden = true; return; }
    box.hidden = false;
    box.textContent = text;
    box.style.left = Math.min(window.innerWidth - 250, Math.max(8, x + 12)) + "px";
    box.style.top = Math.max(8, y - 42) + "px";
  }
  function openSection(id){
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
      s.section = id;
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {}
    location.href = "../index.html";
  }
  function renderNav(){
    var items = [["overview", "home", "Сводка"], ["stock", "car", "Склад"], ["funnel", "funnel", "Воронка"], ["plan", "plan", "План"]];
    document.getElementById("dashNav").innerHTML = items.map(function(it){
      return "<button type=\"button\" class=\"" + (ui.pane === it[0] ? "on" : "") + "\" data-pane=\"" + it[0] + "\">" + icon(it[1]) + esc(it[2]) + "</button>";
    }).join("");
  }
  function renderTabs(){
    var tabs = [["gone", "Ушли"], ["arrived", "В салон"], ["way", "В путь"]];
    var ranges = [["all", "Все дни"], ["week", "Последние 7 дат"]];
    document.getElementById("dashTabs").innerHTML =
      tabs.map(function(t){ return "<button type=\"button\" class=\"" + (ui.series === t[0] ? "on" : "") + "\" data-series=\"" + t[0] + "\">" + t[1] + "</button>"; }).join("") +
      ranges.map(function(t){ return "<button type=\"button\" class=\"" + (ui.range === t[0] ? "on" : "") + "\" data-range=\"" + t[0] + "\">" + t[1] + "</button>"; }).join("");
  }
  function kpiHtml(stock, d){
    var cards = [];
    if (stock.total) {
      cards.push(["stock", "car", "В салоне", stock.inn, "Склад " + (data.stockAt || "сайта") + " · всего " + stock.total]);
      cards.push(["way", "car", "В пути", stock.way, stock.reserved ? ("Бронь: " + stock.reserved) : "Брони в выгрузке нет"]);
    }
    if (d && d.totals) {
      cards.push(["issue", "plan", "Выдачи", d.totals.issue, (d.period || "") + (d.planIssue ? (" · план отдела " + d.planIssue) : "")]);
      cards.push(["conv", "funnel", "Конверсия", d.totals.conv, "Выдачи / обращения · " + (d.period || ""), true]);
    }
    if (ui.pane === "stock") {
      cards = [
        ["stock", "car", "Всего", stock.total, data.stockAt || "склад сайта"],
        ["in", "car", "В салоне", stock.inn, "Статус «в салоне»"],
        ["way", "car", "В пути", stock.way, "Статус «в пути»"],
        ["res", "car", "Бронь", stock.reserved, "Отметка брони в stock.json"]
      ];
    }
    if (ui.pane === "funnel" && d && d.totals) {
      cards = [
        ["leads", "funnel", "Обращения", d.totals.leads, d.period || ""],
        ["vis", "funnel", "Визиты", d.totals.vis, "Из отчёта воронки"],
        ["td", "funnel", "Тест-драйвы", d.totals.td, "Из отчёта воронки"],
        ["issue", "plan", "Выдачи", d.totals.issue, "Конверсия " + pct(d.totals.conv)]
      ];
    }
    if (ui.pane === "plan" && d && d.totals && d.planIssue) {
      cards = [
        ["issue", "plan", "Факт выдач", d.totals.issue, d.period || ""],
        ["plan", "plan", "План отдела", d.planIssue, "Предварительный план на сайте"],
        ["left", "plan", "До плана", Math.max(0, d.planIssue - d.totals.issue), "План минус факт"],
        ["share", "funnel", "Выполнение", 100 * d.totals.issue / d.planIssue, "Факт / план", true]
      ];
    }
    return cards.map(function(c){
      return "<article class=\"dash-card dash-kpi\"><div class=\"dash-ico\">" + icon(c[1]) + "</div><p class=\"dash-k\">" + esc(c[2]) + "</p><p class=\"dash-v\" data-count=\"" + c[3] + "\" data-pct=\"" + (c[5] ? "1" : "0") + "\">0</p><p class=\"dash-s\">" + esc(c[4]) + "</p></article>";
    }).join("") || "<p class=\"dash-empty\">Данные ещё загружаются.</p>";
  }
  function chartHtml(){
    var rows = seriesRows();
    if (!rows.length) return "<p class=\"dash-empty\">В журнале склада нет событий для графика.</p>";
    var key = ui.series;
    var w = 640, h = 240, pad = 28;
    var max = 1;
    rows.forEach(function(r){ if (r[key] > max) max = r[key]; });
    var innerW = w - pad * 2, innerH = h - pad * 2;
    var step = rows.length === 1 ? 0 : innerW / (rows.length - 1);
    function xy(v, i){ return [pad + step * i, pad + innerH - (v / max) * innerH]; }
    var pts = rows.map(function(r, i){ return xy(r[key], i); });
    var line = "M " + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var cx = (pts[i][0] + pts[i + 1][0]) / 2;
      line += " C " + cx.toFixed(1) + " " + pts[i][1].toFixed(1) + ", " + cx.toFixed(1) + " " + pts[i + 1][1].toFixed(1) + ", " + pts[i + 1][0].toFixed(1) + " " + pts[i + 1][1].toFixed(1);
    }
    var fill = line + " L " + pts[pts.length - 1][0].toFixed(1) + " " + (h - pad) + " L " + pts[0][0].toFixed(1) + " " + (h - pad) + " Z";
    var dots = rows.map(function(r, i){
      var p = pts[i];
      var names = { gone: "ушли", arrived: "в салон", way: "в путь" };
      var label = r.day.slice(8, 10) + "." + r.day.slice(5, 7) + " · " + names[key] + " " + r[key];
      return "<circle class=\"dash-dot\" cx=\"" + p[0].toFixed(1) + "\" cy=\"" + p[1].toFixed(1) + "\" r=\"6\" fill=\"#c81e2b\" data-tip=\"" + esc(label) + "\"></circle>";
    }).join("");
    var labels = rows.map(function(r, i){
      if (rows.length > 8 && i % 2) return "";
      return "<text x=\"" + pts[i][0].toFixed(1) + "\" y=\"" + (h - 6) + "\" text-anchor=\"middle\" fill=\"#5c5a54\" font-size=\"11\">" + r.day.slice(8, 10) + "." + r.day.slice(5, 7) + "</text>";
    }).join("");
    return "<svg viewBox=\"0 0 " + w + " " + h + "\" role=\"img\" aria-label=\"График склада\">" +
      "<path d=\"" + fill + "\" fill=\"rgba(200,30,43,.12)\"></path>" +
      "<path class=\"dash-line\" d=\"" + line + "\" fill=\"none\" stroke=\"#c81e2b\" stroke-width=\"3\" stroke-linecap=\"round\"></path>" +
      dots + labels + "</svg>";
  }
  function donutModel(){
    var stock = stockStats();
    if (ui.pane === "funnel" && dept() && dept().totals) {
      var t = dept().totals;
      return {
        title: "Обращения по каналам",
        total: t.leads || (t.vis + t.calls + t.web),
        rows: [{ name: "Визиты", n: t.vis }, { name: "Звонки", n: t.calls }, { name: "Интернет", n: t.web }]
      };
    }
    if (ui.pane === "plan" && dept() && dept().rows) {
      return {
        title: "Выдачи по менеджерам",
        total: dept().totals.issue,
        rows: dept().rows.filter(function(r){ return r && r.issue; }).map(function(r){ return { name: r.name, n: r.issue }; })
      };
    }
    return { title: "Склад по моделям", total: stock.total, rows: stock.models };
  }
  function donutHtml(){
    var pack = donutModel();
    document.getElementById("dashDonutTitle").textContent = pack.title;
    if (!pack.rows.length || !pack.total) return "<p class=\"dash-empty\">Нет данных для диаграммы.</p>";
    var colors = ["#c81e2b", "#1f7a4d", "#111114", "#8a6d3b", "#5c5a54", "#a91823"];
    var r = 58, acc = -Math.PI / 2;
    function pt(a){ return [(84 + r * Math.cos(a)).toFixed(2), (84 + r * Math.sin(a)).toFixed(2)]; }
    var rings = pack.rows.map(function(m, i){
      var frac = m.n / pack.total;
      var a0 = acc, a1 = acc + frac * Math.PI * 2;
      acc = a1;
      var col = colors[i % colors.length];
      var dim = ui.slice && ui.slice !== m.name ? " dim" : "";
      var s = pt(a0), e = pt(a1 - 0.0001);
      var large = (a1 - a0) > Math.PI ? 1 : 0;
      return "<path class=\"" + dim.trim() + "\" data-slice=\"" + esc(m.name) + "\" d=\"M " + s[0] + " " + s[1] + " A " + r + " " + r + " 0 " + large + " 1 " + e[0] + " " + e[1] + "\" fill=\"none\" stroke=\"" + col + "\" stroke-width=\"18\"></path>";
    }).join("");
    var legend = pack.rows.map(function(m, i){
      return "<button type=\"button\" class=\"dash-leg" + (ui.slice === m.name ? " on" : "") + "\" data-slice=\"" + esc(m.name) + "\"><span><i style=\"background:" + colors[i % colors.length] + "\"></i>" + esc(m.name) + "</span><b>" + m.n + " · " + pct(100 * m.n / pack.total) + "</b></button>";
    }).join("");
    var picked = pack.rows.filter(function(m){ return m.name === ui.slice; })[0];
    var center = picked ? picked.name : "Всего";
    var centerN = picked ? picked.n : pack.total;
    return "<svg class=\"dash-donut\" viewBox=\"0 0 168 168\" role=\"img\" aria-label=\"" + esc(pack.title) + "\"><circle cx=\"84\" cy=\"84\" r=\"58\" fill=\"none\" stroke=\"#efeae1\" stroke-width=\"18\"></circle>" + rings +
      "<text x=\"84\" y=\"78\" text-anchor=\"middle\" fill=\"#5c5a54\" font-size=\"11\">" + esc(center) + "</text>" +
      "<text x=\"84\" y=\"100\" text-anchor=\"middle\" fill=\"#111114\" font-size=\"22\" font-weight=\"800\">" + centerN + "</text></svg><div>" + legend + "</div>";
  }
  function render(){
    var stock = stockStats();
    var d = dept();
    var name = state.display || state.surname || "";
    var hour = new Date().getHours();
    var hi = hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
    document.getElementById("dashHello").textContent = hi + (name ? ", " + name : "");
    document.getElementById("dashWho").textContent = name || "РОП";
    document.getElementById("dashAvatar").textContent = (name || "Р").slice(0, 1).toUpperCase();
    document.getElementById("dashSub").textContent = "Склад, воронка и план из данных сайта. Проценты к прошлому периоду не показаны: такого сравнения в данных нет.";
    renderNav();
    renderTabs();
    document.getElementById("dashKpis").innerHTML = kpiHtml(stock, d);
    document.getElementById("dashPlot").innerHTML = chartHtml();
    document.getElementById("dashChartLegend").innerHTML = "<span><i style=\"background:#c81e2b\"></i>" + (ui.series === "gone" ? "Ушли со склада" : ui.series === "arrived" ? "Пришли в салон" : "Появились в пути") + "</span>";
    document.getElementById("dashDonut").innerHTML = donutHtml();
    document.getElementById("dashActions").innerHTML = [
      ["stock", "Склад", "Наличие и путь"],
      ["calc", "Калькулятор", "Платёж и КМ"],
      ["terms", "Условия", "Спеццены"],
      ["board", "Лидерборд", "Трафик и выдачи"]
    ].map(function(a){
      return "<button type=\"button\" data-open=\"" + a[0] + "\">" + a[1] + "<small>" + a[2] + "</small></button>";
    }).join("");
    document.querySelectorAll("[data-count]").forEach(function(el){
      var v = Number(el.getAttribute("data-count"));
      if (el.getAttribute("data-pct") === "1") {
        var end = v, t0 = 0;
        (function(node, target){
          function step(ts){
            if (!t0) t0 = ts;
            var p = Math.min(1, (ts - t0) / 700);
            node.textContent = pct(target * (1 - Math.pow(1 - p, 3)));
            if (p < 1) requestAnimationFrame(step);
            else node.textContent = pct(target);
          }
          requestAnimationFrame(step);
        })(el, end);
      } else animateValue(el, v);
    });
    bind();
  }
  function bind(){
    document.querySelectorAll("[data-pane]").forEach(function(btn){
      btn.onclick = function(){ ui.pane = btn.getAttribute("data-pane"); ui.slice = ""; render(); };
    });
    document.querySelectorAll("[data-series]").forEach(function(btn){
      btn.onclick = function(){ ui.series = btn.getAttribute("data-series"); render(); };
    });
    document.querySelectorAll("[data-range]").forEach(function(btn){
      btn.onclick = function(){ ui.range = btn.getAttribute("data-range"); render(); };
    });
    document.querySelectorAll("[data-slice]").forEach(function(btn){
      btn.onclick = function(){
        var name = btn.getAttribute("data-slice") || "";
        ui.slice = ui.slice === name ? "" : name;
        render();
      };
    });
    document.querySelectorAll("[data-open]").forEach(function(btn){
      btn.onclick = function(){ openSection(btn.getAttribute("data-open")); };
    });
    document.querySelectorAll("[data-tip]").forEach(function(dot){
      function show(ev){
        var p = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
        tip(dot.getAttribute("data-tip"), p.clientX, p.clientY);
      }
      dot.addEventListener("mouseenter", show);
      dot.addEventListener("mousemove", show);
      dot.addEventListener("mouseleave", function(){ tip(""); });
      dot.addEventListener("touchstart", function(ev){ show(ev); }, { passive: true });
    });
  }
  Promise.all([
    fetch("../stock.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; }),
    fetch("../ops-config.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; }),
    fetch("../changes.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; })
  ]).then(function(a){
    if (a[0] && Array.isArray(a[0].cars)) { data.stock = a[0].cars; data.stockAt = a[0].updated || ""; }
    if (a[1] && a[1].funnelReport) data.funnel = a[1].funnelReport;
    if (a[2] && Array.isArray(a[2].events)) data.events = a[2].events;
    render();
  }).catch(function(){
    document.getElementById("dashSub").textContent = "Не удалось загрузить данные сайта.";
  });
})();
