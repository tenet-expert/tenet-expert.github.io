#!/usr/bin/env python3
"""Sync trading-terms data in index.html from the canonical terms-calc-data.js.

Source of truth: sanchesefn/tenet-expert@main terms-calc-data.js (updated by the
ту-google-08 / ту-google-14 syncs). The live page is the root index.html (it is
copied over _site/index.html during the build), so the data constants embedded
there are replaced in place. Site-only code (EXCL_FIX, KM_FORK, kmBand, pangoOf,
stock list, TUNE_RUBBER, FLEET_BFS, ...) is left untouched; KM_MODELS rows that
exist only on the site (e.g. T9 7-seat) are kept. Any doubt -> no change.
"""
import os, re, shutil, subprocess, sys, tempfile, urllib.request
from pathlib import Path

SRC = os.environ.get("TERMS_SRC",
      "https://raw.githubusercontent.com/sanchesefn/tenet-expert/main/terms-calc-data.js")
DATA = ["TERMS_DATE", "KM_CORRIDOR", "TERMS_BONUS", "TERMS_MPT", "TERMS_INV",
        "PANGO_FIX", "PANGO_BUNDLE", "PANGO_RATE_A", "PANGO_RATE_B", "PANGO_NSS",
        "PANGO_VIN",
        "TERMS_PRIO", "KM_MODELS", "PRIO_VINS", "KM_DC_DEF", "KM_MGR_OVR", "KM_BANKS",
        "KM_BANK_MONTHS", "KM_BANK_RATES"]
TARGETS = [Path("index.html"), Path("_site/index.html")]


def span(text, name):
    """(start, end) of '    const NAME = ...;' at top level, bracket/string aware."""
    m = re.search(r"^    const " + name + r" = ", text, re.M)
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


ROW = re.compile(r'^\s*\{id:"([^"]+)".*$', re.M)


def merge_models(canon, site):
    c_rows = [(m.group(1), m.group(0).rstrip().rstrip(",") + ",") for m in ROW.finditer(canon)]
    s_rows = [(m.group(1), m.group(0).rstrip().rstrip(",") + ",") for m in ROW.finditer(site)]
    ids = {i for i, _ in c_rows}
    out = list(c_rows)
    prev = None
    for i, line in s_rows:
        if i not in ids:
            pos = next((k + 1 for k, (j, _) in enumerate(out) if j == prev), len(out))
            out.insert(pos, (i, line))
            ids.add(i)
            print("keep site-only model", i)
        prev = i
    lines = [l for _, l in out]
    lines[-1] = lines[-1].rstrip(",")
    return "    const KM_MODELS = [\n" + "\n".join(lines) + "\n    ];"


def js_ok(html):
    node = shutil.which("node")
    if not node:
        return True
    for k, m in enumerate(re.finditer(r"<script>(.*?)</script>", html, re.S)):
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(m.group(1))
        r = subprocess.run([node, "--check", f.name], capture_output=True, text=True)
        os.unlink(f.name)
        if r.returncode:
            print("node --check failed for inline script", k, r.stderr[:500])
            return False
    return True


def ensure_tt9_inv_salon_rows(text):
    """01.2027: T9 Ультра 5 мест в спец — две строки по салону (как TERMS_BG)."""
    sp = span(text, "TERMS_INV")
    if not sp:
        return text
    block = text[sp[0] : sp[1]]
    block2 = re.sub(
        r'\s*\{model:"T9",trim:"(?:Ultra 5 мест 4WD|Ультра 5 мест)(?![^"]*салон)[^"]*",price:"[^"]+"\},?',
        "",
        block,
        count=1,
    )
    salon_rows = [
        (
            r'Ultra 5 мест 4WD · салон Black/Black',
            r'Ультра 5 мест · салон Black/Black',
            "3 800 нал, 3 700 ТИ",
        ),
        (
            r'Ultra 5 мест 4WD · салон Black/Brown',
            r'Ультра 5 мест · салон Black/Brown',
            "3 850 нал, 3 750 ТИ",
        ),
    ]
    ru = "Ультра" in block2 or "салон" in block2
    changed = block2 != block
    for en, ru_trim, price in salon_rows:
        trim = ru_trim if ru else en
        pat = r'(\{model:"T9",trim:"%s",price:")[^"]+("\})' % re.escape(trim)
        if re.search(pat, block2):
            block2, n = re.subn(pat, r"\g<1>%s\2" % price, block2, count=1)
            if n:
                changed = True
        else:
            alt = en if ru else ru_trim
            pat2 = r'(\{model:"T9",trim:"%s",price:")[^"]+("\})' % re.escape(alt)
            if re.search(pat2, block2):
                block2, n = re.subn(pat2, r"\g<1>%s\2" % price, block2, count=1)
                if n:
                    changed = True
            else:
                ins = '{model:"T9",trim:"%s",price:"%s"}' % (trim, price)
                after = r'\{model:"T9",trim:"(?:Prime 5 мест 4WD|Прайм 5 мест)[^"]*",price:"[^"]+"\}'
                if re.search(after, block2):
                    block2 = re.sub(after, r"\g<0>,\n      " + ins, block2, count=1)
                    changed = True
    for en, ru, price in salon_rows:
        block2 = re.sub(
            r'\{model:"T9",trim:"%s",price:"[^"]+"\}' % re.escape(en),
            '{model:"T9",trim:"%s",price:"%s"}' % (ru, price),
            block2,
            count=1,
        )
    if block2 != block:
        changed = True
    if changed:
        text = text[: sp[0]] + block2 + text[sp[1] :]
        print("terms sync: ensure T9 Ultra 5 салон Black/Black + Black/Brown in TERMS_INV")
    return text


def ensure_t9(text):
    """01.2027: T9 спец — прайм / ультра 5 (два салона) / ультра 7; PANGO_FIX включает tt9ub."""
    pango = {
        "tt9p": (3500000, 3400000),
        "tt9u": (3800000, 3700000),
        "tt9ub": (3850000, 3750000),
        "tt9u7": (3900000, 3800000),
    }
    for key, (cash, ti) in pango.items():
        pat = r"%s:\{cash:\d+,ti:\d+\}" % key
        if re.search(pat, text):
            text, n = re.subn(pat, "%s:{cash:%d,ti:%d}" % (key, cash, ti), text)
            if n:
                print("terms sync: pin T9 %s x%d" % (key, n))
        elif key == "tt9ub" and re.search(r"tt9u:\{cash:\d+,ti:\d+\}", text):
            text = re.sub(
                r"(tt9u:\{cash:\d+,ti:\d+\})",
                r"\1,\n      tt9ub:{cash:%d,ti:%d}" % (cash, ti),
                text,
                count=1,
            )
            print("terms sync: insert T9 tt9ub in PANGO_FIX")
    inv = [
        (r'(model:"T9",trim:"(?:Prime 5 мест 4WD|Прайм 5 мест)",price:")[^"]+', r"\g<1>3 500 нал, 3 400 ТИ"),
        (r'(model:"T9",trim:"(?:Ultra 5 мест 4WD · салон Black/Black|Ультра 5 мест · салон Black/Black)",price:")[^"]+', r"\g<1>3 800 нал, 3 700 ТИ"),
        (r'(model:"T9",trim:"(?:Ultra 5 мест 4WD · салон Black/Brown|Ультра 5 мест · салон Black/Brown)",price:")[^"]+', r"\g<1>3 850 нал, 3 750 ТИ"),
        (r'(model:"T9",trim:"(?:Ultra 7 мест 4WD|Ультра 7 мест)",price:")[^"]+', r"\g<1>3 900 нал, 3 800 ТИ"),
    ]
    for pat, repl in inv:
        text, n = re.subn(pat, repl, text)
        if n:
            print("terms sync: pin T9 TERMS row x%d" % n)
    text = ensure_tt9_inv_salon_rows(text)
    return text


PLUS_ROW = re.compile(r'\{model:"(L4|L6)",trim:"([^"]*)"[^{}]*\}')


