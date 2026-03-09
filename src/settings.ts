import { App, PluginSettingTab, Setting } from "obsidian";
import VaultBinderPlugin from "./main";
import { normalizeVaultFolderPath } from "./utils/vaultPaths";
import { FolderPickerModal } from "./ui/FolderPickerModal";
import { DEFAULT_AUDIENCE, normalizeAudienceList } from "./audience";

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
	audience: string;
	tagQuery: string;
	requireAllTags: boolean;
	sortMode: EpubChapterSortMode;
}

export interface StoryBookEntry {
	kind: "note";
	id: string;
	title: string;
	sceneHeader?: string;
	partTitle?: string;
	notePaths: string;
}

export interface StoryBookGroup {
	kind: "group";
	id: string;
	title: string;
	entries: StoryBookItem[];
}

export type StoryBookItem = StoryBookEntry | StoryBookGroup;

export interface StoryBookProfile {
	id: string;
	name: string;
	audience: string;
	entries: StoryBookItem[];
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
	tagSelectionAudience: string;
	audienceCalloutGroupMap: string;
	tagSelectionRequireAll: boolean;
	tagSelectionSortMode: EpubChapterSortMode;
	bookOutputFolder: string;
	bookConfigFolder: string;
	defaultBookLanguage: string;
	defaultBookCreator: string;
	exportProfiles: EpubExportProfile[];
	defaultExportProfileId: string;
	storyBookProfiles: StoryBookProfile[];
	defaultStoryBookProfileId: string;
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
	tagSelectionAudience: DEFAULT_AUDIENCE,
	audienceCalloutGroupMap: "",
	tagSelectionRequireAll: false,
	tagSelectionSortMode: "path-asc",
	bookOutputFolder: "vault-binder/exports",
	bookConfigFolder: "vault-binder/book-configs",
	defaultBookLanguage: "en",
	defaultBookCreator: "",
	exportProfiles: [createDefaultExportProfile("#lorebook")],
	defaultExportProfileId: "default-profile",
	storyBookProfiles: [createDefaultStoryBookProfile()],
	defaultStoryBookProfileId: "default-story-profile",
};

export function ensureExportProfiles(settings: VaultBinderSettings): void {
	settings.tagSelectionSortMode = normalizeChapterSortMode(settings.tagSelectionSortMode);
	const legacyOutputFolder = resolveLegacyOutputFolder(settings);
	settings.bookOutputFolder = normalizeFolderSetting(
		settings.bookOutputFolder,
		legacyOutputFolder.length > 0 ? legacyOutputFolder : "vault-binder/exports"
	);
	settings.bookConfigFolder = normalizeFolderSetting(
		settings.bookConfigFolder,
		"vault-binder/book-configs"
	);
	settings.defaultBookLanguage = normalizeLanguageCode(settings.defaultBookLanguage);
	settings.defaultBookCreator = settings.defaultBookCreator.trim();
	settings.tagSelectionAudience = normalizeAudienceList(
		(settings as { tagSelectionAudience?: unknown }).tagSelectionAudience
	);
	settings.audienceCalloutGroupMap = normalizeAudienceCalloutGroupMapSetting(
		(settings as { audienceCalloutGroupMap?: unknown }).audienceCalloutGroupMap
	);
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
			profile.audience = normalizeAudienceList((profile as { audience?: unknown }).audience);
			profile.tagQuery = profile.tagQuery?.trim() || "#lorebook";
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
		audience: DEFAULT_AUDIENCE,
		tagQuery: tagQuery.trim().length > 0 ? tagQuery : "#lorebook",
		requireAllTags: false,
		sortMode: "path-asc",
	};
}

export function createNewExportProfile(tagQuery = "#lorebook"): EpubExportProfile {
	return {
		id: createExportProfileId(),
		name: "New profile",
		audience: DEFAULT_AUDIENCE,
		tagQuery: tagQuery.trim().length > 0 ? tagQuery : "#lorebook",
		requireAllTags: false,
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
		audience: DEFAULT_AUDIENCE,
		entries: [
			{
				kind: "note",
				id: "default-story-entry",
				title: "",
				sceneHeader: "",
				partTitle: "",
				notePaths: "",
			},
		],
	};
}

export function createNewStoryBookProfile(): StoryBookProfile {
	return {
		id: createStoryProfileId(),
		name: "New story profile",
		audience: DEFAULT_AUDIENCE,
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
		kind: "note",
		id: createStoryEntryId(),
		title: "",
		sceneHeader: "",
		partTitle: "",
		notePaths: "",
	};
}

function createStoryGroupId(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return `story-group-${Date.now()}`;
}

export function createNewStoryBookGroup(): StoryBookGroup {
	return {
		kind: "group",
		id: createStoryGroupId(),
		title: "New Part",
		entries: [],
	};
}

function normalizeStoryBookProfile(profile: StoryBookProfile): void {
	profile.id = profile.id?.trim() || createStoryProfileId();
	profile.name = profile.name?.trim() || "New story profile";
	profile.audience = normalizeAudienceList((profile as { audience?: unknown }).audience);
	if (!Array.isArray(profile.entries)) {
		profile.entries = [];
	}

	normalizeStoryBookItems(profile.entries);

	if (profile.entries.length === 0) {
		profile.entries.push(createNewStoryBookEntry());
	}
}

