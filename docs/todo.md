# Vault Binder TODO

Last updated: 2026-03-03

This file is the short execution list derived from `docs/roadmap.md`.

## Now (P0 hardening)

- [x] `T1` Feature matrix audit pass
  - Review every row in `docs/feature-matrix.md`.
  - Mark each as implemented/partial/missing against current code.
  - Add missing-gap notes with target files.
- [x] `T2` Asset coverage matrix
  - Add explicit behavior table for PNG/JPEG/GIF/SVG/WebP.
  - Verify unresolved/unsupported media fallback behavior.
  - Document results in README + developer guide.
- [x] `T3` Sync-safe guidance
  - Add a sync-safe section in README and in-plugin Help.
  - Include output folder strategy and overwrite implications.
  - Add settings-copy hints for safe defaults.
- [x] `T4` Regression fixtures
  - Add fixture notes for encoded links, tables with images, nested callouts, and mixed fallback/supported-node chapters.
  - Run EPUBCheck against produced fixtures and store expected outcomes.
- [x] `T5` Export collision policy option (de-scoped)
  - Decision: keep overwrite-only behavior.
  - No backup/keep-copy mode is planned right now.

## Next (P1 UX)

- [ ] `T6` Wiki dry-run view
  - Preview matched notes + ordering without writing EPUB.
- [ ] `T7` Query language upgrade
  - Add include/exclude tags and simple path filters.
- [ ] `T8` Profile operations
  - Add import/export for profile configs.
  - Add batch duplicate/delete for manager workflows.
- [ ] `T9` Story drag-and-drop ordering
  - Replace or augment up/down controls with drag handles.

## Quality and release readiness

- [ ] `T10` Unit tests for parsing/censorship/selection utilities.
- [ ] `T11` Snapshot tests for XHTML renderer outputs.
- [ ] `T12` Integration tests for package structure (`content.opf`, spine, nav).
- [ ] `T13` Release regression checklist and routine.
