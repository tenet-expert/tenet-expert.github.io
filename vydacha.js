/* Чек-лист выдачи · бланк выдачи нового автомобиля (TENET / TENET+). Отдельный view "vydacha", не путать с "issue" (график выдач). */
var VD_KEY = "tenet-vydacha-v1";
var VD_LOG = "tenet-vydacha-log";
var VD_LOGO_L = "brand/tenet-logo.svg?v=1";
var VD_LOGO_R = "brand/tenet-plus-logo.svg?v=1";
var VD_SECTIONS = [
  { title: "СОСТОЯНИЕ АВТОМОБИЛЯ:", items: [
    ["car_clean", "Чистый кузов и салон"],
    ["car_polish", "Произведена полировка"],
    ["car_fuel", "Заправлено топливо"],
    ["car_akb", "Заряжен АКБ"],
    ["car_equip", "Установлено доп. оборудование"],
    ["car_diag", "Произведена предпродажная диагностика техником/мастером"]
  ]},
  { title: "СТАНДАРТЫ ДЦ:", items: [
    ["dc_max", "Скрин расчета цены в РОПу в чат MAX"],
    ["dc_service", "Знакомство с сервисным консультантом"],
    ["dc_card", "Бонусная карта Вип Авто"],
    ["dc_yandex", "Отзыв на Яндекс / 2GIS"],
    ["dc_avito", "Отзыв на АВИТО"],
    ["dc_friend", "Рассказать о программе «Пригласи друга» (5 000 руб)"],
    ["dc_video", "Видеосъемка а/м в зоне выдачи (круговой обзор + салон)"],
    ["dc_photo", "+фото, если нет в папке"]
  ]}
];
var VD_CSS = [
  ".vd{max-width:720px;margin:0 auto}",
  ".vd-sheet{background:#fff;border:1px solid #eadfcf;border-radius:18px;padding:14px 14px 16px;box-shadow:0 6px 20px rgba(17,17,20,.04)}",
  ".vd-logos{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 2px 10px;border-bottom:2px solid #3e3a39}",
  ".vd-logos img{display:block;height:12px;width:auto;max-width:46%}",
  ".vd-logos img.vd-plus{height:14px}",
  ".vd-title{margin:14px 0 12px!important;text-align:center;font:800 14px/1.25 Inter,Arial,sans-serif;letter-spacing:.02em;color:#1c1a17}",
  ".vd-fields{display:grid;gap:8px}",
  ".vd-f{display:block;font:700 12px/1.2 Inter,Arial,sans-serif;color:#1c1a17}",
  ".vd-f small{font-size:10px;font-weight:700}",
  ".vd-f input{display:block;width:100%;box-sizing:border-box;margin-top:4px;min-height:40px;border:1px solid #eadfcf;border-radius:10px;padding:8px 10px;font:500 14px/1.2 Inter,Arial,sans-serif;background:#fbf7f0;color:#1c1a17}",
  ".vd-row2{display:grid;grid-template-columns:1fr 112px;gap:8px}",
  ".vd-sec{margin-top:16px}",
  ".vd-sec h2{font-size:13px!important;margin:0 0 6px;font:800 13px/1.2 Inter,Arial,sans-serif;letter-spacing:.03em;color:#1c1a17}",
  ".vd-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 2px;border-top:1px solid #f1e8da;font:700 13px/1.3 Inter,Arial,sans-serif;color:#1c1a17;cursor:pointer;-webkit-tap-highlight-color:transparent}",
  ".vd-item input{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}",
  ".vd-box{flex:none;width:24px;height:24px;border-radius:5px;border:1.5px solid #cfc6ba;background:#fff;display:inline-flex;align-items:center;justify-content:center;font:800 16px/1 Inter,Arial,sans-serif;color:transparent}",
  ".vd-item.on .vd-box{background:#e8f5e9;border-color:#1b5e20;color:#145a1f}",
  ".vd-sign{margin-top:18px}",
  ".vd-sign b{display:block;font:800 13px/1.2 Inter,Arial,sans-serif;color:#1c1a17;margin-bottom:6px}",
  ".vd-pad{display:block;width:100%;height:110px;border:1px dashed #d9cbb6;border-radius:12px;background:#fbf7f0;touch-action:none}",
  ".vd-pad-row{display:flex;justify-content:flex-end;margin-top:4px}",
  ".vd-pad-row button{border:0;background:none;color:#8a7d6e;font:600 12px Inter,Arial,sans-serif;padding:6px 4px;cursor:pointer}",
  ".vd-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0 0}",
  ".vd-prog{flex:1 1 100%;height:10px;background:#efe6d8;border-radius:99px;overflow:hidden;position:relative}",
  ".vd-prog i{display:block;height:100%;background:#1b5e20;border-radius:99px}",
  ".vd-count{font:700 12px Inter,Arial,sans-serif;color:#6d6458}",
  ".vd-bar .btn{flex:1;min-height:44px}",
  ".vd-msg{min-height:16px;margin:6px 2px 0;font:600 12px Inter,Arial,sans-serif;color:#1b5e20}",
  ".vd-log{margin-top:14px;background:#f3eee4;border:1px dashed #d9cbb6;border-radius:16px;padding:10px 12px}",
  ".vd-log h3{margin:0 0 6px;font:800 12px/1 Inter,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8a7d6e}",
  ".vd-log button{display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;border:0;border-top:1px solid #eadfcf;background:none;padding:8px 0;font:600 12px/1.3 Inter,Arial,sans-serif;color:#1c1a17;cursor:pointer}",
  ".vd-log button span{color:#8a7d6e;white-space:nowrap}",
  ".hub-card[data-go=\"vydacha\"]::before{background:url(\"brand/tenet-logo.svg?v=1\") left 10% center/38% auto no-repeat,url(\"brand/tenet-plus-logo.svg?v=1\") right 10% center/36% auto no-repeat,linear-gradient(180deg,#fbf7f0,#f1e8da)!important}",
  "#vdPrintView{position:fixed;inset:0;z-index:2147483000;background:#f6f1e8;overflow:auto;-webkit-overflow-scrolling:touch}",
  "#vdPrintView .vd-pv-bar{position:sticky;top:0;display:flex;gap:8px;padding:10px;background:#f6f1e8;border-bottom:1px solid #eadfcf;z-index:1}",
  "#vdPrintView .vd-pv-bar button{flex:1;min-height:44px;border:0;border-radius:12px;font:700 14px Inter,Arial,sans-serif;cursor:pointer}",
  "#vdPrintView .vd-pv-bar .back{background:#f3eadc;color:#111}",
  "#vdPrintView .vd-pv-bar .main{background:#111;color:#fff}",
  "#vdPrintView img{display:block;width:100%;max-width:720px;margin:10px auto 24px;background:#fff;border-radius:8px;box-shadow:0 6px 20px rgba(17,17,20,.08)}",
  "@media print{@page{size:A4;margin:6mm}body.vd-printing>*:not(#vdPrintView){display:none!important}body.vd-printing #vdPrintView{position:static!important;background:#fff!important;overflow:visible!important}body.vd-printing #vdPrintView .vd-pv-bar{display:none!important}body.vd-printing #vdPrintView img{width:198mm!important;max-width:none!important;margin:0 auto!important;box-shadow:none!important;border-radius:0!important}}"
].join("\n");

