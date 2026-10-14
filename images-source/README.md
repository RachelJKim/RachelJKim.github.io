# images-source

Unprocessed artwork, kept the way `fonts-source/` keeps the original font files: the
things the site is *made from*, which are not the things the site *ships*. Nothing in
here is served — the web assets live under `frontend/public/images/`.

Keep a source here when the shipped file is not something you could sit down and
recreate from scratch in a minute: a photograph that had to be cut out, artwork that
was scaled or recoloured, anything with a recipe. If a folder has a recipe, the script
that applies it lives in the folder too, so a reshoot is a re-run rather than an
afternoon of rediscovery.

| folder | what it is | ships as |
| --- | --- | --- |
| `sticky-memos/` | the three memos photographed on white, for the home nav | `frontend/public/images/home/stickymemo-*.png` |