def move_plus_specs(text):
    """TENET+ specials (L4/L6) belong in TERMS_INV_PLUS ("Спец · TENET+"), not in
    TERMS_INV ("Спец · TENET"). The canonical source lists e.g. L4 Style in TERMS_INV,
    so after each sync move such rows over (canonical price wins for the same trim).
    PANGO_FIX is untouched, so the PANGO calculator keeps the same price."""
    s_inv = span(text, "TERMS_INV")
    s_plus = span(text, "TERMS_INV_PLUS")
    if not s_inv or not s_plus:
        return text
    inv = text[s_inv[0]:s_inv[1]]
    rows = [m.group(0) for m in PLUS_ROW.finditer(inv)]
    inv_lines = [l for l in inv.split("\n") if not PLUS_ROW.search(l)]
    for k in range(len(inv_lines) - 1, -1, -1):
        if inv_lines[k].strip().startswith("{"):
            inv_lines[k] = inv_lines[k].rstrip().rstrip(",")
            break
    new_inv = "\n".join(inv_lines)
    plus = text[s_plus[0]:s_plus[1]]
    # A build translates trims to Russian; canonical data still uses English.
    # Use a stable trim identity or the next sync adds Style/Стайл twice.
    aliases = {"стайл": "style", "элегант": "elegant", "ультра": "ultra"}
    def key(row):
        m = PLUS_ROW.match(row)
        trim = m.group(2).strip().lower().replace("ё", "е")
        return m.group(1), aliases.get(trim, trim)
    unique = {}
    for row in [m.group(0) for m in PLUS_ROW.finditer(plus)] + rows:
        unique[key(row)] = row  # canonical row wins, including its price
    # L4: Style, затем Elegant. Алфавит ставил Elegant первым.
    plus_order = {("L4", "style"): 0, ("L4", "elegant"): 1, ("L6", "elegant"): 2, ("L6", "ultra"): 3}
    keep = [unique[k] for k in sorted(unique, key=lambda k: (plus_order.get(k, 50), k))]
    new_plus = "    const TERMS_INV_PLUS = [\n" + ",\n".join("      " + r for r in keep) + "\n    ];"
    a, b = (s_inv, s_plus) if s_inv[0] < s_plus[0] else (s_plus, s_inv)
    na, nb = (new_inv, new_plus) if s_inv[0] < s_plus[0] else (new_plus, new_inv)
    return text[:a[0]] + na + text[a[1]:b[0]] + nb + text[b[1]:]


# Priority VINs marked sold (green fill) in Sheet «Торговые условия АВГУСТ»; the
# values-only Sheet sync cannot see fill colour, so keep them sold here too.
PRIO_SOLD = {
    "EDXGD34B6TE031162": "Сидоров",
    "EDXGB32B3TE076049": "",
    "EDEDD24B2SG003755": "Спицын",
}


T4_OUT_VIN = "EDEEB31B8TE003261"
T7L_OUT_ROW = '{model:"Tiggo 7 L",vin:"",trim:"Active",year:"2025",color:"",extra:"",pay:0,sold:true,out:true}'


def ensure_sold_out(text):
    """26.11.2026: приоритет — 13 VIN. T4 Prime снова в списке, Tiggo 7 L убран.
    Старый пин помечал T4 проданным и возвращал пустую строку Tiggo 7 L."""
    sp = span(text, "TERMS_PRIO")
    if not sp:
        return text
    block = text[sp[0]:sp[1]]
    block2 = re.sub(r'\n\s*\{model:"Tiggo 7 L"[^}]*\},?', "", block)
    def unsell_t4(m):
        row = m.group(0)
        row = re.sub(r",sold:true", "", row)
        row = re.sub(r",out:true", "", row)
        return row
    block2 = re.sub(
        r'\{model:"T4",vin:"EDEEB31B8TE003261"[^}]*\}',
        unsell_t4,
        block2,
        count=1,
    )
    if block2 == block:
        return text
    print("terms sync: priority 26.11, drop Tiggo 7 L, T4 stays active")
    return text[:sp[0]] + block2 + text[sp[1]:]


def ensure_prio_sold(text):
    for vin, seller in PRIO_SOLD.items():
        m = re.search(r'\{model:"[^"]*",vin:"' + vin + r'"[^}]*\}', text)
        if not m or "sold:true" in m.group(0):
            continue
        row = re.sub(r",reserved:true", "", m.group(0))
        if seller and ",seller:" not in row:
            row = row[:-1] + ',sold:true,seller:"' + seller + '"}'
        elif ",seller:" in row:
            row = row.replace(",seller:", ",sold:true,seller:", 1)
        else:
            row = row[:-1] + ",sold:true}"
        text = text[:m.start()] + row + text[m.end():]
    return text


def sold_vins(text):
    out = set(PRIO_SOLD)
    sp = span(text, "TERMS_PRIO")
    if sp:
        for m in re.finditer(r'\{model:"[^"]*",vin:"([A-Z0-9]{17})"[^}]*\}', text[sp[0]:sp[1]]):
            if "sold:true" in m.group(0):
                out.add(m.group(1))
    return out


def _drop_lines(block, pred):
    lines = block.split("\n")
    keep = [l for l in lines if not pred(l)]
    if len(keep) == len(lines):
        return block
    for k in range(len(keep) - 1, -1, -1):
        st = keep[k].strip()
        if st.startswith("{") or st.startswith('"'):
            keep[k] = keep[k].rstrip().rstrip(",")
            break
    return "\n".join(keep)


def drop_sold_vin_specs(text):
    """A VIN-specific special (TERMS_INV row "… · VIN X", PANGO_VIN["X"], PANGO_ONLY["X"])
    is removed once that VIN is sold (Александр 26.10.2026: T8 EDXGD34B6TE031162
    3 100/3 000 продан -> убрать). The Sheet row stays, so the canonical sync may bring
    it back; this keeps it off the site. Model-level specials are untouched."""
    vins = sold_vins(text)
    for name in ("TERMS_INV", "PANGO_VIN"):
        sp = span(text, name)
        if not sp:
            continue
        blk = text[sp[0]:sp[1]]
        if name == "TERMS_INV":
            pred = lambda l: any(v in l for v in vins)
        else:
            pred = lambda l: any(l.strip().startswith('"' + v + '"') for v in vins)
        nb = _drop_lines(blk, pred)
        if nb != blk:
            print("drop sold VIN specials from", name)
            text = text[:sp[0]] + nb + text[sp[1]:]
    sp = span(text, "PANGO_ONLY")
    if sp:
        blk = text[sp[0]:sp[1]]
        nb = blk
        for v in vins:
            nb = re.sub(r'"' + v + r'":"(?:[^"\\]|\\.)*",?\s*', "", nb)
        nb = re.sub(r",\s*\}", "}", nb)
        if nb != blk:
            print("drop sold VIN from PANGO_ONLY")
            text = text[:sp[0]] + nb + text[sp[1]:]
    return text


def drop_sold_tests(text):
    """08.11: sold Tiggo 8 Pro Max is no longer a test car for sale.
    Only TEST_SALE is edited; stock and KP logic stay untouched.
    """
    s = span(text, "TEST_SALE")
    if not s:
        return text
    block = text[s[0]:s[1]]
    block = re.sub(r'^\s*\{[^\n]*vin:"LVTDD24B5RD409189"[^\n]*\},?\n', "\n", block, flags=re.M)
    return text[:s[0]] + block + text[s[1]:]



L6U4_ROW = '{id:"l6u4",brand:"TENET PLUS",name:"L6 Ultra 4WD",stock:"pl6",rrc:3290000,dealer:3138000,ti:100000,tiBack:70000,cr:0,crBack:0,bonus:0.022,vat:1.22,fee:0.01,kmMin:0,kmMax:50,prioMin:0,prioMax:50}'
L6U4_NUMS = {
    "rrc": 3290000, "dealer": 3138000, "ti": 100000, "tiBack": 70000,
    "cr": 0, "crBack": 0, "bonus": 0.022, "vat": 1.22, "fee": 0.01,
    "kmMin": 0, "kmMax": 50, "prioMin": 0, "prioMax": 50,
}
L6U4_FLAGS = {}
L6U4_STRIP = ("noKM", "dcMax", "cascoGapMin")


def ensure_l6u4(text):
    """19.11.2026: L6 Ultra 4WD from Александр. Keep the row if Sheet/canon lag."""
    sp = span(text, "KM_MODELS")
    if not sp:
        return text
    block = text[sp[0]:sp[1]]
    m = re.search(r'\{id:"l6u4"[^}]*\}', block)
    if m:
        row = m.group(0)
        for k, v in L6U4_NUMS.items():
            if re.search(r'\b' + k + r':-?\d+(?:\.\d+)?', row):
                row = re.sub(r'\b' + k + r':-?\d+(?:\.\d+)?', f"{k}:{v}", row, count=1)
            else:
                row = row[:-1] + f",{k}:{v}" + "}"
        for k, v in L6U4_FLAGS.items():
            if re.search(r"\b" + k + r":[^,}\s]+", row):
                row = re.sub(r"\b" + k + r":[^,}\s]+", f"{k}:{v}", row, count=1)
            else:
                row = row[:-1] + f",{k}:{v}" + "}"
        for k in L6U4_STRIP:
            row = re.sub(r",?\s*" + k + r":[^,}\s]+", "", row)
        row = re.sub(r",+}", "}", row)
        if 'stock:"pl6"' not in row:
            if "stock:" in row:
                row = re.sub(r'stock:"[^"]*"', 'stock:"pl6"', row, count=1)
            else:
                row = row[:-1] + ',stock:"pl6"}'
        if row == m.group(0):
            return text
        print("terms sync: pin L6 Ultra 4WD (l6u4) values")
        return text[:sp[0]] + block[:m.start()] + row + block[m.end():] + text[sp[1]:]
    loc = re.search(r'\{id:"l6u"[^}]*\}', block)
    if loc:
        new_block = block[:loc.end()] + ",\n      " + L6U4_ROW + block[loc.end():]
    else:
        close = block.rfind("]")
        if close < 0:
            return text
        prefix = block[:close].rstrip()
        if not prefix.endswith(","):
            new_block = prefix + ",\n      " + L6U4_ROW + "\n    ];"
        else:
            new_block = prefix + "\n      " + L6U4_ROW + "\n    ];"
    print("terms sync: add L6 Ultra 4WD (l6u4)")
    return text[:sp[0]] + new_block + text[sp[1]:]



