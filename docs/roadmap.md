# Vault Binder Roadmap

Last updated: 2026-03-03

This document is the working plan for `vault-binder` from current `0.0.1` to an initial stable release.

## Product goals

1. Turn Obsidian vault content into high-quality EPUB3 books with embedded assets, interlinking, and good reader compatibility.
2. Keep the plugin safe for Obsidian Sync usage: predictable artifacts, low corruption risk, and controllable storage growth.
3. Support campaign/wiki authoring workflows (query-based books, reusable profiles, repeatable exports, change tracking).
4. Provide a path to optional web publishing (offline-first where possible).

## Book types (planned model)

- `wiki` book type:
  - Query-driven note selection (tags/filters), mostly automatic chapter set.
  - Best for campaign lorebooks and reference manuals.
- `story` book type:
  - Curated table-of-contents with explicit chapter order.
  - Supports:
    - single-note stories
    - multi-note stories (chapter groups)
    - mixed books (short stories + longer multi-chapter works)

Implementation principle:

- Keep one shared EPUB compiler/export engine.
- Add separate profile schemas and UX for `wiki` and `story` orchestration.

## Current baseline (already implemented)

- Single-note EPUB export.
- Query-based multi-note EPUB export.
- Reusable export profiles with default profile command.
- Story book profiles with explicit ordered entries and export commands.
- Dedicated in-app book manager for wiki and story profile maintenance.
- Dedicated in-app help page documenting parsing and export behavior.
- Export version increments per note/query/profile key.
- Embedded image assets for supported nodes.
- Chapter sorting (path/title/modified).
- Output folders for profile and tag-query exports.
- Fancy A Story parser + EPUB XHTML renderer for a broad feature subset.
- Plain-markdown fallback chapter renderer when no supported nodes are found.
- Internal chapter link resolution for supported linked nodes (for example linked masonry items).
- Default EPUB metadata fields: language and creator.

## Priorities

- `P0` = required for dependable “daily use” release.
- `P1` = high-value improvements after P0.
- `P2` = advanced/optional expansion.

## Phase plan

## Phase 1: Export correctness and EPUB quality (`P0`)

Status: in progress

- [x] Integrate EPUBCheck in development workflow.
  - Add an npm script for local validation of produced EPUB files.
  - Add “known warnings” policy to avoid noisy false positives.
  - Exit criteria: exported sample books pass EPUBCheck with no errors.
- [ ] Improve markdown fallback renderer from plain text to structured XHTML.
  - Render headings, paragraphs, lists, links, blockquotes, code blocks, and tables.
  - Keep renderer deterministic and mobile-safe.
  - Exit criteria: non-Fancy notes are readable without raw markdown noise.
- [ ] Expand internal link resolution beyond current supported-linked nodes.
  - Resolve wikilinks in fallback markdown renderer.
  - Resolve links in supported-node text fields where applicable.
  - Exit criteria: most intra-book note links open correct chapters.
- [ ] Build asset coverage matrix and close high-impact gaps.
  - Verify PNG/JPEG/GIF/SVG/WebP flows.
  - Define behavior for unresolved assets and unsupported media.
  - Exit criteria: image behavior is predictable and documented.

## Phase 2: Theme parity and content fidelity (`P0`/`P1`)

Status: in progress

- [ ] Complete Fancy A Story feature parity against `docs/feature-matrix.md`.
  - Track each row as implemented/partial/missing.
  - Add rendering fixtures for each canonical node.
  - Exit criteria: all `P0` rows are fully implemented.
- [ ] Improve CSS/layout fidelity for complex blocks.
  - Timeline variants, infobox layout modes, family tree readability, script formatting.
  - Exit criteria: rendered output is consistently usable across common EPUB readers.
- [ ] Formalize custom sheet support (starting with autopsy report).
  - Create extensible template structure for future sheet types.
  - Exit criteria: custom-sheet parser and renderer are isolated and testable.

## Phase 3: Export management and sync safety (`P0`)

Status: started

