import { App, PluginSettingTab, Setting } from "obsidian";
import VaultBinderPlugin from "./main";

export type EpubChapterSortMode =
	| "path-asc"
	| "path-desc"
	| "title-asc"
	| "title-desc"
	| "modified-asc"
	| "modified-desc";

export interface EpubExportProfile {
	id: string;
	name: string;
	tagQuery: string;
	requireAllTags: boolean;
	outputFolder: string;
	sortMode: EpubChapterSortMode;
}

export interface StoryBookEntry {
	id: string;
	title: string;
	notePaths: string;
}

export interface StoryBookProfile {
	id: string;
	name: string;
	outputFolder: string;
	entries: StoryBookEntry[];
}

export interface VaultBinderSettings {
	enableFancyStoryAnalyzer: boolean;
	enableXhtmlPreviewCommand: boolean;
	enableEpubExportCommand: boolean;
	enableTagSelectionEpubExportCommand: boolean;
	enableProfileEpubExportCommand: boolean;
	enableStoryProfileEpubExportCommand: boolean;
	enableStoryProfilePreviewCommand: boolean;
	tagSelectionQuery: string;
	tagSelectionRequireAll: boolean;
	tagSelectionSortMode: EpubChapterSortMode;
	tagSelectionOutputFolder: string;
	defaultBookLanguage: string;
	defaultBookCreator: string;
	exportProfiles: EpubExportProfile[];
	defaultExportProfileId: string;
	storyBookProfiles: StoryBookProfile[];
	defaultStoryBookProfileId: string;
	exportVersionByKey: Record<string, number>;
}

export const DEFAULT_SETTINGS: VaultBinderSettings = {
	enableFancyStoryAnalyzer: true,
	enableXhtmlPreviewCommand: true,
	enableEpubExportCommand: true,
	enableTagSelectionEpubExportCommand: true,
	enableProfileEpubExportCommand: true,
	enableStoryProfileEpubExportCommand: true,
	enableStoryProfilePreviewCommand: true,
	tagSelectionQuery: "#lorebook",
	tagSelectionRequireAll: false,
	tagSelectionSortMode: "path-asc",
	tagSelectionOutputFolder: "",
	defaultBookLanguage: "en",
	defaultBookCreator: "",
	exportProfiles: [createDefaultExportProfile("#lorebook")],
	defaultExportProfileId: "default-profile",
	storyBookProfiles: [createDefaultStoryBookProfile()],
	defaultStoryBookProfileId: "default-story-profile",
	exportVersionByKey: {},
};

export function ensureExportProfiles(settings: VaultBinderSettings): void {
	settings.tagSelectionSortMode = normalizeChapterSortMode(settings.tagSelectionSortMode);
	settings.defaultBookLanguage = normalizeLanguageCode(settings.defaultBookLanguage);
	settings.defaultBookCreator = settings.defaultBookCreator.trim();
	if (!Array.isArray(settings.exportProfiles)) {
		settings.exportProfiles = [];
	}
	if (!Array.isArray(settings.storyBookProfiles)) {
		settings.storyBookProfiles = [];
	}

	if (settings.exportProfiles.length > 0) {
		for (const profile of settings.exportProfiles) {
			profile.id = profile.id?.trim() || createExportProfileId();
			profile.name = profile.name?.trim() || "New profile";
			profile.tagQuery = profile.tagQuery?.trim() || "#lorebook";
			profile.outputFolder = profile.outputFolder?.trim() || "";
			profile.sortMode = normalizeChapterSortMode(profile.sortMode);
		}

		const hasDefault = settings.exportProfiles.some(
			(profile) => profile.id === settings.defaultExportProfileId
		);
		if (!hasDefault) {
			settings.defaultExportProfileId = settings.exportProfiles[0]?.id ?? "default-profile";
		}
	} else {
		const defaultProfile = createDefaultExportProfile(settings.tagSelectionQuery);
		settings.exportProfiles = [defaultProfile];
		settings.defaultExportProfileId = defaultProfile.id;
	}

	if (settings.storyBookProfiles.length > 0) {
		for (const profile of settings.storyBookProfiles) {
			normalizeStoryBookProfile(profile);
		}

		const hasDefaultStory = settings.storyBookProfiles.some(
			(profile) => profile.id === settings.defaultStoryBookProfileId
		);
		if (!hasDefaultStory) {
			settings.defaultStoryBookProfileId =
				settings.storyBookProfiles[0]?.id ?? "default-story-profile";
		}
	} else {
		const defaultStoryProfile = createDefaultStoryBookProfile();
		settings.storyBookProfiles = [defaultStoryProfile];
		settings.defaultStoryBookProfileId = defaultStoryProfile.id;
	}
}

