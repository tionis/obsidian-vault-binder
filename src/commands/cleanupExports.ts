import { Modal, Notice, Setting, TFile, normalizePath } from "obsidian";
import type VaultBinderPlugin from "../main";
import { normalizeVaultFolderPath } from "../utils/vaultPaths";

export async function cleanupExports(plugin: VaultBinderPlugin): Promise<void> {
	new EpubCleanupModal(plugin).open();
}

class EpubCleanupModal extends Modal {
	private retentionCount = 5;

	constructor(private readonly plugin: VaultBinderPlugin) {
		super(plugin.app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl("h2", { text: "Cleanup exported ebooks" });
		contentEl.createEl("p", {
			text: "Prune old EPUB files from your configured output folder to save space and keep your vault clean.",
		});

		const outputFolder = normalizeVaultFolderPath(this.plugin.settings.bookOutputFolder);
		contentEl.createEl("p", {
			cls: "vault-binder-book-meta",
			text: `Target folder: ${outputFolder || "vault root"}`,
		});

		new Setting(contentEl)
			.setName("Retention policy")
			.setDesc("Number of latest files to keep per unique book name. Set to 0 to delete all.")
			.addText((text) =>
				text
					.setPlaceholder("5")
					.setValue(this.retentionCount.toString())
					.onChange((value) => {
						const parsed = parseInt(value, 10);
						this.retentionCount = isNaN(parsed) ? 0 : Math.max(0, parsed);
					})
			);

		new Setting(contentEl)
			.addButton((button) =>
				button
					.setButtonText("Cleanup now")
					.setWarning()
					.onClick(async () => {
						await this.performCleanup();
						this.close();
					})
			)
			.addButton((button) =>
				button.setButtonText("Cancel").onClick(() => {
					this.close();
				})
			);
	}

	private async performCleanup(): Promise<void> {
		const outputFolder = normalizeVaultFolderPath(this.plugin.settings.bookOutputFolder);
		const files = this.app.vault.getFiles().filter((file) => {
			if (file.extension.toLowerCase() !== "epub") {
				return false;
			}
			if (outputFolder.length === 0) {
				return !file.path.includes("/");
			}
			return file.path.startsWith(`${outputFolder}/`);
		});

		if (files.length === 0) {
			new Notice("No EPUB files found in the output folder.");
			return;
		}

		// Group files by their base name (e.g. "My Book.epub")
		const filesByName = new Map<string, TFile[]>();
		for (const file of files) {
			let list = filesByName.get(file.name);
			if (!list) {
				list = [];
				filesByName.set(file.name, list);
			}
			list.push(file);
		}

		let deletedCount = 0;
		for (const [name, list] of filesByName.entries()) {
			if (this.retentionCount === 0) {
				for (const file of list) {
					await this.app.vault.trash(file, true);
					deletedCount += 1;
				}
				continue;
			}

			// Sort by modified time, newest first
			list.sort((a, b) => b.stat.mtime - a.stat.mtime);
			const toDelete = list.slice(this.retentionCount);
			for (const file of toDelete) {
				await this.app.vault.trash(file, true);
				deletedCount += 1;
			}
		}

		new Notice(`Cleanup complete. Moved ${deletedCount} EPUB file(s) to trash.`);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
