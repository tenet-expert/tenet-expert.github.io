    function salonLabel(s){
      const t=String(s||"");
      if(/korichnev/i.test(t)) return "Brown";
      if(/коричнев/i.test(t)) return "Brown";
      return t;
    }
    function stockRrc(r){
      if(r && r.rrc) return Number(r.rrc)||0;
      let id="";
      if(typeof kmIdFromCar==="function") id=kmIdFromCar(r)||"";
      if(!id){
        const t=String(r&&r.trim||"").toLowerCase();
        const m=r&&r.model||"";
        if(m==="t4") id="t4p";
        else if(m==="t4l"){
          if(t.includes("4wd")&&t.includes("прайм")) id="t4lp4";
          else if(t.includes("4wd")) id="t4la4";
          else if(t.includes("прайм")) id="t4lp";
          else id="t4la";
        }
        else if(m==="t7"){
          if(t.includes("4wd")&&t.includes("прайм")) id="t7p4";
          else if(t.includes("4wd")) id="t7a4";
          else if(t.includes("прайм")) id="t7p";
          else id="t7a";
        }else if(m==="t8"){
          if(t.includes("ультра")) id="t8u4";
          else if(t.includes("4wd")) id="t8p4";
          else if(t.includes("прайм")) id="t8p";
          else id="t8a";
        }else if(m==="tt9") id=t.includes("прайм")?"tt9p":"tt9u";
        else if(m==="t9") id=t.includes("прайм")?"t9p":"t9u";
        else if(m==="ta8") id=(t.includes("ultra")||t.includes("ультра")||t.includes("2.0"))?"ta8u":"ta8p";
        else if(m==="a8"){
          if(t.includes("ультра")) id="a8u";
          else if(t.includes("актив")) id="a8a";
          else id="a8p";
        }else if(m==="t7l") id="t7l";
      }
      if(typeof KM_MODELS!=="undefined"){
        const line=(KM_MODELS.find(x=>x.id===id)||{});
        if(line.rrc) return line.rrc;
      }
      const map={t4p:2449000,t4la:2329000,t4lp:2479000,t4la4:2504000,t4lp4:2670000,t7a:2830000,t7p:2985000,t7a4:2990000,t7p4:3190000,t8a:3099000,t8p:3299000,t8p4:3630000,t8u4:3885000,tt9p:3949000,tt9u:4299000,t9p:4335000,t9u:4640000,ta8p:2999000,ta8u:3499000,a8a:2865000,a8p:3060000,a8u:3275000,t7l:2735000};
      return map[id]||0;
    }
    function stockIsDemo(c){
      if(!c) return false;
      if(c.demo) return true;
      const v=String(c.vin||"").toUpperCase();
      return v==="EDXGD34B2TE109064" || v==="EDXGB32B0TE110108";
    }
    function stockBadges(r){
      const bits=[];
      bits.push(`<span class="st ${r.status}">${(ST_LABEL&&ST_LABEL[r.status])||r.status}</span>`);
      const superSpec=typeof EXCL_FIX!=="undefined" && !!EXCL_FIX[r.vin] && r.model==="t4l";
      const wayDual=r.status==="way" && (r.model==="t8"||r.model==="t9");
      if(superSpec) bits.push(`<span class="st super">СУПЕРСПЕЦ</span>`);
      else if(wayDual) bits.push(`<span class="st inv">Спец</span> <span class="st mpt">Директ/флит</span>`);
      else if(r.invoice) bits.push(`<span class="st inv">Спец инвойс</span>`);
      else {
        if(typeof carIsMpt==="function"?carIsMpt(r):r.mpt) bits.push(`<span class="st mpt">МПТ</span>`);
        if(typeof carIsCorp==="function"?carIsCorp(r):(r.corp || (typeof CORP_VINS!=="undefined" && CORP_VINS.has(r.vin)))) bits.push(`<span class="st corp">Корпоративный</span>`);
      }
            if(r.demo) bits.push(`<span class="st demo">ДЕМО</span>`);
      return bits.join(" ");
    }
    function stockYear(c){
      const code=(String(c&&c.vin||"")[9]||"").toUpperCase();
      const vinYear={A:2010,B:2011,C:2012,D:2013,E:2014,F:2015,G:2016,H:2017,J:2018,K:2019,L:2020,M:2021,N:2022,P:2023,R:2024,S:2025,T:2026,V:2027,W:2028,X:2029,Y:2030};
      if(vinYear[code]) return vinYear[code];
      const prod=String(c&&c.prod||"");
      const m=prod.match(/(20\d{2})/);
      return m?Number(m[1]):0;
    }
    function stockTrimRank(t){
      const s=String(t||"").toLowerCase();
      let r=50;
      if(s.includes("актив")||s.includes("active")) r=10;
      else if(s.includes("прайм")||s.includes("prime")) r=20;
      else if(s.includes("ультра")||s.includes("ultra")) r=30;
      if(s.includes("4wd")) r+=3;
      else if(s.includes("2wd")) r+=1;
      if(s.includes("7 мест")) r+=1;
      return r;
    }

    function stockTrimName(t){
      const s=String(t||"").trim();
      return s||"Без комплектации";
    }
    function stockVinTail(vin){
      const v=String(vin||"").toUpperCase();
      if(!v) return "";
      return v.length<=8?v:v.slice(-8);
    }
    function stockStay(r){
      const note=String(r&&r.note||"");
      const m=note.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      let days=null;
      if(m){
        const dt=new Date(Number(m[3]), Number(m[2])-1, Number(m[1]));
        const now=new Date();
        const a=new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const b=new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
        if(!isNaN(b.getTime())) days=Math.max(0, Math.round((a-b)/86400000));
      }
      const way=!!(r&&r.status==="way");
      const label=way?"в пути":(m?("в салоне с "+m[1]+"."+m[2]):"в салоне");
      const daysTxt=days==null?"":(days+" дн.");
      return {label:label, daysTxt:daysTxt, line:[label, daysTxt].filter(Boolean).join(" · ")};
    }
    function stockCmp(a,b){
      const dir=(typeof stockSortDir==="number"?stockSortDir:1)||1;
      const key=(typeof stockSort==="string"&&stockSort)||"trim";
      let d=0;
      if(key==="price") d=stockRrc(a)-stockRrc(b);
      else if(key==="color") d=String(a.color||"").localeCompare(String(b.color||""),"ru");
      else d=stockTrimName(a.trim).localeCompare(stockTrimName(b.trim),"ru");
      if(!d) d=String(a.color||"").localeCompare(String(b.color||""),"ru");
      if(!d) d=String(a.vin||"").localeCompare(String(b.vin||""));
      return d*dir;
    }
    function stockTrimGroups(rows){
      const map={};
      rows.forEach(r=>{
        const t=String(r.trim||"").trim()||"Без комплектации";
        (map[t]=map[t]||[]).push(r);
      });
      const groups=Object.keys(map).map(trim=>({trim, rows:map[trim].slice().sort(stockCmp)}));
      const dir=(typeof stockSortDir==="number"?stockSortDir:1)||1;
      const key=(typeof stockSort==="string"&&stockSort)||"trim";
      groups.sort((A,B)=>{
        if(key==="price") return (Math.min.apply(null,A.rows.map(stockRrc))-Math.min.apply(null,B.rows.map(stockRrc)))*dir;
        if(key==="color") return String((A.rows[0]&&A.rows[0].color)||"").localeCompare(String((B.rows[0]&&B.rows[0].color)||""),"ru")*dir;
        return stockTrimName(A.trim).localeCompare(stockTrimName(B.trim),"ru")*dir;
      });
      return groups;
    }
    function stockIds(byModel){
      const modelOrder=["t4","t4l","t7","t8","tt9","t9","t7l","ta8","a8"];
      const ids=modelOrder.filter(id=>byModel[id]);
      const key=(typeof stockSort==="string"&&stockSort)||"trim";
      const dir=(typeof stockSortDir==="number"?stockSortDir:1)||1;
      if(key==="trim") return ids;
      const nums=(id,fn,how)=>{
        const vals=(byModel[id]||[]).map(fn).filter(v=>v||v===0);
        if(!vals.length) return how==="max"?-1:1e15;
        return how==="max"?Math.max.apply(null,vals):Math.min.apply(null,vals);
      };
      return ids.slice().sort((a,b)=>{
        let d=0;
        if(key==="price") d=nums(a,stockRrc,"min")-nums(b,stockRrc,"min");
        else if(key==="year") d=nums(a,stockYear,"max")-nums(b,stockYear,"max");
        else if(key==="color"){
          const ca=((byModel[a]||[]).slice().sort(stockCmp)[0]||{}).color||"";
          const cb=((byModel[b]||[]).slice().sort(stockCmp)[0]||{}).color||"";
          d=String(ca).localeCompare(String(cb),"ru");
        }
        if(!d) d=modelOrder.indexOf(a)-modelOrder.indexOf(b);
        return d*dir;
      });
    }
    function stockOpened(key, fallback){
      if(typeof stockOpen==="object" && stockOpen && Object.prototype.hasOwnProperty.call(stockOpen, key)) return !!stockOpen[key];
      return !!fallback;
    }
    function stockTone(color){
      const c=String(color||"").toLowerCase().replace(/ё/g,"е");
      if(c.includes("черн")) return "tone-black";
      if(c.includes("бел")) return "tone-white";
      if(c.includes("оранж")||c.includes("апельсин")) return "tone-orange";
      if(c.includes("крас")) return "tone-red";
      if(c.includes("зелен")) return "tone-green";
      if(c.includes("голуб")||c.includes("син")) return "tone-blue";
      if(c.includes("сереб")) return "tone-silver";
      if(c.includes("bamboo")||c.includes("бамбу")) return "tone-bamboo";
      if(c.includes("светл")) return "tone-light";
      if(c.includes("сер")) return "tone-gray";
      return "";
    }
    function stockCard(r){
      const price=stockRrc(r);
      const stay=stockStay(r);
      const tail=stockVinTail(r.vin);
      const reservedCls=r.reserved?" is-reserved":"";
      const reservedBadge=r.reserved?`<span class="st reserved">Забронирован</span>`:"";
      const tone=stockTone(r.color);
      const superOn=typeof EXCL_FIX!=="undefined"&&EXCL_FIX[r.vin]&&r.model==="t4l";
      const notes=[];
      if(typeof PANGO_ONLY!=="undefined"&&PANGO_ONLY[r.vin]) notes.push("спеццена · сотрудник · 1 хоз ГИБДД · 500 км · только PANGO");
      if(superOn) notes.push("СУПЕРСПЕЦ "+Math.round(EXCL_FIX[r.vin].cash/1000)+" нал / "+Math.round(EXCL_FIX[r.vin].ti/1000)+" с ТИ");
      if(typeof KM_FORK!=="undefined"&&KM_FORK[r.vin]) notes.push("КМ "+KM_FORK[r.vin].ti+" тыс. с трейд-ин · "+KM_FORK[r.vin].cash+" без");
      if(r.note) notes.push(r.note);
      const open=(typeof stockCardVin==="string" && stockCardVin && stockCardVin===r.vin)?" open":"";
      const priceTxt=price?rub(price)+" ₽":"—";
      const model=r.name||"";
      const trim=r.trim||"";
      function stockSalonOf(car){
        const mm=String(car&&car.model||"");
        const nn=String(car&&car.name||"");
        const tt=String(car&&car.trim||"").toLowerCase().replace(/ё/g,"е");
        const t7p=(mm==="t7"||nn==="T7") && (tt.includes("прайм")||tt.includes("prime"));
        const t9u=(mm==="t9"||mm==="tt9"||nn==="T9") && (tt.includes("ультра")||tt.includes("ultra"));
        if(!t7p && !t9u) return "";
        const s=String(car&&car.salon||"").toLowerCase().replace(/ё/g,"е");
        if(s.includes("черно-корич")||s.includes("brown")||s.includes("коричн")||s.includes("korich")) return "brown";
        if(s.includes("black")||s.includes("черн")) return "black";
        return "";
      }
      const salon=stockSalonOf(r);
      const swatch=salon?`<div class="st-swatch st-swatch-split"><span class="st-body">${escape(r.color||"")}</span><span class="st-salon st-salon-${salon}">салон: ${salon==="brown"?"коричневый":"чёрный"}</span></div>`:`<div class="st-swatch">${escape(r.color||"")}</div>`;
      return `<article class="st-row${tone?" "+tone:""}${reservedCls}${r.invoice?" is-invoice":""}${r.taxi?" is-taxi":""}${open}" data-st-card data-vin="${escape(r.vin||"")}">
        ${r.taxi?`<i class="st-taxi-dot" title="Подходит для такси" aria-label="Подходит для такси"></i>`:""}
        ${swatch}
        <div class="st-face">
          <b class="st-name">${escape(model)}${superOn?" · СУПЕРСПЕЦ":""}</b>
          <span class="st-trim">${escape(trim||"—")}</span>
          <span class="st-tail">${tail?escape(tail):""}</span>
          <span class="st-when">${escape(stay.line)}</span>
          <b class="st-price">${priceTxt}</b>
          <div class="st-flags-mini">${stockBadges(r)}${reservedBadge}</div>
        </div>
        <div class="st-more">
          <p class="st-keep"><b>${escape(model)}</b>${trim?" · "+escape(trim):""}</p>
          <p class="st-keep-price">${priceTxt}</p>
          <div class="st-flags-mini">${stockBadges(r)}${reservedBadge}</div>
          <p class="st-vin">${escape(r.vin||"")}</p>
          ${notes.length?`<p class="st-notes">${escape(notes.join(" · "))}</p>`:""}
          <button type="button" class="chip st-calc" data-km-vin="${escape(r.vin)}">Калькулятор</button>
        </div>
      </article>`;
    }

    const TEST_SALE = [
      {id:"tst4", short:"Tiggo 4", model:"CHERY Tiggo 4", vin:"LVVDB21B8RC106478", rrc:2395000, tune:164200, year:2024, km:4983, fix:1930000},
      {id:"tst9", short:"Tiggo 9", model:"CHERY Tiggo 9", vin:"LVTDD24B9RG094198", rrc:4640000, tune:220000, year:2024, km:3853, fix:3400000},
      {id:"tsa8", short:"Arrizo 8", model:"CHERY Arrizo 8", vin:"LVVDC21B2RD562966", rrc:3260000, tune:230000, year:2024, km:4970, fix:2230000},
      {id:"tst7l", short:"Tiggo 7 L", model:"CHERY TIGGO 7 L", trim:"1.6T DCT Prime", vin:"EDEDB21B3SD714716", year:2025, color:"GX Светло-серый", salon:"Коричневый", km:40000, badge:"сдана в трейд-ин", priceTbd:true},
    ];
    function testSaleOf(id){ return (typeof TEST_SALE!=="undefined" && TEST_SALE.find(x=>x.id===id)) || null; }
    function stockVinNorm(s){
      return String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
    }
    function stockTestHtml(){
      const q=stockVinNorm(typeof stockVin==="string"?stockVin:"");
      const cars=(typeof TEST_SALE!=="undefined"?TEST_SALE:[]).filter(c=>!q || stockVinNorm(c.vin).indexOf(q)>=0);
      if(!cars.length) return "";
      const rows=cars.map(c=>`<tr>
        <td><b>${escape(c.model)}</b>${c.trim?`<br/><small>${escape(c.trim)}</small>`:""}${c.color?`<br/><small>${escape(c.color)}${c.salon?" · салон "+escape(String(c.salon).toLowerCase()):""}</small>`:""}${c.badge?`<br/><span class="ts-badge">${escape(c.badge)}</span>`:""}</td>
        <td>${escape(c.vin)}</td>
        <td>${c.priceTbd?"цена уточняется":rub(c.rrc)+" ₽"}</td>
        <td>${c.priceTbd?"—":rub(c.tune)+" ₽"}</td>
        <td>${c.year}</td>
        <td>${rub(c.km)} км</td>
        <td>${c.priceTbd?"цена уточняется":rub(c.fix)+" ₽"}</td>
        <td><button type="button" class="chip" data-km-id="${c.id}">Калькулятор</button></td>
      </tr>`).join("");
      return `<div class="card"><p class="eyebrow">Тесты в продаже</p><h3 style="margin:4px 0 8px">Цена фикс</h3><p class="tune-note">Как в таблице отдела. Продажа на Авито, только через PANGO. Скидки директа и флита не действуют, тюнинг уже в машине.</p><div class="tune-scroll"><table class="tune-table test-sale"><thead><tr><th>Модель</th><th>VIN</th><th>Цена розница</th><th>Сумма тюнинга</th><th>Год</th><th>Пробег</th><th>Цена фикс</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
    }
    /*stock-taxi-block v1: Logicstars Confirm.svg tooltip «Такси»; red BallRed is separate.*/
    function stockTaxiBlock(rows){
      const cars=(rows||[]).filter(r=>r&&r.taxi===true);
      if(!cars.length || (typeof isAo==="function" && isAo())) return "";
      const groups={};
      cars.forEach(r=>{(groups[r.model]||(groups[r.model]=[])).push(r);});
      const order=["t4","t4l","t7","t8","tt9","t9","t7l","ta8","a8","pl4","pl6"];
      const titles={t4:"T4",t4l:"T4L",t7:"T7",t8:"T8",tt9:"T9",t9:"Tiggo 9",t7l:"Tiggo 7 L",ta8:"A8",a8:"Arrizo 8",pl4:"L4",pl6:"L6"};
      const brands={t9:"CHERY",t7l:"CHERY",a8:"CHERY",pl4:"TENET PLUS",pl6:"TENET PLUS"};
      const ids=Object.keys(groups).sort((a,b)=>(order.indexOf(a)<0?999:order.indexOf(a))-(order.indexOf(b)<0?999:order.indexOf(b)));
      const models=ids.map(id=>{ /* syntax guard: balanced comparator parentheses */
        const rows=groups[id].slice().sort((a,b)=>{
          const trimCmp=String(a.trim||"").localeCompare(String(b.trim||""),"ru");
          const colorCmp=String(a.color||"").localeCompare(String(b.color||""),"ru");
          const vinCmp=String(a.vin||"").localeCompare(String(b.vin||""));
          return trimCmp || colorCmp || vinCmp;
        });
        return `<div class="st-taxi-model"><p class="eyebrow">${escape(brands[id]||"TENET")} · ${escape(titles[id]||id.toUpperCase())}</p><div class="st-list">${rows.map(stockCard).join("")}</div></div>`;
      }).join("");
      return `<section class="card st-taxi-block" id="taxi-block" data-stock-taxi>
        <p class="eyebrow">Подходят для работы в такси</p>
        <h3>Такси</h3>
        <p class="tune-note">По зелёной метке «Такси» в Logic Star. ${cars.length} авто · ${cars.filter(x=>x.status==="in").length} в наличии · ${cars.filter(x=>x.status==="way").length} в пути.</p>
        <div id="taxi-stock-list" class="st-taxi-models">${models}</div>
      </section>`;
    }
    function stock(){
      if(needAuth()) return login();
      if(typeof stockSort!=="string" || stockSort==="year") stockSort="trim";
      if(typeof stockSortDir!=="number") stockSortDir=1;
      if(typeof stockOpen!=="object" || !stockOpen) stockOpen={};
      if(typeof stockInv!=="string") stockInv="all";
      if(typeof stockCardVin!=="string") stockCardVin="";
      const meta=typeof STOCK_META==="object"?STOCK_META:{updated:"11.09.2026"};
      const sale=(typeof STOCK!=="undefined"?STOCK:[]);
      const q=stockVinNorm(typeof stockVin==="string"?stockVin:"");
      const invOk=x=>stockInv==="inv"?!!x.invoice:(stockInv==="direct"?!x.invoice:true);
      const list=sale.filter(x=>{
        if(q) return stockVinNorm(x.vin).indexOf(q)>=0;
        if(stockFilter!=="all" && x.model!==stockFilter) return false;
        if(stockStatus==="test") return false;
        if(stockStatus==="taxi" && !x.taxi) return false;
        if(stockStatus!=="all" && stockStatus!=="taxi" && x.status!==stockStatus) return false;
        if(!invOk(x)) return false;
        return true;
      });
      const modelScoped=stockFilter==="all"?sale:sale.filter(x=>x.model===stockFilter);
      const statusScoped=modelScoped.filter(invOk);
      const scoped=statusScoped;
      const nIn=statusScoped.filter(x=>x.status==="in").length;
      const nWay=statusScoped.filter(x=>x.status==="way").length;
      const nTaxi=statusScoped.filter(x=>x.taxi).length;
      const invScoped=modelScoped.filter(x=>stockStatus==="all"||stockStatus==="test"||x.status===stockStatus);
      const nInv=invScoped.filter(x=>!!x.invoice).length;
      const nDir=invScoped.filter(x=>!x.invoice).length;
      const byModel={};
      list.forEach(r=>{ (byModel[r.model]=byModel[r.model]||[]).push(r); });
      const ids=stockIds(byModel);
      const sorts=[["price","Цена"],["color","Цвет"],["trim","Комплектация"]];
      const sortBtns=sorts.map(([k,lab])=>{
        const on=stockSort===k;
        const dir=on?stockSortDir:1;
        const arrow=dir<0?" ↓":" ↑";
        return `<button type="button" class="chip ${on?"on":""}" data-stock-sort="${k}">${lab}${arrow}</button>`;
      }).join("");
      const testOn=stockStatus==="test" && !q;
      const stockBody = testOn ? stockTestHtml() : list.length
        ? `<div class="st-board">`+ids.map(id=>{
            const titles={t4:["TENET","T4"],t4l:["TENET","T4L"],t7:["TENET","T7"],t8:["TENET","T8"],tt9:["TENET","T9"],t9:["CHERY","Tiggo 9"],t7l:["CHERY","Tiggo 7 L"],ta8:["TENET","A8"],a8:["CHERY","Arrizo 8"]};
            const known=titles[id];
            const base=MODELS[id]||{id,brand:"TENET",name:id.toUpperCase()};
            const m=known?Object.assign({},base,{brand:known[0],name:known[1]}):base;
            const rows=byModel[id];
            const inn=rows.filter(x=>x.status==="in").length;
            const way=rows.filter(x=>x.status==="way").length;
            const bits=[];
            if(inn) bits.push(inn+" в наличии");
            if(way) bits.push(way+" в пути");
            const opened = stockOpened("m:"+id, !!q || stockFilter===id || ids.length===1);
            const groups=stockTrimGroups(rows);
            const trims=groups.map(g=>{
              const prices=g.rows.map(stockRrc).filter(Boolean);
              const from=prices.length?Math.min.apply(null,prices):0;
              const tkey="t:"+id+"|"+g.trim;
              const tOpen=stockOpened(tkey, !!q || groups.length===1);
              return `<details class="st-trim" data-acc="${escape(tkey)}" ${tOpen?"open":""}>
                <summary>
                  <b>${escape(g.trim)}</b>
                  <span class="st-meta"><span class="st-count">${g.rows.length}${from?" · от "+rub(from)+" ₽":""}</span><i class="st-chev" aria-hidden="true"></i></span>
                </summary>
                <div class="st-list">${g.rows.map(stockCard).join("")}</div>
              </details>`;
            }).join("");
            const tone=m.brand==="CHERY"?" chery":"";
            const few=rows.length<=4?" is-few":"";
            return `<details class="st-acc${tone}${few}" data-acc="m:${id}" ${opened?"open":""}>
              <summary>
                <span class="st-id"><small>${escape(m.brand)}</small><b>${escape(m.name)}</b></span>
                <span class="st-meta"><span class="st-count">${rows.length}${bits.length?" · "+bits.join(" · "):""}</span><i class="st-chev" aria-hidden="true"></i></span>
              </summary>
              <div class="st-trims">${trims}</div>
            </details>`;
          }).join("")+`</div>`
        : "";
      const tests = q ? stockTestHtml() : "";
            const body = (stockBody || tests) ? (testOn ? stockBody : stockBody+tests) : `<div class="card" style="margin-top:12px"><p>${q?"VIN не найден.":"По этому фильтру машин нет."}</p></div>`;
      const typed=escape(typeof stockVin==="string"?stockVin:"");
      return banner("Склад", `Logicstars · ${meta.updated}`, "TENET")+`
        <p class="lead">${q?"Поиск по VIN по складу и тестам. Хвост номера тоже подходит.":(stockStatus==="taxi"?"Авто с зелёной меткой «Такси» в Logicstars. Шашечка на карточке — подходит для такси.":(testOn?"Четыре теста. Цена в последней колонке фиксированная, продажа только через PANGO.":"Сначала модель, внутри — комплектация. Сортировка меняет порядок машин и групп."))}</p>
        <div class="st-sticky"><input id="stockVin" class="st-vin-search" type="search" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Поиск по VIN" value="${typed}"></div>
        <div class="study-pick st-filters">
          <button class="chip ${stockStatus==="all"?"on":""}" data-stock-st="all">Все · ${scoped.length}</button>
          <button class="chip ${stockStatus==="in"?"on":""}" data-stock-st="in">В наличии · ${nIn}</button>
          <button class="chip ${stockStatus==="way"?"on":""}" data-stock-st="way">В пути · ${nWay}</button>
          <button class="chip ${stockStatus==="taxi"?"on":""}" data-stock-st="taxi">Такси · ${nTaxi}</button>
          <button class="chip ${stockStatus==="test"?"on":""}" data-stock-st="test">Тесты в продаже · ${(typeof TEST_SALE!=="undefined"?TEST_SALE.length:0)}</button>
        </div>
        ${testOn?"":`<div class="study-pick st-filters st-inv">
          <button type="button" class="chip ${stockInv==="inv"?"on":""}" data-stock-inv="inv">Спец инвойс · ${nInv}</button>
          <button type="button" class="chip ${stockInv==="direct"?"on":""}" data-stock-inv="direct">Директ · ${nDir}</button>
        </div>`}
        ${testOn?"":`<div class="study-pick st-filters st-sorts">
          <span class="st-sort-lab">Сортировка</span>
          ${sortBtns}
        </div>`}
        ${body}`;
    }
