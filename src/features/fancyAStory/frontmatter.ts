export interface FrontmatterSplit {
	frontmatter: string | null;
	body: string;
}

export function splitFrontmatter(markdown: string): FrontmatterSplit {
	const lines = markdown.split(/\r?\n/);
	const firstLine = lines[0];
	if (lines.length === 0 || firstLine === undefined || firstLine.trim() !== "---") {
		return { frontmatter: null, body: markdown };
	}

	for (let i = 1; i < lines.length; i += 1) {
		const line = lines[i];
		if (line !== undefined && line.trim() === "---") {
			const frontmatter = lines.slice(1, i).join("\n");
			const body = lines.slice(i + 1).join("\n");
			return { frontmatter, body };
		}
	}

	return { frontmatter: null, body: markdown };
}

export function parseCssClassesFromFrontmatter(frontmatter: string): string[] {
	const lines = frontmatter.split(/\r?\n/);
	const classes: string[] = [];

	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		if (line === undefined) {
			continue;
		}
		const keyMatch = line.match(/^\s*cssclasses?\s*:\s*(.*)$/i);
		if (!keyMatch) {
			continue;
		}

		const inlineRaw = keyMatch[1];
		const inlineValue = inlineRaw?.trim() ?? "";
		if (inlineValue.length > 0) {
			parseInlineCssClasses(inlineValue).forEach((value) => classes.push(value));
			continue;
		}

		for (let j = i + 1; j < lines.length; j += 1) {
			const itemLine = lines[j];
			if (itemLine === undefined) {
				break;
			}
			const listMatch = itemLine.match(/^\s*-\s*(.+?)\s*$/);
			if (!listMatch) {
				break;
			}
			const itemValue = listMatch[1];
			if (!itemValue) {
				break;
			}
			classes.push(stripQuotes(itemValue));
			i = j;
		}
	}

	return [...new Set(classes.map((value) => value.trim()).filter(Boolean))];
}

function parseInlineCssClasses(value: string): string[] {
	const trimmed = value.trim();

	if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
		const inner = trimmed.slice(1, -1);
		return inner
			.split(",")
			.map((part) => stripQuotes(part.trim()))
			.filter(Boolean);
	}

	return trimmed
		.split(/[,\s]+/)
		.map((part) => stripQuotes(part.trim()))
		.filter(Boolean);
}

function stripQuotes(value: string): string {
	return value.replace(/^['"]|['"]$/g, "");
}
