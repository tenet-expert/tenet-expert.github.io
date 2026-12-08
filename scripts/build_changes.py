#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""changes.json — «Что нового за день» по складу.

Сравнивает соседние версии stock.json из истории git (и manual-reserved.json — он уже
учтён внутри stock.json флагом reserved, отдельная ветка не нужна) и пишет события:
  new_in   — новый а/м в салоне          new_way — новый а/м в пути
  arrived  — из «в пути» пришёл в салон   gone    — ушёл со склада
  reserved / unreserved — бронь поставлена / снята
  price    — изменился РРЦ (rrc)
Запуск из корня репозитория (нужна полная история: fetch-depth 0):
  python3 scripts/build_changes.py            # пишет changes.json
Ничего, кроме полей машины из публичного stock.json, в файл не попадает.
"""
import json
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "changes.json"
WINDOW_DAYS = 14   # глубина истории событий в файле
MAX_EVENTS = 400


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def load_snap(rev):
    try:
        data = json.loads(git("show", f"{rev}:stock.json"))
    except Exception:
        return None
    cars = data.get("cars") if isinstance(data, dict) else data
    if not isinstance(cars, list):
        return None
    return {"updated": data.get("updated", "") if isinstance(data, dict) else "", "cars": {c["vin"]: c for c in cars if c.get("vin")}}


def title(c):
    parts = [c.get("model") or "", c.get("trim") or ""]
    t = " ".join(p for p in parts if p).strip() or (c.get("name") or c.get("vin"))
    t = (c.get("model") or "").upper() + t[len(c.get("model") or ""):]
    return t


CAT = {"price": "price", "spec_on": "spec", "spec_off": "spec", "invoice_on": "spec", "invoice_off": "spec",
       "mpt_on": "spec", "mpt_off": "spec", "corp_on": "spec", "corp_off": "spec", "terms": "spec"}


def ev(ts, upd, typ, c, text, **extra):
    d = {"ts": ts, "updated": upd, "type": typ, "cat": CAT.get(typ, "stock"), "vin": c.get("vin", ""),
         "model": c.get("model", ""), "trim": c.get("trim", ""), "color": c.get("color", ""), "text": text}
    d.update(extra)
    return d


def fmt_money(v):
    try:
        return f"{int(v):,}".replace(",", " ") + " ₽"
    except Exception:
        return str(v)


def diff(old, new, ts):
    out = []
    upd = new["updated"]
    o, n = old["cars"], new["cars"]
    for vin, c in n.items():
        if vin not in o:
            if c.get("status") == "way":
                out.append(ev(ts, upd, "new_way", c, f"В пути: {title(c)}"))
            else:
                out.append(ev(ts, upd, "new_in", c, f"В салоне: {title(c)}"))
            if c.get("reserved"):
                out.append(ev(ts, upd, "reserved", c, f"Бронь: {title(c)}"))
            continue
        p = o[vin]
        if p.get("status") == "way" and c.get("status") != "way":
            out.append(ev(ts, upd, "arrived", c, f"Пришёл в салон: {title(c)}"))
        if not p.get("reserved") and c.get("reserved"):
            out.append(ev(ts, upd, "reserved", c, f"Бронь: {title(c)}"))
        if p.get("reserved") and not c.get("reserved"):
            out.append(ev(ts, upd, "unreserved", c, f"Бронь снята: {title(c)}"))
        for fld, lab_on, lab_off in (("spec", "Спец. цена", "Спец. цена снята"), ("invoice", "Спец. инвойс", "Спец. инвойс снят"),
                                     ("mpt", "МПТ", "МПТ снят"), ("corp", "Корпоратив", "Корпоратив снят")):
            was, now = bool(p.get(fld)), bool(c.get(fld))
            if was != now:
                out.append(ev(ts, upd, fld + ("_on" if now else "_off"), c, (lab_on if now else lab_off) + ": " + title(c)))
        a, b = p.get("rrc"), c.get("rrc")
        if a and b and a != b:
            out.append(ev(ts, upd, "price", c, f"РРЦ {title(c)}: {fmt_money(a)} → {fmt_money(b)}", old=a, new=b, delta=b - a))
    for vin, c in o.items():
        if vin not in n:
            out.append(ev(ts, upd, "gone", c, f"Ушёл со склада: {title(c)}"))
    return out


TERMS_RE = __import__("re").compile(r"^(РРЦ|ТУ\b|Торгов|Прайс|прайс|Спец|спец|Цен)", __import__("re").I)
SPEC_RE = __import__("re").compile(r"спец|выбор|без границ|корп|мпт", __import__("re").I)


# ---- NEWS для менеджеров: внутренние вещи (сборы, доходность, маржа, КВ, закуп, пины, техника сайта) не показываем ----
import re as _re
INTERNAL_RE = _re.compile(
    r"сбор|доходност|маржа|маржин|премия банка|премии банка|\bкв\b|закуп|входная цена|дилерск\w* цен|субсид|"
    r"\bпин\b|пина|пины|пин-|код[аы]?\b|парол|"
    r"\bфикс\b|\bfix\b|patch|патч|layout|вёрстк|верстк|workflow|\bbot\b|\bбот\b|\bci\b|pages|тест p\d|\bdeploy",
    _re.I)
# Ручные формулировки для менеджеров по теме коммита (подстрока темы → текст; None = скрыть).
MANAGER_TEXT = [
    ("в тесте p6px", "РРЦ L6 Ультра 2WD: 3 060 000 — обновлена в калькуляторе, КП и на складе"),
    ("КМ 0/50 и сбор", None),
    ("порядок T4L", None),
    ("цвет изменений в спец-таблицах", "Цены T4L 4WD, T7 и T9 обновлены"),
    ("скрыть доходность и бонусы", "Спецпредложение и «Выбор» T+ L4/L6 обновлены"),
    ("комиссия банков", None),
    ("пин «Выбора»", None),
]


def manager_text(subj):
    """Возвращает текст события для менеджеров или None, если событие внутреннее."""
    s = subj.strip()
    for key, val in MANAGER_TEXT:
        if key.lower() in s.lower():
            return val
    if INTERNAL_RE.search(s):
        return None
    return s


def commit_events(since):
    """Изменения торговых условий и цен — по темам коммитов (их пишем человеческим текстом).
    РРЦ/цены → cat=price; спеццены, «Выбор», «Без границ», МПТ → cat=spec."""
    out = []
    try:
        log = git("log", f"--since={since}", "--format=%H\t%cI\t%s").strip().splitlines()
    except Exception:
        return out
    for l in log:
        parts = l.split("\t", 2)
        if len(parts) < 3:
            continue
        sha, ts, subj = parts
        if not TERMS_RE.search(subj):
            continue
        text = manager_text(subj)
        if text is None:
            continue
        if len(text) > 150:
            text = text[:147] + "…"
        spec = bool(SPEC_RE.search(subj)) and not subj.lower().startswith("ррц")
        out.append({"ts": ts, "updated": "", "type": "terms", "cat": "spec" if spec else "price", "vin": "", "model": "",
                    "trim": "", "color": "", "text": text, "sha": sha[:7]})
    return out


def main():
    since = (datetime.now(timezone.utc) - timedelta(days=WINDOW_DAYS + 1)).isoformat()
    log = git("log", f"--since={since}", "--format=%H\t%cI", "--", "stock.json").strip().splitlines()
    revs = [(l.split("\t")[0], l.split("\t")[1]) for l in log if l.strip()]
    # на один коммит глубже окна — база для первой пары
    older = git("log", f"--before={since}", "-n", "1", "--format=%H\t%cI", "--", "stock.json").strip()
    if older:
        revs.append(tuple(older.split("\t")))
    revs.reverse()  # от старых к новым
    snaps = []
    for sha, ts in revs:
        s = load_snap(sha)
        if s:
            snaps.append((sha, ts, s))
    # рабочая копия — если новее HEAD (после merge_stock.py, ещё не закоммичено)
    try:
        cur = json.loads((ROOT / "stock.json").read_text(encoding="utf-8"))
        cars = cur.get("cars") if isinstance(cur, dict) else cur
        cur_s = {"updated": cur.get("updated", "") if isinstance(cur, dict) else "", "cars": {c["vin"]: c for c in cars if c.get("vin")}}
        if not snaps or snaps[-1][2]["cars"] != cur_s["cars"]:
            snaps.append(("worktree", datetime.now(timezone.utc).isoformat(timespec="seconds"), cur_s))
    except Exception as e:
        print("worktree stock.json:", e, file=sys.stderr)
    events = []
    for (_, _, a), (sha, ts, b) in zip(snaps, snaps[1:]):
        # тот же момент данных → не дублируем
        events.extend(diff(a, b, ts))
    events.extend(commit_events(since))
    # последние события сверху; внутри одного ts — по типу
    events = [e for e in events if not (e.get("type") == "terms" and manager_text(e.get("text", "")) is None)]
    events.sort(key=lambda e: (e["ts"], e["vin"]), reverse=True)
    cutoff = (datetime.now(timezone.utc) - timedelta(days=WINDOW_DAYS)).isoformat()
    events = [e for e in events if e["ts"] >= cutoff][:MAX_EVENTS]
    out = {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "stock_updated": snaps[-1][2]["updated"] if snaps else "",
        "window_days": WINDOW_DAYS,
        "snapshots": len(snaps),
        "events": events,
    }
    new = json.dumps(out, ensure_ascii=False, indent=1) + "\n"
    # не перезаписываем файл ради одного «generated» — иначе коммит на каждый запуск
    try:
        prev = json.loads(OUT.read_text(encoding="utf-8"))
        if prev.get("events") == events and prev.get("stock_updated") == out["stock_updated"]:
            print("changes.json: без изменений", len(events))
            return
    except Exception:
        pass
    OUT.write_text(new, encoding="utf-8")
    print("changes.json:", len(events), "событий,", len(snaps), "снимков")


if __name__ == "__main__":
    main()
