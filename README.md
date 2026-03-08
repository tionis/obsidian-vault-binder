# vault-binder

Obsidian community plugin to compile wiki-style notes into EPUB ebooks.

## Current capabilities

- Analyze Fancy A Story patterns in the active note.
- Preview supported blocks as EPUB-safe XHTML.
- Export the active note as a single-chapter EPUB.
- Export a tag-selected collection as a multi-chapter EPUB.
- Export a configured profile (name + tag query + match mode + sorting) as a multi-chapter EPUB.
- Export curated story-book profiles with explicit ordered note entries.
- Support for **Story Hierarchy** (Nested Parts/Acts) in story profiles.
- Add optional **Chapter Metadata** (Part headers and Scene headers) to story entries.
- Manage wiki and story books through a dedicated in-app book manager command.
- **Cleanup and retention** command to prune old exports from the output folder.
- Store each book profile as a managed Markdown note inside a configurable vault folder.
- Apply audience-based content censorship during export.
- Overwrite exports using stable file names (`<book name>.epub`) in the configured output folder.
- Embed referenced image assets directly in EPUB output for supported image-based nodes.
- Apply configurable default EPUB metadata (language and creator) across exports.
- **Enhanced Tag Queries** with support for exclude tags (`-#tag`) and path filters (`path:folder`, `-path:folder`).
- Comprehensive **Automated Test Suite** (unit, snapshot, and integration tests).

Planning docs:

- `docs/feature-matrix.md` (theme feature coverage map)
- `docs/asset-coverage.md` (image/media support matrix and fallback policy)
- `docs/roadmap.md` (phased roadmap and TODO plan)
- `docs/releasing.md` (release checklist and automated tests)

Open the book management page with the command **Open book manager**.
In story entries, use **Add active note** to append the currently open note path.
Open the built-in help page with **Open vault binder help** for a full in-app reference of parsing and export behavior.

## Selection query export

Quick tag selection export is configured in the book manager page under **Wiki books**:

- `Tag selection query`: space-separated tokens supporting:
  - Include tags: `#lorebook`
  - Exclude tags: `-#secret` or `-secret`
  - Include paths: `path:campaign/lore`
  - Exclude paths: `-path:temp`
- `Require all tags for selection`:
  - Off: notes with any inclusion query tag are included.
  - On: notes must contain every inclusion query tag.
- `Tag selection chapter sort`:
  - Path/title/modified-time ordering for generated chapters.

Export destination for all EPUB commands is configured once in settings:

- `Global ebook output folder`

## Profile export

Profiles are configured in the book manager page under **Wiki books**.

Each profile includes:

- Name (used in book title and file name)
- Tag query (supports inclusion, exclusion, and path filters)
- Match mode (all inclusion tags vs any inclusion tag)
- Chapter sort mode (path/title/modified time)

Use the command **Export book profile as epub** to select and export a profile.
Use **Export default book profile as epub** for one-click export of the configured default profile.

## Story profile export

Story profiles are configured in the book manager page under **Story books**.

Each story profile includes:

- Name (used in book title and file name)
- **Hierarchical entries**: organize notes into nested **Parts** or **Acts**.
- Ordered entries with optional entry title.
- **Metadata**: optional Part header and Scene header prepended to chapter content.
- Note paths per entry (newline or comma separated)
- Optional per-note chapter title override syntax: `path/to/note.md => Chapter title`
- Optional wikilink alias syntax for chapter title: `[[path/to/note|Chapter title]]`

Use the command **Export story book profile as epub** to select and export a story profile.
Use **Export default story book profile as epub** for one-click export of the configured default story profile.
Use **Preview selection** in the Book Manager to inspect chapter ordering, hierarchy, and missing paths before export.

## Output behavior

- Exports always write to a stable file path in the global output folder.
- File names are based on the book name (or active note name), not version suffixes.
- Existing files with the same name are overwritten.
- **Cleanup and retention**: Use the **Cleanup exports** button in the Book Manager to prune old versions based on a retention policy (keep N latest).
- EPUB metadata includes:
  - Book identifier (`dc:identifier`) derived from the book config ID when available.
  - Export timestamp (`dc:date`) and modified timestamp (`dcterms:modified`).

## Sync-safe usage guidance

