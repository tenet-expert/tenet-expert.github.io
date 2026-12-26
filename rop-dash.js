/* ROP-DASH · экспериментальный раздел «Дашборд». Видит только РОП: тот же isRop(), что у «Графика выдач». */
var RD = {
  pane: "overview",
  stock: null,
  stockAt: "",
  funnel: null,
  events: null,
  err: "",
  loading: false,
  ready: false,
  slice: ""
};

function rdRop(){
  try { return typeof isRop === "function" && !!isRop(); } catch (e) { return false; }
}
function rdEsc(s){
  return String(s == null ? "" : s).replace(/[&<>"']/g, function(m){
    return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[m];
  });
}
function rdNum(n){
  var x = Number(n);
  if (!isFinite(x)) return "—";
  return Math.round(x).toLocaleString("ru-RU");
}
function rdPct(n){
  var x = Number(n);
  if (!isFinite(x)) return "—";
  var t = Math.abs(x - Math.round(x)) < 0.05 ? String(Math.round(x)) : x.toFixed(1).replace(".", ",");
  return t + "%";
}
function rdIcon(name){
  var p = {
    home: "<path d='M4 11l8-7 8 7'/><path d='M6 10v10h12V10'/>",
    car: "<path d='M4 15l1.5-5A2 2 0 0 1 7.4 8.5h9.2a2 2 0 0 1 1.9 1.5L20 15'/><path d='M3 15h18v3a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z'/>",
    funnel: "<path d='M4 5h16l-6 7v6l-4 2v-8z'/>",
    plan: "<path d='M4 19h16'/><path d='M7 16v-5M12 16V7M17 16v-8'/>",
    cal: "<rect x='4' y='5' width='16' height='15' rx='2'/><path d='M4 10h16M8 3v4M16 3v4'/>",
    back: "<path d='M15 6l-6 6 6 6'/>"
  };
  return "<svg viewBox='0 0 24 24' aria-hidden='true'>" + (p[name] || p.home) + "</svg>";
}
function rdDeny(){
  try {
    if (typeof state !== "undefined" && state) state.section = "hub";
  } catch (e) {}
  try { view = "hub"; } catch (e2) {}
  try {
    if (location.hash === "#ropdash") history.replaceState(null, "", location.pathname + location.search);
  } catch (e3) {}
  return typeof hub === "function" ? hub() : "";
}
function rdNeed(){
  if (RD.ready || RD.loading) return;
  RD.loading = true;
  var jobs = [
    fetch("stock.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; }),
    fetch("ops-config.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; }),
    fetch("changes.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; })
  ];
  Promise.all(jobs).then(function(a){
    var st = a[0];
    if (st && Array.isArray(st.cars)) {
      RD.stock = st.cars;
      RD.stockAt = st.updated || "";
    } else {
      try {
        if (typeof STOCK !== "undefined" && Array.isArray(STOCK)) RD.stock = STOCK;
      } catch (e) {}
      try {
        if (typeof STOCK_META !== "undefined" && STOCK_META && STOCK_META.updated) RD.stockAt = STOCK_META.updated;
      } catch (e2) {}
    }
    var cfg = a[1];
    if (cfg && cfg.funnelReport && cfg.funnelReport.depts && cfg.funnelReport.depts.t) RD.funnel = cfg.funnelReport;
    if (a[2] && Array.isArray(a[2].events)) RD.events = a[2].events;
    RD.err = "";
  }).catch(function(){
    RD.err = "Часть данных не загрузилась. Показано только то, что уже есть на сайте.";
    try {
      if (!RD.stock && typeof STOCK !== "undefined" && Array.isArray(STOCK)) RD.stock = STOCK;
    } catch (e) {}
  }).then(function(){
    RD.loading = false;
    RD.ready = true;
    try {
      if (typeof view !== "undefined" && view === "ropdash" && typeof render === "function") render();
    } catch (e) {}
  });
}
function rdCars(){
  if (RD.stock && RD.stock.length) return RD.stock;
  try { if (typeof STOCK !== "undefined" && Array.isArray(STOCK)) return STOCK; } catch (e) {}
  return [];
}
function rdStockStats(){
  var cars = rdCars();
  var inn = 0, way = 0, reserved = 0;
  var by = {};
  cars.forEach(function(c){
    if (!c) return;
    if (c.status === "in") inn++;
    else if (c.status === "way") way++;
    if (c.reserved) reserved++;
    var name = c.name || c.model || "Другие";
    by[name] = (by[name] || 0) + 1;
  });
  var models = Object.keys(by).map(function(k){ return { name: k, n: by[k] }; }).sort(function(a, b){ return b.n - a.n || a.name.localeCompare(b.name, "ru"); });
  return { total: cars.length, inn: inn, way: way, reserved: reserved, models: models };
}
function rdFunnelDept(){
  if (RD.funnel && RD.funnel.depts && RD.funnel.depts.t) return RD.funnel.depts.t;
  return null;
}
function rdPlanTeam(){
  var d = rdFunnelDept();
  if (d && d.planIssue) return Number(d.planIssue) || 0;
  try { if (typeof BOARD_PLAN_TEAM === "number") return BOARD_PLAN_TEAM; } catch (e) {}
  return 0;
}
function rdPlanOne(){
  try { if (typeof BOARD_PLAN === "number") return BOARD_PLAN; } catch (e) {}
  return 0;
}
function rdSeries(){
  var ev = RD.events || [];
  var map = {};
  ev.forEach(function(e){
    if (!e || e.cat !== "stock") return;
    var day = String(e.ts || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    if (!map[day]) map[day] = { day: day, gone: 0, arrived: 0, way: 0 };
    if (e.type === "gone") map[day].gone++;
    else if (e.type === "arrived") map[day].arrived++;
    else if (e.type === "new_way") map[day].way++;
  });
  return Object.keys(map).sort().map(function(k){ return map[k]; });
}
function rdShiftToday(){
  var pack = null;
  try {
    if (typeof SCHED_MONTHS === "object" && SCHED_MONTHS) {
      var now = new Date();
      Object.keys(SCHED_MONTHS).forEach(function(k){
        var m = SCHED_MONTHS[k];
        if (m && m.year === now.getFullYear() && m.month === now.getMonth() + 1) pack = m;
      });
    }
  } catch (e) {}
  if (!pack) return null;
  var day = new Date().getDate();
  var idx = day - 1;
  var people = [];
  (pack.groups || []).forEach(function(g){
    (g.people || []).forEach(function(p){
      var code = String(p.days || "").charAt(idx);
      if (!code || code === ".") return;
      people.push({ name: p.last || p.id, group: g.title || "", code: code });
    });
  });
  return { title: pack.title || "", day: day, people: people, note: "Код дня из графика сотрудников: смена, дежурство, отпуск и другие отметки этого дня." };
}
function rdCodeName(code){
  var map = { "8": "смена", "1": "смена", "D": "дежурство", "M": "мероприятие", "T": "обучение", "S": "собрание", "V": "отпуск", "e": "мероприятие" };
  return map[code] || ("отметка " + code);
}
function rdLine(series){
  if (!series.length) return "<p class=\"rd-empty\">В журнале склада пока нет событий для графика.</p>";
  var w = 640, h = 240, pad = 28;
  var gone = series.map(function(s){ return s.gone; });
  var arrived = series.map(function(s){ return s.arrived; });
  var max = 1;
  series.forEach(function(s){ max = Math.max(max, s.gone, s.arrived); });
  var innerW = w - pad * 2, innerH = h - pad * 2;
  var step = series.length === 1 ? 0 : innerW / (series.length - 1);
  function xy(v, i){
    return [pad + step * i, pad + innerH - (v / max) * innerH];
  }
  function smooth(vals){
    var pts = vals.map(function(v, i){ return xy(v, i); });
    if (pts.length === 1) return "M " + pts[0][0] + " " + pts[0][1];
    var d = "M " + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i], p1 = pts[i + 1];
      var cx = (p0[0] + p1[0]) / 2;
      d += " C " + cx.toFixed(1) + " " + p0[1].toFixed(1) + ", " + cx.toFixed(1) + " " + p1[1].toFixed(1) + ", " + p1[0].toFixed(1) + " " + p1[1].toFixed(1);
    }
    return d;
  }
  var gLine = smooth(gone);
  var aLine = smooth(arrived);
  var g0 = xy(gone[0], 0), gN = xy(gone[gone.length - 1], gone.length - 1);
  var fill = gLine + " L " + gN[0].toFixed(1) + " " + (h - pad) + " L " + g0[0].toFixed(1) + " " + (h - pad) + " Z";
  var dots = series.map(function(s, i){
    var p = xy(s.gone, i);
    var label = s.day.slice(8, 10) + "." + s.day.slice(5, 7);
    return "<circle class=\"rd-dot\" cx=\"" + p[0].toFixed(1) + "\" cy=\"" + p[1].toFixed(1) + "\" r=\"4.5\" fill=\"#c81e2b\" data-rd-tip=\"" + rdEsc(label + " · ушли " + s.gone + " · в салон " + s.arrived + " · в путь " + s.way) + "\"></circle>";
  }).join("");
  var labels = series.map(function(s, i){
    if (series.length > 8 && i % 2) return "";
    var x = pad + step * i;
    return "<text x=\"" + x.toFixed(1) + "\" y=\"" + (h - 6) + "\" text-anchor=\"middle\" fill=\"#5c5a54\" font-size=\"11\">" + rdEsc(s.day.slice(8, 10) + "." + s.day.slice(5, 7)) + "</text>";
  }).join("");
  return "<div class=\"rd-plot\" data-rd-plot>" +
    "<svg viewBox=\"0 0 " + w + " " + h + "\" role=\"img\" aria-label=\"События склада по дням\">" +
    "<path d=\"" + fill + "\" fill=\"rgba(200,30,43,.12)\"></path>" +
    "<path d=\"" + gLine + "\" fill=\"none\" stroke=\"#c81e2b\" stroke-width=\"3\" stroke-linecap=\"round\"></path>" +
    "<path d=\"" + aLine + "\" fill=\"none\" stroke=\"#1f7a4d\" stroke-width=\"2.5\" stroke-linecap=\"round\"></path>" +
    dots + labels +
    "</svg><div class=\"rd-tip\" data-rd-tipbox></div></div>" +
    "<div class=\"rd-legend\"><span><i style=\"background:#c81e2b\"></i>Ушли со склада</span><span><i style=\"background:#1f7a4d\"></i>Пришли в салон</span></div>";
}
function rdDonut(models, total){
  if (!models.length || !total) return "<p class=\"rd-empty\">Склад не загружен.</p>";
  var colors = ["#c81e2b", "#1f7a4d", "#111114", "#8a6d3b", "#5c5a54", "#a91823"];
  var r = 54, acc = -Math.PI / 2;
  function pt(a){ return [(80 + r * Math.cos(a)).toFixed(2), (80 + r * Math.sin(a)).toFixed(2)]; }
  var rings = models.map(function(m, i){
    var frac = total ? m.n / total : 0;
    var a0 = acc, a1 = acc + frac * Math.PI * 2;
    acc = a1;
    var col = colors[i % colors.length];
    var dim = RD.slice && RD.slice !== m.name ? " dim" : "";
    if (frac >= 0.999) {
      return "<circle class=\"rd-slice" + dim + "\" data-rd-slice=\"" + rdEsc(m.name) + "\" cx=\"80\" cy=\"80\" r=\"" + r + "\" fill=\"none\" stroke=\"" + col + "\" stroke-width=\"18\"></circle>";
    }
    var s = pt(a0), e = pt(a1 - 0.0001);
    var large = (a1 - a0) > Math.PI ? 1 : 0;
    return "<path class=\"rd-slice" + dim + "\" data-rd-slice=\"" + rdEsc(m.name) + "\" d=\"M " + s[0] + " " + s[1] + " A " + r + " " + r + " 0 " + large + " 1 " + e[0] + " " + e[1] + "\" fill=\"none\" stroke=\"" + col + "\" stroke-width=\"18\" stroke-linecap=\"butt\"></path>";
  }).join("");
  var legend = models.map(function(m, i){
    var col = colors[i % colors.length];
    var pct = rdPct(100 * m.n / total);
    return "<button type=\"button\" class=\"rd-legbtn" + (RD.slice === m.name ? " on" : "") + "\" data-rd-slice=\"" + rdEsc(m.name) + "\"><span><i style=\"background:" + col + "\"></i>" + rdEsc(m.name) + "</span><b>" + m.n + " · " + pct + "</b></button>";
  }).join("");
  var center = RD.slice ? RD.slice : "Всего";
  var centerN = RD.slice ? ((models.filter(function(m){ return m.name === RD.slice; })[0] || {}).n || 0) : total;
  return "<div class=\"rd-donut-wrap\"><svg class=\"rd-donut\" viewBox=\"0 0 160 160\" role=\"img\" aria-label=\"Склад по моделям\">" +
    "<circle cx=\"80\" cy=\"80\" r=\"54\" fill=\"none\" stroke=\"#efeae1\" stroke-width=\"18\"></circle>" + rings +
    "<text x=\"80\" y=\"74\" text-anchor=\"middle\" fill=\"#5c5a54\" font-size=\"11\">" + rdEsc(center) + "</text>" +
    "<text x=\"80\" y=\"96\" text-anchor=\"middle\" fill=\"#111114\" font-size=\"22\" font-weight=\"800\">" + centerN + "</text>" +
    "</svg><div>" + legend + "</div></div>";
}
function rdBars(rows, key, maxHint){
  var max = maxHint || 1;
  rows.forEach(function(r){ if ((r[key] || 0) > max) max = r[key] || 0; });
  if (!max) max = 1;
  return "<div class=\"rd-bars\">" + rows.map(function(r){
    var v = Number(r[key] || 0);
    var w = Math.max(0, Math.min(100, 100 * v / max));
    return "<div class=\"rd-bar\"><span>" + rdEsc(r.name) + "</span><div class=\"rd-track\"><i style=\"width:" + w.toFixed(1) + "%\"></i></div><b>" + rdNum(v) + "</b></div>";
  }).join("") + "</div>";
}
function rdKpis(stock, dept){
  var plan = rdPlanTeam();
  var issue = dept && dept.totals ? dept.totals.issue : null;
  var conv = dept && dept.totals ? dept.totals.conv : null;
  var share = (issue != null && plan) ? (100 * issue / plan) : null;
  var cards = [];
  if (stock.total) {
    cards.push(["В салоне", rdNum(stock.inn), "Склад " + rdEsc(RD.stockAt || "сайта") + " · всего " + stock.total, "car"]);
    cards.push(["В пути", rdNum(stock.way), stock.reserved ? ("Бронь: " + stock.reserved) : "Брони в этой выгрузке нет", "car"]);
  }
  if (issue != null) {
    cards.push(["Выдачи", rdNum(issue), (dept.period || RD.funnel.periodLabel || "") + (share != null ? " · <b>" + rdPct(share) + "</b> плана отдела" : ""), "plan"]);
  }
  if (conv != null) {
    cards.push(["Конверсия", rdPct(conv), "Выдачи / обращения · " + rdEsc((dept && dept.period) || ""), "funnel"]);
  }
  if (!cards.length) return "<p class=\"rd-empty\">" + (RD.loading || !RD.ready ? "Загружаю данные отдела…" : "Нет данных для показателей.") + "</p>";
  return "<div class=\"rd-kpis\">" + cards.map(function(c){
    return "<article class=\"rd-card rd-kpi rd-rise\"><div class=\"rd-ico\">" + rdIcon(c[3]) + "</div><p class=\"rd-k\">" + c[0] + "</p><p class=\"rd-v\">" + c[1] + "</p><p class=\"rd-s\">" + c[2] + "</p></article>";
  }).join("") + "</div>";
}
function rdOverview(stock, dept){
  var series = rdSeries();
  var plan = rdPlanTeam();
  var issue = dept && dept.totals ? Number(dept.totals.issue || 0) : null;
  var planBlock = "";
  if (issue != null && plan) {
    var w = Math.max(0, Math.min(100, 100 * issue / plan));
    planBlock = "<section class=\"rd-card rd-rise\"><div class=\"rd-head\"><div><h2>План выдач</h2><p class=\"rd-note\">" + rdEsc(dept.period || "") + " · план отдела " + plan + " · факт " + issue + "</p></div></div><div class=\"rd-plan\"><div class=\"rd-track\"><i style=\"width:" + w.toFixed(1) + "%\"></i></div><p class=\"rd-note\">Источник: отчёт воронки на сайте. Личный план менеджера на этом же сайте — " + (rdPlanOne() || "—") + ".</p></div></section>";
  }
  return rdKpis(stock, dept) +
    "<div class=\"rd-grid\">" +
      "<section class=\"rd-card rd-rise\"><div class=\"rd-head\"><div><h2>Склад по дням</h2><p class=\"rd-note\">События из журнала склада сайта, не продажи. Наведите на точку.</p></div></div>" + rdLine(series) + "</section>" +
      "<section class=\"rd-card rd-rise\"><div class=\"rd-head\"><div><h2>Склад по моделям</h2><p class=\"rd-note\">Нажмите модель в легенде.</p></div></div>" + rdDonut(stock.models, stock.total) + "</section>" +
    "</div>" + planBlock;
}
function rdStockPane(stock){
  if (!stock.total) return "<section class=\"rd-card\"><p class=\"rd-empty\">" + (RD.ready ? "Склад не загружен." : "Загружаю склад…") + "</p></section>";
  return "<div class=\"rd-kpis\">" +
    "<article class=\"rd-card rd-kpi\"><p class=\"rd-k\">Всего</p><p class=\"rd-v\">" + stock.total + "</p><p class=\"rd-s\">" + rdEsc(RD.stockAt || "склад сайта") + "</p></article>" +
    "<article class=\"rd-card rd-kpi\"><p class=\"rd-k\">В салоне</p><p class=\"rd-v\">" + stock.inn + "</p></article>" +
    "<article class=\"rd-card rd-kpi\"><p class=\"rd-k\">В пути</p><p class=\"rd-v\">" + stock.way + "</p></article>" +
    "<article class=\"rd-card rd-kpi\"><p class=\"rd-k\">Бронь</p><p class=\"rd-v\">" + stock.reserved + "</p></article>" +
    "</div><section class=\"rd-card\"><h2>Модели</h2>" + rdDonut(stock.models, stock.total) + "</section>" +
    "<section class=\"rd-card\"><h2>События склада</h2><p class=\"rd-note\">Уход со склада — запись журнала, это не выдача клиенту.</p>" + rdLine(rdSeries()) + "</section>";
}
function rdFunnelPane(dept){
  if (!dept || !dept.totals) return "<section class=\"rd-card\"><p class=\"rd-empty\">" + (RD.ready ? "Отчёт воронки на сайте не найден." : "Загружаю воронку…") + "</p></section>";
  var t = dept.totals;
  var stages = [
    { name: "Визиты", n: t.vis },
    { name: "Звонки", n: t.calls },
    { name: "Интернет", n: t.web },
    { name: "Тест-драйвы", n: t.td },
    { name: "Выдачи", n: t.issue }
  ];
  var rows = (dept.rows || []).filter(function(r){ return r && r.name; });
  var table = rows.length ? "<table class=\"rd-table\"><thead><tr><th>Менеджер</th><th>Обращения</th><th>Визиты</th><th>ТД</th><th>Выдачи</th><th>Конв.</th></tr></thead><tbody>" +
    rows.map(function(r){
      return "<tr><td>" + rdEsc(r.name) + "</td><td>" + rdNum(r.leads) + "</td><td>" + rdNum(r.vis) + "</td><td>" + rdNum(r.td) + "</td><td>" + rdNum(r.issue) + "</td><td>" + rdPct(r.conv) + "</td></tr>";
    }).join("") + "</tbody></table>" : "";
  return "<div class=\"rd-kpis\">" +
    "<article class=\"rd-card rd-kpi\"><p class=\"rd-k\">Обращения</p><p class=\"rd-v\">" + rdNum(t.leads) + "</p><p class=\"rd-s\">" + rdEsc(dept.period || "") + "</p></article>" +
    "<article class=\"rd-card rd-kpi\"><p class=\"rd-k\">Визиты</p><p class=\"rd-v\">" + rdNum(t.vis) + "</p></article>" +
    "<article class=\"rd-card rd-kpi\"><p class=\"rd-k\">Тест-драйвы</p><p class=\"rd-v\">" + rdNum(t.td) + "</p></article>" +
    "<article class=\"rd-card rd-kpi\"><p class=\"rd-k\">Выдачи</p><p class=\"rd-v\">" + rdNum(t.issue) + "</p><p class=\"rd-s\">Конверсия " + rdPct(t.conv) + "</p></article>" +
    "</div><section class=\"rd-card\"><h2>Этапы воронки</h2><p class=\"rd-note\">" + rdEsc(dept.label || "ОП T") + " · " + rdEsc(dept.period || "") + ". Цифры из отчёта воронки на сайте.</p>" + rdBars(stages, "n") + "</section>" +
    (table ? "<section class=\"rd-card\"><h2>По менеджерам</h2>" + table + "</section>" : "");
}
function rdPlanPane(dept){
  var plan = rdPlanTeam();
  var one = rdPlanOne();
  if (!dept || !dept.totals || !plan) return "<section class=\"rd-card\"><p class=\"rd-empty\">" + (RD.ready ? "План или факт выдач на сайте не найден." : "Загружаю план…") + "</p></section>";
  var issue = Number(dept.totals.issue || 0);
  var w = Math.max(0, Math.min(100, 100 * issue / plan));
  var rows = (dept.rows || []).filter(function(r){ return r && r.name && r.name !== "Остальные"; }).map(function(r){
    return { name: r.name, issue: r.issue || 0 };
  });
  return "<section class=\"rd-card\"><h2>План отдела</h2><p class=\"rd-note\">" + rdEsc(dept.period || "") + " · предварительный план " + plan + " выдач. Факт из того же отчёта: " + issue + ".</p><div class=\"rd-plan\"><div class=\"rd-track\"><i style=\"width:" + w.toFixed(1) + "%\"></i></div><p class=\"rd-note\">Выполнение плана: " + rdPct(100 * issue / plan) + "</p></div></section>" +
    (one ? "<section class=\"rd-card\"><h2>Выдачи и личный план</h2><p class=\"rd-note\">Личный план на сайте — " + one + ". Ниже факт выдач менеджера за период отчёта, не прогноз.</p>" + rdBars(rows, "issue", one) + "</section>" : "");
}
function rdSchedPane(){
  var sh = rdShiftToday();
  if (!sh) return "<section class=\"rd-card\"><p class=\"rd-empty\">График сотрудников на этот месяц в сайте не найден.</p></section>";
  if (!sh.people.length) return "<section class=\"rd-card\"><h2>График · " + sh.day + " " + rdEsc(sh.title) + "</h2><p class=\"rd-empty\">На этот день в графике нет отметок смены.</p></section>";
  return "<section class=\"rd-card\"><h2>График · " + sh.day + " " + rdEsc(sh.title) + "</h2><p class=\"rd-note\">" + rdEsc(sh.note) + "</p><div class=\"rd-shift\">" +
    sh.people.map(function(p){ return "<span>" + rdEsc(p.name) + " · " + rdEsc(rdCodeName(p.code)) + "</span>"; }).join("") +
    "</div></section>";
}
function rdActions(){
  var items = [["stock", "Склад", "Наличие и путь"], ["board", "Leaderboard", "Трафик и выдачи"], ["sched", "График", "Смены сотрудников"], ["issue", "Выдачи", "Слоты оформителей"]];
  return "<div class=\"rd-actions\">" + items.map(function(it){
    return "<button type=\"button\" data-go=\"" + it[0] + "\">" + it[1] + "<small>" + it[2] + "</small></button>";
  }).join("") + "</div>";
}
function rdPane(stock, dept){
  if (RD.pane === "stock") return rdStockPane(stock);
  if (RD.pane === "funnel") return rdFunnelPane(dept);
  if (RD.pane === "plan") return rdPlanPane(dept);
  if (RD.pane === "sched") return rdSchedPane();
  return rdOverview(stock, dept);
}
function ropDashView(){
  if (!rdRop()) return rdDeny();
  rdNeed();
  var stock = rdStockStats();
  var dept = rdFunnelDept();
  var name = "";
  try { name = (state && (state.display || state.surname)) || ""; } catch (e) {}
  var hour = new Date().getHours();
  var hi = hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
  var nav = [["overview", "home", "Сводка"], ["stock", "car", "Склад"], ["funnel", "funnel", "Воронка"], ["plan", "plan", "План"], ["sched", "cal", "График"]];
  return "<div class=\"rd-page\" data-rd-root>" +
    "<svg class=\"rd-wave rd-wave-a\" viewBox=\"0 0 280 120\" aria-hidden=\"true\"><path d=\"M0 70 C 40 20, 80 110, 130 60 S 220 10, 280 48 L 280 0 L 0 0 Z\" fill=\"#c81e2b\" opacity=\".12\"/><path d=\"M0 88 C 50 40, 110 120, 170 70 S 240 30, 280 64 L 280 0 L 0 0 Z\" fill=\"#1f7a4d\" opacity=\".08\"/></svg>" +
    "<svg class=\"rd-wave rd-wave-b\" viewBox=\"0 0 280 120\" aria-hidden=\"true\"><path d=\"M0 40 C 60 90, 120 10, 180 58 S 240 100, 280 46 L 280 120 L 0 120 Z\" fill=\"#c81e2b\" opacity=\".10\"/></svg>" +
    "<div class=\"rd-shell\">" +
      "<aside class=\"rd-side\">" +
        "<div class=\"rd-brand\"><span class=\"rd-mark\">Р</span><div><b>Дашборд</b><span>Эксперимент · только РОП</span></div></div>" +
        "<nav class=\"rd-nav\" aria-label=\"Разделы дашборда\">" + nav.map(function(it){
          return "<button type=\"button\" class=\"" + (RD.pane === it[0] ? "on" : "") + "\" data-rd-pane=\"" + it[0] + "\">" + rdIcon(it[1]) + rdEsc(it[2]) + "</button>";
        }).join("") + "</nav>" +
        "<button type=\"button\" class=\"rd-back\" data-go=\"hub\">" + rdIcon("back") + "В кабинет</button>" +
      "</aside>" +
      "<div class=\"rd-main\">" +
        "<div class=\"rd-top\"><div><p class=\"rd-hello\">" + hi + (name ? ", " + rdEsc(name) : "") + "<span>Склад, воронка, план и график — из данных, которые уже есть на этом сайте. Проценты изменения к прошлому периоду здесь не считаются: такого сравнения в данных нет.</span></p></div><span class=\"rd-chip\">Только РОП</span></div>" +
        (RD.err ? "<p class=\"rd-note\">" + rdEsc(RD.err) + "</p>" : "") +
        rdPane(stock, dept) +
        rdActions() +
      "</div></div></div>";
}
function rdBind(){
  if (!rdRop()) return;
  document.querySelectorAll("[data-rd-pane]").forEach(function(btn){
    btn.onclick = function(){
      RD.pane = btn.getAttribute("data-rd-pane") || "overview";
      RD.slice = "";
      try { if (typeof render === "function") render(); } catch (e) {}
    };
  });
  document.querySelectorAll("[data-rd-slice]").forEach(function(btn){
    btn.onclick = function(){
      var name = btn.getAttribute("data-rd-slice") || "";
      RD.slice = RD.slice === name ? "" : name;
      try { if (typeof render === "function") render(); } catch (e) {}
    };
  });
  var plot = document.querySelector("[data-rd-plot]");
  var tip = document.querySelector("[data-rd-tipbox]");
  if (plot && tip) {
    plot.querySelectorAll("[data-rd-tip]").forEach(function(dot){
      dot.addEventListener("mouseenter", function(){
        tip.textContent = dot.getAttribute("data-rd-tip") || "";
        var box = plot.getBoundingClientRect();
        var r = dot.getBoundingClientRect();
        tip.style.left = (r.left - box.left + r.width / 2) + "px";
        tip.style.top = (r.top - box.top) + "px";
        tip.classList.add("on");
      });
      dot.addEventListener("mouseleave", function(){ tip.classList.remove("on"); });
    });
  }
}
function rdGuard(){
  var want = false;
  try { want = (typeof view !== "undefined" && view === "ropdash") || (typeof state !== "undefined" && state && state.section === "ropdash") || location.hash === "#ropdash"; } catch (e) {}
  if (!want) return;
  var authed = false;
  try { authed = !!(state && state.authed && state.surname); } catch (e2) {}
  if (!authed) return;
  if (!rdRop()) {
    try { view = "hub"; state.section = "hub"; } catch (e3) {}
    try { if (location.hash === "#ropdash") history.replaceState(null, "", location.pathname + location.search); } catch (e4) {}
    return;
  }
  try {
    view = "ropdash";
    state.section = "ropdash";
    if (location.hash !== "#ropdash") history.replaceState({ tenetView: "ropdash" }, "", location.pathname + location.search + "#ropdash");
  } catch (e5) {}
}
function ropDashInstall(){
  if (ropDashInstall.done) return;
  ropDashInstall.done = true;
  try {
    if (typeof goSection === "function" && !goSection.__rd) {
      var prevGo = goSection;
      var wrappedGo = function(id){
        if (id === "ropdash" && !rdRop()) id = "hub";
        var out = prevGo(id);
        try {
          if (id === "ropdash") history.replaceState({ tenetView: "ropdash" }, "", location.pathname + location.search + "#ropdash");
          else if (location.hash === "#ropdash") history.replaceState(null, "", location.pathname + location.search);
        } catch (e) {}
        return out;
      };
      wrappedGo.__rd = true;
      goSection = wrappedGo;
    }
  } catch (e) {}
  try {
    if (typeof render === "function" && !render.__rd) {
      var prevRender = render;
      var wrappedRender = function(){
        rdGuard();
        var out = prevRender();
        try { rdBind(); } catch (e) {}
        return out;
      };
      wrappedRender.__rd = true;
      render = wrappedRender;
    }
  } catch (e2) {}
  window.addEventListener("hashchange", function(){
    if (location.hash !== "#ropdash") return;
    try {
      if (!state || !state.authed) return;
      if (!rdRop()) {
        view = "hub";
        state.section = "hub";
        history.replaceState(null, "", location.pathname + location.search);
        if (typeof render === "function") render();
        return;
      }
      if (typeof goSection === "function") goSection("ropdash");
    } catch (e) {}
  });
  rdGuard();
}
