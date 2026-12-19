# Starfocus

## Tooling

- Runtime & bundler: **Bun** (`bun run build`, `bun run dev`, `bun run start`)
- Formatting: `bun run format` (`bun fmt src/ api/ scripts/`)
- Typecheck: `bun run typecheck` (`bun check`)
- Lint: `bun run lint` (`oxlint`, configured via `.oxlintrc.json`)
- Unit & component tests: `bun run unit` (`bun test` + HappyDOM + Testing Library)
- Integration E2E tests: `bun run integration` (Cypress Chromium)

## Module Organization, Naming & HMR

- **Functional map matching calling hierarchy:** Organize `src/` so a diff of file paths reads like a high-signal map of user-facing features:
  - `src/site/` — public/prerendered pages (`Landing`, `Privacy`, `AccountDelete`, `OpenGraph`, `Nav`). Keep free of Ionic and Dexie.
  - `src/docs/` — public MDX docs (build-time registry) and `Callout.tsx`.
  - `src/mood/` — SSR-safe mood components shared by both `src/site/` and `src/app/`.
  - `src/app/` — lazy-loaded Ionic app shell organized by user feature (`home/`, `home/journey/`, `loadout/`, `renderer/`, `arcade/`, `theme/`, `todos/`, `starRoles/`, `search/`, `settings/`, `export/`, `notes/obsidian/`, `constellation/`, `duplicates/`, `auth/`, `dev/`, and genuinely cross-feature `shared/`).
  - Do not reintroduce catch-all `components/` or `pages/` folders.
- **Prefer fewer, concept-named modules:** Only split code into a new module when it needs to be shared by more than one other module (inline single-consumer helpers privately instead). The only exception is separating large pure data definitions (like `renderer/shipMeshes.ts`) or build-stripped modules (`dev/seedDevData.ts`) from rendering logic.
- **File naming rules:**
  - Never use `index.ts` or `index.tsx` for real modules or barrel re-exports — keep direct imports so calling hierarchy stays obvious.
  - Use `PascalCase.tsx` for React UI and `camelCase.ts` for pure logic/state, named after the main export/concept.
  - Drop redundant parent folder prefixes inside filenames (e.g. `todos/ActionSheet.tsx`, `todos/Chip.tsx`, `starRoles/Icon.tsx`).
- **Keep `.tsx` files as clean React Fast Refresh boundaries** (enforced by `react/only-export-components` in `.oxlintrc.json`): export only React components from `.tsx` files. Put shared pure functions, constants, hooks, and React contexts in `.ts` files so Bun HMR preserves component state instead of falling back to full page reloads.

## Architecture & Routing

- **Procedural visual assets:** Read `docs/procedural-visual-assets.md` before modifying ships, planets, starfield, or arcade visuals. Ships and planets use a zero-dependency CPU 3D/ray-sphere rasteriser with LRU-cached `<canvas>` bitmaps — do not introduce WebGL/Three.js without explicit discussion.
- **Top-level SPA routes:** Register every new top-level route in **both** `src/app/App.tsx` (inside `<Switch>`) and `scripts/dev.ts` (`routes`), otherwise direct reloads return 404 in Bun dev mode.

## Dexie Cloud & Persistence

- **Use `&id` + client UUIDs for offline-first synced tables:** Dexie Cloud rejects `@id` inserts while `db.initiallySynced === false` (`DataError: Evaluating the object store's key path did not yield a value`). Use `&id` with globally unique client IDs (e.g. `ldt_<uuid>`) so writes work offline immediately, sync with `owner`/`realmId`, and never collide in shared realms.
- **Keep shareable state out of `db.settings`:** Reserve `db.settings` for private app config. Put public/shareable user state (such as `db.loadout`) in its own table, and never auto-insert a default row on mount when a synced table is empty (otherwise a fresh device's `updatedAt` can clobber remote synced data).
- **Store IDs, not asset snapshots:** Persist only stable string IDs (`shipId`, `themeId`) and resolve them via active catalog → retirement alias map (`RETIRED_SHIP_ALIASES` / `RETIRED_THEME_ALIASES`) → default so assets can be updated or removed without DB migrations.

## Testing Strategy

### Test Pyramid (Push Down to Bun + HappyDOM)
- Default to `bun test` (`.test.ts` / `.test.tsx` with HappyDOM + Testing Library) for pure logic, state transitions, Dexie transaction logic, API handlers, and component rendering/states.
- Reserve Cypress E2E (`cypress/e2e/`) strictly for real browser integration paths HappyDOM cannot verify: Ionic overlays/sheet breakpoints/gestures, live Dexie IndexedDB wiring, real CSS media queries / `getBoundingClientRect()` layout, and routing.
- Cover each integration path **once** in Cypress; test permutations, edge cases, and sad/bad paths in `bun test`.

### Cypress Rules
- **No `cy.wait(ms)`**: Always use Cypress auto-retrying assertions (`should('have.attr', ...)`, `should('not.exist')`, `should('be.visible')`) or return Ionic's native Promises (`menu.close()`, `modal.setCurrentBreakpoint(...)`, `popover.dismiss()`).
- **No `cy.screenshot()`** in committed E2E specs.
- **No redundant `cy.visit()`** in nested `beforeEach` blocks; visit the target route directly unless testing navigation itself.
- Mirror app routes under `cypress/e2e/` (e.g. `/duplicates` → `cypress/e2e/duplicates.cy.ts`) and include `export {}` if a spec has no imports so file-local helpers stay module-scoped.
