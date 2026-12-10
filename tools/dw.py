import html, sys
# Larry-3D-artige Glyphen, 9 Zeilen, Grundlinie Zeile 6, Unterlänge 7-8
def g(top, rows):
    out = [""] * 9
    for i, r in enumerate(rows):
        out[top + i] = r
    return out

G = {
"D": g(0, [r" ____",
           r"/\  _`\ ",
           r"\ \ \/\ \ ",
           r" \ \ \ \ \ ",
           r"  \ \ \_\ \ ",
           r"   \ \____/",
           r"    \/___/"]),
"a": g(2, [r"   __",
           r" /'__`\ ",
           r"/\ \L\.\_",
           r"\ \__/.\_\ ",
           r" \/__/\/_/"]),
"s": g(2, [r"   ____",
           r"  /',__\ ",
           r" /\__, `\ ",
           r" \/\____/",
           r"  \/___/"]),
"W": g(0, [r" __      __",
           r"/\ \  __/\ \ ",
           r"\ \ \/\ \ \ \ ",
           r" \ \ \ \ \ \ \ ",
           r"  \ \ \_/ \_\ \ ",
           r"   \ `\___x___/",
           r"    '\/__//__/"]),
"i": g(0, [r" __",
           r"/\_\ ",
           r"\/\ \ ",
           r" \ \ \ ",
           r"  \ \ \ ",
           r"   \ \_\ ",
           r"    \/_/"]),
"r": g(2, [r" _ __",
           r"/\`'__\ ",
           r"\ \ \/",
           r" \ \_\ ",
           r"  \/_/"]),
"d": g(0, [r"     __",
           r"    /\ \ ",
           r"    \_\ \ ",
           r"   /'_` \ ",
           r"  /\ \L\ \ ",
           r"  \ \___,_\ ",
           r"   \/__,_ /"]),
".": g(4, [r" __",
           r"/\_\ ",
           r"\/_/"]),
"o": g(2, [r"   ___",
           r"  / __`\ ",
           r" /\ \L\ \ ",
           r" \ \____/",
           r"  \/___/"]),
"g": g(2, [r"   __",
           r" /'_ `\ ",
           r"/\ \L\ \ ",
           r"\ \____ \ ",
           r" \/___L\ \ ",
           r"   /\____/",
           r"   \_/__/"]),
}
text = "DasWird.org"
lines = []
for i in range(9):
    s = ""
    for c in text:
        w = max(len(r) for r in G[c])
        s += G[c][i].ljust(w)
    lines.append(s.rstrip())
while lines and not lines[-1].strip(): lines.pop()
print("\n".join(lines))
print(max(len(l) for l in lines), "cols")
if len(sys.argv) > 1:
    open(sys.argv[1], "w", encoding="utf-8").write(html.escape("\n".join(lines), quote=False))