function vdEsc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(m){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[m]; }); }
function vdToday(){
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function vdRuDate(iso){
  var m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3] + "." + m[2] + "." + m[1] : String(iso || "");
}
function vdLoad(){ try { var x = JSON.parse(localStorage.getItem(VD_KEY) || "{}"); return x && typeof x === "object" ? x : {}; } catch (e) { return {}; } }
function vdStore(d){ try { localStorage.setItem(VD_KEY, JSON.stringify(d || {})); } catch (e) {} }
function vdLogAll(){ try { var x = JSON.parse(localStorage.getItem(VD_LOG) || "[]"); return Array.isArray(x) ? x : []; } catch (e) { return []; } }
function vdLogWrite(list){ try { localStorage.setItem(VD_LOG, JSON.stringify((list || []).slice(0, 60))); } catch (e) {} }
function vdIds(){ var out = []; VD_SECTIONS.forEach(function(s){ s.items.forEach(function(it){ out.push(it[0]); }); }); return out; }
function vdCount(d){ var ids = vdIds(), on = 0; ids.forEach(function(k){ if (d && d[k]) on++; }); return { on: on, tot: ids.length }; }
function vdWho(){
  try { if (typeof state !== "undefined" && state && state.display) return String(state.display).replace(/\s+/g, " ").trim(); } catch (e) {}
  return "";
}
function vdEnsureCss(){
  if (document.getElementById("vdCss")) return;
  var st = document.createElement("style");
  st.id = "vdCss";
  st.textContent = VD_CSS;
  document.head.appendChild(st);
}
vdEnsureCss();

