import type {
	AnnotatedImageNode,
	AsideNode,
	AutopsyNode,
	BannerNode,
	CaptionedImageNode,
	ClueNode,
	ConversationNode,
	DataHeaderNode,
	EmailNode,
	FamilyTreeNode,
	FooterImageNode,
	GridNode,
	HeroImageNode,
	InfoboxNode,
	LetterNode,
	MarkdownTable,
	MasonryNode,
	MovieScriptBlock,
	MovieScriptNode,
	NoteAccentNode,
	NoteBackgroundNode,
	PageBreakNode,
	PolaroidNode,
	PoemNode,
	QuotationNode,
	SupportedNode,
	ThreadedListNode,
	TimelineNode,
} from "../../features/fancyAStory/supportedNodes";

export interface XhtmlRenderOptions {
	resolveImageRef?: (imageRef: string) => string | null;
	resolveNoteLink?: (linkTarget: string) => string | null;
}

interface RenderContext {
	resolveImageRef?: (imageRef: string) => string | null;
	resolveNoteLink?: (linkTarget: string) => string | null;
}

export function renderSupportedNodesAsXhtml(
	nodes: SupportedNode[],
	title = "Feature preview",
	options: XhtmlRenderOptions = {}
): string {
	const context: RenderContext = {
		resolveImageRef: options.resolveImageRef,
		resolveNoteLink: options.resolveNoteLink,
	};
	const body = nodes.map((node) => renderNode(node, context)).join("\n");
	return buildXhtmlDocument(title, body);
}

function renderNode(node: SupportedNode, context: RenderContext): string {
	if (node.type === "captionedImage") {
		return renderCaptionedImageNode(node, context);
	}

	if (node.type === "quotation") {
		return renderQuotationNode(node, context);
	}

	if (node.type === "conversation") {
		return renderConversationNode(node, context);
	}

	if (node.type === "timeline") {
		return renderTimelineNode(node, context);
	}

	if (node.type === "letter") {
		return renderLetterNode(node, context);
	}

	if (node.type === "poem") {
		return renderPoemNode(node, context);
	}

	if (node.type === "pageBreak") {
		return renderPageBreakNode(node);
	}

	if (node.type === "clue") {
		return renderClueNode(node, context);
	}

	if (node.type === "heroImage") {
		return renderHeroImageNode(node, context);
	}

	if (node.type === "polaroid") {
		return renderPolaroidNode(node, context);
	}

	if (node.type === "annotatedImage") {
		return renderAnnotatedImageNode(node, context);
	}

	if (node.type === "grid") {
		return renderGridNode(node, context);
	}

	if (node.type === "masonry") {
		return renderMasonryNode(node, context);
	}

	if (node.type === "noteBackground") {
		return renderNoteBackgroundNode(node);
	}

	if (node.type === "banner") {
		return renderBannerNode(node, context);
	}

	if (node.type === "footerImage") {
		return renderFooterImageNode(node, context);
	}

	if (node.type === "noteAccent") {
		return renderNoteAccentNode(node);
	}

	if (node.type === "densityMode") {
		return renderDensityModeNode();
	}

	if (node.type === "threadedList") {
		return renderThreadedListNode(node);
	}

	if (node.type === "autopsy") {
		return renderAutopsyNode(node, context);
	}

	if (node.type === "aside") {
		return renderAsideNode(node, context);
	}

	if (node.type === "movieScript") {
		return renderMovieScriptNode(node, context);
	}

	if (node.type === "dataHeader") {
		return renderDataHeaderNode(node, context);
	}

	if (node.type === "email") {
		return renderEmailNode(node, context);
	}

	if (node.type === "infobox") {
		return renderInfoboxNode(node, context);
	}

	if (node.type === "familyTree") {
		return renderFamilyTreeNode(node);
	}

	return "";
}

function renderCaptionedImageNode(node: CaptionedImageNode, context: RenderContext): string {
	const imageRefHtml = renderImageFromRef(node.imageRef, context, {
		missingLabel: "Image reference not found",
		unresolvedPrefix: "Image reference: ",
		altText: node.caption || "Captioned image",
	});

	return `<figure class="vb-caption" data-line="${node.line}">
${imageRefHtml}
<figcaption>${escapeHtml(node.caption)}</figcaption>
</figure>`;
}

function renderQuotationNode(node: QuotationNode, context: RenderContext): string {
	const citation = node.citation ? `<cite>${renderInlineMarkdown(node.citation, context)}</cite>` : "";
	return `<blockquote class="vb-quotation vb-quotation-${escapeHtml(node.variant)}" data-line="${node.line}">
<p>${renderInlineMarkdown(node.text, context)}</p>
${citation}
</blockquote>`;
}

function renderConversationNode(node: ConversationNode, context: RenderContext): string {
	const turns = node.turns
		.map(
			(turn) => `<div class="vb-turn">
<p class="vb-speaker">${renderInlineMarkdown(turn.speaker, context)}</p>
<p class="vb-utterance">${renderInlineMarkdown(turn.text, context)}</p>
</div>`
		)
		.join("\n");

	return `<section class="vb-conversation vb-conversation-${escapeHtml(node.variant)}" data-line="${node.line}">
${turns}
</section>`;
}

