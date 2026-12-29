#!/usr/bin/env python3
"""«Что нового за день» (view news), «Воронка менеджера» (funnel), «Мой бонус» (bonus).

Идемпотентно. Запускается из конца patch_issue.py (pages.yml этим токеном не правится).
Код — opsboard.js, вшивается отдельным <script> ПЕРЕД <nav class="bot"> (как patch_vydacha.py).
Данные рядом с index.html: changes.json (scripts/build_changes.py), ops-config.json, ops-appraisals.json —
читаются в рантайме; здесь они копируются в _site.
"""
from pathlib import Path
import re
import shutil

ROOT = Path(__file__).resolve().parent
MARK = "/* Ops · «Что нового»"
NAV_ANCHOR = '<nav class="bot" id="navBot"></nav>'
DATA = ("changes.json", "ops-config.json", "ops-appraisals.json")
EXTRA = 'news:"Что нового",funnel:"Воронка",bonus:"Мой бонус"'
HOOK = ('if(typeof opsViewNews==="function") map.news=opsViewNews;'
        ' if(typeof opsViewFunnel==="function") map.funnel=opsViewFunnel;'
        ' if(typeof opsViewBonus==="function") map.bonus=opsViewBonus;')

CARDS_COMBINED = re.compile(
    r'\.\.\.\(typeof canSeeBeta==="function"&&canSeeBeta\(\)\?\[\s*'
    r'\["funnel","В","Воронка менеджера","[^"]*"\],\s*'
    r'\["bonus","Б","Мой бонус","[^"]*"\]\s*'
    r'\]:\[\]\),',
    re.MULTILINE,
)


def hub_cards_split(indent: str) -> str:
    i = indent
    return (
        '...(typeof canSeeBeta==="function"&&canSeeBeta()?[\n'
        f'{i}  ["funnel","В","Воронка менеджера","Конверсии, слабое звено и клиенты без движения"]\n'
        f'{i}]:[]),\n'
        f'{i}...(typeof opsBonusVisible==="function"&&opsBonusVisible()?[\n'
        f'{i}  ["bonus","Б","Мой бонус","Ступени: сколько осталось до следующей"]\n'
        f'{i}]:[]),'
    )


def patch_hub_cards(html: str) -> str:
    m = CARDS_COMBINED.search(html)
    if m:
        line = html.rfind("\n", 0, m.start()) + 1
        indent = re.match(r"[ \t]*", html[line:m.start()]).group(0)
        return html[:m.start()] + hub_cards_split(indent) + html[m.end():]
    if 'opsBonusVisible()?' in html and '["bonus","Б","Мой бонус"' in html:
        return html
    if 'canSeeBeta()?[' not in html:
        html = re.sub(
            r'(\n(\s*)\["board","L","Leaderboard","[^"]*"\],)',
            lambda x: x.group(1) + "\n" + hub_cards_split(x.group(2)),
            html,
            count=1,
        )
    return html


def patch(html: str, js: str) -> str:
    at = html.find(MARK)
    if at >= 0:
        end = html.find("</script>", at)
        if end > at:
            html = html[:at] + js.strip() + "\n" + html[end:]
    elif NAV_ANCHOR in html:
        html = html.replace(NAV_ANCHOR, "<script>\n" + js.strip() + "\n</script>\n  " + NAV_ANCHOR, 1)
    elif "</body>" in html:
        html = html.replace("</body>", "<script>\n" + js.strip() + "\n</script>\n</body>", 1)
    if EXTRA not in html:
        html = re.sub(r'(const extra=\{[^}]*?)(\})', lambda m: m.group(1) + "," + EXTRA + m.group(2), html, count=1)
    if HOOK not in html:
        html = re.sub(r'(const map=\{login,[^}]*\};)', lambda m: m.group(1) + "\n        " + HOOK, html, count=1)
    html = patch_hub_cards(html)
    # NEWS больше не карточка-раздел: превью сверху кабинета (opsboard.js)
    html = re.sub(r'\n[ \t]*\["news","Н","Что нового","[^"]*"\],', "", html)
    return html


def main():
    js = (ROOT / "opsboard.js").read_text(encoding="utf-8")
    for p in (Path("_site/index.html"), Path("index.html")):
        if not p.exists() or p.stat().st_size < 50000:
            continue
        raw = p.read_text(encoding="utf-8")
        nxt = patch(raw, js)
        ok = all(s in nxt for s in (MARK, EXTRA, "map.news=opsViewNews", 'canSeeBeta()?[', 'opsBonusVisible()?[', '["funnel","В"'))
        if nxt != raw:
            p.write_text(nxt, encoding="utf-8")
        print("opsboard:", p, "ok" if ok else "INCOMPLETE", p.stat().st_size)
    site = Path("_site")
    if site.is_dir():
        for n in DATA:
            if (ROOT / n).exists():
                shutil.copyfile(ROOT / n, site / n)
                print("opsboard: copied", n)
    # PDF-отчёты воронки (reports/funnel/...) — копируем в _site с сохранением структуры.
    rep = ROOT / "reports"
    if rep.is_dir() and site.is_dir():
        for src in rep.rglob("*"):
            if src.is_file():
                dst = site / src.relative_to(ROOT)
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(src, dst)
        print("opsboard: copied reports/")


if __name__ == "__main__":
    main()
    # «Цены ТО» (patch_to_prices.py): новый раздел, запускается после opsboard, чтобы пункт меню не затёрся.
    try:
        import runpy as _to_rp
        if (ROOT / "patch_to_prices.py").exists():
            _to_rp.run_path(str(ROOT / "patch_to_prices.py"), run_name="__main__")
    except Exception as _to_e:
        print("to-prices: skipped:", _to_e)