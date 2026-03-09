import { App, Modal, Notice, Setting, parseYaml } from "obsidian";
import {
	createNewExportProfile,
	createNewStoryBookProfile,
	type EpubExportProfile,
	type StoryBookProfile,
} from "../settings";

export type ImportKind = "wiki" | "story";

export class ImportProfileModal extends Modal {
	private yaml = "";

	constructor(
		app: App,
		private readonly kind: ImportKind,
		private readonly onImport: (profile: EpubExportProfile | StoryBookProfile) => void
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl("h2", { text: `Import ${this.kind === "wiki" ? "wiki" : "story"} profile` });
		contentEl.createEl("p", { text: "Paste profile YAML from another vault or export." });

		new Setting(contentEl)
			.setName("Profile YAML")
			.addTextArea((text) =>
				text.onChange((value) => {
					this.yaml = value;
				})
			);

		new Setting(contentEl).addButton((button) =>
			button
				.setButtonText("Import")
				.setCta()
				.onClick(() => {
					this.processImport();
				})
		);
	}

	private processImport(): void {
		if (this.yaml.trim().length === 0) {
			new Notice("Please paste YAML content.");
			return;
		}

		try {
			const parsed = parseYaml(this.yaml);
			if (typeof parsed !== "object" || parsed === null) {
				throw new Error("Invalid YAML structure.");
			}

			if (this.kind === "wiki") {
				const profile = createNewExportProfile();
				profile.name = (parsed as { name?: string }).name || "Imported wiki profile";
				profile.audience = (parsed as { audience?: string }).audience || profile.audience;
				profile.tagQuery = (parsed as { tagQuery?: string }).tagQuery || profile.tagQuery;
				profile.requireAllTags = (parsed as { requireAllTags?: boolean }).requireAllTags ?? profile.requireAllTags;
				profile.sortMode = (parsed as { sortMode?: string }).sortMode as any || profile.sortMode;
				this.onImport(profile);
			} else {
				const profile = createNewStoryBookProfile();
				profile.name = (parsed as { name?: string }).name || "Imported story profile";
				profile.audience = (parsed as { audience?: string }).audience || profile.audience;
				profile.entries = (parsed as { entries?: any[] }).entries || profile.entries;
				this.onImport(profile);
			}

			this.close();
			new Notice("Profile imported successfully.");
		} catch (error) {
			console.error("[vault-binder] Import failed", error);
			new Notice("Failed to parse profile YAML. Ensure it is a valid vault-binder export.");
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
