import { Notice, SuggestModal, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { EpubExportProfile } from "../settings";
import { buildEpubBook } from "../epub/buildEpubBook";
import { sortMarkdownFilesForExport } from "../epub/chapterSorting";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";
import { buildRenderableChapters, getMatchingFilesForTagQuery, parseTagQuery } from "../epub/tagQuerySelection";

export async function exportBookProfileAsEpub(plugin: VaultBinderPlugin): Promise<void> {
	const profile = await selectExportProfile(plugin);
	if (!profile) {
		return;
	}

	await exportUsingProfile(plugin, profile);
}

export async function exportDefaultBookProfileAsEpub(plugin: VaultBinderPlugin): Promise<void> {
	const profile = plugin.settings.exportProfiles.find(
		(entry) => entry.id === plugin.settings.defaultExportProfileId
	);
	if (!profile) {
		new Notice("Default export profile is not configured.");
		return;
	}

	await exportUsingProfile(plugin, profile);
}

async function exportUsingProfile(
	plugin: VaultBinderPlugin,
	profile: EpubExportProfile
): Promise<void> {
	if (profile.name.trim().length === 0) {
		new Notice(`Profile "${profile.id}" has no name.`);
		return;
	}

	const queryTags = parseTagQuery(profile.tagQuery);
	if (queryTags.length === 0) {
		new Notice(`Profile "${profile.name}" has no valid tags.`);
		return;
	}

	const matchingFiles = getMatchingFilesForTagQuery(plugin, queryTags, profile.requireAllTags);
	if (matchingFiles.length === 0) {
		new Notice(`No notes matched profile "${profile.name}".`);
		return;
	}

	const sortedFiles = sortMarkdownFilesForExport(matchingFiles, profile.sortMode);
	const { chapters, assets, skipped, unresolvedImageCount } = await buildRenderableChapters(
		plugin,
		sortedFiles
	);
	if (chapters.length === 0) {
		new Notice(`Matched ${matchingFiles.length} notes for "${profile.name}", but none contained renderable content.`);
		return;
	}

	const versionKey = `profile:${profile.id}`;
	const version = getPendingExportVersion(plugin, versionKey);
	const title = `${profile.name} v${version}`;
	const epubBytes = buildEpubBook({
		title,
		chapters,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
	});

	const outputPath = await getNextAvailableProfilePath(plugin, profile, version);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);

	const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
	const unresolvedImageSuffix =
		unresolvedImageCount > 0 ? ` (${unresolvedImageCount} unresolved images)` : "";
	new Notice(
		`EPUB exported from profile "${profile.name}" (v${version}): ${outputPath} [${chapters.length} chapters${skippedSuffix}${unresolvedImageSuffix}]`
	);
}

async function selectExportProfile(
	plugin: VaultBinderPlugin
): Promise<EpubExportProfile | null> {
	const profiles = plugin.settings.exportProfiles;
	if (profiles.length === 0) {
		new Notice("No export profiles configured.");
		return null;
	}

	if (profiles.length === 1) {
		return profiles[0] ?? null;
	}

	return new Promise((resolve) => {
		new ExportProfileSuggestModal(plugin, resolve).open();
	});
}

class ExportProfileSuggestModal extends SuggestModal<EpubExportProfile> {
	private readonly plugin: VaultBinderPlugin;
	private readonly resolve: (profile: EpubExportProfile | null) => void;
	private didResolve = false;

	constructor(plugin: VaultBinderPlugin, resolve: (profile: EpubExportProfile | null) => void) {
		super(plugin.app);
		this.plugin = plugin;
		this.resolve = resolve;
		this.setPlaceholder("Select export profile");
	}

	getSuggestions(query: string): EpubExportProfile[] {
		const normalizedQuery = query.trim().toLowerCase();
		if (normalizedQuery.length === 0) {
			return [...this.plugin.settings.exportProfiles];
		}

		return this.plugin.settings.exportProfiles.filter((profile) => {
			const text = `${profile.name} ${profile.tagQuery}`.toLowerCase();
			return text.includes(normalizedQuery);
		});
	}

	renderSuggestion(profile: EpubExportProfile, el: HTMLElement): void {
		el.createEl("div", { text: profile.name });
		const details = [
			profile.tagQuery.length > 0 ? profile.tagQuery : "(no tags)",
			profile.requireAllTags ? "all tags" : "any tag",
			describeProfileSortMode(profile.sortMode),
			profile.outputFolder.length > 0 ? profile.outputFolder : "vault root",
		];
		el.createEl("small", { text: details.join(" | ") });
	}

	onChooseSuggestion(profile: EpubExportProfile): void {
		this.didResolve = true;
		this.resolve(profile);
	}

	onClose(): void {
		if (!this.didResolve) {
			this.resolve(null);
		}
	}
}

async function getNextAvailableProfilePath(
	plugin: VaultBinderPlugin,
	profile: EpubExportProfile,
	version: number
): Promise<string> {
	const outputFolder = normalizeOutputFolder(profile.outputFolder);
	if (outputFolder.length > 0) {
		await ensureFolderPath(plugin, outputFolder);
	}

	const baseName = sanitizeFileName(profile.name);
	const prefix = outputFolder.length > 0 ? `${outputFolder}/${baseName}` : baseName;
	const preferredPath = normalizePath(`${prefix}-v${version}.epub`);

	if (!(await plugin.app.vault.adapter.exists(preferredPath))) {
		return preferredPath;
	}

	for (let index = 2; index < 1000; index += 1) {
		const candidate = normalizePath(`${prefix}-v${version}-${index}.epub`);
		if (!(await plugin.app.vault.adapter.exists(candidate))) {
			return candidate;
		}
	}

	return normalizePath(`${prefix}-v${version}-${Date.now()}.epub`);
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
	return sanitized.length > 0 ? sanitized : "vault-binder-profile";
}

function describeProfileSortMode(sortMode: EpubExportProfile["sortMode"]): string {
	if (sortMode === "path-desc") {
		return "path Z-A";
	}
	if (sortMode === "title-asc") {
		return "title A-Z";
	}
	if (sortMode === "title-desc") {
		return "title Z-A";
	}
	if (sortMode === "modified-asc") {
		return "oldest first";
	}
	if (sortMode === "modified-desc") {
		return "newest first";
	}

	return "path A-Z";
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