function createDefaultExportProfile(tagQuery: string): EpubExportProfile {
	return {
		id: "default-profile",
		name: "Default collection",
		tagQuery: tagQuery.trim().length > 0 ? tagQuery : "#lorebook",
		requireAllTags: false,
		outputFolder: "",
		sortMode: "path-asc",
	};
}

export function createNewExportProfile(tagQuery = "#lorebook"): EpubExportProfile {
	return {
		id: createExportProfileId(),
		name: "New profile",
		tagQuery: tagQuery.trim().length > 0 ? tagQuery : "#lorebook",
		requireAllTags: false,
		outputFolder: "",
		sortMode: "path-asc",
	};
}

function createExportProfileId(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return `profile-${Date.now()}`;
}

function createDefaultStoryBookProfile(): StoryBookProfile {
	return {
		id: "default-story-profile",
		name: "Default story book",
		outputFolder: "",
		entries: [
			{
				id: "default-story-entry",
				title: "",
				notePaths: "",
			},
		],
	};
}

export function createNewStoryBookProfile(): StoryBookProfile {
	return {
		id: createStoryProfileId(),
		name: "New story profile",
		outputFolder: "",
		entries: [createNewStoryBookEntry()],
	};
}

function createStoryEntryId(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return `story-entry-${Date.now()}`;
}

export function createNewStoryBookEntry(): StoryBookEntry {
	return {
		id: createStoryEntryId(),
		title: "",
		notePaths: "",
	};
}

function normalizeStoryBookProfile(profile: StoryBookProfile): void {
	profile.id = profile.id?.trim() || createStoryProfileId();
	profile.name = profile.name?.trim() || "New story profile";
	profile.outputFolder = profile.outputFolder?.trim() || "";
	if (!Array.isArray(profile.entries)) {
		profile.entries = [];
	}

	for (const entry of profile.entries) {
		entry.id = entry.id?.trim() || createStoryEntryId();
		entry.title = entry.title?.trim() || "";
		entry.notePaths = entry.notePaths?.trim() || "";
	}

	if (profile.entries.length === 0) {
		profile.entries.push({
			id: createStoryEntryId(),
			title: "",
			notePaths: "",
		});
	}
}

function createStoryProfileId(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return `story-profile-${Date.now()}`;
}

function normalizeChapterSortMode(value: unknown): EpubChapterSortMode {
	if (
		value === "path-asc" ||
		value === "path-desc" ||
		value === "title-asc" ||
		value === "title-desc" ||
		value === "modified-asc" ||
		value === "modified-desc"
	) {
		return value;
	}

	return "path-asc";
}

function normalizeLanguageCode(value: unknown): string {
	const candidate = typeof value === "string" ? value.trim() : "";
	if (/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(candidate)) {
		return candidate.toLowerCase();
	}

	return "en";
}

export class VaultBinderSettingTab extends PluginSettingTab {
	plugin: VaultBinderPlugin;