TPLUS_CHOICE_EXTRA = 0
TPLUS_CHOICE_EXCLUDE = frozenset({"l6u4"})  # Ультра 4WD: только спец, не «Выбор»
TPLUS_CHOICE_LABEL = "TENET Plus Выбор"
TPLUS_CHOICE_UNTIL = "2026-12-31"
TPLUS_CHOICE_START = "    /* TPLUS_CHOICE_START 24.11.2026: «Выбор» = спец T+, нал и ТИ. До 31.12.2026 включительно, Europe/Samara. С 01.01.2027 tplusChoiceOn()=false. */"
TPLUS_CHOICE_END = "    /* TPLUS_CHOICE_END */"


def _pango_fix_map(text):
    sp = span(text, "PANGO_FIX")
    if not sp:
        return {}
    return {i: (int(c), int(ti)) for i, c, ti in re.findall(
        r"([A-Za-z0-9]+):\{cash:(\d+),ti:(\d+)\}", text[sp[0]:sp[1]]
    )}


def _tplus_model_ids(text):
    sp = span(text, "KM_MODELS")
    if not sp:
        return []
    ids = []
    for m in re.finditer(r'\{id:"([^"]+)",brand:"([^"]+)"', text[sp[0]:sp[1]]):
        if m.group(2) == "TENET PLUS" and m.group(1) not in ids:
            ids.append(m.group(1))
    return ids


def _tplus_until(text):
    """Keep an already set end date; default TPLUS_CHOICE_UNTIL if the block has none."""
    chunk = text
    if "TPLUS_CHOICE_START" in text and TPLUS_CHOICE_END in text:
        a = text.find("TPLUS_CHOICE_START")
        b = text.find(TPLUS_CHOICE_END, a)
        if a != -1 and b != -1:
            chunk = text[a:b]
    m = re.search(r'const TPLUS_CHOICE_UNTIL = "(\d{4}-\d{2}-\d{2})"', chunk)
    if m:
        return m.group(1)
    m = re.search(r'\buntil:"(\d{4}-\d{2}-\d{2})"', chunk)
    if m:
        return m.group(1)
    return TPLUS_CHOICE_UNTIL


def _tplus_choice_block(prices, until):
    lines = [
        TPLUS_CHOICE_START,
        f'    const TPLUS_CHOICE_UNTIL = "{until}";',
        "    const TPLUS_CHOICE = {",
        f'      label:"{TPLUS_CHOICE_LABEL}",',
        f'      until:"{until}",',
        f"      extra:{TPLUS_CHOICE_EXTRA},",
        "      prices:{",
    ]
    for j, (i, (cash, ti)) in enumerate(prices):
        comma = "," if j < len(prices) - 1 else ""
        lines.append(f"        {i}:{{cash:{cash},ti:{ti}}}{comma}")
    lines.extend(["      }", "    };", TPLUS_CHOICE_END])
    return "\n".join(lines)


def ensure_tplus_choice(text):
    """01.12.2026: «Выбор» = спец T+, нал и ТИ (без +70 000).
    Срок до 31.12.2026 включительно (Europe/Samara); с 01.01.2027 tplusChoiceOn()=false.
    Пин пишет цены из PANGO_FIX + TPLUS_CHOICE_EXTRA (сейчас 0). L4: Style (l4s), затем Elegant (l4e).
    L6 Ultra 4WD (l6u4) имеет спец, но в «Выбор» не входит (TPLUS_CHOICE_EXCLUDE)."""
    fix = _pango_fix_map(text)
    plus_order = {"l4s": 0, "l4e": 1, "l6e": 2, "l6u": 3}
    ids = [i for i in _tplus_model_ids(text) if i in fix and i not in TPLUS_CHOICE_EXCLUDE]
    ids.sort(key=lambda i: (plus_order.get(i, 50), i))
    prices = []
    for i in ids:
        cash, ti = fix[i]
        prices.append((i, (cash + TPLUS_CHOICE_EXTRA, ti + TPLUS_CHOICE_EXTRA)))
    if not prices:
        print("terms sync: TPLUS_CHOICE skipped, no T+ specials in PANGO_FIX")
        return text
    until = _tplus_until(text)
    block = _tplus_choice_block(prices, until)
    if "TPLUS_CHOICE_START" in text:
        new_text, n = re.subn(
            r"[ \t]*/\* TPLUS_CHOICE_START .*?" + re.escape(TPLUS_CHOICE_END),
            block,
            text,
            count=1,
            flags=re.S,
        )
        if n:
            if new_text != text:
                print("terms sync: pin TPLUS_CHOICE (aligned to PANGO_FIX)")
            else:
                print("terms sync: TPLUS_CHOICE already current")
            return new_text
    sp = span(text, "TPLUS_CHOICE")
    if sp:
        text = text[:sp[0]] + block + text[sp[1]:]
        print("terms sync: pin TPLUS_CHOICE (replaced existing const)")
        return text
    anchor = "    /* TENET_BG_END */"
    if anchor in text:
        text = text.replace(anchor, anchor + "\n\n" + block, 1)
        print("terms sync: add TPLUS_CHOICE after TENET_BG_END")
        return text
    anchor = "    const TERMS_PRIO = ["
    if anchor in text:
        text = text.replace(anchor, block + "\n\n" + anchor, 1)
        print("terms sync: add TPLUS_CHOICE before TERMS_PRIO")
        return text
    print("terms sync: TPLUS_CHOICE anchor not found")
    return text


def ensure_terms_date(text):
    """22.11.2026. Более позднюю дату из мастера не откатываем."""
    m = re.search(r'const TERMS_DATE = "(\d{2})\.(\d{2})\.(\d{4})"', text)
    if not m:
        return text
    d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if (y, mo, d) >= (2027, 1, 1):
        return text
    print("terms sync: pin TERMS_DATE 01.01.2027")
    return text[:m.start()] + 'const TERMS_DATE = "01.01.2027"' + text[m.end():]


def ensure_pango_rates(text):
    """20.11.2026: Александр confirmed Pango rates. The Sheet/canon still has
    17.4 / 14.4, so pin 18.4 (без комиссий) and 15.4 (НСС в теле) after sync."""
    text2, n1 = re.subn(r"(const PANGO_RATE_A = )[\d.]+;", r"\g<1>18.4;", text, count=1)
    text2, n2 = re.subn(r"(const PANGO_RATE_B = )[\d.]+;", r"\g<1>15.4;", text2, count=1)
    if n1 or n2:
        print("terms sync: pin Pango rates 18.4 / 15.4")
    return text2


