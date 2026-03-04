# Tables with images fixture

This note verifies pipe-table parsing with mixed image syntaxes.

| Entry | Illustration | Notes |
| --- | --- | --- |
| Alpha | ![Alpha](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAgMBAQEAfQAAAABJRU5ErkJggg==) | Inline data URI image. |
| Beta | ![[fixture-icon.png\|32]] | Wiki image alias format resolved by fixture image resolver. |
| Gamma | ![Gamma](<data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAgMBAQEAfQAAAABJRU5ErkJggg==> "Gamma icon") | Markdown image with angle-bracket target and title. |
| Delta | ![[missing-image.png]] | Expected unresolved image fallback marker. |

Regular paragraph below the table with **bold** text and an [internal link](<Encoded%20Target.md>).
