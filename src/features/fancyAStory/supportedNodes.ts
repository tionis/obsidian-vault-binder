import { parseCssClassesFromFrontmatter, splitFrontmatter } from "./frontmatter";
import { parseTopLevelCalloutBlocks, type ParsedCalloutBlock } from "./calloutBlocks";

export interface CaptionedImageNode {
	type: "captionedImage";
	line: number;
	caption: string;
	imageRef: string | null;
}

export interface QuotationNode {
	type: "quotation";
	line: number;
	variant: "cite" | "quote" | "cite-fas" | "quote-fas";
	text: string;
	citation: string | null;
}

export interface ConversationTurn {
	speaker: string;
	text: string;
}

export interface ConversationNode {
	type: "conversation";
	line: number;
	variant: "conversation" | "conversation-outline" | "conversation-minimalist";
	turns: ConversationTurn[];
}

export interface TimelineEntry {
	title: string | null;
	body: string;
	metadata: string[];
}

export interface TimelineNode {
	type: "timeline";
	line: number;
	horizontal: boolean;
	numbered: boolean;
	entries: TimelineEntry[];
}

export interface LetterNode {
	type: "letter";
	line: number;
	title: string | null;
	body: string;
}

export interface PoemNode {
	type: "poem";
	line: number;
	variant: "default" | "frame" | "floral";
	title: string | null;
	body: string;
	citation: string | null;
}

export interface PageBreakNode {
	type: "pageBreak";
	line: number;
	size: "default" | "thin" | "large" | "x-large";
}

export interface MarkdownTable {
	headers: string[] | null;
	rows: string[][];
}

export interface DataHeaderNode {
	type: "dataHeader";
	line: number;
	variant: "default" | "pf2" | "nested-header";
	metadata: string[];
	titleParts: string[];
	iconRef: string | null;
	iconNoBorder: boolean;
	table: MarkdownTable | null;
	body: string;
}

export interface EmailField {
	label: string;
	value: string | null;
	separator: boolean;
}

export interface EmailNode {
	type: "email";
	line: number;
	metadata: string[];
	fields: EmailField[];
	body: string;
}

export interface InfoboxNode {
	type: "infobox";
	line: number;
	metadata: string[];
	alignment: "left" | "center" | "right" | "full-width";
	titleStyle: "default" | "h1";
	title: string | null;
	corners: boolean;
	hideTableHeader: boolean;
	coverImageRef: string | null;
	iconImageRef: string | null;
	backgroundImageRef: string | null;
	table: MarkdownTable | null;
	body: string;
	footer: string | null;
}

export interface FamilyTreePerson {
	name: string;
	spouseWithFirstChild: boolean;
	children: FamilyTreePerson[];
}

export interface FamilyTreeNode {
	type: "familyTree";
	line: number;
	source: "callout" | "cssclass";
	roots: FamilyTreePerson[];
}

export type SupportedNode =
	| CaptionedImageNode
	| QuotationNode
	| ConversationNode
	| TimelineNode
	| LetterNode
	| PoemNode
	| PageBreakNode
	| DataHeaderNode
	| EmailNode
	| InfoboxNode
	| FamilyTreeNode;

const SUPPORTED_CALLOUT_TYPES = new Set([
	"caption",
	"cite",
	"quote",
	"cite-fas",
	"quote-fas",
	"conversation",
	"conversation-outline",
	"conversation-minimalist",
	"timeline",
	"data-header",
	"email",
	"fas-infobox",
	"infobox",
	"family-tree",
	"letter",
	"poem",
	"page-break",
]);

