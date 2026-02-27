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

export interface VaultBinderSettings {
	enableFancyStoryAnalyzer: boolean;
	enableXhtmlPreviewCommand: boolean;
	enableEpubExportCommand: boolean;
	enableTagSelectionEpubExportCommand: boolean;
	enableProfileEpubExportCommand: boolean;
	tagSelectionQuery: string;
	tagSelectionRequireAll: boolean;
	tagSelectionSortMode: EpubChapterSortMode;
	tagSelectionOutputFolder: string;
	defaultBookLanguage: string;
	defaultBookCreator: string;
	exportProfiles: EpubExportProfile[];
	defaultExportProfileId: string;
	exportVersionByKey: Record<string, number>;
}

export const DEFAULT_SETTINGS: VaultBinderSettings = {
	enableFancyStoryAnalyzer: true,
	enableXhtmlPreviewCommand: true,
	enableEpubExportCommand: true,
	enableTagSelectionEpubExportCommand: true,
	enableProfileEpubExportCommand: true,
	tagSelectionQuery: "#lorebook",
	tagSelectionRequireAll: false,
	tagSelectionSortMode: "path-asc",
	tagSelectionOutputFolder: "",
	defaultBookLanguage: "en",
	defaultBookCreator: "",
	exportProfiles: [createDefaultExportProfile("#lorebook")],
	defaultExportProfileId: "default-profile",
	exportVersionByKey: {},
};

export function ensureExportProfiles(settings: VaultBinderSettings): void {
	settings.tagSelectionSortMode = normalizeChapterSortMode(settings.tagSelectionSortMode);
	settings.defaultBookLanguage = normalizeLanguageCode(settings.defaultBookLanguage);
	settings.defaultBookCreator = settings.defaultBookCreator.trim();

	if (settings.exportProfiles.length > 0) {
		for (const profile of settings.exportProfiles) {
			profile.sortMode = normalizeChapterSortMode(profile.sortMode);
		}

		const hasDefault = settings.exportProfiles.some(
			(profile) => profile.id === settings.defaultExportProfileId
		);
		if (!hasDefault) {
			settings.defaultExportProfileId = settings.exportProfiles[0]?.id ?? "default-profile";
		}
		return;
	}

	const defaultProfile = createDefaultExportProfile(settings.tagSelectionQuery);
	settings.exportProfiles = [defaultProfile];
	settings.defaultExportProfileId = defaultProfile.id;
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

function createExportProfileId(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return `profile-${Date.now()}`;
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
	}
}