def pin_t7_prime_spec(text):
    """24.11.2026: T7 Прайм в «Спец» равен «Без границ».
    T7 Актив 2WD в «Без границ» нет.
    03.12.2026: T7 Актив 4WD в «Без границ» равен спецу.
    16.12.2026 (pt459u): спец = «Без границ»: T7 Прайм 2WD 2 600 / 2 500, Актив 4WD 2 700 / 2 600,
    Прайм 4WD 2 900 / 2 800 (нал / ТИ, тыс.). Было 2 550 / 2 450, 2 600 / 2 500, 2 800 / 2 700."""
    sp = span(text, "PANGO_FIX")
    if sp:
        block = text[sp[0]:sp[1]]
        block2 = re.sub(r"t7p:\{cash:\d+,ti:\d+\}", "t7p:{cash:2600000,ti:2500000}", block, count=1)
        block2 = re.sub(r"t7a4:\{cash:\d+,ti:\d+\}", "t7a4:{cash:2700000,ti:2600000}", block2, count=1)
        if "t7p4:" not in block2:
            if re.search(r"t7a4:\{cash:\d+,ti:\d+\}", block2):
                block2 = re.sub(
                    r"(t7a4:\{cash:\d+,ti:\d+\})",
                    r"\1,\n      t7p4:{cash:2900000,ti:2800000}",
                    block2,
                    count=1,
                )
        else:
            block2 = re.sub(r"t7p4:\{cash:\d+,ti:\d+\}", "t7p4:{cash:2900000,ti:2800000}", block2, count=1)
        if block2 != block:
            text = text[:sp[0]] + block2 + text[sp[1]:]
            print("terms sync: pin T7 Prime spec = borderless")
    sp = span(text, "TERMS_INV")
    if not sp:
        return pin_a8_ultra_spec(text)
    block = text[sp[0]:sp[1]]
    block2 = re.sub(
        r'(\{model:"T7",trim:"(?:Prime 2WD|Прайм 2WD)",price:")[^"]+("\})',
        r"\g<1>2 600 нал, 2 500 ТИ\2",
        block,
        count=1,
    )
    block2 = re.sub(
        r'(\{model:"T7",trim:"(?:Active 4WD|Актив 4WD)",price:")[^"]+("\})',
        r"\g<1>2 700 нал, 2 600 ТИ\2",
        block2,
        count=1,
    )
    if not re.search(r'model:"T7",trim:"(?:Prime 4WD|Прайм 4WD)"', block2):
        row_en = '{model:"T7",trim:"Prime 4WD",price:"2 900 нал, 2 800 ТИ"}'
        row_ru = '{model:"T7",trim:"Прайм 4WD",price:"2 900 нал, 2 800 ТИ"}'
        if '{model:"T7",trim:"Active 4WD"' in block2:
            block2 = re.sub(
                r'(\{model:"T7",trim:"Active 4WD",price:"[^"]+"\})',
                r"\1,\n      " + row_en,
                block2,
                count=1,
            )
        elif '{model:"T7",trim:"Актив 4WD"' in block2:
            block2 = re.sub(
                r'(\{model:"T7",trim:"Актив 4WD",price:"[^"]+"\})',
                r"\1,\n      " + row_ru,
                block2,
                count=1,
            )
        else:
            block2 = re.sub(r'(\{model:"T8")', row_en + ",\n      " + r"\1", block2, count=1)
        print("terms sync: pin T7 Prime 4WD spec row")
    if block2 != block:
        text = text[:sp[0]] + block2 + text[sp[1]:]
    return pin_a8_ultra_spec(text)


def pin_a8_ultra_spec(text):
    """24.11.2026: A8 Ультра в PANGO_FIX (как канон 2b4b459), не в без границ.
    Строка таблицы «Спец» тоже держится пином: синк TERMS_INV её не приносит."""
    sp = span(text, "PANGO_FIX")
    if sp:
        block = text[sp[0]:sp[1]]
        if "ta8u:" not in block:
            needle = "t8u4:{cash:3300000,ti:3200000}"
            block2 = block.replace(
                needle,
                needle + ",\n      ta8u:{cash:3200000,ti:3100000}",
                1,
            ) if needle in block else block
        else:
            block2 = re.sub(
                r"ta8u:\{cash:\d+,ti:\d+\}",
                "ta8u:{cash:3200000,ti:3100000}",
                block,
                count=1,
            )
        if block2 != block:
            text = text[:sp[0]] + block2 + text[sp[1]:]
            print("terms sync: pin A8 Ultra ta8u in PANGO_FIX")
    sp = span(text, "TERMS_INV")
    if not sp:
        return text
    block = text[sp[0]:sp[1]]
    if 'model:"A8"' in block:
        return text
    row = '{model:"A8",trim:"Ультра 2.0",price:"3 200 нал, 3 100 ТИ"}'
    if re.search(r'\{model:"T9"', block):
        block2 = re.sub(r'(\{model:"T9")', row + ",\n      " + r"\1", block, count=1)
    else:
        block2 = block
    if block2 != block:
        text = text[:sp[0]] + block2 + text[sp[1]:]
        print("terms sync: pin A8 Ultra spec row")
    return text


def pin_bank_dms(text):
    """02.12.2026: ДМС банка в ₽. 28.12.2026: Совкомбанк 0, остальные банки 130 000.
    Поле KM_BANKS.fee, чтобы синк канона не стёр его. fee:0 — валидное значение,
    его нельзя подменять KM_BANK_FEE. KM_BANK_FEE — запас для банков без fee."""
    fees = (("sber", 130000), ("sovcom", 0), ("alfa", 130000), ("tbank", 130000), ("vtb", 130000), ("otp", 130000))
    sp = span(text, "KM_BANKS")
    if sp:
        block = text[sp[0]:sp[1]]
        block2 = block
        for bid, fee in fees:
            block2 = re.sub(
                r'(\{id:"%s", name:"[^"]*")(?:, fee:\d+)?(\})' % bid,
                r'\1, fee:%d\2' % fee,
                block2,
                count=1,
            )
        if block2 != block:
            text = text[:sp[0]] + block2 + text[sp[1]:]
            print("terms sync: pin KM_BANKS.fee")
    text2, n = re.subn(r"(const KM_BANK_FEE = )\d+;", r"\g<1>30000;", text, count=1)
    if n and text2 != text:
        print("terms sync: pin KM_BANK_FEE 30000")
    return text2


KM_MGR_OVR_BLOCK = """    const KM_MGR_OVR = {/*km-mgr 28.11.2026*/
      managers:["Бикулов","Назарян","Ковалева"],
      models:{
        l6e:{kmMin:0,kmMax:50,prioMin:0,prioMax:50},
        l6u:{kmMin:0,kmMax:50,prioMin:0,prioMax:50},
        l6u4:{kmMin:0,kmMax:50,prioMin:0,prioMax:50}
      }
    };"""


def ensure_km_mgr(text):
    """28.11.2026: индивидуальные КМ L6. Канон держит KM_MGR_OVR после KM_DC_DEF.
    Если синк пришёл без константы — вернуть тот же блок, не затирая остальные данные."""
    if "const KM_MGR_OVR" in text:
        return text
    needle = "    const KM_DC_DEF = 100000;\n"
    if needle not in text:
        return text
    print("terms sync: pin KM_MGR_OVR")
    return text.replace(needle, needle + KM_MGR_OVR_BLOCK + "\n", 1)



def _reorder_t4l_term_rows(block):
    """T4L display order: 2WD (Актив, Прайм), then 4WD (Актив 4WD, Прайм 4WD). Prices unchanged."""
    rows = list(re.finditer(r'\{model:"T4L",trim:"([^"]+)",price:"[^"]+"\}', block))
    if len(rows) < 2:
        return block
    def rank(trim):
        t = trim.lower().replace("ё", "е")
        return (1 if "4wd" in t else 0, 1 if ("прайм" in t or "prime" in t) else 0)
    ordered = sorted(rows, key=lambda m: rank(m.group(1)))
    if [m.group(0) for m in ordered] == [m.group(0) for m in rows]:
        return block
    start, end = rows[0].start(), rows[-1].end()
    mid = block[start:end]
    if re.search(r'model:"(?!T4L")', mid):
        return block
    new = ",\n      ".join(m.group(0) for m in ordered)
    return block[:start] + new + block[end:]


SPEC_OLD_TD = '          function numTd(field,val){\n            const d=val?ch[field]:"";\n            const cls=d==="down"?"num spec-down":d==="up"?"num spec-up":"num";\n            return `<td class="${cls}">${val?escape(val):"—"}</td>`;\n          }'
SPEC_NEW_TD = '          function numTd(field,val){\n            const d=val?ch[field]:"";\n            const cls=d==="down"?"num spec-down":d==="up"?"num spec-up":"num";\n            let note="";\n            if(d && Array.isArray(ch.w)){/*spec-was 16.12.2026: на сколько изменилось и что было*/\n              const now=String(val).replace(/\\s/g,"").match(/\\d+/g)||[];\n              const n0=Number(now[0]), n1=Number(now[1]);\n              if(n0&&n1){\n                const sg=x=>(x>0?"+":x<0?"−":"±")+Math.abs(x);\n                const fx=x=>String(x).replace(/\\B(?=(\\d{3})+(?!\\d))/g," ");\n                const d0=n0-ch.w[0], d1=n1-ch.w[1];\n                const dd=d0===d1?`${sg(d0)} тыс.`:`${sg(d0)} нал / ${sg(d1)} ТИ тыс.`;\n                note=`<small class="spec-was">${d==="up"?"▲":"▼"} ${dd} · было ${fx(ch.w[0])} / ${fx(ch.w[1])}</small>`;\n              }\n            }\n            return `<td class="${cls}">${val?escape(val):"—"}${note}</td>`;\n          }'


