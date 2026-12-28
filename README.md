# Pea Soup Loop website

The site and user guide for Pea Soup Loop (the app's code is in `../pea-soup-loop`). Plain HTML, CSS and
JavaScript, no build step and no packages. All links are relative, so it works from any host or subfolder.

    python3 -m http.server 4180      # then open http://localhost:4180
    node --test                      # checks the site against the app's code; run after any app change

- `index.html`, `guide.html`: the words. The guide's "Every control" section must follow the app's screens.
- `js/core.js`: scales, starters and the part writer, copied from the app's `Sources/Core`.
- `js/synth.js`, `js/player.js`: the app's chip sound and timing. `js/widget.js`: the playable grid.
- `js/guide.js`: each lesson's starting loop and goals.
- `assets/split-pea.ttf`: lettering drawn for this site (`node tools/make-font.mjs`).

Published with GitHub Pages from `main` at https://biggnarwhal.github.io/pea-soup-loop-website/
