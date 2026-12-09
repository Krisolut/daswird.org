import sys
import os as _os
HERE = _os.path.dirname(_os.path.abspath(__file__)) + "/"
ROOT = _os.path.dirname(HERE.rstrip("/")) + "/"
SP = HERE
WIDE = open(SP + "dw.html", encoding="utf-8").read()
NARROW = open(SP + "dw_narrow.html", encoding="utf-8").read()
def spans(txt):
    return "".join(f'<span class="l" style="--i:{i}">{l if l else " "}</span>' for i, l in enumerate(txt.split(chr(10))))
WIDE, NARROW = spans(WIDE), spans(NARROW)
WORDMARK = '''<svg class="wordmark" xmlns="http://www.w3.org/2000/svg" viewBox="-3 0 230 40" width="230" height="40" role="img" aria-label="VISJAR">
      <defs><clipPath id="vw-clip" clipPathUnits="userSpaceOnUse"><rect x="-10" y="0" width="250" height="40"/></clipPath></defs>
      <g clip-path="url(#vw-clip)" fill="none" stroke="#F2EEFF" stroke-width="5" stroke-linejoin="miter"><path d="M0 -4 L16 44 L32 -4 M46.5 -4 V44 M92 2.5 H72 Q64.5 2.5 64.5 9.75 V12 Q64.5 19.5 72 19.5 H82 Q89.5 19.5 89.5 27.5 V30 Q89.5 37.5 82 37.5 H62 M132.5 -4 V28 Q132.5 37.5 123 37.5 H117 Q109.5 37.5 109.5 30 V25 M147 44 L163 -4 L179 44 M195.5 44 V2.5 H213 Q220.5 2.5 220.5 10 V14 Q220.5 21.5 213 21.5 H195.5 M208 21.5 L222 44"/></g>
      <circle cx="163" cy="29" r="3.5" fill="#FF4FA3"/>
    </svg>'''

L = {
  "en": dict(lang="en", p="", out="index.html", url="https://daswird.org/",
             desc="DasWird.org – home of VISJAR, a local-first, modular AI assistant.",
             st=("Starting …", "Thinking …", "Working …"), priv="private", proj="project",
             contact="Contact", more="What is VISJAR?", more_href="what-is-visjar/",
             switch='<span aria-current="true">EN</span><a href="de/" hreflang="de" lang="de">DE</a>', locale="en_US"),
  "de": dict(lang="de", p="../", out="de/index.html", url="https://daswird.org/de/",
             desc="DasWird.org – Heimat von VISJAR, einem lokalen, modularen KI-Assistenten.",
             st=("Module werden verbunden …", "Denke nach …", "Module arbeiten …"), priv="privat", proj="projekt",
             contact="Kontakt", more="Was ist VISJAR?", more_href="was-ist-visjar/",
             switch='<a href="../" hreflang="en" lang="en">EN</a><span aria-current="true">DE</span>', locale="de_DE"),
}

for k, d in L.items():
    p = d["p"]
    html = f'''<!doctype html>
<html lang="{d["lang"]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DasWird.org</title>
<meta name="description" content="{d["desc"]}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0E0C12">
<link rel="canonical" href="{d["url"]}">
<link rel="alternate" hreflang="en" href="https://daswird.org/">
<link rel="alternate" hreflang="de" href="https://daswird.org/de/">
<link rel="alternate" hreflang="x-default" href="https://daswird.org/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="DasWird.org">
<meta property="og:title" content="DasWird.org · VISJAR">
<meta property="og:description" content="{d["desc"]}">
<meta property="og:url" content="{d["url"]}">
<meta property="og:locale" content="{d["locale"]}">
<meta property="og:image" content="https://daswird.org/og/og-home.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="DasWird.org – VISJAR logo and wordmark">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://daswird.org/og/og-home.png">
<link rel="icon" href="{p}favicon.svg" type="image/svg+xml">
<link rel="icon" href="{p}apple-touch-icon.png" type="image/png" sizes="500x500">
<link rel="apple-touch-icon" href="{p}apple-touch-icon.png">
<script>try{{var r=document.documentElement;if(!matchMedia('(prefers-reduced-motion: reduce)').matches){{r.classList.add('intro');if(!sessionStorage.getItem('dw-boot')){{r.classList.add('boot');sessionStorage.setItem('dw-boot','1')}}}}}}catch(e){{}}</script>
<link rel="stylesheet" href="{p}assets/visjar-assistant.css">
<link rel="stylesheet" href="{p}assets/landing.css">
</head>
<body>
<nav class="lang" aria-label="Language">{d["switch"]}</nav>
<main>
  <h1 class="sr">DasWird.org</h1>
  <pre class="ascii wide" aria-hidden="true">{WIDE}</pre>
  <pre class="ascii narrow" aria-hidden="true">{NARROW}</pre>

  <div class="brand">
    <div class="vj-host" id="vj" aria-hidden="true"></div>
    {WORDMARK}
    <div class="status" data-startup="{d["st"][0]}" data-thinking="{d["st"][1]}" data-working="{d["st"][2]}">{d["st"][1]}</div>
  </div>

  <section class="term" aria-label="{d["contact"]}">
    <p class="ln"><span class="ps"><span class="u">visjar</span>@<span class="h">daswird</span>:<span class="pa">~</span>$</span> <span class="sr">whoami</span><span class="cmd" data-text="whoami" aria-hidden="true">whoami</span><span class="cursor cmd-cursor" aria-hidden="true"></span></p>
    <div class="group">
      <h2 class="p">{d["priv"]}</h2>
      <div class="row p"><span>github</span><a href="https://github.com/Krisolut" rel="noopener">github.com/Krisolut</a></div>
      <div class="row p"><span>mail</span><a href="mailto:kri@daswird.org">kri@daswird.org</a></div>
    </div>
    <div class="group">
      <h2 class="p">{d["proj"]}</h2>
      <div class="row p"><span>github</span><a href="https://github.com/VISJAR-Labs" rel="noopener">github.com/VISJAR-Labs</a></div>
      <div class="row p"><span>mail</span><a href="mailto:visjar.labs@daswird.org">visjar.labs@daswird.org</a></div>
    </div>
    <p class="ln p"><span class="ps"><span class="u">visjar</span>@<span class="h">daswird</span>:<span class="pa">~</span>$</span> <span class="cursor idle" aria-hidden="true"></span></p>
  </section>

  <a class="more" href="{d["more_href"]}">{d["more"]} <span aria-hidden="true">-&gt;</span></a>
</main>
<script src="{p}assets/visjar-assistant.js"></script>
<script src="{p}assets/landing.js"></script>
</body>
</html>
'''
    import os
    os.makedirs(os.path.dirname(ROOT + d["out"]) or ROOT, exist_ok=True)
    open(ROOT + d["out"], "w", encoding="utf-8", newline="\n").write(html)
    print("wrote", d["out"])
