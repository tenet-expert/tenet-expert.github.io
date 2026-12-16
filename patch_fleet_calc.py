#!/usr/bin/env python3
"""Встраивает fleet-calc.js («Калькулятор ФЛИТ») в index.html между <!--FLEET-CALC--> и <!--/FLEET-CALC-->
и регистрирует раздел fleetcalc: боковое меню (после «Калькулятор»), render map, nav. Идемпотентен."""
import re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent
SC = "</" + "script>"
def patch(path):
    p = Path(path); s = p.read_text(encoding="utf-8"); o = s
    js = (ROOT / "fleet-calc.js").read_text(encoding="utf-8")
    assert "<!--" not in js and "</script" not in js.lower(), "fleet-calc.js: нельзя <!-- и </script внутри"
    block = "<!--FLEET-CALC--><script>\n" + js + SC + "<!--/FLEET-CALC-->"
    if "<!--FLEET-CALC-->" in s:
        s = re.sub(r"<!--FLEET-CALC-->.*?<!--/FLEET-CALC-->", lambda m: block, s, count=1, flags=re.S)
    else:
        i = s.index("<!--FLEET-KP-->")
        s = s[:i] + block + "\n" + s[i:]
    rail = '  ["fleetcalc", "calcf", "Калькулятор ФЛИТ", "", "Продажи"],\n'
    if '["fleetcalc"' not in s:
        a = '  ["calc", "calc", "Калькулятор", "", "Продажи"],\n'
        assert a in s; s = s.replace(a, a + rail, 1)
    if "calcf:" not in s:
        a = '  chart: "<path'
        assert a in s
        s = s.replace(a, "  calcf: \"<rect x='4' y='3' width='13' height='18' rx='2'/><path d='M7 7h7M7 11h2M11 11h2M7 15h2M11 15h2'/><path d='M20 8v13M17.5 21H20'/>\",\n" + a, 1)
    if "map.fleetcalc" not in s:
        a = 'if(typeof vydacha==="function") map.vydacha=vydacha;'
        assert a in s; s = s.replace(a, a + ' if(typeof fleetCalcView==="function") map.fleetcalc=fleetCalcView;', 1)
    if 'fleetcalc:"Калькулятор ФЛИТ"' not in s:
        a = 'const extra={terms:"Условия",calc:"Калькулятор",'
        assert a in s; s = s.replace(a, 'const extra={terms:"Условия",calc:"Калькулятор",fleetcalc:"Калькулятор ФЛИТ",', 1)
    if s != o: p.write_text(s, encoding="utf-8"); print("patched", path)
    else: print("unchanged", path)
for f in (sys.argv[1:] or ["index.html"]): patch(f)
