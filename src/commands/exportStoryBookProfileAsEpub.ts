import { Notice, SuggestModal } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { StoryBookProfile } from "../settings";
import { buildEpubBookAsync } from "../epub/buildEpubBook";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";
import { resolveStoryBookSelection } from "../epub/storyBookProfile";
import { buildRenderableChapters } from "../epub/tagQuerySelection";
import { getNextAvailableVersionedEpubPath, normalizeVaultFolderPath } from "../utils/vaultPaths";
import { reportExportProgress, type ExportRunOptions } from "./exportProgress";

export async function exportStoryBookProfileAsEpub(
	plugin: VaultBinderPlugin,
	options: ExportRunOptions = {}
): Promise<void> {
	const profile = await selectStoryProfile(plugin);
	if (!profile) {
		return;
	}

	await exportUsingStoryProfile(plugin, profile, options);
}

export async function exportDefaultStoryBookProfileAsEpub(
	plugin: VaultBinderPlugin,
	options: ExportRunOptions = {}
): Promise<void> {
	const profile = plugin.settings.storyBookProfiles.find(
		(entry) => entry.id === plugin.settings.defaultStoryBookProfileId
	);
	if (!profile) {
		new Notice("Default story profile is not configured.");
		return;
	}

	await exportUsingStoryProfile(plugin, profile, options);
}

export async function exportStoryBookProfileByIdAsEpub(
	plugin: VaultBinderPlugin,
	profileId: string,
	options: ExportRunOptions = {}
): Promise<void> {
	const profile = plugin.settings.storyBookProfiles.find((entry) => entry.id === profileId);
	if (!profile) {
		new Notice("Selected story profile was not found.");
		return;
	}

	await exportUsingStoryProfile(plugin, profile, options);
}

async function exportUsingStoryProfile(
	plugin: VaultBinderPlugin,
	profile: StoryBookProfile,
	options: ExportRunOptions
): Promise<void> {
	if (profile.name.trim().length === 0) {
		new Notice(`Story profile "${profile.id}" has no name.`);
		return;
	}

	reportExportProgress(options, `Resolving story selection for "${profile.name}"`, 0.08);
	const { files, chapterTitleByPath, missingPaths, duplicateCount, emptyEntryCount } =
		resolveStoryBookSelection(plugin, profile);
	if (files.length === 0) {
		const missingSummary =
			missingPaths.length > 0 ? ` Missing paths: ${missingPaths.slice(0, 3).join(", ")}.` : "";
		new Notice(`No valid notes found in story profile "${profile.name}".${missingSummary}`);
		return;
	}

	reportExportProgress(options, `Reading and rendering "${profile.name}"`, 0.1);
	const { chapters, chapterSourcePaths, assets, skipped, unresolvedImageCount } =
		await buildRenderableChapters(plugin, files, {
			audience: profile.audience,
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
		});
	if (chapters.length === 0) {
		new Notice(`Matched ${files.length} notes for "${profile.name}", but none contained renderable content.`);
		return;
	}

	applyStoryChapterTitleOverrides(chapters, chapterSourcePaths, chapterTitleByPath);

	const versionKey = `story-profile:${profile.id}`;
	const version = getPendingExportVersion(plugin, versionKey);
	const title = `${profile.name} v${version}`;
	reportExportProgress(options, `Packing "${profile.name}"`, 0.85);
	const epubBytes = await buildEpubBookAsync({
		title,
		chapters,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
	});

	const outputPath = await getNextAvailableStoryProfilePath(plugin, profile, version);
	reportExportProgress(options, "Writing output file", 0.95);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);
	reportExportProgress(options, `Story profile "${profile.name}" complete`, 1);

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
			const text = profile.name.toLowerCase();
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
			describeGlobalOutputFolder(this.plugin),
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
	return getNextAvailableVersionedEpubPath(plugin, {
		outputFolder: plugin.settings.bookOutputFolder,
		baseName: profile.name,
		version,
		fallbackBaseName: "vault-binder-story-profile",
	});
}

function describeGlobalOutputFolder(plugin: VaultBinderPlugin): string {
	const folder = normalizeVaultFolderPath(plugin.settings.bookOutputFolder);
	return folder.length > 0 ? folder : "vault root";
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
