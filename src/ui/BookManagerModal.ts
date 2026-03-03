import { ButtonComponent, Modal, Notice, TFile } from "obsidian";
import type VaultBinderPlugin from "../main";
import {
	createNewExportProfile,
	createNewStoryBookEntry,
	createNewStoryBookProfile,
	ensureExportProfiles,
	type EpubChapterSortMode,
	type EpubExportProfile,
	type StoryBookEntry,
	type StoryBookProfile,
} from "../settings";
import { parseStoryNotePaths, resolveStoryBookSelection } from "../epub/storyBookProfile";
import {
	getMatchingFilesForTagQuery,
	parseTagQuery,
} from "../epub/tagQuerySelection";
import { StoryBookProfilePreviewModal } from "./StoryBookProfilePreviewModal";

type BookManagerTab = "wiki" | "story";

export class BookManagerModal extends Modal {
	private activeTab: BookManagerTab = "wiki";
	private readonly plugin: VaultBinderPlugin;

	constructor(plugin: VaultBinderPlugin) {
		super(plugin.app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.render();
	}

	onClose(): void {
		this.contentEl.empty();
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl("h2", { text: "Book manager" });
		contentEl.createEl("p", {
			text: "Manage query-based wiki books and curated story books.",
		});

		const tabs = contentEl.createDiv({ cls: "vault-binder-book-tabs" });
		this.renderTabButton(tabs, "Wiki books", "wiki");
		this.renderTabButton(tabs, "Story books", "story");

		const panel = contentEl.createDiv({ cls: "vault-binder-book-panel" });
		if (this.activeTab === "wiki") {
			this.renderWikiBooks(panel);
		} else {
			this.renderStoryBooks(panel);
		}
	}

	private renderTabButton(
		container: HTMLElement,
		label: string,
		tab: BookManagerTab
	): void {
		const button = new ButtonComponent(container).setButtonText(label);
		if (this.activeTab === tab) {
			button.setCta();
		}
		button.onClick(() => {
			this.activeTab = tab;
			this.render();
		});
	}

	private renderWikiBooks(container: HTMLElement): void {
		const toolbar = container.createDiv({ cls: "vault-binder-book-toolbar" });
		new ButtonComponent(toolbar).setButtonText("Add wiki profile").onClick(async () => {
			this.plugin.settings.exportProfiles.push(
				createNewExportProfile(this.plugin.settings.tagSelectionQuery)
			);
			await this.saveAndRender();
		});

		for (const profile of this.plugin.settings.exportProfiles) {
			this.renderWikiProfileCard(container, profile);
		}
	}

	private renderWikiProfileCard(
		container: HTMLElement,
		profile: EpubExportProfile
	): void {
		const card = container.createDiv({ cls: "vault-binder-book-card" });
		const title = profile.name.trim().length > 0 ? profile.name : profile.id;
		card.createEl("h3", { text: title });

		const isDefault = profile.id === this.plugin.settings.defaultExportProfileId;
		const meta = card.createDiv({ cls: "vault-binder-book-meta" });
		const queryTags = parseTagQuery(profile.tagQuery);
		const matchingCount =
			queryTags.length > 0
				? getMatchingFilesForTagQuery(this.plugin, queryTags, profile.requireAllTags).length
				: 0;
		meta.setText(
			`${isDefault ? "Default profile" : "Profile"} | ${matchingCount} matched notes`
		);
		if (queryTags.length === 0) {
			card.createDiv({
				cls: "vault-binder-book-warning",
				text: "Tag query is empty.",
			});
		}

		const actions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions)
			.setButtonText(isDefault ? "Default" : "Set default")
			.setDisabled(isDefault)
			.onClick(async () => {
				this.plugin.settings.defaultExportProfileId = profile.id;
				await this.saveAndRender();
			});

		new ButtonComponent(actions).setButtonText("Duplicate").onClick(async () => {
			const duplicate = createNewExportProfile(profile.tagQuery);
			duplicate.name = `${profile.name} copy`.trim();
			duplicate.requireAllTags = profile.requireAllTags;
			duplicate.outputFolder = profile.outputFolder;
			duplicate.sortMode = profile.sortMode;
			this.plugin.settings.exportProfiles.push(duplicate);
			await this.saveAndRender();
		});

		new ButtonComponent(actions)
			.setButtonText("Delete")
			.setWarning()
			.onClick(async () => {
				this.plugin.settings.exportProfiles = this.plugin.settings.exportProfiles.filter(
					(entry) => entry.id !== profile.id
				);
				await this.saveAndRender();
			});

		this.renderTextInput(card, "Name", profile.name, async (value) => {
			profile.name = value.trim();
			await this.saveAndRender();
		});
		this.renderTextInput(card, "Tag query", profile.tagQuery, async (value) => {
			profile.tagQuery = value.trim();
			await this.saveAndRender();
		});
		this.renderToggleInput(
			card,
			"Require all tags",
			profile.requireAllTags,
			async (value) => {
				profile.requireAllTags = value;
				await this.saveAndRender();
			}
		);
		this.renderSelectInput(
			card,
			"Chapter sort",
			[
				["path-asc", "Path (a to z)"],
				["path-desc", "Path (z to a)"],
				["title-asc", "Title (a to z)"],
				["title-desc", "Title (z to a)"],
				["modified-asc", "Modified time (oldest first)"],
				["modified-desc", "Modified time (newest first)"],
			],
			profile.sortMode,
			async (value) => {
				profile.sortMode = value as EpubChapterSortMode;
				await this.saveAndRender();
			}
		);
		this.renderTextInput(card, "Output folder", profile.outputFolder, async (value) => {
			profile.outputFolder = value.trim();
			await this.saveAndRender();
		});
	}

