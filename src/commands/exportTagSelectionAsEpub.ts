import { Notice } from "obsidian";
import type VaultBinderPlugin from "../main";
import { buildEpubBookAsync } from "../epub/buildEpubBook";
import { buildVaultBinderIdentifier } from "../epub/bookIdentifiers";
import { sortMarkdownFilesForExport } from "../epub/chapterSorting";
import {
	buildRenderableChapters,
	getMatchingFilesForTagQuery,
	parseTagQuery,
	isTagQueryEmpty,
	stringifyTagQuery,
	type TagQuery,
} from "../epub/tagQuerySelection";
import { getStableEpubPath } from "../utils/vaultPaths";
import { reportExportProgress, type ExportRunOptions } from "./exportProgress";

export async function exportTagSelectionAsEpub(
	plugin: VaultBinderPlugin,
	options: ExportRunOptions = {}
): Promise<void> {
	reportExportProgress(options, "Preparing quick tag export", 0.02);
	const query = parseTagQuery(plugin.settings.tagSelectionQuery);
	const requireAllTags = plugin.settings.tagSelectionRequireAll;
	if (isTagQueryEmpty(query)) {
		new Notice("Set at least one tag or path filter in the tag selection query setting.");
		return;
	}

	reportExportProgress(options, "Finding matching notes", 0.08);
	const matchingFiles = getMatchingFilesForTagQuery(plugin, query, requireAllTags);
	if (matchingFiles.length === 0) {
		new Notice("No notes matched the configured tag selection query.");
		return;
	}

	const sortedFiles = sortMarkdownFilesForExport(
		matchingFiles,
		plugin.settings.tagSelectionSortMode
	);
	reportExportProgress(options, "Reading and rendering notes", 0.1);
	const { chapters, assets, skipped, unresolvedImageCount } = await buildRenderableChapters(
		plugin,
		sortedFiles,
		{
			audience: plugin.settings.tagSelectionAudience,
			audienceCalloutGroupMap: plugin.settings.audienceCalloutGroupMap,
			onProgress: (progress) => {
				const phaseTotal = Math.max(progress.total, 1);
				const totalSteps = phaseTotal * 2;
				const completedSteps =
					(progress.phase === "reading" ? 0 : phaseTotal) +
					Math.min(progress.current, phaseTotal);
				const fraction = 0.1 + (completedSteps / totalSteps) * 0.7;
				const phaseLabel =
					progress.phase === "reading" ? "Reading notes" : "Rendering chapters";
				reportExportProgress(
					options,
					`${phaseLabel} (${Math.min(completedSteps, totalSteps)}/${totalSteps})`,
					fraction
				);
			},
		}
	);

	if (chapters.length === 0) {
		new Notice(`Matched ${matchingFiles.length} notes, but none contained renderable content.`);
		return;
	}

	const exportDate = new Date();
	const bookId = buildQuickTagBookId(query);
	const collectionTitle = buildCollectionTitle(query);
	reportExportProgress(options, "Packing EPUB", 0.85);
	const epubBytes = await buildEpubBookAsync({
		title: collectionTitle,
		chapters,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
		identifier: buildVaultBinderIdentifier(bookId),
		bookConfigId: bookId,
		exportedAt: exportDate,
		modified: exportDate,
	});

	const outputPath = await getCollectionPath(plugin, collectionTitle);
	reportExportProgress(options, "Writing output file", 0.95);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	reportExportProgress(options, "Quick tag export complete", 1);

	const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
	const unresolvedImageSuffix =
		unresolvedImageCount > 0 ? ` (${unresolvedImageCount} unresolved images)` : "";
	new Notice(
		`EPUB collection exported: ${outputPath} [${chapters.length} chapters${skippedSuffix}${unresolvedImageSuffix}]`
	);
}

function buildCollectionTitle(query: TagQuery): string {
	const summary = stringifyTagQuery(query);
	return `Vault Binder Collection (${summary})`;
}

function buildQuickTagBookId(query: TagQuery): string {
	const summary = stringifyTagQuery(query);
	return `quick-tag-selection:${summary}`;
}

async function getCollectionPath(
	plugin: VaultBinderPlugin,
	collectionTitle: string
): Promise<string> {
	return getStableEpubPath(plugin, {
		outputFolder: plugin.settings.bookOutputFolder,
		baseName: collectionTitle,
		fallbackBaseName: "vault-binder-collection",
	});
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
