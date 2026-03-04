# EPUBCheck results for regression fixtures

Last run: 2026-03-03

Command:

```bash
npm run build:fixtures
npm run validate:epub -- docs/fixtures/output
```

Validation summary:

- `encoded-links.epub`: 0 fatal, 0 errors, 0 warnings, 0 notices
- `mixed-rendering.epub`: 0 fatal, 0 errors, 0 warnings, 0 notices
- `nested-callouts.epub`: 0 fatal, 0 errors, 0 warnings, 0 notices
- `tables-with-images.epub`: 0 fatal, 0 errors, 0 warnings, 0 notices

Expected outcome for CI/manual reruns:

- EPUBCheck passes with zero fatal/errors/warnings for all fixture books.