- Keep `Global ebook output folder` dedicated to generated EPUB files only.
- Default overwrite behavior is intentional to reduce sync artifact churn (`<book name>.epub` is replaced in place).
- If you do not need EPUB binaries synced to all devices, exclude the export folder from Obsidian Sync.
- Keep `Book config notes folder` dedicated to managed profile notes so config sync remains predictable.

## Asset coverage and unresolved media

Primary supported image asset formats:

- PNG (`.png`)
- JPEG (`.jpg`, `.jpeg`)
- GIF (`.gif`)
- SVG (`.svg`)
- WebP (`.webp`)

When an image reference cannot be resolved or uses an unsupported extension:

- The image is not embedded into the EPUB package.
- The export tracks it in unresolved image diagnostics.
- Renderers fall back to readable text markers instead of broken image tags.

See `docs/asset-coverage.md` for the full matrix (including additional best-effort formats) and exact fallback behavior.

## Configuration storage

Book profiles are stored as managed Markdown notes.
Set the location in settings with:

- `Book config notes folder`

## Audience censorship

Each quick export, wiki profile, and story profile has an `Audience` value (default: `public`).
The value can be a comma-separated list (for example: `players,public`).

Audience filtering uses mapped callout blocks:

1. Configure callout-to-group mappings in **Book manager** (`Audience callout mapping`), one row per mapping:
   - `gm=gm`
   - `player=players`
   - `spoiler=players,gm`
2. Wrap conditional content in those callout blocks:

```md
> [!gm] GM only
> Keep this hidden from players.
```

Rules:

- Top-level mapped callouts are filtered by intersection with the selected audience groups.
- Included mapped callouts are unwrapped into normal markdown content before rendering.
- Unmapped callouts remain unchanged.
- If no mapping is configured, audience filtering is disabled.

## Supported rendering (in progress)

The parser/renderer currently supports a growing subset of Fancy A Story callouts and cssclass-driven features, including:

- Core callouts: caption, citation, conversation, timeline, data-header, email, infobox, family-tree, letter, page-break, poem, aside, movie-script.
- Additional callouts: clue, full-width-image aliases, polaroid, tooltip, grid, masonry.
- Cssclass features: background image, banner variants, footer image variants, note accent, compact mode, bullet threading.
- Custom sheet start: autopsy (sectionized fallback renderer with metadata and known area mapping).
- Timeline metadata handling includes `skip`, `no-icon`, and `no-fancy` variants in EPUB output. **Improved horizontal and numbered layouts**.

Notes without supported renderable blocks are exported using a structured markdown fallback renderer.
When an image reference cannot be resolved to a supported image file, a textual fallback is rendered instead.
Inline markdown links and wikilinks in supported Fancy A Story text/table fields are resolved to chapter links when targets are included in the same export.
For supported linked-image masonry items, internal note links are converted to chapter links when the target note is included in the same export.

## Development

Install dependencies:

```bash
npm install
```

Watch mode:

```bash
npm run dev
```

Build:

```bash
npm run build
```

Lint:

```bash
npm run lint
```

**Run automated tests** (unit, snapshot, and integration):

```bash
npm test
```

Validate EPUB output with EPUBCheck:

```bash
npm run validate:epub -- path/to/book.epub
```

Validate all EPUB files in the detected vault root:

```bash
npm run validate:epub -- --all
```

Validate with strict mode and ignore known messages:

```bash
npm run validate:epub -- --all --strict --ignore "HTM_023" --ignore "some known warning text"
```

Build regression fixture EPUBs:

```bash
npm run build:fixtures
```

Validate regression fixture EPUBs:

```bash
npm run validate:epub -- docs/fixtures/output
```

## Manual testing

Copy release artifacts into:

```text
<Vault>/.obsidian/plugins/vault-binder/
```

Required files:

- `main.js`
- `manifest.json`
- `styles.css` (if present)

Then reload Obsidian and enable **Settings -> Community plugins**.

## Developer docs

- `docs/developer-guide.md` (architecture, behavior contracts, parser/reference map, docs-sync checklist)
- `docs/feature-matrix.md` (Fancy A Story feature mapping)
- `docs/asset-coverage.md` (media support and unresolved fallback behavior)
- `docs/roadmap.md` (current roadmap and release planning)
- `docs/releasing.md` (release checklist and automated tests)
- `docs/fixtures/README.md` (regression fixture notes and validation workflow)
