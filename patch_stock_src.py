from pathlib import Path
import json, re, urllib.request

cars = []
upd = ""


def load_manual_reserved():
    """manual-reserved.json: manual reservations applied on top of parts (see scripts/merge_stock.py)."""
    p = Path("manual-reserved.json")
    if not p.exists():
        return set()
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        print("manual-reserved.json unreadable", e)
        return set()
    items = d.get("vins", []) if isinstance(d, dict) else d
    out = set()
    for it in items or []:
        v = it.get("vin") if isinstance(it, dict) else it
        if isinstance(v, str) and v.strip():
            out.add(v.strip().upper())
    return out

def normalize_salon(car):
    """Keep Logicstars interior colour. Black/Brown and Russian чёрный/черный/коричневый, any case."""
    if not isinstance(car, dict) or "salon" not in car:
        return car
    raw = car.get("salon")
    if raw is None:
        return car
    s = str(raw).strip().lower().replace("ё", "е")
    if not s:
        return car
    if "черно-корич" in s or "коричн" in s or "brown" in s or "korich" in s:
        car["salon"] = "Brown"
    elif "черн" in s or "black" in s:
        car["salon"] = "Black"
    else:
        car["salon"] = str(raw).strip()
    return car


def normalize_t7_color(car):
    """T7 only: colour «Голубой» is stored as «Сине-зелёный». Other cars and colours are left as-is."""
    if not isinstance(car, dict):
        return car
    model = str(car.get("model") or "").strip().lower()
    name = str(car.get("name") or "").strip()
    if (model == "t7" or name == "T7") and car.get("color") == "Голубой":
        car["color"] = "Сине-зелёный"
    return car


_TRIM_DICT = None


def normalize_trim(car):
    """Display-only: trim names from CM.Expert dictionary (trim-dictionary.csv: old,new,count).
    Keys may be "<model> <trim>" or bare "<trim>". Applied at build time only; stock parts/feed untouched."""
    global _TRIM_DICT
    if not isinstance(car, dict):
        return car
    if _TRIM_DICT is None:
        import csv
        _TRIM_DICT = {}
        p = Path("trim-dictionary.csv")
        if p.exists():
            try:
                with p.open(encoding="utf-8-sig", newline="") as f:
                    for r in csv.DictReader(f):
                        o, n = (r.get("old") or "").strip(), (r.get("new") or "").strip()
                        if o and n:
                            _TRIM_DICT[o] = n
            except Exception as e:
                print("trim-dictionary.csv unreadable", e)
    trim = str(car.get("trim") or "").strip()
    name = str(car.get("name") or "").strip()
    if not trim:
        return car
    full = _TRIM_DICT.get(f"{name} {trim}") if name else None
    if full and full.startswith(name + " "):
        car["trim"] = full[len(name) + 1:]
    elif trim in _TRIM_DICT:
        car["trim"] = _TRIM_DICT[trim]
    return car


def add_payload(payload):
    global upd, cars
    if not isinstance(payload, dict):
        return
    if payload.get("updated"):
        upd = payload["updated"]
    cars.extend(payload.get("cars") or [])

def load_stock_file(name):
    p = Path(name)
    if not p.exists():
        return None
    try:
        payload = json.loads(p.read_text())
    except Exception:
        return None
    if not isinstance(payload, dict):
        return None
    return payload

# Prefer merged stock.json (spec/reserved/taxi/corp/mpt already applied by
# the local sync). Parts are loaded after it only for VINs that stock.json
# does not have: first-VIN-wins dedup would otherwise drop those flags.
stock_payload = load_stock_file("stock.json")
stock_n = len([c for c in ((stock_payload or {}).get("cars") or []) if c.get("vin")])
if stock_n >= 40:
    add_payload(stock_payload)
    print("STOCK source: stock.json", stock_n)
    for name in ("stock-part1.json", "stock-part2.json"):
        payload = load_stock_file(name)
        if payload:
            add_payload(payload)
else:
    print("STOCK source: parts (stock.json missing or too small)")
    for name in ("stock-part1.json", "stock-part2.json"):
        payload = load_stock_file(name)
        if payload:
            add_payload(payload)

if len({c.get("vin") for c in cars if c.get("vin")}) < 40:
    try:
        from urllib.parse import urlencode
        req = urllib.request.Request(
            "https://rentry.co/api/fetch/r9747p7v",
            data=urlencode({"edit_code": "KLRBcuns"}).encode(),
            method="POST",
            headers={"User-Agent": "tenet-expert-stock"},
        )
        with urllib.request.urlopen(req, timeout=20) as r:
            body = json.loads(r.read().decode("utf-8"))
        text = (body.get("content") or {}).get("text") or ""
        add_payload(json.loads(text))
        print("stock fetched from rentry", len(cars))
    except Exception as e:
        print("rentry stock fetch fail", e)

