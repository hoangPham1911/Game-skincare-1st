# How the parts fit together (stage 1)

Browser game, Three.js r187, WebGL 2, plain JavaScript modules, Vite. No TypeScript, no framework, no extra packages.
Target machine: Intel UHD 770 (integrated, memory-bandwidth limited), 16 GB RAM, 1920x1080 at 60 Hz.

## What the game is
A dermatology clinic. The player looks at a patient's skin, guesses the disease alone (the game never hints), then does anything they like:
squeeze, apply, inject, peel, laser. They press day by day and watch the skin heal or go wrong as it would in real life.
Stage 1 is the nose and cheeks seen through the opening of a surgical drape, one case (blackheads), and every way to ruin it.

Owner decisions that must hold everywhere:
- Vietnamese and English for all visible text, switchable in game. Text only in `src/i18n/{vi,en}/*.json`, key style `ui.nextDay`.
- The end of a case shows ONLY the real disease name, the player's guess and the stars. No treatment advice, no dose, no "you should have",
  no usage text anywhere, labels included. Reason: players could follow it and sue.
- Three day buttons: next day, one week, see result.
- Allergies and other patient traits are always written on the patient note. Never hidden.
- Patients are fictional adults. No sexual content. No death scene. An emergency ends the case with an ambulance.

## Space
- 1 world unit = 1 cm. The patch is 10 cm x 10 cm measured along the skin. UV 0..1, v up, u to the viewer's right, +z towards the viewer.
- UV must stay close to true skin distance (stretch under about 1.3x where it is visible), because pores are placed in UV.
- `src/core/space.js` has the conversions.
- `await loadPatch(face)` (minh, thao, khoa) gives `{ face, geometry, frameAt, skyAt, regionAt, landmarks, sizeCm, grid }`. The shapes come from `tools/face/build_patch.py`.
  `sim.patientNote(caseId, { seed }).variant` names the face. The mesh is a grid of `grid.side` = 257 points, and `grid.side - 1` must divide by 16.
  The attribute `sky` (0..1) is how open a point is. Below about 0.45 it is the lining of a nostril.
- `src/core/opening.js` is the hole in the drape: `inOpening(p, spare)`, and `swellRoom`, which holds swelling down near the cloth.
- Another patient means another face, so `main.js` opens the page again with `?seed=&case=&intro=0`.

## View: what the simulation says the skin looks like (0..1 unless noted)
```
{ day,
  lesions: [{ id, kind:'pore'|'papule'|'pustule'|'nodule'|'patch'|'wound', u, v,
              r,          // radius in cm
              shape,      // 0 round .. 1 irregular, branching along vessels
              redness, swelling, pus, blister, purple, blanch, necrosis, ulcer, crust, pigment,
              scar }],    // -1 sunken .. +1 raised
  zones: { nose|cheekL|cheekR: { oil, redness, scale, swelling, thin } },
  pores: { [poreId]: { plug, open } },          // only pores that differ from the table
  body: { itch, burn, pain, fever, allergy },
  says: [i18nKey],                              // what the patient complains about that day
  clog: { nose|cheekL|cheekR },                 // how full the pores are that are not listed
  skinTone,                                     // 0 fair .. 1 dark
  flags: { emergency: null|'anaphylaxis'|'vision'|'sepsis'|'skinLoss', stable, referred },
  regimen: [{ product, mode }], cost }
```

## State textures (statePainter.js), UV space, 1024 x 1024
- `a` RGBA8: R redness, G purple/livedo, B blanch, A necrosis
- `b` RGBA8: R ulcer, G crust, B fluid (pus or blister), A scale/flaking
- `c` RGBA8: R brown pigment, G scar tissue, B oil, A thin skin with visible vessels
- `d` half float: RG normal XY of the relief (0 = flat, range -1..1), B height in cm (signed), A cavity (1 open .. 0 deep)
Relief lives in `d` so the material needs one fetch instead of finite differences. The vertex shader reads `d.b` so swelling changes the silhouette.

## Static skin textures (bake.js), baked on the GPU from the pore table, 2048 (low) or 4096 (high)
- `surface` RGBA8: RG normal XY (0.5 = flat), B height (0.5 = zero, +-0.25 mm range), A cavity
- `tone` RGBA8: R melanin variation, G blood variation, B oil/gloss variation, A plug darkness (0 none .. 1 black)
- `maps.updatePores(viewPores, viewClog)` is called on every shown change, so it must return at once when nothing changed.
- `maps.ready` may be a promise.

## Wound shading (wounds.glsl.js), included by skinMaterial.js
```
struct SkinSurface { vec3 albedo; float roughness; float specular; float wet; float scatter; };  // declared by skinMaterial
void applyWounds(inout SkinSurface s, vec2 uv, vec4 a, vec4 b, vec4 c, float gore);
```
`gore` 0 = reduced detail, 1 = full. `scatter` 1 = living skin, 0 = opaque (dead tissue, crust).

## Close examination and room

- `src/ui/examDesk.js` handles L for the 2× and 4× loupe, D for the examination light and R for the room. Escape returns to the patient or puts away the loupe. These controls keep the current tool.
- `src/core/cameraRig.js` centres the loupe on the hovered UV when using L. The same camera projection drives drawing, level of detail and pointer rays. Middle drag pans while magnified. Ctrl + middle drag orbits.
- `src/tools/gloves.js` builds two separate fingers with compression targets. `src/render/press.js` defines the paired indentations and the raised skin between them for both the CPU and the GPU.
- `src/render/heads.js` renders instanced blackhead caps. During extraction the changing load comes from `squeezeJob.js`. On release and when changing days, `view.pores` and `view.clog` supply the committed loads.
- `src/render/clinic.js` builds a separate room in metres on the first visit. It borrows the renderer and environment. Orbiting or zooming the room leaves the patient camera alone. The chair resumes examination, the cart opens the instrument tab and the lamp switches the same light as D.

