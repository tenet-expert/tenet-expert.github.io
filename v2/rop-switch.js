/* Переключатель версий сайта. На основном сайте — кнопка «Новая версия» только для РОП;
   в новой версии (/v2/) — кнопка «Старая версия». */
(function(){
  var inV2 = location.pathname.indexOf("/v2/") === 0 || location.pathname === "/v2";
  function cur(){
    try{ if(typeof state !== "undefined" && state) return state; }catch(e){}
    try{ return JSON.parse(localStorage.getItem("tenet-academy-v3") || "null"); }catch(e){ return null; }
  }
  function isRop(){
    var s = cur();
    if(!s || !s.authed || !s.surname) return false;
    var blob = String((s.surname||"") + " " + (s.display||"")).toLowerCase().replace(/ё/g,"е");
    return blob.indexOf("леонтьев") >= 0;
  }
  var a = null;
  function ensureStyle(){
    if(inV2 || document.getElementById("v2SwitchCss")) return;
    var st = document.createElement("style"); st.id = "v2SwitchCss";
    st.textContent = "#v2Switch{position:fixed;right:16px;bottom:16px;z-index:90;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;background:#141417;color:#fff;font:600 13px/1 Inter,system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 20px rgba(20,20,23,.22)}#v2Switch:hover{background:#000}#v2Switch:focus-visible{outline:2px solid #c81e2b;outline-offset:3px}@media(max-width:719px){#v2Switch{min-height:34px;padding:0 12px;font-size:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom))}}@media print{#v2Switch{display:none!important}}";
    document.head.appendChild(st);
  }
  function tick(){
    var show = isRop();
    if(show && !a){
      ensureStyle();
      a = document.createElement("a");
      a.id = "v2Switch";
      a.href = inV2 ? "/" : "/v2/";
      a.textContent = inV2 ? "← Старая версия" : "Новая версия →";
      a.setAttribute("aria-label", inV2 ? "Перейти на старую версию сайта" : "Открыть новую версию сайта");
      document.body.appendChild(a);
    } else if(!show && a){ a.remove(); a = null; }
  }
  tick();
  setInterval(tick, 1500);
})();
