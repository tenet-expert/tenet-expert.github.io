    function stockBlob(c){
      if(!c) return "";
      return [c.invoice,c.note,c.lease,c.tag,c.marks,c.label].map(x=>String(x||"")).join(" ").toLowerCase();
    }
    function stockHasSovcom(c){
      if(!c) return false;
      const s=stockBlob(c);
      if(s.includes("совком") || (s.includes("лизинг") && s.includes("совк"))) return true;
      if(c.sovcom || c.bfs) return true;
      if(typeof kmIsCorp==="function" && kmIsCorp(c.vin)) return true;
      return false;
    }
    function stockMptSovcom(c){ return !!(c && c.mpt && stockHasSovcom(c)); }
    function dutyToday(){
      if(typeof window.dutyToToday==="function") return window.dutyToToday();
      const d=new Date();
      const p=n=>String(n).padStart(2,"0");
      return p(d.getDate())+"."+p(d.getMonth()+1)+"."+String(d.getFullYear()).slice(-2);
    }
    function dutyLoad(){
      try{
        const x=JSON.parse(localStorage.getItem("tenet-duty-v1")||"{}");
        return x && typeof x==="object"?x:{};
      }catch(e){ return {}; }
    }
    function dutySave(data){
      try{ localStorage.setItem("tenet-duty-v1", JSON.stringify(data||{})); }catch(e){}
    }
    function dutyLogLoad(){
      try{
        const x=JSON.parse(localStorage.getItem("tenet-duty-log")||"[]");
        return Array.isArray(x)?x:[];
      }catch(e){ return []; }
    }
    function dutyLogWrite(list){
      try{ localStorage.setItem("tenet-duty-log", JSON.stringify((list||[]).slice(0,80))); }catch(e){}
    }
    function dutyLogKey(d){
      return String(d.date||dutyToday())+"|"+String(d.manager||"").trim().toLowerCase();
    }
    function dutyArchive(d){
      const data=Object.assign({}, d||{});
      const rec={
        id:dutyLogKey(data),
        date:data.date||dutyToday(),
        manager:String(data.manager||"").trim()||"без фамилии",
        at:new Date().toISOString(),
        pct:(()=>{ const p=dutyCount(data); return p.tot?Math.round(p.on*100/p.tot):0; })(),
        data:data
      };
      const list=dutyLogLoad().filter(x=>x && x.id!==rec.id);
      list.unshift(rec);
      dutyLogWrite(list);
      return rec;
    }
    function dutyOpenSaved(id){
      const rec=dutyLogLoad().find(x=>x && x.id===id);
      if(!rec || !rec.data) return;
      const data=Object.assign({}, rec.data, {_archive:1});
      dutySave(data);
      if(typeof render==="function") render();
    }
    function dutyBodyWord(v){
      if(v==="pm") return "±";
      if(v==="no") return "грязный";
      return "чистый";
    }
    function dutyPdfClose(){
      const box=document.getElementById("dutyPdfView");
      if(!box) return;
      box.remove();
      document.body.style.overflow="";
      if(location.hash==="#pdf"){
        try{ history.replaceState(null,"",location.pathname+location.search+location.hash.replace("#pdf","")); }catch(e){}
      }
    }
    function dutyPdfOpen(src){
      dutyPdfClose();
      const box=document.createElement("div");
      box.id="dutyPdfView";
      box.style.cssText="position:fixed;inset:0;z-index:99999;background:#111;display:flex;flex-direction:column;";
      box.innerHTML='<div style="flex:none;display:flex;gap:8px;align-items:center;padding:calc(12px + env(safe-area-inset-top,0px)) 12px 12px;background:#111;color:#fff">'+
        '<button type="button" id="dutyPdfBack" style="min-height:44px;padding:0 16px;border:0;border-radius:12px;background:#f3eadc;color:#111;font:700 15px Inter,Arial,sans-serif">Назад</button>'+
        '<b style="flex:1;font:700 16px Inter,Arial,sans-serif">Чек-лист</b></div>'+
        '<div style="flex:1;overflow:auto;-webkit-overflow-scrolling:touch;background:#2a2a2a;padding:8px 8px 24px">'+
        '<img id="dutyPdfImg" alt="Чек-лист" style="width:100%;max-width:720px;display:block;margin:0 auto;background:#fff;border-radius:8px"/></div>';
      document.body.appendChild(box);
      document.body.style.overflow="hidden";
      box.querySelector("#dutyPdfImg").src=src;
      box.querySelector("#dutyPdfBack").onclick=function(){ dutyPdfClose(); };
      try{ if(location.hash!=="#pdf") history.pushState({dutyPdf:1},"", "#pdf"); }catch(e){}
    }
    if(!window.__dutyPdfHash){
      window.__dutyPdfHash=true;
      window.addEventListener("popstate", function(){ if(document.getElementById("dutyPdfView")) dutyPdfClose(); });
    }
    function dutyFileName(d){
      const date=(d&&d.date)||dutyToday();
      const who=String((d&&d.manager)||"чек-лист").trim().replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").slice(0,40);
      return "Чек-лист "+date+" "+who+".png";
    }
    function dutyJpegPdf(jpeg,w,h){
      const pageW=595, pageH=842;
      const enc=new TextEncoder();
      const objects=[];
      const add=b=>{ objects.push(b); return objects.length; };
      add(enc.encode("<< /Type /Catalog /Pages 2 0 R >>"));
      add(enc.encode("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
      add(enc.encode("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pageW+" "+pageH+"] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>"));
      const content=enc.encode("q "+pageW+" 0 0 "+pageH+" 0 0 cm /Im0 Do Q\n");
      const h1=enc.encode("<< /Length "+content.length+" >>\nstream\n");
      const t1=enc.encode("\nendstream");
      const stream1=new Uint8Array(h1.length+content.length+t1.length);
      stream1.set(h1,0); stream1.set(content,h1.length); stream1.set(t1,h1.length+content.length);
      add(stream1);
      const imgHead=enc.encode("<< /Type /XObject /Subtype /Image /Width "+w+" /Height "+h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+jpeg.length+" >>\nstream\n");
      const imgTail=enc.encode("\nendstream");
      const imgBody=new Uint8Array(imgHead.length+jpeg.length+imgTail.length);
      imgBody.set(imgHead,0); imgBody.set(jpeg,imgHead.length); imgBody.set(imgTail,imgHead.length+jpeg.length);
      add(imgBody);
      const header=enc.encode("%PDF-1.4\n");
      const parts=[header];
      let offset=header.length;
      const xref=[0];
      objects.forEach((body,i)=>{
        xref.push(offset);
        const o=enc.encode((i+1)+" 0 obj\n");
        const e=enc.encode("\nendobj\n");
        parts.push(o, body, e);
        offset+=o.length+body.length+e.length;
      });
      let xrefStr="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
      xref.slice(1).forEach(off=>{ xrefStr+=String(off).padStart(10,"0")+" 00000 n \n"; });
      xrefStr+="trailer << /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+offset+"\n%%EOF";
      parts.push(enc.encode(xrefStr));
      let total=0; parts.forEach(p=>total+=p.length);
      const out=new Uint8Array(total);
      let p=0; parts.forEach(b=>{ out.set(b,p); p+=b.length; });
      return out;
    }
    function dutyFileSave(canvas, d){
      const dataUrl=canvas.toDataURL("image/png");
      const bin=atob(dataUrl.split(",")[1]);
      const bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
      const blob=new Blob([bytes],{type:"image/png"});
      const name=dutyFileName(d);
      const fallback=()=>{
        const a=document.createElement("a");
        a.href=URL.createObjectURL(blob);
        a.download=name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),2000);
      };
      if(window.showSaveFilePicker){
        showSaveFilePicker({suggestedName:name, startIn:"desktop", types:[{description:"PNG", accept:{"image/png":[".png"]}}]}).then(async handle=>{
          const w=await handle.createWritable();
          await w.write(blob);
          await w.close();
        }).catch(e=>{ if(!e || e.name!=="AbortError") fallback(); });
        return;
      }
      fallback();
    }
    function dutyPdf(src){
      const d=src||dutyRead();
      const p=dutyCount(d);
      const pct=p.tot?Math.round(p.on*100/p.tot):0;
      const plus=(typeof dutyIsPlus==="function")&&dutyIsPlus();
      const brand=plus?"TENET+":"TENET";
      const cars=(typeof dutyCars==="function")?dutyCars():DUTY_CARS;
      const avitoPack=(typeof window.avitoPhotosForPrint==="function")?window.avitoPhotosForPrint():null;
      const avitoRows=(avitoPack&&Array.isArray(avitoPack.rows))?avitoPack.rows:[];
      const avitoBlocks=(avitoPack&&Array.isArray(avitoPack.blocks))?avitoPack.blocks:null;
      function avitoCardH(pack, rows){
        var blocks=pack&&Array.isArray(pack.blocks)?pack.blocks:null;
        if(!blocks){
          var grid=rows&&rows.length?Math.ceil(rows.length/2):1;
          return 56+(rows&&rows.length?grid*(52+8)-8:36)+16;
        }
        var h=56;
        blocks.forEach(function(b){
          h+=18;
          if(b.lead) h+=14;
          var n=b.rows&&b.rows.length||0;
          if(b.collapsed||!n) h+=20;
          else h+=n*(54+6);
          h+=8;
        });
        if(pack.feedNote) h+=22;
        return h+12;
      }
      const W=1240;
      const pad=36, gap=14;
      const carH=348, footH=268;
      const toLay=(typeof window.dutyToLayout==="function")?window.dutyToLayout(plus):{lines:[],height:0};
      const avitoH=18+avitoCardH(avitoPack, avitoRows)+40;
      const carRows=Math.max(1, Math.ceil((cars&&cars.length)||1)/3);
      const showHead=plus?28:0, showCardH=plus?128:0, showGap=plus?gap:0;
      const showBlock=showHead+showCardH+showGap;
      const H=Math.max(1754, 154+carRows*(carH+gap)+showBlock+footH+20+(toLay.height||0)+avitoH+64);
      const c=document.createElement("canvas");
      c.width=W; c.height=H;
      const ctx=c.getContext("2d");
      ctx.fillStyle="#f4f1ea";
      ctx.fillRect(0,0,W,H);
      function rr(x,y,w,h,r){
        const rad=Math.max(0, Math.min(r, w/2, h/2));
        ctx.beginPath();
        ctx.moveTo(x+rad,y);
        ctx.arcTo(x+w,y,x+w,y+h,rad);
        ctx.arcTo(x+w,y+h,x,y+h,rad);
        ctx.arcTo(x,y+h,x,y,rad);
        ctx.arcTo(x,y,x+w,y,rad);
        ctx.closePath();
      }
      function panel(x,y,w,h){
        ctx.save();
        ctx.shadowColor="rgba(80,55,20,.08)";
        ctx.shadowBlur=18;
        ctx.shadowOffsetY=8;
        ctx.fillStyle="#ffffff";
        rr(x,y,w,h,18); ctx.fill();
        ctx.shadowColor="transparent";
        ctx.lineWidth=1; ctx.strokeStyle="#eadfcf";
        rr(x,y,w,h,18); ctx.stroke();
        ctx.restore();
      }
      function mark(x,y,kind,on){
        rr(x,y,18,18,4);
        if(on){
          ctx.fillStyle=kind==="ok"?"#2e7d32":"#c62828";
          ctx.fill();
          ctx.fillStyle="#fff";
          ctx.font="800 13px Inter, Arial, sans-serif";
          ctx.fillText(kind==="ok"?"✓":"×", x+(kind==="ok"?3:4), y+14);
        }else{
          ctx.strokeStyle=kind==="ok"?"#2e7d32":"#c62828";
          ctx.lineWidth=1.4;
          ctx.stroke();
        }
      }
      function item(x,y,w,label,raw){
        const st=dutyTri(raw);
        if(st){
          ctx.fillStyle=st==="bad"?"#ff8a80":"#e8f5e9";
          rr(x,y,w,24,7); ctx.fill();
        }
        ctx.fillStyle=st==="bad"?"#7f0000":"#1c1a17";
        ctx.font="500 13px Inter, Arial, sans-serif";
        ctx.fillText(label, x+8, y+16);
        mark(x+w-46, y+3, "ok", st==="ok");
        mark(x+w-24, y+3, "bad", st==="bad");
      }
      const hw=W-pad*2;
      panel(pad,28,hw,112);
      ctx.fillStyle="#c81e2b"; rr(pad+18,46,36,36,10); ctx.fill();
      ctx.fillStyle="#fff"; ctx.font="800 20px Inter, Arial, sans-serif"; ctx.fillText("T", pad+28, 71);
      ctx.fillStyle="#8a6840"; ctx.font="700 12px Inter, Arial, sans-serif"; ctx.fillText(brand+"  ·  ОТДЕЛ ПРОДАЖ", pad+66, 52);
      ctx.fillStyle="#161618"; ctx.font="800 28px Inter, Arial, sans-serif"; ctx.fillText("Чек-лист дежурного", pad+66, 86);
      ctx.textAlign="right";
      ctx.fillStyle="#1c1a17"; ctx.font="700 16px Inter, Arial, sans-serif";
      ctx.fillText(d.manager||"—", W-pad-22, 56);
      ctx.fillStyle="#6d6458"; ctx.font="500 14px Inter, Arial, sans-serif";
      ctx.fillText(d.date||dutyToday(), W-pad-22, 76);
      ctx.textAlign="left";
      const bx=W-pad-200, by=90, bw=178, bh=8;
      ctx.fillStyle="#6d6458"; ctx.font="700 12px Inter, Arial, sans-serif";
      ctx.fillText(pct+"%", bx-40, by+8);
      ctx.fillStyle="#efe6d8"; rr(bx,by,bw,bh,8); ctx.fill();
      ctx.fillStyle="#2e7d32"; rr(bx,by,Math.max(bh,bw*pct/100),bh,8); ctx.fill();
      let y=154;
      const colW=(hw-gap*2)/3;
      cars.forEach((car,i)=>{
        const col=i%3, row=Math.floor(i/3);
        const x=pad+col*(colW+gap);
        const cy=y+row*(carH+gap);
        panel(x,cy,colW,carH);
        ctx.fillStyle="#161618"; ctx.font="800 16px Inter, Arial, sans-serif";
        ctx.fillText(car.title, x+16, cy+30);
        let iy=cy+44;
        const iw=colW-28;
        [["Омывающая",car.id+"_wash"],["Коврики и пороги",car.id+"_mats"],["Нет ошибок",car.id+"_err"],["Нет пыли",car.id+"_dust"],["Багажник",car.id+"_trunk"],["Кузов",car.id+"_body"]].forEach(pair=>{
          item(x+14, iy, iw, pair[0], d[pair[1]]);
          iy+=28;
        });
        iy+=4;
        ctx.fillStyle="#7a7166"; ctx.font="500 12px Inter, Arial, sans-serif";
        ctx.fillText("Пробег", x+16, iy+14);
        ctx.textAlign="right"; ctx.fillStyle="#1c1a17"; ctx.font="700 14px Inter, Arial, sans-serif";
        ctx.fillText(String(d[car.id+"_km"]||"—"), x+colW-16, iy+14);
        ctx.textAlign="left";
        iy+=24;
        const fuelN=Number(d[car.id+"_fuel"]);
        const n=Number.isNaN(fuelN)?0:Math.max(0,Math.min(100,fuelN));
        const low=n<=50;
        ctx.fillStyle=low?"#ff8a80":"#f7f1e8";
        rr(x+14, iy, iw, 34, 9); ctx.fill();
        ctx.fillStyle=low?"#7f0000":"#6d6458"; ctx.font="600 12px Inter, Arial, sans-serif";
        ctx.fillText("Топливо", x+24, iy+22);
        ctx.textAlign="right"; ctx.fillStyle=low?"#7f0000":"#1c1a17"; ctx.font="800 14px Inter, Arial, sans-serif";
        ctx.fillText(n+"%", x+14+iw-10, iy+22);
        ctx.textAlign="left";
        const trackX=x+108, trackW=iw-108-52;
        ctx.fillStyle=low?"#f6c7c1":"#efe6d8";
        rr(trackX, iy+14, trackW, 7, 7); ctx.fill();
        ctx.fillStyle=low?"#c62828":"#2e7d32";
        rr(trackX, iy+14, Math.max(6, trackW*n/100), 7, 7); ctx.fill();
        iy+=44;
        const note=String(d[car.id+"_note"]||"").replace(/\s+/g," ").trim();
        ctx.fillStyle="#7a7166"; ctx.font="500 12px Inter, Arial, sans-serif";
        ctx.fillText(note?("Заметка: "+note.slice(0,46)):"Заметка —", x+16, iy+8);
      });
      y+=Math.ceil(cars.length/3)*(carH+gap);
      if(plus){
        ctx.fillStyle="#8a7d6e"; ctx.font="800 12px Inter, Arial, sans-serif";
        ctx.fillText("ВЫСТАВОЧНЫЕ АВТО", pad, y+14);
        y+=showHead;
        const showW=(hw-gap)/2;
        [
          ["Красный L4 с наклейками",[["plus_show_red_road","У дороги"],["plus_show_red_clean","Чистый"]]],
          ["Серый L4 с наклейками",[["plus_show_grey_exeed","У входа в EXEED"],["plus_show_grey_clean","Чистый"]]]
        ].forEach((card,i)=>{
          const x=pad+i*(showW+gap);
          panel(x,y,showW,showCardH);
          ctx.fillStyle="#161618"; ctx.font="800 16px Inter, Arial, sans-serif";
          ctx.fillText(card[0], x+16, y+30);
          let iy=y+48;
          card[1].forEach(pair=>{ item(x+14, iy, showW-28, pair[1], d[pair[0]]); iy+=32; });
        });
        y+=showCardH+showGap;
      }
      const footW=(hw-gap)/2;
      function box(x,title,keys,note){
        panel(x,y,footW,footH);
        ctx.fillStyle="#161618"; ctx.font="800 16px Inter, Arial, sans-serif";
        ctx.fillText(title, x+16, y+30);
        let iy=y+44;
        keys.forEach(pair=>{ item(x+14, iy, footW-28, pair[1], d[pair[0]]); iy+=28; });
        const t=String(note||"").replace(/\s+/g," ").trim();
        ctx.fillStyle="#7a7166"; ctx.font="500 12px Inter, Arial, sans-serif";
        ctx.fillText(t?("Заметка: "+t.slice(0,78)):"Заметка —", x+16, y+footH-16);
      }
      box(pad,"Дилерский центр",[["dc_light","Свет"],["dc_music","Музыка"],["dc_price_hold","Прайсхолдеры"],["dc_desk","Столы"]], d.dc_note);
      box(pad+footW+gap,"Шоурум",[["dm_body","Кузов"],["dm_mats","Коврики"],["dm_trunk","Багажник"],["dm_dust","Нет пыли"],["dm_wheel","Колёса"],["dm_bat","АКБ"]], d.note);
      y+=footH+20;
      if(toLay.height && typeof window.dutyToPaint==="function"){
        y+=window.dutyToPaint(ctx,{x:pad,y:y,w:hw,plus:plus,data:d,panel:panel,rr:rr});
      }
      function fitLine(s, maxW){
        s=String(s||"");
        if(ctx.measureText(s).width<=maxW) return s;
        while(s.length>1 && ctx.measureText(s+"…").width>maxW) s=s.slice(0,-1);
        return s+"…";
      }
      function boxCheck(x,yy,on){
        rr(x,yy,16,16,4);
        ctx.fillStyle=on?"#2e7d32":"#ffffff";
        ctx.fill();
        ctx.lineWidth=1.5; ctx.strokeStyle=on?"#2e7d32":"#8d7f6a";
        rr(x,yy,16,16,4); ctx.stroke();
        if(on){
          ctx.fillStyle="#ffffff"; ctx.font="800 13px Inter, Arial, sans-serif";
          ctx.fillText("✓", x+3, yy+13);
        }
      }
      const cardX=pad, cardW=W-pad*2, cardY=y, inset=16;
      const cardH=avitoCardH(avitoPack, avitoRows);
      ctx.fillStyle="#f3eee4";
      rr(cardX, cardY, cardW, cardH, 18); ctx.fill();
      ctx.lineWidth=1.6; ctx.strokeStyle="#c4b49a";
      rr(cardX, cardY, cardW, cardH, 18); ctx.stroke();
      ctx.fillStyle="#1b5e20";
      ctx.fillRect(cardX, cardY+16, 5, Math.max(12, cardH-32));
      ctx.fillStyle="#1c1a17"; ctx.font="800 18px Inter, Arial, sans-serif";
      ctx.fillText("ФОТО ДЛЯ АВИТО", cardX+22, cardY+26);
      ctx.fillStyle="#6d6458"; ctx.font="500 12px Inter, Arial, sans-serif";
      ctx.fillText(avitoBlocks?(avitoPack.subtitle||"в салоне и в пути"):(avitoRows.length?"в салоне и в пути":"список съёмки пуст"), cardX+22, cardY+44);
      const count=avitoBlocks?(avitoPack.badge||"—"):(avitoRows.length?String(avitoRows.length)+" шт.":"—");
      ctx.font="800 12px Inter, Arial, sans-serif";
      const countW=Math.min(cardW-180, ctx.measureText(count).width+18);
      const countX=cardX+cardW-inset-countW, countY=cardY+16;
      ctx.fillStyle="#ffffff"; rr(countX, countY, countW, 22, 11); ctx.fill();
      ctx.strokeStyle="#eadfcf"; ctx.lineWidth=1; rr(countX, countY, countW, 22, 11); ctx.stroke();
      ctx.fillStyle="#1c1a17"; ctx.fillText(fitLine(count, countW-16), countX+9, countY+15);
      if(avitoBlocks){
        var cursor=cardY+56;
        avitoBlocks.forEach(function(b){
          ctx.fillStyle="#1c1a17"; ctx.font="800 13px Inter, Arial, sans-serif";
          ctx.fillText(fitLine(b.title+(b.count&&b.count!=="0"?" · "+b.count:""), cardW-44), cardX+22, cursor+13);
          cursor+=18;
          if(b.lead){
            ctx.fillStyle="#7a7166"; ctx.font="500 11px Inter, Arial, sans-serif";
            ctx.fillText(fitLine(b.lead, cardW-44), cardX+22, cursor+11);
            cursor+=14;
          }
          var n=b.rows&&b.rows.length||0;
          if(b.collapsed||!n){
            var msg=!n?(avitoPack.emptyText||"Съёмка не требуется. Это не значит, что фото на Авито готовы."):(b.count||"");
            ctx.fillStyle="#6d6458"; ctx.font="500 12px Inter, Arial, sans-serif";
            ctx.fillText(fitLine(msg, cardW-44), cardX+22, cursor+14);
            cursor+=20;
          }else{
            b.rows.forEach(function(row){
              ctx.fillStyle=row.on?"#e8f5e9":"#ffffff";
              rr(cardX+inset, cursor, cardW-inset*2, 54, 8); ctx.fill();
              ctx.lineWidth=1; ctx.strokeStyle=row.on?"#1b5e20":"#eadfcf";
              rr(cardX+inset, cursor, cardW-inset*2, 54, 8); ctx.stroke();
              var tx=cardX+inset+10;
              if(b.check){ boxCheck(tx, cursor+8, !!row.on); tx+=24; }
              var maxW=cardW-inset*2-(b.check?44:24);
              ctx.fillStyle="#1c1a17"; ctx.font="700 13px Inter, Arial, sans-serif";
              ctx.fillText(fitLine(row.title, maxW), tx, cursor+16);
              var line=(row.states&&row.states.length?row.states:row.vins||[]).join("   ");
              if(line){
                ctx.fillStyle="#6d6458"; ctx.font="500 11px ui-monospace, Menlo, Consolas, monospace";
                ctx.fillText(fitLine(line, maxW), tx, cursor+30);
              }
              if(row.reason){
                ctx.fillStyle="#6d6458"; ctx.font="500 11px Inter, Arial, sans-serif";
                ctx.fillText(fitLine(row.reason, maxW), tx, cursor+44);
              }
              cursor+=60;
            });
          }
          cursor+=8;
        });
        if(avitoPack.feedNote){
          ctx.fillStyle="#6d6458"; ctx.font="500 11px Inter, Arial, sans-serif";
          ctx.fillText(fitLine(avitoPack.feedNote, cardW-44), cardX+22, cursor+14);
        }
      }else if(!avitoRows.length){
        ctx.fillStyle="#7a7166"; ctx.font="500 13px Inter, Arial, sans-serif";
        ctx.fillText(avitoPack&&avitoPack.ready===false?"Список загружается…":((avitoPack&&avitoPack.emptyText)||"Список фото пуст. Готовность на Авито не подтверждена."), cardX+22, cardY+74);
      }else{
        const cellH=52, cellGap=8;
        const colW=(cardW-inset*2-cellGap)/2;
        avitoRows.forEach(function(row, i){
          const col=i%2, r=Math.floor(i/2);
          const x=cardX+inset+col*(colW+cellGap);
          const ry=cardY+56+r*(cellH+cellGap);
          ctx.fillStyle=row.on?"#e8f5e9":"#ffffff";
          rr(x, ry, colW, cellH, 10); ctx.fill();
          ctx.lineWidth=1; ctx.strokeStyle=row.on?"#1b5e20":"#eadfcf";
          rr(x, ry, colW, cellH, 10); ctx.stroke();
          boxCheck(x+10, ry+18, !!row.on);
          ctx.fillStyle="#1c1a17"; ctx.font="700 13px Inter, Arial, sans-serif";
          ctx.fillText(fitLine(row.title, colW-46), x+34, ry+22);
          var line=(row.states&&row.states.length?row.states:row.vins||[]).join("  ");
          if(line){
            ctx.fillStyle="#6d6458"; ctx.font="500 11px ui-monospace, Menlo, Consolas, monospace";
            ctx.fillText(fitLine(line, colW-46), x+34, ry+40);
          }
        });
      }
      y=cardY+cardH+18;
      ctx.fillStyle="#9a9186"; ctx.font="500 12px Inter, Arial, sans-serif";
      ctx.fillText(brand+" · Отдел продаж · Эксперт Авто Самара", pad, Math.min(H-22, y));
      dutyFileSave(c, d);
    }
    window.__dutyPagePdf=dutyPdf;
    function dutyRead(){
      const out=dutyLoad();
      document.querySelectorAll("[data-duty]").forEach(el=>{
        const k=el.getAttribute("data-duty");
        if(!k) return;
        if(el.type==="checkbox") out[k]=!!el.checked;
        else out[k]=el.value;
      });
      return out;
    }
    function dutyIsPlus(){
      let blob="";
      try{
        const sn=(typeof state!=="undefined" && state)?((state.surname||"")+" "+(state.display||"")):"";
        blob=(typeof norm==="function")?norm(sn):String(sn||"").toLowerCase();
      }catch(e){ blob=""; }
      return blob.indexOf("назарян")>=0 || blob.indexOf("бикулов")>=0 || blob.indexOf("ковалев")>=0;
    }
    try{ window.dutyIsPlus=dutyIsPlus; }catch(e){}
    const DUTY_CARS_TENET=[
      {id:"t4l",title:"T4L"},
      {id:"t7",title:"T7"},
      {id:"t82",title:"T8 2WD"},
      {id:"t8",title:"T8 4WD"},
      {id:"t9",title:"T9"},
      {id:"a8",title:"А8"}
    ];
    const DUTY_CARS_PLUS=[
      {id:"l4",title:"L4"},
      {id:"l6",title:"L6"}
    ];
    const DUTY_CARS=DUTY_CARS_TENET;
    function dutyCars(){ return dutyIsPlus()?DUTY_CARS_PLUS:DUTY_CARS_TENET; }
    function dutyTri(v){
      if(v==="ok" || v==="bad") return v;
      if(v===true || v==="true") return "ok";
      if(v==="no") return "bad";
      return "";
    }
    function dutyOk(v){ return dutyTri(v)==="ok"; }
    function dutyCount(d){
      let tot=0, on=0;
      const cars=(typeof dutyCars==="function")?dutyCars():DUTY_CARS;
      cars.forEach(car=>{
        ["_wash","_mats","_err","_dust","_trunk","_body"].forEach(s=>{ tot++; if(dutyOk(d[car.id+s])) on++; });
        tot+=2; if(String(d[car.id+"_km"]==null?"":d[car.id+"_km"]).trim()) on++; { const fv=d[car.id+"_fuel"]; const fn=Number(fv); if(fv!=null && String(fv).trim()!=="" && Number.isFinite(fn) && fn>0) on++; }
      });
      ["dc_light","dc_music","dc_price_hold","dc_desk","dm_body","dm_mats","dm_trunk","dm_dust","dm_wheel","dm_bat"].forEach(k=>{ tot++; if(dutyOk(d[k])) on++; });
      if((typeof dutyIsPlus==="function")&&dutyIsPlus()){
        ["plus_show_red_road","plus_show_red_clean","plus_show_grey_exeed","plus_show_grey_clean"].forEach(k=>{ tot++; if(dutyOk(d[k])) on++; });
      }
      if(typeof window.dutyToKeys==="function"){
        const plus=(typeof dutyIsPlus==="function")&&dutyIsPlus();
        window.dutyToKeys(plus).forEach(k=>{ tot++; if(dutyOk(d[k])) on++; });
      }
      return {on, tot};
    }
    function dutyPaintProg(){
      const p=dutyCount(dutyRead());
      const pct=p.tot?Math.round(p.on*100/p.tot):0;
      const bar=document.querySelector(".cl-prog i");
      const lab=document.querySelector(".cl-prog span");
      if(bar) bar.style.width=pct+"%";
      if(lab) lab.textContent=pct+"%";
      const eye=document.querySelector(".banner .eyebrow");
      if(eye && document.querySelector(".cl")) eye.textContent=p.on+" из "+p.tot;
    }
    function dutyItem(k, label, raw){
      const st=dutyTri(raw);
      const cls=st==="bad"?" is-bad":(st==="ok"?" is-ok":"");
      return `<div class="cl-item${cls}">
        <span class="cl-lab">${label}</span>
        <span class="cl-pair">
          <button type="button" class="cl-sq ok${st==="ok"?" on":""}" data-duty-pick="${k}" data-val="ok" aria-label="Норма">✓</button>
          <button type="button" class="cl-sq bad${st==="bad"?" on":""}" data-duty-pick="${k}" data-val="bad" aria-label="Проблема">✕</button>
        </span>
        <input type="hidden" data-duty="${k}" value="${st}" />
      </div>`;
    }
    function dutyFuel(id, raw){
      const num=Number(raw);
      const n=raw===""||raw==null||Number.isNaN(num)?0:Math.max(0,Math.min(100,Math.round(num/10)*10));
      const ticks=[0,10,20,30,40,50,60,70,80,90,100].map(x=>`<i>${x}</i>`).join("");
      return `<div class="cl-fuel${n<=50?" is-low":""}"><div class="cl-fuel-top"><span>Топливо</span><b>${n}%</b></div><input type="range" min="0" max="100" step="10" data-duty="${id}_fuel" value="${n}" /><div class="cl-ticks">${ticks}</div></div>`;
    }
    function duty(){
      if(needAuth()) return login();
      const d=dutyLoad();
      if(!d._archive) d.date=dutyToday();
      else if(!d.date) d.date=dutyToday();
      const who=(typeof state!=="undefined" && state && state.display)?state.display:"";
      const name=String(d.manager||who||"").trim().split(/\s+/).filter(Boolean).filter((p,i,a)=>a.findIndex(x=>x.toLowerCase()===p.toLowerCase())===i).join(" ");
      if(!d._archive) d.manager=name;
      const plus=(typeof dutyIsPlus==="function")?!!dutyIsPlus():false;
      try{ window.__dutyPlus=plus; }catch(e){}
      const cars=(typeof dutyCars==="function")?dutyCars():DUTY_CARS;
      const prog=dutyCount(d);
      const pct=prog.tot?Math.round(prog.on*100/prog.tot):0;
      const cards=cars.map(car=>{
        return `<article class="cl-car">
          <h3>${car.title}</h3>
          ${dutyItem(car.id+"_wash","Омывающая", d[car.id+"_wash"])}
          ${dutyItem(car.id+"_mats","Коврики и пороги", d[car.id+"_mats"])}
          ${dutyItem(car.id+"_err","Нет ошибок", d[car.id+"_err"])}
          ${dutyItem(car.id+"_dust","Нет пыли", d[car.id+"_dust"])}
          ${dutyItem(car.id+"_trunk","Багажник", d[car.id+"_trunk"])}
          ${dutyItem(car.id+"_body","Кузов", d[car.id+"_body"])}
          <div class="cl-nums">
            <label>Пробег<input data-duty="${car.id}_km" inputmode="numeric" value="${escape(d[car.id+"_km"]||"")}" /></label>
          </div>
          ${dutyFuel(car.id, d[car.id+"_fuel"])}
          <label class="cl-note-lab">Заметка
            <textarea data-duty="${car.id}_note" class="cl-note" rows="2" placeholder="Царапина, не заводится, помыть…">${escape(d[car.id+"_note"]||"")}</textarea>
          </label>
        </article>`;
      }).join("");
      return banner("Чек-лист дежурного", prog.on+" из "+prog.tot, plus?"TENET+":"TENET")+`
        <div class="cl" data-duty-variant="${plus?"plus":"tenet"}">
          <div class="cl-bar">
            <input data-duty="manager" placeholder="Менеджер" value="${escape(d.manager||"")}" />
            <input data-duty="date" readonly value="${escape(d.date||dutyToday())}" style="width:96px" />
            <div class="cl-prog"><i style="width:${pct}%"></i><span>${pct}%</span></div>
            <button type="button" class="btn ivory" id="dutySave">Сохранить</button>
            <button type="button" class="btn ghost" id="dutyClear">Сброс</button>
          </div>
          <div class="cl-cars">${cards}</div>
          <div class="cl-foot">
            <div class="cl-box"><b>Дилерский центр</b><div class="cl-chips">
              ${dutyItem("dc_light","Свет", d.dc_light)}
              ${dutyItem("dc_music","Музыка", d.dc_music)}
              ${dutyItem("dc_price_hold","Прайсхолдеры", d.dc_price_hold)}
              ${dutyItem("dc_desk","Столы", d.dc_desk)}
            </div>
            <label class="cl-note-lab">Заметка
              <textarea data-duty="dc_note" class="cl-note" rows="2" placeholder="Заметка по дилерскому центру">${escape(d.dc_note||"")}</textarea>
            </label></div>
            <div class="cl-box"><b>Шоурум</b><div class="cl-chips">
              ${dutyItem("dm_body","Кузов", d.dm_body)}
              ${dutyItem("dm_mats","Коврики", d.dm_mats)}
              ${dutyItem("dm_trunk","Багажник", d.dm_trunk)}
              ${dutyItem("dm_dust","Нет пыли", d.dm_dust)}
              ${dutyItem("dm_wheel","Колёса", d.dm_wheel)}
              ${dutyItem("dm_bat","АКБ", d.dm_bat)}
            </div>
            <input data-duty="note" placeholder="Заметка: помыть T7, T4L" value="${escape(d.note||"")}" style="width:100%;margin-top:8px;min-height:34px" />
            </div>
          </div>
          ${plus?`<section class="cl-sec cl-show">
            <h2 class="cl-sec-title">Выставочные авто</h2>
            <div class="cl-cars">
              <article class="cl-car">
                <h3>Красный L4 с наклейками</h3>
                ${dutyItem("plus_show_red_road","У дороги", d.plus_show_red_road)}
                ${dutyItem("plus_show_red_clean","Чистый", d.plus_show_red_clean)}
              </article>
              <article class="cl-car">
                <h3>Серый L4 с наклейками</h3>
                ${dutyItem("plus_show_grey_exeed","У входа в EXEED", d.plus_show_grey_exeed)}
                ${dutyItem("plus_show_grey_clean","Чистый", d.plus_show_grey_clean)}
              </article>
            </div>
          </section>`:""}
          ${(typeof window.dutyToSection==="function")?window.dutyToSection(d, plus, dutyItem):""}
          <div class="cl-print" id="dutyPrintBar">
            <button type="button" class="btn ivory" id="dutyPrint" disabled>Печать / сохранить</button>
            <p class="cl-print-hint" id="dutyPrintHint">Загрузка списка фото</p>
          </div>
          <div class="cl-log">
            <h3>Сохранённые чек-листы</h3>
            ${dutyLogLoad().length?dutyLogLoad().map(x=>`
              <button type="button" class="cl-log-row" data-duty-open="${escape(x.id)}">
                <span><b>${escape(x.date||"")}</b> · ${escape(x.manager||"")}</span>
                <small>${x.pct||0}% · открыть</small>
              </button>`).join(""):`<p class="lead" style="margin:0">Пока пусто. Нажмите «Сохранить» — запись появится здесь с датой и фамилией.</p>`}
          </div>
        </div>`;
    }
    function gibddSplitFio(s){
      const p=String(s||"").trim().split(/\s+/).filter(Boolean);
      return {last:p[0]||"", first:p[1]||"", mid:p.slice(2).join(" ")};
    }
    function gibddDob(s){
      const t=String(s||"").trim();
      const m=t.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})$/) || t.match(/^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})$/);
      if(!m) return t;
      if(m[1].length===4) return ("0"+m[3]).slice(-2)+"."+("0"+m[2]).slice(-2)+"."+m[1];
      const y=m[3].length===2?("20"+m[3]):m[3];
      return ("0"+m[1]).slice(-2)+"."+("0"+m[2]).slice(-2)+"."+y;
    }
    function gibddMaskDob(el){
      const raw=String(el.value||"").replace(/\D/g,"").slice(0,8);
      let out=raw.slice(0,2);
      if(raw.length>2) out+="."+raw.slice(2,4);
      if(raw.length>4) out+="."+raw.slice(4,8);
      el.value=out;
    }
    function gibddLoad(){
      try{ return JSON.parse(localStorage.getItem("tenet-gibdd-v1")||"{}"); }catch(e){ return {}; }
    }
    function gibddSaveForm(){
      const o={vin:(document.getElementById("gVin")||{}).value||"", fio:(document.getElementById("gFio")||{}).value||"", dob:(document.getElementById("gDob")||{}).value||""};
      try{ localStorage.setItem("tenet-gibdd-v1", JSON.stringify(o)); }catch(e){}
      return o;
    }
    function gibddLinks(form){
      const vin=String((form&&form.vin)||"").replace(/\s+/g,"").toUpperCase();
      const fio=String((form&&form.fio)||"").trim();
      const dob=gibddDob((form&&form.dob)||"");
      const nm=gibddSplitFio(fio);
      const fssp="https://fssp.gov.ru/iss/ip?is%5Blast_name%5D="+encodeURIComponent(nm.last)+
        "&is%5Bfirst_name%5D="+encodeURIComponent(nm.first)+
        "&is%5Bpatronymic%5D="+encodeURIComponent(nm.mid)+
        "&is%5Bdate%5D="+encodeURIComponent(dob)+
        "&is%5Bregion_id%5D%5B0%5D=-1";
      const zalog="https://www.reestr-zalogov.ru/search/index?vin="+encodeURIComponent(vin);
      const bankrot="https://fedresurs.ru/bankrupts?searchString="+encodeURIComponent(fio);
      const bankrotOld="https://bankrot.fedresurs.ru/Debtors.search.aspx?Name="+encodeURIComponent(fio);
      return {vin,fio,dob,nm,fssp,zalog,bankrot,bankrotOld};
    }
    function gibddCopy(text){
      const t=String(text||"");
      try{ navigator.clipboard.writeText(t); }catch(e){
        const a=document.createElement("textarea"); a.value=t; document.body.appendChild(a); a.select(); try{ document.execCommand("copy"); }catch(x){} a.remove();
      }
    }
    function gibddOpen(kind){
      const L=gibddLinks(gibddSaveForm());
      if(kind==="zalog"){ gibddCopy(L.vin); window.open(L.zalog,"_blank","noopener"); }
      if(kind==="fssp"){ gibddCopy([L.nm.last,L.nm.first,L.nm.mid,L.dob].filter(Boolean).join(" ")); window.open(L.fssp,"_blank","noopener"); }
      if(kind==="bankrot"){ gibddCopy(L.fio); window.open(L.bankrot,"_blank","noopener"); window.open(L.bankrotOld,"_blank","noopener"); }
    }
    async function gibddFetch(url){
      const ctrl=typeof AbortController==="function"?new AbortController():null;
      const t=setTimeout(()=>{ try{ if(ctrl) ctrl.abort(); }catch(e){} }, 8000);
      try{
        const r=await fetch(url,{signal:ctrl?ctrl.signal:undefined, cache:"no-store"});
        const text=await r.text();
        return {ok:r.ok, status:r.status, text:text.slice(0,12000)};
      }catch(e){
        return {ok:false, status:0, text:String(e&&e.message||e)};
      }finally{ clearTimeout(t); }
    }
    function gibddParseZalog(text, vin){
      const t=String(text||"");
      if(/ничего не найдено|не найдено уведомлен/i.test(t)) return {hit:false, n:0, detail:"Записей по VIN нет"};
      const recs=t.match(/20\d{2}-\d{3}-\d+/g)||[];
      if(recs.length) return {hit:true, n:recs.length, detail:"Найдены уведомления: "+recs.slice(0,6).join(", ")};
      return {hit:null, n:0, detail:"Нужна капча на сайте. VIN скопирован."};
    }
    function gibddParseFssp(text){
      const t=String(text||"");
      if(/Ничего не найдено|не найдено исполнительн/i.test(t)) return {hit:false, n:0, detail:"ИП не найдено"};
      const ips=t.match(/\d+\/\d+\/\d+-?И?П?/g)||[];
      if(ips.length) return {hit:true, n:ips.length, detail:"Найдены ИП: "+ips.slice(0,8).join(", ")};
      return {hit:null, n:0, detail:"ФССП просит капчу. Регион — Все. ФИО и дата в ссылке."};
    }
    function gibddParseBankrot(text, fio){
      const t=String(text||"");
      if(/ничего не найдено|не найдено сообщен/i.test(t)) return {hit:false, n:0, detail:"В реестре банкротов нет"};
      let recs=0;
      try{
        const j=JSON.parse(t);
        const arr=j.pageData||j.items||j.data||j.records||[];
        if(Array.isArray(arr)) recs=arr.length;
        if(j.total||j.totalCount) recs=Number(j.total||j.totalCount)||recs;
      }catch(e){
        const name=String(fio||"").split(/\s+/)[0];
        if(name && t.toLowerCase().includes(name.toLowerCase()) && /банкрот/i.test(t)) recs=1;
      }
      if(recs) return {hit:true, n:recs, detail:"Найдено записей: "+recs};
      return {hit:null, n:0, detail:"Откройте Федресурс — ФИО в поиске."};
    }
    function gibddVerdict(z,f,b){
      const bad=[];
      if(z&&z.hit) bad.push("залог");
      if(f&&f.hit) bad.push("ФССП");
      if(b&&b.hit) bad.push("банкротство");
      if(bad.length) return {ok:false, text:"Риск: "+bad.join(", ")};
      if([z,f,b].some(x=>x && x.hit===null)) return {ok:null, text:"Откройте реестры и пройдите капчу"};
      return {ok:true, text:"По автопроверке записей нет"};
    }
    async function gibddRun(){
      try{
        const form=gibddSaveForm();
        const L=gibddLinks(form);
        const box=document.getElementById("gOut");
        if(!L.vin || !L.nm.last || !L.nm.first || !L.dob){
          if(box) box.innerHTML=`<div class="note-box">Нужны VIN, фамилия, имя и дата рождения в формате ДД.ММ.ГГГГ.</div>`;
          return;
        }
        if(box) box.innerHTML=`<div class="note-box">Собираю сводку и ссылки с заполненными полями…</div>`;
        const [zRaw, fRaw, bRaw]=await Promise.all([
          gibddFetch(L.zalog),
          gibddFetch(L.fssp),
          gibddFetch("https://fedresurs.ru/backend/persons?limit=15&offset=0&searchString="+encodeURIComponent(L.fio))
        ]);
        const z=gibddParseZalog(zRaw.text, L.vin);
        const f=gibddParseFssp(fRaw.text);
        const b=gibddParseBankrot(bRaw.text, L.fio);
        const v=gibddVerdict(z,f,b);
        const pack={at:new Date().toISOString(), vin:L.vin, fio:L.fio, dob:L.dob, z, f, b, v, links:L};
        window.__gibddLast=pack;
        try{ localStorage.setItem("tenet-gibdd-last", JSON.stringify(pack)); }catch(e){}
        const row=(title, rec, kind)=>`<div class="bank-row"><span><b>${title}</b><br/><small>${escape(rec.detail||"")}</small></span><span class="pay">${rec.hit===true?"Есть":rec.hit===false?"Нет":"Сайт"}</span></div>
          <p class="calc-note"><button type="button" class="btn ghost" data-gopen="${kind}">Открыть и подставить данные</button></p>`;
        if(box) box.innerHTML=`<div class="card dc-result ${v.ok===true?"ok":v.ok===false?"bad":""}">
          <p class="eyebrow">Сводка</p>
          <div class="calc-out" style="font-size:22px">${escape(v.text)}</div>
          <p class="calc-note">${escape(L.vin)} · ${escape(L.fio)} · ${escape(L.dob)}</p>
          ${row("Реестр залогов · VIN", z, "zalog")}
          ${row("ФССП · все регионы", f, "fssp")}
          ${row("Реестр банкротов · ФИО", b, "bankrot")}
          <p class="calc-note">Сайты с другого домена не дают вставить значения скриптом. Открываем с параметрами в ссылке и копируем значение в буфер. Капчу всё равно нужно ввести руками.</p>
          <div class="who-line" style="margin-top:10px"><button type="button" class="btn ivory" id="gPdf">PDF</button></div>
        </div>`;
      }catch(err){
        const box=document.getElementById("gOut");
        if(box) box.innerHTML=`<div class="note-box">${escape(String(err&&err.message||err))}</div>`;
      }
    }
    function gibddPdf(pack){
      const p=pack||window.__gibddLast;
      if(!p) return;
      const c=document.createElement("canvas");
      c.width=1240; c.height=1754;
      const ctx=c.getContext("2d");
      ctx.fillStyle="#f6f1e8"; ctx.fillRect(0,0,c.width,c.height);
      ctx.fillStyle="#1a1a1a";
      ctx.font="700 36px Inter, Arial, sans-serif";
      ctx.fillText("Проверка трейд-ин", 72, 90);
      ctx.font="500 20px Inter, Arial, sans-serif";
      ctx.fillStyle="#5c5346";
      ctx.fillText("ЭКСПЕРТ АВТО САМАРА · "+new Date(p.at||Date.now()).toLocaleString("ru-RU"), 72, 128);
      ctx.fillStyle="#1a1a1a"; ctx.font="600 22px Inter, Arial, sans-serif";
      let y=190;
      ["VIN: "+p.vin,"ФИО: "+p.fio,"Дата рождения: "+p.dob,"","Итог: "+(p.v&&p.v.text||""),"","1. Залоги: "+(p.z&&p.z.detail||""),"2. ФССП: "+(p.f&&p.f.detail||""),"3. Банкроты: "+(p.b&&p.b.detail||""),"","Банкротство за 3 года — трейд-ин не принимаем."].forEach(ln=>{ ctx.fillText(String(ln).slice(0,78), 72, y); y+=36; });
      dutyPdfOpen(c.toDataURL("image/png"));
    }
    function gibdd(){
      if(needAuth()) return login();
      const links=[
        ["Реестр залогов","Проверка VIN","https://www.reestr-zalogov.ru/search/index"],
        ["ФССП","Исполнительные производства","https://fssp.gov.ru/iss/ip"],
        ["Реестр банкротов","Федресурс","https://fedresurs.ru/bankrupts"],
        ["Банкроты","Старый реестр","https://bankrot.fedresurs.ru/"]
      ];
      return banner("Проверки ГИБДД","Залог · ФССП · банкроты","TENET")+`
        <div class="gibdd-links">${links.map(([title,note,href])=>`
          <a href="${href}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;margin:0 0 8px;background:#fff;border:1px solid #eadfcf;border-radius:14px;text-decoration:none;color:#1c1a17">
            <span><b style="display:block;font-size:16px">${title}</b><small style="color:#7a7166">${note}</small></span>
            <span style="color:#8a6840;font-weight:700">открыть</span>
          </a>`).join("")}
        </div>`;
    }
    function dutyBind(){
      if(view==="duty"){
        const persist=()=>{ dutySave(dutyRead()); dutyPaintProg(); };
        document.querySelectorAll("[data-duty]").forEach(el=>{
          el.addEventListener("change", persist);
          el.addEventListener("input", persist);
        });
        document.querySelectorAll("[data-duty-pick]").forEach(btn=>{
          btn.addEventListener("click", ()=>{
            const row=btn.closest(".cl-item");
            if(!row) return;
            const val=btn.getAttribute("data-val");
            const hid=row.querySelector('input[type="hidden"]');
            const cur=hid?hid.value:"";
            const next=cur===val?"":val;
            if(hid) hid.value=next;
            row.classList.toggle("is-ok", next==="ok");
            row.classList.toggle("is-bad", next==="bad");
            row.querySelectorAll(".cl-sq").forEach(b=>b.classList.toggle("on", b.getAttribute("data-val")===next));
            persist();
          });
        });
        document.querySelectorAll(".cl-fuel input").forEach(el=>{
          el.addEventListener("input", ()=>{
            const box=el.closest(".cl-fuel");
            const b=box && box.querySelector("b");
            if(b) b.textContent=el.value+"%";
            if(box) box.classList.toggle("is-low", Number(el.value)<=50);
          });
        });
        dutyPaintProg();
      }
      if(view==="gibdd"){
        const dob=document.getElementById("gDob");
        if(dob){
          dob.addEventListener("input", ()=>{ gibddMaskDob(dob); gibddSaveForm(); });
          dob.addEventListener("blur", ()=>{ dob.value=gibddDob(dob.value); gibddSaveForm(); });
        }
        ["gVin","gFio"].forEach(id=>{
          const el=document.getElementById(id);
          if(el) el.addEventListener("change", gibddSaveForm);
        });
      }
    }
    if(!window.__dutyClick){
      window.__dutyClick=true;
      document.addEventListener("click", function(ev){
        const open=ev.target && ev.target.closest ? ev.target.closest("[data-gopen]") : null;
        if(open){ ev.preventDefault(); gibddOpen(open.getAttribute("data-gopen")); return; }
        const t=ev.target && ev.target.closest ? ev.target.closest("#gRun,#gPdf,#gPdfLast,#dutySave,#dutyPrint,#dutyClear,#dutyPdfBack,[data-duty-open]") : ev.target;
        if(!t) return;
        if(t.id==="dutyPdfBack"){ ev.preventDefault(); dutyPdfClose(); return; }
        const openLog=t.closest ? t.closest("[data-duty-open]") : (t.getAttribute && t.getAttribute("data-duty-open")?t:null);
        if(openLog && openLog.getAttribute){
          ev.preventDefault();
          dutyOpenSaved(openLog.getAttribute("data-duty-open"));
          return;
        }
        if(!t.id) return;
        if(t.id==="gRun"){ ev.preventDefault(); gibddRun(); }
        if(t.id==="gPdf" || t.id==="gPdfLast"){ ev.preventDefault(); gibddPdf(window.__gibddLast); }
        if(t.id==="dutySave"){
          ev.preventDefault();
          const cur=dutyRead();
          dutySave(cur);
          dutyArchive(cur);
          dutyPaintProg();
          if(typeof render==="function") render();
        }
        if(t.id==="dutyPrint"){
          ev.preventDefault();
          if(t.disabled) return;
          var pack=(typeof window.avitoPhotosForPrint==="function")?window.avitoPhotosForPrint():null;
          var none=!!(pack&&pack.ready&&Array.isArray(pack.rows)&&!pack.rows.length);
          var picked=pack&&Array.isArray(pack.rows)&&pack.rows.some(function(r){ return r&&r.on; });
          if(!picked && !none) return;
          const cur=dutyRead(); dutySave(cur); dutyPdf(cur);
        }
        if(t.id==="dutyClear"){ ev.preventDefault(); localStorage.removeItem("tenet-duty-v1"); if(typeof render==="function") render(); }
      });
    }