function vdItem(id, label, on){
  return '<label class="vd-item' + (on ? " on" : "") + '" data-vd-item="' + id + '"><span>' + vdEsc(label) + '</span>' +
    '<input type="checkbox" data-vd="' + id + '"' + (on ? " checked" : "") + ' /><span class="vd-box" aria-hidden="true">✓</span></label>';
}

function vydacha(){
  if (typeof needAuth === "function" && needAuth() && typeof login === "function") return login();
  vdEnsureCss();
  var d = vdLoad();
  if (!d.date) d.date = vdToday();
  if (d.manager == null) d.manager = vdWho();
  vdStore(d);
  var p = vdCount(d);
  var pct = p.tot ? Math.round(p.on * 100 / p.tot) : 0;
  var secs = VD_SECTIONS.map(function(s){
    return '<section class="vd-sec"><h2>' + vdEsc(s.title) + '</h2>' + s.items.map(function(it){ return vdItem(it[0], it[1], !!d[it[0]]); }).join("") + '</section>';
  }).join("");
  var log = vdLogAll();
  var logHtml = log.length ? '<div class="vd-log"><h3>Сохранённые</h3>' + log.slice(0, 12).map(function(r, i){
    var c = vdCount(r.data || {});
    return '<button type="button" data-vd-open="' + i + '"><b>' + vdEsc(vdRuDate(r.data && r.data.date)) + ' · ' + vdEsc((r.data && r.data.client) || "без клиента") + (r.data && r.data.vin ? " · " + vdEsc(r.data.vin) : "") + '</b><span>' + c.on + ' из ' + c.tot + '</span></button>';
  }).join("") + '</div>' : "";
  setTimeout(vdBind, 0);
  return '<div class="vd" id="vdRoot">' +
    '<div class="vd-sheet">' +
      '<div class="vd-logos"><img src="' + VD_LOGO_L + '" alt="TENET" /><img class="vd-plus" src="' + VD_LOGO_R + '" alt="TENET PLUS" /></div>' +
      '<div class="vd-title" role="heading" aria-level="1">ЧЕК-ЛИСТ ВЫДАЧИ НОВОГО АВТОМОБИЛЯ</div>' +
      '<div class="vd-fields">' +
        '<label class="vd-f">Менеджер<input data-vd="manager" autocomplete="off" value="' + vdEsc(d.manager || "") + '" /></label>' +
        '<label class="vd-f">Клиент<input data-vd="client" autocomplete="off" value="' + vdEsc(d.client || "") + '" /></label>' +
        '<div class="vd-f">Модель, VIN <small>(6 цифр)</small><div class="vd-row2">' +
          '<input data-vd="model" aria-label="Модель" autocomplete="off" placeholder="Модель" value="' + vdEsc(d.model || "") + '" />' +
          '<input data-vd="vin" aria-label="VIN (6 цифр)" autocomplete="off" inputmode="numeric" maxlength="6" placeholder="VIN" value="' + vdEsc(d.vin || "") + '" />' +
        '</div></div>' +
        '<label class="vd-f">Дата выдачи<input data-vd="date" type="date" value="' + vdEsc(d.date || "") + '" /></label>' +
      '</div>' +
      secs +
      '<div class="vd-sign"><b>Подпись менеджера</b><canvas class="vd-pad" id="vdPad"></canvas><div class="vd-pad-row"><button type="button" id="vdPadClear">Очистить подпись</button></div></div>' +
    '</div>' +
    '<div class="vd-bar">' +
      '<div class="vd-prog"><i id="vdProgBar" style="width:' + pct + '%"></i></div>' +
      '<span class="vd-count" id="vdCount">' + p.on + ' из ' + p.tot + '</span>' +
    '</div>' +
    '<div class="vd-bar">' +
      '<button type="button" class="btn ivory" id="vdPrint">Печать / PNG</button>' +
      '<button type="button" class="btn ivory" id="vdSave">Сохранить</button>' +
      '<button type="button" class="btn ghost" id="vdClear">Сброс</button>' +
    '</div>' +
    '<p class="vd-msg" id="vdMsg"></p>' +
    logHtml +
  '</div>';
}