	constructor(app: App, plugin: VaultBinderPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		ensureExportProfiles(this.plugin.settings);

		new Setting(containerEl)
			.setName("Book manager")
			.setDesc("Open the dedicated interface for managing wiki and story book profiles.")
			.addButton((button) =>
				button.setButtonText("Open book manager").onClick(async () => {
					const { BookManagerModal } = await import("./ui/BookManagerModal");
					new BookManagerModal(this.plugin).open();
				})
			);

		new Setting(containerEl)
			.setName("Enable fancy a story analyzer command")
			.setDesc(
				"Adds a command that scans the active note for fancy a story patterns and maps them to vault-binder canonical nodes."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableFancyStoryAnalyzer)
					.onChange(async (value) => {
						this.plugin.settings.enableFancyStoryAnalyzer = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Enable xhtml preview command")
			.setDesc(
				"Adds a command that parses supported callouts and renders an epub-safe xhtml preview."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableXhtmlPreviewCommand)
					.onChange(async (value) => {
						this.plugin.settings.enableXhtmlPreviewCommand = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Enable epub export command")
			.setDesc(
				"Adds a command that exports the active note into a single-chapter epub file."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableEpubExportCommand)
					.onChange(async (value) => {
						this.plugin.settings.enableEpubExportCommand = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Enable tag selection epub export command")
			.setDesc(
				"Adds a command that exports all notes matching the configured tag query into a multi-chapter epub."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableTagSelectionEpubExportCommand)
					.onChange(async (value) => {
						this.plugin.settings.enableTagSelectionEpubExportCommand = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Tag selection query")
			.setDesc(
				"Comma or space-separated tags. Notes matching any tag are included in collection export."
			)
			.addText((text) =>
				text
					.setPlaceholder("#lorebook #campaign")
					.setValue(this.plugin.settings.tagSelectionQuery)
					.onChange(async (value) => {
						this.plugin.settings.tagSelectionQuery = value.trim();
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Require all tags for selection")
			.setDesc(
				"When enabled, collection export only includes notes that contain every tag in the query."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.tagSelectionRequireAll)
					.onChange(async (value) => {
						this.plugin.settings.tagSelectionRequireAll = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Tag selection chapter sort")
			.setDesc("Controls chapter order for tag selection exports.")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("path-asc", "Path (a to z)")
					.addOption("path-desc", "Path (z to a)")
					.addOption("title-asc", "Title (a to z)")
					.addOption("title-desc", "Title (z to a)")
					.addOption("modified-asc", "Modified time (oldest first)")
					.addOption("modified-desc", "Modified time (newest first)")
					.setValue(this.plugin.settings.tagSelectionSortMode)
					.onChange(async (value) => {
						this.plugin.settings.tagSelectionSortMode = normalizeChapterSortMode(value);
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Tag selection output folder")
			.setDesc("Optional vault-relative folder for tag selection export output.")
			.addText((text) =>
				text
					.setPlaceholder("Exports folder")
					.setValue(this.plugin.settings.tagSelectionOutputFolder)
					.onChange(async (value) => {
						this.plugin.settings.tagSelectionOutputFolder = value.trim();
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Default epub language")
			.setDesc("Use a language code in epub metadata (for example: en, en-us, de).")
			.addText((text) =>
				text
					.setPlaceholder("Language code")
					.setValue(this.plugin.settings.defaultBookLanguage)
					.onChange(async (value) => {
						this.plugin.settings.defaultBookLanguage = normalizeLanguageCode(value);
						await this.plugin.saveSettings();
						this.display();
					})
			);

		new Setting(containerEl)
			.setName("Default epub creator")
			.setDesc("Optional author/creator metadata used for all exports.")
			.addText((text) =>
				text
					.setPlaceholder("Vault owner")
					.setValue(this.plugin.settings.defaultBookCreator)
					.onChange(async (value) => {
						this.plugin.settings.defaultBookCreator = value.trim();
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Enable profile epub export command")
			.setDesc(
				"Adds a command that lets you pick a configured export profile and build an epub."
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableProfileEpubExportCommand)
					.onChange(async (value) => {
						this.plugin.settings.enableProfileEpubExportCommand = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Default export profile")
			.setDesc("Used by the one-click default profile export command.")
			.addDropdown((dropdown) => {
				for (const profile of this.plugin.settings.exportProfiles) {
					const label = profile.name.trim().length > 0 ? profile.name : profile.id;
					dropdown.addOption(profile.id, label);
				}

				dropdown
					.setValue(this.plugin.settings.defaultExportProfileId)
					.onChange(async (value) => {
						this.plugin.settings.defaultExportProfileId = value;
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName("Export profiles")
			.setHeading()
			.setDesc(
				"Profiles define query, matching mode, and output folder for reusable collection exports."
			);

		this.plugin.settings.exportProfiles.forEach((profile, index) => {
			const profileContainer = containerEl.createDiv();
			new Setting(profileContainer).setName(`Profile ${index + 1}`).setHeading();

			new Setting(profileContainer)
				.setName("Name")
				.addText((text) =>
					text
						.setPlaceholder("Campaign lorebook")
						.setValue(profile.name)
						.onChange(async (value) => {
							profile.name = value.trim();
							await this.plugin.saveSettings();
						})
				);

			new Setting(profileContainer)
				.setName("Tag query")
				.setDesc("Comma or space-separated tags.")
				.addText((text) =>
					text
						.setPlaceholder("#lorebook #campaign")
						.setValue(profile.tagQuery)
						.onChange(async (value) => {
							profile.tagQuery = value.trim();
							await this.plugin.saveSettings();
						})
				);

			new Setting(profileContainer)
				.setName("Require all tags")
				.addToggle((toggle) =>
					toggle
						.setValue(profile.requireAllTags)
						.onChange(async (value) => {
							profile.requireAllTags = value;
							await this.plugin.saveSettings();
						})
				);

			new Setting(profileContainer)
				.setName("Output folder")
				.setDesc("Optional vault-relative folder for epub output.")
				.addText((text) =>
					text
						.setPlaceholder("Exports folder")
						.setValue(profile.outputFolder)
						.onChange(async (value) => {
							profile.outputFolder = value.trim();
							await this.plugin.saveSettings();
						})
				);

			new Setting(profileContainer)
				.setName("Chapter sort")
				.setDesc("Controls chapter order in the generated ebook.")
				.addDropdown((dropdown) =>
					dropdown
						.addOption("path-asc", "Path (a to z)")
						.addOption("path-desc", "Path (z to a)")
						.addOption("title-asc", "Title (a to z)")
						.addOption("title-desc", "Title (z to a)")
						.addOption("modified-asc", "Modified time (oldest first)")
						.addOption("modified-desc", "Modified time (newest first)")
						.setValue(profile.sortMode)
						.onChange(async (value) => {
							profile.sortMode = normalizeChapterSortMode(value);
							await this.plugin.saveSettings();
						})
				);

			new Setting(profileContainer)
				.setName("Delete profile")
				.setDesc("Remove this profile.")
				.addButton((button) =>
					button
						.setButtonText("Delete profile")
						.setWarning()
						.onClick(async () => {
							this.plugin.settings.exportProfiles = this.plugin.settings.exportProfiles.filter(
								(entry) => entry.id !== profile.id
							);
							ensureExportProfiles(this.plugin.settings);
							await this.plugin.saveSettings();
							this.display();
						})
				);
		});

		new Setting(containerEl)
			.setName("Add export profile")
			.addButton((button) =>
				button.setButtonText("Add profile").onClick(async () => {
					this.plugin.settings.exportProfiles.push({
						id: createExportProfileId(),
						name: "New profile",
						tagQuery: "#lorebook",
						requireAllTags: false,
						outputFolder: "",
						sortMode: "path-asc",
					});
					ensureExportProfiles(this.plugin.settings);
					await this.plugin.saveSettings();
					this.display();
				})
			);

		new Setting(containerEl)
			.setName("Enable story profile epub export command")
			.setDesc("Adds commands for exporting curated story book profiles.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableStoryProfileEpubExportCommand)
					.onChange(async (value) => {
						this.plugin.settings.enableStoryProfileEpubExportCommand = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Enable story profile preview command")
			.setDesc("Adds a command that previews story chapter order and selection diagnostics.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableStoryProfilePreviewCommand)
					.onChange(async (value) => {
						this.plugin.settings.enableStoryProfilePreviewCommand = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Default story profile")
			.setDesc("Used by the one-click default story profile export command.")
			.addDropdown((dropdown) => {
				for (const profile of this.plugin.settings.storyBookProfiles) {
					const label = profile.name.trim().length > 0 ? profile.name : profile.id;
					dropdown.addOption(profile.id, label);
				}

				dropdown
					.setValue(this.plugin.settings.defaultStoryBookProfileId)
					.onChange(async (value) => {
						this.plugin.settings.defaultStoryBookProfileId = value;
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName("Story book profiles")
			.setHeading()
			.setDesc(
				"Story profiles define an explicit ordered chapter list using one or more notes per entry."
			);

		this.plugin.settings.storyBookProfiles.forEach((profile, index) => {
			const profileContainer = containerEl.createDiv();
			new Setting(profileContainer).setName(`Story profile ${index + 1}`).setHeading();

			new Setting(profileContainer)
				.setName("Name")
				.addText((text) =>
					text
						.setPlaceholder("Anthology volume 1")
						.setValue(profile.name)
						.onChange(async (value) => {
							profile.name = value.trim();
							await this.plugin.saveSettings();
						})
				);

			new Setting(profileContainer)
				.setName("Output folder")
				.setDesc("Optional vault-relative folder for epub output.")
				.addText((text) =>
					text
						.setPlaceholder("Exports folder")
						.setValue(profile.outputFolder)
						.onChange(async (value) => {
							profile.outputFolder = value.trim();
							await this.plugin.saveSettings();
						})
				);

			profile.entries.forEach((entry, entryIndex) => {
				const entryContainer = profileContainer.createDiv();
				new Setting(entryContainer).setName(`Entry ${entryIndex + 1}`).setHeading();

				new Setting(entryContainer)
					.setName("Entry order")
					.setDesc("Move this entry up or down in story order.")
					.addButton((button) =>
						button.setButtonText("Move up").onClick(async () => {
							if (entryIndex === 0) {
								return;
							}

							const previous = profile.entries[entryIndex - 1];
							const current = profile.entries[entryIndex];
							if (!previous || !current) {
								return;
							}

							profile.entries[entryIndex - 1] = current;
							profile.entries[entryIndex] = previous;
							await this.plugin.saveSettings();
							this.display();
						})
					)
					.addButton((button) =>
						button.setButtonText("Move down").onClick(async () => {
							if (entryIndex >= profile.entries.length - 1) {
								return;
							}

							const next = profile.entries[entryIndex + 1];
							const current = profile.entries[entryIndex];
							if (!next || !current) {
								return;
							}

							profile.entries[entryIndex + 1] = current;
							profile.entries[entryIndex] = next;
							await this.plugin.saveSettings();
							this.display();
						})
					);

				new Setting(entryContainer)
					.setName("Entry title")
					.setDesc(
						"Optional label used for profile organization and chapter naming."
					)
					.addText((text) =>
						text
							.setPlaceholder("The red moon")
							.setValue(entry.title)
							.onChange(async (value) => {
								entry.title = value.trim();
								await this.plugin.saveSettings();
							})
					);

				new Setting(entryContainer)
					.setName("Note paths")
					.setDesc(
						"Ordered note paths, separated by new lines or commas. Set chapter titles with path => title, or with wikilink aliases."
					)
					.addTextArea((textArea) =>
						textArea
							.setPlaceholder(
								"stories/red-moon/chapter-1.md => Dawn\n[[stories/red-moon/chapter-2|Dusk]]"
							)
							.setValue(entry.notePaths)
							.onChange(async (value) => {
								entry.notePaths = value.trim();
								await this.plugin.saveSettings();
							})
					);

				new Setting(entryContainer)
					.setName("Delete entry")
					.setDesc("Remove this story entry from the profile.")
					.addButton((button) =>
						button
							.setButtonText("Delete entry")
							.setWarning()
							.onClick(async () => {
								profile.entries = profile.entries.filter((item) => item.id !== entry.id);
								normalizeStoryBookProfile(profile);
								await this.plugin.saveSettings();
								this.display();
							})
					);
			});

			new Setting(profileContainer)
				.setName("Add entry")
				.addButton((button) =>
					button.setButtonText("Add entry").onClick(async () => {
						profile.entries.push({
							id: createStoryEntryId(),
							title: "",
							notePaths: "",
						});
						await this.plugin.saveSettings();
						this.display();
					})
				);

			new Setting(profileContainer)
				.setName("Delete story profile")
				.setDesc("Remove this story profile.")
				.addButton((button) =>
					button
						.setButtonText("Delete profile")
						.setWarning()
						.onClick(async () => {
							this.plugin.settings.storyBookProfiles =
								this.plugin.settings.storyBookProfiles.filter((item) => item.id !== profile.id);
							ensureExportProfiles(this.plugin.settings);
							await this.plugin.saveSettings();
							this.display();
						})
				);
		});

		new Setting(containerEl)
			.setName("Add story profile")
			.addButton((button) =>
				button.setButtonText("Add profile").onClick(async () => {
					this.plugin.settings.storyBookProfiles.push({
						id: createStoryProfileId(),
						name: "New story profile",
						outputFolder: "",
						entries: [
							{
								id: createStoryEntryId(),
								title: "",
								notePaths: "",
							},
						],
					});
					ensureExportProfiles(this.plugin.settings);
					await this.plugin.saveSettings();
					this.display();
				})
			);
	}
}
