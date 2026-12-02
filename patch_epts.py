#!/usr/bin/env python3
from pathlib import Path
import shutil

ROOT = Path(".")
SITE = Path("_site")

def copy_if(rel):
    src = ROOT / rel
    if not src.exists():
        return
    dest = SITE / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest)
    print("epts asset", dest, dest.stat().st_size)

INK_HELPER = r'''    const eptsInkCache=typeof WeakMap==="function"?new WeakMap():null;
    function eptsInkBox(img){
      if(!img) return null;
      if(eptsInkCache && eptsInkCache.has(img)) return eptsInkCache.get(img);
      const c=document.createElement("canvas");
      c.width=img.width; c.height=img.height;
      const g=c.getContext("2d");
      g.drawImage(img,0,0);
      const data=g.getImageData(0,0,c.width,c.height).data;
      let minX=c.width,minY=c.height,maxX=0,maxY=0,found=0;
      for(let yy=0;yy<c.height;yy++){
        for(let xx=0;xx<c.width;xx++){
          const i=(yy*c.width+xx)*4;
          if(data[i+3]<18) continue;
          if(data[i]>246 && data[i+1]>246 && data[i+2]>246) continue;
          found++;
          if(xx<minX) minX=xx; if(xx>maxX) maxX=xx;
          if(yy<minY) minY=yy; if(yy>maxY) maxY=yy;
        }
      }
      const box=found?{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1}:{x:0,y:0,w:img.width,h:img.height};
      if(eptsInkCache) eptsInkCache.set(img, box);
      return box;
    }
    function eptsDrawLetter(canvas, draft){'''

OLD_DRAW = '''      eptsWrap(ctx, body2, maxW).forEach(ln=>{ ctx.fillText(ln, L, y); y+=36; });
      y+=70;
      const signY=y;
      ctx.fillText("Леонтьев А. А. __________", L, signY);
      if(eptsStamp){
        const sw=250, sh=sw*(eptsStamp.height/eptsStamp.width);
        ctx.save();
        ctx.globalAlpha=0.95;
        ctx.drawImage(eptsStamp, L+290, signY-78, sw, sh);
        ctx.restore();
        y=Math.max(signY+56, signY-78+sh+8);
      } else {
        y=signY+64;
      }
      if(eptsSign){
        const nw=176, nh=nw*(eptsSign.height/eptsSign.width);
        ctx.save();
        ctx.translate(L+248, signY-18);
        ctx.rotate(-7*Math.PI/180);
        ctx.drawImage(eptsSign, 0, 0, nw, nh);
        ctx.restore();
      }
      y+=28;
      ctx.font="700 20px Tinos, 'Times New Roman', Times, serif";
      ctx.fillText("Исполнитель: руководитель отдела продаж Леонтьев А. А.", L, y); y+=28;
      ctx.fillText("Тел.: +7 927 724 92 77", L, y);'''

NEW_DRAW = '''      eptsWrap(ctx, body2, maxW).forEach(ln=>{ ctx.fillText(ln, L, y); y+=36; });
      y+=96;
      const signY=y;
      const signLine="Директор Полева О. А.";
      ctx.fillText(signLine, L, signY);
      const nameW=ctx.measureText(signLine).width;
      const stampBox=eptsInkBox(eptsStamp);
      const signBox=eptsInkBox(eptsSign);
      const gap=36;
      const maxSide=200;
      const originX=Math.round(L+nameW+gap);
      let dw=0, dh=0, dx=originX, dy=signY;
      if(eptsStamp && stampBox){
        const scale=Math.min(1, maxSide/Math.max(stampBox.w, stampBox.h));
        dw=Math.round(stampBox.w*scale);
        dh=Math.round(stampBox.h*scale);
        dy=Math.round(signY+18-dh*0.42);
        ctx.save();
        ctx.imageSmoothingEnabled=scale<1;
        ctx.imageSmoothingQuality="high";
        ctx.globalAlpha=0.97;
        ctx.drawImage(eptsStamp, stampBox.x, stampBox.y, stampBox.w, stampBox.h, dx, dy, dw, dh);
        ctx.restore();
      }
      if(eptsSign && signBox){
        // Росчерк: исходные пиксели, не крупнее чем в v3 (шкала 200/380), без апскейла.
        const v3Max=Math.round(136*(200/380));
        const scale=Math.min(1, v3Max/Math.max(signBox.w, signBox.h));
        const sw=Math.round(signBox.w*scale);
        const sh=Math.round(signBox.h*scale);
        const sx=originX+Math.max(0, dw-sw)+10;
        const sy=dy+6;
        ctx.save();
        ctx.imageSmoothingEnabled=!(scale===1);
        if(scale<1) ctx.imageSmoothingQuality="high";
        ctx.drawImage(eptsSign, signBox.x, signBox.y, signBox.w, signBox.h, sx, sy, sw, sh);
        ctx.restore();
      }
      y=signY+Math.max(120, Math.round(dh*0.58)+56);
      ctx.font="700 20px Tinos, 'Times New Roman', Times, serif";
      ctx.fillText("Исполнитель: руководитель отдела продаж Леонтьев А. А.", L, y); y+=28;
      ctx.fillText("Тел.: +7 927 724 92 77", L, y);'''