- [ ] Add change-aware versioning mode.
  - Compute content fingerprint for exported set.
  - Increment version only when output-relevant content changes.
  - Exit criteria: repeat exports without changes do not bump version.
- [ ] Add artifact management controls.
  - Retention limit (for example keep last N exports per key).
  - Optional cleanup command.
  - Exit criteria: users can cap storage growth explicitly.
- [ ] Add explicit sync-safe defaults and docs.
  - Recommend output folders and optional exclusion patterns.
  - Exit criteria: “safe defaults” section documented in README and settings hints.

## Phase 4: Query UX and planning UX (`P1`)

Status: planned

- [ ] Upgrade query language beyond flat tag lists.
  - Include/exclude tags, optional path filters, and simple boolean groups.
  - Exit criteria: users can model campaign-specific books without manual curation.
- [ ] Improve profile management UX.
  - Add profile modal with duplication/import/export actions.
  - Exit criteria: large profile sets remain manageable.
- [ ] Add “dry run / preview selection” command.
  - Show matched notes, sort order, and expected chapter count before export.
  - Exit criteria: users can validate a book definition before writing files.

## Phase 5: Story book type (`P1`)

Status: planned

- [ ] Add `story` profile schema separate from query profiles.
  - Include explicit ordered entries.
  - Entry kinds:
    - single note
    - story group (ordered list of notes/chapters)
  - Exit criteria: `story` and `wiki` profiles are distinct but use the same EPUB engine.
- [ ] Add story profile editor UX.
  - Create/edit/reorder story entries.
  - Support drag/drop or move up/down.
  - Exit criteria: users can define a full story anthology without tag-query hacks.
- [ ] Add chapter title controls for story entries.
  - Optional override title per chapter/entry.
  - Optional part/section heading support.
  - Exit criteria: generated ToC matches intentional narrative structure.
- [ ] Add story export commands.
  - Export selected story profile.
  - Export default story profile.
  - Exit criteria: story export is parity with existing profile export ergonomics.
- [ ] Add validation + preview for story profiles.
  - Detect missing notes, duplicate entries, empty groups.
  - Provide pre-export chapter list preview.
  - Exit criteria: invalid profile state is visible before export.

## Phase 6: Optional web publishing track (`P2`)

Status: discovery

- [ ] Define export format for web viewer (SQLite vs JSON bundle).
- [ ] Build static web reader prototype (S3-hostable).
- [ ] Add plugin command to produce web bundle.
- [ ] Document privacy and consent model for sharing content externally.
- Exit criteria: one-click generation of a static, shareable campaign wiki artifact.

## Engineering quality plan

- [ ] Add unit tests for parser and node extraction.
- [ ] Add snapshot/golden tests for XHTML output per node type.
- [ ] Add integration tests for multi-chapter export manifests/spine/nav.
- [ ] Add fixture vault for manual QA (desktop + mobile).
- [ ] Add regression checklist for each release.

## Immediate next sprint (recommended)

Goal: make exports production-safe for early campaign use.

1. EPUBCheck integration and baseline validation fixtures.
2. Structured markdown fallback renderer (replace plain `<pre>` fallback).
3. Broader internal link resolution in fallback and common supported nodes.
4. Content-hash-based versioning mode (optional setting).
5. Documentation pass: sync-safe usage + export folder strategy.
6. Story book profile schema draft and migration plan.

## Release checkpoints

- `0.1.0` (alpha): P0 correctness complete, manual QA stable, initial docs complete.
- `0.2.0` (beta): theme fidelity improvements + core test harness.
- `0.3.0` (beta): advanced query UX + story book type foundation.
- `1.0.0` (stable): tested export pipeline, predictable behavior, documented constraints.

## Open decisions

- Should the default behavior prioritize strict theme fidelity or semantic portability across EPUB readers?
- Should version keys be path-based only, or include profile definition hash to avoid accidental collisions?
- Should story profiles allow nested parts/acts, or remain a flat ordered chapter list in v1?
- For web publishing, should we optimize first for static hosting simplicity or for richer full-text/search features?
