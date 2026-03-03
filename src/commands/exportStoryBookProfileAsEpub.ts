import { Notice, SuggestModal, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { StoryBookProfile } from "../settings";
import { buildEpubBook } from "../epub/buildEpubBook";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";
import { resolveStoryBookSelection } from "../epub/storyBookProfile";
import { buildRenderableChapters } from "../epub/tagQuerySelection";

export async function exportStoryBookProfileAsEpub(plugin: VaultBinderPlugin): Promise<void> {
	const profile = await selectStoryProfile(plugin);
	if (!profile) {
		return;
	}

	await exportUsingStoryProfile(plugin, profile);
}

export async function exportDefaultStoryBookProfileAsEpub(plugin: VaultBinderPlugin): Promise<void> {
	const profile = plugin.settings.storyBookProfiles.find(
		(entry) => entry.id === plugin.settings.defaultStoryBookProfileId
	);
	if (!profile) {
		new Notice("Default story profile is not configured.");
		return;
	}

	await exportUsingStoryProfile(plugin, profile);
}

async function exportUsingStoryProfile(
	plugin: VaultBinderPlugin,
	profile: StoryBookProfile
): Promise<void> {
	if (profile.name.trim().length === 0) {
		new Notice(`Story profile "${profile.id}" has no name.`);
		return;
	}

	const { files, chapterTitleByPath, missingPaths, duplicateCount, emptyEntryCount } =
		resolveStoryBookSelection(plugin, profile);
	if (files.length === 0) {
		const missingSummary =
			missingPaths.length > 0 ? ` Missing paths: ${missingPaths.slice(0, 3).join(", ")}.` : "";
		new Notice(`No valid notes found in story profile "${profile.name}".${missingSummary}`);
		return;
	}

	const { chapters, chapterSourcePaths, assets, skipped, unresolvedImageCount } =
		await buildRenderableChapters(plugin, files);
	if (chapters.length === 0) {
		new Notice(`Matched ${files.length} notes for "${profile.name}", but none contained renderable content.`);
		return;
	}

	applyStoryChapterTitleOverrides(chapters, chapterSourcePaths, chapterTitleByPath);

	const versionKey = `story-profile:${profile.id}`;
	const version = getPendingExportVersion(plugin, versionKey);
	const title = `${profile.name} v${version}`;
	const epubBytes = buildEpubBook({
		title,
		chapters,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
	});

	const outputPath = await getNextAvailableStoryProfilePath(plugin, profile, version);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);

	const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
	const unresolvedImageSuffix =
		unresolvedImageCount > 0 ? ` (${unresolvedImageCount} unresolved images)` : "";
	const missingSuffix =
		missingPaths.length > 0 ? ` (${missingPaths.length} missing paths)` : "";
	const duplicateSuffix = duplicateCount > 0 ? ` (${duplicateCount} duplicates ignored)` : "";
	const emptyEntrySuffix = emptyEntryCount > 0 ? ` (${emptyEntryCount} empty entries)` : "";

	new Notice(
		`Story EPUB exported from "${profile.name}" (v${version}): ${outputPath} [${chapters.length} chapters${skippedSuffix}${unresolvedImageSuffix}${missingSuffix}${duplicateSuffix}${emptyEntrySuffix}]`
	);
}

async function selectStoryProfile(
	plugin: VaultBinderPlugin
): Promise<StoryBookProfile | null> {
	const profiles = plugin.settings.storyBookProfiles;
	if (profiles.length === 0) {
		new Notice("No story profiles configured.");
		return null;
	}

	if (profiles.length === 1) {
		return profiles[0] ?? null;
	}

	return new Promise((resolve) => {
		new StoryProfileSuggestModal(plugin, resolve).open();
	});
}

class StoryProfileSuggestModal extends SuggestModal<StoryBookProfile> {
	private readonly plugin: VaultBinderPlugin;
	private readonly resolve: (profile: StoryBookProfile | null) => void;
	private didResolve = false;

	constructor(plugin: VaultBinderPlugin, resolve: (profile: StoryBookProfile | null) => void) {
		super(plugin.app);
		this.plugin = plugin;
		this.resolve = resolve;
		this.setPlaceholder("Select story profile");
	}

	getSuggestions(query: string): StoryBookProfile[] {
		const normalizedQuery = query.trim().toLowerCase();
		if (normalizedQuery.length === 0) {
			return [...this.plugin.settings.storyBookProfiles];
		}

		return this.plugin.settings.storyBookProfiles.filter((profile) => {
			const text = `${profile.name} ${profile.outputFolder}`.toLowerCase();
			return text.includes(normalizedQuery);
		});
	}

	renderSuggestion(profile: StoryBookProfile, el: HTMLElement): void {
		el.createEl("div", { text: profile.name });
		const chapterCount = profile.entries.reduce((count, entry) => {
			const segments = entry.notePaths
				.split(/[\r\n,]+/)
				.map((part) => part.trim())
				.filter(Boolean);
			return count + segments.length;
		}, 0);
		const details = [
			`${profile.entries.length} entries`,
			`${chapterCount} listed notes`,
			profile.outputFolder.length > 0 ? profile.outputFolder : "vault root",
		];
		el.createEl("small", { text: details.join(" | ") });
	}

	onChooseSuggestion(profile: StoryBookProfile): void {
		this.didResolve = true;
		this.resolve(profile);
	}

	onClose(): void {
		if (!this.didResolve) {
			this.resolve(null);
		}
	}
}

async function getNextAvailableStoryProfilePath(
	plugin: VaultBinderPlugin,
	profile: StoryBookProfile,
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
	return sanitized.length > 0 ? sanitized : "vault-binder-story-profile";
}

function applyStoryChapterTitleOverrides(
	chapters: Array<{ title: string; xhtml: string }>,
	chapterSourcePaths: string[],
	chapterTitleByPath: Map<string, string>
): void {
	for (let index = 0; index < chapters.length; index += 1) {
		const chapter = chapters[index];
		const sourcePath = chapterSourcePaths[index];
		if (!chapter || !sourcePath) {
			continue;
		}

		const overrideTitle = chapterTitleByPath.get(sourcePath);
		if (!overrideTitle || overrideTitle.trim().length === 0) {
			continue;
		}

		chapter.title = overrideTitle;
	}
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
