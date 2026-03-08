# Vault Binder TODO

Last updated: 2026-03-08

This file is the short execution list derived from `docs/roadmap.md`.

## Now (P0 hardening)

- [x] `T1` Feature matrix audit pass
- [x] `T2` Asset coverage matrix
- [x] `T3` Sync-safe guidance
- [x] `T4` Regression fixtures
- [x] `T5` Export collision policy option (de-scoped)

## Next (P1 UX)

- [x] `T6` Wiki dry-run view
  - Added "Preview selection" button to Book Manager for all profile types.
  - Generic `ProfilePreviewModal` for dry-run inspection of matched chapters.
- [x] `T7` Query language upgrade
  - Added include/exclude tags (`#tag`, `-#tag`) and path filters (`path:folder`, `-path:folder`).
  - Updated `parseTagQuery` and `noteMatchesTagQuery` to handle new logic.
- [x] `T8` Profile operations
  - Added "Export to clipboard" (YAML) on profile cards.
  - Added "Import from clipboard" (YAML) in Book Manager toolbars.
  - Added "Duplicate all" and "Delete all" (batch actions) to toolbars.
- [x] `T9` Story drag-and-drop ordering
  - Replaced/augmented up/down controls with native HTML5 drag-and-drop handles on story entry cards.

## Quality and release readiness

- [x] `T10` Unit tests for parsing/censorship/selection utilities.
  - Added `scripts/unit-tests.mjs` and `npm test` script.
  - Verified tag query parsing and audience censorship logic.
- [x] `T11` Snapshot tests for XHTML renderer outputs.
  - Added `scripts/snapshot-tests.mjs` and integrated with `npm test`.
  - Snapshots stored in `docs/fixtures/snapshots`.
- [x] `T12` Integration tests for package structure (`content.opf`, spine, nav).
  - Added `scripts/integration-tests.mjs` (runs `build:fixtures` + `validate:epub --strict`).
  - Integrated with `npm test`.
- [x] `T13` Release regression checklist and routine.
  - Documented in `docs/releasing.md`.