seen = set()
uniq = []
for c in cars:
    vin = c.get("vin")
    if not vin or vin in seen:
        continue
    seen.add(vin)
    uniq.append(c)

DEMO_VINS = {"EDXGD34B2TE109064", "EDXGB32B0TE110108"}
SOLD_VINS = {"EDEDD24B2SG003755"}
uniq = [c for c in uniq if c.get("vin") not in DEMO_VINS and str(c.get("vin") or "").upper() not in SOLD_VINS]

def classify_t9(car):
    vin = str(car.get("vin") or "").upper()
    t = str(car.get("trim") or "").lower()
    if vin == "EDEHD24B9TE092948":
        car["demo"] = True
    if vin.startswith("EDXDC24"):
        car["model"] = "ta8"
        car["name"] = "A8"
        if vin == "EDXDC24B0TG040024":
            car["invoice"] = False
            car["demo"] = True
            car["mpt"] = False
            car["corp"] = False
        return car
    if vin.startswith("EDEHD24"):
        car["model"] = "tt9"
        car["name"] = "T9"
        car["invoice"] = False
        rrc = car.get("rrc")
        if not rrc or rrc in (4335000, 4640000, 4710000):
            car["rrc"] = 3949000 if "прайм" in t else 4299000
        return car
    if vin.startswith("EDEDD24") or str(car.get("model") or "") == "t9":
        car["model"] = "t9"
        if str(car.get("name") or "") in ("T9", "t9", "TT9", "tt9") or not car.get("name"):
            car["name"] = "Tiggo 9"
    return car

uniq = [classify_t9(c) for c in uniq]

NOT_INVOICE = {"EDXGD34B7TE034443"}
for c in uniq:
    if str(c.get("vin") or "").strip().upper() in NOT_INVOICE:
        c["invoice"] = False
        print("not invoice", c.get("vin"))

# reserved from parts (PISEC) is kept as is; manual-reserved.json VINs are added on top
MANUAL_RESERVED = load_manual_reserved()
for c in uniq:
    if str(c.get("vin") or "").strip().upper() in MANUAL_RESERVED:
        c["reserved"] = True
print("reserved in STOCK:", sum(1 for c in uniq if c.get("reserved")), "manual list:", len(MANUAL_RESERVED))

# T4L 103208 / 095545 / 093989 sold 05.10.2026 (Склад): no stubs re-added.
EXCL_CARS = {
}
by_vin = {str(c.get("vin") or ""): c for c in uniq}
for vin, stub in EXCL_CARS.items():
    car = by_vin.get(vin)
    if car is None:
        car = dict(stub)
        if vin in MANUAL_RESERVED:
            car["reserved"] = True
        uniq.append(car)
        by_vin[vin] = car
        print("excl added", vin)
    else:
        car["invoice"] = True
        note = str(car.get("note") or "").replace("эксклюзив", "СУПЕРСПЕЦ")
        if "СУПЕРСПЕЦ" not in note:
            car["note"] = (note + " · " + stub["note"].split(" · ", 1)[-1]).strip(" ·")
        else:
            car["note"] = note
        print("excl invoice", vin)

for c in uniq:
    normalize_t7_color(c)
    normalize_trim(c)
    normalize_salon(c)

if len(uniq) < 40:
    print("skip stock inject, only", len(uniq), "cars")
    raise SystemExit(0)

targets = [p for p in (Path("_site/index.html"), Path("index.html")) if p.exists()]
if not targets:
    print("no index.html to patch")
    raise SystemExit(0)

for html_path in targets:
    html = html_path.read_text()
    if upd:
        html = re.sub(
            r"const STOCK_META = \{.*?\};",
            "const STOCK_META = {updated:%s, dealer:\"ООО «ЭКСПЕРТ АВТО САМАРА»\"};" % json.dumps(upd, ensure_ascii=False),
            html,
            count=1,
        )
    m = re.search(r"const STOCK = (\[.*?\]);", html, re.S)
    if not m:
        print("STOCK array not found in", html_path)
        raise SystemExit(1)
    html = html[: m.start(1)] + json.dumps(uniq, ensure_ascii=False) + html[m.end(1) :]
    html_path.write_text(html)
    print("patched", html_path, "STOCK", len(uniq), "updated", upd)
