# Procedural Visual Assets — Architecture, Rendering & Web APIs

StarFocus renders its starships, planets, starfield, orbital transitions, and Arcade flight mode **100% procedurally in TypeScript + Canvas 2D + CSS**, with zero external sprite sheets, `.obj`/`.glb` models, or 3D/animation libraries (no Three.js, WebGL, PixiJS, GSAP, or Framer Motion).

This document explains how the visual system works under the hood, why we chose a CPU software rasterizer + caching over WebGL, where `<canvas>` and browser Web APIs do the heavy lifting, and the real bugs we solved along the way.

---

## 1. System Architecture

```mermaid
flowchart LR
  subgraph State["State & Seeds"]
    T["5 Themes"]
    L["Ship Loadout"]
    M["PRNG & Easing"]
  end

  subgraph Render["Procedural Engines"]
    S["3D-to-Pixel Ships (8)"]
    P["Ray-Sphere Planets (6)"]
  end

  subgraph Surfaces["App Surfaces"]
    H["Home + Gutter Orbit"]
    LD["Loadout 360°"]
    A["Arcade Flight"]
  end

  T --> S
  L --> S
  M --> S
  T --> P
  M --> P
  S --> H
  S --> LD
  S --> A
  P --> H
  P --> LD
```

All surfaces read from the same theme palette (`src/components/theme/starPointsThemes.ts`), ship loadout store (`src/components/starship/customization.ts`), and deterministic math/seed utilities (`src/components/visuals/math.ts`), so every ship and planet stays visually consistent across `/home`, `/loadout`, and Arcade Mode.

---

## 2. How the 3D Starship Meshes Are Expressed

There is no external 3D engine or model format. Ships are assembled procedurally in TypeScript (`src/components/visuals/shipMeshes.ts`) and rasterized by a custom orthographic software engine (`src/components/visuals/rasteriser.ts`).

### Ship-Centric Coordinates (`Vector3D`)
Rather than abstract `x / y / z`, every 3D point uses readable ship axes:

```ts
export interface Vector3D {
  forward: number // + nose, - tail
  right: number   // + starboard, - port
  up: number      // + dorsal/top, - ventral/bottom
}
```

### Semantic Polygons (`MeshFace[]`)
An `IsometricMeshBuilder` collects an array of convex polygon faces (`MeshFace`). Each face carries:
- `vertices: Vector3D[]` in counter-clockwise winding order.
- `material: string` — a semantic key (e.g. `'pinkHull'`, `'violetArmor'`, `'cyanGlass'`, `'obsidianStealth'`) mapped later to the active theme's 12-step shading ramp.
- `partIdentifier: string` — identifies distinct parts (e.g. `'vanguard-prong-1'`) so the post-pass draws crisp 1px dark cosmic ink seams wherever one part overlaps another.
- Optional flags: `isDecal`, `isEmissive`, `skipOutline`, `highlightTopEdge`.

### Parametric Primitive Builders
Instead of typing raw triangles by hand, each of the 8 ship archetypes (`Vanguard Interceptor`, `The Explorer`, `The Smuggler`, `The Destroyer`, `The Miner`, `The Stealth Fighter`, `The Luxury Liner`, `The Support Frigate`) is built like procedural LEGO:

- **`addHexahedron(...)`** — an arbitrary 8-corner tapered block (sloped noses, fuselages, swept wings, tail fins) with optional per-face material overrides (`{ default, top, bottom, front, back, left, right }`).
- **`addMirroredHexahedron({ side: -1 | 1, ... })`** — builds symmetric port/starboard wings, prongs, and cowls in a `for (const side of [-1, 1])` loop, automatically negating `right` and reversing vertex winding so normals still point outward.
- **`addBox(...)`** — axis-aligned boxes for vents, cargo pods, and bridge decks.
- **`addCylinderAlongForward(...)`** — faceted cylinders for nacelles, engine bells, the Explorer's saucer, and the Miner's hull.
- **`addPolygon(...)` / `addBeveledSurfaceDecal(...)`** — arched canopies and flush surface stripes.

```ts
for (const side of [-1, 1] as const) {
  builder.addMirroredHexahedron({
    side,
    bottomBackInner: { forward: 0.1, right: 0.76, up: -0.48 },
    bottomBackOuter: { forward: 0.1, right: 1.8, up: -0.48 },
    bottomFrontOuter: { forward: 5.35, right: 1.0, up: -0.26 },
    bottomFrontInner: { forward: 5.35, right: 0.6, up: -0.26 },
    topBackInner: { forward: 0.2, right: 0.72, up: 0.52 },
    topBackOuter: { forward: 0.2, right: 1.72, up: 0.42 },
    topFrontOuter: { forward: 5.22, right: 0.92, up: -0.02 },
    topFrontInner: { forward: 5.22, right: 0.65, up: 0.04 },
    materials: { default: 'pinkHull', top: 'coralEdge', right: 'violetArmor' },
    partIdentifier: `vanguard-prong-${side}`,
  })
}
```

