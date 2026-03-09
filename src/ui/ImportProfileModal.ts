import { App, Modal, Notice, Setting, parseYaml } from "obsidian";
import {
	createNewExportProfile,
	createNewStoryBookProfile,
	type EpubChapterSortMode,
	type EpubExportProfile,
	type StoryBookItem,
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
			const parsed: unknown = parseYaml(this.yaml);
			if (typeof parsed !== "object" || parsed === null) {
				throw new Error("Invalid YAML structure.");
			}

			const data = parsed as Record<string, unknown>;
			if (this.kind === "wiki") {
				const profile = createNewExportProfile();
				profile.name = typeof data.name === "string" ? data.name : "Imported wiki profile";
				profile.audience = typeof data.audience === "string" ? data.audience : profile.audience;
				profile.tagQuery = typeof data.tagQuery === "string" ? data.tagQuery : profile.tagQuery;
				profile.requireAllTags = typeof data.requireAllTags === "boolean" ? data.requireAllTags : profile.requireAllTags;
				profile.sortMode = typeof data.sortMode === "string" ? (data.sortMode as EpubChapterSortMode) : profile.sortMode;
				this.onImport(profile);
			} else {
				const profile = createNewStoryBookProfile();
				profile.name = typeof data.name === "string" ? data.name : "Imported story profile";
				profile.audience = typeof data.audience === "string" ? data.audience : profile.audience;
				if (Array.isArray(data.entries)) {
					profile.entries = data.entries as StoryBookItem[];
				}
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
