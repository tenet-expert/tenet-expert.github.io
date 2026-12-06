#!/usr/bin/env python3
"""Merge stock-part1.json + stock-part2.json into stock.json and apply manual reservations.

reserved = reserved already set in parts (PISEC etc., never cleared)  OR  VIN listed in manual-reserved.json.
Usage: python3 scripts/merge_stock.py [--pretty]   (default: one-line compact, as on the live site)
"""
import json
import sys
from pathlib import Path

MANUAL = Path("manual-reserved.json")


def load_manual():
    if not MANUAL.exists():
        print("manual-reserved.json: not found, no manual reservations")
        return set()
    try:
        d = json.loads(MANUAL.read_text(encoding="utf-8"))
    except Exception as e:  # never break the stock rebuild because of this file
        print("WARN manual-reserved.json unreadable:", e)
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


def main():
    pretty = "--pretty" in sys.argv[1:]
    cars, seen, upd, dealer = [], set(), "", "ООО «ЭКСПЕРТ АВТО САМАРА»"
    for name in ("stock-part1.json", "stock-part2.json"):
        p = json.loads(Path(name).read_text(encoding="utf-8"))
        upd = p.get("updated") or upd
        dealer = p.get("dealer") or dealer
        for c in p.get("cars") or []:
            v = c.get("vin")
            if v and v not in seen:
                seen.add(v)
                normalize_t7_color(c)
                normalize_salon(c)
                cars.append(c)
    if len(cars) < 40:
        raise SystemExit(f"too few cars: {len(cars)}")

    # Preserve flags already written by the local sync (spec/taxi from Logic Star
    # CSVs). This CI copy has no CSVs and must not strip those flags. reserved is
    # not copied from the previous file: it comes from parts or manual-reserved.json
    # so a VIN removed from the manual list can actually be un-reserved.
    FLAG_KEYS = ("spec", "taxi", "corp", "mpt")
    prev = {}
    stock_path = Path("stock.json")
    if stock_path.exists():
        try:
            old = json.loads(stock_path.read_text(encoding="utf-8"))
            for c in old.get("cars") or []:
                v = c.get("vin")
                if v:
                    prev[str(v)] = c
        except Exception as e:
            print("WARN previous stock.json unreadable:", e)
    preserved = {k: 0 for k in FLAG_KEYS}
    for c in cars:
        old = prev.get(str(c.get("vin") or ""))
        if not old:
            continue
        for k in FLAG_KEYS:
            if old.get(k) is True and c.get(k) is not True:
                c[k] = True
                preserved[k] += 1
    print("preserved flags from stock.json:", preserved)

    manual = load_manual()
    applied = []
    for c in cars:
        if str(c.get("vin", "")).strip().upper() in manual and c.get("reserved") is not True:
            c["reserved"] = True  # new key is appended last, same as parts' own reserved flags
            applied.append(c["vin"])

    out = {"updated": upd, "dealer": dealer, "cars": cars}
    taxi_file=Path("taxi-vins.json")
    if taxi_file.exists():
        taxis=set(json.loads(taxi_file.read_text(encoding="utf-8")))
        for c in cars:
            if str(c.get("vin") or "").strip().upper() in taxis:
                c["taxi"]=True
        print("Logicstars taxi flags:",sum(c.get("taxi") is True for c in cars))
    else:
        print("taxi-vins.json absent; keep existing taxi flags")
    if pretty:
        text = json.dumps(out, ensure_ascii=False, indent=2) + "\n"
    else:
        text = json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n"
    Path("stock.json").write_text(text, encoding="utf-8")

    reserved = [c["vin"] for c in cars if c.get("reserved")]
    missing = sorted(manual - {str(c["vin"]).upper() for c in cars})
    print("wrote stock.json", len(cars), upd)
    print("manual applied:", len(applied), applied)
    print("reserved total:", len(reserved), reserved)
    if missing:
        print("manual VINs not in stock (ignored):", missing)


def build_changes_hook():
    """«Что нового за день»: после сборки stock.json обновляем changes.json и кладём его в индекс git.
    Только в GitHub Actions (rebuild-stock.yml делает `git add stock.json`, а токен бота не может править
    workflow-файлы — поэтому changes.json добавляется в индекс отсюда). Любой сбой игнорируется."""
    import os, subprocess, sys
    if os.environ.get("GITHUB_ACTIONS") != "true":
        return
    try:
        here = Path(__file__).resolve().parent
        subprocess.run([sys.executable, str(here / "build_changes.py")], check=True)
        subprocess.run(["git", "add", "changes.json"], check=False)
    except Exception as e:  # never break stock rebuild
        print("build_changes skipped:", e)


if __name__ == "__main__":
    main()
    build_changes_hook()
