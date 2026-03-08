import type VaultBinderPlugin from "../main";
import { analyzeFancyStoryFeatures } from "./analyzeFancyStoryFeatures";
import { exportActiveNoteAsEpub } from "./exportActiveNoteAsEpub";
import {
	exportBookProfileAsEpub,
	exportDefaultBookProfileAsEpub,
} from "./exportBookProfileAsEpub";
import {
	exportDefaultStoryBookProfileAsEpub,
	exportStoryBookProfileAsEpub,
} from "./exportStoryBookProfileAsEpub";
import { openBookManager } from "./openBookManager";
import { openPluginHelp } from "./openPluginHelp";
import { cleanupExports } from "./cleanupExports";
import { previewStoryBookProfileSelection } from "./previewStoryBookProfileSelection";
import { previewBookProfileSelection } from "./previewBookProfileSelection";
import { exportTagSelectionAsEpub } from "./exportTagSelectionAsEpub";
import { previewSupportedXhtml } from "./previewSupportedXhtml";

export function registerCommands(plugin: VaultBinderPlugin): void {
	plugin.addCommand({
		id: "open-book-manager",
		name: "Open book manager",
		callback: async () => openBookManager(plugin),
	});

	plugin.addCommand({
		id: "open-plugin-help",
		name: "Open vault binder help",
		callback: async () => openPluginHelp(plugin),
	});

	plugin.addCommand({
		id: "cleanup-exports",
		name: "Cleanup exported ebooks",
		callback: async () => cleanupExports(plugin),
	});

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

		plugin.addCommand({
			id: "preview-book-profile-selection",
			name: "Preview wiki profile selection",
			callback: async () => previewBookProfileSelection(plugin),
		});
	}

	if (plugin.settings.enableStoryProfileEpubExportCommand) {
		plugin.addCommand({
			id: "export-story-book-profile-as-epub",
			name: "Export story book profile as epub",
			callback: async () => exportStoryBookProfileAsEpub(plugin),
		});

		plugin.addCommand({
			id: "export-default-story-book-profile-as-epub",
			name: "Export default story book profile as epub",
			callback: async () => exportDefaultStoryBookProfileAsEpub(plugin),
		});
	}

	if (plugin.settings.enableStoryProfilePreviewCommand) {
		plugin.addCommand({
			id: "preview-story-book-profile-selection",
			name: "Preview story book profile selection",
			callback: async () => previewStoryBookProfileSelection(plugin),
		});
	}
}
