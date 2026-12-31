    function termCard(title, value, note){
      return `<article class="term-card"><b>${escape(title)}</b>${value?`<div class="num">${value}</div>`:""}${note?`<small>${note}</small>`:""}</article>`;
    }
    function termGroup(rows, valKey){
      const order=[], map={};
      rows.forEach(r=>{
        const k=r.model;
        if(!map[k]){ map[k]=[]; order.push(k); }
        map[k].push(r);
      });
      return order.map(model=>{
        const list=map[model];
        const body=list.map(r=>`<div class="term-row"><span>${escape(r.trim)}</span><b class="num">${escape(r[valKey]||"")}</b></div>${r.note?`<small>${escape(r.note)}</small>`:""}`).join("");
        return `<article class="term-card term-group"><b>${escape(model)}</b>${body}</article>`;
      }).join("");
    }
    function prioList(){
      /* Приоритеты · декабрь 2026: ровно 7 VIN из TERMS_PRIO, в порядке списка.
         Модель / комплектация / цвет / РРЦ — из текущего склада (STOCK).
         pt362u: без «Статус / место»; + «Срок хранения» (дней с даты поступления «с ДД.ММ.ГГГГ» в note склада до сегодня)
         + «Способ продажи» (спец / флит / уточнить). */
      const stock=typeof STOCK!=="undefined"&&Array.isArray(STOCK)?STOCK:[];
      const esc=s=>escape(String(s==null?"":s));
      const PRIO_SALE_WAY={"EDEFB32B8TE105355":"директ/флит/спец","EDEFB32B6TE114782":"любой","EDEFB32B7TE114791":"любой","EDXGB32B0TE089261":"флит/спец","EDXGB32B1TE110196":"флит/спец","EDXGB32B8TE110275":"флит/спец","EDXGD34B8TE095641":"любой"};
      function saleWay(vin, car){
        return Object.prototype.hasOwnProperty.call(PRIO_SALE_WAY, vin) ? PRIO_SALE_WAY[vin] : "уточнить";
      }
      function arrival(car){
        const m=car && /с\s+(\d{2})\.(\d{2})\.(\d{4})/.exec(String(car.note||""));
        if(!m) return null;
        return {txt:m[1]+"."+m[2]+"."+m[3], utc:Date.UTC(+m[3], +m[2]-1, +m[1])};
      }
      const now=new Date();
      const todayUtc=Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      const rows=(typeof TERMS_PRIO!=="undefined"?TERMS_PRIO:[]).map(r=>{
        const vin=String(r.vin||"").toUpperCase();
        const car=stock.find(c=>c&&String(c.vin||"").toUpperCase()===vin)||null;
        let gone=false;
        if(!car) gone=true;
        else{
          const st=String(car.status||"").toLowerCase();
          if(car.sold||st==="sold"||st==="out"||st==="issued") gone=true;
        }
        const model=car?(car.name||String(car.model||"").toUpperCase()):(r.model||"");
        const trim=car&&car.trim?car.trim:(r.trim||"");
        const color=car&&car.color?car.color:(r.color||"");
        const price=car&&Number(car.rrc)>0?rub(Number(car.rrc)):"—";
        const arr=arrival(car);
        let days=null;
        if(arr) days=Math.max(0, Math.round((todayUtc-arr.utc)/86400000));
        return {vin, model, trim, color, price, gone, days, arrTxt:arr?arr.txt:"", sale:saleWay(vin, car), notStock:!car};
      });
      return `<div class="prio-wrap"><table class="prio-table"><thead><tr><th>Авто · VIN</th><th>Срок хранения</th><th class="prio-sale-h">Приоритетный<br>способ продажи</th></tr></thead><tbody>`+
        rows.map(x=>`<tr class="${x.gone?"prio-gone":""}"><td class="prio-car"><b>${esc(x.model)}${x.trim?" · "+esc(x.trim):""}</b>${x.color?` · ${esc(x.color)}`:""}<div class="prio-vin">${esc(x.vin)}</div><div class="prio-rrc">РРЦ ${x.price}</div>${x.notStock?`<div class="prio-nostock">нет в стоке</div>`:""}</td><td class="prio-days">${x.days==null?"—":`${x.days} дн.`}${x.arrTxt?`<div class="prio-arr">с ${esc(x.arrTxt)}</div>`:""}</td><td class="prio-sale">${esc(x.sale)}</td></tr>`).join("")+
        `</tbody></table></div>`;
    }
    function kmTrimFit(m, car){
      const t=(car.trim||"").toLowerCase();
      const id=m.id;
      if(id==="t4lmt") return t.includes("mt") || t.includes("мт");
      if(id==="t4la") return t.includes("актив") && !t.includes("4wd");
      if(id==="t4lp") return t.includes("прайм") && !t.includes("4wd");
      if(id==="t4la4") return t.includes("актив") && t.includes("4wd");
      if(id==="t4lp4") return t.includes("прайм") && t.includes("4wd");
      if(id==="t7a") return t.includes("актив") && !t.includes("4wd");
      if(id==="t7p") return t.includes("прайм") && !t.includes("4wd");
      if(id==="t7a4") return t.includes("актив") && t.includes("4wd");
      if(id==="t7p4") return t.includes("прайм") && t.includes("4wd");
      if(id==="t8a") return t.includes("актив");
      if(id==="t8p") return t.includes("прайм") && !t.includes("4wd");
      if(id==="t8p4") return t.includes("прайм") && t.includes("4wd");
      if(id==="t8u4") return t.includes("ультра");
      if(id==="tt9p") return t.includes("прайм");
      if(id==="tt9u") return t.includes("ультра");
      if(id==="ta8p") return (t.includes("прайм") || t.includes("1.6")) && !t.includes("ultra") && !t.includes("ультра") && !t.includes("2.0");
      if(id==="ta8u") return t.includes("ультра") || t.includes("ultra") || t.includes("2.0");
      if(id==="t9p") return t.includes("прайм");
      if(id==="t9u") return t.includes("ультра");
      if(id==="a8a") return t.includes("актив");
      if(id==="a8p") return t.includes("прайм");
      if(id==="a8u") return t.includes("ультра");
      if(id==="t7l") return true;
      return true;
    }
    function kmIdFromCar(car){
      const t=(car.trim||"").toLowerCase();
      if(car.model==="t4") return "t4p";
      if(car.model==="t4l"){
        if(t.includes("mt")||t.includes("мт")) return "t4lmt";
        if(t.includes("4wd") && t.includes("прайм")) return "t4lp4";
        if(t.includes("4wd")) return "t4la4";
        if(t.includes("прайм")) return "t4lp";
        return "t4la";
      }
      if(car.model==="t7"){
        if(t.includes("4wd") && t.includes("прайм")) return "t7p4";
        if(t.includes("4wd")) return "t7a4";
        if(t.includes("прайм")) return "t7p";
        return "t7a";
      }
      if(car.model==="t8"){
        if(t.includes("ультра")) return "t8u4";
        if(t.includes("4wd")) return "t8p4";
        if(t.includes("прайм")) return "t8p";
        return "t8a";
      }
      if(car.model==="tt9" || String(car.vin||"").toUpperCase().indexOf("EDEHD24")===0) return t.includes("прайм")?"tt9p":"tt9u";
      if(car.model==="t9") return t.includes("прайм")?"t9p":"t9u";
      if(car.model==="ta8" || String(car.vin||"").toUpperCase().indexOf("EDXDC24")===0) return (t.includes("ultra")||t.includes("ультра")||t.includes("2.0"))?"ta8u":"ta8p";
      if(car.model==="a8"){
        if(t.includes("ультра")) return "a8u";
        if(t.includes("актив")) return "a8a";
        return "a8p";
      }
      if(car.model==="t7l") return "t7l";
      return "";
    }
    function kmPickId(car, fallbackId){
      const base=car&&typeof kmIdFromCar==="function"?kmIdFromCar(car):(fallbackId||"");
      if(car&&typeof pangoModelId==="function") return pangoModelId(base,car)||base||fallbackId||"";
      return base||fallbackId||"";
    }
    function kmLineOf(id){
      if(id==="t4p") return "T4";
      if(id==="t4la"||id==="t4lp"||id==="t4lmt"||id==="t4la4"||id==="t4lp4") return "T4L";
      if(id==="t7a"||id==="t7p"||id==="t7a4"||id==="t7p4") return "T7";
      if(id==="t8a"||id==="t8p"||id==="t8p4"||id==="t8u4") return "T8";
      if(id==="tt9p"||id==="tt9u") return "TENET T9";
      if(id==="ta8p"||id==="ta8u") return "TENET A8";
      if(id==="t9p"||id==="t9u") return "Tiggo 9";
      if(id==="a8a"||id==="a8p"||id==="a8u") return "Arrizo 8";
      if(id==="t7l") return "Tiggo 7 L";
      if(id==="l4s"||id==="l4e") return "L4";
      if(id==="l6e"||id==="l6u") return "L6";
      return "Другие";
    }
    function kmStockCars(m){
      const list=typeof STOCK!=="undefined"?STOCK:[];
      return list.filter(c=>c.model===m.stock && kmTrimFit(m,c));
    }
    function terms(){
      if(needAuth()) return login();
      return banner("Торговые условия","Файл «Торговые условия» · с "+TERMS_DATE,"TENET")+
        `<div class="terms-col">`+
        `<div class="terms-top">`+
        `<section><h2>Спец инвойс</h2>`+
        `<div class="terms-cards">`+TERMS_INV.map(r=>termCard(r.model+" · "+r.trim, escape(r.price), "")).join("")+`</div></section>`+
        `</div>`+
        (typeof stockTestHtml==="function"?stockTestHtml():"")+
        `<h2>Приоритеты · декабрь 2026 · ${TERMS_PRIO.length} авто <span class="prio-fine">Штраф 1000</span></h2>`+
        prioList()+
        `<p class="lead">Доплата за 4WD на T7 — 205 000 ₽. Мотор T7 везде 1.6T 150.</p>`+
        `<div class="who-line"><button class="btn ivory" data-go="calc">В калькулятор</button><button class="btn ghost" data-go="docs">Документы</button></div>`+
        `</div>`;
    }
    function calcPay(price, down, months, rate){
      const S=Math.max(0, (Number(price)||0)-(Number(down)||0));
      const n=Math.max(1, Number(months)||12);
      const i=(Number(rate)||0)/100/12;
      if(i<=0) return S/n;
      const k=Math.pow(1+i,n);
      return S*i*k/(k-1);
    }
    function kmVal(id, def){
      const el=document.getElementById(id);
      if(!el) return def;
      if(el.type==="checkbox") return !!el.checked;
      const n=Number(String(el.value||"").replace(/\s+/g,""));
      return Number.isFinite(n)?n:def;
    }
    function kmStr(id, def){
      const el=document.getElementById(id);
      if(!el) return def;
      const v=String(el.value||"").trim();
      return v||def;
    }
    let kmDownKeep={sum:null,pct:null,price:null,mode:null};
    function kmDownRead(price, fresh, persist){
      const modeEl=document.getElementById("cDownMode");
      const downMode=modeEl?kmStr("cDownMode","pct"):(kmDownKeep.mode||"pct");
      const priceN=Math.max(0, Number(price)||0);
      const pctEl=document.getElementById("cDownPct");
      const sumEl=document.getElementById("cDown");
      const keep=kmDownKeep;
      const sticky=keep.sum;
      let downPct, down, exactSum=false;
      if(fresh){
        downPct=20;
        down=Math.round(priceN*0.2);
      }else if(downMode==="sum" || (sumEl && !pctEl)){
        const typed=sumEl?kmVal("cDown", NaN):NaN;
        down=Number.isFinite(typed)?typed:(sticky!=null?sticky:Math.round(priceN*0.2));
        downPct=priceN>0?Math.round(down*1000/priceN)/10:0;
      }else if(pctEl && !sumEl){
        downPct=kmVal("cDownPct", keep.pct!=null?keep.pct:20);
        exactSum=keep.pct===downPct && sticky!=null && keep.price===priceN;
        down=exactSum?sticky:Math.round(priceN*Math.max(0,downPct)/100);
      }else{
        downPct=keep.pct!=null?keep.pct:20;
        exactSum=keep.pct===downPct && sticky!=null && keep.price===priceN;
        down=exactSum?sticky:Math.round(priceN*Math.max(0,downPct)/100);
      }
      down=Math.max(0, Math.round(Number(down)||0));
      if(priceN>0) down=Math.min(priceN, down);
      if(exactSum && sticky!=null) down=sticky;
      if(persist!==false) kmDownKeep={sum:down, pct:downPct, price:priceN, mode:downMode};
      return {downMode, down, downPct};
    }
    function kmChipGroups(active){
      const groups={};
      const off={t4p:1,t7l:1,t9p:1,a8a:1,a8u:1,tt9ub:1};
      KM_MODELS.forEach(x=>{
        if(off[x.id]) return;
        const g=kmLineOf(x.id);
        (groups[g]=groups[g]||[]).push(x);
      });
      const line=(g,tone)=>groups[g]&&groups[g].length?`<div class="km-line tone-${tone}"><p class="stock-h">${escape(g)}</p><div class="km-grid">${groups[g].map(x=>`<button type="button" class="chip ${x.id===active?"on":""}" data-km-id="${x.id}">${escape(x.name)}<small>${x.brand} · РРЦ ${rub(x.rrc)}</small></button>`).join("")}</div></div>`:"";
      const slot=(cls,html)=>html?`<div class="km-slot ${cls}">${html}</div>`:"";
      const tests=(typeof TEST_SALE!=="undefined"?TEST_SALE:[]);
      const testSlot=tests.length?slot("s-test", `<div class="km-line tone-test"><p class="stock-h">Тесты в продаже · только PANGO</p><div class="km-grid">${tests.map(x=>`<button type="button" class="chip ${x.id===active?"on":""}" data-km-id="${x.id}">${escape(x.short)}<small>${x.priceTbd?"цена уточняется":"фикс "+rub(x.fix)}</small>${x.badge?`<small class="ts-badge">${escape(x.badge)}</small>`:""}</button>`).join("")}</div></div>`):"";
      return `<div class="km-board"><span class="km-brand tenet">TENET</span><span class="km-brand plus">TENET PLUS</span><span class="km-brand chery">CHERY</span>`
        +testSlot
        +slot("s-t4",`<div class="km-pair is-2">${line("T4","a")}${line("T4L","a")}</div>`)
        +slot("s-t7",line("T7","a"))
        +slot("s-c7",line("Tiggo 7 L","b"))
        +slot("s-t8",line("T8","a"))
        +slot("s-plus",`<div class="km-pair">${line("L4","c")}${line("L6","c")}</div>`)
        +slot("s-t9",line("TENET T9","a"))
        +slot("s-c9",line("Tiggo 9","b"))
        +slot("s-a8",line("TENET A8","a"))
        +slot("s-ca",line("Arrizo 8","b"))
        +`</div>`;
    }
    function kmPrioRecRows(cur, carPrice, downPct, months, extras, deal){
      const list=typeof STOCK!=="undefined"?STOCK:[];
      const price0=Number(carPrice)|| (cur&&cur.rrc)||0;
      const pct=Number(downPct)||20;
      const term=Number(months)||60;
      const extra=Number(extras)||0;
      const d=deal||{};
      const useTi=!!d.useTi;
      const spec=Math.max(0, Number(d.spec)||0);
      const dcTi=d.useDcTi?Math.max(0, Number(d.dcTi)||0):0;
      const dcCr=d.useDcCr?Math.max(0, Number(d.dcCr)||0):0;
      const downSum=d.downMode==="sum"?Math.max(0, Number(d.down)||0):null;
      const finDelta=d.useLoan?Number(d.finDelta)||0:0;
      const refPay=typeof calcPay==="function"?calcPay(price0+extra, Math.round(price0*pct/100), term, 10):0;
      const prioOff=new Set((typeof TERMS_PRIO!=="undefined"?TERMS_PRIO:[]).filter(r=>r.sold||r.reserved).map(r=>r.vin));
      return list.filter(c=>PRIO_VINS.has(c.vin) && c.vin!==kmVin && !c.reserved && !c.sold && !prioOff.has(c.vin) && !(typeof stockIsDemo==="function"?stockIsDemo(c):c.demo)).map(c=>{
        const id=typeof kmPickId==="function"?kmPickId(c,""):(typeof kmIdFromCar==="function"?kmIdFromCar(c):"");
        const mm=KM_MODELS.find(x=>x.id===id);
        const rrc=mm?mm.rrc:(Number(c.price)||price0);
        const tiAmt=useTi?(mm&&mm.ti||0):0;
        const crAmt=mm&&mm.cr||0;
        const discount=tiAmt+spec+dcTi+dcCr+crAmt;
        const sale=Math.max(0, rrc-discount);
        const down=downSum!=null?Math.max(0, Math.min(sale, downSum)):Math.round(sale*Math.max(0,pct)/100);
        const pctUsed=sale>0?Math.round(down*1000/sale)/10:pct;
        const group=typeof kmRateGroup==="function"?kmRateGroup(mm||cur):"t4l_t7";
        const look=typeof kmBankRate==="function"?(function(l){return l&&l.na?kmBankRate("sovcom", group, term, pctUsed):l;})(kmBankRate("sber", group, term, pctUsed)):{rate:10, term};/*chery-t7l*/
        const pay=typeof calcPay==="function"?calcPay(sale+extra, down, look.term||term, look.rate):0;
        const f=mm && typeof fleetOf==="function"?fleetOf(mm.id):null;
        const canSub=!!(f && (f.sub||0)>0 && mm);
        let priceSub=0, paySub=0;
        if(canSub){
          const tiFleet=useTi?(typeof FLEET_TI==="number"?FLEET_TI:50000):0;
          priceSub=Math.max(0, (f.tidy||f.rrc)-tiFleet-(f.sub||0));
          const downShow=Math.max(0, Math.min(priceSub, down));
          const downCar=Math.max(0, downShow-200000);
          const subTerm=Math.min(Math.max(1, term), 84);
          paySub=typeof calcPay==="function"?calcPay(priceSub+finDelta, downCar, subTerm, typeof fleetRateOf==="function"?fleetRateOf(mm):19.2):0;
        }
        return {c, mm, price:sale, pay, paySub, priceSub, crAmt, d:Math.abs(sale-price0)+Math.abs(pay-refPay)};
      }).sort((a,b)=>a.d-b.d).slice(0,4);
    }
    function kmSideList(m, carPrice, downPct, months, extras, deal){
      const cars=kmStockCars(m).slice().sort((a,b)=>{
        const pa=PRIO_VINS.has(a.vin)?0:1;
        const pb=PRIO_VINS.has(b.vin)?0:1;
        if(pa!==pb) return pa-pb;
        if(a.status!==b.status) return a.status==="in"?-1:1;
        return (a.color||"").localeCompare(b.color||"");
      });
      const inn=cars.filter(c=>c.status==="in");
      const way=cars.filter(c=>c.status==="way");
      const hideRec=!!(m&&m.id==="t4lmt");/*t4lmt-no-rec: у механики нет блока «Рекомендуем»*/
      const recs=hideRec?[]:kmPrioRecRows(m, carPrice!=null?carPrice:m.rrc, downPct!=null?downPct:20, months!=null?months:60, extras||0, deal);
      const hereVins=new Set(cars.map(c=>c.vin));
      const recVins=new Set(recs.map(r=>r.c.vin));
      const recOther=recs.filter(r=>!hereVins.has(r.c.vin));
      const carBtn=(c)=>{
        const prio=PRIO_VINS.has(c.vin);
        const rec=recVins.has(c.vin) || prio;
        const on=kmVin===c.vin;
        const st=c.status==="in"?"в наличии":"в пути";
        return `<button type="button" class="stock-car${prio?" prio":""}${rec?" rec":""}${(typeof carIsMpt==="function"?carIsMpt(c):c.mpt)?" mpt":""}${(typeof carIsCorp==="function"?carIsCorp(c):(c.corp||(typeof kmIsCorp==="function"&&kmIsCorp(c.vin))))?" corp":""}${c.demo?" demo":""}${c.invoice?" invoice":""}${on?" on":""}" data-km-vin="${escape(c.vin)}">
          <b>${escape(c.color||"—")} · ${escape(c.trim||"")}${prio?" · приоритет":""}${(typeof EXCL_FIX!=="undefined"&&EXCL_FIX[c.vin])?" · СУПЕРСПЕЦ":""}</b>
          ${(typeof EXCL_FIX!=="undefined"&&EXCL_FIX[c.vin])?`<span class="mpt-tag super-tag">СУПЕРСПЕЦ</span>`:(c.invoice?`<span class="mpt-tag inv-tag">Спец инвойс</span>`:"")}${(typeof carIsCorp==="function"?carIsCorp(c):(c.corp||(typeof kmIsCorp==="function"&&kmIsCorp(c.vin))))?`<span class="mpt-tag corp-tag">Корп · лизинг</span>`:""}${c.demo?`<span class="mpt-tag demo-tag">ДЕМО</span>`:""}
          <span class="vin">${escape(c.vin)}</span>
          <span class="stock-meta">${st}${(typeof EXCL_FIX!=="undefined"&&EXCL_FIX[c.vin])?" · СУПЕРСПЕЦ":(c.invoice?" · спец инвойс":"")}${(typeof carIsCorp==="function"?carIsCorp(c):c.corp)?" · корп":""}${c.demo?" · ДЕМО":""}${c.note?" · "+escape(c.note):""}</span>
        </button>`;
      };
      if(!cars.length && !recOther.length){
        return `<div class="card stock-side"><p class="eyebrow">В наличии · ${escape(m.name)}</p><p class="lead" style="max-width:none">Нет этой комплектации в наличии и в пути.</p></div>`;
      }
      const recBlock=!recOther.length?"":recOther.map(r=>{
          const st=r.c.status==="in"?"в наличии":"в пути";
          return `<button type="button" class="stock-car prio rec${(typeof carIsMpt==="function"?carIsMpt(r.c):r.c.mpt)?" mpt":""}${(typeof carIsCorp==="function"?carIsCorp(r.c):r.c.corp)?" corp":""}" data-km-vin="${escape(r.c.vin)}">
            <b>${escape((r.mm&&r.mm.name)||r.c.name)} · ${escape(r.c.color||"—")}</b>
            ${(typeof carIsCorp==="function"?carIsCorp(r.c):r.c.corp)?`<span class="mpt-tag corp-tag">Корп · лизинг</span>`:""}
            <span class="vin">${escape(r.c.vin)} · ${escape(r.c.trim||"")} · ${st}</span>
            <span class="stock-meta">Со скидками ${rub(r.price)}${r.crAmt?` · прямая ${rub(r.crAmt)}`:""} · платёж ~${rub(Math.round(r.pay))} ₽</span>
            ${r.paySub?`<span class="stock-meta">Корп. матрица + субсидия ${rub(r.priceSub)} · платёж ~${rub(Math.round(r.paySub))} ₽</span>`:""}
          </button>`;
        }).join("");
      const recCard=recBlock?`<div class="card stock-rec"><p class="eyebrow">Рекомендуем</p>${recBlock}</div>`:"";
      const stockCard=cars.length?`<div class="card stock-side"><p class="eyebrow">В наличии · ${escape(m.name)}</p><p class="lead" style="max-width:none;margin:0 0 10px">${inn.length} в салоне · ${way.length} в пути.</p>${inn.length?`<p class="stock-h">Эта комплектация · ${inn.length}</p>`+inn.map(c=>carBtn(c)).join(""):""}${way.length?`<p class="stock-h">В пути · ${way.length}</p>`+way.map(c=>carBtn(c)).join(""):""}</div>`:"";
      return recCard+stockCard;
    }
    function kmPrioRecs(cur, carPrice, downPct, months, extras){
      return "";
    }
