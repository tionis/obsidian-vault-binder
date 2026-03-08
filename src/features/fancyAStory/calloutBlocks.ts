export interface ParsedCalloutBlock {
	calloutType: string;
	metadata: string[];
	title: string | null;
	depth: number;
	startLine: number;
	endLine: number;
	rawHeader: string;
	bodyLines: string[];
}

const CALLOUT_HEADER_REGEX = /^(\s*(?:>\s*)+)\[!([^\]|]+)(?:\|([^\]]+))?\](?:[+-])?(?:\s+(.*))?\s*$/i;

export function parseTopLevelCalloutBlocks(markdown: string): ParsedCalloutBlock[] {
	const lines = markdown.split(/\r?\n/);
	const blocks: ParsedCalloutBlock[] = [];

	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		if (line === undefined) {
			continue;
		}

		const headerMatch = line.match(CALLOUT_HEADER_REGEX);
		if (!headerMatch) {
			continue;
		}

		const depth = getQuoteDepth(headerMatch[1]);
		if (depth !== 1) {
			continue;
		}

		const calloutType = headerMatch[2]?.trim().toLowerCase();
		if (!calloutType) {
			continue;
		}

		const metadata = splitMetadata(headerMatch[3]);
		const title = headerMatch[4]?.trim() || null;
		const bodyLines: string[] = [];
		let endLine = i + 1;

		for (let j = i + 1; j < lines.length; j += 1) {
			const bodyLine = lines[j];
			if (bodyLine === undefined) {
				break;
			}

			if (!startsWithQuoteDepth(bodyLine, depth)) {
				break;
			}

			if (bodyLine.trim().length === 0) {
				// We keep purely empty lines if they actually have the quote depth,
				// but startsWithQuoteDepth already handles that.
				// Wait, if it's strictly empty "", startsWithQuoteDepth will return false.
				bodyLines.push("");
				endLine = j + 1;
				continue;
			}

			bodyLines.push(stripQuoteDepth(bodyLine, depth));
			endLine = j + 1;
		}

		blocks.push({
			calloutType,
			metadata,
			title,
			depth,
			startLine: i + 1,
			endLine,
			rawHeader: line.trim(),
			bodyLines,
		});

		i = endLine - 1;
	}

	return blocks;
}

function splitMetadata(rawMetadata: string | undefined): string[] {
	if (!rawMetadata) {
		return [];
	}

	return rawMetadata
		.trim()
		.split(/\s+/)
		.map((token) => token.toLowerCase())
		.filter(Boolean);
}

function getQuoteDepth(quotePrefix: string | undefined): number {
	if (!quotePrefix) {
		return 0;
	}
	const matches = quotePrefix.match(/>/g);
	return matches ? matches.length : 0;
}

function startsWithQuoteDepth(line: string, depth: number): boolean {
	let cursor = 0;
	let consumed = 0;

	while (consumed < depth) {
		while (cursor < line.length && (line[cursor] === " " || line[cursor] === "\t")) {
			cursor += 1;
		}

		if (line[cursor] !== ">") {
			return false;
		}

		cursor += 1;
		while (cursor < line.length && line[cursor] === " ") {
			cursor += 1;
		}

		consumed += 1;
	}

	return true;
}

function stripQuoteDepth(line: string, depth: number): string {
	let cursor = 0;
	let consumed = 0;

	while (consumed < depth && cursor < line.length) {
		while (cursor < line.length && (line[cursor] === " " || line[cursor] === "\t")) {
			cursor += 1;
		}
		if (line[cursor] === ">") {
			cursor += 1;
		}
		while (cursor < line.length && line[cursor] === " ") {
			cursor += 1;
		}
		consumed += 1;
	}

	return line.slice(cursor);
}