def pin_spec_today(text):
    """03.12.2026: T4L 4WD в спец и «Без границ»; T7 Актив 4WD и T9 новые цены;
    цвет подорожания/подешевления в обеих таблицах.
    Порядок T4L в таблице: 2WD (Актив, Прайм), затем 4WD (Актив 4WD, Прайм 4WD). Не откатывать синком.
    16.12.2026 (pt459u/pt460u): T7 Прайм 2WD 2 600/2 500, Актив 4WD 2 700/2 600, Прайм 4WD 2 900/2 800
    в спец и «Без границ»; SPEC_TODAY_CH = только эти три (красным, рядом «▲ +N тыс. · было …»)."""
    # --- PANGO_FIX ---
    sp = span(text, "PANGO_FIX")
    if sp:
        block = text[sp[0]:sp[1]]
        pins = {
            "t4la": (2250000, 2200000),
            "t4la4": (2350000, 2250000),
            "t4lp4": (2450000, 2350000),
            "t7a4": (2700000, 2600000),
            "t7p": (2600000, 2500000),
            "t7p4": (2900000, 2800000),
            "tt9p": (3500000, 3400000),
            "tt9u": (3800000, 3700000),
            "tt9ub": (3850000, 3750000),
            "tt9u7": (3900000, 3800000),
        }
        block2 = block
        for key, (cash, ti) in pins.items():
            pat = r"%s:\{cash:\d+,ti:\d+\}" % key
            if re.search(pat, block2):
                block2 = re.sub(pat, "%s:{cash:%d,ti:%d}" % (key, cash, ti), block2, count=1)
            elif key == "tt9ub" and re.search(r"tt9u:\{cash:\d+,ti:\d+\}", block2):
                block2 = re.sub(
                    r"(tt9u:\{cash:\d+,ti:\d+\})",
                    r"\1,\n      tt9ub:{cash:%d,ti:%d}" % (cash, ti),
                    block2,
                    count=1,
                )
        if "t4la4:" not in block2 and "t4lp:{cash:" in block2:
            block2 = re.sub(
                r"(t4lp:\{cash:\d+,ti:\d+\})",
                r"\1,\n      t4la4:{cash:2350000,ti:2250000},\n      t4lp4:{cash:2450000,ti:2350000}",
                block2,
                count=1,
            )
        if block2 != block:
            text = text[:sp[0]] + block2 + text[sp[1]:]
            print("terms sync: pin PANGO_FIX T4L 4WD / T7a4 / T9")

    def _pin_inv_rows(block, model, trims, price, insert_after_re=None, insert_row=None):
        found = False
        for trim in trims:
            pat = r'(\{model:"%s",trim:"%s",price:")[^"]+("\})' % (model, re.escape(trim))
            if re.search(pat, block):
                block, n = re.subn(pat, r"\g<1>%s\2" % price, block, count=1)
                found = True
                break
        if (not found) and insert_after_re and insert_row:
            if re.search(insert_after_re, block):
                block = re.sub(insert_after_re, r"\g<0>,\n      " + insert_row, block, count=1)
                found = True
        return block, found

    # --- TERMS_INV ---
    sp = span(text, "TERMS_INV")
    if sp:
        block = text[sp[0]:sp[1]]
        block2 = block
        # T4L prices; display order 2WD then 4WD: Актив, Прайм, Актив 4WD, Прайм 4WD.
        # 28.12.2026: спец T4L Актив 2WD 2 250 / 2 200. «Без границ» и T4L МТ не трогать.
        block2, _ = _pin_inv_rows(block2, "T4L", ["Active", "Актив"], "2 250 нал, 2 200 ТИ")
        block2, _ = _pin_inv_rows(block2, "T4L", ["Active 4WD", "Актив 4WD"], "2 350 нал, 2 250 ТИ")
        block2, _ = _pin_inv_rows(block2, "T4L", ["Prime 4WD", "Прайм 4WD"], "2 450 нал, 2 350 ТИ")
        if not re.search(r'model:"T4L",trim:"(?:Active 4WD|Актив 4WD)"', block2):
            ru = '{model:"T4L",trim:"Актив"' in block2
            row = '{model:"T4L",trim:"%s",price:"2 350 нал, 2 250 ТИ"}' % ("Актив 4WD" if ru else "Active 4WD")
            after = r'\{model:"T4L",trim:"(?:Prime|Прайм)",price:"[^"]+"\}'
            if re.search(after, block2):
                block2 = re.sub(after, r"\g<0>,\n      " + row, block2, count=1)
        if not re.search(r'model:"T4L",trim:"(?:Prime 4WD|Прайм 4WD)"', block2):
            ru = '{model:"T4L",trim:"Прайм"' in block2 or '{model:"T4L",trim:"Актив"' in block2
            row = '{model:"T4L",trim:"%s",price:"2 450 нал, 2 350 ТИ"}' % ("Прайм 4WD" if ru else "Prime 4WD")
            after = r'\{model:"T4L",trim:"(?:Active 4WD|Актив 4WD|Prime|Прайм)",price:"[^"]+"\}'
            # insert after the last 2WD/4WD-актив already present; reorder will fix
            matches = list(re.finditer(r'\{model:"T4L",trim:"[^"]+",price:"[^"]+"\}', block2))
            if matches:
                m = matches[-1]
                block2 = block2[:m.end()] + ",\n      " + row + block2[m.end():]
        block2 = _reorder_t4l_term_rows(block2)
        block2, _ = _pin_inv_rows(block2, "T7", ["Active 4WD", "Актив 4WD"], "2 700 нал, 2 600 ТИ")
        block2, _ = _pin_inv_rows(block2, "T7", ["Prime 2WD", "Прайм 2WD"], "2 600 нал, 2 500 ТИ")
        block2, _ = _pin_inv_rows(block2, "T7", ["Prime 4WD", "Прайм 4WD"], "2 900 нал, 2 800 ТИ")
        block2, _ = _pin_inv_rows(block2, "T9", ["Prime 5 мест 4WD", "Прайм 5 мест"], "3 500 нал, 3 400 ТИ")
        block2, _ = _pin_inv_rows(
            block2,
            "T9",
            ["Ultra 5 мест 4WD · салон Black/Black", "Ультра 5 мест · салон Black/Black"],
            "3 800 нал, 3 700 ТИ",
        )
        block2, _ = _pin_inv_rows(
            block2,
            "T9",
            ["Ultra 5 мест 4WD · салон Black/Brown", "Ультра 5 мест · салон Black/Brown"],
            "3 850 нал, 3 750 ТИ",
        )
        block2, _ = _pin_inv_rows(block2, "T9", ["Ultra 7 мест 4WD", "Ультра 7 мест"], "3 900 нал, 3 800 ТИ")
        if block2 != block:
            text = text[:sp[0]] + block2 + text[sp[1]:]
            print("terms sync: pin TERMS_INV T4L 4WD / T7a4 / T9")
    text = ensure_tt9_inv_salon_rows(text)

    # --- TERMS_BG (safety; BG_BLOCK is the primary pin) ---
    sp = span(text, "TERMS_BG")
    if sp:
        block = text[sp[0]:sp[1]]
        block2 = block
        if '{model:"T4L",trim:"Актив 4WD"' not in block2:
            block2 = re.sub(
                r'(const TERMS_BG = \[)',
                r'\1\n      {model:"T4L",trim:"Актив 4WD",price:"2 350 нал, 2 250 ТИ"},\n      {model:"T4L",trim:"Прайм 4WD",price:"2 450 нал, 2 350 ТИ"}',
                block2,
                count=1,
            )
        else:
            block2, _ = _pin_inv_rows(block2, "T4L", ["Актив 4WD"], "2 350 нал, 2 250 ТИ")
            block2, _ = _pin_inv_rows(block2, "T4L", ["Прайм 4WD"], "2 450 нал, 2 350 ТИ")
        block2 = _reorder_t4l_term_rows(block2)
        block2, _ = _pin_inv_rows(block2, "T7", ["Актив 4WD", "Active 4WD"], "2 700 нал, 2 600 ТИ")
        block2, _ = _pin_inv_rows(block2, "T7", ["Прайм 2WD", "Prime 2WD"], "2 600 нал, 2 500 ТИ")
        block2, _ = _pin_inv_rows(block2, "T7", ["Прайм 4WD", "Prime 4WD"], "2 900 нал, 2 800 ТИ")
        block2, _ = _pin_inv_rows(block2, "T9", ["Прайм 5 мест", "Prime 5 мест 4WD"], "3 400 нал, 3 300 ТИ")
        block2, _ = _pin_inv_rows(block2, "T9", ["Ультра 5 мест", "Ultra 5 мест 4WD"], "3 700 нал, 3 600 ТИ")
        block2, _ = _pin_inv_rows(block2, "T9", ["Ультра 7 мест", "Ultra 7 мест 4WD"], "3 800 нал, 3 700 ТИ")
        if block2 != block:
            text = text[:sp[0]] + block2 + text[sp[1]:]
            print("terms sync: pin TERMS_BG T4L 4WD / T7a4 / T9")

    # --- PANGO_BG ---
    sp = span(text, "PANGO_BG")
    if sp:
        block = text[sp[0]:sp[1]]
        pins = {
            "t4la4": (2350000, 2250000),
            "t4lp4": (2450000, 2350000),
            "t7a4": (2700000, 2600000),
            "t7p": (2600000, 2500000),
            "t7p4": (2900000, 2800000),
            "tt9p": (3400000, 3300000),
            "tt9u": (3700000, 3600000),
            "tt9u7": (3800000, 3700000),
        }
        block2 = block
        for key, (cash, ti) in pins.items():
            pat = r"%s:\{cash:\d+,ti:\d+\}" % key
            if re.search(pat, block2):
                block2 = re.sub(pat, "%s:{cash:%d,ti:%d}" % (key, cash, ti), block2, count=1)
        if "t4la4:" not in block2:
            block2 = re.sub(
                r"(const PANGO_BG = \{)",
                r"\1\n      t4la4:{cash:2350000,ti:2250000},\n      t4lp4:{cash:2450000,ti:2350000}",
                block2,
                count=1,
            )
        if block2 != block:
            text = text[:sp[0]] + block2 + text[sp[1]:]
            print("terms sync: pin PANGO_BG T4L 4WD / T7a4 / T9")

    # --- SPEC_TODAY_CH ---
    spec_ch = (
        '    const SPEC_TODAY_CH = { /* 28.12.2026: спец T4L Актив 2WD 2 250 / 2 200 (было 2 150 / 2 100); 20.12 T7 Актив оставлен; w = было (нал, ТИ, тыс.) */\n'
        '      "t7|актив 2wd":{a:"up",b:"up",w:[2450,2350]},\n'
        '      "t4l|актив":{a:"up",b:"up",w:[2150,2100]}\n'
        '    };\n'
    )
    if "const SPEC_TODAY_CH" not in text:
        needle = "    function specFold(model, trim){"
        if needle in text:
            text = text.replace(needle, spec_ch + needle, 1)
            print("terms sync: insert SPEC_TODAY_CH")
    else:
        text, n = re.subn(
            r"    const SPEC_TODAY_CH = \{ /\*.*?\*/\n.*?    \};\n",
            spec_ch,
            text,
            count=1,
            flags=re.S,
        )
        if n:
            print("terms sync: refresh SPEC_TODAY_CH")

    # --- specPairTable colouring ---
    old_rows = '        const rows=list.map(r=>`<tr><td>${escape(r.trim)}</td><td class="num">${r.a?escape(r.a):"—"}</td><td class="num">${r.b?escape(r.b):"—"}</td></tr>`).join("");'
    new_rows = (
        '        const rows=list.map(r=>{\n'
        '          const key=specFold(r.model,r.trim);\n'
        '          const ch=(typeof SPEC_TODAY_CH==="object"&&SPEC_TODAY_CH[key])||{};\n'
        '          function numTd(field,val){\n'
        '            const d=val?ch[field]:"";\n'
        '            const cls=d==="down"?"num spec-down":d==="up"?"num spec-up":"num";\n'
        '            let note="";\n'
        '            if(d && Array.isArray(ch.w)){/*spec-was 16.12.2026: на сколько изменилось и что было*/\n'
        '              const now=String(val).replace(/\\s/g,"").match(/\\d+/g)||[];\n'
        '              const n0=Number(now[0]), n1=Number(now[1]);\n'
        '              if(n0&&n1){\n'
        '                const sg=x=>(x>0?"+":x<0?"−":"±")+Math.abs(x);\n'
        '                const fx=x=>String(x).replace(/\\B(?=(\\d{3})+(?!\\d))/g," ");\n'
        '                const d0=n0-ch.w[0], d1=n1-ch.w[1];\n'
        '                const dd=d0===d1?`${sg(d0)} тыс.`:`${sg(d0)} нал / ${sg(d1)} ТИ тыс.`;\n'
        '                note=`<small class="spec-was">${d==="up"?"▲":"▼"} ${dd} · было ${fx(ch.w[0])} / ${fx(ch.w[1])}</small>`;\n'
        '              }\n'
        '            }\n'
        '            return `<td class="${cls}">${val?escape(val):"—"}${note}</td>`;\n'
        '          }\n'
        '          return `<tr><td>${escape(r.trim)}</td>${numTd("a",r.a)}${numTd("b",r.b)}</tr>`;\n'
        '        }).join("");'
    )
    if old_rows in text:
        text = text.replace(old_rows, new_rows, 1)
        print("terms sync: pin specPairTable colouring")
    elif SPEC_OLD_TD in text:
        text = text.replace(SPEC_OLD_TD, SPEC_NEW_TD, 1)
        print("terms sync: pin spec-was notes (16.12.2026)")
    elif "numTd(" not in text and "function specPairTable(" in text:
        print("terms sync: WARNING specPairTable colouring anchor missing")


    # --- T4L row order in both columns: 2WD then 4WD ---
    if "list=list.slice().sort((a,b)=>{" in text:
        text = text.replace("list=list.slice().sort((a,b)=>{", "list.sort((a,b)=>{", 1)
        text = text.replace(
            '        const list=groups[k];\n        const title=list[0].model||"";\n        if(k==="t4l"){',
            '        let list=groups[k].slice();\n        const title=list[0].model||"";\n        if(k==="t4l"){',
            1,
        )
        print("terms sync: fix T4L sort const reassignment")
    elif 'if(k==="t4l"){' not in text and "function specPairTable(" in text:
        anchor = '        const list=groups[k];\n        const title=list[0].model||"";\n        const rows=list.map(r=>{'
        sorted_map = (
            '        let list=groups[k].slice();\n'
            '        const title=list[0].model||"";\n'
            '        if(k==="t4l"){\n'
            '          list.sort((a,b)=>{\n'
            '            const rank=r=>{\n'
            '              const t=String(r.trim||"").toLowerCase().replace(/ё/g,"е");\n'
            '              return (/4wd/.test(t)?2:0)+(/прайм|prime/.test(t)?1:0);\n'
            '            };\n'
            '            return rank(a)-rank(b);\n'
            '          });\n'
            '        }\n'
            '        const rows=list.map(r=>{'
        )
        if anchor in text:
            text = text.replace(anchor, sorted_map, 1)
            print("terms sync: pin T4L 2WD-then-4WD table order")
        else:
            print("terms sync: WARNING T4L sort anchor missing")

    # --- CSS ---
    css_num = ".terms-spec .spec-table .num{white-space:nowrap;font-weight:800;font-variant-numeric:tabular-nums}"
    css_add = (
        css_num
        + "\n.spec-table td.num.spec-down{color:#1b7a32;font-weight:700}"
        + "\n.spec-table td.num.spec-up{color:#c62828;font-weight:700}"
    )
    css_was = ".spec-table td.num small.spec-was{display:block;margin-top:2px;font-size:11px;line-height:1.25;font-weight:700;white-space:normal}"
    css_up = ".spec-table td.num.spec-up{color:#c62828;font-weight:700}"
    if "td.num.spec-down" not in text:
        if css_num in text:
            text = text.replace(css_num, css_add, 1)
            print("terms sync: insert spec-down/spec-up CSS")
        else:
            print("terms sync: WARNING CSS .num rule not found")
    if "spec-was{" not in text and css_up in text:
        text = text.replace(css_up, css_up + "\n" + css_was, 1)
        print("terms sync: insert spec-was CSS")
    return text

