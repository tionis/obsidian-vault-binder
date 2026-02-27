import type { CachedMetadata, TFile } from "obsidian";
import type VaultBinderPlugin from "../main";
import { parseSupportedFancyStoryNodes } from "../features/fancyAStory/supportedNodes";
import { renderSupportedNodesAsXhtml } from "./xhtml/renderSupportedNodes";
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
): Promise<{ chapters: EpubBookChapter[]; assets: EpubBookAsset[]; skipped: number }> {
	const chapters: EpubBookChapter[] = [];
	const imageCollector = new EpubImageAssetCollector(plugin);
	let skipped = 0;

	for (const file of files) {
		const markdown = await plugin.app.vault.cachedRead(file);
		const nodes = parseSupportedFancyStoryNodes(markdown);
		if (nodes.length === 0) {
			skipped += 1;
			continue;
		}

		const imageHrefByRef = await imageCollector.resolveImageRefsForNodes(file, nodes);
		chapters.push({
			title: file.basename,
			xhtml: renderSupportedNodesAsXhtml(nodes, file.basename, {
				resolveImageRef: (imageRef) => imageHrefByRef.get(imageRef.trim()) ?? null,
			}),
		});
	}

	return {
		chapters,
		assets: imageCollector.getAssets(),
		skipped,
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
