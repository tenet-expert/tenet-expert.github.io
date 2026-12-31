#!/usr/bin/env python3
"""КМ — фиксы, не коридор. Кредит T7 (Александр, 18.11.2026): 50/30 у всех T7, кроме Актив 2WD.

1. KM из Sheet вида «A / B» = две фиксированные суммы: A — с трейд-ином, B — без трейд-ина
   (T7 «0 / 50» = 0 тыс. с ТИ, 50 тыс. без ТИ; с 18.11.2026). Строго по позиции, без min/max.
   Данные: KM_MODELS.kmMin = A (с ТИ), kmMax = B (без ТИ); prioMin/prioMax так же.
   Значения KM_CORRIDOR (сырьё Sheet) раскладываются по позиции и перекрывают kmMin/kmMax
   соответствующих моделей TENET — даже если синк записал их в другом порядке.
   Код: kmBand() отдаёт одно число (lo = hi), тексты «коридор/до/от» -> «КМ … с трейд-ином / … без трейд-ина».
   VIN-фиксы KM_FORK (07.11: из KM_CORRIDOR и TERMS_PRIO), приоритет по VIN и TENET+ 0/0 не меняются (они уже фиксы).
2. Кредит T7 (18.11.2026, отменяет правило «t7p cr 0»): t7p / t7a4 / t7p4 =
   cr 50 000 / crBack 30 000; t7a (Актив 2WD) всегда cr 0 / crBack 0.
   28.12.2026: у t7p4 «Выгодный кредит» 50/30 остаётся; скрывается только скидка ДЦ за кредит.
   29.12.2026: у t7p4 скрыт UI КМ (t7p4HideKm=t7p4NoDcCr&&!ropOn); при «РОП» КМ виден.
   Возврат КМ на t7p4 всегда выключен (t7p4NoDcCr), не зависит от ropOn.
   NO_CREDIT = {t7a}, чтобы синк из Sheet не повесил 50/30 на Актив 2WD.

3. Нал (27.10 21:43): скидка ДЦ под тот же фикс КМ, что и в кредите; потолок T9 30% РРЦ; КП переносит скидку.

Вызывается из patch_terms_sync.py (после синка) и в конце patch_issue.py (последний шаг сборки).
Идемпотентен. Любое сомнение -> файл не пишется.
"""
import re, shutil, subprocess, tempfile, os
from pathlib import Path

TARGETS = [Path("index.html"), Path("_site/index.html")]
NO_CREDIT = {"t7a"}  # 18.11.2026: кредит 50/30 у всех T7, кроме Актив 2WD (t7a всегда cr 0 / crBack 0)
NUM = r"((?:[−\-–]\s*)?\d+(?:[.,]\d+)?)"
PAIR = re.compile(NUM + r"\s*/\s*" + NUM)


def _num(s):
    s = s.replace("−", "-").replace("–", "-").replace(" ", "").replace(",", ".")
    v = float(s)
    return int(v) if v == int(v) else v


def _span(text, name):
    m = re.search(r"^\s*const " + re.escape(name) + r"\s*=\s*", text, re.M)
    if not m:
        return None
    i, depth, q = m.end(), 0, None
    while i < len(text):
        ch = text[i]
        if q:
            if ch == "\\":
                i += 2
                continue
            if ch == q:
                q = None
        elif ch in "\"'`":
            q = ch
        elif ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        elif ch == ";" and depth == 0:
            return m.start(), i + 1
        i += 1
    return None


def corridor_fixes(text):
    """[(model, kind, ti, cash)] from KM_CORRIDOR, positional: first = с ТИ, second = без ТИ."""
    sp = _span(text, "KM_CORRIDOR")
    out = []
    if not sp:
        return out
    for m in re.finditer(r'\{model:"([^"]+)",trim:"([^"]*)",km:"([^"]*)"', text[sp[0]:sp[1]]):
        p = PAIR.search(m.group(3))
        if not p:
            continue
        trim = m.group(2).strip()
        if re.fullmatch(r"[A-HJ-NPR-Z0-9]{17}", trim):
            continue  # VIN-фикс живёт в KM_FORK
        kind = "prio" if "приоритет" in trim.lower() else "km"
        out.append((m.group(1).strip(), kind, _num(p.group(1)), _num(p.group(2)), trim))
    # общие строки сначала, строки по комплектации (Prime) поверх
    out.sort(key=lambda f: 0 if _generic(f[4]) else 1)
    return out


def _generic(trim):
    return trim.lower() in ("", "все", "любые", "приоритет", "остальные")


def _trim_match(trim, row):
    if _generic(trim):
        return True
    name = re.search(r'name:"([^"]*)"', row)
    nm = (name.group(1) if name else "").lower()
    words = [w for w in re.split(r"[\s/]+", trim.lower()) if w and w not in ("2wd", "4wd")]
    alias = {"prime": "прайм", "active": "актив", "ultra": "ультра"}
    return all(w in nm or alias.get(w, "#") in nm for w in words)


def _model_match(sheet_model, row):
    name = re.search(r'name:"([^"]*)"', row)
    brand = re.search(r'brand:"([^"]*)"', row)
    if not name or not brand or brand.group(1) != "TENET":
        return False
    return name.group(1).split(" ")[0].upper() == sheet_model.upper()


def _set(row, key, val):
    return re.sub(r"(\b" + key + r":)(-?\d+(?:\.\d+)?)", lambda m: m.group(1) + str(val), row, count=1)


T9_PIN = re.compile(r'(\{model:"T9",trim:"[^"]*",km:")[^"]*(")')


def pin_t9(text):
    """03.12.2026: T9 КМ = 0 / 50 (как все TENET). Старое 0/30 отменено.
    Целиком коридор держит pin_km_month_start."""
    sp = _span(text, "KM_CORRIDOR")
    if not sp:
        return text
    blk = T9_PIN.sub(lambda m: m.group(1) + "0 / 50" + m.group(2), text[sp[0]:sp[1]])
    return text[:sp[0]] + blk + text[sp[1]:]


# 18.11.2026, указание Александра: модельный КМ T7 0/50, приоритетные VIN 0/50 (01.12.2026).
# Chery Tiggo 7L (t7l) и кредитные поля (t7p/t7a4/t7p4 cr/crBack) не трогаются.
# VIN-фиксы коридора (100/200, 50/100) не трогаются.
T7_PRIO_VINS = (
    "EDEFB32B8TE105355",
    "EDXFD32B2TE042710",
    "EDEFB32BXTE100707",
    "EDEFB32B8TE099203",
    "EDEFD32B5TE102522",
)
T7_PRIO_ROWS = {
    "EDEFB32B8TE105355": '{model:"T7",vin:"EDEFB32B8TE105355",trim:"Актив",year:"2026",color:"Белый",extra:"",pay:1000,kmTi:0,kmCash:50}',
    "EDXFD32B2TE042710": '{model:"T7",vin:"EDXFD32B2TE042710",trim:"Актив 4WD",year:"2026",color:"Белый",extra:"",pay:1000,kmTi:0,kmCash:50}',
    "EDEFB32BXTE100707": '{model:"T7",vin:"EDEFB32BXTE100707",trim:"Актив",year:"2026",color:"Белый",extra:"продана 26.11",pay:1000,kmTi:0,kmCash:50}',
    "EDEFB32B8TE099203": '{model:"T7",vin:"EDEFB32B8TE099203",trim:"Прайм",year:"2026",color:"Белый",extra:"продана 28.11",pay:1000,kmTi:0,kmCash:50}',
    "EDEFD32B5TE102522": '{model:"T7",vin:"EDEFD32B5TE102522",trim:"Прайм 4WD",year:"2026",color:"Белый",extra:"",pay:1000,kmTi:0,kmCash:50}',
}
T7_PRIO_NOTE = "5 VIN: EDEFB32B8TE105355, EDXFD32B2TE042710, EDEFB32BXTE100707, EDEFB32B8TE099203, EDEFD32B5TE102522; остальные приоритеты T7 — стандарт 0/50"
PRIO_EXTRA = {
    "EDXGD34B8TE095347": "продана 27.11",
    "EDEFB32BXTE100707": "продана 26.11",
    "EDEFB32B8TE099203": "продана 28.11",
}
T7_PRIO_CORRIDOR = '{model:"T7",trim:"Приоритет",km:"0 / 50",note:"' + T7_PRIO_NOTE + '"}'
T7_ROW_RE = re.compile(r'\{model:"T7",trim:"([^"]*)",km:"([^"]*)",note:"([^"]*)"\}')
T7_PRIO_ITEM_RE = re.compile(r'\{model:"T7",vin:"([A-Z0-9]{17})"[^}]*\}')


def pin_t7(text):
    """18.11.2026 / 03.12.2026: приоритетные VIN T7 = 0 / 50. Коридор целиком держит pin_km_month_start.
    Не меняет Chery Tiggo 7L и cr/crBack.
    """
    # TERMS_PRIO: 5 VIN 0/50; старый модельный 30/80 у прочих T7 -> 0/50
    sp = _span(text, "TERMS_PRIO")
    if sp:
        blk = text[sp[0]:sp[1]]
        seen = set()
        def _prio(m):
            vin = m.group(1)
            row = m.group(0)
            if vin in T7_PRIO_VINS:
                seen.add(vin)
                row = re.sub(r"kmTi:-?\d+", "kmTi:0", row, count=1)
                row = re.sub(r"kmCash:-?\d+", "kmCash:50", row, count=1)
                if "kmTi:" not in row:
                    row = row[:-1] + ",kmTi:0,kmCash:50}"
                return row
            if re.search(r"kmTi:30\b", row) and re.search(r"kmCash:80\b", row):
                row = re.sub(r"kmTi:30\b", "kmTi:0", row, count=1)
                row = re.sub(r"kmCash:80\b", "kmCash:50", row, count=1)
                return row
            return row
        blk = T7_PRIO_ITEM_RE.sub(_prio, blk)
        def _extra(m):
            extra = PRIO_EXTRA.get(m.group(1))
            if not extra:
                return m.group(0)
            row = m.group(0)
            if re.search(r'extra:"[^"]*"', row):
                return re.sub(r'extra:"[^"]*"', 'extra:"%s"' % extra, row, count=1)
            return row[:-1] + ',extra:"%s"}' % extra
        blk = re.sub(r'\{model:"[^"]*",vin:"([A-Z0-9]{17})"[^}]*\}', _extra, blk)
        missing = [v for v in T7_PRIO_VINS if v not in seen]
        if missing:
            # вставить недостающие приоритеты перед закрытием массива
            ins = ",\n      ".join(T7_PRIO_ROWS[v] for v in missing)
            end = blk.rfind("]")
            # запятая перед вставкой, если последний элемент её не имеет
            head = blk[:end].rstrip()
            if not head.endswith(",") and not head.endswith("["):
                head += ","
            blk = head + "\n      " + ins + "\n    ];"
        text = text[:sp[0]] + blk + text[sp[1]:]

    # PRIO_VINS должен содержать эти 5 VIN
    sp = _span(text, "PRIO_VINS")
    if sp:
        blk = text[sp[0]:sp[1]]
        for v in T7_PRIO_VINS:
            if '"%s"' % v not in blk and "'%s'" % v not in blk:
                blk = blk.replace("])", ", \"%s\"])" % v, 1)
        text = text[:sp[0]] + blk + text[sp[1]:]
    return text


def sync_vin_forks(text):
    """07.11: VIN > model. Rebuild at runtime from synchronized data, never a trim-wide override."""
    sp = _span(text, "KM_FORK")
    if not sp:
        return text
    return text[:sp[0]] + "\n    const KM_FORK = " + 'Object.fromEntries([\n      ...KM_CORRIDOR.filter(r=>/^[A-HJ-NPR-Z0-9]{17}$/.test(r.trim)).map(r=>{\n        const pair=r.km.replace(/[−–]/g,"-").split("/").map(Number);\n        return [r.trim,{ti:pair[0],cash:pair[1]}];\n      }),\n      ...TERMS_PRIO.filter(r=>Number.isFinite(r.kmTi)&&Number.isFinite(r.kmCash)).map(r=>[r.vin,{ti:r.kmTi,cash:r.kmCash}])\n    ])' + ";" + text[sp[1]:]


L6_KM_TI = 0
L6_KM_CASH = 50
L6_KM_IDS = ("l6e", "l6u", "l6u4")  # 03.12.2026: все L6, включая Ultra 4WD, фикс 0/50
L6_CORRIDOR_ROW = '{model:"L6",trim:"Все",km:"0 / 50",note:""}'
L6_CORRIDOR_RE = re.compile(r'\{model:"L6",trim:"[^"]*",km:"[^"]*",note:"[^"]*"\}')


def pin_l6(text):
    """03.12.2026: все L6 (Elegant/Ultra/Ultra 4WD) КМ 0 с ТИ / 50 без ТИ, без noKM/dcMax/cascoGapMin.
    Один источник чисел — константы выше. Вызывается после синка Sheet."""
    sp = _span(text, "KM_CORRIDOR")
    if sp:
        blk = text[sp[0]:sp[1]]
        if L6_CORRIDOR_RE.search(blk):
            blk = L6_CORRIDOR_RE.sub(L6_CORRIDOR_ROW, blk, count=1)
        elif '{model:"L4"' in blk:
            blk = blk.replace('{model:"L4"', L6_CORRIDOR_ROW + ",\n      " + '{model:"L4"', 1)
        text = text[:sp[0]] + blk + text[sp[1]:]
    sp = _span(text, "KM_MODELS")
    if not sp:
        return text
    blk = text[sp[0]:sp[1]]

    def _row(m):
        row = m.group(0)
        for key, val in (("kmMin", L6_KM_TI), ("kmMax", L6_KM_CASH), ("prioMin", L6_KM_TI), ("prioMax", L6_KM_CASH)):
            if re.search(r"\b" + key + r":-?\d+(?:\.\d+)?", row):
                row = re.sub(r"\b" + key + r":-?\d+(?:\.\d+)?", "%s:%s" % (key, val), row, count=1)
            else:
                row = row[:-1] + ",%s:%s}" % (key, val)
        return row

    blk = re.sub(r'\{id:"(?:l6e|l6u|l6u4)"[^}]*\}', _row, blk)

    def _row_u4(m):
        row = m.group(0)
        for key in ("noKM", "dcMax", "cascoGapMin"):
            row = re.sub(r",?\s*" + key + r":[^,}\s]+", "", row)
        return re.sub(r",+}", "}", row)

    blk = re.sub(r'\{id:"l6u4"[^}]*\}', _row_u4, blk)
    return text[:sp[0]] + blk + text[sp[1]:]



# 24.11.2026 (Александр, группа «Авито»): РРЦ модельного года 2026.
# t7a 2 830 000 (уже в KM_MODELS с 13.11, прайс PRICE_ROWS/T7_DEAL/FLEET_CAT/SBER_ROWS
# ещё держал 2 805 000). l6u (передний привод) 3 060 000 в KM_MODELS и прайсе.
# l6u dealer 2 907 000 (LS 24.11, 95% от РРЦ). t7a dealer 2 690 000 не трогаем.
# Скидки и КМ не трогаем. L6 Ultra 4WD (l6u4) и цены 2025 не трогаем.
T7A_RRC = 2830000
L6U_RRC = 3060000
L6U_DEALER = 2907000  # 24.11.2026 LS: списочный закуп L6 Ультра FWD = 95% от РРЦ


def pin_rrc_2026(text):
    """Keep MY2026 RRC for t7a/l6u and l6u dealer after Sheet/canon sync."""

    def _set_num(row, key, val):
        if re.search(r"\b" + key + r":-?\d+", row):
            return re.sub(r"\b" + key + r":-?\d+", "%s:%s" % (key, val), row, count=1)
        return row[:-1] + ",%s:%s}" % (key, val)

    def _models(m):
        mid = m.group(1)
        if mid == "t7a":
            return _set_num(m.group(0), "rrc", T7A_RRC)
        if mid == "l6u":
            row = _set_num(m.group(0), "rrc", L6U_RRC)
            return _set_num(row, "dealer", L6U_DEALER)
        return m.group(0)

    text = re.sub(r'\{id:"(t7a|l6u)"(?!4)[^}]*\}', _models, text)

    def _fleet(m):
        mid, body = m.group(1), m.group(0)
        val = T7A_RRC if mid == "t7a" else L6U_RRC
        body = re.sub(r"\brrc:-?\d+", "rrc:%s" % val, body, count=1)
        if mid == "l6u":
            body = re.sub(r"\bdealer:-?\d+", "dealer:%s" % L6U_DEALER, body, count=1)
        return body

    text = re.sub(r'\b(t7a|l6u):\{name:"[^"]*",rrc:-?\d+(?:,dealer:-?\d+)?', _fleet, text)

    text = re.sub(
        r'(\{model:"t7", brand:"TENET", name:"T7 Актив 2WD", motor:"1\.6 150 DCT7", price:)\d+\}',
        r"\g<1>%s}" % T7A_RRC,
        text,
    )
    text = re.sub(
        r'(\{name:"T7 Актив 2WD", rec:)\d+,',
        r"\g<1>%s," % T7A_RRC,
        text,
    )
    text = re.sub(r'(\["T7 Active 2WD",)\d+,', r"\g<1>%s," % T7A_RRC, text)
    text = re.sub(r'(\["L6 Ultra",)\d+,', r"\g<1>%s," % L6U_RRC, text)
    text = re.sub(
        r'(\["TENET T7","1\.6T DCT Active",)\d+,',
        r"\g<1>%s," % T7A_RRC,
        text,
    )
    text = re.sub(
        r'(\["TENET PLUS L6","1\.5T 6DCT Ultra",)\d+,',
        r"\g<1>%s," % L6U_RRC,
        text,
    )
    # stockRrc fallback map (old 2785000 / 2805000), not other t7a: fields
    text = re.sub(r"(map=\{[^}]*\bt7a:)\d+", r"\g<1>%s" % T7A_RRC, text)
    return text



T8_PRIO_VINS = (
    "EDXGD34B5TE095631",
    "EDXGD34B8TE095347",
)
T8_PRIO_NOTE = "Только 2 VIN Prime 4WD; приоритетные 2WD — стандарт 0/30"
T8_PRIO_CORRIDOR = '{model:"T8",trim:"Приоритет",km:"0 / 50",note:"' + T8_PRIO_NOTE + '"}'
T8_PRIO_ROWS = {
    "EDXGD34B5TE095631": '{model:"T8",vin:"EDXGD34B5TE095631",trim:"Прайм 7 мест 4WD",year:"2026",color:"Чёрный",extra:"",pay:1000,kmTi:0,kmCash:50}',
    "EDXGD34B8TE095347": '{model:"T8",vin:"EDXGD34B8TE095347",trim:"Прайм 7 мест 4WD",year:"2026",color:"Белый",extra:"продана 27.11",pay:1000,kmTi:0,kmCash:50}',
}
T8_ROW_RE = re.compile(r'\{model:"T8",trim:"([^"]*)",km:"([^"]*)",note:"([^"]*)"\}')
T8_PRIO_ITEM_RE = re.compile(r'\{model:"T8",vin:"([A-Z0-9]{17})"[^}]*\}')


def pin_t8_prio(text):
    """01.12.2026 / 03.12.2026: два VIN T8 Prime 4WD kmTi 0 / kmCash 50. Коридор держит pin_km_month_start."""
    sp = _span(text, "TERMS_PRIO")
    if sp:
        blk = text[sp[0]:sp[1]]
        seen = set()
        def _prio(m):
            vin = m.group(1)
            row = m.group(0)
            if vin in T8_PRIO_VINS:
                seen.add(vin)
                row = re.sub(r"kmTi:-?\d+", "kmTi:0", row, count=1)
                row = re.sub(r"kmCash:-?\d+", "kmCash:50", row, count=1)
                if "kmTi:" not in row:
                    row = row[:-1] + ",kmTi:0,kmCash:50}"
                return row
            return row
        blk = T8_PRIO_ITEM_RE.sub(_prio, blk)
        missing = [v for v in T8_PRIO_VINS if v not in seen]
        if missing:
            ins = ",\n      ".join(T8_PRIO_ROWS[v] for v in missing)
            end = blk.rfind("]")
            head = blk[:end].rstrip()
            if not head.endswith(",") and not head.endswith("["):
                head += ","
            blk = head + "\n      " + ins + "\n    ];"
        text = text[:sp[0]] + blk + text[sp[1]:]
    return text


def fix_data(text):
    text = pin_l6(sync_vin_forks(pin_t8_prio(pin_t7(pin_t9(text)))))
    sp = _span(text, "KM_MODELS")
    if not sp:
        return pin_rrc_2026(text)
    blk = text[sp[0]:sp[1]]
    fixes = corridor_fixes(text)
    lines = blk.split("\n")
    for k, line in enumerate(lines):
        m = re.search(r'\{id:"([^"]+)"', line)
        if not m:
            continue
        row = line
        if m.group(1) in NO_CREDIT:
            row = _set(_set(row, "cr", 0), "crBack", 0)
        for model, kind, ti, cash, trim in fixes:
            if _model_match(model, row) and _trim_match(trim, row):
                a, b = ("prioMin", "prioMax") if kind == "prio" else ("kmMin", "kmMax")
                ti_set = max(0, ti) if a == "prioMin" else ti
                row = _set(_set(row, a, ti_set), b, cash)
                if kind == "km" and not any(f[0] == model and f[1] == "prio" for f in fixes):
                    row = _set(_set(row, "prioMin", max(0, ti)), "prioMax", cash)
        row = re.sub(r"prioMin:-\d+", "prioMin:0", row)
        # 03.12.2026: сбор KM TENET и TENET PLUS 1%
        if re.search(r'brand:"TENET"', row):
            row = re.sub(r"fee:0\.02\b", "fee:0.01", row, count=1)
        mid = re.search(r'id:"([^"]+)"', row)
        if mid and mid.group(1) in ("t7a","t7p","t7a4","t7p4","t8a","t8p","t8p4","t8u4"):
            row = re.sub(r"prioMin:-?\d+", "prioMin:0", row, count=1)
            row = re.sub(r"prioMax:-?\d+", "prioMax:50", row, count=1)
        lines[k] = row
    nb = "\n".join(lines)
    return pin_rrc_2026(text[:sp[0]] + nb + text[sp[1]:])


CODE = [
    # kmBand: одно число вместо коридора
    ('      return {lo:m.kmMin, hi:m.kmMax, lock:false};\n    }\n    function kmBandTxt(',
     '      { const t=useTi?m.kmMin:m.kmMax; return {lo:t, hi:t, lock:false, fix:true}; }\n    }\n'
     '    function kmFixRaw(s){ return String(s||"").replace(/((?:[−\\-–]\\s*)?\\d+(?:[.,]\\d+)?)\\s*\\/\\s*((?:[−\\-–]\\s*)?\\d+(?:[.,]\\d+)?)/g, (x,a,b)=>a.replace(/\\s/g,"")+" с ТИ / "+b.replace(/\\s/g,"")+" без ТИ"); }\n'
     '    function kmFixPair(vin, prio, m){ const a=kmBand(vin, true, prio, m), b=kmBand(vin, false, prio, m); return a.lo===b.lo?(a.lo+" тыс. с трейд-ином и без"):(a.lo+" тыс. с трейд-ином / "+b.lo+" тыс. без трейд-ина"); }\n'
     '    function kmBandTxt('),
    ('word:k+0.05<lo?"ниже коридора":(k-0.05>hi?"выше коридора":"в коридоре")',
     'word:k+0.05<lo?"ниже фикса":(k-1>hi?"выше фикса":"по фиксу")'),
    ('Скидка от ДЦ за кредит${dcFit?` · до ${rub(dcFit)} в коридоре`:""}',
     'Скидка от ДЦ за кредит${dcFit?` · ${rub(dcFit)} под КМ ${lo} тыс.`:""}'),
    ('Сумма скидки ДЦ за кредит, ₽ · коридор от ${lo} тыс.',
     'Сумма скидки ДЦ за кредит, ₽ · КМ ${lo} тыс. ${useTi?"с трейд-ином":"без трейд-ина"}'),
    ('Приоритетный VIN ${escape(kmVin)}. Коридор ${kmBandTxt(lo,hi)}${useTi?" · с трейд-ин":" · без трейд-ин"}.',
     'Приоритетный VIN ${escape(kmVin)}. КМ ${kmBandTxt(lo,hi)}${useTi?" с трейд-ином":" без трейд-ина"}.'),
    ('Для VIN ${escape(kmVin)} коридор ${kmBandTxt(lo,hi)}${useTi?" · с трейд-ин":" · без трейд-ин"}.',
     'Для VIN ${escape(kmVin)} КМ ${kmBandTxt(lo,hi)}${useTi?" с трейд-ином":" без трейд-ина"}.'),
    ('<p class="calc-note">Коридор ${prioKmTxt}.', '<p class="calc-note">КМ ${prioKmTxt}.'),
    ('КМ ${Math.round(ordDeal.km/1000)} тыс. · коридор ${typeof kmBandTxt==="function"?kmBandTxt(ob.lo,ob.hi):ob.lo+" … "+ob.hi}',
     'КМ ${Math.round(ordDeal.km/1000)} тыс. · фикс ${typeof kmBandTxt==="function"?kmBandTxt(ob.lo,ob.hi):ob.lo+" тыс."}${useTi?" с трейд-ином":" без трейд-ина"}'),
    ('<p class="calc-note">Коридор ${kmBandTxt(lo,hi)} · сейчас',
     '<p class="calc-note">КМ ${typeof kmFixPair==="function"?kmFixPair(kmVin, prio, m):kmBandTxt(lo,hi)} · сейчас'),
    ('termGroup(KM_CORRIDOR,"km")',
     'termGroup((typeof kmFixRaw==="function"?KM_CORRIDOR.map(r=>Object.assign({},r,{km:kmFixRaw(r.km),note:kmFixRaw(r.note)})):KM_CORRIDOR),"km")'),
]


