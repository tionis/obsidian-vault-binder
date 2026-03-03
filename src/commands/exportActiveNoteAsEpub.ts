import { Notice, TFile } from "obsidian";
import type VaultBinderPlugin from "../main";
import { buildSingleChapterEpubAsync } from "../epub/buildSingleChapterEpub";
import { buildVaultBinderIdentifier } from "../epub/bookIdentifiers";
import { buildRenderableChapters } from "../epub/tagQuerySelection";
import { getStableEpubPath } from "../utils/vaultPaths";
import { reportExportProgress, type ExportRunOptions } from "./exportProgress";

export async function exportActiveNoteAsEpub(
	plugin: VaultBinderPlugin,
	options: ExportRunOptions = {}
): Promise<void> {
	reportExportProgress(options, "Preparing active note export", 0.02);
	const activeFile = plugin.app.workspace.getActiveFile();
	if (!activeFile || !(activeFile instanceof TFile) || activeFile.extension !== "md") {
		new Notice("Open a Markdown note to export an epub.");
		return;
	}

	const { chapters, assets, unresolvedImageCount } = await buildRenderableChapters(plugin, [activeFile], {
		audience: plugin.settings.tagSelectionAudience,
		audienceCalloutGroupMap: plugin.settings.audienceCalloutGroupMap,
		onProgress: (progress) => {
			const phaseTotal = Math.max(progress.total, 1);
			const totalSteps = phaseTotal * 2;
			const completedSteps =
				(progress.phase === "reading" ? 0 : phaseTotal) + Math.min(progress.current, phaseTotal);
			const fraction = 0.1 + (completedSteps / totalSteps) * 0.7;
			const phaseLabel = progress.phase === "reading" ? "Reading note" : "Rendering chapter";
			reportExportProgress(
				options,
				`${phaseLabel} (${Math.min(completedSteps, totalSteps)}/${totalSteps})`,
				fraction
			);
		},
	});
	const chapter = chapters[0];
	if (!chapter) {
		new Notice("No renderable content found for epub export.");
		return;
	}

	const bookId = `active-note:${activeFile.path}`;
	const exportDate = new Date();
	reportExportProgress(options, "Packing EPUB", 0.85);
	const epubBytes = await buildSingleChapterEpubAsync({
		title: activeFile.basename,
		chapterTitle: activeFile.basename,
		chapterXhtml: chapter.xhtml,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
		identifier: buildVaultBinderIdentifier(bookId),
		bookConfigId: bookId,
		exportedAt: exportDate,
		modified: exportDate,
	});

	const outputPath = await getStableEpubPath(plugin, {
		outputFolder: plugin.settings.bookOutputFolder,
		baseName: activeFile.basename,
		fallbackBaseName: "vault-binder-export",
	});
	reportExportProgress(options, "Writing output file", 0.95);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	reportExportProgress(options, "Active note export complete", 1);
	const unresolvedImageSuffix =
		unresolvedImageCount > 0 ? ` (${unresolvedImageCount} unresolved images)` : "";
	new Notice(`EPUB exported: ${outputPath}${unresolvedImageSuffix}`);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
