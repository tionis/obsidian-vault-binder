export const DEFAULT_AUDIENCE = "public";

export function parseAudienceIdentifier(value: unknown): string | null {
	const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
	if (!raw) {
		return null;
	}

	const collapsed = raw.replace(/\s+/g, "-");
	const sanitized = collapsed.replace(/[^a-z0-9/_-]+/g, "");
	return sanitized.length > 0 ? sanitized : null;
}

export function normalizeAudience(value: unknown): string {
	return parseAudienceIdentifier(value) ?? DEFAULT_AUDIENCE;
}
