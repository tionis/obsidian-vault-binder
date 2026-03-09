import { Notice, SuggestModal } from "obsidian";
import type VaultBinderPlugin from "../main";
import type { StoryBookProfile, StoryBookItem } from "../settings";
import {
	parseStoryNotePaths,
	resolveStoryBookSelection,
	type ResolvedStoryBookSelection,
} from "../epub/storyBookProfile";
import { ProfilePreviewModal } from "../ui/ProfilePreviewModal";

export async function previewStoryBookProfileSelection(
	plugin: VaultBinderPlugin
): Promise<void> {
	const profile = await selectStoryProfile(plugin);
	if (!profile) {
		return;
	}

	const selection = resolveStoryBookSelection(plugin, profile);
	const previewText = buildStoryProfilePreviewText(profile, selection);
	new ProfilePreviewModal(
		plugin.app,
		"Story profile preview",
		profile.name,
		previewText
	).open();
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
		const listedNotes = countNotesInItems(profile.entries);
		const details = [
			`${profile.entries.length} items`,
			`${listedNotes} listed notes`,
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
			count += parseStoryNotePaths(item.notePaths).length;
		}
	}
	return count;
}

function buildStoryProfilePreviewText(
	profile: StoryBookProfile,
	selection: ResolvedStoryBookSelection
): string {
	const lines: string[] = [];
	lines.push("Summary");
	lines.push(`Top-level items: ${profile.entries.length}`);
	lines.push(`Resolved chapters: ${selection.files.length}`);
	lines.push(`Missing paths: ${selection.missingPaths.length}`);
	lines.push(`Duplicate paths ignored: ${selection.duplicateCount}`);
	lines.push(`Empty entries: ${selection.emptyEntryCount}`);
	lines.push("");
	lines.push("Chapters (ordered)");

	if (selection.files.length === 0) {
		lines.push("(none)");
	} else {
		for (let index = 0; index < selection.files.length; index += 1) {
			const file = selection.files[index];
			if (!file) {
				continue;
			}
			const chapterTitle = selection.chapterTitleByPath.get(file.path) ?? file.basename;
			lines.push(`${index + 1}. ${chapterTitle} (${file.path})`);
		}
	}

	if (selection.missingPaths.length > 0) {
		lines.push("");
		lines.push("Missing paths");
		for (const path of selection.missingPaths) {
			lines.push(`- ${path}`);
		}
	}

	return lines.join("\n");
}
