"""Build the explainer pages (EN + DE) from shared templates and one text file per language.

    python tools/build_explainer.py          # write the pages listed in TEMPLATES
    python tools/build_explainer.py --check  # exit 1 if the committed pages differ from a fresh build

Both languages share the same templates, so structure and design cannot drift apart.
The script refuses to build if the two text files do not have exactly the same keys
(recursively, including list lengths), if a key is unused or missing, or if a placeholder
is left unfilled. Archived website versions are NOT built here (see tools/archive/).
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import static_figures as SF

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LANGS = ("en", "de")
TEMPLATES = {  # template: {lang: (output path, asset root, home link)}
    "explainer.template.html": {
        "en": ("what-is-visjar/index.html", "../", "../"),
        "de": ("de/was-ist-visjar/index.html", "../../", "../"),
    },
    "explainer.versions.template.html": {   # website version overview (archive index)
        "en": ("what-is-visjar/versions/index.html", "../../", "../../"),
        "de": ("de/was-ist-visjar/versionen/index.html", "../../../", "../../"),
    },
}
PH = re.compile(r"\{\{(\w+)\}\}")
COMPUTED = {"logo_svg", "sim_static_svg", "sim_legend", "sim_steps", "ux_items", "sc_briefs"}   # derived from the text files, see computed()
# use-case index: module keys involved (illustrative, see concept 5.1) and the example scenario it links to (AP4)
UX = [("a k M", None), ("a k A", 0), ("a k", 1), ("a A", 2), ("a A O", None), ("a D I s", None), ("a M k", None), ("a G k", None)]
BRIEF = ["request", "context", "modules", "process", "approval", "result"]
STEPS = ["identity", "deconstruction", "architecture", "function", "request", "plan", "knowledge", "model", "gate", "approved", "result"]


def ux_items(t):
    js, out = t["js"], []
    for i, (mods, sc) in enumerate(UX):
        names = " · ".join(js["modules"][k] for k in mods.split())
        out.append('<li><button type="button" aria-expanded="false" aria-controls="uxPanel" data-m="%s"%s>'
                   '<span class="n">%02d</span><span class="tx"><b>%s</b><span>%s</span>'
                   '<span class="ux-more">%s <i>%s: %s</i></span></span></button></li>'
                   % (mods, ' data-sc="%d"' % sc if sc is not None else "", i + 1, t["u%d_h" % (i + 1)], t["u%d_p" % (i + 1)],
                      js["ux"][i], js["involved"], names))
    return "\n          ".join(out)


def sc_briefs(js):
    out = []
    for i, sc in enumerate(js["sc"]):
        rows = "".join("<dt>%s</dt><dd>%s</dd>" % (js["scTerms"][k], sc["brief"][k]) for k in BRIEF)
        out.append('<div class="brief" data-sc="%d"><h3><span>%d</span> %s</h3><dl>%s</dl></div>' % (i, i + 1, sc["name"], rows))
    return "".join(out) + '<p class="sc-status">%s</p>' % js["scStatus"]


def computed(js, t=None):
    m = js["modules"]
    L = {"inner": [m["a"], m["s"], m["k"]], "outer": [m[k] for k in "ADIOMG"], "ext": js["ext"], "req": js["req"], "gate": js["gate"]}
    return {
        "logo_svg": SF.logo_svg(),
        "sim_static_svg": SF.function_svg(L),
        "sim_legend": SF.legend(L),
        "sim_steps": "".join("<li>%s</li>" % js["log"][k] for k in STEPS),
        "ux_items": ux_items(t) if t else "",
        "sc_briefs": sc_briefs(js),
    }


def shape(v):
    if isinstance(v, dict):
        return {k: shape(x) for k, x in v.items()}
    if isinstance(v, list):
        return [shape(x) for x in v]
    return "str"


def diff(a, b, path="$"):
    out = []
    if isinstance(a, dict) and isinstance(b, dict):
        for k in sorted(set(a) | set(b)):
            if k not in a or k not in b:
                out.append("%s.%s missing in %s" % (path, k, "en" if k not in a else "de"))
            else:
                out += diff(a[k], b[k], path + "." + k)
    elif isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            out.append("%s list length en=%d de=%d" % (path, len(a), len(b)))
        for i, (x, y) in enumerate(zip(a, b)):
            out += diff(x, y, "%s[%d]" % (path, i))
    elif a != b:
        out.append("%s type differs" % path)
    return out


def build():
    tpls = {n: open(os.path.join(HERE, n), encoding="utf-8").read() for n in TEMPLATES}
    text = {l: json.load(open(os.path.join(HERE, "explainer.%s.json" % l), encoding="utf-8")) for l in LANGS}
    problems = diff(shape(text["en"]), shape(text["de"]))
    if problems:
        sys.exit("EN/DE text files differ in structure:\n  " + "\n  ".join(problems))
    used = set(PH.findall("".join(tpls.values()))) - {"root", "home", "js"} - COMPUTED
    consumed = {"u%d_%s" % (i, x) for i in range(1, 9) for x in "hp"}     # read by ux_items()
    unused = set(text["en"]) - used - {"js"} - consumed
    missing = used - set(text["en"])
    if missing or unused:
        sys.exit("template/text mismatch - missing: %s unused: %s" % (sorted(missing), sorted(unused)))

    out = {}
    for name, pages in TEMPLATES.items():
        for lang, (path, root, home) in pages.items():
            t = dict(text[lang])
            js = json.dumps(t.pop("js"), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
            vals = {k: v.replace("{{root}}", root) for k, v in t.items()}
            vals.update(root=root, home=home, js=js)
            vals.update(computed(text[lang]["js"], text[lang]))
            html = PH.sub(lambda m: vals[m.group(1)], tpls[name])
            left = PH.findall(html)
            if left:
                sys.exit("unfilled placeholders in %s: %s" % (path, left))
            out[path] = html
    return out


def main():
    pages = build()
    check = "--check" in sys.argv
    stale = []
    for path, html in pages.items():
        full = os.path.join(ROOT, path)
        cur = open(full, encoding="utf-8").read().replace("\r\n", "\n") if os.path.exists(full) else None
        if check:
            if cur != html:
                stale.append(path)
            continue
        os.makedirs(os.path.dirname(full), exist_ok=True)
        open(full, "w", encoding="utf-8", newline="\n").write(html)
        print("wrote", path, len(html))
    if check:
        if stale:
            sys.exit("out of date: " + ", ".join(stale))
        print("ok - %d generated pages match templates and text files" % len(pages))


if __name__ == "__main__":
    main()