Each archetype builder returns a `PixelShipMeshBundle` (`{ builder, thrusters, muzzles }`) — 3D attachment anchors projected through the exact same orthographic camera so animated thruster flames and recoil stay locked to the nozzles at every angle.

---

## 3. CPU Software Rasterizer vs. WebGL (and Why We Chose CPU + Caching)

```mermaid
flowchart LR
  A["3D Low-Poly Mesh"] --> B["Ortho Project\n(Yaw / Pitch)"]
  B --> C["Z-Buffer +\nNormal Buffers"]
  C --> D["1px Ink Outline &\nRim Highlight"]
  D --> E["Theme Ramp +\nLRU Canvas Blit"]
```

Both a **CPU software rasterizer** and **WebGL** perform **rasterization**: converting 3D triangles into a 2D grid of colored pixels. The difference is *where* the math executes and *how many pixels* are shaded in parallel:

| | CPU Software Rasterizer (StarFocus) | WebGL / GPU (Three.js, Babylon.js) |
| :--- | :--- | :--- |
| **Runs on** | CPU (plain TypeScript `for` loops into typed arrays) | GPU (thousands of parallel cores running GLSL shaders) |
| **Mental model** | One fast artist painting a tiny miniature pixel by pixel | 2,000 parallel artists painting a full 4K wall simultaneously |
| **Best for** | Small cached sprites, strict pixel-art rules, headless tests | Full-screen real-time 3D worlds, dynamic lighting, high poly counts |
| **Canvas limit** | Effectively unlimited (Canvas 2D) | ~8–16 active WebGL contexts per page |
| **Complexity / size** | ~500 lines TS, `0 KB` dependencies | Verbose raw API or ~600 KB Three.js + shader/context-loss plumbing |

### How Our Hi-Bit Pixel Pass Works
1. **Orthographic projection** projects every vertex with zero perspective distortion so pixel edges stay crisp and parallel.
2. **Barycentric triangle fill + `Float32Array` Z-buffer** handles occlusion cleanly across all angles.
3. **Per-pixel surface normal & part-ID buffers** (`normalForward`, `normalRight`, `normalUp`, `partIndex`) let a simple 4-neighbor post-pass draw:
   - a **1px dark cosmic ink outline** along silhouettes and part overlaps, and
   - **1px interior creases & top-lit specular rims** wherever adjacent surface normals bend sharply.
   Doing this in WebGL would require multi-pass offscreen G-buffer render targets and post-processing shaders; in a CPU rasterizer it is ~40 lines of TypeScript.

### Why CPU + Caching Wins Here
We originally built the 3D rasterizer during the style studies to faithfully reproduce crisp isometric 16-bit pixel art procedurally. Once we added the **12-angle stop-frame gutter orbit**, **360° Loadout turntable**, and **Micro-Warp nose-down pitch**, having true 3D meshes meant rotating `yawDegrees`/`pitchDegrees` automatically generated every angle across all 8 ships (instead of hand-coding 96+ 2D sprites).

Because the angles are **quantized** and native sprite resolutions are tiny (`64×64` / `144×104`), each frame only rasterizes **once** (~1.5–2ms on CPU) and then gets blitted from cache at ~0ms with zero WebGL shader-compile stutter, zero context limits across `/loadout`'s 15+ simultaneous canvases, and minimal mobile battery draw.

*(Note: We also prototyped voxel slice stacking via `sprite-stacking.dev` for comparison and rejected it because stacked slices looked noisier and stair-stepped compared to our normal-buffered 3D meshes.)*

---

## 4. Where `<canvas>` and Browser APIs Do the Heavy Lifting

Our TypeScript acts as the **sprite painter and choreographer**; `<canvas>` (Canvas 2D) and the browser's **CSS GPU compositor** act as the **hardware projector**.

### How `<canvas>` Is Used Across Every Surface
A `Uint8ClampedArray` is just raw RGBA bytes in RAM — `<canvas>` is the bridge that turns it into a GPU-backed bitmap:

1. **Upload once (`putImageData`):** A newly rasterized `Uint8ClampedArray` is wrapped in `ImageData` and written once onto a cached offscreen `<canvas>`.
2. **Fast hardware blits (`drawImage`):** Visible `<canvas>` elements stamp from the cached offscreen bitmap with `ctx.imageSmoothingEnabled = false` and CSS `image-rendering: pixelated`.