# 27.10.2026 21:43 (Александр): «За нал фикс км такой же, как с кредитом».
# Нал: скидка ДЦ подбирается под фикс КМ той же формулой (kmDcCrFit/kmDcCrMin), что и кредитная,
# по умолчанию ВЫКЛЮЧЕНА (22:18: «можем не давать её, сделай через галочку»). Потолок: T9 — вся скидка не больше 30% РРЦ; если фикс недостижим — пометка.
CASH = [
    ('const useDcCr=useLoan && kmVal("kmUseDcCr", false);',
     'const useDcCr=useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false);/*km-cash-fix*/'),
    ('        dcCr=Math.max(0, Math.round(dcCr));\n        kmDcKeep=dcCr;\n      }\n      const discount=tiAmt+spec+dcTi+dcCr+crAmt;',
     '        dcCr=Math.max(0, Math.round(dcCr));\n        kmDcKeep=dcCr;\n      }\n'
     '      const dcCap=(m.stock==="tt9"||/^T9 /.test(m.name||""))?Math.max(0, Math.floor((rrc*0.3-(tiAmt+spec+dcTi+crAmt))/1000)*1000):Infinity;\n'
     '      const dcCapped=useDcCr && dcCr>dcCap;\n'
     '      if(dcCapped) dcCr=dcCap;\n'
     '      const discount=tiAmt+spec+dcTi+dcCr+crAmt;'),
    ('ordDc=Math.max(0, Math.round(ordDc));',
     'ordDc=Math.max(0, Math.round(ordDc)); if(typeof dcCap==="number" && ordDc>dcCap) ordDc=dcCap;'),
    ('<input id="kmDcCr" inputmode="numeric" value="${dcCr}" /></label>`:""}',
     '<input id="kmDcCr" inputmode="numeric" value="${dcCr}" /></label>`:""}'
     '\n            ${!useLoan?`<label class="check-row"><input id="kmUseDcCash" type="checkbox" ${useDcCr?"checked":""} /> <span>Скидка от ДЦ под фикс КМ ${lo} тыс. ${useTi?"с трейд-ином":"без трейд-ина"}</span></label>`:""}'
     '\n            ${!useLoan&&useDcCr?`<label class="field" style="max-width:none"><span>Скидка ДЦ (нал), ₽ · подобрана под КМ ${lo} тыс.</span><input id="kmDcCr" inputmode="numeric" value="${dcCr}" /></label>`:""}'
     '\n            ${dcCapped?`<div class="note-box">Фикс КМ ${lo} тыс. недостижим: потолок скидки T9 — 30% от РРЦ (${rub(Math.round(rrc*0.3))}). Скидка ДЦ ограничена ${rub(dcCap)}.</div>`:""}'
     '\n            ${useDcCr&&!dcCapped&&dcCr===0&&kmK+0.05<lo?`<div class="note-box">КМ ниже фикса ${lo} тыс. уже без скидки ДЦ — скидку ДЦ не даём.</div>`:""}'),
    ('useDcCr:useLoan && on("kmUseDcCr"),',
     'useDcCr:useLoan?on("kmUseDcCr"):on("kmUseDcCash"),'),
    ('const useDcCr=useLoan && (S?!!S.useDcCr:offerOn("ofDcCr"));',
     'const useDcCr=(S?!!S.useDcCr:offerOn("ofDcCr"));/*km-cash-fix*/'),
    ('if(dcCr) discs.push(["Скидка ДЦ за кредит", dcCr]);',
     'if(dcCr) discs.push([useLoan?"Скидка ДЦ за кредит":"Скидка ДЦ", dcCr]);'),
    ('${d.useLoan?`<label class="check-row"><input id="ofDcCr" type="checkbox" ${d.useDcCr?"checked":""} /> <span>Скидка ДЦ за кредит</span></label>`:""}',
     '<label class="check-row"><input id="ofDcCr" type="checkbox" ${d.useDcCr?"checked":""} /> <span>${d.useLoan?"Скидка ДЦ за кредит":"Скидка ДЦ"}</span></label>'),
    ('${d.useLoan&&d.useDcCr?offerField("Скидка ДЦ за кредит, ₽", `<input id="ofDcCrAmt"',
     '${d.useDcCr?offerField(d.useLoan?"Скидка ДЦ за кредит, ₽":"Скидка ДЦ, ₽", `<input id="ofDcCrAmt"'),
]
CODE.extend(CASH)


# 29.10.2026 (Александр): «КМ ровный». Расчётный КМ (формула доход/НДС − цена×fee, скидка ДЦ
# округляется до 1000 ₽) даёт дроби 30,8 / 80,3 / −29,8. Отображаемый КМ = ровно фикс A (с ТИ) или
# B (без ТИ) из Sheet / KM_FORK / приоритета. Цвет и слово «по фиксу / ниже фикса» считаются по
# расчётному значению (честный контроль), скидки, потолок T9 30% и галочки не меняются.
ROUND = [
    ('      const kmK=km/1000;\n',
     '      const kmK=km/1000;\n'
     '      const kmFixK=raw=>Math.round(raw);/*km-round real*/\n'),
    ('<div class="calc-out">${rub(Math.round(kmPango?pKm:km))} ₽</div>',
     '<div class="calc-out">${rub(kmFixK((kmPango?pKm:km)/1000)*1000)} ₽</div>'),
    ('· сейчас ${(kmPango?pKmK:kmK).toFixed(1)} тыс. ·',
     '· сейчас ${kmFixK(kmPango?pKmK:kmK)} тыс. ·'),
    ('<p class="calc-note">КМ ${Math.round(ordDeal.km/1000)} тыс. · фикс',
     '<p class="calc-note">КМ ${kmFixK(ordDeal.km/1000)} тыс. · фикс'),
    ('<p class="calc-note">КМ ${Math.round(prioDeal.km/1000)} тыс.${',
     '<p class="calc-note">КМ ${(kmBand(kmVin, useTi, true, m).lo)} тыс.${'),
]
CODE.extend(ROUND)


# 29.10.2026 (Склад): в «Приоритете» строки, проданные без менеджера в Sheet (зелёная заливка,
# колонка «Менеджер» пустая), были зелёными без подписи -> показываем «Продано».
# «Рекомендуем» не показывает проданные (TERMS_PRIO.sold) и брони (STOCK.reserved).
PRIO = [
    ('const mark=sold&&r.seller?`<span class="sold-mark">Продано · ${escape(r.seller)} <i>${n}</i></span>`:',
     'const mark=sold?(r.seller?`<span class="sold-mark">Продано · ${escape(r.seller)} <i>${n}</i></span>`:`<span class="sold-mark">Продано</span>`):'),
    ('return list.filter(c=>PRIO_VINS.has(c.vin) && c.vin!==kmVin && !(typeof stockIsDemo==="function"?stockIsDemo(c):c.demo)).map(c=>{',
     'const prioOff=new Set((typeof TERMS_PRIO!=="undefined"?TERMS_PRIO:[]).filter(r=>r.sold||r.reserved).map(r=>r.vin));\n      return list.filter(c=>PRIO_VINS.has(c.vin) && c.vin!==kmVin && !c.reserved && !c.sold && !prioOff.has(c.vin) && !(typeof stockIsDemo==="function"?stockIsDemo(c):c.demo)).map(c=>{'),
]
CODE.extend(PRIO)


# 29.10.2026 (Александр): отображаемые названия комплектаций — по справочнику CM.Expert
# (trim-dictionary.csv, тот же, что у Склада): модель латиницей, комплектация по-русски.
# Только отображение: KM_MODELS.name, TERMS_INV / TERMS_INV_PLUS / TERMS_PRIO {model,trim}.
# Ключи id, суммы, КМ, скидки не меняются. Старое имя модели КМ сохраняется в nm0
# (по нему offer-логика ищет «4WD»). Применяется в apply() — после синка ТУ, в т.ч. 08/14.
OFFER_4WD = [
    ('if(/4wd/i.test((m&&m.name)||"") && r.price4)',
     'if(/4wd/i.test((m&&(m.nm0||m.name))||"") && r.price4)'),
]
CODE.extend(OFFER_4WD)
TRIM_MISS = []


def _trim_dict():
    import csv
    out = {}
    p = Path("trim-dictionary.csv")
    if not p.exists():
        return out
    with p.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            o, n = (r.get("old") or "").strip(), (r.get("new") or "").strip()
            if o and n:
                out[o] = n
    return out


def rename_trims(text):
    d = _trim_dict()
    if not d:
        return text
    n_done = 0
    sp = _span(text, "KM_MODELS")
    if sp:
        blk = text[sp[0]:sp[1]]

        def km(m):
            nonlocal n_done
            row = m.group(0)
            name = re.search(r'name:"([^"]*)"', row)
            if not name or "nm0:" in row:
                return row
            new = d.get(name.group(1))
            if not new:
                TRIM_MISS.append("KM_MODELS " + name.group(1))
                return row
            if new == name.group(1):
                return row
            n_done += 1
            return row.replace('name:"%s"' % name.group(1), 'name:"%s",nm0:"%s"' % (new, name.group(1)), 1)
        blk = re.sub(r'\{id:"[^"]+"[^\n]*', km, blk)
        text = text[:sp[0]] + blk + text[sp[1]:]
    for blkname in ("TERMS_INV", "TERMS_INV_PLUS", "TERMS_PRIO"):
        sp = _span(text, blkname)
        if not sp:
            continue
        blk = text[sp[0]:sp[1]]

        def mt(m):
            nonlocal n_done
            model, mid, trim = m.group(1), m.group(2), m.group(3)
            new = d.get(model + " " + trim)
            if not new:
                TRIM_MISS.append(blkname + " " + model + " " + trim)
                return m.group(0)
            nm = d.get(model, model)
            if new.startswith(nm + " "):
                nmod, ntrim = nm, new[len(nm) + 1:]
            elif new.startswith(model + " "):
                nmod, ntrim = model, new[len(model) + 1:]
            else:
                nmod, ntrim = new.rsplit(" ", 1)
            if (nmod, ntrim) == (model, trim):
                return m.group(0)
            n_done += 1
            return 'model:"%s"%strim:"%s"' % (nmod, mid, ntrim)
        blk = re.sub(r'model:"([^"]+)"(,(?:vin:"[^"]*",)?)trim:"([^"]*)"', mt, blk)
        text = text[:sp[0]] + blk + text[sp[1]:]
    print("km-fix: trims renamed", n_done, "| not in dictionary:", "; ".join(TRIM_MISS) or "—")
    return text


def fix_code(text):
    for old, new in CODE:
        if new in text:
            continue
        n = text.count(old)
        if n == 0:
            print("km-fix: anchor not found:", old[:70])
            continue
        text = text.replace(old, new)
    return text


def js_ok(html):
    node = shutil.which("node")
    if not node:
        return True
    for m in re.finditer(r"<script>(.*?)</script>", html, re.S):
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(m.group(1))
        r = subprocess.run([node, "--check", f.name], capture_output=True, text=True)
        os.unlink(f.name)
        if r.returncode:
            print("km-fix: node --check failed:", r.stderr[:400])
            return False
    return True


BG_START = "    /* TENET_BG_START 01.2027: аналог спеца до 31.01.2027 включительно, Europe/Samara. */"
BG_END = "    /* TENET_BG_END */"

BG_BLOCK = r'''    /* TENET_BG_START 01.2027: аналог спеца до 31.01.2027 включительно, Europe/Samara. */
    const TERMS_BG_UNTIL = "2027-01-31";
    const TERMS_BG = [
      {model:"T4L",trim:"1.5T MT Line",price:"2 250 нал, 2 200 ТИ"},
      {model:"T4L",trim:"Актив",price:"2 300 нал, 2 250 ТИ"},
      {model:"T4L",trim:"Прайм",price:"2 400 нал, 2 350 ТИ"},
      {model:"T4L",trim:"Актив 4WD",price:"2 500 нал, 2 400 ТИ"},
      {model:"T4L",trim:"Прайм 4WD",price:"2 600 нал, 2 500 ТИ"},
      {model:"T7",trim:"Актив 4WD",price:"2 700 нал, 2 600 ТИ"},
      {model:"T7",trim:"Прайм 2WD",price:"2 600 нал, 2 500 ТИ"},
      {model:"T7",trim:"Прайм 4WD",price:"2 900 нал, 2 800 ТИ"},
      {model:"T8",trim:"Актив 2WD 5 мест",price:"2 850 нал, 2 750 ТИ"},
      {model:"T8",trim:"Прайм 2WD 5 мест",price:"2 950 нал, 2 850 ТИ"},
      {model:"T8",trim:"Прайм 4WD 7 мест",price:"3 250 нал, 3 150 ТИ"},
      {model:"T8",trim:"Ультра 4WD 7 мест",price:"3 450 нал, 3 350 ТИ"},
      {model:"T9",trim:"Прайм 5 мест",price:"3 500 нал, 3 400 ТИ"},
      {model:"T9",trim:"Ультра 5 мест · салон Black/Black",price:"3 800 нал, 3 700 ТИ"},
      {model:"T9",trim:"Ультра 5 мест · салон Black/Brown",price:"3 850 нал, 3 750 ТИ"},
      {model:"T9",trim:"Ультра 7 мест",price:"3 900 нал, 3 800 ТИ"},
      {model:"A8",trim:"Ультра 2.0",price:"3 200 нал, 3 100 ТИ"}
    ];
    const PANGO_BG = {
      t4lmt:{cash:2250000,ti:2200000},
      t4la:{cash:2300000,ti:2250000},
      t4lp:{cash:2400000,ti:2350000},
      t4la4:{cash:2500000,ti:2400000},
      t4lp4:{cash:2600000,ti:2500000},
      t7a4:{cash:2700000,ti:2600000},
      t7p:{cash:2600000,ti:2500000},
      t7p4:{cash:2900000,ti:2800000},
      t8a:{cash:2850000,ti:2750000},
      t8p:{cash:2950000,ti:2850000},
      t8p4:{cash:3250000,ti:3150000},
      t8u4:{cash:3450000,ti:3350000},
      tt9p:{cash:3500000,ti:3400000},
      tt9u:{cash:3800000,ti:3700000},
      tt9ub:{cash:3850000,ti:3750000},
      tt9u7:{cash:3900000,ti:3800000},
      ta8u:{cash:3200000,ti:3100000}
    };
    function termsBgActive(){
      try{
        const ymd=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Samara",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
        return ymd<=TERMS_BG_UNTIL;
      }catch(e){
        return new Date(Date.now()+4*3600*1000).toISOString().slice(0,10)<=TERMS_BG_UNTIL;
      }
    }
    function pangoBetter(a,b){
      if(!a) return b||null;
      if(!b) return a;
      return {cash:Math.min(a.cash,b.cash),ti:Math.min(a.ti,b.ti)};
    }
    function isPangoBg(car){
      if(!car || typeof termsBgActive!=="function" || !termsBgActive() || typeof PANGO_BG==="undefined") return false;
      const t=String(car.trim||"").toLowerCase();
      if(t.includes("престиж")||t.includes("prestige")) return false;
      const id=typeof pangoModelId==="function"?pangoModelId(typeof kmIdFromCar==="function"?kmIdFromCar(car):"", car):(typeof kmIdFromCar==="function"?kmIdFromCar(car):"");
      return !!(id && PANGO_BG[id]);
    }
    function isPangoPlus(car){
      if(!car || typeof tplusChoiceOn!=="function" || !tplusChoiceOn()) return false;
      const id=typeof kmIdFromCar==="function"?kmIdFromCar(car):"";
      return !!(id && TPLUS_CHOICE.prices[id]);
    }
    function isPangoDeal(car,id){
      if(!car) return false;
      if(car.invoice) return true;
      if(typeof isPangoBg==="function" && isPangoBg(car)) return true;
      return typeof isPangoPlus==="function" && isPangoPlus(car);
    }
    /* TENET_BG_END */
'''

PANGO_OF = '''    function pangoSalonTone(car){
      if(!car) return "";
      const id=typeof kmIdFromCar==="function"?kmIdFromCar(car):"";
      if(id!=="tt9u") return "";
      const s=String(car.salon||"").toLowerCase().replace(/ё/g,"е");
      if(s.includes("brown")||s.includes("коричн")||s.includes("черно-корич")) return "brown";
      return "black";
    }
    function pangoModelId(id,car){
      if(id==="tt9u" && pangoSalonTone(car)==="brown") return "tt9ub";
      return id;
    }
    function pangoOf(id){
      const vin=typeof kmVin==="string"?String(kmVin).toUpperCase():"";
      const car=(typeof STOCK!=="undefined"?STOCK:[]).find(x=>String(x.vin||"").toUpperCase()===vin);
      const mid=pangoModelId(id,car);
      const vinPrice=(vin && typeof EXCL_FIX!=="undefined" && EXCL_FIX[vin]) || (vin && typeof PANGO_VIN!=="undefined" && PANGO_VIN[vin]) || null;
      const trimPrice=(typeof PANGO_FIX!=="undefined" && PANGO_FIX[mid]) || (typeof PANGO_FIX!=="undefined" && PANGO_FIX[id]) || null;
      const bg=(typeof termsBgActive==="function" && termsBgActive() && typeof PANGO_BG!=="undefined" && (PANGO_BG[mid]||PANGO_BG[id])) || null;
      const plus=(typeof tplusChoiceOn==="function" && tplusChoiceOn() && TPLUS_CHOICE.prices[id]) || null;
      const camp=pangoBetter(bg, plus);
      if(vinPrice) return pangoBetter(vinPrice, camp);
      return pangoBetter(trimPrice, camp);
    }
'''

PANGO_OF_RE = re.compile(r"    function pangoOf\(id\)\{.*?\n    \}\n", re.S)

BG_SECTION = (
    '`${typeof termsBgActive==="function"&&termsBgActive()&&typeof TERMS_BG!=="undefined"?`'
    '<section class="terms-acc spec-bg"><h2 class="terms-acc-h">'
    '<button type="button" class="terms-acc-btn" aria-expanded="false" aria-controls="spec-bg-panel">'
    '<span class="terms-chevron" aria-hidden="true"></span>'
    '<span class="terms-acc-title">Без границ · до 31.01</span></button></h2>'
    '<div class="terms-acc-panel" id="spec-bg-panel" hidden><div class="terms-cards">`+termGroup(TERMS_BG,"price")+`</div></div></section>`:""}`+'
)

CSS_RULES = """
.terms-spec .spec-bg{grid-column:1/-1;background:#eef6ee}
.terms-spec .spec-bg h2,.terms-spec .spec-bg .terms-acc-title{color:#1e5c24}
.terms-spec .spec-bg .terms-cards{grid-template-columns:repeat(4,1fr)}
.terms-spec .spec-bg .term-card{background:#fff;border-color:#b7d4b9}
.terms-spec .spec-bg .term-group{border:1.5px solid #7da87f;box-shadow:none}
.terms-spec .spec-bg .term-group>b{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#1e5c24;border-bottom:1px solid #cde5ce;padding-bottom:6px}
@media(max-width:800px){
  .terms-spec .spec-bg .terms-cards{grid-template-columns:1fr}
}
"""

TERMS_SPEC_OPEN = '`<div class="terms-spec">`+'


def _insert_block(text):
    if "TENET_BG_START" in text:
        text = re.sub(
            r"[ 	]*/\* TENET_BG_START .*?" + re.escape(BG_END),
            BG_BLOCK.rstrip(),
            text,
            count=1,
            flags=re.S,
        )
    else:
        m = PANGO_OF_RE.search(text)
        if m:
            text = text[: m.end()] + "\n" + BG_BLOCK + text[m.end():]
        else:
            anchor = "    const TERMS_PRIO = ["
            if anchor not in text:
                print("borderless: no pangoOf/TERMS_PRIO anchor")
                return text
            text = text.replace(anchor, BG_BLOCK + "\n" + anchor, 1)
    if PANGO_OF_RE.search(text):
        text = PANGO_OF_RE.sub(PANGO_OF, text, count=1)
    else:
        print("borderless: pangoOf not replaced")
    return text


def _insert_terms_section(text):
    if "spec-bg-panel" in text and "Без границ · до 31.01" in text:
        return text
    needle = '`<div class="terms-spec">`+\n        `<section class="terms-acc spec-tenet">'
    if needle not in text:
        needle2 = '`<div class="terms-spec">`+'
        if needle2 not in text:
            print("borderless: terms-spec accordion not found")
            return text
        text = text.replace(needle2, '`<div class="terms-spec">`+\n        ' + BG_SECTION + "\n        ", 1)
        return text
    text = text.replace(
        needle,
        '`<div class="terms-spec">`+\n        ' + BG_SECTION + "\n        " + '`<section class="terms-acc spec-tenet">',
        1,
    )
    return text


def _insert_css(text):
    if ".terms-spec .spec-bg{" in text:
        return text
    anchor = ".terms-spec .spec-plus{background:#f4efe4}"
    if anchor in text:
        return text.replace(anchor, anchor + CSS_RULES, 1)
    # fallback: before first @media for terms-spec
    alt = "@media(max-width:800px){\n  .terms-spec{grid-template-columns:1fr}"
    if alt in text:
        return text.replace(alt, CSS_RULES + alt, 1)
    print("borderless: CSS anchor not found")
    return text


def _rewire_invoice(text):
    # Source index.html (kmPango variant, spaces around &&)
    src_pair = (
        "      const pShow=pangoOnly || !!(_pg && (showMpt || showSub || canSub));\n"
        "      const kmPango=!!(pangoOnly || (selected && selected.invoice && _pg));"
    )
    src_pair_new = (
        "      const kmPango=!!(pangoOnly || (selected && isPangoDeal(selected,m.id) && _pg));\n"
        "      const pShow=pangoOnly || kmPango || !!(_pg && (showMpt || showSub || canSub));"
    )
    if src_pair in text:
        text = text.replace(src_pair, src_pair_new)
        print("borderless: kmPango/pShow rewired (source variant)")
    elif "isPangoDeal(selected,m.id) && _pg" in text and "const kmPango=" in text:
        pass
    elif "const kmPango=" in text and "selected && selected.invoice" in text:
        text = text.replace("selected && selected.invoice", "selected && isPangoDeal(selected,m.id)")
        print("borderless: spaced selected.invoice rewired")

    # Built page (compact &&, no kmPango): show PANGO when this VIN is on the deal
    live_pshow = "const pShow=!!(_pg && (showMpt || showSub || canSub));"
    live_pshow_new = "const pShow=!!(_pg && (showMpt || showSub || canSub || (selected&&isPangoDeal(selected,m.id))));"
    if live_pshow in text:
        text = text.replace(live_pshow, live_pshow_new)
        print("borderless: pShow rewired (built variant)")

    compact_old = "selected&&selected.invoice"
    compact_new = "selected&&isPangoDeal(selected,m.id)"
    n = text.count(compact_old)
    if n:
        text = text.replace(compact_old, compact_new)
        print("borderless: rewired selected.invoice -> isPangoDeal", n)
    return text


