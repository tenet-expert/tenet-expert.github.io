#!/usr/bin/env python3
"""«Цены ТО» (view toprices): стоимость регламентного ТО TENET и CHERY.

Идемпотентно. Вызывается из конца patch_opsboard.py (он запускается из patch_issue.py при сборке Pages).
Код и данные — to-prices.js, вшивается отдельным <script> перед opsboard-скриптом (или перед <nav class="bot">).
Исходные файлы files/to/ копируются в _site/files/to/.
pt466u (16.12.2026): отдельного пункта «Цены ТО» больше нет — «ТО» стал подразделом
«Тюнинг и сервис» (раздел tune в index.html). Патч убирает прежний пункт из левого меню /
листа «Ещё» и карточку из кабинета, если они есть, и направляет view toprices (сохранённый
раздел, старые переходы) в подраздел «ТО» через tuneToRedirect.
"""
from pathlib import Path
import re
import shutil

ROOT = Path(__file__).resolve().parent
MARK = "/* TO-PRICES · «Цены ТО»"
NAV_ANCHOR = '<nav class="bot" id="navBot"></nav>'
OPS_MARK = "/* Ops · «Что нового за день»"
HOOK_OLD = 'if(typeof toPrices==="function") map.toprices=toPrices;'
HOOK = 'if(typeof tuneToRedirect==="function") map.toprices=tuneToRedirect; else if(typeof toPrices==="function") map.toprices=toPrices;'
RAIL_ANCHOR = '  ["tune", "wrench", "Тюнинг и резина", "", "Продажи"],\n'
RAIL_ITEM = '  ["toprices", "wrench", "Цены ТО", "", "Продажи"],\n'
HUB_ANCHOR = '["tune","Т","Тюнинг и резина","Допоборудование и зимняя резина"],'
HUB_ITEM = '\n        ["toprices","ТО","Цены ТО","Стоимость регламентного ТО TENET и CHERY"],'


def patch(html: str, js: str) -> str:
    block = "<script>\n" + js.strip() + "\n</script>\n  "
    at = html.find(MARK)
    if at >= 0:
        start = html.rfind("<script>", 0, at)
        end = html.find("</script>", at)
        if start >= 0 and end > at:
            html = html[:start] + "<script>\n" + js.strip() + "\n" + html[end:]
    else:
        ops_at = html.find(OPS_MARK)
        ops_start = html.rfind("<script>", 0, ops_at) if ops_at >= 0 else -1
        if ops_start >= 0:
            html = html[:ops_start] + block + html[ops_start:]
        elif NAV_ANCHOR in html:
            html = html.replace(NAV_ANCHOR, block + NAV_ANCHOR, 1)
        elif "</body>" in html:
            html = html.replace("</body>", block + "</body>", 1)
    if HOOK not in html:
        if HOOK_OLD in html:
            html = html.replace(HOOK_OLD, HOOK, 1)
        else:
            html = re.sub(r'(const map=\{login,[^}]*\};)', lambda m: m.group(1) + "\n        " + HOOK, html, count=1)
    # pt466u: убрать отдельный пункт «Цены ТО» из меню и карточку из кабинета
    html = html.replace("\n" + RAIL_ITEM, "\n", 1) if ("\n" + RAIL_ITEM) in html else html.replace(RAIL_ITEM, "", 1)
    html = html.replace(HUB_ITEM, "", 1)
    return html


def main():
    src = ROOT / "to-prices.js"
    if not src.exists():
        print("to-prices: no to-prices.js")
        return
    js = src.read_text(encoding="utf-8")
    for p in (Path("_site/index.html"), Path("index.html")):
        if not p.exists() or p.stat().st_size < 50000:
            continue
        raw = p.read_text(encoding="utf-8")
        nxt = patch(raw, js)
        ok = all(s in nxt for s in (MARK, HOOK, "function tuneToRedirect")) and RAIL_ITEM.strip() not in nxt and '["toprices","ТО","Цены ТО"' not in nxt
        if nxt != raw:
            p.write_text(nxt, encoding="utf-8")
        print("to-prices:", p, "ok" if ok else "INCOMPLETE", p.stat().st_size)
    site = Path("_site")
    files = ROOT / "files" / "to"
    if site.is_dir() and files.is_dir():
        dst = site / "files" / "to"
        dst.mkdir(parents=True, exist_ok=True)
        for f in files.iterdir():
            if f.is_file():
                shutil.copyfile(f, dst / f.name)
        print("to-prices: copied files/to/")


if __name__ == "__main__":
    main()