| Surface | Element | How It Uses the Rasterizer |
| :--- | :--- | :--- |
| **Gutter planets** (`PlanetCanvas.tsx`) | `<canvas>` | Stamps 1 cached deterministic ray-sphere bitmap per todo. |
| **Gutter ship** (`StarshipCanvas.tsx` in `Journey.tsx`) | `<canvas>` | Swaps between **12 cached 3D-rasterized orbit angles** (plus nose-down pitch during Micro-Warp) so you see front, side, and back. |
| **Loadout 360° viewer** (`LoadoutStage.tsx`) | `<canvas>` (`288×208`) | Swaps between cached high-detail 3D turntable yaw frames as you swipe. |
| **Arcade Mode** (`SpaceArcadeCanvas.tsx`) | 1 full-screen `<canvas>` | Uses **one cached top-down rasterization** (3 tiny bitmaps for thruster flicker frames `0 / 1 / 2`) and lets Canvas 2D (`ctx.translate`, `ctx.rotate`, `ctx.drawImage`) spin it smoothly to any continuous heading at 60fps — **zero new 3D rasterizations while flying**. |
| **Starfield backdrop** (`StarfieldBackdrop.tsx`) | `<div>` (no canvas) | Two pre-generated SVG data-URI tiles shifted with CSS `background-position` at `0.35×` and `0.8×` parallax speeds. |

---

## 5. Lazy LRU Caching Explained

**LRU** stands for **Least Recently Used** — a fixed-capacity cache that evicts whichever entry hasn't been accessed for the longest time when full.

- **Why not unbounded?** `8 ships × 5 themes × 36 angles × 3 thruster frames` would grow memory endlessly as a user browses `/loadout`.
- **Why LRU instead of FIFO?** First-In, First-Out evicts the oldest *inserted* frame even if you're still actively orbiting with it. LRU keeps active ships/themes hot and drops old ones first.
- **How it works in ~10 lines** (`src/components/visuals/ships.ts`): JavaScript's `Map` preserves insertion order in `O(1)` time:
  - **Cache hit:** `delete(key)` then `set(key, value)` moves the entry to the back (most recently used).
  - **Cache miss when full:** `keys().next().value` gives the front entry (least recently used) to evict before inserting the new frame.
- **Lazy population & performance:** Frames are generated on demand, never pre-baked at startup. Cold `128×128` rasterization takes **~1.5–2ms** (well inside a `16.7ms` 60fps frame budget), and the gutter orbit steps every `340ms`, so cold misses on the first revolution are imperceptible and revolution #2+ is 100% cache hits. *(If ever needed on low-end devices, upcoming angles could be pre-warmed with `requestIdleCallback`.)*

---

## 6. Procedural Planets & Theme Engine

- **Deterministic Seeding (`visuals/math.ts`):** Hashing `todo.id + todo.title` feeds a **Mulberry32 PRNG** so the exact same todo always renders the exact same craters, continents, cloud bands, or ring tilt across sessions and devices.
- **Tier → Celestial Class & Ray-Sphere Shading (`visuals/planets.ts`):** Fibonacci Star Points map directly to distinct classes (`1` Asteroid, `2` Moon, `3` Terrestrial, `5` Ringed Gas Giant, `8` Solar Star with corona rays, `13` Black Hole with accretion disk). Inside radius `R`, solving $z = \sqrt{R^2 - x^2 - y^2}$ produces the sphere's 3D normal for top-left directional lighting, quantized into crisp pixel-art bands using a 4×4 Bayer matrix.
- **Coordinated Themes (`starPointsThemes.ts`):** All 5 themes (`Redshift Classic`, `Stellar OBAFGKM`, `Outrun Synthwave`, `Bioluminescent Abyss`, `Solar Forge`) define 6 Star-Point colors synced to `--star-points-*` CSS custom properties plus a vibrant `shipPalette` (`hullPrimary`, `hullSecondary`, `accentStripe`, `cockpitGlow`, `thrusterPlume`) that dynamically recolors all 10 ship material ramps.

---

## 7. Motion Choreography & Web Platform APIs

### Seamless Arcade Mode Transition
```mermaid
sequenceDiagram
  participant U as User
  participant H as Home Chrome
  participant J as Journey Gutter
  participant C as Arcade Canvas

  U->>H: Launch Arcade (Action Sheet / Double-Tap / G)
  H->>J: Measure starship rect & hide DOM ship
  H->>C: Mount full-screen (fixed inset-0)
  Note over H,C: Enter 420ms: Header slides up • FABs slide down • Todos fade out
  U->>C: Hold & drag anywhere to steer ship
  U->>C: Tap Exit / Esc / G
  H->>J: Re-measure live starship dock
  Note over H,C: Exit 380ms: Ship glides home • Chrome returns
  C->>J: Unmount & hand back to stop-frame orbit
```