def _badges(text):
    old_calc = (
        '${(typeof EXCL_FIX!=="undefined"&&EXCL_FIX[c.vin])?`<span class="mpt-tag super-tag">СУПЕРСПЕЦ</span>`:(c.invoice?`<span class="mpt-tag inv-tag">Спец инвойс</span>`:"")}'
    )
    new_calc = (
        '${(typeof EXCL_FIX!=="undefined"&&EXCL_FIX[c.vin])?`<span class="mpt-tag super-tag">СУПЕРСПЕЦ</span>`:(c.invoice?`<span class="mpt-tag inv-tag">Спец инвойс</span>`:(typeof isPangoBg==="function"&&isPangoBg(c)?`<span class="mpt-tag inv-tag">Без границ</span>`:(typeof isPangoPlus==="function"&&isPangoPlus(c)?`<span class="mpt-tag inv-tag">Выбор</span>`:"")))}'
    )
    if old_calc in text:
        text = text.replace(old_calc, new_calc)
        print("borderless: calc VIN badge updated")
    elif "isPangoBg(c)?`<span class=\"mpt-tag inv-tag\">Без границ</span>`" in text or "isPangoBg(c)?`<span class='mpt-tag inv-tag'>Без границ</span>`" in text:
        pass
    else:
        if "СУПЕРСПЕЦ</span>`:(c.invoice?" in text and "Без границ</span>`:\"\")}" not in text:
            print("borderless: calc VIN badge anchor drifted")

    old_meta = '${st}${(typeof EXCL_FIX!=="undefined"&&EXCL_FIX[c.vin])?" · СУПЕРСПЕЦ":(c.invoice?" · спец инвойс":"")}'
    new_meta = '${st}${(typeof EXCL_FIX!=="undefined"&&EXCL_FIX[c.vin])?" · СУПЕРСПЕЦ":(c.invoice?" · спец инвойс":(typeof isPangoBg==="function"&&isPangoBg(c)?" · без границ":(typeof isPangoPlus==="function"&&isPangoPlus(c)?" · выбор":"")))}'
    if old_meta in text:
        text = text.replace(old_meta, new_meta)
        print("borderless: calc meta updated")

    old_bits = 'else if(r.invoice) bits.push(`<span class="st inv">Спец инвойс</span>`);'
    new_bits = (
        'else if(r.invoice) bits.push(`<span class="st inv">Спец инвойс</span>`);\n'
        '      else if(typeof isPangoBg==="function"&&isPangoBg(r)) bits.push(`<span class="st inv">Без границ</span>`);\n'
        '      else if(typeof isPangoPlus==="function"&&isPangoPlus(r)) bits.push(`<span class="st inv">Выбор</span>`);'
    )
    if old_bits in text and "Без границ</span>`);" not in text.split(old_bits, 1)[1][:280]:
        text = text.replace(old_bits, new_bits)
        print("borderless: stock table badge updated")
    bg_tag = 'isPangoBg(c)?`<span class="mpt-tag inv-tag">Без границ</span>`:""'
    plus_tag = 'isPangoBg(c)?`<span class="mpt-tag inv-tag">Без границ</span>`:(typeof isPangoPlus==="function"&&isPangoPlus(c)?`<span class="mpt-tag inv-tag">Выбор</span>`:"")'
    if bg_tag in text:
        text = text.replace(bg_tag, plus_tag)
        print("borderless: calc badge gained Выбор")
    bg_meta = 'isPangoBg(c)?" · без границ":""'
    plus_meta = 'isPangoBg(c)?" · без границ":(typeof isPangoPlus==="function"&&isPangoPlus(c)?" · выбор":"")'
    if bg_meta in text:
        text = text.replace(bg_meta, plus_meta)
        print("borderless: calc meta gained выбор")
    bg_bits = 'else if(typeof isPangoBg==="function"&&isPangoBg(r)) bits.push(`<span class="st inv">Без границ</span>`);'
    plus_bits = bg_bits + '\n      else if(typeof isPangoPlus==="function"&&isPangoPlus(r)) bits.push(`<span class="st inv">Выбор</span>`);'
    if bg_bits in text and "Выбор</span>`);" not in text:
        text = text.replace(bg_bits, plus_bits)
        print("borderless: stock badge gained Выбор")
    return text


def _insert_plus_section(text):
    """TENET Plus Выбор sits in the same спеццены block as «Без границ»."""
    if "TENET Plus Выбор" in text and "spec-vybor-panel" in text:
        return text
    needle = 'id="spec-bg-panel"><h3>Без границ · до 31.01</h3><div class="terms-cards">`+termGroup(TERMS_BG,"price")+`</div></section>`:""}`+'
    section = (
        needle + "\n        "
        '`${typeof tplusChoiceOn==="function"&&tplusChoiceOn()?'
        '`<section class="spec-part spec-vybor" id="spec-vybor-panel"><h3>${escape(tplusChoiceTitle())}</h3>'
        '<div class="terms-cards">`+termGroup(tplusChoiceRows(),"price")+`</div></section>`:""}`+'
    )
    if needle in text:
        text = text.replace(needle, section, 1)
        print("borderless: TENET Plus Выбор section inserted")
        return text
    print("borderless: Выбор section anchor not found")
    return text


def _insert_plus_css(text):
    if ".terms-spec .spec-vybor{" in text:
        return text
    css = """
.terms-spec .spec-vybor{background:#f4f7ee}
.terms-spec .spec-vybor h3{color:#1e5c24}
.terms-spec .spec-vybor .terms-cards{grid-template-columns:1fr 1fr}
.terms-spec .spec-vybor .term-card{background:#fff;border-color:#c5d4b0}
.terms-spec .spec-vybor .term-group{border:1.5px solid #8aa87d;box-shadow:none}
.terms-spec .spec-vybor .term-group>b{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#1e5c24;border-bottom:1px solid #d5e5cd;padding-bottom:6px}
@media(max-width:800px){
  .terms-spec .spec-vybor .terms-cards{grid-template-columns:1fr}
}
"""
    anchor = ".terms-spec .spec-bg .term-group>b{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#1e5c24;border-bottom:1px solid #cde5ce;padding-bottom:6px}"
    if anchor in text:
        return text.replace(anchor, anchor + css, 1)
    print("borderless: Выбор CSS anchor not found")
    return text


def ensure_borderless(text):
    """Pin «Без границ» data, pangoOf, TУ block, PANGO deal path and badges."""
    src = text
    text = _insert_block(text)
    text = _insert_terms_section(text)
    text = _insert_plus_section(text)
    text = _insert_css(text)
    text = _insert_plus_css(text)
    text = _rewire_invoice(text)
    text = _badges(text)
    if text != src:
        print("borderless: applied")
    else:
        print("borderless: already in place")
    return text


def ensure_data_js(text):
    """For terms-calc-data.js: data + helpers + pangoOf (EXCL_FIX-safe)."""
    return _insert_block(text)


def _sub(text, old, new, label):
    if old not in text:
        return text
    print("l6u4 ui:", label)
    return text.replace(old, new, 1)


def pin_l6u4_ui(text):
    """22.11.2026: модель с noKM — без строки КМ, скидка ДЦ = 0 и скрыта, КАСКО+GAP от cascoGapMin.
    Сборка подменяет calcKm/КП шаблоном, поэтому пин дочитывает флаг после неё."""
    if "/*noKM*/" in text:
        text = _sub(
            text,
            '      const useDcTi=kmVal("kmUseDcTi", false);/*fleet-dcti*/\n'
            '      const useDcCr=useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false);/*km-cash-fix*/',
            '      const useDcTi=noKM?false:kmVal("kmUseDcTi", false);/*fleet-dcti*/\n'
            '      const useDcCr=noKM?false:(useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false));/*km-cash-fix*/',
            "noKM dc",
        )
        text = _sub(
            text,
            '${!useLoan?`<label class="check-row"><input id="kmUseDcCash"',
            '${!noKM&&!useLoan?`<label class="check-row"><input id="kmUseDcCash"',
            "noKM cash",
        )
        text = _sub(
            text,
            '${!useLoan&&useDcCr?`<label class="field" style="max-width:none"><span>Скидка ДЦ (нал)',
            '${!noKM&&!useLoan&&useDcCr?`<label class="field" style="max-width:none"><span>Скидка ДЦ (нал)',
            "noKM cash amt",
        )
        return text
    text = _sub(
        text,
        '      const useDcTi=kmVal("kmUseDcTi", false);/*fleet-dcti*/\n'
        '      const useDcCr=useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false);/*km-cash-fix*/',
        '      const noKM=!!(m&&m.noKM);/*noKM*/\n'
        '      const useDcTi=noKM?false:kmVal("kmUseDcTi", false);/*fleet-dcti*/\n'
        '      const useDcCr=noKM?false:(useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false));/*km-cash-fix*/',
        "calc dc",
    )
    text = _sub(
        text,
        '        pack=kmVal("kmPack", 150000);\n        casco=Math.min(pack, 80000);',
        '        pack=kmVal("kmPack", l6u4?200000:150000);\n'
        '        if(l6u4 && pack<200000) pack=200000;/*l6u4-casco*/\n'
        '        casco=Math.min(pack, 80000);',
        "calc pack",
    )
    text = _sub(
        text,
        '        casco=kmVal("kmCasco", 80000);',
        '        casco=kmVal("kmCasco", l6u4?200000:80000);\n'
        '        if(l6u4 && casco<200000) casco=200000;/*l6u4-casco*/',
        "calc casco",
    )
    text = _sub(
        text,
        '      if(_pgTrim && !useLoan) pack=150000;',
        '      if(_pgTrim && !useLoan && !l6u4) pack=150000;\n'
        '      if(l6u4 && pack<200000) pack=200000;',
        "calc pango pack",
    )
    text = _sub(
        text,
        '${true?`<label class="check-row"><input id="kmUseDcTi" type="checkbox" ${useDcTi?"checked":""} /> <span>Скидка от ДЦ за трейд-ин ${rub(KM_DC_DEF)}</span></label>`:""}',
        '${l6u4?`<p class="calc-note">Скидка ДЦ на L6 Ultra 4WD не применяется.</p>`:`<label class="check-row"><input id="kmUseDcTi" type="checkbox" ${useDcTi?"checked":""} /> <span>Скидка от ДЦ за трейд-ин ${rub(KM_DC_DEF)}</span></label>`}',
        "calc dc ti",
    )
    text = _sub(
        text,
        '${useLoan?`<label class="check-row"><input id="kmUseDcCr"',
        '${!l6u4&&useLoan?`<label class="check-row"><input id="kmUseDcCr"',
        "calc dc credit",
    )
    text = _sub(
        text,
        '${!useLoan?`<label class="check-row"><input id="kmUseDcCash"',
        '${!l6u4&&!useLoan?`<label class="check-row"><input id="kmUseDcCash"',
        "calc dc cash",
    )
    text = _sub(
        text,
        '${useLoan\n'
        '              ?`<label class="field" style="max-width:none"><span>Каско расширенное, ₽</span><input id="kmPack" inputmode="numeric" value="${pack}" /></label>`\n'
        '              :`<label class="field" style="max-width:none"><span>КАСКО, ₽</span><input id="kmCasco" inputmode="numeric" value="${casco}" /></label>`}',
        '${useLoan\n'
        '              ?`<label class="field" style="max-width:none"><span>Каско расширенное, ₽${l6u4?" · минимум 200 000":""}</span><input id="kmPack" inputmode="numeric" value="${pack}" /></label>`\n'
        '              :`<label class="field" style="max-width:none"><span>КАСКО, ₽${l6u4?" · минимум 200 000":""}</span><input id="kmCasco" inputmode="numeric" value="${casco}" /></label>`}',
        "calc casco label",
    )
    text = _sub(
        text,
        '${prio?`<div class="note-box">Приоритетный VIN ${escape(kmVin)}. Коридор ${lo} … ${hi} тыс.</div>`:""}',
        '${!l6u4&&prio?`<div class="note-box">Приоритетный VIN ${escape(kmVin)}. Коридор ${lo} … ${hi} тыс.</div>`:""}',
        "calc prio km",
    )
    text = _sub(
        text,
        '<p class="eyebrow">КМ без НДС${selected&&isPangoDeal(selected,m.id)&&_pg?" · спеццена":""}</p>\n'
        '            <div class="calc-out">${rub(Math.round((selected&&isPangoDeal(selected,m.id)&&_pg?pKm:km)/1000)*1000)} ₽</div>\n'
        '            <p class="calc-note">${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс. · сейчас ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)} тыс. · ${(selected&&isPangoDeal(selected,m.id)&&_pg?pOk:ok)?(lo===hi?"на фиксе":"в коридоре"):"вне коридора"}</p>',
        '${l6u4?"":`<p class="eyebrow">КМ без НДС${selected&&isPangoDeal(selected,m.id)&&_pg?" · спеццена":""}</p>\n'
        '            <div class="calc-out">${rub(Math.round((selected&&isPangoDeal(selected,m.id)&&_pg?pKm:km)/1000)*1000)} ₽</div>\n'
        '            <p class="calc-note">${(m.id==="l6e"||m.id==="l6u")&&typeof kmFixPair==="function"?("КМ "+kmFixPair(kmVin, prio, m)+" · "):""}${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс. · сейчас ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)} тыс. · ${(selected&&isPangoDeal(selected,m.id)&&_pg?pOk:ok)?(lo===hi?"на фиксе":"в коридоре"):"вне коридора"}</p>`}',
        "calc km block",
    )
    text = _sub(
        text,
        '      const useDcTi=(S?!!S.useDcTi:offerOn("ofDcTi"));\n'
        '      const useDcCr=(S?!!S.useDcCr:offerOn("ofDcCr"));/*km-cash-fix*/',
        '      const l6u4=m.id==="l6u4";/*l6u4-lock*/\n'
        '      const useDcTi=l6u4?false:(S?!!S.useDcTi:offerOn("ofDcTi"));\n'
        '      const useDcCr=l6u4?false:(S?!!S.useDcCr:offerOn("ofDcCr"));/*km-cash-fix*/',
        "offer dc",
    )
    text = _sub(
        text,
        '        pack=S?(Number(S.pack)||0):(offerNum("ofPack", 150000)||0);\n'
        '        casco=Math.min(pack, 80000);\n'
        '      }else casco=S?(Number(S.casco)||0):(offerNum("ofCasco", 0)||0);',
        '        pack=S?(Number(S.pack)||0):(offerNum("ofPack", l6u4?200000:150000)||0);\n'
        '        if(l6u4 && pack<200000) pack=200000;/*l6u4-casco*/\n'
        '        casco=Math.min(pack, 80000);\n'
        '      }else{\n'
        '        casco=S?(Number(S.casco)||0):(offerNum("ofCasco", l6u4?200000:0)||0);\n'
        '        if(l6u4 && casco<200000) casco=200000;/*l6u4-casco*/\n'
        '      }',
        "offer casco",
    )
    text = _sub(
        text,
        '${true?`<label class="check-row"><input id="ofDcTi" type="checkbox" ${d.useDcTi?"checked":""} /> <span>Скидка ДЦ за трейд-ин</span></label>`:""}\n'
        '        ${d.useDcTi?offerField("Скидка ДЦ за трейд-ин, ₽", `<input id="ofDcTiAmt" inputmode="numeric" value="${d.dcTi||d.dcDef}" />`):""}\n'
        '        <label class="check-row"><input id="ofDcCr" type="checkbox" ${d.useDcCr?"checked":""} /> <span>${d.useLoan?"Скидка ДЦ за кредит":"Скидка ДЦ"}</span></label>\n'
        '        ${d.useDcCr?offerField(d.useLoan?"Скидка ДЦ за кредит, ₽":"Скидка ДЦ, ₽", `<input id="ofDcCrAmt" inputmode="numeric" value="${d.dcCr||d.dcDef}" />`):""}',
        '${d.m.id==="l6u4"?`<p class="calc-note">Скидка ДЦ на L6 Ultra 4WD не применяется.</p>`:""}\n'
        '        ${d.m.id==="l6u4"?"":`<label class="check-row"><input id="ofDcTi" type="checkbox" ${d.useDcTi?"checked":""} /> <span>Скидка ДЦ за трейд-ин</span></label>`}\n'
        '        ${(d.m.id!=="l6u4" && d.useDcTi)?offerField("Скидка ДЦ за трейд-ин, ₽", `<input id="ofDcTiAmt" inputmode="numeric" value="${d.dcTi||d.dcDef}" />`):""}\n'
        '        ${d.m.id==="l6u4"?"":`<label class="check-row"><input id="ofDcCr" type="checkbox" ${d.useDcCr?"checked":""} /> <span>${d.useLoan?"Скидка ДЦ за кредит":"Скидка ДЦ"}</span></label>`}\n'
        '        ${(d.m.id!=="l6u4" && d.useDcCr)?offerField(d.useLoan?"Скидка ДЦ за кредит, ₽":"Скидка ДЦ, ₽", `<input id="ofDcCrAmt" inputmode="numeric" value="${d.dcCr||d.dcDef}" />`):""}',
        "offer form",
    )
    text = _sub(
        text,
        '${d.useLoan?offerField("Каско расширенное, ₽", `<input id="ofPack" inputmode="numeric" value="${d.pack}" />`):offerField("КАСКО, ₽", `<input id="ofCasco" inputmode="numeric" value="${d.casco}" />`)}',
        '${d.useLoan?offerField("Каско расширенное, ₽"+(d.m.id==="l6u4"?" · минимум 200 000":""), `<input id="ofPack" inputmode="numeric" value="${d.pack}" />`):offerField("КАСКО, ₽"+(d.m.id==="l6u4"?" · минимум 200 000":""), `<input id="ofCasco" inputmode="numeric" value="${d.casco}" />`)}',
        "offer casco label",
    )
    return text


TPLUS_CHOICE_EXTRA = 0


def pin_tplus_extra(text):
    """Выбор = спец T+ (без +70 000). Держит extra:0 и цены = PANGO_FIX.
    L6 Ultra 4WD (l6u4) в «Выбор» не входит — только спец."""
    a = text.find("TPLUS_CHOICE_START")
    b = text.find("TPLUS_CHOICE_END", a if a >= 0 else 0)
    if a < 0 or b < 0:
        return text
    block = text[a:b]
    m = re.search(r"const PANGO_FIX = \{([\s\S]*?)\n    \};", text)
    if not m:
        return text
    fix = {i: (int(c), int(ti)) for i, c, ti in re.findall(
        r"([A-Za-z0-9]+):\{cash:(\d+),ti:(\d+)\}", m.group(1))}
    block2 = re.sub(r"extra:\d+", "extra:%d" % TPLUS_CHOICE_EXTRA, block, count=1)
    block2 = re.sub(r",\n\s*l6u4:\{cash:\d+,ti:\d+\}", "", block2)
    block2 = re.sub(r"\n\s*l6u4:\{cash:\d+,ti:\d+\},?", "", block2)
    for i in ("l4s", "l4e", "l6e", "l6u"):
        if i not in fix:
            continue
        cash = fix[i][0] + TPLUS_CHOICE_EXTRA
        ti = fix[i][1] + TPLUS_CHOICE_EXTRA
        block2 = re.sub(
            r"%s:\{cash:\d+,ti:\d+\}" % i,
            "%s:{cash:%d,ti:%d}" % (i, cash, ti),
            block2,
            count=1,
        )
    if block2 != block:
        text = text[:a] + block2 + text[b:]
        print("km-fix: pin TPLUS_CHOICE extra", TPLUS_CHOICE_EXTRA)
    return text


def pin_t4l_4wd(text):
    """26.11.2026: T4L Active/Prime 4WD из прайса. РРЦ и дилерская, официальные скидки 0.
    Держит строки, если синк канона их ещё не привёз или привёз со старыми цифрами."""
    rows = {
        "t4la4": '{id:"t4la4",brand:"TENET",name:"T4L Active 4WD",stock:"t4l",rrc:2549000,dealer:2454000,ti:0,tiBack:0,cr:0,crBack:0,bonus:0.02,vat:1.22,fee:0.01,kmMin:0,kmMax:50,prioMin:0,prioMax:50}',
        "t4lp4": '{id:"t4lp4",brand:"TENET",name:"T4L Prime 4WD",stock:"t4l",rrc:2699000,dealer:2604000,ti:0,tiBack:0,cr:0,crBack:0,bonus:0.02,vat:1.22,fee:0.01,kmMin:0,kmMax:50,prioMin:0,prioMax:50}',
    }
    nums = {
        "t4la4": {"rrc": 2549000, "dealer": 2454000, "ti": 0, "tiBack": 0, "cr": 0, "crBack": 0, "bonus": 0.02, "vat": 1.22, "fee": 0.01, "kmMin": 0, "kmMax": 50, "prioMin": 0, "prioMax": 50},
        "t4lp4": {"rrc": 2699000, "dealer": 2604000, "ti": 0, "tiBack": 0, "cr": 0, "crBack": 0, "bonus": 0.02, "vat": 1.22, "fee": 0.01, "kmMin": 0, "kmMax": 50, "prioMin": 0, "prioMax": 50},
    }
    a = text.find("const KM_MODELS")
    b = text.find("];", a if a >= 0 else 0)
    if a < 0 or b < 0:
        return text
    block = text[a:b]
    orig = block
    if 'id:"t4la4"' not in block:
        loc = re.search(r'\{id:"t4lp"[^}]*\}', block)
        if loc:
            block = block[:loc.end()] + ",\n      " + rows["t4la4"] + block[loc.end():]
    if 'id:"t4lp4"' not in block:
        loc = re.search(r'\{id:"t4la4"[^}]*\}', block)
        if loc:
            block = block[:loc.end()] + ",\n      " + rows["t4lp4"] + block[loc.end():]
    for bid, fields in nums.items():
        m = re.search(r'\{id:"%s"[^}]*\}' % bid, block)
        if not m:
            continue
        row = m.group(0)
        for k, v in fields.items():
            if re.search(r"\b" + k + r":-?\d+(?:\.\d+)?", row):
                row = re.sub(r"\b" + k + r":-?\d+(?:\.\d+)?", "%s:%s" % (k, v), row, count=1)
            else:
                row = row[:-1] + ",%s:%s}" % (k, v)
        if row != m.group(0):
            block = block[:m.start()] + row + block[m.end():]
    old_id = 'if(car.model==="t4l") return t.includes("прайм")?"t4lp":"t4la";'
    new_id = (
        'if(car.model==="t4l"){\n'
        '        if(t.includes("4wd") && t.includes("прайм")) return "t4lp4";\n'
        '        if(t.includes("4wd")) return "t4la4";\n'
        '        if(t.includes("прайм")) return "t4lp";\n'
        '        return "t4la";\n'
        '      }'
    )
    text2 = text[:a] + block + text[b:]
    text2 = text2.replace(old_id, new_id)
    text2 = text2.replace(
        'if(id==="t4la") return t.includes("актив");',
        'if(id==="t4la") return t.includes("актив") && !t.includes("4wd");',
    )
    text2 = text2.replace(
        'if(id==="t4lp") return t.includes("прайм");\n',
        'if(id==="t4lp") return t.includes("прайм") && !t.includes("4wd");\n'
        '      if(id==="t4la4") return t.includes("актив") && t.includes("4wd");\n'
        '      if(id==="t4lp4") return t.includes("прайм") && t.includes("4wd");\n',
    )
    text2 = text2.replace(
        'if(id==="t4la"||id==="t4lp") return "T4L";',
        'if(id==="t4la"||id==="t4lp"||id==="t4la4"||id==="t4lp4") return "T4L";',
    )
    if text2 != text:
        print("km-fix: pin T4L 4WD t4la4/t4lp4")
    return text2


KM_ROP_FEE_HELPER = """    function kmRopFeeZero(){/*km-rop-fee: при «РОП» комиссия банка / ДМС = 0*/
      try{
        const blob=String(((typeof state!=="undefined"&&state&&state.surname)||"")+" "+((typeof state!=="undefined"&&state&&state.display)||"")).toLowerCase().replace(/ё/g,"е");
        if(blob.indexOf("леонтьев")<0) return false;
        if(typeof kmRopFlag==="boolean") return kmRopFlag;
        return localStorage.getItem("tenet-km-rop")==="1";
      }catch(e){ return false; }
    }
"""


