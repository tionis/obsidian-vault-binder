import { Notice, TFile } from "obsidian";
import type VaultBinderPlugin from "../main";
import { parseFancyAStoryFeatures } from "../features/fancyAStory/parser";
import { FancyStoryAnalysisModal } from "../ui/FancyStoryAnalysisModal";

export async function analyzeFancyStoryFeatures(plugin: VaultBinderPlugin): Promise<void> {
	const activeFile = plugin.app.workspace.getActiveFile();
	if (!activeFile || !(activeFile instanceof TFile) || activeFile.extension !== "md") {
		new Notice("Open a Markdown note to analyze features.");
		return;
	}

	const markdown = await plugin.app.vault.cachedRead(activeFile);
	const report = parseFancyAStoryFeatures(markdown);
	new FancyStoryAnalysisModal(plugin.app, activeFile.path, report).open();
}
