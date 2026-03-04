# Feature Matrix (Fancy A Story -> Vault Binder EPUB)

Last updated: 2026-03-03

This document maps Fancy A Story authoring patterns to Vault Binder canonical features and tracks real implementation status.

## Conventions

- `Priority`:
  - `P0`: required for dependable day-to-day export quality.
  - `P1`: useful fidelity and styling improvements.
  - `P2`: advanced/custom sheet work.
- `Status`:
  - `implemented`: parser + renderer behavior is shipped and generally usable as intended.
  - `partial`: parser and/or renderer exists, but there are known fidelity/behavior gaps.
  - `missing`: planned, not yet implemented.

## Matrix

| Feature | Canonical node | Priority | Status | Current behavior | Gaps / target files |
|:--|:--|:--|:--|:--|:--|
| Infobox | `infobox` | P0 | partial | Parses metadata, image slots (`cover/icon/background`), table, and nested footer; renders EPUB `<aside>` with slots/table/footer. | Advanced layout parity (float/corners/fancy variants) is simplified. Target: `src/epub/xhtml/renderSupportedNodes.ts`, `src/features/fancyAStory/supportedNodes.ts`. |
| Timeline | `timeline` | P0 | partial | Parses timeline entries and metadata (`horizontal`, `numbered`, `skip`, `no-icon`, `no-fancy`); renders ordered event list with metadata-driven classes and skip filtering. | Full Fancy A Story visual timeline parity is still simplified for EPUB portability. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Family tree | `familyTree` | P0 | partial | Parses callout and cssclass forms with spouse markers and nested relationships; renders hierarchical tree list. | Graph-style visual fidelity is simplified to nested list semantics. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Caption | `captionedImage` | P0 | implemented | Parses caption callout + image and renders semantic `<figure>/<figcaption>` with embedded asset resolution when available. | None tracked for P0. |
| Citation | `quotation` | P0 | implemented | Parses `cite/quote` variants with optional `<cite>` and renders semantic `<blockquote>` with attribution. | None tracked for P0. |
| Conversation | `conversation` | P0 | partial | Parses bold-speaker pattern and renders speaker/utterance blocks for supported variants. | Richer multi-block conversation parsing is still simplified. Target: `src/features/fancyAStory/supportedNodes.ts`. |
| Data header | `dataHeader` | P0 | partial | Parses `data-header` (including `pf2`/nested `header`), icon image, title parts, and table; renders structured header/table/body block. | Full theme parity for complex title/icon/table arrangements is not complete. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Email | `email` | P0 | partial | Parses leading nested field callouts (with optional `sep`) and body; renders field list + body. | Styling and field-layout fidelity are simplified for EPUB portability. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Letter | `letter` | P0 | implemented | Parses letter callout and renders dedicated letter block with title/body paragraphs. | None tracked for P0. |
| Page break | `pageBreak` | P0 | implemented | Parses size metadata and renders explicit divider node with size classes. | None tracked for P0. |
| Poem | `poem` | P0 | partial | Parses poem variants (`default/frame/floral`) + optional citation; preserves line breaks in poem block. | Decorative theme-specific ornamentation is simplified. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Aside | `aside` | P0 | implemented | Parses `<aside>` and inline aside-left/right tags; renders semantic `<aside>` with side classes. | None tracked for P0. |
| Movie script | `movieScript` | P0 | partial | Parses `movie-script` cssclass mode with scene/action/character/parenthetical/transition blocks; renders screenplay structure. | Dialogue and spacing fidelity still simplified versus theme behavior. Target: `src/features/fancyAStory/supportedNodes.ts`, `src/epub/xhtml/renderSupportedNodes.ts`. |
| Clue | `clue` | P1 | partial | Parses clue variants (`tape-*`, `paper-*`, `ripped/torn`) and renders card block with variant classes. | Texture/decorative fidelity remains simplified. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Full width image | `heroImage` | P1 | partial | Parses aliases/options (`blur/grayscale/no-title`) and image/body content; renders hero image figure. | Full panoramic/banner behavior is simplified. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Grid | `grid` | P1 | partial | Parses grid columns, nested callouts, image/text items, and span metadata; renders CSS-grid fallback layout. | Complex responsive parity and advanced nested behaviors remain limited. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Masonry | `masonry` | P1 | partial | Parses masonry orientation/columns and image items (including linked image format); renders gallery layout. | Masonry visual parity depends on EPUB reader CSS support; behavior degrades to simple grid. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Polaroid | `polaroid` | P1 | partial | Parses alignment metadata + image/title/body; renders framed image block with alignment classes. | Theme-specific tilt/fx are not reproduced. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Tooltip | `annotatedImage` | P1 | partial | Parses tooltip text + image/body and renders as figure with tooltip caption text. | True interactive hotspots are not supported in EPUB renderer. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Background image | `noteBackground` | P1 | partial | Parses cssclass trigger and emits background feature node. | Background images are represented as semantic/style marker blocks, not full-page backgrounds. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Banner | `banner` | P1 | partial | Parses banner-related cssclasses and first image detection; renders class/tag summary + image. | Full banner overlays/positioning controls are not yet reproduced. Target: `src/epub/xhtml/renderSupportedNodes.ts`, `src/features/fancyAStory/supportedNodes.ts`. |
| Footer image | `footerImage` | P1 | partial | Parses footer cssclasses, background mode, and last-image detection; renders footer style block + image. | Full decorative page-end rendering parity is not yet implemented. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Note accent | `noteAccent` | P1 | partial | Parses `note-accent-1..6` cssclass and renders class-based accent marker block. | Applies generic accent styling, not full theme token system. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Compact | `densityMode` | P1 | partial | Parses `compact` cssclass and emits compact mode node. | Compact mode currently applies a simplified marker/stylesheet behavior. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Bullet threading | `threadedList` | P1 | partial | Parses `bullet-threading` cssclass and emits threaded-list mode node. | Connector visuals are not fully theme-equivalent in all readers. Target: `src/epub/xhtml/renderSupportedNodes.ts`. |
| Autopsy report | `customSheet.autopsy` | P2 | partial | Parses nested autopsy sections, metadata, checklists, and tables; renders sectionized/grid-area custom sheet. | Strict template parity and generalized custom-sheet architecture remain open. Target: `src/features/fancyAStory/supportedNodes.ts`, `src/epub/xhtml/renderSupportedNodes.ts`. |

## Cross-cutting gaps (important)

1. Supported-node inline markdown link resolution is implemented for text/table fields, but inline images and richer markdown (for example emphasis variants beyond bold/code) are still simplified.
Target files:
  - `src/epub/xhtml/renderSupportedNodes.ts`
2. Some advanced Fancy A Story metadata is parsed but not rendered as distinct semantics.
Target files:
  - `src/epub/xhtml/renderSupportedNodes.ts`
  - `src/features/fancyAStory/supportedNodes.ts`
3. Theme parity is intentionally portability-first: layout degrades to EPUB-safe structure where readers lack CSS support.

## Source references

- `references/obsidian-fancy-a-story/docs/docs/callouts/*.md`
- `references/obsidian-fancy-a-story/docs/docs/cssclasses/*.md`
- `references/obsidian-fancy-a-story/docs/docs/other/aside.md`
- `references/obsidian-fancy-a-story/snippets/editor/callouts/*.css`
- `references/obsidian-fancy-a-story/snippets/cssclasses/*.css`