function renderTimelineNode(node: TimelineNode, context: RenderContext): string {
	const items = node.entries
		.filter((entry) => !entry.metadata.includes("skip"))
		.map((entry, index) => {
			const title = entry.title ? `<h4 class="vb-timeline-title">${renderInlineMarkdown(entry.title, context)}</h4>` : "";
			const body = entry.body ? `<div class="vb-timeline-body">${renderParagraphs(entry.body, context)}</div>` : "";
			const entryClasses = [
				"vb-timeline-entry",
				entry.metadata.includes("no-icon") ? "vb-timeline-entry-no-icon" : "",
				entry.metadata.includes("no-fancy") ? "vb-timeline-entry-no-fancy" : "",
			]
				.filter(Boolean)
				.join(" ");
			const marker = node.numbered ? `<span class="vb-timeline-number">${index + 1}</span>` : '<span class="vb-timeline-dot"></span>';
			return `<li class="${entryClasses}">
<div class="vb-timeline-marker">${marker}</div>
<div class="vb-timeline-content">${title}${body}</div>
</li>`;
		})
		.join("\n");

	const orientation = node.horizontal ? "horizontal" : "vertical";
	const numbering = node.numbered ? "numbered" : "plain";
	const options = [
		node.noIcon ? "vb-timeline-no-icon" : "",
		node.noFancy ? "vb-timeline-no-fancy" : "",
	]
		.filter(Boolean)
		.join(" ");

	return `<section class="vb-timeline vb-timeline-${orientation} vb-timeline-${numbering} ${options}" data-line="${node.line}">
<ol class="vb-timeline-list">
${items}
</ol>
</section>`;
}

function renderLetterNode(node: LetterNode, context: RenderContext): string {
	const title = node.title ? `<h3>${renderInlineMarkdown(node.title, context)}</h3>` : "";
	const paragraphs = node.body
		.split(/\r?\n/)
		.map((line) => `<p>${renderInlineMarkdown(line, context)}</p>`)
		.join("\n");

	return `<section class="vb-letter" data-line="${node.line}">
${title}
${paragraphs}
</section>`;
}

function renderPoemNode(node: PoemNode, context: RenderContext): string {
	const title = node.title ? `<h3>${renderInlineMarkdown(node.title, context)}</h3>` : "";
	const body = node.body
		.split(/\r?\n/)
		.map((line) => renderInlineMarkdown(line, context))
		.join("<br/>");
	const citation = node.citation ? `<cite>${renderInlineMarkdown(node.citation, context)}</cite>` : "";

	return `<section class="vb-poem vb-poem-${escapeHtml(node.variant)}" data-line="${node.line}">
${title}
<p class="vb-poem-body">${body}</p>
${citation}
</section>`;
}

function renderPageBreakNode(node: PageBreakNode): string {
	return `<hr class="vb-page-break vb-page-break-${escapeHtml(node.size)}" data-line="${node.line}" />`;
}

function renderClueNode(node: ClueNode, context: RenderContext): string {
	const title = node.title ? `<h4>${renderInlineMarkdown(node.title, context)}</h4>` : "";
	const body = renderParagraphs(node.body, context);
	const texture = node.textureEffect ? ` vb-clue-${escapeHtml(node.textureEffect)}` : "";
	return `<section class="vb-clue vb-${escapeHtml(node.tapeVariant)} vb-${escapeHtml(node.paperVariant)}${texture}" data-line="${node.line}">
${title}
${body}
</section>`;
}

function renderHeroImageNode(node: HeroImageNode, context: RenderContext): string {
	const title = node.title ? `<h3>${renderInlineMarkdown(node.title, context)}</h3>` : "";
	const imageRef = renderImageFromRef(node.imageRef, context, {
		missingLabel: "Image reference not found",
		unresolvedPrefix: "Image reference: ",
		altText: node.title ?? "Hero image",
	});
	const body = renderParagraphs(node.body, context);
	const classes = [
		"vb-hero-image",
		node.blur ? "vb-hero-blur" : "",
		node.grayscale ? "vb-hero-grayscale" : "",
		node.wide ? "vb-hero-wide" : "",
	]
		.filter(Boolean)
		.join(" ");

	return `<figure class="${classes}" data-line="${node.line}">
${title}
${imageRef}
${body}
</figure>`;
}

function renderPolaroidNode(node: PolaroidNode, context: RenderContext): string {
	const title = node.title ? `<h4>${renderInlineMarkdown(node.title, context)}</h4>` : "";
	const imageRef = renderImageFromRef(node.imageRef, context, {
		missingLabel: "Image reference not found",
		unresolvedPrefix: "Image reference: ",
		altText: node.title ?? "Polaroid image",
	});
	const body = renderParagraphs(node.body, context);
	return `<figure class="vb-polaroid vb-polaroid-${escapeHtml(node.alignment)}" data-line="${node.line}">
${imageRef}
${title}
${body}
</figure>`;
}

function renderAnnotatedImageNode(node: AnnotatedImageNode, context: RenderContext): string {
	const imageRef = renderImageFromRef(node.imageRef, context, {
		missingLabel: "Image reference not found",
		unresolvedPrefix: "Image reference: ",
		altText: node.tooltip ?? "Annotated image",
	});
	const tooltip = node.tooltip ? `<figcaption class="vb-tooltip-text">${escapeHtml(node.tooltip)}</figcaption>` : "";
	const body = renderParagraphs(node.body, context);

	return `<figure class="vb-tooltip" data-line="${node.line}">
${imageRef}
${tooltip}
${body}
</figure>`;
}

function renderGridNode(node: GridNode, context: RenderContext): string {
	const items = node.items
		.map((item) => {
			if (item.type === "text") {
				return `<div class="vb-grid-item vb-grid-span-${item.span}">
${renderParagraphs(item.text, context)}
</div>`;
			}

			if (item.type === "image") {
				const image = renderImageFromRef(item.imageRef, context, {
					missingLabel: "Image reference not found",
					unresolvedPrefix: "Image reference: ",
					altText: "Grid image",
				});
				return `<div class="vb-grid-item vb-grid-span-${item.span}">
${image}
</div>`;
			}

			const title = item.title ? `<h4>${renderInlineMarkdown(item.title, context)}</h4>` : "";
			const body = renderParagraphs(item.body, context);
			return `<div class="vb-grid-item vb-grid-callout vb-grid-span-${item.span}">
<p class="vb-grid-callout-type">${escapeHtml(item.calloutType)}</p>
${title}
${body}
</div>`;
		})
		.join("\n");

	return `<section class="vb-grid vb-grid-cols-${node.columns}" data-line="${node.line}">
${items}
</section>`;
}

