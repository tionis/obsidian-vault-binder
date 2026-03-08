import { Notice, SuggestModal } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { EpubExportProfile } from "../settings";
import { getMatchingFilesForTagQuery, parseTagQuery, isTagQueryEmpty } from "../epub/tagQuerySelection";
import { sortMarkdownFilesForExport } from "../epub/chapterSorting";
import { ProfilePreviewModal } from "../ui/ProfilePreviewModal";

export async function previewBookProfileSelection(
	plugin: VaultBinderPlugin
): Promise<void> {
	const profile = await selectBookProfile(plugin);
	if (!profile) {
		return;
	}

	const query = parseTagQuery(profile.tagQuery);
	if (isTagQueryEmpty(query)) {
		new Notice(`Profile "${profile.name}" has no valid tags or path filters.`);
		return;
	}

	const matchingFiles = getMatchingFilesForTagQuery(
		plugin,
		query,
		profile.requireAllTags
	);
	const sortedFiles = sortMarkdownFilesForExport(matchingFiles, profile.sortMode);

	const previewText = buildBookProfilePreviewText(profile, sortedFiles);
	new ProfilePreviewModal(
		plugin.app,
		"Wiki profile preview",
		profile.name,
		previewText
	).open();
}

async function selectBookProfile(
	plugin: VaultBinderPlugin
): Promise<EpubExportProfile | null> {
	const profiles = plugin.settings.exportProfiles;
	if (profiles.length === 0) {
		new Notice("No wiki profiles configured.");
		return null;
	}

	if (profiles.length === 1) {
		return profiles[0] ?? null;
	}

	return new Promise((resolve) => {
		new BookProfileSuggestModal(plugin, resolve).open();
	});
}

class BookProfileSuggestModal extends SuggestModal<EpubExportProfile> {
	private readonly plugin: VaultBinderPlugin;
	private readonly resolve: (profile: EpubExportProfile | null) => void;
	private didResolve = false;

	constructor(plugin: VaultBinderPlugin, resolve: (profile: EpubExportProfile | null) => void) {
		super(plugin.app);
		this.plugin = plugin;
		this.resolve = resolve;
		this.setPlaceholder("Select wiki profile");
	}

	getSuggestions(query: string): EpubExportProfile[] {
		const normalizedQuery = query.trim().toLowerCase();
		if (normalizedQuery.length === 0) {
			return [...this.plugin.settings.exportProfiles];
		}

		return this.plugin.settings.exportProfiles.filter((profile) => {
			const text = profile.name.toLowerCase();
			return text.includes(normalizedQuery);
		});
	}

	renderSuggestion(profile: EpubExportProfile, el: HTMLElement): void {
		el.createEl("div", { text: profile.name });
		el.createEl("small", { text: `Query: ${profile.tagQuery} | Sort: ${profile.sortMode}` });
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

function buildBookProfilePreviewText(
	profile: EpubExportProfile,
	sortedFiles: import("obsidian").TFile[]
): string {
	const lines: string[] = [];
	lines.push("Summary");
	lines.push(`Tag query: ${profile.tagQuery}`);
	lines.push(`Sort mode: ${profile.sortMode}`);
	lines.push(`Resolved chapters: ${sortedFiles.length}`);
	lines.push("");
	lines.push("Chapters (ordered)");

	if (sortedFiles.length === 0) {
		lines.push("(none)");
	} else {
		for (let index = 0; index < sortedFiles.length; index += 1) {
			const file = sortedFiles[index];
			if (!file) {
				continue;
			}
			lines.push(`${index + 1}. ${file.basename} (${file.path})`);
		}
	}

	return lines.join("\n");
}
