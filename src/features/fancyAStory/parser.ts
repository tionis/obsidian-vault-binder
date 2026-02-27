import type { CanonicalFeatureHit, CanonicalNodeType } from "../../types/canonical";
import {
	CALLOUT_TO_NODE_TYPE,
	resolveCssClass,
	type CssClassResolution,
} from "./maps";
import { parseCssClassesFromFrontmatter, splitFrontmatter } from "./frontmatter";

const CALLOUT_LINE_REGEX = /^\s*>\s*\[!([^\]|]+)(?:\|([^\]]+))?\](?:[+-])?(?:\s+(.*))?\s*$/i;
const ASIDE_TAG_REGEX = /<aside\b[^>]*>/i;
const ASIDE_CLASS_REGEX = /<s\s+class=["'][^"']*\baside-(left|right)\b[^"']*["'][^>]*>/i;

export interface FancyAStoryParseReport {
	hits: CanonicalFeatureHit[];
	totals: Record<CanonicalNodeType, number>;
	recognizedCssClasses: string[];
	unrecognizedCssClasses: string[];
	unsupportedCallouts: string[];
}

export function parseFancyAStoryFeatures(markdown: string): FancyAStoryParseReport {
	const { frontmatter, body } = splitFrontmatter(markdown);
	const hits: CanonicalFeatureHit[] = [];
	const recognizedCssClasses: string[] = [];
	const unrecognizedCssClasses: string[] = [];
	const unsupportedCallouts: string[] = [];

	const cssClasses = frontmatter ? parseCssClassesFromFrontmatter(frontmatter) : [];
	for (const cssClass of cssClasses) {
		const resolution = resolveCssClass(cssClass);
		if (!resolution) {
			unrecognizedCssClasses.push(cssClass);
			continue;
		}
		recognizedCssClasses.push(cssClass);
		hits.push({
			type: resolution.type,
			source: "cssclass",
			line: 1,
			raw: cssClass,
			details: resolution.details,
		});
	}

	const lines = body.split(/\r?\n/);
	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		if (line === undefined) {
			continue;
		}
		parseCalloutLine(line, i + 1, hits, unsupportedCallouts);
		parseAsideLine(line, i + 1, hits);
	}

	return {
		hits,
		totals: getTotals(hits),
		recognizedCssClasses: uniqueValues(recognizedCssClasses),
		unrecognizedCssClasses: uniqueValues(unrecognizedCssClasses),
		unsupportedCallouts: uniqueValues(unsupportedCallouts),
	};
}

function parseCalloutLine(
	line: string,
	lineNumber: number,
	hits: CanonicalFeatureHit[],
	unsupportedCallouts: string[]
): void {
	const match = line.match(CALLOUT_LINE_REGEX);
	if (!match) {
		return;
	}

	const rawCalloutType = match[1]?.trim();
	if (!rawCalloutType) {
		return;
	}
	const calloutType = rawCalloutType.toLowerCase();
	const metadata = splitMetadata(match[2] ?? undefined);
	const title = match[3]?.trim();

	const mappedType = CALLOUT_TO_NODE_TYPE[calloutType];
	if (!mappedType) {
		unsupportedCallouts.push(calloutType);
		return;
	}

	hits.push({
		type: mappedType,
		source: "callout",
		line: lineNumber,
		raw: line.trim(),
		details: getCalloutDetails(calloutType, metadata, title),
	});
}

function parseAsideLine(line: string, lineNumber: number, hits: CanonicalFeatureHit[]): void {
	if (ASIDE_TAG_REGEX.test(line)) {
		hits.push({
			type: "aside",
			source: "html",
			line: lineNumber,
			raw: line.trim(),
			details: { variant: "aside-tag" },
		});
		return;
	}

	const classMatch = line.match(ASIDE_CLASS_REGEX);
	if (!classMatch) {
		return;
	}

	hits.push({
		type: "aside",
		source: "html",
		line: lineNumber,
		raw: line.trim(),
		details: {
			variant: "strikethrough-aside",
			side: classMatch[1]?.toLowerCase() ?? "right",
		},
	});
}

function getCalloutDetails(
	calloutType: string,
	metadata: string[],
	title?: string
): Record<string, string | number | boolean | string[]> {
	const details: Record<string, string | number | boolean | string[]> = {
		calloutType,
	};

	if (metadata.length > 0) {
		details.metadata = metadata;
	}

	if (title) {
		details.title = title;
	}

	if (
		calloutType === "conversation" ||
		calloutType === "conversation-outline" ||
		calloutType === "conversation-minimalist"
	) {
		details.variant = calloutType;
	}

	if (
		calloutType === "full-width-image" ||
		calloutType === "full-w-img" ||
		calloutType === "fwi" ||
		calloutType === "full-width-panoramic-image-:jack_o_lantern:" ||
		calloutType === "fwpi-jol"
	) {
		details.alias = calloutType;
	}

	if (calloutType === "cite" || calloutType === "quote" || calloutType === "cite-fas" || calloutType === "quote-fas") {
		details.variant = calloutType;
	}

	if (
		calloutType === "character" ||
		calloutType === "parenthetical" ||
		calloutType === "transition"
	) {
		details.cueType = calloutType;
	}

	return details;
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

function getTotals(hits: CanonicalFeatureHit[]): Record<CanonicalNodeType, number> {
	const totals: Partial<Record<CanonicalNodeType, number>> = {};

	for (const hit of hits) {
		totals[hit.type] = (totals[hit.type] ?? 0) + 1;
	}

	return totals as Record<CanonicalNodeType, number>;
}

function uniqueValues(values: string[]): string[] {
	return [...new Set(values)];
}

export function resolveFancyStoryCssClass(cssClass: string): CssClassResolution | null {
	return resolveCssClass(cssClass);
}
