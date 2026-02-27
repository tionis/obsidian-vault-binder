# Feature Matrix (Fancy A Story -> Vault Binder EPUB)

This document maps Fancy A Story authoring patterns to Vault Binder canonical features and EPUB output behavior.

## Conventions

- `Canonical node`: internal AST/block type in Vault Binder.
- `Priority`:
  - `P0`: implement first (core semantic value).
  - `P1`: implement after P0 (mostly visual, still useful).
  - `P2`: advanced/custom sheet support.
- `Fallback`: what we render when a reader does not support advanced CSS/layout.

## Matrix

| Feature | Fancy A Story syntax | Canonical node | EPUB rendering strategy | Fallback / degrade | Priority |
|:--|:--|:--|:--|:--|:--|
| Infobox | `> [!fas-infobox|...]` (`left/right/center/full-width/corners/h1-title/no-th/no-thead`, embeds with alt `cover/icon/background`, nested `> [!footer]`) | `infobox` | `<aside class="vb-infobox">` with title, image slots, key/value table, optional footer | Render as normal section + table if float/layout is unsupported | P0 |
| Timeline | `> [!timeline|...]` (`numbered/horizontal/no-icon`, nested `skip/no-icon/no-fancy`) | `timeline` | `<section class="vb-timeline">` with ordered events and optional date labels | Vertical ordered list with headings and body blocks | P0 |
| Family tree | `> [!family-tree]` list format, spouse marker `#wed`; also note cssclass `family-tree` | `familyTree` | Normalize nested lists into relationship graph, render tree/table hybrid | Render hierarchical list with explicit `spouse:` lines | P0 |
| Caption | `> [!caption] Caption text` + image | `captionedImage` | `<figure><img/><figcaption/></figure>` | Plain image then caption paragraph | P0 |
| Citation | `> [!cite]`, `> [!quote]`, `> [!cite-fas]`, `> [!quote-fas]`, optional `<cite>...</cite>` | `quotation` | `<blockquote>` + `<cite>` (or attribution line) | Blockquote without ornamentation | P0 |
| Conversation | `> [!conversation]` or `conversation-outline` or `conversation-minimalist`; `**Speaker**` + paragraph | `conversation` | Dialog list (`<dl>` or repeated speaker blocks) | Prefixed paragraphs (`Speaker: line`) | P0 |
| Data header | `> [!data-header|...]` (includes `pf2`) and/or nested `> [!header|...]` with table; icon image alt `icon` / `no-border` | `dataHeaderCard` | Header region + metadata table + body section | Standard table at top, body below | P0 |
| Email | `> [!email]` with nested field callouts, optional `|sep` on nested field | `emailMessage` | Structured email card: subject/from/to/date + message body | Body with bold field labels above text | P0 |
| Letter | `> [!letter]` | `letter` | Single-column letter block with heading/date/body | Plain blockquote-style section | P0 |
| Page break | `> [!page-break|thin/large/x-large]` | `pageBreak` | Insert explicit break marker + CSS page-break hints | Horizontal divider with spacing | P0 |
| Poem | `> [!poem]` plus options `frame` / `floral`, optional `<cite>` | `poem` | Preserve line breaks and citation in dedicated poem block | Preformatted stanza text + attribution | P0 |
| Aside | HTML `<aside>...</aside>` or `<s class="aside-left/right">...</s>` | `aside` | Side-note aside with optional left/right class | Inline note block with label `Aside` | P0 |
| Movie script | Note cssclass `movie-script`; callouts `character`, `parenthetical`, `transition`; H1 scene headings | `movieScript` | Screenplay layout: scene headings, action blocks, dialog/parenthetical blocks | Monospace text with prefixed screenplay markers | P0 |
| Clue | `> [!clue|...]` (`tape-a..d`, `paper-a..d`, `ripped-a..d`, `ripped`, `torn`) | `clueNote` | Note card block with optional texture variant metadata | Standard callout/card with title + content | P1 |
| Full width image | `> [!full-width-image]` aliases: `full-w-img`, `fwi`, `full-width-panoramic-image-:jack_o_lantern:`, `fwpi-jol`; options `blur/grayscale/no-title` | `heroImage` | Full-width figure/banner block with optional overlay title | Normal figure with caption/title | P1 |
| Grid | `> [!grid|col-2..6]`, nested `|span-2..6` | `grid` | CSS grid container with block children and spans | Single-column stacked blocks in source order | P1 |
| Masonry | `> [!masonry|horizontal/col-2..9]` with many image embeds | `imageGallery` | Gallery layout (masonry/horizontal mode) | Responsive 2-column image list or plain image sequence | P1 |
| Polaroid | `> [!polaroid|left/right/float-left/float-right]` + image | `polaroid` | Framed image card with title | Figure + caption without tilt/float | P1 |
| Tooltip | `> [!tooltip] Tooltip text` + image | `annotatedImage` | Hotspot/tooltip image where supported | Convert tooltip text to caption or endnote | P1 |
| Background image | Frontmatter cssclasses: `background-img` or `bg-img` | `noteBackground` | Book theme class + optional background metadata | Ignore background, keep content unchanged | P1 |
| Banner | cssclass `banner`; variants `banner-title`, `banner-slope`, `banner-slant`, `banner-gradient`, `no-title`, `banner-edit-*`, `banner-x-{0..10}`, `banner-y-{0..10}` | `banner` | Derive banner from first image with optional title overlays | First image as regular figure at top | P1 |
| Footer image | cssclass `footer-img` and variants `footer-img-{color}`, optional `footer-background/footer-bg`; last paragraph image | `footerImage` | Decorative footer image block (or page-end ornament) | Append final image as normal figure | P1 |
| Note accent | cssclasses `note-accent-1..6` | `noteAccent` | Map to theme tokens/variables for chapter color accents | Ignore accent class, keep content | P1 |
| Compact | cssclass `compact` | `densityMode` | Apply reduced spacing typography class | Ignore compact mode | P1 |
| Bullet threading | cssclass `bullet-threading` | `threadedList` | Optional list connector styling | Plain nested lists | P1 |
| Autopsy report (custom sheet) | `> [!autopsy]` with strict nested section callouts (`decedent`, `species`, `body`, etc.), options like `hr`, `inline`, `no-dots` | `customSheet.autopsy` | Template-driven sheet renderer with strict slot mapping | Render as titled sections and tables only | P2 |

