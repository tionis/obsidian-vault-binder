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
	noIcon: boolean;
	noFancy: boolean;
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

export interface ClueNode {
	type: "clue";
	line: number;
	title: string | null;
	body: string;
	tapeVariant: string;
	paperVariant: string;
	textureEffect: string | null;
}

export interface HeroImageNode {
	type: "heroImage";
	line: number;
	calloutType: string;
	title: string | null;
	imageRef: string | null;
	body: string;
	blur: boolean;
	grayscale: boolean;
	wide: boolean;
}

export interface PolaroidNode {
	type: "polaroid";
	line: number;
	title: string | null;
	imageRef: string | null;
	body: string;
	alignment: "default" | "left" | "right" | "float-left" | "float-right";
}

export interface AnnotatedImageNode {
	type: "annotatedImage";
	line: number;
	tooltip: string | null;
	imageRef: string | null;
	body: string;
}

export interface GridTextItem {
	type: "text";
	span: number;
	text: string;
}

export interface GridImageItem {
	type: "image";
	span: number;
	imageRef: string;
}

export interface GridCalloutItem {
	type: "callout";
	span: number;
	calloutType: string;
	title: string | null;
	body: string;
}

export type GridItem = GridTextItem | GridImageItem | GridCalloutItem;

export interface GridNode {
	type: "grid";
	line: number;
	columns: number;
	items: GridItem[];
}

export interface MasonryItem {
	imageRef: string;
	linkTarget: string | null;
}

export interface MasonryNode {
	type: "masonry";
	line: number;
	horizontal: boolean;
	columnCount: number | null;
	items: MasonryItem[];
}

export interface NoteBackgroundNode {
	type: "noteBackground";
	line: number;
	className: "background-img" | "bg-img";
}

export interface BannerNode {
	type: "banner";
	line: number;
	variants: string[];
	imageRef: string | null;
}

export interface FooterImageNode {
	type: "footerImage";
	line: number;
	variants: string[];
	imageRef: string | null;
	backgroundMode: boolean;
}

export interface NoteAccentNode {
	type: "noteAccent";
	line: number;
	variant: string;
}

export interface DensityModeNode {
	type: "densityMode";
	line: number;
}

export interface ThreadedListNode {
	type: "threadedList";
	line: number;
}

export interface AutopsySection {
	id: string;
	line: number;
	metadata: string[];
	title: string | null;
	body: string;
	checklist: string[];
	tables: MarkdownTable[];
}

export interface AutopsyNode {
	type: "autopsy";
	line: number;
	sections: AutopsySection[];
}

export interface AsideNode {
	type: "aside";
	line: number;
	variant: "default" | "left" | "right";
	content: string;
	source: "html-aside" | "inline-tag";
}

export interface MovieScriptDialogueLine {
	parenthetical: string | null;
	text: string;
}

export interface MovieScriptSceneBlock {
	type: "scene";
	line: number;
	text: string;
}

export interface MovieScriptActionBlock {
	type: "action";
	line: number;
	text: string;
}

export interface MovieScriptTransitionBlock {
	type: "transition";
	line: number;
	text: string;
}

export interface MovieScriptDialogueBlock {
	type: "dialogue";
	line: number;
	character: string;
	lines: MovieScriptDialogueLine[];
}

export type MovieScriptBlock =
	| MovieScriptSceneBlock
	| MovieScriptActionBlock
	| MovieScriptTransitionBlock
	| MovieScriptDialogueBlock;

export interface MovieScriptNode {
	type: "movieScript";
	line: number;
	blocks: MovieScriptBlock[];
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
	| ClueNode
	| HeroImageNode
	| PolaroidNode
	| AnnotatedImageNode
	| GridNode
	| MasonryNode
	| NoteBackgroundNode
	| BannerNode
	| FooterImageNode
	| NoteAccentNode
	| DensityModeNode
	| ThreadedListNode
	| AutopsyNode
	| AsideNode
	| MovieScriptNode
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
	"clue",
	"full-width-image",
	"full-w-img",
	"fwi",
	"full-width-panoramic-image-:jack_o_lantern:",
	"fwpi-jol",
	"polaroid",
	"tooltip",
	"grid",
	"masonry",
	"autopsy",
	"letter",
	"poem",
	"page-break",
]);

const HERO_IMAGE_CALLOUT_TYPES = new Set([
	"full-width-image",
	"full-w-img",
	"fwi",
	"full-width-panoramic-image-:jack_o_lantern:",
	"fwpi-jol",
]);

