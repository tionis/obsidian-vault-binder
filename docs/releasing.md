# Release Regression Checklist and Routine

This document outlines the steps to verify and release a new version of Vault Binder.

## Pre-release Verification

Before bumping the version, ensure all automated tests and manual sanity checks are performed.

### 1. Automated Tests
Run the full test suite to ensure no regressions in core logic or XHTML rendering.

```bash
npm test
```

This command runs:
- **Unit tests:** Parsing, censorship, and selection utilities.
- **Snapshot tests:** Verifies XHTML output consistency for key Markdown patterns.
- **Integration tests:** Builds regression fixtures and validates them with `epubchecker`.

### 2. Linting
Ensure the code follows the project's style guidelines.

```bash
npm run lint
```

### 3. Manual Sanity Checks
Open the Obsidian Vault and perform the following actions:
- Open **Book Manager** and verify:
  - Wiki profiles load and match expected notes.
  - Story profiles load and order correctly.
  - Drag-and-drop ordering for story entries works smoothly.
  - Preview buttons show correct chapter lists.
- Perform a **Quick tag export** and open the resulting EPUB in an ebook reader (e.g., Apple Books, Calibre, Thorium).

## Release Procedure

Once verification is complete, follow these steps to release:

1. **Bump Version:**
   Run the version bump script. This will update `manifest.json` and `versions.json`.

   ```bash
   npm version <patch|minor|major>
   ```

2. **Build Production Assets:**
   Ensure the latest code is compiled for production.

   ```bash
   npm run build
   ```

3. **Commit and Tag:**
   Commit the version changes and tag the release.

   ```bash
   git add .
   git commit -m "Release vX.Y.Z"
   git tag -a vX.Y.Z -m "Release vX.Y.Z"
   ```

4. **Push to GitHub:**
   Push the commit and the tag to trigger the release workflow.

   ```bash
   git push origin main --tags
   ```

The GitHub Actions workflow (`release.yml`) will automatically build the plugin and create a GitHub Release with `main.js`, `manifest.json`, and `styles.css`.
