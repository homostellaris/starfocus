# Starfocus

## Tooling

- Runtime & bundler: **Bun** (`bun run build`, `bun run dev`, `bun run start`)
- Formatting: `bun run format` (`bun fmt src/ api/ scripts/`)
- Typecheck: `bun run typecheck` (`bun check`)
- Lint: `bun run lint` (`oxlint`, configured via `.oxlintrc.json`)
- Unit & component tests: `bun run unit` (`bun test` + HappyDOM + Testing Library)
- Integration E2E tests: `bun run integration` (Cypress Chromium)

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
