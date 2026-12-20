/* ROP-ENTRY · пункт «Дашборд» на основном сайте только открывает копию v63/. Сам основной сайт не перестилизовывается. */
(function(){
  function rop(){
    try { return typeof isRop === "function" && !!isRop(); } catch (e) { return false; }
  }
  function goCopy(ev){
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-go="ropdash"]') : null;
    if (!t) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!rop()) return;
    location.href = "v63/";
  }
  document.addEventListener("click", goCopy, true);
})();
