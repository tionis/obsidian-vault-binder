# Mixed fallback chapter

This chapter is plain markdown and should render through the fallback renderer.

- **Bold list item** should stay bold.
- Internal link to [supported chapter](<mixed-supported.md>).
- Missing link [should degrade](<missing-target.md>).

| Key | Value |
| --- | --- |
| Mode | Fallback |
| Expectation | Structured XHTML with table and links |