def pin_hide_yield_and_subtitle(text):
    """03.12.2026: в ТУ скрыть блоки «Доходность» и «Бонусы»; подзаголовок без них.
    Данные KM_CORRIDOR / TERMS_BONUS и калькулятор КМ не трогаем."""
    live = (
        '        `<div class="terms-top">`+\n'
        '        `<details class="terms-fold"><summary>Доходность</summary>`+\n'
        '        `<div class="terms-cards">`+termGroup((typeof kmFixRaw==="function"?KM_CORRIDOR.map(r=>Object.assign({},r,{km:kmFixRaw(r.km),note:kmFixRaw(r.note)})):KM_CORRIDOR),"km")+`</div></details>`+\n'
        '        `<details class="terms-fold"><summary>Бонусы</summary>`+\n'
        '        `<div class="terms-cards">`+termGroup(TERMS_BONUS,"bonus")+`</div></details>`+\n'
        '        `</div>`+\n'
    )
    if live in text:
        text = text.replace(live, "", 1)
        print("terms: hide Доходность/Бонусы (live fold)")
    section = (
        '        `<section><h2>Доходность</h2>`+\n'
        '        `<div class="terms-cards">`+termGroup(KM_CORRIDOR,"km")+`</div></section>`+\n'
        '        `<section><h2>Бонусы</h2>`+\n'
        '        `<div class="terms-cards">`+termGroup(TERMS_BONUS,"bonus")+`</div></section>`+\n'
    )
    if section in text:
        text = text.replace(section, "", 1)
        print("terms: hide Доходность/Бонусы (section)")
    h2 = (
        '        `<h2>Доходность</h2>`+\n'
        '        `<div class="terms-cards">`+termGroup(KM_CORRIDOR,"km")+`</div>`+\n'
        '        `<h2>Бонусы</h2>`+\n'
        '        `<div class="terms-cards">`+termGroup(TERMS_BONUS,"bonus")+`</div>`+\n'
    )
    if h2 in text:
        text = text.replace(h2, "", 1)
        print("terms: hide Доходность/Бонусы (h2)")
    old_sub = '["terms","₽","Торговые условия","Доходность, бонусы, МПТ, спец инвойс, приоритет"]'
    new_sub = '["terms","₽","Торговые условия","МПТ, спец инвойс, приоритет"]'
    if old_sub in text:
        text = text.replace(old_sub, new_sub)
        print("terms: pin subtitle without Доходность/Бонусы")
    return text