def pin_km_rop(text):
    """Галочка «РОП» (id kmRop, localStorage tenet-km-rop) только для Леонтьева.
    Снимает урезание noKM в калькуляторе и в КП. По умолчанию выключена.
    При включённой «РОП» комиссия банка / ДМС = 0 во всех расчётах KM_BANKS."""
    old = "const noKM=!!(m&&m.noKM);/*noKM*/"
    new = 'const noKM=!!(m&&m.noKM)&&!(typeof kmRopOn==="function"&&kmRopOn());/*noKM*//*km-rop*/'
    if old in text:
        text = text.replace(old, new)
        print("km-fix: pin km rop noKM")
    needle = '"kmUseLoan","kmUseCr"'
    if '"kmRop"' not in text and needle in text:
        text = text.replace(needle, '"kmUseLoan","kmRop","kmUseCr"', 1)
        print("km-fix: pin km rop bind")
    if "function kmRopFeeZero(" not in text and "    function calcKm(){" in text:
        text = text.replace("    function calcKm(){", KM_ROP_FEE_HELPER + "    function calcKm(){", 1)
        print("km-fix: pin km rop fee helper")
    fee_repls = (
        (
            "const feeDefault=typeof KM_BANK_FEE===\"number\"?KM_BANK_FEE:100000;",
            "const feeDefault=(typeof kmRopFeeZero===\"function\"&&kmRopFeeZero())?0:(typeof KM_BANK_FEE===\"number\"?KM_BANK_FEE:100000);/*km-rop-fee*/",
        ),
        (
            "const fee=typeof KM_BANK_FEE===\"number\"?KM_BANK_FEE:30000;",
            "const fee=(typeof kmRopFeeZero===\"function\"&&kmRopFeeZero())?0:(typeof KM_BANK_FEE===\"number\"?KM_BANK_FEE:30000);/*km-rop-fee*/",
        ),
        (
            "const bFee=b.fee??feeDefault;",
            "const bFee=(typeof kmRopFeeZero===\"function\"&&kmRopFeeZero())?0:(b.fee??feeDefault);/*km-rop-fee*/",
        ),
        (
            "const bFee=b.fee??fee;",
            "const bFee=(typeof kmRopFeeZero===\"function\"&&kmRopFeeZero())?0:(b.fee??fee);/*km-rop-fee*/",
        ),
    )
    fee_n = 0
    for old_fee, new_fee in fee_repls:
        if old_fee in text and new_fee not in text:
            fee_n += text.count(old_fee)
            text = text.replace(old_fee, new_fee)
        elif old_fee in text:
            # new already present in some places; still rewrite leftover old lines
            fee_n += text.count(old_fee)
            text = text.replace(old_fee, new_fee)
    if fee_n:
        print("km-fix: pin km rop fee zero", fee_n)
    return text



KM_MONTH_CORRIDOR = """    const KM_CORRIDOR = [
      {model:"T4",trim:"Все",km:"0 / 50",note:""},
      {model:"T4L",trim:"Все",km:"0 / 50",note:""},
      {model:"T7",trim:"Все",km:"0 / 50",note:""},
      {model:"T8",trim:"Все",km:"0 / 50",note:""},
      {model:"T9",trim:"Все",km:"0 / 50",note:""},
      {model:"A8",trim:"Все",km:"0 / 50",note:""},
      {model:"L4",trim:"Все",km:"0 / 50",note:""},
      {model:"L6",trim:"Все",km:"0 / 50",note:""}
    ];"""

KM_MONTH_MGR_MODELS = """models:{
        l6e:{kmMin:0,kmMax:50,prioMin:0,prioMax:50},
        l6u:{kmMin:0,kmMax:50,prioMin:0,prioMax:50},
        l6u4:{kmMin:0,kmMax:50,prioMin:0,prioMax:50}
      }"""


def pin_km_month_start(text):
    """03.12.2026 11:28 Самара, Александр: на все авто TENET и TENET+ доходность 0/50 и сбор 1%;
    начинаем месяц со слива (без исключений и VIN-строк в коридоре). Д/О стандарт 130 000.
    Chery, РРЦ, спец/БГ/Выбор, банки, TERMS_BONUS и скрытие «Доходность»/«Бонусы» не трогать."""
    sp = _span(text, "KM_CORRIDOR")
    if sp:
        text = text[:sp[0]] + KM_MONTH_CORRIDOR + text[sp[1]:]
    sp = _span(text, "KM_MODELS")
    if sp:
        blk = text[sp[0]:sp[1]]

        def _row(m):
            row = m.group(0)
            if re.search(r'brand:"CHERY"', row):
                return row
            if not re.search(r'brand:"TENET', row):
                return row
            if re.search(r"\bfee:0\.\d+", row):
                row = re.sub(r"\bfee:0\.\d+", "fee:0.01", row, count=1)
            for key, val in (("kmMin", 0), ("kmMax", 50), ("prioMin", 0), ("prioMax", 50)):
                if re.search(r"\b" + key + r":-?\d+(?:\.\d+)?", row):
                    row = re.sub(r"\b" + key + r":-?\d+(?:\.\d+)?", "%s:%s" % (key, val), row, count=1)
                else:
                    row = row[:-1] + ",%s:%s}" % (key, val)
            for key in ("noKM", "dcMax", "cascoGapMin"):
                row = re.sub(r",?\s*" + key + r":[^,}\s]+", "", row)
            row = re.sub(r",+}", "}", row)
            return row

        blk = re.sub(r'\{id:"[^"]+"[^}]*\}', _row, blk)
        text = text[:sp[0]] + blk + text[sp[1]:]
    sp = _span(text, "TERMS_PRIO")
    if sp:
        blk = text[sp[0]:sp[1]]

        def _prio(m):
            row = m.group(0)
            row = re.sub(r"kmTi:-?\d+", "kmTi:0", row, count=1)
            row = re.sub(r"kmCash:-?\d+", "kmCash:50", row, count=1)
            if "kmTi:" not in row:
                row = row[:-1] + ",kmTi:0,kmCash:50}"
            return row

        blk = re.sub(r'\{model:"[^"]*",vin:"[A-Z0-9]{17}"[^}]*\}', _prio, blk)
        text = text[:sp[0]] + blk + text[sp[1]:]
    sp = _span(text, "KM_MGR_OVR")
    if sp:
        blk = text[sp[0]:sp[1]]
        blk2, n = re.subn(r"models:\{.*?\n      \}", KM_MONTH_MGR_MODELS, blk, count=1, flags=re.S)
        if n:
            text = text[:sp[0]] + blk2 + text[sp[1]:]
    # Д/О: сначала пара с фолбэком, затем одиночный kmVal, затем дельта.
    text = text.replace('kmVal("kmDo", 70000):70000', 'kmVal("kmDo", 130000):130000')
    text = text.replace('kmVal("kmDo", 70000)', 'kmVal("kmDo", 130000)')
    text = text.replace("(addons-70000)", "(addons-130000)")
    return text


# 08.12.2026 (pt360u): «Приоритеты декабрь» — ровно 7 VIN от владельца.
# Синк ТУ (канон sanchesefn) и пины pin_t7 / pin_t8_prio возвращают старый список 26.11,
# поэтому в самом конце сборки список и PRIO_VINS заменяются на декабрьские.
PRIO_DEC_2026 = [
    ("T7", "EDEFB32B8TE105355", "Актив", "Белый"),
    ("T7", "EDEFB32B6TE114782", "Актив", "Светло-серый"),
    ("T7", "EDEFB32B7TE114791", "Актив", "Светло-серый"),
    ("T8", "EDXGB32B0TE089261", "Актив 5 мест 2WD", "Светло-серый"),
    ("T8", "EDXGB32B1TE110196", "Прайм 5 мест 2WD", "Белый"),
    ("T8", "EDXGB32B8TE110275", "Прайм 5 мест 2WD", "Чёрный"),
    ("T8", "EDXGD34B8TE095641", "Прайм 7 мест 4WD", "Чёрный"),
]


def pin_prio_dec_2026(text):
    rows = ",\n".join(
        '      {model:"%s",vin:"%s",trim:"%s",year:"2026",color:"%s",extra:"",pay:1000,kmTi:0,kmCash:50}' % r
        for r in PRIO_DEC_2026
    )
    block = "    const TERMS_PRIO = [\n" + rows + "\n    ];"
    sp = _span(text, "TERMS_PRIO")
    if sp:
        text = text[:sp[0]] + block + text[sp[1]:]
    pv = "    const PRIO_VINS = new Set([" + ", ".join('"%s"' % r[1] for r in PRIO_DEC_2026) + "]);"
    sp = _span(text, "PRIO_VINS")
    if sp:
        text = text[:sp[0]] + pv + text[sp[1]:]
    return text


# 08.12.2026 (pt365u): «Приоритетный способ продажи» — значения по VIN от владельца (жёстко, без данных склада).
PRIO_SALE_WAY_DEC = (
    '      const PRIO_SALE_WAY={"EDEFB32B8TE105355":"директ/флит/спец",'
    '"EDEFB32B6TE114782":"любой","EDEFB32B7TE114791":"любой","EDXGB32B0TE089261":"флит/спец",'
    '"EDXGB32B1TE110196":"флит/спец","EDXGB32B8TE110275":"флит/спец","EDXGD34B8TE095641":"любой"};\n'
    '      function saleWay(vin, car){\n'
    '        return Object.prototype.hasOwnProperty.call(PRIO_SALE_WAY, vin) ? PRIO_SALE_WAY[vin] : "уточнить";\n'
    '      }\n'
)


def pin_prio_sale_way(text):
    import re as _re
    # заменить существующий блок PRIO_SALE_WAY + saleWay, либо старый saleWay без словаря
    pat_block = _re.compile(r'      const PRIO_SALE_WAY=\{.*?\};\n      function saleWay\(vin, car\)\{\n.*?\n      \}\n', _re.S)
    pat_fn = _re.compile(r'      function saleWay\(vin, car\)\{\n.*?\n      \}\n', _re.S)
    if pat_block.search(text):
        text = pat_block.sub(lambda m: PRIO_SALE_WAY_DEC, text)
    elif pat_fn.search(text):
        text = pat_fn.sub(lambda m: PRIO_SALE_WAY_DEC, text)
    text = _re.sub(r'<th(?: class="prio-sale-h")?>Способ продажи</th>', '<th class="prio-sale-h">Приоритетный способ продажи</th>', text)
    return text


# 09.12.2026 (pt371u): ТУ «Цены и поддержки 08.12.2026», лист ФЛИТ — добавлены T4L Актив 4WD и T4L Прайм 4WD.
FLEET_T4L4_BFS = (
    '      t4la4:{name:"T4L Active 4WD",rrc:2504000,dealer:2409000,an:135000,client:2378800,prem:105320,km:33016,tidy:2369000,sub:100000,do:70000,casco:80000},\n'
    '      t4lp4:{name:"T4L Prime 4WD",rrc:2670000,dealer:2580000,an:191000,client:2483100,prem:177000,km:40410,tidy:2479000,sub:100000,do:70000,casco:80000},\n'
)
FLEET_T4L4_CAT = (
    '      ["T4L Active 4WD",2504000,2369000,2349000,2369000,100000],\n'
    '      ["T4L Prime 4WD",2670000,2479000,2449000,2479000,100000],\n'
)


def pin_fleet_t4l_4wd(text):
    import re as _re
    if 't4la4:{name:"T4L Active 4WD"' not in text:
        m = _re.search(r'\n      t4lp:\{name:"T4L Prime",[^\n]*\},\n', text)
        if m:
            text = text[:m.end()] + FLEET_T4L4_BFS + text[m.end():]
    if '["T4L Active 4WD",2504000' not in text:
        m = _re.search(r'\n      \["T4L Prime",2494000,[^\n]*\],\n', text)
        if m:
            text = text[:m.end()] + FLEET_T4L4_CAT + text[m.end():]
    return text


# 09.12.2026 (pt372u): новый файл «Цены и поддержки 08.12.2026» (изменён 09.12 11:54 Самара), лист ФЛИТ.
# 1) T7 Актив 2WD «Флит цены»: RF 2 499 000 / BF 2 399 000 / BFS 2 449 000; FLEET_BFS t7a: tidy = BFS «без учёта тюнинга», km = BFS КМ.
# 2) L6 Ультра: в листе ФЛИТ РРЦ 3 060 000 / закуп 2 907 000 (пин 24.11 оставлен — совпадает); «Флит цены» RF 2 649 000 / BFS 2 599 000.
# 3) TENET PLUS (L4/L6) в FLEET_BFS: tidy = BFS «без учёта тюнинга», km = BFS КМ.
FLEET_0812_CAT = {
    "T7 Active 2WD": '["T7 Active 2WD",2830000,2499000,2399000,2449000,150000]',
    "L6 Ultra": '["L6 Ultra",3060000,2649000,2549000,2599000,150000]',
}
FLEET_0812_BFS = {
    "t7a": {"km": 35656, "tidy": 2449000},
    "l4s": {"km": 11967, "tidy": 2199000},
    "l4e": {"km": 32295, "tidy": 2299000},
    "l6e": {"km": 41230, "tidy": 2449000},
    "l6u": {"dealer": 2907000, "an": 411000, "km": 48525, "tidy": 2599000},
}


def pin_fleet_0812_v2(text):
    import re as _re
    for name, row in FLEET_0812_CAT.items():
        text = _re.sub(r'\["' + _re.escape(name) + r'",\d+,\d+,\d+,\d+,\d+\]', lambda m, row=row: row, text)
    for mid, kv in FLEET_0812_BFS.items():
        def _row(m, kv=kv):
            body = m.group(0)
            for k, v in kv.items():
                if _re.search(r"\b" + k + r":-?\d+", body):
                    body = _re.sub(r"\b" + k + r":-?\d+", "%s:%d" % (k, v), body, count=1)
            return body
        text = _re.sub(r'\b' + mid + r':\{name:"[^"]*",[^\n]*?\}', _row, text)
    return text


# pt400u 10.12.2026: цены продажи тестовых машин (TEST_SALE.fix) — Tiggo 4 1 930 000, Arrizo 8 2 230 000, Tiggo 9 3 400 000.
TEST_FIX_PT400 = {"tst4": 1930000, "tsa8": 2230000, "tst9": 3400000}


def pin_test_fix_pt400(text):
    def _row(m):
        return re.sub(r"\bfix:\d+", "fix:%d" % TEST_FIX_PT400[m.group(1)], m.group(0), count=1)
    return re.sub(r'\{id:"(tst4|tsa8|tst9)"[^}\n]*\}', _row, text)


# pt401u 10.12.2026: Tiggo 7 L (tst7l, EDEDB21B3SD714716) в «Тесты в продаже» — пробег 40 000 км (было km:40). Цена не меняется («цена уточняется»).
def pin_test_km_pt401(text):
    def _row(m):
        return re.sub(r"\bkm:\d+", "km:40000", m.group(0), count=1)
    return re.sub(r'\{id:"tst7l"[^}\n]*\}', _row, text)


# 13.12.2026 (pt422u, уточнение pt423u): T4L Active 4WD / Prime 4WD.
# Сбор Директа 6% (fee:0.06). «Спец +100к» = спеццены PANGO T4L Prime 2WD / 4WD выше на 100 000 ₽
# (Prime 2WD 2 350/2 300, Active 4WD 2 450/2 350, Prime 4WD 2 550/2 450, нал/ТИ).
# Поле «Спецпредложение» — как раньше, 0 по умолчанию (скидка pt422u отменена).
# 26.12.2026: T4L Prime 2WD (t4lp) больше не в этом списке — бонус 0, сбор 4%
# держит pin_t4la_t4lp_t7a_bonus_fee после month_start.
T4L_DIRECT_IDS = ("t4la4", "t4lp4")
T4L_SPEC_NEW = 'const spec=fresh?(m.spec||0):kmVal("kmSpec", m.spec||0);/*t4l-spec-100k*/'
T4L_SPEC_OLD = 'const spec=kmVal("kmSpec", 0);'
# 13.12.2026 (pt425u): «КМ у спеца вообще считать не надо». Расчёт pKm/pKmK/pOk блока спеца убирается целиком.
SPEC_PKM_CALC = [
    '        pKm=(pCasco*0.3+pCard*0.8+pIron)/m.vat-pFix*m.fee;\n        pKmK=pKm/1000;\n        pOk=pKmK+0.05>=lo && pKmK-0.05<=hi;\n',
    '        pKm=(pCasco*0.3+pCard*0.8+pIron)/m.vat-pFix*(["t4lp","t4la4","t4lp4"].includes(m.id)?0.01:m.fee);/*t4l-spec-fee-1*/\n        pKmK=pKm/1000;\n        pOk=pKmK+0.05>=lo && pKmK-0.05<=hi;\n',
]
# Карточка «КМ без НДС» у VIN со спец-инвойсом больше не показывается (маркер <!--spec-no-km-->).
SPEC_KM_CARD_PAIRS = [
    ('          <div class="card dc-result ${(selected&&selected.invoice&&_pg?pOk:ok)?"ok":"bad"}">\n',
     '          ${selected&&selected.invoice&&_pg?"":`<div class="card dc-result ${ok?"ok":"bad"}"><!--spec-no-km-->\n'),
    ('          </div>\n          ${(useLoan&&showSplit)||pShow?kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan}):""}\n        </div>`;',
     '          </div>`}\n          ${(useLoan&&showSplit)||pShow?kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan}):""}\n        </div>`;'),
]
# (старые значения, новые значения): заменяются только старые, чтобы не поднять дважды.
T4L_SPEC_PRICES = {
    "t4lp": ((2250000, 2200000), (2350000, 2300000)),
    "t4la4": ((2350000, 2250000), (2450000, 2350000)),
    "t4lp4": ((2450000, 2350000), (2550000, 2450000)),
}
T4L_SPEC_TABLE = {
    "Prime": (("2 250 нал, 2 200 ТИ",), "2 350 нал, 2 300 ТИ"),
    "Active 4WD": (("2 350 нал, 2 250 ТИ",), "2 450 нал, 2 350 ТИ"),
    "Prime 4WD": (("2 450 нал, 2 350 ТИ",), "2 550 нал, 2 450 ТИ"),
}


def pin_t4l_direct_fee_spec(text):
    a = text.find("const KM_MODELS")
    b = text.find("];", a) if a >= 0 else -1
    if a >= 0 and b >= 0:
        block = text[a:b]

        def _row(m):
            row = m.group(0)
            if not any(('{id:"%s"' % i) in row for i in T4L_DIRECT_IDS):
                return row
            if re.search(r"\bfee:-?\d+(?:\.\d+)?", row):
                row = re.sub(r"\bfee:-?\d+(?:\.\d+)?", "fee:0.06", row, count=1)
            else:
                row = row[:-1] + ",fee:0.06}"
            # скидка «Спецпредложение» по умолчанию отменена (pt423u)
            row = re.sub(r",\s*\bspec:-?\d+", "", row)
            return row

        block = re.sub(r'\{id:"[^"]+"[^}]*\}', _row, block)
        text = text[:a] + block + text[b:]
    if T4L_SPEC_NEW in text:
        text = text.replace(T4L_SPEC_NEW, T4L_SPEC_OLD)
    # спеццены PANGO: PANGO_FIX и PANGO_BG
    for key, (old, newv) in T4L_SPEC_PRICES.items():
        text = text.replace("%s:{cash:%d,ti:%d}" % (key, old[0], old[1]), "%s:{cash:%d,ti:%d}" % (key, newv[0], newv[1]))
    # таблицы ТУ: TERMS_INV и TERMS_BG
    for trim, (olds, newp) in T4L_SPEC_TABLE.items():
        trims = [trim, trim.replace("Active", "Актив").replace("Prime", "Прайм")]
        for t in set(trims):
            for op in olds:
                text = text.replace('{model:"T4L",trim:"%s",price:"%s"}' % (t, op), '{model:"T4L",trim:"%s",price:"%s"}' % (t, newp))
    # 13.12.2026 (pt424u): «У спеца нет сбора, спец не считается по калькулятору».
    # pt425u: КМ у спеца не считается и не показывается; сбор 6% — только в калькуляторе Директа.
    for blk in SPEC_PKM_CALC:
        text = text.replace(blk, "")
    if "<!--spec-no-km-->" not in text:
        for old, new in SPEC_KM_CARD_PAIRS:
            if text.count(old) == 1:
                text = text.replace(old, new, 1)
    return text


T4LMT_ROW = '{id:"t4lmt",brand:"TENET",name:"T4L МТ",stock:"t4l",rrc:2149000,dealer:2099000,ti:0,tiBack:0,cr:0,crBack:0,bonus:0,vat:1.22,fee:0,kmMin:0,kmMax:0,prioMin:0,prioMax:0,noKM:true}'
T4LMT_NUMS = {
    "rrc": 2149000, "dealer": 2099000, "ti": 0, "tiBack": 0, "cr": 0, "crBack": 0,
    "bonus": 0, "vat": 1.22, "fee": 0, "kmMin": 0, "kmMax": 0, "prioMin": 0, "prioMax": 0,
}