const IMAGE_EMBED_REGEX = /!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/;
const CITE_TAG_REGEX = /<cite>([\s\S]*?)<\/cite>/i;
const NESTED_CALLOUT_REGEX = /^\s*>\s*\[!([^\]|]+)(?:\|([^\]]+))?\](?:[+-])?(?:\s+(.*))?\s*$/i;
const SPEAKER_LINE_REGEX = /^\s*\*\*(.+?)\*\*\s*$/;
const UNORDERED_LIST_ITEM_REGEX = /^(\s*)[-*+]\s+(.+?)\s*$/;
const MARKDOWN_HEADING_REGEX = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/;
const SPAN_WED_REGEX = /<span\s+class=(["'])wed\1[^>]*>\s*<\/span>/gi;
const TAG_WED_REGEX = /(^|\s)#wed\b/gi;
const NBSP_REGEX = /&nbsp;|\u00a0/gi;

export function parseSupportedFancyStoryNodes(markdown: string): SupportedNode[] {
	const { frontmatter, body } = splitFrontmatter(markdown);
	const blocks = parseTopLevelCalloutBlocks(body).filter((block) =>
		SUPPORTED_CALLOUT_TYPES.has(block.calloutType)
	);

	const nodes: SupportedNode[] = [];

	for (const block of blocks) {
		if (block.calloutType === "caption") {
			nodes.push(parseCaptionNode(block));
			continue;
		}

		if (
			block.calloutType === "cite" ||
			block.calloutType === "quote" ||
			block.calloutType === "cite-fas" ||
			block.calloutType === "quote-fas"
		) {
			nodes.push(parseQuotationNode(block));
			continue;
		}

		if (
			block.calloutType === "conversation" ||
			block.calloutType === "conversation-outline" ||
			block.calloutType === "conversation-minimalist"
		) {
			nodes.push(parseConversationNode(block));
			continue;
		}

		if (block.calloutType === "timeline") {
			nodes.push(parseTimelineNode(block));
			continue;
		}

		if (block.calloutType === "data-header") {
			nodes.push(parseDataHeaderNode(block));
			continue;
		}

		if (block.calloutType === "email") {
			nodes.push(parseEmailNode(block));
			continue;
		}

		if (block.calloutType === "fas-infobox" || block.calloutType === "infobox") {
			nodes.push(parseInfoboxNode(block));
			continue;
		}

		if (block.calloutType === "family-tree") {
			nodes.push(parseFamilyTreeCalloutNode(block));
			continue;
		}

		if (block.calloutType === "letter") {
			nodes.push(parseLetterNode(block));
			continue;
		}

		if (block.calloutType === "poem") {
			nodes.push(parsePoemNode(block));
			continue;
		}

		if (block.calloutType === "page-break") {
			nodes.push(parsePageBreakNode(block));
		}
	}

	if (frontmatter) {
		const cssClasses = parseCssClassesFromFrontmatter(frontmatter);
		const hasFamilyTreeClass = cssClasses.some((cssClass) => cssClass.toLowerCase() === "family-tree");
		if (hasFamilyTreeClass) {
			const cssFamilyTreeNode = parseFamilyTreeCssClassNode(body);
			if (cssFamilyTreeNode) {
				nodes.push(cssFamilyTreeNode);
			}
		}
	}

	return nodes;
}

function parseCaptionNode(block: ParsedCalloutBlock): CaptionedImageNode {
	let imageRef: string | null = null;
	for (const line of block.bodyLines) {
		const match = line.match(IMAGE_EMBED_REGEX);
		if (match?.[1]) {
			imageRef = match[1].trim();
			break;
		}
	}

	return {
		type: "captionedImage",
		line: block.startLine,
		caption: block.title ?? "Caption",
		imageRef,
	};
}

function parseQuotationNode(block: ParsedCalloutBlock): QuotationNode {
	const rawBody = block.bodyLines.join("\n");
	const citationMatch = rawBody.match(CITE_TAG_REGEX);
	const citation = citationMatch?.[1]?.trim() ?? null;
	const text = rawBody
		.replace(CITE_TAG_REGEX, "")
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean)
		.join(" ");

	return {
		type: "quotation",
		line: block.startLine,
		variant: block.calloutType as QuotationNode["variant"],
		text,
		citation,
	};
}

function parseConversationNode(block: ParsedCalloutBlock): ConversationNode {
	const turns: ConversationTurn[] = [];
	let currentSpeaker: string | null = null;
	let currentLines: string[] = [];

	const flushTurn = (): void => {
		if (!currentSpeaker) {
			currentLines = [];
			return;
		}

		turns.push({
			speaker: currentSpeaker,
			text: currentLines.map((line) => line.trim()).filter(Boolean).join(" "),
		});
		currentSpeaker = null;
		currentLines = [];
	};

	for (const line of block.bodyLines) {
		const speakerMatch = line.match(SPEAKER_LINE_REGEX);
		if (speakerMatch?.[1]) {
			flushTurn();
			currentSpeaker = speakerMatch[1].trim();
			continue;
		}

		if (!currentSpeaker) {
			continue;
		}

		currentLines.push(line);
	}

	flushTurn();

	return {
		type: "conversation",
		line: block.startLine,
		variant: block.calloutType as ConversationNode["variant"],
		turns,
	};
}

function parseTimelineNode(block: ParsedCalloutBlock): TimelineNode {
	const entries: TimelineEntry[] = [];
	let currentEntry: TimelineEntry | null = null;

	const flushEntry = (): void => {
		if (!currentEntry) {
			return;
		}
		currentEntry.body = currentEntry.body.trim();
		if (currentEntry.title || currentEntry.body) {
			entries.push(currentEntry);
		}
		currentEntry = null;
	};

	const newEntry = (title: string | null, metadata: string[]): TimelineEntry => ({
		title,
		metadata,
		body: "",
	});

	for (const line of block.bodyLines) {
		const nested = line.match(NESTED_CALLOUT_REGEX);
		if (nested) {
			flushEntry();
			const metadata = nested[2]
				? nested[2].split(/\s+/).map((value) => value.toLowerCase()).filter(Boolean)
				: [];
			const title = nested[3]?.trim() || null;
			currentEntry = newEntry(title, metadata);
			continue;
		}

		const normalized = line.trim();
		if (!normalized) {
			continue;
		}

		if (!currentEntry) {
			currentEntry = newEntry(null, []);
		}

		currentEntry.body = currentEntry.body.length > 0 ? `${currentEntry.body} ${normalized}` : normalized;
	}

	flushEntry();

	return {
		type: "timeline",
		line: block.startLine,
		horizontal: block.metadata.includes("horizontal"),
		numbered: block.metadata.includes("numbered"),
		entries,
	};
}

function parseLetterNode(block: ParsedCalloutBlock): LetterNode {
	const body = block.bodyLines
		.map((line) => line.trim())
		.filter(Boolean)
		.join("\n");

	return {
		type: "letter",
		line: block.startLine,
		title: block.title,
		body,
	};
}

function parsePoemNode(block: ParsedCalloutBlock): PoemNode {
	const rawBody = block.bodyLines.join("\n");
	const citationMatch = rawBody.match(CITE_TAG_REGEX);
	const citation = citationMatch?.[1]?.trim() ?? null;
	const body = rawBody
		.replace(CITE_TAG_REGEX, "")
		.split(/\r?\n/)
		.map((line) => line.trimEnd())
		.filter((line) => line.trim().length > 0)
		.join("\n");

	let variant: PoemNode["variant"] = "default";
	if (block.metadata.includes("frame")) {
		variant = "frame";
	}
	if (block.metadata.includes("floral")) {
		variant = "floral";
	}

	return {
		type: "poem",
		line: block.startLine,
		variant,
		title: block.title,
		body,
		citation,
	};
}

function parsePageBreakNode(block: ParsedCalloutBlock): PageBreakNode {
	let size: PageBreakNode["size"] = "default";
	if (block.metadata.includes("thin")) {
		size = "thin";
	} else if (block.metadata.includes("large")) {
		size = "large";
	} else if (block.metadata.includes("x-large")) {
		size = "x-large";
	}

	return {
		type: "pageBreak",
		line: block.startLine,
		size,
	};
}

function parseDataHeaderNode(block: ParsedCalloutBlock): DataHeaderNode {
	const usedLines = new Set<number>();
	const nestedBlocks = parseNestedBlocks(block);
	const headerBlock = nestedBlocks.find((nested) => nested.calloutType === "header");

	let variant: DataHeaderNode["variant"] = block.metadata.includes("pf2") ? "pf2" : "default";
	let iconRef: string | null = null;
	let iconNoBorder = false;
	let table: MarkdownTable | null = null;
	let titleParts = extractHeaderTitleParts(block.title);

	if (headerBlock) {
		variant = "nested-header";
		markLineRange(usedLines, headerBlock.startLine, headerBlock.endLine);

		const nestedIcon = findFirstImageEmbed(headerBlock.bodyLines);
		if (nestedIcon) {
			iconRef = nestedIcon.ref;
			iconNoBorder =
				nestedIcon.altTokens.includes("no-border") || headerBlock.metadata.includes("no-border");
		}

		table = parseFirstMarkdownTable(headerBlock.bodyLines).table;
		if (titleParts.length === 0 && headerBlock.title) {
			titleParts = extractHeaderTitleParts(headerBlock.title);
		}
	} else {
		for (let index = 0; index < block.bodyLines.length; index += 1) {
			const line = block.bodyLines[index];
			if (line === undefined) {
				continue;
			}

			const image = parseImageEmbed(line);
			if (!image || !image.altTokens.includes("icon")) {
				continue;
			}

			if (!iconRef) {
				iconRef = image.ref;
				iconNoBorder = image.altTokens.includes("no-border");
			}
			usedLines.add(index);
		}

		const availableForTable = collectUnmarkedLines(block.bodyLines, usedLines);
		const parsedTable = parseFirstMarkdownTable(availableForTable.lines);
		table = parsedTable.table;
		for (const localIndex of parsedTable.usedLineIndexes) {
			const originalIndex = availableForTable.indexes[localIndex];
			if (originalIndex !== undefined) {
				usedLines.add(originalIndex);
			}
		}
	}

	const body = buildNormalizedBody(collectUnmarkedLines(block.bodyLines, usedLines).lines);

	return {
		type: "dataHeader",
		line: block.startLine,
		variant,
		metadata: [...block.metadata],
		titleParts,
		iconRef,
		iconNoBorder,
		table,
		body,
	};
}

function parseEmailNode(block: ParsedCalloutBlock): EmailNode {
	const nestedBlocks = parseNestedBlocks(block).sort((left, right) => left.startLine - right.startLine);
	const fieldBlocks = collectLeadingNestedBlocks(block.bodyLines, nestedBlocks);
	const usedLines = new Set<number>();

	const fields = fieldBlocks.map((nested) => {
		markLineRange(usedLines, nested.startLine, nested.endLine);
		const valueText = buildNormalizedBody(nested.bodyLines);
		const value = valueText.trim().length > 0 ? valueText : null;

		return {
			label: stripInlineFormatting(nested.title ?? nested.calloutType),
			value,
			separator: nested.metadata.includes("sep"),
		};
	});

	const body = buildNormalizedBody(collectUnmarkedLines(block.bodyLines, usedLines).lines);

	return {
		type: "email",
		line: block.startLine,
		metadata: [...block.metadata],
		fields,
		body,
	};
}

function parseInfoboxNode(block: ParsedCalloutBlock): InfoboxNode {
	const usedLines = new Set<number>();
	const nestedBlocks = parseNestedBlocks(block);
	const footerBlock = nestedBlocks.find((nested) => nested.calloutType === "footer");
	let footer: string | null = null;

	if (footerBlock) {
		markLineRange(usedLines, footerBlock.startLine, footerBlock.endLine);
		footer = buildNormalizedBody(footerBlock.bodyLines) || null;
	}

	let coverImageRef: string | null = null;
	let iconImageRef: string | null = null;
	let backgroundImageRef: string | null = null;

	for (let index = 0; index < block.bodyLines.length; index += 1) {
		const line = block.bodyLines[index];
		if (line === undefined || usedLines.has(index)) {
			continue;
		}

		const image = parseImageEmbed(line);
		if (!image) {
			continue;
		}

		if (image.altTokens.includes("cover")) {
			coverImageRef = image.ref;
			usedLines.add(index);
			continue;
		}

		if (image.altTokens.includes("icon")) {
			iconImageRef = image.ref;
			usedLines.add(index);
			continue;
		}

		if (image.altTokens.includes("background")) {
			backgroundImageRef = image.ref;
			usedLines.add(index);
		}
	}

	const hideTableHeader = block.metadata.includes("no-th") || block.metadata.includes("no-thead");
	const availableForTable = collectUnmarkedLines(block.bodyLines, usedLines);
	const parsedTable = parseFirstMarkdownTable(availableForTable.lines, hideTableHeader);
	for (const localIndex of parsedTable.usedLineIndexes) {
		const originalIndex = availableForTable.indexes[localIndex];
		if (originalIndex !== undefined) {
			usedLines.add(originalIndex);
		}
	}

	let title = block.metadata.includes("no-title") ? null : normalizeTitleText(block.title);
	if (!title) {
		const remainingLines = collectUnmarkedLines(block.bodyLines, usedLines);
		const heading = findFirstHeading(remainingLines.lines);
		if (heading) {
			title = heading.title;
			const originalIndex = remainingLines.indexes[heading.localIndex];
			if (originalIndex !== undefined) {
				usedLines.add(originalIndex);
			}
		}
	}

	const alignment = resolveInfoboxAlignment(block.metadata);
	const body = buildNormalizedBody(collectUnmarkedLines(block.bodyLines, usedLines).lines);

	return {
		type: "infobox",
		line: block.startLine,
		metadata: [...block.metadata],
		alignment,
		titleStyle: block.metadata.includes("h1-title") ? "h1" : "default",
		title,
		corners: block.metadata.includes("corners"),
		hideTableHeader,
		coverImageRef,
		iconImageRef,
		backgroundImageRef,
		table: parsedTable.table,
		body,
		footer,
	};
}

function parseFamilyTreeCalloutNode(block: ParsedCalloutBlock): FamilyTreeNode {
	const parsed = parseFamilyTreeRoots(block.bodyLines, block.startLine);

	return {
		type: "familyTree",
		line: parsed.firstLine ?? block.startLine,
		source: "callout",
		roots: parsed.roots,
	};
}

function parseFamilyTreeCssClassNode(body: string): FamilyTreeNode | null {
	const parsed = parseFamilyTreeRoots(body.split(/\r?\n/), 0);
	if (parsed.roots.length === 0) {
		return null;
	}

	return {
		type: "familyTree",
		line: parsed.firstLine ?? 1,
		source: "cssclass",
		roots: parsed.roots,
	};
}

function parseNestedBlocks(block: ParsedCalloutBlock): ParsedCalloutBlock[] {
	return parseTopLevelCalloutBlocks(block.bodyLines.join("\n"));
}

function collectLeadingNestedBlocks(
	bodyLines: string[],
	nestedBlocks: ParsedCalloutBlock[]
): ParsedCalloutBlock[] {
	const selected: ParsedCalloutBlock[] = [];
	let cursor = 0;

	for (const nested of nestedBlocks) {
		while (cursor < bodyLines.length) {
			const line = bodyLines[cursor];
			if (line === undefined || line.trim().length === 0) {
				cursor += 1;
				continue;
			}
			break;
		}

		if (nested.startLine - 1 !== cursor) {
			break;
		}

		selected.push(nested);
		cursor = nested.endLine;
	}

	return selected;
}

function collectUnmarkedLines(
	lines: string[],
	usedLines: Set<number>
): { lines: string[]; indexes: number[] } {
	const keptLines: string[] = [];
	const indexes: number[] = [];

	for (let index = 0; index < lines.length; index += 1) {
		if (usedLines.has(index)) {
			continue;
		}

		const line = lines[index];
		if (line === undefined) {
			continue;
		}

		keptLines.push(line);
		indexes.push(index);
	}

	return { lines: keptLines, indexes };
}

function markLineRange(usedLines: Set<number>, startLine: number, endLine: number): void {
	for (let index = startLine - 1; index < endLine; index += 1) {
		if (index >= 0) {
			usedLines.add(index);
		}
	}
}

function buildNormalizedBody(lines: string[]): string {
	const normalized = lines.map((line) => normalizeNbsp(line).trimEnd());

	while (normalized.length > 0) {
		const first = normalized[0];
		if (first === undefined || first.trim().length > 0) {
			break;
		}
		normalized.shift();
	}

	while (normalized.length > 0) {
		const last = normalized[normalized.length - 1];
		if (last === undefined || last.trim().length > 0) {
			break;
		}
		normalized.pop();
	}

	return normalized.join("\n");
}

function normalizeNbsp(value: string): string {
	return value.replace(NBSP_REGEX, " ");
}

function parseFirstMarkdownTable(
	lines: string[],
	hideHeader = false
): { table: MarkdownTable | null; usedLineIndexes: Set<number> } {
	for (let start = 0; start < lines.length; start += 1) {
		const firstLine = lines[start];
		if (firstLine === undefined) {
			continue;
		}

		const firstRow = parseMarkdownTableRow(firstLine);
		if (!firstRow) {
			continue;
		}

		const rawRows: string[][] = [firstRow];
		const rowIndexes: number[] = [start];

		for (let cursor = start + 1; cursor < lines.length; cursor += 1) {
			const rowLine = lines[cursor];
			if (rowLine === undefined) {
				break;
			}

			const row = parseMarkdownTableRow(rowLine);
			if (!row) {
				break;
			}

			rawRows.push(row);
			rowIndexes.push(cursor);
		}

		const separatorRow = rawRows[1];
		if (!separatorRow || !isMarkdownTableSeparatorRow(separatorRow)) {
			continue;
		}

		const columnCount = rawRows.reduce((max, row) => Math.max(max, row.length), 0);
		const normalizedRows = rawRows.map((row) => normalizeTableRow(row, columnCount));
		const headerRow = normalizedRows[0] ?? [];
		const dataRows = normalizedRows.slice(2);

		const tableRows = hideHeader ? [headerRow, ...dataRows] : dataRows;
		const table: MarkdownTable = {
			headers: hideHeader ? null : headerRow,
			rows: tableRows,
		};

		return {
			table,
			usedLineIndexes: new Set(rowIndexes),
		};
	}

	return { table: null, usedLineIndexes: new Set() };
}

function parseMarkdownTableRow(line: string): string[] | null {
	const trimmed = line.trim();
	if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
		return null;
	}

	return trimmed
		.slice(1, -1)
		.split("|")
		.map((cell) => normalizeNbsp(cell).trim());
}

