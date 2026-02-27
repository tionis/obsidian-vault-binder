export type CanonicalNodeType =
	| "infobox"
	| "timeline"
	| "familyTree"
	| "captionedImage"
	| "quotation"
	| "conversation"
	| "dataHeaderCard"
	| "emailMessage"
	| "letter"
	| "pageBreak"
	| "poem"
	| "aside"
	| "movieScript"
	| "clueNote"
	| "heroImage"
	| "grid"
	| "imageGallery"
	| "polaroid"
	| "annotatedImage"
	| "noteBackground"
	| "banner"
	| "footerImage"
	| "noteAccent"
	| "densityMode"
	| "threadedList"
	| "customSheet.autopsy";

export type FeatureSource = "callout" | "cssclass" | "html";

export interface CanonicalFeatureHit {
	type: CanonicalNodeType;
	source: FeatureSource;
	line: number;
	raw: string;
	details?: Record<string, string | number | boolean | string[]>;
}
