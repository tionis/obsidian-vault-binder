import {
	ButtonComponent,
	ItemView,
	Notice,
	TFile,
	stringifyYaml,
	type WorkspaceLeaf,
} from "obsidian";
import type VaultBinderPlugin from "../main";
import {
	normalizeAudienceList,
	normalizeCalloutName,
	parseAudienceCalloutGroupMappingEntries,
	parseAudienceList,
	serializeAudienceCalloutGroupMappingEntries,
} from "../audience";
import { loadBookConfigsFromNotes, persistBookConfigsToNotes } from "../bookConfigNotes";
import { cleanupExports } from "../commands/cleanupExports";
import { exportActiveNoteAsEpub } from "../commands/exportActiveNoteAsEpub";
import {
	exportBookProfileByIdAsEpub,
	exportDefaultBookProfileAsEpub,
} from "../commands/exportBookProfileAsEpub";
import {
	exportDefaultStoryBookProfileAsEpub,
	exportStoryBookProfileByIdAsEpub,
} from "../commands/exportStoryBookProfileAsEpub";
import { exportTagSelectionAsEpub } from "../commands/exportTagSelectionAsEpub";
import type { ExportProgressUpdate, ExportRunOptions } from "../commands/exportProgress";
import {
	createNewExportProfile,
	createNewStoryBookEntry,
	createNewStoryBookGroup,
	createNewStoryBookProfile,
	ensureExportProfiles,
	type EpubChapterSortMode,
	type EpubExportProfile,
	type StoryBookItem,
	type StoryBookProfile,
} from "../settings";
import { parseStoryNotePaths, resolveStoryBookSelection } from "../epub/storyBookProfile";
import {
	getMatchingFilesForTagQuery,
	isTagQueryEmpty,
	normalizeTag,
	parseTagQuery,
	stringifyTagQuery,
} from "../epub/tagQuerySelection";
import { sortMarkdownFilesForExport } from "../epub/chapterSorting";
import { normalizeVaultFolderPath } from "../utils/vaultPaths";
import { ProfilePreviewModal } from "./ProfilePreviewModal";
import { ImportProfileModal } from "./ImportProfileModal";
import { ConfirmationModal } from "./ConfirmationModal";
import { TagPickerModal, type TagSuggestion } from "./TagPickerModal";
import { openPluginHelpView } from "./PluginHelpView";

export const BOOK_MANAGER_VIEW_TYPE = "vault-binder-book-manager";

type BookManagerTab = "wiki" | "story";

interface AudienceMappingRow {
	calloutName: string;
	groupsText: string;
}

