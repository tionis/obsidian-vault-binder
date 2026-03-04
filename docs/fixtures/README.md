# Regression fixtures

Last updated: 2026-03-03

These fixture notes are used to exercise known-risk EPUB regression areas.

## Fixture notes

| Fixture note(s) | Coverage target |
|:--|:--|
| `encoded-links.md`, `Encoded Target.md`, `Nested/Path With Space.md` | Internal link normalization and encoded path variants (`%20`, `+`, `%2520`) |
| `tables-with-images.md` | Table parsing + in-table image rendering and unresolved image fallback |
| `nested-callouts.md` | Nested callout parsing for supported Fancy A Story nodes (infobox/email/timeline) |
| `mixed-supported.md`, `mixed-fallback.md` | Book containing both supported-node and markdown-fallback chapter rendering |

## Build EPUB fixtures

```bash
npm run build:fixtures
```

This writes fixture EPUB files to `docs/fixtures/output/`.

## Validate with EPUBCheck

```bash
npm run validate:epub -- docs/fixtures/output
```

Expected validation summary is tracked in `docs/fixtures/epubcheck-results.md`.
