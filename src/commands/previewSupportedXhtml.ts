import { Notice, TFile } from "obsidian";
import type VaultBinderPlugin from "../main";
import { parseSupportedFancyStoryNodes } from "../features/fancyAStory/supportedNodes";
import { renderSupportedNodesAsXhtml } from "../epub/xhtml/renderSupportedNodes";
import { XhtmlPreviewModal } from "../ui/XhtmlPreviewModal";

export async function previewSupportedXhtml(plugin: VaultBinderPlugin): Promise<void> {
	const activeFile = plugin.app.workspace.getActiveFile();
	if (!activeFile || !(activeFile instanceof TFile) || activeFile.extension !== "md") {
		new Notice("Open a note to preview xhtml.");
		return;
	}

	const markdown = await plugin.app.vault.cachedRead(activeFile);
	const nodes = parseSupportedFancyStoryNodes(markdown);
	if (nodes.length === 0) {
		new Notice("No supported blocks found for xhtml preview.");
		return;
	}

	const xhtml = renderSupportedNodesAsXhtml(nodes, activeFile.basename);
	new XhtmlPreviewModal(plugin.app, activeFile.path, xhtml).open();
}
