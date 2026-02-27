import { splitFrontmatter } from "./frontmatter";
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

export type SupportedNode =
	| CaptionedImageNode
	| QuotationNode
	| ConversationNode
	| TimelineNode;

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
]);

const IMAGE_EMBED_REGEX = /!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/;
const CITE_TAG_REGEX = /<cite>([\s\S]*?)<\/cite>/i;
const NESTED_CALLOUT_REGEX = /^\s*>\s*\[!([^\]|]+)(?:\|([^\]]+))?\](?:[+-])?(?:\s+(.*))?\s*$/i;
const SPEAKER_LINE_REGEX = /^\s*\*\*(.+?)\*\*\s*$/;

export function parseSupportedFancyStoryNodes(markdown: string): SupportedNode[] {
	const { body } = splitFrontmatter(markdown);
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
