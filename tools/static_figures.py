"""Static SVG fallbacks for the explainer (no JavaScript): the complete VISJAR mark and the
architecture figure in its 'function' state. Geometry is identical to assets/explainer.figure.js
(6 side segments, 6 vertex dots, 3 nodes, spokes, connectors, chevron, core; viewBox units)."""
import math, html

R3 = math.sqrt(3) / 2
V = [(0, -48), (48 * R3, -24), (48 * R3, 24), (0, 48), (-48 * R3, 24), (-48 * R3, -24)]
N = [(-22.52, -13), (0, 26), (22.52, -13)]                  # assistant, security, knowledge
S, VB = 1.55, (-200, -165, 400, 330)
EXT, REQ, OUT = (0, -96), (-120, -22), 30
GRAD = [("0", "#7C3AED"), (".55", "#C13BEF"), ("1", "#FF4FA3")]
CORE = [("0", "#FFFFFF"), (".45", "#FF9AD0"), ("1", "#FF4FA3")]


def lerp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def dist(a, b): return math.hypot(b[0] - a[0], b[1] - a[1])
def unit(p): l = math.hypot(*p); return (p[0] / l, p[1] / l)
def trim(a, b, ra, rb): d = dist(a, b); return lerp(a, b, ra / d), lerp(a, b, 1 - rb / d)
def f(x): return ("%.2f" % x).rstrip("0").rstrip(".")
def line(a, b, cls, extra=""): return '<line x1="%s" y1="%s" x2="%s" y2="%s" class="%s"%s/>' % (f(a[0]), f(a[1]), f(b[0]), f(b[1]), cls, extra)


def defs(pid):
    g = "".join('<stop offset="%s" stop-color="%s"/>' % s for s in GRAD)
    c = "".join('<stop offset="%s" stop-color="%s"/>' % s for s in CORE)
    return ('<defs><linearGradient id="%sg" gradientUnits="userSpaceOnUse" x1="-44" y1="-48" x2="44" y2="48">%s</linearGradient>'
            '<radialGradient id="%sc">%s</radialGradient></defs>' % (pid, g, pid, c))


def side_segment(i, shift=0.0):
    v, w = V[i], V[(i + 1) % 6]
    n = unit(lerp(v, w, .5))
    a, b = lerp(v, w, 9 / 48), lerp(v, w, 39 / 48)
    return (a[0] + n[0] * shift, a[1] + n[1] * shift), (b[0] + n[0] * shift, b[1] + n[1] * shift)


def logo_svg(pid="nsl"):
    """The complete mark (identity), viewBox 0 0 120 120."""
    st = ' stroke="url(#%sg)"' % pid
    p = [defs(pid), '<g transform="translate(60 60)">']
    for c in ((0, 5), (2, 1), (1, 3)):
        a, b = trim(N[c[0]], V[c[1]], 4.75, 0); p.append(line(a, b, "thin", st + ' opacity=".5"'))
    for n in N:
        a, b = trim((0, 0), n, 9.5, 4.75); p.append(line(a, b, "thin", st + ' opacity=".75"'))
    for c in ((0, 1), (1, 2)):
        a, b = trim(N[c[0]], N[c[1]], 4.75, 4.75); p.append(line(a, b, "thick", st))
    for i in range(6):
        a, b = side_segment(i); p.append(line(a, b, "thick", st))
    for v in V:
        p.append('<circle cx="%s" cy="%s" r="2.25" fill="url(#%sg)"/>' % (f(v[0]), f(v[1]), pid))
    for n in N:
        p.append('<circle cx="%s" cy="%s" r="4.75" class="node"%s/>' % (f(n[0]), f(n[1]), st))
    p.append('<circle r="6.5" fill="url(#%sc)"/></g>' % pid)
    return '<svg class="vd nojs-mark" viewBox="0 0 120 120" aria-hidden="true">%s</svg>' % "".join(p)


