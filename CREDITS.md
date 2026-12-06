# Credits

## STORMWAKE 2.0 Engine & Open-Source Libraries (MIT)

- **[three.js](https://github.com/mrdoob/three.js)** (r187, MIT) — `WebGPURenderer`, Three.js Shading Language (TSL), `RenderPipeline`, `SkyMesh`, `KTX2Loader`, and WebGL2 fallback.
- **[three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh)** (MIT) — BVH spatial acceleration support.
- **[iodiot/webgpu-ocean](https://github.com/iodiot/webgpu-ocean)** (MIT) — Stockham radix-2 TSL compute IFFT ocean spectrum solver adapted in `src/world/ocean/fft.js`.
- **[Dan Greenheck — Tidewater](https://github.com/dgreenheck/tidewater)** (MIT) — Original island, harbour, pier, reef, and fishing gameplay foundation.
- **Asset Pipeline Tools** — `@gltf-transform/cli` (MIT), `meshoptimizer` (MIT), `KTX-Software` / Basis Universal (Apache 2.0), `ffmpeg` (LGPL/GPL CLI tool in GitHub Actions build only, not bundled).

## V64 additional modifications (2026-11-16)

- Poly Haven, **Dutch Ship Medium**, [source](https://polyhaven.com/a/dutch_ship_medium), CC0. `public/models/stormwake_v64/dutch_ship_lower_hold.glb` derives from the bundled V54 source, retains the earlier stair apertures, and adds measured foremast-well passages and cabin approach clearance. Original triangle normals and UVs are interpolated at cut boundaries. Reproduce with `tools/build_v64_ship_access.py`; hashes and cut volumes are in `stair_manifest_v64.json` beside the derivative.
- TheMadraver, **Captain's Quarters**, [source](https://sketchfab.com/3d-models/captains-quarters-a5c54257755e47ccb47b5d8bc7482d7e), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). V64 reuses the bundled V50 derivative and cuts a measured entrance through its wall/ceiling at runtime, retaining interpolated normals/UVs and materials. It hides only the duplicate `Door002_Door_0` door and relocates one barrel and one crate, then adds original entrance steps and landing geometry. See `src/ship/CaptainCabinInterior.js`, `MetricOpening.js`, and the retained `public/models/stormwake_v50/CREDITS_V50.md`.
- V64 lookout platforms, stairs, physics, navigation, animation corrections and verification code are project additions. Existing Quaternius character and other model credits below remain applicable. No new third-party downloads or Sea of Thieves proprietary assets are included.

Current verification boundaries are in `docs/V64_FIXES_AND_ACCEPTANCE.md`; older verification notes below describe their respective historical releases.

The code in this repository is released under the MIT license (see `LICENSE`). The third-party
assets below keep their own licences.

## Audio: `public/audio/`

42 field recordings from [Freesound](https://freesound.org), all released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). No attribution is required, but every file is
credited with its author and source link in [`public/audio/CREDITS.md`](public/audio/CREDITS.md).

Recordists: YevgVerh, straget, Alex_hears_things, chris_dagorne, bruno.auzet, felix.blume, hdfreema,
richardemoore, KaleidacousticsAudio, AugustSandberg, kyles, Pfannkuchn, 200221-WeanBekker, florianreichelt,
Nox_Sound, ryansitz, SilentStrikeZ, SecureSubset, tbsounddesigns, qubodup, blaukreuz, wormer2, roboroo,
squashy555, Soojay, coalcon, dubminister, nathankwright, SorenF109, LaScienceMusicale, KEVOY, mikewest,
tosha73, paulprit, Mrthenoronha, mwchristian95, MrFossy, BranndyBottle, JoelMcDaniel, khenshom, ramattahatta,
RatBird and Anthousai.

## Scanned beach debris: `public/models/debris/`

Photogrammetry models from [Poly Haven](https://polyhaven.com), under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/):

- Dead Quiver Trunk
- Dead Quiver Branch 01
- Dead Quiver Branch 02
- Lambis Shell

The meshes were decimated into levels of detail, and the textures are unchanged. Details are in
[`public/models/debris/CREDITS.md`](public/models/debris/CREDITS.md).

## Vendor stalls: `public/models/props/`

Joe's fish stand and Marta's chandlery are built from [Poly Haven](https://polyhaven.com) textures and
models under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/):

- Textures: Weathered Brown Planks, Weathered Planks, Worn Corrugated Iron, Weathered Peeling Timber
- Models: Wooden Crate 01 and 02, Wooden Bucket 01, Fish Knife, Wooden Cutting Board, Lifebuoy, Wooden
  Lantern 01, Fisherman's Hat, Wooden Table 03, Metal Jerrycan (green), Plastic Jerrycan, Life Jacket, Metal
  Toolbox, Wooden Display Shelves 01

The models were decimated and the textures downsized by `tools/props/`. The signs, the chalkboard and the
scale dial were lettered with [Permanent Marker](https://fonts.google.com/specimen/Permanent+Marker) (Apache
2.0), [Cabin Sketch](https://fonts.google.com/specimen/Cabin+Sketch) (SIL OFL 1.1) and
[Oswald](https://fonts.google.com/specimen/Oswald) (SIL OFL 1.1); the font files and their licences are in
`tools/props/fonts/`. Details are in [`public/models/props/CREDITS.md`](public/models/props/CREDITS.md).

## Humpback whale: `public/models/whale/`

This is an original procedural model, generated by our own scripts. Its proportions follow
published humpback anatomy, and its side profile was traced from a NOAA Fisheries illustration, a
US government work in the public domain. The reference photographs used while modelling are not included.

## Characters: `public/models/characters/`

The vendors (`joe.glb`, `marta.glb`) are avatars `Wood_Male_01` and `Female_Adult_04` and their
idle, talk, wave and shrug animations from the [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox)
(© Microsoft Corporation, MIT license, included as `LICENSE-Rocketbox.md`), converted with
`tools/characters/` (textures resized, animations retargeted and baked). Paper: M. Gonzalez-Franco
et al., "The Rocketbox Library and the Utility of Freely Available Rigged Avatars", Frontiers in
Virtual Reality, 2020.

## V36 land animation assets

- Forest crab (`public/models/land/crab.glb`): original model, skeleton, geometry,
  materials and six actions authored for Tidewater V36 by
  `tools/build_land_crab_v36.py`; MIT as part of this repository.
- Joe and Marta (`public/models/characters/joe.glb`, `marta.glb`): original
  Microsoft Rocketbox avatars and gestures retain Microsoft's MIT notice.
  The seven new character actions were generated for this project by
  `tools/build_land_motion_v36.py` and are not provided by Microsoft.
- Four Quaternius Animated Man variants and their base clips remain CC0;
  `Talk` has new project-authored keyframe gestures (see `manifest.json`).
- Existing fox, deer, hound and monster pack GLBs remain the original
  recorded CC0 sources. Original boar CC0, with added project-authored Run,
  Idle, HitReact and Death curves. Detailed upstream links in
  `public/models/land/manifest.json` and the V35 verification report.

## Fonts

[Inter](https://rsms.me/inter/) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) are both under the
SIL Open Font License 1.1. They are loaded from Google Fonts at runtime and are not part of this repository.

The arrival gateway's embedded three-character lettering (潮汐港) is based on vector
outlines from [Noto Serif CJK Bold](https://github.com/notofonts/noto-cjk), distributed under
the [SIL Open Font License 1.1](https://openfontlicense.org/). The font contours are bundled
as compact numerical data in `src/world/village/HarborGlyphContours.js` and extruded into
3D geometry by `HarborLettering.js`, keeping their proper reading order on both sign faces.
The full font file is not distributed. The optional font-based contour generator is
`tools/harbor/generate_letter_contours.py`.

## Libraries

The SMAA area and search lookup textures (`public/textures/smaa/`) are from three.js (MIT), which ships
them from J. Jimenez et al.'s SMAA reference implementation (MIT).

[Vite](https://vite.dev) (MIT) is an npm dependency and is not vendored here.

## Techniques and references

These are published techniques. No code from the papers is included.

| Technique | Source |
|---|---|
| FFT ocean spectra | J. Tessendorf, *Simulating Ocean Water* |
| Atmosphere | S. Hillaire, *A Scalable and Production Ready Sky and Atmosphere Rendering Technique* (2020) |
| Volumetric cloud modelling | A. Schneider (Guerrilla Games), the *Nubis* talks |
| Motion blur | M. McGuire et al., *A Reconstruction Filter for Plausible Motion Blur* (2012); J. Jimenez, *Next Generation Post Processing in Call of Duty: Advanced Warfare* (2014) |
| Bloom | J. Jimenez (2014) |
| Sharpening (RCAS) | AMD FidelityFX Super Resolution 1 |
| SMAA / FXAA | J. Jimenez et al., *SMAA: Enhanced Subpixel Morphological Antialiasing* (2012); T. Lottes, *FXAA* (2009); ported from three.js' SMAANode / FXAANode (MIT) |
| Rasterized caustics | Evan Wallace's *WebGL Water* approach |
| Breaking waves | Guerrilla Games, *Horizon Forbidden West* water (SIGGRAPH 2022) |

The cloud noise, lighting and sampling scheme (`src/sky/Clouds.js`) is adapted from DRG Software Solutions'
own *Sky Pro WebGPU*. It is published here under this repository's MIT license by its copyright holder.

## V43 deck crew and ship equipment (2026-11-13)

- V43 reuses three already bundled and redistributable **Quaternius CC0** character
  GLBs in `public/models/land/`: `pirate_sailor.glb`, `pirate_innkeeper.glb`,
  and `pirate_shipwright.glb`. Each ships with a skeleton and 11/11/12 embedded
  animation clips including idle and walk. Their original licenses, derived
  palette and source information were already recorded under V38; see
  `public/models/land/v38_pirate_cast_sources.json` and
  `docs/V43_授权资源实装清单.json` for per-file SHA-256 verification.
- Hull hatch, ladder, repair cues, wooden racks, deck inventory logic, cannon
  state-machine and water surface are original procedural/gameplay code.
- **Not installed:** the separately researched Quaternius *Pirate Kit*, Kenney
  *Pirate Kit*, KayKit *Character Animations* and *Tools Bits* packs. Network
  asset downloads were unavailable and their inclusion is not claimed.
- The bundled Microsoft Rocketbox MIT and other original asset attributions
  remain fully preserved below.


## STORMWAKE V47 — actual user-supplied CC0 asset integration (2026-11-14)

V47 converts and distributes a new set of 21 independently traceable `.glb` game
assets from **three original model packages supplied by the project owner**.
Every generated runtime asset has its license, source label and SHA-256 in
`public/models/stormwake_v47/asset_manifest.json`.

- **Poly Haven, Dutch Ship Medium** — CC0 / Public Domain Dedication.
  Source: https://polyhaven.com/a/dutch_ship_medium
  User-provided archive: `dutch_ship_medium_4k.blend.zip`. Original ship hull,
  rigging and sails are transformed into a single embedded GLB with 2K PBR
  maps. A gameplay hatch is cut from source mesh faces; no artist original
  files are redistributed in the small game package.
- **Kenney, Pirate Kit** — CC0.
  Source: https://kenney.nl/assets/pirate-kit
  User-provided archive: `kenney_pirate-kit.zip`. Runtime cannons, barrels,
  cannonballs, chests, crates, rope mast and pirate flag are reused. Original
  Kenney license copy is included as `LICENSE_KENNEY.txt` in the asset folder.
- **Quaternius, Pirate Kit (November 2023)** — CC0.
  Source: https://quaternius.com/packs/piratekit.html
  User-provided archive: `Pirate Kit - Nov 2023-20261114T074701Z-1-001.zip`.
  Runtime ships, bucket, chest, weapons, anchor, cannon and skinned characters
  have been converted to self-contained GLBs; this entry does not imply every
  bundled Quaternius character is wired to the playable crew runtime.

### V63 shared-world dive and existing licensed models

- **(FREE) Nautilus Submarine – SDC**, SDC PERFORMANCE™️ — CC BY 4.0.
  https://sketchfab.com/3d-models/free-nautilus-submarine-sdc-be50bf46e3304024989706c804023c24
  Reuses the V25 bundled model. V63 normalizes it to a 10.8m research vehicle,
  cuts a pressure-cabin aperture at runtime while retaining exterior UVs,
  and adds original cabin frames, instruments, hatch and shared-world physics.
- **Leviathan Monster**, Lebin Benny — CC BY 4.0.
  https://sketchfab.com/3d-models/leviathan-monster-57285685b5f746c7abab880f2498da37
  Reuses the V25 bundled derivative with the project's body/fin/jaw rig;
  V63 uses a 75m encounter and adds shared-world movement and swept contacts.
- V63 quest scenery, harbor signal fixtures, instrument geometry, cabin code,
  island terrain and sound synthesizer code are original project additions.

The earlier V25 source/derivative descriptions remain in the bundled docs.
See `docs/V63_IMPLEMENTATION_TRACKER.md` for current verification boundaries.

**Historical V47 scope caveat:** Artist integration and GLB file-level tests are verified;
WebGPU browser render quality, exact physical collisions, ship-hold watertightness,
animated rigging and end-to-end pick/drop have **not** passed a live browser QA.
# V63 additional geometry derivation

`public/models/stormwake_v63/dutch_ship_lower_hold.glb` derives from the bundled Poly Haven Dutch Ship Medium CC0 source `stormwake_v54/dutch_ship_lower_hold.glb`. It retains the V62 stair openings and clears four measured landing headroom volumes above the existing landing floors. Boundary positions, normals and UVs are interpolated from the original triangles. Regenerate with `tools/build_v63_stair_apertures.py`; source/output hashes and exact cut volumes are recorded in `public/models/stormwake_v63/stair_manifest_v63.json`.

`public/models/stormwake_v63/cannon_articulated.glb` derives from the bundled Kenney CC0 Pirate Kit `stormwake_v62/kenney_cannon.glb`. It separates the 140 original barrel triangles from 56 stationary carriage triangles; both original wheel/support meshes, all source vertices, UVs and the embedded palette remain intact. A pivot at the measured barrel axis and a real muzzle socket provide elevation and axial recoil. Regenerate with `python tools/build_v63_cannon.py`.

`public/models/stormwake_v63/ghost_ship_separated.glb` derives from the already bundled Quaternius CC0 Ships Pack `stormwake_v47/quaternius_ship_large.glb`. The V63 conversion separates two sewn canvas islands (308 triangles) from the opaque timber/iron hull, retaining all 20,636 original triangles, positions, normals, UVs and the embedded atlas. Reproducible conversion and measurements: `tools/build_v63_ghost_ship.py` and `public/models/stormwake_v63/ghost_ship_derivation.json`. No Sea of Thieves meshes, textures, audio or other proprietary assets are included in this change.



## V65 reference projects (mechanism adaptation; no third-party source/assets copied)

- [Noniv/abyssal-garden](https://github.com/Noniv/abyssal-garden), MIT — depth habitats, clustered kelp and shoals. Inspected `source/src/world.js` (`69d04634ed81e035a7a5c6127acdca66dcf611bb`).
- [achrefelouafi/LinearAbiltyCastingThreeJS](https://github.com/achrefelouafi/LinearAbiltyCastingThreeJS), MIT — spell phases and procedural crystal/beam effects; inspected GlacierAbility and BeamAbility.
- [majidmanzarpour/threejs-vfx](https://github.com/majidmanzarpour/threejs-vfx), MIT — procedural fire volume reference; inspected DragonbreathAbility.
- [lejrimostfa/force-field-vfx-threejs](https://github.com/lejrimostfa/force-field-vfx-threejs), MIT — turbulence/force field reference; inspected `src/gas/forces.js`. V65 uses an analytical visual approximation, not the original 3D fluid solver.
- [franky-adl/threejs-fish-simulation](https://github.com/franky-adl/threejs-fish-simulation), MIT — cohesion, separation, alignment and avoidance reference; inspected `simulationVelocityShader.glsl`. V65 uses small local CPU groups with native WebGPU instanced rendering.
- `vibe-motion/threejs-boids` has no declared license in GitHub metadata; no source copied.

The engine remains STORMWAKE's existing native WebGPU/WGSL renderer with a Three.js-compatible scene API. The independent upstream renderers and assets are not bundled.

## V71 northern expedition and scanned harbor interiors
- The actual V71 new building meshes use the **existing bundled** Poly Haven CC0 scans and PBR surfaces listed in `public/models/props/CREDITS.md`: WoodenTable_03, wooden_display_shelves_01, wooden_crate_01, wooden_crate_02, wooden_bucket_01, wooden_lantern_01, wooden_cutting_board, metal_toolbox. Refit and merged by V71 source code, original texture assets preserved. No new third-party binary was downloaded for this release.
- Optional asset (not present in release): Tyrannosaurus rex 3D model by AnimalAnimator.com (https://animalanimator.com), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Official source: https://animalanimator.com/free-3d-animated-t-rex-reference/ . If installed by the optional importer, source provenance and SHA-256 are stored in `public/models/land/trex-v71.json`. V71 scales and rotates the rig at runtime, and controls its original animation clips. No Godzilla IP asset is distributed.
- Research candidates, not installed: https://github.com/trebeljahr/quaternius-showcase (Quaternius per-pack license); https://quaternius.com/packs/animateddinosaurs.html (CC0, stylized), https://polyhaven.com/ (CC0).

## V72 bundled T. rex
- Tyrannosaurus rex 3D model by AnimalAnimator.com (https://animalanimator.com), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://animalanimator.com/free-3d-animated-t-rex-reference/ . User-supplied original GLB is included unchanged, SHA-256 4e4c0bdf971b4df688653b6caec170e19a9ab8712ce37c64607a1246ebaf51ce. Runtime adaptations: two rigid eye meshes mapped to their animated node transforms, transparent cornea shells omitted, 12 m scale, PBR maps limited to 2048px for runtime GPU memory, authored animation timing bound to gameplay. V71 optional-asset status above is historical; V72 requires the bundled model and no extra download.


## V73 uploaded artist models (CC BY 4.0)

- Realistic Animated Bear 3D Model by WildMesh 3D (https://sketchfab.com/WildMesh_3D). Source: https://sketchfab.com/3d-models/realistic-animated-bear-3d-model-bffc3c87d2d148ff8533e1cc8a11c9f1. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified for integration: texture-size cap; bear legacy material conversion and in-place locomotion; interior entrance mesh nodes omitted; sealed house ground plane omitted. See runtime manifest for per-asset changes and hashes.
- Pirate Captain by Shurt (https://sketchfab.com/byenbyen). Source: https://sketchfab.com/3d-models/pirate-captain-bae2223031094f629ad86242e26a37e6. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified for integration: texture-size cap; bear legacy material conversion and in-place locomotion; interior entrance mesh nodes omitted; sealed house ground plane omitted. See runtime manifest for per-asset changes and hashes.
- Medieval Building with interior by gustavo.desanti (https://sketchfab.com/gustavo.desanti). Source: https://sketchfab.com/3d-models/medieval-building-with-interior-2d995df46dd4420093925736f411077b. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified for integration: texture-size cap; bear legacy material conversion and in-place locomotion; interior entrance mesh nodes omitted; sealed house ground plane omitted. See runtime manifest for per-asset changes and hashes.
- Game ready Medieval house in Blender Substance by gbarzu (https://sketchfab.com/gbarzu). Source: https://sketchfab.com/3d-models/game-ready-medieval-house-in-blender-substance-fc915c01c9204135ac5b164d0d08100e. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified for integration: texture-size cap; bear legacy material conversion and in-place locomotion; interior entrance mesh nodes omitted; sealed house ground plane omitted. See runtime manifest for per-asset changes and hashes.

## V74 additional assets (CC Attribution; modified for runtime)
- male_pteranodon_-_natural_locomotion_rig.glb — Animal Animator; https://sketchfab.com/3d-models/male-pteranodon-natural-locomotion-rig-cfc9ae11a807447dbcaece3753ded59f; https://creativecommons.org/licenses/by/4.0/. Texture resizing/encoding and material compatibility adjustments; geometry and animation retained.
- wolf_-_realistic_3d_model_demo_free.glb — WildMesh 3D; https://sketchfab.com/3d-models/wolf-realistic-3d-model-demo-free-8840b859a566485c874a27b1731e1db8; https://creativecommons.org/licenses/by/4.0/. Texture resizing/encoding and material compatibility adjustments; geometry and animation retained.
- stonewisp_-_mutant_stingray_-rigged_and_animated.glb — HighPolyDensity; https://sketchfab.com/3d-models/stonewisp-mutant-stingray-rigged-and-animated-ca27ab932b21407ba30376340f4c4444; https://creativecommons.org/licenses/by/4.0/. Texture resizing/encoding and material compatibility adjustments; geometry and animation retained.
- grotto_cavern_cave.glb — pixol3d; https://sketchfab.com/3d-models/grotto-cavern-cave-aa059550ba7543b9b5eb37d7fc19363d; https://creativecommons.org/licenses/by/4.0/. Texture resizing/encoding and material compatibility adjustments; geometry and animation retained.

## V75
- Poly Haven, **Rock Face 01**, CC0 1.0: https://polyhaven.com/a/rock_face_01 . Original FBX converted; source triangle geometry retained, 2K PBR maps.
- Quaternius, **Universal Animation Library**, CC0 1.0; KinemIQ **Free Animation Pack**, CC0 1.0, https://github.com/Kinemiq/free-game-animations . Source GLB archive included, two upper-body motions retargeted to existing captain.

## V76 user-supplied artist assets
- Rock Face 02, Mountainside, Fern 02 — Poly Haven, CC0, https://polyhaven.com/license ; https://polyhaven.com/a/rock_face_02 ; https://polyhaven.com/a/mountainside ; https://polyhaven.com/a/fern_02 . Embedded GLB conversion; fern alpha restored from original FBX archive, variants recentered.
- Medieval Tavern Interior Scene - RPG — ARTEL_3D, https://sketchfab.com/3d-models/medieval-tavern-interior-scene-rpg-75ab89fe4eb848e3a10e8d1d8507c70f . Original user-provided GLB used; placement/collision adapted. License field not retrievable (403); verify original download license before public redistribution.
- Blacksmith Forge — Bagadanga, https://sketchfab.com/3d-models/blacksmith-forge-a3cbc571e03f4a788a7c048770e20d42 . Original user-provided GLB used; placement/collision adapted. License field not retrievable (403); verify original download license before public redistribution.
- Island Tree 01 — Poly Haven CC0; not installed because uploaded LOD0 is 1.6M triangles.