def _brace_block(text, head):
    """Span of '<head>{ ... }' (with trailing comma/newline) matched by braces, or None."""
    i = text.find(head)
    if i < 0:
        return None
    k = text.index("{", i)
    depth = 0
    for q in range(k, len(text)):
        if text[q] == "{":
            depth += 1
        elif text[q] == "}":
            depth -= 1
            if depth == 0:
                end = q + 1
                if text[end:end + 1] == ",":
                    end += 1
                if text[end:end + 1] == "\n":
                    end += 1
                return i, end
    return None


def pin_otp_bank(text):
    """05.12.2026: ВТБ и ОТП БАНК (ИП 3059/И) — банки калькулятора. 28.12.2026: ДМС ВТБ и ОТП 130 000.
    ВТБ: 12–84 мес, ставок ПВ 0–9,99% в ИП нет (kmBankRate возвращает «нет ставки»).
    ОТП («TENET Директ»): 12–96 мес. Порядок: Сбер, Совкомбанк, Альфа, Т-Банк, ВТБ, ОТП.
    Канон ОТП не знает, а ВТБ в KM_BANKS не держит: синк перезаписывает KM_BANKS /
    KM_BANK_MONTHS / KM_BANK_RATES. Пин возвращает недостающее; таблицы берёт из
    terms-calc-data.js этого репозитория. Работает и когда канон обновлён по другим банкам."""
    changed = False
    sp = span(text, "KM_BANKS")
    if sp:
        blk = text[sp[0]:sp[1]]
        nb = blk
        if '{id:"vtb"' not in nb:
            if '{id:"otp"' in nb:
                nb = re.sub(r'(\n\s*)(\{id:"otp")', r'\1{id:"vtb", name:"ВТБ", fee:130000},\1\2', nb, count=1)
            else:
                nb = re.sub(r"\n(\s*)\];$", r',\n\1  {id:"vtb", name:"ВТБ", fee:130000}\n\1];', nb, count=1)
        if '{id:"otp"' not in nb:
            nb = re.sub(r"\n(\s*)\];$", r',\n\1  {id:"otp", name:"ОТП", fee:130000}\n\1];', nb, count=1)
        if nb != blk:
            text = text[:sp[0]] + nb + text[sp[1]:]
            changed = True
    sp = span(text, "KM_BANK_MONTHS")
    if sp:
        blk = text[sp[0]:sp[1]]
        nb = blk
        if "otp:[" not in nb:
            nb = re.sub(r"(\n\s*)(tbank:\[)", r"\1otp:[12,24,36,48,60,72,84,96],\1\2", nb, count=1)
        if "vtb:[" not in nb:
            nb = re.sub(r"(\n\s*)(tbank:\[[^\]]*\])", r"\1\2,\1vtb:[12,24,36,48,60,72,84]", nb, count=1)
        if nb != blk:
            text = text[:sp[0]] + nb + text[sp[1]:]
            changed = True
    sp = span(text, "KM_BANK_RATES")
    if sp:
        need = [b for b in ("vtb", "otp") if "\n      %s:{" % b not in text[sp[0]:sp[1]]]
        if need:
            try:
                local = Path("terms-calc-data.js").read_text(encoding="utf-8")
            except Exception as e:
                print("terms sync: vtb/otp pin skipped:", e)
                return text
            ls = span(local, "KM_BANK_RATES")
            lrates = local[ls[0]:ls[1]] if ls else ""
            for bank in need:
                lb = _brace_block(lrates, "      %s:{" % bank)
                sp = span(text, "KM_BANK_RATES")
                blk = text[sp[0]:sp[1]]
                m = re.search(r"\n      tbank:\{\n", blk)
                if lb and m:
                    nb = blk[:m.start() + 1] + lrates[lb[0]:lb[1]] + blk[m.start() + 1:]
                    text = text[:sp[0]] + nb + text[sp[1]:]
                    changed = True
    if changed:
        print("terms sync: pin ВТБ / ОТП (KM_BANKS / KM_BANK_MONTHS / KM_BANK_RATES)")
    return text


def pin_sber_max84(text):
    """16.12.2026 (pt459u): «Сбер ДИРЕКТ 9-10 лет больше нет, оставляем сбер мах 7 лет».
    Сбер в KM_BANK_MONTHS — только 12–84 мес. Канон ещё держит 96/108/120 у Сбера; синк вернул бы их.
    Сроки других банков (Альфа, Т-Банк, ОТП 96 и т. д.) не трогаем. Ставки KM_BANK_RATES не режем:
    kmBankRate берёт ставку по индексу срока, лишние колонки Сбера просто не используются."""
    sp = span(text, "KM_BANK_MONTHS")
    if not sp:
        return text
    blk = text[sp[0]:sp[1]]
    def _cut(m):
        vals = [v for v in re.findall(r"\d+", m.group(1)) if int(v) <= 84]
        return "sber:[" + ",".join(vals) + "]"
    nb = re.sub(r"\bsber:\[([^\]]*)\]", _cut, blk, count=1)
    if nb != blk:
        print("terms sync: pin Сбер максимум 84 мес (7 лет)")
        text = text[:sp[0]] + nb + text[sp[1]:]
    return text


def pin_otp_plus_l6(text):
    """11.12.2026 (pt411u): ОТП Директ для Tenet Plus L6 («Tenet Plus Директ», с 04.12.2026).
    Таблица otp.plusL6 живёт в terms-calc-data.js этого репозитория. Если синк или
    канон вернёт блок ОТП без plusL6, пин дописывает его в конец блока otp."""
    sp = span(text, "KM_BANK_RATES")
    if not sp:
        return text
    rates = text[sp[0]:sp[1]]
    ob = _brace_block(rates, "\n      otp:{")
    if not ob:
        return text
    otp = rates[ob[0]:ob[1]]
    if "plusL6:{" in otp:
        return text
    try:
        local = Path("terms-calc-data.js").read_text(encoding="utf-8")
    except Exception as e:
        print("terms sync: otp plusL6 pin skipped:", e)
        return text
    ls = span(local, "KM_BANK_RATES")
    if not ls:
        return text
    lr = local[ls[0]:ls[1]]
    lob = _brace_block(lr, "\n      otp:{")
    if not lob:
        return text
    lotp = lr[lob[0]:lob[1]]
    lb = _brace_block(lotp, "plusL6:{")
    if not lb:
        return text
    lblock = lotp[lb[0]:lb[1]].rstrip(",\n")
    # otp ends with "\n        }\n      }"; insert after last group
    tail = otp.rindex("\n      }")
    new_otp = otp[:tail] + ",\n        " + lblock + otp[tail:]
    rates = rates[:ob[0]] + new_otp + rates[ob[1]:]
    print("terms sync: pin ОТП Директ plusL6")
    return text[:sp[0]] + rates + text[sp[1]:]


