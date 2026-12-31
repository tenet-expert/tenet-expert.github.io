    const CORP_VINS = new Set([
      "EDXFB32B2TE041658",
      "EDXFB32B4TE041659",
      "EDXFB32B1TE087336",
      "EDXFB32B3TE091114",
      "EDXFD32B4TE092587",
      "EDXFD32B4TE092590"
    ]);
    const FLEET_BFS = {
      t9p:{name:"Tiggo 9 Prime 4WD",rrc:4335000,dealer:3895000,an:546000,client:3814800,prem:166900,km:49918,tidy:3789000,sub:241000,do:70000,casco:80000},
      t9u:{name:"Tiggo 9 Ultra 4WD",rrc:4640000,dealer:4200000,an:591000,client:4083200,prem:209600,km:48033,tidy:4049000,sub:241000,do:70000,casco:80000},
      a8a:{name:"Arrizo 8 Active",rrc:2865000,dealer:2649000,an:376000,client:2492550,prem:213750,km:44057,tidy:2489000,sub:150000,do:70000,casco:80000},
      a8p:{name:"Arrizo 8 Prime",rrc:3060000,dealer:2699000,an:491000,client:2570400,prem:189800,km:49016,tidy:2569000,sub:150000,do:70000,casco:80000},
      a8u:{name:"Arrizo 8 Ultra Black",rrc:3275000,dealer:2899000,an:596000,client:2685500,prem:279000,km:48361,tidy:2679000,sub:150000,do:70000,casco:80000},
      t4p:{name:"T4 Prime 2025",rrc:2449000,dealer:2369000,an:200000,client:2253080,prem:164900,km:36803,tidy:2249000,sub:120000,do:70000,casco:80000},
      t4la:{name:"T4L Active",rrc:2359000,dealer:2264000,an:95000,client:2231800,prem:74080,km:32033,tidy:2229000,sub:100000,do:70000,casco:80000},
      t4lp:{name:"T4L Prime",rrc:2509000,dealer:2414000,an:95000,client:2334420,prem:144460,km:24148,tidy:2309000,sub:100000,do:70000,casco:80000},
      t4la4:{name:"T4L Active 4WD",rrc:2549000,dealer:2454000,an:95000,client:2423800,prem:85280,km:33016,tidy:2419000,sub:100000,do:70000,casco:80000},
      t4lp4:{name:"T4L Prime 4WD",rrc:2699000,dealer:2604000,an:95000,client:2528100,prem:160300,km:40410,tidy:2529000,sub:100000,do:70000,casco:80000},
      t7a:{name:"T7 Active 2WD",rrc:2830000,dealer:2690000,an:331000,client:2462100,prem:284500,km:35656,tidy:2449000,sub:150000,do:70000,casco:80000},
      t7p:{name:"T7 Prime 2WD",rrc:3005000,dealer:2860000,an:456000,client:2614350,prem:305750,km:36680,tidy:2599000,sub:150000,do:70000,casco:80000},
      t7a4:{name:"T7 Active 4WD",rrc:3010000,dealer:2880000,an:461000,client:2618700,prem:321500,km:33197,tidy:2599000,sub:150000,do:70000,casco:80000},
      t7p4:{name:"T7 Prime 4WD",rrc:3210000,dealer:3065000,an:491000,client:2760600,prem:368600,km:43115,tidy:2749000,sub:150000,do:70000,casco:80000},
      t8a:{name:"T8 Active 2WD",rrc:3099000,dealer:2999000,an:310000,client:2789100,prem:271880,km:50721,tidy:2789000,sub:110000,do:70000,casco:80000},
      t8p:{name:"T8 Prime 2WD",rrc:3329000,dealer:3179000,an:430000,client:2900130,prem:354850,km:53156,tidy:2889000,sub:110000,do:70000,casco:80000},
      t8p4:{name:"T8 Prime 4WD",rrc:3660000,dealer:3495000,an:481000,client:3188100,prem:389500,km:52049,tidy:3179000,sub:110000,do:70000,casco:80000},
      t8u4:{name:"T8 Ultra 4WD",rrc:3915000,dealer:3735000,an:536000,client:3409950,prem:412750,km:38320,tidy:3379000,sub:110000,do:70000,casco:80000},
      tt9p:{name:"T9 Prime 5-seat",rrc:3979000,dealer:3829000,an:550000,client:3465630,prem:452350,km:34713,tidy:3429000,sub:190000,do:70000,casco:80000},
      tt9u:{name:"T9 Ultra 5-seat",rrc:4329000,dealer:4129000,an:600000,client:3727140,prem:497840,km:31016,tidy:3679000,sub:190000,do:70000,casco:80000},
      tt9ub:{name:"T9 Ultra 5-seat · Black/Brown",rrc:4349000,dealer:4149000,an:600000,client:3747140,prem:499840,km:31016,tidy:3699000,sub:190000,do:70000,casco:80000},
      tt9u7:{name:"T9 Ultra 7-seat",rrc:4479000,dealer:4229000,an:650000,client:3811650,prem:516330,km:46172,tidy:3779000,sub:190000,do:70000,casco:80000},
      tt9s7:{name:"T9 Prestige 7-seat",rrc:4699000,dealer:4349000,an:650000,client:3981650,prem:450330,km:49451,tidy:3949000,sub:190000,do:70000,casco:80000},
      ta8p:{name:"A8 Prime 1.6",rrc:2999000,dealer:2874000,an:400000,client:2639120,prem:294860,km:16279,tidy:2599000,sub:150000,do:70000,casco:80000},
      ta8u:{name:"A8 Ultra 2.0",rrc:3499000,dealer:3354000,an:500000,client:3044130,prem:379850,km:20369,tidy:2999000,sub:150000,do:70000,casco:80000},
      l4s:{name:"L4 Style",rrc:2540000,dealer:2438400,an:0,client:2235200,prem:0,km:0,tidy:2235200,sub:100000,do:70000,casco:80000},
      l4e:{name:"L4 Elegant",rrc:2690000,dealer:2582400,an:0,client:2313400,prem:0,km:0,tidy:2313400,sub:100000,do:70000,casco:80000},
      l6e:{name:"L6 Elegant",rrc:2890000,dealer:2745500,an:0,client:2456500,prem:0,km:0,tidy:2456500,sub:150000,do:70000,casco:80000},
      l6u:{name:"L6 Ultra",rrc:3060000,dealer:2907000,an:0,client:2584000,prem:0,km:0,tidy:2584000,sub:150000,do:70000,casco:80000}
    };
    const FLEET_TI = 100000;
    function fleetMonthsLeft(principal, payment, annual){
      if(!(principal>0)) return 0;
      const r=(Number(annual)||0)/100/12;
      const p=Number(payment)||0;
      if(!(p>0)) return null;
      if(r<=0) return Math.ceil(principal/p);
      if(p<=principal*r+1e-6) return null;
      const n=Math.log(p/(p-principal*r))/Math.log(1+r);
      const months=Math.ceil(n-1e-6);
      return months<1?1:months;
    }
    function fleetSubQuote(base, sub, down, doAmt, cascoAmt, months, limitPv){
      base=Math.max(0, Math.round(Number(base)||0));
      sub=Math.max(0, Math.min(base, Math.round(Number(sub)||0)));
      const price=Math.max(0, base-sub);
      const want=Math.max(0, Math.round(Number(down)||0));
      const doCasco=Math.max(0, Math.round(Number(doAmt)||0))+Math.max(0, Math.round(Number(cascoAmt)||0));
      const cap49=Math.round(base*0.49);
      const maxPv=Math.max(0, cap49-sub);
      const earlyCap=Math.round(base*0.25);
      const limited=!!limitPv && sub>0;
      let pv, early=0, earlyOver=0, pvExtras=0;
      if(limited){
        pv=Math.min(want, maxPv);
        const raw=Math.max(0, want-pv);
        const extrasFromRaw=Math.min(doCasco, raw);
        pvExtras=extrasFromRaw;
        const rawLeft=raw-extrasFromRaw;
        early=Math.min(rawLeft, earlyCap);
        earlyOver=rawLeft-early;
      }else{
        pv=Math.min(want, price+doCasco);
        pvExtras=Math.min(pv, doCasco);
      }
      const pvCar=Math.max(0, pv-(limited?0:pvExtras));
      const extrasCredit=Math.max(0, doCasco-pvExtras);
      const credit=Math.max(0, price-pvCar+extrasCredit);
      const term=Math.min(Math.max(1, Math.round(Number(months)||84)), 84);
      const rate=19.2;
      const pay=typeof calcPay==="function"?calcPay(credit+pvCar, pvCar, term, rate):0;
      let termAfter=term;
      if(early>0){
        const left=Math.max(0, credit-early);
        const n=fleetMonthsLeft(left, pay, rate);
        termAfter=n==null?term:Math.min(term, n);
      }
      const owe=Math.max(0, credit-early);
      const over=termAfter>0?pay*termAfter-owe:0;
      return {base, sub, price, cap49, maxPv, earlyCap, limited, want, pv, early, earlyOver, doCasco, pvExtras, pvCar, extrasCredit, credit, term, termAfter, rate, pay, over};
    }
    function fleetPaid(q){
      const deal=Math.max(0, Math.round((q&&q.credit)||0));
      const paid=Math.max(0, Math.round((q&&q.early)||0)+Math.round((q&&q.earlyOver)||0));
      return {deal, after:Math.max(0, deal-paid), pv:Math.max(0, Math.round((q&&q.pv)||0))};
    }
    function fleetBodyTop(q){
      const b=fleetPaid(q);
      return `<p class="calc-note">ПВ ${rub(b.pv)} · тело ${rub(b.after)} с учётом всех денег</p>`;
    }
    function fleetBodyRows(q){
      const b=fleetPaid(q);
      return `<div class="bank-row"><span>Тело на момент сделки</span><span class="pay">${rub(b.deal)}</span></div>`;
    }
    function fleetClientRow(q){
      return `<div class="bank-row client"><span>Цена для клиента</span><span class="pay">${rub(Math.max(0, Math.round((q&&q.price)||0)))}</span></div>`;
    }
    function fleetKeyRow(q){
      const key=Math.max(0, Math.round((q&&q.price)||0)+Math.round((q&&q.doCasco)||0));
      return `<div class="bank-row key"><span>Под ключ</span><span class="pay">${rub(key)}</span></div>`;
    }
    function fleetSubBreak(q, o){
      o=o||{};
      const rows=[];
      if(o.name) rows.push(`<div class="bank-row"><span>Комплектация</span><span class="pay">${escape(o.name)}</span></div>`);
      if(o.stock) rows.push(`<div class="bank-row"><span>На складе</span><span class="pay">${o.stock}</span></div>`);
      if(o.rrc!=null) rows.push(`<div class="bank-row"><span>РРЦ</span><span class="pay">${rub(o.rrc)}</span></div>`);
      rows.push(`<div class="bank-row"><span>${o.trade?"Флит + трейд-ин":"Флит"}</span><span class="pay">${rub(q.base)}</span></div>`);
      if(q.sub) rows.push(`<div class="bank-row"><span>Субсидия бренда</span><span class="pay">− ${rub(q.sub)}</span></div>`);
      rows.push(`<div class="bank-row"><span>Первый взнос</span><span class="pay">${rub(q.pv)}</span></div>`);
      rows.push(`<div class="bank-row"><span>из них каско и Д/О</span><span class="pay">${rub(q.pvExtras)}</span></div>`);
      rows.push(`<div class="bank-row"><span>ПВ в авто</span><span class="pay">${rub(q.pvCar)}</span></div>`);
      if(q.extrasCredit) rows.push(`<div class="bank-row"><span>Д/О и каско в кредите</span><span class="pay">${rub(q.extrasCredit)}</span></div>`);
      if(q.early) rows.push(`<div class="bank-row"><span>Досрочно · сокращает срок, не платёж</span><span class="pay">${rub(q.early)}</span></div>`);
      if(q.earlyOver) rows.push(`<div class="bank-row"><span>Сверх 25% в программу не входит</span><span class="pay">${rub(q.earlyOver)}</span></div>`);
      rows.push(`<div class="bank-row"><span>Тело с учётом всех денег клиента</span><span class="pay">${rub(fleetPaid(q).after)}</span></div>`);
      rows.push(fleetBodyRows(q));
      rows.push(fleetKeyRow(q));
      return `<div class="mpt-break">${rows.join("")}</div>`;
    }
    function fleetSubNote(q){
      const bits=[];
      if(q.limited) bits.push("ПВ "+rub(q.pv)+" + субсидия "+rub(q.sub)+" не больше 49% от "+rub(q.base));
      bits.push("Каско и Д/О "+rub(q.doCasco)+" из взноса");
      if(q.extrasCredit) bits.push(rub(q.extrasCredit)+" Д/О и каско остаются в кредите");
      if(q.early) bits.push(rub(q.early)+" досрочно: срок "+q.term+" → "+q.termAfter+" мес., платёж тот же. Потолок 25% ("+rub(q.earlyCap)+")");
      if(q.earlyOver) bits.push(rub(q.earlyOver)+" сверх 25% в программу не входит");
      return bits.join(". ")+".";
    }
    function isT8TwoWd(c){
      if(!c || c.invoice) return false;
      const vin=String(c.vin||"").toUpperCase();
      if(vin.indexOf("EDXGB32B")===0) return true;
      if(String(c.model||"").toLowerCase()!=="t8") return false;
      const t=String(c.trim||"").toLowerCase();
      if(t.includes("4wd")||t.includes("ультра")||t.includes("7 мест")) return false;
      return t.includes("2wd") || t.includes("актив") || t.includes("прайм") || !t;
    }
    function carIsMpt(c){ return !!(c && (c.mpt || (!c.invoice && isT8TwoWd(c)))); }
    function carIsCorp(c){ return !!(c && !c.invoice && (c.corp || (typeof CORP_VINS!=="undefined"&&CORP_VINS.has(c.vin)) || isT8TwoWd(c))); }
    function kmHasBrandSub(m){
      if(!m) return false;
      const f=typeof fleetOf==="function"?fleetOf(m.id):null;
      return !!(f && (f.sub||0)>0);
    }
    function kmIsCorp(vin){
      const v=String(vin||"");
      const car=(typeof STOCK!=="undefined"?STOCK:[]).find(x=>x.vin===v);
      if(car && car.invoice) return false;
      if(typeof isT8TwoWd==="function" ? isT8TwoWd(car||{vin:v}) : String(v).toUpperCase().indexOf("EDXGB32B")===0) return false;
      if(typeof CORP_VINS!=="undefined" && CORP_VINS.has(v)) return true;
      if(car && car.corp) return true;
      return false;
    }
    function stockIsDemo(c){
      if(!c) return false;
      if(c.demo) return true;
      const v=String(c.vin||"").toUpperCase();
      return v==="EDXGD34B2TE109064" || v==="EDXGB32B0TE110108";
    }
    function fleetOf(id){
      if(id==="t4lmt") return null;/*t4lmt-no-fleet: флита для МТ нет, T9 не подставляем*/
      return FLEET_BFS[id] || FLEET_BFS.t9u;
    }
    function fleetPayRows(list, payKey, overKey, months){
      return list.map(b=>{
        const yearsWant=Math.round(months/12);
        const yearsHave=Math.round(b.term/12);
        const note=b.termNote?b.termNote:(b.capped?`нет ${yearsWant} ${yearsWant===1?"года":"лет"} · считаем ${b.term} мес. (${yearsHave} ${yearsHave===1?"год":yearsHave<5?"года":"лет"})`: `${b.term} мес.`);
        const pay=Math.round(b[payKey]||0);
        const over=Math.round(b[overKey]||0);
        const isSov=b.id==="sovcom" || /совком/i.test(b.name||"");
        const isRed=b.id==="sber" || b.id==="otp" || /сбер/i.test(b.name||"") || /отп/i.test(b.name||"");
        const cls=isSov?"bank-row sovcom-priority":(isRed?"bank-row bank-pay-alert":"bank-row");
        const style=isSov?' style="background:#f3faf4;border-radius:10px;padding:12px 14px;margin:4px -6px;box-shadow:0 0 0 2px #1b7f3a"':(isRed?' style="background:#fdeeee;border-radius:10px;padding:12px 14px;margin:4px -6px;box-shadow:0 0 0 2px #b42318"':'');
        const payStyle=isSov?' style="font-size:20px;color:#146c2e"':(isRed?' style="font-size:20px;color:#b42318"':'');
        return `<div class="${cls}"${style}><span><b>${escape(b.name)}</b><br/><small>${b.rate}% · ${note} · переплата ~${rub(over)}</small></span><span class="pay"${payStyle}>${rub(pay)} ₽</span></div>`;
      }).join("");
    }
    function fleetCreditBox(price, m, f, useFleet, useTi, mode){
      const isSub=mode==="sub";
      const base=Math.max(0, Math.round((useFleet?(f.tidy||f.rrc):(f.rrc||0))-(useTi?FLEET_TI:0)));
      const subAmt=isSub?Math.max(0, Math.round((f&&f.sub)||0)):0;
      const months=typeof kmVal==="function"?kmVal("cMonths", 84):84;
      const _down=typeof kmDownRead==="function"?kmDownRead(base, false, false):null;
      const downMode=_down?_down.downMode:(typeof kmStr==="function"?kmStr("cDownMode","sum"):"sum");
      let downPct=_down?_down.downPct:20;
      let down=_down?_down.down:Math.round(base*0.2);
      const addons=typeof kmVal==="function"?kmVal("kmDo", 130000):130000;
      const pack=typeof kmVal==="function"?kmVal("kmPack", 150000):150000;
      const finDelta=(addons-130000)+(pack-150000);
      const q=fleetSubQuote(base, subAmt, down, addons, pack, months, isSub);
      const creditMpt=q.credit;
      const banksMpt=[{id:"sovcom", name:"Совкомбанк", rate:q.rate, term:q.termAfter, capped:!q.early && q.term!==months, termNote:q.early?(q.termAfter+" мес. вместо "+q.term+" · досрочное не меняет платёж"):"", payMpt:q.pay, overMpt:q.over}];
      const priceReg=Math.max(0, (m&&m.rrc?m.rrc:f.rrc)-(useTi&&m&&m.ti?m.ti:0));
      const fee=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(typeof KM_BANK_FEE==="number"?KM_BANK_FEE:30000);/*km-rop-fee*/
      const extras=addons+pack+fee;
      const downReg=downMode==="pct"?Math.round(priceReg*Math.max(0,downPct)/100):Math.max(0,Math.min(priceReg,down));
      const creditReg=Math.max(0, priceReg-downReg+extras);
      const rateGroup=typeof kmRateGroup==="function"?kmRateGroup(m):"t4l_t7";
      const banks=(typeof KM_BANKS!=="undefined"?KM_BANKS:[{id:"sovcom",name:"Совкомбанк",rate:19.2}]).map(b=>{
        const look=typeof kmBankRate==="function"?kmBankRate(b.id, rateGroup, months, downMode==="pct"?downPct:(priceReg>0?Math.round(downReg*1000/priceReg)/10:0)):{rate:b.rate||19.2, term:months, capped:false};
        const term=look.term||months;
        const bFee=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(b.fee??fee);/*km-rop-fee*/
        const bExtras=addons+pack+bFee;
        const bCredit=Math.max(0, priceReg-downReg+bExtras);
        const pay=typeof calcPay==="function"?calcPay(priceReg+bExtras, downReg, term, look.rate):0;
        return Object.assign({}, b, {rate:look.rate, term, capped:!!look.capped, pay, over:pay*term-bCredit});
      });
      const stockCars=typeof kmStockCars==="function"?kmStockCars(m):[];
      const analog=stockCars.find(c=>!(typeof carIsMpt==="function"?carIsMpt(c):c.mpt) && !(typeof carIsCorp==="function"?carIsCorp(c):c.corp)) || stockCars.find(c=>!(typeof carIsMpt==="function"?carIsMpt(c):c.mpt)) || null;
      const mptBreak=fleetSubBreak(q, {name:(f&&f.name)||(m&&m.name)||"", rrc:f.rrc, trade:!!useTi});
      const regBreak=`<div class="mpt-break">
                <div class="bank-row"><span>Комплектация</span><span class="pay">${escape((m&&m.name)||(f&&f.name)||"")}</span></div>
                ${analog?`<div class="bank-row"><span>Аналог на складе</span><span class="pay">${escape(analog.color||"—")} · ${escape(analog.vin||"")}</span></div>`:`<div class="bank-row"><span>Аналог</span><span class="pay">та же комплектация, обычный кредит</span></div>`}
                <div class="bank-row"><span>РРЦ</span><span class="pay">${rub(m&&m.rrc?m.rrc:f.rrc)}</span></div>
                ${useTi?`<div class="bank-row"><span>Трейд-ин</span><span class="pay">− ${rub(m&&m.ti?m.ti:0)}</span></div>`:""}
                <div class="bank-row"><span>Цена авто</span><span class="pay">${rub(priceReg)}</span></div>
                <div class="bank-row"><span>ПВ</span><span class="pay">${rub(downReg)}</span></div>
                <div class="bank-row"><span>В кредит ещё Д/О + каско + комиссия</span><span class="pay">${rub(extras)}</span></div>
                <div class="bank-row"><span>Тело кредита</span><span class="pay">${rub(creditReg)}</span></div>
              </div>`;
      const inputs=`<div class="card km-pv">
        <p class="eyebrow">Первый взнос</p>
        <div class="km-pv-row">
          <div class="down-mode">
            <button type="button" class="chip ${downMode==="sum"?"on":""}" data-down-mode="sum">Сумма, ₽</button>
            <button type="button" class="chip ${downMode!=="sum"?"on":""}" data-down-mode="pct">Проценты</button>
          </div>
          ${downMode==="sum"
            ?`<label class="field"><span>Первый взнос, ₽</span><input id="cDown" inputmode="numeric" value="${down}" /></label>`
            :`<label class="field"><span>Первый взнос, %</span><input id="cDownPct" inputmode="decimal" value="${downPct}" /></label>`}
          <label class="field"><span>Срок, мес.</span><input id="cMonths" inputmode="numeric" value="${months}" /></label>
        </div>
        <input type="hidden" id="cDownMode" value="${downMode==="sum"?"sum":"pct"}" />
        <p class="calc-note">${rub(down)} ₽ · ${downPct}% · одинаковые ПВ и срок для обоих расчётов</p>
      </div>`;
      const stdCol=`<div class="pay-col std km-pay">
            <p class="eyebrow">Директ</p>
            <p class="calc-note">Та же комплектация без флита. ПВ ${rub(downReg)} · тело ${rub(creditReg)}</p>
            ${fleetPayRows(banks,"pay","over",months)}
            ${regBreak}
          </div>`;
      const altCol=`<div class="pay-col sub km-pay">
            <p class="eyebrow">${isSub?"Флит · субсидия бренда":"Флит · Совкомбанк 19,2%"}</p>
            ${fleetBodyTop(q)}
            ${fleetPayRows(banksMpt,"payMpt","overMpt",months)}
            ${fleetBodyRows(q)}
            ${fleetClientRow(q)}
            <details class="calc-more">
              <summary>Подробности расчёта</summary>
              <p class="calc-note">${fleetSubNote(q)}</p>
              ${mptBreak}
            </details>
          </div>`;
      let pangoCol="";
      const _pgF=(m && typeof pangoOf==="function")?pangoOf(m.id):null;
      if(_pgF){
        const pWithTi=!!(useTi||(typeof kmVal==="function"&&kmVal("kmUseDcTi", false)));
        const pFix=pWithTi?_pgF.ti:_pgF.cash;
        const pDownP=Math.max(0, Math.min(pFix, down));
        const pBundle=typeof PANGO_BUNDLE==="number"?PANGO_BUNDLE:150000;
        const pRateA=typeof PANGO_RATE_A==="number"?PANGO_RATE_A:18.4;
        const pRateB=typeof PANGO_RATE_B==="number"?PANGO_RATE_B:15.4;
        const pNssRate=typeof PANGO_NSS==="number"?PANGO_NSS:0.0089;
        const pYears=months/12;
        const pYearsLabel=Math.abs(pYears-Math.round(pYears))<0.05?String(Math.round(pYears)):pYears.toFixed(1);
      }
      return {inputs, stdCol, altCol, pangoCol, q};
    }