def label(full, num, p, anchor, dy=0, num_dy=0, cls="lb"):
    return ('<text x="%s" y="%s" text-anchor="%s" class="%s"><tspan class="full">%s</tspan>'
            '<tspan class="num" x="%s" dy="%s">%s</tspan></text>' % (f(p[0]), f(p[1] + dy), anchor, cls, html.escape(full), f(p[0]), num_dy, num))


def function_svg(L, pid="nsf"):
    """Architecture figure, phase 'function', with the approval gate shown statically."""
    st = ' stroke="url(#%sg)"' % pid
    nA = [(p[0] * 44 / 26, p[1] * 44 / 26) for p in N]
    p = [defs(pid), '<g transform="scale(%s)">' % S,
         '<circle r="%s" class="ring" style="opacity:1"/><circle r="44" class="ring" style="opacity:1"/>' % f(41.57 + OUT)]
    for i in (0, 2):                                          # assistant, knowledge active
        a, b = trim((0, 0), nA[i], 11, 6); p.append(line(a, b, "link"))
    gA, gB, gate = lerp((0, 0), EXT, .52), lerp((0, 0), EXT, .66), lerp((0, 0), EXT, .59)
    p.append(line(lerp((0, 0), EXT, .1), gA, "dash"))
    p.append(line(gB, lerp(EXT, (0, 0), 7 / dist((0, 0), EXT)), "dash"))
    p.append('<rect x="%s" y="%s" width="12" height="12" class="extnode"/>' % (f(EXT[0] - 6), f(EXT[1] - 6)))
    gn = unit((EXT[1], -EXT[0]))
    p.append(line((gate[0] - gn[0] * 5, gate[1] - gn[1] * 5), (gate[0] + gn[0] * 5, gate[1] + gn[1] * 5), "gate"))
    p.append(line(lerp(REQ, nA[0], .08), lerp(nA[0], REQ, 7 / dist(REQ, nA[0])), "dash"))
    for i in range(6):
        a, b = side_segment(i, OUT); p.append(line(a, b, "thick", st + ' opacity=".4"'))
    for i, n in enumerate(nA):
        p.append('<circle cx="%s" cy="%s" r="4.75" class="node"%s%s/>' % (f(n[0]), f(n[1]), st, ' opacity=".4"' if i == 1 else ""))
    p.append('<circle r="8.45" fill="url(#%sc)"/>' % pid)
    for i in range(6):                                        # outer labels: same slots as the live figure
        v, w = V[i], V[(i + 1) % 6]; m = lerp(v, w, .5); n = unit(m)
        q = (m[0] + n[0] * (OUT + 12), m[1] + n[1] * (OUT + 12))
        anchor = "middle" if abs(n[0]) < .2 else "start" if n[0] > 0 else "end"
        p.append(label(L["outer"][i], str(i + 4), q, anchor, 5 if n[1] > .3 else -1 if n[1] < -.3 else 2))
    for i, n in enumerate(nA):
        p.append(label(L["inner"][i], str(i + 1), (n[0], n[1] + (12 if i == 1 else -9)), "middle", 0, 4 if i == 1 else 0))
    p.append(label(L["ext"], "E", (EXT[0] + 9, EXT[1] + 2), "start", 0, -3, "lb opt"))
    p.append(label(L["req"], "R", (REQ[0] - 2, REQ[1] - 9), "start", 0, 0, "lb opt"))
    p.append(label(L["gate"], "!", (EXT[0] + 9, EXT[1] + 11), "start", 0, 6, "lb warn"))
    p.append("</g>")
    return '<svg class="vd" viewBox="%s" aria-hidden="true">%s</svg>' % (" ".join(map(str, VB)), "".join(p))


def legend(L):
    items = L["inner"] + L["outer"]
    li = ["<li><b>%d</b>%s</li>" % (i + 1, html.escape(t)) for i, t in enumerate(items)]
    li += ["<li><b>R</b>%s</li>" % html.escape(L["req"]), "<li><b>E</b>%s</li>" % html.escape(L["ext"]), "<li><b>!</b>%s</li>" % html.escape(L["gate"])]
    return "".join(li)
