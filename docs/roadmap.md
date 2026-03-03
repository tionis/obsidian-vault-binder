# Vault Binder Roadmap

Last updated: 2026-03-03

This roadmap tracks the path from current `0.0.1` toward a stable `1.0.0`.

## Product goals

1. Turn Obsidian vault content into high-quality EPUB3 books with embedded assets, interlinking, and reader compatibility.
2. Keep plugin behavior safe for Obsidian Sync usage (predictable artifacts, low risk, manageable storage).
3. Support two primary author workflows:
   - wiki/reference books (query-driven)
   - story books (curated chapter order)
4. Keep everything local-first, with optional future web publishing.

## Current baseline (implemented)

- Single-note EPUB export.
- Quick tag-query multi-note EPUB export.
- Wiki book profiles (saved configs, default profile, build commands).
- Story book profiles (ordered entries, title overrides, diagnostics, preview, build commands).
- Central Book manager page in main pane with async build progress.
- In-plugin Help page documenting behavior and parsing rules.
- Audience censorship via mapped callout blocks and comma-separated audience groups.
- Stable export filenames (`<book name>.epub`) with overwrite behavior.
- EPUB metadata fields for identifier/book ID/export timestamp/modified timestamp.
- Embedded image assets and unresolved-image reporting.
- Internal note link resolution (including encoded path variants) and compact backlinks section.
- Structured markdown fallback renderer (headings, lists, links, blockquotes, code, tables).
- Fancy A Story parser/renderer coverage for a broad subset of targeted features.

## Priorities

- `P0` = required for dependable daily use release.
- `P1` = high-value enhancements.
- `P2` = optional expansion.

## Phase 1: Export correctness and EPUB quality (`P0`)

Status: in progress

- [x] Integrate EPUBCheck in development workflow.
- [x] Move fallback rendering from plain text to structured XHTML.
- [x] Resolve internal links for fallback markdown and common link variants.
- [ ] Extend link resolution coverage in remaining supported-node text fields.
- [ ] Build asset coverage matrix (PNG/JPEG/GIF/SVG/WebP) and finalize unresolved media behavior.
- [ ] Add regression fixtures for tables, in-table images, and mixed callout/fallback chapters.

Exit criteria:

- Exported sample books pass EPUBCheck with no errors.
- Links/images/tables are predictably rendered across major e-readers.

## Phase 2: Theme parity and content fidelity (`P0`/`P1`)

Status: in progress

- [ ] Complete feature audit against `docs/feature-matrix.md` (implemented/partial/missing).
- [ ] Improve complex layout fidelity (timeline variants, infobox modes, family tree readability, movie script details).
- [ ] Formalize custom sheet rendering architecture (starting with autopsy sheet).

Exit criteria:

- All `P0` feature-matrix rows are fully implemented or explicitly documented as intentional limitations.

## Phase 3: Export management and sync safety (`P0`)

Status: in progress

- [x] Replace versioned outputs with stable overwrite-by-name exports.
- [x] Embed book IDs and export timestamps in metadata.
- [ ] Add optional collision policy (`overwrite` default, optional backup copy mode).
- [ ] Add explicit sync-safe defaults guidance and settings hints.
- [ ] Add optional cleanup/retention command for users who want vault artifact pruning.

Exit criteria:

- Users have clear, documented control over output overwrite/retention behavior.

## Phase 4: Query and management UX (`P1`)

Status: planned

- [ ] Upgrade query language beyond flat tag list (include/exclude tags, path filters, simple boolean groups).
- [ ] Add wiki selection preview/dry-run (matched files + order before export).
- [ ] Improve profile operations (import/export profile definitions, batch duplicate/delete).

Exit criteria:

- Complex campaign selections can be modeled and verified before writing output files.

## Phase 5: Story workflow evolution (`P1`)

Status: partially complete

- [x] Separate story profile model and export orchestration.
- [x] Story profile editor with ordering controls and diagnostics.
- [x] Chapter title override support and preview tooling.
- [x] Story profile export commands (selected/default).
- [ ] Add drag-and-drop ordering for story entries.
- [ ] Add optional nested parts/acts in story structure.
- [ ] Add richer chapter-level metadata controls (for example scene/part headers).

Exit criteria:

- Story anthology workflows are ergonomic for both short and long-form campaign fiction.

## Phase 6: Optional web publishing track (`P2`)

Status: discovery

- [ ] Define export format for web viewer (SQLite vs JSON bundle).
- [ ] Build static web reader prototype (S3-hostable).
- [ ] Add plugin command to produce web bundle.
- [ ] Document privacy/consent model for externally shared content.

Exit criteria:

- One-click generation of a static, shareable web artifact from selected book configs.

## Engineering quality plan

- [ ] Add unit tests for parser and selection/censorship utilities.
- [ ] Add snapshot/golden tests for XHTML render output.
- [ ] Add integration tests for multi-chapter package structure (`content.opf`, spine, nav).
- [ ] Add fixture vault for manual desktop/mobile QA.
- [ ] Add release regression checklist.

## Immediate next sprint (recommended)

Goal: harden exports for sustained campaign usage.

1. Complete feature-matrix audit and mark true implementation status.
2. Add asset coverage matrix + unresolved media policy docs.
3. Add sync-safe defaults section in README/help/settings.
4. Add targeted regression fixtures for links/tables/images.
5. Define and implement optional export backup mode.
6. Establish initial parser/renderer snapshot tests.

## Release checkpoints

- `0.1.0` (alpha): P0 export correctness and docs aligned.
- `0.2.0` (beta): fidelity improvements + initial automated tests.
- `0.3.0` (beta): advanced query/profile UX and story enhancements.
- `1.0.0` (stable): tested, documented, predictable export pipeline.

## Open decisions

- Prioritize strict theme fidelity vs semantic portability across EPUB readers.
- Keep story structure flat in v1 or introduce nested parts/acts now.
- For web publishing, optimize first for static simplicity or richer full-text/search features.