	private renderStoryBooks(container: HTMLElement): void {
		const toolbar = container.createDiv({ cls: "vault-binder-book-toolbar" });
		new ButtonComponent(toolbar).setButtonText("Add story profile").onClick(async () => {
			this.plugin.settings.storyBookProfiles.push(createNewStoryBookProfile());
			await this.saveAndRender();
		});

		for (const profile of this.plugin.settings.storyBookProfiles) {
			this.renderStoryProfileCard(container, profile);
		}
	}

	private renderStoryProfileCard(
		container: HTMLElement,
		profile: StoryBookProfile
	): void {
		const card = container.createDiv({ cls: "vault-binder-book-card" });
		const title = profile.name.trim().length > 0 ? profile.name : profile.id;
		card.createEl("h3", { text: title });

		const isDefault = profile.id === this.plugin.settings.defaultStoryBookProfileId;
		const meta = card.createDiv({ cls: "vault-binder-book-meta" });
		meta.setText(isDefault ? "Default story profile" : "Story profile");

		const actions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions)
			.setButtonText(isDefault ? "Default" : "Set default")
			.setDisabled(isDefault)
			.onClick(async () => {
				this.plugin.settings.defaultStoryBookProfileId = profile.id;
				await this.saveAndRender();
			});
		new ButtonComponent(actions).setButtonText("Preview selection").onClick(() => {
			const selection = resolveStoryBookSelection(this.plugin, profile);
			const previewText = this.buildStoryProfilePreviewText(profile, selection);
			new StoryBookProfilePreviewModal(this.plugin.app, profile.name, previewText).open();
		});

		new ButtonComponent(actions).setButtonText("Duplicate").onClick(async () => {
			const duplicate = createNewStoryBookProfile();
			duplicate.name = `${profile.name} copy`.trim();
			duplicate.outputFolder = profile.outputFolder;
			duplicate.entries = profile.entries.map((entry) => {
				const copied = createNewStoryBookEntry();
				copied.title = entry.title;
				copied.notePaths = entry.notePaths;
				return copied;
			});
			this.plugin.settings.storyBookProfiles.push(duplicate);
			await this.saveAndRender();
		});

		new ButtonComponent(actions)
			.setButtonText("Delete")
			.setWarning()
			.onClick(async () => {
				this.plugin.settings.storyBookProfiles =
					this.plugin.settings.storyBookProfiles.filter((entry) => entry.id !== profile.id);
				await this.saveAndRender();
			});

		this.renderTextInput(card, "Name", profile.name, async (value) => {
			profile.name = value.trim();
			await this.saveAndRender();
		});
		this.renderTextInput(card, "Output folder", profile.outputFolder, async (value) => {
			profile.outputFolder = value.trim();
			await this.saveAndRender();
		});

		const diagnostics = resolveStoryBookSelection(this.plugin, profile);
		card.createDiv({
			cls: "vault-binder-book-meta",
			text: `Resolved chapters: ${diagnostics.files.length} | Missing paths: ${diagnostics.missingPaths.length} | Duplicates ignored: ${diagnostics.duplicateCount} | Empty entries: ${diagnostics.emptyEntryCount}`,
		});
		if (diagnostics.missingPaths.length > 0) {
			const missing = diagnostics.missingPaths.slice(0, 3).join(", ");
			card.createDiv({
				cls: "vault-binder-book-warning",
				text:
					diagnostics.missingPaths.length > 3
						? `Missing: ${missing}, ...`
						: `Missing: ${missing}`,
			});
		}

		card.createEl("h4", { text: "Entries" });
		for (let index = 0; index < profile.entries.length; index += 1) {
			const entry = profile.entries[index];
			if (!entry) {
				continue;
			}
			this.renderStoryEntryCard(card, profile, entry, index);
		}

