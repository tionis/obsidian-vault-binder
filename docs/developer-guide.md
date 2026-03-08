# Vault Binder Developer Guide

Last updated: 2026-03-08

This guide is the canonical developer reference for current plugin behavior. Keep it aligned with code and the in-plugin help view.

## Architecture at a glance

- Entry point: `src/main.ts`
- Commands registry: `src/commands/index.ts`
- Main UI views:
  - `src/ui/BookManagerView.ts` (`vault-binder-book-manager`)
  - `src/ui/PluginHelpView.ts` (`vault-binder-help`)
- Settings model and normalization: `src/settings.ts`
- Managed config note persistence: `src/bookConfigNotes.ts`
- Export pipeline:
  - Chapter selection + link/image/backlink handling: `src/epub/tagQuerySelection.ts`
  - Story entry resolution/parsing: `src/epub/storyBookProfile.ts`
  - EPUB assembly: `src/epub/buildEpubBook.ts`, `src/epub/buildSingleChapterEpub.ts`
  - Identifier metadata helper: `src/epub/bookIdentifiers.ts`
- Audience handling:
  - Audience normalization: `src/audience.ts`
  - Audience callout filtering: `src/epub/audienceCensorship.ts`

## User-facing behavior contracts

## Commands and views

- `Open book manager` opens the main-pane manager view.
- `Open vault binder help` opens the main-pane help view.
- Export commands run async and report progress through the Book manager progress panel when triggered there.

## Book configuration

- All exports write to one global output folder (`bookOutputFolder`).
- Wiki and story profile definitions are persisted as managed Markdown notes in `bookConfigFolder`.
- Settings and profile defaults are normalized through `ensureExportProfiles`.

## Sync-safe defaults and guidance

- Recommended defaults:
  - `bookOutputFolder`: `vault-binder/exports`
  - `bookConfigFolder`: `vault-binder/book-configs`
- Output files are intentionally stable and overwrite by book name to keep sync diffs predictable.
- Help and settings copy instruct users to keep output/config folders dedicated to vault-binder artifacts.
- If users do not need EPUB binaries synced, they can exclude the output folder in their Sync setup.

## Output and metadata

- Exports always write to stable file names in the global output folder.
- File names are derived from book name (or active note name) and overwrite existing files.
- EPUB metadata includes:
  - publication identifier (`dc:identifier`) derived from book ID
  - book config ID (`dc:identifier`) when available
  - export timestamp (`dc:date`)
  - modified timestamp (`dcterms:modified`)

## Parsing and resolution contracts

## Tag query parsing (`parseTagQuery`)

Source: `src/epub/tagQuerySelection.ts`

- Split query by whitespace tokens.
- Support include tags (`#tag`), exclude tags (`-#tag`), include paths (`path:folder`), and exclude paths (`-path:folder`).
- Normalize tag tokens to lowercase `#tag` format.
- Remove duplicates.
- Matching uses metadata cache tags + frontmatter tags.
- Hierarchical parents are auto-added for note tags (`#a/b/c` matches `#a` and `#a/b`).
- `requireAllTags` decides `every()` vs `some()` matching for **inclusion tags** only. Exclusions and path filters are always mandatory.

## Story note path parsing (`resolveStoryBookSelection`)

Source: `src/epub/storyBookProfile.ts`

- Supports recursive hierarchy of **Groups** (Parts/Acts) and **Notes**.
- Note paths split by newline or comma.
- Supported forms:
  - `path/to/note.md`
  - `path/to/note`
  - `[[path/to/note]]`
  - `[[path/to/note|Chapter title]]`
  - `path/to/note.md => Chapter title`
- Supports optional **Metadata Overrides**: `partTitle` and `sceneHeader` prepended to chapter content.
- Aliases (`|...`) and subpaths (`#...`) are stripped for resolution.
- Leading slash is stripped.
- Duplicate resolved notes are ignored (first wins).
- Missing paths are surfaced in diagnostics and notices.

## Audience censorship parsing

Source: `src/epub/audienceCensorship.ts`

- Applies before Fancy A Story node parsing and markdown fallback rendering.
- `audience` fields are comma-separated group lists; normalized by `normalizeAudienceList`.
- Callout mappings are stored in settings field `audienceCalloutGroupMap` and edited through Book manager UI as `callout=group-list` rows.
- Only top-level mapped callout blocks are audience-filtered.
- A mapped callout block is included if mapped groups intersect selected audience groups.
- Included mapped callout blocks are unwrapped into plain markdown content.
- Excluded mapped callout blocks are removed.
- Unmapped callouts are preserved unchanged.
- If mapping is empty, censorship is skipped.

## Link and image resolution

Source: `src/epub/tagQuerySelection.ts`

- External links (`http`, `https`, `mailto`, `tel`) are preserved.
- Internal links are normalized for aliases, fragments, and leading slash.
- Resolver tries decoded variants, plus-to-space normalization, and double-decoding.
- Internal link href is emitted only if target note is included in chapter set.
- Image refs are resolved against collected assets with normalization; unresolved refs fall back to text marker and count metric.
- Supported-node XHTML rendering resolves inline markdown links and wikilinks in text/table fields through the same chapter-link resolver.

## Asset coverage and fallback policy

Source: `src/epub/imageAssets.ts`, `src/epub/xhtml/renderSupportedNodes.ts`, `src/epub/xhtml/renderPlainMarkdownFallback.ts`

- Primary covered image formats: PNG, JPEG, GIF, SVG, WebP.
- Additional best-effort formats currently accepted by collector: APNG, AVIF, BMP, TIFF.
- Unresolved image refs (missing file or unsupported extension):
  - are not added to EPUB manifest/assets,
  - increment unresolved diagnostics,
  - render as readable fallback text markers rather than broken image tags.
- Full matrix and behavior table: `docs/asset-coverage.md`.

## Rendering mode selection

- Supported Fancy A Story nodes are rendered through `renderSupportedNodesAsXhtml`.
- Notes without supported nodes use `renderPlainMarkdownFallbackAsXhtml`.
- Backlinks summary is appended to chapter body when inbound links from included chapters exist.
- Timeline rendering now supports horizontal/numbered layouts and honors root/entry metadata for `skip`, `no-icon`, and `no-fancy`.

## Automated tests

- Unit tests: `scripts/unit-tests.mjs` (Parsing and utility logic).
- Snapshot tests: `scripts/snapshot-tests.mjs` (XHTML rendering consistency).
- Integration tests: `scripts/integration-tests.mjs` (Full fixture build + `epubchecker` validation).

Run all tests:
```bash
npm test
```

## Regression fixtures

- Fixture notes live in `docs/fixtures/notes/`.
- Fixture EPUB generator script: `scripts/build-regression-fixtures.mjs`.
- Workflow and expected validation output:
  - `docs/fixtures/README.md`
  - `docs/fixtures/epubcheck-results.md`

## Documentation sync checklist (required)

For any user-visible behavior change (commands, UI, parsing, settings, export behavior), update all of:

1. In-plugin help content: `src/ui/PluginHelpView.ts`
2. User-facing README: `README.md`
3. Developer reference: `docs/developer-guide.md`
4. Planning docs when scope/roadmap changes: `docs/roadmap.md`

Do not merge/commit behavior changes without these documentation updates.

## QA checklist for changes

1. `npm run lint`
2. `npm test`
3. Manual smoke in Obsidian:
  - Open Book manager and Help views
  - Run at least one wiki export and one story export
  - Verify story hierarchy and metadata overrides
  - Verify config note persistence
  - Verify mapped audience callouts on one sample note
  - Run "Cleanup exports" and verify trash behavior