function normalizeStoryBookItems(items: StoryBookItem[]): void {
	for (const item of items) {
		if (item.kind === "group") {
			item.id = item.id?.trim() || createStoryGroupId();
			item.title = item.title?.trim() || "New Part";
			if (!Array.isArray(item.entries)) {
				item.entries = [];
			}
			normalizeStoryBookItems(item.entries);
		} else {
			// Ensure kind is set for legacy entries missing it
			if (!item.kind) {
				(item as { kind: string }).kind = "note";
			}
			item.id = item.id?.trim() || createStoryEntryId();
			item.title = item.title?.trim() || "";
			item.sceneHeader = item.sceneHeader?.trim() || "";
			item.partTitle = item.partTitle?.trim() || "";
			item.notePaths = item.notePaths?.trim() || "";
		}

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

function normalizeFolderSetting(value: unknown, fallback: string): string {
	const candidate = typeof value === "string" ? normalizeVaultFolderPath(value) : "";
	if (candidate.length > 0) {
		return candidate;
	}

	return normalizeVaultFolderPath(fallback);
}

function resolveLegacyOutputFolder(settings: VaultBinderSettings): string {
	const legacyTagSelectionOutput = readLegacyFolderValue(
		(settings as { tagSelectionOutputFolder?: unknown }).tagSelectionOutputFolder
	);
	if (legacyTagSelectionOutput.length > 0) {
		return legacyTagSelectionOutput;
	}

	const exportProfiles = Array.isArray(settings.exportProfiles) ? settings.exportProfiles : [];
	for (const profile of exportProfiles) {
		const legacyProfileOutput = readLegacyFolderValue(
			(profile as { outputFolder?: unknown }).outputFolder
		);
		if (legacyProfileOutput.length > 0) {
			return legacyProfileOutput;
		}
	}

	const storyProfiles = Array.isArray(settings.storyBookProfiles)
		? settings.storyBookProfiles
		: [];
	for (const profile of storyProfiles) {
		const legacyProfileOutput = readLegacyFolderValue(
			(profile as { outputFolder?: unknown }).outputFolder
		);
		if (legacyProfileOutput.length > 0) {
			return legacyProfileOutput;
		}
	}

	return "";
}

function readLegacyFolderValue(value: unknown): string {
	return typeof value === "string" ? normalizeVaultFolderPath(value) : "";
}

function normalizeAudienceCalloutGroupMapSetting(value: unknown): string {
	const candidate = typeof value === "string" ? value.replace(/\r\n/g, "\n") : "";
	return candidate.trim();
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
			.setDesc(
				"Open the dedicated page for managing wiki/story books and audience callout mappings."
			)
			.addButton((button) =>
				button.setButtonText("Open book manager page").onClick(async () => {
					const { openBookManagerView } = await import("./ui/BookManagerView");
					await openBookManagerView(this.plugin);
				})
			);

		new Setting(containerEl)
			.setName("Command toggles")
			.setHeading()
			.setDesc("Enable or disable vault-binder commands.");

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
			.setName("Storage and output")
			.setHeading()
			.setDesc("Set where exported ebooks and book configuration notes are stored in your vault.");

		new Setting(containerEl)
			.setName("Global ebook output folder")
			.setDesc(
				"All exports are written into this vault-relative folder. For sync-safe usage, keep this as a dedicated export-only folder (for example vault-binder/exports) and optionally exclude it from sync if you do not need ebook files on all devices."
			)
			.addText((text) =>
				text
					.setPlaceholder("Example: vault-binder/exports")
					.setValue(this.plugin.settings.bookOutputFolder)
					.onChange(async (value) => {
						this.plugin.settings.bookOutputFolder = normalizeFolderSetting(
							value,
							"vault-binder/exports"
						);
						await this.plugin.saveSettings();
						this.display();
					})
			)
				.addButton((button) =>
					button.setButtonText("Browse").onClick(() => {
						new FolderPickerModal(this.app, (selectedPath) => {
							void (async () => {
								this.plugin.settings.bookOutputFolder = normalizeFolderSetting(
									selectedPath,
									"vault-binder/exports"
								);
								await this.plugin.saveSettings();
								this.display();
							})();
						}).open();
					})
				);

		new Setting(containerEl)
			.setName("Book config notes folder")
			.setDesc(
				"Each wiki and story profile is stored as a managed Markdown note in this folder. Keep this folder dedicated to vault-binder config notes so profile sync stays predictable."
			)
			.addText((text) =>
				text
					.setPlaceholder("Example: vault-binder/book-configs")
					.setValue(this.plugin.settings.bookConfigFolder)
					.onChange(async (value) => {
						this.plugin.settings.bookConfigFolder = normalizeFolderSetting(
							value,
							"vault-binder/book-configs"
						);
						await this.plugin.saveSettings();
						const { persistBookConfigsToNotes } = await import("./bookConfigNotes");
						await persistBookConfigsToNotes(this.plugin);
						this.display();
					})
			)
				.addButton((button) =>
					button.setButtonText("Browse").onClick(() => {
						new FolderPickerModal(this.app, (selectedPath) => {
							void (async () => {
								this.plugin.settings.bookConfigFolder = normalizeFolderSetting(
									selectedPath,
									"vault-binder/book-configs"
								);
								await this.plugin.saveSettings();
								const { persistBookConfigsToNotes } = await import("./bookConfigNotes");
								await persistBookConfigsToNotes(this.plugin);
								this.display();
							})();
						}).open();
					})
				);

		new Setting(containerEl)
			.setName("Export defaults")
			.setHeading()
			.setDesc(
				"Set shared metadata applied to generated books. Book content and ordering are managed in the book manager page."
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
	}
}
