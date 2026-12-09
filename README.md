# daswird.org

Statische Landing Page für die Domain **daswird.org**, gehostet über GitHub Pages.

| Seite | EN | DE |
|---|---|---|
| Startseite (ASCII, Logo, Kontakt) | `index.html` | `de/index.html` |
| Erklärseite (nach „VISJAR – Einfach erklärt“, Modul-Orbit) | `what-is-visjar/index.html` | `de/was-ist-visjar/index.html` |

- `assets/landing.{css,js}` – Startseite (Logo: Startup, dann Thinking 3 s / Working 5 s)
- `assets/explainer.{css,js}` – Erklärseite (Modul-Orbit als Konzeptvisualisierung, Scroll-Reveal)
- `assets/visjar-assistant.{js,css}` – animiertes VISJAR-Logo, Brand Identity v0.1
- `og/` – Open-Graph-Bilder (1200×630) und ihre Vorlage `og/template.html`. Neu rendern:
  `chrome --headless=new --hide-scrollbars --window-size=1200,630 --screenshot=<datei>.png "file:///<pfad>/og/template.html?v=home|en|de"`
- `favicon.svg` – VISJAR-Bildmarke (A2)
- `apple-touch-icon.png` – Homescreen-Icon / PNG-Fallback (GitHub-Avatar 500 px)
- `CNAME` – Custom Domain für GitHub Pages
- `.nojekyll` – Dateien unverändert ausliefern

Keine Build-Schritte, keine externen Abhängigkeiten, kein Tracking.

## DNS (beim Domain-Anbieter)

Apex `daswird.org`:

| Typ  | Name | Wert |
|------|------|------|
| A    | @    | 185.199.108.153 |
| A    | @    | 185.199.109.153 |
| A    | @    | 185.199.110.153 |
| A    | @    | 185.199.111.153 |
| AAAA | @    | 2606:50c0:8000::153 |
| AAAA | @    | 2606:50c0:8001::153 |
| AAAA | @    | 2606:50c0:8002::153 |
| AAAA | @    | 2606:50c0:8003::153 |
| CNAME | www | `krisolut.github.io` |

Danach in den Repo-Einstellungen unter *Pages* „Enforce HTTPS“ aktivieren. Empfohlen: die Domain zusätzlich im GitHub-Account verifizieren (Settings → Pages → Verified domains), damit niemand anderes sie übernehmen kann.

## Lokal ansehen

```
python -m http.server 8787 --directory .
```

### Hinweis Cloudflare

Die Domain liegt bei Cloudflare. Die GitHub-Records zunächst auf **DNS only** (graue Wolke) stellen, bis GitHub das Zertifikat ausgestellt hat und „Enforce HTTPS“ aktiv ist. Bleibt der Proxy an, SSL/TLS-Modus auf **Full (strict)** setzen. MX-/TXT-Records für die Mail-Adressen nicht anfassen.
