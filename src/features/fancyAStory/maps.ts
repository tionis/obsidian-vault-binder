import type { CanonicalNodeType } from "../../types/canonical";

export const CALLOUT_TO_NODE_TYPE: Record<string, CanonicalNodeType> = {
	"fas-infobox": "infobox",
	infobox: "infobox",
	timeline: "timeline",
	"family-tree": "familyTree",
	caption: "captionedImage",
	cite: "quotation",
	quote: "quotation",
	"cite-fas": "quotation",
	"quote-fas": "quotation",
	conversation: "conversation",
	"conversation-outline": "conversation",
	"conversation-minimalist": "conversation",
	"data-header": "dataHeaderCard",
	email: "emailMessage",
	letter: "letter",
	"page-break": "pageBreak",
	poem: "poem",
	clue: "clueNote",
	"full-width-image": "heroImage",
	"full-w-img": "heroImage",
	fwi: "heroImage",
	"full-width-panoramic-image-:jack_o_lantern:": "heroImage",
	"fwpi-jol": "heroImage",
	grid: "grid",
	masonry: "imageGallery",
	polaroid: "polaroid",
	tooltip: "annotatedImage",
	autopsy: "customSheet.autopsy",
	character: "movieScript",
	parenthetical: "movieScript",
	transition: "movieScript",
};

export interface CssClassResolution {
	type: CanonicalNodeType;
	details?: Record<string, string>;
}

export function resolveCssClass(cssClass: string): CssClassResolution | null {
	const normalized = cssClass.trim().toLowerCase();

	if (normalized === "family-tree") {
		return { type: "familyTree" };
	}

	if (normalized === "background-img" || normalized === "bg-img") {
		return { type: "noteBackground" };
	}

	if (normalized === "banner" || normalized.startsWith("banner-")) {
		return {
			type: "banner",
			details: { variant: normalized === "banner" ? "default" : normalized },
		};
	}

	if (
		normalized === "footer-img" ||
		normalized.startsWith("footer-img-") ||
		normalized === "footer-background" ||
		normalized === "footer-bg"
	) {
		return { type: "footerImage", details: { variant: normalized } };
	}

	if (/^note-accent-[1-6]$/.test(normalized)) {
		return { type: "noteAccent", details: { variant: normalized } };
	}

	if (normalized === "compact") {
		return { type: "densityMode" };
	}

	if (normalized === "bullet-threading") {
		return { type: "threadedList" };
	}

	if (normalized === "movie-script") {
		return { type: "movieScript" };
	}

	return null;
}
