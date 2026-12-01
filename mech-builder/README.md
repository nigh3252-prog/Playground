# Playground Mech Builder

Choose a whole Warden, Heron, Nitro Hare, or Bulwark Modular, swap a complete set of arms or legs, or mix any of the 15 precise body slots. The turntable is on by default unless the device requests reduced motion. Tap Fullscreen to request landscape on supported browsers; the layout also follows the device when rotated. Use Stand / Walk and copy the exact build URL. The Model Review Bench and hangar link to each other.

## Rig and motion

- Bulwark's named CORE meshes are rebased at the original pivots. Its native left-hand accessory is split by disconnected welded components, maintaining every triangle and the material.
- Nitro Hare's skinned export has rigid single-joint triangles. Runtime extraction requires that invariant and throws if an edge crosses joints. The ears, rams and rods stay with their respective structural slot for this starter release.
- Warden is the byte-identical `warden-v1.glb` already in the Bench, verified against the public game model. Warden and Heron retain every original triangle, including independently swappable native gear on Warden's torso and Heron's right hand. The source surfaces and pivots remain unchanged.
- Each child socket belongs to the part above it. Changing a shin retains the chosen foot and uses the new shin's ankle placement; it doesn't separate the ankle from the rest of the hierarchy.
- Stand samples frame zero of Warden's **relaxed standing idle**, uses the exact source limb directions to align the eight main limb segments, and plants the selected model's different-length legs against the floor. Walk retargets the source joint rotations, relative to that standing reference, to the calibrated part assembly in place. This is Warden's authored motion input, not the in-game IK/camera/combat locomotion system or a new generated walk cycle. There is no independent hand grip articulation, generic deforming-mesh support, or runtime collision simulation.
- The two motion JSON files are byte-identical to the Warden project exports from the Quaternius CC0 Universal Animation Library: MECH_relaxed_idle (Idle_Loop, Git blob `7c4930a9bec080861bdc3d6212a3082af1aa6b12`) and MECH_walk (Walk_Loop, blob `4c4bf71b66f0b0584ad81f85f542975c798d0410`). The other in-game default idle has different upstream rights and is not included. The Warden GLB already present in Playground supplies the corresponding source bone hierarchy.
- New donors require checking original integrity, part separation, handed pivot alignment, stand ground contact and both feet moving in Walk. The four curated donors do not imply all Bench models are compatible.

Use a local HTTP server at the repository root and open `/mech-builder/`. Unit tests (Node 24): `node --test mech-builder/tests/{bench-link,donors,rig}.test.mjs`. Browser verification: install Playwright and Chromium, set `MECH_BUILDER_PLAYWRIGHT_MODULE` to its module path, then run `node --test mech-builder/tests/browser.test.mjs`.
