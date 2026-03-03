import { normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";

interface StableEpubPathOptions {
	outputFolder: string;
	baseName: string;
	fallbackBaseName: string;
}

export function normalizeVaultFolderPath(value: string): string {
	const trimmed = value.trim().replace(/^\/+|\/+$/g, "");
	return trimmed.length > 0 ? normalizePath(trimmed) : "";
}

export async function ensureVaultFolderPath(
	plugin: VaultBinderPlugin,
	folderPath: string
): Promise<void> {
	const normalizedFolder = normalizeVaultFolderPath(folderPath);
	if (normalizedFolder.length === 0) {
		return;
	}

	const segments = normalizedFolder.split("/").filter(Boolean);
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

export function sanitizeFileName(value: string, fallback: string): string {
	const sanitized = value.replace(/[\\/:*?"<>|]/g, "-").trim();
	return sanitized.length > 0 ? sanitized : fallback;
}

export async function getStableEpubPath(
	plugin: VaultBinderPlugin,
	options: StableEpubPathOptions
): Promise<string> {
	const outputFolder = normalizeVaultFolderPath(options.outputFolder);
	if (outputFolder.length > 0) {
		await ensureVaultFolderPath(plugin, outputFolder);
	}

	const baseName = sanitizeFileName(options.baseName, options.fallbackBaseName);
	const outputName = `${baseName}.epub`;
	return outputFolder.length > 0
		? normalizePath(`${outputFolder}/${outputName}`)
		: normalizePath(outputName);
}
