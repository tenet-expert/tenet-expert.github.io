#!/usr/bin/env python3
"""Экспериментальный раздел «Дашборд» — только для сессии РОП.

Идемпотентно. Запускается в конце сборки Pages, после opsboard, чтобы пункт меню
не затёрся повторной вставкой opsboard.js. Данные раздела читаются в браузере
из stock.json, ops-config.json, changes.json и уже встроенного графика.
Этот шаг не трогает торговые условия и блок SPEC_TODAY_CH.
"""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
MARK_JS = "rop-dash.js"
MARK_CSS = "rop-dash.css"
RAIL_OLD = '  ["hub", "home", "Кабинет", "", "Главное"],\n'
RAIL_NEW = '  ["hub", "home", "Кабинет", "", "Главное"],\n  ["ropdash", "chart", "Дашборд", "rop", "Главное"],\n'
HUB_OLD = '        ...(typeof isRop==="function"&&isRop()?[["issue","В","График выдач","Слоты оформителей — в общий график"]]:[]),'
HUB_NEW = (
    '        ...(typeof isRop==="function"&&isRop()?['
    '["ropdash","Д","Дашборд","Эксперимент: склад, воронка и план"],'
    '["issue","В","График выдач","Слоты оформителей — в общий график"]'
    ']:[]),'
)
EXTRA_OLD = 'issue:"Выдачи"'
EXTRA_NEW = 'issue:"Выдачи",ropdash:"Дашборд"'
NAV_OLD = '(active!=="issue" || (typeof isRop==="function" && isRop()))'
NAV_NEW = '(active!=="issue" || (typeof isRop==="function" && isRop())) && (active!=="ropdash" || (typeof isRop==="function" && isRop()))'
HOOK = 'if(typeof ropDashView==="function") map.ropdash=ropDashView;'
HOOK_ANCHOR = 'if(typeof vydacha==="function") map.vydacha=vydacha;'
BOOT_OLD = "    try { render(); }"
BOOT_NEW = "    if (typeof ropDashInstall === \"function\") ropDashInstall();\n    try { render(); }"
SCRIPT = '<script src="rop-dash.js?v=rop2"></script><!--ROP-DASH-->'
CSS = '<link rel="stylesheet" href="rop-dash.css?v=rop3"><!--ROP-DASH-CSS-->'


def patch(html: str) -> str:
    if MARK_CSS not in html and "<!--DESIGN-CSS-->" in html:
        html = html.replace("<!--DESIGN-CSS-->", "<!--DESIGN-CSS-->\n" + CSS, 1)
    elif MARK_CSS not in html and "</head>" in html:
        html = html.replace("</head>", CSS + "\n</head>", 1)
    if RAIL_NEW not in html and RAIL_OLD in html:
        html = html.replace(RAIL_OLD, RAIL_NEW, 1)
    if '["ropdash","Д","Дашборд"' not in html and HUB_OLD in html:
        html = html.replace(HUB_OLD, HUB_NEW, 1)
    if 'ropdash:"Дашборд"' not in html and EXTRA_OLD in html:
        html = html.replace(EXTRA_OLD, EXTRA_NEW, 1)
    if 'active!=="ropdash"' not in html and NAV_OLD in html:
        html = html.replace(NAV_OLD, NAV_NEW, 1)
    if HOOK not in html and HOOK_ANCHOR in html:
        html = html.replace(HOOK_ANCHOR, HOOK_ANCHOR + " " + HOOK, 1)
    if "ropDashInstall" not in html and BOOT_OLD in html:
        html = html.replace(BOOT_OLD, BOOT_NEW, 1)
    if MARK_JS not in html:
        anchor = "  <script>\n    const PRICE"
        if anchor in html:
            html = html.replace(anchor, "  " + SCRIPT + "\n" + anchor, 1)
        elif "</body>" in html:
            html = html.replace("</body>", SCRIPT + "\n</body>", 1)
    return html


def copy_assets():
    site = Path("_site")
    if not site.is_dir():
        return
    for name in ("rop-dash.js", "rop-dash.css"):
        src = ROOT / name
        if src.exists():
            shutil.copyfile(src, site / name)
            print("rop-dash: copied", name)


def main():
    done = 0
    for p in (Path("index.html"), Path("_site/index.html")):
        if not p.exists() or p.stat().st_size < 50000:
            continue
        raw = p.read_text(encoding="utf-8")
        nxt = patch(raw)
        ok = all(s in nxt for s in (MARK_JS, MARK_CSS, '["ropdash"', HOOK, "ropDashInstall"))
        if nxt != raw:
            p.write_text(nxt, encoding="utf-8")
            print("rop-dash:", p, "patched", "ok" if ok else "INCOMPLETE")
            done += 1
        else:
            print("rop-dash:", p, "unchanged", "ok" if ok else "INCOMPLETE")
    copy_assets()
    if not done:
        print("rop-dash: no html rewritten")


if __name__ == "__main__":
    main()
