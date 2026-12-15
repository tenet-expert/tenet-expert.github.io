#!/usr/bin/env python3
"""Priority scales are in terms-calc-ui-a.js. This adds the live Leaderboard."""
from pathlib import Path

CSS = """
.prio-scales{display:flex;flex-direction:column;gap:10px;margin:4px 0 16px}
.prio-people{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.prio-scale{background:#fff;border:1px solid var(--border);border-radius:12px;padding:10px 12px}
.prio-scale .row{display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-size:14px}
.prio-scale .row span{color:#6d6458;font-weight:650;font-variant-numeric:tabular-nums}
.prio-scale.team{background:#1c1a17;color:#fff;border-color:#1c1a17}
.prio-scale.team .row span{color:#e7d7c3}
.prio-track{height:8px;border-radius:999px;background:#f3eadc;margin-top:8px;overflow:hidden}
.prio-scale.team .prio-track{background:rgba(255,255,255,.16)}
.prio-fill{height:100%;border-radius:999px;background:#8a6840;width:0}
.prio-scale.team .prio-fill{background:#e7d7c3}
.prio-scale.won .prio-fill{background:#2e7d32}
.prio-scale.team.won .prio-fill{background:#b7e0b2}
.lb-table{width:100%;border-collapse:collapse;font-size:13px}
.lb-table th,.lb-table td{padding:8px 8px;border-bottom:1px solid var(--border);text-align:right;white-space:nowrap}
.lb-table th:first-child,.lb-table td:first-child,.lb-table th:nth-child(2),.lb-table td:nth-child(2){text-align:left}
.lb-table th{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:#6d6458}
.lb-row.me{background:#fbf7f1}
.lb-place{font-weight:800}
.lb-feed{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.lb-hit{display:flex;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:#fff}
.lb-hit b{display:block}
.lb-hit small{color:#6d6458}
@media(max-width:700px){.prio-people{grid-template-columns:1fr}}


.lb-rep-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:6;background:var(--bg);padding:6px 0 8px}
.lb-rep-bar span{display:flex;gap:6px}
body:has(.lb-rep-page) .wrap{max-width:none;width:100%;padding:14px 16px 48px}
.lb-sheet{width:100%;max-width:100%;box-sizing:border-box;background:#fff;border:1px solid var(--border);border-radius:12px;padding:14px 12px 12px}
.lb-rep-h{margin:0 0 6px;font-size:12px;font-weight:750;letter-spacing:.04em;text-transform:uppercase;color:#6d6458}
.lb-blocks{display:flex;flex-direction:column;gap:18px}
.lb-block{border:1px solid #e4dfd4;border-radius:14px;padding:12px 12px 8px}
.lb-block.a{background:#f7f4ee;border-color:#d9cbb6}
.lb-block.a .lb-rep{table-layout:fixed;width:100%}
.lb-block.a .lb-rep th:first-child,.lb-block.a .lb-rep td:first-child{width:11%}
.lb-block.b{background:#f3f6f1;border-color:#c9d7c4;flex:1;min-width:0}
.lb-pair{display:flex;gap:12px;align-items:stretch}
.lb-pair .lb-block{overflow-x:auto}
.lb-block.c{background:#f7f1e6;border-color:#e0cba8;flex:1.15;min-width:0}
.lb-block.d{background:#eef3f6;border-color:#c5d4de;flex:1.15;min-width:0}
.lb-block.e{background:#f6eef3;border-color:#dcc5d4;flex:0.95;min-width:0}
.lb-block.f{background:#f8f3e8;border-color:#e2d2b0;flex:1.45;min-width:0}
@media(max-width:900px){
  .lb-pair{flex-direction:column}
  .lb-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
  .lb-scroll .lb-rep{width:max-content;min-width:100%;table-layout:auto;border-collapse:separate;border-spacing:0;font-size:13px}
  .lb-block.a .lb-scroll .lb-rep{width:max-content;min-width:100%;table-layout:auto}
  .lb-block.a .lb-scroll .lb-rep th:first-child,.lb-block.a .lb-scroll .lb-rep td:first-child{width:auto}
  .lb-scroll .lb-rep th,.lb-scroll .lb-rep td{white-space:nowrap;padding:7px 8px}
  .lb-scroll .lb-rep th{font-size:10px;white-space:nowrap}
  .lb-scroll .lb-rep th:first-child,.lb-scroll .lb-rep td:first-child{position:sticky;left:0;z-index:2;min-width:108px;box-shadow:6px 0 8px -6px rgba(28,26,23,.28)}
  .lb-block.a .lb-scroll .lb-rep th:first-child,.lb-block.a .lb-scroll .lb-rep td:first-child{background:#f7f4ee}
  .lb-block.e .lb-scroll .lb-rep th:first-child,.lb-block.e .lb-scroll .lb-rep td:first-child{background:#f6eef3}
  .lb-block.c .lb-scroll .lb-rep th:first-child,.lb-block.c .lb-scroll .lb-rep td:first-child{background:#f7f1e6}
  .lb-block.d .lb-scroll .lb-rep th:first-child,.lb-block.d .lb-scroll .lb-rep td:first-child{background:#eef3f6}
  .lb-block.f .lb-scroll .lb-rep th:first-child,.lb-block.f .lb-scroll .lb-rep td:first-child{background:#f8f3e8}
}
.lb-rep tr.sum td{font-weight:800;border-top:2px solid #1c1a17}
.lb-bad{color:#c62828;font-weight:800}
.lb-mid{color:#b8860b;font-weight:800}
.lb-ok{color:#2e7d32;font-weight:800}
.lb-duo{white-space:nowrap}
.lb-duo i{font-style:normal;color:#8a8074;padding:0 3px}
.lb-fold{display:none}
.lb-fold.open{display:block}
.lb-fold-btn{cursor:pointer}
.lb-fold-btn>b::before{content:"▸ ";color:#8a6840}
.lb-fold-btn.open>b::before{content:"▾ "}
tr.lb-fold-btn td:first-child b::before{content:"▸ ";color:#8a6840}
tr.lb-fold-btn.open td:first-child b::before{content:"▾ "}
.lb-rep .lb-sub{padding-left:12px;color:#5e564c}
.lb-line.sub>b{font-weight:650}
.lb-fold-empty{margin:0;padding:6px 0 8px 8px;color:#6d6458;font-size:12px}
tr.lb-fold-row{display:none}
tr.lb-fold-row.open{display:table-row}
.lb-rep{width:100%;border-collapse:collapse;font-size:clamp(11px,.68vw,13px)}
.lb-rep.lb-rep-sm{width:auto}
.lb-rep.lb-rep-sm th,.lb-rep.lb-rep-sm td{width:1%;padding-left:10px;padding-right:10px}
.lb-rep th,.lb-rep td{border-bottom:1px solid #e4dfd4;padding:6px 4px;text-align:right;white-space:nowrap}
.lb-rep th{white-space:normal;line-height:1.15;vertical-align:bottom}
.lb-rep th:first-child,.lb-rep td:first-child{text-align:left}
.lb-rep th{font-size:clamp(9px,.55vw,11px);letter-spacing:.03em;text-transform:uppercase;color:#6d6458;font-weight:700}
.lb-rep tr.other td{color:#6d6458}
.lb-rep-note{margin:8px 0 0;font-size:11px;color:#6d6458}

.lb-phone{display:none}
.lb-sum{margin:0 0 8px;color:#6d6458;font-size:13px}
.lb-card h3{margin:2px 0 4px}
.lb-hit{display:block}
.lb-hit-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
.lb-feed-label{margin:12px 0 0;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#6d6458;font-weight:700}
.lb-scale{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:4px;margin-top:8px}
.lb-scale span{min-width:0;font-size:10px;line-height:1.15;text-align:center;color:#8a8175;background:#f3eadc;border-radius:7px;padding:6px 2px}
.lb-scale span.on{color:#fff;font-weight:700}
.lb-scale span.on.s0{background:#c4a574;color:#1c1a17}
.lb-scale span.on.s1{background:#8a6840}
.lb-scale span.on.s2{background:#5c4630}
.lb-scale span.on.s3{background:#1c1a17}
.lb-scale span.on.s4{background:#1c1a17}
.lb-scale span:last-child.on.now{background:#2e7d32;color:#fff}
@media(max-width:720px){
  .lb-desk{display:none}
  .lb-phone{display:block}
  .lb-modes{overflow:visible;flex-wrap:wrap;padding-bottom:0}
  .lb-card{margin-top:8px;padding:12px 10px 8px}
  .lb-card h3{font-size:18px;line-height:1.15}
  .lb-sum{font-size:12px;line-height:1.3;margin:0 0 8px}
  .lb-key,.lb-line{display:grid;grid-template-columns:104px minmax(0,1fr) 7px minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) 7px minmax(0,1fr) minmax(0,1fr) 7px minmax(0,1fr) minmax(0,1fr);column-gap:0;align-items:center}
  .lb-key s,.lb-line s{display:block;height:16px;border-left:1px solid #cfc6b8;text-decoration:none}
  .lb-line>i,.lb-key>span:not(:first-child){padding:4px 0}
  .lb-line>i.g2,.lb-key>span.g2{background:#f7f1e6}
  .lb-line>i.g3,.lb-key>span.g3{background:#f3eee6}
  .lb-line>i.g4,.lb-key>span.g4{background:#eef3ee}
  .lb-key{color:#6d6458;font-size:9px;font-weight:700;letter-spacing:0;text-transform:uppercase;padding-bottom:2px;text-align:center}
  .lb-key>span:first-child{text-align:left}
  .lb-line{padding:7px 0;border-bottom:1px solid var(--border);text-align:center;font-variant-numeric:tabular-nums;font-size:14px;font-weight:750}
  .lb-line>b{font-size:13px;font-weight:750;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .lb-line>i{font-style:normal}
  .lb-line>i:last-child{font-weight:800}
  .lb-line.other>b,.lb-line.other>i{color:#6d6458}
}
"""

