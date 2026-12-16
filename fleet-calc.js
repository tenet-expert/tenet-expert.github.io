/* FLEET-CALC: раздел «Калькулятор ФЛИТ» (боковое меню, после «Калькулятор»).
   Логика — лист «МПТ» из Excel Александра (16.12.2026): «Расчет МПТ для клиента».
   Цены берём из таблицы «Флит цены» сайта (FLEET_CAT: РРЦ, BFS, субсидия), трейд-ин — FLEET_TI.
   Источник: fleet-calc.js, встраивается в index.html скриптом patch_fleet_calc.py (между маркерами FLEET-CALC). */
(function(){
  if (window.__fleetCalcInit) return; window.__fleetCalcInit = true;
  var PV_MAX = 0.499;      /* первый взнос: max 49,9% от ДКП (вместе с субсидией) */
  var EARLY = 0.25;        /* 2-й день после сделки: 25% от ДКП */
  var MONTH_PCT = 0.0525;  /* 1-й и 2-й месяц: 5,25% от суммы 2-го дня */
  var PAYOFF = 0.93;       /* полное погашение на 61-й день: 93% от суммы 2-го дня */
  var FEE_MONTHS = 5;      /* комиссия банка за 5 мес */
  var st = { idx: 0, ti: true, tune: 150000, casco: 100000, fee: 0 };
  try { var sv = JSON.parse(localStorage.getItem("tenet-fleetcalc") || "null"); if (sv) for (var k in st) if (k in sv) st[k] = sv[k]; } catch (e) {}
  function keep(){ try { localStorage.setItem("tenet-fleetcalc", JSON.stringify(st)); } catch (e) {} }
  function cat(){ return (typeof FLEET_CAT !== "undefined" && FLEET_CAT) ? FLEET_CAT : []; }
  function tiCut(){ return (typeof FLEET_TI === "number") ? FLEET_TI : 100000; }
  function r(n){ var x = Math.round(Number(n) || 0); return (typeof rub === "function") ? rub(x) : String(x); }
  function esc(s){ return (typeof escape === "function") ? escape(String(s)) : String(s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); }
  function num(v){ var n = Number(String(v == null ? "" : v).replace(/[^\d.,-]/g, "").replace(",", ".")); return isFinite(n) && n > 0 ? n : 0; }
  function group(name){ var m = String(name).match(/^(T4L|T7|T8|T9|A8|L4|L6)\b/); return m ? m[1] : "Другие"; }
  var GROUP_TXT = { T4L: "TENET T4L", T7: "TENET T7", T8: "TENET T8", T9: "TENET T9", A8: "TENET A8", L4: "TENET PLUS L4", L6: "TENET PLUS L6" };

  /* Формулы листа «МПТ» один в один (B3…B24). */
  function fleetCalcQuote(row, o){
    o = o || {};
    var rrc = Number(row[1]) || 0, fleet = Number(row[4]) || 0, sub = Number(row[5]) || 0;
    var dkp = o.ti ? fleet - (o.tiCut == null ? 100000 : o.tiCut) : fleet;          /* B7 */
    var pv = dkp * PV_MAX - sub;                                                     /* B10 */
    var credit = dkp - pv - sub;                                                     /* B15 */
    var early = dkp * EARLY;                                                         /* B17 */
    var m1 = early * MONTH_PCT, m2 = early * MONTH_PCT;                              /* B18, B19 */
    var payoff = early * PAYOFF;                                                     /* B20 */
    var feeTotal = (Number(o.fee) || 0) * FEE_MONTHS;                                /* B21 */
    var tune = Number(o.tune) || 0, casco = Number(o.casco) || 0;                    /* B12, B13 */
    var client = dkp - sub;                                                          /* B23 */
    var total = pv + tune + casco + early + m1 + m2 + payoff + feeTotal;             /* B24 */
    return { name: row[0], rrc: rrc, fleet: fleet, sub: sub, benefit: rrc - fleet, dkp: dkp, pv: pv, credit: credit,
      early: early, m1: m1, m2: m2, payoff: payoff, feeTotal: feeTotal, tune: tune, casco: casco, client: client, total: total };
  }
  window.fleetCalcQuote = fleetCalcQuote;

  function line(label, val, note, cls){
    return '<div class="bank-row' + (cls ? " " + cls : "") + '"><span>' + label + (note ? '<br/><small>' + note + '</small>' : '') + '</span><span class="pay">' + val + '</span></div>';
  }
  function outHtml(){
    var list = cat(); var row = list[st.idx] || list[0];
    if (!row) return '<p class="calc-note">Нет таблицы «Флит цены».</p>';
    var q = fleetCalcQuote(row, { ti: st.ti, tiCut: tiCut(), tune: st.tune, casco: st.casco, fee: st.fee });
    var a = [];
    a.push('<div class="pay-col mpt fc-col"><p class="eyebrow">Расчёт для клиента · ' + esc(q.name) + '</p>');
    a.push('<div class="mpt-break">');
    a.push(line("РРЦ", r(q.rrc) + " ₽"));
    a.push(line("Цена ФЛИТ в таблице", r(q.fleet) + " ₽", "макс. выгода " + r(q.benefit) + " ₽"));
    a.push(line(st.ti ? "ДКП с учётом трейд-ин" : "ДКП", r(q.dkp) + " ₽", st.ti ? "флит − " + r(tiCut()) + " ₽ за трейд-ин" : ""));
    a.push('</div><p class="fc-h">В день сделки</p><div class="mpt-break">');
    a.push(line("Первый взнос", r(q.pv) + " ₽", "max 49,9% от ДКП вместе с субсидией"));
    a.push(line("Субсидия МПТ", q.sub ? r(q.sub) + " ₽" : "—", q.sub ? "только для BFS" : "у этой комплектации нет"));
    a.push(line("Тюнинг", r(q.tune) + " ₽", "в кассу"));
    a.push(line("КАСКО + ГАП", r(q.casco) + " ₽", "в кассу"));
    a.push(line("Сумма кредита", r(q.credit) + " ₽", "min 50,1% от ДКП"));
    a.push('</div><p class="fc-h">Платежи</p><div class="mpt-break">');
    a.push(line("2-й день после сделки", r(q.early) + " ₽", "25% от ДКП"));
    a.push(line("1 мес", r(q.m1) + " ₽", "5,25% от суммы 2-го дня"));
    a.push(line("2 мес", r(q.m2) + " ₽", "5,25% от суммы 2-го дня"));
    a.push(line("Полное погашение (61-й день)", r(q.payoff) + " ₽", "93% от суммы 2-го дня"));
    a.push(line("Комиссия банка за 5 мес", q.feeTotal ? r(q.feeTotal) + " ₽" : "—", q.feeTotal ? r(st.fee) + " ₽ × 5" : "впишите сумму в мес. выше"));
    a.push('</div><div class="mpt-break fc-sum">');
    a.push(line("Цена для клиента", r(q.client) + " ₽", "а/м с учётом субсидии", "client"));
    a.push(line("Итого расходы клиента", r(q.total) + " ₽", "под ключ", "key"));
    a.push('</div></div>');
    return a.join("");
  }
  function css(){
    return '<style id="fcCss">' +
      '.fc-wrap{display:grid;grid-template-columns:minmax(260px,360px) minmax(0,1fr);gap:18px;align-items:start}' +
      '.fc-form{display:flex;flex-direction:column;gap:12px}' +
      '.fc-form select{width:100%;min-height:46px;padding:12px;border:1px solid #d6cfc2;border-radius:14px;background:#fff;font:inherit;font-size:16px;color:inherit}' +
      '.fc-lbl{display:block;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:6px;font-weight:600}' +
      '.fc-ti{display:flex;gap:8px;flex-wrap:wrap}' +
      '.fc-h{margin:14px 0 0;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#6d5a3e);font-weight:700}' +
      '.fc-col .mpt-break{margin-top:6px}' +
      '.fc-sum .bank-row .pay{font-size:20px}' +
      '.fc-note{font-size:12px;color:var(--muted,#6d5a3e);line-height:1.45;margin-top:4px}' +
      '@media (max-width:820px){.fc-wrap{grid-template-columns:1fr}}' +
      '</style>';
  }
  function fleetCalcView(){
    if (typeof needAuth === "function" && needAuth() && typeof login === "function") return login();
    var list = cat();
    if (st.idx >= list.length) st.idx = 0;
    var groups = {}, order = [];
    list.forEach(function(row, i){ var g = group(row[0]); if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push([row, i]); });
    var opts = order.map(function(g){
      return '<optgroup label="' + esc(GROUP_TXT[g] || g) + '">' + groups[g].map(function(p){
        return '<option value="' + p[1] + '"' + (p[1] === st.idx ? " selected" : "") + '>' + esc(p[0][0]) + '</option>';
      }).join("") + '</optgroup>';
    }).join("");
    var head = (typeof banner === "function") ? banner("Калькулятор ФЛИТ", "Расчёт МПТ для клиента · цены «Флит цены» (BFS)", "TENET") : "<h1>Калькулятор ФЛИТ</h1>";
    return css() + head +
      '<section class="card fc-card"><div class="fc-wrap">' +
        '<div class="fc-form">' +
          '<label class="field" style="max-width:none"><span>Автомобиль</span><select id="fcModel" data-fc="idx">' + opts + '</select></label>' +
          '<div class="fc-field"><b class="fc-lbl">Трейд-ин</b><div class="fc-ti">' +
            '<button type="button" class="chip ' + (st.ti ? "on" : "") + '" data-fc-ti="1">Да</button>' +
            '<button type="button" class="chip ' + (!st.ti ? "on" : "") + '" data-fc-ti="0">Нет</button></div></div>' +
          '<label class="field" style="max-width:none"><span>Тюнинг, ₽ (в кассу)</span><input id="fcTune" data-fc="tune" inputmode="numeric" value="' + (st.tune || "") + '" /></label>' +
          '<label class="field" style="max-width:none"><span>КАСКО + ГАП, ₽ (в кассу)</span><input id="fcCasco" data-fc="casco" inputmode="numeric" value="' + (st.casco || "") + '" /></label>' +
          '<label class="field" style="max-width:none"><span>Комиссия банка, ₽ в месяц</span><input id="fcFee" data-fc="fee" inputmode="numeric" placeholder="0" value="' + (st.fee || "") + '" /></label>' +
          '<p class="fc-note">ДКП = цена ФЛИТ (BFS); с трейд-ин − ' + r(tiCut()) + ' ₽. Первый взнос = 49,9% ДКП − субсидия. Кредит = ДКП − взнос − субсидия. На 2-й день клиент гасит 25% ДКП, дальше два платежа по 5,25% и полное погашение на 61-й день (93%). Итого = взнос + тюнинг + КАСКО/ГАП + все платежи + комиссия банка.</p>' +
        '</div>' +
        '<div id="fcOut">' + outHtml() + '</div>' +
      '</div></section>';
  }
  window.fleetCalcView = fleetCalcView;
  function refresh(){ var o = document.getElementById("fcOut"); if (o) o.innerHTML = outHtml(); keep(); }
  document.addEventListener("input", function(e){
    var t = e.target; if (!t || !t.getAttribute) return; var k = t.getAttribute("data-fc"); if (!k) return;
    if (k === "idx") st.idx = Number(t.value) || 0; else st[k] = num(t.value);
    refresh();
  });
  document.addEventListener("change", function(e){
    var t = e.target; if (t && t.getAttribute && t.getAttribute("data-fc") === "idx") { st.idx = Number(t.value) || 0; refresh(); }
  });
  document.addEventListener("click", function(e){
    var b = e.target && e.target.closest ? e.target.closest("[data-fc-ti]") : null; if (!b) return;
    st.ti = b.getAttribute("data-fc-ti") === "1";
    document.querySelectorAll("[data-fc-ti]").forEach(function(x){ x.classList.toggle("on", (x.getAttribute("data-fc-ti") === "1") === st.ti); });
    refresh();
  });
  /* Основной скрипт рисует страницу раньше, чем подключается этот блок: если открыт fleetcalc — перерисовать. */
  try { if (typeof view !== "undefined" && view === "fleetcalc" && typeof render === "function") render(); } catch (e) {}
})();
