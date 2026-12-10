import re, os
import os as _os
import sys
# Website v1 (archived). Moved to tools/archive/v1/ in AP1; translation logic unchanged.
# usage: build_de.py <english v1 source> <german output>   (make_archive.py passes both)
HERE = _os.path.dirname(_os.path.abspath(__file__)) + "/"
SP = HERE
SRC, OUT = sys.argv[1], sys.argv[2]
s = open(SRC, encoding="utf-8").read()

def rep(a, b, count=1):
    global s
    n = s.count(a)
    assert n == count, (n, a[:70])
    s = s.replace(a, b)

# orbit markup
m = re.search(r'(<ul aria-hidden="true">\n)(.*?)(\n          </ul>)', s, re.S)
s = s[:m.start(2)] + open(SP + "orbit_de.html", encoding="utf-8").read() + s[m.end(2):]

# paths: one level deeper
s = s.replace('href="../', 'href="../../').replace('src="../', 'src="../../')
# language switch (after path shift)
rep('<nav class="lang" aria-label="Language"><span aria-current="true">EN</span><a href="../../de/was-ist-visjar/" hreflang="de" lang="de">DE</a></nav>',
    '<nav class="lang" aria-label="Sprache"><a href="../../what-is-visjar/" hreflang="en" lang="en">EN</a><span aria-current="true">DE</span></nav>')
rep('<a class="back" href="../../">← daswird.org</a>', '<a class="back" href="../">← daswird.org</a>')
rep('<a class="lockup" href="../../" aria-label="DasWird.org – home">', '<a class="lockup" href="../" aria-label="DasWird.org – Startseite">')
rep('<span><a href="../../">daswird.org</a>', '<span><a href="../">daswird.org</a>')