def pin_t4l_mt(text):
    """21.12.2026: T4L МТ в калькуляторе. РРЦ 2 149 000, инвойс 2 049 000, бонус 0.
    Сбора и КМ нет: pin_km_month_start иначе ставит TENET сбор 1% и КМ 0/50 и снимает noKM.
    Строку держим первой в T4L и если синк канона её ещё не привёз. Флит T9 на МТ не подставляем."""
    sp = _span(text, "KM_MODELS")
    if sp:
        block = text[sp[0]:sp[1]]
        block = re.sub(r'\n\s*\{id:"t4mt"[^}]*\},?', "", block)
        m = re.search(r'\{id:"t4lmt"[^}]*\}', block)
        if not m:
            loc = re.search(r'\{id:"t4p"[^}]*\}', block)
            if loc:
                block = block[:loc.end()] + ",\n      " + T4LMT_ROW + block[loc.end():]
            else:
                close = block.rfind("]")
                if close >= 0:
                    prefix = block[:close].rstrip()
                    if not prefix.endswith(","):
                        prefix += ","
                    block = prefix + "\n      " + T4LMT_ROW + "\n    ];"
            m = re.search(r'\{id:"t4lmt"[^}]*\}', block)
        if m:
            row = m.group(0)
            for k, v in T4LMT_NUMS.items():
                if re.search(r"\b" + k + r":-?\d+(?:\.\d+)?", row):
                    row = re.sub(r"\b" + k + r":-?\d+(?:\.\d+)?", "%s:%s" % (k, v), row, count=1)
                else:
                    row = row[:-1] + ",%s:%s}" % (k, v)
            if 'name:"T4L MT"' in row:
                row = row.replace('name:"T4L MT"', 'name:"T4L МТ"', 1)
            if "noKM:true" not in row:
                row = row[:-1] + ",noKM:true}"
            if 'stock:"t4l"' not in row:
                if "stock:" in row:
                    row = re.sub(r'stock:"[^"]*"', 'stock:"t4l"', row, count=1)
                else:
                    row = row[:-1] + ',stock:"t4l"}'
            if row != m.group(0):
                block = block[:m.start()] + row + block[m.end():]
        mt = re.search(r'\n\s*\{id:"t4lmt"[^}]*\},?', block)
        la = re.search(r'\n\s*\{id:"t4la"', block)
        if mt and la and mt.start() > la.start():
            row_mt = mt.group(0).strip().rstrip(",")
            block = block[:mt.start()] + block[mt.end():]
            la = re.search(r'\n\s*\{id:"t4la"', block)
            block = block[:la.start()] + "\n      " + row_mt + "," + block[la.start():]
        # после снятия t4mt у последней строки KM_MODELS не должно остаться висячей запятой
        lines = block.split("\n")
        for k in range(len(lines) - 1, -1, -1):
            if lines[k].strip().startswith("{"):
                lines[k] = lines[k].rstrip().rstrip(",")
                break
        block = "\n".join(lines)
        if block != text[sp[0]:sp[1]]:
            text = text[:sp[0]] + block + text[sp[1]:]
            print("km-fix: pin T4L MT t4lmt")
    text2 = text.replace(
        'if(id==="t4la"||id==="t4lp"||id==="t4la4"||id==="t4lp4") return "T4L";',
        'if(id==="t4la"||id==="t4lp"||id==="t4lmt"||id==="t4la4"||id==="t4lp4") return "T4L";',
    )
    if text2 != text:
        print("km-fix: pin kmLineOf T4L MT")
        text = text2
    if 'if(id==="t4lmt")' not in text and 'if(id==="t4la") return t.includes("актив")' in text:
        text = text.replace(
            '      if(id==="t4la") return t.includes("актив")',
            '      if(id==="t4lmt") return t.includes("mt") || t.includes("мт");\n      if(id==="t4la") return t.includes("актив")',
            1,
        )
        print("km-fix: pin kmTrimFit T4L MT")
    old_t4l = (
        'if(car.model==="t4l"){\n'
        '        if(t.includes("4wd") && t.includes("прайм")) return "t4lp4";\n'
        '        if(t.includes("4wd")) return "t4la4";\n'
        '        if(t.includes("прайм")) return "t4lp";\n'
        '        return "t4la";\n'
        '      }'
    )
    new_t4l = (
        'if(car.model==="t4l"){\n'
        '        if(t.includes("mt")||t.includes("мт")) return "t4lmt";\n'
        '        if(t.includes("4wd") && t.includes("прайм")) return "t4lp4";\n'
        '        if(t.includes("4wd")) return "t4la4";\n'
        '        if(t.includes("прайм")) return "t4lp";\n'
        '        return "t4la";\n'
        '      }'
    )
    if old_t4l in text:
        text = text.replace(old_t4l, new_t4l)
        print("km-fix: pin kmIdFromCar T4L MT")
    old_rrc = '          if(t.includes("прайм")) id="t4lp";\n          else id="t4la";'
    new_rrc = '          if(t.includes("mt")||t.includes("мт")) id="t4lmt";\n          else if(t.includes("прайм")) id="t4lp";\n          else id="t4la";'
    rrc_at = text.find("function stockRrc")
    if old_rrc in text and rrc_at >= 0 and 'id="t4lmt"' not in text[rrc_at:rrc_at+1800]:
        text = text.replace(old_rrc, new_rrc, 1)
        print("km-fix: pin stockRrc T4L MT")
    old_fleet = 'function fleetOf(id){\n      return FLEET_BFS[id] || FLEET_BFS.t9u;\n    }'
    new_fleet = 'function fleetOf(id){\n      if(id==="t4lmt") return null;/*t4lmt-no-fleet: флита для МТ нет, T9 не подставляем*/\n      return FLEET_BFS[id] || FLEET_BFS.t9u;\n    }'
    if old_fleet in text:
        text = text.replace(old_fleet, new_fleet)
        print("km-fix: pin fleetOf T4L MT")
    if "mtPlain||(selected&&selected.invoice" not in text and '${selected&&selected.invoice&&_pg?"":`<div class="card dc-result' in text:
        text = text.replace(
            '${selected&&selected.invoice&&_pg?"":`<div class="card dc-result',
            '${mtPlain||(selected&&selected.invoice&&_pg)?"":`<div class="card dc-result',
            1,
        )
        print("km-fix: pin hide KM card T4L MT")
    if 'function calcFleet(m){\n      if(m && m.id==="t4lmt")' not in text and "function calcFleet(m){\n      const f=fleetOf(m.id);" in text:
        text = text.replace(
            "function calcFleet(m){\n      const f=fleetOf(m.id);",
            "function calcFleet(m){\n      if(m && m.id===\"t4lmt\") return calcKm();/*t4lmt-no-fleet*/\n      const f=fleetOf(m.id);",
            1,
        )
        print("km-fix: pin calcFleet T4L MT")
    text = text.replace(
        '{model:"T4L",trim:"1.5T MT Line",price:"2 150 нал, 2 000 ТИ"}',
        '{model:"T4L",trim:"1.5T MT Line",price:"2 250 нал, 2 200 ТИ"}',
    )
    text = re.sub(
        r't4lmt:\{cash:\d+,ti:\d+\}',
        "t4lmt:{cash:2250000,ti:2200000}",
        text,
        count=1,
    )
    text = pin_t4l_mt_calc(text)
    text = pin_t4l_mt_side(text)
    return text


def pin_t4l_mt_side(text):
    """У T4L МТ нет «Рекомендуем»: на его месте остаётся кредитный блок, склад комплектации ниже.
    Сборка подменяет kmSideList из terms-calc-ui-a.js и calcKm из terms-calc-ui-b.js."""
    old_recs = '      const recs=kmPrioRecRows(m, carPrice!=null?carPrice:m.rrc, downPct!=null?downPct:20, months!=null?months:60, extras||0, deal);'
    new_recs = (
        '      const hideRec=!!(m&&m.id==="t4lmt");/*t4lmt-no-rec: у механики нет блока «Рекомендуем»*/\n'
        '      const recs=hideRec?[]:kmPrioRecRows(m, carPrice!=null?carPrice:m.rrc, downPct!=null?downPct:20, months!=null?months:60, extras||0, deal);'
    )
    if "t4lmt-no-rec" not in text and old_recs in text:
        text = text.replace(old_recs, new_recs, 1)
        print("km-fix: pin T4L MT hide recommend")
    start = text.find("    function calcKm(){")
    end = text.find("\n    function calc(", start)
    if start < 0 or end < 0:
        return text
    fn = text[start:end]
    orig = fn
    repls = (
        (
            '<div class="km-stage${pShow?" km-4":useLoan&&showSplit?" km-3":""}">',
            '<div class="km-stage${mtPlain?"":pShow?" km-4":useLoan&&showSplit?" km-3":""}"><!--t4lmt-credit-side-->',
        ),
        (
            '<div class="km-layout${pShow?" km-4":useLoan&&showSplit?" km-3":""}">',
            '<div class="km-layout${mtPlain?"":pShow?" km-4":useLoan&&showSplit?" km-3":""}">',
        ),
        (
            '${useLoan&&!showSplit&&!pShow?`<p class="eyebrow" style="margin-top:12px">Первый взнос</p>',
            '${useLoan&&(mtPlain||(!showSplit&&!pShow))?`<p class="eyebrow" style="margin-top:12px">Первый взнос</p>',
        ),
        (
            '${(useLoan&&showSplit)||pShow?`<div class="km-credit"><div class="card km-pv">',
            '${!mtPlain&&((useLoan&&showSplit)||pShow)?`<div class="km-credit"><div class="card km-pv">',
        ),
        (
            '<div class="${(useLoan&&showSplit)||pShow?"km-bottom":""}">',
            '<div class="${!mtPlain&&((useLoan&&showSplit)||pShow)?"km-bottom":""}">',
        ),
        (
            '${(useLoan&&showSplit)||pShow?kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan}):""}',
            '${!mtPlain&&((useLoan&&showSplit)||pShow)?kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan}):""}',
        ),
    )
    for old, new in repls:
        if old in fn and new not in fn:
            fn = fn.replace(old, new, 1)
    if fn != orig:
        print("km-fix: pin T4L MT credit beside calculator")
        text = text[:start] + fn + text[end:]
    return text


def pin_t4l_mt_calc(text):
    """Сборка подменяет calcKm из terms-calc-ui-b.js (patch_mpt_compare).
    После подмены у T4L МТ остаётся только скидка ДЦ за трейд-ин 50 000, без скидки за кредит, без сбора, КМ и минимума каско."""
    start = text.find("    function calcKm(){")
    end = text.find("\n    function calc(", start)
    if start < 0 or end < 0:
        return text
    fn = text[start:end]
    orig = fn
    if "t4lmt-plain" not in fn:
        old = '      const noKM=!!(m&&m.noKM)&&!ropOn;/*noKM*//*km-rop*/'
        new = (
            '      const mtPlain=!!(m&&m.id==="t4lmt");/*t4lmt-plain*/\n'
            '      const noKM=mtPlain||(!!(m&&m.noKM)&&!ropOn);/*noKM*//*km-rop*/'
        )
        if old in fn:
            fn = fn.replace(old, new, 1)
        old_corp = 'if(typeof kmIsCorp==="function" && kmIsCorp(kmVin) && typeof calcFleet==="function") return calcFleet(m);'
        if old_corp in fn and "!mtPlain && typeof kmIsCorp" not in fn:
            fn = fn.replace(old_corp, "if(!mtPlain && typeof kmIsCorp===\"function\" && kmIsCorp(kmVin) && typeof calcFleet===\"function\") return calcFleet(m);", 1)
    old_dcti = 'const dcTi=noKM?0:(useDcTi?kmVal("kmDcTi", typeof KM_DC_DEF==="number"?KM_DC_DEF:100000):0);'
    new_dcti = 'const dcTi=mtPlain?(kmVal("kmUseDcTi", false)?50000:0):(noKM?0:(useDcTi?kmVal("kmDcTi", typeof KM_DC_DEF==="number"?KM_DC_DEF:100000):0));'
    if old_dcti in fn:
        fn = fn.replace(old_dcti, new_dcti, 1)
    fn = fn.replace(
        'const dcTi=mtPlain?(kmVal("kmUseDcTi", false)?100000:0):(noKM?0:(useDcTi?kmVal("kmDcTi", typeof KM_DC_DEF==="number"?KM_DC_DEF:100000):0));',
        new_dcti,
        1,
    )
    old_min = 'const cascoMin=noKM?Math.max(0, Number(m.cascoGapMin)||200000):0;'
    new_min = 'const cascoMin=mtPlain?0:(noKM?Math.max(0, Number(m.cascoGapMin)||200000):0);'
    if old_min in fn:
        fn = fn.replace(old_min, new_min, 1)
    for old_mt_cr in (
        '      if(mtPlain){\n        dcCr=kmVal("kmUseDcCr", false)?50000:0;\n      }else if(useDcCr && !noKM){',
        '      if(mtPlain){\n        dcCr=kmVal("kmUseDcCr", false)?100000:0;\n      }else if(useDcCr && !noKM){',
        'if(mtPlain){\n        dcCr=kmVal("kmUseDcCr", false)?50000:0;\n      }else if(useDcCr && !noKM){',
        'if(mtPlain){\n        dcCr=kmVal("kmUseDcCr", false)?100000:0;\n      }else if(useDcCr && !noKM){',
    ):
        if old_mt_cr in fn:
            fn = fn.replace(old_mt_cr, "if(useDcCr && !noKM){", 1)
    mt_boxes = (
        '${mtPlain?`<label class="check-row"><input id="kmUseDcTi" type="checkbox" ${kmVal("kmUseDcTi", false)?"checked":""} /> '
        '<span>Скидка от ДЦ за трейд-ин ${rub(50000)}</span></label>`:'
    )
    old_mt_boxes = (
        '${mtPlain?`<label class="check-row"><input id="kmUseDcTi" type="checkbox" ${kmVal("kmUseDcTi", false)?"checked":""} /> '
        '<span>Скидка от ДЦ за трейд-ин ${rub(100000)}</span></label>'
        '<label class="check-row"><input id="kmUseDcCr" type="checkbox" ${kmVal("kmUseDcCr", false)?"checked":""} /> '
        '<span>Скидка от ДЦ за кредит ${rub(50000)}</span></label>`:'
    )
    old_mt_boxes_100 = (
        '${mtPlain?`<label class="check-row"><input id="kmUseDcTi" type="checkbox" ${kmVal("kmUseDcTi", false)?"checked":""} /> '
        '<span>Скидка от ДЦ за трейд-ин ${rub(100000)}</span></label>'
        '<label class="check-row"><input id="kmUseDcCr" type="checkbox" ${kmVal("kmUseDcCr", false)?"checked":""} /> '
        '<span>Скидка от ДЦ за кредит ${rub(100000)}</span></label>`:'
    )
    if old_mt_boxes in fn:
        fn = fn.replace(old_mt_boxes, mt_boxes, 1)
    if old_mt_boxes_100 in fn:
        fn = fn.replace(old_mt_boxes_100, mt_boxes, 1)
    fn = fn.replace(
        "Скидка от ДЦ за трейд-ин ${rub(100000)}",
        "Скидка от ДЦ за трейд-ин ${rub(50000)}",
    )
    fn = re.sub(
        r'<label class="check-row"><input id="kmUseDcCr" type="checkbox" \$\{kmVal\("kmUseDcCr", false\)\?"checked":""\} /> <span>Скидка от ДЦ за кредит \$\{rub\((?:100000|50000)\)\}</span></label>',
        "",
        fn,
    )
    if "Скидка от ДЦ за трейд-ин ${rub(50000)}" not in fn:
        built = '${noKM?"":`${true?`<label class="check-row"><input id="kmUseDcTi"'
        src = '${noKM?"":`${useTi?`<label class="check-row"><input id="kmUseDcTi"'
        if built in fn:
            fn = fn.replace(built, mt_boxes + '(noKM?"":`${true?`<label class="check-row"><input id="kmUseDcTi"', 1)
        elif src in fn:
            fn = fn.replace(src, mt_boxes + '(noKM?"":`${useTi?`<label class="check-row"><input id="kmUseDcTi"', 1)
        # закрыть тернарник mtPlain: исходная строка заканчивалась на `:""}`}
        lines = fn.split("\n")
        for i, line in enumerate(lines):
            if "Скидка от ДЦ за трейд-ин ${rub(50000)}" in line and line.rstrip().endswith('`:""}`}') and not line.rstrip().endswith('`:""}`)}'):
                lines[i] = line.rstrip()[:-1] + ")}"
        fn = "\n".join(lines)
    # остальные поля скидок ДЦ для МТ не показываем: суммы фиксированные
    fn = fn.replace('${noKM?"":`${useDcTi?`<label class="field"', '${mtPlain||noKM?"":`${useDcTi?`<label class="field"', 1)
    fn = fn.replace('${noKM?"":`${useTi&&useDcTi?`<label class="field"', '${mtPlain||noKM?"":`${useTi&&useDcTi?`<label class="field"', 1)
    fn = fn.replace('${noKM?"":`${useLoan?`<label class="check-row"><input id="kmUseDcCr"', '${mtPlain||noKM?"":`${useLoan?`<label class="check-row"><input id="kmUseDcCr"', 1)
    fn = fn.replace('${noKM?"":`${useLoan&&useDcCr?`<label class="field"', '${mtPlain||noKM?"":`${useLoan&&useDcCr?`<label class="field"', 1)
    if 'noKM&&!mtPlain?" · минимум "' not in fn:
        fn = fn.replace('noKM?" · минимум "', 'noKM&&!mtPlain?" · минимум "')
    for old_card, new_card in (
        ('${selected&&isPangoDeal(selected,m.id)&&_pg?"":`<div class="card dc-result',
         '${mtPlain||(selected&&isPangoDeal(selected,m.id)&&_pg)?"":`<div class="card dc-result'),
        ('${selected&&selected.invoice&&_pg?"":`<div class="card dc-result',
         '${mtPlain||(selected&&selected.invoice&&_pg)?"":`<div class="card dc-result'),
    ):
        if old_card in fn and new_card not in fn:
            fn = fn.replace(old_card, new_card, 1)
    fee = 'НДС ${m.vat===1.22?"22%":"20%"} · сбор ${Math.round(m.fee*100)}% от цены авто'
    fee_mt = 'НДС ${m.vat===1.22?"22%":"20%"}${mtPlain?"":` · сбор ${Math.round(m.fee*100)}% от цены авто`}'
    if fee in fn and fee_mt not in fn:
        fn = fn.replace(fee, fee_mt, 1)
    if fn != orig:
        print("km-fix: pin T4L MT discounts")
        text = text[:start] + fn + text[end:]
    return text


def pin_t7a4_bonus_fee(text):
    """24.12.2026 09:56 Самара, Александр: T7 Актив 4WD бонус 0, сбор 3%.
    Только id t7a4. pin_km_month_start иначе ставит TENET сбор 1%; синк канона
    иначе может вернуть бонус 2%. РРЦ, дилер, скидки и КМ 0/50 не трогаем."""
    sp = _span(text, "KM_MODELS")
    if not sp:
        return text
    block = text[sp[0]:sp[1]]
    m = re.search(r'\{id:"t7a4"[^}]*\}', block)
    if not m:
        return text
    row = m.group(0)
    row2 = row
    if re.search(r"\bbonus:-?\d+(?:\.\d+)?", row2):
        row2 = re.sub(r"\bbonus:-?\d+(?:\.\d+)?", "bonus:0", row2, count=1)
    else:
        row2 = row2[:-1] + ",bonus:0}"
    if re.search(r"\bfee:-?\d+(?:\.\d+)?", row2):
        row2 = re.sub(r"\bfee:-?\d+(?:\.\d+)?", "fee:0.03", row2, count=1)
    else:
        row2 = row2[:-1] + ",fee:0.03}"
    if row2 == row:
        return text
    print("km-fix: pin T7 Active 4WD t7a4 bonus 0 fee 0.03")
    return text[:sp[0]] + block[:m.start()] + row2 + block[m.end():] + text[sp[1]:]


# 26.12.2026: T4L Актив 2WD / Прайм 2WD бонус 0, сбор 4%; T7 Актив 2WD сбор 3%.
# Только bonus/fee этих трёх id. pin_km_month_start иначе ставит TENET сбор 1%;
# pin_t4l_direct_fee_spec раньше ставил t4lp сбор 6%; синк канона иначе вернёт
# старые bonus/fee. РРЦ, дилер, скидки и КМ 0/50 не трогаем.
T4LA_T4LP_T7A_BONUS_FEE = {
    "t4la": {"bonus": "0", "fee": "0.04"},
    "t4lp": {"bonus": "0", "fee": "0.04"},
    "t7a": {"bonus": "0.02", "fee": "0.03"},
}


def pin_t4la_t4lp_t7a_bonus_fee(text):
    """26.12.2026: t4la/t4lp бонус 0 сбор 4%; t7a бонус 0.02 сбор 3%.
    Только эти id. После month_start и пина T4L 6%, иначе сбор откатится."""
    sp = _span(text, "KM_MODELS")
    if not sp:
        return text
    block = text[sp[0]:sp[1]]
    changed = False
    for mid, vals in T4LA_T4LP_T7A_BONUS_FEE.items():
        m = re.search(r'\{id:"%s"[^}]*\}' % mid, block)
        if not m:
            continue
        row = m.group(0)
        row2 = row
        for key, val in vals.items():
            if re.search(r"\b" + key + r":-?\d+(?:\.\d+)?", row2):
                row2 = re.sub(r"\b" + key + r":-?\d+(?:\.\d+)?", "%s:%s" % (key, val), row2, count=1)
            else:
                row2 = row2[:-1] + ",%s:%s}" % (key, val)
        if row2 != row:
            block = block[:m.start()] + row2 + block[m.end():]
            changed = True
    if not changed:
        return text
    print("km-fix: pin T4L Active/Prime 2WD and T7 Active 2WD bonus/fee")
    return text[:sp[0]] + block + text[sp[1]:]


def pin_t7p4(text):
    """28.12.2026: T7 Prime 4WD — «Выгодный кредит» 50/30 остаётся.
    Скрывается только скидка ДЦ за кредит; от ДЦ остаётся ТИ 100 000.
    Под расчётом — приоритетный кредит T8 Prime 4WD с КМ −100/0 только в этом блоке.
    UI-пин только после cash-fix (apply / patch_issue), иначе якорь нала пропадёт."""
    text = pin_t7p4_calc(text)
    text = pin_t7p4_hide_km(text)
    text = pin_t7p4_offer(text)
    return text


def pin_t7p4_hide_km(text):
    """29.12.2026: t7p4 — скрыть UI КМ без «РОП» (t7p4HideKm=t7p4NoDcCr&&!ropOn).
    Флаг t7p4HideKm не равен noKM: расчёт не трогаем. Блок T8 под Директ не трогаем."""
    start = text.find("    function calcKm(){")
    end = text.find("\n    function calc(", start)
    if start >= 0 and end > start:
        chunk = text[start:end]
        orig = chunk
        hide_line = (
            '      const t7p4HideKm=t7p4NoDcCr&&!ropOn;/*t7p4-hide-km: только UI, расчёт не трогаем*/\n'
        )
        if "t7p4-hide-km" not in chunk and "t7p4-no-dc-cr" in chunk:
            chunk = chunk.replace(
                '      const t7p4NoDcCr=!!(m&&m.id==="t7p4");/*t7p4-no-dc-cr*/\n',
                '      const t7p4NoDcCr=!!(m&&m.id==="t7p4");/*t7p4-no-dc-cr*/\n' + hide_line,
                1,
            )
        elif "t7p4HideKm=t7p4NoDcCr&&!ropOn" not in chunk and "t7p4-hide-km" in chunk:
            chunk = chunk.replace(
                "      const t7p4HideKm=t7p4NoDcCr;/*t7p4-hide-km: только UI, расчёт не трогаем*/\n",
                hide_line,
                1,
            )
        chunk = chunk.replace(
            '</style>`+banner("Калькулятор","КМ и платёж · база "+TERMS_DATE,"TENET")',
            '</style>`+banner("Калькулятор",(t7p4HideKm?"Платёж · база ":"КМ и платёж · база ")+TERMS_DATE,"TENET")',
            1,
        )
        if "<p class=\"eyebrow\">Калькулятор КМ · ${escape(m.name)}</p>" in chunk:
            chunk = chunk.replace(
                '<p class="eyebrow">Калькулятор КМ · ${escape(m.name)}</p>',
                '<p class="eyebrow">${t7p4HideKm?"Калькулятор":"Калькулятор КМ"} · ${escape(m.name)}</p>',
                1,
            )
        chunk = chunk.replace(
            "${!noKM&&prio?`<div class=\"note-box\">Приоритетный VIN",
            "${!noKM&&!t7p4HideKm&&prio?`<div class=\"note-box\">Приоритетный VIN",
        )
        for dc_old, dc_new in (
            (
                "${mtPlain||(selected&&selected.invoice&&_pg)?\"\":`<div class=\"card dc-result",
                "${mtPlain||t7p4HideKm||(selected&&selected.invoice&&_pg)?\"\":`<div class=\"card dc-result",
            ),
            (
                "${mtPlain||(selected&&isPangoDeal(selected,m.id)&&_pg)?\"\":`<div class=\"card dc-result",
                "${mtPlain||t7p4HideKm||(selected&&isPangoDeal(selected,m.id)&&_pg)?\"\":`<div class=\"card dc-result",
            ),
        ):
            if dc_old in chunk and "t7p4HideKm||(selected&&isPangoDeal" not in chunk and "t7p4HideKm||(selected&&selected.invoice" not in chunk:
                chunk = chunk.replace(dc_old, dc_new, 1)
            elif dc_old in chunk:
                chunk = chunk.replace(dc_old, dc_new, 1)
        if chunk != orig:
            print("km-fix: pin T7 Prime 4WD hide KM UI")
            text = text[:start] + chunk + text[end:]
    fleet_old = (
        '        <div class="km-bottom">\n'
        '          <div class="card dc-result ok">\n'
        '            <p class="eyebrow">КМ без НДС · флит BFS</p>\n'
        '            <div class="calc-out">${rub(f.km)} ₽</div>\n'
        '            <p class="calc-note">КМ с листа «Флит», блок BFS. Пауза банка, ориентир 21.09.</p>\n'
        "          </div>\n"
        "          ${kmSideList(m)}\n"
        "        </div>`;"
    )
    fleet_new = (
        '        <div class="km-bottom">\n'
        '          ${t7p4FleetHideKm?"":`<div class="card dc-result ok">\n'
        '            <p class="eyebrow">КМ без НДС · флит BFS</p>\n'
        '            <div class="calc-out">${rub(f.km)} ₽</div>\n'
        '            <p class="calc-note">КМ с листа «Флит», блок BFS. Пауза банка, ориентир 21.09.</p>\n'
        "          </div>`}\n"
        "          ${kmSideList(m)}\n"
        "        </div>`;"
    )
    fleet_mid = (
        '        <div class="km-bottom">\n'
        '          ${m&&m.id==="t7p4"?"":`<div class="card dc-result ok">\n'
        '            <p class="eyebrow">КМ без НДС · флит BFS</p>\n'
        '            <div class="calc-out">${rub(f.km)} ₽</div>\n'
        '            <p class="calc-note">КМ с листа «Флит», блок BFS. Пауза банка, ориентир 21.09.</p>\n'
        "          </div>`}\n"
        "          ${kmSideList(m)}\n"
        "        </div>`;"
    )
    if fleet_old in text:
        text = text.replace(fleet_old, fleet_new, 1)
        print("km-fix: pin T7 Prime 4WD hide fleet KM card")
    elif fleet_mid in text and "t7p4FleetHideKm" not in text:
        text = text.replace(fleet_mid, fleet_new, 1)
        print("km-fix: pin T7 Prime 4WD fleet KM rop-aware")
    fleet_fn = '    function calcFleet(m){\n      if(m && m.id==="t4lmt") return calcKm();/*t4lmt-no-fleet*/'
    fleet_fn_rop = (
        '    function calcFleet(m){\n'
        "      const t7p4FleetHideKm=!!(m&&m.id===\"t7p4\")&&!((()=>{try{const b=String(((typeof state!==\"undefined\"&&state&&state.surname)||\"\")+\" \"+((typeof state!==\"undefined\"&&state&&state.display)||\"\")).toLowerCase().replace(/ё/g,\"е\");if(b.indexOf(\"леонтьев\")<0)return false;if(typeof kmRopFlag===\"boolean\")return kmRopFlag;return localStorage.getItem(\"tenet-km-rop\")===\"1\";}catch(e){return false;}})());/*t7p4-hide-km-fleet*/\n"
        '      if(m && m.id==="t4lmt") return calcKm();/*t4lmt-no-fleet*/'
    )
    if fleet_fn in text and "t7p4-hide-km-fleet" not in text:
        text = text.replace(fleet_fn, fleet_fn_rop, 1)
        print("km-fix: pin T7 Prime 4WD calcFleet rop km")
    stock_old = (
        'if(typeof KM_FORK!=="undefined"&&KM_FORK[r.vin]) notes.push("КМ "+KM_FORK[r.vin].ti+" тыс. с трейд-ин · "+KM_FORK[r.vin].cash+" без");'
    )
    stock_rop_hide = (
        '(_kfKid==="t7p4"&&!((()=>{try{const b=String(((typeof state!=="undefined"&&state&&state.surname)||"")+" "+'
        '((typeof state!=="undefined"&&state&&state.display)||"")).toLowerCase().replace(/ё/g,"е");'
        'if(b.indexOf("леонтьев")<0)return false;if(typeof kmRopFlag==="boolean")return kmRopFlag;'
        'return localStorage.getItem("tenet-km-rop")==="1";}catch(e){return false;}})()))'
    )
    stock_new = (
        'if(typeof KM_FORK!=="undefined"&&KM_FORK[r.vin]){const _kfKid=typeof kmIdFromCar==="function"?kmIdFromCar(r):"";'
        f"if(!{stock_rop_hide}) notes.push(\"КМ \"+KM_FORK[r.vin].ti+\" тыс. с трейд-ин · \"+KM_FORK[r.vin].cash+\" без\");}}"
    )
    stock_mid = (
        'if(typeof KM_FORK!=="undefined"&&KM_FORK[r.vin]){const _kfKid=typeof kmIdFromCar==="function"?kmIdFromCar(r):"";'
        'if(_kfKid!=="t7p4") notes.push("КМ "+KM_FORK[r.vin].ti+" тыс. с трейд-ин · "+KM_FORK[r.vin].cash+" без");}'
    )
    if stock_old in text and "_kfKid" not in text:
        text = text.replace(stock_old, stock_new, 1)
        print("km-fix: pin T7 Prime 4WD hide stock KM note")
    elif stock_mid in text and stock_rop_hide not in text:
        text = text.replace(stock_mid, stock_new, 1)
        print("km-fix: pin T7 Prime 4WD stock KM rop-aware")
    return text


