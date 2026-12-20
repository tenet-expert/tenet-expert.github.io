/* V63-GATE · копия сайта только для РОП. То же правило, что isRop(): state.rop либо фамилия Спицын / Леонтьев. */
(function(){
  var KEY = "tenet-academy-v3";
  function mainUrl(){
    var p = location.pathname || "/";
    var i = p.indexOf("/v63");
    if (i >= 0) return p.slice(0, i + 1) || "/";
    return "/";
  }
  function state(){
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function isRopState(s){
    if (!s || !s.authed || !s.surname) return false;
    if (s.rop) return true;
    var blob = String(s.surname || "") + " " + String(s.display || "");
    blob = blob.toLowerCase().replace(/ё/g, "е");
    return blob.indexOf("спицын") >= 0 || blob.indexOf("леонтьев") >= 0;
  }
  function deny(){
    location.replace(mainUrl());
  }
  if (!isRopState(state())) {
    deny();
    return;
  }
  document.documentElement.classList.remove("v63-wait");
  document.documentElement.classList.add("v63-ok");
  function markBody(){ if (document.body) document.body.classList.add("v63"); }
  if (document.body) markBody();
  else document.addEventListener("DOMContentLoaded", markBody);
  function waves(){
    if (document.getElementById("v63Waves")) return;
    var box = document.createElement("div");
    box.id = "v63Waves";
    box.setAttribute("aria-hidden", "true");
    box.innerHTML = "<i class=\"v63-wave v63-wave-a\"></i><i class=\"v63-wave v63-wave-b\"></i>";
    document.body.appendChild(box);
  }
  if (document.body) waves();
  else document.addEventListener("DOMContentLoaded", waves);
  setInterval(function(){
    if (!isRopState(state())) deny();
  }, 800);
})();
