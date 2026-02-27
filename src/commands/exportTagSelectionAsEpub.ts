import { Notice, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import { buildEpubBook } from "../epub/buildEpubBook";
import { sortMarkdownFilesForExport } from "../epub/chapterSorting";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";
import { buildRenderableChapters, getMatchingFilesForTagQuery, parseTagQuery } from "../epub/tagQuerySelection";

export async function exportTagSelectionAsEpub(plugin: VaultBinderPlugin): Promise<void> {
	const queryTags = parseTagQuery(plugin.settings.tagSelectionQuery);
	const requireAllTags = plugin.settings.tagSelectionRequireAll;
	if (queryTags.length === 0) {
		new Notice("Set at least one tag in the tag selection query setting.");
		return;
	}

	const matchingFiles = getMatchingFilesForTagQuery(plugin, queryTags, requireAllTags);
	if (matchingFiles.length === 0) {
		new Notice("No notes matched the configured tag selection query.");
		return;
	}

	const sortedFiles = sortMarkdownFilesForExport(
		matchingFiles,
		plugin.settings.tagSelectionSortMode
	);
	const { chapters, assets, skipped, unresolvedImageCount } = await buildRenderableChapters(
		plugin,
		sortedFiles
	);

	if (chapters.length === 0) {
		new Notice(`Matched ${matchingFiles.length} notes, but none contained renderable content.`);
		return;
	}

	const versionKey = `query:${queryTags.slice().sort().join(",")}`;
	const version = getPendingExportVersion(plugin, versionKey);
	const collectionTitle = buildCollectionTitle(queryTags, version);
	const epubBytes = buildEpubBook({
		title: collectionTitle,
		chapters,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
	});

	const outputPath = await getNextAvailableCollectionPath(
		plugin,
		queryTags,
		version,
		plugin.settings.tagSelectionOutputFolder
	);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);

	const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
	const unresolvedImageSuffix =
		unresolvedImageCount > 0 ? ` (${unresolvedImageCount} unresolved images)` : "";
	new Notice(
		`EPUB collection exported (v${version}): ${outputPath} [${chapters.length} chapters${skippedSuffix}${unresolvedImageSuffix}]`
	);
}

function buildCollectionTitle(queryTags: string[], version: number): string {
	return `Vault Binder Collection (${queryTags.join(", ")}) v${version}`;
}

async function getNextAvailableCollectionPath(
	plugin: VaultBinderPlugin,
	queryTags: string[],
	version: number,
	outputFolderRaw: string
): Promise<string> {
	const outputFolder = normalizeOutputFolder(outputFolderRaw);
	if (outputFolder.length > 0) {
		await ensureFolderPath(plugin, outputFolder);
	}

	const queryLabel = queryTags
		.map((tag) => tag.replace(/^#/, ""))
		.join("-");
	const baseName = sanitizeFileName(queryLabel.length > 0 ? queryLabel : "collection");
	const prefix = outputFolder.length > 0 ? `${outputFolder}/vault-binder-${baseName}` : `vault-binder-${baseName}`;
	const preferredPath = normalizePath(`${prefix}-v${version}.epub`);

	if (!(await plugin.app.vault.adapter.exists(preferredPath))) {
		return preferredPath;
	}

	for (let index = 2; index < 1000; index += 1) {
		const candidate = normalizePath(`${prefix}-${index}.epub`);
		if (!(await plugin.app.vault.adapter.exists(candidate))) {
			return candidate;
		}
	}

	return normalizePath(`${prefix}-${Date.now()}.epub`);
}

async function ensureFolderPath(plugin: VaultBinderPlugin, folderPath: string): Promise<void> {
	const segments = folderPath.split("/").filter(Boolean);
	let current = "";

	for (const segment of segments) {
		current = current.length > 0 ? `${current}/${segment}` : segment;
		const normalized = normalizePath(current);
		if (await plugin.app.vault.adapter.exists(normalized)) {
			continue;
		}

		await plugin.app.vault.adapter.mkdir(normalized);
	}
}

function normalizeOutputFolder(value: string): string {
	const trimmed = value.trim().replace(/^\/+|\/+$/g, "");
	return trimmed.length > 0 ? normalizePath(trimmed) : "";
}

function sanitizeFileName(value: string): string {
	const sanitized = value.replace(/[\\/:*?"<>|]/g, "-").trim();
	return sanitized.length > 0 ? sanitized : "vault-binder-collection";
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