JS = r'''
    const BOARD_OCT = "1QJ0Wng-oItBWPDw03PKZ-hTAteaYOvUQVOm-6pautVc";
    const BOARD_SEP = "1PvC2EbyeIIewE2PFPKYOI7dxZAEbGAAiwy6jtxLM5kg";
    const BOARD_ROSTER = ["Ахмадуллин","Велиджанов","Демьянов","Лавров","Сидоров","Спицын","Тальков"];
    const BOARD_ROSTER_SEP = ["Ахмадуллин","Коропец","Демьянов","Лавров","Сидоров","Спицын","Тальков"];
    let boardTimer = 0;
    let boardMode = "day";
    let boardCache = null;
    function boardSurname(name){
      const s=String(name||"").trim();
      return s?s.split(/\s+/)[0]:"";
    }
    function boardDays(mm, last){
      const out=[];
      for(let d=1; d<=last; d++) out.push((d<10?"0":"")+d+"."+mm);
      return out;
    }
    function boardOctLast(){
      const now=new Date();
      if(now.getFullYear()===2026 && now.getMonth()===9) return now.getDate();
      if(now.getFullYear()>2026 || (now.getFullYear()===2026 && now.getMonth()>9)) return 31;
      return 0;
    }
    function boardWhen(cell){
      if(!cell) return "";
      if(Object.prototype.toString.call(cell.v)==="[object Date]") return String(cell.f||"");
      const f=String(cell.f||"");
      if(/^\d{1,2}\.\d{1,2}\.\d{4}/.test(f)) return f;
      const s=cell.v==null?"":String(cell.v);
      if(/^\d{1,2}\.\d{1,2}\.\d{4}/.test(s)) return s;
      const n=Number(cell.v);
      if(n>20000 && n<80000){
        const d=new Date(Math.round((n-25569)*86400000));
        const p=x=>x<10?"0"+x:String(x);
        return p(d.getUTCDate())+"."+p(d.getUTCMonth()+1)+"."+d.getUTCFullYear()+" "+p(d.getUTCHours())+":"+p(d.getUTCMinutes());
      }
      return "";
    }
    function boardFetch(fileId, sheet){
      return new Promise(resolve=>{
        const cb="boardCb_"+String(fileId).slice(0,4)+"_"+sheet.replace(/\W/g,"_");
        const s=document.createElement("script");
        const timer=setTimeout(()=>{ cleanup(); resolve({table:{rows:[]}}); }, 15000);
        function cleanup(){
          clearTimeout(timer);
          try{ delete window[cb]; }catch(e){}
          if(s.parentNode) s.parentNode.removeChild(s);
        }
        window[cb]=function(res){ cleanup(); resolve(res||{table:{rows:[]}}); };
        s.onerror=()=>{ cleanup(); resolve({table:{rows:[]}}); };
        s.src="https://docs.google.com/spreadsheets/d/"+fileId+"/gviz/tq?tqx=out:json;responseHandler:"+cb+"&sheet="+encodeURIComponent(sheet)+"&t="+Date.now();
        document.head.appendChild(s);
      });
    }
    async function boardFetchAll(fileId, days){
      const packs=[];
      for(let i=0;i<days.length;i+=6){
        const part=await Promise.all(days.slice(i,i+6).map(sheet=>boardFetch(fileId, sheet)));
        part.forEach(p=>packs.push(p));
      }
      return packs;
    }
    function boardRows(res){
      const rows=((res||{}).table||{}).rows||[];
      const out=[];
      rows.forEach(row=>{
        const c=row && row.c || [];
        const when=boardWhen(c[0]);
        if(!/^\d{2}\.\d{2}\.\d{4}/.test(when)) return;
        const text=i=>{
          const cell=c[i]||{};
          if(cell.f!=null && cell.f!=="") return String(cell.f);
          if(cell.v==null) return "";
          return String(cell.v);
        };
        const flag=i=>{
          const cell=c[i]||{};
          return cell.v===1 || cell.v==="1" ? 1 : 0;
        };
        const who=boardSurname(text(3));
        if(!who) return;
        out.push({
          when, who, client:text(1), model:text(4),
          visit:flag(5), call:flag(6), web:flag(7), meet:flag(8), service:flag(9),
          td:flag(10), contract:flag(11), issue:flag(12), note:text(13)
        });
      });
      return out;
    }
    const BOARD_PLAN = 10;
    const BOARD_PLAN_TEAM = 70;
    function boardBlank(){
      return {name:"",traffic:0,visit:0,call:0,web:0,meet:0,service:0,td:0,contract:0,issue:0,visitContract:0,callVisit:0,callContract:0,webVisit:0,webContract:0,cancel:0,ecredit:0,other:false,people:[]};
    }
    function boardAdd(p, r){
      if(r.visit||r.call||r.web) p.traffic++;
      p.visit+=r.visit; p.call+=r.call; p.web+=r.web; p.meet+=r.meet; p.service+=r.service;
      p.td+=r.td; p.contract+=r.contract; p.issue+=r.issue;
      if(r.visit&&r.contract) p.visitContract++;
      if(r.call&&r.visit) p.callVisit++;
      if(r.call&&r.contract) p.callContract++;
      if(r.web&&r.visit) p.webVisit++;
      if(r.web&&r.contract) p.webContract++;
    }
    function boardPct(num, den){
      if(!den) return "–";
      const v=100*num/den;
      const s=Math.abs(v-Math.round(v))<0.05?String(Math.round(v)):v.toFixed(1).replace(".",",");
      return s+"%";
    }
    function boardCmp(a,b){
      return b.issue-a.issue || b.contract-a.contract || b.td-a.td || b.visit-a.visit || b.traffic-a.traffic || a.name.localeCompare(b.name,"ru");
    }
    function boardRank(rows, roster){
      const blank=boardBlank;
      const map={};
      (roster||BOARD_ROSTER).forEach(n=>{ const p=blank(); p.name=n; map[n]=p; });
      const other=blank(); other.name="Другие"; other.other=true;
      const extras={};
      rows.forEach(r=>{
        if(map[r.who]) boardAdd(map[r.who], r);
        else {
          if(!extras[r.who]){ extras[r.who]=blank(); extras[r.who].name=r.who; }
          boardAdd(extras[r.who], r);
          boardAdd(other, r);
        }
      });
      other.people=Object.keys(extras).map(k=>extras[k]).sort(boardCmp);
      const list=Object.keys(map).map(k=>map[k]);
      list.sort(boardCmp);
      list.push(other);
      const sum=list.reduce((s,p)=>({
        traffic:s.traffic+p.traffic, visit:s.visit+p.visit, td:s.td+p.td, contract:s.contract+p.contract, issue:s.issue+p.issue
      }), {traffic:0,visit:0,td:0,contract:0,issue:0});
      return {list, sum};
    }
    const BOARD_SEP_FIXED = [
      {name:"Ахмадуллин",visit:12,call:2,web:8,td:4,issue:6,cancel:1,callVisit:2,webVisit:1,callContract:0,webContract:3,service:3,ecredit:1},
      {name:"Коропец",visit:13,call:9,web:15,td:11,issue:3,cancel:0,callVisit:0,webVisit:3,callContract:0,webContract:0,service:5,ecredit:6},
      {name:"Демьянов",visit:15,call:19,web:23,td:11,issue:5,cancel:1,callVisit:2,webVisit:1,callContract:2,webContract:1,service:6,ecredit:2},
      {name:"Лавров",visit:12,call:11,web:7,td:13,issue:6,cancel:1,callVisit:1,webVisit:4,callContract:1,webContract:2,service:6,ecredit:2},
      {name:"Сидоров",visit:8,call:10,web:23,td:10,issue:4,cancel:0,callVisit:4,webVisit:0,callContract:3,webContract:1,service:6,ecredit:4},
      {name:"Спицын",visit:8,call:12,web:3,td:8,issue:2,cancel:0,callVisit:0,webVisit:0,callContract:0,webContract:2,service:3,ecredit:3},
      {name:"Тальков",visit:29,call:17,web:25,td:21,issue:3,cancel:1,callVisit:3,webVisit:2,callContract:0,webContract:0,service:14,ecredit:17}
    ];
    const BOARD_SEP_OTHER = [
      {name:"Павлова",visit:4,call:4,issue:4,callContract:0,webContract:0},
      {name:"Извеков",visit:8,call:15,td:9,issue:3,cancel:1,callContract:1,webContract:0},
      {name:"Леонтьев",visit:2,web:7,td:2,issue:7,callContract:0,webContract:2},
      {name:"Елчин",visit:1,web:1,td:1,issue:2,cancel:1,callContract:1,webContract:0},
      {name:"Клименко",td:1},
      {name:"Бикулов",visit:1,td:3},
      {name:"Назарян",td:3},
      {name:"Вакилов",td:1},
      {name:"Без менеджера",web:1}
    ];
    function boardSepPerson(o){
      const p=boardBlank();
      Object.assign(p, o);
      p.traffic=(p.visit||0)+(p.call||0)+(p.web||0);
      p.contract=(p.issue||0)+(p.cancel||0);
      return p;
    }
    function boardSepRank(){
      const list=BOARD_SEP_FIXED.map(boardSepPerson).sort(boardCmp);
      const people=BOARD_SEP_OTHER.map(boardSepPerson).sort(boardCmp);
      const other=boardBlank();
      other.name="Другие"; other.other=true; other.people=people;
      people.forEach(x=>{
        ["traffic","visit","call","web","meet","td","contract","issue","cancel","service","ecredit","callVisit","webVisit","callContract","webContract"].forEach(k=>{ other[k]=(other[k]||0)+(x[k]||0); });
      });
      list.push(other);
      const sum=list.reduce((s,p)=>{
        ["traffic","visit","call","web","td","contract","issue","cancel","service","ecredit"].forEach(k=>s[k]+=p[k]||0);
        return s;
      }, boardBlank());
      return {list, sum};
    }
    function boardSepExtra(rank){
      const rows=rank.list.filter(p=>!p.other);
      const other=rank.list.find(p=>p.other)||boardBlank();
      const tr=p=>`<tr><td><b>${escape(p.name)}</b></td><td>${p.callVisit||0}</td><td>${p.webVisit||0}</td><td>${p.service||0}</td><td>${p.ecredit||0}</td><td>${p.cancel||0}</td></tr>`;
      return `<div class="card lb-card" style="margin-top:12px"><p class="eyebrow">Воронка сентября</p><h3>Визиты с трафика, оценка, e-credit</h3><p class="lb-sum">${rank.sum.service} оценок б/у · ${rank.sum.ecredit} e-credit · ${rank.sum.cancel} расторжений уже внутри контрактов</p><div class="tune-scroll"><table class="lb-mini"><thead><tr><th>Менеджер</th><th>Визит со звонка</th><th>Визит с интернета</th><th>Оценка б/у</th><th>E-credit</th><th>Расторжения</th></tr></thead><tbody>${rows.map(tr).join("")}<tr><td><b>Другие</b></td><td>0</td><td>0</td><td>0</td><td>0</td><td>${other.cancel||0}</td></tr></tbody></table></div></div>`;
    }
    function boardLine(p, sub){
      const n=[p.traffic,p.visit,p.call,p.web,p.meet,p.td,p.contract,p.issue];
      const c=(v,g)=>`<i class="g${g}">${v}</i>`;
      const cls=(p.other?" other lb-fold-btn":"")+(sub?" sub":"");
      const attr=p.other?` data-lb-fold="phone"`:"";
      return `<div class="lb-line${cls}"${attr}><b>${escape(p.name)}</b>${c(n[0],1)}<s></s>${c(n[2],2)}${c(n[1],2)}${c(n[3],2)}<s></s>${c(n[4],3)}${c(n[5],3)}<s></s>${c(n[6],4)}${c(n[7],4)}</div>`;
    }
    function boardDeskCells(p){
      return `<td>${p.traffic}</td><td>${p.visit}</td><td>${p.call}</td><td>${p.web}</td><td>${p.meet}</td><td>${p.td}</td><td>${p.contract}</td><td>${p.issue}</td>`;
    }
    function boardTable(rows, eyebrow, title, roster, ready){
      const rank=ready||boardRank(rows, roster);
      const sum=rank.sum;
      const body=rank.list.map((p,i)=>{
        const main=`<tr class="lb-row${p.other?" other lb-fold-btn":""}"${p.other?` data-lb-fold="desk"`:""}><td class="lb-place">${p.other?"—":i+1}</td><td><b>${escape(p.name)}</b></td>${boardDeskCells(p)}</tr>`;
        if(!p.other) return main;
        const kids=(p.people||[]).map(x=>`<tr class="lb-row lb-fold-row" data-lb-panel="desk"><td></td><td><b>${escape(x.name)}</b></td>${boardDeskCells(x)}</tr>`).join("")
          || `<tr class="lb-fold-row" data-lb-panel="desk"><td></td><td colspan="9">Нет других менеджеров</td></tr>`;
        return main+kids;
      }).join("");
      const phone=rank.list.map(p=>{
        if(!p.other) return boardLine(p);
        const kids=(p.people||[]).map(x=>boardLine(x,true)).join("") || `<p class="lb-fold-empty">Нет других менеджеров</p>`;
        return boardLine(p)+`<div class="lb-fold" data-lb-panel="phone">${kids}</div>`;
      }).join("");
      return `<div class="card lb-card"><p class="eyebrow">${escape(eyebrow)}</p><h3>${escape(title)}</h3><p class="lb-sum">${sum.issue} выдач · ${sum.contract} контрактов · ${sum.td} тест-драйвов · ${sum.traffic} первичных</p><div class="lb-desk tune-scroll"><table class="lb-table"><thead><tr><th>#</th><th>Менеджер</th><th>Трафик</th><th>Визит</th><th>Звонок</th><th>Интернет</th><th>Встреча</th><th>ТД</th><th>Контракт</th><th>Выдача</th></tr></thead><tbody>${body}</tbody></table></div><div class="lb-phone" data-lb="groups"><div class="lb-key"><span></span><span class="g1">Тр</span><s></s><span class="g2">З</span><span class="g2">В</span><span class="g2">И</span><s></s><span class="g3">Вс</span><span class="g3">ТД</span><s></s><span class="g4">К</span><span class="g4">Вдч</span></div>${phone}</div></div>`;
    }
    function boardKind(r){
      const bits=[];
      if(r.issue) bits.push("выдача");
      if(r.contract) bits.push("контракт");
      if(r.td) bits.push("тест-драйв");
      if(r.visit) bits.push("визит");
      if(r.call) bits.push("звонок");
      if(r.web) bits.push("интернет");
      if(r.meet) bits.push("встреча");
      if(r.service) bits.push("сервис");
      return bits.join(" · ")||"запись";
    }
    function boardDayKey(shift){
      const d=new Date();
      d.setHours(12,0,0,0);
      d.setDate(d.getDate()+shift);
      const dd=d.getDate(), mo=d.getMonth()+1;
      return (dd<10?"0":"")+dd+"."+(mo<10?"0":"")+mo;
    }
    function boardSlice(cache, key){
      const src=key.slice(3)==="09"?(cache.sep||[]):(cache.oct||[]);
      return src.filter(r=>String(r.when||"").indexOf(key)===0);
    }
    function boardScale(r){
      const far=r.issue?4:r.contract?3:r.td?2:r.visit?1:0;
      let labels, done;
      if(r.visit){
        labels=["Визит","ТД","Контракт","Выдача"];
        done=Math.max(far,1);
      }else if(r.call||r.web){
        labels=[r.call?"Звонок":"Интернет","Визит","ТД","Контракт","Выдача"];
        done=far+1;
      }else{
        labels=["Запись","ТД","Контракт","Выдача"];
        done=far?far:1;
      }
      return `<div class="lb-scale" style="--n:${labels.length}">`+labels.map((lab,i)=>`<span class="${i<done?"on s"+i:""}${i===done-1?" now":""}">${lab}</span>`).join("")+`</div>`;
    }
    function boardHit(r){
      return `<div class="lb-hit"><div class="lb-hit-top"><div><b>${escape(r.who||"—")} · ${escape(r.model||"—")}</b><small>${escape(r.client||"Без имени")} · ${escape(boardKind(r))}${r.note?" · "+escape(r.note):""}</small></div><small>${escape(String(r.when||"").slice(11,16))}</small></div>${boardScale(r)}</div>`;
    }
    function boardTape(rows, title){
      const byTime=(a,b)=>String(b.when||"").localeCompare(String(a.when||""));
      const visits=rows.filter(r=>r.visit||r.meet).sort(byTime);
      const leads=rows.filter(r=>!r.visit&&(r.call||r.web)).sort(byTime);
      const rest=rows.filter(r=>!r.visit&&!r.meet&&!r.call&&!r.web).sort(byTime);
      const block=(lab,list)=>list.length?`<p class="lb-feed-label">${lab}</p>`+list.map(boardHit).join(""):"";
      const body=rows.length?block("Визиты",visits)+block("Звонки и интернет",leads)+block("Остальное",rest):`<p class="lead">Записей пока нет.</p>`;
      return `<div class="card" style="margin-top:12px"><p class="eyebrow">${escape(title)}</p><h3 style="margin:4px 0 8px">Лента</h3><div class="lb-feed">${body}</div></div>`;
    }
    function boardDayHtml(cache){
      const yest=boardMode==="yday";
      const key=boardDayKey(yest?-1:0);
      const plus={
        "14.10":[
          {name:"Спицын", visit:0, meet:1, contract:1, issue:1, note:"визит после звонка · контракт · выдача"},
          {name:"Велиджанов", visit:0, meet:0, contract:1, issue:0, note:"контракт с первичного визита"},
          {name:"Тальков", visit:0, meet:1, contract:1, issue:0, note:"визит со звонка · контракт со звонка"},
          {name:"Леонтьев", visit:0, meet:1, contract:1, issue:0, note:"визит с интернета · контракт с интернета"}
        ]
      };
      const rows=boardSlice(cache, key).slice();
      (plus[key]||[]).forEach(x=>{
        rows.push({when:key+".2026", who:x.name, client:"", model:"", visit:x.visit||0, call:0, web:0, meet:x.meet||0, service:0, td:0, contract:x.contract?1:0, issue:x.issue?1:0, note:x.note||""});
      });
      const roster=["Ахмадуллин","Велиджанов","Демьянов","Лавров","Сидоров","Спицын","Тальков","Павлова","Извеков"];
      const map={};
      roster.forEach(n=>{ map[n]=boardBlank(); map[n].name=n; });
      rows.forEach(r=>{
        const name=r.who||"";
        if(!name) return;
        if(!map[name]){ map[name]=boardBlank(); map[name].name=name; }
        const p=map[name];
        p.visit+=r.visit||0; p.call+=r.call||0; p.web+=r.web||0; p.meet+=r.meet||0; p.service+=r.service||0; p.td+=r.td||0; p.contract+=r.contract||0; p.issue+=r.issue||0;
      });
      const people=roster.concat(Object.keys(map).filter(n=>roster.indexOf(n)<0)).map(n=>map[n]);
      const sum=people.reduce((s,p)=>{ ["visit","call","web","meet","service","td","contract","issue"].forEach(k=>s[k]+=p[k]||0); return s; }, boardBlank());
      const all=p=>(p.visit||0)+(p.call||0)+(p.web||0);
      const share=n=>{
        const t=all(sum);
        if(!t) return "–";
        const v=100*n/t;
        return (Math.abs(v-Math.round(v))<0.05?String(Math.round(v)):v.toFixed(1).replace(".",","))+"%";
      };
      const tdPct=p=>{
        const d=(p.visit||0)+(p.meet||0);
        if(!d) return "";
        const v=100*(p.td||0)/d;
        const s=(Math.abs(v-Math.round(v))<0.05?String(Math.round(v)):v.toFixed(1).replace(".",","))+"%";
        return v<60?`<span class="lb-bad">${s}</span>`:s;
      };
      const line=p=>`<tr class="${p.name==="Итого"?"sum":""}"><td class="nm">${escape(p.name)}</td><td class="g1 tot"><b>${all(p)}</b><i>${share(all(p))}</i></td><td class="g1">${p.call||0}</td><td class="g1">${p.visit||0}</td><td class="g1">${p.web||0}</td><td class="g2">${p.meet||0}</td><td class="g2">${p.service||0}</td><td class="g3">${p.td||0}<i>${tdPct(p)}</i></td><td class="g4">${p.contract||0}</td><td class="g5">${p.issue||0}</td></tr>`;
      return `<div class="lb-day-row"><div class="lb-sheet lb-day"><p class="eyebrow">${yest?"Вчера":"Сегодня"}</p><h2 style="margin:0 0 8px">${escape(key)}</h2><div class="lb-scroll"><table class="lb-day-sum"><thead><tr><th class="nm" rowspan="2">Менеджер</th><th class="g1" rowspan="2">Всего</th><th class="g1" colspan="3">Первичный трафик</th><th class="g2" colspan="2">Вторичный</th><th class="g3" rowspan="2">Тест-драйв</th><th class="g4" rowspan="2">Контракт</th><th class="g5" rowspan="2">Выдача</th></tr><tr><th class="g1">Звонок</th><th class="g1">Визит</th><th class="g1">Интернет</th><th class="g2">Встреча</th><th class="g2">Сервис</th></tr></thead><tbody>${people.map(line).join("")}${line(Object.assign(sum,{name:"Итого"}))}</tbody></table></div></div><div class="lb-tape">${boardTape(rows, yest?"Вчера":"Сегодня")}</div></div>`;
    }
    function boardHtml(cache){
      if(boardMode==="day"||boardMode==="yday") return boardDayHtml(cache);
      return `<div class="lb-sheet">${boardReportHtml()}</div>`;
    }
    async function boardEnsure(){
      if(boardCache) return boardCache;
      const octPacks=await boardFetchAll(BOARD_OCT, boardDays("10", boardOctLast()));
      const oct=[];
      octPacks.forEach(p=>boardRows(p).forEach(r=>oct.push(r)));
      boardCache={oct, sep:[], stamp:new Date().toLocaleString("ru-RU",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"})};
      return boardCache;
    }
    async function boardLoad(){
      const root=document.getElementById("boardRoot");
      if(!root || view!=="board") return;
      try{
        if(!boardCache) root.innerHTML=`<div class="card"><p>Загружаю трафик…</p></div>`;
        await boardEnsure();
        root.innerHTML=boardHtml(boardCache);
        boardBindFolds(root);
      }catch(err){
        root.innerHTML=`<div class="card"><p>Не удалось прочитать трафик. ${escape(err&&err.message||"")}</p><button class="btn ivory" type="button" id="boardRetry">Ещё раз</button></div>`;
        const b=document.getElementById("boardRetry");
        if(b) b.onclick=()=>{ boardCache=null; boardLoad(); };
      }
    }
    function boardChips(){
      const items=[["day","Сегодня"],["yday","Вчера"],["month","Месяц"],["prev","Предыдущий месяц"]];
      return `<div class="study-pick st-filters lb-modes">`+items.map(([id,lab])=>`<button type="button" class="chip ${boardMode===id?"on":""}" data-board-mode="${id}">${lab}</button>`).join("")+`</div>`;
    }
    function board(){
      if(needAuth()) return login();
      clearInterval(boardTimer);
      boardTimer=setInterval(()=>{ if(view==="board"){ boardCache=null; boardLoad(); } }, 60000);
      setTimeout(()=>{
        document.querySelectorAll("[data-board-mode]").forEach(b=>{
          b.onclick=()=>{
            boardMode=b.dataset.boardMode||"day";
            document.querySelectorAll("[data-board-mode]").forEach(x=>x.classList.toggle("on", x===b));
            boardLoad();
          };
        });
        boardLoad();
      }, 40);
      return `<div class="lb-rep-page">`+banner("Leaderboard","Трафик · онлайн","TENET")+`
        <p class="lead">Сегодня, вчера и месяц — из «Трафик октябрь». Сентябрь собран из журналов 1С: первичные звонки, визиты, интернет и тест-драйвы, выдачи и расторжения. Расторжение прибавлено к контракту.</p>
        ${boardChips()}
        <div id="boardRoot"><div class="card"><p>Загружаю таблицу…</p></div></div></div>`;
    }
    function boardPeriod(){
      const cache=boardCache||{oct:[],sep:[]};
      if(boardMode==="prev") return {rows:cache.sep||[], roster:BOARD_ROSTER_SEP, title:"Сентябрь", sub:"Предыдущий месяц"};
      if(boardMode==="month") return {rows:cache.oct||[], roster:BOARD_ROSTER, title:"Октябрь", sub:"Месяц"};
      const yest=boardMode==="yday";
      const key=boardDayKey(yest?-1:0);
      return {rows:boardSlice(cache, key), roster:BOARD_ROSTER, title:key, sub:yest?"Вчера":"Сегодня"};
    }
    function boardPace(fact, plan){
      if(boardMode!=="month" && boardMode!=="prev") return {n:"–", p:"–"};
      let days, passed;
      if(boardMode==="prev"){ days=30; passed=30; }
      else {
        const now=new Date();
        days=new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
        passed=Math.min(days, Math.max(1, now.getDate()));
      }
      const n=Math.round(fact*days/passed);
      return {n:String(n), p:boardPct(n, plan)};
    }
    function boardReportHtml(){
      const per=boardPeriod();
      const rank=boardMode==="prev"?boardSepRank():boardRank(per.rows, per.roster);
      const bucket=rank.list.find(p=>p.other)||boardBlank();
      const mains=rank.list.filter(p=>!p.other);
      const kids=bucket.people||[];
      const people=mains.concat(kids);
      const total=people.reduce((s,p)=>{
        ["traffic","visit","call","web","meet","td","contract","issue","visitContract","callVisit","callContract","webVisit","webContract","cancel","service","ecredit"].forEach(k=>s[k]+=p[k]||0);
        return s;
      }, boardBlank());
      total.name="Итого";
      const core=mains.reduce((s,p)=>{
        ["traffic","visit","call","web","meet","td","contract","issue","visitContract","callVisit","callContract","webVisit","webContract","cancel","service","ecredit"].forEach(k=>s[k]+=p[k]||0);
        return s;
      }, boardBlank());
      const planOf=p=>{
        if(p.name==="Спицын") return 5;
        if(p.name==="Ахмадуллин" && boardMode==="prev") return 6;
        return mains.some(n=>n.name===p.name)?BOARD_PLAN:0;
      };
      const planN=mains.reduce((s,p)=>s+planOf(p),0);
      const ch=p=>p.visit+p.call+p.web;
      const mark=(num,den,kind)=>{
        const text=boardPct(num, den);
        if(text==="–") return text;
        const v=100*num/den;
        const cls=kind==="td"?(v<70?"lb-bad":""):kind==="visit"?(v<20?"lb-bad":v<30?"lb-mid":"lb-ok"):kind==="callv"?(v<10?"lb-bad":v<15?"lb-mid":"lb-ok"):kind==="webv"?(v<5?"lb-bad":v<10?"lb-mid":"lb-ok"):(v<10?"lb-bad":v<15?"lb-mid":"lb-ok");
        return cls?`<span class="${cls}">${text}</span>`:text;
      };
      const sharePct=(num, den, p)=>{
        const text=boardPct(num, den);
        if(text==="–" || p.name==="Итого") return text;
        const v=100*num/den;
        return (v<10 || v>20)?`<span class="lb-bad">${text}</span>`:text;
      };
      const shareNum=(num, den, p)=>{
        const n=num||0;
        if(p.name==="Итого" || !den) return String(n);
        const v=100*n/den;
        return (v<10 || v>20)?`<span class="lb-bad">${n}</span>`:String(n);
      };
      const convCell=(p, num, den, kind)=>{
        const cell=x=>kind?mark(num(x), den(x), kind):boardPct(num(x), den(x));
        if(p.name!=="Итого") return cell(p);
        return `<span class="lb-duo">${cell(core)}<i>/</i>${cell(total)}</span>`;
      };
      const sep=boardMode==="prev";
      const live=boardMode==="month";
      const who=p=>p.other?`<b>Другие</b>`:(p.kid?`<span class="lb-sub">${escape(p.name)}</span>`:escape(p.name));
      const trAttr=p=>p.other?` class="lb-fold-btn" data-lb-fold="rep"`:(p.kid?` class="lb-fold-row" data-lb-panel="rep"`:(p.name==="Итого"?` class="sum"`:""));
      const mainHead=["Менеджер","План","Факт","% плана","Контракты"].concat(live?["Прогноз","Прогноз %"]:[]).concat(["Трафик","% трафика","% визитов","% зв+инт","Конв. в контракт","Конв. в выдачу"]);
      const fromVisit=p=>Math.max(0,(p.contract||0)-(p.callContract||0)-(p.webContract||0));
      const rowMain=(p, plan)=>{
        const pace=boardPace(p.issue, plan);
        const prim=ch(p), tPrim=ch(total);
        const paceCells=live?`<td>${pace.n}</td><td>${pace.p}</td>`:"";
        return `<tr${trAttr(p)}><td>${who(p)}</td><td>${plan||"–"}</td><td>${p.issue}</td><td>${boardPct(p.issue, plan)}</td><td>${p.contract}</td>${paceCells}<td>${prim}</td><td>${sharePct(prim, tPrim, p)}</td><td>${sharePct(p.visit, total.visit, p)}</td><td>${sharePct(p.call+p.web, total.call+total.web, p)}</td><td>${convCell(p, x=>x.contract, ch, "conv")}</td><td>${convCell(p, x=>x.issue, ch)}</td></tr>`;
      };
      const tdBase=p=>(p.visit||0)+(p.callVisit||0)+(p.webVisit||0);
      const ratioCell=(p, numFn, min)=>{
        const one=x=>{
          const n=numFn(x)||0, d=tdBase(x), text=boardPct(n, d);
          if(text==="–") return String(n);
          const pct=100*n/d<min?`<span class="lb-bad">${text}</span>`:text;
          return `${n} ${pct}`;
        };
        if(p.name!=="Итого") return one(p);
        return `<span class="lb-duo">${one(core)}<i>/</i>${one(total)}</span>`;
      };
      const allHead=["Менеджер","Всего","ТД","% ТД","Контракт","% в контракт","Оценка","E-credit"];
      const rowAll=p=>`<tr${trAttr(p)}><td>${who(p)}</td><td>${shareNum(tdBase(p), tdBase(total), p)}</td><td>${shareNum(p.td, total.td, p)}</td><td>${convCell(p, x=>x.td||0, tdBase, "td")}</td><td>${shareNum(p.contract, total.contract, p)}</td><td>${convCell(p, x=>x.contract||0, tdBase, "conv")}</td><td>${ratioCell(p, x=>x.service, 70)}</td><td>${ratioCell(p, x=>x.ecredit, 60)}</td></tr>`;
      const issueFromVisit=p=>{
        if(p.issue==null || p.callContract==null || p.webContract==null) return null;
        return Math.max(0,(p.issue||0)-(p.callContract||0)-(p.webContract||0));
      };
      const visitHead=["Менеджер","Визит","Контракт с визита","Конв. с визита","Выдачи с визита"];
      const rowVisit=p=>`<tr${trAttr(p)}><td>${who(p)}</td><td>${shareNum(p.visit, total.visit, p)}</td><td>${shareNum(fromVisit(p), fromVisit(total), p)}</td><td>${convCell(p, fromVisit, x=>x.visit, "visit")}</td><td>${shareNum(issueFromVisit(p), issueFromVisit(total), p)}</td></tr>`;
      const callHead=["Менеджер","Звонки","Визит со звонка","% в визит","Контракт со звонка","% в контракт"];
      const webHead=["Менеджер","Интернет","Визит с инт.","% в визит","Контракт с инт.","% в контракт"];
      const rowCall=p=>`<tr${trAttr(p)}><td>${who(p)}</td><td>${shareNum(p.call, total.call, p)}</td><td>${shareNum(p.callVisit, total.callVisit, p)}</td><td>${convCell(p, x=>x.callVisit, x=>x.call, "callv")}</td><td>${shareNum(p.callContract, total.callContract, p)}</td><td>${convCell(p, x=>x.callContract, x=>x.call, "conv")}</td></tr>`;
      const rowWeb=p=>`<tr${trAttr(p)}><td>${who(p)}</td><td>${shareNum(p.web, total.web, p)}</td><td>${shareNum(p.webVisit, total.webVisit, p)}</td><td>${convCell(p, x=>x.webVisit, x=>x.web, "webv")}</td><td>${shareNum(p.webContract, total.webContract, p)}</td><td>${convCell(p, x=>x.webContract, x=>x.web, "conv")}</td></tr>`;
      const shown=mains.concat(kids.length?[Object.assign(bucket,{other:true})]:[]).concat(kids.map(p=>Object.assign(p,{kid:true}))).concat([total]);
      const planNote=boardMode==="prev"?`Личный план — 10. Ахмадуллин — 6 (отпуск), Спицын — 5. Общий — ${planN}.`:`Личный план — 10, Спицын — 5. Общий — ${planN}.`;
      const thead=h=>`<thead><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr></thead>`;
      return `<p class="eyebrow" style="margin:0 0 4px">${escape(per.sub)}</p><h2 style="margin:0 0 10px">${escape(per.title)}</h2>
        <div class="lb-blocks">
          <section class="lb-block a"><p class="lb-rep-h">Выдачи и трафик</p><div class="lb-scroll"><table class="lb-rep">${thead(mainHead)}<tbody>${mains.map(p=>rowMain(p, planOf(p))).join("")}${kids.length?rowMain(bucket,0)+kids.map(p=>rowMain(p,0)).join(""):""}${rowMain(total, planN)}</tbody></table></div></section>
          <div class="lb-pair">
            <section class="lb-block e"><p class="lb-rep-h">Визит первичный</p><div class="lb-scroll"><table class="lb-rep">${thead(visitHead)}<tbody>${shown.map(rowVisit).join("")}</tbody></table></div></section>
            <section class="lb-block c"><p class="lb-rep-h">Звонки в контракт</p><div class="lb-scroll"><table class="lb-rep">${thead(callHead)}<tbody>${shown.map(rowCall).join("")}</tbody></table></div></section>
            <section class="lb-block d"><p class="lb-rep-h">Интернет в контракт</p><div class="lb-scroll"><table class="lb-rep">${thead(webHead)}<tbody>${shown.map(rowWeb).join("")}</tbody></table></div></section>
            <section class="lb-block f"><p class="lb-rep-h">Визит всего</p><div class="lb-scroll"><table class="lb-rep">${thead(allHead)}<tbody>${shown.map(rowAll).join("")}</tbody></table></div></section>
          </div>
        </div>
        <p class="lb-rep-note">Как в «ОП CHERY». ${planNote} Трафик — визиты + звонки + интернет. Конв. в контракт: меньше 10% красным, меньше 15% жёлтым, иначе зелёным. Конв. с визита: ниже 20% красным, до 30% жёлтым, от 30% зелёным. Звонок в визит: ниже 10 / до 15 / от 15. Интернет в визит: ниже 5 / до 10 / от 10. Оценка — от 70% визитов, e-credit — от 60%, иначе красным. ТД ниже 70% — красным. Доля трафика, визитов и звонков с интернетом, а также объёмы в нижних блоках: меньше 10% или больше 20% — красным. В строке «Итого» конверсия: основной состав / весь отдел. ${sep?"Сентябрь: контракт = выдача + расторжение. Тест-драйв — только поездка с «движением клиента», без служебных, заправок и центра Hyundai. Повтор одного клиента и поездка мужа с женой считаются один раз. Визит со звонка и с интернета, оценка б/у и e-credit — из воронки, только менеджеры лидерборда.":"Расторжения в журнале октября не ведутся."} Обновлено ${escape((boardCache&&boardCache.stamp)||"")}</p>`;
    }
    function boardBindFolds(root){
      if(!root) return;
      root.querySelectorAll("[data-lb-fold]").forEach(el=>{
        el.onclick=()=>{
          const id=el.getAttribute("data-lb-fold");
          const open=!el.classList.contains("open");
          root.querySelectorAll(`[data-lb-fold="${id}"]`).forEach(x=>x.classList.toggle("open", open));
          root.querySelectorAll(`[data-lb-panel="${id}"]`).forEach(x=>x.classList.toggle("open", open));
        };
      });
    }
    function boardrep(){
      view="board";
      state.section="board";
      try{save();}catch(e){}
      return board();
    }
'''

