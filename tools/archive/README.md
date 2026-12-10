# Archived website versions

Major visual and conceptual revisions of the explainer are kept publicly reachable but not indexed
(`noindex, follow`, self-canonical, hreflang only between the archived pages). There is no sitemap in
this repository; if one is added later, archived versions must stay out of it. The primary URLs
(`/what-is-visjar/`, `/de/was-ist-visjar/`) always show the latest website version.

Website version numbers are independent of VISJAR application versions and development milestones.
Archive major revisions only, not every small update.

| Version | URLs | Baseline | Assets | Generator |
|---|---|---|---|---|
| v1 | `/what-is-visjar/v1/`, `/de/was-ist-visjar/v1/` | production `main` at `96aba63` (explainer last changed in `bd04222`, published 9 Dec 2026) | `assets/archive/v1/` (explainer.css/js, visjar-assistant.css/js, favicon, touch icon, OG images – byte copies from `96aba63`) | `v1/build_de.py` (EN page was hand-written; DE generated from it with `v1/orbit_de.html`), `v1/orbit*.py` |

Changes to the v1 pages compared with production: archive notice (top), asset paths into
`assets/archive/v1/`, `noindex`, canonical/og:url/hreflang/og:image pointing at the archived copies,
title suffix, language and home links. Everything else – content, layout, behaviour – is unchanged.

Rebuild / verify: `python tools/archive/v1/make_archive.py` (also proves that `v1/build_de.py`
reproduces the published German page byte for byte from the published English page).

Adding a future version vN: copy `make_archive.py` to `vN/`, set `COMMIT` to the production commit
being replaced, adjust asset list and notice, add a row here and an entry in
`tools/explainer.versions.template.html` + both text files.
