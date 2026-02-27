import type VaultBinderPlugin from "../main";
import { analyzeFancyStoryFeatures } from "./analyzeFancyStoryFeatures";
import { exportActiveNoteAsEpub } from "./exportActiveNoteAsEpub";
import {
	exportBookProfileAsEpub,
	exportDefaultBookProfileAsEpub,
} from "./exportBookProfileAsEpub";
import { exportTagSelectionAsEpub } from "./exportTagSelectionAsEpub";
import { previewSupportedXhtml } from "./previewSupportedXhtml";

export function registerCommands(plugin: VaultBinderPlugin): void {
	if (plugin.settings.enableFancyStoryAnalyzer) {
		plugin.addCommand({
			id: "analyze-fancy-a-story-features",
			name: "Analyze fancy a story features in active note",
			callback: async () => analyzeFancyStoryFeatures(plugin),
		});
	}

	if (plugin.settings.enableXhtmlPreviewCommand) {
		plugin.addCommand({
			id: "preview-supported-xhtml",
			name: "Preview supported blocks as xhtml",
			callback: async () => previewSupportedXhtml(plugin),
		});
	}

	if (plugin.settings.enableEpubExportCommand) {
		plugin.addCommand({
			id: "export-active-note-as-epub",
			name: "Export active note as epub",
			callback: async () => exportActiveNoteAsEpub(plugin),
		});
	}

	if (plugin.settings.enableTagSelectionEpubExportCommand) {
		plugin.addCommand({
			id: "export-tag-selection-as-epub",
			name: "Export tag selection as epub",
			callback: async () => exportTagSelectionAsEpub(plugin),
		});
	}

	if (plugin.settings.enableProfileEpubExportCommand) {
		plugin.addCommand({
			id: "export-book-profile-as-epub",
			name: "Export book profile as epub",
			callback: async () => exportBookProfileAsEpub(plugin),
		});

		plugin.addCommand({
			id: "export-default-book-profile-as-epub",
			name: "Export default book profile as epub",
			callback: async () => exportDefaultBookProfileAsEpub(plugin),
		});
	}
}