## Skin material uniforms, driven by the tools
`uPress` vec4 (u, v, radius in UV, depth cm), `uPressRing` float (-1 paired fingers, 0 solid dent, 1 ring with the middle bulging up),
`uPressDir` vec2 (sideways drag of the skin in UV), `uFlush` vec4 (u, v, radius UV, -1 blanched .. +1 flushed), `uGore`, `uTime`, `uSkinTone`.
`uGlove` holds the two contact UVs and `uPolarised` controls the reduced glare under the examination lamp.
`skin.surfaceAt(u, v)` returns `{ position, normal }` on the CPU including the current press and relief, so plugs and tools sit on the skin.

## Items the player can use. IDs are fixed.
- instrument: finger, extractor, needle, suction, warmTowel, antiseptic, coolTowel
- topical: cleanser, moisturizer, sunscreen, bha, bpo, retinoid, azelaic, antibioticCream, antifungal, antiviralCream, steroidCream, mixedCream
- oral: antibioticOral, antifungalOral, antiviralOral, isotretinoin, antihistamine
- procedure: steroidInjection, filler, peelLight, peelDeep, laser, led
- refer: referHospital
`sim.products` = `[{ id, group, modes:['once'|'daily'], price, allergens:[id] }]`. Text: `sim.products.<id>.{name,ingredient,type}`.
Instrument names live there too. `sim.conditions` = `[{ id }]` with all 15 names under `sim.conditions.<id>`.

## Bus events
- `tool:select {id, mode}` from the interface. Everything that touches skin is then handled by the tools.
- `action {...}` changes the case:
  `{type:'squeeze', tool, u, v, poreId, force, overshoot, angle, extracted}` (force = peak 0..1, overshoot = how far past the safe range 0..1, angle 1 = ideal)
  `{type:'topical', product, u, v, r, mode}` `{type:'stop', product}` `{type:'oral', product, mode}`
  `{type:'inject', product, u, v, dose}` (dose 0..1, never shown as a number) `{type:'peel', product, u, v, r}` `{type:'laser', u, v, r, energy}` `{type:'led'}`
  `{type:'clean', product, u, v, r}` `{type:'refer'}`
- `src/tools/plugShape.js` defines per-pore sculpted wax geometry (crown, waist, lobe, tapered tail, colour gradient, curl and travel speed) for blackheads, filaments and pus.
- `src/tools/nozzle.js` defines the shared glass profile and intake path, stretching soft wax at the mouth, recoiling it on release and feeding it into `src/tools/reservoir.js`.
- `src/tools/reservoir.js` renders the suction handpiece's transparent collection chamber: in-flight intake bits, one fixed bounded deposit layer over the woven metal filter and a capped pool of inner-wall smears. Deposits persist across tool/loupe/room switches and clear on a new case. Only the extractor and needle use the sticking effect.
- One loop or suction pass produces one squeeze action. Optional `others` is the list of additional changed pores with poreId, u, v, plug and extracted. Optional `injury` locates peak harm separately. The skin refills only on a day change.
- Straight pressure settles for six seconds, excluding the needle. The loop needs travel, suction needs a seal. `pain` carries 1 or 2 for voice and subtitles.
- `day:next` `day:week` `day:result` `day:view {day}` `diagnosis:set {id}` `case:finish` `case:start {caseId, seed}`
- `model` is sent after every change with `game.model()` plus `why`.
- `gore {value}` `quality {value}` `dirty`

## Testing
- `node tools/shots.mjs out/<your-folder> whole,nose,macro key=value` saves pictures. Look at them with the Read tool.
- `import { openGame } from './tools/browser.mjs'` for anything longer. It refuses to run on a software renderer.
- In the page: `__game.frames(n)`, `__game.show(view)`, `__game.rig.set('macro')`, `__game.bus.emit(...)`. `?still=1` stops the clock.
- `npm test` runs the Node tests.
- `node tools/scenarios.mjs all` plays the fixed stories of `src/sim/scenarios.js` and pictures four days of each.
- `node tools/play.mjs [page.html] [vi|en]` plays a whole case with a real mouse and fails on any problem.
- `node tools/exam.mjs out/exam ../ban-choi-thu.html high` checks the room, light, lens and extraction using the offline build. Omit `high` to test the default quality.
- `node tools/vacuum.mjs out/vacuum ../ban-choi-thu.html` checks that strands stay inside the nozzle during a hold, drag and tilt and clear after release.
- `node tools/perf.mjs 60 close` measures a real window. It says NOT VALID when another window covered it.

## Smoothness
`src/render/pacer.js` lowers the internal picture size in steps while frames come late and tries the sharper size again later. `?pace=0` turns it off.

## Pictures of the items
`node tools/products/render.mjs [id,id]` builds and photographs them into `public/products/<id>.webp`. referHospital has a sign instead.

## The edition to hand out
`npm run web` puts everything into one page, `D:/Game/ban-choi-thu.html`, that starts with a double click. Files from `public/` must be asked for through `src/core/asset.js`, or they are missing there.
