import { TFile, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { StoryBookProfile } from "../settings";

export interface ResolvedStoryBookSelection {
	files: TFile[];
	chapterTitleByPath: Map<string, string>;
	missingPaths: string[];
	duplicateCount: number;
	emptyEntryCount: number;
}

export function parseStoryNotePaths(rawValue: string): string[] {
	return [
		...new Set(
			rawValue
				.split(/[\r\n,]+/)
				.map((part) => normalizeStoryNotePath(part))
				.filter(Boolean)
		),
	];
}

export function resolveStoryBookSelection(
	plugin: VaultBinderPlugin,
	profile: StoryBookProfile
): ResolvedStoryBookSelection {
	const files: TFile[] = [];
	const chapterTitleByPath = new Map<string, string>();
	const missingPaths: string[] = [];
	const seenFilePaths = new Set<string>();
	let duplicateCount = 0;
	let emptyEntryCount = 0;

	for (const entry of profile.entries) {
		const notePaths = parseStoryNotePaths(entry.notePaths);
		if (notePaths.length === 0) {
			emptyEntryCount += 1;
			continue;
		}

		for (const notePath of notePaths) {
			const file = resolveStoryNotePath(plugin, notePath);
			if (!file) {
				missingPaths.push(notePath);
				continue;
			}

			if (seenFilePaths.has(file.path)) {
				duplicateCount += 1;
				continue;
			}

			seenFilePaths.add(file.path);
			files.push(file);
			const entryTitle = entry.title.trim();
			if (entryTitle.length > 0) {
				const chapterTitle =
					notePaths.length === 1
						? entryTitle
						: `${entryTitle} - ${file.basename}`;
				chapterTitleByPath.set(file.path, chapterTitle);
			}
		}
	}

	return {
		files,
		chapterTitleByPath,
		missingPaths: [...new Set(missingPaths)],
		duplicateCount,
		emptyEntryCount,
	};
}

function resolveStoryNotePath(plugin: VaultBinderPlugin, notePath: string): TFile | null {
	const linkpath = normalizeStoryNotePath(notePath);
	if (!linkpath) {
		return null;
	}

	const byLinkpath = plugin.app.metadataCache.getFirstLinkpathDest(linkpath, "");
	if (byLinkpath) {
		return byLinkpath;
	}

	const candidatePath = linkpath.endsWith(".md") ? linkpath : `${linkpath}.md`;
	const byExactPath = plugin.app.vault.getAbstractFileByPath(normalizePath(candidatePath));
	if (byExactPath instanceof TFile && byExactPath.extension === "md") {
		return byExactPath;
	}

	return null;
}

function normalizeStoryNotePath(rawValue: string): string {
	let value = rawValue.trim();
	if (value.startsWith("[[") && value.endsWith("]]")) {
		value = value.slice(2, -2).trim();
	}

	const aliasIndex = value.indexOf("|");
	if (aliasIndex >= 0) {
		value = value.slice(0, aliasIndex).trim();
	}

	const subpathIndex = value.indexOf("#");
	if (subpathIndex >= 0) {
		value = value.slice(0, subpathIndex).trim();
	}

	return value.replace(/^\/+/, "");
}
