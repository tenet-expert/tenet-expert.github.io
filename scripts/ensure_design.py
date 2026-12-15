#!/usr/bin/env python3
"""Дизайн-слой сайта (design/design.css + design/design.js).

Гарантирует, что в index.html есть ровно по одной строке подключения стилей и скрипта,
с ?v=<хэш содержимого> — чтобы Safari и другие браузеры не держали старые файлы из кэша.
Если строку подключения кто-то удалил (другой бот, восстановление index.html из старого коммита),
скрипт вернёт её при следующей сборке Pages (вызывается из prepare_site_b.py).

Запуск вручную: python3 scripts/ensure_design.py index.html [_site/index.html ...]
"""
import hashlib, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SC = "</" + "script>"

def h(name):
    return hashlib.md5((ROOT / "design" / name).read_bytes()).hexdigest()[:10]

def ensure(path):
    p = Path(path)
    if not p.exists():
        return False
    s = p.read_text(encoding="utf-8")
    orig = s
    css_tag = '<link rel="stylesheet" href="/design/design.css?v=' + h("design.css") + '"><!--DESIGN-CSS-->'
    js_tag = '<script src="/design/design.js?v=' + h("design.js") + '" defer>' + SC + '<!--DESIGN-JS-->'
    # старый переключатель «Новая/Старая версия» больше не нужен
    s = re.sub(r'<script src="v2/rop-switch\.js[^"]*"[^>]*>\s*<\/script>(<!--/V2-SWITCH-->)?\n?', "", s)
    if "<!--DESIGN-CSS-->" in s:
        s = re.sub(r'<link rel="stylesheet" href="/design/design\.css[^"]*"><!--DESIGN-CSS-->', lambda m: css_tag, s)
    elif "</head>" in s:
        i = s.index("</head>")
        s = s[:i] + css_tag + "\n" + s[i:]
    if "<!--DESIGN-JS-->" in s:
        s = re.sub(r'<script src="/design/design\.js[^"]*" defer>\s*<\/script><!--DESIGN-JS-->', lambda m: js_tag, s)
    elif "</body>" in s:
        i = s.rindex("</body>")
        s = s[:i] + js_tag + "\n" + s[i:]
    if s != orig:
        p.write_text(s, encoding="utf-8")
        print("design include updated:", path)
        return True
    return False

if __name__ == "__main__":
    for a in (sys.argv[1:] or ["index.html"]):
        ensure(a)
