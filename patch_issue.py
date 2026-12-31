#!/usr/bin/env python3
"""Раздел «График выдач» — только для сессии РОП."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MARKER = "/* График выдач"

LOGIN_OLD = """        const baked=await bakedPin(sn);
        if(pinEq(pinRaw, baked)){
          state.surname=sn; state.display=v.replace(/\\s+/g," "); state.authed=true; save();"""

LOGIN_NEW = """        if(pinEq(pinRaw, PIN)){
          state.surname=sn||"роп"; state.display=v.replace(/\\s+/g," "); state.authed=true; state.rop=true; save();
          view="hub"; state.section="hub"; render();
          return;
        }
        const baked=await bakedPin(sn);
        if(pinEq(pinRaw, baked)){
          state.surname=sn; state.display=v.replace(/\\s+/g," "); state.authed=true; state.rop=false; save();"""

CLOUD_OLD = """        state.surname=sn; state.display=v.replace(/\\s+/g," "); state.authed=true; save();
        if(userRun()){ resumeExam(userRun()); return; }
        view="hub"; state.section="hub"; render();
      };"""

CLOUD_NEW = """        state.surname=sn; state.display=v.replace(/\\s+/g," "); state.authed=true; state.rop=false; save();
        if(userRun()){ resumeExam(userRun()); return; }
        view="hub"; state.section="hub"; render();
      };"""

LOGOUT_OLD = 'state.surname=""; state.display=""; state.authed=false; save();'
LOGOUT_NEW = 'state.surname=""; state.display=""; state.authed=false; state.rop=false; save();'

SCHED_CARD = '        ["sched","Гр","График сотрудников","Октябрь: смены, дежурства, собрание"],'
SCHED_CARD_NEW = """        ...(typeof isRop==="function"&&isRop()?[["issue","В","График выдач","Слоты оформителей — в общий график"]]:[]),
        ["sched","Гр","График сотрудников","Октябрь: смены, дежурства, собрание"],"""


def refresh_blocks(html: str, css: str, js: str) -> str:
    """Подменяет уже вшитые CSS и JS графика выдач свежими issue.css / issue.js."""
    css_at = html.find("/* График выдач */")
    hub = html.find(".hub-grid{", css_at if css_at >= 0 else 0)
    if css_at >= 0 and hub > css_at:
        html = html[:css_at] + css.strip() + "\n\n" + html[hub:]
    js_at = html.find("/* График выдач · читает")
    if js_at >= 0:
        js_end = html.find("</script>", js_at)
        if js_end > js_at:
            html = html[:js_at] + js.strip() + "\n" + html[js_end:]
    return html


def patch(html: str, css: str, js: str) -> str:
    if "state.rop=true" not in html and LOGIN_OLD in html:
        html = html.replace(LOGIN_OLD, LOGIN_NEW, 1)
    if "state.rop=false; save();\n        if(userRun())" not in html and CLOUD_OLD in html:
        html = html.replace(CLOUD_OLD, CLOUD_NEW, 1)
    if "state.rop=false; save(); view=\"login\"" not in html and LOGOUT_OLD in html:
        html = html.replace(LOGOUT_OLD, LOGOUT_NEW, 1)
    if "sched,issue}" not in html and "senior,sched}" in html:
        html = html.replace("senior,sched}", "senior,sched,issue}", 1)
    elif "offer,sched,issue}" not in html and "offer,sched}" in html:
        html = html.replace("offer,sched}", "offer,sched,issue}", 1)
    elif ",issue}" not in html and "offer,tune,senior}" in html:
        html = html.replace("offer,tune,senior}", "offer,tune,senior,issue}", 1)
    if 'issue:"Выдачи"' not in html:
        if 'sched:"График"' in html:
            html = html.replace('sched:"График"', 'sched:"График",issue:"Выдачи"', 1)
        elif 'boardrep:"Отчёт"};' in html:
            html = html.replace('boardrep:"Отчёт"};', 'boardrep:"Отчёт",issue:"Выдачи"};', 1)
        html = html.replace(
            "if(extra[active]) items.push([active, extra[active]]);",
            'if(extra[active] && (active!=="issue" || (typeof isRop==="function" && isRop()))) items.push([active, extra[active]]);',
            1,
        )
    if 'data-go="issue"' not in html and SCHED_CARD in html:
        html = html.replace(SCHED_CARD, SCHED_CARD_NEW, 1)
    if ".issue-page" not in html and "</style>" in html:
        html = html.replace("</style>", "\n" + css + "\n</style>", 1)
    if "function isRop()" not in html:
        anchor = '<nav class="bot" id="navBot"></nav>\n  <script>'
        block = (
            '<nav class="bot" id="navBot"></nav>\n  <script>\n'
            + js.strip()
            + "\n  </script>\n  <script>"
        )
        if anchor in html:
            html = html.replace(anchor, block, 1)
        elif "</body>" in html:
            html = html.replace("</body>", "<script>\n" + js.strip() + "\n</script>\n</body>", 1)
    html = refresh_blocks(html, css, js)
    return html


def main():
    css = (ROOT / "issue.css").read_text(encoding="utf-8")
    js = (ROOT / "issue.js").read_text(encoding="utf-8")
    done = 0
    for p in (Path("_site/index.html"), Path("index.html")):
        if not p.exists() or p.stat().st_size < 50000:
            continue
        raw = p.read_text(encoding="utf-8")
        nxt = patch(raw, css, js)
        if nxt != raw:
            p.write_text(nxt, encoding="utf-8")
            print("patched", p, p.stat().st_size)
            done += 1
        else:
            print("unchanged", p)
    if not done:
        print("issue patch: nothing to write")


if __name__ == "__main__":
    main()
    # «Спец инвойс» по цене закупки LS: patch_issue.py — последний шаг сборки (после
    # patch_stock_src / patch_fleet_dcti), токен без scope workflow не может править pages.yml.
    try:
        import runpy
        from pathlib import Path as _P
        if _P("patch_spec_invoice.py").exists():
            runpy.run_path("patch_spec_invoice.py", run_name="__main__")
    except BaseException as e:  # never fail the Pages build because of the label
        print("spec-invoice: skipped:", e)
    # КМ — фиксы (A с ТИ / B без ТИ) и T7 Prime 2WD без кредитной скидки 50/30 (27.10.2026).
    try:
        import runpy
        from pathlib import Path as _P
        if _P("patch_km_fix.py").exists():
            runpy.run_path("patch_km_fix.py", run_name="__main__")
    except BaseException as e:  # never fail the Pages build because of this step
        print("km-fix: skipped:", e)
    # «Фото для Авито» в чек-листе дежурного. duty() подменяется patch_duty_vert,
    # а pages.yml этим токеном не правится — шаг живёт здесь, в конце сборки.
    # Список читается в рантайме из photos-needed.json (утренний пуш заменяет файл).
    try:
        import runpy
        from pathlib import Path as _P
        if _P("patch_avito_photos.py").exists():
            runpy.run_path("patch_avito_photos.py", run_name="__main__")
    except BaseException as e:  # never fail the Pages build because of this step
        print("avito-photos: skipped:", e)
    # Кнопка «Фото» в карточках склада (photo-links.json читается в рантайме).
    try:
        import runpy
        from pathlib import Path as _P
        if _P("patch_photo_links.py").exists():
            runpy.run_path("patch_photo_links.py", run_name="__main__")
    except BaseException as e:
        print("photo-links: skipped:", e)
    # Прайсы с официальных сайтов: DOCS + блоки в docs/*-price.html (patch_prices.py).
    try:
        import runpy
        from pathlib import Path as _P
        if _P("patch_prices.py").exists():
            runpy.run_path("patch_prices.py", run_name="__main__")
    except BaseException as e:
        print("prices: skipped:", e)
    # Флит-КП: вкладка «КП Флит» + флит-PDF + T4L «Технологии и мультимедиа» (patch_fleet_kp.py).
    try:
        import runpy
        from pathlib import Path as _P
        if _P("patch_fleet_kp.py").exists():
            runpy.run_path("patch_fleet_kp.py", run_name="__main__")
    except BaseException as e:
        print("fleet-kp: skipped:", e)
    # «Чек-лист выдачи» (view vydacha): vydacha.js + логотипы brand/ (patch_vydacha.py).
    try:
        import runpy
        from pathlib import Path as _P
        if _P("patch_vydacha.py").exists():
            runpy.run_path("patch_vydacha.py", run_name="__main__")
    except BaseException as e:
        print("vydacha: skipped:", e)
    # «Что нового» / «Воронка менеджера» / «Мой бонус» (patch_opsboard.py + opsboard.js; данные — changes.json, ops-config.json, ops-appraisals.json).
    try:
        import runpy
        from pathlib import Path as _P
        if _P("patch_opsboard.py").exists():
            runpy.run_path("patch_opsboard.py", run_name="__main__")
    except BaseException as e:
        print("opsboard: skipped:", e)
    # 01.2027: TERMS_INV после всех шагов сборки (pin_spec_today и др. не должны откатить спец).
    try:
        from pathlib import Path as _P
        import patch_km_fix as _km

        pinners = []
        if hasattr(_km, "pin_jan2027_terms_inv"):
            pinners.append(_km.pin_jan2027_terms_inv)
        if hasattr(_km, "pin_jan2027_rrc_visible"):
            pinners.append(_km.pin_jan2027_rrc_visible)
        for p in (_P("_site/index.html"), _P("index.html")):
            if not p.exists() or p.stat().st_size < 100000:
                continue
            raw = p.read_text(encoding="utf-8")
            out = raw
            for pin in pinners:
                out = pin(out)
            if out != raw and _km.js_ok(out):
                p.write_text(out, encoding="utf-8")
                print("jan2027-pin:", p, "ok")
    except BaseException as e:
        print("terms-inv: skipped:", e)