export class BookManagerView extends ItemView {
	private activeTab: BookManagerTab = "wiki";
	private readonly plugin: VaultBinderPlugin;
	private isBuildRunning = false;
	private buildProgressFraction = 0;
	private buildProgressMessage = "No build running.";
	private buildProgressTextEl: HTMLElement | null = null;
	private buildProgressBarEl: HTMLProgressElement | null = null;
	private audienceMappingDraftRows: AudienceMappingRow[] | null = null;
	private draggedEntryIndex: number | null = null;
	private draggedProfileId: string | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: VaultBinderPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return BOOK_MANAGER_VIEW_TYPE;
	}

	getDisplayText(): string {
		return "Book manager";
	}

	getIcon(): string {
		return "library";
	}

	async onOpen(): Promise<void> {
		await loadBookConfigsFromNotes(this.plugin);
		this.render();
	}

	async onClose(): Promise<void> {
		this.contentEl.empty();
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		this.buildProgressTextEl = null;
		this.buildProgressBarEl = null;

		contentEl.createEl("h2", { text: "Book manager" });
		contentEl.createEl("p", {
			text: "Manage query-based wiki books and curated story books.",
		});
		contentEl.createEl("p", {
			cls: "vault-binder-book-meta",
			text: "Audience filtering uses mapped callout blocks (for example: > [!gm] ...).",
		});
		const outputFolder =
			normalizeVaultFolderPath(this.plugin.settings.bookOutputFolder) || "vault root";
		const configFolder =
			normalizeVaultFolderPath(this.plugin.settings.bookConfigFolder) || "vault root";
		contentEl.createEl("p", {
			cls: "vault-binder-book-meta",
			text: `Ebooks output: ${outputFolder} | Config notes: ${configFolder}`,
		});
		this.renderGlobalActions(contentEl);
		this.renderBuildProgress(contentEl);
		this.renderAudienceMappingCard(contentEl);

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

	private renderGlobalActions(container: HTMLElement): void {
		const actions = container.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions).setButtonText("Open help").onClick(() => {
			void openPluginHelpView(this.plugin);
		});
		new ButtonComponent(actions).setButtonText("Cleanup exports").onClick(() => {
			void cleanupExports(this.plugin);
		});
		new ButtonComponent(actions).setButtonText("Build active note").onClick(() => {
			this.runAction(
				"Build active note",
				(options) => exportActiveNoteAsEpub(this.plugin, options),
				"Failed to build an ebook from the active note."
			);
		}).setDisabled(this.isBuildRunning);
		new ButtonComponent(actions).setButtonText("Build quick tag book").onClick(() => {
			this.runAction(
				"Build quick tag book",
				(options) => exportTagSelectionAsEpub(this.plugin, options),
				"Failed to build the quick tag selection ebook."
			);
		}).setDisabled(this.isBuildRunning);
		new ButtonComponent(actions).setButtonText("Build default wiki book").onClick(() => {
			this.runAction(
				"Build default wiki book",
				(options) => exportDefaultBookProfileAsEpub(this.plugin, options),
				"Failed to build the default wiki profile ebook."
			);
		}).setDisabled(this.isBuildRunning);
		new ButtonComponent(actions).setButtonText("Build default story book").onClick(() => {
			this.runAction(
				"Build default story book",
				(options) => exportDefaultStoryBookProfileAsEpub(this.plugin, options),
				"Failed to build the default story profile ebook."
			);
		}).setDisabled(this.isBuildRunning);
	}

	private renderBuildProgress(container: HTMLElement): void {
		const panel = container.createDiv({ cls: "vault-binder-build-progress" });
		this.buildProgressTextEl = panel.createDiv({
			cls: "vault-binder-build-progress-text",
			text: this.buildProgressMessage,
		});
		this.buildProgressBarEl = panel.createEl("progress", {
			cls: "vault-binder-build-progress-bar",
		});
		this.buildProgressBarEl.max = 1;
		this.buildProgressBarEl.value = Math.max(0, Math.min(this.buildProgressFraction, 1));
	}

	private renderAudienceMappingCard(container: HTMLElement): void {
		const card = container.createDiv({ cls: "vault-binder-book-card" });
		card.createEl("h3", { text: "Audience callout mapping" });
		card.createDiv({
			cls: "vault-binder-book-meta",
			text: "Map callout names to audience groups. Use comma-separated groups (for example: players,gm).",
		});

		const rows = this.readAudienceMappingRows();
		for (let index = 0; index < rows.length; index += 1) {
			const row = rows[index];
			if (!row) {
				continue;
			}

			const rowEl = card.createDiv({ cls: "vault-binder-mapping-row" });
			const calloutInput = rowEl.createEl("input", { type: "text" });
			calloutInput.placeholder = "Callout (for example: gm)";
			calloutInput.value = row.calloutName;
			calloutInput.addEventListener("blur", () => {
				void this.updateAudienceMappingRow(rows, index, {
					calloutName: normalizeCalloutName(calloutInput.value),
				});
			});

			const groupsInput = rowEl.createEl("input", { type: "text" });
			groupsInput.placeholder = "Groups (for example: gm,players)";
			groupsInput.value = row.groupsText;
			groupsInput.addEventListener("blur", () => {
				void this.updateAudienceMappingRow(rows, index, {
					groupsText: parseAudienceList(groupsInput.value).join(","),
				});
			});

			new ButtonComponent(rowEl)
				.setButtonText("Delete")
				.setWarning()
				.onClick(() => {
					const updatedRows = rows.filter((_, rowIndex) => rowIndex !== index);
					if (this.hasIncompleteAudienceMappingRows(updatedRows)) {
						this.audienceMappingDraftRows = updatedRows;
						this.render();
						return;
					}
					void this.saveAudienceMappingRows(updatedRows);
				});
		}

		const actions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions).setButtonText("Add mapping").onClick(() => {
			this.audienceMappingDraftRows = [...rows, { calloutName: "", groupsText: "" }];
			this.render();
		});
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
		this.renderQuickTagSelectionCard(container);

		const toolbar = container.createDiv({ cls: "vault-binder-book-toolbar" });
		new ButtonComponent(toolbar).setButtonText("Add wiki profile").onClick(() => {
			void (async () => {
				this.plugin.settings.exportProfiles.push(
					createNewExportProfile(this.plugin.settings.tagSelectionQuery)
				);
				await this.saveAndRender();
			})();
		});
		new ButtonComponent(toolbar).setButtonText("Import wiki profile").onClick(() => {
			new ImportProfileModal(this.plugin.app, "wiki", (profile) => {
				this.plugin.settings.exportProfiles.push(profile as EpubExportProfile);
				void this.saveAndRender();
			}).open();
		});

		if (this.plugin.settings.exportProfiles.length > 1) {
			new ButtonComponent(toolbar).setButtonText("Duplicate all").onClick(() => {
				void (async () => {
					const duplicates: EpubExportProfile[] = [];
					for (const profile of this.plugin.settings.exportProfiles) {
						const duplicate = createNewExportProfile(profile.tagQuery);
						duplicate.name = `${profile.name} copy`.trim();
						duplicate.audience = profile.audience;
						duplicate.requireAllTags = profile.requireAllTags;
						duplicate.sortMode = profile.sortMode;
						duplicates.push(duplicate);
					}
					this.plugin.settings.exportProfiles.push(...duplicates);
					await this.saveAndRender();
				})();
			});
			new ButtonComponent(toolbar)
				.setButtonText("Delete all")
				.setWarning()
				.onClick(() => {
					new ConfirmationModal(
						this.plugin.app,
						"Delete all wiki profiles",
						"Are you sure you want to delete ALL wiki profiles?",
						() => {
							void (async () => {
								this.plugin.settings.exportProfiles = [];
								await this.saveAndRender();
							})();
						}
					).open();
				});
		}

		for (const profile of this.plugin.settings.exportProfiles) {
			this.renderWikiProfileCard(container, profile);
		}
	}

	private renderQuickTagSelectionCard(container: HTMLElement): void {
		const card = container.createDiv({ cls: "vault-binder-book-card" });
		card.createEl("h3", { text: "Quick tag selection export" });
		card.createDiv({
			cls: "vault-binder-book-meta",
			text:
				"Used by the command \"Export tag selection as epub\". Manage full reusable books as profiles below.",
		});

		const query = parseTagQuery(this.plugin.settings.tagSelectionQuery);
		const matchingCount = !isTagQueryEmpty(query)
			? getMatchingFilesForTagQuery(
					this.plugin,
					query,
					this.plugin.settings.tagSelectionRequireAll
				).length
			: 0;
		card.createDiv({
			cls: "vault-binder-book-meta",
			text: `${matchingCount} matched notes | Audience: ${this.plugin.settings.tagSelectionAudience}`,
		});
		if (isTagQueryEmpty(query)) {
			card.createDiv({
				cls: "vault-binder-book-warning",
				text: "Tag query is empty.",
			});
		}
		const actions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions).setButtonText("Build ebook").setCta().onClick(() => {
			this.runAction(
				"Build quick tag book",
				(options) => exportTagSelectionAsEpub(this.plugin, options),
				"Failed to build the quick tag selection ebook."
			);
		}).setDisabled(this.isBuildRunning);
		new ButtonComponent(actions).setButtonText("Preview selection").onClick(() => {
			const queryForPreview = parseTagQuery(this.plugin.settings.tagSelectionQuery);
			const matchingFiles = getMatchingFilesForTagQuery(
				this.plugin,
				queryForPreview,
				this.plugin.settings.tagSelectionRequireAll
			);
			const sortedFiles = sortMarkdownFilesForExport(
				matchingFiles,
				this.plugin.settings.tagSelectionSortMode
			);

			const previewText = this.buildBookProfilePreviewText(
				{
					id: "quick-tag",
					name: "Quick tag selection",
					tagQuery: this.plugin.settings.tagSelectionQuery,
					requireAllTags: this.plugin.settings.tagSelectionRequireAll,
					sortMode: this.plugin.settings.tagSelectionSortMode,
					audience: this.plugin.settings.tagSelectionAudience,
				},
				sortedFiles
			);
			new ProfilePreviewModal(
				this.plugin.app,
				"Wiki profile preview",
				"Quick tag selection",
				previewText
			).open();
		});

		this.renderTagQueryInput(card, "Tag query", this.plugin.settings.tagSelectionQuery, async (value) => {
			this.plugin.settings.tagSelectionQuery = value.trim();
			await this.saveAndRender();
		});
		this.renderToggleInput(
			card,
			"Require all tags",
			this.plugin.settings.tagSelectionRequireAll,
			async (value) => {
				this.plugin.settings.tagSelectionRequireAll = value;
				await this.saveAndRender();
			}
		);
		this.renderTextInput(card, "Audience", this.plugin.settings.tagSelectionAudience, async (value) => {
			this.plugin.settings.tagSelectionAudience = normalizeAudienceList(value);
			await this.saveAndRender();
		});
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
			this.plugin.settings.tagSelectionSortMode,
			async (value) => {
				this.plugin.settings.tagSelectionSortMode = value as EpubChapterSortMode;
				await this.saveAndRender();
			}
		);
	}

	private renderWikiProfileCard(
		container: HTMLElement,
		profile: EpubExportProfile
	): void {
		const card = container.createDiv({ cls: "vault-binder-book-card" });
		const title = profile.name.trim().length > 0 ? profile.name : profile.id;
		card.createEl("h3", { text: title });

		const isDefault = profile.id === this.plugin.settings.defaultExportProfileId;
		const query = parseTagQuery(profile.tagQuery);
		const matchingCount = !isTagQueryEmpty(query)
			? getMatchingFilesForTagQuery(this.plugin, query, profile.requireAllTags).length
			: 0;
		card.createDiv({
			cls: "vault-binder-book-meta",
			text: `${isDefault ? "Default profile" : "Profile"} | ${matchingCount} matched notes | Audience: ${profile.audience}`,
		});
		if (isTagQueryEmpty(query)) {
			card.createDiv({
				cls: "vault-binder-book-warning",
				text: "Tag query is empty.",
			});
		}

		const actions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions).setButtonText("Build ebook").setCta().onClick(() => {
			this.runAction(
				`Build wiki book "${title}"`,
				(options) => exportBookProfileByIdAsEpub(this.plugin, profile.id, options),
				`Failed to build ebook for profile "${title}".`
			);
		}).setDisabled(this.isBuildRunning);
		new ButtonComponent(actions).setButtonText("Preview selection").onClick(() => {
			const queryForPreview = parseTagQuery(profile.tagQuery);
			const matchingFiles = getMatchingFilesForTagQuery(
				this.plugin,
				queryForPreview,
				profile.requireAllTags
			);
			const sortedFiles = sortMarkdownFilesForExport(matchingFiles, profile.sortMode);

			const previewText = this.buildBookProfilePreviewText(profile, sortedFiles);
			new ProfilePreviewModal(
				this.plugin.app,
				"Wiki profile preview",
				profile.name,
				previewText
			).open();
		});
		new ButtonComponent(actions)
			.setButtonText(isDefault ? "Default" : "Set default")
			.setDisabled(isDefault)
			.onClick(() => {
				void (async () => {
					this.plugin.settings.defaultExportProfileId = profile.id;
					await this.saveAndRender();
				})();
			});
		new ButtonComponent(actions).setButtonText("Duplicate").onClick(() => {
			void (async () => {
				const duplicate = createNewExportProfile(profile.tagQuery);
				duplicate.name = `${profile.name} copy`.trim();
				duplicate.audience = profile.audience;
				duplicate.requireAllTags = profile.requireAllTags;
				duplicate.sortMode = profile.sortMode;
				this.plugin.settings.exportProfiles.push(duplicate);
				await this.saveAndRender();
			})();
		});
		new ButtonComponent(actions).setButtonText("Export").onClick(() => {
			const yaml = stringifyYaml(profile);
			void navigator.clipboard.writeText(yaml).then(() => {
				new Notice("Profile YAML copied to clipboard.");
			});
		});

		new ButtonComponent(actions)
			.setButtonText("Delete")
			.setWarning()
			.onClick(() => {
				void (async () => {
					this.plugin.settings.exportProfiles = this.plugin.settings.exportProfiles.filter(
						(entry) => entry.id !== profile.id
					);
					await this.saveAndRender();
				})();
			});

		this.renderTextInput(card, "Name", profile.name, async (value) => {
			profile.name = value.trim();
			await this.saveAndRender();
		});
		this.renderTextInput(card, "Audience", profile.audience, async (value) => {
			profile.audience = normalizeAudienceList(value);
			await this.saveAndRender();
		});
		this.renderTagQueryInput(card, "Tag query", profile.tagQuery, async (value) => {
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
	}

	private renderStoryBooks(container: HTMLElement): void {
		const toolbar = container.createDiv({ cls: "vault-binder-book-toolbar" });
		new ButtonComponent(toolbar).setButtonText("Add story profile").onClick(() => {
			void (async () => {
				this.plugin.settings.storyBookProfiles.push(createNewStoryBookProfile());
				await this.saveAndRender();
			})();
		});
		new ButtonComponent(toolbar).setButtonText("Import story profile").onClick(() => {
			new ImportProfileModal(this.plugin.app, "story", (profile) => {
				this.plugin.settings.storyBookProfiles.push(profile as StoryBookProfile);
				void this.saveAndRender();
			}).open();
		});

		if (this.plugin.settings.storyBookProfiles.length > 1) {
			new ButtonComponent(toolbar).setButtonText("Duplicate all").onClick(() => {
				void (async () => {
					const duplicates: StoryBookProfile[] = [];
					for (const profile of this.plugin.settings.storyBookProfiles) {
						const duplicate = createNewStoryBookProfile();
						duplicate.name = `${profile.name} copy`.trim();
						duplicate.audience = profile.audience;
						duplicate.entries = this.duplicateStoryItems(profile.entries);
						duplicates.push(duplicate);
					}
					this.plugin.settings.storyBookProfiles.push(...duplicates);
					await this.saveAndRender();
				})();
			});
			new ButtonComponent(toolbar)
				.setButtonText("Delete all")
				.setWarning()
				.onClick(() => {
					new ConfirmationModal(
						this.plugin.app,
						"Delete all story profiles",
						"Are you sure you want to delete ALL story profiles?",
						() => {
							void (async () => {
								this.plugin.settings.storyBookProfiles = [];
								await this.saveAndRender();
							})();
						}
					).open();
				});
		}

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
		card.createDiv({
			cls: "vault-binder-book-meta",
			text: `${isDefault ? "Default story profile" : "Story profile"} | Audience: ${profile.audience}`,
		});

		const actions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions).setButtonText("Build ebook").setCta().onClick(() => {
			this.runAction(
				`Build story book "${title}"`,
				(options) => exportStoryBookProfileByIdAsEpub(this.plugin, profile.id, options),
				`Failed to build ebook for story profile "${title}".`
			);
		}).setDisabled(this.isBuildRunning);
		new ButtonComponent(actions)
			.setButtonText(isDefault ? "Default" : "Set default")
			.setDisabled(isDefault)
			.onClick(() => {
				void (async () => {
					this.plugin.settings.defaultStoryBookProfileId = profile.id;
					await this.saveAndRender();
				})();
			});
		new ButtonComponent(actions).setButtonText("Preview selection").onClick(() => {
			const selection = resolveStoryBookSelection(this.plugin, profile);
			const previewText = this.buildStoryProfilePreviewText(profile, selection);
			new ProfilePreviewModal(
				this.plugin.app,
				"Story profile preview",
				profile.name,
				previewText
			).open();
		});
		new ButtonComponent(actions).setButtonText("Duplicate").onClick(() => {
			void (async () => {
				const duplicate = createNewStoryBookProfile();
				duplicate.name = `${profile.name} copy`.trim();
				duplicate.audience = profile.audience;
				duplicate.entries = this.duplicateStoryItems(profile.entries);
				this.plugin.settings.storyBookProfiles.push(duplicate);
				await this.saveAndRender();
			})();
		});
		new ButtonComponent(actions).setButtonText("Export").onClick(() => {
			const yaml = stringifyYaml(profile);
			void navigator.clipboard.writeText(yaml).then(() => {
				new Notice("Profile YAML copied to clipboard.");
			});
		});

		new ButtonComponent(actions)
			.setButtonText("Delete")
			.setWarning()
			.onClick(() => {
				void (async () => {
					this.plugin.settings.storyBookProfiles =
						this.plugin.settings.storyBookProfiles.filter((entry) => entry.id !== profile.id);
					await this.saveAndRender();
				})();
			});

		this.renderTextInput(card, "Name", profile.name, async (value) => {
			profile.name = value.trim();
			await this.saveAndRender();
		});
		this.renderTextInput(card, "Audience", profile.audience, async (value) => {
			profile.audience = normalizeAudienceList(value);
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

		card.createEl("h4", { text: "Chapters and parts" });
		for (let index = 0; index < profile.entries.length; index += 1) {
			const item = profile.entries[index];
			if (!item) {
				continue;
			}
			this.renderStoryItem(card, profile, profile.entries, item, index);
		}

		const addActions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(addActions).setButtonText("Add note").onClick(() => {
			void (async () => {
				profile.entries.push(createNewStoryBookEntry());
				await this.saveAndRender();
			})();
		});
		new ButtonComponent(addActions).setButtonText("Add part").onClick(() => {
			void (async () => {
				profile.entries.push(createNewStoryBookGroup());
				await this.saveAndRender();
			})();
		});
	}

	private runAction(
		actionLabel: string,
		action: (options: ExportRunOptions) => Promise<void>,
		errorNotice: string
	): void {
		if (this.isBuildRunning) {
			new Notice("A build is already running.");
			return;
		}

		void (async () => {
			this.isBuildRunning = true;
			this.setBuildProgress({
				fraction: 0.01,
				message: `${actionLabel}: starting...`,
			});
			this.render();
			await this.yieldToUi();

			try {
				await action({
					onProgress: (update) => {
						this.setBuildProgress({
							fraction: update.fraction,
							message: `${actionLabel}: ${update.message}`,
						});
					},
				});
				this.setBuildProgress({
					fraction: 1,
					message: `${actionLabel}: completed.`,
				});
			} catch (error) {
				console.error("[vault-binder] Book manager action failed", error);
				this.setBuildProgress({
					fraction: 0,
					message: `${actionLabel}: failed.`,
				});
				new Notice(errorNotice);
			} finally {
				this.isBuildRunning = false;
				this.render();
			}
		})();
	}

	private setBuildProgress(update: ExportProgressUpdate): void {
		this.buildProgressFraction = Math.max(0, Math.min(update.fraction, 1));
		this.buildProgressMessage = update.message;
		if (this.buildProgressTextEl) {
			this.buildProgressTextEl.setText(update.message);
		}
		if (this.buildProgressBarEl) {
			this.buildProgressBarEl.value = this.buildProgressFraction;
		}
	}

	private async yieldToUi(): Promise<void> {
		await new Promise<void>((resolve) => globalThis.setTimeout(resolve, 0));
	}

	private renderStoryItem(
		container: HTMLElement,
		profile: StoryBookProfile,
		items: StoryBookItem[],
		item: StoryBookItem,
		index: number
	): void {
		const card = container.createDiv({
			cls: `vault-binder-entry-card vault-binder-entry-${item.kind}`,
		});
		card.draggable = true;
		card.addEventListener("dragstart", (event) => {
			this.draggedEntryIndex = index;
			this.draggedProfileId = profile.id;
			if (event.dataTransfer) {
				event.dataTransfer.effectAllowed = "move";
				event.dataTransfer.setData("text/plain", index.toString());
			}
			card.addClass("vault-binder-entry-card-dragging");
			event.stopPropagation();
		});

		card.addEventListener("dragover", (event) => {
			event.preventDefault();
			if (this.draggedProfileId !== profile.id || this.draggedEntryIndex === null) {
				return;
			}
			if (event.dataTransfer) {
				event.dataTransfer.dropEffect = "move";
			}
			card.addClass("vault-binder-entry-card-drag-over");
			event.stopPropagation();
		});

		card.addEventListener("dragleave", (event) => {
			card.removeClass("vault-binder-entry-card-drag-over");
			event.stopPropagation();
		});

		card.addEventListener("drop", (event) => {
			event.preventDefault();
			event.stopPropagation();
			card.removeClass("vault-binder-entry-card-drag-over");
			if (
				this.draggedProfileId !== profile.id ||
				this.draggedEntryIndex === null ||
				this.draggedEntryIndex === index
			) {
				return;
			}

			const [draggedItem] = items.splice(this.draggedEntryIndex, 1);
			if (draggedItem) {
				items.splice(index, 0, draggedItem);
				void this.saveAndRender();
			}
		});

		card.addEventListener("dragend", (event) => {
			this.draggedEntryIndex = null;
			this.draggedProfileId = null;
			card.removeClass("vault-binder-entry-card-dragging");
			event.stopPropagation();
		});

		const header = card.createDiv({ cls: "vault-binder-entry-header" });
		header.createEl("span", { cls: "vault-binder-drag-handle", text: "⋮⋮" });
		header.createEl("h5", {
			text: item.kind === "group" ? `Part: ${item.title}` : `Note: ${item.title || "Untitled"}`,
		});

		const actions = card.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(actions)
			.setButtonText("Up")
			.setDisabled(index === 0)
			.onClick(() => {
				void (async () => {
					const previous = items[index - 1];
					const current = items[index];
					if (!previous || !current) {
						return;
					}
					items[index - 1] = current;
					items[index] = previous;
					await this.saveAndRender();
				})();
			});
		new ButtonComponent(actions)
			.setButtonText("Down")
			.setDisabled(index >= items.length - 1)
			.onClick(() => {
				void (async () => {
					const next = items[index + 1];
					const current = items[index];
					if (!next || !current) {
						return;
					}
					items[index + 1] = current;
					items[index] = next;
					await this.saveAndRender();
				})();
			});
		new ButtonComponent(actions)
			.setButtonText("Delete")
			.setWarning()
			.onClick(() => {
				void (async () => {
					items.splice(index, 1);
					await this.saveAndRender();
				})();
			});

		if (item.kind === "note") {
			new ButtonComponent(actions).setButtonText("Add active note").onClick(() => {
				void (async () => {
					const activeFile = this.plugin.app.workspace.getActiveFile();
					if (!(activeFile instanceof TFile) || activeFile.extension !== "md") {
						new Notice("Open a Markdown note to add it to this entry");
						return;
					}

					const existing = item.notePaths.trim();
					item.notePaths =
						existing.length > 0 ? `${existing}\n${activeFile.path}` : activeFile.path;
					await this.saveAndRender();
				})();
			});

			this.renderTextInput(card, "Entry title", item.title, async (value) => {
				item.title = value.trim();
				await this.saveAndRender();
			});
			this.renderTextInput(card, "Part header", item.partTitle || "", async (value) => {
				item.partTitle = value.trim();
				await this.saveAndRender();
			});
			this.renderTextInput(card, "Scene header", item.sceneHeader || "", async (value) => {
				item.sceneHeader = value.trim();
				await this.saveAndRender();
			});
			this.renderTextAreaInput(card, "Note paths", item.notePaths, async (value) => {
				item.notePaths = value.trim();
				await this.saveAndRender();
			});
			const listedNotes = parseStoryNotePaths(item.notePaths).length;
			card.createDiv({
				cls: "vault-binder-book-meta",
				text: `${listedNotes} listed note${listedNotes === 1 ? "" : "s"}`,
			});
		} else {
			// kind === "group"
			this.renderTextInput(card, "Part title", item.title, async (value) => {
				item.title = value.trim();
				await this.saveAndRender();
			});

			const groupEntries = card.createDiv({ cls: "vault-binder-group-entries" });
			for (let i = 0; i < item.entries.length; i += 1) {
				const nestedItem = item.entries[i];
				if (!nestedItem) {
					continue;
				}
				this.renderStoryItem(groupEntries, profile, item.entries, nestedItem, i);
			}

			const groupActions = card.createDiv({ cls: "vault-binder-book-actions" });
			new ButtonComponent(groupActions).setButtonText("Add note to part").onClick(() => {
				void (async () => {
					item.entries.push(createNewStoryBookEntry());
					await this.saveAndRender();
				})();
			});
			new ButtonComponent(groupActions).setButtonText("Add sub-part").onClick(() => {
				void (async () => {
					item.entries.push(createNewStoryBookGroup());
					await this.saveAndRender();
				})();
			});
		}
	}

	private renderTagQueryInput(
		container: HTMLElement,
		label: string,
		value: string,
		onSave: (value: string) => Promise<void>
	): void {
		const availableTags = this.getKnownTags();
		const row = container.createDiv({ cls: "vault-binder-field" });
		row.createEl("label", { text: label });

		const input = row.createEl("input", { type: "text" });
		const listId = `vault-binder-tag-list-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
		input.setAttr("list", listId);
		input.value = value;
		input.addEventListener("blur", () => {
			void onSave(input.value);
		});
		input.addEventListener("keydown", (event) => {
			if (event.key !== "Enter") {
				return;
			}
			event.preventDefault();
			input.blur();
		});

		const datalist = row.createEl("datalist");
		datalist.id = listId;
		for (const tag of availableTags) {
			const option = datalist.createEl("option");
			option.value = tag.tag;
		}

		if (availableTags.length === 0) {
			container.createDiv({
				cls: "vault-binder-book-meta",
				text: "No indexed tags found yet.",
			});
			return;
		}

		const pickerActions = container.createDiv({ cls: "vault-binder-book-actions" });
		new ButtonComponent(pickerActions).setButtonText("Add tag from vault").onClick(() => {
			new TagPickerModal(this.plugin.app, availableTags, (selectedTag) => {
				const mergedQuery = this.appendTagToQuery(input.value, selectedTag);
				input.value = mergedQuery;
				void onSave(mergedQuery);
			}).open();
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

	private readAudienceMappingRows(): AudienceMappingRow[] {
		if (this.audienceMappingDraftRows) {
			return this.audienceMappingDraftRows.map((row) => ({ ...row }));
		}

		const entries = parseAudienceCalloutGroupMappingEntries(
			this.plugin.settings.audienceCalloutGroupMap
		);
		const rows = entries.map((entry) => ({
			calloutName: entry.calloutName,
			groupsText: entry.groups.join(","),
		}));
		if (rows.length === 0) {
			rows.push({
				calloutName: "",
				groupsText: "",
			});
		}
		return rows;
	}

	private async updateAudienceMappingRow(
		rows: AudienceMappingRow[],
		index: number,
		patch: Partial<AudienceMappingRow>
	): Promise<void> {
		const updatedRows = [...rows];
		const current = updatedRows[index];
		if (!current) {
			return;
		}

		updatedRows[index] = {
			calloutName:
				patch.calloutName !== undefined ? patch.calloutName : current.calloutName,
			groupsText: patch.groupsText !== undefined ? patch.groupsText : current.groupsText,
		};
		if (this.hasIncompleteAudienceMappingRows(updatedRows)) {
			this.audienceMappingDraftRows = updatedRows;
			this.render();
			return;
		}

		await this.saveAudienceMappingRows(updatedRows);
	}

	private async saveAudienceMappingRows(rows: AudienceMappingRow[]): Promise<void> {
		const serialized = serializeAudienceCalloutGroupMappingEntries(
			rows.map((row) => ({
				calloutName: normalizeCalloutName(row.calloutName),
				groups: parseAudienceList(row.groupsText),
			}))
		);
		this.audienceMappingDraftRows = null;
		this.plugin.settings.audienceCalloutGroupMap = serialized;
		await this.saveAndRender();
	}

	private hasIncompleteAudienceMappingRows(rows: AudienceMappingRow[]): boolean {
		return rows.some((row) => {
			const calloutName = normalizeCalloutName(row.calloutName);
			const groups = parseAudienceList(row.groupsText);
			const hasCalloutName = calloutName.length > 0;
			const hasGroups = groups.length > 0;
			return hasCalloutName !== hasGroups;
		});
	}

	private async saveAndRender(): Promise<void> {
		ensureExportProfiles(this.plugin.settings);
		await this.plugin.saveSettings();
		await persistBookConfigsToNotes(this.plugin);
		this.render();
	}

	private getKnownTags(): TagSuggestion[] {
		const directNoteCountByTag = new Map<string, number>();
		const noteCountByTag = new Map<string, number>();
		for (const file of this.plugin.app.vault.getMarkdownFiles()) {
			const fileTags = this.getFileTags(file);
			if (fileTags.size === 0) {
				continue;
			}
			const hierarchicalTags = new Set<string>();

			for (const tag of fileTags) {
				this.incrementTagCount(directNoteCountByTag, tag);
				for (const expandedTag of this.expandHierarchicalTag(tag)) {
					hierarchicalTags.add(expandedTag);
				}
			}

			for (const tag of hierarchicalTags) {
				this.incrementTagCount(noteCountByTag, tag);
			}
		}

		return [...noteCountByTag.entries()]
			.map(([tag, noteCount]) => {
				const depth = Math.max(0, tag.replace(/^#/, "").split("/").length - 1);
				return {
					tag,
					noteCount,
					directNoteCount: directNoteCountByTag.get(tag) ?? 0,
					depth,
				};
			})
			.sort((left, right) => left.tag.localeCompare(right.tag));
	}

	private appendTagToQuery(rawQuery: string, tag: string): string {
		const query = parseTagQuery(rawQuery);
		const normalized = tag.startsWith("#") ? tag.toLowerCase() : `#${tag.toLowerCase()}`;
		if (!query.includeTags.includes(normalized)) {
			query.includeTags.push(normalized);
		}
		return stringifyTagQuery(query);
	}

	private getFileTags(file: TFile): Set<string> {
		const tags = new Set<string>();
		const cache = this.plugin.app.metadataCache.getFileCache(file);
		if (!cache) {
			return tags;
		}

		if (cache.tags) {
			for (const tagRef of cache.tags) {
				const normalized = normalizeTag(tagRef.tag);
				if (normalized.length > 0) {
					tags.add(normalized);
				}
			}
		}

		const frontmatter = cache.frontmatter as Record<string, unknown> | undefined;
		this.collectFrontmatterTags(frontmatter?.tags, tags);
		return tags;
	}

	private collectFrontmatterTags(rawValue: unknown, tags: Set<string>): void {
		if (typeof rawValue === "string") {
			const normalized = normalizeTag(rawValue);
			if (normalized.length > 0) {
				tags.add(normalized);
			}
			return;
		}

		if (!Array.isArray(rawValue)) {
			return;
		}

		for (const item of rawValue) {
			if (typeof item !== "string") {
				continue;
			}
			const normalized = normalizeTag(item);
			if (normalized.length > 0) {
				tags.add(normalized);
			}
		}
	}

	private expandHierarchicalTag(tag: string): string[] {
		const normalized = normalizeTag(tag);
		if (normalized.length <= 1) {
			return [];
		}

		const parts = normalized.replace(/^#/, "").split("/").filter(Boolean);
		const expanded: string[] = [];
		let current = "";

		for (const part of parts) {
			current = current.length > 0 ? `${current}/${part}` : part;
			expanded.push(`#${current}`);
		}

		return expanded;
	}

	private incrementTagCount(countByTag: Map<string, number>, tag: string): void {
		const current = countByTag.get(tag) ?? 0;
		countByTag.set(tag, current + 1);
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

	private buildBookProfilePreviewText(
		profile: EpubExportProfile,
		sortedFiles: TFile[]
	): string {
		const lines: string[] = [];
		lines.push("Summary");
		lines.push(`Tag query: ${profile.tagQuery}`);
		lines.push(`Sort mode: ${profile.sortMode}`);
		lines.push(`Resolved chapters: ${sortedFiles.length}`);
		lines.push("");
		lines.push("Chapters (ordered)");

		if (sortedFiles.length === 0) {
			lines.push("(none)");
		} else {
			for (let index = 0; index < sortedFiles.length; index += 1) {
				const file = sortedFiles[index];
				if (!file) {
					continue;
				}
				lines.push(`${index + 1}. ${file.basename} (${file.path})`);
			}
		}

		return lines.join("\n");
	}

	private duplicateStoryItems(items: StoryBookItem[]): StoryBookItem[] {
		return items.map((item) => {
			if (item.kind === "group") {
				const group = createNewStoryBookGroup();
				group.title = item.title;
				group.entries = this.duplicateStoryItems(item.entries);
				return group;
			}
			const entry = createNewStoryBookEntry();
			entry.title = item.title;
			entry.notePaths = item.notePaths;
			entry.partTitle = item.partTitle;
			entry.sceneHeader = item.sceneHeader;
			return entry;
		});
	}
}

export async function openBookManagerView(plugin: VaultBinderPlugin): Promise<void> {
	const { workspace } = plugin.app;
	let leaf = workspace
		.getLeavesOfType(BOOK_MANAGER_VIEW_TYPE)
		.find((candidate) => candidate.getRoot() === workspace.rootSplit);
	if (!leaf) {
		leaf = workspace.getLeaf(true);
		await leaf.setViewState({
			type: BOOK_MANAGER_VIEW_TYPE,
			active: true,
		});
	}

	await workspace.revealLeaf(leaf);
}