### Web Platform APIs Used

| Web API | Where It's Used | Role |
| :--- | :--- | :--- |
| **Canvas 2D (`ImageData`, `drawImage`, `rotate`)** | `ships.ts`, `SpaceArcadeCanvas.tsx`, `StarshipCanvas.tsx`, `PlanetCanvas.tsx` | Uploads raw `Uint8ClampedArray` pixel buffers once and blits/rotates cached bitmaps at 60fps with `imageSmoothingEnabled = false`. |
| **`requestAnimationFrame` + `performance.now()`** | `Home.tsx`, `Journey.tsx`, `SpaceArcadeCanvas.tsx` | Vsync-locked animation loops with clamped delta-time (`<= 50ms`) so speed is identical on 60Hz/120Hz screens and safe after tab backgrounding. |
| **`ResizeObserver`** | `SpaceArcadeCanvas.tsx` | Keeps `<canvas width/height>` locked 1:1 with CSS dimensions so ships never stretch on portrait phones or window resizes. |
| **Pointer Events (`pointerId`, `setPointerCapture`, `touch-action: none`)** | `SpaceArcadeCanvas.tsx`, `LoadoutStage.tsx`, `useStarRoleSwipe.ts` | Unified mouse + touch input, ignoring secondary touches, disambiguating horizontal swipes from vertical scroll, and driving direct touch-to-steer flight (`stepShipTowardTarget`). |
| **`Element.getBoundingClientRect()`** | `Home.tsx`, `Journey.tsx` | Bridges DOM layout and Canvas pixels for exact 1:1 Arcade launch/docking and aligning gutter planets & Micro-Warp beams with dynamic todo rows. |
| **Page Visibility API (`document.hidden` / `visibilitychange`)** | `Journey.tsx`, `SpaceArcadeCanvas.tsx` | Pauses orbit intervals and clears held movement keys when backgrounded to save battery and avoid stuck inputs. |
| **CSS Custom Properties (`--star-1`..`--star-13`)** | `starPointsThemes.ts` | Live global theme updates without forcing heavy React re-renders. |
| **SVG Data URIs + `background-position`** | `StarfieldBackdrop.tsx` | Zero-canvas-cost tiled starfield with monotonic two-layer swipe parallax. |
| **Dexie Cloud (`db.loadout`) + `localStorage` + `CustomEvent`** | `db.ts`, `customization.ts`, `starPointsThemes.ts` | Syncs `{ shipId, themeId }` across devices in a share-ready Dexie Cloud table while `localStorage` acts as a zero-flash synchronous boot cache. |
| **CSS Scroll Snap (`snap-x snap-mandatory`)** | `Loadout.tsx` | Native momentum horizontal carousel with `first:ml-auto last:mr-auto` centering and a fixed `112px` container for 0px tab layout shift. |

---

## 8. Key Engineering Pitfalls & Lessons Learned

1. **IEEE-754 Float Drift in Stop-Frame Stepping:** Repeatedly adding `0.34` caused `(7 * 0.34) / 0.34 === 6.999999999999999`, making `Math.floor(...)` repeat frame `6` twice per revolution. Fixed by adding a `1e-6` epsilon in `orbitalMechanics.ts` and wrapping elapsed time modulo the 12-step cycle (`4.08s`).
2. **React `useEffect` Dependency Traps Killing `rAF` Loops:**
   - Including an unstable hook callback (`presentTodoActionSheet`) in an animation effect reset `startedAt = performance.now()` every frame, freezing Arcade Mode in `'entering'`.
   - Including `todoPositions` in the Micro-Warp trigger effect ran `cancelAnimationFrame` when DOM measurements updated 1 microtask later.
   - **Rule of thumb:** Store mutable callbacks and latest measurements in refs synced by small dedicated effects, and key animation effects strictly on lifecycle state.
