import { App, PluginSettingTab, Setting } from "obsidian";
import VaultBinderPlugin from "./main";

export interface VaultBinderSettings {
	enableFancyStoryAnalyzer: boolean;
	enableXhtmlPreviewCommand: boolean;
	enableEpubExportCommand: boolean;
	enableTagSelectionEpubExportCommand: boolean;
	tagSelectionQuery: string;
	tagSelectionRequireAll: boolean;
	exportVersionByKey: Record<string, number>;
}

export const DEFAULT_SETTINGS: VaultBinderSettings = {
	enableFancyStoryAnalyzer: true,
	enableXhtmlPreviewCommand: true,
	enableEpubExportCommand: true,
	enableTagSelectionEpubExportCommand: true,
	tagSelectionQuery: "#lorebook",
	tagSelectionRequireAll: false,
	exportVersionByKey: {},
};

export class VaultBinderSettingTab extends PluginSettingTab {
	plugin: VaultBinderPlugin;

	constructor(app: App, plugin: VaultBinderPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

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
	}
}
