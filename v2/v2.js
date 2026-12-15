/* v2.js — новая версия сайта: доступ только РОП и мелкие улучшения доступности.
   Логику, данные и расчёты не трогает. */
(function(){
  function cur(){
    try{ if(typeof state !== "undefined" && state) return state; }catch(e){}
    try{ return JSON.parse(localStorage.getItem("tenet-academy-v3") || "null"); }catch(e){ return null; }
  }
  /* null — не вошёл (показываем обычный вход), true — РОП, false — другой сотрудник */
  function ropState(){
    var s = cur();
    if(!s || !s.authed || !s.surname) return null;
    var blob = String((s.surname||"") + " " + (s.display||"")).toLowerCase().replace(/ё/g,"е");
    return blob.indexOf("леонтьев") >= 0;
  }
  function gate(){ if(ropState() === false) location.replace("/"); }
  gate();
  setInterval(gate, 1000);

  /* Доступность: подписи у иконочных кнопок боковой/нижней панели, текущий раздел, live-регион */
  function a11y(){
    try{
      document.querySelectorAll("#opsRail .ops-rail-item, #opsRail .ops-rail-toggle").forEach(function(b){
        var l = b.querySelector(".ops-rail-label");
        var t = l ? l.textContent.trim() : "";
        if(t && !b.getAttribute("aria-label")) b.setAttribute("aria-label", t);
        if(b.classList.contains("on")) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
        b.querySelectorAll("svg").forEach(function(s){ s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false"); });
      });
      var rail = document.getElementById("opsRail");
      if(rail && !rail.getAttribute("aria-label")) { rail.setAttribute("role", "navigation"); rail.setAttribute("aria-label", "Разделы"); }
      var app = document.getElementById("app");
      if(app && !app.hasAttribute("tabindex")) app.setAttribute("tabindex", "-1");
      document.querySelectorAll("img:not([alt])").forEach(function(i){ i.setAttribute("alt", ""); });
      document.querySelectorAll("img:not([loading])").forEach(function(i){
        var r = i.getBoundingClientRect(); if(r.top > innerHeight * 1.5) i.setAttribute("loading", "lazy");
      });
      document.querySelectorAll("#app table").forEach(function(tb){
        if(tb.closest(".ops-prio-body")) return;
        var par = tb.parentElement; if(!par) return;
        if(tb.classList.contains("v2-wide")) return;
        var app = document.getElementById("app");
        var lim = app ? app.getBoundingClientRect().right : innerWidth;
        if(tb.scrollWidth > par.clientWidth + 4 || tb.getBoundingClientRect().right > lim + 2) tb.classList.add("v2-wide");
      });
      var pin = document.getElementById("loginPin"); if(pin){ pin.setAttribute("spellcheck", "false"); }
      var sn = document.getElementById("surname"); if(sn){ sn.setAttribute("spellcheck", "false"); sn.setAttribute("autocapitalize", "words"); }
    }catch(e){}
  }
  var t = 0;
  function sched(){ if(t) return; t = setTimeout(function(){ t = 0; a11y(); }, 120); }
  a11y();
  try{ new MutationObserver(sched).observe(document.body, {childList:true, subtree:true}); }catch(e){}
  /* Цвет системной панели браузера под фон новой версии */
  try{ var m = document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute("content", "#f5f3ee"); }catch(e){}
  document.documentElement.classList.add("v2");
})();
