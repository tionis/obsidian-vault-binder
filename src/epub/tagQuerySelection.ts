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

export interface BuildRenderableChaptersOptions {
	onProgress?: (progress: BuildRenderableChaptersProgress) => void;
}

export interface BuildRenderableChaptersProgress {
	phase: "reading" | "rendering";
	current: number;
	total: number;
	filePath?: string;
}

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
	files: TFile[],
	options: BuildRenderableChaptersOptions = {}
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
	const onProgress = options.onProgress;
	onProgress?.({ phase: "reading", current: 0, total: files.length });

	for (let index = 0; index < files.length; index += 1) {
		const file = files[index];
		if (!file) {
			continue;
		}

		const markdown = await plugin.app.vault.cachedRead(file);
		const nodes = parseSupportedFancyStoryNodes(markdown);
		if (nodes.length === 0 && markdown.trim().length === 0) {
			skipped += 1;
			onProgress?.({
				phase: "reading",
				current: index + 1,
				total: files.length,
				filePath: file.path,
			});
			continue;
		}

		parsedFiles.push({ file, markdown, nodes });
		onProgress?.({
			phase: "reading",
			current: index + 1,
			total: files.length,
			filePath: file.path,
		});
		if ((index + 1) % 10 === 0) {
			await yieldToEventLoop();
		}
	}

	const chapterHrefByPath = new Map<string, string>();
	for (let index = 0; index < parsedFiles.length; index += 1) {
		const parsed = parsedFiles[index];
		if (!parsed) {
			continue;
		}

		chapterHrefByPath.set(parsed.file.path, `chapter-${index + 1}.xhtml`);
	}

	onProgress?.({ phase: "rendering", current: 0, total: parsedFiles.length });
	for (let index = 0; index < parsedFiles.length; index += 1) {
		const parsed = parsedFiles[index];
		if (!parsed) {
			continue;
		}

		const { file, markdown, nodes } = parsed;
		if (nodes.length === 0) {
			const { imageHrefByRef, unresolvedRefs } = await imageCollector.resolveImageRefsForMarkdown(
				file,
				markdown
			);
			unresolvedImageCount += unresolvedRefs.length;
			chapters.push({
				title: file.basename,
				xhtml: renderPlainMarkdownFallbackAsXhtml(markdown, file.basename, {
					resolveNoteLink: (linkTarget) =>
						resolveNoteLinkForExport(plugin, file, linkTarget, chapterHrefByPath),
					resolveImageRef: (imageRef) => resolveImageRefForExport(imageHrefByRef, imageRef),
				}),
			});
			chapterSourcePaths.push(file.path);
			onProgress?.({
				phase: "rendering",
				current: index + 1,
				total: parsedFiles.length,
				filePath: file.path,
			});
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
		onProgress?.({
			phase: "rendering",
			current: index + 1,
			total: parsedFiles.length,
			filePath: file.path,
		});
		if ((index + 1) % 10 === 0) {
			await yieldToEventLoop();
		}
	}

	return {
		chapters,
		chapterSourcePaths,
		assets: imageCollector.getAssets(),
		skipped,
		unresolvedImageCount,
	};
}

async function yieldToEventLoop(): Promise<void> {
	await new Promise<void>((resolve) => globalThis.setTimeout(resolve, 0));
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
			addTagWithHierarchy(tags, tag.tag);
		}
	}

	const frontmatter = cache?.frontmatter as Record<string, unknown> | undefined;
	const frontmatterTags = frontmatter?.["tags"] ?? frontmatter?.["tag"];
	if (typeof frontmatterTags === "string") {
		addTagWithHierarchy(tags, frontmatterTags);
	} else if (Array.isArray(frontmatterTags)) {
		for (const tag of frontmatterTags) {
			if (typeof tag === "string") {
				addTagWithHierarchy(tags, tag);
			}
		}
	}

	return tags;
}