## Parser rules (high-level)

1. Parse callout type and metadata from Obsidian callout syntax first.
2. Parse feature-specific inline conventions next (for example image alt `cover/icon/background`, `#wed`, nested `header` callouts).
3. Parse note-level cssclasses from frontmatter for cssclass-driven features.
4. Emit canonical nodes independent of theme styling.
5. Apply EPUB stylesheet classes as a final rendering step, not during parsing.

## Implementation batches

1. Batch A (P0): infobox, timeline, family tree, caption, citation, conversation, data header, email, letter, page break, poem, aside, movie script.
2. Batch B (P1): clue, full width image, grid, masonry, polaroid, tooltip, background image, banner, footer image, note accent, compact, bullet threading.
3. Batch C (P2): autopsy custom sheet and future custom sheet templates.

## Current status

- Batch A parsing and XHTML preview rendering are now implemented in `supportedNodes.ts` and `renderSupportedNodes.ts`.
- Batch B has started with parsing and XHTML preview for `clue`, `full-width-image` aliases, `polaroid`, `tooltip`, `grid`, `masonry`, and cssclass-driven style features (`background-img`, `banner*`, `footer-img*`, `note-accent-*`, `compact`, `bullet-threading`).
- Batch C has started with `autopsy` parsing and XHTML fallback rendering, including section metadata and grid-area mapping for known sections.
- Remaining work is deeper custom-sheet layout fidelity and future template extensibility.

## Source references

- `references/obsidian-fancy-a-story/docs/docs/callouts/*.md`
- `references/obsidian-fancy-a-story/docs/docs/cssclasses/*.md`
- `references/obsidian-fancy-a-story/docs/docs/other/aside.md`
- `references/obsidian-fancy-a-story/snippets/editor/callouts/*.css`
- `references/obsidian-fancy-a-story/snippets/cssclasses/*.css`
