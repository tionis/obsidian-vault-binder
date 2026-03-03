import type { CachedMetadata, TFile } from "obsidian";
import type VaultBinderPlugin from "../main";
import {
	parseSupportedFancyStoryNodes,
	type SupportedNode,
} from "../features/fancyAStory/supportedNodes";
import { renderSupportedNodesAsXhtml } from "./xhtml/renderSupportedNodes";
import { renderPlainMarkdownFallbackAsXhtml } from "./xhtml/renderPlainMarkdownFallback";
import type { EpubBookAsset, EpubBookChapter } from "./buildEpubBook";
import { EpubImageAssetCollector } from "./imageAssets";

export function parseTagQuery(rawQuery: string): string[] {
	return [
		...new Set(
			rawQuery
				.split(/[,\s]+/)
				.map((token) => normalizeTag(token))
				.filter(Boolean)
		),
	];
}

export function normalizeTag(value: string): string {
	const trimmed = value.trim().toLowerCase();
	if (trimmed.length === 0) {
		return "";
	}

	return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

export function getMatchingFilesForTagQuery(
	plugin: VaultBinderPlugin,
	queryTags: string[],
	requireAllTags: boolean
): TFile[] {
	return plugin.app.vault
		.getMarkdownFiles()
		.filter((file) => noteMatchesTagQuery(plugin, file, queryTags, requireAllTags));
}

export async function buildRenderableChapters(
	plugin: VaultBinderPlugin,
	files: TFile[]
): Promise<{
	chapters: EpubBookChapter[];
	chapterSourcePaths: string[];
	assets: EpubBookAsset[];
	skipped: number;
	unresolvedImageCount: number;
}> {
	const chapters: EpubBookChapter[] = [];
	const chapterSourcePaths: string[] = [];
	const parsedFiles: Array<{ file: TFile; markdown: string; nodes: SupportedNode[] }> = [];
	const imageCollector = new EpubImageAssetCollector(plugin);
	let skipped = 0;
	let unresolvedImageCount = 0;

	for (const file of files) {
		const markdown = await plugin.app.vault.cachedRead(file);
		const nodes = parseSupportedFancyStoryNodes(markdown);
		if (nodes.length === 0 && markdown.trim().length === 0) {
			skipped += 1;
			continue;
		}

		parsedFiles.push({ file, markdown, nodes });
	}

	const chapterHrefByPath = new Map<string, string>();
	for (let index = 0; index < parsedFiles.length; index += 1) {
		const parsed = parsedFiles[index];
		if (!parsed) {
			continue;
		}

		chapterHrefByPath.set(parsed.file.path, `chapter-${index + 1}.xhtml`);
	}

	for (const parsed of parsedFiles) {
		const { file, markdown, nodes } = parsed;
		if (nodes.length === 0) {
			chapters.push({
				title: file.basename,
				xhtml: renderPlainMarkdownFallbackAsXhtml(markdown, file.basename, {
					resolveNoteLink: (linkTarget) =>
						resolveNoteLinkForExport(plugin, file, linkTarget, chapterHrefByPath),
				}),
			});
			chapterSourcePaths.push(file.path);
			continue;
		}

		const { imageHrefByRef, unresolvedRefs } = await imageCollector.resolveImageRefsForNodes(
			file,
			nodes
		);
		unresolvedImageCount += unresolvedRefs.length;
		chapters.push({
			title: file.basename,
			xhtml: renderSupportedNodesAsXhtml(nodes, file.basename, {
				resolveImageRef: (imageRef) => imageHrefByRef.get(imageRef.trim()) ?? null,
				resolveNoteLink: (linkTarget) =>
					resolveNoteLinkForExport(plugin, file, linkTarget, chapterHrefByPath),
			}),
		});
		chapterSourcePaths.push(file.path);
	}

	return {
		chapters,
		chapterSourcePaths,
		assets: imageCollector.getAssets(),
		skipped,
		unresolvedImageCount,
	};
}

function noteMatchesTagQuery(
	plugin: VaultBinderPlugin,
	file: TFile,
	queryTags: string[],
	requireAllTags: boolean
): boolean {
	const cache = plugin.app.metadataCache.getFileCache(file);
	if (!cache) {
		return false;
	}

	const noteTags = collectTags(cache);
	return requireAllTags
		? queryTags.every((queryTag) => noteTags.has(queryTag))
		: queryTags.some((queryTag) => noteTags.has(queryTag));
}

function collectTags(cache: CachedMetadata | null): Set<string> {
	const tags = new Set<string>();

	if (cache?.tags) {
		for (const tag of cache.tags) {
			tags.add(normalizeTag(tag.tag));
		}
	}

	const frontmatter = cache?.frontmatter as Record<string, unknown> | undefined;
	const frontmatterTags = frontmatter?.["tags"] ?? frontmatter?.["tag"];
	if (typeof frontmatterTags === "string") {
		tags.add(normalizeTag(frontmatterTags));
	} else if (Array.isArray(frontmatterTags)) {
		for (const tag of frontmatterTags) {
			if (typeof tag === "string") {
				tags.add(normalizeTag(tag));
			}
		}
	}

	return tags;
}

function resolveNoteLinkForExport(
	plugin: VaultBinderPlugin,
	sourceFile: TFile,
	linkTarget: string,
	chapterHrefByPath: Map<string, string>
): string | null {
	const trimmed = linkTarget.trim();
	if (!trimmed) {
		return null;
	}

	if (isExternalLinkTarget(trimmed)) {
		return trimmed;
	}

	const linkpath = normalizeInternalLinkpath(trimmed);
	if (!linkpath) {
		return null;
	}

	const targetFile = plugin.app.metadataCache.getFirstLinkpathDest(linkpath, sourceFile.path);
	if (!targetFile) {
		return null;
	}

	return chapterHrefByPath.get(targetFile.path) ?? null;
}

function isExternalLinkTarget(value: string): boolean {
	return /^(https?:\/\/|mailto:|tel:)/i.test(value);
}

function normalizeInternalLinkpath(linkTarget: string): string {
	let candidate = linkTarget.trim();
	if (candidate.startsWith("[[") && candidate.endsWith("]]")) {
		candidate = candidate.slice(2, -2).trim();
	}

	const aliasIndex = candidate.indexOf("|");
	if (aliasIndex >= 0) {
		candidate = candidate.slice(0, aliasIndex).trim();
	}

	const subpathIndex = candidate.indexOf("#");
	if (subpathIndex >= 0) {
		candidate = candidate.slice(0, subpathIndex).trim();
	}

	return candidate.replace(/^\/+/, "");
}
