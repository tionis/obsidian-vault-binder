import { App, Modal } from "obsidian";

export class ProfilePreviewModal extends Modal {
	constructor(
		app: App,
		private readonly title: string,
		private readonly profileName: string,
		private readonly previewText: string
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl("h2", { text: this.title });
		contentEl.createEl("p", { text: `Profile: ${this.profileName}` });

		const pre = contentEl.createEl("pre");
		pre.addClass("vault-binder-profile-preview");
		pre.setText(this.previewText);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
