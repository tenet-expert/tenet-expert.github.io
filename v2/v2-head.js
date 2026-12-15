/* v2-head: страница отдаётся с <base href="/">, чтобы данные и файлы грузились из корня сайта.
   Здесь — только чтобы ссылки вида "#раздел" и history.pushState("#...") оставались на /v2/. */
(function(){
  function fix(u){
    if(typeof u !== "string") return u;
    if(u.charAt(0) === "#" || u.charAt(0) === "?"){
      var base = location.pathname + (u.charAt(0) === "#" ? location.search : "");
      return base + u;
    }
    return u;
  }
  try{
    var push = history.pushState, rep = history.replaceState;
    history.pushState = function(s, t, u){ return push.call(history, s, t, arguments.length > 2 ? fix(u) : u); };
    history.replaceState = function(s, t, u){ return rep.call(history, s, t, arguments.length > 2 ? fix(u) : u); };
  }catch(e){}
  document.addEventListener("click", function(e){
    if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if(!a || a.target === "_blank" || a.hasAttribute("download")) return;
    var href = a.getAttribute("href") || "";
    if(href.charAt(0) === "#" && href.length > 1){ e.preventDefault(); location.hash = href; }
    else if(href === "#"){ e.preventDefault(); }
  }, true);
})();