function renderMasonryNode(node: MasonryNode, context: RenderContext): string {
	const items = node.items
		.map((item) => {
			const link = renderLinkTarget(item.linkTarget, context);
			const image = renderImageFromRef(item.imageRef, context, {
				missingLabel: "Image reference not found",
				unresolvedPrefix: "Image reference: ",
				altText: item.linkTarget ?? "Masonry image",
			});
			return `<figure class="vb-masonry-item">
${image}
${link}
</figure>`;
		})
		.join("\n");
	const classes = [
		"vb-masonry",
		node.horizontal ? "vb-masonry-horizontal" : "vb-masonry-vertical",
		node.columnCount ? `vb-masonry-cols-${node.columnCount}` : "",
	]
		.filter(Boolean)
		.join(" ");

	return `<section class="${classes}" data-line="${node.line}">
${items}
</section>`;
}

function renderLinkTarget(linkTarget: string | null, context: RenderContext): string {
	if (!linkTarget) {
		return "";
	}

	const resolvedHref = context.resolveNoteLink?.(linkTarget) ?? null;
	if (resolvedHref) {
		return `<p class="vb-masonry-link">Link: <a href="${escapeHtml(resolvedHref)}">${escapeHtml(linkTarget)}</a></p>`;
	}

	return `<p class="vb-masonry-link">Link: ${escapeHtml(linkTarget)}</p>`;
}

function renderNoteBackgroundNode(node: NoteBackgroundNode): string {
	return `<section class="vb-note-background" data-line="${node.line}">
<p>Note background class: ${escapeHtml(node.className)}</p>
</section>`;
}

function renderBannerNode(node: BannerNode, context: RenderContext): string {
	const imageRef = renderImageFromRef(node.imageRef, context, {
		missingLabel: "Banner image reference not found",
		unresolvedPrefix: "Banner image reference: ",
		altText: "Banner image",
	});
	const variants = node.variants.map((variant) => `<span>${escapeHtml(variant)}</span>`).join("");

	return `<section class="vb-banner" data-line="${node.line}">
<p class="vb-style-label">Banner classes:</p>
<p class="vb-style-tags">${variants}</p>
${imageRef}
</section>`;
}

function renderFooterImageNode(node: FooterImageNode, context: RenderContext): string {
	const imageRef = renderImageFromRef(node.imageRef, context, {
		missingLabel: "Footer image reference not found",
		unresolvedPrefix: "Footer image reference: ",
		altText: "Footer image",
	});
	const variants = node.variants.map((variant) => `<span>${escapeHtml(variant)}</span>`).join("");
	const backgroundMode = node.backgroundMode ? "<p>Rendered as background mode.</p>" : "";

	return `<section class="vb-footer-image" data-line="${node.line}">
<p class="vb-style-label">Footer classes:</p>
<p class="vb-style-tags">${variants}</p>
${imageRef}
${backgroundMode}
</section>`;
}

function renderNoteAccentNode(node: NoteAccentNode): string {
	return `<section class="vb-note-accent ${escapeHtml(node.variant)}" data-line="${node.line}">
<p>Note accent class: ${escapeHtml(node.variant)}</p>
</section>`;
}

function renderDensityModeNode(): string {
	return `<section class="vb-density-mode" data-line="1">
<p>Compact density mode enabled.</p>
</section>`;
}

function renderThreadedListNode(node: ThreadedListNode): string {
	return `<section class="vb-threaded-list" data-line="${node.line}">
<p>Bullet threading style enabled.</p>
</section>`;
}

function renderAutopsyNode(node: AutopsyNode, context: RenderContext): string {
	const sections = node.sections
		.map((section) => {
			const title = section.title ?? section.id;
			const area = resolveAutopsyArea(section.id);
			const sectionClasses = [
				"vb-autopsy-section",
				`vb-autopsy-${escapeHtml(section.id)}`,
				section.metadata.includes("inline") ? "vb-autopsy-inline" : "",
				section.metadata.includes("hr") ? "vb-autopsy-hr" : "",
				section.metadata.includes("no-dots") ? "vb-autopsy-no-dots" : "",
			]
				.filter(Boolean)
				.join(" ");
			const areaStyle = area ? ` style="grid-area: ${escapeHtml(area)};"` : "";
			const metadata =
				section.metadata.length > 0
					? `<p class="vb-autopsy-meta">${section.metadata.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</p>`
					: "";
			const checklist =
				section.checklist.length > 0
					? `<ul class="vb-autopsy-checklist">
${section.checklist.map((item) => `<li>${renderInlineMarkdown(item, context)}</li>`).join("\n")}
</ul>`
					: "";
			const tables = section.tables
				.map((table, index) =>
					renderMarkdownTable(table, `vb-autopsy-table vb-autopsy-table-${index + 1}`, context)
				)
				.join("\n");
			const body = renderParagraphs(section.body, context);
			return `<section class="${sectionClasses}" data-line="${section.line}"${areaStyle}>
<h4>${escapeHtml(title)}</h4>
${metadata}
${checklist}
${tables}
${body}
</section>`;
		})
		.join("\n");

	return `<section class="vb-autopsy" data-line="${node.line}">
${sections}
</section>`;
}

function resolveAutopsyArea(sectionId: string): string | null {
	const knownAreas: Record<string, string> = {
		decedent: "decedent",
		species: "species",
		gender: "gender",
		age: "age",
		residence: "residence",
		occupation: "occupation",
		circumstances: "circumstances",
		remarks: "remarks",
		description: "description",
		"marks-wounds": "marks-wounds",
		body: "body",
		cause: "cause",
		time: "time",
		recommendations: "recommendations",
		footnote: "footnote",
		date: "date",
		city: "city",
		signature: "signature",
	};

	return knownAreas[sectionId] ?? null;
}

function renderAsideNode(node: AsideNode, context: RenderContext): string {
	const content = node.content
		.split(/\r?\n/)
		.map((line) => renderInlineMarkdown(line, context))
		.join("<br/>");
	return `<aside class="vb-aside vb-aside-${escapeHtml(node.variant)}" data-line="${node.line}">
<p>${content}</p>
</aside>`;
}

