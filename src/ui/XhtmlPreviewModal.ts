import { App, Modal } from "obsidian";

export class XhtmlPreviewModal extends Modal {
	constructor(
		app: App,
		private readonly filePath: string,
		private readonly xhtml: string
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl("h2", { text: "Xhtml preview" });
		contentEl.createEl("p", { text: `File: ${this.filePath}` });

		const pre = contentEl.createEl("pre");
		pre.addClass("vault-binder-xhtml-preview");
		pre.setText(this.xhtml);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
