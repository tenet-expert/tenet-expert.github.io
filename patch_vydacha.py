#!/usr/bin/env python3
"""Раздел «Чек-лист выдачи» (view "vydacha") — бланк выдачи нового автомобиля.

Идемпотентно. Запускается из конца patch_issue.py (pages.yml этим токеном не правится).
Код живёт в vydacha.js и вшивается отдельным <script> ПЕРЕД <nav class="bot">,
вне зоны function duty() … gibddSplitFio( (её переписывает patch_duty_vert.py).
Не путать с view "issue" («Выдачи» = график слотов выдач для РОП).
"""
from pathlib import Path
import re
import shutil

ROOT = Path(__file__).resolve().parent
MARK = "/* Чек-лист выдачи · бланк"
NAV_ANCHOR = '<nav class="bot" id="navBot"></nav>'
CARD = '["vydacha","ЧВ","Чек-лист выдачи","Выдача нового автомобиля: TENET и TENET+"],'


def patch(html: str, js: str) -> str:
    # 1. JS-блок (обновляется свежим vydacha.js при каждой сборке)
    at = html.find(MARK)
    if at >= 0:
        end = html.find("</script>", at)
        if end > at:
            html = html[:at] + js.strip() + "\n" + html[end:]
    elif NAV_ANCHOR in html:
        html = html.replace(NAV_ANCHOR, "<script>\n" + js.strip() + "\n</script>\n  " + NAV_ANCHOR, 1)
    elif "</body>" in html:
        html = html.replace("</body>", "<script>\n" + js.strip() + "\n</script>\n</body>", 1)
    # 2. пункт в верхнем/нижнем меню (как у чек-листа дежурного — показывается, когда раздел открыт)
    if 'vydacha:"Чек-лист выдачи"' not in html:
        html = re.sub(r'(const extra=\{[^}]*?duty:"Чек-лист")', r'\1,vydacha:"Чек-лист выдачи"', html, count=1)
    # 3. роутинг: map.vydacha после объявления map
    if not re.search(r"const map=\{login,[^}]*\};\s*if\(typeof vydacha===\"function\"\) map\.vydacha=vydacha;", html):
        html = re.sub(
            r'(const map=\{login,[^}]*\};)',
            r'\1\n        if(typeof vydacha==="function") map.vydacha=vydacha;',
            html, count=1,
        )
    # 4. карточка в Кабинете сразу после «Чек-лист дежурного»
    if '["vydacha",' not in html:
        html = re.sub(
            r'(\n(\s*)\["duty","Ч","Чек-лист дежурного","[^"]*"\],)',
            lambda m: m.group(1) + "\n" + m.group(2) + CARD,
            html, count=1,
        )
    return html


def main():
    js = (ROOT / "vydacha.js").read_text(encoding="utf-8")
    for p in (Path("_site/index.html"), Path("index.html")):
        if not p.exists() or p.stat().st_size < 50000:
            continue
        raw = p.read_text(encoding="utf-8")
        nxt = patch(raw, js)
        ok = all(s in nxt for s in (MARK, 'vydacha:"Чек-лист выдачи"', "map.vydacha=vydacha", '["vydacha",'))
        if nxt != raw:
            p.write_text(nxt, encoding="utf-8")
        print("vydacha:", p, "ok" if ok else "INCOMPLETE", p.stat().st_size)
    src = ROOT / "brand"
    if src.is_dir() and Path("_site").is_dir():
        dst = Path("_site/brand")
        dst.mkdir(parents=True, exist_ok=True)
        for f in src.iterdir():
            if f.is_file():
                shutil.copy2(f, dst / f.name)
        print("vydacha: brand ->", dst)


if __name__ == "__main__":
    main()
