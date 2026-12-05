# Breakwater sprite bake

Renders Breakwater's sprite atlases (`../breakwater-axe-r.webp`, `../breakwater-axe-l.webp`)
from `breakwater-warden.glb`. The bake hides the GLB's three-prong gun and puts
a shark-tooth war axe in the right hand (built in `rig.mjs`).

- `breakwater-clips.mjs`: every animation as keyframed poses. Attack timings match
  the moves in `../index.html` (`contact` = the move's startup `s`).
- `rig.mjs`: loads the model, builds the axe, applies poses (with leg IK so feet stay planted).
- `bake.html` + `drive.cjs`: headless render to one atlas per facing.

```sh
python3 -m http.server 8765 --bind 127.0.0.1   # from the repo root
node iron-litany/tools/drive.cjs preview '[["kick",10]]' kick.png   # contact sheet
node iron-litany/tools/drive.cjs bake out/    # writes out/r.png, out/l.png, out/index.json
```

Convert `r.png`/`l.png` to WebP and paste `index.json`'s `index` into
`breakwaterClips` in `../index.html`. `breakwater-atlas.json` is the current table.
`../breakwater-moves.html` plays every clip for review.