function vdRead(){
  var d = vdLoad();
  document.querySelectorAll("#vdRoot [data-vd]").forEach(function(el){
    var k = el.getAttribute("data-vd");
    d[k] = el.type === "checkbox" ? (el.checked ? 1 : 0) : el.value;
  });
  return d;
}
function vdRefresh(){
  var d = vdRead();
  vdStore(d);
  var p = vdCount(d), pct = p.tot ? Math.round(p.on * 100 / p.tot) : 0;
  var bar = document.getElementById("vdProgBar"); if (bar) bar.style.width = pct + "%";
  var c = document.getElementById("vdCount"); if (c) c.textContent = p.on + " из " + p.tot;
  document.querySelectorAll("#vdRoot [data-vd-item]").forEach(function(l){
    var inp = l.querySelector("input"); l.classList.toggle("on", !!(inp && inp.checked));
  });
}
function vdMsg(t){ var m = document.getElementById("vdMsg"); if (m) m.textContent = t || ""; }

function vdPadSetup(){
  var cv = document.getElementById("vdPad");
  if (!cv || cv.__vd) return;
  cv.__vd = 1;
  var dpr = Math.max(1, window.devicePixelRatio || 1);
  var r = cv.getBoundingClientRect();
  cv.width = Math.round((r.width || 300) * dpr);
  cv.height = Math.round((r.height || 110) * dpr);
  var ctx = cv.getContext("2d");
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1c1a17"; ctx.lineWidth = 2.2 * dpr;
  var d = vdLoad();
  if (d.sign) { var im = new Image(); im.onload = function(){ ctx.drawImage(im, 0, 0, cv.width, cv.height); }; im.src = d.sign; }
  var drawing = false, last = null;
  function pt(e){ var b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) * dpr * (cv.width / (b.width * dpr || 1)), y: (e.clientY - b.top) * dpr * (cv.height / (b.height * dpr || 1)) }; }
  cv.addEventListener("pointerdown", function(e){ drawing = true; last = pt(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
  cv.addEventListener("pointermove", function(e){ if (!drawing) return; var q = pt(e); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(q.x, q.y); ctx.stroke(); last = q; e.preventDefault(); });
  function end(){ if (!drawing) return; drawing = false; var dd = vdRead(); dd.sign = cv.toDataURL("image/png"); vdStore(dd); }
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end); cv.addEventListener("pointerleave", end);
}

function vdBind(){
  var root = document.getElementById("vdRoot");
  if (!root || root.__vd) return;
  root.__vd = 1;
  root.addEventListener("input", vdRefresh);
  root.addEventListener("change", vdRefresh);
  vdPadSetup();
  var pc = document.getElementById("vdPadClear");
  if (pc) pc.onclick = function(){
    var cv = document.getElementById("vdPad"); if (cv) cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
    var d = vdRead(); delete d.sign; vdStore(d);
  };
  var sv = document.getElementById("vdSave");
  if (sv) sv.onclick = function(){
    var d = vdRead(); vdStore(d);
    var id = String(d.date || "") + "|" + String(d.vin || "").trim() + "|" + String(d.client || "").trim().toLowerCase();
    var list = vdLogAll().filter(function(x){ return x && x.id !== id; });
    list.unshift({ id: id, at: Date.now(), data: d });
    vdLogWrite(list);
    vdMsg("Сохранено на этом устройстве.");
    if (typeof render === "function") setTimeout(function(){ render(); vdMsg("Сохранено на этом устройстве."); }, 400);
  };
  var cl = document.getElementById("vdClear");
  if (cl) cl.onclick = function(){
    if (!confirm("Очистить бланк?")) return;
    vdStore({ date: vdToday(), manager: vdWho() });
    if (typeof render === "function") render();
  };
  var pr = document.getElementById("vdPrint");
  if (pr) pr.onclick = function(){ vdStore(vdRead()); vdPrint(vdRead()); };
  root.querySelectorAll("[data-vd-open]").forEach(function(b){
    b.onclick = function(){
      var r = vdLogAll()[Number(b.getAttribute("data-vd-open"))];
      if (!r || !r.data) return;
      vdStore(r.data);
      if (typeof render === "function") render();
      window.scrollTo(0, 0);
    };
  });
}

function vdImg(src){
  return new Promise(function(res){ var im = new Image(); im.onload = function(){ res(im); }; im.onerror = function(){ res(null); }; im.src = src; });
}
function vdFileName(d){
  var vin = String(d.vin || "").replace(/[^0-9A-Za-zА-Яа-я]/g, "");
  return "Чек-лист выдачи " + vdRuDate(d.date || vdToday()) + (vin ? " " + vin : "") + ".png";
}
function vdPrint(d){
  Promise.all([vdImg(VD_LOGO_L), vdImg(VD_LOGO_R), d.sign ? vdImg(d.sign) : Promise.resolve(null)]).then(function(imgs){
    var W = 1240, H = 1754, pad = 96;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    var ink = "#1c1a17";
    // шапка: TENET слева, TENET PLUS справа, линия
    var top = 80, lh = 34;
    if (imgs[0]) { var w0 = lh * 162 / 16 * 0.9; ctx.drawImage(imgs[0], pad, top + 2, w0, lh * 0.9); }
    if (imgs[1]) { var h1 = lh * 1.15, w1 = h1 * 1287.67 / 132.55; ctx.drawImage(imgs[1], W - pad - w1, top - 2, w1, h1); }
    ctx.fillStyle = "#3e3a39"; ctx.fillRect(pad, top + 62, W - pad * 2, 4);
    ctx.fillStyle = ink; ctx.textAlign = "center"; ctx.font = "800 34px Inter, Arial, sans-serif";
    ctx.fillText("ЧЕК-ЛИСТ ВЫДАЧИ НОВОГО АВТОМОБИЛЯ", W / 2, 232);
    ctx.textAlign = "left";
    var y = 320;
    function field(label, val, small){
      ctx.fillStyle = ink; ctx.font = "800 28px Inter, Arial, sans-serif";
      ctx.fillText(label, pad, y);
      var lw = ctx.measureText(label).width;
      if (small) { ctx.font = "800 18px Inter, Arial, sans-serif"; ctx.fillText(small, pad + lw + 8, y); lw += 8 + ctx.measureText(small).width; }
      var x0 = pad + Math.max(lw + 24, 330);
      ctx.fillStyle = "#cfc6ba"; ctx.fillRect(x0, y + 8, W - pad - x0, 2);
      ctx.fillStyle = ink; ctx.font = "500 28px Inter, Arial, sans-serif";
      ctx.fillText(String(val || ""), x0 + 8, y);
      y += 56;
    }
    field("Менеджер", d.manager);
    field("Клиент", d.client);
    field("Модель, VIN", [d.model, d.vin].filter(Boolean).join(", "), "(6 цифр)");
    field("Дата выдачи", vdRuDate(d.date));
    y += 40;
    function box(x, yy, on){
      ctx.lineWidth = 3; ctx.strokeStyle = on ? "#1b5e20" : "#3e3a39";
      ctx.fillStyle = on ? "#e8f5e9" : "#fff";
      ctx.fillRect(x, yy - 26, 32, 32); ctx.strokeRect(x, yy - 26, 32, 32);
      if (on) { ctx.strokeStyle = "#145a1f"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 7, yy - 10); ctx.lineTo(x + 14, yy - 2); ctx.lineTo(x + 27, yy - 20); ctx.stroke(); }
    }
    VD_SECTIONS.forEach(function(s){
      ctx.fillStyle = ink; ctx.font = "700 36px Inter, Arial, sans-serif";
      ctx.fillText(s.title, pad, y); y += 60;
      s.items.forEach(function(it){
        ctx.fillStyle = ink; ctx.font = "800 28px Inter, Arial, sans-serif";
        ctx.fillText(it[1], pad, y);
        box(W - pad - 32, y, !!d[it[0]]);
        y += 50;
      });
      y += 44;
    });
    y += 30;
    ctx.fillStyle = ink; ctx.font = "800 28px Inter, Arial, sans-serif";
    ctx.fillText("Подпись менеджера", pad, y);
    var sx = pad + 330;
    ctx.fillStyle = "#cfc6ba"; ctx.fillRect(sx, y + 8, 420, 2);
    if (imgs[2]) { var sh = 110, sw = sh * (imgs[2].width / (imgs[2].height || 1)); if (sw > 420) { sw = 420; sh = sw * imgs[2].height / imgs[2].width; } ctx.drawImage(imgs[2], sx, y + 6 - sh, sw, sh); }
    ctx.fillStyle = "#9a9186"; ctx.font = "500 20px Inter, Arial, sans-serif";
    ctx.fillText("TENET · TENET PLUS · Отдел продаж · Эксперт Авто Самара", pad, H - 70);
    vdPrintOpen(c.toDataURL("image/png"), d);
  });
}
function vdPrintClose(){
  var box = document.getElementById("vdPrintView");
  if (box) box.remove();
  document.body.classList.remove("vd-printing");
}
function vdPrintOpen(src, d){
  vdPrintClose();
  var box = document.createElement("div");
  box.id = "vdPrintView";
  box.innerHTML = '<div class="vd-pv-bar"><button type="button" class="back" id="vdPvBack">Назад</button><button type="button" class="main" id="vdPvPrint">Печать</button><button type="button" class="main" id="vdPvPng">PNG</button></div><img id="vdPvImg" alt="Чек-лист выдачи" />';
  document.body.appendChild(box);
  document.body.classList.add("vd-printing");
  box.querySelector("#vdPvImg").src = src;
  box.querySelector("#vdPvBack").onclick = vdPrintClose;
  box.querySelector("#vdPvPrint").onclick = function(){ try { window.print(); } catch (e) {} };
  box.querySelector("#vdPvPng").onclick = function(){
    var a = document.createElement("a"); a.href = src; a.download = vdFileName(d || {});
    document.body.appendChild(a); a.click(); a.remove();
  };
}
window.vydacha = vydacha;
