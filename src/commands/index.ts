import type VaultBinderPlugin from "../main";
import { analyzeFancyStoryFeatures } from "./analyzeFancyStoryFeatures";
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
}
