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
import { applyAudienceCensorship } from "./audienceCensorship";

export interface BuildRenderableChaptersOptions {
	onProgress?: (progress: BuildRenderableChaptersProgress) => void;
	audience?: string;
	audienceCalloutGroupMap?: string;
}

export interface BuildRenderableChaptersProgress {
	phase: "reading" | "rendering";
	current: number;
	total: number;
	filePath?: string;
}

export interface TagQuery {
	includeTags: string[];
	excludeTags: string[];
	includePaths: string[];
	excludePaths: string[];
}

export function parseTagQuery(rawQuery: string): TagQuery {
	const tokens = rawQuery.split(/[,\s]+/).filter(Boolean);
	const includeTags: string[] = [];
	const excludeTags: string[] = [];
	const includePaths: string[] = [];
	const excludePaths: string[] = [];

	for (const token of tokens) {
		if (token.startsWith("-#")) {
			excludeTags.push(normalizeTag(token.slice(1)));
		} else if (token.startsWith("#")) {
			includeTags.push(normalizeTag(token));
		} else if (token.startsWith("-path:")) {
			excludePaths.push(token.slice(6).toLowerCase());
		} else if (token.startsWith("path:")) {
			includePaths.push(token.slice(5).toLowerCase());
		} else if (token.startsWith("-")) {
			// Assume it's an exclude tag if it starts with - but not -path:
			excludeTags.push(normalizeTag(token.slice(1)));
		} else {
			// Default to include tag
			includeTags.push(normalizeTag(token));
		}
	}

	return {
		includeTags: [...new Set(includeTags)],
		excludeTags: [...new Set(excludeTags)],
		includePaths: [...new Set(includePaths)],
		excludePaths: [...new Set(excludePaths)],
	};
}

export function isTagQueryEmpty(query: TagQuery): boolean {
	return (
		query.includeTags.length === 0 &&
		query.excludeTags.length === 0 &&
		query.includePaths.length === 0 &&
		query.excludePaths.length === 0
	);
}