function isMarkdownTableSeparatorRow(row: string[]): boolean {
	if (row.length === 0) {
		return false;
	}

	return row.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function normalizeTableRow(row: string[], columnCount: number): string[] {
	const normalized = [...row];
	while (normalized.length < columnCount) {
		normalized.push("");
	}
	return normalized;
}

function parseImageEmbed(line: string): { ref: string; altTokens: string[] } | null {
	const match = line.match(IMAGE_EMBED_REGEX);
	if (!match) {
		return null;
	}

	const ref = match[1]?.trim();
	if (!ref) {
		return null;
	}

	const altText = match[2]?.trim() ?? "";
	const altTokens = altText
		.split(/\s+/)
		.map((token) => token.toLowerCase())
		.filter(Boolean);

	return {
		ref,
		altTokens,
	};
}

function findFirstImageEmbed(lines: string[]): { ref: string; altTokens: string[] } | null {
	for (const line of lines) {
		const image = parseImageEmbed(line);
		if (image) {
			return image;
		}
	}

	return null;
}

function extractHeaderTitleParts(rawTitle: string | null): string[] {
	if (!rawTitle) {
		return [];
	}

	const matchedParts = rawTitle.match(/\*\*[^*]+\*\*|\*[^*]+\*|#[^\s]+|`[^`]+`/g);
	if (matchedParts && matchedParts.length > 0) {
		return matchedParts.map((part) => stripInlineFormatting(part)).filter(Boolean);
	}

	const normalized = stripInlineFormatting(rawTitle);
	return normalized.length > 0 ? [normalized] : [];
}

function stripInlineFormatting(value: string): string {
	return value
		.replace(/^#{1,6}\s+/, "")
		.replace(/^\*\*|\*\*$/g, "")
		.replace(/^\*|\*$/g, "")
		.replace(/^`|`$/g, "")
		.trim();
}

function normalizeTitleText(title: string | null): string | null {
	if (!title) {
		return null;
	}
	const normalized = stripInlineFormatting(title);
	return normalized.length > 0 ? normalized : null;
}

function findFirstHeading(lines: string[]): { localIndex: number; title: string } | null {
	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		if (line === undefined) {
			continue;
		}

		const match = line.match(MARKDOWN_HEADING_REGEX);
		const heading = match?.[1]?.trim();
		if (!heading) {
			continue;
		}

		return {
			localIndex: index,
			title: stripInlineFormatting(heading),
		};
	}

	return null;
}

function resolveInfoboxAlignment(metadata: string[]): InfoboxNode["alignment"] {
	if (metadata.includes("full-width")) {
		return "full-width";
	}
	if (metadata.includes("left")) {
		return "left";
	}
	if (metadata.includes("center")) {
		return "center";
	}
	return "right";
}

function parseFamilyTreeRoots(
	lines: string[],
	lineOffset: number
): { roots: FamilyTreePerson[]; firstLine: number | null } {
	const roots: FamilyTreePerson[] = [];
	let firstLine: number | null = null;
	const stack: Array<{ indent: number; node: FamilyTreePerson }> = [];

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		if (line === undefined) {
			continue;
		}

		const match = line.match(UNORDERED_LIST_ITEM_REGEX);
		if (!match) {
			stack.length = 0;
			continue;
		}

		const indentation = countIndentWidth(match[1] ?? "");
		const rawName = match[2]?.trim();
		if (!rawName) {
			continue;
		}

		if (firstLine === null) {
			firstLine = lineOffset + index + 1;
		}

		const person: FamilyTreePerson = {
			name: stripSpouseMarkers(rawName),
			spouseWithFirstChild: hasSpouseMarker(rawName),
			children: [],
		};

		while (stack.length > 0) {
			const parent = stack[stack.length - 1];
			if (!parent || indentation > parent.indent) {
				break;
			}
			stack.pop();
		}

		const parent = stack[stack.length - 1];
		if (parent) {
			parent.node.children.push(person);
		} else {
			roots.push(person);
		}

		stack.push({ indent: indentation, node: person });
	}

	return { roots, firstLine };
}

function hasSpouseMarker(value: string): boolean {
	return /(^|\s)#wed\b/i.test(value) || /<span\s+class=(["'])wed\1[^>]*>\s*<\/span>/i.test(value);
}

function stripSpouseMarkers(value: string): string {
	const stripped = value.replace(TAG_WED_REGEX, " ").replace(SPAN_WED_REGEX, " ").replace(/\s+/g, " ").trim();
	return stripped.length > 0 ? stripped : "Unknown";
}

function countIndentWidth(value: string): number {
	return value.replace(/\t/g, "    ").length;
}
