import { Notice, TFile, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import { buildSingleChapterEpub } from "../epub/buildSingleChapterEpub";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";
import { buildRenderableChapters } from "../epub/tagQuerySelection";

export async function exportActiveNoteAsEpub(plugin: VaultBinderPlugin): Promise<void> {
	const activeFile = plugin.app.workspace.getActiveFile();
	if (!activeFile || !(activeFile instanceof TFile) || activeFile.extension !== "md") {
		new Notice("Open a Markdown note to export an epub.");
		return;
	}

	const { chapters, assets, unresolvedImageCount } = await buildRenderableChapters(plugin, [activeFile]);
	const chapter = chapters[0];
	if (!chapter) {
		new Notice("No renderable content found for epub export.");
		return;
	}

	const versionKey = `note:${activeFile.path}`;
	const version = getPendingExportVersion(plugin, versionKey);
	const versionLabel = `v${version}`;
	const epubBytes = buildSingleChapterEpub({
		title: `${activeFile.basename} ${versionLabel}`,
		chapterTitle: activeFile.basename,
		chapterXhtml: chapter.xhtml,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
	});

	const outputPath = await getNextAvailableOutputPath(plugin, activeFile, version);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);
	const unresolvedImageSuffix =
		unresolvedImageCount > 0 ? ` (${unresolvedImageCount} unresolved images)` : "";
	new Notice(`EPUB exported (${versionLabel}): ${outputPath}${unresolvedImageSuffix}`);
}

async function getNextAvailableOutputPath(
	plugin: VaultBinderPlugin,
	activeFile: TFile,
	version: number
): Promise<string> {
	const parent = activeFile.parent?.path;
	const baseName = sanitizeFileName(activeFile.basename);
	const prefix = parent ? `${parent}/${baseName}` : baseName;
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

function sanitizeFileName(value: string): string {
	const sanitized = value.replace(/[\\/:*?"<>|]/g, "-").trim();
	return sanitized.length > 0 ? sanitized : "vault-binder-export";
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