PAYTOP_DRAW = '''      const payTop=y;
      eptsWrap(ctx, body2, maxW).forEach(ln=>{ ctx.fillText(ln, L, y); y+=36; });
      if(eptsStamp){
        const sw=360, sh=sw*(eptsStamp.height/eptsStamp.width);
        ctx.save();
        ctx.globalAlpha=0.93;
        ctx.drawImage(eptsStamp, L+70, payTop+8, sw, sh);
        ctx.restore();
        y=Math.max(y, payTop+8+sh-40);
      }
      if(eptsSign){
        const nw=200, nh=nw*(eptsSign.height/eptsSign.width);
        ctx.save();
        ctx.translate(L+175, payTop+118);
        ctx.rotate(-8*Math.PI/180);
        ctx.drawImage(eptsSign, 0, 0, nw, nh);
        ctx.restore();
      }
      y+=28;
      ctx.fillText("Леонтьев А. А. __________", L, y); y+=64;
      y+=28;
      ctx.font="700 20px Tinos, 'Times New Roman', Times, serif";
      ctx.fillText("Исполнитель: руководитель отдела продаж Леонтьев А. А.", L, y); y+=28;
      ctx.fillText("Тел.: +7 927 724 92 77", L, y);'''

FOOTER = '''      ctx.font="700 20px Tinos, 'Times New Roman', Times, serif";
      ctx.fillText("Исполнитель: руководитель отдела продаж Леонтьев А. А.", L, y); y+=28;
      ctx.fillText("Тел.: +7 927 724 92 77", L, y);'''

def dedupe_footer(html: str) -> str:
    double = FOOTER + "\n" + FOOTER
    n = 0
    while double in html:
        html = html.replace(double, FOOTER, 1)
        n += 1
    if n:
        print("epts footer deduped", n)
    # leftover footer glued after NEW_DRAW tel line
    glued = FOOTER.rstrip() + "\n" + FOOTER
    while glued in html:
        html = html.replace(glued, FOOTER, 1)
        print("epts footer glued deduped")
    return html



HELPERS_JS = r"""    async function eptsDeflate(u8){
      const cs=new CompressionStream("deflate");
      const buf=await new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer();
      return new Uint8Array(buf);
    }
    function eptsFlateToPdf(rgbz, w, h){
      const pageW=595, pageH=842;
      const encoder=new TextEncoder();
      const objects=[];
      const addObj=(bodyBytes)=>{ objects.push(bodyBytes); return objects.length; };
      const cat=addObj(encoder.encode("<< /Type /Catalog /Pages 2 0 R >>"));
      const pages=addObj(encoder.encode("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
      const page=addObj(encoder.encode("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pageW+" "+pageH+"] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>"));
      const content="q "+pageW+" 0 0 "+pageH+" 0 0 cm /Im0 Do Q\n";
      const contentBytes=encoder.encode(content);
      const h1=encoder.encode("<< /Length "+contentBytes.length+" >>\nstream\n");
      const t1=encoder.encode("\nendstream");
      const stream1=new Uint8Array(h1.length+contentBytes.length+t1.length);
      stream1.set(h1,0); stream1.set(contentBytes,h1.length); stream1.set(t1,h1.length+contentBytes.length);
      const cont=addObj(stream1);
      const imgHead=encoder.encode("<< /Type /XObject /Subtype /Image /Width "+w+" /Height "+h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length "+rgbz.length+" >>\nstream\n");
      const imgTail=encoder.encode("\nendstream");
      const imgBody=new Uint8Array(imgHead.length+rgbz.length+imgTail.length);
      imgBody.set(imgHead,0); imgBody.set(rgbz,imgHead.length); imgBody.set(imgTail,imgHead.length+rgbz.length);
      const img=addObj(imgBody);
      void cat; void pages; void page; void cont; void img;
      const header=encoder.encode("%PDF-1.4\n");
      const parts=[header];
      let offset=header.length;
      const xref=[0];
      objects.forEach((body,i)=>{
        xref.push(offset);
        const o=encoder.encode((i+1)+" 0 obj\n");
        const e=encoder.encode("\nendobj\n");
        parts.push(o, body, e);
        offset+=o.length+body.length+e.length;
      });
      const xrefStart=offset;
      let xrefStr="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
      xref.slice(1).forEach(off=>{ xrefStr+=String(off).padStart(10,"0")+" 00000 n \n"; });
      xrefStr+="trailer << /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+xrefStart+"\n%%EOF";
      parts.push(encoder.encode(xrefStr));
      let total=0; parts.forEach(p=>total+=p.length);
      const out=new Uint8Array(total);
      let p=0; parts.forEach(b=>{ out.set(b,p); p+=b.length; });
      return out;
    }
    async function eptsCanvasToPdfBytes(canvas){
      const w=canvas.width, h=canvas.height;
      const data=canvas.getContext("2d").getImageData(0,0,w,h).data;
      const rgb=new Uint8Array(w*h*3);
      for(let i=0,j=0;i<data.length;i+=4){ rgb[j++]=data[i]; rgb[j++]=data[i+1]; rgb[j++]=data[i+2]; }
      try{
        if(typeof CompressionStream!=="function") throw new Error("no CompressionStream");
        const flate=await eptsDeflate(rgb);
        return eptsFlateToPdf(flate,w,h);
      }catch(err){
        const dataUrl=canvas.toDataURL("image/jpeg",0.95);
        const bin=atob(dataUrl.split(",")[1]);
        const jpeg=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++) jpeg[i]=bin.charCodeAt(i);
        return eptsJpegToPdf(jpeg,w,h);
      }
    }
    """

