import { Notice, SuggestModal } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { StoryBookProfile, StoryBookItem } from "../settings";
import { buildEpubBookAsync, type EpubBookItem } from "../epub/buildEpubBook";
import { buildVaultBinderIdentifier } from "../epub/bookIdentifiers";
import { resolveStoryBookSelection, type ResolvedStoryBookGroup } from "../epub/storyBookProfile";
import { buildRenderableChapters } from "../epub/tagQuerySelection";
import { getStableEpubPath, normalizeVaultFolderPath } from "../utils/vaultPaths";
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
		new Notice("Selected export profile was not found.");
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
	const selection = resolveStoryBookSelection(plugin, profile);
	if (selection.files.length === 0) {
		const missingSummary =
			selection.missingPaths.length > 0
				? ` Missing paths: ${selection.missingPaths.slice(0, 3).join(", ")}.`
				: "";
		new Notice(`No valid notes found in story profile "${profile.name}".${missingSummary}`);
		return;
	}

	reportExportProgress(options, `Reading and rendering "${profile.name}"`, 0.1);
	const {
		chapters: renderableChapters,
		chapterSourcePaths,
		assets,
		skipped,
		unresolvedImageCount,
	} = await buildRenderableChapters(plugin, selection.files, {
		audience: profile.audience,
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
	});
	if (renderableChapters.length === 0) {
		new Notice(
			`Matched ${selection.files.length} notes for "${profile.name}", but none contained renderable content.`
		);
		return;
	}

	applyStoryChapterMetadataOverrides(
		renderableChapters,
		chapterSourcePaths,
		selection.chapterTitleByPath,
		selection.chapterSceneHeaderByPath,
		selection.chapterPartTitleByPath
	);

	// Build the final hierarchical item list for the EPUB builder
	const chapterLookup = buildChapterLookup(renderableChapters, chapterSourcePaths);
	const epubItems = buildEpubItems(selection.groups, chapterLookup);

	const exportDate = new Date();
	const title = profile.name;
	reportExportProgress(options, `Packing "${profile.name}"`, 0.85);
	const epubBytes = await buildEpubBookAsync({
		title,
		chapters: epubItems,
		assets,
		language: plugin.settings.defaultBookLanguage,
		creator: plugin.settings.defaultBookCreator || undefined,
		identifier: buildVaultBinderIdentifier(profile.id),
		bookConfigId: profile.id,
		exportedAt: exportDate,
		modified: exportDate,
	});

	const outputPath = await getStoryProfilePath(plugin, profile);
	reportExportProgress(options, "Writing output file", 0.95);
	await plugin.app.vault.adapter.writeBinary(outputPath, toArrayBuffer(epubBytes));
	reportExportProgress(options, `Story profile "${profile.name}" complete`, 1);

	const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
	const unresolvedImageSuffix =
		unresolvedImageCount > 0 ? ` (${unresolvedImageCount} unresolved images)` : "";
	const missingSuffix =
		selection.missingPaths.length > 0 ? ` (${selection.missingPaths.length} missing paths)` : "";
	const duplicateSuffix =
		selection.duplicateCount > 0 ? ` (${selection.duplicateCount} duplicates ignored)` : "";
	const emptyEntrySuffix =
		selection.emptyEntryCount > 0 ? ` (${selection.emptyEntryCount} empty entries)` : "";

	new Notice(
		`Story EPUB exported from "${profile.name}": ${outputPath} [${renderableChapters.length} chapters${skippedSuffix}${unresolvedImageSuffix}${missingSuffix}${duplicateSuffix}${emptyEntrySuffix}]`
	);
}

function buildChapterLookup(
	chapters: Array<{ title: string; xhtml: string }>,
	sourcePaths: string[]
): Map<string, { title: string; xhtml: string }> {
	const lookup = new Map<string, { title: string; xhtml: string }>();
	for (let i = 0; i < chapters.length; i += 1) {
		const chapter = chapters[i];
		const path = sourcePaths[i];
		if (chapter && path) {
			lookup.set(path, chapter);
		}
	}
	return lookup;
}

