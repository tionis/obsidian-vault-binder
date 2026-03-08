import { TFile, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { StoryBookItem, StoryBookProfile } from "../settings";

export interface ResolvedStoryBookGroup {
	title: string;
	files: TFile[];
	subgroups: ResolvedStoryBookGroup[];
}

export interface ResolvedStoryBookSelection {
	files: TFile[];
	groups: ResolvedStoryBookGroup[];
	chapterTitleByPath: Map<string, string>;
	chapterSceneHeaderByPath: Map<string, string>;
	chapterPartTitleByPath: Map<string, string>;
	missingPaths: string[];
	duplicateCount: number;
	emptyEntryCount: number;
}

interface ParsedStoryNoteRef {
	path: string;
	chapterTitle: string | null;
}

export function parseStoryNotePaths(rawValue: string): string[] {
	return parseStoryNoteRefs(rawValue).map((entry) => entry.path);
}

function parseStoryNoteRefs(rawValue: string): ParsedStoryNoteRef[] {
	return rawValue
		.split(/[\r\n,]+/)
		.map((part) => parseStoryNoteRef(part))
		.filter((entry): entry is ParsedStoryNoteRef => Boolean(entry));
}

export function resolveStoryBookSelection(
	plugin: VaultBinderPlugin,
	profile: StoryBookProfile
): ResolvedStoryBookSelection {
	const allFiles: TFile[] = [];
	const topLevelGroups: ResolvedStoryBookGroup[] = [];
	const chapterTitleByPath = new Map<string, string>();
	const chapterSceneHeaderByPath = new Map<string, string>();
	const chapterPartTitleByPath = new Map<string, string>();
	const missingPaths: string[] = [];
	const seenFilePaths = new Set<string>();
	let duplicateCount = 0;
	let emptyEntryCount = 0;

	function resolveItems(items: StoryBookItem[], parentResolvedGroup?: ResolvedStoryBookGroup) {
		for (const item of items) {
			if (item.kind === "group") {
				const resolvedGroup: ResolvedStoryBookGroup = {
					title: item.title,
					files: [],
					subgroups: [],
				};

				if (parentResolvedGroup) {
					parentResolvedGroup.subgroups.push(resolvedGroup);
				} else {
					topLevelGroups.push(resolvedGroup);
				}

				resolveItems(item.entries, resolvedGroup);
				continue;
			}

			// It's a note
			const noteRefs = parseStoryNoteRefs(item.notePaths);
			if (noteRefs.length === 0) {
				emptyEntryCount += 1;
				continue;
			}

			for (const noteRef of noteRefs) {
				const file = resolveStoryNotePath(plugin, noteRef.path);
				if (!file) {
					missingPaths.push(noteRef.path);
					continue;
				}

				if (seenFilePaths.has(file.path)) {
					duplicateCount += 1;
					continue;
				}

				seenFilePaths.add(file.path);
				allFiles.push(file);
				if (parentResolvedGroup) {
					parentResolvedGroup.files.push(file);
				}

				if (item.sceneHeader && item.sceneHeader.trim().length > 0) {
					chapterSceneHeaderByPath.set(file.path, item.sceneHeader.trim());
				}
				if (item.partTitle && item.partTitle.trim().length > 0) {
					chapterPartTitleByPath.set(file.path, item.partTitle.trim());
				}

				if (noteRef.chapterTitle) {
					chapterTitleByPath.set(file.path, noteRef.chapterTitle);
					continue;
				}

				const entryTitle = item.title.trim();
				if (entryTitle.length > 0) {
					const chapterTitle =
						noteRefs.length === 1
							? entryTitle
							: `${entryTitle} - ${file.basename}`;
					chapterTitleByPath.set(file.path, chapterTitle);
				}
			}
		}
	}

	resolveItems(profile.entries);

	return {
		files: allFiles,
		groups: topLevelGroups,
		chapterTitleByPath,
		chapterSceneHeaderByPath,
		chapterPartTitleByPath,
		missingPaths: [...new Set(missingPaths)],
		duplicateCount,
		emptyEntryCount,
	};
}

function parseStoryNoteRef(rawValue: string): ParsedStoryNoteRef | null {
	const trimmed = rawValue.trim();
	if (!trimmed) {
		return null;
	}

	const titleSeparatorIndex = trimmed.indexOf("=>");
	const pathPart =
		titleSeparatorIndex >= 0 ? trimmed.slice(0, titleSeparatorIndex).trim() : trimmed;
	const chapterTitlePart =
		titleSeparatorIndex >= 0
			? trimmed.slice(titleSeparatorIndex + 2).trim()
			: "";
	const wikilinkAlias = extractWikilinkAlias(pathPart);
	const path = normalizeStoryNotePath(pathPart);
	if (!path) {
		return null;
	}

	return {
		path,
		chapterTitle:
			chapterTitlePart.length > 0
				? chapterTitlePart
				: wikilinkAlias,
	};
}

function extractWikilinkAlias(value: string): string | null {
	const trimmed = value.trim();
	if (!trimmed.startsWith("[[") || !trimmed.endsWith("]]")) {
		return null;
	}

	const inner = trimmed.slice(2, -2);
	const aliasIndex = inner.indexOf("|");
	if (aliasIndex < 0) {
		return null;
	}

	const alias = inner.slice(aliasIndex + 1).trim();
	return alias.length > 0 ? alias : null;
}

function resolveStoryNotePath(plugin: VaultBinderPlugin, notePath: string): TFile | null {
	const linkpath = normalizeStoryNotePath(notePath);
	if (!linkpath) {
		return null;
	}

	const candidatePath = linkpath.endsWith(".md") ? linkpath : `${linkpath}.md`;
	const byExactPath = plugin.app.vault.getAbstractFileByPath(normalizePath(candidatePath));
	if (byExactPath instanceof TFile && byExactPath.extension === "md") {
		return byExactPath;
	}

	const byLinkpath = plugin.app.metadataCache.getFirstLinkpathDest(linkpath, "");
	if (byLinkpath) {
		return byLinkpath;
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
