import { Plugin } from "obsidian";
import { registerCommands } from "./commands";
import {
	DEFAULT_SETTINGS,
	ensureExportProfiles,
	type VaultBinderSettings,
	VaultBinderSettingTab,
} from "./settings";

export default class VaultBinderPlugin extends Plugin {
	settings: VaultBinderSettings;

	async onload() {
		await this.loadSettings();
		registerCommands(this);
		this.addSettingTab(new VaultBinderSettingTab(this.app, this));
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