def pin_bank_rates(text):
    """05.12.2026: ставки банков TENET ФИНАНС по ИП 3059/И от 03.12.2026 (с 04.12.2026).
    Канон ещё несёт ИП 2641/И (комментарий в начале KM_BANK_RATES), синк возвращал бы
    старые ставки. Пока канон на 2641/И, берём блок KM_BANK_RATES из terms-calc-data.js
    этого репозитория. Как только канон обновится (комментарий уже не 2641/И), пин молчит."""
    try:
        local = Path("terms-calc-data.js").read_text(encoding="utf-8")
    except Exception as e:
        print("terms sync: bank rates pin skipped:", e)
        return text
    ls = span(local, "KM_BANK_RATES")
    ts = span(text, "KM_BANK_RATES")
    if not ls or not ts:
        return text
    lb = local[ls[0]:ls[1]]
    cur = text[ts[0]:ts[1]]
    if ("ИП 3172/И" not in lb and "ИП 3059/И" not in lb) or cur == lb:
        return text
    if "ИП 2641/И" not in cur[:200]:
        print("terms sync: canon KM_BANK_RATES already newer than 2641/И -> pin skipped")
        return text
    print("terms sync: pin KM_BANK_RATES ИП 3059/И")
    return text[:ts[0]] + lb + text[ts[1]:]


def ensure_local(text):
    text = ensure_km_mgr(text)
    text = drop_sold_tests(text)
    text = ensure_t9(text)
    text = ensure_sold_out(text)
    text = ensure_prio_sold(text)
    text = text.replace(
        'vin:"EDEDD24B2SG003755",trim:"Ультра 4WD",year:"2025",color:"Светло-серый",extra:"",pay:500,bonus:3000,reserved:true,seller:"Спицын"',
        'vin:"EDEDD24B2SG003755",trim:"Ультра 4WD",year:"2025",color:"Светло-серый",extra:"",pay:500,bonus:3000,sold:true,seller:"Спицын"',
        1,
    )
    if "l4e:{cash:2350000" not in text and "tt9u:{cash:3800000,ti:3500000}" in text:
        text = text.replace(
            "tt9u:{cash:3800000,ti:3500000}",
            "tt9u:{cash:3800000,ti:3500000},\n      l4e:{cash:2350000,ti:2250000},\n      l6u:{cash:2600000,ti:2450000}",
            1,
        )
    text = move_plus_specs(text)
    text = drop_sold_vin_specs(text)
    # 27.10.2026: КМ «A / B» из Sheet = фикс A с ТИ / B без ТИ строго по позиции.
    # 18.11.2026: pin_t7 в patch_km_fix.fix_data держит T7 0/50 и 5 приоритетных VIN 0/50,
    # даже если Sheet/канон вернут старое 30/80.
    # Кредит T7 (18.11.2026): t7p/t7a4/t7p4 = 50/30; NO_CREDIT держит t7a (Актив 2WD) на cr 0 / crBack 0.
    try:
        import patch_km_fix
        text = patch_km_fix.fix_data(text)
    except Exception as e:
        print("terms sync: km-fix skipped:", e)
    text = ensure_l6u4(text)
    text = ensure_terms_date(text)
    try:
        import patch_km_fix
        text = patch_km_fix.pin_l6(text)
        if hasattr(patch_km_fix, "pin_l6u4_ui"):
            text = patch_km_fix.pin_l6u4_ui(text)
        if hasattr(patch_km_fix, "pin_rrc_2026"):
            text = patch_km_fix.pin_rrc_2026(text)
    except Exception as e:
        print("terms sync: l6 pin skipped:", e)
    text = ensure_pango_rates(text)
    text = pin_bank_dms(text)
    text = pin_bank_rates(text)
    text = pin_otp_bank(text)
    text = pin_bank_dms(text)
    text = pin_sber_max84(text)
    text = pin_otp_plus_l6(text)
    try:
        import patch_km_fix
        if hasattr(patch_km_fix, "pin_t4l_4wd"):
            text = patch_km_fix.pin_t4l_4wd(text)
        if hasattr(patch_km_fix, "pin_km_rop"):
            text = patch_km_fix.pin_km_rop(text)
    except Exception as e:
        print("terms sync: t4l 4wd pin skipped:", e)
    text = pin_t7_prime_spec(text)
    # 01.12.2026: «TENET Plus Выбор» = спец T+ (без +70 000). Пин, чтобы синк не вернул надбавку.
    text = ensure_tplus_choice(text)
    # 19.11.2026: спец «Без границ» до 31.12. Пин, чтобы синк ТУ не стёр программу.
    try:
        if hasattr(patch_km_fix, "ensure_borderless"):
            text = patch_km_fix.ensure_borderless(text)
    except NameError:
        try:
            import patch_km_fix as _km
            text = _km.ensure_borderless(text)
        except Exception as e:
            print("terms sync: borderless skipped:", e)
    except Exception as e:
        print("terms sync: borderless skipped:", e)
    text = pin_spec_today(text)
    text = pin_hide_yield_and_subtitle(text)
    try:
        import patch_km_fix
        if hasattr(patch_km_fix, "pin_jan2027_terms"):
            text = patch_km_fix.pin_jan2027_terms(text)
    except Exception as e:
        print("terms sync: jan2027 pin skipped:", e)
    try:
        import patch_km_fix
        if hasattr(patch_km_fix, "pin_km_month_start"):
            text = patch_km_fix.pin_km_month_start(text)
    except Exception as e:
        print("terms sync: km month start pin skipped:", e)
    # 13.12.2026 (pt422u): T4L Active 4WD / Prime 4WD — сбор Директа 6%, спец +100к. После month_start (fee 0.01).
    try:
        import patch_km_fix
        if hasattr(patch_km_fix, "pin_t4l_direct_fee_spec"):
            text = patch_km_fix.pin_t4l_direct_fee_spec(text)
    except Exception as e:
        print("terms sync: t4l direct fee/spec pin skipped:", e)
    # 21.12.2026: T4L МТ, сбор 6%. После month_start (fee 0.01) и после пина T4L.
    try:
        import patch_km_fix
        if hasattr(patch_km_fix, "pin_t4l_mt"):
            text = patch_km_fix.pin_t4l_mt(text)
    except Exception as e:
        print("terms sync: t4l mt pin skipped:", e)
    # 24.12.2026: T7 Актив 4WD бонус 0, сбор 3%. После month_start (fee 0.01).
    try:
        import patch_km_fix
        if hasattr(patch_km_fix, "pin_t7a4_bonus_fee"):
            text = patch_km_fix.pin_t7a4_bonus_fee(text)
    except Exception as e:
        print("terms sync: t7a4 bonus/fee pin skipped:", e)
    # 26.12.2026: T4L Актив/Прайм 2WD бонус 0 сбор 4%; T7 Актив 2WD сбор 3%.
    # После month_start (fee 0.01) и после пина T4L 6% (t4lp больше не 6%).
    try:
        import patch_km_fix
        if hasattr(patch_km_fix, "pin_t4la_t4lp_t7a_bonus_fee"):
            text = patch_km_fix.pin_t4la_t4lp_t7a_bonus_fee(text)
    except Exception as e:
        print("terms sync: t4la/t4lp/t7a bonus/fee pin skipped:", e)
    return text


def main():
    try:
        canon = urllib.request.urlopen(SRC, timeout=30).read().decode("utf-8")
    except Exception as e:
        print("terms sync: fetch failed", e)
        return 0
    if len(canon) < 15000 or "PLACEHOLDER" in canon:
        print("terms sync: source looks wrong, size", len(canon))
        return 0
    blocks = {}
    for n in DATA:
        s = span(canon, n)
        if not s:
            print("terms sync: missing", n, "in source -> skip")
            return 0
        blocks[n] = canon[s[0]:s[1]]
    if len(ROW.findall(blocks["KM_MODELS"])) < 10:
        print("terms sync: too few KM_MODELS rows -> skip")
        return 0
    for p in TARGETS:
        if not p.exists() or p.stat().st_size < 100000:
            continue
        src = p.read_text(encoding="utf-8")
        out = src
        for n in DATA:
            s = span(out, n)
            if not s:
                print(p, "anchor missing", n, "-> skip file")
                out = None
                break
            new = merge_models(blocks[n], out[s[0]:s[1]]) if n == "KM_MODELS" else blocks[n]
            out = out[:s[0]] + new + out[s[1]:]
        if out is None:
            continue
        out = ensure_local(out)
        if out == src:
            print(p, "terms already in sync")
            continue
        if not js_ok(out):
            print(p, "JS check failed -> not written")
            continue
        p.write_text(out, encoding="utf-8")
        m = re.search(r'const TERMS_DATE = "([^"]*)"', out)
        print(p, "terms synced, TERMS_DATE", m.group(1) if m else "?")
    return 0


if __name__ == "__main__":
    sys.exit(main())
