import { App, SuggestModal, TFolder } from "obsidian";
import { normalizeVaultFolderPath } from "../utils/vaultPaths";

export class FolderPickerModal extends SuggestModal<string> {
	private readonly folders: string[];
	private readonly onChoose: (folderPath: string) => void;

	constructor(app: App, onChoose: (folderPath: string) => void) {
		super(app);
		this.onChoose = onChoose;
		this.folders = collectFolderPaths(app);
		this.setPlaceholder("Select vault folder");
	}

	getSuggestions(query: string): string[] {
		const normalizedQuery = query.trim().toLowerCase();
		if (normalizedQuery.length === 0) {
			return this.folders.slice(0, 300);
		}

		return this.folders
			.filter((folder) => folder.toLowerCase().includes(normalizedQuery))
			.slice(0, 300);
	}

	renderSuggestion(folderPath: string, el: HTMLElement): void {
		const depth = Math.max(0, folderPath.split("/").filter(Boolean).length - 1);
		const indentation = "  ".repeat(depth);
		el.createEl("div", { text: `${indentation}${folderPath}` });
	}

	onChooseSuggestion(folderPath: string): void {
		this.onChoose(folderPath);
	}
}

function collectFolderPaths(app: App): string[] {
	const paths = new Set<string>();
	for (const file of app.vault.getAllLoadedFiles()) {
		if (!(file instanceof TFolder) || file.isRoot()) {
			continue;
		}

		const normalized = normalizeVaultFolderPath(file.path);
		if (normalized.length > 0) {
			paths.add(normalized);
		}
	}

	return [...paths].sort((left, right) => left.localeCompare(right));
}
