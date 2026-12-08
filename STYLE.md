# Tactile Architectural Diorama 3D — Style Bible

> Precision civil-engineering diorama rendered in sunlit morning plaster and mineral matte: warm travertine plinths anchor dark asphalt ribbons, stratified earth cutaways, brushed galvanized steel, and crisp hollow concrete girders.
> References (visual grammar only): museum structural cutaways, tilt-shift architectural maquettes, Swiss technical manuals, and daylight engineering documentaries.

## 1. Essence, and what it is not
- **Core Premise:** Weighty engineering principles made legible through tactile scale-model craft—every structural force (load dispersion, cross-slope runoff, barrier deflection, prestress tension, thermal expansion) manifests physically on real sculpted materials sitting on a solid studio plinth.
- **One-Glance Traits:**
  - Warm travertine architectural plinth (`#DED8CE`) floating in a clean soft morning cyclorama (`#E9EFEF` → `#C9DCE8`), never in an empty void.
  - High-contrast matte mineral textures: gritty open-graded asphalt (`#2F3339`), raw cast concrete (`#B9B5AC`), stratified compacted soil (`#8A6247`), and brushed galvanized steel (`#A8B0B8`).
  - Selective functional color accents (terracotta-orange `#E07A2E` for force cones and hero equipment, cerulean `#3E92CC` for rainwater & drainage, highway green `#1E6B45` for signage) against quiet architectural neutrals.
  - Micro-beveled CAD precision (`RoundedBoxGeometry`, extruded dual-slope concrete profiles, corrugated W-beam sections) catching soft morning rim highlights.
- **What it is NOT:**
  - NOT a dark neon sci-fi wireframe void with glowing cyan grids or holographic HUDs.
  - NOT flat-shaded toy low-poly plastic or untextured Phong/Lambert primitives.
  - NOT cluttered web-dashboard UI cards, pill badges, or floating infographic boxes pasted over the 3D scene.
  - NOT chaotic shaky handheld camera or aimless perpetual 360° turntable orbiting.

## 2. Materials & rendering
- **Medium & Render Pipeline:** Three.js WebGL2 (`SRGBColorSpace`, `ACESFilmicToneMapping`, `toneMappingExposure = 1.04`, `PCFSoftShadowMap`, 2048×2048 directional shadow map on shot-tight frustums with `bias = -0.0004`, `normalBias = 0.025`). HDR MSAA render target (`HalfFloatType`, `samples: 4`) feeding `EffectComposer`: `RenderPass` → `GTAOPass` (radius `0.45`, crisp contact occlusion under tires, girders, and cutaway slabs) → `OutputPass`.
- **Scale & Form Construction:** Metric diorama scale (`1 unit = 1 meter` in world space). Every structural element uses true engineering cross-sections: beveled `ExtrudeGeometry` (bevel ≥ `0.015m`) for New Jersey dual-slope barriers, W-beam corrugated guardrail profiles, hammerhead pier caps, and hollow box girders; `RoundedBoxGeometry` for pavement layers and truck cabins; `LatheGeometry` for tires/rims and drainage pipes; `TubeGeometry` along `CatmullRomCurve3` for prestress tendons and superelevated ramps.
- **Surface Finish & Textures:** Procedural 512–1024px offscreen `<canvas>` PBR maps (`map` + `roughnessMap` + `bumpMap`) with multi-frequency grain and weathering:
  - Asphalt: fine aggregate speckle + subtle longitudinal tire polish tracks (`roughness 0.72–0.92`, drops to `0.18–0.32` with `clearcoat: 0.75` during rain wetting).
  - Structural Concrete: subtle formwork panel seams, tie-holes, micro-pitting (`roughness 0.80–0.94`, `bumpScale 0.015`).
  - Soil & Crushed Aggregate: horizontal sedimentary strata + angular pebble noise (`roughness 0.90–0.98`, zero specular sheen).
  - Galvanized Steel (guardrails, expansion fingers, signage posts): directional zinc spangle & brushed metalness (`metalness 0.82`, `roughness 0.28–0.42`).
  - Studio Plinth & Surround: warm honed travertine (`roughness 0.68`, faint porous vein bump).
- **Lighting & Shadows:** Procedural Studio-Daylight IBL (`PMREMGenerator.fromScene` with soft warm sky dome, cool fill bounce, and subtle horizon strip) + 1 primary morning sun `DirectionalLight` (`#FFF3E0`, intensity `2.65`, elevation `34°`, azimuth shifting gently in thermal shot) casting tight shadows + cool sky `HemisphereLight` (`#DCEBF7` / `#8D8275`, intensity `0.55`) + warm rim `DirectionalLight` (`#FFE7C2`, intensity `0.65`, no shadow) to carve steel and concrete edges.
- **Effects in This Medium:** Built natively as architectural model phenomena—semi-translucent volumetric force-cone frustums with animated stress contour rings inside cutaway sections, instanced rain streaks + wet-road clearcoat modulation + curving spline water ribbons into U-drains, and subtle temperature tint shift + steel tooth interlocking on expansion joints.

