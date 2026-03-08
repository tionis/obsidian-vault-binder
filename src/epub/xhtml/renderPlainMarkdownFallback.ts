export interface PlainMarkdownRenderOptions {
	resolveNoteLink?: (linkTarget: string) => string | null;
	resolveImageRef?: (imageRef: string) => string | null;
}

export function renderPlainMarkdownFallbackAsXhtml(
	markdown: string,
	title: string,
	options: PlainMarkdownRenderOptions = {}
): string {
	const content = stripFrontmatter(markdown).trim();
	const body =
		content.length > 0 ? renderMarkdownBlocks(content, options) : "<p>No content.</p>";

	return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
body { font-family: Georgia, "Times New Roman", serif; line-height: 1.45; margin: 1.2rem; }
h1, h2, h3, h4, h5, h6 { margin: 1rem 0 0.5rem 0; }
p { margin: 0 0 0.7rem 0; }
ul, ol { margin: 0 0 0.8rem 1.4rem; padding: 0; }
li + li { margin-top: 0.25rem; }
blockquote { border-left: 3px solid #b8bec6; color: #3a4148; margin: 0 0 0.9rem 0; padding: 0.1rem 0 0.1rem 0.9rem; }
pre { background: #f8f9fb; border: 1px solid #d8dde3; font-family: "Courier New", Courier, monospace; font-size: 0.92rem; margin: 0 0 0.9rem 0; overflow-x: auto; padding: 0.9rem; white-space: pre-wrap; word-break: break-word; }
	code { background: #f3f6f9; border-radius: 3px; padding: 0.05rem 0.25rem; }
	img { height: auto; max-width: 100%; }
	table { border-collapse: collapse; margin: 0 0 1rem 0; table-layout: fixed; width: 100%; }
th, td { border: 1px solid #cfd5dc; overflow-wrap: anywhere; padding: 0.25rem 0.45rem; text-align: left; vertical-align: top; word-break: break-word; }
th img, td img { height: auto; max-width: min(100%, 12rem); }
hr { border: 0; border-top: 1px solid #cfd5dc; margin: 1rem 0; }
a { color: #1f5b99; text-decoration: underline; }
.vb-unresolved-link { color: #7d2f2f; text-decoration: underline dotted; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

function renderMarkdownBlocks(
	content: string,
	options: PlainMarkdownRenderOptions
): string {
	const lines = content.split(/\r?\n/);
	const blocks: string[] = [];

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index] ?? "";
		const trimmed = line.trim();
		if (trimmed.length === 0) {
			continue;
		}

		if (trimmed.startsWith("```")) {
			const language = trimmed.slice(3).trim();
			const codeLines: string[] = [];
			index += 1;
			while (index < lines.length) {
				const codeLine = lines[index] ?? "";
				if (codeLine.trim().startsWith("```")) {
					break;
				}
				codeLines.push(codeLine);
				index += 1;
			}
			const className =
				language.length > 0
					? ` class="language-${escapeHtml(language)}"`
					: "";
			blocks.push(`<pre><code${className}>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
			continue;
		}

		const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
		if (headingMatch?.[1] && headingMatch[2]) {
			const level = headingMatch[1].length;
			const headingText = renderInlineMarkdown(headingMatch[2].trim(), options);
			blocks.push(`<h${level}>${headingText}</h${level}>`);
			continue;
		}

		if (/^(\*\s*\*\s*\*|-{3,}|_{3,})$/.test(trimmed)) {
			blocks.push("<hr />");
			continue;
		}

		if (isTableHeaderLine(trimmed) && isTableSeparatorLine((lines[index + 1] ?? "").trim())) {
			const { tableHtml, consumed } = renderTable(lines.slice(index), options);
			blocks.push(tableHtml);
			index += consumed - 1;
			continue;
		}

		if (isUnorderedListLine(line)) {
			const { html, consumed } = renderList(lines.slice(index), options, "ul");
			if (consumed <= 0) {
				continue;
			}
			blocks.push(html);
			index += consumed - 1;
			continue;
		}

		if (isOrderedListLine(line)) {
			const { html, consumed } = renderList(lines.slice(index), options, "ol");
			if (consumed <= 0) {
				continue;
			}
			blocks.push(html);
			index += consumed - 1;
			continue;
		}

		if (isBlockquoteLine(line)) {
			const { html, consumed } = renderBlockquote(lines.slice(index), options);
			blocks.push(html);
			index += consumed - 1;
			continue;
		}

		const paragraphLines: string[] = [line];
		while (index + 1 < lines.length) {
			const nextLine = lines[index + 1] ?? "";
			const nextTrimmed = nextLine.trim();
			if (nextTrimmed.length === 0 || startsNewBlock(nextLine, nextTrimmed, lines[index + 2])) {
				break;
			}
			paragraphLines.push(nextLine);
			index += 1;
		}

		const paragraphHtml = renderInlineMarkdown(paragraphLines.join("\n"), options).replace(
			/\n/g,
			"<br/>"
		);
		blocks.push(`<p>${paragraphHtml}</p>`);
	}

	return blocks.join("\n");
}

function renderList(
	lines: string[],
	options: PlainMarkdownRenderOptions,
	type: "ul" | "ol"
): { html: string; consumed: number } {
	const items: string[] = [];
	let consumed = 0;

	while (consumed < lines.length) {
		const line = lines[consumed] ?? "";
		const matched =
			type === "ul"
				? line.match(/^\s*[-*+]\s*(.*)$/)
				: line.match(/^\s*\d+\.\s*(.*)$/);
		if (!matched) {
			break;
		}

		items.push(`<li>${renderInlineMarkdown((matched[1] ?? "").trim(), options)}</li>`);
		consumed += 1;
	}

	return {
		html: `<${type}>\n${items.join("\n")}\n</${type}>`,
		consumed,
	};
}

function renderBlockquote(
	lines: string[],
	options: PlainMarkdownRenderOptions
): { html: string; consumed: number } {
	const quoteLines: string[] = [];
	let consumed = 0;

	while (consumed < lines.length) {
		const line = lines[consumed] ?? "";
		const matched = line.match(/^\s*>\s?(.*)$/);
		if (!matched) {
			break;
		}
		quoteLines.push(matched[1] ?? "");
		consumed += 1;
	}

	const text = renderInlineMarkdown(quoteLines.join("\n"), options).replace(/\n/g, "<br/>");
	return {
		html: `<blockquote><p>${text}</p></blockquote>`,
		consumed,
	};
}

function renderTable(
	lines: string[],
	options: PlainMarkdownRenderOptions
): { tableHtml: string; consumed: number } {
	const headerCells = parseTableRow(lines[0] ?? "");
	let consumed = 2;
	const bodyRows: string[][] = [];
	const normalizedHeaderCells = normalizeTableRowCells(headerCells ?? [], (headerCells ?? []).length);

	while (consumed < lines.length) {
		const rowLine = lines[consumed] ?? "";
		if (!isTableHeaderLine(rowLine.trim())) {
			break;
		}
		const rowCells = parseTableRow(rowLine);
		if (!rowCells) {
			break;
		}
		bodyRows.push(normalizeTableRowCells(rowCells, normalizedHeaderCells.length));
		consumed += 1;
	}

	const headerHtml = normalizedHeaderCells
		.map((cell) => `<th>${renderInlineMarkdown(cell, options)}</th>`)
		.join("");
	const bodyHtml = bodyRows
		.map(
			(row) =>
				`<tr>${row.map((cell) => `<td>${renderInlineMarkdown(cell, options)}</td>`).join("")}</tr>`
		)
		.join("\n");

	return {
		tableHtml: `<table>\n<thead><tr>${headerHtml}</tr></thead>\n<tbody>\n${bodyHtml}\n</tbody>\n</table>`,
		consumed,
	};
}

function renderInlineMarkdown(
	text: string,
	options: PlainMarkdownRenderOptions
): string {
	const tokenRegex =
		/!\[([^\]]*)\]\(([^)]+)\)|!\[\[([^\]]+)\]\]|\[([^\]]+)\]\(([^)]+)\)|\[\[([^\]]+)\]\]|(https?:\/\/[^\s<]+)/g;
	let result = "";
	let lastIndex = 0;
	let match: RegExpExecArray | null = null;

	while ((match = tokenRegex.exec(text)) !== null) {
		const start = match.index;
		const fullMatch = match[0] ?? "";
		result += renderInlinePlainText(text.slice(lastIndex, start));

		if (typeof match[1] === "string" && typeof match[2] === "string") {
			const altText = match[1].trim();
			const target = normalizeMarkdownImageTarget(match[2]);
			const source = resolveImageTarget(target, options);
			if (source) {
				result += `<img src="${escapeHtml(source)}" alt="${escapeHtml(altText)}" />`;
			} else {
				const fallbackLabel = altText.length > 0 ? altText : target;
				result += `<span class="vb-unresolved-link">${escapeHtml(fallbackLabel)}</span>`;
			}
		} else if (match[3]) {
			const inner = match[3].trim();
			const aliasIndex = inner.indexOf("|");
			const target = (aliasIndex >= 0 ? inner.slice(0, aliasIndex) : inner).trim();
			const alias = (aliasIndex >= 0 ? inner.slice(aliasIndex + 1) : "").trim();
			const altText = deriveWikiImageAltText(target, alias);
			const source = resolveImageTarget(inner, options) ?? resolveImageTarget(target, options);
			if (source) {
				result += `<img src="${escapeHtml(source)}" alt="${escapeHtml(altText)}" />`;
			} else {
				result += `<span class="vb-unresolved-link">${escapeHtml(altText)}</span>`;
			}
		} else if (match[4] && match[5]) {
			const label = match[4].trim();
			const target = normalizeMarkdownImageTarget(match[5]);
			const href = resolveLinkTarget(target, options);
			if (href) {
				result += `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
			} else {
				result += `<span class="vb-unresolved-link">${escapeHtml(label)}</span>`;
			}
		} else if (match[6]) {
			const inner = match[6].trim();
			const aliasIndex = inner.indexOf("|");
			const target = (aliasIndex >= 0 ? inner.slice(0, aliasIndex) : inner).trim();
			const label = (aliasIndex >= 0 ? inner.slice(aliasIndex + 1) : inner).trim() || target;
			const href = resolveLinkTarget(target, options);
			if (href) {
				result += `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
			} else {
				result += `<span class="vb-unresolved-link">${escapeHtml(label)}</span>`;
			}
		} else if (match[7]) {
			const url = match[7].trim();
			result += `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`;
		} else {
			result += renderInlinePlainText(fullMatch);
		}

		lastIndex = start + fullMatch.length;
	}

	result += renderInlinePlainText(text.slice(lastIndex));
	return result;
}

function resolveLinkTarget(
	target: string,
	options: PlainMarkdownRenderOptions
): string | null {
	const trimmed = normalizeInlineLinkTarget(target);
	if (!trimmed) {
		return null;
	}

	if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
		return trimmed;
	}

	return options.resolveNoteLink?.(trimmed) ?? null;
}

function resolveImageTarget(
	target: string,
	options: PlainMarkdownRenderOptions
): string | null {
	const trimmed = normalizeInlineLinkTarget(target);
	if (!trimmed) {
		return null;
	}

	if (/^(https?:\/\/|data:image\/)/i.test(trimmed)) {
		return trimmed;
	}

	return options.resolveImageRef?.(trimmed) ?? null;
}

function normalizeInlineLinkTarget(value: string): string {
	let target = value.trim();
	if (target.startsWith("<") && target.endsWith(">")) {
		target = target.slice(1, -1).trim();
	}

	return target;
}

function renderInlinePlainText(text: string): string {
	if (!text) {
		return "";
	}

	const tokenRegex = /(`[^`\n]+`|\*\*\*[^*\n]+?\*\*\*|___[^_\n]+?___|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*[^*\n]+?\*|_[^_\n]+?_)/g;
	let result = "";
	let lastIndex = 0;
	let match: RegExpExecArray | null = null;

	while ((match = tokenRegex.exec(text)) !== null) {
		const start = match.index;
		const token = match[0] ?? "";
		result += escapeHtml(text.slice(lastIndex, start));

		if (token.startsWith("`") && token.endsWith("`")) {
			result += `<code>${escapeHtml(token.slice(1, -1))}</code>`;
		} else if (
			(token.startsWith("***") && token.endsWith("***")) ||
			(token.startsWith("___") && token.endsWith("___"))
		) {
			result += `<strong><em>${escapeHtml(token.slice(3, -3))}</em></strong>`;
		} else if (
			(token.startsWith("**") && token.endsWith("**")) ||
			(token.startsWith("__") && token.endsWith("__"))
		) {
			result += `<strong>${escapeHtml(token.slice(2, -2))}</strong>`;
		} else if (
			(token.startsWith("*") && token.endsWith("*")) ||
			(token.startsWith("_") && token.endsWith("_"))
		) {
			result += `<em>${escapeHtml(token.slice(1, -1))}</em>`;
		} else {
			result += escapeHtml(token);
		}

		lastIndex = start + token.length;
	}

	result += escapeHtml(text.slice(lastIndex));
	return result;
}

function deriveWikiImageAltText(target: string, alias: string): string {
	const trimmedAlias = alias.trim();
	if (trimmedAlias && !isImageDimensionAlias(trimmedAlias)) {
		return trimmedAlias;
	}

	return target.trim();
}

function isImageDimensionAlias(value: string): boolean {
	return /^\d+(x\d+)?$/.test(value);
}

function normalizeMarkdownImageTarget(value: string): string {
	const trimmed = value.trim();
	if (!trimmed) {
		return "";
	}

	if (trimmed.startsWith("<")) {
		const closeIndex = trimmed.indexOf(">");
		if (closeIndex > 0) {
			return trimmed.slice(1, closeIndex).trim();
		}
	}

	const titleSuffixMatch = trimmed.match(/^(.*?)(?:\s+("[^"]*"|'[^']*'))\s*$/);
	if (titleSuffixMatch?.[1]) {
		return titleSuffixMatch[1].trim();
	}

	return trimmed;
}

function cleanTableCell(value: string): string {
	return value.replace(/\\\|/g, "|").trim();
}

function normalizeTableRowCells(cells: string[], columnCount: number): string[] {
	if (columnCount <= 0 || cells.length === columnCount) {
		return cells;
	}

	if (cells.length < columnCount) {
		return [...cells, ...Array.from({ length: columnCount - cells.length }, () => "")];
	}

	return cells.slice(0, columnCount);
}

function startsNewBlock(
	nextLine: string,
	nextTrimmed: string,
	lineAfterNext: string | undefined
): boolean {
	if (nextTrimmed.startsWith("```")) {
		return true;
	}
	if (/^(#{1,6})\s+/.test(nextTrimmed)) {
		return true;
	}
	if (/^(\*\s*\*\s*\*|-{3,}|_{3,})$/.test(nextTrimmed)) {
		return true;
	}
	if (isUnorderedListLine(nextLine) || isOrderedListLine(nextLine) || isBlockquoteLine(nextLine)) {
		return true;
	}

	return (
		isTableHeaderLine(nextTrimmed) &&
		isTableSeparatorLine((lineAfterNext ?? "").trim())
	);
}

function isUnorderedListLine(line: string): boolean {
	return /^\s*[-*+]\s+/.test(line);
}

function isOrderedListLine(line: string): boolean {
	return /^\s*\d+\.\s+/.test(line);
}

function isBlockquoteLine(line: string): boolean {
	return /^\s*>\s?/.test(line);
}

function isTableHeaderLine(line: string): boolean {
	const trimmed = line.trim();
	return trimmed.startsWith("|") && trimmed.endsWith("|");
}

function isTableSeparatorLine(line: string): boolean {
	if (!isTableHeaderLine(line)) {
		return false;
	}
	const cells = parseTableRow(line);
	if (!cells || cells.length === 0) {
		return false;
	}

	return cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function parseTableRow(line: string): string[] | null {
	const trimmed = line.trim();
	if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
		return null;
	}

	const content = trimmed.slice(1, -1);
	const cells: string[] = [];
	let current = "";
	let escaped = false;
	let wikiDepth = 0;
	let parenDepth = 0;
	let inInlineCode = false;

	for (let index = 0; index < content.length; index += 1) {
		const char = content[index];
		const next = content[index + 1];
		if (escaped) {
			current += char;
			escaped = false;
			continue;
		}

		if (char === "\\") {
			escaped = !escaped;
			current += char;
			continue;
		}

		if (char === "`") {
			inInlineCode = !inInlineCode;
			current += char;
			continue;
		}

		if (!inInlineCode && char === "[" && next === "[") {
			wikiDepth += 1;
			current += "[[";
			index += 1;
			continue;
		}

		if (!inInlineCode && char === "]" && next === "]" && wikiDepth > 0) {
			wikiDepth -= 1;
			current += "]]";
			index += 1;
			continue;
		}

		if (!inInlineCode && wikiDepth === 0 && char === "(") {
			parenDepth += 1;
			current += char;
			continue;
		}

		if (!inInlineCode && wikiDepth === 0 && char === ")" && parenDepth > 0) {
			parenDepth -= 1;
			current += char;
			continue;
		}

		if (!inInlineCode && wikiDepth === 0 && parenDepth === 0 && char === "|") {
			cells.push(cleanTableCell(current));
			current = "";
			continue;
		}

		current += char;
	}

	cells.push(cleanTableCell(current));
	return cells;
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
