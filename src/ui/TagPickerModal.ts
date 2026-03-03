import { App, SuggestModal } from "obsidian";

export interface TagSuggestion {
	tag: string;
	noteCount: number;
	directNoteCount: number;
	depth: number;
}

export class TagPickerModal extends SuggestModal<TagSuggestion> {
	private readonly tags: TagSuggestion[];
	private readonly onChoose: (tag: string) => void;

	constructor(app: App, tags: TagSuggestion[], onChoose: (tag: string) => void) {
		super(app);
		this.tags = tags;
		this.onChoose = onChoose;
		this.setPlaceholder("Select tag to add");
	}

	getSuggestions(query: string): TagSuggestion[] {
		const normalizedQuery = query.trim().toLowerCase();
		if (normalizedQuery.length === 0) {
			return this.tags.slice(0, 300);
		}

		return this.tags
			.filter((tag) => tag.tag.includes(normalizedQuery))
			.slice(0, 300);
	}

	renderSuggestion(tag: TagSuggestion, el: HTMLElement): void {
		const indentation = "  ".repeat(tag.depth);
		el.createEl("div", { text: `${indentation}${tag.tag}` });
		const details = [
			`${tag.noteCount} matched note${tag.noteCount === 1 ? "" : "s"}`,
		];
		if (tag.directNoteCount < tag.noteCount) {
			details.push(`${tag.directNoteCount} directly tagged`);
		}
		el.createEl("small", { text: details.join(" | ") });
	}

	onChooseSuggestion(tag: TagSuggestion): void {
		this.onChoose(tag.tag);
	}
}