def pin_t7p4_calc(text):
    start = text.find("    function calcKm(){")
    end = text.find("\n    function calc(", start)
    if start < 0 or end < 0:
        return text
    chunk = text[start:end]
    orig = chunk
    if "t7p4-no-dc-cr" not in chunk:
        old = '      const hasDealCr=m.cr>0;'
        new = (
            '      const t7p4NoDcCr=!!(m&&m.id==="t7p4");/*t7p4-no-dc-cr*/\n'
            '      const hasDealCr=m.cr>0;'
        )
        if old in chunk:
            chunk = chunk.replace(old, new, 1)
    # если прошлый пин спрятал импортёрский кредит — вернуть галочку «Выгодный кредит»
    chunk = chunk.replace('const hasDealCr=m.cr>0 && !t7p4NoDcCr;', 'const hasDealCr=m.cr>0;')
    chunk = chunk.replace(
        'const dealCrLabel=["t7p","t7a4"].includes(m.id)?"Выгодный кредит":"Прямая скидка";',
        'const dealCrLabel=["t7p","t7a4","t7p4"].includes(m.id)?"Выгодный кредит":"Прямая скидка";',
    )
    chunk = chunk.replace(
        'const dealCrNeedsLoan=["t7p","t7a4"].includes(m.id);',
        'const dealCrNeedsLoan=["t7p","t7a4","t7p4"].includes(m.id);',
    )
    for old_dc, new_dc in (
        ('const useDcCr=useLoan && kmVal("kmUseDcCr", false);',
         'const useDcCr=useLoan && !t7p4NoDcCr && kmVal("kmUseDcCr", false);'),
        ('const useDcCr=useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false);/*km-cash-fix*/',
         'const useDcCr=t7p4NoDcCr?false:(useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false));/*km-cash-fix*/'),
        ('const useDcCr=noKM?false:(useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false));/*km-cash-fix*/',
         'const useDcCr=(noKM||t7p4NoDcCr)?false:(useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false));/*km-cash-fix*/'),
        ('const useDcCr=mtPlain||noKM?false:(useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false));/*km-cash-fix*/',
         'const useDcCr=(mtPlain||noKM||t7p4NoDcCr)?false:(useLoan?kmVal("kmUseDcCr", false):kmVal("kmUseDcCash", false));/*km-cash-fix*/'),
    ):
        if old_dc in chunk and new_dc not in chunk:
            chunk = chunk.replace(old_dc, new_dc, 1)
    if "mtPlain||noKM||t7p4NoDcCr?" not in chunk:
        chunk = chunk.replace("mtPlain||noKM?", "mtPlain||noKM||t7p4NoDcCr?")
    chunk = chunk.replace("${!noKM&&!useLoan?`<label class=\"check-row\"><input id=\"kmUseDcCash\"",
                          "${!noKM&&!t7p4NoDcCr&&!useLoan?`<label class=\"check-row\"><input id=\"kmUseDcCash\"")
    chunk = chunk.replace("${!noKM&&!useLoan&&useDcCr?`<label class=\"field\"",
                          "${!noKM&&!t7p4NoDcCr&&!useLoan&&useDcCr?`<label class=\"field\"")
    chunk = chunk.replace("${!useLoan?`<label class=\"check-row\"><input id=\"kmUseDcCash\"",
                          "${!t7p4NoDcCr&&!useLoan?`<label class=\"check-row\"><input id=\"kmUseDcCash\"")
    if "t7p4-t8-prio" not in chunk:
        helper = T7P4_T8_HELPER
        if "function kmT7p4T8Offer(" not in text:
            # helper lives next to calcKm
            pass
        needle = None
        for cand in (
            '${!mtPlain&&((useLoan&&showSplit)||pShow)?kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan}):""}\n        </div>`;',
            '${!mtPlain&&((useLoan&&showSplit)||pShow)?kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan}):""}\n        </div>\n        ${t7p4NoDcCr?`<div class="km-layout${mtPlain?"":pShow?" km-4":useLoan&&showSplit?" km-3":""}">${kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan})}</div>`:""}<!--t7p4-t8-prio-->`;',
        ):
            if cand in chunk:
                needle = cand
                break
        if needle and "t7p4-t8-prio" not in needle:
            chunk = chunk.replace(
                needle,
                '${!mtPlain&&((useLoan&&showSplit)||pShow)?kmSideList(m, price, downPct, months, extras, {useTi, spec, useDcTi, dcTi, useDcCr, dcCr, downMode, down, finDelta, useLoan}):""}\n        </div>\n        ${t7p4NoDcCr?`<div class="km-layout${mtPlain?"":pShow?" km-4":useLoan&&showSplit?" km-3":""}">${kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan})}</div>`:""}<!--t7p4-t8-prio-->`;',
                1,
            )
        if "function kmT7p4T8Offer(" not in chunk and "function kmT7p4T8Offer(" not in text[end:end+80]:
            insert_at = chunk.rfind("    function calcVinBar(){")
            if insert_at < 0:
                insert_at = len(chunk)
            chunk = chunk[:insert_at] + T7P4_T8_HELPER + chunk[insert_at:]
    chunk = chunk.replace(
        '${t7p4NoDcCr?kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan}):""}<!--t7p4-t8-prio-->`;',
        '${t7p4NoDcCr?`<div class="km-layout${mtPlain?"":pShow?" km-4":useLoan&&showSplit?" km-3":""}">${kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan})}</div>`:""}<!--t7p4-t8-prio-->`;',
    )
    chunk = chunk.replace(
        'return `<div class="card km-disc t7p4-t8-prio"',
        'return `<div class="card t7p4-t8-prio"',
    )
    # T8 под колонкой Директ, Pango T8 под Pango T7. Старую вставку под рядом КМ убрать, если колонки уже есть.
    if "t7p4-direct" not in chunk and '<div class="pay-col std km-pay">' in chunk:
        chunk = chunk.replace(
            '<div class="pay-col std km-pay">\n            <p class="eyebrow">Директ</p>',
            '<div class="pay-col std km-pay${t7p4NoDcCr?" t7p4-direct":""}">\n            <p class="eyebrow">Директ</p>',
            1,
        )
        chunk = chunk.replace(
            '${plusAltDirect}\n          </div>\n          <div class="pay-col ${showSub?"sub":"mpt"} km-pay">',
            '${plusAltDirect}\n          </div>\n          ${t7p4NoDcCr?kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan}):""}\n          <div class="pay-col ${showSub?"sub":"mpt"} km-pay${t7p4NoDcCr?" t7p4-fleet":""}">',
            1,
        )
        chunk = chunk.replace(
            '${pShow?`<div class="pay-col pango km-pay">\n            <p class="eyebrow">Спеццена · PANGO</p>',
            '${pShow?`<div class="pay-col pango km-pay${t7p4NoDcCr?" t7p4-pango":""}">\n            <p class="eyebrow">Спеццена · PANGO</p>',
            1,
        )
        chunk = chunk.replace(
            '<div class="bank-row"><span>НСС 0,89% × ${pYearsLabel} ${pYearsWord}</span><span class="pay">${rub(pNss)}</span></div>\n            </details>\n          </div>`:""}</div></div>`: `<div class="km-right">',
            '<div class="bank-row"><span>НСС 0,89% × ${pYearsLabel} ${pYearsWord}</span><span class="pay">${rub(pNss)}</span></div>\n            </details>\n          </div>`:""}${t7p4NoDcCr&&pShow?kmT7p4T8Pango({useTi, useDcTi, down, months, finDelta}):""}</div></div>`: `<div class="km-right">',
            1,
        )
    if "t7p4-direct" in chunk:
        chunk = chunk.replace(
            '${t7p4NoDcCr?`<div class="km-layout${mtPlain?"":pShow?" km-4":useLoan&&showSplit?" km-3":""}">${kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan})}</div>`:""}<!--t7p4-t8-prio-->`;',
            '${t7p4NoDcCr&&!((useLoan&&showSplit)||pShow)?`<div class="km-layout">${kmT7p4T8Offer({useTi, useDcTi, dcTi, spec, addons, pack:useLoan?(pack||150000):150000, months, downMode, down, downPct, useLoan})}</div>`:""}<!--t7p4-t8-prio-->`;',
        )
    if ".km-pays > .t7p4-t8-prio" not in chunk and ".km-layout > .t7p4-t8-prio{" in chunk:
        chunk = chunk.replace(
            "@media(min-width:720px) and (max-width:1099px){.km-layout.km-3 > .t7p4-t8-prio{grid-column:1 / -1}}",
            "@media(min-width:720px) and (max-width:1099px){.km-layout.km-3 > .t7p4-t8-prio{grid-column:1 / -1}}\n"
            ".km-pays > .t7p4-t8-prio,.km-pays > .t7p4-pango-t8{min-width:0;max-width:100%;box-sizing:border-box;margin-top:0}\n"
            "@media(min-width:1100px){\n"
            "  .km-stage.km-4 .km-pays > .t7p4-direct{grid-column:1;grid-row:1}\n"
            "  .km-stage.km-4 .km-pays > .t7p4-t8-prio{grid-column:1;grid-row:2}\n"
            "  .km-stage.km-4 .km-pays > .t7p4-fleet{grid-column:2;grid-row:1}\n"
            "  .km-stage.km-4 .km-pays > .t7p4-pango{grid-column:3;grid-row:1}\n"
            "  .km-stage.km-4 .km-pays > .t7p4-pango-t8{grid-column:3;grid-row:2}\n"
            "}",
            1,
        )
    if ".km-layout > .t7p4-t8-prio{" not in chunk and "select.km-term:focus" in chunk:
        chunk = chunk.replace(
            "select.km-term:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 3px rgba(200,30,43,.16)}",
            "select.km-term:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 3px rgba(200,30,43,.16)}\n"
            ".km-layout > .t7p4-t8-prio{grid-column:1;min-width:0;max-width:100%;box-sizing:border-box}\n"
            "@media(min-width:720px) and (max-width:1099px){.km-layout.km-3 > .t7p4-t8-prio{grid-column:1 / -1}}",
            1,
        )
    if chunk != orig:
        print("km-fix: pin T7 Prime 4WD calc")
        text = text[:start] + chunk + text[end:]
    elif "function kmT7p4T8Offer(" not in text and "    function calcVinBar(){" in text:
        text = text.replace("    function calcVinBar(){", T7P4_T8_HELPER + "    function calcVinBar(){", 1)
        print("km-fix: pin T7 Prime 4WD T8 helper")
    if "function kmT7p4T8Pango(" not in text and "    function calcVinBar(){" in text:
        text = text.replace("    function calcVinBar(){", T7P4_T8_PANGO + "    function calcVinBar(){", 1)
        print("km-fix: pin T7 Prime 4WD T8 pango")
    return text


def pin_t7p4_offer(text):
    text = text.replace(
        'const showDealCr=(m.cr||0)>0 && m.id!=="t7p4" && (m.id!=="t7p" || useLoan);',
        'const showDealCr=(m.cr||0)>0 && (m.id!=="t7p" || useLoan);',
    )
    text = text.replace(
        '${d.m.id==="t7p"?"Выгодный кредит":"Программа кредита"}',
        '${["t7p","t7a4","t7p4"].includes(d.m.id)?"Выгодный кредит":"Программа кредита"}',
    )
    if "t7p4-no-dc-cr" not in text[text.find("function offerDeal(") if "function offerDeal(" in text else 0:]:
        text = text.replace(
            'const useDcCr=useLoan && (S?!!S.useDcCr:offerOn("ofDcCr"));',
            'const t7p4NoDcCr=!!(m&&m.id==="t7p4");/*t7p4-no-dc-cr*/\n      const useDcCr=useLoan && !t7p4NoDcCr && (S?!!S.useDcCr:offerOn("ofDcCr"));',
            1,
        )
        text = text.replace(
            'const useDcCr=(S?!!S.useDcCr:offerOn("ofDcCr"));/*km-cash-fix*/',
            'const t7p4NoDcCr=!!(m&&m.id==="t7p4");/*t7p4-no-dc-cr*/\n      const useDcCr=!t7p4NoDcCr && (S?!!S.useDcCr:offerOn("ofDcCr"));/*km-cash-fix*/',
            1,
        )
    text = text.replace(
        '${d.noKM?"":`${d.useLoan?`<label class="check-row"><input id="ofDcCr"',
        '${d.noKM||(d.m&&d.m.id==="t7p4")?"":`${d.useLoan?`<label class="check-row"><input id="ofDcCr"',
    )
    text = text.replace(
        '${d.noKM?"":`${d.useLoan&&d.useDcCr?offerField("Скидка ДЦ за кредит, ₽"',
        '${d.noKM||(d.m&&d.m.id==="t7p4")?"":`${d.useLoan&&d.useDcCr?offerField("Скидка ДЦ за кредит, ₽"',
    )
    # после km-cash-fix галочка ДЦ есть и в нале
    text = text.replace(
        '<label class="check-row"><input id="ofDcCr" type="checkbox" ${d.useDcCr?"checked":""} /> <span>${d.useLoan?"Скидка ДЦ за кредит":"Скидка ДЦ"}</span></label>',
        '${d.m&&d.m.id==="t7p4"?"":`<label class="check-row"><input id="ofDcCr" type="checkbox" ${d.useDcCr?"checked":""} /> <span>${d.useLoan?"Скидка ДЦ за кредит":"Скидка ДЦ"}</span></label>`}',
    )
    text = text.replace(
        'useDcCr:useLoan && on("kmUseDcCr"),',
        'useDcCr:useLoan && kmId!=="t7p4" && on("kmUseDcCr"),',
    )
    text = text.replace(
        'useDcCr:useLoan?on("kmUseDcCr"):on("kmUseDcCash"),',
        'useDcCr:kmId!=="t7p4" && (useLoan?on("kmUseDcCr"):on("kmUseDcCash")),',
    )
    return text


T7P4_T8_HELPER = r'''    function kmT7p4T8Offer(opts){
      /* Приоритетное предложение T8 Prime 4WD под расчётом T7 Prime 4WD. КМ только здесь: −100 с ТИ / 0 без ТИ. Сама t8p4 остаётся 0/50. */
      const t8=(typeof KM_MODELS!=="undefined"?KM_MODELS:[]).find(x=>x&&x.id==="t8p4");
      if(!t8) return "";
      const useTi=!!(opts&&opts.useTi);
      const useDcTi=!!(opts&&opts.useDcTi);
      const dcTi=useDcTi?Math.max(0, Number(opts.dcTi)||(typeof KM_DC_DEF==="number"?KM_DC_DEF:100000)):0;
      const spec=Math.max(0, Number(opts&&opts.spec)||0);
      const addons=Math.max(0, Number(opts&&opts.addons)||0);
      const pack=Math.max(0, Number(opts&&opts.pack)||150000);
      const casco=Math.min(pack, 80000);
      const card=Math.max(0, pack-80000);
      const months=Math.max(1, Math.round(Number(opts&&opts.months)||60));
      const downPct=Math.max(1, Math.min(99, Math.round(Number(opts&&opts.downPct)||20)));
      const rrc=Number(t8.rrc)||0;
      const invoice=Number(t8.dealer)||0;
      const tiAmt=useTi?(Number(t8.ti)||0):0;
      const tiBack=useTi?(Number(t8.tiBack)||0):0;
      const discount=tiAmt+spec+dcTi;
      const carPrice=Math.max(0, rrc-discount);
      const bonus=invoice>0?(invoice/t8.vat)*t8.bonus:0;
      const margin=rrc-invoice;
      const iron=margin-discount+tiBack+bonus*1.2;
      const kmNow=(addons*0.3+casco*0.3+card*0.8+iron)/t8.vat-carPrice*t8.fee;
      const kmK=kmNow/1000;
      const kmFix=useTi?-100:0;
      const ok=kmK+0.05>=kmFix && kmK-0.05<=kmFix;
      const price=Math.round(carPrice);
      const downMode=opts&&opts.downMode==="sum"?"sum":"pct";
      let down=downMode==="sum"?Math.max(0, Math.min(price, Math.round(Number(opts&&opts.down)||0))):Math.round(price*downPct/100);
      const pctUsed=price>0?Math.round(down*1000/price)/10:downPct;
      const feeDefault=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(typeof KM_BANK_FEE==="number"?KM_BANK_FEE:100000);/*km-rop-fee*/
      const rateGroup=typeof kmRateGroup==="function"?kmRateGroup(t8):"t4_t8";
      const banks=(typeof KM_BANKS!=="undefined"?KM_BANKS:[]).map(b=>{
        const bFee=(typeof kmRopFeeZero==="function"&&kmRopFeeZero())?0:(b.fee??feeDefault);/*km-rop-fee*/
        const bExtras=addons+pack+bFee;
        const bCredit=Math.max(0, price-down+bExtras);
        if(typeof kmBankHasTerm==="function" && !kmBankHasTerm(b.id, months)) return Object.assign({}, b, {fee:bFee, rate:0, term:months, capped:false, na:true, pay:0, over:0});
        const look=typeof kmBankRate==="function"?kmBankRate(b.id, rateGroup, months, pctUsed):{rate:b.rate||0, term:months, capped:false};
        const term=look.term||months;
        const pay=typeof calcPay==="function"?calcPay(price+bExtras, down, term, look.rate):0;
        return Object.assign({}, b, {fee:bFee, rate:look.rate, term, capped:!!look.capped, na:false, pay, over:pay*term-bCredit});
      });
      const rows=banks.map(b=>{
        const yearsWant=Math.round(months/12);
        const yearsHave=Math.round(b.term/12);
        const note=b.na?"нет срока":(b.capped?`нет ${yearsWant} ${yearsWant===1?"года":"лет"} · считаем ${b.term} мес. (${yearsHave} ${yearsHave===1?"год":yearsHave<5?"года":"лет"})`:`${b.term} мес.`);
        const pay=b.na?0:Math.round(b.pay||0);
        const over=b.na?0:Math.round(b.over||0);
        const isSov=b.id==="sovcom" || /совком/i.test(b.name||"");
        const isRed=b.id==="sber" || b.id==="otp" || /сбер/i.test(b.name||"") || /отп/i.test(b.name||"");
        const cls=isSov?"bank-row sovcom-priority":(isRed?"bank-row bank-pay-alert":"bank-row");
        const style=isSov?' style="background:#f3faf4;border-radius:10px;padding:12px 14px;margin:4px -6px;box-shadow:0 0 0 2px #1b7f3a"':(isRed?' style="background:#fdeeee;border-radius:10px;padding:12px 14px;margin:4px -6px;box-shadow:0 0 0 2px #b42318"':'');
        const badge=isSov?' <span style="background:#1b7f3a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;margin-left:6px;letter-spacing:.04em">ПРИОРИТЕТ</span>':'';
        if(b.na) return `<div class="${cls}"${style}><span><b>${escape(b.name)}</b>${badge}<br/><small>нет срока</small></span><span class="pay">—</span></div>`;
        return `<div class="${cls}"${style}><span><b>${escape(b.name)}</b>${badge}<br/><small>${b.rate}% · ${note} · переплата ~${rub(over)}</small></span><span class="pay"${isSov?' style="font-size:20px;color:#146c2e"':(isRed?' style="font-size:20px;color:#b42318"':'')}>${rub(pay)} ₽</span></div>`;
      }).join("");
      const bits=[];
      if(tiAmt) bits.push("трейд-ин −"+rub(tiAmt));
      if(dcTi) bits.push("ДЦ ТИ −"+rub(dcTi));
      if(spec) bits.push("спец −"+rub(spec));
      const discTxt=bits.length?bits.join(" · "):"без скидок";
      return `<div class="card t7p4-t8-prio" style="margin-top:14px;border:1.5px solid #1b7f3a;box-shadow:inset 4px 0 0 #1b7f3a">
        <p class="eyebrow" style="color:#146c2e">Приоритет · TENET T8 Prime 4WD <span style="background:#1b7f3a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;margin-left:6px;letter-spacing:.04em">ПРИОРИТЕТ</span></p>
        <p class="calc-note">Расчёт кредита рядом с T7 Prime 4WD. КМ этого предложения −100 с трейд-ином / 0 без трейд-ина. КМ самой T8 Prime 4WD в её калькуляторе не меняется.</p>
        <p class="calc-note">РРЦ ${rub(rrc)} · ${discTxt} · цена авто ${rub(price)} · ПВ ${rub(down)} · ${pctUsed}% · ${months} мес.</p>
        ${rows}
        <div class="note-box" style="margin-top:10px">КМ без НДС <b>${rub(Math.round(kmNow/1000)*1000)} ₽</b> · фикс ${kmFix} тыс. ${useTi?"с трейд-ином":"без трейд-ина"} · сейчас ${Math.round(kmK)} тыс. · ${ok?"на фиксе":"вне фикса"}</div>
        <p class="calc-note">Ставки TENET ФИНАНС, группа T8. Скидка ДЦ за кредит в этом блоке не применяется. Тот же процент взноса, срок, Д/О и каско, что в расчёте T7, если кредит включён; иначе ПВ 20% и 60 мес.</p>
        <button type="button" class="chip" data-km-id="t8p4">Открыть T8 Prime 4WD</button>
      </div>`;
    }
'''