def apply(path: Path):
    if not path.exists() or path.stat().st_size < 1000:
        print("skip", path)
        return
    html = path.read_text(encoding="utf-8")
    if ".prio-fill{" not in html:
        html = html.replace("</style>", CSS + "</style>", 1)
        print("css", path)
    if 'data-go="board"]::before' not in html and "</style>" in html:
        html = html.replace(
            "</style>",
            '.hub-card[data-go="board"]::before{background-image:url("hub/board.jpg?v=2");background-position:50% 62%;background-size:cover;}\n</style>',
            1,
        )
        print("board preview", path)
    if ".lb-phone{display:none}" not in html and "</style>" in html:
        html = html.replace("</style>", """.lb-phone{display:none}
@media(max-width:720px){
  .lb-desk{display:none}
  .lb-phone{display:block}
  .lb-modes{overflow:visible;flex-wrap:wrap}
  .lb-card{padding:10px 10px 6px}
  .lb-card h3{font-size:18px}
  .lb-line{display:grid;grid-template-columns:14px minmax(0,1fr) auto;gap:6px;align-items:center;padding:5px 0;border-bottom:1px solid var(--border);font-size:13px}
  .lb-line b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .lb-nums{display:grid;grid-template-columns:repeat(8,16px);text-align:right;font-variant-numeric:tabular-nums;font-size:12px}
  .lb-nums i{font-style:normal}
  .lb-nums i:last-child{font-weight:800}
  .lb-key .lb-nums{font-size:8px;font-weight:700}
}
</style>""", 1)
        print("board phone", path)
    if ".lb-mini{" not in html and "</style>" in html:
        html = html.replace("</style>", """.lb-mini{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}
.lb-mini th,.lb-mini td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:right;font-variant-numeric:tabular-nums}
.lb-mini th:first-child,.lb-mini td:first-child{text-align:left}
.lb-mini th{font-size:11px;color:var(--muted);font-weight:700}
</style>""", 1)
        print("lb-mini", path)
    if ".lb-day-v2" not in html and "</style>" in html:
        html = html.replace("</style>", """.lb-day{width:max-content;max-width:100%}
.lb-day-sum{width:auto;border-collapse:collapse;font-size:13px;border:1px solid #d9d0c2}
.lb-day-sum th,.lb-day-sum td{border:1px solid #e0d6c8;padding:6px 8px;text-align:center;white-space:nowrap;background:#fff}
.lb-day-sum th{line-height:1.15;font-size:11px;font-weight:700;color:#6d6458;text-transform:none;letter-spacing:0;vertical-align:bottom}
.lb-day .lb-scroll{width:max-content;max-width:100%;overflow-x:auto}
.lb-day-sum td.nm,.lb-day-sum th.nm{text-align:left;font-weight:700}
.lb-day-sum .g1{background:#f7f1e6}
.lb-day-sum .g2{background:#eef3f6}
.lb-day-sum .g4{background:#f8e7c8}
.lb-day-sum .g5{background:#e3f0df}
.lb-day-sum td i{display:block;font-style:normal;font-size:11px;color:#6d6458;font-weight:650}
.lb-day-sum tr.sum td{font-weight:800;border-top:2px solid #1c1a17}
.lb-day-row{display:flex;align-items:flex-start;gap:16px;width:100%}
.lb-day-row .lb-tape{flex:1;min-width:280px}
.lb-day-row .lb-tape .card{margin-top:0}
@media(max-width:980px){.lb-day-row{flex-direction:column}.lb-day-row .lb-tape{width:100%;min-width:0}}
.lb-day-v2{}
</style>""", 1)
        print("lb-day", path)
    if ".lb-row.other" not in html and "</style>" in html:
        html = html.replace("</style>", ".lb-row.other{background:#fbf7f1}\n.lb-row.other td{color:#6d6458}\n</style>", 1)
    card = '["board","L","Leaderboard","Трафик, контракты и выдача отдела"]'
    if '["board","L","Leaderboard"' not in html:
        for needle in (
            '["calc","%","Калькулятор","Платёж и калькулятор КМ от 10.09"],',
            '["calc","%","Калькулятор","Ежемесячный платёж с выбранной комплектации"],',
        ):
            if needle in html:
                html = html.replace(needle, needle + "\n        " + card + ",", 1)
                print("card", path)
                break
        else:
            print("hub card anchor missing", path)
    if "function board()" not in html:
        anchor = "    function render(){"
        if anchor not in html:
            print("render anchor missing", path)
        else:
            html = html.replace(anchor, JS + anchor, 1)
            print("fn", path)
    elif "function boardDayHtml" not in html and ("const BOARD_SEP_FIXED" not in html or "const BOARD_SEP" not in html or 'data-board-mode="yday"' not in html or "function boardrep" not in html):
        a = html.find("    const BOARD_SHEET")
        if a < 0:
            a = html.find("    const BOARD_OCT")
        b = html.find("    function render(){", a if a >= 0 else 0)
        if a >= 0 and b > a:
            html = html[:a] + JS + html[b:]
            print("fn replaced", path)
    if "function board()" in html and "hub,board," not in html and "const map={login,hub," in html:
        html = html.replace("const map={login,hub,", "const map={login,hub,board,", 1)
        print("map", path)
    path.write_text(html, encoding="utf-8")

if __name__ == "__main__":
    for name in ("index.html", "_site/index.html"):
        apply(Path(name))
