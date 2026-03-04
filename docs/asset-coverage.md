# Asset coverage matrix

Last updated: 2026-03-03

This document defines current EPUB image asset handling and fallback behavior.

## Scope

- Source implementation: `src/epub/imageAssets.ts`
- Supported-node renderer fallback behavior: `src/epub/xhtml/renderSupportedNodes.ts`
- Markdown fallback renderer behavior: `src/epub/xhtml/renderPlainMarkdownFallback.ts`

## Core format matrix (P0 coverage)

| Format | Extensions | EPUB media type | Collector status | Notes |
|:--|:--|:--|:--|:--|
| PNG | `.png` | `image/png` | supported | Primary tested raster format. |
| JPEG | `.jpg`, `.jpeg` | `image/jpeg` | supported | Both extensions normalize to JPEG media type. |
| GIF | `.gif` | `image/gif` | supported | Embedded as binary asset. |
| SVG | `.svg` | `image/svg+xml` | supported | Embedded; display quality depends on reader SVG support. |
| WebP | `.webp` | `image/webp` | supported | Embedded; some EPUB readers may not fully support WebP rendering. |

## Additional accepted formats (best-effort)

The collector currently also accepts:

- `.apng` -> `image/apng`
- `.avif` -> `image/avif`
- `.bmp` -> `image/bmp`
- `.tif`, `.tiff` -> `image/tiff`

These are treated as supported by the packaging pipeline, but reader compatibility may vary more than P0 formats.

## Resolution and fallback policy

Image refs are unresolved when:

1. the target file cannot be resolved by Obsidian linkpath lookup, or
2. the target file extension is not in the collector media-type map.

Behavior when unresolved:

1. The image is not added to EPUB manifest/assets.
2. The unresolved ref is counted and surfaced in export diagnostics (`unresolvedImageCount`).
3. Rendering fallback:
   - Supported-node renderer emits text markers like `Image reference: <ref>`.
   - Markdown fallback renderer emits inline unresolved marker text (`vb-unresolved-link`) using alt text or target.

## External image behavior

- Markdown fallback renderer keeps `http(s)` and `data:image/...` image targets as direct `<img src=...>` links.
- Supported-node image extraction is asset-first and relies on resolvable vault file refs.
