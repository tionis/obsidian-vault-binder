export const DEFAULT_AUDIENCE = "public";

export interface AudienceCalloutGroupMappingEntry {
	calloutName: string;
	groups: string[];
}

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

export function parseAudienceList(value: unknown): string[] {
	if (typeof value !== "string") {
		return [];
	}

	const audiences = value
		.split(/[,\r\n]+/)
		.map((entry) => parseAudienceIdentifier(entry))
		.filter((entry): entry is string => Boolean(entry));
	return [...new Set(audiences)];
}

export function normalizeAudienceList(value: unknown): string {
	const audiences = parseAudienceList(value);
	if (audiences.length === 0) {
		return DEFAULT_AUDIENCE;
	}

	return audiences.join(",");
}

export function parseAudienceCalloutGroupMap(value: unknown): Map<string, Set<string>> {
	const groupsByCalloutName = new Map<string, Set<string>>();
	if (typeof value !== "string") {
		return groupsByCalloutName;
	}

	const lines = value.split(/\r?\n/);
	for (const rawLine of lines) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#") || line.startsWith("//")) {
			continue;
		}

		const separatorIndex = findMappingSeparator(line);
		if (separatorIndex < 0) {
			continue;
		}

		const rawCalloutName = line.slice(0, separatorIndex).trim();
		const rawGroups = line.slice(separatorIndex + 1).trim();
		const calloutName = normalizeCalloutName(rawCalloutName);
		const groups = parseAudienceList(rawGroups);
		if (!calloutName || groups.length === 0) {
			continue;
		}

		let mappedGroups = groupsByCalloutName.get(calloutName);
		if (!mappedGroups) {
			mappedGroups = new Set<string>();
			groupsByCalloutName.set(calloutName, mappedGroups);
		}
		for (const group of groups) {
			mappedGroups.add(group);
		}
	}

	return groupsByCalloutName;
}

export function parseAudienceCalloutGroupMappingEntries(
	value: unknown
): AudienceCalloutGroupMappingEntry[] {
	const entries: AudienceCalloutGroupMappingEntry[] = [];
	for (const [calloutName, groups] of parseAudienceCalloutGroupMap(value)) {
		entries.push({
			calloutName,
			groups: [...groups],
		});
	}
	return entries;
}

export function serializeAudienceCalloutGroupMappingEntries(
	entries: AudienceCalloutGroupMappingEntry[]
): string {
	const lines = entries
		.map((entry) => {
			const calloutName = normalizeCalloutName(entry.calloutName);
			const groups = entry.groups
				.map((group) => parseAudienceIdentifier(group))
				.filter((group): group is string => Boolean(group));
			if (!calloutName || groups.length === 0) {
				return "";
			}
			return `${calloutName}=${[...new Set(groups)].join(",")}`;
		})
		.filter(Boolean);
	return lines.join("\n");
}

function findMappingSeparator(value: string): number {
	const equalsIndex = value.indexOf("=");
	const colonIndex = value.indexOf(":");
	if (equalsIndex < 0) {
		return colonIndex;
	}
	if (colonIndex < 0) {
		return equalsIndex;
	}
	return Math.min(equalsIndex, colonIndex);
}

export function normalizeCalloutName(value: unknown): string {
	let normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
	if (!normalized) {
		return "";
	}

	if (normalized.startsWith("[!")) {
		normalized = normalized.slice(2);
		if (normalized.endsWith("]")) {
			normalized = normalized.slice(0, -1);
		}
	}

	const metadataSeparator = normalized.indexOf("|");
	if (metadataSeparator >= 0) {
		normalized = normalized.slice(0, metadataSeparator).trim();
	}

	return normalized.replace(/\s+/g, "-");
}
