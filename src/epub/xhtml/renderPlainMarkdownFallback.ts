export function renderPlainMarkdownFallbackAsXhtml(markdown: string, title: string): string {
	const content = stripFrontmatter(markdown).trim();
	const body =
		content.length > 0
			? `<pre class="vb-plain-markdown">${escapeHtml(content)}</pre>`
			: "<p>No content.</p>";

	return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
body { font-family: Georgia, "Times New Roman", serif; line-height: 1.45; margin: 1.2rem; }
.vb-plain-markdown { background: #f8f9fb; border: 1px solid #d8dde3; font-family: "Courier New", Courier, monospace; font-size: 0.92rem; margin: 0; padding: 0.9rem; white-space: pre-wrap; word-break: break-word; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

function stripFrontmatter(markdown: string): string {
	if (!markdown.startsWith("---")) {
		return markdown;
	}

	const match = markdown.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
	return match ? markdown.slice(match[0].length) : markdown;
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}
