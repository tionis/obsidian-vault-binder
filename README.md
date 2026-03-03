# vault-binder

Obsidian community plugin to compile wiki-style notes into EPUB ebooks.

## Current capabilities

- Analyze Fancy A Story patterns in the active note.
- Preview supported blocks as EPUB-safe XHTML.
- Export the active note as a single-chapter EPUB.
- Export a tag-selected collection as a multi-chapter EPUB.
- Export a configured profile (name + tag query + match mode + sorting) as a multi-chapter EPUB.
- Export curated story-book profiles with explicit ordered note entries.
- Manage wiki and story books through a dedicated in-app book manager command.
- Store each book profile as a managed Markdown note inside a configurable vault folder.
- Apply audience-based content censorship during export.
- Auto-increment export versions per note/query/profile (`v1`, `v2`, ...).
- Embed referenced image assets directly in EPUB output for supported image-based nodes.
- Apply configurable default EPUB metadata (language and creator) across exports.

Planning docs:

- `docs/feature-matrix.md` (theme feature coverage map)
- `docs/roadmap.md` (phased roadmap and TODO plan)

Open the book management page with the command **Open book manager**.
In story entries, use **Add active note** to append the currently open note path.
Open the built-in help page with **Open vault binder help** for a full in-app reference of parsing and export behavior.

## Selection query export

Quick tag selection export is configured in the book manager page under **Wiki books**:

- `Tag selection query`: comma or space-separated tags, for example:
  - `#lorebook/campaign/awesome`
  - `#lorebook #npc`
- `Require all tags for selection`:
  - Off: notes with any query tag are included.
  - On: notes must contain every query tag.
- `Tag selection chapter sort`:
  - Path/title/modified-time ordering for generated chapters.

Export destination for all EPUB commands is configured once in settings:

- `Global ebook output folder`

## Profile export

Profiles are configured in the book manager page under **Wiki books**.

Each profile includes:

- Name (used in book title and file name)
- Tag query
- Match mode (all tags vs any tag)
- Chapter sort mode (path/title/modified time)

Use the command **Export book profile as epub** to select and export a profile.
Use **Export default book profile as epub** for one-click export of the configured default profile.

## Story profile export

Story profiles are configured in the book manager page under **Story books**.

Each story profile includes:

- Name (used in book title and file name)
- Ordered entries with optional entry title
- Note paths per entry (newline or comma separated)
- Optional per-note chapter title override syntax: `path/to/note.md => Chapter title`
- Optional wikilink alias syntax for chapter title: `[[path/to/note|Chapter title]]`

Use the command **Export story book profile as epub** to select and export a story profile.
Use **Export default story book profile as epub** for one-click export of the configured default story profile.
Use **Preview story book profile selection** to inspect chapter ordering and missing paths before export.

## Configuration storage

Book profiles are stored as managed Markdown notes.
Set the location in settings with:

- `Book config notes folder`

## Audience censorship

Each quick export, wiki profile, and story profile has an `Audience` value (default: `public`).
During export, vault-binder removes content blocks that do not match the selected audience.

Supported directive syntax (single-line markers):

- `%% vault-binder:audience include=players %%`
- `%% vault-binder:audience only=players,public %%`
- `%% vault-binder:audience exclude=gm %%`
- `%% /vault-binder:audience %%`

HTML comment form also works:

- `<!-- vault-binder:audience include=players -->`
- `<!-- /vault-binder:audience -->`

Rules:

- Directives can be nested.
- `include`/`only` allow only listed audiences.
- `exclude`/`hide` hide listed audiences.
- Bare tokens are treated as `include` values.

## Supported rendering (in progress)

The parser/renderer currently supports a growing subset of Fancy A Story callouts and cssclass-driven features, including:

- Core callouts: caption, citation, conversation, timeline, data-header, email, infobox, family-tree, letter, page-break, poem, aside, movie-script.
- Additional callouts: clue, full-width-image aliases, polaroid, tooltip, grid, masonry.
- Cssclass features: background image, banner variants, footer image variants, note accent, compact mode, bullet threading.
- Custom sheet start: autopsy (sectionized fallback renderer with metadata and known area mapping).

Notes without supported renderable blocks are exported using a structured markdown fallback renderer.
When an image reference cannot be resolved to a supported image file, a textual fallback is rendered instead.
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
- `docs/roadmap.md` (current roadmap and release planning)
