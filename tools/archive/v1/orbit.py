import os, re, sys, html
# Folder with the nine module badge SVGs (visjar-module-<id>-badge.svg); set VISJAR_MODULE_BADGES.
# Default: a relative folder "module-badges" next to the working directory.
SRC = os.path.join(os.environ.get("VISJAR_MODULE_BADGES", "module-badges"), "visjar-module-{}-badge.svg")
MODS = [("assistant", "Assistant"), ("knowledge", "Knowledge"), ("development", "Development"),
        ("agency", "Agency"), ("media", "Media"), ("automation", "Automation"),
        ("infra", "Infra"), ("security", "Security"), ("monitoring", "Monitoring")]
out = []
n = len(MODS)
for i, (mid, label) in enumerate(MODS):
    s = open(SRC.format(mid), encoding="utf-8").read()
    s = re.sub(r"<title>.*?</title>\s*", "", s)
    s = s.replace('id="vm-g"', f'id="vm-g-{mid}"').replace("url(#vm-g)", f"url(#vm-g-{mid})")
    dots = re.findall(r'<circle[^>]*fill="#FF4FA3"[^>]*/>', s)
    assert len(dots) == 1, (mid, len(dots))
    s = s.replace(dots[0], dots[0].replace("<circle", '<circle class="dot"'))
    s = re.sub(r'\s(width|height)="120"', "", s)
    s = re.sub(r'role="img" aria-label="[^"]*"', 'aria-hidden="true" focusable="false"', s)
    s = s.strip()
    angle = round(-90 + 360 * i / n, 2)
    out.append(f'<li class="mod" style="--a:{angle}deg" data-i="{i}">{s}<span>{html.escape(label)}</span></li>')
open(sys.argv[1], "w", encoding="utf-8").write("\n".join(out))
print(len(out), "modules")