function renderMovieScriptNode(node: MovieScriptNode, context: RenderContext): string {
	const blocks = node.blocks.map((block) => renderMovieScriptBlock(block, context)).join("\n");
	return `<section class="vb-movie-script" data-line="${node.line}">
${blocks}
</section>`;
}

function renderMovieScriptBlock(block: MovieScriptBlock, context: RenderContext): string {
	if (block.type === "scene") {
		return `<h3 class="vb-script-scene" data-line="${block.line}">${renderInlineMarkdown(block.text, context)}</h3>`;
	}

	if (block.type === "action") {
		return `<p class="vb-script-action" data-line="${block.line}">${renderInlineMarkdown(block.text, context)}</p>`;
	}

	if (block.type === "transition") {
		const suffix = block.text.endsWith(":") ? "" : ":";
		return `<p class="vb-script-transition" data-line="${block.line}">${renderInlineMarkdown(block.text, context)}${suffix}</p>`;
	}

	const lines = block.lines
		.map((line) => {
			const parenthetical = line.parenthetical
				? `<p class="vb-script-parenthetical">${renderInlineMarkdown(line.parenthetical, context)}</p>`
				: "";
			const dialogue = line.text
				? `<p class="vb-script-dialogue">${renderInlineMarkdown(line.text, context)}</p>`
				: '<p class="vb-script-dialogue">&nbsp;</p>';
			return `${parenthetical}
${dialogue}`;
		})
		.join("\n");

	return `<section class="vb-script-character" data-line="${block.line}">
<p class="vb-script-character-name">${renderInlineMarkdown(block.character, context)}</p>
${lines}
</section>`;
}

function renderDataHeaderNode(node: DataHeaderNode, context: RenderContext): string {
	const variantClass = `vb-data-header-${escapeHtml(node.variant)}`;
	const titleParts = node.titleParts
		.map((part) => `<span class="vb-data-header-part">${renderInlineMarkdown(part, context)}</span>`)
		.join("");
	const title = titleParts.length > 0 ? `<header class="vb-data-header-title">${titleParts}</header>` : "";
	const resolvedIconClass = node.iconNoBorder
		? "vb-embedded-image vb-data-header-icon vb-no-border"
		: "vb-embedded-image vb-data-header-icon";
	const unresolvedIconClass = node.iconNoBorder
		? "vb-data-header-icon vb-no-border"
		: "vb-data-header-icon";
	const icon = renderImageFromRef(node.iconRef, context, {
		missingLabel: "",
		unresolvedPrefix: "Icon: ",
		altText: "Data header icon",
		resolvedClassName: resolvedIconClass,
		unresolvedClassName: unresolvedIconClass,
	});
	const table = node.table ? renderMarkdownTable(node.table, "vb-data-header-table", context) : "";
	const body = renderParagraphs(node.body, context);

	return `<section class="vb-data-header ${variantClass}" data-line="${node.line}">
${title}
${icon}
${table}
${body}
</section>`;
}

function renderEmailNode(node: EmailNode, context: RenderContext): string {
	const fields = node.fields
		.map((field) => {
			const value = field.value
				? field.value
						.split(/\r?\n/)
						.map((line) => renderInlineMarkdown(line, context))
						.join("<br/>")
				: "&nbsp;";
			return `<div class="vb-email-field ${field.separator ? "vb-email-field-separator" : ""}">
<dt>${renderInlineMarkdown(field.label, context)}</dt>
<dd>${value}</dd>
</div>`;
		})
		.join("\n");

	const fieldsHtml = fields.length > 0 ? `<dl class="vb-email-fields">${fields}</dl>` : "";
	const body = renderParagraphs(node.body, context);

	return `<section class="vb-email" data-line="${node.line}">
${fieldsHtml}
${body}
</section>`;
}

function renderInfoboxNode(node: InfoboxNode, context: RenderContext): string {
	const title = node.title
		? `<h3 class="vb-infobox-title vb-infobox-title-${escapeHtml(node.titleStyle)}">${renderInlineMarkdown(node.title, context)}</h3>`
		: "";
	const cover = renderImageFromRef(node.coverImageRef, context, {
		missingLabel: "",
		unresolvedPrefix: "Cover: ",
		altText: node.title ? `${node.title} cover image` : "Infobox cover image",
		resolvedClassName: "vb-embedded-image vb-infobox-cover",
		unresolvedClassName: "vb-infobox-cover",
	});
	const icon = renderImageFromRef(node.iconImageRef, context, {
		missingLabel: "",
		unresolvedPrefix: "Icon: ",
		altText: node.title ? `${node.title} icon image` : "Infobox icon image",
		resolvedClassName: "vb-embedded-image vb-infobox-icon",
		unresolvedClassName: "vb-infobox-icon",
	});
	const background = renderImageFromRef(node.backgroundImageRef, context, {
		missingLabel: "",
		unresolvedPrefix: "Background: ",
		altText: node.title ? `${node.title} background image` : "Infobox background image",
		resolvedClassName: "vb-embedded-image vb-infobox-background",
		unresolvedClassName: "vb-infobox-background",
	});
	const table = node.table ? renderMarkdownTable(node.table, "vb-infobox-table", context) : "";
	const body = renderParagraphs(node.body, context);
	const footer = node.footer
		? `<footer class="vb-infobox-footer">${renderParagraphs(node.footer, context)}</footer>`
		: "";
	const classes = [
		"vb-infobox",
		`vb-infobox-${escapeHtml(node.alignment)}`,
		node.corners ? "vb-infobox-corners" : "",
		node.hideTableHeader ? "vb-infobox-no-header" : "",
	]
		.filter(Boolean)
		.join(" ");

	return `<aside class="${classes}" data-line="${node.line}">
${title}
${cover}
${icon}
${background}
${table}
${body}
${footer}
</aside>`;
}