def pin_stamp_sign(html: str) -> str:
    """Печать «ЭКСПЕРТ АВТО САМАРА» + росчерк из исходных пикселей в масштабе v3; PDF lossless/0.95."""
    # Только блок письма, не offerJpeg (там запятая после jpeg).
    for q in ("0.86", "0.94", "0.95"):
        old = (
            f'      const dataUrl=canvas.toDataURL("image/jpeg",{q});\n'
            '      const bin=atob(dataUrl.split(",")[1]);\n'
            '      const jpeg=new Uint8Array(bin.length);\n'
            '      for(let i=0;i<bin.length;i++) jpeg[i]=bin.charCodeAt(i);\n'
            '      const pdf=eptsJpegToPdf(jpeg, canvas.width, canvas.height);'
        )
        new = (
            '      const pdf=await eptsCanvasToPdfBytes(canvas);\n'
            '      const dataUrl=canvas.toDataURL("image/png");'
        )
        if old in html:
            html = html.replace(old, new, 1)
            print("epts letter pdf lossless")
    if "function eptsCanvasToPdfBytes" not in html and "async function eptsBuildPdf" in html:
        html = html.replace("async function eptsBuildPdf", HELPERS_JS + "async function eptsBuildPdf", 1)
        print("epts injected canvas-to-pdf helpers")
    vip = """      const stampBox=eptsInkBox(eptsStamp);
      const gap=36;
      // Картинка из письма: печать + росчерк в исходном разрешении, только уменьшение.
      const maxSide=200;
      let dw=0, dh=0;
      if(eptsStamp && stampBox){
        const scale=Math.min(1, maxSide/Math.max(stampBox.w, stampBox.h));
        dw=Math.round(stampBox.w*scale);
        dh=Math.round(stampBox.h*scale);
        const dx=Math.round(L+nameW+gap);
        const dy=Math.round(signY+18-dh*0.42);
        ctx.save();
        ctx.imageSmoothingEnabled=true;
        ctx.imageSmoothingQuality="high";
        ctx.globalAlpha=0.97;
        ctx.drawImage(eptsStamp, stampBox.x, stampBox.y, stampBox.w, stampBox.h, dx, dy, dw, dh);
        ctx.restore();
      }
      y=signY+Math.max(120, Math.round(dh*0.58)+56);"""
    v5 = """      if(eptsSign && signBox){
        const sw=signBox.w, sh=signBox.h;
        const sx=originX+6;
        const sy=Math.round(dy+dh*0.10-sh*0.12);
        ctx.save();
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(eptsSign, signBox.x, signBox.y, signBox.w, signBox.h, sx, sy, sw, sh);
        ctx.restore();
      }"""
    v6 = """      if(eptsSign && signBox){
        // Росчерк: исходные пиксели, не крупнее чем в v3 (шкала 200/380), без апскейла.
        const v3Max=Math.round(136*(200/380));
        const scale=Math.min(1, v3Max/Math.max(signBox.w, signBox.h));
        const sw=Math.round(signBox.w*scale);
        const sh=Math.round(signBox.h*scale);
        const sx=originX+Math.max(0, dw-sw)+10;
        const sy=dy+6;
        ctx.save();
        ctx.imageSmoothingEnabled=!(scale===1);
        if(scale<1) ctx.imageSmoothingQuality="high";
        ctx.drawImage(eptsSign, signBox.x, signBox.y, signBox.w, signBox.h, sx, sy, sw, sh);
        ctx.restore();
      }"""
    expert_tail = """      const stampBox=eptsInkBox(eptsStamp);
      const signBox=eptsInkBox(eptsSign);
      const gap=36;
      const maxSide=200;
      const originX=Math.round(L+nameW+gap);
      let dw=0, dh=0, dx=originX, dy=signY;
      if(eptsStamp && stampBox){
        const scale=Math.min(1, maxSide/Math.max(stampBox.w, stampBox.h));
        dw=Math.round(stampBox.w*scale);
        dh=Math.round(stampBox.h*scale);
        dy=Math.round(signY+18-dh*0.42);
        ctx.save();
        ctx.imageSmoothingEnabled=scale<1;
        ctx.imageSmoothingQuality="high";
        ctx.globalAlpha=0.97;
        ctx.drawImage(eptsStamp, stampBox.x, stampBox.y, stampBox.w, stampBox.h, dx, dy, dw, dh);
        ctx.restore();
      }
""" + v6 + """
      y=signY+Math.max(120, Math.round(dh*0.58)+56);"""
    if vip in html:
        html = html.replace(vip, expert_tail, 1)
        print("epts expert stamp + v3-scale original-ink sign")
    if v5 in html:
        html = html.replace(v5, v6, 1)
        print("epts v5 sign draw -> v6 v3-scale")
    return html

