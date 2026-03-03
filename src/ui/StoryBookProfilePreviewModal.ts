import { App, Modal } from "obsidian";

export class StoryBookProfilePreviewModal extends Modal {
	constructor(
		app: App,
		private readonly profileName: string,
		private readonly previewText: string
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl("h2", { text: "Story profile preview" });
		contentEl.createEl("p", { text: `Profile: ${this.profileName}` });

		const pre = contentEl.createEl("pre");
		pre.addClass("vault-binder-story-preview");
		pre.setText(this.previewText);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