export function stringifyTagQuery(query: TagQuery): string {
	const parts: string[] = [];
	for (const tag of query.includeTags) {
		parts.push(tag);
	}
	for (const tag of query.excludeTags) {
		parts.push(`-${tag}`);
	}
	for (const path of query.includePaths) {
		parts.push(`path:${path}`);
	}
	for (const path of query.excludePaths) {
		parts.push(`-path:${path}`);
	}
	return parts.join(" ");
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
	query: TagQuery,
	requireAllTags: boolean
): TFile[] {
	return plugin.app.vault
		.getMarkdownFiles()
		.filter((file) => noteMatchesTagQuery(plugin, file, query, requireAllTags));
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

		const rawMarkdown = await plugin.app.vault.cachedRead(file);
		const markdown = applyAudienceCensorship(rawMarkdown, {
			audience: options.audience ?? "",
			audienceCalloutGroupMap: options.audienceCalloutGroupMap ?? "",
		}).markdown;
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
	const chapterTitleByPath = new Map<string, string>();
	for (let index = 0; index < parsedFiles.length; index += 1) {
		const parsed = parsedFiles[index];
		if (!parsed) {
			continue;
		}

		chapterHrefByPath.set(parsed.file.path, `chapter-${index + 1}.xhtml`);
		chapterTitleByPath.set(parsed.file.path, parsed.file.basename);
	}
	const backlinkSourcesByTargetPath = buildBacklinkSourcesByTargetPath(plugin, chapterHrefByPath);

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
			const renderedXhtml = renderPlainMarkdownFallbackAsXhtml(markdown, file.basename, {
				resolveNoteLink: (linkTarget) =>
					resolveNoteLinkForExport(plugin, file, linkTarget, chapterHrefByPath),
				resolveImageRef: (imageRef) => resolveImageRefForExport(imageHrefByRef, imageRef),
			});
			chapters.push({
				title: file.basename,
				xhtml: appendCompactBacklinksSection(
					renderedXhtml,
					file.path,
					backlinkSourcesByTargetPath,
					chapterHrefByPath,
					chapterTitleByPath
				),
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
		const renderedXhtml = renderSupportedNodesAsXhtml(nodes, file.basename, {
			resolveImageRef: (imageRef) => imageHrefByRef.get(imageRef.trim()) ?? null,
			resolveNoteLink: (linkTarget) =>
				resolveNoteLinkForExport(plugin, file, linkTarget, chapterHrefByPath),
		});
		chapters.push({
			title: file.basename,
			xhtml: appendCompactBacklinksSection(
				renderedXhtml,
				file.path,
				backlinkSourcesByTargetPath,
				chapterHrefByPath,
				chapterTitleByPath
			),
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

function buildBacklinkSourcesByTargetPath(
	plugin: VaultBinderPlugin,
	chapterHrefByPath: Map<string, string>
): Map<string, Set<string>> {
	const chapterPaths = [...chapterHrefByPath.keys()];
	const chapterPathSet = new Set(chapterPaths);
	const backlinkSourcesByTargetPath = new Map<string, Set<string>>();
	const resolvedLinks = readResolvedLinksIndex(plugin);

	for (const sourcePath of chapterPaths) {
		const outgoingLinks = resolvedLinks[sourcePath];
		if (!outgoingLinks) {
			continue;
		}

		for (const targetPath of Object.keys(outgoingLinks)) {
			if (!chapterPathSet.has(targetPath) || targetPath === sourcePath) {
				continue;
			}

			let sourcePaths = backlinkSourcesByTargetPath.get(targetPath);
			if (!sourcePaths) {
				sourcePaths = new Set<string>();
				backlinkSourcesByTargetPath.set(targetPath, sourcePaths);
			}
			sourcePaths.add(sourcePath);
		}
	}

	return backlinkSourcesByTargetPath;
}

function readResolvedLinksIndex(plugin: VaultBinderPlugin): Record<string, Record<string, number>> {
	const raw = (plugin.app.metadataCache as unknown as { resolvedLinks?: unknown }).resolvedLinks;
	if (!raw || typeof raw !== "object") {
		return {};
	}

	return raw as Record<string, Record<string, number>>;
}

function appendCompactBacklinksSection(
	xhtml: string,
	targetPath: string,
	backlinkSourcesByTargetPath: Map<string, Set<string>>,
	chapterHrefByPath: Map<string, string>,
	chapterTitleByPath: Map<string, string>
): string {
	const sourcePaths = backlinkSourcesByTargetPath.get(targetPath);
	if (!sourcePaths || sourcePaths.size === 0) {
		return xhtml;
	}

	const orderedSourcePaths = [...sourcePaths].sort((left, right) => left.localeCompare(right));
	const backlinkLinks = orderedSourcePaths
		.map((sourcePath) => {
			const title = chapterTitleByPath.get(sourcePath) ?? sourcePath;
			const href = chapterHrefByPath.get(sourcePath);
			if (href) {
				return `<a href="${escapeHtml(href)}">${escapeHtml(title)}</a>`;
			}

			return `<span>${escapeHtml(title)}</span>`;
		})
		.join(" · ");
	const section = `<section class="vb-backlinks" style="border-top: 1px solid #cfd5dc; color: #4b5563; font-size: 0.82rem; margin-top: 1rem; padding-top: 0.45rem;"><p style="margin: 0;"><span style="font-weight: 700;">Backlinks:</span> ${backlinkLinks}</p></section>`;

	return insertBeforeClosingBody(xhtml, section);
}

function insertBeforeClosingBody(xhtml: string, fragment: string): string {
	const closingTag = "</body>";
	const closingTagIndex = xhtml.lastIndexOf(closingTag);
	if (closingTagIndex < 0) {
		return `${xhtml}\n${fragment}`;
	}

	return `${xhtml.slice(0, closingTagIndex)}${fragment}\n${xhtml.slice(closingTagIndex)}`;
}

function noteMatchesTagQuery(
	plugin: VaultBinderPlugin,
	file: TFile,
	query: TagQuery,
	requireAllTags: boolean
): boolean {
	const lowercasePath = file.path.toLowerCase();

	if (query.excludePaths.some((p) => lowercasePath.includes(p))) {
		return false;
	}

	if (query.includePaths.length > 0 && !query.includePaths.some((p) => lowercasePath.includes(p))) {
		return false;
	}

	const cache = plugin.app.metadataCache.getFileCache(file);
	if (!cache) {
		return false;
	}

	const noteTags = collectTags(cache);

	if (query.excludeTags.some((tag) => noteTags.has(tag))) {
		return false;
	}

	if (query.includeTags.length === 0) {
		// If there are no tags to include, it's a match if not excluded by path.
		// (Assuming a path-only or exclusion-only query is valid)
		return true;
	}

	return requireAllTags
		? query.includeTags.every((tag) => noteTags.has(tag))
		: query.includeTags.some((tag) => noteTags.has(tag));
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

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}
