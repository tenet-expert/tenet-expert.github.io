    const KM_BANK_FEE = 30000;/*ДМС банка по умолчанию; по банкам — KM_BANKS.fee (Сбер и ОТП 130 000, остальные 30 000), с 28.12.2026*/
    function kmBankRate(bankId, group, months, downPct){
      const terms=KM_BANK_MONTHS[bankId]||KM_BANK_MONTHS.sber;
      const n=Math.max(1, Number(months)||60);
      let idx=0;
      const exact=terms.indexOf(n);
      if(exact>=0) idx=exact;
      else if(n>=terms[terms.length-1]) idx=terms.length-1;
      else if(n<=terms[0]) idx=0;
      else {
        let best=Math.abs(terms[0]-n);
        for(let i=1;i<terms.length;i++){
          const d=Math.abs(terms[i]-n);
          if(d<best){ best=d; idx=i; }
        }
      }
      const band=kmDownBand(downPct);
      if(group==="tiggo7"){/*chery-t7l*/
        if(bankId==="vtb") return {rate:0, term:n, band, capped:false, na:true};/*ВТБ для Chery не показываем: как было до ИП 3059/И*/
        const ct=(typeof KM_BANK_RATES_TIGGO7!=="undefined" && KM_BANK_RATES_TIGGO7[bankId])||null;
        const cr=ct&&ct[band];
        if(!cr) return {rate:0, term:n, band, capped:false, na:true};
        let cRate=cr[idx], cTerm=terms[idx];
        if(cRate==null){ for(let i=idx;i>=0;i--){ if(cr[i]!=null){ cRate=cr[i]; cTerm=terms[i]; break; } } }
        return {rate:Number(cRate)||0, term:cTerm, band, capped:cTerm!==n};
      }
      if((bankId==="otp"||bankId==="vtb") && !(KM_BANK_RATES[bankId]||{})[group]) return {rate:0, term:n, band, capped:false, na:true};/*ОТП и ВТБ: только группы из ИП 3059/И (не Chery, не T+)*/
      const table=(KM_BANK_RATES[bankId]||{})[group]||(KM_BANK_RATES[bankId]||{}).t4l_t7||{};
      if(bankId==="vtb" && !table[band]) return {rate:0, term:n, band, capped:false, na:true};/*ВТБ: строки ПВ 0–9,99% нет в ИП*/
      const row=table[band]||table[10]||table[20]||[];
      let rate=row[idx];
      let term=terms[idx];
      if(rate==null || !(rate>=0)){
        for(let i=idx;i>=0;i--){
          if(row[i]!=null && row[i]>=0){ rate=row[i]; term=terms[i]; break; }
        }
      }
      return {rate: Number(rate)||0, term, band, capped: term!==n};
    }
