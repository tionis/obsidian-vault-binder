import { App, Modal } from "obsidian";
import type { CanonicalNodeType } from "../types/canonical";
import type { FancyAStoryParseReport } from "../features/fancyAStory/parser";

const MAX_DETAILED_ITEMS = 150;

export class FancyStoryAnalysisModal extends Modal {
	constructor(
		app: App,
		private readonly filePath: string,
		private readonly report: FancyAStoryParseReport
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl("h2", { text: "Fancy a story analysis" });
		contentEl.createEl("p", { text: `File: ${this.filePath}` });

		if (this.report.hits.length === 0) {
			contentEl.createEl("p", {
				text: "No known features detected in this note.",
			});
			return;
		}

		contentEl.createEl("h3", { text: "Counts by canonical node" });
		const countsList = contentEl.createEl("ul");
		for (const [type, count] of sortTotals(this.report.totals)) {
			countsList.createEl("li", { text: `${type}: ${count}` });
		}

		contentEl.createEl("h3", { text: "Detected items" });
		const detailsList = contentEl.createEl("ul");
		for (const hit of this.report.hits.slice(0, MAX_DETAILED_ITEMS)) {
			const metadataValue = hit.details?.metadata;
			const metadata = Array.isArray(metadataValue)
				? ` | metadata: ${metadataValue.join(" ")}`
				: "";
			detailsList.createEl("li", {
				text: `L${hit.line} | ${hit.type} | ${hit.source}${metadata}`,
			});
		}

		if (this.report.hits.length > MAX_DETAILED_ITEMS) {
			contentEl.createEl("p", {
				text: `Showing first ${MAX_DETAILED_ITEMS} items of ${this.report.hits.length}.`,
			});
		}

		if (this.report.unsupportedCallouts.length > 0) {
			contentEl.createEl("h3", { text: "Unsupported callouts" });
			contentEl.createEl("p", {
				text: this.report.unsupportedCallouts.join(", "),
			});
		}

		if (this.report.unrecognizedCssClasses.length > 0) {
			contentEl.createEl("h3", { text: "Unrecognized cssclasses" });
			contentEl.createEl("p", {
				text: this.report.unrecognizedCssClasses.join(", "),
			});
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

function sortTotals(totals: Record<CanonicalNodeType, number>): Array<[CanonicalNodeType, number]> {
	return (Object.entries(totals) as Array<[CanonicalNodeType, number]>).sort(
		(a, b) => b[1] - a[1]
	);
}
