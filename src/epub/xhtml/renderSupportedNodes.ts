import type {
	CaptionedImageNode,
	ConversationNode,
	LetterNode,
	PageBreakNode,
	PoemNode,
	QuotationNode,
	SupportedNode,
	TimelineNode,
} from "../../features/fancyAStory/supportedNodes";

export function renderSupportedNodesAsXhtml(nodes: SupportedNode[], title = "Feature preview"): string {
	const body = nodes.map((node) => renderNode(node)).join("\n");
	return buildXhtmlDocument(title, body);
}

function renderNode(node: SupportedNode): string {
	if (node.type === "captionedImage") {
		return renderCaptionedImageNode(node);
	}

	if (node.type === "quotation") {
		return renderQuotationNode(node);
	}

	if (node.type === "conversation") {
		return renderConversationNode(node);
	}

	if (node.type === "timeline") {
		return renderTimelineNode(node);
	}

	if (node.type === "letter") {
		return renderLetterNode(node);
	}

	if (node.type === "poem") {
		return renderPoemNode(node);
	}

	if (node.type === "pageBreak") {
		return renderPageBreakNode(node);
	}

	return "";
}

function renderCaptionedImageNode(node: CaptionedImageNode): string {
	const imageRefHtml = node.imageRef
		? `<p class="vb-image-ref">Image reference: ${escapeHtml(node.imageRef)}</p>`
		: '<p class="vb-image-ref vb-image-missing">Image reference not found</p>';

	return `<figure class="vb-caption" data-line="${node.line}">
${imageRefHtml}
<figcaption>${escapeHtml(node.caption)}</figcaption>
</figure>`;
}

function renderQuotationNode(node: QuotationNode): string {
	const citation = node.citation ? `<cite>${escapeHtml(node.citation)}</cite>` : "";
	return `<blockquote class="vb-quotation vb-quotation-${escapeHtml(node.variant)}" data-line="${node.line}">
<p>${escapeHtml(node.text)}</p>
${citation}
</blockquote>`;
}

function renderConversationNode(node: ConversationNode): string {
	const turns = node.turns
		.map(
			(turn) => `<div class="vb-turn">
<p class="vb-speaker">${escapeHtml(turn.speaker)}</p>
<p class="vb-utterance">${escapeHtml(turn.text)}</p>
</div>`
		)
		.join("\n");

	return `<section class="vb-conversation vb-conversation-${escapeHtml(node.variant)}" data-line="${node.line}">
${turns}
</section>`;
}

function renderTimelineNode(node: TimelineNode): string {
	const items = node.entries
		.map((entry) => {
			const title = entry.title ? `<h4>${escapeHtml(entry.title)}</h4>` : "";
			const body = entry.body ? `<p>${escapeHtml(entry.body)}</p>` : "";
			return `<li class="vb-timeline-entry">${title}${body}</li>`;
		})
		.join("\n");

	const orientation = node.horizontal ? "horizontal" : "vertical";
	const numbering = node.numbered ? "numbered" : "plain";

	return `<section class="vb-timeline vb-timeline-${orientation} vb-timeline-${numbering}" data-line="${node.line}">
<ol>
${items}
</ol>
</section>`;
}

function renderLetterNode(node: LetterNode): string {
	const title = node.title ? `<h3>${escapeHtml(node.title)}</h3>` : "";
	const paragraphs = node.body
		.split(/\r?\n/)
		.map((line) => `<p>${escapeHtml(line)}</p>`)
		.join("\n");

	return `<section class="vb-letter" data-line="${node.line}">
${title}
${paragraphs}
</section>`;
}

function renderPoemNode(node: PoemNode): string {
	const title = node.title ? `<h3>${escapeHtml(node.title)}</h3>` : "";
	const body = node.body
		.split(/\r?\n/)
		.map((line) => escapeHtml(line))
		.join("<br/>");
	const citation = node.citation ? `<cite>${escapeHtml(node.citation)}</cite>` : "";

	return `<section class="vb-poem vb-poem-${escapeHtml(node.variant)}" data-line="${node.line}">
${title}
<p class="vb-poem-body">${body}</p>
${citation}
</section>`;
}

function renderPageBreakNode(node: PageBreakNode): string {
	return `<hr class="vb-page-break vb-page-break-${escapeHtml(node.size)}" data-line="${node.line}" />`;
}

function buildXhtmlDocument(title: string, body: string): string {
	return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
body { font-family: Georgia, "Times New Roman", serif; line-height: 1.4; margin: 1.2rem; }
.vb-caption { border: 1px solid #ddd; margin: 0 0 1rem 0; padding: 0.5rem; }
.vb-caption figcaption { font-style: italic; margin-top: 0.4rem; }
.vb-image-ref { font-size: 0.9rem; margin: 0; }
.vb-image-missing { color: #8a0000; }
.vb-quotation { border-left: 4px solid #999; margin: 0 0 1rem 0; padding: 0.4rem 0.8rem; }
.vb-quotation cite { color: #555; display: block; margin-top: 0.4rem; text-align: right; }
.vb-conversation { border: 1px solid #ccc; margin: 0 0 1rem 0; padding: 0.7rem; }
.vb-turn + .vb-turn { margin-top: 0.6rem; }
.vb-speaker { font-weight: 700; margin: 0 0 0.15rem 0; }
.vb-utterance { margin: 0; }
.vb-timeline { margin: 0 0 1rem 0; }
.vb-timeline ol { margin: 0; padding-left: 1.3rem; }
.vb-timeline-entry + .vb-timeline-entry { margin-top: 0.6rem; }
.vb-timeline-entry h4 { margin: 0 0 0.15rem 0; font-size: 1rem; }
.vb-timeline-entry p { margin: 0; }
.vb-letter { border: 1px solid #ddd; margin: 0 0 1rem 0; padding: 0.8rem; }
.vb-letter h3 { margin: 0 0 0.5rem 0; }
.vb-letter p { margin: 0 0 0.5rem 0; }
.vb-poem { border: 1px dashed #bbb; margin: 0 0 1rem 0; padding: 0.8rem; text-align: center; }
.vb-poem h3 { margin: 0 0 0.5rem 0; font-size: 1rem; }
.vb-poem-body { margin: 0; white-space: normal; }
.vb-poem cite { display: block; margin-top: 0.5rem; color: #555; }
.vb-page-break { border: 0; border-top: 2px dotted #aaa; margin: 1.2rem 0; }
.vb-page-break-thin { margin: 0.8rem 0; }
.vb-page-break-large { margin: 1.8rem 0; }
.vb-page-break-x-large { margin: 2.6rem 0; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}