		new ButtonComponent(card).setButtonText("Add entry").onClick(async () => {
			profile.entries.push(createNewStoryBookEntry());
			await this.saveAndRender();
		});
	}

	private renderStoryEntryCard(
		container: HTMLElement,
		profile: StoryBookProfile,
		entry: StoryBookEntry,
		index: number
	): void {
		const card = container.createDiv({ cls: "vault-binder-entry-card" });
		card.createEl("h5", { text: `Entry ${index + 1}` });

		const actions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions)
			.setButtonText("Up")
			.setDisabled(index === 0)
			.onClick(async () => {
				const previous = profile.entries[index - 1];
				const current = profile.entries[index];
				if (!previous || !current) {
					return;
				}
				profile.entries[index - 1] = current;
				profile.entries[index] = previous;
				await this.saveAndRender();
			});
		new ButtonComponent(actions)
			.setButtonText("Down")
			.setDisabled(index >= profile.entries.length - 1)
			.onClick(async () => {
				const next = profile.entries[index + 1];
				const current = profile.entries[index];
				if (!next || !current) {
					return;
				}
				profile.entries[index + 1] = current;
				profile.entries[index] = next;
				await this.saveAndRender();
			});
		new ButtonComponent(actions)
			.setButtonText("Delete")
			.setWarning()
			.onClick(async () => {
				profile.entries = profile.entries.filter((item) => item.id !== entry.id);
				await this.saveAndRender();
			});
		new ButtonComponent(actions).setButtonText("Add active note").onClick(async () => {
			const activeFile = this.plugin.app.workspace.getActiveFile();
			if (!(activeFile instanceof TFile) || activeFile.extension !== "md") {
				new Notice("Open a Markdown note to add it to this entry.");
				return;
			}

			const existing = entry.notePaths.trim();
			entry.notePaths =
				existing.length > 0
					? `${existing}\n${activeFile.path}`
					: activeFile.path;
			await this.saveAndRender();
		});

		this.renderTextInput(card, "Entry title", entry.title, async (value) => {
			entry.title = value.trim();
			await this.saveAndRender();
		});
		this.renderTextAreaInput(card, "Note paths", entry.notePaths, async (value) => {
			entry.notePaths = value.trim();
			await this.saveAndRender();
		});
		const listedNotes = parseStoryNotePaths(entry.notePaths).length;
		card.createDiv({
			cls: "vault-binder-book-meta",
			text: `${listedNotes} listed note${listedNotes === 1 ? "" : "s"}`,
		});
	}

	private renderTextInput(
		container: HTMLElement,
		label: string,
		value: string,
		onSave: (value: string) => Promise<void>
	): void {
		const row = container.createDiv({ cls: "vault-binder-field" });
		row.createEl("label", { text: label });
		const input = row.createEl("input", { type: "text" });
		input.value = value;
		input.addEventListener("blur", () => {
			void onSave(input.value);
		});
	}

	private renderTextAreaInput(
		container: HTMLElement,
		label: string,
		value: string,
		onSave: (value: string) => Promise<void>
	): void {
		const row = container.createDiv({ cls: "vault-binder-field" });
		row.createEl("label", { text: label });
		const textArea = row.createEl("textarea");
		textArea.value = value;
		textArea.rows = 3;
		textArea.addEventListener("blur", () => {
			void onSave(textArea.value);
		});
	}

	private renderToggleInput(
		container: HTMLElement,
		label: string,
		value: boolean,
		onSave: (value: boolean) => Promise<void>
	): void {
		const row = container.createDiv({ cls: "vault-binder-field vault-binder-field-inline" });
		row.createEl("label", { text: label });
		const input = row.createEl("input", { type: "checkbox" });
		input.checked = value;
		input.addEventListener("change", () => {
			void onSave(input.checked);
		});
	}

	private renderSelectInput(
		container: HTMLElement,
		label: string,
		options: Array<[string, string]>,
		value: string,
		onSave: (value: string) => Promise<void>
	): void {
		const row = container.createDiv({ cls: "vault-binder-field" });
		row.createEl("label", { text: label });
		const select = row.createEl("select");
		for (const [optionValue, optionLabel] of options) {
			const option = select.createEl("option");
			option.value = optionValue;
			option.text = optionLabel;
		}
		select.value = value;
		select.addEventListener("change", () => {
			void onSave(select.value);
		});
	}

	private async saveAndRender(): Promise<void> {
		ensureExportProfiles(this.plugin.settings);
		await this.plugin.saveSettings();
		this.render();
	}

	private buildStoryProfilePreviewText(
		profile: StoryBookProfile,
		selection: ReturnType<typeof resolveStoryBookSelection>
	): string {
		const lines: string[] = [];
		lines.push("Summary");
		lines.push(`Entries: ${profile.entries.length}`);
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
}
