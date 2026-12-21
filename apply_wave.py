#!/usr/bin/env python3
"""Вкладки волн рейтинга и тесты новой волны. Идемпотентно."""
from pathlib import Path

MARK = "/* wave-attest-v1 */"

CSS = """
/* wave-attest-v1 */
.wave-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 4px;}
.wave-tabs .chip{cursor:pointer;}
.rate-board.wave2-board{grid-template-columns:repeat(3,minmax(0,1fr));}
.rate-board .rate-person b{font-size:12px;}
.model-row .card[data-model="w2t4l"]::before,.models .card[data-model="w2t4l"]::before{background-image:url("cars/t4l.jpg");}
.model-row .card[data-model="w2t7"]::before,.models .card[data-model="w2t7"]::before{background-image:url("cars/t7.jpg");}
.model-row .card[data-model="w2t8"]::before,.models .card[data-model="w2t8"]::before{background-image:url("cars/t8.jpg");}
.model-row .card[data-model="w2tt9"]::before,.models .card[data-model="w2tt9"]::before{background-image:url("cars/tenet_t9.jpg");background-position:center center;}
.model-row .card[data-model="w2ta8"]::before,.models .card[data-model="w2ta8"]::before{background-image:url("cars/tenet_a8.jpg");background-position:center center;}
.model-row .card[data-model="w2safe"]::before,.models .card[data-model="w2safe"]::before{background-image:url("cars/block_safety.jpg");background-position:center center;}
.model-row .card[data-model="w2tech"]::before,.models .card[data-model="w2tech"]::before{background-image:url("cars/block_tech.jpg");background-position:center center;}
.model-row .card[data-model="w2dvs"]::before,.models .card[data-model="w2dvs"]::before{background-image:url("cars/block_dvs_kpp.jpg");background-position:center center;}
"""

OLD_CARD_CSS = (
    '.model-row .card[data-model="w2tt9"]::before,.models .card[data-model="w2tt9"]::before{background-image:url("cars/t9.jpg");}\n'
    '.model-row .card[data-model="w2ta8"]::before,.models .card[data-model="w2ta8"]::before{background-image:url("cars/a8.jpg");}\n'
    '.model-row .card[data-model="w2safe"]::before,.model-row .card[data-model="w2tech"]::before,.model-row .card[data-model="w2dvs"]::before{background:linear-gradient(145deg,#f4efe6,#e4d3b0);}'
)
NEW_CARD_CSS = (
    '.model-row .card[data-model="w2tt9"]::before,.models .card[data-model="w2tt9"]::before{background-image:url("cars/tenet_t9.jpg");background-position:center center;}\n'
    '.model-row .card[data-model="w2ta8"]::before,.models .card[data-model="w2ta8"]::before{background-image:url("cars/tenet_a8.jpg");background-position:center center;}\n'
    '.model-row .card[data-model="w2safe"]::before,.models .card[data-model="w2safe"]::before{background-image:url("cars/block_safety.jpg");background-position:center center;}\n'
    '.model-row .card[data-model="w2tech"]::before,.models .card[data-model="w2tech"]::before{background-image:url("cars/block_tech.jpg");background-position:center center;}\n'
    '.model-row .card[data-model="w2dvs"]::before,.models .card[data-model="w2dvs"]::before{background-image:url("cars/block_dvs_kpp.jpg");background-position:center center;}'
)
BANNER_OLD = 'return banner(m.name, "Прайс-ориентир "+PRICE.date, m.brand)+`'
BANNER_NEW = 'return banner(m.name, Number(state.attestWave||2)===1 ? "Прайс-ориентир "+PRICE.date : "Прайс-ориентир 01.12.2026", m.brand)+`'

PAIR_77 = 'return {key, name:(a&&a.name)||(b&&b.name)||name, was:(key==="лавров"&&modelId==="t4l")?77:(a?a.percent:null), now:(key==="лавров"&&modelId==="t4l")?(b?b.percent:(a&&Number(a.percent)!==77?a.percent:null)):(b?b.percent:null)};'
PAIR_PLAIN = 'return {key, name:(a&&a.name)||(b&&b.name)||name, was:a?a.percent:null, now:b?b.percent:null};'

