import { Notice, TFile, type CachedMetadata, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import { parseSupportedFancyStoryNodes } from "../features/fancyAStory/supportedNodes";
import { renderSupportedNodesAsXhtml } from "../epub/xhtml/renderSupportedNodes";
import { buildEpubBook } from "../epub/buildEpubBook";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";

export async function exportTagSelectionAsEpub(plugin: VaultBinderPlugin): Promise<void> {
	const queryTags = parseTagQuery(plugin.settings.tagSelectionQuery);
	const requireAllTags = plugin.settings.tagSelectionRequireAll;
	if (queryTags.length === 0) {
		new Notice("Set at least one tag in the tag selection query setting.");
		return;
	}

	const files = plugin.app.vault.getMarkdownFiles();
	const matchingFiles = files.filter((file) =>
		noteMatchesTagQuery(plugin, file, queryTags, requireAllTags)
	);
	if (matchingFiles.length === 0) {
		new Notice("No notes matched the configured tag selection query.");
		return;
	}

	matchingFiles.sort((left, right) => left.path.localeCompare(right.path));

	const chapters: Array<{ title: string; xhtml: string }> = [];
	let skipped = 0;

	for (const file of matchingFiles) {
		const markdown = await plugin.app.vault.cachedRead(file);
		const nodes = parseSupportedFancyStoryNodes(markdown);
		if (nodes.length === 0) {
			skipped += 1;
			continue;
		}

		chapters.push({
			title: file.basename,
			xhtml: renderSupportedNodesAsXhtml(nodes, file.basename),
		});
	}

	if (chapters.length === 0) {
		new Notice(
			`Matched ${matchingFiles.length} notes, but none contained currently supported renderable blocks.`
		);
		return;
	}

	const versionKey = `query:${queryTags.slice().sort().join(",")}`;
	const version = getPendingExportVersion(plugin, versionKey);
	const collectionTitle = buildCollectionTitle(queryTags, version);
	const epubBytes = buildEpubBook({
		title: collectionTitle,
		chapters,
	});

	const outputPath = await getNextAvailableCollectionPath(plugin, queryTags, version);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);

	const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
	new Notice(
		`EPUB collection exported (v${version}): ${outputPath} [${chapters.length} chapters${skippedSuffix}]`
	);
}

function parseTagQuery(rawQuery: string): string[] {
	return [...new Set(
		rawQuery
			.split(/[,\s]+/)
			.map((token) => normalizeTag(token))
			.filter(Boolean)
	)];
}

function normalizeTag(value: string): string {
	const trimmed = value.trim().toLowerCase();
	if (trimmed.length === 0) {
		return "";
	}

	return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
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

function buildCollectionTitle(queryTags: string[], version: number): string {
	return `Vault Binder Collection (${queryTags.join(", ")}) v${version}`;
}

async function getNextAvailableCollectionPath(
	plugin: VaultBinderPlugin,
	queryTags: string[],
	version: number
): Promise<string> {
	const queryLabel = queryTags
		.map((tag) => tag.replace(/^#/, ""))
		.join("-");
	const baseName = sanitizeFileName(queryLabel.length > 0 ? queryLabel : "collection");
	const prefix = normalizePath(`vault-binder-${baseName}`);
	const preferredPath = `${prefix}-v${version}.epub`;

	if (!(await plugin.app.vault.adapter.exists(preferredPath))) {
		return preferredPath;
	}

	for (let index = 2; index < 1000; index += 1) {
		const candidate = `${prefix}-${index}.epub`;
		if (!(await plugin.app.vault.adapter.exists(candidate))) {
			return candidate;
		}
	}

	return `${prefix}-${Date.now()}.epub`;
}

function sanitizeFileName(value: string): string {
	const sanitized = value.replace(/[\\/:*?"<>|]/g, "-").trim();
	return sanitized.length > 0 ? sanitized : "vault-binder-collection";
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
