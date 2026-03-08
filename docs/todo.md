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
- [x] `T7` Query language upgrade
- [x] `T8` Profile operations
- [x] `T9` Story drag-and-drop ordering

## Quality and release readiness

- [x] `T10` Unit tests for parsing/censorship/selection utilities.
- [x] `T11` Snapshot tests for XHTML renderer outputs.
- [x] `T12` Integration tests for package structure.
- [x] `T13` Release regression checklist and routine.

## Refinement (P1/P2)

- [x] `T14` Cleanup/retention command
  - Added `EpubCleanupModal` and command to prune output folder.
- [x] `T15` Story hierarchy (Nested Parts/Acts)
  - Implemented recursive `StoryBookGroup` and hierarchical EPUB navigation.
- [x] `T16` Richer chapter-level metadata
  - Added scene headers and part titles to story entries.
- [ ] `T17` Theme fidelity (Phase 2)
  - [x] Improved timeline rendering (horizontal/numbered support).
  - [ ] Improve infobox and family tree rendering.
  - [ ] Enhance inline Markdown support within supported-node fields.