RATE_FN = r'''
        function rate(){
      if(!state.surname) return login();
      const wave = Number(state.attestWave||2)===1 ? 1 : 2;
      const frozen = (window.WAVE1_RESULTS||[]).slice();
      const live = [...remoteLocks, ...Object.values(state.locks||{})].filter(r=>r && r.surname);
      const all = wave===1 ? frozen : live.filter(r=>String(r.model||"").indexOf("w2")===0);
      const cols = wave===1
        ? (window.WAVE1_MODEL_IDS||["t4l","t7","t8","t9","a8"]).map(id=>MODELS[id]).filter(Boolean)
        : (window.WAVE2_MODEL_IDS||[]).map(id=>MODELS[id]).filter(Boolean);
      function bestMap(examNo, modelId){
        const rows=all.filter(r=>r && !r.type && r.percent!=null && Number(r.exam||1)===examNo && (r.model||"")===modelId && r.status!=="running");
        const map={};
        rows.forEach(r=>{
          const k=staffKey(r.surname||r.display);
          if(!map[k] || (r.percent||0)>(map[k].percent||0)) map[k]={name:r.display||r.surname, percent:r.percent, key:k};
        });
        return map;
      }
      function pair(key, name, modelId){
        const a=bestMap(1, modelId)[key];
        const b=bestMap(2, modelId)[key];
        return {key, name:(a&&a.name)||(b&&b.name)||name, was:a?a.percent:null, now:b?b.percent:null};
      }
      function pctCell(v){
        if(v==null) return `<span class="pct">—</span>`;
        const cls=v>=EXPERT?"ok":v<PASS?"low":"";
        return `<span class="pct ${cls}">${v}%</span>`;
      }
      function personRow(p, wait){
        const extra=wait && p.was==null && p.now==null ? `<p>ещё не сдавал</p>` : "";
        if(!wait && ((p.was===100 && p.now==null) || (p.now===100 && p.was==null))){ return `<div class="rate-person is-100"><div><b>${escape(p.name)}</b></div><span class="pct ok span2">100%</span></div>`; }
        return `<div class="rate-person"><div><b>${escape(p.name)}</b>${extra}</div>${pctCell(p.was)}${pctCell(p.now)}</div>`;
      }
      function modelCol(m){
        const staffRows=STAFF.map((key,i)=>pair(key, STAFF_SHOW[i], m.id));
        const taken=staffRows.filter(p=>p.was!=null || p.now!=null)
          .sort((a,b)=>(b.was||0)-(a.was||0) || a.name.localeCompare(b.name,"ru"));
        const wait=staffRows.filter(p=>p.was==null && p.now==null);
        const guestKeys=new Set();
        [1,2].forEach(n=>{
          Object.values(bestMap(n, m.id)).forEach(p=>{ if(!STAFF.includes(p.key)) guestKeys.add(p.key); });
        });
        const guests=Array.from(guestKeys).map(k=>{
          const a=bestMap(1,m.id)[k]; const b=bestMap(2,m.id)[k];
          return pair(k, (a&&a.name)||(b&&b.name)||k, m.id);
        }).sort((a,b)=>(b.was||0)-(a.was||0) || a.name.localeCompare(b.name,"ru"));
        const firsts=staffRows.filter(p=>p.was!=null).map(p=>Number(p.was));
        const avg=firsts.length?Math.round(firsts.reduce((s,v)=>s+v,0)/firsts.length):null;
        const avgCls=avg==null?"":(avg>=EXPERT?" ok":avg<PASS?" low":"");
        const avgRow=avg==null?"":`<div class="rate-avg"><div><b>Средний по отделу</b></div><span class="pct${avgCls}">${avg}%</span><span class="pct">—</span></div>`;
        return `<div class="rate-col">
          <div class="eyebrow">${m.brand}</div>
          <h3>${m.name}</h3>
          <div class="rate-head"><span>состав</span><span>было</span><span>стало</span></div>
          ${taken.length?taken.map(p=>personRow(p,false)).join(""):""}
          ${wait.map(p=>personRow(p,true)).join("")}
          ${avgRow}${guests.length?`<div class="rate-split">гости</div>${guests.map(p=>personRow(p,false)).join("")}`:""}
        </div>`;
      }
      function avgCol(){
        const ids=cols.map(m=>m.id);
        const rows=STAFF.map((key,i)=>{
          const name=STAFF_SHOW[i];
          const vals=ids.map(id=>{ const p=pair(key,name,id); return p.was; }).filter(v=>v!=null).map(Number);
          const sum=vals.reduce((s,v)=>s+v,0);
          const avg=vals.length?Math.round(sum/vals.length):null;
          return {key,name,avg,n:vals.length,sum};
        });
        const taken=rows.filter(p=>p.avg!=null).sort((a,b)=>(b.avg||0)-(a.avg||0)||a.name.localeCompare(b.name,"ru"));
        const wait=rows.filter(p=>p.avg==null);
        const row=p=>{
          if(p.avg==null) return `<div class="rate-person"><div><b>${escape(p.name)}</b><p>ещё не сдавал</p></div><span class="pct">-</span></div>`;
          const cls=p.avg>=EXPERT?"ok":p.avg<PASS?"low":"";
          const hint=p.n<ids.length?`<p>${p.n}/${ids.length}</p>`:"";
          return `<div class="rate-person"><div><b>${escape(p.name)}</b>${hint}</div><span class="pct ${cls}">${p.avg}%</span></div>`;
        };
        const poolN=rows.reduce((s,p)=>s+(p.n||0),0);
        const poolS=rows.reduce((s,p)=>s+(p.sum||0),0);
        const dept=poolN?Math.round(poolS/poolN):null;
        const deptCls=dept==null?"":(dept>=EXPERT?" ok":dept<PASS?" low":"");
        const deptRow=dept==null?"":`<div class="rate-avg"><div><b>Средний по отделу</b></div><span class="pct${deptCls}">${dept}%</span></div>`;
        return `<div class="rate-col rate-col-avg"><div class="eyebrow">отдел</div><h3>Среднее</h3><div class="rate-head"><span>состав</span><span>ср.</span></div>${taken.map(row).join("")}${wait.map(row).join("")}${deptRow}</div>`;
      }
      const tabs=`<div class="wave-tabs"><button class="chip ${wave===1?"on":""}" data-wave="1" type="button">Волна #1</button><button class="chip ${wave===2?"on":""}" data-wave="2" type="button">Волна #2</button></div>`;
      const lead = wave===1
        ? "Зафиксированные результаты первой волны. Облако на эту вкладку не влияет. Колонки: T4L, T7, T8, CHERY Tiggo 9, CHERY Arrizo 8. Состав салона — как раньше, гости под чертой."
        : "Новая волна. Сентябрьские результаты сюда не переносятся. Колонки: T4L, T7, T8, TENET T9, TENET A8, Безопасность, Технологии, ДВС и КПП. Среднее считается по этим колонкам.";
      const pinNeeded = wave===2 && hasExam1() && !expertLocked() && !hasExam2();
      return `<p class="eyebrow">Отдел продаж</p><h1 style="font-size:40px">Рейтинг</h1>
        ${tabs}
        <p class="lead">${lead}</p>
        <div class="rate-board ${wave===2?"wave2-board":""}">${cols.map(modelCol).join("")}${avgCol()}</div>
        ${pinNeeded?`
        <p style="color:var(--muted);font-size:13px;margin-top:16px">Код РОП открывает тренировку и пересдачу по модели, выбранной на старте.</p>
        <div class="card" style="margin-top:12px">
          <b>Код РОП</b>
          <label class="field"><span>Код для ${escape(state.display)} / ${(MODELS[model]||{}).name||""}</span><input id="pin" /></label>
          <p id="pinErr" style="color:var(--primary)">${pinErr}</p>
          <button class="btn ghost" id="unlockHist">Открыть тренировку и пересдачу</button>
        </div>`:`<p style="color:var(--muted);font-size:13px;margin-top:16px">${wave===1?"Первая волна закрыта для новых сдач. Старые банки можно открыть в тренировке.":(expertLocked()?"По этой модели 90%+ уже закреплены.":hasExam2()?"Пересдача по выбранной модели уже в колонке «стало».":"Сначала аттестация №1 — затем рейтинг зафиксирует результат.")}</p>`}`;
    }
'''


