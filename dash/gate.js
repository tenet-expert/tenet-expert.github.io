/* Доступ к дашборду: то же правило, что isRop(). */
(function(){
  var KEY = "tenet-academy-v3";
  function mainUrl(){
    var p = location.pathname || "/";
    var i = p.indexOf("/dash");
    if (i >= 0) return (p.slice(0, i + 1) || "/") + "index.html";
    return "../index.html";
  }
  function read(){
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function isRopState(s){
    if (!s || !s.authed || !s.surname) return false;
    if (s.rop) return true;
    var blob = String(s.surname || "") + " " + String(s.display || "");
    blob = blob.toLowerCase().replace(/ё/g, "е");
    return blob.indexOf("спицын") >= 0 || blob.indexOf("леонтьев") >= 0;
  }
  if (!isRopState(read())) {
    location.replace(mainUrl());
    return;
  }
  document.documentElement.classList.remove("dash-wait");
  window.DASH_STATE = read();
})();
