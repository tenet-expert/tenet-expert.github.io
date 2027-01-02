/* Ops · «Что нового», «Воронка менеджера», «Мой бонус». Отдельные view news / funnel / bonus. Пороги и планы — в ops-config.json */
var OPS_DEF = {
  news: { staleHours: 8, windowDays: 7 },
  funnel: { idleDays: 3, idleMaxDays: 30, idleMinStage: 3, minBase: 5, weakRatio: 0.85 },
  bonus: {
    managersVisible: false, metric: "issue", personalPlanOverride: {},
    tiers: [
      { from: 0, label: "до 50% плана" },
      { from: 50, label: "50–70,99% плана" },
      { from: 71, label: "71–99,99% плана" },
      { from: 100, label: "план выполнен (100%+)" }
    ]
  },
  /* Google-таблицы ежедневного трафика: ключ YYYY-MM → fileId. Вкладки «ДД.ММ» (как «30.12»). */
  sheets: {
    "2026-09": "1PvC2EbyeIIewE2PFPKYOI7dxZAEbGAAiwy6jtxLM5kg",
    "2026-10": "1QJ0Wng-oItBWPDw03PKZ-hTAteaYOvUQVOm-6pautVc",
    "2026-11": "1_QVDFtxqjB57DvB7EvoppUKX5Y9Ak9-4aKFac97ftTY",
    "2026-12": "1RfAmjmO9yQxIgUuFqYHmZaCz4soj6JZJ7L1-UiOmDJY",
    "2027-01": "1cv1dja2F7_HF_LLk1LUgr6MjGekZniZDU6jJcx5Hgw8"
  }
};
var OPS_CFG = JSON.parse(JSON.stringify(OPS_DEF));
var OPS = { period: "cur", team: "all", who: "", newsRange: 1, months: {}, loading: {}, news: null, newsLoading: false, apr: null, cfgDone: false, fdept: "t" };
var OPS_MONTHS = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
var OPS_STAGE = { td: 4, meet: 3, visit: 3, call: 2, web: 1, none: 0 };
var OPS_STAGE_NAME = ["—", "Интернет", "Звонок", "Визит", "Тест-драйв"];

function opsEsc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(m){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[m]; }); }
function opsNorm(s){ return String(s || "").trim().replace(/\s+/g, " ").replace(/ё/g, "е").replace(/Ё/g, "е").toLowerCase(); }
function opsP2(n){ return n < 10 ? "0" + n : String(n); }
function opsDeep(dst, src){
  Object.keys(src || {}).forEach(function(k){
    var v = src[k];
    if (v && typeof v === "object" && !Array.isArray(v) && dst[k] && typeof dst[k] === "object" && !Array.isArray(dst[k])) opsDeep(dst[k], v);
    else if (k !== "comment") dst[k] = v;
  });
}
function opsLoadCfg(){
  fetch("ops-config.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
    if (j && typeof j === "object") opsDeep(OPS_CFG, j);
    OPS.cfgDone = true;
    try {
      if (typeof view !== "undefined" && (view === "hub" || view === "funnel" || view === "bonus" || view === "news")) render();
      try { opsRailSync(); } catch (e2) {}
      try { opsPaintDash(); } catch (e3) {}
    } catch (e) {}
  }).catch(function(){ OPS.cfgDone = true; });
}
/* Бета-разделы этапа 1 видят только Леонтьев и Спицын — проверка по фамилии вошедшего (не isRop(): туда входит код РОП).
   Это скрытие только в интерфейсе: репозиторий и сайт публичные, чувствительных данных в них нет. */
function canSeeBeta(){
  try {
    if (!state || !state.authed || !state.surname) return false;
    var blob = opsNorm((state.surname || "") + " " + (state.display || ""));
    if (blob.indexOf("леонтьев") >= 0 || blob.indexOf("спицын") >= 0) return true;
    /* «Тест» — тестовый вход владельца (не менеджер из STAFF). Отдельным словом, чтобы не задеть «тестов» и т.п. */
    return /(^|\s)тест(\s|$)/.test(blob);
  } catch (e) { return false; }
}
function opsBonusVisible(){
  try {
    if (!state || !state.authed || !state.surname) return false;
    if (canSeeBeta()) return true;
    if (OPS_CFG.bonus && OPS_CFG.bonus.managersVisible) {
      try { if (typeof isAo === "function" && isAo()) return false; } catch (e) {}
      return true;
    }
    return false;
  } catch (e) { return false; }
}
function opsNoAccess(title, sub){
  return "<div class=\"ops\">" + opsHead(title, sub) + "<div class=\"card ops-card\"><p>Раздел пока недоступен.</p></div></div>";
}
function opsMe(){
  try {
    var s = (state.display || state.surname || "");
    return opsNorm(String(s).split(/\s+/)[0]);
  } catch (e) { return ""; }
}
function opsRoster(){
  var cfg = OPS_CFG.roster;
  if (Array.isArray(cfg) && cfg.length) return cfg.slice();
  var a = [];
  try { a = (typeof BOARD_TEAM_TENET !== "undefined" ? BOARD_TEAM_TENET : []).concat(typeof BOARD_TEAM_PLUS !== "undefined" ? BOARD_TEAM_PLUS : []); } catch (e) {}
  return a;
}
function opsTeamNames(team){
  try {
    if (team === "tenet" && typeof BOARD_TEAM_TENET !== "undefined") return BOARD_TEAM_TENET;
    if (team === "plus" && typeof BOARD_TEAM_PLUS !== "undefined") return BOARD_TEAM_PLUS;
  } catch (e) {}
  return opsRoster();
}

/* ---------- время (Самара UTC+4) ---------- */
function opsSam(ms){ return new Date(ms + 4 * 3600000); }
function opsFmtSam(ms, withDate){
  var d = opsSam(ms);
  return (withDate === false ? "" : opsP2(d.getUTCDate()) + "." + opsP2(d.getUTCMonth() + 1) + " ") + opsP2(d.getUTCHours()) + ":" + opsP2(d.getUTCMinutes());
}
function opsParseMsk(s){
  var m = /^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{1,2}):(\d{2})/.exec(String(s || ""));
  if (!m) return 0;
  return Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] - 3, +m[5]);
}
function opsAgo(ms){
  var m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 2) return "только что";
  if (m < 60) return m + " мин назад";
  var h = Math.floor(m / 60);
  if (h < 48) return h + " ч " + (m % 60 ? (m % 60) + " мин " : "") + "назад";
  return Math.floor(h / 24) + " дн. назад";
}

