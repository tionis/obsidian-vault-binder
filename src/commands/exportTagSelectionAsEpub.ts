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
	const { chapters, assets, skipped } = await buildRenderableChapters(plugin, sortedFiles);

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
		assets,
	});

	const outputPath = await getNextAvailableCollectionPath(plugin, queryTags, version);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);

	const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
	new Notice(
		`EPUB collection exported (v${version}): ${outputPath} [${chapters.length} chapters${skippedSuffix}]`
	);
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