## 3. Colour logic
- **Color Relationships:** 75% of every frame stays calm architectural neutral (travertine `#DED8CE`, sky mist `#D9E6EE`, raw concrete `#B9B5AC`, dark slate asphalt `#2F3339`). Earth layers remain matte desaturated umber/slate (`#8A6247`, `#8C857A`). Saturation is rationed strictly to engineering teaching cues (force/hero trucks `#E07A2E`, water/drainage `#3E92CC`, signage `#1E6B45`) and subtle safety markers (`#E8B84B`).
- **Palette:**

| Role | Hex | Usage & Coverage |
| :--- | :--- | :--- |
| Primary Background / Sky | `#E9EFEF` | Soft morning cyclorama zenith blending to `#C9DCE8` horizon & `FogExp2(#DCE6EC, 0.0042)` |
| Shadow / Dark Anchor | `#2F3339` | Fresh asphalt wearing course, rubber tires, deep cutaway crevices (`#1E242B` ambient shadow) |
| Midtone / Structure | `#B9B5AC` | Structural concrete slabs, piers, box girders, NJ median; paired with plinth `#DED8CE` & aggregate `#8C857A` |
| Hero Subject | `#E07A2E` | Terracotta-orange hero container cab, load-dispersion stress cones, engineering callout ticks |
| Focal Accent / Light | `#3E92CC` | Cerulean rainwater sheets, gutter flow streams, prestress tendon tension glow (`#F2B138`), tol gantry `#1E6B45` |
| Typography / Caption | `#1E242B` | Clean architectural charcoal titles on bright frames; `#F7F5F0` soft-shadowed captions over asphalt |

## 4. Type & subtitles
- **Self-Hosted Fonts:** `Plus Jakarta Sans` (SemiBold 600 / Bold 700 for chapter & main titles; Medium 500 for clean cinema subtitles) + `JetBrains Mono` (Medium 500 for terse engineering metric callouts like `2.0% CROSS-SLOPE`, `45° LOAD CONE`) in `assets/fonts/`.
- **Medium-Native Treatment:** Unboxed cinema typography drawn on a crisp transparent 2D overlay canvas above WebGL2. Main opening/closing titles sit cleanly in open sky or margin negative space (`>= 6%` safe inset), entering with subtle vertical drift + opacity ease (`0.45s`) and holding cleanly (`>= 3.5s`). Subtitles sit centered at the lower safe band (`y = 88%` height) in `#F7F5F0` with crisp dark optical halo (`rgba(20,24,29,0.78)` soft shadow + subtle `1px` edge separation)—zero opaque pill boxes or browser bars. Diegetic technical callouts use ultra-thin `1px` architectural drafting leader lines (`18–24px` tick + 2–3 word label, max 1–2 per shot, never overlapping subtitles).

## 5. Motion quality
- **Cadence & Weight:** Smooth 24fps mechanical/architectural precision (`cubicBezier` ease-in-out for camera glides and cutaway explosions; critically damped spring `omega=14, zeta=0.78` for guardrail flex, girder lock-in, and wheel suspension recoil). Heavy concrete and soil masses decelerate deliberately into hard resting locks with zero floaty sine-bobbing.
- **Contrast Between Layers:**
  - *Vehicles & Moving Parts:* Continuous velocity with wheel spin strictly locked to arc travel (`angle = dist / wheelRadius`), subtle axle bounce over pavement joints.
  - *Cutaway & Structural Actuation:* Deliberate hydraulic/drafting lifts (`0.6–0.9s` eased reveal) separating layers cleanly along vertical guides before settling flush.
  - *Ambient Life:* Steady directional wind sway on miniature roadside grass/shrubs, subtle cloud-shadow drift or morning sun shimmer, continuous distant vehicle flow on secondary ramps.