def pin_car_gap(html: str) -> str:
    # Одна пустая строка (36px) над первой и под последней строкой с а/м.
    org_old = """      y+=8;
      ctx.font="700 28px Tinos, 'Times New Roman', Times, serif";
      const carLines=(draft.cars&&draft.cars.length>1)?draft.cars.map(c=>c.carLine):[draft.carLine];
      if(carLines.length<2){
        ctx.fillText(draft.carLine, L, y); y+=44;
      }else{
        carLines.forEach(line=>{
          eptsWrap(ctx, line, maxW).forEach(ln=>{ ctx.fillText(ln, L, y); y+=36; });
          y+=8;
        });
      }
      ctx.font="400 28px Tinos, 'Times New Roman', Times, serif";"""
    org_new = """      y+=36;
      ctx.font="700 28px Tinos, 'Times New Roman', Times, serif";
      const carLines=(draft.cars&&draft.cars.length>1)?draft.cars.map(c=>c.carLine):[draft.carLine];
      if(carLines.length<2){
        ctx.fillText(draft.carLine, L, y); y+=36;
      }else{
        carLines.forEach((line,i)=>{
          eptsWrap(ctx, line, maxW).forEach(ln=>{ ctx.fillText(ln, L, y); y+=36; });
          if(i<carLines.length-1) y+=8;
        });
      }
      y+=36;
      ctx.font="400 28px Tinos, 'Times New Roman', Times, serif";"""
    canon_old = """      y+=8;
      ctx.font="700 28px Tinos, 'Times New Roman', Times, serif";
      ctx.fillText(draft.carLine, L, y); y+=44;
      ctx.font="400 28px Tinos, 'Times New Roman', Times, serif";"""
    canon_new = """      y+=36;
      ctx.font="700 28px Tinos, 'Times New Roman', Times, serif";
      ctx.fillText(draft.carLine, L, y); y+=36;
      y+=36;
      ctx.font="400 28px Tinos, 'Times New Roman', Times, serif";"""
    if org_old in html:
        html = html.replace(org_old, org_new, 1)
        print("epts car gap")
    elif canon_old in html:
        html = html.replace(canon_old, canon_new, 1)
        print("epts car gap (single)")
    return html

def pin_signer(html: str) -> str:
    # Подписант — «Директор Полева О. А.»; исполнитель остаётся Леонтьев.
    html = html.replace("Директор О. А. Полева", "Директор Полева О. А.")
    for old in (
        'ctx.fillText("Леонтьев А. А. __________", L, signY);',
        'ctx.fillText("Полева О. А. __________", L, signY);',
        'ctx.fillText("Директор О. А. Полева", L, signY);',
    ):
        html = html.replace(old, 'ctx.fillText("Директор Полева О. А.", L, signY);')
    html = html.replace(
        'Печать и подпись Леонтьева уже в бланке',
        'Печать и подпись Полевой уже в бланке',
    )
    return html

