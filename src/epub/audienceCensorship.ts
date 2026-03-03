import { normalizeAudience, parseAudienceIdentifier } from "../audience";

interface AudienceRule {
	include: Set<string>;
	exclude: Set<string>;
}

export interface CensorshipResult {
	markdown: string;
	hiddenLineCount: number;
}

export function applyAudienceCensorship(markdown: string, audience: string): CensorshipResult {
	const normalizedAudience = normalizeAudience(audience);
	const lines = markdown.split(/\r?\n/);
	const output: string[] = [];
	const ruleStack: AudienceRule[] = [];
	let hiddenLineCount = 0;

	for (const line of lines) {
		const token = parseDirectiveToken(line);
		if (token?.type === "start") {
			ruleStack.push(token.rule);
			continue;
		}
		if (token?.type === "end") {
			if (ruleStack.length > 0) {
				ruleStack.pop();
			}
			continue;
		}

		if (isLineVisibleForAudience(normalizedAudience, ruleStack)) {
			output.push(line);
		} else {
			hiddenLineCount += 1;
		}
	}

	return {
		markdown: output.join("\n"),
		hiddenLineCount,
	};
}

function isLineVisibleForAudience(audience: string, rules: AudienceRule[]): boolean {
	for (const rule of rules) {
		if (rule.include.size > 0 && !rule.include.has(audience)) {
			return false;
		}
		if (rule.exclude.has(audience)) {
			return false;
		}
	}

	return true;
}

function parseDirectiveToken(
	line: string
): { type: "start"; rule: AudienceRule } | { type: "end" } | null {
	const inner = extractDirectiveInner(line);
	if (!inner) {
		return null;
	}

	const normalized = inner.toLowerCase();
	if (normalized === "/vault-binder:audience" || normalized === "vault-binder:audience:end") {
		return { type: "end" };
	}

	const prefix = "vault-binder:audience";
	if (!normalized.startsWith(prefix)) {
		return null;
	}

	const argumentText = inner.slice(prefix.length).trim();
	return { type: "start", rule: parseAudienceRule(argumentText) };
}

function extractDirectiveInner(line: string): string | null {
	const trimmed = line.trim();
	if (trimmed.startsWith("%%") && trimmed.endsWith("%%")) {
		return trimmed.slice(2, -2).trim();
	}

	if (trimmed.startsWith("<!--") && trimmed.endsWith("-->")) {
		return trimmed.slice(4, -3).trim();
	}

	return null;
}

function parseAudienceRule(argumentText: string): AudienceRule {
	const include = new Set<string>();
	const exclude = new Set<string>();
	const tokens = argumentText.split(/\s+/).map((token) => token.trim()).filter(Boolean);

	for (const token of tokens) {
		const eqIndex = token.indexOf("=");
		if (eqIndex < 0) {
			const audience = parseAudienceIdentifier(token);
			if (audience) {
				include.add(audience);
			}
			continue;
		}

		const key = token.slice(0, eqIndex).trim().toLowerCase();
		const value = token.slice(eqIndex + 1).trim();
		const audiences = value
			.split(",")
			.map((entry) => parseAudienceIdentifier(entry))
			.filter((entry): entry is string => Boolean(entry));
		if (audiences.length === 0) {
			continue;
		}

		if (key === "include" || key === "only") {
			for (const audience of audiences) {
				include.add(audience);
			}
			continue;
		}

		if (key === "exclude" || key === "hide") {
			for (const audience of audiences) {
				exclude.add(audience);
			}
		}
	}

	return { include, exclude };
}
