import { Notice } from "obsidian";
import type VaultBinderPlugin from "../main";
import { buildEpubBookAsync } from "../epub/buildEpubBook";
import { sortMarkdownFilesForExport } from "../epub/chapterSorting";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";
import { buildRenderableChapters, getMatchingFilesForTagQuery, parseTagQuery } from "../epub/tagQuerySelection";
import { getNextAvailableVersionedEpubPath, sanitizeFileName } from "../utils/vaultPaths";
import { reportExportProgress, type ExportRunOptions } from "./exportProgress";

export async function exportTagSelectionAsEpub(
	plugin: VaultBinderPlugin,
	options: ExportRunOptions = {}
): Promise<void> {
	reportExportProgress(options, "Preparing quick tag export", 0.02);
	const queryTags = parseTagQuery(plugin.settings.tagSelectionQuery);
	const requireAllTags = plugin.settings.tagSelectionRequireAll;
	if (queryTags.length === 0) {
		new Notice("Set at least one tag in the tag selection query setting.");
		return;
	}

	reportExportProgress(options, "Finding matching notes", 0.08);
	const matchingFiles = getMatchingFilesForTagQuery(plugin, queryTags, requireAllTags);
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

	const versionKey = `query:${queryTags.slice().sort().join(",")}`;
	const version = getPendingExportVersion(plugin, versionKey);
	const collectionTitle = buildCollectionTitle(queryTags, version);
	reportExportProgress(options, "Packing EPUB", 0.85);
	const epubBytes = await buildEpubBookAsync({
		title: collectionTitle,
		chapters,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
	});

	const outputPath = await getNextAvailableCollectionPath(
		plugin,
		queryTags,
		version
	);
	reportExportProgress(options, "Writing output file", 0.95);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);
	reportExportProgress(options, "Quick tag export complete", 1);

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
	version: number
): Promise<string> {
	const queryLabel = queryTags
		.map((tag) => tag.replace(/^#/, ""))
		.join("-");
	const baseSuffix = sanitizeFileName(
		queryLabel.length > 0 ? queryLabel : "collection",
		"collection"
	);
	return getNextAvailableVersionedEpubPath(plugin, {
		outputFolder: plugin.settings.bookOutputFolder,
		baseName: `vault-binder-${baseSuffix}`,
		version,
		fallbackBaseName: "vault-binder-collection",
	});
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
