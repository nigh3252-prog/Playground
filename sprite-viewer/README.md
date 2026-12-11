# Paper Doll Sprite Viewer

Use the fixed Previous / Next bar, the horizontal shelf, or Browse all. Revisions of the same named design have an Edition selector, and every edition has a direct hash link. A known numbered alias does not automatically make two different characters versions of one another.

- **Iron Litany** runs the original split-sprite renderers and texture atlases from Playground PR #81, revision `2558aad88c359354f24ed7d2e1c512d36884f623`. Viewer actions stage only the existing visual moves; this is not a combat simulation.
- **Original animation labs** preserve the original Canvas or DOM animator and its controls. Texture data is losslessly preserved where already small or re-encoded to WebP at the same dimensions for load time. The source copies remain untouched. The embedded view runs one sandboxed original at a time, with network access disabled. The original-controls link opens the same network-restricted copy at full size.
- Treat the catalog as append-only across new imports: keep existing IDs stable, use `group` for editions of the same design, and label the specific edition. Preserve the original filename in the description; do not include private Drive or Library URLs in this public repository.
- Excluded: still-only sheets and checkers, 3D model viewers, pre-baked 3D sprite strips, byte-identical duplicates, and archives that require unreviewed external scripts. Four older Iron Haul exports are bundled offline without their optional third-party tooltip/icon scripts; their original animation/rigger scripts are retained.

Run `node --test sprite-viewer/tests/*.test.mjs` from the repository root.
