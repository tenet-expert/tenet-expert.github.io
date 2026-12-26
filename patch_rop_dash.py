#!/usr/bin/env python3
"""Копия сайта в стиле дашборда, только для РОП.

Основной index.html не перестилизовывается: добавляется лишь вход «Дашборд»
для isRop(), который открывает /v63/. Сама копия собирается из уже пропатченного
index.html после синхронизации торговых условий, поэтому берёт те же разделы и
те же данные. patch_terms_sync.py этот шаг не вызывает и v63/ не переписывает.
"""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
RAIL_OLD = '  ["hub", "home", "Кабинет", "", "Главное"],\n'
RAIL_NEW = '  ["hub", "home", "Кабинет", "", "Главное"],\n  ["ropdash", "chart", "Дашборд", "rop", "Главное"],\n'
HUB_OLD = '        ...(typeof isRop==="function"&&isRop()?[["issue","В","График выдач","Слоты оформителей — в общий график"]]:[]),'
HUB_NEW = (
    '        ...(typeof isRop==="function"&&isRop()?['
    '["ropdash","Д","Дашборд","Склад, воронка и план"],'
    '["issue","В","График выдач","Слоты оформителей — в общий график"]'
    ']:[]),'
)
ENTRY = '<script src="rop-entry.js?v=v63"></script><!--ROP-ENTRY-->'
DASH_CSS = '<link rel="stylesheet" href="rop-dash.css?v=rop3"><!--ROP-DASH-CSS-->'
DASH_JS = '<script src="rop-dash.js?v=rop2"></script><!--ROP-DASH-->'
HOOK = 'if(typeof ropDashView==="function") map.ropdash=ropDashView;'
HOOK_ANCHOR = 'if(typeof vydacha==="function") map.vydacha=vydacha;'
BOOT_OLD = "    try { render(); }"
BOOT_NEW = "    if (typeof ropDashInstall === \"function\") ropDashInstall();\n    try { render(); }"
EXTRA_OLD = 'issue:"Выдачи"'
EXTRA_NEW = 'issue:"Выдачи",ropdash:"Дашборд"'
NAV_OLD = '(active!=="issue" || (typeof isRop==="function" && isRop()))'
NAV_NEW = '(active!=="issue" || (typeof isRop==="function" && isRop())) && (active!=="ropdash" || (typeof isRop==="function" && isRop()))'


def add_entry(html: str) -> str:
    if RAIL_NEW not in html and RAIL_OLD in html:
        html = html.replace(RAIL_OLD, RAIL_NEW, 1)
    if '["ropdash","Д","Дашборд"' not in html and HUB_OLD in html:
        html = html.replace(HUB_OLD, HUB_NEW, 1)
    if "rop-entry.js" not in html and "</body>" in html:
        html = html.replace("</body>", ENTRY + "\n</body>", 1)
    return html


def make_copy(html: str) -> str:
    html = html.replace(ENTRY + "\n", "").replace(ENTRY, "")
    if '["ropdash","Д","Дашборд"' in html:
        html = html.replace(
            '["ropdash","Д","Дашборд","Копия сайта в стиле дашборда"]',
            '["ropdash","Д","Дашборд","Сводка склада, воронки и плана"]',
            1,
        )
    if RAIL_NEW not in html and RAIL_OLD in html:
        html = html.replace(RAIL_OLD, RAIL_NEW, 1)
    if 'ropdash:"Дашборд"' not in html and EXTRA_OLD in html:
        html = html.replace(EXTRA_OLD, EXTRA_NEW, 1)
    if 'active!=="ropdash"' not in html and NAV_OLD in html:
        html = html.replace(NAV_OLD, NAV_NEW, 1)
    if HOOK not in html and HOOK_ANCHOR in html:
        html = html.replace(HOOK_ANCHOR, HOOK_ANCHOR + " " + HOOK, 1)
    if "ropDashInstall" not in html and BOOT_OLD in html:
        html = html.replace(BOOT_OLD, BOOT_NEW, 1)
    if "rop-dash.js" not in html:
        anchor = "  <script>\n    const PRICE"
        if anchor in html:
            html = html.replace(anchor, "  " + DASH_JS + "\n" + anchor, 1)
        elif "</body>" in html:
            html = html.replace("</body>", DASH_JS + "\n</body>", 1)
    head_bits = (
        '<base href="../">\n'
        '<link rel="stylesheet" href="v63/style.css?v=v63"><!--V63-CSS-->\n'
        + DASH_CSS + "\n"
        '<script>document.documentElement.classList.add("v63-wait")</script>\n'
        '<script src="v63/gate.js?v=v63"></script><!--V63-GATE-->\n'
    )
    if "<!--V63-CSS-->" not in html:
        html = html.replace("<head>", "<head>\n" + head_bits, 1)
    if '<body class="v63">' not in html:
        html = html.replace("<body>", '<body class="v63">', 1)
    if "rop-dash.js" not in html and "</body>" in html:
        html = html.replace("</body>", DASH_JS + "\n</body>", 1)
    return html


def write_copy(src: Path, dest: Path):
    if not src.exists() or src.stat().st_size < 50000:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(make_copy(src.read_text(encoding="utf-8")), encoding="utf-8")
    print("rop-dash: wrote", dest, dest.stat().st_size)


def copy_assets(site: Path):
    if not site.is_dir():
        return
    (site / "v63").mkdir(parents=True, exist_ok=True)
    for name in ("rop-dash.js", "rop-dash.css", "rop-entry.js"):
        src = ROOT / name
        if src.exists():
            shutil.copyfile(src, site / name)
    dash = ROOT / "dash"
    if dash.is_dir():
        (site / "dash").mkdir(parents=True, exist_ok=True)
        for src in dash.iterdir():
            if src.is_file():
                shutil.copyfile(src, site / "dash" / src.name)
    for name in ("style.css", "gate.js"):
        src = ROOT / "v63" / name
        if src.exists():
            shutil.copyfile(src, site / "v63" / name)
    print("rop-dash: copied v63 assets")


def main():
    for p in (Path("index.html"), Path("_site/index.html")):
        if not p.exists() or p.stat().st_size < 50000:
            continue
        raw = p.read_text(encoding="utf-8")
        nxt = add_entry(raw)
        if nxt != raw:
            p.write_text(nxt, encoding="utf-8")
            print("rop-dash: entry", p)
        else:
            print("rop-dash: entry unchanged", p)
    # Копия всегда пересобирается из текущего основного index, не из старого снимка.
    write_copy(Path("index.html"), Path("v63/index.html"))
    if Path("_site/index.html").exists():
        write_copy(Path("_site/index.html"), Path("_site/v63/index.html"))
    elif Path("v63/index.html").exists() and Path("_site").is_dir():
        Path("_site/v63").mkdir(parents=True, exist_ok=True)
        shutil.copyfile(Path("v63/index.html"), Path("_site/v63/index.html"))
    copy_assets(Path("_site"))
    copy = Path("v63/index.html")
    if copy.exists():
        text = copy.read_text(encoding="utf-8")
        ok = all(s in text for s in ("<!--V63-GATE-->", "rop-dash.js", "SPEC_TODAY_CH", 'class="v63"'))
        print("rop-dash: copy", "ok" if ok else "INCOMPLETE")


if __name__ == "__main__":
    main()
