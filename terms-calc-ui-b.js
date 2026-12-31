    function kmProfit(p){
      const discount=(p.tiAmt||0)+(p.spec||0)+(p.dcTi||0)+(p.dcCr||0)+(p.crAmt||0);
      const bonusAmt=p.invoice>0?(p.invoice/p.vat)*p.bonus:0;
      const margin=p.rrc-p.invoice;
      const carPrice=p.rrc-discount;
      const iron=margin-discount+(p.tiBack||0)+(p.crBack||0)+bonusAmt*1.2;
      return ((p.addons||0)*0.3+(p.casco||0)*0.3+(p.card||0)*0.8+iron)/p.vat-carPrice*p.fee;
    }
    function kmDcCrAt(p, kmTarget, roundFn){
      const km0=kmProfit(Object.assign({}, p, {dcCr:0}));
      const coeff=1/p.vat-p.fee;
      if(!(coeff>0)) return 0;
      const raw=(km0-Number(kmTarget))/coeff;
      if(!(raw>0)) return 0;
      return roundFn(raw/1000)*1000;
    }
    function kmDcCrFit(p, lo){
      return kmDcCrAt(p, Number(lo)*1000, Math.floor);
    }
    function kmDcCrMin(p, hi){
      const km0=kmProfit(Object.assign({}, p, {dcCr:0}));
      if(km0<=Number(hi)*1000+50) return 0;
      return kmDcCrAt(p, Number(hi)*1000, Math.ceil);
    }
    function kmRopFeeZero(){/*km-rop-fee: при «РОП» комиссия банка / ДМС = 0*/
      try{
        const blob=String(((typeof state!=="undefined"&&state&&state.surname)||"")+" "+((typeof state!=="undefined"&&state&&state.display)||"")).toLowerCase().replace(/ё/g,"е");
        if(blob.indexOf("леонтьев")<0) return false;
        if(typeof kmRopFlag==="boolean") return kmRopFlag;
        return localStorage.getItem("tenet-km-rop")==="1";
      }catch(e){ return false; }
    }
    function calcKm(){
      function kmCreditPct(v){
        let n=Math.round(Number(v));
        if(!Number.isFinite(n)) n=20;
        if(n<1) n=1;
        if(n>99) n=99;
        return n;
      }
      function kmTermList(){
        const fallback=[12,24,36,48,60,72,84,96,108,120];
        const table=typeof KM_BANK_MONTHS!=="undefined"?KM_BANK_MONTHS:null;
        if(!table) return fallback;
        const set=new Set();
        Object.keys(table).forEach(id=>{ (table[id]||[]).forEach(t=>{ const n=Number(t); if(n>0) set.add(n); }); });
        const list=[...set].sort((a,b)=>a-b);
        if(list.length) return list;
        return Array.isArray(table.sber)&&table.sber.length?table.sber.slice():fallback;
      }
      function kmCreditTerm(v){
        const terms=kmTermList();
        const n=Math.round(Number(v)||0);
        if(terms.indexOf(n)>=0) return n;
        let best=terms.indexOf(60)>=0?60:terms[0], dist=1e9;
        terms.forEach(t=>{ const d=Math.abs(t-n); if(d<dist){ dist=d; best=t; } });
        return best;
      }
      function kmTermOptions(months){
        return kmTermList().map(t=>`<option value="${t}"${t===months?" selected":""}>${t} мес.</option>`).join("");
      }
      function kmBankHasTerm(bankId, months){
        const table=typeof KM_BANK_MONTHS!=="undefined"?KM_BANK_MONTHS:null;
        const list=table&&table[bankId];
        if(!list||!list.length) return true;
        return list.indexOf(months)>=0;
      }
      const kmOff={t4p:1,t7l:1,t9p:1,a8a:1,a8u:1};
      const kmTestPick=(typeof testSaleOf==="function" && typeof kmId==="string")?testSaleOf(kmId):null;/*test-sale-calc*/
      if(!kmTestPick && (typeof kmId!=="string" || !KM_MODELS.some(x=>x.id===kmId && !kmOff[x.id]))){ kmId=(KM_MODELS.find(x=>!kmOff[x.id])||KM_MODELS[0]).id; kmVin=""; }
      if(typeof kmVin!=="string") kmVin="";
      function kmRopUser(){
        try{
          const blob=String(((typeof state!=="undefined"&&state&&state.surname)||"")+" "+((typeof state!=="undefined"&&state&&state.display)||"")).toLowerCase().replace(/ё/g,"е");
          return blob.indexOf("леонтьев")>=0;
        }catch(e){ return false; }
      }
      function kmRopOn(){
        if(!kmRopUser()) return false;
        if(typeof kmRopFlag==="boolean") return kmRopFlag;
        try{ return localStorage.getItem("tenet-km-rop")==="1"; }catch(e){ return false; }
      }
      function kmDebtUser(){/*km-debt-return*/
        try{
          const blob=String(((typeof state!=="undefined"&&state&&state.surname)||"")+" "+((typeof state!=="undefined"&&state&&state.display)||"")).toLowerCase().replace(/ё/g,"е");
          return blob.indexOf("лавров")>=0 || blob.indexOf("леонтьев")>=0;
        }catch(e){ return false; }
      }
      const ropUser=kmRopUser();
      const ropOn=kmRopOn();
      const debtUser=kmDebtUser();
      function kmMgrModel(model){
        const table=typeof KM_MGR_OVR!=="undefined"?KM_MGR_OVR:null;
        if(!table||!model||!table.models) return model;
        let blob="";
        try{
          blob=String(((typeof state!=="undefined"&&state&&state.surname)||"")+" "+((typeof state!=="undefined"&&state&&state.display)||"")).toLowerCase().replace(/ё/g,"е");
        }catch(e){ return model; }
        const hit=(table.managers||[]).some(name=>{
          const n=String(name||"").toLowerCase().replace(/ё/g,"е").trim();
          if(!n) return false;
          if(blob.indexOf(n)>=0) return true;
          const sur=(blob.split(/\s+/)[0]||"");
          return sur.length>=5 && n.indexOf(sur)===0;
        });
        if(!hit) return model;
        const over=table.models[model.id];
        return over?Object.assign({}, model, over):model;
      }
      if(kmTestPick){/*test-sale-calc: тестовый авто — цена фикс, кредит PANGO*/
        const ts=kmTestPick;
        const freshT=(typeof kmShown==="undefined")||kmShown!==kmId;
        kmShown=kmId;
        const fix=Math.max(0, Number(ts.fix)||0);
        const tbd=!!ts.priceTbd || !(Number(ts.fix)>0);
        const months=kmCreditTerm(kmVal("cMonths", 60));
        const _d=kmDownRead(fix, freshT);
        const downMode=_d.downMode==="sum"?"sum":"pct";
        let downPct=_d.downPct, down=_d.down;
        if(downMode==="pct"){ downPct=kmCreditPct(downPct); down=Math.round(fix*downPct/100); }
        down=Math.max(0, Math.min(fix, down));
        const bundle=typeof PANGO_BUNDLE==="number"?PANGO_BUNDLE:150000;
        const rA=typeof PANGO_RATE_A==="number"?PANGO_RATE_A:18.4;
        const rB=typeof PANGO_RATE_B==="number"?PANGO_RATE_B:15.4;
        const nssR=typeof PANGO_NSS==="number"?PANGO_NSS:0.0089;
        const yrs=months/12;
        const base=Math.max(0, fix-down)+bundle;
        const nss=Math.round(base*nssR*yrs);
        const credB=base+nss;
        const payA=calcPay(base+down, down, months, rA);
        const payB=calcPay(credB+down, down, months, rB);
        const overA=payA*months-base;
        const overB=payB*months-credB;
        const gain=Math.max(0,(Number(ts.rrc)||0)-fix);
        return banner("Калькулятор","КМ и платёж · база "+TERMS_DATE,"TENET")+`
        <p class="lead">Тестовый автомобиль: цена фикс, продажа только через PANGO. Скидки, трейд-ин и субсидия не применяются.</p>
        <div class="km-stage km-pango">
        <div class="km-chips">${kmChipGroups(ts.id)}</div>
        <div class="km-layout">
          <div class="card km-disc">
            <p class="eyebrow">Тестовый авто · ${escape(ts.model)}</p>
            ${ts.badge?`<p style="margin:6px 0 0"><span class="ts-badge">${escape(ts.badge)}</span></p>`:""}
            <p class="calc-note" style="margin-top:6px">VIN <b>${escape(ts.vin)}</b>${ts.trim?" · "+escape(ts.trim):""} · ${ts.year} г. · пробег ${rub(ts.km)} км${ts.color?" · "+escape(ts.color):""}${ts.salon?" · салон "+escape(String(ts.salon).toLowerCase()):""}</p>
            ${tbd?`<div class="bank-row pay-top"><span><b>Цена</b></span><span class="pay">цена уточняется</span></div>`:`<div class="bank-row"><span>РРЦ</span><span class="pay">${rub(ts.rrc)} ₽</span></div>
            ${gain?`<div class="bank-row"><span>Выгода (тестовый авто)</span><span class="pay">− ${rub(gain)} ₽</span></div>`:""}
            <div class="bank-row pay-top"><span><b>Цена фикс</b></span><span class="pay">${rub(fix)} ₽</span></div>`}
            ${ts.tune?`<p class="calc-note">Доп. оборудование на ${rub(ts.tune)} ₽ уже установлено.</p>`:""}
          </div>
          <div class="km-credit">${tbd?`<div class="card km-pv"><p class="eyebrow">Кредит · PANGO · тестовый авто</p><p class="calc-note" style="margin-top:6px">Цена уточняется — расчёт кредита PANGO появится, когда будет известна цена.</p></div>`:`<div class="card km-pv">
            <p class="eyebrow">Первый взнос</p>
            <div class="km-pv-row">
              <div class="down-mode">
                <button type="button" class="chip ${downMode==="sum"?"on":""}" data-down-mode="sum">Сумма, ₽</button>
                <button type="button" class="chip ${downMode!=="sum"?"on":""}" data-down-mode="pct">Проценты</button>
              </div>
              ${downMode==="sum"
                ?`<label class="field"><span>Первый взнос, ₽</span><input id="cDown" inputmode="numeric" value="${down}" /></label>`
                :`<label class="field"><span>Первый взнос, %</span><input id="cDownPct" type="number" inputmode="numeric" min="1" max="99" step="1" value="${downPct}" /></label>`}
              <label class="field"><span>Срок, мес.</span><select id="cMonths" class="km-term">${kmTermOptions(months)}</select></label>
            </div>
            <input type="hidden" id="cDownMode" value="${downMode}" />
            <p class="calc-note">${rub(down)} ₽${downMode==="pct"?" · "+downPct+"% от цены фикс":""} · ПВ от цены фикс ${rub(fix)}</p>
          </div><div class="km-pays">
            <div class="pay-col pango km-pay">
              <p class="eyebrow">Кредит · PANGO · тестовый авто</p>
              <p class="eyebrow" style="margin-top:8px">18,4% без комиссий</p>
              <div class="bank-row pay-top"><span><b>Платёж</b><br/><small>${rA}% · ${months} мес. · переплата ~${rub(Math.round(overA))}</small></span><span class="pay">${rub(Math.round(payA))} ₽</span></div>
              <div class="bank-row"><span>Тело кредита</span><span class="pay">${rub(base)}</span></div>
              <p class="eyebrow" style="margin-top:8px">15,4% · НСС в теле</p>
              <div class="bank-row pay-top"><span><b>Платёж</b><br/><small>${rB}% · ${months} мес. · переплата ~${rub(Math.round(overB))}</small></span><span class="pay">${rub(Math.round(payB))} ₽</span></div>
              <div class="bank-row"><span>Тело с НСС</span><span class="pay">${rub(credB)}</span></div>
              <details class="calc-more">
                <summary>Подробности расчёта</summary>
                <p class="calc-note">Тестовый автомобиль по цене фикс. Каско + GAP + ДМС ${rub(bundle)} всегда в кредите.</p>
                <div class="bank-row"><span>Цена фикс</span><span class="pay">${rub(fix)}</span></div>
                <div class="bank-row"><span>Первый взнос</span><span class="pay">${rub(down)}</span></div>
                <div class="bank-row"><span>Каско + GAP + ДМС</span><span class="pay">${rub(bundle)}</span></div>
                <div class="bank-row"><span>НСС 0,89% × ${Math.abs(yrs-Math.round(yrs))<0.05?Math.round(yrs):yrs.toFixed(1)} г.</span><span class="pay">${rub(nss)}</span></div>
              </details>
            </div>
          </div></div>`}
        </div>
        </div>`;
      }
      let kmPick=kmId;
      if(kmVin){
        const _kc=(typeof STOCK!=="undefined"?STOCK:[]).find(c=>c&&c.vin===kmVin);
        if(_kc&&typeof kmPickId==="function"){ const _p=kmPickId(_kc,kmId); if(_p) kmPick=_p; }
        else if(_kc&&typeof kmIdFromCar==="function"&&typeof pangoModelId==="function"){ const _p=pangoModelId(kmIdFromCar(_kc),_kc); if(_p) kmPick=_p; }
      }
      const m0=KM_MODELS.find(x=>x.id===kmPick)||KM_MODELS.find(x=>x.id===kmId)||KM_MODELS[0];
      const m=kmMgrModel(m0);/*km-mgr*/
      const mtPlain=!!(m&&m.id==="t4lmt");/*t4lmt-plain*/
      const noKM=mtPlain||(!!(m&&m.noKM)&&!ropOn);/*noKM*//*km-rop*/
      if(!mtPlain && typeof kmIsCorp==="function" && kmIsCorp(kmVin) && typeof calcFleet==="function") return calcFleet(m);
      const fresh=(typeof kmShown==="undefined")||kmShown!==kmId;
      kmShown=kmId;
      const rrc=fresh?m.rrc:kmVal("kmRrc", m.rrc);
      const invoice=fresh?m.dealer:kmVal("kmInv", m.dealer);
      const useTi=kmVal("kmUseTi", false);
      const useLoan=kmVal("kmUseLoan", false);
      const cashReset=!useLoan && window.__kmLoanPrev===true;
      window.__kmLoanPrev=useLoan;
      const t7p4NoDcCr=!!(m&&m.id==="t7p4");/*t7p4-no-dc-cr*/
      const t7p4HideKm=t7p4NoDcCr;/*t7p4-hide-km: только UI, расчёт не трогаем*/
      const hasDealCr=m.cr>0;
      const dealCrLabel=["t7p","t7a4","t7p4"].includes(m.id)?"Выгодный кредит":"Прямая скидка";
      const dealCrNeedsLoan=["t7p","t7a4","t7p4"].includes(m.id);
      const showDealCr=hasDealCr && (!dealCrNeedsLoan || useLoan);
      const useCr=showDealCr && kmVal("kmUseCr", false);
      const spec=kmVal("kmSpec", 0);
      const useDcTi=useTi && kmVal("kmUseDcTi", false);
      const useDcCr=useLoan && kmVal("kmUseDcCr", false);
      const dcTi=mtPlain?(kmVal("kmUseDcTi", false)?50000:0):(noKM?0:(useDcTi?kmVal("kmDcTi", typeof KM_DC_DEF==="number"?KM_DC_DEF:100000):0));
      const addons=kmVal("kmDo", 130000);
      const cascoMin=mtPlain?0:(noKM?Math.max(0, Number(m.cascoGapMin)||200000):0);
      let casco=0, card=0, pack=0;
      if(useLoan){
        pack=Math.max(cascoMin, kmVal("kmPack", cascoMin||150000));
        casco=Math.min(pack, 80000);
        card=Math.max(0, pack-80000);
      }else{
        const cascoEl=document.getElementById("kmCasco");
        casco=(cashReset || !cascoEl)?0:Math.max(0, kmVal("kmCasco", 0));
        if(noKM && casco<cascoMin) casco=cascoMin;
        card=0;
      }
      const prio=PRIO_VINS.has(kmVin);
      const tiAmt=useTi?m.ti:0;
      const tiBack=useTi?m.tiBack:0;
      const crAmt=useCr?m.cr:0;
      const crBack=useCr?m.crBack:0;
      function kmCashFix(model, vin, withTi){
        const v=String(vin||"").toUpperCase();
        const row=(typeof TERMS_PRIO!=="undefined"?TERMS_PRIO:[]).find(r=>String(r&&r.vin||"").toUpperCase()===v && String(r.vin||"").length>=11);
        if(row && Number.isFinite(Number(row.kmTi)) && Number.isFinite(Number(row.kmCash))) return withTi?Number(row.kmTi):Number(row.kmCash);
        return withTi?model.kmMin:model.kmMax;
      }
      let lo, hi;
      if(!useLoan){
        const fixCash=kmCashFix(m, kmVin, useTi);
        lo=fixCash; hi=fixCash;
      }else{
        lo=prio?m.prioMin:m.kmMin;
        hi=prio?m.prioMax:m.kmMax;
        const fix=useTi?lo:hi;
        lo=fix; hi=fix;
      }
      if(prio) lo=Math.max(0, lo);
      const useDebtReturn=debtUser&&!noKM&&!mtPlain&&!t7p4HideKm&&kmVal("kmUseDebtReturn", false);
      const debtReturnAmt=useDebtReturn?Math.max(0, kmVal("kmDebtReturn", 0)):0;
      const debtK=debtReturnAmt/1000;
      const loDc=lo+debtK;
      const hiDc=hi+debtK;
      const dcPack={rrc,invoice,vat:m.vat,fee:m.fee,bonus:m.bonus,tiAmt,tiBack,spec:0,dcTi,crAmt,crBack,addons,casco,card};
      const dcFit=typeof kmDcCrFit==="function"?kmDcCrFit(dcPack, loDc):(typeof KM_DC_DEF==="number"?KM_DC_DEF:100000);
      const dcMin=typeof kmDcCrMin==="function"?kmDcCrMin(dcPack, hiDc):0;
      const dcDef=typeof KM_DC_DEF==="number"?KM_DC_DEF:100000;
      let dcCr=0;
      if(useDcCr && !noKM){
        const typedEl=document.getElementById("kmDcCr");
        const typed=typedEl?kmVal("kmDcCr", NaN):NaN;
        const want=(fresh || !typedEl || !Number.isFinite(typed))?dcDef:typed;
        dcCr=Math.min(Math.max(0, want, dcMin), dcFit);
        dcCr=Math.max(0, Math.round(dcCr));
      }
      const dcCap=(m.stock==="tt9"||/^T9 /.test(m.name||""))?Math.max(0, Math.floor((rrc*0.3-(tiAmt+spec+dcTi+crAmt))/1000)*1000):Infinity;
      const dcCapped=useDcCr && dcCr>dcCap;
      if(dcCapped) dcCr=dcCap;
      const discount=tiAmt+spec+dcTi+dcCr+crAmt;
      const bonus=invoice>0?(invoice/m.vat)*m.bonus:0;
      const margin=rrc-invoice;
      const carPrice=rrc-discount;
      const client=carPrice+addons;
      const iron=margin-discount+tiBack+crBack+bonus*1.2;
      const km=(addons*0.3+casco*0.3+card*0.8+iron)/m.vat-carPrice*m.fee;
      const kmK=km/1000;
      const kmNetK=kmK-debtK;
      const ok=kmNetK+0.05>=lo && kmNetK-0.05<=hi;
      const price=Math.round(carPrice);
      const feeDefault=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(typeof KM_BANK_FEE==="number"?KM_BANK_FEE:100000);/*km-rop-fee*/
      const fee=feeDefault;
      const _pgTrim=(typeof pangoOf==="function")?pangoOf(m.id):null;
      if(_pgTrim && !useLoan && !noKM) pack=150000;
      if(noKM && pack<cascoMin) pack=cascoMin;
      if(noKM && !useLoan && casco<cascoMin) casco=cascoMin;
      const extras=(useLoan||_pgTrim)?(addons+(pack||0)+fee):0;
      const finDelta=(addons-130000)+((useLoan||_pgTrim)?((pack||0)-150000):0);
      const months=kmCreditTerm(kmVal("cMonths", 60));
      const _down=kmDownRead(price, fresh);
      const downMode=_down.downMode==="sum"?"sum":"pct";
      let downPct=_down.downPct;
      let down=_down.down;
      if(downMode==="pct"){
        downPct=kmCreditPct(downPct);
        down=Math.round(Math.max(0, Number(price)||0)*downPct/100);
      }
      const credit=Math.max(0,price-down+extras);
      const rateGroup=typeof kmRateGroup==="function"?kmRateGroup(m):"t4l_t7";
      const stockCars=typeof kmStockCars==="function"?kmStockCars(m):[];
      const mptCars=stockCars.filter(c=>typeof carIsMpt==="function"?carIsMpt(c):c.mpt);
      const hasMpt=mptCars.length>0;
      const hasReg=stockCars.some(c=>!(typeof carIsMpt==="function"?carIsMpt(c):c.mpt)) || !stockCars.length;
      const selected=(typeof STOCK!=="undefined"?STOCK:[]).find(c=>c && c.vin===kmVin);
      const pickMpt=!!(selected && (typeof carIsMpt==="function"?carIsMpt(selected):selected.mpt));
      const fMpt=typeof fleetOf==="function"?fleetOf(m.id):null;
      const canSub=typeof kmHasBrandSub==="function"?kmHasBrandSub(m):!!(fMpt&&(fMpt.sub||0)>0);
      const showMpt=false;
      const showSub=canSub;
      const showFleet=!showSub && !!fMpt && (m.stock==="tt9" || m.id==="tt9p" || m.id==="tt9u");
      const isPlus=m.stock==="pl4"||m.stock==="pl6";
      const showSplit=showMpt || showSub || showFleet;
      const mptSample=mptCars[0]||(pickMpt&&selected?selected:null);
      const mptRrc=fMpt&&fMpt.rrc?fMpt.rrc:price;
      const mptTidy=fMpt&&fMpt.tidy?fMpt.tidy:mptRrc;
      const tiMpt=useTi?(typeof FLEET_TI==="number"?FLEET_TI:100000):0;
      const fleetBase=Math.max(0, mptTidy-tiMpt);
      const subAmt=(showSub && fMpt && fMpt.sub)||0;
      const qFleet=typeof fleetSubQuote==="function"?fleetSubQuote(fleetBase, subAmt, down, addons, pack||0, months, !!(showSub && subAmt)):{price:fleetBase, pv:down, pvCar:down, credit:Math.max(0,fleetBase-down), term:Math.min(months,84), termAfter:Math.min(months,84), rate:19.2, pay:0, over:0, doCasco:(addons||0)+(pack||0), pvExtras:0, extrasCredit:0, early:0, earlyOver:0, limited:false, sub:subAmt, base:fleetBase, cap49:0, earlyCap:0};
      const priceMpt=qFleet.price;
      const downMptShow=qFleet.pv;
      const downMptCar=qFleet.pvCar;
      const creditMpt=qFleet.credit;
      const mptTerm=qFleet.termAfter;
      const banksMpt=[{id:"sovcom", name:"Совкомбанк", rate:qFleet.rate, term:qFleet.termAfter, capped:!qFleet.early && qFleet.term!==months, termNote:qFleet.early?(qFleet.termAfter+" мес. вместо "+qFleet.term+" · досрочное не меняет платёж"):"", payMpt:qFleet.pay, overMpt:qFleet.over}];
      const mptBreak=typeof fleetSubBreak==="function"?fleetSubBreak(qFleet, {name:(fMpt&&fMpt.name)||m.name, stock:mptSample?escape(mptSample.color||"—")+" · "+escape(mptSample.vin||""):"", rrc:mptRrc, trade:!!useTi}):"";
      const banks=(typeof KM_BANKS!=="undefined"?KM_BANKS:[]).map(b=>{
        const bFee=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(b.fee??feeDefault);/*km-rop-fee*/
        const bExtras=(useLoan||_pgTrim)?(addons+(pack||0)+bFee):0;
        const bCredit=Math.max(0, price-down+bExtras);
        if(!kmBankHasTerm(b.id, months)) return Object.assign({}, b, {fee:bFee, rate:0, term:months, capped:false, na:true, pay:0, over:0});
        const look=typeof kmBankRate==="function"?kmBankRate(b.id, rateGroup, months, downPct):{rate:b.rate||0, term:months, capped:false};
        const term=look.term||months;
        const pay=calcPay(price+bExtras, down, term, look.rate);
        return Object.assign({}, b, {fee:bFee, rate:look.rate, term, capped:!!look.capped, na:false, pay, over:pay*term-bCredit});
      });
      function kmPayRows(list, payKey, overKey){
        return list.map(b=>{
          const yearsWant=Math.round(months/12);
          const yearsHave=Math.round(b.term/12);
          const note=b.na?"нет срока":(b.termNote?b.termNote:(b.capped?`нет ${yearsWant} ${yearsWant===1?"года":"лет"} · считаем ${b.term} мес. (${yearsHave} ${yearsHave===1?"год":yearsHave<5?"года":"лет"})`: `${b.term} мес.`));
          const pay=b.na?0:Math.round(b[payKey]||0);
          const over=b.na?0:Math.round(b[overKey]||0);
          const isSov=b.id==="sovcom" || /совком/i.test(b.name||"");
          const isRed=b.id==="sber" || b.id==="otp" || /сбер/i.test(b.name||"") || /отп/i.test(b.name||"");
          const cls=isSov?"bank-row sovcom-priority":(isRed?"bank-row bank-pay-alert":"bank-row");
          const style=isSov?' style="background:#f3faf4;border-radius:10px;padding:12px 14px;margin:4px -6px;box-shadow:0 0 0 2px #1b7f3a"':(isRed?' style="background:#fdeeee;border-radius:10px;padding:12px 14px;margin:4px -6px;box-shadow:0 0 0 2px #b42318"':'');
          const badge=isSov?' <span style="background:#1b7f3a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;margin-left:6px;letter-spacing:.04em">ПРИОРИТЕТ</span>':'';
          if(b.na) return `<div class="${cls}"${style}><span><b>${escape(b.name)}</b>${badge}<br/><small>нет срока</small></span><span class="pay">—</span></div>`;
          return `<div class="${cls}"${style}><span><b>${escape(b.name)}</b>${badge}<br/><small>${b.rate}% · ${note} · переплата ~${rub(over)}</small></span><span class="pay"${isSov?' style="font-size:20px;color:#146c2e"':(isRed?' style="font-size:20px;color:#b42318"':'')}>${rub(pay)} ₽</span></div>`;
        }).join("");
      }
      const _pg=(typeof pangoOf==="function")?pangoOf(m.id):null;
      const pShow=!!(_pg && (showMpt || showSub || canSub));
      const pWithTi=!!(useTi||useDcTi);
      let pFix=0, pDownP=0, pBundle=150000, pBase=0, pCreditB=0, pRateA=18.4, pRateB=15.4, pNss=0, pPayA=0, pPayB=0, pOverA=0, pOverB=0, pYears=0, pYearsLabel="0", pYearsWord="лет", pKm=km, pKmK=kmK, pOk=ok, pDiscount=0, pTiBack=0, pCard=0, pBonus=0, pMargin=0, pIron=0;
      if(_pg){
        pFix=pWithTi?_pg.ti:_pg.cash;
        pDownP=Math.max(0, Math.min(pFix, down));
        pBundle=typeof PANGO_BUNDLE==="number"?PANGO_BUNDLE:150000;
        pRateA=typeof PANGO_RATE_A==="number"?PANGO_RATE_A:18.4;
        pRateB=typeof PANGO_RATE_B==="number"?PANGO_RATE_B:15.4;
        const pNssRate=typeof PANGO_NSS==="number"?PANGO_NSS:0.0089;
        pYears=months/12;
        pYearsLabel=Math.abs(pYears-Math.round(pYears))<0.05?String(Math.round(pYears)):pYears.toFixed(1);
        const yNum=Number(pYearsLabel);
        pYearsWord=(yNum===1)?"год":(yNum>1&&yNum<5&&Math.abs(yNum-Math.round(yNum))<0.05?"года":"лет");
        pBase=Math.max(0, pFix-pDownP)+pBundle+finDelta;
        pNss=Math.round(pBase*pNssRate*pYears);
        pCreditB=pBase+pNss;
        pPayA=calcPay(pBase+pDownP, pDownP, months, pRateA);
        pPayB=calcPay(pCreditB+pDownP, pDownP, months, pRateB);
        pOverA=pPayA*months-pBase;
        pOverB=pPayB*months-pCreditB;
        pDiscount=Math.max(0, rrc-pFix);
        pTiBack=useTi?(m.tiBack||0):0;
        const pCasco=80000; pCard=Math.max(0, pBundle-pCasco);
        pBonus=invoice>0?(invoice/m.vat)*m.bonus:0;
        pMargin=rrc-invoice;
        pIron=pMargin-pDiscount+pTiBack+pBonus*1.2;
      }
      let plusAltDirect="", plusAltFleet="", altPick="";
      const hideAlt=true;
      if(!hideAlt && useLoan && (isPlus || m.brand==="TENET")){
        const wantPlus=!isPlus;
        const alts=(typeof KM_MODELS!=="undefined"?KM_MODELS:[]).filter(x=>x && x.brand===(wantPlus?"TENET PLUS":"TENET"));
        if(typeof kmAltFor!=="string") kmAltFor="";
        if(typeof kmAltPick!=="string") kmAltPick="";
        if(kmAltFor!==kmId){ kmAltFor=kmId; kmAltPick=""; }
        else {
          const picked=typeof kmStr==="function"?kmStr("kmAltId",""):"";
          if(picked && alts.some(x=>x.id===picked)) kmAltPick=picked;
        }
        let alt=null, best=Infinity, auto=null;
        alts.forEach(x=>{
          const d=Math.abs((Number(x.rrc)||0)-(Number(rrc)||0));
          if(d<best || (d===best && auto && x.rrc<auto.rrc)){ best=d; auto=x; }
        });
        alt=alts.find(x=>x.id===kmAltPick)||auto;
        if(alt) kmAltPick=alt.id;
        if(alt){
          const altTiAmt=useTi?(alt.ti||0):0;
          const altCrAmt=useCr?(alt.cr||0):0;
          const altPrice=Math.max(0, (alt.rrc||0)-altTiAmt-altCrAmt);
          const altDown=Math.max(0, Math.min(altPrice, Math.round(altPrice*Math.max(0, downPct)/100)));
          const altPct=altPrice>0?Math.round(altDown*1000/altPrice)/10:0;
          const altGroup=wantPlus?(alt.stock==="pl6"?"plusL6":"plusL4"):(typeof kmRateGroup==="function"?kmRateGroup(alt):"t4l_t7");
          const altCredit=Math.max(0, altPrice-altDown+extras);
          const altBanks=(typeof KM_BANKS!=="undefined"?KM_BANKS:[]).map(b=>{
            const bFee=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(b.fee??feeDefault);/*km-rop-fee*/
            const bExtras=(addons+(pack||0)+bFee);
            const bCredit=Math.max(0, altPrice-altDown+bExtras);
            if(!kmBankHasTerm(b.id, months)) return Object.assign({}, b, {fee:bFee, rate:0, term:months, capped:false, na:true, pay:0, over:0});
            const look=typeof kmBankRate==="function"?kmBankRate(b.id, altGroup, months, altPct):{rate:0, term:months, capped:false};
            const term=look.term||months;
            const pay=calcPay(altPrice+bExtras, altDown, term, look.rate);
            return Object.assign({}, b, {fee:bFee, rate:look.rate, term, capped:!!look.capped, na:false, pay, over:pay*term-bCredit});
          });
          const fAlt=typeof fleetOf==="function"?fleetOf(alt.id):null;
          const altSub=(fAlt&&fAlt.sub)||0;
          const altTidy=(fAlt&&fAlt.tidy)||alt.rrc;
          const altTi=useTi?(typeof FLEET_TI==="number"?FLEET_TI:100000):0;
          const altBase=Math.max(0, altTidy-altTi);
          const altQ=typeof fleetSubQuote==="function"?fleetSubQuote(altBase, altSub, altDown, addons, pack||0, months, altSub>0):null;
          const altFleetPrice=altQ?altQ.price:Math.max(0, altBase-altSub);
          const altFleetCredit=altQ?altQ.credit:Math.max(0, altFleetPrice-altDown);
          const altTerm=altQ?altQ.termAfter:Math.min(Math.max(1, months), 84);
          const altRate=altQ?altQ.rate:19.2;
          const altPay=altQ?altQ.pay:calcPay(altFleetPrice, altDown, altTerm, altRate);
          const altOver=altQ?altQ.over:(altPay*altTerm-altFleetCredit);
          const head=(wantPlus?"TENET PLUS · ":"TENET · ")+escape(alt.name);
          const altCls=wantPlus?"plus-alt":"plus-alt tenet-alt";
          const altBits=[];
          if(altTiAmt) altBits.push("трейд-ин −"+rub(altTiAmt));
          if(altCrAmt) altBits.push("кредит −"+rub(altCrAmt));
          const altDisc=altBits.length?altBits.join(" · "):"без скидок комплектации";
          const altKind="Директ";
          const altRule=wantPlus?"Скидки этой комплектации PLUS, не суммы "+escape(m.name)+". ИП 1938/И.":"Скидки этой комплектации TENET, не суммы "+escape(m.name)+". ИП 1890/И.";
          const altOpts=alts.map(x=>`<option value="${x.id}"${x.id===alt.id?" selected":""}>${escape(x.name)} · РРЦ ${rub(x.rrc)}${auto&&x.id===auto.id?" · ближе по цене":""}</option>`).join("");
          altPick=`<label class="plus-alt-pick"><span>Сравнить с</span><select id="kmAltId">${altOpts}</select></label>`;
          plusAltDirect=`<div class="${altCls}"><p class="eyebrow">${head}</p><p class="calc-note">${altKind} · РРЦ ${rub(alt.rrc)} · ${altDisc} · цена ${rub(altPrice)} · ПВ ${rub(altDown)} · ${altPct}% · тело ${rub(altCredit)}</p>${kmPayRows(altBanks,"pay","over")}<p class="calc-note">Тот же процент взноса и срок. ${altRule}</p><button type="button" class="chip" data-km-id="${alt.id}">Открыть ${escape(alt.name)}</button></div>`;
          plusAltFleet=`<div class="${altCls}"><p class="eyebrow">${head}</p>${altQ&&typeof fleetBodyTop==="function"?fleetBodyTop(altQ):""}<div class="bank-row"><span><b>Совкомбанк</b><br/><small>${altRate}% · ${altQ&&altQ.early?altQ.termAfter+" мес. вместо "+altQ.term+" · досрочное не меняет платёж":altTerm+" мес."+(altTerm!==months&&!(altQ&&altQ.early)?" · считаем "+altTerm+" мес.":"")} · переплата ~${rub(Math.round(altOver))}</small></span><span class="pay">${rub(Math.round(altPay))} ₽</span></div><div class="bank-row"><span>${useTi?"Флит + трейд-ин":"Флит"}${altSub?" · субсидия −"+rub(altSub):""}</span><span class="pay">${rub(altFleetPrice)}</span></div>${altQ&&typeof fleetBodyRows==="function"?fleetBodyRows(altQ):`<div class="bank-row"><span>Тело кредита</span><span class="pay">${rub(altFleetCredit)}</span></div>`}${altQ&&altQ.early?`<div class="bank-row"><span>Досрочно · сокращает срок</span><span class="pay">${rub(altQ.early)}</span></div>`:""}<p class="calc-note">${wantPlus?"Панго нет. ":""}${altQ?fleetSubNote(altQ):"ПВ "+rub(altDown)+" · каско и Д/О из взноса."}</p></div>`;
        }
      }
      return `<style>
select.km-term{appearance:none;-webkit-appearance:none;width:100%;box-sizing:border-box;background-color:#fff;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'><path fill='%236b645b' d='M1.2 1.4 6 6.2 10.8 1.4' stroke='%236b645b' stroke-width='1.4' fill='none' stroke-linecap='round' stroke-linejoin='round'/></svg>");background-repeat:no-repeat;background-position:right 12px center;border:1px solid var(--border);color:var(--fg);border-radius:10px;padding:12px 36px 12px 12px;font:15px Inter,sans-serif;cursor:pointer;line-height:1.2}
.km-disc select.km-term,.km-pv select.km-term{padding:8px 34px 8px 10px;font-size:14px}
select.km-term:hover{border-color:#b7a894}
select.km-term:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 3px rgba(200,30,43,.16)}
.km-layout > .t7p4-t8-prio{grid-column:1;min-width:0;max-width:100%;box-sizing:border-box}
@media(min-width:720px) and (max-width:1099px){.km-layout.km-3 > .t7p4-t8-prio{grid-column:1 / -1}}
.km-pays > .t7p4-t8-prio,.km-pays > .t7p4-pango-t8{min-width:0;max-width:100%;box-sizing:border-box;margin-top:0}
@media(min-width:1100px){
  .km-stage.km-4 .km-pays > .t7p4-direct{grid-column:1;grid-row:1}
  .km-stage.km-4 .km-pays > .t7p4-t8-prio{grid-column:1;grid-row:2}
  .km-stage.km-4 .km-pays > .t7p4-fleet{grid-column:2;grid-row:1}
  .km-stage.km-4 .km-pays > .t7p4-pango{grid-column:3;grid-row:1}
  .km-stage.km-4 .km-pays > .t7p4-pango-t8{grid-column:3;grid-row:2}
}

.pay-split{display:grid;grid-template-columns:1fr;gap:14px;margin-top:14px}
@media (min-width:720px){.pay-split{grid-template-columns:1fr 1fr;align-items:start;gap:16px}}
.pay-col{border:1.5px solid #9bb0c7;border-radius:14px;padding:12px 14px;background:#f4f7fb;box-shadow:inset 4px 0 0 #1f4e79}
.pay-col.std{border-color:#9bb0c7;background:#f4f7fb;box-shadow:inset 4px 0 0 #1f4e79}
.pay-col.mpt{background:#eef6ee;border:1.5px solid #7fb084;border-style:solid;box-shadow:inset 4px 0 0 #2e7d32}
.pay-col.sub{background:#fbf4e6;border:1.5px solid #d4a84a;border-style:solid;box-shadow:inset 4px 0 0 #c28b2a}
.pay-col .eyebrow{margin:0 0 6px}
.pay-col.std .eyebrow{color:#1f4e79}
.pay-col.mpt .eyebrow{color:#1e5c24}
.pay-col.sub .eyebrow{color:#8a5a10}
.pay-col .bank-row{margin-top:8px}
.pay-col.std .mpt-break{border-top-color:rgba(31,78,121,.28)}
.pay-col.mpt .mpt-break{border-top-color:rgba(46,125,50,.32)}
.pay-col.sub .mpt-break{border-top-color:rgba(194,139,42,.4)}


.mpt-break{margin-top:12px;padding-top:10px;border-top:1px dashed #d9cbb6}
.mpt-break .bank-row{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding:8px 0;margin-top:0;font-size:13px;border-bottom:1px solid rgba(109,90,62,.12)}
.mpt-break .bank-row:last-child{border-bottom:0}
.mpt-break .bank-row > span:first-child{color:var(--muted,#6d5a3e);flex:0 1 42%;min-width:7em;padding-right:8px;line-height:1.35}
.mpt-break .bank-row .pay,.mpt-break .bank-row > span:last-child{font-weight:700;text-align:right;font-variant-numeric:tabular-nums;flex:1 1 58%;min-width:0;overflow-wrap:anywhere;word-break:break-word;line-height:1.35}
@media (max-width:720px){
  .mpt-break .bank-row{flex-direction:column;align-items:stretch;gap:2px;padding:8px 0}
  .mpt-break .bank-row > span:first-child{flex:none;max-width:none;min-width:0;padding-right:0;font-size:11px;letter-spacing:.06em;text-transform:uppercase}
  .mpt-break .bank-row .pay,.mpt-break .bank-row > span:last-child{text-align:left;flex:none}
}

</style>`+banner("Калькулятор","КМ и платёж · база "+TERMS_DATE,"TENET")+`
        <p class="lead">${pShow?"Три расчёта рядом: директ, флит с субсидией бренда и спеццена PANGO.":"Сначала комплектация. Кредит и СЖ открываются галочкой «Кредит»."}</p>
        <div class="km-stage${mtPlain?"":pShow?" km-4":useLoan&&showSplit?" km-3":""}"><!--t4lmt-credit-side-->
        <div class="km-chips">${kmChipGroups(m.id)}</div>
        <div class="km-layout${mtPlain?"":pShow?" km-4":useLoan&&showSplit?" km-3":""}">
          <div class="card km-disc">
            <p class="eyebrow">Калькулятор КМ · ${escape(m.name)}</p>
            ${ropUser?`<label class="check-row"><input id="kmRop" type="checkbox" ${ropOn?"checked":""} onchange="kmRopFlag=this.checked;try{localStorage.setItem('tenet-km-rop',this.checked?'1':'0')}catch(e){};view='calc';if(typeof render==='function')render();" /> <span>РОП</span></label>`:""}
            <label class="field" style="max-width:none;margin-top:8px"><span>РРЦ, ₽ · из условий ${TERMS_DATE}</span><input id="kmRrc" inputmode="numeric" value="${rrc}" /></label>
            <label class="field" style="max-width:none"><span>Сумма счёта, ₽ · из условий ${TERMS_DATE}</span><input id="kmInv" inputmode="numeric" value="${invoice}" /></label>
            ${debtUser&&!noKM&&!mtPlain&&!t7p4HideKm?`<label class="check-row km-debt-row" title="Возврат КМ"><input id="kmUseDebtReturn" type="checkbox" aria-label="Возврат КМ" ${useDebtReturn?"checked":""} /><span>Возврат КМ</span><input id="kmDebtReturn" class="km-debt-amt${useDebtReturn?"":" km-debt-amt--hid"}" inputmode="numeric" placeholder="сумма, ₽" aria-label="Сумма возврата КМ, ₽" value="${useDebtReturn?debtReturnAmt:""}" onclick="event.stopPropagation()" /></label>`:""}
            <label class="check-row"><input id="kmUseTi" type="checkbox" ${useTi?"checked":""} /> <span>Трейд-ин ${m.ti?rub(m.ti)+" / возмещение "+rub(m.tiBack):"нет в базе"}</span></label>
            <label class="check-row"><input id="kmUseLoan" type="checkbox" ${useLoan?"checked":""} /> <span>Кредит</span></label>
            ${showDealCr?`<label class="check-row"><input id="kmUseCr" type="checkbox" ${useCr?"checked":""} /> <span>${dealCrLabel} · ${rub(m.cr)}${m.crBack?` / возмещение ${rub(m.crBack)}`:""}</span></label>`:""}
            <label class="field" style="max-width:none"><span>Спецпредложение, ₽</span><input id="kmSpec" inputmode="numeric" value="${spec}" /></label>
            ${mtPlain?`<label class="check-row"><input id="kmUseDcTi" type="checkbox" ${kmVal("kmUseDcTi", false)?"checked":""} /> <span>Скидка от ДЦ за трейд-ин ${rub(50000)}</span></label>`:(noKM?"":`${useTi?`<label class="check-row"><input id="kmUseDcTi" type="checkbox" ${useDcTi?"checked":""} /> <span>Скидка от ДЦ за трейд-ин ${rub(KM_DC_DEF)}</span></label>`:""}`)}
            ${mtPlain||noKM?"":`${useTi&&useDcTi?`<label class="field" style="max-width:none"><span>Сумма скидки ДЦ за трейд-ин, ₽</span><input id="kmDcTi" inputmode="numeric" value="${dcTi||KM_DC_DEF}" /></label>`:""}`}
            ${mtPlain||noKM||t7p4NoDcCr?"":`${useLoan?`<label class="check-row"><input id="kmUseDcCr" type="checkbox" ${useDcCr?"checked":""} /> <span>Скидка от ДЦ за кредит${dcFit?` · до ${rub(dcFit)} в коридоре`:""}</span></label>`:""}`}
            ${mtPlain||noKM||t7p4NoDcCr?"":`${useLoan&&useDcCr?`<label class="field" style="max-width:none"><span>Сумма скидки ДЦ за кредит, ₽ · коридор от ${loDc} тыс.</span><input id="kmDcCr" inputmode="numeric" value="${dcCr}" /></label>`:""}`}
            <label class="field" style="max-width:none"><span>Д/О, ₽</span><input id="kmDo" inputmode="numeric" value="${addons}" /></label>
            <div class="note-box" style="margin-top:14px">
              <p class="eyebrow" style="margin:0 0 6px">Итоговая цена для клиента</p>
              ${Math.round(rrc+addons)>Math.round(client)?`<div class="calc-out" style="text-decoration:line-through;opacity:.42;margin-bottom:2px">${rub(Math.round(rrc+addons))} ₽</div>`:""}
              <div class="calc-out">${rub(Math.round(client))} ₽</div>
              <p class="calc-note">Авто ${rub(Math.round(carPrice))} + Д/О ${rub(Math.round(addons))}. Каско не входит.${discount?` Скидка ${rub(Math.round(discount))}.`:""}</p>
            </div>
            ${_pg?`<div class="note-box">Спеццена ${rub(_pg.cash)} без трейд-ин · ${rub(_pg.ti)} с трейд-ин. ${(selected&&selected.invoice)?"Этот VIN по спеццене — блок PANGO.":"Блок PANGO — спеццена для сравнения."}</div>`:""}
            ${useLoan
              ?`<label class="field" style="max-width:none"><span>Каско расширенное, ₽${noKM&&!mtPlain?" · минимум "+rub(cascoMin):""}</span><input id="kmPack" inputmode="numeric" value="${pack}" /></label>`
              :`<label class="field" style="max-width:none"><span>КАСКО, ₽${noKM&&!mtPlain?" · минимум "+rub(cascoMin):""}</span><input id="kmCasco" inputmode="numeric" value="${casco}" /></label>`}
            ${mtPlain&&_pg?`<div class="note-box"><!--t4lmt-bg-note-->Без границ · до 31.01 (для изначально директовых авто): <b>${rub(_pg.cash)} ₽</b> нал / <b>${rub(_pg.ti)} ₽</b> с трейд-ин</div>`:""}
            ${!noKM&&prio?`<div class="note-box">Приоритетный VIN ${escape(kmVin)}. ${lo===hi?"Фикс "+lo:("Коридор "+lo+" … "+hi)} тыс.</div>`:""}
            ${useLoan&&(mtPlain||(!showSplit&&!pShow))?`<p class="eyebrow" style="margin-top:12px">Первый взнос</p>
              <div class="down-mode">
                <button type="button" class="chip ${downMode==="sum"?"on":""}" data-down-mode="sum">Сумма, ₽</button>
                <button type="button" class="chip ${downMode!=="sum"?"on":""}" data-down-mode="pct">Проценты</button>
              </div>
              <input type="hidden" id="cDownMode" value="${downMode}" />
              ${downMode==="sum"
                ?`<label class="field" style="max-width:none"><span>Первый взнос, ₽</span><input id="cDown" inputmode="numeric" value="${down}" /></label>`
                :`<label class="field" style="max-width:none"><span>Первый взнос, %</span><input id="cDownPct" type="number" inputmode="numeric" min="1" max="99" step="1" value="${downPct}" /></label>`}
              <p class="calc-note">${rub(down)} ₽${downMode==="pct"?" · "+downPct+"% от цены авто":" · ≈ "+downPct+"%"}${(showMpt||showSub||showFleet)?` · ${showFleet?"флит":"субс. бренда"}: ${rub(priceMpt)} − ПВ в авто ${rub(downMptCar)} = тело ${rub(creditMpt)}`:""}</p>
              <label class="field" style="max-width:none"><span>Срок, мес.</span><select id="cMonths" class="km-term">${kmTermOptions(months)}</select></label>`:""}
            <button type="button" class="btn ivory" id="kmToOffer" style="margin-top:16px;width:100%">Сформировать КП</button>
          </div>
          ${!mtPlain&&((useLoan&&showSplit)||pShow)?`<div class="km-credit"><div class="card km-pv">
          <p class="eyebrow">Первый взнос</p>
          <div class="km-pv-row">
            <div class="down-mode">
              <button type="button" class="chip ${downMode==="sum"?"on":""}" data-down-mode="sum">Сумма, ₽</button>
              <button type="button" class="chip ${downMode!=="sum"?"on":""}" data-down-mode="pct">Проценты</button>
            </div>
            ${downMode==="sum"
              ?`<label class="field"><span>Первый взнос, ₽</span><input id="cDown" inputmode="numeric" value="${down}" /></label>`
              :`<label class="field"><span>Первый взнос, %</span><input id="cDownPct" type="number" inputmode="numeric" min="1" max="99" step="1" value="${downPct}" /></label>`}
            <label class="field"><span>Срок, мес.</span><select id="cMonths" class="km-term">${kmTermOptions(months)}</select></label>
          </div>
          <input type="hidden" id="cDownMode" value="${downMode}" />
          <p class="calc-note">${rub(down)} ₽${downMode==="pct"?" · "+downPct+"% от цены авто":" · ≈ "+downPct+"%"}${(showMpt||showSub||showFleet)?` · ${showFleet?"флит":"субс. бренда"}: ${rub(priceMpt)} − ПВ в авто ${rub(downMptCar)} = тело ${rub(creditMpt)}`:""}</p>
        </div>${altPick}<div class="km-pays">
          <div class="pay-col std km-pay${t7p4NoDcCr?" t7p4-direct":""}">
            <p class="eyebrow">Директ</p>
            <p class="calc-note">ПВ ${rub(down)} · тело ${rub(credit)}</p>
            ${kmPayRows(banks,"pay","over")}
            <p class="calc-note">${isPlus?"Ставки TENET PLUS, ИП 1938/И.":"Ставки TENET ФИНАНС, ИП 3172/И."} Кредит = авто ${rub(price)} − ПВ + Д/О ${rub(addons)} + каско ${rub(pack)} + комиссия банка.</p>
            ${plusAltDirect}
          </div>
          ${t7p4NoDcCr?kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan}):""}
          <div class="pay-col ${showSub?"sub":"mpt"} km-pay${t7p4NoDcCr?" t7p4-fleet":""}">
            <p class="eyebrow">${showFleet||isPlus?"Флит · Совкомбанк 19,2%":showSub?"Флит · субсидия бренда":"Флит · Совкомбанк 19,2%"}</p>
            ${typeof fleetBodyTop==="function"?fleetBodyTop(qFleet):""}
            ${kmPayRows(banksMpt,"payMpt","overMpt")}
            ${typeof fleetBodyRows==="function"?fleetBodyRows(qFleet):`<div class="bank-row"><span>Тело кредита</span><span class="pay">${rub(creditMpt)}</span></div>`}
            ${typeof fleetClientRow==="function"?fleetClientRow(qFleet):""}
            <details class="calc-more">
              <summary>Подробности расчёта</summary>
              <p class="calc-note">${typeof fleetSubNote==="function"?fleetSubNote(qFleet):""}</p>
              ${mptBreak}
            </details>
            ${plusAltFleet}
          </div>
          ${pShow?`<div class="pay-col pango km-pay${t7p4NoDcCr?" t7p4-pango":""}">
            <p class="eyebrow">Спеццена · PANGO</p>
            <p class="eyebrow" style="margin-top:8px">18,4% без комиссий</p>
            <div class="bank-row pay-top"><span><b>Платёж</b><br/><small>${pRateA}% · ${months} мес. · переплата ~${rub(Math.round(pOverA))}</small></span><span class="pay">${rub(Math.round(pPayA))} ₽</span></div>
            <div class="bank-row"><span>Тело кредита</span><span class="pay">${rub(pBase)}</span></div>
            <p class="eyebrow" style="margin-top:8px">15,4% · НСС в теле</p>
            <div class="bank-row pay-top"><span><b>Платёж</b><br/><small>${pRateB}% · ${months} мес. · переплата ~${rub(Math.round(pOverB))}</small></span><span class="pay">${rub(Math.round(pPayB))} ₽</span></div>
            <div class="bank-row"><span>Тело с НСС</span><span class="pay">${rub(pCreditB)}</span></div>
            <details class="calc-more">
              <summary>Подробности расчёта</summary>
              <p class="calc-note">${selected&&selected.invoice?"Этот VIN по спеццене.":"Если машина по спеццене."} Фикс ${pWithTi?"с трейд-ин":"без трейд-ин"} ${rub(pFix)}. Каско + GAP + ДМС ${rub(pBundle)} всегда в кредите.</p>
              <div class="bank-row"><span>Цена авто</span><span class="pay">${rub(pFix)}</span></div>
              <div class="bank-row"><span>Первый взнос</span><span class="pay">${rub(pDownP)}</span></div>
              <div class="bank-row"><span>Каско + GAP + ДМС</span><span class="pay">${rub(pBundle)}</span></div>
              ${finDelta?`<div class="bank-row"><span>Д/О и каско сверх нормы</span><span class="pay">${finDelta>0?"+":"−"} ${rub(Math.abs(finDelta))}</span></div>`:""}
              <div class="bank-row"><span>НСС 0,89% × ${pYearsLabel} ${pYearsWord}</span><span class="pay">${rub(pNss)}</span></div>
            </details>
          </div>`:""}${t7p4NoDcCr&&pShow?kmT7p4T8Pango({useTi, useDcTi, down, months, finDelta}):""}</div></div>`: `<div class="km-right">
            ${useLoan?`<div class="card">
              <p class="eyebrow">Кредит · ${escape(m.name)}</p>
              <p class="calc-note">ПВ от цены авто ${rub(price)} ₽, без Д/О и каско. В кредит входят авто − ПВ, Д/О, каско расширенное и комиссия банка.</p>
              ${showMpt||showSub||showFleet?`<p class="eyebrow" style="margin-top:16px">${showFleet||isPlus?"Флит · Совкомбанк 19,2%":showSub?"Флит · субсидия бренда":"Флит · Совкомбанк 19,2%"}</p>
              ${typeof fleetBodyTop==="function"?fleetBodyTop(qFleet):""}
              ${kmPayRows(banksMpt,"payMpt","overMpt")}
              ${typeof fleetBodyRows==="function"?fleetBodyRows(qFleet):`<div class="bank-row"><span>Тело кредита</span><span class="pay">${rub(creditMpt)}</span></div>`}
              ${typeof fleetClientRow==="function"?fleetClientRow(qFleet):""}
              <details class="calc-more"><summary>Подробности расчёта</summary>
              <p class="calc-note">${typeof fleetSubNote==="function"?fleetSubNote(qFleet):""}</p>
              ${mptBreak}</details>`
              :`<p class="eyebrow" style="margin-top:16px">Платёж в месяц</p>
              ${kmPayRows(banks,"pay","over")}`}
              <p class="calc-note">${showSub?"Субсидия бренда. ":showFleet?"Флит. ":""}${isPlus?"Ставки TENET PLUS, ИП 1938/И.":"Ставки TENET ФИНАНС, ИП 3172/И."} Кредит = авто ${rub(price)} − ПВ + Д/О ${rub(addons)} + каско ${rub(pack)} + комиссия банка.</p>
            </div>`:`<div class="card"><p class="eyebrow">Кредит</p><p class="lead" style="max-width:none">Включите галочку «Кредит», чтобы открыть расчёт платежа${canSub?" и сравнение с субсидией бренда":""}.</p></div>`}
            ${kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan})}
          </div>`}
        </div>
        </div>
        <div class="${!mtPlain&&((useLoan&&showSplit)||pShow)?"km-bottom":""}">
          ${mtPlain||(selected&&selected.invoice&&_pg)?"":`<div class="card dc-result ${ok?"ok":"bad"}"><!--spec-no-km-->
            ${noKM?"":`<p class="eyebrow">КМ без НДС${selected&&selected.invoice&&_pg?" · спеццена":""}</p>
            <div class="calc-out">${rub(Math.round((selected&&selected.invoice&&_pg?pKm:km)/1000)*1000)} ₽</div>
            <p class="calc-note">${(m.id==="l6e"||m.id==="l6u"||m.id==="l6u4")&&typeof kmFixPair==="function"?("КМ "+kmFixPair(kmVin, prio, m)+" · "):""}${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс. · ${debtK>0?`КМ ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)} → после возврата КМ ${Math.round((selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmNetK))}`:`сейчас ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)}`} тыс. · ${(selected&&isPangoDeal(selected,m.id)&&_pg?pOk:ok)?(lo===hi?"на фиксе":"в коридоре"):"вне коридора"}</p>`}
            <div class="note-box">${selected&&selected.invoice&&_pg?`Спеццена <b>${rub(pFix)} ₽</b> · скидка от РРЦ ${rub(pDiscount)}<br/>Маржа 1С ${rub(Math.round(pMargin))} · бонус ${rub(Math.round(pBonus))} · доход на железе ${rub(Math.round(pIron))}<br/>Каско 80 000 + GAP/ДМС ${rub(pCard)} внутри PANGO${useTi?" · возмещение трейд-ин "+rub(pTiBack):""}`:`Цена авто <b>${rub(Math.round(carPrice))} ₽</b> · клиенту с Д/О <b>${rub(Math.round(client))} ₽</b><br/>Скидка ${rub(Math.round(discount))} · маржа 1С ${rub(Math.round(margin))}<br/>Бонус ${rub(Math.round(bonus))} (${Math.round(m.bonus*100)}%) · доход на железе ${rub(Math.round(iron))}<br/>НДС ${m.vat===1.22?"22%":"20%"}${mtPlain?"":` · сбор ${Math.round(m.fee*100)}% от цены авто`}${prio?" · приоритет":""}`}</div>
          </div>`}
          ${!mtPlain&&((useLoan&&showSplit)||pShow)?kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan}):""}
        </div>
        ${t7p4NoDcCr&&!((useLoan&&showSplit)||pShow)?`<div class="km-layout">${kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan})}</div>`:""}<!--t7p4-t8-prio-->`;
    }
    function kmT7p4T8Offer(opts){
      /* Приоритетное предложение T8 Prime 4WD под расчётом T7 Prime 4WD. КМ только здесь: −100 с ТИ / 0 без ТИ. Сама t8p4 остаётся 0/50. */
      const t8=(typeof KM_MODELS!=="undefined"?KM_MODELS:[]).find(x=>x&&x.id==="t8p4");
      if(!t8) return "";
      const useTi=!!(opts&&opts.useTi);
      const useDcTi=!!(opts&&opts.useDcTi);
      const dcTi=useDcTi?Math.max(0, Number(opts.dcTi)||(typeof KM_DC_DEF==="number"?KM_DC_DEF:100000)):0;
      const spec=Math.max(0, Number(opts&&opts.spec)||0);
      const addons=Math.max(0, Number(opts&&opts.addons)||0);
      const pack=Math.max(0, Number(opts&&opts.pack)||150000);
      const casco=Math.min(pack, 80000);
      const card=Math.max(0, pack-80000);
      const months=Math.max(1, Math.round(Number(opts&&opts.months)||60));
      const downPct=Math.max(1, Math.min(99, Math.round(Number(opts&&opts.downPct)||20)));
      const rrc=Number(t8.rrc)||0;
      const invoice=Number(t8.dealer)||0;
      const tiAmt=useTi?(Number(t8.ti)||0):0;
      const tiBack=useTi?(Number(t8.tiBack)||0):0;
      const discount=tiAmt+spec+dcTi;
      const carPrice=Math.max(0, rrc-discount);
      const bonus=invoice>0?(invoice/t8.vat)*t8.bonus:0;
      const margin=rrc-invoice;
      const iron=margin-discount+tiBack+bonus*1.2;
      const kmNow=(addons*0.3+casco*0.3+card*0.8+iron)/t8.vat-carPrice*t8.fee;
      const kmK=kmNow/1000;
      const kmFix=useTi?-100:0;
      const ok=kmK+0.05>=kmFix && kmK-0.05<=kmFix;
      const price=Math.round(carPrice);
      const downMode=opts&&opts.downMode==="sum"?"sum":"pct";
      let down=downMode==="sum"?Math.max(0, Math.min(price, Math.round(Number(opts&&opts.down)||0))):Math.round(price*downPct/100);
      const pctUsed=price>0?Math.round(down*1000/price)/10:downPct;
      const feeDefault=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(typeof KM_BANK_FEE==="number"?KM_BANK_FEE:100000);/*km-rop-fee*/
      const rateGroup=typeof kmRateGroup==="function"?kmRateGroup(t8):"t4_t8";
      const banks=(typeof KM_BANKS!=="undefined"?KM_BANKS:[]).map(b=>{
        const bFee=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(b.fee??feeDefault);/*km-rop-fee*/
        const bExtras=addons+pack+bFee;
        const bCredit=Math.max(0, price-down+bExtras);
        if(typeof kmBankHasTerm==="function" && !kmBankHasTerm(b.id, months)) return Object.assign({}, b, {fee:bFee, rate:0, term:months, capped:false, na:true, pay:0, over:0});
        const look=typeof kmBankRate==="function"?kmBankRate(b.id, rateGroup, months, pctUsed):{rate:b.rate||0, term:months, capped:false};
        const term=look.term||months;
        const pay=typeof calcPay==="function"?calcPay(price+bExtras, down, term, look.rate):0;
        return Object.assign({}, b, {fee:bFee, rate:look.rate, term, capped:!!look.capped, na:false, pay, over:pay*term-bCredit});
      });
      const rows=banks.map(b=>{
        const yearsWant=Math.round(months/12);
        const yearsHave=Math.round(b.term/12);
        const note=b.na?"нет срока":(b.capped?`нет ${yearsWant} ${yearsWant===1?"года":"лет"} · считаем ${b.term} мес. (${yearsHave} ${yearsHave===1?"год":yearsHave<5?"года":"лет"})`:`${b.term} мес.`);
        const pay=b.na?0:Math.round(b.pay||0);
        const over=b.na?0:Math.round(b.over||0);
        const isSov=b.id==="sovcom" || /совком/i.test(b.name||"");
        const isRed=b.id==="sber" || b.id==="otp" || /сбер/i.test(b.name||"") || /отп/i.test(b.name||"");
        const cls=isSov?"bank-row sovcom-priority":(isRed?"bank-row bank-pay-alert":"bank-row");
        const style=isSov?' style="background:#f3faf4;border-radius:10px;padding:12px 14px;margin:4px -6px;box-shadow:0 0 0 2px #1b7f3a"':(isRed?' style="background:#fdeeee;border-radius:10px;padding:12px 14px;margin:4px -6px;box-shadow:0 0 0 2px #b42318"':'');
        const badge=isSov?' <span style="background:#1b7f3a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;margin-left:6px;letter-spacing:.04em">ПРИОРИТЕТ</span>':'';
        if(b.na) return `<div class="${cls}"${style}><span><b>${escape(b.name)}</b>${badge}<br/><small>нет срока</small></span><span class="pay">—</span></div>`;
        return `<div class="${cls}"${style}><span><b>${escape(b.name)}</b>${badge}<br/><small>${b.rate}% · ${note} · переплата ~${rub(over)}</small></span><span class="pay"${isSov?' style="font-size:20px;color:#146c2e"':(isRed?' style="font-size:20px;color:#b42318"':'')}>${rub(pay)} ₽</span></div>`;
      }).join("");
      const bits=[];
      if(tiAmt) bits.push("трейд-ин −"+rub(tiAmt));
      if(dcTi) bits.push("ДЦ ТИ −"+rub(dcTi));
      if(spec) bits.push("спец −"+rub(spec));
      const discTxt=bits.length?bits.join(" · "):"без скидок";
      return `<div class="card t7p4-t8-prio" style="margin-top:14px;border:1.5px solid #1b7f3a;box-shadow:inset 4px 0 0 #1b7f3a">
        <p class="eyebrow" style="color:#146c2e">Приоритет · TENET T8 Prime 4WD <span style="background:#1b7f3a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;margin-left:6px;letter-spacing:.04em">ПРИОРИТЕТ</span></p>
        <p class="calc-note">Расчёт кредита рядом с T7 Prime 4WD. КМ этого предложения −100 с трейд-ином / 0 без трейд-ина. КМ самой T8 Prime 4WD в её калькуляторе не меняется.</p>
        <p class="calc-note">РРЦ ${rub(rrc)} · ${discTxt} · цена авто ${rub(price)} · ПВ ${rub(down)} · ${pctUsed}% · ${months} мес.</p>
        ${rows}
        <div class="note-box" style="margin-top:10px">КМ без НДС <b>${rub(Math.round(kmNow/1000)*1000)} ₽</b> · фикс ${kmFix} тыс. ${useTi?"с трейд-ином":"без трейд-ина"} · сейчас ${Math.round(kmK)} тыс. · ${ok?"на фиксе":"вне фикса"}</div>
        <p class="calc-note">Ставки TENET ФИНАНС, группа T8. Скидка ДЦ за кредит в этом блоке не применяется. Тот же процент взноса, срок, Д/О и каско, что в расчёте T7, если кредит включён; иначе ПВ 20% и 60 мес.</p>
        <button type="button" class="chip" data-km-id="t8p4">Открыть T8 Prime 4WD</button>
      </div>`;
    }

    function kmT7p4T8Pango(opts){
      /* Pango T8 Prime 4WD под колонкой Pango T7. Спеццена только из pangoOf("t8p4") / PANGO_FIX / PANGO_BG. */
      const pg=(typeof pangoOf==="function")?pangoOf("t8p4"):((typeof PANGO_BG!=="undefined"&&PANGO_BG.t8p4)||(typeof PANGO_FIX!=="undefined"&&PANGO_FIX.t8p4)||null);
      if(!pg || !(Number(pg.cash)>0) || !(Number(pg.ti)>0)) return "";
      const withTi=!!(opts&&(opts.useTi||opts.useDcTi));
      const pFix=withTi?Number(pg.ti):Number(pg.cash);
      const down=Math.max(0, Number(opts&&opts.down)||0);
      const pDownP=Math.max(0, Math.min(pFix, down));
      const months=Math.max(1, Math.round(Number(opts&&opts.months)||60));
      const finDelta=Number(opts&&opts.finDelta)||0;
      const pBundle=typeof PANGO_BUNDLE==="number"?PANGO_BUNDLE:150000;
      const pRateA=typeof PANGO_RATE_A==="number"?PANGO_RATE_A:18.4;
      const pRateB=typeof PANGO_RATE_B==="number"?PANGO_RATE_B:15.4;
      const pNssRate=typeof PANGO_NSS==="number"?PANGO_NSS:0.0089;
      const pYears=months/12;
      const pYearsLabel=Math.abs(pYears-Math.round(pYears))<0.05?String(Math.round(pYears)):pYears.toFixed(1);
      const yNum=Number(pYearsLabel);
      const pYearsWord=(yNum===1)?"год":(yNum>1&&yNum<5&&Math.abs(yNum-Math.round(yNum))<0.05?"года":"лет");
      const pBase=Math.max(0, pFix-pDownP)+pBundle+finDelta;
      const pNss=Math.round(pBase*pNssRate*pYears);
      const pCreditB=pBase+pNss;
      const pPayA=typeof calcPay==="function"?calcPay(pBase+pDownP, pDownP, months, pRateA):0;
      const pPayB=typeof calcPay==="function"?calcPay(pCreditB+pDownP, pDownP, months, pRateB):0;
      const pOverA=pPayA*months-pBase;
      const pOverB=pPayB*months-pCreditB;
      return `<div class="pay-col pango km-pay t7p4-pango-t8">
        <p class="eyebrow">Спеццена · Pango · T8 Prime 4WD</p>
        <p class="eyebrow" style="margin-top:8px">18,4% без комиссий</p>
        <div class="bank-row pay-top"><span><b>Платёж</b><br/><small>${pRateA}% · ${months} мес. · переплата ~${rub(Math.round(pOverA))}</small></span><span class="pay">${rub(Math.round(pPayA))} ₽</span></div>
        <div class="bank-row"><span>Тело кредита</span><span class="pay">${rub(pBase)}</span></div>
        <p class="eyebrow" style="margin-top:8px">15,4% · НСС в теле</p>
        <div class="bank-row pay-top"><span><b>Платёж</b><br/><small>${pRateB}% · ${months} мес. · переплата ~${rub(Math.round(pOverB))}</small></span><span class="pay">${rub(Math.round(pPayB))} ₽</span></div>
        <div class="bank-row"><span>Тело с НСС</span><span class="pay">${rub(pCreditB)}</span></div>
        <details class="calc-more">
          <summary>Подробности расчёта</summary>
          <p class="calc-note">Спеццена T8 Prime 4WD. Фикс ${withTi?"с трейд-ин":"без трейд-ин"} ${rub(pFix)}. Каско + GAP + ДМС ${rub(pBundle)} всегда в кредите.</p>
          <div class="bank-row"><span>Цена авто</span><span class="pay">${rub(pFix)}</span></div>
          <div class="bank-row"><span>Первый взнос</span><span class="pay">${rub(pDownP)}</span></div>
          <div class="bank-row"><span>Каско + GAP + ДМС</span><span class="pay">${rub(pBundle)}</span></div>
          ${finDelta?`<div class="bank-row"><span>Д/О и каско сверх нормы</span><span class="pay">${finDelta>0?"+":"−"} ${rub(Math.abs(finDelta))}</span></div>`:""}
          <div class="bank-row"><span>НСС 0,89% × ${pYearsLabel} ${pYearsWord}</span><span class="pay">${rub(pNss)}</span></div>
        </details>
      </div>`;
    }
    function calcVinBar(){
      const q=escape(typeof kmVinQuery==="string"?kmVinQuery:(typeof kmVin==="string"?kmVin:""));
      const miss=(typeof kmVinMiss==="string" && kmVinMiss)?`<p class="calc-note">${escape(kmVinMiss)}</p>`:"";
      const now=(typeof kmVin==="string" && kmVin)?`<p class="calc-note">Считаем VIN <b>${escape(kmVin)}</b></p>`:"";
      return `<div class="card" style="margin-bottom:12px"><button type="button" class="btn ghost" id="backStock">← На склад</button><p class="eyebrow">Конкретный VIN</p><div class="km-vin-row"><input id="kmVinFind" class="st-vin-search" type="search" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="VIN со склада" value="${q}"><button type="button" class="chip on" id="kmVinGo">Считать</button></div>${now}${miss}</div>`;
    }
    function calc(){
      if(needAuth()) return login();
      calcMode="km";
      return calcKm();
    }