const IMAGE_EMBED_REGEX = /!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/;
const LINKED_IMAGE_EMBED_REGEX = /^\[!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\]\(([^)]+)\)\s*$/;
const CITE_TAG_REGEX = /<cite>([\s\S]*?)<\/cite>/i;
const NESTED_CALLOUT_REGEX = /^\s*>\s*\[!([^\]|]+)(?:\|([^\]]+))?\](?:[+-])?(?:\s+(.*))?\s*$/i;
const SPEAKER_LINE_REGEX = /^\s*\*\*(.+?)\*\*\s*$/;
const UNORDERED_LIST_ITEM_REGEX = /^(\s*)[-*+]\s+(.+?)\s*$/;
const MARKDOWN_HEADING_REGEX = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/;
const TASK_LIST_ITEM_REGEX = /^\s*-\s+\[(?: |x|X)\]\s+(.+?)\s*$/;
const SPAN_WED_REGEX = /<span\s+class=(["'])wed\1[^>]*>\s*<\/span>/gi;
const TAG_WED_REGEX = /(^|\s)#wed\b/gi;
const NBSP_REGEX = /&nbsp;|\u00a0/gi;
const HTML_ASIDE_REGEX = /<aside\b[^>]*>([\s\S]*?)<\/aside>/gi;
const INLINE_ASIDE_REGEX = /<(?:s|span)\b([^>]*?)>([\s\S]*?)<\/(?:s|span)>/gi;
const CLASS_ATTRIBUTE_REGEX = /\bclass=(["'])(.*?)\1/i;

export function parseSupportedFancyStoryNodes(markdown: string): SupportedNode[] {
	const { frontmatter, body } = splitFrontmatter(markdown);
	const cssClasses = frontmatter ? parseCssClassesFromFrontmatter(frontmatter) : [];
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

		if (block.calloutType === "clue") {
			nodes.push(parseClueNode(block));
			continue;
		}

		if (HERO_IMAGE_CALLOUT_TYPES.has(block.calloutType)) {
			nodes.push(parseHeroImageNode(block));
			continue;
		}

		if (block.calloutType === "polaroid") {
			nodes.push(parsePolaroidNode(block));
			continue;
		}

		if (block.calloutType === "tooltip") {
			nodes.push(parseAnnotatedImageNode(block));
			continue;
		}

		if (block.calloutType === "grid") {
			nodes.push(parseGridNode(block));
			continue;
		}

		if (block.calloutType === "masonry") {
			nodes.push(parseMasonryNode(block));
			continue;
		}

		if (block.calloutType === "autopsy") {
			nodes.push(parseAutopsyNode(block));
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

	const asideNodes = parseAsideNodes(body);
	if (asideNodes.length > 0) {
		nodes.push(...asideNodes);
	}

	const hasFamilyTreeClass = cssClasses.some((cssClass) => cssClass.toLowerCase() === "family-tree");
	if (hasFamilyTreeClass) {
		const cssFamilyTreeNode = parseFamilyTreeCssClassNode(body);
		if (cssFamilyTreeNode) {
			nodes.push(cssFamilyTreeNode);
		}
	}

	const hasMovieScriptClass = cssClasses.some((cssClass) => cssClass.toLowerCase() === "movie-script");
	if (hasMovieScriptClass) {
		const movieScriptNode = parseMovieScriptNode(body);
		if (movieScriptNode) {
			nodes.push(movieScriptNode);
		}
	}

	const cssClassFeatureNodes = parseCssClassFeatureNodes(cssClasses, body);
	if (cssClassFeatureNodes.length > 0) {
		nodes.push(...cssClassFeatureNodes);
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
		noIcon: block.metadata.includes("no-icon"),
		noFancy: block.metadata.includes("no-fancy"),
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

function parseClueNode(block: ParsedCalloutBlock): ClueNode {
	const tapeVariant = block.metadata.find((value) => value.startsWith("tape-")) ?? "tape-a";
	const paperVariant = block.metadata.find((value) => value.startsWith("paper-")) ?? "paper-a";
	let textureEffect =
		block.metadata.find((value) => value === "torn" || value === "ripped" || value.startsWith("ripped-")) ??
		null;

	if (textureEffect === "ripped") {
		textureEffect = "ripped-a";
	}

	return {
		type: "clue",
		line: block.startLine,
		title: normalizeTitleText(block.title),
		body: buildNormalizedBody(block.bodyLines),
		tapeVariant,
		paperVariant,
		textureEffect,
	};
}

function parseHeroImageNode(block: ParsedCalloutBlock): HeroImageNode {
	const image = findFirstImageEmbedWithIndex(block.bodyLines);
	const usedLines = new Set<number>();

	if (image) {
		usedLines.add(image.index);
	}

	return {
		type: "heroImage",
		line: block.startLine,
		calloutType: block.calloutType,
		title: block.metadata.includes("no-title") ? null : normalizeTitleText(block.title),
		imageRef: image?.embed.ref ?? null,
		body: buildNormalizedBody(collectUnmarkedLines(block.bodyLines, usedLines).lines),
		blur: block.metadata.includes("blur"),
		grayscale: block.metadata.includes("grayscale"),
		wide: block.metadata.includes("wide"),
	};
}

function parsePolaroidNode(block: ParsedCalloutBlock): PolaroidNode {
	const image = findFirstImageEmbedWithIndex(block.bodyLines);
	const usedLines = new Set<number>();

	if (image) {
		usedLines.add(image.index);
	}

	return {
		type: "polaroid",
		line: block.startLine,
		title: normalizeTitleText(block.title),
		imageRef: image?.embed.ref ?? null,
		body: buildNormalizedBody(collectUnmarkedLines(block.bodyLines, usedLines).lines),
		alignment: resolvePolaroidAlignment(block.metadata),
	};
}

function parseAnnotatedImageNode(block: ParsedCalloutBlock): AnnotatedImageNode {
	const image = findFirstImageEmbedWithIndex(block.bodyLines);
	const usedLines = new Set<number>();

	if (image) {
		usedLines.add(image.index);
	}

	return {
		type: "annotatedImage",
		line: block.startLine,
		tooltip: normalizeTitleText(block.title),
		imageRef: image?.embed.ref ?? null,
		body: buildNormalizedBody(collectUnmarkedLines(block.bodyLines, usedLines).lines),
	};
}

function parseGridNode(block: ParsedCalloutBlock): GridNode {
	const columns = parseColumnMetadata(block.metadata, 3, 2, 6);
	const nestedBlocks = parseTopLevelCalloutBlocks(block.bodyLines.join("\n")).sort(
		(left, right) => left.startLine - right.startLine
	);
	const usedLines = new Set<number>();
	const positionedItems: Array<{ line: number; item: GridItem }> = [];

	for (const nested of nestedBlocks) {
		markLineRange(usedLines, nested.startLine, nested.endLine);
		positionedItems.push({
			line: nested.startLine,
			item: {
				type: "callout",
				span: parseSpanMetadata(nested.metadata),
				calloutType: nested.calloutType,
				title: normalizeTitleText(nested.title),
				body: buildNormalizedBody(nested.bodyLines),
			},
		});
	}

	const remaining = collectUnmarkedLines(block.bodyLines, usedLines);
	for (const segment of splitLineSegments(remaining.lines, remaining.indexes)) {
		if (segment.lines.length === 1) {
			const image = parseImageEmbed(segment.lines[0] ?? "");
			if (image) {
				positionedItems.push({
					line: segment.firstLine + 1,
					item: {
						type: "image",
						span: 1,
						imageRef: image.ref,
					},
				});
				continue;
			}
		}

		const text = buildNormalizedBody(segment.lines);
		if (text.length === 0) {
			continue;
		}

		positionedItems.push({
			line: segment.firstLine + 1,
			item: {
				type: "text",
				span: 1,
				text,
			},
		});
	}

	positionedItems.sort((left, right) => left.line - right.line);

	return {
		type: "grid",
		line: block.startLine,
		columns,
		items: positionedItems.map((entry) => entry.item),
	};
}

function parseMasonryNode(block: ParsedCalloutBlock): MasonryNode {
	const items: MasonryItem[] = [];

	for (const line of block.bodyLines) {
		const parsed = parseMasonryImageItem(line);
		if (parsed) {
			items.push(parsed);
		}
	}

	return {
		type: "masonry",
		line: block.startLine,
		horizontal: block.metadata.includes("horizontal"),
		columnCount: parseColumnMetadata(block.metadata, null, 2, 9),
		items,
	};
}

function parseAutopsyNode(block: ParsedCalloutBlock): AutopsyNode {
	const nestedBlocks = parseTopLevelCalloutBlocks(block.bodyLines.join("\n")).sort(
		(left, right) => left.startLine - right.startLine
	);

	const sections: AutopsySection[] = nestedBlocks.map((nested) => ({
		id: nested.calloutType,
		line: block.startLine + nested.startLine - 1,
		metadata: [...nested.metadata],
		title: normalizeTitleText(nested.title),
		body: buildNormalizedBody(nested.bodyLines),
		checklist: parseTaskListItems(nested.bodyLines),
		tables: parseAllMarkdownTables(nested.bodyLines),
	}));

	return {
		type: "autopsy",
		line: block.startLine,
		sections,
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

function parseAsideNodes(body: string): AsideNode[] {
	const nodes: AsideNode[] = [];
	const htmlAsideMatcher = new RegExp(HTML_ASIDE_REGEX.source, "gi");
	const inlineAsideMatcher = new RegExp(INLINE_ASIDE_REGEX.source, "gi");

	let htmlMatch: RegExpExecArray | null;
	while ((htmlMatch = htmlAsideMatcher.exec(body)) !== null) {
		const content = normalizeNbsp((htmlMatch[1] ?? "").trim());
		if (content.length === 0) {
			continue;
		}

		nodes.push({
			type: "aside",
			line: lineNumberFromIndex(body, htmlMatch.index),
			variant: "default",
			content,
			source: "html-aside",
		});
	}

	let inlineMatch: RegExpExecArray | null;
	while ((inlineMatch = inlineAsideMatcher.exec(body)) !== null) {
		const attributes = inlineMatch[1] ?? "";
		const content = normalizeNbsp((inlineMatch[2] ?? "").trim());
		if (content.length === 0) {
			continue;
		}

		const classValue = attributes.match(CLASS_ATTRIBUTE_REGEX)?.[2] ?? "";
		const classes = classValue
			.split(/\s+/)
			.map((token) => token.toLowerCase())
			.filter(Boolean);
		const variant: AsideNode["variant"] = classes.includes("aside-left")
			? "left"
			: classes.includes("aside-right")
				? "right"
				: "default";

		if (variant === "default") {
			continue;
		}

		nodes.push({
			type: "aside",
			line: lineNumberFromIndex(body, inlineMatch.index),
			variant,
			content,
			source: "inline-tag",
		});
	}

	nodes.sort((left, right) => left.line - right.line);
	return nodes;
}

function parseMovieScriptNode(body: string): MovieScriptNode | null {
	const lines = body.split(/\r?\n/);
	const allCalloutBlocks = parseTopLevelCalloutBlocks(body);
	const calloutByStartLine = new Map<number, ParsedCalloutBlock>();
	for (const block of allCalloutBlocks) {
		calloutByStartLine.set(block.startLine, block);
	}

	const blocks: MovieScriptBlock[] = [];
	let lineNumber = 1;

	while (lineNumber <= lines.length) {
		const callout = calloutByStartLine.get(lineNumber);
		if (callout) {
			if (callout.calloutType === "transition") {
				const text = normalizeMovieScriptText(callout.title ?? buildNormalizedBody(callout.bodyLines)).toUpperCase();
				if (text.length > 0) {
					blocks.push({
						type: "transition",
						line: callout.startLine,
						text,
					});
				}
			}

			if (callout.calloutType === "character") {
				const dialogue = parseMovieScriptDialogue(callout);
				if (dialogue) {
					blocks.push(dialogue);
				}
			}

			lineNumber = callout.endLine + 1;
			continue;
		}

		const line = lines[lineNumber - 1];
		if (line === undefined || line.trim().length === 0) {
			lineNumber += 1;
			continue;
		}

		const headingMatch = line.match(MARKDOWN_HEADING_REGEX);
		if (headingMatch?.[1]) {
			const sceneText = normalizeMovieScriptText(headingMatch[1]).toUpperCase();
			if (sceneText.length > 0) {
				blocks.push({
					type: "scene",
					line: lineNumber,
					text: sceneText,
				});
			}
			lineNumber += 1;
			continue;
		}

		const actionLines: string[] = [line];
		let cursor = lineNumber + 1;

		while (cursor <= lines.length) {
			if (calloutByStartLine.has(cursor)) {
				break;
			}

			const nextLine = lines[cursor - 1];
			if (nextLine === undefined || nextLine.trim().length === 0) {
				break;
			}
			if (MARKDOWN_HEADING_REGEX.test(nextLine)) {
				break;
			}

			actionLines.push(nextLine);
			cursor += 1;
		}

		const actionText = normalizeMovieScriptText(actionLines.join(" "));
		if (actionText.length > 0) {
			blocks.push({
				type: "action",
				line: lineNumber,
				text: actionText,
			});
		}

		lineNumber = cursor;
	}

	if (blocks.length === 0) {
		return null;
	}

	return {
		type: "movieScript",
		line: blocks[0]?.line ?? 1,
		blocks,
	};
}

function parseMovieScriptDialogue(block: ParsedCalloutBlock): MovieScriptDialogueBlock | null {
	const nestedParentheticals = parseTopLevelCalloutBlocks(block.bodyLines.join("\n")).filter(
		(nested) => nested.calloutType === "parenthetical"
	);
	const usedLines = new Set<number>();
	const lines: MovieScriptDialogueLine[] = [];

	for (const parentheticalBlock of nestedParentheticals) {
		markLineRange(usedLines, parentheticalBlock.startLine, parentheticalBlock.endLine);
	}

	const parenthetical = nestedParentheticals
		.map((nested) => normalizeMovieScriptText(nested.title ?? buildNormalizedBody(nested.bodyLines)))
		.filter((value) => value.length > 0)
		.join(" ");
	const dialogueText = normalizeMovieScriptText(collectUnmarkedLines(block.bodyLines, usedLines).lines.join(" "));

	if (dialogueText.length === 0 && parenthetical.length === 0) {
		return null;
	}

	lines.push({
		parenthetical: parenthetical.length > 0 ? parenthetical : null,
		text: dialogueText,
	});

	const character = normalizeMovieScriptText(block.title ?? "Character").toUpperCase();

	return {
		type: "dialogue",
		line: block.startLine,
		character: character.length > 0 ? character : "CHARACTER",
		lines,
	};
}

function parseCssClassFeatureNodes(cssClasses: string[], body: string): SupportedNode[] {
	if (cssClasses.length === 0) {
		return [];
	}

	const normalizedClasses = cssClasses.map((cssClass) => cssClass.toLowerCase());
	const nodes: SupportedNode[] = [];

	const backgroundClass = normalizedClasses.find((cssClass) => cssClass === "background-img" || cssClass === "bg-img");
	if (backgroundClass === "background-img" || backgroundClass === "bg-img") {
		nodes.push({
			type: "noteBackground",
			line: 1,
			className: backgroundClass,
		});
	}

	const bannerClasses = normalizedClasses.filter(
		(cssClass) => cssClass === "banner" || cssClass.startsWith("banner-")
	);
	if (bannerClasses.length > 0) {
		nodes.push({
			type: "banner",
			line: 1,
			variants: [...new Set(bannerClasses)],
			imageRef: findFirstImageRefInBody(body),
		});
	}

	const footerClasses = normalizedClasses.filter(
		(cssClass) =>
			cssClass === "footer-img" ||
			cssClass.startsWith("footer-img-") ||
			cssClass === "footer-background" ||
			cssClass === "footer-bg"
	);
	if (footerClasses.length > 0) {
		nodes.push({
			type: "footerImage",
			line: 1,
			variants: [...new Set(footerClasses)],
			imageRef: findLastImageRefInBody(body),
			backgroundMode: footerClasses.includes("footer-background") || footerClasses.includes("footer-bg"),
		});
	}

	const noteAccentClass = normalizedClasses.find((cssClass) => /^note-accent-[1-6]$/.test(cssClass));
	if (noteAccentClass) {
		nodes.push({
			type: "noteAccent",
			line: 1,
			variant: noteAccentClass,
		});
	}

	if (normalizedClasses.includes("compact")) {
		nodes.push({
			type: "densityMode",
			line: 1,
		});
	}

	if (normalizedClasses.includes("bullet-threading")) {
		nodes.push({
			type: "threadedList",
			line: 1,
		});
	}

	return nodes;
}

function parseColumnMetadata(
	metadata: string[],
	fallback: number,
	min: number,
	max: number
): number;
function parseColumnMetadata(
	metadata: string[],
	fallback: null,
	min: number,
	max: number
): number | null;
function parseColumnMetadata(
	metadata: string[],
	fallback: number | null,
	min: number,
	max: number
): number | null {
	const token = metadata.find((value) => /^col-\d+$/.test(value));
	if (!token) {
		return fallback;
	}

	const value = Number.parseInt(token.slice(4), 10);
	if (Number.isNaN(value)) {
		return fallback;
	}

	return Math.max(min, Math.min(max, value));
}

function parseSpanMetadata(metadata: string[]): number {
	const token = metadata.find((value) => /^span-\d+$/.test(value));
	if (!token) {
		return 1;
	}

	const value = Number.parseInt(token.slice(5), 10);
	if (Number.isNaN(value)) {
		return 1;
	}

	return Math.max(1, Math.min(6, value));
}

function splitLineSegments(
	lines: string[],
	indexes: number[]
): Array<{ lines: string[]; firstLine: number }> {
	const segments: Array<{ lines: string[]; firstLine: number }> = [];
	let currentLines: string[] = [];
	let firstLine = -1;

	const flush = (): void => {
		if (currentLines.length === 0 || firstLine < 0) {
			currentLines = [];
			firstLine = -1;
			return;
		}

		segments.push({
			lines: [...currentLines],
			firstLine,
		});
		currentLines = [];
		firstLine = -1;
	};

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		const originalIndex = indexes[index];
		if (line === undefined || originalIndex === undefined) {
			continue;
		}

		if (line.trim().length === 0) {
			flush();
			continue;
		}

		if (currentLines.length === 0) {
			firstLine = originalIndex;
		}
		currentLines.push(line);
	}

	flush();
	return segments;
}

function parseMasonryImageItem(line: string): MasonryItem | null {
	const linkedMatch = line.trim().match(LINKED_IMAGE_EMBED_REGEX);
	if (linkedMatch?.[1] && linkedMatch[3]) {
		return {
			imageRef: linkedMatch[1].trim(),
			linkTarget: normalizeLinkTarget(linkedMatch[3]),
		};
	}

	const image = parseImageEmbed(line);
	if (!image) {
		return null;
	}

	return {
		imageRef: image.ref,
		linkTarget: null,
	};
}

function normalizeLinkTarget(value: string): string {
	const trimmed = value.trim();
	if (trimmed.startsWith("<") && trimmed.endsWith(">") && trimmed.length > 2) {
		return trimmed.slice(1, -1).trim();
	}
	return trimmed;
}

function findFirstImageRefInBody(body: string): string | null {
	const lines = body.split(/\r?\n/);
	for (const line of lines) {
		const image = parseMasonryImageItem(line);
		if (image) {
			return image.imageRef;
		}
	}
	return null;
}

function findLastImageRefInBody(body: string): string | null {
	const lines = body.split(/\r?\n/);
	for (let index = lines.length - 1; index >= 0; index -= 1) {
		const line = lines[index];
		if (line === undefined) {
			continue;
		}
		const image = parseMasonryImageItem(line);
		if (image) {
			return image.imageRef;
		}
	}
	return null;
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

function lineNumberFromIndex(content: string, index: number): number {
	let line = 1;
	for (let cursor = 0; cursor < index; cursor += 1) {
		if (content[cursor] === "\n") {
			line += 1;
		}
	}
	return line;
}

function normalizeMovieScriptText(value: string): string {
	return stripInlineFormatting(normalizeNbsp(value).replace(/\s+/g, " ").trim());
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

function parseAllMarkdownTables(lines: string[]): MarkdownTable[] {
	const tables: MarkdownTable[] = [];
	let cursor = 0;

	while (cursor < lines.length) {
		const remainder = lines.slice(cursor);
		const parsed = parseFirstMarkdownTable(remainder);
		if (!parsed.table || parsed.usedLineIndexes.size === 0) {
			cursor += 1;
			continue;
		}

		tables.push(parsed.table);
		const consumed = Math.max(...parsed.usedLineIndexes) + 1;
		cursor += consumed;
	}

	return tables;
}

function parseTaskListItems(lines: string[]): string[] {
	return lines
		.map((line) => line.match(TASK_LIST_ITEM_REGEX)?.[1]?.trim() ?? "")
		.filter((value) => value.length > 0);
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

function findFirstImageEmbedWithIndex(
	lines: string[]
): { embed: { ref: string; altTokens: string[] }; index: number } | null {
	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		if (line === undefined) {
			continue;
		}

		const embed = parseImageEmbed(line);
		if (embed) {
			return { embed, index };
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

function resolvePolaroidAlignment(metadata: string[]): PolaroidNode["alignment"] {
	if (metadata.includes("left")) {
		return "left";
	}
	if (metadata.includes("right")) {
		return "right";
	}
	if (metadata.includes("float-left")) {
		return "float-left";
	}
	if (metadata.includes("float-right")) {
		return "float-right";
	}
	return "default";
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
