import { Notice, TFile, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import { parseSupportedFancyStoryNodes } from "../features/fancyAStory/supportedNodes";
import { renderSupportedNodesAsXhtml } from "../epub/xhtml/renderSupportedNodes";
import { buildSingleChapterEpub } from "../epub/buildSingleChapterEpub";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";

export async function exportActiveNoteAsEpub(plugin: VaultBinderPlugin): Promise<void> {
	const activeFile = plugin.app.workspace.getActiveFile();
	if (!activeFile || !(activeFile instanceof TFile) || activeFile.extension !== "md") {
		new Notice("Open a Markdown note to export an epub.");
		return;
	}

	const markdown = await plugin.app.vault.cachedRead(activeFile);
	const nodes = parseSupportedFancyStoryNodes(markdown);
	if (nodes.length === 0) {
		new Notice("No supported blocks found for epub export.");
		return;
	}

	const chapterXhtml = renderSupportedNodesAsXhtml(nodes, activeFile.basename);
	const versionKey = `note:${activeFile.path}`;
	const version = getPendingExportVersion(plugin, versionKey);
	const versionLabel = `v${version}`;
	const epubBytes = buildSingleChapterEpub({
		title: `${activeFile.basename} ${versionLabel}`,
		chapterTitle: activeFile.basename,
		chapterXhtml,
	});

	const outputPath = await getNextAvailableOutputPath(plugin, activeFile, version);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);
	new Notice(`EPUB exported (${versionLabel}): ${outputPath}`);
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
