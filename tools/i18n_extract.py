"""Refresh site/i18n/es.json from the Spanish text in site/index.html.

The Spanish page is the source: edit index.html, then run from the project root
    python3 tools/i18n_extract.py
It rewrites the "html" and "attr" sections of es.json and keeps its "meta" and "js" sections.
It also lists keys that pt.json or en.json are missing.
"""
import json
import re
from pathlib import Path

site = Path("site")
s = (site / "index.html").read_text()

html = {}
for m in re.finditer(r'<(\w+)\b[^>]*\bdata-i18n="([^"]+)"[^>]*>', s):
    tag, key = m.group(1), m.group(2)
    # find the matching close tag, allowing nested tags of the same name
    depth, i = 1, m.end()
    pat = re.compile(rf"<{tag}\b[^>]*>|</{tag}>")
    while depth:
        t = pat.search(s, i)
        depth += -1 if t.group(0).startswith("</") else 1
        i = t.end()
    inner = s[m.end(): i - len(f"</{tag}>")]
    html[key] = inner

attr = {}
for m in re.finditer(r'<\w+\b([^>]*)\bdata-i18n-attr="(\w[\w-]*):(\w+)"([^>]*)>', s):
    a, key = m.group(2), m.group(3)
    whole = m.group(0)
    v = re.search(rf'\b{a}="([^"]*)"', whole)
    attr[key] = v.group(1)

es_path = site / "i18n" / "es.json"
es = json.loads(es_path.read_text()) if es_path.exists() else {}
es["html"] = html
es["attr"] = attr
es_path.parent.mkdir(exist_ok=True)
es_path.write_text(json.dumps(es, ensure_ascii=False, indent=1) + "\n")
print(f"es.json: {len(html)} html keys, {len(attr)} attr keys")

for lang in ("pt", "en"):
    f = site / "i18n" / f"{lang}.json"
    if not f.exists():
        continue
    d = json.loads(f.read_text())
    for sec in ("html", "attr", "meta"):
        miss = sorted(set(es.get(sec, {})) - set(d.get(sec, {})))
        extra = sorted(set(d.get(sec, {})) - set(es.get(sec, {})))
        if miss or extra:
            print(f"{lang}.{sec}: missing {miss} extra {extra}")
    def jkeys(o, pre=""):
        if isinstance(o, dict):
            return {k2 for k, v in o.items() for k2 in jkeys(v, f"{pre}{k}.")}
        if isinstance(o, list):
            return {k2 for i, v in enumerate(o) for k2 in jkeys(v, f"{pre}{i}.")}
        return {pre}
    mj = sorted(jkeys(es.get("js", {})) - jkeys(d.get("js", {})))
    if mj:
        print(f"{lang}.js: missing {mj}")
