import type VaultBinderPlugin from "../main";
import { analyzeFancyStoryFeatures } from "./analyzeFancyStoryFeatures";

export function registerCommands(plugin: VaultBinderPlugin): void {
	if (plugin.settings.enableFancyStoryAnalyzer) {
		plugin.addCommand({
			id: "analyze-fancy-a-story-features",
			name: "Analyze fancy a story features in active note",
			callback: async () => analyzeFancyStoryFeatures(plugin),
		});
	}
}