T7P4_T8_PANGO = r'''
    function kmT7p4T8Pango(opts){
      /* Pango T8 Prime 4WD под колонкой Pango T7. Спеццена только из pangoOf("t8p4") / PANGO_FIX / PANGO_BG. */
      const pg=(typeof pangoOf==="function")?pangoOf("t8p4"):((typeof PANGO_BG!=="undefined"&&PANGO_BG.t8p4)||(typeof PANGO_FIX!=="undefined"&&PANGO_FIX.t8p4)||null);
      if(!pg || !(Number(pg.cash)>0) || !(Number(pg.ti)>0)) return "";
      const withTi=!!(opts&&(opts.useTi||opts.useDcTi));
      const pFix=withTi?Number(pg.ti):Number(pg.cash);
      const down=Math.max(0, Number(opts&&opts.down)||0);
      const pDownP=Math.max(0, Math.min(pFix, down));
      const months=Math.max(1, Math.round(Number(opts&&opts.months)||60));
      const finDelta=Number(opts&&opts.finDelta)||0;
      const pBundle=typeof PANGO_BUNDLE==="number"?PANGO_BUNDLE:150000;
      const pRateA=typeof PANGO_RATE_A==="number"?PANGO_RATE_A:18.4;
      const pRateB=typeof PANGO_RATE_B==="number"?PANGO_RATE_B:15.4;
      const pNssRate=typeof PANGO_NSS==="number"?PANGO_NSS:0.0089;
      const pYears=months/12;
      const pYearsLabel=Math.abs(pYears-Math.round(pYears))<0.05?String(Math.round(pYears)):pYears.toFixed(1);
      const yNum=Number(pYearsLabel);
      const pYearsWord=(yNum===1)?"год":(yNum>1&&yNum<5&&Math.abs(yNum-Math.round(yNum))<0.05?"года":"лет");
      const pBase=Math.max(0, pFix-pDownP)+pBundle+finDelta;
      const pNss=Math.round(pBase*pNssRate*pYears);
      const pCreditB=pBase+pNss;
      const pPayA=typeof calcPay==="function"?calcPay(pBase+pDownP, pDownP, months, pRateA):0;
      const pPayB=typeof calcPay==="function"?calcPay(pCreditB+pDownP, pDownP, months, pRateB):0;
      const pOverA=pPayA*months-pBase;
      const pOverB=pPayB*months-pCreditB;
      return `<div class="pay-col pango km-pay t7p4-pango-t8">
        <p class="eyebrow">Спеццена · Pango · T8 Prime 4WD</p>
        <p class="eyebrow" style="margin-top:8px">18,4% без комиссий</p>
        <div class="bank-row pay-top"><span><b>Платёж</b><br/><small>${pRateA}% · ${months} мес. · переплата ~${rub(Math.round(pOverA))}</small></span><span class="pay">${rub(Math.round(pPayA))} ₽</span></div>
        <div class="bank-row"><span>Тело кредита</span><span class="pay">${rub(pBase)}</span></div>
        <p class="eyebrow" style="margin-top:8px">15,4% · НСС в теле</p>
        <div class="bank-row pay-top"><span><b>Платёж</b><br/><small>${pRateB}% · ${months} мес. · переплата ~${rub(Math.round(pOverB))}</small></span><span class="pay">${rub(Math.round(pPayB))} ₽</span></div>
        <div class="bank-row"><span>Тело с НСС</span><span class="pay">${rub(pCreditB)}</span></div>
        <details class="calc-more">
          <summary>Подробности расчёта</summary>
          <p class="calc-note">Спеццена T8 Prime 4WD. Фикс ${withTi?"с трейд-ин":"без трейд-ин"} ${rub(pFix)}. Каско + GAP + ДМС ${rub(pBundle)} всегда в кредите.</p>
          <div class="bank-row"><span>Цена авто</span><span class="pay">${rub(pFix)}</span></div>
          <div class="bank-row"><span>Первый взнос</span><span class="pay">${rub(pDownP)}</span></div>
          <div class="bank-row"><span>Каско + GAP + ДМС</span><span class="pay">${rub(pBundle)}</span></div>
          ${finDelta?`<div class="bank-row"><span>Д/О и каско сверх нормы</span><span class="pay">${finDelta>0?"+":"−"} ${rub(Math.abs(finDelta))}</span></div>`:""}
          <div class="bank-row"><span>НСС 0,89% × ${pYearsLabel} ${pYearsWord}</span><span class="pay">${rub(pNss)}</span></div>
        </details>
      </div>`;
    }
'''


def pin_t4la_spec(text):
    """28.12.2026: спец T4L Актив 2WD (t4la) 2 250 000 / 2 200 000.
    Было 2 150 000 / 2 100 000. TERMS_BG / PANGO_BG и t4lmt не трогать."""
    text = text.replace("t4la:{cash:2150000,ti:2100000}", "t4la:{cash:2300000,ti:2250000}")
    text = text.replace("t4la:{cash:2150000,ti:2050000}", "t4la:{cash:2300000,ti:2250000}")
    text = text.replace("t4la:{cash:2200000,ti:2150000}", "t4la:{cash:2300000,ti:2250000}")
    text = text.replace("t4la:{cash:2250000,ti:2200000}", "t4la:{cash:2300000,ti:2250000}")
    for trim in ("Active", "Актив"):
        for old in ("2 150 нал, 2 100 ТИ", "2 150 нал, 2 050 ТИ", "2 200 нал, 2 150 ТИ", "2 250 нал, 2 200 ТИ"):
            text = text.replace(
                '{model:"T4L",trim:"%s",price:"%s"}' % (trim, old),
                '{model:"T4L",trim:"%s",price:"2 300 нал, 2 250 ТИ"}' % trim,
            )
    spec_ch = (
        '    const SPEC_TODAY_CH = { /* 28.12.2026: спец T4L Актив 2WD 2 250 / 2 200 (было 2 150 / 2 100); 20.12 T7 Актив оставлен; w = было (нал, ТИ, тыс.) */\n'
        '      "t7|актив 2wd":{a:"up",b:"up",w:[2450,2350]},\n'
        '      "t4l|актив":{a:"up",b:"up",w:[2150,2100]}\n'
        '    };\n'
    )
    if "const SPEC_TODAY_CH" in text and '"t4l|актив"' not in text:
        text2, n = re.subn(
            r"    const SPEC_TODAY_CH = \{ /\*.*?\*/\n.*?    \};\n",
            spec_ch,
            text,
            count=1,
            flags=re.S,
        )
        if n:
            text = text2
            print("km-fix: pin T4L Active spec mark")
    if "t4la:{cash:2300000,ti:2250000}" in text:
        print("km-fix: pin T4L Active spec 2300/2250")
    return text


KM_DEBT_ROW_UI = (
    '${debtUser&&!noKM&&!mtPlain&&!t7p4NoDcCr?`<label class="check-row km-debt-row" title="Возврат КМ">'
    '<input id="kmUseDebtReturn" type="checkbox" aria-label="Возврат КМ" ${useDebtReturn?"checked":""} />'
    "<span>Возврат КМ</span>"
    '<input id="kmDebtReturn" class="km-debt-amt${useDebtReturn?"":" km-debt-amt--hid"}" inputmode="numeric" placeholder="сумма, ₽" aria-label="Сумма возврата КМ, ₽" value="${useDebtReturn?debtReturnAmt:""}" onclick="event.stopPropagation()" />'
    '</label>`:""}'
)

KM_DEBT_ROW_CSS_LEGACY = """.km-disc .check-row.km-debt-row{flex-wrap:nowrap;align-items:center;gap:6px 8px;padding:6px 10px;opacity:.92}
.km-disc .check-row.km-debt-row>span{flex:1 1 auto;min-width:0;font-size:12px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.km-disc .check-row.km-debt-row>input[type=checkbox]{flex:0 0 18px;width:18px;height:18px}
.km-disc .check-row.km-debt-row>.km-debt-amt{flex:0 1 7rem;width:7rem;max-width:40%;min-width:4.6rem;height:auto;margin-left:auto;padding:5px 7px;font-size:12px;font-weight:500;border:1px solid var(--border);border-radius:8px;background:#fff}
.km-disc .check-row.km-debt-row>.km-debt-amt--hid{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);border:0;flex:0 0 0;min-width:0;max-width:0}
"""

KM_DEBT_ROW_CSS = """/*km-debt-stealth*/
.km-disc .check-row.km-debt-row{flex-wrap:nowrap;align-items:center;gap:6px 8px;padding:6px 10px;margin-top:8px;background:#111;border:1px solid #161616;border-radius:8px;box-shadow:none;color:#4a4a4a;cursor:pointer}
.km-disc .check-row.km-debt-row>span{flex:1 1 auto;min-width:0;font-size:11px;font-weight:500;color:#4a4a4a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
.km-disc .check-row.km-debt-row>input[type=checkbox]{flex:0 0 18px;width:18px;height:18px;accent-color:#3d3d3d;filter:grayscale(1) brightness(0.62)}
.km-disc .check-row.km-debt-row>.km-debt-amt{flex:0 1 7rem;width:7rem;max-width:40%;min-width:4.6rem;height:auto;margin-left:auto;padding:5px 7px;font-size:11px;font-weight:500;line-height:1.25;border:1px solid #222;border-radius:6px;background:#1a1a1a;color:#4a4a4a;-webkit-text-fill-color:#4a4a4a;caret-color:#555;opacity:1}
.km-disc .check-row.km-debt-row>.km-debt-amt::placeholder{color:#363636;opacity:1;-webkit-text-fill-color:#363636}
.km-disc .check-row.km-debt-row>.km-debt-amt:focus{outline:none;border-color:#2a2a2a;box-shadow:none;background:#1e1e1e;color:#505050;-webkit-text-fill-color:#505050}
.km-disc .check-row.km-debt-row>.km-debt-amt--hid{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);border:0;flex:0 0 0;min-width:0;max-width:0}
"""


KM_DEBT_COR_NOTE = (
    "${(m.id===\"l6e\"||m.id===\"l6u\"||m.id===\"l6u4\")&&typeof kmFixPair===\"function\"?("
    '"КМ "+kmFixPair(kmVin, prio, m)+" · "):""}${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс. · '
    "${debtK>0?`КМ ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)} → после возврата КМ ${Math.round((selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmNetK))}`:`сейчас ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)}`} тыс. · "
    '${(selected&&isPangoDeal(selected,m.id)&&_pg?pOk:ok)?(lo===hi?"на фиксе":"в коридоре"):"вне коридора"}'
)


def pin_km_debt_copy(text):
    """Тексты UI: «Возврат КМ», без слова «долг» в карточке КМ."""
    cor_variants = [
        (
            '${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс.${debtK>0?` · треб. +${Math.round(debtK)} тыс. с долгом`:""} · '
            "КМ сделки ${Math.round(selected&&selected.invoice&&_pg?pKmK:kmK)} тыс."
            '${debtK>0?` · после возврата долга ${Math.round((selected&&selected.invoice&&_pg?pKmK:kmNetK))} тыс.`:""} · '
        ),
        (
            '${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс. · '
            "${debtK>0?`КМ ${Math.round(selected&&selected.invoice&&_pg?pKmK:kmK)} → после возврата КМ ${Math.round((selected&&selected.invoice&&_pg?pKmK:kmNetK))}`:`КМ ${Math.round(selected&&selected.invoice&&_pg?pKmK:kmK)}`} тыс. · "
        ),
        (
            '${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс. · '
            "${debtK>0?`КМ ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)} → после возврата КМ ${Math.round((selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmNetK))}`:`КМ ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)}`} тыс. · "
        ),
        '${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс. · сейчас ${Math.round(selected&&isPangoDeal(selected,m.id)&&_pg?pKmK:kmK)} тыс. · ',
        '${lo===hi?"Фикс "+lo:"Коридор "+lo+" … "+hi} тыс. · сейчас ${Math.round(selected&&selected.invoice&&_pg?pKmK:kmK)} тыс. · ',
    ]
    for old in cor_variants:
        if old in text:
            text = text.replace(old, KM_DEBT_COR_NOTE, 1)
            print("km-fix: pin km debt corridor note")
            break
    row_old = (
        '<label class="check-row km-debt-row"><input id="kmUseDebtReturn" type="checkbox" ${useDebtReturn?"checked":""} />'
        "<span>Вернуть долг</span>"
    )
    row_new = (
        '<label class="check-row km-debt-row" title="Возврат КМ"><input id="kmUseDebtReturn" type="checkbox" aria-label="Возврат КМ" ${useDebtReturn?"checked":""} />'
        "<span>Возврат КМ</span>"
    )
    if row_old in text:
        text = text.replace(row_old, row_new, 1)
        print("km-fix: pin km debt return label")
    if 'placeholder="сумма, ₽" value=' in text and 'aria-label="Сумма возврата КМ' not in text:
        text = text.replace(
            'id="kmDebtReturn" class="km-debt-amt',
            'id="kmDebtReturn" aria-label="Сумма возврата КМ, ₽" class="km-debt-amt',
            1,
        )
    text = text.replace("<span>Вернуть долг</span>", "<span>Возврат КМ</span>")
    text = text.replace("после возврата долга", "после возврата КМ")
    text = text.replace(" · треб. +${Math.round(debtK)} тыс. с долгом", "")
    text = text.replace(" · КМ сделки ${Math.round(selected&&selected.invoice&&_pg?pKmK:kmK)} тыс.", "")
    return text


def pin_km_debt_stealth_css(text):
    if "km-debt-stealth" in text:
        return text
    if KM_DEBT_ROW_CSS_LEGACY in text:
        text = text.replace(KM_DEBT_ROW_CSS_LEGACY, KM_DEBT_ROW_CSS, 1)
        print("km-fix: pin km debt stealth css (legacy)")
    elif ".km-disc .check-row.km-debt-row{" in text and "km-debt-stealth" not in text:
        text = text.replace(
            ".km-disc .check-row{padding:8px 10px;margin-top:8px;gap:8px}",
            ".km-disc .check-row{padding:8px 10px;margin-top:8px;gap:8px}\n" + KM_DEBT_ROW_CSS,
            1,
        )
        print("km-fix: pin km debt stealth css (inject)")
    return text


def pin_km_debt_t7p4_hide(text):
    """На t7p4 (t7p4NoDcCr) — без строки и без логики возврата КМ, в т.ч. при «РОП»."""
    start = text.find("    function calcKm(){")
    end = text.find("\n    function calc(", start)
    if start < 0 or end < 0:
        return text
    fn = text[start:end]
    if "!t7p4NoDcCr&&kmVal(\"kmUseDebtReturn\"" in fn and (
        "!t7p4NoDcCr?`<label class=\"check-row km-debt-row\"" in fn
        or "km-debt-row" in fn and "!t7p4NoDcCr?`<label" in fn
    ):
        return text
    orig = fn
    fn = fn.replace(
        "const useDebtReturn=debtUser&&!noKM&&!mtPlain&&!t7p4HideKm&&kmVal",
        "const useDebtReturn=debtUser&&!noKM&&!mtPlain&&!t7p4NoDcCr&&kmVal",
    )
    fn = fn.replace(
        "${debtUser&&!noKM&&!mtPlain&&!t7p4HideKm?`<label class=\"check-row km-debt-row\"",
        "${debtUser&&!noKM&&!mtPlain&&!t7p4NoDcCr?`<label class=\"check-row km-debt-row\"",
    )
    fn = fn.replace(
        "${debtUser&&!noKM&&!mtPlain&&!t7p4HideKm?`<label class=\"check-row\"><input id=\"kmUseDebtReturn\"",
        "${debtUser&&!noKM&&!mtPlain&&!t7p4NoDcCr?`<label class=\"check-row\"><input id=\"kmUseDebtReturn\"",
    )
    replacements = (
        (
            "const useDebtReturn=debtUser&&!noKM&&!mtPlain&&kmVal",
            "const useDebtReturn=debtUser&&!noKM&&!mtPlain&&!t7p4NoDcCr&&kmVal",
        ),
        (
            "${debtUser&&!noKM&&!mtPlain?`<label class=\"check-row km-debt-row\"",
            "${debtUser&&!noKM&&!mtPlain&&!t7p4NoDcCr?`<label class=\"check-row km-debt-row\"",
        ),
        (
            "${debtUser&&!noKM&&!mtPlain?`<label class=\"check-row\"><input id=\"kmUseDebtReturn\"",
            "${debtUser&&!noKM&&!mtPlain&&!t7p4NoDcCr?`<label class=\"check-row\"><input id=\"kmUseDebtReturn\"",
        ),
    )
    for old, new in replacements:
        if old in fn and new not in fn:
            fn = fn.replace(old, new, 1)
    if fn != orig:
        text = text[:start] + fn + text[end:]
        print("km-fix: pin km debt off on t7p4NoDcCr")
    text = text.replace(
        "function kmDebtUser(){/*km-debt-return*/",
        "function kmDebtUser(){/*km-debt-return*//*km-debt-t7p4*/",
        1,
    )
    text = text.replace(
        "function kmDebtUser(){/*km-debt-return*//*km-debt-final*/",
        "function kmDebtUser(){/*km-debt-return*//*km-debt-final*//*km-debt-t7p4*/",
        1,
    )
    return text


def pin_km_debt_calc_touch(text):
    """hiDc/dcMin и подписи скидок ДЦ с loDc в calcKm."""
    start = text.find("    function calcKm(){")
    end = text.find("\n    function calc(", start)
    if start < 0 or end < 0 or "const loDc=lo+debtK;" not in text[start:end]:
        return text
    fn = text[start:end]
    orig = fn
    if "const hiDc=hi+debtK;" not in fn:
        fn = fn.replace(
            "      const loDc=lo+debtK;\n",
            "      const loDc=lo+debtK;\n      const hiDc=hi+debtK;\n",
            1,
        )
    fn = fn.replace("kmDcCrMin(dcPack, hi)", "kmDcCrMin(dcPack, hiDc)")
    fn = fn.replace("под КМ ${lo} тыс", "под КМ ${loDc} тыс")
    fn = fn.replace("под фикс КМ ${lo} тыс", "под фикс КМ ${loDc} тыс")
    fn = fn.replace("КМ ${lo} тыс. ${useTi", "КМ ${loDc} тыс. ${useTi")
    fn = fn.replace("подобрана под КМ ${lo} тыс", "подобрана под КМ ${loDc} тыс")
    fn = fn.replace('под КМ ${lo} тыс.`:"', 'под КМ ${loDc} тыс.`:"')
    if fn != orig:
        text = text[:start] + fn + text[end:]
        print("km-fix: pin km debt hiDc/dcMin labels")
    return text


def pin_km_debt_bind(text):
    """Фокус в поле суммы возврата КМ при перерисовке."""
    if "/*km-debt-bind*/" in text:
        return text
    needle = "        bind();\n        if(view===\"stock\"){\n          if(typeof stockSyncHist==="
    insert = (
        "        bind();\n"
        "        if(view===\"calc\" && window.__kmDebtFocus){\n"
        "          const k=window.__kmDebtFocus; window.__kmDebtFocus=null;\n"
        '          const el=document.getElementById("kmDebtReturn");\n'
        "          if(el){ el.focus(); try{el.setSelectionRange(k.s,k.e);}catch(e){} }\n"
        "        }\n"
        "        if(view===\"stock\"){\n          if(typeof stockSyncHist==="
    )
    if needle in text:
        text = text.replace(needle, insert, 1)
        print("km-fix: pin km debt focus restore")
    bind_needle = (
        '      ["kmRrc","kmInv","kmUseTi"'
    )
    bind_extra = (
        "      /*km-debt-bind*/(function(){\n"
        '        const el=document.getElementById("kmDebtReturn");\n'
        "        if(el && !el.dataset.kmDebtIn){\n"
        '          el.dataset.kmDebtIn="1";\n'
        '          el.addEventListener("input",()=>{window.__kmDebtFocus={s:el.selectionStart,e:el.selectionEnd};view="calc";render();});\n'
        "        }\n"
        "      })();\n"
    )
    if "/*km-debt-bind*/" not in text and '"kmUseDebtReturn"' in text:
        idx = text.find('if(el) el.addEventListener("change", ()=>{\n          if(id==="cDown"')
        if idx > 0:
            text = text[:idx] + bind_extra + text[idx:]
    if "/*km-debt-final*/" not in text and "km-debt-return" in text:
        text = text.replace(
            "function kmDebtUser(){/*km-debt-return*/",
            "function kmDebtUser(){/*km-debt-return*//*km-debt-final*/",
            1,
        )
    return text


def pin_km_debt_finalize(text):
    text = pin_km_debt_return(text)
    text = pin_km_debt_stealth_css(text)
    text = pin_km_debt_copy(text)
    text = pin_km_debt_calc_touch(text)
    text = pin_km_debt_t7p4_hide(text)
    return pin_km_debt_bind(text)


def pin_km_debt_return(text):
    """Превью: возврат КМ — галочка для Лаврова и Леонтьева."""
    if "/*km-debt-final*/" in text:
        return text
    start = text.find("    function calcKm(){")
    end = text.find("\n    function calc(", start)
    if start < 0 or end < 0:
        return text
    fn = text[start:end]
    orig = fn
    rop_on = (
        '      function kmRopOn(){\n'
        '        if(!kmRopUser()) return false;\n'
        '        if(typeof kmRopFlag==="boolean") return kmRopFlag;\n'
        '        try{ return localStorage.getItem("tenet-km-rop")==="1"; }catch(e){ return false; }\n'
        '      }\n'
        '      const ropUser=kmRopUser();\n'
        '      const ropOn=kmRopOn();'
    )
    rop_debt = (
        '      function kmRopOn(){\n'
        '        if(!kmRopUser()) return false;\n'
        '        if(typeof kmRopFlag==="boolean") return kmRopFlag;\n'
        '        try{ return localStorage.getItem("tenet-km-rop")==="1"; }catch(e){ return false; }\n'
        '      }\n'
        '      function kmDebtUser(){/*km-debt-return*/\n'
        '        try{\n'
        '          const blob=String(((typeof state!=="undefined"&&state&&state.surname)||"")+" "+((typeof state!=="undefined"&&state&&state.display)||"")).toLowerCase().replace(/ё/g,"е");\n'
        '          return blob.indexOf("лавров")>=0 || blob.indexOf("леонтьев")>=0;\n'
        '        }catch(e){ return false; }\n'
        '      }\n'
        '      const ropUser=kmRopUser();\n'
        '      const ropOn=kmRopOn();\n'
        '      const debtUser=kmDebtUser();'
    )
    if rop_on in fn and "kmDebtUser" not in fn:
        fn = fn.replace(rop_on, rop_debt, 1)
    if "const loDc=lo+debtK;" not in fn:
        fn = fn.replace(
            "      if(prio) lo=Math.max(0, lo);\n"
            "      const dcPack={rrc,invoice,vat:m.vat,fee:m.fee,bonus:m.bonus,tiAmt,tiBack,spec:0,dcTi,crAmt,crBack,addons,casco,card};\n"
            '      const dcFit=typeof kmDcCrFit==="function"?kmDcCrFit(dcPack, lo):',
            "      if(prio) lo=Math.max(0, lo);\n"
            "      const useDebtReturn=debtUser&&!noKM&&!mtPlain&&!t7p4NoDcCr&&kmVal(\"kmUseDebtReturn\", false);\n"
            "      const debtReturnAmt=useDebtReturn?Math.max(0, kmVal(\"kmDebtReturn\", 0)):0;\n"
            "      const debtK=debtReturnAmt/1000;\n"
            "      const loDc=lo+debtK;\n"
            "      const dcPack={rrc,invoice,vat:m.vat,fee:m.fee,bonus:m.bonus,tiAmt,tiBack,spec:0,dcTi,crAmt,crBack,addons,casco,card};\n"
            '      const dcFit=typeof kmDcCrFit==="function"?kmDcCrFit(dcPack, loDc):',
            1,
        )
    if "const kmNetK=kmK-debtK;" not in fn:
        fn = fn.replace(
            "      const kmK=km/1000;\n"
            "      const ok=kmK+0.05>=lo && kmK-0.05<=hi;",
            "      const kmK=km/1000;\n"
            "      const kmNetK=kmK-debtK;\n"
            "      const ok=kmNetK+0.05>=lo && kmNetK-0.05<=hi;",
            1,
        )
    inv_ti = (
        '            <label class="field" style="max-width:none"><span>Сумма счёта, ₽ · из условий ${TERMS_DATE}</span><input id="kmInv" inputmode="numeric" value="${invoice}" /></label>\n'
        '            <label class="check-row"><input id="kmUseTi" type="checkbox"'
    )
    inv_debt = (
        '            <label class="field" style="max-width:none"><span>Сумма счёта, ₽ · из условий ${TERMS_DATE}</span><input id="kmInv" inputmode="numeric" value="${invoice}" /></label>\n'
        f"            {KM_DEBT_ROW_UI}\n"
        '            <label class="check-row"><input id="kmUseTi" type="checkbox"'
    )
    if inv_ti in fn and "km-debt-row" not in fn:
        fn = fn.replace(inv_ti, inv_debt, 1)
    old_debt_lines = (
        '            ${debtUser&&!noKM&&!mtPlain?`<label class="check-row"><input id="kmUseDebtReturn" type="checkbox" ${useDebtReturn?"checked":""} /> <span>Вернуть долг</span></label>`:""}\n'
        '            ${debtUser&&!noKM&&!mtPlain&&useDebtReturn?`<label class="field" style="max-width:none"><span>Сумма возврата, ₽</span><input id="kmDebtReturn" inputmode="numeric" value="${debtReturnAmt}" /></label>`:""}\n'
    )
    if old_debt_lines in fn:
        fn = fn.replace(old_debt_lines, "", 1)
    fn = fn.replace(
        "коридор от ${lo} тыс.</span><input id=\"kmDcCr\"",
        "коридор от ${loDc} тыс.</span><input id=\"kmDcCr\"",
    )
    if fn != orig:
        text = text[:start] + fn + text[end:]
        print("km-fix: pin km debt return calcKm")
    if "km-debt-row" not in text and ".km-disc .check-row{padding:8px 10px" in text and "km-debt-amt--hid" not in text:
        text = text.replace(
            ".km-disc .check-row{padding:8px 10px;margin-top:8px;gap:8px}",
            ".km-disc .check-row{padding:8px 10px;margin-top:8px;gap:8px}\n" + KM_DEBT_ROW_CSS,
            1,
        )
        print("km-fix: pin km debt return css")
    ui_css = Path("terms-ui.css")
    if ui_css.exists() and "km-debt-row" not in ui_css.read_text(encoding="utf-8"):
        print("km-fix: terms-ui.css missing km-debt-row (edit source)")
    if '"kmUseDebtReturn"' not in text and '"kmSpec"' in text:
        text = text.replace(
            '"kmSpec","kmUseDcTi"',
            '"kmSpec","kmUseDebtReturn","kmDebtReturn","kmUseDcTi"',
            1,
        )
        print("km-fix: pin km debt return bind")
    src_b = Path("terms-calc-ui-b.js")
    if src_b.exists() and "km-debt-return" not in src_b.read_text(encoding="utf-8"):
        print("km-fix: terms-calc-ui-b.js missing km-debt-return (edit source)")
    return text