def fix_stamp(html: str) -> str:
    if "function eptsInkBox" not in html and "function eptsDrawLetter" in html:
        html = html.replace("    function eptsDrawLetter(canvas, draft){", INK_HELPER, 1)
        print("epts ink helper")
    if PAYTOP_DRAW in html:
        html = html.replace(PAYTOP_DRAW, NEW_DRAW, 1)
        print("epts stamp from payTop to signer line")
    if OLD_DRAW in html:
        html = html.replace(OLD_DRAW, NEW_DRAW, 1)
        print("epts stamp on signer line")
    elif "stampCX=L+nameW+78" in html:
        print("epts stamp already on signer line")
        html = html.replace(
            "y=signY+Math.max(72, stampSize/2+36);",
            "y=signY+Math.max(120, stampSize/2+64);",
            1,
        )
    else:
        print("epts stamp block not matched")
    html = dedupe_footer(html)
    return html

def patch_html(html: str) -> str:
    css = (ROOT / "epts.css").read_text() if (ROOT / "epts.css").exists() else ""
    js = (ROOT / "epts-fn.js").read_text() if (ROOT / "epts-fn.js").exists() else ""
    if css and '.hub-card[data-go="epts"]::before' not in html:
        needle = '.hub-card[data-go="docs"]::before{background-image:url("hub/docs.jpg?v=1");background-position:50% 50%;}'
        if needle in html:
            html = html.replace(needle, needle + "\n" + css, 1)
            print("epts css")
        elif "</style>" in html:
            html = html.replace("</style>", css + "\n</style>", 1)
            print("epts css via style")
    for font in (
        '@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Tinos:wght@400;700&display=swap");',
        '@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap");',
    ):
        if font in html:
            html = html.replace(font, "", 1)
            print("drop google fonts")
            break
    if '["epts","Э"' not in html:
        alt = '["docs","D","Документы","Прайсы, PDF и материалы моделей"]'
        if alt in html:
            html = html.replace(alt, alt + ',\n        ["epts","Э","Заказ ЭПТС","Гарантийное письмо: VIN, PDF и отправка"]', 1)
            print("hub card")
    old_map = "const map={login,hub,home,study,quiz:brief,play,rate,hist:rate,terms,calc,stock,docs};"
    new_map = "const map={login,hub,home,study,quiz:brief,play,rate,hist:rate,terms,calc,stock,docs,epts};"
    if old_map in html:
        html = html.replace(old_map, new_map, 1)
        print("render map")
    elif "docs,epts}" not in html and "stock,docs}" in html:
        html = html.replace("stock,docs}", "stock,docs,epts}", 1)
        print("render map loose")
    if 'epts:"ЭПТС"' not in html:
        old_nav = '      else items=[["hub","Кабинет"],["home","Аттестация"]];'
        new_nav = """      else {
        items=[["hub","Кабинет"],["home","Аттестация"]];
        const extra={terms:"Условия",calc:"Калькулятор",stock:"Склад",docs:"Документы",epts:"ЭПТС"};
        if(extra[active]) items.push([active, extra[active]]);
      }"""
        if old_nav in html:
            html = html.replace(old_nav, new_nav, 1)
            print("nav")
    if "function epts()" not in html and js:
        marker = "    function login(){"
        if marker in html:
            html = html.replace(marker, js + "    function login(){", 1)
            print("epts fn")
        elif "    function docs(){" in html:
            html = html.replace("    function docs(){", js + "    function docs(){", 1)
            print("epts fn before docs")
    if "typeof eptsBind" not in html:
        key = 'if(uhi) uhi.onclick=()=>tryUnlock((document.getElementById("pin")||{}).value);'
        if key in html:
            html = html.replace(key, key + '\n      if(typeof eptsBind==="function") eptsBind();', 1)
            print("bind")
    html = fix_stamp(html)
    html = pin_signer(html)
    html = pin_car_gap(html)
    html = pin_stamp_sign(html)
    return html

def main():
    SITE.mkdir(parents=True, exist_ok=True)
    copy_if("hub/epts.jpg")
    copy_if("epts/stamp.jpg")
    copy_if("epts/sign.jpg")
    copy_if("epts/stamp.png")
    copy_if("epts/sign.png")
    html_path = SITE / "index.html"
    if not html_path.exists():
        print("no _site/index.html")
        return
    html = html_path.read_text()
    new = patch_html(html)
    if new != html:
        html_path.write_text(new)
        print("patched", html_path.stat().st_size)
    else:
        print("html unchanged has_epts", "function epts()" in html)

if __name__ == "__main__":
    main()