function buildEpubItems(
	groups: ResolvedStoryBookGroup[],
	chapterLookup: Map<string, { title: string; xhtml: string }>
): EpubBookItem[] {
	const items: EpubBookItem[] = [];

	for (const group of groups) {
		const groupItems: EpubBookItem[] = [];

		// Add chapters in this group
		for (const file of group.files) {
			const chapter = chapterLookup.get(file.path);
			if (chapter) {
				groupItems.push({
					title: chapter.title,
					xhtml: chapter.xhtml,
				});
			}
		}

		// Add sub-groups
		groupItems.push(...buildEpubItems(group.subgroups, chapterLookup));

		if (groupItems.length > 0) {
			items.push({
				title: group.title,
				items: groupItems,
			});
		}
	}

	return items;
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
		const chapterCount = countNotesInItems(profile.entries);
		const details = [
			`${profile.entries.length} items`,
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

function countNotesInItems(items: StoryBookItem[]): number {
	let count = 0;
	for (const item of items) {
		if (item.kind === "group") {
			count += countNotesInItems(item.entries);
		} else {
			const segments = item.notePaths
				.split(/[\r\n,]+/)
				.map((part) => part.trim())
				.filter(Boolean);
			count += segments.length;
		}
	}
	return count;
}

async function getStoryProfilePath(
	plugin: VaultBinderPlugin,
	profile: StoryBookProfile
): Promise<string> {
	return getStableEpubPath(plugin, {
		outputFolder: plugin.settings.bookOutputFolder,
		baseName: profile.name,
		fallbackBaseName: "vault-binder-story-profile",
	});
}

function describeGlobalOutputFolder(plugin: VaultBinderPlugin): string {
	const folder = normalizeVaultFolderPath(plugin.settings.bookOutputFolder);
	return folder.length > 0 ? folder : "vault root";
}

function applyStoryChapterMetadataOverrides(
	chapters: Array<{ title: string; xhtml: string }>,
	chapterSourcePaths: string[],
	chapterTitleByPath: Map<string, string>,
	chapterSceneHeaderByPath: Map<string, string>,
	chapterPartTitleByPath: Map<string, string>
): void {
	for (let index = 0; index < chapters.length; index += 1) {
		const chapter = chapters[index];
		const sourcePath = chapterSourcePaths[index];
		if (!chapter || !sourcePath) {
			continue;
		}

		const overrideTitle = chapterTitleByPath.get(sourcePath);
		if (overrideTitle && overrideTitle.trim().length > 0) {
			chapter.title = overrideTitle;
		}

		const partTitle = chapterPartTitleByPath.get(sourcePath);
		const sceneHeader = chapterSceneHeaderByPath.get(sourcePath);

		if (partTitle || sceneHeader) {
			chapter.xhtml = prependMetadataHeaders(chapter.xhtml, partTitle, sceneHeader);
		}
	}
}

function prependMetadataHeaders(
	xhtml: string,
	partTitle?: string,
	sceneHeader?: string
): string {
	const headers: string[] = [];
	if (partTitle) {
		headers.push(
			`<h2 class="vault-binder-metadata-part" epub:type="part">${escapeXml(partTitle)}</h2>`
		);
	}
	if (sceneHeader) {
		headers.push(
			`<h3 class="vault-binder-metadata-scene" epub:type="bridgehead">${escapeXml(sceneHeader)}</h3>`
		);
	}

	const headerHtml = headers.join("\n");
	// Insert after <body>
	const bodyIndex = xhtml.indexOf("<body>");
	if (bodyIndex < 0) {
		return headerHtml + "\n" + xhtml;
	}

	const insertPoint = bodyIndex + 6;
	return xhtml.slice(0, insertPoint) + "\n" + headerHtml + xhtml.slice(insertPoint);
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