function renderFamilyTreeNode(node: FamilyTreeNode): string {
	const roots = node.roots.map((root) => renderFamilyTreePerson(root)).join("\n");
	return `<section class="vb-family-tree vb-family-tree-${escapeHtml(node.source)}" data-line="${node.line}">
<ul class="vb-family-list">
${roots}
</ul>
</section>`;
}

function renderFamilyTreePerson(person: FamilyTreeNode["roots"][number]): string {
	let spouse: string | null = null;
	let startIndex = 0;

	if (person.spouseWithFirstChild && person.children.length > 0) {
		const partner = person.children[0];
		spouse = partner?.name ?? null;
		startIndex = 1;
	}

	const descendants = person.children
		.slice(startIndex)
		.map((child) => renderFamilyTreePerson(child))
		.join("\n");
	const spouseHtml = spouse ? `<span class="vb-family-spouse">spouse: ${escapeHtml(spouse)}</span>` : "";
	const childrenHtml =
		descendants.length > 0 ? `<ul class="vb-family-list vb-family-children">${descendants}</ul>` : "";

	return `<li class="vb-family-person">
<span class="vb-family-name">${escapeHtml(person.name)}</span>${spouseHtml}
${childrenHtml}
</li>`;
}

function renderImageFromRef(
	imageRef: string | null,
	context: RenderContext,
	options: {
		missingLabel: string;
		unresolvedPrefix: string;
		altText: string;
		resolvedClassName?: string;
		unresolvedClassName?: string;
	}
): string {
	const resolvedClassName = options.resolvedClassName ?? "vb-embedded-image";
	const unresolvedClassName = options.unresolvedClassName
		? `vb-image-ref ${options.unresolvedClassName}`
		: "vb-image-ref";

	if (!imageRef) {
		if (!options.missingLabel) {
			return "";
		}
		return `<p class="${escapeHtml(unresolvedClassName)} vb-image-missing">${escapeHtml(options.missingLabel)}</p>`;
	}

	const resolvedHref = context.resolveImageRef?.(imageRef) ?? null;
	if (resolvedHref) {
		return `<img class="${escapeHtml(resolvedClassName)}" src="${escapeHtml(resolvedHref)}" alt="${escapeHtml(options.altText)}" />`;
	}

	const unresolvedText = `${options.unresolvedPrefix}${imageRef}`;
	return `<p class="${escapeHtml(unresolvedClassName)}">${escapeHtml(unresolvedText)}</p>`;
}

function renderMarkdownTable(table: MarkdownTable, className: string, context: RenderContext): string {
	const header = table.headers
		? `<thead><tr>${table.headers.map((cell) => `<th>${renderInlineMarkdown(cell, context)}</th>`).join("")}</tr></thead>`
		: "";
	const rows = table.rows
		.map(
			(row) => `<tr>${row.map((cell) => `<td>${renderInlineMarkdown(cell, context)}</td>`).join("")}</tr>`
		)
		.join("\n");
	return `<table class="${className}">
${header}
<tbody>
${rows}
</tbody>
</table>`;
}

function renderParagraphs(body: string, context: RenderContext): string {
	if (body.trim().length === 0) {
		return "";
	}

	return body
		.split(/\r?\n\r?\n/)
		.map((paragraph) => {
			const renderedLines = paragraph
				.split(/\r?\n/)
				.map((line) => renderInlineMarkdown(line, context))
				.join("<br/>");
			return `<p>${renderedLines}</p>`;
		})
		.join("\n");
}

function renderInlineMarkdown(text: string, context: RenderContext): string {
	const tokenRegex = /\[([^\]]+)\]\(([^)]+)\)|\[\[([^\]]+)\]\]|(https?:\/\/[^\s<]+)/g;
	let result = "";
	let lastIndex = 0;
	let match: RegExpExecArray | null = null;

	while ((match = tokenRegex.exec(text)) !== null) {
		const start = match.index;
		const fullMatch = match[0] ?? "";
		result += renderInlinePlainText(text.slice(lastIndex, start));

		if (match[1] && match[2]) {
			const label = match[1].trim();
			const target = normalizeMarkdownLinkTarget(match[2]);
			const href = resolveLinkTarget(target, context);
			if (href) {
				result += `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
			} else {
				result += `<span class="vb-unresolved-link">${escapeHtml(label)}</span>`;
			}
		} else if (match[3]) {
			const inner = match[3].trim();
			const aliasIndex = inner.indexOf("|");
			const target = (aliasIndex >= 0 ? inner.slice(0, aliasIndex) : inner).trim();
			const label = (aliasIndex >= 0 ? inner.slice(aliasIndex + 1) : inner).trim() || target;
			const href = resolveLinkTarget(target, context);
			if (href) {
				result += `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
			} else {
				result += `<span class="vb-unresolved-link">${escapeHtml(label)}</span>`;
			}
		} else if (match[4]) {
			const url = match[4].trim();
			result += `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`;
		} else {
			result += renderInlinePlainText(fullMatch);
		}

		lastIndex = start + fullMatch.length;
	}

	result += renderInlinePlainText(text.slice(lastIndex));
	return result;
}

function resolveLinkTarget(linkTarget: string, context: RenderContext): string | null {
	const trimmed = normalizeInlineLinkTarget(linkTarget);
	if (!trimmed) {
		return null;
	}

	if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
		return trimmed;
	}

	return context.resolveNoteLink?.(trimmed) ?? null;
}

function normalizeInlineLinkTarget(value: string): string {
	let target = value.trim();
	if (target.startsWith("<") && target.endsWith(">")) {
		target = target.slice(1, -1).trim();
	}

	return target;
}