def patch(text: str) -> str:
    if MARK in text and "data-wave" in text and "WAVE1_RESULTS" in text:
        if PAIR_77 in text:
            text = text.replace(PAIR_77, PAIR_PLAIN)
        if 'data-model="w2t4l"' not in text and "</style>" in text:
            text = text.replace("</style>", CSS + "\n</style>", 1)
        if OLD_CARD_CSS in text:
            text = text.replace(OLD_CARD_CSS, NEW_CARD_CSS, 1)
        if BANNER_OLD in text:
            text = text.replace(BANNER_OLD, BANNER_NEW, 1)
        return text
    if 'src="wave2-banks.js' not in text:
        text = text.replace(
            '<script src="duty-to.js?v=2"></script>',
            '<script src="wave1-results.js?v=1"></script>\n  <script src="wave2-banks.js?v=1"></script>\n  <script src="duty-to.js?v=2"></script>',
            1,
        )
    if "</style>" in text and 'data-model="w2t4l"' not in text:
        text = text.replace("</style>", CSS + "\n</style>", 1)
    elif MARK not in text and "</style>" in text:
        text = text.replace("</style>", CSS + "\n</style>", 1)
    old_models_end = '      plus:{id:"plus", brand:"TENET PLUS", name:"L4 / L6", rivals:"T4L, T7", examN:27, img:"cars/t4l.jpg"}\n    };'
    new_models_end = old_models_end + "\n    if(window.WAVE2_MODELS){ Object.keys(WAVE2_MODELS).forEach(id=>{ MODELS[id]=WAVE2_MODELS[id]; }); }"
    if old_models_end in text and "WAVE2_MODELS" not in text.split("const MODELS")[1][:2500]:
        text = text.replace(old_models_end, new_models_end, 1)
    if "QBY.t4l = T4L_Q;" in text and "WAVE2_BANKS" not in text:
        text = text.replace(
            "QBY.t4l = T4L_Q;",
            "QBY.t4l = T4L_Q;\n    if(window.WAVE2_BANKS){ Object.keys(WAVE2_BANKS).forEach(id=>{ QBY[id]=WAVE2_BANKS[id]; }); }",
            1,
        )
    text = text.replace(
        "function bank(){ return QBY[model] || T4L_Q; }",
        "function bank(){ return QBY[model] || (window.WAVE2_BANKS&&WAVE2_BANKS[model]) || T4L_Q; }",
        1,
    )
    if "state.attestWave" not in text:
        text = text.replace(
            'let model = state.model || "t4l";',
            'let model = state.model || "w2t4l";\n    state.attestWave = Number(state.attestWave||2)===1 ? 1 : 2;\n    if(state.attestWave===2 && String(model).indexOf("w2")!==0) model="w2t4l";\n    if(state.attestWave===1 && String(model).indexOf("w2")===0) model="t4l";',
            1,
        )
    text = text.replace(
        "function canExam1(){ return Boolean(state.surname) && !hasExam1() && !userRun(); }",
        "function canExam1(){ return Boolean(state.surname) && Number(state.attestWave||2)!==1 && !hasExam1() && !userRun(); }",
        1,
    )
    text = text.replace(
        "function canStudy(){ return hasExam1(); }",
        "function canStudy(){ return Number(state.attestWave||2)===1 || hasExam1(); }",
        1,
    )
    text = text.replace(
        "function canPractice(){ return hasExam1() && (expertLocked() || pin2() || hasExam2()); }",
        "function canPractice(){ return Number(state.attestWave||2)===1 || (hasExam1() && (expertLocked() || pin2() || hasExam2())); }",
        1,
    )
    old_home_models = '''<div class="model-row">${Object.values(MODELS).filter(x=>x.id!=="t7l"&&x.id!=="t4"&&x.id!=="tt9").map(x=>`'''
    new_home_models = '''<div class="wave-tabs"><button class="chip ${Number(state.attestWave||2)===1?"on":""}" data-wave="1" type="button">Волна #1</button><button class="chip ${Number(state.attestWave||2)!==1?"on":""}" data-wave="2" type="button">Волна #2</button></div>
        <p class="lead">${Number(state.attestWave||2)===1?"Первая волна: старые банки можно посмотреть в справочнике и тренировке. Новые сдачи идут во вторую волну.":"Новая волна: модели T4L, T7, T8, T9, A8 и блоки Безопасность, Технологии, ДВС и КПП."}</p>
        <div class="model-row">${Object.values(MODELS).filter(x=>Number(state.attestWave||2)===1 ? (window.WAVE1_VIEW_IDS||[]).indexOf(x.id)>=0 && x.id!=="plus" : (window.WAVE2_MODEL_IDS||[]).indexOf(x.id)>=0).map(x=>`'''
    if old_home_models in text:
        text = text.replace(old_home_models, new_home_models, 1)
    old_study = '''<div class="study-pick">${Object.values(MODELS).filter(x=>x.id!=="t7l"&&x.id!=="t4"&&x.id!=="tt9").filter(x=>x.id!=="t7l").map(x=>`<button class="chip ${x.id===model?"on":""}" data-model="${x.id}">${x.name}</button>`).join("")}</div>'''
    new_study = '''<div class="wave-tabs"><button class="chip ${Number(state.attestWave||2)===1?"on":""}" data-wave="1" type="button">Волна #1</button><button class="chip ${Number(state.attestWave||2)!==1?"on":""}" data-wave="2" type="button">Волна #2</button></div>
        <div class="study-pick">${Object.values(MODELS).filter(x=>Number(state.attestWave||2)===1 ? (window.WAVE1_VIEW_IDS||[]).indexOf(x.id)>=0 && x.id!=="plus" : (window.WAVE2_MODEL_IDS||[]).indexOf(x.id)>=0).map(x=>`<button class="chip ${x.id===model?"on":""}" data-model="${x.id}">${x.name}</button>`).join("")}</div>'''
    if old_study in text:
        text = text.replace(old_study, new_study, 1)
    start = text.find("        function rate(){")
    end = text.find("        function okNow(q){", start)
    if start >= 0 and end > start and "data-wave" not in text[start:end]:
        text = text[:start] + RATE_FN + "\n" + text[end:]
    handler = '''document.querySelectorAll("[data-model]").forEach(b=>b.onclick=()=>{'''
    wave_handler = '''document.querySelectorAll("[data-wave]").forEach(b=>b.onclick=()=>{
        const w=Number(b.dataset.wave)===1?1:2;
        state.attestWave=w;
        if(w===1 && String(model).indexOf("w2")===0) model="t4l";
        if(w===2 && String(model).indexOf("w2")!==0) model="w2t4l";
        state.model=model; save(); render();
      });
      document.querySelectorAll("[data-model]").forEach(b=>b.onclick=()=>{'''
    if handler in text and 'data-wave' in text and "b.dataset.wave" not in text:
        text = text.replace(handler, wave_handler, 1)
    if PAIR_77 in text:
        text = text.replace(PAIR_77, PAIR_PLAIN)
    if OLD_CARD_CSS in text:
        text = text.replace(OLD_CARD_CSS, NEW_CARD_CSS, 1)
    if BANNER_OLD in text:
        text = text.replace(BANNER_OLD, BANNER_NEW, 1)
    return text


def main():
    n = 0
    for path in (Path("index.html"), Path("_site/index.html")):
        if not path.exists() or path.stat().st_size < 1000:
            continue
        src = path.read_text(encoding="utf-8")
        out = patch(src)
        if out != src:
            path.write_text(out, encoding="utf-8")
            print("wave patched", path)
            n += 1
        else:
            print(path, "unchanged")
    print("changed", n)


if __name__ == "__main__":
    main()
