import { Notice, SuggestModal } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { EpubExportProfile } from "../settings";
import { buildEpubBookAsync } from "../epub/buildEpubBook";
import { sortMarkdownFilesForExport } from "../epub/chapterSorting";
import { commitExportVersion, getPendingExportVersion } from "../epub/exportVersioning";
import { buildRenderableChapters, getMatchingFilesForTagQuery, parseTagQuery } from "../epub/tagQuerySelection";
import { getNextAvailableVersionedEpubPath, normalizeVaultFolderPath } from "../utils/vaultPaths";
import { reportExportProgress, type ExportRunOptions } from "./exportProgress";

export async function exportBookProfileAsEpub(
	plugin: VaultBinderPlugin,
	options: ExportRunOptions = {}
): Promise<void> {
	const profile = await selectExportProfile(plugin);
	if (!profile) {
		return;
	}

	await exportUsingProfile(plugin, profile, options);
}

export async function exportDefaultBookProfileAsEpub(
	plugin: VaultBinderPlugin,
	options: ExportRunOptions = {}
): Promise<void> {
	const profile = plugin.settings.exportProfiles.find(
		(entry) => entry.id === plugin.settings.defaultExportProfileId
	);
	if (!profile) {
		new Notice("Default export profile is not configured.");
		return;
	}

	await exportUsingProfile(plugin, profile, options);
}

export async function exportBookProfileByIdAsEpub(
	plugin: VaultBinderPlugin,
	profileId: string,
	options: ExportRunOptions = {}
): Promise<void> {
	const profile = plugin.settings.exportProfiles.find((entry) => entry.id === profileId);
	if (!profile) {
		new Notice("Selected export profile was not found.");
		return;
	}

	await exportUsingProfile(plugin, profile, options);
}

async function exportUsingProfile(
	plugin: VaultBinderPlugin,
	profile: EpubExportProfile,
	options: ExportRunOptions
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

	reportExportProgress(options, `Finding notes for "${profile.name}"`, 0.08);
	const matchingFiles = getMatchingFilesForTagQuery(plugin, queryTags, profile.requireAllTags);
	if (matchingFiles.length === 0) {
		new Notice(`No notes matched profile "${profile.name}".`);
		return;
	}

	const sortedFiles = sortMarkdownFilesForExport(matchingFiles, profile.sortMode);
	reportExportProgress(options, `Reading and rendering "${profile.name}"`, 0.1);
	const { chapters, assets, skipped, unresolvedImageCount } = await buildRenderableChapters(
		plugin,
		sortedFiles,
		{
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
		}
	);
	if (chapters.length === 0) {
		new Notice(`Matched ${matchingFiles.length} notes for "${profile.name}", but none contained renderable content.`);
		return;
	}

	const versionKey = `profile:${profile.id}`;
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

	const outputPath = await getNextAvailableProfilePath(plugin, profile, version);
	reportExportProgress(options, "Writing output file", 0.95);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	await commitExportVersion(plugin, versionKey, version);
	reportExportProgress(options, `Profile "${profile.name}" complete`, 1);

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
			describeGlobalOutputFolder(this.plugin),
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
	return getNextAvailableVersionedEpubPath(plugin, {
		outputFolder: plugin.settings.bookOutputFolder,
		baseName: profile.name,
		version,
		fallbackBaseName: "vault-binder-profile",
	});
}

function describeGlobalOutputFolder(plugin: VaultBinderPlugin): string {
	const folder = normalizeVaultFolderPath(plugin.settings.bookOutputFolder);
	return folder.length > 0 ? folder : "vault root";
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