function normalizeMarkdownLinkTarget(value: string): string {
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

function buildXhtmlDocument(title: string, body: string): string {
	return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
body { font-family: Georgia, "Times New Roman", serif; line-height: 1.45; margin: 1.2rem; }
table { border-collapse: collapse; margin: 0 0 1rem 0; table-layout: fixed; width: 100%; }
th, td { overflow-wrap: anywhere; vertical-align: top; word-break: break-word; }
th img, td img { height: auto; max-width: min(100%, 12rem); }
.vb-unresolved-link { color: #7d2f2f; text-decoration: underline dotted; }
.vb-caption { border: 1px solid #ddd; margin: 0 0 1rem 0; padding: 0.5rem; }
.vb-caption figcaption { font-style: italic; margin-top: 0.4rem; }
.vb-embedded-image { display: block; height: auto; margin: 0 0 0.4rem 0; max-width: 100%; }
.vb-image-ref { font-size: 0.9rem; margin: 0; }
.vb-image-missing { color: #8a0000; }
.vb-quotation { border-left: 4px solid #999; margin: 0 0 1rem 0; padding: 0.4rem 0.8rem; }
.vb-quotation cite { color: #555; display: block; margin-top: 0.4rem; text-align: right; }
.vb-conversation { border: 1px solid #ccc; margin: 0 0 1rem 0; padding: 0.7rem; }
.vb-turn + .vb-turn { margin-top: 0.6rem; }
.vb-speaker { font-weight: 700; margin: 0 0 0.15rem 0; }
.vb-utterance { margin: 0; }
.vb-timeline { margin: 0 0 1.2rem 0; position: relative; }
.vb-timeline-list { list-style: none; margin: 0; padding: 0; }
.vb-timeline-vertical .vb-timeline-list { border-left: 2px solid #ddd; margin-left: 0.75rem; padding-left: 1.2rem; }
.vb-timeline-horizontal .vb-timeline-list { display: flex; overflow-x: auto; padding-bottom: 0.5rem; }
.vb-timeline-entry { position: relative; }
.vb-timeline-vertical .vb-timeline-entry + .vb-timeline-entry { margin-top: 1rem; }
.vb-timeline-horizontal .vb-timeline-entry { flex: 0 0 15rem; margin-right: 1rem; border-top: 2px solid #ddd; padding-top: 1rem; }
.vb-timeline-marker { position: absolute; }
.vb-timeline-vertical .vb-timeline-marker { left: -1.7rem; top: 0.2rem; width: 1rem; text-align: center; }
.vb-timeline-horizontal .vb-timeline-marker { top: -1.6rem; left: 0; }
.vb-timeline-dot { background: #999; border-radius: 50%; display: inline-block; height: 0.6rem; width: 0.6rem; }
.vb-timeline-number { background: #eee; border: 1px solid #ccc; border-radius: 50%; display: inline-block; font-size: 0.7rem; height: 1.2rem; line-height: 1.2rem; width: 1.2rem; text-align: center; }
.vb-timeline-title { margin: 0 0 0.2rem 0; font-size: 1rem; }
.vb-timeline-body p { margin: 0; }
.vb-timeline-no-icon .vb-timeline-marker { display: none; }
.vb-timeline-no-icon .vb-timeline-list { border: none; padding-left: 0; }
.vb-letter { border: 1px solid #ddd; margin: 0 0 1rem 0; padding: 0.8rem; background: #faf9f5; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
.vb-letter h3 { margin: 0 0 0.5rem 0; }
.vb-letter p { margin: 0 0 0.5rem 0; }
.vb-poem { border: 1px solid #bbb; margin: 0 0 1.2rem 0; padding: 1rem; text-align: center; background: #fffdfa; }
.vb-poem-frame { border: 4px double #7f8c8d; }
.vb-poem-floral { border: 1px solid #d5c8b5; background-image: linear-gradient(#fbf9f6, #f2eadc); border-radius: 8px; }
.vb-poem h3 { margin: 0 0 0.5rem 0; font-size: 1.1rem; font-style: italic; }
.vb-poem-body { margin: 0; white-space: normal; line-height: 1.6; }
.vb-poem cite { display: block; margin-top: 0.8rem; color: #555; font-size: 0.9rem; }
.vb-page-break { border: 0; border-top: 2px dotted #aaa; margin: 1.2rem 0; }
.vb-page-break-thin { margin: 0.8rem 0; }
.vb-page-break-large { margin: 1.8rem 0; }
.vb-page-break-x-large { margin: 2.6rem 0; }
.vb-clue { border: 1px solid #b8ab93; margin: 0 0 1rem 0; padding: 0.7rem; background: #f9f3e8; }
.vb-clue h4 { margin: 0 0 0.4rem 0; }
.vb-clue-ripped-a, .vb-clue-ripped-b, .vb-clue-ripped-c, .vb-clue-ripped-d { border-style: dashed; }
.vb-clue-torn { border-style: dotted; }
.vb-hero-image { border: 1px solid #c6cbd1; margin: 0 0 1rem 0; padding: 0.6rem; }
.vb-hero-image h3 { margin: 0 0 0.35rem 0; }
.vb-hero-blur { filter: blur(0.2px); }
.vb-hero-grayscale { filter: grayscale(0.65); }
.vb-hero-wide { max-width: 100%; }
.vb-polaroid { border: 1px solid #cfd5db; margin: 0 0 1rem 0; max-width: 18rem; padding: 0.65rem 0.65rem 1.1rem 0.65rem; }
.vb-polaroid h4 { margin: 0.45rem 0 0 0; text-align: center; }
.vb-polaroid-default { margin-left: auto; margin-right: auto; }
.vb-polaroid-left, .vb-polaroid-float-left { margin-right: auto; }
.vb-polaroid-right, .vb-polaroid-float-right { margin-left: auto; }
.vb-tooltip { border: 1px solid #ccd2d8; margin: 0 0 1rem 0; padding: 0.6rem; position: relative; }
.vb-tooltip-text { background: #f7fbff; border: 1px solid #ccd2d8; font-size: 0.9rem; margin-top: 0.35rem; padding: 0.2rem 0.35rem; }
.vb-grid { display: grid; gap: 0.6rem; margin: 0 0 1rem 0; }
.vb-grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.vb-grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.vb-grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.vb-grid-cols-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.vb-grid-cols-6 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.vb-grid-item { border: 1px solid #d4d8de; min-width: 0; padding: 0.45rem; }
.vb-grid-callout-type { color: #5f6872; font-size: 0.82rem; font-weight: 700; margin: 0 0 0.2rem 0; text-transform: uppercase; }
.vb-grid-span-2 { grid-column: span 2; }
.vb-grid-span-3 { grid-column: span 3; }
.vb-grid-span-4 { grid-column: span 4; }
.vb-grid-span-5 { grid-column: span 5; }
.vb-grid-span-6 { grid-column: span 6; }
.vb-masonry { display: grid; gap: 0.5rem; margin: 0 0 1rem 0; }
.vb-masonry-vertical { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.vb-masonry-horizontal { grid-auto-flow: column; grid-auto-columns: minmax(12rem, 1fr); overflow-x: auto; }
.vb-masonry-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.vb-masonry-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.vb-masonry-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.vb-masonry-cols-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.vb-masonry-cols-6 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.vb-masonry-cols-7 { grid-template-columns: repeat(7, minmax(0, 1fr)); }
.vb-masonry-cols-8 { grid-template-columns: repeat(8, minmax(0, 1fr)); }
.vb-masonry-cols-9 { grid-template-columns: repeat(9, minmax(0, 1fr)); }
.vb-masonry-item { border: 1px solid #ccd2d9; margin: 0; padding: 0.45rem; }
.vb-masonry-link { color: #4f5963; font-size: 0.85rem; margin: 0.25rem 0 0 0; }
.vb-masonry-link a { color: inherit; text-decoration: underline; }
.vb-note-background, .vb-banner, .vb-footer-image, .vb-note-accent, .vb-density-mode, .vb-threaded-list { border: 1px solid #ccd2d8; margin: 0 0 1rem 0; padding: 0.55rem; }
.vb-style-label { font-size: 0.85rem; font-weight: 700; margin: 0 0 0.2rem 0; }
.vb-style-tags { margin: 0 0 0.35rem 0; }
.vb-style-tags span { background: #eef2f6; border: 1px solid #ccd2d8; border-radius: 999px; display: inline-block; font-size: 0.8rem; margin: 0 0.25rem 0.25rem 0; padding: 0.1rem 0.45rem; }
.vb-note-accent.note-accent-1, .vb-note-accent.note-accent-2, .vb-note-accent.note-accent-3, .vb-note-accent.note-accent-4, .vb-note-accent.note-accent-5, .vb-note-accent.note-accent-6 { border-left-width: 6px; }
.vb-note-accent.note-accent-1 { border-left-color: #ce3f61; }
.vb-note-accent.note-accent-2 { border-left-color: #d57a5e; }
.vb-note-accent.note-accent-3 { border-left-color: #dca119; }
.vb-note-accent.note-accent-4 { border-left-color: #07a47b; }
.vb-note-accent.note-accent-5 { border-left-color: #0d76a3; }
.vb-note-accent.note-accent-6 { border-left-color: #1f5e6e; }
.vb-autopsy { border: 1px solid #c2c9d1; display: grid; gap: 0.55rem; grid-template-columns: repeat(6, minmax(0, 1fr)); grid-template-areas:
"decedent decedent species species gender age"
"residence residence residence occupation occupation occupation"
"circumstances circumstances circumstances circumstances circumstances circumstances"
"remarks remarks remarks remarks remarks remarks"
"description description description description description description"
"marks-wounds marks-wounds marks-wounds body body body"
"cause cause time time recommendations recommendations"
". footnote footnote footnote footnote ."
"date date city city signature signature"; margin: 0 0 1rem 0; padding: 0.6rem; }
.vb-autopsy-section { border: 1px solid #d0d6dd; min-width: 0; padding: 0.45rem; }
.vb-autopsy-section h4 { font-size: 0.92rem; margin: 0 0 0.25rem 0; text-transform: uppercase; }
.vb-autopsy-meta { margin: 0 0 0.25rem 0; }
.vb-autopsy-meta span { border: 1px solid #cfd5dc; border-radius: 999px; display: inline-block; font-size: 0.75rem; margin: 0 0.2rem 0.2rem 0; padding: 0.06rem 0.35rem; }
.vb-autopsy-checklist { margin: 0 0 0.3rem 1.15rem; padding: 0; }
.vb-autopsy-checklist li { margin: 0; }
.vb-autopsy-table { margin: 0 0 0.35rem 0; width: 100%; }
.vb-autopsy-inline h4 { display: inline; margin-right: 0.45rem; }
.vb-autopsy-inline > p { display: inline; }
.vb-autopsy-hr { border-bottom: 3px double #9ea8b3; }
.vb-autopsy-section:not(.vb-autopsy-no-dots) p { background-image: radial-gradient(circle at 1px 0.95em, rgba(110, 120, 130, 0.25) 1px, transparent 0); background-size: 11px 1.55em; }
@media (max-width: 900px) { .vb-autopsy { grid-template-areas: none; grid-template-columns: repeat(2, minmax(0, 1fr)); } .vb-autopsy-section { grid-area: auto !important; } }
.vb-aside { border: 1px solid #c1c8cf; margin: 0 0 1rem 0; max-width: 16rem; padding: 0.6rem; }
.vb-aside p { margin: 0; }
.vb-aside-left { margin-right: auto; }
.vb-aside-right { margin-left: auto; }
.vb-aside-default { margin-left: auto; margin-right: auto; }
.vb-movie-script { border: 1px solid #cdd3da; font-family: "Courier New", Courier, monospace; margin: 0 0 1rem 0; padding: 0.9rem; }
.vb-script-scene { font-size: 1rem; margin: 1rem 0 0.45rem 0; text-transform: uppercase; }
.vb-script-action { margin: 0 0 0.55rem 0; }
.vb-script-transition { margin: 0.6rem 0; text-align: right; text-transform: uppercase; }
.vb-script-character { margin: 0.7rem auto; max-width: 22rem; }
.vb-script-character-name { margin: 0; padding-left: 38%; text-transform: uppercase; }
.vb-script-parenthetical { margin: 0 0 0.15rem 0; text-align: center; }
.vb-script-dialogue { margin: 0; }
.vb-data-header { border: 1px solid #c8d5e0; margin: 0 0 1.2rem 0; padding: 0.8rem; background: #fdfdfd; }
.vb-data-header-pf2 { border: 2px solid #5a1111; border-radius: 4px; border-top-width: 4px; }
.vb-data-header-title { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.25rem 0.8rem; margin-bottom: 0.6rem; font-weight: 800; font-size: 1.1rem; text-transform: uppercase; }
.vb-data-header-pf2 .vb-data-header-title { color: #5a1111; border-bottom: 1px solid #8e2b2b; padding-bottom: 0.3rem; }
.vb-data-header-part:nth-child(odd) { text-align: left; }
.vb-data-header-part:nth-child(even) { text-align: right; }
.vb-data-header-icon { margin: 0 auto 0.6rem auto; display: block; max-width: 8rem; }
.vb-data-header .vb-no-border { border: none; box-shadow: none; }
.vb-data-header-table { margin: 0 0 0.8rem 0; width: 100%; border-collapse: collapse; font-size: 0.9rem; }
.vb-data-header-table th { background: #edf2f7; text-align: left; }
.vb-data-header-pf2 .vb-data-header-table th { background: #5a1111; color: #fff; border-color: #5a1111; }
.vb-data-header-table th, .vb-data-header-table td { border: 1px solid #c8d5e0; padding: 0.3rem 0.5rem; }
.vb-email { border: 1px solid #d0d6dd; border-radius: 6px; margin: 0 0 1.2rem 0; padding: 0; font-family: "Courier New", Courier, monospace; background: #fff; overflow: hidden; }
.vb-email-fields { margin: 0; background: #f0f4f8; padding: 0.6rem 0.8rem; border-bottom: 1px solid #d0d6dd; }
.vb-email-field { display: grid; gap: 0.5rem; grid-template-columns: 6rem 1fr; margin: 0; padding: 0.2rem 0; font-size: 0.9rem; }
.vb-email-field dt { font-weight: 700; text-align: right; color: #4f5963; }
.vb-email-field dd { margin: 0; color: #1a202c; }
.vb-email-field-separator { border-bottom: 1px solid #cbd5e0; margin-bottom: 0.4rem; padding-bottom: 0.4rem; }
.vb-email > p { padding: 0.8rem; margin: 0; }
.vb-infobox { background: #fdfdfd; border: 1px solid #b5bcc2; box-shadow: 0 2px 4px rgba(0,0,0,0.05); margin: 0 0 1.2rem 0; max-width: 22rem; padding: 0.8rem; }
.vb-infobox-left { float: left; margin-right: 1.2rem; }
.vb-infobox-center { margin-left: auto; margin-right: auto; }
.vb-infobox-right { float: right; margin-left: 1.2rem; }
.vb-infobox-full-width { max-width: 100%; float: none; }
.vb-infobox-title { background: #f0f4f8; border-radius: 4px; color: #2c3e50; font-size: 1.15rem; margin: -0.8rem -0.8rem 0.8rem -0.8rem; padding: 0.6rem; text-align: center; }
.vb-infobox-title-h1 { border-bottom: 2px solid #2c3e50; font-weight: 800; text-transform: uppercase; }
.vb-infobox-title-h2 { border-bottom: 1px solid #7f8c8d; font-weight: 700; }
.vb-infobox-cover, .vb-infobox-background { border-radius: 4px; display: block; margin: 0 auto 0.8rem auto; max-width: 100%; }
.vb-infobox-icon { border-radius: 50%; margin: 0 auto 0.6rem auto; max-width: 5rem; }
.vb-infobox-table { border-collapse: collapse; font-size: 0.9rem; margin: 0 0 0.8rem 0; width: 100%; }
.vb-infobox-table th { background: #f8f9fa; color: #7f8c8d; font-size: 0.75rem; text-align: left; text-transform: uppercase; width: 35%; }
.vb-infobox-table th, .vb-infobox-table td { border-bottom: 1px solid #edf2f7; padding: 0.4rem 0.3rem; }
.vb-infobox-no-header .vb-infobox-table thead { display: none; }
.vb-infobox-footer { border-top: 1px dashed #cbd5e0; color: #718096; font-size: 0.82rem; font-style: italic; margin-top: 0.6rem; padding-top: 0.5rem; text-align: center; }
.vb-infobox-corners { border-radius: 12px; }
.vb-family-tree { background: #f9f9f9; border: 1px solid #cfd5db; margin: 0 0 1.2rem 0; overflow-x: auto; padding: 1rem; }
.vb-family-list { list-style: none; margin: 0; padding: 0; }
.vb-family-person { margin: 0.5rem 0; position: relative; padding-left: 1.2rem; }
.vb-family-person::before { border-left: 1px solid #ccc; bottom: 0; content: ""; left: 0; position: absolute; top: -0.5rem; width: 1px; }
.vb-family-person::after { border-top: 1px solid #ccc; content: ""; left: 0; position: absolute; top: 0.7rem; width: 1rem; }
.vb-family-list > .vb-family-person:last-child::before { height: 1.2rem; }
.vb-family-person:first-child::before { top: 0.7rem; }
.vb-family-name { background: #fff; border: 1px solid #eee; border-radius: 3px; display: inline-block; font-weight: 700; padding: 0.1rem 0.4rem; }
.vb-family-spouse { color: #7f8c8d; font-size: 0.85rem; margin-left: 0.6rem; }
.vb-family-spouse::before { content: "⚭ "; }
.vb-family-children { margin-left: 1.5rem; margin-top: 0.3rem; }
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