## 6. Camera grammar
- **Lenses & Framing:** Motivated focal lengths scaled to diorama intimacy: `28mm` wide for full 3-level interchange sweeps, `35–42mm` natural architectural perspective for multi-lane traffic & barrier tracking, `50–68mm` compressed side-oblique for 4-layer cutaways and road-crown slope, `85–105mm` macro telephoto for finger expansion joints and wheel-gap compression. Maintain asymmetric rule-of-thirds balance and clean depth planes (foreground curb/marker → hero structural cut → background plinth/trees).
- **Movement Vocabulary:** Purposeful dolly tracks alongside moving vehicles, gentle crane-ups from pier base to hollow girder interior, locked macro compositions for mechanical impact beats (`S4` guardrail contact, `S6` joint clack), and one signature continuous crane-out arc (`S7`) revealing the complete multi-level interchange. Smooth easing on every camera move start/stop; zero unmotivated perpetual orbiting.

## 7. Sound palette
- **Foley & Material Texture:** Tactile miniature-meets-full-scale engineering acoustics: crisp asphalt tire roar + heavy diesel pass-by (CC0 highway recordings), dry granite/concrete sliding locks (`dsp.py` modal stone/concrete banks), metallic W-beam spring twang (`modal` steel modes), deep hydraulic prestress cable tension thrum (`plucked` + sub-harmonic sweep), crisp water patter & gutter trickle (CC0 rain + `swept_bp`), and signature rhythmic double-thud (`"duk-duk"`) expansion-joint tire slap (`modal` concrete bridge deck + low sub transient).
- **Space, Voice & Silence:** Natural, calm, authoritative Bahasa Indonesia documentary narration (`Charon`), dry-warm studio clarity. Stereo convolution `room()` scaled per shot (`size=0.22` open bright air → `size=0.58` hollow box girder / under-viaduct resonance). One deliberate `0.6s` breathing pause right before the signature interchange crane-out reveal.

## 8. Native moves
- **Architectural Layer Lift (Exploded Cutaway):** Front soil/asphalt edge drops cleanly away and the 4 pavement strata elevate smoothly along hidden vertical alignment guides, exposing internal dowels and aggregate without clipping, then seat back flush when traffic applies load.
- **Force-Cone Pulse (Volumetric Load Transfer):** As a heavy axle crosses a cutaway zone, a crisp translucent 45° stress frustum blooms downward from tire patch through asphalt → concrete → aggregate → subgrade, visually compressing micro-rings before fading as the axle exits.
- **Wet-Specular Transition (Surface Physics Shift):** Rain onset smoothly modulates asphalt `roughnessMap` floor and `clearcoat` from matte mineral (`0.84`) to glistening wet sheen (`0.22`) while instanced rain streaks and cerulean spline water streams activate down the 2% crown into the U-ditch.
- **Hollow Girder Section-Peel:** Camera glides directly up a bridge pier into an open-ended concrete box girder whose top-side corner peels smoothly back to reveal post-tensioned steel tendon ducts and tension waves.
- **Thermal Tooth Breathe:** Continuous sunlight color-temperature & intensity shift (`#FFF3E0` → `#FFE0B0`) drives subtle opposing expansion of bridge decks so interlocking steel fingers mesh tighter and open cleanly under passing wheels.

## 9. Pitfalls of this medium
- **Floating Diorama / Unanchored Ground** -> Anchor every road, pier, U-ditch, and tree to `layout.js` shared elevation functions (`groundY(x, z)`, `plinthTopY`, `deckYAt(s)`) seated on a full travertine plinth base with soft studio floor shadow catcher.
- **Z-Fighting on Road Markings, Lane Lines & Layers** -> Offset lane stripes, rumble strips, and rainwater sheets by `+0.008m` to `+0.014m` above asphalt surface (with `polygonOffsetFactor: -1`) and leave `0.004m` vertical separation tolerances on stacked closed layers.
- **Sliding / Skidding Tires** -> Compute wheel rotation directly from cumulative spline arc distance `s(t)` divided by tire outer radius (`wheel.rotation.z = -s / r`), never arbitrary time multipliers.
- **Flat Plastic Vehicles & Girder Boxes** -> Sculpt multi-part truck cabs (windshield bevel, grille, side mirrors, chassis rails, container corrugation, mudflaps), curved NJ barrier profiles, corrugated W-beams with spacer blocks, and hollow interior voids on box girders.
- **WebGL2 Shader/Context Crashes or Slowdowns on SwiftShader** -> Pre-allocate all geometries, canvas textures, scratch vectors, and `InstancedMesh` buffers at init; keep active draw calls `< 95`; toggle off-shot stage groups via `group.visible`; tune `GTAOPass` sample count conservatively (`samples: 8`) and check `samples: 4` compatibility gracefully.
- **Cluttered Infographic Cards Overriding Cinema** -> Forbid HTML/box UI cards; restrict Canvas 2D overlay strictly to clean subtitles, main/end titles, and max 1–2 minimalist `1px` architectural drafting callouts per shot.
