# Vault Binder Developer Guide

Last updated: 2026-03-03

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
  - Versioning: `src/epub/exportVersioning.ts`
- Audience handling:
  - Audience normalization: `src/audience.ts`
  - Audience directive filtering: `src/epub/audienceCensorship.ts`

## User-facing behavior contracts

## Commands and views

- `Open book manager` opens the main-pane manager view.
- `Open vault binder help` opens the main-pane help view.
- Export commands run async and report progress through the Book manager progress panel when triggered there.

## Book configuration

- All exports write to one global output folder (`bookOutputFolder`).
- Wiki and story profile definitions are persisted as managed Markdown notes in `bookConfigFolder`.
- Settings and profile defaults are normalized through `ensureExportProfiles`.

## Versioning

- Versions are tracked per key:
  - `note:<path>`
  - `query:<normalized-tag-query>`
  - `profile:<profile-id>`
  - `story-profile:<profile-id>`
- Export file naming appends `vN` and avoids collisions in output folder.

## Parsing and resolution contracts

## Tag query parsing (`parseTagQuery`)

Source: `src/epub/tagQuerySelection.ts`

- Split query by commas and whitespace.
- Normalize each token to lowercase `#tag` format.
- Remove duplicates.
- Matching uses metadata cache tags + frontmatter tags.
- Hierarchical parents are auto-added for note tags (`#a/b/c` matches `#a` and `#a/b`).
- `requireAllTags` decides `every()` vs `some()` matching.

## Story note path parsing (`parseStoryNotePaths`)

Source: `src/epub/storyBookProfile.ts`

- Split by newline or comma.
- Supported forms:
  - `path/to/note.md`
  - `path/to/note`
  - `[[path/to/note]]`
  - `[[path/to/note|Chapter title]]`
  - `path/to/note.md => Chapter title`
- Aliases (`|...`) and subpaths (`#...`) are stripped for resolution.
- Leading slash is stripped.
- Duplicate resolved notes are ignored (first wins).
- Missing paths are surfaced in diagnostics and notices.

## Audience censorship parsing

Source: `src/epub/audienceCensorship.ts`

- Applies before Fancy A Story node parsing and markdown fallback rendering.
- Markers:
  - `%% vault-binder:audience ... %%`
  - `<!-- vault-binder:audience ... -->`
  - End marker: `/vault-binder:audience` or `vault-binder:audience:end`
- Rules:
  - `include` / `only`: allow-list
  - `exclude` / `hide`: deny-list
  - bare tokens: treated as include
- Stack-based nested directives supported.
- Empty/invalid directive tokens are ignored (they do not fallback to default audience).

## Link and image resolution

Source: `src/epub/tagQuerySelection.ts`

- External links (`http`, `https`, `mailto`, `tel`) are preserved.
- Internal links are normalized for aliases, fragments, and leading slash.
- Resolver tries decoded variants, plus-to-space normalization, and double-decoding.
- Internal link href is emitted only if target note is included in chapter set.
- Image refs are resolved against collected assets with normalization; unresolved refs fall back to text marker and count metric.

## Rendering mode selection

- Supported Fancy A Story nodes are rendered through `renderSupportedNodesAsXhtml`.
- Notes without supported nodes use `renderPlainMarkdownFallbackAsXhtml`.
- Backlinks summary is appended to chapter body when inbound links from included chapters exist.

## Documentation sync checklist (required)

For any user-visible behavior change (commands, UI, parsing, settings, export behavior), update all of:

1. In-plugin help content: `src/ui/PluginHelpView.ts`
2. User-facing README: `README.md`
3. Developer reference: `docs/developer-guide.md`
4. Planning docs when scope/roadmap changes: `docs/roadmap.md`

Do not merge/commit behavior changes without these documentation updates.

## QA checklist for changes

1. `npm run lint`
2. `npm run build`
3. Manual smoke in Obsidian:
  - Open Book manager and Help views
  - Run at least one wiki export and one story export
  - Verify config note persistence
  - Verify audience directives on one sample note