function addTagWithHierarchy(tags: Set<string>, rawTag: string): void {
	const normalized = normalizeTag(rawTag);
	if (normalized.length <= 1) {
		return;
	}

	const parts = normalized.replace(/^#/, "").split("/").filter(Boolean);
	let current = "";
	for (const part of parts) {
		current = current.length > 0 ? `${current}/${part}` : part;
		tags.add(`#${current}`);
	}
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

	for (const candidate of buildInternalLinkCandidates(linkpath)) {
		const targetFile = plugin.app.metadataCache.getFirstLinkpathDest(candidate, sourceFile.path);
		if (!targetFile) {
			continue;
		}

		const href = chapterHrefByPath.get(targetFile.path);
		if (href) {
			return href;
		}
	}

	return null;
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

function buildInternalLinkCandidates(linkpath: string): string[] {
	const candidates = new Set<string>();
	const trimmed = linkpath.trim();
	if (!trimmed) {
		return [];
	}

	for (const base of buildDecodedLinkpathVariants(trimmed)) {
		const normalized = normalizeLinkpathCandidate(base);
		if (!normalized) {
			continue;
		}

		candidates.add(normalized);

		if (normalized.toLowerCase().endsWith(".md")) {
			candidates.add(normalized.slice(0, -3));
		}
	}

	return [...candidates];
}

function buildDecodedLinkpathVariants(value: string): string[] {
	const variants = new Set<string>();
	variants.add(value);

	const decoded = tryDecodeURIComponent(value);
	if (decoded && decoded !== value) {
		variants.add(decoded);
	}

	// Some sources encode spaces as plus signs in markdown links.
	const plusAsSpaceEncoded = value.replace(/\+/g, "%20");
	if (plusAsSpaceEncoded !== value) {
		variants.add(plusAsSpaceEncoded);
		const plusDecoded = tryDecodeURIComponent(plusAsSpaceEncoded);
		if (plusDecoded) {
			variants.add(plusDecoded);
		}
	}

	// Handle accidentally double-encoded paths such as `%2520`.
	if (decoded) {
		const decodedTwice = tryDecodeURIComponent(decoded);
		if (decodedTwice) {
			variants.add(decodedTwice);
		}
	}

	return [...variants];
}

function normalizeLinkpathCandidate(value: string): string {
	let candidate = value.trim().replace(/^\/+/, "");
	if (candidate.startsWith("./")) {
		candidate = candidate.slice(2);
	}

	const hashIndex = candidate.indexOf("#");
	if (hashIndex >= 0) {
		candidate = candidate.slice(0, hashIndex).trim();
	}

	const queryIndex = candidate.indexOf("?");
	if (queryIndex >= 0) {
		candidate = candidate.slice(0, queryIndex).trim();
	}

	return candidate;
}

function tryDecodeURIComponent(value: string): string | null {
	try {
		return decodeURIComponent(value);
	} catch {
		return null;
	}
}

function resolveImageRefForExport(
	imageHrefByRef: Map<string, string>,
	imageRef: string
): string | null {
	const trimmed = imageRef.trim();
	if (!trimmed) {
		return null;
	}

	const candidates = [trimmed, normalizeImageLinkpathForLookup(trimmed)];
	for (const candidate of candidates) {
		if (!candidate) {
			continue;
		}
		const resolved = imageHrefByRef.get(candidate);
		if (resolved) {
			return resolved;
		}
	}

	return null;
}

function normalizeImageLinkpathForLookup(imageRef: string): string {
	const withoutBang = imageRef.startsWith("!") ? imageRef.slice(1) : imageRef;
	const unwrapped =
		withoutBang.startsWith("[[") && withoutBang.endsWith("]]")
			? withoutBang.slice(2, -2)
			: withoutBang;
	const withoutPipe = unwrapped.split("|")[0] ?? "";
	const withoutSubpath = withoutPipe.split("#")[0] ?? "";
	return withoutSubpath.trim().replace(/^\/+/, "");
}
