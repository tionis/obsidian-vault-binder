import { Plugin } from "obsidian";
import { registerCommands } from "./commands";
import {
	DEFAULT_SETTINGS,
	ensureExportProfiles,
	type VaultBinderSettings,
	VaultBinderSettingTab,
} from "./settings";
import { initializeBookConfigNotes } from "./bookConfigNotes";
import { BOOK_MANAGER_VIEW_TYPE, BookManagerView, openBookManagerView } from "./ui/BookManagerView";
import { PLUGIN_HELP_VIEW_TYPE, PluginHelpView, openPluginHelpView } from "./ui/PluginHelpView";

export default class VaultBinderPlugin extends Plugin {
	settings: VaultBinderSettings;

	async onload() {
		await this.loadSettings();
		await initializeBookConfigNotes(this);
		this.registerView(BOOK_MANAGER_VIEW_TYPE, (leaf) => new BookManagerView(leaf, this));
		this.registerView(PLUGIN_HELP_VIEW_TYPE, (leaf) => new PluginHelpView(leaf, this));
		this.addRibbonIcon("library", "Open book manager", () => {
			void openBookManagerView(this);
		});
		this.addRibbonIcon("circle-help", "Open vault binder help", () => {
			void openPluginHelpView(this);
		});
		registerCommands(this);
		this.addSettingTab(new VaultBinderSettingTab(this.app, this));
	}

	onunload(): void {
		this.app.workspace.getLeavesOfType(BOOK_MANAGER_VIEW_TYPE).forEach((leaf) => leaf.detach());
		this.app.workspace.getLeavesOfType(PLUGIN_HELP_VIEW_TYPE).forEach((leaf) => leaf.detach());
	}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<VaultBinderSettings>
		);
		ensureExportProfiles(this.settings);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