T = [
 ('<html lang="en">', '<html lang="de">'),
 ('<title>What is VISJAR?</title>', '<title>Was ist VISJAR?</title>'),
 ('content="VISJAR, simply explained: a local-first, modular AI assistant that supports you instead of taking control away from you."',
  'content="VISJAR einfach erklärt: ein lokaler, modularer KI-Assistent, der dich unterstützt, statt dir die Kontrolle abzunehmen."'),
 ('<link rel="canonical" href="https://daswird.org/what-is-visjar/">', '<link rel="canonical" href="https://daswird.org/de/was-ist-visjar/">'),
 ('<meta property="og:type" content="article">', '<meta property="og:type" content="article">'),
 ('<meta property="og:title" content="What is VISJAR?">', '<meta property="og:title" content="Was ist VISJAR?">'),
 ('content="An assistant that thinks along: local-first, modular and under your control. VISJAR, simply explained."',
  'content="Ein Assistent, der mitdenkt: lokal, modular und unter deiner Kontrolle. VISJAR einfach erklärt."'),
 ('<meta property="og:url" content="https://daswird.org/what-is-visjar/">', '<meta property="og:url" content="https://daswird.org/de/was-ist-visjar/">'),
 ('<meta property="og:locale" content="en_US">', '<meta property="og:locale" content="de_DE">'),
 ('og-visjar-en.png', 'og-visjar-de.png', 2),
 ('content="VISJAR – An assistant that thinks along."', 'content="VISJAR – Ein Assistent, der mitdenkt."'),
 # hero
 ('<div class="eyebrow">Project intro · simply explained</div>', '<div class="eyebrow">Projektvorstellung · einfach erklärt</div>'),
 ('<h1>An assistant that <em>thinks along.</em></h1>', '<h1>Ein Assistent, der <em>mitdenkt.</em></h1>'),
 ('Your tasks, your knowledge and your projects in one place. With AI that supports you instead of taking control away from you.',
  'Deine Aufgaben, dein Wissen und deine Projekte an einem Ort. Mit KI, die dich unterstützt, statt dir die Kontrolle abzunehmen.'),
 ('<ul class="chips" aria-label="Principles">', '<ul class="chips" aria-label="Prinzipien">'),
 ('<li>Private</li><li>Flexible</li><li>Open</li><li>Under your control</li>', '<li>Privat</li><li>Flexibel</li><li>Offen</li><li>Unter deiner Kontrolle</li>'),
 ('Read the short version ↓', 'Zur Kurzfassung ↓'),
 ('aria-label="The VISJAR core surrounded by nine modules: Assistant, Knowledge, Development, Agency, Media, Automation, Infra, Security and Monitoring. Concept visualisation, not a live system."',
  'aria-label="Der VISJAR-Kern, umgeben von neun Modulen: Assistent, Wissen, Entwicklung, Agency, Medien, Automation, Infrastruktur, Sicherheit und Monitoring. Konzeptvisualisierung, kein Live-System."'),
 ('Modules working · <b id="mod-name">Assistant</b>', 'Module arbeiten · <b id="mod-name">Assistent</b>'),
 ('<p class="concept"><b>Concept</b><span>This animation is an illustration of the idea. The modules and their activity are not a live system and not yet available features.</span></p>',
  '<p class="concept"><b>Konzept</b><span>Diese Animation veranschaulicht die Idee. Module und Aktivität sind kein Live-System und noch keine verfügbaren Funktionen.</span></p>'),
 # 01
 ('<span class="n">01 /</span> The idea', '<span class="n">01 /</span> Die Idee'),
 ('<h2>Why VISJAR at all?</h2>', '<h2>Warum überhaupt VISJAR?</h2>'),
 ('Many digital tools help with individual tasks. VISJAR aims to connect them in a meaningful way.',
  'Viele digitale Werkzeuge helfen bei einzelnen Aufgaben. VISJAR soll sie sinnvoll miteinander verbinden.'),
 ('<span class="tag">Today</span>', '<span class="tag">Heute</span>', 2),
 ('<span class="tag hot">Tomorrow</span>', '<span class="tag hot">Morgen</span>', 2),
 ('<h3>Information everywhere</h3><p>Notes, calendars, files and chats live in different places.</p>',
  '<h3>Überall Informationen</h3><p>Notizen, Kalender, Dateien und Chats liegen an verschiedenen Orten.</p>'),
 ('<h3>One shared overview</h3><p>VISJAR should know what you are working on and bring the right information and tasks together.</p>',
  '<h3>Ein gemeinsamer Überblick</h3><p>VISJAR soll wissen, woran du arbeitest, und passende Informationen und Aufgaben zusammenführen.</p>'),
 ('<h3>Explaining it all again</h3><p>In every new chat you often have to explain what you are up to all over again.</p>',
  '<h3>Immer wieder erklären</h3><p>In neuen Chats muss man häufig erneut erklären, was man vorhat.</p>'),
 ('<h3>Keeping context</h3><p>The assistant should remember the projects, notes and decisions you have shared with it.</p>',
  '<h3>Kontext behalten</h3><p>Der Assistent soll sich an freigegebene Projekte, Notizen und Entscheidungen erinnern.</p>'),
 # 02
 ('<span class="n">02 /</span> A day with VISJAR', '<span class="n">02 /</span> Ein Tag mit VISJAR'),
 ('<h2>What your day could look like.</h2>', '<h2>So könnte dein Alltag aussehen.</h2>'),
 ('A possible example from the future product – not a feature that exists yet.',
  'Ein mögliches Beispiel aus dem späteren Produkt – keine bereits verfügbare Funktion.'),
 ('<h3>Get the overview</h3><p>What is coming up? Which deadlines are getting close? What should I get done today?</p>',
  '<h3>Morgens den Überblick bekommen</h3><p>Was steht an? Welche Fristen rücken näher? Was sollte ich heute erledigen?</p>'),
 ('<h3>Study for an exam</h3><p>Turn documents and lecture videos into a clear summary and practice questions.</p>',
  '<h3>Für eine Prüfung lernen</h3><p>Aus Unterlagen und Lernvideos eine verständliche Zusammenfassung und Übungsfragen erstellen.</p>'),
 ('<h3>Move a project forward</h3><p>Sort open tasks, research information and document the results.</p>',
  '<h3>Ein Projekt weiterbringen</h3><p>Offene Aufgaben sortieren, Informationen recherchieren und Ergebnisse dokumentieren.</p>'),
 ('<h3>Call it a day</h3><p>Scheduled tasks stay in view – and when you start gaming, VISJAR frees up the computing power.</p>',
  '<h3>Feierabend machen</h3><p>Geplante Aufgaben bleiben im Blick; beim Gaming gibt VISJAR die Rechenleistung frei.</p>'),
 # 03
 ('<span class="n">03 /</span> Use cases', '<span class="n">03 /</span> Einsatzbereiche'),
 ('<h2>What you could do with it.</h2>', '<h2>Was du damit machen könntest.</h2>'),
 ('You decide which areas you need. The assistant stays the same.', 'Du entscheidest, welche Bereiche du brauchst. Der Assistent bleibt derselbe.'),
 ('<h3>Learning</h3><p>Prepare study material and practise.</p>', '<h3>Lernen</h3><p>Lernstoff aufbereiten und üben.</p>'),
 ('<h3>Projects</h3><p>Organise tasks, progress and ideas.</p>', '<h3>Projekte</h3><p>Aufgaben, Fortschritt und Ideen organisieren.</p>'),
 ('<h3>Research</h3><p>Collect information and compare sources.</p>', '<h3>Recherche</h3><p>Informationen sammeln und Quellen vergleichen.</p>'),
 ('<h3>Calendar</h3><p>Keep appointments and reminders in view.</p>', '<h3>Kalender</h3><p>Termine und Erinnerungen im Blick behalten.</p>'),
 ('<h3>Automation</h3><p>Schedule recurring tasks.</p>', '<h3>Automatisierung</h3><p>Wiederkehrende Aufgaben planen.</p>'),
 ('<h3>Development</h3><p>Help with programming and testing.</p>', '<h3>Entwicklung</h3><p>Beim Programmieren und Testen helfen.</p>'),
 ('<h3>Media analysis</h3><p>Check claims and sources critically.</p>', '<h3>Medienanalyse</h3><p>Aussagen und Quellen kritisch prüfen.</p>'),
 ('<h3>Agency</h3><p>Support client projects and creative work.</p>', '<h3>Agency</h3><p>Kundenprojekte und kreative Arbeit unterstützen.</p>'),
 ("Every area is optional – you don't have to use all of them.", 'Die einzelnen Bereiche sind optional – du musst nicht alles verwenden.'),
 # 04
 ('<span class="n">04 /</span> What makes it different', '<span class="n">04 /</span> Das Besondere'),
 ('<h2>Your data. Your decisions.</h2>', '<h2>Deine Daten. Deine Entscheidungen.</h2>'),
 ('VISJAR should help you without taking over control of your digital life.', 'VISJAR soll dir helfen, ohne die Kontrolle über deinen digitalen Alltag zu übernehmen.'),
 ('<span class="tag hot">Privacy</span><h3>On your own machine</h3><p>As many tasks as possible are processed locally, without sending data to an AI service.</p>',
  '<span class="tag hot">Privatsphäre</span><h3>Auf deinem Rechner</h3><p>Möglichst viele Aufgaben werden lokal verarbeitet, ohne Daten an einen KI-Dienst zu senden.</p>'),
 ('<span class="tag hot">Control</span><h3>You decide</h3><p>For critical actions the system asks for permission. Costs and activity should be visible.</p>',
  '<span class="tag hot">Kontrolle</span><h3>Du entscheidest</h3><p>Bei kritischen Aktionen fragt das System nach Erlaubnis. Kosten und Aktivitäten sollen sichtbar sein.</p>'),
 ('<span class="tag hot">Flexibility</span><h3>You choose the tools</h3><p>Different AI models can be used depending on the task. No lock-in to a single provider.</p>',
  '<span class="tag hot">Flexibilität</span><h3>Du wählst die Werkzeuge</h3><p>Verschiedene KI-Modelle können je nach Aufgabe eingesetzt werden. Kein Zwang zu einem Anbieter.</p>'),
 ('<span class="tag hot">Open source</span><h3>Open, not a black box</h3><p>The source code is meant to be open and traceable. The exact license and release are still to be decided.</p>',
  '<span class="tag hot">Open Source</span><h3>Offen statt Blackbox</h3><p>Der Quellcode soll offen und nachvollziehbar sein. Die genaue Lizenz und Veröffentlichung sind noch offen.</p>'),
 # 05
 ('<span class="n">05 /</span> Behind the scenes', '<span class="n">05 /</span> Hinter den Kulissen'),
 ('<h2>Many tools, one assistant.</h2>', '<h2>Viele Werkzeuge, ein Assistent.</h2>'),
 ('Think of VISJAR as your own small, personal control centre.', 'Stell dir VISJAR wie eine kleine persönliche Schaltzentrale vor.'),
 ('<h3>You · via chat or voice</h3>', '<h3>Du · per Chat oder Sprache</h3>'),
 ('<h3>VISJAR · understands, plans, coordinates</h3><p>Checks permissions, context and available resources along the way.</p>',
  '<h3>VISJAR · versteht, plant und koordiniert</h3><p>Prüft dabei Berechtigungen, Kontext und verfügbare Ressourcen.</p>'),
 ('<h3>Your knowledge</h3><p>Notes and files</p>', '<h3>Dein Wissen</h3><p>Notizen und Dateien</p>'),
 ('<h3>Your tools</h3><p>Calendar and projects</p>', '<h3>Deine Werkzeuge</h3><p>Kalender und Projekte</p>'),
 ('<h3>The right AI</h3><p>Local, or external if you approve it</p>', '<h3>Passende KI</h3><p>Lokal oder freigegeben extern</p>'),
 ('The AI is a tool within the system – not the authority that decides about your rights.',
  'Die KI ist ein Werkzeug im System – nicht die Instanz, die über deine Rechte entscheidet.'),
 # 06
 ('<span class="n">06 /</span> Outlook', '<span class="n">06 /</span> Ausblick'),
 ('<h2>Where are we right now?</h2>', '<h2>Wo stehen wir gerade?</h2>'),
 ('VISJAR is a development project. Its features are being built step by step.', 'VISJAR ist ein Entwicklungsprojekt. Die Funktionen entstehen Schritt für Schritt.'),
 ('</span>Now</span><h3>The foundation</h3><p>The architecture is in place; the first technical building blocks are being developed, tested and reviewed.</p>',
  '</span>Jetzt</span><h3>Das Fundament</h3><p>Die Architektur steht; erste technische Bausteine werden entwickelt, getestet und überprüft.</p>'),
 ('<span class="tag">Next</span><h3>A text assistant of its own</h3><p>Take on tasks, use the right context and make results traceable.</p>',
  '<span class="tag">Als Nächstes</span><h3>Ein eigener Textassistent</h3><p>Aufgaben annehmen, passenden Kontext nutzen und Ergebnisse nachvollziehbar machen.</p>'),
 ('<span class="tag">After that</span><h3>Voice and everyday life</h3><p>Talk to VISJAR, manage knowledge and use your personal workspace.</p>',
  '<span class="tag">Danach</span><h3>Sprache und Alltag</h3><p>Mit VISJAR sprechen, Wissen verwalten und den persönlichen Arbeitsbereich nutzen.</p>'),
 ('<span class="tag">Later</span><h3>More possibilities</h3><p>Expand specialist modules, remote access and teams of specialised AI helpers.</p>',
  '<span class="tag">Später</span><h3>Weitere Möglichkeiten</h3><p>Fachmodule, Fernzugriff und Zusammenarbeit spezialisierter KI-Helfer ausbauen.</p>'),
 ('Not a finished product – and no promised release dates.', 'Kein fertiges Produkt und keine versprochenen Veröffentlichungstermine.'),
 # 07
 ('<span class="n">07 /</span> The vision', '<span class="n">07 /</span> Die Vision'),
 ('<h2>Technology that adapts to you.</h2>', '<h2>Technologie, die sich dir anpasst.</h2>'),
 ('<span>Less digital clutter.</span><span>More time for what matters.</span><span>More control over your own AI.</span>',
  '<span>Weniger digitale Unordnung.</span><span>Mehr Zeit für das Wesentliche.</span><span>Mehr Kontrolle über die eigene KI.</span>'),
 ("VISJAR isn't meant to replace your thinking. It's meant to help you turn your ideas and tasks into reality.",
  'VISJAR soll nicht dein Denken ersetzen. Es soll dir helfen, deine Ideen und Aufgaben umzusetzen.'),
 ('<li>Local-first</li><li>Modular</li><li>Open source as the goal</li>', '<li>Local-first</li><li>Modular</li><li>Open Source als Ziel</li>'),
 ('<span>VISJAR · simply explained</span>', '<span>VISJAR · einfach erklärt</span>'),
]
for t in T:
    rep(t[0], t[1], t[2] if len(t) > 2 else 1)

open(OUT, "w", encoding="utf-8", newline=chr(10)).write(s)
print("ok", len(s))