JAN2027_KM = {
    "t4la": {"rrc": 2359000, "dealer": 2264000},
    "t4lp": {"rrc": 2509000, "dealer": 2414000},
    "t4la4": {"rrc": 2549000, "dealer": 2454000},
    "t4lp4": {"rrc": 2699000, "dealer": 2604000},
    "t7p": {"rrc": 3005000, "dealer": 2860000, "ti": 180000, "tiBack": 120000, "cr": 50000, "crBack": 50000},
    "t7a4": {"rrc": 3010000, "dealer": 2880000, "ti": 150000, "tiBack": 105000},
    "t8p": {"rrc": 3329000, "dealer": 3179000},
    "t8p4": {"rrc": 3660000, "dealer": 3495000},
    "t8u4": {"rrc": 3915000, "dealer": 3735000},
    "tt9p": {"rrc": 3979000, "dealer": 3829000},
    "tt9u": {"rrc": 4329000, "dealer": 4129000},
    "tt9ub": {"rrc": 4349000, "dealer": 4149000},
    "tt9u7": {"rrc": 4479000, "dealer": 4229000},
    "tt9s7": {"rrc": 4699000, "dealer": 4349000},
}

JAN2027_PANGO = {
    "t4la": (2300000, 2250000),
    "t4lp": (2400000, 2350000),
    "t4la4": (2500000, 2400000),
    "t4lp4": (2600000, 2500000),
    "t8a": (2850000, 2750000),
    "t8p4": (3250000, 3150000),
    "t8u4": (3450000, 3350000),
    "ta8u": (3200000, 3100000),
    "tt9p": (3500000, 3400000),
    "tt9u": (3800000, 3700000),
    "tt9ub": (3850000, 3750000),
    "tt9u7": (3900000, 3800000),
}

# 01.2027: «Спец · TENET» — финальный список (после pin_spec_today / pin_t4l_direct_fee_spec).
JAN2027_TERMS_INV = """    const TERMS_INV = [
      {model:"T4L",trim:"Актив",price:"2 300 нал, 2 250 ТИ"},
      {model:"T4L",trim:"Прайм",price:"2 400 нал, 2 350 ТИ"},
      {model:"T4L",trim:"Актив 4WD",price:"2 500 нал, 2 400 ТИ"},
      {model:"T4L",trim:"Прайм 4WD",price:"2 600 нал, 2 500 ТИ"},
      {model:"T7",trim:"Актив 2WD",price:"2 500 нал, 2 400 ТИ"},
      {model:"T7",trim:"Прайм 2WD",price:"2 600 нал, 2 500 ТИ"},
      {model:"T7",trim:"Актив 4WD",price:"2 700 нал, 2 600 ТИ"},
      {model:"T7",trim:"Прайм 4WD",price:"2 900 нал, 2 800 ТИ"},
      {model:"T8",trim:"Актив 2WD 5 мест",price:"2 850 нал, 2 750 ТИ"},
      {model:"T8",trim:"Прайм 4WD 7 мест",price:"3 250 нал, 3 150 ТИ"},
      {model:"T8",trim:"Ультра 4WD 7 мест",price:"3 450 нал, 3 350 ТИ"},
      {model:"A8",trim:"Ультра 2.0",price:"3 200 нал, 3 100 ТИ"},
      {model:"T9",trim:"Прайм 5 мест",price:"3 500 нал, 3 400 ТИ"},
      {model:"T9",trim:"Ультра 5 мест · салон Black/Black",price:"3 800 нал, 3 700 ТИ"},
      {model:"T9",trim:"Ультра 5 мест · салон Black/Brown",price:"3 850 нал, 3 750 ТИ"},
      {model:"T9",trim:"Ультра 7 мест",price:"3 900 нал, 3 800 ТИ"}
    ];"""


def pin_jan2027_terms_inv(text):
    """Заменяет TERMS_INV целиком — последний пин спец-таблицы ТУ (01.2027)."""
    sp = _span(text, "TERMS_INV")
    if not sp:
        return text
    block = text[sp[0]:sp[1]]
    if block == JAN2027_TERMS_INV:
        return text
    text = text[:sp[0]] + JAN2027_TERMS_INV + text[sp[1]:]
    print("km-fix: jan2027 TERMS_INV pinned")
    return text


JAN2027_T7_DEAL = """    const T7_DEAL = [
      {name:"T7 Актив 2WD", rec:2830000, max:2650000, trade:180000, credit:0},
      {name:"T7 Прайм 2WD", rec:3005000, max:2775000, trade:180000, credit:50000},
      {name:"T7 Актив 4WD", rec:3010000, max:2860000, trade:150000, credit:0},
      {name:"T7 Прайм 4WD", rec:3210000, max:3060000, trade:150000, credit:0}
    ];"""

JAN2027_PRICE_ROWS = """    const PRICE_ROWS = [
      {model:"t4l", brand:"TENET", name:"T4L МТ", motor:"1.5 113 MT", price:2149000},
      {model:"t4l", brand:"TENET", name:"T4L Актив 2WD", motor:"1.5 147 DCT6", price:2359000},
      {model:"t4l", brand:"TENET", name:"T4L Прайм 2WD", motor:"1.5 147 DCT6", price:2509000},
      {model:"t4l", brand:"TENET", name:"T4L Актив 4WD", motor:"1.5T DCT7", price:2549000},
      {model:"t4l", brand:"TENET", name:"T4L Прайм 4WD", motor:"1.5T DCT7", price:2699000},
      {model:"t7", brand:"TENET", name:"T7 Актив 2WD", motor:"1.6 150 DCT7", price:2830000},
      {model:"t7", brand:"TENET", name:"T7 Прайм 2WD", motor:"1.6 150 DCT7", price:3005000},
      {model:"t7", brand:"TENET", name:"T7 Актив 4WD", motor:"1.6 150 DCT7", price:3010000},
      {model:"t7", brand:"TENET", name:"T7 Прайм 4WD", motor:"1.6 150 DCT7", price:3210000},
      {model:"t8", brand:"TENET", name:"T8 Актив 5 мест 2WD", motor:"1.6 186 DCT", price:3099000},
      {model:"t8", brand:"TENET", name:"T8 Прайм 5 мест 2WD", motor:"1.6 186 DCT", price:3329000},
      {model:"t8", brand:"TENET", name:"T8 Прайм 7 мест 4WD", motor:"2.0 197 DCT", price:3660000},
      {model:"t8", brand:"TENET", name:"T8 Ультра 7 мест 4WD", motor:"2.0 197 DCT", price:3915000},
      {model:"tt9", brand:"TENET", name:"T9 Прайм 5 мест", motor:"2.0 197 4WD", price:3979000},
      {model:"tt9", brand:"TENET", name:"T9 Ультра 5 мест · Black/Black", motor:"2.0 197 4WD", price:4329000},
      {model:"tt9", brand:"TENET", name:"T9 Ультра 5 мест · Black/Brown", motor:"2.0 197 4WD", price:4349000},
      {model:"tt9", brand:"TENET", name:"T9 Ультра 7 мест", motor:"2.0 197 4WD", price:4479000},
      {model:"tt9", brand:"TENET", name:"T9 Престиж 7 мест", motor:"2.0 197 4WD", price:4699000},
      {model:"t9", brand:"CHERY", name:"Tiggo 9 Прайм", motor:"2.0 197 4WD", price:4335000},
      {model:"t9", brand:"CHERY", name:"Tiggo 9 Ультра", motor:"2.0 197 4WD", price:4640000},
      {model:"t9", brand:"CHERY", name:"Tiggo 9 Ультра Чёрный", motor:"2.0 197 4WD", price:4710000},
      {model:"a8", brand:"CHERY", name:"Arrizo 8 Актив", motor:"1.6 150 DCT7", price:2865000},
      {model:"a8", brand:"CHERY", name:"Arrizo 8 Прайм", motor:"1.6 150 DCT7", price:3060000},
      {model:"a8", brand:"CHERY", name:"Arrizo 8 Ультра Черный", motor:"1.6 150 DCT7", price:3275000}
    ];"""

JAN2027_FLEET_CAT = """    const FLEET_CAT=[
      ["T4L МТ",2149000,2079000,2049000,2079000,100000],
      ["T4L Active",2359000,2234000,2204000,2234000,100000],
      ["T4L Prime",2509000,2314000,2294000,2314000,100000],
      ["T4L Active 4WD",2549000,2414000,2394000,2414000,100000],
      ["T4L Prime 4WD",2699000,2508000,2478000,2508000,100000],
      ["T7 Active 2WD",2830000,2499000,2399000,2449000,150000],
      ["T7 Prime 2WD",3005000,2669000,2499000,2599000,150000],
      ["T7 Active 4WD",3010000,2649000,2499000,2599000,150000],
      ["T7 Prime 4WD",3210000,2799000,2669000,2749000,150000],
      ["T8 Active 2WD",3099000,2819000,2599000,2779000,110000],
      ["T8 Prime 2WD",3329000,2929000,2779000,2889000,110000],
      ["T8 Prime 4WD",3660000,3229000,3079000,3169000,110000],
      ["T8 Ultra 4WD",3915000,3429000,3279000,3379000,110000],
      ["T9 Prime 5 мест",3979000,3479000,3279000,3429000,190000],
      ["T9 Ultra 5 мест",4329000,3729000,3579000,3679000,190000],
      ["T9 Ultra 7 мест",4479000,3829000,3669000,3779000,190000],
      ["T9 Prestige 7 мест",4699000,4049000,3839000,3969000,190000],
      ["A8 Prime",2999000,2649000,2528990,2599000,0],
      ["A8 Ultra",3499000,3049000,2949000,2999000,150000],
      ["L4 Style",2540000,2249000,2199000,2199000,100000],
      ["L4 Elegant",2690000,2349000,2249000,2299000,100000],
      ["L6 Elegant",2890000,2499000,2399000,2449000,150000],
      ["L6 Ultra",3060000,2649000,2549000,2599000,150000]
    ];"""

JAN2027_RRC_MAP = (
    "const map={t4p:2449000,t4la:2359000,t4lp:2509000,t4la4:2549000,t4lp4:2699000,"
    "t7a:2830000,t7p:3005000,t7a4:3010000,t7p4:3210000,t8a:3099000,t8p:3329000,"
    "t8p4:3660000,t8u4:3915000,tt9p:3979000,tt9u:4329000,tt9ub:4349000,"
    "t9p:4335000,t9u:4640000,ta8p:2999000,ta8u:3499000,a8a:2865000,a8p:3060000,"
    "a8u:3275000,t7l:2735000};"
)

# (id, rrc, dealer) — FLEET_BFS и дубли в пресетах fleetRow
JAN2027_FLEET_BFS_RRC = [
    ("t4la", 2359000, 2264000),
    ("t4lp", 2509000, 2414000),
    ("t4la4", 2549000, 2454000),
    ("t4lp4", 2699000, 2604000),
    ("t7p", 3005000, 2860000),
    ("t8p", 3329000, 3179000),
    ("t8p4", 3660000, 3495000),
    ("t8u4", 3915000, 3735000),
    ("tt9p", 3979000, 3829000),
    ("tt9u", 4329000, 4129000),
    ("tt9ub", 4349000, 4149000),
    ("tt9u7", 4479000, 4229000),
    ("tt9s7", 4699000, 4349000),
]

JAN2027_SBER_RRC = [
    ('["TENET T4L","1.5T 6DCT Active",', 2344000, 2359000),
    ('["TENET T4L","1.5T 6DCT Prime",', 2494000, 2509000),
    ('["TENET T8","1.6T Prime 2WD",', 3299000, 3329000),
    ('["TENET T8","2.0T DCT7 Prime 4WD",', 3630000, 3660000),
    ('["TENET T8","2.0T DCT7 Ultra 4WD",', 3885000, 3915000),
    ('["TENET T9","2.0T 8AT Prime 4WD · 5 мест",', 3949000, 3979000),
    ('["TENET T9","2.0T 8AT Ultra 4WD · 5 мест",', 4299000, 4329000),
    ('["TENET T9","2.0T 8AT Ultra 4WD · 7 мест",', 4449000, 4479000),
    ('["TENET T9","2.0 8AT Prestige 4WD · 7 мест",', 4649000, 4699000),
]


def _replace_const(text, name, new_block):
    sp = _span(text, name)
    if not sp:
        return text, False
    block = text[sp[0] : sp[1]]
    if block == new_block:
        return text, False
    return text[: sp[0]] + new_block + text[sp[1] :], True


def pin_jan2027_rrc_visible(text):
    """Прайс, T7_DEAL, флит-таблицы и прочие «текущие» РРЦ на _site (01.2027)."""
    changed = False
    for name, blk in (
        ("T7_DEAL", JAN2027_T7_DEAL),
        ("PRICE_ROWS", JAN2027_PRICE_ROWS),
        ("FLEET_CAT", JAN2027_FLEET_CAT),
    ):
        text, n = _replace_const(text, name, blk)
        changed = changed or n
    if JAN2027_RRC_MAP not in text:
        text2, n = re.subn(
            r"const map=\{t4p:2449000,t4la:\d+,t4lp:\d+,t4la4:\d+,t4lp4:\d+,"
            r"t7a:\d+,t7p:\d+,t7a4:\d+,t7p4:\d+,t8a:\d+,t8p:\d+,"
            r"t8p4:\d+,t8u4:\d+,tt9p:\d+,tt9u:\d+,t9p:4335000,t9u:4640000,"
            r"ta8p:\d+,ta8u:\d+,a8a:\d+,a8p:\d+,a8u:\d+,t7l:\d+\};",
            JAN2027_RRC_MAP,
            text,
            count=1,
        )
        if n:
            text = text2
            changed = True
    sp = _span(text, "SBER_ROWS")
    if sp:
        block = text[sp[0] : sp[1]]
        block2 = block
        for prefix, old_rrc, new_rrc in JAN2027_SBER_RRC:
            m = re.search(
                re.escape(prefix) + r"(\d+),(\d+)\]",
                block2,
            )
            if not m or int(m.group(1)) != old_rrc:
                continue
            aff = int(round(int(m.group(2)) * new_rrc / old_rrc))
            block2 = block2.replace(
                prefix + "%d,%d]" % (old_rrc, int(m.group(2))),
                prefix + "%d,%d]" % (new_rrc, aff),
                1,
            )
        if block2 != block:
            text = text[: sp[0]] + block2 + text[sp[1] :]
            changed = True
    sp = _span(text, "FLEET_BFS")
    if sp:
        block = text[sp[0] : sp[1]]
        block2 = block
        for fid, rrc, dealer in JAN2027_FLEET_BFS_RRC:
            pat = r'(%s:\{name:"[^"]+",rrc:)\d+(,dealer:)\d+' % re.escape(fid)
            if re.search(pat, block2):
                block2 = re.sub(pat, r"\g<1>%d\g<2>%d" % (rrc, dealer), block2, count=1)
        if "tt9ub:" not in block2 and "tt9u:" in block2:
            mu = re.search(r"tt9u:\{[^}]+\},", block2)
            if mu:
                ins = (
                    'tt9ub:{name:"T9 Ultra 5-seat · Black/Brown",rrc:4349000,'
                    "dealer:4149000,an:200000,client:3789120,prem:489840,"
                    "km:31016,tidy:3669000,sub:190000,do:70000,casco:80000},"
                )
                block2 = block2[: mu.end()] + "\n      " + ins + block2[mu.end() :]
        if block2 != block:
            text = text[: sp[0]] + block2 + text[sp[1] :]
            changed = True
    for fid, rrc, dealer in JAN2027_FLEET_BFS_RRC:
        for pat_tpl in (
            r'(%s:\{name:"[^"]+",rrc:)\d+(,dealer:)\d+',
            r'(\{id:"%s"[^}]*rrc:)\d+(,dealer:)\d+',
        ):
            pat = pat_tpl % re.escape(fid)
            if re.search(pat, text):
                text, n = re.subn(pat, r"\g<1>%d\g<2>%d" % (rrc, dealer), text, count=1)
                changed = changed or bool(n)
    # KM t7p / t7a4 компенсации (после синка)
    text2 = text
    text2 = re.sub(
        r'(\{id:"t7p"[^}]*tiBack:)\d+',
        r"\g<1>120000",
        text2,
        count=1,
    )
    text2 = re.sub(
        r'(\{id:"t7p"[^}]*crBack:)\d+',
        r"\g<1>50000",
        text2,
        count=1,
    )
    text2 = re.sub(
        r'(\{id:"t7a4"[^}]*tiBack:)\d+',
        r"\g<1>105000",
        text2,
        count=1,
    )
    if text2 != text:
        text = text2
        changed = True
    if changed:
        print("km-fix: jan2027 RRC / T7_DEAL / PRICE_ROWS pinned")
    return text


def pin_jan2027_terms(text):
    """01.2027: ТУ и калькулятор TENET после синка канона / patch_terms_sync."""
    sp = _span(text, "KM_MODELS")
    if sp:
        blk = text[sp[0]:sp[1]]
        for mid, fields in JAN2027_KM.items():
            m = re.search(r'\{id:"%s"[^}]*\}' % mid, blk)
            if not m:
                continue
            row = m.group(0)
            for k, v in fields.items():
                if re.search(r"\b" + k + r":", row):
                    row = re.sub(r"\b" + k + r":[^,}]+", "%s:%s" % (k, v), row, count=1)
            blk = blk[: m.start()] + row + blk[m.end():]
        if '{id:"tt9ub"' not in blk and '{id:"tt9u"' in blk and "tt9ub" in JAN2027_KM:
            mu = re.search(r'\{id:"tt9u"[^}]*\},', blk)
            if mu:
                ub = JAN2027_KM["tt9ub"]
                ins = (
                    '{id:"tt9ub",brand:"TENET",name:"T9 Ultra 5-seat · Black/Brown",stock:"tt9",'
                    "rrc:%d,dealer:%d,ti:200000,tiBack:130000,cr:0,crBack:0,bonus:0.02,vat:1.22,"
                    "fee:0.01,kmMin:0,kmMax:50,prioMin:0,prioMax:50},"
                ) % (ub["rrc"], ub["dealer"])
                blk = blk[: mu.end()] + "\n      " + ins + blk[mu.end():]
                print("km-fix: jan2027 insert tt9ub KM")
        text = text[:sp[0]] + blk + text[sp[1]:]
    for key, (cash, ti) in JAN2027_PANGO.items():
        pat = r"%s:\{cash:\d+,ti:\d+\}" % re.escape(key)
        if re.search(pat, text):
            text, n = re.subn(pat, "%s:{cash:%d,ti:%d}" % (key, cash, ti), text, count=1)
            if n:
                print("km-fix: jan2027 pango", key)
        elif key == "tt9ub" and "tt9u:{cash:" in text and "tt9ub:" not in text:
            text = re.sub(
                r"(tt9u:\{cash:\d+,ti:\d+\})",
                r"\1,\n      tt9ub:{cash:%d,ti:%d}" % (cash, ti),
                text,
                count=1,
            )
            print("km-fix: jan2027 insert tt9ub")
    text = text.replace('const TERMS_DATE = "22.11.2026"', 'const TERMS_DATE = "01.01.2027"')
    text = text.replace("Без границ · до 31.12", "Без границ · до 31.01")
    text2, n = re.subn(r'const TERMS_BG_UNTIL = "2026-12-31"', 'const TERMS_BG_UNTIL = "2027-01-31"', text, count=1)
    if n:
        text = text2
        print("km-fix: jan2027 TERMS_BG_UNTIL")
    if "tt9ub:{cash:" not in text and re.search(r"tt9u:\{cash:\d+,ti:\d+\}", text):
        text = re.sub(
            r"(tt9u:\{cash:\d+,ti:\d+\})",
            r"\1,\n      tt9ub:{cash:3850000,ti:3750000}",
            text,
            count=1,
        )
        print("km-fix: jan2027 insert tt9ub PANGO_FIX fallback")
    return pin_jan2027_terms_inv(text)


def apply(text):
    text = fix_data(text)
    text = fix_code(text)
    text = rename_trims(text)
    text = ensure_borderless(text)
    text = pin_l6u4_ui(text)
    text = pin_tplus_extra(text)
    text = pin_t4l_4wd(text)
    text = pin_km_rop(text)
    text = pin_km_month_start(text)
    text = pin_prio_dec_2026(text)
    text = pin_prio_sale_way(text)
    text = pin_fleet_t4l_4wd(text)
    text = pin_fleet_0812_v2(text)
    text = pin_test_fix_pt400(text)
    text = pin_test_km_pt401(text)
    text = pin_t4l_direct_fee_spec(text)
    text = pin_t4l_mt(text)
    text = pin_t7a4_bonus_fee(text)
    text = pin_t4la_t4lp_t7a_bonus_fee(text)
    text = pin_t7p4(text)
    text = pin_km_rop(text)
    text = pin_t4la_spec(text)
    text = pin_jan2027_terms(text)
    text = pin_km_debt_finalize(text)
    return pin_jan2027_terms_inv(text)


def main():
    for p in TARGETS:
        if not p.exists() or p.stat().st_size < 100000:
            continue
        src = p.read_text(encoding="utf-8")
        out = apply(src)
        if out == src:
            print("km-fix:", p, "already fixed")
            continue
        if not js_ok(out):
            print("km-fix:", p, "JS check failed -> not written")
            continue
        p.write_text(out, encoding="utf-8")
        print("km-fix:", p, "patched")


if __name__ == "__main__":
    main()