3. **Ionic `<IonContent>` Shadow DOM Clipping:** Mounting the Arcade canvas inside `<IonContent>` clipped the ship below `<IonHeader>` (`top: 56px`) even after sliding the header up. Lifting the `fixed inset-0 z-30` stage directly into `<IonPage>` enabled true edge-to-edge flight.
4. **Zero-Ghosting DOM ↔ Canvas Handoff:** Hiding only DOM `#starship` (`hideStarship={isArcadeMode}`) on frame 0 while `#home-productivity-overlay` fades out prevents a double-image ghost in the gutter. Re-measuring `#starship` live on exit (and clamping on launch when scrolled off-screen) keeps docking accurate across scroll and orientation changes.
5. **Reversible Mid-Flight Transitions:** Exiting Arcade Mode while still in `'entering'` starts the exit glide from `1 - progress` so the Header, FABs, and todo list smoothly reverse from their live positions instead of snapping.

---

## 9. Codebase Map

- **Procedural Visuals (`src/components/visuals/`):**
  - `math.ts` (+ `math.test.ts`) — PRNG, FBM noise, easing, angle math, RGB ramps
  - `rasteriser.ts` — 3D orthographic camera, `IsometricMeshBuilder`, Z-buffer, normal-edge 1px ink pass
  - `shipMeshes.ts` — the 8 parametric 3D starship meshes
  - `ships.ts` (+ `ships.test.ts`) — ship catalog, theme ramps, pixel renderer, LRU bitmap cache
  - `StarshipCanvas.tsx` — thin `<canvas>` React component (component-only export for clean HMR)
  - `planets.ts` (+ `planets.test.ts`) — planet spec, ray-sphere + Bayer painter, bitmap cache
  - `PlanetCanvas.tsx` — thin `<canvas>` React component (component-only export for clean HMR)
  - `StarfieldBackdrop.tsx` — two-layer SVG tile parallax backdrop
- **Starship Gutter & Loadout (`src/components/starship/`):**
  - `motion.ts` (+ `motion.test.ts`) — 12-angle stop-frame orbit, Retro Micro-Warp, and turntable yaw math
  - `customization.ts` (+ `customization.test.ts`) — Dexie Cloud `db.loadout` sync (`useLoadoutSync`), `localStorage` boot cache, & Loadout tab helpers
  - `Journey.tsx` (+ `.component.test.tsx`, `.test.tsx`) — 56px gutter, orbit loop, and Micro-Warp
  - `Trajectory.tsx` (+ `.test.tsx`) — vertical trajectory spine
  - `LoadoutStage.tsx` (+ `.test.tsx`) — 360° swipeable turntable for `/loadout`
  - `useStarshipActionSheet.tsx` (+ `StarshipActionSheet.test.tsx`) — action sheet & rich header
- **Arcade Mode (`src/components/arcade/`):**
  - `transition.ts` (+ `.test.ts`) — 4-phase chrome slide & ship dock handoff math
  - `physics.ts` (+ `.test.ts`) — touch-to-steer, keyboard physics, and particle ring pool
  - `SpaceArcadeCanvas.tsx` — full-screen transparent flight canvas
- **Themes, Data Model & Pages:**
  - `src/components/db.ts` — `Loadout` table (`version(12)`, `&id, updatedAt`, UUID keys for offline-first creation and collision-free future squadron sharing)
  - `src/components/theme/starPointsThemes.ts` (+ `.test.ts`) — themes, CSS variable syncing, and `RETIRED_THEME_ALIASES` fallback resolution
  - `src/components/visuals/ships.ts` — ship catalog and `RETIRED_SHIP_ALIASES` fallback resolution
  - `src/components/pages/Home.tsx`, `Loadout.tsx` (+ `.test.ts`), `DevTransitions.tsx`

---

## 10. Data Model, Persistence & Catalog Evolution

- **Planets are never stored:** Derived deterministically from `(todo.id, todo.starPoints, activeThemeId)`.
- **Synced `db.loadout` table (`version(12)`):** Stores `{ id, shipId, themeId, updatedAt }` with client-generated `ldt_<uuid>` keys (`&id, updatedAt`). Separate from private `db.settings` so loadouts sync across devices via Dexie Cloud today and can be shared into future squadron realms without key collisions or exposing private settings.
- **Zero-flash boot cache:** `localStorage` caches the latest `shipId` and `themeId` synchronously for first paint; `useLoadoutSync()` in `App.tsx` hydrates updates from `db.loadout` via `useLiveQuery` (filtered to the current user's own rows, picking newest `updatedAt`) and never auto-creates a default row on mount so remote syncs win cleanly on new devices.
- **Updating or removing ships & themes:** Only string IDs are stored in Dexie, so mesh or color edits take effect automatically on deploy. To remove a ship or theme later, delete it from the active catalog and optionally map its old ID in `RETIRED_SHIP_ALIASES` (`visuals/ships.ts`) or `RETIRED_THEME_ALIASES` (`theme/starPointsThemes.ts`); resolution always follows **active catalog → alias map → default**.