/* ---------- CSS ---------- */
function opsSvg(sym, a, b){
  var s = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 100'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='" + a + "'/><stop offset='1' stop-color='" + b + "'/></linearGradient></defs><rect width='160' height='100' fill='url(#g)'/><text x='80' y='64' text-anchor='middle' font-family='Arial' font-weight='800' font-size='46' fill='%23ffffff' fill-opacity='.9'>" + sym + "</text></svg>";
  return "url(\"data:image/svg+xml;utf8," + s.replace(/#/g, "%23") + "\")";
}
function opsEnsureCss(){
  if (document.getElementById("opsCss")) return;
  var css = [
    ".hub-card[data-go=\"news\"]::before{background-image:" + opsSvg("NEW", "#1f2937", "#c81e2b") + ";background-size:cover}",
    ".hub-card[data-go=\"funnel\"]::before{background-image:" + opsSvg("▼", "#1c1a17", "#8a6d3b") + ";background-size:cover}",
    ".hub-card[data-go=\"bonus\"]::before{background-image:" + opsSvg("★", "#3b3a36", "#c8a24a") + ";background-size:cover}",
    ".ops-prev{border:1px solid var(--border);border-left:4px solid #c81e2b;border-radius:14px;background:var(--surface);padding:10px 14px 8px;margin:0 0 14px;box-shadow:var(--shadow)}",
    ".ops-prev-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:2px}",
    ".ops-prev-head b{font-size:15px}",
    ".ops-prev-tag{background:#c81e2b;color:#fff;font:800 11px/1 Inter,Arial,sans-serif;letter-spacing:.08em;padding:5px 8px;border-radius:6px}",
    ".ops-prev-sub{font-size:12px;color:var(--muted)}",
    ".ops-prev .ops-fresh{padding:4px 10px;font-size:12px}",
    ".ops-prev .ops-ev{padding:7px 0}",
    ".ops-prev .ops-dot{width:24px;height:24px;font-size:12px}",
    ".ops-prev-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:6px;border-top:1px solid #f1e8da;margin-top:2px}",
    ".ops-prev-more,.ops-prev-stock{border:0;background:transparent;color:#1c1a17;font:700 13px/1 Inter,Arial,sans-serif;padding:8px 4px;cursor:pointer}",
    ".ops-prev-stock{color:var(--muted)}",
    "body.ops-rail-on .wrap{padding-left:96px;transition:padding-left .24s cubic-bezier(.2,.8,.2,1)}",
    "@media(min-width:769px){body.ops-rail-on.ops-rail-open .wrap{padding-left:calc(max(20vw, 240px) + 28px)}}",
    "#opsRail{position:fixed;left:12px;top:12px;bottom:12px;width:68px;z-index:60;background:#fffcf7;color:#1c1a17;border:1px solid #e4dfd4;border-radius:18px;box-shadow:0 10px 30px rgba(17,17,20,.08);display:flex;flex-direction:column;transition:width .24s cubic-bezier(.2,.8,.2,1);overflow:visible}",
    "#opsRail[hidden]{display:none}",
    "body.ops-rail-open #opsRail{width:20vw;min-width:240px}",
    "#opsRailBd{display:none}",
    ".ops-rail-toggle,.ops-rail-item{position:relative;display:flex;align-items:center;gap:12px;width:calc(100% - 16px);margin:0 8px;border:0;background:transparent;color:#3e3a39;padding:4px;border-radius:12px;cursor:pointer;text-align:left;font:600 14px/1.2 Inter,Arial,sans-serif;white-space:nowrap}",
    ".ops-rail-toggle{margin-top:8px;margin-bottom:6px;padding-bottom:8px;border-bottom:1px solid #eee6d8;border-radius:12px 12px 0 0}",
    ".ops-rail-ico{flex:0 0 44px;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;color:#4a453f;transition:background .15s,color .15s}",
    ".ops-rail-ico svg{width:22px;height:22px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
    ".ops-rail-item:hover .ops-rail-ico,.ops-rail-toggle:hover .ops-rail-ico{background:#f3ecdf;color:#1c1a17}",
    ".ops-rail-item.on .ops-rail-ico{background:#c81e2b;color:#fff}",
    ".ops-rail-item.on{color:#1c1a17}",
    ".ops-rail-label{opacity:0;transform:translateX(-4px);transition:opacity .18s ease .04s,transform .18s ease .04s;overflow:hidden;text-overflow:ellipsis;font-weight:600}",
    "body.ops-rail-open .ops-rail-label{opacity:1;transform:none}",
    ".ops-rail-list{overflow-y:auto;overflow-x:hidden;flex:1;padding:2px 0 10px;scrollbar-width:none;-ms-overflow-style:none;border-radius:0 0 18px 18px}",
    ".ops-rail-list::-webkit-scrollbar{width:0;height:0;display:none}",
    "#opsRailTip{position:fixed;z-index:80;background:#1c1a17;color:#fff;font:600 12px/1 Inter,Arial,sans-serif;padding:8px 10px;border-radius:8px;pointer-events:none;opacity:0;transition:opacity .12s;white-space:nowrap;box-shadow:0 6px 16px rgba(0,0,0,.18)}",
    "#opsRailTip.show{opacity:1}",
        "#opsTabBar{display:none}",
    "@media(max-width:768px){" +
      "body.ops-rail-on .wrap{padding-left:12px!important;padding-right:12px!important;padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))!important}" +
      "#opsRail{left:0;right:0;top:auto;bottom:calc(56px + env(safe-area-inset-bottom,0px));width:100%;min-width:0;max-height:min(82vh,720px);border-radius:20px 20px 0 0;padding-bottom:0;transform:translateY(calc(100% + 56px + env(safe-area-inset-bottom,0px) + 12px));transition:transform .26s cubic-bezier(.2,.8,.2,1);z-index:70;box-shadow:0 -8px 30px rgba(17,17,20,.14)}" +
      "body.ops-rail-open #opsRail{width:100%;min-width:0;transform:none}" +
      "#opsRail::before{content:\"\";display:block;width:40px;height:4px;border-radius:2px;background:#ddd4c4;margin:8px auto 2px}" +
      "body.ops-rail-on #opsRailBd{display:block;position:fixed;inset:0;bottom:calc(56px + env(safe-area-inset-bottom,0px));background:rgba(20,18,16,.32);z-index:65;opacity:0;pointer-events:none;transition:opacity .22s}" +
      "body.ops-rail-open #opsRailBd{opacity:1;pointer-events:auto}" +
      "#opsRail .ops-rail-toggle{display:none}" +
      "#opsRail .ops-rail-ico{flex-basis:34px;width:34px;height:34px;border-radius:10px;color:#5b554d}" +
      "#opsRail .ops-rail-ico svg{width:19px;height:19px;stroke-width:1.5}" +
      "#opsRail .ops-rail-label{opacity:1;transform:none;font-weight:500}" +
      "#opsRail .ops-rail-cap{display:inline}" +
      "#opsRail .ops-rail-item{font-weight:500;padding:3px 4px}" +
      "body.ops-rail-on #opsTabBar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:72;height:calc(56px + env(safe-area-inset-bottom,0px));padding:4px 6px env(safe-area-inset-bottom,0px);background:rgba(255,252,247,.94);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-top:1px solid #e9e1d3;box-shadow:0 -2px 12px rgba(17,17,20,.05)}" +
      ".ops-tab{flex:1 1 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:0;background:transparent;color:#7a736a;font:500 10.5px/1.1 Inter,Arial,sans-serif;padding:4px 2px;border-radius:12px;cursor:pointer}" +
      ".ops-tab svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}" +
      ".ops-tab.on{color:#c81e2b;font-weight:700}" +
      "body.ops-rail-open #opsTabBar{z-index:72}" +
    "}",
    ".ops-rail-grp{display:flex;align-items:center;gap:8px;height:22px;margin:4px 14px 0}",
    ".ops-rail-grp::after{content:\"\";flex:1;height:1px;background:#e4dfd4}",
    ".ops-rail-grp:first-child{margin-top:0}",
    ".ops-rail-cap{display:none;font:700 10px/1 Inter,Arial,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:#9a9285;white-space:nowrap}",
    "body.ops-rail-open .ops-rail-cap{display:inline}",
    ".ops-nf{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 6px}",
    ".ops-nf-chip{border:1px solid var(--border);background:#fff;border-radius:999px;padding:6px 12px;font:700 13px/1 Inter,Arial,sans-serif;color:#3e3a39;cursor:pointer}",
    ".ops-nf-chip i{font-style:normal;color:var(--muted);font-weight:600;margin-left:3px}",
    ".ops-nf-chip.on{background:#1c1a17;border-color:#1c1a17;color:#fff}.ops-nf-chip.on i{color:#d8d2c4}",
    ".ops-prev-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;padding-right:4px;overscroll-behavior:contain}",
    ".ops-dash-top .ops-prev{height:460px;overflow:hidden}",
    ".ops-dash-top .ops-prio{min-height:460px;height:auto;overflow:visible}",
    ".ops-prev-list .ops-empty{padding:18px 0}",
    ".ops-dot.spec{background:#7c3aed}",
    ".ops-fbs{display:flex;flex-direction:column;gap:5px;margin:2px 0 8px}",
    ".ops-fb{display:grid;grid-template-columns:62px minmax(0,1fr) 38px 42px;align-items:center;gap:8px;font-size:12px}",
    ".ops-fb-l{color:var(--muted);font-weight:600}",
    ".ops-fb-bar{height:12px;background:#f3ecdf;border-radius:6px;overflow:hidden}",
    ".ops-fb-bar i{display:block;height:100%;background:linear-gradient(90deg,#c8a24a,#c81e2b);border-radius:6px}",
    ".ops-fb b{text-align:right;font-size:14px}",
    ".ops-fb-c{font-weight:700;color:var(--muted);text-align:right}.ops-fb-c.ops-bad{color:#9f1239}.ops-fb-c.ops-good{color:#166534}",
    ".ops-dlt{display:block;font-size:11px;font-weight:700;margin-top:1px;color:var(--muted)}.ops-dlt.up{color:#166534}.ops-dlt.dn{color:#9f1239}",
    ".ops-plan{margin:8px 0 2px}.ops-plan-t{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--muted);font-weight:600;margin-bottom:4px}.ops-plan-t b{color:var(--fg)}",
    ".ops-kpi{display:flex;gap:8px;align-items:stretch;margin:8px 0}",
    ".ops-weak{flex:1;font-size:12px;font-weight:600;border-radius:10px;padding:8px 10px;background:#fff1f2;color:#9f1239}.ops-weak.ok{background:#e8f6ee;color:#166534}",
    ".ops-idlebox{min-width:92px;text-align:center;border:1px solid var(--border);border-radius:10px;padding:6px 8px}.ops-idlebox b{display:block;font-size:20px}.ops-idlebox span{font-size:11px;color:var(--muted)}",
    ".ops-ladder{display:flex;flex-direction:column;gap:4px;margin:8px 0}",
    ".ops-rung{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:8px;align-items:center;border:1px solid var(--border);border-radius:10px;padding:6px 8px;font-size:12px;background:#fff}",
    ".ops-rung-n{width:22px;height:22px;border-radius:50%;background:#f3ecdf;display:grid;place-items:center;font-weight:800}",
    ".ops-rung-l{font-weight:700}.ops-rung-l small{display:block;color:var(--muted);font-weight:600}",
    ".ops-rung b{font-size:12px;color:#a8842f;text-align:right}",
    ".ops-rung.done{opacity:.6}.ops-rung.on{border-color:#a8842f;background:#fbf4e3}.ops-rung.on .ops-rung-n{background:#a8842f;color:#fff}",
    ".ops-money{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:6px 0}.ops-money div{border:1px solid var(--border);border-radius:10px;padding:6px 8px}.ops-money span{display:block;font-size:11px;color:var(--muted)}.ops-money b.up{color:#166534}",
    ".ops-rung b .cur{color:#1c1a17;background:#f3e3b5;border-radius:4px;padding:0 3px}",
    ".ops-keyline{margin:8px 0 0;font-size:12px;font-weight:700;border-radius:10px;padding:6px 10px;background:#fff3dc;color:#8a5a00}",
    ".ops-keyline.ok{background:#e8f6ee;color:#166534}",
    ".ops-mini .ops-mini-table th,.ops-mini .ops-mini-table td{padding:5px 4px;white-space:nowrap}",
    ".ops-tm{margin:-2px 0 6px 30px;display:flex;flex-direction:column;gap:3px}",
    ".ops-tm-empty{color:var(--muted);font-size:12px;padding:2px 0}",
    ".ops-tm-row{display:grid;grid-template-columns:minmax(80px,1.2fr) repeat(4,minmax(0,1fr));gap:6px;align-items:center;font-size:12px;border-bottom:1px dashed #eee6d8;padding:3px 0}",
    ".ops-tm-row span{color:#3e3a39;white-space:nowrap}",
    ".ops-tm-name{font-weight:700}",
    "@media(max-width:520px){.ops-tm{margin-left:8px}.ops-tm-row{grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 8px}.ops-tm-name{grid-column:1/-1}}",
    ".ops-mini .ops-tm{margin-left:8px}.ops-mini .ops-tm-row{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,.8fr);gap:2px 8px}.ops-mini .ops-tm-row span{white-space:normal}",
    ".ops-tm-row{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:baseline}.ops-tm-name{flex:0 0 110px}.ops-mini .ops-tm-row,.ops-mini .ops-tm-name{grid-template-columns:none;flex:0 0 auto}.ops-mini .ops-tm-name{flex-basis:100px}@media(max-width:520px){.ops-tm-name{flex-basis:100%}}",
    ".ops-tm{margin:-2px 0 8px 0!important;display:block!important}",
    ".ops-grid{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;background:#fff;border:1px solid #e4dfd4;border-radius:8px}",
    ".ops-grid th,.ops-grid td{border:1px solid #e4dfd4;padding:5px 4px;text-align:center;vertical-align:middle;white-space:normal;word-break:normal;overflow-wrap:normal;line-height:1.25}",
    ".ops-grid th{background:#f7f1e6;color:#6b6257;font-weight:700;font-size:11px}",
    ".ops-grid th:first-child,.ops-grid td:first-child{text-align:left;padding-left:8px;width:30%}",
    ".ops-grid td.ops-grid-name{font-weight:700;color:#1c1a17}",
    ".ops-grid tbody tr:nth-child(even){background:#fdfaf4}",
    "@media(max-width:520px){.ops-grid{font-size:11px}.ops-grid th{font-size:10px}.ops-grid th,.ops-grid td{padding:4px 2px}.ops-grid th:first-child,.ops-grid td:first-child{padding-left:5px;width:27%}}",
    ".ops-home-hide{display:none!important}",
    ".ops-dash{display:flex;flex-direction:column;gap:12px;margin:0 0 14px}",
    ".ops-dash-top,.ops-dash-mid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:stretch}",
    ".ops-dash-mid.solo{grid-template-columns:minmax(0,1fr)}",
    ".ops-dash-top.solo{grid-template-columns:minmax(0,1fr)}",
    ".ops-dash .ops-prev,.ops-panel{margin:0;display:flex;flex-direction:column;min-width:0}",
    ".ops-panel{border:1px solid var(--border);border-radius:14px;background:var(--surface);padding:10px 14px 8px;box-shadow:var(--shadow)}",
    ".ops-prio{border-left:4px solid #c8a24a}",
    ".ops-tag-gold{background:#a8842f!important}",
    ".ops-tag-dark{background:#1c1a17!important}",
    ".ops-prio-body{flex:1;min-height:0;overflow:auto;scrollbar-width:thin}",
    ".ops-prio-body .prio-list{margin:6px 0 4px}",
    ".ts-badge{display:inline-block;margin-top:3px;padding:2px 8px;border-radius:999px;background:#f3e3c3;color:#7a5410;font-size:11px;font-weight:700;line-height:1.3;white-space:nowrap}",
    ".prio-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:6px 0 10px}",
    ".prio-table{width:100%;border-collapse:collapse;table-layout:auto;font-size:13px;background:#fff;border:1px solid #e4dfd4}",
    ".prio-table th,.prio-table td{border:1px solid #e4dfd4;padding:6px 7px;text-align:left;vertical-align:middle;line-height:1.3;overflow-wrap:normal;word-break:normal}",
    ".prio-table th{background:#f7f1e6;color:#6b6257;font-weight:700;font-size:11px}",
    ".prio-table td.prio-car b{font-weight:700}",
    ".prio-table .prio-vin{font-variant-numeric:tabular-nums;white-space:nowrap;font-size:11px;color:#6b6257;margin-top:1px}",
    ".prio-table td.prio-num{white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}",
    ".prio-table tr.prio-gone td{color:#9a9a9a}",
    "@media(max-width:520px){.prio-table{font-size:12px}.prio-table th,.prio-table td{padding:5px 5px}.prio-table .prio-vin{font-size:10px}}",
    ".prio-fine{display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:#fbe9e7;color:#a33a2a;border:1px solid #f0c4bc;font-size:12px;font-weight:700;vertical-align:middle;white-space:nowrap}",
    ".prio-table td.prio-days{text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums}",
    ".prio-table .prio-rrc{font-size:11px;color:#6b6257;margin-top:1px;white-space:nowrap}",
    ".prio-table .prio-arr{font-size:10px;color:#8a8073;margin-top:1px}",
    ".prio-table td.prio-sale{text-align:center;white-space:normal;line-height:1.25;min-width:64px;overflow-wrap:break-word}",
    ".prio-table th.prio-sale-h{text-align:center;white-space:normal;line-height:1.15;hyphens:manual}",
    "@media(max-width:520px){.prio-table th.prio-sale-h{font-size:8.5px;padding-left:2px;padding-right:2px}.prio-table td.prio-sale{padding-left:3px;padding-right:3px;font-size:11px}}",
    ".prio-table .prio-nostock{font-size:10px;color:#a33a2a}",
    ".ops-fdept{margin:4px 0 8px;display:flex;gap:6px}",
    ".ops-nm{white-space:normal}",
    ".ops-nm .ops-medal{white-space:nowrap}",
    ".ops-medal{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;margin-left:4px;border-radius:50%;font-size:10px;font-weight:800;line-height:1;vertical-align:-3px;border:1px solid rgba(0,0,0,.15)}",
    ".ops-medal-gold{background:linear-gradient(135deg,#f9e08a,#d4a72c);color:#5a4200}",
    ".ops-medal-silver{background:linear-gradient(135deg,#f1f1f1,#bfc3c9);color:#3d4147}",
    ".ops-medal-bronze{background:linear-gradient(135deg,#f0c39a,#c47a45);color:#5a2e10}",
    ".ops-mini .ops-medal{width:14px;height:14px;font-size:9px}",
    ".ops-table td.ops-cv{font-weight:700}",
    ".ops-cv-gold{background:#f6e3a1!important;color:#6b4e00!important}",
    ".ops-cv-green{background:#cfead3!important;color:#1d6b32!important}",
    ".ops-cv-yellow{background:#fff3b0!important;color:#6d5a00!important}",
    ".ops-cv-red{background:#f8d2cc!important;color:#a3261a!important}",
    ".ops-cv-legend{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:6px 0 0;font-size:10px;color:#6b6257}",
    ".ops-cv-legend i{font-style:normal;padding:1px 6px;border-radius:999px;font-weight:700}",
    ".ops-ftiles{grid-template-columns:repeat(7,minmax(0,1fr))}",
    ".ops-table.ops-ftable{min-width:0;font-size:12px;table-layout:fixed}",
    ".ops-ftable th{white-space:normal;line-height:1.15}",
    ".ops-ftable th:first-child,.ops-ftable td:first-child{width:22%;white-space:normal}",
    ".ops-table.ops-ftable th,.ops-table.ops-ftable td{text-align:center;padding:5px 2px}",
    ".ops-table.ops-ftable th{white-space:normal;letter-spacing:0}",
    ".ops-wrap:has(>.ops-ftable){container-type:inline-size}",
    ".ops-fh-m{display:none}",
    "@media(max-width:560px){.ops-fh-d{display:none}.ops-fh-m{display:inline}}",
    "@container (max-width:500px){.ops-fh-d{display:none}.ops-fh-m{display:inline}.ops-table.ops-ftable th{font-size:8.5px}}",
    "@media(max-width:560px){.ops-table.ops-ftable th{font-size:8.5px}}",
    ".ops-table.ops-ftable td:not(:first-child){white-space:nowrap}",
    "@media(max-width:560px){.ops-table.ops-ftable th,.ops-table.ops-ftable td{padding-left:1px;padding-right:1px}.ops-table.ops-ftable td:not(:first-child){font-size:10px}}",
    ".ops-ftable th:first-child,.ops-ftable td:first-child{text-align:left}",
    ".ops-ftable tr.ops-tot td{font-weight:700;border-top:2px solid #d8cdb8}",
    ".ops-sec{margin-top:16px;padding-top:12px;border-top:1px solid #efe6d6}",
    ".ops-sec h3{margin:0 0 4px;font-size:17px}",
    ".ops-sec-sub{margin:0 0 8px;font-size:12px;color:var(--muted)}",
    ".ops-table.ops-stable{min-width:640px;font-size:12px}",
    ".ops-table.ops-stable th,.ops-table.ops-stable td{text-align:center;padding:5px 4px}",
    ".ops-table.ops-stable th{white-space:normal;line-height:1.15;letter-spacing:0}",
    ".ops-stable th:first-child,.ops-stable td:first-child{text-align:left;white-space:nowrap}",
    ".ops-stable td small{display:block;font-size:10px;color:var(--muted);font-weight:400}",
    ".ops-stable td.ops-na{color:var(--muted);font-size:11px;white-space:normal}",
    ".ops-stable tr.ops-tot td{font-weight:700;border-top:2px solid #d8cdb8}",
    ".ops-fpdf{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
    ".ops-fpdf-btn{font-size:13px;padding:6px 12px}",
    "@media(max-width:560px){.ops-ftiles{grid-template-columns:repeat(4,minmax(0,1fr))}.ops-ftable{font-size:10.5px}.ops-ftable th,.ops-ftable td{padding:4px 3px}}",
    ".ops-prio-body .prio-scales{margin-top:4px}",
    ".ops-mini{cursor:pointer;transition:box-shadow .15s,transform .15s}",
    ".ops-mini:hover{box-shadow:0 10px 26px rgba(17,17,20,.10)}",
    ".ops-mini>.ops-prev-foot{margin-top:auto}",
    ".ops-open{color:#c81e2b;font:700 13px/1 Inter,Arial,sans-serif}",
    ".ops-tiles.ops-tiles-5{grid-template-columns:repeat(5,minmax(0,1fr))}",
    ".ops-conv.ops-conv-4{grid-template-columns:repeat(4,minmax(0,1fr))}",
    ".ops-mini-table{min-width:0!important;font-size:12px}",
    ".ops-rail-logout{margin-top:auto;border-top:1px solid #eee6d8;border-radius:0;padding-top:6px;padding-bottom:6px}",
    "@media(max-width:860px){.ops-dash-top,.ops-dash-mid{grid-template-columns:minmax(0,1fr)}.ops-dash-top .ops-prev{height:420px}.ops-dash-top .ops-prio{height:auto;max-height:none;overflow:visible}.ops-prio-body{overflow:visible}.ops-tiles.ops-tiles-5{grid-template-columns:repeat(3,minmax(0,1fr))}.ops-conv.ops-conv-4{grid-template-columns:repeat(2,minmax(0,1fr))}}",
    ".ops-asof{font-size:12px;font-weight:700;color:#1f7a4d;background:#e8f6ee;border-radius:999px;padding:3px 9px;white-space:nowrap}",
    ".ops-asof-big{display:inline-block;margin:10px 0 0;font-size:13px}",
    ".ops{max-width:980px;margin:0 auto}",
    ".ops-bar{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 8px}",
    ".ops-note{margin:6px 0;color:var(--muted);font-size:13px}",
    ".ops-card{margin-top:12px}",
    ".ops-card h2{margin:0 0 8px;font-size:17px}",
    ".ops-badge{display:block;margin-top:4px;font-size:11px;font-weight:700;color:#1f7a4d}",
    ".ops-badge.warn{color:#b45309}",
    ".ops-fresh{display:inline-block;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;background:#e8f6ee;color:#1f7a4d}",
    ".ops-fresh.warn{background:#fff3dc;color:#b45309}",
    ".ops-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:10px 0}",
    ".ops-tile{border:1px solid var(--border);border-radius:12px;padding:10px;background:var(--surface)}",
    ".ops-tile span{display:block;font-size:12px;color:var(--muted);font-weight:600}",
    ".ops-tile b{font-size:24px}",
    ".ops-ev{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid #f1e8da}",
    ".ops-ev:first-of-type{border-top:0}",
    ".ops-dot{flex:0 0 auto;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800;color:#fff;background:#8a8678}",
    ".ops-dot.new{background:#1f7a4d}.ops-dot.gone{background:#6b7280}.ops-dot.res{background:#c81e2b}.ops-dot.unres{background:#b45309}.ops-dot.price{background:#2563eb}",
    ".ops-ev b{display:block;font-size:14px}",
    ".ops-ev small{color:var(--muted);font-size:12px}",
    ".ops-day{margin:14px 0 2px;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}",
    ".ops-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}",
    ".ops-table{border-collapse:collapse;width:100%;font-size:13px;min-width:760px}",
    ".ops-table th,.ops-table td{padding:7px 8px;border-bottom:1px solid #f1e8da;text-align:right;white-space:nowrap}",
    ".ops-table th:first-child,.ops-table td:first-child{text-align:left}",
    ".ops-table th{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}",
    ".ops-table tr.ops-row{cursor:pointer}",
    ".ops-table tr.ops-row.on td{background:#fbf3df}",
    ".ops-table tr.ops-tot td{font-weight:800;background:#f7f2e6}",
    ".ops-bad{background:#fdecee;color:#9f1239;font-weight:800}",
    ".ops-good{background:#e8f6ee;color:#166534;font-weight:700}",
    ".ops-weak{margin:10px 0 0;padding:10px 12px;border-radius:10px;background:#fdecee;color:#9f1239;font-weight:700;font-size:14px}",
    ".ops-weak.ok{background:#e8f6ee;color:#166534}",
    ".ops-conv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:10px}",
    ".ops-conv div{border:1px solid var(--border);border-radius:10px;padding:8px 10px;font-size:12px;color:var(--muted)}",
    ".ops-conv div b{display:block;font-size:20px;color:var(--fg)}",
    ".ops-conv div.ops-bad b{color:#9f1239}.ops-conv div.ops-good b{color:#166534}",
    ".ops-idle td{text-align:left!important;white-space:normal!important}",
    ".ops-idle{min-width:460px!important}",
    ".ops-prog{height:10px;border-radius:99px;background:#eee7d8;overflow:hidden;margin:8px 0}",
    ".ops-prog i{display:block;height:100%;background:#c8a24a}",
    ".ops-hide{margin:0 0 8px;padding:8px 12px;border-radius:10px;background:#fff3dc;color:#8a4b08;font-size:13px;font-weight:700}",
    ".ops-tiers{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}",
    ".ops-tier{border:1px solid var(--border);border-radius:10px;padding:6px 10px;font-size:12px;font-weight:700;color:var(--muted)}",
    ".ops-tier.on{background:#1c1a17;color:#fff;border-color:#1c1a17}"
  ].join("\n");
  var st = document.createElement("style");
  st.id = "opsCss";
  st.textContent = css;
  document.head.appendChild(st);
}
opsEnsureCss();

/* ---------- общий каркас ---------- */
function opsHead(title, sub){
  return (typeof banner === "function" ? banner(title, sub, "TENET") : "<h1>" + opsEsc(title) + "</h1>");
}
function opsChip(attr, val, label, on){
  return "<button type=\"button\" class=\"chip" + (on ? " on" : "") + "\" data-ops-" + attr + "=\"" + opsEsc(val) + "\">" + opsEsc(label) + "</button>";
}
function opsAuthGuard(){
  try { if (needAuth() && typeof login === "function") return login(); } catch (e) {}
  return null;
}

/* ========== 1. ЧТО НОВОГО ========== */
function opsLoadNews(force){
  if (OPS.news && !force && Date.now() - OPS.news.at < 120000) return Promise.resolve(OPS.news);
  if (OPS.newsLoading) return OPS.newsLoading;
  var t = Date.now();
  var get = function(u){ return fetch(u + "?t=" + t, { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); };
  OPS.newsLoading = Promise.all([get("changes.json"), get("stock.json")]).then(function(a){
    var ch = a[0], st = a[1];
    var updStr = (st && st.updated) || (ch && ch.stock_updated) || "";
    OPS.news = { at: Date.now(), events: (ch && ch.events) || [], hasFile: !!ch, updStr: updStr, updMs: opsParseMsk(updStr), carsN: st && st.cars ? st.cars.length : 0 };
    OPS.newsLoading = false;
    return OPS.news;
  });
  return OPS.newsLoading;
}
function opsFresh(n){
  if (!n || !n.updMs) return { cls: "warn", text: "Время обновления склада неизвестно" };
  var age = (Date.now() - n.updMs) / 3600000;
  var h = opsSam(Date.now()).getUTCHours();
  var stale = age > OPS_CFG.news.staleHours && h >= 8 && h < 21;
  return { cls: stale ? "warn" : "", text: "Склад обновлён " + opsFmtSam(n.updMs) + " (Самара) · " + opsAgo(n.updMs) + (stale ? " — данные могли устареть" : "") };
}
var OPS_EV = {
  new_in: ["new", "+", "Новые"], new_way: ["new", "→", "Новые"], arrived: ["new", "✓", "Новые"],
  gone: ["gone", "–", "Ушли"], reserved: ["res", "Б", "Бронь"], unreserved: ["unres", "↺", "Бронь снята"], price: ["price", "₽", "Цена"],
  spec_on: ["spec", "С", "Спец"], spec_off: ["gone", "С", "Спец"], invoice_on: ["spec", "И", "Спец"], invoice_off: ["gone", "И", "Спец"],
  mpt_on: ["spec", "М", "Спец"], mpt_off: ["gone", "М", "Спец"], corp_on: ["spec", "К", "Спец"], corp_off: ["gone", "К", "Спец"],
  terms: ["price", "₽", "Условия"]
};
function opsViewNews(){
  /* Раздел «Что нового» больше не отдельная страница: NEWS показывается превью сверху кабинета. */
  if (typeof hub === "function") return hub();
  return "";
}
/* ========== NEWS-превью сверху главной (вместо отдельного раздела) ========== */
var OPS_UI = { newsFilter: "all", railOpen: false };
var OPS_NEWS_FILTERS = [["all", "Все"], ["stock", "Склад"], ["price", "Цены"], ["spec", "Спецы"]];
function opsEvCat(e){
  if (e.cat) return e.cat;
  var ty = String(e.type || "");
  if (ty === "price") return "price";
  if (ty === "terms" || /^(spec|invoice|mpt|corp)_/.test(ty)) return "spec";
  return "stock";
}
function opsCurView(){ try { return view; } catch (e) { return ""; } }
function opsEvHtml(e){
  var t = Date.parse(e.ts);
  var m = OPS_EV[e.type] || ["", "•", ""];
  var cls = m[0];
  if (e.type === "terms") cls = opsEvCat(e) === "spec" ? "spec" : "price";
  var extra = e.type === "terms" ? "торговые условия" : [e.color, e.vin ? "VIN …" + String(e.vin).slice(-6) : ""].filter(Boolean).join(" · ");
  var ico = e.type === "terms" ? (opsEvCat(e) === "spec" ? "С" : "₽") : m[1];
  return "<div class=\"ops-ev\"><span class=\"ops-dot " + cls + "\">" + ico + "</span><div><b>" + opsEsc(e.text) + "</b><small>" + opsEsc(extra) + (t ? (extra ? " · " : "") + opsFmtSam(t, false) + " (Самара)" : "") + "</small></div></div>";
}
function opsDayLabel(t){
  var d = opsSam(t), day = opsP2(d.getUTCDate()) + "." + opsP2(d.getUTCMonth() + 1);
  var today = opsSam(Date.now()), yest = opsSam(Date.now() - 86400000);
  var td = opsP2(today.getUTCDate()) + "." + opsP2(today.getUTCMonth() + 1), yd = opsP2(yest.getUTCDate()) + "." + opsP2(yest.getUTCMonth() + 1);
  return day === td ? "Сегодня, " + day : (day === yd ? "Вчера, " + day : day);
}
/* NEWS для менеджеров: страховка на стороне сайта — скрываем внутренние события (сборы, доходность, маржа, КВ,
   закуп, пины/коды, техника сайта), даже если они попали в changes.json. Основная фильтрация — в scripts/build_changes.py. */
var OPS_NEWS_INTERNAL = /сбор|доходност|маржа|маржин|премия банка|премии банка|\bкв\b|закуп|входная цена|дилерск\w* цен|субсид|\bпин\b|пина\b|пины|пин-|код[аы]?\b|парол|\bфикс\b|\bfix\b|patch|патч|layout|вёрстк|верстк|workflow|\bbot\b|\bбот\b|\bci\b|pages|тест p\d|\bdeploy|порядок t4l/i;
function opsNewsInternal(e){
  if (!e || e.type !== "terms") return false;
  return OPS_NEWS_INTERNAL.test(String(e.text || ""));
}
function opsPreviewHtml(){
  var n = OPS.news;
  var head = "<div class=\"ops-prev-head\"><span class=\"ops-prev-tag\">NEWS</span><b>Что нового</b>";
  if (!n) return "<section class=\"ops-prev\" id=\"opsPrev\">" + head + "</div><p class=\"ops-note\">Загружаю изменения…</p></section>";
  var fr = opsFresh(n);
  var f = OPS_UI.newsFilter;
  var from = Date.now() - OPS_CFG.news.windowDays * 86400000;
  var week = (n.events || []).filter(function(e){ var ts = Date.parse(e.ts); return ts && ts >= from && !opsNewsInternal(e); });
  var cnt = { all: week.length, stock: 0, price: 0, spec: 0 };
  week.forEach(function(e){ cnt[opsEvCat(e)]++; });
  var shown = week.filter(function(e){ return f === "all" || opsEvCat(e) === f; });
  var chips = "<div class=\"ops-nf\">" + OPS_NEWS_FILTERS.map(function(x){
    return "<button type=\"button\" class=\"ops-nf-chip" + (f === x[0] ? " on" : "") + "\" data-ops-nf=\"" + x[0] + "\">" + x[1] + " <i>" + cnt[x[0]] + "</i></button>";
  }).join("") + "</div>";
  var list = "", lastDay = "";
  shown.forEach(function(e){
    var l = opsDayLabel(Date.parse(e.ts));
    if (l !== lastDay) { list += "<div class=\"ops-day\">" + opsEsc(l) + "</div>"; lastDay = l; }
    list += opsEvHtml(e);
  });
  if (!list) list = "<p class=\"ops-note ops-empty\">Пока нет изменений" + (f === "all" ? "" : " в этой категории") + " за " + OPS_CFG.news.windowDays + " дн.</p>";
  return "<section class=\"ops-prev\" id=\"opsPrev\">" + head + "<span class=\"ops-fresh " + fr.cls + "\">" + opsEsc(fr.text) + "</span></div>" + chips +
    "<div class=\"ops-prev-list\" id=\"opsPrevList\">" + list + "</div><div class=\"ops-prev-foot\"><span class=\"ops-prev-sub\">за " + OPS_CFG.news.windowDays + " дн. · прокрутка внутри блока</span><button type=\"button\" class=\"ops-prev-stock\" data-go=\"stock\">Склад →</button></div></section>";
}
function opsPaintNews(){
  var el = document.getElementById("opsPrev");
  if (!el) return;
  var tmp = document.createElement("div");
  tmp.innerHTML = opsPreviewHtml();
  el.parentNode.replaceChild(tmp.firstChild, el);
}
function opsPaintPreview(){ opsPaintNews(); }
function opsIsTest(){
  try {
    var blob = opsNorm(((state && state.surname) || "") + " " + ((state && state.display) || ""));
    return /(^|\s)тест(\s|$)/.test(blob);
  } catch (e) { return false; }
}
function opsTermsVisible(){
  /* приоритеты видны всем, кто видит «Торговые условия» (все вошедшие, включая АО) */
  try { return !!(state && state.authed && state.surname); } catch (e) { return false; }
}
function opsPrioHtml(){
  var body = "";
  try { body = (typeof prioList === "function") ? prioList() : ""; } catch (e) { body = ""; }
  var n = 0;
  try { n = (typeof TERMS_PRIO !== "undefined") ? TERMS_PRIO.length : 0; } catch (e) {}
  return "<section class=\"ops-panel ops-prio\" id=\"opsPrio\"><div class=\"ops-prev-head\"><span class=\"ops-prev-tag ops-tag-gold\">ПРИОРИТЕТ</span><b>Приоритеты · декабрь 2026</b>" + (n ? "<span class=\"ops-prev-sub\">" + n + " авто</span>" : "") + "<span class=\"prio-fine\">Штраф 1000</span>" + "</div>" +
    "<div class=\"ops-prio-body\">" + (body || "<p class=\"ops-note\">Список приоритетов недоступен.</p>") + "</div>" +
    "<div class=\"ops-prev-foot\"><span></span><button type=\"button\" class=\"ops-prev-stock\" data-go=\"terms\">Торговые условия →</button></div></section>";
}
/* «данные на ДД.ММ.ГГГГ» — самый поздний день, который есть в строках таблицы трафика за месяц.
   Если строк нет, показываем время загрузки и прямо пишем, что это время загрузки. */
function opsDataAsOf(m){
  if (!m) return "";
  var best = 0, bestS = "";
  (m.rows || []).forEach(function(r){
    var mm = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(r.d || "");
    if (!mm) return;
    var k = +mm[3] * 10000 + +mm[2] * 100 + +mm[1];
    if (k > best) { best = k; bestS = mm[1] + "." + mm[2] + "." + mm[3]; }
  });
  if (bestS) return "данные на " + bestS;
  if (m.at) return "время загрузки " + opsFmtSam(m.at) + " (Самара)";
  return "";
}
function opsMonthAgg(key){
  var m = OPS.months[key];
  if (!m || m.missing || m.fail) return null;
  var by = opsAgg(m.rows), roster = opsRoster(), names = roster.map(opsNorm);
  var dept = opsZero("Отдел");
  Object.keys(by).forEach(function(k){ if (!names.length || names.indexOf(k) >= 0) ["traffic", "vis", "td", "contract", "issue"].forEach(function(f){ dept[f] += by[k][f]; }); });
  return { m: m, by: by, dept: dept, roster: roster };
}
function opsPrevMonthKey(){ var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return opsMonthKey(d); }
function opsArrow(cur, prev){
  if (cur == null || prev == null) return "";
  var d = Math.round((cur - prev) * 100);
  if (d === 0) return "<span class=\"ops-dlt\">= к пр. мес.</span>";
  return "<span class=\"ops-dlt " + (d > 0 ? "up" : "dn") + "\">" + (d > 0 ? "▲ +" : "▼ ") + d + " п.п.</span>";
}
/* Воронка из отчёта бота воронки: ops-config.json → funnelReport (сейчас только ОП T; ОП T+ появится, когда будет отчёт). План декабря (предварительный): depts.t.planIssue / planTd. */
function opsFrep(){
  var f = OPS_CFG.funnelReport;
  return f && f.depts && f.depts.t ? f : null;
}
function opsFrepDept(){
  var f = opsFrep(); if (!f) return null;
  var k = OPS.fdept === "plus" && f.depts.plus ? "plus" : "t";
  return f.depts[k];
}
function opsFrepPct(v){
  if (v == null) return "–";
  return (Math.round(v * 10) / 10).toFixed(1).replace(".", ",") + "%";
}
function opsFrepTabs(){
  var f = opsFrep(); if (!f) return "";
  var cur = OPS.fdept === "plus" && f.depts.plus ? "plus" : "t";
  if (!f.depts.plus) return "";
  return "<div class=\"ops-bar ops-fdept\">" + ["t", "plus"].filter(function(k){ return f.depts[k]; }).map(function(k){
    return "<button type=\"button\" class=\"chip" + (k === cur ? " on" : "") + "\" data-ops-fdept=\"" + k + "\">" + opsEsc(f.depts[k].label) + "</button>";
  }).join("") + "</div>";
}
function opsFrepAsOf(){
  var f = opsFrep(); if (!f) return "";
  return "данные на " + f.asOf + ", период " + f.periodLabel;
}
function opsFrepTiles(d){
  var t = d.totals;
  var items = [["Визиты", t.vis], ["Звонки", t.calls], ["Интернет", t.web], ["Обращения", t.leads], ["ТД", t.td], ["Выдачи", d.planIssue ? t.issue + " / " + d.planIssue : t.issue], ["Конверсия", opsFrepPct(t.conv)]];
  var html = "<div class=\"ops-tiles ops-ftiles\">" + items.map(function(x){
    return "<div class=\"ops-tile\"><span>" + x[0] + "</span><b>" + x[1] + "</b></div>";
  }).join("") + "</div>";
  if (t.visAll != null) {
    html += "<p class=\"ops-note\">Общие визиты: " + t.visAll + " (" + t.vis + " первичных" +
      (t.visCall != null ? ", " + t.visCall + " после звонков" : "") +
      (t.visWeb != null ? ", " + t.visWeb + " после интернета" : "") +
      "). Тест-драйвы считаются от общих визитов" +
      (t.tdVisit != null ? ": " + t.td + " / " + t.visAll + " = " + opsFrepPct(t.tdVisit) : "") + ".</p>";
  }
  return html;
}
/* pt365u: подсветка конверсии: >30% золото, 15–30% зелёный, 10–14,99% жёлтый, <10% красный. */
function opsConvCls(v){
  if (v == null || v === "" || isNaN(+v)) return "";
  v = +v;
  return " class=\"ops-cv " + (v > 30 ? "ops-cv-gold" : v >= 15 ? "ops-cv-green" : v >= 10 ? "ops-cv-yellow" : "ops-cv-red") + "\"";
}
function opsConvLegend(){
  return "<div class=\"ops-cv-legend\"><span>Конверсия:</span><i class=\"ops-cv-gold\">&gt;30%</i><i class=\"ops-cv-green\">15–30%</i><i class=\"ops-cv-yellow\">10–14,99%</i><i class=\"ops-cv-red\">&lt;10%</i></div>";
}
function opsFrepTable(d){
  var t = d.totals;
  function fh(full, mob){ return mob ? "<span class=\"ops-fh-d\">" + full + "</span><span class=\"ops-fh-m\">" + mob + "</span>" : full; }
  var head = "<tr><th>" + fh("Менеджер", "Мен.") + "</th><th>" + fh("Визиты", "Виз.") + "</th><th>" + fh("Звонки", "Зв.") + "</th><th>" + fh("Интернет", "Инт.") + "</th><th>" + fh("Обращения", "Обр.") + "</th><th>ТД</th><th>" + fh("Выдачи", "Выд.") + "</th><th>" + fh("Конверсия", "Конв.") + "</th></tr>";
  var rows = d.rows.map(function(r){
    var tdc = (d.planTd && r.name !== "Остальные") ? r.td + " / " + d.planTd : r.td;
    return "<tr><td>" + opsEsc(r.name) + "</td><td>" + r.vis + "</td><td>" + r.calls + "</td><td>" + r.web + "</td><td>" + r.leads + "</td><td>" + tdc + "</td><td>" + r.issue + "</td><td" + opsConvCls(r.conv) + ">" + opsFrepPct(r.conv) + "</td></tr>";
  }).join("");
  var tot = "<tr class=\"ops-tot\"><td>" + opsEsc(d.label) + "</td><td>" + t.vis + "</td><td>" + t.calls + "</td><td>" + t.web + "</td><td>" + t.leads + "</td><td>" + t.td + "</td><td>" + t.issue + "</td><td" + opsConvCls(t.conv) + ">" + opsFrepPct(t.conv) + "</td></tr>";
  return "<div class=\"ops-wrap\"><table class=\"ops-table ops-ftable\"><thead>" + head + "</thead><tbody>" + rows + tot + "</tbody></table></div>" + opsConvLegend();
}
/* pt450u: «Вторичный трафик» из отчёта 1С «Воронка продаж» (ops-config.json → funnelReport.depts.t.secondary). */
function opsFrepSecondary(d){
  var s = d && d.secondary; if (!s || !s.rows) return "";
  function fh(full, mob){ return "<span class=\"ops-fh-d\">" + full + "</span><span class=\"ops-fh-m\">" + mob + "</span>"; }
  function pc(a, b){ return b ? (Math.round(a / b * 1000) / 10).toFixed(1).replace(".", ",") + "%" : "—"; }
  function cell(v, sub){ return "<td>" + v + (sub ? "<small>" + sub + "</small>" : "") + "</td>"; }
  var head = "<tr><th>" + fh("Менеджер", "Мен.") + "</th><th>" + fh("Визиты после звонка", "Виз. после зв.") + "</th><th>" + fh("Визиты после интернета", "Виз. после инт.") + "</th><th>" + fh("Контракты после звонка", "Контр. после зв.") + "</th><th>" + fh("Контракты после интернета", "Контр. после инт.") + "</th><th>" + fh("Контракты после визита", "Контр. после виз.") + "</th><th>" + fh("Выдачи после звонка / интернета / визита", "Выдачи по каналам") + "</th><th>Оценки</th><th>Кредиты</th></tr>";
  var iss = {};
  (d.rows || []).forEach(function(x){ iss[x.name] = x.issue; });
  function issOf(r, tot){
    if (tot) return d.totals ? d.totals.issue : null;
    if (iss[r.name] != null) return iss[r.name];
    var k = Object.keys(iss).filter(function(n){ return n.split(" ")[0] === String(r.name).split(" ")[0]; });
    return k.length === 1 ? iss[k[0]] : null;
  }
  function ifv(r, tot){
    var i = issOf(r, tot);
    if (i == null || r.contrCall == null || r.contrWeb == null) return "—";
    return Math.max(0, i - r.contrCall - r.contrWeb);
  }
  function tr(r, tot){
    return "<tr" + (tot ? " class=\"ops-tot\"" : "") + "><td>" + opsEsc(r.name) + "</td>" +
      cell(r.meetCall, pc(r.meetCall, r.calls) + " от " + r.calls + " зв.") +
      cell(r.meetWeb, pc(r.meetWeb, r.web) + " от " + r.web + " заяв.") +
      cell(r.contrCall, r.meetCall ? pc(r.contrCall, r.meetCall) + " от визитов" : "") +
      cell(r.contrWeb, r.meetWeb ? pc(r.contrWeb, r.meetWeb) + " от визитов" : "") +
      cell(ifv(r, tot), (function(){ var i = issOf(r, tot); return i == null ? "" : "из " + i + " выд."; })()) +
      "<td class=\"ops-na\">в отчёте нет</td>" +
      "<td>" + r.appr + "</td><td>" + r.ecredit + "</td></tr>";
  }
  var body = s.rows.map(function(r){ return tr(r, false); }).join("") + tr(Object.assign({ name: "Итого " + d.label }, s.totals), true);
  var link = s.pdf ? "<div class=\"ops-fpdf\"><a class=\"btn ivory ops-fpdf-btn\" href=\"" + opsEsc(s.pdf) + "\" target=\"_blank\" rel=\"noopener\">Отчёт " + opsEsc(d.label) + " · PDF</a></div>" : "";
  return "<div class=\"ops-sec\"><h3>" + opsEsc(s.title || "Вторичный трафик") + " · " + opsEsc(d.label) + "</h3>" +
    "<p class=\"ops-sec-sub\">Источник: " + opsEsc(s.source || "отчёт 1С «Воронка продаж»") + ". Новые показатели, которых не было в отчёте воронки.</p>" +
    "<div class=\"ops-wrap\"><table class=\"ops-table ops-stable\"><thead>" + head + "</thead><tbody>" + body + "</tbody></table></div>" +
    "<p class=\"ops-note\">Визиты после звонка = «Встречи по звонкам», после интернета = «Встречи по заявкам». Контракты = выдачи. Контракты после визита = выдачи менеджера по воронке (столбец «Факт» в Leaderboard) − контракт со звонка − контракт с интернета, не меньше 0. Оценки = «Оценка авто клиента», кредиты = «E-credit». Выдачи в отчёте 1С не разбиты по каналам, поэтому выдачи после звонка, интернета и визита не рассчитаны. Звонки и интернет-заявки (база для долей) взяты из этого же отчёта 1С.</p>" + link + "</div>";
}
function opsFrepLinks(){
  var f = opsFrep(); if (!f) return "";
  return "<div class=\"ops-fpdf\">" + ["t", "plus"].filter(function(k){ return f.depts[k] && f.depts[k].pdf; }).map(function(k){
    return "<a class=\"btn ivory ops-fpdf-btn\" href=\"" + opsEsc(f.depts[k].pdf) + "\" target=\"_blank\" rel=\"noopener\">Отчёт " + opsEsc(f.depts[k].label) + " · PDF</a>";
  }).join("") + "</div>";
}
function opsFunnelReportPrevHtml(){
  var d = opsFrepDept();
  var head = "<div class=\"ops-prev-head\"><span class=\"ops-prev-tag ops-tag-dark\">ВОРОНКА</span><b>Воронка · " + opsEsc(d.label) + "</b><span class=\"ops-asof\">" + opsEsc(opsFrepAsOf()) + "</span></div>";
  var inner = opsFrepTabs() + opsFrepTiles(d) + opsFrepTable(d) + opsFrepLinks();
  return "<section class=\"ops-panel ops-mini\" data-go=\"funnel\" role=\"button\" tabindex=\"0\">" + head + inner +
    "<div class=\"ops-prev-foot\"><span></span><span class=\"ops-open\">Открыть воронку →</span></div></section>";
}
function opsFunnelPrevHtml(){
  if (opsFrep() && opsMonthKey(new Date()) === "2026-12") return opsFunnelReportPrevHtml();
  var key = opsMonthKey(new Date());
  var A = opsMonthAgg(key), P = opsMonthAgg(opsPrevMonthKey());
  var asof = opsDataAsOf(OPS.months[key]);
  var head = "<div class=\"ops-prev-head\"><span class=\"ops-prev-tag ops-tag-dark\">ВОРОНКА</span><b>Воронка · " + opsEsc(OPS_MONTHS[+key.slice(5) - 1]) + "</b>" + (asof ? "<span class=\"ops-asof\">" + opsEsc(asof) + "</span>" : "") + "</div>";
  var inner;
  if (!OPS.months[key]) inner = "<p class=\"ops-note\">Загружаю данные трафика…</p>";
  else if (!A) inner = "<p class=\"ops-note\">нет данных</p>";
  else {
    var roster = A.roster, me = opsMe();
    var personal = !opsIsTest() && roster.map(opsNorm).indexOf(me) >= 0;
    var p = personal ? (A.by[me] || opsZero(me)) : A.dept;
    var pp = P ? (personal ? (P.by[me] || opsZero(me)) : P.dept) : null;
    var who = personal ? (state.display || me).split(/\s+/)[0] : "Весь отдел (TENET + TENET+)";
    var planIssue = 0;
    try { planIssue = personal ? (typeof BOARD_PLAN === "number" ? BOARD_PLAN : 10) : (typeof BOARD_PLAN_TEAM === "number" ? BOARD_PLAN_TEAM : 75); } catch (e) {}
    var o = (OPS_CFG.bonus.personalPlanOverride || {});
    if (personal && o[who] != null && o[who] !== "") planIssue = +o[who] || planIssue;
    var stages = [["Трафик", p.traffic, null], ["Визит", p.vis, 0], ["ТД", p.td, 1], ["Контракт", p.contract, 2], ["Выдача", p.issue, 3]];
    var max = Math.max(1, p.traffic);
    var fb = stages.map(function(s, i){
      var w = Math.max(3, Math.round(100 * s[1] / max));
      var conv = i > 0 ? opsConv(p, OPS_LINKS[i - 1]) : null;
      var cls = i > 0 ? opsCls(p, A.dept, OPS_LINKS[i - 1]) : "";
      return "<div class=\"ops-fb\"><span class=\"ops-fb-l\">" + s[0] + "</span><span class=\"ops-fb-bar\"><i style=\"width:" + w + "%\"></i></span><b>" + s[1] + "</b><span class=\"ops-fb-c " + cls + "\">" + (conv == null ? "" : opsPct(conv)) + "</span></div>";
    }).join("");
    var cv = OPS_LINKS.map(function(l){
      var c = opsConv(p, l), c0 = pp ? opsConv(pp, l) : null;
      return "<div class=\"" + opsCls(p, A.dept, l) + "\">" + l[3] + "<b>" + opsPct(c) + "</b>" + opsArrow(c, c0) + "</div>";
    }).join("");
    var pct = planIssue ? Math.min(100, Math.round(100 * p.issue / planIssue)) : 0;
    var day = new Date().getDate(), dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    var pace = planIssue ? Math.round(planIssue * day / dim) : 0;
    var planBar = planIssue ? "<div class=\"ops-plan\"><div class=\"ops-plan-t\"><span>Выдачи к плану месяца</span><b>" + p.issue + " / " + planIssue + " · " + Math.round(100 * p.issue / planIssue) + "%</b></div><div class=\"ops-prog\"><i style=\"width:" + pct + "%\"></i></div><span class=\"ops-note\">к " + day + "-му числу по темпу ≈ " + pace + "</span></div>" : "";
    var idle = opsIdle().filter(function(g){ return personal ? g.wk === me : (roster.map(opsNorm).indexOf(g.wk) >= 0); });
    var weakTxt = "";
    if (personal) {
      var w = opsWeak(p, A.dept);
      weakTxt = w ? "Слабое звено: " + w.l[0] + " — " + opsPct(w.a) + " против " + opsPct(w.b) + " по отделу" : "Слабых звеньев относительно отдела нет";
    } else {
      var best = null;
      roster.forEach(function(n){ var q = A.by[opsNorm(n)]; if (!q) return; var w2 = opsWeak(q, A.dept); if (w2 && (!best || w2.r < best.r)) best = { r: w2.r, n: n, w: w2 }; });
      weakTxt = best ? "Слабее всех: " + best.n + " · " + best.w.l[3] + " " + opsPct(best.w.a) + " (отдел " + opsPct(best.w.b) + ")" : "Явно проседающих звеньев нет";
    }
    var kpi = "<div class=\"ops-kpi\"><div class=\"ops-weak" + (/нет$/.test(weakTxt) ? " ok" : "") + "\">" + opsEsc(weakTxt) + "</div><div class=\"ops-idlebox\"><b>" + idle.length + "</b><span>без движения " + OPS_CFG.funnel.idleDays + "+ дн.</span></div></div>";
    var table = "";
    if (!personal) {
      var rows = roster.map(function(n){
        var q = A.by[opsNorm(n)] || opsZero(n);
        return "<tr><td>" + opsEsc(n) + "</td><td>" + q.traffic + "</td><td>" + q.td + "</td><td>" + q.contract + "</td><td>" + q.issue + "</td></tr>";
      }).join("");
      table = "<div class=\"ops-wrap\"><table class=\"ops-table ops-mini-table\"><thead><tr><th>Менеджер</th><th>Трафик</th><th>ТД</th><th>Контр.</th><th>Выдача</th></tr></thead><tbody>" + rows + "</tbody></table></div>";
    }
    inner = "<p class=\"ops-note\" style=\"margin:0 0 6px\">" + opsEsc(who) + (pp ? " · ▲▼ к прошлому месяцу (п.п. конверсии)" : "") + "</p>" +
      "<div class=\"ops-fbs\">" + fb + "</div>" + "<div class=\"ops-conv ops-conv-4\">" + cv + "</div>" + planBar + kpi + table;
  }
  return "<section class=\"ops-panel ops-mini\" data-go=\"funnel\" role=\"button\" tabindex=\"0\">" + head + inner +
    "<div class=\"ops-prev-foot\"><span></span><span class=\"ops-open\">Открыть воронку →</span></div></section>";
}
/* Ставки за авто: ops-config.json → bonus.tiers[i].rateLow (ключевая модель < 100% плана) и rateHigh (≥ 100%).
   Числа показываем без знака валюты. Ключевая модель месяца: bonus.keyModel {model, plan, month}. */
function opsNum(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"); }
function opsKeyCfg(){ var k = OPS_CFG.bonus.keyModel; return k && k.model ? k : null; }
function opsKeyActive(key){ var k = opsKeyCfg(); return !!k && (!k.month || k.month === key); }
function opsModelIs(s, model){
  var n = String(s || "").toUpperCase().replace(/Т/g, "T").replace(/[^A-Z0-9+ ]/g, " ");
  var re = new RegExp("(^|[^A-Z0-9])" + String(model).toUpperCase().replace(/Т/g, "T") + "([^A-Z0-9]|$)");
  return re.test(n);
}
/* Бонус: выдачи за декабрь — из отчёта воронки (ops-config.json → bonus.issueSnapshot), а не из таблицы трафика. */
function opsBonusSnap(key){
  var s = OPS_CFG.bonus && OPS_CFG.bonus.issueSnapshot;
  return s && s.month === key && s.issues ? s : null;
}
/* TENET+ L4/L6 не входят в план бонуса; строка с «обычной» моделью TENET (T4L и т.д.) — входит. */
function opsBonusExcludeIssueModel(model){
  var u = String(model || "").toUpperCase().replace(/Т/g, "T").replace(/Ё/g, "Е").replace(/Л/g, "L");
  var isL4 = /(?:^|[^A-Z0-9])(L4)(?:[^A-Z0-9]|$)/.test(u);
  var isL6 = /(?:^|[^A-Z0-9])(L6)(?:[^A-Z0-9]|$)/.test(u);
  if (!isL4 && !isL6) return false;
  var keep = ["T4", "T4L", "T7", "T8", "T9", "A8", "TA8", "TT9", "TIGGO", "ARRIZO"];
  for (var i = 0; i < keep.length; i++) { if (opsModelIs(model, keep[i])) return false; }
  return true;
}
function opsBonusTopNote(key){
  var snap = opsBonusSnap(key);
  var period = snap ? snap.period : opsPeriodTitle(key);
  return "<p class=\"ops-asof ops-asof-big\">Выдачи за " + opsEsc(period) + " · без TENET+ (L4, L6)</p>";
}
function opsBonusFootNote(key, mName){
  var snap = opsBonusSnap(key);
  var core = "Ставка за авто зависит от выполнения личного плана и плана по ключевой модели. Ставка ступени применяется ко всем выдачам месяца.";
  return snap
    ? "<p class=\"ops-note\">Выдачи за " + opsEsc(snap.period) + ". " + core + "</p>"
    : "<p class=\"ops-note\">Выдачи считаются по таблице трафика. " + core + "</p>";
}
function opsBonusAgg(m, key){
  var by = opsAgg(m && m.rows);
  var s = opsBonusSnap(key);
  if (s) {
    Object.keys(s.issues).forEach(function(n){
      var k = opsNorm(n);
      var p = by[k] || (by[k] = opsZero(n));
      p.issue = +s.issues[n] || 0;
    });
    return by;
  }
  var cut = {};
  ((m && m.rows) || []).forEach(function(r){
    if (!r.issue || !opsBonusExcludeIssueModel(r.model)) return;
    var k = opsNorm(r.who);
    cut[k] = (cut[k] || 0) + 1;
  });
  Object.keys(cut).forEach(function(k){ if (by[k]) by[k].issue = Math.max(0, by[k].issue - cut[k]); });
  return by;
}
function opsBonusTeamIssues(by, roster, metric, key){
  var n = 0;
  roster.forEach(function(name){ var p = by[opsNorm(name)]; if (p) n += p[metric]; });
  var s = opsBonusSnap(key);
  if (metric === "issue" && s) {
    if (s.teamTotal != null) return +s.teamTotal;
    return n;
  }
  return n;
}
function opsKeyCount(m, wk, model, key){
  var s = opsBonusSnap(key);
  if (s && s.keyIssues) {
    for (var nm in s.keyIssues) { if (opsNorm(nm) === wk) return +s.keyIssues[nm] || 0; }
  }
  var n = 0;
  ((m && m.rows) || []).forEach(function(r){ if (r.issue && opsNorm(r.who) === wk && opsModelIs(r.model, model)) n++; });
  return n;
}
function opsTierRate2(i, high){
  var x = OPS_CFG.bonus.tiers[i] || {};
  var r = high ? x.rateHigh : x.rateLow;
  if (typeof r !== "number" && typeof x.rub === "number") r = x.rub;
  return typeof r === "number" ? r : null;
}
function opsHasRates(){ return OPS_CFG.bonus.tiers.some(function(x){ return typeof x.rateLow === "number" || typeof x.rub === "number"; }); }
function opsTierFrom(plan, i){ return Math.ceil(plan * OPS_CFG.bonus.tiers[i].from / 100 - 1e-9); }
function opsTierRange(plan, i){
  var t = OPS_CFG.bonus.tiers, lo = opsTierFrom(plan, i), hi = i + 1 < t.length ? opsTierFrom(plan, i + 1) - 1 : null;
  return hi == null ? lo + "+ выдач" : (lo === hi ? lo + " выд." : (i === 0 ? "до " + hi : lo + "–" + hi) + " выд.");
}
function opsKeyInfo(m, wk, key){
  if (!opsKeyActive(key)) return null;
  var k = opsKeyCfg(), n = opsKeyCount(m, wk, k.model, key), plan = +k.plan || 0;
  return { model: k.model, plan: plan, n: n, done: plan > 0 && n >= plan };
}
function opsKeyText(ki){
  if (!ki) return "";
  return "Ключевая " + ki.model + ": " + ki.n + "/" + ki.plan + (ki.done ? " · план по ключевой выполнен — верхняя строка ставок" : " · план по ключевой не выполнен — нижняя строка ставок");
}
/* лестница: две строки ставок; действующая подсвечена по признаку high. idx = текущая ступень (-1 нет) */
function opsLadder(plan, idx, high, showBoth, groups){
  var T = OPS_CFG.bonus.tiers;
  return "<div class=\"ops-ladder\">" + T.map(function(x, i){ return i; }).reverse().map(function(i){
    var x = T[i];
    var lo = opsTierRate2(i, false), hi = opsTierRate2(i, true);
    var txt;
    if (lo == null && hi == null) txt = "ставка не задана";
    else if (showBoth && lo != null && hi != null) txt = "<span class=\"" + (high ? "" : "cur") + "\">" + opsNum(lo) + "</span> / <span class=\"" + (high ? "cur" : "") + "\">" + opsNum(hi) + "</span> за авто";
    else txt = "ставка " + opsNum(high && hi != null ? hi : lo) + " за авто";
    return "<div class=\"ops-rung" + (i === idx ? " on" : "") + (i < idx ? " done" : "") + "\"><span class=\"ops-rung-n\">" + (i + 1) + "</span><span class=\"ops-rung-l\">" + opsEsc(x.label) + "<small>" + opsTierRange(plan, i) + "</small></span><b>" + txt + "</b></div>" + (groups ? opsTierMembersHtml(groups[i]) : "");
  }).join("") + "</div>";
}
/* Менеджеры по ступеням: groups[i] = [{name, n, plan, key, keyPlan, sum, left, nxLabel}] — список под строкой ступени i. */
function opsTierGroups(m, key, by, roster, metric, planOf){
  var groups = OPS_CFG.bonus.tiers.map(function(){ return []; });
  roster.forEach(function(nn){
    var wk = opsNorm(nn);
    var q = by[wk] || opsZero(nn), pl = planOf(nn), pc = pl ? q[metric] * 100 / pl : 0, ix = opsTierOf(pc);
    var ki = opsKeyInfo(m, wk, key), high = !!(ki && ki.done), r = opsTierRate2(ix, high);
    var nx = OPS_CFG.bonus.tiers[ix + 1];
    groups[ix].push({ name: nn, n: q[metric], plan: pl, key: ki ? ki.n : null, keyPlan: ki ? ki.plan : null, keyModel: ki ? ki.model : "",
      rate: r, sum: r != null ? r * q[metric] : null, left: nx ? opsNeed(pl, q[metric], nx.from) : null });
  });
  groups.forEach(function(g){ g.sort(function(a, b){ return b.n - a.n || a.name.localeCompare(b.name, "ru"); }); });
  /* pt365u: медали первым трём по выдачам (плотный рейтинг: равные выдачи — одна медаль; 0 выдач — без медали). */
  var vals = [];
  groups.forEach(function(g){ g.forEach(function(x){ if (x.n > 0 && vals.indexOf(x.n) < 0) vals.push(x.n); }); });
  vals.sort(function(a, b){ return b - a; });
  var med = ["gold", "silver", "bronze"];
  if (key !== "2026-12") vals = [];
  groups.forEach(function(g){ g.forEach(function(x){ var r = x.n > 0 ? vals.indexOf(x.n) : -1; x.medal = (r >= 0 && r < 3) ? med[r] : ""; }); });
  return groups;
}
var OPS_MEDAL = {
  gold: { ico: "1", label: "1 место" },
  silver: { ico: "2", label: "2 место" },
  bronze: { ico: "3", label: "3 место" }
};
function opsMedalHtml(x){
  if (!x || !x.medal || !OPS_MEDAL[x.medal]) return "";
  return " <span class=\"ops-medal ops-medal-" + x.medal + "\" title=\"" + OPS_MEDAL[x.medal].label + " по выдачам\">" + OPS_MEDAL[x.medal].ico + "</span>";
}
function opsTierMembersHtml(list){
  if (!list || !list.length) return "<div class=\"ops-tm ops-tm-empty\">—</div>";
  var hasKey = list.some(function(x){ return x.key != null; });
  var km = hasKey ? opsEsc(list.filter(function(x){ return x.keyModel; })[0].keyModel) : "";
  return "<div class=\"ops-tm\"><table class=\"ops-grid\"><thead><tr><th>Менеджер</th><th>Выдачи</th>" + (hasKey ? "<th>" + km + "</th>" : "") +
    "<th>Ставка за авто</th><th>До след. ступени</th></tr></thead><tbody>" + list.map(function(x){
    return "<tr><td class=\"ops-grid-name\"><span class=\"ops-nm\">" + opsEsc(x.name) + opsMedalHtml(x) + "</span></td><td>" + x.n + "/" + x.plan + "</td>" +
      (hasKey ? "<td>" + x.key + "/" + x.keyPlan + "</td>" : "") +
      "<td>" + (x.rate != null ? opsNum(x.rate) : "—") + "</td>" +
      "<td>" + (x.left != null ? x.left : "макс.") + "</td></tr>";
  }).join("") + "</tbody></table></div>";
}
function opsBonusPrevHtml(){
  var key = opsMonthKey(new Date());
  var m = OPS.months[key];
  var bsnap = opsBonusSnap(key);
  var head = "<div class=\"ops-prev-head\"><span class=\"ops-prev-tag ops-tag-gold\">ЗП</span><b>Бонус к ЗП за выдачи · " + opsEsc(OPS_MONTHS[+key.slice(5) - 1].toLowerCase()) + "</b>" + (bsnap ? "<span class=\"ops-asof\">данные за " + opsEsc(bsnap.period) + " · без TENET+ (L4, L6)</span>" : "<span class=\"ops-asof\">без TENET+ (L4, L6)</span>") + "</div>";
  var inner;
  if (!m) inner = "<p class=\"ops-note\">Загружаю данные трафика…</p>";
  else if (m.missing || m.fail) inner = "<p class=\"ops-note\">нет данных</p>";
  else {
    var metric = OPS_CFG.bonus.metric === "contract" ? "contract" : "issue";
    var by = opsBonusAgg(m, key), roster = opsRoster();
    var planOf = function(n){
      var o = OPS_CFG.bonus.personalPlanOverride || {};
      if (n && o[n] != null && o[n] !== "") return +o[n] || 0;
      try { if (typeof BOARD_PLAN === "number") return BOARD_PLAN; } catch (e) {}
      return 10;
    };
    var T = OPS_CFG.bonus.tiers;
    var kc = opsKeyActive(key) ? opsKeyCfg() : null;
    var me = opsMe(), personal = !opsIsTest() && roster.map(opsNorm).indexOf(me) >= 0;
    var intro = "<p class=\"ops-note\" style=\"margin:0 0 6px\">Премия к зарплате за каждую выдачу. Чем выше выполнение личного плана — тем выше ступень и ставка за автомобиль." + (kc ? " Две строки ставок на ступени: слева — ключевая " + opsEsc(kc.model) + " не выполнена, справа — выполнена." : "") + "</p>";
    var teamN = opsBonusTeamIssues(by, roster, metric, key);
    var tp = 75; try { if (typeof BOARD_PLAN_TEAM === "number") tp = BOARD_PLAN_TEAM; } catch (e) {}
    if (personal) {
      var nm = (state.display || me).split(/\s+/)[0];
      var plan = planOf(nm), q = by[me] || opsZero(me), n = q[metric], pct = plan ? n * 100 / plan : 0, idx = opsTierOf(pct), nx = T[idx + 1];
      var ki = opsKeyInfo(m, me, key), high = !!(ki && ki.done);
      var cur = opsTierRate2(idx, high), nr = nx ? opsTierRate2(idx + 1, high) : null;
      var left = nx ? opsNeed(plan, n, nx.from) : 0;
      var money = "";
      if (cur != null) {
        money = "<div class=\"ops-money\"><div><span>Сейчас, за авто</span><b>" + opsNum(cur) + "</b></div>" +
          (nx && nr != null ? "<div><span>След. ступень, за авто</span><b>" + opsNum(nr) + "</b></div><div><span>Разница за авто</span><b class=\"up\">+" + opsNum(nr - cur) + "</b></div>" : "") + "</div>";
      }
      inner = intro + "<div class=\"ops-tiles\"><div class=\"ops-tile\"><span>Выдачи</span><b>" + n + " / " + plan + "</b></div><div class=\"ops-tile\"><span>Ступень</span><b>" + (idx + 1) + " из " + T.length + "</b></div><div class=\"ops-tile\"><span>До следующей</span><b>" + (nx ? left : "—") + "</b></div></div>" +
        "<div class=\"ops-prog\"><i style=\"width:" + Math.min(100, Math.round(pct)) + "%\"></i></div>" +
        (ki ? "<p class=\"ops-keyline" + (ki.done ? " ok" : "") + "\">" + opsEsc(opsKeyText(ki)) + "</p>" : "") +
        opsLadder(plan, idx, high, !!ki) + money +
        "<p class=\"ops-note\" style=\"margin:6px 0 0\">" + (nx ? "Ещё " + left + " выд. — и ступень «" + opsEsc(nx.label) + "»" + (cur != null && nr != null ? ": +" + opsNum(nr - cur) + " за каждую выдачу" : "") : "Верхняя ступень достигнута") + ". Ставка ступени применяется ко всем выдачам месяца.</p>";
    } else {
      var plan0 = planOf("");
      var groups = opsTierGroups(m, key, by, roster, metric, planOf);
      inner = intro + "<div class=\"ops-tiles\"><div class=\"ops-tile\"><span>Выдачи отдела</span><b>" + teamN + " / " + tp + "</b></div><div class=\"ops-tile\"><span>До плана отдела</span><b>" + Math.max(0, tp - teamN) + "</b></div></div>" +
        opsLadder(plan0, -1, false, !!kc, groups);

    }
  }
  return "<section class=\"ops-panel ops-mini\" data-go=\"bonus\" role=\"button\" tabindex=\"0\">" + head + inner +
    "<div class=\"ops-prev-foot\"><span></span><span class=\"ops-open\">Открыть бонус →</span></div></section>";
}
function opsDashHtml(){
  var beta = canSeeBeta(), bonus = opsBonusVisible();
  var top = "";
  if (beta) top += opsPreviewHtml();
  if (opsTermsVisible()) top += opsPrioHtml();
  var html = "<div class=\"ops-dash\" id=\"opsDash\">";
  if (top) html += "<div class=\"ops-dash-top" + (beta && opsTermsVisible() ? "" : " solo") + "\">" + top + "</div>";
  if (beta || bonus) {
    var mid = "", nf = 0;
    if (beta) { mid += opsFunnelPrevHtml(); nf++; }
    if (bonus) { mid += opsBonusPrevHtml(); nf++; }
    html += "<div class=\"ops-dash-mid" + (nf === 1 ? " solo" : "") + "\">" + mid + "</div>";
  }
  return html + "</div>";
}
function opsHideHomeHead(app, on){
  var kids = app.children;
  for (var i = 0; i < kids.length; i++) {
    var el = kids[i];
    if (el.id === "opsDash") continue;
    if (el.classList.contains("banner") || (el.tagName === "P" && el.classList.contains("lead")) || el.classList.contains("who-line")) {
      if (on) el.classList.add("ops-home-hide"); else el.classList.remove("ops-home-hide");
    }
  }
}
function opsSyncHub(){
  var app = document.getElementById("app");
  if (!app) return;
  var grid = app.querySelector(".hub-grid");
  var old = document.getElementById("opsDash");
  var home = !!grid && opsCurView() === "hub";
  opsHideHomeHead(app, home);
  if (!home) { if (old) old.parentNode.removeChild(old); return; }
  if (!old) {
    var tmp = document.createElement("div");
    tmp.innerHTML = opsDashHtml();
    grid.parentNode.insertBefore(tmp.firstChild, grid);
    if (canSeeBeta() || opsBonusVisible()) {
      if (canSeeBeta() && !OPS.news) opsLoadNews().then(function(){ opsPaintDash(); });
      var key = opsMonthKey(new Date());
      if (!OPS.months[key]) opsLoadMonth(key).then(function(){ opsPaintDash(); });
      if (canSeeBeta()) {
        var pk = opsPrevMonthKey();
        if (!OPS.months[pk]) opsLoadMonth(pk).then(function(){ opsPaintDash(); });
      }
    }
  }
}
function opsPaintDash(){
  var el = document.getElementById("opsDash");
  if (!el) return;
  var tmp = document.createElement("div");
  tmp.innerHTML = opsDashHtml();
  el.parentNode.replaceChild(tmp.firstChild, el);
}
function opsWatchHub(){
  var app = document.getElementById("app");
  if (!app || app.__opsObs || typeof MutationObserver === "undefined") return;
  app.__opsObs = new MutationObserver(function(){ opsSyncHub(); opsRailSync(); });
  app.__opsObs.observe(app, { childList: true, subtree: false });
  opsSyncHub();
}

/* ========== ЛЕВОЕ МЕНЮ: узкая полоса, по нажатию — 1/5 страницы ========== */
/* [id, иконка, подпись, флаг доступа, категория]. Порядок = порядок в меню; категории отделяются линиями. */
var OPS_RAIL = [
  ["hub", "home", "Кабинет", "", "Главное"],
  ["funnel", "funnel", "Воронка менеджера", "beta", "Главное"],
  ["bonus", "star", "Мой бонус", "bonus", "Главное"],
  ["board", "chart", "Leaderboard", "", "Главное"],
  ["senior", "users", "СМОП", "senior", "Главное"],
  ["sched", "calendar", "График сотрудников", "", "Графики"],
  ["issue", "clock", "График выдач", "rop", "Графики"],
  ["stock", "car", "Склад", "", "Продажи"],
  ["terms", "tag", "Торговые условия", "", "Продажи"],
  ["calc", "calc", "Калькулятор", "", "Продажи"],
  ["fleetcalc", "calcf", "Калькулятор ФЛИТ", "", "Продажи"],
  ["offer", "file", "Коммерческое предложение", "", "Продажи"],
  ["tune", "wrench", "Тюнинг и сервис", "", "Продажи"],
  ["docs", "folder", "Документы", "", "Документы"],
  ["epts", "doc", "Заказ ЭПТС", "", "Документы"],
  ["gibdd", "shield", "Проверки ГИБДД", "", "Документы"],
  ["duty", "clipboard", "Чек-лист дежурного", "", "Чек-листы и обучение"],
  ["vydacha", "check", "Чек-лист выдачи", "", "Чек-листы и обучение"],
  ["home", "award", "Аттестация", "", "Чек-листы и обучение"]
];
var OPS_ICON = {
  menu: "<path d='M4 7h16M4 12h16M4 17h16'/>",
  close: "<path d='M6 6l12 12M18 6L6 18'/>",
  home: "<path d='M4 11l8-7 8 7'/><path d='M6 10v10h12V10'/>",
  calendar: "<rect x='4' y='5' width='16' height='15' rx='2'/><path d='M4 10h16M8 3v4M16 3v4'/>",
  calc: "<rect x='5' y='3' width='14' height='18' rx='2'/><path d='M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2'/>",
  calcf: "<rect x='4' y='3' width='13' height='18' rx='2'/><path d='M7 7h7M7 11h2M11 11h2M7 15h2M11 15h2'/><path d='M20 8v13M17.5 21H20'/>",
  chart: "<path d='M4 19h16'/><path d='M7 16v-5M12 16V7M17 16v-8'/>",
  funnel: "<path d='M4 5h16l-6 7v6l-4 2v-8z'/>",
  star: "<path d='M12 4l2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 16l-4.6 2.3.9-5.2L4.5 9.5l5.2-.7z'/>",
  tag: "<path d='M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9z'/><circle cx='8' cy='8' r='1.4'/>",
  car: "<path d='M4 15l1.5-5A2 2 0 0 1 7.4 8.5h9.2a2 2 0 0 1 1.9 1.5L20 15'/><path d='M3 15h18v3a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z'/>",
  file: "<path d='M7 3h7l5 5v13H7z'/><path d='M14 3v5h5M9 13h6M9 17h6'/>",
  doc: "<rect x='5' y='3' width='14' height='18' rx='2'/><path d='M8 8h8M8 12h8M8 16h5'/>",
  clipboard: "<rect x='6' y='4' width='12' height='17' rx='2'/><path d='M9 4V3h6v1M9 10h6M9 14h6'/>",
  check: "<circle cx='12' cy='12' r='8'/><path d='M8.5 12.5l2.5 2.5 4.5-5'/>",
  wrench: "<path d='M14.5 6.5a4 4 0 0 0-5.6 5.1L4 16.5 7.5 20l4.9-4.9a4 4 0 0 0 5.1-5.6l-2.6 2.6-2.1-2.1z'/>",
  folder: "<path d='M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'/>",
  shield: "<path d='M12 3l7 3v5c0 5-3.2 8.2-7 10-3.8-1.8-7-5-7-10V6z'/>",
  award: "<circle cx='12' cy='9' r='5'/><path d='M9 13.5L8 21l4-2 4 2-1-7.5'/>",
  users: "<circle cx='9' cy='9' r='3'/><path d='M3.5 19a5.5 5.5 0 0 1 11 0'/><circle cx='17' cy='10' r='2.4'/><path d='M16 19a4.5 4.5 0 0 1 4.5-4'/>",
  clock: "<circle cx='12' cy='12' r='8'/><path d='M12 8v5l3 2'/>",
  logout: "<path d='M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4'/><path d='M15 8l4 4-4 4M19 12H9'/>"
};
function opsIcon(name){ return "<svg viewBox='0 0 24 24' aria-hidden='true'>" + (OPS_ICON[name] || OPS_ICON.doc) + "</svg>"; }
var OPS_RAIL_AO = ["hub", "calc", "stock", "terms"];
function opsRailItems(){
  var ao = false, senior = false, rop = false, beta = false;
  try { ao = isAo(); } catch (e) {}
  try { senior = canSenior(); } catch (e) {}
  try { rop = typeof isRop === "function" && isRop(); } catch (e) {}
  var bonus = false;
  try { beta = canSeeBeta(); } catch (e) {}
  try { bonus = opsBonusVisible(); } catch (e) {}
  return OPS_RAIL.filter(function(it){
    if (ao) return OPS_RAIL_AO.indexOf(it[0]) >= 0;
    if (it[3] === "bonus") return bonus;
    if (it[3] === "beta") return beta;
    if (it[3] === "senior") return senior;
    if (it[3] === "rop") return rop;
    return true;
  });
}
function opsRailHtml(){
  var cur = opsCurView();
  var lastGrp = null;
  var items = opsRailItems().map(function(it){
    var gh = "";
    if (it[4] !== lastGrp) { lastGrp = it[4]; gh = "<div class=\"ops-rail-grp\" role=\"presentation\"><span class=\"ops-rail-cap\">" + opsEsc(it[4] || "") + "</span></div>"; }
    return gh + "<button type=\"button\" class=\"ops-rail-item" + (it[0] === cur ? " on" : "") + "\" data-go=\"" + it[0] + "\" data-tip=\"" + opsEsc(it[2]) + "\" aria-label=\"" + opsEsc(it[2]) + "\">" +
      "<span class=\"ops-rail-ico\">" + opsIcon(it[1]) + "</span><span class=\"ops-rail-label\">" + opsEsc(it[2]) + "</span></button>";
  }).join("");
  return "<button type=\"button\" class=\"ops-rail-toggle\" data-ops-rail=\"toggle\" aria-label=\"Меню\" aria-expanded=\"" + (OPS_UI.railOpen ? "true" : "false") + "\"><span class=\"ops-rail-ico\">" + opsIcon(OPS_UI.railOpen ? "close" : "menu") + "</span><span class=\"ops-rail-label\">Меню</span></button>" +
    "<div class=\"ops-rail-list\">" + items + "</div>" +
    "<button type=\"button\" class=\"ops-rail-item ops-rail-logout\" data-ops-logout=\"1\" data-tip=\"Выйти\" aria-label=\"Выйти\"><span class=\"ops-rail-ico\">" + opsIcon("logout") + "</span><span class=\"ops-rail-label\">Выйти</span></button>";
}
function opsRailSig(){ return opsRailItems().map(function(i){ return i[0]; }).join(",") + "|" + opsCurView() + "|" + (OPS_UI.railOpen ? 1 : 0); }
/* pt368u: мобильная нижняя панель вкладок (≤768px): Калькулятор, Склад, ТУ, Ещё (полное меню — нижний лист). */
var OPS_TABS = [["calc", "calc", "Калькулятор"], ["stock", "car", "Склад"], ["terms", "tag", "ТУ"], ["more", "menu", "Ещё"]];
function opsTabBarSync(show){
  var bar = document.getElementById("opsTabBar");
  if (!show) { if (bar) bar.hidden = true; document.body.classList.remove("ops-tabbar-on"); return; }
  if (!bar) {
    bar = document.createElement("nav");
    bar.id = "opsTabBar";
    bar.setAttribute("aria-label", "Основные разделы");
    document.body.appendChild(bar);
  }
  bar.hidden = false;
  document.body.classList.add("ops-tabbar-on");
  var cur = opsCurView();
  var allowed = opsRailItems().map(function(i){ return i[0]; });
  var html = OPS_TABS.filter(function(tb){ return tb[0] === "more" || allowed.indexOf(tb[0]) >= 0; }).map(function(tb){
    var on = tb[0] === "more" ? OPS_UI.railOpen : (!OPS_UI.railOpen && tb[0] === cur);
    return "<button type=\"button\" class=\"ops-tab" + (on ? " on" : "") + "\" data-ops-tab=\"" + tb[0] + "\" aria-label=\"" + (tb[0] === "more" ? "Ещё — все разделы" : tb[2]) + "\"" + (tb[0] === "more" ? " aria-expanded=\"" + (OPS_UI.railOpen ? "true" : "false") + "\"" : "") + ">" + opsIcon(tb[1]) + "<span>" + tb[2] + "</span></button>";
  }).join("");
  var sig = html;
  if (bar.getAttribute("data-sig") !== sig) { bar.innerHTML = html; bar.setAttribute("data-sig", sig); }
}
function opsRailSync(){
  var v = opsCurView();
  var logged = false;
  try { logged = !!(state && state.authed && state.surname); } catch (e) {}
  var hide = !logged || v === "login" || v === "play" || v === "";
  var rail = document.getElementById("opsRail");
  if (hide) {
    if (rail) rail.hidden = true;
    document.body.classList.remove("ops-rail-on", "ops-rail-open");
    opsTabBarSync(false);
    return;
  }
  if (!rail) {
    rail = document.createElement("aside");
    rail.id = "opsRail";
    rail.setAttribute("aria-label", "Меню разделов");
    document.body.appendChild(rail);
    var bd = document.createElement("div");
    bd.id = "opsRailBd";
    document.body.appendChild(bd);
  }
  rail.hidden = false;
  document.body.classList.add("ops-rail-on");
  document.body.classList.toggle("ops-rail-open", OPS_UI.railOpen);
  var sig = opsRailSig();
  if (rail.getAttribute("data-sig") !== sig) { rail.innerHTML = opsRailHtml(); rail.setAttribute("data-sig", sig); }
  opsTabBarSync(true);
}
/* подсказка с названием раздела при наведении на свёрнутую полосу */
function opsTip(btn){
  var tip = document.getElementById("opsRailTip");
  if (!btn || OPS_UI.railOpen) { if (tip) tip.classList.remove("show"); return; }
  if (!tip) { tip = document.createElement("div"); tip.id = "opsRailTip"; document.body.appendChild(tip); }
  tip.textContent = btn.getAttribute("data-tip") || "";
  var r = btn.getBoundingClientRect();
  tip.style.left = (r.right + 10) + "px";
  tip.style.top = (r.top + r.height / 2) + "px";
  tip.style.transform = "translateY(-50%)";
  tip.classList.add("show");
}
if (!window.__opsTipBound) {
  window.__opsTipBound = true;
  document.addEventListener("mouseover", function(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest("#opsRail .ops-rail-item") : null;
    opsTip(b);
  });
  document.addEventListener("mouseout", function(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest("#opsRail .ops-rail-item") : null;
    if (b && !(ev.relatedTarget && b.contains(ev.relatedTarget))) opsTip(null);
  });
}

/* pt368u: свайп вниз по нижнему листу меню закрывает его (мобильный). */
if (!window.__opsSheetSwipe) {
  window.__opsSheetSwipe = true;
  var swY = null, swX = null;
  document.addEventListener("touchstart", function(ev){
    if (!OPS_UI.railOpen || !window.matchMedia || !window.matchMedia("(max-width:768px)").matches) { swY = null; return; }
    var r = document.getElementById("opsRail");
    if (!r || !r.contains(ev.target) || ev.touches.length !== 1) { swY = null; return; }
    swY = ev.touches[0].clientY; swX = ev.touches[0].clientX;
  }, { passive: true });
  document.addEventListener("touchend", function(ev){
    if (swY == null) return;
    var tch = ev.changedTouches && ev.changedTouches[0];
    if (tch) {
      var dy = tch.clientY - swY, dx = Math.abs(tch.clientX - swX);
      var list = ev.target && ev.target.closest ? ev.target.closest(".ops-rail-list") : null;
      if (dy > 60 && dx < 50 && (!list || list.scrollTop <= 0)) opsRailSet(false);
    }
    swY = null;
  }, { passive: true });
}
function opsRailSet(open){
  OPS_UI.railOpen = !!open;
  opsRailSync();
}

/* ========== 2. ВОРОНКА МЕНЕДЖЕРА ========== */
function opsMonthKey(d){ return d.getFullYear() + "-" + opsP2(d.getMonth() + 1); }
function opsPeriodKey(){
  var n = new Date();
  if (OPS.period === "prev") n = new Date(n.getFullYear(), n.getMonth() - 1, 1);
  return opsMonthKey(n);
}
function opsPeriodTitle(key){ return OPS_MONTHS[+key.slice(5) - 1] + " " + key.slice(0, 4); }
function opsTabs(key){
  var y = +key.slice(0, 4), m = +key.slice(5), now = new Date();
  var last = new Date(y, m, 0).getDate();
  if (y > now.getFullYear() || (y === now.getFullYear() && m > now.getMonth() + 1)) last = 0;
  else if (y === now.getFullYear() && m === now.getMonth() + 1) last = now.getDate();
  var out = [];
  for (var d = 1; d <= last; d++) out.push(opsP2(d) + "." + opsP2(m));
  return out;
}
var OPS_CB_N = 0;
function opsFetch(fileId, sheet){
  return new Promise(function(resolve){
    var done = false;
    function finish(v){ if (done) return; done = true; cleanup(); resolve(v); }
    var cb = "opsCb_" + String(fileId).slice(0, 5).replace(/\W/g, "_") + "_" + sheet.replace(/\W/g, "_") + "_" + (++OPS_CB_N);
    var s = document.createElement("script");
    var timer = setTimeout(function(){ finish(null); }, 15000);
    function cleanup(){ clearTimeout(timer); try { delete window[cb]; } catch (e) { window[cb] = undefined; } if (s.parentNode) s.parentNode.removeChild(s); }
    window[cb] = function(res){
      try {
        if (!res || res.status === "error" || !res.table) finish(null);
        else finish(res);
      } catch (e) { finish(null); }
    };
    s.onerror = function(){ finish(null); };
    try {
      s.src = "https://docs.google.com/spreadsheets/d/" + fileId + "/gviz/tq?tqx=out:json;responseHandler:" + cb + "&sheet=" + encodeURIComponent(sheet) + "&t=" + Date.now();
      document.head.appendChild(s);
    } catch (e) { finish(null); }
  });
}
function opsCleanName(s){
  /* в имени клиента иногда набран телефон — никогда не показываем цифры */
  var x = String(s || "").replace(/(№\s*)?тел\.?:?/gi, " ").replace(/\+?\d[\d\s()\-.]{3,}\d/g, " ").replace(/\d+/g, " ").replace(/[,;:]+\s*$/g, "").replace(/\s+/g, " ").trim();
  return x || "Без имени";
}
function opsHash(s){ var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function opsCell(c, i){ var x = (c && c[i]) || {}; if (x.f != null && x.f !== "") return String(x.f); return x.v == null ? "" : String(x.v); }
function opsFlag(c, i){ var x = (c && c[i]) || {}; return (x.v === 1 || x.v === "1") ? 1 : 0; }
function opsRows(res, tab, year){
  var rows = ((res || {}).table || {}).rows || [], out = [], seen = {};
  var pref = tab + "." + year;
  rows.forEach(function(row){
    var c = row && row.c || [];
    var when = opsCell(c, 0);
    if (when.indexOf(pref) !== 0) return; // чужой лист (gviz подставляет первый лист, если вкладки нет)
    var who = String(opsCell(c, 3)).trim().split(/\s+/)[0];
    if (!who) return;
    var ph = String(opsCell(c, 2)).replace(/\D/g, "").slice(-10);
    var client = String(opsCell(c, 1)).trim();
    var r = {
      d: when.slice(0, 10), t: when.slice(11, 16), who: who, client: client, pk: ph.length >= 7 ? opsHash(ph) : "",
      model: String(opsCell(c, 4)).trim(),
      visit: opsFlag(c, 5), call: opsFlag(c, 6), web: opsFlag(c, 7), meet: opsFlag(c, 8), service: opsFlag(c, 9),
      td: opsFlag(c, 10), contract: opsFlag(c, 11), issue: opsFlag(c, 12), note: String(opsCell(c, 13)).trim()
    };
    var k = when + "|" + r.pk + "|" + client + "|" + who;
    if (seen[k]) return; seen[k] = 1;
    out.push(r);
  });
  return out;
}
function opsLoadMonth(key){
  var cur = key === opsMonthKey(new Date());
  var m = OPS.months[key];
  if (m && (!cur || Date.now() - m.at < 180000)) return Promise.resolve(m);
  if (OPS.loading[key]) return OPS.loading[key];
  var id = (OPS_CFG.sheets || {})[key];
  if (!id) { OPS.months[key] = { at: Date.now(), rows: [], missing: true }; return Promise.resolve(OPS.months[key]); }
  if (!cur) {
    try {
      var c = JSON.parse(localStorage.getItem("tenet-ops-m1-" + key) || "null");
      if (c && Date.now() - c.at < 86400000 && c.rows) { OPS.months[key] = c; return Promise.resolve(c); }
    } catch (e) {}
  }
  var tabs = opsTabs(key), year = key.slice(0, 4), all = [], okN = 0;
  OPS.loading[key] = (function step(i){
    if (i >= tabs.length) return Promise.resolve();
    return Promise.all(tabs.slice(i, i + 6).map(function(tb){
      return opsFetch(id, tb).then(function(res){
        if (res) okN++;
        try { return opsRows(res, tb, year); } catch (e) { return []; }
      }, function(){ return []; });
    })).then(function(parts){ parts.forEach(function(p){ all = all.concat(p); }); return step(i + 6); });
  })(0).then(function(){
    var rec = { at: Date.now(), rows: all, fail: tabs.length > 0 && okN === 0 };
    OPS.months[key] = rec; delete OPS.loading[key];
    if (!cur && !rec.fail) { try { localStorage.setItem("tenet-ops-m1-" + key, JSON.stringify(rec)); } catch (e) {} }
    return rec;
  }).catch(function(){
    var rec = { at: Date.now(), rows: [], fail: true };
    OPS.months[key] = rec; delete OPS.loading[key];
    return rec;
  });
  return OPS.loading[key];
}
function opsLoadApr(){
  if (OPS.apr !== null) return;
  OPS.apr = false;
  fetch("ops-appraisals.json?t=" + Date.now(), { cache: "no-store" }).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
    OPS.apr = j || { months: {} };
    if (view === "funnel") render();
  }).catch(function(){ OPS.apr = { months: {} }; });
}
function opsAgg(rows){
  var by = {};
  rows.forEach(function(r){
    var k = opsNorm(r.who);
    var p = by[k] || (by[k] = { name: r.who, key: k, traffic: 0, vis: 0, td: 0, contract: 0, issue: 0 });
    if (r.visit || r.call || r.web) p.traffic++;
    p.vis += r.visit + r.meet; p.td += r.td; p.contract += r.contract; p.issue += r.issue;
  });
  return by;
}
function opsZero(name){ return { name: name, key: opsNorm(name), traffic: 0, vis: 0, td: 0, contract: 0, issue: 0 }; }
var OPS_LINKS = [["Трафик → Визит", "traffic", "vis", "Т→В"], ["Визит → ТД", "vis", "td", "В→ТД"], ["ТД → Контракт", "td", "contract", "ТД→К"], ["Контракт → Выдача", "contract", "issue", "К→Выд"]];
function opsConv(p, l){ return p[l[1]] ? p[l[2]] / p[l[1]] : null; }
function opsPct(v){ if (v == null) return "–"; var x = Math.round(v * 100); return x + "%"; }
function opsWeak(p, dept){
  var best = null;
  OPS_LINKS.forEach(function(l){
    if (p[l[1]] < OPS_CFG.funnel.minBase) return;
    var a = opsConv(p, l), b = opsConv(dept, l);
    if (a == null || !b) return;
    var r = a / b;
    if (r < OPS_CFG.funnel.weakRatio && (!best || r < best.r)) best = { r: r, l: l, a: a, b: b };
  });
  return best;
}
function opsCls(p, dept, l){
  if (p[l[1]] < OPS_CFG.funnel.minBase) return "";
  var a = opsConv(p, l), b = opsConv(dept, l);
  if (a == null || !b) return "";
  var r = a / b;
  return r < OPS_CFG.funnel.weakRatio ? "ops-bad" : (r >= 1.15 ? "ops-good" : "");
}
/* клиенты «Без движения»: по всем загруженным месяцам, без номеров телефонов */
function opsIdle(){
  var rows = [], now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  Object.keys(OPS.months).forEach(function(k){ rows = rows.concat((OPS.months[k] || {}).rows || []); });
  var by = {};
  rows.forEach(function(r){
    var id = r.pk || opsNorm(r.client);
    if (!id) return;
    var k = opsNorm(r.who) + "|" + id;
    var g = by[k] || (by[k] = { who: r.who, wk: opsNorm(r.who), client: r.client, model: "", last: 0, stage: 0, contract: 0, allService: true, note: "" });
    var m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(r.d);
    var ts = m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : 0;
    if (ts >= g.last) { g.last = ts; if (r.model) g.model = r.model; if (r.note) g.note = r.note; if (r.client) g.client = r.client; }
    if (r.contract || r.issue) g.contract = 1;
    if (!r.service) g.allService = false;
    var st = r.td ? 4 : (r.visit || r.meet ? 3 : (r.call ? 2 : (r.web ? 1 : 0)));
    if (st > g.stage) g.stage = st;
  });
  var out = [];
  Object.keys(by).forEach(function(k){
    var g = by[k];
    if (g.contract || g.allService || !g.last || g.stage < (OPS_CFG.funnel.idleMinStage || 0)) return;
    var days = Math.round((t0 - g.last) / 86400000);
    if (days < OPS_CFG.funnel.idleDays || days > OPS_CFG.funnel.idleMaxDays) return;
    g.days = days; out.push(g);
  });
  out.sort(function(a, b){ return b.stage - a.stage || a.days - b.days; });
  return out;
}
function opsIdleTable(list, limit){
  if (!list.length) return "<p class=\"ops-note\">Клиентов без движения (" + OPS_CFG.funnel.idleDays + "+ дн.) нет.</p>";
  var rows = list.slice(0, limit).map(function(g){
    return "<tr><td>" + opsEsc(opsCleanName(g.client)) + "</td><td>" + opsEsc(g.model || "–") + "</td><td>" + OPS_STAGE_NAME[g.stage] + "</td><td>" + g.days + " дн.</td><td>" + opsEsc(g.note || "") + "</td></tr>";
  }).join("");
  return "<div class=\"ops-wrap\"><table class=\"ops-table ops-idle\"><thead><tr><th>Клиент</th><th>Интерес</th><th>Дошёл до</th><th>Без движения</th><th>Источник</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
    (list.length > limit ? "<p class=\"ops-note\">И ещё " + (list.length - limit) + " клиентов.</p>" : "");
}
function opsDetail(p, dept, key, idle, apr){
  var a = apr && apr.months && apr.months[key] ? apr.months[key][p.name] : null;
  var tiles = [["Трафик", p.traffic], ["Визит", p.vis], ["ТД", p.td], ["Оценка", a == null ? "–" : a], ["Контракт", p.contract], ["Выдача", p.issue]]
    .map(function(x){ return "<div class=\"ops-tile\"><span>" + x[0] + "</span><b>" + x[1] + "</b></div>"; }).join("");
  var conv = OPS_LINKS.map(function(l){
    return "<div class=\"" + opsCls(p, dept, l) + "\">" + l[0] + "<b>" + opsPct(opsConv(p, l)) + "</b>отдел: " + opsPct(opsConv(dept, l)) + "</div>";
  }).join("");
  var w = opsWeak(p, dept);
  var weak = w ? "<p class=\"ops-weak\">Слабое звено: " + w.l[0] + " — " + opsPct(w.a) + " против " + opsPct(w.b) + " по отделу.</p>"
    : "<p class=\"ops-weak ok\">" + (p.traffic < OPS_CFG.funnel.minBase ? "Данных пока мало для вывода о слабом звене." : "Ниже отдела ни одно звено не проседает.") + "</p>";
  var mine = idle.filter(function(g){ return g.wk === p.key; });
  return "<section class=\"card ops-card\"><h2>" + opsEsc(p.name) + " · " + opsPeriodTitle(key) + "</h2><div class=\"ops-tiles\">" + tiles + "</div><div class=\"ops-conv\">" + conv + "</div>" + weak + "</section>" +
    "<section class=\"card ops-card\"><h2>Без движения: " + mine.length + "</h2><p class=\"ops-note\">Клиенты без контракта (дошли минимум до «" + OPS_STAGE_NAME[OPS_CFG.funnel.idleMinStage || 0] + "»), по которым " + OPS_CFG.funnel.idleDays + "+ дн. нет новых действий (глубина — " + OPS_CFG.funnel.idleMaxDays + " дн.). Номера телефонов не показываются.</p>" + opsIdleTable(mine, 40) + "</section>";
}
function opsViewFunnel(){
  var g = opsAuthGuard(); if (g) return g;
  if (!canSeeBeta()) return opsNoAccess("Воронка менеджера", "TENET · Продажи");
  opsEnsureCss();
  opsLoadApr();
  var key = opsPeriodKey(), curKey = opsMonthKey(new Date());
  var prevD = new Date(); prevD.setDate(1); prevD.setMonth(prevD.getMonth() - 1);
  var prevKey = opsMonthKey(prevD);
  var need = [key]; if (need.indexOf(curKey) < 0) need.push(curKey); if (need.indexOf(prevKey) < 0) need.push(prevKey);
  var pending = need.filter(function(k){ var m = OPS.months[k]; return !m || (k === curKey && Date.now() - m.at >= 180000); });
  if (pending.length) {
    Promise.all(need.map(opsLoadMonth)).then(function(){ if (view === "funnel") render(); });
  }
  var head = opsHead("Воронка менеджера", "TENET · Продажи");
  if (opsFrep() && key === "2026-12") {
    var fd = opsFrepDept();
    var rbar = "<p class=\"ops-asof ops-asof-big\">Воронка: " + opsEsc(opsFrepAsOf()) + "</p><div class=\"ops-bar\">" + opsChip("period", "cur", "Этот месяц · " + OPS_MONTHS[+curKey.slice(5) - 1], OPS.period === "cur") + opsChip("period", "prev", "Прошлый · " + OPS_MONTHS[+prevKey.slice(5) - 1], OPS.period === "prev") + "</div>" + opsFrepTabs();
    var rbody = "<section class=\"card ops-card\"><h2>" + opsEsc(fd.label) + " · " + opsEsc(opsFrep().periodLabel) + "</h2>" + opsFrepTiles(fd) + opsFrepTable(fd) +
      opsFrepLinks() + opsFrepSecondary(fd) +
      "<p class=\"ops-note\">Источник: отчёт воронки бота воронки за " + opsEsc(opsFrep().periodLabel) + ".2026, только ОП T (ОП T+ пока не ведём). Обращения = визиты + звонки + интернет. Конверсия = выдачи / обращения. Общие визиты = первичные + после звонка + после интернета. Тест-драйвы считаются от общих визитов. «Остальные» — записи менеджеров вне состава отдела, отнесённые к отделу по модели." + (fd.planIssue ? " План декабря предварительный: выдачи отдела " + fd.planIssue + (fd.planTd ? ", тест-драйвы " + fd.planTd + " шт. на менеджера (в ячейке «ТД» — факт / план)" : "") + "." : "") + "</p></section>";
    return "<div class=\"ops\">" + head + rbar + rbody + "</div>";
  }
  var asofFull = opsDataAsOf(OPS.months[key]);
  var bar = (asofFull ? "<p class=\"ops-asof ops-asof-big\">Воронка: " + opsEsc(asofFull) + "</p>" : "") + "<div class=\"ops-bar\">" + opsChip("period", "cur", "Этот месяц · " + OPS_MONTHS[+curKey.slice(5) - 1], OPS.period === "cur") + opsChip("period", "prev", "Прошлый · " + OPS_MONTHS[+prevKey.slice(5) - 1], OPS.period === "prev") + "</div>";
  var m = OPS.months[key];
  if (!m) return "<div class=\"ops\">" + head + bar + "<p class=\"ops-note\">Загружаю таблицы трафика…</p></div>";
  if (m.missing || m.fail) return "<div class=\"ops\">" + head + bar + "<div class=\"card ops-card\"><p>нет данных</p></div></div>";
  var by = opsAgg(m.rows), roster = opsRoster();
  var deptNames = roster.map(opsNorm);
  var dept = opsZero("Отдел");
  Object.keys(by).forEach(function(k){ if (!deptNames.length || deptNames.indexOf(k) >= 0) ["traffic", "vis", "td", "contract", "issue"].forEach(function(f){ dept[f] += by[k][f]; }); });
  var idle = opsIdle();
  var apr = OPS.apr && OPS.apr.months ? OPS.apr : null;
  var aprNote = apr ? "Оценки CM.Expert — снимок " + opsEsc(OPS.apr.updated || "") + "." : "";
  var me = opsMe(), rop = canSeeBeta();
  var body = "";
  if (!rop) {
    var mine = by[me] || (deptNames.indexOf(me) >= 0 ? opsZero(me) : null);
    if (!mine) body = "<div class=\"card ops-card\"><p>За " + opsPeriodTitle(key) + " в таблицах трафика нет строк на вашу фамилию.</p></div>";
    else {
      if (!mine.name || mine.name === me) mine.name = (state.display || me).split(/\s+/)[0];
      body = opsDetail(mine, dept, key, idle, apr);
    }
  } else {
    var teamBar = "<div class=\"ops-bar\">" + opsChip("team", "all", "Весь отдел", OPS.team === "all") + opsChip("team", "tenet", "TENET", OPS.team === "tenet") + opsChip("team", "plus", "TENET+", OPS.team === "plus") + "</div>";
    var names = opsTeamNames(OPS.team);
    var head2 = "<tr><th>Менеджер</th><th>Трафик</th><th>Визит</th><th>ТД</th><th>Оценки</th><th>Контр.</th><th>Выдача</th>" + OPS_LINKS.map(function(l){ return "<th>" + l[3] + "</th>"; }).join("") + "<th>Без движ.</th><th>Слабое звено</th></tr>";
    var trs = names.map(function(n){
      var p = by[opsNorm(n)] || opsZero(n); p.name = n;
      var a = apr && apr.months[key] ? apr.months[key][n] : null;
      var w = opsWeak(p, dept);
      var ic = idle.filter(function(x){ return x.wk === p.key; });
      return "<tr class=\"ops-row" + (OPS.who === p.key ? " on" : "") + "\" data-ops-who=\"" + opsEsc(p.key) + "\"><td>" + opsEsc(n) + "</td><td>" + p.traffic + "</td><td>" + p.vis + "</td><td>" + p.td + "</td><td>" + (a == null ? "–" : a) + "</td><td>" + p.contract + "</td><td>" + p.issue + "</td>" +
        OPS_LINKS.map(function(l){ return "<td class=\"" + opsCls(p, dept, l) + "\">" + opsPct(opsConv(p, l)) + "</td>"; }).join("") +
        "<td>" + ic.length + "</td><td>" + (w ? opsEsc(w.l[3]) : "–") + "</td></tr>";
    }).join("");
    var tot = "<tr class=\"ops-tot\"><td>Отдел</td><td>" + dept.traffic + "</td><td>" + dept.vis + "</td><td>" + dept.td + "</td><td></td><td>" + dept.contract + "</td><td>" + dept.issue + "</td>" + OPS_LINKS.map(function(l){ return "<td>" + opsPct(opsConv(dept, l)) + "</td>"; }).join("") + "<td>" + idle.length + "</td><td></td></tr>";
    body = "<section class=\"card ops-card\"><h2>Все менеджеры · " + opsPeriodTitle(key) + "</h2>" + teamBar +
      "<div class=\"ops-wrap\"><table class=\"ops-table\"><thead>" + head2 + "</thead><tbody>" + trs + tot + "</tbody></table></div>" +
      "<p class=\"ops-note\">Красным — звено ниже отдела (порог " + Math.round(OPS_CFG.funnel.weakRatio * 100) + "% от конверсии отдела, база от " + OPS_CFG.funnel.minBase + "). Нажмите на менеджера — откроется его воронка и список «Без движения». " + aprNote + "</p></section>";
    var sel = OPS.who ? (by[OPS.who] || opsZero(OPS.who)) : null;
    if (sel) { var nm = names.filter(function(n){ return opsNorm(n) === OPS.who; })[0]; if (nm) sel.name = nm; body += opsDetail(sel, dept, key, idle, apr); }
  }
  var loaded = "<p class=\"ops-note\">Источник: Google-таблица ежедневного трафика. Загружено " + opsFmtSam(m.at) + " (Самара). Конверсии считаются по суммам за период, как в Leaderboard." + (OPS.months[prevKey] ? "" : " Прошлый месяц догружается…") + "</p>";
  return "<div class=\"ops\">" + head + bar + body + loaded + "</div>";
}

/* ========== 3. МОЙ БОНУС (ступени без сумм) ========== */
function opsTierOf(pct){
  var t = OPS_CFG.bonus.tiers, idx = 0;
  for (var i = 0; i < t.length; i++) if (pct + 1e-9 >= t[i].from) idx = i;
  return idx;
}
function opsNeed(plan, n, fromPct){
  var k = Math.ceil(plan * fromPct / 100 - 1e-9);
  return Math.max(0, k - n);
}
function opsBonusCard(name, n, plan){
  var t = OPS_CFG.bonus.tiers, pct = plan ? n * 100 / plan : 0, idx = opsTierOf(pct);
  var next = t[idx + 1];
  var msg = next ? "До ступени «" + opsEsc(next.label) + "» нужно ещё <b>" + opsNeed(plan, n, next.from) + "</b> (всего " + Math.ceil(plan * next.from / 100 - 1e-9) + ")." : "Верхняя ступень по личному плану достигнута.";
  var tiers = t.map(function(x, i){ return "<span class=\"ops-tier" + (i === idx ? " on" : "") + "\">" + opsEsc(x.label) + "</span>"; }).join("");
  return "<div class=\"ops-tiles\"><div class=\"ops-tile\"><span>Выдачи</span><b>" + n + "</b></div><div class=\"ops-tile\"><span>Личный план</span><b>" + plan + "</b></div><div class=\"ops-tile\"><span>Выполнение</span><b>" + Math.round(pct) + "%</b></div></div>" +
    "<div class=\"ops-prog\"><i style=\"width:" + Math.min(100, Math.round(pct)) + "%\"></i></div><div class=\"ops-tiers\">" + tiers + "</div><p>" + msg + "</p>";
}
function opsRatesTable(key){
  var kc = opsKeyActive(key) ? opsKeyCfg() : null, T = OPS_CFG.bonus.tiers;
  if (!opsHasRates()) return "";
  return "<div class=\"ops-wrap\" style=\"margin-top:10px\"><table class=\"ops-table\"><thead><tr><th>Ступень (выполнение личного плана)</th>" + (kc ? "<th>Ключевая " + opsEsc(kc.model) + " &lt; 100%</th><th>Ключевая " + opsEsc(kc.model) + " ≥ 100%</th>" : "<th>Ставка за авто</th>") + "</tr></thead><tbody>" +
    T.map(function(x, i){ return "<tr><td>" + (i + 1) + ". " + opsEsc(x.label) + "</td><td>" + (opsTierRate2(i, false) != null ? opsNum(opsTierRate2(i, false)) : "—") + "</td>" + (kc ? "<td>" + (opsTierRate2(i, true) != null ? opsNum(opsTierRate2(i, true)) : "—") + "</td>" : "") + "</tr>"; }).join("") +
    "</tbody></table></div>" + (kc ? "<p class=\"ops-note\">Ключевая модель " + opsEsc(kc.model) + ": план " + kc.plan + " шт. за месяц на менеджера.</p>" : "");
}
function opsViewBonus(){
  var g = opsAuthGuard(); if (g) return g;
  if (!opsBonusVisible()) return opsNoAccess("Мой бонус", "TENET · Ступени");
  opsEnsureCss();
  var head = opsHead("Мой бонус", "TENET · Ступени");
  var key = opsMonthKey(new Date()), cur = key;
  if (OPS.period === "prev") { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); key = opsMonthKey(d); }
  var m = OPS.months[key];
  if (!m) { opsLoadMonth(key).then(function(){ if (view === "bonus") render(); }); }
  var bar = "<div class=\"ops-bar\">" + opsChip("period", "cur", "Этот месяц", OPS.period === "cur") + opsChip("period", "prev", "Прошлый месяц", OPS.period === "prev") + "</div>";
  var warn = "";
  var topNote = opsBonusTopNote(key);
  if (!m) return "<div class=\"ops\">" + head + warn + bar + topNote + "<p class=\"ops-note\">Загружаю таблицы трафика…</p></div>";
  if (m.missing || m.fail) return "<div class=\"ops\">" + head + warn + bar + topNote + "<div class=\"card ops-card\"><p>нет данных</p></div></div>";
  var metric = OPS_CFG.bonus.metric === "contract" ? "contract" : "issue";
  var mName = metric === "contract" ? "контракты" : "выдачи";
  var by = opsBonusAgg(m, key), roster = opsRoster();
  var planOf = function(n){
    var o = OPS_CFG.bonus.personalPlanOverride || {};
    if (n && o[n] != null && o[n] !== "") return +o[n] || 0;
    try { if (typeof BOARD_PLAN === "number") return BOARD_PLAN; } catch (e) {}
    return +(OPS_CFG.bonus.personalPlan) || 10;
  };
  var teamPlanOf = function(){
    try { if (typeof BOARD_PLAN_TEAM === "number") return BOARD_PLAN_TEAM; } catch (e) {}
    return +(OPS_CFG.bonus.teamPlan) || 70;
  };
  var teamN = opsBonusTeamIssues(by, roster, metric, key);
  var tp = teamPlanOf(), tpct = tp ? Math.round(teamN * 100 / tp) : 0;
  var team = "<section class=\"card ops-card\"><h2>План отдела · " + opsPeriodTitle(key) + "</h2><div class=\"ops-tiles\"><div class=\"ops-tile\"><span>" + mName + " отдела</span><b>" + teamN + " / " + tp + "</b></div><div class=\"ops-tile\"><span>Выполнение</span><b>" + tpct + "%</b></div><div class=\"ops-tile\"><span>До 100% плана</span><b>" + Math.max(0, tp - teamN) + "</b></div></div></section>";
  var kc = opsKeyActive(key) ? opsKeyCfg() : null;
  var groups = opsTierGroups(m, key, by, roster, metric, planOf);
  var body = "<section class=\"card ops-card\"><h2>Ступени менеджеров · бонус к ЗП</h2>" + opsLadder(planOf(""), -1, false, !!kc, groups) +
    (kc ? "<p class=\"ops-note\">Ключевая модель " + opsEsc(kc.model) + ": план " + kc.plan + " шт. за месяц на менеджера.</p>" : "") + "</section>";
  var foot = opsBonusFootNote(key, mName);
  return "<div class=\"ops\">" + head + warn + bar + topNote + team + body + foot + "</div>";
}

/* ---------- обработчики ---------- */
if (!window.__opsBound) {
  window.__opsBound = true;
  document.addEventListener("click", function(ev){
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-ops-period],[data-ops-team],[data-ops-who],[data-ops-range]") : null;
    if (!t) return;
    if (t.hasAttribute("data-ops-period")) OPS.period = t.getAttribute("data-ops-period");
    else if (t.hasAttribute("data-ops-team")) { OPS.team = t.getAttribute("data-ops-team"); OPS.who = ""; }
    else if (t.hasAttribute("data-ops-who")) { var w = t.getAttribute("data-ops-who"); OPS.who = OPS.who === w ? "" : w; }
    else if (t.hasAttribute("data-ops-range")) OPS.newsRange = +t.getAttribute("data-ops-range") || 1;
    if (typeof render === "function") render();
  });
}
if (!window.__opsUiBound) {
  window.__opsUiBound = true;
  document.addEventListener("click", function(ev){
    var lo = ev.target && ev.target.closest ? ev.target.closest("[data-ops-logout]") : null;
    if (lo) {
      try {
        if (typeof persistRun === "function") persistRun(true);
        if (typeof stopTick === "function") stopTick();
        state.surname = ""; state.display = ""; state.authed = false; state.rop = false; save();
        view = "login"; paper = []; mode = "exam"; done = false; render();
      } catch (e) {}
      return;
    }
    var tb = ev.target && ev.target.closest ? ev.target.closest("[data-ops-tab]") : null;
    if (tb) {
      var tid = tb.getAttribute("data-ops-tab");
      if (tid === "more") { opsRailSet(!OPS_UI.railOpen); return; }
      if (OPS_UI.railOpen) opsRailSet(false);
      try { if (typeof goSection === "function") goSection(tid); } catch (e) {}
      opsTabBarSync(true);
      return;
    }
    if (ev.target && ev.target.closest && ev.target.closest(".ops-fpdf a")) return;
    var fd = ev.target && ev.target.closest ? ev.target.closest("[data-ops-fdept]") : null;
    if (fd) { OPS.fdept = fd.getAttribute("data-ops-fdept") === "plus" ? "plus" : "t"; try { if (typeof render === "function") render(); } catch (e) {} ev.stopPropagation(); return; }
    var el = ev.target && ev.target.closest ? ev.target.closest("[data-ops-nf],[data-ops-rail]") : null;
    if (!el) {
      var ps = ev.target && ev.target.closest ? ev.target.closest("#opsDash [data-go]") : null;
      if (ps) { try { if (typeof goSection === "function") goSection(ps.getAttribute("data-go")); } catch (e) {} return; }
    }
    if (el && el.hasAttribute("data-ops-nf")) { OPS_UI.newsFilter = el.getAttribute("data-ops-nf") || "all"; opsPaintNews(); ev.stopPropagation(); return; }
    if (el && el.hasAttribute("data-ops-rail")) { opsRailSet(!OPS_UI.railOpen); return; }
    var rail = document.getElementById("opsRail");
    var go = ev.target && ev.target.closest ? ev.target.closest("#opsRail [data-go]") : null;
    if (go) {
      /* кнопки меню создаются позже bind(), поэтому переход делаем сами */
      /* pt401u: значок раздела кликабелен и на свёрнутой полосе — переход сразу; открытая полоса закрывается, как раньше */
      try { if (typeof goSection === "function") goSection(go.getAttribute("data-go")); } catch (e) {}
      if (OPS_UI.railOpen) opsRailSet(false);
      return;
    }
    if (!OPS_UI.railOpen) return;
    if (rail && rail.contains(ev.target)) return;
    opsRailSet(false);
  });
  document.addEventListener("keydown", function(ev){ if (ev.key === "Escape" && OPS_UI.railOpen) opsRailSet(false); });
}
window.opsViewNews = opsViewNews; window.opsViewFunnel = opsViewFunnel; window.opsViewBonus = opsViewBonus;
opsLoadCfg();
opsWatchHub();
